# RTI Navigator — Deterministic Rules Engine & Curated Seed Data

> **RTI NAVIGATOR · RULES ENGINE · DOC 04**  
> Auditable routing logic over 35 topic rules and a curated 77-authority registry, translate-first English rules, Section 6 & 19(1) drafting templates, 5 statutory checks, and First Appeal checks.

---

## 1. Topic Rules & Curated Public Authority Registry (`backend/app/services/registry.py`)

**Single source.** `TOPIC_RULES` and `AUTHORITIES` are defined once in `backend/app/services/registry.py`. `python -m scripts.export_registry` (run from `backend/`) writes the same data to `frontend/src/data/registry.generated.ts`; a backend test fails if the generated file is out of date. `src/data/authorities.ts` re-exports it with `getAuthorityById`.

**English only.** Every keyword and topic term is English. Multilinguality is a front-end concern: Hindi and Kannada text is translated to English before any rule runs (section 2.1).

**Topic rules.** 35 topics, each a list of English terms (whole-word match, simple plurals allowed), e.g. `Health and family welfare`, `Police and law enforcement`, `Railways`, `Education`, `Land records and revenue`, `Water supply and sanitation`, `Labour and employment`, `Banking and finance`, `Agriculture and farmers welfare`, `Passports and consular services` (via MEA keywords), … and the generic `Governance and public grievances` topic. `rankTopics` scores each topic by the word count of every matched term (multi-word terms are more specific); ties keep rule order; the generic topic counts only when nothing else matches.

**Authorities.** 77 records plus the `unidentified` placeholder. Each has an ID, full name, level, optional `stateName`, parent ministry/government, department, PIO/CPIO designation and address, FAA designation, scope description, `keywords`, and `topics` (primary topic first). Central examples: `mohfw`, `cdsco`, `dghs`, `railways`, `morth`, `education`, `finance`, `epfo`, `mha`, `dfpd`, `rbi`, `jalshakti`, `moefcc`, `agriculture`, `labour`, `wcd`, `mohua`, `dot`, `posts`, `upsc`, `ssc`, `cic`, `cvc`, `uidai`, `irdai`, `lic`, `mea`, … State examples: `ka-health`, `state-health`, `municipal`, `state-pwd`, `state-food`, `state-police`, `state-electricity`, `state-revenue`, `state-education`, `state-water`, `state-pcb`, `state-forest`, `state-agriculture`, `state-labour`, `state-transport`, `state-psc`, `state-lokayukta`, `state-courts`, `state-rdpr`, … Place names live in state detection, not in keywords.

> The PIO / FAA addresses are representative; verify them against each department's RTI page before relying on them.

---

## 2. Intent Analysis & Suitability Rules

### 2.1 Signal Extraction (`intentAnalyzer.ts`)

- **Translate first:** Detects Devanagari (`/[\u0900-\u097F]/`) and Kannada (`/[\u0C80-\u0CFF]/`) scripts and sets language to `'hi'`, `'kn'` (or `'mixed'`), otherwise `'en'`. Non-English text is translated to English before analysis — by Sarvam when `SARVAM_API_KEY` is set, otherwise from the stored translation of a built-in example (`demo_translations.py` / `demoTranslations.ts`). With neither, the request is refused (`503` / an on-screen message) instead of being analyzed untranslated. All rules below run on the English text; `intent.language` still reports the original language. Only the offensive-language list keeps Hindi and Kannada words, because it screens the raw text.
- **Time Period Extraction:** Extracts financial years (e.g., `2024-25`, `2025-26`), 4-digit years (`2020–2029`), or relative timeframes (`'last three months'`).
- **Jurisdiction Classification:** Maps to `'State'` if a state name (Karnataka, Maharashtra, Tamil Nadu, Delhi, etc.) or state/local term (district hospital, nagar nigam, municipality, ward, panchayat, tehsildar, taluk, district collector, RTO, anganwadi, government school, state public service commission, lokayukta, high court, sub registrar, BBMP, BESCOM …) is detected. Maps to `'Central'` if Union/Central indicators (Ministry, Central Government, Government of India, Union, AIIMS, Railways, National Highway, CDSCO, UPSC, Aadhaar/UIDAI, IRCTC, RBI, IRDAI, FSSAI, CBI, CAG, India Post, passport …) appear. **Topic override:** when every authority for the top-ranked topic has one level, that level is used (e.g. railways stay Central even when a city is named).
- **Topic tag:** The top-ranked topic (section 1) is appended to `intent.tags`.

### 2.2 RTI vs. Grievance Suitability Engine (`suitabilityEngine.ts`)

- **Grievance Triggers (English):** `'broken'`, `'not working'`, `'fix'`, `'repair'`, `'solve this problem'`, `'complaint'`, `'how can i get'`.
- **RTI Record Triggers:** `'how much'`, `'spend'`, `'expenditure'`, `'budget'`, `'approvals'`, `'clearances'`, `'copy of'`, `'list of'`, `'provide'`, `'records'`, `'data'`, `'audit'`, `'report'`, `'sanctioned'`.
- **Sentence-Level Split:** The request is split into sentences (`.`, `?`, `!`, `।`, `;`, new lines, `', also'`). Each sentence is `grievance` when grievance markers outnumber record markers, `rti` when it has record markers, else `context`. Record phrases such as `'repair logs'` and `'maintenance contracts'` are masked before grievance markers are counted. (Hindi and Kannada requests reach this step already translated.)
- **Mixed Rule:** If at least one sentence is `rti` and at least one is `grievance`, classify as `route: 'mixed'` (`isSuitable: false`) with `segments`, `rtiPortion` (RTI + context sentences), `grievancePortion`, and `grievanceGuidance.contact` (office, department, ministry that can act on the grievance). Authority matching runs on `rtiPortion` only. The citizen can remove the grievance part (re-analysis of `rtiPortion`) or turn it into a records request.
- **Offensive Language Gate (`moderation.ts`):** Before anything else, abusive words in English, romanized Hindi, Devanagari, and Kannada (plus masked spellings such as `f*ck`, `sh!t`) return `isSuitable: false` with headline `'Please remove offensive language from your request.'`. Words with common innocent meanings are deliberately left out of the list.
- **Branching Rule:** If grievance sentences exist and no sentence asks for records, classify as `route: 'grievance'` (`isSuitable: false`). Display CPGRAMS / municipal portal guidance AND provide a 1-click `'Reframe as an RTI request'` suggestion (e.g., converting broken streetlights into a request for ward streetlight maintenance contracts, repair logs, and expenditure records).

---

## 3. Weighted Authority Scoring & Clarifying Questions

**Deterministic Scoring Formula (`authorityMatcher.ts` ↔ `rules.py → match_authorities`):**

An authority is a candidate only if its topic or one of its own keywords matches — there is no floor score for unrelated authorities, so nothing defaults to the first ministry in the list.

1. **Keyword Matches:** `+20` points per distinct keyword from `authority.keywords`.
2. **Topic Match:** `+40` when the request's top topic is the authority's primary topic (or an authority with no topics matches on keywords, e.g. passports → MEA); `+20` when it is one of its related topics.
3. **Jurisdiction:** `+25` when `authority.level` matches `intent.level`; `+15` for a state-specific authority whose `stateName` matches the detected state. State-specific authorities of other states are excluded, and a generic state authority is dropped when the citizen's own-state authority covers the same topic.
4. **Clamp:** scores are clamped to `55–96`.
5. **Confidence Tiers:** `>= 85%` = `HIGH CONFIDENCE` | `70–84%` = `MODERATE CONFIDENCE` | `< 70%` = `LOW CONFIDENCE`.
6. **Calibrated Example 1 Guarantee:** `'How much did the Ministry of Health spend on government hospitals in 2025?'` must score exactly `92%` (`HIGH CONFIDENCE`) for **Ministry of Health and Family Welfare** with zero close alternatives.
7. **Alternatives:** other candidates must match keywords; when the top match rests on its topic alone, the other primary-topic authorities are offered too.
8. **Clarifying Question Trigger:** Whenever the `#1` and `#2` authorities score within `12` points (e.g., Example 2 Medical Device Procurement matching MoHFW/DGHS for expenditure & CDSCO for regulatory clearances), populate `alternatives[]` AND emit a `clarifyingQuestion` letting the citizen pick which record set is primary.
9. **No match:** the `unidentified` placeholder (`'Department not identified yet'`, score `40`, `LOW CONFIDENCE`) is returned, asking the citizen to name the department. It fails the *Authority identified* pre-filing check, so it can never be filed.

---

## 4. Section 6 Draft & Section 19(1) First Appeal Templates

### 4.1 Section 6 Application Structure (`draftGenerator.ts`)

The letter is: fixed header → intro line (one per variant) → numbered points → fixed footer.

- **Subject scope (`deriveScope`):** Taken from the first sentence that asks for records, with leading filler (`also`, `please provide`, `the` …), amount phrases (`budget sanctioned … on`), `how much did X spend on Y` → `Y`, and the period removed (e.g. `'Also provide the budget sanctioned for road repair in Ward 12 during 2024-25.'` → `'Road repair in Ward 12'`). Abbreviations such as `No.` and `Rs.` do not end a sentence.
- **Profiles:** `police` (Police tag), `status` (`my … application/claim/card …` or `pending`), `expenditure` (Expenditure / Procurement / Approvals tags), `civic` (Civic infrastructure / Roads tags), else `general`. Each profile has 3 variants of supporting points; `Regenerate` cycles 0 → 1 → 2 → 0.
- **Citizen points first:** The citizen's own RTI sentences (Latin script) become numbered points unless every record signal in them is already covered by the profile's supporting points. Points without a record word are prefixed `'Information regarding: '`.
- **Length:** At most 6 points; points are dropped from the end until the letter is ≤ 2,800 characters, leaving room below the 3,000-character portal limit.
- **English filing, reading copy:** The application is always checked and filed in English. The citizen can view a Hindi or Kannada *reading copy* (Sarvam, paragraph by paragraph, ≤ 1,800 characters per call); it is read-only, and the English letter is kept as `englishDraftText`. Copy, Download, the statutory checks, ready-to-file, review, submission, and appeals all use the English text (`englishApplicationText`). Switching back to English restores it, and Regenerate always works from the English source.

Default (`expenditure`, variant 0) example:

```text
To,
The Central/State Public Information Officer,
<Authority Name>,
<City / Address>.

Subject: RTI Application under the Right to Information Act, 2005

I, the undersigned, hereby request the following information under Section 6 of the Right to Information Act, 2005:

1. The total budget sanctioned and actual expenditure incurred by <Authority> for <Subject Scope> during <Period>.
2. The category-wise breakup of such expenditure including: (a) infrastructure and construction, (b) equipment and supplies, (c) salaries and personnel, (d) operational consumables.
3. The list of institutions/units covered along with unit-wise allocations and disbursement dates.
4. Copies of utilization certificates, inspection approvals, or audit reports pertaining to the above period.

I am a citizen of India and am enclosing/paying the statutory application fee of Rs. 10/- under the RTI Act, 2005 (or claiming exemption under Section 7(5) as a BPL applicant).

Please provide the information within the statutory period of 30 days under Section 7(1) of the Act.

Applicant: <Applicant Name>
Date: <Effective Date>
```

### 4.2 Section 19(1) First Appeal Structure (`appealGenerator.ts`)

Unlocked automatically when a submitted RTI exceeds 30 days without response. Addressed to `authority.faaTitle`, citing original `registrationNumber`, filing date, statutory expiry date under Section 7(1), grounds of appeal (`'Deemed refusal under Section 7(2) — no response received within 30 days'`), and prayer for free disclosure under Section 7(6) without additional fees. When a reply has been recorded, the evidence-backed appeal in section 5b replaces this template. In both cases **Send appeal** saves the appeal and opens the appeal review (section 5c).

---

## 5. Five Statutory Pre-Filing Checks (`qualityChecker.ts`)

| # | Check ID & Title | Exact Pass Condition |
| --- | --- | --- |
| 1 | `authority` — **Authority identified** | `selectedAuthorityId` is non-empty and exists in the authority registry. |
| 2 | `jurisdiction` — **Jurisdiction determined** | `intent.level` is strictly `'Central'` or `'State'` (not `'Unknown'`). |
| 3 | `information` — **Clearly asks for information** | Draft contains record-seeking terms (`information`, `records`, `budget`, `expenditure`, `copy`, `list`, `details`, `approvals`; always run on the English application), avoids bare opinion/repair demands (`'why did you'`, `'please fix immediately'`), and contains no offensive words. |
| 4 | `specificity` — **Specific enough to act on** | Draft length `>= 120` chars AND includes a year/financial period OR numbered points (`'1.'`, `'2.'`). |
| 5 | `char_limit` — **Within the 3,000-character limit** | `draftText.trim().length > 0 && draftText.length <= 3000` (matching `rtionline.gov.in` limit). |

**Garbled-text detection** (part of check 4) flags repeated-character spam, placeholders (`asdf`, `lorem ipsum`, `blah`), letter+digit mixes, vowel-less words, `q` without `u`, and 4+ consonant runs. Common English clusters (`ght`, `tch`, `str`, `ngth`, `-nts` …) are collapsed first so words like `thoughts` pass; Devanagari and Kannada words are skipped. Number-word compounds (`30-day`, `5-year`) are judged by their word part, and dotted numbers (`15.06.2025`, `2.5`) are allowed.

**On "Run quality checks"** the draft page first runs `reviewDraftContent` and stays on the page with `'Please fix your draft before continuing.'` if the draft contains offensive words or garbled text.

## 5a. Supporting Document Suggestions (`documentAdvisor.ts`)

| ID | When suggested | Requirement |
| --- | --- | --- |
| `bpl-proof` | Applicant claims the BPL fee exemption | **Required** — Continue to payment is disabled until attached |
| `ration-ack` | Ration card / PDS request | Recommended |
| `fir-copy` | Police / FIR request | Recommended |
| `land-extract`, `mutation-ack` | Land / revenue request | Recommended |
| `pf-uan` | EPFO / provident fund request | Recommended |
| `electricity-bill` | Electricity request | Recommended |
| `location-details` | Civic works, roads, streetlights | Recommended |
| `application-ack` | Personal application / claim status | Recommended |
| `identity-proof` | Personal records (helps the PIO under Section 8(1)(j)) | Optional |
| `extra-questions` | Draft longer than 3,000 characters | Recommended (annexure) |

Under Section 6(2) the applicant need not give reasons or prove identity, so only BPL proof is ever required. The draft sidebar lists these as `'DOCUMENTS TO KEEP READY'`; the documents step shows `'SUGGESTED FOR THIS REQUEST'` with an `Attach` button per item (the upload is tagged with the suggestion's `purpose`).

---

## 5b. PIO Reply Analysis (`responseAnalyzer.ts`, `appealGrounds.ts`, `financialExtractor.ts`)

Mirrored in `backend/app/services/response_analysis.py`; both must return identical results for the shared fixture (`engine/__tests__/fixtures/responseFixtures.ts`).

**Input.** Reply text comes from the PDF in the browser (`pdf.js`; ≤ 15 MB, ≤ 60 pages; fewer than 40 readable characters → "this looks like a scanned image — paste the text"), or is pasted. Hindi/Kannada replies are translated to English first (Sarvam, best effort).

**Requested items.** The application is split on a sequential numbering chain (`1.` / `1)` / `(1)` starting at 1), each item cut at the signature/footer or the first blank line (≤ 400 chars). Unnumbered applications fall back to the RTI segments of the suitability engine. An item asks for a document when it says "copy of" or a document noun (report, certificate, order, agreement, …) appears in its first three words.

**Matching.** The reply is split by `Point/Para/Query/Question/Item No. N` labels, then by numbering, then by sentence (abbreviations such as `Rs.`, `No.`, `Dr.` protected). Numbered blocks are matched by number; sentences by keyword stems (≥ 2 shared stems when the question has 4+, else 1; overlap ≥ 0.3).

**Assessment (first rule that matches wins).**

| Reply passage | Assessment | Summary shown |
| --- | --- | --- |
| None, or "no reply" | Missing | `Not addressed` |
| Refusal wording ("cannot be provided", "denied", "exempt") | Refused | cited exemption (Sections 8(1)(a–j), 9, 11, 24) or none |
| "transferred / forwarded / may approach / does not pertain" | Requires follow-up | `Referred to another office` |
| "not available / not maintained / not held" | Missing | `Stated as not available` |
| Document item: "not enclosed" / enclosed / partly enclosed | Missing / Answered / Incomplete | `Not enclosed` / `Copy enclosed` / `Partly enclosed` |
| "partial / part / to the extent available / under compilation" | Incomplete | `Partial figures provided` or `Partial information provided` |
| Financial question with a rupee amount | Answered | the compact amount, e.g. `₹48 lakh` |
| Financial question with no figures | Incomplete | `No figures given` |
| Other substantive text | Answered | `Provided` |

A reply sharing almost no keywords with the application (relevance < 0.2, ≥ 80 chars) is flagged as likely unrelated. Days late = reply date − (due date, or filing + 30). Appeal deadline = reply date + 30 days.

**Appeal grounds** — every ground is worded neutrally ("appears", "may") and shown as a checkbox; only ticked grounds enter the appeal.

| Ground | Trigger | Provision | Pre-ticked |
| --- | --- | --- | --- |
| Late reply | days late > 0 | Sections 7(1), 7(6) — information free of charge | Yes |
| Reply unrelated | unrelated flag | Section 7(1) | Yes |
| Requested document not provided | missing document item | Sections 2(j), 7(1) | Yes |
| Question not answered | missing item | Section 7(1) | Yes |
| Partial disclosure | incomplete item | Section 7(1) | Yes |
| Refusal without reasons | refused, no exemption | Sections 7(1), 7(8)(i) | Yes |
| Exemption claimed | refused with exemption | the cited section, Sections 8(2) and 10 — public interest / severability | **No** ("Your judgement needed") |
| Referred elsewhere instead of transferred | follow-up item | Section 6(3) — transfer within 5 days | Yes |

The evidence-backed appeal (`generateEvidenceAppeal`) is addressed to the FAA and contains: application details and reply date; each ticked ground as "(a) Point N — title" with *Information sought*, *Reply received*, *Observation* and *Provision*; de-duplicated reliefs naming the points; and a declaration that it is filed within 30 days of the reply.

**Financial figures.** Amounts need a currency (`₹`, `Rs.`, `INR`, `rupees`) or a unit (`crore`, `lakh`, `thousand`) and must be ≥ ₹1,000 (the ₹10 RTI fee is ignored). A figure is labelled by the verb straight after it ("… was released"), otherwise by the nearest keyword before it in the same sentence: sanctioned / released / expenditure / balance / contract value. When sanctioned and spent are both stated, *Remaining sanctioned allocation* = sanctioned − spent and *Released but unspent* = released − spent are added as **computed**. Flags: spent > released, released > sanctioned, spent > sanctioned, stated balance ≠ sanctioned − spent. Amounts use Indian grouping (`₹48,00,000`, `₹38.5 lakh`, `₹1.25 crore`). Requested documents are listed with their status, e.g. `Quality inspection report · Not provided`.

---

## 5c. First Appeal Review & Filing (`appealChecker.ts` ↔ `appeal_checks.py`)

**Send appeal** (on `/filing/:id` for a deemed refusal, or `/filing/:id/reply` for an evidence-backed appeal) saves the appeal (`APPEAL_PREPARED`) and opens `/filing/:id/appeal`.

| # | Check ID & Title | Pass Condition | Blocking |
| --- | --- | --- | --- |
| 1 | `addressed` — **Addressed to the First Appellate Authority** | Mentions `First Appellate Authority` and no longer contains the `add the address of the office` placeholder. | Yes |
| 2 | `application` — **Identifies your RTI application** | Contains the registration number; without one, `application dated / filed / no. / number` or `date of filing`. | Yes |
| 3 | `grounds` — **States the grounds of appeal** | `ground(s) of/for (the) appeal` AND a `Section <n>` citation. | Yes |
| 4 | `relief` — **States the relief sought** | `relief`, `prayer`, or `direct the (C/S)PIO …`. | Yes |
| 5 | `content` — **Polite and readable** | ≥ 200 characters, no offensive words, no garbled text. Registration codes (`MCB/R/2026/00088`) and file names (`reply.pdf`) are masked before the garbled-text check. | Yes |
| 6 | `timeliness` — **Within 30 days** | Today ≤ appeal deadline: reply date + 30 days, or (deemed refusal) due date + 30 days. A late appeal shows a warning to explain the delay, since the FAA may admit it for sufficient cause. | No |

**File first appeal** needs every blocking check to pass and the confirmation box. It records `appealFiling = { reference: 'FA/YYYY/NNNNN', filedAt, decisionDueBy: filedAt + 30 days (Section 19(6)), basis: 'reply' | 'deemed_refusal' }`, sets `APPEAL_FILED` with next action `'Await the First Appellate Authority's decision'`, and appends `'First Appeal Filed (<reference>)'` to the timeline (mentioning the 45-day extension and the Section 19(3) second appeal). A filed appeal cannot be saved or filed again (`409`). A later reply is still analyzed, but the status and appeal stay as filed.

---

## 6. Initial Browser Seed State

On first load (or after clicking **Reset demo**), seed `localStorage` with `demoDateOffsetDays = 0`, `nextId = 2`, and exactly one pre-loaded request so the **My RTIs** dashboard immediately matches the live demo:

- **Seed Request #1:** `id: 1` | Question: `'How much did Ministry of Health spend on government hospitals in 2025?'` | Authority: `Ministry of Health and Family Welfare (92%)` | Status: `READY_TO_FILE` | Next action: `'Complete applicant details'`.
- **Initial KPI Behavior:** KPI counters count post-filing statuses only, so initial load shows `ACTIVE: 0`, `OVERDUE: 0`, `SUBMITTED: 0` while `'Your requests'` displays Seed Request #1 ready to file.
