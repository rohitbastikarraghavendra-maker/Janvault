import { getAuthorityById } from '../data/authorities';
import type { IntentSignals, QualityCheckItem } from '../types/rti';

const REQUEST_VERB_TERMS = [
  'request',
  'provide',
  'furnish',
  'supply',
  'seek',
  'seeking',
  'share',
  'disclose',
  'inspect',
  'inspection',
];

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
  'documents',
  'document',
  'report',
  'reports',
  'audit',
  'logs',
  'contract',
  'contracts',
  'tender',
  'tenders',
  'statement',
  'sanction',
  'outlay',
  'notings',
];

const BARE_DEMAND_RE =
  /\b(why did you|why are you|please fix|fix this|fix the|fix immediately|repair immediately|solve my problem|solve this problem|complaint against|take action against|refund my|pay compensation)\b/i;

const GIBBERISH_OR_PLACEHOLDER_RE =
  /\b(asdf\w*|qwerty\w*|zxcvbn\w*|lorem\s+ipsum|blah+|foobar|test123|random\s+(text|info|information|words|stuff)|gibberish)\b/i;

const REPEATED_CHAR_SPAM_RE = /([^-\s=])\1{8,}/;

// Valid abbreviations/domains where '.' may precede characters without a space
const ALLOWED_DOTTED_RE =
  /^(rs\.|dr\.|mr\.|ms\.|mrs\.|shri\.|smt\.|no\.|sec\.|e\.g\.|i\.e\.|etc\.|vs\.|rtionline\.gov\.in|pgportal\.gov\.in|\d+\.\d+)$/i;

// Legitimate mixed alphanumeric tokens in RTI letters
const ALLOWED_ALPHANUM_RE =
  /^(\d+(st|nd|rd|th)|covid-?19|rti\/\d{4}\/\d+|[A-Z]{2,6}-\d{1,5}|[A-Z]\.[A-Z]\.\d+)$/i;

const KNOWN_ZERO_VOWEL_ACRONYMS = new Set([
  'pwd',
  'ltd',
  'pvt',
  'gst',
  'rbi',
  'ugc',
  'iit',
  'nit',
  'bpl',
  'rti',
  'pio',
  'faa',
  'mcd',
  'ndmc',
  'dghs',
  'cdsco',
  'cpio',
  'spio',
  'txt',
  'pdf',
  'jpg',
  'png',
  'rs',
  'st',
  'nd',
  'rd',
  'th',
  'mr',
  'ms',
  'dr',
  'smt',
  'shri',
]);

// Real English/Indian words containing 4+ consecutive consonants
const ALLOWED_CONSONANT_CLUSTER_WORDS = new Set([
  'infrastructure',
  'construction',
  'constructions',
  'district',
  'districts',
  'contract',
  'contracts',
  'contractor',
  'contractors',
  'extract',
  'extracts',
  'abstract',
  'instruct',
  'instructions',
  'strength',
  'strengths',
  'length',
  'lengths',
  'month',
  'months',
  'right',
  'rights',
  'light',
  'lights',
  'streetlight',
  'streetlights',
  'through',
  'brought',
  'thought',
  'although',
  'dispatch',
  'dispatched',
  'withheld',
  'withdraw',
  'background',
  'english',
  'shastri',
  'transport',
  'expenditure',
  'hundred',
  'electronics',
  'central',
  'bengaluru',
  'maharashtra',
  'swachh',
  'panchayat',
]);

const UNLIKELY_BIGRAMS_RE =
  /(qx|qz|jq|zx|xj|vq|wq|kx|zq|vx|bx|cx|dx|fx|gx|hx|jx|mx|px|sx|wx|^hv|^zv|^qv|^xw|^qk)/i;

const BOILERPLATE_PREFIXES = [
  'to,',
  'the central public information officer',
  'the state public information officer',
  'subject:',
  'i, the undersigned',
  'under section 6',
  'i am a citizen of india',
  'please provide the information',
  'applicant:',
  'date:',
];

const POINT_RECORD_TERMS = [
  ...RECORD_SEEKING_TERMS,
  'allocation',
  'allocations',
  'disbursement',
  'breakup',
  'institution',
  'institutions',
  'unit',
  'units',
  'equipment',
  'supplies',
  'salaries',
  'certificate',
  'certificates',
  'inspection',
  'maintenance',
  'scheme',
  'schemes',
  'order',
  'orders',
  'work order',
  'vendor',
  'balance',
  'balances',
  'authority',
  'appellant',
  'section 19',
  'date',
  'dates',
  'data',
  'status',
  'accounts',
];

function extractDomainTerms(
  intent: IntentSignals,
  authorityName?: string
): string[] {
  const combined = `${intent.subject} ${intent.tags.join(' ')} ${authorityName ?? ''}`.toLowerCase();
  const words = combined.match(/[a-z0-9]{4,}|[\u0904-\u0939]{3,}/g) ?? [];
  const stop = new Set([
    'with',
    'from',
    'that',
    'this',
    'have',
    'during',
    'central',
    'state',
    'govt',
    'government',
    'department',
    'ministry',
    'family',
    'welfare',
    'public',
  ]);
  return Array.from(new Set(words.filter((w) => !stop.has(w))));
}

function findGibberishToken(trimmed: string): string | null {
  const rawTokens = trimmed.split(/\s+/);

  for (const rawToken of rawTokens) {
    const clean = rawToken.replace(/^[,;:"'`]+|[,;:"'`!?]+$/g, '');
    if (!clean) continue;

    // Catch missing space after period like "2024-25.2evgrqo4" or "period.randomword"
    if (
      clean.includes('.') &&
      !ALLOWED_DOTTED_RE.test(clean) &&
      !/^\d+\.$/.test(clean) &&
      !/\.$/.test(clean)
    ) {
      const dotParts = clean.split('.').filter(Boolean);
      if (
        dotParts.length >= 2 &&
        !/^(gov|nic|org|com|in|edu)$/i.test(dotParts[dotParts.length - 1])
      ) {
        return clean;
      }
    }

    const subTokens = clean.split(/[./\\]+/).filter(Boolean);
    for (const sub of subTokens) {
      // Skip pure Devanagari / Unicode tokens or pure numbers/dates
      if (/^[\u0900-\u097F]+$/.test(sub)) continue;
      if (/^[\d\-–(),/]+$/.test(sub)) continue;
      if (/^\d+\([a-z0-9]+\)$/i.test(sub)) continue;

      const stripped = sub.replace(/^\((.+)\)$/, '$1').replace(/^\[(.+)\]$/, '$1');
      if (!stripped) continue;

      // Mixed letters + digits (e.g. "2evgrqo4", "hvtoii2iq4rhlviu", "3g1oc")
      const hasLetter = /[a-zA-Z]/.test(stripped);
      const hasDigit = /\d/.test(stripped);
      if (hasLetter && hasDigit) {
        if (
          !ALLOWED_ALPHANUM_RE.test(stripped) &&
          !/^\d+\([a-z0-9]+\)$/i.test(stripped)
        ) {
          return stripped;
        }
        continue;
      }

      // Pure ASCII word checks
      if (/^[a-zA-Z]+$/.test(stripped)) {
        const lower = stripped.toLowerCase();

        // 3+ letters with zero vowels (excluding known acronyms)
        if (
          lower.length >= 3 &&
          !/[aeiouy]/.test(lower) &&
          !KNOWN_ZERO_VOWEL_ACRONYMS.has(lower)
        ) {
          return stripped;
        }

        // 'q' not followed by 'u' (outside uppercase acronyms)
        if (/q(?!u)/i.test(lower) && stripped !== stripped.toUpperCase()) {
          return stripped;
        }

        // 4+ consecutive consonants (excluding allowlisted real words)
        if (
          /[bcdfghjklmnpqrstvwxz]{4,}/i.test(lower) &&
          !ALLOWED_CONSONANT_CLUSTER_WORDS.has(lower) &&
          stripped !== stripped.toUpperCase()
        ) {
          return stripped;
        }

        // Unlikely keyboard/random bigrams
        if (
          lower.length >= 4 &&
          UNLIKELY_BIGRAMS_RE.test(lower) &&
          stripped !== stripped.toUpperCase()
        ) {
          return stripped;
        }
      }
    }
  }

  return null;
}

function findContentIntegrityIssue(
  trimmed: string,
  intent: IntentSignals,
  authorityName?: string
): string | null {
  if (REPEATED_CHAR_SPAM_RE.test(trimmed)) {
    return 'Draft contains repeated-character spam. Remove non-meaningful characters.';
  }
  if (GIBBERISH_OR_PLACEHOLDER_RE.test(trimmed)) {
    return 'Draft contains placeholder or gibberish text. Replace it with clear official record details.';
  }

  const badToken = findGibberishToken(trimmed);
  if (badToken) {
    return `Unrecognized or garbled text detected ("${badToken}"). Remove random characters and keep wording clear.`;
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  // Reject stray text appended after the Date: closing line
  const dateIdx = lines.findIndex((line) => /^date\s*:/i.test(line));
  if (dateIdx !== -1 && dateIdx < lines.length - 1) {
    return 'Remove stray text added after the Date closing line.';
  }

  // Validate every numbered RTI point (1., 2., ...)
  const numberedLines = lines.filter((line) => /^\d+[.)]\s*/.test(line));
  for (const line of numberedLines) {
    const body = line.replace(/^\d+[.)]\s*/, '').trim();
    const lowerBody = body.toLowerCase();
    if (body.length < 15) {
      return `Point "${line}" is too short or vague. Specify the exact record or period requested.`;
    }
    const hasPointRecordTerm = POINT_RECORD_TERMS.some((term) =>
      lowerBody.includes(term)
    );
    if (!hasPointRecordTerm) {
      return `Point "${line.slice(0, 48)}..." does not clearly specify an official record, copy, statement, or data item.`;
    }
  }

  // Validate unnumbered extra lines added outside the standard letter header/address/footer
  const addressLower = (authorityName ?? '').toLowerCase();
  const domainTerms = extractDomainTerms(intent, authorityName);
  const hasAnyDomainRelevance =
    domainTerms.length === 0 ||
    domainTerms.some((term) => trimmed.toLowerCase().includes(term));

  if (!hasAnyDomainRelevance) {
    return 'Draft text does not reference your subject or Public Authority. Keep the request focused on the target records.';
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lowerLine = line.toLowerCase();
    if (/^\d+[.)]\s*/.test(line)) continue;
    if (BOILERPLATE_PREFIXES.some((prefix) => lowerLine.startsWith(prefix))) continue;
    const subjectIdx = lines.findIndex((l) => /^subject\s*:/i.test(l));
    if (subjectIdx !== -1 && i < subjectIdx) continue;
    if (addressLower && lowerLine.includes(addressLower)) continue;

    const hasRecordOrDomain =
      POINT_RECORD_TERMS.some((t) => lowerLine.includes(t)) &&
      REQUEST_VERB_TERMS.some((v) => lowerLine.includes(v));
    const isDomainLine =
      line.length >= 20 &&
      POINT_RECORD_TERMS.some((t) => lowerLine.includes(t)) &&
      domainTerms.some((d) => lowerLine.includes(d));

    if (!hasRecordOrDomain && !isDomainLine) {
      return `Unrelated or non-record text detected ("${line.slice(
        0,
        45
      )}"). Keep every line focused on specific records under Section 6.`;
    }
  }

  return null;
}

export function runQualityChecks(params: {
  selectedAuthorityId?: string;
  intent: IntentSignals;
  draftText: string;
}): QualityCheckItem[] {
  const { selectedAuthorityId, intent, draftText } = params;
  const trimmed = draftText.trim();
  const lower = trimmed.toLowerCase();

  const authority = getAuthorityById(selectedAuthorityId);
  const authorityExists = Boolean(selectedAuthorityId && authority);
  const jurisdictionDetermined = intent.level === 'Central' || intent.level === 'State';

  const hasRequestVerb = REQUEST_VERB_TERMS.some((verb) => lower.includes(verb));
  const hasRecordTerm = RECORD_SEEKING_TERMS.some((term) => lower.includes(term));
  const hasBareDemand = BARE_DEMAND_RE.test(trimmed);
  const clearlyAsksInformation = hasRequestVerb && hasRecordTerm && !hasBareDemand;

  const hasPeriodOrYear =
    Boolean(intent.period) || /\b20\d{2}(\s*[-–]\s*\d{2,4})?\b/.test(trimmed);
  const hasNumberedPoints = /(^|\n)\s*1\./.test(trimmed) && /(^|\n)\s*2\./.test(trimmed);
  const integrityIssue =
    trimmed.length >= 120
      ? findContentIntegrityIssue(trimmed, intent, authority?.name)
      : null;

  const specificEnough =
    trimmed.length >= 120 &&
    (hasPeriodOrYear || hasNumberedPoints) &&
    integrityIssue === null;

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
        : 'Use formal request wording for specific records, budgets, copies, or approvals without repair demands or complaints.',
    },
    {
      id: 'specificity',
      title: 'Specific enough to act on',
      description: 'Includes clear scope (>= 120 characters), coherent points, and timeframe.',
      passed: specificEnough,
      fixHint: specificEnough
        ? undefined
        : integrityIssue ??
          'Include a specific year/period or numbered record points (at least 120 characters).',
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
