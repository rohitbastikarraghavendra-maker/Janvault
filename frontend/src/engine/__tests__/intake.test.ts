import { describe, expect, it } from 'vitest';
import { matchAuthorities } from '../authorityMatcher';
import { analyzeIntent, detectLanguage } from '../intentAnalyzer';
import { evaluateSuitability, segmentRequest } from '../suitabilityEngine';
import { containsTerm } from '../textMatch';
import { storedTranslation } from '../../services/demoTranslations';

function analyze(text: string) {
  const intent = analyzeIntent(text);
  const suitability = evaluateSuitability(text, intent);
  const match = matchAuthorities(suitability.rtiPortion ?? text, intent);
  return { intent, suitability, match };
}

describe('Language detection', () => {
  it('detects English, Hindi, Kannada, and mixed scripts', () => {
    expect(detectLanguage('Provide the budget for 2025')).toBe('en');
    expect(detectLanguage('बजट की जानकारी दें')).toBe('hi');
    expect(detectLanguage('ಬಜೆಟ್ ಮಾಹಿತಿ ನೀಡಿ')).toBe('kn');
    expect(detectLanguage('BBMP ಬಜೆಟ್ ಮಾಹಿತಿ')).toBe('mixed');
  });
});

describe('Whole-word term matching', () => {
  it('does not match short keywords inside longer words', () => {
    expect(containsTerm('the first report', 'fir')).toBe(false);
    expect(containsTerm('copy of fir no. 12', 'fir')).toBe(true);
    expect(containsTerm('moving towards the goal', 'ward')).toBe(false);
    expect(containsTerm('streetlights in ward 5', 'streetlight')).toBe(true);
    expect(containsTerm('ಬೀದಿ ದೀಪಗಳು', 'ಬೀದಿ ದೀಪ')).toBe(true);
  });
});

describe('Grievance vs RTI segmentation', () => {
  it('splits a mixed English request into grievance and RTI parts', () => {
    const text =
      'The road outside my house in Ward 12, Bengaluru is broken, please fix it. Also provide the budget sanctioned for road repair in Ward 12 during 2024-25.';
    const segments = segmentRequest(text);
    expect(segments.map((s) => s.kind)).toEqual(['grievance', 'rti']);

    const { suitability, match } = analyze(text);
    expect(suitability.route).toBe('mixed');
    expect(suitability.isSuitable).toBe(false);
    expect(suitability.grievancePortion).toContain('please fix it');
    expect(suitability.rtiPortion).toContain('provide the budget');
    expect(suitability.grievanceGuidance?.contact?.department).toContain('Municipal');
    expect(match.recommended.id).toBe('municipal');
  });

  it('keeps context sentences with the RTI part', () => {
    const text =
      'I live in Ward 12 of Bengaluru. The streetlights are not working. Provide the streetlight maintenance expenditure for 2024-25.';
    const { suitability } = analyze(text);
    expect(suitability.route).toBe('mixed');
    expect(suitability.segments?.map((s) => s.kind)).toEqual(['context', 'grievance', 'rti']);
    expect(suitability.rtiPortion).toBe(
      'I live in Ward 12 of Bengaluru. Provide the streetlight maintenance expenditure for 2024-25.'
    );
  });

  it('splits a mixed Kannada request once it is translated to English', () => {
    const kannada =
      'ನಮ್ಮ ಬಡಾವಣೆಯಲ್ಲಿ ಬೀದಿ ದೀಪಗಳು ಕೆಟ್ಟು ಹೋಗಿವೆ. 2024-25 ರಲ್ಲಿ ನಮ್ಮ ವಾರ್ಡ್‌ನ ಬೀದಿ ದೀಪ ನಿರ್ವಹಣೆಗೆ ಮಾಡಿದ ವೆಚ್ಚದ ಮಾಹಿತಿ ನೀಡಿ.';
    expect(detectLanguage(kannada)).toBe('kn');
    const { intent, suitability, match } = analyze(storedTranslation(kannada) as string);
    expect(intent.level).toBe('State');
    expect(suitability.route).toBe('mixed');
    expect(match.recommended.id).toBe('municipal');
  });

  it('treats record requests that mention repairs as RTI, not grievance', () => {
    const { suitability } = analyze(
      'Provide the repair logs and maintenance contracts for streetlights in Ward 5 during 2024-25.'
    );
    expect(suitability.route).toBe('rti');
    expect(suitability.isSuitable).toBe(true);
  });

  it('gives the department to contact for a pure grievance', () => {
    const { suitability } = analyze('My ration card is not working at the fair price shop, please fix it.');
    expect(suitability.route).toBe('grievance');
    expect(suitability.grievanceGuidance?.contact?.department).toBe(
      'Department of Food, Civil Supplies and Consumer Affairs'
    );
  });
});

describe('Authority, ministry, and department routing', () => {
  it.each([
    ['Provide the status and file notings of my ration card application filed in 2025.', 'state-food'],
    ['Provide copies of FIR register entries and investigation status for FIR No. 112/2025 at Jayanagar police station.', 'state-police'],
    ['Provide my EPF claim status and reasons for rejection of my PF claim filed in 2025.', 'epfo'],
    ['Provide details of power cut hours and transformer repair records in my area during 2025.', 'state-electricity'],
    ['Provide copies of the mutation records and khata extract for survey number 45 in 2024.', 'state-revenue'],
  ])('%s → %s', (question, expectedId) => {
    const { match, suitability } = analyze(question);
    expect(suitability.isSuitable).toBe(true);
    expect(match.recommended.id).toBe(expectedId);
    expect(match.recommended.ministry.length).toBeGreaterThan(0);
    expect(match.recommended.department.length).toBeGreaterThan(0);
  });

  it('does not route a Bengaluru road request to the Karnataka health department', () => {
    const { match } = analyze('Provide the BBMP road repair expenditure for Bengaluru Ward 12 during 2024-25.');
    expect(match.recommended.id).toBe('municipal');
  });
});
