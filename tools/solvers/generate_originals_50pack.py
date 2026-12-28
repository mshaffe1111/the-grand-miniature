#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 7.2 Instant-Promotion 64-Board Harness)
Scalable Deterministic Generator & Mathematical Prover for ALL 8 Original Inventions:

  Wave 1: twinPress, brassTension, selfCount, leapSpell
  Wave 2: bitCascade, sumTwin, strideSort, orthoTwins

CLI:
  python tools/solvers/generate_originals_50pack.py \
      --games twinPress,brassTension,selfCount,leapSpell,bitCascade,sumTwin,strideSort,orthoTwins \
      --count 64 \
      --out-dir content/shared/originals-books-staging

  python tools/solvers/generate_originals_50pack.py --smoke

Architecture:
  - Prepends the 5 battle-tested Prototype Lab showcase boards as #1..#5 (2E/2M/1S smooth onboarding)
    and generates (count - 5) brand-new mathematically proven expansion boards (#6..#64:
    default 14 Easy, 24 Medium, 21 Spicy -> 16E / 26M / 22S = 64 total unique proven boards per Book).
  - Consumes Writer's verified staging banks (`viral-originals-field-guides-staging.json` +
    `viral-originals-word-banks-staging.json`) for `sumTwin` and `leapSpell`, automatically
    enforcing zero showcase overlap, zero stem leaks, ST-13 = 0, and Vault = 0.
  - NEVER touches frozen live files (`prototype-lab-boards*.json`, `public/`, `src/`, `tests/`).
"""

from __future__ import annotations

import argparse
import copy
import json
import os
import pathlib
import random
import sys
import time
from typing import Any

REPO = pathlib.Path(__file__).resolve().parents[2]
DATA_DIR = REPO / "tools" / "data"
SHARED_DIR = REPO / "content" / "shared"

sys.path.insert(0, str(REPO / "tools" / "solvers"))
from validate_pack import BACK_COVER_VAULT_CODES, check_spoiler_and_devspeak  # noqa: E402
import generate_prototype_lab_boards as w1  # noqa: E402
import generate_prototype_lab_wave2 as w2  # noqa: E402

VAULT_CODES = set(BACK_COVER_VAULT_CODES) | {"BLOOM"}
BANNED_WORDS = set(w1.BANNED_WORDS) | set(w2.BANNED_WORDS)

ALL_GAMES = [
    "twinPress",
    "brassTension",
    "selfCount",
    "leapSpell",
    "bitCascade",
    "sumTwin",
    "strideSort",
    "orthoTwins",
]

GAME_ALIASES: dict[str, str] = {
    "twinpress": "twinPress",
    "twin-press": "twinPress",
    "brasstension": "brassTension",
    "brass-tension": "brassTension",
    "selfcount": "selfCount",
    "self-count": "selfCount",
    "leapspell": "leapSpell",
    "leap-spell": "leapSpell",
    "bitcascade": "bitCascade",
    "bit-cascade": "bitCascade",
    "sumtwin": "sumTwin",
    "sum-twin": "sumTwin",
    "stridesort": "strideSort",
    "stride-sort": "strideSort",
    "orthotwins": "orthoTwins",
    "ortho-twins": "orthoTwins",
}

FIELD_GUIDE_KEY: dict[str, str] = {
    "twinPress": "twin-press",
    "brassTension": "brass-tension",
    "selfCount": "self-count",
    "leapSpell": "leap-spell",
    "bitCascade": "bit-cascade",
    "sumTwin": "sum-twin",
    "strideSort": "stride-sort",
    "orthoTwins": "ortho-twins",
}

BOOK_TITLES: dict[str, tuple[str, str]] = {
    "twinPress": (
        "Twin-Press — Sixty-Four Brass Proof Plates",
        "Carve one raised stamp whose upright and rotated impressions match every light and double-struck tile.",
    ),
    "brassTension": (
        "Brass Tension — Sixty-Four Chronometer Plates",
        "Fire every Gold +1 and Copper -1 pin in exact causal sequence using live row and column gauges.",
    ),
    "selfCount": (
        "Self-Count — Sixty-Four Census Ledgers",
        "Fill every square so each numeral reports its exact count across its row and column.",
    ),
    "leapSpell": (
        "Leap-Spell — Sixty-Four Peg-Solitaire Words",
        "Jump brass letter pegs until one survivor stands, stamping an exact everyday English word on the rail.",
    ),
    "bitCascade": (
        "Bit-Cascade — Sixty-Four Relay Matrices",
        "Plant your seed 1s to ignite multi-wave chains into every Gold target while shielding every Red guard.",
    ),
    "sumTwin": (
        "Sum-Twin — Sixty-Four Stacked Letter Ciphers",
        "Match A=1..Z=26 column sums so top and bottom rows form two distinct everyday English words.",
    ),
    "strideSort": (
        "Stride-Sort — Sixty-Four Acrobatic Trays",
        "Leap-swap numbered brass slugs by their exact printed stride distance to sort the tray on par.",
    ),
    "orthoTwins": (
        "Ortho-Twins — Sixty-Four Coupled Courtyards",
        "Steer Gold and its 90° clockwise Silver twin onto matching pedestals on the very same move.",
    ),
}

# Vault-free atelier wordlists for deterministic, non-robotic titles (zero "Board #N"!)
ATELIER_ADJS = [
    "Gilded", "Burnished", "Amber", "Ivory", "Crimson", "Cobalt", "Velvet", "Satin",
    "Polished", "Etched", "Milled", "Beveled", "Lacquered", "Engraved", "Stamped",
    "Woven", "Fluted", "Chiseled", "Honed", "Tarnished", "Sunlit", "Northlight",
    "Parlor", "Gallery", "Bindery", "Foundry", "Atelier", "Cabinet", "Pocket",
    "Folio", "Quarto", "Octavo", "Vellum", "Linen", "Marble", "Slate", "Ochre",
    "Garnet", "Onyx", "Silver", "Bronze", "Copper", "Pewter", "Walnut", "Birch",
]

GAME_NOUNS: dict[str, list[str]] = {
    "twinPress": ["Proof", "Die", "Block", "Galley", "Press", "Plate", "Matrix", "Seal", "Folio", "Imprint"],
    "brassTension": ["Escapement", "Regulator", "Caliber", "Pendulum", "Barrel", "Arbor", "Gearbox", "Balance", "Lever", "Watchplate"],
    "selfCount": ["Census", "Ledger", "Tally", "Register", "Almanac", "Folio", "Audit", "Index", "Sheet", "Dossier"],
    "bitCascade": ["Relay", "Conduit", "Circuit", "Busbar", "Switchboard", "Coil", "Terminal", "Grid", "Channel", "Array"],
    "sumTwin": ["Cipher", "Tablet", "Ledger", "Stack", "Couplet", "Scroll", "Duet", "Dial", "Index", "Folio"],
    "strideSort": ["Tumbler", "Vault", "Springboard", "Tray", "Rack", "Carousel", "Deck", "Slide", "Ladder", "Bench"],
    "orthoTwins": ["Courtyard", "Cloister", "Quadrant", "Pavilion", "Terrace", "Gallery", "Atrium", "Garden", "Arbor", "Plaza"],
}

TOAST_POOLS: dict[str, list[str]] = {
    "twinPress": [
        "Sharp registration! Both ink strikes aligned to the hair.",
        "Crisp impression! Every blank, light, and double-struck square matched.",
        "Clean press pull! Your carved brass block printed true.",
        "Master registration! Zero smudges across the turned strike.",
    ],
    "brassTension": [
        "Flawless horology! Every brass pin released right on cue.",
        "Clean escapement! Both beams held true from first tap to last.",
        "Steady timing! Not a single pin stranded out of reach.",
        "Precision sequence! Every Gold boost and Copper vent clicked home.",
    ],
    "selfCount": [
        "Spotless tally! Every row-and-column count confirmed itself.",
        "Ledger balanced! All sightlines reconciled without a slip.",
        "Exact census! Every numeral stood accounted for across the grid.",
        "Clean audit! Every crossing row and column agreed.",
    ],
    "bitCascade": [
        "Clean ignition! Every Gold terminal fired with zero guard trips.",
        "Precision cascade! Your relay wave stopped right before the Red guards.",
        "Circuit live! Multi-wave logic carried straight to the final beacon.",
        "Spotless routing! Every Gold beacon lit and every guard stayed quiet.",
    ],
    "sumTwin": [
        "Crisp arithmetic! Both stacked words aligned with every brass dial.",
        "Clean twin solve! Every A=1..Z=26 column totaled right on the mark.",
        "Spotless cipher! Two sharp words clicked straight into place.",
        "Exact letter math! Both rows locked seamlessly across every dial.",
    ],
    "strideSort": [
        "Smooth landings! Every brass slug vaulted straight into ascending order.",
        "Exact stride mastery! Sorted right on par without a wasted hop.",
        "Clean acrobatic run! Every tile clicked home into its slot.",
        "Crisp tray finish! Big leaps and neat landings right on par.",
    ],
    "orthoTwins": [
        "Synchronized finish! Gold and Silver clicked onto their pedestals together.",
        "Clean coupled routing! Every wall bump paid off right on par.",
        "Flawless courtyard dance! Both brass automata docked in unison.",
        "Precision coupling! Gold and its 90° twin arrived on the exact turn.",
    ],
}


def _safe_title(game: str, idx: int, diff: str) -> str:
    nouns = GAME_NOUNS[game]
    adj = ATELIER_ADJS[(idx * 7 + len(game) * 3) % len(ATELIER_ADJS)]
    noun = nouns[idx % len(nouns)]
    tag = {"easy": "I", "medium": "II", "spicy": "III"}[diff]
    title = f"{adj} {noun} {tag}-{idx:02d}"
    # Guarantee no Vault substring
    for vc in VAULT_CODES:
        if vc in title.upper():
            title = f"Atelier {noun} {tag}-{idx:02d}"
    return title


def _tier_schedule(extra_count: int, smoke: bool) -> list[str]:
    if smoke:
        # 1 Easy, 1 Medium, 1 Spicy (= 3 brand-new boards per game)
        base = ["easy", "medium", "spicy"]
        return [base[i % 3] for i in range(extra_count)]
    if extra_count == 59:
        # 5 showcase (2E/2M/1S) + 59 new (14E/24M/21S) = exact 16E / 26M / 22S (64 total!)
        return ["easy"] * 14 + ["medium"] * 24 + ["spicy"] * 21
    if extra_count == 45:
        return ["easy"] * 10 + ["medium"] * 20 + ["spicy"] * 15
    e_cnt = round(extra_count * (14.0 / 59.0))
    m_cnt = round(extra_count * (24.0 / 59.0))
    s_cnt = max(0, extra_count - e_cnt - m_cnt)
    while e_cnt + m_cnt + s_cnt < extra_count:
        m_cnt += 1
    return ["easy"] * e_cnt + ["medium"] * m_cnt + ["spicy"] * s_cnt


def _load_showcase_and_banks() -> tuple[dict[str, list[dict[str, Any]]], dict[str, Any], dict[str, Any]]:
    lab1 = json.loads((SHARED_DIR / "prototype-lab-boards.json").read_text(encoding="utf-8"))
    lab2 = json.loads((SHARED_DIR / "prototype-lab-boards-wave2.json").read_text(encoding="utf-8"))
    fg = json.loads((SHARED_DIR / "viral-originals-field-guides-staging.json").read_text(encoding="utf-8"))
    wb = json.loads((SHARED_DIR / "viral-originals-word-banks-staging.json").read_text(encoding="utf-8"))
    showcase: dict[str, list[dict[str, Any]]] = {}
    for g, arr in lab1["games"].items():
        showcase[g] = copy.deepcopy(arr)
    for g, arr in lab2["games"].items():
        showcase[g] = copy.deepcopy(arr)
    return showcase, fg, wb


# ============================================================================
# SCALER #1 — TWIN-PRESS
# ============================================================================

def scale_twin_press(showcase: list[dict[str, Any]], tiers: list[str], seed: int = 10501) -> list[dict[str, Any]]:
    rng = random.Random(seed)
    seen_stamps = {
        (b["size"], b["transform"], tuple(tuple(r) for r in b["solution"]))
        for b in showcase
    }
    seen_targets = {
        (b["size"], b["transform"], tuple(tuple(r) for r in b["target"]))
        for b in showcase
    }

    out: list[dict[str, Any]] = []
    for k_idx, diff in enumerate(tiers, start=1):
        order_num = len(showcase) + k_idx
        if diff == "easy":
            size, transform = 4, "rot90_cw"
            carve_lo, carve_hi, min_i1, min_i2, max_i2 = 5, 7, 5, 2, 6
            sub = "Carve one 4×4 brass block—upright and 90° clockwise impressions must match every shade."
        elif diff == "medium":
            if k_idx % 3 == 0:
                size, transform = 5, "rot90_cw"
                carve_lo, carve_hi, min_i1, min_i2, max_i2 = 8, 11, 10, 2, 7
                sub = "Trace each turning quadrant on this 5×5 press block to match every single and double strike."
            elif k_idx % 3 == 1:
                size, transform = 4, "rot90_ccw"
                carve_lo, carve_hi, min_i1, min_i2, max_i2 = 6, 8, 6, 2, 5
                sub = "Second strike rotates 90° counter-clockwise—trace each paired corner backward around the turn."
            else:
                size, transform = 4, "rot90_cw"
                carve_lo, carve_hi, min_i1, min_i2, max_i2 = 6, 9, 8, 2, 5
                sub = "Rich single-ink shadows—use every blank zero and double-struck tile to unlock the block."
        else:
            size = 5
            transform = "rot90_ccw" if k_idx % 3 != 0 else "rot90_cw"
            carve_lo, carve_hi, min_i1, min_i2, max_i2 = 9, 13, 12, 2, 5
            if transform == "rot90_ccw":
                sub = "Spicy 5×5 counter-clockwise strike—few double-struck anchors force sharp multi-quadrant logic!"
            else:
                sub = "Spicy 5×5 clockwise folio—dense single-ink shadows demand careful chain deduction from the corners."

        t_label = "90° Clockwise" if transform == "rot90_cw" else "90° Counter-Clockwise"
        cells = [(r, c) for r in range(size) for c in range(size)]
        found = None
        for _ in range(30_000):
            carve_n = rng.randint(carve_lo, carve_hi)
            picked = rng.sample(cells, carve_n)
            stamp = [[0] * size for _ in range(size)]
            for r, c in picked:
                stamp[r][c] = 1
            s_key = (size, transform, tuple(tuple(r) for r in stamp))
            if s_key in seen_stamps:
                continue
            target = w1.tp_compute_target(stamp, transform)
            t_key = (size, transform, tuple(tuple(r) for r in target))
            if t_key in seen_targets:
                continue
            counts = {"0": 0, "1": 0, "2": 0}
            for row in target:
                for v in row:
                    counts[str(v)] += 1
            if not (counts["0"] >= 2 and counts["1"] >= min_i1 and min_i2 <= counts["2"] <= max_i2):
                continue
            sol_cnt, amb = w1.tp_count_solutions(target, transform)
            if sol_cnt == 1 and amb == 0:
                seen_stamps.add(s_key)
                seen_targets.add(t_key)
                found = (stamp, target, counts, sol_cnt, amb)
                break
        assert found is not None, f"twinPress failed to find unique board #{order_num} ({diff})"
        stamp, target, counts, sol_cnt, amb = found
        out.append(
            {
                "id": f"tp-{order_num:02d}-{diff}",
                "order": order_num,
                "difficulty": diff,
                "title": _safe_title("twinPress", order_num, diff),
                "subtitle": sub,
                "size": size,
                "transform": transform,
                "transformLabel": t_label,
                "target": target,
                "solution": stamp,
                "revealToast": TOAST_POOLS["twinPress"][order_num % len(TOAST_POOLS["twinPress"])],
                "verification": {
                    "solutionCount": sol_cnt,
                    "ambiguousCycles": amb,
                    "carvedCount": sum(sum(r) for r in stamp),
                    "inkCounts": counts,
                },
            }
        )
    return out


# ============================================================================
# SCALER #2 — BRASS-TENSION
# ============================================================================

def scale_brass_tension(showcase: list[dict[str, Any]], tiers: list[str], seed: int = 20501) -> list[dict[str, Any]]:
    seen = {
        (b["rows"], b["cols"], tuple((p["row"], p["col"], p["delta"], p["target"]) for p in b["pins"]))
        for b in showcase
    }
    out: list[dict[str, Any]] = []
    for k_idx, diff in enumerate(tiers, start=1):
        order_num = len(showcase) + k_idx
        if diff == "easy":
            rows, cols = 4, 4
            n_pins = 6 if k_idx % 2 == 1 else 7
            dmin, dmax, max_vo = 22.0, 52.0, 90
            sub = "Tap any unlocked pin whose number matches Row + Column gauge. Gold adds +1; Copper vents -1."
        elif diff == "medium":
            if k_idx % 3 == 0:
                rows, cols, n_pins = 5, 5, 8
            else:
                rows, cols, n_pins = 4, 4, (8 if k_idx % 2 == 1 else 9)
            dmin, dmax, max_vo = 56.0, 84.0, 45
            sub = "Watch both positive and negative beam pressure—firing one pin too early locks out the rest!"
        else:
            rows, cols = 5, 5
            n_pins = 9 if k_idx % 2 == 0 else 10
            dmin, dmax, max_vo = 84.0, 98.5, 24
            sub = "Spicy chronometer plate—almost every careless firing sequence deadlocks on the final pins!"

        b_seed = seed + order_num * 97
        found = None
        for retry in range(20):
            pins, stats = w1._search_bt_board(rows, cols, n_pins, dmin, dmax, max_vo, b_seed + retry * 131, min_init_avail=2)
            key = (rows, cols, tuple((p["row"], p["col"], p["delta"], p["target"]) for p in pins))
            if key not in seen:
                seen.add(key)
                found = (pins, stats)
                break
        assert found is not None, f"brassTension failed for #{order_num}"
        pins, stats = found

        # Forward replay verification of solutionOrder
        pin_map = {p["id"]: p for p in pins}
        rg, cg = [0] * rows, [0] * cols
        assert len(stats["solutionOrder"]) == len(pins)
        for pid in stats["solutionOrder"]:
            p = pin_map[pid]
            assert rg[p["row"]] + cg[p["col"]] == p["target"]
            rg[p["row"]] += p["delta"]
            cg[p["col"]] += p["delta"]

        out.append(
            {
                "id": f"bt-{order_num:02d}-{diff}",
                "order": order_num,
                "difficulty": diff,
                "title": _safe_title("brassTension", order_num, diff),
                "subtitle": sub,
                "rows": rows,
                "cols": cols,
                "pins": pins,
                "solutionOrder": stats["solutionOrder"],
                "revealToast": TOAST_POOLS["brassTension"][order_num % len(TOAST_POOLS["brassTension"])],
                "verification": {
                    "solvable": stats["solvable"],
                    "pinCount": len(pins),
                    "goldCount": sum(1 for p in pins if p["delta"] == 1),
                    "copperCount": sum(1 for p in pins if p["delta"] == -1),
                    "initialPressableCount": stats["initialPressableCount"],
                    "validOrderCount": stats["validOrderCount"],
                    "naiveDeadlockRatePct": stats["naiveDeadlockRatePct"],
                    "rollouts": stats["rollouts"],
                },
            }
        )
    return out


# ============================================================================
# SCALER #3 — SELF-COUNT (With Dihedral Symmetry Dedup + Exact Proof)
# ============================================================================

def _sc_canonical(grid: list[list[int]]) -> tuple[tuple[int, ...], ...]:
    """Canonical D4 dihedral signature so no two Census solutions are rotated/flipped duplicates."""
    n = len(grid)
    forms = []
    cur = [row[:] for row in grid]
    for _ in range(4):
        forms.append(tuple(tuple(r) for r in cur))
        forms.append(tuple(tuple(reversed(r)) for r in cur))
        cur = [[cur[n - 1 - c][r] for c in range(n)] for r in range(n)]
    return min(forms)


def _sc_solve_bounded(givens: list[list[int]], max_digit: int, limit: int = 2, max_nodes: int = 2500) -> tuple[int, list[list[int]] | None, bool]:
    """Fast bounded check for pruning; returns (count, sol, hit_limit)."""
    n = len(givens)
    grid = [row[:] for row in givens]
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

    def feasible_all() -> bool:
        for r in range(n):
            ru = row_unk[r]
            for c in range(n):
                d = grid[r][c]
                if d == 0:
                    continue
                if row_cnt[r][d] + col_cnt[c][d] - 1 > d:
                    return False
                if (row_cnt[r][d] + ru) + (col_cnt[c][d] + col_unk[c]) - 1 < d:
                    return False
        for r in range(n):
            for d in range(1, max_digit + 1):
                if row_cnt[r][d] >= 2:
                    lo = max(col_cnt[c][d] for c in range(n) if grid[r][c] == d)
                    hi = min(col_cnt[c][d] + col_unk[c] for c in range(n) if grid[r][c] == d)
                    lo = max(lo, d + 1 - (row_cnt[r][d] + row_unk[r]))
                    hi = min(hi, d + 1 - row_cnt[r][d])
                    if lo > hi:
                        return False
        for c in range(n):
            for d in range(1, max_digit + 1):
                if col_cnt[c][d] >= 2:
                    lo = max(row_cnt[r][d] for r in range(n) if grid[r][c] == d)
                    hi = min(row_cnt[r][d] + row_unk[r] for r in range(n) if grid[r][c] == d)
                    lo = max(lo, d + 1 - (col_cnt[c][d] + col_unk[c]))
                    hi = min(hi, d + 1 - col_cnt[c][d])
                    if lo > hi:
                        return False
        return True

    if not feasible_all():
        return 0, None, False

    sols: list[list[list[int]]] = []
    nodes = 0
    capped = False

    def bt() -> None:
        nonlocal nodes, capped
        if len(sols) >= limit or capped:
            return
        nodes += 1
        if nodes > max_nodes:
            capped = True
            return
        best_cell = None
        best_cands = None
        for r in range(n):
            for c in range(n):
                if grid[r][c] != 0:
                    continue
                cands = []
                for d in range(1, max_digit + 1):
                    rcn = row_cnt[r][d] + 1
                    ccn = col_cnt[c][d] + 1
                    if rcn + ccn - 1 > d:
                        continue
                    if (rcn + row_unk[r] - 1) + (ccn + col_unk[c] - 1) - 1 < d:
                        continue
                    ok = True
                    for cc2 in range(n):
                        if grid[r][cc2] == d and rcn + col_cnt[cc2][d] - 1 > d:
                            ok = False
                            break
                    if not ok:
                        continue
                    for rr2 in range(n):
                        if grid[rr2][c] == d and row_cnt[rr2][d] + ccn - 1 > d:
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
            if w1.sc_verify_grid(grid):
                sols.append([row[:] for row in grid])
            return
        r, c = best_cell
        row_unk[r] -= 1
        col_unk[c] -= 1
        for d in best_cands:  # type: ignore[union-attr]
            grid[r][c] = d
            row_cnt[r][d] += 1
            col_cnt[c][d] += 1
            if feasible_all():
                bt()
            row_cnt[r][d] -= 1
            col_cnt[c][d] -= 1
            grid[r][c] = 0
            if len(sols) >= limit or capped:
                break
        row_unk[r] += 1
        col_unk[c] += 1

    bt()
    return len(sols), (sols[0] if sols else None), capped


def scale_self_count(showcase: list[dict[str, Any]], tiers: list[str], seed: int = 30501) -> list[dict[str, Any]]:
    rng = random.Random(seed)
    seen_canon = {_sc_canonical(b["solution"]) for b in showcase}
    seen_exact = {tuple(tuple(r) for r in b["solution"]) for b in showcase}

    def gen_sol(n: int, max_d: int, allow_d4_reuse: bool = False) -> list[list[int]]:
        coords_all = [(r, c) for r in range(n) for c in range(n)]
        for _ in range(8_000):
            g = [[0] * n for _ in range(n)]
            d_pool = list(range(1, max_d + 1))
            rng.shuffle(d_pool)
            pick = rng.sample(coords_all, max_d)
            for (r, c), d in zip(pick, d_pool):
                g[r][c] = d
            cnt, sol, capped = _sc_solve_bounded(g, max_d, limit=1, max_nodes=1200)
            if capped or cnt < 1 or sol is None:
                continue
            if len({v for row in sol for v in row}) < max_d:
                continue
            if any(len(set(row)) == 1 for row in sol):
                continue
            ex = tuple(tuple(r) for r in sol)
            if ex in seen_exact:
                continue
            can = _sc_canonical(sol)
            if not allow_d4_reuse and can in seen_canon:
                continue
            seen_exact.add(ex)
            seen_canon.add(can)
            return sol
        if not allow_d4_reuse:
            return gen_sol(n, max_d, allow_d4_reuse=True)
        raise RuntimeError(f"Could not find fresh {n}x{n} Census grid")

    def prune_fast(sol: list[list[int]], max_d: int, target_givens: int) -> list[list[int]]:
        n = len(sol)
        best_giv: list[list[int]] | None = None
        best_cnt = n * n
        for _ in range(8):
            giv = [row[:] for row in sol]
            coords = [(r, c) for r in range(n) for c in range(n)]
            rng.shuffle(coords)
            cur = n * n
            for r, c in coords:
                if cur <= target_givens:
                    break
                sv = giv[r][c]
                giv[r][c] = 0
                cnt, _, capped = _sc_solve_bounded(giv, max_d, limit=2, max_nodes=2500)
                if not capped and cnt == 1:
                    cur -= 1
                else:
                    giv[r][c] = sv
            if cur < best_cnt:
                best_cnt = cur
                best_giv = giv
            if cur <= target_givens + 1:
                break
        assert best_giv is not None
        # Final UNBOUNDED exact certification!
        cnt, chk = w1.sc_solve_count(best_giv, max_d, limit=2)
        assert cnt == 1 and chk == sol and w1.sc_verify_grid(sol)
        return best_giv

    out: list[dict[str, Any]] = []
    for k_idx, diff in enumerate(tiers, start=1):
        order_num = len(showcase) + k_idx
        if diff == "easy":
            size, max_d, target_g = 4, 4, 7
            sub = "Every number equals how many copies of itself appear in its row plus column (counting itself once)."
        elif diff == "medium":
            if k_idx % 3 == 0:
                size, max_d, target_g = 5, 5, 12
                sub = "Step up to a 5×5 ledger with generous anchor digits—lock lone 1s first to narrow every crossing."
            else:
                size, max_d, target_g = 4, 4, 6
                sub = "Six crisp anchor digits on a 4×4 sheet—use shared row-and-column tallies to lock every square."
        else:
            size, max_d, target_g = 5, 5, 9
            sub = "Spicy 5×5 almanac with sparse clues—deduce how all five numerals 1–5 interlock across every line!"

        sol = gen_sol(size, max_d)
        giv = prune_fast(sol, max_d, target_g)
        g_cnt = sum(1 for row in giv for v in row if v > 0)
        out.append(
            {
                "id": f"sc-{order_num:02d}-{diff}",
                "order": order_num,
                "difficulty": diff,
                "title": _safe_title("selfCount", order_num, diff),
                "subtitle": sub,
                "size": size,
                "maxDigit": max_d,
                "givens": giv,
                "solution": sol,
                "revealToast": TOAST_POOLS["selfCount"][order_num % len(TOAST_POOLS["selfCount"])],
                "verification": {
                    "solutionCount": 1,
                    "givenCount": g_cnt,
                    "ruleVerified": True,
                    "digitsUsed": sorted({v for row in sol for v in row}),
                },
            }
        )
    return out


# ============================================================================
# SCALER #4 — LEAP-SPELL (Reverse Peg Construction + Exact ENABLE1 DFS)
# ============================================================================

def _reverse_build_leap_spell(
    word: str,
    size: int,
    enable1: set[str],
    min_deadlock: float,
    seed: int,
) -> tuple[list[tuple[int, int, str]], dict[str, Any]]:
    """Reverse-construct a guaranteed-solvable peg layout spelling `word`, then certify validWordCount === 1 vs ENABLE1."""
    rng = random.Random(seed)
    L = len(word)
    cells = [(r, c) for r in range(size) for c in range(size)]
    dirs = w1.LS_DIRS

    for attempt in range(4_000):
        # Start from final surviving peg carrying word[-1]
        r0, c0 = rng.choice(cells)
        board: dict[tuple[int, int], str] = {(r0, c0): word[-1]}
        ok = True
        for step_idx in range(L - 2, -1, -1):
            ch_over = word[step_idx]
            # Collect all valid reverse-jumps from current pegs
            rev_moves: list[tuple[tuple[int, int], tuple[int, int], tuple[int, int]]] = []
            for (tr, tc) in board:
                for dr, dc in dirs:
                    mr, mc = tr - dr, tc - dc
                    fr, fc = tr - 2 * dr, tc - 2 * dc
                    if (
                        0 <= mr < size and 0 <= mc < size
                        and 0 <= fr < size and 0 <= fc < size
                        and (mr, mc) not in board
                        and (fr, fc) not in board
                    ):
                        rev_moves.append(((tr, tc), (mr, mc), (fr, fc)))
            if not rev_moves:
                ok = False
                break
            (tr, tc), (mr, mc), (fr, fc) = rng.choice(rev_moves)
            jumper_ch = board.pop((tr, tc))
            board[(fr, fc)] = jumper_ch
            board[(mr, mc)] = ch_over
        if not ok or len(board) != L:
            continue

        # Require at least 2 distinct initial forward jumps so the opening isn't a forced 1-option rail!
        init_jumps = 0
        for (r, c) in board:
            for dr, dc in dirs:
                mr, mc = r + dr, c + dc
                tr, tc = r + 2 * dr, c + 2 * dc
                if (mr, mc) in board and 0 <= tr < size and 0 <= tc < size and (tr, tc) not in board:
                    init_jumps += 1
        if init_jumps < 2:
            continue

        pegs = [(r, c, ch) for (r, c), ch in sorted(board.items())]
        stats = w1.ls_analyze_board(size, pegs, enable1, rng_seed=seed + attempt + 77, rollouts=200)
        if stats["validWords"] == [word] and stats["geoDeadlockRatePct"] >= min_deadlock:
            return pegs, stats

    # Second pass with slightly gentler deadlock floor (still >= 20% and strictly validWordCount === 1!)
    if min_deadlock > 25.0:
        return _reverse_build_leap_spell(word, size, enable1, max(20.0, min_deadlock - 15.0), seed + 99991)
    raise RuntimeError(f"Could not find unique Leap-Spell board for {word} on {size}x{size}")


def scale_leap_spell(
    showcase: list[dict[str, Any]],
    tiers: list[str],
    wb: dict[str, Any],
    enable1: set[str],
    seed: int = 40501,
) -> list[dict[str, Any]]:
    used_words = {b["targetWord"].upper() for b in showcase}
    pool_easy = [it for it in wb["leapSpellTargetPool"] if it["difficulty"] == "easy" and it["word"].upper() not in used_words]
    pool_med = [it for it in wb["leapSpellTargetPool"] if it["difficulty"] == "medium" and it["word"].upper() not in used_words]
    pool_spicy = [it for it in wb["leapSpellTargetPool"] if it["difficulty"] == "spicy" and it["word"].upper() not in used_words]
    # Ensure easy has enough 5-letter words if custom counts exceed 10
    pools = {"easy": list(pool_easy), "medium": list(pool_med), "spicy": list(pool_spicy)}

    # Flexible tier fallback if bank has extra 5/6/7-letter words across difficulties
    def pop_ls(target_diff: str) -> dict[str, Any]:
        if pools[target_diff]:
            return pools[target_diff].pop(0)
        order_fb = {"easy": ["medium", "spicy"], "medium": ["easy", "spicy"], "spicy": ["medium", "easy"]}[target_diff]
        for fb in order_fb:
            if pools[fb]:
                return pools[fb].pop(0)
        raise RuntimeError(f"Exhausted leapSpellTargetPool! (need more unique words in word-banks-staging.json)")

    out: list[dict[str, Any]] = []
    for k_idx, diff in enumerate(tiers, start=1):
        order_num = len(showcase) + k_idx
        item = pop_ls(diff)
        word = item["word"].upper()
        assert word not in used_words and word in enable1 and word not in VAULT_CODES and word not in BANNED_WORDS
        used_words.add(word)
        size = 5 if len(word) >= 7 else 4
        min_dead = {"easy": 25.0, "medium": 50.0, "spicy": 68.0}[diff]

        pegs, stats = _reverse_build_leap_spell(word, size, enable1, min_dead, seed + order_num * 53)
        sol_jumps = stats["solJumpsByWord"][word]

        # Strict forward replay check
        b_chk = {(r, c): ch for r, c, ch in pegs}
        rail_chk = ""
        for j in sol_jumps:
            fr, ov, to = tuple(j["from"]), tuple(j["over"]), tuple(j["to"])
            assert fr in b_chk and ov in b_chk and to not in b_chk
            assert abs(to[0] - fr[0]) + abs(to[1] - fr[1]) == 2
            assert (fr[0] + to[0]) // 2 == ov[0] and (fr[1] + to[1]) // 2 == ov[1]
            ch = b_chk.pop(fr)
            rail_chk += b_chk.pop(ov)
            b_chk[to] = ch
        assert len(b_chk) == 1 and (rail_chk + next(iter(b_chk.values()))) == word

        pegs_out = [{"id": f"p{i + 1}", "r": r, "c": c, "letter": ch} for i, (r, c, ch) in enumerate(pegs)]
        sub = (
            f"{len(word)} brass letter pegs on a {size}×{size} board—leap neighbors into open holes "
            f"so the Word Rail spells an exact {len(word)}-letter word!"
        )
        assert word not in item["title"].upper() and word not in sub.upper() and word not in item["solveLine"].upper()

        out.append(
            {
                "id": f"ls-{order_num:02d}-{diff}",
                "order": order_num,
                "title": item["title"],
                "subtitle": sub,
                "difficulty": diff,
                "size": size,
                "targetWord": word,
                "pegs": pegs_out,
                "solutionJumps": sol_jumps,
                "validWordCount": 1,
                "deadlockRatePct": stats["geoDeadlockRatePct"],
                "revealToast": item["solveLine"],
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
    return out


# ============================================================================
# SCALER #5 — BIT-CASCADE
# ============================================================================

def scale_bit_cascade(showcase: list[dict[str, Any]], tiers: list[str], seed: int = 50501) -> list[dict[str, Any]]:
    seen = {
        (
            b["rows"], b["cols"], b["seedBudget"],
            tuple(map(tuple, b["fixedOnes"])),
            tuple(map(tuple, b["walls"])),
            tuple(map(tuple, b["targets"])),
            tuple(map(tuple, b["guards"])),
        )
        for b in showcase
    }
    out: list[dict[str, Any]] = []
    for k_idx, diff in enumerate(tiers, start=1):
        order_num = len(showcase) + k_idx
        if diff == "easy":
            rows, cols, budget = 4, 4, 2
            nf, nw, nt, ng, min_w, min_nm = 3, 2, 2, (1 if k_idx % 2 == 1 else 2), 3, 1
            sub = "Plant two brass seeds on open squares—light every Gold target without waking a Red guard!"
        elif diff == "medium":
            if k_idx % 2 == 1:
                rows, cols, budget = 4, 4, 3
                nf, nw, nt, ng, min_w, min_nm = 2, 2, 3, 2, 3, 2
                sub = "Three seeds on a compact 4×4 matrix—watch out for shorts into both Red guards!"
            else:
                rows, cols, budget = 5, 5, 3
                nf, nw, nt, ng, min_w, min_nm = 4, 3, 3, 2, 4, 2
                sub = "Three seeds across a 5×5 bus—ignite a sweeping chain reaction while shielding both Red guards."
        else:
            rows, cols, budget = 5, 5, 3
            # Mix 4-wave & 5-wave 3-guard 5x5 conduits across 21 Spicy boards for crisp pace & high craft!
            min_w = 5 if (k_idx % 2 == 1) else 4
            nf, nw, nt, ng, min_nm = (5 if min_w == 5 else 4), (2 if min_w == 5 else 3), 3, 3, 2
            sub = "Spicy 5×5 relay conduit—only one exact three-seed placement fires a deep chain without tripping three Red guards!"

        found = None
        for retry in range(15):
            layout, proof = w2._search_bit_cascade(
                rows, cols, budget, nf, nw, nt, ng, min_w, min_nm, seed + order_num * 89 + retry * 197
            )
            key = (
                layout["rows"], layout["cols"], layout["seedBudget"],
                tuple(map(tuple, layout["fixedOnes"])),
                tuple(map(tuple, layout["walls"])),
                tuple(map(tuple, layout["targets"])),
                tuple(map(tuple, layout["guards"])),
            )
            if key not in seen:
                seen.add(key)
                found = (layout, proof)
                break
        assert found is not None, f"bitCascade failed for #{order_num}"
        layout, proof = found
        out.append(
            {
                "id": f"bc-{order_num:02d}-{diff}",
                "order": order_num,
                "difficulty": diff,
                "title": _safe_title("bitCascade", order_num, diff),
                "subtitle": sub,
                "rows": layout["rows"],
                "cols": layout["cols"],
                "seedBudget": layout["seedBudget"],
                "fixedOnes": layout["fixedOnes"],
                "walls": layout["walls"],
                "targets": layout["targets"],
                "guards": layout["guards"],
                "solutionSeeds": proof["solutionSeeds"],
                "expectedWaves": proof["cascadeWaves"],
                "revealToast": TOAST_POOLS["bitCascade"][order_num % len(TOAST_POOLS["bitCascade"])],
                "proof": {
                    "uniqueSolution": True,
                    "solutionCount": proof["solutionCount"],
                    "smallerBudgetSolutions": proof["smallerBudgetSolutions"],
                    "cascadeWaves": proof["cascadeWaves"],
                    "nearMissGuardTrips": proof["nearMissGuardTrips"],
                    "totalCombosChecked": proof["totalCombosChecked"],
                },
            }
        )
    return out


# ============================================================================
# SCALER #6 — SUM-TWIN (Consumes Writer's 55-Pair Bank + Pure Unique Spicy)
# ============================================================================

def _st_find_all_pairs(sums: list[int], word_set: set[str]) -> list[tuple[str, str]]:
    seen: set[tuple[str, str]] = set()
    out: list[tuple[str, str]] = []
    L = len(sums)
    for w in word_set:
        if len(w) != L:
            continue
        chars = []
        ok = True
        for ch, s in zip(w, sums):
            need = s - (ord(ch) - 64)
            if not (1 <= need <= 26):
                ok = False
                break
            chars.append(chr(64 + need))
        if not ok:
            continue
        w2_s = "".join(chars)
        if w2_s != w and w2_s in word_set:
            pr = (min(w, w2_s), max(w, w2_s))
            if pr not in seen:
                seen.add(pr)
                out.append(pr)
    return sorted(out)


def _st_has_stem_leak(word_a: str, word_b: str, hint: str | None) -> bool:
    if not hint:
        return False
    h_up = hint.upper()
    for w in (word_a, word_b):
        for i in range(len(w) - 2):
            if w[i : i + 3] in h_up:
                return True
    return False


def scale_sum_twin(
    showcase: list[dict[str, Any]],
    tiers: list[str],
    fg: dict[str, Any],
    wb: dict[str, Any],
    enable1: set[str],
    seed: int = 60501,
) -> list[dict[str, Any]]:
    wl4 = set(w.upper() for w in json.loads((REPO / "public/puzzles/vol2/v2-p08-word-ladder.json").read_text(encoding="utf-8"))["allowedWords"])
    wl5 = set(w.upper() for w in json.loads((REPO / "public/puzzles/vol1/p05-wordle.json").read_text(encoding="utf-8"))["allowedGuesses"])
    words4_f = {w.strip().upper() for w in (DATA_DIR / "words4.txt").read_text(encoding="utf-8").splitlines() if w.strip().isalpha()}
    words5_f = {w.strip().upper() for w in (DATA_DIR / "words5.txt").read_text(encoding="utf-8").splitlines() if w.strip().isalpha()}

    freq: dict[str, int] = {}
    with (DATA_DIR / "norvig_count_1w.txt").open("r", encoding="utf-8") as f:
        for line in f:
            parts = line.strip().split("\t")
            if len(parts) == 2:
                w = parts[0].upper()
                if len(w) in (4, 5) and w.isalpha():
                    freq[w] = int(parts[1])

    raw_writer = fg["sumTwinThemePairs"] + wb["sumTwinExpansionPairs"]
    writer_words4 = {p["wordA"].upper() for p in raw_writer if p["length"] == 4} | {p["wordB"].upper() for p in raw_writer if p["length"] == 4}
    writer_words5 = {p["wordA"].upper() for p in raw_writer if p["length"] == 5} | {p["wordB"].upper() for p in raw_writer if p["length"] == 5}

    e4_set = (
        {w for w in (wl4 & words4_f & enable1) if freq.get(w, 0) >= 2_000_000}
        | (writer_words4 & wl4 & enable1)
    ) - BANNED_WORDS - VAULT_CODES
    e5_set = (
        {w for w in (wl5 & words5_f & enable1) if freq.get(w, 0) >= 2_000_000}
        | (writer_words5 & wl5 & enable1)
    ) - BANNED_WORDS - VAULT_CODES

    used_pairs = {(min(b["topWord"], b["bottomWord"]), max(b["topWord"], b["bottomWord"])) for b in showcase}
    used_words = {b["topWord"] for b in showcase} | {b["bottomWord"] for b in showcase}
    used_sums = {tuple(b["columnSums"]) for b in showcase}

    # Gather Writer's 55 pairs & filter cleanly (zero stem leaks, live dict verified, zero Vault codes)
    clean_4: list[dict[str, Any]] = []
    clean_5: list[dict[str, Any]] = []
    for p in raw_writer:
        a, b = p["wordA"].upper(), p["wordB"].upper()
        hint = p["themeHint"]
        dset = wl4 if len(a) == 4 else wl5
        if a not in dset or b not in dset or a not in enable1 or b not in enable1:
            continue
        if a in VAULT_CODES or b in VAULT_CODES or a in BANNED_WORDS or b in BANNED_WORDS:
            continue
        if _st_has_stem_leak(a, b, hint):
            continue
        if any(vc in hint.upper() for vc in VAULT_CODES):
            continue
        if (min(a, b), max(a, b)) in used_pairs:
            continue
        item = {"top": a, "bot": b, "hint": hint, "overlaps": (a in used_words or b in used_words)}
        if len(a) == 4:
            clean_4.append(item)
        else:
            clean_5.append(item)

    # Sort so zero-showcase-word-overlap pairs come FIRST!
    clean_4.sort(key=lambda x: x["overlaps"])
    clean_5.sort(key=lambda x: x["overlaps"])

    # Pre-analyze 5-letter writer pairs for Spicy cold-deduction eligibility (everydayPairCount == 1 & liveDictPairCount <= 2)
    spicy_writer_unique: list[dict[str, Any]] = []
    med_writer_5: list[dict[str, Any]] = []
    for item in clean_5:
        sums = w2._word_col_sums(item["top"], item["bot"])
        ev = _st_find_all_pairs(sums, e5_set)
        lv = _st_find_all_pairs(sums, wl5)
        item["sums"] = sums
        item["ev_pairs"] = ev
        item["lv_pairs"] = lv
        pinches = sum(1 for s in sums if s <= 8 or s >= 40)
        if len(ev) == 1 and len(lv) <= 2 and pinches >= 1 and not item["overlaps"]:
            spicy_writer_unique.append(item)
        else:
            med_writer_5.append(item)

    # Solver-mined pool for any extra Spicy hintless boards (everydayPairCount == 1 & liveDictPairCount <= 2)
    proper_names = {
        "ROGER", "PETER", "FRANK", "HENRY", "JAMES", "DAVID", "SARAH", "SUSAN", "MARIA",
        "LINDA", "KEVIN", "BRIAN", "JASON", "JERRY", "LARRY", "TERRY", "RANDY", "BILLY",
        "BOBBY", "JIMMY", "TOMMY", "KAREN", "BETTY", "HELEN", "DIANE", "DONNA", "CAROL",
        "JANET", "NANCY", "ALICE", "EMILY", "JULIA", "LAURA", "STEVE", "CHRIS", "SCOTT",
        "CRAIG", "KEITH", "BRUCE", "WAYNE", "RALPH", "HARRY", "BARRY", "PERRY", "ALLEN",
        "SIMON", "CLARK", "FLOYD", "LLOYD", "EDGAR", "OSCAR", "FELIX", "BORIS", "DENIS",
    }
    hi5 = [
        w for w in sorted(e5_set)
        if freq.get(w, 0) >= 8_000_000 and not w.endswith("S") and w not in used_words and w not in proper_names
    ]
    rng = random.Random(seed)
    rng.shuffle(hi5)

    def mine_spicy_pair() -> tuple[str, str, list[int], list[tuple[str, str]], list[tuple[str, str]]]:
        for _ in range(15_000):
            w_a = rng.choice(hi5)
            w_b = rng.choice(hi5)
            if w_a == w_b or w_a in used_words or w_b in used_words:
                continue
            pr = (min(w_a, w_b), max(w_a, w_b))
            if pr in used_pairs:
                continue
            sums = w2._word_col_sums(w_a, w_b)
            if tuple(sums) in used_sums:
                continue
            if sum(1 for s in sums if s <= 8 or s >= 41) < 2:
                continue
            ev = _st_find_all_pairs(sums, e5_set)
            if len(ev) != 1:
                continue
            lv = _st_find_all_pairs(sums, wl5)
            if len(lv) <= 2:
                return w_a, w_b, sums, ev, lv
        raise RuntimeError("Could not mine unique Spicy Sum-Twin pair")

    def pop_clean(pool: list[dict[str, Any]]) -> dict[str, Any] | None:
        for i, it in enumerate(pool):
            a, b = it["top"], it["bot"]
            pr = (min(a, b), max(a, b))
            sums = tuple(w2._word_col_sums(a, b))
            if pr not in used_pairs and sums not in used_sums and a not in used_words and b not in used_words:
                return pool.pop(i)
        # Second pass: allow single word reuse only if pair & sums are strictly fresh
        for i, it in enumerate(pool):
            a, b = it["top"], it["bot"]
            pr = (min(a, b), max(a, b))
            sums = tuple(w2._word_col_sums(a, b))
            if pr not in used_pairs and sums not in used_sums:
                return pool.pop(i)
        return None

    out: list[dict[str, Any]] = []
    for k_idx, diff in enumerate(tiers, start=1):
        order_num = len(showcase) + k_idx
        if diff == "easy":
            pick = pop_clean(clean_4)
            assert pick is not None, "Exhausted clean 4-letter Sum-Twin pool!"
            tw, bw, hint = pick["top"], pick["bot"], pick["hint"]
            sums = w2._word_col_sums(tw, bw)
            ev = _st_find_all_pairs(sums, e4_set)
            lv = _st_find_all_pairs(sums, wl4)
            dsize = len(wl4)
            sub = "Stack two everyday 4-letter words whose A=1..Z=26 column letters add up to every brass dial."
        elif diff == "medium":
            # Mix 4-letter & 5-letter themed pairs from Writer's bank!
            pick = pop_clean(med_writer_5) if (k_idx % 4 != 0 or not clean_4) else pop_clean(clean_4)
            if pick is None:
                pick = pop_clean(spicy_writer_unique) or pop_clean(clean_4)
            assert pick is not None, "Exhausted Medium Sum-Twin pool!"
            tw, bw, hint = pick["top"], pick["bot"], pick["hint"]
            sums = w2._word_col_sums(tw, bw)
            is4 = len(tw) == 4
            ev = _st_find_all_pairs(sums, e4_set if is4 else e5_set)
            lv = _st_find_all_pairs(sums, wl4 if is4 else wl5)
            dsize = len(wl4 if is4 else wl5)
            sub = f"Use the high and low brass dials to deduce two everyday {len(tw)}-letter words matching every sum."
        else:
            pick = pop_clean(spicy_writer_unique)
            if pick is not None:
                tw, bw = pick["top"], pick["bot"]
                sums, ev, lv = pick["sums"], pick["ev_pairs"], pick["lv_pairs"]
            else:
                tw, bw, sums, ev, lv = mine_spicy_pair()
            hint = None
            dsize = len(wl5)
            sub = "No theme hint—pure A=1..Z=26 column deduction! Crack extreme high and low dials first."

        pr = (min(tw, bw), max(tw, bw))
        used_pairs.add(pr)
        used_words.add(tw)
        used_words.add(bw)
        used_sums.add(tuple(sums))
        assert pr in lv and len(ev) >= 1
        assert not _st_has_stem_leak(tw, bw, hint)

        out.append(
            {
                "id": f"st-{order_num:02d}-{diff}",
                "order": order_num,
                "difficulty": diff,
                "title": _safe_title("sumTwin", order_num, diff),
                "subtitle": sub,
                "wordLength": len(tw),
                "themeHint": hint,
                "columnSums": sums,
                "topWord": tw,
                "bottomWord": bw,
                "revealToast": TOAST_POOLS["sumTwin"][order_num % len(TOAST_POOLS["sumTwin"])],
                "proof": {
                    "everydayPairCount": len(ev),
                    "liveDictPairCount": len(lv),
                    "liveDictSize": dsize,
                    "sampleEverydayPairs": [list(x) for x in ev[:6]],
                    "inLiveWordDict": True,
                },
            }
        )
    return out


# ============================================================================
# SCALER #7 — STRIDE-SORT (Precomputed Full N! Exact BFS Tables)
# ============================================================================

def scale_stride_sort(showcase: list[dict[str, Any]], tiers: list[str], seed: int = 70501) -> list[dict[str, Any]]:
    bfs_cache = {n: w2.ss_bfs_all(n) for n in (5, 6, 7)}
    total_perms = {5: 120, 6: 720, 7: 5040}
    seen = {(b["size"], tuple(b["start"])) for b in showcase}

    # Pre-bucket quality candidate states by (n, par)
    buckets: dict[tuple[int, int], list[tuple[int, int, tuple[int, ...], list[list[int]]]]] = {}
    for n, pars in [(5, [3, 4, 5, 6]), (6, [5, 6, 7, 8]), (7, [8, 9, 10, 11])]:
        dist, parent = bfs_cache[n]
        for par in pars:
            min_disp = max(3, n - 2) if (n == 5 and par <= 4) else max(4, n - 1)
            cands = [
                st for st, d in dist.items()
                if d == par
                and (n, st) not in seen
                and sum(1 for i, v in enumerate(st) if v != i + 1) >= min_disp
            ]
            scored = []
            for st in sorted(cands):
                mv = w2.ss_reconstruct(st, parent)
                big_j = sum(1 for i, j in mv if abs(j - i) >= 3)
                moved_vals = set()
                sim = list(st)
                for i, j in mv:
                    moved_vals.add(sim[i])
                    sim[i], sim[j] = sim[j], sim[i]
                scored.append((len(moved_vals), big_j, st, mv))
            scored.sort(key=lambda x: (-x[0], -x[1], x[2]))
            buckets[(n, par)] = scored

    rng = random.Random(seed)
    out: list[dict[str, Any]] = []
    for k_idx, diff in enumerate(tiers, start=1):
        order_num = len(showcase) + k_idx
        if diff == "easy":
            n = 5
            par_opts = [4, 5, 3, 6]
            sub = "Tap any numbered slug to leap-swap exactly its printed value left or right—sort 1 through 5 on par!"
        elif diff == "medium":
            n = 6
            par_opts = [5, 6, 7, 8]
            sub = "Six numbered brass slugs—use big 4- and 5-space leaps as springboards to sort 1 through 6 on par!"
        else:
            n = 7
            par_opts = [8, 9, 10, 11]
            sub = "Spicy 7-slug tray—plan a multi-leap sequence from the outer ends to sort 1 through 7 right on par!"

        chosen = None
        for shift in range(len(par_opts)):
            par = par_opts[(k_idx + shift) % len(par_opts)]
            pool = buckets[(n, par)]
            while pool:
                pick_i = rng.randrange(min(6, len(pool)))
                n_vals, big_j, start_st, opt_moves = pool.pop(pick_i)
                if (n, start_st) not in seen:
                    seen.add((n, start_st))
                    chosen = (n, par, n_vals, big_j, start_st, opt_moves)
                    break
            if chosen is not None:
                break
        assert chosen is not None, f"strideSort exhausted pool for #{order_num} ({diff})"
        n, par, n_vals, big_j, start_st, opt_moves = chosen

        # Forward replay verification
        arr = list(start_st)
        for i, j in opt_moves:
            assert 0 <= i < n and 0 <= j < n and abs(j - i) == arr[i]
            arr[i], arr[j] = arr[j], arr[i]
        assert arr == list(range(1, n + 1))

        out.append(
            {
                "id": f"ss-{order_num:02d}-{diff}",
                "order": order_num,
                "difficulty": diff,
                "title": _safe_title("strideSort", order_num, diff),
                "subtitle": sub,
                "size": n,
                "start": list(start_st),
                "goal": list(range(1, n + 1)),
                "par": par,
                "optimalMoves": opt_moves,
                "revealToast": TOAST_POOLS["strideSort"][order_num % len(TOAST_POOLS["strideSort"])],
                "proof": {
                    "exactShortestPar": par,
                    "reachableStatesInGraph": len(bfs_cache[n][0]),
                    "totalPermutations": total_perms[n],
                    "distinctTilesMoved": n_vals,
                    "bigJumpsCount": big_j,
                },
            }
        )
    return out


# ============================================================================
# SCALER #8 — ORTHO-TWINS (Exact Joint-State BFS + Balanced Choreography)
# ============================================================================

def scale_ortho_twins(showcase: list[dict[str, Any]], tiers: list[str], seed: int = 80501) -> list[dict[str, Any]]:
    seen = {
        (
            tuple(map(tuple, b["walls"])),
            tuple(b["goldStart"]),
            tuple(b["goldGoal"]),
            tuple(b["silverStart"]),
            tuple(b["silverGoal"]),
        )
        for b in showcase
    }
    out: list[dict[str, Any]] = []
    for k_idx, diff in enumerate(tiers, start=1):
        order_num = len(showcase) + k_idx
        if diff == "easy":
            target_par = 5 + (k_idx % 3)  # 5, 6, 7
            n_walls, min_des, max_des = (4 if target_par == 5 else 5), 1, min(3, target_par // 2)
            sub = "Steer Gold—Silver always steps 90° clockwise! Use courtyard walls to slip both walkers into sync."
        elif diff == "medium":
            target_par = 8 + (k_idx % 3)  # 8, 9, 10
            n_walls, min_des, max_des = (5 if target_par == 8 else 6), 2, target_par // 2
            sub = "Combine synchronized glides with deliberate wall bumps so Gold and Silver dock on the same turn."
        else:
            target_par = 11 + (k_idx % 4)  # 11, 12, 13, 14
            n_walls, min_des, max_des = 6, 3, target_par // 2
            sub = "Spicy coupled choreography—thread both brass walkers around six pillars for a simultaneous finish!"

        found = None
        for retry in range(15):
            layout, proof = w2._search_ortho_twins(target_par, n_walls, min_des, max_des, seed + order_num * 103 + retry * 211)
            key = (
                tuple(map(tuple, layout["walls"])),
                tuple(layout["goldStart"]),
                tuple(layout["goldGoal"]),
                tuple(layout["silverStart"]),
                tuple(layout["silverGoal"]),
            )
            if key not in seen:
                seen.add(key)
                found = (layout, proof)
                break
        assert found is not None, f"orthoTwins failed for #{order_num}"
        layout, proof = found

        out.append(
            {
                "id": f"ot-{order_num:02d}-{diff}",
                "order": order_num,
                "difficulty": diff,
                "title": _safe_title("orthoTwins", order_num, diff),
                "subtitle": sub,
                "rows": layout["rows"],
                "cols": layout["cols"],
                "walls": layout["walls"],
                "goldStart": layout["goldStart"],
                "goldGoal": layout["goldGoal"],
                "silverStart": layout["silverStart"],
                "silverGoal": layout["silverGoal"],
                "par": proof["par"],
                "optimalDirections": proof["optimalDirections"],
                "revealToast": TOAST_POOLS["orthoTwins"][order_num % len(TOAST_POOLS["orthoTwins"])],
                "proof": {
                    "exactShortestPar": proof["par"],
                    "minDesyncsOnAllOptimalPaths": proof["minDesyncsOnAllOptimalPaths"],
                    "replayDesyncs": proof["replayDesyncs"],
                    "replayBothMoved": proof["replayBothMoved"],
                    "maxDirectionRun": proof["maxDirectionRun"],
                    "reachableJointStates": proof["reachableJointStates"],
                },
            }
        )
    return out


# ============================================================================
# BOOK ASSEMBLY, PURITY CERTIFICATION & CLI
# ============================================================================

def build_book_for_game(
    game: str,
    total_count: int,
    smoke: bool,
    showcase_all: dict[str, list[dict[str, Any]]],
    fg: dict[str, Any],
    wb: dict[str, Any],
    enable1: set[str],
) -> tuple[dict[str, Any], float]:
    t0 = time.perf_counter()
    showcase = copy.deepcopy(showcase_all[game])
    extra_count = 3 if smoke else max(0, total_count - len(showcase))
    tiers = _tier_schedule(extra_count, smoke=smoke)

    if game == "twinPress":
        extra = scale_twin_press(showcase, tiers)
    elif game == "brassTension":
        extra = scale_brass_tension(showcase, tiers)
    elif game == "selfCount":
        extra = scale_self_count(showcase, tiers)
    elif game == "leapSpell":
        extra = scale_leap_spell(showcase, tiers, wb, enable1)
    elif game == "bitCascade":
        extra = scale_bit_cascade(showcase, tiers)
    elif game == "sumTwin":
        extra = scale_sum_twin(showcase, tiers, fg, wb, enable1)
    elif game == "strideSort":
        extra = scale_stride_sort(showcase, tiers)
    elif game == "orthoTwins":
        extra = scale_ortho_twins(showcase, tiers)
    else:
        raise ValueError(f"Unknown game: {game}")

    boards = showcase + extra
    # Verify sequential order, unique IDs, and breakdown
    ids = [b["id"] for b in boards]
    assert len(ids) == len(set(ids)), f"Duplicate board IDs in {game}!"
    for idx, b in enumerate(boards, start=1):
        assert b["order"] == idx, f"Order mismatch in {game}: {b['order']} != {idx}"

    diff_counts = {
        "easy": sum(1 for b in boards if b["difficulty"] == "easy"),
        "medium": sum(1 for b in boards if b["difficulty"] == "medium"),
        "spicy": sum(1 for b in boards if b["difficulty"] == "spicy"),
    }
    title, subtitle = BOOK_TITLES[game]
    payload = {
        "schemaVersion": 1,
        "gameId": game,
        "slug": FIELD_GUIDE_KEY[game],
        "title": title,
        "subtitle": subtitle,
        "fieldGuide": fg["fieldGuides"][FIELD_GUIDE_KEY[game]],
        "totalBoards": len(boards),
        "showcaseCount": len(showcase),
        "expansionCount": len(extra),
        "difficultyBreakdown": diff_counts,
        "boards": boards,
    }

    # Global ST-13 & Vault-code purity verification BEFORE returning/writing!
    st13_errs = check_spoiler_and_devspeak(payload, f"{FIELD_GUIDE_KEY[game]}-book.json")
    assert not st13_errs, f"ST-13 errors in {game}: {st13_errs}"
    raw_text = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    raw_up = raw_text.upper()
    for vc in VAULT_CODES:
        assert vc not in raw_up, f"Vault code {vc} leaked in {game} book!"
    for banned in ("mathematically proven", "fixed center jewel", "playtesting"):
        assert banned not in raw_text.lower(), f"Dev-speak {banned!r} leaked in {game} book!"

    elapsed = time.perf_counter() - t0
    return payload, elapsed


def parse_games_arg(games_raw: str) -> list[str]:
    if games_raw.strip().lower() == "all":
        return list(ALL_GAMES)
    out: list[str] = []
    for tok in games_raw.split(","):
        key = tok.strip().lower()
        if not key:
            continue
        if key not in GAME_ALIASES:
            raise ValueError(f"Unknown game {tok!r}. Valid: {', '.join(ALL_GAMES)}")
        canon = GAME_ALIASES[key]
        if canon not in out:
            out.append(canon)
    return out


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Generate & prove 64-board Featured Books for the 8 Originals.")
    parser.add_argument("--games", default="all", help="Comma-separated game IDs or 'all'")
    parser.add_argument("--count", type=int, default=64, help="Total boards per book (default 64 = 5 showcase + 59 new: 16E/26M/22S)")
    parser.add_argument("--out-dir", default="content/shared/originals-books-staging", help="Staging output directory")
    parser.add_argument("--smoke", action="store_true", help="Fast smoke mode: 3 new boards/game (1E/1M/1S = 24 new), dry-run unless --write-smoke")
    parser.add_argument("--dry-run", action="store_true", help="Run full solver & ST-13/Vault proofs without writing files")
    parser.add_argument("--write-smoke", action="store_true", help="Allow writing output JSONs during --smoke")
    args = parser.parse_args(argv)

    games = parse_games_arg(args.games)
    showcase_all, fg, wb = _load_showcase_and_banks()
    enable1 = {
        w.strip().upper()
        for w in (DATA_DIR / "enable1.txt").read_text(encoding="utf-8").splitlines()
        if w.strip().isalpha()
    }

    do_write = (not args.dry_run) and (not args.smoke or args.write_smoke)
    out_dir = (REPO / args.out_dir).resolve()
    # Hard safety guard: NEVER allow writing directly into frozen live paths!
    frozen_live = [
        (SHARED_DIR / "prototype-lab-boards.json").resolve(),
        (SHARED_DIR / "prototype-lab-boards-wave2.json").resolve(),
        (REPO / "public").resolve(),
        (REPO / "src").resolve(),
        (REPO / "tests").resolve(),
    ]
    if do_write:
        for fr in frozen_live:
            if out_dir == fr or fr in out_dir.parents:
                raise RuntimeError(f"Refusing to write into frozen path: {out_dir}")
        out_dir.mkdir(parents=True, exist_ok=True)

    mode_label = "SMOKE (5 showcase + 3 new/game = 24 new boards)" if args.smoke else f"FULL ({args.count} boards/game)"
    print(f"=== ORIGINALS 50-BOARD HARNESS — {mode_label} | games={len(games)} | write={do_write} ===")
    grand_t0 = time.perf_counter()
    total_new = 0
    total_boards = 0

    for g in games:
        book, dt = build_book_for_game(g, args.count, args.smoke, showcase_all, fg, wb, enable1)
        total_new += book["expansionCount"]
        total_boards += book["totalBoards"]
        diff_str = f"E={book['difficultyBreakdown']['easy']}/M={book['difficultyBreakdown']['medium']}/S={book['difficultyBreakdown']['spicy']}"
        extra_info = ""
        if g == "sumTwin":
            new_pairs = [f"{b['topWord']}+{b['bottomWord']}{'(noHint)' if b['themeHint'] is None else ''}" for b in book["boards"][5:]]
            extra_info = f" | new={new_pairs[:3]}"
        elif g == "leapSpell":
            new_words = [f"{b['targetWord']}({b['deadlockRatePct']}%)" for b in book["boards"][5:]]
            extra_info = f" | new={new_words[:3]}"
        elif g == "bitCascade":
            new_waves = [f"w{b['expectedWaves']}/nm{b['proof']['nearMissGuardTrips']}" for b in book["boards"][5:]]
            extra_info = f" | new={new_waves[:3]}"
        elif g == "orthoTwins":
            new_ot = [f"p{b['par']}/d{b['proof']['minDesyncsOnAllOptimalPaths']}/b{b['proof']['replayBothMoved']}" for b in book["boards"][5:]]
            extra_info = f" | new={new_ot[:3]}"

        if do_write:
            out_file = out_dir / f"{book['slug']}-{book['totalBoards']}pack.json"
            raw = json.dumps(book, indent=2, ensure_ascii=False) + "\n"
            tmp = out_file.with_suffix(".json.tmp")
            tmp.write_bytes(raw.encode("utf-8"))
            os.replace(tmp, out_file)
            sz = f" -> {out_file.name} ({out_file.stat().st_size:,} B)"
        else:
            sz = " (dry-run verified)"

        print(f"  [PASS] {g:12s}: {book['totalBoards']:2d} boards (+{book['expansionCount']:2d} new, {diff_str}) in {dt:5.2f}s{extra_info}{sz}")

    grand_dt = time.perf_counter() - grand_t0
    print(
        f"\n[ALL {len(games)}/8 ORIGINALS CERTIFIED — {total_boards} total / +{total_new} new proven boards, "
        f"ST-13=0, VAULT=0] Total elapsed: {grand_dt:.2f}s"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
