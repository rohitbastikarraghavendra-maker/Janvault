export type JurisdictionLevel = 'Central' | 'State' | 'Unknown';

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
  keywords: string[];
}

export interface IntentSignals {
  subject: string;
  level: JurisdictionLevel;
  stateName?: string;
  language: 'en' | 'hi' | 'mixed';
  period?: string;
  tags: string[];
  isActionOrRepairRequest: boolean;
}

export interface SuitabilityResult {
  isSuitable: boolean;
  route: 'rti' | 'grievance';
  headline: string;
  explanation: string;
  grievanceGuidance?: {
    portalName: string;
    portalUrl: string;
    reframeSuggestion: string;
  };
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
  rawQuestion: string;
  intent: IntentSignals;
  suitability: SuitabilityResult;
  authorityMatch?: AuthorityMatchResult;
  selectedAuthorityId?: string;
  draftText: string;
  draftSummary: string;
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
