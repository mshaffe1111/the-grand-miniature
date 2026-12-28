#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Game #29: Brass Kakuro / Cross-Sums)
Deterministic Cross-Sum, Distinct-Digit & Uniqueness Solver.

Verifies:
  1. Every Across & Down clue starts a contiguous open run (length 1..9) whose digits are
     strictly in 1..9, strictly distinct (zero duplicate digits per run), and sum to target.
  2. Every open cell belongs to its enclosing runs with exact declared solution match.
  3. Exact uniqueness (`solutionCount === 1`) via bitmask run-combination propagation + MRV backtracking.
  4. Built-in `--self-test` positive & 3-way poison mutation proof.
"""

from __future__ import annotations

import argparse
import itertools
import json
from functools import lru_cache
from pathlib import Path
from typing import Any


@lru_cache(maxsize=None)
def _valid_masks_for_sum(length: int, target: int) -> tuple[int, ...]:
    """Return all 9-bit digit masks (bit d-1 for digit d in 1..9) of size `length` summing to `target`."""
    out: list[int] = []
    for comb in itertools.combinations(range(1, 10), length):
        if sum(comb) == target:
            mask = 0
            for d in comb:
                mask |= 1 << (d - 1)
            out.append(mask)
    return tuple(out)


def _extract_kakuro_runs(board: dict[str, Any]):
    rows = int(board["rows"])
    cols = int(board["cols"])
    cells = board["cells"]
    if len(cells) != rows or any(len(r) != cols for r in cells):
        raise ValueError(f"Kakuro cells shape does not match {rows}x{cols}")

    open_cells: list[tuple[int, int]] = []
    rc_to_idx: dict[tuple[int, int], int] = {}
    declared_sol: list[int | None] = []
    for r in range(rows):
        for c in range(cols):
            spec = cells[r][c]
            if spec.get("type") == "open":
                rc_to_idx[(r, c)] = len(open_cells)
                open_cells.append((r, c))
                sol = spec.get("solution")
                declared_sol.append(int(sol) if sol is not None else None)

    # Extract every Across & Down clue run: (direction, clue_r, clue_c, target, [open_idx...])
    runs: list[tuple[str, int, int, int, list[int]]] = []
    errors: list[str] = []

    for r in range(rows):
        for c in range(cols):
            spec = cells[r][c]
            if spec.get("type") != "clue":
                continue
            if spec.get("across") is not None:
                target = int(spec["across"])
                seq: list[int] = []
                cc = c + 1
                while cc < cols and cells[r][cc].get("type") == "open":
                    seq.append(rc_to_idx[(r, cc)])
                    cc += 1
                if not seq or len(seq) > 9:
                    errors.append(f"Across clue at ({r},{c}) has invalid run length {len(seq)}")
                else:
                    runs.append(("across", r, c, target, seq))
            if spec.get("down") is not None:
                target = int(spec["down"])
                seq = []
                rr = r + 1
                while rr < rows and cells[rr][c].get("type") == "open":
                    seq.append(rc_to_idx[(rr, c)])
                    rr += 1
                if not seq or len(seq) > 9:
                    errors.append(f"Down clue at ({r},{c}) has invalid run length {len(seq)}")
                else:
                    runs.append(("down", r, c, target, seq))

    # Check that every maximal open segment has a clue
    covered_a: set[int] = set()
    covered_d: set[int] = set()
    for d, _r, _c, _t, seq in runs:
        if d == "across":
            covered_a.update(seq)
        else:
            covered_d.update(seq)
    for idx, (r, c) in enumerate(open_cells):
        if idx not in covered_a and ((c > 0 and cells[r][c - 1].get("type") == "open") or (c + 1 < cols and cells[r][c + 1].get("type") == "open")):
            errors.append(f"Open cell ({r},{c}) belongs to an unclued horizontal run")
        if idx not in covered_d and ((r > 0 and cells[r - 1][c].get("type") == "open") or (r + 1 < rows and cells[r + 1][c].get("type") == "open")):
            errors.append(f"Open cell ({r},{c}) belongs to an unclued vertical run")

    return open_cells, declared_sol, runs, errors


def solve_kakuro(
    board: dict[str, Any],
    *,
    max_solutions: int = 2,
) -> tuple[list[list[int]], dict[str, Any]]:
    """Exact bitmask-pruned MRV Kakuro uniqueness solver."""
    open_cells, _declared, runs, topo_errs = _extract_kakuro_runs(board)
    if topo_errs:
        return [], {"errors": topo_errs, "solutionCount": 0}

    n_open = len(open_cells)
    n_runs = len(runs)
    cell_runs: list[list[int]] = [[] for _ in range(n_open)]
    run_masks: list[tuple[int, ...]] = []
    for ridx, (_d, _r, _c, target, seq) in enumerate(runs):
        masks = _valid_masks_for_sum(len(seq), target)
        if not masks:
            return [], {"solutionCount": 0, "openCells": n_open, "runs": n_runs, "backtrackNodes": 0}
        run_masks.append(masks)
        for ci in seq:
            cell_runs[ci].append(ridx)

    # Initial domain for each cell = intersection of unions of valid masks across its runs
    init_dom = [0x1FF] * n_open
    for ridx, (_d, _r, _c, _t, seq) in enumerate(runs):
        u_mask = 0
        for m in run_masks[ridx]:
            u_mask |= m
        for ci in seq:
            init_dom[ci] &= u_mask

    val = [0] * n_open
    run_used = [0] * n_runs
    run_sum = [0] * n_runs
    run_rem = [len(seq) for _d, _r, _c, _t, seq in runs]
    run_target = [t for _d, _r, _c, t, _s in runs]
    solutions: list[list[int]] = []
    nodes = [0]

    def allowed_mask(ci: int) -> int:
        m = init_dom[ci]
        for ridx in cell_runs[ci]:
            used = run_used[ridx]
            rem = run_rem[ridx]
            need = run_target[ridx] - run_sum[ridx]
            # Allowed digits for this cell given already-used digits in this run
            rmask = 0
            for cand in run_masks[ridx]:
                if (cand & used) == used:
                    rmask |= cand & ~used
            m &= rmask
            if m == 0:
                return 0
            if rem == 1:
                if not (1 <= need <= 9) or not (m & (1 << (need - 1))):
                    return 0
                m &= 1 << (need - 1)
        return m

    def dfs(assigned: int) -> None:
        if len(solutions) >= max_solutions:
            return
        if assigned == n_open:
            solutions.append(list(val))
            return

        # MRV: pick unassigned open cell with smallest candidate bitmask
        best_ci = -1
        best_mask = 0
        best_cnt = 10
        for ci in range(n_open):
            if val[ci] != 0:
                continue
            am = allowed_mask(ci)
            if am == 0:
                return
            cnt = am.bit_count()
            if cnt < best_cnt:
                best_cnt = cnt
                best_ci = ci
                best_mask = am
                if cnt == 1:
                    break

        if best_cnt > 1:
            nodes[0] += 1

        mask = best_mask
        while mask and len(solutions) < max_solutions:
            lsb = mask & -mask
            d = lsb.bit_length()
            mask ^= lsb

            val[best_ci] = d
            for ridx in cell_runs[best_ci]:
                run_used[ridx] |= lsb
                run_sum[ridx] += d
                run_rem[ridx] -= 1

            dfs(assigned + 1)

            val[best_ci] = 0
            for ridx in cell_runs[best_ci]:
                run_used[ridx] ^= lsb
                run_sum[ridx] -= d
                run_rem[ridx] += 1

    dfs(0)
    stats = {
        "rows": int(board["rows"]),
        "cols": int(board["cols"]),
        "openCells": n_open,
        "runs": n_runs,
        "solutionCount": len(solutions),
        "backtrackNodes": nodes[0],
    }
    return solutions, stats


def verify_kakuro_board(
    board: dict[str, Any],
    *,
    check_uniqueness: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    bid = board.get("id", "?")
    try:
        open_cells, declared_sol, runs, errors = _extract_kakuro_runs(board)
    except Exception as exc:
        return False, [f"{bid}: malformed board: {exc}"], {}

    if errors:
        return False, [f"{bid}: {e}" for e in errors], {}

    has_decl = all(d is not None for d in declared_sol)
    if has_decl:
        decl_vals = [int(d) for d in declared_sol if d is not None]
        for idx, d in enumerate(decl_vals):
            if not (1 <= d <= 9):
                errors.append(f"{bid}: open cell {open_cells[idx]} solution {d} not in 1..9")
        for direction, r, c, target, seq in runs:
            vals = [decl_vals[ci] for ci in seq]
            if len(set(vals)) != len(vals):
                errors.append(f"{bid}: {direction} run at ({r},{c}) has duplicate digits {vals}")
            if sum(vals) != target:
                errors.append(f"{bid}: {direction} run at ({r},{c}) sums to {sum(vals)} != {target}")

    if not check_uniqueness:
        return len(errors) == 0, errors, {"openCells": len(open_cells), "runs": len(runs)}

    sols, stats = solve_kakuro(board, max_solutions=2)
    if len(sols) != 1:
        errors.append(f"{bid}: non-unique Kakuro board (solutionCount={len(sols)}, MUST be 1)")
    elif has_decl and sols[0] != [int(d) for d in declared_sol if d is not None]:
        errors.append(f"{bid}: declared cell solutions do not match solver's unique solution")

    return len(errors) == 0, errors, stats


def verify_kakuro_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    for b in boards:
        ok, errs, _ = verify_kakuro_board(b, check_uniqueness=True)
        if not ok:
            all_errors.extend(errs)
    return len(all_errors) == 0, all_errors, {"boards": len(boards)}


def run_self_test() -> None:
    """Built-in positive & 3-way poison mutation tests."""
    # Clean 3x3 Kakuro (2x2 open block: top row 1+2=3, bottom row 3+4=7, left col 1+3=4, right col 2+4=6 -> unique? Wait:
    # 1,2 / 3,4 has alt 2,1 / 2,5? Wait col sums 4 & 6:
    # Let's use forced corner sums: 1+2=3 (across), 8+9=17 (across), 1+8=9 (down), 2+9=11 (down) -> 100% UNIQUE!
    # Proof: row1={1,2}, row2={8,9}; col1=9 requires 1+8 (since 2+8=10, 2+9=11, 1+9=10) -> unique!
    clean = {
        "id": "bk-selftest",
        "rows": 3,
        "cols": 3,
        "cells": [
            [{"type": "solid"}, {"type": "clue", "down": 9}, {"type": "clue", "down": 11}],
            [{"type": "clue", "across": 3}, {"type": "open", "solution": 1}, {"type": "open", "solution": 2}],
            [{"type": "clue", "across": 17}, {"type": "open", "solution": 8}, {"type": "open", "solution": 9}],
        ],
    }
    ok, errs, st = verify_kakuro_board(clean)
    assert ok, f"Clean Kakuro failed: {errs}"

    # Poison A: Ambiguous (row1=3, row2=17, col1=10, col2=10 -> both (1,2/9,8) and (2,1/8,9) solve!)
    p_ambig = json.loads(json.dumps(clean))
    p_ambig["cells"][0][1]["down"] = 10
    p_ambig["cells"][0][2]["down"] = 10
    for r in (1, 2):
        for c in (1, 2):
            p_ambig["cells"][r][c].pop("solution", None)
    ok_a, _ea, st_a = verify_kakuro_board(p_ambig)
    assert not ok_a and st_a["solutionCount"] == 2, f"Failed to reject ambiguous Kakuro: {st_a}"

    # Poison B: Contradictory sum (row sums 3+17=20 != col sums 9+12=21 -> 0 solutions)
    p_contra = json.loads(json.dumps(clean))
    p_contra["cells"][0][2]["down"] = 12
    for r in (1, 2):
        for c in (1, 2):
            p_contra["cells"][r][c].pop("solution", None)
    ok_b, _eb, st_b = verify_kakuro_board(p_contra)
    assert not ok_b and st_b["solutionCount"] == 0, f"Failed to reject contradictory Kakuro: {st_b}"

    # Poison C: Duplicate digit in a run (2+2=4 declared)
    p_dup = json.loads(json.dumps(clean))
    p_dup["cells"][1][0]["across"] = 4
    p_dup["cells"][1][1]["solution"] = 2
    p_dup["cells"][1][2]["solution"] = 2
    ok_c, errs_c, _ = verify_kakuro_board(p_dup, check_uniqueness=False)
    assert not ok_c and any("duplicate digits" in e for e in errs_c), f"Failed to reject duplicate digit: {errs_c}"

    print(
        "[PASS] solve_kakuro.py self-test:\n"
        f"  - Clean 3x3 board: solutionCount=1, backtracks={st['backtrackNodes']}\n"
        f"  - Poison A (Ambiguous) REJECTED: solutionCount={st_a['solutionCount']}\n"
        f"  - Poison B (Contradictory) REJECTED: solutionCount={st_b['solutionCount']}\n"
        f"  - Poison C (Duplicate Digit in Run) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Brass Kakuro Solver & Verifier")
    parser.add_argument("file", nargs="?", help="Kakuro pack/board JSON file to verify")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0

    if not args.file:
        parser.error("Provide a Kakuro JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, stats = verify_kakuro_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {stats}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
