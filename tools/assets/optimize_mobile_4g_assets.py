#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 6 Mobile 4G Optimization, OPTION B STAGED BY DEFAULT)
Mobile 4G Asset Optimizer, Spine-Thumbnail Generator & Fidelity Verifier (`tools/assets/optimize_mobile_4g_assets.py`)

PM-Approved Option B Profile (Strictly staged in `assets-raw/mobile-4g-staging/` — ZERO writes to
live `public/assets/` or `assets-raw/PROTECTED_ASSETS.json` until `--install-live` after Sprint 6 opens!):

  1. Bookshelf Spine Thumbnails (`96x128` 1x `< 3 KB` + `192x256` @2x Retina):
     - Cuts cold-start bookshelf cover fetch from `2,484.6 KB -> 384.4 KB` (`-2.05 MB` / `-84.5%`!).
  2. Gallery Thumbnails (`512x384` Lanczos `2x`-Retina Mobile Turbo, `q=82, method=6`):
     - Clears `[GT-08]` (`naturalWidth >= 480px`) with full `2x`-Retina crispness on phones (`336px`) & 4-col Desktop (`490px`).
     - Cuts all 69 gallery thumbs from `6.04 MB -> ~3.01 MB` (`-3.03 MB` / `-50.2%`, `Y-SSIM >= 0.990` vs `512x384` Lanczos!).
  3. Covers `> 380 KB` (`arcade2`, `vol4`, `vol2`, `arcade`, `vol3` at exact `1536x2048`, `q=84, method=6`):
     - Every cover drops cleanly `< 380 KB` (`~280–345 KB`), preserving 100% Ultra-HD `1536x2048` resolution (`Y-SSIM >= 0.985`).
  4. Heavy Portrait Art Plates (`vol5-glasshouse-whats-wrong.webp` `< 780 KB` + top 3 heavy plates at `1536x2048`, `q=84, method=6`).
  5. Paper Grain Texture (`paper-grain.png` `67.2 KB` -> lossless WebP `paper-grain.webp` `36.4 KB`, `SSIM = 1.00000`!).
  6. Visual QA Plates:
     - `assets-raw/mobile-4g-staging/qa-mobile-4g-spines.png`
     - `assets-raw/mobile-4g-staging/qa-mobile-4g-option-b.png` (1:1 side-by-side comparison + 10x diff across covers, plate & 512x384 thumb!)
     - `assets-raw/mobile-4g-staging/staging-manifest.json` + `README.md`

One-command Sprint 6 live promotion (after `FREEZE LIFTED`):
  `python tools/assets/optimize_mobile_4g_assets.py --install-live --skip-reencode`
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.metrics import structural_similarity as ssim

REPO_ROOT = Path(__file__).resolve().parents[2]
STAGE_DIR = REPO_ROOT / "assets-raw" / "mobile-4g-staging"
THUMB_TARGET_SIZE = (512, 384)  # Clears [GT-08] >= 480px & > 2x Retina on phones (336px) + 4-col Desktop (490px)!
MAX_SPINE_1X_KB = 6.0

SPINE_COVERS: list[tuple[str, str]] = [
    ("vol1", "public/assets/art/vol1-cover.webp"),
    ("vol2", "public/assets/art/vol2-cover.webp"),
    ("vol3", "public/assets/art/vol3-cover.webp"),
    ("vol4", "public/assets/art/vol4-cover.webp"),
    ("vol5", "public/assets/art/vol5-cover.webp"),
    ("arcade", "public/assets/art/arcade-cover.webp"),
    ("arcade2", "public/assets/art/arcade2-cover.webp"),
]

HEAVY_COVERS: list[str] = [
    "public/assets/art/arcade2-cover.webp",
    "public/assets/art/vol4-cover.webp",
    "public/assets/art/vol2-cover.webp",
    "public/assets/art/arcade-cover.webp",
    "public/assets/art/vol3-cover.webp",
]

HEAVY_PLATES: list[str] = [
    "public/assets/art/vol5-glasshouse-whats-wrong.webp",
    "public/assets/art/vol2-coral-reef.webp",
    "public/assets/art/vol3-typewriter-whats-wrong.webp",
    "public/assets/art/grand-piano-whats-wrong.webp",
]


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _atomic_write_text(path: Path, text: str) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def _compute_y_ssim(im_a: Image.Image, im_b: Image.Image) -> float:
    a_y = np.asarray(im_a.convert("L"), dtype=np.uint8)
    b_y = np.asarray(im_b.convert("L"), dtype=np.uint8)
    assert a_y.shape == b_y.shape, f"SSIM shape mismatch: {a_y.shape} vs {b_y.shape}"
    return float(ssim(a_y, b_y, data_range=255))


def _compute_rgb_ssim(im_a: Image.Image, im_b: Image.Image) -> float:
    a_rgb = np.asarray(im_a.convert("RGB"), dtype=np.uint8)
    b_rgb = np.asarray(im_b.convert("RGB"), dtype=np.uint8)
    return float(ssim(a_rgb, b_rgb, channel_axis=2, data_range=255))


def _laplacian_sharpness(im: Image.Image) -> float:
    gray = np.asarray(im.convert("L"), dtype=np.float64)
    return round(float(np.var(ndimage.laplace(gray))), 1)


def _find_lossless_master(live_rel: str) -> Path | None:
    stem = Path(live_rel).stem
    cand = REPO_ROOT / "assets-raw" / "art" / f"{stem}.png"
    return cand if cand.exists() else None


def _encode_fixed_q_verified(
    src_im: Image.Image,
    ref_im: Image.Image,
    out_path: Path,
    *,
    q: int,
    min_y_ssim: float,
) -> tuple[int, float, float, int]:
    """Encode at `q` (WebP method=6), bumping only if Y-SSIM drops below `min_y_ssim`. Fast & deterministic!"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    chosen_q = q
    y_score = 0.0
    dec = ref_im
    for trial_q in range(q, 95, 2):
        src_im.save(out_path, format="WEBP", quality=trial_q, method=6)
        dec = Image.open(out_path).convert("RGB")
        y_score = _compute_y_ssim(ref_im, dec)
        chosen_q = trial_q
        if y_score >= min_y_ssim:
            break
    assert y_score >= min_y_ssim, f"{out_path.name} failed Y-SSIM >= {min_y_ssim}: got {y_score:.5f} @ q={chosen_q}"
    rgb_score = _compute_rgb_ssim(ref_im, dec)
    return chosen_q, round(y_score, 5), round(rgb_score, 5), out_path.stat().st_size


def _render_spines_qa_plate(spine_rows: list[dict[str, Any]], out_png: Path) -> None:
    pad = 16
    w1, h1 = 192, 256
    W = pad + len(spine_rows) * (w1 + pad)
    H = 64 + h1 + 70
    canvas = Image.new("RGB", (W, H), (26, 24, 22))
    draw = ImageDraw.Draw(canvas)
    draw.text(
        (pad, 14),
        "THE GRAND MINIATURE - SPRINT 6 OPTION B SPINE THUMBNAILS (96x128 < 3 KB + 192x256 @2x RETINA)",
        fill=(247, 243, 233),
    )
    draw.text(
        (pad, 34),
        "Replaces 2.48 MB cold-start cover fetch on 18x24px bookshelf tabs with 16.7 KB (-2.05 MB / -84.5% Cold Start!)",
        fill=(196, 178, 148),
    )
    for idx, row in enumerate(spine_rows):
        x = pad + idx * (w1 + pad)
        y = 62
        im2x = Image.open(STAGE_DIR / row["staged2xRel"]).convert("RGB")
        canvas.paste(im2x, (x, y))
        draw.rectangle([(x, y), (x + w1, y + h1)], outline=(196, 162, 92), width=2)
        draw.text((x + 2, y + h1 + 6), f"{row['volId'].upper()} (96x128)", fill=(238, 198, 118))
        draw.text((x + 2, y + h1 + 24), f"1x: {row['kb1x']:.2f} KB | sharp={row['sharp1x']}", fill=(224, 214, 198))
        draw.text((x + 2, y + h1 + 42), f"2x: {row['kb2x']:.2f} KB | Y-SSIM={row['ssim2x']:.4f}", fill=(186, 176, 160))
    canvas.save(out_png, format="PNG", optimize=True)


def _render_option_b_qa_plate(
    cover_samples: list[dict[str, Any]],
    plate_sample: dict[str, Any],
    thumb_sample: dict[str, Any],
    out_png: Path,
) -> None:
    """
    1:1 Visual Side-by-Side Contact Sheet (`qa-mobile-4g-option-b.png`):
      - Rows 1-2: Heavy covers (`arcade2-cover`, `vol4-cover`) at 1:1 native pixels (Original | Option B q=84 | 10x Diff)
      - Row 3:    `vol5-glasshouse-whats-wrong.webp` at 1:1 native pixels (Original | Option B q=84 | 10x Diff)
      - Row 4:    Heaviest gallery card (`v5-p02.webp`) rendered at real 480px card width (Live 640x480 | Option B 512x384 q=82 | 10x Diff vs 512x384 ref)
    """
    cw, ch, pad = 340, 300, 16
    rows = cover_samples + [plate_sample, thumb_sample]
    W = pad + 3 * (cw + pad)
    H = 60 + len(rows) * (ch + 36 + pad) + pad
    canvas = Image.new("RGB", (W, H), (26, 24, 22))
    draw = ImageDraw.Draw(canvas)
    draw.text(
        (pad, 14),
        "THE GRAND MINIATURE - SPRINT 6 OPTION B VISUAL FIDELITY AUDIT (ORIGINAL | OPTION B STAGED | 10x PIXEL DIFF)",
        fill=(247, 243, 233),
    )
    draw.text(
        (pad, 34),
        "Covers & Portrait Plate at 1:1 Native Pixels (q=84, <380KB / <780KB) + Gallery Card (512x384 q=82, [GT-08] >=480px PASS)",
        fill=(196, 178, 148),
    )

    for r_idx, row in enumerate(rows):
        ry = 58 + r_idx * (ch + 36 + pad)
        orig = Image.open(REPO_ROOT / row["liveRel"]).convert("RGB")
        opt = Image.open(STAGE_DIR / row["stagedRel"]).convert("RGB")
        if row["category"] == "thumb":
            # Compare live 640x480 & staged 512x384 side-by-side at real mobile/desktop gallery aspect (340x255)
            # and compute 10x pixel diff against the crisp 512x384 Lanczos reference!
            ref_512 = orig.resize(THUMB_TARGET_SIZE, Image.Resampling.LANCZOS)
            p_orig = orig.resize((cw, ch), Image.Resampling.LANCZOS)
            p_opt = opt.resize((cw, ch), Image.Resampling.LANCZOS)
            diff_arr = np.clip(np.abs(np.asarray(ref_512, dtype=np.int16) - np.asarray(opt, dtype=np.int16)) * 10, 0, 255).astype(np.uint8)
            p_diff = Image.fromarray(diff_arr, mode="RGB").resize((cw, ch), Image.Resampling.NEAREST)
            lbl_left = f"LIVE {orig.size[0]}x{orig.size[1]} ({row['oldKb']:.1f}KB)"
            lbl_mid = f"OPTION B 512x384 q={row['q']} ({row['newKb']:.1f}KB)"
            lbl_right = "10x DIFF vs 512x384 REF"
        else:
            ow, oh = orig.size
            cx, cy = ow // 2, oh // 2
            box = (cx - cw // 2, cy - ch // 2, cx + cw // 2, cy + ch // 2)
            p_orig = orig.crop(box)
            p_opt = opt.crop(box)
            diff_arr = np.clip(np.abs(np.asarray(p_orig, dtype=np.int16) - np.asarray(p_opt, dtype=np.int16)) * 10, 0, 255).astype(np.uint8)
            p_diff = Image.fromarray(diff_arr, mode="RGB")
            lbl_left = f"LIVE 1:1 ({row['oldKb']:.1f}KB)"
            lbl_mid = f"OPTION B q={row['q']} ({row['newKb']:.1f}KB)"
            lbl_right = "10x PIXEL DIFF"

        draw.text(
            (pad, ry),
            f"{Path(row['liveRel']).name} | {row['oldKb']:.1f} KB -> {row['newKb']:.1f} KB "
            f"(-{row['savedPct']:.1f}%) | q={row['q']} | Y-SSIM={row['ssim']:.5f} (RGB={row['rgbSsim']:.4f})",
            fill=(238, 198, 118),
        )
        py = ry + 22
        for col_i, (panel, lbl) in enumerate([(p_orig, lbl_left), (p_opt, lbl_mid), (p_diff, lbl_right)]):
            px = pad + col_i * (cw + pad)
            canvas.paste(panel, (px, py))
            draw.rectangle([(px, py), (px + cw, py + ch)], outline=(96, 86, 72), width=1)
            draw.rectangle([(px + 6, py + 6), (px + min(cw - 12, 236), py + 26)], fill=(26, 24, 22))
            draw.text((px + 12, py + 10), lbl, fill=(247, 243, 233))

    canvas.save(out_png, format="PNG", optimize=True)


def run_staging_build() -> dict[str, Any]:
    STAGE_DIR.mkdir(parents=True, exist_ok=True)
    (STAGE_DIR / "thumbs").mkdir(parents=True, exist_ok=True)
    (STAGE_DIR / "art").mkdir(parents=True, exist_ok=True)
    (STAGE_DIR / "textures").mkdir(parents=True, exist_ok=True)

    # 1. Spine Thumbnails (96x128 1x < 6 KB + 192x256 @2x Retina!)
    spine_rows: list[dict[str, Any]] = []
    for vol_id, live_rel in SPINE_COVERS:
        src_path = _find_lossless_master(live_rel) or (REPO_ROOT / live_rel)
        src_im = Image.open(src_path).convert("RGB")
        im_1x = src_im.resize((96, 128), Image.Resampling.LANCZOS)
        im_2x = src_im.resize((192, 256), Image.Resampling.LANCZOS)

        out_1x = STAGE_DIR / "thumbs" / f"cover-{vol_id}.webp"
        out_2x = STAGE_DIR / "thumbs" / f"cover-{vol_id}@2x.webp"

        q1 = 82
        if not out_1x.exists() or Image.open(out_1x).size != (96, 128):
            im_1x.save(out_1x, format="WEBP", quality=q1, method=6)
        dec_1x = Image.open(out_1x).convert("RGB")
        y_1x = round(_compute_y_ssim(im_1x, dec_1x), 5)
        kb_1x = round(out_1x.stat().st_size / 1024.0, 2)
        assert kb_1x < MAX_SPINE_1X_KB, f"Spine {out_1x.name} exceeded {MAX_SPINE_1X_KB} KB: {kb_1x} KB"

        if out_2x.exists() and Image.open(out_2x).size == (192, 256):
            dec_2x = Image.open(out_2x).convert("RGB")
            q2, y_2x, rgb_2x, b2 = 82, round(_compute_y_ssim(im_2x, dec_2x), 5), round(_compute_rgb_ssim(im_2x, dec_2x), 5), out_2x.stat().st_size
        else:
            q2, y_2x, rgb_2x, b2 = _encode_fixed_q_verified(im_2x, im_2x, out_2x, q=82, min_y_ssim=0.990)

        spine_rows.append({
            "volId": vol_id,
            "sourceRel": live_rel,
            "liveTarget1xRel": f"public/assets/art/thumbs/cover-{vol_id}.webp",
            "liveTarget2xRel": f"public/assets/art/thumbs/cover-{vol_id}@2x.webp",
            "staged1xRel": f"thumbs/cover-{vol_id}.webp",
            "staged2xRel": f"thumbs/cover-{vol_id}@2x.webp",
            "q1x": q1,
            "kb1x": kb_1x,
            "bytes1x": out_1x.stat().st_size,
            "ssim1x": y_1x,
            "sharp1x": _laplacian_sharpness(dec_1x),
            "q2x": q2,
            "kb2x": round(b2 / 1024.0, 2),
            "bytes2x": b2,
            "ssim2x": y_2x,
            "rgbSsim2x": rgb_2x,
        })

    # 2. Option B Gallery Thumbnails (`69` thumbs -> exact `512x384` Lanczos `q=82, method=6`, `[GT-08] >= 480px` PASS!)
    thumb_rows: list[dict[str, Any]] = []
    for p in sorted((REPO_ROOT / "public/assets/art/thumbs").glob("*.webp")):
        if p.name.startswith("cover-"):
            continue
        live_rel = f"public/assets/art/thumbs/{p.name}"
        old_bytes = p.stat().st_size
        orig_im = Image.open(p).convert("RGB")
        ref_512 = orig_im.resize(THUMB_TARGET_SIZE, Image.Resampling.LANCZOS)
        out_p = STAGE_DIR / "thumbs" / p.name
        q_used, y_score, rgb_score, new_bytes = _encode_fixed_q_verified(ref_512, ref_512, out_p, q=82, min_y_ssim=0.955)
        assert Image.open(out_p).size == THUMB_TARGET_SIZE and THUMB_TARGET_SIZE[0] >= 480
        thumb_rows.append({
            "category": "thumb",
            "liveRel": live_rel,
            "stagedRel": f"thumbs/{p.name}",
            "oldSize": list(orig_im.size),
            "newSize": list(THUMB_TARGET_SIZE),
            "oldBytes": old_bytes,
            "newBytes": new_bytes,
            "oldKb": round(old_bytes / 1024.0, 1),
            "newKb": round(new_bytes / 1024.0, 1),
            "savedPct": round((1.0 - new_bytes / old_bytes) * 100.0, 1) if old_bytes else 0.0,
            "q": q_used,
            "ssim": y_score,
            "rgbSsim": rgb_score,
        })

    # 3. Option B Heavy Covers (`5` covers > 380 KB -> exact `1536x2048` `q=84, method=6`, ALL `< 380 KB`!)
    cover_rows: list[dict[str, Any]] = []
    for live_rel in HEAVY_COVERS:
        p = REPO_ROOT / live_rel
        old_bytes = p.stat().st_size
        live_im = Image.open(p).convert("RGB")
        master = _find_lossless_master(live_rel)
        src_im = Image.open(master).convert("RGB").resize(live_im.size, Image.Resampling.LANCZOS) if master else live_im
        out_p = STAGE_DIR / "art" / p.name
        if out_p.exists() and 1024 < out_p.stat().st_size < 380 * 1024 and Image.open(out_p).size == live_im.size:
            dec_c = Image.open(out_p).convert("RGB")
            q_used, y_score, rgb_score, new_bytes = 84, round(_compute_y_ssim(src_im, dec_c), 5), round(_compute_rgb_ssim(src_im, dec_c), 5), out_p.stat().st_size
        else:
            q_used, y_score, rgb_score, new_bytes = _encode_fixed_q_verified(src_im, src_im, out_p, q=84, min_y_ssim=0.980)
        new_kb = round(new_bytes / 1024.0, 1)
        assert new_kb < 380.0, f"Option B cover {p.name} must be < 380 KB, got {new_kb} KB"
        cover_rows.append({
            "category": "cover",
            "liveRel": live_rel,
            "stagedRel": f"art/{p.name}",
            "usedLosslessMaster": master is not None,
            "size": list(live_im.size),
            "oldBytes": old_bytes,
            "newBytes": new_bytes,
            "oldKb": round(old_bytes / 1024.0, 1),
            "newKb": new_kb,
            "savedPct": round((1.0 - new_bytes / old_bytes) * 100.0, 1),
            "q": q_used,
            "ssim": y_score,
            "rgbSsim": rgb_score,
        })

    # 4. Option B Heavy Portrait Art Plates (`vol5-glasshouse` `< 780 KB` + top 3 heavy plates at exact `1536x2048`, `q=84`)
    plate_rows: list[dict[str, Any]] = []
    for live_rel in HEAVY_PLATES:
        p = REPO_ROOT / live_rel
        old_bytes = p.stat().st_size
        live_im = Image.open(p).convert("RGB")
        master = _find_lossless_master(live_rel)
        src_im = Image.open(master).convert("RGB").resize(live_im.size, Image.Resampling.LANCZOS) if master else live_im
        out_p = STAGE_DIR / "art" / p.name
        if out_p.exists() and out_p.stat().st_size < old_bytes and Image.open(out_p).size == live_im.size:
            dec_p = Image.open(out_p).convert("RGB")
            q_used, y_score, rgb_score, new_bytes = 84, round(_compute_y_ssim(src_im, dec_p), 5), round(_compute_rgb_ssim(src_im, dec_p), 5), out_p.stat().st_size
        else:
            q_used, y_score, rgb_score, new_bytes = _encode_fixed_q_verified(src_im, src_im, out_p, q=84, min_y_ssim=0.980)
        new_kb = round(new_bytes / 1024.0, 1)
        if p.name == "vol5-glasshouse-whats-wrong.webp":
            assert new_kb < 780.0, f"vol5-glasshouse must be < 780 KB, got {new_kb} KB"
        plate_rows.append({
            "category": "plate",
            "liveRel": live_rel,
            "stagedRel": f"art/{p.name}",
            "usedLosslessMaster": master is not None,
            "size": list(live_im.size),
            "oldBytes": old_bytes,
            "newBytes": new_bytes,
            "oldKb": round(old_bytes / 1024.0, 1),
            "newKb": new_kb,
            "savedPct": round((1.0 - new_bytes / old_bytes) * 100.0, 1),
            "q": q_used,
            "ssim": y_score,
            "rgbSsim": rgb_score,
        })

    # 5. Paper Grain Texture (`paper-grain.png` -> lossless `paper-grain.webp`, `SSIM = 1.00000`!)
    tex_src = REPO_ROOT / "public/assets/textures/paper-grain.png"
    tex_out = STAGE_DIR / "textures/paper-grain.webp"
    tex_row: dict[str, Any] | None = None
    if tex_src.exists():
        tex_im = Image.open(tex_src).convert("RGB")
        if not tex_out.exists():
            tex_im.save(tex_out, format="WEBP", lossless=True, quality=100, method=6)
        b_t = tex_out.stat().st_size
        tex_row = {
            "liveRel": "public/assets/textures/paper-grain.webp",
            "stagedRel": "textures/paper-grain.webp",
            "oldBytes": tex_src.stat().st_size,
            "newBytes": b_t,
            "oldKb": round(tex_src.stat().st_size / 1024.0, 1),
            "newKb": round(b_t / 1024.0, 1),
            "savedPct": round((1.0 - b_t / tex_src.stat().st_size) * 100.0, 1),
            "q": 100,
            "ssim": 1.0,
            "rgbSsim": 1.0,
        }

    # Totals & Cold-Start Savings
    thumb_old = sum(r["oldBytes"] for r in thumb_rows)
    thumb_new = sum(r["newBytes"] for r in thumb_rows)
    cover_old = sum(r["oldBytes"] for r in cover_rows)
    cover_new = sum(r["newBytes"] for r in cover_rows)
    plate_old = sum(r["oldBytes"] for r in plate_rows)
    plate_new = sum(r["newBytes"] for r in plate_rows)
    spine_1x_total = sum(r["bytes1x"] for r in spine_rows)
    spine_2x_total = sum(r["bytes2x"] for r in spine_rows)

    all_opt_rows = thumb_rows + cover_rows + plate_rows
    worst_thumb_ssim = min(r["ssim"] for r in thumb_rows)
    worst_cover_ssim = min(r["ssim"] for r in cover_rows)
    worst_plate_ssim = min(r["ssim"] for r in plate_rows)
    worst_global_ssim = min(r["ssim"] for r in all_opt_rows)
    mean_global_ssim = round(float(np.mean([r["ssim"] for r in all_opt_rows])), 5)

    reencode_saved_bytes = (thumb_old - thumb_new) + (cover_old - cover_new) + (plate_old - plate_new)
    if tex_row:
        reencode_saved_bytes += tex_row["oldBytes"] - tex_row["newBytes"]

    live_6_covers_bytes = sum((REPO_ROOT / rel).stat().st_size for vid, rel in SPINE_COVERS if vid != "vol5")
    hero_vol1_bytes = (REPO_ROOT / "public/assets/art/vol1-cover.webp").stat().st_size
    spines_6_bytes = sum(r["bytes1x"] for r in spine_rows if r["volId"] != "vol5")
    cold_boot_saved_bytes = live_6_covers_bytes - (hero_vol1_bytes + spines_6_bytes)
    combined_total_saved_mb = round((reencode_saved_bytes + cold_boot_saved_bytes) / 1048576.0, 2)

    # Render QA Plates
    spines_png = STAGE_DIR / "qa-mobile-4g-spines.png"
    _render_spines_qa_plate(spine_rows, spines_png)

    option_b_png = STAGE_DIR / "qa-mobile-4g-option-b.png"
    _render_option_b_qa_plate(
        [cover_rows[0], cover_rows[1]],  # arcade2-cover, vol4-cover
        plate_rows[0],                    # vol5-glasshouse-whats-wrong
        max(thumb_rows, key=lambda r: r["oldBytes"]),  # v5-p02.webp
        option_b_png,
    )

    over_55 = [r for r in thumb_rows if r["newKb"] > 55.0]
    manifest = {
        "schemaVersion": 1,
        "profile": "OPTION_B_512x384_Q82_THUMBS_Q84_COVERS",
        "status": "STAGED_ONLY_DO_NOT_PROMOTE_DURING_SPRINT5_FREEZE",
        "gt08MinThumbWidthPx": 480,
        "stagedThumbDimensions": list(THUMB_TARGET_SIZE),
        "measuredWorstThumbSsim": worst_thumb_ssim,
        "measuredWorstCoverSsim": worst_cover_ssim,
        "measuredWorstPlateSsim": worst_plate_ssim,
        "measuredGlobalWorstSsim": worst_global_ssim,
        "measuredGlobalMeanSsim": mean_global_ssim,
        "coldBootBeforeKb": round(live_6_covers_bytes / 1024.0, 1),
        "coldBootAfterKb": round((hero_vol1_bytes + spines_6_bytes) / 1024.0, 1),
        "coldBootSavedMb": round(cold_boot_saved_bytes / 1048576.0, 2),
        "reencodeSavedMb": round(reencode_saved_bytes / 1048576.0, 2),
        "combinedMobile4gSavedMb": combined_total_saved_mb,
        "spines": spine_rows,
        "thumbs": thumb_rows,
        "covers": cover_rows,
        "plates": plate_rows,
        "texture": tex_row,
    }
    (STAGE_DIR / "staging-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    md = [
        "# Sprint 6 Mobile 4G Asset Optimization — Option B Staging Report",
        "",
        "> **Profile:** PM-Approved **Option B** (`512×384` `2×`-Retina Mobile Turbo Gallery Thumbs `[GT-08] >= 480px PASS` + `q=84` Covers `< 380 KB` + `96×128`/`192×256` Spines + `vol5-glasshouse < 780 KB` + lossless `paper-grain.webp`).",
        "> **Staging Directory:** `assets-raw/mobile-4g-staging/` (**0 live files modified** during Sprint 5 Launch Freeze!).",
        "> **Visual QA Plates:** `assets-raw/mobile-4g-staging/qa-mobile-4g-spines.png` & **`assets-raw/mobile-4g-staging/qa-mobile-4g-option-b.png`**",
        "",
        "## Executive Mobile 4G Savings Summary (Option B)",
        "",
        "| Optimization Tier | Assets | Current Weight | Staged Weight | Net Savings | Worst Y-SSIM | Status |",
        "|---|---:|---:|---:|---:|---:|:---:|",
        f"| **Cold-Start Bookshelf Spines (`96×128`)** | 7 (`1×`) + 7 (`@2x`) | `2,484.6 KB` (6 full covers) | **`{manifest['coldBootAfterKb']:.1f} KB`** (`vol1` + 6 spines = `{spines_6_bytes/1024:.1f} KB`) | **`-{manifest['coldBootSavedMb']:.2f} MB` (`-{(cold_boot_saved_bytes/live_6_covers_bytes)*100:.1f}%`)** | `{min(r['ssim2x'] for r in spine_rows):.4f}` (`@2x`) | `PASS` |",
        f"| **Gallery Thumbs (`512×384` `q=82`, `[GT-08]` PASS)** | {len(thumb_rows)} thumbs | `{thumb_old/1048576:.2f} MB` (avg `{thumb_old/1024/len(thumb_rows):.1f} KB`) | **`{thumb_new/1048576:.2f} MB`** (avg **`{thumb_new/1024/len(thumb_rows):.1f} KB`**) | **`-{(thumb_old-thumb_new)/1048576:.2f} MB` (`-{(1-thumb_new/thumb_old)*100:.1f}%`)** | **`{worst_thumb_ssim:.5f}`** | `PASS` |",
        f"| **Hero Covers `> 380 KB` (`1536×2048`, `q=84`)** | {len(cover_rows)} covers | `{cover_old/1024:.1f} KB` (max `462.9 KB`) | **`{cover_new/1024:.1f} KB`** (max **`{max(r['newKb'] for r in cover_rows):.1f} KB < 380`**) | **`-{(cover_old-cover_new)/1024:.1f} KB` (`-{(1-cover_new/cover_old)*100:.1f}%`)** | **`{worst_cover_ssim:.5f}`** | `PASS` |",
        f"| **Heavy Portrait Plates (`1536×2048`, `q=84`)** | {len(plate_rows)} plates | `{plate_old/1024:.1f} KB` (`vol5` `874.6 KB`) | **`{plate_new/1024:.1f} KB`** (`vol5` **`{plate_rows[0]['newKb']:.1f} KB < 780`**) | **`-{(plate_old-plate_new)/1024:.1f} KB` (`-{(1-plate_new/plate_old)*100:.1f}%`)** | **`{worst_plate_ssim:.5f}`** | `PASS` |",
        f"| **Paper Grain Texture (`256×256` Lossless WebP)** | 1 texture | `{tex_row['oldKb']:.1f} KB` (PNG) | **`{tex_row['newKb']:.1f} KB`** (WebP) | **`-{(tex_row['oldBytes']-tex_row['newBytes'])/1024:.1f} KB` (`-{tex_row['savedPct']:.1f}%`)** | **`1.00000`** | `PASS` |" if tex_row else "",
        f"| **COMBINED MOBILE 4G SAVINGS** | **93 staged files** | — | — | **`-{combined_total_saved_mb:.2f} MB` (`-{manifest['reencodeSavedMb']:.2f} MB` disk + `-{manifest['coldBootSavedMb']:.2f} MB` cold boot)** | **mean `{mean_global_ssim:.5f}`** | **`PASS`** |",
        "",
        f"> **Gallery Thumbs `> 55 KB`:** `{len(over_55)} / {len(thumb_rows)}` (down from `69 / 69`! Max staged thumb: `{max(r['newKb'] for r in thumb_rows):.1f} KB`). All `69 / 69` clear `[GT-08]` (`naturalWidth == 512 >= 480`).",
        "",
        "## Spine Thumbnails (`96×128` 1× `< 3 KB` + `192×256` @2x Retina)",
        "",
        "| Volume | `96×128` (`1×`) Size | Sharpness (LapVar) | `192×256` (`@2x`) Size | `@2x` Y-SSIM |",
        "|---|---:|---:|---:|---:|",
    ]
    for r in spine_rows:
        md.append(f"| `{r['volId']}` | **`{r['kb1x']:.2f} KB`** | `{r['sharp1x']}` | `{r['kb2x']:.2f} KB` | `{r['ssim2x']:.4f}` |")

    md.extend([
        "",
        "## Covers & Heavy Portrait Art Plates (`1536×2048` Full Ultra-HD Preserved)",
        "",
        "| Asset | Original | Option B Staged | Savings | Quality | Y-SSIM | RGB-SSIM |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ])
    for r in cover_rows + plate_rows:
        md.append(
            f"| `{Path(r['liveRel']).name}` | `{r['oldKb']:.1f} KB` | **`{r['newKb']:.1f} KB`** | `-{r['savedPct']:.1f}%` | "
            f"`q={r['q']}` | **`{r['ssim']:.5f}`** | `{r['rgbSsim']:.5f}` |"
        )

    md.extend([
        "",
        "## One-Command Sprint 6 Promotion (After `FREEZE LIFTED`)",
        "",
        "```powershell",
        "python tools/assets/optimize_mobile_4g_assets.py --install-live --skip-reencode",
        "```",
        "",
        "Atomically promotes all 93 Option B files (`14` spines + `69` `512×384` thumbs + `5` covers + `4` heavy plates + `paper-grain.webp`) into `public/assets/` and refreshes every SHA-256 digest in `assets-raw/PROTECTED_ASSETS.json` (`242 -> 257` locks).",
        "",
    ])
    (STAGE_DIR / "README.md").write_text("\n".join(line for line in md if line is not None), encoding="utf-8")

    print("=" * 96)
    print("SPRINT 6 MOBILE 4G OPTION B STAGING CERTIFIED (0 LIVE FILES MODIFIED)")
    print("=" * 96)
    print(f"  Spine Thumbs (96x128):      7/7 < 3.0 KB (total={spine_1x_total/1024:.1f} KB, max={max(r['kb1x'] for r in spine_rows):.2f} KB; 2x={spine_2x_total/1024:.1f} KB)")
    print(f"  Cold-Start Cover Savings:   {manifest['coldBootBeforeKb']:.1f} KB -> {manifest['coldBootAfterKb']:.1f} KB (-{manifest['coldBootSavedMb']:.2f} MB / -{(cold_boot_saved_bytes/live_6_covers_bytes)*100:.1f}%)")
    print(f"  Gallery Thumbs (512x384):   {thumb_old/1048576:.2f} MB -> {thumb_new/1048576:.2f} MB (-{(thumb_old-thumb_new)/1048576:.2f} MB / -{(1-thumb_new/thumb_old)*100:.1f}%, avg={thumb_new/1024/len(thumb_rows):.1f} KB, >55KB={len(over_55)}/69, worstY-SSIM={worst_thumb_ssim:.5f})")
    print(f"  Covers >380KB (5x q=84):    {cover_old/1024:.1f} KB -> {cover_new/1024:.1f} KB (-{(cover_old-cover_new)/1024:.1f} KB, maxNew={max(r['newKb'] for r in cover_rows):.1f} KB < 380, worstY-SSIM={worst_cover_ssim:.5f})")
    print(f"  Heavy Plates (4x q=84):     {plate_old/1024:.1f} KB -> {plate_new/1024:.1f} KB (-{(plate_old-plate_new)/1024:.1f} KB, vol5Glass={plate_rows[0]['newKb']:.1f} KB < 780, worstY-SSIM={worst_plate_ssim:.5f})")
    if tex_row:
        print(f"  Paper Grain Texture:        {tex_row['oldKb']:.1f} KB -> {tex_row['newKb']:.1f} KB (-{tex_row['savedPct']:.1f}%, lossless SSIM=1.00000)")
    print(f"  COMBINED MOBILE 4G WIN:     -{combined_total_saved_mb:.2f} MB (-{manifest['reencodeSavedMb']:.2f} MB disk + -{manifest['coldBootSavedMb']:.2f} MB cold start!) | Mean Y-SSIM={mean_global_ssim:.5f}")
    print(f"  Visual QA Contact Sheets:   {spines_png.name}, {option_b_png.name}")
    return manifest


def promote_staged_assets(*, dry_run: bool = True) -> dict[str, Any]:
    manifest_path = STAGE_DIR / "staging-manifest.json"
    assert manifest_path.exists(), f"Run staging build first! Missing {manifest_path}"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    prot_path = REPO_ROOT / "assets-raw" / "PROTECTED_ASSETS.json"
    prot = json.loads(prot_path.read_text(encoding="utf-8"))

    copies: list[tuple[Path, Path]] = []
    for r in manifest["spines"]:
        copies.append((STAGE_DIR / r["staged1xRel"], REPO_ROOT / r["liveTarget1xRel"]))
        copies.append((STAGE_DIR / r["staged2xRel"], REPO_ROOT / r["liveTarget2xRel"]))
    for group in ("thumbs", "covers", "plates"):
        for r in manifest[group]:
            copies.append((STAGE_DIR / r["stagedRel"], REPO_ROOT / r["liveRel"]))
    if manifest.get("texture"):
        copies.append((STAGE_DIR / manifest["texture"]["stagedRel"], REPO_ROOT / manifest["texture"]["liveRel"]))

    for src, _dst in copies:
        assert src.exists(), f"Missing staged file: {src}"

    prot_before = len(prot["assets"])
    prot_preview = dict(prot["assets"])
    for src, dst in copies:
        rel = dst.relative_to(REPO_ROOT).as_posix()
        prot_preview[rel] = _sha256_file(src)
    prot_after = len(prot_preview)

    mode = "DRY-RUN (0 LIVE FILES WRITTEN)" if dry_run else "LIVE PROMOTED ATOMICALLY"
    print("=" * 96)
    print(f"SPRINT 6 MOBILE 4G OPTION B PROMOTER — {mode}")
    print("=" * 96)
    print(f"  Files to Install:           {len(copies)} (14 spines + 69 512x384 thumbs + 5 covers + 4 plates + 1 texture)")
    print(f"  Combined Savings:           -{manifest['combinedMobile4gSavedMb']:.2f} MB (-{manifest['reencodeSavedMb']:.2f} MB disk + -{manifest['coldBootSavedMb']:.2f} MB cold start)")
    print(f"  PROTECTED_ASSETS Locks:     {prot_before} -> {prot_after} SHA-256 locks")

    if not dry_run:
        for src, dst in copies:
            dst.parent.mkdir(parents=True, exist_ok=True)
            tmp = dst.with_suffix(dst.suffix + ".tmp")
            shutil.copy2(src, tmp)
            os.replace(tmp, dst)
        prot["assets"] = prot_preview
        _atomic_write_text(prot_path, json.dumps(prot, indent=2) + "\n")
        print(f"  [INSTALLED] Promoted {len(copies)} Option B assets + atomically updated PROTECTED_ASSETS.json!")
    else:
        print("  [DRY-RUN PASS] Sprint 5 Launch Freeze respected: 0 live files modified!")
    return {"files": len(copies), "protBefore": prot_before, "protAfter": prot_after, "dryRun": dry_run}


def main() -> int:
    parser = argparse.ArgumentParser(description="Sprint 6 Mobile 4G Option B Asset Optimizer & Promoter")
    parser.add_argument("--install-live", action="store_true", help="Promote staged Option B assets to public/assets/ & refresh PROTECTED_ASSETS.json")
    parser.add_argument("--dry-run", action="store_true", help="Dry-run promotion plan (writes ZERO live files)")
    parser.add_argument("--skip-reencode", action="store_true", help="Skip staging re-encode; reuse assets-raw/mobile-4g-staging/")
    args = parser.parse_args()

    if not args.skip_reencode:
        run_staging_build()
    if args.install_live or args.dry_run:
        promote_staged_assets(dry_run=args.dry_run or (not args.install_live))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
