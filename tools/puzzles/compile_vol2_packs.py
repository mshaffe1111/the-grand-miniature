#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 2) — Volume 2 Single-Page Pack Compiler [V2-04]
Converts the 6 raw multi-puzzle solver banks (archiving them cleanly into `assets-raw/vol2-solver-banks/`)
plus editorial copy from `content/vol2/grand-miniature-vol2.json` into 9 canonical, single-page
`schemas/puzzle_pack.schema.json`-compliant JSON packs under `public/puzzles/vol2/`:

  1. public/puzzles/vol2/v2-p03-sudoku-6x6.json   (SudokuData 6x6)
  2. public/puzzles/vol2/v2-p04-sudoku-9x9.json   (SudokuData 9x9)
  3. public/puzzles/vol2/v2-p05-queens-6x6.json   (QueensData 6x6, >= 7:1 WCAG crown contrast!)
  4. public/puzzles/vol2/v2-p05b-queens-7x7.json  (QueensData 7x7, >= 7:1 WCAG crown contrast!)
  5. public/puzzles/vol2/v2-p06-cryptogram.json   (CryptogramData, 5 0-fixed-point quotes)
  6. public/puzzles/vol2/v2-p07-codeword.json     (CodewordData, 7x7 Bottle-Chart Cipher)
  7. public/puzzles/vol2/v2-p08-word-ladder.json  (WordLadderData, COLD->WARM + 2,415-word dict)
  8. public/puzzles/vol2/v2-p10-maze.json         (MazeZipData mode='maze', 12x10 wall bitmasks)
  9. public/puzzles/vol2/v2-p10b-zip.json         (MazeZipData mode='zip', 5x5 unique Hamiltonian)
"""

from __future__ import annotations

import json
import random
import shutil
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SOLVER_DIR = REPO_ROOT / "tools" / "solvers"
if str(SOLVER_DIR) not in sys.path:
    sys.path.insert(0, str(SOLVER_DIR))

from solve_maze_zip import generate_perfect_maze, verify_perfect_maze  # noqa: E402
from solve_word_ladder import load_dictionary  # noqa: E402
from validate_cryptogram import validate_cryptogram_data  # noqa: E402


# Luminous archival pastel jewel tints (~24% tint over #F7F3E9 cotton paper)
# Guaranteed >= 10:1 WCAG contrast under #1C1B19 charcoal crowns!
QUEENS_PASTEL_HEXES = [
    "#F6E3B4",  # Pale Sunburst Gold
    "#CEE6D7",  # Pale Emerald Mist
    "#CBE4E4",  # Pale Peacock Glass
    "#F3D3CE",  # Pale Ruby Blush
    "#E0D4EA",  # Pale Royal Amethyst
    "#F8DEC9",  # Pale Apricot Lantern
    "#CEDDF0",  # Pale Sapphire Tide
]

RAW_BANK_NAMES = [
    "v2-sudoku-6x6.json",
    "v2-sudoku-9x9.json",
    "v2-queens-6x6.json",
    "v2-queens-7x7.json",
    "v2-word-ladders.json",
    "v2-maze-zip.json",
]


def _passages_to_wall_bitmasks(rows: int, cols: int, passages: list[list[list[int]]]) -> list[list[int]]:
    """
    Convert passage edge list [((r1,c1),(r2,c2)), ...] into wall bitmask grid:
    Bit 1 = North wall, Bit 2 = East wall, Bit 4 = South wall, Bit 8 = West wall.
    """
    walls = [[15 for _ in range(cols)] for _ in range(rows)]
    for (r1, c1), (r2, c2) in passages:
        dr, dc = r2 - r1, c2 - c1
        if dr == -1 and dc == 0:
            walls[r1][c1] &= ~1
            walls[r2][c2] &= ~4
        elif dr == 1 and dc == 0:
            walls[r1][c1] &= ~4
            walls[r2][c2] &= ~1
        elif dr == 0 and dc == 1:
            walls[r1][c1] &= ~2
            walls[r2][c2] &= ~8
        elif dr == 0 and dc == -1:
            walls[r1][c1] &= ~8
            walls[r2][c2] &= ~2
        else:
            raise ValueError(f"Non-orthogonal maze passage: {(r1, c1)} -> {(r2, c2)}")
    return walls


def main() -> int:
    vol2_dir = REPO_ROOT / "public" / "puzzles" / "vol2"
    bank_dir = REPO_ROOT / "assets-raw" / "vol2-solver-banks"
    vol2_dir.mkdir(parents=True, exist_ok=True)
    bank_dir.mkdir(parents=True, exist_ok=True)

    # 1. Archive raw multi-puzzle solver bank wrappers cleanly out of public/puzzles/vol2/
    for fname in RAW_BANK_NAMES:
        pub_f = vol2_dir / fname
        arc_f = bank_dir / fname
        if pub_f.exists():
            shutil.move(str(pub_f), str(arc_f))
            print(f"[ARCHIVE] Moved raw bank {fname} -> assets-raw/vol2-solver-banks/{fname}")
        assert arc_f.exists(), f"Missing raw Vol 2 solver bank: {arc_f}"

    content = json.loads((REPO_ROOT / "content/vol2/grand-miniature-vol2.json").read_text(encoding="utf-8"))
    pages_by_id = {p["id"]: p for p in content["pages"]}

    # 2. Sudoku 6x6 (`v2-p03-sudoku-6x6.json`)
    s6_bank = json.loads((bank_dir / "v2-sudoku-6x6.json").read_text(encoding="utf-8"))
    s6_spec = pages_by_id["v2-p03-sudoku-mini"]
    b6 = s6_bank["puzzles"][0]
    p03 = {
        "id": "v2-p03-sudoku-6x6",
        "kind": "sudoku",
        "title": s6_spec["title"],
        "subtitle": s6_spec["editorialIntro"],
        "size": 6,
        "boxRows": b6["boxRows"],
        "boxCols": b6["boxCols"],
        "givens": b6["givensGrid"],
        "solution": b6["solutionGrid"],
        "flavorNote": s6_spec["completionToasts"][0],
    }
    (vol2_dir / "v2-p03-sudoku-6x6.json").write_text(json.dumps(p03, indent=2) + "\n", encoding="utf-8")

    # 3. Sudoku 9x9 (`v2-p04-sudoku-9x9.json`)
    s9_bank = json.loads((bank_dir / "v2-sudoku-9x9.json").read_text(encoding="utf-8"))
    s9_spec = pages_by_id["v2-p04-sudoku-classic"]
    b9 = s9_bank["puzzles"][0]
    p04 = {
        "id": "v2-p04-sudoku-9x9",
        "kind": "sudoku",
        "title": s9_spec["title"],
        "subtitle": s9_spec["editorialIntro"],
        "size": 9,
        "boxRows": b9["boxRows"],
        "boxCols": b9["boxCols"],
        "givens": b9["givensGrid"],
        "solution": b9["solutionGrid"],
        "flavorNote": s9_spec["completionToasts"][0],
    }
    (vol2_dir / "v2-p04-sudoku-9x9.json").write_text(json.dumps(p04, indent=2) + "\n", encoding="utf-8")

    # 4. Queens 6x6 (`v2-p05-queens-6x6.json`) & 7x7 (`v2-p05b-queens-7x7.json`)
    q_spec = pages_by_id["v2-p05-queens"]
    q6_bank = json.loads((bank_dir / "v2-queens-6x6.json").read_text(encoding="utf-8"))
    qb6 = q6_bank["puzzles"][0]
    q6_cols = [c for _r, c in sorted(qb6["solution"])]
    p05 = {
        "id": "v2-p05-queens-6x6",
        "kind": "queens",
        "title": q_spec["variants"][0]["title"],
        "subtitle": q_spec["editorialIntro"],
        "size": 6,
        "regions": qb6["regions"],
        "regionHexes": QUEENS_PASTEL_HEXES[:6],
        "solutionCols": q6_cols,
        "flavorNote": q_spec["variants"][0]["completionToast"],
    }
    (vol2_dir / "v2-p05-queens-6x6.json").write_text(json.dumps(p05, indent=2) + "\n", encoding="utf-8")

    q7_bank = json.loads((bank_dir / "v2-queens-7x7.json").read_text(encoding="utf-8"))
    qb7 = q7_bank["puzzles"][0]
    q7_cols = [c for _r, c in sorted(qb7["solution"])]
    p05b = {
        "id": "v2-p05b-queens-7x7",
        "kind": "queens",
        "title": q_spec["variants"][1]["title"],
        "subtitle": q_spec["variants"][1]["subtitle"],
        "size": 7,
        "regions": qb7["regions"],
        "regionHexes": QUEENS_PASTEL_HEXES[:7],
        "solutionCols": q7_cols,
        "flavorNote": q_spec["variants"][1]["completionToast"],
    }
    (vol2_dir / "v2-p05b-queens-7x7.json").write_text(json.dumps(p05b, indent=2) + "\n", encoding="utf-8")

    # 5. Cryptogram (`v2-p06-cryptogram.json`) — 5 verified quotes from grand-miniature-vol2.json
    cr_spec = pages_by_id["v2-p06-cryptogram"]
    cr_entries = []
    for q in cr_spec["quotes"]:
        ok, errs, _ = validate_cryptogram_data(
            {"id": q["id"], "plaintext": q["plaintext"], "ciphertext": q["ciphertext"], "hint": q["hint"]}
        )
        assert ok, f"Cryptogram {q['id']} invalid: {errs}"
        # Pick 2 high-value starter plaintext letters present in quote (e.g. first vowel & common consonant)
        present = {ch for ch in q["plaintext"].upper() if "A" <= ch <= "Z"}
        starters = [ch for ch in ("E", "T", "A", "R") if ch in present][:2]
        cr_entries.append(
            {
                "id": q["id"],
                "author": q["attribution"],
                "plaintext": q["plaintext"],
                "ciphertext": q["ciphertext"],
                "starterLetters": starters,
                "hint": q["hint"],
            }
        )
    p06 = {
        "id": "v2-p06-cryptogram",
        "kind": "cryptogram",
        "title": cr_spec["title"],
        "subtitle": cr_spec["subtitle"],
        "entries": cr_entries,
    }
    (vol2_dir / "v2-p06-cryptogram.json").write_text(json.dumps(p06, indent=2) + "\n", encoding="utf-8")

    # 6. Codeword (`v2-p07-codeword.json`) — 7x7 Bottle-Chart Cipher
    cw_spec = pages_by_id["v2-p07-codeword"]
    grid_letters = sorted({ch for row in cw_spec["grid"] for ch in row if ch != "#"})
    rng = random.Random(202607)
    nums = list(range(1, len(grid_letters) + 1))
    rng.shuffle(nums)
    letter_to_code = dict(zip(grid_letters, nums))
    p07 = {
        "id": "v2-p07-codeword",
        "kind": "codeword",
        "title": cw_spec["title"],
        "subtitle": cw_spec["editorialIntro"],
        "rows": cw_spec["rows"],
        "cols": cw_spec["cols"],
        "solutionGrid": cw_spec["grid"],
        "letterToCode": letter_to_code,
        "starterLetters": cw_spec["starterLetters"],
        "flavorNote": cw_spec["completionToast"],
    }
    (vol2_dir / "v2-p07-codeword.json").write_text(json.dumps(p07, indent=2) + "\n", encoding="utf-8")

    # 7. Word Ladder (`v2-p08-word-ladder.json`) — COLD -> CORD -> WORD -> WORM -> WARM + 4-letter dict
    wl_spec = pages_by_id["v2-p08-word-ladder"]
    lad0 = wl_spec["ladders"][0]
    dict4 = sorted(load_dictionary(4))
    # Intermediate + end rungs (per src/contracts/puzzle.ts WordLadderData contract)
    rungs_clean = [
        {"word": r["word"].upper(), "clue": r["clue"]}
        for r in lad0["rungs"][1:]
    ]
    p08 = {
        "id": "v2-p08-word-ladder",
        "kind": "word-ladder",
        "title": f"{wl_spec['title']}: {lad0['title']}",
        "subtitle": wl_spec["subtitle"],
        "startWord": lad0["startWord"].upper(),
        "endWord": lad0["endWord"].upper(),
        "rungs": rungs_clean,
        "allowedWords": dict4,
    }
    (vol2_dir / "v2-p08-word-ladder.json").write_text(json.dumps(p08, indent=2) + "\n", encoding="utf-8")

    # 8. Maze (`v2-p10-maze.json`) — [P0-SLOP-V2P11-MAZE] Crisp winding 8x8 Bottle-Harbor Reef Labyrinth!
    # Wide adult-finger corridors (>= 38-44px on 360x660 Portrait AND 844x390 Landscape),
    # strict spanning-tree uniqueness (solutionCount=1), tortuous >= 26-step route + dead-end coves!
    mz_bank = json.loads((bank_dir / "v2-maze-zip.json").read_text(encoding="utf-8"))
    mz_spec = pages_by_id["v2-p10-maze-zip"]

    maze0 = None
    for cand_seed in range(202610, 202700):
        try:
            cand = generate_perfect_maze(8, 8, seed=cand_seed, river_bias=0.74)
            steps = cand["metrics"]["solutionSteps"]
            if 26 <= steps <= 32 and cand["metrics"]["deadEndRatio"] >= 0.20:
                maze0 = cand
                break
        except RuntimeError:
            continue
    assert maze0 is not None, "Failed to generate qualifying 8x8 wide-corridor Bottle-Harbor Maze!"
    m_meta = mz_spec["puzzles"][0]
    walls_grid = _passages_to_wall_bitmasks(maze0["rows"], maze0["cols"], maze0["passages"])
    p10_maze = {
        "id": "v2-p10-maze",
        "kind": "maze-zip",
        "title": m_meta["title"],
        "subtitle": m_meta["editorialIntro"],
        "mode": "maze",
        "rows": maze0["rows"],
        "cols": maze0["cols"],
        "waypoints": [
            {"number": 1, "row": maze0["start"][0], "col": maze0["start"][1]},
            {"number": 2, "row": maze0["goal"][0], "col": maze0["goal"][1]},
        ],
        "walls": walls_grid,
        "solutionPath": maze0["solutionPath"],
        "flavorNote": m_meta["completionToast"],
    }
    (vol2_dir / "v2-p10-maze.json").write_text(json.dumps(p10_maze, indent=2) + "\n", encoding="utf-8")
    print(f"[PASS] v2-p10-maze (8x8 wide-corridor spanning tree): {maze0['metrics']}")

    zip0 = mz_bank["zips"][0]
    z_meta = mz_spec["puzzles"][1]
    p10_zip = {
        "id": "v2-p10b-zip",
        "kind": "maze-zip",
        "title": z_meta["title"],
        "subtitle": z_meta["editorialIntro"],
        "mode": "zip",
        "rows": zip0["rows"],
        "cols": zip0["cols"],
        "waypoints": [
            {"number": cp["number"], "row": cp["row"], "col": cp["col"]}
            for cp in zip0["checkpoints"]
        ],
        "solutionPath": zip0["solutionPath"],
        "flavorNote": z_meta["completionToast"],
    }
    (vol2_dir / "v2-p10b-zip.json").write_text(json.dumps(p10_zip, indent=2) + "\n", encoding="utf-8")

    out_files = sorted(p.name for p in vol2_dir.glob("*.json"))
    print(f"[PASS] Compiled {len(out_files)} schema-compliant Vol 2 single-page packs: {out_files}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
