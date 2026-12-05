import { describe, expect, it } from 'vitest';
import { matchAuthorities } from '../authorityMatcher';
import { analyzeIntent, rankTopics } from '../intentAnalyzer';

function route(question: string) {
  const intent = analyzeIntent(question);
  return { intent, match: matchAuthorities(question, intent) };
}

/** Same cases as backend/tests/test_api.py → test_every_topic_routes_to_its_own_department. */
describe('Routing beyond health', () => {
  const cases: Record<string, string> = {
    'Provide the list of MGNREGA works sanctioned in my gram panchayat and the wages paid in 2024-25.': 'state-rdpr',
    'Provide the number of driving licence applications pending at the RTO in Mysuru.': 'state-transport',
    'Provide copies of the inspection reports of the water treatment plant supplying drinking water to Ward 5.': 'state-water',
    'Provide details of LPG subsidy paid to beneficiaries under Ujjwala Yojana in 2024.': 'mopng',
    'Provide the answer key and cut-off marks for the UPSC civil services preliminary examination 2025.': 'upsc',
    'Provide data on anganwadi centres functioning in Tumakuru district and funds released in 2024.': 'state-wcd',
    'Provide the list of protected monuments in Hampi and conservation expenditure for 2024-25.': 'asi',
    'Provide copies of the crop insurance claims rejected under PMFBY in 2024.': 'agriculture',
    'Provide the list of trains cancelled at Mysuru station in 2025.': 'railways',
    'Provide the passport application status records.': 'mea',
    'Provide the number of teachers appointed in government schools in Kalaburagi in 2024.': 'state-education',
  };

  it.each(Object.entries(cases))('%s → %s', (question, expected) => {
    expect(route(question).match.recommended.id).toBe(expected);
  });

  it('keeps central-only subjects Central even when a city is named', () => {
    expect(route('Provide the list of trains cancelled at Mysuru station in 2025.').intent.level).toBe('Central');
    const passport = route('How many passport applications are pending at the Bengaluru passport office?');
    expect(passport.match.recommended.id).toBe('mea');
    expect(passport.intent.level).toBe('Central');
    expect(passport.match.recommended.confidenceLabel).not.toBe('LOW CONFIDENCE');
  });

  it('does not guess a department when nothing matches', () => {
    const { match } = route('Provide copies of the records of the meeting held on 12 March 2025.');
    expect(match.recommended.id).toBe('unidentified');
    expect(match.recommended.confidenceLabel).toBe('LOW CONFIDENCE');
    expect(match.alternatives).toEqual([]);
  });

  it('prefers the citizen’s own state department without a needless clarifying question', () => {
    const { match } = route(
      'Provide the budget allocated and expenditure incurred by the Karnataka Department of Health and Family Welfare for district hospitals during 2024-25.'
    );
    expect(match.recommended.id).toBe('ka-health');
    expect(match.clarifyingQuestion).toBeUndefined();
  });

  it('scores topics by their most specific terms', () => {
    expect(rankTopics('details of old age pension sanctioned')[0].tag).toBe('Social welfare');
    expect(rankTopics('my pf withdrawal and pension claim')[0].tag).toBe('Provident fund');
    expect(rankTopics('rti application for drinking water supply records')[0].tag).toBe('Water resources');
    expect(rankTopics('status of my rti application')[0].tag).toBe('Governance and public grievances');
  });
});
