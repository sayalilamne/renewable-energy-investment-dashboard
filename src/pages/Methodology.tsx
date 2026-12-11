import { BookOpen, ChevronRight } from 'lucide-react';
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
    <div style={{ display: 'flex', alignItems: 'stretch', gap: 6, flexWrap: 'wrap' }} aria-label="Calculation flow">
      {steps.map(([a, b], n) => (
        <div key={a} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {n > 0 && <ChevronRight size={16} color="#9ca3af" />}
          <div style={{ border: `1.5px solid ${n === 4 ? '#257de0' : '#e6e4de'}`, background: n === 4 ? '#e8f1fc' : '#fff', borderRadius: 10, padding: '10px 14px', minWidth: 120 }}>
            <div style={{ fontWeight: 650, fontSize: 14 }}>{a}</div>
            <div className="muted" style={{ fontSize: 12 }}>{b}</div>
          </div>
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
      detail: ['Quarterly periods capture seasonal solar output and match how US project loans are serviced.', 'A construction delay moves COD and adds interest during construction (IDC), which is capitalised into the project cost.'],
    },
    {
      title: '2. Generation and degradation',
      summary: 'Energy (MWh) per quarter from capacity, capacity factor, seasonal shape and losses.',
      formula: 'E_q = MWac × 8,760 h × CF × s_q × (1 − d)^(year − 1) × (1 − availability loss) × (1 − curtailment) × k_P\nk_P50 = 1,  k_P90 = 1 − 1.2816 σ,  k_P99 = 1 − 2.3263 σ',
      detail: [`s_q is the quarter's share of annual output (20 / 30 / 30 / 20% for California). d = ${pct(i.technical.degradation)}/yr.`, 'P90 means a one-year energy level exceeded 90% of the time. Lenders size or stress debt on it.'],
    },
    {
      title: '3. Revenue',
      summary: 'Contracted output earns the PPA price; the rest earns the CAISO price times a solar capture factor.',
      formula: 'Revenue_q = E_q × [ c × PPA × (1 + g)^(year − 1) + (1 − c) × P_merchant × capture ] + RA_q',
      detail: [`PPA term ${i.revenue.ppaTermYears} years. After it ends, c = 0 and all output is merchant.`, 'The capture factor reflects lower midday prices when many solar plants run at once.'],
    },
    {
      title: '4. Operating costs and EBITDA',
      summary: 'O&M, property tax, land, insurance and asset management, each escalated with inflation.',
      formula: 'EBITDA_q = Revenue_q − (O&M + property tax + land + insurance + asset management)_q',
      detail: ['Property tax is charged on a declining assessed value. California\'s solar exclusion (R&TC s.73) ends on Jan 1, 2027, so a new plant pays it.', 'Inverter replacement in year 15 is pre-funded over the 20 quarters before it, through a major maintenance reserve.'],
    },
    {
      title: '5. Tax and depreciation',
      summary: 'Federal 21% plus California 8.84% (deductible), on income after interest and MACRS depreciation.',
      formula: 'Combined rate = 8.84% + 21% × (1 − 8.84%) = 27.98%\nTaxable income = EBITDA − maintenance − interest − depreciation\nMACRS basis = eligible cost − 50% × ITC     (5-year: 20 / 32 / 19.2 / 11.52 / 11.52 / 5.76%)',
      detail: ['The 30% ITC (section 48E) is sold for cash at COD (transferability). Eligibility depends on 2025 OBBBA deadlines, so "No tax credit" is a scenario.', 'Sponsor mode: early tax losses are used right away by the sponsor and paid to equity. They are never counted in CFADS, so lenders do not lend against them.'],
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
      formula: `DS_q = CFADS_q ÷ target DSCR          (${mult(i.financing.dscrContracted)} contracted, ${mult(i.financing.dscrMerchant)} merchant)\nDebt = Σ DS_q ÷ (1 + r)^q over the ${i.financing.tenorYears}-year tenor,  capped at ${pct(i.financing.gearingCap, 0)} of total uses\nInterest_q = opening balance × r;  principal_q = DS_q − interest_q`,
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
      formula: 'Project CF = −CAPEX, then after-tax CFADS (unlevered) + ITC\nEquity CF = −equity contributions, then CFADS − debt service − Δ DSRA + ITC + tax benefit\nNPV = Σ CF_t ÷ (1 + r)^t;  IRR: NPV = 0;  annual = (1 + quarterly)^4 − 1',
      detail: [`Win or loss = equity IRR − ${pct(i.valuation.equityHurdle, 0)} hurdle (percentage points), and equity NPV ÷ PV of equity invested (%).`, 'Equity multiple = cash returned ÷ cash invested. Payback = first operating year with cumulative equity cash flow ≥ 0.'],
    },
  ];
  return (
    <>
      <PageHead eyebrow="Methodology" icon={<BookOpen size={14} />} title="How the model works" sub="A quarterly project-finance model with sculpted debt. Open any step for the formula, units and reasoning." />
      <Card title="Calculation flow" sub="Each block feeds the next; debt is sized from cash flow">
        <Flow />
      </Card>
      <Card title="Steps and formulas" sub="All money in nominal USD; energy in MWh" className="mt">
        {blocks.map((b, n) => (
          <details className="learn" key={b.title} open={n === 6}>
            <summary>
              <ChevronRight size={16} className="chev" />
              {b.title}
              <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>· {b.summary}</span>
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
        <div className="learn-body" style={{ paddingLeft: 0 }}>
          <p>Eleven integrity checks run on every recalculation (sources = uses, cash flow and balance sheet tie-outs, debt roll-forward, CFADS, sculpted DSCR, no negative principal, equity cash flows, IRR). Their status is the badge at the top right.</p>
          <p>An independent Python rebuild of the model reproduces every quarterly series and KPI of the TypeScript engine to within 0.01% across nine scenarios (208 automated tests). A companion Excel workbook with live formulas matches the engine as well; it is available on request.</p>
          <p>Simplifications: one senior term loan (construction loan converts at COD), no tax-equity partnership flip, no distribution lock-up modelling, property tax on a straight-line assessed value, state depreciation follows federal.</p>
        </div>
      </Card>
    </>
  );
}
