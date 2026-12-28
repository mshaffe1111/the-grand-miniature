#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Volume 1 Vertical Slice Compiler
Compiles locked editorial content (`content/vol1/vertical-slice-content.json` &
`content/vol1/sprint2-batch-a.json`), processed art metadata, visually verified
What's Wrong? coordinates, and curated 5-letter dictionary into production
schema-validated JSON files under `public/puzzles/vol1/`.
Also locks SHA-256 hashes of approved curated art in `assets-raw/PROTECTED_ASSETS.json`.
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path
from typing import Any

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "tools" / "solvers"))

from solve_nonogram import validate_nonogram_data
from validate_crossword import validate_crossword_data


# Curated profanity/slur exclusion list for clean family-friendly Wordle dictionary
PROFANITY_BLOCKLIST = {
    "ANUSX", "ARSES", "ASSED", "ASSES", "BALLS", "BITCH", "BLOWS", "BOOBS",
    "CHINK", "COCKS", "COONS", "CRAPS", "CUNTS", "DAMNS", "DICKS", "DIKES",
    "DILDO", "DONGS", "DYKES", "FAGOT", "FARGS", "FARTS", "FUCKS", "GOOKS",
    "HOMOS", "HORNY", "JAPES", "JIZZY", "KIKES", "KNOBS", "KRAUT", "MINGS",
    "MOOBS", "NIGGA", "PENIS", "PISSY", "POONS", "PORNO", "PORNS", "PRICK",
    "PUBES", "PUBIC", "PUSSY", "QUEEF", "QUEER", "RAPED", "RAPER", "RAPES",
    "RECTA", "SCHMO", "SEMEN", "SHART", "SHITE", "SHITS", "SHITY", "SKANK",
    "SLAGS", "SLUTS", "SMUTS", "SPICS", "SPUNK", "TARDY", "TITTY", "TURDS",
    "TWATS", "VAGIN", "WANKY", "WHORE", "WOPPY",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_clean_wordle_dictionary(extra_required: list[str]) -> list[str]:
    raw_dict = REPO_ROOT / "tools" / "data" / "sgb-words-raw.txt"
    clean_dict = REPO_ROOT / "tools" / "data" / "words5.txt"
    if not raw_dict.exists():
        raise FileNotFoundError(f"Missing 5-letter dictionary source: {raw_dict}")

    words = {
        w.strip().upper()
        for w in raw_dict.read_text(encoding="utf-8").splitlines()
        if len(w.strip()) == 5 and w.strip().isalpha()
    }
    words -= PROFANITY_BLOCKLIST
    for req in extra_required:
        words.add(req.strip().upper())

    sorted_words = sorted(words)
    clean_dict.write_text("\n".join(sorted_words) + "\n", encoding="utf-8")
    return sorted_words


def build_p01_crossword(page_src: dict[str, Any]) -> dict[str, Any]:
    clues_flat: list[dict[str, Any]] = []
    for direction in ("across", "down"):
        for item in page_src["clues"][direction]:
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
        "id": page_src["id"],
        "kind": "mini-crossword",
        "title": page_src["title"],
        "authorNote": page_src["authorNote"],
        "rows": int(page_src["rows"]),
        "cols": int(page_src["cols"]),
        "solutionGrid": list(page_src["grid"]),
        "clues": clues_flat,
    }
    ok, errs, stats = validate_crossword_data(out, require_symmetry=True)
    if not ok:
        raise RuntimeError(f"Crossword failed deterministic proof: {errs}")
    print(f"[COMPILED] p01-mini-crossword -> {stats}")
    return out


def build_p02_whats_wrong(page_src: dict[str, Any], targets_coords_path: Path) -> dict[str, Any]:
    img_path = REPO_ROOT / "public" / "assets" / "art" / "maplewood-library.png"
    if not img_path.exists():
        raise FileNotFoundError(f"Missing generated Maplewood Library art: {img_path}")
    if not targets_coords_path.exists():
        raise FileNotFoundError(f"Missing visually verified target coordinates: {targets_coords_path}")

    im = Image.open(img_path)
    w, h = im.size
    coords_map = json.loads(targets_coords_path.read_text(encoding="utf-8"))

    targets = []
    for abs_item in page_src["absurdities"]:
        tid = abs_item["id"]
        if tid not in coords_map:
            raise KeyError(f"Missing verified coordinates for absurdity {tid!r}")
        c = coords_map[tid]
        targets.append(
            {
                "id": tid,
                "x": round(float(c["x"]), 4),
                "y": round(float(c["y"]), 4),
                "radius": round(float(c["radius"]), 4),
                "label": abs_item["shortLabel"],
                "caption": abs_item["revealCaption"],
            }
        )

    out = {
        "id": page_src["id"],
        "kind": "whats-wrong",
        "title": page_src["title"],
        "prompt": page_src["subtitle"],
        "imageUrl": "./assets/art/maplewood-library.png",
        "imageWidth": w,
        "imageHeight": h,
        "targets": targets,
    }
    print(f"[COMPILED] p02-whats-wrong -> {w}x{h}, {len(targets)} visually verified targets")
    return out


def build_p03_dot_to_dot_cat(page_src: dict[str, Any], processed_meta_path: Path) -> dict[str, Any]:
    if not processed_meta_path.exists():
        raise FileNotFoundError(f"Missing processed cat art metadata: {processed_meta_path}")
    meta = json.loads(processed_meta_path.read_text(encoding="utf-8"))

    palette = [
        {
            "index": int(sw["index"]),
            "name": str(sw["name"]),
            "hex": str(sw["hex"]),
        }
        for sw in page_src["palette"]
    ]

    coloring_plate = {
        "id": "p03-coloring-cat",
        "kind": "coloring",
        "title": page_src["title"],
        "subtitle": page_src["coloringModeHint"],
        "width": int(meta["width"]),
        "height": int(meta["height"]),
        "regionMapUrl": "./assets/art/cat-region-map.png",
        "inkOverlayUrl": "./assets/art/cat-ink.png",
        "palette": palette,
        "regions": meta["regions"],
    }

    dot_count = len(meta["dots"])
    subtitle = f"Connect dots 1 to {dot_count}, watch the ink details bloom, then color your finished plate right on the page."

    out = {
        "id": page_src["id"],
        "kind": "dot-to-dot",
        "title": page_src["title"],
        "subtitle": subtitle,
        "revealTitle": page_src["revealTitle"],
        "width": int(meta["width"]),
        "height": int(meta["height"]),
        "underlayUrl": "./assets/art/cat-underlay.png",
        "completedInkUrl": "./assets/art/cat-ink.png",
        "closedLoop": bool(meta["closedLoop"]),
        "dots": meta["dots"],
        "coloringPlate": coloring_plate,
    }
    print(
        f"[COMPILED] p03-dot-to-dot-cat -> {dot_count} Cubic-Bezier dots + "
        f"{len(meta['regions'])} watertight coloring regions"
    )
    return out


def build_p04_nonogram(page_src: dict[str, Any]) -> dict[str, Any]:
    solution = page_src["matrix"]
    # User Creative Directive: Rich multi-color pixel art reveal for Steaming Teacup (0-based revealPalette):
    # 0=#F7F3E9 empty, 1=#DF8234 curling apricot steam, 2=#D49A2A golden tea,
    # 3=#1D4E89 cobalt mug body, 4=#C23B2B warm terracotta handle & saucer!
    reveal_palette = ["#F7F3E9", "#DF8234", "#D49A2A", "#1D4E89", "#C23B2B"]
    reveal_color_grid: list[list[int]] = []
    for r, row in enumerate(solution):
        crow: list[int] = []
        for c, cell in enumerate(row):
            if cell == 0:
                crow.append(0)
            elif r <= 1:
                crow.append(1)  # Curling apricot steam
            elif r == 2:
                crow.append(2)  # Golden steeped tea surface
            elif r == 7:
                crow.append(4)  # Warm terracotta saucer
            elif c >= 6:
                crow.append(4)  # Warm terracotta teacup handle
            else:
                crow.append(3)  # Archival Press Cobalt teacup body
        reveal_color_grid.append(crow)

    out = {
        "id": page_src["id"],
        "kind": "nonogram",
        "title": page_src["title"],
        "revealTitle": page_src["revealTitle"],
        "rows": int(page_src["rows"]),
        "cols": int(page_src["cols"]),
        "rowClues": page_src["rowClues"],
        "colClues": page_src["colClues"],
        "solution": solution,
        "revealPalette": reveal_palette,
        "revealColorGrid": reveal_color_grid,
        "flavorNote": page_src["flavorNote"],
    }
    ok, errs, stats = validate_nonogram_data(out, require_line_logic=True)
    if not ok:
        raise RuntimeError(f"Nonogram failed deterministic uniqueness proof: {errs}")
    print(f"[COMPILED] p04-nonogram -> {stats} (+ 4-color Steaming Teacup pixel reveal)")
    return out


def build_p05_wordle(page_src: dict[str, Any]) -> dict[str, Any]:
    entries = [
        {
            "word": str(t["word"]).upper(),
            "definition": str(t["revealNote"]),
        }
        for t in page_src["targets"]
    ]
    allowed = load_clean_wordle_dictionary([e["word"] for e in entries])
    out = {
        "id": page_src["id"],
        "kind": "wordle",
        "title": page_src["title"],
        "subtitle": page_src["subtitle"],
        "maxGuesses": int(page_src["maxGuesses"]),
        "wordLength": int(page_src["wordLength"]),
        "entries": entries,
        "allowedGuesses": allowed,
    }
    print(f"[COMPILED] p05-wordle -> {len(entries)} curated entries, {len(allowed)} verified allowedGuesses")
    return out


def update_protected_assets_lock() -> None:
    """Register SHA-256 locks for all curated Nano Banana art assets present on disk."""
    candidates = [
        "assets-raw/art/vol1-cover-raw.png",
        "public/assets/art/vol1-cover.png",
        "assets-raw/art/cat-raw-lineart.png",
        "public/assets/art/cat-ink.png",
        "public/assets/art/cat-region-map.png",
        "public/assets/art/cat-underlay.png",
        "assets-raw/art/maplewood-library-raw.png",
        "public/assets/art/maplewood-library.png",
    ]
    assets: dict[str, str] = {}
    for rel in candidates:
        p = REPO_ROOT / rel
        if p.exists():
            assets[rel] = sha256_file(p)

    lock_path = REPO_ROOT / "assets-raw" / "PROTECTED_ASSETS.json"
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    lock_payload = {
        "schemaVersion": 1,
        "policy": "DO NOT OVERWRITE curated Nano Banana illustrations or processed production plates with procedural scripts.",
        "assets": assets,
    }
    lock_path.write_text(json.dumps(lock_payload, indent=2) + "\n", encoding="utf-8")
    print(f"[LOCKED] PROTECTED_ASSETS.json updated with {len(assets)} SHA-256 digests.")


def main() -> int:
    vs_content = json.loads((REPO_ROOT / "content" / "vol1" / "vertical-slice-content.json").read_text(encoding="utf-8"))
    s2_content = json.loads((REPO_ROOT / "content" / "vol1" / "sprint2-batch-a.json").read_text(encoding="utf-8"))

    vs_pages = {p["id"]: p for p in vs_content["pages"]}
    s2_pages = {p["id"]: p for p in s2_content["pages"]}

    out_dir = REPO_ROOT / "public" / "puzzles" / "vol1"
    out_dir.mkdir(parents=True, exist_ok=True)

    # Always compile puzzles whose inputs are ready
    p01 = build_p01_crossword(vs_pages["p01-mini-crossword"])
    (out_dir / "p01-mini-crossword.json").write_text(json.dumps(p01, indent=2) + "\n", encoding="utf-8")

    p04 = build_p04_nonogram(vs_pages["p04-nonogram"])
    (out_dir / "p04-nonogram.json").write_text(json.dumps(p04, indent=2) + "\n", encoding="utf-8")

    p05 = build_p05_wordle(s2_pages["p05-wordle"])
    (out_dir / "p05-wordle.json").write_text(json.dumps(p05, indent=2) + "\n", encoding="utf-8")

    missing: list[str] = []

    cat_meta = REPO_ROOT / "assets-raw" / "art" / "cat-processed-meta.json"
    if cat_meta.exists():
        p03 = build_p03_dot_to_dot_cat(vs_pages["p03-dot-to-dot-cat"], cat_meta)
        (out_dir / "p03-dot-to-dot-cat.json").write_text(json.dumps(p03, indent=2) + "\n", encoding="utf-8")
    else:
        missing.append("p03-dot-to-dot-cat (awaiting cat-raw-lineart.png)")

    mw_coords = REPO_ROOT / "assets-raw" / "art" / "maplewood-targets.json"
    if mw_coords.exists() and (REPO_ROOT / "public" / "assets" / "art" / "maplewood-library.png").exists():
        p02 = build_p02_whats_wrong(vs_pages["p02-whats-wrong"], mw_coords)
        (out_dir / "p02-whats-wrong.json").write_text(json.dumps(p02, indent=2) + "\n", encoding="utf-8")
    else:
        missing.append("p02-whats-wrong (awaiting maplewood-library.png & verified coordinates)")

    # Write 5-page Round 1 Volume Manifest
    issue = vs_content["issue"]
    manifest = {
        "schemaVersion": 1,
        "volumeId": "vol1",
        "issueNumber": int(issue["issueNumber"]),
        "title": issue["title"],
        "subtitle": issue["subtitle"],
        "editionLabel": issue["editionLabel"],
        "coverArtUrl": "./assets/art/vol1-cover.png",
        "pages": [
            {
                "pageNumber": 1,
                "puzzleId": "p01-mini-crossword",
                "kind": "mini-crossword",
                "title": vs_pages["p01-mini-crossword"]["title"],
                "shortTitle": vs_pages["p01-mini-crossword"]["shortTitle"],
                "subtitle": vs_pages["p01-mini-crossword"]["authorNote"],
                "estimatedMinutes": 3,
                "difficulty": "easy",
                "dataUrl": "./puzzles/vol1/p01-mini-crossword.json",
            },
            {
                "pageNumber": 2,
                "puzzleId": "p02-whats-wrong",
                "kind": "whats-wrong",
                "title": vs_pages["p02-whats-wrong"]["title"],
                "shortTitle": vs_pages["p02-whats-wrong"]["shortTitle"],
                "subtitle": vs_pages["p02-whats-wrong"]["subtitle"],
                "estimatedMinutes": 5,
                "difficulty": "medium",
                "dataUrl": "./puzzles/vol1/p02-whats-wrong.json",
            },
            {
                "pageNumber": 3,
                "puzzleId": "p03-dot-to-dot-cat",
                "kind": "dot-to-dot",
                "title": vs_pages["p03-dot-to-dot-cat"]["title"],
                "shortTitle": vs_pages["p03-dot-to-dot-cat"]["shortTitle"],
                "subtitle": "Connect the dots, reveal the ink, then color your greenhouse plate.",
                "estimatedMinutes": 6,
                "difficulty": "easy",
                "dataUrl": "./puzzles/vol1/p03-dot-to-dot-cat.json",
            },
            {
                "pageNumber": 4,
                "puzzleId": "p04-nonogram",
                "kind": "nonogram",
                "title": vs_pages["p04-nonogram"]["title"],
                "shortTitle": vs_pages["p04-nonogram"]["shortTitle"],
                "subtitle": vs_pages["p04-nonogram"]["subtitle"],
                "estimatedMinutes": 4,
                "difficulty": "medium",
                "dataUrl": "./puzzles/vol1/p04-nonogram.json",
            },
            {
                "pageNumber": 5,
                "puzzleId": "p05-wordle",
                "kind": "wordle",
                "title": s2_pages["p05-wordle"]["title"],
                "shortTitle": s2_pages["p05-wordle"]["shortTitle"],
                "subtitle": s2_pages["p05-wordle"]["subtitle"],
                "estimatedMinutes": 3,
                "difficulty": "easy",
                "dataUrl": "./puzzles/vol1/p05-wordle.json",
            },
        ],
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    update_protected_assets_lock()

    if missing:
        print("\n[PARTIAL] Pending art plates before full pack passes validate_pack.py:")
        for m in missing:
            print(f"  - {m}")
        return 2

    print("\n[COMPLETE] All 5 Round 1 puzzles & manifest compiled cleanly!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
