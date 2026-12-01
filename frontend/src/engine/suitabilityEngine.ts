import type { IntentSignals, SuitabilityResult } from '../types/rti';

const GRIEVANCE_MARKERS = [
  'broken',
  'not working',
  'fix',
  'repair',
  'solve this problem',
  'complaint',
  'how can i get',
  'खराब',
  'ठीक नहीं',
  'शिकायत',
  'समाधान',
  'करवा सकता',
];

const RTI_RECORD_MARKERS = [
  'how much',
  'how many',
  'spend',
  'spent',
  'expenditure',
  'budget',
  'approvals',
  'approval',
  'clearances',
  'clearance',
  'copy of',
  'copies of',
  'list of',
  'provide',
  'furnish',
  'records',
  'record',
  'data',
  'audit',
  'report',
  'reports',
  'sanctioned',
  'allocated',
  'procurement',
  'tender',
  'tenders',
  'maintenance contract',
  'repair log',
  'information',
  'details',
  'status',
  'funds',
  'grant',
  'scheme',
  'pension',
  'ration',
  'scholarship',
  'license',
  'permit',
  'circular',
  'notification',
  'document',
  'documents',
  'accounts',
  'statement',
  'inspection',
  'toll',
  'जानकारी',
  'विवरण',
  'रिकॉर्ड',
  'बजट',
  'खर्च',
  'सूची',
];

const PUBLIC_DOMAIN_MARKERS = [
  'ministry',
  'department',
  'government',
  'govt',
  'hospital',
  'hospitals',
  'school',
  'university',
  'college',
  'railway',
  'railways',
  'highway',
  'municipal',
  'corporation',
  'nagar nigam',
  'panchayat',
  'police',
  'district',
  'authority',
  'office',
  'officer',
  'rti',
  'pwd',
  'nhai',
  'cdsco',
  'dghs',
  'ugc',
  'cbse',
  'gst',
  'tax',
];

const NONSENSE_OR_GIBBERISH_RE =
  /\b(hahaha+|hehe+|lol+|lmao|rofl|fool|idiot|stupid|asdf\w*|qwerty\w*|zxcvbn\w*|blah+|lorem\s+ipsum|test123|gibberish)\b/i;

const REPEATED_CHAR_RE = /([^-\s=])\1{6,}/;

function hasMixedAlphanumericGibberish(text: string): boolean {
  const tokens = text.split(/\s+/);
  for (const raw of tokens) {
    const clean = raw.replace(/^[,;:"'`]+|[,;:"'`!?]+$/g, '');
    if (!clean) continue;
    for (const part of clean.split(/[./\\]+/).filter(Boolean)) {
      if (/^[\u0900-\u097F]+$/.test(part) || /^[\d\-–(),/]+$/.test(part)) continue;
      if (/^\d+\([a-z0-9]+\)$/i.test(part)) continue;
      const hasLetter = /[a-zA-Z]/.test(part);
      const hasDigit = /\d/.test(part);
      if (hasLetter && hasDigit && !/^\d+(st|nd|rd|th)$/i.test(part)) {
        return true;
      }
      if (/^[a-zA-Z]{3,}$/.test(part) && !/[aeiouy]/i.test(part)) {
        const lower = part.toLowerCase();
        const allowed = new Set(['pwd', 'rti', 'pio', 'faa', 'gst', 'ugc', 'iit', 'nit', 'bpl', 'mcd', 'dghs', 'cdsco', 'cpio', 'spio', 'nha', 'rbi', 'mrs', 'shri', 'smt']);
        if (!allowed.has(lower)) return true;
      }
    }
  }
  return false;
}

function buildReframeSuggestion(rawQuestion: string, intent: IntentSignals): string {
  const lower = rawQuestion.toLowerCase();
  const periodText = intent.period || 'the last three months';

  if (
    rawQuestion.includes('स्ट्रीट लाइट') ||
    lower.includes('streetlight') ||
    lower.includes('street light') ||
    rawQuestion.includes('नगर निगम')
  ) {
    return `Provide copies of the ward-wise streetlight maintenance contracts, repair logs, contractor work orders, and expenditure incurred by the Municipal Corporation (Nagar Nigam) during ${
      intent.language === 'hi' ? 'पिछले तीन महीने (last three months)' : periodText
    }.`;
  }

  return `Provide copies of official inspection reports, maintenance contracts, action-taken logs, and sanctioned budget/expenditure records related to "${intent.subject}" for ${periodText}.`;
}

export function evaluateSuitability(
  rawQuestion: string,
  intent: IntentSignals
): SuitabilityResult {
  const trimmed = rawQuestion.trim();
  const lower = trimmed.toLowerCase();

  const grievanceHits = GRIEVANCE_MARKERS.filter(
    (marker) => lower.includes(marker) || trimmed.includes(marker)
  );
  const recordHits = RTI_RECORD_MARKERS.filter(
    (marker) => lower.includes(marker) || trimmed.includes(marker)
  );

  const isGrievance =
    grievanceHits.length > 0 &&
    (recordHits.length === 0 || grievanceHits.length > recordHits.length);

  if (isGrievance) {
    const isMunicipalCivic =
      trimmed.includes('नगर निगम') ||
      trimmed.includes('स्ट्रीट लाइट') ||
      lower.includes('municipal') ||
      lower.includes('streetlight') ||
      lower.includes('street light') ||
      lower.includes('road');

    return {
      isSuitable: false,
      route: 'grievance',
      headline: 'Looks like a grievance or repair request — not an RTI.',
      explanation:
        'Under the RTI Act, 2005, Public Information Officers can only supply existing official records, budgets, contracts, or logs — they cannot order repairs or resolve service complaints. Use a grievance portal to get the issue fixed, or reframe your question to ask for official maintenance records.',
      grievanceGuidance: {
        portalName: isMunicipalCivic
          ? 'CPGRAMS / Municipal Grievance Portal (PGPortal)'
          : 'CPGRAMS — Centralized Public Grievance Redress and Monitoring System',
        portalUrl: 'https://pgportal.gov.in/',
        reframeSuggestion: buildReframeSuggestion(trimmed, intent),
      },
    };
  }

  const hasDomainSignal =
    intent.level !== 'Unknown' ||
    intent.tags.length > 0 ||
    PUBLIC_DOMAIN_MARKERS.some((m) => lower.includes(m));
  const hasRecordSignal = recordHits.length > 0;
  const isTooShortOrNonsense =
    trimmed.length < 10 ||
    NONSENSE_OR_GIBBERISH_RE.test(trimmed) ||
    REPEATED_CHAR_RE.test(trimmed) ||
    hasMixedAlphanumericGibberish(trimmed);

  if (isTooShortOrNonsense || (!hasRecordSignal && !hasDomainSignal)) {
    return {
      isSuitable: false,
      route: 'rti',
      headline: 'This does not look like a valid RTI information request.',
      explanation:
        'Please describe the specific government records, budgets, approvals, orders, or data you want, along with the concerned department or time period. Random chatter, jokes, or garbled text cannot be routed to a Public Information Officer.',
    };
  }

  return {
    isSuitable: true,
    route: 'rti',
    headline: 'Yes — this can be answered through RTI.',
    explanation:
      'Your question seeks identifiable public records, expenditure figures, approvals, or official data held by a Public Authority under Section 2(f) and Section 6 of the RTI Act, 2005.',
  };
}
