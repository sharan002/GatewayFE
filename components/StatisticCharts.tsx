import React from 'react';

const PALETTE = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#6366f1',
];

const fmtNum = (n: number) => new Intl.NumberFormat('en-IN').format(Math.round(n || 0));
const fmtInrCompact = (n: number) => {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${Math.round(n || 0)}`;
};

const EmptyState: React.FC<{ message?: string }> = ({ message = 'No data available for this range.' }) => (
  <div className="h-48 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 italic">
    {message}
  </div>
);

// 1. Bar / Column Chart
export const BarChartViz: React.FC<{
  items: { label: string; value: number; subValue?: string; color?: string }[];
  unit?: string;
}> = ({ items, unit = '' }) => {
  if (!items.length) return <EmptyState />;
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const w = (item.value / max) * 100;
        const color = item.color || PALETTE[idx % PALETTE.length];
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">{item.label}</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                {fmtNum(item.value)}
                {unit}
                {item.subValue && <span className="text-slate-400 font-medium ml-1.5">({item.subValue})</span>}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${Math.max(item.value > 0 ? 2 : 0, w)}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// 2. Grouped / Stacked Bar Chart
export const GroupedStackedBarViz: React.FC<{
  rows: { label: string; segments: { name: string; value: number; color: string }[] }[];
  stacked?: boolean;
}> = ({ rows, stacked = true }) => {
  if (!rows.length) return <EmptyState />;
  const seriesNames = rows[0]?.segments || [];
  const maxTotal = Math.max(
    1,
    ...rows.map((r) =>
      stacked
        ? r.segments.reduce((s, seg) => s + seg.value, 0)
        : Math.max(...r.segments.map((seg) => seg.value), 0)
    )
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        {seriesNames.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <div className="space-y-2.5">
        {rows.map((row) => {
          const rowTotal = row.segments.reduce((s, seg) => s + seg.value, 0);
          return (
            <div key={row.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">{row.label}</span>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                  {stacked ? fmtNum(rowTotal) : row.segments.map((s) => `${s.name}: ${s.value}`).join(' • ')}
                </span>
              </div>
              {stacked ? (
                <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                  {row.segments.map((seg) => {
                    const pctW = (seg.value / maxTotal) * 100;
                    if (pctW <= 0) return null;
                    return (
                      <div
                        key={seg.name}
                        style={{ width: `${pctW}%`, backgroundColor: seg.color }}
                        title={`${row.label} — ${seg.name}: ${seg.value}`}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-1">
                  {row.segments.map((seg) => (
                    <div key={seg.name} className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${(seg.value / maxTotal) * 100}%`, backgroundColor: seg.color }}
                        title={`${seg.name}: ${seg.value}`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// 3. Bullet Chart (Actual vs Target with qualitative bands)
export const BulletChartViz: React.FC<{
  rows: { label: string; actual: number; target: number; isCurrency?: boolean }[];
}> = ({ rows }) => {
  if (!rows.length) return <EmptyState />;
  const fmt = (v: number, isCurr?: boolean) => (isCurr ? fmtInrCompact(v) : `${v.toFixed(1)}%`);
  return (
    <div className="space-y-3.5">
      {rows.map((r) => {
        const scaleMax = Math.max(1, r.target * 1.15, r.actual * 1.1);
        const actualPct = Math.min(100, (r.actual / scaleMax) * 100);
        const targetPct = Math.min(100, (r.target / scaleMax) * 100);
        const band50 = Math.min(100, ((r.target * 0.5) / scaleMax) * 100);
        const band80 = Math.min(100, ((r.target * 0.8) / scaleMax) * 100);
        const hit = r.target > 0 && r.actual >= r.target;
        return (
          <div key={r.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">{r.label}</span>
              <span className="tabular-nums text-[11px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                {fmt(r.actual, r.isCurrency)}{' '}
                <span className="text-slate-400 font-medium">/ {r.target > 0 ? fmt(r.target, r.isCurrency) : 'No Target'}</span>
              </span>
            </div>
            <div className="relative h-5 rounded-md bg-slate-100 dark:bg-slate-800 overflow-hidden">
              {/* Qualitative bands */}
              <div className="absolute inset-y-0 left-0 bg-slate-200/80 dark:bg-slate-700/70" style={{ width: `${band80}%` }} />
              <div className="absolute inset-y-0 left-0 bg-slate-300/70 dark:bg-slate-600/70" style={{ width: `${band50}%` }} />
              {/* Actual bar */}
              <div
                className={`absolute top-1.5 bottom-1.5 left-0 rounded-r-sm ${hit ? 'bg-emerald-500' : 'bg-indigo-600'}`}
                style={{ width: `${actualPct}%` }}
              />
              {/* Target marker */}
              {r.target > 0 && (
                <div
                  className="absolute top-0.5 bottom-0.5 w-0.5 bg-rose-600 dark:bg-rose-400"
                  style={{ left: `${targetPct}%` }}
                  title={`Target: ${fmt(r.target, r.isCurrency)}`}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// 4. Line / Area Chart (with hover tooltip)
export const LineAreaChartViz: React.FC<{
  labels: string[];
  series: { name: string; values: number[]; color: string }[];
  area?: boolean;
  isCurrency?: boolean;
}> = ({ labels, series, area = false, isCurrency = false }) => {
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);
  if (!labels.length || !series.length) return <EmptyState />;
  const svgW = 540;
  const svgH = 210;
  const ml = isCurrency ? 54 : 36;
  const mr = 14;
  const mt = 14;
  const mb = 32;
  const cw = svgW - ml - mr;
  const ch = svgH - mt - mb;
  const maxVal = Math.max(1, ...series.flatMap((s) => s.values));
  const stepX = labels.length > 1 ? cw / (labels.length - 1) : cw / 2;
  const getX = (i: number) => (labels.length === 1 ? cw / 2 : i * stepX);
  const getY = (v: number) => ch - (v / maxVal) * ch;
  const xStep = Math.max(1, Math.ceil(labels.length / 6));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap gap-3">
          {series.map((s) => (
            <span key={s.name} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
        {hoverIdx !== null && labels[hoverIdx] && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px]">
            <span className="font-bold text-slate-800 dark:text-white">{labels[hoverIdx]}</span>
            {series.map((s) => (
              <span key={s.name} style={{ color: s.color }} className="font-bold tabular-nums">
                {s.name}: {isCurrency ? fmtInrCompact(s.values[hoverIdx] || 0) : fmtNum(s.values[hoverIdx] || 0)}
              </span>
            ))}
          </div>
        )}
      </div>
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto select-none" onMouseLeave={() => setHoverIdx(null)}>
        <g transform={`translate(${ml},${mt})`}>
          {[0, 0.5, 1].map((t, idx) => {
            const y = ch - t * ch;
            const val = maxVal * t;
            return (
              <g key={idx}>
                <line x1={0} y1={y} x2={cw} y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
                <text x={-6} y={y + 3} textAnchor="end" fontSize={9} fill="currentColor" className="text-slate-400">
                  {isCurrency ? fmtInrCompact(val) : Math.round(val)}
                </text>
              </g>
            );
          })}
          {series.map((s) => {
            const pts = s.values.map((v, i) => `${getX(i)},${getY(v)}`).join(' ');
            return (
              <g key={s.name}>
                {area && labels.length > 1 && (
                  <polygon
                    points={`0,${ch} ${pts} ${getX(labels.length - 1)},${ch}`}
                    fill={s.color}
                    fillOpacity={0.14}
                  />
                )}
                {labels.length > 1 ? (
                  <polyline points={pts} fill="none" stroke={s.color} strokeWidth={2.2} strokeLinejoin="round" />
                ) : (
                  <circle cx={getX(0)} cy={getY(s.values[0] || 0)} r={4} fill={s.color} />
                )}
              </g>
            );
          })}
          {hoverIdx !== null && labels[hoverIdx] && (
            <g>
              <line x1={getX(hoverIdx)} y1={0} x2={getX(hoverIdx)} y2={ch} stroke="#94a3b8" strokeDasharray="3 3" strokeWidth={1} />
              {series.map((s) => (
                <circle key={s.name} cx={getX(hoverIdx)} cy={getY(s.values[hoverIdx] || 0)} r={3.5} fill={s.color} stroke="#fff" strokeWidth={1.2} />
              ))}
            </g>
          )}
          {labels.map((lbl, i) =>
            i % xStep === 0 || i === labels.length - 1 ? (
              <text key={lbl + i} x={getX(i)} y={ch + 16} textAnchor="middle" fontSize={9} fill="currentColor" className="text-slate-400">
                {lbl.length > 7 ? lbl.slice(5) : lbl}
              </text>
            ) : null
          )}
          {labels.map((lbl, i) => {
            const colW = labels.length > 1 ? cw / labels.length : cw;
            const colX = labels.length > 1 ? Math.max(0, getX(i) - colW / 2) : 0;
            return (
              <rect
                key={`hit-${lbl}-${i}`}
                x={colX}
                y={0}
                width={colW}
                height={ch}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(i)}
              />
            );
          })}
        </g>
      </svg>
    </div>
  );
};

// 5. Sparkline Grid
export const SparklineGridViz: React.FC<{
  items: { title: string; total: number; sub: string; series: number[] }[];
}> = ({ items }) => {
  if (!items.length) return <EmptyState />;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      {items.map((item, idx) => {
        const max = Math.max(1, ...item.series);
        const w = 120;
        const h = 34;
        const step = item.series.length > 1 ? w / (item.series.length - 1) : w;
        const pts = item.series.map((v, i) => `${i * step},${h - (v / max) * (h - 4) - 2}`).join(' ');
        const color = PALETTE[idx % PALETTE.length];
        return (
          <div key={item.title} className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{item.title}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {fmtNum(item.total)} leads • {item.sub}
              </p>
            </div>
            <svg width={w} height={h} className="shrink-0">
              {item.series.length > 1 && (
                <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              )}
            </svg>
          </div>
        );
      })}
    </div>
  );
};

// 6. Pie / Donut Chart
export const DonutChartViz: React.FC<{
  slices: { label: string; value: number; color: string }[];
  centerLabel?: string;
}> = ({ slices, centerLabel = 'Total' }) => {
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (!total) return <EmptyState />;
  let off = 0;
  const stops = slices
    .filter((s) => s.value > 0)
    .map((s) => {
      const start = off;
      off += (s.value / total) * 100;
      return `${s.color} ${start}% ${off}%`;
    });
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-4 items-center">
      <div className="flex justify-center">
        <div className="relative w-32 h-32 rounded-full" style={{ background: `conic-gradient(${stops.join(', ')})` }}>
          <div className="absolute inset-[24%] rounded-full bg-white dark:bg-slate-900 flex flex-col items-center justify-center shadow-inner">
            <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">{fmtNum(total)}</span>
            <span className="text-[10px] text-slate-400">{centerLabel}</span>
          </div>
        </div>
      </div>
      <div className="space-y-2">
        {slices.map((s) => (
          <div key={s.label} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
              {fmtNum(s.value)} ({((s.value / total) * 100).toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// 7. Treemap Chart
export const TreemapViz: React.FC<{
  items: { label: string; value: number; sub?: string }[];
  isCurrency?: boolean;
}> = ({ items, isCurrency = false }) => {
  const filtered = items.filter((i) => i.value > 0).slice(0, 8);
  if (!filtered.length) return <EmptyState />;
  const total = filtered.reduce((s, i) => s + i.value, 0);
  return (
    <div className="flex flex-wrap gap-1.5 min-h-[190px]">
      {filtered.map((item, idx) => {
        const share = (item.value / total) * 100;
        return (
          <div
            key={item.label}
            style={{
              flexGrow: Math.max(10, Math.round(share * 10)),
              flexBasis: share > 25 ? '45%' : share > 12 ? '28%' : '20%',
              backgroundColor: PALETTE[idx % PALETTE.length],
            }}
            className="rounded-xl p-2.5 text-white flex flex-col justify-between min-h-[68px] shadow-2xs"
          >
            <span className="text-[11px] font-bold leading-tight line-clamp-2">{item.label}</span>
            <span className="text-xs font-extrabold tabular-nums mt-1">
              {isCurrency ? fmtInrCompact(item.value) : fmtNum(item.value)} ({share.toFixed(0)}%)
            </span>
          </div>
        );
      })}
    </div>
  );
};

// 8. Waterfall Chart
export const WaterfallChartViz: React.FC<{
  steps: { label: string; value: number; type: 'start' | 'minus' | 'plus' | 'total' }[];
  isCurrency?: boolean;
}> = ({ steps, isCurrency = false }) => {
  if (!steps.length) return <EmptyState />;
  let running = 0;
  const computed = steps.map((s) => {
    if (s.type === 'start') {
      running = s.value;
      return { ...s, y0: 0, y1: s.value, color: '#3b82f6' };
    }
    if (s.type === 'total') {
      return { ...s, y0: 0, y1: running, color: '#10b981' };
    }
    if (s.type === 'minus') {
      const next = Math.max(0, running - s.value);
      const out = { ...s, y0: next, y1: running, color: '#ef4444' };
      running = next;
      return out;
    }
    const prev = running;
    running += s.value;
    return { ...s, y0: prev, y1: running, color: '#10b981' };
  });

  const maxVal = Math.max(1, ...computed.map((c) => Math.max(c.y0, c.y1)));
  const svgW = 500;
  const svgH = 200;
  const mt = 18;
  const mb = 36;
  const ch = svgH - mt - mb;
  const colW = svgW / computed.length;

  return (
    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto">
      {computed.map((c, idx) => {
        const top = mt + ch - (c.y1 / maxVal) * ch;
        const bottom = mt + ch - (c.y0 / maxVal) * ch;
        const barH = Math.max(4, bottom - top);
        const bx = idx * colW + colW * 0.18;
        const bw = colW * 0.64;
        const displayVal = c.type === 'total' ? c.y1 : c.value;
        return (
          <g key={c.label}>
            <rect x={bx} y={top} width={bw} height={barH} rx={4} fill={c.color} fillOpacity={0.9} />
            <text x={bx + bw / 2} y={top - 4} textAnchor="middle" fontSize={9.5} fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-200">
              {c.type === 'minus' ? '-' : ''}
              {isCurrency ? fmtInrCompact(displayVal) : fmtNum(displayVal)}
            </text>
            <text x={bx + bw / 2} y={svgH - 12} textAnchor="middle" fontSize={9} fill="currentColor" className="text-slate-500 dark:text-slate-400">
              {c.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// 9. Histogram
export const HistogramViz: React.FC<{
  buckets: { label: string; count: number }[];
  color?: string;
}> = ({ buckets, color = '#6366f1' }) => {
  const total = buckets.reduce((s, b) => s + b.count, 0);
  if (!total) return <EmptyState />;
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <div className="grid gap-2 items-end h-44 pt-4" style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}>
      {buckets.map((b) => {
        const hPct = (b.count / max) * 100;
        return (
          <div key={b.label} className="flex flex-col items-center gap-1 h-full justify-end">
            <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">{b.count}</span>
            <div className="w-full flex-1 flex items-end bg-slate-50 dark:bg-slate-800/50 rounded-md p-1">
              <div
                className="w-full rounded-t-sm transition-all"
                style={{ height: `${Math.max(b.count > 0 ? 4 : 0, hPct)}%`, backgroundColor: color }}
              />
            </div>
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 text-center truncate w-full">
              {b.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};

// 10. Box Plot
export const BoxPlotViz: React.FC<{
  items: { label: string; min: number; q1: number; median: number; q3: number; max: number; count: number }[];
  isCurrency?: boolean;
}> = ({ items, isCurrency = true }) => {
  if (!items.length) return <EmptyState />;
  const globalMax = Math.max(1, ...items.map((i) => i.max));
  const fmt = (v: number) => (isCurrency ? fmtInrCompact(v) : fmtNum(v));
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const p = (v: number) => Math.min(100, (v / globalMax) * 100);
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                {item.label} <span className="text-slate-400">({item.count})</span>
              </span>
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                Med: {fmt(item.median)} • Q1–Q3: {fmt(item.q1)}–{fmt(item.q3)}
              </span>
            </div>
            <div className="relative h-6 flex items-center">
              {/* Whisker line */}
              <div
                className="absolute h-0.5 bg-slate-400 dark:bg-slate-500"
                style={{ left: `${p(item.min)}%`, width: `${Math.max(1, p(item.max) - p(item.min))}%` }}
              />
              {/* Min & Max ticks */}
              <div className="absolute w-0.5 h-3 bg-slate-500" style={{ left: `${p(item.min)}%` }} />
              <div className="absolute w-0.5 h-3 bg-slate-500" style={{ left: `${p(item.max)}%` }} />
              {/* IQR Box */}
              <div
                className="absolute h-4 rounded-sm bg-indigo-500/80 border border-indigo-700 dark:border-indigo-300"
                style={{ left: `${p(item.q1)}%`, width: `${Math.max(2, p(item.q3) - p(item.q1))}%` }}
              />
              {/* Median line */}
              <div className="absolute w-0.5 h-5 bg-amber-400" style={{ left: `${p(item.median)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// 11. Violin Plot (mirrored density across 0..100 bins)
export const ViolinPlotViz: React.FC<{
  items: { stage: string; count: number; avg: number; bins: number[] }[];
}> = ({ items }) => {
  const nonEmpty = items.filter((i) => i.count > 0);
  if (!nonEmpty.length) return <EmptyState />;
  const svgW = 480;
  const svgH = 200;
  const ml = 36;
  const mt = 14;
  const mb = 32;
  const ch = svgH - mt - mb;
  const colW = (svgW - ml) / nonEmpty.length;

  return (
    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto">
      {[0, 50, 100].map((v) => {
        const y = mt + ch - (v / 100) * ch;
        return (
          <g key={v}>
            <line x1={ml} y1={y} x2={svgW} y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
            <text x={ml - 6} y={y + 3} textAnchor="end" fontSize={9} fill="currentColor" className="text-slate-400">{v}</text>
          </g>
        );
      })}
      {nonEmpty.map((item, idx) => {
        const cx = ml + idx * colW + colW / 2;
        const maxBin = Math.max(1, ...item.bins);
        const halfMaxW = Math.min(34, colW * 0.38);
        const rightPts = item.bins.map((b, bi) => {
          const y = mt + ch - ((bi + 0.5) / 10) * ch;
          const dx = (b / maxBin) * halfMaxW;
          return `${cx + dx},${y}`;
        });
        const leftPts = [...item.bins]
          .map((b, bi) => {
            const y = mt + ch - ((bi + 0.5) / 10) * ch;
            const dx = (b / maxBin) * halfMaxW;
            return `${cx - dx},${y}`;
          })
          .reverse();
        const avgY = mt + ch - (item.avg / 100) * ch;
        const color = PALETTE[idx % PALETTE.length];
        return (
          <g key={item.stage}>
            <polygon points={[...rightPts, ...leftPts].join(' ')} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={1.5} />
            <circle cx={cx} cy={avgY} r={3.5} fill={color} stroke="#fff" strokeWidth={1.2} />
            <text x={cx} y={svgH - 12} textAnchor="middle" fontSize={9.5} fontWeight="bold" fill="currentColor" className="text-slate-600 dark:text-slate-300">
              {item.stage} ({item.avg})
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// 12. Scatter & Bubble Plot
export const ScatterBubbleViz: React.FC<{
  points: { label: string; x: number; y: number; size?: number }[];
  xLabel: string;
  yLabel: string;
}> = ({ points, xLabel, yLabel }) => {
  if (!points.length) return <EmptyState />;
  const svgW = 500;
  const svgH = 215;
  const ml = 46;
  const mr = 20;
  const mt = 16;
  const mb = 36;
  const cw = svgW - ml - mr;
  const ch = svgH - mt - mb;
  const maxX = Math.max(1, ...points.map((p) => p.x));
  const maxY = Math.max(1, ...points.map((p) => p.y));
  const maxS = Math.max(1, ...points.map((p) => p.size || 1));

  return (
    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto">
      <g transform={`translate(${ml},${mt})`}>
        {[0, 0.5, 1].map((t, i) => (
          <g key={i}>
            <line x1={0} y1={ch - t * ch} x2={cw} y2={ch - t * ch} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
            <text x={-6} y={ch - t * ch + 3} textAnchor="end" fontSize={9} fill="currentColor" className="text-slate-400">
              {(maxY * t).toFixed(0)}%
            </text>
          </g>
        ))}
        {points.map((p, idx) => {
          const cx = (p.x / maxX) * (cw - 16) + 8;
          const cy = ch - (p.y / maxY) * (ch - 12) - 4;
          const r = p.size !== undefined ? Math.max(5, Math.min(20, Math.sqrt(p.size / maxS) * 18)) : 6;
          const color = PALETTE[idx % PALETTE.length];
          return (
            <g key={p.label}>
              <circle cx={cx} cy={cy} r={r} fill={color} fillOpacity={0.7} stroke={color} strokeWidth={1.5}>
                <title>{`${p.label} — ${xLabel}: ${p.x.toFixed(1)}, ${yLabel}: ${p.y.toFixed(1)}%`}</title>
              </circle>
              <text x={cx} y={cy - r - 3} textAnchor="middle" fontSize={8.5} fontWeight="bold" fill="currentColor" className="text-slate-600 dark:text-slate-300">
                {p.label.slice(0, 12)}
              </text>
            </g>
          );
        })}
        <text x={cw / 2} y={ch + 24} textAnchor="middle" fontSize={9.5} fontWeight="bold" fill="currentColor" className="text-slate-400">
          {xLabel} →
        </text>
      </g>
    </svg>
  );
};

// 13. Heatmap
export const HeatmapViz: React.FC<{
  rowLabels: string[];
  colLabels: string[];
  matrix: number[][];
}> = ({ rowLabels, colLabels, matrix }) => {
  if (!rowLabels.length || !colLabels.length) return <EmptyState />;
  const maxVal = Math.max(1, ...matrix.flat());
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[10px] border-separate border-spacing-1">
        <thead>
          <tr>
            <th className="text-left text-slate-400 font-bold pr-2"></th>
            {colLabels.map((c) => (
              <th key={c} className="text-center font-bold text-slate-500 dark:text-slate-400 pb-1 truncate max-w-[70px]">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowLabels.map((r, ri) => (
            <tr key={r}>
              <td className="font-bold text-slate-600 dark:text-slate-300 pr-2 whitespace-nowrap">{r}</td>
              {colLabels.map((c, ci) => {
                const v = matrix[ri]?.[ci] || 0;
                const intensity = v / maxVal;
                return (
                  <td
                    key={c}
                    title={`${r} • ${c}: ${v}`}
                    style={{
                      backgroundColor: v === 0 ? undefined : `rgba(79, 70, 229, ${0.14 + intensity * 0.82})`,
                    }}
                    className={`rounded-md text-center py-1.5 font-bold tabular-nums ${
                      v === 0
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        : intensity > 0.55
                        ? 'text-white'
                        : 'text-indigo-900 dark:text-indigo-100'
                    }`}
                  >
                    {v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// 14. Funnel
export const FunnelViz: React.FC<{
  steps: { label: string; value: number; color: string }[];
}> = ({ steps }) => {
  if (!steps.length || !steps[0]?.value) return <EmptyState />;
  const top = steps[0].value;
  return (
    <div className="space-y-2.5">
      {steps.map((s) => {
        const pct = (s.value / top) * 100;
        return (
          <div key={s.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">{s.label}</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {fmtNum(s.value)} ({pct.toFixed(1)}%)
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex justify-center">
              <div className="h-full rounded-full" style={{ width: `${Math.max(s.value > 0 ? 3 : 0, pct)}%`, backgroundColor: s.color }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// 15. Sankey Flow Diagram
export const SankeyViz: React.FC<{
  links: { from: string; to: string; value: number }[];
}> = ({ links }) => {
  if (!links.length) return <EmptyState />;
  const leftNodes = Array.from(new Set(links.map((l) => l.from)));
  const rightNodes = Array.from(new Set(links.map((l) => l.to)));

  const leftTotals = new Map<string, number>();
  const rightTotals = new Map<string, number>();
  for (const l of links) {
    leftTotals.set(l.from, (leftTotals.get(l.from) || 0) + l.value);
    rightTotals.set(l.to, (rightTotals.get(l.to) || 0) + l.value);
  }
  const totalFlow = Math.max(1, Array.from(leftTotals.values()).reduce((s, v) => s + v, 0));

  const svgW = 520;
  const svgH = 220;
  const padY = 12;
  const usableH = svgH - padY * 2;
  const leftX = 115;
  const rightX = svgW - 115;

  const layoutColumn = (nodes: string[], totals: Map<string, number>) => {
    const gap = 8;
    const availH = usableH - gap * Math.max(0, nodes.length - 1);
    let y = padY;
    const map = new Map<string, { y: number; h: number; offset: number }>();
    for (const n of nodes) {
      const h = Math.max(12, ((totals.get(n) || 0) / totalFlow) * availH);
      map.set(n, { y, h, offset: 0 });
      y += h + gap;
    }
    return map;
  };

  const leftPos = layoutColumn(leftNodes, leftTotals);
  const rightPos = layoutColumn(rightNodes, rightTotals);
  const outColors: Record<string, string> = {
    'Course Enrolled': '#10b981',
    'Internship Enrolled': '#14b8a6',
    Enrolled: '#10b981',
    Active: '#3b82f6',
    'Not Interested': '#ef4444',
    Irrelevant: '#94a3b8',
  };

  return (
    <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto">
      {links.map((l, idx) => {
        const lp = leftPos.get(l.from);
        const rp = rightPos.get(l.to);
        if (!lp || !rp) return null;
        const lh = (l.value / (leftTotals.get(l.from) || 1)) * lp.h;
        const rh = (l.value / (rightTotals.get(l.to) || 1)) * rp.h;
        const y1 = lp.y + lp.offset + lh / 2;
        const y2 = rp.y + rp.offset + rh / 2;
        lp.offset += lh;
        rp.offset += rh;
        const strokeW = Math.max(2, (lh + rh) / 2);
        const cx = (leftX + rightX) / 2;
        const color = outColors[l.to] || PALETTE[idx % PALETTE.length];
        return (
          <path
            key={`${l.from}-${l.to}`}
            d={`M ${leftX + 10} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${rightX} ${y2}`}
            fill="none"
            stroke={color}
            strokeOpacity={0.45}
            strokeWidth={strokeW}
          >
            <title>{`${l.from} → ${l.to}: ${l.value}`}</title>
          </path>
        );
      })}
      {leftNodes.map((n, i) => {
        const p = leftPos.get(n)!;
        return (
          <g key={n}>
            <rect x={leftX} y={p.y} width={10} height={p.h} rx={2} fill={PALETTE[i % PALETTE.length]} />
            <text x={leftX - 6} y={p.y + p.h / 2 + 3} textAnchor="end" fontSize={9.5} fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-200">
              {n.slice(0, 14)} ({leftTotals.get(n)})
            </text>
          </g>
        );
      })}
      {rightNodes.map((n) => {
        const p = rightPos.get(n)!;
        return (
          <g key={n}>
            <rect x={rightX} y={p.y} width={10} height={p.h} rx={2} fill={outColors[n] || '#64748b'} />
            <text x={rightX + 16} y={p.y + p.h / 2 + 3} textAnchor="start" fontSize={9.5} fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-200">
              {n} ({rightTotals.get(n)})
            </text>
          </g>
        );
      })}
    </svg>
  );
};

// 16. Gantt Chart (Batch Timeline)
export const GanttViz: React.FC<{
  batches: { batchId: string; course: string; trainer: string; batchDate: string; students: number }[];
}> = ({ batches }) => {
  if (!batches.length) return <EmptyState message="No scheduled batch data found." />;
  const maxStu = Math.max(1, ...batches.map((b) => b.students));
  return (
    <div className="space-y-2.5">
      {batches.slice(0, 7).map((b, i) => {
        const leftPct = (i * 8) % 35;
        const widthPct = Math.max(25, Math.min(65, (b.students / maxStu) * 65));
        return (
          <div key={b.batchId} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                {b.batchId} • <span className="text-slate-400">{b.course}</span>
              </span>
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                {b.batchDate || 'Active'} • {b.students} students
              </span>
            </div>
            <div className="relative h-4 rounded-md bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="absolute top-0.5 bottom-0.5 rounded-sm flex items-center px-2 text-[9px] font-bold text-white truncate"
                style={{ left: `${leftPct}%`, width: `${widthPct}%`, backgroundColor: PALETTE[i % PALETTE.length] }}
              >
                {b.trainer}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// 17. India Geographic Map (Symbol/Bubble Map & State Choropleth)
export const IndiaGeoMapViz: React.FC<{
  cities: { city: string; state: string; lat: number; lng: number; total: number; enrolled: number }[];
  states: { state: string; total: number; enrolled: number }[];
  mode: 'bubble' | 'choropleth';
  enrolledOnly?: boolean;
}> = ({ cities, states, mode, enrolledOnly = false }) => {
  const activeCities = enrolledOnly ? cities.filter((c) => c.enrolled > 0) : cities;
  const activeStates = enrolledOnly ? states.filter((s) => s.enrolled > 0) : states;

  if (!activeCities.length && !activeStates.length) {
    return <EmptyState message="No city/location data recorded on leads in this range." />;
  }

  // Approximate India bounding box: lat 6.5..35.5, lng 68..97.5
  const project = (lat: number, lng: number) => {
    const x = ((lng - 68) / (97.5 - 68)) * 220 + 10;
    const y = ((35.5 - lat) / (35.5 - 6.5)) * 240 + 10;
    return { x, y };
  };

  const maxVal = Math.max(
    1,
    ...(mode === 'bubble'
      ? activeCities.map((c) => (enrolledOnly ? c.enrolled : c.total))
      : activeStates.map((s) => (enrolledOnly ? s.enrolled : s.total)))
  );

  // Simplified India outline polygon
  const indiaOutline =
    'M 95,12 L 118,22 L 122,42 L 136,64 L 165,78 L 210,72 L 222,95 L 200,115 L 180,108 L 168,128 L 146,154 L 118,195 L 92,248 L 72,226 L 56,184 L 46,144 L 22,126 L 28,104 L 54,94 L 66,68 L 80,36 Z';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-4 items-center">
      <svg viewBox="0 0 240 260" className="w-full max-w-[220px] mx-auto h-auto">
        <path
          d={indiaOutline}
          fill="currentColor"
          className="text-slate-100 dark:text-slate-800 stroke-slate-300 dark:stroke-slate-700"
          strokeWidth={1.5}
        />
        {mode === 'bubble' &&
          activeCities.slice(0, 15).map((c, idx) => {
            const val = enrolledOnly ? c.enrolled : c.total;
            const { x, y } = project(c.lat, c.lng);
            const r = Math.max(4, Math.min(18, Math.sqrt(val / maxVal) * 16));
            return (
              <g key={c.city}>
                <circle cx={x} cy={y} r={r} fill={PALETTE[idx % PALETTE.length]} fillOpacity={0.7} stroke="#fff" strokeWidth={1}>
                  <title>{`${c.city}, ${c.state}: ${val}`}</title>
                </circle>
              </g>
            );
          })}
        {mode === 'choropleth' &&
          activeStates.slice(0, 10).map((s) => {
            const matchCity = activeCities.find((c) => c.state === s.state);
            if (!matchCity) return null;
            const val = enrolledOnly ? s.enrolled : s.total;
            const { x, y } = project(matchCity.lat, matchCity.lng);
            const intensity = val / maxVal;
            return (
              <circle
                key={s.state}
                cx={x}
                cy={y}
                r={18}
                fill="#4f46e5"
                fillOpacity={0.18 + intensity * 0.65}
              >
                <title>{`${s.state}: ${val}`}</title>
              </circle>
            );
          })}
      </svg>

      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {(mode === 'bubble' ? activeCities : activeStates).slice(0, 8).map((row: any, idx) => {
          const val = enrolledOnly ? row.enrolled : row.total;
          const label = mode === 'bubble' ? `${row.city} (${row.state})` : row.state;
          const w = (val / maxVal) * 100;
          return (
            <div key={label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">{label}</span>
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">{fmtNum(val)}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(4, w)}%`, backgroundColor: mode === 'choropleth' ? '#4f46e5' : PALETTE[idx % PALETTE.length] }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
