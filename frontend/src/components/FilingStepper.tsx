import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

export type FilingStepNumber = 0 | 1 | 2 | 3 | 4 | 5;

interface StepDef {
  step: 1 | 2 | 3 | 4 | 5;
  label: string;
  slug: string;
}

const FILING_STEPS: StepDef[] = [
  { step: 1, label: 'Applicant', slug: 'applicant' },
  { step: 2, label: 'Documents', slug: 'documents' },
  { step: 3, label: 'Payment', slug: 'payment' },
  { step: 4, label: 'Review', slug: 'review' },
  { step: 5, label: 'Submit', slug: 'submit' },
];

interface FilingStepperProps {
  currentStep: FilingStepNumber;
  requestId?: string | number;
}

export function FilingStepper({ currentStep, requestId }: FilingStepperProps) {
  return (
    <div className="panel px-4 py-3 mb-6">
      <ol
        aria-label="Filing progress"
        className="flex items-center justify-between gap-2 overflow-x-auto"
      >
        {FILING_STEPS.map((item, idx) => {
          const isCompleted = currentStep > item.step;
          const isActive = currentStep === item.step;

          const badgeClasses = isCompleted
            ? 'bg-emerald-600 text-white'
            : isActive
              ? 'bg-primary-700 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400';

          const labelClasses = isActive
            ? 'text-slate-900 dark:text-slate-100 font-semibold'
            : isCompleted
              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
              : 'text-slate-500 dark:text-slate-400 font-medium';

          const content = (
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <span
                className={`w-6 h-6 rounded-full text-xs font-bold tabular-nums inline-flex items-center justify-center transition-colors ${badgeClasses}`}
              >
                {isCompleted ? <Check size={14} strokeWidth={2.5} /> : item.step}
              </span>
              <span className={`text-xs sm:text-sm ${labelClasses}`}>
                {item.label}
              </span>
            </span>
          );

          return (
            <li
              key={item.slug}
              className="flex items-center gap-2 flex-1 last:flex-none min-w-fit"
            >
              {requestId && isCompleted ? (
                <Link
                  to={`/filing/${requestId}/${item.slug}`}
                  className="hover:opacity-85 transition-opacity"
                >
                  {content}
                </Link>
              ) : (
                <div aria-current={isActive ? 'step' : undefined}>{content}</div>
              )}

              {idx < FILING_STEPS.length - 1 && (
                <div
                  className={`hidden sm:block h-px flex-1 mx-2 ${
                    isCompleted
                      ? 'bg-emerald-500/60'
                      : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
