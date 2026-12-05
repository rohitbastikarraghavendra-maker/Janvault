/**
 * Compares a PIO's reply with the original RTI application, point by point.
 * Keep in sync with backend/app/services/response_analysis.py.
 *
 * 1. The application is split into the items it asked for (its numbered points, or
 *    its record-seeking sentences when it has no numbering).
 * 2. The reply is split into point-wise answers when it is numbered ("Point 1", "1."),
 *    otherwise into sentences.
 * 3. Each item is matched to the answer with the same number (point-wise replies) or
 *    the passage sharing most of its key words, then assessed from that passage:
 *    refused, referred elsewhere, not available, copy not enclosed, partial, or answered.
 *
 * Assessments describe what the reply says; they are prompts for the citizen to check,
 * not findings of fact.
 */
import type {
  ResponseAnalysis,
  ResponseAssessment,
  ResponseItemAnalysis,
} from '../types/rti';
import { buildAppealGrounds } from './appealGrounds';
import { extractFinancials, findAmounts, formatInrCompact } from './financialExtractor';
import { segmentRequest } from './suitabilityEngine';

export interface RequestedItem {
  index: number;
  text: string;
  stems: string[];
  asksForDocument: boolean;
  isFinancial: boolean;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'these', 'those', 'which', 'what', 'when',
  'where', 'who', 'whom', 'whose', 'how', 'under', 'into', 'during', 'period', 'year', 'years',
  'such', 'along', 'including', 'include', 'regarding', 'related', 'relating', 'pertaining',
  'above', 'said', 'all', 'any', 'each', 'other', 'also', 'please', 'kindly', 'provide',
  'furnish', 'supply', 'give', 'information', 'details', 'detail', 'copy', 'copies', 'certified',
  'records', 'record', 'list', 'number', 'data', 'documents', 'document', 'respect', 'referred',
  'whether', 'have', 'has', 'been', 'were', 'was', 'are', 'being', 'will', 'shall', 'may', 'office',
  'public', 'authority', 'government', 'department', 'ministry', 'act', 'section', 'right',
  'application', 'applicant', 'request', 'requested', 'sought', 'seek', 'total', 'date', 'dates',
  'statement', 'concerned', 'available', 'same', 'its', 'their', 'there', 'then', 'than', 'one',
  'per', 'out', 'not', 'via', 'both', 'between', 'made', 'make', 'done', 'used', 'held', 'maintained',
  'relevant', 'present', 'current', 'presently', 'specific', 'particular', 'mentioned', 'herein',
]);

/** The item itself names a document: "the quality inspection report …", "work completion certificate …". */
const DOCUMENT_HEAD_RE =
  /^(?:information regarding:\s*)?(?:a\s+|an\s+|the\s+)?(?:[a-z-]+\s+){0,3}(?:certificates?|reports?|notings?|minutes|registers?|agreements?|contracts?|orders?|bills?|invoices?|photographs?|maps?|drawings?|vouchers?|measurement books?|circulars?|guidelines?|estimates?)\b/i;
const COPY_RE = /\bcop(?:y|ies)\b|\bcertified\b/i;
/** Items that ask for facts about a record rather than the record itself. */
const NON_DOCUMENT_LEAD_RE =
  /^(?:information regarding:\s*)?(?:the\s+)?(?:details|name|names|list|number|status|date|dates|whether|how|what|when|which|who|total|amount|present|current|reasons?)\b/i;
const FINANCIAL_RE =
  /\b(?:budget|expenditure|amount|cost|costs|spent|spend|sanction(?:ed)?|funds?|payments?|paid|released|allocat(?:ed|ion)|outlay|grant|how much)\b|₹|\brs\.?\s*\d/i;

const FOOTER_RE =
  /\b(?:I am a citizen of India|Please provide the information within|Applicant\s*:|Appellant\s*:|Date\s*:|Yours (?:faithfully|sincerely|truly))/i;
const NUMBER_MARKER_RE = /(?:^|[\s:;])\(?(\d{1,2})[.)]\s+(?=[A-Za-z(₹"'“])/g;
const POINT_LABEL_RE =
  /\b(?:reply\s+(?:to|for|against)\s+)?(?:point|para(?:graph)?|query|question|item|issue)\s*(?:no\.?\s*)?[:.-]?\s*\(?(\d{1,2})\)?/gi;

const REFUSAL_RE =
  /\b(?:exempt(?:ed|ion)?|denied|rejected|cannot be (?:provided|disclosed|furnished|supplied|given)|can ?not be (?:provided|disclosed|furnished)|not be disclosed|not disclosed|withheld|third[- ]party|confidential|fiduciary)\b|section\s*8\s*\(\s*1\s*\)|section\s*(?:9|11|24)\b/i;
const EXEMPTION_RE = /section\s*(8\s*\(\s*1\s*\)\s*(?:\(\s*[a-j]\s*\))?|9|11|24)(?!\d)/i;
const REFERRAL_RE =
  /\b(?:transferred|forwarded)\s+(?:to|under)\b|section\s*6\s*\(\s*3\s*\)|\bmay (?:approach|contact|apply to|obtain)\b|\b(?:pertains|relates|belongs) to (?:another|other|the)\s+(?:office|department|division|authority|wing)|\bnot (?:held|maintained|available) (?:in|with|by|at) this (?:office|department|division|section)|\banother (?:office|department|public authority|division)|\b(?:contact|approach) the (?:concerned|respective)\b|\bconcerned (?:office|department|division|authority) (?:may|for|to)\b/i;
const NOT_HELD_RE =
  /\b(?:information|records?|data|documents?|details)\s+(?:is|are|was|were)?\s*not\s+(?:available|maintained|held|traceable)|\bno such (?:records?|information|documents?|data)\b|\bnot on record\b|\bnil\b|\bdoes not exist\b|\bnot traceable\b/i;
const PARTIAL_RE =
  /\b(?:partial(?:ly)?|part of the information|to the extent available|(?:will|shall) be (?:provided|furnished|sent|supplied)|being (?:compiled|collected|collated|obtained)|under compilation|only (?:the )?(?:summary|abstract|extract)|remaining (?:information|details|documents|copies)|some of the)\b/i;
const NOT_ENCLOSED_RE =
  /\b(?:not (?:enclosed|attached|annexed|furnished|supplied)|could not be (?:located|traced|found)|not (?:been )?(?:provided|given))\b/i;
const ENCLOSED_RE =
  /\b(?:enclosed|attached|annexed|annexure|herewith|appended)\b|\bcop(?:y|ies)\b[^.]{0,40}\b(?:provided|furnished|supplied|given)\b/i;

const NO_REPLY_RE =
  /^\W*(?:no reply|not replied|nil reply|no information furnished|n\.?\s?a\.?|-+)\W*$|\bno reply\b/i;

const ABBREVIATION_RE = /\b(No|Nos|Rs|Sr|Dr|Mr|Mrs|Smt|Shri|Sh|Dt|Ref|Encl|Annex|Vol)\.(?=\s)/g;

function stem(word: string): string {
  return word.length > 6 ? word.slice(0, 6) : word.replace(/s$/, '');
}

export function keyStems(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z][a-z-]{2,}/g) ?? [];
  return Array.from(
    new Set(words.filter((w) => !STOP_WORDS.has(w)).map((w) => stem(w.replace(/-/g, ''))))
  );
}

function normalize(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/[ \t\f\v]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

interface Marker {
  num: number;
  start: number;
  contentStart: number;
}

/** Picks the first run of markers numbered 1, 2, 3 … in order. */
function sequentialChain(markers: Marker[]): Marker[] {
  const chain: Marker[] = [];
  let expected = 1;
  for (const marker of markers) {
    if (marker.num === expected) {
      chain.push(marker);
      expected += 1;
    }
  }
  return chain;
}

function collectMarkers(text: string, re: RegExp): Marker[] {
  return Array.from(text.matchAll(re), (m) => ({
    num: Number(m[1]),
    start: m.index ?? 0,
    contentStart: (m.index ?? 0) + m[0].length,
  }));
}

function sliceChain(text: string, chain: Marker[]): { num: number; text: string }[] {
  return chain.map((marker, i) => {
    const end = i + 1 < chain.length ? chain[i + 1].start : text.length;
    // Drop the punctuation left after a label such as "Point No. 3:" or "Query 2 –".
    return { num: marker.num, text: text.slice(marker.contentStart, end).replace(/^[\s:.)\-–—]+/, '').trim() };
  });
}

function toItem(index: number, text: string): RequestedItem {
  const clean = text.replace(/\s+/g, ' ').trim();
  return {
    index,
    text: clean,
    stems: keyStems(clean),
    asksForDocument:
      COPY_RE.test(clean) || (DOCUMENT_HEAD_RE.test(clean) && !NON_DOCUMENT_LEAD_RE.test(clean)),
    isFinancial: FINANCIAL_RE.test(clean),
  };
}

/** The items an RTI application asks for: its numbered points, or its record-seeking sentences. */
export function extractRequestedItems(applicationText: string): RequestedItem[] {
  const text = normalize(applicationText);
  const chain = sequentialChain(collectMarkers(text, NUMBER_MARKER_RE));
  if (chain.length >= 2) {
    return sliceChain(text, chain)
      .map(({ num, text: body }) => {
        const footer = body.search(FOOTER_RE);
        const trimmed = (footer === -1 ? body : body.slice(0, footer)).split(/\n\s*\n/)[0];
        return toItem(num, trimmed.slice(0, 400));
      })
      .filter((item) => item.text.length >= 8);
  }
  return segmentRequest(text)
    .filter((seg) => seg.kind === 'rti')
    .map((seg, i) => toItem(i + 1, seg.text));
}

interface ReplyUnit {
  num?: number;
  text: string;
  stems: Set<string>;
}

function splitSentences(text: string): string[] {
  const protectedText = text.replace(ABBREVIATION_RE, '$1․');
  return protectedText
    .split(/(?<=[.?!।])\s+|\n+/)
    .map((s) => s.replace(/․/g, '.').trim())
    .filter((s) => s.replace(/[\W_]/g, '').length >= 3);
}

function splitReply(responseText: string): { units: ReplyUnit[]; pointWise: boolean } {
  const text = normalize(responseText);
  let chain = sequentialChain(collectMarkers(text, POINT_LABEL_RE));
  if (chain.length < 2) chain = sequentialChain(collectMarkers(text, NUMBER_MARKER_RE));
  if (chain.length >= 2) {
    const units = sliceChain(text, chain).map(({ num, text: body }) => {
      const footer = body.search(/\n\s*\n|\b(?:Yours (?:faithfully|sincerely)|First Appellate Authority (?:is|:))/i);
      const clean = (footer > 40 ? body.slice(0, footer) : body).replace(/\s+/g, ' ').trim();
      return { num, text: clean, stems: new Set(keyStems(clean)) };
    });
    return { units, pointWise: true };
  }
  const units = splitSentences(text).map((s) => ({ text: s, stems: new Set(keyStems(s)) }));
  return { units, pointWise: false };
}

function overlap(item: RequestedItem, unit: ReplyUnit): { hits: number; score: number } {
  if (item.stems.length === 0) return { hits: 0, score: 0 };
  const hits = item.stems.filter((s) => unit.stems.has(s)).length;
  return { hits, score: hits / item.stems.length };
}

function isMatch(item: RequestedItem, unit: ReplyUnit): boolean {
  const { hits, score } = overlap(item, unit);
  const minHits = item.stems.length >= 4 ? 2 : 1;
  return hits >= minHits && score >= 0.3;
}

function excerpt(text: string, max = 260): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 40))}…`;
}

function hasSubstance(text: string): boolean {
  return text.replace(/\s+/g, ' ').trim().length >= 30 || /\d/.test(text);
}

interface Assessed {
  assessment: ResponseAssessment;
  responseSummary: string;
  reason: string;
  exemptionCited?: string;
}

function formatExemption(raw: string): string {
  return `Section ${raw.replace(/\s+/g, '')}`;
}

export function assessPassage(item: RequestedItem, passage: string): Assessed {
  const lower = passage.toLowerCase();

  if (NO_REPLY_RE.test(lower)) {
    return { assessment: 'missing', responseSummary: 'Not addressed', reason: 'The reply leaves this point unanswered.' };
  }
  if (REFUSAL_RE.test(lower)) {
    const section = EXEMPTION_RE.exec(passage)?.[1];
    const exemptionCited = section ? formatExemption(section) : undefined;
    return exemptionCited
      ? {
          assessment: 'refused',
          responseSummary: `Refused under ${exemptionCited}`,
          reason: `The PIO declined this point, citing ${exemptionCited}.`,
          exemptionCited,
        }
      : {
          assessment: 'refused',
          responseSummary: 'Refused without a stated exemption',
          reason: 'The PIO declined this point without citing a section of the Act that permits it.',
        };
  }
  if (REFERRAL_RE.test(lower)) {
    return {
      assessment: 'follow_up',
      responseSummary: 'Referred to another office',
      reason: 'The reply points to another office instead of answering this point.',
    };
  }
  if (NOT_HELD_RE.test(lower)) {
    return {
      assessment: 'missing',
      responseSummary: 'Stated as not available',
      reason: 'The PIO says this record is not available or not held.',
    };
  }
  if (item.asksForDocument) {
    if (NOT_ENCLOSED_RE.test(lower)) {
      return { assessment: 'missing', responseSummary: 'Not enclosed', reason: 'The requested copy was not enclosed.' };
    }
    if (ENCLOSED_RE.test(lower)) {
      return PARTIAL_RE.test(lower)
        ? { assessment: 'incomplete', responseSummary: 'Partly enclosed', reason: 'Only some of the requested copies were enclosed.' }
        : { assessment: 'answered', responseSummary: 'Copy enclosed', reason: 'The reply says the copy is enclosed. Check that it is in the bundle.' };
    }
    if (PARTIAL_RE.test(lower)) {
      return { assessment: 'incomplete', responseSummary: 'Partly provided', reason: 'Only part of the requested record was provided.' };
    }
    return {
      assessment: 'missing',
      responseSummary: 'Not enclosed',
      reason: hasSubstance(passage)
        ? 'The reply mentions this record but does not say a copy is enclosed.'
        : 'The reply does not enclose the requested copy.',
    };
  }
  if (PARTIAL_RE.test(lower)) {
    return {
      assessment: 'incomplete',
      responseSummary: findAmounts(passage).some((a) => a.amountInr >= 1000)
        ? 'Partial figures provided'
        : 'Partial information provided',
      reason: 'The reply gives only part of the information or promises the rest later.',
    };
  }
  if (NOT_ENCLOSED_RE.test(lower)) {
    return { assessment: 'missing', responseSummary: 'Not provided', reason: 'The reply says this was not provided.' };
  }
  if (item.isFinancial) {
    const amount = findAmounts(passage).find((a) => a.amountInr >= 1000);
    if (amount) {
      return { assessment: 'answered', responseSummary: formatInrCompact(amount.amountInr), reason: 'A figure was given for this point.' };
    }
    if (!/\d/.test(passage)) {
      return { assessment: 'incomplete', responseSummary: 'No figures given', reason: 'This point asked for amounts, but no figures were given.' };
    }
  }
  if (hasSubstance(passage)) {
    return { assessment: 'answered', responseSummary: 'Provided', reason: 'The reply addresses this point.' };
  }
  return { assessment: 'incomplete', responseSummary: 'Unclear reply', reason: 'The reply to this point is too brief to tell whether it is answered.' };
}

function findPassage(
  item: RequestedItem,
  units: ReplyUnit[],
  pointWise: boolean,
  trustNumbers: boolean,
  items: RequestedItem[]
): string | null {
  if (pointWise && trustNumbers) {
    const sameNumber = units.find((u) => u.num === item.index);
    if (sameNumber) return sameNumber.text;
  }
  let bestIndex = -1;
  let bestScore = 0;
  units.forEach((unit, i) => {
    if (!isMatch(item, unit)) return;
    const { score } = overlap(item, unit);
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  });
  if (bestIndex === -1) return null;
  const best = units[bestIndex];
  if (pointWise) return best.text;

  // A short following sentence often completes the answer ("A copy is enclosed as Annexure-B.").
  const next = units[bestIndex + 1];
  if (next && next.text.length < 200) {
    const claimedByOther = items.some((other) => other !== item && isMatch(other, next));
    if (!claimedByOther && overlap(item, next).score <= bestScore) {
      return `${best.text} ${next.text}`;
    }
  }
  return best.text;
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

function summarize(counts: Record<ResponseAssessment, number>, total: number): string {
  const parts = [`${counts.answered} of ${total} point${total === 1 ? '' : 's'} answered`];
  if (counts.incomplete) parts.push(`${counts.incomplete} incomplete`);
  if (counts.missing) parts.push(`${counts.missing} missing`);
  if (counts.follow_up) parts.push(`${counts.follow_up} need${counts.follow_up === 1 ? 's' : ''} follow-up`);
  if (counts.refused) parts.push(`${counts.refused} refused`);
  return `${parts.join(', ')}.`;
}

export interface AnalyzeResponseParams {
  applicationText: string;
  responseText: string;
  receivedOn: string;
  filedOn?: string;
  dueDate?: string;
}

export function analyzeResponse(params: AnalyzeResponseParams): ResponseAnalysis {
  const requested = extractRequestedItems(params.applicationText);
  const { units, pointWise } = splitReply(params.responseText);
  const numbered = units.filter((u) => u.num !== undefined).length;
  const trustNumbers = pointWise && numbered >= Math.min(2, requested.length) && numbered <= requested.length + 2;

  const items: ResponseItemAnalysis[] = requested.map((item) => {
    const passage = findPassage(item, units, pointWise, trustNumbers, requested);
    if (!passage) {
      return {
        index: item.index,
        question: item.text,
        responseSummary: 'Not addressed',
        assessment: 'missing',
        reason: 'The reply does not appear to address this point.',
        asksForDocument: item.asksForDocument,
      };
    }
    const assessed = assessPassage(item, passage);
    return {
      index: item.index,
      question: item.text,
      responseExcerpt: excerpt(passage),
      asksForDocument: item.asksForDocument,
      ...assessed,
    };
  });

  const counts: Record<ResponseAssessment, number> = {
    answered: 0,
    incomplete: 0,
    missing: 0,
    follow_up: 0,
    refused: 0,
  };
  for (const item of items) counts[item.assessment] += 1;

  const allStems = Array.from(new Set(requested.flatMap((i) => i.stems)));
  const replyStems = new Set(keyStems(params.responseText));
  const relevance = allStems.length
    ? allStems.filter((s) => replyStems.has(s)).length / allStems.length
    : 0;
  const isLikelyUnrelated =
    allStems.length >= 3 && params.responseText.trim().length >= 80 && relevance < 0.2;

  const dueDate = params.dueDate ?? (params.filedOn ? addDaysIso(params.filedOn, 30) : undefined);
  const daysLate = dueDate ? Math.max(0, diffDaysIso(dueDate, params.receivedOn)) : 0;
  const appealDeadline = addDaysIso(params.receivedOn, 30);

  const financials = extractFinancials(params.responseText, items);
  const grounds = buildAppealGrounds({ items, isLikelyUnrelated, daysLate, dueDate, receivedOn: params.receivedOn });

  return {
    items,
    counts,
    relevance: Math.round(relevance * 100) / 100,
    isLikelyUnrelated,
    pointWise,
    financials,
    grounds,
    appealDeadline,
    daysLate,
    summary: items.length
      ? summarize(counts, items.length)
      : 'No numbered points or record requests were found in the original application.',
  };
}
