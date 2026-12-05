import { Languages } from 'lucide-react';
import { applicationReadingCopy } from '../engine/applicationText';
import { LANGUAGE_NAMES_EN } from '../services/api';
import type { RTIRequest } from '../types/rti';

/** The Hindi / Kannada reading copy of an application, shown below the English text that is filed. */
export function ReadingCopy({ request }: { request: Pick<RTIRequest, 'draftText' | 'draftLanguage' | 'englishDraftText'> }) {
  const copy = applicationReadingCopy(request);
  if (!copy) {
    return (
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">The application is filed in English.</p>
    );
  }
  const name = LANGUAGE_NAMES_EN[copy.language];
  return (
    <details className="mt-3 rounded-lg border border-slate-200 dark:border-slate-800">
      <summary className="cursor-pointer px-4 py-2.5 text-xs font-semibold text-primary-700 dark:text-primary-300 flex items-center gap-1.5">
        <Languages size={13} />
        Read it in {name} (reading copy — the English text above is filed)
      </summary>
      <pre
        lang={copy.language}
        className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 rounded-b-lg p-4 max-h-64 overflow-y-auto"
      >
        {copy.text}
      </pre>
    </details>
  );
}
