// Writes the TypeScript engine's results for every scenario so the Python validator can compare them.
import { writeFileSync } from 'node:fs';
import { DEFAULT_INPUTS, runModel, SCENARIOS, applyOverride } from '../src/engine/index';

const extra = [
  { id: 'standalone-tax', apply: (i: any) => { i.tax.lossUse = 'standalone'; } },
  { id: 'all-equity', apply: (i: any) => { i.financing.allEquity = true; } },
  { id: 'delay-2q', apply: (i: any) => { i.project.delayQuarters = 2; } },
  { id: 'mixed-contract', apply: (i: any) => { i.revenue.contractedShare = 0.6; i.revenue.merchantPriceBase = 60; } },
  { id: 'gearing-cap-binds', apply: (i: any) => { i.financing.gearingCap = 0.25; } },
  { id: 'negative-merchant', apply: (i: any) => { i.revenue.merchantPriceBase = -5; } },
  { id: 'no-revenue', apply: (i: any) => { i.revenue.ppaPrice = 0; i.revenue.merchantPriceBase = 0; } },
];
const out = [...SCENARIOS, ...extra].map((s) => {
  const inputs = applyOverride(DEFAULT_INPUTS, s.apply);
  const r = runModel(inputs);
  const col = (k: keyof (typeof r.periods)[number]) => r.periods.map((p) => p[k]);
  return {
    id: s.id,
    inputs,
    metrics: r.metrics,
    sourcesUses: r.sourcesUses,
    series: Object.fromEntries(
      (['generationMWh', 'revenue', 'opex', 'ebitda', 'tax', 'taxBenefit', 'cfads', 'debtService', 'interest', 'principal', 'equityCashFlow', 'projectCashFlow', 'capexSpend', 'idc'] as const).map((k) => [k, col(k)]),
    ),
  };
});
writeFileSync(new URL('../validation/ts_results.json', import.meta.url), JSON.stringify(out));
console.log(`wrote ${out.length} scenarios`);
