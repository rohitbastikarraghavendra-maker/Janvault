import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_STORE_KEY, mockApi } from '../mockApi';

describe('mockApi — Seed State, Filing Wizard & 30-Day Overdue Transition', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await mockApi.resetDemo();
  });

  it('seeds initial state with offset 0, nextId 2, and 1 READY_TO_FILE Union Health item (0/0/0 post-filing KPIs)', async () => {
    const state = await mockApi.getStoreState();
    expect(state.demoDateOffsetDays).toBe(0);
    expect(state.nextId).toBe(2);
    expect(state.requests).toHaveLength(1);

    const seed = state.requests[0];
    expect(seed.id).toBe(1);
    expect(seed.status).toBe('READY_TO_FILE');
    expect(seed.selectedAuthorityId).toBe('mohfw');
    expect(seed.authorityMatch?.recommended.score).toBe(92);
    expect(seed.nextAction).toBe('Complete applicant details');

    const activeCount = state.requests.filter((r) => r.status === 'SUBMITTED').length;
    const overdueCount = state.requests.filter((r) => r.status === 'OVERDUE').length;
    const submittedCount = state.requests.filter(
      (r) =>
        r.status === 'SUBMITTED' ||
        r.status === 'OVERDUE' ||
        r.status === 'APPEAL_PREPARED'
    ).length;
    expect(activeCount).toBe(0);
    expect(overdueCount).toBe(0);
    expect(submittedCount).toBe(0);
  });

  it('enforces demo OTP 123456, simulated payment success/failure, and RTI/YYYY/NNNNN submission', async () => {
    await expect(
      mockApi.saveApplicant(1, {
        name: 'Demo Applicant',
        email: 'demo@example.com',
        mobile: '9999999999',
        otp: '000000',
      })
    ).rejects.toThrow(/123456/);

    const afterApplicant = await mockApi.saveApplicant(1, {
      name: 'Demo Applicant',
      email: 'demo@example.com',
      mobile: '9999999999',
      otp: '123456',
    });
    expect(afterApplicant.applicant?.otpVerified).toBe(true);

    const failedPay = await mockApi.processPayment(1, 'FAILED');
    expect(failedPay.payment?.status).toBe('FAILED');
    await expect(mockApi.submitRequest(1, true)).rejects.toThrow(/payment/i);

    const successPay = await mockApi.processPayment(1, 'SUCCESS');
    expect(successPay.payment?.status).toBe('SUCCESS');
    expect(successPay.payment?.amountInr).toBe(10);

    const submitted = await mockApi.submitRequest(1, true);
    expect(submitted.status).toBe('SUBMITTED');
    expect(submitted.registrationNumber).toMatch(/^RTI\/\d{4}\/\d{5}$/);
    expect(submitted.filedAt).toBeDefined();
    expect(submitted.dueDate).toBeDefined();
  });

  it('keeps SUBMITTED at +7d and transitions to OVERDUE with Section 19(1) First Appeal at +31d', async () => {
    await mockApi.saveApplicant(1, {
      name: 'Demo Applicant',
      email: 'demo@example.com',
      mobile: '9999999999',
      otp: '123456',
    });
    await mockApi.processPayment(1, 'SUCCESS');
    await mockApi.submitRequest(1, true);

    const after7 = await mockApi.advanceDemoClock(7);
    expect(after7.demoDateOffsetDays).toBe(7);
    expect(after7.requests[0].status).toBe('SUBMITTED');

    const after31 = await mockApi.advanceDemoClock(24); // total +31 days
    expect(after31.demoDateOffsetDays).toBe(31);
    expect(after31.requests[0].status).toBe('OVERDUE');
    expect(after31.requests[0].firstAppealDraft).toContain('Section 19(1)');

    const savedAppeal = await mockApi.saveFirstAppeal(
      1,
      `${after31.requests[0].firstAppealDraft}\n\nSubmitted via Demo.`
    );
    expect(savedAppeal.status).toBe('APPEAL_PREPARED');
  });

  it('supports one-click runThirtyDayDemo() and resetDemo() localStorage reset', async () => {
    const overdueState = await mockApi.runThirtyDayDemo();
    expect(overdueState.demoDateOffsetDays).toBe(31);
    expect(overdueState.requests[0].status).toBe('OVERDUE');
    expect(overdueState.requests[0].registrationNumber).toMatch(/^RTI\/\d{4}\/\d{5}$/);

    expect(window.localStorage.getItem(DEMO_STORE_KEY)).not.toBeNull();

    const resetState = await mockApi.resetDemo();
    expect(resetState.demoDateOffsetDays).toBe(0);
    expect(resetState.requests).toHaveLength(1);
    expect(resetState.requests[0].status).toBe('READY_TO_FILE');
    expect(resetState.requests[0].registrationNumber).toBeUndefined();
  });
});
