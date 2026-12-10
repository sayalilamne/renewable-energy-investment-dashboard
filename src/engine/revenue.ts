import type { Inputs } from './types';

export interface RevenueSplit {
  contractedMWh: number;
  merchantMWh: number;
  ppaPrice: number;
  merchantPrice: number; // realised (capture-adjusted) USD/MWh
  revenuePPA: number;
  revenueMerchant: number;
  revenueRA: number;
}

export function quarterlyRevenue(i: Inputs, mwh: number, opYear: number, calYear: number): RevenueSplit {
  const r = i.revenue;
  const share = opYear <= r.ppaTermYears ? r.contractedShare : 0;
  const ppaPrice = r.ppaPrice * Math.pow(1 + r.ppaEscalator, opYear - 1);
  const merchantPrice =
    r.merchantPriceBase * r.merchantMultiplier * Math.pow(1 + r.merchantEscalator, calYear - r.merchantBaseYear) * r.captureFactor;
  const contractedMWh = mwh * share;
  const merchantMWh = mwh - contractedMWh;
  const revenueRA = r.raPerKwMonth * i.project.mwac * 1000 * 3 * Math.pow(1 + i.opex.inflation, opYear - 1);
  return {
    contractedMWh,
    merchantMWh,
    ppaPrice,
    merchantPrice,
    revenuePPA: contractedMWh * ppaPrice,
    revenueMerchant: merchantMWh * merchantPrice,
    revenueRA,
  };
}
