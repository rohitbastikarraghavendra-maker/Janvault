"""Writes frontend/src/data/registry.generated.ts from app/services/registry.py.

Run from the backend folder:  python -m scripts.export_registry
"""

from __future__ import annotations

import json
from pathlib import Path

from app.services.registry import AUTHORITIES, GENERIC_TOPIC, TOPIC_RULES, UNIDENTIFIED_AUTHORITY_ID

TS_PATH = Path(__file__).resolve().parents[2] / "frontend" / "src" / "data" / "registry.generated.ts"


def _json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, indent=2)


def render_ts() -> str:
    topics = [{"tag": tag, "terms": terms} for tag, terms in TOPIC_RULES]
    authorities = [{k: v for k, v in auth.items() if v is not None} for auth in AUTHORITIES]
    return (
        "// GENERATED from backend/app/services/registry.py — do not edit by hand.\n"
        "// Regenerate: cd backend && python -m scripts.export_registry\n"
        "import type { AuthorityRecord } from '../types/rti';\n\n"
        "export interface TopicRule {\n  tag: string;\n  terms: string[];\n}\n\n"
        f"export const GENERIC_TOPIC = {_json(GENERIC_TOPIC)};\n\n"
        f"export const UNIDENTIFIED_AUTHORITY_ID = {_json(UNIDENTIFIED_AUTHORITY_ID)};\n\n"
        f"export const TOPIC_RULES: TopicRule[] = {_json(topics)};\n\n"
        f"export const AUTHORITIES: AuthorityRecord[] = {_json(authorities)};\n"
    )


def main() -> None:
    TS_PATH.write_text(render_ts(), encoding="utf-8", newline="\n")
    print(f"Wrote {TS_PATH} ({len(TOPIC_RULES)} topics, {len(AUTHORITIES)} authorities)")


if __name__ == "__main__":
    main()
