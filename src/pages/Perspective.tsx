import { ArrowRight, Calendar, Gauge, HardHat, Landmark, MapPin, Sun, TrendingUp, Zap } from 'lucide-react';
import { useStore } from '../state/store';
import { ROLES } from '../data/roles';
import { gwh, usdM } from '../lib/format';

const ICONS = { HardHat, TrendingUp, Landmark, Gauge };

export default function Perspective() {
  const { role, setRole, go, result } = useStore();
  const m = result.metrics;
  return (
    <>
      <section className="hero">
        <div className="eyebrow">
          <Sun size={14} /> Project-finance case study
        </div>
        <h1>Renewable Energy Investment Intelligence</h1>
        <p>Model project economics. Evaluate investment returns. Understand financial risk.</p>
        <div className="facts">
          <span className="fact"><Zap size={15} /> {m.capacityMWac} MWac / {m.capacityMWdc} MWdc solar PV</span>
          <span className="fact"><MapPin size={15} /> California, CAISO SP15</span>
          <span className="fact"><Calendar size={15} /> 30-year life, quarterly model</span>
          <span className="fact"><Sun size={15} /> {gwh(m.year1GenerationMWh)} in year 1</span>
          <span className="fact"><HardHat size={15} /> {usdM(m.totalCapex)} CAPEX</span>
        </div>
      </section>
      <h2 style={{ fontSize: 20, marginTop: 34 }}>Whose perspective?</h2>
      <p className="muted" style={{ marginTop: 4 }}>
        Every role sees the same model and the same assumptions. Only what is shown first changes, and you can switch at any time.
      </p>
      <div className="roles">
        {ROLES.map((r) => {
          const Icon = ICONS[r.icon];
          return (
            <button key={r.id} className="role" aria-pressed={role === r.id} onClick={() => { setRole(r.id); go('executive'); }}>
              <span className="role-icon"><Icon size={20} /></span>
              <h3>{r.title}</h3>
              <p>{r.question}</p>
              <ul>{r.focus.map((f) => <li key={f}>{f}</li>)}</ul>
              <span style={{ marginTop: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: '#1b64be' }}>
                View as {r.title.toLowerCase()} <ArrowRight size={14} />
              </span>
            </button>
          );
        })}
      </div>
      <p className="disclaimer">
        A hypothetical, independently built educational model. Inputs come from cited public sources (NREL, LBNL, CAISO, LevelTen, Norton Rose Fulbright, SEIA) or are marked illustrative. Results are not investment advice or market quotations.
      </p>
    </>
  );
}
