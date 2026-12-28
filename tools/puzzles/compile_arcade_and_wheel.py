#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 3)
Compiles & deterministically certifies:
  1. `public/puzzles/vol2/v2-p09-letter-wheel.json` (5 verified everyday-English hives) +
     inserts it cleanly into `public/puzzles/vol2/manifest.json` (13 complete Vol 2 pages!).
  2. All 5 Bonus Volume packs under `public/puzzles/arcade/` (carrying all 40 solver-proven boards,
     8 per game!) + `public/puzzles/arcade/manifest.json`.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
SOLVER_DIR = REPO_ROOT / "tools" / "solvers"
if str(SOLVER_DIR) not in sys.path:
    sys.path.insert(0, str(SOLVER_DIR))

from lexicon_builder import get_hive_valid_words, load_curated_english_lexicon  # noqa: E402
from solve_brass_arcade import (  # noqa: E402
    verify_calcudoku_board,
    verify_clockwork_bridges_board,
    verify_clockwork_jumble_board,
    verify_cross_wordle_board,
    verify_lantern_gallery_board,
    verify_letter_wheel_data,
)


CURATED_VOL2_HIVE_WORDS: dict[str, list[str]] = {
    "lw01-charts": [
        "AGED", "AGING", "AGREE", "AGREED", "AGREEING", "ANGER", "ANGERED", "ANGERING",
        "DANGER", "DARING", "DRAG", "DRAGGED", "DRAGGING", "DRAINAGE", "EAGER", "EARNING",
        "EDGING", "ENDING", "ENGAGE", "ENGAGED", "ENGAGING", "GAIN", "GAINED", "GAINING",
        "GANG", "GARAGE", "GARDEN", "GARDENER", "GARDENING", "GEAR", "GEARED", "GEARING",
        "GINGER", "GRADE", "GRADED", "GRADING", "GRAIN", "GRAND", "GRIN", "GRIND",
        "GRINDING", "INNING", "NEARING", "RAGE", "RAGED", "RAGING", "RANG", "RANGE",
        "RANGED", "RANGING", "READING", "REGAIN", "REGAINED", "REGARD", "REGARDED",
        "REGARDING", "RING", "RINGING",
    ],
    "lw02-squall": [
        "ARBOR", "BANANA", "BARB", "BARN", "BARON", "BOAR", "BOBBIN", "BONBON",
        "BOON", "BOOR", "BORN", "BRAIN", "BRAN", "BRAWN", "BRIAR", "BROW",
        "BROWN", "INBORN", "NABOB", "RAINBOW", "RIBBON", "ROBIN",
    ],
    "lw03-bunk": [
        "ANKLE", "ANKLET", "BAKE", "BALK", "BANK", "BEAK", "BLANK", "BLANKET",
        "BLEAK", "KALE", "KEEL", "KEEN", "KETTLE", "KNEE", "KNEEL", "KNELT",
        "LAKE", "LANK", "LEAK", "LEEK", "TAKE", "TAKEN", "TALK", "TANK", "TEAK",
    ],
}


# [P0-SLOP-V2P10-LEXICON] Hard regression gate — all 24 everyday adult words flagged in Round 13B MUST pass!
HIVE1_REQUIRED_EVERYDAY_WORDS: tuple[str, ...] = (
    "GREEN", "ENGINE", "EDGE", "GREED", "GANDER", "EARRING", "DAGGER", "RIDGE",
    "DIGGER", "GRINDER", "DRAINING", "DREADING", "REIGNED", "INGRAINED", "RIGGED",
    "REARING", "NAGGING", "RAIDING", "DERANGED", "RINGED", "GRAINED", "GRINNING",
    "REIGNING", "RIDGED",
)


def compile_vol2_letter_wheel() -> None:
    vol2_content = json.loads((REPO_ROOT / "content/vol2/grand-miniature-vol2.json").read_text(encoding="utf-8"))
    vol2_replay = json.loads((REPO_ROOT / "content/vol2/vol2-replay-bank.json").read_text(encoding="utf-8"))
    lw_page = next(p for p in vol2_content["pages"] if p["id"] == "v2-p09-letter-wheel")

    lexicon = load_curated_english_lexicon(min_norvig_count=120_000)

    hives: list[dict[str, Any]] = []
    for raw in lw_page["hives"]:
        hid = raw["id"]
        center = raw["center"].upper()
        outer = [c.upper() for c in raw["outer"]]
        words = sorted(
            set(get_hive_valid_words(center, outer, lexicon))
            | set(CURATED_VOL2_HIVE_WORDS.get(hid, []))
            | {w.upper() for w in raw["featuredPangrams"]}
        )
        if hid == "lw01-charts":
            missing = [w for w in HIVE1_REQUIRED_EVERYDAY_WORDS if w not in words]
            assert not missing, f"[P0-SLOP-V2P10-LEXICON] Missing required everyday words in lw01-charts: {missing}"
        hives.append(
            {
                "id": hid,
                "order": raw["order"],
                "title": raw["title"],
                "center": center,
                "outer": outer,
                "featuredPangrams": [w.upper() for w in raw["featuredPangrams"]],
                "flavorNote": raw.get("flavorNote", ""),
                "validWords": words,
            }
        )

    for raw in vol2_replay.get("letterWheelReplayHives", []):
        center = raw["center"].upper()
        outer = [c.upper() for c in raw["outer"]]
        words = sorted(
            set(get_hive_valid_words(center, outer, lexicon))
            | {w.upper() for w in raw.get("validWords", [])}
            | {w.upper() for w in raw["featuredPangrams"]}
        )
        hives.append(
            {
                "id": raw["id"],
                "order": raw.get("order", len(hives) + 1),
                "title": raw["title"],
                "center": center,
                "outer": outer,
                "featuredPangrams": [w.upper() for w in raw["featuredPangrams"]],
                "flavorNote": raw.get("flavorNote", ""),
                "validWords": words,
            }
        )

    # Fair casual-smart adult rank ratios (Master/Grand Architect at 50% of rich curated dictionary max!)
    ratios = [0.0, 0.12, 0.30, 0.50]
    ranks = [
        {"id": r["id"], "label": r["label"], "thresholdRatio": ratios[i]}
        for i, r in enumerate(lw_page["ranks"][:4])
    ]

    payload = {
        "id": "v2-p09-letter-wheel",
        "kind": "letter-wheel",
        "title": lw_page["title"],
        "subtitle": lw_page["subtitle"],
        "ranks": ranks,
        "pangramToast": lw_page["pangramToast"],
        "hives": hives,
    }
    ok, errs, stats = verify_letter_wheel_data(payload)
    assert ok, f"v2-p09-letter-wheel validation failed: {errs}"

    out_json = REPO_ROOT / "public/puzzles/vol2/v2-p09-letter-wheel.json"
    out_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"[PASS] Compiled public/puzzles/vol2/v2-p09-letter-wheel.json: {stats}")

    # Wire cleanly into public/puzzles/vol2/manifest.json (13 complete Vol 2 pages!)
    manifest_path = REPO_ROOT / "public/puzzles/vol2/manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    pages = [p for p in manifest["pages"] if p["puzzleId"] != "v2-p09-letter-wheel"]
    lw_ref = {
        "pageNumber": 10,
        "puzzleId": "v2-p09-letter-wheel",
        "kind": "letter-wheel",
        "title": lw_page["title"],
        "shortTitle": "Letter Wheel",
        "subtitle": "Build 4+ letter words using the center jewel tile every time\u2014spot the 7-letter pangram for bonus ink.",
        "estimatedMinutes": 5,
        "difficulty": "medium",
        "dataUrl": "./puzzles/vol2/v2-p09-letter-wheel.json",
        "thumbnailUrl": "./assets/art/thumbs/v2-p09.webp",
    }
    # Insert right after v2-p08-word-ladder
    insert_idx = next((i + 1 for i, p in enumerate(pages) if p["puzzleId"] == "v2-p08-word-ladder"), len(pages) - 1)
    pages.insert(insert_idx, lw_ref)
    for i, p in enumerate(pages, start=1):
        p["pageNumber"] = i
    manifest["pages"] = pages
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"[PASS] Updated public/puzzles/vol2/manifest.json ({len(pages)} pages)")


def compile_brass_arcade() -> None:
    seed = json.loads((REPO_ROOT / "content/shared/bonus-games-seed.json").read_text(encoding="utf-8"))
    arcade_dir = REPO_ROOT / "public/puzzles/arcade"
    arcade_dir.mkdir(parents=True, exist_ok=True)

    file_meta = {
        "clockwork-bridges": ("a01-clockwork-bridges.json", "Clockwork Bridges", "Clockwork Bridges", "Span straight single and double brass struts to link every watch gear into one unified network.", 5, "medium", "arcade-p01.webp"),
        "gilded-calcudoku": ("a02-gilded-calcudoku.json", "Gilded Calcudoku", "Gilded Calcudoku", "Fill 1 through N across every row and column while satisfying every etched bronze arithmetic cage.", 6, "medium", "arcade-p02.webp"),
        "lantern-gallery": ("a03-lantern-gallery.json", "Lantern Gallery", "Lantern Gallery", "Place glowing Tiffany lanterns to illuminate every dark cloister tile without letting two lamps glare.", 5, "medium", "arcade-p03.webp"),
        "cross-wordle": ("a04-cross-wordle.json", "Brass Cross-Wordle", "Cross-Wordle", "Swap beveled enamel press tiles inside the 5\u00d75 interlocking cross to unlock six crisp words under par.", 4, "medium", "arcade-p04.webp"),
        "clockwork-jumble": ("a05-clockwork-jumble.json", "Clockwork Jumble", "Clockwork Jumble", "Unscramble four brass gear tumblers, gather the circled letters, and crack the watchmaker's final punchline.", 4, "easy", "arcade-p05.webp"),
    }

    manifest_pages: list[dict[str, Any]] = []
    for page_num, game in enumerate(seed["bonusGames"], start=1):
        gtype = game["type"]
        fname, title, short_title, subtitle, mins, diff, thumb = file_meta[gtype]
        raw_boards = game["starterPuzzles"]
        assert len(raw_boards) == 8, f"{gtype}: expected 8 boards, got {len(raw_boards)}"

        clean_boards: list[dict[str, Any]] = []
        for b in raw_boards:
            if gtype == "clockwork-bridges":
                ok, errs, _ = verify_clockwork_bridges_board(b, check_uniqueness=True)
            elif gtype == "gilded-calcudoku":
                ok, errs, _ = verify_calcudoku_board(b, check_uniqueness=True)
            elif gtype == "lantern-gallery":
                ok, errs, _ = verify_lantern_gallery_board(b, check_uniqueness=True)
            elif gtype == "cross-wordle":
                ok, errs, _ = verify_cross_wordle_board(b)
            elif gtype == "clockwork-jumble":
                ok, errs, _ = verify_clockwork_jumble_board(b)
            else:
                raise ValueError(gtype)
            assert ok, f"Verification failed for {gtype}/{b['id']}: {errs}"
            item = {k: v for k, v in b.items() if k != "verification"}
            item["kind"] = gtype
            clean_boards.append(item)

        # [P1-ARCADE-ID-01] Align top-level pack id with manifest puzzleId while preserving inner boards[i].id!
        pack = dict(clean_boards[0])
        pack["id"] = fname.removesuffix(".json")
        pack["boards"] = clean_boards
        out_path = arcade_dir / fname
        out_path.write_text(json.dumps(pack, indent=2) + "\n", encoding="utf-8")
        print(f"[PASS] Compiled public/puzzles/arcade/{fname} (primary={pack['id']}, boards={len(clean_boards)})")

        manifest_pages.append(
            {
                "pageNumber": page_num,
                "puzzleId": fname.removesuffix(".json"),
                "kind": gtype,
                "title": title,
                "shortTitle": short_title,
                "subtitle": subtitle,
                "estimatedMinutes": mins,
                "difficulty": diff,
                "dataUrl": f"./puzzles/arcade/{fname}",
                "thumbnailUrl": f"./assets/art/thumbs/{thumb}",
            }
        )

    arcade_manifest = {
        "schemaVersion": 1,
        "volumeId": "arcade",
        "issueNumber": 3,
        "title": "THE GRAND MINIATURE",
        "subtitle": "The Watchmaker's Brass Arcade",
        "editionLabel": "Bonus Arcade \u2022 5 Classics",
        "coverArtUrl": "./assets/art/arcade-cover.webp",
        "pages": manifest_pages,
    }
    (arcade_dir / "manifest.json").write_text(json.dumps(arcade_manifest, indent=2) + "\n", encoding="utf-8")
    print(f"[PASS] Compiled public/puzzles/arcade/manifest.json ({len(manifest_pages)} pages, 40 proven boards)")


def main() -> int:
    compile_vol2_letter_wheel()
    compile_brass_arcade()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
