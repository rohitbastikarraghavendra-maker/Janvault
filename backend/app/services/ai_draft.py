from __future__ import annotations

import os
from typing import Any, Dict, Optional

import httpx

from .rules import generate_next_section6_draft, generate_section6_draft, get_authority_by_id


def draft_with_optional_llm(
    raw_question: str,
    intent: Dict[str, Any],
    authority_id: Optional[str],
    applicant_name: str = "Demo Applicant",
    effective_date: Optional[str] = None,
    regenerate: bool = False,
    current_draft_text: Optional[str] = None,
) -> Dict[str, str]:
    """
    Uses OPENAI_API_KEY or GEMINI_API_KEY to refine a Section 6 RTI draft when configured.
    Falls back deterministically to the Section 6 template engine otherwise.
    """
    fallback = (
        generate_next_section6_draft(
            raw_question=raw_question,
            intent=intent,
            authority_id=authority_id,
            current_draft_text=current_draft_text or "",
            applicant_name=applicant_name,
            effective_date=effective_date,
        )
        if regenerate
        else generate_section6_draft(
            raw_question=raw_question,
            intent=intent,
            authority_id=authority_id,
            applicant_name=applicant_name,
            effective_date=effective_date,
        )
    )

    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()

    if not openai_key and not gemini_key:
        return fallback

    auth = get_authority_by_id(authority_id)
    authority_name = auth["name"] if auth else "the Public Authority"
    prompt = (
        "Draft a concise, formal Indian RTI Section 6 application (under 2800 characters) "
        f"addressed to the PIO of {authority_name}. "
        f"Citizen question: {raw_question}. "
        f"Subject: {intent.get('subject')}. Period: {intent.get('period') or 'relevant period'}. "
        "Include numbered questions seeking official records, budgets, or approvals, "
        "mention the statutory Rs. 10 fee and 30-day Section 7(1) timeline."
    )

    try:
        if openai_key:
            resp = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {openai_key}"},
                json={
                    "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.2,
                },
                timeout=12.0,
            )
            resp.raise_for_status()
            text = resp.json()["choices"][0]["message"]["content"].strip()
            if 120 <= len(text) <= 3000:
                return {"draftText": text, "draftSummary": fallback["draftSummary"]}

        if gemini_key:
            model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
            resp = httpx.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                params={"key": gemini_key},
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=12.0,
            )
            resp.raise_for_status()
            candidates = resp.json().get("candidates", [])
            if candidates:
                text = candidates[0]["content"]["parts"][0]["text"].strip()
                if 120 <= len(text) <= 3000:
                    return {"draftText": text, "draftSummary": fallback["draftSummary"]}
    except Exception:
        # Always degrade gracefully to deterministic template output
        return fallback

    return fallback
