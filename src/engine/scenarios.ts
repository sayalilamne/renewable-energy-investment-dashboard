import type { Inputs, Metrics } from './types';
import type { ModelResult } from './types';
import { runModel } from './model';
import { exceedanceFactor } from './generation';
import { combinedTaxRate } from './tax';

export type Override = (i: Inputs) => void;

export interface Scenario {
  id: string;
  label: string;
  description: string;
  apply: Override;
}

/** Best-case deal terms, each at the favourable end of a cited public range (see Sources). */
function bestDeal(i: Inputs) {
  i.revenue.ppaTermYears = Math.max(i.revenue.ppaTermYears, 20); // LBNL: 75% of PPAs run 20-25 years
  i.technical.capacityFactorP50 = Math.max(i.technical.capacityFactorP50, 0.33); // LBNL sunniest-region average; NREL ATB Class 1-2
  i.capex.costPerWac = Math.min(i.capex.costPerWac, 1.69); // LBNL 2025 capacity-weighted mean
  i.tax.bonusDepreciation = true; // 100% bonus restored for property acquired after Jan 19, 2025
}

/** Named scenarios. Each starts from the user's current inputs and changes only what it lists. */
export const SCENARIOS: Scenario[] = [
  { id: 'base', label: 'Base case', description: 'Current assumptions', apply: () => {} },
  {
    id: 'pre-2027',
    label: 'Pre-2027 build',
    description: 'Built in 2026, so California\'s solar property-tax exclusion (R&TC s.73) still applies',
    apply: (i) => {
      i.project.fcYear -= 1;
      i.opex.propertyTaxRate = 0;
    },
  },
  {
    id: 'best-post',
    label: 'Best, post-2027',
    description: 'Strong California deal: 20-yr PPA, 33% CF, 1.69 USD/Wac CAPEX, 100% bonus depreciation; property tax paid',
    apply: (i) => bestDeal(i),
  },
  {
    id: 'best-pre',
    label: 'Best, pre-2027',
    description: 'Strong California deal built in 2026, keeping the property-tax exclusion',
    apply: (i) => {
      bestDeal(i);
      i.project.fcYear -= 1;
      i.opex.propertyTaxRate = 0;
    },
  },
  {
    id: 'upside',
    label: 'Upside',
    description: 'CAPEX -10%, PPA +10%, merchant +15%',
    apply: (i) => {
      i.capex.overrunPct -= 0.1;
      i.revenue.ppaPrice *= 1.1;
      i.revenue.merchantMultiplier *= 1.15;
    },
  },
  {
    id: 'downside',
    label: 'Downside',
    description: 'CAPEX +10%, OPEX +10%, PPA -10%, merchant -20%, rates +100 bp',
    apply: (i) => {
      i.capex.overrunPct += 0.1;
      i.opex.opexMultiplier *= 1.1;
      i.revenue.ppaPrice *= 0.9;
      i.revenue.merchantMultiplier *= 0.8;
      i.financing.rateShift += 0.01;
    },
  },
  {
    id: 'no-credit',
    label: 'No tax credit',
    description: 'Project misses both OBBBA deadlines (construction start and in-service): no ITC',
    apply: (i) => {
      i.tax.creditMode = 'NONE';
    },
  },
  { id: 'p90', label: 'P90 generation', description: 'Life-long average energy at its P90 level, debt resized to match', apply: (i) => { i.technical.productionCase = 'P90'; } },
  { id: 'p99', label: 'P99 generation', description: 'Life-long average energy at its P99 level, debt resized to match', apply: (i) => { i.technical.productionCase = 'P99'; } },
];

export function applyOverride(base: Inputs, f: Override): Inputs {
  const j = structuredClone(base);
  f(j);
  return j;
}

export const quickMetrics = (i: Inputs): Metrics => runModel(i, { breakeven: false }).metrics;

export function runScenarios(base: Inputs) {
  return SCENARIOS.map((s) => ({ scenario: s, metrics: quickMetrics(applyOverride(base, s.apply)) }));
}

/**
 * Lender stress: what if ONE year comes in at its one-year P90 or P99, with the loan already in place?
 * Returns the lowest annual DSCR over the loan's life. Energy revenue falls with output; costs and debt service do not.
 */
export function oneYearStressDscr(r: ModelResult, pCase: 'P90' | 'P99'): number | null {
  const i = r.inputs;
  const ratio = exceedanceFactor(i, pCase, 1) / exceedanceFactor(i, i.technical.productionCase, i.project.operatingYears);
  const years = new Map<number, { cfads: number; ds: number }>();
  for (const p of r.periods) {
    if (p.phase !== 'operation' || p.debtService <= 1) continue;
    const lost = (p.revenuePPA + p.revenueMerchant) * (1 - ratio);
    const taxSaved = Math.min(Math.max(0, p.tax), lost * combinedTaxRate(i));
    const y = years.get(p.opYear) ?? { cfads: 0, ds: 0 };
    y.cfads += p.cfads - lost + taxSaved;
    y.ds += p.debtService;
    years.set(p.opYear, y);
  }
  return years.size ? Math.min(...[...years.values()].map((y) => y.cfads / y.ds)) : null;
}

export interface TornadoBar {
  id: string;
  label: string;
  lowLabel: string;
  highLabel: string;
  low: number | null; // equity IRR with the downside change
  high: number | null; // equity IRR with the upside change
}

/** One-at-a-time sensitivities on equity IRR. */
export const SENSITIVITIES: { id: string; label: string; lowLabel: string; highLabel: string; low: Override; high: Override }[] = [
  { id: 'capex', label: 'CAPEX', lowLabel: '+10%', highLabel: '-10%', low: (i) => { i.capex.overrunPct += 0.1; }, high: (i) => { i.capex.overrunPct -= 0.1; } },
  { id: 'opex', label: 'OPEX', lowLabel: '+10%', highLabel: '-10%', low: (i) => { i.opex.opexMultiplier *= 1.1; }, high: (i) => { i.opex.opexMultiplier *= 0.9; } },
  { id: 'ppa', label: 'PPA price', lowLabel: '-10%', highLabel: '+10%', low: (i) => { i.revenue.ppaPrice *= 0.9; }, high: (i) => { i.revenue.ppaPrice *= 1.1; } },
  { id: 'merchant', label: 'Merchant price', lowLabel: '-20%', highLabel: '+20%', low: (i) => { i.revenue.merchantMultiplier *= 0.8; }, high: (i) => { i.revenue.merchantMultiplier *= 1.2; } },
  { id: 'generation', label: 'Generation', lowLabel: 'P90', highLabel: '+5%', low: (i) => { i.technical.productionCase = 'P90'; }, high: (i) => { i.technical.generationMultiplier *= 1.05; } },
  { id: 'degradation', label: 'Degradation', lowLabel: '1.5%/yr', highLabel: '0.4%/yr', low: (i) => { i.technical.degradation = 0.015; }, high: (i) => { i.technical.degradation = 0.004; } },
  { id: 'rates', label: 'Interest rate', lowLabel: '+100 bp', highLabel: '-100 bp', low: (i) => { i.financing.rateShift += 0.01; }, high: (i) => { i.financing.rateShift -= 0.01; } },
  { id: 'tenor', label: 'Debt tenor', lowLabel: '15 yrs', highLabel: '20 yrs', low: (i) => { i.financing.tenorYears = 15; }, high: (i) => { i.financing.tenorYears = 20; } },
  { id: 'dscr', label: 'Target DSCR', lowLabel: '1.40x', highLabel: '1.20x', low: (i) => { i.financing.dscrContracted = 1.4; }, high: (i) => { i.financing.dscrContracted = 1.2; } },
  { id: 'delay', label: 'Build delay', lowLabel: '+2 qtrs', highLabel: 'none', low: (i) => { i.project.delayQuarters += 2; }, high: () => {} },
];

export function tornado(base: Inputs): TornadoBar[] {
  return SENSITIVITIES.map((s) => ({
    id: s.id,
    label: s.label,
    lowLabel: s.lowLabel,
    highLabel: s.highLabel,
    low: quickMetrics(applyOverride(base, s.low)).equityIrr,
    high: quickMetrics(applyOverride(base, s.high)).equityIrr,
  }));
}

/** Equity IRR grid: PPA price (rows) x CAPEX change (columns). */
export function irrHeatmap(base: Inputs, ppaSteps = [-0.2, -0.1, 0, 0.1, 0.2, 0.3], capexSteps = [-0.2, -0.1, 0, 0.1, 0.2]) {
  return ppaSteps.map((dp) =>
    capexSteps.map((dc) =>
      quickMetrics(
        applyOverride(base, (i) => {
          i.revenue.ppaPrice *= 1 + dp;
          i.capex.overrunPct += dc;
        }),
      ).equityIrr,
    ),
  );
}

export interface Lever {
  id: string;
  label: string;
  description: string;
  value: string;
  equityIrr: number | null;
}

function solve(f: (x: number) => number, lo: number, hi: number): number | null {
  let flo = f(lo);
  const fhi = f(hi);
  if (flo * fhi > 0) return null;
  for (let n = 0; n < 40; n++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (flo * fm <= 0) hi = mid;
    else {
      lo = mid;
      flo = fm;
    }
    if (hi - lo < 1e-4) break;
  }
  return (lo + hi) / 2;
}

/** "What it takes to win": the size of each single change that lifts equity IRR to the hurdle, plus structural what-ifs. */
export function winLevers(base: Inputs, breakevenPpa: number | null): Lever[] {
  const hurdle = base.valuation.equityHurdle;
  const irrWith = (f: Override) => quickMetrics(applyOverride(base, f)).equityIrr;
  const gap = (f: Override) => (irrWith(f) ?? -1) - hurdle;
  const capexCut = solve((x) => gap((i) => { i.capex.overrunPct = base.capex.overrunPct + x; }), -0.7, 0.5);
  const cfNeeded = solve((x) => gap((i) => { i.technical.generationMultiplier = x; }), 0.5, 2);
  const levers: Lever[] = [
    { id: 'ppa', label: 'Higher PPA price', description: 'Contract price that gives exactly the hurdle return', value: breakevenPpa === null ? 'n/a' : `$${breakevenPpa.toFixed(1)}/MWh`, equityIrr: hurdle },
    { id: 'capex', label: 'Lower CAPEX', description: 'Installed cost that gives exactly the hurdle return', value: capexCut === null ? 'n/a' : `$${(base.capex.costPerWac * (1 + base.capex.overrunPct + capexCut)).toFixed(2)}/Wac`, equityIrr: hurdle },
    { id: 'gen', label: 'More energy', description: 'Output uplift needed (better site, bifacial modules, less curtailment)', value: cfNeeded === null ? 'n/a' : `${cfNeeded >= 1 ? '+' : ''}${((cfNeeded - 1) * 100).toFixed(0)}%`, equityIrr: hurdle },
    { id: 'ptax', label: 'Property-tax exclusion', description: 'If California\'s solar exclusion still applied (it ends Jan 1, 2027)', value: '', equityIrr: irrWith((i) => { i.opex.propertyTaxRate = 0; }) },
    { id: 'noDebt', label: 'No project debt', description: 'Equity funds everything; helps when debt costs more after tax than the project earns', value: '', equityIrr: irrWith((i) => { i.financing.allEquity = true; }) },
  ];
  return levers;
}
