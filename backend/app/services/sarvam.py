"""
Sarvam AI client: speech-to-text and text translation for English, Hindi, and Kannada.

The API key is read from SARVAM_API_KEY (backend/.env) and never leaves the server.
API reference: https://docs.sarvam.ai/api-reference-docs
"""

from __future__ import annotations

import os
import re
from typing import Any, Dict, List, Optional

import httpx

SARVAM_BASE_URL = os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai").rstrip("/")

# App language → Sarvam BCP-47 language code
LANGUAGE_CODES: Dict[str, str] = {"en": "en-IN", "hi": "hi-IN", "kn": "kn-IN"}
_CODE_TO_LANGUAGE = {v: k for k, v in LANGUAGE_CODES.items()}

# sarvam-translate:v1 accepts up to 2000 characters per request
MAX_TRANSLATE_CHARS = 2000

_AUDIO_EXTENSIONS = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/aac": "aac",
    "audio/flac": "flac",
}


class SarvamNotConfiguredError(RuntimeError):
    """Raised when SARVAM_API_KEY is missing."""


class SarvamError(RuntimeError):
    """Raised when the Sarvam API rejects a request or cannot be reached."""


def _api_key() -> str:
    return os.getenv("SARVAM_API_KEY", "").strip()


def is_configured() -> bool:
    return bool(_api_key())


def _headers() -> Dict[str, str]:
    key = _api_key()
    if not key:
        raise SarvamNotConfiguredError(
            "Voice input and translation need a Sarvam API key. Set SARVAM_API_KEY in backend/.env."
        )
    return {"api-subscription-key": key}


def _raise_for_response(resp: httpx.Response) -> None:
    if resp.is_success:
        return
    message = f"Sarvam API error (HTTP {resp.status_code})."
    try:
        body: Any = resp.json()
        detail = body.get("error", {}).get("message") if isinstance(body, dict) else None
        if detail:
            message = f"Sarvam API error: {detail}"
    except ValueError:
        pass
    raise SarvamError(message)


def transcribe(audio: bytes, mime_type: str, language: Optional[str]) -> Dict[str, Optional[str]]:
    """Transcribes a short clip (< 30 s) in the given app language ('en' | 'hi' | 'kn')."""
    headers = _headers()
    base_mime = (mime_type or "audio/webm").split(";")[0].strip().lower()
    filename = f"speech.{_AUDIO_EXTENSIONS.get(base_mime, 'webm')}"
    data = {
        "model": os.getenv("SARVAM_STT_MODEL", "saaras:v4"),
        "mode": "transcribe",
        "language_code": LANGUAGE_CODES.get(language or "", "unknown"),
    }
    try:
        resp = httpx.post(
            f"{SARVAM_BASE_URL}/speech-to-text",
            headers=headers,
            data=data,
            files={"file": (filename, audio, base_mime)},
            timeout=40.0,
        )
    except httpx.HTTPError as exc:
        raise SarvamError("Could not reach the Sarvam speech-to-text service.") from exc
    _raise_for_response(resp)
    body = resp.json()
    detected = body.get("language_code")
    return {
        "transcript": (body.get("transcript") or "").strip(),
        "language": _CODE_TO_LANGUAGE.get(detected) if detected else language,
    }


def translate(text: str, source: str, target: str = "en") -> str:
    """Translates text between English, Hindi, and Kannada."""
    if source == target:
        return text
    if source not in LANGUAGE_CODES or target not in LANGUAGE_CODES:
        raise SarvamError(f"Unsupported language pair: {source} → {target}.")
    if len(text) > MAX_TRANSLATE_CHARS:
        raise SarvamError(f"Text is too long to translate (max {MAX_TRANSLATE_CHARS} characters).")
    headers = _headers()
    payload = {
        "input": text,
        "source_language_code": LANGUAGE_CODES[source],
        "target_language_code": LANGUAGE_CODES[target],
        "model": os.getenv("SARVAM_TRANSLATE_MODEL", "sarvam-translate:v1"),
        "mode": "formal",
    }
    try:
        resp = httpx.post(f"{SARVAM_BASE_URL}/translate", headers=headers, json=payload, timeout=20.0)
    except httpx.HTTPError as exc:
        raise SarvamError("Could not reach the Sarvam translation service.") from exc
    _raise_for_response(resp)
    return (resp.json().get("translated_text") or "").strip()


# Stay safely below MAX_TRANSLATE_CHARS per call (keep in sync with languageApi.ts).
TRANSLATE_CHUNK_CHARS = 1800


def chunk_by_paragraph(text: str, limit: int = TRANSLATE_CHUNK_CHARS) -> List[str]:
    """Splits text on blank lines (then single lines) so each chunk fits one translate call."""
    chunks: List[str] = []
    current = ""
    for paragraph in re.split(r"\n{2,}", text):
        candidate = f"{current}\n\n{paragraph}" if current else paragraph
        if len(candidate) <= limit:
            current = candidate
            continue
        if current:
            chunks.append(current)
        if len(paragraph) <= limit:
            current = paragraph
            continue
        piece = ""
        for line in paragraph.split("\n"):
            nxt = f"{piece}\n{line}" if piece else line
            if len(nxt) > limit and piece:
                chunks.append(piece)
                piece = line
            else:
                piece = nxt
        current = piece
    if current:
        chunks.append(current)
    return chunks


def translate_long(text: str, source: str, target: str) -> str:
    """Translates a letter paragraph by paragraph so its numbered layout survives."""
    if source == target:
        return text
    return "\n\n".join(translate(chunk, source, target).strip() for chunk in chunk_by_paragraph(text))
