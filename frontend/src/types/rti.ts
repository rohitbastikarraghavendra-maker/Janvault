export type JurisdictionLevel = 'Central' | 'State' | 'Unknown';

/** Languages a citizen can type or speak their request in. */
export type InputLanguage = 'en' | 'hi' | 'kn';

/** How the English text used for analysis was obtained. */
export type TranslationStatus = 'not_needed' | 'translated' | 'unavailable';

export type RequestStatus =
  | 'DRAFT'
  | 'READY_TO_FILE'
  | 'SUBMITTED'
  | 'OVERDUE'
  | 'APPEAL_PREPARED';

export interface AuthorityRecord {
  id: string;
  name: string;
  level: 'Central' | 'State';
  stateName?: string;
  pioTitle: string;
  pioAddress: string;
  faaTitle: string;
  description: string;
  /** Parent ministry or government that owns this authority. */
  ministry: string;
  /** Department, directorate, or office that actually holds the records. */
  department: string;
  keywords: string[];
}

export interface IntentSignals {
  subject: string;
  level: JurisdictionLevel;
  stateName?: string;
  language: 'en' | 'hi' | 'kn' | 'mixed';
  period?: string;
  tags: string[];
  isActionOrRepairRequest: boolean;
}

export type RequestSegmentKind = 'rti' | 'grievance' | 'context';

/** One sentence or clause of the citizen's request, classified on its own. */
export interface RequestSegment {
  text: string;
  kind: RequestSegmentKind;
  signals: string[];
}

/** Where the citizen should take a grievance so it gets acted upon. */
export interface GrievanceContact {
  authorityName: string;
  ministry: string;
  department: string;
  level: 'Central' | 'State';
}

export interface SuitabilityResult {
  isSuitable: boolean;
  route: 'rti' | 'grievance' | 'mixed';
  headline: string;
  explanation: string;
  grievanceGuidance?: {
    portalName: string;
    portalUrl: string;
    reframeSuggestion: string;
    contact?: GrievanceContact;
  };
  /** Sentence-level breakdown, present when the request was split into parts. */
  segments?: RequestSegment[];
  /** RTI and context sentences only — what remains after removing grievance parts. */
  rtiPortion?: string;
  /** Grievance sentences only. */
  grievancePortion?: string;
}

export interface AuthorityCandidate {
  id: string;
  name: string;
  level: 'Central' | 'State';
  stateName?: string;
  pioTitle: string;
  pioAddress: string;
  faaTitle: string;
  description: string;
  ministry: string;
  department: string;
  score: number; // 0-100
  confidenceLabel: 'HIGH CONFIDENCE' | 'MODERATE CONFIDENCE' | 'LOW CONFIDENCE';
  rationale: string;
}

export interface AuthorityMatchResult {
  recommended: AuthorityCandidate;
  alternatives: AuthorityCandidate[];
  clarifyingQuestion?: {
    prompt: string;
    options: { label: string; authorityId: string }[];
  };
  whyThisAuthority: string;
}

export interface QualityCheckItem {
  id: 'authority' | 'jurisdiction' | 'information' | 'specificity' | 'char_limit';
  title: string;
  description: string;
  passed: boolean;
  fixHint?: string;
}

export interface ApplicantDetails {
  name: string;
  email: string;
  mobile: string;
  otpVerified: boolean;
  isBplExempt?: boolean;
}

export interface RTIDocument {
  id: string;
  name: string;
  sizeBytes: number;
  category: 'BPL_PROOF' | 'ANNEXURE';
  /** Which document suggestion this file satisfies (e.g. 'bpl-proof', 'fir-copy'). */
  purpose?: string;
  uploadedAt: string;
}

export interface RTIPayment {
  amountInr: 10 | 0;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  transactionRef?: string;
  paidAt?: string;
}

export interface StatusEvent {
  id: string;
  label: string;
  detail: string;
  date: string;
  kind: 'info' | 'success' | 'warning' | 'danger';
}

export interface RTIRequest {
  id: number;
  registrationNumber?: string; // e.g., RTI/2026/00142
  /** The request exactly as the citizen typed or dictated it, in their language. */
  rawQuestion: string;
  /** Language the citizen chose for input (and preferred for later outputs). */
  inputLanguage?: InputLanguage;
  /** English translation used for analysis when the input was Hindi or Kannada. */
  englishQuestion?: string;
  translationStatus?: TranslationStatus;
  intent: IntentSignals;
  suitability: SuitabilityResult;
  authorityMatch?: AuthorityMatchResult;
  selectedAuthorityId?: string;
  draftText: string;
  draftSummary: string;
  /** Language the draft is currently in (default English). */
  draftLanguage?: InputLanguage;
  /** English source of a translated draft, used to switch back or re-translate. */
  englishDraftText?: string;
  qualityChecks: QualityCheckItem[];
  applicant?: ApplicantDetails;
  documents: RTIDocument[];
  payment?: RTIPayment;
  status: RequestStatus;
  nextAction: string;
  createdAt: string;
  filedAt?: string;
  dueDate?: string; // filedAt + 30 days
  timeline: StatusEvent[];
  firstAppealDraft?: string;
}

export interface DemoStoreState {
  demoDateOffsetDays: number;
  nextId: number;
  activeRequestId: number | null;
  requests: RTIRequest[];
}
