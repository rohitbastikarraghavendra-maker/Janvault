import type { ResponseAssessment } from '../../types/rti';

export const ASSESSMENT_LABELS: Record<ResponseAssessment, string> = {
  answered: 'Answered',
  incomplete: 'Incomplete',
  missing: 'Missing',
  follow_up: 'Requires follow-up',
  refused: 'Refused',
};
