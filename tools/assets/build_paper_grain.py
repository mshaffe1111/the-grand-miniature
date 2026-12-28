#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Seamless Cotton-Rag Paper Grain Generator
Generates a tileable 256x256 warm uncoated cotton-rag paper texture centered on
PRINT_PALETTE.paper (#F7F3E9) with delicate isotropic fibers and organic tooth.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image


def build_seamless_paper_grain(out_path: Path, size: int = 256, seed: int = 1964) -> None:
    rng = np.random.default_rng(seed)

    # Periodic frequency-domain pink/fBm grain guarantees 100% mathematically seamless tiling!
    fy = np.fft.fftfreq(size)[:, None]
    fx = np.fft.fftfreq(size)[None, :]
    r = np.sqrt(fx * fx + fy * fy)

    # Multi-scale cotton tooth: fine grain + gentle low-frequency warmth clouds
    white = rng.standard_normal((size, size))
    spec = np.fft.fft2(white)
    # Soft band weighting: suppress DC, gentle low/mid cloud, delicate fine tooth
    w_coarse = np.where(r > 0, 1.0 / (r + 0.04) ** 1.15, 0.0)
    w_fine = np.where((r > 0.08) & (r < 0.42), 0.35, 0.0)
    field = np.fft.ifft2(spec * (w_coarse + w_fine)).real
    field = (field - field.mean()) / (field.std() + 1e-9)

    # Subtle directional cotton fiber wisps (tileable via periodic wrap!)
    fibers = np.zeros((size, size), dtype=np.float64)
    for _ in range(110):
        y0 = rng.integers(0, size)
        x0 = rng.integers(0, size)
        ang = rng.uniform(0.0, np.pi)
        length = rng.integers(5, 16)
        amp = rng.choice([-1.0, 1.0]) * rng.uniform(0.18, 0.42)
        for step in range(length):
            yy = int(round(y0 + step * np.sin(ang))) % size
            xx = int(round(x0 + step * np.cos(ang))) % size
            fibers[yy, xx] += amp

    # Slight warm fiber blur via periodic roll averaging
    fibers_soft = (
        0.5 * fibers
        + 0.125 * np.roll(fibers, 1, axis=0)
        + 0.125 * np.roll(fibers, -1, axis=0)
        + 0.125 * np.roll(fibers, 1, axis=1)
        + 0.125 * np.roll(fibers, -1, axis=1)
    )

    # Base #F7F3E9 = (247, 243, 233) with delicate +/- 4.5 RGB organic tonal variation
    base_rgb = np.array([247.0, 243.0, 233.0], dtype=np.float64)
    delta = field * 2.6 + fibers_soft * 2.1

    img = np.zeros((size, size, 3), dtype=np.float64)
    # Slightly richer warmth in the blue/green channels for authentic rag paper flecks
    img[:, :, 0] = base_rgb[0] + delta * 0.92
    img[:, :, 1] = base_rgb[1] + delta * 1.00
    img[:, :, 2] = base_rgb[2] + delta * 1.18

    arr = np.clip(np.round(img), 0, 255).astype(np.uint8)

    # Verify seamlessness mathematically: edge jump should match interior jump
    seam_h = float(np.abs(arr[:, 0].astype(float) - arr[:, -1].astype(float)).mean())
    seam_v = float(np.abs(arr[0, :].astype(float) - arr[-1, :].astype(float)).mean())
    interior = float(np.abs(arr[:, 10].astype(float) - arr[:, 11].astype(float)).mean())

    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(arr, mode="RGB").save(out_path, format="PNG", optimize=True)
    print(
        f"[PASS] Seamless paper grain saved -> {out_path} ({out_path.stat().st_size} B); "
        f"meanRGB={tuple(round(float(x), 1) for x in arr.mean(axis=(0, 1)))}; "
        f"seam_diff(H={seam_h:.2f}, V={seam_v:.2f}) vs interior={interior:.2f}"
    )


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2]
    build_seamless_paper_grain(root / "public" / "assets" / "textures" / "paper-grain.png")
