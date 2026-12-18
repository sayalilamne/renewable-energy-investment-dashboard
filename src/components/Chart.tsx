import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';

/** Red-to-blue palette shared with the PPA risk engine (ColorBrewer RdBu plus the coral accent). */
export const C = {
  violet: '#2166ac', // strong blue: contracted revenue, debt, project cash flow
  orange: '#f4a582', // peach: merchant (floating) revenue, land
  plum: '#053061', // navy: equity, interest, valuation
  pink: '#b2182b', // crimson: tax credit, property tax
  sky: '#92c5de', // light blue: secondary series
  good: '#2166ac', // clears the hurdle
  bad: '#d6604d', // misses the hurdle
  ink: '#111111',
  ink2: '#333333',
  ink3: '#6b6b6b',
  grid: '#eeeae5',
  axis: '#8b857d',
  surface: '#ffffff',
};

const fontFamily = "'Inter Variable', Inter, system-ui, sans-serif";

/** Shared chart defaults: recessive hairline grid, no chart junk, Inter text, readable tooltips. */
export function baseOption(o: EChartsOption): EChartsOption {
  return {
    animationDuration: 400,
    animationDurationUpdate: 350,
    textStyle: { fontFamily, color: C.ink2, fontSize: 12 },
    grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#111',
      borderWidth: 0,
      textStyle: { color: '#fff', fontFamily, fontSize: 12 },
      axisPointer: { type: 'line', lineStyle: { color: C.axis } },
      confine: true,
    },
    legend: { top: 0, left: 0, icon: 'circle', itemWidth: 10, itemHeight: 10, textStyle: { color: C.ink2, fontSize: 13 } },
    ...o,
  };
}

export const valueAxis = (fmt?: (v: number) => string, name?: string) => ({
  type: 'value' as const,
  name,
  nameTextStyle: { color: C.ink3, fontSize: 11, align: 'left' as const },
  splitLine: { lineStyle: { color: C.grid } },
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel: { color: C.ink3, formatter: fmt },
});

export const catAxis = (data: (string | number)[], extra: Record<string, unknown> = {}) => ({
  type: 'category' as const,
  data,
  axisLine: { lineStyle: { color: C.axis } },
  axisTick: { show: false },
  axisLabel: { color: C.ink3 },
  ...extra,
});

/** Bars: thin and flat. */
export const barStyle = (color: string) => ({
  itemStyle: { color, borderColor: C.surface, borderWidth: 1 },
  barMaxWidth: 24,
});

export const lineStyle = (color: string) => ({
  type: 'line' as const,
  smooth: false,
  showSymbol: false,
  symbolSize: 8,
  lineStyle: { width: 2, color, cap: 'round' as const, join: 'round' as const },
  itemStyle: { color, borderColor: C.surface, borderWidth: 2 },
});

/** Reference line (target, hurdle): dashed, secondary ink, labelled with its name and number. */
export const refLine = (y: number, label: string) => ({
  silent: true,
  symbol: 'none',
  lineStyle: { type: [6, 4], width: 1.5, color: C.ink3 },
  label: { formatter: label, position: 'insideEndTop' as const, color: C.ink2, fontSize: 11 },
  data: [{ yAxis: y }],
});

export function Chart({ option, className = 'chart', label }: { option: EChartsOption; className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    inst.current = echarts.init(ref.current, undefined, { renderer: 'svg' });
    const ro = new ResizeObserver(() => inst.current?.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      inst.current?.dispose();
    };
  }, []);
  useEffect(() => {
    inst.current?.setOption(baseOption(option), { notMerge: true });
  }, [option]);
  return <div ref={ref} className={className} role="img" aria-label={label} />;
}
