import type { ResponseAnalysis, ResponseAssessment } from '../../types/rti';
import { AssessmentBadge } from './AssessmentBadge';
import { ASSESSMENT_LABELS } from './assessmentLabels';

const COUNT_ORDER: ResponseAssessment[] = ['answered', 'incomplete', 'missing', 'follow_up', 'refused'];

export function ResponseAnalysisTable({ analysis }: { analysis: ResponseAnalysis }) {
  if (analysis.items.length === 0) {
    return (
      <p className="text-sm text-slate-600 dark:text-slate-300 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
        {analysis.summary}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-2" aria-label="Summary of the reply">
        {COUNT_ORDER.filter((key) => analysis.counts[key] > 0).map((key) => (
          <li
            key={key}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200"
          >
            <span className="font-bold tabular-nums">{analysis.counts[key]}</span>
            {ASSESSMENT_LABELS[key]}
          </li>
        ))}
      </ul>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Each point of your application compared with the PIO's reply</caption>
          <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold w-8">#</th>
              <th scope="col" className="px-3 py-2 font-semibold">Original question</th>
              <th scope="col" className="px-3 py-2 font-semibold">Government response</th>
              <th scope="col" className="px-3 py-2 font-semibold">Assessment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 align-top">
            {analysis.items.map((item) => (
              <tr key={item.index}>
                <td className="px-3 py-2.5 font-bold tabular-nums text-slate-500 dark:text-slate-400">
                  {item.index}
                </td>
                <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200 min-w-[180px]">
                  {item.question}
                </td>
                <td className="px-3 py-2.5 min-w-[180px]">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{item.responseSummary}</p>
                  {item.responseExcerpt && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[11px] font-semibold text-primary-700 dark:text-primary-400">
                        Show reply text
                      </summary>
                      <blockquote className="mt-1 border-l-2 border-slate-300 dark:border-slate-700 pl-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.responseExcerpt}
                      </blockquote>
                    </details>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <AssessmentBadge assessment={item.assessment} />
                  <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{item.reason}</p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        These assessments are automatic and based on the wording of the reply. Check each one against the documents you received.
      </p>
    </div>
  );
}
