import { getAuthorityById } from '../data/authorities';
import type { IntentSignals } from '../types/rti';
import { countSignals, deriveScope } from './intentAnalyzer';
import { segmentRequest } from './suitabilityEngine';

/**
 * Structured Section 6 draft builder.
 * Keep in sync with backend/app/services/rules.py → generate_section6_draft.
 *
 * The letter is: fixed header → intro line (varies by variant) → numbered points → fixed footer.
 * Points come from the citizen's own RTI sentences first, then supporting points for the
 * kind of request (expenditure, application status, police, civic works, or general).
 * Citizen sentences already covered by the supporting points are not repeated.
 */

export interface GeneratedDraft {
  draftText: string;
  draftSummary: string;
}

/** Keeps room below rtionline.gov.in's 3,000-character limit for small edits. */
export const DRAFT_TARGET_LENGTH = 2800;
const MAX_POINTS = 6;

type DraftProfile = 'expenditure' | 'status' | 'police' | 'civic' | 'general';

/** Words that let a numbered point pass the "specific record" check. */
export const POINT_RECORD_HINTS = [
  'information',
  'records',
  'record',
  'copy',
  'copies',
  'details',
  'list',
  'status',
  'budget',
  'expenditure',
  'report',
  'statement',
  'data',
  'how much',
  'how many',
  'number of',
  'amount',
];

const PROFILE_COVERED_SIGNALS: Record<DraftProfile, readonly string[]> = {
  expenditure: [
    'how much', 'spend', 'spent', 'expenditure', 'budget', 'sanctioned', 'allocated', 'funds',
    'grant', 'procurement', 'tender', 'tenders', 'approval', 'approvals', 'clearance', 'clearances',
    'provide', 'furnish', 'information', 'details', 'data', 'records', 'record', 'report', 'reports',
    'audit', 'copy of', 'copies of', 'list of', 'accounts', 'statement',
  ],
  status: ['status', 'provide', 'furnish', 'information', 'details', 'file noting', 'records', 'record'],
  police: ['status', 'provide', 'furnish', 'information', 'details', 'copy of', 'copies of', 'records', 'record'],
  civic: [
    'maintenance contract', 'repair log', 'work order', 'provide', 'furnish', 'information',
    'details', 'records', 'record', 'expenditure', 'spent', 'spend',
  ],
  general: [],
};

const PERSONAL_APPLICATION_RE =
  /\b(my|our)\s+(?:[a-z]+\s+){0,3}(application|claim|complaint|request|card|case|file|pension|certificate|connection|grievance|appeal|registration|refund)\b/i;

function chooseProfile(text: string, intent: IntentSignals): DraftProfile {
  const tags = intent.tags;
  if (tags.includes('Police')) return 'police';
  if (PERSONAL_APPLICATION_RE.test(text) || /\bpending\b/i.test(text)) return 'status';
  if (tags.includes('Expenditure') || tags.includes('Procurement') || tags.includes('Approvals')) {
    return 'expenditure';
  }
  if (tags.includes('Civic infrastructure') || tags.includes('Roads & Highways')) return 'civic';
  return 'general';
}

function isLatinSentence(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  const latin = letters.filter((ch) => /[A-Za-z]/.test(ch)).length;
  return latin / letters.length > 0.8;
}

/** Turns one citizen sentence into a numbered-point body. */
function toPointBody(sentence: string): string {
  let body = sentence.trim().replace(/^(?:also|and|further(?:more)?|additionally)\b[\s,:]*/i, '');
  body = body.replace(/^(?:please|kindly)\s+/i, '');
  body = body.charAt(0).toUpperCase() + body.slice(1);
  if (!/[.?!]$/.test(body)) body = `${body}.`;
  const lower = body.toLowerCase();
  if (!POINT_RECORD_HINTS.some((hint) => lower.includes(hint))) {
    body = `Information regarding: ${body}`;
  }
  return body;
}

/** Citizen RTI sentences that add something the profile's supporting points do not already ask. */
function citizenPoints(analysisText: string, profile: DraftProfile): string[] {
  const covered = PROFILE_COVERED_SIGNALS[profile];
  return segmentRequest(analysisText)
    .filter((seg) => seg.kind === 'rti' && isLatinSentence(seg.text))
    .filter((seg) => {
      if (covered.length === 0) return true;
      const { record } = countSignals(seg.text.toLowerCase());
      return record.some((signal) => !covered.includes(signal));
    })
    .map((seg) => toPointBody(seg.text));
}

interface PointContext {
  authorityName: string;
  scope: string;
  period: string;
  periodPhrase: string;
}

function supportingPoints(profile: DraftProfile, variant: number, ctx: PointContext): string[] {
  const { authorityName, scope, period, periodPhrase } = ctx;
  switch (profile) {
    case 'expenditure':
      if (variant === 1) {
        return [
          `Certified copies of sanction orders, file notings, and budget approvals held by ${authorityName} for ${scope} covering ${period}.`,
          `Details of tenders, work orders, vendor/institution allocations, and regulatory clearances approved during ${period}.`,
          'Itemized statement of funds released, actual expenditure recorded, and unspent balances for the said period.',
          `Copies of compliance reports, audit observations, or inspection records relating to ${scope} for ${period}.`,
        ];
      }
      if (variant === 2) {
        return [
          `Total sanctioned outlay and year-wise / unit-wise expenditure statement maintained by ${authorityName} for ${period}.`,
          'List of approved institutions, schemes, or procurement items along with corresponding approval dates and reference numbers.',
          'Summary of utilization certificates, performance audits, and quality or regulatory clearance certificates on record.',
          'Name and designation of the First Appellate Authority under Section 19(1) in case an appeal is required.',
        ];
      }
      return [
        `The total budget sanctioned and actual expenditure incurred by ${authorityName} for ${scope} during ${period}.`,
        'The category-wise breakup of such expenditure including: (a) infrastructure and construction, (b) equipment and supplies, (c) salaries and personnel, (d) operational consumables.',
        'The list of institutions/units covered along with unit-wise allocations, approvals/clearances, and disbursement dates.',
        `Copies of utilization certificates, inspection approvals, or audit reports pertaining to ${period}.`,
      ];

    case 'status':
      if (variant === 1) {
        return [
          'Certified copies of all file notings, correspondence, and orders recorded on the application/claim referred to above.',
          'The daily progress report / movement record of the said file, with the dates on which it moved between officers.',
          'The reasons for any delay or rejection, along with copies of the rules or circulars prescribing the time limit for its disposal.',
        ];
      }
      if (variant === 2) {
        return [
          'Point-wise status of the application/claim referred to above, including its date of receipt and current stage.',
          'Name and designation of each officer who handled the file and the action taken by each, with dates.',
          'Copies of the rules or citizen charter prescribing the time limit for disposal of such applications.',
          'Name and designation of the First Appellate Authority under Section 19(1) in case an appeal is required.',
        ];
      }
      return [
        'The current status of the application/claim referred to above, including the date of receipt and the name and designation of the officer with whom it is presently pending.',
        'Copies of the file notings, correspondence, and orders recorded on the said application/claim.',
        'The reasons for any delay or rejection, along with a copy of the rules or circulars prescribing the time limit for its disposal.',
      ];

    case 'police':
      if (variant === 1) {
        return [
          'Certified copy of the FIR / complaint register entry referred to above.',
          'Copies of the case diary extracts that are disclosable, and the dates of each stage of investigation.',
          'The date on which the chargesheet / final report was filed, or the reasons it has not yet been filed.',
        ];
      }
      if (variant === 2) {
        return [
          'Point-wise status of investigation of the FIR / complaint referred to above.',
          'Name and designation of the investigating officer and the supervising officer.',
          'Details of the chargesheet / final report, if filed, including the date and court.',
          'Name and designation of the First Appellate Authority under Section 19(1) in case an appeal is required.',
        ];
      }
      return [
        'A copy of the FIR / complaint register entry referred to above and its current status.',
        'The present stage of investigation, with the name and designation of the investigating officer.',
        'Whether a chargesheet / final report has been filed, and if so, the date and the court where it was filed.',
      ];

    case 'civic':
      if (variant === 1) {
        return [
          `Certified copies of work orders, maintenance contracts, and contractor details for ${scope}${periodPhrase}.`,
          `Copies of repair logs, inspection reports, and the complaints register maintained for ${scope}${periodPhrase}.`,
          `Statement of expenditure incurred on ${scope}${periodPhrase}, with bill and payment details.`,
        ];
      }
      if (variant === 2) {
        return [
          `List of works sanctioned for ${scope}${periodPhrase}, with sanctioned amount, contractor name, and completion status.`,
          'Details of complaints received on this issue and the action taken on each, with dates.',
          `Name and designation of the officer responsible for maintenance of ${scope}.`,
          'Name and designation of the First Appellate Authority under Section 19(1) in case an appeal is required.',
        ];
      }
      return [
        `Copies of work orders, maintenance contracts, and contractor details for ${scope}${periodPhrase}.`,
        `Copies of repair/maintenance logs and inspection reports for ${scope}${periodPhrase}.`,
        `Details of complaints received regarding ${scope} and the action taken on each, with dates.`,
        `Statement of expenditure incurred by ${authorityName} on ${scope}${periodPhrase}.`,
      ];

    default:
      if (variant === 1) {
        return [
          'Certified copies of the orders, circulars, guidelines, and file notings on which the above information is based.',
          'Name and designation of the officer responsible for maintaining the above records.',
        ];
      }
      if (variant === 2) {
        return [
          'Copies of the relevant rules, notifications, or circulars governing the above matter.',
          'Name and designation of the First Appellate Authority under Section 19(1) in case an appeal is required.',
        ];
      }
      return [
        'Copies of the orders, circulars, guidelines, and file notings on which the above information is based.',
        'Name and designation of the officer responsible for maintaining the above records.',
      ];
  }
}

const INTROS = [
  'I, the undersigned, hereby request the following information under Section 6 of the Right to Information Act, 2005:',
  'I, the undersigned citizen of India, seek the following official records and certified copies under Section 6(1) and Section 2(j) of the Right to Information Act, 2005:',
  'Under Section 6 of the Right to Information Act, 2005, kindly furnish point-wise information and record extracts as follows:',
];

const STYLE_NOTES: Record<DraftProfile, readonly string[]> = {
  expenditure: [
    'Itemized budget and expenditure breakup format',
    'File-noting, sanction order, and certified copy format',
    'Point-wise summary and record extract format',
  ],
  status: [
    'Application status and file-noting format',
    'Certified file-movement and correspondence format',
    'Point-wise status and responsible-officer format',
  ],
  police: [
    'FIR and investigation status format',
    'Certified copy and case-stage format',
    'Point-wise investigation status format',
  ],
  civic: [
    'Civic works, maintenance, and expenditure format',
    'Certified work order and maintenance log format',
    'Point-wise works and responsible-officer format',
  ],
  general: [
    'Question-wise information request format',
    'Certified copy and record extract format',
    'Point-wise information and rules format',
  ],
};

export function generateSection6Draft(params: {
  rawQuestion: string;
  intent: IntentSignals;
  authorityId?: string;
  applicantName?: string;
  effectiveDate?: string;
  variant?: number;
}): GeneratedDraft {
  const authority = getAuthorityById(params.authorityId);
  const authorityName = authority?.name ?? 'The Concerned Public Authority';
  const officerTitle =
    authority?.level === 'State'
      ? 'The State Public Information Officer,'
      : 'The Central Public Information Officer,';
  const authorityAddress = authority?.pioAddress ?? 'Jurisdictional Secretariat Office';
  const period = params.intent.period ?? 'the relevant financial year / period';
  const periodPhrase = params.intent.period ? ` during ${params.intent.period}` : '';
  const scope = params.intent.subject || deriveScope(params.rawQuestion);
  const applicantName = params.applicantName?.trim() || 'Demo Applicant';
  const dateLabel = params.effectiveDate?.trim() || new Date().toISOString().slice(0, 10);
  const variantIndex = ((params.variant ?? 0) % 3 + 3) % 3;
  const profile = chooseProfile(params.rawQuestion, params.intent);

  const header = `To,
${officerTitle}
${authorityName},
${authorityAddress}.

Subject: RTI Application under the Right to Information Act, 2005`;

  const footer = `I am a citizen of India and am enclosing/paying the statutory application fee of Rs. 10/- under the RTI Act, 2005 (or claiming exemption under Section 7(5) as a BPL applicant).

Please provide the information within the statutory period of 30 days under Section 7(1) of the Act.

Applicant: ${applicantName}
Date: ${dateLabel}`;

  const own = citizenPoints(params.rawQuestion, profile);
  const support = supportingPoints(profile, variantIndex, { authorityName, scope, period, periodPhrase });
  let points = [...own, ...support].slice(0, MAX_POINTS);

  const build = (list: string[]) => {
    const body = `${INTROS[variantIndex]}

${list.map((p, i) => `${i + 1}. ${p}`).join('\n')}`;
    return `${header}

${body}

${footer}`;
  };

  // Stay under the target length: drop supporting points first, then the citizen's last points.
  let draftText = build(points);
  while (draftText.length > DRAFT_TARGET_LENGTH && points.length > 1) {
    points = points.slice(0, -1);
    draftText = build(points);
  }

  const draftSummary = `Formal Section 6 RTI application (${STYLE_NOTES[profile][variantIndex]}, ${points.length} points) addressed to the ${
    authority?.level === 'State' ? 'SPIO' : 'CPIO'
  } at ${authorityName}${params.intent.period ? ` for ${params.intent.period}` : ''}.`;

  return { draftText, draftSummary };
}

export function generateNextSection6Draft(
  params: {
    rawQuestion: string;
    intent: IntentSignals;
    authorityId?: string;
    applicantName?: string;
    effectiveDate?: string;
  },
  currentDraftText: string
): GeneratedDraft {
  // Find which variant is showing, then move to the next one (cycles 0 → 1 → 2 → 0).
  const current = [0, 1, 2].find(
    (v) => generateSection6Draft({ ...params, variant: v }).draftText === currentDraftText
  );
  const start = current === undefined ? 1 : current + 1;
  for (let offset = 0; offset < 3; offset++) {
    const candidate = generateSection6Draft({ ...params, variant: start + offset });
    if (candidate.draftText !== currentDraftText) {
      return candidate;
    }
  }
  return generateSection6Draft({ ...params, variant: 1 });
}
