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
| `generation.ts` | Quarterly MWh: capacity × 8760 × CF × seasonal share × degradation × losses × P-value factor. Uncertainty depends on the averaging period | `Z_SCORES`, `energySigma`, `exceedanceFactor`, `quarterlyGeneration` |
| `revenue.ts` | PPA price during the contract, merchant price × capture factor after; resource adequacy | |
| `costs.ts` | Hard and soft CAPEX, the construction spend curve, quarterly OPEX lines (inflated, except property tax on a declining assessed value) | `hardCost`, `devSoftCost`, `capexSpend`, `quarterlyOpex` |
| `tax.ts` | Combined federal + California rate, ITC basis reduction, MACRS 5-year and straight-line depreciation, loan fee deduction, sponsor use of losses or carry-forward with the 80% limit | `MACRS_5`, `combinedTaxRate`, `taxBasis`, `quarterlyDepreciation`, `quarterlyFeeAmortisation`, `runTax` |
| `debt.ts` | Loan rate (swap + margin), target DSCR blended by revenue stream, sculpting | `loanRate`, `targetDscr`, `sculpt` |
| `finance.ts` | NPV (end of period), IRR (outward search from zero, then bisection), quarterly/annual rate conversion | `npv`, `irr`, `annualise`, `quarterly` |
| `model.ts` | Orchestrates the run, solves the circular block, assembles periods and the balance sheet, computes metrics | `runModel`, `breakevenPpa` |
| `checks.ts` | 13 integrity checks on every result | |
| `scenarios.ts` | Scenario definitions, tornado, IRR heat map, win levers | `SCENARIOS`, `applyOverride`, `runScenarios`, `tornado`, `irrHeatmap`, `winLevers`, `oneYearStressDscr` |

## The circular block

Debt size depends on interest during construction (IDC), the up-front fee and the initial DSRA. Each of those depends on debt size, and tax depends on interest. `runModel` starts from a guess of 60% of CAPEX and repeats: tax → CFADS → sculpted debt service → debt = PV(debt service) capped at 80% of uses → new IDC, fee and DSRA. It stops when the change in debt is below 0.0001 USD, or after 200 passes. `result.iterations` reports how many passes it took, and the `converged` check fails if it runs out. The base case takes 10 passes. In 2,000 random projects the most was 16.

When a quarter has both PPA and merchant revenue, each stream is sized at its own DSCR: target = 1 ÷ (PPA share ÷ 1.30 + merchant share ÷ 1.75).

## Energy uncertainty (P50, P90, P99)

- One-year uncertainty σ = 6% has two independent parts: year-to-year weather (3%) and everything that does not average out, such as resource, model and measurement error.
- Over n years: σ_n = √(σ² − σ_weather² + σ_weather² ÷ n). For 30 years this gives 5.2%.
- The P90 and P99 **scenarios** change every year, so they use σ_30 and resize the debt.
- `oneYearStressDscr` keeps the base loan and lets **one** year fall to its one-year P90 or P99. Base case: 1.12x and 0.98x.
- Both percentages are illustrative and the distribution is assumed normal. Neither P90 nor P99 is guaranteed output.

## Tax and the three statements

- **Income:** EBITDA − maintenance − interest − MACRS depreciation − loan fee share = taxable income.
- **Tax credit:** 30% × 95% × (CAPEX + interest during construction). The loan fee is excluded and deducted evenly over the loan.
- **Balance sheet:** tax basis, not GAAP. Half the credit is taken off the plant at COD (IRC s.50(c)(3)), so the plant, debt, reserves and equity all end at zero.
- **Losses:** in `sponsor` mode the sponsor uses them at once and the benefit goes to equity, never into CFADS. In `standalone` mode they carry forward and can shelter up to 80% of a later year's income (IRC s.172).

## Cash-flow conventions

- **Project cash flow** (unlevered, after tax): −CAPEX and initial working capital in construction, then EBITDA − unlevered tax − ΔWC − reserve funding, plus ITC proceeds at COD.
- **Equity cash flow**: −equity contributions, then CFADS − debt service ± DSRA movements + ITC proceeds + sponsor tax benefit (when `tax.lossUse = 'sponsor'`).
- NPVs discount at the end of each quarter, using the quarterly equivalent of the annual rate. IRRs are solved quarterly and annualised as (1 + r)^4 − 1.

## Outputs

`ModelResult` contains:

- `periods`: 124 `Period` rows (4 construction + 120 operating quarters). Each row has generation, revenue lines, OPEX lines, tax, CFADS, debt schedule, reserves, both cash flows and a balance sheet.
- `sourcesUses`: hard cost, soft cost, IDC, fee, DSRA, working capital = debt + equity; ITC and its sale proceeds.
- `metrics`: IRRs, NPVs, MOIC, payback, DSCR (min, avg), LLCR, PLCR, LCOE, break-even PPA, IRR spread against the hurdle, NPV as a share of equity, and a `win`/`loss` verdict.
- `checks`: 13 `{ id, label, passed, detail }` records.

`runModel(inputs, { breakeven: false })` skips the break-even bisection. Scenario and sensitivity sweeps use it because the bisection reruns the model many times.

## Integrity checks

| id | Test |
|---|---|
| `sources-uses` | Total sources equal total uses |
| `generation` | Annual generation reproduces from capacity, CF and losses |
| `revenue` | Revenue = MWh × price, by stream (PPA, merchant, resource adequacy) |
| `cash-flow` | Cash waterfall closes every quarter |
| `balance-sheet` | Assets = liabilities + equity every quarter |
| `closeout` | Every balance ends the project at zero |
| `debt-rollforward` | Opening + draws − principal = closing; debt is fully repaid at maturity |
| `cfads` | CFADS = EBITDA − tax − ΔWC − reserve funding |
| `dscr` | Every DSCR during the loan equals its target (sculpting holds) |
| `principal` | Debt service covers interest in every quarter |
| `converged` | The debt sizing settled |
| `equity` | Equity cash flow = −contributions in construction, distributions in operation |
| `irr` | NPV at the computed IRR is zero |

## Tests

| Command | What runs |
|---|---|
| `npm test` | 44 Vitest tests. `model.test.ts` covers behavior (scenario direction, sculpting, leverage). `benchmarks.test.ts` covers known answers, edge cases and 400 random projects |
| `npm run validate` | Exports 16 cases to `validation/ts_results.json`, then runs 424 pytest checks: `test_model.py` compares them with the NumPy model in `re_model.py` (tolerance 0.01%), and `test_benchmarks.py` tests the NumPy model against annuity formulas |

GitHub Actions runs both on every push to `main` and deploys only if they pass.

The two models share one method. Agreement between them shows that the code does what was intended, not that the intention is right. The annuity benchmarks and the tax review below cover part of that gap.

## Review, December 2026

| Finding | Correction |
|---|---|
| P90 and P99 scenarios applied a one-year percentile to all 30 years | They use the uncertainty of the 30-year average. One weak year is tested separately |
| Half the tax credit stayed on the balance sheet at the end of the project | Taken off the plant at COD; a new check confirms every balance ends at zero |
| The loan fee was included in the tax credit basis | Excluded, and deducted over the loan |
| Carried-forward losses could shelter all income | Limited to 80%, as federal law requires |
| Partly contracted projects used the contracted DSCR for all revenue | Blended by revenue |
| IRR could return a meaningless root for unusual cash flows | Defined search rule, and "n/a" when no IRR exists |
| A debt sizing loop that failed to settle was not reported | New check |
| A shorter construction period lost part of the build cost | Spending is rescaled to the full budget |

Tax rules were read in the official text: 26 U.S.C. 48E, 168(e)(3)(B)(viii) and 172, and IRS Notices 2025-42 and 2026-15.

**Known gaps.** The section 163(j) limit on interest deductions is not modeled. Without the tax credit, the model still uses 5-year depreciation. California depreciation and losses follow federal rules. Tax years are operating years.

## Extending the engine

- **New input:** add it to `defaults.json`, describe it in `src/data/inputMeta.ts` (label, unit, range, Sourced/Illustrative tag), use it in the relevant module, and mirror it in `validation/re_model.py`.
- **New scenario:** add an entry to `SCENARIOS` in `scenarios.ts` with an `apply` function that edits a copy of the inputs.
- **New technology (wind, battery):** add a generation module and a revenue stream. CFADS, debt, tax and returns do not change, because they consume per-period totals.
