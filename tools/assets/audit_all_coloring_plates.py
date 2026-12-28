#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Permanent Stained-Glass Coloring Quality Gate)
Unified Read-Only All-Plates Coloring Auditor (`tools/assets/audit_all_coloring_plates.py`)

Auto-discovers EVERY coloring & dot-to-dot-with-coloring plate across `public/puzzles/vol*/*.json`
(`Vol. 1..Vol. 10`) and audits ALL plates in ONE unified pass (ZERO file edits!):
  1. `inkSeparatedMultiRegions == 0` (zero ink-bleeding multi-regions across black ink walls!)
  2. `multiBridgedIslands == 0` (zero spatially disconnected region shards!)
  3. `strayWhiteInteriorPx == 0` (zero enclosed uncolored interior white voids >= 40px!)
  4. `borderMaxAlpha == 0` & `maxInkSat <= 5` (clean monochrome ink overlay, zero matte border halo!)
  5. `regions <= 180`, `minAreaPx >= 200`, `minInscribedRadiusPx >= 5.0` (zero sub-tap slivers!)
  6. Palette readability WCAG contrast `>= 4.5:1` (against Press Charcoal `#1C1B19` or Warm Ivory `#F7F3E9`)!
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.measure import label, regionprops

REPO_ROOT = Path(__file__).resolve().parents[2]
SOLVER_DIR = REPO_ROOT / "tools" / "solvers"
if str(SOLVER_DIR) not in sys.path:
    sys.path.insert(0, str(SOLVER_DIR))

from validate_pack import _wcag_contrast  # noqa: E402

INK_CHARCOAL = "#1C1B19"
PAPER_IVORY = "#F7F3E9"


def _discover_coloring_jsons() -> list[Path]:
    found: list[Path] = []
    for p in sorted((REPO_ROOT / "public/puzzles").glob("vol*/*.json")):
        if p.name == "manifest.json":
            continue
        data = json.loads(p.read_text(encoding="utf-8"))
        if data.get("kind") == "coloring" or "coloringPlate" in data:
            found.append(p)
    return found


def audit_single_plate(json_path: Path) -> dict[str, Any]:
    raw = json.loads(json_path.read_text(encoding="utf-8"))
    plate = raw.get("coloringPlate", raw)
    pub_dir = REPO_ROOT / "public"
    rmap_path = pub_dir / str(plate["regionMapUrl"]).lstrip("./")
    ink_path = pub_dir / str(plate["inkOverlayUrl"]).lstrip("./")

    rmap = np.asarray(Image.open(rmap_path).convert("RGB"))
    rid = (
        (rmap[:, :, 0].astype(np.uint32) << 16)
        | (rmap[:, :, 1].astype(np.uint32) << 8)
        | rmap[:, :, 2].astype(np.uint32)
    )
    ink_rgba = np.asarray(Image.open(ink_path).convert("RGBA"))
    ink_a = ink_rgba[:, :, 3]
    h, w = rid.shape

    # 1. Border alpha halo check
    border_max_alpha = int(max(ink_a[0, :].max(), ink_a[-1, :].max(), ink_a[:, 0].max(), ink_a[:, -1].max()))

    # 2. Ink monochrome purity
    vis = ink_a >= 20
    if np.any(vis):
        rgb_vis = ink_rgba[vis, :3].astype(np.int16)
        max_sat = int((rgb_vis.max(axis=1) - rgb_vis.min(axis=1)).max())
    else:
        max_sat = 0

    # 3. Stray uncolored interior white voids (`rid == 0` and `ink_a < 60`, NOT touching outer image border!)
    unassigned_open = (rid == 0) & (ink_a < 60)
    lbl_bg, _ = label(unassigned_open, connectivity=1, return_num=True)
    border_labels = set(np.unique(lbl_bg[0, :])) | set(np.unique(lbl_bg[-1, :])) | set(np.unique(lbl_bg[:, 0])) | set(np.unique(lbl_bg[:, -1]))
    border_labels.discard(0)
    stray_white_px = 0
    stray_white_pockets = 0
    for prop in regionprops(lbl_bg):
        if prop.label not in border_labels and prop.area >= 40:
            stray_white_px += int(prop.area)
            stray_white_pockets += 1

    # 4. Per-region topology: inkSeparatedMultiRegions & multiBridgedIslands + area/radius floors
    open_rid = rid.copy()
    open_rid[ink_a >= 60] = 0
    ink_sep_multi = 0
    bridged_multi = 0
    min_area = 10**9
    min_rad = 1e9

    for r in plate.get("regions", []):
        min_area = min(min_area, int(r["areaPx"]))
        min_rad = min(min_rad, float(r["maxInscribedRadiusPx"]))
        m = rid == int(r["id"])
        ys, xs = np.nonzero(m)
        if len(ys) == 0:
            continue
        y0_m, y1_m = int(ys.min()), int(ys.max()) + 1
        x0_m, x1_m = int(xs.min()), int(xs.max()) + 1

        lbl_open, _ = label(open_rid[y0_m:y1_m, x0_m:x1_m] == int(r["id"]), connectivity=1, return_num=True)
        if sum(1 for p in regionprops(lbl_open) if p.area >= 120) > 1:
            ink_sep_multi += 1

        pad = 22
        y0, y1 = max(0, y0_m - pad), min(h, y1_m + pad)
        x0, x1 = max(0, x0_m - pad), min(w, x1_m + pad)
        bridged = ndimage.binary_closing(m[y0:y1, x0:x1], structure=np.ones((21, 21), dtype=bool))
        lbl_b, _ = label(bridged, connectivity=2, return_num=True)
        if sum(1 for p in regionprops(lbl_b) if p.area >= 100) > 1:
            bridged_multi += 1

    # 5. Palette WCAG contrast audit (every swatch readable at >= 4.5:1 against Ink Charcoal OR Warm Ivory!)
    swatch_contrasts: list[tuple[int, str, float]] = []
    min_palette_wcag = 99.0
    for sw in plate.get("palette", []):
        hx = str(sw["hex"])
        best = round(max(_wcag_contrast(hx, INK_CHARCOAL), _wcag_contrast(hx, PAPER_IVORY)), 2)
        swatch_contrasts.append((int(sw["index"]), hx, best))
        min_palette_wcag = min(min_palette_wcag, best)

    issues: list[str] = []
    if ink_sep_multi > 0:
        issues.append(f"inkSeparatedMultiRegions={ink_sep_multi}")
    if bridged_multi > 0:
        issues.append(f"multiBridgedIslands={bridged_multi}")
    if stray_white_px > 0:
        issues.append(f"strayWhiteInteriorPx={stray_white_px} ({stray_white_pockets} pockets)")
    if border_max_alpha > 0:
        issues.append(f"borderMaxAlpha={border_max_alpha}")
    if max_sat > 5:
        issues.append(f"maxInkSat={max_sat}")
    if len(plate.get("regions", [])) > 180:
        issues.append(f"regions={len(plate['regions'])} > 180")
    if min_area < 200:
        issues.append(f"minAreaPx={min_area} < 200")
    if min_rad < 5.0:
        issues.append(f"minRadiusPx={min_rad:.2f} < 5.0")
    if min_palette_wcag < 4.5:
        bad_sw = [x for x in swatch_contrasts if x[2] < 4.5]
        issues.append(f"paletteWCAG={min_palette_wcag:.2f}:1 < 4.5:1 ({bad_sw})")

    return {
        "file": json_path.relative_to(REPO_ROOT).as_posix(),
        "id": raw.get("id", json_path.stem),
        "regions": len(plate.get("regions", [])),
        "inkSeparatedMultiRegions": ink_sep_multi,
        "multiBridgedIslands": bridged_multi,
        "strayWhiteInteriorPx": stray_white_px,
        "borderMaxAlpha": border_max_alpha,
        "maxInkSat": max_sat,
        "minAreaPx": min_area,
        "minRadiusPx": round(min_rad, 2),
        "minPaletteWcag": round(min_palette_wcag, 2),
        "passed": len(issues) == 0,
        "issues": issues,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Unified All-Plates Coloring Quality Gate (Vols 1-10)")
    parser.add_argument("--strict", action="store_true", help="Exit 1 if ANY plate has any failure")
    args = parser.parse_args()

    plates = _discover_coloring_jsons()
    print("=" * 108)
    print(f"UNIFIED ALL-PLATES STAINED-GLASS COLORING QUALITY GATE ({len(plates)} PLATES DISCOVERED)")
    print("=" * 108)

    results = [audit_single_plate(p) for p in plates]
    failing = [r for r in results if not r["passed"]]

    for r in results:
        tag = "PASS" if r["passed"] else "WARN"
        print(
            f"  [{tag}] {r['file']:<50} | reg={r['regions']:3d} | inkSep={r['inkSeparatedMultiRegions']} | "
            f"bridged={r['multiBridgedIslands']} | strayWhite={r['strayWhiteInteriorPx']:4d}px | "
            f"alphaBdr={r['borderMaxAlpha']} | minWCAG={r['minPaletteWcag']:5.2f}:1 | minR={r['minRadiusPx']:4.1f}px"
        )
        if r["issues"]:
            print(f"         notes: {', '.join(r['issues'])}")

    print("-" * 108)
    print(f"  Summary: {len(results) - len(failing)}/{len(results)} plates clean | failing={len(failing)}")
    if not failing:
        print("\n[ALL COLORING PLATES CERTIFIED] 100% zero-ink-bleed, zero-void, WCAG >= 4.5:1 stained-glass standard!")
    return 1 if (args.strict and failing) else 0


if __name__ == "__main__":
    raise SystemExit(main())
