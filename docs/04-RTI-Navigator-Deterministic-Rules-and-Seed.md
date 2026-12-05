# RTI Navigator — Deterministic Rules Engine & Curated Seed Data

> **RTI NAVIGATOR · RULES ENGINE · DOC 04**  
> Auditable routing logic, curated 15-authority registry, English/Hindi/Kannada grievance detection, Section 6 & 19(1) drafting templates, and 5 statutory checks.

---

## 1. Curated Public Authority Registry (`src/data/authorities.ts`)

Every authority record includes an ID, full name, jurisdiction level, parent ministry/government, department, PIO/CPIO designation and address, First Appellate Authority (FAA) designation, scope description, and keyword matching vector. Keywords match on whole words (simple plurals allowed); Devanagari/Kannada keywords match as substrings. Place names live in state detection, not in keywords:

| ID | Public Authority | Level | Primary Scope & Matching Keywords |
| --- | --- | --- | --- |
| `mohfw` | Ministry of Health and Family Welfare | Central | Apex body for health policy, national health programmes, AIIMS, Central Govt hospitals.<br>**Keywords:** `ministry of health`, `government hospital`, `central hospital`, `aiims`, `health expenditure`, `health budget`. |
| `cdsco` | Central Drugs Standard Control Organisation (CDSCO) | Central | National regulatory authority for pharmaceuticals, clinical trials, and medical device approvals/clearances.<br>**Keywords:** `medical device`, `regulatory clearance`, `drug approval`, `cdsco`, `pharma`, `import license`. |
| `dghs` | Directorate General of Health Services (DGHS) | Central | Technical arm of MoHFW handling central hospital administration, equipment procurement tenders, and medical supplies.<br>**Keywords:** `procurement`, `medical devices`, `tender`, `central government hospitals`, `equipment`. |
| `ka-health` | Karnataka Department of Health and Family Welfare | State (KA) | State authority overseeing Karnataka district/taluk hospitals and state health budgets.<br>**Keywords:** `district hospital`, `taluk hospital`, `state health`, `health and family welfare`, `primary health centre`, `ಆಸ್ಪತ್ರೆ`. |
| `municipal` | Municipal Corporation / Urban Local Body (Nagar Nigam) | State | Civic infrastructure, street lighting, local roads, sanitation, water supply.<br>**Keywords:** `streetlight`, `street light`, `स्ट्रीट लाइट`, `नगर निगम`, `road`, `pothole`, `garbage`, `municipal`. |
| `railways` | Ministry of Railways | Central | Indian Railways operations, stations, safety audits, ticketing/IRCTC, rail projects.<br>**Keywords:** `railway`, `train`, `station`, `irctc`, `rail budget`, `locomotive`. |
| `morth` | Ministry of Road Transport and Highways (MoRTH / NHAI) | Central | National highways, expressways, NHAI tolls, road construction tenders.<br>**Keywords:** `national highway`, `nhai`, `expressway`, `toll plaza`, `highway tender`. |
| `education` | Ministry of Education | Central | Central universities, UGC, CBSE, NCERT, national scholarships.<br>**Keywords:** `education`, `ugc`, `cbse`, `scholarship`, `central university`, `iit`, `nit`. |
| `finance` | Ministry of Finance | Central | Union Budget, GST collections, direct/indirect taxes, public sector banking policy.<br>**Keywords:** `finance`, `gst`, `income tax`, `union budget`, `treasury`, `customs`. |
| `state-pwd` | State Public Works Department (PWD) | State | State highways, district roads, government buildings, and state civil works tenders.<br>**Keywords:** `pwd`, `state highway`, `bridge`, `public works`, `road contract`. |
| `state-food` | State Department of Food, Civil Supplies and Consumer Affairs | State | Ration cards, PDS, fair price shops.<br>**Keywords:** `ration`, `ration card`, `pds`, `fair price shop`, `civil supplies`, `राशन`, `ಪಡಿತರ`. |
| `state-police` | State Home Department (Police) | State | FIR records, police station registers, investigation status.<br>**Keywords:** `police`, `police station`, `fir`, `investigation`, `chargesheet`, `पुलिस`, `ಪೊಲೀಸ್`. |
| `state-electricity` | State Electricity Distribution Company (DISCOM) | State | Connections, billing, transformers, outages.<br>**Keywords:** `electricity`, `power cut`, `transformer`, `discom`, `bescom`, `बिजली`, `ವಿದ್ಯುತ್`. |
| `state-revenue` | State Revenue Department (Land Records) | State | Land records, mutation, survey numbers, khata.<br>**Keywords:** `land record`, `mutation`, `survey number`, `khata`, `tahsildar`, `ಪಹಣಿ`, `खसरा`. |
| `epfo` | Employees' Provident Fund Organisation (EPFO) | Central | Provident fund, EPS pension, UAN, claims.<br>**Keywords:** `provident fund`, `epf`, `epfo`, `pf`, `uan`, `pf claim`. |

The municipal registry entry also matches `ward`, `drainage`, `sanitation`, `bbmp`, and Kannada civic terms (`ಬೀದಿ ದೀಪ`, `ಪಾಲಿಕೆ`, `ರಸ್ತೆ`); railways matches `railway station` instead of the bare word `station`.

---

## 2. Intent Analysis & Suitability Rules

### 2.1 Signal Extraction (`intentAnalyzer.ts`)

- **Language Detection:** Detects Devanagari (`/[\u0900-\u097F]/`) and Kannada (`/[\u0C80-\u0CFF]/`) scripts. Sets language to `'hi'` or `'kn'` (or `'mixed'` if more than one script appears), otherwise `'en'`. When `SARVAM_API_KEY` is configured, Hindi/Kannada text is translated to English first and the English text is analyzed; `intent.language` still reports the original language.
- **Time Period Extraction:** Extracts financial years (e.g., `2024-25`, `2025-26`), 4-digit years (`2020–2029`), or relative timeframes (`'last three months'`, `'पिछले तीन महीने'`).
- **Jurisdiction Classification:** Maps to `'State'` if a state name (Karnataka, Maharashtra, Tamil Nadu, Delhi, etc.) or local civic term (district hospital, nagar nigam, नगर निगम, municipality, ward, panchayat) is detected. Maps to `'Central'` if Union/Central indicators (Ministry, Central Government, Union, AIIMS, Railways, National Highway, CDSCO) appear.

### 2.2 RTI vs. Grievance Suitability Engine (`suitabilityEngine.ts`)

- **Grievance Triggers (EN + HI):** `'broken'`, `'not working'`, `'fix'`, `'repair'`, `'solve this problem'`, `'complaint'`, `'how can i get'`, `'खराब'`, `'ठीक नहीं'`, `'शिकायत'`, `'समाधान'`, `'करवा सकता'`.
- **RTI Record Triggers:** `'how much'`, `'spend'`, `'expenditure'`, `'budget'`, `'approvals'`, `'clearances'`, `'copy of'`, `'list of'`, `'provide'`, `'records'`, `'data'`, `'audit'`, `'report'`, `'sanctioned'`.
- **Sentence-Level Split:** The request is split into sentences (`.`, `?`, `!`, `।`, `;`, new lines, `', also'`). Each sentence is `grievance` when grievance markers outnumber record markers, `rti` when it has record markers, else `context`. Record phrases such as `'repair logs'` and `'maintenance contracts'` are masked before grievance markers are counted. Kannada markers: grievance `ಕೆಟ್ಟು`, `ಹಾಳಾಗ`, `ದುರಸ್ತಿ`, `ದೂರು`, `ಸರಿಪಡಿಸ`; record `ಮಾಹಿತಿ`, `ಬಜೆಟ್`, `ವೆಚ್ಚ`, `ದಾಖಲೆ`, `ವಿವರ`, `ಪಟ್ಟಿ`.
- **Mixed Rule:** If at least one sentence is `rti` and at least one is `grievance`, classify as `route: 'mixed'` (`isSuitable: false`) with `segments`, `rtiPortion` (RTI + context sentences), `grievancePortion`, and `grievanceGuidance.contact` (office, department, ministry that can act on the grievance). Authority matching runs on `rtiPortion` only. The citizen can remove the grievance part (re-analysis of `rtiPortion`) or turn it into a records request.
- **Offensive Language Gate (`moderation.ts`):** Before anything else, abusive words in English, romanized Hindi, Devanagari, and Kannada (plus masked spellings such as `f*ck`, `sh!t`) return `isSuitable: false` with headline `'Please remove offensive language from your request.'`. Words with common innocent meanings are deliberately left out of the list.
- **Branching Rule:** If grievance sentences exist and no sentence asks for records, classify as `route: 'grievance'` (`isSuitable: false`). Display CPGRAMS / municipal portal guidance AND provide a 1-click `'Reframe as an RTI request'` suggestion (e.g., converting broken streetlights into a request for ward streetlight maintenance contracts, repair logs, and expenditure records).

---

## 3. Weighted Authority Scoring & Clarifying Questions

**Deterministic Scoring Formula (`authorityMatcher.ts`):**

1. **Base Jurisdiction Match:** `+40` points if `authority.level` matches `intent.level` (`'Central'` or `'State'`).
2. **State Name Bonus:** `+25` points if `intent.stateName` matches `authority.stateName` (e.g., Karnataka → `ka-health`).
3. **Keyword Matches:** `+15` points per distinct keyword hit from `authority.keywords` (capped at `96%` max, `55%` floor).
4. **Confidence Tiers:** `>= 85%` = `HIGH CONFIDENCE` | `70–84%` = `MODERATE CONFIDENCE` | `< 70%` = `LOW CONFIDENCE`.
5. **Calibrated Example 1 Guarantee:** `'How much did the Ministry of Health spend on government hospitals in 2025?'` must score exactly `92%` (`HIGH CONFIDENCE`) for **Ministry of Health and Family Welfare** with zero close alternatives.
6. **Clarifying Question Trigger:** Whenever the `#1` and `#2` authorities score within `12` points (e.g., Example 2 Medical Device Procurement matching MoHFW/DGHS for expenditure & CDSCO for regulatory clearances), populate `alternatives[]` AND emit a `clarifyingQuestion` letting the citizen pick which record set is primary.

---

## 4. Section 6 Draft & Section 19(1) First Appeal Templates

### 4.1 Section 6 Application Structure (`draftGenerator.ts`)

The letter is: fixed header → intro line (one per variant) → numbered points → fixed footer.

- **Subject scope (`deriveScope`):** Taken from the first sentence that asks for records, with leading filler (`also`, `please provide`, `the` …), amount phrases (`budget sanctioned … on`), `how much did X spend on Y` → `Y`, and the period removed (e.g. `'Also provide the budget sanctioned for road repair in Ward 12 during 2024-25.'` → `'Road repair in Ward 12'`). Abbreviations such as `No.` and `Rs.` do not end a sentence.
- **Profiles:** `police` (Police tag), `status` (`my … application/claim/card …` or `pending`), `expenditure` (Expenditure / Procurement / Approvals tags), `civic` (Civic infrastructure / Roads tags), else `general`. Each profile has 3 variants of supporting points; `Regenerate` cycles 0 → 1 → 2 → 0.
- **Citizen points first:** The citizen's own RTI sentences (Latin script) become numbered points unless every record signal in them is already covered by the profile's supporting points. Points without a record word are prefixed `'Information regarding: '`.
- **Length:** At most 6 points; points are dropped from the end until the letter is ≤ 2,800 characters, leaving room below the 3,000-character portal limit.
- **Translation:** The citizen can switch the draft to Hindi or Kannada (Sarvam, paragraph by paragraph, ≤ 1,800 characters per call). The English letter is kept as `englishDraftText`; switching back to English restores it, and Regenerate always works from the English source. rtionline.gov.in accepts English or Hindi only, so a Kannada draft addressed to a Central authority shows a warning.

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

Unlocked automatically when a submitted RTI exceeds 30 days without response. Addressed to `authority.faaTitle`, citing original `registrationNumber`, filing date, statutory expiry date under Section 7(1), grounds of appeal (`'Deemed refusal under Section 7(2) — no response received within 30 days'`), and prayer for free disclosure under Section 7(6) without additional fees.

---

## 5. Five Statutory Pre-Filing Checks (`qualityChecker.ts`)

| # | Check ID & Title | Exact Pass Condition |
| --- | --- | --- |
| 1 | `authority` — **Authority identified** | `selectedAuthorityId` is non-empty and exists in the authority registry. |
| 2 | `jurisdiction` — **Jurisdiction determined** | `intent.level` is strictly `'Central'` or `'State'` (not `'Unknown'`). |
| 3 | `information` — **Clearly asks for information** | Draft contains record-seeking terms (`information`, `records`, `budget`, `expenditure`, `copy`, `list`, `details`, `approvals`; Hindi/Kannada equivalents for translated drafts), avoids bare opinion/repair demands (`'why did you'`, `'please fix immediately'`), and contains no offensive words. |
| 4 | `specificity` — **Specific enough to act on** | Draft length `>= 120` chars AND includes a year/financial period OR numbered points (`'1.'`, `'2.'`). |
| 5 | `char_limit` — **Within the 3,000-character limit** | `draftText.trim().length > 0 && draftText.length <= 3000` (matching `rtionline.gov.in` limit). |

**Garbled-text detection** (part of check 4) flags repeated-character spam, placeholders (`asdf`, `lorem ipsum`, `blah`), letter+digit mixes, vowel-less words, `q` without `u`, and 4+ consonant runs. Common English clusters (`ght`, `tch`, `str`, `ngth`, `-nts` …) are collapsed first so words like `thoughts` pass; Devanagari and Kannada words are skipped. Drafts translated into Hindi or Kannada skip the English line-structure checks.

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

## 6. Initial Browser Seed State

On first load (or after clicking **Reset demo**), seed `localStorage` with `demoDateOffsetDays = 0`, `nextId = 2`, and exactly one pre-loaded request so the **My RTIs** dashboard immediately matches the live demo:

- **Seed Request #1:** `id: 1` | Question: `'How much did Ministry of Health spend on government hospitals in 2025?'` | Authority: `Ministry of Health and Family Welfare (92%)` | Status: `READY_TO_FILE` | Next action: `'Complete applicant details'`.
- **Initial KPI Behavior:** KPI counters count post-filing statuses only, so initial load shows `ACTIVE: 0`, `OVERDUE: 0`, `SUBMITTED: 0` while `'Your requests'` displays Seed Request #1 ready to file.
