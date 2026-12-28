#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Game #33: Clockwork Tectonic / Suguru)
Deterministic Tectonic / Suguru CSP Solver & Pack Certifier

Proves mathematically for every board:
  1. Every chamber 0..M-1 is 4-way orthogonally connected (`regionsContiguous == True`)
     with size K in 1..maxRegionSize.
  2. Every chamber holds each digit 1..K exactly once.
  3. Zero 8-way touching equal digits anywhere on the grid (orthogonal OR diagonal).
  4. Strict uniqueness (`solutionCount === 1`) via bitmask Naked Single + Chamber Hidden
     Single + Locked-Chamber-to-Neighbor propagation and MRV backtracking.
  5. Exact match with declared `solution` when present.
  6. Built-in `--self-test` with 4-way poison mutation tests (Ambiguous, Contradictory,
     Diagonal Twin Digit, Disconnected Chamber).
"""

from __future__ import annotations

import argparse
import json
from collections import deque
from pathlib import Path
from typing import Any


def check_tectonic_regions(
    rows: int,
    cols: int,
    regions: list[list[int]],
    max_region_size: int | None = None,
) -> tuple[bool, list[str], dict[int, list[tuple[int, int]]]]:
    errors: list[str] = []
    if len(regions) != rows or any(len(r) != cols for r in regions):
        return False, [f"regions grid shape does not match {rows}x{cols}"], {}

    chambers: dict[int, list[tuple[int, int]]] = {}
    for r in range(rows):
        for c in range(cols):
            cid = int(regions[r][c])
            chambers.setdefault(cid, []).append((r, c))

    for cid, cells in sorted(chambers.items()):
        if len(cells) < 1 or len(cells) > 9:
            errors.append(f"chamber {cid} has invalid size {len(cells)}")
        if max_region_size is not None and len(cells) > max_region_size:
            errors.append(f"chamber {cid} size {len(cells)} exceeds maxRegionSize={max_region_size}")
        cset = set(cells)
        seen = {cells[0]}
        q = deque([cells[0]])
        while q:
            cr, cc = q.popleft()
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nb = (cr + dr, cc + dc)
                if nb in cset and nb not in seen:
                    seen.add(nb)
                    q.append(nb)
        if len(seen) != len(cset):
            errors.append(f"chamber {cid} is disconnected ({len(seen)}/{len(cset)} reachable)")

    return len(errors) == 0, errors, chambers


def check_tectonic_solution(
    rows: int,
    cols: int,
    regions: list[list[int]],
    givens: list[list[int]],
    solution: list[list[int]],
    chambers: dict[int, list[tuple[int, int]]],
) -> tuple[bool, list[str]]:
    errors: list[str] = []
    if len(solution) != rows or any(len(r) != cols for r in solution):
        return False, [f"solution shape does not match {rows}x{cols}"]

    for cid, cells in chambers.items():
        k = len(cells)
        vals = [int(solution[r][c]) for r, c in cells]
        if sorted(vals) != list(range(1, k + 1)):
            errors.append(f"chamber {cid} has digits {sorted(vals)}, expected 1..{k}")

    for r in range(rows):
        for c in range(cols):
            v = int(solution[r][c])
            g = int(givens[r][c])
            if g != 0 and v != g:
                errors.append(f"solution[{r}][{c}]={v} mismatches given={g}")
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < rows and 0 <= nc < cols and (nr > r or (nr == r and nc > c)):
                        if int(solution[nr][nc]) == v:
                            errors.append(f"8-way twin digit {v} at ({r},{c}) and ({nr},{nc})")

    return len(errors) == 0, errors


def solve_tectonic(
    rows: int,
    cols: int,
    regions: list[list[int]],
    givens: list[list[int]],
    *,
    max_solutions: int = 2,
) -> tuple[list[list[list[int]]], dict[str, Any]]:
    n = rows * cols
    chambers_map: dict[int, list[int]] = {}
    cell_ch: list[int] = [0] * n
    for r in range(rows):
        for c in range(cols):
            idx = r * cols + c
            cid = int(regions[r][c])
            cell_ch[idx] = cid
            chambers_map.setdefault(cid, []).append(idx)

    chamber_ids = sorted(chambers_map.keys())
    chamber_cells: list[list[int]] = [chambers_map[cid] for cid in chamber_ids]
    cid_to_pos = {cid: i for i, cid in enumerate(chamber_ids)}
    cell_cpos = [cid_to_pos[cell_ch[i]] for i in range(n)]

    # Precompute peers: same-chamber peers + 8-way neighbors
    adj8: list[list[int]] = [[] for _ in range(n)]
    peers: list[list[int]] = [[] for _ in range(n)]
    for r in range(rows):
        for c in range(cols):
            i = r * cols + c
            nb8: set[int] = set()
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < rows and 0 <= nc < cols:
                        nb8.add(nr * cols + nc)
            adj8[i] = sorted(nb8)
            p = nb8 | set(chamber_cells[cell_cpos[i]])
            p.discard(i)
            peers[i] = sorted(p)

    # Initial domains: bitmask where bit (d-1) represents digit d in 1..K
    init_dom: list[int] = [0] * n
    given_count = 0
    for r in range(rows):
        for c in range(cols):
            i = r * cols + c
            k = len(chamber_cells[cell_cpos[i]])
            g = int(givens[r][c])
            if g != 0:
                given_count += 1
                if not (1 <= g <= k):
                    return [], {
                        "rows": rows,
                        "cols": cols,
                        "chambers": len(chamber_cells),
                        "givens": given_count,
                        "solutionCount": 0,
                        "backtrackNodes": 0,
                    }
                init_dom[i] = 1 << (g - 1)
            else:
                init_dom[i] = (1 << k) - 1

    def assign(dom: list[int], idx: int, bit: int) -> bool:
        if not (dom[idx] & bit):
            return False
        dom[idx] = bit
        queue = [idx]
        while queue:
            u = queue.pop()
            ub = dom[u]
            for v in peers[u]:
                dv = dom[v]
                if dv & ub:
                    ndv = dv & ~ub
                    if ndv == 0:
                        return False
                    dom[v] = ndv
                    if ndv & (ndv - 1) == 0:
                        queue.append(v)
        return True

    def propagate(dom: list[int]) -> bool:
        # First propagate all already-singleton cells
        for i in range(n):
            if dom[i] == 0:
                return False
            if dom[i] & (dom[i] - 1) == 0:
                if not assign(dom, i, dom[i]):
                    return False

        changed = True
        while changed:
            changed = False
            for cells in chamber_cells:
                k = len(cells)
                for d_bit_idx in range(k):
                    bit = 1 << d_bit_idx
                    cands = [ci for ci in cells if dom[ci] & bit]
                    if not cands:
                        return False
                    if len(cands) == 1:
                        ci = cands[0]
                        if dom[ci] != bit:
                            if not assign(dom, ci, bit):
                                return False
                            changed = True
                    elif len(cands) <= 3:
                        # Locked-digit elimination: outside cell adjacent to ALL candidates of `bit` cannot hold `bit`
                        common = set(adj8[cands[0]])
                        for other in cands[1:]:
                            common.intersection_update(adj8[other])
                        for u in common:
                            if dom[u] & bit:
                                nd = dom[u] & ~bit
                                if nd == 0:
                                    return False
                                dom[u] = nd
                                changed = True
                                if nd & (nd - 1) == 0:
                                    if not assign(dom, u, nd):
                                        return False
        return True

    solutions: list[list[list[int]]] = []
    nodes = [0]

    def dfs(dom: list[int]) -> None:
        if len(solutions) >= max_solutions:
            return
        if not propagate(dom):
            return

        # Choose MRV unassigned cell
        best_i = -1
        best_cnt = 10
        for i in range(n):
            m = dom[i]
            if m & (m - 1):
                cnt = m.bit_count()
                if cnt < best_cnt:
                    best_cnt = cnt
                    best_i = i
                    if cnt == 2:
                        break

        if best_i == -1:
            grid = [[dom[r * cols + c].bit_length() for c in range(cols)] for r in range(rows)]
            solutions.append(grid)
            return

        nodes[0] += 1
        m = dom[best_i]
        while m and len(solutions) < max_solutions:
            bit = m & -m
            m ^= bit
            child = dom.copy()
            if assign(child, best_i, bit):
                dfs(child)

    dfs(init_dom)
    stats = {
        "rows": rows,
        "cols": cols,
        "chambers": len(chamber_cells),
        "givens": given_count,
        "solutionCount": len(solutions),
        "backtrackNodes": nodes[0],
    }
    return solutions, stats


def verify_tectonic_board(
    board: dict[str, Any],
    *,
    check_uniqueness: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    bid = board.get("id", "?")
    rows = int(board["rows"])
    cols = int(board["cols"])
    max_reg = int(board["maxRegionSize"]) if board.get("maxRegionSize") is not None else None
    regions = [[int(x) for x in r] for r in board["regions"]]
    givens = [[int(x) for x in r] for r in board["givens"]]
    errors: list[str] = []

    if len(givens) != rows or any(len(r) != cols for r in givens):
        return False, [f"{bid}: givens shape does not match {rows}x{cols}"], {}

    ok_reg, reg_errs, chambers = check_tectonic_regions(rows, cols, regions, max_region_size=max_reg)
    if not ok_reg:
        return False, [f"{bid}: {e}" for e in reg_errs], {"regionsContiguous": False}

    decl_sol = board.get("solution")
    if decl_sol is not None:
        ok_d, d_errs = check_tectonic_solution(rows, cols, regions, givens, decl_sol, chambers)
        if not ok_d:
            errors.extend(f"{bid}: declared solution invalid: {e}" for e in d_errs)

    if not check_uniqueness:
        return len(errors) == 0, errors, {"rows": rows, "cols": cols, "chambers": len(chambers), "regionsContiguous": True}

    sols, stats = solve_tectonic(rows, cols, regions, givens, max_solutions=2)
    stats["regionsContiguous"] = True
    if len(sols) != 1:
        errors.append(f"{bid}: non-unique Clockwork Tectonic board (solutionCount={len(sols)}, MUST be 1)")
    elif decl_sol is not None and sols[0] != decl_sol:
        errors.append(f"{bid}: declared solution does not match solver's unique grid")

    return len(errors) == 0, errors, stats


def verify_tectonic_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    for b in boards:
        ok, errs, _ = verify_tectonic_board(b, check_uniqueness=True)
        if not ok:
            all_errors.extend(errs)
    return len(all_errors) == 0, all_errors, {"boards": len(boards)}


def run_self_test() -> None:
    """Built-in positive & 4-way poison mutation tests."""
    clean = {
        "id": "ct-selftest",
        "rows": 5,
        "cols": 5,
        "maxRegionSize": 5,
        "regions": [
            [0, 0, 1, 1, 1],
            [0, 2, 2, 1, 1],
            [0, 2, 2, 3, 3],
            [4, 4, 2, 3, 3],
            [4, 4, 5, 5, 3],
        ],
        "givens": [
            [3, 0, 2, 4, 0],
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0],
            [0, 0, 0, 0, 1],
            [0, 0, 0, 0, 0],
        ],
        "solution": [
            [3, 1, 2, 4, 5],
            [4, 5, 3, 1, 3],
            [2, 1, 2, 5, 2],
            [4, 3, 4, 3, 1],
            [1, 2, 1, 2, 4],
        ],
    }
    ok, errs, st = verify_tectonic_board(clean)
    assert ok, f"Clean Tectonic failed: {errs}"

    # Poison A: Ambiguous (clear all givens -> multiple solutions)
    p_ambig = json.loads(json.dumps(clean))
    p_ambig["givens"] = [[0] * 5 for _ in range(5)]
    p_ambig.pop("solution")
    ok_a, _, st_a = verify_tectonic_board(p_ambig)
    assert not ok_a and st_a["solutionCount"] == 2, f"Failed to reject ambiguous Tectonic: {st_a}"

    # Poison B: Contradictory (set given [1][1] = 3 touching given [0][0] = 3 diagonally!)
    p_contra = json.loads(json.dumps(clean))
    p_contra["givens"][1][1] = 3
    p_contra.pop("solution")
    ok_b, _, st_b = verify_tectonic_board(p_contra)
    assert not ok_b and st_b["solutionCount"] == 0, f"Failed to reject contradictory Tectonic: {st_b}"

    # Poison C: Diagonal twin digit in declared solution
    p_twin = json.loads(json.dumps(clean))
    p_twin["solution"][0][1] = 3  # duplicates 3 in chamber 0 & touches (0,0)=3
    ok_c, errs_c, _ = verify_tectonic_board(p_twin, check_uniqueness=False)
    assert not ok_c and any("8-way twin" in e for e in errs_c), f"Failed to reject twin digit: {errs_c}"

    # Poison D: Disconnected chamber
    p_disc = json.loads(json.dumps(clean))
    p_disc["regions"][0][4] = 5  # chamber 5 now splits across (0,4) and (4,2)-(4,3)
    ok_d, errs_d, _ = verify_tectonic_board(p_disc)
    assert not ok_d and any("disconnected" in e for e in errs_d), f"Failed to reject disconnected chamber: {errs_d}"

    print(
        "[PASS] solve_tectonic.py self-test:\n"
        f"  - Clean 5x5 Suguru board: solutionCount=1, chambers={st['chambers']}, backtracks={st['backtrackNodes']}\n"
        f"  - Poison A (Ambiguous) REJECTED: solutionCount={st_a['solutionCount']}\n"
        f"  - Poison B (Contradictory) REJECTED: solutionCount={st_b['solutionCount']}\n"
        "  - Poison C (8-Way Twin Digit) REJECTED\n"
        "  - Poison D (Disconnected Chamber) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Clockwork Tectonic (Suguru) CSP solver")
    parser.add_argument("file", nargs="?", help="JSON file containing a Clockwork Tectonic board or pack")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0
    if not args.file:
        parser.error("Provide a Clockwork Tectonic JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, st = verify_tectonic_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {st}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
