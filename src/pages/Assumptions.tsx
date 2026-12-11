import { useState } from 'react';
import { HardHat, Landmark, Receipt, RotateCcw, SlidersHorizontal, Sun, Zap } from 'lucide-react';
import { useStore } from '../state/store';
import { DEFAULT_INPUTS } from '../engine';
import { GROUPS, getPath, setPath, type Field } from '../data/inputMeta';
import { Card, Kpi, PageHead } from '../components/ui';
import { mult, pct, pp, usdM } from '../lib/format';

const ICONS: Record<string, typeof Sun> = { Sun, HardHat, Zap, Landmark, Receipt };

export default function Assumptions() {
  const { inputs, setInputs, reset, result, scenarioId, edited } = useStore();
  const [advanced, setAdvanced] = useState(false);
  const [toast, setToast] = useState('');
  const m = result.metrics;
  const win = m.verdict === 'win';

  const doReset = () => {
    reset();
    setToast('All assumptions reset to the sourced defaults.');
    setTimeout(() => setToast(''), 2500);
  };

  return (
    <>
      <PageHead
        eyebrow="Assumptions"
        icon={<SlidersHorizontal size={14} />}
        title="Change an input, watch the deal move"
        sub="Every chart and KPI recalculates instantly from the same engine. Blue S tags are sourced from public data; amber I tags are illustrative."
        right={
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="tag" style={{ cursor: 'pointer', padding: '5px 10px' }}>
              <input type="checkbox" checked={advanced} onChange={(e) => setAdvanced(e.target.checked)} style={{ margin: 0 }} /> Show advanced inputs
            </label>
            <button className="btn" onClick={doReset} disabled={!edited}>
              <RotateCcw size={15} /> Reset to default
            </button>
          </div>
        }
      />
      {toast && (
        <div className="tag good" role="status" style={{ marginBottom: 12, padding: '6px 12px', fontSize: 12.5 }}>
          {toast}
        </div>
      )}
      {scenarioId !== 'base' && (
        <div className="tag warn" style={{ marginBottom: 12, padding: '6px 12px', fontSize: 12.5 }}>
          The {scenarioId} scenario is applied on top of these inputs. Results below include it.
        </div>
      )}

      <div className="grid g4" style={{ position: 'sticky', top: 64, zIndex: 3 }}>
        <Kpi label="Equity IRR" value={pct(m.equityIrr)} tone={win ? 'pos' : 'neg'} note={`${pp(m.irrSpread)} vs hurdle`} accent />
        <Kpi label="Equity NPV" value={usdM(m.equityNpv)} tone={m.equityNpv >= 0 ? 'pos' : 'neg'} note={`${(m.npvToEquity * 100).toFixed(0)}% of equity`} accent />
        <Kpi label="Debt capacity" value={usdM(m.debt)} note={`${pct(m.gearing, 0)} gearing`} accent />
        <Kpi label="Minimum DSCR" value={mult(m.minDscr)} note={`LLCR ${mult(m.llcr)}`} accent />
      </div>

      <div className="grid g2 mt">
        {GROUPS.map((g) => {
          const Icon = ICONS[g.icon];
          return (
            <Card key={g.id} title={g.title} icon={<Icon size={16} color="#257de0" />}>
              {g.fields
                .filter((f) => advanced || !f.advanced)
                .map((f) => (
                  <FieldRow key={f.path} f={f} value={getPath(inputs, f.path)} def={getPath(DEFAULT_INPUTS, f.path)} onChange={(v) => setInputs((i) => setPath(i, f.path, v))} />
                ))}
            </Card>
          );
        })}
      </div>
    </>
  );
}

function FieldRow({ f, value, def, onChange }: { f: Field; value: any; def: any; onChange: (v: any) => void }) {
  const changed = JSON.stringify(value) !== JSON.stringify(def);
  const tag = <span className={`tag ${f.tag === 'S' ? 's' : 'i'}`} title={f.tag === 'S' ? 'Sourced from public data' : 'Illustrative assumption'}>{f.tag}</span>;
  if (f.kind === 'toggle') {
    const on = value === f.toggleOn;
    return (
      <div className={`field ${changed ? 'changed' : ''}`}>
        <div className="field-label">{f.label} {tag}</div>
        <div className="field-value">
          <button className="toggle" role="switch" aria-checked={on} aria-label={f.label} onClick={() => onChange(on ? f.toggleOff : f.toggleOn)} />
        </div>
        <div className="field-src">{f.note}</div>
      </div>
    );
  }
  const scale = f.kind === 'pct' ? 100 : 1;
  const shown = +(value * scale).toFixed(4);
  const set = (x: number) => {
    if (!isFinite(x)) return;
    onChange(x / scale);
  };
  return (
    <div className={`field ${changed ? 'changed' : ''}`}>
      <label className="field-label" htmlFor={f.path}>
        {f.label} {tag}
      </label>
      <div className="field-value">
        <input id={f.path} type="number" value={shown} step={f.step} min={f.min} max={f.max} onChange={(e) => set(parseFloat(e.target.value))} />
        <span className="muted" style={{ fontSize: 12, fontWeight: 500, minWidth: 70 }}>{f.unit}</span>
      </div>
      <input type="range" aria-label={`${f.label} slider`} min={f.min} max={f.max} step={f.step} value={shown} onChange={(e) => set(parseFloat(e.target.value))} />
      <div className="field-src">
        {f.note}
        {changed && <> · default {+(def * scale).toFixed(4)} {f.unit}</>}
      </div>
    </div>
  );
}
