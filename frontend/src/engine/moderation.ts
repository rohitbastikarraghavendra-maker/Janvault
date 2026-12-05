/**
 * Offensive / abusive language detection for intake and draft review.
 * Keep in sync with backend/app/services/rules.py → OFFENSIVE_TERMS.
 *
 * Public Information Officers may decline applications that use abusive language,
 * so the citizen is asked to remove it before continuing. The list is deliberately
 * conservative: words with common innocent meanings (e.g. "dog", "ass", "ನಾಯಿ") are
 * left out to avoid flagging legitimate requests.
 */
import { containsTerm, WORD_FORM_SUFFIXES } from './textMatch';

const OFFENSIVE_TERMS: readonly string[] = [
  // English
  'fuck',
  'fucking',
  'fucker',
  'motherfucker',
  'shit',
  'bullshit',
  'bitch',
  'bastard',
  'asshole',
  'cunt',
  'slut',
  'whore',
  'scumbag',
  'dickhead',
  // Hindi (romanized)
  'chutiya',
  'chutiye',
  'madarchod',
  'maderchod',
  'behenchod',
  'bhenchod',
  'bhosdike',
  'bhosdi',
  'gandu',
  'harami',
  'haramkhor',
  'randi',
  'kamina',
  'kamine',
  'lavde',
  'lund',
  // Hindi (Devanagari)
  'चूतिया',
  'चुतिया',
  'मादरचोद',
  'बहनचोद',
  'भोसड़ी',
  'गांडू',
  'हरामी',
  'हरामखोर',
  'रंडी',
  'कमीना',
  'कमीने',
  // Kannada
  'ಸೂಳೆ',
  'ಸೂಳೆಮಗ',
  'ಬೋಳಿಮಗ',
  'ಬೇವರ್ಸಿ',
  'ಹಲ್ಕಾ',
  'ಲೋಫರ್',
  'ತಿಕ',
];

/** Masked spellings such as "f*ck", "f**k", "sh!t", "b!tch". */
const MASKED_PATTERNS: readonly { pattern: RegExp; label: string }[] = [
  { pattern: /\bf[*@#!$%]+c?k(ing|er|ed)?\b/i, label: 'f***' },
  { pattern: /\bf[u*@#!$%]{1,2}[c*]k(ing|er|ed)?\b/i, label: 'f***' },
  { pattern: /\bsh[*@#!$%1i]t\b/i, label: 'sh*t' },
  { pattern: /\bb[*@#!$%1i]tch\b/i, label: 'b*tch' },
];

/** Returns the offensive words found in the text (deduplicated, in list order). */
export function findOffensiveTerms(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  for (const term of OFFENSIVE_TERMS) {
    if (containsTerm(lower, term, WORD_FORM_SUFFIXES)) {
      found.add(term);
    }
  }
  for (const { pattern, label } of MASKED_PATTERNS) {
    const match = text.match(pattern);
    // Only masked spellings here; plain spellings are already caught above.
    if (match && /[^a-z]/i.test(match[0])) {
      found.add(label);
    }
  }
  return Array.from(found);
}

export function offensiveLanguageMessage(terms: string[]): string {
  const quoted = terms.map((t) => `"${t}"`).join(', ');
  return `Remove offensive or abusive language (${quoted}). Public Information Officers can decline applications that use abusive words — keep the request polite and factual.`;
}
