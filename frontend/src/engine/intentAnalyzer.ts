import type { IntentSignals, JurisdictionLevel } from '../types/rti';
import {
  GRIEVANCE_MARKERS,
  RECORD_PHRASES_WITH_GRIEVANCE_WORDS,
  RTI_RECORD_MARKERS,
} from './signals';
import { containsTerm, matchedTerms, WORD_FORM_SUFFIXES } from './textMatch';
import { AUTHORITIES, GENERIC_TOPIC, TOPIC_RULES } from '../data/registry.generated';

const DEVANAGARI_RE = /[ऀ-ॿ]/;
const KANNADA_RE = /[ಀ-೿]/;
const LATIN_WORD_RE = /[A-Za-z]/;
const FINANCIAL_YEAR_RE = /\b(20\d{2}\s*[-–]\s*\d{2,4})\b/;
const YEAR_RE = /\b(202[0-9])\b/;

const STATE_PATTERNS: { state: string; patterns: string[] }[] = [
  {
    state: 'Karnataka',
    patterns: ['karnataka', 'bengaluru', 'bangalore', 'mysuru', 'mysore', 'bbmp', 'bescom'],
  },
  { state: 'Maharashtra', patterns: ['maharashtra', 'mumbai', 'pune', 'nagpur'] },
  { state: 'Tamil Nadu', patterns: ['tamil nadu', 'chennai', 'madurai'] },
  { state: 'Delhi', patterns: ['delhi', 'new delhi municipal', 'ndmc', 'mcd'] },
  { state: 'Uttar Pradesh', patterns: ['uttar pradesh', 'lucknow', 'noida', 'kanpur'] },
  { state: 'Gujarat', patterns: ['gujarat', 'ahmedabad', 'surat'] },
  { state: 'Rajasthan', patterns: ['rajasthan', 'jaipur'] },
  { state: 'West Bengal', patterns: ['west bengal', 'kolkata'] },
  { state: 'Kerala', patterns: ['kerala', 'thiruvananthapuram', 'kochi'] },
  { state: 'Telangana', patterns: ['telangana', 'hyderabad'] },
];

const STATE_LOCAL_TERMS = [
  'district hospital',
  'taluk hospital',
  'nagar nigam',
  'municipality',
  'municipal',
  'ward',
  'panchayat',
  'pwd',
  'state highway',
  'state health',
  'street light',
  'streetlight',
  'ration',
  'police',
  'electricity',
  'land record',
  'tahsildar',
  'tehsildar',
  'state government',
  'gram panchayat',
  'taluk',
  'village',
  'district collector',
  'deputy commissioner',
  'rto',
  'anganwadi',
  'government school',
  'state public service commission',
  'kpsc',
  'lokayukta',
  'high court',
  'district court',
  'sub registrar',
  'bbmp',
  'bescom',
];

const CENTRAL_TERMS = [
  'government of india',
  'union government',
  'upsc',
  'aadhaar',
  'uidai',
  'irctc',
  'rbi',
  'irdai',
  'fssai',
  'cbi',
  'ncrb',
  'cag',
  'india post',
  'post office',
  'passport',
  'ministry',
  'central government',
  'central govt',
  'union',
  'aiims',
  'railways',
  'railway',
  'national highway',
  'nhai',
  'cdsco',
  'dghs',
  'ugc',
  'cbse',
  'gst',
  'income tax',
  'union budget',
  'epfo',
  'epf',
  'pf claim',
  'provident fund',
];

export function detectLanguage(text: string): 'en' | 'hi' | 'kn' | 'mixed' {
  const hasDevanagari = DEVANAGARI_RE.test(text);
  const hasKannada = KANNADA_RE.test(text);
  const hasLatin = LATIN_WORD_RE.test(text);
  const scripts = [hasDevanagari, hasKannada, hasLatin].filter(Boolean).length;
  if (scripts > 1) return 'mixed';
  if (hasKannada) return 'kn';
  if (hasDevanagari) return 'hi';
  return 'en';
}

export function extractPeriod(text: string): string | undefined {
  const fyMatch = text.match(FINANCIAL_YEAR_RE);
  if (fyMatch) return fyMatch[1].replace(/\s+/g, '');

  const yearMatch = text.match(YEAR_RE);
  if (yearMatch) return yearMatch[1];

  const lower = text.toLowerCase();
  if (lower.includes('last three months') || lower.includes('last 3 months')) {
    return 'last three months';
  }
  if (lower.includes('past year') || lower.includes('last year')) {
    return 'past year';
  }
  return undefined;
}

export function detectStateName(lower: string): string | undefined {
  for (const entry of STATE_PATTERNS) {
    if (entry.patterns.some((pat) => containsTerm(lower, pat))) {
      // Avoid classifying central Delhi offices (e.g., Central Government in New Delhi) as Delhi state
      if (entry.state === 'Delhi' && (lower.includes('central government') || lower.includes('ministry'))) {
        continue;
      }
      return entry.state;
    }
  }
  return undefined;
}

/** Counts grievance markers after masking record phrases such as "repair logs". */
export function countSignals(lower: string): { grievance: string[]; record: string[] } {
  let masked = lower;
  for (const phrase of RECORD_PHRASES_WITH_GRIEVANCE_WORDS) {
    if (containsTerm(masked, phrase)) {
      masked = masked.split(phrase).join(' ');
    }
  }
  return {
    grievance: matchedTerms(masked, GRIEVANCE_MARKERS, WORD_FORM_SUFFIXES),
    record: matchedTerms(lower, RTI_RECORD_MARKERS, WORD_FORM_SUFFIXES),
  };
}

const LEADING_FILLER_RE =
  /^(?:also|and|further(?:more)?|additionally|please|kindly|sir|madam|i\s+(?:would\s+like|want|wish|need)\s+to\s+(?:know|get|obtain|see)|i\s+request(?:\s+you)?\s+to|(?:please\s+)?(?:provide|furnish|give|share|supply|send)(?:\s+me)?(?:\s+with)?|the)\b[\s,:]*/i;

const QUANTITY_QUESTION_RE =
  /^how\s+much\s+(?:money\s+|amount\s+)?(?:did|has|have|was|were|is)\s+(?:the\s+)?.+?\s+(?:spend|spent|allocate|allocated|sanction|sanctioned|release|released)\s+(?:on|for|towards)\s+(.+)$/i;

const AMOUNT_PREFIX_RE =
  /^(?:total\s+)?(?:budget|amount|funds?|money)(?:\s+(?:sanctioned|allocated|released|spent))?(?:\s+and\s+(?:the\s+)?(?:actual\s+)?expenditure(?:\s+incurred)?)?\s+(?:on|for|towards)\s+/i;

const TRAILING_PERIOD_RE =
  /\s+(?:during|in|for|from|over|of)\s+(?:the\s+)?(?:(?:financial\s+)?year\s+|fy\s*)?(?:20\d{2}(?:\s*[-–]\s*\d{2,4})?|(?:last|past|previous)\s+\S+\s+(?:months?|years?))\b.*$/i;

/**
 * Turns a citizen's sentence into a short topic phrase for the draft
 * ("Also provide the budget sanctioned for road repair in Ward 12 during 2024-25."
 *  → "Road repair in Ward 12"). The period is extracted separately.
 */
export function deriveScope(text: string): string {
  const sentences = text
    .split(/(?<=[.?!।])(?<!\b(?:No|no|Nos|Rs|Sr|Dr|Mr|Mrs|Smt|Shri)\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const first =
    sentences.find((s) => countSignals(s.toLowerCase()).record.length > 0) ?? sentences[0] ?? text;
  let scope = first.trim().replace(/[.?!।]+$/, '');

  for (let i = 0; i < 6; i++) {
    const next = scope.replace(LEADING_FILLER_RE, '');
    if (next === scope) break;
    scope = next;
  }
  const quantity = scope.match(QUANTITY_QUESTION_RE);
  if (quantity) scope = quantity[1];
  scope = scope.replace(AMOUNT_PREFIX_RE, '').replace(TRAILING_PERIOD_RE, '').trim();

  if (scope.length > 110) {
    const cut = scope.slice(0, 110);
    scope = cut.slice(0, Math.max(cut.lastIndexOf(' '), 60)).trim().replace(/[\s,;:–-]+$/, '');
  }
  if (!scope) return text.trim().slice(0, 90);
  return scope.charAt(0).toUpperCase() + scope.slice(1);
}

export interface RankedTopic {
  tag: string;
  score: number;
  terms: string[];
}

/**
 * Topics whose terms appear in the text, best first (keep in sync with rules.py → rank_topics).
 * Each matched term scores its word count, so "old age pension" (Social welfare) outweighs
 * "pension" (Provident fund). Ties keep TOPIC_RULES order. The generic governance topic only
 * counts when nothing more specific matches.
 */
export function rankTopics(lower: string): RankedTopic[] {
  const ranked = TOPIC_RULES.map((rule, order) => {
    const terms = Array.from(new Set(rule.terms)).filter((term) => containsTerm(lower, term));
    const score = terms.reduce((sum, term) => sum + term.split(/\s+/).length, 0);
    return { tag: rule.tag, score, terms, order };
  })
    .filter((r) => r.terms.length > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ tag, score, terms }) => ({ tag, score, terms }));
  return [
    ...ranked.filter((r) => r.tag !== GENERIC_TOPIC),
    ...ranked.filter((r) => r.tag === GENERIC_TOPIC),
  ];
}

export function analyzeIntent(rawQuestion: string): IntentSignals {
  const trimmed = rawQuestion.trim();
  const lower = trimmed.toLowerCase();
  const language = detectLanguage(trimmed);
  const period = extractPeriod(trimmed);
  const stateName = detectStateName(lower);

  const hasStateLocalTerm = STATE_LOCAL_TERMS.some((term) => containsTerm(lower, term));
  const hasCentralTerm = CENTRAL_TERMS.some((term) => containsTerm(lower, term));

  let level: JurisdictionLevel = 'Unknown';
  if (stateName || (hasStateLocalTerm && !hasCentralTerm)) {
    level = 'State';
  } else if (hasCentralTerm) {
    level = 'Central';
  } else if (hasStateLocalTerm) {
    level = 'State';
  }

  const topics = rankTopics(lower);
  if (topics.length > 0) {
    // Some subjects are handled at one level only (railways, defence → Central; RTO → State),
    // wherever the citizen lives, so a city name does not make a railway question a State one.
    const levels = new Set(
      AUTHORITIES.filter((a) => a.topics.includes(topics[0].tag)).map((a) => a.level)
    );
    if (levels.size === 1) level = [...levels][0];
  } else {
    // No topic matched: authorities outside the topic list (passports → MEA) set the level
    // the same way when their own keywords match.
    const levels = new Set(
      AUTHORITIES.filter(
        (a) => a.topics.length === 0 && a.keywords.some((k) => containsTerm(lower, k))
      ).map((a) => a.level)
    );
    if (levels.size === 1) level = [...levels][0];
  }

  const signals = countSignals(lower);
  const isActionOrRepairRequest =
    signals.grievance.length > 0 && signals.grievance.length >= signals.record.length;

  const tags: string[] = [];
  if (level === 'Central') tags.push('Central govt');
  if (level === 'State') tags.push(stateName ? `State govt · ${stateName}` : 'State govt');

  if (topics.length > 0) tags.push(topics[0].tag);

  if (containsTerm(lower, 'spend', WORD_FORM_SUFFIXES) || lower.includes('expenditure') || lower.includes('budget')) {
    tags.push('Expenditure');
  }
  if (lower.includes('procurement') || containsTerm(lower, 'tender')) {
    tags.push('Procurement');
  }
  if (lower.includes('approval') || lower.includes('clearance')) {
    tags.push('Approvals');
  }
  if (period) {
    tags.push(period);
  }

  let subject = trimmed;
  if (
    lower.includes('ministry of health') &&
    (lower.includes('hospital') || lower.includes('health'))
  ) {
    subject = 'Ministry of Health government hospital expenditure';
  } else if (lower.includes('medical device') && lower.includes('procurement')) {
    subject = 'Medical device procurement, expenditure, and regulatory clearances';
  } else if (stateName === 'Karnataka' && lower.includes('hospital')) {
    subject = 'Karnataka district hospital budget allocation and expenditure';
  } else if (lower.includes('streetlight') || lower.includes('street light')) {
    subject = 'Municipal streetlight maintenance, repair logs, and expenditure';
  } else {
    subject = deriveScope(trimmed);
  }

  return {
    subject,
    level,
    stateName,
    language,
    period,
    tags: Array.from(new Set(tags)),
    isActionOrRepairRequest,
  };
}
