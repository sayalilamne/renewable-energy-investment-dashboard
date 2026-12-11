import { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronDown, LayoutDashboard, Library, LineChart, SlidersHorizontal, Sun, Users, XCircle } from 'lucide-react';
import { useStore, type AnalysisTab, type PageId } from '../state/store';
import { SCENARIOS } from '../engine';
import { ROLES } from '../data/roles';

export const STOPS: { id: PageId; label: string; icon: typeof Users; sub: string }[] = [
  { id: 'perspective', label: 'Perspective', icon: Users, sub: 'Choose whose view you want' },
  { id: 'executive', label: 'Executive Summary', icon: LayoutDashboard, sub: 'The verdict and headline numbers' },
  { id: 'assumptions', label: 'Assumptions', icon: SlidersHorizontal, sub: 'Every input, sourced or illustrative' },
  { id: 'methodology', label: 'Methodology', icon: BookOpen, sub: 'How the model works' },
  { id: 'analysis', label: 'Analysis', icon: LineChart, sub: 'Interactive charts' },
  { id: 'sources', label: 'Sources & Citations', icon: Library, sub: 'Where every number comes from' },
];

export const TABS: { id: AnalysisTab; label: string }[] = [
  { id: 'technical', label: 'Technical' },
  { id: 'revenue', label: 'Revenue & PPA' },
  { id: 'financials', label: 'Financials' },
  { id: 'debt', label: 'Debt & DSCR' },
  { id: 'returns', label: 'Returns' },
  { id: 'risk', label: 'Risk & scenarios' },
];

export function Rail() {
  const { page, go, tab } = useStore();
  const idx = STOPS.findIndex((s) => s.id === page);
  return (
    <nav className="rail" aria-label="Dashboard sections">
      <div className="brand">
        <div className="brand-mark">
          <Sun size={18} />
        </div>
        <div>
          <div className="brand-name">RE Investment Intelligence</div>
          <div className="brand-sub">100 MWac solar · California</div>
        </div>
      </div>
      {STOPS.map((s, i) => (
        <div key={s.id} style={{ display: 'contents' }}>
          {i > 0 && (
            <div className="rail-arrow" aria-hidden>
              <ArrowDown size={12} />
            </div>
          )}
          <button className={`rail-step ${i < idx ? 'done' : ''}`} aria-current={page === s.id ? 'page' : undefined} onClick={() => go(s.id)} title={s.sub}>
            <span className="num">{i + 1}</span>
            <s.icon size={16} />
            <span className="txt">{s.label}</span>
          </button>
          {s.id === 'analysis' && page === 'analysis' && (
            <div className="rail-sub">
              {TABS.map((t) => (
                <button key={t.id} aria-current={tab === t.id} onClick={() => go('analysis', t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className="rail-foot">
        <span>Hypothetical, educational model. Not investment advice.</span>
      </div>
    </nav>
  );
}

export function TopBar() {
  const { page, scenarioId, setScenarioId, result, role, go } = useStore();
  const [open, setOpen] = useState(false);
  const failed = result.checks.filter((c) => !c.passed);
  const stop = STOPS.find((s) => s.id === page)!;
  const r = ROLES.find((x) => x.id === role);
  return (
    <div className="topbar">
      <div className="crumbs">
        {STOPS.map((s, i) => (
          <span key={s.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {i > 0 && <ArrowRight size={11} />}
            {s.id === stop.id ? <b>{s.label}</b> : <span>{s.label}</span>}
          </span>
        ))}
      </div>
      <div className="spacer" />
      {page !== 'perspective' && page !== 'sources' && page !== 'methodology' && (
        <label className="scen-select" title={SCENARIOS.find((s) => s.id === scenarioId)?.description}>
          <span>Scenario</span>
          <select value={scenarioId} onChange={(e) => setScenarioId(e.target.value)} aria-label="Scenario">
            {SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
          <ChevronDown size={13} />
        </label>
      )}
      {r && (
        <button className="role-pill" onClick={() => go('perspective')} title="Change perspective">
          <Users size={13} /> {r.title}
        </button>
      )}
      <div className="checks">
        <button className={`tag ${failed.length ? 'bad' : 'good'}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {failed.length ? <XCircle size={12} /> : <CheckCircle2 size={12} />}
          {failed.length ? `${failed.length} model check${failed.length > 1 ? 's' : ''} failing` : `${result.checks.length}/${result.checks.length} model checks pass`}
        </button>
        {open && (
          <div className="card checks-pop">
            <div className="card-title" style={{ marginBottom: 8 }}>
              Model integrity checks
            </div>
            {result.checks.map((c) => (
              <div className="check-row" key={c.id}>
                {c.passed ? <CheckCircle2 size={14} color="#0aac23" /> : <XCircle size={14} color="#dc3c3d" />}
                <div>
                  <div style={{ fontWeight: 600 }}>{c.label}</div>
                  <div className="muted">{c.detail}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PageNav() {
  const { page, go } = useStore();
  const i = STOPS.findIndex((s) => s.id === page);
  const prev = STOPS[i - 1];
  const next = STOPS[i + 1];
  return (
    <nav className="page-nav" aria-label="Previous and next section">
      {prev ? (
        <button className="btn" onClick={() => go(prev.id)}>
          <ArrowLeft size={16} />
          <span className="lbl">
            <small>Back</small>
            {prev.label}
          </span>
        </button>
      ) : (
        <span />
      )}
      {next && (
        <button className="btn primary next" onClick={() => go(next.id)}>
          <span className="lbl">
            <small style={{ color: '#cbd5e1' }}>Next</small>
            {next.label}
          </span>
          <ArrowRight size={16} />
        </button>
      )}
    </nav>
  );
}
