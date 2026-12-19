import { useMemo } from 'react';
import { useStore } from '../state/store';
import { Hi, Info } from '../components/ui';
import Icon from '../components/Icons';
import { mult, pct, usdM } from '../lib/format';
import { combinedTaxRate, oneYearStressDscr, runScenarios, winLevers } from '../engine';

/**
 * A one-page decision memo built from the live model, then what implementing it would take.
 * Numbers follow the selected scenario and the user's inputs; owners, mechanisms and times are
 * indicative practice for a US utility-scale solar project, not model outputs.
 */
export default function Recommendation() {
  const { result, scenarioInputs: i, inputs } = useStore();
  const m = result.metrics;
  const win = m.verdict === 'win';
  const hurdle = pct(i.valuation.equityHurdle, 0);

  // Named scenarios start from the user's own assumptions (never applied twice);
  // 'this case' figures start from the selected case.
  const named = useMemo(() => runScenarios(inputs), [inputs]);
  const here = useMemo(() => runScenarios(i), [i]);
  const levers = useMemo(() => winLevers(i, m.breakevenPpa), [i, m.breakevenPpa]);
  const lv = (id: string) => levers.find((l) => l.id === id);
  const sm = (id: string) => here.find((s) => s.scenario.id === id)!.metrics;
  const nm = (id: string) => named.find((s) => s.scenario.id === id)!.metrics;

  const kd = (i.financing.baseRate + i.financing.margin + i.financing.rateShift) * (1 - combinedTaxRate(i));
  const negLev = !i.financing.allEquity && m.projectIrr !== null && m.projectIrr < kd;
  const ops = result.periods.filter((p) => p.opYear > 0);
  const rev = ops.reduce((a, p) => a + p.revenue, 0);
  const merch = rev > 0 ? ops.reduce((a, p) => a + p.revenueMerchant, 0) / rev : 0;
  const p99Year = oneYearStressDscr(result, 'P99');
  const breakeven = m.breakevenPpa === null ? 'n/a' : `$${m.breakevenPpa.toFixed(1)}/MWh`;

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">Recommendation &amp; delivery</p>
          <h1 className="page-title">
            {win ? 'Proceed, and protect the margin' : 'Re-price before financial close'}
            <Info title text="A one-page decision memo for the user, then what implementing it would take: owners, timelines and dependencies." />
          </h1>
        </div>
      </header>

      <section className="card memo">
        <h3><Icon name="memo" />Decision memo</h3>
        <dl className="memo-dl">
          <dt>Decision</dt>
          <dd>Should the sponsor take this {m.capacityMWac} MWac California solar project to financial close, and on what terms: PPA price, build cost and debt?</dd>
          <dt>Problem</dt>
          <dd>
            <Hi text={`Equity earns ${pct(m.equityIrr)} against a ${hurdle} hurdle, an equity NPV of ${usdM(m.equityNpv)}. The lender is covered (minimum DSCR ${mult(m.minDscr)}), so the shortfall sits with the investor. `} />
            {negLev && <Hi text={`The project earns ${pct(m.projectIrr)} after tax while debt costs ${pct(kd)} after tax, so borrowing lowers the equity return. `} />}
            <Hi text={`${pct(merch, 0)} of lifetime revenue is merchant, sold at midday prices after the PPA ends.`} />
          </dd>
          <dt>Goals</dt>
          <dd><Hi text={`Equity IRR at or above ${hurdle} at P50 energy; DSCR of at least ${mult(i.financing.dscrContracted)} in every quarter; keep the ${pct(i.tax.itcRate, 0)} investment tax credit.`} /></dd>
          <dt>Non-goals</dt>
          <dd>Tax equity structuring, refinancing, site selection and interconnection, wind or storage. Those follow once the deal clears the hurdle.</dd>
        </dl>

        <h3 className="gap-sm"><Icon name="options" />Options</h3>
        <p className="card-sub after">Each option on its own, everything else held at the current case. Times are indicative.</p>
        <div className="table-scroll">
          <table className="tbl wide">
            <thead>
              <tr><th>Option</th><th>Effect in the model</th><th>Time to deliver</th><th>Main risk</th></tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">1. Negotiate a higher PPA price</th>
                <td><Hi text={`Clears ${hurdle} at ${breakeven}, against $${i.revenue.ppaPrice.toFixed(0)} assumed`} /></td>
                <td>3 to 9 months</td>
                <td>Recent California solar PPAs are nearer $25 to $35/MWh (Berkeley Lab); the buyer may walk</td>
              </tr>
              <tr>
                <th scope="row">2. Cut the installed cost</th>
                <td><Hi text={`Clears ${hurdle} at ${lv('capex')?.value ?? 'n/a'}, against $${i.capex.costPerWac.toFixed(2)}/Wac`} /></td>
                <td>6 to 12 months</td>
                <td>Module prices, tariffs and the foreign-content test for the tax credit</td>
              </tr>
              <tr>
                <th scope="row">3. Better site and contract terms</th>
                <td><Hi text={`20-year PPA, 33% capacity factor, $1.69/Wac and bonus depreciation: equity IRR ${pct(nm('best-post').equityIrr)}`} /></td>
                <td>Before financial close</td>
                <td>Stacks several favourable assumptions; a real deal usually gets two or three</td>
              </tr>
              <tr>
                <th scope="row">4. Less or no project debt</th>
                <td><Hi text={`All equity: equity IRR ${pct(lv('noDebt')?.equityIrr ?? null)}`} /></td>
                <td>At financing</td>
                <td>Helps only while debt costs more than the project earns; ties up more equity</td>
              </tr>
              <tr>
                <th scope="row">5. Do not proceed</th>
                <td>Preserves the equity cheque</td>
                <td>Now</td>
                <td>Development spend is lost, and so is the tax-credit start date if work had begun</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="rec">
          <h3><Icon name="recommend" />Recommendation</h3>
          {win ? (
            <p>
              <span className="hi">Proceed to financial close on these terms.</span>{' '}
              <Hi text={`Equity clears the hurdle at ${pct(m.equityIrr)}. Hold the PPA price above the ${breakeven} break-even, lock the build cost in the EPC contract, and confirm the case still holds at P90 energy (equity IRR ${pct(sm('p90').equityIrr)}).`} />
            </p>
          ) : (
            <p>
              <span className="hi">Do not take this case to financial close. Re-price first, then proceed.</span>{' '}
              <Hi text={`Negotiate the PPA toward ${breakeven} and run a competitive EPC bid toward ${lv('capex')?.value ?? 'n/a'}, together, so neither has to close the whole gap. Proceed once the deal clears ${hurdle} at P50 energy and the loan still holds at P90. `} />
              {negLev ? 'Size debt by sculpting to cash flow, not to a gearing target: while the project earns less than debt costs after tax, extra leverage lowers the equity return.' : 'Size debt by sculpting to cash flow, not to a gearing target.'}
            </p>
          )}
        </div>

        <h3 className="gap-sm"><Icon name="risk" />What to watch</h3>
        <ul className="watch">
          <li>
            <b>Tax credit.</b>{' '}
            <Hi text={`Without the ITC, this case's equity IRR falls to ${pct(sm('no-credit').equityIrr)}. It needs a construction start by Jul 4, 2026 (or service by end of 2027), wage and apprenticeship rules, and the foreign-content test for a 2026 start.`} />
          </li>
          <li>
            <b>Energy yield.</b>{' '}
            <Hi text={`At P90 energy for life, this case's equity IRR is ${pct(sm('p90').equityIrr)}. ${p99Year !== null ? `One P99 year at the worst point of the loan takes DSCR to ${mult(p99Year)}; the reserve account covers it. ` : ''}Underwrite on an independent energy yield report.`} />
          </li>
          <li>
            <b>Merchant tail.</b>{' '}
            <Hi text={`After year ${i.revenue.ppaTermYears} the plant sells at midday prices with a ${i.revenue.captureFactor.toFixed(2)} capture factor. Curtailment and the duck curve can deepen that discount.`} />
          </li>
          <li>
            <b>Interest rates and tax limits.</b> Higher rates shrink debt capacity. The section 163(j) limit on interest deductions is not modelled and would lower returns slightly.
          </li>
        </ul>
      </section>

      <section className="card mt">
        <h3><Icon name="owners" />What it would take</h3>
        <p className="card-sub after">Who owns each lever, how it changes, how long it takes and what it depends on. Times are indicative.</p>
        <div className="table-scroll">
          <table className="tbl wide">
            <thead>
              <tr><th>Lever</th><th>Owner</th><th>Mechanism</th><th>Time</th><th>Dependencies</th></tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">PPA price and term</th>
                <td>Developer commercial team; offtaker (utility or corporate buyer)</td>
                <td>Re-negotiate price, term (15 to 20 years) and escalator</td>
                <td>3 to 9 months</td>
                <td>Buyer's credit; CPUC approval if a utility buys; market benchmarks such as the LevelTen index</td>
              </tr>
              <tr>
                <th scope="row">Build cost</th>
                <td>Developer procurement; EPC contractor</td>
                <td>Competitive EPC bid, module supply agreement, design optimisation</td>
                <td>6 to 12 months</td>
                <td>Tariffs and the foreign-content test; supply chain; interconnection upgrade costs</td>
              </tr>
              <tr>
                <th scope="row">Tax credit</th>
                <td>Sponsor tax team; tax counsel; credit buyer</td>
                <td>Construction-start evidence, wage and apprenticeship compliance, credit transfer agreement</td>
                <td>Before COD</td>
                <td>IRS guidance; records of physical work; a buyer at the assumed {i.tax.itcTransferPrice.toFixed(2)} price</td>
              </tr>
              <tr>
                <th scope="row">Debt</th>
                <td>Sponsor finance team; lenders</td>
                <td>Term sheet sized by sculpting at {mult(i.financing.dscrContracted)} contracted and {mult(i.financing.dscrMerchant)} merchant; reserve account; interest-rate hedge</td>
                <td>3 to 6 months to close</td>
                <td>Signed PPA; independent engineer's report; P90 energy estimate</td>
              </tr>
              <tr>
                <th scope="row">Energy yield</th>
                <td>Developer engineering; independent engineer</td>
                <td>Energy yield assessment, tracker and module choice, curtailment study</td>
                <td>2 to 4 months</td>
                <td>On-site solar data; CAISO interconnection study</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
