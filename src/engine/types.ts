import defaults from './defaults.json';

export type ProductionCase = 'P50' | 'P90' | 'P99';
export type CreditMode = 'ITC' | 'NONE';
export type LossUse = 'standalone' | 'sponsor';

/** All model inputs. Shape mirrors defaults.json, which the Python validator also reads. */
export type Inputs = Omit<typeof defaults, 'technical' | 'tax'> & {
  technical: Omit<typeof defaults.technical, 'productionCase'> & { productionCase: ProductionCase };
  tax: Omit<typeof defaults.tax, 'creditMode' | 'lossUse'> & { creditMode: CreditMode; lossUse: LossUse };
};

export const DEFAULT_INPUTS = defaults as Inputs;

/** One row per quarter, construction first, then operations. Money in nominal USD. */
export interface Period {
  index: number;
  calYear: number;
  calQuarter: number; // 1..4
  phase: 'construction' | 'operation';
  opQuarter: number; // -1 in construction
  opYear: number; // 0 in construction
  // construction
  capexSpend: number;
  idc: number;
  fee: number;
  dsraFunding: number;
  wcFunding: number;
  debtDraw: number;
  equityContribution: number;
  // operations
  generationMWh: number;
  contractedMWh: number;
  merchantMWh: number;
  ppaPrice: number;
  merchantPrice: number;
  revenuePPA: number;
  revenueMerchant: number;
  revenueRA: number;
  revenue: number;
  opexOM: number;
  opexPropertyTax: number;
  opexLand: number;
  opexInsurance: number;
  opexAssetMgmt: number;
  opex: number;
  ebitda: number;
  maintenanceCapex: number; // actual major-maintenance spend (expensed)
  mmraContribution: number; // cash set aside in the major maintenance reserve
  mmraBalance: number;
  workingCapital: number; // receivables - payables (net)
  receivables: number;
  payables: number;
  deltaWC: number;
  depreciation: number; // tax depreciation plus loan-fee amortisation
  itcBasisReduction: number; // half the ITC, taken off the asset's tax basis at COD
  taxableIncome: number;
  nolBalance: number;
  tax: number;
  taxBenefit: number; // sponsor use of tax losses, paid to equity below CFADS
  cfads: number;
  targetDscr: number;
  debtOpening: number;
  interest: number;
  principal: number;
  debtService: number;
  debtClosing: number;
  dscr: number | null;
  dsraBalance: number;
  dsraMovement: number;
  itcProceeds: number;
  netIncome: number;
  equityCashFlow: number;
  projectCashFlow: number; // unlevered, after tax
  // balance sheet
  ppeNet: number; // tax basis of the plant plus unamortised loan fee
  totalAssets: number;
  totalLiabilities: number;
  equityBook: number;
}

export interface SourcesUses {
  hardCost: number;
  devSoft: number;
  idc: number;
  upfrontFee: number;
  dsraInitial: number;
  workingCapitalInitial: number;
  totalUses: number;
  debt: number;
  equity: number;
  totalSources: number;
  itc: number;
  itcProceeds: number;
}

export interface Metrics {
  capacityMWac: number;
  capacityMWdc: number;
  year1GenerationMWh: number;
  year1Revenue: number;
  year1Ebitda: number;
  totalCapex: number; // hard + soft
  totalUses: number;
  debt: number;
  gearing: number; // debt / total uses
  equityInvested: number;
  projectIrr: number | null; // after-tax unlevered, annual
  equityIrr: number | null; // annual
  projectNpv: number;
  equityNpv: number;
  equityMultiple: number;
  paybackYear: number | null; // operating years from COD
  minDscr: number | null;
  avgDscr: number | null;
  llcr: number | null;
  plcr: number | null;
  irrSpread: number | null; // equity IRR - hurdle (decimal)
  npvToEquity: number; // equity NPV / PV of equity invested
  verdict: 'win' | 'loss';
  lcoe: number;
  breakevenPpa: number | null; // PPA price (USD/MWh) at which equity IRR = hurdle // USD/MWh, real-free nominal levelised at project discount rate
}

export interface Check {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface ModelResult {
  inputs: Inputs;
  periods: Period[];
  sourcesUses: SourcesUses;
  metrics: Metrics;
  checks: Check[];
  iterations: number;
  converged: boolean;
}
