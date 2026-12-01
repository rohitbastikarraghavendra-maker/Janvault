from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

AUTHORITIES: List[Dict[str, Any]] = [
    {
        "id": "mohfw",
        "name": "Ministry of Health and Family Welfare",
        "level": "Central",
        "stateName": None,
        "pioTitle": "Central Public Information Officer (CPIO)",
        "pioAddress": "Nirman Bhawan, Maulana Azad Road, New Delhi - 110011",
        "faaTitle": "First Appellate Authority & Joint Secretary, Ministry of Health and Family Welfare",
        "description": "Apex Central ministry for national health policy, Union health budgets, AIIMS, and Central Government hospitals.",
        "keywords": [
            "ministry of health",
            "government hospital",
            "central hospital",
            "aiims",
            "health expenditure",
            "health budget",
        ],
    },
    {
        "id": "cdsco",
        "name": "Central Drugs Standard Control Organisation (CDSCO)",
        "level": "Central",
        "stateName": None,
        "pioTitle": "Central Public Information Officer (CPIO), CDSCO",
        "pioAddress": "FDA Bhawan, Kotla Road, New Delhi - 110002",
        "faaTitle": "First Appellate Authority & Drugs Controller General (India), CDSCO",
        "description": "National regulatory authority for pharmaceuticals, clinical trials, and medical device approvals and clearances.",
        "keywords": [
            "medical device",
            "regulatory clearance",
            "drug approval",
            "cdsco",
            "pharma",
            "import license",
            "approvals",
        ],
    },
    {
        "id": "dghs",
        "name": "Directorate General of Health Services (DGHS)",
        "level": "Central",
        "stateName": None,
        "pioTitle": "Central Public Information Officer (CPIO), DGHS",
        "pioAddress": "Nirman Bhawan, New Delhi - 110011",
        "faaTitle": "First Appellate Authority & Additional Director General, DGHS",
        "description": "Technical arm of MoHFW handling central hospital administration, equipment procurement tenders, and medical supplies.",
        "keywords": [
            "procurement",
            "medical devices",
            "tender",
            "central government hospitals",
            "equipment",
        ],
    },
    {
        "id": "ka-health",
        "name": "Karnataka Department of Health and Family Welfare",
        "level": "State",
        "stateName": "Karnataka",
        "pioTitle": "State Public Information Officer (SPIO)",
        "pioAddress": "Arogya Soudha, 1st Cross, Magadi Road, Bengaluru - 560023",
        "faaTitle": "First Appellate Authority & Commissioner, Department of Health and Family Welfare, Karnataka",
        "description": "State authority overseeing Karnataka district and taluk hospitals, state health budgets, and public health facilities.",
        "keywords": [
            "karnataka",
            "district hospital",
            "bengaluru",
            "bangalore",
            "state health",
            "health and family welfare",
        ],
    },
    {
        "id": "municipal",
        "name": "Municipal Corporation / Urban Local Body (Nagar Nigam)",
        "level": "State",
        "stateName": None,
        "pioTitle": "State Public Information Officer (SPIO), Municipal Engineering & Lighting",
        "pioAddress": "Municipal Corporation Headquarters, Civic Centre (Jurisdictional ULB)",
        "faaTitle": "First Appellate Authority & Deputy Municipal Commissioner",
        "description": "Urban local body responsible for civic infrastructure, street lighting, local roads, sanitation, and municipal water supply.",
        "keywords": [
            "streetlight",
            "street light",
            "स्ट्रीट लाइट",
            "नगर निगम",
            "road",
            "pothole",
            "garbage",
            "municipal",
        ],
    },
    {
        "id": "railways",
        "name": "Ministry of Railways",
        "level": "Central",
        "stateName": None,
        "pioTitle": "Central Public Information Officer (CPIO), Railway Board",
        "pioAddress": "Rail Bhawan, Raisina Road, New Delhi - 110001",
        "faaTitle": "First Appellate Authority & Executive Director, Railway Board",
        "description": "Central ministry governing Indian Railways operations, railway stations, safety audits, ticketing/IRCTC, and rail projects.",
        "keywords": ["railway", "train", "station", "irctc", "rail budget", "locomotive"],
    },
    {
        "id": "morth",
        "name": "Ministry of Road Transport and Highways (MoRTH / NHAI)",
        "level": "Central",
        "stateName": None,
        "pioTitle": "Central Public Information Officer (CPIO), MoRTH / NHAI",
        "pioAddress": "Transport Bhawan, 1 Parliament Street, New Delhi - 110001",
        "faaTitle": "First Appellate Authority & Chief Engineer / CGM, MoRTH / NHAI",
        "description": "Central authority overseeing National Highways, expressways, NHAI toll plazas, and highway construction tenders.",
        "keywords": ["national highway", "nhai", "expressway", "toll plaza", "highway tender"],
    },
    {
        "id": "education",
        "name": "Ministry of Education",
        "level": "Central",
        "stateName": None,
        "pioTitle": "Central Public Information Officer (CPIO), Department of Higher Education",
        "pioAddress": "Shastri Bhawan, Dr. Rajendra Prasad Road, New Delhi - 110001",
        "faaTitle": "First Appellate Authority & Joint Secretary, Ministry of Education",
        "description": "Central ministry responsible for central universities, UGC, CBSE, NCERT, IITs/NITs, and national scholarships.",
        "keywords": ["education", "ugc", "cbse", "scholarship", "central university", "iit", "nit"],
    },
    {
        "id": "finance",
        "name": "Ministry of Finance",
        "level": "Central",
        "stateName": None,
        "pioTitle": "Central Public Information Officer (CPIO), Department of Expenditure",
        "pioAddress": "North Block, Central Secretariat, New Delhi - 110001",
        "faaTitle": "First Appellate Authority & Joint Secretary, Ministry of Finance",
        "description": "Central ministry overseeing the Union Budget, GST collections, direct and indirect taxes, customs, and public sector banking policy.",
        "keywords": ["finance", "gst", "income tax", "union budget", "treasury", "customs"],
    },
    {
        "id": "state-pwd",
        "name": "State Public Works Department (PWD)",
        "level": "State",
        "stateName": None,
        "pioTitle": "State Public Information Officer (SPIO), Public Works Department",
        "pioAddress": "State PWD Secretariat / Chief Engineer Office (Jurisdictional State)",
        "faaTitle": "First Appellate Authority & Chief Engineer, State Public Works Department",
        "description": "State department handling state highways, district roads, government buildings, bridges, and state civil works tenders.",
        "keywords": ["pwd", "state highway", "bridge", "public works", "road contract"],
    },
]

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
LATIN_RE = re.compile(r"[A-Za-z]")
FY_RE = re.compile(r"\b(20\d{2}\s*[-–]\s*\d{2,4})\b")
YEAR_RE = re.compile(r"\b(202[0-9])\b")

STATE_PATTERNS = [
    ("Karnataka", ["karnataka", "bengaluru", "bangalore", "mysuru", "mysore"]),
    ("Maharashtra", ["maharashtra", "mumbai", "pune", "nagpur"]),
    ("Tamil Nadu", ["tamil nadu", "chennai", "madurai"]),
    ("Delhi", ["delhi", "new delhi municipal", "ndmc", "mcd"]),
    ("Uttar Pradesh", ["uttar pradesh", "lucknow", "noida", "kanpur"]),
    ("Gujarat", ["gujarat", "ahmedabad", "surat"]),
    ("Rajasthan", ["rajasthan", "jaipur"]),
    ("West Bengal", ["west bengal", "kolkata"]),
    ("Kerala", ["kerala", "thiruvananthapuram", "kochi"]),
    ("Telangana", ["telangana", "hyderabad"]),
]

STATE_LOCAL_TERMS = [
    "district hospital",
    "taluk hospital",
    "nagar nigam",
    "नगर निगम",
    "municipality",
    "municipal",
    "ward",
    "panchayat",
    "pwd",
    "state highway",
    "state health",
    "street light",
    "streetlight",
    "स्ट्रीट लाइट",
]

CENTRAL_TERMS = [
    "ministry",
    "central government",
    "central govt",
    "union",
    "aiims",
    "railways",
    "railway",
    "national highway",
    "nhai",
    "cdsco",
    "dghs",
    "ugc",
    "cbse",
    "gst",
    "income tax",
    "union budget",
]

GRIEVANCE_TRIGGERS = [
    "broken",
    "not working",
    "fix",
    "repair",
    "solve this problem",
    "complaint",
    "how can i get",
    "खराब",
    "ठीक नहीं",
    "शिकायत",
    "समाधान",
    "करवा सकता",
]

RECORD_TRIGGERS = [
    "how much",
    "how many",
    "spend",
    "spent",
    "expenditure",
    "budget",
    "approvals",
    "approval",
    "clearances",
    "clearance",
    "copy of",
    "copies of",
    "list of",
    "provide",
    "furnish",
    "records",
    "record",
    "data",
    "audit",
    "report",
    "reports",
    "sanctioned",
    "allocated",
    "procurement",
    "tender",
    "tenders",
    "maintenance contract",
    "repair log",
    "information",
    "details",
    "status",
    "funds",
    "grant",
    "scheme",
    "pension",
    "ration",
    "scholarship",
    "license",
    "permit",
    "circular",
    "notification",
    "document",
    "documents",
    "accounts",
    "statement",
    "inspection",
    "toll",
    "जानकारी",
    "विवरण",
    "रिकॉर्ड",
    "बजट",
    "खर्च",
    "सूची",
]

PUBLIC_DOMAIN_MARKERS = [
    "ministry",
    "department",
    "government",
    "govt",
    "hospital",
    "hospitals",
    "school",
    "university",
    "college",
    "railway",
    "railways",
    "highway",
    "municipal",
    "corporation",
    "nagar nigam",
    "panchayat",
    "police",
    "district",
    "authority",
    "office",
    "officer",
    "rti",
    "pwd",
    "nhai",
    "cdsco",
    "dghs",
    "ugc",
    "cbse",
    "gst",
    "tax",
]

SUITABILITY_NONSENSE_RE = re.compile(
    r"\b(hahaha+|hehe+|lol+|lmao|rofl|fool|idiot|stupid|asdf\w*|qwerty\w*|zxcvbn\w*|blah+|lorem\s+ipsum|test123|gibberish)\b",
    re.IGNORECASE,
)
SUITABILITY_REPEAT_RE = re.compile(r"([^-\s=])\1{6,}")


def get_authority_by_id(authority_id: Optional[str]) -> Optional[Dict[str, Any]]:
    if not authority_id:
        return None
    for auth in AUTHORITIES:
        if auth["id"] == authority_id:
            return auth
    return None


def detect_language(text: str) -> str:
    has_devanagari = bool(DEVANAGARI_RE.search(text))
    has_latin = bool(LATIN_RE.search(text))
    if has_devanagari and has_latin:
        return "mixed"
    if has_devanagari:
        return "hi"
    return "en"


def extract_period(text: str) -> Optional[str]:
    fy = FY_RE.search(text)
    if fy:
        return re.sub(r"\s+", "", fy.group(1))
    yr = YEAR_RE.search(text)
    if yr:
        return yr.group(1)
    lower = text.lower()
    if "last three months" in lower or "last 3 months" in lower:
        return "last three months"
    if "पिछले तीन महीने" in text:
        return "पिछले तीन महीने"
    if "past year" in lower or "last year" in lower:
        return "past year"
    return None


def detect_state_name(lower: str) -> Optional[str]:
    for state, patterns in STATE_PATTERNS:
        if any(p in lower for p in patterns):
            if state == "Delhi" and ("central government" in lower or "ministry" in lower):
                continue
            return state
    return None


def analyze_intent(raw_question: str) -> Dict[str, Any]:
    trimmed = raw_question.strip()
    lower = trimmed.lower()
    language = detect_language(trimmed)
    period = extract_period(trimmed)
    state_name = detect_state_name(lower)

    has_state_local = any(t in lower or t in trimmed for t in STATE_LOCAL_TERMS)
    has_central = any(t in lower for t in CENTRAL_TERMS)

    level = "Unknown"
    if state_name or (has_state_local and not has_central):
        level = "State"
    elif has_central:
        level = "Central"
    elif has_state_local:
        level = "State"

    grievance_hits = sum(1 for t in GRIEVANCE_TRIGGERS if t in lower or t in trimmed)
    record_hits = sum(1 for t in RECORD_TRIGGERS if t in lower)
    is_action = grievance_hits > 0 and grievance_hits >= record_hits

    tags: List[str] = []
    if level == "Central":
        tags.append("Central govt")
    elif level == "State":
        tags.append(f"State govt · {state_name}" if state_name else "State govt")

    if any(k in lower for k in ("health", "hospital", "medical")):
        tags.append("Health")
    elif any(k in lower or k in trimmed for k in ("streetlight", "street light", "स्ट्रीट लाइट", "नगर निगम", "municipal")):
        tags.append("Civic infrastructure")
    elif "railway" in lower or "train" in lower:
        tags.append("Railways")
    elif any(k in lower for k in ("highway", "road", "pwd")):
        tags.append("Roads & Highways")
    elif any(k in lower for k in ("education", "ugc", "cbse")):
        tags.append("Education")
    elif any(k in lower for k in ("finance", "gst", "tax")):
        tags.append("Finance")

    if any(k in lower for k in ("spend", "expenditure", "budget")):
        tags.append("Expenditure")
    if "procurement" in lower or "tender" in lower:
        tags.append("Procurement")
    if "approval" in lower or "clearance" in lower:
        tags.append("Approvals")
    if period:
        tags.append(period)

    subject = trimmed
    if "ministry of health" in lower and ("hospital" in lower or "health" in lower):
        subject = "Ministry of Health government hospital expenditure"
    elif "medical device" in lower and "procurement" in lower:
        subject = "Medical device procurement, expenditure, and regulatory clearances"
    elif state_name == "Karnataka" and "hospital" in lower:
        subject = "Karnataka district hospital budget allocation and expenditure"
    elif "स्ट्रीट लाइट" in trimmed or "streetlight" in lower or "street light" in lower:
        subject = "Municipal streetlight maintenance, repair logs, and expenditure"
    elif len(subject) > 90:
        subject = subject[:87].rstrip() + "..."

    return {
        "subject": subject,
        "level": level,
        "stateName": state_name,
        "language": language,
        "period": period,
        "tags": list(dict.fromkeys(tags)),
        "isActionOrRepairRequest": is_action,
    }


def _has_mixed_alphanum_gibberish(text: str) -> bool:
    allowed = {"pwd", "rti", "pio", "faa", "gst", "ugc", "iit", "nit", "bpl", "mcd", "dghs", "cdsco", "cpio", "spio", "nha", "rbi", "mrs", "shri", "smt"}
    for raw in text.split():
        clean = raw.strip(",;:\"'`!?")
        if not clean:
            continue
        for part in [p for p in re.split(r"[./\\]+", clean) if p]:
            if re.match(r"^[\u0900-\u097F]+$", part) or re.match(r"^[\d\-–(),/]+$", part):
                continue
            if re.match(r"^\d+\([a-z0-9]+\)$", part, re.I):
                continue
            if re.search(r"[a-zA-Z]", part) and re.search(r"\d", part) and not re.match(r"^\d+(st|nd|rd|th)$", part, re.I):
                return True
            if re.match(r"^[a-zA-Z]{3,}$", part) and not re.search(r"[aeiouy]", part, re.I) and part.lower() not in allowed:
                return True
    return False


def evaluate_suitability(raw_question: str, intent: Dict[str, Any]) -> Dict[str, Any]:
    trimmed = raw_question.strip()
    lower = trimmed.lower()
    grievance_hits = [m for m in GRIEVANCE_TRIGGERS if m in lower or m in trimmed]
    record_hits = [m for m in RECORD_TRIGGERS if m in lower or m in trimmed]

    is_grievance = len(grievance_hits) > 0 and (
        len(record_hits) == 0 or len(grievance_hits) > len(record_hits)
    )

    if is_grievance:
        is_municipal = any(
            t in trimmed or t in lower
            for t in ("नगर निगम", "स्ट्रीट लाइट", "municipal", "streetlight", "street light", "road")
        )
        period_text = intent.get("period") or "the last three months"
        if any(t in trimmed or t in lower for t in ("स्ट्रीट लाइट", "streetlight", "street light", "नगर निगम")):
            reframe = (
                "Provide copies of the ward-wise streetlight maintenance contracts, repair logs, "
                "contractor work orders, and expenditure incurred by the Municipal Corporation (Nagar Nigam) "
                f"during {'पिछले तीन महीने (last three months)' if intent.get('language') == 'hi' else period_text}."
            )
        else:
            reframe = (
                f'Provide copies of official inspection reports, maintenance contracts, action-taken logs, '
                f'and sanctioned budget/expenditure records related to "{intent["subject"]}" for {period_text}.'
            )

        return {
            "isSuitable": False,
            "route": "grievance",
            "headline": "Looks like a grievance or repair request — not an RTI.",
            "explanation": (
                "Under the RTI Act, 2005, Public Information Officers can only supply existing official records, "
                "budgets, contracts, or logs — they cannot order repairs or resolve service complaints. "
                "Use a grievance portal to get the issue fixed, or reframe your question to ask for official maintenance records."
            ),
            "grievanceGuidance": {
                "portalName": (
                    "CPGRAMS / Municipal Grievance Portal (PGPortal)"
                    if is_municipal
                    else "CPGRAMS — Centralized Public Grievance Redress and Monitoring System"
                ),
                "portalUrl": "https://pgportal.gov.in/",
                "reframeSuggestion": reframe,
            },
        }

    has_domain_signal = (
        intent.get("level") != "Unknown"
        or bool(intent.get("tags"))
        or any(m in lower for m in PUBLIC_DOMAIN_MARKERS)
    )
    has_record_signal = len(record_hits) > 0
    is_nonsense = (
        len(trimmed) < 10
        or bool(SUITABILITY_NONSENSE_RE.search(trimmed))
        or bool(SUITABILITY_REPEAT_RE.search(trimmed))
        or _has_mixed_alphanum_gibberish(trimmed)
    )

    if is_nonsense or (not has_record_signal and not has_domain_signal):
        return {
            "isSuitable": False,
            "route": "rti",
            "headline": "This does not look like a valid RTI information request.",
            "explanation": (
                "Please describe the specific government records, budgets, approvals, orders, or data you want, "
                "along with the concerned department or time period. Random chatter, jokes, or garbled text cannot "
                "be routed to a Public Information Officer."
            ),
        }

    return {
        "isSuitable": True,
        "route": "rti",
        "headline": "Yes — this can be answered through RTI.",
        "explanation": (
            "Your question seeks identifiable public records, expenditure figures, approvals, or official data "
            "held by a Public Authority under Section 2(f) and Section 6 of the RTI Act, 2005."
        ),
    }


def _confidence_label(score: int) -> str:
    if score >= 85:
        return "HIGH CONFIDENCE"
    if score >= 70:
        return "MODERATE CONFIDENCE"
    return "LOW CONFIDENCE"


def _is_calibrated_union_health(raw_question: str, authority_id: str, intent: Dict[str, Any]) -> bool:
    if authority_id != "mohfw" or intent.get("level") != "Central":
        return False
    lower = raw_question.lower()
    has_ministry = "ministry of health" in lower
    has_hospital = "hospital" in lower
    has_spend = any(w in lower for w in ("spend", "expenditure", "budget"))
    has_competing = any(
        w in lower for w in ("procurement", "medical device", "regulatory clearance", "cdsco")
    )
    return has_ministry and has_hospital and has_spend and not has_competing


def match_authorities(raw_question: str, intent: Dict[str, Any]) -> Dict[str, Any]:
    haystack = f"{raw_question} {intent['subject']}".lower()
    raw_haystack = f"{raw_question} {intent['subject']}"

    scored: List[Dict[str, Any]] = []
    for auth in AUTHORITIES:
        level_matched = intent.get("level") != "Unknown" and auth["level"] == intent.get("level")
        state_matched = bool(
            intent.get("stateName")
            and auth.get("stateName")
            and intent["stateName"].lower() == auth["stateName"].lower()
        )
        matched_keywords = [
            kw for kw in auth["keywords"] if kw.lower() in haystack or kw in raw_haystack
        ]

        raw_score = 0
        if level_matched:
            raw_score += 40
        if state_matched:
            raw_score += 25
        raw_score += len(matched_keywords) * 15

        score = (
            92
            if _is_calibrated_union_health(raw_question, auth["id"], intent)
            else max(55, min(96, raw_score))
        )
        scored.append(
            {
                "record": auth,
                "score": score,
                "matched_keywords": matched_keywords,
                "level_matched": level_matched,
                "state_matched": state_matched,
            }
        )

    def sort_key(item: Dict[str, Any]) -> tuple:
        tie_pref = 1 if item["record"]["id"] == "dghs" else 0
        return (item["score"], len(item["matched_keywords"]), tie_pref)

    scored.sort(key=sort_key, reverse=True)

    def to_candidate(item: Dict[str, Any]) -> Dict[str, Any]:
        rec = item["record"]
        parts: List[str] = []
        if item["level_matched"]:
            parts.append(f"{rec['level']} jurisdiction match")
        if item["state_matched"] and rec.get("stateName"):
            parts.append(f"{rec['stateName']} state authority match")
        if item["matched_keywords"]:
            parts.append(f"Matched keywords: {', '.join(item['matched_keywords'])}")
        else:
            parts.append("General subject-matter fallback")

        return {
            "id": rec["id"],
            "name": rec["name"],
            "level": rec["level"],
            "stateName": rec.get("stateName"),
            "pioTitle": rec["pioTitle"],
            "pioAddress": rec["pioAddress"],
            "faaTitle": rec["faaTitle"],
            "description": rec["description"],
            "score": item["score"],
            "confidenceLabel": _confidence_label(item["score"]),
            "rationale": " · ".join(parts),
        }

    top = scored[0]
    recommended = to_candidate(top)

    alt_scored = [
        item
        for item in scored[1:]
        if len(item["matched_keywords"]) > 0
        and (top["score"] - item["score"] <= 25 or item["score"] >= 70)
    ][:3]
    alternatives = [to_candidate(item) for item in alt_scored]

    clarifying = None
    if alternatives and top["score"] - alternatives[0]["score"] <= 12:
        top1 = recommended
        top2 = alternatives[0]

        def focus_label(cand: Dict[str, Any]) -> str:
            if cand["id"] == "dghs":
                return f"Hospital equipment procurement, tenders & central supplies ({cand['name']})"
            if cand["id"] == "cdsco":
                return f"Medical device approvals, licensing & regulatory clearances ({cand['name']})"
            if cand["id"] == "mohfw":
                return f"Overall ministry budget, policy & hospital allocations ({cand['name']})"
            return f"{cand['name']} — {cand['description']}"

        clarifying = {
            "prompt": (
                "Your request spans records held across closely related authorities. "
                "Which primary record set do you want to target first?"
            ),
            "options": [
                {"label": focus_label(top1), "authorityId": top1["id"]},
                {"label": focus_label(top2), "authorityId": top2["id"]},
            ],
        }

    why_this = (
        f"{recommended['name']} matched {len(top['matched_keywords'])} domain indicator(s) "
        f"({', '.join(top['matched_keywords'])}) under {recommended['level']} jurisdiction."
        if top["matched_keywords"]
        else f"{recommended['name']} is suggested based on {recommended['level']} jurisdiction alignment."
    )

    return {
        "recommended": recommended,
        "alternatives": alternatives,
        "clarifyingQuestion": clarifying,
        "whyThisAuthority": why_this,
    }


def generate_section6_draft(
    raw_question: str,
    intent: Dict[str, Any],
    authority_id: Optional[str],
    applicant_name: str = "Demo Applicant",
    effective_date: Optional[str] = None,
    variant: int = 0,
) -> Dict[str, str]:
    auth = get_authority_by_id(authority_id)
    authority_name = auth["name"] if auth else "The Concerned Public Authority"
    officer_title = (
        "The State Public Information Officer,"
        if auth and auth["level"] == "State"
        else "The Central Public Information Officer,"
    )
    address = auth["pioAddress"] if auth else "Jurisdictional Secretariat Office"
    period = intent.get("period") or "the relevant financial year / period"
    scope = intent.get("subject") or raw_question.strip()
    date_label = effective_date or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    variant_index = variant % 3

    header = f"""To,
{officer_title}
{authority_name},
{address}.

Subject: RTI Application under the Right to Information Act, 2005"""

    footer = f"""I am a citizen of India and am enclosing/paying the statutory application fee of Rs. 10/- under the RTI Act, 2005 (or claiming exemption under Section 7(5) as a BPL applicant).

Please provide the information within the statutory period of 30 days under Section 7(1) of the Act.

Applicant: {applicant_name}
Date: {date_label}"""

    if variant_index == 1:
        body = f"""I, the undersigned citizen of India, seek the following official records and certified copies under Section 6(1) and Section 2(j) of the Right to Information Act, 2005:

1. Certified copies of sanction orders, file notings, and budget approvals held by {authority_name} for {scope} covering {period}.
2. Details of tenders, work orders, vendor/institution allocations, and regulatory clearances approved during {period}.
3. Itemized statement of funds released, actual expenditure recorded, and unspent balances for the said period.
4. Copies of compliance reports, audit observations, or inspection records relating to {scope} for {period}."""
        style_note = "File-noting, sanction order, and certified copy format"
    elif variant_index == 2:
        body = f"""Under Section 6 of the Right to Information Act, 2005, kindly furnish point-wise information and record extracts regarding {scope} for {period}:

1. Total sanctioned outlay and year-wise / unit-wise expenditure statement maintained by {authority_name} for {period}.
2. List of approved institutions, schemes, or procurement items along with corresponding approval dates and reference numbers.
3. Summary of utilization certificates, performance audits, and quality or regulatory clearance certificates on record.
4. Name and designation of the First Appellate Authority under Section 19(1) in case an appeal is required."""
        style_note = "Point-wise summary and record extract format"
    else:
        body = f"""I, the undersigned, hereby request the following information under Section 6 of the Right to Information Act, 2005:

1. The total budget sanctioned and actual expenditure incurred by {authority_name} for {scope} during {period}.
2. The category-wise breakup of such expenditure including: (a) infrastructure and construction, (b) equipment and supplies, (c) salaries and personnel, (d) operational consumables.
3. The list of institutions/units covered along with unit-wise allocations, approvals/clearances, and disbursement dates.
4. Copies of utilization certificates, inspection approvals, or audit reports pertaining to {period}."""
        style_note = "Itemized budget and expenditure breakup format"

    draft_text = f"""{header}

{body}

{footer}"""

    pio_short = "SPIO" if auth and auth["level"] == "State" else "CPIO"
    summary = (
        f"Formal Section 6 RTI application ({style_note}) addressed to the {pio_short} at {authority_name} "
        f"for {period}."
    )
    return {"draftText": draft_text, "draftSummary": summary}


def generate_next_section6_draft(
    raw_question: str,
    intent: Dict[str, Any],
    authority_id: Optional[str],
    current_draft_text: str,
    applicant_name: str = "Demo Applicant",
    effective_date: Optional[str] = None,
) -> Dict[str, str]:
    for offset in (1, 2, 3):
        candidate = generate_section6_draft(
            raw_question=raw_question,
            intent=intent,
            authority_id=authority_id,
            applicant_name=applicant_name,
            effective_date=effective_date,
            variant=offset,
        )
        if candidate["draftText"] != current_draft_text:
            return candidate
    return generate_section6_draft(
        raw_question=raw_question,
        intent=intent,
        authority_id=authority_id,
        applicant_name=applicant_name,
        effective_date=effective_date,
        variant=1,
    )


REQUEST_VERB_TERMS = [
    "request",
    "provide",
    "furnish",
    "supply",
    "seek",
    "seeking",
    "share",
    "disclose",
    "inspect",
    "inspection",
]

RECORD_SEEKING_TERMS = [
    "information",
    "records",
    "record",
    "budget",
    "expenditure",
    "copy",
    "copies",
    "list",
    "details",
    "approvals",
    "clearances",
    "documents",
    "document",
    "report",
    "reports",
    "audit",
    "logs",
    "contract",
    "contracts",
    "tender",
    "tenders",
    "statement",
    "sanction",
    "outlay",
    "notings",
]

BARE_DEMAND_RE = re.compile(
    r"\b(why did you|why are you|please fix|fix this|fix the|fix immediately|repair immediately|"
    r"solve my problem|solve this problem|complaint against|take action against|refund my|pay compensation)\b",
    re.IGNORECASE,
)
GIBBERISH_RE = re.compile(
    r"\b(asdf\w*|qwerty\w*|zxcvbn\w*|lorem\s+ipsum|blah+|foobar|test123|random\s+(text|info|information|words|stuff)|gibberish)\b",
    re.IGNORECASE,
)
REPEATED_SPAM_RE = re.compile(r"([^-\s=])\1{8,}")
ALLOWED_DOTTED_RE = re.compile(
    r"^(rs\.|dr\.|mr\.|ms\.|mrs\.|shri\.|smt\.|no\.|sec\.|e\.g\.|i\.e\.|etc\.|vs\.|rtionline\.gov\.in|pgportal\.gov\.in|\d+\.\d+)$",
    re.IGNORECASE,
)
ALLOWED_ALPHANUM_RE = re.compile(
    r"^(\d+(st|nd|rd|th)|covid-?19|rti/\d{4}/\d+|[A-Z]{2,6}-\d{1,5}|[A-Z]\.[A-Z]\.\d+)$",
    re.IGNORECASE,
)
KNOWN_ZERO_VOWEL_ACRONYMS = {
    "pwd", "ltd", "pvt", "gst", "rbi", "ugc", "iit", "nit", "bpl", "rti", "pio",
    "faa", "mcd", "ndmc", "dghs", "cdsco", "cpio", "spio", "txt", "pdf", "jpg",
    "png", "rs", "st", "nd", "rd", "th", "mr", "ms", "dr", "smt", "shri",
}
ALLOWED_CONSONANT_CLUSTER_WORDS = {
    "infrastructure", "construction", "constructions", "district", "districts",
    "contract", "contracts", "contractor", "contractors", "extract", "extracts",
    "abstract", "instruct", "instructions", "strength", "strengths", "length",
    "lengths", "month", "months", "right", "rights", "light", "lights",
    "streetlight", "streetlights", "through", "brought", "thought", "although",
    "dispatch", "dispatched", "withheld", "withdraw", "background", "english",
    "shastri", "transport", "expenditure", "hundred", "electronics", "central",
    "bengaluru", "maharashtra", "swachh", "panchayat",
}
UNLIKELY_BIGRAMS_RE = re.compile(
    r"(qx|qz|jq|zx|xj|vq|wq|kx|zq|vx|bx|cx|dx|fx|gx|hx|jx|mx|px|sx|wx|^hv|^zv|^qv|^xw|^qk)",
    re.IGNORECASE,
)

BOILERPLATE_PREFIXES = (
    "to,",
    "the central public information officer",
    "the state public information officer",
    "subject:",
    "i, the undersigned",
    "under section 6",
    "i am a citizen of india",
    "please provide the information",
    "applicant:",
    "date:",
)

POINT_RECORD_TERMS = tuple(
    RECORD_SEEKING_TERMS
    + [
        "allocation",
        "allocations",
        "disbursement",
        "breakup",
        "institution",
        "institutions",
        "unit",
        "units",
        "equipment",
        "supplies",
        "salaries",
        "certificate",
        "certificates",
        "inspection",
        "maintenance",
        "scheme",
        "schemes",
        "order",
        "orders",
        "work order",
        "vendor",
        "balance",
        "balances",
        "authority",
        "appellant",
        "section 19",
        "date",
        "dates",
        "data",
        "status",
        "accounts",
    ]
)


def _extract_domain_terms(intent: Dict[str, Any], authority_name: str = "") -> List[str]:
    combined = f"{intent.get('subject', '')} {' '.join(intent.get('tags', []))} {authority_name}".lower()
    words = re.findall(r"[a-z0-9\u0900-\u097F]{4,}", combined)
    stop = {
        "with",
        "from",
        "that",
        "this",
        "have",
        "during",
        "central",
        "state",
        "govt",
        "government",
        "department",
        "ministry",
        "family",
        "welfare",
        "public",
    }
    return list(dict.fromkeys(w for w in words if w not in stop))


def _find_gibberish_token(trimmed: str) -> Optional[str]:
    for raw_token in trimmed.split():
        clean = raw_token.strip(",;:\"'`!?")
        if not clean:
            continue
        if (
            "." in clean
            and not ALLOWED_DOTTED_RE.match(clean)
            and not re.match(r"^\d+\.$", clean)
            and not clean.endswith(".")
        ):
            dot_parts = [p for p in clean.split(".") if p]
            if len(dot_parts) >= 2 and not re.match(r"^(gov|nic|org|com|in|edu)$", dot_parts[-1], re.I):
                return clean

        for sub in [p for p in re.split(r"[./\\]+", clean) if p]:
            if re.match(r"^[\u0900-\u097F]+$", sub) or re.match(r"^[\d\-–(),/]+$", sub):
                continue
            if re.match(r"^\d+\([a-z0-9]+\)$", sub, re.I):
                continue
            stripped = re.sub(r"^\((.+)\)$", r"\1", sub)
            stripped = re.sub(r"^\[(.+)\]$", r"\1", stripped)
            if not stripped:
                continue

            has_letter = bool(re.search(r"[a-zA-Z]", stripped))
            has_digit = bool(re.search(r"\d", stripped))
            if has_letter and has_digit:
                if not ALLOWED_ALPHANUM_RE.match(stripped) and not re.match(r"^\d+\([a-z0-9]+\)$", stripped, re.I):
                    return stripped
                continue

            if re.match(r"^[a-zA-Z]+$", stripped):
                lower = stripped.lower()
                if len(lower) >= 3 and not re.search(r"[aeiouy]", lower) and lower not in KNOWN_ZERO_VOWEL_ACRONYMS:
                    return stripped
                if re.search(r"q(?!u)", lower) and stripped != stripped.upper():
                    return stripped
                if (
                    re.search(r"[bcdfghjklmnpqrstvwxz]{4,}", lower)
                    and lower not in ALLOWED_CONSONANT_CLUSTER_WORDS
                    and stripped != stripped.upper()
                ):
                    return stripped
                if len(lower) >= 4 and UNLIKELY_BIGRAMS_RE.search(lower) and stripped != stripped.upper():
                    return stripped
    return None


def _find_content_integrity_issue(
    trimmed: str, intent: Dict[str, Any], authority_name: str = ""
) -> Optional[str]:
    if REPEATED_SPAM_RE.search(trimmed):
        return "Draft contains repeated-character spam. Remove non-meaningful characters."
    if GIBBERISH_RE.search(trimmed):
        return "Draft contains placeholder or gibberish text. Replace it with clear official record details."
    bad_token = _find_gibberish_token(trimmed)
    if bad_token:
        return f'Unrecognized or garbled text detected ("{bad_token}"). Remove random characters and keep wording clear.'

    lines = [line.strip() for line in trimmed.splitlines() if line.strip()]
    date_idx = next((i for i, l in enumerate(lines) if re.match(r"^date\s*:", l, re.I)), -1)
    if date_idx != -1 and date_idx < len(lines) - 1:
        return "Remove stray text added after the Date closing line."

    for line in lines:
        if re.match(r"^\d+[.)]\s*", line):
            body = re.sub(r"^\d+[.)]\s*", "", line).strip()
            lower_body = body.lower()
            if len(body) < 15:
                return f'Point "{line}" is too short or vague. Specify the exact record or period requested.'
            if not any(term in lower_body for term in POINT_RECORD_TERMS):
                return f'Point "{line[:48]}..." does not clearly specify an official record, copy, statement, or data item.'

    domain_terms = _extract_domain_terms(intent, authority_name)
    if domain_terms and not any(t in trimmed.lower() for t in domain_terms):
        return "Draft text does not reference your subject or Public Authority. Keep the request focused on the target records."

    subject_idx = next((i for i, l in enumerate(lines) if re.match(r"^subject\s*:", l, re.I)), -1)
    address_lower = authority_name.lower()

    for i, line in enumerate(lines):
        lower_line = line.lower()
        if re.match(r"^\d+[.)]\s*", line):
            continue
        if any(lower_line.startswith(prefix) for prefix in BOILERPLATE_PREFIXES):
            continue
        if subject_idx != -1 and i < subject_idx:
            continue
        if address_lower and address_lower in lower_line:
            continue

        has_record_or_domain = any(t in lower_line for t in POINT_RECORD_TERMS) and any(
            v in lower_line for v in REQUEST_VERB_TERMS
        )
        is_domain_line = (
            len(line) >= 20
            and any(t in lower_line for t in POINT_RECORD_TERMS)
            and any(d in lower_line for d in domain_terms)
        )
        if not has_record_or_domain and not is_domain_line:
            return f'Unrelated or non-record text detected ("{line[:45]}"). Keep every line focused on specific records under Section 6.'

    return None


def run_quality_checks(
    selected_authority_id: Optional[str],
    intent: Dict[str, Any],
    draft_text: str,
) -> List[Dict[str, Any]]:
    trimmed = draft_text.strip()
    lower = trimmed.lower()

    auth = get_authority_by_id(selected_authority_id)
    authority_exists = bool(selected_authority_id and auth)
    jurisdiction_ok = intent.get("level") in ("Central", "State")

    has_request_verb = any(v in lower for v in REQUEST_VERB_TERMS)
    has_record_term = any(t in lower for t in RECORD_SEEKING_TERMS)
    has_bare_demand = bool(BARE_DEMAND_RE.search(trimmed))
    clearly_asks_info = has_request_verb and has_record_term and not has_bare_demand

    has_period = bool(intent.get("period")) or bool(re.search(r"\b20\d{2}(\s*[-–]\s*\d{2,4})?\b", trimmed))
    has_numbered = bool(re.search(r"(^|\n)\s*1\.", trimmed) and re.search(r"(^|\n)\s*2\.", trimmed))
    integrity_issue = (
        _find_content_integrity_issue(trimmed, intent, auth["name"] if auth else "")
        if len(trimmed) >= 120
        else None
    )
    specific_enough = len(trimmed) >= 120 and (has_period or has_numbered) and integrity_issue is None

    within_limit = len(trimmed) > 0 and len(draft_text) <= 3000

    return [
        {
            "id": "authority",
            "title": "Authority identified",
            "description": "Targets a specific Central or State Public Authority in the registry.",
            "passed": authority_exists,
            "fixHint": None if authority_exists else "Select a matching Public Authority before proceeding to filing.",
        },
        {
            "id": "jurisdiction",
            "title": "Jurisdiction determined",
            "description": "Confirms whether the records belong to Central or State Government.",
            "passed": jurisdiction_ok,
            "fixHint": None if jurisdiction_ok else "Clarify whether the department falls under Central or State jurisdiction.",
        },
        {
            "id": "information",
            "title": "Clearly asks for information",
            "description": "Requests identifiable records rather than opinions or immediate physical repairs.",
            "passed": clearly_asks_info,
            "fixHint": None if clearly_asks_info else "Use formal request wording for specific records, budgets, copies, or approvals without repair demands or complaints.",
        },
        {
            "id": "specificity",
            "title": "Specific enough to act on",
            "description": "Includes clear scope (>= 120 characters), coherent points, and timeframe.",
            "passed": specific_enough,
            "fixHint": None if specific_enough else (integrity_issue or "Include a specific year/period or numbered record points (at least 120 characters)."),
        },
        {
            "id": "char_limit",
            "title": "Within the 3,000-character limit",
            "description": "Matches the rtionline.gov.in application text box limit of 3,000 characters.",
            "passed": within_limit,
            "fixHint": None if within_limit else f"Shorten the draft to 3,000 characters or move extra detail to annexures (currently {len(draft_text)} characters).",
        },
    ]


def generate_first_appeal_draft(
    authority_id: Optional[str],
    registration_number: Optional[str],
    subject: str,
    filed_at: str,
    due_date: str,
    applicant_name: str,
    effective_date_label: str,
) -> str:
    auth = get_authority_by_id(authority_id)
    faa_title = auth["faaTitle"] if auth else "The First Appellate Authority, Concerned Public Authority"
    authority_name = auth["name"] if auth else "Concerned Public Authority"
    pio_address = auth["pioAddress"] if auth else "Jurisdictional Secretariat Office"
    reg_no = registration_number or "RTI/DEMO"

    return f"""To,
{faa_title},
{authority_name},
{pio_address}.

Subject: First Appeal under Section 19(1) of the Right to Information Act, 2005
Reference: Original RTI Registration No. {reg_no} (Filed on {filed_at})

Sir / Madam,

1. Details of Original RTI Application:
   - Registration Number: {reg_no}
   - Public Authority: {authority_name}
   - Date of Filing: {filed_at}
   - Statutory 30-Day Expiry Date under Section 7(1): {due_date}

2. Grounds of Appeal:
   Deemed refusal under Section 7(2) — no response received within 30 days of filing the original RTI application regarding "{subject}".

3. Relief / Prayer Sought:
   In view of the expiry of the statutory 30-day period under Section 7(1) of the RTI Act, 2005, I respectfully pray that the Hon'ble First Appellate Authority direct the concerned PIO to furnish the requested information immediately and free of charge under Section 7(6) of the Act without demanding any additional fees.

4. Declaration:
   I hereby state that the information sought does not fall within the exemptions under Sections 8 or 9 of the RTI Act, 2005, to the best of my knowledge.

Appellant: {applicant_name}
Date: {effective_date_label}"""
