#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Deterministic Crossword Validator
Validates Mini & Classic Crossword JSON files against structural, interlock,
clue-length (<= 72 chars per GX-15), and answer-grid consistency rules.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

import networkx as nx


def compute_grid_numbering(grid: list[str]) -> dict[tuple[int, int, str], tuple[int, str]]:
    """
    Compute canonical American crossword numbering from a solutionGrid.
    Returns mapping: (row, col, direction) -> (clue_number, expected_answer).
    """
    rows = len(grid)
    cols = len(grid[0]) if rows else 0
    numbered: dict[tuple[int, int, str], tuple[int, str]] = {}
    num = 0

    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "#":
                continue

            starts_across = (
                (c == 0 or grid[r][c - 1] == "#")
                and (c + 1 < cols and grid[r][c + 1] != "#")
            )
            starts_down = (
                (r == 0 or grid[r - 1][c] == "#")
                and (r + 1 < rows and grid[r + 1][c] != "#")
            )

            if starts_across or starts_down:
                num += 1
                if starts_across:
                    letters = []
                    cc = c
                    while cc < cols and grid[r][cc] != "#":
                        letters.append(grid[r][cc])
                        cc += 1
                    numbered[(r, c, "across")] = (num, "".join(letters))
                if starts_down:
                    letters = []
                    rr = r
                    while rr < rows and grid[rr][c] != "#":
                        letters.append(grid[rr][c])
                        rr += 1
                    numbered[(r, c, "down")] = (num, "".join(letters))

    return numbered


def validate_crossword_data(
    data: dict[str, Any],
    *,
    require_symmetry: bool = False,
    min_word_length: int = 3,
    max_clue_chars: int = 72,
) -> tuple[bool, list[str], dict[str, Any]]:
    """
    Deterministically validate a MiniCrosswordData object.
    Returns (is_valid, errors, stats).
    """
    errors: list[str] = []

    rows = data.get("rows")
    cols = data.get("cols")
    grid = data.get("solutionGrid", [])
    clues = data.get("clues", [])

    if not isinstance(rows, int) or not isinstance(cols, int):
        return False, ["rows and cols must be integers"], {}
    if len(grid) != rows:
        errors.append(f"solutionGrid row count {len(grid)} != rows {rows}")
        return False, errors, {}

    for r, row_str in enumerate(grid):
        if not isinstance(row_str, str) or len(row_str) != cols:
            errors.append(f"Row {r} length {len(row_str) if isinstance(row_str, str) else 'N/A'} != cols {cols}")
        elif not re.fullmatch(r"[A-Z#]+", row_str):
            errors.append(f"Row {r} contains invalid chars (allowed A-Z and '#'): {row_str!r}")

    if errors:
        return False, errors, {}

    # 1. White-cell connectivity (every white square reachable via orthogonal steps)
    graph = nx.Graph()
    white_cells: list[tuple[int, int]] = []
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != "#":
                white_cells.append((r, c))
                graph.add_node((r, c))
                if r > 0 and grid[r - 1][c] != "#":
                    graph.add_edge((r, c), (r - 1, c))
                if c > 0 and grid[r][c - 1] != "#":
                    graph.add_edge((r, c), (r, c - 1))

    if not white_cells:
        errors.append("Grid contains zero white squares")
    elif not nx.is_connected(graph):
        comps = nx.number_connected_components(graph)
        errors.append(f"Grid white squares are disconnected ({comps} isolated components)")

    # 2. Check rotational 180-degree symmetry
    symmetric = True
    for r in range(rows):
        for c in range(cols):
            if (grid[r][c] == "#") != (grid[rows - 1 - r][cols - 1 - c] == "#"):
                symmetric = False
                break
        if not symmetric:
            break
    if require_symmetry and not symmetric:
        errors.append("Grid fails 180-degree rotational symmetry check")

    # 3. Interlock check: every white cell must belong to BOTH an across and down entry (length >= 2)
    unchecked_cells: list[tuple[int, int]] = []
    for r, c in white_cells:
        has_h = (c > 0 and grid[r][c - 1] != "#") or (c + 1 < cols and grid[r][c + 1] != "#")
        has_v = (r > 0 and grid[r - 1][c] != "#") or (r + 1 < rows and grid[r + 1][c] != "#")
        if not (has_h and has_v):
            unchecked_cells.append((r, c))
    if unchecked_cells:
        errors.append(f"Unchecked white cells (not interlocked both ways): {unchecked_cells}")

    # 4. Canonical numbering & expected slots
    expected_slots = compute_grid_numbering(grid)
    short_slots = [
        (k, v[1]) for k, v in expected_slots.items() if len(v[1]) < min_word_length
    ]
    if short_slots:
        errors.append(f"Entries shorter than min_word_length={min_word_length}: {short_slots}")

    # 5. Match clues 1:1 against expected slots
    seen_slots: set[tuple[int, int, str]] = set()
    seen_answers: dict[str, tuple[int, str]] = {}

    for idx, cl in enumerate(clues):
        try:
            num = int(cl["number"])
            direction = str(cl["direction"])
            r = int(cl["row"])
            c = int(cl["col"])
            answer = str(cl["answer"])
            clue_text = str(cl["clue"])
        except (KeyError, ValueError, TypeError) as exc:
            errors.append(f"Clue[{idx}] missing/invalid field: {exc}")
            continue

        key = (r, c, direction)
        if key in seen_slots:
            errors.append(f"Duplicate clue slot {key}")
            continue
        seen_slots.add(key)

        if key not in expected_slots:
            errors.append(f"Clue {num}-{direction} at ({r},{c}) does not match any valid grid entry start")
            continue

        exp_num, exp_answer = expected_slots[key]
        if num != exp_num:
            errors.append(f"Clue at ({r},{c}) {direction} has number {num}, expected canonical {exp_num}")
        if answer != exp_answer:
            errors.append(f"Clue {num}-{direction} answer {answer!r} != grid letters {exp_answer!r}")

        if len(clue_text) > max_clue_chars:
            errors.append(
                f"Clue {num}-{direction} exceeds {max_clue_chars} chars ({len(clue_text)} chars): {clue_text!r}"
            )
        if len(clue_text.strip()) < 3:
            errors.append(f"Clue {num}-{direction} text too short: {clue_text!r}")

        # Duplicate exact answer check
        if answer in seen_answers:
            errors.append(f"Duplicate answer {answer!r} at {num}-{direction} and {seen_answers[answer]}")
        else:
            seen_answers[answer] = (num, direction)

        # Answer leak check (whole word match case-insensitively)
        if re.search(rf"\b{re.escape(answer)}\b", clue_text, flags=re.IGNORECASE):
            errors.append(f"Clue {num}-{direction} leaks its own answer {answer!r}: {clue_text!r}")

    missing_slots = set(expected_slots.keys()) - seen_slots
    if missing_slots:
        missing_desc = [f"{expected_slots[k][0]}-{k[2]}({expected_slots[k][1]})" for k in sorted(missing_slots)]
        errors.append(f"Missing clues for grid entries: {missing_desc}")

    stats = {
        "rows": rows,
        "cols": cols,
        "whiteCells": len(white_cells),
        "blackCells": rows * cols - len(white_cells),
        "rotationalSymmetry": symmetric,
        "clueCount": len(clues),
        "expectedEntryCount": len(expected_slots),
        "maxClueLen": max((len(str(c.get("clue", ""))) for c in clues), default=0),
    }
    return len(errors) == 0, errors, stats


def run_self_test() -> None:
    """Built-in positive & negative mutation tests proving validator rejects bad crosswords."""
    valid_mini = {
        "id": "selftest-ok",
        "kind": "mini-crossword",
        "title": "Test",
        "authorNote": "Test",
        "rows": 5,
        "cols": 5,
        "solutionGrid": [
            "#CAT#",
            "BREAD",
            "IRATE",
            "TIRES",
            "#NET#",
        ],
        "clues": [
            {"number": 1, "direction": "across", "row": 0, "col": 1, "answer": "CAT", "clue": "Window-sill napper"},
            {"number": 4, "direction": "across", "row": 1, "col": 0, "answer": "BREAD", "clue": "Bakery staple"},
            {"number": 6, "direction": "across", "row": 2, "col": 0, "answer": "IRATE", "clue": "Steaming mad"},
            {"number": 7, "direction": "across", "row": 3, "col": 0, "answer": "TIRES", "clue": "Bicycle rubber"},
            {"number": 8, "direction": "across", "row": 4, "col": 1, "answer": "NET", "clue": "Butterfly catcher"},
            {"number": 1, "direction": "down", "row": 0, "col": 1, "answer": "CRRIN", "clue": "Mismatch test"},
        ],
    }
    # Fix down clues properly for positive check
    numbered = compute_grid_numbering(valid_mini["solutionGrid"])
    valid_mini["clues"] = [
        {
            "number": num,
            "direction": d,
            "row": r,
            "col": c,
            "answer": ans,
            "clue": f"Clue for slot {num} {d}",
        }
        for (r, c, d), (num, ans) in sorted(numbered.items(), key=lambda kv: (kv[1][0], kv[0][2]))
    ]

    ok, errs, _ = validate_crossword_data(valid_mini, require_symmetry=True)
    assert ok, f"Positive self-test failed unexpectedly: {errs}"

    # Poison 1: clue > 72 chars
    poison_long = json.loads(json.dumps(valid_mini))
    poison_long["clues"][0]["clue"] = "A" * 73
    ok_long, errs_long, _ = validate_crossword_data(poison_long)
    assert not ok_long and any("72 chars" in e for e in errs_long), "Failed to reject >72 char clue"

    # Poison 2: mismatched letter
    poison_mismatch = json.loads(json.dumps(valid_mini))
    poison_mismatch["clues"][0]["answer"] = "DOG"
    ok_mis, errs_mis, _ = validate_crossword_data(poison_mismatch)
    assert not ok_mis and any("grid letters" in e for e in errs_mis), "Failed to reject mismatched answer"

    # Poison 3: disconnected island grid
    poison_island = json.loads(json.dumps(valid_mini))
    poison_island["solutionGrid"] = [
        "CAT##",
        "ARE##",
        "#####",
        "##DOG",
        "##ORE",
    ]
    ok_isl, errs_isl, _ = validate_crossword_data(poison_island)
    assert not ok_isl and any("disconnected" in e for e in errs_isl), "Failed to reject disconnected grid"

    print("[PASS] validate_crossword.py self-test: valid mini accepted; 3/3 poison mutations rejected.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate FOLDED BACK crossword JSON files")
    parser.add_argument("files", nargs="*", help="Crossword JSON files to validate")
    parser.add_argument("--require-symmetry", action="store_true", help="Enforce 180-deg rotational symmetry")
    parser.add_argument("--self-test", action="store_true", help="Run built-in mutation self-tests")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.files:
            return 0

    if not args.files:
        parser.error("Provide at least one crossword JSON file or --self-test")

    all_ok = True
    for file_str in args.files:
        path = Path(file_str)
        data = json.loads(path.read_text(encoding="utf-8"))
        ok, errors, stats = validate_crossword_data(data, require_symmetry=args.require_symmetry)
        if ok:
            print(f"[PASS] {path}: {stats}")
        else:
            all_ok = False
            print(f"[FAIL] {path}:")
            for err in errors:
                print(f"  - {err}")

    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
