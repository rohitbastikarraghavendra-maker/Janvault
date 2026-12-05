import { Ban, CheckCircle2, CircleDashed, CircleX, Forward } from 'lucide-react';
import type { ResponseAssessment } from '../../types/rti';
import { ASSESSMENT_LABELS } from './assessmentLabels';

const STYLES: Record<ResponseAssessment, string> = {
  answered:
    'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300',
  incomplete:
    'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300',
  missing:
    'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300',
  follow_up:
    'border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/50 text-primary-800 dark:text-primary-300',
  refused:
    'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200',
};

const ICONS = {
  answered: CheckCircle2,
  incomplete: CircleDashed,
  missing: CircleX,
  follow_up: Forward,
  refused: Ban,
} as const;

/** Status always shown as icon + text, never colour alone. */
export function AssessmentBadge({ assessment }: { assessment: ResponseAssessment }) {
  const Icon = ICONS[assessment];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-bold ${STYLES[assessment]}`}
    >
      <Icon size={12} aria-hidden="true" />
      {ASSESSMENT_LABELS[assessment]}
    </span>
  );
}
