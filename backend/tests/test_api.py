import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Use an isolated SQLite test database before importing app modules
TEST_DB_PATH = Path(__file__).parent / "test_rti.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402

test_engine = create_engine(
    f"sqlite:///{TEST_DB_PATH.as_posix()}",
    connect_args={"check_same_thread": False},
    future=True,
)
TestingSessionLocal = sessionmaker(
    bind=test_engine, autocommit=False, autoflush=False, future=True
)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


client = TestClient(app)


def test_health_and_docs():
    assert client.get("/health").status_code == 200
    assert client.get("/docs").status_code == 200


def test_analyze_all_four_examples():
    # Example 1: Union health spending -> MoHFW 92% with 0 close alternatives
    r1 = client.post(
        "/api/rti/analyze",
        json={"raw_question": "How much did the Ministry of Health spend on government hospitals in 2025?"},
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["intent"]["level"] == "Central"
    assert d1["suitability"]["isSuitable"] is True
    assert d1["authorityMatch"]["recommended"]["id"] == "mohfw"
    assert d1["authorityMatch"]["recommended"]["score"] == 92
    assert d1["authorityMatch"]["alternatives"] == []

    # Example 2: Medical device procurement -> triggers clarifying question (DGHS vs CDSCO)
    r2 = client.post(
        "/api/rti/analyze",
        json={
            "raw_question": "What approvals, procurement expenditure, and regulatory clearances were involved in the procurement of medical devices for Central Government hospitals in 2025?"
        },
    )
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["authorityMatch"]["clarifyingQuestion"] is not None
    alt_ids = {d2["authorityMatch"]["recommended"]["id"]} | {
        a["id"] for a in d2["authorityMatch"]["alternatives"]
    }
    assert {"dghs", "cdsco"}.issubset(alt_ids)

    # Example 3: Karnataka hospital spending -> State jurisdiction
    r3 = client.post(
        "/api/rti/analyze",
        json={
            "raw_question": "Provide the budget allocated and expenditure incurred by the Karnataka Department of Health and Family Welfare for district hospitals during 2024-25."
        },
    )
    assert r3.status_code == 200
    d3 = r3.json()
    assert d3["intent"]["level"] == "State"
    assert d3["intent"]["stateName"] == "Karnataka"
    assert d3["authorityMatch"]["recommended"]["id"] == "ka-health"

    # Example 4: Hindi broken streetlights -> Grievance redirect + reframe
    r4 = client.post(
        "/api/rti/analyze",
        json={
            "raw_question": "मेरे इलाके में पिछले तीन महीने से स्ट्रीट लाइटें खराब हैं। कई बार शिकायत करने के बाद भी नगर निगम ने उन्हें ठीक नहीं किया है। मैं इस समस्या का समाधान कैसे करवा सकता हूँ?"
        },
    )
    assert r4.status_code == 200
    d4 = r4.json()
    assert d4["intent"]["language"] == "hi"
    assert d4["suitability"]["isSuitable"] is False
    assert d4["suitability"]["route"] == "grievance"
    reframe = d4["suitability"]["grievanceGuidance"]["reframeSuggestion"]

    # Reframe in place
    r4_reframed = client.post(
        "/api/rti/analyze",
        json={"raw_question": reframe, "existing_request_id": d4["id"]},
    )
    assert r4_reframed.status_code == 200
    assert r4_reframed.json()["suitability"]["isSuitable"] is True

    # Random chatter / non-RTI text should be marked unsuitable
    r_bad = client.post("/api/rti/analyze", json={"raw_question": "hahaha you fool"})
    assert r_bad.status_code == 200
    assert r_bad.json()["suitability"]["isSuitable"] is False
    assert r_bad.json()["suitability"]["route"] == "rti"


def test_full_lifecycle_validation_and_submission():
    created = client.post(
        "/api/rti/analyze",
        json={"raw_question": "How much did the Ministry of Health spend on government hospitals in 2025?"},
    ).json()
    rti_id = created["id"]

    # Negative check: > 3000 characters fails char_limit check and blocks /ready
    oversized = created["draftText"] + "\n" + ("A" * 3001)
    checks_fail = client.post(
        f"/api/rti/{rti_id}/validate", json={"draftText": oversized}
    ).json()
    char_check = next(c for c in checks_fail if c["id"] == "char_limit")
    assert char_check["passed"] is False
    assert client.post(f"/api/rti/{rti_id}/ready").status_code == 400

    # Manipulated random text & mixed alphanumeric gibberish fail specificity validation
    for bad_text in (
        created["draftText"] + "\nSome random information blah.",
        created["draftText"].replace("during 2025.", "during 2024-25.2evgrqo4 hvtoii2iq4rhlviu 3g1oc"),
    ):
        checks_random = client.post(
            f"/api/rti/{rti_id}/validate", json={"draftText": bad_text}
        ).json()
        spec_check = next(c for c in checks_random if c["id"] == "specificity")
        assert spec_check["passed"] is False

    # Restore valid draft with regenerate=True producing a distinct variant and mark READY_TO_FILE
    regenerated = client.post(
        f"/api/rti/{rti_id}/draft", json={"authority_id": "mohfw", "regenerate": True}
    )
    assert regenerated.status_code == 200
    assert regenerated.json()["draftText"] != created["draftText"]
    ready = client.post(f"/api/rti/{rti_id}/ready")
    assert ready.status_code == 200
    assert ready.json()["status"] == "READY_TO_FILE"

    # Applicant OTP validation
    bad_otp = client.put(
        f"/api/rti/{rti_id}/applicant",
        json={
            "name": "Demo Applicant",
            "email": "demo@example.com",
            "mobile": "9999999999",
            "otp": "000000",
            "isBplExempt": False,
        },
    )
    assert bad_otp.status_code == 400

    good_otp = client.put(
        f"/api/rti/{rti_id}/applicant",
        json={
            "name": "Demo Applicant",
            "email": "demo@example.com",
            "mobile": "9999999999",
            "otp": "123456",
            "isBplExempt": False,
        },
    )
    assert good_otp.status_code == 200
    assert good_otp.json()["applicant"]["otpVerified"] is True

    # Document attach & remove
    with_doc = client.post(
        f"/api/rti/{rti_id}/documents",
        json={"name": "annexure.pdf", "sizeBytes": 2048, "category": "ANNEXURE"},
    )
    assert len(with_doc.json()["documents"]) == 1
    doc_id = with_doc.json()["documents"][0]["id"]
    without_doc = client.delete(f"/api/rti/{rti_id}/documents/{doc_id}")
    assert len(without_doc.json()["documents"]) == 0

    # Payment failure then success
    fail_pay = client.post(
        f"/api/rti/{rti_id}/payment", json={"simulateResult": "FAILED"}
    )
    assert fail_pay.json()["payment"]["status"] == "FAILED"
    assert (
        client.post(f"/api/rti/{rti_id}/submit", json={"confirmed": True}).status_code
        == 400
    )

    ok_pay = client.post(
        f"/api/rti/{rti_id}/payment", json={"simulateResult": "SUCCESS"}
    )
    assert ok_pay.json()["payment"]["status"] == "SUCCESS"
    assert ok_pay.json()["payment"]["amountInr"] == 10

    # Submit and verify list/detail + appeal
    submitted = client.post(f"/api/rti/{rti_id}/submit", json={"confirmed": True})
    assert submitted.status_code == 200
    sub_data = submitted.json()
    assert sub_data["status"] == "SUBMITTED"
    assert sub_data["registrationNumber"].startswith("RTI/")

    assert len(client.get("/api/rti").json()) == 1
    assert client.get(f"/api/rti/{rti_id}").json()["registrationNumber"] == sub_data["registrationNumber"]

    appeal = client.post(f"/api/rti/{rti_id}/appeal", json={"firstAppealDraft": ""})
    assert appeal.status_code == 200
    assert appeal.json()["status"] == "APPEAL_PREPARED"
    assert "Section 19(1)" in appeal.json()["firstAppealDraft"]
