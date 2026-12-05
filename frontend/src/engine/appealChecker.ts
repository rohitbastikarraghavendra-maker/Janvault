import type { AppealCheckItem, RTIRequest } from '../types/rti';
import { reviewDraftContent } from './qualityChecker';

/**
 * Pre-filing checks for a Section 19(1) First Appeal.
 * Keep in sync with backend/app/services/appeal_checks.py.
 *
 * Blocking checks must pass before the appeal can be filed. The time limit is advisory:
 * Section 19(1) lets the First Appellate Authority admit a late appeal for sufficient cause.
 */

const FAA_RE = /first\s+appellate\s+authority/i;
const PLACEHOLDER_ADDRESS = 'add the address of the office';
const GROUNDS_RE = /grounds?\s+(?:of|for)\s+(?:the\s+)?appeal/i;
const SECTION_RE = /section\s*\d/i;
const RELIEF_RE =
  /relief|prayer|\bdirect\s+the\s+(?:concerned\s+)?(?:c|s)?(?:pio|public\s+information\s+officer)/i;
const APPLICATION_RE = /application\s+(?:dated|filed|no\.?|number)|date\s+of\s+filing/i;
/** Registration / file numbers such as MCB/R/2026/00088 are not garbled text. */
const REFERENCE_CODE_RE = /[A-Za-z0-9.-]+(?:\/[A-Za-z0-9.-]+)+/g;
/** Names of the uploaded reply, such as "reply.pdf", are not garbled text either. */
const FILE_NAME_RE = /[\w.-]+\.(?:pdf|docx?|jpe?g|png|txt)\b/gi;

export const MIN_APPEAL_CHARS = 200;

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Last day to appeal: 30 days from the reply, or from the date a reply was due (deemed refusal). */
export function appealDeadline(request: Pick<RTIRequest, 'dueDate' | 'response'>): string | undefined {
  if (request.response?.analysis.appealDeadline) return request.response.analysis.appealDeadline;
  return request.dueDate ? addDaysIso(request.dueDate, 30) : undefined;
}

export function checkFirstAppeal(params: {
  appealText: string;
  registrationNumber?: string;
  deadline?: string;
  today: string;
}): AppealCheckItem[] {
  const { registrationNumber, deadline, today } = params;
  const text = params.appealText.trim();
  const lower = text.toLowerCase();

  const addressed = FAA_RE.test(text) && !lower.includes(PLACEHOLDER_ADDRESS);
  const citesApplication = registrationNumber
    ? lower.includes(registrationNumber.toLowerCase())
    : APPLICATION_RE.test(text);
  const hasGrounds = GROUNDS_RE.test(text) && SECTION_RE.test(text);
  const hasRelief = RELIEF_RE.test(text);
  const review = reviewDraftContent(
    text.replace(FILE_NAME_RE, 'document').replace(REFERENCE_CODE_RE, 'reference')
  );
  const readable =
    text.length >= MIN_APPEAL_CHARS && review.offensiveTerms.length === 0 && !review.gibberishToken;
  const onTime = !deadline || today <= deadline;

  const contentHint =
    review.offensiveTerms.length > 0
      ? `Remove offensive or abusive words (${review.offensiveTerms.map((t) => `"${t}"`).join(', ')}).`
      : review.gibberishToken
        ? `Remove garbled or meaningless text ("${review.gibberishToken}").`
        : 'The appeal is too short. Rebuild it from the grounds, or explain what was not provided.';

  return [
    {
      id: 'addressed',
      title: 'Addressed to the First Appellate Authority',
      description: 'A first appeal goes to the officer senior to the PIO in the same public authority.',
      passed: addressed,
      blocking: true,
      fixHint: addressed
        ? undefined
        : 'Address the appeal to the First Appellate Authority of the department, with its office address.',
    },
    {
      id: 'application',
      title: 'Identifies your RTI application',
      description: 'Cites the registration number (or the date) of the application being appealed.',
      passed: citesApplication,
      blocking: true,
      fixHint: citesApplication
        ? undefined
        : registrationNumber
          ? `Mention the registration number ${registrationNumber}.`
          : 'Mention when the application was filed and its registration number, if any.',
    },
    {
      id: 'grounds',
      title: 'States the grounds of appeal',
      description: 'Explains what was wrong with the reply (or the lack of one) and cites the RTI Act.',
      passed: hasGrounds,
      blocking: true,
      fixHint: hasGrounds
        ? undefined
        : 'Add a "Grounds of Appeal" section that cites the relevant Section of the RTI Act.',
    },
    {
      id: 'relief',
      title: 'States the relief sought',
      description:
        'Asks the First Appellate Authority for a specific order, such as directing the PIO to provide the information.',
      passed: hasRelief,
      blocking: true,
      fixHint: hasRelief
        ? undefined
        : 'Add a "Relief / Prayer Sought" section, e.g. direct the PIO to provide the information free of charge.',
    },
    {
      id: 'content',
      title: 'Polite and readable',
      description: 'Free of abusive words and garbled text, and long enough to be understood.',
      passed: readable,
      blocking: true,
      fixHint: readable ? undefined : contentHint,
    },
    {
      id: 'timeliness',
      title: 'Within 30 days',
      description: deadline
        ? `Section 19(1): file within 30 days — by ${deadline}.`
        : 'Section 19(1): file within 30 days of the reply, or of the date a reply was due.',
      passed: onTime,
      blocking: false,
      fixHint: onTime
        ? undefined
        : `The 30-day period ended on ${deadline}. You can still file: add a short paragraph explaining the delay, because the First Appellate Authority may admit a late appeal for sufficient cause.`,
    },
  ];
}

export function canFileAppeal(checks: AppealCheckItem[]): boolean {
  return checks.every((c) => c.passed || !c.blocking);
}
