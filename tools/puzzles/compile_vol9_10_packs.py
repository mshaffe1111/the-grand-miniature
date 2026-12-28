#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Issues No. 9 & 10)
Pre-Compiles & Mathematically Certifies ALL Deterministic Volume 9 & Volume 10 Packs:
  - Volume 9 (`public/puzzles/vol9/`, 8 packs + 9 Vol 9 replay boards + 13 Hangman idioms):
      The Snowglobe Clocktower Chalet (Murdle Cases #25-#28 incl. 4x4 Gala!)
  - Volume 10 (`public/puzzles/vol10/`, 8 packs + 3 Hangman idioms):
      The Grand Carousel Clockwork Fair (Murdle Case #29, Milestone Edition!)
Cross-checks Wordle targets & Rebus answers across ALL 10 Volumes for 0 duplicates!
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


def _build_latin_connections(src: dict[str, Any], puzzle_id: str, prefix: str) -> dict[str, Any]:
    groups: list[dict[str, Any]] = []
    for idx, cat in enumerate(src["categories"], start=1):
        band_hex = cat.get("swatchHex") or cat.get("colorHex")
        text_hex = cat.get("textOnSwatch") or cat.get("textHex")
        explanation = cat.get("explanation") or cat.get("celebrationLine")
        cr = _wcag_contrast(band_hex, text_hex)
        assert cr >= 4.5, f"{puzzle_id}: group {idx} WCAG contrast {cr:.2f} < 4.5:1"
        groups.append(
            {
                "id": f"{prefix}-g{idx}",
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
            "blurb": s.get("blurb") or s.get("bio") or f"{s.get('role', 'Guest')}.",
        }
        for s in src["suspects"]
    ]
    items = [
        {
            "id": it["id"],
            "name": it["name"],
            "shortLabel": it.get("shortLabel") or it["name"].split()[-1],
            "blurb": it.get("blurb") or f"Case evidence prop: {it['name']}.",
        }
        for it in src["items"]
    ]
    locations = [
        {
            "id": loc["id"],
            "name": loc["name"],
            "shortLabel": loc.get("shortLabel") or loc["name"],
            "blurb": loc.get("blurb") or f"Miniature room: {loc['name']}.",
        }
        for loc in src["locations"]
    ]
    intro_txt = str(src["setupBlurb"]).strip()
    if "?" not in intro_txt:
        fq = str(src.get("finalQuestion", "")).strip()
        if "?" in fq:
            intro_txt = f"{intro_txt} {fq}"
        else:
            cl_name = next((l["name"] for l in locations if l["id"] == src["solution"]["location"]), "the venue")
            intro_txt = f"{intro_txt} Who was inside the {cl_name}?"

    raw_clues = [c["text"] if isinstance(c, dict) else str(c) for c in src["clues"]]
    clues_clean: list[str] = []
    for cl in raw_clues:
        if len(cl) > 95:
            cl = (
                cl.replace("spent the entire watch beside the Chalet Hearth, while Lukas Bell never touched", "stayed by the Chalet Hearth, while Lukas Bell skipped")
                .replace("never touched the Wooden Ski, and the Brass Lantern never climbed up into the Clock Attic", "skipped the Wooden Ski, and the Brass Lantern stayed out of the Clock Attic")
                .replace("never once stepped inside the Carving Workshop", "never stepped in the Carving Workshop")
                .replace("stayed down in the Cocoa Cellar, while Elsa Drift spent the whole evening on the Snow Veranda", "stayed in the Cocoa Cellar, while Elsa Drift stayed on the Snow Veranda")
                .replace("never wore the Ski Goggles, and the Silver Locket never appeared inside the Clock Belfry", "skipped the Ski Goggles, and the Silver Locket stayed out of the Clock Belfry")
                .replace("spent the entire watch on the Carousel Ring, while Ruby Velvet never touched", "stayed on the Carousel Ring, while Ruby Velvet skipped")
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


def compile_volume(
    vol_num: int,
    seed_path: Path,
    replay_path: Path | None,
    rebus_payload: dict[str, Any],
    case_start: int,
    ws_seed: int,
    wordle_substitutions: dict[str, tuple[str, str]],
    prior_wordle: set[str],
    prior_rebus: set[str],
    vol1_allowed: list[str],
    validator: Draft202012Validator,
) -> int:
    prefix = f"v{vol_num}"
    seed = json.loads(seed_path.read_text(encoding="utf-8"))
    pages_by_id = {p["id"]: p for p in seed["pages"]}
    out_dir = REPO_ROOT / "public/puzzles" / f"vol{vol_num}"
    out_dir.mkdir(parents=True, exist_ok=True)
    emitted = 0

    def emit(fname: str, payload: dict[str, Any]) -> None:
        nonlocal emitted
        s_errs = sorted(validator.iter_errors(payload), key=lambda e: list(e.path))
        assert not s_errs, f"Schema error in {fname}: {[e.message for e in s_errs[:3]]}"
        (out_dir / fname).write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        emitted += 1

    # 1. Mini Crossword 5x5
    p01_id = f"{prefix}-p01-mini-crossword"
    emit(f"{p01_id}.json", _convert_crossword(pages_by_id[p01_id], p01_id, "mini-crossword"))

    # 2. Nonogram 8x8
    p04_id = f"{prefix}-p04-nonogram"
    raw_ng = pages_by_id[p04_id]
    p04 = {
        "id": p04_id,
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
    assert ok_ng, f"{p04_id} failed: {errs_ng}"
    emit(f"{p04_id}.json", p04)
    print(f"[PASS] {p04_id}: {st_ng}")

    # 3. Wordle
    p05_id = f"{prefix}-p05-wordle"
    raw_wl = pages_by_id[p05_id]
    allowed_set = set(vol1_allowed)
    wl_entries = []
    for t in raw_wl["targets"]:
        w = t["word"].upper()
        defn = t["revealNote"]
        if w in prior_wordle and w in wordle_substitutions:
            w, defn = wordle_substitutions[w]
        assert len(w) == 5 and w.isalpha() and w in allowed_set, f"Invalid {p05_id} target: {w}"
        assert w not in prior_wordle, f"Cross-volume Wordle duplicate in {p05_id}: {w}"
        prior_wordle.add(w)
        wl_entries.append({"word": w, "definition": defn})
    p05 = {
        "id": p05_id,
        "kind": "wordle",
        "title": raw_wl["title"],
        "subtitle": raw_wl["subtitle"],
        "wordLength": 5,
        "maxGuesses": 6,
        "entries": wl_entries,
        "allowedGuesses": vol1_allowed,
    }
    emit(f"{p05_id}.json", p05)
    print(f"[PASS] {p05_id}: {len(wl_entries)} fresh targets (0 cross-vol dupes)")

    # 4. Word Search 9x9
    p06_id = f"{prefix}-p06-word-search"
    raw_ws = pages_by_id[p06_id]
    ws_words = [w.upper() for w in raw_ws["words"]]
    clue_map = {c["word"].upper(): c["clue"] for c in raw_ws.get("adultClues", [])}
    p06 = None
    st_ws = {}
    for offset in range(50):
        ws_grid, ws_words_out = generate_word_search(ws_words, rows=9, cols=9, seed=ws_seed + offset)
        for item in ws_words_out:
            if item["word"] in clue_map:
                item["clue"] = clue_map[item["word"]]
        cand = {
            "id": p06_id,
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
        ok_ws, errs_ws, st_ws = verify_word_search_data(cand, check_filler_collisions=True)
        if ok_ws:
            p06 = cand
            break
    assert p06 is not None, f"{p06_id} failed across 50 seeds!"
    emit(f"{p06_id}.json", p06)
    print(f"[PASS] {p06_id}: {st_ws}")

    # 5. Connections
    p08_id = f"{prefix}-p08-connections"
    emit(f"{p08_id}.json", _build_latin_connections(pages_by_id[p08_id], p08_id, prefix))
    print(f"[PASS] {p08_id}: 4x4 Latin square verified (WCAG >= 4.5:1)")

    # 6. Rebus
    p09_id = f"{prefix}-p09-rebus"
    for it in rebus_payload["items"]:
        ans0 = it["acceptedAnswers"][0].upper()
        assert ans0 not in prior_rebus, f"Cross-volume Rebus collision in {p09_id}: {ans0}"
        prior_rebus.add(ans0)
    emit(f"{p09_id}.json", rebus_payload)
    print(f"[PASS] {p09_id}: {len(rebus_payload['items'])} native RebusView plates compiled (0 collisions)")

    # 7. Murdle
    p10_id = f"{prefix}-p10-murdle"
    emit(f"{p10_id}.json", _convert_murdle(pages_by_id[p10_id], p10_id, f"CASE #{case_start}"))

    # 8. Classic Crossword 7x7
    p11_id = f"{prefix}-p11-classic-crossword"
    emit(f"{p11_id}.json", _convert_crossword(pages_by_id[p11_id], p11_id, "classic-crossword"))

    # Optional replay bank verification
    all_hm = list(pages_by_id[f"{prefix}-p07-hangman"]["rounds"])
    if replay_path and replay_path.exists():
        rep = json.loads(replay_path.read_text(encoding="utf-8"))
        for mini in rep.get("bonusMiniCrosswords", []):
            _convert_crossword(mini, mini["id"], "mini-crossword")
        for conn in rep.get("connectionsReplayBoards", []):
            _build_latin_connections(conn, conn["id"], prefix)
            print(f"[PASS] {conn['id']} (replay): 4x4 Latin square verified")
        for idx, mc in enumerate(rep.get("murdleReplayCases", []), start=case_start + 1):
            _convert_murdle(mc, mc["id"], f"CASE #{idx}")
        all_hm.extend(rep.get("hangmanReplayRounds", []))

    seen_hm: set[str] = set()
    for hm in all_hm:
        ph = hm["phrase"]
        assert 6 <= len(ph) <= 32 and all(ch.isupper() or ch == " " for ch in ph), f"Invalid Hangman: {ph!r}"
        assert len(hm["hint"]) <= 95 and len(hm["flavorNote"]) <= 110, f"Hangman copy too long: {hm['id']}"
        assert ph not in seen_hm, f"Duplicate Vol {vol_num} Hangman phrase: {ph!r}"
        seen_hm.add(ph)
    print(f"[PASS] Vol {vol_num} Hangman bank: {len(all_hm)} unique uppercase idioms verified")
    return emitted


def main() -> int:
    vol1_wordle = json.loads((REPO_ROOT / "public/puzzles/vol1/p05-wordle.json").read_text(encoding="utf-8"))
    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema)

    prior_wordle: set[str] = set()
    for p in (
        "public/puzzles/vol1/p05-wordle.json",
        "public/puzzles/vol3/v3-p05-wordle.json",
        "public/puzzles/vol4/v4-p05-wordle.json",
        "public/puzzles/vol5/v5-p05-wordle.json",
        "public/puzzles/vol6/v6-p05-wordle.json",
        "public/puzzles/vol7/v7-p05-wordle.json",
        "public/puzzles/vol8/v8-p05-wordle.json",
    ):
        fp = REPO_ROOT / p
        if fp.exists():
            prior_wordle.update(e["word"].upper() for e in json.loads(fp.read_text(encoding="utf-8")).get("entries", []))

    prior_rebus: set[str] = set()
    for p in (
        "public/puzzles/vol1/p09-rebus.json",
        "public/puzzles/vol3/v3-p09-rebus.json",
        "public/puzzles/vol4/v4-p13-rebus.json",
        "public/puzzles/vol5/v5-p09-rebus.json",
        "public/puzzles/vol6/v6-p09-rebus.json",
        "public/puzzles/vol7/v7-p09-rebus.json",
        "public/puzzles/vol8/v8-p09-rebus.json",
    ):
        fp = REPO_ROOT / p
        if fp.exists():
            for it in json.loads(fp.read_text(encoding="utf-8")).get("items", []):
                prior_rebus.add(it["acceptedAnswers"][0].upper())

    v9_rebus = {
        "id": "v9-p09-rebus",
        "kind": "rebus",
        "title": "Snowglobe Brass Sight-Puns",
        "subtitle": "Five grayscale-solvable typographic riddles—say what you literally see!",
        "items": [
            {
                "id": "v9-rb01-jack-in-the-box",
                "layoutType": "inside",
                "primaryText": "THE BOX",
                "secondaryText": "JACK",
                "accentHex": "#C23B2B",
                "acceptedAnswers": ["JACK IN THE BOX", "A JACK IN THE BOX"],
                "hint": "Spring-loaded vintage clockwork toy popping up on the final note.",
                "revealNote": "Literally JACK tucked snugly IN THE BOX—pop goes the spring!",
            },
            {
                "id": "v9-rb02-foot-in-the-door",
                "layoutType": "inside",
                "primaryText": "THE DOOR",
                "secondaryText": "FOOT",
                "accentHex": "#8F5E1E",
                "acceptedAnswers": ["FOOT IN THE DOOR", "A FOOT IN THE DOOR"],
                "hint": "Promising first step securing a golden opening opportunity.",
                "revealNote": "FOOT wedged cleanly IN THE DOOR—welcome inside!",
            },
            {
                "id": "v9-rb03-step-on-it",
                "layoutType": "stack",
                "primaryText": "STEP",
                "secondaryText": "IT",
                "accentHex": "#1D4E89",
                "acceptedAnswers": ["STEP ON IT"],
                "hint": "Lively hurry-up cry when the last mountain funicular bell rings!",
                "revealNote": "Literally STEP perched straight ON IT—pick up the pace!",
            },
            {
                "id": "v9-rb04-under-the-weather",
                "layoutType": "stack",
                "primaryText": "THE WEATHER",
                "secondaryText": "FEELING",
                "accentHex": "#1B6B6E",
                "acceptedAnswers": ["FEELING UNDER THE WEATHER", "UNDER THE WEATHER"],
                "hint": "A touch sniffly—fixed fast by steaming alpine cocoa by the fire.",
                "revealNote": "FEELING tucked right UNDER THE WEATHER—warm blanket recommended!",
            },
            {
                "id": "v9-rb05-cut-loose",
                "layoutType": "crossed",
                "primaryText": "LOOSE",
                "secondaryText": "— — —",
                "accentHex": "#653C78",
                "acceptedAnswers": ["CUT LOOSE"],
                "hint": "Shake off formality and celebrate a spotless alpine finish!",
                "revealNote": "Brass tailor shears slicing straight toward LOOSE—time to unwind!",
            },
        ],
    }

    v10_rebus = {
        "id": "v10-p09-rebus",
        "kind": "rebus",
        "title": "Midway Brass Sight-Puns",
        "subtitle": "Five grayscale-solvable typographic riddles—say what you literally see!",
        "items": [
            {
                "id": "v10-rb01-broken-heart",
                "layoutType": "split",
                "primaryText": "HE",
                "secondaryText": "ART",
                "accentHex": "#C23B2B",
                "acceptedAnswers": ["BROKEN HEART", "A BROKEN HEART"],
                "hint": "Classic operatic romance woe—or a cracked ceramic keepsake.",
                "revealNote": "Literally HEART cracked clean in two—a classic BROKEN HEART!",
            },
            {
                "id": "v10-rb02-double-check",
                "layoutType": "repeat",
                "primaryText": "CHECK",
                "secondaryText": "2",
                "accentHex": "#266541",
                "acceptedAnswers": ["DOUBLE CHECK", "DOUBLE-CHECK"],
                "hint": "Careful detective habit before stamping your final accusation!",
                "revealNote": "Two crisp copies of CHECK—always smart to DOUBLE CHECK!",
            },
            {
                "id": "v10-rb03-diamond-in-the-rough",
                "layoutType": "inside",
                "primaryText": "THE ROUGH",
                "secondaryText": "DIAMOND",
                "accentHex": "#1D4E89",
                "acceptedAnswers": ["DIAMOND IN THE ROUGH", "A DIAMOND IN THE ROUGH"],
                "hint": "Unpolished hidden treasure waiting for a sharp craftsman's eye.",
                "revealNote": "DIAMOND nestled snugly inside THE ROUGH—ready to shine!",
            },
            {
                "id": "v10-rb04-under-arrest",
                "layoutType": "stack",
                "primaryText": "ARREST",
                "secondaryText": "YOU",
                "accentHex": "#8F5E1E",
                "acceptedAnswers": ["YOU ARE UNDER ARREST", "UNDER ARREST"],
                "hint": "What the inspector announces right after solving Murdle Case #29!",
                "revealNote": "YOU sitting directly UNDER ARREST—case closed on the midway!",
            },
            {
                "id": "v10-rb05-triple-threat",
                "layoutType": "repeat",
                "primaryText": "THREAT",
                "secondaryText": "3",
                "accentHex": "#653C78",
                "acceptedAnswers": ["TRIPLE THREAT", "A TRIPLE THREAT"],
                "hint": "Star performer who sings, dances, and solves every puzzle cold!",
                "revealNote": "Three stacked THREATs—unstoppable fairground showstopper!",
            },
        ],
    }

    n9 = compile_volume(
        9,
        REPO_ROOT / "content/vol9/grand-miniature-vol9-seed.json",
        REPO_ROOT / "content/vol9/vol9-replay-bank.json",
        v9_rebus,
        25,
        902026,
        {
            "CABIN": ("SNOWY", "Freshly powdered Alpine eaves sparkling under midnight chalet lanterns!"),
            "SCARF": ("FROST", "Lacy silver crystal lace sketching patterns on the snowglobe glass!"),
        },
        prior_wordle,
        prior_rebus,
        vol1_wordle["allowedGuesses"],
        validator,
    )
    n10 = compile_volume(
        10,
        REPO_ROOT / "content/vol10/grand-miniature-vol10-seed.json",
        None,
        v10_rebus,
        29,
        1002026,
        {
            "BRASS": ("WHIRL", "Dizzying golden spin atop the gleaming clockwork carousel deck!"),
        },
        prior_wordle,
        prior_rebus,
        vol1_wordle["allowedGuesses"],
        validator,
    )

    print(f"\n[ALL VOL 9 & VOL 10 DETERMINISTIC CHECKS PASSED] {n9 + n10} schema-valid solver-certified packs emitted!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
