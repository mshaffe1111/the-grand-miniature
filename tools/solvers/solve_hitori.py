#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Game #34: Brass Hitori / Classic Nikoli Hitori)
Deterministic Hitori CSP Solver & Pack Certifier

Proves mathematically for every board under strict pure Nikoli rules (zero unjustified shortcuts):
  1. Zero duplicate unshaded numbers in any row or any column.
  2. Zero orthogonally adjacent shaded cells.
  3. All unshaded cells form ONE single 4-way orthogonally connected component.
  4. Strict uniqueness (`solutionCount === 1`) via deterministic Nikoli propagation
     (SHADED -> 4 orthogonal neighbors WHITE; WHITE -> same-row/col equal digits SHADED;
     articulation/connectivity pruning across non-SHADED cells) and exact backtracking.
  5. Exact match with declared `solutionShaded` when present.
  6. Built-in `--self-test` with 4-way poison mutation tests (Ambiguous, Contradictory,
     Adjacent Shaded Cells, Disconnected White Region).
"""

from __future__ import annotations

import argparse
import json
from collections import deque
from pathlib import Path
from typing import Any

UNKNOWN = 0
WHITE = 1
SHADED = -1


def check_hitori_solution(
    size: int,
    numbers: list[list[int]],
    shaded: list[tuple[int, int]],
) -> tuple[bool, list[str]]:
    errors: list[str] = []
    if len(numbers) != size or any(len(r) != size for r in numbers):
        return False, [f"numbers grid shape does not match {size}x{size}"]

    if len(set(shaded)) != len(shaded):
        errors.append("duplicate coordinates in solutionShaded")
    shaded_set = set(shaded)

    for r, c in shaded_set:
        if not (0 <= r < size and 0 <= c < size):
            errors.append(f"shaded cell ({r},{c}) out of bounds")
            continue
        for dr, dc in ((1, 0), (0, 1)):
            if (r + dr, c + dc) in shaded_set:
                errors.append(f"orthogonally adjacent shaded cells at ({r},{c}) and ({r+dr},{c+dc})")

    # Check row & column uniqueness of unshaded digits
    for r in range(size):
        seen_vals: set[int] = set()
        for c in range(size):
            if (r, c) in shaded_set:
                continue
            v = numbers[r][c]
            if v in seen_vals:
                errors.append(f"row {r} has duplicate unshaded number {v}")
            seen_vals.add(v)
    for c in range(size):
        seen_vals = set()
        for r in range(size):
            if (r, c) in shaded_set:
                continue
            v = numbers[r][c]
            if v in seen_vals:
                errors.append(f"col {c} has duplicate unshaded number {v}")
            seen_vals.add(v)

    # Check single 4-way connected unshaded component
    white_cells = [(r, c) for r in range(size) for c in range(size) if (r, c) not in shaded_set]
    if not white_cells:
        errors.append("zero unshaded cells")
    else:
        wset = set(white_cells)
        seen = {white_cells[0]}
        q = deque([white_cells[0]])
        while q:
            cr, cc = q.popleft()
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nb = (cr + dr, cc + dc)
                if nb in wset and nb not in seen:
                    seen.add(nb)
                    q.append(nb)
        if len(seen) != len(wset):
            errors.append(f"unshaded cells disconnected ({len(seen)}/{len(wset)} reachable)")

    return len(errors) == 0, errors


def solve_hitori(
    size: int,
    numbers: list[list[int]],
    *,
    max_solutions: int = 2,
) -> tuple[list[list[tuple[int, int]]], dict[str, Any]]:
    n = size * size
    orth: list[list[int]] = [[] for _ in range(n)]
    dup_peers: list[list[int]] = [[] for _ in range(n)]

    for r in range(size):
        for c in range(size):
            i = r * size + c
            v = numbers[r][c]
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < size and 0 <= nc < size:
                    orth[i].append(nr * size + nc)
            peers: list[int] = []
            for cc in range(size):
                if cc != c and numbers[r][cc] == v:
                    peers.append(r * size + cc)
            for rr in range(size):
                if rr != r and numbers[rr][c] == v:
                    peers.append(rr * size + c)
            dup_peers[i] = peers

    def non_shaded_connected(state: list[int]) -> bool:
        start = -1
        total = 0
        for i in range(n):
            if state[i] != SHADED:
                total += 1
                if start == -1:
                    start = i
        if total == 0:
            return False
        seen = [False] * n
        seen[start] = True
        stack = [start]
        visited = 1
        while stack:
            u = stack.pop()
            for v in orth[u]:
                if not seen[v] and state[v] != SHADED:
                    seen[v] = True
                    visited += 1
                    stack.append(v)
        return visited == total

    def set_cell(state: list[int], idx: int, val: int) -> bool:
        if state[idx] == val:
            return True
        if state[idx] != UNKNOWN:
            return False
        state[idx] = val
        queue = [(idx, val)]
        while queue:
            u, uv = queue.pop()
            if uv == SHADED:
                for nb in orth[u]:
                    if state[nb] == SHADED:
                        return False
                    if state[nb] == UNKNOWN:
                        state[nb] = WHITE
                        queue.append((nb, WHITE))
            else:  # WHITE
                for dp in dup_peers[u]:
                    if state[dp] == WHITE:
                        return False
                    if state[dp] == UNKNOWN:
                        state[dp] = SHADED
                        queue.append((dp, SHADED))
        return non_shaded_connected(state)

    def propagate_forced(state: list[int]) -> bool:
        """
        Lookahead forced-cut check:
          1. If shading an UNKNOWN cell would immediately disconnect non-shaded cells, it MUST be WHITE!
          2. Classic Nikoli 1-step sandwich/pair deductions naturally fall out of (1) + set_cell.
        """
        changed = True
        while changed:
            changed = False
            for i in range(n):
                if state[i] != UNKNOWN:
                    continue
                # Quick connectivity articulation test: temporarily mark i as SHADED
                state[i] = SHADED
                conn = non_shaded_connected(state)
                state[i] = UNKNOWN
                if not conn:
                    if not set_cell(state, i, WHITE):
                        return False
                    changed = True
        return True

    # Initial deterministic Nikoli seeds:
    # - ABA sandwich in row/col -> middle cell MUST be WHITE (otherwise A and A both must be WHITE -> duplicate!).
    # - Adjacent pair AA with a third A in the same line -> that third A MUST be SHADED!
    init_state = [UNKNOWN] * n
    for r in range(size):
        for c in range(size):
            # Horizontal ABA
            if c + 2 < size and numbers[r][c] == numbers[r][c + 2]:
                if not set_cell(init_state, r * size + (c + 1), WHITE):
                    return [], {"size": size, "solutionCount": 0, "backtrackNodes": 0}
            # Vertical ABA
            if r + 2 < size and numbers[r][c] == numbers[r + 2][c]:
                if not set_cell(init_state, (r + 1) * size + c, WHITE):
                    return [], {"size": size, "solutionCount": 0, "backtrackNodes": 0}
            # Horizontal AA + third A elsewhere in row
            if c + 1 < size and numbers[r][c] == numbers[r][c + 1]:
                v = numbers[r][c]
                for cc in range(size):
                    if cc != c and cc != c + 1 and numbers[r][cc] == v:
                        if not set_cell(init_state, r * size + cc, SHADED):
                            return [], {"size": size, "solutionCount": 0, "backtrackNodes": 0}
            # Vertical AA + third A elsewhere in col
            if r + 1 < size and numbers[r][c] == numbers[r + 1][c]:
                v = numbers[r][c]
                for rr in range(size):
                    if rr != r and rr != r + 1 and numbers[rr][c] == v:
                        if not set_cell(init_state, rr * size + c, SHADED):
                            return [], {"size": size, "solutionCount": 0, "backtrackNodes": 0}

    solutions: list[list[tuple[int, int]]] = []
    nodes = [0]

    def dfs(state: list[int]) -> None:
        if len(solutions) >= max_solutions:
            return
        if not propagate_forced(state):
            return

        # Branch first on UNKNOWN cells that still have an active (non-SHADED) duplicate peer!
        # Prioritize cells with the highest active duplicate degree to prune rapidly.
        best_i = -1
        best_deg = -1
        fallback_unknown = -1
        for i in range(n):
            if state[i] != UNKNOWN:
                continue
            if fallback_unknown == -1:
                fallback_unknown = i
            deg = sum(1 for dp in dup_peers[i] if state[dp] != SHADED)
            if deg > 0 and deg > best_deg:
                best_deg = deg
                best_i = i

        target = best_i if best_i != -1 else fallback_unknown
        if target == -1:
            # Verify final state (all cells resolved to WHITE or SHADED)
            if non_shaded_connected(state):
                shaded_coords = sorted((i // size, i % size) for i in range(n) if state[i] == SHADED)
                solutions.append(shaded_coords)
            return

        nodes[0] += 1
        # Try WHITE first, then SHADED
        for choice in (WHITE, SHADED):
            if len(solutions) >= max_solutions:
                break
            child = state.copy()
            if set_cell(child, target, choice):
                dfs(child)

    dfs(init_state)
    stats = {
        "size": size,
        "shadedCount": len(solutions[0]) if solutions else 0,
        "solutionCount": len(solutions),
        "backtrackNodes": nodes[0],
    }
    return solutions, stats


def verify_hitori_board(
    board: dict[str, Any],
    *,
    check_uniqueness: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    bid = board.get("id", "?")
    size = int(board["size"])
    numbers = [[int(x) for x in row] for row in board["numbers"]]
    errors: list[str] = []

    if len(numbers) != size or any(len(r) != size for r in numbers):
        return False, [f"{bid}: numbers shape does not match {size}x{size}"], {}

    decl_shaded = None
    if board.get("solutionShaded") is not None:
        decl_shaded = sorted((int(r), int(c)) for r, c in board["solutionShaded"])
        ok_d, d_errs = check_hitori_solution(size, numbers, decl_shaded)
        if not ok_d:
            errors.extend(f"{bid}: declared solutionShaded invalid: {e}" for e in d_errs)

    if not check_uniqueness:
        return len(errors) == 0, errors, {"size": size}

    sols, stats = solve_hitori(size, numbers, max_solutions=2)
    if len(sols) != 1:
        errors.append(f"{bid}: non-unique Brass Hitori board (solutionCount={len(sols)}, MUST be 1)")
    elif decl_shaded is not None and sols[0] != decl_shaded:
        errors.append(f"{bid}: declared solutionShaded does not match solver's unique shading")

    return len(errors) == 0, errors, stats


def verify_hitori_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    for b in boards:
        ok, errs, _ = verify_hitori_board(b, check_uniqueness=True)
        if not ok:
            all_errors.extend(errs)
    return len(all_errors) == 0, all_errors, {"boards": len(boards)}


def run_self_test() -> None:
    """Built-in positive & 4-way poison mutation tests."""
    # Clean 5x5 Hitori board
    clean = {
        "id": "bh-selftest",
        "size": 5,
        "numbers": [
            [5, 4, 4, 3, 1],
            [2, 4, 3, 4, 5],
            [2, 3, 3, 5, 5],
            [1, 5, 2, 4, 3],
            [3, 5, 5, 2, 3],
        ],
        "solutionShaded": [[0, 1], [1, 3], [2, 0], [2, 2], [2, 4], [4, 1], [4, 4]],
    }
    ok, errs, st = verify_hitori_board(clean)
    assert ok, f"Clean Hitori failed: {errs}"

    # Poison A: Ambiguous (all-distinct Latin square 4x4 -> empty shading works AND shading any single non-cut cell works!)
    p_ambig = {
        "id": "bh-ambig",
        "size": 4,
        "numbers": [
            [1, 2, 3, 4],
            [2, 3, 4, 1],
            [3, 4, 1, 2],
            [4, 1, 2, 3],
        ],
    }
    ok_a, _, st_a = verify_hitori_board(p_ambig)
    assert not ok_a and st_a["solutionCount"] == 2, f"Failed to reject ambiguous Hitori: {st_a}"

    # Poison B: Contradictory (row 0 = [1, 1, 1, 1] -> must shade 3 of 4, impossible without adjacent shaded cells!)
    p_contra = {
        "id": "bh-contra",
        "size": 4,
        "numbers": [
            [1, 1, 1, 1],
            [2, 3, 4, 2],
            [3, 4, 2, 3],
            [4, 2, 3, 4],
        ],
    }
    ok_b, _, st_b = verify_hitori_board(p_contra)
    assert not ok_b and st_b["solutionCount"] == 0, f"Failed to reject contradictory Hitori: {st_b}"

    # Poison C: Orthogonally adjacent shaded cells in declared solution
    p_adj = json.loads(json.dumps(clean))
    p_adj["solutionShaded"].append([0, 2])  # touches [0, 1]!
    ok_c, errs_c, _ = verify_hitori_board(p_adj, check_uniqueness=False)
    assert not ok_c and any("adjacent shaded" in e for e in errs_c), f"Failed to reject adjacent shaded: {errs_c}"

    # Poison D: Disconnected unshaded white region (box in corner (0,0) via (0,1) and (1,0))
    p_disc = {
        "id": "bh-disc",
        "size": 4,
        "numbers": [
            [1, 2, 3, 4],
            [2, 3, 4, 1],
            [3, 4, 1, 2],
            [4, 1, 2, 3],
        ],
        "solutionShaded": [[0, 1], [1, 0]],  # isolates (0,0)!
    }
    ok_d, errs_d, _ = verify_hitori_board(p_disc, check_uniqueness=False)
    assert not ok_d and any("disconnected" in e for e in errs_d), f"Failed to reject disconnected white region: {errs_d}"

    print(
        "[PASS] solve_hitori.py self-test:\n"
        f"  - Clean 5x5 Hitori board: solutionCount=1, shaded={st['shadedCount']}, backtracks={st['backtrackNodes']}\n"
        f"  - Poison A (Ambiguous) REJECTED: solutionCount={st_a['solutionCount']}\n"
        f"  - Poison B (Contradictory) REJECTED: solutionCount={st_b['solutionCount']}\n"
        "  - Poison C (Adjacent Shaded Cells) REJECTED\n"
        "  - Poison D (Disconnected White Region) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Brass Hitori CSP solver")
    parser.add_argument("file", nargs="?", help="JSON file containing a Brass Hitori board or pack")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0
    if not args.file:
        parser.error("Provide a Brass Hitori JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, st = verify_hitori_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {st}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
