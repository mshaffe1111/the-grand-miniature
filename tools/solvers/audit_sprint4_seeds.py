#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4 Games #27-#32 Independent Seed Auditor)
Extracts live TypeScript seed boards from `src/puzzles/*/seeds.ts` (read-only via TypeScript transpile),
validates every pack against `schemas/puzzle_pack.schema.json` (Draft 2020-12), and independently proves
strict mathematical uniqueness (`solutionCount === 1`) through our Python CSP solvers:
  - Game #27: Brass Filigree (`src/puzzles/brass-filigree/seeds.ts`)
  - Game #28: The Golden Thread (`src/puzzles/golden-thread/seeds.ts`)
  - Game #29: Brass Kakuro (`src/puzzles/brass-kakuro/seeds.ts`)
  - Game #30: Lantern Tents (`src/puzzles/lantern-tents/seeds.ts`)
  - Game #31: Clockwork Skyscrapers (`src/puzzles/clockwork-skyscrapers/seeds.ts`)
  - Game #32: Starlight Battle (`src/puzzles/starlight-battle/seeds.ts`)
  - Game #33: Clockwork Tectonic (`src/puzzles/clockwork-tectonic/seeds.ts`)
  - Game #34: Brass Hitori (`src/puzzles/brass-hitori/seeds.ts`)
"""

from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path
from typing import Any, Callable

from jsonschema import Draft202012Validator

REPO_ROOT = Path(__file__).resolve().parents[2]
THIS_DIR = Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

from solve_golden_thread import verify_golden_thread_board, verify_golden_thread_pack  # noqa: E402
from solve_hitori import verify_hitori_board, verify_hitori_pack  # noqa: E402
from solve_kakuro import verify_kakuro_board, verify_kakuro_pack  # noqa: E402
from solve_lantern_tents import verify_lantern_tents_board, verify_lantern_tents_pack  # noqa: E402
from solve_nurikabe import verify_nurikabe_board, verify_nurikabe_pack  # noqa: E402
from solve_skyscrapers import verify_skyscrapers_board, verify_skyscrapers_pack  # noqa: E402
from solve_slitherlink import verify_slitherlink_board, verify_slitherlink_pack  # noqa: E402
from solve_starlight_battle import verify_starlight_battle_board, verify_starlight_battle_pack  # noqa: E402
from solve_tectonic import verify_tectonic_board, verify_tectonic_pack  # noqa: E402


NODE_EXTRACTOR = r"""
const fs = require('fs');
const ts = require('typescript');
function loadExport(filePath, preferredNames) {
  const src = fs.readFileSync(filePath, 'utf8');
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'require', 'module', js)(mod.exports, () => ({}), mod);
  for (const name of preferredNames) {
    if (Array.isArray(mod.exports[name])) return mod.exports[name];
  }
  for (const [k, v] of Object.entries(mod.exports)) {
    if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object') return v;
  }
  throw new Error('Could not locate board array export in ' + filePath);
}
const out = {
  'brass-filigree': loadExport('src/puzzles/brass-filigree/seeds.ts', ['BRASS_FILIGREE_SEED_BOARDS', 'BRASS_FILIGREE_BOARDS']),
  'golden-thread': loadExport('src/puzzles/golden-thread/seeds.ts', ['GOLDEN_THREAD_SEED_BOARDS', 'GOLDEN_THREAD_BOARDS']),
  'brass-kakuro': loadExport('src/puzzles/brass-kakuro/seeds.ts', ['BRASS_KAKURO_SEED_BOARDS']),
  'lantern-tents': loadExport('src/puzzles/lantern-tents/seeds.ts', ['LANTERN_TENTS_SEED_BOARDS']),
  'clockwork-skyscrapers': loadExport('src/puzzles/clockwork-skyscrapers/seeds.ts', ['CLOCKWORK_SKYSCRAPERS_SEED_BOARDS']),
  'starlight-battle': loadExport('src/puzzles/starlight-battle/seeds.ts', ['STARLIGHT_BATTLE_SEED_BOARDS']),
  'clockwork-tectonic': loadExport('src/puzzles/clockwork-tectonic/seeds.ts', ['CLOCKWORK_TECTONIC_SEED_BOARDS']),
  'brass-hitori': loadExport('src/puzzles/brass-hitori/seeds.ts', ['BRASS_HITORI_SEED_BOARDS']),
};
if (fs.existsSync('src/puzzles/brass-nurikabe/seeds.ts')) {
  out['brass-nurikabe'] = loadExport('src/puzzles/brass-nurikabe/seeds.ts', ['BRASS_NURIKABE_SEED_BOARDS', 'BRASS_NURIKABE_BOARDS']);
}
process.stdout.write(JSON.stringify(out));
"""


def main() -> int:
    proc = subprocess.run(
        ["node", "-e", NODE_EXTRACTOR],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    extracted: dict[str, list[dict[str, Any]]] = json.loads(proc.stdout)
    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema)

    suites: list[tuple[str, Callable[..., Any], Callable[..., Any]]] = [
        ("brass-filigree", verify_slitherlink_pack, verify_slitherlink_board),
        ("golden-thread", verify_golden_thread_pack, verify_golden_thread_board),
        ("brass-kakuro", verify_kakuro_pack, verify_kakuro_board),
        ("lantern-tents", verify_lantern_tents_pack, verify_lantern_tents_board),
        ("clockwork-skyscrapers", verify_skyscrapers_pack, verify_skyscrapers_board),
        ("starlight-battle", verify_starlight_battle_pack, verify_starlight_battle_board),
        ("clockwork-tectonic", verify_tectonic_pack, verify_tectonic_board),
        ("brass-hitori", verify_hitori_pack, verify_hitori_board),
        ("brass-nurikabe", verify_nurikabe_pack, verify_nurikabe_board),
    ]

    total_boards = 0
    games_audited = 0
    failures: list[str] = []

    for kind, pack_fn, board_fn in suites:
        if kind not in extracted:
            print(f"[PENDING] {kind}: src/puzzles/{kind}/seeds.ts not landed yet (solver ready)")
            continue
        games_audited += 1
        t0 = time.perf_counter()
        boards = extracted[kind]
        for b in boards:
            b["kind"] = kind
        pack = dict(boards[0])
        pack["boards"] = boards

        s_errs = list(validator.iter_errors(pack))
        if s_errs:
            failures.append(f"{kind}: schema error: {s_errs[0].message} at {list(s_errs[0].path)}")
            continue

        for b in boards:
            ok_b, b_errs, b_st = board_fn(b)
            if not ok_b:
                failures.extend(f"{kind} {b.get('id')}: {e}" for e in b_errs)
            else:
                print(f"  [PASS] {kind:<22} {b.get('id'):<28} {b_st}")
            total_boards += 1

        ok_p, p_errs, _p_st = pack_fn(pack)
        if not ok_p:
            failures.extend(f"{kind} pack: {e}" for e in p_errs)
        else:
            dt_ms = (time.perf_counter() - t0) * 1000.0
            print(f"[CERTIFIED] {kind}: {len(boards)}/{len(boards)} live boards schema+solver unique in {dt_ms:.1f}ms")

    if failures:
        print("\nAUDIT FAILURES:")
        for f in failures:
            print(f"  [FAIL] {f}")
        return 1

    print(f"\n[ALL SPRINT 4 LIVE SEEDS CERTIFIED] {total_boards}/{total_boards} boards across {games_audited} new games PASS!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
