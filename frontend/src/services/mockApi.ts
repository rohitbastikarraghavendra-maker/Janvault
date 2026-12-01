import { AUTHORITIES } from '../data/authorities';
import { generateFirstAppealDraft } from '../engine/appealGenerator';
import { matchAuthorities } from '../engine/authorityMatcher';
import {
  generateNextSection6Draft,
  generateSection6Draft,
} from '../engine/draftGenerator';
import { analyzeIntent } from '../engine/intentAnalyzer';
import { runQualityChecks } from '../engine/qualityChecker';
import { evaluateSuitability } from '../engine/suitabilityEngine';
import type {
  DemoStoreState,
  QualityCheckItem,
  RTIDocument,
  RTIRequest,
} from '../types/rti';
import type { RTIApiClient } from './api';

export const DEMO_STORE_KEY = 'rti_navigator_demo_state_v1';
const DEMO_OTP = '123456';

const memoryFallback = new Map<string, string>();

function readRawStorage(key: string): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Fall back to in-memory map
  }
  return memoryFallback.get(key) ?? null;
}

function writeRawStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
      return;
    }
  } catch {
    // Fall back to in-memory map
  }
  memoryFallback.set(key, value);
}

function removeRawStorage(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage removal errors
  }
  memoryFallback.delete(key);
}

export function getEffectiveDateObj(offsetDays: number, baseDate: Date = new Date()): Date {
  const d = new Date(
    Date.UTC(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate())
  );
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysToIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return toIsoDate(dt);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDemoDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = String(dt.getUTCDate()).padStart(2, '0');
  const mon = MONTHS[dt.getUTCMonth()];
  const year = dt.getUTCFullYear();
  return `${day} ${mon} ${year}`;
}

function createSeedRequest(effectiveIso: string): RTIRequest {
  const rawQuestion = 'How much did Ministry of Health spend on government hospitals in 2025?';
  const intent = analyzeIntent(rawQuestion);
  const suitability = evaluateSuitability(rawQuestion, intent);
  const authorityMatch = matchAuthorities(rawQuestion, intent);
  const selectedAuthorityId = authorityMatch.recommended.id;
  const { draftText, draftSummary } = generateSection6Draft({
    rawQuestion,
    intent,
    authorityId: selectedAuthorityId,
    applicantName: 'Demo Applicant',
    effectiveDate: formatDemoDisplayDate(effectiveIso),
  });
  const qualityChecks = runQualityChecks({
    selectedAuthorityId,
    intent,
    draftText,
  });

  return {
    id: 1,
    rawQuestion,
    intent,
    suitability,
    authorityMatch,
    selectedAuthorityId,
    draftText,
    draftSummary,
    qualityChecks,
    documents: [],
    status: 'READY_TO_FILE',
    nextAction: 'Complete applicant details',
    createdAt: effectiveIso,
    timeline: [
      {
        id: 'seed-1-created',
        label: 'Draft & Quality Checks Passed',
        detail: `Matched ${authorityMatch.recommended.name} (${authorityMatch.recommended.score}%) and verified all 5 statutory checks.`,
        date: effectiveIso,
        kind: 'success',
      },
    ],
  };
}

export function createInitialSeedState(): DemoStoreState {
  const effectiveIso = toIsoDate(getEffectiveDateObj(0));
  return {
    demoDateOffsetDays: 0,
    nextId: 2,
    activeRequestId: 1,
    requests: [createSeedRequest(effectiveIso)],
  };
}

function reconcileOverdueStatuses(state: DemoStoreState): DemoStoreState {
  const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
  const effectiveLabel = formatDemoDisplayDate(effectiveIso);

  const updatedRequests = state.requests.map((req) => {
    if (req.status !== 'SUBMITTED' || !req.dueDate) {
      return req;
    }
    if (effectiveIso > req.dueDate) {
      const firstAppealDraft =
        req.firstAppealDraft ?? generateFirstAppealDraft(req, effectiveLabel);
      return {
        ...req,
        status: 'OVERDUE' as const,
        nextAction: 'Prepare Section 19(1) First Appeal',
        firstAppealDraft,
        timeline: [
          ...req.timeline,
          {
            id: `overdue-${req.id}-${effectiveIso}`,
            label: '30-Day Statutory Deadline Expired',
            detail: `No response recorded by ${formatDemoDisplayDate(
              req.dueDate
            )}. Deemed refusal under Section 7(2); Section 19(1) First Appeal unlocked.`,
            date: effectiveIso,
            kind: 'danger' as const,
          },
        ],
      };
    }
    return req;
  });

  return { ...state, requests: updatedRequests };
}

function loadStore(): DemoStoreState {
  const raw = readRawStorage(DEMO_STORE_KEY);
  if (!raw) {
    const seed = createInitialSeedState();
    saveStore(seed);
    return seed;
  }
  try {
    const parsed = JSON.parse(raw) as DemoStoreState;
    if (!parsed || !Array.isArray(parsed.requests)) {
      throw new Error('Invalid store');
    }
    const reconciled = reconcileOverdueStatuses(parsed);
    saveStore(reconciled);
    return reconciled;
  } catch {
    const seed = createInitialSeedState();
    saveStore(seed);
    return seed;
  }
}

function saveStore(state: DemoStoreState): void {
  writeRawStorage(DEMO_STORE_KEY, JSON.stringify(state));
}

function findRequestOrThrow(state: DemoStoreState, id: number): RTIRequest {
  const req = state.requests.find((item) => item.id === id);
  if (!req) {
    throw new Error(`RTI request #${id} not found.`);
  }
  return req;
}

function replaceRequest(state: DemoStoreState, updated: RTIRequest): DemoStoreState {
  return {
    ...state,
    requests: state.requests.map((item) => (item.id === updated.id ? updated : item)),
  };
}

export const mockApi: RTIApiClient = {
  async getStoreState(): Promise<DemoStoreState> {
    return loadStore();
  },

  async listRequests(): Promise<RTIRequest[]> {
    const state = loadStore();
    return state.requests;
  },

  async getRequest(id: number): Promise<RTIRequest | null> {
    const state = loadStore();
    return state.requests.find((r) => r.id === id) ?? null;
  },

  async setActiveRequest(id: number | null): Promise<void> {
    const state = loadStore();
    saveStore({ ...state, activeRequestId: id });
  },

  async analyzeQuestion(rawQuestion: string, existingRequestId?: number): Promise<RTIRequest> {
    const trimmed = rawQuestion.trim();
    if (!trimmed) {
      throw new Error('Please enter your question before continuing.');
    }

    const state = loadStore();
    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
    const effectiveLabel = formatDemoDisplayDate(effectiveIso);

    const intent = analyzeIntent(trimmed);
    const suitability = evaluateSuitability(trimmed, intent);
    const authorityMatch = matchAuthorities(trimmed, intent);
    const selectedAuthorityId = authorityMatch.recommended.id;

    const { draftText, draftSummary } = generateSection6Draft({
      rawQuestion: trimmed,
      intent,
      authorityId: selectedAuthorityId,
      effectiveDate: effectiveLabel,
    });
    const qualityChecks = runQualityChecks({
      selectedAuthorityId,
      intent,
      draftText,
    });

    const isUpdate =
      existingRequestId !== undefined &&
      state.requests.some((r) => r.id === existingRequestId && r.status === 'DRAFT');

    if (isUpdate && existingRequestId !== undefined) {
      const existing = findRequestOrThrow(state, existingRequestId);
      const updated: RTIRequest = {
        ...existing,
        rawQuestion: trimmed,
        intent,
        suitability,
        authorityMatch,
        selectedAuthorityId,
        draftText,
        draftSummary,
        qualityChecks,
        nextAction: suitability.isSuitable ? 'Review authority match' : 'Review grievance guidance',
      };
      const nextState: DemoStoreState = {
        ...replaceRequest(state, updated),
        activeRequestId: updated.id,
      };
      saveStore(nextState);
      return updated;
    }

    const newId = state.nextId;
    const created: RTIRequest = {
      id: newId,
      rawQuestion: trimmed,
      intent,
      suitability,
      authorityMatch,
      selectedAuthorityId,
      draftText,
      draftSummary,
      qualityChecks,
      documents: [],
      status: 'DRAFT',
      nextAction: suitability.isSuitable ? 'Review authority match' : 'Review grievance guidance',
      createdAt: effectiveIso,
      timeline: [
        {
          id: `created-${newId}`,
          label: 'Request Created',
          detail: `Analyzed question (${intent.language.toUpperCase()}) under ${intent.level} jurisdiction.`,
          date: effectiveIso,
          kind: 'info',
        },
      ],
    };

    const nextState: DemoStoreState = {
      ...state,
      nextId: newId + 1,
      activeRequestId: newId,
      requests: [created, ...state.requests],
    };
    saveStore(nextState);
    return created;
  },

  async selectAuthority(id: number, authorityId: string): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const exists = AUTHORITIES.some((a) => a.id === authorityId);
    if (!exists) {
      throw new Error(`Unknown authority ID: ${authorityId}`);
    }

    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
    const { draftText, draftSummary } = generateSection6Draft({
      rawQuestion: req.rawQuestion,
      intent: req.intent,
      authorityId,
      applicantName: req.applicant?.name,
      effectiveDate: formatDemoDisplayDate(effectiveIso),
    });
    const qualityChecks = runQualityChecks({
      selectedAuthorityId: authorityId,
      intent: req.intent,
      draftText,
    });

    const updated: RTIRequest = {
      ...req,
      selectedAuthorityId: authorityId,
      draftText,
      draftSummary,
      qualityChecks,
      nextAction: 'Prepare Section 6 draft',
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async generateDraft(
    id: number,
    options?: { authorityId?: string; regenerate?: boolean }
  ): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
    const authorityId = options?.authorityId ?? req.selectedAuthorityId;

    const draftParams = {
      rawQuestion: req.rawQuestion,
      intent: req.intent,
      authorityId,
      applicantName: req.applicant?.name,
      effectiveDate: formatDemoDisplayDate(effectiveIso),
    };

    const { draftText, draftSummary } = options?.regenerate
      ? generateNextSection6Draft(draftParams, req.draftText)
      : generateSection6Draft(draftParams);

    const qualityChecks = runQualityChecks({
      selectedAuthorityId: authorityId,
      intent: req.intent,
      draftText,
    });

    const updated: RTIRequest = {
      ...req,
      selectedAuthorityId: authorityId,
      draftText,
      draftSummary,
      qualityChecks,
      nextAction: 'Run quality checks',
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async updateDraftText(id: number, draftText: string): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const qualityChecks = runQualityChecks({
      selectedAuthorityId: req.selectedAuthorityId,
      intent: req.intent,
      draftText,
    });
    const allPassed = qualityChecks.every((c) => c.passed);

    const updated: RTIRequest = {
      ...req,
      draftText,
      qualityChecks,
      status: req.status === 'READY_TO_FILE' && !allPassed ? 'DRAFT' : req.status,
      nextAction: allPassed ? 'Ready for quality review' : 'Fix draft quality checks',
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async validateDraft(id: number, draftText?: string): Promise<QualityCheckItem[]> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const textToValidate = draftText ?? req.draftText;
    const qualityChecks = runQualityChecks({
      selectedAuthorityId: req.selectedAuthorityId,
      intent: req.intent,
      draftText: textToValidate,
    });
    const updated: RTIRequest = {
      ...req,
      draftText: textToValidate,
      qualityChecks,
    };
    saveStore(replaceRequest(state, updated));
    return qualityChecks;
  },

  async markReadyToFile(id: number): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const qualityChecks = runQualityChecks({
      selectedAuthorityId: req.selectedAuthorityId,
      intent: req.intent,
      draftText: req.draftText,
    });
    const allPassed = qualityChecks.every((c) => c.passed);
    if (!allPassed) {
      throw new Error('All five statutory checks must pass before filing.');
    }

    const updated: RTIRequest = {
      ...req,
      qualityChecks,
      status: req.status === 'DRAFT' ? 'READY_TO_FILE' : req.status,
      nextAction: 'Complete applicant details',
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async saveApplicant(
    id: number,
    payload: {
      name: string;
      email: string;
      mobile: string;
      otp: string;
      isBplExempt?: boolean;
    }
  ): Promise<RTIRequest> {
    if (payload.otp.trim() !== DEMO_OTP) {
      throw new Error('Invalid OTP. Please enter demo OTP 123456.');
    }
    const state = loadStore();
    const req = findRequestOrThrow(state, id);

    const updated: RTIRequest = {
      ...req,
      applicant: {
        name: payload.name.trim(),
        email: payload.email.trim(),
        mobile: payload.mobile.trim(),
        otpVerified: true,
        isBplExempt: Boolean(payload.isBplExempt),
      },
      nextAction: 'Attach supporting documents or pay fee',
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async addDocument(
    id: number,
    doc: Omit<RTIDocument, 'id' | 'uploadedAt'>
  ): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));

    const newDoc: RTIDocument = {
      ...doc,
      id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      uploadedAt: effectiveIso,
    };
    const updated: RTIRequest = {
      ...req,
      documents: [...req.documents, newDoc],
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async removeDocument(id: number, docId: string): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const updated: RTIRequest = {
      ...req,
      documents: req.documents.filter((d) => d.id !== docId),
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async processPayment(
    id: number,
    simulateResult: 'SUCCESS' | 'FAILED'
  ): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
    const amountInr: 10 | 0 = req.applicant?.isBplExempt ? 0 : 10;

    const payment =
      simulateResult === 'SUCCESS'
        ? {
            amountInr,
            status: 'SUCCESS' as const,
            transactionRef: `TXN-DEMO-${String(id).padStart(3, '0')}-${String(
              Math.floor(1000 + Math.random() * 9000)
            )}`,
            paidAt: effectiveIso,
          }
        : {
            amountInr,
            status: 'FAILED' as const,
          };

    const updated: RTIRequest = {
      ...req,
      payment,
      nextAction:
        simulateResult === 'SUCCESS'
          ? 'Review and submit application'
          : 'Retry simulated ₹10 payment',
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async submitRequest(id: number, confirmed: boolean): Promise<RTIRequest> {
    if (!confirmed) {
      throw new Error('Please confirm the accuracy declaration before submitting.');
    }
    const state = loadStore();
    const req = findRequestOrThrow(state, id);

    if (!req.applicant?.otpVerified) {
      throw new Error('Applicant OTP verification is required before submission.');
    }
    if (req.payment?.status !== 'SUCCESS') {
      throw new Error('Statutory fee payment must succeed before submission.');
    }

    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
    const year = effectiveIso.slice(0, 4);
    const registrationNumber =
      req.registrationNumber ?? `RTI/${year}/${String(id).padStart(5, '0')}`;
    const dueDate = addDaysToIso(effectiveIso, 30);

    const authorityName =
      AUTHORITIES.find((a) => a.id === req.selectedAuthorityId)?.name ??
      req.authorityMatch?.recommended.name ??
      'Public Authority';

    const updated: RTIRequest = {
      ...req,
      registrationNumber,
      status: 'SUBMITTED',
      filedAt: effectiveIso,
      dueDate,
      nextAction: 'Track 30-day statutory deadline',
      timeline: [
        ...req.timeline,
        {
          id: `submitted-${id}-${effectiveIso}`,
          label: `Application Submitted (${registrationNumber})`,
          detail: `Filed electronically with ${authorityName}. Statutory 30-day response window expires on ${formatDemoDisplayDate(
            dueDate
          )}.`,
          date: effectiveIso,
          kind: 'success',
        },
      ],
    };

    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async saveFirstAppeal(id: number, firstAppealDraft: string): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));

    const alreadyRecorded = req.timeline.some((e) => e.id.startsWith(`appeal-${id}`));
    const timeline = alreadyRecorded
      ? req.timeline
      : [
          ...req.timeline,
          {
            id: `appeal-${id}-${effectiveIso}`,
            label: 'Section 19(1) First Appeal Prepared',
            detail: 'First Appeal draft saved for submission to the First Appellate Authority.',
            date: effectiveIso,
            kind: 'warning' as const,
          },
        ];

    const updated: RTIRequest = {
      ...req,
      firstAppealDraft,
      status: 'APPEAL_PREPARED',
      nextAction: 'Submit or download Section 19(1) First Appeal',
      timeline,
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async advanceDemoClock(days: number): Promise<DemoStoreState> {
    const state = loadStore();
    const nextState = reconcileOverdueStatuses({
      ...state,
      demoDateOffsetDays: state.demoDateOffsetDays + days,
    });
    saveStore(nextState);
    return nextState;
  },

  async runThirtyDayDemo(): Promise<DemoStoreState> {
    let state = loadStore();
    const hasPostFiling = state.requests.some(
      (r) =>
        r.status === 'SUBMITTED' ||
        r.status === 'OVERDUE' ||
        r.status === 'APPEAL_PREPARED'
    );

    if (!hasPostFiling) {
      let target = state.requests.find((r) => r.status === 'READY_TO_FILE') ?? state.requests[0];
      if (!target) {
        const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
        target = createSeedRequest(effectiveIso);
        state = {
          ...state,
          requests: [target],
          activeRequestId: target.id,
        };
        saveStore(state);
      }
      await mockApi.saveApplicant(target.id, {
        name: 'Demo Applicant',
        email: 'demo@example.com',
        mobile: '9999999999',
        otp: DEMO_OTP,
        isBplExempt: false,
      });
      await mockApi.processPayment(target.id, 'SUCCESS');
      await mockApi.submitRequest(target.id, true);
    }

    return mockApi.advanceDemoClock(31);
  },

  async resetDemo(): Promise<DemoStoreState> {
    removeRawStorage(DEMO_STORE_KEY);
    const seed = createInitialSeedState();
    saveStore(seed);
    return seed;
  },
};
