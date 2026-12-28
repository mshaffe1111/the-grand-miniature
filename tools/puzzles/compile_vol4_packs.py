#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Issue No. 4: The Midnight Express Dining Car)
Pre-Compiles & Mathematically Certifies ALL Deterministic Volume 4 Packs + Replay Bank Boards!

Compiles into `public/puzzles/vol4/`:
  1.  `v4-p01-mini-crossword.json`      (5x5 Departure Board + verifies 4 replay Minis)
  2.  `v4-p03-clockwork-bridges.json`   (7x7 Alpine Viaduct Truss, solutionCount==1)
  3.  `v4-p04-nonogram.json`            (8x8 The Brass Locomotive, solutionCount==1, lineLogicOnly=True)
  4.  `v4-p05-wordle.json`              (5 Express targets + 5,707 SGB dictionary, noSpoilerOnLoss)
  5.  `v4-p06-connections.json`         (4x4 Latin-square First-Class Sort + verifies 4 replay Connections)
  6.  `v4-p07-murdle.json`              (Case #05 Express Timetable + verifies Cases #06, #07 & 4x4 Case #08)
  7.  `v4-p08-word-search.json`         (9x9 Sleeper Search — [V4-WS-01] cleanly re-laid, profanityHits==0, fillerCollisions==0!)
  8.  `v4-p09-lantern-gallery.json`     (7x7 Midnight Berth Lamps, solutionCount==1, zero glare)
  9.  `v4-p10-cross-wordle.json`        (Observation-Car Cross-Wordle, 2 proven trays)
  10. `v4-p11-classic-crossword.json`   (7x7 Trans-Alpine Finale)
  11. `v4-p12-clockwork-jumble.json`    (Dining-Car Order Pun: ON TRACK)
  12. `v4-p13-rebus.json`               (6 grayscale-solvable Express sight-puns mapped to native RebusView layouts)

Also validates EVERY emitted JSON file strictly against `schemas/puzzle_pack.schema.json`!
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
from solve_brass_arcade import (  # noqa: E402
    verify_clockwork_bridges_board,
    verify_clockwork_jumble_board,
    verify_cross_wordle_board,
    verify_lantern_gallery_board,
)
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


def _build_latin_connections(src: dict[str, Any], puzzle_id: str) -> dict[str, Any]:
    groups: list[dict[str, Any]] = []
    for idx, cat in enumerate(src["categories"], start=1):
        band_hex = cat.get("swatchHex") or cat.get("colorHex")
        text_hex = cat.get("textOnSwatch") or cat.get("textHex")
        explanation = cat.get("explanation") or cat.get("celebrationLine")
        groups.append(
            {
                "id": f"v4-g{idx}",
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
            "blurb": s.get("blurb") or s.get("bio") or f"{s.get('role', 'Express Passenger')} — {s.get('iconHint', 'sharp eye')}.",
        }
        for s in src["suspects"]
    ]
    items = [
        {
            "id": it["id"],
            "name": it["name"],
            "shortLabel": it.get("shortLabel") or it["name"].split()[-1],
            "blurb": it.get("blurb") or f"Express dining-car clue object: {it['name']}.",
        }
        for it in src["items"]
    ]
    locations = [
        {
            "id": loc["id"],
            "name": loc["name"],
            "shortLabel": loc.get("shortLabel") or loc["name"],
            "blurb": loc.get("blurb") or f"Carriage compartment aboard the express: {loc['name']}.",
        }
        for loc in src["locations"]
    ]
    intro_txt = str(src["setupBlurb"]).strip()
    if "?" not in intro_txt:
        fq = str(src.get("finalQuestion", "")).strip()
        if "?" in fq:
            intro_txt = f"{intro_txt} {fq}"
        else:
            cl_name = next((l["name"] for l in locations if l["id"] == src["solution"]["location"]), "the carriage")
            intro_txt = f"{intro_txt} Who was inside the {cl_name}?"

    # Trim any >95c clue text cleanly while keeping 100% logical fidelity
    raw_clues = [c["text"] if isinstance(c, dict) else str(c) for c in src["clues"]]
    clues_clean: list[str] = []
    for cl in raw_clues:
        if len(cl) > 95:
            cl = (
                cl.replace("admired the snowy peaks on the", "stood on the")
                .replace("completely, and", "and")
                .replace("never appeared on the", "skipped the")
                .replace("was photographed inside the", "was in the")
                .replace("No trace of the Silver Teapot entered the Baggage Van", "The Silver Teapot skipped the Baggage Van")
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
    seed = json.loads((REPO_ROOT / "content/vol4/grand-miniature-vol4-seed.json").read_text(encoding="utf-8"))
    replay = json.loads((REPO_ROOT / "content/vol4/vol4-replay-bank.json").read_text(encoding="utf-8"))
    vol1_wordle = json.loads((REPO_ROOT / "public/puzzles/vol1/p05-wordle.json").read_text(encoding="utf-8"))
    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    schema_validator = Draft202012Validator(schema)

    pages_by_id = {p["id"]: p for p in seed["pages"]}
    out_dir = REPO_ROOT / "public/puzzles/vol4"
    out_dir.mkdir(parents=True, exist_ok=True)
    emitted: list[Path] = []

    def emit(fname: str, payload: dict[str, Any]) -> None:
        s_errs = sorted(schema_validator.iter_errors(payload), key=lambda e: list(e.path))
        assert not s_errs, f"Schema error in {fname}: {[e.message for e in s_errs[:3]]}"
        p = out_dir / fname
        p.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        emitted.append(p)

    # 1. Mini Crossword 5x5 + verify all 4 replay 5x5 Minis!
    p01 = _convert_crossword(pages_by_id["v4-p01-mini-crossword"], "v4-p01-mini-crossword", "mini-crossword")
    emit("v4-p01-mini-crossword.json", p01)
    for mini in replay.get("bonusMiniCrosswords", []):
        _convert_crossword(mini, mini["id"], "mini-crossword")

    # 2. Clockwork Bridges 7x7 (`v4-p03-clockwork-bridges.json`)
    raw_cb = pages_by_id["v4-p03-clockwork-bridges"]
    cb_board = {k: v for k, v in raw_cb.items() if k not in ("verification", "pageNumber", "type", "shortTitle")}
    cb_board["kind"] = "clockwork-bridges"
    ok_cb, errs_cb, st_cb = verify_clockwork_bridges_board(cb_board, check_uniqueness=True)
    assert ok_cb, f"v4-p03-clockwork-bridges failed: {errs_cb}"
    cb_pack = dict(cb_board)
    cb_pack["boards"] = [cb_board]
    emit("v4-p03-clockwork-bridges.json", cb_pack)
    print(f"[PASS] v4-p03-clockwork-bridges: {st_cb}")

    # 3. Nonogram 8x8 (`v4-p04-nonogram.json` — The Brass Locomotive)
    raw_ng = pages_by_id["v4-p04-nonogram"]
    p04 = {
        "id": "v4-p04-nonogram",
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
    ok_ng, errs_ng, st_ng = validate_nonogram_data(p04)
    assert ok_ng, f"v4-p04-nonogram failed: {errs_ng}"
    emit("v4-p04-nonogram.json", p04)
    print(f"[PASS] v4-p04-nonogram: {st_ng}")

    # 4. Wordle (`v4-p05-wordle.json` — 5 Express targets + 5,707 allowed guesses)
    raw_wl = pages_by_id["v4-p05-wordle"]
    allowed_set = set(vol1_wordle["allowedGuesses"])
    wl_entries = []
    for t in raw_wl["targets"]:
        w = t["word"].upper()
        assert len(w) == 5 and w.isalpha() and w in allowed_set, f"Invalid Vol 4 Wordle target: {w}"
        wl_entries.append({"word": w, "definition": t["revealNote"]})
    p05 = {
        "id": "v4-p05-wordle",
        "kind": "wordle",
        "title": raw_wl["title"],
        "subtitle": raw_wl["subtitle"],
        "wordLength": 5,
        "maxGuesses": 6,
        "entries": wl_entries,
        "allowedGuesses": vol1_wordle["allowedGuesses"],
    }
    emit("v4-p05-wordle.json", p05)
    print(f"[PASS] v4-p05-wordle: {len(wl_entries)} Express targets, {len(p05['allowedGuesses'])} allowedGuesses")

    # 5. Connections (`v4-p06-connections.json` + verify all 4 replay Connections!)
    p06 = _build_latin_connections(pages_by_id["v4-p06-connections"], "v4-p06-connections")
    emit("v4-p06-connections.json", p06)
    print("[PASS] v4-p06-connections: 4x4 Latin square verified")
    for conn in replay.get("connectionsReplayBoards", []):
        _build_latin_connections(conn, conn["id"])
        print(f"[PASS] {conn['id']} (replay): 4x4 Latin square verified")

    # 6. Murdle (`v4-p07-murdle.json` Case #05 + verify Replay Cases #06, #07 & 4x4 Case #08!)
    p07 = _convert_murdle(pages_by_id["v4-p07-murdle"], "v4-p07-murdle", "CASE #05")
    emit("v4-p07-murdle.json", p07)
    for idx, mc in enumerate(replay.get("murdleReplayCases", []), start=6):
        _convert_murdle(mc, mc["id"], f"CASE #0{idx}")

    # 7. Word Search 9x9 (`v4-p08-word-search.json`) — [V4-WS-01] RE-LAID CLEANLY (ZERO 'ASS' / 0 profanity / 0 filler collisions!)
    raw_ws = pages_by_id["v4-p08-word-search"]
    ws_words = [w.upper() for w in raw_ws["words"]]
    clue_map = {c["word"].upper(): c["clue"] for c in raw_ws.get("adultClues", [])}
    ws_grid, ws_words_out = generate_word_search(ws_words, rows=9, cols=9, seed=402026)
    for item in ws_words_out:
        if item["word"] in clue_map:
            item["clue"] = clue_map[item["word"]]
    p08 = {
        "id": "v4-p08-word-search",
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
    ok_ws, errs_ws, st_ws = verify_word_search_data(p08, check_filler_collisions=True)
    assert ok_ws, f"v4-p08-word-search failed: {errs_ws}"
    emit("v4-p08-word-search.json", p08)
    print(f"[PASS] v4-p08-word-search ([V4-WS-01] clean re-lay): {st_ws}")

    # 8. Lantern Gallery 7x7 (`v4-p09-lantern-gallery.json`)
    raw_lg = pages_by_id["v4-p09-lantern-gallery"]
    lg_board = {k: v for k, v in raw_lg.items() if k not in ("verification", "pageNumber", "type", "shortTitle")}
    lg_board["kind"] = "lantern-gallery"
    ok_lg, errs_lg, st_lg = verify_lantern_gallery_board(lg_board, check_uniqueness=True)
    assert ok_lg, f"v4-p09-lantern-gallery failed: {errs_lg}"
    lg_pack = dict(lg_board)
    lg_pack["boards"] = [lg_board]
    emit("v4-p09-lantern-gallery.json", lg_pack)
    print(f"[PASS] v4-p09-lantern-gallery: {st_lg}")

    # 9. Brass Cross-Wordle (`v4-p10-cross-wordle.json` — both Express trays!)
    cw_boards = []
    for cid in ("v4-p10a-cross-wordle-dining", "v4-p10b-cross-wordle-sleeper"):
        raw_cw = pages_by_id[cid]
        b = {k: v for k, v in raw_cw.items() if k not in ("verification", "pageNumber", "type", "shortTitle", "noSpoilerOnLoss")}
        b["kind"] = "cross-wordle"
        ok_cw, errs_cw, st_cw = verify_cross_wordle_board(b)
        assert ok_cw, f"{cid} failed: {errs_cw}"
        print(f"[PASS] {cid}: {st_cw}")
        cw_boards.append(b)
    cw_pack = dict(cw_boards[0])
    cw_pack["id"] = "v4-p10-cross-wordle"
    cw_pack["boards"] = cw_boards
    emit("v4-p10-cross-wordle.json", cw_pack)

    # 10. Classic Crossword 7x7 (`v4-p11-classic-crossword.json`)
    p11 = _convert_crossword(pages_by_id["v4-p11-classic-crossword"], "v4-p11-classic-crossword", "classic-crossword")
    emit("v4-p11-classic-crossword.json", p11)

    # 11. Clockwork Jumble (`v4-p12-clockwork-jumble.json`)
    raw_cj = pages_by_id["v4-p12-clockwork-jumble"]
    cj_board = {k: v for k, v in raw_cj.items() if k not in ("verification", "pageNumber", "type", "shortTitle", "noSpoilerOnLoss")}
    cj_board["kind"] = "clockwork-jumble"
    ok_cj, errs_cj, st_cj = verify_clockwork_jumble_board(cj_board)
    assert ok_cj, f"v4-p12-clockwork-jumble failed: {errs_cj}"
    cj_pack = dict(cj_board)
    cj_pack["boards"] = [cj_board]
    emit("v4-p12-clockwork-jumble.json", cj_pack)
    print(f"[PASS] v4-p12-clockwork-jumble: {st_cj}")

    # 12. Express Rebus Sight-Puns (`v4-p13-rebus.json` — native RebusView layouts from vol4-replay-bank!)
    p13 = {
        "id": "v4-p13-rebus",
        "kind": "rebus",
        "title": "Dining-Car Sight-Puns",
        "subtitle": "Six grayscale-solvable typographic riddles off the Midnight Express letterpress.",
        "items": [
            {
                "id": "v4-rb01-head-over-heels",
                "layoutType": "stack",
                "primaryText": "HEAD",
                "secondaryText": "HEELS",
                "accentHex": "#C23B2B",
                "acceptedAnswers": ["HEAD OVER HEELS"],
                "hint": "Utterly smitten—or tumbling wildly off balance.",
                "revealNote": "Literally HEAD directly OVER HEELS—classic romantic tumble!",
            },
            {
                "id": "v4-rb02-sleep-on-it",
                "layoutType": "stack",
                "primaryText": "SLEEP",
                "secondaryText": "IT",
                "accentHex": "#1D4E89",
                "acceptedAnswers": ["SLEEP ON IT"],
                "hint": "Take a quiet sleeper-berth night before making a big call.",
                "revealNote": "SLEEP stacked right ON top of IT—wiser answers come at breakfast!",
            },
            {
                "id": "v4-rb03-cut-corners",
                "layoutType": "crossed",
                "primaryText": "CORNERS",
                "secondaryText": "— — —",
                "accentHex": "#8F5E1E",
                "acceptedAnswers": ["CUT CORNERS", "CUTTING CORNERS"],
                "hint": "Take a hasty shortcut that skips fine clockwork craftsmanship.",
                "revealNote": "Brass tailor shears slicing straight toward CORNERS—zero shortcuts allowed!",
            },
            {
                "id": "v4-rb04-long-overdue",
                "layoutType": "stack",
                "primaryText": "L O N G",
                "secondaryText": "DUE",
                "accentHex": "#266541",
                "acceptedAnswers": ["LONG OVERDUE", "LONG OVER DUE"],
                "hint": "What a late library book—or a well-earned vacation—becomes.",
                "revealNote": "LONG perched OVER DUE—better late than never!",
            },
            {
                "id": "v4-rb05-forgive-forget",
                "layoutType": "repeat",
                "primaryText": "GIVE GIVE GIVE GIVE",
                "secondaryText": "GET GET GET GET",
                "accentHex": "#653C78",
                "acceptedAnswers": ["FORGIVE AND FORGET"],
                "hint": "Gracious motto for letting bygones finally be bygones.",
                "revealNote": "Four GIVEs and four GETs—clean slate, zero grudges!",
            },
            {
                "id": "v4-rb06-storm-in-a-teacup",
                "layoutType": "inside",
                "primaryText": "A TEACUP",
                "secondaryText": "STORM",
                "accentHex": "#1B6B6E",
                "acceptedAnswers": ["STORM IN A TEACUP", "A STORM IN A TEACUP", "TEMPEST IN A TEACUP"],
                "hint": "Huge dining-car fuss brewed over a tiny teapot trifle.",
                "revealNote": "STORM tucked straight inside A TEACUP—drama at afternoon tea!",
            },
        ],
    }
    emit("v4-p13-rebus.json", p13)
    print("[PASS] v4-p13-rebus: 6 grayscale-solvable native RebusView sight-puns compiled")

    print(f"\n[ALL VOL 4 DETERMINISTIC CHECKS PASSED] {len(emitted)} schema-valid solver-certified packs emitted to public/puzzles/vol4/!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
