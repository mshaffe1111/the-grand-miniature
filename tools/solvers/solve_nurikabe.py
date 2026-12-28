#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Game #35: Brass Nurikabe / Classic Nikoli Nurikabe)
Deterministic Nurikabe CSP Solver & Pack Certifier

Proves mathematically for every board under strict pure Nikoli rules:
  1. Every numbered clue cell (r, c, K) is LAND and belongs to a 4-way connected LAND island
     of area EXACTLY K containing NO other numbered clue cell.
  2. Zero unnumbered LAND islands exist (total LAND cells == sum of all clues).
  3. Zero 2x2 WATER pools exist anywhere on the grid.
  4. All WATER cells form ONE single 4-way orthogonally connected stream.
  5. Strict uniqueness (`solutionCount === 1`) via exact Nikoli constraint propagation
     (clue-1 surround, multi-clue separation, 2x2 pool avoidance, completed-island sealing,
     single-exit forced island/water expansion, clue reachability pruning) + backtracking.
  6. Built-in `--self-test` with 5-way poison mutation tests (Ambiguous, Contradictory,
     2x2 Water Pool, Disconnected Water Stream, Unnumbered Floating Land Island).
"""

from __future__ import annotations

import argparse
import json
from collections import deque
from pathlib import Path
from typing import Any

UNKNOWN = 0
LAND = 1
WATER = -1


def _extract_nurikabe_spec(
    board: dict[str, Any],
) -> tuple[int, int, dict[tuple[int, int], int], set[tuple[int, int]] | None]:
    """Normalize board representations (rows/cols or size; clues matrix or clue list; water coords or matrix)."""
    if "rows" in board and "cols" in board:
        rows, cols = int(board["rows"]), int(board["cols"])
    else:
        rows = cols = int(board["size"])

    clues_map: dict[tuple[int, int], int] = {}
    raw_clues = board["clues"]
    if isinstance(raw_clues, list) and raw_clues and isinstance(raw_clues[0], list) and len(raw_clues) == rows:
        # Check if rows x cols matrix vs list of [r, c, val]
        if len(raw_clues[0]) == cols and not (len(raw_clues[0]) == 3 and rows != 3 and cols != 3):
            # Could still be rows x cols matrix even if cols == 3; distinguish via element types/bounds
            is_matrix = all(len(row) == cols for row in raw_clues)
            if is_matrix and any(v is None or v == 0 for row in raw_clues for v in row):
                for r in range(rows):
                    for c in range(cols):
                        v = raw_clues[r][c]
                        if v is not None and int(v) > 0:
                            clues_map[(r, c)] = int(v)
            else:
                for entry in raw_clues:
                    clues_map[(int(entry[0]), int(entry[1]))] = int(entry[2])
        else:
            for entry in raw_clues:
                clues_map[(int(entry[0]), int(entry[1]))] = int(entry[2])
    elif isinstance(raw_clues, list):
        for entry in raw_clues:
            if isinstance(entry, dict):
                r = int(entry.get("r", entry.get("row")))
                c = int(entry.get("c", entry.get("col")))
                k = int(entry.get("value", entry.get("size", entry.get("clue"))))
                clues_map[(r, c)] = k
            else:
                clues_map[(int(entry[0]), int(entry[1]))] = int(entry[2])

    decl_water: set[tuple[int, int]] | None = None
    for key in ("solutionWater", "solutionShaded", "solutionSea", "solution"):
        val = board.get(key)
        if val is None:
            continue
        if isinstance(val, list) and val and isinstance(val[0], list) and len(val) == rows and len(val[0]) == cols:
            # Matrix form: 1 / True / 'W' / '#' = water
            decl_water = set()
            for r in range(rows):
                for c in range(cols):
                    cell = val[r][c]
                    if cell in (1, True, "W", "#", "water", "shaded") and (r, c) not in clues_map:
                        decl_water.add((r, c))
                    elif cell in (1, True, "W", "#", "water", "shaded") and (r, c) in clues_map:
                        decl_water.add((r, c))  # keep invalid clue-as-water so validator catches it!
            break
        elif isinstance(val, list):
            decl_water = {(int(rc[0]), int(rc[1])) for rc in val}
            break

    return rows, cols, clues_map, decl_water


def check_nurikabe_solution(
    rows: int,
    cols: int,
    clues: dict[tuple[int, int], int],
    water: set[tuple[int, int]],
) -> tuple[bool, list[str]]:
    errors: list[str] = []

    for r, c in water:
        if not (0 <= r < rows and 0 <= c < cols):
            errors.append(f"water cell ({r},{c}) out of bounds")
        if (r, c) in clues:
            errors.append(f"clue cell ({r},{c}) cannot be water")

    # 1. Zero 2x2 water pools
    for r in range(rows - 1):
        for c in range(cols - 1):
            if (
                (r, c) in water
                and (r + 1, c) in water
                and (r, c + 1) in water
                and (r + 1, c + 1) in water
            ):
                errors.append(f"2x2 water pool at ({r},{c})")

    # 2. Single 4-way connected water stream
    if water:
        start = next(iter(water))
        seen = {start}
        q = deque([start])
        while q:
            cr, cc = q.popleft()
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nb = (cr + dr, cc + dc)
                if nb in water and nb not in seen:
                    seen.add(nb)
                    q.append(nb)
        if len(seen) != len(water):
            errors.append(f"water stream disconnected ({len(seen)}/{len(water)} reachable)")

    # 3. Every LAND connected component has exactly 1 clue with size == clue
    land = {(r, c) for r in range(rows) for c in range(cols) if (r, c) not in water}
    visited_land: set[tuple[int, int]] = set()
    for cell in sorted(land):
        if cell in visited_land:
            continue
        comp: list[tuple[int, int]] = []
        q = deque([cell])
        visited_land.add(cell)
        while q:
            cr, cc = q.popleft()
            comp.append((cr, cc))
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nb = (cr + dr, cc + dc)
                if nb in land and nb not in visited_land:
                    visited_land.add(nb)
                    q.append(nb)
        comp_clues = [pt for pt in comp if pt in clues]
        if len(comp_clues) == 0:
            errors.append(f"unnumbered floating land island at {comp[0]} (size={len(comp)})")
        elif len(comp_clues) > 1:
            errors.append(f"merged clues {comp_clues} in one land island")
        else:
            expected_k = clues[comp_clues[0]]
            if len(comp) != expected_k:
                errors.append(f"island {comp_clues[0]} has area {len(comp)} != clue {expected_k}")

    return len(errors) == 0, errors


def solve_nurikabe(
    rows: int,
    cols: int,
    clues: dict[tuple[int, int], int],
    *,
    max_solutions: int = 2,
) -> tuple[list[list[tuple[int, int]]], dict[str, Any]]:
    n = rows * cols
    total_land_target = sum(clues.values())
    total_water_target = n - total_land_target
    if total_water_target < 0 or total_land_target <= 0:
        return [], {"rows": rows, "cols": cols, "clues": len(clues), "solutionCount": 0, "backtrackNodes": 0}

    orth: list[list[int]] = [[] for _ in range(n)]
    for r in range(rows):
        for c in range(cols):
            i = r * cols + c
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols:
                    orth[i].append(nr * cols + nc)

    blocks2x2: list[tuple[int, int, int, int]] = [
        (r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1)
        for r in range(rows - 1)
        for c in range(cols - 1)
    ]

    clue_idx_val: dict[int, int] = {r * cols + c: k for (r, c), k in clues.items()}

    init_state = [UNKNOWN] * n
    for ci, k in clue_idx_val.items():
        if k < 1 or k > n:
            return [], {"rows": rows, "cols": cols, "clues": len(clues), "solutionCount": 0, "backtrackNodes": 0}
        init_state[ci] = LAND

    def check_and_propagate(state: list[int]) -> bool:
        changed = True
        while changed:
            changed = False

            # Quick global counts check
            land_cnt = 0
            water_cnt = 0
            for v in state:
                if v == LAND:
                    land_cnt += 1
                elif v == WATER:
                    water_cnt += 1
            if land_cnt > total_land_target or water_cnt > total_water_target:
                return False
            if land_cnt == total_land_target:
                for i in range(n):
                    if state[i] == UNKNOWN:
                        state[i] = WATER
                        changed = True
            elif water_cnt == total_water_target:
                for i in range(n):
                    if state[i] == UNKNOWN:
                        state[i] = LAND
                        changed = True

            # 1. 2x2 water pool check & forced LAND escape
            for a, b, c, d in blocks2x2:
                vals = (state[a], state[b], state[c], state[d])
                w_n = vals.count(WATER)
                if w_n == 4:
                    return False
                if w_n == 3:
                    for cell in (a, b, c, d):
                        if state[cell] == UNKNOWN:
                            state[cell] = LAND
                            changed = True

            # 2. Analyze LAND connected components
            seen_land = [False] * n
            owner_clue = [-1] * n  # clue index owning this LAND cell, -1 if unanchored/not land
            incomplete_clues: list[tuple[int, list[int], int]] = []  # (clue_idx, comp_cells, target_k)
            unanchored_comps: list[list[int]] = []

            for i in range(n):
                if state[i] != LAND or seen_land[i]:
                    continue
                comp: list[int] = []
                q = [i]
                seen_land[i] = True
                comp_clues: list[int] = []
                while q:
                    u = q.pop()
                    comp.append(u)
                    if u in clue_idx_val:
                        comp_clues.append(u)
                    for nb in orth[u]:
                        if state[nb] == LAND and not seen_land[nb]:
                            seen_land[nb] = True
                            q.append(nb)
                if len(comp_clues) > 1:
                    return False
                if len(comp_clues) == 1:
                    cid = comp_clues[0]
                    target_k = clue_idx_val[cid]
                    if len(comp) > target_k:
                        return False
                    for u in comp:
                        owner_clue[u] = cid
                    if len(comp) == target_k:
                        # Completed island: seal ALL orthogonal UNKNOWN neighbors with WATER!
                        for u in comp:
                            for nb in orth[u]:
                                if state[nb] == UNKNOWN:
                                    state[nb] = WATER
                                    changed = True
                    else:
                        incomplete_clues.append((cid, comp, target_k))
                else:
                    unanchored_comps.append(comp)

            # 3. Any UNKNOWN cell orthogonally adjacent to >= 2 distinct clue islands MUST be WATER!
            for i in range(n):
                if state[i] != UNKNOWN:
                    continue
                adj_clues: set[int] = set()
                for nb in orth[i]:
                    if owner_clue[nb] != -1:
                        adj_clues.add(owner_clue[nb])
                if len(adj_clues) >= 2:
                    state[i] = WATER
                    changed = True

            if changed:
                continue

            # 4. Incomplete clue islands: check expansion capacity & forced single-exit growth
            reachable_from_any_clue = [False] * n
            for cid, comp, target_k in incomplete_clues:
                rem = target_k - len(comp)
                # Direct UNKNOWN neighbors that wouldn't touch another clue island
                direct_exits: set[int] = set()
                for u in comp:
                    for nb in orth[u]:
                        if state[nb] == UNKNOWN:
                            direct_exits.add(nb)
                if not direct_exits:
                    return False
                if len(direct_exits) == 1:
                    ex = next(iter(direct_exits))
                    state[ex] = LAND
                    changed = True
                    break

                # Multi-source BFS up to distance `rem` through non-WATER cells not adjacent to other clues
                dist = [-1] * n
                dq: deque[int] = deque()
                for u in comp:
                    dist[u] = 0
                    dq.append(u)
                    reachable_from_any_clue[u] = True
                reach_cnt = 0
                while dq:
                    u = dq.popleft()
                    reach_cnt += 1
                    du = dist[u]
                    if du == rem:
                        continue
                    for nb in orth[u]:
                        if dist[nb] != -1 or state[nb] == WATER:
                            continue
                        if owner_clue[nb] != -1 and owner_clue[nb] != cid:
                            continue
                        # Also cannot step onto UNKNOWN adjacent to a different clue island
                        if state[nb] == UNKNOWN:
                            bad = False
                            for nb2 in orth[nb]:
                                if owner_clue[nb2] != -1 and owner_clue[nb2] != cid:
                                    bad = True
                                    break
                            if bad:
                                continue
                        dist[nb] = du + 1
                        reachable_from_any_clue[nb] = True
                        dq.append(nb)
                if reach_cnt < target_k:
                    return False

            if changed:
                continue

            # 5. Any UNKNOWN cell unreachable from ALL incomplete clue islands MUST be WATER!
            for i in range(n):
                if state[i] == UNKNOWN and not reachable_from_any_clue[i]:
                    state[i] = WATER
                    changed = True

            if changed:
                continue

            # 6. Unanchored LAND components must have >=1 UNKNOWN exit; if exactly 1 -> force LAND!
            for comp in unanchored_comps:
                if not any(reachable_from_any_clue[u] for u in comp):
                    return False
                exits: set[int] = set()
                for u in comp:
                    for nb in orth[u]:
                        if state[nb] == UNKNOWN:
                            exits.add(nb)
                if not exits:
                    return False
                if len(exits) == 1:
                    state[next(iter(exits))] = LAND
                    changed = True
                    break

            if changed:
                continue

            # 7. Water global connectivity through WATER | UNKNOWN + single-exit water escape
            water_cells = [i for i in range(n) if state[i] == WATER]
            if water_cells:
                # Check all WATER cells lie in one WATER|UNKNOWN component
                seen_w = [False] * n
                stack = [water_cells[0]]
                seen_w[water_cells[0]] = True
                w_reached = 0
                while stack:
                    u = stack.pop()
                    if state[u] == WATER:
                        w_reached += 1
                    for nb in orth[u]:
                        if not seen_w[nb] and state[nb] != LAND:
                            seen_w[nb] = True
                            stack.append(nb)
                if w_reached != len(water_cells):
                    return False

                # Single-exit rule on each connected WATER-only component smaller than total_water_target
                if len(water_cells) < total_water_target:
                    seen_wc = [False] * n
                    for w0 in water_cells:
                        if seen_wc[w0]:
                            continue
                        wcomp: list[int] = []
                        st = [w0]
                        seen_wc[w0] = True
                        while st:
                            u = st.pop()
                            wcomp.append(u)
                            for nb in orth[u]:
                                if state[nb] == WATER and not seen_wc[nb]:
                                    seen_wc[nb] = True
                                    st.append(nb)
                        if len(wcomp) < total_water_target:
                            w_exits: set[int] = set()
                            for u in wcomp:
                                for nb in orth[u]:
                                    if state[nb] == UNKNOWN:
                                        w_exits.add(nb)
                            if not w_exits:
                                return False
                            if len(w_exits) == 1:
                                state[next(iter(w_exits))] = WATER
                                changed = True
                                break

        return True

    solutions: list[list[tuple[int, int]]] = []
    nodes = [0]

    def dfs(state: list[int]) -> None:
        if len(solutions) >= max_solutions:
            return
        if not check_and_propagate(state):
            return

        # Find best UNKNOWN cell to branch on: prefer UNKNOWN adjacent to an incomplete LAND cell or WATER
        best_i = -1
        best_score = -1
        for i in range(n):
            if state[i] != UNKNOWN:
                continue
            sc = 0
            for nb in orth[i]:
                if state[nb] == LAND:
                    sc += 3
                elif state[nb] == WATER:
                    sc += 2
            if sc > best_score:
                best_score = sc
                best_i = i

        if best_i == -1:
            water_set = {(i // cols, i % cols) for i in range(n) if state[i] == WATER}
            ok_final, _ = check_nurikabe_solution(rows, cols, clues, water_set)
            if ok_final:
                solutions.append(sorted(water_set))
            return

        nodes[0] += 1
        for choice in (LAND, WATER):
            if len(solutions) >= max_solutions:
                break
            child = state.copy()
            child[best_i] = choice
            dfs(child)

    dfs(init_state)
    stats = {
        "rows": rows,
        "cols": cols,
        "clues": len(clues),
        "waterCells": total_water_target,
        "solutionCount": len(solutions),
        "backtrackNodes": nodes[0],
    }
    return solutions, stats


def verify_nurikabe_board(
    board: dict[str, Any],
    *,
    check_uniqueness: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    bid = board.get("id", "?")
    try:
        rows, cols, clues, decl_water = _extract_nurikabe_spec(board)
    except Exception as exc:
        return False, [f"{bid}: malformed Nurikabe board: {exc}"], {}

    errors: list[str] = []
    if decl_water is not None:
        ok_d, d_errs = check_nurikabe_solution(rows, cols, clues, decl_water)
        if not ok_d:
            errors.extend(f"{bid}: declared solution invalid: {e}" for e in d_errs)

    if not check_uniqueness:
        return len(errors) == 0, errors, {"rows": rows, "cols": cols, "clues": len(clues)}

    sols, stats = solve_nurikabe(rows, cols, clues, max_solutions=2)
    if len(sols) != 1:
        errors.append(f"{bid}: non-unique Brass Nurikabe board (solutionCount={len(sols)}, MUST be 1)")
    elif decl_water is not None and sols[0] != sorted(decl_water):
        errors.append(f"{bid}: declared water cells do not match solver's unique stream")

    return len(errors) == 0, errors, stats


def verify_nurikabe_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    for b in boards:
        ok, errs, _ = verify_nurikabe_board(b, check_uniqueness=True)
        if not ok:
            all_errors.extend(errs)
    return len(all_errors) == 0, all_errors, {"boards": len(boards)}


def run_self_test() -> None:
    """Built-in positive & 5-way poison mutation tests."""
    # Classic unique 5x5 Nikoli Nurikabe:
    # Water = W, Land = . (clues at (0,0)=2, (0,4)=1, (2,2)=3, (4,0)=1, (4,4)=2)
    # Wait let's verify exact unique 5x5 layout:
    #   L(2) L    W    W    L(1)
    #   W    W    L    W    W
    #   W    L    L(3) W    L
    #   W    W    W    W    L(2)
    #   L(1) W    L    L(2) W  -> let's check water connectivity & 2x2 pools!
    # Row 0: . . W W .   (0,0)=2 -> (0,0),(0,1); (0,4)=1 -> (0,4)
    # Row 1: W W . W W   (1,2) part of (2,2)=3
    # Row 2: . W . W .   (2,0)=1; (2,2)=3 -> (1,2),(2,2),(3,2)
    # Row 3: W W . W .   (3,4) part of (2,4)=2 -> (2,4),(3,4)
    # Row 4: . W W W W   (4,0)=1; water check:
    # Let's check 2x2 pools in above:
    #   (0,2)(0,3)(1,2)=L OK; (0,3)(0,4)=L OK; (1,0)(1,1)(2,0)=L OK; (3,0)(3,1)(4,0)=L OK; (3,3)(3,4)=L OK!
    # Water cells:
    #   (0,2),(0,3), (1,0),(1,1),(1,3),(1,4), (2,1),(2,3), (3,0),(3,1),(3,3), (4,1),(4,2),(4,3),(4,4)
    # Check 2x2 pools:
    #   (0,2)-(1,3): (1,2) is L -> OK
    #   (1,3)-(2,4): (2,4) is L -> OK
    #   (2,0)-(3,1): (2,0) is L -> OK
    #   (3,3)-(4,4): (3,4) is L -> OK
    #   (3,1)-(4,2): (3,2) is L -> OK
    # Water connected? (1,0)-(1,1)-(2,1)-(3,1)-(3,0) & (3,1)-(4,1)-(4,2)-(4,3)-(4,4) & (4,3)-(3,3)-(2,3)-(1,3)-(1,4) & (1,3)-(0,3)-(0,2)!
    # ALL 15 water cells connected, ZERO 2x2 pools! Let's check clues:
    # (0,0)=2, (0,4)=1, (2,0)=1, (2,2)=3, (2,4)=2, (4,0)=1 -> sum=10, water=15!
    # Wait: could (2,4)=2 go down to (3,4) OR up to (1,4)? Since (0,4)=1 seals (1,4) as WATER, (2,4)=2 MUST go to (3,4)!
    # Could (2,2)=3 go to (2,1)? Wait (2,0)=1 seals (2,1) as WATER! And (0,2) must be WATER or wait:
    # Let's pin (0,1)=2? Even tighter: (0,0)=2, (0,4)=1, (2,0)=1, (2,2)=3, (3,4)=2, (4,0)=1 -> wait let's test uniqueness right here!
    clean = {
        "id": "bn-selftest",
        "rows": 5,
        "cols": 5,
        "clues": [
            [2, 0, 0, 0, 1],
            [0, 0, 0, 0, 0],
            [1, 0, 3, 0, 2],
            [0, 0, 0, 0, 0],
            [1, 0, 0, 0, 0],
        ],
        "solutionWater": [
            [0, 2], [0, 3],
            [1, 0], [1, 1], [1, 3], [1, 4],
            [2, 1], [2, 3],
            [3, 0], [3, 1], [3, 3],
            [4, 1], [4, 2], [4, 3], [4, 4],
        ],
    }
    ok, errs, st = verify_nurikabe_board(clean)
    assert ok, f"Clean Nurikabe failed: {errs}"

    # Poison A: Ambiguous (symmetric 3x3 with two corner 2-clues -> 2 valid S-stream solutions!)
    p_ambig = {
        "id": "bn-ambig",
        "rows": 3,
        "cols": 3,
        "clues": [
            [2, 0, 0],
            [0, 0, 0],
            [0, 0, 2],
        ],
    }
    ok_a, _, st_a = verify_nurikabe_board(p_ambig)
    assert not ok_a and st_a["solutionCount"] == 2, f"Failed to reject ambiguous Nurikabe: {st_a}"

    # Poison B: Contradictory (two orthogonally adjacent clues -> impossible to separate!)
    p_contra = {
        "id": "bn-contra",
        "rows": 4,
        "cols": 4,
        "clues": [
            [1, 1, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 2],
        ],
    }
    ok_b, _, st_b = verify_nurikabe_board(p_contra)
    assert not ok_b and st_b["solutionCount"] == 0, f"Failed to reject contradictory Nurikabe: {st_b}"

    # Poison C: 2x2 water pool in declared solution
    p_pool = json.loads(json.dumps(clean))
    p_pool["solutionWater"].append([3, 4])  # forms 2x2 pool at (3,3)-(4,4)!
    ok_c, errs_c, _ = verify_nurikabe_board(p_pool, check_uniqueness=False)
    assert not ok_c and any("2x2 water pool" in e for e in errs_c), f"Failed to reject 2x2 pool: {errs_c}"

    # Poison D: Disconnected water stream in declared solution
    p_disc = json.loads(json.dumps(clean))
    p_disc["solutionWater"].remove([2, 3])  # disconnects top-right water from bottom-right!
    ok_d, errs_d, _ = verify_nurikabe_board(p_disc, check_uniqueness=False)
    assert not ok_d and any("water stream disconnected" in e for e in errs_d), f"Failed to reject disconnected water: {errs_d}"

    # Poison E: Unnumbered floating land island in declared solution
    p_float = json.loads(json.dumps(clean))
    p_float["solutionWater"].remove([4, 4])  # (4,4) becomes isolated land? Wait touches (3,4)=land; remove (0,2) -> wait touches (0,1); remove (1,4) touches (0,4)!
    # Better: use 4x4 where (3,3) is completely surrounded by water at (2,3),(3,2)!
    p_float2 = {
        "id": "bn-float",
        "rows": 4,
        "cols": 4,
        "clues": [
            [1, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
            [0, 0, 0, 0],
        ],
        "solutionWater": [
            [0, 1], [0, 2], [0, 3],
            [1, 0], [1, 1], [1, 2], [1, 3],
            [2, 0], [2, 1], [2, 2], [2, 3],
            [3, 0], [3, 1], [3, 2],
        ],  # leaves (3,3) as unnumbered floating land!
    }
    ok_e, errs_e, _ = verify_nurikabe_board(p_float2, check_uniqueness=False)
    assert not ok_e and any("unnumbered floating land" in e for e in errs_e), f"Failed to reject floating land: {errs_e}"

    print(
        "[PASS] solve_nurikabe.py self-test:\n"
        f"  - Clean 5x5 Nurikabe board: solutionCount=1, clues={st['clues']}, backtracks={st['backtrackNodes']}\n"
        f"  - Poison A (Ambiguous) REJECTED: solutionCount={st_a['solutionCount']}\n"
        f"  - Poison B (Contradictory) REJECTED: solutionCount={st_b['solutionCount']}\n"
        "  - Poison C (2x2 Water Pool) REJECTED\n"
        "  - Poison D (Disconnected Water Stream) REJECTED\n"
        "  - Poison E (Unnumbered Floating Land Island) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Brass Nurikabe CSP solver")
    parser.add_argument("file", nargs="?", help="JSON file containing a Brass Nurikabe board or pack")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0
    if not args.file:
        parser.error("Provide a Brass Nurikabe JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, st = verify_nurikabe_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {st}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
