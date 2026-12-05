from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

# Keep in sync with frontend/src/data/authorities.ts.
# Keywords match on whole words (with simple plurals); place names belong in STATE_PATTERNS.
AUTHORITIES: List[Dict[str, Any]] = [
    {
        "id": "mohfw",
        "name": "Ministry of Health and Family Welfare",
        "level": "Central",
        "stateName": None,
        "ministry": "Ministry of Health and Family Welfare, Government of India",
        "department": "Department of Health and Family Welfare",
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
        "ministry": "Ministry of Health and Family Welfare, Government of India",
        "department": "Office of the Drugs Controller General (India), CDSCO",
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
        "ministry": "Ministry of Health and Family Welfare, Government of India",
        "department": "Directorate General of Health Services",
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
        "ministry": "Government of Karnataka",
        "department": "Department of Health and Family Welfare Services",
        "pioTitle": "State Public Information Officer (SPIO)",
        "pioAddress": "Arogya Soudha, 1st Cross, Magadi Road, Bengaluru - 560023",
        "faaTitle": "First Appellate Authority & Commissioner, Department of Health and Family Welfare, Karnataka",
        "description": "State authority overseeing Karnataka district and taluk hospitals, state health budgets, and public health facilities.",
        "keywords": [
            "district hospital",
            "taluk hospital",
            "state health",
            "health and family welfare",
            "primary health centre",
            "ಆಸ್ಪತ್ರೆ",
        ],
    },
    {
        "id": "municipal",
        "name": "Municipal Corporation / Urban Local Body (Nagar Nigam)",
        "level": "State",
        "stateName": None,
        "ministry": "State Urban Development Department",
        "department": "Municipal Corporation / Urban Local Body — Ward Engineering & Electrical Division",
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
            "ward",
            "drainage",
            "sanitation",
            "bbmp",
            "ಬೀದಿ ದೀಪ",
            "ಪಾಲಿಕೆ",
            "ರಸ್ತೆ",
            "ಕಸ",
        ],
    },
    {
        "id": "railways",
        "name": "Ministry of Railways",
        "level": "Central",
        "stateName": None,
        "ministry": "Ministry of Railways, Government of India",
        "department": "Railway Board / Zonal Railway",
        "pioTitle": "Central Public Information Officer (CPIO), Railway Board",
        "pioAddress": "Rail Bhawan, Raisina Road, New Delhi - 110001",
        "faaTitle": "First Appellate Authority & Executive Director, Railway Board",
        "description": "Central ministry governing Indian Railways operations, railway stations, safety audits, ticketing/IRCTC, and rail projects.",
        "keywords": ["railway", "train", "railway station", "irctc", "rail budget", "locomotive"],
    },
    {
        "id": "morth",
        "name": "Ministry of Road Transport and Highways (MoRTH / NHAI)",
        "level": "Central",
        "stateName": None,
        "ministry": "Ministry of Road Transport and Highways, Government of India",
        "department": "National Highways Authority of India (NHAI)",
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
        "ministry": "Ministry of Education, Government of India",
        "department": "Department of Higher Education / Department of School Education & Literacy",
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
        "ministry": "Ministry of Finance, Government of India",
        "department": "Department of Expenditure / Department of Revenue",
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
        "ministry": "State Government",
        "department": "Public Works Department",
        "pioTitle": "State Public Information Officer (SPIO), Public Works Department",
        "pioAddress": "State PWD Secretariat / Chief Engineer Office (Jurisdictional State)",
        "faaTitle": "First Appellate Authority & Chief Engineer, State Public Works Department",
        "description": "State department handling state highways, district roads, government buildings, bridges, and state civil works tenders.",
        "keywords": ["pwd", "state highway", "bridge", "public works", "road contract"],
    },
    {
        "id": "state-food",
        "name": "State Department of Food, Civil Supplies and Consumer Affairs",
        "level": "State",
        "stateName": None,
        "ministry": "State Government",
        "department": "Department of Food, Civil Supplies and Consumer Affairs",
        "pioTitle": "State Public Information Officer (SPIO), Food & Civil Supplies",
        "pioAddress": "Office of the Commissioner, Food & Civil Supplies (Jurisdictional State)",
        "faaTitle": "First Appellate Authority & Joint Commissioner, Food & Civil Supplies",
        "description": "State department issuing ration cards and running the Public Distribution System (PDS) and fair price shops.",
        "keywords": [
            "ration",
            "ration card",
            "pds",
            "public distribution",
            "fair price shop",
            "food grain",
            "civil supplies",
            "राशन",
            "ಪಡಿತರ",
        ],
    },
    {
        "id": "state-police",
        "name": "State Home Department (Police)",
        "level": "State",
        "stateName": None,
        "ministry": "State Government",
        "department": "Home Department — Office of the Superintendent / Commissioner of Police",
        "pioTitle": "State Public Information Officer (SPIO), District Police Office",
        "pioAddress": "Office of the Superintendent of Police / Commissioner of Police (Jurisdictional District)",
        "faaTitle": "First Appellate Authority & Deputy Inspector General of Police",
        "description": "State police administration: FIR records, police station registers, investigation status, and police expenditure.",
        "keywords": ["police", "police station", "fir", "investigation", "chargesheet", "पुलिस", "ಪೊಲೀಸ್"],
    },
    {
        "id": "state-electricity",
        "name": "State Electricity Distribution Company (DISCOM)",
        "level": "State",
        "stateName": None,
        "ministry": "State Energy Department",
        "department": "Electricity Supply Company (DISCOM) — Divisional Office",
        "pioTitle": "State Public Information Officer (SPIO), DISCOM Divisional Office",
        "pioAddress": "Executive Engineer, O&M Division (Jurisdictional DISCOM)",
        "faaTitle": "First Appellate Authority & Superintending Engineer, DISCOM",
        "description": "State power distribution company handling electricity connections, billing, transformers, and outage records.",
        "keywords": [
            "electricity",
            "power cut",
            "power supply",
            "transformer",
            "electricity bill",
            "discom",
            "bescom",
            "बिजली",
            "ವಿದ್ಯುತ್",
        ],
    },
    {
        "id": "state-revenue",
        "name": "State Revenue Department (Land Records)",
        "level": "State",
        "stateName": None,
        "ministry": "State Government",
        "department": "Revenue Department — Tahsildar / Survey Settlement & Land Records",
        "pioTitle": "State Public Information Officer (SPIO), Taluk Office",
        "pioAddress": "Office of the Tahsildar (Jurisdictional Taluk)",
        "faaTitle": "First Appellate Authority & Assistant Commissioner, Revenue Sub-Division",
        "description": "State revenue administration for land records, mutation, survey numbers, khata, and land acquisition.",
        "keywords": [
            "land record",
            "mutation",
            "survey number",
            "khata",
            "patta",
            "tahsildar",
            "land acquisition",
            "encroachment",
            "ಪಹಣಿ",
            "ಭೂ ದಾಖಲೆ",
            "खसरा",
        ],
    },
    {
        "id": "epfo",
        "name": "Employees' Provident Fund Organisation (EPFO)",
        "level": "Central",
        "stateName": None,
        "ministry": "Ministry of Labour and Employment, Government of India",
        "department": "Employees' Provident Fund Organisation — Regional Office",
        "pioTitle": "Central Public Information Officer (CPIO), EPFO Regional Office",
        "pioAddress": "Bhavishya Nidhi Bhawan, 14 Bhikaiji Cama Place, New Delhi - 110066",
        "faaTitle": "First Appellate Authority & Regional Provident Fund Commissioner-I",
        "description": "Central body administering provident fund (EPF), employee pension (EPS), UAN accounts, and claim settlements.",
        "keywords": ["provident fund", "epf", "epfo", "pf", "uan", "eps pension", "pf claim"],
    },
]

# ---------------------------------------------------------------------------
# Term matching (keep in sync with frontend/src/engine/textMatch.ts)
# ---------------------------------------------------------------------------

NOUN_SUFFIXES = r"(?:s|es)?"
WORD_FORM_SUFFIXES = r"(?:s|es|ed|d|ing)?"
_ASCII_ONLY_RE = re.compile(r"^[\x20-\x7E]+$")
_TERM_PATTERN_CACHE: Dict[str, "re.Pattern[str]"] = {}


def contains_term(lower_text: str, term: str, suffixes: str = NOUN_SUFFIXES) -> bool:
    """Latin terms match on word boundaries; Devanagari / Kannada terms match as substrings."""
    lower_term = term.lower()
    if not _ASCII_ONLY_RE.match(lower_term):
        return lower_term in lower_text
    key = f"{suffixes}::{lower_term}"
    pattern = _TERM_PATTERN_CACHE.get(key)
    if pattern is None:
        pattern = re.compile(rf"(?:^|[^a-z0-9]){re.escape(lower_term)}{suffixes}(?![a-z0-9])")
        _TERM_PATTERN_CACHE[key] = pattern
    return bool(pattern.search(lower_text))


def matched_terms(lower_text: str, terms: List[str], suffixes: str = NOUN_SUFFIXES) -> List[str]:
    return [t for t in terms if contains_term(lower_text, t, suffixes)]


# ---------------------------------------------------------------------------
# Signal vocabularies (keep in sync with frontend/src/engine/signals.ts)
# ---------------------------------------------------------------------------

DEVANAGARI_RE = re.compile(r"[ऀ-ॿ]")
KANNADA_RE = re.compile(r"[ಀ-೿]")
LATIN_RE = re.compile(r"[A-Za-z]")
FY_RE = re.compile(r"\b(20\d{2}\s*[-–]\s*\d{2,4})\b")
YEAR_RE = re.compile(r"\b(202[0-9])\b")

STATE_PATTERNS = [
    (
        "Karnataka",
        ["karnataka", "bengaluru", "bangalore", "mysuru", "mysore", "bbmp", "bescom", "ಕರ್ನಾಟಕ", "ಬೆಂಗಳೂರು", "ಮೈಸೂರು"],
    ),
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
    "ration",
    "police",
    "electricity",
    "land record",
    "tahsildar",
    "राशन",
    "पुलिस",
    "बिजली",
    "ಪಾಲಿಕೆ",
    "ಬೀದಿ ದೀಪ",
    "ಪಂಚಾಯಿತಿ",
    "ವಾರ್ಡ್",
    "ಪಡಿತರ",
    "ಪೊಲೀಸ್",
    "ವಿದ್ಯುತ್",
    "ಪಹಣಿ",
    "ತಹಶೀಲ್ದಾರ್",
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
    "epfo",
    "epf",
    "pf claim",
    "provident fund",
    "ಕೇಂದ್ರ ಸರ್ಕಾರ",
    "केंद्र सरकार",
]

GRIEVANCE_MARKERS = [
    "broken",
    "not working",
    "not functioning",
    "fix",
    "repair",
    "solve this problem",
    "complaint",
    "how can i get",
    "damaged",
    "leaking",
    "take action",
    "action against",
    "resolve",
    "get it done",
    "खराब",
    "ठीक नहीं",
    "शिकायत",
    "समाधान",
    "करवा सकता",
    "टूटी",
    "मरम्मत",
    "ಕೆಟ್ಟು",
    "ಹಾಳಾಗ",
    "ದುರಸ್ತಿ",
    "ದೂರು",
    "ಸರಿಪಡಿಸ",
    "ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ",
    "ಬಗೆಹರಿಸ",
]

RECORD_PHRASES_WITH_GRIEVANCE_WORDS = [
    "repair log",
    "repair record",
    "repair expenditure",
    "repair work order",
    "complaint register",
    "complaint record",
    "action taken report",
    "action-taken report",
]

RTI_RECORD_MARKERS = [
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
    "file noting",
    "work order",
    "जानकारी",
    "विवरण",
    "रिकॉर्ड",
    "बजट",
    "खर्च",
    "सूची",
    "ಮಾಹಿತಿ",
    "ಬಜೆಟ್",
    "ವೆಚ್ಚ",
    "ದಾಖಲೆ",
    "ವಿವರ",
    "ಪಟ್ಟಿ",
    "ಅನುದಾನ",
    "ಎಷ್ಟು",
    "ಪ್ರತಿಗಳ",
    "ಒದಗಿಸಿ",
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
    "सरकार",
    "विभाग",
    "ಸರ್ಕಾರ",
    "ಇಲಾಖೆ",
    "ಪಾಲಿಕೆ",
]

# First matching rule wins, so order from most to least specific.
TOPIC_RULES = [
    ("Health", ["health", "hospital", "medical", "ಆಸ್ಪತ್ರೆ", "अस्पताल"]),
    (
        "Civic infrastructure",
        ["streetlight", "street light", "स्ट्रीट लाइट", "नगर निगम", "municipal", "ward", "bbmp", "ಬೀದಿ ದೀಪ", "ಪಾಲಿಕೆ"],
    ),
    ("Public distribution", ["ration", "pds", "fair price shop", "राशन", "ಪಡಿತರ"]),
    ("Police", ["police", "fir", "पुलिस", "ಪೊಲೀಸ್"]),
    ("Electricity", ["electricity", "power cut", "transformer", "बिजली", "ವಿದ್ಯುತ್"]),
    ("Land records", ["land record", "khata", "mutation", "survey number", "ಪಹಣಿ", "खसरा"]),
    ("Provident fund", ["provident fund", "epf", "epfo", "uan"]),
    ("Railways", ["railway", "train"]),
    ("Roads & Highways", ["highway", "road", "pwd", "ರಸ್ತೆ"]),
    ("Education", ["education", "ugc", "cbse", "school", "ಶಾಲೆ"]),
    ("Finance", ["finance", "gst", "tax"]),
]

SUITABILITY_NONSENSE_RE = re.compile(
    r"\b(hahaha+|hehe+|lol+|lmao|rofl|fool|idiot|stupid|asdf\w*|qwerty\w*|zxcvbn\w*|blah+|lorem\s+ipsum|test123|gibberish)\b",
    re.IGNORECASE,
)
SUITABILITY_REPEAT_RE = re.compile(r"([^-\s=])\1{6,}")
GRIEVANCE_PORTAL_URL = "https://pgportal.gov.in/"


def get_authority_by_id(authority_id: Optional[str]) -> Optional[Dict[str, Any]]:
    if not authority_id:
        return None
    for auth in AUTHORITIES:
        if auth["id"] == authority_id:
            return auth
    return None


def detect_language(text: str) -> str:
    has_devanagari = bool(DEVANAGARI_RE.search(text))
    has_kannada = bool(KANNADA_RE.search(text))
    has_latin = bool(LATIN_RE.search(text))
    if sum((has_devanagari, has_kannada, has_latin)) > 1:
        return "mixed"
    if has_kannada:
        return "kn"
    if has_devanagari:
        return "hi"
    return "en"


def script_language(text: str) -> str:
    """Language of the text by script ('en' | 'hi' | 'kn'); Latin text is treated as English."""
    detected = detect_language(text)
    if detected == "kn" or (detected == "mixed" and KANNADA_RE.search(text)):
        return "kn"
    if detected in ("hi", "mixed"):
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
    if "ಕಳೆದ ಮೂರು ತಿಂಗಳ" in text:
        return "ಕಳೆದ ಮೂರು ತಿಂಗಳು"
    if "past year" in lower or "last year" in lower:
        return "past year"
    return None


def detect_state_name(lower: str) -> Optional[str]:
    for state, patterns in STATE_PATTERNS:
        if any(contains_term(lower, p) for p in patterns):
            if state == "Delhi" and ("central government" in lower or "ministry" in lower):
                continue
            return state
    return None


def count_signals(lower: str) -> Dict[str, List[str]]:
    """Grievance markers are counted after masking record phrases such as 'repair logs'."""
    masked = lower
    for phrase in RECORD_PHRASES_WITH_GRIEVANCE_WORDS:
        if contains_term(masked, phrase):
            masked = masked.replace(phrase, " ")
    return {
        "grievance": matched_terms(masked, GRIEVANCE_MARKERS, WORD_FORM_SUFFIXES),
        "record": matched_terms(lower, RTI_RECORD_MARKERS, WORD_FORM_SUFFIXES),
    }


_LEADING_FILLER_RE = re.compile(
    r"^(?:also|and|further(?:more)?|additionally|please|kindly|sir|madam|"
    r"i\s+(?:would\s+like|want|wish|need)\s+to\s+(?:know|get|obtain|see)|i\s+request(?:\s+you)?\s+to|"
    r"(?:please\s+)?(?:provide|furnish|give|share|supply|send)(?:\s+me)?(?:\s+with)?|the)\b[\s,:]*",
    re.IGNORECASE,
)
_QUANTITY_QUESTION_RE = re.compile(
    r"^how\s+much\s+(?:money\s+|amount\s+)?(?:did|has|have|was|were|is)\s+(?:the\s+)?.+?\s+"
    r"(?:spend|spent|allocate|allocated|sanction|sanctioned|release|released)\s+(?:on|for|towards)\s+(.+)$",
    re.IGNORECASE,
)
_AMOUNT_PREFIX_RE = re.compile(
    r"^(?:total\s+)?(?:budget|amount|funds?|money)(?:\s+(?:sanctioned|allocated|released|spent))?"
    r"(?:\s+and\s+(?:the\s+)?(?:actual\s+)?expenditure(?:\s+incurred)?)?\s+(?:on|for|towards)\s+",
    re.IGNORECASE,
)
_TRAILING_PERIOD_RE = re.compile(
    r"\s+(?:during|in|for|from|over|of)\s+(?:the\s+)?(?:(?:financial\s+)?year\s+|fy\s*)?"
    r"(?:20\d{2}(?:\s*[-–]\s*\d{2,4})?|(?:last|past|previous)\s+\S+\s+(?:months?|years?))\b.*$",
    re.IGNORECASE,
)
# Python's lookbehind must be fixed-width, so abbreviations are protected before splitting.
_ABBREVIATION_RE = re.compile(r"\b(No|no|Nos|Rs|Sr|Dr|Mr|Mrs|Smt|Shri)\.(?=\s)")
_ABBR_MARK = "․"  # one-dot leader, restored after the split


def _split_sentences(text: str, pattern: "re.Pattern[str]") -> List[str]:
    protected = _ABBREVIATION_RE.sub(lambda m: m.group(1) + _ABBR_MARK, text)
    return [p.replace(_ABBR_MARK, ".") for p in pattern.split(protected)]


_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.?!।])\s+")


def derive_scope(text: str) -> str:
    """Short topic phrase for the draft (keep in sync with intentAnalyzer.ts → deriveScope)."""
    sentences = [s.strip() for s in _split_sentences(text, _SENTENCE_SPLIT_RE) if s.strip()]
    first = next(
        (s for s in sentences if count_signals(s.lower())["record"]),
        sentences[0] if sentences else text,
    )
    scope = re.sub(r"[.?!।]+$", "", first.strip())
    for _ in range(6):
        nxt = _LEADING_FILLER_RE.sub("", scope, count=1)
        if nxt == scope:
            break
        scope = nxt
    quantity = _QUANTITY_QUESTION_RE.match(scope)
    if quantity:
        scope = quantity.group(1)
    scope = _TRAILING_PERIOD_RE.sub("", _AMOUNT_PREFIX_RE.sub("", scope, count=1), count=1).strip()
    if len(scope) > 110:
        cut = scope[:110]
        scope = re.sub(r"[\s,;:–-]+$", "", cut[: max(cut.rfind(" "), 60)].strip())
    if not scope:
        return text.strip()[:90]
    return scope[0].upper() + scope[1:]


# ---------------------------------------------------------------------------
# Offensive language (keep in sync with moderation.ts)
# ---------------------------------------------------------------------------

OFFENSIVE_TERMS = [
    # English
    "fuck", "fucking", "fucker", "motherfucker", "shit", "bullshit", "bitch", "bastard",
    "asshole", "cunt", "slut", "whore", "scumbag", "dickhead",
    # Hindi (romanized)
    "chutiya", "chutiye", "madarchod", "maderchod", "behenchod", "bhenchod", "bhosdike", "bhosdi",
    "gandu", "harami", "haramkhor", "randi", "kamina", "kamine", "lavde", "lund",
    # Hindi (Devanagari)
    "चूतिया", "चुतिया", "मादरचोद", "बहनचोद", "भोसड़ी", "गांडू", "हरामी", "हरामखोर", "रंडी", "कमीना", "कमीने",
    # Kannada
    "ಸೂಳೆ", "ಸೂಳೆಮಗ", "ಬೋಳಿಮಗ", "ಬೇವರ್ಸಿ", "ಹಲ್ಕಾ", "ಲೋಫರ್", "ತಿಕ",
]
_MASKED_PATTERNS = [
    (re.compile(r"\bf[*@#!$%]+c?k(ing|er|ed)?\b", re.IGNORECASE), "f***"),
    (re.compile(r"\bf[u*@#!$%]{1,2}[c*]k(ing|er|ed)?\b", re.IGNORECASE), "f***"),
    (re.compile(r"\bsh[*@#!$%1i]t\b", re.IGNORECASE), "sh*t"),
    (re.compile(r"\bb[*@#!$%1i]tch\b", re.IGNORECASE), "b*tch"),
]


def find_offensive_terms(text: str) -> List[str]:
    lower = text.lower()
    found: List[str] = [t for t in OFFENSIVE_TERMS if contains_term(lower, t, WORD_FORM_SUFFIXES)]
    for pattern, label in _MASKED_PATTERNS:
        m = pattern.search(text)
        if m and re.search(r"[^a-z]", m.group(0), re.IGNORECASE) and label not in found:
            found.append(label)
    return list(dict.fromkeys(found))


def offensive_language_message(terms: List[str]) -> str:
    quoted = ", ".join(f'"{t}"' for t in terms)
    return (
        f"Remove offensive or abusive language ({quoted}). Public Information Officers can decline "
        "applications that use abusive words — keep the request polite and factual."
    )


def analyze_intent(raw_question: str) -> Dict[str, Any]:
    trimmed = raw_question.strip()
    lower = trimmed.lower()
    language = detect_language(trimmed)
    period = extract_period(trimmed)
    state_name = detect_state_name(lower)

    has_state_local = any(contains_term(lower, t) for t in STATE_LOCAL_TERMS)
    has_central = any(contains_term(lower, t) for t in CENTRAL_TERMS)

    level = "Unknown"
    if state_name or (has_state_local and not has_central):
        level = "State"
    elif has_central:
        level = "Central"
    elif has_state_local:
        level = "State"

    signals = count_signals(lower)
    is_action = len(signals["grievance"]) > 0 and len(signals["grievance"]) >= len(signals["record"])

    tags: List[str] = []
    if level == "Central":
        tags.append("Central govt")
    elif level == "State":
        tags.append(f"State govt · {state_name}" if state_name else "State govt")

    for tag, terms in TOPIC_RULES:
        if any(contains_term(lower, t) for t in terms):
            tags.append(tag)
            break

    if (
        contains_term(lower, "spend", WORD_FORM_SUFFIXES)
        or "expenditure" in lower
        or "budget" in lower
        or "ವೆಚ್ಚ" in trimmed
        or "खर्च" in trimmed
    ):
        tags.append("Expenditure")
    if "procurement" in lower or contains_term(lower, "tender"):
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
    elif any(t in trimmed or t in lower for t in ("स्ट्रीट लाइट", "ಬೀದಿ ದೀಪ", "streetlight", "street light")):
        subject = "Municipal streetlight maintenance, repair logs, and expenditure"
    else:
        subject = derive_scope(trimmed)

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
    allowed = {
        "pwd", "rti", "pio", "faa", "gst", "ugc", "iit", "nit", "bpl", "mcd", "dghs", "cdsco",
        "cpio", "spio", "nha", "rbi", "mrs", "shri", "smt", "pds", "bbmp", "fir",
    }
    for raw in text.split():
        clean = raw.strip(",;:\"'`!?")
        if not clean:
            continue
        for part in [p for p in re.split(r"[./\\]+", clean) if p]:
            if re.match(r"^[ऀ-ॿಀ-೿]+$", part) or re.match(r"^[\d\-–(),/]+$", part):
                continue
            if re.match(r"^\d+\([a-z0-9]+\)$", part, re.I):
                continue
            if re.search(r"[a-zA-Z]", part) and re.search(r"\d", part) and not re.match(r"^\d+(st|nd|rd|th)$", part, re.I):
                return True
            if re.match(r"^[a-zA-Z]{3,}$", part) and not re.search(r"[aeiouy]", part, re.I) and part.lower() not in allowed:
                return True
    return False


# ---------------------------------------------------------------------------
# Request segmentation & suitability (keep in sync with suitabilityEngine.ts)
# ---------------------------------------------------------------------------

_SEGMENT_SPLIT_RE = re.compile(
    r"(?<=[.?!।|])\s+|\n+|;\s*|,\s*(?=also\b)|\s+(?=and also\b)", re.IGNORECASE
)


def split_into_segments(text: str) -> List[str]:
    parts = [p.strip() for p in _split_sentences(text, _SEGMENT_SPLIT_RE)]
    return [p for p in parts if p and len(re.sub(r"[\s.,;:!?।|-]", "", p)) >= 2]


def classify_segment(text: str) -> Dict[str, Any]:
    signals = count_signals(text.lower())
    grievance, record = signals["grievance"], signals["record"]
    kind = "context"
    if len(grievance) > len(record):
        kind = "grievance"
    elif record:
        kind = "rti"
    found = grievance if kind == "grievance" else record if kind == "rti" else []
    return {"text": text, "kind": kind, "signals": found}


def segment_request(text: str) -> List[Dict[str, Any]]:
    return [classify_segment(s) for s in split_into_segments(text.strip())]


def _join_segments(segments: List[Dict[str, Any]]) -> str:
    return " ".join(s["text"] for s in segments).strip()


def _find_grievance_contact(grievance_text: str, full_intent: Dict[str, Any]) -> Dict[str, Any]:
    g_intent = analyze_intent(grievance_text)
    # Location often sits in another sentence, so borrow it from the whole request.
    if g_intent["level"] == "Unknown":
        g_intent["level"] = full_intent.get("level", "Unknown")
    if not g_intent.get("stateName"):
        g_intent["stateName"] = full_intent.get("stateName")
    rec = match_authorities(grievance_text, g_intent)["recommended"]
    return {
        "authorityName": rec["name"],
        "ministry": rec["ministry"],
        "department": rec["department"],
        "level": rec["level"],
    }


def _portal_name_for(contact: Dict[str, Any]) -> str:
    if "municipal" in contact["department"].lower():
        return "CPGRAMS / Municipal Grievance Portal (PGPortal)"
    if contact["level"] == "State":
        return "CPGRAMS / State Public Grievance Portal (PGPortal)"
    return "CPGRAMS — Centralized Public Grievance Redress and Monitoring System"


def _build_reframe(text: str, intent: Dict[str, Any]) -> str:
    lower = text.lower()
    period_text = intent.get("period") or "the last three months"
    if any(t in text or t in lower for t in ("स्ट्रीट लाइट", "ಬೀದಿ ದೀಪ", "streetlight", "street light", "नगर निगम")):
        return (
            "Provide copies of the ward-wise streetlight maintenance contracts, repair logs, "
            "contractor work orders, and expenditure incurred by the Municipal Corporation (Nagar Nigam) "
            f"during {'पिछले तीन महीने (last three months)' if intent.get('language') == 'hi' else period_text}."
        )
    return (
        f'Provide copies of official inspection reports, maintenance contracts, action-taken logs, '
        f'and sanctioned budget/expenditure records related to "{intent["subject"]}" for {period_text}.'
    )


def _is_nonsense(trimmed: str) -> bool:
    return (
        len(trimmed) < 10
        or bool(SUITABILITY_NONSENSE_RE.search(trimmed))
        or bool(SUITABILITY_REPEAT_RE.search(trimmed))
        or _has_mixed_alphanum_gibberish(trimmed)
    )


_INVALID_REQUEST = {
    "isSuitable": False,
    "route": "rti",
    "headline": "This does not look like a valid RTI information request.",
    "explanation": (
        "Please describe the specific government records, budgets, approvals, orders, or data you want, "
        "along with the concerned department or time period. Random chatter, jokes, or garbled text cannot "
        "be routed to a Public Information Officer."
    ),
}


def evaluate_suitability(raw_question: str, intent: Dict[str, Any]) -> Dict[str, Any]:
    trimmed = raw_question.strip()
    lower = trimmed.lower()

    offensive = find_offensive_terms(trimmed)
    if offensive:
        return {
            "isSuitable": False,
            "route": "rti",
            "headline": "Please remove offensive language from your request.",
            "explanation": offensive_language_message(offensive),
        }

    segments = segment_request(trimmed)
    rti_segments = [s for s in segments if s["kind"] == "rti"]
    grievance_segments = [s for s in segments if s["kind"] == "grievance"]
    context_segments = [s for s in segments if s["kind"] == "context"]

    if rti_segments and grievance_segments:
        if _is_nonsense(_join_segments(rti_segments)):
            return dict(_INVALID_REQUEST)
        grievance_portion = _join_segments(grievance_segments)
        rti_portion = _join_segments([s for s in segments if s["kind"] != "grievance"])
        contact = _find_grievance_contact(grievance_portion, intent)
        g_intent = analyze_intent(grievance_portion)
        g_intent["period"] = g_intent.get("period") or intent.get("period")
        g_intent["language"] = intent.get("language")
        return {
            "isSuitable": False,
            "route": "mixed",
            "headline": "Part of this is a grievance, and part is an RTI request.",
            "explanation": (
                "An RTI can only obtain existing records. The grievance part below asks the government to act "
                "(repair, fix, or resolve something), which a Public Information Officer cannot do. Remove it to "
                "continue with the RTI part, and take the grievance to the office shown."
            ),
            "grievanceGuidance": {
                "portalName": _portal_name_for(contact),
                "portalUrl": GRIEVANCE_PORTAL_URL,
                "reframeSuggestion": _build_reframe(grievance_portion, g_intent),
                "contact": contact,
            },
            "segments": segments,
            "rtiPortion": rti_portion,
            "grievancePortion": grievance_portion,
        }

    if grievance_segments:
        contact = _find_grievance_contact(trimmed, intent)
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
                "portalName": _portal_name_for(contact),
                "portalUrl": GRIEVANCE_PORTAL_URL,
                "reframeSuggestion": _build_reframe(trimmed, intent),
                "contact": contact,
            },
            "segments": segments,
            "grievancePortion": _join_segments(grievance_segments),
            "rtiPortion": _join_segments(context_segments) or None,
        }

    has_domain_signal = (
        intent.get("level") != "Unknown"
        or bool(intent.get("tags"))
        or any(contains_term(lower, m) for m in PUBLIC_DOMAIN_MARKERS)
    )
    if _is_nonsense(trimmed) or (not rti_segments and not has_domain_signal):
        return dict(_INVALID_REQUEST)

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

    scored: List[Dict[str, Any]] = []
    for auth in AUTHORITIES:
        level_matched = intent.get("level") != "Unknown" and auth["level"] == intent.get("level")
        matched_keywords = [kw for kw in auth["keywords"] if contains_term(haystack, kw)]
        # State-specific authorities earn the state bonus only when the topic also matches.
        state_matched = bool(
            matched_keywords
            and intent.get("stateName")
            and auth.get("stateName")
            and intent["stateName"].lower() == auth["stateName"].lower()
        )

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
            "ministry": rec["ministry"],
            "department": rec["department"],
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


# ---------------------------------------------------------------------------
# Structured Section 6 draft (keep in sync with draftGenerator.ts)
# ---------------------------------------------------------------------------

# Keeps room below rtionline.gov.in's 3,000-character limit for small edits.
DRAFT_TARGET_LENGTH = 2800
MAX_DRAFT_POINTS = 6

POINT_RECORD_HINTS = [
    "information", "records", "record", "copy", "copies", "details", "list", "status", "budget",
    "expenditure", "report", "statement", "data", "how much", "how many", "number of", "amount",
]

PROFILE_COVERED_SIGNALS: Dict[str, List[str]] = {
    "expenditure": [
        "how much", "spend", "spent", "expenditure", "budget", "sanctioned", "allocated", "funds",
        "grant", "procurement", "tender", "tenders", "approval", "approvals", "clearance", "clearances",
        "provide", "furnish", "information", "details", "data", "records", "record", "report", "reports",
        "audit", "copy of", "copies of", "list of", "accounts", "statement",
    ],
    "status": ["status", "provide", "furnish", "information", "details", "file noting", "records", "record"],
    "police": ["status", "provide", "furnish", "information", "details", "copy of", "copies of", "records", "record"],
    "civic": [
        "maintenance contract", "repair log", "work order", "provide", "furnish", "information",
        "details", "records", "record", "expenditure", "spent", "spend",
    ],
    "general": [],
}

_PERSONAL_APPLICATION_RE = re.compile(
    r"\b(my|our)\s+(?:[a-z]+\s+){0,3}(application|claim|complaint|request|card|case|file|pension|"
    r"certificate|connection|grievance|appeal|registration|refund)\b",
    re.IGNORECASE,
)


def _choose_profile(text: str, intent: Dict[str, Any]) -> str:
    tags = intent.get("tags") or []
    if "Police" in tags:
        return "police"
    if _PERSONAL_APPLICATION_RE.search(text) or re.search(r"\bpending\b", text, re.IGNORECASE):
        return "status"
    if "Expenditure" in tags or "Procurement" in tags or "Approvals" in tags:
        return "expenditure"
    if "Civic infrastructure" in tags or "Roads & Highways" in tags:
        return "civic"
    return "general"


def _is_latin_sentence(text: str) -> bool:
    letters = [ch for ch in text if ch.isalpha()]
    if not letters:
        return False
    latin = sum(1 for ch in letters if ("a" <= ch <= "z") or ("A" <= ch <= "Z"))
    return latin / len(letters) > 0.8


def _to_point_body(sentence: str) -> str:
    body = re.sub(r"^(?:also|and|further(?:more)?|additionally)\b[\s,:]*", "", sentence.strip(), flags=re.IGNORECASE)
    body = re.sub(r"^(?:please|kindly)\s+", "", body, flags=re.IGNORECASE)
    body = body[:1].upper() + body[1:]
    if not re.search(r"[.?!]$", body):
        body = f"{body}."
    lower = body.lower()
    if not any(hint in lower for hint in POINT_RECORD_HINTS):
        body = f"Information regarding: {body}"
    return body


def _citizen_points(analysis_text: str, profile: str) -> List[str]:
    covered = PROFILE_COVERED_SIGNALS[profile]
    points = []
    for seg in segment_request(analysis_text):
        if seg["kind"] != "rti" or not _is_latin_sentence(seg["text"]):
            continue
        if covered:
            record = count_signals(seg["text"].lower())["record"]
            if not any(sig not in covered for sig in record):
                continue
        points.append(_to_point_body(seg["text"]))
    return points


_FAA_POINT = "Name and designation of the First Appellate Authority under Section 19(1) in case an appeal is required."


def _supporting_points(profile: str, variant: int, authority_name: str, scope: str, period: str, period_phrase: str) -> List[str]:
    if profile == "expenditure":
        if variant == 1:
            return [
                f"Certified copies of sanction orders, file notings, and budget approvals held by {authority_name} for {scope} covering {period}.",
                f"Details of tenders, work orders, vendor/institution allocations, and regulatory clearances approved during {period}.",
                "Itemized statement of funds released, actual expenditure recorded, and unspent balances for the said period.",
                f"Copies of compliance reports, audit observations, or inspection records relating to {scope} for {period}.",
            ]
        if variant == 2:
            return [
                f"Total sanctioned outlay and year-wise / unit-wise expenditure statement maintained by {authority_name} for {period}.",
                "List of approved institutions, schemes, or procurement items along with corresponding approval dates and reference numbers.",
                "Summary of utilization certificates, performance audits, and quality or regulatory clearance certificates on record.",
                _FAA_POINT,
            ]
        return [
            f"The total budget sanctioned and actual expenditure incurred by {authority_name} for {scope} during {period}.",
            "The category-wise breakup of such expenditure including: (a) infrastructure and construction, (b) equipment and supplies, (c) salaries and personnel, (d) operational consumables.",
            "The list of institutions/units covered along with unit-wise allocations, approvals/clearances, and disbursement dates.",
            f"Copies of utilization certificates, inspection approvals, or audit reports pertaining to {period}.",
        ]
    if profile == "status":
        if variant == 1:
            return [
                "Certified copies of all file notings, correspondence, and orders recorded on the application/claim referred to above.",
                "The daily progress report / movement record of the said file, with the dates on which it moved between officers.",
                "The reasons for any delay or rejection, along with copies of the rules or circulars prescribing the time limit for its disposal.",
            ]
        if variant == 2:
            return [
                "Point-wise status of the application/claim referred to above, including its date of receipt and current stage.",
                "Name and designation of each officer who handled the file and the action taken by each, with dates.",
                "Copies of the rules or citizen charter prescribing the time limit for disposal of such applications.",
                _FAA_POINT,
            ]
        return [
            "The current status of the application/claim referred to above, including the date of receipt and the name and designation of the officer with whom it is presently pending.",
            "Copies of the file notings, correspondence, and orders recorded on the said application/claim.",
            "The reasons for any delay or rejection, along with a copy of the rules or circulars prescribing the time limit for its disposal.",
        ]
    if profile == "police":
        if variant == 1:
            return [
                "Certified copy of the FIR / complaint register entry referred to above.",
                "Copies of the case diary extracts that are disclosable, and the dates of each stage of investigation.",
                "The date on which the chargesheet / final report was filed, or the reasons it has not yet been filed.",
            ]
        if variant == 2:
            return [
                "Point-wise status of investigation of the FIR / complaint referred to above.",
                "Name and designation of the investigating officer and the supervising officer.",
                "Details of the chargesheet / final report, if filed, including the date and court.",
                _FAA_POINT,
            ]
        return [
            "A copy of the FIR / complaint register entry referred to above and its current status.",
            "The present stage of investigation, with the name and designation of the investigating officer.",
            "Whether a chargesheet / final report has been filed, and if so, the date and the court where it was filed.",
        ]
    if profile == "civic":
        if variant == 1:
            return [
                f"Certified copies of work orders, maintenance contracts, and contractor details for {scope}{period_phrase}.",
                f"Copies of repair logs, inspection reports, and the complaints register maintained for {scope}{period_phrase}.",
                f"Statement of expenditure incurred on {scope}{period_phrase}, with bill and payment details.",
            ]
        if variant == 2:
            return [
                f"List of works sanctioned for {scope}{period_phrase}, with sanctioned amount, contractor name, and completion status.",
                "Details of complaints received on this issue and the action taken on each, with dates.",
                f"Name and designation of the officer responsible for maintenance of {scope}.",
                _FAA_POINT,
            ]
        return [
            f"Copies of work orders, maintenance contracts, and contractor details for {scope}{period_phrase}.",
            f"Copies of repair/maintenance logs and inspection reports for {scope}{period_phrase}.",
            f"Details of complaints received regarding {scope} and the action taken on each, with dates.",
            f"Statement of expenditure incurred by {authority_name} on {scope}{period_phrase}.",
        ]
    if variant == 1:
        return [
            "Certified copies of the orders, circulars, guidelines, and file notings on which the above information is based.",
            "Name and designation of the officer responsible for maintaining the above records.",
        ]
    if variant == 2:
        return [
            "Copies of the relevant rules, notifications, or circulars governing the above matter.",
            _FAA_POINT,
        ]
    return [
        "Copies of the orders, circulars, guidelines, and file notings on which the above information is based.",
        "Name and designation of the officer responsible for maintaining the above records.",
    ]


DRAFT_INTROS = [
    "I, the undersigned, hereby request the following information under Section 6 of the Right to Information Act, 2005:",
    "I, the undersigned citizen of India, seek the following official records and certified copies under Section 6(1) and Section 2(j) of the Right to Information Act, 2005:",
    "Under Section 6 of the Right to Information Act, 2005, kindly furnish point-wise information and record extracts as follows:",
]

DRAFT_STYLE_NOTES: Dict[str, List[str]] = {
    "expenditure": [
        "Itemized budget and expenditure breakup format",
        "File-noting, sanction order, and certified copy format",
        "Point-wise summary and record extract format",
    ],
    "status": [
        "Application status and file-noting format",
        "Certified file-movement and correspondence format",
        "Point-wise status and responsible-officer format",
    ],
    "police": [
        "FIR and investigation status format",
        "Certified copy and case-stage format",
        "Point-wise investigation status format",
    ],
    "civic": [
        "Civic works, maintenance, and expenditure format",
        "Certified work order and maintenance log format",
        "Point-wise works and responsible-officer format",
    ],
    "general": [
        "Question-wise information request format",
        "Certified copy and record extract format",
        "Point-wise information and rules format",
    ],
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
    period_phrase = f" during {intent['period']}" if intent.get("period") else ""
    scope = intent.get("subject") or derive_scope(raw_question)
    applicant = (applicant_name or "").strip() or "Demo Applicant"
    date_label = (effective_date or "").strip() or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    variant_index = variant % 3
    profile = _choose_profile(raw_question, intent)

    header = f"""To,
{officer_title}
{authority_name},
{address}.

Subject: RTI Application under the Right to Information Act, 2005"""

    footer = f"""I am a citizen of India and am enclosing/paying the statutory application fee of Rs. 10/- under the RTI Act, 2005 (or claiming exemption under Section 7(5) as a BPL applicant).

Please provide the information within the statutory period of 30 days under Section 7(1) of the Act.

Applicant: {applicant}
Date: {date_label}"""

    own = _citizen_points(raw_question, profile)
    support = _supporting_points(profile, variant_index, authority_name, scope, period, period_phrase)
    points = (own + support)[:MAX_DRAFT_POINTS]

    def build(items: List[str]) -> str:
        numbered = "\n".join(f"{i + 1}. {p}" for i, p in enumerate(items))
        return f"{header}\n\n{DRAFT_INTROS[variant_index]}\n\n{numbered}\n\n{footer}"

    # Stay under the target length: drop supporting points first, then the citizen's last points.
    draft_text = build(points)
    while len(draft_text) > DRAFT_TARGET_LENGTH and len(points) > 1:
        points = points[:-1]
        draft_text = build(points)

    pio_short = "SPIO" if auth and auth["level"] == "State" else "CPIO"
    period_suffix = f" for {intent['period']}" if intent.get("period") else ""
    summary = (
        f"Formal Section 6 RTI application ({DRAFT_STYLE_NOTES[profile][variant_index]}, {len(points)} points) "
        f"addressed to the {pio_short} at {authority_name}{period_suffix}."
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
    """Finds which variant is showing, then moves to the next one (0 → 1 → 2 → 0)."""

    def make(v: int) -> Dict[str, str]:
        return generate_section6_draft(
            raw_question=raw_question,
            intent=intent,
            authority_id=authority_id,
            applicant_name=applicant_name,
            effective_date=effective_date,
            variant=v,
        )

    current = next((v for v in (0, 1, 2) if make(v)["draftText"] == current_draft_text), None)
    start = 1 if current is None else current + 1
    for offset in range(3):
        candidate = make(start + offset)
        if candidate["draftText"] != current_draft_text:
            return candidate
    return make(1)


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
        "designation",
        "investigation",
        "how much",
        "how many",
        "number of",
        "amount",
    ]
)

# Common English consonant clusters, collapsed before the 4+ consonant test so words
# such as "thoughts", "nights", or "weights" are not mistaken for gibberish.
ENGLISH_CLUSTER_RE = re.compile(
    r"ngths?|ghts?|tch|sch|chr|phr|thr|shr|str|spr|scr|spl|nds|nts|rds|rts|lds|lts|cts|pts|sts|mps|nks|rths?|ncts?"
)

# Record / request words for drafts translated into Hindi or Kannada.
INDIC_RECORD_TERMS = [
    "जानकारी", "सूचना", "प्रति", "प्रतियां", "प्रतियाँ", "विवरण", "रिकॉर्ड", "अभिलेख", "बजट", "व्यय", "खर्च", "सूची", "दस्तावेज", "स्थिति",
    "ಮಾಹಿತಿ", "ಪ್ರತಿ", "ವಿವರ", "ದಾಖಲೆ", "ಬಜೆಟ್", "ವೆಚ್ಚ", "ಪಟ್ಟಿ", "ಸ್ಥಿತಿ", "ಅನುದಾನ",
]
INDIC_REQUEST_TERMS = [
    "प्रदान", "उपलब्ध", "दें", "दीजिए", "कराएं", "कराया", "अनुरोध", "मांग",
    "ಒದಗಿಸ", "ನೀಡ", "ಕೋರು", "ವಿನಂತಿ",
]


def is_indic_script_text(text: str) -> bool:
    """True when most letters are Devanagari or Kannada (e.g. a translated draft)."""
    letters = [ch for ch in text if ch.isalpha() or "ऀ" <= ch <= "ॿ" or "ಀ" <= ch <= "೿"]
    if not letters:
        return False
    indic = sum(1 for ch in letters if "ऀ" <= ch <= "ॿ" or "ಀ" <= ch <= "೿")
    return indic / len(letters) > 0.5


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
            if re.match(r"^[\u0900-\u097f\u0c80-\u0cff]+$", sub) or re.match(r"^[\d\-–(),/]+$", sub):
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
                    re.search(r"[bcdfghjklmnpqrstvwxz]{4,}", ENGLISH_CLUSTER_RE.sub("a", lower))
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

    # The structure checks below use English record vocabulary; a draft translated into
    # Hindi or Kannada is checked for spam, gibberish, and abuse only.
    if is_indic_script_text(trimmed):
        return None

    lines =[line.strip() for line in trimmed.splitlines() if line.strip()]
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

    indic = is_indic_script_text(trimmed)
    has_request_verb = any(v in lower for v in REQUEST_VERB_TERMS) or (
        indic and any(v in trimmed for v in INDIC_REQUEST_TERMS)
    )
    has_record_term = any(t in lower for t in RECORD_SEEKING_TERMS) or (
        indic and any(t in trimmed for t in INDIC_RECORD_TERMS)
    )
    has_bare_demand = bool(BARE_DEMAND_RE.search(trimmed))
    offensive = find_offensive_terms(trimmed)
    clearly_asks_info = has_request_verb and has_record_term and not has_bare_demand and not offensive
    if clearly_asks_info:
        information_hint = None
    elif offensive:
        information_hint = offensive_language_message(offensive)
    else:
        information_hint = (
            "Use formal request wording for specific records, budgets, copies, or approvals "
            "without repair demands or complaints."
        )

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
            "fixHint": information_hint,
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


def review_draft_content(draft_text: str) -> Dict[str, Any]:
    """Quick check run when the citizen clicks Next on the draft: abusive words and garbled text."""
    trimmed = draft_text.strip()
    spam = REPEATED_SPAM_RE.search(trimmed)
    placeholder = GIBBERISH_RE.search(trimmed)
    token = (
        spam.group(0) if spam else placeholder.group(0) if placeholder else _find_gibberish_token(trimmed)
    )
    return {"offensiveTerms": find_offensive_terms(trimmed), "gibberishToken": token}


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
