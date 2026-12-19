# Renewable Energy Investment Intelligence - Dashboard

**100 MWac solar project · California · 30 years, quarter by quarter.** An investment screening tool for solar developers and equity investors to test whether a utility-scale project pays its investor, how to finance it, and what it would take to clear the hurdle.

[![Cover image showing the executive summary of the dashboard](docs/images/cover.png)](https://sayalilamne.com/renewable-energy-investment-dashboard/)

**[Open the live dashboard →](https://sayalilamne.com/renewable-energy-investment-dashboard/)**

An interactive project finance model of a hypothetical 100 MW solar plant in California. Change any assumption in the browser and the full 30-year model reruns: energy, revenue, tax, debt sizing and investor returns.

**The short answer:** at today's public prices the project can carry debt but does not pay its investor enough. Equity earns 3.5% a year against a 9% target. It would need a power price of about $76.50/MWh instead of $61, or build costs about 21% lower.

> A hypothetical case study for learning and portfolio use. It is not investment advice.

**Contents:** [Business problem](#1-business-problem) · [Use case](#2-use-case) · [Methodology](#3-methodology) · [Data sources](#4-data-sources) · [Technical architecture](#5-technical-architecture) · [Results](#6-results) · [Validation](#7-validation) · [Limitations](#8-limitations) · [Live demo](#9-live-demo) · [Roadmap](#10-future-roadmap)

## 1. Business problem

A solar project costs about $193 million before it earns a dollar. The sponsor has to decide whether to build it, how much to borrow, and what has to be true for the investment to pay off.

The dashboard supports three decisions:

- **Invest or not.** Does the return on equity beat the 9% target?
- **How to finance it.** How much debt can the cash flow support, and does borrowing help?
- **What to negotiate.** Which change matters most: power price, build cost, energy output or tax treatment?

## 2. Use case

Built for two main users: **solar developers**, who need to know what power price and build cost make a project work, and **equity investors**, who need to know whether it earns their target return. Lenders and asset managers can use it too. Choose a perspective and the dashboard puts that person's numbers first.

| Who | Question they bring | Numbers shown first |
|---|---|---|
| Developer | What power price or build cost makes this work? | Break-even power price, cost of energy |
| Investor | Does my equity earn enough for the risk? | Equity IRR, net present value, payback |
| Lender | Will cash flow cover the loan, even in a weak year? | Debt service coverage, loan life coverage |
| Asset manager | What drives output and operating cost? | Energy, revenue, operating cost |

## 3. Methodology

The model runs by quarter: 4 quarters of construction, then 120 quarters (30 years) of operation.

```mermaid
flowchart LR
  A[Energy] --> B[Revenue] --> C[Operating profit] --> D[Cash available<br/>for debt service]
  D --> E[Debt size and<br/>repayment] --> F[Cash to equity] --> G[IRR and NPV]
  E -- interest changes tax --> D
```

1. **Energy.** Capacity × capacity factor × season, less degradation (0.7% a year), downtime and curtailment.
2. **Revenue.** A 15-year power purchase agreement (PPA) at a fixed price, then market sales at a discount for midday solar.
3. **Costs.** Build cost, operations, land, insurance, property tax and a reserve for replacing inverters in year 15.
4. **Tax.** Federal and California income tax, 5-year accelerated depreciation, and a 30% investment tax credit sold for cash.
5. **Debt.** Each quarter's loan payment is set so that cash covers it 1.30 times under contract and 1.75 times on market sales. The loan is the present value of those payments. This is called debt sculpting.
6. **Returns.** Internal rate of return (IRR) and net present value (NPV), for the project as a whole and for the equity investor.

**P50, P90 and P99.** P50 is the middle estimate of energy output. P90 is the level that should be beaten 90% of the time. A single year varies more than a 30-year average, because good and bad weather years cancel out, so the model keeps the two apart:

| Uncertainty in energy | P90 vs P50 | P99 vs P50 | Used for |
|---|---:|---:|---|
| One single year | −7.7% | −14.0% | Testing whether the loan survives one bad year |
| Average of 30 years | −6.7% | −12.2% | The P90 and P99 scenarios |

These are statistical estimates that assume a normal distribution. They are not guarantees of output.

Formulas are on the dashboard's Methodology page. Code-level detail is in [docs/ENGINE.md](docs/ENGINE.md).

## 4. Data sources

Every input is tagged in the app as **S** (sourced from public data) or **I** (illustrative, my assumption). The Sources page links to each document.

| Input | Value | Type | Source |
|---|---|---|---|
| Build cost | $1.77/Wac | Sourced | Berkeley Lab, *Utility-Scale Solar, 2026 Edition* |
| Operations and maintenance | $11/kWac a year | Sourced | Berkeley Lab |
| Capacity factor, degradation | 30%, 0.7% a year | Sourced | NREL, *Annual Technology Baseline 2024* |
| PPA price | $61/MWh | Sourced | LevelTen Energy index, Q2 2026, via PV Tech |
| Market power price | $39/MWh | Sourced | California ISO, *2025 Annual Report* |
| Loan rate and coverage targets | 5.85%; 1.30x and 1.75x | Sourced | Norton Rose Fulbright, *Cost of Capital: 2026 Outlook* |
| Tax credit, depreciation, loss limit | 30%; 5 years; 80% | Sourced | 26 U.S.C. 48E, 168 and 172; IRS Notices 2025-42 and 2026-15 |
| Property tax on solar | Applies from 2027 | Sourced | California Revenue and Taxation Code section 73 |
| Investor's target return | 9% after tax | Illustrative | |
| Energy uncertainty | 6% for one year, of which 3% weather | Illustrative | Method follows Solargis guidance |
| Solar price discount, curtailment, inflation | 0.70; 2%; 2.5% | Illustrative | |

## 5. Technical architecture

The model runs entirely in the browser, so there is no server and nothing a visitor enters leaves their device.

```
src/engine/      Financial model in TypeScript, with no user interface code
src/pages/       The eight dashboard pages
src/components/  Navigation, charts and shared controls
src/data/        Input descriptions, glossary and citations
src/state/       Inputs, scenario and perspective
validation/      Second version of the model in Python, with tests
scripts/         Exports results for the Python comparison
```

**Built with** React 19, TypeScript, Vite and Apache ECharts. Python, NumPy and pytest are used for validation. GitHub Actions runs every test on each push to `main` and publishes to GitHub Pages only if they pass.

## 6. Results

The base case uses the sourced inputs above, for a plant that starts operating in 2028.

| Base case | Result | What it means |
|---|---:|---|
| Equity IRR | 3.5% | 5.5 points below the 9% target |
| Equity NPV | −$25.4M | The equity is worth about 21% less than was paid in |
| Project IRR, before debt | 4.0% | Less than debt costs after tax (4.2%), so borrowing lowers returns |
| Debt | $69.7M (36% of cost) | Limited by cash flow, not by the 80% cap |
| Lowest debt coverage | 1.30x | Meets the lender's target |
| Coverage if a one-in-100 weak year falls at the worst time | 0.98x | Just short, so the cash reserve would be needed |

![Bar chart of equity IRR for nine scenarios against the 9 percent target, and the changes that would reach it](docs/images/scenarios.png)

| Scenario | What changes | Equity IRR | vs 9% target |
|---|---|---:|---:|
| Base case | Built from 2027, property tax applies | 3.5% | −5.5 pts |
| Pre-2027 build | Keeps California's solar property tax exclusion | 5.9% | −3.1 pts |
| Best case, post-2027 | 20-year PPA, sunnier site, lower build cost, faster depreciation | 9.6% | +0.6 pts |
| Best case, pre-2027 | The same, with the property tax exclusion | 14.5% | +5.5 pts |
| Upside | Build cost −10%, PPA +10%, market price +15% | 8.7% | −0.3 pts |
| Downside | Costs +10%, PPA −10%, market price −20%, rates +1 pt | −2.1% | −11.1 pts |
| No tax credit | Misses both federal deadlines | −0.3% | −9.3 pts |
| P90 energy for life | 30-year average at its P90 level | 2.0% | −7.0 pts |
| P99 energy for life | 30-year average at its P99 level | 0.9% | −8.1 pts |

**What the model shows:** a project can satisfy its lender and still be a poor investment. Debt is sized to fit the cash flow, so the lender is protected and the investor absorbs the shortfall.

**The recommendation:** do not take the base case to financial close; re-price first. The Recommendation & delivery page turns the result into a one-page decision memo: the decision, five options with their effect in the model, the recommendation, what to watch, and who owns each lever, how long it takes and what it depends on. Its figures rerun with every input; the delivery times are indicative judgements, not model outputs.

![Decision memo: the problem, goals, five options with their effect on equity IRR, and the recommendation to re-price before financial close](docs/images/recommendation.png)

![Chart ranking which inputs move equity IRR the most, led by build cost and PPA price](docs/images/sensitivity.png)

## 7. Validation

| Layer | What it does |
|---|---|
| 13 live checks | Run on every change and shown in the app. Examples: sources equal uses, the balance sheet balances, every account ends at zero, the loan is repaid |
| 44 TypeScript tests | Known answers, edge cases (no debt, no revenue, negative prices, loan maturity) and 400 random projects to confirm that debt sizing settles |
| Second model in Python | Must match the first to within 0.01% for every headline result and the main quarterly series, across 16 cases |
| Hand-solvable projects | Both models are tested on simplified projects whose IRR, energy cost and loan size follow from the textbook annuity formula |

**How independent is the Python model?** It is written separately and solves for IRR in a different way, so it catches coding errors. It follows the same method, so it cannot prove the method is right. That is why the hand-solvable projects and the review of tax rules against official sources were added.

A review of the engine in December 2026 corrected several points, including how P90 was applied over 30 years and how the tax credit reduces the plant's value on the balance sheet. The list is in [docs/ENGINE.md](docs/ENGINE.md#review-december-2026).

## 8. Limitations

- **The base case is generous in places.** The $61/MWh PPA is a North American figure. Berkeley Lab puts recent California contracts nearer $25 to $35/MWh. Market sales are about 40% of lifetime revenue, above the 25% to 30% lenders say they prefer.
- **The tax credit is assumed, not certain.** It requires construction to have started by July 4, 2026, wage and apprenticeship rules to be met and, for a 2026 start, a limit on foreign-made equipment.
- **Tax is simplified.** The federal limit on interest deductions (section 163(j)) is not modeled, and California tax follows federal depreciation, which flatters the faster-depreciation cases.
- **Financing is simplified.** One loan, no tax equity partnership, no refinancing and no restriction on dividends when coverage is low.
- **Risk is not simulated.** Scenarios and sensitivities change inputs by set amounts. Energy uncertainty percentages are illustrative.
- **One technology, one market.** Solar in California only.

## 9. Live demo

**[sayalilamne.com/renewable-energy-investment-dashboard](https://sayalilamne.com/renewable-energy-investment-dashboard/)**

A two-minute tour:

1. Start on **Overview** for the problem, the target and the solution in three cards.
2. Open **Executive summary** for the verdict and what it would take to reach the target.
3. Open **Assumptions** and drag the PPA price above $76.50. The result turns from a loss to a win.
4. Switch the **Scenario** menu to "Best, post-2027", then "No tax credit".
5. Open **Analysis → Risk & scenarios** to see which inputs matter most.
6. Finish on **Recommendation & delivery** for the decision memo and what implementing it would take.

To run it on your computer (Node 22 recommended, 20.19 or later):

```bash
npm ci
npm run dev        # http://localhost:5173/renewable-energy-investment-dashboard/
npm test           # TypeScript tests
```

To repeat the Python comparison (Python 3.10 or later):

```bash
pip install -r validation/requirements.txt
npm run validate
```

## 10. Future roadmap

1. Interest deduction limit and separate California depreciation
2. Monte Carlo simulation of energy and market prices
3. Battery storage, to sell solar power in the evening
4. Wind projects and markets outside California

---

© Sayali Lamne. Code is shared for review. Please ask before reusing the model.
