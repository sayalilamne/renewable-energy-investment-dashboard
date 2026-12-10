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

/**
 * Project tax. Two treatments of tax losses:
 *  - 'standalone': losses carry forward (NOL) and shelter later income.
 *  - 'sponsor': a sponsor with tax capacity uses losses as they arise; the saving is paid to equity
 *    as a tax benefit, never counted in CFADS (lenders do not size debt on it).
 */
export function runTax(i: Inputs, taxableIncome: number[]): { tax: number[]; nol: number[]; benefit: number[] } {
  const rate = combinedTaxRate(i);
  let nol = 0;
  const tax: number[] = [];
  const nolOut: number[] = [];
  const benefit: number[] = [];
  for (const ti of taxableIncome) {
    if (i.tax.lossUse === 'sponsor') {
      tax.push(Math.max(0, ti) * rate);
      benefit.push(Math.max(0, -ti) * rate);
      nolOut.push(0);
      continue;
    }
    benefit.push(0);
    if (ti <= 0) {
      nol += -ti;
      tax.push(0);
    } else {
      const used = Math.min(nol, ti);
      nol -= used;
      tax.push((ti - used) * rate);
    }
    nolOut.push(nol);
  }
  return { tax, nol: nolOut, benefit };
}
