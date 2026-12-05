"""
Reply analysis for items 9-11: point-by-point comparison of a PIO's reply with the RTI
application, money figures from the reply, and reviewable First Appeal grounds.

Keep in sync with frontend/src/engine/responseAnalyzer.ts, financialExtractor.ts and
appealGrounds.ts. JavaScript's variable-width lookbehinds are replaced here by explicit
abbreviation checks; behaviour is the same.
"""

from __future__ import annotations

import math
import re
from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple

from .rules import segment_request

# ---------------------------------------------------------------------------
# Money figures (financialExtractor.ts)
# ---------------------------------------------------------------------------

_AMOUNT_RE = re.compile(
    r"(₹|\brs\.?|\binr\b|\brupees\b)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?)\s*"
    r"(crores?\b|cr\b\.?|lakhs?\b|lacs?\b|thousand\b)?(?:\s*/-)?",
    re.IGNORECASE,
)
_UNIT_VALUES = {
    "crore": 1e7, "crores": 1e7, "cr": 1e7, "cr.": 1e7,
    "lakh": 1e5, "lakhs": 1e5, "lac": 1e5, "lacs": 1e5,
    "thousand": 1e3,
}
MIN_AMOUNT_INR = 1000

_METRIC_PATTERNS: List[Tuple[str, "re.Pattern[str]"]] = [
    ("contract", re.compile(r"\b(?:contract|tender(?:ed)?|work order|agreement)\s+(?:value|amount|price|cost)\b|\bquoted\b", re.I)),
    ("balance", re.compile(r"\b(?:balance|unspent|unutili[sz]ed|remaining|savings?|lapsed)\b", re.I)),
    ("expenditure", re.compile(r"\b(?:expenditure|expended|spent|utili[sz]ed|utili[sz]ation|incurred|paid|payments?)\b", re.I)),
    ("released", re.compile(r"\b(?:released|disbursed|transferred|received)\b", re.I)),
    ("sanctioned", re.compile(r"\b(?:sanction(?:ed)?|approved|allocat(?:ed|ion)|budget(?:ed)?|outlay|estimated cost)\b", re.I)),
]
_AFTER_VERB_RE = re.compile(
    r"^\s*(?:only\s+)?(?:(?:has|have|had)\s+been\s+|was\s+|were\s+|is\s+|are\s+)?([a-z]+(?:\s+[a-z]+)?)", re.I
)

METRIC_LABELS = {
    "sanctioned": "Sanctioned budget",
    "released": "Released amount",
    "expenditure": "Recorded expenditure",
    "balance": "Balance (as stated)",
    "contract": "Contract / work order value",
    "remaining": "Remaining sanctioned allocation",
    "unspent_released": "Released but not yet spent",
}
_METRIC_ORDER = ["sanctioned", "released", "expenditure", "remaining", "unspent_released", "balance", "contract"]

_ABBR_BEFORE_DOT_RE = re.compile(r"\b(?:rs|no|nos|sh|dr|mr|smt|shri)$", re.I)


def _round(value: float) -> int:
    return int(math.floor(value + 0.5)) if value >= 0 else -int(math.floor(-value + 0.5))


def find_amounts(text: str) -> List[Dict[str, Any]]:
    found = []
    for m in _AMOUNT_RE.finditer(text):
        raw, currency, digits, unit = m.group(0), m.group(1), m.group(2), m.group(3)
        if not currency and not unit:
            continue
        try:
            base = float(digits.replace(",", ""))
        except ValueError:
            continue
        unit_key = unit.lower().strip() if unit else None
        amount = _round(base * (_UNIT_VALUES.get(unit_key, 1) if unit_key else 1))
        start = m.start() + (len(raw) - len(raw.lstrip()))
        found.append({"amountInr": amount, "start": start, "end": m.end(), "raw": raw.strip()})
    return found


_LAKH_GROUP_RE = re.compile(r"\B(?=(\d{2})+(?!\d))")


def format_inr(amount: float) -> str:
    negative = amount < 0
    digits = str(_round(abs(amount)))
    last3, rest = digits[-3:], digits[:-3]
    grouped = f"{_LAKH_GROUP_RE.sub(',', rest)},{last3}" if rest else last3
    return f"{'-' if negative else ''}₹{grouped}"


def _trim2(value: float) -> str:
    text = f"{value:.2f}".rstrip("0").rstrip(".")
    return text


def format_inr_compact(amount: float) -> str:
    if abs(amount) >= 1e7:
        return f"₹{_trim2(amount / 1e7)} crore"
    if abs(amount) >= 1e5:
        return f"₹{_trim2(amount / 1e5)} lakh"
    return format_inr(amount)


def _sentence_start(text: str, start: int, floor: int) -> int:
    window = text[floor:start]
    cut = 0
    for m in re.finditer(r"\.\s+|;\s*|:\s*\n|\n", window):
        if m.group(0).startswith(".") and _ABBR_BEFORE_DOT_RE.search(window[: m.start()]):
            continue
        cut = m.end()
    return floor + cut


def _sentence_around(text: str, start: int, end: int) -> str:
    begin = _sentence_start(text, start, max(0, start - 200))
    tail = text[end : end + 160]
    stop = -1
    for m in re.finditer(r"\.(?:\s|$)|;|\n", tail):
        if m.group(0).startswith(".") and re.search(r"\b(?:rs|no)$", tail[: m.start()], re.I):
            continue
        stop = m.start()
        break
    stop_at = end + len(tail) if stop == -1 else end + stop + 1
    return re.sub(r"\s+", " ", text[begin:stop_at]).strip()


def _classify_amount(text: str, amount: Dict[str, Any], prev_end: int) -> Optional[str]:
    after_match = _AFTER_VERB_RE.match(text[amount["end"] : amount["end"] + 40])
    after = after_match.group(1) if after_match else ""
    if after:
        for key, pattern in _METRIC_PATTERNS:
            if pattern.search(after):
                return key

    begin = max(prev_end, _sentence_start(text, amount["start"], max(0, amount["start"] - 140)))
    before = text[begin : amount["start"]]
    if re.search(r"\bfees?\b", before[-40:], re.I):
        return None
    nearest: Optional[Tuple[str, int]] = None
    for key, pattern in _METRIC_PATTERNS:
        positions = [m.start() for m in pattern.finditer(before)]
        if positions and (nearest is None or positions[-1] > nearest[1]):
            nearest = (key, positions[-1])
    return nearest[0] if nearest else None


_STATUS_BY_ASSESSMENT = {
    "answered": "Provided",
    "incomplete": "Partly provided",
    "missing": "Not provided",
    "follow_up": "Referred elsewhere",
    "refused": "Refused",
}


def short_label(question: str) -> str:
    label = re.sub(r"^information regarding:\s*", "", question, flags=re.I)
    label = re.sub(
        r"^(?:a\s+|the\s+)?(?:certified\s+)?(?:cop(?:y|ies)|details|list|statement)\s+of\s+(?:the\s+)?",
        "",
        label,
        flags=re.I,
    )
    label = re.sub(r"^the\s+", "", label, flags=re.I)
    label = re.sub(r"[.?!]+$", "", label).strip()
    if len(label) > 70:
        cut = label[:70]
        label = re.sub(r"[\s,;:–-]+$", "", cut[: max(cut.rfind(" "), 40)]) + "…"
    return label[:1].upper() + label[1:]


def extract_financials(response_text: str, items: Optional[List[Dict[str, Any]]] = None) -> Optional[Dict[str, Any]]:
    items = items or []
    amounts = [a for a in find_amounts(response_text) if a["amountInr"] >= MIN_AMOUNT_INR]
    chosen: Dict[str, Dict[str, Any]] = {}
    prev_end = 0
    for amount in amounts:
        key = _classify_amount(response_text, amount, prev_end)
        prev_end = amount["end"]
        if not key:
            continue
        evidence = _sentence_around(response_text, amount["start"], amount["end"])
        total = bool(re.search(r"\btotal\b", evidence, re.I))
        current = chosen.get(key)
        if current is None or (total and not current["total"]):
            chosen[key] = {"amount": amount, "evidence": evidence, "total": total}
    if not chosen:
        return None

    metrics = [
        {"key": key, "label": METRIC_LABELS[key], "amountInr": c["amount"]["amountInr"], "source": "stated", "evidence": c["evidence"]}
        for key, c in chosen.items()
    ]

    def value(key: str) -> Optional[int]:
        return chosen[key]["amount"]["amountInr"] if key in chosen else None

    sanctioned, released, spent, balance = value("sanctioned"), value("released"), value("expenditure"), value("balance")
    if sanctioned is not None and spent is not None and balance is None:
        metrics.append({
            "key": "remaining", "label": METRIC_LABELS["remaining"], "amountInr": sanctioned - spent, "source": "computed",
            "evidence": f"Computed: sanctioned {format_inr(sanctioned)} − expenditure {format_inr(spent)}.",
        })
    if released is not None and spent is not None and released > spent:
        metrics.append({
            "key": "unspent_released", "label": METRIC_LABELS["unspent_released"], "amountInr": released - spent,
            "source": "computed",
            "evidence": f"Computed: released {format_inr(released)} − expenditure {format_inr(spent)}.",
        })
    metrics.sort(key=lambda m: _METRIC_ORDER.index(m["key"]))

    flags: List[str] = []
    if released is not None and spent is not None and spent > released:
        flags.append(
            f"Recorded expenditure ({format_inr(spent)}) is more than the released amount ({format_inr(released)}). "
            "You may ask how the difference was paid."
        )
    if sanctioned is not None and released is not None and released > sanctioned:
        flags.append(
            f"Released amount ({format_inr(released)}) is more than the sanctioned budget ({format_inr(sanctioned)}). "
            "You may ask for the revised sanction order."
        )
    if sanctioned is not None and spent is not None and spent > sanctioned:
        flags.append(
            f"Recorded expenditure ({format_inr(spent)}) is more than the sanctioned budget ({format_inr(sanctioned)})."
        )
    if sanctioned is not None and spent is not None and balance is not None:
        expected = sanctioned - spent
        if abs(expected - balance) > max(1000, sanctioned * 0.01):
            flags.append(
                f"The stated balance ({format_inr(balance)}) does not match sanctioned minus expenditure ({format_inr(expected)})."
            )

    documents = [
        {"label": short_label(i["question"]), "status": _STATUS_BY_ASSESSMENT[i["assessment"]], "assessment": i["assessment"]}
        for i in items
        if i["asksForDocument"]
    ]
    return {"metrics": metrics, "flags": flags, "documents": documents}


# ---------------------------------------------------------------------------
# Point-by-point analysis (responseAnalyzer.ts)
# ---------------------------------------------------------------------------

_STOP_WORDS = {
    "the", "and", "for", "with", "from", "that", "this", "these", "those", "which", "what", "when",
    "where", "who", "whom", "whose", "how", "under", "into", "during", "period", "year", "years",
    "such", "along", "including", "include", "regarding", "related", "relating", "pertaining",
    "above", "said", "all", "any", "each", "other", "also", "please", "kindly", "provide",
    "furnish", "supply", "give", "information", "details", "detail", "copy", "copies", "certified",
    "records", "record", "list", "number", "data", "documents", "document", "respect", "referred",
    "whether", "have", "has", "been", "were", "was", "are", "being", "will", "shall", "may", "office",
    "public", "authority", "government", "department", "ministry", "act", "section", "right",
    "application", "applicant", "request", "requested", "sought", "seek", "total", "date", "dates",
    "statement", "concerned", "available", "same", "its", "their", "there", "then", "than", "one",
    "per", "out", "not", "via", "both", "between", "made", "make", "done", "used", "held", "maintained",
    "relevant", "present", "current", "presently", "specific", "particular", "mentioned", "herein",
}

_COPY_RE = re.compile(r"\bcop(?:y|ies)\b|\bcertified\b", re.I)
_NON_DOCUMENT_LEAD_RE = re.compile(
    r"^(?:information regarding:\s*)?(?:the\s+)?(?:details|name|names|list|number|status|date|dates|whether|how|what|"
    r"when|which|who|total|amount|present|current|reasons?)\b",
    re.I,
)
_DOCUMENT_HEAD_RE = re.compile(
    r"^(?:information regarding:\s*)?(?:a\s+|an\s+|the\s+)?(?:[a-z-]+\s+){0,3}(?:certificates?|reports?|notings?|minutes|"
    r"registers?|agreements?|contracts?|orders?|bills?|invoices?|photographs?|maps?|drawings?|vouchers?|"
    r"measurement books?|circulars?|guidelines?|estimates?)\b",
    re.I,
)
_FINANCIAL_RE = re.compile(
    r"\b(?:budget|expenditure|amount|cost|costs|spent|spend|sanction(?:ed)?|funds?|payments?|paid|released|"
    r"allocat(?:ed|ion)|outlay|grant|how much)\b|₹|\brs\.?\s*\d",
    re.I,
)
_FOOTER_RE = re.compile(
    r"\b(?:I am a citizen of India|Please provide the information within|Applicant\s*:|Appellant\s*:|Date\s*:|"
    r"Yours (?:faithfully|sincerely|truly))",
    re.I,
)
_NUMBER_MARKER_RE = re.compile(r"(?:^|[\s:;])\(?(\d{1,2})[.)]\s+(?=[A-Za-z(₹\"'“])")
_POINT_LABEL_RE = re.compile(
    r"\b(?:reply\s+(?:to|for|against)\s+)?(?:point|para(?:graph)?|query|question|item|issue)\s*(?:no\.?\s*)?[-:.]?\s*\(?(\d{1,2})\)?",
    re.I,
)
_REFUSAL_RE = re.compile(
    r"\b(?:exempt(?:ed|ion)?|denied|rejected|cannot be (?:provided|disclosed|furnished|supplied|given)|"
    r"can ?not be (?:provided|disclosed|furnished)|not be disclosed|not disclosed|withheld|third[- ]party|"
    r"confidential|fiduciary)\b|section\s*8\s*\(\s*1\s*\)|section\s*(?:9|11|24)\b",
    re.I,
)
_EXEMPTION_RE = re.compile(r"section\s*(8\s*\(\s*1\s*\)\s*(?:\(\s*[a-j]\s*\))?|9|11|24)(?!\d)", re.I)
_REFERRAL_RE = re.compile(
    r"\b(?:transferred|forwarded)\s+(?:to|under)\b|section\s*6\s*\(\s*3\s*\)|\bmay (?:approach|contact|apply to|obtain)\b|"
    r"\b(?:pertains|relates|belongs) to (?:another|other|the)\s+(?:office|department|division|authority|wing)|"
    r"\bnot (?:held|maintained|available) (?:in|with|by|at) this (?:office|department|division|section)|"
    r"\banother (?:office|department|public authority|division)|\b(?:contact|approach) the (?:concerned|respective)\b|"
    r"\bconcerned (?:office|department|division|authority) (?:may|for|to)\b",
    re.I,
)
_NOT_HELD_RE = re.compile(
    r"\b(?:information|records?|data|documents?|details)\s+(?:is|are|was|were)?\s*not\s+(?:available|maintained|held|traceable)|"
    r"\bno such (?:records?|information|documents?|data)\b|\bnot on record\b|\bnil\b|\bdoes not exist\b|\bnot traceable\b",
    re.I,
)
_PARTIAL_RE = re.compile(
    r"\b(?:partial(?:ly)?|part of the information|to the extent available|(?:will|shall) be (?:provided|furnished|sent|supplied)|"
    r"being (?:compiled|collected|collated|obtained)|under compilation|only (?:the )?(?:summary|abstract|extract)|"
    r"remaining (?:information|details|documents|copies)|some of the)\b",
    re.I,
)
_NOT_ENCLOSED_RE = re.compile(
    r"\b(?:not (?:enclosed|attached|annexed|furnished|supplied)|could not be (?:located|traced|found)|not (?:been )?(?:provided|given))\b",
    re.I,
)
_ENCLOSED_RE = re.compile(
    r"\b(?:enclosed|attached|annexed|annexure|herewith|appended)\b|\bcop(?:y|ies)\b[^.]{0,40}\b(?:provided|furnished|supplied|given)\b",
    re.I,
)
_NO_REPLY_RE = re.compile(
    r"^\W*(?:no reply|not replied|nil reply|no information furnished|n\.?\s?a\.?|-+)\W*$|\bno reply\b", re.I
)
_ABBREVIATION_RE = re.compile(r"\b(No|Nos|Rs|Sr|Dr|Mr|Mrs|Smt|Shri|Sh|Dt|Ref|Encl|Annex|Vol)\.(?=\s)")
_ABBR_MARK = "․"


def _stem(word: str) -> str:
    return word[:6] if len(word) > 6 else re.sub(r"s$", "", word)


def key_stems(text: str) -> List[str]:
    words = re.findall(r"[a-z][a-z-]{2,}", text.lower())
    return list(dict.fromkeys(_stem(w.replace("-", "")) for w in words if w not in _STOP_WORDS))


def _normalize(text: str) -> str:
    text = re.sub(r"\r\n?", "\n", text)
    text = re.sub(r"[ \t\f\v]+", " ", text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _collect_markers(text: str, pattern: "re.Pattern[str]") -> List[Tuple[int, int, int]]:
    return [(int(m.group(1)), m.start(), m.end()) for m in pattern.finditer(text)]


def _sequential_chain(markers: List[Tuple[int, int, int]]) -> List[Tuple[int, int, int]]:
    chain, expected = [], 1
    for marker in markers:
        if marker[0] == expected:
            chain.append(marker)
            expected += 1
    return chain


def _slice_chain(text: str, chain: List[Tuple[int, int, int]]) -> List[Tuple[int, str]]:
    out = []
    for i, (num, _start, content_start) in enumerate(chain):
        end = chain[i + 1][1] if i + 1 < len(chain) else len(text)
        # Drop the punctuation left after a label such as "Point No. 3:" or "Query 2 –".
        out.append((num, re.sub(r"^[\s:.)\-–—]+", "", text[content_start:end]).strip()))
    return out


def _to_item(index: int, text: str) -> Dict[str, Any]:
    clean = re.sub(r"\s+", " ", text).strip()
    return {
        "index": index,
        "text": clean,
        "stems": key_stems(clean),
        "asksForDocument": bool(_COPY_RE.search(clean))
        or (bool(_DOCUMENT_HEAD_RE.search(clean)) and not _NON_DOCUMENT_LEAD_RE.search(clean)),
        "isFinancial": bool(_FINANCIAL_RE.search(clean)),
    }


def extract_requested_items(application_text: str) -> List[Dict[str, Any]]:
    text = _normalize(application_text)
    chain = _sequential_chain(_collect_markers(text, _NUMBER_MARKER_RE))
    if len(chain) >= 2:
        items = []
        for num, body in _slice_chain(text, chain):
            footer = _FOOTER_RE.search(body)
            trimmed = (body[: footer.start()] if footer else body)
            trimmed = re.split(r"\n\s*\n", trimmed)[0]
            item = _to_item(num, trimmed[:400])
            if len(item["text"]) >= 8:
                items.append(item)
        return items
    return [_to_item(i + 1, seg["text"]) for i, seg in enumerate(s for s in segment_request(text) if s["kind"] == "rti")]


def _split_sentences(text: str) -> List[str]:
    protected = _ABBREVIATION_RE.sub(lambda m: m.group(1) + _ABBR_MARK, text)
    parts = re.split(r"(?<=[.?!।])\s+|\n+", protected)
    out = []
    for part in parts:
        sentence = part.replace(_ABBR_MARK, ".").strip()
        if len(re.sub(r"[\W_]", "", sentence)) >= 3:
            out.append(sentence)
    return out


def _split_reply(response_text: str) -> Tuple[List[Dict[str, Any]], bool]:
    text = _normalize(response_text)
    chain = _sequential_chain(_collect_markers(text, _POINT_LABEL_RE))
    if len(chain) < 2:
        chain = _sequential_chain(_collect_markers(text, _NUMBER_MARKER_RE))
    if len(chain) >= 2:
        units = []
        for num, body in _slice_chain(text, chain):
            footer = re.search(r"\n\s*\n|\b(?:Yours (?:faithfully|sincerely)|First Appellate Authority (?:is|:))", body, re.I)
            kept = body[: footer.start()] if footer and footer.start() > 40 else body
            clean = re.sub(r"\s+", " ", kept).strip()
            units.append({"num": num, "text": clean, "stems": set(key_stems(clean))})
        return units, True
    return [{"num": None, "text": s, "stems": set(key_stems(s))} for s in _split_sentences(text)], False


def _overlap(item: Dict[str, Any], unit: Dict[str, Any]) -> Tuple[int, float]:
    if not item["stems"]:
        return 0, 0.0
    hits = sum(1 for s in item["stems"] if s in unit["stems"])
    return hits, hits / len(item["stems"])


def _is_match(item: Dict[str, Any], unit: Dict[str, Any]) -> bool:
    hits, score = _overlap(item, unit)
    min_hits = 2 if len(item["stems"]) >= 4 else 1
    return hits >= min_hits and score >= 0.3


def _excerpt(text: str, max_len: int = 260) -> str:
    clean = re.sub(r"\s+", " ", text).strip()
    if len(clean) <= max_len:
        return clean
    cut = clean[:max_len]
    return cut[: max(cut.rfind(" "), max_len - 40)] + "…"


def _has_substance(text: str) -> bool:
    return len(re.sub(r"\s+", " ", text).strip()) >= 30 or bool(re.search(r"\d", text))


def _assessed(assessment: str, summary: str, reason: str, exemption: Optional[str] = None) -> Dict[str, Any]:
    out = {"assessment": assessment, "responseSummary": summary, "reason": reason}
    if exemption:
        out["exemptionCited"] = exemption
    return out


def assess_passage(item: Dict[str, Any], passage: str) -> Dict[str, Any]:
    lower = passage.lower()
    if _NO_REPLY_RE.search(lower):
        return _assessed("missing", "Not addressed", "The reply leaves this point unanswered.")
    if _REFUSAL_RE.search(lower):
        section = _EXEMPTION_RE.search(passage)
        if section:
            exemption = "Section " + re.sub(r"\s+", "", section.group(1))
            return _assessed("refused", f"Refused under {exemption}", f"The PIO declined this point, citing {exemption}.", exemption)
        return _assessed(
            "refused",
            "Refused without a stated exemption",
            "The PIO declined this point without citing a section of the Act that permits it.",
        )
    if _REFERRAL_RE.search(lower):
        return _assessed("follow_up", "Referred to another office", "The reply points to another office instead of answering this point.")
    if _NOT_HELD_RE.search(lower):
        return _assessed("missing", "Stated as not available", "The PIO says this record is not available or not held.")
    if item["asksForDocument"]:
        if _NOT_ENCLOSED_RE.search(lower):
            return _assessed("missing", "Not enclosed", "The requested copy was not enclosed.")
        if _ENCLOSED_RE.search(lower):
            if _PARTIAL_RE.search(lower):
                return _assessed("incomplete", "Partly enclosed", "Only some of the requested copies were enclosed.")
            return _assessed("answered", "Copy enclosed", "The reply says the copy is enclosed. Check that it is in the bundle.")
        if _PARTIAL_RE.search(lower):
            return _assessed("incomplete", "Partly provided", "Only part of the requested record was provided.")
        return _assessed(
            "missing",
            "Not enclosed",
            "The reply mentions this record but does not say a copy is enclosed."
            if _has_substance(passage)
            else "The reply does not enclose the requested copy.",
        )
    if _PARTIAL_RE.search(lower):
        has_figures = any(a["amountInr"] >= 1000 for a in find_amounts(passage))
        return _assessed(
            "incomplete",
            "Partial figures provided" if has_figures else "Partial information provided",
            "The reply gives only part of the information or promises the rest later.",
        )
    if _NOT_ENCLOSED_RE.search(lower):
        return _assessed("missing", "Not provided", "The reply says this was not provided.")
    if item["isFinancial"]:
        amount = next((a for a in find_amounts(passage) if a["amountInr"] >= 1000), None)
        if amount:
            return _assessed("answered", format_inr_compact(amount["amountInr"]), "A figure was given for this point.")
        if not re.search(r"\d", passage):
            return _assessed("incomplete", "No figures given", "This point asked for amounts, but no figures were given.")
    if _has_substance(passage):
        return _assessed("answered", "Provided", "The reply addresses this point.")
    return _assessed("incomplete", "Unclear reply", "The reply to this point is too brief to tell whether it is answered.")


def _find_passage(
    item: Dict[str, Any],
    units: List[Dict[str, Any]],
    point_wise: bool,
    trust_numbers: bool,
    items: List[Dict[str, Any]],
) -> Optional[str]:
    if point_wise and trust_numbers:
        same = next((u for u in units if u["num"] == item["index"]), None)
        if same:
            return same["text"]
    best_index, best_score = -1, 0.0
    for i, unit in enumerate(units):
        if not _is_match(item, unit):
            continue
        _hits, score = _overlap(item, unit)
        if score > best_score:
            best_index, best_score = i, score
    if best_index == -1:
        return None
    best = units[best_index]
    if point_wise:
        return best["text"]
    nxt = units[best_index + 1] if best_index + 1 < len(units) else None
    if nxt and len(nxt["text"]) < 200:
        claimed = any(other is not item and _is_match(other, nxt) for other in items)
        if not claimed and _overlap(item, nxt)[1] <= best_score:
            return f"{best['text']} {nxt['text']}"
    return best["text"]


def _add_days(iso: str, days: int) -> str:
    return (date.fromisoformat(iso) + timedelta(days=days)).isoformat()


def _diff_days(from_iso: str, to_iso: str) -> int:
    return (date.fromisoformat(to_iso) - date.fromisoformat(from_iso)).days


def _summarize(counts: Dict[str, int], total: int) -> str:
    parts = [f"{counts['answered']} of {total} point{'' if total == 1 else 's'} answered"]
    if counts["incomplete"]:
        parts.append(f"{counts['incomplete']} incomplete")
    if counts["missing"]:
        parts.append(f"{counts['missing']} missing")
    if counts["follow_up"]:
        parts.append(f"{counts['follow_up']} need{'s' if counts['follow_up'] == 1 else ''} follow-up")
    if counts["refused"]:
        parts.append(f"{counts['refused']} refused")
    return ", ".join(parts) + "."


# ---------------------------------------------------------------------------
# Appeal grounds (appealGrounds.ts)
# ---------------------------------------------------------------------------


def _ground_for_item(item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    base = {"itemIndex": item["index"], "question": item["question"]}
    if item.get("responseExcerpt"):
        base["responseExcerpt"] = item["responseExcerpt"]
    assessment = item["assessment"]
    not_available = item["responseSummary"] == "Stated as not available"
    if assessment == "missing":
        if item["asksForDocument"]:
            return {
                **base,
                "id": f"missing_document-{item['index']}",
                "kind": "missing_document",
                "title": "Requested document not provided",
                "explanation": (
                    "The PIO says this record is not available. If the record should exist (for example, it is required by "
                    "the rules for this work), you may ask for a proper search or a clear written statement."
                    if not_available
                    else "A copy of this document was asked for, but the reply does not appear to enclose it."
                ),
                "provision": "Sections 2(j) and 7(1)",
                "remedy": "direct the PIO to provide certified copies of the requested document",
                "suggested": True,
            }
        return {
            **base,
            "id": f"unanswered-{item['index']}",
            "kind": "unanswered",
            "title": "Question not answered",
            "explanation": (
                "The PIO says this information is not available. If it should be held by this office, you may ask for a "
                "proper search or a clear written statement."
                if not_available
                else "The reply does not appear to address this point."
            ),
            "provision": "Section 7(1)",
            "remedy": "direct the PIO to furnish the information sought on this point",
            "suggested": True,
        }
    if assessment == "incomplete":
        return {
            **base,
            "id": f"partial-{item['index']}",
            "kind": "partial",
            "title": "Partial disclosure",
            "explanation": f"{item['reason']} You may ask for the remaining information.",
            "provision": "Section 7(1)",
            "remedy": "direct the PIO to furnish the complete information on this point",
            "suggested": True,
        }
    if assessment == "refused":
        exemption = item.get("exemptionCited")
        if not exemption:
            return {
                **base,
                "id": f"unexplained_refusal-{item['index']}",
                "kind": "unexplained_refusal",
                "title": "Refusal without stated reasons",
                "explanation": (
                    "The reply declines this point without citing a provision of the Act. A PIO who rejects a request must "
                    "give the reasons and the exemption relied on."
                ),
                "provision": "Sections 7(1) and 7(8)(i)",
                "remedy": "direct the PIO to furnish the information, or to state the specific exemption and reasons for refusal",
                "suggested": True,
            }
        return {
            **base,
            "id": f"exemption_claimed-{item['index']}",
            "kind": "exemption_claimed",
            "title": f"Exemption claimed ({exemption})",
            "explanation": (
                f"The PIO cited {exemption}. Include this ground only if you believe the exemption does not apply, that "
                "larger public interest favours disclosure, or that the non-exempt part can be separated and given."
            ),
            "provision": f"{exemption}, Sections 8(2) and 10",
            "remedy": "examine whether the exemption applies and direct disclosure of the information, or of the part that is not exempt",
            "suggested": False,
        }
    if assessment == "follow_up":
        return {
            **base,
            "id": f"referred-{item['index']}",
            "kind": "referred",
            "title": "Referred elsewhere instead of transferred",
            "explanation": (
                "The reply points to another office for this point. When another public authority holds the information, "
                "the PIO should transfer that part of the application within 5 days rather than ask you to apply again."
            ),
            "provision": "Section 6(3)",
            "remedy": "direct the PIO to furnish the information or transfer this point to the public authority that holds it, under intimation to the appellant",
            "suggested": True,
        }
    return None


def build_appeal_grounds(
    items: List[Dict[str, Any]], is_likely_unrelated: bool, days_late: int, due_date: Optional[str], received_on: str
) -> List[Dict[str, Any]]:
    grounds: List[Dict[str, Any]] = []
    if days_late > 0:
        grounds.append({
            "id": "late_response-0",
            "kind": "late_response",
            "title": "Reply received after the 30-day limit",
            "explanation": (
                f"The reply was received on {received_on}, {days_late} day(s) after the statutory due date"
                f"{f' of {due_date}' if due_date else ''}. Information supplied after the time limit is to be provided free of charge."
            ),
            "provision": "Sections 7(1) and 7(6)",
            "remedy": "direct that the information be supplied free of charge",
            "suggested": True,
        })
    if is_likely_unrelated:
        grounds.append({
            "id": "unrelated-0",
            "kind": "unrelated",
            "title": "Reply does not relate to the information sought",
            "explanation": (
                "Very few of the subjects in your application appear anywhere in the reply. Check that this is the right "
                "reply; if it is, it may not address your request."
            ),
            "provision": "Section 7(1)",
            "remedy": "direct the PIO to furnish the information actually sought in the application",
            "suggested": True,
        })
    for item in items:
        ground = _ground_for_item(item)
        if ground:
            grounds.append(ground)
    return grounds


def analyze_response(
    application_text: str,
    response_text: str,
    received_on: str,
    filed_on: Optional[str] = None,
    due_date: Optional[str] = None,
) -> Dict[str, Any]:
    requested = extract_requested_items(application_text)
    units, point_wise = _split_reply(response_text)
    numbered = sum(1 for u in units if u["num"] is not None)
    trust_numbers = point_wise and numbered >= min(2, len(requested)) and numbered <= len(requested) + 2

    items: List[Dict[str, Any]] = []
    for item in requested:
        passage = _find_passage(item, units, point_wise, trust_numbers, requested)
        if passage is None:
            items.append({
                "index": item["index"],
                "question": item["text"],
                "responseSummary": "Not addressed",
                "assessment": "missing",
                "reason": "The reply does not appear to address this point.",
                "asksForDocument": item["asksForDocument"],
            })
            continue
        items.append({
            "index": item["index"],
            "question": item["text"],
            "responseExcerpt": _excerpt(passage),
            "asksForDocument": item["asksForDocument"],
            **assess_passage(item, passage),
        })

    counts = {"answered": 0, "incomplete": 0, "missing": 0, "follow_up": 0, "refused": 0}
    for item in items:
        counts[item["assessment"]] += 1

    all_stems = list(dict.fromkeys(s for i in requested for s in i["stems"]))
    reply_stems = set(key_stems(response_text))
    relevance = sum(1 for s in all_stems if s in reply_stems) / len(all_stems) if all_stems else 0.0
    is_likely_unrelated = len(all_stems) >= 3 and len(response_text.strip()) >= 80 and relevance < 0.2

    effective_due = due_date or (_add_days(filed_on, 30) if filed_on else None)
    days_late = max(0, _diff_days(effective_due, received_on)) if effective_due else 0

    result: Dict[str, Any] = {
        "items": items,
        "counts": counts,
        "relevance": round(relevance * 100) / 100,
        "isLikelyUnrelated": is_likely_unrelated,
        "pointWise": point_wise,
        "grounds": build_appeal_grounds(items, is_likely_unrelated, days_late, effective_due, received_on),
        "appealDeadline": _add_days(received_on, 30),
        "daysLate": days_late,
        "summary": _summarize(counts, len(items))
        if items
        else "No numbered points or record requests were found in the original application.",
    }
    financials = extract_financials(response_text, items)
    if financials:
        result["financials"] = financials
    return result
