import { getAuthorityById } from '../data/authorities';
import type { IntentSignals, QualityCheckItem } from '../types/rti';

const RECORD_SEEKING_TERMS = [
  'information',
  'records',
  'record',
  'budget',
  'expenditure',
  'copy',
  'copies',
  'list',
  'details',
  'approvals',
  'clearances',
];

const BARE_DEMAND_TERMS = [
  'why did you',
  'please fix immediately',
  'fix this immediately',
  'repair immediately',
  'solve my problem now',
];

export function runQualityChecks(params: {
  selectedAuthorityId?: string;
  intent: IntentSignals;
  draftText: string;
}): QualityCheckItem[] {
  const { selectedAuthorityId, intent, draftText } = params;
  const trimmed = draftText.trim();
  const lower = trimmed.toLowerCase();

  const authorityExists = Boolean(selectedAuthorityId && getAuthorityById(selectedAuthorityId));
  const jurisdictionDetermined = intent.level === 'Central' || intent.level === 'State';

  const hasRecordTerm = RECORD_SEEKING_TERMS.some((term) => lower.includes(term));
  const hasBareDemand = BARE_DEMAND_TERMS.some((term) => lower.includes(term));
  const clearlyAsksInformation = hasRecordTerm && !hasBareDemand;

  const hasPeriodOrYear =
    Boolean(intent.period) || /\b20\d{2}(\s*[-–]\s*\d{2,4})?\b/.test(trimmed);
  const hasNumberedPoints = /(^|\n)\s*1\./.test(trimmed) && /(^|\n)\s*2\./.test(trimmed);
  const specificEnough = trimmed.length >= 120 && (hasPeriodOrYear || hasNumberedPoints);

  const withinCharLimit = trimmed.length > 0 && draftText.length <= 3000;

  return [
    {
      id: 'authority',
      title: 'Authority identified',
      description: 'Targets a specific Central or State Public Authority in the registry.',
      passed: authorityExists,
      fixHint: authorityExists
        ? undefined
        : 'Select a matching Public Authority before proceeding to filing.',
    },
    {
      id: 'jurisdiction',
      title: 'Jurisdiction determined',
      description: 'Confirms whether the records belong to Central or State Government.',
      passed: jurisdictionDetermined,
      fixHint: jurisdictionDetermined
        ? undefined
        : 'Clarify whether the department falls under Central or State jurisdiction.',
    },
    {
      id: 'information',
      title: 'Clearly asks for information',
      description: 'Requests identifiable records rather than opinions or immediate physical repairs.',
      passed: clearlyAsksInformation,
      fixHint: clearlyAsksInformation
        ? undefined
        : 'Ask for specific records, budgets, copies, or approvals instead of demands or opinions.',
    },
    {
      id: 'specificity',
      title: 'Specific enough to act on',
      description: 'Includes clear scope (>= 120 characters) with a timeframe or numbered points.',
      passed: specificEnough,
      fixHint: specificEnough
        ? undefined
        : 'Include a specific year/period or numbered record points (at least 120 characters).',
    },
    {
      id: 'char_limit',
      title: 'Within the 3,000-character limit',
      description: 'Matches the rtionline.gov.in application text box limit of 3,000 characters.',
      passed: withinCharLimit,
      fixHint: withinCharLimit
        ? undefined
        : `Shorten the draft to 3,000 characters or move extra detail to annexures (currently ${draftText.length} characters).`,
    },
  ];
}
