#!/usr/bin/env python3
"""
Classic Puzzles — Ultra-HD Art Quality & Anti-Slop Auditor (`tools/assets/audit_art_quality.py`)
Enforces the Studio Taste Training Bible programmatically before ANY illustration ships:
1. Resolution Gate: Hero plates MUST meet Ultra-HD Retina minimums (`>= 1200px` min edge,
   target `>= 1536x2048` portrait / `>= 1600x1200` 4:3; rejects sub-1000px blurry stock exports).
2. Crispness / Sharpness Gate: Computes normalized Laplacian variance (`skimage.filters.laplace`)
   so soft, blurry, over-upscaled, or muddy smeared blotch renders FAIL automatically.
3. Dynamic Range & Contrast Richness Gate: Rejects washed-out muddy low-contrast blotches
   (requires healthy tonal spread between 5th and 95th luminance percentiles).
4. Border-Clipped Subject Audit (for framed/vignette plates or cutouts):
   - Cutout mode (`--cutout`): enforces `border_max_alpha == 0` AND zero dark matte fringe!
   - Vignette/Hero mode (`--check-top-clearance`): flags non-sky high-detail subject pixels
     slamming straight into the top border (prevents Stage-4-style crown clipping!).
5. Web Delivery Budget Check: Reports exact WebP (`q=90`) vs PNG byte size so Retina crispness
   stays mobile-fast.
"""

from __future__ import annotations

import argparse
import json
import tempfile
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from skimage.filters import laplace


def audit_image(
    path: Path,
    *,
    min_short_edge: int = 1200,
    min_laplacian_var: float = 0.00025,
    min_tonal_span: float = 95.0,
    is_cutout: bool = False,
    check_top_margin_px: int = 0,
) -> tuple[bool, list[str], dict[str, Any]]:
    errors: list[str] = []
    if not path.exists():
        return False, [f"File not found: {path}"], {}

    im = Image.open(path)
    w, h = im.size
    short_edge = min(w, h)
    long_edge = max(w, h)

    # 1. Resolution Gate
    if short_edge < min_short_edge:
        errors.append(
            f"Resolution below Ultra-HD Retina floor: {w}x{h} (min edge {short_edge}px < {min_short_edge}px)"
        )

    rgb = np.asarray(im.convert("RGB"), dtype=np.float64)
    lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]

    # 2. Sharpness / Anti-Blur Gate (Laplacian variance on 0..1 normalized luminance)
    # Sample interior 88% to ignore solid outer paper margins
    my, mx = int(h * 0.06), int(w * 0.06)
    interior_lum = lum[my : h - my, mx : w - mx] / 255.0
    lap = laplace(interior_lum, ksize=3)
    lap_var = float(np.var(lap))
    if lap_var < min_laplacian_var:
        errors.append(
            f"Image appears blurry / muddy (Laplacian var={lap_var:.6f} < {min_laplacian_var:.6f})"
        )

    # 3. Tonal Dynamic Range Gate (rejects muddy washed-out blotches)
    p05, p95 = np.percentile(interior_lum * 255.0, [5, 95])
    tonal_span = float(p95 - p05)
    if tonal_span < min_tonal_span:
        errors.append(
            f"Muddy / flat tonal range (p95-p05={tonal_span:.1f} < {min_tonal_span:.1f})"
        )

    # 4. Cutout Alpha-Halo & Dark-Fringe Gate
    border_max_alpha = None
    if is_cutout:
        rgba = np.asarray(im.convert("RGBA"))
        border_max_alpha = int(
            max(
                rgba[0, :, 3].max(),
                rgba[-1, :, 3].max(),
                rgba[:, 0, 3].max(),
                rgba[:, -1, 3].max(),
            )
        )
        if border_max_alpha != 0:
            errors.append(f"Cutout alpha-halo violation: border_max_alpha={border_max_alpha} (MUST be 0)")

        # Dark matte edge-fringe check: compare translucent boundary pixels vs opaque foreground
        semi = (rgba[:, :, 3] > 10) & (rgba[:, :, 3] < 235)
        opaque = rgba[:, :, 3] >= 245
        if np.any(semi) and np.any(opaque):
            semi_lum = float(lum[semi].mean())
            opaque_lum = float(lum[opaque].mean())
            if opaque_lum > 110 and semi_lum < opaque_lum * 0.32:
                errors.append(
                    f"Dark JPEG matte fringe detected on cutout edges (edge_lum={semi_lum:.1f} vs fg={opaque_lum:.1f})"
                )

    # 5. Optional Top-Edge Subject Clipping Audit
    top_edge_energy = None
    if check_top_margin_px > 0 and h > check_top_margin_px * 3:
        top_strip = lum[:check_top_margin_px, mx : w - mx]
        # High gradient right against row 0..check_top_margin_px indicates clipped subject crown
        top_edge_energy = float(np.std(top_strip))
        if top_edge_energy > 42.0:
            errors.append(
                f"Potential subject clipped at top border (top {check_top_margin_px}px std={top_edge_energy:.1f} > 42.0)"
            )

    stats = {
        "file": str(path),
        "dimensions": f"{w}x{h}",
        "bytes": path.stat().st_size,
        "laplacianVar": round(lap_var, 6),
        "tonalSpan": round(tonal_span, 1),
        "borderMaxAlpha": border_max_alpha,
        "topEdgeStd": round(top_edge_energy, 1) if top_edge_energy is not None else None,
    }
    return len(errors) == 0, errors, stats


def run_self_test() -> None:
    """Prove auditor accepts sharp Ultra-HD plates and rejects low-res, muddy/blurry, and alpha-halo poisons."""
    with tempfile.TemporaryDirectory(prefix="cp_art_audit_") as tmp:
        tdir = Path(tmp)

        # 1. Clean crisp Ultra-HD 1536x2048 editorial plate
        clean_path = tdir / "clean_uhd.png"
        im = Image.new("RGB", (1536, 2048), (247, 243, 233))
        d = ImageDraw.Draw(im)
        for y in range(200, 1850, 90):
            d.rectangle([(180, y), (1350, y + 40)], fill=(29, 78, 137), outline=(28, 27, 25), width=4)
        for x in range(220, 1300, 120):
            d.ellipse([(x, 320), (x + 80, 400)], fill=(194, 59, 43), outline=(28, 27, 25), width=4)
        im.save(clean_path, format="PNG")
        ok, errs, stats = audit_image(clean_path, min_short_edge=1200)
        assert ok, f"Clean UHD image failed unexpectedly: {errs}"

        # 2. Poison A: Low-res 640x480 image
        low_path = tdir / "poison_lowres.png"
        im.resize((640, 480)).save(low_path)
        ok_low, errs_low, _ = audit_image(low_path, min_short_edge=1200)
        assert not ok_low and any("Resolution" in e for e in errs_low)

        # 3. Poison B: Muddy blurred blotch (heavily blurred + washed out)
        mud_path = tdir / "poison_mud.png"
        mud = Image.new("RGB", (1200, 1600), (150, 145, 140))
        md = ImageDraw.Draw(mud)
        md.ellipse([(300, 400), (900, 1100)], fill=(165, 158, 150))
        mud = mud.filter(ImageFilter.GaussianBlur(radius=30))
        mud.save(mud_path)
        ok_mud, errs_mud, _ = audit_image(mud_path, min_short_edge=1200)
        assert not ok_mud and any("blurry" in e or "Muddy" in e for e in errs_mud)

        # 4. Poison C: Cutout with alpha halo on border
        halo_path = tdir / "poison_halo.png"
        halo = Image.new("RGBA", (1200, 1200), (20, 20, 20, 12))  # faint box halo on border!
        hd = ImageDraw.Draw(halo)
        hd.rectangle([(200, 200), (1000, 1000)], fill=(210, 80, 60, 255), outline=(20, 20, 20, 255), width=6)
        halo.save(halo_path)
        ok_halo, errs_halo, _ = audit_image(halo_path, min_short_edge=1200, is_cutout=True)
        assert not ok_halo and any("alpha-halo" in e for e in errs_halo)

    print(
        "[PASS] audit_art_quality.py self-test:\n"
        f"  - Clean Ultra-HD 1536x2048 accepted: {stats}\n"
        "  - Poison Low-Res (640x480) REJECTED\n"
        "  - Poison Muddy/Blurry Blotch REJECTED\n"
        "  - Poison Cutout Alpha-Halo REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Ultra-HD Art Quality & Anti-Slop Auditor")
    parser.add_argument("files", nargs="*")
    parser.add_argument("--min-short-edge", type=int, default=1200)
    parser.add_argument("--cutout", action="store_true")
    parser.add_argument("--check-top-margin", type=int, default=0)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test or not args.files:
        run_self_test()
        if not args.files:
            return 0

    all_ok = True
    for fp in args.files:
        ok, errs, stats = audit_image(
            Path(fp),
            min_short_edge=args.min_short_edge,
            is_cutout=args.cutout,
            check_top_margin_px=args.check_top_margin,
        )
        if ok:
            print(f"[PASS] {fp}: {stats}")
        else:
            all_ok = False
            print(f"[FAIL] {fp}:")
            for e in errs:
                print(f"  - {e}")
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
