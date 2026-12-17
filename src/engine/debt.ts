import type { Inputs } from './types';

export const loanRate = (i: Inputs) => (i.financing.baseRate + i.financing.margin + i.financing.rateShift) / 4;

/**
 * Target DSCR for a quarter. Contracted and merchant cash flow are sized at their own ratios, so a mixed quarter
 * gets the blend: 1 / (w / contracted + (1 - w) / merchant), with w = the PPA's share of revenue.
 */
export function targetDscr(i: Inputs, revenuePPA: number, revenueMerchant: number): number {
  const total = revenuePPA + revenueMerchant;
  const w = total > 0 ? Math.min(1, Math.max(0, revenuePPA / total)) : 0;
  return 1 / (w / i.financing.dscrContracted + (1 - w) / i.financing.dscrMerchant);
}

export interface Sculpt {
  capacity: number; // PV of CFADS / target DSCR over the tenor
  debt: number;
  scale: number;
  debtService: number[];
  interest: number[];
  principal: number[];
  opening: number[];
  closing: number[];
}

/**
 * Debt sculpting: debt service in each repayment quarter = CFADS / target DSCR.
 * Debt = PV of that debt service at the loan rate, capped at gearingCap x total uses.
 * If the cap binds, every payment is scaled down pro rata (DSCR rises above target).
 */
export function sculpt(i: Inputs, cfads: number[], target: number[], totalUses: number): Sculpt {
  const n = cfads.length;
  const tenor = Math.min(n, i.financing.tenorYears * 4);
  const r = loanRate(i);
  const dsMax = cfads.map((c, k) => (k < tenor ? Math.max(0, c) / target[k] : 0));
  let capacity = 0;
  for (let k = 0; k < tenor; k++) capacity += dsMax[k] / Math.pow(1 + r, k + 1);
  const debt = i.financing.allEquity ? 0 : Math.min(capacity, i.financing.gearingCap * totalUses);
  const scale = capacity > 0 ? debt / capacity : 0;
  const debtService = dsMax.map((d) => d * scale);
  const interest: number[] = [];
  const principal: number[] = [];
  const opening: number[] = [];
  const closing: number[] = [];
  let bal = debt;
  for (let k = 0; k < n; k++) {
    opening.push(bal);
    const int = bal * r;
    const ds = k < tenor ? debtService[k] : 0;
    const prin = k === tenor - 1 ? bal : ds - int; // last payment clears float residue (~1e-6)
    interest.push(int);
    principal.push(prin);
    bal -= prin;
    if (Math.abs(bal) < 1e-6) bal = 0;
    closing.push(bal);
  }
  return { capacity, debt, scale, debtService: debtService.map((_d, k) => (k < tenor ? interest[k] + principal[k] : 0)), interest, principal, opening, closing };
}
