#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Game #27: Brass Filigree / Slitherlink)
Deterministic Math, Single-Loop & Uniqueness Solver + Difficulty Rater + Board Generator.

Verifies:
  1. Clue satisfaction (`0..3` edges ON around every numbered cell).
  2. Exact vertex degree parity (`0` or `2` ON edges at every lattice vertex — zero T-junctions/dead ends).
  3. Strictly ONE single closed Jordan loop (zero premature sub-loops, zero disconnected loops).
  4. Exact uniqueness (`solutionCount === 1`) via fixed-point human propagation + MRV backtracking.
  5. Objective difficulty tier rating (`breezy` = 0 backtracks, `medium` = 1..8, `spicy` = 9+).
  6. Built-in `--self-test` positive & 4-way poison mutation proof.
"""

from __future__ import annotations

import argparse
import json
import random
from collections import deque
from pathlib import Path
from typing import Any


# Edge state constants
UNK = -1
OFF = 0
ON = 1


def parse_clues(raw_clues: Any, rows: int | None = None, cols: int | None = None) -> list[list[int | None]]:
    """Accept either 2D list of int|None or list of strings ('.', ' ', '0'..'3')."""
    out: list[list[int | None]] = []
    for row in raw_clues:
        if isinstance(row, str):
            r_list: list[int | None] = []
            for ch in row:
                if ch in (".", " ", "_", "-"):
                    r_list.append(None)
                elif ch in ("0", "1", "2", "3"):
                    r_list.append(int(ch))
                else:
                    raise ValueError(f"Invalid Slitherlink clue character: {ch!r}")
            out.append(r_list)
        else:
            r_list = []
            for v in row:
                if v is None or v == "" or v == ".":
                    r_list.append(None)
                else:
                    iv = int(v)
                    if iv not in (0, 1, 2, 3):
                        raise ValueError(f"Invalid Slitherlink clue value: {iv}")
                    r_list.append(iv)
            out.append(r_list)
    if not out or not out[0]:
        raise ValueError("Empty Slitherlink clues grid")
    r_cnt, c_cnt = len(out), len(out[0])
    if any(len(r) != c_cnt for r in out):
        raise ValueError("Ragged Slitherlink clues grid")
    if rows is not None and r_cnt != rows:
        raise ValueError(f"Row count mismatch: {r_cnt} != {rows}")
    if cols is not None and c_cnt != cols:
        raise ValueError(f"Col count mismatch: {c_cnt} != {cols}")
    return out


class SlitherlinkTopology:
    """Indexed lattice representation for an R x C cell Slitherlink grid."""

    def __init__(self, rows: int, cols: int):
        self.rows = rows
        self.cols = cols
        self.n_h = (rows + 1) * cols
        self.n_v = rows * (cols + 1)
        self.n_edges = self.n_h + self.n_v
        self.n_verts = (rows + 1) * (cols + 1)
        self.n_cells = rows * cols

        # Edge endpoints (u, v) in vertex indices
        self.edge_verts: list[tuple[int, int]] = []
        # Vertex -> incident edge indices
        self.vert_edges: list[list[int]] = [[] for _ in range(self.n_verts)]
        # Edge -> incident cell indices
        self.edge_cells: list[list[int]] = [[] for _ in range(self.n_edges)]
        # Cell -> 4 bounding edge indices [top, bottom, left, right]
        self.cell_edges: list[tuple[int, int, int, int]] = []

        for r in range(rows + 1):
            for c in range(cols):
                eid = self.h_id(r, c)
                u = self.v_idx(r, c)
                v = self.v_idx(r, c + 1)
                self.edge_verts.append((u, v))
                self.vert_edges[u].append(eid)
                self.vert_edges[v].append(eid)

        for r in range(rows):
            for c in range(cols + 1):
                eid = self.v_id(r, c)
                u = self.v_idx(r, c)
                v = self.v_idx(r + 1, c)
                self.edge_verts.append((u, v))
                self.vert_edges[u].append(eid)
                self.vert_edges[v].append(eid)

        for r in range(rows):
            for c in range(cols):
                cid = r * cols + c
                e_top = self.h_id(r, c)
                e_bot = self.h_id(r + 1, c)
                e_left = self.v_id(r, c)
                e_right = self.v_id(r, c + 1)
                self.cell_edges.append((e_top, e_bot, e_left, e_right))
                for e in (e_top, e_bot, e_left, e_right):
                    self.edge_cells[e].append(cid)

    def h_id(self, r: int, c: int) -> int:
        return r * self.cols + c

    def v_id(self, r: int, c: int) -> int:
        return self.n_h + r * (self.cols + 1) + c

    def v_idx(self, r: int, c: int) -> int:
        return r * (self.cols + 1) + c

    def edges_to_hv(self, state: list[int]) -> dict[str, list[list[int]]]:
        h = [
            [1 if state[self.h_id(r, c)] == ON else 0 for c in range(self.cols)]
            for r in range(self.rows + 1)
        ]
        v = [
            [1 if state[self.v_id(r, c)] == ON else 0 for c in range(self.cols + 1)]
            for r in range(self.rows)
        ]
        return {"h": h, "v": v}

    def hv_to_edges(self, sol: Any) -> list[int]:
        """Convert either {'h': ..., 'v': ...} or list of [[r1,c1],[r2,c2]] segments into edge array."""
        state = [OFF] * self.n_edges
        if isinstance(sol, dict) and "h" in sol and "v" in sol:
            h_mat = sol["h"]
            v_mat = sol["v"]
            if len(h_mat) != self.rows + 1 or any(len(row) != self.cols for row in h_mat):
                raise ValueError(f"Horizontal edge matrix shape mismatch (expected {self.rows + 1}x{self.cols})")
            if len(v_mat) != self.rows or any(len(row) != self.cols + 1 for row in v_mat):
                raise ValueError(f"Vertical edge matrix shape mismatch (expected {self.rows}x{self.cols + 1})")
            for r in range(self.rows + 1):
                for c in range(self.cols):
                    state[self.h_id(r, c)] = ON if int(h_mat[r][c]) else OFF
            for r in range(self.rows):
                for c in range(self.cols + 1):
                    state[self.v_id(r, c)] = ON if int(v_mat[r][c]) else OFF
            return state
        if isinstance(sol, list):
            for seg in sol:
                (r1, c1), (r2, c2) = seg[0], seg[1]
                if r1 == r2 and abs(c1 - c2) == 1:
                    cmin = min(c1, c2)
                    if not (0 <= r1 <= self.rows and 0 <= cmin < self.cols):
                        raise ValueError(f"Out-of-bounds horizontal segment: {seg}")
                    state[self.h_id(r1, cmin)] = ON
                elif c1 == c2 and abs(r1 - r2) == 1:
                    rmin = min(r1, r2)
                    if not (0 <= rmin < self.rows and 0 <= c1 <= self.cols):
                        raise ValueError(f"Out-of-bounds vertical segment: {seg}")
                    state[self.v_id(rmin, c1)] = ON
                else:
                    raise ValueError(f"Non-unit lattice segment: {seg}")
            return state
        raise ValueError("Unsupported Slitherlink solution edge format")


def check_complete_solution(
    topo: SlitherlinkTopology,
    clue_flat: list[int | None],
    state: list[int],
) -> tuple[bool, list[str]]:
    """Strictly verify a complete 0/1 edge assignment satisfies ALL Slitherlink rules."""
    errors: list[str] = []

    # 1. Cell clues
    for cid, clue in enumerate(clue_flat):
        if clue is None:
            continue
        on_cnt = sum(1 for e in topo.cell_edges[cid] if state[e] == ON)
        if on_cnt != clue:
            r, c = divmod(cid, topo.cols)
            errors.append(f"Cell ({r},{c}) clue={clue} violated (has {on_cnt} ON edges)")

    # 2. Vertex degree in {0, 2}
    adj: dict[int, list[int]] = {}
    on_edges_count = 0
    for eid, val in enumerate(state):
        if val == ON:
            on_edges_count += 1
            u, v = topo.edge_verts[eid]
            adj.setdefault(u, []).append(v)
            adj.setdefault(v, []).append(u)

    if on_edges_count == 0:
        errors.append("Loop is empty (0 ON edges)")
        return False, errors

    for vert, nbrs in adj.items():
        if len(nbrs) != 2:
            vr, vc = divmod(vert, topo.cols + 1)
            errors.append(f"Vertex ({vr},{vc}) has invalid degree {len(nbrs)} (must be 0 or 2)")

    if errors:
        return False, errors

    # 3. Exactly ONE single connected closed cycle
    start = next(iter(adj))
    visited: set[int] = {start}
    q = deque([start])
    while q:
        cur = q.popleft()
        for nb in adj[cur]:
            if nb not in visited:
                visited.add(nb)
                q.append(nb)

    if len(visited) != len(adj):
        errors.append(
            f"Multiple disconnected loops detected ({len(visited)} vertices in primary cycle vs {len(adj)} total active vertices)"
        )
        return False, errors

    return True, []


def solve_slitherlink(
    clues: list[list[int | None]],
    *,
    max_solutions: int = 2,
    max_nodes: int = 250000,
) -> tuple[list[dict[str, list[list[int]]]], dict[str, Any]]:
    """
    Exact Slitherlink solver with human constraint propagation + premature sub-loop pruning + MRV backtracking.
    Returns (solutions_hv_list, stats).
    """
    rows, cols = len(clues), len(clues[0])
    topo = SlitherlinkTopology(rows, cols)
    clue_flat: list[int | None] = [clues[r][c] for r in range(rows) for c in range(cols)]

    state = [UNK] * topo.n_edges
    # Track counts for O(1) incremental propagation
    cell_on = [0] * topo.n_cells
    cell_unk = [4] * topo.n_cells
    vert_on = [0] * topo.n_verts
    vert_unk = [len(topo.vert_edges[v]) for v in range(topo.n_verts)]
    total_on = [0]

    # Undo trail: (kind, idx, prev_val)
    edge_trail: list[int] = []
    # Chain endpoints for O(1) premature loop detection:
    # For every vertex v with vert_on[v] == 1, chain_other[v] is the OTHER endpoint of its open ON chain.
    # For vert_on[v] == 0, chain_other[v] == v.
    # On undo we snapshot chain_other changes cleanly.
    chain_other = list(range(topo.n_verts))
    chain_len = [0] * topo.n_verts  # Number of edges in the chain indexed at both endpoints
    chain_trail: list[tuple[int, int, int]] = []  # (vert, old_other, old_len)

    def save_chain(v: int) -> None:
        chain_trail.append((v, chain_other[v], chain_len[v]))

    solutions: list[dict[str, list[list[int]]]] = []
    seen_sigs: set[tuple[int, ...]] = set()
    stats = {
        "rows": rows,
        "cols": cols,
        "clueCount": sum(1 for x in clue_flat if x is not None),
        "backtrackNodes": 0,
        "deductionSteps": 0,
        "nodeLimitHit": False,
    }

    def undo_to(e_mark: int, c_mark: int) -> None:
        while len(edge_trail) > e_mark:
            eid = edge_trail.pop()
            val = state[eid]
            state[eid] = UNK
            u, v = topo.edge_verts[eid]
            vert_unk[u] += 1
            vert_unk[v] += 1
            if val == ON:
                vert_on[u] -= 1
                vert_on[v] -= 1
                total_on[0] -= 1
            for cid in topo.edge_cells[eid]:
                cell_unk[cid] += 1
                if val == ON:
                    cell_on[cid] -= 1
        while len(chain_trail) > c_mark:
            v, old_o, old_l = chain_trail.pop()
            chain_other[v] = old_o
            chain_len[v] = old_l

    def can_finish_with_closed_loop(loop_edge_cnt: int) -> bool:
        """Check whether closing a loop of `loop_edge_cnt` edges yields a complete valid single-loop solution."""
        if loop_edge_cnt != total_on[0]:
            return False  # Other ON edges exist outside this loop -> premature sub-loop!
        for cid, clue in enumerate(clue_flat):
            if clue is not None and cell_on[cid] != clue:
                return False  # Remaining unsatisfied clue outside/on loop!
        return True

    def assign_and_propagate(initial_assignments: list[tuple[int, int]]) -> tuple[bool, bool]:
        """
        Apply initial (eid, val) assignments and propagate all cell & vertex deductions to fixed point.
        Returns (ok, closed_complete_solution_found).
        """
        queue: deque[tuple[int, int]] = deque(initial_assignments)
        closed_complete = False

        while queue:
            eid, val = queue.popleft()
            cur = state[eid]
            if cur == val:
                continue
            if cur != UNK:
                return False, False

            state[eid] = val
            edge_trail.append(eid)
            stats["deductionSteps"] += 1

            u, v = topo.edge_verts[eid]
            vert_unk[u] -= 1
            vert_unk[v] -= 1

            # Update incident cell counters FIRST so loop-closure check sees the true post-edge counts!
            for cid in topo.edge_cells[eid]:
                cell_unk[cid] -= 1
                if val == ON:
                    cell_on[cid] += 1

            if val == ON:
                if closed_complete:
                    return False, False
                vert_on[u] += 1
                vert_on[v] += 1
                total_on[0] += 1
                if vert_on[u] > 2 or vert_on[v] > 2:
                    return False, False

                # Check premature loop closure!
                if chain_other[u] == v and vert_on[u] == 2 and vert_on[v] == 2:
                    loop_len = chain_len[u] + 1
                    if can_finish_with_closed_loop(loop_len):
                        closed_complete = True
                        # All remaining UNK edges must be OFF; don't prune — verify in caller
                    else:
                        return False, False
                else:
                    # Merge open chains incident at u and v
                    end_u = chain_other[u]
                    end_v = chain_other[v]
                    new_len = chain_len[u] + chain_len[v] + 1
                    save_chain(end_u)
                    save_chain(end_v)
                    chain_other[end_u] = end_v
                    chain_other[end_v] = end_u
                    chain_len[end_u] = new_len
                    chain_len[end_v] = new_len

            # Cell clue propagation on incident cells
            for cid in topo.edge_cells[eid]:
                clue = clue_flat[cid]
                if clue is None:
                    continue
                if cell_on[cid] > clue or cell_on[cid] + cell_unk[cid] < clue:
                    return False, False
                if cell_unk[cid] > 0:
                    if cell_on[cid] == clue:
                        for ce in topo.cell_edges[cid]:
                            if state[ce] == UNK:
                                queue.append((ce, OFF))
                    elif cell_on[cid] + cell_unk[cid] == clue:
                        for ce in topo.cell_edges[cid]:
                            if state[ce] == UNK:
                                queue.append((ce, ON))

            # Vertex degree propagation on u and v
            for vert in (u, v):
                von = vert_on[vert]
                vunk = vert_unk[vert]
                if von > 2:
                    return False, False
                if von == 1 and vunk == 0:
                    return False, False
                if von == 2 and vunk > 0:
                    for ve in topo.vert_edges[vert]:
                        if state[ve] == UNK:
                            queue.append((ve, OFF))
                elif von == 1 and vunk == 1:
                    for ve in topo.vert_edges[vert]:
                        if state[ve] == UNK:
                            queue.append((ve, ON))
                elif von == 0 and vunk == 1:
                    for ve in topo.vert_edges[vert]:
                        if state[ve] == UNK:
                            queue.append((ve, OFF))

        return True, closed_complete

    # Seed initial static deductions:
    # - 0 clues -> all 4 edges OFF
    # - 3 clues adjacent to 0 / adjacent 3-3 / diagonal 3-3 / corner 3 / corner 1
    seed: list[tuple[int, int]] = []
    for r in range(rows):
        for c in range(cols):
            val = clues[r][c]
            if val is None:
                continue
            cid = r * cols + c
            e_top, e_bot, e_left, e_right = topo.cell_edges[cid]
            if val == 0:
                seed.extend([(e_top, OFF), (e_bot, OFF), (e_left, OFF), (e_right, OFF)])
            elif val == 3:
                # Corner 3 forces the two outer boundary edges ON!
                if r == 0 and c == 0:
                    seed.extend([(e_top, ON), (e_left, ON)])
                elif r == 0 and c == cols - 1:
                    seed.extend([(e_top, ON), (e_right, ON)])
                elif r == rows - 1 and c == 0:
                    seed.extend([(e_bot, ON), (e_left, ON)])
                elif r == rows - 1 and c == cols - 1:
                    seed.extend([(e_bot, ON), (e_right, ON)])
                # Adjacent 3-3 horizontal
                if c + 1 < cols and clues[r][c + 1] == 3:
                    e_r_right = topo.cell_edges[r * cols + (c + 1)][3]
                    seed.extend([(e_left, ON), (e_right, ON), (e_r_right, ON)])
                    if r > 0:
                        seed.append((topo.v_id(r - 1, c + 1), OFF))
                    if r + 1 < rows:
                        seed.append((topo.v_id(r + 1, c + 1), OFF))
                # Adjacent 3-3 vertical
                if r + 1 < rows and clues[r + 1][c] == 3:
                    e_b_bot = topo.cell_edges[(r + 1) * cols + c][1]
                    seed.extend([(e_top, ON), (e_bot, ON), (e_b_bot, ON)])
                    if c > 0:
                        seed.append((topo.h_id(r + 1, c - 1), OFF))
                    if c + 1 < cols:
                        seed.append((topo.h_id(r + 1, c + 1), OFF))
                # Diagonal 3-3 forces far corner edges of both 3s ON!
                if r + 1 < rows and c + 1 < cols and clues[r + 1][c + 1] == 3:
                    e2_t, e2_b, e2_l, e2_r = topo.cell_edges[(r + 1) * cols + (c + 1)]
                    seed.extend([(e_top, ON), (e_left, ON), (e2_b, ON), (e2_r, ON)])
                if r + 1 < rows and c - 1 >= 0 and clues[r + 1][c - 1] == 3:
                    e2_t, e2_b, e2_l, e2_r = topo.cell_edges[(r + 1) * cols + (c - 1)]
                    seed.extend([(e_top, ON), (e_right, ON), (e2_b, ON), (e2_l, ON)])
            elif val == 1:
                # Corner 1 cannot use either corner boundary edge
                if r == 0 and c == 0:
                    seed.extend([(e_top, OFF), (e_left, OFF)])
                elif r == 0 and c == cols - 1:
                    seed.extend([(e_top, OFF), (e_right, OFF)])
                elif r == rows - 1 and c == 0:
                    seed.extend([(e_bot, OFF), (e_left, OFF)])
                elif r == rows - 1 and c == cols - 1:
                    seed.extend([(e_bot, OFF), (e_right, OFF)])

    ok_init, done_init = assign_and_propagate(seed)
    if not ok_init:
        stats["solutionCount"] = 0
        stats["difficultyTier"] = "invalid"
        return [], stats

    def record_solution() -> None:
        final = [ON if x == ON else OFF for x in state]
        ok_s, _ = check_complete_solution(topo, clue_flat, final)
        if not ok_s:
            return
        sig = tuple(final)
        if sig not in seen_sigs:
            seen_sigs.add(sig)
            solutions.append(topo.edges_to_hv(final))

    def choose_branch_edge() -> int:
        """MRV heuristic: prefer UNK edges touching an active degree-1 vertex or tight clue cell."""
        best_e = -1
        best_score = -1
        for eid in range(topo.n_edges):
            if state[eid] != UNK:
                continue
            u, v = topo.edge_verts[eid]
            score = 0
            # Extending an existing open chain tip is highest leverage!
            if vert_on[u] == 1:
                score += 60 - vert_unk[u] * 10
            if vert_on[v] == 1:
                score += 60 - vert_unk[v] * 10
            if vert_on[u] == 1 and vert_on[v] == 1:
                score += 40
            for cid in topo.edge_cells[eid]:
                clue = clue_flat[cid]
                if clue is not None:
                    score += 35 - cell_unk[cid] * 6 + (10 if clue == 3 else 0)
            if score > best_score:
                best_score = score
                best_e = eid
        return best_e

    def search(already_closed: bool) -> None:
        if len(solutions) >= max_solutions or stats["nodeLimitHit"]:
            return
        if already_closed:
            record_solution()
            return
        # Check if any unknown edges remain
        branch_e = choose_branch_edge()
        if branch_e == -1:
            record_solution()
            return

        if stats["backtrackNodes"] >= max_nodes:
            stats["nodeLimitHit"] = True
            return
        stats["backtrackNodes"] += 1

        # Try ON first if extending a degree-1 vertex, else OFF/ON symmetrically
        u, v = topo.edge_verts[branch_e]
        order = (ON, OFF) if (vert_on[u] == 1 or vert_on[v] == 1) else (ON, OFF)
        for val in order:
            if len(solutions) >= max_solutions:
                return
            em, cm = len(edge_trail), len(chain_trail)
            ok, closed_now = assign_and_propagate([(branch_e, val)])
            if ok:
                search(closed_now)
            undo_to(em, cm)

    search(done_init)

    stats["solutionCount"] = len(solutions)
    if len(solutions) != 1:
        stats["difficultyTier"] = "invalid"
    elif stats["backtrackNodes"] == 0:
        stats["difficultyTier"] = "breezy"
    elif stats["backtrackNodes"] <= 8:
        stats["difficultyTier"] = "medium"
    else:
        stats["difficultyTier"] = "spicy"

    return solutions, stats


def verify_slitherlink_board(
    board: dict[str, Any],
    *,
    check_uniqueness: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    """Verify a Slitherlink board JSON object (clues, optional declared solutionEdges, strict uniqueness)."""
    errors: list[str] = []
    bid = board.get("id", "?")
    try:
        rows = int(board["rows"])
        cols = int(board["cols"])
        clues = parse_clues(board["clues"], rows=rows, cols=cols)
    except Exception as exc:
        return False, [f"{bid}: invalid clues/dimensions: {exc}"], {}

    topo = SlitherlinkTopology(rows, cols)
    clue_flat = [clues[r][c] for r in range(rows) for c in range(cols)]

    declared_hv = None
    if "solutionH" in board and "solutionV" in board:
        try:
            dec_state = topo.hv_to_edges({"h": board["solutionH"], "v": board["solutionV"]})
            ok_dec, dec_errs = check_complete_solution(topo, clue_flat, dec_state)
            if not ok_dec:
                errors.extend(f"{bid}: declared solutionH/V invalid: {e}" for e in dec_errs)
            else:
                declared_hv = topo.edges_to_hv(dec_state)
        except Exception as exc:
            errors.append(f"{bid}: malformed solutionH/solutionV: {exc}")
    elif "solutionEdges" in board and board["solutionEdges"] is not None:
        try:
            dec_state = topo.hv_to_edges(board["solutionEdges"])
            ok_dec, dec_errs = check_complete_solution(topo, clue_flat, dec_state)
            if not ok_dec:
                errors.extend(f"{bid}: declared solution invalid: {e}" for e in dec_errs)
            else:
                declared_hv = topo.edges_to_hv(dec_state)
        except Exception as exc:
            errors.append(f"{bid}: malformed solutionEdges: {exc}")

    if not check_uniqueness:
        return len(errors) == 0, errors, {"rows": rows, "cols": cols}

    sols, stats = solve_slitherlink(clues, max_solutions=2)
    if stats.get("nodeLimitHit"):
        errors.append(f"{bid}: solver hit node limit before proving uniqueness")
    if len(sols) != 1:
        errors.append(f"{bid}: non-unique Slitherlink board (solutionCount={len(sols)}, MUST be 1)")
    elif declared_hv is not None and sols[0] != declared_hv:
        errors.append(f"{bid}: declared solutionEdges does not match solver's unique loop")

    return len(errors) == 0, errors, stats


def verify_slitherlink_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    """Verify a multi-board or single-board SlitherlinkData pack JSON."""
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    tiers: list[str] = []
    for b in boards:
        ok, errs, st = verify_slitherlink_board(b, check_uniqueness=True)
        if not ok:
            all_errors.extend(errs)
        else:
            tiers.append(str(st.get("difficultyTier", "?")))
    return len(all_errors) == 0, all_errors, {"boards": len(boards), "tiers": tiers}


def _is_simply_connected_region(inside: set[tuple[int, int]], rows: int, cols: int) -> bool:
    """True iff `inside` is 4-connected AND its complement (outside + exterior border) is 4-connected."""
    if not inside:
        return False
    # 1. Check 4-connectivity of inside
    start = next(iter(inside))
    vis = {start}
    q = deque([start])
    while q:
        r, c = q.popleft()
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nb = (r + dr, c + dc)
            if nb in inside and nb not in vis:
                vis.add(nb)
                q.append(nb)
    if len(vis) != len(inside):
        return False

    # 2. Check no checkerboard pinch vertices (2x2 with diagonal inside & diagonal outside)
    for r in range(rows - 1):
        for c in range(cols - 1):
            a = (r, c) in inside
            b = (r, c + 1) in inside
            d = (r + 1, c) in inside
            e = (r + 1, c + 1) in inside
            if (a and e and not b and not d) or (b and d and not a and not e):
                return False

    # 3. Check 4-connectivity of complement padded by 1-cell exterior halo
    out_vis: set[tuple[int, int]] = {(-1, -1)}
    oq = deque([(-1, -1)])
    while oq:
        r, c = oq.popleft()
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nr, nc = r + dr, c + dc
            if -1 <= nr <= rows and -1 <= nc <= cols and (nr, nc) not in inside and (nr, nc) not in out_vis:
                out_vis.add((nr, nc))
                oq.append((nr, nc))

    expected_out = (rows + 2) * (cols + 2) - len(inside)
    return len(out_vis) == expected_out


def generate_slitherlink_board(
    rows: int = 5,
    cols: int = 5,
    *,
    seed: int = 2701,
    board_id: str = "sl-gen",
) -> dict[str, Any]:
    """Deterministically generate a certified unique single-loop Slitherlink board."""
    rng = random.Random(seed)
    topo = SlitherlinkTopology(rows, cols)

    for _attempt in range(120):
        # Grow a meandering simply-connected interior region covering 40-62% of cells
        target_sz = rng.randint(max(4, int(rows * cols * 0.40)), max(5, int(rows * cols * 0.62)))
        sr, sc = rng.randrange(rows), rng.randrange(cols)
        inside: set[tuple[int, int]] = {(sr, sc)}

        for _step in range(rows * cols * 4):
            if len(inside) >= target_sz:
                break
            cands = []
            for r, c in inside:
                for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < rows and 0 <= nc < cols and (nr, nc) not in inside:
                        cands.append((nr, nc))
            if not cands:
                break
            rng.shuffle(cands)
            for cand in cands:
                trial = inside | {cand}
                if _is_simply_connected_region(trial, rows, cols):
                    inside = trial
                    break
            else:
                break

        if len(inside) < max(4, int(rows * cols * 0.35)):
            continue

        # Extract exact boundary edges of `inside`
        state = [OFF] * topo.n_edges
        for r in range(rows + 1):
            for c in range(cols):
                above = (r - 1, c) in inside
                below = (r, c) in inside
                if above != below:
                    state[topo.h_id(r, c)] = ON
        for r in range(rows):
            for c in range(cols + 1):
                left = (r, c - 1) in inside
                right = (r, c) in inside
                if left != right:
                    state[topo.v_id(r, c)] = ON

        # Compute full clues grid
        clues: list[list[int | None]] = [
            [
                sum(1 for e in topo.cell_edges[r * cols + c] if state[e] == ON)
                for c in range(cols)
            ]
            for r in range(rows)
        ]

        sols, _ = solve_slitherlink(clues, max_solutions=2)
        if len(sols) != 1:
            continue

        # Greedily prune clues to crisp editorial sparsity while preserving strict uniqueness!
        coords = [(r, c) for r in range(rows) for c in range(cols)]
        rng.shuffle(coords)
        for r, c in coords:
            saved = clues[r][c]
            clues[r][c] = None
            s_check, st_check = solve_slitherlink(clues, max_solutions=2, max_nodes=8000)
            if len(s_check) != 1 or st_check.get("nodeLimitHit"):
                clues[r][c] = saved

        sols_final, stats_final = solve_slitherlink(clues, max_solutions=2)
        if len(sols_final) == 1:
            clue_strs = ["".join("." if v is None else str(v) for v in row) for row in clues]
            return {
                "id": board_id,
                "rows": rows,
                "cols": cols,
                "difficulty": stats_final["difficultyTier"],
                "clues": clue_strs,
                "solutionEdges": sols_final[0],
                "verification": stats_final,
            }

    raise RuntimeError(f"Failed to synthesize unique {rows}x{cols} Slitherlink board")


def run_self_test() -> None:
    """Built-in positive & 4-way poison mutation tests proving Slitherlink solver rigor."""
    # 1. Generate & verify clean 5x5 and 6x6 unique boards
    b5 = generate_slitherlink_board(5, 5, seed=2701, board_id="sl-selftest-5x5")
    ok5, errs5, st5 = verify_slitherlink_board(b5, check_uniqueness=True)
    assert ok5, f"Clean 5x5 Slitherlink failed: {errs5}"

    b6 = generate_slitherlink_board(6, 6, seed=2702, board_id="sl-selftest-6x6")
    ok6, errs6, st6 = verify_slitherlink_board(b6, check_uniqueness=True)
    assert ok6, f"Clean 6x6 Slitherlink failed: {errs6}"

    # 2. Poison A: Under-constrained (clear half the clues -> solutionCount >= 2)
    poison_ambig = json.loads(json.dumps(b5))
    poison_ambig["clues"] = ["....."] * 5
    poison_ambig.pop("solutionEdges", None)
    ok_a, errs_a, st_a = verify_slitherlink_board(poison_ambig, check_uniqueness=True)
    assert not ok_a and st_a["solutionCount"] >= 2, f"Failed to reject ambiguous Slitherlink! {st_a}"

    # 3. Poison B: Contradictory (force a cell clue to impossible conflict -> solutionCount == 0)
    poison_contra = json.loads(json.dumps(b5))
    # Two adjacent 3s next to a 0 in a 2x2 is impossible; even simpler, force 4 adjacent 3s around one vertex!
    poison_contra["clues"] = [
        "33...",
        "33...",
        ".....",
        ".....",
        ".....",
    ]
    poison_contra.pop("solutionEdges", None)
    ok_b, errs_b, st_b = verify_slitherlink_board(poison_contra, check_uniqueness=True)
    assert not ok_b and st_b["solutionCount"] == 0, f"Failed to reject contradictory Slitherlink! {st_b}"

    # 4. Poison C: Two disconnected 1x1 loops declared as solution (violates single closed loop!)
    topo = SlitherlinkTopology(3, 3)
    two_loops = [OFF] * topo.n_edges
    for cid in (0, 8):  # Top-left cell (0,0) and bottom-right cell (2,2)
        for e in topo.cell_edges[cid]:
            two_loops[e] = ON
    clue_2loop: list[int | None] = [None] * 9
    ok_c, errs_c = check_complete_solution(topo, clue_2loop, two_loops)
    assert not ok_c and any("Multiple disconnected loops" in e for e in errs_c), (
        f"Failed to reject disconnected 2-loop! errs={errs_c}"
    )

    # 5. Poison D: Degree-3 branching T-junction declared as solution!
    branch_state = [OFF] * topo.n_edges
    for e in topo.cell_edges[0]:
        branch_state[e] = ON
    branch_state[topo.h_id(0, 1)] = ON  # Adds degree 3 at vertex (0,1)!
    ok_d, errs_d = check_complete_solution(topo, clue_2loop, branch_state)
    assert not ok_d and any("invalid degree" in e for e in errs_d), (
        f"Failed to reject degree-3 T-junction! errs={errs_d}"
    )

    print(
        "[PASS] solve_slitherlink.py self-test:\n"
        f"  - Clean 5x5 board: solutionCount=1, clues={st5['clueCount']}, backtracks={st5['backtrackNodes']}, tier={st5['difficultyTier']}\n"
        f"  - Clean 6x6 board: solutionCount=1, clues={st6['clueCount']}, backtracks={st6['backtrackNodes']}, tier={st6['difficultyTier']}\n"
        f"  - Poison A (Ambiguous) REJECTED: solutionCount={st_a['solutionCount']}\n"
        f"  - Poison B (Contradictory 2x2 of 3s) REJECTED: solutionCount={st_b['solutionCount']}\n"
        f"  - Poison C (Two Disconnected Loops) REJECTED: {errs_c[0]}\n"
        f"  - Poison D (Degree-3 T-Junction) REJECTED: {errs_d[0]}"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Slitherlink (Brass Filigree) Solver & Verifier")
    parser.add_argument("file", nargs="?", help="Slitherlink pack/board JSON file to verify")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0

    if not args.file:
        parser.error("Provide a Slitherlink JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, stats = verify_slitherlink_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {stats}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
