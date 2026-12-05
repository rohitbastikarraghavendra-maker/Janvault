from __future__ import annotations

import base64
import binascii

from fastapi import APIRouter, HTTPException

from ..schemas import (
    LanguageStatusOut,
    TranscribeIn,
    TranscribeOut,
    TranslateIn,
    TranslateOut,
)
from ..services import sarvam

router = APIRouter(prefix="/api/language", tags=["language"])

# ~30 s of compressed browser audio is well under this; it guards against oversized uploads.
MAX_AUDIO_BYTES = 5 * 1024 * 1024


@router.get("/status", response_model=LanguageStatusOut)
def language_status() -> LanguageStatusOut:
    return LanguageStatusOut(sarvamConfigured=sarvam.is_configured())


@router.post("/transcribe", response_model=TranscribeOut)
def transcribe_audio(payload: TranscribeIn) -> TranscribeOut:
    try:
        audio = base64.b64decode(payload.audioBase64, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=400, detail="Audio could not be decoded.")
    if not audio:
        raise HTTPException(status_code=400, detail="No audio was received.")
    if len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Recording is too long. Please keep it under 30 seconds.")

    try:
        result = sarvam.transcribe(audio, payload.mimeType, payload.language)
    except sarvam.SarvamNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except sarvam.SarvamError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    language = result.get("language")
    return TranscribeOut(
        transcript=result.get("transcript") or "",
        language=language if language in sarvam.LANGUAGE_CODES else None,
    )


@router.post("/translate", response_model=TranslateOut)
def translate_text(payload: TranslateIn) -> TranslateOut:
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text must not be empty.")
    try:
        translated = sarvam.translate(text, payload.source, payload.target)
    except sarvam.SarvamNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except sarvam.SarvamError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    return TranslateOut(translatedText=translated)
