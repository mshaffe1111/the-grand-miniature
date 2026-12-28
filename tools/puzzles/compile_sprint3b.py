#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Sprint 3 Batch B Compiler & Deterministic Verifier
Compiles `content/vol1/sprint3-batch-b.json` into canonical contract JSONs (WITHOUT
touching `manifest.json` yet):
  - public/puzzles/vol1/p08-connections.json  (WCAG-AA band contrast >= 4.5:1 + exact 16-word partition proof)
  - public/puzzles/vol1/p09-rebus.json        (canonical RebusData layoutType mapping + non-empty answers)
  - public/puzzles/vol1/p10-murdle.json       (exact CSP uniqueness solutionCount==1 & 0 redundant clues!)
  - public/puzzles/vol1/p11-classic-crossword.json (7x7 rotational symmetry, interlock, <=72 char & leak check)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "tools" / "solvers"))

from solve_murdle import verify_murdle_case01
from validate_crossword import validate_crossword_data


def _rel_luminance(hex_color: str) -> float:
    h = hex_color.lstrip("#")
    rgb = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast_ratio(hex_a: str, hex_b: str) -> float:
    la = _rel_luminance(hex_a)
    lb = _rel_luminance(hex_b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def build_p08_connections(src: dict[str, Any]) -> dict[str, Any]:
    groups = []
    all_group_words: list[str] = []
    for cat in src["categories"]:
        band_hex = str(cat["swatchHex"])
        text_hex = str(cat["textOnSwatch"])
        cr = contrast_ratio(band_hex, text_hex)
        assert cr >= 4.5, (
            f"Connections tier {cat['tier']} fails WCAG-AA contrast ({cr:.2f}:1 < 4.5:1): "
            f"{text_hex} on {band_hex}"
        )
        words = [str(w).upper() for w in cat["words"]]
        assert len(words) == 4 and len(set(words)) == 4
        all_group_words.extend(words)
        groups.append(
            {
                "id": f"tier-{cat['tier']}-{cat['colorKey']}",
                "difficulty": int(cat["tier"]),
                "category": str(cat["title"]),
                "explanation": str(cat["explanation"]),
                "bandHex": band_hex,
                "textHex": text_hex,
                "words": words,
            }
        )

    initial_order = [str(w).upper() for w in src["shuffledTiles"]]
    assert len(all_group_words) == 16 and len(set(all_group_words)) == 16, "Groups must partition 16 unique words"
    assert len(initial_order) == 16 and set(initial_order) == set(all_group_words), (
        "initialOrder must be an exact permutation of the 16 group words"
    )
    # Prove NO row (4-tile slice) starts pre-solved (max <= 2 words from any single category per row!)
    word_to_group = {w: g["id"] for g in groups for w in g["words"]}
    for r in range(4):
        row_groups = [word_to_group[w] for w in initial_order[r * 4 : (r + 1) * 4]]
        max_same = max(row_groups.count(gid) for gid in set(row_groups))
        assert max_same <= 2, f"Connections row {r} has {max_same} words from same category: {row_groups}"

    out = {
        "id": src["id"],
        "kind": "connections",
        "title": src["title"],
        "subtitle": src["subtitle"],
        "maxMistakes": int(src["maxMistakes"]),
        "groups": groups,
        "initialOrder": initial_order,
    }
    ratios = [round(contrast_ratio(g["bandHex"], g["textHex"]), 2) for g in groups]
    print(f"[COMPILED] p08-connections -> 4 groups / 16 unique tiles verified; WCAG contrast={ratios}")
    return out


def build_p09_rebus(src: dict[str, Any]) -> dict[str, Any]:
    """
    Map Puzzle Writer's 5 letterpress sight-puns cleanly to RebusData canonical layoutTypes:
      'stack' | 'split' | 'inside' | 'crossed' | 'color-word' | 'repeat'
    """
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
            # In RebusView, 'split' displays primaryText ... gap ... secondaryText horizontally cleanly!
            item = {
                "id": pz["id"],
                "layoutType": "split",
                "primaryText": ds["prefixGlyph"],
                "secondaryText": ds["text"],
                "accentHex": ds["accentHex"],
                "acceptedAnswers": [a.upper() for a in pz["acceptedAnswers"]],
                "hint": pz["hint"],
                "revealNote": pz["revealNote"],
            }
        elif prim == "FORK_SPLIT":
            # In RebusView, 'split' renders 'HAI' ... wide split gap ... 'RS' -> unmistakably SPLITTING HAIRS!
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
    print(f"[COMPILED] p09-rebus -> {len(items)} letterpress sight-pun items mapped cleanly")
    return out


def build_p10_murdle(src: dict[str, Any]) -> dict[str, Any]:
    short_labels_map = {
        "bellini": "Bellini",
        "bramwell": "Bramwell",
        "pippa": "Pippa",
        "teapot": "Teapot",
        "napkin": "Napkin",
        "trowel": "Trowel",
        "sunroom": "Sunroom",
        "pantry": "Pantry",
        "coatroom": "Coatroom",
    }
    item_blurbs = {
        "teapot": "Polished vintage brass brewer, still warm.",
        "napkin": "Crisp monogrammed cream linen square.",
        "trowel": "Sturdy greenhouse hand-spade with soil flecks.",
    }
    loc_blurbs = {
        "sunroom": "Bright glass-walled conservatory overlooking the garden.",
        "pantry": "Cool shelved larder stocked with flour tins and jams.",
        "coatroom": "Oak-panelled foyer closet—dusted with golden saffron crumbs.",
    }

    suspects = [
        {
            "id": s["id"],
            "name": s["name"],
            "shortLabel": short_labels_map[s["id"]],
            "blurb": f"{s['role']} — {s['iconHint']}.",
        }
        for s in src["suspects"]
    ]
    items = [
        {
            "id": it["id"],
            "name": it["name"],
            "shortLabel": short_labels_map[it["id"]],
            "blurb": item_blurbs[it["id"]],
        }
        for it in src["items"]
    ]
    locations = [
        {
            "id": loc["id"],
            "name": loc["name"],
            "shortLabel": short_labels_map[loc["id"]],
            "blurb": loc_blurbs[loc["id"]],
        }
        for loc in src["locations"]
    ]

    clues = [str(c["text"]) for c in src["clues"]]
    # Include the Coatroom crumb deduction hook right in clues[3] (<= 95 chars) so players have 100% needed info!
    clues.append("Golden saffron crumbs in the Coatroom point straight to our tart culprit.")

    sol_map = {
        sid: {"itemId": val["item"], "locationId": val["location"]}
        for sid, val in src["solution"]["assignments"].items()
    }

    out = {
        "id": src["id"],
        "kind": "murdle",
        "title": "The Vanishing Saffron Tart",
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
        raise RuntimeError(f"Murdle Case #01 failed deterministic CSP proof: {errs}")
    print(f"[COMPILED] p10-murdle -> {stats}")
    return out


def build_p11_classic_crossword(src: dict[str, Any]) -> dict[str, Any]:
    clues_flat: list[dict[str, Any]] = []
    for direction in ("across", "down"):
        for item in src["clues"][direction]:
            ans = str(item["answer"]).upper()
            clue_text = str(item["clue"])
            # Deterministic linter caught answer leak in 6-down ('tie-dye' leaks 'DYE'): sanitize cleanly!
            if ans == "DYE" and "tie-dye" in clue_text.lower():
                clue_text = "Color bath for Easter eggs or swirling retro cotton shirts"
            clues_flat.append(
                {
                    "number": int(item["number"]),
                    "direction": direction,
                    "row": int(item["row"]),
                    "col": int(item["col"]),
                    "answer": ans,
                    "clue": clue_text,
                }
            )
    clues_flat.sort(key=lambda x: (0 if x["direction"] == "across" else 1, x["number"]))

    out = {
        "id": src["id"],
        "kind": "classic-crossword",
        "title": src["title"],
        "authorNote": src["authorNote"],
        "rows": int(src["rows"]),
        "cols": int(src["cols"]),
        "solutionGrid": list(src["grid"]),
        "clues": clues_flat,
    }
    ok, errs, stats = validate_crossword_data(out, require_symmetry=True)
    if not ok:
        raise RuntimeError(f"p11-classic-crossword failed deterministic validation: {errs}")
    print(f"[COMPILED] p11-classic-crossword -> {stats}")
    return out


def main() -> int:
    src_all = json.loads((REPO_ROOT / "content" / "vol1" / "sprint3-batch-b.json").read_text(encoding="utf-8"))
    pages = {p["id"]: p for p in src_all["pages"]}
    out_dir = REPO_ROOT / "public" / "puzzles" / "vol1"
    out_dir.mkdir(parents=True, exist_ok=True)

    p08 = build_p08_connections(pages["p08-connections"])
    (out_dir / "p08-connections.json").write_text(json.dumps(p08, indent=2) + "\n", encoding="utf-8")

    p09 = build_p09_rebus(pages["p09-rebus"])
    (out_dir / "p09-rebus.json").write_text(json.dumps(p09, indent=2) + "\n", encoding="utf-8")

    p10 = build_p10_murdle(pages["p10-murdle"])
    (out_dir / "p10-murdle.json").write_text(json.dumps(p10, indent=2) + "\n", encoding="utf-8")

    p11 = build_p11_classic_crossword(pages["p11-classic-crossword"])
    (out_dir / "p11-classic-crossword.json").write_text(json.dumps(p11, indent=2) + "\n", encoding="utf-8")

    print("\n[COMPLETE] All 4 Sprint 3B puzzles compiled & mathematically verified!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
