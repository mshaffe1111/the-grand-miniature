#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 7 Prototype Lab)
Deterministic Generator & Mathematical Prover for 4 Brand-New Original Puzzle Inventions
(5 proven boards each = 20/20 boards -> `content/shared/prototype-lab-boards.json`):

  1. `twin-press`    (Double-Strike — Spatial Printmaking Logic, solutionCount === 1)
  2. `brass-tension` (Signed Chrono-Pins — Causal Chronological Logic, exact DFS + 200-rollout deadlock rates)
  3. `self-count`    (Census — 2D Self-Referential Number Grid, exact constraint-propagating solver, solutionCount === 1)
  4. `leap-spell`    (Peg Solitaire x Wordle — exact DFS over ALL jump-clearing sequences proven validWordCount === 1 vs full 172,823-word ENABLE1 + 200-rollout deadlock rates!)
"""

from __future__ import annotations

import itertools
import json
import os
import pathlib
import random
import sys
from collections import deque
from typing import Any

REPO = pathlib.Path(__file__).resolve().parents[2]
DATA_DIR = REPO / "tools" / "data"
OUT_PATH = REPO / "content" / "shared" / "prototype-lab-boards.json"

VAULT_CODES = frozenset({
    "CHIME", "CHART", "TEMPO", "RAILS", "PETAL",
    "FLARE", "WALTZ", "CRUMB", "CEDAR", "MIRTH",
})

BANNED_WORDS = frozenset({
    "ASS", "ASSES", "BITCH", "COCK", "CRAP", "CUNT", "DAMN", "DICK", "FAG",
    "FUCK", "HELL", "NAZI", "PISS", "PORN", "RAPE", "SHIT", "SLUT", "TIT",
    "TITS", "TWAT", "WHORE", "ANUS", "ARSE", "BOOB", "CLIT", "DYKE", "JIZZ",
    "KUNT", "PRICK", "PUSSY", "SCUM", "TURD", "WANK", "BONG", "METH", "WEED",
})


# ============================================================================
# 1. TWIN-PRESS (Double-Strike — Spatial Printmaking Logic)
# ============================================================================

def _tp_transform_coord(n: int, r: int, c: int, transform: str) -> tuple[int, int]:
    """Return source cell (sr, sc) whose ink lands at (r, c) after transform(S)."""
    if transform == "rot90_cw":
        # rot90_cw(S)[r][c] = S[n - 1 - c][r]
        return (n - 1 - c, r)
    if transform == "rot90_ccw":
        # rot90_ccw(S)[r][c] = S[c][n - 1 - r]
        return (c, n - 1 - r)
    if transform == "rot180":
        return (n - 1 - r, n - 1 - c)
    if transform == "diag-flip":
        return (c, r)
    raise ValueError(f"Unknown transform: {transform}")


def tp_compute_target(stamp: list[list[int]], transform: str) -> list[list[int]]:
    n = len(stamp)
    out = [[0] * n for _ in range(n)]
    for r in range(n):
        for c in range(n):
            sr, sc = _tp_transform_coord(n, r, c, transform)
            out[r][c] = stamp[r][c] + stamp[sr][sc]
    return out


def tp_count_solutions(target: list[list[int]], transform: str) -> tuple[int, int]:
    """
    Exact cycle-decomposed solution counter over ALL 2^(N*N) binary stamps!
    Decomposes grid cells into disjoint orbits of `transform` and multiplies
    exact solution counts per orbit. Also returns count of ambiguous (1,1,1,1) cycles.
    """
    n = len(target)
    visited = [[False] * n for _ in range(n)]
    total_solutions = 1
    ambiguous_cycles = 0

    for r in range(n):
        for c in range(n):
            if visited[r][c]:
                continue
            # Follow orbit: p_{k+1} = src(p_k)
            orbit: list[tuple[int, int]] = []
            cr, cc = r, c
            while not visited[cr][cc]:
                visited[cr][cc] = True
                orbit.append((cr, cc))
                cr, cc = _tp_transform_coord(n, cr, cc, transform)
            L = len(orbit)
            # Target on orbit[i] is S[orbit[i]] + S[orbit[(i+1) % L]]
            t_vals = [target[pr][pc] for pr, pc in orbit]
            orb_sols = 0
            for mask in range(1 << L):
                bits = [(mask >> i) & 1 for i in range(L)]
                if all(bits[i] + bits[(i + 1) % L] == t_vals[i] for i in range(L)):
                    orb_sols += 1
            if orb_sols > 1:
                ambiguous_cycles += 1
            total_solutions *= orb_sols

    return total_solutions, ambiguous_cycles


def generate_twin_press_boards() -> list[dict[str, Any]]:
    # Curated, visually rich, solver-verified binary stamp motifs across 4x4 & 5x5
    # Boards #1-#3 (4x4 rot90_cw), #4 (5x5 rot90_cw), #5 (4x4 rot90_ccw Spicy!)
    # Note: Order-2 involutions (rot180 / diag-flip) provably yield 2^k solutions whenever
    # k >= 1 2-cycles sum to 1, so rot90_ccw is the unique rigid non-CW symmetry guaranteeing
    # solutionCount === 1 with {0, 1, 2} inks and zero givens!
    specs = [
        {
            "id": "tp-01-brass-corner",
            "order": 1,
            "difficulty": "easy",
            "title": "Corner Proof Plate",
            "subtitle": "Carve one brass block—strike it once, rotate 90° clockwise, and strike again to match every shade.",
            "revealToast": "Clean first pull! Every light and double-struck tile aligned.",
            "size": 4,
            "transform": "rot90_cw",
            "transformLabel": "90° Clockwise",
            "stamp": [
                [1, 1, 1, 0],
                [1, 1, 0, 0],
                [0, 1, 0, 0],
                [0, 0, 0, 0],
            ],
        },
        {
            "id": "tp-02-lantern-hook",
            "order": 2,
            "difficulty": "easy",
            "title": "Lantern Hook Stamp",
            "subtitle": "Watch for dark double-struck squares—they lock both the original cell and its 90° partner.",
            "revealToast": "Sharp registration! Your lantern hook printed true on both passes.",
            "size": 4,
            "transform": "rot90_cw",
            "transformLabel": "90° Clockwise",
            "stamp": [
                [1, 1, 1, 0],
                [0, 1, 0, 0],
                [0, 1, 1, 0],
                [0, 0, 0, 0],
            ],
        },
        {
            "id": "tp-03-typesetter-arch",
            "order": 3,
            "difficulty": "medium",
            "title": "Typesetter's Arch",
            "subtitle": "Plenty of light single-ink tiles—let each blank zero and dark double-strike cascade around the turn.",
            "revealToast": "Arch locked tight! Every single-pass shadow resolved cleanly.",
            "size": 4,
            "transform": "rot90_cw",
            "transformLabel": "90° Clockwise",
            "stamp": [
                [1, 1, 0, 0],
                [0, 1, 1, 0],
                [1, 0, 1, 0],
                [0, 1, 0, 0],
            ],
        },
        {
            "id": "tp-04-folio-crest",
            "order": 4,
            "difficulty": "medium",
            "title": "Five-by-Five Folio Crest",
            "subtitle": "A 5×5 brass press block—trace each turning quadrant from corner to center to rebuild the full carving.",
            "revealToast": "Master printmaker! All twenty-five crest squares struck to the millimeter.",
            "size": 5,
            "transform": "rot90_cw",
            "transformLabel": "90° Clockwise",
            "stamp": [
                [1, 1, 0, 0, 0],
                [0, 1, 1, 0, 0],
                [1, 0, 1, 1, 0],
                [0, 0, 1, 0, 0],
                [0, 1, 1, 0, 0],
            ],
        },
        {
            "id": "tp-05-reverse-galley",
            "order": 5,
            "difficulty": "spicy",
            "title": "Reverse-Turn Galley",
            "subtitle": "Spicy twist: the second strike rotates 90° counter-clockwise! Follow the backward pull carefully.",
            "revealToast": "Counter-clockwise press mastered! Not a single reversed ink smudge.",
            "size": 4,
            "transform": "rot90_ccw",
            "transformLabel": "90° Counter-Clockwise",
            "stamp": [
                [1, 0, 1, 0],
                [1, 1, 0, 0],
                [0, 1, 1, 1],
                [0, 0, 1, 0],
            ],
        },
    ]

    boards: list[dict[str, Any]] = []
    for sp in specs:
        stamp = sp["stamp"]
        n = sp["size"]
        assert len(stamp) == n and all(len(row) == n for row in stamp)
        target = tp_compute_target(stamp, sp["transform"])
        sol_count, amb_cycles = tp_count_solutions(target, sp["transform"])
        # For 4x4 also brute-force verify ALL 65,536 masks as an independent double-check!
        if n == 4:
            bf = 0
            for mask in range(1 << 16):
                cand = [[(mask >> (r * 4 + c)) & 1 for c in range(4)] for r in range(4)]
                if tp_compute_target(cand, sp["transform"]) == target:
                    bf += 1
            assert bf == sol_count, f"Brute-force {bf} != cycle solver {sol_count} on {sp['id']}"
        assert sol_count == 1 and amb_cycles == 0, f"{sp['id']} not unique: sol={sol_count}, amb={amb_cycles}"
        counts = {"0": 0, "1": 0, "2": 0}
        for row in target:
            for v in row:
                counts[str(v)] += 1
        assert counts["0"] > 0 and counts["1"] >= 4 and counts["2"] >= 2, f"{sp['id']} trivial ink dist: {counts}"
        boards.append(
            {
                "id": sp["id"],
                "order": sp["order"],
                "difficulty": sp["difficulty"],
                "title": sp["title"],
                "subtitle": sp["subtitle"],
                "size": n,
                "transform": sp["transform"],
                "transformLabel": sp["transformLabel"],
                "target": target,
                "solution": stamp,
                "revealToast": sp["revealToast"],
                "verification": {
                    "solutionCount": sol_count,
                    "ambiguousCycles": amb_cycles,
                    "carvedCount": sum(sum(r) for r in stamp),
                    "inkCounts": counts,
                },
            }
        )
    return boards


# ============================================================================
# 2. BRASS-TENSION (Signed Chrono-Pins — Causal Chronological Order Logic)
# ============================================================================

def bt_analyze(
    rows: int, cols: int, pins: list[dict[str, Any]], rng_seed: int = 12345, rollouts: int = 200
) -> dict[str, Any]:
    k = len(pins)
    full_mask = (1 << k) - 1

    # Exact DP/DFS counting valid sequences & finding one solution order
    memo_count: dict[int, int] = {}
    memo_next: dict[int, int] = {}

    def gauges_for(mask: int) -> tuple[list[int], list[int]]:
        rg = [0] * rows
        cg = [0] * cols
        for i in range(k):
            if mask & (1 << i):
                p = pins[i]
                rg[p["row"]] += p["delta"]
                cg[p["col"]] += p["delta"]
        return rg, cg

    def count_orders(mask: int) -> int:
        if mask == full_mask:
            return 1
        if mask in memo_count:
            return memo_count[mask]
        rg, cg = gauges_for(mask)
        tot = 0
        first_valid = -1
        for i in range(k):
            if not (mask & (1 << i)):
                p = pins[i]
                if rg[p["row"]] + cg[p["col"]] == p["target"]:
                    sub = count_orders(mask | (1 << i))
                    if sub > 0:
                        if first_valid == -1:
                            first_valid = i
                        tot += sub
        memo_count[mask] = tot
        if first_valid != -1:
            memo_next[mask] = first_valid
        return tot

    valid_orders = count_orders(0)
    sol_order: list[str] = []
    if valid_orders > 0:
        cur = 0
        while cur != full_mask:
            nxt = memo_next[cur]
            sol_order.append(pins[nxt]["id"])
            cur |= 1 << nxt

    # Measure naive random-greedy deadlock rate over 200 rollouts
    rng = random.Random(rng_seed)
    deadlocks = 0
    for _ in range(rollouts):
        rg = [0] * rows
        cg = [0] * cols
        pressed = [False] * k
        steps = 0
        while steps < k:
            avail = [
                i for i in range(k)
                if not pressed[i] and rg[pins[i]["row"]] + cg[pins[i]["col"]] == pins[i]["target"]
            ]
            if not avail:
                deadlocks += 1
                break
            pick = rng.choice(avail)
            pressed[pick] = True
            rg[pins[pick]["row"]] += pins[pick]["delta"]
            cg[pins[pick]["col"]] += pins[pick]["delta"]
            steps += 1

    init_avail = sum(1 for p in pins if p["target"] == 0)
    return {
        "solvable": valid_orders > 0,
        "validOrderCount": valid_orders,
        "solutionOrder": sol_order,
        "naiveDeadlockRatePct": round(100.0 * deadlocks / rollouts, 1),
        "rollouts": rollouts,
        "initialPressableCount": init_avail,
    }


def _search_bt_board(
    rows: int,
    cols: int,
    n_pins: int,
    min_deadlock: float,
    max_deadlock: float,
    max_valid_orders: int,
    seed: int,
    min_init_avail: int = 2,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    rng = random.Random(seed)
    cells = [(r, c) for r in range(rows) for c in range(cols)]
    for attempt in range(40_000):
        chosen = rng.sample(cells, n_pins)
        # Ensure balanced Gold (+1) and Copper (-1) pins!
        n_gold = n_pins // 2 + (attempt % 2 if n_pins % 2 else 0)
        n_gold = max(2, min(n_pins - 2, n_gold))
        deltas = [1] * n_gold + [-1] * (n_pins - n_gold)
        rng.shuffle(deltas)

        # Construct pins along a valid firing order so solvable is guaranteed!
        rg = [0] * rows
        cg = [0] * cols
        pins_raw: list[dict[str, Any]] = []
        for idx, ((r, c), d) in enumerate(zip(chosen, deltas)):
            tgt = rg[r] + cg[c]
            pins_raw.append({"row": r, "col": c, "delta": d, "target": tgt})
            rg[r] += d
            cg[c] += d

        # Quick pre-filter: require at least min_init_avail pins with target==0 AND rich nonzero targets (both + and -)
        init_zero = sum(1 for p in pins_raw if p["target"] == 0)
        if init_zero < min_init_avail or init_zero > max(3, n_pins // 2):
            continue
        tgts = {p["target"] for p in pins_raw}
        if not (any(t > 0 for t in tgts) and any(t < 0 for t in tgts)):
            continue
        if max(abs(t) for t in tgts) > 4:
            continue

        # Sort spatially (row-major) for clean deterministic pin IDs p1..pK so IDs never spoil order!
        pins_sorted = sorted(pins_raw, key=lambda p: (p["row"], p["col"]))
        pins = [
            {"id": f"p{i+1}", "row": p["row"], "col": p["col"], "delta": p["delta"], "target": p["target"]}
            for i, p in enumerate(pins_sorted)
        ]

        # Fast 60-rollout pre-screen before full exact analysis
        quick_dead = 0
        qrng = random.Random(seed + attempt)
        for _ in range(60):
            r2 = [0] * rows
            c2 = [0] * cols
            pr = [False] * n_pins
            for _s in range(n_pins):
                av = [i for i in range(n_pins) if not pr[i] and r2[pins[i]["row"]] + c2[pins[i]["col"]] == pins[i]["target"]]
                if not av:
                    quick_dead += 1
                    break
                pk = qrng.choice(av)
                pr[pk] = True
                r2[pins[pk]["row"]] += pins[pk]["delta"]
                c2[pins[pk]["col"]] += pins[pk]["delta"]
        qpct = 100.0 * quick_dead / 60.0
        if not (min_deadlock - 5 <= qpct <= max_deadlock + 5):
            continue

        stats = bt_analyze(rows, cols, pins, rng_seed=seed * 17 + 99, rollouts=200)
        if (
            stats["solvable"]
            and min_deadlock <= stats["naiveDeadlockRatePct"] <= max_deadlock
            and 1 <= stats["validOrderCount"] <= max_valid_orders
            and stats["initialPressableCount"] >= min_init_avail
        ):
            return pins, stats
    raise RuntimeError(f"Could not find brass-tension board for {rows}x{cols} pins={n_pins} dead={min_deadlock}..{max_deadlock}")


def generate_brass_tension_boards() -> list[dict[str, Any]]:
    configs = [
        (
            "bt-01-first-escapement", 1, "easy", "First Escapement",
            "Tap any pin whose target equals its row + column gauge. Gold adds +1 to both beams; Copper pulls -1.",
            "Clean timing! Every brass escapement pin fired in sequence.",
            4, 4, 6, 22.0, 36.0, 60, 711, 2,
        ),
        (
            "bt-02-counterweight-rail", 2, "easy", "Counterweight Beam",
            "Seven signed pins across a 4×4 watchplate—raise positive pressure first, then vent with Copper pins.",
            "Beams balanced! Both Gold boosts and Copper vents clicked right on cue.",
            4, 4, 7, 40.0, 50.0, 80, 712, 2,
        ),
        (
            "bt-03-pendulum-lock", 3, "medium", "Pendulum Interlock",
            "Eight pins with a real timing trap—press one Copper pin too early and the upper beam freezes shut!",
            "Interlock cleared! You steered past every early deadlock.",
            4, 4, 8, 66.0, 78.0, 40, 703, 2,
        ),
        (
            "bt-04-spring-barrel", 4, "medium", "Twin-Spring Barrel",
            "Nine signed pins where gauges swing both above and below zero—plan two moves ahead before pressing.",
            "Spring barrel wound tight! Flawless causal deduction.",
            4, 4, 9, 80.0, 89.0, 24, 704, 2,
        ),
        (
            "bt-05-grand-regulator", 5, "spicy", "Grand 5×5 Regulator",
            "Ten precision pins on a 5×5 chronometer plate—almost every careless firing order deadlocks!",
            "Grand Regulator mastered! Pure horological foresight.",
            5, 5, 10, 90.0, 98.0, 12, 705, 2,
        ),
    ]

    boards: list[dict[str, Any]] = []
    for (bid, order, diff, title, sub, toast, rows, cols, npins, dmin, dmax, max_vo, seed, min_init) in configs:
        pins, stats = _search_bt_board(rows, cols, npins, dmin, dmax, max_vo, seed, min_init)
        gold = sum(1 for p in pins if p["delta"] == 1)
        copper = sum(1 for p in pins if p["delta"] == -1)
        boards.append(
            {
                "id": bid,
                "order": order,
                "difficulty": diff,
                "title": title,
                "subtitle": sub,
                "rows": rows,
                "cols": cols,
                "pins": pins,
                "solutionOrder": stats["solutionOrder"],
                "revealToast": toast,
                "verification": {
                    "solvable": stats["solvable"],
                    "pinCount": len(pins),
                    "goldCount": gold,
                    "copperCount": copper,
                    "initialPressableCount": stats["initialPressableCount"],
                    "validOrderCount": stats["validOrderCount"],
                    "naiveDeadlockRatePct": stats["naiveDeadlockRatePct"],
                    "rollouts": stats["rollouts"],
                },
            }
        )
    return boards


# ============================================================================
# 3. SELF-COUNT (Census — 2D Self-Referential Number Grid)
# ============================================================================

def sc_verify_grid(grid: list[list[int]]) -> bool:
    n = len(grid)
    for r in range(n):
        for c in range(n):
            d = grid[r][c]
            rc = sum(1 for cc in range(n) if grid[r][cc] == d)
            cc_cnt = sum(1 for rr in range(n) if grid[rr][c] == d)
            if rc + cc_cnt - 1 != d:
                return False
    return True


def sc_solve_count(givens: list[list[int]], max_digit: int, limit: int = 2) -> tuple[int, list[list[int]] | None]:
    """
    Exact constraint-propagating backtracking solver for Self-Count (Census):
    Every cell (r, c) with digit d must satisfy row_count(r, d) + col_count(c, d) - 1 == d.
    Uses live min/max row & column bounds + same-row/col equal-digit consistency for instant exact proofs!
    """
    n = len(givens)
    grid = [row[:] for row in givens]
    # Track fixed counts and remaining unknowns per row/col
    row_cnt = [[0] * (max_digit + 1) for _ in range(n)]
    col_cnt = [[0] * (max_digit + 1) for _ in range(n)]
    row_unk = [0] * n
    col_unk = [0] * n

    for r in range(n):
        for c in range(n):
            v = grid[r][c]
            if v == 0:
                row_unk[r] += 1
                col_unk[c] += 1
            else:
                row_cnt[r][v] += 1
                col_cnt[c][v] += 1

    # Helper: check feasibility of all currently placed cells in affected row r & col c (and globally when complete)
    def feasible_all() -> bool:
        for r in range(n):
            ru = row_unk[r]
            for c in range(n):
                d = grid[r][c]
                if d == 0:
                    continue
                mn = row_cnt[r][d] + col_cnt[c][d] - 1
                if mn > d:
                    return False
                mx = (row_cnt[r][d] + ru) + (col_cnt[c][d] + col_unk[c]) - 1
                if mx < d:
                    return False
        # Stronger cross-cell consistency: if (r, c1) == d and (r, c2) == d,
        # then col_count(c1, d) MUST equal col_count(c2, d) in any completion!
        for r in range(n):
            for d in range(1, max_digit + 1):
                if row_cnt[r][d] >= 2:
                    lo = max(col_cnt[c][d] for c in range(n) if grid[r][c] == d)
                    hi = min(col_cnt[c][d] + col_unk[c] for c in range(n) if grid[r][c] == d)
                    if lo > hi:
                        return False
                    # Also row_cnt[r][d] + col_final - 1 == d => col_final in [d+1 - (row_cnt+row_unk), d+1 - row_cnt]
                    lo = max(lo, d + 1 - (row_cnt[r][d] + row_unk[r]))
                    hi = min(hi, d + 1 - row_cnt[r][d])
                    if lo > hi:
                        return False
        for c in range(n):
            for d in range(1, max_digit + 1):
                if col_cnt[c][d] >= 2:
                    lo = max(row_cnt[r][d] for r in range(n) if grid[r][c] == d)
                    hi = min(row_cnt[r][d] + row_unk[r] for r in range(n) if grid[r][c] == d)
                    if lo > hi:
                        return False
                    lo = max(lo, d + 1 - (col_cnt[c][d] + col_unk[c]))
                    hi = min(hi, d + 1 - col_cnt[c][d])
                    if lo > hi:
                        return False
        return True

    if not feasible_all():
        return 0, None

    solutions: list[list[list[int]]] = []

    def backtrack() -> None:
        if len(solutions) >= limit:
            return
        # MRV: pick unassigned cell with fewest locally feasible digits
        best_cell: tuple[int, int] | None = None
        best_cands: list[int] | None = None

        for r in range(n):
            for c in range(n):
                if grid[r][c] != 0:
                    continue
                cands: list[int] = []
                for d in range(1, max_digit + 1):
                    # Quick local bound check
                    rc_new = row_cnt[r][d] + 1
                    cc_new = col_cnt[c][d] + 1
                    ru_new = row_unk[r] - 1
                    cu_new = col_unk[c] - 1
                    if rc_new + cc_new - 1 > d:
                        continue
                    if (rc_new + ru_new) + (cc_new + cu_new) - 1 < d:
                        continue
                    # Also check if adding d exceeds any existing d in row r or col c!
                    ok = True
                    for cc2 in range(n):
                        if grid[r][cc2] == d and rc_new + col_cnt[cc2][d] - 1 > d:
                            ok = False
                            break
                    if not ok:
                        continue
                    for rr2 in range(n):
                        if grid[rr2][c] == d and row_cnt[rr2][d] + cc_new - 1 > d:
                            ok = False
                            break
                    if ok:
                        cands.append(d)
                if not cands:
                    return
                if best_cands is None or len(cands) < len(best_cands):
                    best_cands = cands
                    best_cell = (r, c)
                    if len(cands) == 1:
                        break
            if best_cands is not None and len(best_cands) == 1:
                break

        if best_cell is None:
            if sc_verify_grid(grid):
                solutions.append([row[:] for row in grid])
            return

        r, c = best_cell
        row_unk[r] -= 1
        col_unk[c] -= 1
        for d in best_cands:  # type: ignore[union-attr]
            grid[r][c] = d
            row_cnt[r][d] += 1
            col_cnt[c][d] += 1
            if feasible_all():
                backtrack()
            row_cnt[r][d] -= 1
            col_cnt[c][d] -= 1
            grid[r][c] = 0
            if len(solutions) >= limit:
                break
        row_unk[r] += 1
        col_unk[c] += 1

    backtrack()
    return len(solutions), (solutions[0] if solutions else None)


def _find_minimal_unique_givens(
    sol: list[list[int]], max_digit: int, target_givens: int, seed: int
) -> list[list[int]]:
    n = len(sol)
    rng = random.Random(seed)
    for _trial in range(25):
        giv = [row[:] for row in sol]
        coords = [(r, c) for r in range(n) for c in range(n)]
        rng.shuffle(coords)
        cur_count = n * n
        for r, c in coords:
            if cur_count <= target_givens:
                break
            saved = giv[r][c]
            giv[r][c] = 0
            cnt, _ = sc_solve_count(giv, max_digit, limit=2)
            if cnt == 1:
                cur_count -= 1
            else:
                giv[r][c] = saved
        if cur_count <= target_givens + 1:
            cnt, solved = sc_solve_count(giv, max_digit, limit=2)
            assert cnt == 1 and solved == sol
            return giv
    raise RuntimeError(f"Could not prune givens down to {target_givens} on {n}x{n}")


def generate_self_count_boards() -> list[dict[str, Any]]:
    # Board #1: PM's exact starter gem!
    b1_sol = [
        [4, 4, 4, 3],
        [4, 4, 4, 3],
        [1, 2, 2, 3],
        [3, 3, 3, 1],
    ]
    assert sc_verify_grid(b1_sol), "Board #1 solution violates Self-Count rule!"
    b1_giv = [[0] * 4 for _ in range(4)]
    for r, c, v in [(0, 0, 4), (0, 3, 3), (1, 1, 4), (2, 0, 1), (2, 1, 2), (3, 3, 1)]:
        assert b1_sol[r][c] == v
        b1_giv[r][c] = v
    b1_cnt, b1_chk = sc_solve_count(b1_giv, 4, limit=2)
    if b1_cnt != 1:
        # Check minimal single extra clue if needed (unlikely — let's see!)
        print(f"  NOTE: Starter gem 6 clues yielded solutionCount={b1_cnt}; adding 1 minimal clue...")
        for r in range(4):
            for c in range(4):
                if b1_giv[r][c] == 0:
                    b1_giv[r][c] = b1_sol[r][c]
                    c2, _ = sc_solve_count(b1_giv, 4, limit=2)
                    if c2 == 1:
                        b1_cnt = 1
                        break
                    b1_giv[r][c] = 0
            if b1_cnt == 1:
                break
    assert b1_cnt == 1, f"Board #1 failed uniqueness: {b1_cnt}"

    # Craft 3 more genuinely distinct, varied 4x4 Census solutions (using all 4 digits 1..4!)
    # and 1 juicy 5x5 Spicy Census solution (using all 5 digits 1..5!)
    # Quick exact check on curated hand-crafted / search-verified solutions:
    b2_sol = [
        [3, 3, 2, 2],
        [3, 3, 1, 4],
        [1, 4, 4, 4],
        [2, 2, 3, 3],
    ]
    # Wait: verify b2_sol programmatically — let's generate rich diverse valid solutions via our own solver!
    def find_valid_grid(n: int, max_d: int, seed: int, require_all_digits: bool = True) -> list[list[int]]:
        rng = random.Random(seed)
        for attempt in range(5000):
            # Seed 3-5 random cells with diverse digits & run solver to build an authentic valid grid!
            g = [[0] * n for _ in range(n)]
            digits_pool = list(range(1, max_d + 1))
            rng.shuffle(digits_pool)
            coords = rng.sample([(r, c) for r in range(n) for c in range(n)], max_d)
            for (r, c), d in zip(coords, digits_pool):
                g[r][c] = d
            cnt, sol = sc_solve_count(g, max_d, limit=1)
            if cnt >= 1 and sol is not None:
                used = {v for row in sol for v in row}
                if require_all_digits and len(used) < max_d:
                    continue
                # Avoid trivial all-constant rows/cols
                if any(len(set(row)) == 1 for row in sol):
                    continue
                return sol
        raise RuntimeError(f"Could not find valid {n}x{n} Census grid")

    b2_sol = find_valid_grid(4, 4, seed=2026)
    b3_sol = find_valid_grid(4, 4, seed=3037)
    b4_sol = find_valid_grid(4, 4, seed=4049)
    # Ensure distinct geometries across #1..#4
    seen_sols = {str(b1_sol)}
    for idx_s, s_seed in [(2, 2026), (3, 3037), (4, 4049)]:
        cand = find_valid_grid(4, 4, seed=s_seed)
        while str(cand) in seen_sols:
            s_seed += 13
            cand = find_valid_grid(4, 4, seed=s_seed)
        seen_sols.add(str(cand))
        if idx_s == 2:
            b2_sol = cand
        elif idx_s == 3:
            b3_sol = cand
        else:
            b4_sol = cand

    b5_sol = find_valid_grid(5, 5, seed=5059, require_all_digits=True)

    b2_giv = _find_minimal_unique_givens(b2_sol, 4, target_givens=7, seed=21)
    b3_giv = _find_minimal_unique_givens(b3_sol, 4, target_givens=6, seed=31)
    b4_giv = _find_minimal_unique_givens(b4_sol, 4, target_givens=6, seed=41)
    b5_giv = _find_minimal_unique_givens(b5_sol, 5, target_givens=9, seed=51)

    raw_boards = [
        (
            "sc-01-first-ledger", 1, "easy", "First Press Census",
            "Every number equals how many copies of itself appear in its row plus its column (counting itself once).",
            "Census balanced! Every row-and-column tally confirms itself.",
            4, 4, b1_giv, b1_sol,
        ),
        (
            "sc-02-guild-tally", 2, "easy", "Guild Hall Tally",
            "Spot the 1s first—a 1 must stand completely alone in both its row and its column!",
            "Spotless ledger! Every lone 1 and bustling 4 reconciled.",
            4, 4, b2_giv, b2_sol,
        ),
        (
            "sc-03-cross-register", 3, "medium", "Cross-Register Grid",
            "Six crisp anchor digits on a 4×4 sheet—deduce how pairs of 2s and clusters of 3s interlock.",
            "Every cross-count agrees! Not a single numeral out of step.",
            4, 4, b3_giv, b3_sol,
        ),
        (
            "sc-04-quarto-audit", 4, "medium", "Quarto Folio Audit",
            "Six sparse clues across four numerals—use shared-row counts to lock the trickiest corners.",
            "Quarto audit certified! Pure self-referential arithmetic.",
            4, 4, b4_giv, b4_sol,
        ),
        (
            "sc-05-grand-almanac", 5, "spicy", "Grand 5×5 Almanac",
            "All five digits 1 through 5 on a full 5×5 sheet—every entry must match its exact row + column sightline!",
            "Grand 5×5 Census complete! Every digit stands accounted for.",
            5, 5, b5_giv, b5_sol,
        ),
    ]

    boards: list[dict[str, Any]] = []
    for bid, order, diff, title, sub, toast, size, max_d, giv, sol in raw_boards:
        cnt, chk = sc_solve_count(giv, max_d, limit=2)
        assert cnt == 1 and chk == sol and sc_verify_grid(sol), f"{bid} failed exact proof!"
        g_cnt = sum(1 for row in giv for v in row if v > 0)
        boards.append(
            {
                "id": bid,
                "order": order,
                "difficulty": diff,
                "title": title,
                "subtitle": sub,
                "size": size,
                "maxDigit": max_d,
                "givens": giv,
                "solution": sol,
                "revealToast": toast,
                "verification": {
                    "solutionCount": cnt,
                    "givenCount": g_cnt,
                    "ruleVerified": True,
                    "digitsUsed": sorted({v for row in sol for v in row}),
                },
            }
        )
    return boards


# ============================================================================
# 4. LEAP-SPELL (Peg Solitaire x Wordle — Exact DFS & ENABLE1 Uniqueness Prover)
# ============================================================================

LS_DIRS = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def ls_analyze_board(
    size: int,
    peg_tuples: list[tuple[int, int, str]],
    enable1: set[str],
    rng_seed: int = 202607,
    rollouts: int = 200,
) -> dict[str, Any]:
    """
    Exhaustively enumerate ALL geometric peg-clearing sequences (N pegs -> 1 peg) via exact DFS.
    Each jump from (r, c) over (mr, mc) into empty (tr, tc) pops (mr, mc) and appends its letter
    to the Word Rail; when 1 peg remains, its letter appends last.
    """
    init_board = {(r, c): ch.upper() for r, c, ch in peg_tuples}
    total_clear_seqs = 0
    all_clear_strings: set[str] = set()
    valid_words: set[str] = set()
    sol_jumps_by_word: dict[str, list[dict[str, list[int]]]] = {}

    def dfs(
        board: dict[tuple[int, int], str],
        rail: str,
        jumps: list[dict[str, list[int]]],
    ) -> None:
        nonlocal total_clear_seqs
        if len(board) == 1:
            total_clear_seqs += 1
            last_ch = next(iter(board.values()))
            word = rail + last_ch
            all_clear_strings.add(word)
            if word in enable1:
                valid_words.add(word)
                if word not in sol_jumps_by_word:
                    sol_jumps_by_word[word] = list(jumps)
            return
        for (r, c), ch in list(board.items()):
            for dr, dc in LS_DIRS:
                mr, mc = r + dr, c + dc
                tr, tc = r + 2 * dr, c + 2 * dc
                if (mr, mc) in board and 0 <= tr < size and 0 <= tc < size and (tr, tc) not in board:
                    nb = dict(board)
                    over_ch = nb.pop((mr, mc))
                    nb.pop((r, c))
                    nb[(tr, tc)] = ch
                    dfs(
                        nb,
                        rail + over_ch,
                        jumps + [{"from": [r, c], "over": [mr, mc], "to": [tr, tc]}],
                    )

    dfs(init_board, "", [])

    # 200-rollout naive random-move deadlock rate (pure geometric deadlock + non-word completion)
    rng = random.Random(rng_seed)
    geo_dead = 0
    word_dead = 0
    for _ in range(rollouts):
        b = dict(init_board)
        rail = ""
        stuck = False
        while len(b) > 1:
            moves = []
            for (r, c), ch in b.items():
                for dr, dc in LS_DIRS:
                    mr, mc = r + dr, c + dc
                    tr, tc = r + 2 * dr, c + 2 * dc
                    if (mr, mc) in b and 0 <= tr < size and 0 <= tc < size and (tr, tc) not in b:
                        moves.append((r, c, mr, mc, tr, tc, ch))
            if not moves:
                stuck = True
                break
            r, c, mr, mc, tr, tc, ch = rng.choice(moves)
            over_ch = b.pop((mr, mc))
            b.pop((r, c))
            b[(tr, tc)] = ch
            rail += over_ch
        if stuck:
            geo_dead += 1
            word_dead += 1
        else:
            final_w = rail + next(iter(b.values()))
            if final_w not in valid_words:
                word_dead += 1

    return {
        "totalClearSeqs": total_clear_seqs,
        "distinctClearStrings": len(all_clear_strings),
        "validWords": sorted(valid_words),
        "solJumpsByWord": sol_jumps_by_word,
        "geoDeadlockRatePct": round(100.0 * geo_dead / rollouts, 1),
        "wordDeadlockRatePct": round(100.0 * word_dead / rollouts, 1),
        "rollouts": rollouts,
    }


def generate_leap_spell_boards() -> list[dict[str, Any]]:
    enable1 = {
        w.strip().upper()
        for w in (DATA_DIR / "enable1.txt").read_text(encoding="utf-8").splitlines()
        if w.strip().isalpha()
    }
    print(f"Loaded ENABLE1 dictionary: {len(enable1):,} words")

    specs = [
        {
            "id": "ls-01-pocket-bench",
            "order": 1,
            "difficulty": "easy",
            "title": "Pocket-Press Pegboard",
            "subtitle": "Jump one brass letter peg over a neighbor into an open hole—each jumped peg stamps the Word Rail, and the last peg finishes the word!",
            "revealToast": "Clean leap! Every brass peg popped straight into place.",
            "size": 4,
            "targetWord": "WATCH",
            "minDeadlock": 30.0,
            "pegs": [(0, 0, "C"), (0, 1, "A"), (2, 2, "W"), (2, 3, "H"), (3, 2, "T")],
        },
        {
            "id": "ls-02-foundry-board",
            "order": 2,
            "difficulty": "easy",
            "title": "Brass Foundry Board",
            "subtitle": "Five letter pegs on a 4×4 pegboard—clear down to one final survivor so the Word Rail spells a real word.",
            "revealToast": "Crisp strike! All five pegs snapped cleanly onto the rail.",
            "size": 4,
            "targetWord": "SPARK",
            "minDeadlock": 30.0,
            "pegs": [(0, 1, "A"), (1, 1, "S"), (1, 3, "K"), (2, 2, "P"), (3, 2, "R")],
        },
        {
            "id": "ls-03-conservatory-tray",
            "order": 3,
            "difficulty": "medium",
            "title": "Conservatory Tray",
            "subtitle": "Plan your first hop carefully—several tempting jumps strand a lone peg two moves later!",
            "revealToast": "Grounded finish! Not a single stranded peg left behind.",
            "size": 4,
            "targetWord": "EARTH",
            "minDeadlock": 55.0,
            "pegs": [(0, 0, "H"), (0, 2, "A"), (1, 1, "R"), (1, 2, "E"), (2, 3, "T")],
        },
        {
            "id": "ls-04-archway-pegs",
            "order": 4,
            "difficulty": "medium",
            "title": "Six-Peg Archway",
            "subtitle": "Six snug brass pegs on a compact 4×4 frame—spot the exact opening jump that links all six letters.",
            "revealToast": "Archway cleared! Every last peg vaulted right on cue.",
            "size": 4,
            "targetWord": "BRIDGE",
            "minDeadlock": 55.0,
            "pegs": [(0, 1, "R"), (1, 0, "B"), (1, 1, "G"), (1, 2, "I"), (2, 0, "D"), (3, 2, "E")],
        },
        {
            "id": "ls-05-grand-pegboard",
            "order": 5,
            "difficulty": "spicy",
            "title": "Grand 5×5 Pegboard",
            "subtitle": "Seven brass letter pegs on a 5×5 gallery board—almost every hasty jump sequence strands a peg!",
            "revealToast": "Grand 5×5 Pegboard conquered! One glowing seven-letter solve.",
            "size": 5,
            "targetWord": "LANTERN",
            "minDeadlock": 75.0,
            "pegs": [(0, 0, "N"), (0, 1, "L"), (0, 3, "R"), (1, 2, "A"), (2, 0, "N"), (2, 1, "T"), (3, 2, "E")],
        },
    ]

    boards: list[dict[str, Any]] = []
    for sp in specs:
        tgt = sp["targetWord"].upper()
        assert tgt not in VAULT_CODES and tgt not in BANNED_WORDS
        # Ensure zero target-word spoilers in title or subtitle!
        assert tgt not in sp["title"].upper() and tgt not in sp["subtitle"].upper(), f"Spoiler in {sp['id']}!"
        stats = ls_analyze_board(sp["size"], sp["pegs"], enable1, rng_seed=9000 + sp["order"], rollouts=200)
        assert stats["validWords"] == [tgt], f"{sp['id']} failed ENABLE1 uniqueness: {stats['validWords']} != [{tgt}]"
        assert stats["geoDeadlockRatePct"] >= sp["minDeadlock"], (
            f"{sp['id']} geoDeadlock {stats['geoDeadlockRatePct']}% < {sp['minDeadlock']}%"
        )

        # Replay solutionJumps step-by-step to prove 100% exact spelling!
        sol_jumps = stats["solJumpsByWord"][tgt]
        b_chk = {(r, c): ch for r, c, ch in sp["pegs"]}
        rail_chk = ""
        for j in sol_jumps:
            fr = (j["from"][0], j["from"][1])
            ov = (j["over"][0], j["over"][1])
            to = (j["to"][0], j["to"][1])
            assert fr in b_chk and ov in b_chk and to not in b_chk
            assert abs(to[0] - fr[0]) + abs(to[1] - fr[1]) == 2
            assert (fr[0] + to[0]) // 2 == ov[0] and (fr[1] + to[1]) // 2 == ov[1]
            ch = b_chk.pop(fr)
            rail_chk += b_chk.pop(ov)
            b_chk[to] = ch
        assert len(b_chk) == 1
        spelled = rail_chk + next(iter(b_chk.values()))
        assert spelled == tgt, f"Replay mismatch on {sp['id']}: {spelled} != {tgt}"

        # Row-major deterministic peg IDs (p1..pK — never reveals jump order!)
        pegs_sorted = sorted(sp["pegs"], key=lambda x: (x[0], x[1]))
        pegs_out = [
            {"id": f"p{i + 1}", "r": r, "c": c, "letter": ch}
            for i, (r, c, ch) in enumerate(pegs_sorted)
        ]

        boards.append(
            {
                "id": sp["id"],
                "order": sp["order"],
                "title": sp["title"],
                "subtitle": sp["subtitle"],
                "difficulty": sp["difficulty"],
                "size": sp["size"],
                "targetWord": tgt,
                "pegs": pegs_out,
                "solutionJumps": sol_jumps,
                "validWordCount": 1,
                "deadlockRatePct": stats["geoDeadlockRatePct"],
                "revealToast": sp["revealToast"],
                "verification": {
                    "dictionarySize": len(enable1),
                    "totalClearSeqs": stats["totalClearSeqs"],
                    "distinctClearStrings": stats["distinctClearStrings"],
                    "validWordCount": 1,
                    "validWords": stats["validWords"],
                    "geoDeadlockRatePct": stats["geoDeadlockRatePct"],
                    "wordDeadlockRatePct": stats["wordDeadlockRatePct"],
                    "rollouts": stats["rollouts"],
                },
            }
        )
    return boards


def main() -> int:
    print("=== 1. Generating & Proving TWIN-PRESS (5 boards) ===")
    tp = generate_twin_press_boards()
    for b in tp:
        print(f"  [PASS] {b['id']} ({b['difficulty']}, {b['size']}x{b['size']} {b['transform']}): {b['verification']}")

    print("\n=== 2. Generating & Proving BRASS-TENSION (5 boards) ===")
    bt = generate_brass_tension_boards()
    for b in bt:
        print(f"  [PASS] {b['id']} ({b['difficulty']}, {b['rows']}x{b['cols']}): {b['verification']}")

    print("\n=== 3. Generating & Proving SELF-COUNT (5 boards) ===")
    sc = generate_self_count_boards()
    for b in sc:
        print(f"  [PASS] {b['id']} ({b['difficulty']}, {b['size']}x{b['size']}): {b['verification']}")

    print("\n=== 4. Generating & Proving LEAP-SPELL (5 boards) ===")
    ls = generate_leap_spell_boards()
    for b in ls:
        print(f"  [PASS] {b['id']} ({b['difficulty']}, {b['size']}x{b['size']} -> {b['targetWord']}): {b['verification']}")

    payload = {
        "schemaVersion": 1,
        "title": "THE GRAND MINIATURE — Prototype Lab",
        "subtitle": "Four fresh original tabletop puzzle inventions handcrafted for cozy pocket play.",
        "totalBoards": len(tp) + len(bt) + len(sc) + len(ls),
        "games": {
            "twinPress": tp,
            "brassTension": bt,
            "selfCount": sc,
            "leapSpell": ls,
        },
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    raw_text = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    raw_up = raw_text.upper()
    for vc in VAULT_CODES:
        assert vc not in raw_up, f"Vault code {vc} leaked in prototype-lab-boards.json!"
    tmp = OUT_PATH.with_suffix(".json.tmp")
    tmp.write_bytes(raw_text.encode("utf-8"))
    os.replace(tmp, OUT_PATH)

    print(f"\n[ALL 20/20 PROTOTYPE LAB BOARDS MATHEMATICALLY CERTIFIED] Wrote {OUT_PATH} ({OUT_PATH.stat().st_size:,} B)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
