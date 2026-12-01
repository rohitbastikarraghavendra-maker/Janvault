import type { IntentSignals, JurisdictionLevel } from '../types/rti';

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LATIN_WORD_RE = /[A-Za-z]/;
const FINANCIAL_YEAR_RE = /\b(20\d{2}\s*[-–]\s*\d{2,4})\b/;
const YEAR_RE = /\b(202[0-9])\b/;

const STATE_PATTERNS: { state: string; patterns: string[] }[] = [
  { state: 'Karnataka', patterns: ['karnataka', 'bengaluru', 'bangalore', 'mysuru', 'mysore'] },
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
];

const GRIEVANCE_TRIGGERS = [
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

const RECORD_TRIGGERS = [
  'how much',
  'spend',
  'spent',
  'expenditure',
  'budget',
  'approvals',
  'approval',
  'clearances',
  'clearance',
  'copy of',
  'list of',
  'provide',
  'records',
  'data',
  'audit',
  'report',
  'sanctioned',
  'allocated',
  'procurement',
  'tender',
];

export function detectLanguage(text: string): 'en' | 'hi' | 'mixed' {
  const hasDevanagari = DEVANAGARI_RE.test(text);
  const hasLatin = LATIN_WORD_RE.test(text);
  if (hasDevanagari && hasLatin) return 'mixed';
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
  if (lower.includes('past year') || lower.includes('last year')) {
    return 'past year';
  }
  return undefined;
}

export function detectStateName(lower: string): string | undefined {
  for (const entry of STATE_PATTERNS) {
    if (entry.patterns.some((pat) => lower.includes(pat))) {
      // Avoid classifying central Delhi offices (e.g., Central Government in New Delhi) as Delhi state
      if (entry.state === 'Delhi' && (lower.includes('central government') || lower.includes('ministry'))) {
        continue;
      }
      return entry.state;
    }
  }
  return undefined;
}

export function analyzeIntent(rawQuestion: string): IntentSignals {
  const trimmed = rawQuestion.trim();
  const lower = trimmed.toLowerCase();
  const language = detectLanguage(trimmed);
  const period = extractPeriod(trimmed);
  const stateName = detectStateName(lower);

  const hasStateLocalTerm = STATE_LOCAL_TERMS.some(
    (term) => lower.includes(term) || trimmed.includes(term)
  );
  const hasCentralTerm = CENTRAL_TERMS.some((term) => lower.includes(term));

  let level: JurisdictionLevel = 'Unknown';
  if (stateName || (hasStateLocalTerm && !hasCentralTerm)) {
    level = 'State';
  } else if (hasCentralTerm) {
    level = 'Central';
  } else if (hasStateLocalTerm) {
    level = 'State';
  }

  const grievanceHits = GRIEVANCE_TRIGGERS.filter(
    (term) => lower.includes(term) || trimmed.includes(term)
  ).length;
  const recordHits = RECORD_TRIGGERS.filter((term) => lower.includes(term)).length;
  const isActionOrRepairRequest = grievanceHits > 0 && grievanceHits >= recordHits;

  const tags: string[] = [];
  if (level === 'Central') tags.push('Central govt');
  if (level === 'State') tags.push(stateName ? `State govt · ${stateName}` : 'State govt');

  if (lower.includes('health') || lower.includes('hospital') || lower.includes('medical')) {
    tags.push('Health');
  } else if (
    lower.includes('streetlight') ||
    lower.includes('street light') ||
    trimmed.includes('स्ट्रीट लाइट') ||
    trimmed.includes('नगर निगम') ||
    lower.includes('municipal')
  ) {
    tags.push('Civic infrastructure');
  } else if (lower.includes('railway') || lower.includes('train')) {
    tags.push('Railways');
  } else if (lower.includes('highway') || lower.includes('road') || lower.includes('pwd')) {
    tags.push('Roads & Highways');
  } else if (lower.includes('education') || lower.includes('ugc') || lower.includes('cbse')) {
    tags.push('Education');
  } else if (lower.includes('finance') || lower.includes('gst') || lower.includes('tax')) {
    tags.push('Finance');
  }

  if (lower.includes('spend') || lower.includes('expenditure') || lower.includes('budget')) {
    tags.push('Expenditure');
  }
  if (lower.includes('procurement') || lower.includes('tender')) {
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
    lower.includes('streetlight') ||
    lower.includes('street light')
  ) {
    subject = 'Municipal streetlight maintenance, repair logs, and expenditure';
  } else if (subject.length > 90) {
    subject = `${subject.slice(0, 87).trimEnd()}...`;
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
