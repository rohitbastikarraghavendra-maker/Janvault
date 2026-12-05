# RTI Navigator — Product Specification & Complete Route Map

> **RTI NAVIGATOR · SPECIFICATION · DOC 01**  
> Screen-by-screen functional spec, exact copy, interactive flows, and user journeys for RTI Navigator.

---

## 1. Product Overview & Core Value Proposition

RTI Navigator is a guided Indian Right to Information (RTI Act, 2005) web application designed to eliminate the friction of filing on `rtionline.gov.in`. Citizens describe what information they need in plain language — typed or spoken in English, Hindi, or Kannada (voice and translation via Sarvam AI on the backend). Multilinguality is a front-end concern: non-English requests are translated to English first, every rule runs on the English text, and the application is always filed in English — the citizen can read a translated copy. The platform determines whether an RTI is the right legal route, identifies Central vs. State jurisdiction, recommends the responsible Public Information Officer (CPIO/SPIO) with transparent match-confidence reasoning, drafts a formal Section 6 application, runs five statutory pre-filing checks, guides the citizen through a 5-step filing wizard, and tracks the statutory 30-day response deadline — generating a Section 19(1) First Appeal if the deadline passes without reply.

> **Transparency Principle: What Is Real vs. What Is Simulated in Demo Mode**
> - **REAL / DETERMINISTIC:** Intent signal extraction, Suitability & Jurisdiction rules engine (central vs. state, RTI vs. grievance), keyword/category Authority Recommendation over a curated registry, and all Five Statutory Request Checks.
> - **SIMULATED (BROWSER-ONLY):** Mobile OTP (accepts demo OTP `123456`; no SMS sent), statutory ₹10 Payment (explicit Success / Failure test buttons), Government Submission (generates local registration number `RTI/YYYY/NNNNN`), and Synthetic Status Timeline driven by a controllable Demo Date clock.

---

## 2. Global Application Shell (Shared Across All Routes)

- **Top Institutional Stripe:** Full-width 4px institutional top accent stripe (`bg-primary-800`) pinned above the sticky white navigation bar.
- **Brand Lockup:** Left: Brand lockup linking to `/` showing `'RTI Navigator'` (18px bold, `primary-800`) stacked over `'Right to Information'` (11px, `slate-400`).
- **Primary Navigation:** Center (desktop `md+`): 4 routes — Home (`/`), My RTIs (`/filing/dashboard`), How it works (`/how-it-works`), Help (`/help`). Active link uses `bg-slate-100 text-slate-900 font-semibold`.
- **Utility Controls:** Right: 32x32 bordered Dark Mode toggle button (Lucide `Moon`/`Sun`), uppercase `'DEMO'` badge (`primary-700`), and `'Demo User'` text.
- **Responsive Mobile Nav:** Below `md` breakpoint, renders a horizontally scrollable secondary nav strip with all 4 routes.
- **Global Footer:** Sticky bottom footer (`mt-auto border-t border-slate-200`) displaying `'RTI Navigator · A guided public-service experience'`.

---

## 3. Home Page (`/`) — Section-by-Section Specification

### 3.1 Asymmetric Split Hero (`bg-primary-900`, `text-white`)

- **Grid Structure:** Desktop grid: `lg:grid-cols-[minmax(0,1fr)_minmax(0,680px)]` with generous column gap and `animate-slide-up` entrance.
- **Left Column Copy:**
  - Eyebrow: `'RIGHT TO INFORMATION ACT, 2005 · JURISDICTION-AWARE ROUTING'`
  - H1: `'File a Right to Information request in minutes — not weeks of trial and error.'`
  - Subtitle: explains plain-language intake, suitability check, PIO discovery, drafting, and deadline tracking.
- **8-Stage Animated Walkthrough Widget:** Glassmorphic interactive card (`rgba(255,255,255,0.07)`) auto-advancing every 4s. Clicking anywhere on the card toggles pause/resume; bottom-right Prev/Next arrows step manually without toggling pause; bottom-left renders 8 dots where active dot expands to a 12px blue pill.

| Stage | Header Label | Visual Content Inside Viewport (`min-height: 190px`) |
| --- | --- | --- |
| 1 / 8 | `ASK` | Quoted user prompt + 4 extracted entity pills: `'Central govt'`, `'Health'`, `'Expenditure'` (blue) and `'2025'` (neutral). |
| 2 / 8 | `INTENT` | Structured extraction preview showing Subject, Jurisdiction Level, Time Period, and Record Type. |
| 3 / 8 | `SUITABILITY` | Amber warning box `'Looks like a grievance'` (`'The road outside my house is broken'`) splitting into two tiles: `'Get it fixed → Grievance portal'` vs `'Get records → Continue with RTI'`. |
| 4 / 8 | `AUTHORITY` | Matched Public Authority card with percentage match score and green confidence progress bar. |
| 5 / 8 | `DRAFT` | Structured Section 6 RTI preview showing numbered record sub-questions. |
| 6 / 8 | `CHECKS` | Five green statutory validation checkmarks confirming filing readiness. |
| 7 / 8 | `FILE` | Simulated OTP verification, ₹10 fee, and generated registration code `RTI/YYYY/NNNNN`. |
| 8 / 8 | `FOLLOW UP` | 30-day statutory countdown tracker with automated Section 19(1) First Appeal unlock. |

### 3.2 Question Intake Card (Right Hero Column, up to 680px)

- **Card Header:** Eyebrow: `'START WITH YOUR QUESTION'` | H2: `'What information do you need?'` | Helper: `'Be specific about the records, department, period, or subject you want to know about.'`
- **Language & Voice:** `'LANGUAGE'` selector (`English` / `हिन्दी` / `ಕನ್ನಡ`; typing Devanagari or Kannada switches it automatically) and a `'Speak'` button that records up to 30 seconds and appends the transcript to the textarea for review. Without the backend language service, `'Speak'` explains that it needs `SARVAM_API_KEY`.
- **Input & Controls:** Resizable textarea with `maxLength={1000}`, live character counter (`'0/1000'`), and `'Ctrl + Enter to continue'` shortcut listener.
- **Submit Bar:** Footer shows `'Saved locally in demo mode.'` on left and primary `'Continue'` button (disabled while textarea is blank) on right.

| Example Label | Exact Prompt Text | Routing Branch Demonstrated |
| --- | --- | --- |
| Union health spending | `How much did the Ministry of Health spend on government hospitals in 2025?` | Happy-path Central Government RTI (92% MoHFW match). |
| Medical device procurement | `What approvals, procurement expenditure, and regulatory clearances were involved in the procurement of medical devices for Central Government hospitals in 2025?` | Multi-authority Central RTI triggering clarifying question (MoHFW/DGHS vs CDSCO). |
| Karnataka hospital spending | `Provide the budget allocated and expenditure incurred by the Karnataka Department of Health and Family Welfare for district hospitals during 2024-25.` | State Government jurisdiction routing (Karnataka Dept. of Health). |
| Road complaint + records | `The road outside my house in Ward 12, Bengaluru is broken and full of potholes, please fix it. Also provide the budget sanctioned and expenditure incurred on road repair in Ward 12 during 2024-25.` | Mixed request: grievance sentence flagged, office to complain to named, `'Remove grievance part and continue'`. |
| Streetlight spending (Kannada) | `ನಮ್ಮ ಬಡಾವಣೆಯಲ್ಲಿ ಬೀದಿ ದೀಪಗಳು ಕೆಟ್ಟು ಹೋಗಿವೆ. 2024-25 ರಲ್ಲಿ ನಮ್ಮ ವಾರ್ಡ್‌ನ ಬೀದಿ ದೀಪ ನಿರ್ವಹಣೆಗೆ ಮಾಡಿದ ವೆಚ್ಚದ ಮಾಹಿತಿ ನೀಡಿ.` | Kannada detection → English translation + mixed grievance/RTI split. |
| Broken streetlights | `मेरे इलाके में पिछले तीन महीने से स्ट्रीट लाइटें खराब हैं। कई बार शिकायत करने के बाद भी नगर निगम ने उन्हें ठीक नहीं किया है। मैं इस समस्या का समाधान कैसे करवा सकता हूँ?` | Hindi input detection + Grievance redirect (non-RTI civic repair) with optional RTI reframing. |

### 3.3 Lower Landing Sections

- **A clearer route from question to action:** 5-column numbered card grid (`01 Understand`, `02 Find the authority`, `03 Prepare the request`, `04 File`, `05 Follow up`).
- **Why this exists:** 2-column Problem (critiquing `rtionline.gov.in` with external link icon) vs. Solution (`'What RTI Navigator changes'`) + 3-column feature pillars (`'Deterministic routing'`, `'Five request checks'`, `'Ready-to-file draft'`) + pure-CSS native `<details>` accordion (`'How this could work at a larger scale'` with Show/Hide toggle listing 5 production upgrades: Identity via Aadhaar/DigiLocker, Official RTI Portal API + ₹10 gateway, Maintained Central/State registry, Multi-language I/O, Human Oversight).
- **Bottom Callout Banner:** Soft `primary-50` banner (`'Designed for clarity, not complexity'`) with link `'How the process works →'` routing to `/how-it-works`.

---

## 4. Complete Workflow & Application Route Matrix

| Route | Breadcrumb & Heading | Layout, Key UI Elements & Transitions |
| --- | --- | --- |
| `/suitability` | `Home / Start a request / Suitability`<br>**'Is an RTI the right route?'** | 2/3 + 1/3 split. Left: RTI SUITABILITY verdict card (`'Yes — this can be answered through RTI.'`) or Grievance Redirect warning with CPGRAMS guidance + `'Reframe as RTI'` action. Mixed requests show `'MIXED REQUEST · GRIEVANCE + RTI'`, a sentence-by-sentence split (`RTI request` / `Grievance` / `Context`), `'Remove grievance part and continue'`, `'Turn grievance into a records request'`, and `'WHERE TO TAKE THE GRIEVANCE PART'` (office, department, ministry, portal); `'Continue to authority'` stays disabled until the grievance part is removed. Hindi/Kannada input shows the English translation used for analysis and the note `'Your RTI application is drafted and filed in English. You can read the draft in <language> on the draft page.'`; when no translation is available (no `SARVAM_API_KEY` and not a built-in example) the request is refused with a message instead of being guessed. Right: `'What RTI is for'` card showing SUBJECT & LEVEL plus `'RTI GOES TO'` (office, department, ministry), primary `'Continue to authority'` CTA, `'← Change my request'`. |
| `/authority` | `Home / Start a request / Authority`<br>**'We found the most likely record-holder.'** | 2/3 + 1/3 split. Left: `'<N>% MATCH · HIGH CONFIDENCE'`, Authority title, green progress bar, scope text, checkmark rationale, `'Use this authority'` CTA, `'← Back to suitability'`. Right: `'Why this authority?'` explainer + `'Other possible authorities'` card (renders selectable alternatives or a 1-question clarifier when scores are close). |
| `/draft` | `Home / Authority / Draft`<br>**'Prepare your RTI request.'** | 2/3 + 1/3 split. Left: Editable Section 6 application with header actions (Copy, Download `.txt`, Regenerate), a `'DRAFT LANGUAGE'` selector (English / हिन्दी / ಕನ್ನಡ, translated via Sarvam) — a translated draft is a read-only reading copy; Copy, Download, the checks and filing always use the English text + `'Run quality checks'` CTA, which first blocks offensive words or garbled text with `'Please fix your draft before continuing.'`. Right: live 4-item `'Quality checks'` preview, `'ABOUT THIS DRAFT'` explanation card, and `'DOCUMENTS TO KEEP READY'`. |
| `/quality-check` | `Home / Draft / Review`<br>**'Review your request.'** | Single centered column. Left-accent status banner (`'Ready to file'` in green, or amber `'Action needed'`). 5-row checklist: Authority identified, Jurisdiction determined, Clearly asks for information, Specific enough to act on, Within 3,000-character limit. Full-width `'Continue to filing'` CTA. |
| `/ready-to-file` | `Home / Draft / Ready to file`<br>**'Ready to file.'** | 5-step filing stepper (`1 Applicant · 2 Documents · 3 Payment · 4 Review · 5 Submit`). 2/3 + 1/3 split: Left summary card (AUTHORITY, JURISDICTION, SUBJECT, REQUEST TEXT + live char count, CTA to `/filing/:id/applicant`). Right: 5-tick READINESS card. |
| `/filing/:id/applicant` | `My RTIs / File / Applicant`<br>**'Applicant details'** | Step 1 active. Left form card: NAME (`Demo Applicant`), EMAIL (`demo@example.com`), MOBILE (`9999999999`), `'Send demo OTP'` revealing 6-digit OTP input (accepts `123456`) + BPL exemption checkbox. Right card: SIMULATED VERIFICATION info box. |
| `/filing/:id/documents` | `My RTIs / File / Documents`<br>**'Supporting documents'** | Step 2 active. `'SUGGESTED FOR THIS REQUEST'` checklist (Required / Recommended / Optional, each with an `Attach` button), then the file attachment dropzone. BPL proof is required when the exemption is claimed — `'Continue to payment'` stays disabled until it is attached; otherwise the step can be skipped. Stores simulated file metadata locally. |
| `/filing/:id/payment` | `My RTIs / File / Payment`<br>**'Application fee'** | Step 3 active. Displays ₹10 statutory fee (or ₹0 BPL exempt). Explicit test buttons: `'Simulate Payment Success (₹10)'` and `'Simulate Payment Failure'` (shows retry banner). |
| `/filing/:id/review` | `My RTIs / File / Review`<br>**'Review and confirm'** | Step 4 active. Full read-only summary of Authority, Applicant, Draft Text, Documents, Payment Ref + mandatory accuracy confirmation checkbox + `'Submit RTI application'`. |
| `/filing/:id/submit` | `My RTIs / File / Submit`<br>**'Application submitted'** | Step 5 active. Displays generated registration number (`RTI/YYYY/NNNNN`), filing date, 30-day statutory deadline, downloadable `.txt` receipt, links to Dashboard and Request Detail. |
| `/filing/dashboard` | `Home / My RTIs`<br>**'My RTIs'** | Header with `'New request'` & `'Jump to filing'`. Demo Date pill (`DD Mon YYYY` + `'+7d'` + `'+31d'`), `'Run 30-day demo →'`, `'Reset demo'`. 3 KPI cards (ACTIVE, OVERDUE in red, SUBMITTED). `'Your requests'` list with status + Next action, and two options on every request: `'Application details'` (`/filing/:id`) and `'Check reply'` (`/filing/:id/reply`). Bottom 2-col `'WHAT IS REAL AND WHAT IS SIMULATED'` transparency card. |
| `/filing/:id` | `My RTIs / Request Detail`<br>**Registration # & Tracker** | Application details: registration number, 30-day deadline countdown driven by Demo Date, expandable original English application (with a reading copy in the citizen's language when one was made), vertical synthetic Status Timeline, and (when OVERDUE with no reply) the editable Section 19(1) First Appeal generator with Copy / Download / `'Save First Appeal'` / `'Send appeal'`. The reply is **not** uploaded here: a filed RTI shows `'RECEIVED A REPLY FROM THE PIO?'` with a `'Check the PIO's reply'` link to `/filing/:id/reply`; once a reply exists, a `'PIO REPLY RECEIVED'` banner with the summary links to `'Check reply'`. A filed appeal shows `'FIRST APPEAL FILED'` (reference, filed date, decision due) with `'View filed appeal'`. |
| `/filing/:id/reply` | `My RTIs / <Registration #> / Check reply`<br>**'Check the PIO's reply'** | The reply checker — a separate response service, available for every RTI from the dashboard's `'Check reply'` option (header links: `'Application details'`, `'Back to My RTIs'`). Unfiled RTIs explain that there is no reply yet and link to `'Continue filing'` and `/check-reply`. Panel heading `'Received a reply from the PIO?'`: upload the reply PDF or paste its text, pick the date received, `'Analyze reply'` (saving a reply sets status `RESPONSE_RECEIVED`, dashboard label `'REPLY RECEIVED'`; a filed appeal keeps `APPEAL_FILED`). Afterwards it reads `'Was every question answered?'` and shows (1) a table **#  · Original question · Government response · Assessment** with icon + label badges (`Answered`, `Incomplete`, `Missing`, `Requires follow-up`, `Refused`) and a `'Show reply text'` excerpt per row; (2) `'FINANCIAL INFORMATION IN THE REPLY'` — a single-hue bar chart of stated amounts (computed figures dashed, labelled `(computed)`), `'Worth checking:'` notes, and a Metric · Extracted value · Source table that also lists requested documents; (3) `'POSSIBLE GROUNDS FOR A FIRST APPEAL'` — checkboxes the citizen reviews (cited exemptions start unticked, marked `'Your judgement needed'`); (4) the `'EVIDENCE-BACKED APPEAL · SECTION 19(1)'` editor built only from ticked grounds, with `'Rebuild from selected grounds'`, `'Save First Appeal'` and `'Send appeal'`. A `'PIO REPLY RECEIVED'` banner shows the summary, days late, `'REPLY RECEIVED ON'` and `'FIRST APPEAL DUE BY'` (reply date + 30 days). |
| `/filing/:id/appeal` | `My RTIs / <Registration #> / First Appeal`<br>**'Review your appeal.'** | Reached by `'Send appeal'` (which saves the appeal first) — the appeal counterpart of `/quality-check`. Banner `'Ready to file'` or `'Action needed'`, then a numbered checklist: `Addressed to the First Appellate Authority`, `Identifies your RTI application`, `States the grounds of appeal`, `States the relief sought`, `Polite and readable` (all blocking; `PASS` / `FAILED` with a fix hint), and `Within 30 days` (advisory `WARNING`, since Section 19(1) lets the FAA admit a late appeal). Collapsible `'Appeal text'`, a confirmation checkbox, `'File first appeal'` (disabled until every blocking check passes and the box is ticked) and `'Edit appeal'`. After filing the heading reads `'Your First Appeal is filed.'` with `'APPEAL REFERENCE'` (`FA/YYYY/NNNNN`), `'FILED ON'`, `'DECISION DUE BY'` (filed + 30 days, Section 19(6)), a note on the Section 19(3) second appeal, `'Download .txt'`, and links back. Status becomes `APPEAL_FILED` (dashboard label `'APPEAL FILED'`) and the appeal can no longer be edited. |
| `/check-reply` | `My RTIs / Check a reply`<br>**'Check a reply to an RTI you filed elsewhere'** | For RTIs filed outside the app (reached via `'Check a reply'` on the dashboard). Upload or paste the original application, the date it was filed, and an optional registration number; `'Continue to the reply'` imports it as a filed RTI (due date = filed + 30 days) and opens `/filing/:id/reply`. |
| `/how-it-works` | `Home / How it works`<br>**'How it works'** | 3-column card grid covering Steps 01–05 with full explanations and bottom cross-links to `/` and `/help`. |
| `/help` | `Home / Help`<br>**'Help'** | 3-column grid of 5 FAQ cards covering RTI basics, grievance distinction, authority matching, 30-day First Appeal, and demo simulation disclaimer. |
