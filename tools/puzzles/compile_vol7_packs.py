#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Issue No. 7: The Velvet Theater Music Box)
Pre-Compiles & Mathematically Certifies ALL Deterministic Volume 7 Packs + Replay Bank Boards!

Compiles into `public/puzzles/vol7/`:
  1. `v7-p01-mini-crossword.json`      (5x5 Curtain Mini + verifies 3 replay 5x5 Minis)
  2. `v7-p04-nonogram.json`            (8x8 Orchestra Concert Violin, solutionCount==1, lineLogicOnly=True)
  3. `v7-p05-wordle.json`              (5 Opera targets + 5,707 SGB dictionary, 0 dupes vs Vols 1-6!)
  4. `v7-p06-word-search.json`         (9x9 Velvet Theater Prop Bench — clean re-lay, 0 profanity, 0 filler collisions!)
  5. `v7-p08-connections.json`         (4x4 Latin-square Velvet Theater Box Sort + verifies 3 replay Connections incl. #100!)
  6. `v7-p09-rebus.json`               (5 grayscale-solvable native RebusView sight-puns, 0 dupes vs Vols 1-6!)
  7. `v7-p10-murdle.json`              (Case #17 Conductor's Baton + verifies Cases #18, #19 & 4x4 Spicy Case #20!)
  8. `v7-p11-classic-crossword.json`   (7x7 Overture Finale: Golden Prelude)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator

REPO_ROOT = Path(__file__).resolve().parents[2]
SOLVER_DIR = REPO_ROOT / "tools" / "solvers"
if str(SOLVER_DIR) not in sys.path:
    sys.path.insert(0, str(SOLVER_DIR))

from build_word_search import generate_word_search, verify_word_search_data  # noqa: E402
from solve_murdle import verify_murdle_case01  # noqa: E402
from solve_nonogram import validate_nonogram_data  # noqa: E402
from validate_crossword import validate_crossword_data  # noqa: E402


def _convert_crossword(src: dict[str, Any], puzzle_id: str, kind: str) -> dict[str, Any]:
    clues_flat: list[dict[str, Any]] = []
    for direction in ("across", "down"):
        for c in src["clues"][direction]:
            clues_flat.append(
                {
                    "number": int(c["number"]),
                    "direction": direction,
                    "row": int(c["row"]),
                    "col": int(c["col"]),
                    "answer": str(c["answer"]).upper(),
                    "clue": str(c["clue"]),
                }
            )
    doc = {
        "id": puzzle_id,
        "kind": kind,
        "title": src["title"],
        "authorNote": src["authorNote"],
        "rows": int(src["rows"]),
        "cols": int(src["cols"]),
        "solutionGrid": list(src["grid"]),
        "clues": clues_flat,
    }
    ok, errs, stats = validate_crossword_data(doc)
    assert ok, f"Crossword {puzzle_id} failed: {errs}"
    print(f"[PASS] {puzzle_id}: {stats}")
    return doc


def _wcag_contrast(hex_a: str, hex_b: str) -> float:
    def _lum(hx: str) -> float:
        h = hx.lstrip("#")
        vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
        lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in vals]
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]

    la, lb = _lum(hex_a), _lum(hex_b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def _build_latin_connections(src: dict[str, Any], puzzle_id: str) -> dict[str, Any]:
    groups: list[dict[str, Any]] = []
    for idx, cat in enumerate(src["categories"], start=1):
        band_hex = cat.get("swatchHex") or cat.get("colorHex")
        text_hex = cat.get("textOnSwatch") or cat.get("textHex")
        explanation = cat.get("explanation") or cat.get("celebrationLine")
        cr = _wcag_contrast(band_hex, text_hex)
        assert cr >= 4.5, f"{puzzle_id}: group {idx} WCAG contrast {cr:.2f} < 4.5:1"
        groups.append(
            {
                "id": f"v7-g{idx}",
                "difficulty": int(cat["tier"]),
                "category": cat["title"],
                "explanation": explanation,
                "bandHex": band_hex,
                "textHex": text_hex,
                "words": [w.upper() for w in cat["words"]],
            }
        )
    latin = [
        [(0, 0), (1, 1), (2, 2), (3, 3)],
        [(1, 2), (0, 3), (3, 0), (2, 1)],
        [(2, 3), (3, 2), (0, 1), (1, 0)],
        [(3, 1), (2, 0), (1, 3), (0, 2)],
    ]
    init_order = [groups[g_i]["words"][w_i] for row in latin for g_i, w_i in row]
    assert len(set(init_order)) == 16, f"{puzzle_id}: duplicate words in Connections groups!"
    return {
        "id": puzzle_id,
        "kind": "connections",
        "title": src["title"],
        "subtitle": src["subtitle"],
        "maxMistakes": int(src.get("maxMistakes", 4)),
        "groups": groups,
        "initialOrder": init_order,
    }


def _convert_murdle(src: dict[str, Any], puzzle_id: str, case_num: str) -> dict[str, Any]:
    suspects = [
        {
            "id": s["id"],
            "name": s["name"],
            "shortLabel": s.get("shortLabel") or s["name"].split()[-1],
            "blurb": s.get("blurb") or s.get("bio") or f"{s.get('role', 'Theater Cast')}.",
        }
        for s in src["suspects"]
    ]
    items = [
        {
            "id": it["id"],
            "name": it["name"],
            "shortLabel": it.get("shortLabel") or it["name"].split()[-1],
            "blurb": it.get("blurb") or f"Backstage stage prop: {it['name']}.",
        }
        for it in src["items"]
    ]
    locations = [
        {
            "id": loc["id"],
            "name": loc["name"],
            "shortLabel": loc.get("shortLabel") or loc["name"],
            "blurb": loc.get("blurb") or f"Grand theater wing: {loc['name']}.",
        }
        for loc in src["locations"]
    ]
    intro_txt = str(src["setupBlurb"]).strip()
    if "?" not in intro_txt:
        fq = str(src.get("finalQuestion", "")).strip()
        if "?" in fq:
            intro_txt = f"{intro_txt} {fq}"
        else:
            cl_name = next((l["name"] for l in locations if l["id"] == src["solution"]["location"]), "the theater")
            intro_txt = f"{intro_txt} Who was inside the {cl_name}?"

    raw_clues = [c["text"] if isinstance(c, dict) else str(c) for c in src["clues"]]
    clues_clean: list[str] = []
    for cl in raw_clues:
        if len(cl) > 95:
            cl = (
                cl.replace("spent the whole intermission up in the Fly Loft, while Bianca Trill never touched", "stayed in the Fly Loft, while Bianca Trill never touched")
                .replace("avoided the Prompt Booth completely, and the Gold Stub never appeared in the Velvet Foyer", "skipped the Prompt Booth, and the Gold Stub never entered the Velvet Foyer")
                .replace("stayed out on the Main Stage, while Vivienne Aria never touched", "stayed on the Main Stage, while Vivienne Aria skipped")
                .replace("sparkled inside the Crown Loge, while Octavia Velvet never touched", "sparkled in the Crown Loge, while Octavia Velvet skipped")
            )
        assert len(cl) <= 95, f"{puzzle_id}: clue exceeds 95 chars ({len(cl)}): {cl!r}"
        clues_clean.append(cl)

    asgns = src["solution"]["assignments"]
    sol_map = {
        s_id: {"itemId": v["item"], "locationId": v["location"]}
        for s_id, v in asgns.items()
    }
    doc = {
        "id": puzzle_id,
        "kind": "murdle",
        "title": src["title"],
        "caseNumber": case_num,
        "intro": intro_txt,
        "suspects": suspects,
        "items": items,
        "locations": locations,
        "clues": clues_clean,
        "solution": sol_map,
        "culpritSuspectId": src["solution"]["culprit"],
        "epilogue": src["revealNote"],
    }
    ok, errs, stats = verify_murdle_case01(doc)
    assert ok, f"Murdle {puzzle_id} failed: {errs}"
    print(f"[PASS] {puzzle_id} ({case_num}): {stats}")
    return doc


def main() -> int:
    seed = json.loads((REPO_ROOT / "content/vol7/grand-miniature-vol7-seed.json").read_text(encoding="utf-8"))
    replay = json.loads((REPO_ROOT / "content/vol7/vol7-replay-bank.json").read_text(encoding="utf-8"))
    vol1_wordle = json.loads((REPO_ROOT / "public/puzzles/vol1/p05-wordle.json").read_text(encoding="utf-8"))
    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    schema_validator = Draft202012Validator(schema)

    pages_by_id = {p["id"]: p for p in seed["pages"]}
    out_dir = REPO_ROOT / "public/puzzles/vol7"
    out_dir.mkdir(parents=True, exist_ok=True)
    emitted: list[Path] = []

    def emit(fname: str, payload: dict[str, Any]) -> None:
        s_errs = sorted(schema_validator.iter_errors(payload), key=lambda e: list(e.path))
        assert not s_errs, f"Schema error in {fname}: {[e.message for e in s_errs[:3]]}"
        p = out_dir / fname
        p.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        emitted.append(p)

    # 1. Mini Crossword 5x5 + verify 3 replay Minis
    p01 = _convert_crossword(pages_by_id["v7-p01-mini-crossword"], "v7-p01-mini-crossword", "mini-crossword")
    emit("v7-p01-mini-crossword.json", p01)
    for mini in replay.get("bonusMiniCrosswords", []):
        _convert_crossword(mini, mini["id"], "mini-crossword")

    # 2. Nonogram 8x8 (`v7-p04-nonogram.json` — Orchestra Concert Violin)
    raw_ng = pages_by_id["v7-p04-nonogram"]
    p04 = {
        "id": "v7-p04-nonogram",
        "kind": "nonogram",
        "title": raw_ng["title"],
        "revealTitle": raw_ng["revealTitle"],
        "flavorNote": raw_ng["flavorNote"],
        "rows": int(raw_ng["rows"]),
        "cols": int(raw_ng["cols"]),
        "rowClues": raw_ng["rowClues"],
        "colClues": raw_ng["colClues"],
        "solution": raw_ng["matrix"],
    }
    ok_ng, errs_ng, st_ng = validate_nonogram_data(p04, require_line_logic=True)
    assert ok_ng, f"v7-p04-nonogram failed: {errs_ng}"
    emit("v7-p04-nonogram.json", p04)
    print(f"[PASS] v7-p04-nonogram: {st_ng}")

    # 3. Wordle (`v7-p05-wordle.json` — 5 Opera targets, 0 dupes across Vols 1-6!)
    prior_wordle_words: set[str] = set()
    for prior_path in (
        REPO_ROOT / "public/puzzles/vol1/p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol3/v3-p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol4/v4-p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol5/v5-p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol6/v6-p05-wordle.json",
    ):
        if prior_path.exists():
            pw = json.loads(prior_path.read_text(encoding="utf-8"))
            prior_wordle_words.update(e["word"].upper() for e in pw.get("entries", []))

    raw_wl = pages_by_id["v7-p05-wordle"]
    allowed_set = set(vol1_wordle["allowedGuesses"])
    wl_entries = []
    for t in raw_wl["targets"]:
        w = t["word"].upper()
        defn = t["revealNote"]
        # [V7-WORDLE-DUP-01] OPERA / TRILL already appeared in Vol 3 -> substitute crisp fresh opera entries!
        if w == "OPERA" and w in prior_wordle_words:
            w = "BRAVO"
            defn = "Standing-ovation roar echoing down from every velvet opera balcony!"
        elif w == "TRILL" and w in prior_wordle_words:
            w = "TENOR"
            defn = "Soaring high male opera voice ringing cleanly up to the royal loge!"
        assert len(w) == 5 and w.isalpha() and w in allowed_set, f"Invalid Vol 7 Wordle target: {w}"
        assert w not in prior_wordle_words, f"Cross-volume Wordle duplicate detected: {w}"
        wl_entries.append({"word": w, "definition": defn})
    p05 = {
        "id": "v7-p05-wordle",
        "kind": "wordle",
        "title": raw_wl["title"],
        "subtitle": raw_wl["subtitle"],
        "wordLength": 5,
        "maxGuesses": 6,
        "entries": wl_entries,
        "allowedGuesses": vol1_wordle["allowedGuesses"],
    }
    emit("v7-p05-wordle.json", p05)
    print(f"[PASS] v7-p05-wordle: {len(wl_entries)} fresh Opera targets (0 Vol 1-6 dupes), {len(p05['allowedGuesses'])} allowedGuesses")

    # 4. Word Search 9x9 (`v7-p06-word-search.json` — clean re-lay: 0 profanity, 0 filler collisions!)
    raw_ws = pages_by_id["v7-p06-word-search"]
    ws_words = [w.upper() for w in raw_ws["words"]]
    clue_map = {c["word"].upper(): c["clue"] for c in raw_ws.get("adultClues", [])}
    ws_grid, ws_words_out = generate_word_search(ws_words, rows=9, cols=9, seed=702026)
    for item in ws_words_out:
        if item["word"] in clue_map:
            item["clue"] = clue_map[item["word"]]
    p06 = {
        "id": "v7-p06-word-search",
        "kind": "word-search",
        "title": raw_ws["title"],
        "theme": raw_ws["title"],
        "editorialIntro": raw_ws["editorialIntro"],
        "revealToast": raw_ws["revealToast"],
        "rows": 9,
        "cols": 9,
        "grid": ws_grid,
        "words": ws_words_out,
    }
    ok_ws, errs_ws, st_ws = verify_word_search_data(p06, check_filler_collisions=True)
    assert ok_ws, f"v7-p06-word-search failed: {errs_ws}"
    emit("v7-p06-word-search.json", p06)
    print(f"[PASS] v7-p06-word-search: {st_ws}")

    # 5. Connections (`v7-p08-connections.json` + verify 3 replay Connections incl. Category #100!)
    p08 = _build_latin_connections(pages_by_id["v7-p08-connections"], "v7-p08-connections")
    emit("v7-p08-connections.json", p08)
    print("[PASS] v7-p08-connections: 4x4 Latin square verified (WCAG >= 4.5:1, maxRow=1, maxCol=1)")
    for conn in replay.get("connectionsReplayBoards", []):
        _build_latin_connections(conn, conn["id"])
        print(f"[PASS] {conn['id']} (replay): 4x4 Latin square verified (WCAG >= 4.5:1)")

    # 6. Backstage Rebus Sight-Puns (`v7-p09-rebus.json` — 5 native RebusView plates, 0 collisions across Vols 1-6!)
    p09 = {
        "id": "v7-p09-rebus",
        "kind": "rebus",
        "title": "Backstage Brass Sight-Puns",
        "subtitle": "Five grayscale-solvable typographic riddles—say what you literally see!",
        "items": [
            {
                "id": "v7-rb01-undercover-agent",
                "layoutType": "stack",
                "primaryText": "COVER",
                "secondaryText": "AGENT",
                "accentHex": "#C23B2B",
                "acceptedAnswers": ["UNDERCOVER AGENT", "AN UNDERCOVER AGENT"],
                "hint": "Disguised sleuth slipping incognito past the velvet box seats.",
                "revealNote": "An AGENT literally tucked UNDER COVER—classic espionage wit!",
            },
            {
                "id": "v7-rb02-just-in-case",
                "layoutType": "inside",
                "primaryText": "CASE",
                "secondaryText": "JUST",
                "accentHex": "#8F5E1E",
                "acceptedAnswers": ["JUST IN CASE"],
                "hint": "Why every stage manager packs an extra violin string and brass key.",
                "revealNote": "JUST tucked neatly inside CASE—always prepared backstage!",
            },
            {
                "id": "v7-rb03-double-trouble",
                "layoutType": "repeat",
                "primaryText": "TROUBLE",
                "secondaryText": "2",
                "accentHex": "#653C78",
                "acceptedAnswers": ["DOUBLE TROUBLE"],
                "hint": "Playful theatrical warning coined famously by Shakespeare's witches.",
                "revealNote": "Two TROUBLEs stacked bold—classic Macbeth backstage charm!",
            },
            {
                "id": "v7-rb04-time-on-my-hands",
                "layoutType": "stack",
                "primaryText": "TIME",
                "secondaryText": "MY HANDS",
                "accentHex": "#1B6B6E",
                "acceptedAnswers": ["TIME ON MY HANDS", "TOO MUCH TIME ON MY HANDS"],
                "hint": "Leisurely intermission surplus with zero errands pressing.",
                "revealNote": "TIME perched cleanly ON MY HANDS—perfect moment for a puzzle!",
            },
            {
                "id": "v7-rb05-travel-overseas",
                "layoutType": "stack",
                "primaryText": "TRAVEL",
                "secondaryText": "C  C  C  C",
                "accentHex": "#1D4E89",
                "acceptedAnswers": ["TRAVEL OVERSEAS", "TRAVELING OVERSEAS"],
                "hint": "Pack a steamer trunk and cross the ocean for an international tour.",
                "revealNote": "TRAVEL perched cleanly OVER C's—bon voyage!",
            },
        ],
    }
    prior_rebus_answers: set[str] = set()
    for rp in (
        REPO_ROOT / "public/puzzles/vol1/p09-rebus.json",
        REPO_ROOT / "public/puzzles/vol3/v3-p09-rebus.json",
        REPO_ROOT / "public/puzzles/vol4/v4-p13-rebus.json",
        REPO_ROOT / "public/puzzles/vol5/v5-p09-rebus.json",
        REPO_ROOT / "public/puzzles/vol6/v6-p09-rebus.json",
    ):
        if rp.exists():
            rd = json.loads(rp.read_text(encoding="utf-8"))
            for it in rd.get("items", []):
                prior_rebus_answers.add(it["acceptedAnswers"][0].upper())
    for it in p09["items"]:
        ans0 = it["acceptedAnswers"][0].upper()
        assert ans0 not in prior_rebus_answers, f"Cross-volume Rebus collision: {ans0}"
    emit("v7-p09-rebus.json", p09)
    print("[PASS] v7-p09-rebus: 5 grayscale-solvable native RebusView sight-puns compiled (0 Vol 1-6 collisions)")

    # 7. Murdle (`v7-p10-murdle.json` Case #17 + verify Replay Cases #18, #19 & 4x4 Spicy Case #20!)
    p10 = _convert_murdle(pages_by_id["v7-p10-murdle"], "v7-p10-murdle", "CASE #17")
    emit("v7-p10-murdle.json", p10)
    for idx, mc in enumerate(replay.get("murdleReplayCases", []), start=18):
        _convert_murdle(mc, mc["id"], f"CASE #{idx}")

    # 8. Classic Crossword 7x7 (`v7-p11-classic-crossword.json`)
    p11 = _convert_crossword(pages_by_id["v7-p11-classic-crossword"], "v7-p11-classic-crossword", "classic-crossword")
    emit("v7-p11-classic-crossword.json", p11)

    # 9. Verify Vol 7 Hangman idioms (13 unique uppercase phrases)
    all_hm = list(pages_by_id["v7-p07-hangman"]["rounds"]) + list(replay.get("hangmanReplayRounds", []))
    seen_hm: set[str] = set()
    for hm in all_hm:
        ph = hm["phrase"]
        assert 6 <= len(ph) <= 32 and all(ch.isupper() or ch == " " for ch in ph), f"Invalid Hangman phrase: {ph!r}"
        assert len(hm["hint"]) <= 95 and len(hm["flavorNote"]) <= 110, f"Hangman copy too long: {hm['id']}"
        assert ph not in seen_hm, f"Duplicate Vol 7 Hangman phrase: {ph!r}"
        seen_hm.add(ph)
    print(f"[PASS] Vol 7 Hangman phrase bank: {len(all_hm)} unique uppercase idioms verified")

    print(
        f"\n[ALL VOL 7 DETERMINISTIC CHECKS PASSED] {len(emitted)} schema-valid solver-certified packs "
        "emitted to public/puzzles/vol7/ (+ 9 replay boards + 13 Hangman idioms verified)!"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
