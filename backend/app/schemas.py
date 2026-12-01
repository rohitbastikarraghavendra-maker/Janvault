from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class IntentSignalsSchema(BaseModel):
    subject: str
    level: Literal["Central", "State", "Unknown"]
    stateName: Optional[str] = None
    language: Literal["en", "hi", "mixed"]
    period: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    isActionOrRepairRequest: bool = False


class GrievanceGuidanceSchema(BaseModel):
    portalName: str
    portalUrl: str
    reframeSuggestion: str


class SuitabilityResultSchema(BaseModel):
    isSuitable: bool
    route: Literal["rti", "grievance"]
    headline: str
    explanation: str
    grievanceGuidance: Optional[GrievanceGuidanceSchema] = None


class AuthorityCandidateSchema(BaseModel):
    id: str
    name: str
    level: Literal["Central", "State"]
    stateName: Optional[str] = None
    pioTitle: str
    pioAddress: str
    faaTitle: str
    description: str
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
    status: Literal["DRAFT", "READY_TO_FILE", "SUBMITTED", "OVERDUE", "APPEAL_PREPARED"]
    nextAction: str
    createdAt: str
    filedAt: Optional[str] = None
    dueDate: Optional[str] = None
    timeline: List[StatusEventSchema] = Field(default_factory=list)
    firstAppealDraft: Optional[str] = None


class AnalyzeRequestIn(BaseModel):
    raw_question: str = Field(..., min_length=1)
    existing_request_id: Optional[int] = None


class DraftGenerateIn(BaseModel):
    authority_id: Optional[str] = None
    regenerate: bool = False


class DraftUpdateIn(BaseModel):
    draftText: str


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


class PaymentSimulateIn(BaseModel):
    simulateResult: Literal["SUCCESS", "FAILED"]


class SubmitRequestIn(BaseModel):
    confirmed: bool


class FirstAppealIn(BaseModel):
    firstAppealDraft: str
