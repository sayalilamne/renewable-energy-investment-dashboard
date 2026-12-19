import { useEffect, useRef, useState } from 'react';
import { useStore, type PageId } from '../state/store';

export const STOPS: { id: PageId; label: string; short: string; tiny: string }[] = [
  { id: 'overview', label: 'Overview (Problem, target, & solution)', short: 'Overview', tiny: 'Overview' },
  { id: 'perspective', label: 'Perspective', short: 'Perspective', tiny: 'View' },
  { id: 'assumptions', label: 'Assumptions', short: 'Assumptions', tiny: 'Inputs' },
  { id: 'methodology', label: 'Methodology', short: 'Method', tiny: 'Method' },
  { id: 'analysis', label: 'Analysis', short: 'Analysis', tiny: 'Analysis' },
  { id: 'executive', label: 'Executive summary', short: 'Summary', tiny: 'Verdict' },
  { id: 'recommendation', label: 'Recommendation & delivery', short: 'Decision', tiny: 'Decide' },
  { id: 'sources', label: 'Sources and citations', short: 'Sources', tiny: 'Sources' },
];

const DOT = 9.5, ARC = 16, Y = 22, EASE = 4;

/** The line, with a half circle over the stop at x. */
const linePath = (x: number, h: number, w: number) => {
  const r = ARC, y = Y - EASE * (h / r);
  return `M0,${Y}L${Math.max(0, x - r - EASE)},${Y}Q${x - r},${Y} ${x - r},${y}A${r},${h} 0 0 1 ${x + r},${y}Q${x + r},${Y} ${Math.min(w, x + r + EASE)},${Y}L${w},${Y}`;
};

/** Section line shared with the data center dashboard; arrows show the reading order. */
export default function Stepper() {
  const { page, go } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const now = useRef<{ x: number; w: number } | null>(null);
  const [w, setW] = useState(0);
  const [over, setOver] = useState<number | null>(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const narrow = w < 760;
  const at = (i: number) => (w * (i + 0.5)) / STOPS.length;
  const target = over ?? STOPS.findIndex((s) => s.id === page);

  // The curve glides along the line to whichever stop is hovered or selected.
  useEffect(() => {
    if (!w) return;
    const to = (w * (target + 0.5)) / STOPS.length;
    const from = now.current?.w === w ? now.current.x : to;
    const put = (x: number, h: number) => {
      now.current = { x, w };
      line.current?.setAttribute('d', linePath(x, h, w));
    };
    if (Math.abs(to - from) < 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return put(to, ARC);
    const t0 = performance.now(), ms = Math.min(620, 340 + Math.abs(to - from) * 0.35);
    let id = 0;
    const tick = (n: number) => {
      const t = Math.max(0, Math.min(1, (n - t0) / ms));
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      put(from + (to - from) * e, ARC * (1 - 0.6 * Math.sin(Math.PI * e)));
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [target, w]);

  return (
    <nav className={`steps${narrow ? ' narrow' : ''}`} aria-label="Sections">
      <div className="wrap">
        <div className="steps-in" ref={box} onPointerLeave={() => setOver(null)}>
          {w > 0 && (
            <svg width={w} height={Y + DOT + 3} aria-hidden="true">
              <path ref={line} className="rule" pathLength="1" />
              {STOPS.slice(1).map((s, i) => <path key={s.id} d={`M${(at(i) + at(i + 1)) / 2 - 3},${Y - 5}l5,5l-5,5`} />)}
              {STOPS.map((s, i) => <circle key={s.id} cx={at(i)} cy={Y} r={narrow ? 7.5 : DOT} className={s.id === page || over === i ? 'on' : ''} />)}
            </svg>
          )}
          {w > 0 && STOPS.map((s, i) => (
            <button
              key={s.id}
              style={{ left: at(i), maxWidth: Math.floor(w / STOPS.length) - 6 }}
              aria-current={s.id === page ? 'page' : undefined}
              aria-label={s.label}
              onPointerEnter={(e) => e.pointerType !== 'touch' && setOver(i)}
              onFocus={(e) => e.target.matches(':focus-visible') && setOver(i)}
              onBlur={() => setOver(null)}
              onClick={() => { setOver(null); go(s.id); }}
            >
              {w < 560 ? s.tiny : w < 1100 ? s.short : s.label}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}
