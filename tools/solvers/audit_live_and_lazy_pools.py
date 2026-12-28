#!/usr/bin/env python3
"""
Read-only structural integrity auditor for ALL live shipped & lazy puzzle pools:
  1. Every TS wrapper in `src/puzzles/content/*.ts` (exact raw JSON fields vs TS mapper expectations!)
  2. Every live shipped JSON in `public/puzzles/{vol1..vol5,arcade,arcade2}/*.json`
Hunts for Board #2 / Board #3 breakage: missing keys, field-name drift, empty arrays, dimension
mismatches, invalid waypoints/start-goal, broken solutions, or malformed clues/words.
"""

from __future__ import annotations

import json
import pathlib
import re
import sys
from typing import Any

REPO = pathlib.Path(__file__).resolve().parents[2]


def audit() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    def check_crossword_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        grid = b.get("solutionGrid") if is_public else b.get("grid")
        rows, cols = b.get("rows"), b.get("cols")
        if not isinstance(grid, list) or len(grid) != rows:
            errors.append(f"[CW_GRID] {ctx}: rows={rows}, grid={type(grid)} keys={list(b.keys())}")
            return
        for r_i, row in enumerate(grid):
            if not isinstance(row, str) or len(row) != cols:
                errors.append(f"[CW_ROW] {ctx} r={r_i}: expected len {cols}, got {row!r}")
        clues = b.get("clues")
        if is_public:
            if not isinstance(clues, list) or not clues:
                errors.append(f"[CW_CLUES] {ctx}: empty/invalid flat clues")
                return
            all_clues = clues
        else:
            if not isinstance(clues, dict) or not clues.get("across") or not clues.get("down"):
                errors.append(f"[CW_CLUES] {ctx}: missing clues.across/down")
                return
            all_clues = [dict(c, direction="across") for c in clues["across"]] + [
                dict(c, direction="down") for c in clues["down"]
            ]
        for cl in all_clues:
            ans = str(cl.get("answer", "")).upper()
            r, c = cl.get("row"), cl.get("col")
            d = cl.get("direction")
            if not ans or not cl.get("clue"):
                errors.append(f"[CW_CLUE_EMPTY] {ctx}: {cl}")
                continue
            dr, dc = (0, 1) if d == "across" else (1, 0)
            for k, ch in enumerate(ans):
                rr, cc = r + dr * k, c + dc * k
                if not (0 <= rr < rows and 0 <= cc < cols) or grid[rr][cc].upper() != ch:
                    errors.append(f"[CW_MISMATCH] {ctx} {d} {cl.get('number')} {ans}: cell ({rr},{cc})")
                    break

    def check_wordsearch_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        grid = b.get("grid")
        if not isinstance(grid, list) or not grid:
            errors.append(f"[WS_GRID] {ctx}: empty grid")
            return
        rows, cols = len(grid), len(grid[0])
        if is_public:
            words = b.get("words", [])
            if not words:
                errors.append(f"[WS_WORDS] {ctx}: empty words")
                return
            for w in words:
                word = w["word"].upper()
                sr, sc, er, ec = w["startRow"], w["startCol"], w["endRow"], w["endCol"]
                dr = 0 if er == sr else (1 if er > sr else -1)
                dc = 0 if ec == sc else (1 if ec > sc else -1)
                if max(abs(er - sr), abs(ec - sc)) + 1 != len(word):
                    errors.append(f"[WS_LEN] {ctx} {word}: span mismatch")
                    continue
                if not (0 <= sr < rows and 0 <= er < rows and 0 <= sc < cols and 0 <= ec < cols):
                    errors.append(f"[WS_OOB] {ctx} {word}")
                    continue
                got = "".join(grid[sr + dr * i][sc + dc * i].upper() for i in range(len(word)))
                if got != word:
                    errors.append(f"[WS_SPELLING] {ctx} {word}: grid spells {got!r}")
        else:
            placements = b.get("placements")
            if not isinstance(placements, list) or not placements:
                errors.append(f"[WS_PLACEMENTS] {ctx}: missing/empty placements! keys={list(b.keys())}")
                return
            for pl in placements:
                word = pl["word"].upper()
                sr, sc = pl["start"]
                er, ec = pl["end"]
                dr = 0 if er == sr else (1 if er > sr else -1)
                dc = 0 if ec == sc else (1 if ec > sc else -1)
                if max(abs(er - sr), abs(ec - sc)) + 1 != len(word):
                    errors.append(f"[WS_LEN] {ctx} {word}: span mismatch")
                    continue
                if not (0 <= sr < rows and 0 <= er < rows and 0 <= sc < cols and 0 <= ec < cols):
                    errors.append(f"[WS_OOB] {ctx} {word}")
                    continue
                got = "".join(grid[sr + dr * i][sc + dc * i].upper() for i in range(len(word)))
                if got != word:
                    errors.append(f"[WS_SPELLING] {ctx} {word}: grid spells {got!r}")

    def check_nonogram_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        mat = b.get("solution") if is_public else b.get("matrix")
        rows, cols = b.get("rows"), b.get("cols")
        if not isinstance(mat, list) or len(mat) != rows or any(len(r) != cols for r in mat):
            errors.append(f"[NONO_MAT] {ctx}: bad matrix/solution! keys={list(b.keys())}")
            return

        def runs(seq: list[int]) -> list[int]:
            out: list[int] = []
            cur = 0
            for v in seq:
                if v:
                    cur += 1
                elif cur:
                    out.append(cur)
                    cur = 0
            if cur:
                out.append(cur)
            return out or [0]

        rc, cc = b.get("rowClues"), b.get("colClues")
        if not isinstance(rc, list) or len(rc) != rows or not isinstance(cc, list) or len(cc) != cols:
            errors.append(f"[NONO_CLUES] {ctx}: clue dimension mismatch")
            return
        for r in range(rows):
            exp = runs(mat[r])
            got = rc[r] if rc[r] else [0]
            if exp != got and not (exp == [0] and got == []):
                errors.append(f"[NONO_ROW_CLUE] {ctx} r={r}: exp={exp} got={got}")
        for c in range(cols):
            exp = runs([mat[r][c] for r in range(rows)])
            got = cc[c] if cc[c] else [0]
            if exp != got and not (exp == [0] and got == []):
                errors.append(f"[NONO_COL_CLUE] {ctx} c={c}: exp={exp} got={got}")

    def check_maze_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        rows, cols = b.get("rows"), b.get("cols")
        walls = b.get("walls")
        if not isinstance(walls, list) or len(walls) != rows or any(len(r) != cols for r in walls):
            errors.append(f"[MAZE_WALLS] {ctx}: missing/bad walls! keys={list(b.keys())}")
        if is_public:
            wps = b.get("waypoints", [])
            if len(wps) < 2:
                errors.append(f"[MAZE_WPS] {ctx}: <2 waypoints")
        else:
            st, gl = b.get("start"), b.get("goal")
            if not isinstance(st, dict) or "row" not in st or "col" not in st:
                errors.append(
                    f"[MAZE_START_CRASH] {ctx}: mapPackMazes reads raw.start.row/col — got start={st!r} (waypoints={b.get('waypoints')!r})"
                )
            if not isinstance(gl, dict) or "row" not in gl or "col" not in gl:
                errors.append(
                    f"[MAZE_GOAL_CRASH] {ctx}: mapPackMazes reads raw.goal.row/col — got goal={gl!r}"
                )
        sp = b.get("solutionPath")
        if not isinstance(sp, list) or len(sp) < 2:
            errors.append(f"[MAZE_PATH] {ctx}: missing/short solutionPath")

    def check_zip_raw(b: dict[str, Any], ctx: str, is_public: bool = False, mapper_fn: str = "mapPackZips") -> None:
        rows, cols = b.get("rows"), b.get("cols")
        wps = b.get("waypoints")
        if not isinstance(wps, list) or len(wps) < 2:
            errors.append(f"[ZIP_WPS] {ctx}: missing/empty waypoints! keys={list(b.keys())}")
        else:
            for wp in wps:
                if not isinstance(wp, dict) or "number" not in wp:
                    errors.append(f"[ZIP_WP_ITEM] {ctx}: bad wp {wp!r}")
                    continue
                if mapper_fn == "mapMegaZip":
                    r, c = wp.get("r"), wp.get("c")
                else:
                    r = wp.get("row", wp.get("r"))
                    c = wp.get("col", wp.get("c"))
                if r is None or c is None or not (0 <= r < rows and 0 <= c < cols):
                    errors.append(f"[ZIP_WP_COORD] {ctx}: bad wp coord {wp!r} in {rows}x{cols}")
        sp = b.get("solutionPath")
        if not isinstance(sp, list) or len(sp) != rows * cols:
            errors.append(f"[ZIP_PATH] {ctx}: expected {rows * cols} cells, got {len(sp) if isinstance(sp, list) else type(sp)}")
        else:
            pts = [tuple(p) for p in sp]
            if len(set(pts)) != rows * cols:
                errors.append(f"[ZIP_PATH_DUP] {ctx}: duplicate cells in solutionPath")
            for i in range(len(pts) - 1):
                if abs(pts[i][0] - pts[i + 1][0]) + abs(pts[i][1] - pts[i + 1][1]) != 1:
                    errors.append(f"[ZIP_PATH_JUMP] {ctx}: non-adjacent step {pts[i]} -> {pts[i + 1]}")
                    break
            # Verify waypoints lie in strictly increasing index order along solutionPath!
            if isinstance(wps, list) and wps:
                pos = {pt: i for i, pt in enumerate(pts)}
                sorted_wps = sorted(wps, key=lambda x: x["number"])
                prev_idx = -1
                for wp in sorted_wps:
                    r = wp.get("row", wp.get("r"))
                    c = wp.get("col", wp.get("c"))
                    pi = pos.get((r, c), -1)
                    if pi <= prev_idx:
                        errors.append(f"[ZIP_WP_ORDER] {ctx}: wp {wp} out of solutionPath order (idx {pi} <= {prev_idx})")
                        break
                    prev_idx = pi

    def check_sudoku_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        givens = b.get("givens") if is_public else b.get("puzzle")
        sol = b.get("solution")
        if not isinstance(sol, list) or not isinstance(givens, list):
            errors.append(f"[SUD_MISSING] {ctx}: missing givens/puzzle or solution! keys={list(b.keys())}")
            return
        n = len(sol)
        if n not in (6, 9) or len(givens) != n or any(len(r) != n for r in sol) or any(len(r) != n for r in givens):
            errors.append(f"[SUD_DIM] {ctx}: bad dims n={n}")
            return
        box_r, box_c = b.get("boxRows"), b.get("boxCols")
        if not box_r or not box_c or box_r * box_c != n:
            errors.append(f"[SUD_BOX] {ctx}: boxRows={box_r} boxCols={box_c} != {n}")
        for r in range(n):
            if sorted(sol[r]) != list(range(1, n + 1)):
                errors.append(f"[SUD_ROW] {ctx}: invalid row {r}")
                break
            for c in range(n):
                if givens[r][c] != 0 and givens[r][c] != sol[r][c]:
                    errors.append(f"[SUD_GIVEN] {ctx}: given mismatch at ({r},{c})")
                    break
        for c in range(n):
            if sorted(sol[r][c] for r in range(n)) != list(range(1, n + 1)):
                errors.append(f"[SUD_COL] {ctx}: invalid col {c}")
                break

    def check_queens_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        n = b.get("size")
        regs = b.get("regions")
        sol = b.get("solutionCols") if is_public else b.get("solutionColsByRow")
        pal = b.get("regionHexes") if is_public else b.get("regionPalette")
        if not isinstance(regs, list) or len(regs) != n or any(len(r) != n for r in regs):
            errors.append(f"[Q_REGS] {ctx}: bad regions! keys={list(b.keys())}")
            return
        if not isinstance(sol, list) or len(sol) != n:
            errors.append(f"[Q_SOL] {ctx}: bad solutionCols! keys={list(b.keys())}")
            return
        if not isinstance(pal, list) or len(pal) < n:
            errors.append(f"[Q_PAL] {ctx}: bad palette len={len(pal) if isinstance(pal, list) else type(pal)} for n={n}")
        if sorted(sol) != list(range(n)):
            errors.append(f"[Q_COLS] {ctx}: cols not permutation: {sol}")
        seen_reg = set()
        for r, c in enumerate(sol):
            seen_reg.add(regs[r][c])
            if r > 0 and abs(sol[r] - sol[r - 1]) <= 1:
                errors.append(f"[Q_TOUCH] {ctx}: queens touch rows {r - 1},{r}")
        if len(seen_reg) != n:
            errors.append(f"[Q_REG_COUNT] {ctx}: queens cover {len(seen_reg)}/{n} regions")

    def check_connections_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        if is_public:
            groups = b.get("groups", [])
            init_order = b.get("initialOrder", [])
            if len(groups) != 4 or len(init_order) != 16:
                errors.append(f"[CONN_PUB] {ctx}: groups={len(groups)} init={len(init_order)}")
                return
            gwords = [w.upper() for g in groups for w in g["words"]]
            if sorted(gwords) != sorted(w.upper() for w in init_order):
                errors.append(f"[CONN_PUB_SET] {ctx}: initialOrder != group words")
        else:
            cats = b.get("categories")
            shuf = b.get("shuffledTiles")
            if not isinstance(cats, list) or len(cats) != 4:
                errors.append(f"[CONN_CATS] {ctx}: bad categories! keys={list(b.keys())}")
                return
            if not isinstance(shuf, list) or len(shuf) != 16:
                errors.append(f"[CONN_SHUF] {ctx}: missing/bad shuffledTiles! keys={list(b.keys())}")
                return
            gwords: list[str] = []
            for c in cats:
                ws = c.get("tiles") or c.get("words") or []
                if len(ws) != 4:
                    errors.append(f"[CONN_WORDS] {ctx}: category has {len(ws)} words: {c.get('title')}")
                gwords.extend(w.upper() for w in ws)
                if not c.get("colorHex") or not c.get("textHex"):
                    errors.append(f"[CONN_COLOR] {ctx}: missing colorHex/textHex on {c.get('title')} keys={list(c.keys())}")
            if sorted(gwords) != sorted(w.upper() for w in shuf):
                errors.append(f"[CONN_SET] {ctx}: shuffledTiles != category words!")

    def check_murdle_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        if is_public:
            susp, items, locs = b.get("suspects", []), b.get("items", []), b.get("locations", [])
            culp = b.get("culpritSuspectId")
            if not susp or len(susp) != len(items) or len(susp) != len(locs):
                errors.append(f"[MURD_DIM] {ctx}: S={len(susp)} I={len(items)} L={len(locs)}")
            if culp not in [s["id"] for s in susp]:
                errors.append(f"[MURD_CULP] {ctx}: culprit {culp} not in suspects")
            if not b.get("clues"):
                errors.append(f"[MURD_CLUES] {ctx}: empty clues")
        else:
            susp, items, locs = b.get("suspects", []), b.get("items", []), b.get("locations", [])
            sol = b.get("solution", {})
            asgn = sol.get("assignments", {}) if isinstance(sol, dict) else {}
            if not susp or len(susp) != len(items) or len(susp) != len(locs):
                errors.append(f"[MURD_DIM] {ctx}: S={len(susp)} I={len(items)} L={len(locs)}")
            if not isinstance(asgn, dict) or len(asgn) != len(susp):
                errors.append(f"[MURD_ASGN] {ctx}: bad assignments!")
            if not isinstance(b.get("shortTitle"), str):
                errors.append(f"[MURD_SHORT_CRASH] {ctx}: raw.shortTitle.match() WILL CRASH — missing shortTitle! keys={list(b.keys())}")
            if not b.get("clues"):
                errors.append(f"[MURD_CLUES] {ctx}: empty clues")

    def check_rebus_raw(b: dict[str, Any], ctx: str, is_public: bool = False, mapper_fn: str = "mapPackRebusGalleries") -> None:
        if is_public:
            items = b.get("items", [])
            if not items:
                errors.append(f"[REBUS_PUB] {ctx}: empty items")
            for it in items:
                if not it.get("primaryText") or not it.get("acceptedAnswers"):
                    errors.append(f"[REBUS_PUB_ITEM] {ctx}: {it.get('id')} empty primaryText/acceptedAnswers")
        else:
            spec = b.get("displaySpec", {})
            if not b.get("acceptedAnswers"):
                errors.append(f"[REBUS_ANS] {ctx}: empty acceptedAnswers")
            if mapper_fn == "mapPackRebusGalleries":
                kind = (spec.get("layout") or b.get("layout") or "stack").lower()
                if kind == "split":
                    if not spec.get("left") or not spec.get("right"):
                        errors.append(f"[REBUS_SPEC_EMPTY] {ctx}: split missing left/right! spec={spec}")
                elif kind == "stack":
                    if not spec.get("top") or not spec.get("bottom"):
                        errors.append(f"[REBUS_SPEC_EMPTY] {ctx}: stack missing top/bottom! spec={spec}")
                elif kind == "inside":
                    outer = (
                        f"{spec.get('leftOuter', '')} {spec.get('rightOuter', '')}".strip()
                        if (spec.get("leftOuter") or spec.get("rightOuter"))
                        else spec.get("outer", "")
                    )
                    if not outer or not spec.get("inner"):
                        errors.append(f"[REBUS_SPEC_EMPTY] {ctx}: inside missing outer/inner! spec={spec}")
                elif kind in ("upside-down", "repeat"):
                    if not spec.get("text"):
                        errors.append(f"[REBUS_SPEC_EMPTY] {ctx}: {kind} missing text! spec={spec}")
                else:
                    if not (spec.get("text") or spec.get("top")):
                        errors.append(f"[REBUS_SPEC_EMPTY] {ctx}: fallback {kind} empty primaryText! spec={spec}")

    def check_codeword_raw(b: dict[str, Any], ctx: str, is_public: bool = False) -> None:
        grid = b.get("solutionGrid") if is_public else b.get("grid")
        rows, cols = b.get("rows"), b.get("cols")
        l2c, starters = b.get("letterToCode"), b.get("starterLetters")
        if not isinstance(grid, list) or len(grid) != rows or any(len(r) != cols for r in grid):
            errors.append(f"[CW_CODE_GRID] {ctx}: bad grid! keys={list(b.keys())}")
            return
        if not isinstance(l2c, dict) or not l2c:
            errors.append(f"[CW_CODE_MAP] {ctx}: missing letterToCode")
            return
        if not isinstance(starters, list) or not starters:
            errors.append(f"[CW_CODE_START] {ctx}: missing starterLetters")
        for row in grid:
            for ch in row:
                if ch.isalpha() and ch.upper() not in l2c:
                    errors.append(f"[CW_CODE_CHAR] {ctx}: grid letter {ch} missing from letterToCode")
                    break

    def check_wordladder_raw(b: dict[str, Any], ctx: str) -> None:
        sw, ew = b.get("startWord", "").upper(), b.get("endWord", "").upper()
        rungs = b.get("rungs", [])
        if not sw or not ew or len(sw) != len(ew) or not rungs:
            errors.append(f"[WL_BASIC] {ctx}: sw={sw} ew={ew} rungs={len(rungs)}")
            return
        seq = [sw] + [r["word"].upper() for i, r in enumerate(rungs) if not (i == 0 and r["word"].upper() == sw)]
        if seq[-1] != ew:
            errors.append(f"[WL_END] {ctx}: last rung {seq[-1]} != endWord {ew}")
        for i in range(len(seq) - 1):
            a, c = seq[i], seq[i + 1]
            if len(a) != len(c) or sum(x != y for x, y in zip(a, c)) != 1:
                errors.append(f"[WL_STEP] {ctx}: invalid step {a} -> {c}")

    def check_letterwheel_raw(b: dict[str, Any], ctx: str) -> None:
        ctr = b.get("center", "").upper()
        outer = b.get("outer", [])
        pangs = b.get("featuredPangrams", [])
        if len(ctr) != 1 or len(outer) != 6 or not pangs:
            errors.append(f"[LW_BASIC] {ctx}: center={ctr!r} outer={outer!r} pangs={pangs!r}")
        letters = set([ctr] + [x.upper() for x in outer])
        if len(letters) != 7:
            errors.append(f"[LW_DUP] {ctx}: duplicate hive letters")
        for p in pangs:
            if set(p.upper()) != letters:
                errors.append(f"[LW_PANG] {ctx}: pangram {p} != hive {letters}")

    def check_cryptogram_raw(b: dict[str, Any], ctx: str) -> None:
        pt, ct = b.get("plaintext", "").upper(), b.get("ciphertext", "").upper()
        if not pt or not ct or len(pt) != len(ct):
            errors.append(f"[CRYPTO_LEN] {ctx}: pt/ct missing or len mismatch")
            return
        m: dict[str, str] = {}
        rev: dict[str, str] = {}
        for p, c in zip(pt, ct):
            if p.isalpha():
                if not c.isalpha():
                    errors.append(f"[CRYPTO_ALPHA] {ctx}: {p}->{c}")
                    return
                if p == c:
                    errors.append(f"[CRYPTO_FIXED] {ctx}: fixed point {p}->{c}")
                    return
                if p in m and m[p] != c:
                    errors.append(f"[CRYPTO_MAP] {ctx}")
                    return
                if c in rev and rev[c] != p:
                    errors.append(f"[CRYPTO_REV] {ctx}")
                    return
                m[p] = c
                rev[c] = p

    def check_bridges_raw(b: dict[str, Any], ctx: str) -> None:
        islands = b.get("islands", [])
        sol = b.get("solutionBridges", [])
        if not islands or not sol:
            errors.append(f"[BR_EMPTY] {ctx}: islands={len(islands)} sol={len(sol)}")
            return
        by_id = {i["id"]: i for i in islands}
        deg = {i["id"]: 0 for i in islands}
        for sb in sol:
            a = sb["from"] if "from" in sb else sb.get("a")
            c = sb["to"] if "to" in sb else sb.get("b")
            cnt = sb["count"] if "count" in sb else sb.get("bridges")
            if a not in by_id or c not in by_id or cnt not in (1, 2):
                errors.append(f"[BR_EDGE] {ctx}: bad bridge {sb}")
                return
            deg[a] += cnt
            deg[c] += cnt
        for iid, isl in by_id.items():
            req = isl.get("target") if "target" in isl else isl.get("required")
            if req is None:
                errors.append(f"[BR_ISLAND_KEY] {ctx}: missing target/required keys={list(isl.keys())}")
                return
            if deg[iid] != req:
                errors.append(f"[BR_DEG] {ctx}: island {iid} req={req} got={deg[iid]}")

    def check_calcudoku_raw(b: dict[str, Any], ctx: str) -> None:
        n = b.get("size")
        cages, sol = b.get("cages", []), b.get("solution", [])
        if not sol or len(sol) != n or any(len(r) != n for r in sol) or not cages:
            errors.append(f"[CALC_DIM] {ctx}: n={n} sol={len(sol)} cages={len(cages)}")
            return
        covered: set[tuple[int, int]] = set()
        for cg in cages:
            vals = [sol[r][c] for r, c in cg["cells"]]
            for r, c in cg["cells"]:
                covered.add((r, c))
            op, tgt = cg["op"], cg["target"]
            if op in ("", "none", "single", "="):
                ok = len(vals) == 1 and vals[0] == tgt
            elif op == "+":
                ok = sum(vals) == tgt
            elif op in ("x", "*", "×"):
                p = 1
                for v in vals:
                    p *= v
                ok = p == tgt
            elif op in ("-", "−"):
                ok = len(vals) == 2 and abs(vals[0] - vals[1]) == tgt
            elif op in ("/", "÷"):
                hi, lo = max(vals), min(vals)
                ok = len(vals) == 2 and lo > 0 and hi % lo == 0 and hi // lo == tgt
            else:
                ok = True
            if not ok:
                errors.append(f"[CALC_CAGE] {ctx}: cage {cg} failed with vals {vals}")
        if len(covered) != n * n:
            errors.append(f"[CALC_COV] {ctx}: cages cover {len(covered)}/{n * n}")

    def check_lantern_raw(b: dict[str, Any], ctx: str) -> None:
        rows, cols = b.get("rows"), b.get("cols")
        grid, lants = b.get("grid", []), b.get("solutionLanterns", [])
        if len(grid) != rows or any(len(r) != cols for r in grid) or not lants:
            errors.append(f"[LANT_DIM] {ctx}: bad grid or empty solutionLanterns")
            return
        lset = {(r, c) for r, c in lants}
        for r, c in lants:
            if not (0 <= r < rows and 0 <= c < cols) or grid[r][c] != ".":
                errors.append(f"[LANT_CELL] {ctx}: lantern on non-empty ({r},{c})={grid[r][c] if 0<=r<rows and 0<=c<cols else 'OOB'}")
        # Check numbered walls & full illumination
        lit = set(lset)
        for r, c in lants:
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                rr, cc = r + dr, c + dc
                while 0 <= rr < rows and 0 <= cc < cols and grid[rr][cc] == ".":
                    if (rr, cc) in lset:
                        errors.append(f"[LANT_SEE] {ctx}: lanterns ({r},{c}) and ({rr},{cc}) see each other")
                    lit.add((rr, cc))
                    rr += dr
                    cc += dc
        for r in range(rows):
            for c in range(cols):
                ch = grid[r][c]
                if ch == "." and (r, c) not in lit:
                    errors.append(f"[LANT_DARK] {ctx}: cell ({r},{c}) not lit")
                elif ch in "01234":
                    adj = sum((r + dr, c + dc) in lset for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)))
                    if adj != int(ch):
                        errors.append(f"[LANT_WALL] {ctx}: wall ({r},{c})={ch} has {adj} lanterns")

    def check_crosswordle_raw(b: dict[str, Any], ctx: str) -> None:
        rows, cols = b.get("rows"), b.get("cols")
        sg, sol = b.get("startGrid", []), b.get("solutionGrid", [])
        if len(sg) != rows or len(sol) != rows or any(len(r) != cols for r in sg) or any(len(r) != cols for r in sol):
            errors.append(f"[CWDL_DIM] {ctx}: bad dims")
            return
        if sorted("".join(sg)) != sorted("".join(sol)):
            errors.append(f"[CWDL_ANAG] {ctx}: startGrid letters != solutionGrid letters!")
        words = b.get("words", {})
        if not words.get("across") or not words.get("down"):
            errors.append(f"[CWDL_WORDS] {ctx}: missing across/down")

    def check_jumble_raw(b: dict[str, Any], ctx: str) -> None:
        words = b.get("words", [])
        bank = b.get("circledLetterBank", "").upper()
        ans = re.sub(r"[^A-Z]", "", b.get("punchlineAnswer", "").upper())
        if not words or not bank or not ans:
            errors.append(f"[JUMB_EMPTY] {ctx}")
            return
        circled: list[str] = []
        for w in words:
            ww, sc = w["word"].upper(), w["scrambled"].upper()
            if sorted(ww) != sorted(sc):
                errors.append(f"[JUMB_SCRAM] {ctx}: {ww} vs {sc}")
            for idx in w["circledIndices"]:
                if not (0 <= idx < len(ww)):
                    errors.append(f"[JUMB_IDX] {ctx}: idx {idx}")
                else:
                    circled.append(ww[idx])
        if sorted(circled) != sorted(bank) or sorted(bank) != sorted(ans):
            errors.append(f"[JUMB_BANK] {ctx}: circled={''.join(circled)} bank={bank} ans={ans}")

    def check_arcade2_board(b: dict[str, Any], kind: str, ctx: str) -> None:
        if kind in ("brassFiligreeBoards", "brass-filigree"):
            r, c = b.get("rows"), b.get("cols")
            cg = b.get("clueGrid") or b.get("clues")
            if not isinstance(cg, list) or len(cg) != r:
                errors.append(f"[FIL_CLUES] {ctx}: bad clueGrid/clues keys={list(b.keys())}")
            has_hv = isinstance(b.get("solutionH"), list) and isinstance(b.get("solutionV"), list)
            if not has_hv and not b.get("solutionEdges") and not b.get("solutionLoop"):
                errors.append(f"[FIL_SOL] {ctx}: missing solutionH/solutionV keys={list(b.keys())}")
            elif has_hv:
                if len(b["solutionH"]) != r + 1 or any(len(row) != c for row in b["solutionH"]):
                    errors.append(f"[FIL_H_DIM] {ctx}")
                if len(b["solutionV"]) != r or any(len(row) != c + 1 for row in b["solutionV"]):
                    errors.append(f"[FIL_V_DIM] {ctx}")
        elif kind in ("goldenThreadBoards", "golden-thread"):
            r, c = b.get("rows"), b.get("cols")
            grid = b.get("grid")
            if not isinstance(grid, list) or len(grid) != r or any(len(row) != c for row in grid):
                errors.append(f"[GT_GRID] {ctx}: bad grid")
            if not b.get("themeWords") or not b.get("spangram"):
                errors.append(f"[GT_WORDS] {ctx}: missing themeWords/spangram keys={list(b.keys())}")
            else:
                # Verify every cell in themeWords + spangram spells the word and covers r*c
                used: set[tuple[int, int]] = set()
                items = list(b["themeWords"]) + [b["spangram"]]
                for item in items:
                    w = item["word"].upper()
                    cells = item.get("cells") or item.get("path") or []
                    if len(cells) != len(w):
                        errors.append(f"[GT_LEN] {ctx}: {w} len != cells {len(cells)}")
                        continue
                    spelled = "".join(grid[rr][cc].upper() for rr, cc in cells)
                    if spelled != w:
                        errors.append(f"[GT_SPELL] {ctx}: {w} spells {spelled}")
                    for rr, cc in cells:
                        used.add((rr, cc))
                if len(used) != r * c:
                    errors.append(f"[GT_COV] {ctx}: covers {len(used)}/{r * c} cells")
        elif kind in ("brassKakuroBoards", "brass-kakuro"):
            r, c = b.get("rows"), b.get("cols")
            cells = b.get("cells")
            if not isinstance(cells, list) or len(cells) != r or any(len(row) != c for row in cells):
                errors.append(f"[KAK_CELLS] {ctx}: bad cells dim")
            else:
                # Verify every white cell has a 1..9 digit and across/down sums match!
                val_grid = [[0] * c for _ in range(r)]
                for rr in range(r):
                    for cc in range(c):
                        cell = cells[rr][cc]
                        if cell.get("type") == "fill" or "solution" in cell or "digit" in cell:
                            d = cell.get("solution", cell.get("digit"))
                            if not isinstance(d, int) or not (1 <= d <= 9):
                                errors.append(f"[KAK_DIGIT] {ctx} ({rr},{cc}): bad digit {cell}")
                            else:
                                val_grid[rr][cc] = d
                for rr in range(r):
                    for cc in range(c):
                        cell = cells[rr][cc]
                        if "across" in cell and cell["across"]:
                            run = []
                            k = cc + 1
                            while k < c and val_grid[rr][k] > 0:
                                run.append(val_grid[rr][k])
                                k += 1
                            if sum(run) != cell["across"] or len(set(run)) != len(run) or not run:
                                errors.append(f"[KAK_ACROSS] {ctx} ({rr},{cc}): clue={cell['across']} run={run}")
                        if "down" in cell and cell["down"]:
                            run = []
                            k = rr + 1
                            while k < r and val_grid[k][cc] > 0:
                                run.append(val_grid[k][cc])
                                k += 1
                            if sum(run) != cell["down"] or len(set(run)) != len(run) or not run:
                                errors.append(f"[KAK_DOWN] {ctx} ({rr},{cc}): clue={cell['down']} run={run}")
        elif kind in ("lanternTentsBoards", "lantern-tents"):
            r, c = b.get("rows"), b.get("cols")
            trees, tents = b.get("trees", []), b.get("solutionTents", [])
            rc = b.get("rowClues") if "rowClues" in b else b.get("rowCounts", [])
            cc = b.get("colClues") if "colClues" in b else b.get("colCounts", [])
            if len(rc) != r or len(cc) != c or not trees or len(trees) != len(tents):
                errors.append(f"[TENT_DIM] {ctx}: trees={len(trees)} tents={len(tents)} rc={len(rc)} cc={len(cc)}")
            else:
                tset = {(tr, tc) for tr, tc in tents}
                if len(tset) != len(tents):
                    errors.append(f"[TENT_DUP] {ctx}")
                for tr, tc in tents:
                    for dr in (-1, 0, 1):
                        for dc in (-1, 0, 1):
                            if (dr or dc) and (tr + dr, tc + dc) in tset:
                                errors.append(f"[TENT_TOUCH] {ctx}: ({tr},{tc}) touches ({tr+dr},{tc+dc})")
                                break
                got_rc = [sum(1 for tr, _ in tents if tr == rr) for rr in range(r)]
                got_cc = [sum(1 for _, tc in tents if tc == cl) for cl in range(c)]
                if got_rc != rc or got_cc != cc:
                    errors.append(f"[TENT_CLUE_MISMATCH] {ctx}: rc={got_rc} vs {rc}, cc={got_cc} vs {cc}")
        elif kind in ("clockworkSkyscrapersBoards", "clockwork-skyscrapers"):
            n = b.get("size")
            sol = b.get("solution", [])
            if len(sol) != n or any(len(row) != n for row in sol):
                errors.append(f"[SKY_DIM] {ctx}")
                return
            for i in range(n):
                if sorted(sol[i]) != list(range(1, n + 1)):
                    errors.append(f"[SKY_ROW] {ctx} r={i}")
                if sorted(sol[r][i] for r in range(n)) != list(range(1, n + 1)):
                    errors.append(f"[SKY_COL] {ctx} c={i}")
        elif kind in ("starlightBattleBoards", "starlight-battle"):
            n = b.get("size")
            regs, stars = b.get("regions", []), b.get("solutionStars", [])
            if len(regs) != n or any(len(row) != n for row in regs) or not stars:
                errors.append(f"[STAR_DIM] {ctx}: n={n} regs={len(regs)} stars={len(stars)}")
        elif kind in ("clockworkTectonicBoards", "clockwork-tectonic"):
            r, c = b.get("rows"), b.get("cols")
            regs, sol, giv = b.get("regions", []), b.get("solution", []), b.get("givens", [])
            if len(regs) != r or len(sol) != r or len(giv) != r:
                errors.append(f"[TECT_DIM] {ctx}")
        elif kind in ("brassHitoriBoards", "brass-hitori"):
            n = b.get("size") or b.get("rows")
            grid = b.get("numbers") or b.get("grid") or []
            shaded = b.get("solutionShaded", [])
            if not grid or len(grid) != n or any(len(row) != n for row in grid) or not shaded:
                errors.append(f"[HIT_MISSING] {ctx}: keys={list(b.keys())}")
        elif kind in ("brassNurikabeBoards", "brass-nurikabe"):
            r, c = b.get("rows"), b.get("cols")
            clues = b.get("clues") or b.get("clueGrid")
            water = b.get("solutionWater")
            if not clues or not water:
                errors.append(f"[NURI_MISSING] {ctx}: keys={list(b.keys())}")

    # -------------------------------------------------------------------------
    # A. Audit EVERY TS lazy / bank file in src/puzzles/content/
    # -------------------------------------------------------------------------
    content_dir = REPO / "src/puzzles/content"
    ts_files = sorted(content_dir.glob("*.ts"))
    mappings: list[tuple[str, pathlib.Path, str, str, str]] = []
    for tf in ts_files:
        if tf.name in ("packMappers.ts", "lazyReplayLoader.ts", "boardCountCatalog.ts"):
            continue
        txt = tf.read_text(encoding="utf-8")
        imports: dict[str, pathlib.Path] = {}
        for m in re.finditer(r"import\s+(\w+)\s+from\s+['\"]([^'\"]+\.json)['\"]", txt):
            imports[m.group(1)] = (tf.parent / m.group(2)).resolve()
        for var, jp in imports.items():
            for m in re.finditer(rf"(\w+)\s*(?:<[^>]+>)?\s*\(\s*{var}\.(\w+)([^;\n]*)\)", txt):
                mappings.append((tf.name, jp, m.group(2), m.group(1), m.group(3).strip()))
            for m in re.finditer(rf"{var}\.(\w+)", txt):
                prop = m.group(1)
                if not any(x[0] == tf.name and x[2] == prop for x in mappings):
                    mappings.append((tf.name, jp, prop, "INLINE", ""))

    # Infer checker for INLINE bindings in wave5a/b/c, pack11Lazy, megaReplayBank, megaReplayBankPart2
    prop_to_fn = {
        "bonusMiniCrosswords": "mapPackCrosswords",
        "miniCrosswordBoards": "mapPackCrosswords",
        "classicCrosswordReplayBoards": "mapPackCrosswords",
        "classicCrosswordBoards": "mapPackCrosswords",
        "wordSearchReplayBoards": "mapPackWordSearches",
        "wordSearchBoards": "mapPackWordSearches",
        "nonogramReplayBoards": "mapPackNonograms",
        "nonogramBoards": "mapPackNonograms",
        "mazeReplayBoards": "mapPackMazes",
        "zipReplayBoards": "mapPackZips",
        "codewordReplayBoards": "mapPackCodewords",
        "codewordBoards": "mapPackCodewords",
        "letterWheelReplayBoards": "mapPackLetterWheelHives",
        "letterWheelBoards": "mapPackLetterWheelHives",
        "wordLadderReplayBoards": "mapPackWordLadders",
        "wordLadderBoards": "mapPackWordLadders",
        "cryptogramReplayQuotes": "mapPackCryptogramEntries",
        "cryptogramReplayBoards": "mapPackCryptogramEntries",
        "cryptogramBoards": "mapPackCryptogramEntries",
        "bonusCrossWordleBoards": "mapPackCrossWordles",
        "crossWordleReplayBoards": "mapPackCrossWordles",
        "crossWordleBoards": "mapPackCrossWordles",
        "bonusClockworkJumbleBoards": "mapPackClockworkJumbles",
        "clockworkJumbleReplayBoards": "mapPackClockworkJumbles",
        "clockworkJumbleBoards": "mapPackClockworkJumbles",
        "connectionsReplayBoards": "mapPackConnections",
        "murdleReplayCases": "mapPackMurdles",
        "murdleCases": "mapPackMurdles",
        "rebusReplayPuzzles": "mapMegaRebusItem",
        "rebusReplayItems": "mapPackRebusGalleries",
        "rebusReplayBoards": "mapPackRebusGalleries",
        "hangmanReplayRounds": "mapPackHangmanEntries",
        "hangmanReplayEntries": "mapPackHangmanEntries",
        "hangmanReplayBoards": "mapPackHangmanEntries",
        "wordleReplayTargets": "mapPackWordleEntries",
        "wordleReplayBoards": "mapPackWordleEntries",
        "clockworkBridgesReplayBoards": "mapPackClockworkBridges",
        "clockworkBridgesBoards": "mapPackClockworkBridges",
        "gildedCalcudokuReplayBoards": "mapPackGildedCalcudoku",
        "gildedCalcudokuBoards": "mapPackGildedCalcudoku",
        "lanternGalleryReplayBoards": "mapPackLanternGallery",
        "lanternGalleryBoards": "mapPackLanternGallery",
        "sudoku6x6ReplayBoards": "mapPackSudokuBoards",
        "sudoku9x9ReplayBoards": "mapPackSudokuBoards",
        "sudokuReplayBoards": "mapPackSudokuBoards",
        "sudokuBoards": "mapPackSudokuBoards",
        "queens6x6ReplayBoards": "mapPackQueensBoards",
        "queens7x7ReplayBoards": "mapPackQueensBoards",
        "queensReplayBoards": "mapPackQueensBoards",
        "queensBoards": "mapPackQueensBoards",
    }

    json_cache: dict[pathlib.Path, Any] = {}
    lazy_boards = 0
    for ts_name, jp, prop, fn, rest in mappings:
        if fn == "extractPackWordSearchAdultClues":
            continue
        if not jp.exists():
            errors.append(f"[MISSING_JSON] {ts_name} imports missing {jp}")
            continue
        if jp not in json_cache:
            json_cache[jp] = json.loads(jp.read_text(encoding="utf-8"))
        data = json_cache[jp]
        if prop not in data:
            errors.append(f"[MISSING_PROP] {ts_name} accesses {jp.name}.{prop} — keys={list(data.keys())}")
            continue
        arr = data[prop]
        if not isinstance(arr, list):
            errors.append(f"[NOT_LIST] {ts_name} {jp.name}.{prop}: {type(arr)}")
            continue
        if "mode === 'maze'" in rest:
            arr = [x for x in arr if x.get("mode") == "maze"]
        elif "mode === 'zip'" in rest:
            arr = [x for x in arr if x.get("mode") == "zip"]
        if not arr:
            errors.append(f"[EMPTY_ARRAY] {ts_name} {fn}({jp.name}.{prop} {rest})")
            continue
        eff_fn = prop_to_fn.get(prop, fn) if fn == "INLINE" else fn
        if ts_name == "megaReplayBankPart2.ts" and prop == "zipReplayBoards":
            eff_fn = "mapMegaZip"
        for idx, b in enumerate(arr):
            lazy_boards += 1
            bid = b.get("id", f"idx{idx}") if isinstance(b, dict) else f"idx{idx}"
            ctx = f"{ts_name}->{eff_fn}({jp.name}.{prop}[{idx}]={bid})"
            if eff_fn == "mapPackCrosswords":
                check_crossword_raw(b, ctx)
            elif eff_fn == "mapPackWordSearches":
                check_wordsearch_raw(b, ctx)
            elif eff_fn == "mapPackNonograms":
                check_nonogram_raw(b, ctx)
            elif eff_fn == "mapPackMazes":
                check_maze_raw(b, ctx)
            elif eff_fn in ("mapPackZips", "mapMegaZip"):
                check_zip_raw(b, ctx, mapper_fn=eff_fn)
            elif eff_fn == "mapPackSudokuBoards":
                check_sudoku_raw(b, ctx)
            elif eff_fn == "mapPackQueensBoards":
                check_queens_raw(b, ctx)
            elif eff_fn == "mapPackConnections":
                check_connections_raw(b, ctx)
            elif eff_fn == "mapPackMurdles":
                check_murdle_raw(b, ctx)
            elif eff_fn == "mapPackRebusGalleries":
                check_rebus_raw(b, ctx, mapper_fn=eff_fn)
            elif eff_fn == "mapMegaRebusItem":
                if not b.get("acceptedAnswers") or not b.get("displaySpec", {}).get("primitive"):
                    errors.append(f"[MEGA_REBUS] {ctx}: missing primitive/acceptedAnswers")
            elif eff_fn == "mapPackCodewords":
                check_codeword_raw(b, ctx)
            elif eff_fn == "mapPackWordLadders":
                check_wordladder_raw(b, ctx)
            elif eff_fn == "mapPackLetterWheelHives":
                check_letterwheel_raw(b, ctx)
            elif eff_fn == "mapPackCryptogramEntries":
                check_cryptogram_raw(b, ctx)
            elif eff_fn == "mapPackClockworkBridges":
                check_bridges_raw(b, ctx)
            elif eff_fn == "mapPackGildedCalcudoku":
                check_calcudoku_raw(b, ctx)
            elif eff_fn == "mapPackLanternGallery":
                check_lantern_raw(b, ctx)
            elif eff_fn == "mapPackCrossWordles":
                check_crosswordle_raw(b, ctx)
            elif eff_fn == "mapPackClockworkJumbles":
                check_jumble_raw(b, ctx)
            elif eff_fn == "mapPackHangmanEntries":
                if not b.get("phrase") or not b.get("hint"):
                    errors.append(f"[HM_EMPTY] {ctx}")
            elif eff_fn == "mapPackWordleEntries":
                w = b.get("word", "")
                if len(w.strip()) != 5 or not w.strip().isalpha():
                    errors.append(f"[WORDLE_BAD] {ctx}: {w!r}")
            elif eff_fn == "stripPackExtraKeys":
                check_arcade2_board(b, prop, ctx)
            else:
                warnings.append(f"[UNHANDLED_BINDING] {ctx}")

    # -------------------------------------------------------------------------
    # B. Audit ALL public/puzzles/{vol1..vol5,arcade,arcade2}/*.json
    # -------------------------------------------------------------------------
    pub_boards = 0
    for sub in ("vol1", "vol2", "vol3", "vol4", "vol5", "arcade", "arcade2"):
        d = REPO / "public/puzzles" / sub
        for jf in sorted(d.glob("*.json")):
            if jf.name == "manifest.json":
                continue
            doc = json.loads(jf.read_text(encoding="utf-8"))
            kind = doc.get("kind")
            ctx_base = f"public/puzzles/{sub}/{jf.name}"
            boards = doc.get("boards") or doc.get("puzzles")
            if isinstance(boards, list) and boards:
                for bi, b in enumerate(boards):
                    pub_boards += 1
                    ctx = f"{ctx_base}[{bi}]={b.get('id')}"
                    if kind == "clockwork-bridges":
                        check_bridges_raw(b, ctx)
                    elif kind == "gilded-calcudoku":
                        check_calcudoku_raw(b, ctx)
                    elif kind == "lantern-gallery":
                        check_lantern_raw(b, ctx)
                    elif kind == "cross-wordle":
                        check_crosswordle_raw(b, ctx)
                    elif kind == "clockwork-jumble":
                        check_jumble_raw(b, ctx)
                    elif kind in (
                        "brass-filigree",
                        "golden-thread",
                        "brass-kakuro",
                        "lantern-tents",
                        "clockwork-skyscrapers",
                        "starlight-battle",
                        "clockwork-tectonic",
                        "brass-hitori",
                        "brass-nurikabe",
                    ):
                        check_arcade2_board(b, kind, ctx)
            else:
                pub_boards += 1
                if kind in ("mini-crossword", "classic-crossword"):
                    check_crossword_raw(doc, ctx_base, is_public=True)
                elif kind == "word-search":
                    check_wordsearch_raw(doc, ctx_base, is_public=True)
                elif kind == "nonogram":
                    check_nonogram_raw(doc, ctx_base, is_public=True)
                elif kind == "maze-zip":
                    if doc.get("mode") == "zip":
                        check_zip_raw(doc, ctx_base, is_public=True)
                    else:
                        check_maze_raw(doc, ctx_base, is_public=True)
                elif kind == "sudoku":
                    check_sudoku_raw(doc, ctx_base, is_public=True)
                elif kind == "queens":
                    check_queens_raw(doc, ctx_base, is_public=True)
                elif kind == "connections":
                    check_connections_raw(doc, ctx_base, is_public=True)
                elif kind == "murdle":
                    check_murdle_raw(doc, ctx_base, is_public=True)
                elif kind == "rebus":
                    check_rebus_raw(doc, ctx_base, is_public=True)
                elif kind == "codeword":
                    check_codeword_raw(doc, ctx_base, is_public=True)
                elif kind == "word-ladder":
                    check_wordladder_raw(doc, ctx_base)
                elif kind == "letter-wheel":
                    if "hives" in doc:
                        for hi, h in enumerate(doc["hives"]):
                            check_letterwheel_raw(h, f"{ctx_base}[{hi}]")
                    else:
                        check_letterwheel_raw(doc, ctx_base)
                elif kind == "cryptogram":
                    for ei, e in enumerate(doc.get("entries", [])):
                        check_cryptogram_raw(e, f"{ctx_base}[{ei}]")
                elif kind == "clockwork-bridges":
                    check_bridges_raw(doc, ctx_base)
                elif kind == "lantern-gallery":
                    check_lantern_raw(doc, ctx_base)
                elif kind == "cross-wordle":
                    check_crosswordle_raw(doc, ctx_base)
                elif kind == "clockwork-jumble":
                    check_jumble_raw(doc, ctx_base)
                elif kind == "wordle":
                    if not doc.get("entries") or not doc.get("allowedGuesses"):
                        errors.append(f"[WORDLE_PUB] {ctx_base}")
                elif kind == "hangman":
                    if not doc.get("entries"):
                        errors.append(f"[HM_PUB] {ctx_base}")

    print(f"Audited {lazy_boards} lazy/bank boards across {len(mappings)} bindings + {pub_boards} public/puzzles boards.")
    print(f"WARNINGS: {len(warnings)}")
    for w in warnings[:20]:
        print("  WARN:", w)
    print(f"TOTAL ERRORS: {len(errors)}")
    for e in errors[:100]:
        print("  ERR:", e)
    if len(errors) > 100:
        print(f"  ... and {len(errors) - 100} more!")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(audit())
