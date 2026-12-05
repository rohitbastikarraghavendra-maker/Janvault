# RTI Navigator — System Architecture, API Contract & Data Schema

> **RTI NAVIGATOR · ARCHITECTURE · DOC 03**  
> Dual-mode Production/Demo abstraction pattern, directory structure, TypeScript interfaces, PostgreSQL tables, and Demo Clock mechanics.

---

## 1. Dual-Mode Swappable API Architecture

RTI Navigator enforces a strict separation between UI components and persistence. No React component or page directly calls `fetch()` or `localStorage` for RTI records. Instead, all state reads and mutations pass through a single typed API Service Layer (`src/services/api.ts`) that switches seamlessly between Mock API (Browser Demo Mode) and HTTP API (FastAPI + PostgreSQL Production Mode) via the `VITE_DEMO_MODE` environment variable.

| Architectural Layer | Production Mode (`VITE_DEMO_MODE=false`) | Demo Mode (`VITE_DEMO_MODE=true`, Default) |
| --- | --- | --- |
| Frontend SPA | React 18 + Vite + TypeScript + Tailwind CSS + React Router | Identical React + Vite SPA deployed statically to Vercel |
| API Service Layer | `httpApi.ts` — Centralized REST client + error normalization | `mockApi.ts` — Implements exact same `RTIApiClient` interface |
| Intelligence & Rules | FastAPI backend running deterministic rules + optional LLM AI Service for drafting | In-browser deterministic rules engine (`src/engine/*`) + structured templates |
| Data Persistence | PostgreSQL via SQLAlchemy 2.0 (`users`, `rti_records`, `documents`, `payments`, `status_history`) | Browser `localStorage` (key: `rti_navigator_demo_state_v1`) + Reset Demo button |

---

## 2. Complete Repository Folder Structure

```text
rti-navigator/
├── AGENTS.md                           # Guardrails & error-check rules for Antigravity
├── docs/                               # Specification & rules reference files
├── frontend/
│   ├── index.html                      # Google Fonts Inter + blocking dark-mode script
│   ├── vercel.json                     # SPA rewrite rule for deep links (/filing/dashboard)
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx                     # Complete route table & guards
│       ├── index.css                   # Tailwind layers + custom utilities + keyframes
│       ├── types/rti.ts                # Shared domain TypeScript interfaces
│       ├── data/authorities.ts         # 15 curated Central & State Public Authorities
│       ├── engine/
│       │   ├── intentAnalyzer.ts
│       │   ├── suitabilityEngine.ts
│       │   ├── authorityMatcher.ts
│       │   ├── draftGenerator.ts
│       │   ├── qualityChecker.ts
│       │   └── appealGenerator.ts
│       ├── services/
│       │   ├── api.ts                  # RTIApiClient interface + mode selector
│       │   ├── mockApi.ts              # localStorage persistence + demo clock + OTP/fee sim
│       │   └── httpApi.ts              # FastAPI REST connector
│       ├── context/RTIContext.tsx      # Reactive app state provider
│       ├── components/
│       │   ├── Layout.tsx
│       │   ├── Breadcrumb.tsx
│       │   ├── FilingStepper.tsx
│       │   └── WalkthroughWidget.tsx
│       └── pages/
│           ├── HomePage.tsx, SuitabilityPage.tsx, AuthorityPage.tsx
│           ├── DraftPage.tsx, QualityCheckPage.tsx, ReadyToFilePage.tsx
│           ├── FilingApplicantPage.tsx, FilingDocumentsPage.tsx
│           ├── FilingPaymentPage.tsx, FilingReviewPage.tsx, FilingSubmitPage.tsx
│           ├── DashboardPage.tsx, RequestDetailPage.tsx
│           └── HowItWorksPage.tsx, HelpPage.tsx
└── backend/                            # Optional Full-Stack Phase (FastAPI + PostgreSQL)
    ├── requirements.txt
    └── app/
        ├── main.py, database.py, models.py, schemas.py
        ├── routers/rti.py
        └── services/ (rules.py, ai_draft.py)
```

---

## 3. Core TypeScript Interfaces (`src/types/rti.ts`)

```ts
export type JurisdictionLevel = 'Central' | 'State' | 'Unknown';

export type RequestStatus =
  | 'DRAFT'
  | 'READY_TO_FILE'
  | 'SUBMITTED'
  | 'OVERDUE'
  | 'APPEAL_PREPARED';

export type InputLanguage = 'en' | 'hi' | 'kn';
export type TranslationStatus = 'not_needed' | 'translated' | 'unavailable';

export interface IntentSignals {
  subject: string;
  level: JurisdictionLevel;
  stateName?: string;
  language: 'en' | 'hi' | 'kn' | 'mixed';
  period?: string;
  tags: string[];
  isActionOrRepairRequest: boolean;
}

export interface RequestSegment {
  text: string;
  kind: 'rti' | 'grievance' | 'context';
  signals: string[];
}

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
  segments?: RequestSegment[];
  rtiPortion?: string;       // RTI + context sentences (grievance removed)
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
  uploadedAt: string;
  purpose?: string;             // id of the suggestion it satisfies, e.g. 'bpl-proof'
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
  rawQuestion: string;          // as typed / dictated, in the citizen's language
  inputLanguage?: InputLanguage;
  englishQuestion?: string;     // Sarvam translation used for analysis
  translationStatus?: TranslationStatus;
  intent: IntentSignals;
  suitability: SuitabilityResult;
  authorityMatch?: AuthorityMatchResult;
  selectedAuthorityId?: string;
  draftText: string;
  draftSummary: string;
  draftLanguage?: InputLanguage;  // language of draftText ('en' unless translated)
  englishDraftText?: string;      // English source of a translated draft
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
```

---

## 4. PostgreSQL Tables & REST Endpoint Contract

| Table / Endpoint | Key Columns / Payload | Responsibility |
| --- | --- | --- |
| `users` | `id`, `name`, `email`, `mobile`, `is_bpl_exempt`, `created_at` | Applicant profile & verification metadata |
| `rti_records` | `id`, `user_id`, `registration_number`, `raw_question`, `input_language`, `english_question`, `translation_status`, `intent_json`, `authority_id`, `draft_text`, `draft_language`, `english_draft_text`, `status`, `filed_at`, `due_date`, `first_appeal_draft` | Primary RTI lifecycle record |
| `documents` | `id`, `rti_id`, `filename`, `size_bytes`, `category`, `purpose`, `storage_url` | Supporting annexures & BPL proof |
| `payments` | `id`, `rti_id`, `amount_inr`, `status`, `transaction_ref`, `paid_at` | ₹10 statutory fee or ₹0 exemption record |
| `status_history` | `id`, `rti_id`, `label`, `detail`, `kind`, `event_date` | Chronological audit & status timeline |
| `POST /api/rti/analyze` | `{ raw_question, existing_request_id?, input_language? }` → `RTIRequest` | Translates Hindi/Kannada to English (Sarvam, best effort), then runs intent, suitability (incl. mixed split), and authority matching on the RTI part |
| `POST /api/language/transcribe` | `{ audioBase64, mimeType, language }` → `{ transcript, language }` | Sarvam speech-to-text (`saaras:v4`, < 30 s); `503` without `SARVAM_API_KEY` |
| `POST /api/language/translate` | `{ text, source, target }` → `{ translatedText }` | Sarvam text translation (`sarvam-translate:v1`) |
| `POST /api/rti/:id/draft` | `{ authority_id, regenerate? }` → `{ draftText, draftSummary }` | Generates/regenerates Section 6 draft (LLM or template) |
| `POST /api/rti/:id/draft/translate` | `{ language: 'en' \| 'hi' \| 'kn' }` → `RTIRequest` | Translates the English draft via Sarvam (paragraph chunks ≤ 1,800 chars) or restores English; `503` without `SARVAM_API_KEY` |
| `POST /api/rti/:id/documents` | `{ name, sizeBytes, category, purpose? }` → `RTIRequest` | Saves supporting document metadata |
| `POST /api/rti/:id/validate` | `{ draftText }` → `QualityCheckItem[]` | Executes all 5 statutory pre-filing checks |
| `PUT /api/rti/:id/applicant` | `{ name, email, mobile, otp }` → `RTIRequest` | Verifies OTP (`123456` in demo) & saves applicant |
| `POST /api/rti/:id/payment` | `{ simulateResult: 'SUCCESS' \| 'FAILED' }` | Records statutory fee payment or simulated failure |
| `POST /api/rti/:id/submit` | `{ confirmed: true }` → `RTIRequest` | Issues `RTI/YYYY/NNNNN`, sets 30-day `dueDate`, appends timeline |
| `POST /api/rti/:id/appeal` | `{ firstAppealDraft }` → `RTIRequest` | Saves/updates Section 19(1) First Appeal for overdue RTI |

---

## 5. Demo Time-Travel Clock Specification

- **Date Calculation:** Effective demo date equals current system date plus `demoDateOffsetDays` (formatted as `'DD Mon YYYY'`, e.g., `'29 Nov 2026'`).
- **Time Advancement:** Clicking `'+7d'` or `'+31d'` increments `demoDateOffsetDays`, recalculates every `SUBMITTED` request against its 30-day `dueDate`, and automatically flips any expired request to `OVERDUE` while appending a statutory-breach `StatusEvent` and generating the Section 19(1) First Appeal draft.
- **One-Click 30-Day Demo:** Clicking `'Run 30-day demo →'` ensures at least one submitted RTI exists (submitting the default Union Health request if none are filed yet) and advances the clock by 31 days so reviewers immediately see `OVERDUE: 1` and can inspect the First Appeal editor.
- **Reset Demo:** Clicking `'Reset demo'` wipes `localStorage` and restores the clean initial seed state (offset `0`, 1 `READY_TO_FILE` item, `0/0/0` KPIs).
