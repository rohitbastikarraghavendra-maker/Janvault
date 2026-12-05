from datetime import date
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class IntentSignalsSchema(BaseModel):
    subject: str
    level: Literal["Central", "State", "Unknown"]
    stateName: Optional[str] = None
    language: Literal["en", "hi", "kn", "mixed"]
    period: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    isActionOrRepairRequest: bool = False


InputLanguage = Literal["en", "hi", "kn"]


class GrievanceContactSchema(BaseModel):
    authorityName: str
    ministry: str
    department: str
    level: Literal["Central", "State"]


class GrievanceGuidanceSchema(BaseModel):
    portalName: str
    portalUrl: str
    reframeSuggestion: str
    contact: Optional[GrievanceContactSchema] = None


class RequestSegmentSchema(BaseModel):
    text: str
    kind: Literal["rti", "grievance", "context"]
    signals: List[str] = Field(default_factory=list)


class SuitabilityResultSchema(BaseModel):
    isSuitable: bool
    route: Literal["rti", "grievance", "mixed"]
    headline: str
    explanation: str
    grievanceGuidance: Optional[GrievanceGuidanceSchema] = None
    segments: Optional[List[RequestSegmentSchema]] = None
    rtiPortion: Optional[str] = None
    grievancePortion: Optional[str] = None


class AuthorityCandidateSchema(BaseModel):
    id: str
    name: str
    level: Literal["Central", "State"]
    stateName: Optional[str] = None
    pioTitle: str
    pioAddress: str
    faaTitle: str
    description: str
    # Defaults keep records stored before these fields existed readable.
    ministry: str = ""
    department: str = ""
    score: int
    confidenceLabel: Literal["HIGH CONFIDENCE", "MODERATE CONFIDENCE", "LOW CONFIDENCE"]
    rationale: str


class ClarifyingOptionSchema(BaseModel):
    label: str
    authorityId: str


class ClarifyingQuestionSchema(BaseModel):
    prompt: str
    options: List[ClarifyingOptionSchema]


class AuthorityMatchResultSchema(BaseModel):
    recommended: AuthorityCandidateSchema
    alternatives: List[AuthorityCandidateSchema] = Field(default_factory=list)
    clarifyingQuestion: Optional[ClarifyingQuestionSchema] = None
    whyThisAuthority: str


class QualityCheckItemSchema(BaseModel):
    id: Literal["authority", "jurisdiction", "information", "specificity", "char_limit"]
    title: str
    description: str
    passed: bool
    fixHint: Optional[str] = None


class ApplicantDetailsSchema(BaseModel):
    name: str
    email: str
    mobile: str
    otpVerified: bool
    isBplExempt: Optional[bool] = False


class RTIDocumentSchema(BaseModel):
    id: str
    name: str
    sizeBytes: int
    category: Literal["BPL_PROOF", "ANNEXURE"]
    uploadedAt: str
    purpose: Optional[str] = None


class RTIPaymentSchema(BaseModel):
    amountInr: Literal[10, 0]
    status: Literal["PENDING", "SUCCESS", "FAILED"]
    transactionRef: Optional[str] = None
    paidAt: Optional[str] = None


class StatusEventSchema(BaseModel):
    id: str
    label: str
    detail: str
    date: str
    kind: Literal["info", "success", "warning", "danger"]


class RTIRequestOut(BaseModel):
    id: int
    registrationNumber: Optional[str] = None
    rawQuestion: str
    inputLanguage: Optional[InputLanguage] = None
    englishQuestion: Optional[str] = None
    translationStatus: Optional[Literal["not_needed", "translated", "unavailable"]] = None
    intent: IntentSignalsSchema
    suitability: SuitabilityResultSchema
    authorityMatch: Optional[AuthorityMatchResultSchema] = None
    selectedAuthorityId: Optional[str] = None
    draftText: str
    draftSummary: str
    qualityChecks: List[QualityCheckItemSchema]
    applicant: Optional[ApplicantDetailsSchema] = None
    documents: List[RTIDocumentSchema] = Field(default_factory=list)
    payment: Optional[RTIPaymentSchema] = None
    status: Literal[
        "DRAFT", "READY_TO_FILE", "SUBMITTED", "OVERDUE", "RESPONSE_RECEIVED", "APPEAL_PREPARED", "APPEAL_FILED"
    ]
    nextAction: str
    createdAt: str
    filedAt: Optional[str] = None
    dueDate: Optional[str] = None
    timeline: List[StatusEventSchema] = Field(default_factory=list)
    firstAppealDraft: Optional[str] = None
    draftLanguage: Optional[InputLanguage] = None
    englishDraftText: Optional[str] = None
    response: Optional["RTIResponseRecordSchema"] = None
    appealFiling: Optional["AppealFilingSchema"] = None


class RTIResponseRecordSchema(BaseModel):
    fileName: str
    receivedOn: str
    pageCount: Optional[int] = None
    text: str
    language: InputLanguage
    englishText: Optional[str] = None
    translationStatus: Literal["not_needed", "translated", "unavailable"]
    # Shape documented in frontend/src/types/rti.ts → ResponseAnalysis
    analysis: Dict[str, Any]
    analyzedAt: str


# Replies and applications longer than this are almost certainly not a single document.
MAX_DOCUMENT_TEXT_CHARS = 200_000


class AppealFilingSchema(BaseModel):
    reference: str
    filedAt: str
    decisionDueBy: str
    basis: Literal["deemed_refusal", "reply"]


class AppealCheckIn(BaseModel):
    appealText: Optional[str] = Field(default=None, max_length=20_000)


class AppealCheckItemSchema(BaseModel):
    id: Literal["addressed", "application", "grounds", "relief", "content", "timeliness"]
    title: str
    description: str
    passed: bool
    blocking: bool
    fixHint: Optional[str] = None


class FileAppealIn(BaseModel):
    confirmed: bool


class RecordResponseIn(BaseModel):
    fileName: str = Field(default="Pasted reply", max_length=255)
    receivedOn: date
    text: str = Field(..., min_length=1, max_length=MAX_DOCUMENT_TEXT_CHARS)
    pageCount: Optional[int] = Field(default=None, ge=1, le=10_000)


class ImportFiledRequestIn(BaseModel):
    applicationText: str = Field(..., min_length=1, max_length=MAX_DOCUMENT_TEXT_CHARS)
    filedOn: date
    registrationNumber: Optional[str] = Field(default=None, max_length=40)
    fileName: Optional[str] = Field(default=None, max_length=255)


RTIRequestOut.model_rebuild()


class AnalyzeRequestIn(BaseModel):
    raw_question: str = Field(..., min_length=1)
    existing_request_id: Optional[int] = None
    input_language: Optional[InputLanguage] = None


class LanguageStatusOut(BaseModel):
    sarvamConfigured: bool


class TranscribeIn(BaseModel):
    audioBase64: str = Field(..., min_length=1)
    mimeType: str = "audio/webm"
    language: Optional[InputLanguage] = None


class TranscribeOut(BaseModel):
    transcript: str
    language: Optional[InputLanguage] = None


class TranslateIn(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    source: InputLanguage
    target: InputLanguage = "en"


class TranslateOut(BaseModel):
    translatedText: str


class DraftGenerateIn(BaseModel):
    authority_id: Optional[str] = None
    regenerate: bool = False


class DraftUpdateIn(BaseModel):
    draftText: str


class DraftTranslateIn(BaseModel):
    language: InputLanguage


class ValidateDraftIn(BaseModel):
    draftText: Optional[str] = None


class ApplicantUpdateIn(BaseModel):
    name: str
    email: str
    mobile: str
    otp: str
    isBplExempt: bool = False


class DocumentCreateIn(BaseModel):
    name: str
    sizeBytes: int
    category: Literal["BPL_PROOF", "ANNEXURE"]
    purpose: Optional[str] = Field(default=None, max_length=64)


class PaymentSimulateIn(BaseModel):
    simulateResult: Literal["SUCCESS", "FAILED"]


class SubmitRequestIn(BaseModel):
    confirmed: bool


class FirstAppealIn(BaseModel):
    firstAppealDraft: str
