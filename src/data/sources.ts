export interface Source {
  id: string;
  name: string;
  publisher: string;
  year: string;
  usedFor: string;
  method: string;
  url: string;
}

export const SOURCES: Source[] = [
  { id: 'lbnl', name: 'U.S. Utility-Scale Solar, 2026 Edition', publisher: 'Lawrence Berkeley National Laboratory', year: '2026 (2025 data)', usedFor: 'Installed cost 1.77 USD/Wac (median; best case 1.69 capacity-weighted mean), O&M ~11 USD/kWac-yr, DC/AC ratio 1.3; best case: 20-yr PPA (75% of PPAs run 20-25 yrs) and 33% CF (sunniest regions). Cross-checks: CAISO PPAs typically 25-35 USD/MWh since 2022; CAISO solar curtailment 3.8% in 2025', method: 'Empirical plant-level data for U.S. ground-mounted PV; medians, some 2025 values preliminary', url: 'https://eta-publications.lbl.gov/sites/default/files/2026-10/utility_scale_solar_2026_edition_slides.pdf' },
  { id: 'atb', name: 'Annual Technology Baseline 2024: Utility-Scale PV', publisher: 'National Renewable Energy Laboratory (now National Laboratory of the Rockies)', year: '2024', usedFor: 'Capacity factor by resource class (31-34% for classes 1-3; best case 33%), 0.7%/yr degradation', method: 'Modeled first-year AC capacity factors by GHI resource class, ILR 1.34', url: 'https://atb.nlr.gov/electricity/2024/utility-scale_pv' },
  { id: 'caiso', name: '2025 Annual Report on Market Issues and Performance', publisher: 'CAISO Department of Market Monitoring', year: '2026 (2025 data)', usedFor: 'Merchant price base ~39 USD/MWh average day-ahead; curtailment trend', method: 'Market monitor\'s annual review of CAISO and WEIM prices and dispatch', url: 'https://www.caiso.com/documents/2025-annual-report-on-market-issues-and-performance.pdf' },
  { id: 'levelten', name: 'Solar PPA prices, Q2 2026 (LevelTen PPA Price Index)', publisher: 'PV Tech, reporting LevelTen Energy', year: '2026', usedFor: 'PPA price 61 USD/MWh (North American market-averaged solar index 61.40 USD/MWh)', method: 'Index of PPA offers on the LevelTen marketplace; CAISO-specific values are subscriber-only', url: 'https://www.pv-tech.org/solar-ppa-prices-buck-trends-increasing-europe-falling-north-america-q2-2026/' },
  { id: 'nrf', name: 'Cost of Capital: 2026 Outlook', publisher: 'Norton Rose Fulbright (projectfinance.law)', year: '2026', usedFor: '20-yr swap 4.10%, loan margins 162.5-187.5 bp, sizing DSCR 1.25-1.30x contracted / 1.75x merchant. Cross-check: merchant revenue limit of 25-30%', method: 'Annual panel of lenders and tax equity investors; market views, not published standards', url: 'https://www.projectfinance.law/publications/2026/january/cost-of-capital-2026-outlook/' },
  { id: 'seia-obbba', name: 'Clean energy provisions of the One Big Beautiful Bill', publisher: 'Solar Energy Industries Association', year: '2025', usedFor: 'ITC (s.48E) eligibility: begin construction by Jul 4, 2026 or in service by Dec 31, 2027', method: 'Industry summary of enacted federal law', url: 'https://seia.org/research-resources/clean-energy-provisions-big-beautiful-bill/' },
  { id: 'irs-notice', name: 'Notice 2025-42: beginning of construction for wind and solar', publisher: 'Internal Revenue Service', year: '2025', usedFor: 'Construction must begin by Jul 4, 2026, shown by physical work, or the plant must be in service by Dec 31, 2027', method: 'Official IRS guidance', url: 'https://www.irs.gov/pub/irs-drop/n-25-42.pdf' },
  { id: 'usc-48e', name: '26 U.S.C. section 48E, Clean electricity investment credit', publisher: 'Cornell Legal Information Institute', year: 'current', usedFor: '30% credit rate with prevailing wage and apprenticeship rules met; 6% base rate otherwise', method: 'Statute text', url: 'https://www.law.cornell.edu/uscode/text/26/48E' },
  { id: 'kpmg-ca', name: 'California conformity to federal tax law (SB 711)', publisher: 'KPMG', year: '2025', usedFor: 'California does not follow federal bonus depreciation; the model applies federal depreciation to state tax as a simplification', method: 'Tax firm summary of enacted state law', url: 'https://kpmg.com/kpmg-us/content/dam/kpmg/taxnewsflash/pdf/2025/10/25310.pdf' },
  { id: 'seia-macrs', name: 'Depreciation of Solar Energy Property in MACRS', publisher: 'Solar Energy Industries Association', year: '2025', usedFor: '5-year MACRS recovery; 100% bonus depreciation restored for property acquired after Jan 19, 2025 (on in best cases)', method: 'Industry summary of federal tax rules', url: 'https://seia.org/depreciation-solar-energy-property-macrs/' },
  { id: 'rtc73', name: 'California Revenue and Taxation Code section 73', publisher: 'State of California', year: 'current', usedFor: 'Solar property-tax exclusion applies only to systems qualifying before Jan 1, 2027 (pre-2027 scenarios)', method: 'Statute text', url: 'https://california.public.law/codes/ca_rev_and_tax_code_section_73' },
  { id: 'sb710', name: 'California ends long-standing tax break for solar power installs', publisher: 'Bloomberg Tax', year: '2025', usedFor: 'SB 710 (signed Oct 3, 2025) confirmed the Jan 1, 2027 sunset', method: 'News report', url: 'https://news.bloombergtax.com/daily-tax-report-state/california-ends-long-standing-tax-break-for-solar-power-installs' },
];

export const STATUTORY = [
  { item: 'Federal corporate income tax', value: '21%', ref: 'Internal Revenue Code section 11' },
  { item: 'California corporate franchise tax', value: '8.84%', ref: 'California Franchise Tax Board' },
  { item: '5-year MACRS half-year schedule', value: '20 / 32 / 19.2 / 11.52 / 11.52 / 5.76%', ref: 'IRS Publication 946, Table A-1' },
];
