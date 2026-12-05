/**
 * Pulls money figures out of a PIO reply and labels them (sanctioned, released, spent …).
 * Keep in sync with backend/app/services/response_analysis.py.
 *
 * A figure is kept only when it carries a currency marker (₹, Rs., INR, rupees) or an
 * Indian unit (lakh, crore). The label comes from the words right after the amount
 * ("Rs. 42 lakh was released") or, failing that, the nearest words before it in the
 * same sentence ("expenditure incurred: Rs. 38.5 lakh"). Small amounts such as the
 * ₹10 application fee are ignored.
 */
import type {
  FinancialMetric,
  FinancialMetricKey,
  FinancialSummary,
  ResponseAssessment,
  ResponseItemAnalysis,
} from '../types/rti';

const AMOUNT_RE =
  /(₹|\brs\.?|\binr\b|\brupees\b)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*(crores?\b|cr\b\.?|lakhs?\b|lacs?\b|thousand\b)?(?:\s*\/-)?/gi;

const UNIT_VALUES: Record<string, number> = {
  crore: 1e7,
  crores: 1e7,
  cr: 1e7,
  'cr.': 1e7,
  lakh: 1e5,
  lakhs: 1e5,
  lac: 1e5,
  lacs: 1e5,
  thousand: 1e3,
};

/** Figures below this are fees or noise (the RTI fee is ₹10), not budget figures. */
const MIN_AMOUNT_INR = 1000;

const METRIC_PATTERNS: { key: Exclude<FinancialMetricKey, 'remaining' | 'unspent_released'>; re: RegExp }[] = [
  { key: 'contract', re: /\b(?:contract|tender(?:ed)?|work order|agreement)\s+(?:value|amount|price|cost)\b|\bquoted\b/gi },
  { key: 'balance', re: /\b(?:balance|unspent|unutili[sz]ed|remaining|savings?|lapsed)\b/gi },
  { key: 'expenditure', re: /\b(?:expenditure|expended|spent|utili[sz]ed|utili[sz]ation|incurred|paid|payments?)\b/gi },
  { key: 'released', re: /\b(?:released|disbursed|transferred|received)\b/gi },
  { key: 'sanctioned', re: /\b(?:sanction(?:ed)?|approved|allocat(?:ed|ion)|budget(?:ed)?|outlay|estimated cost)\b/gi },
];

export const METRIC_LABELS: Record<FinancialMetricKey, string> = {
  sanctioned: 'Sanctioned budget',
  released: 'Released amount',
  expenditure: 'Recorded expenditure',
  balance: 'Balance (as stated)',
  contract: 'Contract / work order value',
  remaining: 'Remaining sanctioned allocation',
  unspent_released: 'Released but not yet spent',
};

const METRIC_ORDER: FinancialMetricKey[] = [
  'sanctioned',
  'released',
  'expenditure',
  'remaining',
  'unspent_released',
  'balance',
  'contract',
];

export interface FoundAmount {
  amountInr: number;
  start: number;
  end: number;
  raw: string;
}

/** Every money figure in the text, in order of appearance. */
export function findAmounts(text: string): FoundAmount[] {
  const found: FoundAmount[] = [];
  for (const m of text.matchAll(AMOUNT_RE)) {
    const [raw, currency, digits, unit] = m;
    if (!currency && !unit) continue;
    const base = Number.parseFloat(digits.replace(/,/g, ''));
    if (!Number.isFinite(base)) continue;
    const unitKey = unit?.toLowerCase().trim();
    const amountInr = Math.round(base * (unitKey ? (UNIT_VALUES[unitKey] ?? 1) : 1));
    const start = (m.index ?? 0) + (raw.length - raw.trimStart().length);
    found.push({ amountInr, start, end: (m.index ?? 0) + raw.length, raw: raw.trim() });
  }
  return found;
}

/** ₹48,00,000 — Indian digit grouping, independent of the runtime's locale data. */
export function formatInr(amount: number): string {
  const negative = amount < 0;
  const digits = String(Math.round(Math.abs(amount)));
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${negative ? '-' : ''}₹${grouped}`;
}

/** ₹48 lakh, ₹1.25 crore, ₹38,500 */
export function formatInrCompact(amount: number): string {
  const trim = (n: number) => String(Number.parseFloat(n.toFixed(2)));
  if (Math.abs(amount) >= 1e7) return `₹${trim(amount / 1e7)} crore`;
  if (Math.abs(amount) >= 1e5) return `₹${trim(amount / 1e5)} lakh`;
  return formatInr(amount);
}

const AFTER_VERB_RE =
  /^\s*(?:only\s+)?(?:(?:has|have|had)\s+been\s+|was\s+|were\s+|is\s+|are\s+)?([a-z]+(?:\s+[a-z]+)?)/i;

function lastMatchIndex(re: RegExp, text: string): number {
  let index = -1;
  for (const m of text.matchAll(re)) index = m.index ?? index;
  return index;
}

function firstMatchIndex(re: RegExp, text: string): number {
  for (const m of text.matchAll(re)) return m.index ?? -1;
  return -1;
}

/** Start of the current sentence, ignoring dots in "Rs." and "No.". */
function sentenceStart(text: string, from: number, floor: number): number {
  const window = text.slice(floor, from);
  let cut = 0;
  for (const m of window.matchAll(/(?<!\b(?:rs|no|nos|sh|dr|mr|smt|shri))\.\s+|;\s*|:\s*\n|\n/gi)) {
    cut = (m.index ?? 0) + m[0].length;
  }
  return floor + cut;
}

function sentenceAround(text: string, start: number, end: number): string {
  const from = sentenceStart(text, start, Math.max(0, start - 200));
  const tail = text.slice(end, end + 160);
  const stop = tail.search(/(?<!\b(?:rs|no))\.(?:\s|$)|;|\n/i);
  return text
    .slice(from, stop === -1 ? end + tail.length : end + stop + 1)
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyAmount(text: string, amount: FoundAmount, prevEnd: number): FinancialMetricKey | null {
  // A verb straight after the figure wins: "Rs. 42 lakh was released".
  const after = AFTER_VERB_RE.exec(text.slice(amount.end, amount.end + 40))?.[1] ?? '';
  if (after) {
    for (const { key, re } of METRIC_PATTERNS) {
      if (firstMatchIndex(re, after) !== -1) return key;
    }
  }

  // Otherwise the nearest label before it, in the same sentence and after the previous figure.
  const from = Math.max(prevEnd, sentenceStart(text, amount.start, Math.max(0, amount.start - 140)));
  const before = text.slice(from, amount.start);
  if (/\bfees?\b/i.test(before.slice(-40))) return null;
  let nearest: { key: FinancialMetricKey; pos: number } | null = null;
  for (const { key, re } of METRIC_PATTERNS) {
    const pos = lastMatchIndex(re, before);
    if (pos !== -1 && (!nearest || pos > nearest.pos)) nearest = { key, pos };
  }
  return nearest?.key ?? null;
}

const STATUS_BY_ASSESSMENT: Record<ResponseAssessment, string> = {
  answered: 'Provided',
  incomplete: 'Partly provided',
  missing: 'Not provided',
  follow_up: 'Referred elsewhere',
  refused: 'Refused',
};

export function shortLabel(question: string): string {
  let label = question
    .replace(/^information regarding:\s*/i, '')
    .replace(/^(?:a\s+|the\s+)?(?:certified\s+)?(?:cop(?:y|ies)|details|list|statement)\s+of\s+(?:the\s+)?/i, '')
    .replace(/^the\s+/i, '')
    .replace(/[.?!]+$/, '')
    .trim();
  if (label.length > 70) {
    const cut = label.slice(0, 70);
    label = `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).replace(/[\s,;:–-]+$/, '')}…`;
  }
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Returns undefined when the reply contains no money figures. */
export function extractFinancials(
  responseText: string,
  items: ResponseItemAnalysis[] = []
): FinancialSummary | undefined {
  const amounts = findAmounts(responseText).filter((a) => a.amountInr >= MIN_AMOUNT_INR);
  const chosen = new Map<FinancialMetricKey, { amount: FoundAmount; evidence: string; total: boolean }>();

  let prevEnd = 0;
  for (const amount of amounts) {
    const key = classifyAmount(responseText, amount, prevEnd);
    prevEnd = amount.end;
    if (!key) continue;
    const evidence = sentenceAround(responseText, amount.start, amount.end);
    const total = /\btotal\b/i.test(evidence);
    const current = chosen.get(key);
    // Keep the first figure for each metric, unless a later one is explicitly a total.
    if (!current || (total && !current.total)) {
      chosen.set(key, { amount, evidence, total });
    }
  }
  if (chosen.size === 0) return undefined;

  const metrics: FinancialMetric[] = [];
  for (const [key, { amount, evidence }] of chosen) {
    metrics.push({ key, label: METRIC_LABELS[key], amountInr: amount.amountInr, source: 'stated', evidence });
  }
  const value = (key: FinancialMetricKey) => chosen.get(key)?.amount.amountInr;
  const sanctioned = value('sanctioned');
  const released = value('released');
  const spent = value('expenditure');
  const balance = value('balance');

  if (sanctioned !== undefined && spent !== undefined && balance === undefined) {
    metrics.push({
      key: 'remaining',
      label: METRIC_LABELS.remaining,
      amountInr: sanctioned - spent,
      source: 'computed',
      evidence: `Computed: sanctioned ${formatInr(sanctioned)} − expenditure ${formatInr(spent)}.`,
    });
  }
  if (released !== undefined && spent !== undefined && released > spent) {
    metrics.push({
      key: 'unspent_released',
      label: METRIC_LABELS.unspent_released,
      amountInr: released - spent,
      source: 'computed',
      evidence: `Computed: released ${formatInr(released)} − expenditure ${formatInr(spent)}.`,
    });
  }
  metrics.sort((a, b) => METRIC_ORDER.indexOf(a.key) - METRIC_ORDER.indexOf(b.key));

  const flags: string[] = [];
  if (released !== undefined && spent !== undefined && spent > released) {
    flags.push(
      `Recorded expenditure (${formatInr(spent)}) is more than the released amount (${formatInr(released)}). You may ask how the difference was paid.`
    );
  }
  if (sanctioned !== undefined && released !== undefined && released > sanctioned) {
    flags.push(
      `Released amount (${formatInr(released)}) is more than the sanctioned budget (${formatInr(sanctioned)}). You may ask for the revised sanction order.`
    );
  }
  if (sanctioned !== undefined && spent !== undefined && spent > sanctioned) {
    flags.push(
      `Recorded expenditure (${formatInr(spent)}) is more than the sanctioned budget (${formatInr(sanctioned)}).`
    );
  }
  if (sanctioned !== undefined && spent !== undefined && balance !== undefined) {
    const expected = sanctioned - spent;
    if (Math.abs(expected - balance) > Math.max(1000, sanctioned * 0.01)) {
      flags.push(
        `The stated balance (${formatInr(balance)}) does not match sanctioned minus expenditure (${formatInr(expected)}).`
      );
    }
  }

  const documents = items
    .filter((item) => item.asksForDocument)
    .map((item) => ({
      label: shortLabel(item.question),
      status: STATUS_BY_ASSESSMENT[item.assessment],
      assessment: item.assessment,
    }));

  return { metrics, flags, documents };
}
