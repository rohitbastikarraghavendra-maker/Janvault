import { AUTHORITIES } from '../data/authorities';
import { generateFirstAppealDraft } from '../engine/appealGenerator';
import { matchAuthorities } from '../engine/authorityMatcher';
import {
  generateNextSection6Draft,
  generateSection6Draft,
} from '../engine/draftGenerator';
import { analyzeIntent, detectLanguage } from '../engine/intentAnalyzer';
import { runQualityChecks } from '../engine/qualityChecker';
import { evaluateSuitability } from '../engine/suitabilityEngine';
import { appealDeadline, checkFirstAppeal } from '../engine/appealChecker';
import type {
  AppealCheckItem,
  DemoStoreState,
  InputLanguage,
  RequestStatus,
  QualityCheckItem,
  RTIDocument,
  RTIRequest,
} from '../types/rti';
import type { AnalyzeOptions, RTIApiClient } from './api';
import { prepareEnglishQuestion, scriptLanguage, translateText } from './languageApi';
import { englishApplicationText } from '../engine/applicationText';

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
        label: 'Draft Prepared',
        detail: `Matched ${authorityMatch.recommended.name} (${authorityMatch.recommended.score}%) and drafted the Section 6 application.`,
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

export function reconcileOverdueStatuses(state: DemoStoreState): DemoStoreState {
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

export function loadStore(): DemoStoreState {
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

export function saveStore(state: DemoStoreState): void {
  writeRawStorage(DEMO_STORE_KEY, JSON.stringify(state));
}

/** Statuses after filing, when a PIO reply can be recorded. */
export const RESPONSE_STATUSES: RequestStatus[] = [
  'SUBMITTED',
  'OVERDUE',
  'RESPONSE_RECEIVED',
  'APPEAL_PREPARED',
  'APPEAL_FILED',
];

/** @internal Store helpers shared with mockResponseApi (the reply service). */
export function findRequestOrThrow(state: DemoStoreState, id: number): RTIRequest {
  const req = state.requests.find((item) => item.id === id);
  if (!req) {
    throw new Error(`RTI request #${id} not found.`);
  }
  return req;
}

export function replaceRequest(state: DemoStoreState, updated: RTIRequest): DemoStoreState {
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

  async analyzeQuestion(
    rawQuestion: string,
    existingRequestId?: number,
    options?: AnalyzeOptions
  ): Promise<RTIRequest> {
    const trimmed = rawQuestion.trim();
    if (!trimmed) {
      throw new Error('Please enter your question before continuing.');
    }

    // Translate Hindi / Kannada to English first (best effort), then analyze the English text.
    const prepared = await prepareEnglishQuestion(trimmed);
    const analysisText = prepared.englishQuestion ?? trimmed;
    const inputLanguage = options?.inputLanguage ?? scriptLanguage(trimmed);

    const state = loadStore();
    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
    const effectiveLabel = formatDemoDisplayDate(effectiveIso);

    const intent = { ...analyzeIntent(analysisText), language: detectLanguage(trimmed) };
    const suitability = evaluateSuitability(analysisText, intent);
    // For mixed requests, route the RTI part only — the grievance part goes elsewhere.
    const matchText = suitability.route === 'mixed' && suitability.rtiPortion
      ? suitability.rtiPortion
      : analysisText;
    if (matchText !== analysisText) {
      intent.subject = analyzeIntent(matchText).subject;
    }
    const authorityMatch = matchAuthorities(matchText, intent);
    const selectedAuthorityId = authorityMatch.recommended.id;
    const nextAction = suitability.isSuitable
      ? 'Review authority match'
      : suitability.route === 'mixed'
        ? 'Remove grievance part'
        : 'Review grievance guidance';
    const languageFields = {
      inputLanguage,
      englishQuestion: prepared.englishQuestion,
      translationStatus: prepared.translationStatus,
      draftLanguage: 'en' as const,
      englishDraftText: undefined,
    };

    const { draftText, draftSummary } = generateSection6Draft({
      rawQuestion: matchText,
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
        ...languageFields,
        intent,
        suitability,
        authorityMatch,
        selectedAuthorityId,
        draftText,
        draftSummary,
        qualityChecks,
        nextAction,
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
      ...languageFields,
      intent,
      suitability,
      authorityMatch,
      selectedAuthorityId,
      draftText,
      draftSummary,
      qualityChecks,
      documents: [],
      status: 'DRAFT',
      nextAction,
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
      rawQuestion: req.englishQuestion ?? req.rawQuestion,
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
      draftLanguage: 'en',
      englishDraftText: undefined,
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
      rawQuestion: req.englishQuestion ?? req.rawQuestion,
      intent: req.intent,
      authorityId,
      applicantName: req.applicant?.name,
      effectiveDate: formatDemoDisplayDate(effectiveIso),
    };

    // Regenerate cycles from the English source, even when a translated draft is showing.
    const currentEnglish = req.draftLanguage && req.draftLanguage !== 'en'
      ? (req.englishDraftText ?? req.draftText)
      : req.draftText;
    const { draftText, draftSummary } = options?.regenerate
      ? generateNextSection6Draft(draftParams, currentEnglish)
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
      draftLanguage: 'en',
      englishDraftText: undefined,
      qualityChecks,
      nextAction: 'Continue to filing',
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async updateDraftText(id: number, draftText: string): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    if ((req.draftLanguage ?? 'en') !== 'en') {
      throw new Error(
        'This is a reading copy of your application. The application is filed in English: switch the draft to English to edit it.'
      );
    }
    const qualityChecks = runQualityChecks({
      selectedAuthorityId: req.selectedAuthorityId,
      intent: req.intent,
      draftText,
    });
    const allPassed = qualityChecks.every((c) => c.passed);

    const updated: RTIRequest = {
      ...req,
      draftText,
      englishDraftText: undefined,
      qualityChecks,
      status: req.status === 'READY_TO_FILE' && !allPassed ? 'DRAFT' : req.status,
      nextAction: allPassed ? 'Continue to filing' : 'Remove offensive or garbled text',
    };
    saveStore(replaceRequest(state, updated));
    return updated;
  },

  async translateDraft(id: number, language: InputLanguage): Promise<RTIRequest> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    const current = req.draftLanguage ?? 'en';
    const englishSource = current === 'en' ? req.draftText : (req.englishDraftText ?? req.draftText);

    const draftText = language === 'en'
      ? englishSource
      : await translateText(englishSource, 'en', language);
    // Checks always run on the English application, which is what gets filed.
    const qualityChecks = runQualityChecks({
      selectedAuthorityId: req.selectedAuthorityId,
      intent: req.intent,
      draftText: englishSource,
    });
    const allPassed = qualityChecks.every((c) => c.passed);

    // Re-read the store: translation is async and the state may have changed meanwhile.
    const latest = loadStore();
    const updated: RTIRequest = {
      ...findRequestOrThrow(latest, id),
      draftText,
      draftLanguage: language,
      englishDraftText: language === 'en' ? undefined : englishSource,
      qualityChecks,
      nextAction: allPassed ? 'Continue to filing' : 'Remove offensive or garbled text',
    };
    saveStore(replaceRequest(latest, updated));
    return updated;
  },

  async validateDraft(id: number, draftText?: string): Promise<QualityCheckItem[]> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    // The application is checked in English; a Hindi / Kannada draft is only a reading copy.
    const isReadingCopy = (req.draftLanguage ?? 'en') !== 'en';
    const textToValidate = isReadingCopy ? englishApplicationText(req) : (draftText ?? req.draftText);
    const qualityChecks = runQualityChecks({
      selectedAuthorityId: req.selectedAuthorityId,
      intent: req.intent,
      draftText: textToValidate,
    });
    const updated: RTIRequest = {
      ...req,
      draftText: isReadingCopy ? req.draftText : textToValidate,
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
      draftText: englishApplicationText(req),
    });
    const allPassed = qualityChecks.every((c) => c.passed);
    if (!allPassed) {
      throw new Error('Remove offensive words or garbled text from the draft before filing.');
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
    if (req.appealFiling) {
      throw new Error('This First Appeal has already been filed and can no longer be changed.');
    }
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

  async checkFirstAppeal(id: number, appealText?: string): Promise<AppealCheckItem[]> {
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    return checkFirstAppeal({
      appealText: appealText ?? req.firstAppealDraft ?? '',
      registrationNumber: req.registrationNumber,
      deadline: appealDeadline(req),
      today: toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays)),
    });
  },

  async fileFirstAppeal(id: number, confirmed: boolean): Promise<RTIRequest> {
    if (!confirmed) throw new Error('Please confirm the appeal before filing it.');
    const state = loadStore();
    const req = findRequestOrThrow(state, id);
    if (req.appealFiling) throw new Error('This First Appeal has already been filed.');
    if (!req.firstAppealDraft?.trim()) throw new Error('Save the First Appeal before filing it.');
    const failed = (await mockApi.checkFirstAppeal(id))
      .filter((c) => c.blocking && !c.passed)
      .map((c) => c.title);
    if (failed.length > 0) throw new Error(`Fix the appeal before filing: ${failed.join('; ')}.`);

    const effectiveIso = toIsoDate(getEffectiveDateObj(state.demoDateOffsetDays));
    const reference = `FA/${effectiveIso.slice(0, 4)}/${String(id).padStart(5, '0')}`;
    const decisionDueBy = addDaysToIso(effectiveIso, 30);
    const faa =
      AUTHORITIES.find((a) => a.id === req.selectedAuthorityId)?.faaTitle ?? 'the First Appellate Authority';
    const updated: RTIRequest = {
      ...req,
      status: 'APPEAL_FILED',
      appealFiling: {
        reference,
        filedAt: effectiveIso,
        decisionDueBy,
        basis: req.response ? 'reply' : 'deemed_refusal',
      },
      nextAction: "Await the First Appellate Authority's decision",
      timeline: [
        ...req.timeline,
        {
          id: `appeal-filed-${id}-${effectiveIso}`,
          label: `First Appeal Filed (${reference})`,
          detail: `Filed with ${faa}. A decision is due within 30 days (by ${formatDemoDisplayDate(
            decisionDueBy
          )}), or 45 days with written reasons, under Section 19(6). If there is no decision, a second appeal lies with the Information Commission under Section 19(3).`,
          date: effectiveIso,
          kind: 'success',
        },
      ],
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
    const hasPostFiling = state.requests.some((r) => RESPONSE_STATUSES.includes(r.status));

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
