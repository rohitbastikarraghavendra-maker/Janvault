"""Pre-filing checks for a Section 19(1) First Appeal (keep in sync with appealChecker.ts).

Blocking checks must pass before the appeal can be filed. The time limit is advisory:
Section 19(1) lets the First Appellate Authority admit a late appeal for sufficient cause.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from .rules import review_draft_content

_FAA_RE = re.compile(r"first\s+appellate\s+authority", re.IGNORECASE)
_PLACEHOLDER_ADDRESS = "add the address of the office"
_GROUNDS_RE = re.compile(r"grounds?\s+(?:of|for)\s+(?:the\s+)?appeal", re.IGNORECASE)
_SECTION_RE = re.compile(r"section\s*\d", re.IGNORECASE)
_RELIEF_RE = re.compile(
    r"relief|prayer|\bdirect\s+the\s+(?:concerned\s+)?(?:c|s)?(?:pio|public\s+information\s+officer)",
    re.IGNORECASE,
)
_APPLICATION_RE = re.compile(r"application\s+(?:dated|filed|no\.?|number)|date\s+of\s+filing", re.IGNORECASE)

MIN_APPEAL_CHARS = 200
_REFERENCE_CODE_RE = re.compile(r"[A-Za-z0-9.-]+(?:/[A-Za-z0-9.-]+)+")
# Names of the uploaded reply, such as "reply.pdf", are not garbled text either.
_FILE_NAME_RE = re.compile(r"[\w.-]+\.(?:pdf|docx?|jpe?g|png|txt)\b", re.IGNORECASE)


def appeal_deadline(due_date: Optional[str], response: Optional[Dict[str, Any]]) -> Optional[str]:
    """Last day to appeal: 30 days from the reply, or from the date a reply was due (deemed refusal)."""
    if response and response.get("analysis", {}).get("appealDeadline"):
        return response["analysis"]["appealDeadline"]
    if not due_date:
        return None
    from datetime import date, timedelta

    return (date.fromisoformat(due_date) + timedelta(days=30)).isoformat()


def check_first_appeal(
    appeal_text: str,
    registration_number: Optional[str],
    deadline: Optional[str],
    today: str,
) -> List[Dict[str, Any]]:
    text = appeal_text.strip()
    lower = text.lower()

    addressed = bool(_FAA_RE.search(text)) and _PLACEHOLDER_ADDRESS not in lower
    cites_application = (
        registration_number.lower() in lower if registration_number else bool(_APPLICATION_RE.search(text))
    )
    has_grounds = bool(_GROUNDS_RE.search(text)) and bool(_SECTION_RE.search(text))
    has_relief = bool(_RELIEF_RE.search(text))
    # Registration / file numbers such as MCB/R/2026/00088 are not garbled text.
    review = review_draft_content(_REFERENCE_CODE_RE.sub("reference", _FILE_NAME_RE.sub("document", text)))
    readable = len(text) >= MIN_APPEAL_CHARS and not review["offensiveTerms"] and not review["gibberishToken"]
    on_time = deadline is None or today <= deadline

    if review["offensiveTerms"]:
        content_hint = "Remove offensive or abusive words (" + ", ".join(f'"{t}"' for t in review["offensiveTerms"]) + ")."
    elif review["gibberishToken"]:
        content_hint = f'Remove garbled or meaningless text ("{review["gibberishToken"]}").'
    else:
        content_hint = "The appeal is too short. Rebuild it from the grounds, or explain what was not provided."

    return [
        {
            "id": "addressed",
            "title": "Addressed to the First Appellate Authority",
            "description": "A first appeal goes to the officer senior to the PIO in the same public authority.",
            "passed": addressed,
            "blocking": True,
            "fixHint": None
            if addressed
            else "Address the appeal to the First Appellate Authority of the department, with its office address.",
        },
        {
            "id": "application",
            "title": "Identifies your RTI application",
            "description": "Cites the registration number (or the date) of the application being appealed.",
            "passed": cites_application,
            "blocking": True,
            "fixHint": None
            if cites_application
            else (
                f"Mention the registration number {registration_number}."
                if registration_number
                else "Mention when the application was filed and its registration number, if any."
            ),
        },
        {
            "id": "grounds",
            "title": "States the grounds of appeal",
            "description": "Explains what was wrong with the reply (or the lack of one) and cites the RTI Act.",
            "passed": has_grounds,
            "blocking": True,
            "fixHint": None
            if has_grounds
            else "Add a \"Grounds of Appeal\" section that cites the relevant Section of the RTI Act.",
        },
        {
            "id": "relief",
            "title": "States the relief sought",
            "description": "Asks the First Appellate Authority for a specific order, such as directing the PIO to provide the information.",
            "passed": has_relief,
            "blocking": True,
            "fixHint": None
            if has_relief
            else "Add a \"Relief / Prayer Sought\" section, e.g. direct the PIO to provide the information free of charge.",
        },
        {
            "id": "content",
            "title": "Polite and readable",
            "description": "Free of abusive words and garbled text, and long enough to be understood.",
            "passed": readable,
            "blocking": True,
            "fixHint": None if readable else content_hint,
        },
        {
            "id": "timeliness",
            "title": "Within 30 days",
            "description": (
                f"Section 19(1): file within 30 days — by {deadline}."
                if deadline
                else "Section 19(1): file within 30 days of the reply, or of the date a reply was due."
            ),
            "passed": on_time,
            "blocking": False,
            "fixHint": None
            if on_time
            else (
                f"The 30-day period ended on {deadline}. You can still file: add a short paragraph explaining "
                "the delay, because the First Appellate Authority may admit a late appeal for sufficient cause."
            ),
        },
    ]
