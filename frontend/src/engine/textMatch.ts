/**
 * Shared term matching for the deterministic engines.
 * Keep in sync with backend/app/services/rules.py → contains_term.
 *
 * Latin-script terms match on word boundaries, so "fir" does not fire inside
 * "first" and "ward" does not fire inside "towards". Each call says which
 * suffixes may follow the term ("s|es" for nouns, more for verbs).
 * Devanagari and Kannada terms use substring matching, because those scripts
 * attach case endings directly to the word (e.g. "ಮಾಹಿತಿಯನ್ನು").
 */

const ASCII_ONLY_RE = /^[\x20-\x7E]+$/;

export const NOUN_SUFFIXES = '(?:s|es)?';
export const WORD_FORM_SUFFIXES = '(?:s|es|ed|d|ing)?';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const patternCache = new Map<string, RegExp>();

export function containsTerm(
  lowerText: string,
  term: string,
  suffixes: string = NOUN_SUFFIXES
): boolean {
  const lowerTerm = term.toLowerCase();
  if (!ASCII_ONLY_RE.test(lowerTerm)) {
    return lowerText.includes(lowerTerm);
  }
  const key = `${suffixes}::${lowerTerm}`;
  let pattern = patternCache.get(key);
  if (!pattern) {
    pattern = new RegExp(
      `(?:^|[^a-z0-9])${escapeRegExp(lowerTerm)}${suffixes}(?![a-z0-9])`
    );
    patternCache.set(key, pattern);
  }
  return pattern.test(lowerText);
}

export function matchedTerms(
  lowerText: string,
  terms: readonly string[],
  suffixes: string = NOUN_SUFFIXES
): string[] {
  return terms.filter((term) => containsTerm(lowerText, term, suffixes));
}
