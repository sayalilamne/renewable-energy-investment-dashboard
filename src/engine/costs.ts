import type { Inputs } from './types';

export function hardCost(i: Inputs): number {
  return i.project.mwac * 1e6 * i.capex.costPerWac * (1 + i.capex.overrunPct);
}
export function devSoftCost(i: Inputs): number {
  return hardCost(i) * i.capex.devSoftPct;
}
/** Construction spend in construction quarter p (delay quarters spend nothing). The profile is rescaled if the build is shorter. */
export function capexSpend(i: Inputs, p: number): number {
  const prof = i.capex.spendProfile.slice(0, i.project.constructionQuarters);
  const sum = prof.reduce((a, b) => a + b, 0);
  return p < prof.length ? ((hardCost(i) + devSoftCost(i)) * prof[p]) / sum : 0;
}

export interface OpexSplit {
  om: number;
  propertyTax: number;
  land: number;
  insurance: number;
  assetMgmt: number;
  maintenanceCapex: number;
}

export function quarterlyOpex(i: Inputs, opYear: number, quarterInYear: number): OpexSplit {
  const o = i.opex;
  const f = Math.pow(1 + o.inflation, opYear - 1) * o.opexMultiplier;
  const life = i.project.operatingYears;
  const cost = hardCost(i) + devSoftCost(i);
  const assessed = cost * (1 - ((1 - o.assessedResidualPct) * (opYear - 1)) / Math.max(1, life - 1));
  const inverter =
    opYear === o.inverterReplacementYear && quarterInYear === 0
      ? o.inverterCostPerWac * i.project.mwac * 1e6 * Math.pow(1 + o.inflation, opYear - 1)
      : 0;
  return {
    om: ((o.omPerKwYr * i.project.mwac * 1000) / 4) * f,
    propertyTax: ((o.propertyTaxRate * assessed) / 4) * o.opexMultiplier,
    land: ((o.landAcres * o.landLeasePerAcreYr) / 4) * f,
    insurance: ((o.insurancePctOfHard * hardCost(i)) / 4) * f,
    assetMgmt: (o.assetMgmtPerYr / 4) * f,
    maintenanceCapex: inverter,
  };
}
