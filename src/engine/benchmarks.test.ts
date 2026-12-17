import { describe, expect, it } from 'vitest';
import { applyOverride, DEFAULT_INPUTS, irr, oneYearStressDscr, runModel, type Inputs } from './index';
import { targetDscr } from './debt';
import { exceedanceFactor } from './generation';
import { runTax } from './tax';

const run = (f: (i: Inputs) => void = () => {}) => runModel(applyOverride(DEFAULT_INPUTS, f), { breakeven: false });
const failed = (r: ReturnType<typeof run>) => r.checks.filter((c) => !c.passed).map((c) => c.id);
const annuity = (rate: number, n: number) => (1 - (1 + rate) ** -n) / rate;

/** One outflow, then a level annuity: textbook formulas give the exact answer. Same cases as validation/test_benchmarks.py. */
function simple(quarterlyCash: number) {
  return (i: Inputs) => {
    i.project.constructionQuarters = 1;
    Object.assign(i.technical, { quarterlyShape: [0.25, 0.25, 0.25, 0.25], degradation: 0, availabilityLoss: 0, curtailment: 0, capacityFactorP50: 0.3 });
    Object.assign(i.capex, { costPerWac: 1, devSoftPct: 0, spendProfile: [1] });
    Object.assign(i.opex, { omPerKwYr: 0, propertyTaxRate: 0, landLeasePerAcreYr: 0, insurancePctOfHard: 0, assetMgmtPerYr: 0, inflation: 0, inverterCostPerWac: 0, receivableQuarterFraction: 0, payableQuarterFraction: 0 });
    Object.assign(i.revenue, { ppaPrice: quarterlyCash / ((100 * 8760 * 0.3) / 4), ppaTermYears: 30 });
    Object.assign(i.financing, { gearingCap: 1, upfrontFeePct: 0, dsraQuarters: 0 });
    Object.assign(i.tax, { federalRate: 0, stateRate: 0, creditMode: 'NONE' });
    i.valuation.projectDiscountRate = 0.08;
  };
}

describe('answers known in advance', () => {
  it('a level annuity priced for 8% returns 8%, with NPV zero and LCOE equal to the price', () => {
    const r = run(simple(100e6 / annuity(1.08 ** 0.25 - 1, 120)));
    expect(r.metrics.projectIrr).toBeCloseTo(0.08, 9);
    expect(Math.abs(r.metrics.projectNpv)).toBeLessThan(1);
    expect(r.metrics.lcoe).toBeCloseTo(r.inputs.revenue.ppaPrice, 6);
  });
  it('debt on level cash flow equals the annuity formula', () => {
    const r = run(simple(2.5e6));
    expect(r.metrics.debt / ((2.5e6 / 1.3) * annuity(0.0585 / 4, 72))).toBeCloseTo(1, 9);
    expect(r.metrics.llcr).toBeCloseTo(1.3, 9);
  });
});

describe('edge cases', () => {
  it('zero debt: no debt service, no DSCR, every check passes', () => {
    const r = run((i) => { i.financing.gearingCap = 0; });
    expect(r.metrics.debt).toBe(0);
    expect(r.metrics.minDscr).toBeNull();
    expect(r.metrics.equityIrr!).toBeCloseTo(r.metrics.projectIrr!, 9);
    expect(failed(r)).toEqual([]);
  });
  it('zero revenue: no debt is possible and there is no IRR', () => {
    const r = run((i) => { i.revenue.ppaPrice = 0; i.revenue.merchantPriceBase = 0; });
    expect(r.metrics.debt).toBe(0);
    expect(r.metrics.equityIrr).toBeNull();
    expect(r.metrics.verdict).toBe('loss');
    expect(failed(r)).toEqual([]);
  });
  it('negative merchant prices: revenue turns negative, the merchant years carry no debt, the books still balance', () => {
    const r = run((i) => { i.revenue.merchantPriceBase = -10; });
    const tail = r.periods.filter((p) => p.opYear > 15);
    expect(tail.every((p) => p.revenue < 0 && p.debtService < 1e-3)).toBe(true);
    expect(failed(r)).toEqual([]);
  });
  it.each([1, 10, 30, 40])('a %i-year loan is fully repaid at maturity and never outlives the project', (tenor) => {
    const r = run((i) => { i.financing.tenorYears = tenor; });
    const ops = r.periods.filter((p) => p.phase === 'operation');
    const last = Math.min(tenor, 30) * 4 - 1;
    expect(ops[last].debtClosing).toBe(0);
    expect(ops.slice(last + 1).every((p) => p.debtService === 0)).toBe(true);
    expect(failed(r)).toEqual([]);
  });
  it('a loan that cannot cover its interest in a weak quarter is reported, not hidden', () => {
    expect(failed(run((i) => { i.financing.baseRate = 0.2; }))).toEqual(['principal']);
  });
  it('a shorter build still spends the whole budget', () => {
    expect(failed(run((i) => { i.project.constructionQuarters = 2; }))).toEqual([]);
  });
});

describe('debt sizing converges', () => {
  it('in 400 random cases across the full slider ranges; only the interest-cover warning may appear', () => {
    let seed = 7;
    const u = (a: number, b: number) => a + ((b - a) * (seed = (seed * 16807) % 2147483647)) / 2147483647;
    for (let n = 0; n < 400; n++) {
      const r = run((i) => {
        i.technical.capacityFactorP50 = u(0.2, 0.36);
        i.technical.degradation = u(0.002, 0.02);
        i.capex.costPerWac = u(1, 2.5);
        i.opex.inflation = u(0, 0.05);
        i.opex.propertyTaxRate = u(0, 0.02);
        i.revenue.ppaPrice = u(30, 110);
        i.revenue.ppaTermYears = Math.round(u(5, 25));
        i.revenue.contractedShare = u(0, 1);
        i.revenue.merchantPriceBase = u(15, 80);
        i.financing.baseRate = u(0.02, 0.07);
        i.financing.tenorYears = Math.round(u(10, 25));
        i.financing.dscrContracted = u(1.1, 1.6);
        i.financing.gearingCap = u(0.4, 0.9);
        i.project.delayQuarters = Math.round(u(0, 4));
        i.tax.lossUse = u(0, 1) < 0.5 ? 'sponsor' : 'standalone';
        i.tax.bonusDepreciation = u(0, 1) < 0.5;
      });
      expect(r.iterations).toBeLessThan(40);
      expect(failed(r).filter((id) => id !== 'principal')).toEqual([]);
    }
  });
});

describe('statements and tax', () => {
  it('every asset, the loan and the equity account end the project at zero', () => {
    const end = run().periods.at(-1)!;
    for (const v of [end.ppeNet, end.workingCapital, end.dsraBalance, end.mmraBalance, end.debtClosing, end.equityBook]) expect(Math.abs(v)).toBeLessThan(1);
  });
  it('lifetime net income equals cash paid out to equity less cash paid in', () => {
    const p = run().periods;
    const ni = p.reduce((a, x) => a + x.netIncome, 0);
    const cash = p.reduce((a, x) => a + x.equityCashFlow, 0);
    expect(Math.abs(ni - cash)).toBeLessThan(1);
  });
  it('carried-forward losses shelter at most 80% of a later year, and winter losses offset the same summer', () => {
    const i = applyOverride(DEFAULT_INPUTS, (x) => { x.tax.lossUse = 'standalone'; x.tax.stateRate = 0; });
    const { tax, nol } = runTax(i, [-100, 0, 0, 0, -10, 60, 60, -10]);
    expect(nol[3]).toBe(100);
    expect(tax.slice(4).reduce((a, b) => a + b, 0)).toBeCloseTo(0.21 * 20, 9); // 100 of income, 80 sheltered
    expect(nol[7]).toBeCloseTo(20, 9);
  });
});

describe('P50 / P90 / P99', () => {
  it('a single year is riskier than the 30-year average', () => {
    const i = DEFAULT_INPUTS;
    expect(exceedanceFactor(i, 'P90', 1)).toBeCloseTo(1 - 1.2816 * 0.06, 12);
    expect(exceedanceFactor(i, 'P90', 30)).toBeGreaterThan(exceedanceFactor(i, 'P90', 1));
    expect(exceedanceFactor(i, 'P50', 30)).toBe(1);
  });
  it('one bad year lowers DSCR on the loan already in place, more so at P99', () => {
    const r = run();
    const p90 = oneYearStressDscr(r, 'P90')!;
    const p99 = oneYearStressDscr(r, 'P99')!;
    expect(p90).toBeLessThan(1.3);
    expect(p99).toBeLessThan(p90);
  });
});

describe('helpers', () => {
  it('mixed revenue is sized between the contracted and merchant DSCR', () => {
    expect(targetDscr(DEFAULT_INPUTS, 100, 0)).toBeCloseTo(1.3, 12);
    expect(targetDscr(DEFAULT_INPUTS, 0, 100)).toBeCloseTo(1.75, 12);
    expect(targetDscr(DEFAULT_INPUTS, 50, 50)).toBeCloseTo(1 / (0.5 / 1.3 + 0.5 / 1.75), 12);
  });
  it('IRR picks the investment return when late costs create a second solution', () => {
    const cf = [-100, 230, -130]; // NPV is zero at 0% and 30%; it falls through zero at 30%
    expect(irr([-100, 60, 60])).toBeCloseTo(0.130662, 5);
    expect(irr(cf)).toBeCloseTo(0.3, 9);
  });
});
