# Renewable Energy Investment Intelligence - Dashboard

**Is a utility-scale solar project financially viable, and how should it be financed?**

An interactive project-finance model and dashboard for a hypothetical **100 MWac solar PV plant in California (CAISO SP15)**. It is modelled quarterly over a 30-year operating life, using US federal and California tax rules and cited public data. You can change any assumption in the browser, and the whole model reruns instantly: debt sizing, tax, returns, scenarios and sensitivities.

**Live dashboard:** https://sayalilamne.github.io/renewable-energy-investment-dashboard/

> Hypothetical case study for learning and portfolio purposes. It is not investment advice.

---

## What the dashboard answers

| Question | Where |
|---|---|
| Does the project clear the investor's hurdle? By how much does it win or lose? | Executive Summary (verdict banner: equity IRR vs 9% hurdle, NPV as % of equity) |
| What would it take to win? | Executive Summary, "What it takes to win" (break-even PPA, target CAPEX, energy uplift, policy levers) |
| How much debt can the project carry? | Analysis, Debt (DSCR-sculpted sizing, DSCR, LLCR and PLCR) |
| What drives the result? | Analysis, Risk (tornado, IRR heat map, scenarios, P50/P90/P99) |
| How is every number calculated? | Methodology (formulas with units) |
| Where do the inputs come from? | Sources & Citations |

Navigation follows a fixed path, with arrows between each stop: **Instructions → Perspective → Assumptions → Methodology → Analysis → Executive Summary → Sources & Citations**. A role selector (Developer, Investor, Lender, Asset Manager) reorders the headline KPIs for each audience.

## Scenarios

The base case is the honest post-2027 result. The other scenarios show what changes it.

| Scenario | What changes | Equity IRR | vs 9% hurdle |
|---|---|---|---|
| Base case (post-2027) | Cited 2026 inputs; California property tax applies | 3.5% | −5.5 pp |
| Pre-2027 build | Built in 2026, so the solar property-tax exclusion (R&TC s.73) applies | 6.0% | −3.0 pp |
| Best case, post-2027 | 20-yr PPA, 33% capacity factor, 1.69 USD/Wac, 100% bonus depreciation | 9.7% | +0.7 pp |
| Best case, pre-2027 | Best-case terms plus the property-tax exclusion | 14.8% | +5.8 pp |
| Upside | CAPEX −10%, PPA +10%, merchant +15% | 8.8% | −0.2 pp |
| Downside | CAPEX +10%, OPEX +10%, PPA −10%, merchant −20%, rates +100 bp | −2.0% | −11.0 pp |
| No tax credit | Misses both ITC deadlines | −0.3% | −9.3 pp |
| P90 / P99 generation | One-year P90 / P99 energy | 1.9% / 0.5% | −7.1 / −8.5 pp |

Each best-case lever sits at the favourable end of a published range: LBNL reports that 75% of PPAs run 20–25 years, that capacity factors average 33% in the sunniest regions, and a 1.69 USD/Wac capacity-weighted mean installed cost. NREL's ATB rates the best resource classes at 32.9–34.0%. Results are at default inputs and update live in the dashboard.

## Model at a glance

- **Timeline:** financial close in 2027 Q1, four quarters of construction, COD in 2028 Q1, then 120 operating quarters.
- **Generation:** capacity factor with a seasonal shape, degradation, availability and curtailment losses. P50, P90 and P99 cases come from the one-year energy uncertainty (σ, 6%).
- **Revenue:** a 15-year contracted PPA, then merchant energy at a CAISO solar capture price.
- **Costs:** O&M, land lease, insurance and asset management, rising with inflation, plus California property tax on a declining assessed value. The inverter replacement is pre-funded through a maintenance reserve (MMRA).
- **Tax:** 21% federal and 8.84% California corporate tax. The 30% ITC (s.48E) is sold by transfer at 0.92. COD falls after the Dec 31, 2027 in-service deadline, so the base case assumes physical work began by Jul 4, 2026, and that prevailing wage and apprenticeship rules are met. MACRS 5-year depreciation with the basis reduced for the ITC, and optional bonus depreciation. Tax losses can be used by the sponsor or carried forward as NOLs.
- **Debt:** sized by sculpting. Debt service = CFADS ÷ target DSCR (1.30x contracted, 1.75x merchant), and debt = PV of debt service, capped at 80% of uses. Interest during construction, fees and the DSRA are solved as one circular block by fixed-point iteration.
- **Outputs:** equity and project IRR, NPV, MOIC, payback, min and average DSCR, LLCR, PLCR, LCOE, break-even PPA.
- **Project and equity cash flows are kept separate**, so leverage effects are visible.

## Architecture

```
src/
  engine/        Pure TypeScript financial engine (no UI code; runs in the browser)
    defaults.json  Every input, with its source
    timeline · generation · revenue · costs · tax · debt · finance · model
    scenarios.ts   Scenarios, tornado, heat map, win levers
    checks.ts      11 integrity checks run on every recalculation
    model.test.ts  Vitest unit tests
  state/         React context: inputs, scenario, role, hash routing, localStorage
  components/    Shell (control bar, page nav), section stepper, ECharts wrapper, UI kit
  pages/         Instructions, Perspective, Executive, Assumptions, Methodology, Analysis, Sources
  data/          Glossary tooltips, citations, input metadata, role definitions
validation/      Independent Python (NumPy) rebuild of the model plus pytest cross-checks
scripts/         export-results.ts writes engine outputs for the Python cross-check
```

Full engine reference: [docs/ENGINE.md](docs/ENGINE.md).

**Stack:** React 19, TypeScript, Vite, Apache ECharts, Lucide icons, Raleway and Inter. Python 3 with NumPy and pytest is used for validation only. GitHub Actions deploys to GitHub Pages.

## Validation

The model is checked three independent ways:

1. **In-engine checks (11)**, run live and shown as a badge at the top right: sources equal uses, the balance sheet balances, the debt roll-forward ties, CFADS reconciles, DSCR meets target, there is no negative principal, the cash-flow waterfall closes, and the IRR reproduces its NPV of zero.
2. **Unit tests (Vitest, 25):** finance maths, P-value ordering, scenario direction, sculpting, leverage behaviour.
3. **Independent Python rebuild (pytest, 277 assertions across 12 scenarios):** written separately from the TypeScript engine, it must match every headline metric and quarterly series to within 0.01%. A planted error was used to confirm the suite catches mistakes.

## Run it locally

Requires Node 20.19+ (22 recommended). Python 3.10+ is needed only for the cross-check.

```bash
npm ci
npm run dev        # http://localhost:5173/renewable-energy-investment-dashboard/
npm test           # TypeScript unit tests
pip install -r validation/requirements.txt
npm run validate   # export engine results, then run the Python cross-check
npm run build      # production build in dist/
```

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`. The workflow runs the unit tests and the Python cross-check, builds the site, and publishes it to GitHub Pages. If any test fails, nothing is deployed. One-time setup: in **Settings → Pages**, set **Source** to **GitHub Actions**.

## Data sources

All defaults come from public data and are cited in the app, where each input is tagged *Sourced* or *Illustrative*:

- Lawrence Berkeley National Laboratory, *Utility-Scale Solar, 2026 Edition*: CAPEX, O&M, ILR, plus CAISO PPA price and curtailment cross-checks
- NREL, *Annual Technology Baseline 2024*: capacity factor, degradation
- CAISO Department of Market Monitoring, *2025 Annual Report*: merchant prices, curtailment
- LevelTen Energy PPA Price Index, Q2 2026 (via PV Tech): PPA price
- Norton Rose Fulbright, *Cost of Capital: 2026 Outlook*: swap rate, margins, DSCR
- SEIA: ITC (s.48E) eligibility after the 2025 budget law, and MACRS treatment
- IRS Notice 2025-42 and 26 U.S.C. section 48E: construction-start rule and 30% credit rate
- KPMG: California's treatment of federal bonus depreciation
- California R&TC section 73 and SB 710: sunset of the solar property-tax exclusion

## Roadmap

- Wind and battery storage add-ons
- Monte Carlo simulation for the P-value cases

---

© Sayali Lamne. Code shared for review; please ask before reusing the model.
