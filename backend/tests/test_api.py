import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Use an isolated SQLite test database before importing app modules
TEST_DB_PATH = Path(__file__).parent / "test_rti.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
# Keep tests hermetic: never call Sarvam even if backend/.env has a real key.
os.environ["SARVAM_API_KEY"] = ""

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


MIXED_EN = (
    "The road outside my house in Ward 12, Bengaluru is broken and full of potholes, please fix it. "
    "Also provide the budget sanctioned and expenditure incurred on road repair in Ward 12 during 2024-25."
)
MIXED_KN = (
    "ನಮ್ಮ ಬಡಾವಣೆಯಲ್ಲಿ ಬೀದಿ ದೀಪಗಳು ಕೆಟ್ಟು ಹೋಗಿವೆ. "
    "2024-25 ರಲ್ಲಿ ನಮ್ಮ ವಾರ್ಡ್‌ನ ಬೀದಿ ದೀಪ ನಿರ್ವಹಣೆಗೆ ಮಾಡಿದ ವೆಚ್ಚದ ಮಾಹಿತಿ ನೀಡಿ."
)


def test_mixed_request_is_split_and_grievance_can_be_removed():
    r = client.post("/api/rti/analyze", json={"raw_question": MIXED_EN, "input_language": "en"})
    assert r.status_code == 200
    d = r.json()
    suit = d["suitability"]
    assert suit["route"] == "mixed"
    assert suit["isSuitable"] is False
    kinds = [seg["kind"] for seg in suit["segments"]]
    assert kinds == ["grievance", "rti"]
    assert "please fix it" in suit["grievancePortion"]
    assert suit["rtiPortion"].startswith("Also provide the budget")
    contact = suit["grievanceGuidance"]["contact"]
    assert contact["authorityName"].startswith("Municipal Corporation")
    assert contact["ministry"] and contact["department"]
    # The RTI part routes to the municipal body, not Karnataka Health (location-only match)
    assert d["authorityMatch"]["recommended"]["id"] == "municipal"
    assert d["nextAction"] == "Remove grievance part"

    # Removing the grievance part re-analyzes the same request as a clean RTI
    r2 = client.post(
        "/api/rti/analyze",
        json={"raw_question": suit["rtiPortion"], "existing_request_id": d["id"], "input_language": "en"},
    )
    d2 = r2.json()
    assert d2["id"] == d["id"]
    assert d2["suitability"]["route"] == "rti"
    assert d2["suitability"]["isSuitable"] is True


def test_kannada_input_without_translation_uses_builtin_vocabulary():
    r = client.post("/api/rti/analyze", json={"raw_question": MIXED_KN, "input_language": "kn"})
    d = r.json()
    assert d["intent"]["language"] == "kn"
    assert d["inputLanguage"] == "kn"
    assert d["translationStatus"] == "unavailable"
    assert d["englishQuestion"] is None
    assert d["suitability"]["route"] == "mixed"
    assert d["authorityMatch"]["recommended"]["id"] == "municipal"


def test_hindi_input_is_translated_to_english_when_sarvam_is_configured(monkeypatch):
    from app.services import sarvam

    calls = []

    def fake_translate(text, source, target="en"):
        calls.append((source, target))
        return "Provide the ration card application status and file notings for my ration card in Bengaluru."

    monkeypatch.setattr(sarvam, "is_configured", lambda: True)
    monkeypatch.setattr(sarvam, "translate", fake_translate)

    r = client.post(
        "/api/rti/analyze",
        json={"raw_question": "मेरे राशन कार्ड आवेदन की स्थिति और फाइल नोटिंग की जानकारी दें।", "input_language": "hi"},
    )
    d = r.json()
    assert calls == [("hi", "en")]
    assert d["translationStatus"] == "translated"
    assert d["englishQuestion"].startswith("Provide the ration card")
    assert d["intent"]["language"] == "hi"
    assert d["suitability"]["isSuitable"] is True
    rec = d["authorityMatch"]["recommended"]
    assert rec["id"] == "state-food"
    assert rec["department"] == "Department of Food, Civil Supplies and Consumer Affairs"


def test_new_authorities_route_by_topic():
    cases = {
        "Provide copies of FIR register entries and the investigation status for FIR No. 112/2025 at Jayanagar police station.": "state-police",
        "Provide my EPF claim status and the reasons for rejection of my PF claim filed in 2025.": "epfo",
        "Provide details of power cut hours and transformer repair records in my area during 2025.": "state-electricity",
    }
    for question, expected in cases.items():
        d = client.post("/api/rti/analyze", json={"raw_question": question}).json()
        assert d["authorityMatch"]["recommended"]["id"] == expected, question


def test_language_endpoints_require_key_and_proxy_to_sarvam(monkeypatch):
    import base64

    from app.services import sarvam

    assert client.get("/api/language/status").json() == {"sarvamConfigured": False}

    audio_b64 = base64.b64encode(b"fake-webm-bytes").decode()
    r = client.post("/api/language/transcribe", json={"audioBase64": audio_b64, "language": "kn"})
    assert r.status_code == 503
    assert "SARVAM_API_KEY" in r.json()["detail"]

    assert client.post("/api/language/transcribe", json={"audioBase64": "not base64!!"}).status_code == 400

    monkeypatch.setattr(sarvam, "_api_key", lambda: "test-key")
    seen = {}

    def fake_transcribe(audio, mime_type, language):
        seen.update(audio=audio, mime=mime_type, language=language)
        return {"transcript": "ಬೀದಿ ದೀಪ ಮಾಹಿತಿ ನೀಡಿ", "language": "kn"}

    monkeypatch.setattr(sarvam, "transcribe", fake_transcribe)
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target="en": f"[{source}->{target}] {text}")

    r = client.post(
        "/api/language/transcribe",
        json={"audioBase64": audio_b64, "mimeType": "audio/webm;codecs=opus", "language": "kn"},
    )
    assert r.status_code == 200
    assert r.json() == {"transcript": "ಬೀದಿ ದೀಪ ಮಾಹಿತಿ ನೀಡಿ", "language": "kn"}
    assert seen == {"audio": b"fake-webm-bytes", "mime": "audio/webm;codecs=opus", "language": "kn"}

    r = client.post("/api/language/translate", json={"text": "ನಮಸ್ಕಾರ", "source": "kn", "target": "en"})
    assert r.json() == {"translatedText": "[kn->en] ನಮಸ್ಕಾರ"}


def test_sarvam_client_sends_documented_fields(monkeypatch):
    from app.services import sarvam

    monkeypatch.setenv("SARVAM_API_KEY", "secret-key")
    captured = {}

    class FakeResponse:
        def __init__(self, body):
            self._body = body
            self.is_success = True
            self.status_code = 200

        def json(self):
            return self._body

    def fake_post(url, headers=None, data=None, files=None, json=None, timeout=None):
        captured[url.rsplit("/", 1)[-1]] = {"headers": headers, "data": data, "files": files, "json": json}
        if url.endswith("/translate"):
            return FakeResponse({"translated_text": "Provide streetlight expenditure.", "source_language_code": "kn-IN"})
        return FakeResponse({"transcript": "ಮಾಹಿತಿ ನೀಡಿ", "language_code": "kn-IN"})

    monkeypatch.setattr(sarvam.httpx, "post", fake_post)

    assert sarvam.translate("ಬೀದಿ ದೀಪ ವೆಚ್ಚ", "kn", "en") == "Provide streetlight expenditure."
    t = captured["translate"]
    assert t["headers"] == {"api-subscription-key": "secret-key"}
    assert t["json"]["source_language_code"] == "kn-IN"
    assert t["json"]["target_language_code"] == "en-IN"
    assert t["json"]["model"] == "sarvam-translate:v1"

    result = sarvam.transcribe(b"abc", "audio/webm;codecs=opus", "hi")
    s = captured["speech-to-text"]
    assert s["data"] == {"model": "saaras:v4", "mode": "transcribe", "language_code": "hi-IN"}
    assert s["files"]["file"] == ("speech.webm", b"abc", "audio/webm")
    assert result == {"transcript": "ಮಾಹಿತಿ ನೀಡಿ", "language": "kn"}


# ---------------------------------------------------------------------------
# Phase 2: document suggestions, structured drafts, translation, moderation
# ---------------------------------------------------------------------------


def test_draft_profiles_follow_the_kind_of_request():
    from app.services.rules import (
        DRAFT_TARGET_LENGTH,
        analyze_intent,
        generate_section6_draft,
        match_authorities,
        run_quality_checks,
    )

    cases = [
        ("Also provide the budget sanctioned and expenditure incurred on road repair in Ward 12 during 2024-25.",
         "Road repair in Ward 12", "The total budget sanctioned"),
        ("My ration card application has been pending for 6 months. Provide the status and file notings of my ration card application.",
         None, "current status of the application/claim"),
        ("Provide copies of FIR register entries and the investigation status for FIR No. 112/2025 at Jayanagar police station, Bengaluru.",
         None, "stage of investigation"),
    ]
    for question, subject, marker in cases:
        intent = analyze_intent(question)
        if subject:
            assert intent["subject"] == subject
        authority = match_authorities(question, intent)["recommended"]["id"]
        for variant in (0, 1, 2):
            draft = generate_section6_draft(question, intent, authority, variant=variant)
            assert len(draft["draftText"]) <= DRAFT_TARGET_LENGTH
            failed = [c["id"] for c in run_quality_checks(authority, intent, draft["draftText"]) if not c["passed"]]
            assert failed == [], (question, variant, failed)
        assert marker in generate_section6_draft(question, intent, authority)["draftText"]
    # "FIR No." must not be cut as a sentence end.
    assert "112/2025" in analyze_intent(cases[2][0])["subject"]


def test_regenerate_cycles_through_three_variants():
    r = client.post("/api/rti/analyze", json={"raw_question": "How much did the Ministry of Health spend on government hospitals in 2025?"})
    rti_id = r.json()["id"]
    seen = [r.json()["draftText"]]
    for _ in range(3):
        seen.append(client.post(f"/api/rti/{rti_id}/draft", json={"regenerate": True}).json()["draftText"])
    assert len(set(seen[:3])) == 3
    assert seen[3] == seen[0]


def test_offensive_language_is_blocked_at_intake_and_in_the_draft():
    r = client.post("/api/rti/analyze", json={"raw_question": "You bastard officers, provide the budget records for 2024."})
    s = r.json()["suitability"]
    assert s["isSuitable"] is False
    assert s["headline"] == "Please remove offensive language from your request."
    assert '"bastard"' in s["explanation"]

    ok = client.post("/api/rti/analyze", json={"raw_question": "How much did the Ministry of Health spend on government hospitals in 2025?"}).json()
    edited = ok["draftText"].replace("Date:", "Provide this f*ck information now.\nDate:")
    checks = client.put(f"/api/rti/{ok['id']}/draft", json={"draftText": edited}).json()["qualityChecks"]
    info = next(c for c in checks if c["id"] == "information")
    assert info["passed"] is False
    assert "f***" in info["fixHint"]


def test_gibberish_check_accepts_real_words_and_rejects_noise():
    from app.services.rules import review_draft_content

    assert review_draft_content("Some extra thoughts about streetlights and nights.") == {
        "offensiveTerms": [],
        "gibberishToken": None,
    }
    assert review_draft_content("Provide records xkcdqwvb now")["gibberishToken"] == "xkcdqwvb"
    assert review_draft_content("ಮಾಹಿತಿ ನೀಡಿ")["gibberishToken"] is None


def test_draft_translation_endpoint(monkeypatch):
    from app.services import sarvam

    r = client.post("/api/rti/analyze", json={"raw_question": "How much did the Ministry of Health spend on government hospitals in 2025?"})
    rti_id = r.json()["id"]
    english = r.json()["draftText"]
    assert r.json()["draftLanguage"] == "en"

    # Not configured → 503, draft unchanged
    resp = client.post(f"/api/rti/{rti_id}/draft/translate", json={"language": "hi"})
    assert resp.status_code == 503

    calls = []

    def fake_translate(text, source, target="en"):
        calls.append((source, target, len(text)))
        return "अनुवाद: " + text[:20]

    monkeypatch.setattr(sarvam, "_api_key", lambda: "test-key")
    monkeypatch.setattr(sarvam, "translate", fake_translate)

    d = client.post(f"/api/rti/{rti_id}/draft/translate", json={"language": "hi"}).json()
    assert d["draftLanguage"] == "hi"
    assert d["englishDraftText"] == english
    assert d["draftText"].startswith("अनुवाद")
    assert calls and all(src == "en" and tgt == "hi" and n <= sarvam.TRANSLATE_CHUNK_CHARS for src, tgt, n in calls)

    # Switching back restores the English letter without another call
    calls.clear()
    back = client.post(f"/api/rti/{rti_id}/draft/translate", json={"language": "en"}).json()
    assert back["draftText"] == english
    assert back["draftLanguage"] == "en"
    assert back["englishDraftText"] is None
    assert calls == []


def test_chunk_by_paragraph_keeps_chunks_under_limit():
    from app.services.sarvam import chunk_by_paragraph

    text = "\n\n".join(["A" * 700] * 5)
    chunks = chunk_by_paragraph(text)
    assert all(len(c) <= 1800 for c in chunks)
    assert "\n\n".join(chunks) == text


def test_document_purpose_is_saved():
    r = client.post("/api/rti/analyze", json={"raw_question": "How much did the Ministry of Health spend on government hospitals in 2025?"})
    rti_id = r.json()["id"]
    d = client.post(
        f"/api/rti/{rti_id}/documents",
        json={"name": "bpl.pdf", "sizeBytes": 2048, "category": "BPL_PROOF", "purpose": "bpl-proof"},
    ).json()
    assert d["documents"][0]["purpose"] == "bpl-proof"
