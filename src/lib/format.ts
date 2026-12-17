export const usdM = (x: number, d = 1) => `${x < 0 ? '−' : ''}$${Math.abs(x / 1e6).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}M`;
export const usdK = (x: number) => `$${Math.round(x / 1e3).toLocaleString('en-US')}K`;
export const usd = (x: number, d = 0) => `$${x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
export const pct = (x: number | null | undefined, d = 1) => (x === null || x === undefined || !isFinite(x) ? 'n/a' : `${(x * 100).toFixed(d).replace(/^-(0\.?0*)$/, '$1')}%`);
export const pp = (x: number | null | undefined, d = 1) =>
  x === null || x === undefined ? 'n/a' : `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(d)} pp`;
export const signedPct = (x: number, d = 0) => `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(d)}%`;
export const mult = (x: number | null | undefined, d = 2) => (x === null || x === undefined ? 'n/a' : `${x.toFixed(d)}x`);
export const num = (x: number, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const gwh = (mwh: number) => `${(mwh / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })} GWh`;
