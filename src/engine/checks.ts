import type { Check, ModelResult } from './types';
import { quarterlyGeneration } from './generation';
import { npv, quarterly } from './finance';

const USD_TOL = 1; // 1 USD
const REL_TOL = 1e-4; // 0.01%

const fmt = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: 2 });

function make(id: string, label: string, worst: number, tol: number, what: string): Check {
  const passed = worst <= tol;
  return { id, label, passed, detail: passed ? `OK (largest gap ${fmt(worst)} ${what})` : `Largest gap ${fmt(worst)} ${what} exceeds tolerance ${fmt(tol)}` };
}

/** Model integrity checks. Every one must pass before results are trusted. */
export function runChecks(m: ModelResult, sculptScale: number): Check[] {
  const { periods: P, sourcesUses: su, inputs: i } = m;
  const ops = P.filter((p) => p.phase === 'operation');
  const con = P.filter((p) => p.phase === 'construction');
  const checks: Check[] = [];

  // 1. Sources and uses
  const uses = su.hardCost + su.devSoft + su.idc + su.upfrontFee + su.dsraInitial + su.workingCapitalInitial;
  checks.push(make('sources-uses', 'Sources equal uses', Math.max(Math.abs(su.totalSources - uses), Math.abs(su.totalUses - uses)), USD_TOL, 'USD'));

  // 2. Generation and revenue
  let gapGen = 0;
  let gapRev = 0;
  for (const p of ops) {
    gapGen = Math.max(gapGen, Math.abs(p.generationMWh - quarterlyGeneration(i, p.opYear, p.calQuarter)));
    gapGen = Math.max(gapGen, Math.abs(p.contractedMWh + p.merchantMWh - p.generationMWh));
    const rev = p.contractedMWh * p.ppaPrice + p.merchantMWh * p.merchantPrice + p.revenueRA;
    gapRev = Math.max(gapRev, Math.abs(rev - p.revenue));
  }
  checks.push(make('generation', 'Generation rebuilds from capacity, CF and degradation', gapGen, 1e-6, 'MWh'));
  checks.push(make('revenue', 'Revenue = MWh x price, by stream', gapRev, USD_TOL, 'USD'));

  // 3. Cash flow reconciliation (waterfall identity)
  let gapCash = 0;
  for (const p of ops) {
    gapCash = Math.max(gapCash, Math.abs(p.cfads - p.debtService - p.dsraMovement + p.itcProceeds + p.taxBenefit - p.equityCashFlow));
  }
  for (const p of con) gapCash = Math.max(gapCash, Math.abs(p.capexSpend + p.idc + p.fee + p.dsraFunding + p.wcFunding - p.debtDraw - p.equityContribution));
  checks.push(make('cash-flow', 'Cash flow reconciles every quarter', gapCash, USD_TOL, 'USD'));

  // 4. Balance sheet
  const gapBs = Math.max(...P.map((p) => Math.abs(p.totalAssets - p.totalLiabilities - p.equityBook)));
  checks.push(make('balance-sheet', 'Balance sheet balances every quarter', gapBs, USD_TOL, 'USD'));

  const end = P.at(-1)!;
  const left = Math.max(...[end.ppeNet, end.workingCapital, end.dsraBalance, end.mmraBalance, end.debtClosing, end.equityBook].map(Math.abs));
  checks.push(make('closeout', 'Every balance ends the project at zero', left, USD_TOL, 'USD'));

  // 5. Debt roll-forward
  let gapDebt = Math.abs((con.at(-1)?.debtClosing ?? 0) - m.metrics.debt);
  for (const p of ops) gapDebt = Math.max(gapDebt, Math.abs(p.debtOpening - p.principal - p.debtClosing));
  gapDebt = Math.max(gapDebt, Math.abs(ops.at(-1)?.debtClosing ?? 0));
  checks.push(make('debt-rollforward', 'Debt rolls forward and repays in full', gapDebt, USD_TOL, 'USD'));

  // 6. CFADS identity
  const gapCfads = Math.max(...ops.map((p) => Math.abs(p.ebitda - p.tax - p.deltaWC - p.mmraContribution - p.cfads)));
  checks.push(make('cfads', 'CFADS = EBITDA - tax - change in WC - maintenance reserve funding', gapCfads, USD_TOL, 'USD'));

  // 7. DSCR: equals target where sculpting is unconstrained, never below target when the gearing cap binds
  let gapDscr = 0;
  for (const p of ops) {
    if (p.dscr === null || p.debtService <= 1) continue;
    const expected = p.targetDscr / (sculptScale || 1);
    gapDscr = Math.max(gapDscr, Math.abs(p.dscr - expected));
  }
  checks.push(make('dscr', 'Sculpted DSCR matches target in every repayment quarter', gapDscr, 1e-6, 'x'));

  const negPrin = Math.min(0, ...ops.map((p) => p.principal));
  checks.push({
    id: 'principal',
    label: 'Debt service covers interest in every quarter',
    passed: negPrin >= -USD_TOL,
    detail: negPrin >= -USD_TOL ? 'OK' : `In a weak quarter, cash at the target DSCR falls ${fmt(-negPrin)} USD short of interest, so the loan would grow. A lender would ask for less debt or a different repayment profile.`,
  });

  // 8. Equity cash flows
  const gapEq = Math.max(...con.map((p) => Math.abs(p.equityCashFlow + p.equityContribution)));
  checks.push(make('equity', 'Equity cash flow = -contributions in construction, distributions in operation', gapEq, USD_TOL, 'USD'));

  // 9. IRR and NPV
  const eqCf = P.map((p) => p.equityCashFlow);
  const irrA = m.metrics.equityIrr;
  const gapIrr = irrA === null ? 0 : Math.abs(npv(quarterly(irrA), eqCf)) / Math.max(1, m.metrics.equityInvested);
  checks.push(make('irr', 'NPV at the equity IRR is zero', gapIrr, REL_TOL, '(share of equity)'));

  checks.push({
    id: 'converged',
    label: 'Debt sizing converged',
    passed: m.converged,
    detail: m.converged ? `OK (${m.iterations} passes)` : 'Debt, interest and tax did not settle within 200 passes',
  });

  return checks;
}
