#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Volume 2 Pure-Math Logic Pack Generator
Uses our deterministic solvers (`solve_sudoku.py`, `solve_queens.py`,
`solve_word_ladder.py`, `solve_maze_zip.py`) to stage mathematically proven,
uniquely solvable, human-no-guess logic puzzle packs under `public/puzzles/vol2/`
(strictly WITHOUT touching `public/puzzles/vol1/manifest.json`!).

Outputs:
  - public/puzzles/vol2/v2-sudoku-6x6.json   (3 verified unique 6x6 boards, humanNoGuess=True)
  - public/puzzles/vol2/v2-sudoku-9x9.json   (3 verified unique 9x9 boards, humanNoGuess=True)
  - public/puzzles/vol2/v2-queens-6x6.json   (3 verified unique contiguous 6x6 Queens boards)
  - public/puzzles/vol2/v2-queens-7x7.json   (3 verified unique contiguous 7x7 Queens boards)
  - public/puzzles/vol2/v2-word-ladders.json (5 verified BFS-optimal 4 & 5-letter ladders)
  - public/puzzles/vol2/v2-maze-zip.json     (2 verified perfect mazes + 2 unique Zip boards)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
THIS_DIR = Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

from solve_maze_zip import count_zip_solutions, generate_perfect_maze, generate_zip_board, verify_perfect_maze
from solve_queens import generate_queens_board, solve_queens_board
from solve_sudoku import count_sudoku_solutions, generate_sudoku, grade_sudoku_human_logic
from solve_word_ladder import build_ladder_graph, load_dictionary, solve_word_ladder, verify_word_ladder_solution


def main() -> int:
    out_dir = REPO_ROOT / "public" / "puzzles" / "vol2"
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Sudoku 6x6 (3 verified symmetric human-deducible boards)
    s6_boards = []
    for idx, seed in enumerate([601, 602, 603], start=1):
        b = generate_sudoku(6, seed=seed, symmetric=True)
        cnt, sol = count_sudoku_solutions(b["givensGrid"], limit=2)
        grade = grade_sudoku_human_logic(b["givensGrid"])
        assert cnt == 1 and sol == b["solutionGrid"] and grade["humanSolvableNoGuess"]
        b["id"] = f"v2-sudoku-6x6-{idx:02d}"
        s6_boards.append(b)
    (out_dir / "v2-sudoku-6x6.json").write_text(
        json.dumps({"id": "v2-sudoku-6x6", "kind": "sudoku", "size": 6, "puzzles": s6_boards}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"[PASS] v2-sudoku-6x6.json: {len(s6_boards)} boards (givens={[b['grading']['givens'] for b in s6_boards]}, tiers={[b['grading']['difficultyTier'] for b in s6_boards]})")

    # 2. Sudoku 9x9 (3 verified symmetric human-deducible boards spanning easy & medium!)
    s9_boards = []
    for idx, seed in enumerate([901, 907, 919], start=1):
        b = generate_sudoku(9, seed=seed, symmetric=True)
        cnt, sol = count_sudoku_solutions(b["givensGrid"], limit=2)
        grade = grade_sudoku_human_logic(b["givensGrid"])
        assert cnt == 1 and sol == b["solutionGrid"] and grade["humanSolvableNoGuess"]
        b["id"] = f"v2-sudoku-9x9-{idx:02d}"
        s9_boards.append(b)
    (out_dir / "v2-sudoku-9x9.json").write_text(
        json.dumps({"id": "v2-sudoku-9x9", "kind": "sudoku", "size": 9, "puzzles": s9_boards}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"[PASS] v2-sudoku-9x9.json: {len(s9_boards)} boards (givens={[b['grading']['givens'] for b in s9_boards]}, tiers={[b['grading']['difficultyTier'] for b in s9_boards]})")

    # 3. Queens 6x6 (3 verified unique contiguous human-no-guess boards)
    q6_boards = []
    for idx, seed in enumerate([6101, 6102, 6103], start=1):
        b = generate_queens_board(6, seed=seed, require_human_solvable=True)
        recheck = solve_queens_board(b["regions"], limit=2)
        assert recheck["solutionCount"] == 1 and recheck["regionsContiguous"] and recheck["humanSolvableNoGuess"]
        b["id"] = f"v2-queens-6x6-{idx:02d}"
        q6_boards.append(b)
    (out_dir / "v2-queens-6x6.json").write_text(
        json.dumps({"id": "v2-queens-6x6", "kind": "queens", "size": 6, "puzzles": q6_boards}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"[PASS] v2-queens-6x6.json: {len(q6_boards)} boards (all solutionCount=1, contiguous=True, humanNoGuess=True)")

    # 4. Queens 7x7 (3 verified unique contiguous human-no-guess boards)
    q7_boards = []
    for idx, seed in enumerate([7101, 7102, 7103], start=1):
        b = generate_queens_board(7, seed=seed, require_human_solvable=True)
        recheck = solve_queens_board(b["regions"], limit=2)
        assert recheck["solutionCount"] == 1 and recheck["regionsContiguous"] and recheck["humanSolvableNoGuess"]
        b["id"] = f"v2-queens-7x7-{idx:02d}"
        q7_boards.append(b)
    (out_dir / "v2-queens-7x7.json").write_text(
        json.dumps({"id": "v2-queens-7x7", "kind": "queens", "size": 7, "puzzles": q7_boards}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"[PASS] v2-queens-7x7.json: {len(q7_boards)} boards (all solutionCount=1, contiguous=True, humanNoGuess=True)")

    # 5. Word Ladders (5 verified BFS-optimal 4 & 5-letter ladders)
    d4 = load_dictionary(4)
    g4 = build_ladder_graph(d4)
    d5 = load_dictionary(5)
    g5 = build_ladder_graph(d5)
    ladder_pairs = [
        ("COLD", "WARM", 4),
        ("HEAD", "TAIL", 4),
        ("FOUR", "FIVE", 4),
        ("FLOUR", "BREAD", 5),
        ("WHEAT", "BREAD", 5),
    ]
    ladders = []
    for idx, (s, e, wlen) in enumerate(ladder_pairs, start=1):
        d, g = (d4, g4) if wlen == 4 else (d5, g5)
        res = solve_word_ladder(s, e, graph=g, dictionary=d)
        assert res["solvable"], f"Ladder {s}->{e} unsolvable!"
        ok, errs = verify_word_ladder_solution(s, e, res["optimalPath"], declared_par=res["par"], dictionary=d, graph=g)
        assert ok, f"Ladder {s}->{e} failed verify: {errs}"
        res["id"] = f"v2-ladder-{idx:02d}"
        ladders.append(res)
    (out_dir / "v2-word-ladders.json").write_text(
        json.dumps({"id": "v2-word-ladders", "kind": "word-ladder", "puzzles": ladders}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"[PASS] v2-word-ladders.json: {len(ladders)} BFS-optimal ladders (pars={[x['par'] for x in ladders]})")

    # 6. Maze (12x10 & 14x12) + Zip (5x5 & 6x6)
    mazes = [
        dict(id="v2-maze-12x10", **generate_perfect_maze(12, 10, seed=1210)),
        dict(id="v2-maze-14x12", **generate_perfect_maze(14, 12, seed=1412)),
    ]
    for mz in mazes:
        edges = [((e[0][0], e[0][1]), (e[1][0], e[1][1])) for e in mz["passages"]]
        chk = verify_perfect_maze(mz["rows"], mz["cols"], edges)
        assert chk["valid"]

    zips = [
        dict(id="v2-zip-5x5", **generate_zip_board(5, 5, seed=5501, max_checkpoints=8)),
        dict(id="v2-zip-6x6", **generate_zip_board(6, 6, seed=6601, max_checkpoints=10)),
    ]
    for zp in zips:
        cps = {(c["row"], c["col"]): c["number"] for c in zp["checkpoints"]}
        cnt, _ = count_zip_solutions(zp["rows"], zp["cols"], cps, limit=2)
        assert cnt == 1

    (out_dir / "v2-maze-zip.json").write_text(
        json.dumps({"id": "v2-maze-zip", "kind": "maze-zip", "mazes": mazes, "zips": zips}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"[PASS] v2-maze-zip.json: {len(mazes)} perfect mazes (tortuosity={[m['metrics']['tortuosity'] for m in mazes]}) "
        f"+ {len(zips)} unique Zip boards (checkpoints={[len(z['checkpoints']) for z in zips]})"
    )

    print("\n[COMPLETE] All Volume 2 pure-math logic packs staged cleanly in public/puzzles/vol2/!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
