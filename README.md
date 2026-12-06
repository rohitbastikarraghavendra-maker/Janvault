# RTI Navigator

A guided **Right to Information (RTI Act, 2005)** web application for India that helps citizens move from a plain-language question (typed or spoken in English, Hindi, or Kannada) to a compliant Section 6 application, guided filing workflow, and 30-day statutory deadline tracker with automated Section 19(1) First Appeal generation.

---

## Transparency: What Is Real vs. Simulated in Demo Mode

| Layer | Real / Deterministic | Simulated (Browser-Only in Demo Mode) |
| --- | --- | --- |
| **Intake & Suitability** | Translate-first: Hindi (`Devanagari`) and Kannada requests are translated to English before any rule runs, so the engine works on English only. Timeframe extraction, Central vs. State classification, sentence-level grievance vs. RTI screening (mixed requests are split so the grievance part can be removed), and chatter/gibberish rejection | Voice input (speech-to-text) and Hindi/Kannada → English translation via **Sarvam AI** when `SARVAM_API_KEY` is set on the backend; without it, only the built-in Hindi and Kannada examples have a stored translation, and other non-English requests are refused with a clear message rather than misrouted |
| **Authority Discovery** | 35 `TOPIC_RULES` (health, police, railways, education, land records, water, labour, banking, …) rank the request's topics; a curated 77-authority Central & State registry (`CPIO` / `SPIO` / `FAA`, ministry and department) is linked to those topics, so every department routes to its own office. Confidence tiers, clarifying questions, own-state preference, and an explicit **Department not identified yet** result when nothing matches (it fails the pre-filing check). The registry lives in `backend/app/services/registry.py` and is generated into `frontend/src/data/registry.generated.ts` | — |
| **Drafting & Checks** | Structured Section 6 drafts built from the citizen's own questions plus profile-specific points (expenditure, application status, police, civic works, general; 3 cycling variants, kept under 2,800 characters), supporting-document suggestions, and one pre-filing check: the draft must be free of offensive words and garbled text (the character count is shown for information) | A Hindi or Kannada **reading copy** of the draft via **Sarvam AI** when `SARVAM_API_KEY` is set (the application is always checked and filed in English); optional LLM drafting when `OPENAI_API_KEY` or `GEMINI_API_KEY` is configured on the FastAPI backend |
| **Reply Analysis & Appeals** | PIO reply PDFs are read in the browser (`pdf.js`, text-based PDFs up to 15 MB / 60 pages; scanned replies can be pasted as text). Every numbered question is matched to the reply and marked **Answered / Incomplete / Missing / Requires follow-up / Refused**. Possible appeal grounds (unanswered points, missing documents, partial or unexplained refusals, cited exemptions, referrals, unrelated or late replies) are listed for the citizen to tick before an evidence-backed Section 19(1) appeal is built. **Send appeal** opens a pre-filing appeal review (FAA addressed, application identified, grounds, relief, readability; 30-day limit as a warning) before the appeal is filed with an `FA/YYYY/NNNNN` reference. Rupee figures (sanctioned, released, spent, balance) are pulled into a chart and table, with computed figures marked | Hindi/Kannada replies are translated to English for analysis via **Sarvam AI** when `SARVAM_API_KEY` is set |
| **Filing & Tracking** | — | Mobile OTP (`123456`), statutory `₹10` fee (`₹0` BPL exempt) Success/Failure test buttons, local registration code (`RTI/YYYY/NNNNN`), and the Demo Date time-travel clock (`+7d`, `+31d`, `Run 30-day demo →`) |

---

## Core Workflow & Built-In Demo Scenarios

1. **Plain-Language Intake (`/`)** — Language selector (English / हिन्दी / ಕನ್ನಡ), a **Speak** button for voice input (up to 30 seconds), an 8-stage interactive walkthrough widget, and 6 one-click example prompts:
   - **Union health spending:** Central Government RTI routed to Ministry of Health and Family Welfare (`92% · HIGH CONFIDENCE`).
   - **Medical device procurement:** Multi-authority Central RTI triggering a clarifying question (`DGHS` vs. `CDSCO`).
   - **Karnataka hospital spending:** State Government jurisdiction routing (`Karnataka Department of Health and Family Welfare`).
   - **Broken streetlights (Hindi):** Devanagari detection → English translation + Grievance Redirect (`CPGRAMS / PGPortal`) with 1-click **Reframe as RTI**.
   - **Road complaint + records:** Mixed request — the grievance sentence is flagged, the office to complain to is named, and **Remove grievance part and continue** keeps only the RTI part.
   - **Streetlight spending (Kannada):** Kannada detection → English translation + mixed grievance/RTI split (the draft can be read in Kannada; the application is filed in English).
2. **Pre-Filing Intelligence (`/suitability` → `/authority` → `/draft` → `/ready-to-file`)** — Editable Section 6 draft with `Copy`, `Download .txt`, and `Regenerate` variants. **Continue to filing** checks only for offensive words and garbled text, then goes straight to *Ready to file* (the old `/quality-check` link redirects there).
3. **5-Step Guided Filing Wizard (`/filing/:id/applicant` → `documents` → `payment` → `review` → `submit`)** — Explicit `Send demo OTP` + `Verify OTP` (`123456`), optional BPL Section 7(5) exemption, local document metadata, simulated `₹10` payment, and `RTI/YYYY/NNNNN` receipt download.
4. **My RTIs Dashboard & First Appeal (`/filing/dashboard` & `/filing/:id`)** — KPI counters (`ACTIVE`, `OVERDUE`, `SUBMITTED`), Demo Date time-travel bar, two options on every RTI (**Application details** and **Check reply**), synthetic Status Timeline, and editable Section 19(1) First Appeal unlocked after 30 days under Section 7(2) / Section 7(6).
5. **Reply Analysis (`/filing/:id/reply` & `/check-reply`)** — A separate reply checker for every RTI. Upload the PIO's reply PDF (or paste its text) on any filed RTI; saving it marks the RTI *Reply received*; RTIs filed elsewhere can be brought in through **Check a reply** by uploading the original application. The page shows a point-by-point table (Original question | Government response | Assessment), a financial dashboard when the reply contains rupee figures, and a reviewable list of appeal grounds that feeds the evidence-backed First Appeal (due within 30 days of the reply).
6. **Appeal Review & Filing (`/filing/:id/appeal`)** — **Send appeal** saves the appeal and opens a review page: blocking checks, the appeal text, a confirmation box, and **File first appeal**, which records the `FA/YYYY/NNNNN` reference, the Section 19(6) decision date, and a timeline entry. A filed appeal can no longer be edited.

---

## Architecture & Tech Stack

RTI Navigator enforces a strict API boundary via `frontend/src/services/api.ts` (`RTIApiClient`): UI components never call `fetch()` or access `localStorage` directly for RTI records.

- **Frontend (`frontend/`):** React 19, TypeScript, Vite, Tailwind CSS (dark-mode class toggle with zero-flash pre-paint script), React Router, Lucide icons, and `pdfjs-dist` (loaded on demand to read reply PDFs).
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
│       ├── data/                    # registry.generated.ts (35 topics, 77 authorities; generated from the backend)
│       ├── engine/                  # intentAnalyzer, suitabilityEngine, authorityMatcher,
│       │                            # draftGenerator, qualityChecker, appealGenerator,
│       │                            # signals, textMatch, responseAnalyzer, appealGrounds,
│       │                            # appealChecker, applicationText
│       ├── pages/                   # 17 pages + Vitest DOM tests
│       ├── services/                # api.ts, mockApi.ts, httpApi.ts, languageApi.ts,
│       │                            # mockResponseApi.ts, httpResponseApi.ts (response service)
│       └── types/                   # Shared domain TypeScript interfaces
└── backend/
    ├── requirements.txt
    ├── pyproject.toml
    ├── .env.example                 # DATABASE_URL, CORS_ORIGINS, SARVAM_API_KEY, optional LLM keys
    ├── scripts/                     # export_registry.py → frontend/src/data/registry.generated.ts
    ├── tests/                       # Pytest API & rules suite
    └── app/
        ├── main.py                  # FastAPI app + CORS
        ├── database.py              # SQLAlchemy 2.0 engine & session
        ├── models.py                # users, rti_records, documents, payments, status_history
        ├── schemas.py               # Pydantic v2 request/response schemas
        ├── routers/                 # rti.py (/api/rti), responses.py (/api/responses), language.py (/api/language)
        └── services/                # registry.py, rules.py, response_analysis.py, appeal_checks.py,
                                     # demo_translations.py, ai_draft.py, sarvam.py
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
| `PUT /api/rti/{id}/draft` | Update Section 6 draft text and recompute the content check |
| `POST /api/rti/{id}/draft/translate` | Translate the draft into `hi` / `kn` via Sarvam, or restore the English draft (`en`) |
| `POST /api/rti/{id}/validate` | Run the pre-filing content check (offensive words, garbled text) |
| `POST /api/rti/{id}/ready` | Transition `DRAFT` → `READY_TO_FILE` when the content check passes |
| `PUT /api/rti/{id}/applicant` | Verify OTP (`123456`) and save applicant / BPL exemption |
| `POST /api/rti/{id}/documents` | Attach simulated document metadata (`ANNEXURE` or `BPL_PROOF`) |
| `DELETE /api/rti/{id}/documents/{doc_id}` | Remove an attached document |
| `POST /api/rti/{id}/payment` | Simulate `SUCCESS` or `FAILED` statutory fee payment |
| `POST /api/rti/{id}/submit` | Issue `RTI/YYYY/NNNNN`, set 30-day `dueDate`, and log timeline |
| `POST /api/rti/{id}/appeal` | Save Section 19(1) First Appeal and mark `APPEAL_PREPARED` |
| `POST /api/rti/{id}/appeal/check` | Run the First Appeal checks (`appealText` optional; defaults to the saved appeal) |
| `POST /api/rti/{id}/appeal/file` | File the saved appeal (`confirmed: true`): issue `FA/YYYY/NNNNN`, mark `APPEAL_FILED`, log timeline |
| `POST /api/responses/{id}` | Response service: record the PIO reply text (`fileName`, `receivedOn`, `text`, `pageCount`), analyze it point by point, and mark `RESPONSE_RECEIVED` (a filed appeal keeps `APPEAL_FILED`) |
| `POST /api/responses/import` | Bring in an RTI filed outside the app (`applicationText`, `filedOn`, optional `registrationNumber`) so its reply can be analyzed |
| `GET /api/language/status` | Whether `SARVAM_API_KEY` is configured |
| `POST /api/language/transcribe` | Voice clip (base64, < 30 s) → transcript via Sarvam speech-to-text |
| `POST /api/language/translate` | Translate text between English, Hindi, and Kannada via Sarvam |

---

## Verification & Tests

```bash
# Frontend: TypeScript, Vitest (93 tests), oxlint, and Vite production build
cd frontend
npx tsc --noEmit
npx tsc -p tsconfig.app.json --noEmit
npx vitest run
npm run lint
npm run build

# Backend: Pytest API, rules & language-service suite (31 tests, Sarvam calls mocked)
cd ../backend
pytest -v

# After editing backend/app/services/registry.py, regenerate the frontend copy
python -m scripts.export_registry
```
