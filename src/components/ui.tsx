import type { ReactNode } from 'react';
import { Info as InfoIcon } from 'lucide-react';

export function Info({ text }: { text: string }) {
  return (
    <span className="info" tabIndex={0} aria-label={text}>
      <InfoIcon size={13} />
      <span className="tip" role="tooltip">
        {text}
      </span>
    </span>
  );
}

export function Kpi({ label, value, unit, note, tip, tone }: { label: string; value: string; unit?: string; note?: ReactNode; tip?: string; tone?: 'pos' | 'neg' }) {
  return (
    <div className="kpi">
      <div className="kpi-label">
        {label}
        {tip && <Info text={tip} />}
      </div>
      <div className={`kpi-value ${tone ?? ''}`}>
        {value}
        {unit && <span className="kpi-unit">{unit}</span>}
      </div>
      {note && <div className="kpi-note">{note}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Card({ title, sub, right, children, className = '' }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      <div className="card-head">
        <div>
          <h3>{title}</h3>
          {sub && <p className="card-sub">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function PageHead({ eyebrow, title, sub, right }: { eyebrow: string; title: string; sub: string; right?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">{title}</h1>
        <p className="page-sub">{sub}</p>
      </div>
      {right}
    </header>
  );
}
