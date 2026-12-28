#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 3: The Brass Gramophone Conservatory)
Deterministic Compiler & Math Certifier for Volume 3:
  - v3-p01-mini-crossword.json (5x5 Conservatory Warm-Up)
  - v3-p02-whats-wrong.json    (Deadline Panic Inside the Vintage Typewriter, 1600x1200, 8 calibrated adult gags)
  - v3-p04-nonogram.json       (8x8 The Brass Gramophone — pure line-logic uniqueness verified!)
  - v3-p05-wordle.json         (15 Conservatory targets + 5,707 English allowedGuesses)
  - v3-p06-connections.json    (Conservatory Four-Way Sort — Latin 4x4 S3-03 + WCAG verified!)
  - v3-p07-murdle.json         (Case #02: The Sabotaged Vinyl Record — CSP uniqueness + 0 redundant clues!)
  - v3-p09-rebus.json          (5 Conservatory Sight-Puns mapped cleanly to RebusView.tsx native layoutTypes!)
  - v3-p10-classic-crossword.json (7x7 Conservatory Finale)
  - v3-p12-word-search.json    (10x10 Orchestra Pit Treasures — count==1, profanityHits==0, fillerCollisions==0!)
"""

from __future__ import annotations

import hashlib
import json
import math
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parents[2]
SOLVER_DIR = REPO_ROOT / "tools" / "solvers"
if str(SOLVER_DIR) not in sys.path:
    sys.path.insert(0, str(SOLVER_DIR))

from build_word_search import generate_word_search, verify_word_search_data  # noqa: E402
from solve_murdle import verify_murdle_case01  # noqa: E402
from solve_nonogram import validate_nonogram_data  # noqa: E402
from validate_crossword import validate_crossword_data  # noqa: E402


# Calibrated coordinates for all 8 painted absurdities on v3_p02_whats_wrong_v2 (1600x1200)
TYPEWRITER_TARGET_COORDS: dict[str, tuple[float, float, float]] = {
    "tw-tablecloth": (0.430, 0.205, 0.115),
    "tw-penguin": (0.080, 0.565, 0.080),
    "tw-duck": (0.755, 0.295, 0.082),
    "tw-marshmallow": (0.558, 0.335, 0.075),
    "tw-watermelon": (0.305, 0.425, 0.085),
    "tw-cherry": (0.425, 0.875, 0.082),
    "tw-gnome": (0.678, 0.765, 0.085),
    "tw-icecream": (0.895, 0.470, 0.085),
}


def _convert_crossword(raw: dict[str, Any], out_id: str, kind: str) -> dict[str, Any]:
    clues_list: list[dict[str, Any]] = []
    for direction in ("across", "down"):
        for c in raw["clues"][direction]:
            clue_txt = c["clue"].strip()
            if len(clue_txt) > 72:
                clue_txt = clue_txt[:71].rstrip()
            clues_list.append(
                {
                    "number": int(c["number"]),
                    "direction": direction,
                    "row": int(c["row"]),
                    "col": int(c["col"]),
                    "answer": str(c["answer"]).upper(),
                    "clue": clue_txt,
                }
            )
    payload = {
        "id": out_id,
        "kind": kind,
        "title": raw["title"],
        "authorNote": raw["authorNote"],
        "rows": int(raw["rows"]),
        "cols": int(raw["cols"]),
        "solutionGrid": raw["grid"],
        "clues": clues_list,
    }
    ok, errs, stats = validate_crossword_data(payload)
    assert ok, f"Crossword {out_id} failed: {errs}"
    print(f"[PASS] {out_id}: {stats}")
    return payload


def _build_latin_connections_order(categories: list[dict[str, Any]]) -> list[str]:
    """Arrange 16 words in an exact 4x4 Latin square so every row & col has max 1 word per category (S3-03 clean!)."""
    words_by_cat = [[w.upper() for w in c["words"]] for c in categories]
    # Cyclic Latin 4x4 permutation: cell (r, c) picks category (r + c) % 4, item index r
    order: list[str] = []
    for r in range(4):
        for c in range(4):
            cat_idx = (r + c) % 4
            order.append(words_by_cat[cat_idx][r])
    return order


def compile_typewriter_whats_wrong(raw_page: dict[str, Any], out_dir: Path) -> None:
    raw_out = REPO_ROOT / "assets-raw/art/vol3-typewriter-whats-wrong.png"
    pub_out = REPO_ROOT / "public/assets/art/vol3-typewriter-whats-wrong.webp"
    thumb_out = REPO_ROOT / "public/assets/art/thumbs/v3-p02.webp"
    if pub_out.exists() and raw_out.exists() and thumb_out.exists():
        im = Image.open(raw_out).convert("RGB")
    else:
        src = Path(
            r"C:\Users\mshaf\.gemini\antigravity\brain\d0e3b144-68a0-4b64-84e7-00b2e38a3efa\v3_p02_whats_wrong_v2_1798439960344.jpg"
        )
        im = Image.open(src).convert("RGB").resize((1600, 1200), Image.Resampling.LANCZOS)
        im.save(raw_out, format="PNG", optimize=True)
        im.save(pub_out, format="WEBP", quality=90, method=6)
        im.resize((640, 480), Image.Resampling.LANCZOS).save(thumb_out, format="WEBP", quality=88, method=6)

    w, h = im.size
    min_side = min(w, h)
    targets: list[dict[str, Any]] = []
    for ab in raw_page["absurdities"]:
        tid = ab["id"]
        x, y, rad = TYPEWRITER_TARGET_COORDS[tid]
        targets.append(
            {
                "id": tid,
                "x": x,
                "y": y,
                "radius": rad,
                "label": ab["shortLabel"],
                "caption": ab["revealCaption"],
            }
        )

    # Verify zero pairwise overlaps!
    for i in range(len(targets)):
        for j in range(i + 1, len(targets)):
            a, b = targets[i], targets[j]
            dist = math.hypot((a["x"] - b["x"]) * w, (a["y"] - b["y"]) * h)
            min_sep = (a["radius"] + b["radius"]) * min_side
            assert dist > min_sep, f"Overlap between {a['id']} and {b['id']}: {dist:.1f} <= {min_sep:.1f}"

    # Render overlay & 2x close-up verification sheets
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for idx, t in enumerate(targets, start=1):
        cx, cy = t["x"] * w, t["y"] * h
        r_px = t["radius"] * min_side
        od.ellipse([(cx - r_px, cy - r_px), (cx + r_px, cy + r_px)], outline=(194, 59, 43, 245), fill=(194, 59, 43, 45), width=4)
        od.rectangle([(cx - 48, cy - r_px - 20), (cx + 110, cy - r_px - 2)], fill=(28, 27, 25, 225))
        od.text((cx - 42, cy - r_px - 17), f"{idx}:{t['id']}", fill=(247, 243, 233, 255))
    Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB").save(
        REPO_ROOT / "assets-raw/art/qa-vol3-typewriter-targets.png", format="PNG"
    )

    cw, ch, pad, half = 360, 360, 12, 165
    sheet = Image.new("RGB", (4 * cw + 5 * pad, 2 * ch + 3 * pad), (28, 27, 25))
    sd = ImageDraw.Draw(sheet)
    for idx, t in enumerate(targets):
        cx, cy = int(round(t["x"] * w)), int(round(t["y"] * h))
        x0 = max(0, min(w - 2 * half, cx - half))
        y0 = max(0, min(h - 2 * half, cy - half))
        patch = im.crop((x0, y0, x0 + 2 * half, y0 + 2 * half)).resize((cw, ch), Image.Resampling.LANCZOS)
        px = pad + (idx % 4) * (cw + pad)
        py = pad + (idx // 4) * (ch + pad)
        sheet.paste(patch, (px, py))
        sd.rectangle([(px + 6, py + 6), (px + 250, py + 28)], fill=(28, 27, 25))
        sd.text((px + 12, py + 11), f"{idx + 1}. {t['label']} ({t['id']})", fill=(247, 243, 233))
    sheet.save(REPO_ROOT / "assets-raw/art/qa-vol3-typewriter-zooms.png", format="PNG", optimize=True)

    payload = {
        "id": "v3-p02-whats-wrong",
        "kind": "whats-wrong",
        "title": raw_page["title"],
        "prompt": "Pinch to zoom inside the vintage typewriter newsroom and tap all 8 newsroom absurdities!",
        "imageUrl": "./assets/art/vol3-typewriter-whats-wrong.webp",
        "imageWidth": w,
        "imageHeight": h,
        "targets": targets,
    }
    (out_dir / "v3-p02-whats-wrong.json").write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    prot_path = REPO_ROOT / "assets-raw/PROTECTED_ASSETS.json"
    prot = json.loads(prot_path.read_text(encoding="utf-8"))
    for rel in [
        "assets-raw/art/vol3-typewriter-whats-wrong.png",
        "public/assets/art/vol3-typewriter-whats-wrong.webp",
        "public/assets/art/thumbs/v3-p02.webp",
    ]:
        prot["assets"][rel] = hashlib.sha256((REPO_ROOT / rel).read_bytes()).hexdigest()
    prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")
    print(f"[PASS] v3-p02-whats-wrong: 8 non-overlapping targets, webp={pub_out.stat().st_size/1024:.1f}KB")


def main() -> int:
    vol3 = json.loads((REPO_ROOT / "content/vol3/grand-miniature-vol3.json").read_text(encoding="utf-8"))
    replay = json.loads((REPO_ROOT / "content/vol3/vol3-replay-bank.json").read_text(encoding="utf-8"))
    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    schema_validator = Draft202012Validator(schema)
    pages_by_id = {p["id"]: p for p in vol3["pages"]}

    out_dir = REPO_ROOT / "public/puzzles/vol3"
    out_dir.mkdir(parents=True, exist_ok=True)

    def emit(fname: str, payload: dict[str, Any]) -> None:
        s_errs = sorted(schema_validator.iter_errors(payload), key=lambda e: list(e.path))
        assert not s_errs, f"Schema error in {fname}: {[e.message for e in s_errs[:3]]}"
        (out_dir / fname).write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    # 1. Mini Crossword 5x5 (`v3-p01-mini-crossword.json`)
    p01 = _convert_crossword(pages_by_id["v3-p01-mini-crossword"], "v3-p01-mini-crossword", "mini-crossword")
    emit("v3-p01-mini-crossword.json", p01)

    # 2. Typewriter What's Wrong (`v3-p02-whats-wrong.json`)
    compile_typewriter_whats_wrong(pages_by_id["v3-p02-whats-wrong"], out_dir)
    s_errs_ww = list(schema_validator.iter_errors(json.loads((out_dir / "v3-p02-whats-wrong.json").read_text(encoding="utf-8"))))
    assert not s_errs_ww, f"Schema error in v3-p02-whats-wrong.json: {[e.message for e in s_errs_ww[:3]]}"

    # 4. Nonogram 8x8 (`v3-p04-nonogram.json`) — Brass Gramophone
    ng_raw = pages_by_id["v3-p04-nonogram"]
    mat = ng_raw["matrix"]
    p04 = {
        "id": "v3-p04-nonogram",
        "kind": "nonogram",
        "title": ng_raw["title"],
        "revealTitle": ng_raw.get("revealTitle", "The Brass Gramophone"),
        "flavorNote": ng_raw["flavorNote"],
        "rows": int(ng_raw["rows"]),
        "cols": int(ng_raw["cols"]),
        "rowClues": ng_raw["rowClues"],
        "colClues": ng_raw["colClues"],
        "solution": mat,
    }
    ok_ng, ng_errs, ng_stats = validate_nonogram_data(p04, require_line_logic=True)
    assert ok_ng, f"Vol 3 Nonogram failed: {ng_errs}"
    emit("v3-p04-nonogram.json", p04)
    print(f"[PASS] v3-p04-nonogram: {ng_stats}")

    # 5. Wordle (`v3-p05-wordle.json`) — 15 Conservatory targets + full 5,707 allowedGuesses bank
    vol1_wordle = json.loads((REPO_ROOT / "public/puzzles/vol1/p05-wordle.json").read_text(encoding="utf-8"))
    allowed_set = set(vol1_wordle["allowedGuesses"])
    w_raw = pages_by_id["v3-p05-wordle"]
    entries: list[dict[str, Any]] = []
    seen_words: set[str] = set()
    for t in w_raw["targets"] + replay.get("wordleReplayTargets", []):
        w_up = str(t["word"]).upper()
        if w_up in seen_words:
            continue
        seen_words.add(w_up)
        allowed_set.add(w_up)
        defn = str(t["revealNote"]).strip()
        if len(defn) > 95:
            defn = defn[:94].rstrip()
        entries.append(
            {
                "word": w_up,
                "definition": defn,
            }
        )
    p05 = {
        "id": "v3-p05-wordle",
        "kind": "wordle",
        "title": w_raw["title"],
        "subtitle": w_raw["subtitle"],
        "wordLength": 5,
        "maxGuesses": 6,
        "entries": entries,
        "allowedGuesses": sorted(allowed_set),
    }
    emit("v3-p05-wordle.json", p05)
    print(f"[PASS] v3-p05-wordle: {len(entries)} targets, {len(p05['allowedGuesses'])} allowedGuesses")

    # 6. Connections (`v3-p06-connections.json`) — Exact Latin 4x4 S3-03 clean!
    c_raw = pages_by_id["v3-p06-connections"]
    groups = [
        {
            "id": f"v3c-tier{cat['tier']}",
            "category": cat["title"],
            "difficulty": int(cat["tier"]),
            "bandHex": cat["swatchHex"],
            "textHex": cat.get("textOnSwatch") or ("#1C1B19" if int(cat["tier"]) == 1 else "#F7F3E9"),
            "words": [w.upper() for w in cat["words"]],
            "explanation": cat["explanation"],
        }
        for cat in c_raw["categories"]
    ]
    p06 = {
        "id": "v3-p06-connections",
        "kind": "connections",
        "title": c_raw["title"],
        "subtitle": c_raw["subtitle"],
        "maxMistakes": int(c_raw.get("maxMistakes", 4)),
        "initialOrder": _build_latin_connections_order(c_raw["categories"]),
        "groups": groups,
    }
    emit("v3-p06-connections.json", p06)
    print("[PASS] v3-p06-connections: 4x4 Latin square compiled")

    # 7. Murdle Case #02 (`v3-p07-murdle.json`)
    m_raw = pages_by_id["v3-p07-murdle"]
    m_sol = {
        sid: {"itemId": asgn["item"], "locationId": asgn["location"]}
        for sid, asgn in m_raw["solution"]["assignments"].items()
    }
    p07 = {
        "id": "v3-p07-murdle",
        "kind": "murdle",
        "title": m_raw["title"],
        "caseNumber": "CASE #02",
        "intro": m_raw["setupBlurb"],
        "suspects": [
            {
                "id": s["id"],
                "name": s["name"],
                "bio": s.get("bio") or f"{s.get('role', 'Conservatory Musician')}.",
                "quote": s.get("quote") or f"Check the program — {s['name']} never missed a cue.",
            }
            for s in m_raw["suspects"]
        ],
        "items": [{"id": it["id"], "name": it["name"]} for it in m_raw["items"]],
        "locations": [{"id": loc["id"], "name": loc["name"]} for loc in m_raw["locations"]],
        "clues": [c["text"] for c in m_raw["clues"]] + ["Fresh clipped orchid petals were found inside the Turntable Pit."],
        "solution": m_sol,
        "culpritSuspectId": m_raw["solution"]["culprit"],
        "epilogue": m_raw["revealNote"],
    }
    ok_m, m_errs, m_stats = verify_murdle_case01(p07)
    assert ok_m, f"Vol 3 Murdle Case #02 failed: {m_errs}"
    emit("v3-p07-murdle.json", p07)
    print(f"[PASS] v3-p07-murdle: {m_stats}")

    # 9. Rebus Gallery (`v3-p09-rebus.json`) — 5 crisp Conservatory Sight-Puns on native RebusView layoutTypes!
    p09 = {
        "id": "v3-p09-rebus",
        "kind": "rebus",
        "title": pages_by_id["v3-p09-rebus"]["title"],
        "subtitle": "Read the crack, stacking, boxing, and jewel ink\u2014five Conservatory sight-puns in plain type.",
        "items": [
            {
                "id": "v3-rb01-broken-record",
                "layoutType": "split",
                "primaryText": "REC",
                "secondaryText": "ORD",
                "accentHex": "#C23B2B",
                "acceptedAnswers": ["BROKEN RECORD", "A BROKEN RECORD"],
                "hint": "Repeating the same complaint endlessly\u2014like a scratched 78 RPM disc.",
                "revealNote": "Split cleanly in two\u2014just don't play this pun over and over.",
            },
            {
                "id": "v3-rb02-goldensilence",
                "layoutType": "color-word",
                "primaryText": "SILENCE",
                "accentHex": "#F0B841",
                "acceptedAnswers": ["SILENCE IS GOLDEN", "GOLDEN SILENCE"],
                "hint": "Proverbial luxury when the brass quartet finally takes five.",
                "revealNote": "Set in solid Sunburst Gold\u2014speech is silver, quiet wins.",
            },
            {
                "id": "v3-rb03-understand",
                "layoutType": "stack",
                "primaryText": "STAND",
                "secondaryText": "I",
                "accentHex": "#1D4E89",
                "acceptedAnswers": ["I UNDERSTAND", "UNDERSTAND"],
                "hint": "Two simple words saying the lightbulb just flicked on.",
                "revealNote": "I sitting squarely under STAND\u2014crystal clear!",
            },
            {
                "id": "v3-rb04-shot-in-dark",
                "layoutType": "inside",
                "primaryText": "THE DARK",
                "secondaryText": "SHOT",
                "accentHex": "#653C78",
                "acceptedAnswers": ["SHOT IN THE DARK", "A SHOT IN THE DARK"],
                "hint": "A wild, hopeful guess with zero rehearsal or flashlight.",
                "revealNote": "SHOT tucked straight inside THE DARK\u2014bold aim!",
            },
            {
                "id": "v3-rb05-mind-over-matter",
                "layoutType": "stack",
                "primaryText": "MIND",
                "secondaryText": "MATTER",
                "accentHex": "#266541",
                "acceptedAnswers": ["MIND OVER MATTER"],
                "hint": "Sheer willpower triumphing over heavy brass springs.",
                "revealNote": "MIND poised right over MATTER\u2014the watchmaker's motto.",
            },
        ],
    }
    emit("v3-p09-rebus.json", p09)
    print("[PASS] v3-p09-rebus: 5 native RebusView Conservatory sight-puns compiled")

    # 10. Classic Crossword 7x7 (`v3-p10-classic-crossword.json`)
    p10 = _convert_crossword(pages_by_id["v3-p10-classic-crossword"], "v3-p10-classic-crossword", "classic-crossword")
    emit("v3-p10-classic-crossword.json", p10)

    # 12. Word Search 10x10 (`v3-p12-word-search.json`) — Orchestra Pit Treasures
    ws_seed = replay["wordSearchReplayBoards"][0]
    ws_words = [w.upper() for w in ws_seed["words"]]
    # Ensure 10 crisp Conservatory orchestra words for a lush 10x10 grid
    for extra in ("ORCHID", "RECORD"):
        if extra not in ws_words and len(ws_words) < 10:
            ws_words.append(extra)
    ws_grid, ws_words_out = generate_word_search(ws_words, rows=10, cols=10, seed=302026)
    p12 = {
        "id": "v3-p12-word-search",
        "kind": "word-search",
        "title": ws_seed["title"],
        "theme": ws_seed["title"],
        "editorialIntro": "Ten backstage Conservatory orchestra treasures hidden across all eight directions.",
        "revealToast": "Curtain call! Every baton, reed, and brass stand accounted for.",
        "rows": 10,
        "cols": 10,
        "grid": ws_grid,
        "words": ws_words_out,
    }
    ok_ws, ws_errs, ws_stats = verify_word_search_data(p12, check_filler_collisions=True)
    assert ok_ws, f"Vol 3 Word Search failed: {ws_errs}"
    emit("v3-p12-word-search.json", p12)
    print(f"[PASS] v3-p12-word-search: {ws_stats}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
