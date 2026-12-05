"""The response engine as its own service: PIO replies, and RTIs filed outside the app.

Separate from the RTI filing service (/api/rti) so it can analyze a reply to any RTI.
"""

from __future__ import annotations

import json
import uuid
from typing import Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import RTIRecord, StatusHistory
from ..schemas import ImportFiledRequestIn, RecordResponseIn, RTIRequestOut
from ..services import sarvam
from ..services.response_analysis import analyze_response
from ..services.rules import analyze_intent, detect_language, evaluate_suitability, match_authorities, script_language
from .rti import _add_days_iso, _english_draft_source, _get_record_or_404, _serialize_record, _today_iso

router = APIRouter(prefix="/api/responses", tags=["responses"])


_REPLY_STATUSES = ("SUBMITTED", "OVERDUE", "RESPONSE_RECEIVED", "APPEAL_PREPARED", "APPEAL_FILED")


def _english_for_analysis(text: str) -> Tuple[str, Optional[str], str]:
    """Returns (language, english_text, translation_status); best effort, never raises."""
    language = script_language(text)
    if language == "en":
        return language, None, "not_needed"
    if not sarvam.is_configured():
        return language, None, "unavailable"
    try:
        translated = sarvam.translate_long(text, language, "en").strip()
    except (sarvam.SarvamError, sarvam.SarvamNotConfiguredError):
        return language, None, "unavailable"
    return (language, translated, "translated") if translated else (language, None, "unavailable")


def _require_meaningful_text(text: str, what: str) -> str:
    trimmed = text.strip()
    if len("".join(trimmed.split())) < 40:
        raise HTTPException(status_code=400, detail=f"The {what} text is too short to analyze. Upload the PDF or paste the full text.")
    return trimmed


@router.post("/import", response_model=RTIRequestOut)
def import_filed_request_endpoint(payload: ImportFiledRequestIn, db: Session = Depends(get_db)) -> RTIRequestOut:
    """Adds an RTI filed outside this app so its reply can be analyzed."""
    text = _require_meaningful_text(payload.applicationText, "application")
    filed_on = payload.filedOn.isoformat()
    today_iso = _today_iso()
    if filed_on > today_iso:
        raise HTTPException(status_code=400, detail="The filing date cannot be in the future.")

    language, english_text, translation_status = _english_for_analysis(text)
    analysis_text = english_text or text
    intent = analyze_intent(analysis_text)
    intent["language"] = detect_language(text)
    suitability = evaluate_suitability(analysis_text, intent)
    authority_match = match_authorities(analysis_text, intent)
    registration_number = (payload.registrationNumber or "").strip() or None
    if registration_number and db.query(RTIRecord).filter(RTIRecord.registration_number == registration_number).first():
        raise HTTPException(status_code=409, detail=f"An RTI with registration number {registration_number} already exists.")

    due_date = _add_days_iso(filed_on, 30)
    overdue = today_iso > due_date
    record = RTIRecord(
        registration_number=registration_number,
        raw_question=text,
        input_language=language,
        english_question=english_text,
        translation_status=translation_status,
        intent_json=json.dumps(intent),
        suitability_json=json.dumps(suitability),
        authority_match_json=json.dumps(authority_match),
        authority_id=authority_match["recommended"]["id"],
        draft_text=text,
        draft_summary="RTI application filed outside RTI Navigator"
        + (f" ({payload.fileName})" if payload.fileName else "")
        + ".",
        draft_language=language,
        english_draft_text=english_text,
        quality_checks_json="[]",
        status="OVERDUE" if overdue else "SUBMITTED",
        next_action="Upload the PIO reply",
        created_at=today_iso,
        filed_at=filed_on,
        due_date=due_date,
    )
    db.add(record)
    db.flush()
    db.add(
        StatusHistory(
            id=f"imported-{record.id}-{uuid.uuid4().hex[:6]}",
            rti_id=record.id,
            label="Application Imported" + (f" ({registration_number})" if registration_number else ""),
            detail=f"Filed on {filed_on} with {authority_match['recommended']['name']} (best match). Statutory reply due by {due_date}.",
            kind="info",
            event_date=filed_on,
        )
    )
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.post("/{rti_id}", response_model=RTIRequestOut)
def record_response_endpoint(
    rti_id: int, payload: RecordResponseIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    """Stores the PIO's reply and compares it with the filed application (items 9-11)."""
    record = _get_record_or_404(db, rti_id)
    if record.status not in _REPLY_STATUSES:
        raise HTTPException(status_code=400, detail="A reply can be recorded only after the application has been filed.")
    text = _require_meaningful_text(payload.text, "reply")
    received_on = payload.receivedOn.isoformat()
    if received_on > _today_iso():
        raise HTTPException(status_code=400, detail="The reply date cannot be in the future.")
    if record.filed_at and received_on < record.filed_at:
        raise HTTPException(status_code=400, detail="The reply cannot be dated before the application was filed.")

    language, english_text, translation_status = _english_for_analysis(text)
    analysis = analyze_response(
        application_text=_english_draft_source(record),
        response_text=english_text or text,
        received_on=received_on,
        filed_on=record.filed_at,
        due_date=record.due_date,
    )
    today_iso = _today_iso()
    record.response_json = json.dumps(
        {
            "fileName": payload.fileName.strip() or "Pasted reply",
            "receivedOn": received_on,
            "pageCount": payload.pageCount,
            "text": text,
            "language": language,
            "englishText": english_text,
            "translationStatus": translation_status,
            "analysis": analysis,
            "analyzedAt": today_iso,
        },
        ensure_ascii=False,
    )
    if record.status != "APPEAL_FILED":
        record.status = "RESPONSE_RECEIVED"
        # The deemed-refusal appeal no longer fits once a reply exists.
        record.first_appeal_draft = None
    suggested = sum(1 for g in analysis["grounds"] if g["suggested"])
    if record.status != "APPEAL_FILED":
        record.next_action = "Review possible appeal grounds" if suggested else "Check the reply and its documents"

    for ev in list(record.status_history):
        if ev.id.startswith(f"response-{record.id}-"):
            db.delete(ev)
    all_answered = analysis["counts"]["answered"] == len(analysis["items"])
    db.add(
        StatusHistory(
            id=f"response-{record.id}-{uuid.uuid4().hex[:6]}",
            rti_id=record.id,
            label="PIO Reply Received",
            detail=f"Reply dated {received_on} analyzed: {analysis['summary']}",
            kind="success" if all_answered else "warning",
            event_date=received_on,
        )
    )
    db.commit()
    db.refresh(record)
    return _serialize_record(record)
