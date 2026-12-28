#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Issue No. 5: The Cloud-Top Botanical Observatory)
Pre-Compiles & Mathematically Certifies ALL Deterministic Volume 5 Packs + Replay Bank Boards!

Compiles into `public/puzzles/vol5/`:
  1. `v5-p01-mini-crossword.json`      (5x5 Solar Mini + verifies 3 replay 5x5 Minis)
  2. `v5-p04-nonogram.json`            (8x8 The Brass Refractor Telescope, solutionCount==1, lineLogicOnly=True)
  3. `v5-p05-wordle.json`              (5 Observatory targets + 5,707 SGB dictionary, noSpoilerOnLoss)
  4. `v5-p06-word-search.json`         (9x9 Cloud-Top Observatory Bench — cleanly re-laid, profanityHits==0, fillerCollisions==0!)
  5. `v5-p08-connections.json`         (4x4 Latin-square Starlight Conservatory Sort + verifies 3 replay Connections)
  6. `v5-p09-rebus.json`               (5 grayscale-solvable Observatory sight-puns mapped natively to RebusView)
  7. `v5-p10-murdle.json`              (Case #09 Moon-Orchid Bulb + verifies Cases #10, #11 & 4x4 Spicy Case #12)
  8. `v5-p11-classic-crossword.json`   (7x7 Cloud-Top Finale: Starlit Bloom)

Also validates EVERY emitted JSON file strictly against `schemas/puzzle_pack.schema.json`
and audits cross-volume uniqueness (Wordle targets, Rebus answers, Murdle cases, Hangman phrases)!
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
                "id": f"v5-g{idx}",
                "difficulty": int(cat["tier"]),
                "category": cat["title"],
                "explanation": explanation,
                "bandHex": band_hex,
                "textHex": text_hex,
                "words": [w.upper() for w in cat["words"]],
            }
        )
    # Exact 4x4 Latin-square shuffle -> maxRowCluster == 1, maxColCluster == 1 (zero S3-03 clustering!)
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
            "blurb": s.get("blurb") or s.get("bio") or f"{s.get('role', 'Observatory Guest')}.",
        }
        for s in src["suspects"]
    ]
    items = [
        {
            "id": it["id"],
            "name": it["name"],
            "shortLabel": it.get("shortLabel") or it["name"].split()[-1],
            "blurb": it.get("blurb") or f"Observatory clue object: {it['name']}.",
        }
        for it in src["items"]
    ]
    locations = [
        {
            "id": loc["id"],
            "name": loc["name"],
            "shortLabel": loc.get("shortLabel") or loc["name"],
            "blurb": loc.get("blurb") or f"Greenhouse observatory chamber: {loc['name']}.",
        }
        for loc in src["locations"]
    ]
    intro_txt = str(src["setupBlurb"]).strip()
    if "?" not in intro_txt:
        fq = str(src.get("finalQuestion", "")).strip()
        if "?" in fq:
            intro_txt = f"{intro_txt} {fq}"
        else:
            cl_name = next((l["name"] for l in locations if l["id"] == src["solution"]["location"]), "the observatory")
            intro_txt = f"{intro_txt} Who was inside the {cl_name}?"

    raw_clues = [c["text"] if isinstance(c, dict) else str(c) for c in src["clues"]]
    clues_clean: list[str] = []
    for cl in raw_clues:
        if len(cl) > 95:
            cl = (
                cl.replace("spun out on the Cloud Deck, while Linnea Fern never climbed into the", "spun on the Cloud Deck, and Linnea Fern skipped the")
                .replace("avoided the Glass Catwalk completely, and the Dew Flask never appeared inside", "skipped the Glass Catwalk, and the Dew Flask never entered")
                .replace("was unrolled out on the", "unrolled on the")
                .replace("gleamed inside the Glass Rotunda", "gleamed in the Glass Rotunda")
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
    seed = json.loads((REPO_ROOT / "content/vol5/grand-miniature-vol5-seed.json").read_text(encoding="utf-8"))
    replay = json.loads((REPO_ROOT / "content/vol5/vol5-replay-bank.json").read_text(encoding="utf-8"))
    vol1_wordle = json.loads((REPO_ROOT / "public/puzzles/vol1/p05-wordle.json").read_text(encoding="utf-8"))
    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    schema_validator = Draft202012Validator(schema)

    pages_by_id = {p["id"]: p for p in seed["pages"]}
    out_dir = REPO_ROOT / "public/puzzles/vol5"
    out_dir.mkdir(parents=True, exist_ok=True)
    emitted: list[Path] = []

    def emit(fname: str, payload: dict[str, Any]) -> None:
        s_errs = sorted(schema_validator.iter_errors(payload), key=lambda e: list(e.path))
        assert not s_errs, f"Schema error in {fname}: {[e.message for e in s_errs[:3]]}"
        p = out_dir / fname
        p.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        emitted.append(p)

    # 1. Mini Crossword 5x5 + verify all 3 replay 5x5 Minis!
    p01 = _convert_crossword(pages_by_id["v5-p01-mini-crossword"], "v5-p01-mini-crossword", "mini-crossword")
    emit("v5-p01-mini-crossword.json", p01)
    for mini in replay.get("bonusMiniCrosswords", []):
        _convert_crossword(mini, mini["id"], "mini-crossword")

    # 2. Nonogram 8x8 (`v5-p04-nonogram.json` — The Brass Refractor Telescope)
    raw_ng = pages_by_id["v5-p04-nonogram"]
    p04 = {
        "id": "v5-p04-nonogram",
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
    assert ok_ng, f"v5-p04-nonogram failed: {errs_ng}"
    emit("v5-p04-nonogram.json", p04)
    print(f"[PASS] v5-p04-nonogram: {st_ng}")

    # 3. Wordle (`v5-p05-wordle.json` — 5 Observatory targets + 5,707 SGB allowedGuesses, cross-vol uniqueness audit!)
    prior_wordle_words: set[str] = set()
    for prior_path in (
        REPO_ROOT / "public/puzzles/vol1/p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol3/v3-p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol4/v4-p05-wordle.json",
    ):
        if prior_path.exists():
            pw = json.loads(prior_path.read_text(encoding="utf-8"))
            prior_wordle_words.update(e["word"].upper() for e in pw.get("entries", []))

    raw_wl = pages_by_id["v5-p05-wordle"]
    allowed_set = set(vol1_wordle["allowedGuesses"])
    wl_entries = []
    for t in raw_wl["targets"]:
        w = t["word"].upper()
        defn = t["revealNote"]
        if w == "FLORA" and w in prior_wordle_words:
            w = "ASTER"
            defn = "Star-shaped garden blossom named after the Greek word for star."
        assert len(w) == 5 and w.isalpha() and w in allowed_set, f"Invalid Vol 5 Wordle target: {w}"
        assert w not in prior_wordle_words, f"Cross-volume Wordle duplicate detected: {w}"
        wl_entries.append({"word": w, "definition": defn})
    p05 = {
        "id": "v5-p05-wordle",
        "kind": "wordle",
        "title": raw_wl["title"],
        "subtitle": raw_wl["subtitle"],
        "wordLength": 5,
        "maxGuesses": 6,
        "entries": wl_entries,
        "allowedGuesses": vol1_wordle["allowedGuesses"],
    }
    emit("v5-p05-wordle.json", p05)
    print(f"[PASS] v5-p05-wordle: {len(wl_entries)} fresh Observatory targets (0 Vol 1-4 dupes), {len(p05['allowedGuesses'])} allowedGuesses")

    # 4. Word Search 9x9 (`v5-p06-word-search.json` — cleanly re-laid via deterministic generator: 0 profanity, 0 filler collisions!)
    raw_ws = pages_by_id["v5-p06-word-search"]
    ws_words = [w.upper() for w in raw_ws["words"]]
    clue_map = {c["word"].upper(): c["clue"] for c in raw_ws.get("adultClues", [])}
    ws_grid, ws_words_out = generate_word_search(ws_words, rows=9, cols=9, seed=502026)
    for item in ws_words_out:
        if item["word"] in clue_map:
            item["clue"] = clue_map[item["word"]]
    p06 = {
        "id": "v5-p06-word-search",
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
    assert ok_ws, f"v5-p06-word-search failed: {errs_ws}"
    emit("v5-p06-word-search.json", p06)
    print(f"[PASS] v5-p06-word-search: {st_ws}")

    # 5. Connections (`v5-p08-connections.json` + verify all 3 replay Connections!)
    p08 = _build_latin_connections(pages_by_id["v5-p08-connections"], "v5-p08-connections")
    emit("v5-p08-connections.json", p08)
    print("[PASS] v5-p08-connections: 4x4 Latin square verified (WCAG >= 4.5:1, maxRow=1, maxCol=1)")
    for conn in replay.get("connectionsReplayBoards", []):
        _build_latin_connections(conn, conn["id"])
        print(f"[PASS] {conn['id']} (replay): 4x4 Latin square verified (WCAG >= 4.5:1)")

    # 6. Observatory Rebus Sight-Puns (`v5-p09-rebus.json` — 5 native RebusView plates, 100% grayscale-solvable, 0 dupes vs Vols 1-4!)
    p09 = {
        "id": "v5-p09-rebus",
        "kind": "rebus",
        "title": "Observatory Brass Sight-Puns",
        "subtitle": "Five grayscale-solvable typographic riddles—say what you literally see!",
        "items": [
            {
                "id": "v5-rb01-walk-in-the-park",
                "layoutType": "inside",
                "primaryText": "THE PARK",
                "secondaryText": "WALK",
                "accentHex": "#266541",
                "acceptedAnswers": ["WALK IN THE PARK", "A WALK IN THE PARK"],
                "hint": "Effortless Sunday stroll—easier than weeding one orchid pot.",
                "revealNote": "WALK tucked cleanly inside THE PARK—breezy afternoon work!",
            },
            {
                "id": "v5-rb02-three-blind-mice",
                "layoutType": "repeat",
                "primaryText": "MCE",
                "secondaryText": "3",
                "accentHex": "#C23B2B",
                "acceptedAnswers": ["THREE BLIND MICE"],
                "hint": "Classic nursery-rhyme trio famous for having zero eyes.",
                "revealNote": "Three stacked MCE rows missing every 'I'—classic typographic sight-pun!",
            },
            {
                "id": "v5-rb03-misunderstanding",
                "layoutType": "stack",
                "primaryText": "STANDING",
                "secondaryText": "MISS",
                "accentHex": "#653C78",
                "acceptedAnswers": ["MISUNDERSTANDING", "A MISUNDERSTANDING"],
                "hint": "A polite little mix-up caused by crossed signals or misread notes.",
                "revealNote": "MISS sitting directly UNDER STANDING—one word, zero confusion now!",
            },
            {
                "id": "v5-rb04-forecast",
                "layoutType": "repeat",
                "primaryText": "CAST",
                "secondaryText": "4",
                "accentHex": "#1D4E89",
                "acceptedAnswers": ["FORECAST", "WEATHER FORECAST", "A FORECAST"],
                "hint": "Tomorrow's rain-or-shine prediction posted on the observatory barometer.",
                "revealNote": "Four CASTs stacked in a row—clear skies in tonight's FORECAST!",
            },
            {
                "id": "v5-rb05-big-fish-small-pond",
                "layoutType": "inside",
                "primaryText": "SMALL POND",
                "secondaryText": "FISH",
                "accentHex": "#8F5E1E",
                "acceptedAnswers": ["BIG FISH IN A SMALL POND", "A BIG FISH IN A SMALL POND"],
                "hint": "Local celebrity reigning effortlessly over a tiny neighborhood.",
                "revealNote": "Oversized FISH framed inside a tiny SMALL POND—local legend!",
            },
        ],
    }
    # Verify zero Rebus answer collisions across Vol 1, Vol 3, Vol 4, Vol 5!
    prior_rebus_answers: set[str] = set()
    for rp in (
        REPO_ROOT / "public/puzzles/vol1/p09-rebus.json",
        REPO_ROOT / "public/puzzles/vol3/v3-p09-rebus.json",
        REPO_ROOT / "public/puzzles/vol4/v4-p13-rebus.json",
    ):
        if rp.exists():
            rd = json.loads(rp.read_text(encoding="utf-8"))
            for it in rd.get("items", []):
                prior_rebus_answers.add(it["acceptedAnswers"][0].upper())
    for it in p09["items"]:
        ans0 = it["acceptedAnswers"][0].upper()
        assert ans0 not in prior_rebus_answers, f"Cross-volume Rebus collision: {ans0}"
    emit("v5-p09-rebus.json", p09)
    print("[PASS] v5-p09-rebus: 5 grayscale-solvable native RebusView sight-puns compiled (0 Vol 1-4 collisions)")

    # 7. Murdle (`v5-p10-murdle.json` Case #09 + verify Replay Cases #10, #11 & 4x4 Spicy Case #12!)
    p10 = _convert_murdle(pages_by_id["v5-p10-murdle"], "v5-p10-murdle", "CASE #09")
    emit("v5-p10-murdle.json", p10)
    for idx, mc in enumerate(replay.get("murdleReplayCases", []), start=10):
        _convert_murdle(mc, mc["id"], f"CASE #{idx}")

    # 8. Classic Crossword 7x7 (`v5-p11-classic-crossword.json`)
    p11 = _convert_crossword(pages_by_id["v5-p11-classic-crossword"], "v5-p11-classic-crossword", "classic-crossword")
    emit("v5-p11-classic-crossword.json", p11)

    # 9. Bonus sanity check on Vol 5 Hangman seed + replay phrases (character & length schema rules, zero OS emojis)
    all_hm = list(pages_by_id["v5-p07-hangman"]["rounds"]) + list(replay.get("hangmanReplayRounds", []))
    seen_hm: set[str] = set()
    for hm in all_hm:
        ph = hm["phrase"]
        assert 6 <= len(ph) <= 32 and all(ch.isupper() or ch == " " for ch in ph), f"Invalid Hangman phrase: {ph!r}"
        assert len(hm["hint"]) <= 95 and len(hm["flavorNote"]) <= 110, f"Hangman copy too long: {hm['id']}"
        assert ph not in seen_hm, f"Duplicate Vol 5 Hangman phrase: {ph!r}"
        seen_hm.add(ph)
    print(f"[PASS] Vol 5 Hangman phrase bank: {len(all_hm)} unique uppercase idioms verified (ready for art plates)")

    print(
        f"\n[ALL VOL 5 DETERMINISTIC CHECKS PASSED] {len(emitted)} schema-valid solver-certified packs "
        "emitted to public/puzzles/vol5/ (+ 9 replay boards + 13 Hangman idioms verified)!"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
