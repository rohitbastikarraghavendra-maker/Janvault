import type { IntentSignals, JurisdictionLevel } from '../types/rti';
import {
  GRIEVANCE_MARKERS,
  RECORD_PHRASES_WITH_GRIEVANCE_WORDS,
  RTI_RECORD_MARKERS,
} from './signals';
import { containsTerm, matchedTerms, WORD_FORM_SUFFIXES } from './textMatch';

const DEVANAGARI_RE = /[ऀ-ॿ]/;
const KANNADA_RE = /[ಀ-೿]/;
const LATIN_WORD_RE = /[A-Za-z]/;
const FINANCIAL_YEAR_RE = /\b(20\d{2}\s*[-–]\s*\d{2,4})\b/;
const YEAR_RE = /\b(202[0-9])\b/;

const STATE_PATTERNS: { state: string; patterns: string[] }[] = [
  {
    state: 'Karnataka',
    patterns: ['karnataka', 'bengaluru', 'bangalore', 'mysuru', 'mysore', 'bbmp', 'bescom', 'ಕರ್ನಾಟಕ', 'ಬೆಂಗಳೂರು', 'ಮೈಸೂರು'],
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
  'नगर निगम',
  'municipality',
  'municipal',
  'ward',
  'panchayat',
  'pwd',
  'state highway',
  'state health',
  'street light',
  'streetlight',
  'स्ट्रीट लाइट',
  'ration',
  'police',
  'electricity',
  'land record',
  'tahsildar',
  'राशन',
  'पुलिस',
  'बिजली',
  'ಪಾಲಿಕೆ',
  'ಬೀದಿ ದೀಪ',
  'ಪಂಚಾಯಿತಿ',
  'ವಾರ್ಡ್',
  'ಪಡಿತರ',
  'ಪೊಲೀಸ್',
  'ವಿದ್ಯುತ್',
  'ಪಹಣಿ',
  'ತಹಶೀಲ್ದಾರ್',
];

const CENTRAL_TERMS = [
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
  'ಕೇಂದ್ರ ಸರ್ಕಾರ',
  'केंद्र सरकार',
];

interface TopicRule {
  tag: string;
  terms: string[];
}

/** First matching rule wins, so order from most to least specific. */
const TOPIC_RULES: TopicRule[] = [
  { tag: 'Health', terms: ['health', 'hospital', 'medical', 'ಆಸ್ಪತ್ರೆ', 'अस्पताल'] },
  {
    tag: 'Civic infrastructure',
    terms: ['streetlight', 'street light', 'स्ट्रीट लाइट', 'नगर निगम', 'municipal', 'ward', 'bbmp', 'ಬೀದಿ ದೀಪ', 'ಪಾಲಿಕೆ'],
  },
  { tag: 'Public distribution', terms: ['ration', 'pds', 'fair price shop', 'राशन', 'ಪಡಿತರ'] },
  { tag: 'Police', terms: ['police', 'fir', 'पुलिस', 'ಪೊಲೀಸ್'] },
  { tag: 'Electricity', terms: ['electricity', 'power cut', 'transformer', 'बिजली', 'ವಿದ್ಯುತ್'] },
  { tag: 'Land records', terms: ['land record', 'khata', 'mutation', 'survey number', 'ಪಹಣಿ', 'खसरा'] },
  { tag: 'Provident fund', terms: ['provident fund', 'epf', 'epfo', 'uan'] },
  { tag: 'Railways', terms: ['railway', 'train'] },
  { tag: 'Roads & Highways', terms: ['highway', 'road', 'pwd', 'ರಸ್ತೆ'] },
  { tag: 'Education', terms: ['education', 'ugc', 'cbse', 'school', 'ಶಾಲೆ'] },
  { tag: 'Finance', terms: ['finance', 'gst', 'tax'] },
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
  if (text.includes('पिछले तीन महीने')) {
    return 'पिछले तीन महीने';
  }
  if (text.includes('ಕಳೆದ ಮೂರು ತಿಂಗಳ')) {
    return 'ಕಳೆದ ಮೂರು ತಿಂಗಳು';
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

  const signals = countSignals(lower);
  const isActionOrRepairRequest =
    signals.grievance.length > 0 && signals.grievance.length >= signals.record.length;

  const tags: string[] = [];
  if (level === 'Central') tags.push('Central govt');
  if (level === 'State') tags.push(stateName ? `State govt · ${stateName}` : 'State govt');

  const topic = TOPIC_RULES.find((rule) => rule.terms.some((term) => containsTerm(lower, term)));
  if (topic) tags.push(topic.tag);

  if (containsTerm(lower, 'spend', WORD_FORM_SUFFIXES) || lower.includes('expenditure') || lower.includes('budget') || trimmed.includes('ವೆಚ್ಚ') || trimmed.includes('खर्च')) {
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
  } else if (
    trimmed.includes('स्ट्रीट लाइट') ||
    trimmed.includes('ಬೀದಿ ದೀಪ') ||
    lower.includes('streetlight') ||
    lower.includes('street light')
  ) {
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
