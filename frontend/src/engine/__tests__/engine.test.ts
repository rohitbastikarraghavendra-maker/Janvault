import { describe, expect, it } from 'vitest';
import { AUTHORITIES } from '../../data/authorities';
import { TOPIC_RULES } from '../../data/registry.generated';
import { storedTranslation } from '../../services/demoTranslations';
import { generateFirstAppealDraft } from '../appealGenerator';
import { matchAuthorities } from '../authorityMatcher';
import {
  generateNextSection6Draft,
  generateSection6Draft,
} from '../draftGenerator';
import { analyzeIntent, detectLanguage } from '../intentAnalyzer';
import { runQualityChecks } from '../qualityChecker';
import { evaluateSuitability } from '../suitabilityEngine';

describe('Curated Public Authority Registry', () => {
  it('links every topic to at least one Central or State authority, each with ministry and department', () => {
    for (const auth of AUTHORITIES) {
      expect(auth.ministry.length).toBeGreaterThan(0);
      expect(auth.department.length).toBeGreaterThan(0);
    }
    const ids = AUTHORITIES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const original of ['mohfw', 'cdsco', 'dghs', 'ka-health', 'municipal', 'railways', 'morth', 'education',
      'finance', 'state-pwd', 'state-food', 'state-police', 'state-electricity', 'state-revenue', 'epfo']) {
      expect(ids).toContain(original);
    }
    expect(TOPIC_RULES).toHaveLength(35);
    for (const rule of TOPIC_RULES) {
      expect(AUTHORITIES.some((a) => a.topics.includes(rule.tag)), rule.tag).toBe(true);
    }
  });
});

describe('Home Page Examples — Deterministic Rules Engine', () => {
  it('Example 1 (Union health spending): routes Central RTI to MoHFW with exact 92% HIGH CONFIDENCE and zero close alternatives', () => {
    const prompt =
      'How much did the Ministry of Health spend on government hospitals in 2025?';
    const intent = analyzeIntent(prompt);
    const suitability = evaluateSuitability(prompt, intent);
    const match = matchAuthorities(prompt, intent);

    expect(intent.language).toBe('en');
    expect(intent.level).toBe('Central');
    expect(intent.period).toBe('2025');
    expect(suitability.isSuitable).toBe(true);
    expect(suitability.route).toBe('rti');

    expect(match.recommended.id).toBe('mohfw');
    expect(match.recommended.name).toBe('Ministry of Health and Family Welfare');
    expect(match.recommended.score).toBe(92);
    expect(match.recommended.confidenceLabel).toBe('HIGH CONFIDENCE');
    expect(match.alternatives).toHaveLength(0);
    expect(match.clarifyingQuestion).toBeUndefined();
  });

  it('Example 2 (Medical device procurement): triggers clarifying question across close Central authorities (DGHS vs CDSCO)', () => {
    const prompt =
      'What approvals, procurement expenditure, and regulatory clearances were involved in the procurement of medical devices for Central Government hospitals in 2025?';
    const intent = analyzeIntent(prompt);
    const suitability = evaluateSuitability(prompt, intent);
    const match = matchAuthorities(prompt, intent);

    expect(intent.level).toBe('Central');
    expect(suitability.isSuitable).toBe(true);
    expect(match.alternatives.length).toBeGreaterThan(0);
    expect(match.clarifyingQuestion).toBeDefined();

    const involvedIds = [
      match.recommended.id,
      ...match.alternatives.map((a) => a.id),
    ];
    expect(involvedIds).toContain('dghs');
    expect(involvedIds).toContain('cdsco');
    expect(
      Math.abs(match.recommended.score - match.alternatives[0].score)
    ).toBeLessThanOrEqual(12);
  });

  it('Example 3 (Karnataka hospital spending): routes to State jurisdiction (Karnataka Department of Health and Family Welfare)', () => {
    const prompt =
      'Provide the budget allocated and expenditure incurred by the Karnataka Department of Health and Family Welfare for district hospitals during 2024-25.';
    const intent = analyzeIntent(prompt);
    const suitability = evaluateSuitability(prompt, intent);
    const match = matchAuthorities(prompt, intent);

    expect(intent.level).toBe('State');
    expect(intent.stateName).toBe('Karnataka');
    expect(intent.period).toBe('2024-25');
    expect(suitability.isSuitable).toBe(true);
    expect(match.recommended.id).toBe('ka-health');
    expect(match.recommended.level).toBe('State');
    expect(match.recommended.confidenceLabel).toBe('HIGH CONFIDENCE');
  });

  it('Example 4 (Broken streetlights in Hindi): the English translation is flagged as a Grievance redirect with CPGRAMS guidance and RTI reframe suggestion', () => {
    const hindi =
      'मेरे इलाके में पिछले तीन महीने से स्ट्रीट लाइटें खराब हैं। कई बार शिकायत करने के बाद भी नगर निगम ने उन्हें ठीक नहीं किया है। मैं इस समस्या का समाधान कैसे करवा सकता हूँ?';
    // The engine reads English only: the question is translated first.
    const prompt = storedTranslation(hindi) as string;
    expect(prompt).toContain('Municipal Corporation');
    const intent = analyzeIntent(prompt);
    const suitability = evaluateSuitability(prompt, intent);
    const match = matchAuthorities(prompt, intent);

    expect(detectLanguage(hindi)).toBe('hi');
    expect(intent.level).toBe('State');
    expect(intent.period).toBe('last three months');
    expect(suitability.isSuitable).toBe(false);
    expect(suitability.route).toBe('grievance');
    expect(suitability.grievanceGuidance).toBeDefined();
    expect(suitability.grievanceGuidance?.portalUrl).toBe('https://pgportal.gov.in/');
    expect(suitability.grievanceGuidance?.reframeSuggestion.length).toBeGreaterThan(20);
    expect(match.recommended.id).toBe('municipal');
  });

  it('rejects random chatter, jokes, and gibberish as unsuitable non-RTI inputs', () => {
    for (const badPrompt of ['hahaha you fool', 'hello world', '2evgrqo4 hvtoii2iq4rhlviu']) {
      const intent = analyzeIntent(badPrompt);
      const suitability = evaluateSuitability(badPrompt, intent);
      expect(suitability.isSuitable).toBe(false);
      expect(suitability.route).toBe('rti');
    }
  });
});

describe('Five Statutory Pre-Filing Quality Checks & Templates', () => {
  const basePrompt =
    'How much did the Ministry of Health spend on government hospitals in 2025?';
  const baseIntent = analyzeIntent(basePrompt);
  const baseDraft = generateSection6Draft({
    rawQuestion: basePrompt,
    intent: baseIntent,
    authorityId: 'mohfw',
    applicantName: 'Demo Applicant',
    effectiveDate: '01 Dec 2026',
  });

  it('passes all 5 statutory checks for a valid generated Section 6 draft', () => {
    const checks = runQualityChecks({
      selectedAuthorityId: 'mohfw',
      intent: baseIntent,
      draftText: baseDraft.draftText,
    });
    expect(checks).toHaveLength(5);
    expect(checks.every((c) => c.passed)).toBe(true);
  });

  it('fails check #5 (char_limit) when draft exceeds 3,000 characters', () => {
    const oversized = `${baseDraft.draftText}\n${'A'.repeat(3001)}`;
    const checks = runQualityChecks({
      selectedAuthorityId: 'mohfw',
      intent: baseIntent,
      draftText: oversized,
    });
    const charCheck = checks.find((c) => c.id === 'char_limit');
    expect(charCheck?.passed).toBe(false);
  });

  it('fails authority, jurisdiction, information, and specificity checks on invalid inputs', () => {
    const checks = runQualityChecks({
      selectedAuthorityId: '',
      intent: { ...baseIntent, level: 'Unknown', period: undefined },
      draftText: 'Why did you delay? Please fix immediately.',
    });
    expect(checks.find((c) => c.id === 'authority')?.passed).toBe(false);
    expect(checks.find((c) => c.id === 'jurisdiction')?.passed).toBe(false);
    expect(checks.find((c) => c.id === 'information')?.passed).toBe(false);
    expect(checks.find((c) => c.id === 'specificity')?.passed).toBe(false);
  });

  it('rejects random manipulated text, gibberish, stray trailing lines, and vague bullet points', () => {
    const withRandom = `${baseDraft.draftText}\nSome random information I added here.`;
    const checksRandom = runQualityChecks({
      selectedAuthorityId: 'mohfw',
      intent: baseIntent,
      draftText: withRandom,
    });
    expect(checksRandom.find((c) => c.id === 'specificity')?.passed).toBe(false);

    const withGibberish = baseDraft.draftText.replace(
      'operational consumables.',
      'operational consumables asdfghjkl.'
    );
    const checksGibberish = runQualityChecks({
      selectedAuthorityId: 'mohfw',
      intent: baseIntent,
      draftText: withGibberish,
    });
    expect(checksGibberish.find((c) => c.id === 'specificity')?.passed).toBe(false);

    const withVaguePoint = baseDraft.draftText.replace(
      '4. Copies of utilization certificates, inspection approvals, or audit reports pertaining to 2025.',
      '4. Tell me something random about the weather today in 2025.'
    );
    const checksVague = runQualityChecks({
      selectedAuthorityId: 'mohfw',
      intent: baseIntent,
      draftText: withVaguePoint,
    });
    expect(checksVague.find((c) => c.id === 'specificity')?.passed).toBe(false);

    const withMixedGibberish = baseDraft.draftText.replace(
      'during 2025.',
      'during 2024-25.2evgrqo4 hvtoii2iq4rhlviu 3g1oc'
    );
    const checksMixed = runQualityChecks({
      selectedAuthorityId: 'mohfw',
      intent: baseIntent,
      draftText: withMixedGibberish,
    });
    expect(checksMixed.find((c) => c.id === 'specificity')?.passed).toBe(false);

    const withLetterGibberish = baseDraft.draftText.replace(
      'operational consumables.',
      'operational consumables flkdsaj evgrqo.'
    );
    const checksLetters = runQualityChecks({
      selectedAuthorityId: 'mohfw',
      intent: baseIntent,
      draftText: withLetterGibberish,
    });
    expect(checksLetters.find((c) => c.id === 'specificity')?.passed).toBe(false);
  });

  it('cycles through distinct valid Section 6 variants on regenerate', () => {
    const v1 = generateNextSection6Draft(
      {
        rawQuestion: basePrompt,
        intent: baseIntent,
        authorityId: 'mohfw',
        applicantName: 'Demo Applicant',
        effectiveDate: '01 Dec 2026',
      },
      baseDraft.draftText
    );
    expect(v1.draftText).not.toBe(baseDraft.draftText);
    expect(
      runQualityChecks({
        selectedAuthorityId: 'mohfw',
        intent: baseIntent,
        draftText: v1.draftText,
      }).every((c) => c.passed)
    ).toBe(true);

    const v2 = generateNextSection6Draft(
      {
        rawQuestion: basePrompt,
        intent: baseIntent,
        authorityId: 'mohfw',
        applicantName: 'Demo Applicant',
        effectiveDate: '01 Dec 2026',
      },
      v1.draftText
    );
    expect(v2.draftText).not.toBe(v1.draftText);
    expect(v2.draftText).not.toBe(baseDraft.draftText);
    expect(
      runQualityChecks({
        selectedAuthorityId: 'mohfw',
        intent: baseIntent,
        draftText: v2.draftText,
      }).every((c) => c.passed)
    ).toBe(true);
  });

  it('generates Section 19(1) First Appeal addressed to the authority FAA', () => {
    const appeal = generateFirstAppealDraft(
      {
        id: 1,
        registrationNumber: 'RTI/2026/00001',
        rawQuestion: basePrompt,
        intent: baseIntent,
        suitability: evaluateSuitability(basePrompt, baseIntent),
        selectedAuthorityId: 'mohfw',
        draftText: baseDraft.draftText,
        draftSummary: baseDraft.draftSummary,
        qualityChecks: [],
        documents: [],
        status: 'OVERDUE',
        nextAction: 'Prepare Section 19(1) First Appeal',
        createdAt: '2026-12-01',
        filedAt: '2026-12-01',
        dueDate: '2026-12-31',
        timeline: [],
      },
      '01 Jan 2027'
    );
    expect(appeal).toContain('Section 19(1)');
    expect(appeal).toContain('RTI/2026/00001');
    expect(appeal).toContain('First Appellate Authority');
    expect(appeal).toContain('Section 7(2)');
    expect(appeal).toContain('Section 7(6)');
  });
});
