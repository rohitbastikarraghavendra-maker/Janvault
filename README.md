# RTI Navigator

A guided **Right to Information (RTI Act, 2005)** web application for India that helps citizens move from a plain-language question (typed or spoken in English, Hindi, or Kannada) to a compliant Section 6 application, guided filing workflow, and 30-day statutory deadline tracker with automated Section 19(1) First Appeal generation.

---

## Transparency: What Is Real vs. Simulated in Demo Mode

| Layer | Real / Deterministic | Simulated (Browser-Only in Demo Mode) |
| --- | --- | --- |
| **Intake & Suitability** | English, Hindi (`Devanagari`) & Kannada script detection, timeframe extraction, Central vs. State classification, sentence-level grievance vs. RTI screening (mixed requests are split so the grievance part can be removed), and chatter/gibberish rejection | Voice input (speech-to-text) and Hindi/Kannada → English translation via **Sarvam AI** when `SARVAM_API_KEY` is set on the backend; without it, Hindi and Kannada are analyzed with built-in keywords |
| **Authority Discovery** | Weighted whole-word scoring across a curated 15-authority Central & State registry (`CPIO` / `SPIO` / `FAA`, ministry and department) with confidence tiers and clarifying questions; grievances are routed to the department that can act on them | — |
| **Drafting & Checks** | Structured Section 6 drafts built from the citizen's own questions plus profile-specific points (expenditure, application status, police, civic works, general; 3 cycling variants, kept under 2,800 characters), supporting-document suggestions, and 5 statutory pre-filing checks (3,000-character limit, garbled-text and offensive-language detection) | Draft translation into Hindi or Kannada via **Sarvam AI** when `SARVAM_API_KEY` is set; optional LLM drafting when `OPENAI_API_KEY` or `GEMINI_API_KEY` is configured on the FastAPI backend |
| **Filing & Tracking** | — | Mobile OTP (`123456`), statutory `₹10` fee (`₹0` BPL exempt) Success/Failure test buttons, local registration code (`RTI/YYYY/NNNNN`), and the Demo Date time-travel clock (`+7d`, `+31d`, `Run 30-day demo →`) |

---

## Core Workflow & Built-In Demo Scenarios

1. **Plain-Language Intake (`/`)** — Language selector (English / हिन्दी / ಕನ್ನಡ), a **Speak** button for voice input (up to 30 seconds), an 8-stage interactive walkthrough widget, and 6 one-click example prompts:
   - **Union health spending:** Central Government RTI routed to Ministry of Health and Family Welfare (`92% · HIGH CONFIDENCE`).
   - **Medical device procurement:** Multi-authority Central RTI triggering a clarifying question (`DGHS` vs. `CDSCO`).
   - **Karnataka hospital spending:** State Government jurisdiction routing (`Karnataka Department of Health and Family Welfare`).
   - **Broken streetlights (Hindi):** Devanagari detection + Grievance Redirect (`CPGRAMS / PGPortal`) with 1-click **Reframe as RTI**.
   - **Road complaint + records:** Mixed request — the grievance sentence is flagged, the office to complain to is named, and **Remove grievance part and continue** keeps only the RTI part.
   - **Streetlight spending (Kannada):** Kannada detection + mixed grievance/RTI split.
2. **Pre-Filing Intelligence (`/suitability` → `/authority` → `/draft` → `/quality-check` → `/ready-to-file`)** — Editable Section 6 draft with `Copy`, `Download .txt`, and `Regenerate` variants, plus 5 statutory checks gating filing.
3. **5-Step Guided Filing Wizard (`/filing/:id/applicant` → `documents` → `payment` → `review` → `submit`)** — Explicit `Send demo OTP` + `Verify OTP` (`123456`), optional BPL Section 7(5) exemption, local document metadata, simulated `₹10` payment, and `RTI/YYYY/NNNNN` receipt download.
4. **My RTIs Dashboard & First Appeal (`/filing/dashboard` & `/filing/:id`)** — KPI counters (`ACTIVE`, `OVERDUE`, `SUBMITTED`), Demo Date time-travel bar, synthetic Status Timeline, and editable Section 19(1) First Appeal unlocked after 30 days under Section 7(2) / Section 7(6).

---

## Architecture & Tech Stack

RTI Navigator enforces a strict API boundary via `frontend/src/services/api.ts` (`RTIApiClient`): UI components never call `fetch()` or access `localStorage` directly for RTI records.

- **Frontend (`frontend/`):** React 19, TypeScript, Vite, Tailwind CSS (dark-mode class toggle with zero-flash pre-paint script), React Router, and Lucide icons.
  - **Demo Mode (`VITE_DEMO_MODE=true`, default):** Uses `mockApi.ts` backed by `localStorage['rti_navigator_demo_state_v1']` and `src/engine/*`.
  - **Production Mode (`VITE_DEMO_MODE=false`):** Uses `httpApi.ts` to connect to FastAPI with zero UI component changes.
- **Backend (`backend/`):** FastAPI, SQLAlchemy 2.0 (SQLite for local dev or PostgreSQL via `DATABASE_URL`), Pydantic v2, and `httpx` for optional OpenAI/Gemini drafting with deterministic template fallback.

---

## Repository Structure

```text
rti-navigator/
├── AGENTS.md                        # Engineering rules and verification guardrails
├── README.md
├── docs/                            # Specification documents (01–04)
├── frontend/
│   ├── index.html                   # Google Fonts Inter + blocking dark-mode script
│   ├── vercel.json                  # SPA rewrite rules for deep links
│   ├── .env.example                 # VITE_DEMO_MODE & VITE_API_BASE_URL
│   └── src/
│       ├── components/              # Layout, Breadcrumb, FilingStepper, WalkthroughWidget
│       ├── context/                 # RTIContext provider
│       ├── data/                    # 15 curated Central & State Public Authorities
│       ├── engine/                  # intentAnalyzer, suitabilityEngine, authorityMatcher,
│       │                            # draftGenerator, qualityChecker, appealGenerator,
│       │                            # signals, textMatch
│       ├── pages/                   # All 15 routes + Vitest DOM tests
│       ├── services/                # api.ts, mockApi.ts, httpApi.ts, languageApi.ts
│       └── types/                   # Shared domain TypeScript interfaces
└── backend/
    ├── requirements.txt
    ├── pyproject.toml
    ├── .env.example                 # DATABASE_URL, CORS_ORIGINS, SARVAM_API_KEY, optional LLM keys
    ├── tests/                       # Pytest API & rules suite
    └── app/
        ├── main.py                  # FastAPI app + CORS
        ├── database.py              # SQLAlchemy 2.0 engine & session
        ├── models.py                # users, rti_records, documents, payments, status_history
        ├── schemas.py               # Pydantic v2 request/response schemas
        ├── routers/                 # rti.py (/api/rti), language.py (/api/language)
        └── services/                # rules.py, ai_draft.py, sarvam.py
```

---

## Getting Started

### Option 1: Demo Mode (Frontend Only)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173/**.

### Option 2: Full-Stack Mode (FastAPI + Frontend)

1. **Start the FastAPI backend:**

```bash
cd backend
pip install -r requirements.txt
# Optional: copy .env.example to .env to set PostgreSQL DATABASE_URL or LLM keys
uvicorn app.main:app --reload --port 8000
```

**Voice input & translation:** copy `.env.example` to `.env` and set `SARVAM_API_KEY` (from the Sarvam dashboard). The key stays on the backend; the browser only talks to `/api/language/*`. To use voice input while the frontend is in demo mode, also set `VITE_LANGUAGE_SERVICES=true` in `frontend/.env`.

Interactive OpenAPI docs are served at **http://localhost:8000/docs** (health check at `/health`).

2. **Start the frontend connected to FastAPI:**

```bash
cd frontend
# Copy .env.example to .env and set VITE_DEMO_MODE=false
npm install
npm run dev
```

---

## REST API Overview

| Method & Endpoint | Purpose |
| --- | --- |
| `GET /api/rti` | List all RTI records |
| `GET /api/rti/{id}` | Fetch a single RTI record with documents, payment, and timeline |
| `POST /api/rti/analyze` | Analyze question (`raw_question`, optional `input_language` `en`/`hi`/`kn`): translation, intent, suitability incl. mixed split, authority match, initial draft |
| `POST /api/rti/{id}/draft` | Generate or cycle Section 6 draft (`authority_id`, `regenerate`) |
| `PUT /api/rti/{id}/draft` | Update Section 6 draft text and recompute quality checks |
| `POST /api/rti/{id}/draft/translate` | Translate the draft into `hi` / `kn` via Sarvam, or restore the English draft (`en`) |
| `POST /api/rti/{id}/validate` | Run all 5 statutory pre-filing checks |
| `POST /api/rti/{id}/ready` | Transition `DRAFT` → `READY_TO_FILE` when all 5 checks pass |
| `PUT /api/rti/{id}/applicant` | Verify OTP (`123456`) and save applicant / BPL exemption |
| `POST /api/rti/{id}/documents` | Attach simulated document metadata (`ANNEXURE` or `BPL_PROOF`) |
| `DELETE /api/rti/{id}/documents/{doc_id}` | Remove an attached document |
| `POST /api/rti/{id}/payment` | Simulate `SUCCESS` or `FAILED` statutory fee payment |
| `POST /api/rti/{id}/submit` | Issue `RTI/YYYY/NNNNN`, set 30-day `dueDate`, and log timeline |
| `POST /api/rti/{id}/appeal` | Save Section 19(1) First Appeal and mark `APPEAL_PREPARED` |
| `GET /api/language/status` | Whether `SARVAM_API_KEY` is configured |
| `POST /api/language/transcribe` | Voice clip (base64, < 30 s) → transcript via Sarvam speech-to-text |
| `POST /api/language/translate` | Translate text between English, Hindi, and Kannada via Sarvam |

---

## Verification & Tests

```bash
# Frontend: TypeScript, Vitest (63 tests), oxlint, and Vite production build
cd frontend
npx tsc --noEmit
npx tsc -p tsconfig.app.json --noEmit
npx vitest run
npm run lint
npm run build

# Backend: Pytest API, rules & language-service suite (16 tests, Sarvam calls mocked)
cd ../backend
pytest -v
```
