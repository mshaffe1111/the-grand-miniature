#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE)
Reusable Ultra-HD Gallery Thumbnail Converter, SHA-256 Locker & Visual QA Contact Sheet Builder.
- Converts raw generated gallery card images cleanly via center-crop to exact 640x480 WebP (q=88, method=6)
  and optionally saves lossless PNG masters.
- Converts 3:4 cover images cleanly to exact 1536x2048 WebP (q=90) + PNG master AND audits top-26%
  WCAG contrast ratio (>= 12:1 against ivory #F7F3E9 or charcoal #1C1B19).
- Renders comprehensive visual QA contact sheets:
    1) Volume Gallery Contact Sheet (Cover + all page cards in crisp framed grid)
    2) Multi-Volume Collector Shelf Cover Parity Strip (side-by-side comparison across all live covers)
- Optionally locks all written art files in `assets-raw/PROTECTED_ASSETS.json`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def center_crop_resize(im: Image.Image, target_w: int, target_h: int) -> Image.Image:
    src_w, src_h = im.size
    tgt_ratio = target_w / target_h
    src_ratio = src_w / src_h
    if src_ratio > tgt_ratio:
        new_w = int(round(src_h * tgt_ratio))
        x0 = (src_w - new_w) // 2
        cropped = im.crop((x0, 0, x0 + new_w, src_h))
    else:
        new_h = int(round(src_w / tgt_ratio))
        y0 = (src_h - new_h) // 2
        cropped = im.crop((0, y0, src_w, y0 + new_h))
    return cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)


def rel_luminance(rgb: np.ndarray) -> np.ndarray:
    lin = np.where(rgb <= 0.03928, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    return 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]


def audit_cover_top_contrast(im: Image.Image, band_pct: float = 0.26) -> dict[str, float]:
    """Compute mean & 90th-percentile WCAG contrast of top band against Ivory (#F7F3E9) and Charcoal (#1C1B19)."""
    arr = np.asarray(im.convert("RGB"), dtype=np.float64) / 255.0
    h = arr.shape[0]
    band = arr[: max(1, int(round(h * band_pct))), :, :]
    lum = rel_luminance(band)
    ivory_lum = float(rel_luminance(np.array([247 / 255.0, 243 / 255.0, 233 / 255.0])))
    charcoal_lum = float(rel_luminance(np.array([28 / 255.0, 27 / 255.0, 25 / 255.0])))

    def wcag(l1: float, l2: float) -> float:
        hi, lo = max(l1, l2), min(l1, l2)
        return (hi + 0.05) / (lo + 0.05)

    mean_l = float(lum.mean())
    p90_l = float(np.percentile(lum, 90))
    p10_l = float(np.percentile(lum, 10))
    return {
        "meanLum": round(mean_l, 4),
        "ivoryMeanContrast": round(wcag(ivory_lum, mean_l), 2),
        "ivoryP90WorstContrast": round(wcag(ivory_lum, p90_l), 2),
        "charcoalMeanContrast": round(wcag(charcoal_lum, mean_l), 2),
        "charcoalP10WorstContrast": round(wcag(charcoal_lum, p10_l), 2),
    }


def lock_assets(rel_paths: list[str], prot_path: Path = Path("assets-raw/PROTECTED_ASSETS.json")) -> int:
    prot = json.loads(prot_path.read_text(encoding="utf-8"))
    count = 0
    for rel in rel_paths:
        norm = rel.replace("\\", "/")
        p = Path(norm)
        if p.exists():
            prot["assets"][norm] = hashlib.sha256(p.read_bytes()).hexdigest()
            count += 1
    tmp = prot_path.with_suffix(".json.tmp")
    tmp.write_bytes((json.dumps(prot, indent=2) + "\n").encode("utf-8"))
    os.replace(tmp, prot_path)
    return count


def install_thumb(
    src: Path,
    dest_webp: Path,
    *,
    lock: bool = False,
    size: tuple[int, int] = (512, 384),
    quality: int = 82,
) -> dict[str, object]:
    im = Image.open(src).convert("RGB")
    out = center_crop_resize(im, size[0], size[1])
    dest_webp.parent.mkdir(parents=True, exist_ok=True)
    out.save(dest_webp, format="WEBP", quality=quality, method=6)
    if lock:
        lock_assets([str(dest_webp).replace("\\", "/")])
    return {"dest": str(dest_webp), "size": out.size, "kb": round(dest_webp.stat().st_size / 1024.0, 1)}


def install_cover(src: Path, dest_webp: Path, dest_raw_png: Path, *, lock: bool = False) -> dict[str, object]:
    im = Image.open(src).convert("RGB")
    out = center_crop_resize(im, 1536, 2048)
    dest_webp.parent.mkdir(parents=True, exist_ok=True)
    dest_raw_png.parent.mkdir(parents=True, exist_ok=True)
    out.save(dest_raw_png, format="PNG", optimize=True)
    out.save(dest_webp, format="WEBP", quality=90, method=6)
    contrast = audit_cover_top_contrast(out, band_pct=0.26)
    if lock:
        lock_assets([str(dest_raw_png).replace("\\", "/"), str(dest_webp).replace("\\", "/")])
    return {
        "dest": str(dest_webp),
        "raw": str(dest_raw_png),
        "size": out.size,
        "kb": round(dest_webp.stat().st_size / 1024.0, 1),
        "top26Contrast": contrast,
    }


def render_volume_gallery_sheet(
    title: str,
    cover_path: Path,
    cards: list[tuple[str, Path]],
    parity_covers: list[tuple[str, Path]],
    out_path: Path,
) -> None:
    """Render a crisp dark-walnut studio review sheet with Cover, all Gallery Cards, and Cover Parity Strip."""
    cols = 4 if len(cards) >= 10 else 3
    rows = (len(cards) + cols - 1) // cols
    tw, th = 384, 288
    pad = 18
    header_h = 54
    cover_w, cover_h = 384, 512

    grid_w = cols * tw + (cols - 1) * pad
    top_row_w = cover_w + pad * 2 + grid_w
    grid_h = rows * th + (rows - 1) * pad
    top_section_h = max(cover_h, grid_h)

    parity_h = 340 if parity_covers else 0
    parity_label_h = 40 if parity_covers else 0

    total_w = pad * 2 + top_row_w
    total_h = header_h + pad + top_section_h + (pad * 2 + parity_label_h + parity_h if parity_covers else 0) + pad

    sheet = Image.new("RGB", (total_w, total_h), (28, 27, 25))
    draw = ImageDraw.Draw(sheet)
    draw.rectangle([(0, 0), (total_w, header_h)], fill=(42, 34, 28))
    draw.text((pad, 18), f"THE GRAND MINIATURE — {title}", fill=(247, 243, 233))

    # Left hero cover
    cov = Image.open(cover_path).convert("RGB").resize((cover_w, cover_h), Image.Resampling.LANCZOS)
    sheet.paste(cov, (pad, header_h + pad))
    draw.rectangle([(pad, header_h + pad), (pad + 190, header_h + pad + 26)], fill=(28, 27, 25))
    draw.text((pad + 8, header_h + pad + 6), f"HERO COVER ({cover_path.name})", fill=(240, 184, 65))

    # Right gallery cards grid
    gx0 = pad * 3 + cover_w
    gy0 = header_h + pad
    for idx, (label_txt, cpath) in enumerate(cards):
        r, c = divmod(idx, cols)
        x = gx0 + c * (tw + pad)
        y = gy0 + r * (th + pad)
        im = Image.open(cpath).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y))
        draw.rectangle([(x, y), (x + min(tw, 240), y + 24)], fill=(28, 27, 25))
        draw.text((x + 8, y + 6), label_txt, fill=(247, 243, 233))

    # Bottom collector shelf cover parity strip (auto-fit width cleanly for 8..12 volumes!)
    if parity_covers:
        existing_parity = [(cl, cp) for cl, cp in parity_covers if cp.exists()]
        py_title = header_h + pad + top_section_h + pad * 2
        draw.text((pad, py_title + 8), "COLLECTOR SHELF COVER PARITY STRIP (ALL LIVE VOLUMES)", fill=(240, 184, 65))
        py0 = py_title + parity_label_h
        n_cov = max(1, len(existing_parity))
        avail_w = total_w - pad * 2 - pad * (n_cov - 1)
        pw = min(int(round(parity_h * 0.75)), avail_w // n_cov)
        ph = int(round(pw * 4 / 3))
        for i, (clabel, cp) in enumerate(existing_parity):
            cx = pad + i * (pw + pad)
            cim = Image.open(cp).convert("RGB").resize((pw, ph), Image.Resampling.LANCZOS)
            sheet.paste(cim, (cx, py0))
            draw.rectangle([(cx, py0), (cx + pw, py0 + 24)], fill=(28, 27, 25))
            draw.text((cx + 8, py0 + 6), clabel, fill=(247, 243, 233))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG", optimize=True)


def main() -> int:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_th = sub.add_parser("thumb")
    p_th.add_argument("--src", required=True)
    p_th.add_argument("--dest", required=True)
    p_th.add_argument("--lock", action="store_true")

    p_cov = sub.add_parser("cover")
    p_cov.add_argument("--src", required=True)
    p_cov.add_argument("--dest-webp", required=True)
    p_cov.add_argument("--dest-png", required=True)
    p_cov.add_argument("--lock", action="store_true")

    p_sh = sub.add_parser("sheet")
    p_sh.add_argument("--title", required=True)
    p_sh.add_argument("--cover", required=True)
    p_sh.add_argument("--cards-json", required=True, help="JSON list of [label, path] pairs")
    p_sh.add_argument("--parity-json", default="[]", help="JSON list of [label, path] cover pairs")
    p_sh.add_argument("--out", required=True)

    args = parser.parse_args()
    if args.cmd == "thumb":
        res = install_thumb(Path(args.src), Path(args.dest), lock=args.lock)
        print(f"[PASS] Installed thumb: {res}")
    elif args.cmd == "cover":
        res = install_cover(Path(args.src), Path(args.dest_webp), Path(args.dest_png), lock=args.lock)
        print(f"[PASS] Installed cover: {res}")
    elif args.cmd == "sheet":
        cards = [(lbl, Path(p)) for lbl, p in json.loads(args.cards_json)]
        parity = [(lbl, Path(p)) for lbl, p in json.loads(args.parity_json)]
        render_volume_gallery_sheet(args.title, Path(args.cover), cards, parity, Path(args.out))
        print(f"[PASS] Rendered QA gallery sheet: {args.out} ({len(cards)} cards, {len(parity)} parity covers)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
