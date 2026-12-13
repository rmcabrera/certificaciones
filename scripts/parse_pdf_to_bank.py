#!/usr/bin/env python3
"""
Convert an AWS/IT certification exam PDF into a CertiPrep JSON question bank.
Author: Roberto Cabrera (roberto.cabrera@iteraprocess.com)
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path
from typing import Any

import pymupdf

QUESTION_START_RE = re.compile(r"(?m)^\s*(\d{1,4})\)(?:[A-Z](?=\s))?\s*")
ANSWER_LINE_RE = re.compile(
    r"(?im)^(?:Answers?(?:\(s\))?|Correct\s+answers?(?:\(s\))?)\s*:\s*(.*)$"
)
EXPLANATION_ANS_RE = re.compile(
    r"(?is)Explanation\s*:\s*The\s+correct\s+answers?\s+(?:is|are)\s+([A-F](?:\s*(?:,|and)\s*[A-F])*)"
)
OPTION_LINE_RE = re.compile(r"(?m)^([A-F])\.[ \t]*(.*)$")
EXPLANATION_HEAD_RE = re.compile(r"(?im)^Explanation\s*:\s*")
WATERMARK_RE = re.compile(r"https?://shapingpixel\.com\s*", re.IGNORECASE)


def clean_text_block(text: str) -> str:
    text = WATERMARK_RE.sub("", text)
    lines = [line.rstrip() for line in text.splitlines()]
    # Collapse excessive blank lines
    cleaned: list[str] = []
    prev_blank = False
    for line in lines:
        is_blank = not line.strip()
        if is_blank and prev_blank:
            continue
        cleaned.append(line)
        prev_blank = is_blank
    return "\n".join(cleaned).strip()


def unwrap_paragraph_lines(text: str) -> str:
    """Join hard-wrapped PDF lines while preserving intentional paragraph breaks."""
    paragraphs: list[str] = []
    current: list[str] = []
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            if current:
                paragraphs.append(" ".join(current))
                current = []
        else:
            current.append(line)
    if current:
        paragraphs.append(" ".join(current))
    return "\n\n".join(paragraphs)


def extract_answer_keys(raw_answer: str) -> list[str]:
    """
    Extract valid option letters A-F from answer strings like:
    'A', 'A,B', 'A,D2', 'B2', 'B and E.', 'A, C, F'.
    """
    # Strip trailing footnote digits attached to letters (e.g. 'D2' -> 'D')
    cleaned = re.sub(r"([A-F])\d+", r"\1", raw_answer.upper())
    # Match standalone option letters A-F
    letters = re.findall(r"\b([A-F])\b", cleaned)
    seen: set[str] = set()
    result: list[str] = []
    for ch in letters:
        if ch not in seen:
            seen.add(ch)
            result.append(ch)
    return result


def parse_block_to_question(
    q_num: int,
    pages_text: list[str],
    image_paths: list[str],
) -> dict[str, Any]:
    full_text = clean_text_block("\n".join(pages_text))

    # Remove the leading "123)" header
    full_text = QUESTION_START_RE.sub("", full_text, count=1).strip()

    # Locate the Answer line (or fallback to "Explanation: The correct answer is ...")
    ans_match = ANSWER_LINE_RE.search(full_text)
    if ans_match:
        before_answer = full_text[: ans_match.start()].strip()
        after_answer = full_text[ans_match.end() :].strip()
        correct_answers = extract_answer_keys(ans_match.group(1))
    else:
        exp_ans_match = EXPLANATION_ANS_RE.search(full_text)
        if not exp_ans_match:
            return {"number": q_num, "has_answer": False}
        exp_head = EXPLANATION_HEAD_RE.search(full_text)
        before_answer = full_text[: exp_head.start()].strip() if exp_head else full_text[: exp_ans_match.start()].strip()
        after_answer = full_text[exp_head.end() :].strip() if exp_head else full_text[exp_ans_match.start() :].strip()
        correct_answers = extract_answer_keys(exp_ans_match.group(1))

    # Clean explanation
    explanation = EXPLANATION_HEAD_RE.sub("", after_answer, count=1).strip()
    explanation = unwrap_paragraph_lines(explanation)

    # Split before_answer into prompt and options A..F
    option_matches = list(OPTION_LINE_RE.finditer(before_answer))
    if not option_matches:
        return {
            "number": q_num,
            "has_answer": True,
            "error": "No options found",
            "raw": before_answer[:200],
        }

    prompt = unwrap_paragraph_lines(before_answer[: option_matches[0].start()].strip())
    options: list[dict[str, str]] = []
    for idx, match in enumerate(option_matches):
        key = match.group(1)
        start = match.end()
        end = option_matches[idx + 1].start() if idx + 1 < len(option_matches) else len(before_answer)
        opt_body = match.group(2).strip()
        tail = before_answer[start:end].strip()
        combined = f"{opt_body} {tail}".strip() if opt_body and tail else (opt_body or tail)
        # Collapse internal newlines/spaces in option text
        combined = re.sub(r"\s+", " ", combined).strip()
        if not combined and image_paths:
            combined = f"Opción {key} (ver imagen adjunta)"
        options.append({"key": key, "text": combined})

    q_obj: dict[str, Any] = {
        "id": f"q-{q_num}",
        "number": q_num,
        "prompt": prompt,
        "options": options,
        "correctAnswers": correct_answers,
        "selectCount": max(1, len(correct_answers)),
        "explanation": explanation,
        "has_answer": True,
    }
    if image_paths:
        q_obj["images"] = image_paths
    return q_obj


def parse_pdf(
    pdf_path: Path,
    images_dir: Path,
    images_public_prefix: str,
    skip_first_page: bool = True,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    doc = pymupdf.open(str(pdf_path))
    start_page = 1 if skip_first_page else 0

    # Group consecutive pages into question blocks.
    # A new block starts when a page begins with a question number header.
    blocks: list[dict[str, Any]] = []
    current_block: dict[str, Any] | None = None

    for page_idx in range(start_page, len(doc)):
        page = doc[page_idx]
        text = page.get_text("text")
        cleaned = clean_text_block(text)
        m = QUESTION_START_RE.match(cleaned)
        if m:
            if current_block is not None:
                blocks.append(current_block)
            current_block = {
                "number": int(m.group(1)),
                "pages": [page_idx],
                "texts": [text],
            }
        else:
            if current_block is not None:
                current_block["pages"].append(page_idx)
                current_block["texts"].append(text)

    if current_block is not None:
        blocks.append(current_block)

    # Filter to answer-bearing blocks in sequential document order (never collapse
    # distinct questions that share a reused printed number in the source PDF).
    ans_blocks = []
    for blk in blocks:
        joined = clean_text_block("\n".join(blk["texts"]))
        if ANSWER_LINE_RE.search(joined) or EXPLANATION_ANS_RE.search(joined):
            ans_blocks.append(blk)

    if images_dir.exists():
        shutil.rmtree(images_dir)
    images_dir.mkdir(parents=True, exist_ok=True)

    questions: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []
    seen_prompt_sigs: set[str] = set()
    dup_count = 0

    for blk in ans_blocks:
        source_num = blk["number"]
        prelim = parse_block_to_question(source_num, blk["texts"], [])
        if "error" in prelim:
            errors.append(prelim)
            continue

        sig = re.sub(r"\W+", "", prelim["prompt"].lower())[:160]
        if sig in seen_prompt_sigs:
            dup_count += 1
            continue
        seen_prompt_sigs.add(sig)

        seq_num = len(questions) + 1

        # Extract embedded images for this unique question
        image_paths: list[str] = []
        img_counter = 0
        seen_xrefs: set[int] = set()
        for page_idx in blk["pages"]:
            page = doc[page_idx]
            for img_info in page.get_images(full=True):
                xref = img_info[0]
                if xref in seen_xrefs:
                    continue
                seen_xrefs.add(xref)
                pix = pymupdf.Pixmap(doc, xref)
                if pix.n - pix.alpha > 3:
                    pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
                img_counter += 1
                filename = f"q{seq_num}_{img_counter}.png"
                out_file = images_dir / filename
                pix.save(str(out_file))
                image_paths.append(f"{images_public_prefix.rstrip('/')}/{filename}")

        parsed = parse_block_to_question(seq_num, blk["texts"], image_paths)
        if "error" in parsed:
            errors.append(parsed)
            continue

        parsed.pop("has_answer", None)
        parsed["sourceNumber"] = source_num

        # Validate parsed question
        opt_keys = {o["key"] for o in parsed["options"]}
        if not parsed["prompt"]:
            errors.append({"number": source_num, "error": "Empty prompt"})
            continue
        if len(parsed["options"]) < 2:
            errors.append({"number": source_num, "error": f"Too few options: {len(parsed['options'])}"})
            continue
        if not parsed["correctAnswers"]:
            errors.append({"number": source_num, "error": "Empty correctAnswers"})
            continue
        if not set(parsed["correctAnswers"]).issubset(opt_keys):
            errors.append({
                "number": source_num,
                "error": f"Answer keys {parsed['correctAnswers']} not in options {sorted(opt_keys)}",
            })
            continue

        questions.append(parsed)

    print(f"Answer-bearing blocks: {len(ans_blocks)} | Exact duplicates skipped: {dup_count}")
    return questions, errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Parse certification PDF to CertiPrep JSON")
    parser.add_argument("--pdf", default="SAA-C03.pdf", help="Path to source PDF")
    parser.add_argument("--out", default="src/data/certifications/saa-c03.json", help="Output JSON path")
    parser.add_argument("--images-dir", default="public/assets/questions/saa-c03", help="Directory for extracted PNGs")
    parser.add_argument("--images-prefix", default="assets/questions/saa-c03", help="Relative public URL prefix")
    parser.add_argument("--id", default="aws-saa-c03", help="Certification ID")
    parser.add_argument("--code", default="SAA-C03", help="Certification code")
    parser.add_argument("--name", default="AWS Certified Solutions Architect – Associate", help="Certification name")
    parser.add_argument("--provider", default="AWS", help="Provider name")
    parser.add_argument("--level", default="Associate", help="Certification level")
    parser.add_argument("--questions-per-exam", type=int, default=65, help="Questions per simulation")
    parser.add_argument("--duration", type=int, default=130, help="Exam duration in minutes")
    parser.add_argument("--passing-score", type=int, default=72, help="Passing score percentage")
    parser.add_argument("--accent-color", default="#FF9900", help="Hex accent color")
    args = parser.parse_args()

    pdf_path = Path(args.pdf)
    out_path = Path(args.out)
    images_dir = Path(args.images_dir)

    if not pdf_path.exists():
        print(f"ERROR: PDF not found: {pdf_path}", file=sys.stderr)
        return 1

    questions, errors = parse_pdf(pdf_path, images_dir, args.images_prefix)

    bank = {
        "id": args.id,
        "code": args.code,
        "name": args.name,
        "provider": args.provider,
        "level": args.level,
        "questionsPerExam": args.questions_per_exam,
        "durationMinutes": args.duration,
        "passingScore": args.passing_score,
        "accentColor": args.accent_color,
        "totalQuestions": len(questions),
        "questions": questions,
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(bank, ensure_ascii=False, indent=2), encoding="utf-8")

    multi_count = sum(1 for q in questions if q["selectCount"] > 1)
    img_count = sum(len(q.get("images", [])) for q in questions)
    no_expl = sum(1 for q in questions if not q.get("explanation"))

    print(f"Extracted questions: {len(questions)}")
    print(f"Multi-select questions: {multi_count}")
    print(f"Extracted images: {img_count} (across {sum(1 for q in questions if q.get('images'))} questions)")
    print(f"Questions without explanation text: {no_expl}")
    print(f"Errors: {len(errors)}")
    if errors:
        for err in errors[:20]:
            print("  ERR:", err)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
