import type { ReactNode } from 'react';

// Small grey line icons (24 grid, 1.7 strokes, round ends) that mark key sections so a reader can scan.
// Same drawing style as the grid-battery-dispatch dashboard. Decorative: each sits beside a text label,
// so it is hidden from screen readers.
const P: Record<string, ReactNode> = {
  problem: <><path d="M12 3.5 2.6 19.8h18.8z" /><path d="M12 9.5v4.8" /><path d="M12 17.2h.01" /></>,
  target: <><circle cx="12" cy="12" r="8.6" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /></>,
  answer: <><path d="M9.3 18h5.4M10.2 21h3.6" /><path d="M12 3a6 6 0 0 0-3.7 10.7c.7.6 1 1.3 1 2.1v.2h5.4v-.2c0-.8.3-1.5 1-2.1A6 6 0 0 0 12 3z" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>,
  trend: <><path d="M3 17.5 9 11.5l4 4 8-8" /><path d="M15 7.5h6v6" /></>,
  memo: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 16.8h4" /></>,
  recommend: <><circle cx="12" cy="12" r="9" /><path d="m8 12.4 2.7 2.7L16.2 9.6" /></>,
  risk: <><path d="M2.2 12S5.7 5.5 12 5.5 21.8 12 21.8 12 18.3 18.5 12 18.5 2.2 12 2.2 12z" /><circle cx="12" cy="12" r="3" /></>,
  owners: <><circle cx="9" cy="8" r="3.4" /><path d="M2.8 20.5c0-3.4 2.8-6.1 6.2-6.1s6.2 2.7 6.2 6.1" /><path d="M16 4.7a3.4 3.4 0 0 1 0 6.6M21.2 20.5c0-2.8-1.8-5.1-4.4-5.9" /></>,
  options: <><path d="M9 6.5h11M9 12h11M9 17.5h11" /><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" /></>,
  summary: <><rect x="3.5" y="3.5" width="17" height="17" rx="2.5" /><path d="M8 16.5v-4M12 16.5v-8.5M16 16.5v-6" /></>,
  // Finance icons in the same style
  cost: <><circle cx="12" cy="12" r="9" /><path d="M14.8 8.9c-.6-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.9-2.8 2.1 0 2.9 5.8 1.5 5.8 4.4 0 1.2-1.2 2.2-2.9 2.2-1.3 0-2.5-.6-3.1-1.6M12 5.6v1.9M12 16.2v2.2" /></>,
  revenue: <><rect x="2.8" y="6.5" width="18.4" height="11" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6.2 12h.01M17.8 12h.01" /></>,
  coins: <><ellipse cx="9.5" cy="7" rx="6" ry="2.5" /><path d="M3.5 7v4.2c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7" /><path d="M3.5 11.2v4.3c0 1.4 2.7 2.5 6 2.5 1 0 1.9-.1 2.7-.3" /><circle cx="17" cy="16.3" r="4" /></>,
  shield: <><path d="M12 3 4.6 6v5.4c0 4.6 3.1 8.2 7.4 9.6 4.3-1.4 7.4-5 7.4-9.6V6z" /><path d="m8.8 12 2.3 2.3 4.2-4.4" /></>,
  growth: <><path d="M4 20 20 4" /><path d="M10 4h10v10" /><path d="M4 13v7h7" /></>,
  balance: <><path d="M12 4v16M7.5 20h9M5 7.5h14" /><path d="M5 7.5 2.4 13.5h5.2zM19 7.5l-2.6 6h5.2z" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.4 2.1" /></>,
  bank: <><path d="M3 9.4 12 4l9 5.4" /><path d="M4.5 9.5h15M6.5 9.5v8M10 9.5v8M14 9.5v8M17.5 9.5v8M3.5 20.5h17" /></>,
  layers: <><path d="m12 3.5 9 4.6-9 4.6-9-4.6z" /><path d="m3 12.3 9 4.6 9-4.6" /><path d="m3 16.4 9 4.6 9-4.6" /></>,
  pie: <><path d="M10.5 4.1a8.5 8.5 0 1 0 9.4 9.4h-9.4z" /><path d="M14 2.8a8.3 8.3 0 0 1 7.2 7.2H14z" /></>,
  tool: <><path d="M14.7 6.3a4 4 0 0 0-5.3 5.1l-5.8 5.8a1.6 1.6 0 0 0 2.3 2.3l5.8-5.8a4 4 0 0 0 5.1-5.3l-2.5 2.5-2.2-.4-.4-2.2z" /></>,
  scenarios: <><path d="M4 19.5V6" /><path d="M4 7h7.5M4 11.5h12M4 16h5" strokeWidth="2.6" /></>,
};

export type IconName = keyof typeof P;

export default function Icon({ name, badge, className = '' }: { name: string; badge?: boolean; className?: string }) {
  const svg = (
    <svg className={`ico ${className}`} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {P[name]}
    </svg>
  );
  return badge ? <span className="ico-badge" aria-hidden="true">{svg}</span> : svg;
}
