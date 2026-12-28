#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Visual QA Proof Renderers
1. `grid`: Draws a calibrated 0.0..1.0 coordinate reticle over any image (e.g., Maplewood Library)
   so we can read EXACT pixel-accurate normalized (x, y, radius) coordinates visually.
2. `targets`: Renders proposed What's Wrong? target circles + IDs over the illustration to
   visually certify dead-center hit accuracy before shipping.
3. `cat`: Renders a side-by-side proof of Page 3 (left: Color-by-Number simulated fill +
   EDT argmax labels + ink overlay; right: Dot-to-Dot underlay + Cubic Bezier curve + dot labels).
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def _hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def render_coordinate_grid(img_path: Path, out_path: Path) -> None:
    im = Image.open(img_path).convert("RGBA")
    w, h = im.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    for step in range(1, 20):
        frac = step * 0.05
        is_major = (step % 2 == 0)
        color = (194, 59, 43, 165) if is_major else (29, 78, 137, 85)
        width = 2 if is_major else 1
        x = int(round(frac * w))
        y = int(round(frac * h))
        draw.line([(x, 0), (x, h)], fill=color, width=width)
        draw.line([(0, y), (w, y)], fill=color, width=width)
        if is_major:
            lbl = f"{frac:.1f}"
            draw.rectangle([(x + 2, 2), (x + 30, 16)], fill=(247, 243, 233, 215))
            draw.text((x + 4, 3), lbl, fill=(28, 27, 25, 255))
            draw.rectangle([(2, y + 2), (30, y + 16)], fill=(247, 243, 233, 215))
            draw.text((4, y + 3), lbl, fill=(28, 27, 25, 255))

    out = Image.alpha_composite(im, overlay).convert("RGB")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path, format="PNG")
    print(f"[QA] Saved coordinate grid overlay -> {out_path}")


def render_targets_proof(img_path: Path, targets_json: Path, out_path: Path) -> None:
    im = Image.open(img_path).convert("RGBA")
    w, h = im.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    raw = json.loads(targets_json.read_text(encoding="utf-8"))
    if isinstance(raw, dict) and "targets" in raw:
        items = raw["targets"]
    else:
        items = [{"id": k, **v} for k, v in raw.items()]

    for idx, t in enumerate(items, start=1):
        cx = t["x"] * w
        cy = t["y"] * h
        rad = t["radius"] * min(w, h)
        draw.ellipse(
            [(cx - rad, cy - rad), (cx + rad, cy + rad)],
            outline=(194, 59, 43, 245),
            fill=(194, 59, 43, 48),
            width=4,
        )
        draw.ellipse([(cx - 4, cy - 4), (cx + 4, cy + 4)], fill=(29, 78, 137, 255))
        tag = f"{idx}:{t['id']}"
        draw.rectangle([(cx - 40, cy - rad - 18), (cx + 68, cy - rad - 2)], fill=(28, 27, 25, 220))
        draw.text((cx - 36, cy - rad - 16), tag, fill=(247, 243, 233, 255))

    out = Image.alpha_composite(im, overlay).convert("RGB")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path, format="PNG")
    print(f"[QA] Saved targets overlay proof -> {out_path}")


def render_cat_proof(puzzle_json: Path, public_dir: Path, out_path: Path) -> None:
    data = json.loads(puzzle_json.read_text(encoding="utf-8"))
    plate = data["coloringPlate"]
    w, h = plate["width"], plate["height"]

    rmap_img = Image.open(public_dir / plate["regionMapUrl"].lstrip("./")).convert("RGB")
    ink_img = Image.open(public_dir / plate["inkOverlayUrl"].lstrip("./")).convert("RGBA")
    underlay_img = Image.open(public_dir / data["underlayUrl"].lstrip("./")).convert("RGBA")

    # Left panel: Simulated Color-by-Number fill underneath ink overlay on #F7F3E9 paper
    arr = np.asarray(rmap_img, dtype=np.uint32)
    packed = (arr[:, :, 0] << 16) | (arr[:, :, 1] << 8) | arr[:, :, 2]

    palette_map = {s["index"]: _hex_to_rgb(s["hex"]) for s in plate["palette"]}
    reg_color = {r["id"]: palette_map[r["targetColorIndex"]] for r in plate["regions"]}

    paper = np.full((h, w, 3), _hex_to_rgb("#F7F3E9"), dtype=np.uint8)
    for rid, rgb in reg_color.items():
        paper[packed == rid] = rgb

    left_im = Image.alpha_composite(Image.fromarray(paper, mode="RGB").convert("RGBA"), ink_img)
    ldraw = ImageDraw.Draw(left_im)
    for r in plate["regions"]:
        lx = int(round(r["labelX"] * (w - 1)))
        ly = int(round(r["labelY"] * (h - 1)))
        ldraw.ellipse([(lx - 9, ly - 9), (lx + 9, ly + 9)], fill=(247, 243, 233, 225), outline=(28, 27, 25, 220))
        ldraw.text((lx - 4, ly - 6), str(r["targetColorIndex"]), fill=(28, 27, 25, 255))

    # Right panel: Dot-to-Dot underlay + Cubic Bezier curve + numbered dots & outward labels
    right_im = Image.alpha_composite(Image.new("RGBA", (w, h), (247, 243, 233, 255)), underlay_img)
    rdraw = ImageDraw.Draw(right_im)
    dots = data["dots"]
    n_dots = len(dots)
    for i, d in enumerate(dots):
        x0, y0 = d["x"] * w, d["y"] * h
        if "curveToNext" in d:
            nxt = dots[(i + 1) % n_dots]
            x3, y3 = nxt["x"] * w, nxt["y"] * h
            c = d["curveToNext"]
            x1, y1 = c["cp1x"] * w, c["cp1y"] * h
            x2, y2 = c["cp2x"] * w, c["cp2y"] * h
            pts = []
            for s in range(17):
                t = s / 16.0
                mt = 1.0 - t
                bx = mt**3 * x0 + 3 * mt**2 * t * x1 + 3 * mt * t**2 * x2 + t**3 * x3
                by = mt**3 * y0 + 3 * mt**2 * t * y1 + 3 * mt * t**2 * y2 + t**3 * y3
                pts.append((bx, by))
            rdraw.line(pts, fill=(194, 59, 43, 220), width=3)

    for d in dots:
        cx, cy = d["x"] * w, d["y"] * h
        rdraw.ellipse([(cx - 5, cy - 5), (cx + 5, cy + 5)], fill=(28, 27, 25, 255), outline=(247, 243, 233, 255), width=2)
        ang = math.radians(d["labelAngleDeg"])
        tx = cx + math.cos(ang) * 16 - 5
        ty = cy + math.sin(ang) * 16 - 6
        rdraw.text((tx, ty), str(d["number"]), fill=(29, 78, 137, 255))

    combined = Image.new("RGB", (w * 2 + 16, h), (36, 48, 44))
    combined.paste(left_im.convert("RGB"), (0, 0))
    combined.paste(right_im.convert("RGB"), (w + 16, 0))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    combined.save(out_path, format="PNG")
    print(f"[QA] Saved side-by-side Cat Coloring & Dot-to-Dot proof -> {out_path}")


def main() -> int:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_grid = sub.add_parser("grid")
    p_grid.add_argument("img")
    p_grid.add_argument("out")

    p_tgt = sub.add_parser("targets")
    p_tgt.add_argument("img")
    p_tgt.add_argument("targets_json")
    p_tgt.add_argument("out")

    p_cat = sub.add_parser("cat")
    p_cat.add_argument("puzzle_json")
    p_cat.add_argument("--public-dir", default="public")
    p_cat.add_argument("--out", required=True)

    args = parser.parse_args()
    if args.cmd == "grid":
        render_coordinate_grid(Path(args.img), Path(args.out))
    elif args.cmd == "targets":
        render_targets_proof(Path(args.img), Path(args.targets_json), Path(args.out))
    elif args.cmd == "cat":
        render_cat_proof(Path(args.puzzle_json), Path(args.public_dir), Path(args.out))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
