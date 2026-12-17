export type Kind = 'pct' | 'num' | 'toggle' | 'select';
export interface Field {
  path: string;
  label: string;
  unit: string;
  kind: Kind;
  min?: number;
  max?: number;
  step?: number;
  tag: 'S' | 'I';
  note: string;
  options?: { value: string; label: string }[];
  toggleOn?: unknown; // value written when the toggle is on
  toggleOff?: unknown;
  advanced?: boolean;
}
export interface Group {
  id: string;
  title: string;
  icon: string;
  fields: Field[];
}

export const GROUPS: Group[] = [
  {
    id: 'project', title: 'Project & technical', icon: 'Sun',
    fields: [
      { path: 'project.mwac', label: 'Capacity', unit: 'MWac', kind: 'num', min: 20, max: 400, step: 5, tag: 'I', note: 'Case-study size' },
      { path: 'technical.capacityFactorP50', label: 'Capacity factor (P50), before losses', unit: '%', kind: 'pct', min: 20, max: 36, step: 0.5, tag: 'S', note: 'NREL ATB 2024: 31-34% for 1-axis tracking in resource classes 1-3. Availability and curtailment are deducted separately' },
      { path: 'technical.degradation', label: 'Annual degradation', unit: '%/yr', kind: 'pct', min: 0.2, max: 2, step: 0.1, tag: 'S', note: 'NREL ATB 2024 baseline 0.7%/yr; LBNL 2026 observed ~1.5%/yr for plants of 25 MWac or more' },
      { path: 'technical.curtailment', label: 'Curtailment', unit: '%', kind: 'pct', min: 0, max: 10, step: 0.5, tag: 'I', note: 'LBNL 2026: CAISO solar averaged 3.8% in 2025, so 2% assumes a less congested site' },
      { path: 'technical.availabilityLoss', label: 'Availability loss', unit: '%', kind: 'pct', min: 0, max: 5, step: 0.25, tag: 'I', note: 'Downtime for faults and maintenance', advanced: true },
      { path: 'technical.sigma', label: 'Energy uncertainty (1-yr sigma)', unit: '%', kind: 'pct', min: 2, max: 12, step: 0.5, tag: 'I', note: 'Total uncertainty of a single year: weather plus resource, model and measurement error. Assumes a normal distribution', advanced: true },
      { path: 'technical.interannualSigma', label: 'Of which year-to-year weather', unit: '%', kind: 'pct', min: 0, max: 6, step: 0.5, tag: 'I', note: 'Averages out over the project life; the rest does not. Drives the gap between one-year and 30-year P90', advanced: true },
      { path: 'project.delayQuarters', label: 'Construction delay', unit: 'quarters', kind: 'num', min: 0, max: 4, step: 1, tag: 'I', note: 'Moves COD and adds interest during construction' },
    ],
  },
  {
    id: 'capex', title: 'CAPEX & OPEX', icon: 'HardHat',
    fields: [
      { path: 'capex.costPerWac', label: 'Installed cost', unit: 'USD/Wac', kind: 'num', min: 1.0, max: 2.5, step: 0.01, tag: 'S', note: 'LBNL 2026: 2025 median 1.77 USD/Wac' },
      { path: 'capex.devSoftPct', label: 'Development & soft costs', unit: '% of hard', kind: 'pct', min: 0, max: 15, step: 0.5, tag: 'I', note: 'Permitting, interconnection studies, legal', advanced: true },
      { path: 'opex.omPerKwYr', label: 'O&M', unit: 'USD/kWac-yr', kind: 'num', min: 5, max: 30, step: 0.5, tag: 'S', note: 'LBNL 2026: 2025 median ~11 USD/kWac-yr' },
      { path: 'opex.propertyTaxRate', label: 'Property tax rate', unit: '% of assessed', kind: 'pct', min: 0, max: 2, step: 0.05, tag: 'S', note: 'CA solar exclusion (R&TC s.73) ends Jan 1, 2027; set to 0 to see the old regime' },
      { path: 'opex.landLeasePerAcreYr', label: 'Land lease', unit: 'USD/acre-yr', kind: 'num', min: 0, max: 3000, step: 50, tag: 'I', note: '600 acres for 100 MWac', advanced: true },
      { path: 'opex.inflation', label: 'Cost inflation', unit: '%/yr', kind: 'pct', min: 0, max: 5, step: 0.25, tag: 'I', note: 'Applied to O&M, land, insurance and asset management' },
    ],
  },
  {
    id: 'revenue', title: 'Revenue', icon: 'Zap',
    fields: [
      { path: 'revenue.ppaPrice', label: 'PPA price', unit: 'USD/MWh', kind: 'num', min: 30, max: 110, step: 0.5, tag: 'S', note: 'LevelTen North American solar index, Q2 2026: 61.40 USD/MWh. LBNL 2026: CAISO PPAs since 2022 typically 25-35 USD/MWh (levelized, real 2025 USD), so this may be generous for California' },
      { path: 'revenue.ppaTermYears', label: 'PPA term', unit: 'years', kind: 'num', min: 5, max: 25, step: 1, tag: 'I', note: 'After the term, output is sold at merchant prices. Lenders on the Norton Rose Fulbright 2026 panel would cap merchant revenue at 25-30%' },
      { path: 'revenue.ppaEscalator', label: 'PPA escalator', unit: '%/yr', kind: 'pct', min: 0, max: 3, step: 0.25, tag: 'I', note: 'Most utility-scale solar PPAs are flat' },
      { path: 'revenue.contractedShare', label: 'Contracted share of output', unit: '%', kind: 'pct', min: 0, max: 100, step: 5, tag: 'I', note: 'The rest is sold merchant from day one (hybrid structure)' },
      { path: 'revenue.merchantPriceBase', label: 'Merchant price (2025)', unit: 'USD/MWh', kind: 'num', min: 15, max: 80, step: 1, tag: 'S', note: 'CAISO DMM: ~39 USD/MWh average day-ahead, 2025' },
      { path: 'revenue.captureFactor', label: 'Solar capture factor', unit: '% of average', kind: 'pct', min: 40, max: 100, step: 1, tag: 'I', note: 'Midday prices are lower because solar floods the grid' },
      { path: 'revenue.merchantEscalator', label: 'Merchant escalator', unit: '%/yr', kind: 'pct', min: 0, max: 4, step: 0.25, tag: 'I', note: 'Nominal growth of wholesale prices', advanced: true },
    ],
  },
  {
    id: 'financing', title: 'Financing', icon: 'Landmark',
    fields: [
      { path: 'financing.allEquity', label: 'All-equity (no debt)', unit: '', kind: 'toggle', tag: 'I', note: 'Turn off debt to see the unlevered equity case', toggleOn: true, toggleOff: false },
      { path: 'financing.baseRate', label: 'Base rate (20-yr swap)', unit: '%', kind: 'pct', min: 2, max: 7, step: 0.05, tag: 'S', note: 'Norton Rose Fulbright 2026 outlook: 4.10% at year-end 2025' },
      { path: 'financing.margin', label: 'Loan margin', unit: '%', kind: 'pct', min: 1, max: 3.5, step: 0.05, tag: 'S', note: 'Norton Rose Fulbright: 162.5-187.5 bp' },
      { path: 'financing.tenorYears', label: 'Debt tenor', unit: 'years', kind: 'num', min: 10, max: 25, step: 1, tag: 'I', note: 'Repayment period from COD' },
      { path: 'financing.dscrContracted', label: 'Target DSCR, contracted', unit: 'x', kind: 'num', min: 1.1, max: 1.6, step: 0.01, tag: 'S', note: 'Norton Rose Fulbright: 1.25-1.30x at P50' },
      { path: 'financing.dscrMerchant', label: 'Target DSCR, merchant', unit: 'x', kind: 'num', min: 1.3, max: 2.2, step: 0.05, tag: 'S', note: 'Norton Rose Fulbright: 1.75x', advanced: true },
      { path: 'financing.gearingCap', label: 'Gearing cap', unit: '% of uses', kind: 'pct', min: 40, max: 90, step: 5, tag: 'I', note: 'Upper limit on debt regardless of cash flow', advanced: true },
    ],
  },
  {
    id: 'tax', title: 'Tax, incentives & valuation', icon: 'Receipt',
    fields: [
      { path: 'tax.creditMode', label: 'Investment Tax Credit (s.48E)', unit: '', kind: 'toggle', tag: 'S', note: 'OBBBA: begin construction by Jul 4, 2026 or in service by Dec 31, 2027. COD is Q1 2028, so this assumes physical work began in time. A start in 2026 must also meet the 40% foreign-content test (IRS Notice 2026-15)', toggleOn: 'ITC', toggleOff: 'NONE' },
      { path: 'tax.itcTransferPrice', label: 'Credit transfer price', unit: 'USD per USD', kind: 'num', min: 0.8, max: 1, step: 0.01, tag: 'I', note: 'Cash received per dollar of credit sold' },
      { path: 'tax.bonusDepreciation', label: '100% bonus depreciation', unit: '', kind: 'toggle', tag: 'S', note: 'Federal rule, restored for property acquired after Jan 19, 2025. California does not follow it (KPMG 2025); the model applies it to state tax too', toggleOn: true, toggleOff: false },
      { path: 'tax.lossUse', label: 'Sponsor uses tax losses now', unit: '', kind: 'toggle', tag: 'I', note: 'Off = stand-alone project carries losses forward, sheltering up to 80% of later income (IRC s.172)', toggleOn: 'sponsor', toggleOff: 'standalone', advanced: true },
      { path: 'tax.stateRate', label: 'California tax rate', unit: '%', kind: 'pct', min: 0, max: 12, step: 0.01, tag: 'S', note: 'Franchise Tax Board: 8.84%', advanced: true },
      { path: 'valuation.equityHurdle', label: 'Equity hurdle (after tax)', unit: '%', kind: 'pct', min: 5, max: 15, step: 0.25, tag: 'I', note: 'The win/loss line on the Executive Summary' },
      { path: 'valuation.projectDiscountRate', label: 'Project discount rate (WACC)', unit: '%', kind: 'pct', min: 4, max: 12, step: 0.25, tag: 'I', note: 'Used for project NPV and LCOE', advanced: true },
    ],
  },
];

export function getPath(obj: any, path: string): any {
  return path.split('.').reduce((o, k) => o?.[k], obj);
}
export function setPath(obj: any, path: string, v: any) {
  const ks = path.split('.');
  const last = ks.pop()!;
  ks.reduce((o, k) => o[k], obj)[last] = v;
}
