import type { Role } from '../state/store';

export interface RoleDef {
  id: Role;
  title: string;
  icon: 'HardHat' | 'TrendingUp' | 'Landmark' | 'Gauge';
  question: string;
  focus: string[];
  /** KPI keys shown first on the Executive Summary, in order. */
  kpis: string[];
}

export const ROLES: RoleDef[] = [
  { id: 'developer', title: 'Developer', icon: 'HardHat', question: 'Is this project feasible to build, and at what price does it pencil?', focus: ['Feasibility', 'CAPEX', 'Generation', 'Revenue', 'Project returns'], kpis: ['capex', 'gen', 'revenue', 'projectIrr', 'breakeven', 'equityIrr', 'npv', 'minDscr', 'moic'] },
  { id: 'investor', title: 'Investor', icon: 'TrendingUp', question: 'Does the equity clear our hurdle, and how bad is the downside?', focus: ['Equity IRR', 'Project IRR', 'NPV', 'Payback', 'Downside'], kpis: ['equityIrr', 'npv', 'moic', 'payback', 'projectIrr', 'breakeven', 'capex', 'revenue', 'minDscr'] },
  { id: 'lender', title: 'Lender', icon: 'Landmark', question: 'How much debt can the cash flow carry, and is it covered under stress?', focus: ['Debt capacity', 'CFADS', 'DSCR', 'LLCR / PLCR', 'Covenants'], kpis: ['debt', 'minDscr', 'llcr', 'plcr', 'gearing', 'revenue', 'capex', 'equityIrr', 'projectIrr'] },
  { id: 'assetManager', title: 'Asset manager', icon: 'Gauge', question: 'Is the operating plant producing and earning what the model expects?', focus: ['Generation', 'OPEX', 'Revenue', 'Cash flow', 'Reserves'], kpis: ['gen', 'revenue', 'opex', 'ebitda', 'minDscr', 'equityIrr', 'npv', 'capex', 'projectIrr'] },
];
