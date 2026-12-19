import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_INPUTS, runModel, SCENARIOS, applyOverride, type Inputs, type ModelResult } from '../engine';

export type Role = 'developer' | 'investor' | 'lender' | 'assetManager';
export type PageId = 'overview' | 'perspective' | 'executive' | 'assumptions' | 'methodology' | 'analysis' | 'recommendation' | 'sources';
export type AnalysisTab = 'technical' | 'revenue' | 'financials' | 'debt' | 'returns' | 'risk';

interface Store {
  inputs: Inputs; // the user's assumptions
  setInputs: (f: (i: Inputs) => void) => void;
  reset: () => void;
  scenarioId: string;
  setScenarioId: (id: string) => void;
  scenarioInputs: Inputs; // inputs with the selected scenario applied
  result: ModelResult; // model for the selected scenario
  role: Role;
  setRole: (r: Role) => void;
  page: PageId;
  tab: AnalysisTab;
  go: (p: PageId, tab?: AnalysisTab) => void;
  edited: boolean;
}

const Ctx = createContext<Store | null>(null);
const KEY = 're-dashboard-v1';

function readHash(): { page: PageId; tab: AnalysisTab } {
  const [p, t] = window.location.hash.replace(/^#\/?/, '').split('/');
  const pages: PageId[] = ['overview', 'perspective', 'executive', 'assumptions', 'methodology', 'analysis', 'recommendation', 'sources'];
  if (p === 'instructions') return { page: 'overview', tab: 'technical' }; // old links
  const tabs: AnalysisTab[] = ['technical', 'revenue', 'financials', 'debt', 'returns', 'risk'];
  return { page: pages.includes(p as PageId) ? (p as PageId) : 'overview', tab: tabs.includes(t as AnalysisTab) ? (t as AnalysisTab) : 'technical' };
}

/** Merge saved inputs over defaults so new fields added later still get defaults. */
function merge(base: any, saved: any): any {
  if (typeof base !== 'object' || base === null || Array.isArray(base)) return saved ?? base;
  const out: any = { ...base };
  for (const k of Object.keys(base)) if (saved && k in saved) out[k] = merge(base[k], saved[k]);
  return out;
}

export function ModelProvider({ children }: { children: ReactNode }) {
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || 'null');
    } catch {
      return null;
    }
  })();
  const [inputs, setRaw] = useState<Inputs>(() => merge(DEFAULT_INPUTS, saved?.inputs));
  const [role, setRoleState] = useState<Role>(saved?.role ?? 'investor');
  const [scenarioId, setScenarioId] = useState<string>('base');
  const [{ page, tab }, setNav] = useState(readHash);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify({ inputs, role }));
  }, [inputs, role]);
  useEffect(() => {
    const on = () => setNav(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const scenarioInputs = useMemo(() => {
    const s = SCENARIOS.find((x) => x.id === scenarioId) ?? SCENARIOS[0];
    return applyOverride(inputs, s.apply);
  }, [inputs, scenarioId]);
  const result = useMemo(() => runModel(scenarioInputs), [scenarioInputs]);
  const edited = useMemo(() => JSON.stringify(inputs) !== JSON.stringify(DEFAULT_INPUTS), [inputs]);

  const store: Store = {
    inputs,
    setInputs: (f) =>
      setRaw((prev) => {
        const next = structuredClone(prev);
        f(next);
        return next;
      }),
    reset: () => setRaw(structuredClone(DEFAULT_INPUTS)),
    scenarioId,
    setScenarioId,
    scenarioInputs,
    result,
    role,
    setRole: setRoleState,
    page,
    tab,
    go: (p, t) => {
      window.location.hash = `/${p}${p === 'analysis' ? `/${t ?? tab}` : ''}`;
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    edited,
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside provider');
  return s;
}
