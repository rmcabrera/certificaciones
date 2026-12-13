#!/usr/bin/env python3
"""
Translate a CertiPrep JSON question bank from English to Spanish, producing a
companion `<bank>.es.json` translation pack with resumable checkpoints.
Author: Roberto Cabrera (roberto.cabrera@iteraprocess.com)
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

TRANSLATE_URL = "https://translate.googleapis.com/translate_a/single"
MARKER_PREFIX = "[[[CP_"
MARKER_SUFFIX = "]]]"


def translate_mymemory(text: str, sl: str = "en", tl: str = "es") -> str:
    # MyMemory GET query limit is ~500 chars per call; chunk long texts by sentence/newline
    chunks: list[str] = []
    buf = ""
    for piece in re.split(r"(\n+|(?<=[.!?])\s+)", text):
        if len(buf) + len(piece) > 450 and buf:
            chunks.append(buf)
            buf = piece
        else:
            buf += piece
    if buf:
        chunks.append(buf)

    out: list[str] = []
    for ch in chunks:
        if not ch.strip():
            out.append(ch)
            continue
        q = urllib.parse.quote(ch)
        url = f"https://api.mymemory.translated.net/get?q={q}&langpair={sl}|{tl}&de=roberto.cabrera@iteraprocess.com"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
            out.append(payload["responseData"]["translatedText"])
    return "".join(out).strip()


def translate_text(text: str, sl: str = "en", tl: str = "es", retries: int = 3) -> str:
    if not text or not text.strip():
        return text

    data = urllib.parse.urlencode(
        {
            "client": "gtx",
            "sl": sl,
            "tl": tl,
            "dt": "t",
            "q": text,
        }
    ).encode("utf-8")

    headers = {
        "User-Agent": "Mozilla/5.0",
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
    }

    delay = 0.8
    for attempt in range(retries):
        try:
            req = urllib.request.Request(TRANSLATE_URL, data=data, headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=20) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
                translated = "".join(seg[0] for seg in payload[0] if seg and seg[0])
                return translated.strip()
        except urllib.error.HTTPError as exc:
            if exc.code == 429:
                return translate_mymemory(text, sl=sl, tl=tl)
            if attempt == retries - 1:
                raise RuntimeError(f"Translation failed after {retries} attempts: {exc}") from exc
            time.sleep(delay)
            delay *= 1.8
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            if attempt == retries - 1:
                raise RuntimeError(f"Translation failed after {retries} attempts: {exc}") from exc
            time.sleep(delay)
            delay *= 1.8

    return text


def translate_question(q: dict[str, Any], sl: str = "en", tl: str = "es") -> dict[str, Any]:
    """
    Translate a single question's prompt, options, and explanation.
    Uses marker batching for speed and falls back to per-field translation if markers drift.
    """
    fields: list[tuple[str, str]] = [("prompt", q["prompt"])]
    for opt in q["options"]:
        fields.append((f"opt:{opt['key']}", opt["text"]))
    if q.get("explanation"):
        fields.append(("explanation", q["explanation"]))

    # Keep total payload comfortably under GET/POST limits by batching with unique markers
    parts = [f"{MARKER_PREFIX}{idx}{MARKER_SUFFIX}\n{val}" for idx, (_, val) in enumerate(fields)]
    batched = "\n\n".join(parts)

    parsed_map: dict[int, str] = {}
    if len(batched) < 4200:
        translated_batch = translate_text(batched, sl=sl, tl=tl)
        # Match markers allowing minor whitespace variations introduced by MT
        pattern = re.compile(r"\[\[\[\s*CP_(\d+)\s*\]\]\]\s*")
        matches = list(pattern.finditer(translated_batch))
        if len(matches) == len(fields) and all(int(m.group(1)) == i for i, m in enumerate(matches)):
            for i, m in enumerate(matches):
                start = m.end()
                end = matches[i + 1].start() if i + 1 < len(matches) else len(translated_batch)
                val = translated_batch[start:end].strip()
                if val:
                    parsed_map[i] = val

    # Fallback per-field if marker batching didn't align cleanly
    if len(parsed_map) != len(fields):
        parsed_map = {}
        for i, (_, val) in enumerate(fields):
            parsed_map[i] = translate_text(val, sl=sl, tl=tl)

    out_options: dict[str, str] = {}
    out_explanation: str | None = None
    out_prompt = parsed_map[0]

    for i, (tag, _) in enumerate(fields):
        if tag.startswith("opt:"):
            out_options[tag[4:]] = parsed_map[i]
        elif tag == "explanation":
            out_explanation = parsed_map[i]

    result: dict[str, Any] = {
        "prompt": out_prompt,
        "options": out_options,
    }
    if out_explanation:
        result["explanation"] = out_explanation
    return result


def validate_translations(
    bank: dict[str, Any], translations: dict[str, dict[str, Any]]
) -> list[str]:
    issues: list[str] = []
    for q in bank["questions"]:
        qid = q["id"]
        tr = translations.get(qid)
        if not tr:
            issues.append(f"{qid}: missing translation")
            continue
        if not tr.get("prompt", "").strip():
            issues.append(f"{qid}: empty prompt")
        opts = tr.get("options", {})
        for opt in q["options"]:
            if not opts.get(opt["key"], "").strip():
                issues.append(f"{qid}: empty option {opt['key']}")
        if q.get("explanation", "").strip() and not tr.get("explanation", "").strip():
            issues.append(f"{qid}: empty explanation")
    return issues


def main() -> int:
    parser = argparse.ArgumentParser(description="Translate CertiPrep question bank to Spanish")
    parser.add_argument("--input", default="src/data/certifications/saa-c03.json")
    parser.add_argument("--output", default="src/data/certifications/saa-c03.es.json")
    parser.add_argument("--workers", type=int, default=8)
    args = parser.parse_args()

    in_path = Path(args.input)
    out_path = Path(args.output)
    bank = json.loads(in_path.read_text(encoding="utf-8"))
    questions: list[dict[str, Any]] = bank["questions"]

    existing: dict[str, dict[str, Any]] = {}
    if out_path.exists():
        try:
            prev = json.loads(out_path.read_text(encoding="utf-8"))
            existing = prev.get("questions", {})
        except Exception:
            existing = {}

    todo = [q for q in questions if q["id"] not in existing]
    print(f"Total questions: {len(questions)} | Already translated: {len(existing)} | Remaining: {len(todo)}")

    lock = threading.Lock()
    completed = 0

    def save_checkpoint() -> None:
        payload = {
            "certificationId": bank["id"],
            "language": "es",
            "questions": existing,
        }
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    if todo:
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            future_map = {pool.submit(translate_question, q): q for q in todo}
            for fut in as_completed(future_map):
                q = future_map[fut]
                tr = fut.result()
                with lock:
                    existing[q["id"]] = tr
                    completed += 1
                    if completed % 50 == 0 or completed == len(todo):
                        save_checkpoint()
                        print(f"Translated {len(existing)}/{len(questions)}...", flush=True)

    save_checkpoint()
    issues = validate_translations(bank, existing)
    print(f"Validation issues: {len(issues)}")
    if issues:
        for iss in issues[:20]:
            print("  ISSUE:", iss)
        return 1

    # Spot-check sample
    for sample_id in ["q-1", "q-53", "q-477"]:
        if sample_id in existing:
            s = existing[sample_id]
            print(f"--- Sample {sample_id} ---")
            print("Prompt:", s["prompt"][:160])
            print("Options keys:", list(s["options"].keys()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
