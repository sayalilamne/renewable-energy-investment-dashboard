import type { ReactNode } from 'react';
import { Info as InfoIcon } from 'lucide-react';
import Icon from './Icons';

export function Info({ text, title = false }: { text: string; title?: boolean }) {
  return (
    <span className={`info ${title ? 'title-info' : ''}`} tabIndex={0} aria-label={text}>
      <InfoIcon size={title ? 22 : 13} strokeWidth={title ? 1.6 : 2} />
      <span className="tip" role="tooltip">
        {text}
      </span>
    </span>
  );
}

export function Kpi({ label, value, unit, note, tip, tone, icon }: { label: string; value: string; unit?: string; note?: ReactNode; tip?: string; tone?: 'pos' | 'neg'; icon?: string }) {
  return (
    <div className="kpi">
      <div className="kpi-label">
        {icon && <Icon name={icon} />}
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

/** Page title; the description sits in the info button beside it and shows on hover or focus. */
export function PageHead({ eyebrow, title, sub, right }: { eyebrow: string; title: string; sub: string; right?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-title">
          {title}
          <Info text={sub} title />
        </h1>
      </div>
      {right}
    </header>
  );
}

/** Colors the numbers in a sentence (money, percentages, multiples, energy) with the accent. */
const NUM = /([−+-]?\$\d[\d,]*(?:\.\d+)?(?:\s?[MBk]\b)?(?:\/MWh)?|[−+-]?\d[\d,]*(?:\.\d+)?\s?(?:%|pp\b|x\b|MW(?:ac|dc|h)?\b|GWh|TWh))/g;
export function Hi({ text }: { text: string }) {
  const parts = text.split(NUM);
  return <>{parts.map((p, n) => (n % 2 ? <span className="hi" key={n}>{p}</span> : p))}</>;
}
