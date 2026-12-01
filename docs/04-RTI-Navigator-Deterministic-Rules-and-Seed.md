# RTI Navigator — Deterministic Rules Engine & Curated Seed Data

> **RTI NAVIGATOR · RULES ENGINE · DOC 04**  
> Auditable routing logic, curated 10-authority registry, Hindi/English grievance detection, Section 6 & 19(1) drafting templates, and 5 statutory checks.

---

## 1. Curated Public Authority Registry (`src/data/authorities.ts`)

Every authority record includes an ID, full name, jurisdiction level, PIO/CPIO designation and address, First Appellate Authority (FAA) designation, scope description, and keyword matching vector:

| ID | Public Authority | Level | Primary Scope & Matching Keywords |
| --- | --- | --- | --- |
| `mohfw` | Ministry of Health and Family Welfare | Central | Apex body for health policy, national health programmes, AIIMS, Central Govt hospitals.<br>**Keywords:** `ministry of health`, `government hospital`, `central hospital`, `aiims`, `health expenditure`, `health budget`. |
| `cdsco` | Central Drugs Standard Control Organisation (CDSCO) | Central | National regulatory authority for pharmaceuticals, clinical trials, and medical device approvals/clearances.<br>**Keywords:** `medical device`, `regulatory clearance`, `drug approval`, `cdsco`, `pharma`, `import license`. |
| `dghs` | Directorate General of Health Services (DGHS) | Central | Technical arm of MoHFW handling central hospital administration, equipment procurement tenders, and medical supplies.<br>**Keywords:** `procurement`, `medical devices`, `tender`, `central government hospitals`, `equipment`. |
| `ka-health` | Karnataka Department of Health and Family Welfare | State (KA) | State authority overseeing Karnataka district/taluk hospitals and state health budgets.<br>**Keywords:** `karnataka`, `district hospital`, `bengaluru`, `bangalore`, `state health`, `health and family welfare`. |
| `municipal` | Municipal Corporation / Urban Local Body (Nagar Nigam) | State | Civic infrastructure, street lighting, local roads, sanitation, water supply.<br>**Keywords:** `streetlight`, `street light`, `स्ट्रीट लाइट`, `नगर निगम`, `road`, `pothole`, `garbage`, `municipal`. |
| `railways` | Ministry of Railways | Central | Indian Railways operations, stations, safety audits, ticketing/IRCTC, rail projects.<br>**Keywords:** `railway`, `train`, `station`, `irctc`, `rail budget`, `locomotive`. |
| `morth` | Ministry of Road Transport and Highways (MoRTH / NHAI) | Central | National highways, expressways, NHAI tolls, road construction tenders.<br>**Keywords:** `national highway`, `nhai`, `expressway`, `toll plaza`, `highway tender`. |
| `education` | Ministry of Education | Central | Central universities, UGC, CBSE, NCERT, national scholarships.<br>**Keywords:** `education`, `ugc`, `cbse`, `scholarship`, `central university`, `iit`, `nit`. |
| `finance` | Ministry of Finance | Central | Union Budget, GST collections, direct/indirect taxes, public sector banking policy.<br>**Keywords:** `finance`, `gst`, `income tax`, `union budget`, `treasury`, `customs`. |
| `state-pwd` | State Public Works Department (PWD) | State | State highways, district roads, government buildings, and state civil works tenders.<br>**Keywords:** `pwd`, `state highway`, `bridge`, `public works`, `road contract`. |

---

## 2. Intent Analysis & Suitability Rules

### 2.1 Signal Extraction (`intentAnalyzer.ts`)

- **Language Detection:** Detects Devanagari script via regex `/[\u0900-\u097F]/`. Sets language to `'hi'` (or `'mixed'` if combined with Latin words), otherwise `'en'`.
- **Time Period Extraction:** Extracts financial years (e.g., `2024-25`, `2025-26`), 4-digit years (`2020–2029`), or relative timeframes (`'last three months'`, `'पिछले तीन महीने'`).
- **Jurisdiction Classification:** Maps to `'State'` if a state name (Karnataka, Maharashtra, Tamil Nadu, Delhi, etc.) or local civic term (district hospital, nagar nigam, नगर निगम, municipality, ward, panchayat) is detected. Maps to `'Central'` if Union/Central indicators (Ministry, Central Government, Union, AIIMS, Railways, National Highway, CDSCO) appear.

### 2.2 RTI vs. Grievance Suitability Engine (`suitabilityEngine.ts`)

- **Grievance Triggers (EN + HI):** `'broken'`, `'not working'`, `'fix'`, `'repair'`, `'solve this problem'`, `'complaint'`, `'how can i get'`, `'खराब'`, `'ठीक नहीं'`, `'शिकायत'`, `'समाधान'`, `'करवा सकता'`.
- **RTI Record Triggers:** `'how much'`, `'spend'`, `'expenditure'`, `'budget'`, `'approvals'`, `'clearances'`, `'copy of'`, `'list of'`, `'provide'`, `'records'`, `'data'`, `'audit'`, `'report'`, `'sanctioned'`.
- **Branching Rule:** If grievance markers match and record markers do not dominate, classify as `route: 'grievance'` (`isSuitable: false`). Display CPGRAMS / municipal portal guidance AND provide a 1-click `'Reframe as an RTI request'` suggestion (e.g., converting broken streetlights into a request for ward streetlight maintenance contracts, repair logs, and expenditure records).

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
| 3 | `information` — **Clearly asks for information** | Draft contains record-seeking terms (`information`, `records`, `budget`, `expenditure`, `copy`, `list`, `details`, `approvals`) and avoids bare opinion/repair demands (`'why did you'`, `'please fix immediately'`). |
| 4 | `specificity` — **Specific enough to act on** | Draft length `>= 120` chars AND includes a year/financial period OR numbered points (`'1.'`, `'2.'`). |
| 5 | `char_limit` — **Within the 3,000-character limit** | `draftText.trim().length > 0 && draftText.length <= 3000` (matching `rtionline.gov.in` limit). |

---

## 6. Initial Browser Seed State

On first load (or after clicking **Reset demo**), seed `localStorage` with `demoDateOffsetDays = 0`, `nextId = 2`, and exactly one pre-loaded request so the **My RTIs** dashboard immediately matches the live demo:

- **Seed Request #1:** `id: 1` | Question: `'How much did Ministry of Health spend on government hospitals in 2025?'` | Authority: `Ministry of Health and Family Welfare (92%)` | Status: `READY_TO_FILE` | Next action: `'Complete applicant details'`.
- **Initial KPI Behavior:** KPI counters count post-filing statuses only, so initial load shows `ACTIVE: 0`, `OVERDUE: 0`, `SUBMITTED: 0` while `'Your requests'` displays Seed Request #1 ready to file.
