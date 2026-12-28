#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Game #30: Lantern Tents / Tents & Trees)
Deterministic Bipartite Matching, Non-Touch & Uniqueness Solver.

Verifies:
  1. Exact rowClues & colClues tallies (sum(rowClues) == sum(colClues) == len(trees) == len(tents)).
  2. Zero tents placed on tree cells; all coordinates strictly in bounds.
  3. Zero 8-way (orthogonal OR diagonal!) tent-to-tent contact.
  4. Exact 1-to-1 orthogonal tree <-> tent bijection proven via Augmenting-Path maximum bipartite matching.
  5. Exact uniqueness (`solutionCount === 1`) via tree-anchored constrained backtracking!
  6. Built-in `--self-test` positive & 4-way poison mutation proof.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


ORTHO_4 = ((-1, 0), (1, 0), (0, -1), (0, 1))
ADJ_8 = (
    (-1, -1), (-1, 0), (-1, 1),
    (0, -1),           (0, 1),
    (1, -1),  (1, 0),  (1, 1),
)


def max_tree_tent_matching(
    trees: list[tuple[int, int]],
    tents: list[tuple[int, int]],
) -> int:
    """Exact maximum bipartite matching between trees and orthogonally adjacent tents."""
    tent_idx = {rc: i for i, rc in enumerate(tents)}
    adj: list[list[int]] = []
    for tr, tc in trees:
        nbrs = []
        for dr, dc in ORTHO_4:
            nb = (tr + dr, tc + dc)
            if nb in tent_idx:
                nbrs.append(tent_idx[nb])
        adj.append(nbrs)

    match_tent = [-1] * len(tents)

    def augment(ti: int, seen: set[int]) -> bool:
        for j in adj[ti]:
            if j in seen:
                continue
            seen.add(j)
            if match_tent[j] == -1 or augment(match_tent[j], seen):
                match_tent[j] = ti
                return True
        return False

    matched = 0
    for ti in range(len(trees)):
        if augment(ti, set()):
            matched += 1
    return matched


def check_tents_solution(
    rows: int,
    cols: int,
    row_clues: list[int],
    col_clues: list[int],
    trees: list[tuple[int, int]],
    tents: list[tuple[int, int]],
) -> tuple[bool, list[str]]:
    """Strictly verify a candidate tent set satisfies ALL Tents & Trees rules."""
    errors: list[str] = []
    tree_set = set(trees)
    tent_set = set(tents)

    if len(tent_set) != len(tents):
        errors.append("Duplicate tent coordinates in solutionTents")
    if len(tents) != len(trees):
        errors.append(f"Tent count {len(tents)} != tree count {len(trees)}")

    r_cnt = [0] * rows
    c_cnt = [0] * cols
    for r, c in tents:
        if not (0 <= r < rows and 0 <= c < cols):
            errors.append(f"Tent ({r},{c}) out of bounds")
            continue
        if (r, c) in tree_set:
            errors.append(f"Tent ({r},{c}) overlaps a tree")
        r_cnt[r] += 1
        c_cnt[c] += 1
        for dr, dc in ADJ_8:
            nb = (r + dr, c + dc)
            if nb in tent_set and (r, c) < nb:
                errors.append(f"Tents ({r},{c}) and {nb} touch (8-way adjacency forbidden)")

    if r_cnt != row_clues:
        errors.append(f"Row tallies {r_cnt} != rowClues {row_clues}")
    if c_cnt != col_clues:
        errors.append(f"Col tallies {c_cnt} != colClues {col_clues}")

    if not errors:
        m = max_tree_tent_matching(trees, tents)
        if m != len(trees):
            errors.append(f"No 1-to-1 tree-tent bijection (max bipartite matching {m}/{len(trees)})")

    return len(errors) == 0, errors


def solve_lantern_tents(
    rows: int,
    cols: int,
    row_clues: list[int],
    col_clues: list[int],
    trees: list[tuple[int, int]],
    *,
    max_solutions: int = 2,
) -> tuple[list[list[tuple[int, int]]], dict[str, Any]]:
    """
    Exact Tents & Trees uniqueness solver:
    Assigns one distinct orthogonal tent cell to each tree (automatically enforcing 1-to-1 bijection!),
    pruning by row/col tallies and 8-way non-touching, and deduplicating identical tent sets
    (in case two trees can swap which adjacent tent pairs with which — a solution is the SET of tent cells!).
    """
    n_trees = len(trees)
    if sum(row_clues) != n_trees or sum(col_clues) != n_trees:
        return [], {"rows": rows, "cols": cols, "trees": n_trees, "solutionCount": 0, "backtrackNodes": 0}

    tree_set = set(trees)
    # Candidate orthogonal slots per tree (pre-filtered by rowClue > 0, colClue > 0, not a tree)
    tree_cands: list[list[tuple[int, int]]] = []
    for tr, tc in trees:
        cands = []
        for dr, dc in ORTHO_4:
            nr, nc = tr + dr, tc + dc
            if 0 <= nr < rows and 0 <= nc < cols and (nr, nc) not in tree_set:
                if row_clues[nr] > 0 and col_clues[nc] > 0:
                    cands.append((nr, nc))
        if not cands:
            return [], {"rows": rows, "cols": cols, "trees": n_trees, "solutionCount": 0, "backtrackNodes": 0}
        tree_cands.append(cands)

    # All candidate cells touching any tree -> used for fast row/col capacity upper-bound pruning
    all_cands_by_row: list[set[tuple[int, int]]] = [set() for _ in range(rows)]
    all_cands_by_col: list[set[tuple[int, int]]] = [set() for _ in range(cols)]
    for cands in tree_cands:
        for rc in cands:
            all_cands_by_row[rc[0]].add(rc)
            all_cands_by_col[rc[1]].add(rc)

    rem_row = list(row_clues)
    rem_col = list(col_clues)
    blocked = [[0] * cols for _ in range(rows)]  # >0 means occupied or 8-way neighbor of placed tent
    used_tree = [False] * n_trees
    placed: list[tuple[int, int]] = []
    seen_sets: set[frozenset[tuple[int, int]]] = set()
    solutions: list[list[tuple[int, int]]] = []
    nodes = [0]

    def can_still_satisfy_lines() -> bool:
        for r in range(rows):
            if rem_row[r] == 0:
                continue
            avail = sum(1 for _rr, cc in all_cands_by_row[r] if blocked[r][cc] == 0 and rem_col[cc] > 0)
            if avail < rem_row[r]:
                return False
        for c in range(cols):
            if rem_col[c] == 0:
                continue
            avail = sum(1 for rr, _cc in all_cands_by_col[c] if blocked[rr][c] == 0 and rem_row[rr] > 0)
            if avail < rem_col[c]:
                return False
        return True

    def place_tent(r: int, c: int, delta: int) -> None:
        rem_row[r] -= delta
        rem_col[c] -= delta
        blocked[r][c] += delta
        for dr, dc in ADJ_8:
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols:
                blocked[nr][nc] += delta

    def dfs(depth: int) -> None:
        if len(solutions) >= max_solutions:
            return
        if depth == n_trees:
            if all(x == 0 for x in rem_row) and all(x == 0 for x in rem_col):
                sig = frozenset(placed)
                if sig not in seen_sets:
                    seen_sets.add(sig)
                    solutions.append(sorted(placed))
            return

        if not can_still_satisfy_lines():
            return

        # MRV: choose unassigned tree with fewest currently legal slots!
        best_ti = -1
        best_opts: list[tuple[int, int]] = []
        best_len = 10
        for ti in range(n_trees):
            if used_tree[ti]:
                continue
            opts = [
                (r, c)
                for r, c in tree_cands[ti]
                if blocked[r][c] == 0 and rem_row[r] > 0 and rem_col[c] > 0
            ]
            if not opts:
                return
            if len(opts) < best_len:
                best_len = len(opts)
                best_ti = ti
                best_opts = opts
                if best_len == 1:
                    break

        if best_len > 1:
            nodes[0] += 1

        used_tree[best_ti] = True
        for r, c in best_opts:
            if len(solutions) >= max_solutions:
                break
            place_tent(r, c, 1)
            placed.append((r, c))
            dfs(depth + 1)
            placed.pop()
            place_tent(r, c, -1)
        used_tree[best_ti] = False

    dfs(0)
    stats = {
        "rows": rows,
        "cols": cols,
        "trees": n_trees,
        "solutionCount": len(solutions),
        "backtrackNodes": nodes[0],
    }
    return solutions, stats


def verify_lantern_tents_board(
    board: dict[str, Any],
    *,
    check_uniqueness: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    bid = board.get("id", "?")
    rows = int(board["rows"])
    cols = int(board["cols"])
    row_clues = [int(x) for x in board["rowClues"]]
    col_clues = [int(x) for x in board["colClues"]]
    trees = [(int(r), int(c)) for r, c in board["trees"]]
    errors: list[str] = []

    if len(row_clues) != rows or len(col_clues) != cols:
        return False, [f"{bid}: rowClues/colClues length mismatch vs {rows}x{cols}"], {}
    if len(set(trees)) != len(trees):
        errors.append(f"{bid}: duplicate tree coordinates")

    decl_tents = None
    if "solutionTents" in board and board["solutionTents"] is not None:
        decl_tents = sorted((int(r), int(c)) for r, c in board["solutionTents"])
        ok_d, errs_d = check_tents_solution(rows, cols, row_clues, col_clues, trees, decl_tents)
        if not ok_d:
            errors.extend(f"{bid}: declared solutionTents invalid: {e}" for e in errs_d)

    if not check_uniqueness:
        return len(errors) == 0, errors, {"rows": rows, "cols": cols, "trees": len(trees)}

    sols, stats = solve_lantern_tents(rows, cols, row_clues, col_clues, trees, max_solutions=2)
    if len(sols) != 1:
        errors.append(f"{bid}: non-unique Lantern Tents board (solutionCount={len(sols)}, MUST be 1)")
    elif decl_tents is not None and sols[0] != decl_tents:
        errors.append(f"{bid}: declared solutionTents does not match solver's unique placement")

    return len(errors) == 0, errors, stats


def verify_lantern_tents_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    for b in boards:
        ok, errs, _ = verify_lantern_tents_board(b, check_uniqueness=True)
        if not ok:
            all_errors.extend(errs)
    return len(all_errors) == 0, all_errors, {"boards": len(boards)}


def run_self_test() -> None:
    """Built-in positive & 4-way poison mutation tests."""
    clean = {
        "id": "lt-selftest",
        "rows": 5,
        "cols": 5,
        "rowClues": [1, 1, 0, 1, 2],
        "colClues": [1, 1, 1, 0, 2],
        "trees": [[0, 0], [0, 4], [3, 0], [4, 2], [4, 3]],
        "solutionTents": [[0, 1], [1, 4], [3, 2], [4, 0], [4, 4]],
    }
    ok, errs, st = verify_lantern_tents_board(clean)
    assert ok, f"Clean Lantern Tents failed: {errs}"

    # Poison A: Ambiguous 3x3 with 1 tree at (1,1) -> 2 symmetric solutions when row=[1,0,0], col=[0,1,0]? Wait:
    # Two trees at (0,0) and (2,2), rowClues=[1,0,1], colClues=[1,0,1]? Wait: (0,0)->(0,1) or (1,0):
    # Tree at (0,1), rowClues=[1,0,0], colClues=[?,0,?] -> for ambiguity let's use 2 trees at (0,1) & (2,1),
    # rowClues=[1,0,1], colClues=[1,0,1] -> BOTH {(0,0),(2,2)} and {(0,2),(2,0)} are valid!
    p_ambig = {
        "id": "lt-ambig",
        "rows": 3,
        "cols": 3,
        "rowClues": [1, 0, 1],
        "colClues": [1, 0, 1],
        "trees": [[0, 1], [2, 1]],
    }
    ok_a, _, st_a = verify_lantern_tents_board(p_ambig)
    assert not ok_a and st_a["solutionCount"] == 2, f"Failed to reject ambiguous Tents: {st_a}"

    # Poison B: Contradictory tallies (rowClues sum != colClues sum -> 0 solutions)
    p_contra = json.loads(json.dumps(clean))
    p_contra["rowClues"] = [2, 1, 0, 1, 2]
    p_contra.pop("solutionTents", None)
    ok_b, _, st_b = verify_lantern_tents_board(p_contra)
    assert not ok_b and st_b["solutionCount"] == 0, f"Failed to reject contradictory Tents: {st_b}"

    # Poison C: Diagonal tent contact
    ok_c, errs_c = check_tents_solution(
        3, 3, [1, 1, 0], [1, 1, 0], [(0, 1), (1, 0)], [(0, 0), (1, 1)]
    )
    assert not ok_c and any("touch" in e for e in errs_c), f"Failed to reject diagonal tent contact: {errs_c}"

    # Poison D: Valid counts & non-touching, but NO 1-to-1 tree-tent bijection (both trees only reach tent (0,1), tent (2,2) orphan!)
    ok_d, errs_d = check_tents_solution(
        3, 3, [1, 0, 1], [0, 1, 1], [(0, 0), (0, 2)], [(0, 1), (2, 2)]
    )
    assert not ok_d and any("bijection" in e for e in errs_d), f"Failed to reject broken bijection: {errs_d}"

    print(
        "[PASS] solve_lantern_tents.py self-test:\n"
        f"  - Clean 5x5 board: solutionCount=1, matching=5/5, backtracks={st['backtrackNodes']}\n"
        f"  - Poison A (Ambiguous) REJECTED: solutionCount={st_a['solutionCount']}\n"
        f"  - Poison B (Contradictory Tallies) REJECTED: solutionCount={st_b['solutionCount']}\n"
        f"  - Poison C (Diagonal Tent Contact) REJECTED\n"
        f"  - Poison D (Broken 1-to-1 Tree-Tent Bijection) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Lantern Tents Solver & Verifier")
    parser.add_argument("file", nargs="?", help="Lantern Tents pack/board JSON file to verify")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0

    if not args.file:
        parser.error("Provide a Lantern Tents JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, stats = verify_lantern_tents_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {stats}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
