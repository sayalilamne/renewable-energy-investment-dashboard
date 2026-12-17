import { ArrowRight, ChevronRight } from 'lucide-react';
import { Card, PageHead } from '../components/ui';
import { useStore } from '../state/store';
import { mult, pct } from '../lib/format';

/** The model as a chain: each box feeds the next. */
function Flow() {
  const steps = [
    ['Generation', 'MWh per quarter'],
    ['Revenue', 'PPA + merchant'],
    ['EBITDA', 'revenue − OPEX'],
    ['CFADS', 'after tax, WC, reserves'],
    ['Debt', 'sculpted to DSCR'],
    ['Equity', 'IRR, NPV, MOIC'],
  ];
  return (
    <div className="flow" aria-label="Calculation flow">
      {steps.map(([a, b], n) => (
        <div key={a}>
          <h3>{a}</h3>
          <p>{b}</p>
          {n < steps.length - 1 && <ArrowRight size={16} aria-hidden />}
        </div>
      ))}
    </div>
  );
}

export default function Methodology() {
  const { inputs: i } = useStore();
  const blocks: { title: string; summary: string; formula: string; detail: string[] }[] = [
    {
      title: '1. Timeline',
      summary: 'Financial close in Q1 2027, four quarters of construction, COD in Q1 2028, then 120 operating quarters.',
      formula: 'COD = FC + construction quarters + delay quarters',
      detail: ['Quarterly periods capture seasonal solar output and match how US project loans are serviced.', 'A construction delay moves COD and adds interest during construction (IDC), which is capitalized into the project cost.'],
    },
    {
      title: '2. Generation and degradation',
      summary: 'Energy (MWh) per quarter from capacity, gross capacity factor, seasonal shape and losses.',
      formula: 'E_q = MWac × 8,760 h × CF × s_q × (1 − d)^(year − 1) × (1 − availability loss) × (1 − curtailment) × k_P\nk_P50 = 1,  k_P90 = 1 − 1.2816 σ_n,  k_P99 = 1 − 2.3263 σ_n\nσ_n = √(σ² − σ_weather² + σ_weather² ÷ n)     for the average of n years',
      detail: [`s_q is the quarter's share of annual output (20 / 30 / 30 / 20% for California). d = ${pct(i.technical.degradation)}/yr. CF is before availability and curtailment losses; the Technical tab shows the net figure.`, `P90 is the energy level beaten with 90% probability. It depends on the period: σ is ${pct(i.technical.sigma)} for a single year, of which ${pct(i.technical.interannualSigma)} is weather that averages out over time. The P90 and P99 scenarios change all 30 years, so they use the 30-year figure. The one-year figure is used only to test a single bad year, on the Risk tab.`, 'Energy is assumed to be normally distributed. P90 and P99 are statistical estimates, not guaranteed output.'],
    },
    {
      title: '3. Revenue',
      summary: 'Contracted output earns the PPA price; the rest earns the CAISO price times a solar capture factor.',
      formula: 'Revenue_q = E_q × [ c × PPA × (1 + g)^(year − 1) + (1 − c) × P_merchant × capture ] + RA_q',
      detail: [`PPA term ${i.revenue.ppaTermYears} years. After it ends, c = 0 and all output is merchant.`, 'The capture factor reflects lower midday prices when many solar plants run at once.'],
    },
    {
      title: '4. Operating costs and EBITDA',
      summary: 'O&M, land, insurance and asset management rise with inflation; property tax follows a declining assessed value.',
      formula: 'EBITDA_q = Revenue_q − (O&M + property tax + land + insurance + asset management)_q',
      detail: ['California\'s solar exclusion (R&TC s.73) ends on Jan 1, 2027, so a new plant pays it.', 'Inverter replacement in year 15 is pre-funded over the 20 quarters before it, through a major maintenance reserve.'],
    },
    {
      title: '5. Tax and depreciation',
      summary: 'Federal 21% plus California 8.84% (deductible), on income after interest and MACRS depreciation.',
      formula: 'Combined rate = 8.84% + 21% × (1 − 8.84%) = 27.98%\nTaxable income = EBITDA − maintenance − interest − depreciation − loan fee share\nEligible cost = 95% × (CAPEX + IDC);  loan fee deducted over the loan\nMACRS basis = eligible cost − 50% × ITC     (5-year: 20 / 32 / 19.2 / 11.52 / 11.52 / 5.76%)',
      detail: ['The 30% ITC (section 48E) is sold for cash at COD (transferability). Under the 2025 OBBBA a project must begin construction by Jul 4, 2026, or be in service by Dec 31, 2027. COD here is Q1 2028, so the base case assumes physical work began by Jul 4, 2026. The full 30% also assumes prevailing wage and apprenticeship rules are met, and that a project started in 2026 passes the foreign-content test (IRS Notice 2026-15). "No tax credit" shows the result if neither date is met.', 'Sponsor mode: early tax losses are used right away by the sponsor and paid to equity. They are never counted in CFADS, so lenders do not lend against them.', 'Stand-alone mode: losses carry forward and can shelter up to 80% of a later year\'s taxable income (IRC s.172).'],
    },
    {
      title: '6. CFADS',
      summary: 'The cash available to pay lenders.',
      formula: 'CFADS_q = EBITDA_q − cash tax_q − Δ working capital_q − maintenance reserve funding_q',
      detail: ['Working capital: 30 days of receivables less 30 days of payables; the first quarter\'s is funded at COD.'],
    },
    {
      title: '7. Debt sizing and sculpting',
      summary: 'Debt is sized from cash flow, not as a fixed share of cost.',
      formula: `DS_q = CFADS_q ÷ target DSCR          (${mult(i.financing.dscrContracted)} contracted, ${mult(i.financing.dscrMerchant)} merchant, blended by revenue)\nDebt = Σ DS_q ÷ (1 + r)^q over the ${i.financing.tenorYears}-year tenor,  capped at ${pct(i.financing.gearingCap, 0)} of total uses\nInterest_q = opening balance × r;  principal_q = DS_q − interest_q`,
      detail: [`r = (swap ${pct(i.financing.baseRate, 2)} + margin ${pct(i.financing.margin, 2)}) ÷ 4 per quarter.`, 'Debt, IDC, fees and the DSRA depend on each other, so the engine solves them together by iteration until the change is below $0.0001.', 'DSRA holds the next two quarters of debt service.'],
    },
    {
      title: '8. Coverage ratios',
      summary: 'How comfortably cash covers debt.',
      formula: 'DSCR_q = CFADS_q ÷ DS_q\nLLCR = PV(CFADS over the loan life) ÷ debt\nPLCR = PV(CFADS over the project life) ÷ debt',
      detail: ['Lock-up at 1.10x (distributions trapped) and default at 1.05x are shown as reference lines on the debt charts.'],
    },
    {
      title: '9. Returns and valuation',
      summary: 'Project returns ignore financing; equity returns are what the sponsor keeps.',
      formula: 'Project CF = −CAPEX − initial working capital, then after-tax CFADS (unlevered) + ITC\nEquity CF = −equity contributions, then CFADS − debt service − Δ DSRA + ITC + tax benefit\nNPV = Σ CF_t ÷ (1 + r)^t;  IRR: the rate where NPV falls through 0;  annual = (1 + quarterly)^4 − 1',
      detail: [`Win or loss = equity IRR − ${pct(i.valuation.equityHurdle, 0)} hurdle (percentage points), and equity NPV ÷ PV of equity invested (%).`, 'Equity multiple = cash returned ÷ cash paid in, including later top-ups of the debt service reserve. Payback = first operating year with cumulative equity cash flow ≥ 0.'],
    },
  ];
  return (
    <>
      <PageHead eyebrow="Methodology" title="How the model works" sub="A quarterly project-finance model with sculpted debt. Open any step for the formula, units and reasoning." />
      <Card title="Calculation flow" sub="Each block feeds the next; debt is sized from cash flow">
        <Flow />
      </Card>
      <Card title="Steps and formulas" sub="All money in nominal USD; energy in MWh" className="mt">
        {blocks.map((b, n) => (
          <details className="learn" key={b.title} open={n === 6}>
            <summary>
              <ChevronRight size={16} />
              <b>{b.title}</b>
              <span>{b.summary}</span>
            </summary>
            <div className="learn-body">
              <div className="formula">{b.formula}</div>
              {b.detail.map((d) => (
                <p key={d}>{d}</p>
              ))}
            </div>
          </details>
        ))}
      </Card>
      <Card title="How the numbers are checked" sub="The model is only trusted when every check passes" className="mt">
        <div className="prose">
          <p>Thirteen checks run on every recalculation: sources = uses, cash flow and balance sheet tie-outs, every balance ending at zero, debt roll-forward, CFADS, sculpted DSCR, interest cover, equity cash flows, IRR and whether the debt sizing settled. Their status is the badge at the top right.</p>
          <p>A separate Python rebuild matches the TypeScript engine to within 0.01% across sixteen cases, including no debt, no revenue and negative prices. Because both follow the same method, both are also tested on simplified projects whose IRR, LCOE and debt size can be worked out by hand with the annuity formula.</p>
          <p>Where the base case is generous: the $61/MWh PPA is a North American average, while Berkeley Lab puts recent CAISO contracts at about $25-35/MWh. Curtailment is 2%, against a CAISO solar average of 3.8% in 2025. Merchant sales are about 40% of lifetime revenue, above the 25-30% limit cited by lenders. Links are on the Sources page.</p>
          <p>Simplifications: one senior term loan (construction loan converts at COD), no tax-equity partnership flip, no distribution lock-up modeling, property tax on a straight-line assessed value, state depreciation follows federal. California does not follow federal bonus depreciation, so the bonus cases are slightly optimistic on state tax. The federal limit on interest deductions (IRC s.163(j)) is not modeled. The balance sheet is on a tax basis, not GAAP.</p>
        </div>
      </Card>
    </>
  );
}
