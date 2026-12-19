import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { useStore } from '../state/store';
import { TABS } from '../components/Shell';
import { Card, Kpi, PageHead, Segmented } from '../components/ui';
import Icon from '../components/Icons';
import { barStyle, C, catAxis, Chart, lineStyle, refLine, valueAxis } from '../components/Chart';
import { aggregate, type Granularity } from '../lib/annual';
import { gwh, mult, num, pct, pp, usd, usdM } from '../lib/format';
import { G } from '../data/glossary';
import { exceedanceFactor, irr, npv, irrHeatmap, oneYearStressDscr, runScenarios, tornado, applyOverride, quickMetrics, type Inputs, type ModelResult } from '../engine';

const $M = (v: number) => `${v < 0 ? '−' : ''}$${Math.abs(v / 1e6).toFixed(0)}M`;
const tipM = (v: unknown) => (v === null || v === undefined ? '-' : usdM(Number(v), 2));

export default function Analysis() {
  const { tab, go, result, scenarioInputs } = useStore();
  const [g, setG] = useState<Granularity>('annual');
  const Body = { technical: Technical, revenue: Revenue, financials: Financials, debt: Debt, returns: Returns, risk: Risk }[tab];
  return (
    <>
      <PageHead
        eyebrow="Analysis"
        title={TABS.find((t) => t.id === tab)!.label}
        sub="Every chart reads from the engine for the selected scenario. Hover for values, click legend items to hide series."
        right={tab !== 'risk' && tab !== 'technical' && tab !== 'returns' ? <Segmented label="Time step" value={g} onChange={setG} options={[{ id: 'annual', label: 'Annual' }, { id: 'quarterly', label: 'Quarterly' }]} /> : undefined}
      />
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => go('analysis', t.id)}>
            <Icon name={t.icon} />
            {t.label}
          </button>
        ))}
      </div>
      <Body r={result} i={scenarioInputs} g={g} />
    </>
  );
}

type P = { r: ModelResult; i: Inputs; g: Granularity };
const zoom = (on: boolean): Partial<EChartsOption> => (on ? { dataZoom: [{ type: 'inside' }, { type: 'slider', height: 18, bottom: 4, borderColor: 'transparent' }], grid: { left: 8, right: 16, top: 36, bottom: 36, containLabel: true } } : {});

/* ---------------------------------------------------------------- Technical */
function Technical({ r, i }: P) {
  const m = r.metrics;
  const yrs = aggregate(r.periods, ['generationMWh'], 'annual');
  const k = exceedanceFactor(i, i.technical.productionCase, i.project.operatingYears);
  const sigma = i.technical.sigma;
  const p50 = yrs.map((y) => y.generationMWh / k);
  const at = (z: number) => p50.map((v) => v * (1 - z * sigma));
  const y1 = r.periods.filter((p) => p.opYear === 1);
  const life = yrs.reduce((a, y) => a + y.generationMWh, 0);
  const cf = yrs.map((y) => y.generationMWh / (i.project.mwac * 8760));
  return (
    <>
      <div className="kpis">
        <Kpi label="Year-1 generation" value={gwh(m.year1GenerationMWh)} tip={G.p50} note={i.technical.productionCase} />
        <Kpi label="Net capacity factor, yr 1" value={pct(cf[0])} tip={G.capacityFactor} note="after losses" />
        <Kpi label="Specific yield" value={num(m.year1GenerationMWh / (m.capacityMWdc)) } unit="kWh/kWp" note="year 1, DC basis" />
        <Kpi label="Lifetime energy" value={`${num(life / 1e6, 2)} TWh`} tip={G.degradation} note={`${pct(i.technical.degradation)}/yr degradation`} />
      </div>
      <div className="grid g2 mt">
        <Card title="Annual generation by exceedance case" sub="Each line is the level a single year should beat with that probability (GWh). It is not a forecast of 30 bad years in a row">
          <Chart label="Annual generation P50, P75, P90, P99" option={{
            tooltip: { trigger: 'axis', valueFormatter: (v) => gwh(Number(v)) },
            xAxis: catAxis(yrs.map((y) => y.label), { axisLabel: { color: C.ink3, interval: 4 } }),
            yAxis: valueAxis((v) => `${v / 1000}`),
            series: [
              { name: 'P50', data: p50, ...lineStyle(C.violet) },
              { name: 'P75', data: at(0.6745), ...lineStyle(C.sky) },
              { name: 'P90', data: at(1.2816), ...lineStyle(C.bad) },
              { name: 'P99', data: at(2.3263), ...lineStyle(C.pink) },
            ],
          }} />
        </Card>
        <Card title="Seasonal profile, year 1" sub="California output peaks in Q2 and Q3 (MWh per quarter)">
          <Chart label="Quarterly generation in year 1" option={{
            legend: { show: false },
            tooltip: { trigger: 'axis', valueFormatter: (v) => `${num(Number(v))} MWh` },
            xAxis: catAxis(y1.map((p) => `Q${p.calQuarter}`)),
            yAxis: valueAxis((v) => `${v / 1000}k`),
            series: [{ type: 'bar', name: 'Generation', data: y1.map((p) => p.generationMWh), ...barStyle(C.violet), label: { show: true, position: 'top', formatter: (p: any) => `${(p.value / 1000).toFixed(0)}k`, color: C.ink2, fontSize: 11 } }],
          }} />
        </Card>
        <Card title="Capacity factor over time" sub="Net AC capacity factor falls as modules degrade" className="span2">
          <Chart label="Net capacity factor by year" option={{
            legend: { show: false },
            tooltip: { trigger: 'axis', valueFormatter: (v) => `${Number(v).toFixed(2)}%` },
            xAxis: catAxis(yrs.map((y) => y.label), { axisLabel: { color: C.ink3, interval: 2 } }),
            yAxis: { ...valueAxis((v) => `${v}%`), min: (v: { min: number }) => Math.floor(v.min - 1) },
            series: [{ name: 'Capacity factor', data: cf.map((x) => +(x * 100).toFixed(3)), ...lineStyle(C.violet), areaStyle: { color: C.violet, opacity: 0.08 } }],
          }} />
        </Card>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Revenue */
function Revenue({ r, i, g }: P) {
  const rows = aggregate(r.periods, ['revenuePPA', 'revenueMerchant', 'revenueRA', 'generationMWh'], g);
  const ops = r.periods.filter((p) => p.phase === 'operation');
  const yrs = aggregate(r.periods, ['revenuePPA', 'revenueMerchant'], 'annual');
  const priceRows = g === 'annual' ? yrs.map((y) => y.label) : rows.map((x) => x.label);
  const ppaPx = g === 'annual' ? [...new Set(ops.map((p) => p.calYear))].map((y) => ops.find((p) => p.calYear === y)!) : ops;
  const totPPA = yrs.reduce((a, y) => a + y.revenuePPA, 0);
  const totM = yrs.reduce((a, y) => a + y.revenueMerchant, 0);
  return (
    <>
      <div className="kpis">
        <Kpi label="Lifetime revenue" value={usdM(totPPA + totM, 0)} note="nominal" />
        <Kpi label="Contracted share" value={pct(totPPA / (totPPA + totM), 0)} tip={G.ppa} note={`${i.revenue.ppaTermYears}-year PPA`} />
        <Kpi label="PPA price" value={usd(i.revenue.ppaPrice, 1)} unit="/MWh" note={`${pct(i.revenue.ppaEscalator)} escalator`} />
        <Kpi label="Merchant price, first post-PPA year" value={usd(ops.find((p) => p.contractedMWh === 0)?.merchantPrice ?? 0, 1)} unit="/MWh" tip={G.merchant} note={`${pct(i.revenue.captureFactor, 0)} capture`} />
      </div>
      <div className="grid g2 mt">
        <Card title="Contracted vs merchant revenue" sub={`${g === 'annual' ? 'Annual' : 'Quarterly'} revenue by stream (nominal USD)`} className="span2">
          <Chart label="Revenue by stream over time" option={{
            ...zoom(g === 'quarterly'),
            tooltip: { trigger: 'axis', valueFormatter: tipM },
            xAxis: catAxis(rows.map((x) => x.label), { axisLabel: { color: C.ink3, interval: g === 'annual' ? 2 : 'auto' } }),
            yAxis: valueAxis($M),
            series: [
              { type: 'bar', name: 'PPA (contracted)', stack: 'r', data: rows.map((x) => x.revenuePPA), ...barStyle(C.violet) },
              { type: 'bar', name: 'Merchant', stack: 'r', data: rows.map((x) => x.revenueMerchant), ...barStyle(C.orange) },
            ],
          }} />
        </Card>
        <Card title="PPA price vs realised merchant price" sub="USD/MWh. The merchant line already includes the solar capture discount">
          <Chart label="PPA and merchant prices" option={{
            tooltip: { trigger: 'axis', valueFormatter: (v) => (v === null ? '-' : usd(Number(v), 2)) },
            xAxis: catAxis(priceRows, { axisLabel: { color: C.ink3, interval: g === 'annual' ? 4 : 'auto' } }),
            yAxis: valueAxis((v) => `$${v}`),
            series: [
              { name: 'PPA price', data: ppaPx.map((p) => (p.contractedMWh > 0 ? p.ppaPrice : null)), ...lineStyle(C.violet) },
              { name: 'Merchant, realised', data: ppaPx.map((p) => p.merchantPrice), ...lineStyle(C.bad) },
            ],
          }} />
        </Card>
        <Card title="Revenue exposure" sub="Share of lifetime revenue by source">
          <Chart label="Lifetime revenue split" option={{
            tooltip: { trigger: 'item', valueFormatter: tipM },
            legend: { bottom: 0, top: 'auto' },
            series: [{ type: 'pie', radius: ['55%', '78%'], center: ['50%', '45%'], padAngle: 1, itemStyle: { borderColor: '#fff', borderWidth: 2 }, label: { formatter: '{b}\n{d}%', color: C.ink2 },
              data: [{ name: 'Contracted (PPA)', value: totPPA, itemStyle: { color: C.violet } }, { name: 'Merchant', value: totM, itemStyle: { color: C.orange } }] }],
          }} />
        </Card>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Financials */
function Financials({ r, g }: P) {
  const su = r.sourcesUses;
  const opex = aggregate(r.periods, ['opexOM', 'opexPropertyTax', 'opexLand', 'opexInsurance', 'opexAssetMgmt', 'revenue', 'ebitda'], g);
  const cf = aggregate(r.periods, ['projectCashFlow'], 'annual', true);
  const y1 = r.periods.filter((p) => p.opYear === 2);
  const s = (k: keyof (typeof y1)[number]) => y1.reduce((a, p) => a + (p[k] as number), 0);
  const steps: [string, number][] = [
    ['Revenue', s('revenue')],
    ['OPEX', -s('opex')],
    ['Tax (net of sponsor benefit)', s('taxBenefit') - s('tax')],
    ['Working capital & reserves', -(s('deltaWC') + s('mmraContribution') + s('dsraMovement'))],
    ['Interest', -s('interest')],
    ['Principal', -s('principal')],
  ];
  let run = 0;
  const base: (number | string)[] = [];
  const up: (number | string)[] = [];
  const down: (number | string)[] = [];
  for (const [, v] of steps) {
    if (v >= 0) { base.push(run); up.push(v); down.push('-'); run += v; }
    else { run += v; base.push(Math.max(run, 0)); down.push(-v); up.push('-'); }
  }
  const labels = [...steps.map((x) => x[0]), 'Equity distribution'];
  base.push(0); up.push(run >= 0 ? run : '-'); down.push(run < 0 ? -run : '-');
  const uses: [string, number][] = [['EPC / hard cost', su.hardCost], ['Development & soft', su.devSoft], ['Interest during construction', su.idc], ['Upfront fee', su.upfrontFee], ['DSRA funding', su.dsraInitial], ['Initial working capital', su.workingCapitalInitial]];
  return (
    <>
      <div className="grid g2">
        <Card title="Sources and uses of funds" sub="At commercial operation (USD)">
          <table className="tbl">
            <thead><tr><th>Uses</th><th className="num">USD</th><th className="num">%</th></tr></thead>
            <tbody>
              {uses.map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{usdM(v, 2)}</td><td className="num muted">{pct(v / su.totalUses)}</td></tr>)}
              <tr><td><b>Total uses</b></td><td className="num"><b>{usdM(su.totalUses, 2)}</b></td><td /></tr>
            </tbody>
          </table>
          <table className="tbl mt">
            <thead><tr><th>Sources</th><th className="num">USD</th><th className="num">%</th></tr></thead>
            <tbody>
              <tr><td>Senior debt (sculpted)</td><td className="num">{usdM(su.debt, 2)}</td><td className="num muted">{pct(su.debt / su.totalSources)}</td></tr>
              <tr><td>Sponsor equity</td><td className="num">{usdM(su.equity, 2)}</td><td className="num muted">{pct(su.equity / su.totalSources)}</td></tr>
              <tr><td><b>Total sources</b></td><td className="num"><b>{usdM(su.totalSources, 2)}</b></td><td className="num"><span className="tag good">balanced</span></td></tr>
            </tbody>
          </table>
        </Card>
        <Card title="Cash flow waterfall, operating year 2" sub="From revenue to the cash equity keeps in a typical year (USD; year 1 also carries the one-off ITC sale)">
          <Chart className="chart tall" label="Cash flow waterfall, operating year 2" option={{
            legend: { show: false },
            tooltip: { trigger: 'axis', formatter: (ps: any) => { const p = ps.find((x: any) => x.seriesName !== 'base' && x.value !== '-'); return p ? `${p.name}<br/>${p.seriesName === 'Decrease' ? '−' : ''}${usdM(p.value, 2)}` : ''; } },
            grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
            xAxis: catAxis(labels, { axisLabel: { color: C.ink3, interval: 0, rotate: 30, fontSize: 11 } }),
            yAxis: valueAxis($M),
            series: [
              { type: 'bar', name: 'base', stack: 'w', data: base, itemStyle: { color: 'transparent' }, emphasis: { disabled: true } },
              { type: 'bar', name: 'Increase', stack: 'w', data: up, ...barStyle(C.violet) },
              { type: 'bar', name: 'Decrease', stack: 'w', data: down, ...barStyle(C.bad) },
            ],
          }} />
        </Card>
        <Card title="Operating costs" sub={`${g === 'annual' ? 'Annual' : 'Quarterly'} OPEX by component (USD)`}>
          <Chart label="OPEX by component" option={{
            ...zoom(g === 'quarterly'),
            tooltip: { trigger: 'axis', valueFormatter: tipM },
            xAxis: catAxis(opex.map((x) => x.label), { axisLabel: { color: C.ink3, interval: g === 'annual' ? 4 : 'auto' } }),
            yAxis: valueAxis((v) => `$${(v / 1e6).toFixed(1)}M`),
            series: [
              { type: 'bar', name: 'O&M', stack: 'o', data: opex.map((x) => x.opexOM), ...barStyle(C.violet) },
              { type: 'bar', name: 'Land', stack: 'o', data: opex.map((x) => x.opexLand), ...barStyle(C.orange) },
              { type: 'bar', name: 'Insurance + asset mgmt', stack: 'o', data: opex.map((x) => x.opexInsurance + x.opexAssetMgmt), ...barStyle(C.plum) },
              { type: 'bar', name: 'Property tax', stack: 'o', data: opex.map((x) => x.opexPropertyTax), ...barStyle(C.pink) },
            ],
          }} />
        </Card>
        <Card title="Project cash flow (unlevered, after tax)" sub="Construction outflow, ITC at COD, then operating cash flow (USD)">
          <Chart label="Annual unlevered project cash flow" option={{
            legend: { show: false },
            tooltip: { trigger: 'axis', valueFormatter: tipM },
            xAxis: catAxis(cf.map((x) => x.label), { axisLabel: { color: C.ink3, interval: 4 } }),
            yAxis: valueAxis($M),
            series: [{ type: 'bar', name: 'Project cash flow', data: cf.map((x) => ({ value: x.projectCashFlow, itemStyle: { color: x.projectCashFlow >= 0 ? C.violet : C.bad } })), barMaxWidth: 24 }],
          }} />
        </Card>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Debt */
function Debt({ r, i, g }: P) {
  const m = r.metrics;
  const rows = aggregate(r.periods, ['interest', 'principal', 'cfads', 'debtService'], g);
  const ops = r.periods.filter((p) => p.phase === 'operation');
  const tenorQ = i.financing.tenorYears * 4;
  const bal = g === 'annual' ? ops.filter((p) => p.calQuarter === 4).map((p) => ({ label: String(p.calYear), v: p.debtClosing })) : ops.map((p) => ({ label: `${p.calYear} Q${p.calQuarter}`, v: p.debtClosing }));
  const dscr = g === 'annual' ? rows.map((x) => (x.debtService > 0 ? x.cfads / x.debtService : null)) : ops.map((p) => p.dscr);
  const loanRows = rows.slice(0, g === 'annual' ? i.financing.tenorYears + 1 : tenorQ);
  return (
    <>
      <div className="kpis">
        <Kpi label="Debt capacity" value={usdM(m.debt)} tip={G.sculpting} note={`${pct(m.gearing, 0)} of uses`} />
        <Kpi label="Min / avg DSCR" value={`${mult(m.minDscr)} / ${mult(m.avgDscr)}`} tip={G.dscr} note={`target ${mult(i.financing.dscrContracted)}`} />
        <Kpi label="LLCR" value={mult(m.llcr)} tip={G.llcr} note="at COD" />
        <Kpi label="PLCR" value={mult(m.plcr)} tip={G.plcr} note={`${i.financing.tenorYears}-yr tenor, ${pct(i.financing.baseRate + i.financing.margin + i.financing.rateShift, 2)} all-in`} />
      </div>
      <div className="grid g2 mt">
        <Card title="Debt service: interest and principal" sub="Sculpted repayment follows the cash flow shape (USD)">
          <Chart label="Interest and principal over the loan life" option={{
            ...zoom(g === 'quarterly'),
            tooltip: { trigger: 'axis', valueFormatter: tipM },
            xAxis: catAxis(loanRows.map((x) => x.label), { axisLabel: { color: C.ink3, interval: g === 'annual' ? 2 : 'auto' } }),
            yAxis: valueAxis((v) => `$${(v / 1e6).toFixed(0)}M`),
            series: [
              { type: 'bar', name: 'Interest', stack: 'd', data: loanRows.map((x) => x.interest), ...barStyle(C.plum) },
              { type: 'bar', name: 'Principal', stack: 'd', data: loanRows.map((x) => x.principal), ...barStyle(C.violet) },
            ],
          }} />
        </Card>
        <Card title="Debt outstanding" sub="Closing balance from COD to maturity (USD)">
          <Chart label="Debt outstanding over time" option={{
            ...zoom(g === 'quarterly'),
            legend: { show: false },
            tooltip: { trigger: 'axis', valueFormatter: tipM },
            xAxis: catAxis(bal.map((b) => b.label), { axisLabel: { color: C.ink3, interval: g === 'annual' ? 4 : 'auto' } }),
            yAxis: valueAxis($M),
            series: [{ name: 'Debt outstanding', data: bal.map((b) => b.v), ...lineStyle(C.violet), areaStyle: { color: C.violet, opacity: 0.08 } }],
          }} />
        </Card>
        <Card title="DSCR over the loan life" sub={`${g === 'annual' ? 'Annual' : 'Quarterly'} coverage against target, lock-up and default levels`} className="span2">
          <Chart label="DSCR over time with covenant lines" option={{
            ...zoom(g === 'quarterly'),
            legend: { show: false },
            tooltip: { trigger: 'axis', valueFormatter: (v) => (v === null ? '-' : mult(Number(v))) },
            xAxis: catAxis((g === 'annual' ? rows : ops.map((p) => ({ label: `${p.calYear} Q${p.calQuarter}` }))).map((x) => x.label).slice(0, g === 'annual' ? i.financing.tenorYears : tenorQ), { axisLabel: { color: C.ink3 } }),
            yAxis: { ...valueAxis((v) => `${v.toFixed(2)}x`), min: 0.9 },
            series: [{
              name: 'DSCR', data: dscr.slice(0, g === 'annual' ? i.financing.tenorYears : tenorQ), ...lineStyle(C.violet), showSymbol: g === 'annual',
              markLine: { silent: true, symbol: 'none', lineStyle: { type: [6, 4], width: 1.5, color: C.ink3 }, label: { position: 'insideEndTop', color: C.ink2, fontSize: 11 },
                data: [
                  { yAxis: i.financing.dscrContracted, label: { formatter: `Target ${mult(i.financing.dscrContracted)}` } },
                  { yAxis: i.financing.lockupDscr, label: { formatter: `Lock-up ${mult(i.financing.lockupDscr)}` } },
                  { yAxis: i.financing.defaultDscr, label: { formatter: `Default ${mult(i.financing.defaultDscr)}`, position: 'insideEndBottom' }, lineStyle: { color: C.bad } },
                ] },
            }],
          }} />
          <div className="legend-note">Sculpting holds DSCR at target in the sizing case. Switch the scenario to P90 or P99 at the top: debt resizes, so the line stays at target while the loan gets smaller.</div>
        </Card>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Returns */
function Returns({ r, i }: P) {
  const m = r.metrics;
  const yrs = aggregate(r.periods, ['equityCashFlow', 'projectCashFlow'], 'annual', true);
  let cum = 0;
  const cumul = yrs.map((y) => (cum += y.equityCashFlow));
  const eq = r.periods.map((p) => p.equityCashFlow);
  const rates = Array.from({ length: 16 }, (_, n) => n);
  const profile = rates.map((a) => npv(Math.pow(1 + a / 100, 0.25) - 1, eq));
  const qIrr = irr(eq);
  return (
    <>
      <div className="kpis">
        <Kpi label="Equity IRR" value={pct(m.equityIrr)} tone={m.verdict === 'win' ? 'pos' : 'neg'} tip={G.irrEquity} note={`${pp(m.irrSpread)} vs ${pct(i.valuation.equityHurdle, 0)}`} />
        <Kpi label="Project IRR" value={pct(m.projectIrr)} tip={G.irrProject} note="after tax, unlevered" />
        <Kpi label="Equity NPV" value={usdM(m.equityNpv)} tone={m.equityNpv >= 0 ? 'pos' : 'neg'} tip={G.npv} note={`${(m.npvToEquity * 100).toFixed(0)}% of equity`} />
        <Kpi label="Multiple / payback" value={`${mult(m.equityMultiple)}`} tip={G.moic} note={m.paybackYear ? `payback in operating year ${m.paybackYear}` : 'no payback'} />
        <Kpi label="Project NPV" value={usdM(m.projectNpv)} tone={m.projectNpv >= 0 ? 'pos' : 'neg'} note={`at ${pct(i.valuation.projectDiscountRate, 0)} WACC`} />
        <Kpi label="LCOE" value={usd(m.lcoe, 1)} unit="/MWh" tip={G.lcoe} note="pre-tax, pre-incentive" />
        <Kpi label="Break-even PPA" value={m.breakevenPpa === null ? 'n/a' : usd(m.breakevenPpa, 1)} unit="/MWh" tip={G.breakeven} note={`vs ${usd(i.revenue.ppaPrice)} assumed`} />
        <Kpi label="Equity invested" value={usdM(r.sourcesUses.equity)} note={`${usdM(r.sourcesUses.itcProceeds)} back via ITC at COD`} />
      </div>
      <div className="grid g2 mt">
        <Card title="Equity cash flows" sub="Contributions in construction, then distributions (USD per year)">
          <Chart label="Annual equity cash flow" option={{
            legend: { show: false },
            tooltip: { trigger: 'axis', valueFormatter: tipM },
            xAxis: catAxis(yrs.map((y) => y.label), { axisLabel: { color: C.ink3, interval: 4 } }),
            yAxis: valueAxis($M),
            series: [{ type: 'bar', name: 'Equity cash flow', data: yrs.map((y) => ({ value: y.equityCashFlow, itemStyle: { color: y.equityCashFlow >= 0 ? C.plum : C.bad } })), barMaxWidth: 24 }],
          }} />
        </Card>
        <Card title="Cumulative equity cash flow" sub="Payback is where the line crosses zero (USD)">
          <Chart label="Cumulative equity cash flow" option={{
            legend: { show: false },
            tooltip: { trigger: 'axis', valueFormatter: tipM },
            xAxis: catAxis(yrs.map((y) => y.label), { axisLabel: { color: C.ink3, interval: 4 } }),
            yAxis: valueAxis($M),
            series: [{ name: 'Cumulative', data: cumul, ...lineStyle(C.plum), areaStyle: { color: C.plum, opacity: 0.08 }, markLine: refLine(0, 'Payback line') }],
          }} />
        </Card>
        <Card title="Valuation: equity NPV vs discount rate" sub="Where the curve crosses zero is the equity IRR; the dashed line is the hurdle" className="span2">
          <Chart label="Equity NPV profile" option={{
            legend: { show: false },
            tooltip: { trigger: 'axis', valueFormatter: tipM },
            xAxis: catAxis(rates.map((x) => `${x}%`), { name: 'discount rate', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: C.ink3 } }),
            yAxis: valueAxis($M),
            series: [{ name: 'Equity NPV', data: profile, ...lineStyle(C.plum), showSymbol: true,
              markLine: { silent: true, symbol: 'none', lineStyle: { type: [6, 4], width: 1.5, color: C.ink3 }, label: { color: C.ink2, fontSize: 11 }, data: [{ xAxis: `${Math.round(i.valuation.equityHurdle * 100)}%`, label: { formatter: `Hurdle ${pct(i.valuation.equityHurdle, 0)}` } }, { yAxis: 0, label: { formatter: '' } }] } }],
          }} />
          <div className="legend-note">Equity IRR {qIrr === null ? 'n/a' : pct(Math.pow(1 + qIrr, 4) - 1)}: the discount rate at which NPV is zero.</div>
        </Card>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- Risk */
const energyVsP50 = (i: Inputs, c: 'P90' | 'P99', years: number) => `${((exceedanceFactor(i, c, years) - 1) * 100).toFixed(1).replace('-', '−')}%`;
function Risk({ r, i }: P) {
  const base = useMemo(() => quickMetrics(i).equityIrr ?? 0, [i]);
  const bars = useMemo(() => tornado(i).sort((a, b) => Math.abs((b.high ?? 0) - (b.low ?? 0)) - Math.abs((a.high ?? 0) - (a.low ?? 0))), [i]);
  const ppaSteps = [-0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4];
  const capexSteps = [-0.2, -0.1, 0, 0.1, 0.2];
  const heat = useMemo(() => irrHeatmap(i, ppaSteps, capexSteps), [i]);
  // Named scenarios start from the user's own assumptions, so the selected one is never applied twice.
  const { inputs } = useStore();
  const scen = useMemo(() => runScenarios(inputs), [inputs]);
  const rateSens = useMemo(() => [-0.01, -0.005, 0, 0.005, 0.01, 0.02].map((d) => ({ d, m: quickMetrics(applyOverride(i, (x) => { x.financing.rateShift += d; })) })), [i]);
  const hurdle = i.valuation.equityHurdle * 100;
  const heatData = heat.flatMap((row, a) => row.map((v, b) => [b, a, v === null ? null : +(v * 100).toFixed(1)]));
  const vals = heatData.map((d) => d[2] as number).filter((x) => x !== null);
  return (
    <>
      <div className="grid g2">
        <Card title="What moves equity IRR most" sub={`One input at a time, from ${pct(base)} in the current case (percentage points)`} className="span2">
          <Chart className="chart tall" label="Tornado chart of equity IRR sensitivities" option={{
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (ps: any) => { const b = bars[bars.length - 1 - ps[0].dataIndex]; return `${b.label}<br/>${b.lowLabel}: ${pct(b.low)}<br/>${b.highLabel}: ${pct(b.high)}`; } },
            grid: { left: 24, right: 24, top: 30, bottom: 8, containLabel: true },
            yAxis: catAxis([...bars].reverse().map((b) => `${b.label}  (${b.lowLabel} / ${b.highLabel})`)),
            xAxis: valueAxis((v) => `${v > 0 ? '+' : ''}${v}`),
            series: [
              { type: 'bar', name: 'Adverse case', stack: 't', data: [...bars].reverse().map((b) => +(((b.low ?? 0) - base) * 100).toFixed(2)), itemStyle: { color: C.bad }, barMaxWidth: 18 },
              { type: 'bar', name: 'Favorable case', stack: 't2', barGap: '-100%', data: [...bars].reverse().map((b) => +(((b.high ?? 0) - base) * 100).toFixed(2)), itemStyle: { color: C.violet }, barMaxWidth: 18 },
            ],
          }} />
          <div className="legend-note">Leverage inputs (tenor, DSCR, rates) can move the "wrong" way here: when the project earns less than debt costs after tax, more debt lowers equity returns (negative leverage).</div>
        </Card>
        <Card title="Equity IRR heatmap: PPA price × CAPEX" sub={`Blue cells clear the ${pct(i.valuation.equityHurdle, 0)} hurdle; red cells miss it. Current case is the center column, $${i.revenue.ppaPrice.toFixed(0)} row`}>
          <Chart className="chart tall" label="Equity IRR heatmap by PPA price and CAPEX" option={{
            tooltip: { trigger: 'item', formatter: (p: any) => `PPA $${(i.revenue.ppaPrice * (1 + ppaSteps[p.value[1]])).toFixed(0)}/MWh, CAPEX ${capexSteps[p.value[0]] >= 0 ? '+' : ''}${capexSteps[p.value[0]] * 100}%<br/>Equity IRR ${p.value[2]}%` },
            grid: { left: 8, right: 16, top: 8, bottom: 56, containLabel: true },
            xAxis: { type: 'category', data: capexSteps.map((c) => `${c > 0 ? '+' : ''}${c * 100}%`), name: 'CAPEX change', nameLocation: 'middle', nameGap: 26, axisTick: { show: false }, axisLine: { show: false }, axisLabel: { color: C.ink3 } },
            yAxis: { type: 'category', data: ppaSteps.map((p) => `$${(i.revenue.ppaPrice * (1 + p)).toFixed(0)}`), name: 'PPA $/MWh', axisTick: { show: false }, axisLine: { show: false }, axisLabel: { color: C.ink3 } },
            visualMap: { type: 'piecewise', orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 12, itemHeight: 10, textStyle: { color: C.ink3, fontSize: 11 },
              pieces: [{ lt: hurdle - 4, color: '#d6604d', label: `< ${hurdle - 4}%` }, { gte: hurdle - 4, lt: hurdle, color: '#fddbc7', label: `${hurdle - 4}-${hurdle}%` }, { gte: hurdle, lt: hurdle + 3, color: '#d1e5f0', label: `${hurdle}-${hurdle + 3}%` }, { gte: hurdle + 3, color: '#92c5de', label: `> ${hurdle + 3}%` }] },
            series: [{ type: 'heatmap', data: heatData, itemStyle: { borderColor: '#fff', borderWidth: 2 }, label: { show: true, formatter: (p: any) => `${p.value[2]}%`, color: C.ink, fontSize: 11 } }],
          }} />
          <div className="legend-note">Range shown: {Math.min(...vals).toFixed(1)}% to {Math.max(...vals).toFixed(1)}%.</div>
        </Card>
        <Card title="Interest-rate sensitivity" sub="Equity IRR and debt capacity as rates move">
          <table className="tbl">
            <thead><tr><th>Rate change</th><th className="num">All-in rate</th><th className="num">Debt</th><th className="num">Equity IRR</th></tr></thead>
            <tbody>
              {rateSens.map(({ d, m }) => (
                <tr key={d}>
                  <td>{d === 0 ? 'Current' : `${d > 0 ? '+' : ''}${(d * 10000).toFixed(0)} bp`}</td>
                  <td className="num">{pct(i.financing.baseRate + i.financing.margin + i.financing.rateShift + d, 2)}</td>
                  <td className="num">{usdM(m.debt)}</td>
                  <td className={`num ${(m.equityIrr ?? -1) >= i.valuation.equityHurdle ? 'pos' : 'neg'}`}>{pct(m.equityIrr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="One bad year, or a weaker project for life?" sub="P90 and P99 energy compared with P50, and whether the loan already in place survives one bad year" className="span2">
          <div className="table-scroll">
            <table className="tbl">
              <thead><tr><th>Case</th><th className="num">Energy in a single year</th><th className="num">Average over {i.project.operatingYears} years</th><th className="num">Lowest annual DSCR if one year is this weak</th></tr></thead>
              <tbody>
                {(['P90', 'P99'] as const).map((c) => {
                  const d = oneYearStressDscr(r, c);
                  return (
                    <tr key={c}>
                      <td><b>{c}</b></td>
                      <td className="num">{energyVsP50(i, c, 1)}</td>
                      <td className="num">{energyVsP50(i, c, i.project.operatingYears)}</td>
                      <td className={`num ${d === null ? '' : d >= 1 ? 'pos' : 'neg'}`}>{mult(d)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="legend-note">Weather averages out over time; errors in the resource estimate do not. Below 1.00x, that year's cash would not cover debt service and the debt service reserve would have to fill the gap.</div>
        </Card>
        <Card title="Scenario comparison" sub="Base (post-2027), pre-2027 build, best cases, upside, downside, no tax credit and P90/P99 energy" className="span2">
          <div className="table-scroll">
            <table className="tbl">
              <thead><tr><th>Scenario</th><th>What changes</th><th className="num">Equity IRR</th><th className="num">vs hurdle</th><th className="num">NPV / equity</th><th className="num">Debt</th><th className="num">Min DSCR</th><th className="num">Project IRR</th></tr></thead>
              <tbody>
                {scen.map(({ scenario: s, metrics: m }) => (
                  <tr key={s.id}>
                    <td><b>{s.label}</b></td>
                    <td className="muted">{s.description}</td>
                    <td className="num">{pct(m.equityIrr)}</td>
                    <td className={`num ${(m.irrSpread ?? -1) >= 0 ? 'pos' : 'neg'}`}>{pp(m.irrSpread)}</td>
                    <td className={`num ${m.npvToEquity >= 0 ? 'pos' : 'neg'}`}>{(m.npvToEquity * 100).toFixed(0)}%</td>
                    <td className="num">{usdM(m.debt)}</td>
                    <td className="num">{mult(m.minDscr)}</td>
                    <td className="num">{pct(m.projectIrr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="legend-note">P90 and P99 here use the 30-year average energy, which is less extreme than one bad year. Debt is resized for them, so coverage stays at target and the sponsor funds more equity.</div>
        </Card>
      </div>
    </>
  );
}
