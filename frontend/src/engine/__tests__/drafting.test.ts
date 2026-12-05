import { beforeEach, describe, expect, it } from 'vitest';
import { mockApi } from '../../services/mockApi';
import type { RTIRequest } from '../../types/rti';
import { matchAuthorities } from '../authorityMatcher';
import { isSuggestionAttached, suggestDocuments } from '../documentAdvisor';
import {
  DRAFT_TARGET_LENGTH,
  generateNextSection6Draft,
  generateSection6Draft,
} from '../draftGenerator';
import { analyzeIntent, deriveScope } from '../intentAnalyzer';
import { findOffensiveTerms } from '../moderation';
import { isIndicScriptText, reviewDraftContent, runQualityChecks } from '../qualityChecker';
import { evaluateSuitability } from '../suitabilityEngine';

const ROAD = 'Also provide the budget sanctioned and expenditure incurred on road repair in Ward 12 during 2024-25.';
const RATION =
  'My ration card application has been pending for 6 months. Provide the status and file notings of my ration card application.';
const FIR =
  'Provide copies of FIR register entries and the investigation status for FIR No. 112/2025 at Jayanagar police station, Bengaluru.';
const HEALTH = 'How much did the Ministry of Health spend on government hospitals in 2025?';

function draftFor(question: string, variant = 0) {
  const intent = analyzeIntent(question);
  const authorityId = matchAuthorities(question, intent).recommended.id;
  const draft = generateSection6Draft({ rawQuestion: question, intent, authorityId, variant });
  const checks = runQualityChecks({ selectedAuthorityId: authorityId, intent, draftText: draft.draftText });
  return { intent, authorityId, draft, failed: checks.filter((c) => !c.passed).map((c) => c.id) };
}

describe('Subject (scope) derivation', () => {
  it('strips filler, amounts, and the period from the citizen sentence', () => {
    expect(deriveScope(ROAD)).toBe('Road repair in Ward 12');
    expect(deriveScope('Please provide the list of beneficiaries under PM Awas Yojana in my village for 2023.')).toBe(
      'List of beneficiaries under PM Awas Yojana in my village'
    );
  });

  it('does not treat "No." as the end of a sentence', () => {
    expect(analyzeIntent(FIR).subject).toContain('112/2025');
  });
});

describe('Structured Section 6 drafts', () => {
  it.each([
    [ROAD, 'The total budget sanctioned'],
    [RATION, 'current status of the application/claim'],
    [FIR, 'present stage of investigation'],
  ])('builds a profile-specific draft that passes every check: %s', (question, marker) => {
    for (const variant of [0, 1, 2]) {
      const { draft, failed } = draftFor(question, variant);
      expect(failed).toEqual([]);
      expect(draft.draftText.length).toBeLessThanOrEqual(DRAFT_TARGET_LENGTH);
    }
    expect(draftFor(question).draft.draftText).toContain(marker);
  });

  it('keeps the citizen’s own extra question as a numbered point', () => {
    const q = 'How many teachers were appointed in government schools in Bengaluru district in 2024? Provide the list of vacancies too.';
    expect(draftFor(q).draft.draftText).toContain('1. How many teachers were appointed');
  });

  it('drops points until a very long request fits under the target length', () => {
    const long = Array.from({ length: 12 }, (_, i) =>
      `Provide copies of the inspection reports and attendance registers for school number ${i + 1} in Bengaluru district for 2024, including the names of inspecting officers.`
    ).join(' ');
    const { draft } = draftFor(long);
    expect(draft.draftText.length).toBeLessThanOrEqual(DRAFT_TARGET_LENGTH);
  });

  it('regenerate cycles through three different variants', () => {
    const intent = analyzeIntent(HEALTH);
    const params = { rawQuestion: HEALTH, intent, authorityId: 'mohfw', effectiveDate: '2026-01-01' };
    const v0 = generateSection6Draft(params).draftText;
    const v1 = generateNextSection6Draft(params, v0).draftText;
    const v2 = generateNextSection6Draft(params, v1).draftText;
    expect(new Set([v0, v1, v2]).size).toBe(3);
    expect(generateNextSection6Draft(params, v2).draftText).toBe(v0);
  });
});

describe('Offensive language and gibberish', () => {
  it('finds abusive words in English, Hindi, and Kannada, including masked spellings', () => {
    expect(findOffensiveTerms('You bastard officers')).toEqual(['bastard']);
    expect(findOffensiveTerms('give me this f*ck data')).toEqual(['f***']);
    expect(findOffensiveTerms('ये हरामी अधिकारी')).toEqual(['हरामी']);
    expect(findOffensiveTerms('Provide the class-wise data for Scunthorpe road works')).toEqual([]);
  });

  it('blocks offensive requests at intake', () => {
    const q = 'You bastard officers, provide the budget records for 2024.';
    const s = evaluateSuitability(q, analyzeIntent(q));
    expect(s.isSuitable).toBe(false);
    expect(s.headline).toBe('Please remove offensive language from your request.');
  });

  it('flags garbled text but accepts ordinary English and Kannada words', () => {
    expect(reviewDraftContent('Some extra thoughts about streetlights and nights.')).toEqual({
      offensiveTerms: [],
      gibberishToken: null,
    });
    expect(reviewDraftContent('Provide records xkcdqwvb now').gibberishToken).toBe('xkcdqwvb');
    expect(reviewDraftContent('ಮಾಹಿತಿ ನೀಡಿ').gibberishToken).toBeNull();
  });

  it('treats a translated draft as Indic and still passes the checks', () => {
    const hindi =
      'सेवा में,\nकेंद्रीय जन सूचना अधिकारी,\nस्वास्थ्य और परिवार कल्याण मंत्रालय\n\nविषय: सूचना का अधिकार अधिनियम, 2005 के तहत आवेदन\n\n1. वर्ष 2025 में सरकारी अस्पतालों पर स्वीकृत बजट और व्यय की जानकारी प्रदान करें।\n2. व्यय का श्रेणीवार विवरण उपलब्ध कराएं।';
    expect(isIndicScriptText(hindi)).toBe(true);
    const failed = runQualityChecks({ selectedAuthorityId: 'mohfw', intent: analyzeIntent(HEALTH), draftText: hindi })
      .filter((c) => !c.passed)
      .map((c) => c.id);
    expect(failed).toEqual([]);
  });
});

describe('Document suggestions', () => {
  function requestFor(question: string, overrides: Partial<RTIRequest> = {}) {
    const intent = analyzeIntent(question);
    return {
      rawQuestion: question,
      englishQuestion: undefined,
      intent,
      selectedAuthorityId: matchAuthorities(question, intent).recommended.id,
      applicant: undefined,
      draftText: '',
      ...overrides,
    };
  }

  it('suggests the ration acknowledgement and FIR copy for those requests', () => {
    expect(suggestDocuments(requestFor(RATION)).map((s) => s.id)).toContain('ration-ack');
    expect(suggestDocuments(requestFor(FIR)).map((s) => s.id)).toContain('fir-copy');
  });

  it('requires BPL proof only when the exemption is claimed, and detects it once attached', () => {
    expect(suggestDocuments(requestFor(HEALTH)).some((s) => s.requirement === 'required')).toBe(false);
    const bpl = requestFor(HEALTH, {
      applicant: { name: 'A', email: 'a@b.in', mobile: '9999999999', otpVerified: true, isBplExempt: true },
    });
    const required = suggestDocuments(bpl).filter((s) => s.requirement === 'required');
    expect(required.map((s) => s.id)).toEqual(['bpl-proof']);
    expect(
      isSuggestionAttached(required[0], [
        { id: 'd1', name: 'card.pdf', sizeBytes: 10, category: 'BPL_PROOF', uploadedAt: '2026-01-01' },
      ])
    ).toBe(true);
  });
});

describe('Draft translation in demo mode', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await mockApi.resetDemo();
  });

  it('switching to English restores the source; other languages need the language service', async () => {
    const req = await mockApi.analyzeQuestion(HEALTH);
    const same = await mockApi.translateDraft(req.id, 'en');
    expect(same.draftText).toBe(req.draftText);
    expect(same.draftLanguage).toBe('en');
    await expect(mockApi.translateDraft(req.id, 'hi')).rejects.toThrow(/language service/);
  });
});
