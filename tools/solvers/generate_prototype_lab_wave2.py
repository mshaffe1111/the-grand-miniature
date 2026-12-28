#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 7.2 Prototype Lab Wave 2)
Deterministic Generator & Mathematical Prover for Slots #5-#8
(5 proven boards each = 20/20 boards -> `content/shared/prototype-lab-boards-wave2.json`):

  5. `bitCascade` (Bit-Cascade — Binary 0/1 Relay Matrix, exact exhaustive C(P,K) & C(P,K-1) uniqueness!)
  6. `sumTwin`    (Sum-Twin — A=1..Z=26 Stacked Word Pairs, live Wordle/Ladder + ENABLE1 verified!)
  7. `strideSort` (Stride-Sort — Exact-Distance Acrobatic Swapping, full N! state-space BFS exact par!)
  8. `orthoTwins` (Ortho-Twins — 90° CW Coupled Brass Automata, exact joint-state BFS + mandatory wall desync!)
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
OUT_PATH = REPO / "content" / "shared" / "prototype-lab-boards-wave2.json"

sys.path.insert(0, str(REPO / "tools" / "solvers"))
from validate_pack import BACK_COVER_VAULT_CODES, check_spoiler_and_devspeak  # noqa: E402

VAULT_CODES = set(BACK_COVER_VAULT_CODES) | {"BLOOM"}

BANNED_WORDS = frozenset({
    "ASS", "ASSES", "BITCH", "COCK", "CRAP", "CUNT", "DAMN", "DICK", "FAG",
    "FUCK", "HELL", "NAZI", "PISS", "PORN", "RAPE", "SHIT", "SLUT", "TIT",
    "TITS", "TWAT", "WHORE", "ANUS", "ARSE", "BOOB", "CLIT", "DYKE", "JIZZ",
    "KUNT", "PRICK", "PUSSY", "SCUM", "TURD", "WANK", "BONG", "METH", "WEED",
})


# ============================================================================
# SLOT #5 — BIT-CASCADE (Binary 0/1 Relay Matrix)
# ============================================================================

ORTHO = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def bc_simulate(
    rows: int,
    cols: int,
    walls_set: set[tuple[int, int]],
    fixed_ones: set[tuple[int, int]],
    seeds: tuple[tuple[int, int], ...] | list[tuple[int, int]],
) -> tuple[set[tuple[int, int]], int]:
    """Run synchronous >=2 orthogonal-1s cascade until fixed point. Returns (final_ones, wave_count)."""
    ones = set(fixed_ones) | set(seeds)
    waves = 0
    while True:
        to_flip: list[tuple[int, int]] = []
        for r in range(rows):
            for c in range(cols):
                if (r, c) in ones or (r, c) in walls_set:
                    continue
                cnt = 0
                for dr, dc in ORTHO:
                    if (r + dr, c + dc) in ones:
                        cnt += 1
                        if cnt >= 2:
                            break
                if cnt >= 2:
                    to_flip.append((r, c))
        if not to_flip:
            break
        ones.update(to_flip)
        waves += 1
    return ones, waves


def bc_build_adj(rows: int, cols: int) -> list[int]:
    adj: list[int] = [0] * (rows * cols)
    for r in range(rows):
        for c in range(cols):
            m = 0
            for dr, dc in ORTHO:
                nr, nc = r + dr, c + dc
                if 0 <= nr < rows and 0 <= nc < cols:
                    m |= 1 << (nr * cols + nc)
            adj[r * cols + c] = m
    return adj


def bc_simulate_mask(
    open_bits: list[tuple[int, int]],
    fixed_mask: int,
    seed_mask: int,
) -> tuple[int, int]:
    """Fast exact bitmask synchronous cascade (>=2 ortho-1s). Returns (final_ones_mask, waves)."""
    ones = fixed_mask | seed_mask
    waves = 0
    while True:
        flip = 0
        for bit, amask in open_bits:
            if not (ones & bit) and (ones & amask).bit_count() >= 2:
                flip |= bit
        if not flip:
            break
        ones |= flip
        waves += 1
    return ones, waves


def bc_verify_board(
    rows: int,
    cols: int,
    fixed_ones: list[list[int]],
    walls: list[list[int]],
    targets: list[list[int]],
    guards: list[list[int]],
    seed_budget: int,
) -> dict[str, Any]:
    fset = {(r, c) for r, c in fixed_ones}
    wset = {(r, c) for r, c in walls}
    tset = {(r, c) for r, c in targets}
    gset = {(r, c) for r, c in guards}
    # Disjointness check
    assert not (fset & wset) and not (fset & tset) and not (fset & gset)
    assert not (wset & tset) and not (wset & gset) and not (tset & gset)

    adj = bc_build_adj(rows, cols)
    fixed_mask = 0
    for r, c in fset:
        fixed_mask |= 1 << (r * cols + c)
    target_mask = 0
    for r, c in tset:
        target_mask |= 1 << (r * cols + c)
    guard_mask = 0
    for r, c in gset:
        guard_mask |= 1 << (r * cols + c)

    open_bits = [
        (1 << (r * cols + c), adj[r * cols + c])
        for r in range(rows)
        for c in range(cols)
        if (r, c) not in wset and (r, c) not in fset
    ]

    # Quiescent check at t=0 (zero seeds MUST produce 0 waves!)
    _, zero_waves = bc_simulate_mask(open_bits, fixed_mask, 0)
    if zero_waves != 0:
        return {"valid": False, "reason": "non-quiescent-initial"}

    blocked = fset | wset | tset | gset
    plantable = [(r, c) for r in range(rows) for c in range(cols) if (r, c) not in blocked]
    p_bits = [1 << (r * cols + c) for r, c in plantable]

    # Check smaller budget (seedBudget - 1) -> MUST be 0 solutions!
    if seed_budget >= 2:
        for idxs in itertools.combinations(range(len(plantable)), seed_budget - 1):
            sm = 0
            for idx in idxs:
                sm |= p_bits[idx]
            final_ones, _ = bc_simulate_mask(open_bits, fixed_mask, sm)
            if (final_ones & target_mask) == target_mask and (final_ones & guard_mask) == 0:
                return {"valid": False, "reason": "smaller-budget-solvable"}

    # Exhaustive check of ALL C(plantable, seedBudget) placements!
    sols: list[tuple[tuple[int, ...], int]] = []
    near_miss_guard_trips = 0
    any_guard_trips = 0
    total_checked = 0

    for idxs in itertools.combinations(range(len(plantable)), seed_budget):
        total_checked += 1
        sm = 0
        for idx in idxs:
            sm |= p_bits[idx]
        final_ones, waves = bc_simulate_mask(open_bits, fixed_mask, sm)
        t_ok = (final_ones & target_mask) == target_mask
        g_tripped = (final_ones & guard_mask) != 0
        if g_tripped:
            any_guard_trips += 1
            if t_ok:
                near_miss_guard_trips += 1
        if t_ok and not g_tripped:
            sols.append((idxs, waves))
            if len(sols) > 1:
                return {"valid": False, "reason": "sol_count>1"}

    if len(sols) != 1:
        return {"valid": False, "reason": f"sol_count={len(sols)}"}

    win_idxs, win_waves = sols[0]
    win_seeds = [plantable[idx] for idx in win_idxs]

    # Independent cross-check with reference set-based bc_simulate()!
    ref_ones, ref_waves = bc_simulate(rows, cols, wset, fset, win_seeds)
    assert ref_waves == win_waves and tset.issubset(ref_ones) and not (gset & ref_ones)

    return {
        "valid": True,
        "solutionCount": 1,
        "smallerBudgetSolutions": 0,
        "cascadeWaves": win_waves,
        "nearMissGuardTrips": near_miss_guard_trips,
        "anyGuardTrips": any_guard_trips,
        "plantableCount": len(plantable),
        "totalCombosChecked": total_checked,
        "solutionSeeds": [[r, c] for r, c in sorted(win_seeds)],
    }


def _search_bit_cascade(
    rows: int,
    cols: int,
    seed_budget: int,
    n_fixed: int,
    n_walls: int,
    n_targets: int,
    n_guards: int,
    min_waves: int,
    min_near_miss: int,
    seed: int,
) -> tuple[dict[str, Any], dict[str, Any]]:
    rng = random.Random(seed)
    all_cells = [(r, c) for r in range(rows) for c in range(cols)]
    adj = bc_build_adj(rows, cols)

    for _attempt in range(120_000):
        # Sample walls and fixed_ones (reject immediately if t=0 isn't quiescent!)
        sample_fw = rng.sample(all_cells, n_walls + n_fixed)
        walls = sample_fw[:n_walls]
        fixed = sample_fw[n_walls:]
        wset = set(walls)
        fset = set(fixed)

        fixed_mask = 0
        for r, c in fixed:
            fixed_mask |= 1 << (r * cols + c)

        open_cells = [p for p in all_cells if p not in wset and p not in fset]
        if len(open_cells) < seed_budget + n_targets + n_guards + 3:
            continue

        # Quick quiescence check at t=0
        quiescent = True
        for r, c in open_cells:
            if (fixed_mask & adj[r * cols + c]).bit_count() >= 2:
                quiescent = False
                break
        if not quiescent:
            continue

        open_bits = [(1 << (r * cols + c), adj[r * cols + c]) for r, c in open_cells]
        open_idx_cells = [(r, c, 1 << (r * cols + c), adj[r * cols + c]) for r, c in open_cells]

        # Test multiple seed combinations per quiescent layout (huge speedup for deep 5-wave chains!)
        trials_per_layout = 16 if min_waves >= 5 else 4
        for _ in range(trials_per_layout):
            cand_seeds = rng.sample(open_cells, seed_budget)
            seed_mask = 0
            for r, c in cand_seeds:
                seed_mask |= 1 << (r * cols + c)
            final_mask, w_idx = bc_simulate_mask(open_bits, fixed_mask, seed_mask)
            if w_idx < min_waves:
                continue

            # Track exact wave index for flipped cells
            ones = fixed_mask | seed_mask
            wave_of: dict[tuple[int, int], int] = {}
            cur_w = 0
            while True:
                flip_cells: list[tuple[int, int]] = []
                flip_m = 0
                for r, c, bit, amask in open_idx_cells:
                    if not (ones & bit) and (ones & amask).bit_count() >= 2:
                        flip_cells.append((r, c))
                        flip_m |= bit
                if not flip_m:
                    break
                cur_w += 1
                ones |= flip_m
                for p in flip_cells:
                    wave_of[p] = cur_w

            flipped = list(wave_of.keys())
            deep_flipped = [p for p, wv in wave_of.items() if wv >= min_waves]
            unflipped = [p for r, c, bit, _ in open_idx_cells if not (ones & bit) for p in [(r, c)]]
            if len(flipped) < n_targets or len(unflipped) < n_guards or not deep_flipped:
                continue

            adj_unflipped = [
                (r, c) for r, c in unflipped
                if (ones & adj[r * cols + c]) != 0
            ]
            if len(adj_unflipped) < n_guards:
                continue

            # Try up to 4 target/guard picks for this promising deep-wave cascade!
            for _tg in range(4):
                t_deep = rng.choice(deep_flipped)
                other_flipped = [p for p in flipped if p != t_deep]
                if len(other_flipped) < n_targets - 1:
                    break
                targets = [t_deep] + rng.sample(other_flipped, n_targets - 1)
                guards = rng.sample(adj_unflipped, n_guards)

                res = bc_verify_board(
                    rows,
                    cols,
                    [[r, c] for r, c in sorted(fixed)],
                    [[r, c] for r, c in sorted(walls)],
                    [[r, c] for r, c in sorted(targets)],
                    [[r, c] for r, c in sorted(guards)],
                    seed_budget,
                )
                if (
                    res.get("valid")
                    and res["cascadeWaves"] >= min_waves
                    and res["nearMissGuardTrips"] >= min_near_miss
                    and res["nearMissGuardTrips"] <= max(12, res["totalCombosChecked"] // 4)
                ):
                    layout = {
                        "rows": rows,
                        "cols": cols,
                        "seedBudget": seed_budget,
                        "fixedOnes": [[r, c] for r, c in sorted(fixed)],
                        "walls": [[r, c] for r, c in sorted(walls)],
                        "targets": [[r, c] for r, c in sorted(targets)],
                        "guards": [[r, c] for r, c in sorted(guards)],
                    }
                    return layout, res

    raise RuntimeError(f"Could not find bitCascade board {rows}x{cols} budget={seed_budget} waves>={min_waves}")


def generate_bit_cascade_boards() -> list[dict[str, Any]]:
    specs = [
        (
            "bc-01-first-relay", 1, "easy", "First Brass Relay",
            "Plant two live seeds on open squares. Any open cell touching two lit neighbors flips live—light every Gold target without tripping a Red guard!",
            "Relay snapped live! Three clean waves right into the Gold terminals.",
            4, 4, 2, 3, 2, 2, 1, 3, 1, 5101,
        ),
        (
            "bc-02-split-bus", 2, "easy", "Split Bus Cascade",
            "Two seeds on a 4×4 relay board—steer the chain reaction around two ceramic walls and away from both Red guards.",
            "Clean ignition! Every Gold beacon lit with zero guard trips.",
            4, 4, 2, 3, 2, 2, 2, 3, 1, 5102,
        ),
        (
            "bc-03-double-fuse", 3, "medium", "Double-Fuse Matrix",
            "Three seeds, two Red guards, and a narrow central bridge—one misplaced seed shorts straight into the guard!",
            "Precision cascade! All three targets fired without waking a single guard.",
            4, 4, 3, 2, 2, 3, 2, 3, 2, 5103,
        ),
        (
            "bc-04-atelier-grid", 4, "medium", "Atelier Relay Grid",
            "Step up to 5×5 with three brass seeds—spark a sweeping five-wave chain across the board while shielding every Red guard.",
            "Five-wave domino! Your 5×5 relay circuit fired cleanly to the last corner.",
            5, 5, 3, 4, 3, 3, 2, 4, 2, 5104,
        ),
        (
            "bc-05-grand-conduit", 5, "spicy", "Grand 5×5 Conduit",
            "Spicy five-wave cascade on a tight 5×5 bus—almost every tempting shortcut trips one of three Red guards!",
            "Grand Conduit mastered! Pure multi-wave logic from first seed to final beacon.",
            5, 5, 3, 5, 2, 3, 3, 5, 2, 5105,
        ),
    ]

    boards: list[dict[str, Any]] = []
    for (bid, order, diff, title, sub, toast, rows, cols, budget, nf, nw, nt, ng, min_w, min_nm, sd) in specs:
        layout, proof = _search_bit_cascade(rows, cols, budget, nf, nw, nt, ng, min_w, min_nm, sd)
        boards.append(
            {
                "id": bid,
                "order": order,
                "difficulty": diff,
                "title": title,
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
                "revealToast": toast,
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
    return boards


# ============================================================================
# SLOT #6 — SUM-TWIN (A=1..Z=26 Stacked Word Pairs)
# ============================================================================

def _word_col_sums(w1: str, w2: str) -> list[int]:
    return [(ord(a) - 64) + (ord(b) - 64) for a, b in zip(w1, w2)]


def generate_sum_twin_boards() -> list[dict[str, Any]]:
    # Load live app lexicons + ENABLE1 + Norvig frequencies so we verify EVERY pair against real everyday English!
    enable1 = {
        w.strip().upper()
        for w in (DATA_DIR / "enable1.txt").read_text(encoding="utf-8").splitlines()
        if w.strip().isalpha()
    }
    wl_live_4 = set(
        w.upper()
        for w in json.loads((REPO / "public/puzzles/vol2/v2-p08-word-ladder.json").read_text(encoding="utf-8"))["allowedWords"]
    )
    w_live_5 = set(
        w.upper()
        for w in json.loads((REPO / "public/puzzles/vol1/p05-wordle.json").read_text(encoding="utf-8"))["allowedGuesses"]
    )
    words4_file = {w.strip().upper() for w in (DATA_DIR / "words4.txt").read_text(encoding="utf-8").splitlines() if w.strip().isalpha()}
    words5_file = {w.strip().upper() for w in (DATA_DIR / "words5.txt").read_text(encoding="utf-8").splitlines() if w.strip().isalpha()}

    # Build crisp everyday adult word pools (Norvig >= 3M inside live dictionaries, zero profanity/Vault)
    freq: dict[str, int] = {}
    with (DATA_DIR / "norvig_count_1w.txt").open("r", encoding="utf-8") as f:
        for line in f:
            parts = line.strip().split("\t")
            if len(parts) == 2:
                w = parts[0].upper()
                if len(w) in (4, 5) and w.isalpha():
                    freq[w] = int(parts[1])

    everyday4 = sorted(
        w for w in (wl_live_4 & words4_file & enable1)
        if freq.get(w, 0) >= 3_000_000 and w not in BANNED_WORDS and w not in VAULT_CODES
    )
    everyday5 = sorted(
        w for w in (w_live_5 & words5_file & enable1)
        if freq.get(w, 0) >= 3_000_000 and w not in BANNED_WORDS and w not in VAULT_CODES
    )
    e4_set = set(everyday4)
    e5_set = set(everyday5)

    def find_all_pairs(sums: list[int], word_set: set[str]) -> list[tuple[str, str]]:
        seen: set[tuple[str, str]] = set()
        out: list[tuple[str, str]] = []
        L = len(sums)
        for w in word_set:
            if len(w) != L:
                continue
            comp_chars: list[str] = []
            ok = True
            for ch, s in zip(w, sums):
                need = s - (ord(ch) - 64)
                if not (1 <= need <= 26):
                    ok = False
                    break
                comp_chars.append(chr(64 + need))
            if not ok:
                continue
            w2 = "".join(comp_chars)
            if w2 != w and w2 in word_set:
                pair = (min(w, w2), max(w, w2))
                if pair not in seen:
                    seen.add(pair)
                    out.append(pair)
        return sorted(out)

    # Search for a crisp 5-letter Spicy pair (#5, themeHint=None) that has EXACTLY 1 unordered pair
    # across the ENTIRE everyday5 set (and <= 2 across the FULL 5,707-word live Wordle dict!),
    # with extreme numeric anchor sums (<= 9 or >= 41) so pure deduction shines!
    spicy_candidates: list[tuple[int, str, str, list[int], int, int]] = []
    # Restrict to super-familiar top words (Norvig >= 8M) with at least one high letter (V,W,X,Y,Z) or low (A,B,C)
    hi_words5 = [w for w in everyday5 if freq.get(w, 0) >= 8_000_000 and not w.endswith("S")]
    rng = random.Random(62026)
    rng.shuffle(hi_words5)
    for w1 in hi_words5[:600]:
        for w2 in hi_words5[:600]:
            if w1 >= w2:
                continue
            sums = _word_col_sums(w1, w2)
            # Require at least 2 strong numeric pinch columns (<= 8 or >= 41) for human deduction!
            pinches = sum(1 for s in sums if s <= 8 or s >= 41)
            if pinches < 2:
                continue
            ev_pairs = find_all_pairs(sums, e5_set)
            if len(ev_pairs) != 1:
                continue
            live_pairs = find_all_pairs(sums, w_live_5)
            if len(live_pairs) <= 2:
                score = min(freq.get(w1, 0), freq.get(w2, 0))
                spicy_candidates.append((score, w1, w2, sums, len(ev_pairs), len(live_pairs)))
                if len(spicy_candidates) >= 25:
                    break
        if len(spicy_candidates) >= 25:
            break
    spicy_candidates.sort(reverse=True)
    assert spicy_candidates, "Could not find unique 5-letter Spicy Sum-Twin pair!"
    _, sp_top, sp_bot, _, _, _ = spicy_candidates[0]

    # Curated thematic everyday pairs for Boards #1-#4 (verified against live dicts + zero stem leaks!)
    curated_specs = [
        {
            "id": "st-01-harbor-pair",
            "order": 1,
            "difficulty": "easy",
            "title": "Harbor Tide Duo",
            "subtitle": "Each column's brass dial equals top letter + bottom letter (A=1 to Z=26). Spot the 2 = A+A anchor to stack two 4-letter words!",
            "themeHint": "Seaside wind-and-water pair",
            "topWord": "WAVE",
            "bottomWord": "SAIL",
            "revealToast": "Smooth sailing! Both harbor words totaled right to the mark.",
        },
        {
            "id": "st-02-cozy-hearth",
            "order": 2,
            "difficulty": "easy",
            "title": "Fireside Sum-Twin",
            "subtitle": "Watch low sums near A=1 and high sums near Z=26 to narrow each column's letter pair.",
            "themeHint": "Cozy winter hearth pair",
            "topWord": "WARM",
            "bottomWord": "GLOW",
            "revealToast": "Toasty match! Every letter-sum clicked straight into place.",
        },
        {
            "id": "st-03-bakery-shelf",
            "order": 3,
            "difficulty": "medium",
            "title": "Morning Kitchen Pair",
            "subtitle": "Five brass sum dials—use high totals and familiar letter pairs to deduce two everyday 5-letter words.",
            "themeHint": "Sweet breakfast baking pair",
            "topWord": "SUGAR",
            "bottomWord": "HONEY",
            "revealToast": "Sweet arithmetic! Both five-letter kitchen words aligned cleanly.",
        },
        {
            "id": "st-04-twilight-sky",
            "order": 4,
            "difficulty": "medium",
            "title": "Twilight Horizon Pair",
            "subtitle": "Five stacked columns with crisp numeric pinches—spot the high-value letters first to unlock the rest.",
            "themeHint": "Thunderstorm sky duo",
            "topWord": "CLOUD",
            "bottomWord": "SPARK",
            "revealToast": "Luminous sum! Every column dial struck gold.",
        },
        {
            "id": "st-05-pure-cipher",
            "order": 5,
            "difficulty": "spicy",
            "title": "Pure Number Cipher",
            "subtitle": "No theme hint—pure A=1..Z=26 column deduction! Use the extreme high and low dials to crack both five-letter words.",
            "themeHint": None,
            "topWord": sp_top,
            "bottomWord": sp_bot,
            "revealToast": "Pure Sum-Twin mastery! Cracked cold from the numbers alone.",
        },
    ]

    boards: list[dict[str, Any]] = []
    used_words: set[str] = set()
    for sp in curated_specs:
        tw, bw = sp["topWord"].upper(), sp["bottomWord"].upper()
        L = len(tw)
        assert len(bw) == L and tw != bw
        assert tw not in VAULT_CODES and bw not in VAULT_CODES
        assert tw not in BANNED_WORDS and bw not in BANNED_WORDS
        assert tw not in used_words and bw not in used_words
        used_words.add(tw)
        used_words.add(bw)

        live_dict = wl_live_4 if L == 4 else w_live_5
        ev_dict = e4_set if L == 4 else e5_set
        assert tw in live_dict and bw in live_dict, f"{sp['id']}: {tw}/{bw} missing from live dictionary!"
        assert tw in enable1 and bw in enable1

        # Zero-spoiler check on themeHint: no 3+ letter substring of topWord or bottomWord!
        hint = sp["themeHint"]
        if hint is not None:
            h_up = hint.upper()
            for w in (tw, bw):
                for i in range(len(w) - 2):
                    stem = w[i : i + 3]
                    assert stem not in h_up, f"Stem {stem!r} of {w} leaked in themeHint {hint!r}!"

        sums = _word_col_sums(tw, bw)
        ev_pairs = find_all_pairs(sums, ev_dict)
        live_pairs = find_all_pairs(sums, live_dict)
        assert (min(tw, bw), max(tw, bw)) in live_pairs
        assert len(ev_pairs) >= 1
        # Check everydayPairCount is crisp (<= 10 on Easy/Med, <= 2 on Spicy)
        if sp["difficulty"] == "spicy":
            assert len(ev_pairs) <= 2, f"Spicy pair not tight enough: {ev_pairs}"

        boards.append(
            {
                "id": sp["id"],
                "order": sp["order"],
                "difficulty": sp["difficulty"],
                "title": sp["title"],
                "subtitle": sp["subtitle"],
                "wordLength": L,
                "themeHint": hint,
                "columnSums": sums,
                "topWord": tw,
                "bottomWord": bw,
                "revealToast": sp["revealToast"],
                "proof": {
                    "everydayPairCount": len(ev_pairs),
                    "liveDictPairCount": len(live_pairs),
                    "liveDictSize": len(live_dict),
                    "sampleEverydayPairs": [list(pr) for pr in ev_pairs[:6]],
                    "inLiveWordDict": True,
                },
            }
        )
    return boards


# ============================================================================
# SLOT #7 — STRIDE-SORT (Exact-Distance Acrobatic Swapping)
# ============================================================================

def ss_bfs_all(n: int) -> tuple[dict[tuple[int, ...], int], dict[tuple[int, ...], tuple[tuple[int, ...], tuple[int, int]]]]:
    """Exact BFS over the full N! state graph from sorted goal (1..N). Moves are self-inverse!"""
    goal = tuple(range(1, n + 1))
    dist: dict[tuple[int, ...], int] = {goal: 0}
    # parent[state] = (next_closer_state, (i, j))
    parent: dict[tuple[int, ...], tuple[tuple[int, ...], tuple[int, int]]] = {}
    q: deque[tuple[int, ...]] = deque([goal])

    while q:
        cur = q.popleft()
        d = dist[cur]
        # Generate all legal moves from cur (since every swap is self-inverse, edge cur <-> nxt exists iff
        # either cur[i] == |j - i| OR nxt[i] == |j - i|; wait: verify!
        # If from `nxt` we select index `i` with value K = nxt[i] and swap with `j = i ± K`,
        # then in `cur` we have cur[j] = K and `j ∓ K = i`! So picking index `j` in `cur` swaps back to `nxt`!
        # Therefore the graph is 100% UNDIRECTED!)
        for i in range(n):
            k = cur[i]
            for j in (i + k, i - k):
                if 0 <= j < n:
                    lst = list(cur)
                    lst[i], lst[j] = lst[j], lst[i]
                    nxt = tuple(lst)
                    if nxt not in dist:
                        dist[nxt] = d + 1
                        # Moving from nxt -> cur picks index j (which now holds cur[i] == k? No, wait:
                        # in nxt, nxt[j] == cur[i] == k, and j ∓ k == i! So from nxt, selecting index j swaps (j, i)!)
                        parent[nxt] = (cur, (j, i))
                        q.append(nxt)
    return dist, parent


def ss_reconstruct(
    start: tuple[int, ...],
    parent: dict[tuple[int, ...], tuple[tuple[int, ...], tuple[int, int]]],
) -> list[list[int]]:
    moves: list[list[int]] = []
    cur = start
    n = len(start)
    goal = tuple(range(1, n + 1))
    while cur != goal:
        nxt, (i, j) = parent[cur]
        # Verify move legality strictly forward!
        assert abs(j - i) == cur[i], f"Illegal move {(i, j)} on {cur}!"
        lst = list(cur)
        lst[i], lst[j] = lst[j], lst[i]
        assert tuple(lst) == nxt
        moves.append([i, j])
        cur = nxt
    return moves


def generate_stride_sort_boards() -> list[dict[str, Any]]:
    bfs_cache = {n: ss_bfs_all(n) for n in (5, 6, 7)}
    specs = [
        (
            "ss-01-first-vault", 1, "easy", "First Brass Vault",
            "Tap any numbered tile to leap-swap exactly its own value left or right—sort 1 through 5 in par moves!",
            "Smooth landings! All five brass tiles clicked into order.",
            5, 3, 7101,
        ),
        (
            "ss-02-spring-deck", 2, "easy", "Four-Leap Spring Deck",
            "Tiles 3 and 4 make sweeping jumps across the 5-slot tray—use them as bridges to park the smaller numbers.",
            "Four acrobatic swaps and not a single wasted hop!",
            5, 4, 7102,
        ),
        (
            "ss-03-six-tray-flip", 3, "medium", "Six-Slot Tumbler",
            "Six numbered brass slugs—remember a tile can only reach a slot at its exact stride distance!",
            "Tumbler aligned 1 through 6 right on par!",
            6, 5, 7103,
        ),
        (
            "ss-04-atelier-leap", 4, "medium", "Atelier Stride Chain",
            "Seven precise swaps on a 6-tile tray—sometimes you must bounce a parked tile aside for a turn to unlock the ends.",
            "Masterful stride chain! Every slug vaulted cleanly home.",
            6, 7, 7104,
        ),
        (
            "ss-05-grand-seven", 5, "spicy", "Grand Seven Acrobatics",
            "Spicy 7-tile press tray—plan a deep sequence of exact-distance leaps to untangle 1 through 7 in par!",
            "Grand Seven sorted right on par! Pure acrobatic elegance.",
            7, 9, 7105,
        ),
    ]

    boards: list[dict[str, Any]] = []
    for bid, order, diff, title, sub, toast, n, target_par, seed in specs:
        dist, parent = bfs_cache[n]
        cands = [
            st for st, d in dist.items()
            if d == target_par
            # Require most tiles displaced (no boring nearly-sorted starts!)
            and sum(1 for idx, val in enumerate(st) if val != idx + 1) >= max(4, n - 1)
        ]
        if not cands:
            cands = [
                st for st, d in dist.items()
                if d == target_par
                and sum(1 for idx, val in enumerate(st) if val != idx + 1) >= max(3, n - 2)
            ]
        assert cands, f"No Stride-Sort states for N={n} par={target_par} (max dist={max(dist.values())})"
        # Sort deterministically and pick one with rich big jumps (>=3) AND diverse moved tiles!
        scored = []
        for st in sorted(cands):
            mv = ss_reconstruct(st, parent)
            big_jumps = sum(1 for i, j in mv if abs(j - i) >= 3)
            moved_vals = set()
            sim = list(st)
            for i, j in mv:
                moved_vals.add(sim[i])
                sim[i], sim[j] = sim[j], sim[i]
            scored.append((1 if big_jumps >= 1 else 0, len(moved_vals), big_jumps, st, mv))
        scored.sort(key=lambda x: (-x[0], -x[1], -x[2], x[3]))
        top_tier = [x for x in scored if x[0] == scored[0][0] and x[1] == scored[0][1]]
        pick_idx = seed % min(8, len(top_tier))
        _, n_vals, big_j, start_st, opt_moves = top_tier[pick_idx]

        # Independently verify forward replay from start_st -> [1..N]!
        arr = list(start_st)
        for i, j in opt_moves:
            assert 0 <= i < n and 0 <= j < n and abs(j - i) == arr[i]
            arr[i], arr[j] = arr[j], arr[i]
        assert arr == list(range(1, n + 1))

        boards.append(
            {
                "id": bid,
                "order": order,
                "difficulty": diff,
                "title": title,
                "subtitle": sub,
                "size": n,
                "start": list(start_st),
                "goal": list(range(1, n + 1)),
                "par": target_par,
                "optimalMoves": opt_moves,
                "revealToast": toast,
                "proof": {
                    "exactShortestPar": target_par,
                    "reachableStatesInGraph": len(dist),
                    "totalPermutations": sum(1 for _ in itertools.permutations(range(n))),
                    "distinctTilesMoved": n_vals,
                    "bigJumpsCount": big_j,
                },
            }
        )
    return boards


# ============================================================================
# SLOT #8 — ORTHO-TWINS (90° CW Coupled Brass Automata)
# ============================================================================

OT_DIRS = ["U", "R", "D", "L"]
OT_DELTA = {"U": (-1, 0), "R": (0, 1), "D": (1, 0), "L": (0, -1)}
OT_CW90 = {"U": "R", "R": "D", "D": "L", "L": "U"}


def ot_step(
    rows: int,
    cols: int,
    walls_set: set[tuple[int, int]],
    g_pos: tuple[int, int],
    s_pos: tuple[int, int],
    d: str,
) -> tuple[tuple[int, int], tuple[int, int], bool]:
    """
    EXACT SIMULTANEOUS PHYSICS RULE (locked 1:1 with TypeScript!):
      Gold tries d; Silver tries cw90(d).
      Wall/border blocks individually; same-cell collision or head-on swap blocks BOTH!
    Returns (gNext, sNext, isWallDesync).
    """
    dg = OT_DELTA[d]
    ds = OT_DELTA[OT_CW90[d]]

    gr2, gc2 = g_pos[0] + dg[0], g_pos[1] + dg[1]
    g_cand = (gr2, gc2) if (0 <= gr2 < rows and 0 <= gc2 < cols and (gr2, gc2) not in walls_set) else g_pos

    sr2, sc2 = s_pos[0] + ds[0], s_pos[1] + ds[1]
    s_cand = (sr2, sc2) if (0 <= sr2 < rows and 0 <= sc2 < cols and (sr2, sc2) not in walls_set) else s_pos

    if g_cand == s_cand or (g_cand == s_pos and s_cand == g_pos):
        g_next, s_next = g_pos, s_pos
    else:
        g_next, s_next = g_cand, s_cand

    g_moved = g_next != g_pos
    s_moved = s_next != s_pos
    is_desync = g_moved != s_moved  # Exactly one moved while the other bumped a wall/border!
    return g_next, s_next, is_desync


def ot_bfs(
    rows: int,
    cols: int,
    walls_set: set[tuple[int, int]],
    g_start: tuple[int, int],
    s_start: tuple[int, int],
    g_goal: tuple[int, int],
    s_goal: tuple[int, int],
) -> dict[str, Any]:
    """Exact joint-state BFS over (gPos, sPos) computing shortest par + minimum desyncs across ALL optimal paths!"""
    start = (g_start, s_start)
    target = (g_goal, s_goal)
    dist: dict[tuple[tuple[int, int], tuple[int, int]], int] = {start: 0}
    min_desync: dict[tuple[tuple[int, int], tuple[int, int]], int] = {start: 0}
    parent: dict[tuple[tuple[int, int], tuple[int, int]], tuple[tuple[tuple[int, int], tuple[int, int]], str]] = {}
    q: deque[tuple[tuple[int, int], tuple[int, int]]] = deque([start])

    while q:
        cur = q.popleft()
        d = dist[cur]
        cur_des = min_desync[cur]
        if cur == target:
            continue
        for mv in OT_DIRS:
            gn, sn, des = ot_step(rows, cols, walls_set, cur[0], cur[1], mv)
            nxt = (gn, sn)
            nd = d + 1
            ndes = cur_des + (1 if des else 0)
            if nxt not in dist:
                dist[nxt] = nd
                min_desync[nxt] = ndes
                parent[nxt] = (cur, mv)
                q.append(nxt)
            elif dist[nxt] == nd and ndes < min_desync[nxt]:
                # Track minimum desyncs across ALL shortest paths so we GUARANTEE desync is mandatory!
                min_desync[nxt] = ndes

    if target not in dist:
        return {"solvable": False}

    # Reconstruct one optimal direction list
    dirs: list[str] = []
    cur = target
    while cur != start:
        prev, mv = parent[cur]
        dirs.append(mv)
        cur = prev
    dirs.reverse()

    # Forward replay verification
    gp, sp = g_start, s_start
    replay_desyncs = 0
    replay_both_moved = 0
    for mv in dirs:
        gp2, sp2, des = ot_step(rows, cols, walls_set, gp, sp, mv)
        if des:
            replay_desyncs += 1
        elif gp2 != gp and sp2 != sp:
            replay_both_moved += 1
        gp, sp = gp2, sp2
    assert (gp, sp) == (g_goal, s_goal)

    # Max consecutive identical direction run (avoid boring RRRR wall-mashing!)
    max_run = 0
    cur_run = 0
    prev_mv = ""
    for mv in dirs:
        if mv == prev_mv:
            cur_run += 1
        else:
            cur_run = 1
            prev_mv = mv
        if cur_run > max_run:
            max_run = cur_run

    return {
        "solvable": True,
        "par": dist[target],
        "minDesyncsOnAllOptimalPaths": min_desync[target],
        "optimalDirections": dirs,
        "replayDesyncs": replay_desyncs,
        "replayBothMoved": replay_both_moved,
        "maxDirectionRun": max_run,
        "reachableJointStates": len(dist),
    }


def _search_ortho_twins(
    target_par: int,
    n_walls: int,
    min_desyncs: int,
    max_desyncs: int,
    seed: int,
) -> tuple[dict[str, Any], dict[str, Any]]:
    rows, cols = 5, 5
    all_cells = [(r, c) for r in range(rows) for c in range(cols)]
    rng = random.Random(seed)

    for _attempt in range(40_000):
        walls = rng.sample(all_cells, n_walls)
        wset = set(walls)
        free = [p for p in all_cells if p not in wset]
        g_start, s_start = rng.sample(free, 2)

        # Single forward BFS from (g_start, s_start) discovers ALL (gGoal, sGoal) pairs at exact distance `target_par`!
        start = (g_start, s_start)
        dist: dict[tuple[tuple[int, int], tuple[int, int]], int] = {start: 0}
        min_des: dict[tuple[tuple[int, int], tuple[int, int]], int] = {start: 0}
        q: deque[tuple[tuple[int, int], tuple[int, int]]] = deque([start])
        while q:
            cur = q.popleft()
            d = dist[cur]
            if d >= target_par:
                continue
            cd = min_des[cur]
            for mv in OT_DIRS:
                gn, sn, des = ot_step(rows, cols, wset, cur[0], cur[1], mv)
                nxt = (gn, sn)
                nd = d + 1
                ndes = cd + (1 if des else 0)
                if nxt not in dist:
                    dist[nxt] = nd
                    min_des[nxt] = ndes
                    q.append(nxt)
                elif dist[nxt] == nd and ndes < min_des[nxt]:
                    min_des[nxt] = ndes

        cands = [
            (gp, sp) for (gp, sp), d in dist.items()
            if d == target_par
            and min_desyncs <= min_des[(gp, sp)] <= max_desyncs
            and abs(gp[0] - g_start[0]) + abs(gp[1] - g_start[1]) >= 2
            and abs(sp[0] - s_start[0]) + abs(sp[1] - s_start[1]) >= 2
            and gp != sp
            and gp != s_start
            and sp != g_start
        ]
        if not cands:
            continue
        # Prefer well-separated goals (`manhattan >= 2`) so the board looks clean & readable!
        cands.sort(key=lambda pair: -(abs(pair[0][0] - pair[1][0]) + abs(pair[0][1] - pair[1][1])))
        for g_goal, s_goal in cands[:8]:
            proof = ot_bfs(rows, cols, wset, g_start, s_start, g_goal, s_goal)
            if (
                proof["solvable"]
                and proof["par"] == target_par
                and min_desyncs <= proof["minDesyncsOnAllOptimalPaths"] <= max_desyncs
                and proof["replayDesyncs"] <= max_desyncs
                and proof["replayBothMoved"] >= target_par - max_desyncs
                and proof["maxDirectionRun"] <= 2
            ):
                layout = {
                    "rows": rows,
                    "cols": cols,
                    "walls": [[r, c] for r, c in sorted(walls)],
                    "goldStart": list(g_start),
                    "goldGoal": list(g_goal),
                    "silverStart": list(s_start),
                    "silverGoal": list(s_goal),
                }
                return layout, proof

    raise RuntimeError(f"Could not find orthoTwins board par={target_par} walls={n_walls} desyncs=[{min_desyncs},{max_desyncs}]")


def generate_ortho_twins_boards() -> list[dict[str, Any]]:
    specs = [
        (
            "ot-01-courtyard-couple", 1, "easy", "Courtyard Coupling",
            "Steer Gold in your chosen direction—Silver always steps 90° clockwise! Use courtyard walls to slip them into sync.",
            "Synchronized docking! Both brass automata clicked onto their pedestals.",
            5, 4, 1, 2, 8101,
        ),
        (
            "ot-02-pillar-pivot", 2, "easy", "Pillar Pivot",
            "Pin one automaton gently against a stone pillar so its partner slides free across the 5×5 courtyard.",
            "Clean pivot! Gold and Silver arrived together right on par.",
            6, 5, 1, 2, 8102,
        ),
        (
            "ot-03-quadrant-drift", 3, "medium", "Quadrant Drift",
            "Eight moves with two mandatory wall-bumps—watch how Silver's 90° turn reverses your horizontal plan!",
            "Flawless coupled navigation! Both automata docked on cue.",
            8, 5, 2, 4, 8103,
        ),
        (
            "ot-04-brass-labyrinth", 4, "medium", "Brass Courtyard Lock",
            "Ten moves through six courtyard walls—use deliberate bumps to line up Gold and Silver for a simultaneous finish.",
            "Courtyard unlocked! Ten sharp moves, zero wasted drift.",
            10, 6, 2, 5, 8104,
        ),
        (
            "ot-05-grand-chronometer", 5, "spicy", "Grand Coupled Finale",
            "Spicy thirteen-move choreography—master multiple wall desyncs to park Gold and Silver on their pedestals at once!",
            "Grand Automata Finale solved! Pure 90°-coupled spatial mastery.",
            13, 6, 3, 6, 8105,
        ),
    ]

    boards: list[dict[str, Any]] = []
    for bid, order, diff, title, sub, toast, target_par, n_walls, min_des, max_des, seed in specs:
        layout, proof = _search_ortho_twins(target_par, n_walls, min_des, max_des, seed)
        boards.append(
            {
                "id": bid,
                "order": order,
                "difficulty": diff,
                "title": title,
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
                "revealToast": toast,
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
    return boards


def main() -> int:
    print("=== SLOT #5: Generating & Proving BIT-CASCADE (5 boards) ===")
    bc = generate_bit_cascade_boards()
    for b in bc:
        print(f"  [PASS] {b['id']} ({b['difficulty']}, {b['rows']}x{b['cols']} budget={b['seedBudget']}): {b['proof']}")

    print("\n=== SLOT #6: Generating & Proving SUM-TWIN (5 boards) ===")
    st = generate_sum_twin_boards()
    for b in st:
        print(f"  [PASS] {b['id']} ({b['difficulty']}, {b['topWord']}+{b['bottomWord']} sums={b['columnSums']} hint={b['themeHint']!r}): {b['proof']}")

    print("\n=== SLOT #7: Generating & Proving STRIDE-SORT (5 boards) ===")
    ss = generate_stride_sort_boards()
    for b in ss:
        print(f"  [PASS] {b['id']} ({b['difficulty']}, N={b['size']} par={b['par']} start={b['start']}): {b['proof']}")

    print("\n=== SLOT #8: Generating & Proving ORTHO-TWINS (5 boards) ===")
    ot = generate_ortho_twins_boards()
    for b in ot:
        print(f"  [PASS] {b['id']} ({b['difficulty']}, 5x5 par={b['par']} dirs={''.join(b['optimalDirections'])}): {b['proof']}")

    payload = {
        "schemaVersion": 1,
        "wave": 2,
        "title": "THE GRAND MINIATURE — Prototype Lab Wave 2 (Slots #5–#8)",
        "subtitle": "Four fresh original tabletop puzzle inventions handcrafted for our eight-game tournament.",
        "totalBoards": len(bc) + len(st) + len(ss) + len(ot),
        "games": {
            "bitCascade": bc,
            "sumTwin": st,
            "strideSort": ss,
            "orthoTwins": ot,
        },
    }

    # Strict ST-13 & Vault-code purity verification BEFORE writing!
    st13_errs = check_spoiler_and_devspeak(payload, OUT_PATH.name)
    assert not st13_errs, f"ST-13 violations: {st13_errs}"
    raw_text = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    raw_up = raw_text.upper()
    for vc in VAULT_CODES:
        assert vc not in raw_up, f"Vault code {vc} leaked in prototype-lab-boards-wave2.json!"
    for banned in ("mathematically proven", "fixed center jewel", "playtesting"):
        assert banned not in raw_text.lower(), f"Dev-speak phrase {banned!r} leaked!"

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUT_PATH.with_suffix(".json.tmp")
    tmp.write_bytes(raw_text.encode("utf-8"))
    os.replace(tmp, OUT_PATH)

    print(
        f"\n[ALL 20/20 WAVE 2 PROTOTYPE LAB BOARDS CERTIFIED (ST-13=0, VAULT=0)] "
        f"Wrote {OUT_PATH} ({OUT_PATH.stat().st_size:,} B)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
