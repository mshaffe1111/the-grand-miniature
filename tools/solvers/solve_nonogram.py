#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Deterministic Nonogram Solver & Uniqueness Prover
Combines exact DP line-constraint propagation (proving human line-solvability)
with exact backtracking (limit=2) proving strict mathematical uniqueness
(solutionCount === 1). Includes mandatory poison mutation self-tests!
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


def compute_line_clues(line: list[int]) -> list[int]:
    """Compute canonical run-length clues for a binary row/col (empty line -> [0])."""
    runs: list[int] = []
    cur = 0
    for cell in line:
        if cell == 1:
            cur += 1
        elif cur > 0:
            runs.append(cur)
            cur = 0
    if cur > 0:
        runs.append(cur)
    return runs if runs else [0]


def _normalize_clue(clue: list[int]) -> list[int]:
    """Treat [0] or [] uniformly as empty run list []."""
    cleaned = [int(x) for x in clue if int(x) > 0]
    return cleaned


def propagate_line(known: list[int], clue: list[int]) -> tuple[bool, list[int]]:
    """
    Exact DP line solver over a single row or column.
    known[i] in {-1 (unknown), 0 (empty), 1 (filled)}.
    Returns (is_feasible, updated_known) where updated_known locks every cell
    forced to 0 or 1 across ALL valid placements of `clue`.
    """
    n = len(known)
    runs = _normalize_clue(clue)
    k = len(runs)

    # Prefix sums of forbidden states for O(1) placement checks
    # bad_empty[i]: count of known==1 in [0..i)
    # bad_fill[i]:  count of known==0 in [0..i)
    bad_empty = [0] * (n + 1)
    bad_fill = [0] * (n + 1)
    for i, val in enumerate(known):
        bad_empty[i + 1] = bad_empty[i] + (1 if val == 1 else 0)
        bad_fill[i + 1] = bad_fill[i] + (1 if val == 0 else 0)

    def can_all_empty(l: int, r: int) -> bool:
        return (bad_empty[r] - bad_empty[l]) == 0

    def can_all_fill(l: int, r: int) -> bool:
        return (bad_fill[r] - bad_fill[l]) == 0

    if k == 0:
        if not can_all_empty(0, n):
            return False, known
        return True, [0] * n

    # Forward DP: fwd[j][pos] = can place first j runs within prefix [0..pos)
    # (leaving a separator after run j if j < k, or filling up to pos if j == k)
    fwd = [[False] * (n + 1) for _ in range(k + 1)]
    fwd[0][0] = True
    for pos in range(1, n + 1):
        fwd[0][pos] = can_all_empty(0, pos)

    for j in range(1, k + 1):
        run_len = runs[j - 1]
        for pos in range(1, n + 1):
            # Option 1: cell pos-1 is empty (extend from pos-1)
            if known[pos - 1] != 1 and fwd[j][pos - 1]:
                fwd[j][pos] = True
                continue
            # Option 2: run j ends right at pos (covers [pos-run_len .. pos))
            start = pos - run_len
            if start >= 0 and can_all_fill(start, pos):
                if j == 1:
                    if can_all_empty(0, start):
                        fwd[j][pos] = True
                else:
                    # Must have empty separator at start-1
                    if start >= 1 and known[start - 1] != 1 and fwd[j - 1][start - 1]:
                        fwd[j][pos] = True

    if not fwd[k][n]:
        return False, known

    # Backward DP: bwd[j][pos] = can place runs j..k-1 within suffix [pos..n)
    bwd = [[False] * (n + 1) for _ in range(k + 1)]
    for pos in range(n + 1):
        bwd[k][pos] = can_all_empty(pos, n)

    for j in range(k - 1, -1, -1):
        run_len = runs[j]
        for pos in range(n - 1, -1, -1):
            # Option 1: cell pos is empty
            if known[pos] != 1 and bwd[j][pos + 1]:
                bwd[j][pos] = True
                continue
            # Option 2: run j starts at pos (covers [pos .. pos+run_len))
            end = pos + run_len
            if end <= n and can_all_fill(pos, end):
                if j == k - 1:
                    if can_all_empty(end, n):
                        bwd[j][pos] = True
                else:
                    if end < n and known[end] != 1 and bwd[j + 1][end + 1]:
                        bwd[j][pos] = True

    # Determine which cells CAN be 0 and which CAN be 1 across valid completions
    can_be_0 = [False] * n
    can_be_1 = [False] * n

    # 1. Cell i can be 0 if some split places runs [0..j) strictly before i and [j..k) strictly after i
    for i in range(n):
        if known[i] == 1:
            continue
        for j in range(k + 1):
            if fwd[j][i] and bwd[j][i + 1]:
                can_be_0[i] = True
                break

    # 2. Sweep valid placements of each run j to mark can_be_1 via difference array
    diff_1 = [0] * (n + 1)
    for j in range(k):
        run_len = runs[j]
        for start in range(0, n - run_len + 1):
            end = start + run_len
            if not can_all_fill(start, end):
                continue
            left_ok = can_all_empty(0, start) if j == 0 else (start >= 1 and known[start - 1] != 1 and fwd[j][start - 1])
            if not left_ok:
                continue
            right_ok = can_all_empty(end, n) if j == k - 1 else (end < n and known[end] != 1 and bwd[j + 1][end + 1])
            if right_ok:
                diff_1[start] += 1
                diff_1[end] -= 1

    acc = 0
    for i in range(n):
        acc += diff_1[i]
        if acc > 0:
            can_be_1[i] = True

    updated = list(known)
    for i in range(n):
        if not can_be_0[i] and not can_be_1[i]:
            return False, known
        if can_be_1[i] and not can_be_0[i]:
            updated[i] = 1
        elif can_be_0[i] and not can_be_1[i]:
            updated[i] = 0

    return True, updated


def propagate_grid(
    grid: list[list[int]],
    row_clues: list[list[int]],
    col_clues: list[list[int]],
) -> tuple[bool, bool, int]:
    """
    Iteratively apply exact DP line propagation across rows and cols until fixed point.
    Mutates `grid` in-place.
    Returns (is_consistent, is_complete, iterations).
    """
    rows = len(grid)
    cols = len(grid[0])
    dirty_rows = set(range(rows))
    dirty_cols = set(range(cols))
    iterations = 0

    while dirty_rows or dirty_cols:
        iterations += 1
        next_dirty_cols: set[int] = set()
        for r in sorted(dirty_rows):
            ok, updated = propagate_line(grid[r], row_clues[r])
            if not ok:
                return False, False, iterations
            for c in range(cols):
                if updated[c] != grid[r][c]:
                    grid[r][c] = updated[c]
                    next_dirty_cols.add(c)
        dirty_rows.clear()
        dirty_cols |= next_dirty_cols

        next_dirty_rows: set[int] = set()
        for c in sorted(dirty_cols):
            col_vec = [grid[r][c] for r in range(rows)]
            ok, updated = propagate_line(col_vec, col_clues[c])
            if not ok:
                return False, False, iterations
            for r in range(rows):
                if updated[r] != grid[r][c]:
                    grid[r][c] = updated[r]
                    next_dirty_rows.add(r)
        dirty_cols.clear()
        dirty_rows |= next_dirty_rows

    is_complete = all(cell != -1 for row in grid for cell in row)
    return True, is_complete, iterations


def solve_nonogram(
    row_clues: list[list[int]],
    col_clues: list[list[int]],
    *,
    limit: int = 2,
) -> dict[str, Any]:
    """
    Solve Nonogram deterministically up to `limit` solutions.
    Returns:
      {
        "solutionCount": int,
        "lineLogicOnly": bool,
        "propagationIterations": int,
        "backtrackNodes": int,
        "solutions": list[list[list[int]]],
      }
    """
    rows = len(row_clues)
    cols = len(col_clues)
    init_grid = [[-1] * cols for _ in range(rows)]

    ok, complete, prop_iters = propagate_grid(init_grid, row_clues, col_clues)
    if not ok:
        return {
            "solutionCount": 0,
            "lineLogicOnly": False,
            "propagationIterations": prop_iters,
            "backtrackNodes": 0,
            "solutions": [],
        }

    if complete:
        return {
            "solutionCount": 1,
            "lineLogicOnly": True,
            "propagationIterations": prop_iters,
            "backtrackNodes": 0,
            "solutions": [init_grid],
        }

    solutions: list[list[list[int]]] = []
    backtrack_nodes = 0

    def dfs(state: list[list[int]]) -> None:
        nonlocal backtrack_nodes
        if len(solutions) >= limit:
            return

        # Pick most-constrained unknown cell (heuristic: row+col with fewest unknowns)
        best_cell: tuple[int, int] | None = None
        best_score = 10**9
        row_unk = [sum(1 for v in state[r] if v == -1) for r in range(rows)]
        col_unk = [sum(1 for r in range(rows) if state[r][c] == -1) for c in range(cols)]

        for r in range(rows):
            if row_unk[r] == 0:
                continue
            for c in range(cols):
                if state[r][c] == -1:
                    score = min(row_unk[r], col_unk[c]) * 100 + row_unk[r] + col_unk[c]
                    if score < best_score:
                        best_score = score
                        best_cell = (r, c)

        if best_cell is None:
            solutions.append([row[:] for row in state])
            return

        br, bc = best_cell
        for guess in (1, 0):
            if len(solutions) >= limit:
                return
            backtrack_nodes += 1
            branch = [row[:] for row in state]
            branch[br][bc] = guess
            b_ok, b_complete, _ = propagate_grid(branch, row_clues, col_clues)
            if not b_ok:
                continue
            if b_complete:
                solutions.append(branch)
            else:
                dfs(branch)

    dfs(init_grid)
    return {
        "solutionCount": len(solutions),
        "lineLogicOnly": False,
        "propagationIterations": prop_iters,
        "backtrackNodes": backtrack_nodes,
        "solutions": solutions,
    }


def validate_nonogram_data(
    data: dict[str, Any],
    *,
    require_line_logic: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    """Validate a NonogramData JSON payload for clue consistency & strict uniqueness."""
    errors: list[str] = []
    rows = data.get("rows")
    cols = data.get("cols")
    row_clues = data.get("rowClues", [])
    col_clues = data.get("colClues", [])
    solution = data.get("solution", [])

    if len(row_clues) != rows or len(col_clues) != cols:
        errors.append(f"Clue array dimensions ({len(row_clues)}x{len(col_clues)}) != ({rows}x{cols})")
        return False, errors, {}
    if len(solution) != rows or any(len(r) != cols for r in solution):
        errors.append("Solution matrix dimensions do not match rows x cols")
        return False, errors, {}

    # Check declared clues exactly match declared solution
    for r in range(rows):
        expected_rc = compute_line_clues(solution[r])
        if _normalize_clue(row_clues[r]) != _normalize_clue(expected_rc):
            errors.append(f"Row {r} clue {row_clues[r]} != derived {expected_rc}")
    for c in range(cols):
        col_vec = [solution[r][c] for r in range(rows)]
        expected_cc = compute_line_clues(col_vec)
        if _normalize_clue(col_clues[c]) != _normalize_clue(expected_cc):
            errors.append(f"Col {c} clue {col_clues[c]} != derived {expected_cc}")

    result = solve_nonogram(row_clues, col_clues, limit=2)
    sol_count = result["solutionCount"]

    if sol_count != 1:
        errors.append(f"Nonogram uniqueness failed: solutionCount={sol_count} (MUST be 1)")
    else:
        solved_grid = result["solutions"][0]
        if solved_grid != solution:
            errors.append("Unique solved grid does not match declared solution matrix")

    if require_line_logic and not result["lineLogicOnly"]:
        errors.append(
            f"Nonogram requires guessing/backtracking (backtrackNodes={result['backtrackNodes']}); "
            "Tier 1-3 puzzles must be 100% line-logic solvable"
        )

    stats = {
        "rows": rows,
        "cols": cols,
        "solutionCount": sol_count,
        "lineLogicOnly": result["lineLogicOnly"],
        "propagationIterations": result["propagationIterations"],
        "backtrackNodes": result["backtrackNodes"],
        "filledCells": sum(sum(r) for r in solution),
    }
    return len(errors) == 0, errors, stats


def run_self_test() -> None:
    """
    Mandatory Mutation Self-Test:
    1. Accepts a clean uniquely line-solvable 8x8 icon.
    2. REJECTS a poison UNSOLVABLE 8x8 (contradictory row vs col clues -> solutionCount == 0).
    3. REJECTS a poison DUAL-SOLUTION 8x8 (2x2 checkerboard switcheroo -> solutionCount == 2).
    """
    # 1. Clean uniquely solvable 8x8 teacup silhouette
    clean_8x8 = [
        [0, 0, 1, 0, 1, 0, 0, 0],
        [0, 0, 0, 1, 0, 0, 0, 0],
        [0, 1, 1, 1, 1, 1, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 1],
        [0, 1, 1, 1, 1, 1, 0, 1],
        [0, 1, 1, 1, 1, 1, 1, 1],
        [0, 0, 1, 1, 1, 0, 0, 0],
        [1, 1, 1, 1, 1, 1, 1, 0],
    ]
    clean_rc = [compute_line_clues(r) for r in clean_8x8]
    clean_cc = [compute_line_clues([clean_8x8[r][c] for r in range(8)]) for c in range(8)]
    res_clean = solve_nonogram(clean_rc, clean_cc, limit=2)
    assert res_clean["solutionCount"] == 1 and res_clean["lineLogicOnly"], (
        f"Clean 8x8 failed: {res_clean}"
    )

    # 2. Poison A — Unsolvable 8x8 (row sum != col sum / impossible contradiction)
    unsolvable_rc = [[8], [1], [1], [1], [1], [1], [1], [1]]
    unsolvable_cc = [[0], [0], [0], [0], [0], [0], [0], [0]]  # total 0 != 15
    res_unsolvable = solve_nonogram(unsolvable_rc, unsolvable_cc, limit=2)
    assert res_unsolvable["solutionCount"] == 0, (
        f"Poison unsolvable 8x8 was NOT rejected! Got {res_unsolvable}"
    )

    # 3. Poison B — Dual-solution 8x8 (classic 2x2 diagonal switcheroo in rows 3-4, cols 3-4)
    dual_8x8 = [
        [1, 1, 1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 1, 0, 0, 0, 1],  # switchable 2x2 core
        [1, 0, 0, 0, 1, 0, 0, 1],  # switchable 2x2 core
        [1, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 1],
        [1, 1, 1, 1, 1, 1, 1, 1],
    ]
    dual_rc = [compute_line_clues(r) for r in dual_8x8]
    dual_cc = [compute_line_clues([dual_8x8[r][c] for r in range(8)]) for c in range(8)]
    res_dual = solve_nonogram(dual_rc, dual_cc, limit=2)
    assert res_dual["solutionCount"] == 2, (
        f"Poison dual-solution 8x8 was NOT caught! Got solutionCount={res_dual['solutionCount']}"
    )

    # Verify validate_nonogram_data rejects both poisons
    ok_bad_dual, errs_dual, _ = validate_nonogram_data(
        {
            "id": "poison-dual",
            "kind": "nonogram",
            "title": "Poison Dual",
            "revealTitle": "Poison",
            "rows": 8,
            "cols": 8,
            "rowClues": dual_rc,
            "colClues": dual_cc,
            "solution": dual_8x8,
            "flavorNote": "Should fail",
        }
    )
    assert not ok_bad_dual and any("solutionCount=2" in e for e in errs_dual)

    print(
        "[PASS] solve_nonogram.py mutation self-test:\n"
        f"  - Clean 8x8: solutionCount={res_clean['solutionCount']}, lineLogicOnly={res_clean['lineLogicOnly']}, iters={res_clean['propagationIterations']}\n"
        f"  - Poison Unsolvable 8x8 REJECTED: solutionCount={res_unsolvable['solutionCount']}\n"
        f"  - Poison Dual-Solution 8x8 REJECTED: solutionCount={res_dual['solutionCount']}, backtrackNodes={res_dual['backtrackNodes']}"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Nonogram uniqueness solver")
    parser.add_argument("files", nargs="*", help="Nonogram JSON files to verify")
    parser.add_argument("--allow-backtrack", action="store_true", help="Allow puzzles needing backtracking (still require solutionCount==1)")
    parser.add_argument("--self-test", action="store_true", help="Run built-in poison mutation self-tests")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.files:
            return 0

    if not args.files:
        parser.error("Provide at least one Nonogram JSON file or --self-test")

    all_ok = True
    for file_str in args.files:
        path = Path(file_str)
        data = json.loads(path.read_text(encoding="utf-8"))
        ok, errors, stats = validate_nonogram_data(
            data, require_line_logic=not args.allow_backtrack
        )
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
