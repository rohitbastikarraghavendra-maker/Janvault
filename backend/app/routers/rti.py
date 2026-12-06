from __future__ import annotations

import json
import random
import uuid
from datetime import date, timedelta
from typing import List, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Document, Payment, RTIRecord, StatusHistory, User
from ..schemas import (
    AnalyzeRequestIn,
    ApplicantUpdateIn,
    DocumentCreateIn,
    DraftGenerateIn,
    DraftTranslateIn,
    DraftUpdateIn,
    AppealCheckIn,
    AppealCheckItemSchema,
    FileAppealIn,
    FirstAppealIn,
    PaymentSimulateIn,
    QualityCheckItemSchema,
    RTIRequestOut,
    SubmitRequestIn,
    ValidateDraftIn,
)
from ..services import sarvam
from ..services.ai_draft import draft_with_optional_llm
from ..services.demo_translations import TRANSLATION_UNAVAILABLE_MESSAGE, stored_translation
from ..services.appeal_checks import appeal_deadline, check_first_appeal
from ..services.rules import (
    analyze_intent,
    detect_language,
    evaluate_suitability,
    generate_first_appeal_draft,
    get_authority_by_id,
    match_authorities,
    run_quality_checks,
    script_language,
)

router = APIRouter(prefix="/api/rti", tags=["rti"])


def _today_iso() -> str:
    return date.today().isoformat()


def _add_days_iso(iso_str: str, days: int) -> str:
    return (date.fromisoformat(iso_str) + timedelta(days=days)).isoformat()


def _serialize_record(record: RTIRecord) -> RTIRequestOut:
    intent = json.loads(record.intent_json)
    suitability = json.loads(record.suitability_json)
    authority_match = json.loads(record.authority_match_json) if record.authority_match_json else None
    quality_checks = json.loads(record.quality_checks_json)

    applicant = None
    if record.user:
        applicant = {
            "name": record.user.name,
            "email": record.user.email,
            "mobile": record.user.mobile,
            "otpVerified": record.user.otp_verified,
            "isBplExempt": record.user.is_bpl_exempt,
        }

    documents = [
        {
            "id": d.id,
            "name": d.filename,
            "sizeBytes": d.size_bytes,
            "category": d.category,
            "uploadedAt": d.uploaded_at,
            "purpose": d.purpose,
        }
        for d in record.documents
    ]

    latest_payment = record.payments[-1] if record.payments else None
    payment = (
        {
            "amountInr": latest_payment.amount_inr,
            "status": latest_payment.status,
            "transactionRef": latest_payment.transaction_ref,
            "paidAt": latest_payment.paid_at,
        }
        if latest_payment
        else None
    )

    timeline = [
        {
            "id": ev.id,
            "label": ev.label,
            "detail": ev.detail,
            "date": ev.event_date,
            "kind": ev.kind,
        }
        for ev in record.status_history
    ]

    return RTIRequestOut(
        id=record.id,
        registrationNumber=record.registration_number,
        rawQuestion=record.raw_question,
        inputLanguage=record.input_language,
        englishQuestion=record.english_question,
        translationStatus=record.translation_status,
        intent=intent,
        suitability=suitability,
        authorityMatch=authority_match,
        selectedAuthorityId=record.authority_id,
        draftText=record.draft_text,
        draftSummary=record.draft_summary,
        qualityChecks=quality_checks,
        applicant=applicant,
        documents=documents,
        payment=payment,
        status=record.status,  # type: ignore[arg-type]
        nextAction=record.next_action,
        createdAt=record.created_at,
        filedAt=record.filed_at,
        dueDate=record.due_date,
        timeline=timeline,
        firstAppealDraft=record.first_appeal_draft,
        draftLanguage=record.draft_language or "en",
        englishDraftText=record.english_draft_text,
        response=json.loads(record.response_json) if record.response_json else None,
        appealFiling=json.loads(record.appeal_filing_json) if record.appeal_filing_json else None,
    )


def _analysis_text(record: RTIRecord) -> str:
    """English text used by the rules engine (translation when the input was Hindi / Kannada)."""
    return record.english_question or record.raw_question


def _prepare_english_question(text: str) -> Tuple[Optional[str], str]:
    """Returns (english_question, translation_status). The rules engine reads English only, so a
    Hindi / Kannada question that cannot be translated is refused with 503 rather than misrouted."""
    source = script_language(text)
    if source == "en":
        return None, "not_needed"
    translated: Optional[str] = None
    if sarvam.is_configured():
        try:
            translated = sarvam.translate(text, source, "en").strip() or None
        except (sarvam.SarvamError, sarvam.SarvamNotConfiguredError):
            translated = None
    translated = translated or stored_translation(text)
    if not translated:
        raise HTTPException(status_code=503, detail=TRANSLATION_UNAVAILABLE_MESSAGE)
    return translated, "translated"


def _is_english_draft(record: RTIRecord) -> bool:
    return (record.draft_language or "en") == "en"


READING_COPY_MESSAGE = (
    "This is a reading copy of your application. The application is filed in English: "
    "switch the draft to English to edit it."
)


def _english_draft_source(record: RTIRecord) -> str:
    """The English letter behind the current draft (itself, unless it is a translation)."""
    if _is_english_draft(record):
        return record.draft_text
    return record.english_draft_text or record.draft_text


def _get_record_or_404(db: Session, rti_id: int) -> RTIRecord:
    record = db.query(RTIRecord).filter(RTIRecord.id == rti_id).first()
    if not record:
        raise HTTPException(status_code=404, detail=f"RTI request #{rti_id} not found.")
    return record


@router.get("", response_model=List[RTIRequestOut])
def list_rtis(db: Session = Depends(get_db)) -> List[RTIRequestOut]:
    records = db.query(RTIRecord).order_by(RTIRecord.id.desc()).all()
    return [_serialize_record(r) for r in records]


@router.get("/{rti_id}", response_model=RTIRequestOut)
def get_rti(rti_id: int, db: Session = Depends(get_db)) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    return _serialize_record(record)


@router.post("/analyze", response_model=RTIRequestOut)
def analyze_question(payload: AnalyzeRequestIn, db: Session = Depends(get_db)) -> RTIRequestOut:
    trimmed = payload.raw_question.strip()
    if not trimmed:
        raise HTTPException(status_code=400, detail="Question must not be empty.")

    today_iso = _today_iso()
    english_question, translation_status = _prepare_english_question(trimmed)
    analysis_text = english_question or trimmed
    input_language = payload.input_language or script_language(trimmed)

    intent = analyze_intent(analysis_text)
    intent["language"] = detect_language(trimmed)
    suitability = evaluate_suitability(analysis_text, intent)
    # For mixed requests, route only the RTI part; the grievance part goes elsewhere.
    match_text = (
        suitability.get("rtiPortion") or analysis_text
        if suitability["route"] == "mixed"
        else analysis_text
    )
    if match_text != analysis_text:
        intent["subject"] = analyze_intent(match_text)["subject"]
    authority_match = match_authorities(match_text, intent)
    selected_authority_id = authority_match["recommended"]["id"]
    if suitability["isSuitable"]:
        next_action = "Review authority match"
    elif suitability["route"] == "mixed":
        next_action = "Remove grievance part"
    else:
        next_action = "Review grievance guidance"
    draft = draft_with_optional_llm(
        raw_question=match_text,
        intent=intent,
        authority_id=selected_authority_id,
        effective_date=today_iso,
    )
    quality_checks = run_quality_checks(selected_authority_id, intent, draft["draftText"])

    if payload.existing_request_id is not None:
        existing = db.query(RTIRecord).filter(RTIRecord.id == payload.existing_request_id).first()
        if existing and existing.status == "DRAFT":
            existing.raw_question = trimmed
            existing.input_language = input_language
            existing.english_question = english_question
            existing.translation_status = translation_status
            existing.intent_json = json.dumps(intent)
            existing.suitability_json = json.dumps(suitability)
            existing.authority_match_json = json.dumps(authority_match)
            existing.authority_id = selected_authority_id
            existing.draft_text = draft["draftText"]
            existing.draft_summary = draft["draftSummary"]
            existing.draft_language = "en"
            existing.english_draft_text = None
            existing.quality_checks_json = json.dumps(quality_checks)
            existing.next_action = next_action
            db.commit()
            db.refresh(existing)
            return _serialize_record(existing)

    record = RTIRecord(
        raw_question=trimmed,
        input_language=input_language,
        english_question=english_question,
        translation_status=translation_status,
        intent_json=json.dumps(intent),
        suitability_json=json.dumps(suitability),
        authority_match_json=json.dumps(authority_match),
        authority_id=selected_authority_id,
        draft_text=draft["draftText"],
        draft_summary=draft["draftSummary"],
        draft_language="en",
        quality_checks_json=json.dumps(quality_checks),
        status="DRAFT",
        next_action=next_action,
        created_at=today_iso,
    )
    db.add(record)
    db.flush()

    db.add(
        StatusHistory(
            id=f"created-{record.id}-{uuid.uuid4().hex[:6]}",
            rti_id=record.id,
            label="Request Created",
            detail=f"Analyzed question ({intent['language'].upper()}) under {intent['level']} jurisdiction.",
            kind="info",
            event_date=today_iso,
        )
    )
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.post("/{rti_id}/draft", response_model=RTIRequestOut)
def generate_draft_endpoint(
    rti_id: int, payload: DraftGenerateIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    authority_id = payload.authority_id or record.authority_id
    if authority_id and not get_authority_by_id(authority_id):
        raise HTTPException(status_code=400, detail=f"Unknown authority ID: {authority_id}")

    intent = json.loads(record.intent_json)
    applicant_name = record.user.name if record.user else "Demo Applicant"
    draft = draft_with_optional_llm(
        raw_question=_analysis_text(record),
        intent=intent,
        authority_id=authority_id,
        applicant_name=applicant_name,
        effective_date=_today_iso(),
        regenerate=payload.regenerate,
        # Regenerate cycles from the English source, even when a translated draft is showing.
        current_draft_text=_english_draft_source(record),
    )
    checks = run_quality_checks(authority_id, intent, draft["draftText"])

    record.authority_id = authority_id
    record.draft_text = draft["draftText"]
    record.draft_summary = draft["draftSummary"]
    record.draft_language = "en"
    record.english_draft_text = None
    record.quality_checks_json = json.dumps(checks)
    record.next_action = "Continue to filing"
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.put("/{rti_id}/draft", response_model=RTIRequestOut)
def update_draft_endpoint(
    rti_id: int, payload: DraftUpdateIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    if not _is_english_draft(record):
        raise HTTPException(status_code=409, detail=READING_COPY_MESSAGE)
    intent = json.loads(record.intent_json)
    checks = run_quality_checks(record.authority_id, intent, payload.draftText)
    all_passed = all(c["passed"] for c in checks)

    record.draft_text = payload.draftText
    record.english_draft_text = None
    record.quality_checks_json = json.dumps(checks)
    if record.status == "READY_TO_FILE" and not all_passed:
        record.status = "DRAFT"
    record.next_action = "Continue to filing" if all_passed else "Remove offensive or garbled text"
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.post("/{rti_id}/draft/translate", response_model=RTIRequestOut)
def translate_draft_endpoint(
    rti_id: int, payload: DraftTranslateIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    english_source = _english_draft_source(record)
    if payload.language == "en":
        draft_text = english_source
    else:
        try:
            draft_text = sarvam.translate_long(english_source, "en", payload.language)
        except sarvam.SarvamNotConfiguredError as exc:
            raise HTTPException(status_code=503, detail=str(exc))
        except sarvam.SarvamError as exc:
            raise HTTPException(status_code=502, detail=str(exc))
        if not draft_text.strip():
            raise HTTPException(status_code=502, detail="The translation service returned an empty draft.")

    intent = json.loads(record.intent_json)
    # Checks always run on the English application, which is what gets filed.
    checks = run_quality_checks(record.authority_id, intent, english_source)
    all_passed = all(c["passed"] for c in checks)
    record.draft_text = draft_text
    record.draft_language = payload.language
    record.english_draft_text = None if payload.language == "en" else english_source
    record.quality_checks_json = json.dumps(checks)
    if record.status == "READY_TO_FILE" and not all_passed:
        record.status = "DRAFT"
    record.next_action = "Continue to filing" if all_passed else "Remove offensive or garbled text"
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.post("/{rti_id}/validate", response_model=List[QualityCheckItemSchema])
def validate_draft_endpoint(
    rti_id: int, payload: ValidateDraftIn, db: Session = Depends(get_db)
) -> List[QualityCheckItemSchema]:
    record = _get_record_or_404(db, rti_id)
    intent = json.loads(record.intent_json)
    # The application is checked in English; a Hindi / Kannada draft is only a reading copy.
    if _is_english_draft(record):
        text_to_check = payload.draftText if payload.draftText is not None else record.draft_text
        record.draft_text = text_to_check
    else:
        text_to_check = _english_draft_source(record)
    checks = run_quality_checks(record.authority_id, intent, text_to_check)

    record.quality_checks_json = json.dumps(checks)
    db.commit()
    return [QualityCheckItemSchema(**c) for c in checks]


@router.post("/{rti_id}/ready", response_model=RTIRequestOut)
def mark_ready_endpoint(rti_id: int, db: Session = Depends(get_db)) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    intent = json.loads(record.intent_json)
    checks = run_quality_checks(record.authority_id, intent, _english_draft_source(record))
    if not all(c["passed"] for c in checks):
        raise HTTPException(
            status_code=400, detail="Remove offensive words or garbled text from the draft before filing."
        )
    record.quality_checks_json = json.dumps(checks)
    if record.status == "DRAFT":
        record.status = "READY_TO_FILE"
    record.next_action = "Complete applicant details"
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.put("/{rti_id}/applicant", response_model=RTIRequestOut)
def save_applicant_endpoint(
    rti_id: int, payload: ApplicantUpdateIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    if payload.otp.strip() != "123456":
        raise HTTPException(status_code=400, detail="Invalid OTP. Please enter demo OTP 123456.")

    record = _get_record_or_404(db, rti_id)
    if record.user:
        record.user.name = payload.name.strip()
        record.user.email = payload.email.strip()
        record.user.mobile = payload.mobile.strip()
        record.user.otp_verified = True
        record.user.is_bpl_exempt = payload.isBplExempt
    else:
        user = User(
            name=payload.name.strip(),
            email=payload.email.strip(),
            mobile=payload.mobile.strip(),
            otp_verified=True,
            is_bpl_exempt=payload.isBplExempt,
        )
        db.add(user)
        db.flush()
        record.user_id = user.id

    record.next_action = "Attach supporting documents or pay fee"
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.post("/{rti_id}/documents", response_model=RTIRequestOut)
def add_document_endpoint(
    rti_id: int, payload: DocumentCreateIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    doc = Document(
        id=f"doc-{uuid.uuid4().hex[:10]}",
        rti_id=record.id,
        filename=payload.name,
        size_bytes=payload.sizeBytes,
        category=payload.category,
        storage_url=f"local://{payload.name}",
        uploaded_at=_today_iso(),
        purpose=payload.purpose,
    )
    db.add(doc)
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.delete("/{rti_id}/documents/{doc_id}", response_model=RTIRequestOut)
def remove_document_endpoint(
    rti_id: int, doc_id: str, db: Session = Depends(get_db)
) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    doc = db.query(Document).filter(Document.id == doc_id, Document.rti_id == rti_id).first()
    if doc:
        db.delete(doc)
        db.commit()
        db.refresh(record)
    return _serialize_record(record)


@router.post("/{rti_id}/payment", response_model=RTIRequestOut)
def process_payment_endpoint(
    rti_id: int, payload: PaymentSimulateIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    is_bpl = bool(record.user and record.user.is_bpl_exempt)
    amount = 0 if is_bpl else 10
    today_iso = _today_iso()

    if payload.simulateResult == "SUCCESS":
        payment = Payment(
            rti_id=record.id,
            amount_inr=amount,
            status="SUCCESS",
            transaction_ref=f"TXN-API-{record.id:03d}-{random.randint(1000, 9999)}",
            paid_at=today_iso,
        )
        record.next_action = "Review and submit application"
    else:
        payment = Payment(
            rti_id=record.id,
            amount_inr=amount,
            status="FAILED",
        )
        record.next_action = "Retry simulated ₹10 payment"

    db.add(payment)
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.post("/{rti_id}/submit", response_model=RTIRequestOut)
def submit_rti_endpoint(
    rti_id: int, payload: SubmitRequestIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    if not payload.confirmed:
        raise HTTPException(
            status_code=400, detail="Please confirm the accuracy declaration before submitting."
        )

    record = _get_record_or_404(db, rti_id)
    if not record.user or not record.user.otp_verified:
        raise HTTPException(
            status_code=400, detail="Applicant OTP verification is required before submission."
        )
    latest_payment = record.payments[-1] if record.payments else None
    if not latest_payment or latest_payment.status != "SUCCESS":
        raise HTTPException(
            status_code=400, detail="Statutory fee payment must succeed before submission."
        )

    today_iso = _today_iso()
    due_iso = _add_days_iso(today_iso, 30)
    reg_no = record.registration_number or f"RTI/{today_iso[:4]}/{record.id:05d}"
    auth = get_authority_by_id(record.authority_id)
    auth_name = auth["name"] if auth else "Public Authority"

    record.registration_number = reg_no
    record.status = "SUBMITTED"
    record.filed_at = today_iso
    record.due_date = due_iso
    record.next_action = "Track 30-day statutory deadline"

    db.add(
        StatusHistory(
            id=f"submitted-{record.id}-{uuid.uuid4().hex[:6]}",
            rti_id=record.id,
            label=f"Application Submitted ({reg_no})",
            detail=f"Filed electronically with {auth_name}. Statutory 30-day response window expires on {due_iso}.",
            kind="success",
            event_date=today_iso,
        )
    )
    db.commit()
    db.refresh(record)
    return _serialize_record(record)


@router.post("/{rti_id}/appeal", response_model=RTIRequestOut)
def save_appeal_endpoint(
    rti_id: int, payload: FirstAppealIn, db: Session = Depends(get_db)
) -> RTIRequestOut:
    record = _get_record_or_404(db, rti_id)
    if record.appeal_filing_json:
        raise HTTPException(status_code=409, detail="This First Appeal has already been filed and can no longer be changed.")
    today_iso = _today_iso()

    if not payload.firstAppealDraft.strip():
        intent = json.loads(record.intent_json)
        applicant_name = record.user.name if record.user else "Demo Applicant"
        draft = generate_first_appeal_draft(
            authority_id=record.authority_id,
            registration_number=record.registration_number,
            subject=intent.get("subject", _analysis_text(record)),
            filed_at=record.filed_at or record.created_at,
            due_date=record.due_date or today_iso,
            applicant_name=applicant_name,
            effective_date_label=today_iso,
        )
    else:
        draft = payload.firstAppealDraft

    record.first_appeal_draft = draft
    record.status = "APPEAL_PREPARED"
    record.next_action = "Submit or download Section 19(1) First Appeal"

    has_appeal_event = any(ev.id.startswith(f"appeal-{record.id}") for ev in record.status_history)
    if not has_appeal_event:
        db.add(
            StatusHistory(
                id=f"appeal-{record.id}-{uuid.uuid4().hex[:6]}",
                rti_id=record.id,
                label="Section 19(1) First Appeal Prepared",
                detail="First Appeal draft saved for submission to the First Appellate Authority.",
                kind="warning",
                event_date=today_iso,
            )
        )

    db.commit()
    db.refresh(record)
    return _serialize_record(record)


def _appeal_checks(record: RTIRecord, appeal_text: str) -> List[dict]:
    response = json.loads(record.response_json) if record.response_json else None
    return check_first_appeal(
        appeal_text,
        record.registration_number,
        appeal_deadline(record.due_date, response),
        _today_iso(),
    )


@router.post("/{rti_id}/appeal/check", response_model=List[AppealCheckItemSchema])
def check_appeal_endpoint(
    rti_id: int, payload: AppealCheckIn, db: Session = Depends(get_db)
) -> List[AppealCheckItemSchema]:
    """Pre-filing review of the First Appeal (the saved draft unless text is sent)."""
    record = _get_record_or_404(db, rti_id)
    text = payload.appealText if payload.appealText is not None else (record.first_appeal_draft or "")
    return [AppealCheckItemSchema(**c) for c in _appeal_checks(record, text)]


@router.post("/{rti_id}/appeal/file", response_model=RTIRequestOut)
def file_appeal_endpoint(rti_id: int, payload: FileAppealIn, db: Session = Depends(get_db)) -> RTIRequestOut:
    """Files the saved First Appeal with the First Appellate Authority (simulated)."""
    record = _get_record_or_404(db, rti_id)
    if not payload.confirmed:
        raise HTTPException(status_code=400, detail="Please confirm the appeal before filing it.")
    if record.appeal_filing_json:
        raise HTTPException(status_code=409, detail="This First Appeal has already been filed.")
    if not (record.first_appeal_draft or "").strip():
        raise HTTPException(status_code=400, detail="Save the First Appeal before filing it.")
    failed = [c["title"] for c in _appeal_checks(record, record.first_appeal_draft) if c["blocking"] and not c["passed"]]
    if failed:
        raise HTTPException(status_code=400, detail="Fix the appeal before filing: " + "; ".join(failed) + ".")

    today_iso = _today_iso()
    reference = f"FA/{today_iso[:4]}/{record.id:05d}"
    decision_due = _add_days_iso(today_iso, 30)
    auth = get_authority_by_id(record.authority_id)
    faa = auth["faaTitle"] if auth else "the First Appellate Authority"
    record.appeal_filing_json = json.dumps(
        {
            "reference": reference,
            "filedAt": today_iso,
            "decisionDueBy": decision_due,
            "basis": "reply" if record.response_json else "deemed_refusal",
        }
    )
    record.status = "APPEAL_FILED"
    record.next_action = "Await the First Appellate Authority's decision"
    db.add(
        StatusHistory(
            id=f"appeal-filed-{record.id}-{uuid.uuid4().hex[:6]}",
            rti_id=record.id,
            label=f"First Appeal Filed ({reference})",
            detail=(
                f"Filed with {faa}. A decision is due within 30 days (by {decision_due}), or 45 days with "
                "written reasons, under Section 19(6). If there is no decision, a second appeal lies with the "
                "Information Commission under Section 19(3)."
            ),
            kind="success",
            event_date=today_iso,
        )
    )
    db.commit()
    db.refresh(record)
    return _serialize_record(record)
