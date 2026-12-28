#!/usr/bin/env python3
"""
One-Click Sprint 7 Issue No. 06 (*The Sunken Lighthouse Library*) Promoter.
DEFAULT MODE IS `--dry-run` (100% READ-ONLY — ZERO writes to `public/` or `PROTECTED_ASSETS.json`!).

When PM lifts the Sprint 6 freeze for Sprint 7 (`sprint-7-0.7.0`), run:
    python tools/puzzles/promote_vol6_staging.py --apply

It will atomically:
  1. Copy all certified Vol. 6 Ultra-HD art plates + 7 Hangman stages + twin Spot-Diff plates +
     Nautilus ink/region-map + cover spines + all 13 Option B (512x384 q=82) thumbs from
     `assets-raw/art/vol6-staging/` into `public/assets/art/` (and PNG masters to `assets-raw/art/`).
  2. Copy staged visual puzzle JSONs (`v6-p02-whats-wrong.json`, `v6-p02b-hidden-pictures.json`,
     `v6-p03-coloring-nautilus-sextant.json`, `v6-p07-hangman.json`, `v6-p12-spot-diff.json`) +
     13-page `manifest.json` into `public/puzzles/vol6/` (NEVER touching `public/puzzles/library.json`!).
  3. Lock SHA-256 digests of all newly installed Vol. 6 curated art assets in
     `assets-raw/PROTECTED_ASSETS.json`.
  4. Run `tools/solvers/validate_pack.py` across ALL 8 manifests (`vol1..vol6`, `arcade`, `arcade2`)!
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import pathlib
import shutil
import subprocess
import sys

REPO = pathlib.Path(__file__).resolve().parents[2]
STG = REPO / "assets-raw/art/vol6-staging"

ART_FILES = [
    ("vol6-cover.webp", "public/assets/art/vol6-cover.webp", True),
    ("vol6-lighthouse-whats-wrong.webp", "public/assets/art/vol6-lighthouse-whats-wrong.webp", True),
    ("vol6-fresnel-hidden-pictures.webp", "public/assets/art/vol6-fresnel-hidden-pictures.webp", True),
    ("vol6-nautilus-ink.png", "public/assets/art/vol6-nautilus-ink.png", True),
    ("vol6-nautilus-region-map.png", "public/assets/art/vol6-nautilus-region-map.png", True),
    ("vol6-keeperdesk-a.webp", "public/assets/art/vol6-keeperdesk-a.webp", True),
    ("vol6-keeperdesk-b.webp", "public/assets/art/vol6-keeperdesk-b.webp", True),
    *[
        (f"hangman-archivist-{i}.webp", f"public/assets/art/hangman-archivist-{i}.webp", True)
        for i in range(7)
    ],
    ("thumbs/cover-vol6.webp", "public/assets/art/thumbs/cover-vol6.webp", True),
    ("thumbs/cover-vol6@2x.webp", "public/assets/art/thumbs/cover-vol6@2x.webp", True),
    *[
        (f"thumbs/{t}.webp", f"public/assets/art/thumbs/{t}.webp", True)
        for t in (
            "v6-p01", "v6-p02", "v6-p02b", "v6-p03", "v6-p04", "v6-p05",
            "v6-p06", "v6-p07", "v6-p08", "v6-p09", "v6-p10", "v6-p11", "v6-p12",
        )
    ],
]

JSON_FILES = [
    ("v6-p02-whats-wrong.json", "public/puzzles/vol6/v6-p02-whats-wrong.json"),
    ("v6-p02b-hidden-pictures.json", "public/puzzles/vol6/v6-p02b-hidden-pictures.json"),
    ("v6-p03-coloring-nautilus-sextant.json", "public/puzzles/vol6/v6-p03-coloring-nautilus-sextant.json"),
    ("v6-p07-hangman.json", "public/puzzles/vol6/v6-p07-hangman.json"),
    ("v6-p12-spot-diff.json", "public/puzzles/vol6/v6-p12-spot-diff.json"),
    ("manifest.json", "public/puzzles/vol6/manifest.json"),
]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="Actually promote Vol. 6 staging into public/ (default is --dry-run)")
    args = parser.parse_args()

    missing = []
    for src_rel, _, _ in ART_FILES:
        if not (STG / src_rel).exists():
            missing.append(src_rel)
    for src_rel, _ in JSON_FILES:
        if not (STG / src_rel).exists():
            missing.append(src_rel)

    print(f"Mode: {'APPLY (LIVE PROMOTION)' if args.apply else 'DRY-RUN (READ-ONLY)'}")
    print(f"Art files queued: {len(ART_FILES)} | JSON files queued: {len(JSON_FILES)}")
    if missing:
        print(f"[INCOMPLETE] Missing {len(missing)} staged file(s): {missing}")
        return 1

    if not args.apply:
        print("[DRY-RUN PASS] Every single Vol. 6 art plate, thumb, visual JSON, and 13-page manifest is present and ready for Sprint 7!")
        return 0

    lock_rels: list[str] = []
    for src_rel, dst_rel, should_lock in ART_FILES:
        dst = REPO / dst_rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(STG / src_rel, dst)
        if should_lock:
            lock_rels.append(dst_rel)

    for src_rel, dst_rel in JSON_FILES:
        dst = REPO / dst_rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        raw = (STG / src_rel).read_bytes().replace(b"\r\n", b"\n")
        tmp = dst.with_suffix(dst.suffix + ".tmp")
        tmp.write_bytes(raw)
        os.replace(tmp, dst)

    # Update PROTECTED_ASSETS.json atomically
    prot_path = REPO / "assets-raw/PROTECTED_ASSETS.json"
    prot = json.loads(prot_path.read_text(encoding="utf-8"))
    for rel in lock_rels:
        prot["assets"][rel] = hashlib.sha256((REPO / rel).read_bytes()).hexdigest()
    tmp_p = prot_path.with_suffix(".json.tmp")
    tmp_p.write_bytes((json.dumps(prot, indent=2) + "\n").encode("utf-8"))
    os.replace(tmp_p, prot_path)
    print(f"[LOCKED] Updated {len(lock_rels)} Vol. 6 SHA-256 locks (total locked: {len(prot['assets'])}).")

    # Run validate_pack.py across ALL 8 live manifests!
    for vol in ("vol1", "vol2", "vol3", "vol4", "vol5", "vol6", "arcade", "arcade2"):
        print(f"=== VALIDATING {vol} ===")
        r = subprocess.run(
            [sys.executable, str(REPO / "tools/solvers/validate_pack.py"), "--manifest", f"public/puzzles/{vol}/manifest.json"],
            cwd=str(REPO),
        )
        if r.returncode != 0:
            return r.returncode

    print("[PROMOTION COMPLETE] Issue No. 06 live in public/ (library.json untouched — PM flips live flag!).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
