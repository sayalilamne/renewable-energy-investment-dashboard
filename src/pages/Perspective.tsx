import { Check } from 'lucide-react';
import { useStore } from '../state/store';
import { ROLES } from '../data/roles';
import { gwh, usdM } from '../lib/format';
import { Info } from '../components/ui';

export default function Perspective() {
  const { role, setRole, result } = useStore();
  const m = result.metrics;
  const facts = [
    ['Capacity', `${m.capacityMWac} MWac / ${m.capacityMWdc} MWdc`],
    ['Market', 'California, CAISO SP15'],
    ['Life', '30 years, modeled quarterly'],
    ['Generation', `${gwh(m.year1GenerationMWh)} in year 1`],
    ['CAPEX', usdM(m.totalCapex)],
  ];
  return (
    <>
      <section className="card facts-card">
        <dl className="facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <h2 className="section-title">
        Whose perspective?
        <Info title text="Every role sees the same model and the same assumptions. Your choice sets which numbers come first in the executive summary, and you can change it at any time." />
      </h2>
      <div className="roles">
        {ROLES.map((r) => (
          <button key={r.id} className="role" aria-pressed={role === r.id} onClick={() => setRole(r.id)}>
            <h3>{r.title}</h3>
            <p>{r.question}</p>
            <p className="focus">{r.focus.join(', ')}</p>
            <span className="go">
              {role === r.id ? (
                <>
                  <Check size={16} /> Selected
                </>
              ) : (
                `View as ${r.title.toLowerCase()}`
              )}
            </span>
          </button>
        ))}
      </div>
      <p className="disclaimer">
        A hypothetical, independently built educational model. Inputs come from cited public sources (NREL, LBNL, CAISO, LevelTen, Norton Rose Fulbright, SEIA) or are marked illustrative. Results are
        not investment advice or market quotations.
      </p>
    </>
  );
}
