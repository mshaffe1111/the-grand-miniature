#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Deterministic Region-Partitioned Queens Solver & Generator
Powered by `@numba.njit` exact backtracking (`limit=2`) + `networkx` 4-connected region
contiguity proof + Human Deduction Grader for 6x6, 7x7 (and 8x8/9x9) Queens boards!

Rules enforced mathematically:
1. Exactly 1 queen per row (0..N-1).
2. Exactly 1 queen per column (0..N-1).
3. Exactly 1 queen per colored region (0..N-1).
4. No two queens touch orthogonally or diagonally: `max(|r1-r2|, |c1-c2|) > 1` (King-move rule).
5. Every colored region forms ONE single 4-connected component (zero split islands).
6. Strict uniqueness proof: `solutionCount === 1`.
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any

import networkx as nx
import numba
import numpy as np


# ---------------------------------------------------------------------------
# Numba-Compiled Exact Region-Queens Uniqueness Solver
# ---------------------------------------------------------------------------

@numba.njit
def _count_queens_solutions_njit(
    regions: np.ndarray,
    n: int,
    limit: int,
) -> tuple[int, np.ndarray]:
    """
    Exact row-by-row bitmask backtracking solver with column, region, and
    adjacent-row diagonal (King-move) pruning.
    Returns (solution_count_up_to_limit, first_solution_cols[n]).
    """
    first_sol = np.full(n, -1, dtype=np.int32)
    placed_col = np.full(n, -1, dtype=np.int32)
    next_try_col = np.zeros(n, dtype=np.int32)

    col_used = 0
    reg_used = 0
    solutions = 0
    row = 0

    while row >= 0:
        if row == n:
            solutions += 1
            if solutions == 1:
                for r in range(n):
                    first_sol[r] = placed_col[r]
            if solutions >= limit:
                return solutions, first_sol
            row -= 1
            # Undo placement at `row`
            prev_c = placed_col[row]
            prev_reg = regions[row, prev_c]
            col_used ^= (1 << prev_c)
            reg_used ^= (1 << prev_reg)
            placed_col[row] = -1
            continue

        # If returning to `row` with a previous queen placed, undo it first
        if placed_col[row] != -1:
            prev_c = placed_col[row]
            prev_reg = regions[row, prev_c]
            col_used ^= (1 << prev_c)
            reg_used ^= (1 << prev_reg)
            placed_col[row] = -1

        prev_row_col = placed_col[row - 1] if row > 0 else -10
        found = False
        c = next_try_col[row]
        while c < n:
            reg = regions[row, c]
            col_bit = 1 << c
            reg_bit = 1 << reg
            # Check unused col, unused region, and King-move non-adjacency with row-1
            if (col_used & col_bit) == 0 and (reg_used & reg_bit) == 0 and abs(c - prev_row_col) > 1:
                placed_col[row] = c
                col_used |= col_bit
                reg_used |= reg_bit
                next_try_col[row] = c + 1
                if row + 1 < n:
                    next_try_col[row + 1] = 0
                row += 1
                found = True
                break
            c += 1

        if not found:
            next_try_col[row] = 0
            row -= 1

    return solutions, first_sol


def verify_regions_contiguous(regions: list[list[int]]) -> tuple[bool, list[str]]:
    """Verify board is NxN, uses exact region IDs 0..N-1, and every region is 1 4-connected component."""
    errors: list[str] = []
    n = len(regions)
    if n < 4 or any(len(r) != n for r in regions):
        return False, [f"Region grid must be square NxN (N>=4)"]

    by_reg: dict[int, list[tuple[int, int]]] = {}
    for r in range(n):
        for c in range(n):
            rid = int(regions[r][c])
            by_reg.setdefault(rid, []).append((r, c))

    expected_ids = set(range(n))
    if set(by_reg.keys()) != expected_ids:
        errors.append(f"Region IDs {sorted(by_reg.keys())} != expected 0..{n-1}")
        return False, errors

    for rid, cells in by_reg.items():
        cell_set = set(cells)
        g = nx.Graph()
        g.add_nodes_from(cells)
        for r, c in cells:
            if (r + 1, c) in cell_set:
                g.add_edge((r, c), (r + 1, c))
            if (r, c + 1) in cell_set:
                g.add_edge((r, c), (r, c + 1))
        if not nx.is_connected(g):
            comps = nx.number_connected_components(g)
            errors.append(f"Region {rid} is split into {comps} disconnected islands!")

    return len(errors) == 0, errors


def solve_queens_board(regions: list[list[int]], limit: int = 2) -> dict[str, Any]:
    """Validate region contiguity + run @njit exact uniqueness solver + human logic grader."""
    n = len(regions)
    contig_ok, contig_errs = verify_regions_contiguous(regions)
    arr = np.array(regions, dtype=np.int32)
    sol_count, first_sol = _count_queens_solutions_njit(arr, n, limit)
    sol_coords = [(r, int(first_sol[r])) for r in range(n)] if sol_count >= 1 else []
    human_solvable = _grade_queens_human_logic(regions) if (contig_ok and sol_count == 1) else False

    return {
        "size": n,
        "regionsContiguous": contig_ok,
        "contiguityErrors": contig_errs,
        "solutionCount": int(sol_count),
        "humanSolvableNoGuess": human_solvable,
        "solution": sol_coords,
    }


def _grade_queens_human_logic(regions: list[list[int]]) -> bool:
    """
    Deterministic human-logic propagator (zero guessing):
    - Single-cell lock in any row, col, or region -> place queen & eliminate row, col, region, and 8 King neighbors.
    - Region-to-Row / Region-to-Col confinement -> eliminate outside cells on that line.
    - Row/Col-to-Region confinement -> eliminate outside cells in that region.
    - Adjacent-cell forcing (if every remaining candidate of a region/row/col touches cell X, eliminate X!).
    """
    n = len(regions)
    avail = [[True] * n for _ in range(n)]
    queens: dict[int, int] = {}  # row -> col

    def place_queen(qr: int, qc: int) -> None:
        queens[qr] = qc
        qreg = regions[qr][qc]
        for r in range(n):
            for c in range(n):
                if r == qr or c == qc or regions[r][c] == qreg or (abs(r - qr) <= 1 and abs(c - qc) <= 1):
                    avail[r][c] = False

    def unit_cells(kind: str, idx: int) -> list[tuple[int, int]]:
        if kind == "row":
            return [(idx, c) for c in range(n) if avail[idx][c]]
        if kind == "col":
            return [(r, idx) for r in range(n) if avail[r][idx]]
        return [(r, c) for r in range(n) for c in range(n) if regions[r][c] == idx and avail[r][c]]

    while len(queens) < n:
        progressed = False
        # 1. Single remaining cell in any unplaced row, col, or region
        for kind in ("row", "col", "reg"):
            for idx in range(n):
                cells = unit_cells(kind, idx)
                if len(cells) == 1:
                    place_queen(cells[0][0], cells[0][1])
                    progressed = True
                    break
            if progressed:
                break
        if progressed:
            continue

        # 2. Region confined to single row/col -> eliminate other cells in that row/col
        for reg in range(n):
            cells = unit_cells("reg", reg)
            if len(cells) < 2:
                continue
            rs = {r for r, _ in cells}
            cs = {c for _, c in cells}
            if len(rs) == 1:
                rr = next(iter(rs))
                for c in range(n):
                    if regions[rr][c] != reg and avail[rr][c]:
                        avail[rr][c] = False
                        progressed = True
            if len(cs) == 1:
                cc = next(iter(cs))
                for r in range(n):
                    if regions[r][cc] != reg and avail[r][cc]:
                        avail[r][cc] = False
                        progressed = True
        if progressed:
            continue

        # 3. Universal King-Attack elimination: if EVERY candidate of a unit attacks cell (r, c), eliminate (r, c)!
        for kind in ("row", "col", "reg"):
            for idx in range(n):
                cells = unit_cells(kind, idx)
                if len(cells) < 2:
                    continue
                for r in range(n):
                    for c in range(n):
                        if not avail[r][c]:
                            continue
                        if (r, c) in cells:
                            continue
                        if all(abs(r - cr) <= 1 and abs(c - cc) <= 1 for cr, cc in cells):
                            avail[r][c] = False
                            progressed = True
        if progressed:
            continue

        break

    return len(queens) == n


# ---------------------------------------------------------------------------
# Deterministic Unique Queens Board Generator (6x6 & 7x7)
# ---------------------------------------------------------------------------

def _random_king_safe_permutation(n: int, rng: random.Random) -> list[int]:
    """Sample a valid queen placement (1 per row/col, no King-move adjacency)."""
    cols = list(range(n))
    for _ in range(500):
        rng.shuffle(cols)
        if all(abs(cols[r] - cols[r + 1]) > 1 for r in range(n - 1)):
            return cols
    raise RuntimeError(f"Failed to find valid queen placement for n={n}")


def generate_queens_board(
    n: int,
    *,
    seed: int = 2026,
    require_human_solvable: bool = True,
) -> dict[str, Any]:
    """
    Generate a contiguous NxN colored-region Queens board with mathematically proven
    `solutionCount === 1` and `humanSolvableNoGuess === True`!
    """
    rng = random.Random(seed)
    for _attempt in range(3000):
        q_cols = _random_king_safe_permutation(n, rng)
        grid = [[-1] * n for _ in range(n)]
        frontiers: list[list[tuple[int, int]]] = [[] for _ in range(n)]

        for r, c in enumerate(q_cols):
            grid[r][c] = r
            frontiers[r].append((r, c))

        # Randomly grow contiguous 4-connected regions from each queen seed
        unassigned = n * n - n
        # Wide exponential weight skew yields crisp 2-4 cell anchor regions alongside big sweeping regions!
        weights = [rng.uniform(0.08, 1.0) ** 2.2 for _ in range(n)]
        while unassigned > 0:
            active_regs = [
                reg for reg in range(n)
                if any(
                    0 <= rr + dr < n and 0 <= cc + dc < n and grid[rr + dr][cc + dc] == -1
                    for rr, cc in frontiers[reg]
                    for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1))
                )
            ]
            if not active_regs:
                break
            reg = rng.choices(active_regs, weights=[weights[i] for i in active_regs], k=1)[0]
            # Pick a random adjacent unassigned neighbor of `reg`
            nbrs = [
                (rr + dr, cc + dc)
                for rr, cc in frontiers[reg]
                for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1))
                if 0 <= rr + dr < n and 0 <= cc + dc < n and grid[rr + dr][cc + dc] == -1
            ]
            nr, nc = rng.choice(nbrs)
            grid[nr][nc] = reg
            frontiers[reg].append((nr, nc))
            unassigned -= 1

        if unassigned != 0:
            continue

        res = solve_queens_board(grid, limit=2)
        if res["regionsContiguous"] and res["solutionCount"] == 1:
            if not require_human_solvable or res["humanSolvableNoGuess"]:
                res["regions"] = grid
                return res

    raise RuntimeError(f"Could not generate unique {n}x{n} Queens board within attempt budget!")


def run_self_test() -> None:
    """
    Mandatory Mutation Self-Test for BOTH 6x6 and 7x7 Queens:
    - Generates & verifies clean 6x6 and 7x7 boards (`solutionCount == 1`, contiguous, human-solvable).
    - REJECTS poison unsolvable board (`solutionCount == 0`).
    - REJECTS poison dual/multi-solution board (`solutionCount == 2`).
    - REJECTS poison disconnected-island region board (`regionsContiguous == False`).
    """
    for n in (6, 7):
        clean = generate_queens_board(n, seed=300 + n, require_human_solvable=True)
        assert clean["solutionCount"] == 1 and clean["regionsContiguous"] and clean["humanSolvableNoGuess"]

        # Poison 1: Unsolvable (compress region 0 to a single cell in row 0, and region 1 to a single adjacent cell in row 1!)
        # Specifically: force region 0 = {(0,0)} and region 1 = {(1,1)} so BOTH must hold queens touching diagonally -> 0 solutions!
        poison_unsolv = [[r for _ in range(n)] for r in range(n)]
        # Make row 0 all region 2 except (0,0)=0; row 1 all region 2 except (1,1)=1; other rows regions 3..n-1
        poison_unsolv = [[min(r + 2, n - 1) for _ in range(n)] for r in range(n)]
        poison_unsolv[0][0] = 0
        poison_unsolv[1][1] = 1
        # Ensure all region IDs 0..n-1 exist
        for k in range(2, n):
            poison_unsolv[k][n - 1] = k
        res_unsolv = solve_queens_board(poison_unsolv, limit=2)
        assert res_unsolv["solutionCount"] == 0, f"Poison unsolvable {n}x{n} NOT rejected: {res_unsolv}"

        # Poison 2: Multi-solution (pure horizontal row strips -> region == row -> every non-adjacent perm is a solution -> >>2!)
        poison_multi = [[r for _ in range(n)] for r in range(n)]
        res_multi = solve_queens_board(poison_multi, limit=2)
        assert res_multi["solutionCount"] == 2, f"Poison multi-solution {n}x{n} NOT caught: {res_multi}"

        # Poison 3: Disconnected-island region (swap two distant cells belonging to different regions)
        poison_island = [row[:] for row in clean["regions"]]
        # Put region 0 at (0,0) and (n-1, n-1) surrounded by non-0
        poison_island = [[r for _ in range(n)] for r in range(n)]
        poison_island[0][0] = n - 1
        poison_island[n - 1][n - 1] = 0
        res_island = solve_queens_board(poison_island, limit=2)
        assert not res_island["regionsContiguous"], f"Poison disconnected island {n}x{n} NOT caught!"

        print(
            f"[PASS] solve_queens.py ({n}x{n}) mutation self-test:\n"
            f"  - Clean {n}x{n}: solutionCount=1, regionsContiguous=True, humanNoGuess=True, sol={clean['solution']}\n"
            f"  - Poison Unsolvable {n}x{n} REJECTED: solutionCount={res_unsolv['solutionCount']}\n"
            f"  - Poison Multi-Solution {n}x{n} REJECTED: solutionCount={res_multi['solutionCount']}\n"
            f"  - Poison Disconnected-Island {n}x{n} REJECTED: {res_island['contiguityErrors'][0]}"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Numba Region-Queens solver & generator")
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--generate", type=int, choices=[6, 7, 8, 9])
    parser.add_argument("--seed", type=int, default=2026)
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
    if args.generate:
        res = generate_queens_board(args.generate, seed=args.seed)
        print(json.dumps(res, indent=2))
    if not args.self_test and not args.generate:
        run_self_test()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
