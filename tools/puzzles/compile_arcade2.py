#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 4: The Grand Brass Arcade — Vol. 2)
Compiles & Mathematically Certifies ALL 9 Sprint 4 Classic Packs (`public/puzzles/arcade2/`):
  - a06-brass-filigree.json         (12 unique Slitherlink loop boards)
  - a07-golden-thread.json          (8 unique 6x8 Strands partitions)
  - a08-brass-kakuro.json           (12 unique Cross-Sum boards)
  - a09-lantern-tents.json          (12 unique Tents & Trees boards)
  - a10-clockwork-skyscrapers.json  (8 unique Latin-Skyline boards)
  - a11-starlight-battle.json       (8 unique 1-star & 2-star Two-Not-Touch boards)
  - a12-clockwork-tectonic.json     (8 unique Suguru chamber boards)
  - a13-brass-hitori.json           (8 unique Nikoli Hitori boards)
  - a14-brass-nurikabe.json         (8 unique Nikoli Nurikabe stream boards)
Total: 84/84 independently solver-certified boards!

Top-level `"id"` matches `manifest.json` `puzzleId` 1-to-1 while preserving each inner `boards[i].id`.
Optionally writes `public/puzzles/arcade2/manifest.json` when `--emit-manifest` is passed (after
cover & 9 gallery thumbnails are painted!).
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable

from jsonschema import Draft202012Validator

REPO_ROOT = Path(__file__).resolve().parents[2]
SOLVER_DIR = REPO_ROOT / "tools" / "solvers"
if str(SOLVER_DIR) not in sys.path:
    sys.path.insert(0, str(SOLVER_DIR))

from solve_golden_thread import verify_golden_thread_pack  # noqa: E402
from solve_hitori import verify_hitori_pack  # noqa: E402
from solve_kakuro import verify_kakuro_pack  # noqa: E402
from solve_lantern_tents import verify_lantern_tents_pack  # noqa: E402
from solve_nurikabe import verify_nurikabe_pack  # noqa: E402
from solve_skyscrapers import verify_skyscrapers_pack  # noqa: E402
from solve_slitherlink import verify_slitherlink_pack  # noqa: E402
from solve_starlight_battle import verify_starlight_battle_pack  # noqa: E402
from solve_tectonic import verify_tectonic_pack  # noqa: E402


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
  'brass-nurikabe': loadExport('src/puzzles/brass-nurikabe/seeds.ts', ['BRASS_NURIKABE_SEED_BOARDS']),
};
process.stdout.write(JSON.stringify(out));
"""


ARCADE2_SPECS: list[tuple[str, str, str, str, str, int, str, str, Callable[..., Any]]] = [
    (
        "a06-brass-filigree",
        "brass-filigree",
        "Brass Filigree",
        "Brass Filigree",
        "Trace one unbroken gilt watch-case loop around every numbered jewel without branching or crossing.",
        6,
        "medium",
        "arcade2-p01.webp",
        verify_slitherlink_pack,
    ),
    (
        "a07-golden-thread",
        "golden-thread",
        "The Golden Thread",
        "Golden Thread",
        "Weave every theme word across the 6×8 letter mosaic and link opposite edges with the gilded Spangram.",
        5,
        "easy",
        "arcade2-p02.webp",
        verify_golden_thread_pack,
    ),
    (
        "a08-brass-kakuro",
        "brass-kakuro",
        "Brass Kakuro",
        "Brass Kakuro",
        "Fill 1 through 9 with zero repeats per run to reconcile every etched diagonal cross-sum ledger.",
        6,
        "medium",
        "arcade2-p03.webp",
        verify_kakuro_pack,
    ),
    (
        "a09-lantern-tents",
        "lantern-tents",
        "Lantern Tents",
        "Lantern Tents",
        "Pitch one glowing brass lantern tent beside each miniature tree without touching tents even diagonally.",
        5,
        "easy",
        "arcade2-p04.webp",
        verify_lantern_tents_pack,
    ),
    (
        "a10-clockwork-skyscrapers",
        "clockwork-skyscrapers",
        "Clockwork Skyscrapers",
        "Skyscrapers",
        "Raise 1-to-N brass clocktowers once per row and column to satisfy every perimeter spyglass sightline.",
        6,
        "medium",
        "arcade2-p05.webp",
        verify_skyscrapers_pack,
    ),
    (
        "a11-starlight-battle",
        "starlight-battle",
        "Starlight Battle",
        "Starlight Battle",
        "Place exact astrolabe stars in every row, column, and jewel chamber with zero 8-way touching beams.",
        7,
        "medium",
        "arcade2-p06.webp",
        verify_starlight_battle_pack,
    ),
    (
        "a12-clockwork-tectonic",
        "clockwork-tectonic",
        "Clockwork Tectonic",
        "Tectonic",
        "Fill every bold jewel chamber with 1 through K while keeping equal numerals apart in all eight directions.",
        6,
        "medium",
        "arcade2-p07.webp",
        verify_tectonic_pack,
    ),
    (
        "a13-brass-hitori",
        "brass-hitori",
        "Brass Hitori",
        "Brass Hitori",
        "Stamp out row and column duplicates without touching shaded blocks or severing the single white field.",
        6,
        "medium",
        "arcade2-p08.webp",
        verify_hitori_pack,
    ),
    (
        "a14-brass-nurikabe",
        "brass-nurikabe",
        "Brass Nurikabe",
        "Brass Nurikabe",
        "Carve one unbroken sea-glass stream with zero 2×2 pools around every numbered miniature island.",
        7,
        "medium",
        "arcade2-p09.webp",
        verify_nurikabe_pack,
    ),
]


MEGA_PACK_KEY_BY_KIND: dict[str, str] = {
    "brass-filigree": "brassFiligreeBoards",
    "golden-thread": "goldenThreadBoards",
    "brass-kakuro": "brassKakuroBoards",
    "lantern-tents": "lanternTentsBoards",
    "clockwork-skyscrapers": "clockworkSkyscrapersBoards",
    "starlight-battle": "starlightBattleBoards",
    "clockwork-tectonic": "clockworkTectonicBoards",
    "brass-hitori": "brassHitoriBoards",
    "brass-nurikabe": "brassNurikabeBoards",
}

LIVE_BASELINE_REV = "1bee2c7"


def _assert_prefix_preserved(rel_path: str, boards: list[dict[str, Any]]) -> int:
    """[P1-MAJOR-SPRINT5-SAVE-REINDEX-BLEED] Hard guard: live Sprint 4 board IDs at indices 0..N-1 MUST NEVER move."""
    probe = subprocess.run(
        ["git", "show", f"{LIVE_BASELINE_REV}:{rel_path}"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
    )
    if probe.returncode != 0:
        return 0
    old_boards = json.loads(probe.stdout).get("boards", [])
    old_ids = [str(b["id"]) for b in old_boards]
    cur_ids = [str(b["id"]) for b in boards[: len(old_ids)]]
    assert cur_ids == old_ids, (
        f"SAVE-REINDEX BLEED in {rel_path}! First {len(old_ids)} board IDs MUST match {LIVE_BASELINE_REV} verbatim!\n"
        f"  expected: {old_ids}\n"
        f"  actual:   {cur_ids}"
    )
    return len(old_ids)


def main() -> int:
    parser = argparse.ArgumentParser(description="Compile & certify Grand Brass Arcade Vol. 2 (a06..a14)")
    parser.add_argument("--emit-manifest", action="store_true", help="Also emit public/puzzles/arcade2/manifest.json")
    parser.add_argument(
        "--check",
        action="store_true",
        help="Dry-run schema, uniqueness & solver verification ONLY (writes ZERO files to public/puzzles/arcade2/)",
    )
    parser.add_argument(
        "--include-mega",
        nargs="*",
        default=[],
        help="Optional Mega Pack JSON paths (e.g. mega-puzzle-pack10.json mega-puzzle-pack15.json) to append & verify",
    )
    args = parser.parse_args()

    proc = subprocess.run(
        ["node", "-e", NODE_EXTRACTOR],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=True,
    )
    extracted: dict[str, list[dict[str, Any]]] = json.loads(proc.stdout)

    mega_sources = [json.loads((REPO_ROOT / mp).read_text(encoding="utf-8")) for mp in args.include_mega]

    schema = json.loads((REPO_ROOT / "schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema)

    out_dir = REPO_ROOT / "public/puzzles/arcade2"
    if not args.check:
        out_dir.mkdir(parents=True, exist_ok=True)

    total_boards = 0
    manifest_pages: list[dict[str, Any]] = []
    global_ids: set[str] = set()

    for page_num, (pid, kind, title, short_title, subtitle, mins, diff, thumb, verify_fn) in enumerate(ARCADE2_SPECS, start=1):
        boards = list(extracted[kind])
        mkey = MEGA_PACK_KEY_BY_KIND[kind]
        for mdata in mega_sources:
            boards.extend(mdata.get(mkey, []))

        assert len(boards) >= 8, f"{pid}: expected >=8 boards, got {len(boards)}"
        seen_local_ids: set[str] = set()
        for b in boards:
            bid = str(b["id"])
            assert bid not in seen_local_ids and bid not in global_ids, f"Duplicate board ID in {pid}: {bid!r}"
            seen_local_ids.add(bid)
            global_ids.add(bid)
            b["kind"] = kind

        fname = f"{pid}.json"
        locked_prefix = _assert_prefix_preserved(f"public/puzzles/arcade2/{fname}", boards)

        # Top-level pack id matches manifest puzzleId 1-to-1; inner boards[i].id stays intact!
        pack = dict(boards[0])
        pack["id"] = pid
        pack["kind"] = kind
        pack["boards"] = boards

        s_errs = sorted(validator.iter_errors(pack), key=lambda e: list(e.path))
        assert not s_errs, f"Schema error in {pid}.json: {[e.message for e in s_errs[:3]]}"

        ok, errs, st = verify_fn(pack)
        assert ok, f"Solver verification failed on {pid}: {errs}"

        if not args.check:
            (out_dir / fname).write_text(json.dumps(pack, indent=2) + "\n", encoding="utf-8")
        total_boards += len(boards)
        tag = "[DRY-RUN PASS]" if args.check else "[PASS]"
        print(f"{tag} public/puzzles/arcade2/{fname}: {len(boards)}/{len(boards)} proven boards (prefixLocked={locked_prefix}, {st})")

        manifest_pages.append(
            {
                "pageNumber": page_num,
                "puzzleId": pid,
                "kind": kind,
                "title": title,
                "shortTitle": short_title,
                "subtitle": subtitle,
                "estimatedMinutes": mins,
                "difficulty": diff,
                "dataUrl": f"./puzzles/arcade2/{fname}",
                "thumbnailUrl": f"./assets/art/thumbs/{thumb}",
            }
        )

    if args.emit_manifest or args.check:
        manifest = {
            "schemaVersion": 1,
            "volumeId": "arcade2",
            "issueNumber": 12,
            "title": "THE GRAND MINIATURE",
            "subtitle": "The Grand Brass Arcade — Vol. 2",
            "editionLabel": f"ARCADE II · {total_boards} BOARDS",
            "coverArtUrl": "./assets/art/arcade2-cover.webp",
            "pages": manifest_pages,
        }
        m_errs = list(validator.iter_errors(manifest))
        assert not m_errs, f"Arcade 2 manifest schema error: {[e.message for e in m_errs[:3]]}"
        if args.emit_manifest and not args.check:
            (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
            print(f"[PASS] Emitted public/puzzles/arcade2/manifest.json ({len(manifest_pages)} pages, {total_boards} boards)")
        elif args.check:
            print(f"[DRY-RUN PASS] Verified manifest schema ({len(manifest_pages)} pages, {total_boards} boards, editionLabel={manifest['editionLabel']!r})")

    mode_txt = "DRY-RUN CERTIFIED (0 files written)" if args.check else "CERTIFIED"
    print(f"\n[ALL ARCADE VOL 2 PACKS {mode_txt}] 9 packs / {total_boards}/{total_boards} unique boards PASS!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
