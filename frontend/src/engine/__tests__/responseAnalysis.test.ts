import { beforeEach, describe, expect, it } from 'vitest';
import { mockApi } from '../../services/mockApi';
import { mockResponseApi } from '../../services/mockResponseApi';
import { generateEvidenceAppeal } from '../appealGenerator';
import { extractFinancials, formatInr, formatInrCompact } from '../financialExtractor';
import { analyzeResponse, extractRequestedItems } from '../responseAnalyzer';
import { ROAD_APPLICATION, ROAD_RESPONSE } from './fixtures/responseFixtures';

describe('Reply analysis (item 9)', () => {
  it('reads the numbered points of the application, without the footer', () => {
    const items = extractRequestedItems(ROAD_APPLICATION);
    expect(items.map((i) => i.index)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(items[5].text).toBe('The defect liability period for the work as per the agreement.');
    expect(items.map((i) => i.asksForDocument)).toEqual([false, false, true, true, false, false]);
  });

  it('matches the example in the brief point by point', () => {
    const a = analyzeResponse({
      applicationText: ROAD_APPLICATION,
      responseText: ROAD_RESPONSE,
      receivedOn: '2026-02-12',
      filedOn: '2026-01-02',
    });
    expect(a.items.map((i) => [i.assessment, i.responseSummary])).toEqual([
      ['answered', '₹48 lakh'],
      ['answered', 'Provided'],
      ['missing', 'Not enclosed'],
      ['missing', 'Not addressed'],
      ['incomplete', 'Partial figures provided'],
      ['follow_up', 'Referred to another office'],
    ]);
    expect(a.pointWise).toBe(true);
    expect(a.summary).toBe('2 of 6 points answered, 1 incomplete, 2 missing, 1 needs follow-up.');
    expect(a.daysLate).toBe(11);
    expect(a.appealDeadline).toBe('2026-03-14');
  });

  it('matches an unnumbered reply sentence by sentence', () => {
    const a = analyzeResponse({
      applicationText:
        '1. The total budget sanctioned for streetlight maintenance in Ward 5 during 2024-25.\n2. A copy of the maintenance contract for streetlights in Ward 5.',
      responseText:
        'With reference to your application, an amount of Rs. 12,50,000/- was sanctioned for streetlight maintenance in Ward 5 for 2024-25. The maintenance contract for Ward 5 streetlights is enclosed as Annexure-A.',
      receivedOn: '2026-01-10',
    });
    expect(a.pointWise).toBe(false);
    expect(a.items.map((i) => [i.assessment, i.responseSummary])).toEqual([
      ['answered', '₹12.5 lakh'],
      ['answered', 'Copy enclosed'],
    ]);
    expect(a.grounds).toEqual([]);
  });

  it('flags a reply that does not relate to the application', () => {
    const a = analyzeResponse({
      applicationText:
        '1. The total budget sanctioned for road resurfacing in Ward 12.\n2. A copy of the completion certificate for the road work.',
      responseText:
        'Your request regarding pension arrears of the retired teacher has been noted and forwarded for verification of service book entries.',
      receivedOn: '2026-01-10',
    });
    expect(a.isLikelyUnrelated).toBe(true);
    expect(a.grounds[0].kind).toBe('unrelated');
  });
});

describe('Appeal grounds and evidence-backed appeal (item 10)', () => {
  const refusal = analyzeResponse({
    applicationText:
      '1. Copies of the inspection reports of the hospital for 2025.\n2. The list of doctors posted at the hospital in 2025.',
    responseText:
      'Point 1: The inspection reports cannot be provided.\nPoint 2: The information is exempt under Section 8(1)(j) of the RTI Act as it is personal information.',
    receivedOn: '2026-01-20',
    filedOn: '2026-01-01',
  });

  it('separates unexplained refusals from cited exemptions, which start unticked', () => {
    expect(refusal.items[1].exemptionCited).toBe('Section 8(1)(j)');
    const byKind = Object.fromEntries(refusal.grounds.map((g) => [g.kind, g]));
    expect(byKind.unexplained_refusal.suggested).toBe(true);
    expect(byKind.unexplained_refusal.provision).toContain('7(8)');
    expect(byKind.exemption_claimed.suggested).toBe(false);
  });

  it('builds the appeal only from the ticked grounds, quoting question and reply', async () => {
    window.localStorage.clear();
    const state = await mockApi.resetDemo();
    const request = state.requests[0];
    const grounds = analyzeResponse({
      applicationText: ROAD_APPLICATION,
      responseText: ROAD_RESPONSE,
      receivedOn: '2026-02-12',
      filedOn: '2026-01-02',
    }).grounds;
    const ticked = grounds.filter((g) => g.kind === 'missing_document');
    const letter = generateEvidenceAppeal(request, ticked, '01 Mar 2026');
    expect(letter).toContain('Subject: First Appeal under Section 19(1)');
    expect(letter).toContain('Point 3 — Requested document not provided');
    expect(letter).toContain('Information sought: "A copy of the quality inspection report');
    expect(letter).toContain('Reply received: "The quality inspection report is not enclosed');
    expect(letter).toContain('Direct the PIO to provide certified copies of the requested document (points 3, 4);');
    expect(letter).not.toContain('Referred elsewhere');
    expect(letter).not.toContain('free of charge');
  });
});

describe('Financial figures (item 11)', () => {
  it('labels figures by the words around them and computes the remaining allocation', () => {
    const f = extractFinancials(ROAD_RESPONSE);
    expect(f?.metrics.map((m) => [m.key, m.amountInr, m.source])).toEqual([
      ['sanctioned', 4800000, 'stated'],
      ['released', 4200000, 'stated'],
      ['expenditure', 3850000, 'stated'],
      ['remaining', 950000, 'computed'],
      ['unspent_released', 350000, 'computed'],
    ]);
    expect(f?.flags).toEqual([]);
  });

  it('flags inconsistent figures and ignores the RTI fee', () => {
    const f = extractFinancials(
      'The sanctioned amount is Rs. 2.5 crore and the amount released is Rs. 3 crore. Total expenditure incurred: Rs 3,10,00,000/-. The applicant paid the RTI fee of Rs. 10.'
    );
    expect(Object.fromEntries(f!.metrics.map((m) => [m.key, m.amountInr]))).toMatchObject({
      sanctioned: 25000000,
      released: 30000000,
      expenditure: 31000000,
    });
    expect(f?.flags).toHaveLength(3);
    expect(extractFinancials('No money figures here, only the year 2025.')).toBeUndefined();
  });

  it('formats rupees with Indian digit grouping', () => {
    expect(formatInr(4800000)).toBe('₹48,00,000');
    expect(formatInr(31000000)).toBe('₹3,10,00,000');
    expect(formatInrCompact(3850000)).toBe('₹38.5 lakh');
    expect(formatInrCompact(12500000)).toBe('₹1.25 crore');
  });
});

describe('Demo-mode reply flow', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await mockApi.resetDemo();
  });

  it('imports an RTI filed elsewhere, then records and analyzes its reply', async () => {
    await expect(
      mockResponseApi.importFiledRequest({ applicationText: 'too short', filedOn: '2026-01-02' })
    ).rejects.toThrow(/too short/);

    const imported = await mockResponseApi.importFiledRequest({
      applicationText: ROAD_APPLICATION,
      filedOn: '2026-01-02',
      registrationNumber: 'MCB/R/2026/00077',
    });
    expect(imported.registrationNumber).toBe('MCB/R/2026/00077');
    expect(imported.dueDate).toBe('2026-02-01');

    await expect(
      mockResponseApi.recordResponse(imported.id, { fileName: 'r.pdf', text: ROAD_RESPONSE, receivedOn: '2025-12-01' })
    ).rejects.toThrow(/before the application was filed/);

    const updated = await mockResponseApi.recordResponse(imported.id, {
      fileName: 'reply.pdf',
      text: ROAD_RESPONSE,
      receivedOn: '2026-02-12',
      pageCount: 2,
    });
    expect(updated.status).toBe('RESPONSE_RECEIVED');
    expect(updated.firstAppealDraft).toBeUndefined();
    expect(updated.response?.analysis.counts).toEqual({
      answered: 2,
      incomplete: 1,
      missing: 2,
      follow_up: 1,
      refused: 0,
    });
    expect(updated.timeline.at(-1)?.label).toBe('PIO Reply Received');

    const saved = await mockApi.saveFirstAppeal(imported.id, 'Appeal text');
    expect(saved.status).toBe('APPEAL_PREPARED');
    expect(saved.response?.fileName).toBe('reply.pdf');

    // A one-line appeal fails the blocking checks and cannot be filed.
    const weak = await mockApi.checkFirstAppeal(imported.id);
    expect(weak.filter((c) => c.blocking && !c.passed).map((c) => c.id)).toEqual(
      expect.arrayContaining(['addressed', 'grounds', 'relief', 'content'])
    );
    await expect(mockApi.fileFirstAppeal(imported.id, true)).rejects.toThrow(/Fix the appeal before filing/);

    // The evidence-backed appeal passes and is filed once.
    const grounds = updated.response!.analysis.grounds.filter((g) => g.suggested);
    await mockApi.saveFirstAppeal(imported.id, generateEvidenceAppeal(updated, grounds, '12 Feb 2026'));
    const checks = await mockApi.checkFirstAppeal(imported.id);
    expect(checks.filter((c) => c.blocking && !c.passed)).toEqual([]);
    await expect(mockApi.fileFirstAppeal(imported.id, false)).rejects.toThrow(/confirm/);
    const filed = await mockApi.fileFirstAppeal(imported.id, true);
    expect(filed.status).toBe('APPEAL_FILED');
    expect(filed.appealFiling?.reference).toMatch(/^FA\/\d{4}\/\d{5}$/);
    expect(filed.appealFiling?.basis).toBe('reply');
    expect(filed.timeline.at(-1)?.label).toContain('First Appeal Filed');
    await expect(mockApi.fileFirstAppeal(imported.id, true)).rejects.toThrow(/already been filed/);
    await expect(mockApi.saveFirstAppeal(imported.id, 'changed')).rejects.toThrow(/already been filed/);

    // A later reply keeps the filed appeal and its status.
    const again = await mockResponseApi.recordResponse(imported.id, {
      fileName: 'reply-2.pdf',
      text: ROAD_RESPONSE,
      receivedOn: '2026-02-13',
    });
    expect(again.status).toBe('APPEAL_FILED');
    expect(again.firstAppealDraft).toBe(filed.firstAppealDraft);
  });

  it('does not accept a reply before the application is filed', async () => {
    await expect(
      mockResponseApi.recordResponse(1, { fileName: 'r.pdf', text: ROAD_RESPONSE, receivedOn: '2026-02-12' })
    ).rejects.toThrow(/after the application has been filed/);
  });
});
