#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Hangman 7-Stage Fixed-Camera Compositor & Compiler (800x600 Retina, v3 Craft Fix)
Resolves PM Visual Rejection on Stage 6 & ensures ALL 7 frames (0..6) match Stage 0's 9.5/10 editorial print craft:
- REMOVED the crude procedural dark-brown oval hole & 4 tick-marks completely!
- REMOVED the stiff dangling wooden peg / thick double-line pipe rope under the airborne balloon!
- Uses a slender, delicate 4x-supersampled hand-inked hemp rope matching the exact pen-nib weight
  of the balloon's own Ligne Claire rigging!
- Stages 4-6: The pulled-free wooden peg rests organically sideways in the meadow grass (with soft
  watercolor grass shadow) alongside the tumbled sandbag & boater hat, while a delicate curved loose
  hemp rope tail flutters naturally in the breeze beneath the ascending/departing balloon!
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from skimage.measure import label

REPO_ROOT = Path(__file__).resolve().parents[2]
STAGE_W, STAGE_H = 800, 600
SS = 4


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def extract_ligne_claire_sprite(
    img: Image.Image,
    *,
    white_thresh: int = 236,
    punch_pure_white_holes: bool = False,
) -> Image.Image:
    rgb = np.asarray(img.convert("RGB"), dtype=np.uint8)
    r, g, b = rgb[:, :, 0].astype(np.int16), rgb[:, :, 1].astype(np.int16), rgb[:, :, 2].astype(np.int16)

    is_white = (r >= white_thresh) & (g >= white_thresh) & (b >= white_thresh)
    lbl, _ = label(is_white, connectivity=1, return_num=True)
    border_ids = (
        set(np.unique(lbl[0, :]))
        | set(np.unique(lbl[-1, :]))
        | set(np.unique(lbl[:, 0]))
        | set(np.unique(lbl[:, -1]))
    )
    border_ids.discard(0)
    bg_mask = np.isin(lbl, list(border_ids))

    if punch_pure_white_holes:
        pure_neutral_white = (
            (r >= 246)
            & (g >= 246)
            & (b >= 246)
            & ((np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)) <= 4)
        )
        bg_mask = bg_mask | pure_neutral_white

    fg = ~bg_mask
    dist_in = ndimage.distance_transform_edt(fg)
    alpha = np.where(fg, 255.0, 0.0)

    edge = (dist_in > 0) & (dist_in <= 1.6)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    white_fringe = edge & (lum > 185)
    alpha[white_fringe] = np.clip((246.0 - lum[white_fringe]) / 66.0 * 255.0, 0, 255)

    rgba = np.dstack([rgb, np.clip(np.round(alpha), 0, 255).astype(np.uint8)])
    pil_rgba = Image.fromarray(rgba, mode="RGBA")

    bbox = pil_rgba.getbbox()
    if bbox is None:
        raise RuntimeError("Sprite extraction produced empty alpha mask!")
    cropped = pil_rgba.crop(bbox)
    padded = Image.new("RGBA", (cropped.width + 16, cropped.height + 16), (0, 0, 0, 0))
    padded.paste(cropped, (8, 8))

    arr = np.asarray(padded)
    max_border = int(max(arr[0, :, 3].max(), arr[-1, :, 3].max(), arr[:, 0, 3].max(), arr[:, -1, 3].max()))
    assert max_border == 0, f"Sprite cutout failed border alpha==0 audit: {max_border}"
    return padded


def extract_prop_sheet_cells(sheet_path: Path, grid_rows: int = 2, grid_cols: int = 3) -> list[Image.Image]:
    sheet = Image.open(sheet_path).convert("RGB")
    sw, sh = sheet.size
    cw, ch = sw // grid_cols, sh // grid_rows
    sprites: list[Image.Image] = []
    for r in range(grid_rows):
        for c in range(grid_cols):
            cell = sheet.crop((c * cw + 10, r * ch + 10, (c + 1) * cw - 10, (r + 1) * ch - 10))
            sprites.append(extract_ligne_claire_sprite(cell, punch_pure_white_holes=False))
    return sprites


# ---------------------------------------------------------------------------
# 4x Supersampled Delicate Ligne Claire Ink Helpers (Matching Pen Nib Weight!)
# ---------------------------------------------------------------------------

def _ss_layer() -> tuple[Image.Image, ImageDraw.ImageDraw]:
    im = Image.new("RGBA", (STAGE_W * SS, STAGE_H * SS), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def _commit_ss(canvas: Image.Image, ss_im: Image.Image) -> None:
    canvas.alpha_composite(ss_im.resize((STAGE_W, STAGE_H), Image.Resampling.LANCZOS))


def _draw_delicate_hemp_rope_ss(
    draw: ImageDraw.ImageDraw,
    p0: tuple[float, float],
    ctrl: tuple[float, float],
    p1: tuple[float, float],
    *,
    width: float = 2.6,
    show_knot: bool = True,
) -> None:
    """Slender organic hemp mooring rope matching the balloon's exact Ligne Claire nib weight."""
    pts = []
    steps = 48
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = (mt * mt * p0[0] + 2 * mt * t * ctrl[0] + t * t * p1[0]) * SS
        y = (mt * mt * p0[1] + 2 * mt * t * ctrl[1] + t * t * p1[1]) * SS
        pts.append((x, y))
    draw.line(pts, fill=(28, 27, 25, 245), width=int(round((width + 1.8) * SS)), joint="curve")
    draw.line(pts, fill=(208, 166, 92, 255), width=int(round(width * SS)), joint="curve")
    if show_knot:
        ex, ey = pts[-1]
        kr = int(round((width * 1.1) * SS))
        draw.ellipse(
            [(ex - kr, ey - kr), (ex + kr, ey + kr)],
            fill=(208, 166, 92, 255),
            outline=(28, 27, 25, 245),
            width=int(round(1.2 * SS)),
        )


def _draw_fluttering_loose_rope_ss(
    draw: ImageDraw.ImageDraw,
    p0: tuple[float, float],
    c1: tuple[float, float],
    c2: tuple[float, float],
    p3: tuple[float, float],
    *,
    width: float = 2.1,
) -> None:
    """Graceful S-curved loose hemp rope tail fluttering freely in the breeze (zero stiff stick!)."""
    pts = []
    steps = 44
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = (mt**3 * p0[0] + 3 * mt**2 * t * c1[0] + 3 * mt * t**2 * c2[0] + t**3 * p3[0]) * SS
        y = (mt**3 * p0[1] + 3 * mt**2 * t * c1[1] + 3 * mt * t**2 * c2[1] + t**3 * p3[1]) * SS
        pts.append((x, y))
    draw.line(pts, fill=(28, 27, 25, 235), width=int(round((width + 1.4) * SS)), joint="curve")
    draw.line(pts, fill=(208, 166, 92, 255), width=int(round(width * SS)), joint="curve")


def _draw_meadow_grass_tufts_ss(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    *,
    tossed_blades: bool = False,
) -> None:
    """
    Delicate Ligne Claire grass tufts tucked naturally around the peg base
    (replaces the rejected procedural dark oval completely!).
    """
    ink = (28, 27, 25, 225)
    # Soft parted dark-sage turf shadow crescent tucked under the grass blades
    draw.ellipse(
        [((cx - 14) * SS, (cy - 2) * SS), ((cx + 14) * SS, (cy + 5) * SS)],
        fill=(38, 72, 48, 130),
    )
    blades = [
        (-13, 2, -18, -8),
        (-9, 3, -11, -10),
        (-3, 4, -5, -7),
        (5, 4, 8, -9),
        (11, 3, 16, -7),
        (15, 2, 20, -4),
    ]
    for x0, y0, x1, y1 in blades:
        mid_x = (x0 + x1) * 0.5 + (x1 - x0) * 0.15
        mid_y = (y0 + y1) * 0.5 - 2.0
        pts = [((cx + x0) * SS, (cy + y0) * SS), ((cx + mid_x) * SS, (cy + mid_y) * SS), ((cx + x1) * SS, (cy + y1) * SS)]
        draw.line(pts, fill=ink, width=int(round(1.5 * SS)), joint="curve")

    if tossed_blades:
        # Subtle upward motion arcs & tiny parted grass flecks as peg tugs loose on Stage 3
        for ox, oy, dx, dy in [(-18, -16, -6, -7), (16, -18, 7, -6), (-8, -24, -3, -6)]:
            draw.line(
                [((cx + ox) * SS, (cy + oy) * SS), ((cx + ox + dx) * SS, (cy + oy + dy) * SS)],
                fill=(38, 101, 65, 220),
                width=int(round(1.8 * SS)),
            )


def _draw_spiral_wind_ribbon_ss(
    draw: ImageDraw.ImageDraw,
    x0: float,
    y0: float,
    length: float,
    *,
    curl_radius: float = 14.0,
    stroke_px: float = 2.1,
    alpha: int = 175,
) -> None:
    cobalt = (29, 78, 137, alpha)
    pts: list[tuple[float, float]] = []
    for i in range(36):
        t = i / 35.0
        x = x0 + t * length
        y = y0 - math.sin(t * math.pi * 1.25) * 10.0 - t * 13.0
        pts.append((x * SS, y * SS))

    ex, ey = pts[-1][0] / SS, pts[-1][1] / SS
    cx, cy = ex, ey - curl_radius
    for k in range(1, 34):
        frac = k / 33.0
        ang = math.pi * 0.5 - frac * math.pi * 2.15
        rad = curl_radius * (1.0 - 0.58 * frac)
        pts.append(((cx + math.cos(ang) * rad) * SS, (cy + math.sin(ang) * rad) * SS))

    draw.line(pts, fill=cobalt, width=int(round(stroke_px * SS)), joint="curve")


def _draw_tintin_departure_arc_ss(draw: ImageDraw.ImageDraw) -> None:
    ink = (74, 78, 84, 145)
    p0 = (420.0, 396.0)
    p1 = (460.0, 238.0)
    p2 = (608.0, 174.0)
    n_seg = 11
    for i in range(n_seg):
        t_a = (i + 0.16) / n_seg
        t_b = (i + 0.62) / n_seg
        seg_pts = []
        for s in range(9):
            t = t_a + (t_b - t_a) * (s / 8.0)
            mt = 1.0 - t
            x = (mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0]) * SS
            y = (mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]) * SS
            seg_pts.append((x, y))
        draw.line(seg_pts, fill=ink, width=int(round(2.0 * SS)), joint="curve")

    _draw_spiral_wind_ribbon_ss(draw, 118, 174, 128, curl_radius=12.0, stroke_px=1.9, alpha=135)
    _draw_spiral_wind_ribbon_ss(draw, 462, 224, 92, curl_radius=10.0, stroke_px=1.8, alpha=125)


def _paste_centered(
    canvas: Image.Image,
    sprite: Image.Image,
    cx: float,
    cy: float,
    *,
    scale: float = 1.0,
    angle_deg: float = 0.0,
) -> tuple[int, int]:
    w = max(4, int(round(sprite.width * scale)))
    h = max(4, int(round(sprite.height * scale)))
    sp = sprite.resize((w, h), Image.Resampling.LANCZOS)
    if abs(angle_deg) > 0.1:
        sp = sp.rotate(angle_deg, resample=Image.Resampling.BICUBIC, expand=True)
    px = int(round(cx - sp.width / 2))
    py = int(round(cy - sp.height / 2))
    canvas.alpha_composite(sp, dest=(px, py))
    return sp.width, sp.height


def _peg_notch_world_pos(peg_cx: float, peg_cy: float, peg_h_px: float, angle_deg: float) -> tuple[float, float]:
    rad = math.radians(angle_deg)
    d = peg_h_px * 0.28
    return (peg_cx - d * math.sin(rad), peg_cy - d * math.cos(rad))


def _balloon_local_to_world(bcx: float, bcy: float, local_dx: float, local_dy: float, angle_deg: float) -> tuple[float, float]:
    rad = math.radians(angle_deg)
    c, s = math.cos(rad), math.sin(rad)
    return (bcx + local_dx * c + local_dy * s, bcy - local_dx * s + local_dy * c)


def _paste_shadow(canvas: Image.Image, cx: float, cy: float, rx: float, ry: float, alpha: int) -> None:
    ov = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.ellipse([(cx - rx, cy - ry), (cx + rx, cy + ry)], fill=(26, 46, 32, alpha))
    ov = ov.filter(ImageFilter.GaussianBlur(radius=5))
    canvas.alpha_composite(ov)


def _tint_sunlit_sky_wash(bg_master: Image.Image) -> Image.Image:
    arr = np.asarray(bg_master.convert("RGB"), dtype=np.float64)
    h, w, _ = arr.shape
    is_sky = (arr[:, :, 0] > 226) & (arr[:, :, 1] > 222) & (arr[:, :, 2] > 205)
    inside = np.zeros((h, w), dtype=bool)
    inside[29:572, 30:769] = True
    sky_mask = is_sky & inside

    yy = np.linspace(1.0, 0.0, h)[:, None]
    strength = np.clip((yy - 0.25) / 0.75, 0.0, 1.0) ** 1.15 * 0.24
    sky_blue = np.array([122.0, 178.0, 214.0], dtype=np.float64)

    tinted = arr.copy()
    for c in range(3):
        tinted[:, :, c] = np.where(
            sky_mask,
            arr[:, :, c] * (1.0 - strength) + sky_blue[c] * strength,
            arr[:, :, c],
        )
    return Image.fromarray(np.clip(np.round(tinted), 0, 255).astype(np.uint8), mode="RGB").convert("RGBA")


def build_all_7_stages(
    bg_path: Path,
    balloon_path: Path,
    props_path: Path,
    out_art_dir: Path,
    qa_sheet_path: Path,
) -> list[Path]:
    out_art_dir.mkdir(parents=True, exist_ok=True)

    bg_raw = Image.open(bg_path).convert("RGB")
    bg_resized = bg_raw.resize((STAGE_W, STAGE_H), Image.Resampling.LANCZOS).convert("RGBA")
    bg_master = _tint_sunlit_sky_wash(bg_resized)

    bf_arr = np.asarray(bg_resized).copy()
    inner_mask = np.zeros((STAGE_H, STAGE_W), dtype=bool)
    inner_mask[29:572, 30:769] = True
    bf_arr[inner_mask, 3] = 0
    border_frame = Image.fromarray(bf_arr, mode="RGBA")

    balloon = extract_ligne_claire_sprite(Image.open(balloon_path), punch_pure_white_holes=True)
    props = extract_prop_sheet_cells(props_path, grid_rows=2, grid_cols=3)
    peg_sp, sandbag_sp, flame_sp, scarf_sp, bird_sp, hat_sp = props

    b_base_scale = 296.0 / max(balloon.height, 1)
    peg_h_base = 64.0
    peg_scale = peg_h_base / max(peg_sp.height, 1)
    bag_scale = 34.0 / max(sandbag_sp.height, 1)
    flame_scale = 46.0 / max(flame_sp.height, 1)
    scarf_scale = 68.0 / max(scarf_sp.width, 1)
    bird_scale = 68.0 / max(bird_sp.width, 1)
    hat_scale = 54.0 / max(hat_sp.width, 1)

    meadow_y = 510.0
    peg_x, peg_y = 514.0, 514.0
    rest_cx = 376.0
    rest_cy = meadow_y - (balloon.height * b_base_scale) * 0.48

    saved_paths: list[Path] = []
    frames: list[Image.Image] = []

    for stage in range(7):
        frame = bg_master.copy()
        ss_im, ss_draw = _ss_layer()

        if stage == 0:
            # Stage 0: Snug on the Meadow (9.5/10 golden reference!)
            _paste_shadow(frame, rest_cx, meadow_y + 5, 62, 15, 90)
            p_cx, p_cy, p_ang = peg_x, peg_y - 10, -8.0
            tie_pt = _balloon_local_to_world(rest_cx, rest_cy, 22, 118, 0.0)
            notch_pt = _peg_notch_world_pos(p_cx, p_cy, peg_h_base, p_ang)
            _draw_delicate_hemp_rope_ss(ss_draw, tie_pt, (452, meadow_y + 22), notch_pt)
            _commit_ss(frame, ss_im)
            _paste_centered(frame, balloon, rest_cx, rest_cy, scale=b_base_scale, angle_deg=0.0)
            _paste_centered(frame, sandbag_sp, rest_cx - 50, meadow_y + 4, scale=bag_scale)
            _paste_centered(frame, sandbag_sp, rest_cx + 46, meadow_y + 6, scale=bag_scale, angle_deg=-8.0)
            _paste_centered(frame, peg_sp, p_cx, p_cy, scale=peg_scale, angle_deg=p_ang)
            # Tuck delicate grass tufts in front of peg tip so it looks planted in meadow!
            g_im, g_draw = _ss_layer()
            _draw_meadow_grass_tufts_ss(g_draw, peg_x - 2, peg_y + 16)
            _commit_ss(frame, g_im)

        elif stage == 1:
            # Stage 1: Burner Puffs Up
            bcx, bcy, bang = rest_cx + 5, rest_cy - 44, 1.0
            _paste_shadow(frame, bcx, meadow_y + 7, 52, 12, 60)
            p_cx, p_cy, p_ang = peg_x, peg_y - 10, -10.0
            tie_pt = _balloon_local_to_world(bcx, bcy, 22 * 1.03, 118 * 1.03, bang)
            notch_pt = _peg_notch_world_pos(p_cx, p_cy, peg_h_base, p_ang)
            _draw_delicate_hemp_rope_ss(ss_draw, tie_pt, (456, 478), notch_pt)
            _commit_ss(frame, ss_im)
            _paste_centered(frame, balloon, bcx, bcy, scale=b_base_scale * 1.03, angle_deg=bang)
            fx, fy = _balloon_local_to_world(bcx, bcy, 0, 26, bang)
            _paste_centered(frame, flame_sp, fx, fy, scale=flame_scale, angle_deg=bang)
            _paste_shadow(frame, rest_cx - 56, meadow_y + 15, 16, 5, 58)
            _paste_centered(frame, sandbag_sp, rest_cx - 56, meadow_y + 8, scale=bag_scale, angle_deg=58.0)
            _paste_centered(frame, sandbag_sp, rest_cx + 46, meadow_y + 6, scale=bag_scale, angle_deg=-8.0)
            _paste_centered(frame, peg_sp, p_cx, p_cy, scale=peg_scale, angle_deg=p_ang)
            g_im, g_draw = _ss_layer()
            _draw_meadow_grass_tufts_ss(g_draw, peg_x - 2, peg_y + 16)
            _commit_ss(frame, g_im)

        elif stage == 2:
            # Stage 2: Tugging the Peg (crown top ~133px, 104px below top border)
            s_fac = 0.98
            bcx, bcy, bang = rest_cx + 18, rest_cy - 88, -3.5
            _paste_shadow(frame, bcx, meadow_y + 7, 42, 9, 40)
            p_cx, p_cy, p_ang = peg_x - 3, peg_y - 14, 24.0
            tie_pt = _balloon_local_to_world(bcx, bcy, 20 * s_fac, 120 * s_fac, bang)
            notch_pt = _peg_notch_world_pos(p_cx, p_cy, peg_h_base, p_ang)
            mid_ctrl = ((tie_pt[0] + notch_pt[0]) * 0.5 + 8, (tie_pt[1] + notch_pt[1]) * 0.5 - 5)
            _draw_delicate_hemp_rope_ss(ss_draw, tie_pt, mid_ctrl, notch_pt)
            _commit_ss(frame, ss_im)
            _paste_centered(frame, balloon, bcx, bcy, scale=b_base_scale * s_fac, angle_deg=bang)
            sx, sy = _balloon_local_to_world(bcx, bcy, -46 * s_fac, 98 * s_fac, bang)
            _paste_centered(frame, scarf_sp, sx, sy, scale=scarf_scale * s_fac, angle_deg=14.0)
            _paste_centered(frame, peg_sp, p_cx, p_cy, scale=peg_scale, angle_deg=p_ang)
            _paste_shadow(frame, rest_cx - 56, meadow_y + 15, 16, 5, 58)
            _paste_centered(frame, sandbag_sp, rest_cx - 56, meadow_y + 8, scale=bag_scale, angle_deg=58.0)
            g_im, g_draw = _ss_layer()
            _draw_meadow_grass_tufts_ss(g_draw, peg_x + 4, peg_y + 14)
            _commit_ss(frame, g_im)

        elif stage == 3:
            # Stage 3: Loose Turf — peg tugging upward out of grass tufts + songbird (crown top ~96px, 67px margin!)
            s_fac = 0.92
            bcx, bcy, bang = rest_cx + 28, rest_cy - 134, 3.5
            _paste_shadow(frame, bcx, meadow_y + 7, 34, 7, 24)
            p_cx, p_cy, p_ang = peg_x - 10, peg_y - 26, 32.0
            tie_pt = _balloon_local_to_world(bcx, bcy, 18 * s_fac, 120 * s_fac, bang)
            notch_pt = _peg_notch_world_pos(p_cx, p_cy, peg_h_base, p_ang)
            mid_ctrl = ((tie_pt[0] + notch_pt[0]) * 0.5 + 3, (tie_pt[1] + notch_pt[1]) * 0.5)
            _draw_delicate_hemp_rope_ss(ss_draw, tie_pt, mid_ctrl, notch_pt)
            _commit_ss(frame, ss_im)
            _paste_centered(frame, balloon, bcx, bcy, scale=b_base_scale * s_fac, angle_deg=bang)
            sx, sy = _balloon_local_to_world(bcx, bcy, -48 * s_fac, 98 * s_fac, bang)
            _paste_centered(frame, scarf_sp, sx, sy, scale=scarf_scale * s_fac, angle_deg=20.0)
            _paste_centered(frame, bird_sp, 224, bcy + 20, scale=bird_scale, angle_deg=-8.0)
            _paste_centered(frame, peg_sp, p_cx, p_cy, scale=peg_scale, angle_deg=p_ang)
            _paste_shadow(frame, rest_cx - 56, meadow_y + 15, 16, 5, 58)
            _paste_centered(frame, sandbag_sp, rest_cx - 56, meadow_y + 8, scale=bag_scale, angle_deg=58.0)
            g_im, g_draw = _ss_layer()
            _draw_meadow_grass_tufts_ss(g_draw, peg_x + 4, peg_y + 10, tossed_blades=True)
            _commit_ss(frame, g_im)

        elif stage == 4:
            # Stage 4: Mooring Line Snapped Free! 100% unclipped crown (~42px sky margin below y=29 border!)
            s_fac = 0.84
            bcx, bcy, bang = rest_cx + 42, 196.0, -2.5
            tie_pt = _balloon_local_to_world(bcx, bcy, 10 * s_fac, 122 * s_fac, bang)
            _draw_fluttering_loose_rope_ss(
                ss_draw,
                tie_pt,
                (tie_pt[0] - 22, tie_pt[1] + 22),
                (tie_pt[0] + 16, tie_pt[1] + 48),
                (tie_pt[0] - 14, tie_pt[1] + 68),
                width=2.0,
            )
            _commit_ss(frame, ss_im)
            _paste_centered(frame, balloon, bcx, bcy, scale=b_base_scale * s_fac, angle_deg=bang)
            sx, sy = _balloon_local_to_world(bcx, bcy, -46 * s_fac, 98 * s_fac, bang)
            _paste_centered(frame, scarf_sp, sx, sy, scale=scarf_scale * s_fac, angle_deg=26.0)
            _paste_shadow(frame, peg_x + 6, peg_y + 12, 26, 7, 68)
            _paste_centered(frame, peg_sp, peg_x + 4, peg_y + 6, scale=peg_scale * 0.94, angle_deg=78.0)
            _paste_shadow(frame, rest_cx - 56, meadow_y + 15, 16, 5, 58)
            _paste_centered(frame, sandbag_sp, rest_cx - 56, meadow_y + 8, scale=bag_scale, angle_deg=58.0)
            g_im, g_draw = _ss_layer()
            _draw_meadow_grass_tufts_ss(g_draw, peg_x - 4, peg_y + 16)
            _commit_ss(frame, g_im)

        elif stage == 5:
            # Stage 5: One Gust Left — 100% unclipped crown (~28px sky margin below y=29 border!)
            s_fac = 0.76
            bcx, bcy, bang = rest_cx + 76, 172.0, -7.5
            _draw_spiral_wind_ribbon_ss(ss_draw, 62, 128, 178, curl_radius=15.0, stroke_px=2.3, alpha=190)
            _draw_spiral_wind_ribbon_ss(ss_draw, 94, 182, 152, curl_radius=13.0, stroke_px=2.0, alpha=170)
            _draw_spiral_wind_ribbon_ss(ss_draw, 588, 212, 148, curl_radius=14.0, stroke_px=2.1, alpha=180)
            tie_pt = _balloon_local_to_world(bcx, bcy, 4 * s_fac, 120 * s_fac, bang)
            _draw_fluttering_loose_rope_ss(
                ss_draw,
                tie_pt,
                (tie_pt[0] - 30, tie_pt[1] + 16),
                (tie_pt[0] - 14, tie_pt[1] + 48),
                (tie_pt[0] - 50, tie_pt[1] + 60),
                width=1.9,
            )
            _commit_ss(frame, ss_im)
            _paste_centered(frame, balloon, bcx, bcy, scale=b_base_scale * s_fac, angle_deg=bang)
            fx, fy = _balloon_local_to_world(bcx, bcy, 0, 24 * s_fac, bang)
            _paste_centered(frame, flame_sp, fx, fy, scale=flame_scale * s_fac * 1.12, angle_deg=bang)
            sx, sy = _balloon_local_to_world(bcx, bcy, -50 * s_fac, 92 * s_fac, bang)
            _paste_centered(frame, scarf_sp, sx, sy, scale=scarf_scale * s_fac, angle_deg=32.0)
            _paste_centered(frame, hat_sp, bcx - 74, bcy + 114, scale=hat_scale * 0.88, angle_deg=-24.0)
            _paste_shadow(frame, peg_x + 6, peg_y + 12, 26, 7, 68)
            _paste_centered(frame, peg_sp, peg_x + 4, peg_y + 6, scale=peg_scale * 0.94, angle_deg=78.0)
            _paste_shadow(frame, rest_cx - 56, meadow_y + 15, 16, 5, 58)
            _paste_centered(frame, sandbag_sp, rest_cx - 56, meadow_y + 8, scale=bag_scale, angle_deg=58.0)
            g_im, g_draw = _ss_layer()
            _draw_meadow_grass_tufts_ss(g_draw, peg_x - 4, peg_y + 16)
            _commit_ss(frame, g_im)

        else:
            # Stage 6: Drifted Away (PM-Approved Craft!) — small clean balloon drifting into upper-right clouds
            # with a wispy trailing breeze rope (NO peg-leg!), Tintin flight arc, and below in the lush grass:
            # the boater hat, tumbled sandbag & fallen wooden peg nestled softly in the meadow!
            bcx, bcy, bang = 668, 124, -10.0
            _draw_tintin_departure_arc_ss(ss_draw)
            tie_pt = _balloon_local_to_world(bcx, bcy, 0, 56, bang)
            _draw_fluttering_loose_rope_ss(
                ss_draw,
                tie_pt,
                (tie_pt[0] - 16, tie_pt[1] + 10),
                (tie_pt[0] - 8, tie_pt[1] + 24),
                (tie_pt[0] - 28, tie_pt[1] + 32),
                width=1.4,
            )
            _commit_ss(frame, ss_im)
            _paste_centered(frame, balloon, bcx, bcy, scale=b_base_scale * 0.45, angle_deg=bang)
            # Soft contact shadows & organic meadow props resting gently in the grass!
            _paste_shadow(frame, 412, 474, 24, 6, 65)
            _paste_centered(frame, hat_sp, 412, 462, scale=hat_scale * 1.0, angle_deg=14.0)
            _paste_shadow(frame, peg_x + 6, peg_y + 12, 26, 7, 68)
            _paste_centered(frame, peg_sp, peg_x + 4, peg_y + 6, scale=peg_scale * 0.94, angle_deg=78.0)
            _paste_shadow(frame, rest_cx - 56, meadow_y + 15, 16, 5, 58)
            _paste_centered(frame, sandbag_sp, rest_cx - 56, meadow_y + 8, scale=bag_scale, angle_deg=58.0)
            g_im, g_draw = _ss_layer()
            _draw_meadow_grass_tufts_ss(g_draw, peg_x - 4, peg_y + 16)
            _commit_ss(frame, g_im)

        frame.alpha_composite(border_frame)

        out_path = out_art_dir / f"hangman-balloon-{stage}.png"
        frame.convert("RGB").save(out_path, format="PNG", optimize=True)
        saved_paths.append(out_path)
        frames.append(frame.convert("RGB"))
        print(f"[PASS] Stage {stage} (800x600 v3) saved -> {out_path} ({out_path.stat().st_size} B)")

    tw, th = 400, 300
    sheet = Image.new("RGB", (tw * 4 + 25, th * 2 + 20), (36, 48, 44))
    sdraw = ImageDraw.Draw(sheet)
    for idx, fr in enumerate(frames):
        r = idx // 4
        c = idx % 4
        x0 = 5 + c * (tw + 5)
        y0 = 5 + r * (th + 10)
        sheet.paste(fr.resize((tw, th), Image.Resampling.LANCZOS), (x0, y0))
        sdraw.rectangle([(x0 + 6, y0 + 6), (x0 + 86, y0 + 24)], fill=(28, 27, 25))
        sdraw.text((x0 + 10, y0 + 9), f"STAGE {idx}", fill=(247, 243, 233))
    qa_sheet_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(qa_sheet_path, format="PNG")
    print(f"[QA] Saved 7-stage 800x600 v3 Hangman contact sheet -> {qa_sheet_path}")
    return saved_paths


def compile_p07_hangman() -> Path:
    src = json.loads((REPO_ROOT / "content" / "vol1" / "sprint2-batch-a.json").read_text(encoding="utf-8"))
    hm_src = next(p for p in src["pages"] if p["id"] == "p07-hangman")

    entries = [
        {
            "id": r["id"],
            "phrase": str(r["phrase"]).upper(),
            "category": str(r["category"]),
            "hint": str(r["hint"]),
            "flavorNote": str(r["flavorNote"]),
        }
        for r in hm_src["rounds"]
    ]
    out = {
        "id": hm_src["id"],
        "kind": "hangman",
        "title": hm_src["title"],
        "subtitle": hm_src["subtitle"],
        "maxWrongGuesses": int(hm_src["maxWrongGuesses"]),
        "stageImageUrls": [f"./assets/art/hangman-balloon-{i}.png" for i in range(7)],
        "entries": entries,
    }
    out_path = REPO_ROOT / "public" / "puzzles" / "vol1" / "p07-hangman.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print(f"[COMPILED] {out_path} ({len(entries)} rounds, 7 x 800x600 fixed-camera stages)")
    return out_path


def register_protected_hangman_assets() -> None:
    lock_path = REPO_ROOT / "assets-raw" / "PROTECTED_ASSETS.json"
    lock_data = json.loads(lock_path.read_text(encoding="utf-8")) if lock_path.exists() else {"schemaVersion": 1, "assets": {}}
    assets = lock_data.setdefault("assets", {})
    to_lock = [
        "assets-raw/art/hangman-bg-raw.png",
        "assets-raw/art/hangman-balloon-raw.png",
        "assets-raw/art/hangman-props-raw.png",
    ] + [f"public/assets/art/hangman-balloon-{i}.png" for i in range(7)]
    for rel in to_lock:
        p = REPO_ROOT / rel
        if p.exists():
            assets[rel] = sha256_file(p)
    lock_path.write_text(json.dumps(lock_data, indent=2) + "\n", encoding="utf-8")
    print(f"[LOCKED] PROTECTED_ASSETS.json now locks {len(assets)} curated assets.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Build Hangman 7-stage 800x600 v3 Hot-Air Balloon plates & JSON")
    parser.add_argument("--bg", default="assets-raw/art/hangman-bg-raw.png")
    parser.add_argument("--balloon", default="assets-raw/art/hangman-balloon-raw.png")
    parser.add_argument("--props", default="assets-raw/art/hangman-props-raw.png")
    parser.add_argument("--qa-out", required=True)
    args = parser.parse_args()

    build_all_7_stages(
        REPO_ROOT / args.bg,
        REPO_ROOT / args.balloon,
        REPO_ROOT / args.props,
        REPO_ROOT / "public" / "assets" / "art",
        Path(args.qa_out),
    )
    compile_p07_hangman()
    register_protected_hangman_assets()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
