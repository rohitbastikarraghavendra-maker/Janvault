import type { IntentSignals, QualityCheckItem } from '../types/rti';
import { findOffensiveTerms, offensiveLanguageMessage } from './moderation';

/** True when most letters are Devanagari or Kannada (e.g. a translated draft). */
export function isIndicScriptText(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return false;
  const indic = letters.filter((ch) => /[ऀ-ॿಀ-೿]/.test(ch)).length;
  return indic / letters.length > 0.5;
}

const GIBBERISH_OR_PLACEHOLDER_RE =
  /\b(asdf\w*|qwerty\w*|zxcvbn\w*|lorem\s+ipsum|blah+|foobar|test123|random\s+(text|info|information|words|stuff)|gibberish)\b/i;

const REPEATED_CHAR_SPAM_RE = /([^-\s=])\1{8,}/;

// Valid abbreviations/domains where '.' may precede characters without a space
const ALLOWED_DOTTED_RE =
  /^(rs\.|dr\.|mr\.|ms\.|mrs\.|shri\.|smt\.|no\.|sec\.|e\.g\.|i\.e\.|etc\.|vs\.|rtionline\.gov\.in|pgportal\.gov\.in|\d+(?:\.\d+)+)$/i;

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

// Consonant clusters that occur in ordinary English words
const ENGLISH_CLUSTER_RE = /ngths?|ghts?|tch|sch|chr|phr|thr|shr|str|spr|scr|spl|nds|nts|rds|rts|lds|lts|cts|pts|sts|mps|nks|rths?|ncts?/g;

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

export function findGibberishToken(trimmed: string): string | null {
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
      // Skip pure Devanagari / Kannada tokens or pure numbers/dates
      if (/^[\u0900-\u097F\u0C80-\u0CFF]+$/.test(sub)) continue;
      if (/^[\d\-–(),/]+$/.test(sub)) continue;
      if (/^\d+\([a-z0-9]+\)$/i.test(sub)) continue;

      const bracketless = sub.replace(/^\((.+)\)$/, '$1').replace(/^\[(.+)\]$/, '$1');
      // Number-word compounds ("30-day", "5-year") are checked by their word part only.
      const stripped = bracketless.replace(/^\d+[-–]([a-zA-Z]+)$/, '$1');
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

        // 3+ letters with zero vowels (excluding known acronyms and short all-capitals
        // acronyms such as CCTV, BBMP or PWD)
        const isShortAcronym = stripped.length <= 6 && stripped === stripped.toUpperCase();
        if (
          lower.length >= 3 &&
          !/[aeiouy]/.test(lower) &&
          !KNOWN_ZERO_VOWEL_ACRONYMS.has(lower) &&
          !isShortAcronym
        ) {
          return stripped;
        }

        // 'q' not followed by 'u' (outside uppercase acronyms)
        if (/q(?!u)/i.test(lower) && stripped !== stripped.toUpperCase()) {
          return stripped;
        }

        // 4+ consecutive consonants (excluding allowlisted real words). Common English
        // clusters (ght, tch, str, ngth, -nts …) are collapsed first so plurals such as
        // "thoughts", "nights", or "weights" are not mistaken for gibberish.
        if (
          /[bcdfghjklmnpqrstvwxz]{4,}/i.test(lower.replace(ENGLISH_CLUSTER_RE, 'a')) &&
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

/**
 * The only pre-filing check: the application must be free of offensive words and garbled text.
 * (Authority, jurisdiction, wording, specificity and length are no longer checked.)
 * Keep in sync with run_quality_checks in backend/app/services/rules.py.
 */
export function runQualityChecks(params: {
  selectedAuthorityId?: string;
  intent: IntentSignals;
  draftText: string;
}): QualityCheckItem[] {
  const trimmed = params.draftText.trim();
  const review = reviewDraftContent(trimmed);
  const offensive = review.offensiveTerms.length > 0;
  const passed = trimmed.length > 0 && !offensive && !review.gibberishToken;

  return [
    {
      id: 'content',
      title: 'Polite and readable',
      description: 'Free of offensive or abusive words and garbled text.',
      passed,
      fixHint: passed
        ? undefined
        : offensive
          ? offensiveLanguageMessage(review.offensiveTerms)
          : review.gibberishToken
            ? `Remove garbled or meaningless text ("${review.gibberishToken}").`
            : 'The draft is empty. Write the information you are asking for.',
    },
  ];
}

export interface DraftContentReview {
  offensiveTerms: string[];
  gibberishToken: string | null;
}

/** Quick check run when the citizen clicks Next on the draft: abusive words and garbled text. */
export function reviewDraftContent(draftText: string): DraftContentReview {
  const trimmed = draftText.trim();
  const spam = trimmed.match(REPEATED_CHAR_SPAM_RE)?.[0];
  const placeholder = trimmed.match(GIBBERISH_OR_PLACEHOLDER_RE)?.[0];
  return {
    offensiveTerms: findOffensiveTerms(trimmed),
    gibberishToken: spam ?? placeholder ?? findGibberishToken(trimmed),
  };
}
