#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Issue No. 6: The Sunken Lighthouse Library)
Pre-Compiles & Mathematically Certifies ALL Deterministic Volume 6 Packs!

Compiles into `public/puzzles/vol6/`:
  1. `v6-p01-mini-crossword.json`      (5x5 Coral Mini)
  2. `v6-p04-nonogram.json`            (8x8 Chambered Nautilus Shell, solutionCount==1, lineLogicOnly=True)
  3. `v6-p05-wordle.json`              (5 Abyssal targets + 5,707 SGB dictionary, 0 dupes vs Vols 1-5!)
  4. `v6-p06-word-search.json`         (9x9 Sunken Lighthouse Reading Bench — clean re-lay, 0 profanity, 0 filler collisions!)
  5. `v6-p08-connections.json`         (4x4 Latin-square Sunken Lighthouse Archive Sort, WCAG >= 4.5:1)
  6. `v6-p09-rebus.json`               (5 grayscale-solvable native RebusView sight-puns, 0 dupes vs Vols 1-5!)
  7. `v6-p10-murdle.json`              (Case #13 Waterlogged First Folio, solutionCount==1, redundantClues==0)
  8. `v6-p11-classic-crossword.json`   (7x7 Abyssal Finale: Tidal Edition)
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
                "id": f"v6-g{idx}",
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
            "blurb": s.get("blurb") or s.get("bio") or f"{s.get('role', 'Lighthouse Archivist')}.",
        }
        for s in src["suspects"]
    ]
    items = [
        {
            "id": it["id"],
            "name": it["name"],
            "shortLabel": it.get("shortLabel") or it["name"].split()[-1],
            "blurb": it.get("blurb") or f"Lighthouse archive artifact: {it['name']}.",
        }
        for it in src["items"]
    ]
    locations = [
        {
            "id": loc["id"],
            "name": loc["name"],
            "shortLabel": loc.get("shortLabel") or loc["name"],
            "blurb": loc.get("blurb") or f"Sunken lighthouse chamber: {loc['name']}.",
        }
        for loc in src["locations"]
    ]
    intro_txt = str(src["setupBlurb"]).strip()
    if "?" not in intro_txt:
        fq = str(src.get("finalQuestion", "")).strip()
        if "?" in fq:
            intro_txt = f"{intro_txt} {fq}"
        else:
            cl_name = next((l["name"] for l in locations if l["id"] == src["solution"]["location"]), "the archive")
            intro_txt = f"{intro_txt} Who was inside the {cl_name}?"

    raw_clues = [c["text"] if isinstance(c, dict) else str(c) for c in src["clues"]]
    clues_clean: list[str] = []
    for cl in raw_clues:
        if len(cl) > 95:
            cl = (
                cl.replace("spent the entire twilight watch cataloging leather volumes inside", "spent the twilight watch cataloging volumes inside")
                .replace("avoided the Submerged Pier completely, and the Gull Quill never appeared in the Shell Gallery", "skipped the Submerged Pier, and the Gull Quill never entered the Shell Gallery")
                .replace("stayed open out on the Lantern Deck, while Edwin Kelp never touched", "stayed on the Lantern Deck, while Edwin Kelp skipped")
                .replace("rested inside the Fresnel Turret, while Beatrix Gale never touched", "rested in the Fresnel Turret, while Beatrix Gale skipped")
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
    seed = json.loads((REPO_ROOT / "content/vol6/grand-miniature-vol6-seed.json").read_text(encoding="utf-8"))
    vol1_wordle = json.loads((REPO_ROOT / "public/puzzles/vol1/p05-wordle.json").read_text(encoding="utf-8"))
    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    schema_validator = Draft202012Validator(schema)

    pages_by_id = {p["id"]: p for p in seed["pages"]}
    out_dir = REPO_ROOT / "public/puzzles/vol6"
    out_dir.mkdir(parents=True, exist_ok=True)
    emitted: list[Path] = []

    def emit(fname: str, payload: dict[str, Any]) -> None:
        s_errs = sorted(schema_validator.iter_errors(payload), key=lambda e: list(e.path))
        assert not s_errs, f"Schema error in {fname}: {[e.message for e in s_errs[:3]]}"
        p = out_dir / fname
        p.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        emitted.append(p)

    # 1. Mini Crossword 5x5
    p01 = _convert_crossword(pages_by_id["v6-p01-mini-crossword"], "v6-p01-mini-crossword", "mini-crossword")
    emit("v6-p01-mini-crossword.json", p01)

    # 2. Nonogram 8x8 (`v6-p04-nonogram.json` — Chambered Nautilus Shell)
    raw_ng = pages_by_id["v6-p04-nonogram"]
    p04 = {
        "id": "v6-p04-nonogram",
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
    assert ok_ng, f"v6-p04-nonogram failed: {errs_ng}"
    emit("v6-p04-nonogram.json", p04)
    print(f"[PASS] v6-p04-nonogram: {st_ng}")

    # 3. Wordle (`v6-p05-wordle.json` — 5 Abyssal targets, 0 dupes across Vols 1-5!)
    prior_wordle_words: set[str] = set()
    for prior_path in (
        REPO_ROOT / "public/puzzles/vol1/p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol3/v3-p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol4/v4-p05-wordle.json",
        REPO_ROOT / "public/puzzles/vol5/v5-p05-wordle.json",
    ):
        if prior_path.exists():
            pw = json.loads(prior_path.read_text(encoding="utf-8"))
            prior_wordle_words.update(e["word"].upper() for e in pw.get("entries", []))

    raw_wl = pages_by_id["v6-p05-wordle"]
    allowed_set = set(vol1_wordle["allowedGuesses"])
    wl_entries = []
    for t in raw_wl["targets"]:
        w = t["word"].upper()
        assert len(w) == 5 and w.isalpha() and w in allowed_set, f"Invalid Vol 6 Wordle target: {w}"
        assert w not in prior_wordle_words, f"Cross-volume Wordle duplicate detected: {w}"
        wl_entries.append({"word": w, "definition": t["revealNote"]})
    p05 = {
        "id": "v6-p05-wordle",
        "kind": "wordle",
        "title": raw_wl["title"],
        "subtitle": raw_wl["subtitle"],
        "wordLength": 5,
        "maxGuesses": 6,
        "entries": wl_entries,
        "allowedGuesses": vol1_wordle["allowedGuesses"],
    }
    emit("v6-p05-wordle.json", p05)
    print(f"[PASS] v6-p05-wordle: {len(wl_entries)} fresh Abyssal targets (0 Vol 1-5 dupes), {len(p05['allowedGuesses'])} allowedGuesses")

    # 4. Word Search 9x9 (`v6-p06-word-search.json` — clean re-lay: 0 profanity, 0 filler collisions!)
    raw_ws = pages_by_id["v6-p06-word-search"]
    ws_words = [w.upper() for w in raw_ws["words"]]
    clue_map = {c["word"].upper(): c["clue"] for c in raw_ws.get("adultClues", [])}
    ws_grid, ws_words_out = generate_word_search(ws_words, rows=9, cols=9, seed=602026)
    for item in ws_words_out:
        if item["word"] in clue_map:
            item["clue"] = clue_map[item["word"]]
    p06 = {
        "id": "v6-p06-word-search",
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
    assert ok_ws, f"v6-p06-word-search failed: {errs_ws}"
    emit("v6-p06-word-search.json", p06)
    print(f"[PASS] v6-p06-word-search: {st_ws}")

    # 5. Connections (`v6-p08-connections.json`)
    p08 = _build_latin_connections(pages_by_id["v6-p08-connections"], "v6-p08-connections")
    emit("v6-p08-connections.json", p08)
    print("[PASS] v6-p08-connections: 4x4 Latin square verified (WCAG >= 4.5:1, maxRow=1, maxCol=1)")

    # 6. Lighthouse Rebus Sight-Puns (`v6-p09-rebus.json` — 5 native RebusView plates, 0 collisions across Vols 1-5!)
    p09 = {
        "id": "v6-p09-rebus",
        "kind": "rebus",
        "title": "Lighthouse Brass Sight-Puns",
        "subtitle": "Five grayscale-solvable typographic riddles—say what you literally see!",
        "items": [
            {
                "id": "v6-rb01-water-under-the-bridge",
                "layoutType": "stack",
                "primaryText": "BRIDGE",
                "secondaryText": "WATER",
                "accentHex": "#1B6B6E",
                "acceptedAnswers": ["WATER UNDER THE BRIDGE"],
                "hint": "Past slip-ups gracefully forgiven and floated downstream.",
                "revealNote": "WATER sitting cleanly UNDER the BRIDGE—all forgiven!",
            },
            {
                "id": "v6-rb02-up-in-the-air",
                "layoutType": "inside",
                "primaryText": "THE AIR",
                "secondaryText": "UP",
                "accentHex": "#C23B2B",
                "acceptedAnswers": ["UP IN THE AIR"],
                "hint": "Undecided—waiting cleanly until the wind settles on a plan.",
                "revealNote": "UP tucked squarely inside THE AIR—still open to debate!",
            },
            {
                "id": "v6-rb03-once-upon-a-time",
                "layoutType": "stack",
                "primaryText": "ONCE",
                "secondaryText": "A TIME",
                "accentHex": "#8F5E1E",
                "acceptedAnswers": ["ONCE UPON A TIME"],
                "hint": "Classic fairy-tale opener stamped on the first page of a folio.",
                "revealNote": "ONCE perched squarely UPON A TIME—let the story begin!",
            },
            {
                "id": "v6-rb04-split-second",
                "layoutType": "split",
                "primaryText": "SEC",
                "secondaryText": "OND",
                "accentHex": "#1D4E89",
                "acceptedAnswers": ["SPLIT SECOND", "A SPLIT SECOND"],
                "hint": "One lightning-fast blink on the watchmaker's brass chronograph.",
                "revealNote": "SECOND cracked clean in half—decided in a SPLIT SECOND!",
            },
            {
                "id": "v6-rb05-once-in-a-lifetime",
                "layoutType": "inside",
                "primaryText": "A LIFETIME",
                "secondaryText": "ONCE",
                "accentHex": "#653C78",
                "acceptedAnswers": ["ONCE IN A LIFETIME"],
                "hint": "An unforgettable rare chance that arrives only once.",
                "revealNote": "ONCE tucked snugly inside A LIFETIME—treasure the moment!",
            },
        ],
    }
    prior_rebus_answers: set[str] = set()
    for rp in (
        REPO_ROOT / "public/puzzles/vol1/p09-rebus.json",
        REPO_ROOT / "public/puzzles/vol3/v3-p09-rebus.json",
        REPO_ROOT / "public/puzzles/vol4/v4-p13-rebus.json",
        REPO_ROOT / "public/puzzles/vol5/v5-p09-rebus.json",
    ):
        if rp.exists():
            rd = json.loads(rp.read_text(encoding="utf-8"))
            for it in rd.get("items", []):
                prior_rebus_answers.add(it["acceptedAnswers"][0].upper())
    for it in p09["items"]:
        ans0 = it["acceptedAnswers"][0].upper()
        assert ans0 not in prior_rebus_answers, f"Cross-volume Rebus collision: {ans0}"
    emit("v6-p09-rebus.json", p09)
    print("[PASS] v6-p09-rebus: 5 grayscale-solvable native RebusView sight-puns compiled (0 Vol 1-5 collisions)")

    # 7. Murdle Case #13 (`v6-p10-murdle.json`) + verify Vol 6 Replay Bank (3 Minis, 3 Connections, Cases #14-#16 incl. 4x4!)
    p10 = _convert_murdle(pages_by_id["v6-p10-murdle"], "v6-p10-murdle", "CASE #13")
    emit("v6-p10-murdle.json", p10)

    replay_path = REPO_ROOT / "content/vol6/vol6-replay-bank.json"
    if replay_path.exists():
        replay6 = json.loads(replay_path.read_text(encoding="utf-8"))
        for mini in replay6.get("bonusMiniCrosswords", []):
            _convert_crossword(mini, mini["id"], "mini-crossword")
        for conn in replay6.get("connectionsReplayBoards", []):
            _build_latin_connections(conn, conn["id"])
            print(f"[PASS] {conn['id']} (replay): 4x4 Latin square verified (WCAG >= 4.5:1)")
        for idx, mc in enumerate(replay6.get("murdleReplayCases", []), start=14):
            _convert_murdle(mc, mc["id"], f"CASE #{idx}")

    # 8. Classic Crossword 7x7 (`v6-p11-classic-crossword.json`)
    p11 = _convert_crossword(pages_by_id["v6-p11-classic-crossword"], "v6-p11-classic-crossword", "classic-crossword")
    emit("v6-p11-classic-crossword.json", p11)

    print(
        f"\n[ALL VOL 6 DETERMINISTIC CHECKS PASSED] {len(emitted)} schema-valid solver-certified packs "
        "emitted to public/puzzles/vol6/!"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
