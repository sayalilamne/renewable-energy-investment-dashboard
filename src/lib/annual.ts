import type { Period } from '../engine';

export type Granularity = 'annual' | 'quarterly';

/** Group operating periods by operating year (or keep quarterly) and sum the chosen fields. */
export function aggregate<K extends keyof Period>(periods: Period[], keys: K[], g: Granularity, includeConstruction = false) {
  const rows = periods.filter((p) => includeConstruction || p.phase === 'operation');
  if (g === 'quarterly') {
    return rows.map((p) => ({ label: `${p.calYear} Q${p.calQuarter}`, ...Object.fromEntries(keys.map((k) => [k, p[k] as number])) })) as ({ label: string } & Record<K, number>)[];
  }
  const map = new Map<string, Record<string, number>>();
  for (const p of rows) {
    const label = String(p.calYear);
    const cur = map.get(label) ?? Object.fromEntries(keys.map((k) => [k, 0]));
    for (const k of keys) cur[k as string] += (p[k] as number) ?? 0;
    map.set(label, cur);
  }
  return [...map.entries()].map(([label, v]) => ({ label, ...v })) as ({ label: string } & Record<K, number>)[];
}
