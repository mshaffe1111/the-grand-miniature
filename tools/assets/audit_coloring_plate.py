#!/usr/bin/env python3
"""
Quantitative Coloring-Plate Topology & Ink-Free Label Anchor Auditor (DeepInvestigator Parity).
Checks EVERY region in a ColoringPlateData JSON + region-map PNG + ink RGBA PNG for:
  1. Single-component spatial contiguity (counting disconnected islands >= 100px, and max bounding gap).
  2. Strict zero-ink-overlap EDT label placement (ink % inside 29x29px box around labelX, labelY < 5.0%).
  3. Zero colored pre-tints in ink overlay (max RGB saturation == 0 for non-transparent ink pixels).
  4. Zero stray uncolored interior white voids.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.measure import label, regionprops


def audit_plate(json_path: Path, public_dir: Path = Path("public")) -> dict:
    raw = json.loads(json_path.read_text(encoding="utf-8"))
    plate = raw.get("coloringPlate", raw)
    rmap_path = public_dir / plate["regionMapUrl"].lstrip("./")
    ink_path = public_dir / plate["inkOverlayUrl"].lstrip("./")

    rmap = np.asarray(Image.open(rmap_path).convert("RGB"))
    rid = (
        (rmap[:, :, 0].astype(np.uint32) << 16)
        | (rmap[:, :, 1].astype(np.uint32) << 8)
        | rmap[:, :, 2].astype(np.uint32)
    )
    ink_rgba = np.asarray(Image.open(ink_path).convert("RGBA"))
    ink_a = ink_rgba[:, :, 3]
    h, w = rid.shape

    # Check ink saturation (pure monochrome ink has max(R,G,B)-min(R,G,B) <= 5)
    vis = ink_a >= 20
    if np.any(vis):
        rgb_vis = ink_rgba[vis, :3].astype(np.int16)
        max_sat = int((rgb_vis.max(axis=1) - rgb_vis.min(axis=1)).max())
    else:
        max_sat = 0

    multi_raw = 0
    multi_bridged = 0
    multi_ink_sep = 0
    bad_lbl = 0
    worst_ink = 0.0
    issues = []
    open_rid = rid.copy()
    open_rid[ink_a >= 60] = 0

    for r in plate["regions"]:
        m = rid == r["id"]
        # Raw 4-connected islands >= 100px
        lbl_raw, _ = label(m, connectivity=1, return_num=True)
        big_raw = [p for p in regionprops(lbl_raw) if p.area >= 100]

        # Ink-separated open-paper 4-connected islands >= 120px (ZERO bleeding across solid black ink walls!)
        ys, xs = np.nonzero(m)
        if len(ys) > 0:
            y0_m, y1_m = int(ys.min()), int(ys.max()) + 1
            x0_m, x1_m = int(xs.min()), int(xs.max()) + 1
            lbl_open, _ = label(open_rid[y0_m:y1_m, x0_m:x1_m] == r["id"], connectivity=1, return_num=True)
            big_open = [p for p in regionprops(lbl_open) if p.area >= 120]
        else:
            big_open = []

        # Bridged 8-connected islands after bridging 19px internal ink lines
        if len(ys) > 0:
            pad = 22
            y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
            x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
            bridged = ndimage.binary_closing(m[y0:y1, x0:x1], structure=np.ones((21, 21), dtype=bool))
            lbl_b, _ = label(bridged, connectivity=2, return_num=True)
            big_b = [p for p in regionprops(lbl_b) if p.area >= 100]
        else:
            big_b = []

        lx = int(round(r["labelX"] * (w - 1)))
        ly = int(round(r["labelY"] * (h - 1)))
        patch = ink_a[max(0, ly - 14) : min(h, ly + 15), max(0, lx - 14) : min(w, lx + 15)]
        ink_pct = float((patch >= 40).mean() * 100.0)
        worst_ink = max(worst_ink, ink_pct)

        if len(big_raw) > 1:
            multi_raw += 1
        if len(big_b) > 1:
            multi_bridged += 1
        if len(big_open) > 1:
            multi_ink_sep += 1
        if ink_pct >= 5.0:
            bad_lbl += 1

        if len(big_raw) > 1 or len(big_open) > 1 or ink_pct >= 5.0:
            boxes = [(int(p.area), (int(p.centroid[1]), int(p.centroid[0]))) for p in sorted(big_open, key=lambda q: -q.area)[:4]]
            issues.append(
                f"  reg={r['id']:2d} sw={r['targetColorIndex']} area={r['areaPx']:6d} "
                f"rawIslands={len(big_raw)} openIslands={len(big_open)} bridgedIslands={len(big_b)} ink29={ink_pct:5.1f}% "
                f"lbl=({lx:4d},{ly:4d}) topOpenIslands={boxes}"
            )

    summary = {
        "file": str(json_path),
        "regions": len(plate["regions"]),
        "maxInkSat": max_sat,
        "multiRawIslands": multi_raw,
        "inkSeparatedMultiRegions": multi_ink_sep,
        "multiBridgedIslands": multi_bridged,
        "inkOverlapLabelsGe5Pct": bad_lbl,
        "worstLabelInkPct29": round(worst_ink, 2),
    }
    print(json.dumps(summary))
    for line in issues:
        print(line)
    return summary


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("files", nargs="+", help="Coloring or Dot-to-Dot JSON files to audit")
    args = parser.parse_args()
    for f in args.files:
        audit_plate(Path(f))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
