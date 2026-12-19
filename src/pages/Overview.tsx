import { useMemo } from 'react';
import { useStore, type PageId } from '../state/store';
import { Hi } from '../components/ui';
import Icon from '../components/Icons';
import { pct, usdM } from '../lib/format';
import { winLevers } from '../engine';

const REPO = 'https://github.com/sayalilamne/renewable-energy-investment-dashboard';

const STEPS: [string, string][] = [
  ['Pick a perspective', 'Choose developer, investor, lender or asset manager. This sets which numbers come first in the summary.'],
  ['Change the assumptions', 'Drag the sliders to set your own costs, prices and loan terms. Every result updates as you go.'],
  ['Switch the scenario', 'Use the Scenario menu at the top to test cases such as lower energy output or no tax credit.'],
  ['Check the method', 'Methodology explains each formula. Sources and citations lists where the inputs come from.'],
  ['Explore the analysis', 'Six tabs cover generation, revenue, cash flow, debt, returns and risk. Hover over any chart for values.'],
  ['Read the verdict', "The executive summary shows whether the project clears the investor's required return. Recommendation & delivery turns it into a decision memo."],
];

export default function Overview() {
  const { go, result, scenarioInputs: i } = useStore();
  const m = result.metrics;
  const win = m.verdict === 'win';
  const levers = useMemo(() => winLevers(i, m.breakevenPpa), [i, m.breakevenPpa]);
  const lv = (id: string) => levers.find((l) => l.id === id)?.value ?? 'n/a';
  const hurdle = pct(i.valuation.equityHurdle, 0);

  // Internal links behave like the section line; external ones open in a new tab.
  const goTo = (p: PageId) => (e: React.MouseEvent) => {
    e.preventDefault();
    go(p);
  };

  return (
    <>
      <div className="grid g3 ov-row">
        <section className="card ov">
          <div className="ov-head"><Icon name="problem" badge /><small>The problem</small></div>
          <div className="num">{usdM(m.totalUses)}</div>
          <p>
            <Hi text={`A ${m.capacityMWac} MW California solar plant must raise this before it earns a dollar. Property tax from 2027 and cheap midday power after the contract leave it unclear whether it pays its investor.`} />
          </p>
        </section>
        <section className="card ov">
          <div className="ov-head"><Icon name="target" badge /><small>The target</small></div>
          <div className="num">{hurdle}<small>equity IRR</small></div>
          <p>
            <Hi text={`Clear the investor's ${hurdle} after-tax hurdle, while cash flow still covers the loan ${i.financing.dscrContracted.toFixed(2)}x in every quarter.`} />
          </p>
        </section>
        <section className="card ov">
          <div className="ov-head"><Icon name="answer" badge /><small>The solution</small></div>
          <div className="num">{m.breakevenPpa === null ? 'n/a' : `$${m.breakevenPpa.toFixed(1)}`}<small>/MWh PPA</small></div>
          <p>
            {win ? (
              <Hi text={`At these inputs equity earns ${pct(m.equityIrr)}, so the project clears the hurdle. The break-even PPA shows the price headroom to protect in negotiation.`} />
            ) : (
              <Hi text={`Equity earns ${pct(m.equityIrr)} today. A PPA at this price, a build cost of ${lv('capex')} or ${lv('gen').replace(/^\+/, '')} more energy each clears the hurdle.`} />
            )}
          </p>
        </section>
      </div>

      <section className="card how-card">
        <h2>How to use it</h2>
        <ol className="how">
          {STEPS.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card docs-card">
        <h2>Read full analysis</h2>
        <p className="card-sub">The code, the methodology and sources, and a related project.</p>
        <div className="doc-links">
          <a href={REPO} target="_blank" rel="noopener">
            <b><span className="t">GitHub</span>{'⁠'}<span className="arr" aria-hidden="true">↗</span></b>
            <span className="d">The code, the README and the engine documentation</span>
          </a>
          <a href="#/methodology" onClick={goTo('methodology')}>
            <b><span className="t">Methodology</span>{'⁠'}<span className="arr" aria-hidden="true">→</span></b>
            <span className="d">How each result is calculated, with formulas and units</span>
          </a>
          <a href="#/sources" onClick={goTo('sources')}>
            <b><span className="t">Sources &amp; citations</span>{'⁠'}<span className="arr" aria-hidden="true">→</span></b>
            <span className="d">Every public source behind the inputs, and the statutory rates</span>
          </a>
          <a href={`${REPO}/blob/main/docs/ENGINE.md`} target="_blank" rel="noopener">
            <b><span className="t">Engine documentation</span>{'⁠'}<span className="arr" aria-hidden="true">↗</span></b>
            <span className="d">Modules, checks, tests and the December 2026 review</span>
          </a>
          <a href="https://sayalilamne.com/energy-market-analysis/#instructions" target="_blank" rel="noopener">
            <b><span className="t">Related project: Data center energy mix</span>{'⁠'}<span className="arr" aria-hidden="true">↗</span></b>
            <span className="d">What a data center should build or contract to power itself; this project tests whether a supplying solar plant pays</span>
          </a>
        </div>
        <p className="card-sub" style={{ marginTop: 18 }}>
          Inspired by the Renewables Valuation Institute's renewable energy finance courses. An independent educational project, not affiliated with the Institute; it reproduces no third-party workbook, formulas or dashboard.
        </p>
      </section>

      <button className="btn primary" onClick={() => go('perspective')}>
        Open the dashboard
      </button>
    </>
  );
}
