/** Net present value of cash flows at the END of each period t = 0..n-1, discounted to the start of period 0. */
export function npv(rate: number, cashFlows: number[]): number {
  let v = 0;
  for (let t = 0; t < cashFlows.length; t++) v += cashFlows[t] / Math.pow(1 + rate, t + 1);
  return v;
}

/**
 * Per-period IRR: the rate where NPV turns from positive to negative. Cash flows that go negative again late in life
 * can have several such rates. When the project returns more cash than it takes, the first one above zero is used;
 * otherwise the closest one below zero, then any above it. Returns null when there is none.
 */
export function irr(cashFlows: number[]): number | null {
  if (!cashFlows.some((c) => c < 0) || !cashFlows.some((c) => c > 0)) return null;
  const f = (r: number) => npv(r, cashFlows);
  const solve = (lo: number, hi: number) => {
    for (let n = 0; n < 100 && hi - lo > 1e-14; n++) {
      const mid = (lo + hi) / 2;
      if (f(mid) > 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const step = 0.0025;
  if (f(0) <= 0) for (let b = -step; b > -0.2; b -= step) if (f(b) > 0 && f(b + step) <= 0) return solve(b, b + step);
  for (let a = 0; a < 5; ) {
    const b = a + Math.max(step, a * 0.1);
    if (f(a) > 0 && f(b) <= 0) return solve(a, b);
    a = b;
  }
  return null;
}

export const annualise = (q: number | null) => (q === null ? null : Math.pow(1 + q, 4) - 1);
export const quarterly = (annual: number) => Math.pow(1 + annual, 0.25) - 1;
