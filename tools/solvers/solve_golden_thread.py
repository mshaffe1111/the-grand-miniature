#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4, Game #28: The Golden Thread / Strands)
Deterministic Partition, 8-Way Path & Edge-to-Edge Spangram Verifier + Board Packer.

Verifies:
  1. Exact 6x8 = 48-tile grid geometry (default 8 rows x 6 cols portrait, or 6x8 = 48 configurable)
     with strictly uppercase A-Z cells.
  2. Every word (Spangram + every theme word) has length >= 4, follows a valid simple 8-way
     (King-move) adjacent path, and spells its declared word cleanly from `grid[r][c]`.
  3. Exact disjoint 48-tile partition: ZERO overlapping cells, ZERO uncovered/orphan cells,
     ZERO duplicate words.
  4. Spangram edge-to-edge spanning proof: touches opposite board borders (Top <-> Bottom OR
     Left <-> Right).
  5. Optional non-crossing planar path audit (catches awkward diagonal X-crossings inside a word
     or between words so touch dragging feels effortless on 360px phones!).
  6. Built-in deterministic 8x6 partition packer + `--self-test` positive & 5-way poison proofs.
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any


DIRS_8 = (
    (-1, -1), (-1, 0), (-1, 1),
    (0, -1),           (0, 1),
    (1, -1),  (1, 0),  (1, 1),
)


def _diagonal_cross_key(p1: tuple[int, int], p2: tuple[int, int]) -> tuple[int, int] | None:
    """If step p1->p2 is diagonal, return the top-left (r,c) of its 2x2 unit square."""
    r1, c1 = p1
    r2, c2 = p2
    if abs(r1 - r2) == 1 and abs(c1 - c2) == 1:
        return (min(r1, r2), min(c1, c2))
    return None


def verify_golden_thread_board(
    board: dict[str, Any],
    *,
    require_48_tiles: bool = True,
    forbid_diagonal_crossings: bool = False,
) -> tuple[bool, list[str], dict[str, Any]]:
    """Deterministically prove a Golden Thread (Strands) board."""
    errors: list[str] = []
    bid = board.get("id", "?")

    rows = int(board.get("rows", 0))
    cols = int(board.get("cols", 0))
    grid: list[str] = board.get("grid", [])

    if require_48_tiles and rows * cols != 48:
        errors.append(f"{bid}: grid area is {rows}x{cols}={rows * cols} (MUST be 6x8 = 48 tiles)")
    if require_48_tiles and {rows, cols} != {6, 8}:
        errors.append(f"{bid}: grid shape {rows}x{cols} must be 8x6 or 6x8")
    if len(grid) != rows or any(len(r) != cols for r in grid):
        return False, errors + [f"{bid}: grid rows/cols do not match declared {rows}x{cols}"], {}

    for r in range(rows):
        for c in range(cols):
            ch = grid[r][c]
            if not ("A" <= ch <= "Z"):
                errors.append(f"{bid}: invalid letter {ch!r} at ({r},{c}) (must be uppercase A-Z)")

    spangram = board.get("spangram")
    theme_words = board.get("themeWords", [])
    if not isinstance(spangram, dict):
        return False, errors + [f"{bid}: missing spangram object"], {}
    if not isinstance(theme_words, list) or len(theme_words) < 3:
        errors.append(f"{bid}: expected at least 3 themeWords, got {len(theme_words) if isinstance(theme_words, list) else 0}")

    all_entries: list[tuple[str, dict[str, Any]]] = [("spangram", spangram)] + [
        (f"theme[{i}]", tw) for i, tw in enumerate(theme_words)
    ]

    covered: dict[tuple[int, int], str] = {}
    seen_words: set[str] = set()
    used_diagonals: dict[tuple[int, int], tuple[tuple[int, int], tuple[int, int], str]] = {}
    diagonal_crossings = 0
    span_axis = "none"

    for tag, entry in all_entries:
        word = str(entry.get("word", "")).upper()
        raw_path = entry.get("path", [])
        if len(word) < 4 or not word.isalpha():
            errors.append(f"{bid} {tag}: word {word!r} must be >= 4 alphabetic chars")
        if word in seen_words:
            errors.append(f"{bid} {tag}: duplicate word {word!r}")
        seen_words.add(word)

        if not isinstance(raw_path, list) or len(raw_path) != len(word):
            errors.append(f"{bid} {tag} ({word}): path length {len(raw_path)} != len({word})")
            continue

        local_seen: set[tuple[int, int]] = set()
        spelled_chars: list[str] = []
        path_pts: list[tuple[int, int]] = []

        for idx, pt in enumerate(raw_path):
            if not isinstance(pt, (list, tuple)) or len(pt) != 2:
                errors.append(f"{bid} {tag} ({word}): malformed path point {pt!r}")
                continue
            r, c = int(pt[0]), int(pt[1])
            if not (0 <= r < rows and 0 <= c < cols):
                errors.append(f"{bid} {tag} ({word}): out-of-bounds cell ({r},{c})")
                continue
            rc = (r, c)
            if rc in local_seen:
                errors.append(f"{bid} {tag} ({word}): self-reused cell {rc}")
            local_seen.add(rc)
            path_pts.append(rc)
            spelled_chars.append(grid[r][c])

            if rc in covered:
                errors.append(f"{bid} {tag} ({word}): cell {rc} overlaps with {covered[rc]}")
            else:
                covered[rc] = f"{tag}:{word}"

            if idx > 0 and len(path_pts) >= 2:
                pr, pc = path_pts[-2]
                if max(abs(r - pr), abs(c - pc)) != 1:
                    errors.append(
                        f"{bid} {tag} ({word}): non-adjacent step ({pr},{pc})->({r},{c}) (must be 8-way neighbor)"
                    )
                diag_sq = _diagonal_cross_key((pr, pc), (r, c))
                if diag_sq is not None:
                    if diag_sq in used_diagonals:
                        prev_a, prev_b, prev_owner = used_diagonals[diag_sq]
                        diagonal_crossings += 1
                        if forbid_diagonal_crossings:
                            errors.append(
                                f"{bid} {tag} ({word}): diagonal crossing in 2x2 cell {diag_sq} with {prev_owner} ({prev_a}->{prev_b})"
                            )
                    else:
                        used_diagonals[diag_sq] = ((pr, pc), (r, c), f"{tag}:{word}")

        spelled = "".join(spelled_chars)
        if spelled != word:
            errors.append(f"{bid} {tag}: grid path spells {spelled!r} != declared {word!r}")

        # Spangram opposite-edge spanning proof!
        if tag == "spangram" and path_pts:
            touches_top = any(r == 0 for r, _ in path_pts)
            touches_bot = any(r == rows - 1 for r, _ in path_pts)
            touches_left = any(c == 0 for _, c in path_pts)
            touches_right = any(c == cols - 1 for _, c in path_pts)
            spans_v = touches_top and touches_bot
            spans_h = touches_left and touches_right
            if spans_v and spans_h:
                span_axis = "both"
            elif spans_v:
                span_axis = "vertical"
            elif spans_h:
                span_axis = "horizontal"
            else:
                errors.append(
                    f"{bid}: Spangram {word!r} does NOT span opposite edges "
                    f"(top={touches_top}, bot={touches_bot}, left={touches_left}, right={touches_right})"
                )

    # Disjoint total-coverage check (48 / 48 tiles!)
    total_cells = rows * cols
    if len(covered) != total_cells:
        orphans = [
            (r, c)
            for r in range(rows)
            for c in range(cols)
            if (r, c) not in covered
        ]
        errors.append(
            f"{bid}: incomplete partition — covered {len(covered)}/{total_cells} tiles "
            f"({len(orphans)} orphan tiles, e.g. {orphans[:6]})"
        )

    stats = {
        "rows": rows,
        "cols": cols,
        "totalTiles": total_cells,
        "coveredTiles": len(covered),
        "spangram": str(spangram.get("word", "")).upper(),
        "spanAxis": span_axis,
        "themeWordCount": len(theme_words),
        "diagonalSteps": len(used_diagonals),
        "diagonalCrossings": diagonal_crossings,
    }
    return len(errors) == 0, errors, stats


def verify_golden_thread_pack(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    """Verify a multi-board or single-board GoldenThreadData pack JSON."""
    boards = data.get("boards") or [data]
    all_errors: list[str] = []
    axes: list[str] = []
    for b in boards:
        ok, errs, st = verify_golden_thread_board(b)
        if not ok:
            all_errors.extend(errs)
        else:
            axes.append(str(st.get("spanAxis", "?")))
    return len(all_errors) == 0, all_errors, {"boards": len(boards), "spanAxes": axes}


def generate_golden_thread_board(
    spangram: str,
    theme_words: list[str],
    *,
    rows: int = 8,
    cols: int = 6,
    seed: int = 2801,
    board_id: str = "gt-gen",
    theme_title: str = "Watchmaker's Workbench",
    theme_clue: str = "Tick-tock essentials around the brass bench",
) -> dict[str, Any]:
    """
    Deterministically pack a Spangram (edge-to-edge!) + theme words whose total letters == rows*cols (48)
    into a clean non-crossing 8-way disjoint partition of an 8x6 portrait grid!
    """
    sp = spangram.upper()
    tws = [w.upper() for w in theme_words]
    total_len = len(sp) + sum(len(w) for w in tws)
    if total_len != rows * cols:
        raise ValueError(f"Word lengths sum to {total_len}, MUST equal {rows}x{cols}={rows * cols}")

    rng = random.Random(seed)
    all_cells = [(r, c) for r in range(rows) for c in range(cols)]
    nbrs: dict[tuple[int, int], list[tuple[int, int]]] = {
        (r, c): [
            (r + dr, c + dc)
            for dr, dc in DIRS_8
            if 0 <= r + dr < rows and 0 <= c + dc < cols
        ]
        for r, c in all_cells
    }

    def can_partition_remaining_components(
        free_set: set[tuple[int, int]],
        rem_lens: list[int],
    ) -> bool:
        """Exact subset-sum feasibility check: every connected component's size must be a disjoint sum of word lengths!"""
        if not free_set:
            return len(rem_lens) == 0
        # Find 8-way connected components of free_set
        unseen = set(free_set)
        comp_sizes: list[int] = []
        while unseen:
            st = next(iter(unseen))
            unseen.remove(st)
            stack = [st]
            sz = 1
            while stack:
                cur = stack.pop()
                for nb in nbrs[cur]:
                    if nb in unseen:
                        unseen.remove(nb)
                        stack.append(nb)
                        sz += 1
            if sz < min(rem_lens):
                return False
            comp_sizes.append(sz)

        if len(comp_sizes) == 1:
            return True
        if len(comp_sizes) > len(rem_lens):
            return False

        # Verify rem_lens can partition into bins matching comp_sizes
        comp_sizes.sort(reverse=True)
        lens_sorted = sorted(rem_lens, reverse=True)
        bins = list(comp_sizes)

        def pack_bins(idx: int) -> bool:
            if idx == len(lens_sorted):
                return all(b == 0 for b in bins)
            val = lens_sorted[idx]
            tried: set[int] = set()
            for bi in range(len(bins)):
                if bins[bi] >= val and bins[bi] not in tried:
                    tried.add(bins[bi])
                    bins[bi] -= val
                    if pack_bins(idx + 1):
                        return True
                    bins[bi] += val
            return False

        return pack_bins(0)

    # Sort theme words longest-first for fast MRV packing
    ordered_tws = sorted(tws, key=lambda w: (-len(w), w))

    for _attempt in range(80):
        # Step 1: Lay a crisp, non-crossing edge-to-edge Spangram path (vertical or horizontal!)
        vertical_mode = (len(sp) >= rows) and (rng.random() < 0.65 or len(sp) < cols)
        sp_path: list[tuple[int, int]] | None = None
        used_diag_sp: set[tuple[int, int]] = set()

        for _sp_try in range(250):
            if vertical_mode:
                start_rc = (0, rng.randrange(cols))
            else:
                start_rc = (rng.randrange(rows), 0)
            path = [start_rc]
            visited = {start_rc}
            diags: set[tuple[int, int]] = set()

            def build_sp(depth: int) -> bool:
                if depth == len(sp):
                    r_end, c_end = path[-1]
                    return (r_end == rows - 1) if vertical_mode else (c_end == cols - 1)
                cur = path[-1]
                rem_steps = len(sp) - depth
                cands = list(nbrs[cur])
                rng.shuffle(cands)
                # Gently bias toward target edge so we don't waste turns
                if vertical_mode:
                    cands.sort(key=lambda p: abs((rows - 1 - p[0]) - (rem_steps - 1)) + rng.random() * 1.4)
                else:
                    cands.sort(key=lambda p: abs((cols - 1 - p[1]) - (rem_steps - 1)) + rng.random() * 1.4)

                for nb in cands:
                    if nb in visited:
                        continue
                    dist_to_goal = (rows - 1 - nb[0]) if vertical_mode else (cols - 1 - nb[1])
                    if dist_to_goal > rem_steps - 1:
                        continue
                    dk = _diagonal_cross_key(cur, nb)
                    if dk is not None and dk in diags:
                        continue
                    path.append(nb)
                    visited.add(nb)
                    if dk is not None:
                        diags.add(dk)
                    if build_sp(depth + 1):
                        return True
                    path.pop()
                    visited.remove(nb)
                    if dk is not None:
                        diags.remove(dk)
                return False

            if build_sp(1):
                free_after_sp = set(all_cells) - visited
                if can_partition_remaining_components(free_after_sp, [len(w) for w in ordered_tws]):
                    sp_path = path
                    used_diag_sp = diags
                    break

        if sp_path is None:
            continue

        # Step 2: Pack all theme words into remaining free tiles via component-aware MRV backtracking!
        free_cells = set(all_cells) - set(sp_path)
        used_diags = set(used_diag_sp)
        placed_paths: dict[str, list[tuple[int, int]]] = {}
        nodes = [0]

        def pack_words(rem_words: list[str]) -> bool:
            if not rem_words:
                return len(free_cells) == 0
            nodes[0] += 1
            if nodes[0] > 40000:
                return False

            # Pick the most constrained free cell (lowest free degree -> fewest dead ends!)
            anchor = min(
                free_cells,
                key=lambda cell: (sum(1 for nb in nbrs[cell] if nb in free_cells), rng.random()),
            )
            # Try each distinct remaining word length starting at `anchor`
            tried_lens: set[int] = set()
            for wi, w in enumerate(rem_words):
                wlen = len(w)
                if wlen in tried_lens:
                    continue
                tried_lens.add(wlen)
                next_rem = rem_words[:wi] + rem_words[wi + 1 :]
                next_rem_lens = [len(x) for x in next_rem]

                wpath = [anchor]
                free_cells.remove(anchor)

                def trace_word(depth: int) -> bool:
                    if nodes[0] > 40000:
                        return False
                    if depth == wlen:
                        if not can_partition_remaining_components(free_cells, next_rem_lens):
                            return False
                        placed_paths[w] = list(wpath)
                        if pack_words(next_rem):
                            return True
                        placed_paths.pop(w, None)
                        return False
                    cur = wpath[-1]
                    # Warnsdorff ordering: prefer lowest-degree free neighbor so paths hug walls cleanly!
                    cands = [nb for nb in nbrs[cur] if nb in free_cells]
                    cands.sort(key=lambda p: (sum(1 for x in nbrs[p] if x in free_cells), rng.random() * 0.5))
                    for nb in cands:
                        dk = _diagonal_cross_key(cur, nb)
                        if dk is not None and dk in used_diags:
                            continue
                        wpath.append(nb)
                        free_cells.remove(nb)
                        if dk is not None:
                            used_diags.add(dk)
                        if trace_word(depth + 1):
                            return True
                        wpath.pop()
                        free_cells.add(nb)
                        if dk is not None:
                            used_diags.remove(dk)
                    return False

                if trace_word(1):
                    return True
                free_cells.add(anchor)
            return False

        if pack_words(ordered_tws):
            grid_mat = [["" for _ in range(cols)] for _ in range(rows)]
            for idx, (r, c) in enumerate(sp_path):
                grid_mat[r][c] = sp[idx]
            tw_out = []
            for w in tws:
                p = placed_paths[w]
                for idx, (r, c) in enumerate(p):
                    grid_mat[r][c] = w[idx]
                tw_out.append({"word": w, "path": [[r, c] for r, c in p]})
            board_doc = {
                "id": board_id,
                "rows": rows,
                "cols": cols,
                "themeTitle": theme_title,
                "themeClue": theme_clue,
                "grid": ["".join(row) for row in grid_mat],
                "spangram": {"word": sp, "path": [[r, c] for r, c in sp_path]},
                "themeWords": tw_out,
            }
            ok, errs, st = verify_golden_thread_board(board_doc)
            if ok:
                board_doc["verification"] = st
                return board_doc

    raise RuntimeError(f"Could not pack 8x6 Golden Thread partition for spangram={sp!r}")


def run_self_test() -> None:
    """Built-in positive & 5-way poison mutation tests proving Golden Thread verifier rigor."""
    # Exact 48-letter set: TIMEPIECE(9) + PENDULUM(8) + MAINSPRING(10) + GEAR(4) + DIAL(4) + CHIME(5) + JEWEL(5) + COG -> wait:
    # 9 + 8 + 7 + 6 + 6 + 6 + 6 = 48!
    # TIMEPIECE(9) + PENDULUM(8) + ESCAPED(7)? Better watchmaker words:
    # TIMEPIECE(9) + PENDULUM(8) + BALANCE(7) + SPRING(6) + CHIMES(6) + JEWELS(6) + GEARS -> 9+8+7+6+6+6+6 = 48:
    # TIMEPIECE(9), PENDULUM(8), BALANCE(7), SPRING(6), CHIMES(6), JEWELS(6), POCKET(6) = 48!
    clean = generate_golden_thread_board(
        "TIMEPIECE",
        ["PENDULUM", "BALANCE", "SPRING", "CHIMES", "JEWELS", "POCKET"],
        rows=8,
        cols=6,
        seed=2801,
        board_id="gt-selftest-watch",
    )
    ok_c, errs_c, st_c = verify_golden_thread_board(clean)
    assert ok_c, f"Clean Golden Thread failed: {errs_c}"

    # Poison A: Orphan cell (shorten one word by 1 letter -> 47/48 tiles)
    p_orphan = json.loads(json.dumps(clean))
    p_orphan["themeWords"][-1]["word"] = p_orphan["themeWords"][-1]["word"][:-1]
    p_orphan["themeWords"][-1]["path"] = p_orphan["themeWords"][-1]["path"][:-1]
    ok_a, errs_a, _ = verify_golden_thread_board(p_orphan)
    assert not ok_a and any("incomplete partition" in e for e in errs_a), f"Failed to reject orphan tile: {errs_a}"

    # Poison B: Overlapping cell shared by two words
    p_ov = json.loads(json.dumps(clean))
    p_ov["themeWords"][0]["path"][0] = list(p_ov["spangram"]["path"][0])
    ok_b, errs_b, _ = verify_golden_thread_board(p_ov)
    assert not ok_b and any("overlaps" in e for e in errs_b), f"Failed to reject overlap: {errs_b}"

    # Poison C: Non-adjacent jump inside a word path
    p_jump = json.loads(json.dumps(clean))
    p_jump["themeWords"][0]["path"][0], p_jump["themeWords"][0]["path"][-1] = (
        p_jump["themeWords"][0]["path"][-1],
        p_jump["themeWords"][0]["path"][0],
    )
    ok_j, errs_j, _ = verify_golden_thread_board(p_jump)
    assert not ok_j and any("non-adjacent" in e or "spells" in e for e in errs_j), f"Failed to reject jump: {errs_j}"

    # Poison D: Spangram fails to span opposite edges (drop last edge cell from spangram)
    p_span = json.loads(json.dumps(clean))
    p_span["spangram"]["word"] = p_span["spangram"]["word"][:-1]
    p_span["spangram"]["path"] = p_span["spangram"]["path"][:-1]
    ok_s, errs_s, _ = verify_golden_thread_board(p_span)
    assert not ok_s and any("does NOT span opposite edges" in e for e in errs_s), f"Failed to reject short spangram: {errs_s}"

    # Poison E: Grid letter corrupted so path spelling mismatches declared word
    p_spell = json.loads(json.dumps(clean))
    r0, c0 = p_spell["spangram"]["path"][0]
    row_str = p_spell["grid"][r0]
    bad_ch = "Z" if row_str[c0] != "Z" else "Q"
    p_spell["grid"][r0] = row_str[:c0] + bad_ch + row_str[c0 + 1 :]
    ok_sp, errs_sp, _ = verify_golden_thread_board(p_spell)
    assert not ok_sp and any("spells" in e for e in errs_sp), f"Failed to reject spelling mismatch: {errs_sp}"

    print(
        "[PASS] solve_golden_thread.py self-test:\n"
        f"  - Clean 8x6 (48-tile) board: spangram={st_c['spangram']} ({st_c['spanAxis']}), "
        f"themeWords={st_c['themeWordCount']}, covered={st_c['coveredTiles']}/48, zero crossings\n"
        f"  - Poison A (47/48 Orphan Tile) REJECTED\n"
        f"  - Poison B (Overlapping Cell) REJECTED\n"
        f"  - Poison C (Non-Adjacent Jump) REJECTED\n"
        f"  - Poison D (Non-Spanning Spangram) REJECTED\n"
        f"  - Poison E (Grid Letter Mismatch) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Golden Thread (Strands) Partition Verifier")
    parser.add_argument("file", nargs="?", help="Golden Thread pack/board JSON file to verify")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0

    if not args.file:
        parser.error("Provide a Golden Thread JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, stats = verify_golden_thread_pack(data)
    if ok:
        print(f"[PASS] {args.file}: {stats}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
