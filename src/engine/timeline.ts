import type { Inputs } from './types';

export interface Timeline {
  constructionLength: number; // build quarters + delay quarters
  operatingQuarters: number;
  total: number;
  calYear: (p: number) => number;
  calQuarter: (p: number) => number; // 1..4
  opYear: (k: number) => number; // 1-based year from COD
}

/** Financial close at the start of Q1 of fcYear. COD follows construction (+ any delay). */
export function buildTimeline(i: Inputs): Timeline {
  const constructionLength = i.project.constructionQuarters + i.project.delayQuarters;
  const operatingQuarters = i.project.operatingYears * 4;
  return {
    constructionLength,
    operatingQuarters,
    total: constructionLength + operatingQuarters,
    calYear: (p) => i.project.fcYear + Math.floor(p / 4),
    calQuarter: (p) => (p % 4) + 1,
    opYear: (k) => Math.floor(k / 4) + 1,
  };
}
