import type { Inputs, ProductionCase } from './types';

export const Z_SCORES: Record<ProductionCase, number> = { P50: 0, P90: 1.2816, P99: 2.3263 };

/** Exceedance factor applied to the P50 energy estimate (one-year uncertainty sigma). */
export function exceedanceFactor(i: Inputs): number {
  return 1 - Z_SCORES[i.technical.productionCase] * i.technical.sigma;
}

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
    exceedanceFactor(i)
  );
}
