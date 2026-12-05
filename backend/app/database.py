import os
from typing import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

raw_db_url = os.getenv("DATABASE_URL", "sqlite:///./rti_navigator.db").strip()
if raw_db_url.startswith("postgres://"):
    raw_db_url = raw_db_url.replace("postgres://", "postgresql://", 1)

DATABASE_URL = raw_db_url

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, future=True)


class Base(DeclarativeBase):
    pass


# Columns added after the first release. create_all() does not alter existing tables,
# so add them to databases created by earlier versions.
_ADDED_COLUMNS = {
    "rti_records": {
        "input_language": "VARCHAR(8)",
        "english_question": "TEXT",
        "translation_status": "VARCHAR(20)",
        "draft_language": "VARCHAR(8)",
        "english_draft_text": "TEXT",
        "response_json": "TEXT",
        "appeal_filing_json": "TEXT",
    },
    "documents": {
        "purpose": "VARCHAR(64)",
    },
}


def ensure_schema(bind=None) -> None:
    target = bind or engine
    inspector = inspect(target)
    with target.begin() as conn:
        for table, columns in _ADDED_COLUMNS.items():
            if not inspector.has_table(table):
                continue
            existing = {col["name"] for col in inspector.get_columns(table)}
            for name, sql_type in columns.items():
                if name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {sql_type}"))


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
