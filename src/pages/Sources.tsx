import { Card, PageHead } from '../components/ui';
import { SOURCES, STATUTORY } from '../data/sources';

export default function Sources() {
  return (
    <>
      <PageHead eyebrow="Sources & citations" title="Where every number comes from" sub="All sources are public and were last accessed between December 10 and 17, 2026. Any input without a source here is an illustrative assumption, marked “I” on the Assumptions page." />
      <Card title="Market and technical data" sub="Name, publisher, data year, what it feeds and how it was produced">
        <div className="table-scroll">
          <table className="tbl">
            <thead>
              <tr>
                <th>Source</th>
                <th>Year</th>
                <th>Used for</th>
                <th>Method</th>
              </tr>
            </thead>
            <tbody>
              {SOURCES.map((s) => (
                <tr key={s.id}>
                  <td style={{ minWidth: 220 }}>
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {s.name} ↗
                    </a>
                    <div className="muted">{s.publisher}</div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>{s.year}</td>
                  <td>{s.usedFor}</td>
                  <td className="muted">{s.method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="mt">
        <Card className="mt" title="Statutory rates" sub="Fixed by law, not market data">
          <div className="table-scroll">
            <table className="tbl">
              <tbody>
                {STATUTORY.map((s) => (
                  <tr key={s.item}>
                    <td>{s.item}</td>
                    <td className="num"><b>{s.value}</b></td>
                    <td className="muted">{s.ref}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <p className="disclaimer">
        This dashboard is inspired by the Renewables Valuation Institute's renewable energy finance courses and education materials. It is an independent educational project. It is not affiliated with the Institute or any publisher above and does not reproduce any third-party workbook, formulas or dashboard. The project is hypothetical; results are illustrative and are not investment advice, tax advice or market quotations. Tax-credit and property-tax treatment are modelled as configurable assumptions, not determinations of eligibility.
      </p>
    </>
  );
}
