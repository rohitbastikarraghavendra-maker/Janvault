import { AlertTriangle, IndianRupee } from 'lucide-react';
import { formatInr, formatInrCompact } from '../../engine/financialExtractor';
import type { FinancialMetricKey, FinancialSummary } from '../../types/rti';
import { AssessmentBadge } from './AssessmentBadge';

/** Figures compared on one scale (all are amounts out of the same budget). */
const CHART_KEYS: FinancialMetricKey[] = ['sanctioned', 'released', 'expenditure', 'remaining', 'balance'];

/**
 * Item 11: money figures from the reply.
 * One series on one axis, so a single hue and no legend; the title names the series.
 * Stated figures are solid; computed ones are outlined and say "computed" in text,
 * so the difference never relies on colour alone. The table below is the data view.
 */
export function FinancialDashboard({ financials }: { financials: FinancialSummary }) {
  const chartMetrics = financials.metrics.filter(
    (m) => CHART_KEYS.includes(m.key) && m.amountInr > 0
  );
  const max = Math.max(1, ...chartMetrics.map((m) => m.amountInr));

  return (
    <div className="space-y-5">
      {chartMetrics.length > 0 && (
        <figure className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
          <figcaption className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
            <IndianRupee size={13} className="text-primary-700 dark:text-primary-400" aria-hidden="true" />
            Amounts stated in the reply (₹)
          </figcaption>
          <ul className="mt-3 space-y-1">
            {chartMetrics.map((metric) => {
              const pct = Math.max(1.5, (metric.amountInr / max) * 100);
              const computed = metric.source === 'computed';
              return (
                <li
                  key={metric.key}
                  tabIndex={0}
                  aria-label={`${metric.label}: ${formatInr(metric.amountInr)}${computed ? ' (computed)' : ''}`}
                  className="group relative grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] items-center gap-3 rounded-md px-1 py-1.5 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-slate-800/60"
                >
                  <span className="truncate text-xs text-slate-600 dark:text-slate-300">
                    {metric.label}
                    {computed && <span className="ml-1 text-[10px] text-slate-400"> (computed)</span>}
                  </span>
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="relative h-3.5 flex-1 border-l border-slate-300 dark:border-slate-600">
                      <span
                        aria-hidden="true"
                        className={
                          computed
                            ? 'absolute inset-y-0 left-0 rounded-r-[4px] border border-dashed border-primary-700 dark:border-primary-300 bg-primary-100 dark:bg-primary-900'
                            : 'absolute inset-y-0 left-0 rounded-r-[4px] bg-primary-700 dark:bg-primary-400'
                        }
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className="w-24 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatInrCompact(metric.amountInr)}
                    </span>
                  </span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-1/3 top-full z-10 mt-1 hidden w-72 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:text-slate-200 shadow-lg group-hover:block group-focus:block"
                  >
                    <span className="block font-bold text-slate-900 dark:text-slate-100">
                      {metric.label}: {formatInr(metric.amountInr)}
                    </span>
                    <span className="mt-0.5 block">{metric.evidence}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </figure>
      )}

      {financials.flags.length > 0 && (
        <ul className="space-y-2">
          {financials.flags.map((flag) => (
            <li
              key={flag}
              className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <span className="font-bold">Worth checking: </span>
                {flag}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Financial figures extracted from the reply</caption>
          <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">Metric</th>
              <th scope="col" className="px-3 py-2 font-semibold text-right">Extracted value</th>
              <th scope="col" className="px-3 py-2 font-semibold">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 align-top">
            {financials.metrics.map((metric) => (
              <tr key={metric.key}>
                <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">{metric.label}</td>
                <td className="px-3 py-2 text-right font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatInr(metric.amountInr)}
                </td>
                <td className="px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {metric.source === 'computed' ? metric.evidence : `“${metric.evidence}”`}
                </td>
              </tr>
            ))}
            {financials.documents.map((doc) => (
              <tr key={doc.label}>
                <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">{doc.label}</td>
                <td className="px-3 py-2 text-right">
                  <span className="inline-flex justify-end">
                    <AssessmentBadge assessment={doc.assessment} />
                  </span>
                </td>
                <td className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">{doc.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
