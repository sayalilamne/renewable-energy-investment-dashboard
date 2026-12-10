import type { Inputs, Metrics } from './types';
import { runModel } from './model';

export type Override = (i: Inputs) => void;

export interface Scenario {
  id: string;
  label: string;
  description: string;
  apply: Override;
}

/** Named scenarios. Each starts from the user's current inputs and changes only what it lists. */
export const SCENARIOS: Scenario[] = [
  { id: 'base', label: 'Base case', description: 'Current assumptions', apply: () => {} },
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
    description: 'Project misses the OBBBA placed-in-service deadline: no ITC',
    apply: (i) => {
      i.tax.creditMode = 'NONE';
    },
  },
  { id: 'p90', label: 'P90 generation', description: 'One-year P90 energy (z = 1.28)', apply: (i) => { i.technical.productionCase = 'P90'; } },
  { id: 'p99', label: 'P99 generation', description: 'One-year P99 energy (z = 2.33)', apply: (i) => { i.technical.productionCase = 'P99'; } },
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
  { id: 'delay', label: 'Construction delay', lowLabel: '+2 qtrs', highLabel: 'none', low: (i) => { i.project.delayQuarters += 2; }, high: () => {} },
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
