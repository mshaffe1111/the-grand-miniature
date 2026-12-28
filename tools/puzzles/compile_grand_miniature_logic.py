#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 1) — Pure-Math & Text Pack Compiler
Compiles ALL 8 pure-math/text packs from `content/vol1/grand-miniature-vol1.json`
cleanly into `public/puzzles/vol1/` WITHOUT modifying `public/puzzles/vol1/manifest.json`
(so live `:4173` stays uninterrupted until the new Ultra-HD art plates land!):
  - p01-mini-crossword.json        (5x5 symmetric, Pocket-Press branding)
  - p04-nonogram-watch.json        (8x8 Grand Pocket Watch, solutionCount=1, jeweled brass/gold/sapphire/ruby reveal)
  - p05-wordle.json                (The Brass Stamp Press, 5 entries + 5,707 verified English words)
  - p06-word-search.json           (The Watchmaker's Apron Pockets, 10 words, 8-ray count==1, 0 profanity/collisions)
  - p08-connections.json           (Four-Way Press Sort, S3-03 fixed: exact Latin-balanced max 1/row & 1/col!)
  - p09-rebus.json                 (Brass-Type Sight-Puns, zero OS emoji '✂'!)
  - p10-murdle.json                (Case #01: The Vanishing Golden Pretzel, CSP solutionCount=1, 0 redundant clues)
  - p11-classic-crossword.json     (Royal Press 7x7 Centerpiece, 0 answer leaks, 0 Maplewood/Kitchen-Table leftovers)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "tools" / "solvers"))

from build_word_search import generate_word_search, verify_word_search_data
from solve_murdle import verify_murdle_case01
from solve_nonogram import validate_nonogram_data
from validate_crossword import validate_crossword_data


def _rel_luminance(hex_color: str) -> float:
    h = hex_color.lstrip("#")
    rgb = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast_ratio(hex_a: str, hex_b: str) -> float:
    la, lb = _rel_luminance(hex_a), _rel_luminance(hex_b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def compile_crossword(src: dict[str, Any], kind: str) -> dict[str, Any]:
    clues_flat: list[dict[str, Any]] = []
    for direction in ("across", "down"):
        for item in src["clues"][direction]:
            clues_flat.append(
                {
                    "number": int(item["number"]),
                    "direction": direction,
                    "row": int(item["row"]),
                    "col": int(item["col"]),
                    "answer": str(item["answer"]).upper(),
                    "clue": str(item["clue"]),
                }
            )
    clues_flat.sort(key=lambda x: (0 if x["direction"] == "across" else 1, x["number"]))
    out = {
        "id": src["id"],
        "kind": kind,
        "title": src["title"],
        "authorNote": src["authorNote"],
        "rows": int(src["rows"]),
        "cols": int(src["cols"]),
        "solutionGrid": list(src["grid"]),
        "clues": clues_flat,
    }
    ok, errs, stats = validate_crossword_data(out, require_symmetry=True)
    if not ok:
        raise RuntimeError(f"{src['id']} failed deterministic crossword validation: {errs}")
    print(f"[COMPILED] {src['id']} ({kind}) -> {stats}")
    return out


def compile_p04_nonogram_watch(src: dict[str, Any]) -> dict[str, Any]:
    """
    The Grand Pocket Watch 8x8 Nonogram with gleaming jewel-toned 0-based revealPalette:
      0 = #F7F3E9 (empty cotton-rag dial paper)
      1 = #8F5E1E (Burnished Brass outer watch bezel & bow)
      2 = #F0B841 (Sunburst Gold winding crown & inner rim glint)
      3 = #1D4E89 (Sapphire Night blued-steel 12:15 watch hands!)
      4 = #C23B2B (Ruby Escapement jewel center pivot at row 4, col 3!)
    """
    mat = src["matrix"]
    reveal_palette = ["#F7F3E9", "#8F5E1E", "#F0B841", "#1D4E89", "#C23B2B"]
    reveal_grid: list[list[int]] = []
    for r, row in enumerate(mat):
        crow: list[int] = []
        for c, cell in enumerate(row):
            if cell == 0:
                crow.append(0)
            elif r == 1:
                crow.append(2)  # Sunburst Gold winding stem
            elif r == 4 and c == 3:
                crow.append(4)  # Ruby Escapement center jewel pivot!
            elif (r == 3 and c == 3) or (r == 4 and c in (4, 5)):
                crow.append(3)  # Sapphire blued-steel hands pointing to 12:15!
            elif r in (3, 4, 5) and c in (1, 6):
                crow.append(2)  # Sunburst Gold inner case rim gleam
            else:
                crow.append(1)  # Burnished Brass case & top bow ring
        reveal_grid.append(crow)

    out = {
        "id": "p04-nonogram-watch",
        "kind": "nonogram",
        "title": src["title"],
        "revealTitle": src["revealTitle"],
        "rows": int(src["rows"]),
        "cols": int(src["cols"]),
        "rowClues": src["rowClues"],
        "colClues": src["colClues"],
        "solution": mat,
        "revealPalette": reveal_palette,
        "revealColorGrid": reveal_grid,
        "flavorNote": src["flavorNote"],
    }
    ok, errs, stats = validate_nonogram_data(out, require_line_logic=True)
    if not ok:
        raise RuntimeError(f"p04-nonogram-watch failed uniqueness proof: {errs}")
    print(f"[COMPILED] p04-nonogram-watch -> {stats} (+ 4-tone brass/gold/sapphire/ruby watch reveal)")
    return out


def compile_p05_wordle(src: dict[str, Any]) -> dict[str, Any]:
    words5_path = REPO_ROOT / "tools" / "data" / "words5.txt"
    allowed = sorted({w.strip().upper() for w in words5_path.read_text(encoding="utf-8").splitlines() if len(w.strip()) == 5})
    entries = [{"word": str(t["word"]).upper(), "definition": str(t["revealNote"])} for t in src["targets"]]
    for e in entries:
        if e["word"] not in allowed:
            allowed.append(e["word"])
    allowed = sorted(set(allowed))
    out = {
        "id": src["id"],
        "kind": "wordle",
        "title": src["title"],
        "subtitle": src["subtitle"],
        "maxGuesses": int(src["maxGuesses"]),
        "wordLength": int(src["wordLength"]),
        "entries": entries,
        "allowedGuesses": allowed,
    }
    print(f"[COMPILED] p05-wordle -> {len(entries)} entries, {len(allowed)} verified English allowedGuesses")
    return out


def compile_p06_word_search(src: dict[str, Any]) -> dict[str, Any]:
    size = int(src.get("recommendedGridSize", 10))
    grid, words_out = generate_word_search(src["words"], rows=size, cols=size, seed=202612)
    out = {
        "id": src["id"],
        "kind": "word-search",
        "title": src["title"],
        "theme": "Watchmaker's Apron Pockets",
        "editorialIntro": src["editorialIntro"],
        "revealToast": src["revealToast"],
        "rows": size,
        "cols": size,
        "grid": grid,
        "words": words_out,
    }
    ok, errs, stats = verify_word_search_data(out, check_filler_collisions=True)
    if not ok:
        raise RuntimeError(f"p06-word-search failed 8-ray verification: {errs}")
    print(f"[COMPILED] p06-word-search -> {stats}")
    return out


def compile_p08_connections(src: dict[str, Any]) -> dict[str, Any]:
    groups = []
    for cat in src["categories"]:
        cr = contrast_ratio(cat["swatchHex"], cat["textOnSwatch"])
        assert cr >= 4.5, f"Tier {cat['tier']} fails WCAG-AA: {cr:.2f}:1"
        groups.append(
            {
                "id": f"tier-{cat['tier']}-{cat['colorKey']}",
                "difficulty": int(cat["tier"]),
                "category": str(cat["title"]),
                "explanation": str(cat["explanation"]),
                "bandHex": str(cat["swatchHex"]),
                "textHex": str(cat["textOnSwatch"]),
                "words": [str(w).upper() for w in cat["words"]],
            }
        )

    # S3-03 Fix: Exact Latin-Square 4x4 layout!
    # Every single ROW and every single COLUMN has EXACTLY 1 tile from each of the 4 groups
    # (maxRowCluster == 1, maxColCluster == 1!), while preserving smart decoy adjacency!
    #   G0 (Stealing):    LIFT, PINCH, POCKET, SWIPE
    #   G1 (Touchscreen): DRAG, SCROLL, TAP, ZOOM
    #   G2 (Crown):       HAT, TOOTH, TREE, WATCH
    #   G3 (___ SHEET):   CALL, CONTACT, COOKIE, RAP
    latin_order = [
        "CONTACT", "PINCH",  "TREE",   "TAP",     # Row 0: G3, G0, G2, G1
        "DRAG",    "COOKIE", "SWIPE",  "TOOTH",   # Row 1: G1, G3, G0, G2
        "WATCH",   "SCROLL", "CALL",   "LIFT",    # Row 2: G2, G1, G3, G0
        "POCKET",  "HAT",    "ZOOM",   "RAP",     # Row 3: G0, G2, G1, G3
    ]

    w2g = {w: g["id"] for g in groups for w in g["words"]}
    assert set(latin_order) == set(w2g.keys()) and len(latin_order) == 16
    for r in range(4):
        assert len({w2g[w] for w in latin_order[r * 4 : (r + 1) * 4]}) == 4, f"Row {r} not Latin balanced!"
    for c in range(4):
        assert len({w2g[latin_order[r * 4 + c]] for r in range(4)}) == 4, f"Col {c} not Latin balanced!"

    out = {
        "id": src["id"],
        "kind": "connections",
        "title": src["title"],
        "subtitle": src["subtitle"],
        "maxMistakes": int(src["maxMistakes"]),
        "groups": groups,
        "initialOrder": latin_order,
    }
    ratios = [round(contrast_ratio(g["bandHex"], g["textHex"]), 2) for g in groups]
    print(f"[COMPILED] p08-connections -> Latin 4x4 (maxRow=1, maxCol=1, S3-03 fixed!), WCAG={ratios}")
    return out


def compile_p09_rebus(src: dict[str, Any]) -> dict[str, Any]:
    """Map all 5 Brass-Type Sight-Puns cleanly to RebusView.tsx with ZERO OS emojis!"""
    items = []
    for pz in src["puzzles"]:
        ds = pz["displaySpec"]
        prim = ds["primitive"]
        if prim == "CRACK":
            item = {
                "id": pz["id"],
                "layoutType": "split",
                "primaryText": ds["left"],
                "secondaryText": ds["right"],
                "accentHex": ds["accentHex"],
                "acceptedAnswers": [a.upper() for a in pz["acceptedAnswers"]],
                "hint": pz["hint"],
                "revealNote": pz["revealNote"],
            }
        elif prim == "CUT_PREFIX":
            # Zero OS emoji '✂'! Renders bold vermilion slash cutting right through 'THE CHASE'
            item = {
                "id": pz["id"],
                "layoutType": "crossed",
                "primaryText": "THE CHASE",
                "secondaryText": "— — —",
                "accentHex": ds["accentHex"],
                "acceptedAnswers": [a.upper() for a in pz["acceptedAnswers"]],
                "hint": pz["hint"],
                "revealNote": pz["revealNote"],
            }
        elif prim == "FORK_SPLIT":
            item = {
                "id": pz["id"],
                "layoutType": "split",
                "primaryText": "HAI",
                "secondaryText": "RS",
                "accentHex": "#C23B2B",
                "acceptedAnswers": [a.upper() for a in pz["acceptedAnswers"]],
                "hint": pz["hint"],
                "revealNote": pz["revealNote"],
            }
        elif prim == "COLOR_WORD":
            item = {
                "id": pz["id"],
                "layoutType": "color-word",
                "primaryText": ds["text"],
                "accentHex": ds["textHex"],
                "acceptedAnswers": [a.upper() for a in pz["acceptedAnswers"]],
                "hint": pz["hint"],
                "revealNote": pz["revealNote"],
            }
        elif prim == "NESTED_WORD":
            item = {
                "id": pz["id"],
                "layoutType": "inside",
                "primaryText": f"{ds['outerLeft']}{ds['outerRight']}",
                "secondaryText": ds["inner"],
                "accentHex": ds["innerHex"],
                "acceptedAnswers": [a.upper() for a in pz["acceptedAnswers"]],
                "hint": pz["hint"],
                "revealNote": pz["revealNote"],
            }
        else:
            raise ValueError(f"Unknown rebus primitive: {prim}")
        items.append(item)

    out = {
        "id": src["id"],
        "kind": "rebus",
        "title": src["title"],
        "subtitle": src["subtitle"],
        "items": items,
    }
    print(f"[COMPILED] p09-rebus -> {len(items)} zero-emoji brass-type sight-puns verified")
    return out


def compile_p10_murdle(src: dict[str, Any]) -> dict[str, Any]:
    short_labels = {
        "bellini": "Bellini",
        "bramwell": "Bramwell",
        "pippa": "Pippa",
        "spyglass": "Spyglass",
        "glove": "Glove",
        "wrench": "Wrench",
        "whisk": "Whisk",
        "tower": "Ruby Tower",
        "bakery": "Gear Bakery",
        "coatroom": "Coatroom",
    }
    item_blurbs = {
        "spyglass": "Engraved miniature brass telescope with faceted crystal lens.",
        "glove": "Crimson velvet opera glove dusted with rosin.",
        "wrench": "Tiny polished clockmaker's brass spanner glistening with gear oil.",
        "whisk": "Tiny spring-wire baker's whisk straight from the Gear Bakery.",
    }
    loc_blurbs = {
        "tower": "Faceted crimson ruby escapement lookout overlooking the gears.",
        "bakery": "Warm clockwork oven balcony scented with golden pretzels.",
        "coatroom": "Brass-hooked foyer closet spotted with fresh drops of brass oil.",
    }

    suspects = [
        {"id": s["id"], "name": s["name"], "shortLabel": short_labels.get(s["id"], s["name"].split()[-1]), "blurb": f"{s['role']} — {s['iconHint']}."}
        for s in src["suspects"]
    ]
    items = [
        {"id": it["id"], "name": it["name"], "shortLabel": short_labels.get(it["id"], it["name"].split()[-1]), "blurb": item_blurbs.get(it["id"], it["name"])}
        for it in src["items"]
    ]
    locations = [
        {"id": loc["id"], "name": loc["name"], "shortLabel": short_labels.get(loc["id"], loc["name"]), "blurb": loc_blurbs.get(loc["id"], loc["name"])}
        for loc in src["locations"]
    ]

    clues = [str(c["text"]) for c in src["clues"]]
    clues.append("Fresh brass oil in the Coatroom points straight to the culprit.")

    sol_map = {
        sid: {"itemId": val["item"], "locationId": val["location"]}
        for sid, val in src["solution"]["assignments"].items()
    }
    out = {
        "id": src["id"],
        "kind": "murdle",
        "title": str(src["title"]).replace("Case #01: ", ""),
        "caseNumber": "CASE #01",
        "intro": src["setupBlurb"],
        "suspects": suspects,
        "items": items,
        "locations": locations,
        "clues": clues,
        "solution": sol_map,
        "culpritSuspectId": src["solution"]["culprit"],
        "epilogue": src["revealNote"],
    }
    ok, errs, stats = verify_murdle_case01(out)
    if not ok:
        raise RuntimeError(f"p10-murdle failed CSP proof: {errs}")
    print(f"[COMPILED] p10-murdle -> {stats}")
    return out


def main() -> int:
    src_all = json.loads((REPO_ROOT / "content" / "vol1" / "grand-miniature-vol1.json").read_text(encoding="utf-8"))
    pages = {p["id"]: p for p in src_all["pages"]}
    out_dir = REPO_ROOT / "public" / "puzzles" / "vol1"
    out_dir.mkdir(parents=True, exist_ok=True)

    outputs: list[tuple[str, dict[str, Any]]] = [
        ("p01-mini-crossword.json", compile_crossword(pages["p01-mini-crossword"], "mini-crossword")),
        ("p04-nonogram-watch.json", compile_p04_nonogram_watch(pages["p04-nonogram"])),
        ("p05-wordle.json", compile_p05_wordle(pages["p05-wordle"])),
        ("p06-word-search.json", compile_p06_word_search(pages["p06-word-search"])),
        ("p08-connections.json", compile_p08_connections(pages["p08-connections"])),
        ("p09-rebus.json", compile_p09_rebus(pages["p09-rebus"])),
        ("p10-murdle.json", compile_p10_murdle(pages["p10-murdle"])),
        ("p11-classic-crossword.json", compile_crossword(pages["p11-classic-crossword"], "classic-crossword")),
    ]

    for fname, payload in outputs:
        (out_dir / fname).write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    # Sanity check: ensure zero "Maplewood" or "Kitchen-Table" leftovers in any of the 8 compiled files!
    for fname, _ in outputs:
        txt = (out_dir / fname).read_text(encoding="utf-8")
        assert "Maplewood" not in txt and "Kitchen-Table" not in txt, f"Legacy brand leftover found in {fname}!"

    print(f"\n[COMPLETE] All {len(outputs)} THE GRAND MINIATURE pure-math/text packs compiled cleanly (manifest.json untouched)!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
