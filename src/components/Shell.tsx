import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { useStore, type AnalysisTab } from '../state/store';
import { SCENARIOS } from '../engine';
import { ROLES } from '../data/roles';
import { STOPS } from './Stepper';

export const TABS: { id: AnalysisTab; label: string; icon: string }[] = [
  { id: 'technical', label: 'Technical', icon: 'sun' },
  { id: 'revenue', label: 'Revenue & PPA', icon: 'revenue' },
  { id: 'financials', label: 'Financials', icon: 'summary' },
  { id: 'debt', label: 'Debt & DSCR', icon: 'bank' },
  { id: 'returns', label: 'Returns', icon: 'growth' },
  { id: 'risk', label: 'Risk & scenarios', icon: 'risk' },
];

/** Scenario, chosen perspective and model checks. Sits under the section line on every page but the first. */
export function ControlBar() {
  const { page, scenarioId, setScenarioId, result, role, go } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const failed = result.checks.filter((c) => !c.passed);
  const r = ROLES.find((x) => x.id === role);

  // Sticky content below the bar needs its height.
  useEffect(() => {
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--bar', `${ref.current?.offsetHeight ?? 0}px`));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="bar" ref={ref}>
      <div className="wrap bar-in">
        {page !== 'sources' && page !== 'methodology' && (
          <label className="scen-select" title={SCENARIOS.find((s) => s.id === scenarioId)?.description}>
            <span>Scenario</span>
            <select value={scenarioId} onChange={(e) => setScenarioId(e.target.value)} aria-label="Scenario">
              {SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
        )}
        <div className="spacer" />
        {r && <button className="pill" onClick={() => go('perspective')} title="Change perspective">{r.title} view</button>}
        <div className="checks">
          <button className={`pill ${failed.length ? 'bad' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            {failed.length ? <X size={14} /> : <Check size={14} />}
            {failed.length ? `${failed.length} model check${failed.length > 1 ? 's' : ''} failing` : `${result.checks.length}/${result.checks.length} model checks pass`}
          </button>
          {open && (
            <div className="checks-pop">
              <h3 style={{ marginBottom: 10 }}>Model integrity checks</h3>
              {result.checks.map((c) => (
                <div className="check-row" key={c.id}>
                  {c.passed ? <Check size={14} /> : <X size={14} color="#b8452f" />}
                  <div>
                    <b>{c.label}</b>
                    <div className="muted">{c.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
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
        <button className="btn" onClick={() => go(prev.id)} aria-label={`Back to ${prev.label}`}>
          <ArrowLeft size={17} /> {prev.label}
        </button>
      ) : (
        <span />
      )}
      {next && (
        <button className="btn primary" onClick={() => go(next.id)} aria-label={`Next: ${next.label}`}>
          {next.label} <ArrowRight size={17} />
        </button>
      )}
    </nav>
  );
}
