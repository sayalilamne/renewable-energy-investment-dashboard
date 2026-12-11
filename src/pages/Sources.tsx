import { ExternalLink, FileSpreadsheet, Library, Lock } from 'lucide-react';
import { Card, PageHead } from '../components/ui';
import { SOURCES, STATUTORY } from '../data/sources';

export default function Sources() {
  return (
    <>
      <PageHead eyebrow="Sources & citations" icon={<Library size={14} />} title="Where every number comes from" sub="Public sources opened on Dec 10, 2026. Anything not listed here is an illustrative assumption and is tagged I on the Assumptions page." />
      <Card title="Market and technical data" sub="Name, publisher, data year, what it feeds and how it was produced">
        <div style={{ overflowX: 'auto' }}>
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
                    <a href={s.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600, display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                      {s.name} <ExternalLink size={12} />
                    </a>
                    <div className="muted" style={{ fontSize: 12 }}>{s.publisher}</div>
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
      <div className="grid g2 mt">
        <Card title="Statutory rates" sub="Fixed by law, not market data">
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
        </Card>
        <Card title="Full financial model" icon={<FileSpreadsheet size={16} color="#008a17" />} sub="Quarterly Excel workbook with live formulas">
          <p style={{ fontSize: 14, lineHeight: 1.55 }}>
            A companion Excel model (8,000+ live formulas, 124 quarterly columns) reproduces this dashboard to within 0.01%. It is not published here.
          </p>
          <p className="mt" style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13.5 }}>
            <Lock size={15} /> <b>Full model available on request</b> from the author.
          </p>
        </Card>
      </div>
      <p className="disclaimer">
        This is an independent educational project. It is not affiliated with any publisher above and does not reproduce any third-party workbook, formulas or dashboard. The project is hypothetical; results are illustrative and are not investment advice, tax advice or market quotations. Tax-credit and property-tax treatment are modelled as configurable assumptions, not determinations of eligibility.
      </p>
    </>
  );
}
