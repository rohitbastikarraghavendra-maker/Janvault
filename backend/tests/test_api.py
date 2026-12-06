import os
from datetime import date, timedelta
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

    # Only offensive words and garbled text are checked; length, wording and specificity are not.
    checks_ok = client.post(f"/api/rti/{rti_id}/validate", json={"draftText": created["draftText"]}).json()
    assert [c["id"] for c in checks_ok] == ["content"] and checks_ok[0]["passed"] is True
    long_but_clean = created["draftText"] + "\n" + "Please provide copies of the inspection reports for 2025. " * 60
    assert client.post(f"/api/rti/{rti_id}/validate", json={"draftText": long_but_clean}).json()[0]["passed"] is True

    # Garbled text fails the check and blocks /ready
    for bad_text in (
        created["draftText"] + "\n" + ("A" * 3001),
        created["draftText"] + "\nSome random information blah.",
        created["draftText"].replace("during 2025.", "during 2024-25.2evgrqo4 hvtoii2iq4rhlviu 3g1oc"),
    ):
        check = client.post(f"/api/rti/{rti_id}/validate", json={"draftText": bad_text}).json()[0]
        assert check["passed"] is False
        assert "garbled" in check["fixHint"]
    assert client.post(f"/api/rti/{rti_id}/ready").status_code == 400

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


def test_kannada_example_is_analyzed_from_its_english_translation():
    # Without SARVAM_API_KEY the built-in example uses its stored English translation.
    r = client.post("/api/rti/analyze", json={"raw_question": MIXED_KN, "input_language": "kn"})
    d = r.json()
    assert d["rawQuestion"] == MIXED_KN  # the citizen still sees their Kannada text
    assert d["intent"]["language"] == "kn"
    assert d["inputLanguage"] == "kn"
    assert d["translationStatus"] == "translated"
    assert d["englishQuestion"].startswith("The streetlights in our locality")
    assert d["suitability"]["route"] == "mixed"
    assert d["authorityMatch"]["recommended"]["id"] == "municipal"
    # The application is drafted in English only.
    assert not any("ಀ" <= ch <= "೿" for ch in d["draftText"])


def test_untranslatable_question_is_refused_instead_of_misrouted():
    r = client.post(
        "/api/rti/analyze",
        json={"raw_question": "ನಮ್ಮ ಗ್ರಾಮ ಪಂಚಾಯಿತಿಯ 2024-25 ರ ಖರ್ಚಿನ ವಿವರ ನೀಡಿ.", "input_language": "kn"},
    )
    assert r.status_code == 503
    assert "translated to English" in r.json()["detail"]


def test_every_topic_routes_to_its_own_department():
    """Requests outside health must not fall back to the Ministry of Health."""
    cases = {
        "Provide the list of MGNREGA works sanctioned in my gram panchayat and the wages paid in 2024-25.": "state-rdpr",
        "Provide the number of driving licence applications pending at the RTO in Mysuru.": "state-transport",
        "Provide copies of the inspection reports of the water treatment plant supplying drinking water to Ward 5.": "state-water",
        "Provide details of LPG subsidy paid to beneficiaries under Ujjwala Yojana in 2024.": "mopng",
        "Provide the answer key and cut-off marks for the UPSC civil services preliminary examination 2025.": "upsc",
        "Provide data on anganwadi centres functioning in Tumakuru district and funds released in 2024.": "state-wcd",
        "Provide the list of protected monuments in Hampi and conservation expenditure for 2024-25.": "asi",
        "Provide copies of the crop insurance claims rejected under PMFBY in 2024.": "agriculture",
        "Provide the list of trains cancelled at Mysuru station in 2025.": "railways",
        "Provide the passport application status records.": "mea",
        "Provide the number of teachers appointed in government schools in Kalaburagi in 2024.": "state-education",
    }
    for question, expected in cases.items():
        d = client.post("/api/rti/analyze", json={"raw_question": question}).json()
        assert d["authorityMatch"]["recommended"]["id"] == expected, question
    d = client.post("/api/rti/analyze", json={"raw_question": "Provide the list of trains cancelled at Mysuru station in 2025."}).json()
    assert d["intent"]["level"] == "Central"  # railways are Central wherever the station is
    d = client.post(
        "/api/rti/analyze", json={"raw_question": "How many passport applications are pending at the Bengaluru passport office?"}
    ).json()
    assert d["authorityMatch"]["recommended"]["id"] == "mea"
    assert d["intent"]["level"] == "Central"  # passports are Central even though Bengaluru is named
    assert d["authorityMatch"]["recommended"]["confidenceLabel"] != "LOW CONFIDENCE"


def test_unrecognised_department_is_not_guessed():
    d = client.post(
        "/api/rti/analyze", json={"raw_question": "Provide copies of the records of the meeting held on 12 March 2025."}
    ).json()
    rec = d["authorityMatch"]["recommended"]
    assert rec["id"] == "unidentified"
    assert rec["confidenceLabel"] == "LOW CONFIDENCE"
    assert d["authorityMatch"]["alternatives"] == []


def test_topic_scoring_prefers_the_most_specific_topic():
    from app.services.rules import rank_topics

    assert rank_topics("details of old age pension sanctioned")[0]["tag"] == "Social welfare"
    assert rank_topics("my pf withdrawal and pension claim")[0]["tag"] == "Provident fund"
    # The generic governance topic only wins when nothing else matches.
    assert rank_topics("rti application for drinking water supply records")[0]["tag"] == "Water resources"
    assert rank_topics("status of my rti application")[0]["tag"] == "Governance and public grievances"


def test_generated_frontend_registry_is_up_to_date():
    from scripts.export_registry import TS_PATH, render_ts

    assert TS_PATH.read_text(encoding="utf-8") == render_ts(), (
        "frontend/src/data/registry.generated.ts is stale: run `python -m scripts.export_registry` in backend/"
    )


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
    content = next(c for c in checks if c["id"] == "content")
    assert content["passed"] is False
    assert "f***" in content["fixHint"]


def test_gibberish_check_accepts_real_words_and_rejects_noise():
    from app.services.rules import review_draft_content

    assert review_draft_content("Some extra thoughts about streetlights and nights.") == {
        "offensiveTerms": [],
        "gibberishToken": None,
    }
    assert review_draft_content("Provide records xkcdqwvb now")["gibberishToken"] == "xkcdqwvb"
    assert review_draft_content("ಮಾಹಿತಿ ನೀಡಿ")["gibberishToken"] is None
    # Short all-capitals acronyms are not garbled text
    assert review_draft_content("Expenditure on CCTV cameras by BBMP and the PWD in 2024.")["gibberishToken"] is None
    assert review_draft_content("Provide the cctv records")["gibberishToken"] == "cctv"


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
    # The Hindi text is a reading copy: checks run on the English letter, and it cannot be edited.
    assert all(c["passed"] for c in d["qualityChecks"] if c["id"] != "jurisdiction")
    assert client.put(f"/api/rti/{rti_id}/draft", json={"draftText": "बदला हुआ"}).status_code == 409
    checks = client.post(f"/api/rti/{rti_id}/validate", json={"draftText": "बदला हुआ"}).json()
    assert all(c["passed"] for c in checks if c["id"] != "jurisdiction")
    assert client.get(f"/api/rti/{rti_id}").json()["draftText"].startswith("अनुवाद")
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


# ---------------------------------------------------------------------------
# Phase 3: reply analysis (9), evidence-backed appeals (10), financial dashboard (11)
# ---------------------------------------------------------------------------

import re as _re  # noqa: E402

_FIXTURES = (Path(__file__).parents[2] / "frontend/src/engine/__tests__/fixtures/responseFixtures.ts").read_text(
    encoding="utf-8"
)
ROAD_APPLICATION = _re.search(r"ROAD_APPLICATION = `(.*?)`;", _FIXTURES, _re.S).group(1)
ROAD_RESPONSE = _re.search(r"ROAD_RESPONSE = `(.*?)`;", _FIXTURES, _re.S).group(1)


def test_reply_analysis_matches_the_brief_example():
    from app.services.response_analysis import analyze_response

    a = analyze_response(ROAD_APPLICATION, ROAD_RESPONSE, "2026-02-12", filed_on="2026-01-02")
    assert [(i["assessment"], i["responseSummary"]) for i in a["items"]] == [
        ("answered", "₹48 lakh"),
        ("answered", "Provided"),
        ("missing", "Not enclosed"),
        ("missing", "Not addressed"),
        ("incomplete", "Partial figures provided"),
        ("follow_up", "Referred to another office"),
    ]
    metrics = {m["key"]: (m["amountInr"], m["source"]) for m in a["financials"]["metrics"]}
    assert metrics["sanctioned"] == (4800000, "stated")
    assert metrics["released"] == (4200000, "stated")
    assert metrics["expenditure"] == (3850000, "stated")
    assert metrics["remaining"] == (950000, "computed")
    assert {d["label"]: d["status"] for d in a["financials"]["documents"]}[
        "Quality inspection report for the road resurfacing work"
    ] == "Not provided"
    assert a["daysLate"] == 11 and a["appealDeadline"] == "2026-03-14"
    assert [g["kind"] for g in a["grounds"]] == ["late_response", "missing_document", "missing_document", "partial", "referred"]


def test_refusals_and_exemptions_become_reviewable_grounds():
    from app.services.response_analysis import analyze_response

    application = "1. Copies of the inspection reports of the hospital for 2025.\n2. The list of doctors posted at the hospital in 2025."
    reply = (
        "Point 1: The inspection reports cannot be provided.\n"
        "Point 2: The information is exempt under Section 8(1)(j) of the RTI Act as it is personal information."
    )
    a = analyze_response(application, reply, "2026-01-20", filed_on="2026-01-01")
    assert [i["assessment"] for i in a["items"]] == ["refused", "refused"]
    assert a["items"][1]["exemptionCited"] == "Section 8(1)(j)"
    grounds = {g["kind"]: g for g in a["grounds"]}
    assert grounds["unexplained_refusal"]["suggested"] is True
    assert "7(8)" in grounds["unexplained_refusal"]["provision"]
    assert grounds["exemption_claimed"]["suggested"] is False
    assert a["daysLate"] == 0


def test_unnumbered_reply_is_matched_sentence_by_sentence():
    from app.services.response_analysis import analyze_response

    application = (
        "1. The total budget sanctioned for streetlight maintenance in Ward 5 during 2024-25.\n"
        "2. A copy of the maintenance contract for streetlights in Ward 5."
    )
    reply = (
        "With reference to your application, an amount of Rs. 12,50,000/- was sanctioned for streetlight maintenance "
        "in Ward 5 for 2024-25. The maintenance contract for Ward 5 streetlights is enclosed as Annexure-A."
    )
    a = analyze_response(application, reply, "2026-01-10")
    assert a["pointWise"] is False
    assert [(i["assessment"], i["responseSummary"]) for i in a["items"]] == [
        ("answered", "₹12.5 lakh"),
        ("answered", "Copy enclosed"),
    ]
    assert a["grounds"] == []


def test_unrelated_reply_is_flagged():
    from app.services.response_analysis import analyze_response

    application = "1. The total budget sanctioned for road resurfacing in Ward 12.\n2. A copy of the completion certificate for the road work."
    reply = "Your request regarding pension arrears of the retired teacher has been noted and forwarded for verification of service book entries."
    a = analyze_response(application, reply, "2026-01-10")
    assert a["isLikelyUnrelated"] is True
    assert a["grounds"][0]["kind"] == "unrelated"


def test_financial_figures_are_labelled_by_nearby_words():
    from app.services.response_analysis import extract_financials, format_inr

    text = (
        "The sanctioned amount is Rs. 2.5 crore and the amount released is Rs. 3 crore. "
        "Total expenditure incurred: Rs 3,10,00,000/-. The applicant paid the RTI fee of Rs. 10."
    )
    f = extract_financials(text)
    values = {m["key"]: m["amountInr"] for m in f["metrics"]}
    assert values["sanctioned"] == 25000000
    assert values["released"] == 30000000
    assert values["expenditure"] == 31000000
    assert len(f["flags"]) == 3  # spent > released, released > sanctioned, spent > sanctioned
    assert format_inr(31000000) == "₹3,10,00,000"


def _filed_request() -> int:
    r = client.post("/api/rti/analyze", json={"raw_question": "How much did the Ministry of Health spend on government hospitals in 2025?"})
    rti_id = r.json()["id"]
    client.put(f"/api/rti/{rti_id}/applicant", json={"name": "A", "email": "a@b.in", "mobile": "9999999999", "otp": "123456"})
    client.post(f"/api/rti/{rti_id}/payment", json={"simulateResult": "SUCCESS"})
    assert client.post(f"/api/rti/{rti_id}/submit", json={"confirmed": True}).status_code == 200
    return rti_id


def test_record_response_endpoint_and_validation():
    draft_id = client.post("/api/rti/analyze", json={"raw_question": "How much did the Ministry of Health spend on government hospitals in 2025?"}).json()["id"]
    resp = client.post(f"/api/responses/{draft_id}", json={"text": ROAD_RESPONSE, "receivedOn": "2026-01-10"})
    assert resp.status_code == 400  # not filed yet

    rti_id = _filed_request()
    today = date.today()
    assert client.post(f"/api/responses/{rti_id}", json={"text": "too short", "receivedOn": today.isoformat()}).status_code == 400
    future = (today + timedelta(days=3)).isoformat()
    assert client.post(f"/api/responses/{rti_id}", json={"text": ROAD_RESPONSE, "receivedOn": future}).status_code == 400

    reply = (
        "Point 1: The total budget sanctioned for government hospitals in 2025 was Rs. 120 crore.\n"
        "Point 2: The category-wise breakup is being compiled and will be provided later.\n"
        "Point 3: No reply.\n"
        "Point 4: Copies of utilization certificates are enclosed as Annexure-A."
    )
    d = client.post(
        f"/api/responses/{rti_id}",
        json={"fileName": "reply.pdf", "text": reply, "receivedOn": today.isoformat(), "pageCount": 2},
    ).json()
    assert d["status"] == "RESPONSE_RECEIVED"
    assert d["response"]["fileName"] == "reply.pdf"
    assert d["response"]["translationStatus"] == "not_needed"
    assessments = [i["assessment"] for i in d["response"]["analysis"]["items"]]
    assert assessments == ["answered", "incomplete", "missing", "answered"]
    assert d["firstAppealDraft"] is None
    assert any(e["label"] == "PIO Reply Received" for e in d["timeline"])

    # Saving the evidence-backed appeal moves it to APPEAL_PREPARED and keeps the reply
    saved = client.post(f"/api/rti/{rti_id}/appeal", json={"firstAppealDraft": "First Appeal text"}).json()
    assert saved["status"] == "APPEAL_PREPARED"
    assert saved["response"]["analysis"]["counts"]["missing"] == 1


def test_hindi_reply_is_translated_before_analysis(monkeypatch):
    from app.services import sarvam

    rti_id = _filed_request()
    monkeypatch.setattr(sarvam, "is_configured", lambda: True)
    monkeypatch.setattr(
        sarvam,
        "translate_long",
        lambda text, source, target: "Point 1: The total budget sanctioned for hospitals in 2025 was Rs. 120 crore.\nPoint 2: No reply.",
    )
    d = client.post(
        f"/api/responses/{rti_id}",
        json={"text": "बिंदु 1: वर्ष 2025 में अस्पतालों के लिए कुल स्वीकृत बजट 120 करोड़ रुपये था। बिंदु 2: कोई उत्तर नहीं।", "receivedOn": date.today().isoformat()},
    ).json()
    assert d["response"]["language"] == "hi"
    assert d["response"]["translationStatus"] == "translated"
    assert d["response"]["analysis"]["items"][0]["responseSummary"] == "₹120 crore"


def test_import_filed_request_then_record_reply():
    filed = (date.today() - timedelta(days=45)).isoformat()
    r = client.post(
        "/api/responses/import",
        json={"applicationText": ROAD_APPLICATION, "filedOn": filed, "registrationNumber": "MCB/R/2026/00077", "fileName": "app.pdf"},
    )
    assert r.status_code == 200
    d = r.json()
    assert d["status"] == "OVERDUE"  # filed 45 days ago with no reply yet
    assert d["registrationNumber"] == "MCB/R/2026/00077"
    assert d["dueDate"] == (date.fromisoformat(filed) + timedelta(days=30)).isoformat()

    dup = client.post("/api/responses/import", json={"applicationText": ROAD_APPLICATION, "filedOn": filed, "registrationNumber": "MCB/R/2026/00077"})
    assert dup.status_code == 409
    future = client.post("/api/responses/import", json={"applicationText": ROAD_APPLICATION, "filedOn": (date.today() + timedelta(days=1)).isoformat()})
    assert future.status_code == 400

    reply = client.post(f"/api/responses/{d['id']}", json={"text": ROAD_RESPONSE, "receivedOn": date.today().isoformat()}).json()
    analysis = reply["response"]["analysis"]
    assert analysis["daysLate"] == 15
    assert analysis["counts"] == {"answered": 2, "incomplete": 1, "missing": 2, "follow_up": 1, "refused": 0}
    assert analysis["financials"]["metrics"][0]["key"] == "sanctioned"


def test_appeal_is_reviewed_then_filed_once():
    filed = (date.today() - timedelta(days=40)).isoformat()
    d = client.post(
        "/api/responses/import",
        json={"applicationText": ROAD_APPLICATION, "filedOn": filed, "registrationNumber": "MCB/R/2026/00088"},
    ).json()
    rti_id = d["id"]
    client.post(f"/api/responses/{rti_id}", json={"text": ROAD_RESPONSE, "receivedOn": date.today().isoformat()})

    # Filing needs a saved appeal
    assert client.post(f"/api/rti/{rti_id}/appeal/file", json={"confirmed": True}).status_code == 400

    weak = "Please give me the information."
    checks = {c["id"]: c for c in client.post(f"/api/rti/{rti_id}/appeal/check", json={"appealText": weak}).json()}
    assert not checks["addressed"]["passed"] and checks["addressed"]["blocking"]
    assert not checks["grounds"]["passed"] and not checks["relief"]["passed"]
    assert checks["timeliness"]["passed"] and not checks["timeliness"]["blocking"]

    client.post(f"/api/rti/{rti_id}/appeal", json={"firstAppealDraft": weak})
    blocked = client.post(f"/api/rti/{rti_id}/appeal/file", json={"confirmed": True})
    assert blocked.status_code == 400 and "Addressed to the First Appellate Authority" in blocked.json()["detail"]

    appeal = (
        "To,\nThe First Appellate Authority, Municipal Corporation.\n\n"
        "Subject: First Appeal under Section 19(1) of the Right to Information Act, 2005\n"
        "Reference: RTI Registration No. MCB/R/2026/00088\n\n"
        "2. Grounds of Appeal:\n   Point 3 — the quality inspection report was not enclosed (Section 7(1)).\n\n"
        "3. Relief / Prayer Sought:\n   Direct the PIO to provide certified copies of the report free of charge.\n"
    )
    client.post(f"/api/rti/{rti_id}/appeal", json={"firstAppealDraft": appeal})
    checks = client.post(f"/api/rti/{rti_id}/appeal/check", json={}).json()
    assert all(c["passed"] for c in checks), checks

    assert client.post(f"/api/rti/{rti_id}/appeal/file", json={"confirmed": False}).status_code == 400
    filed_appeal = client.post(f"/api/rti/{rti_id}/appeal/file", json={"confirmed": True}).json()
    assert filed_appeal["status"] == "APPEAL_FILED"
    filing = filed_appeal["appealFiling"]
    assert filing["reference"] == f"FA/{date.today().year}/{rti_id:05d}"
    assert filing["basis"] == "reply"
    assert filing["decisionDueBy"] == (date.today() + timedelta(days=30)).isoformat()
    assert filed_appeal["timeline"][-1]["label"].startswith("First Appeal Filed")

    # Filed once: no second filing, no edits
    assert client.post(f"/api/rti/{rti_id}/appeal/file", json={"confirmed": True}).status_code == 409
    assert client.post(f"/api/rti/{rti_id}/appeal", json={"firstAppealDraft": appeal + "x"}).status_code == 409
    # A later reply is still analyzed, but the filed appeal stands
    again = client.post(f"/api/responses/{rti_id}", json={"text": ROAD_RESPONSE, "receivedOn": date.today().isoformat()}).json()
    assert again["status"] == "APPEAL_FILED" and again["firstAppealDraft"] == appeal


def test_appeal_content_check_accepts_dates_durations_and_file_names():
    from app.services.appeal_checks import check_first_appeal

    text = (
        "To, The First Appellate Authority, Municipal Corporation, City Office.\n"
        "Subject: First Appeal against RTI application number MCB/R/2026/00088.\n"
        "Grounds of Appeal: the reply in reply.pdf gave payments of Rs. 20 lakh on 15.06.2025 "
        "but left points 3 and 4 unanswered, contrary to Section 7(1) of the RTI Act, 2005, "
        "within the 30-day limit.\n"
        "Relief / Prayer Sought: direct the PIO to provide the information free of charge."
    )
    checks = {c["id"]: c for c in check_first_appeal(text, "MCB/R/2026/00088", None, "2026-01-01")}
    assert checks["content"]["passed"], checks["content"]["fixHint"]
    assert all(c["passed"] for c in checks.values())
