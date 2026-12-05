from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    mobile: Mapped[str] = mapped_column(String(20), nullable=False)
    otp_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_bpl_exempt: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    rti_records: Mapped[List["RTIRecord"]] = relationship("RTIRecord", back_populates="user")


class RTIRecord(Base):
    __tablename__ = "rti_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    registration_number: Mapped[Optional[str]] = mapped_column(String(40), unique=True, nullable=True)
    raw_question: Mapped[str] = mapped_column(Text, nullable=False)
    input_language: Mapped[Optional[str]] = mapped_column(String(8), nullable=True)
    english_question: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    translation_status: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    intent_json: Mapped[str] = mapped_column(Text, nullable=False)
    suitability_json: Mapped[str] = mapped_column(Text, nullable=False)
    authority_match_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    authority_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    draft_text: Mapped[str] = mapped_column(Text, nullable=False)
    draft_summary: Mapped[str] = mapped_column(Text, nullable=False)
    quality_checks_json: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="DRAFT", nullable=False)
    next_action: Mapped[str] = mapped_column(String(255), default="Review authority match", nullable=False)
    created_at: Mapped[str] = mapped_column(String(20), nullable=False)
    filed_at: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    due_date: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    first_appeal_draft: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    draft_language: Mapped[Optional[str]] = mapped_column(String(8), nullable=True)
    english_draft_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # PIO reply and its analysis (items 9-11), stored as JSON
    response_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    appeal_filing_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    user: Mapped[Optional[User]] = relationship("User", back_populates="rti_records")
    documents: Mapped[List["Document"]] = relationship(
        "Document", back_populates="rti", cascade="all, delete-orphan"
    )
    payments: Mapped[List["Payment"]] = relationship(
        "Payment", back_populates="rti", cascade="all, delete-orphan"
    )
    status_history: Mapped[List["StatusHistory"]] = relationship(
        "StatusHistory", back_populates="rti", cascade="all, delete-orphan"
    )


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    rti_id: Mapped[int] = mapped_column(Integer, ForeignKey("rti_records.id", ondelete="CASCADE"), nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    storage_url: Mapped[str] = mapped_column(String(500), nullable=False)
    uploaded_at: Mapped[str] = mapped_column(String(20), nullable=False)
    purpose: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    rti: Mapped[RTIRecord] = relationship("RTIRecord", back_populates="documents")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    rti_id: Mapped[int] = mapped_column(Integer, ForeignKey("rti_records.id", ondelete="CASCADE"), nullable=False)
    amount_inr: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    transaction_ref: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    paid_at: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)

    rti: Mapped[RTIRecord] = relationship("RTIRecord", back_populates="payments")


class StatusHistory(Base):
    __tablename__ = "status_history"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    rti_id: Mapped[int] = mapped_column(Integer, ForeignKey("rti_records.id", ondelete="CASCADE"), nullable=False)
    label: Mapped[str] = mapped_column(String(255), nullable=False)
    detail: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    event_date: Mapped[str] = mapped_column(String(20), nullable=False)

    rti: Mapped[RTIRecord] = relationship("RTIRecord", back_populates="status_history")
