import type { Inputs, ModelResult, Period, SourcesUses, Metrics } from './types';
import { buildTimeline } from './timeline';
import { quarterlyGeneration } from './generation';
import { quarterlyRevenue } from './revenue';
import { capexSpend, devSoftCost, hardCost, quarterlyOpex } from './costs';
import { quarterlyDepreciation, quarterlyFeeAmortisation, runTax, taxBasis } from './tax';
import { loanRate, sculpt, targetDscr } from './debt';
import { annualise, irr, npv, quarterly } from './finance';
import { runChecks } from './checks';

interface OpsBlock {
  opYear: number[];
  calYear: number[];
  calQuarter: number[];
  gen: number[];
  rev: ReturnType<typeof quarterlyRevenue>[];
  revenue: number[];
  opex: ReturnType<typeof quarterlyOpex>[];
  opexTotal: number[];
  ebitda: number[];
  maint: number[];
  ar: number[];
  ap: number[];
  dWC: number[];
  mmraContribution: number[];
  mmraBalance: number[];
  wcInitial: number;
}

/** Everything in operations that does not depend on financing. */
function operations(i: Inputs): OpsBlock {
  const tl = buildTimeline(i);
  const o: OpsBlock = { opYear: [], calYear: [], calQuarter: [], gen: [], rev: [], revenue: [], opex: [], opexTotal: [], ebitda: [], maint: [], ar: [], ap: [], dWC: [], mmraContribution: [], mmraBalance: [], wcInitial: 0 };
  let prevWC: number | null = null;
  for (let k = 0; k < tl.operatingQuarters; k++) {
    const p = tl.constructionLength + k;
    const y = tl.opYear(k);
    const cy = tl.calYear(p);
    const cq = tl.calQuarter(p);
    const mwh = quarterlyGeneration(i, y, cq);
    const rv = quarterlyRevenue(i, mwh, y, cy);
    const revenue = rv.revenuePPA + rv.revenueMerchant + rv.revenueRA;
    const ox = quarterlyOpex(i, y, k % 4);
    const opexTotal = ox.om + ox.propertyTax + ox.land + ox.insurance + ox.assetMgmt;
    const last = k === tl.operatingQuarters - 1;
    const ar = last ? 0 : revenue * i.opex.receivableQuarterFraction;
    const ap = last ? 0 : opexTotal * i.opex.payableQuarterFraction;
    const wc = ar - ap;
    o.opYear.push(y);
    o.calYear.push(cy);
    o.calQuarter.push(cq);
    o.gen.push(mwh);
    o.rev.push(rv);
    o.revenue.push(revenue);
    o.opex.push(ox);
    o.opexTotal.push(opexTotal);
    o.ebitda.push(revenue - opexTotal);
    o.maint.push(ox.maintenanceCapex);
    o.ar.push(ar);
    o.ap.push(ap);
    if (prevWC === null) {
      o.wcInitial = wc; // first quarter's working capital is funded at COD from construction sources
      prevWC = wc;
    }
    o.dWC.push(wc - prevWC);
    prevWC = wc;
  }
  // Major maintenance reserve: inverter replacement is pre-funded evenly over the 20 quarters before it is spent.
  const spendAt = o.maint.findIndex((m) => m > 0);
  let bal = 0;
  for (let k = 0; k < tl.operatingQuarters; k++) {
    let accrue = spendAt >= 0 && k < spendAt && k >= spendAt - 20 ? o.maint[spendAt] / Math.min(20, spendAt) : 0;
    if (spendAt === 0 && k === 0) accrue = o.maint[0]; // no time to save up: paid straight from cash
    bal += accrue - o.maint[k];
    if (Math.abs(bal) < 1e-6) bal = 0;
    o.mmraContribution.push(accrue);
    o.mmraBalance.push(bal);
  }
  return o;
}

/** Tax and CFADS for a given capitalised cost (CAPEX + IDC), loan fee and interest schedule. */
function taxAndCfads(i: Inputs, ops: OpsBlock, capitalised: number, fee: number, interest: number[]) {
  const tenor = Math.min(ops.opYear.length, i.financing.tenorYears * 4);
  const basis = taxBasis(i, capitalised);
  const dep = ops.opYear.map((y, k) => quarterlyDepreciation(i, basis, y) + quarterlyFeeAmortisation(fee, tenor, k));
  const ti = ops.ebitda.map((e, k) => e - ops.maint[k] - interest[k] - dep[k]);
  const { tax, nol, benefit } = runTax(i, ti);
  const cfads = ops.ebitda.map((e, k) => e - tax[k] - ops.dWC[k] - ops.mmraContribution[k]);
  return { basis, dep, ti, tax, nol, benefit, cfads };
}

export function runModel(i: Inputs, opts: { breakeven?: boolean } = { breakeven: true }): ModelResult {
  const tl = buildTimeline(i);
  const ops = operations(i);
  const nOps = tl.operatingQuarters;
  const C = tl.constructionLength;
  const r = loanRate(i);
  const hard = hardCost(i);
  const soft = devSoftCost(i);
  const target = ops.rev.map((v) => targetDscr(i, v.revenuePPA, v.revenueMerchant));
  const spend = Array.from({ length: C }, (_, p) => capexSpend(i, p));

  // ---- Circular block: debt size <-> IDC, fees, DSRA <-> interest <-> tax <-> CFADS. Fixed-point iteration.
  let debt = i.financing.allEquity ? 0 : 0.6 * (hard + soft);
  let totalUses = hard + soft;
  let interestOps: number[] = new Array(nOps).fill(0);
  let dsra0 = 0;
  let iterations = 0;
  let converged = false;
  let construction = { idc: [] as number[], draws: [] as number[], equity: [] as number[], uses: [] as number[], fee: 0 };
  let tc = taxAndCfads(i, ops, hard + soft, 0, interestOps);
  let sc = sculpt(i, tc.cfads, target, totalUses);

  for (iterations = 1; iterations <= 200; iterations++) {
    const fee = debt * i.financing.upfrontFeePct;
    const g = totalUses > 0 ? debt / totalUses : 0;
    const idc: number[] = [];
    const draws: number[] = [];
    const equity: number[] = [];
    const uses: number[] = [];
    let bal = 0;
    for (let p = 0; p < C; p++) {
      const interest = bal * r;
      const u = spend[p] + interest + (p === 0 ? fee : 0) + (p === C - 1 ? dsra0 + ops.wcInitial : 0);
      const d = g * u;
      idc.push(interest);
      uses.push(u);
      draws.push(d);
      equity.push(u - d);
      bal += d;
    }
    construction = { idc, draws, equity, uses, fee };
    const newTotalUses = uses.reduce((a, b) => a + b, 0);
    const capitalised = hard + soft + idc.reduce((a, b) => a + b, 0);
    tc = taxAndCfads(i, ops, capitalised, fee, interestOps);
    sc = sculpt(i, tc.cfads, target, newTotalUses);
    const newDsra0 = sc.debtService.slice(0, i.financing.dsraQuarters).reduce((a, b) => a + b, 0);
    const delta = Math.abs(sc.debt - debt) + Math.abs(newTotalUses - totalUses) + Math.abs(newDsra0 - dsra0) + Math.abs(sc.interest[0] - interestOps[0]);
    debt = sc.debt;
    totalUses = newTotalUses;
    dsra0 = newDsra0;
    interestOps = sc.interest;
    converged = delta < 1e-4 && iterations > 2;
    if (converged) break;
  }

  // ---- Unlevered (project) view: no IDC, no fees, no interest.
  const unlev = taxAndCfads(i, ops, hard + soft, 0, new Array(nOps).fill(0));

  // ---- Assemble periods.
  const itcProceeds = tc.basis.itc * i.tax.itcTransferPrice;
  const itcProceedsUnlev = unlev.basis.itc * i.tax.itcTransferPrice;
  const tenor = Math.min(nOps, i.financing.tenorYears * 4);
  const dsraTarget = (k: number) => {
    let s = 0;
    for (let j = k + 1; j <= k + i.financing.dsraQuarters && j < tenor; j++) s += sc.debtService[j];
    return s;
  };

  const periods: Period[] = [];
  let ppe = 0;
  let debtBal = 0;
  let equityBook = 0;
  let prevDsra = 0;
  let prevWc = 0;
  for (let p = 0; p < tl.total; p++) {
    const base = {
      index: p,
      calYear: tl.calYear(p),
      calQuarter: tl.calQuarter(p),
    };
    if (p < C) {
      const fee = p === 0 ? construction.fee : 0;
      const dsraFunding = p === C - 1 ? dsra0 : 0;
      const wcFunding = p === C - 1 ? ops.wcInitial : 0;
      prevWc += wcFunding;
      ppe += spend[p] + construction.idc[p] + fee;
      debtBal += construction.draws[p];
      equityBook += construction.equity[p];
      prevDsra += dsraFunding;
      periods.push({
        ...base,
        phase: 'construction',
        opQuarter: -1,
        opYear: 0,
        capexSpend: spend[p],
        idc: construction.idc[p],
        fee,
        dsraFunding,
        wcFunding,
        debtDraw: construction.draws[p],
        equityContribution: construction.equity[p],
        ...zeroOps(),
        debtOpening: debtBal - construction.draws[p],
        debtClosing: debtBal,
        dsraBalance: prevDsra,
        equityCashFlow: -construction.equity[p],
        projectCashFlow: -spend[p] - wcFunding,
        ppeNet: ppe,
        workingCapital: prevWc,
        mmraBalance: 0,
        totalAssets: ppe + prevDsra + prevWc,
        totalLiabilities: debtBal,
        equityBook,
      });
      continue;
    }
    const k = p - C;
    const rv = ops.rev[k];
    const ox = ops.opex[k];
    const ds = sc.debtService[k];
    const dsraBal = k < tenor ? dsraTarget(k) : 0;
    const dsraMove = dsraBal - prevDsra;
    prevDsra = dsraBal;
    const itc = k === 0 ? itcProceeds : 0;
    const eqCf = tc.cfads[k] - ds - dsraMove + itc + tc.benefit[k];
    // Tax-basis books: half the ITC comes off the plant's basis at COD (IRC s.50(c)(3)), so every asset ends life at zero.
    const basisCut = k === 0 ? tc.basis.itc / 2 : 0;
    const ni = ops.ebitda[k] - ops.maint[k] - sc.interest[k] - tc.dep[k] - tc.tax[k] + tc.benefit[k] + itc - basisCut;
    ppe -= tc.dep[k] + basisCut;
    debtBal = sc.closing[k];
    equityBook += ni - eqCf;
    const projCf = unlev.cfads[k] + unlev.benefit[k] + (k === 0 ? itcProceedsUnlev : 0);
    periods.push({
      ...base,
      phase: 'operation',
      opQuarter: k,
      opYear: ops.opYear[k],
      capexSpend: 0,
      idc: 0,
      fee: 0,
      dsraFunding: 0,
      wcFunding: 0,
      debtDraw: 0,
      equityContribution: 0,
      generationMWh: ops.gen[k],
      contractedMWh: rv.contractedMWh,
      merchantMWh: rv.merchantMWh,
      ppaPrice: rv.ppaPrice,
      merchantPrice: rv.merchantPrice,
      revenuePPA: rv.revenuePPA,
      revenueMerchant: rv.revenueMerchant,
      revenueRA: rv.revenueRA,
      revenue: ops.revenue[k],
      opexOM: ox.om,
      opexPropertyTax: ox.propertyTax,
      opexLand: ox.land,
      opexInsurance: ox.insurance,
      opexAssetMgmt: ox.assetMgmt,
      opex: ops.opexTotal[k],
      ebitda: ops.ebitda[k],
      maintenanceCapex: ops.maint[k],
      mmraContribution: ops.mmraContribution[k],
      mmraBalance: ops.mmraBalance[k],
      receivables: ops.ar[k],
      payables: ops.ap[k],
      deltaWC: ops.dWC[k],
      depreciation: tc.dep[k],
      itcBasisReduction: basisCut,
      taxableIncome: tc.ti[k],
      nolBalance: tc.nol[k],
      tax: tc.tax[k],
      taxBenefit: tc.benefit[k],
      cfads: tc.cfads[k],
      targetDscr: k < tenor ? target[k] : 0,
      debtOpening: sc.opening[k],
      interest: sc.interest[k],
      principal: sc.principal[k],
      debtService: ds,
      debtClosing: sc.closing[k],
      dscr: ds > 1 ? tc.cfads[k] / ds : null,
      dsraBalance: dsraBal,
      dsraMovement: dsraMove,
      itcProceeds: itc,
      netIncome: ni,
      equityCashFlow: eqCf,
      projectCashFlow: projCf,
      ppeNet: ppe,
      workingCapital: ops.ar[k] - ops.ap[k],
      totalAssets: ppe + (ops.ar[k] - ops.ap[k]) + dsraBal + ops.mmraBalance[k],
      totalLiabilities: debtBal,
      equityBook,
    });
  }

  // ---- Sources and uses.
  const idcTotal = construction.idc.reduce((a, b) => a + b, 0);
  const equityTotal = construction.equity.reduce((a, b) => a + b, 0);
  const debtDrawn = construction.draws.reduce((a, b) => a + b, 0);
  const sourcesUses: SourcesUses = {
    hardCost: hard,
    devSoft: soft,
    idc: idcTotal,
    upfrontFee: construction.fee,
    dsraInitial: dsra0,
    workingCapitalInitial: ops.wcInitial,
    totalUses,
    debt: debtDrawn,
    equity: equityTotal,
    totalSources: debtDrawn + equityTotal,
    itc: tc.basis.itc,
    itcProceeds,
  };

  const metrics = computeMetrics(i, periods, sourcesUses, sc.debt, tenor);
  metrics.breakevenPpa = opts.breakeven ? breakevenPpa(i) : null;
  const result: ModelResult = { inputs: i, periods, sourcesUses, metrics, checks: [], iterations, converged };
  result.checks = runChecks(result, sc.scale);
  return result;
}

function zeroOps() {
  return {
    generationMWh: 0, contractedMWh: 0, merchantMWh: 0, ppaPrice: 0, merchantPrice: 0,
    revenuePPA: 0, revenueMerchant: 0, revenueRA: 0, revenue: 0,
    opexOM: 0, opexPropertyTax: 0, opexLand: 0, opexInsurance: 0, opexAssetMgmt: 0, opex: 0,
    ebitda: 0, maintenanceCapex: 0, mmraContribution: 0, receivables: 0, payables: 0, deltaWC: 0, depreciation: 0, itcBasisReduction: 0,
    taxableIncome: 0, nolBalance: 0, tax: 0, taxBenefit: 0, cfads: 0, targetDscr: 0, interest: 0, principal: 0,
    debtService: 0, dscr: null, dsraMovement: 0, itcProceeds: 0, netIncome: 0,
  };
}

function computeMetrics(i: Inputs, periods: Period[], su: SourcesUses, debt: number, tenor: number): Metrics {
  const ops = periods.filter((p) => p.phase === 'operation');
  const y1 = ops.filter((p) => p.opYear === 1);
  const sum = (xs: Period[], f: (p: Period) => number) => xs.reduce((a, p) => a + f(p), 0);
  const eqCf = periods.map((p) => p.equityCashFlow);
  const projCf = periods.map((p) => p.projectCashFlow);
  const hq = quarterly(i.valuation.equityHurdle);
  const pq = quarterly(i.valuation.projectDiscountRate);
  const equityIrr = annualise(irr(eqCf));
  const projectIrr = annualise(irr(projCf));
  const equityNpv = npv(hq, eqCf);
  const projectNpv = npv(pq, projCf);
  const contrib = eqCf.map((c) => (c < 0 ? -c : 0));
  const pvContrib = npv(hq, contrib);
  const inflows = eqCf.filter((c) => c > 0).reduce((a, b) => a + b, 0);
  const outflows = contrib.reduce((a, b) => a + b, 0);
  let cum = 0;
  let paybackYear: number | null = null;
  for (const p of periods) {
    cum += p.equityCashFlow;
    if (p.phase === 'operation' && cum >= 0 && paybackYear === null) paybackYear = p.opYear;
  }
  const dscrs = ops.slice(0, tenor).map((p) => p.dscr).filter((d): d is number => d !== null);
  const r = loanRate(i);
  const pvCfads = (n: number) => ops.slice(0, n).reduce((a, p, k) => a + p.cfads / Math.pow(1 + r, k + 1), 0);
  // LCOE: PV(capex + opex + maintenance) / PV(MWh) at the project discount rate, pre-tax, pre-incentive.
  const pvCost = npv(pq, periods.map((p) => p.capexSpend + p.opex + p.maintenanceCapex));
  const pvMWh = npv(pq, periods.map((p) => p.generationMWh));
  const irrSpread = equityIrr === null ? null : equityIrr - i.valuation.equityHurdle;
  return {
    capacityMWac: i.project.mwac,
    capacityMWdc: i.project.mwac * i.project.ilr,
    year1GenerationMWh: sum(y1, (p) => p.generationMWh),
    year1Revenue: sum(y1, (p) => p.revenue),
    year1Ebitda: sum(y1, (p) => p.ebitda),
    totalCapex: su.hardCost + su.devSoft,
    totalUses: su.totalUses,
    debt,
    gearing: su.totalUses > 0 ? debt / su.totalUses : 0,
    equityInvested: outflows,
    projectIrr,
    equityIrr,
    projectNpv,
    equityNpv,
    equityMultiple: outflows > 0 ? inflows / outflows : 0,
    paybackYear,
    minDscr: dscrs.length ? Math.min(...dscrs) : null,
    avgDscr: dscrs.length ? dscrs.reduce((a, b) => a + b, 0) / dscrs.length : null,
    llcr: debt > 0 ? pvCfads(tenor) / debt : null,
    plcr: debt > 0 ? pvCfads(ops.length) / debt : null,
    irrSpread,
    npvToEquity: pvContrib > 0 ? equityNpv / pvContrib : 0,
    verdict: irrSpread !== null && irrSpread >= 0 ? 'win' : 'loss',
    lcoe: pvMWh > 0 ? pvCost / pvMWh : 0,
    breakevenPpa: null,
  };
}

/** PPA price at which the equity IRR equals the hurdle (bisection, 0-300 USD/MWh). */
export function breakevenPpa(i: Inputs): number | null {
  const eq = (price: number) => {
    const j: Inputs = structuredClone(i);
    j.revenue.ppaPrice = price;
    const e = runModel(j, { breakeven: false }).metrics.equityIrr;
    return (e ?? -1) - i.valuation.equityHurdle;
  };
  let lo = 0;
  let hi = 300;
  if (eq(hi) < 0) return null;
  if (eq(lo) > 0) return 0;
  for (let n = 0; n < 40; n++) {
    const mid = (lo + hi) / 2;
    if (eq(mid) >= 0) hi = mid;
    else lo = mid;
    if (hi - lo < 0.01) break;
  }
  return (lo + hi) / 2;
}
