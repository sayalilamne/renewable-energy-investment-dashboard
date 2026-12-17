# Engine documentation

The financial engine lives in `src/engine/`. It is plain TypeScript with no UI or browser dependencies, so it runs in the dashboard, in Node scripts and in tests alike. Everything the dashboard shows comes from one call:

```ts
import { DEFAULT_INPUTS, runModel } from './src/engine';
const result = runModel(DEFAULT_INPUTS);   // ModelResult
result.metrics.equityIrr;                  // 0.035 (annual, decimal)
```

## Data flow

```
defaults.json ─► Inputs ─► timeline ─► generation ─► revenue ─► costs (OPEX, CAPEX)
                                                        │
                                                        ▼
                         ┌──── circular block (fixed-point iteration) ────┐
                         │ tax ─► CFADS ─► sculpted debt service ─► debt  │
                         │   ▲                                      │     │
                         │   └── interest, IDC, fee, DSRA ◄─────────┘     │
                         └────────────────────────────────────────────────┘
                                                        │
                                                        ▼
               periods[] (124 quarters) ─► metrics ─► break-even PPA ─► checks
```

## Modules

| File | Responsibility | Key exports |
|---|---|---|
| `defaults.json` | Every input with its default value. Units are in the field names or in `src/data/inputMeta.ts`. | |
| `types.ts` | `Inputs`, `Period`, `SourcesUses`, `Metrics`, `Check`, `ModelResult` | `DEFAULT_INPUTS` |
| `timeline.ts` | Builds construction and operating quarters from the financial-close year, build length and delay | |
| `generation.ts` | Quarterly MWh: capacity × 8760 × CF × seasonal share × degradation × losses × P-value factor | `Z_SCORES`, `exceedanceFactor`, `quarterlyGeneration` |
| `revenue.ts` | PPA price during the contract, merchant price × capture factor after; resource adequacy | |
| `costs.ts` | Hard and soft CAPEX, the construction spend curve, quarterly OPEX lines (inflated, except property tax on a declining assessed value) | `hardCost`, `devSoftCost`, `capexSpend`, `quarterlyOpex` |
| `tax.ts` | Combined federal + California rate, ITC basis reduction, MACRS 5-year and straight-line depreciation, NOLs or sponsor use of losses | `MACRS_5`, `combinedTaxRate`, `taxBasis`, `quarterlyDepreciation`, `runTax` |
| `debt.ts` | Loan rate (swap + margin), target DSCR by period, sculpting | `loanRate`, `targetDscr`, `sculpt` |
| `finance.ts` | NPV (end of period), IRR (bisection), quarterly/annual rate conversion | `npv`, `irr`, `annualise`, `quarterly` |
| `model.ts` | Orchestrates the run, solves the circular block, assembles periods and the balance sheet, computes metrics | `runModel`, `breakevenPpa` |
| `checks.ts` | 11 integrity checks on every result | |
| `scenarios.ts` | Scenario definitions, tornado, IRR heat map, win levers | `SCENARIOS`, `applyOverride`, `runScenarios`, `tornado`, `irrHeatmap`, `winLevers` |

## The circular block

Debt size depends on interest during construction (IDC), the up-front fee and the initial DSRA. Each of those depends on debt size, and tax depends on interest. `runModel` starts from a guess of 60% of CAPEX and repeats: tax → CFADS → sculpted debt service → debt = PV(debt service) capped at 80% of uses → new IDC, fee and DSRA. It stops when the change in debt is below 0.0001 USD, or after 200 passes. `result.iterations` reports how many passes it took.

## Cash-flow conventions

- **Project cash flow** (unlevered, after tax): −CAPEX and initial working capital in construction, then EBITDA − unlevered tax − ΔWC − reserve funding, plus ITC proceeds at COD.
- **Equity cash flow**: −equity contributions, then CFADS − debt service ± DSRA movements + ITC proceeds + sponsor tax benefit (when `tax.lossUse = 'sponsor'`).
- NPVs discount at the end of each quarter, using the quarterly equivalent of the annual rate. IRRs are solved quarterly and annualised as (1 + r)^4 − 1.

## Outputs

`ModelResult` contains:

- `periods`: 124 `Period` rows (4 construction + 120 operating quarters). Each row has generation, revenue lines, OPEX lines, tax, CFADS, debt schedule, reserves, both cash flows and a balance sheet.
- `sourcesUses`: hard cost, soft cost, IDC, fee, DSRA, working capital = debt + equity; ITC and its sale proceeds.
- `metrics`: IRRs, NPVs, MOIC, payback, DSCR (min, avg), LLCR, PLCR, LCOE, break-even PPA, IRR spread against the hurdle, NPV as a share of equity, and a `win`/`loss` verdict.
- `checks`: 11 `{ id, label, passed, detail }` records.

`runModel(inputs, { breakeven: false })` skips the break-even bisection. Scenario and sensitivity sweeps use it because the bisection reruns the model many times.

## Integrity checks

| id | Test |
|---|---|
| `sources-uses` | Total sources equal total uses |
| `generation` | Annual generation reproduces from capacity, CF and losses |
| `revenue` | Revenue = MWh × price, by stream (PPA, merchant, resource adequacy) |
| `cash-flow` | Cash waterfall closes every quarter |
| `balance-sheet` | Assets = liabilities + equity every quarter |
| `debt-rollforward` | Opening + draws − principal = closing; debt is fully repaid at maturity |
| `cfads` | CFADS = EBITDA − tax − ΔWC − reserve funding |
| `dscr` | Every DSCR during the loan equals its target (sculpting holds) |
| `principal` | No negative principal payments |
| `equity` | Equity cash flow = −contributions in construction, distributions in operation |
| `irr` | NPV at the computed IRR is zero |

## Tests

| Command | What runs |
|---|---|
| `npm test` | `src/engine/model.test.ts`: 25 Vitest tests |
| `npm run validate` | `scripts/export-results.ts` writes `validation/ts_results.json` for 12 scenarios. Then `validation/test_model.py` checks each result against the independent NumPy rebuild in `validation/re_model.py` (277 assertions, tolerance 0.01%). |

GitHub Actions runs both on every push to `main` and deploys only if they pass.

## Extending the engine

- **New input:** add it to `defaults.json`, describe it in `src/data/inputMeta.ts` (label, unit, range, Sourced/Illustrative tag), use it in the relevant module, and mirror it in `validation/re_model.py`.
- **New scenario:** add an entry to `SCENARIOS` in `scenarios.ts` with an `apply` function that edits a copy of the inputs.
- **New technology (wind, battery):** add a generation module and a revenue stream. CFADS, debt, tax and returns do not change, because they consume per-period totals.
