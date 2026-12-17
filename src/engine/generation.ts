import type { Inputs, ProductionCase } from './types';

export const Z_SCORES: Record<ProductionCase, number> = { P50: 0, P90: 1.2816, P99: 2.3263 };

/**
 * Uncertainty of AVERAGE energy over n years. The one-year sigma has two independent parts:
 *  - year-to-year weather (interannualSigma), which averages out as 1/sqrt(n);
 *  - resource, model and measurement error (the rest), which never averages out.
 */
export function energySigma(i: Inputs, years: number): number {
  const total = i.technical.sigma;
  const weather = Math.min(i.technical.interannualSigma, total);
  return Math.sqrt(total ** 2 - weather ** 2 + weather ** 2 / years);
}

/** Share of P50 energy exceeded with the case's probability, on average over n years. Assumes a normal distribution. */
export const exceedanceFactor = (i: Inputs, pCase: ProductionCase, years: number) => 1 - Z_SCORES[pCase] * energySigma(i, years);

/** Net MWh in an operating quarter. */
export function quarterlyGeneration(i: Inputs, opYear: number, calQuarter: number): number {
  const t = i.technical;
  return (
    i.project.mwac *
    8760 *
    t.capacityFactorP50 *
    t.generationMultiplier *
    t.quarterlyShape[calQuarter - 1] *
    Math.pow(1 - t.degradation, opYear - 1) *
    (1 - t.availabilityLoss) *
    (1 - t.curtailment) *
    // This factor applies to every year, so it uses the uncertainty of the life-long average, not of a single year.
    exceedanceFactor(i, t.productionCase, i.project.operatingYears)
  );
}
