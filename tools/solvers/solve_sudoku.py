#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Deterministic Sudoku Solver, Generator & Human Deduction Grader
Supports BOTH 6x6 (2x3 boxes) and 9x9 (3x3 boxes) Sudoku!
- `@numba.njit` exact bitmask MRV backtracking counter (`limit=2`) proving `solutionCount === 1`.
- Independent Human Logic Deduction Engine (Naked Single, Hidden Single, Pointing Pairs/Triples,
  Box-Line Reduction, Naked Pair, Hidden Pair, X-Wing) grading puzzles by ACTUAL human deduction
  steps (NOT naive clue count!) and rejecting guessing-required boards on standard tiers.
- Built-in `--self-test` proving clean 6x6 & 9x9 generation + rejecting unsolvable (0) and
  dual-solution (2) poison boards for BOTH 6x6 and 9x9!
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any

import numba
import numpy as np


# ---------------------------------------------------------------------------
# Numba-Compiled Exact Bitmask Uniqueness Solver (Supports 6x6 & 9x9!)
# ---------------------------------------------------------------------------

@numba.njit
def _popcount(mask: int) -> int:
    c = 0
    while mask:
        mask &= mask - 1
        c += 1
    return c


@numba.njit
def _count_solutions_njit(
    grid_flat: np.ndarray,
    n: int,
    box_r: int,
    box_c: int,
    limit: int,
) -> tuple[int, np.ndarray]:
    """
    Exact bitmask MRV backtracking solver supporting any (n, box_r, box_c)
    where n == box_r * box_c (e.g., 6x6 with 2x3 boxes, 9x9 with 3x3 boxes).
    Returns (solution_count_up_to_limit, first_solution_flat).
    """
    total_cells = n * n
    full_mask = (1 << n) - 1

    board = grid_flat.copy()
    first_sol = np.zeros(total_cells, dtype=np.int32)
    row_used = np.zeros(n, dtype=np.int32)
    col_used = np.zeros(n, dtype=np.int32)
    box_used = np.zeros(n, dtype=np.int32)

    boxes_per_row = n // box_c

    # Validate initial givens for conflicts
    for idx in range(total_cells):
        val = board[idx]
        if val < 0 or val > n:
            return 0, first_sol
        if val > 0:
            r = idx // n
            c = idx % n
            b = (r // box_r) * boxes_per_row + (c // box_c)
            bit = 1 << (val - 1)
            if (row_used[r] & bit) or (col_used[c] & bit) or (box_used[b] & bit):
                return 0, first_sol
            row_used[r] |= bit
            col_used[c] |= bit
            box_used[b] |= bit

    # Iterative explicit stack for fast, recursion-limit-free Numba execution
    stack_cell = np.zeros(total_cells + 1, dtype=np.int32)
    stack_cands = np.zeros(total_cells + 1, dtype=np.int32)
    stack_placed = np.zeros(total_cells + 1, dtype=np.int32)

    solutions = 0
    depth = 0
    need_select = True

    while depth >= 0:
        if need_select:
            # Find MRV empty cell (fewest valid candidates)
            best_idx = -1
            best_cnt = n + 1
            best_mask = 0
            contradiction = False

            for idx in range(total_cells):
                if board[idx] == 0:
                    r = idx // n
                    c = idx % n
                    b = (r // box_r) * boxes_per_row + (c // box_c)
                    avail = full_mask & ~(row_used[r] | col_used[c] | box_used[b])
                    if avail == 0:
                        contradiction = True
                        break
                    cnt = _popcount(avail)
                    if cnt < best_cnt:
                        best_cnt = cnt
                        best_idx = idx
                        best_mask = avail
                        if cnt == 1:
                            break

            if contradiction:
                depth -= 1
                need_select = False
                continue

            if best_idx == -1:
                # Board completely solved!
                solutions += 1
                if solutions == 1:
                    for k in range(total_cells):
                        first_sol[k] = board[k]
                if solutions >= limit:
                    return solutions, first_sol
                depth -= 1
                need_select = False
                continue

            stack_cell[depth] = best_idx
            stack_cands[depth] = best_mask
            stack_placed[depth] = 0

        # Undo previously tried candidate at this depth if any
        prev_bit = stack_placed[depth]
        idx = stack_cell[depth]
        r = idx // n
        c = idx % n
        b = (r // box_r) * boxes_per_row + (c // box_c)
        if prev_bit != 0:
            row_used[r] ^= prev_bit
            col_used[c] ^= prev_bit
            box_used[b] ^= prev_bit
            board[idx] = 0
            stack_placed[depth] = 0

        avail = stack_cands[depth]
        if avail == 0:
            depth -= 1
            need_select = False
            continue

        # Pop lowest set bit
        bit = avail & -avail
        stack_cands[depth] = avail ^ bit
        stack_placed[depth] = bit

        # Find digit (1..n) from bit
        digit = 1
        tmp = bit
        while tmp > 1:
            tmp >>= 1
            digit += 1

        board[idx] = digit
        row_used[r] |= bit
        col_used[c] |= bit
        box_used[b] |= bit

        depth += 1
        need_select = True

    return solutions, first_sol


def _box_dims(n: int) -> tuple[int, int]:
    if n == 6:
        return (2, 3)
    if n == 9:
        return (3, 3)
    raise ValueError(f"Unsupported Sudoku dimension n={n} (supported: 6, 9)")


def count_sudoku_solutions(grid: list[list[int]], limit: int = 2) -> tuple[int, list[list[int]] | None]:
    n = len(grid)
    box_r, box_c = _box_dims(n)
    flat = np.array([cell for row in grid for cell in row], dtype=np.int32)
    sol_count, first_flat = _count_solutions_njit(flat, n, box_r, box_c, limit)
    if sol_count == 0:
        return 0, None
    sol_2d = [[int(first_flat[r * n + c]) for c in range(n)] for r in range(n)]
    return int(sol_count), sol_2d


# ---------------------------------------------------------------------------
# Human Logic Deduction Grader (Zero Guessing Required on Standard Tiers!)
# ---------------------------------------------------------------------------

def grade_sudoku_human_logic(grid: list[list[int]]) -> dict[str, Any]:
    """
    Solve step-by-step using human deduction rules (never backtracking):
      Tier 1 (easy):   naked_single, hidden_single
      Tier 2 (medium): pointing_locked, box_line_claiming, naked_pair
      Tier 3 (spicy):  hidden_pair, x_wing
    Returns technique trace, humanSolvableNoGuess flag, difficulty tier, and sample hint steps.
    """
    n = len(grid)
    box_r, box_c = _box_dims(n)
    boxes_per_row = n // box_c

    board = [row[:] for row in grid]
    cands: list[list[set[int]]] = [[set() for _ in range(n)] for _ in range(n)]

    # Build unit lists: rows, cols, boxes
    row_units = [[(r, c) for c in range(n)] for r in range(n)]
    col_units = [[(r, c) for r in range(n)] for c in range(n)]
    box_units: list[list[tuple[int, int]]] = []
    for br in range(0, n, box_r):
        for bc in range(0, n, box_c):
            box_units.append([(br + dr, bc + dc) for dr in range(box_r) for dc in range(box_c)])
    all_units = row_units + col_units + box_units

    def peers_of(r: int, c: int) -> set[tuple[int, int]]:
        b = (r // box_r) * boxes_per_row + (c // box_c)
        p = set(row_units[r]) | set(col_units[c]) | set(box_units[b])
        p.discard((r, c))
        return p

    # Initialize candidate sets
    for r in range(n):
        for c in range(n):
            if board[r][c] == 0:
                used = {board[pr][pc] for pr, pc in peers_of(r, c) if board[pr][pc] > 0}
                cands[r][c] = set(range(1, n + 1)) - used

    def place(r: int, c: int, val: int) -> None:
        board[r][c] = val
        cands[r][c].clear()
        for pr, pc in peers_of(r, c):
            cands[pr][pc].discard(val)

    techniques_used: dict[str, int] = {}

    def record(tech: str) -> None:
        techniques_used[tech] = techniques_used.get(tech, 0) + 1

    while True:
        # 1. Naked Single
        progressed = False
        for r in range(n):
            for c in range(n):
                if board[r][c] == 0 and len(cands[r][c]) == 1:
                    place(r, c, next(iter(cands[r][c])))
                    record("naked_single")
                    progressed = True
        if progressed:
            continue

        # 2. Hidden Single across rows, cols, boxes
        for unit in all_units:
            for d in range(1, n + 1):
                spots = [(r, c) for r, c in unit if board[r][c] == 0 and d in cands[r][c]]
                if len(spots) == 1:
                    place(spots[0][0], spots[0][1], d)
                    record("hidden_single")
                    progressed = True
                    break
            if progressed:
                break
        if progressed:
            continue

        # 3. Pointing Pair / Triple (Box -> Row or Col elimination)
        for b_unit in box_units:
            b_set = set(b_unit)
            for d in range(1, n + 1):
                spots = [(r, c) for r, c in b_unit if d in cands[r][c]]
                if len(spots) < 2:
                    continue
                rows_hit = {r for r, _ in spots}
                cols_hit = {c for _, c in spots}
                if len(rows_hit) == 1:
                    rr = next(iter(rows_hit))
                    eliminated = False
                    for r2, c2 in row_units[rr]:
                        if (r2, c2) not in b_set and d in cands[r2][c2]:
                            cands[r2][c2].discard(d)
                            eliminated = True
                    if eliminated:
                        record("pointing_locked")
                        progressed = True
                        break
                if len(cols_hit) == 1:
                    cc = next(iter(cols_hit))
                    eliminated = False
                    for r2, c2 in col_units[cc]:
                        if (r2, c2) not in b_set and d in cands[r2][c2]:
                            cands[r2][c2].discard(d)
                            eliminated = True
                    if eliminated:
                        record("pointing_locked")
                        progressed = True
                        break
            if progressed:
                break
        if progressed:
            continue

        # 4. Box-Line Claiming (Row/Col -> Box elimination)
        for line_unit in row_units + col_units:
            l_set = set(line_unit)
            for d in range(1, n + 1):
                spots = [(r, c) for r, c in line_unit if d in cands[r][c]]
                if len(spots) < 2:
                    continue
                boxes_hit = {(r // box_r) * boxes_per_row + (c // box_c) for r, c in spots}
                if len(boxes_hit) == 1:
                    bi = next(iter(boxes_hit))
                    eliminated = False
                    for r2, c2 in box_units[bi]:
                        if (r2, c2) not in l_set and d in cands[r2][c2]:
                            cands[r2][c2].discard(d)
                            eliminated = True
                    if eliminated:
                        record("box_line_claiming")
                        progressed = True
                        break
            if progressed:
                break
        if progressed:
            continue

        # 5. Naked Pair
        for unit in all_units:
            pair_cells: dict[frozenset[int], list[tuple[int, int]]] = {}
            for r, c in unit:
                if len(cands[r][c]) == 2:
                    key = frozenset(cands[r][c])
                    pair_cells.setdefault(key, []).append((r, c))
            for pair_vals, locs in pair_cells.items():
                if len(locs) == 2:
                    loc_set = set(locs)
                    eliminated = False
                    for r2, c2 in unit:
                        if (r2, c2) not in loc_set and (cands[r2][c2] & pair_vals):
                            cands[r2][c2] -= pair_vals
                            eliminated = True
                    if eliminated:
                        record("naked_pair")
                        progressed = True
                        break
            if progressed:
                break
        if progressed:
            continue

        # 6. Hidden Pair
        for unit in all_units:
            digit_spots = {
                d: frozenset((r, c) for r, c in unit if d in cands[r][c])
                for d in range(1, n + 1)
            }
            by_two = [d for d, sp in digit_spots.items() if len(sp) == 2]
            for i in range(len(by_two)):
                for j in range(i + 1, len(by_two)):
                    d1, d2 = by_two[i], by_two[j]
                    if digit_spots[d1] == digit_spots[d2]:
                        keep = {d1, d2}
                        eliminated = False
                        for r2, c2 in digit_spots[d1]:
                            if len(cands[r2][c2]) > 2:
                                cands[r2][c2] &= keep
                                eliminated = True
                        if eliminated:
                            record("hidden_pair")
                            progressed = True
                            break
                if progressed:
                    break
            if progressed:
                break
        if progressed:
            continue

        # 7. X-Wing (Rows & Cols)
        for d in range(1, n + 1):
            row_two = {}
            for r in range(n):
                cols_d = tuple(c for c in range(n) if d in cands[r][c])
                if len(cols_d) == 2:
                    row_two.setdefault(cols_d, []).append(r)
            for (c1, c2), rlist in row_two.items():
                if len(rlist) == 2:
                    r_set = set(rlist)
                    eliminated = False
                    for r_other in range(n):
                        if r_other not in r_set:
                            for cc in (c1, c2):
                                if d in cands[r_other][cc]:
                                    cands[r_other][cc].discard(d)
                                    eliminated = True
                    if eliminated:
                        record("x_wing")
                        progressed = True
                        break
            if progressed:
                break
        if progressed:
            continue

        break

    solved = all(board[r][c] > 0 for r in range(n) for c in range(n))
    used_set = set(techniques_used.keys())
    if not solved:
        tier = "requires_guessing"
    elif used_set & {"hidden_pair", "x_wing"}:
        tier = "spicy"
    elif used_set & {"pointing_locked", "box_line_claiming", "naked_pair"}:
        tier = "medium"
    else:
        tier = "easy"

    return {
        "humanSolvableNoGuess": solved,
        "difficultyTier": tier,
        "techniquesUsed": techniques_used,
        "givens": sum(1 for row in grid for v in row if v > 0),
    }


# ---------------------------------------------------------------------------
# Deterministic Symmetric Generator (6x6 & 9x9)
# ---------------------------------------------------------------------------

def generate_sudoku(
    n: int,
    *,
    seed: int = 42,
    symmetric: bool = True,
    target_tier: str | None = None,
) -> dict[str, Any]:
    """Generate a uniquely solvable, 100% human-deducible 6x6 or 9x9 Sudoku."""
    box_r, box_c = _box_dims(n)
    rng = random.Random(seed)

    # 1. Construct a valid shuffled complete solution board via Latin band shift + symbol/band/stack perms
    base = [
        [(box_c * (r % box_r) + r // box_r + c) % n + 1 for c in range(n)]
        for r in range(n)
    ]
    # Permute digits, rows within bands, bands, cols within stacks, stacks
    digits = list(range(1, n + 1))
    rng.shuffle(digits)
    row_order = []
    bands = list(range(n // box_r))
    rng.shuffle(bands)
    for b in bands:
        rs = list(range(b * box_r, (b + 1) * box_r))
        rng.shuffle(rs)
        row_order.extend(rs)

    col_order = []
    stacks = list(range(n // box_c))
    rng.shuffle(stacks)
    for s in stacks:
        cs = list(range(s * box_c, (s + 1) * box_c))
        rng.shuffle(cs)
        col_order.extend(cs)

    solution = [[digits[base[r][c] - 1] for c in col_order] for r in row_order]

    # 2. Carve clues symmetrically while strictly maintaining solutionCount == 1 & humanSolvableNoGuess == True
    puzzle = [row[:] for row in solution]
    coords = [(r, c) for r in range(n) for c in range(n)]
    rng.shuffle(coords)
    visited: set[tuple[int, int]] = set()

    for r, c in coords:
        if (r, c) in visited:
            continue
        pair = [(r, c)]
        if symmetric:
            sr, sc = n - 1 - r, n - 1 - c
            if (sr, sc) != (r, c):
                pair.append((sr, sc))
        for pr, pc in pair:
            visited.add((pr, pc))

        saved = [(pr, pc, puzzle[pr][pc]) for pr, pc in pair]
        for pr, pc, _ in saved:
            puzzle[pr][pc] = 0

        sol_count, _ = count_sudoku_solutions(puzzle, limit=2)
        if sol_count != 1:
            for pr, pc, val in saved:
                puzzle[pr][pc] = val
            continue

        grade = grade_sudoku_human_logic(puzzle)
        if not grade["humanSolvableNoGuess"]:
            for pr, pc, val in saved:
                puzzle[pr][pc] = val
            continue

        if target_tier == "easy" and grade["difficultyTier"] != "easy":
            for pr, pc, val in saved:
                puzzle[pr][pc] = val

    final_count, solved = count_sudoku_solutions(puzzle, limit=2)
    final_grade = grade_sudoku_human_logic(puzzle)
    assert final_count == 1 and solved == solution
    return {
        "size": n,
        "boxRows": box_r,
        "boxCols": box_c,
        "givensGrid": puzzle,
        "solutionGrid": solution,
        "solutionCount": final_count,
        "grading": final_grade,
    }


def run_self_test() -> None:
    """
    Mandatory Mutation Self-Test across BOTH 6x6 and 9x9:
    - Generates & certifies clean 6x6 (2x3) and 9x9 (3x3) Sudoku (`solutionCount == 1`, human solvable).
    - REJECTS poison unsolvable 6x6 & 9x9 (`solutionCount == 0`).
    - REJECTS poison dual-solution 6x6 & 9x9 (`solutionCount == 2`).
    """
    for n in (6, 9):
        clean = generate_sudoku(n, seed=100 + n, symmetric=True)
        assert clean["solutionCount"] == 1 and clean["grading"]["humanSolvableNoGuess"], (
            f"Clean {n}x{n} Sudoku failed: {clean['grading']}"
        )

        # Poison 1: Unsolvable (duplicate digit in row 0)
        poison_unsolv = [row[:] for row in clean["givensGrid"]]
        # Put same value in (0, 0) and (0, 1)
        val = clean["solutionGrid"][0][0]
        poison_unsolv[0][0] = val
        poison_unsolv[0][1] = val
        c_unsolv, _ = count_sudoku_solutions(poison_unsolv, limit=2)
        assert c_unsolv == 0, f"Poison unsolvable {n}x{n} was NOT rejected (got {c_unsolv})!"

        # Poison 2: Dual-solution (blank out an unavoidable deadly-pattern rectangle of 4 cells!)
        # Construct guaranteed >=2-solution grid by keeping only rows 0..(n-3) filled? Even better:
        # Take clean solution, find two digits (a, b) forming an exact 2x2 interchangeable rectangle
        # in the same two boxes, or clear 2 symmetric pairs until solutionCount == 2!
        poison_dual = [row[:] for row in clean["givensGrid"]]
        for r in range(n):
            for c in range(n):
                if poison_dual[r][c] != 0:
                    poison_dual[r][c] = 0
                    cnt, _ = count_sudoku_solutions(poison_dual, limit=2)
                    if cnt >= 2:
                        break
            else:
                continue
            break
        c_dual, _ = count_sudoku_solutions(poison_dual, limit=2)
        assert c_dual == 2, f"Poison dual-solution {n}x{n} was NOT caught (got {c_dual})!"

        print(
            f"[PASS] solve_sudoku.py ({n}x{n}) mutation self-test:\n"
            f"  - Clean {n}x{n}: solutionCount=1, givens={clean['grading']['givens']}, "
            f"tier={clean['grading']['difficultyTier']}, humanNoGuess={clean['grading']['humanSolvableNoGuess']}, "
            f"techniques={clean['grading']['techniquesUsed']}\n"
            f"  - Poison Unsolvable {n}x{n} REJECTED: solutionCount={c_unsolv}\n"
            f"  - Poison Multi-Solution {n}x{n} REJECTED: solutionCount={c_dual} (capped at limit=2)"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic 6x6 & 9x9 Sudoku solver & grader")
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--generate", type=int, choices=[6, 9], help="Generate a verified 6x6 or 9x9 puzzle JSON")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
    if args.generate:
        res = generate_sudoku(args.generate, seed=args.seed)
        print(json.dumps(res, indent=2))
    if not args.self_test and not args.generate:
        run_self_test()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
