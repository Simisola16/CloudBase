'use client';

import React from 'react';
import { formatUsd } from '@cloudbase/shared';

export interface UsageSeriesPoint {
  date: string;
  quantity?: number;
  estimatedCostCents?: number;
}

/** Crisp responsive SVG bar chart for metered usage & estimated spend in the console. */
export function UsageBarChart({
  series,
  emptyLabel = 'No metered usage data recorded yet. Hourly usage bars appear automatically once deployments are ACTIVE.',
}: {
  series: UsageSeriesPoint[];
  emptyLabel?: string;
}) {
  if (!series || series.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-slate-200 px-4 text-center text-xs text-slate-500 dark:border-[#24344B] dark:text-[#A8B3C5]">
        {emptyLabel}
      </div>
    );
  }

  const points = series.slice(-14);
  const values = points.map((p) => p.estimatedCostCents ?? p.quantity ?? 0);
  const maxVal = Math.max(...values, 1);

  return (
    <div className="space-y-2">
      <div className="flex h-44 items-end gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-[#24344B] dark:bg-[#08111F]">
        {points.map((pt, idx) => {
          const val = values[idx];
          const heightPct = Math.max(8, Math.round((val / maxVal) * 100));
          return (
            <div key={`${pt.date}-${idx}`} className="group relative flex flex-1 flex-col items-center justify-end h-full">
              <div className="pointer-events-none absolute -top-7 hidden whitespace-nowrap rounded bg-[#101D30] px-2 py-0.5 font-mono text-[10px] text-white shadow group-hover:block border border-[#24344B]">
                {pt.estimatedCostCents !== undefined ? formatUsd(pt.estimatedCostCents, { showCents: true }) : `${val}`}
              </div>
              <div
                style={{ height: `${heightPct}%` }}
                className="w-full max-w-[32px] rounded-t bg-[#3978F6]/80 transition-all group-hover:bg-[#55A6FF]"
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between font-mono text-[10px] text-slate-400">
        <span>{points[0]?.date}</span>
        <span>{points[points.length - 1]?.date}</span>
      </div>
    </div>
  );
}
