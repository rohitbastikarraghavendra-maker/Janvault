import type {
  GrievanceContact,
  IntentSignals,
  RequestSegment,
  SuitabilityResult,
} from '../types/rti';
import { matchAuthorities } from './authorityMatcher';
import { analyzeIntent, countSignals } from './intentAnalyzer';
import { findOffensiveTerms, offensiveLanguageMessage } from './moderation';
import { PUBLIC_DOMAIN_MARKERS } from './signals';
import { containsTerm } from './textMatch';

const NONSENSE_OR_GIBBERISH_RE =
  /\b(hahaha+|hehe+|lol+|lmao|rofl|fool|idiot|stupid|asdf\w*|qwerty\w*|zxcvbn\w*|blah+|lorem\s+ipsum|test123|gibberish)\b/i;

const REPEATED_CHAR_RE = /([^-\s=])\1{6,}/;

const GRIEVANCE_PORTAL_URL = 'https://pgportal.gov.in/';

function hasMixedAlphanumericGibberish(text: string): boolean {
  const tokens = text.split(/\s+/);
  for (const raw of tokens) {
    const clean = raw.replace(/^[,;:"'`]+|[,;:"'`!?]+$/g, '');
    if (!clean) continue;
    for (const part of clean.split(/[./\\]+/).filter(Boolean)) {
      if (/^[ऀ-ॿಀ-೿]+$/.test(part) || /^[\d\-–(),/]+$/.test(part)) continue;
      if (/^\d+\([a-z0-9]+\)$/i.test(part)) continue;
      const hasLetter = /[a-zA-Z]/.test(part);
      const hasDigit = /\d/.test(part);
      if (hasLetter && hasDigit && !/^\d+(st|nd|rd|th)$/i.test(part)) {
        return true;
      }
      if (/^[a-zA-Z]{3,}$/.test(part) && !/[aeiouy]/i.test(part)) {
        const lower = part.toLowerCase();
        const allowed = new Set(['pwd', 'rti', 'pio', 'faa', 'gst', 'ugc', 'iit', 'nit', 'bpl', 'mcd', 'dghs', 'cdsco', 'cpio', 'spio', 'nha', 'rbi', 'mrs', 'shri', 'smt', 'pds', 'bbmp', 'fir']);
        if (!allowed.has(lower)) return true;
      }
    }
  }
  return false;
}

/**
 * Splits a request into sentences / clauses. Handles ".", "?", "!", the Devanagari
 * danda "।", semicolons, new lines, and joiners such as ", also" / "and also".
 */
export function splitIntoSegments(text: string): string[] {
  return text
    .split(/(?<=[.?!।|])(?<!\b(?:no|nos|rs|sr|dr|mr|mrs|smt|shri)\.)\s+|\n+|;\s*|,\s*(?=also\b)|\s+(?=and also\b)/i)
    .map((part) => part.trim())
    .filter((part) => part.replace(/[\s.,;:!?।|-]/g, '').length >= 2);
}

/** Classifies one sentence as an RTI ask, a grievance (asks for action), or neutral context. */
export function classifySegment(text: string): RequestSegment {
  const { grievance, record } = countSignals(text.toLowerCase());
  let kind: RequestSegment['kind'] = 'context';
  if (grievance.length > record.length) {
    kind = 'grievance';
  } else if (record.length > 0) {
    kind = 'rti';
  }
  const signals = kind === 'grievance' ? grievance : kind === 'rti' ? record : [];
  return { text, kind, signals };
}

export function segmentRequest(text: string): RequestSegment[] {
  return splitIntoSegments(text.trim()).map(classifySegment);
}

function joinSegments(segments: RequestSegment[]): string {
  return segments.map((s) => s.text).join(' ').trim();
}

/** Finds which office should receive the grievance part. */
function findGrievanceContact(grievanceText: string, fullIntent: IntentSignals): GrievanceContact {
  const grievanceIntent = analyzeIntent(grievanceText);
  // Location often sits in another sentence ("I live in Ward 12, Bengaluru"), so borrow it.
  const intentForMatch: IntentSignals = {
    ...grievanceIntent,
    level: grievanceIntent.level === 'Unknown' ? fullIntent.level : grievanceIntent.level,
    stateName: grievanceIntent.stateName ?? fullIntent.stateName,
  };
  const { recommended } = matchAuthorities(grievanceText, intentForMatch);
  return {
    authorityName: recommended.name,
    ministry: recommended.ministry,
    department: recommended.department,
    level: recommended.level,
  };
}

function portalNameFor(contact: GrievanceContact): string {
  if (contact.department.toLowerCase().includes('municipal')) {
    return 'CPGRAMS / Municipal Grievance Portal (PGPortal)';
  }
  if (contact.level === 'State') {
    return 'CPGRAMS / State Public Grievance Portal (PGPortal)';
  }
  return 'CPGRAMS — Centralized Public Grievance Redress and Monitoring System';
}

function buildReframeSuggestion(rawQuestion: string, intent: IntentSignals): string {
  const lower = rawQuestion.toLowerCase();
  const periodText = intent.period || 'the last three months';

  if (
    rawQuestion.includes('स्ट्रीट लाइट') ||
    rawQuestion.includes('ಬೀದಿ ದೀಪ') ||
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

function isNonsense(trimmed: string): boolean {
  return (
    trimmed.length < 10 ||
    NONSENSE_OR_GIBBERISH_RE.test(trimmed) ||
    REPEATED_CHAR_RE.test(trimmed) ||
    hasMixedAlphanumericGibberish(trimmed)
  );
}

const INVALID_REQUEST: SuitabilityResult = {
  isSuitable: false,
  route: 'rti',
  headline: 'This does not look like a valid RTI information request.',
  explanation:
    'Please describe the specific government records, budgets, approvals, orders, or data you want, along with the concerned department or time period. Random chatter, jokes, or garbled text cannot be routed to a Public Information Officer.',
};

export function evaluateSuitability(
  rawQuestion: string,
  intent: IntentSignals
): SuitabilityResult {
  const trimmed = rawQuestion.trim();
  const lower = trimmed.toLowerCase();

  const offensiveTerms = findOffensiveTerms(trimmed);
  if (offensiveTerms.length > 0) {
    return {
      isSuitable: false,
      route: 'rti',
      headline: 'Please remove offensive language from your request.',
      explanation: offensiveLanguageMessage(offensiveTerms),
    };
  }

  const segments = segmentRequest(trimmed);
  const rtiSegments = segments.filter((s) => s.kind === 'rti');
  const grievanceSegments = segments.filter((s) => s.kind === 'grievance');
  const contextSegments = segments.filter((s) => s.kind === 'context');

  // Mixed: some sentences ask for records, others ask for action.
  if (rtiSegments.length > 0 && grievanceSegments.length > 0) {
    const grievancePortion = joinSegments(grievanceSegments);
    const rtiPortion = joinSegments(segments.filter((s) => s.kind !== 'grievance'));
    const contact = findGrievanceContact(grievancePortion, intent);
    const grievanceIntent = analyzeIntent(grievancePortion);

    if (isNonsense(joinSegments(rtiSegments))) {
      return INVALID_REQUEST;
    }

    return {
      isSuitable: false,
      route: 'mixed',
      headline: 'Part of this is a grievance, and part is an RTI request.',
      explanation:
        'An RTI can only obtain existing records. The grievance part below asks the government to act (repair, fix, or resolve something), which a Public Information Officer cannot do. Remove it to continue with the RTI part, and take the grievance to the office shown.',
      grievanceGuidance: {
        portalName: portalNameFor(contact),
        portalUrl: GRIEVANCE_PORTAL_URL,
        reframeSuggestion: buildReframeSuggestion(grievancePortion, { ...grievanceIntent, period: grievanceIntent.period ?? intent.period, language: intent.language }),
        contact,
      },
      segments,
      rtiPortion,
      grievancePortion,
    };
  }

  // Grievance only: nothing in the request asks for records.
  if (grievanceSegments.length > 0) {
    const contact = findGrievanceContact(trimmed, intent);
    return {
      isSuitable: false,
      route: 'grievance',
      headline: 'Looks like a grievance or repair request — not an RTI.',
      explanation:
        'Under the RTI Act, 2005, Public Information Officers can only supply existing official records, budgets, contracts, or logs — they cannot order repairs or resolve service complaints. Use a grievance portal to get the issue fixed, or reframe your question to ask for official maintenance records.',
      grievanceGuidance: {
        portalName: portalNameFor(contact),
        portalUrl: GRIEVANCE_PORTAL_URL,
        reframeSuggestion: buildReframeSuggestion(trimmed, intent),
        contact,
      },
      segments,
      grievancePortion: joinSegments(grievanceSegments),
      rtiPortion: joinSegments(contextSegments) || undefined,
    };
  }

  const hasDomainSignal =
    intent.level !== 'Unknown' ||
    intent.tags.length > 0 ||
    PUBLIC_DOMAIN_MARKERS.some((m) => containsTerm(lower, m));
  const hasRecordSignal = rtiSegments.length > 0;

  if (isNonsense(trimmed) || (!hasRecordSignal && !hasDomainSignal)) {
    return INVALID_REQUEST;
  }

  return {
    isSuitable: true,
    route: 'rti',
    headline: 'Yes — this can be answered through RTI.',
    explanation:
      'Your question seeks identifiable public records, expenditure figures, approvals, or official data held by a Public Authority under Section 2(f) and Section 6 of the RTI Act, 2005.',
  };
}
