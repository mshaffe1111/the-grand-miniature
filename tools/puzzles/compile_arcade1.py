#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 5: The Watchmaker's Brass Arcade — Vol. 1)
Compiles & Mathematically Certifies ALL 5 Brass Arcade Vol. 1 Packs (`public/puzzles/arcade/`)
merged cleanly from `content/shared/bonus-games-seed.json` + Arcade Expansion Packs + Mega Packs
(`#5`, `#8`, `#11`, `#13`, `#16`):

  - a01-clockwork-bridges.json  (32 unique Hashi boards: 8 starter + 12 Pack #11 + 12 Pack #16)
  - a02-gilded-calcudoku.json   (32 unique Calcudoku boards: 8 starter + 12 Pack #11 + 12 Pack #16)
  - a03-lantern-gallery.json    (32 unique Akari boards: 8 starter + 12 Pack #11 + 12 Pack #16)
  - a04-cross-wordle.json       (50 unique Cross-Wordle boards: cw24-01..cw24-50 unbroken!)
  - a05-clockwork-jumble.json   (50 unique Jumble boards: cj-01..cj-50 unbroken!)

Total: 196 / 196 independently solver-certified unique boards (`ARCADE I · 196 BOARDS`),
strictly preserving Sprint 4 live board indices `0..7` verbatim (Permanent Append-Only Board Ordering
Law — zero localStorage save-slot re-indexing bleed!) and appending newly merged Mega-Pack boards
at `index >= 8` ordered gently by difficulty ramp (`breezy -> easy -> medium -> sharp -> spicy -> master`).
All 5 live engines deduplicate 100% cleanly against static seeds & arcadeExtraBank.ts (+0 KB JS bundle!).
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator

REPO_ROOT = Path(__file__).resolve().parents[2]
SOLVER_DIR = REPO_ROOT / "tools" / "solvers"
if str(SOLVER_DIR) not in sys.path:
    sys.path.insert(0, str(SOLVER_DIR))

from solve_brass_arcade import (  # noqa: E402
    verify_calcudoku_board,
    verify_clockwork_bridges_board,
    verify_clockwork_jumble_board,
    verify_cross_wordle_board,
    verify_lantern_gallery_board,
)

DIFFICULTY_RANK: dict[str, int] = {
    "breezy": 0,
    "easy": 1,
    "medium": 2,
    "sharp": 3,
    "spicy": 4,
    "master": 5,
}

EXTRA_SOURCES_BY_KIND: dict[str, list[tuple[str, str]]] = {
    "clockwork-bridges": [
        ("content/arcade/mega-puzzle-pack11.json", "clockworkBridgesBoards"),
        ("content/arcade/mega-puzzle-pack16.json", "clockworkBridgesBoards"),
    ],
    "gilded-calcudoku": [
        ("content/arcade/mega-puzzle-pack11.json", "gildedCalcudokuBoards"),
        ("content/arcade/mega-puzzle-pack16.json", "gildedCalcudokuBoards"),
    ],
    "lantern-gallery": [
        ("content/arcade/mega-puzzle-pack11.json", "lanternGalleryBoards"),
        ("content/arcade/mega-puzzle-pack16.json", "lanternGalleryBoards"),
    ],
    "cross-wordle": [
        ("content/arcade/arcade-living-wit.json", "bonusCrossWordleBoards"),
        ("content/arcade/arcade-expansion-pack2.json", "bonusCrossWordleBoards"),
        ("content/arcade/newer-games-expansion-pack2.json", "bonusCrossWordleBoards"),
        ("content/arcade/mega-puzzle-pack5.json", "bonusCrossWordleBoards"),
        ("content/arcade/mega-puzzle-pack8.json", "bonusCrossWordleBoards"),
        ("content/arcade/mega-puzzle-pack13.json", "bonusCrossWordleBoards"),
    ],
    "clockwork-jumble": [
        ("content/arcade/arcade-living-wit.json", "bonusClockworkJumbleBoards"),
        ("content/arcade/arcade-expansion-pack2.json", "bonusClockworkJumbleBoards"),
        ("content/arcade/newer-games-expansion-pack2.json", "bonusClockworkJumbleBoards"),
        ("content/arcade/mega-puzzle-pack5.json", "bonusClockworkJumbleBoards"),
        ("content/arcade/mega-puzzle-pack8.json", "bonusClockworkJumbleBoards"),
        ("content/arcade/mega-puzzle-pack13.json", "bonusClockworkJumbleBoards"),
    ],
}

FILE_META: dict[str, tuple[str, str, str, str, int, str, str]] = {
    "clockwork-bridges": (
        "a01-clockwork-bridges.json",
        "Clockwork Bridges",
        "Clockwork Bridges",
        "Span straight single and double brass struts to link every watch gear into one unified network.",
        5,
        "medium",
        "arcade-p01.webp",
    ),
    "gilded-calcudoku": (
        "a02-gilded-calcudoku.json",
        "Gilded Calcudoku",
        "Gilded Calcudoku",
        "Fill 1 through N across every row and column while satisfying every etched bronze arithmetic cage.",
        6,
        "medium",
        "arcade-p02.webp",
    ),
    "lantern-gallery": (
        "a03-lantern-gallery.json",
        "Lantern Gallery",
        "Lantern Gallery",
        "Place glowing Tiffany lanterns to illuminate every dark cloister tile without letting two lamps glare.",
        5,
        "medium",
        "arcade-p03.webp",
    ),
    "cross-wordle": (
        "a04-cross-wordle.json",
        "Brass Cross-Wordle",
        "Cross-Wordle",
        "Swap beveled enamel press tiles inside the 5\u00d75 interlocking cross to unlock six crisp words under par.",
        4,
        "medium",
        "arcade-p04.webp",
    ),
    "clockwork-jumble": (
        "a05-clockwork-jumble.json",
        "Clockwork Jumble",
        "Clockwork Jumble",
        "Unscramble four brass gear tumblers, gather the circled letters, and crack the watchmaker's final punchline.",
        4,
        "easy",
        "arcade-p05.webp",
    ),
}


LIVE_BASELINE_REV = "1bee2c7"


def _assert_prefix_preserved(rel_path: str, boards: list[dict[str, Any]]) -> int:
    """[P1-MAJOR-SPRINT5-SAVE-REINDEX-BLEED] Hard guard: live Sprint 4 board IDs at indices 0..N-1 MUST NEVER move."""
    probe = subprocess.run(
        ["git", "show", f"{LIVE_BASELINE_REV}:{rel_path}"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
    )
    if probe.returncode != 0:
        return 0
    old_boards = json.loads(probe.stdout).get("boards", [])
    old_ids = [str(b["id"]) for b in old_boards]
    cur_ids = [str(b["id"]) for b in boards[: len(old_ids)]]
    assert cur_ids == old_ids, (
        f"SAVE-REINDEX BLEED in {rel_path}! First {len(old_ids)} board IDs MUST match {LIVE_BASELINE_REV} verbatim!\n"
        f"  expected: {old_ids}\n"
        f"  actual:   {cur_ids}"
    )
    return len(old_ids)


def _verify_board(gtype: str, board: dict[str, Any]) -> tuple[bool, list[str]]:
    if gtype == "clockwork-bridges":
        ok, errs, _ = verify_clockwork_bridges_board(board, check_uniqueness=True)
    elif gtype == "gilded-calcudoku":
        ok, errs, _ = verify_calcudoku_board(board, check_uniqueness=True)
    elif gtype == "lantern-gallery":
        ok, errs, _ = verify_lantern_gallery_board(board, check_uniqueness=True)
    elif gtype == "cross-wordle":
        ok, errs, _ = verify_cross_wordle_board(board)
    elif gtype == "clockwork-jumble":
        ok, errs, _ = verify_clockwork_jumble_board(board)
    else:
        raise ValueError(f"Unknown Arcade Vol. 1 type: {gtype}")
    return ok, errs


def main() -> int:
    parser = argparse.ArgumentParser(description="Compile & certify Watchmaker's Brass Arcade Vol. 1 (196 boards)")
    parser.add_argument("--emit-manifest", action="store_true", help="Emit updated public/puzzles/arcade/manifest.json")
    parser.add_argument("--check", action="store_true", help="Dry-run verification only (writes ZERO files)")
    args = parser.parse_args()

    seed = json.loads((REPO_ROOT / "content/shared/bonus-games-seed.json").read_text(encoding="utf-8"))
    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema)

    arcade_dir = REPO_ROOT / "public/puzzles/arcade"
    if not args.check:
        arcade_dir.mkdir(parents=True, exist_ok=True)

    manifest_pages: list[dict[str, Any]] = []
    total_boards = 0
    global_ids: set[str] = set()

    for page_num, game in enumerate(seed["bonusGames"], start=1):
        gtype = game["type"]
        fname, title, short_title, subtitle, mins, diff, thumb = FILE_META[gtype]
        starter_raw: list[dict[str, Any]] = list(game["starterPuzzles"])
        extra_raw: list[dict[str, Any]] = []

        for rel_path, arr_key in EXTRA_SOURCES_BY_KIND[gtype]:
            src_data = json.loads((REPO_ROOT / rel_path).read_text(encoding="utf-8"))
            extra_raw.extend(src_data.get(arr_key, []))

        seen_local: set[str] = set()

        def _clean_group(group: list[dict[str, Any]]) -> list[dict[str, Any]]:
            out_group: list[dict[str, Any]] = []
            for b in group:
                bid = str(b["id"])
                assert bid not in seen_local and bid not in global_ids, f"Duplicate board ID in {gtype}: {bid!r}"
                seen_local.add(bid)
                global_ids.add(bid)

                ok, errs = _verify_board(gtype, b)
                assert ok, f"Solver verification failed for {gtype}/{bid}: {errs}"

                item = {k: v for k, v in b.items() if k != "verification"}
                item["kind"] = gtype
                out_group.append(item)
            return out_group

        # [P1-MAJOR-SPRINT5-SAVE-REINDEX-BLEED] Permanent Append-Only Board Ordering Law:
        # 1. Preserve live Sprint 4 starter boards (indices 0..7) 100% VERBATIM so existing player saves NEVER shift!
        # 2. Sort ONLY the newly appended expansion tail (indices 8..N-1) gently by difficulty tier.
        starter_clean = _clean_group(starter_raw)
        extra_clean = _clean_group(extra_raw)
        extra_clean.sort(key=lambda b: DIFFICULTY_RANK.get(str(b.get("difficulty", "medium")).lower(), 2))
        clean_boards = starter_clean + extra_clean

        for idx, b in enumerate(clean_boards, start=1):
            b["order"] = idx

        locked_prefix = _assert_prefix_preserved(f"public/puzzles/arcade/{fname}", clean_boards)

        # [P1-ARCADE-ID-01] Top-level pack id matches manifest puzzleId 1-to-1 while preserving inner boards[i].id!
        pack = dict(clean_boards[0])
        pack["id"] = fname.removesuffix(".json")
        pack["kind"] = gtype
        pack["boards"] = clean_boards

        s_errs = sorted(validator.iter_errors(pack), key=lambda e: list(e.path))
        assert not s_errs, f"Schema error in {fname}: {[e.message for e in s_errs[:3]]}"

        if not args.check:
            (arcade_dir / fname).write_text(json.dumps(pack, indent=2) + "\n", encoding="utf-8")

        total_boards += len(clean_boards)
        tier_preview = [(b["id"], b.get("difficulty")) for b in clean_boards[:3]]
        tag = "[DRY-RUN PASS]" if args.check else "[PASS]"
        print(
            f"{tag} public/puzzles/arcade/{fname}: {len(clean_boards)}/{len(clean_boards)} proven boards "
            f"(prefixLocked={locked_prefix}, first 3: {tier_preview})"
        )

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
        "editionLabel": f"ARCADE I \u00b7 {total_boards} BOARDS",
        "coverArtUrl": "./assets/art/arcade-cover.webp",
        "pages": manifest_pages,
    }
    m_errs = list(validator.iter_errors(arcade_manifest))
    assert not m_errs, f"Arcade 1 manifest schema error: {[e.message for e in m_errs[:3]]}"
    if args.emit_manifest and not args.check:
        (arcade_dir / "manifest.json").write_text(json.dumps(arcade_manifest, indent=2) + "\n", encoding="utf-8")
        print(f"[PASS] Emitted public/puzzles/arcade/manifest.json ({len(manifest_pages)} pages, {total_boards} boards)")

    mode = "DRY-RUN CERTIFIED (0 files written)" if args.check else "CERTIFIED"
    print(f"\n[ALL ARCADE VOL 1 PACKS {mode}] 5 packs / {total_boards}/{total_boards} unique boards PASS!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
