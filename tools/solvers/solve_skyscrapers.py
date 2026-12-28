#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Game #31: Clockwork Skyscrapers / Tower Sightlines)
Deterministic Latin-Square, Edge-Sightline & Uniqueness Solver.

Verifies:
  1. Exact N x N Latin square (`1..N` once in every row and every column).
  2. Exact visible tower counts from all 4 spyglass edges (`top`, `bottom`, `left`, `right`).
  3. Exact uniqueness (`solutionCount === 1`) via pre-filtered row-permutation + column-sightline backtracking.
  4. Built-in `--self-test` positive & 3-way poison mutation proof.
"""

from __future__ import annotations

import argparse
import itertools
import json
from functools import lru_cache
from pathlib import Path
from typing import Any


def count_visible(seq: tuple[int, ...] | list[int]) -> int:
    """Count strictly rising towers visible from the front of `seq`."""
    vis = 0
    tallest = 0
    for h in seq:
        if h > tallest:
            vis += 1
            tallest = h
    return vis


@lru_cache(maxsize=None)
def _all_perms_with_vis(n: int) -> tuple[tuple[tuple[int, ...], int, int], ...]:
    """Precompute every permutation of 1..N along with (left_vis, right_vis)."""
    out = []
    for p in itertools.permutations(range(1, n + 1)):
        out.append((p, count_visible(p), count_visible(p[::-1])))
    return tuple(out)


def check_skyscrapers_solution(
    size: int,
    top: list[int | None],
    bottom: list[int | None],
    left: list[int | None],
    right: list[int | None],
    sol: list[list[int]],
) -> tuple[bool, list[str]]:
    errors: list[str] = []
    expected_set = set(range(1, size + 1))

    if len(sol) != size or any(len(r) != size for r in sol):
        return False, [f"Solution dimensions do not match {size}x{size}"]

    for r in range(size):
        row = sol[r]
        if set(row) != expected_set:
            errors.append(f"Row {r} is not a permutation of 1..{size}: {row}")
            continue
        if left[r] is not None and count_visible(row) != left[r]:
            errors.append(f"Row {r} left sightline {count_visible(row)} != clue {left[r]}")
        if right[r] is not None and count_visible(row[::-1]) != right[r]:
            errors.append(f"Row {r} right sightline {count_visible(row[::-1])} != clue {right[r]}")

    for c in range(size):
        col = [sol[r][c] for r in range(size)]
        if set(col) != expected_set:
            errors.append(f"Col {c} is not a permutation of 1..{size}: {col}")
            continue
        if top[c] is not None and count_visible(col) != top[c]:
            errors.append(f"Col {c} top sightline {count_visible(col)} != clue {top[c]}")
        if bottom[c] is not None and count_visible(col[::-1]) != bottom[c]:
            errors.append(f"Col {c} bottom sightline {count_visible(col[::-1])} != clue {bottom[c]}")

    return len(errors) == 0, errors


def solve_skyscrapers(
    size: int,
    top: list[int | None],
    bottom: list[int | None],
    left: list[int | None],
    right: list[int | None],
    *,
    max_solutions: int = 2,
) -> tuple[list[list[list[int]]], dict[str, Any]]:
    """Fast exact row-permutation + column-sightline backtracking uniqueness solver."""
    all_p = _all_perms_with_vis(size)

    # Filter candidate permutations for each row using left/right clues AND hard top/bottom=1/N edge locks!
    row_cands: list[list[tuple[int, ...]]] = []
    for r in range(size):
        lc, rc = left[r], right[r]
        cands = []
        for p, lv, rv in all_p:
            if lc is not None and lv != lc:
                continue
            if rc is not None and rv != rc:
                continue
            # Hard border deductions for first/last row from top/bottom clues
            ok_edge = True
            if r == 0:
                for c in range(size):
                    tc = top[c]
                    if tc == 1 and p[c] != size:
                        ok_edge = False
                        break
                    if tc == size and p[c] != 1:
                        ok_edge = False
                        break
                    if tc is not None and tc > 1 and p[c] == size:
                        ok_edge = False
                        break
            if ok_edge and r == size - 1:
                for c in range(size):
                    bc = bottom[c]
                    if bc == 1 and p[c] != size:
                        ok_edge = False
                        break
                    if bc == size and p[c] != 1:
                        ok_edge = False
                        break
                    if bc is not None and bc > 1 and p[c] == size:
                        ok_edge = False
                        break
            if ok_edge:
                cands.append(p)
        if not cands:
            return [], {"size": size, "solutionCount": 0, "backtrackNodes": 0}
        row_cands.append(cands)

    # Order rows by tightest candidate count (MRV on rows!)
    row_order = sorted(range(size), key=lambda r: len(row_cands[r]))
    # For incremental column-visibility pruning when filling top-to-bottom, keep natural row order if small (<=5),
    # or check full column visibility at completion while pruning column bitmask duplicates immediately!
    col_used = [0] * size
    grid: list[tuple[int, ...] | None] = [None] * size
    solutions: list[list[list[int]]] = []
    nodes = [0]

    # Also build valid column-clue mask lookup for N <= 6
    valid_cols: list[set[tuple[int, ...]]] = []
    for c in range(size):
        tc, bc = top[c], bottom[c]
        valid_cols.append(
            {
                p
                for p, tv, bv in all_p
                if (tc is None or tv == tc) and (bc is None or bv == bc)
            }
        )

    def dfs(step: int) -> None:
        if len(solutions) >= max_solutions:
            return
        if step == size:
            # Verify every column satisfies top/bottom sightline clues!
            for c in range(size):
                col_t = tuple(grid[r][c] for r in range(size))  # type: ignore[index]
                if col_t not in valid_cols[c]:
                    return
            solutions.append([list(grid[r]) for r in range(size)])  # type: ignore[arg-type]
            return

        r = row_order[step]
        nodes[0] += 1
        for p in row_cands[r]:
            if len(solutions) >= max_solutions:
                return
            # Check column uniqueness via bitmask
            conflict = False
            for c in range(size):
                if col_used[c] & (1 << p[c]):
                    conflict = True
                    break
            if conflict:
                continue

            # Apply
            grid[r] = p
            for c in range(size):
                col_used[c] |= 1 << p[c]

            # Fast partial top-sightline feasibility check when filling from top rows
            dfs(step + 1)

            for c in range(size):
                col_used[c] ^= 1 << p[c]
            grid[r] = None

    dfs(0)
    clue_cnt = sum(1 for arr in (top, bottom, left, right) for v in arr if v is not None)
    stats = {
        "size": size,
        "clueCount": clue_cnt,
        "solutionCount": len(solutions),
        "backtrackNodes": nodes[0],
    }
    return solutions, stats


def verify_skyscrapers_board(
    board: dict[str, Any],
    *,
    check_uniqueness: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    bid = board.get("id", "?")
    size = int(board["size"])
    top = [None if v is None else int(v) for v in board["top"]]
    bottom = [None if v is None else int(v) for v in board["bottom"]]
    left = [None if v is None else int(v) for v in board["left"]]
    right = [None if v is None else int(v) for v in board["right"]]
    errors: list[str] = []

    if any(len(arr) != size for arr in (top, bottom, left, right)):
        return False, [f"{bid}: edge clue lengths must match size={size}"], {}
    for name, arr in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        for i, v in enumerate(arr):
            if v is not None and not (1 <= v <= size):
                errors.append(f"{bid}: {name}[{i}]={v} out of range 1..{size}")

    decl_sol = board.get("solution")
    if decl_sol is not None:
        ok_d, errs_d = check_skyscrapers_solution(size, top, bottom, left, right, decl_sol)
        if not ok_d:
            errors.extend(f"{bid}: declared solution invalid: {e}" for e in errs_d)

    if not check_uniqueness:
        return len(errors) == 0, errors, {"size": size}

    sols, stats = solve_skyscrapers(size, top, bottom, left, right, max_solutions=2)
    if len(sols) != 1:
        errors.append(f"{bid}: non-unique Skyscrapers board (solutionCount={len(sols)}, MUST be 1)")
    elif decl_sol is not None and sols[0] != decl_sol:
        errors.append(f"{bid}: declared solution does not match solver's unique skyline")

    return len(errors) == 0, errors, stats


def verify_skyscrapers_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    for b in boards:
        ok, errs, _ = verify_skyscrapers_board(b, check_uniqueness=True)
        if not ok:
            all_errors.extend(errs)
    return len(all_errors) == 0, all_errors, {"boards": len(boards)}


def run_self_test() -> None:
    """Built-in positive & 3-way poison mutation tests."""
    clean = {
        "id": "cs-selftest",
        "size": 4,
        "top": [3, 2, None, 2],
        "bottom": [None, None, 2, None],
        "left": [None, None, 1, 3],
        "right": [None, 3, None, 1],
        "solution": [
            [1, 2, 4, 3],
            [3, 4, 2, 1],
            [4, 3, 1, 2],
            [2, 1, 3, 4],
        ],
    }
    ok, errs, st = verify_skyscrapers_board(clean)
    assert ok, f"Clean Skyscrapers failed: {errs}"

    # Poison A: Ambiguous (strip all clues -> solutionCount >= 2)
    p_ambig = {
        "id": "cs-ambig",
        "size": 4,
        "top": [None] * 4,
        "bottom": [None] * 4,
        "left": [None] * 4,
        "right": [None] * 4,
    }
    ok_a, _, st_a = verify_skyscrapers_board(p_ambig)
    assert not ok_a and st_a["solutionCount"] == 2, f"Failed to reject ambiguous Skyscrapers: {st_a}"

    # Poison B: Contradictory (both left[0]=1 AND right[0]=1 requires height N at both ends -> impossible!)
    p_contra = json.loads(json.dumps(clean))
    p_contra["left"][0] = 1
    p_contra["right"][0] = 1
    p_contra.pop("solution", None)
    ok_b, _, st_b = verify_skyscrapers_board(p_contra)
    assert not ok_b and st_b["solutionCount"] == 0, f"Failed to reject contradictory Skyscrapers: {st_b}"

    # Poison C: Corrupted declared solution (swap two entries in row 0 -> breaks column Latin + visibility!)
    p_bad = json.loads(json.dumps(clean))
    p_bad["solution"][0] = [2, 1, 4, 3]
    ok_c, errs_c, _ = verify_skyscrapers_board(p_bad, check_uniqueness=False)
    assert not ok_c and errs_c, "Failed to reject invalid declared Skyscrapers solution"

    print(
        "[PASS] solve_skyscrapers.py self-test:\n"
        f"  - Clean 4x4 board: solutionCount=1, clues={st['clueCount']}, nodes={st['backtrackNodes']}\n"
        f"  - Poison A (Ambiguous) REJECTED: solutionCount={st_a['solutionCount']}\n"
        f"  - Poison B (Contradictory Edge Clues) REJECTED: solutionCount={st_b['solutionCount']}\n"
        f"  - Poison C (Corrupted Latin/Sightline Solution) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Clockwork Skyscrapers Solver & Verifier")
    parser.add_argument("file", nargs="?", help="Skyscrapers pack/board JSON file to verify")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0

    if not args.file:
        parser.error("Provide a Skyscrapers JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, stats = verify_skyscrapers_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {stats}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
