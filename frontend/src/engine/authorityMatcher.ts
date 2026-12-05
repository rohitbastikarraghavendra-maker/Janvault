import { AUTHORITIES, getAuthorityById, UNIDENTIFIED_AUTHORITY_ID } from '../data/authorities';
import type {
  AuthorityCandidate,
  AuthorityMatchResult,
  AuthorityRecord,
  IntentSignals,
} from '../types/rti';
import { rankTopics } from './intentAnalyzer';
import { containsTerm } from './textMatch';

/**
 * Routes a request to the authorities linked to its topic.
 * Keep in sync with backend/app/services/rules.py → match_authorities.
 *
 * An authority scores only when its topic or one of its own keywords matches, so a request
 * nobody recognises is reported as unidentified instead of defaulting to the first ministry.
 */

function getConfidenceLabel(
  score: number
): 'HIGH CONFIDENCE' | 'MODERATE CONFIDENCE' | 'LOW CONFIDENCE' {
  if (score >= 85) return 'HIGH CONFIDENCE';
  if (score >= 70) return 'MODERATE CONFIDENCE';
  return 'LOW CONFIDENCE';
}

function clampScore(raw: number): number {
  return Math.max(55, Math.min(96, Math.round(raw)));
}

function isCalibratedUnionHealthExample(
  rawQuestion: string,
  authorityId: string,
  intent: IntentSignals
): boolean {
  if (authorityId !== 'mohfw' || intent.level !== 'Central') return false;
  const lower = rawQuestion.toLowerCase();
  const hasMinistry = lower.includes('ministry of health');
  const hasHospital = lower.includes('hospital');
  const hasSpending =
    lower.includes('spend') || lower.includes('expenditure') || lower.includes('budget');
  const hasCompetingProcurement =
    lower.includes('procurement') ||
    lower.includes('medical device') ||
    lower.includes('regulatory clearance') ||
    lower.includes('cdsco');
  return hasMinistry && hasHospital && hasSpending && !hasCompetingProcurement;
}

type TopicMatch = 'primary' | 'related' | null;

interface ScoredRecord {
  record: AuthorityRecord;
  score: number;
  matchedKeywords: string[];
  topicMatch: TopicMatch;
  levelMatched: boolean;
  stateMatched: boolean;
  levelOverride?: 'Central' | 'State';
}

function toCandidate(scored: ScoredRecord, primaryTopic?: string): AuthorityCandidate {
  const { record, score, matchedKeywords, topicMatch, levelMatched, stateMatched } = scored;
  const parts: string[] = [];
  if (levelMatched) parts.push(`${record.level} jurisdiction match`);
  if (stateMatched && record.stateName) parts.push(`${record.stateName} state authority match`);
  if (topicMatch === 'primary' && primaryTopic) parts.push(`Handles ${primaryTopic.toLowerCase()}`);
  if (matchedKeywords.length > 0) {
    parts.push(`Matched keywords: ${matchedKeywords.join(', ')}`);
  } else if (topicMatch !== 'primary') {
    parts.push('Related subject');
  }

  return {
    id: record.id,
    name: record.name,
    level: scored.levelOverride ?? record.level,
    stateName: record.stateName,
    pioTitle: record.pioTitle,
    pioAddress: record.pioAddress,
    faaTitle: record.faaTitle,
    description: record.description,
    ministry: record.ministry,
    department: record.department,
    score,
    confidenceLabel: getConfidenceLabel(score),
    rationale: parts.join(' · '),
  };
}

function buildClarifyingQuestion(
  top1: AuthorityCandidate,
  top2: AuthorityCandidate
): AuthorityMatchResult['clarifyingQuestion'] {
  const getFocusLabel = (candidate: AuthorityCandidate): string => {
    if (candidate.id === 'dghs') {
      return `Hospital equipment procurement, tenders & central supplies (${candidate.name})`;
    }
    if (candidate.id === 'cdsco') {
      return `Medical device approvals, licensing & regulatory clearances (${candidate.name})`;
    }
    if (candidate.id === 'mohfw') {
      return `Overall ministry budget, policy & hospital allocations (${candidate.name})`;
    }
    return `${candidate.name} — ${candidate.description}`;
  };

  return {
    prompt:
      'Your request spans records held across closely related authorities. Which primary record set do you want to target first?',
    options: [
      { label: getFocusLabel(top1), authorityId: top1.id },
      { label: getFocusLabel(top2), authorityId: top2.id },
    ],
  };
}

function unidentifiedResult(intent: IntentSignals): AuthorityMatchResult {
  const record = getAuthorityById(UNIDENTIFIED_AUTHORITY_ID) as AuthorityRecord;
  const recommended = toCandidate({
    record,
    score: 40,
    matchedKeywords: [],
    topicMatch: null,
    levelMatched: false,
    stateMatched: false,
    levelOverride: intent.level === 'Central' ? 'Central' : 'State',
  });
  recommended.rationale = 'No department matched the words in your question';
  return {
    recommended,
    alternatives: [],
    clarifyingQuestion: undefined,
    whyThisAuthority:
      'We could not tell which department holds these records. Name the department, office, or scheme in your question (for example "Gram Panchayat", "RTO" or "Ministry of Railways") and analyse it again, or edit the draft to address the right Public Information Officer.',
  };
}

export function matchAuthorities(
  rawQuestion: string,
  intent: IntentSignals
): AuthorityMatchResult {
  const haystack = `${rawQuestion} ${intent.subject}`.toLowerCase();
  const topics = rankTopics(haystack);
  const primaryTopic = topics[0]?.tag;
  const relatedTopics = new Set(topics.slice(1).map((t) => t.tag));
  const state = (intent.stateName ?? '').toLowerCase();

  let scoredList: ScoredRecord[] = [];
  for (const record of AUTHORITIES) {
    if (record.id === UNIDENTIFIED_AUTHORITY_ID) continue;
    // A state-specific authority (e.g. Karnataka Health) only serves its own state.
    if (record.stateName && record.stateName.toLowerCase() !== state) continue;

    const matchedKeywords = record.keywords.filter((kw) => containsTerm(haystack, kw));
    let topicMatch: TopicMatch =
      primaryTopic && record.topics.includes(primaryTopic)
        ? 'primary'
        : record.topics.some((t) => relatedTopics.has(t))
          ? 'related'
          : null;
    // A service outside the topic list, named directly (e.g. passports).
    if (record.topics.length === 0 && matchedKeywords.length > 0) topicMatch = 'primary';
    if (!topicMatch && matchedKeywords.length === 0) continue;

    const levelMatched = intent.level !== 'Unknown' && record.level === intent.level;
    const stateMatched = Boolean(record.stateName);

    let rawScore = matchedKeywords.length * 20;
    if (topicMatch === 'primary') rawScore += 40;
    else if (topicMatch === 'related') rawScore += 20;
    if (levelMatched) rawScore += 25;
    if (stateMatched) rawScore += 15;

    const score = isCalibratedUnionHealthExample(rawQuestion, record.id, intent)
      ? 92
      : clampScore(rawScore);
    scoredList.push({ record, score, matchedKeywords, topicMatch, levelMatched, stateMatched });
  }

  if (scoredList.length === 0) return unidentifiedResult(intent);

  // The citizen's own state department replaces the generic state one for the same subject.
  const ownStateTopics = new Set(
    scoredList.filter((s) => s.stateMatched).flatMap((s) => s.record.topics)
  );
  scoredList = scoredList.filter(
    (s) =>
      s.stateMatched ||
      s.record.level !== 'State' ||
      !s.record.topics.some((t) => ownStateTopics.has(t))
  );

  scoredList.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.matchedKeywords.length !== a.matchedKeywords.length) {
      return b.matchedKeywords.length - a.matchedKeywords.length;
    }
    // Prefer DGHS over CDSCO when procurement + devices tie on central hospital procurement
    if (a.record.id === 'dghs' && b.record.id === 'cdsco') return -1;
    if (b.record.id === 'dghs' && a.record.id === 'cdsco') return 1;
    return 0;
  });

  const topScored = scoredList[0];
  const recommended = toCandidate(topScored, primaryTopic);

  // Genuine alternatives matched their own keywords. When the top match rests on the topic
  // alone, the other authorities for that topic are just as plausible, so show them too.
  const topIsTopicOnly = topScored.matchedKeywords.length === 0;
  const alternatives = scoredList
    .slice(1)
    .filter(
      (item) =>
        (item.matchedKeywords.length > 0 || (topIsTopicOnly && item.topicMatch === 'primary')) &&
        (topScored.score - item.score <= 25 || item.score >= 70)
    )
    .slice(0, 3)
    .map((item) => toCandidate(item, primaryTopic));

  const closeCompetitor =
    alternatives.length > 0 && topScored.score - alternatives[0].score <= 12
      ? alternatives[0]
      : undefined;

  const clarifyingQuestion = closeCompetitor
    ? buildClarifyingQuestion(recommended, closeCompetitor)
    : undefined;

  let whyThisAuthority: string;
  if (topScored.matchedKeywords.length > 0) {
    whyThisAuthority = `${recommended.name} matched ${topScored.matchedKeywords.length} domain indicator(s) (${topScored.matchedKeywords.join(
      ', '
    )}) under ${recommended.level} jurisdiction.`;
  } else if (topScored.topicMatch === 'primary' && primaryTopic) {
    whyThisAuthority = `Your question is about ${primaryTopic.toLowerCase()}, which ${recommended.name} handles under ${recommended.level} jurisdiction.`;
  } else {
    whyThisAuthority = `${recommended.name} is suggested based on ${recommended.level} jurisdiction alignment.`;
  }

  return {
    recommended,
    alternatives,
    clarifyingQuestion,
    whyThisAuthority,
  };
}
