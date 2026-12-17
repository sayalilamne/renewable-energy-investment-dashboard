import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS, runModel, SCENARIOS, applyOverride, tornado } from './index';
import { irr, npv } from './finance';
import { loanRate } from './debt';
import { combinedTaxRate } from './tax';

describe('finance helpers', () => {
  it('IRR of a simple bond is its coupon', () => {
    const cf = [-100, 5, 5, 5, 105];
    expect(irr(cf)).toBeCloseTo(0.05, 9);
    expect(npv(0.05, [0, ...cf.slice(1)]) * 1.05 - 100).toBeCloseTo(0, 6);
  });
  it('IRR is null when cash flows never change sign', () => {
    expect(irr([1, 2, 3])).toBeNull();
  });
});

describe('base case', () => {
  const m = runModel(structuredClone(DEFAULT_INPUTS));
  it('year-1 generation = MWac x 8760 x CF x (1 - availability) x (1 - curtailment)', () => {
    expect(m.metrics.year1GenerationMWh).toBeCloseTo(100 * 8760 * 0.3 * 0.99 * 0.98, 4);
  });
  it('construction is 4 quarters and operations 120 quarters', () => {
    expect(m.periods.filter((p) => p.phase === 'construction')).toHaveLength(4);
    expect(m.periods.filter((p) => p.phase === 'operation')).toHaveLength(120);
  });
  it('debt is sized from cash flow, below the gearing cap', () => {
    expect(m.metrics.gearing).toBeLessThan(DEFAULT_INPUTS.financing.gearingCap);
    expect(m.metrics.minDscr).toBeCloseTo(DEFAULT_INPUTS.financing.dscrContracted, 9);
  });
  it('break-even PPA gives the hurdle equity IRR', () => {
    const j = structuredClone(DEFAULT_INPUTS);
    j.revenue.ppaPrice = m.metrics.breakevenPpa!;
    expect(runModel(j, { breakeven: false }).metrics.equityIrr!).toBeCloseTo(DEFAULT_INPUTS.valuation.equityHurdle, 3);
  });
});

describe('every scenario passes every integrity check', () => {
  for (const s of SCENARIOS) {
    it(s.label, () => {
      const r = runModel(applyOverride(DEFAULT_INPUTS, s.apply), { breakeven: false });
      const failed = r.checks.filter((c) => !c.passed).map((c) => `${c.label}: ${c.detail}`);
      expect(failed).toEqual([]);
    });
  }
  it('standalone tax treatment and all-equity also pass', () => {
    for (const f of [(i: any) => (i.tax.lossUse = 'standalone'), (i: any) => (i.financing.allEquity = true), (i: any) => (i.tax.bonusDepreciation = true)]) {
      const r = runModel(applyOverride(DEFAULT_INPUTS, f), { breakeven: false });
      expect(r.checks.filter((c) => !c.passed).map((c) => c.label)).toEqual([]);
    }
  });
});

describe('sensitivities move in the expected direction', () => {
  const base = runModel(structuredClone(DEFAULT_INPUTS), { breakeven: false }).metrics.equityIrr!;
  const leverage = new Set(['tenor', 'dscr', 'rates']);
  for (const bar of tornado(DEFAULT_INPUTS).filter((b) => !leverage.has(b.id))) {
    it(bar.label, () => {
      if (bar.id !== 'delay') expect(bar.high!).toBeGreaterThan(bar.low!);
      expect(bar.low!).toBeLessThanOrEqual(base + 1e-9);
    });
  }
  it('with no debt, equity IRR equals project IRR', () => {
    const r = runModel(applyOverride(DEFAULT_INPUTS, (i) => { i.financing.allEquity = true; }), { breakeven: false }).metrics;
    expect(r.equityIrr!).toBeCloseTo(r.projectIrr!, 9);
  });
  // Leverage only helps equity when the project earns more, after tax, than debt costs after tax. In the base
  // case it does not, so more debt (longer tenor, lower DSCR) LOWERS equity IRR.
  it('negative leverage: more debt lowers equity IRR when project IRR < after-tax cost of debt', () => {
    const m = runModel(structuredClone(DEFAULT_INPUTS), { breakeven: false }).metrics;
    const kd = loanRate(DEFAULT_INPUTS) * 4 * (1 - combinedTaxRate(DEFAULT_INPUTS));
    const t = tornado(DEFAULT_INPUTS).find((b) => b.id === 'tenor')!;
    if (m.projectIrr! < kd) expect(t.high!).toBeLessThan(t.low!);
    else expect(t.high!).toBeGreaterThan(t.low!);
  });
});
