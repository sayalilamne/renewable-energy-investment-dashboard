import type { Inputs } from './types';

/** IRS 5-year MACRS, half-year convention (Pub. 946, Table A-1). */
export const MACRS_5 = [0.2, 0.32, 0.192, 0.1152, 0.1152, 0.0576];

export const combinedTaxRate = (i: Inputs) => i.tax.stateRate + i.tax.federalRate * (1 - i.tax.stateRate);

export interface TaxBasis {
  basis: number;
  eligible: number;
  itc: number;
  macrsBasis: number;
  nonEligible: number;
}

export function taxBasis(i: Inputs, capitalisedCost: number): TaxBasis {
  const eligible = capitalisedCost * i.tax.itcEligiblePct;
  const itc = i.tax.creditMode === 'ITC' ? eligible * i.tax.itcRate : 0;
  return {
    basis: capitalisedCost,
    eligible,
    itc,
    macrsBasis: eligible - 0.5 * itc,
    nonEligible: capitalisedCost - eligible,
  };
}

/** Tax depreciation in an operating quarter (annual amount spread evenly over the year's 4 quarters). */
export function quarterlyDepreciation(i: Inputs, b: TaxBasis, opYear: number): number {
  let macrs = 0;
  if (i.tax.bonusDepreciation) macrs = opYear === 1 ? b.macrsBasis : 0;
  else macrs = opYear <= MACRS_5.length ? b.macrsBasis * MACRS_5[opYear - 1] : 0;
  const sl = opYear <= i.tax.nonEligibleLifeYears ? b.nonEligible / i.tax.nonEligibleLifeYears : 0;
  return (macrs + sl) / 4;
}

/** Loan fees are not part of the ITC or MACRS basis; they are deducted evenly over the loan's life. */
export function quarterlyFeeAmortisation(fee: number, tenorQuarters: number, k: number): number {
  return k < tenorQuarters ? fee / tenorQuarters : 0;
}

/**
 * Project tax. Two treatments of tax losses:
 *  - 'standalone': tax is worked out on the operating year to date, so winter losses offset summer income. Losses
 *    left at year end carry forward (NOL) and may shelter up to 80% of a later year's income (IRC s.172(a)(2)).
 *  - 'sponsor': a sponsor with tax capacity uses losses as they arise; the saving is paid to equity
 *    as a tax benefit, never counted in CFADS (lenders do not size debt on it).
 */
export function runTax(i: Inputs, taxableIncome: number[]): { tax: number[]; nol: number[]; benefit: number[] } {
  const rate = combinedTaxRate(i);
  let nol = 0;
  const tax: number[] = [];
  const nolOut: number[] = [];
  const benefit: number[] = [];
  let ytd = 0;
  let paid = 0;
  for (let k = 0; k < taxableIncome.length; k++) {
    const ti = taxableIncome[k];
    if (i.tax.lossUse === 'sponsor') {
      tax.push(Math.max(0, ti) * rate);
      benefit.push(Math.max(0, -ti) * rate);
      nolOut.push(0);
      continue;
    }
    benefit.push(0);
    if (k % 4 === 0) ytd = paid = 0;
    ytd += ti;
    const used = Math.min(nol, i.tax.nolLimitPct * Math.max(0, ytd));
    const due = (Math.max(0, ytd) - used) * rate;
    tax.push(due - paid); // negative when a weak quarter reverses tax paid earlier in the same year
    paid = due;
    const closing = nol + Math.max(0, -ytd) - used;
    nolOut.push(closing);
    if (k % 4 === 3) nol = closing;
  }
  return { tax, nol: nolOut, benefit };
}
