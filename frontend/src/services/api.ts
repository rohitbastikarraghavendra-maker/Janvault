import type {
  AppealCheckItem,
  DemoStoreState,
  ImportFiledRequestInput,
  InputLanguage,
  QualityCheckItem,
  RecordResponseInput,
  RTIDocument,
  RTIRequest,
} from '../types/rti';
import { httpApi } from './httpApi';
import { httpResponseApi } from './httpResponseApi';
import { mockResponseApi } from './mockResponseApi';
import {
  formatDemoDisplayDate,
  getEffectiveDateObj,
  mockApi,
  toIsoDate,
} from './mockApi';

export { formatDemoDisplayDate, getEffectiveDateObj, toIsoDate };
export {
  isLanguageServiceEnabled,
  LANGUAGE_LABELS,
  LANGUAGE_NAMES_EN,
  MAX_RECORDING_SECONDS,
  scriptLanguage,
  transcribeAudio,
} from './languageApi';
export type { TranscriptionResult } from './languageApi';
export { extractPdfText, MAX_PDF_BYTES, PdfTextError } from './pdfText';
export type { ExtractedPdf } from './pdfText';

export interface AnalyzeOptions {
  /** Language the citizen chose; kept as their preferred language for later outputs. */
  inputLanguage?: InputLanguage;
}

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'rti_theme';

/**
 * Reads the persisted UI theme preference or falls back to system preference.
 * Kept inside src/services/api.ts so UI components never access localStorage directly.
 */
export function getThemePreference(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return 'light';
}

/**
 * Persists the user's theme preference in localStorage['rti_theme'].
 */
export function setThemePreference(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export interface RTIApiClient {
  getStoreState(): Promise<DemoStoreState>;
  listRequests(): Promise<RTIRequest[]>;
  getRequest(id: number): Promise<RTIRequest | null>;
  setActiveRequest(id: number | null): Promise<void>;
  analyzeQuestion(
    rawQuestion: string,
    existingRequestId?: number,
    options?: AnalyzeOptions
  ): Promise<RTIRequest>;
  selectAuthority(id: number, authorityId: string): Promise<RTIRequest>;
  generateDraft(
    id: number,
    options?: { authorityId?: string; regenerate?: boolean }
  ): Promise<RTIRequest>;
  updateDraftText(id: number, draftText: string): Promise<RTIRequest>;
  /** Translates the draft into English, Hindi, or Kannada (from its English source). */
  translateDraft(id: number, language: InputLanguage): Promise<RTIRequest>;
  validateDraft(id: number, draftText?: string): Promise<QualityCheckItem[]>;
  markReadyToFile(id: number): Promise<RTIRequest>;
  saveApplicant(
    id: number,
    payload: {
      name: string;
      email: string;
      mobile: string;
      otp: string;
      isBplExempt?: boolean;
    }
  ): Promise<RTIRequest>;
  addDocument(
    id: number,
    doc: Omit<RTIDocument, 'id' | 'uploadedAt'>
  ): Promise<RTIRequest>;
  removeDocument(id: number, docId: string): Promise<RTIRequest>;
  processPayment(id: number, simulateResult: 'SUCCESS' | 'FAILED'): Promise<RTIRequest>;
  submitRequest(id: number, confirmed: boolean): Promise<RTIRequest>;
  saveFirstAppeal(id: number, firstAppealDraft: string): Promise<RTIRequest>;
  /** Pre-filing review of the First Appeal (the saved draft unless text is given). */
  checkFirstAppeal(id: number, appealText?: string): Promise<AppealCheckItem[]>;
  /** Files the saved First Appeal with the First Appellate Authority. */
  fileFirstAppeal(id: number, confirmed: boolean): Promise<RTIRequest>;
  advanceDemoClock(days: number): Promise<DemoStoreState>;
  runThirtyDayDemo(): Promise<DemoStoreState>;
  resetDemo(): Promise<DemoStoreState>;
}

/**
 * The response engine, a separate service from filing: it analyzes a PIO reply to any
 * filed RTI, including RTIs filed outside the app (/api/responses on the backend).
 */
export interface ResponseApiClient {
  /** Stores the PIO's reply and analyzes it against the application (items 9-11). */
  recordResponse(id: number, input: RecordResponseInput): Promise<RTIRequest>;
  /** Adds an RTI filed outside this app so its reply can be analyzed. */
  importFiledRequest(input: ImportFiledRequestInput): Promise<RTIRequest>;
}

export const isDemoMode = import.meta.env.VITE_DEMO_MODE !== 'false';

export const rtiApi: RTIApiClient = isDemoMode ? mockApi : httpApi;

export const responseApi: ResponseApiClient = isDemoMode ? mockResponseApi : httpResponseApi;
