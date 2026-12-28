#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Game #32: Starlight Battle / Two Not Touch)
Deterministic Star Battle CSP Solver & Pack Certifier

Proves mathematically for every board (`starsPerUnit` in {1, 2}):
  1. Every region 0..size-1 exists and is 4-way orthogonally contiguous.
  2. Every row, every column, and every region contains EXACTLY `starsPerUnit` stars.
  3. Zero 8-way adjacency (orthogonal OR diagonal) between any two stars.
  4. Strict uniqueness (`solutionCount === 1`) via exact row-pattern backtracking with
     vertical non-touch capacity pruning and region last-row / cell-count pruning.
  5. Exact match with declared `solutionStars` when present.
  6. Built-in `--self-test` with 4-way poison mutation tests (Ambiguous, Contradictory,
     Diagonal Star Contact, Disconnected Region).
"""

from __future__ import annotations

import argparse
import json
from collections import deque
from pathlib import Path
from typing import Any


def check_regions_contiguous(size: int, regions: list[list[int]]) -> tuple[bool, list[str]]:
    errors: list[str] = []
    if len(regions) != size or any(len(row) != size for row in regions):
        return False, [f"regions grid shape does not match size={size}"]

    cells_by_reg: dict[int, list[tuple[int, int]]] = {}
    for r in range(size):
        for c in range(size):
            rid = int(regions[r][c])
            if not (0 <= rid < size):
                errors.append(f"cell ({r},{c}) has invalid region ID {rid} (expected 0..{size-1})")
            else:
                cells_by_reg.setdefault(rid, []).append((r, c))

    for rid in range(size):
        cells = cells_by_reg.get(rid, [])
        if not cells:
            errors.append(f"region {rid} has 0 cells")
            continue
        cell_set = set(cells)
        seen = {cells[0]}
        q = deque([cells[0]])
        while q:
            cr, cc = q.popleft()
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nb = (cr + dr, cc + dc)
                if nb in cell_set and nb not in seen:
                    seen.add(nb)
                    q.append(nb)
        if len(seen) != len(cell_set):
            errors.append(f"region {rid} is disconnected ({len(seen)}/{len(cell_set)} reachable)")

    return len(errors) == 0, errors


def check_starlight_solution(
    size: int,
    stars_per_unit: int,
    regions: list[list[int]],
    stars: list[tuple[int, int]],
) -> tuple[bool, list[str]]:
    errors: list[str] = []
    expected_total = size * stars_per_unit
    if len(stars) != expected_total:
        errors.append(f"star count {len(stars)} != {expected_total}")
    if len(set(stars)) != len(stars):
        errors.append("duplicate star coordinates")

    row_cnt = [0] * size
    col_cnt = [0] * size
    reg_cnt = [0] * size
    star_set = set(stars)

    for r, c in stars:
        if not (0 <= r < size and 0 <= c < size):
            errors.append(f"star ({r},{c}) out of bounds")
            continue
        row_cnt[r] += 1
        col_cnt[c] += 1
        reg_cnt[regions[r][c]] += 1
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                if dr == 0 and dc == 0:
                    continue
                if (r + dr, c + dc) in star_set:
                    errors.append(f"8-way touching stars at ({r},{c}) and ({r+dr},{c+dc})")

    for i in range(size):
        if row_cnt[i] != stars_per_unit:
            errors.append(f"row {i} has {row_cnt[i]} stars != {stars_per_unit}")
        if col_cnt[i] != stars_per_unit:
            errors.append(f"col {i} has {col_cnt[i]} stars != {stars_per_unit}")
        if reg_cnt[i] != stars_per_unit:
            errors.append(f"region {i} has {reg_cnt[i]} stars != {stars_per_unit}")

    return len(errors) == 0, errors


def solve_starlight_battle(
    size: int,
    stars_per_unit: int,
    regions: list[list[int]],
    *,
    max_solutions: int = 2,
) -> tuple[list[list[tuple[int, int]]], dict[str, Any]]:
    """
    Exact row-by-row backtracking solver with vertical non-touch capacity pruning,
    region last-row completion checks, and remaining-region-row capacity bounds.
    """
    if stars_per_unit not in (1, 2):
        raise ValueError(f"Unsupported starsPerUnit={stars_per_unit}; expected 1 or 2")

    # Precompute valid k-tuples of non-adjacent columns for a single row
    if stars_per_unit == 1:
        row_patterns: list[tuple[int, ...]] = [(c,) for c in range(size)]
    else:
        row_patterns = [
            (c1, c2)
            for c1 in range(size)
            for c2 in range(c1 + 2, size)
        ]

    # Precompute bitmask of columns forbidden on the next row for each pattern
    pattern_forbid: list[int] = []
    pattern_col_mask: list[int] = []
    for pat in row_patterns:
        forb = 0
        cmask = 0
        for c in pat:
            cmask |= 1 << c
            for dc in (-1, 0, 1):
                nc = c + dc
                if 0 <= nc < size:
                    forb |= 1 << nc
        pattern_forbid.append(forb)
        pattern_col_mask.append(cmask)

    # Precompute region cells available in rows [r..size-1] AND region max stars per row
    # (in a single row, if a region has cells in columns S, max non-adjacent stars in that row is <= stars_per_unit)
    reg_max_in_row = [[0] * size for _ in range(size)]
    for r in range(size):
        cols_by_reg: dict[int, list[int]] = {}
        for c in range(size):
            cols_by_reg.setdefault(regions[r][c], []).append(c)
        for rid, clist in cols_by_reg.items():
            # Max independent set on sorted 1D columns (greedy from left), capped at stars_per_unit
            cnt = 0
            last = -2
            for col in clist:
                if col >= last + 2:
                    cnt += 1
                    last = col
            reg_max_in_row[r][rid] = min(stars_per_unit, cnt)

    # Suffix sum of max stars each region can possibly hold from row r onward
    reg_cap_from = [[0] * size for _ in range(size + 1)]
    for r in range(size - 1, -1, -1):
        for rid in range(size):
            reg_cap_from[r][rid] = reg_cap_from[r + 1][rid] + reg_max_in_row[r][rid]

    # Regions whose very last appearance is on row r
    regs_ending_at: list[list[int]] = [[] for _ in range(size)]
    for rid in range(size):
        last_r = max(r for r in range(size) for c in range(size) if regions[r][c] == rid)
        regs_ending_at[last_r].append(rid)

    col_rem = [stars_per_unit] * size
    reg_rem = [stars_per_unit] * size
    chosen: list[tuple[int, ...]] = []
    solutions: list[list[tuple[int, int]]] = []
    nodes = [0]

    def dfs(r: int, prev_forbid: int, prev_col_mask: int) -> None:
        if len(solutions) >= max_solutions:
            return
        if r == size:
            if all(x == 0 for x in col_rem) and all(x == 0 for x in reg_rem):
                sol = sorted((row_i, col_i) for row_i, pat in enumerate(chosen) for col_i in pat)
                solutions.append(sol)
            return

        nodes[0] += 1
        rows_left_after = size - r - 1

        # Quick global feasibility check before trying patterns for row r
        # Any column needing > max possible non-adjacent stars in remaining rows?
        rows_left_now = size - r
        for c in range(size):
            need = col_rem[c]
            if need == 0:
                continue
            blocked_here = 1 if (prev_forbid & (1 << c)) else 0
            max_col_stars = (rows_left_now - blocked_here + 1) // 2
            if need > max_col_stars:
                return

        for rid in range(size):
            if reg_rem[rid] > reg_cap_from[r][rid]:
                return

        row_regs = regions[r]
        must_finish = regs_ending_at[r]

        for pi, pat in enumerate(row_patterns):
            if len(solutions) >= max_solutions:
                break
            cmask = pattern_col_mask[pi]
            if cmask & prev_forbid:
                continue

            # Check col_rem & reg_rem
            if stars_per_unit == 1:
                c0 = pat[0]
                r0 = row_regs[c0]
                if col_rem[c0] < 1 or reg_rem[r0] < 1:
                    continue
                col_rem[c0] -= 1
                reg_rem[r0] -= 1
            else:
                c0, c1 = pat[0], pat[1]
                r0, r1 = row_regs[c0], row_regs[c1]
                if col_rem[c0] < 1 or col_rem[c1] < 1:
                    continue
                if r0 == r1:
                    if reg_rem[r0] < 2:
                        continue
                else:
                    if reg_rem[r0] < 1 or reg_rem[r1] < 1:
                        continue
                col_rem[c0] -= 1
                col_rem[c1] -= 1
                reg_rem[r0] -= 1
                reg_rem[r1] -= 1

            # Verify every region ending on row r is now completely satisfied
            ok_end = True
            for erid in must_finish:
                if reg_rem[erid] != 0:
                    ok_end = False
                    break

            # Verify remaining rows can still satisfy col_rem given new_forbid
            if ok_end and rows_left_after > 0:
                new_forb = pattern_forbid[pi]
                for c in range(size):
                    need = col_rem[c]
                    if need > 0:
                        b_next = 1 if (new_forb & (1 << c)) else 0
                        if need > (rows_left_after - b_next + 1) // 2:
                            ok_end = False
                            break

            if ok_end:
                chosen.append(pat)
                dfs(r + 1, pattern_forbid[pi], cmask)
                chosen.pop()

            # Undo
            if stars_per_unit == 1:
                c0 = pat[0]
                col_rem[c0] += 1
                reg_rem[row_regs[c0]] += 1
            else:
                c0, c1 = pat[0], pat[1]
                col_rem[c0] += 1
                col_rem[c1] += 1
                reg_rem[row_regs[c0]] += 1
                reg_rem[row_regs[c1]] += 1

    dfs(0, 0, 0)
    stats = {
        "size": size,
        "starsPerUnit": stars_per_unit,
        "solutionCount": len(solutions),
        "backtrackNodes": nodes[0],
    }
    return solutions, stats


def verify_starlight_battle_board(
    board: dict[str, Any],
    *,
    check_uniqueness: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    bid = board.get("id", "?")
    size = int(board["size"])
    stars_per_unit = int(board["starsPerUnit"])
    regions = [[int(x) for x in row] for row in board["regions"]]
    errors: list[str] = []

    ok_reg, reg_errs = check_regions_contiguous(size, regions)
    if not ok_reg:
        return False, [f"{bid}: {e}" for e in reg_errs], {"regionsContiguous": False}

    decl_stars = None
    if board.get("solutionStars") is not None:
        decl_stars = sorted((int(r), int(c)) for r, c in board["solutionStars"])
        ok_d, d_errs = check_starlight_solution(size, stars_per_unit, regions, decl_stars)
        if not ok_d:
            errors.extend(f"{bid}: declared solutionStars invalid: {e}" for e in d_errs)

    if not check_uniqueness:
        return len(errors) == 0, errors, {"size": size, "starsPerUnit": stars_per_unit, "regionsContiguous": True}

    sols, stats = solve_starlight_battle(size, stars_per_unit, regions, max_solutions=2)
    stats["regionsContiguous"] = True
    if len(sols) != 1:
        errors.append(f"{bid}: non-unique Starlight Battle board (solutionCount={len(sols)}, MUST be 1)")
    elif decl_stars is not None and sols[0] != decl_stars:
        errors.append(f"{bid}: declared solutionStars does not match solver's unique placement")

    return len(errors) == 0, errors, stats


def verify_starlight_battle_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    for b in boards:
        ok, errs, _ = verify_starlight_battle_board(b, check_uniqueness=True)
        if not ok:
            all_errors.extend(errs)
    return len(all_errors) == 0, all_errors, {"boards": len(boards)}


def run_self_test() -> None:
    """Built-in positive & 4-way poison mutation tests."""
    # Clean 6x6 1-star Starlight Battle board
    clean = {
        "id": "sb-selftest",
        "size": 6,
        "starsPerUnit": 1,
        "regions": [
            [2, 2, 1, 0, 0, 0],
            [2, 1, 1, 1, 0, 0],
            [2, 2, 3, 4, 0, 4],
            [5, 2, 3, 4, 4, 4],
            [5, 5, 5, 4, 4, 4],
            [5, 5, 5, 4, 4, 4],
        ],
        "solutionStars": [[0, 5], [1, 3], [2, 0], [3, 2], [4, 4], [5, 1]],
    }
    ok, errs, st = verify_starlight_battle_board(clean)
    assert ok, f"Clean Starlight Battle failed: {errs}"

    # Poison A: Ambiguous (horizontal strip regions 0..5 -> every row IS a region, so many valid placements exist!)
    p_ambig = {
        "id": "sb-ambig",
        "size": 6,
        "starsPerUnit": 1,
        "regions": [[r] * 6 for r in range(6)],
    }
    ok_a, _, st_a = verify_starlight_battle_board(p_ambig)
    assert not ok_a and st_a["solutionCount"] == 2, f"Failed to reject ambiguous board: {st_a}"

    # Poison B: Contradictory (2x2 corner region 0 + 1-cell region 1 touching it? Or region 0 forced into 1x1 while region 1 has 2 stars impossible)
    # Use 6x6 starsPerUnit=2 where region 0 is a single 1x1 cell -> impossible to hold 2 stars!
    p_contra = {
        "id": "sb-contra",
        "size": 6,
        "starsPerUnit": 2,
        "regions": [
            [0, 1, 1, 1, 1, 1],
            [2, 2, 2, 2, 2, 2],
            [3, 3, 3, 3, 3, 3],
            [4, 4, 4, 4, 4, 4],
            [5, 5, 5, 5, 5, 5],
            [5, 5, 5, 5, 5, 5],
        ],
    }
    ok_b, _, st_b = verify_starlight_battle_board(p_contra)
    assert not ok_b and st_b["solutionCount"] == 0, f"Failed to reject contradictory board: {st_b}"

    # Poison C: Diagonal star contact in declared solution
    p_diag = json.loads(json.dumps(clean))
    p_diag["solutionStars"][0] = [0, 4]  # touches [1, 3] diagonally!
    ok_c, errs_c, _ = verify_starlight_battle_board(p_diag, check_uniqueness=False)
    assert not ok_c and any("8-way touching" in e for e in errs_c), f"Failed to reject diagonal contact: {errs_c}"

    # Poison D: Disconnected region (swap two cells so region 3 splits into two islands)
    p_disc = json.loads(json.dumps(clean))
    p_disc["regions"][0][0] = 3  # island separated from (2,2)-(3,2)!
    ok_d, errs_d, _ = verify_starlight_battle_board(p_disc)
    assert not ok_d and any("disconnected" in e for e in errs_d), f"Failed to reject disconnected region: {errs_d}"

    print(
        "[PASS] solve_starlight_battle.py self-test:\n"
        f"  - Clean 6x6 1-star board: solutionCount=1, nodes={st['backtrackNodes']}\n"
        f"  - Poison A (Ambiguous) REJECTED: solutionCount={st_a['solutionCount']}\n"
        f"  - Poison B (Contradictory) REJECTED: solutionCount={st_b['solutionCount']}\n"
        "  - Poison C (Diagonal Star Contact) REJECTED\n"
        "  - Poison D (Disconnected Region) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Starlight Battle (Two Not Touch) CSP solver")
    parser.add_argument("file", nargs="?", help="JSON file containing a Starlight Battle board or pack")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0
    if not args.file:
        parser.error("Provide a Starlight Battle JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, st = verify_starlight_battle_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {st}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
