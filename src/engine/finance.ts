/** Net present value of cash flows at the END of each period t = 0..n-1, discounted to the start of period 0. */
export function npv(rate: number, cashFlows: number[]): number {
  let v = 0;
  for (let t = 0; t < cashFlows.length; t++) v += cashFlows[t] / Math.pow(1 + rate, t + 1);
  return v;
}

/** Per-period IRR. Returns null when the cash flows never change sign. Bisection on a bracketed root. */
export function irr(cashFlows: number[]): number | null {
  const hasNeg = cashFlows.some((c) => c < 0);
  const hasPos = cashFlows.some((c) => c > 0);
  if (!hasNeg || !hasPos) return null;
  const f = (r: number) => npv(r, cashFlows);
  let lo = -0.99;
  let hi = 1.0;
  let flo = f(lo);
  let fhi = f(hi);
  if (flo * fhi > 0) {
    // widen once
    hi = 10;
    fhi = f(hi);
    if (flo * fhi > 0) return null;
  }
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (Math.abs(fm) < 1e-9 || hi - lo < 1e-14) return mid;
    if (flo * fm < 0) {
      hi = mid;
      fhi = fm;
    } else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

export const annualise = (q: number | null) => (q === null ? null : Math.pow(1 + q, 4) - 1);
export const quarterly = (annual: number) => Math.pow(1 + annual, 0.25) - 1;
