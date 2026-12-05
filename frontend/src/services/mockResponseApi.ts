import { matchAuthorities } from '../engine/authorityMatcher';
import { englishApplicationText } from '../engine/applicationText';
import { analyzeIntent, detectLanguage } from '../engine/intentAnalyzer';
import { analyzeResponse } from '../engine/responseAnalyzer';
import { evaluateSuitability } from '../engine/suitabilityEngine';
import type {
  ImportFiledRequestInput,
  InputLanguage,
  RecordResponseInput,
  RTIRequest,
  TranslationStatus,
} from '../types/rti';
import type { ResponseApiClient } from './api';
import { scriptLanguage, translateText } from './languageApi';
import {
  addDaysToIso,
  findRequestOrThrow,
  formatDemoDisplayDate,
  getEffectiveDateObj,
  loadStore,
  reconcileOverdueStatuses,
  replaceRequest,
  RESPONSE_STATUSES,
  saveStore,
  toIsoDate,
} from './mockApi';

/**
 * The response engine as its own service (demo mode): PIO replies, and RTIs filed
 * outside the app. Mirrors backend/app/routers/responses.py (/api/responses).
 */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Replies longer than this are almost certainly not a single RTI reply. */
export const MAX_RESPONSE_CHARS = 200_000;

function assertIsoDate(value: string, label: string): void {
  if (!ISO_DATE_RE.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Error(`Please enter a valid ${label}.`);
  }
}

/** Translates Hindi / Kannada text to English for analysis (best effort, never throws). */
async function englishForAnalysis(
  text: string
): Promise<{ language: InputLanguage; englishText?: string; translationStatus: TranslationStatus }> {
  const language = scriptLanguage(text);
  if (language === 'en') return { language, translationStatus: 'not_needed' };
  try {
    const englishText = (await translateText(text, language, 'en')).trim();
    return englishText
      ? { language, englishText, translationStatus: 'translated' }
      : { language, translationStatus: 'unavailable' };
  } catch {
    return { language, translationStatus: 'unavailable' };
  }
}

export const mockResponseApi: ResponseApiClient = {
  async recordResponse(id: number, input: RecordResponseInput): Promise<RTIRequest> {
    const text = input.text.trim();
    if (text.replace(/\s/g, '').length < 40) {
      throw new Error('The reply text is too short to analyze. Upload the PDF or paste the full reply.');
    }
    if (text.length > MAX_RESPONSE_CHARS) {
      throw new Error('The reply is too long to analyze. Please upload only the PIO\'s reply.');
    }
    assertIsoDate(input.receivedOn, 'date on which you received the reply');

    const req = findRequestOrThrow(loadStore(), id);
    if (!RESPONSE_STATUSES.includes(req.status)) {
      throw new Error('A reply can be recorded only after the application has been filed.');
    }
    if (req.filedAt && input.receivedOn < req.filedAt) {
      throw new Error('The reply cannot be dated before the application was filed.');
    }

    const language = await englishForAnalysis(text);
    const analysis = analyzeResponse({
      applicationText: englishApplicationText(req),
      responseText: language.englishText ?? text,
      receivedOn: input.receivedOn,
      filedOn: req.filedAt,
      dueDate: req.dueDate,
    });

    // Re-read the store: translation is async and the state may have changed meanwhile.
    const latest = loadStore();
    const current = findRequestOrThrow(latest, id);
    const effectiveIso = toIsoDate(getEffectiveDateObj(latest.demoDateOffsetDays));
    const suggested = analysis.grounds.filter((g) => g.suggested).length;

    const updated: RTIRequest = {
      ...current,
      response: {
        fileName: input.fileName.trim() || 'Pasted reply',
        receivedOn: input.receivedOn,
        pageCount: input.pageCount,
        text,
        ...language,
        analysis,
        analyzedAt: effectiveIso,
      },
      // A filed appeal stands; otherwise the reply moves the request on.
      ...(current.appealFiling
        ? {}
        : {
            status: 'RESPONSE_RECEIVED' as const,
            // The deemed-refusal appeal no longer fits once a reply exists.
            firstAppealDraft: undefined,
            nextAction:
              suggested > 0 ? 'Review possible appeal grounds' : 'Check the reply and its documents',
          }),
      timeline: [
        ...current.timeline.filter((e) => !e.id.startsWith(`response-${id}-`)),
        {
          id: `response-${id}-${effectiveIso}`,
          label: 'PIO Reply Received',
          detail: `Reply dated ${formatDemoDisplayDate(input.receivedOn)} analyzed: ${analysis.summary}`,
          date: input.receivedOn,
          kind: analysis.counts.answered === analysis.items.length ? 'success' : 'warning',
        },
      ],
    };
    saveStore(replaceRequest(latest, updated));
    return updated;
  },

  async importFiledRequest(input: ImportFiledRequestInput): Promise<RTIRequest> {
    const text = input.applicationText.trim();
    if (text.replace(/\s/g, '').length < 40) {
      throw new Error('The application text is too short. Upload the PDF of your RTI application or paste its text.');
    }
    if (text.length > MAX_RESPONSE_CHARS) {
      throw new Error('The application text is too long.');
    }
    assertIsoDate(input.filedOn, 'filing date');
    const todayIso = toIsoDate(getEffectiveDateObj(loadStore().demoDateOffsetDays));
    if (input.filedOn > todayIso) {
      throw new Error('The filing date cannot be in the future.');
    }

    const language = await englishForAnalysis(text);
    const analysisText = language.englishText ?? text;
    const intent = { ...analyzeIntent(analysisText), language: detectLanguage(text) };
    const suitability = evaluateSuitability(analysisText, intent);
    const authorityMatch = matchAuthorities(analysisText, intent);

    const state = loadStore();
    const newId = state.nextId;
    const dueDate = addDaysToIso(input.filedOn, 30);
    const registrationNumber = input.registrationNumber?.trim() || undefined;
    const created: RTIRequest = {
      id: newId,
      registrationNumber,
      rawQuestion: text,
      inputLanguage: language.language,
      englishQuestion: language.englishText,
      translationStatus: language.translationStatus,
      intent,
      suitability,
      authorityMatch,
      selectedAuthorityId: authorityMatch.recommended.id,
      draftText: text,
      draftSummary: `RTI application filed outside RTI Navigator${input.fileName ? ` (${input.fileName})` : ''}.`,
      draftLanguage: language.language,
      englishDraftText: language.englishText,
      qualityChecks: [],
      documents: [],
      status: 'SUBMITTED',
      nextAction: 'Upload the PIO reply',
      createdAt: todayIso,
      filedAt: input.filedOn,
      dueDate,
      timeline: [
        {
          id: `imported-${newId}`,
          label: `Application Imported${registrationNumber ? ` (${registrationNumber})` : ''}`,
          detail: `Filed on ${formatDemoDisplayDate(input.filedOn)} with ${authorityMatch.recommended.name} (best match). Statutory reply due by ${formatDemoDisplayDate(dueDate)}.`,
          date: input.filedOn,
          kind: 'info',
        },
      ],
    };
    const nextState = reconcileOverdueStatuses({
      ...state,
      nextId: newId + 1,
      activeRequestId: newId,
      requests: [created, ...state.requests],
    });
    saveStore(nextState);
    return findRequestOrThrow(nextState, newId);
  },
};
