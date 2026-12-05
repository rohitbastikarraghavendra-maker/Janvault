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
  | 'RESPONSE_RECEIVED'
  | 'APPEAL_PREPARED'
  | 'APPEAL_FILED';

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
  /** Topic tags (TOPIC_RULES) this authority handles. */
  topics: string[];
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
  /** The PIO's reply, once the citizen uploads it, with its point-by-point analysis. */
  response?: RTIResponseRecord;
  /** Set once the First Appeal has been filed; the appeal text is then final. */
  appealFiling?: AppealFiling;
}

/** How well one requested item was answered by the PIO's reply. */
export type ResponseAssessment = 'answered' | 'incomplete' | 'missing' | 'follow_up' | 'refused';

export interface ResponseItemAnalysis {
  /** 1-based point number in the original application. */
  index: number;
  /** The requested item as written in the application. */
  question: string;
  /** Short description of what the reply says (e.g. "₹48 lakh", "Not enclosed"). */
  responseSummary: string;
  /** The passage of the reply this assessment is based on. */
  responseExcerpt?: string;
  assessment: ResponseAssessment;
  /** Why the item got this assessment, in plain words. */
  reason: string;
  /** True when the item asked for a copy of a document (report, certificate, order …). */
  asksForDocument: boolean;
  /** Exemption section the PIO cited, if any (e.g. "Section 8(1)(j)"). */
  exemptionCited?: string;
}

export type FinancialMetricKey =
  | 'sanctioned'
  | 'released'
  | 'expenditure'
  | 'balance'
  | 'contract'
  | 'remaining'
  | 'unspent_released';

export interface FinancialMetric {
  key: FinancialMetricKey;
  label: string;
  amountInr: number;
  /** 'stated' when written in the reply; 'computed' when derived from other figures. */
  source: 'stated' | 'computed';
  /** The sentence the figure was taken from, or how it was computed. */
  evidence: string;
}

export interface FinancialSummary {
  metrics: FinancialMetric[];
  /** Inconsistencies worth asking about (e.g. spending above the released amount). */
  flags: string[];
  /** Status of requested documents, shown alongside the figures. */
  documents: { label: string; status: string; assessment: ResponseAssessment }[];
}

export type AppealGroundKind =
  | 'unanswered'
  | 'missing_document'
  | 'partial'
  | 'unexplained_refusal'
  | 'exemption_claimed'
  | 'referred'
  | 'unrelated'
  | 'late_response';

/** A possible First Appeal ground. The citizen decides whether to include it. */
export interface AppealGround {
  id: string;
  kind: AppealGroundKind;
  title: string;
  /** Neutral explanation of what was observed and why it may be a ground. */
  explanation: string;
  /** Relevant provisions of the RTI Act, 2005. */
  provision: string;
  /** What the appellant asks the First Appellate Authority to order. */
  remedy: string;
  /** Point number in the application, when the ground relates to one item. */
  itemIndex?: number;
  question?: string;
  responseExcerpt?: string;
  /** Proposed for inclusion by default; grounds needing the citizen's judgement start unticked. */
  suggested: boolean;
}

export interface ResponseAnalysis {
  items: ResponseItemAnalysis[];
  counts: Record<ResponseAssessment, number>;
  /** Share of the application's key terms that appear anywhere in the reply (0–1). */
  relevance: number;
  isLikelyUnrelated: boolean;
  /** Whether the reply was split into numbered point-wise answers. */
  pointWise: boolean;
  financials?: FinancialSummary;
  grounds: AppealGround[];
  /** Last date to file a First Appeal: 30 days from receiving the reply (Section 19(1)). */
  appealDeadline: string;
  /** Days the reply came after the 30-day deadline (0 when on time). */
  daysLate: number;
  summary: string;
}

export interface RTIResponseRecord {
  fileName: string;
  /** ISO date the citizen received the reply. */
  receivedOn: string;
  pageCount?: number;
  /** Text extracted from the reply, as received. */
  text: string;
  language: InputLanguage;
  /** English translation used for analysis when the reply was in Hindi or Kannada. */
  englishText?: string;
  translationStatus: TranslationStatus;
  analysis: ResponseAnalysis;
  analyzedAt: string;
}

export interface RecordResponseInput {
  fileName: string;
  receivedOn: string;
  text: string;
  pageCount?: number;
}

/** An RTI filed outside this app, imported so its reply can be analyzed. */
export interface ImportFiledRequestInput {
  applicationText: string;
  filedOn: string;
  registrationNumber?: string;
  fileName?: string;
}

export interface DemoStoreState {
  demoDateOffsetDays: number;
  nextId: number;
  activeRequestId: number | null;
  requests: RTIRequest[];
}

/** A First Appeal filed with the First Appellate Authority (Section 19(1)). */
export interface AppealFiling {
  reference: string; // e.g. FA/2026/00042
  filedAt: string;
  /** Section 19(6): decide within 30 days (45 with written reasons). */
  decisionDueBy: string;
  basis: 'deemed_refusal' | 'reply';
}

/** Pre-filing review of a First Appeal (keep in sync with backend appeal_checks.py). */
export interface AppealCheckItem {
  id: 'addressed' | 'application' | 'grounds' | 'relief' | 'content' | 'timeliness';
  title: string;
  description: string;
  passed: boolean;
  /** Blocking checks must pass before filing; the 30-day limit is advisory. */
  blocking: boolean;
  fixHint?: string;
}
