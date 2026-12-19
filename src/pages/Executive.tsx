import { useMemo } from 'react';
import { useStore } from '../state/store';
import { ROLES } from '../data/roles';
import { G } from '../data/glossary';
import { Card, Hi, Info, Kpi, PageHead } from '../components/ui';
import Icon from '../components/Icons';
import { barStyle, C, catAxis, Chart, lineStyle, refLine, valueAxis } from '../components/Chart';
import { gwh, mult, pct, pp, signedPct, usdM } from '../lib/format';
import { aggregate } from '../lib/annual';
import { combinedTaxRate, runScenarios, winLevers } from '../engine';

export default function Executive() {
  const { result, scenarioInputs, inputs, role, go } = useStore();
  const m = result.metrics;
  const i = scenarioInputs;
  const win = m.verdict === 'win';
  const roleDef = ROLES.find((r) => r.id === role) ?? ROLES[1];

  // Named scenarios start from the user's own assumptions, so a selected scenario is never applied twice.
  const scen = useMemo(() => runScenarios(inputs), [inputs]);
  // 'This case without X' statements start from the selected case.
  const here = useMemo(() => runScenarios(i), [i]);
  const levers = useMemo(() => winLevers(i, m.breakevenPpa), [i, m.breakevenPpa]);
  const annual = useMemo(() => aggregate(result.periods, ['revenuePPA', 'revenueMerchant', 'cfads', 'debtService', 'opex', 'ebitda'], 'annual'), [result]);
  const y1 = result.periods.filter((p) => p.opYear === 1);
  const y1Opex = y1.reduce((a, p) => a + p.opex, 0);
  // Project IRR is after tax, so compare it with the after-tax cost of debt (interest is deductible).
  const kd = (i.financing.baseRate + i.financing.margin + i.financing.rateShift) * (1 - combinedTaxRate(i));
  const netCf = m.year1GenerationMWh / (m.capacityMWac * 8760);

  const KPIS: Record<string, { label: string; value: string; unit?: string; tip: string; tone?: 'pos' | 'neg'; note?: string; icon?: string }> = {
    capex: { icon: 'cost', label: 'Total CAPEX', value: usdM(m.totalCapex), tip: G.capex, note: `$${(m.totalCapex / (m.capacityMWac * 1e6)).toFixed(2)}/Wac incl. soft costs` },
    gen: { icon: 'sun', label: 'Year-1 generation', value: gwh(m.year1GenerationMWh), tip: G.capacityFactor, note: `${m.capacityMWac} MWac at ${pct(netCf)} net CF` },
    revenue: { icon: 'revenue', label: 'Year-1 revenue', value: usdM(m.year1Revenue), tip: G.ppa, note: `PPA at $${i.revenue.ppaPrice.toFixed(0)}/MWh` },
    projectIrr: { icon: 'trend', label: 'Project IRR', value: pct(m.projectIrr), tip: G.irrProject, note: `after tax, unlevered` },
    equityIrr: { icon: 'target', label: 'Equity IRR', value: pct(m.equityIrr), tip: G.irrEquity, tone: win ? 'pos' : 'neg', note: `hurdle ${pct(i.valuation.equityHurdle)}` },
    npv: { icon: 'coins', label: 'Equity NPV', value: usdM(m.equityNpv), tip: G.npv, tone: m.equityNpv >= 0 ? 'pos' : 'neg', note: `at ${pct(i.valuation.equityHurdle)} hurdle` },
    minDscr: { icon: 'shield', label: 'Minimum DSCR', value: mult(m.minDscr), tip: G.minDscr, note: `target ${mult(i.financing.dscrContracted)}` },
    moic: { icon: 'growth', label: 'Equity multiple', value: mult(m.equityMultiple), tip: G.moic, note: `on ${usdM(m.equityInvested)} paid in, incl. reserve top-ups` },
    breakeven: { icon: 'balance', label: 'Break-even PPA', value: m.breakevenPpa === null ? 'n/a' : `$${m.breakevenPpa.toFixed(1)}`, unit: '/MWh', tip: G.breakeven, note: `vs $${i.revenue.ppaPrice.toFixed(0)} assumed` },
    payback: { icon: 'clock', label: 'Equity payback', value: m.paybackYear === null ? 'never' : `Year ${m.paybackYear}`, tip: G.payback, note: 'operating year' },
    debt: { icon: 'bank', label: 'Debt capacity', value: usdM(m.debt), tip: G.sculpting, note: `${pct(m.gearing, 0)} of total uses` },
    llcr: { icon: 'layers', label: 'LLCR', value: mult(m.llcr), tip: G.llcr },
    plcr: { icon: 'layers', label: 'PLCR', value: mult(m.plcr), tip: G.plcr },
    gearing: { icon: 'pie', label: 'Gearing', value: pct(m.gearing, 0), tip: G.gearing, note: `cap ${pct(i.financing.gearingCap, 0)}` },
    opex: { icon: 'tool', label: 'Year-1 OPEX', value: usdM(y1Opex), tip: G.opex, note: `$${(y1Opex / (m.capacityMWac * 1000)).toFixed(0)}/kWac-yr all-in` },
    ebitda: { icon: 'summary', label: 'Year-1 EBITDA', value: usdM(m.year1Ebitda), tip: G.cfads, note: `${pct(m.year1Ebitda / m.year1Revenue, 0)} margin` },
  };

  const flags: { level: 'bad' | 'warn' | 'good'; text: string }[] = [];
  if (!win) flags.push({ level: 'bad', text: `Equity IRR is ${pp(m.irrSpread)} versus the ${pct(i.valuation.equityHurdle, 0)} hurdle.` });
  if (m.projectIrr !== null && m.equityIrr !== null && m.equityIrr < m.projectIrr && !i.financing.allEquity) flags.push({ level: 'warn', text: `Negative leverage: the project earns ${pct(m.projectIrr)} after tax, while debt costs ${pct(kd)} after tax plus fees and reserves, so borrowing lowers the equity return.` });
  const p99 = here.find((s) => s.scenario.id === 'p99')!.metrics;
  if (p99.minDscr !== null) flags.push({ level: 'good', text: `Debt is sculpted to ${mult(i.financing.dscrContracted)} DSCR. The minimum DSCR holds at ${mult(m.minDscr)} in this case.` });
  const noItc = here.find((s) => s.scenario.id === 'no-credit')!.metrics;
  if (i.tax.creditMode === 'ITC') flags.push({ level: 'warn', text: `Tax-credit dependency: without the 30% ITC, equity IRR falls to ${pct(noItc.equityIrr)}. ${y1[0].calYear > 2027 ? 'The credit assumes physical work began by Jul 4, 2026, and that wage and apprenticeship rules are met.' : 'The credit assumes wage and apprenticeship rules are met.'}` });
  const ptaxShare = y1.reduce((a, p) => a + p.opexPropertyTax, 0) / y1Opex;
  if (ptaxShare > 0.2) flags.push({ level: 'warn', text: `Property tax is ${pct(ptaxShare, 0)} of year-1 OPEX, because California's solar exclusion ends on Jan 1, 2027.` });
  const merchShare = annual.reduce((a, r) => a + r.revenueMerchant, 0) / annual.reduce((a, r) => a + r.revenuePPA + r.revenueMerchant, 0);
  flags.push({ level: merchShare > 0.4 ? 'warn' : 'good', text: `${pct(merchShare, 0)} of lifetime revenue is merchant (after the ${i.revenue.ppaTermYears}-year PPA), exposed to CAISO midday prices.` });

  const years = annual.map((r) => r.label);
  return (
    <>
      <PageHead
        eyebrow="Executive summary"
        title={win ? 'The project clears the hurdle' : 'The project misses the hurdle'}
        sub={`${roleDef.title} view: ${roleDef.question}`}
      />

      <section className={`card verdict ${win ? 'win' : 'loss'}`} aria-live="polite">
        <div>
          <div className="verdict-word">{win ? 'Investor wins' : 'Investor loses'}</div>
          <div className="verdict-text">
            Equity IRR <span className="hi">{pct(m.equityIrr)}</span> vs {pct(i.valuation.equityHurdle, 0)} hurdle
          </div>
          <div className="verdict-sub">
            <Hi text={win ? 'The equity earns more than the required return.' : `To win, the PPA needs to reach $${m.breakevenPpa?.toFixed(1) ?? 'n/a'}/MWh, or see the levers below.`} />
          </div>
        </div>
        <div className="metric">
          <div className="big">{pp(m.irrSpread)}</div>
          <div className="small">
            {win ? 'won' : 'lost'} vs hurdle (IRR spread) <Info text={G.irrEquity} />
          </div>
        </div>
        <div className="metric">
          <div className="big">{signedPct(m.npvToEquity)}</div>
          <div className="small">
            value {m.npvToEquity >= 0 ? 'created' : 'lost'} per $ of equity <Info text={G.npvToEquity} />
          </div>
        </div>
      </section>

      <div className="kpis roomy">
        {roleDef.kpis.map((k) => {
          const d = KPIS[k];
          return <Kpi key={k} icon={d.icon} label={d.label} value={d.value} unit={d.unit} tip={d.tip} tone={d.tone} note={d.note} />;
        })}
      </div>

      <div className="grid g2 mt">
        <Card title={<><Icon name="target" />What it takes to win</>} sub={`Each change on its own, everything else held at the current case (hurdle ${pct(i.valuation.equityHurdle, 0)})`}>
          {levers.map((l) => (
            <div className="lever" key={l.id}>
              <div className="lever-name">{l.label}</div>
              <div className="lever-desc"><Hi text={l.description} /></div>
              <div className={`lever-val ${l.value ? '' : (l.equityIrr ?? -1) >= i.valuation.equityHurdle ? 'pos' : 'neg'}`}>{l.value || `IRR ${pct(l.equityIrr)}`}</div>
            </div>
          ))}
        </Card>
        <Card title={<><Icon name="scenarios" />Scenario comparison</>} sub="Equity IRR by scenario, against the hurdle">
          <Chart
            className="chart tall"
            label="Equity IRR by scenario"
            option={{
              legend: { show: false },
              tooltip: { trigger: 'axis', valueFormatter: (v) => `${Number(v).toFixed(1)}%` },
              grid: { left: 20, right: 56, top: 26, bottom: 8, containLabel: true },
              yAxis: catAxis(scen.map((s) => s.scenario.label).reverse()),
              xAxis: valueAxis((v) => `${v}%`),
              series: [
                {
                  type: 'bar',
                  name: 'Equity IRR',
                  data: scen.map((s) => {
                    const v = (s.metrics.equityIrr ?? 0) * 100;
                    return { value: +v.toFixed(2), itemStyle: { color: v >= i.valuation.equityHurdle * 100 ? C.good : C.bad } };
                  }).reverse(),
                  barMaxWidth: 20,
                  label: { show: true, position: 'right', formatter: (p: any) => `${p.value.toFixed(1)}%`, color: C.ink2, fontSize: 11, backgroundColor: '#fff', padding: [2, 3] }, z: 6,
                  markLine: { ...refLine(0, ''), data: [{ xAxis: i.valuation.equityHurdle * 100 }], label: { formatter: `Hurdle ${pct(i.valuation.equityHurdle, 0)}`, position: 'end', color: C.ink2, fontSize: 11 } },
                },
              ],
            }}
          />
          <div className="legend-note">Blue clears the hurdle, red misses it. Scenario definitions are on the Risk & scenarios tab.</div>
        </Card>
      </div>

      <div className="grid g2 mt">
        <Card title={<><Icon name="revenue" />Revenue composition</>} sub="Annual revenue, contracted PPA vs merchant (nominal USD)">
          <Chart
            label="Annual revenue split between PPA and merchant"
            option={{
              tooltip: { trigger: 'axis', valueFormatter: (v) => usdM(Number(v)) },
              xAxis: catAxis(years, { axisLabel: { color: C.ink3, interval: 4 } }),
              yAxis: valueAxis((v) => `$${v / 1e6}M`),
              series: [
                { type: 'bar', name: 'PPA', stack: 'r', data: annual.map((r) => r.revenuePPA), ...barStyle(C.violet) },
                { type: 'bar', name: 'Merchant', stack: 'r', data: annual.map((r) => r.revenueMerchant), ...barStyle(C.orange) },
              ],
            }}
          />
        </Card>
        <Card title={<><Icon name="bank" />Cash flow and debt service</>} sub="CFADS against sculpted debt service, by year">
          <Chart
            label="Annual CFADS and debt service"
            option={{
              tooltip: { trigger: 'axis', valueFormatter: (v) => usdM(Number(v)) },
              xAxis: catAxis(years, { axisLabel: { color: C.ink3, interval: 4 } }),
              yAxis: valueAxis((v) => `$${v / 1e6}M`),
              series: [
                { type: 'bar', name: 'CFADS', data: annual.map((r) => r.cfads), ...barStyle(C.violet) },
                { name: 'Debt service', data: annual.map((r) => (r.debtService > 0 ? r.debtService : null)), ...lineStyle(C.ink), step: 'middle' },
              ],
            }}
          />
        </Card>
      </div>

      <div className="grid g2 mt">
        <Card title={<><Icon name="pie" />Capital structure</>} sub="How the project is paid for at COD, and the tax-credit cash returned to equity">
          <CapitalBar debt={result.sourcesUses.debt} equity={result.sourcesUses.equity} itc={result.sourcesUses.itcProceeds} />
          <table className="tbl mt">
            <tbody>
              <tr><td><Dot c={C.violet} /> Senior debt (sculpted)</td><td className="num">{usdM(result.sourcesUses.debt)}</td><td className="num muted">{pct(m.gearing, 0)} of uses</td></tr>
              <tr><td><Dot c={C.plum} /> Sponsor equity</td><td className="num">{usdM(result.sourcesUses.equity)}</td><td className="num muted">{pct(1 - m.gearing, 0)} of uses</td></tr>
              <tr><td><Dot c={C.pink} /> ITC sold at COD, back to equity</td><td className="num">{usdM(result.sourcesUses.itcProceeds)}</td><td className="num muted">{i.tax.creditMode === 'ITC' ? `${pct(i.tax.itcRate, 0)} credit at ${i.tax.itcTransferPrice.toFixed(2)}` : 'no credit'}</td></tr>
              <tr><td><b>Net equity at risk</b></td><td className="num"><b>{usdM(result.sourcesUses.equity - result.sourcesUses.itcProceeds)}</b></td><td className="num"><button className="link" onClick={() => go('analysis', 'financials')}>Sources &amp; uses</button></td></tr>
            </tbody>
          </table>
        </Card>
        <Card title={<><Icon name="risk" />Risk flags</>} sub="What drives the verdict and what could move it">
          {flags.map((f, n) => (
            <div className="flag" key={n}>
              <span className={`tag ${f.level}`}>{f.level === 'bad' ? 'Loss' : f.level === 'warn' ? 'Caution' : 'OK'}</span>
              <span><Hi text={f.text} /></span>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}

function Dot({ c }: { c: string }) {
  return <span className="swatch" style={{ background: c }} />;
}

/** Proportional bar: total uses split into debt and equity, with the ITC-recovered share of equity marked. */
function CapitalBar({ debt, equity, itc }: { debt: number; equity: number; itc: number }) {
  const total = debt + equity;
  const w = (x: number) => `${(100 * x) / total}%`;
  return (
    <div aria-label="Capital structure bar">
      <div className="capital">
        <div style={{ width: w(debt), background: C.violet }} title={`Debt ${usdM(debt)}`} />
        <div style={{ width: w(equity - itc), background: C.plum }} title={`Equity net of ITC ${usdM(equity - itc)}`} />
        {itc > 0 && <div style={{ width: w(itc), background: C.pink }} title={`Equity recovered by ITC ${usdM(itc)}`} />}
      </div>
      <div className="legend-note" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>Total uses {usdM(total)}</span>
        <span>Debt / Equity / ITC-funded equity</span>
      </div>
    </div>
  );
}
