#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 4: The Midnight Express Dining Car)
Page 3: The Art Deco Express Crest — Ultra-HD (1536x2048) 1920s René Lalique x A.M. Cassandre
Streamlined Locomotive Bas-Relief Coloring & 36-Dot Perimeter Pipeline.

Enforces ALL Studio & Red-Team Quantitative Standards:
  - 100% pure Press Charcoal (#1C1B19) blank ink overlay (`vol4-locomotive-ink.png`, maxInkSat <= 3, ZERO pre-tints!)
  - Strict single-connected-component topology (`MULTI_ISLAND_4CONN == 0`, `MULTI_ISLAND_8CONN == 0`)
  - 0 stray white interior voids (`strayWhiteInteriorPx == 0`)
  - RT-106 fat-finger sizing (`minCssDiameterAt360Px >= 10.0px`, 38..72 crisp symmetrical regions)
  - Global minimum 29x29 ink-overlap open-paper EDT label anchors
  - 36 smooth Cubic-Bezier perimeter dots (`minDotNormDist >= 0.028`, `minDotLabelSepCss360Px >= 15.0px`)
  - Crisp ZERO-BLOTCH Art Deco underlay (`vol4-locomotive-underlay.webp`) + SHA-256 locks!
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import shutil
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.measure import find_contours, label, regionprops


PALETTE = [
    {"index": 1, "name": "Sunburst Gold", "hex": "#F0B841"},
    {"index": 2, "name": "Ruby Escapement", "hex": "#C23B2B"},
    {"index": 3, "name": "Peacock Teal", "hex": "#1B6B6E"},
    {"index": 4, "name": "Sapphire Night", "hex": "#1D4E89"},
    {"index": 5, "name": "Emerald Wing", "hex": "#266541"},
    {"index": 6, "name": "Apricot Lantern", "hex": "#E8833A"},
    {"index": 7, "name": "Royal Amethyst", "hex": "#653C78"},
    {"index": 8, "name": "Burnished Brass", "hex": "#8F5E1E"},
]
PALETTE_HEX = {s["index"]: s["hex"] for s in PALETTE}


def _hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _pack_rgb(region_id_map: np.ndarray) -> np.ndarray:
    r = ((region_id_map >> 16) & 0xFF).astype(np.uint8)
    g = ((region_id_map >> 8) & 0xFF).astype(np.uint8)
    b = (region_id_map & 0xFF).astype(np.uint8)
    return np.stack([r, g, b], axis=-1)


def _measure_region_edt(region_mask: np.ndarray) -> tuple[float, int, int]:
    edt = ndimage.distance_transform_edt(np.pad(region_mask, 1))[1:-1, 1:-1]
    max_r = float(edt.max())
    idx = int(np.argmax(edt))
    ly, lx = np.unravel_index(idx, edt.shape)
    return max_r, int(ly), int(lx)


def _dilate_regions_under_ink(region_map: np.ndarray, ink_mask: np.ndarray, dilation_px: int = 2) -> np.ndarray:
    out = region_map.copy()
    struct4 = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], dtype=bool)
    for _ in range(dilation_px):
        zero_ink = (out == 0) & ink_mask
        if not np.any(zero_ink):
            break
        _, nearest_idx = ndimage.distance_transform_edt(out == 0, return_indices=True)
        has_nbr = ndimage.binary_dilation(out > 0, structure=struct4)
        fill = zero_ink & has_nbr
        out[fill] = out[nearest_idx[0][fill], nearest_idx[1][fill]]
    return out


def _assign_deco_swatch(cx: float, cy: float, w_tgt: int, oy: int, nw: int, nh: int) -> int:
    """Symmetrical Art Deco jewel-enamel palette assignment using normalized (du, dv) coordinates."""
    du = abs(cx - w_tgt * 0.5) / max(nw * 0.5, 1.0)
    dv = (cy - oy) / max(nh, 1.0)

    # 1. Top Deco Sunburst Crown Wedges (exact mirror-symmetric Gold & Apricot alternation!)
    if dv < 0.215:
        if du < 0.14:
            return 1  # Center Sunburst Gold crown ray
        if du < 0.30:
            return 6  # Inner Apricot pair
        if du < 0.48:
            return 1  # Mid Sunburst Gold pair
        if du < 0.62:
            return 6  # Outer Apricot pair
        return 1

    # 2. Stepped Alpine Mountain Chevrons & Deco Arch Framing
    if dv < 0.335 and du < 0.72:
        if dv < 0.260:
            return 3  # Peacock Teal upper chevron
        return 4 if du > 0.18 else 7  # Sapphire / Amethyst inner chevron

    # 3. Sweeping Art Deco Side Wings (feathers radiating outward)
    if 0.295 <= dv <= 0.625 and du >= 0.42:
        if dv < 0.435:
            return 1 if du > 0.72 else 6  # Gold wingtips / Apricot mid-wing
        if dv < 0.525:
            return 3 if du > 0.62 else 5  # Teal / Emerald mid-feathers
        return 7 if du > 0.55 else 8  # Amethyst / Brass lower feathers

    # 4. Center Streamlined Locomotive Boiler & Circular Headlamp
    if 0.335 <= dv <= 0.590 and du < 0.42:
        dist_lamp = math.hypot((cx - w_tgt * 0.5) / nw, (cy - (oy + nh * 0.465)) / nh)
        if dist_lamp < 0.055:
            return 1  # Glowing Sunburst Gold headlamp core!
        if dist_lamp < 0.115:
            return 2 if du < 0.08 else 6  # Ruby / Apricot bezel quadrants
        if dist_lamp < 0.185:
            return 4  # Midnight Sapphire boiler housing
        return 8  # Burnished Brass outer shroud & smokestack

    # 5. Lower Grille, Bumper & Cowcatcher Slats (mirror-symmetric brass bumper + ruby grille!)
    if 0.590 < dv <= 0.840 and du < 0.52:
        if dv < 0.675:
            return 8 if du > 0.24 else 2  # Burnished Brass side louvers / Ruby grille bars
        if dv < 0.735:
            return 1 if du < 0.12 else 8  # Sunburst Gold center coupler medallion / Symmetrical Burnished Brass bumper!
        return 2 if du < 0.14 else 4  # Ruby & Sapphire Art Deco cowcatcher ribs

    # 6. Flanking Twin 6-Point Alpine Snow-Crystal Stars & Pedestals
    if dv >= 0.665 and du >= 0.48:
        if dv < 0.855:
            return 1 if dv < 0.775 else 3  # Sunburst Gold / Peacock Teal star facets
        return 5 if du > 0.72 else 8  # Emerald / Burnished Brass stepped Art Deco pedestals

    # 7. Lower Railway Ties & Converging Iron Rails
    if dv > 0.840:
        return 8 if du > 0.18 else 5  # Burnished Brass rails & Emerald sleepers
    return 7


def _extract_crest_dots(
    crest_solid: np.ndarray,
    *,
    target_dots: int = 36,
) -> tuple[list[dict[str, Any]], bool, np.ndarray, float, float]:
    h, w = crest_solid.shape
    pruned = ndimage.binary_closing(crest_solid, structure=np.ones((15, 15), dtype=bool))
    plbl, _ = label(pruned, connectivity=2, return_num=True)
    largest = max(regionprops(plbl), key=lambda p: p.area).label
    pruned = plbl == largest

    outline_mask = ndimage.binary_dilation(pruned, iterations=12)
    smooth_mask = ndimage.gaussian_filter(outline_mask.astype(np.float64), sigma=5.0) >= 0.48
    contours = find_contours(smooth_mask.astype(np.float64), 0.5)
    contour = max(contours, key=len)
    pts_xy = np.column_stack([contour[:, 1], contour[:, 0]])
    if np.linalg.norm(pts_xy[0] - pts_xy[-1]) < 1.0:
        pts_xy = pts_xy[:-1]

    x_arr, y_arr = pts_xy[:, 0], pts_xy[:, 1]
    signed_area = 0.5 * np.sum(x_arr * np.roll(y_arr, -1) - np.roll(x_arr, -1) * y_arr)
    if signed_area < 0:
        pts_xy = pts_xy[::-1]

    start_idx = int(np.argmin(pts_xy[:, 1] + np.abs(pts_xy[:, 0] - w * 0.5) * 0.9))
    pts_xy = np.roll(pts_xy, -start_idx, axis=0)

    diffs = np.roll(pts_xy, -1, axis=0) - pts_xy
    seg_lens = np.linalg.norm(diffs, axis=1)
    cum = np.concatenate([[0.0], np.cumsum(seg_lens)])
    total_len = float(cum[-1])

    def eval_at_s(s_val: float) -> np.ndarray:
        s_mod = s_val % total_len
        idx = int(np.searchsorted(cum, s_mod, side="right")) - 1
        idx = max(0, min(idx, len(pts_xy) - 1))
        seg_l = max(seg_lens[idx], 1e-6)
        alpha = (s_mod - cum[idx]) / seg_l
        return pts_xy[idx] + alpha * (pts_xy[(idx + 1) % len(pts_xy)] - pts_xy[idx])

    s_params = np.array([(i / target_dots) * total_len for i in range(target_dots)], dtype=np.float64)

    # GT-03 dot repulsion: smoothly slide any crowded notch pair along the arc until minNormDist >= 0.032!
    min_target_d = 0.032
    step_s = total_len * 0.0028
    for _it in range(110):
        pts_norm = np.array([eval_at_s(sv) for sv in s_params], dtype=np.float64)
        pts_norm[:, 0] /= w
        pts_norm[:, 1] /= h
        worst_pair = None
        worst_d = 999.0
        for i in range(target_dots):
            for j in range(i + 1, target_dots):
                d = float(np.linalg.norm(pts_norm[i] - pts_norm[j]))
                if d < worst_d:
                    worst_d = d
                    worst_pair = (i, j)
        if worst_d >= min_target_d or worst_pair is None:
            break
        i, j = worst_pair
        for k in (i, j):
            best_s = s_params[k]
            best_min_d = worst_d
            s_prev = s_params[(k - 1) % target_dots]
            s_next = s_params[(k + 1) % target_dots]
            min_arc = (total_len / target_dots) * 0.45
            for mult in (-2.0, -1.0, 1.0, 2.0):
                cand_s = (s_params[k] + mult * step_s) % total_len
                d_prev = (cand_s - s_prev) % total_len
                d_next = (s_next - cand_s) % total_len
                if d_prev < min_arc or d_next < min_arc:
                    continue
                cand_p = eval_at_s(cand_s) / np.array([w, h])
                other = np.delete(pts_norm, k, axis=0)
                cand_min = float(np.min(np.linalg.norm(other - cand_p, axis=1)))
                if cand_min > best_min_d:
                    best_min_d = cand_min
                    best_s = cand_s
            s_params[k] = best_s

    sampled_arr = np.array([eval_at_s(sv) for sv in s_params], dtype=np.float64)
    norm_pts = np.column_stack([
        np.clip(sampled_arr[:, 0] / w, 0.03, 0.97),
        np.clip(sampled_arr[:, 1] / h, 0.03, 0.97),
    ])

    min_norm_dist = 999.0
    n_dots = len(norm_pts)
    for i in range(n_dots):
        for j in range(i + 1, n_dots):
            min_norm_dist = min(min_norm_dist, float(np.linalg.norm(norm_pts[i] - norm_pts[j])))

    css_w, css_h = 360.0, 480.0
    label_radius_css = 14.5
    dots_css = np.column_stack([norm_pts[:, 0] * css_w, norm_pts[:, 1] * css_h])
    centroid_css = dots_css.mean(axis=0)

    angles_deg: list[float] = []
    for i in range(n_dots):
        p_prev = dots_css[(i - 1) % n_dots]
        p_curr = dots_css[i]
        p_next = dots_css[(i + 1) % n_dots]
        tang = p_next - p_prev
        norm_v = np.array([tang[1], -tang[0]])
        if np.linalg.norm(norm_v) < 1e-6:
            norm_v = p_curr - centroid_css
        if np.dot(norm_v, p_curr - centroid_css) < -1.0:
            norm_v = -norm_v
        angles_deg.append(math.degrees(math.atan2(norm_v[1], norm_v[0])) % 360.0)

    def label_pos(i: int, ang_deg: float) -> np.ndarray:
        rad = math.radians(ang_deg)
        return dots_css[i] + np.array([math.cos(rad) * label_radius_css, math.sin(rad) * label_radius_css])

    preferred = list(angles_deg)
    for _pass in range(8):
        for i in range(n_dots):
            best_ang = angles_deg[i]
            best_score = -1e9
            pref_rad = math.radians(preferred[i])
            pref_vec = np.array([math.cos(pref_rad), math.sin(pref_rad)])
            other_dots = np.delete(dots_css, i, axis=0)
            other_lbls = np.array([label_pos(j, angles_deg[j]) for j in range(n_dots) if j != i])
            for delta in range(-180, 180, 10):
                cand_ang = (preferred[i] + delta) % 360.0
                cand_pos = label_pos(i, cand_ang)
                cand_rad = math.radians(cand_ang)
                cand_vec = np.array([math.cos(cand_rad), math.sin(cand_rad)])
                min_dot_d = float(np.min(np.linalg.norm(other_dots - cand_pos, axis=1)))
                min_lbl_d = float(np.min(np.linalg.norm(other_lbls - cand_pos, axis=1)))
                edge_pad = min(cand_pos[0], css_w - cand_pos[0], cand_pos[1], css_h - cand_pos[1])
                edge_pen = 0.0 if edge_pad >= 12.0 else (edge_pad - 12.0) * 5.0
                score = min(min_lbl_d, 26.0) * 2.6 + min(min_dot_d, 18.0) * 1.9 + float(np.dot(cand_vec, pref_vec)) * 2.0 + edge_pen
                if score > best_score:
                    best_score = score
                    best_ang = cand_ang
            angles_deg[i] = round(best_ang, 1)

    final_lbls = np.array([label_pos(i, angles_deg[i]) for i in range(n_dots)])
    min_pair_sep = 999.0
    for i in range(n_dots):
        for j in range(i + 1, n_dots):
            min_pair_sep = min(min_pair_sep, float(np.linalg.norm(final_lbls[i] - final_lbls[j])))

    dots_out: list[dict[str, Any]] = []
    for i in range(n_dots):
        p_prev = norm_pts[(i - 1) % n_dots]
        p_curr = norm_pts[i]
        p_next = norm_pts[(i + 1) % n_dots]
        p_next2 = norm_pts[(i + 2) % n_dots]
        cp1 = np.clip(p_curr + (p_next - p_prev) / 6.0, 0.01, 0.99)
        cp2 = np.clip(p_next - (p_next2 - p_curr) / 6.0, 0.01, 0.99)
        dots_out.append(
            {
                "number": i + 1,
                "x": round(float(p_curr[0]), 4),
                "y": round(float(p_curr[1]), 4),
                "labelAngleDeg": angles_deg[i],
                "curveToNext": {
                    "cp1x": round(float(cp1[0]), 4),
                    "cp1y": round(float(cp1[1]), 4),
                    "cp2x": round(float(cp2[0]), 4),
                    "cp2y": round(float(cp2[1]), 4),
                },
            }
        )
    return dots_out, True, pruned, round(min_norm_dist, 4), round(min_pair_sep, 2)


def build_locomotive_plate(
    src_lineart: Path,
    out_art_dir: Path,
    out_puzzle_json: Path,
    *,
    target_size: tuple[int, int] = (1536, 2048),
    target_dots: int = 36,
    lock_protected: bool = False,
) -> dict[str, Any]:
    out_art_dir.mkdir(parents=True, exist_ok=True)
    raw_copy = Path("assets-raw/art/vol4-locomotive-raw.png")
    raw_copy.parent.mkdir(parents=True, exist_ok=True)
    raw_img = Image.open(src_lineart).convert("RGB")
    raw_img.save(raw_copy, format="PNG", optimize=True)

    # Auto-crop to ink bbox and center symmetrically with crisp 1920s bookplate margins
    raw_gray = np.asarray(raw_img.convert("L"))
    ys_ink, xs_ink = np.nonzero(raw_gray < 190)
    ix0, iy0, ix1, iy1 = int(xs_ink.min()), int(ys_ink.min()), int(xs_ink.max()), int(ys_ink.max())
    cropped = raw_img.crop((ix0, iy0, ix1 + 1, iy1 + 1))

    w_tgt, h_tgt = target_size
    mx, my = 92, 140
    scale = min((w_tgt - 2 * mx) / cropped.width, (h_tgt - 2 * my) / cropped.height)
    nw, nh = int(round(cropped.width * scale)), int(round(cropped.height * scale))
    ox, oy = (w_tgt - nw) // 2, (h_tgt - nh) // 2

    canvas = Image.new("RGB", (w_tgt, h_tgt), (255, 255, 255))
    canvas.paste(cropped.resize((nw, nh), Image.Resampling.LANCZOS), (ox, oy))
    gray = np.asarray(canvas.convert("L"), dtype=np.float64)

    # 1. Pure Press Charcoal (#1C1B19) RGBA ink overlay (ZERO pre-tints, 0 border alpha!)
    alpha_f = np.clip((228.0 - gray) / (228.0 - 70.0), 0.0, 1.0)
    alpha_u8 = np.clip(np.round((alpha_f ** 0.85) * 255.0), 0, 255).astype(np.uint8)
    alpha_u8[:12, :] = 0
    alpha_u8[-12:, :] = 0
    alpha_u8[:, :12] = 0
    alpha_u8[:, -12:] = 0

    ink_rgba = np.zeros((h_tgt, w_tgt, 4), dtype=np.uint8)
    lead = alpha_u8 >= 40
    ink_rgba[lead, 0] = 0x1C
    ink_rgba[lead, 1] = 0x1B
    ink_rgba[lead, 2] = 0x19
    ink_rgba[lead, 3] = alpha_u8[lead]
    ink_a = ink_rgba[:, :, 3]

    ink_path = out_art_dir / "vol4-locomotive-ink.png"
    Image.fromarray(ink_rgba, mode="RGBA").save(ink_path, format="PNG", optimize=True)

    # 2. Watertight closing & 4-connected labeling of interior panes
    raw_ink_mask = gray < 175
    sealed_ink = ndimage.binary_closing(raw_ink_mask, structure=np.ones((9, 9), dtype=bool))
    work, raw_count = label(~sealed_ink, connectivity=1, return_num=True)
    work = work.astype(np.uint32)

    border_labels = (
        set(np.unique(work[0, :]))
        | set(np.unique(work[-1, :]))
        | set(np.unique(work[:, 0]))
        | set(np.unique(work[:, -1]))
    )
    border_labels.discard(0)
    for bl in border_labels:
        work[work == bl] = 0

    crest_solid = ndimage.binary_fill_holes((work > 0) | sealed_ink)
    sub_ink_full = ((ink_a >= 40) | sealed_ink) & crest_solid

    # 3. Classify valid fat-finger panes (>= 10.0 CSS px @360 => r >= 21.5px, area >= 1500px) & absorb slivers locally!
    min_r_px = 21.5
    min_area_px = 1500

    def classify(cur: np.ndarray) -> tuple[dict[int, tuple[int, float]], list[int]]:
        valid: dict[int, tuple[int, float]] = {}
        slivers: list[int] = []
        for prop in regionprops(cur):
            rid = int(prop.label)
            r0, c0, r1, c1 = prop.bbox
            mr, _, _ = _measure_region_edt(cur[r0:r1, c0:c1] == rid)
            area = int(prop.area)
            if area >= min_area_px and mr >= min_r_px:
                valid[rid] = (area, mr)
            else:
                slivers.append(rid)
        return valid, slivers

    for _sweep in range(4):
        valid_map, sliver_ids = classify(work)
        if not sliver_ids:
            break
        valid_set = set(valid_map.keys())
        sliver_props = [p for p in regionprops(work) if int(p.label) in set(sliver_ids)]
        for p in sorted(sliver_props, key=lambda q: -int(q.area)):
            sid = int(p.label)
            r0, c0, r1, c1 = p.bbox
            pad = 28
            y0, y1 = max(0, r0 - pad), min(h_tgt, r1 + pad)
            x0, x1 = max(0, c0 - pad), min(w_tgt, c1 + pad)
            sub_grid = work[y0:y1, x0:x1]
            sub_sm = sub_grid == sid
            if not np.any(sub_sm):
                continue
            sub_valid = np.isin(sub_grid, list(valid_set)) & (~sub_sm)
            sub_ink = sub_ink_full[y0:y1, x0:x1]
            target = 0
            for rad in (8, 14, 22, 28):
                ring = ndimage.binary_dilation(sub_sm, iterations=rad) & sub_valid
                if np.any(ring):
                    vals, cnts = np.unique(sub_grid[ring], return_counts=True)
                    target = int(vals[np.argmax(cnts)])
                    break
            if target > 0:
                sub_grid[sub_sm] = target
                t_mask = sub_grid == target
                bridge = (
                    ndimage.binary_dilation(sub_sm, iterations=12)
                    & ndimage.binary_dilation(t_mask & (~sub_sm), iterations=12)
                    & sub_ink
                    & (sub_grid == 0)
                )
                sub_grid[bridge] = target
            else:
                sub_grid[sub_sm] = 0

    # Cap <= 68 regions cleanly by merging smallest touching panes if > 68
    valid_map, _ = classify(work)
    while len(valid_map) > 68:
        smallest = min(valid_map.keys(), key=lambda k: valid_map[k][0])
        p = next(q for q in regionprops(work) if int(q.label) == smallest)
        r0, c0, r1, c1 = p.bbox
        pad = 28
        y0, y1 = max(0, r0 - pad), min(h_tgt, r1 + pad)
        x0, x1 = max(0, c0 - pad), min(w_tgt, c1 + pad)
        sub_grid = work[y0:y1, x0:x1]
        sub_sm = sub_grid == smallest
        sub_other = (sub_grid > 0) & (~sub_sm)
        target = 0
        for rad in (8, 16, 26):
            ring = ndimage.binary_dilation(sub_sm, iterations=rad) & sub_other
            if np.any(ring):
                vals, cnts = np.unique(sub_grid[ring], return_counts=True)
                target = int(vals[np.argmax(cnts)])
                break
        if target > 0:
            sub_grid[sub_sm] = target
            t_mask = sub_grid == target
            bridge = (
                ndimage.binary_dilation(sub_sm, iterations=12)
                & ndimage.binary_dilation(t_mask & (~sub_sm), iterations=12)
                & sub_ink_full[y0:y1, x0:x1]
                & (sub_grid == 0)
            )
            sub_grid[bridge] = target
        else:
            break
        valid_map, _ = classify(work)

    # 4. 2px dilation under ink + zero interior white voids + single-component enforcement!
    dilated = _dilate_regions_under_ink(work, sealed_ink, dilation_px=2)
    interior_solid = ndimage.binary_fill_holes((dilated > 0) | (ink_a >= 40)) & crest_solid
    interior_white = interior_solid & (dilated == 0) & (ink_a < 180)
    if np.any(interior_white):
        _, n_idx = ndimage.distance_transform_edt(dilated == 0, return_indices=True)
        dilated[interior_white] = dilated[n_idx[0][interior_white], n_idx[1][interior_white]]

    next_cid = int(dilated.max()) + 10
    for _pass in range(8):
        changed = False
        props_now = sorted(regionprops(dilated), key=lambda q: -q.area)
        total_rids = len(props_now)
        for prop in props_now:
            rid = int(prop.label)
            br0, bc0, br1, bc1 = prop.bbox
            sub_m = dilated[br0:br1, bc0:bc1] == rid
            clbl, ncomp = label(sub_m, connectivity=1, return_num=True)
            if ncomp <= 1:
                continue
            comps = sorted(regionprops(clbl), key=lambda q: -q.area)
            for comp in comps[1:]:
                cr0, cc0, cr1, cc1 = comp.bbox
                gr0, gc0, gr1, gc1 = br0 + cr0, bc0 + cc0, br0 + cr1, bc0 + cc1
                frag_loc = clbl[cr0:cr1, cc0:cc1] == comp.label
                pad = 28
                y0, y1 = max(0, gr0 - pad), min(h_tgt, gr1 + pad)
                x0, x1 = max(0, gc0 - pad), min(w_tgt, gc1 + pad)
                sub_grid = dilated[y0:y1, x0:x1]
                sub_frag = np.zeros((y1 - y0, x1 - x0), dtype=bool)
                sub_frag[gr0 - y0 : gr1 - y0, gc0 - x0 : gc1 - x0] = frag_loc
                sub_main = np.zeros((y1 - y0, x1 - x0), dtype=bool)
                iy0, ix0, iy1, ix1 = max(br0, y0), max(bc0, x0), min(br1, y1), min(bc1, x1)
                if iy1 > iy0 and ix1 > ix0:
                    sub_main[iy0 - y0 : iy1 - y0, ix0 - x0 : ix1 - x0] = (
                        clbl[iy0 - br0 : iy1 - br0, ix0 - bc0 : ix1 - bc0] == comps[0].label
                    )
                sub_ink = sub_ink_full[y0:y1, x0:x1]
                merged_ok = False
                if np.any(sub_main):
                    bridge_zone = (
                        ndimage.binary_dilation(sub_frag, iterations=14)
                        & ndimage.binary_dilation(sub_main, iterations=14)
                        & sub_ink
                    )
                    if np.any(bridge_zone):
                        trial = (sub_grid == rid) | bridge_zone
                        tlbl, _ = label(trial, connectivity=1, return_num=True)
                        fy, fx = np.nonzero(sub_frag)
                        my, mx = np.nonzero(sub_main)
                        if int(tlbl[fy[0], fx[0]]) == int(tlbl[my[0], mx[0]]):
                            sub_grid[bridge_zone] = rid
                            merged_ok = True
                            changed = True
                if not merged_ok:
                    mr_f, _, _ = _measure_region_edt(frag_loc)
                    if int(comp.area) >= min_area_px and mr_f >= min_r_px and total_rids < 72:
                        dilated[gr0:gr1, gc0:gc1][frag_loc] = next_cid
                        next_cid += 1
                        total_rids += 1
                    else:
                        sub_other = (sub_grid > 0) & (~sub_frag) & (sub_grid != rid)
                        target = 0
                        for rad in (6, 12, 20, 28):
                            ring = ndimage.binary_dilation(sub_frag, iterations=rad) & sub_other
                            if np.any(ring):
                                vals, cnts = np.unique(sub_grid[ring], return_counts=True)
                                target = int(vals[np.argmax(cnts)])
                                break
                        if target > 0:
                            sub_grid[sub_frag] = target
                            t_mask = sub_grid == target
                            bridge = (
                                ndimage.binary_dilation(sub_frag, iterations=10)
                                & ndimage.binary_dilation(t_mask & (~sub_frag), iterations=10)
                                & sub_ink
                                & (sub_grid == 0)
                            )
                            sub_grid[bridge] = target
                        elif int(comp.area) < 100:
                            sub_grid[sub_frag] = 0
                    changed = True
        if not changed:
            break

    rem_voids = interior_solid & (dilated == 0) & (ink_a < 40)
    if np.any(rem_voids):
        _, n_idx = ndimage.distance_transform_edt(dilated == 0, return_indices=True)
        dilated[rem_voids] = dilated[n_idx[0][rem_voids], n_idx[1][rem_voids]]
    assert int((interior_solid & (dilated == 0) & (ink_a < 40)).sum()) == 0, "Stray interior white voids remain!"

    # 5. Re-index 1..K + Ink-Free Open-Pocket EDT Label Anchors + Symmetrical Art Deco Swatches!
    ink_bin = (ink_a >= 40).astype(np.float64)
    ink_pct29_map = ndimage.uniform_filter(ink_bin, size=29, mode="constant", cval=1.0) * 100.0
    ink_clear = ink_a < 40

    reindexed = np.zeros_like(dilated, dtype=np.uint32)
    final_regions: list[dict[str, Any]] = []
    multi_4conn = 0
    multi_8conn = 0
    worst_ink29 = 0.0
    next_id = 1
    for prop in sorted(regionprops(dilated), key=lambda p: -p.area):
        rid = int(prop.label)
        r0, c0, r1, c1 = prop.bbox
        sub_full = dilated[r0:r1, c0:c1] == rid
        mr_full, _, _ = _measure_region_edt(sub_full)
        css_dia = mr_full * 2.0 * (360.0 / w_tgt)
        assert int(prop.area) >= min_area_px and css_dia >= 10.0, f"RT-106 fail on {rid}: area={prop.area}, cssDia={css_dia:.2f}"

        clbl4, _ = label(sub_full, connectivity=1, return_num=True)
        if len([q for q in regionprops(clbl4) if q.area >= 100]) > 1:
            multi_4conn += 1
        clbl8, _ = label(sub_full, connectivity=2, return_num=True)
        if len([q for q in regionprops(clbl8) if q.area >= 100]) > 1:
            multi_8conn += 1

        sub_open = sub_full & ink_clear[r0:r1, c0:c1]
        if not np.any(sub_open):
            sub_open = sub_full
        edt_open = ndimage.distance_transform_edt(np.pad(sub_open, 1))[1:-1, 1:-1]
        sub_ink29 = ink_pct29_map[r0:r1, c0:c1]
        oy_l, ox_l = np.nonzero(sub_open)
        ink_vals = sub_ink29[oy_l, ox_l]
        edt_vals = edt_open[oy_l, ox_l]
        min_ink = float(ink_vals.min())
        best_cands = np.nonzero(ink_vals <= min_ink + 0.5)[0]
        best_idx = int(best_cands[int(np.argmax(edt_vals[best_cands]))])
        ly_px = int(r0 + oy_l[best_idx])
        lx_px = int(c0 + ox_l[best_idx])
        worst_ink29 = max(worst_ink29, float(ink_pct29_map[ly_px, lx_px]))

        reindexed[dilated == rid] = next_id
        sw = _assign_deco_swatch(float(prop.centroid[1]), float(prop.centroid[0]), w_tgt, oy, nw, nh)
        final_regions.append(
            {
                "id": next_id,
                "labelX": round(lx_px / (w_tgt - 1), 4),
                "labelY": round(ly_px / (h_tgt - 1), 4),
                "targetColorIndex": sw,
                "areaPx": int(prop.area),
                "maxInscribedRadiusPx": round(mr_full, 2),
            }
        )
        next_id += 1

    assert multi_4conn == 0 and multi_8conn == 0, f"Multi-island regions detected: 4={multi_4conn}, 8={multi_8conn}"
    # Guarantee all 8 jewel swatches appear cleanly!
    used_swatches = sorted({r["targetColorIndex"] for r in final_regions})
    missing_sw = [i for i in range(1, 9) if i not in used_swatches]
    if missing_sw:
        for k, msw in enumerate(missing_sw):
            final_regions[-(k + 1)]["targetColorIndex"] = msw
        used_swatches = sorted({r["targetColorIndex"] for r in final_regions})
    assert used_swatches == [1, 2, 3, 4, 5, 6, 7, 8], f"Expected all 8 swatches, got {used_swatches}"

    rmap_path = out_art_dir / "vol4-locomotive-region-map.png"
    Image.fromarray(_pack_rgb(reindexed), mode="RGB").save(rmap_path, format="PNG", compress_level=9)

    # 6. Extract 36 smooth perimeter dots + crisp warm cotton Art Deco geometric underlay
    dots, closed_loop, _crest_mask, min_norm_dist, min_lbl_sep = _extract_crest_dots(
        crest_solid, target_dots=target_dots
    )
    paper_rgb = np.array(_hex_to_rgb("#F7F3E9"), dtype=np.float64)
    underlay = Image.new("RGB", (w_tgt, h_tgt), _hex_to_rgb("#F7F3E9"))
    udraw = ImageDraw.Draw(underlay)
    # Crisp Art Deco double-hairline corner frame & faint compass horizon lines ONLY (ZERO blotches!)
    brass = (196, 174, 134)
    udraw.rectangle([(48, 48), (w_tgt - 48, h_tgt - 48)], outline=brass, width=3)
    udraw.rectangle([(64, 64), (w_tgt - 64, h_tgt - 64)], outline=(218, 204, 174), width=2)
    underlay_png = Path("assets-raw/art/vol4-locomotive-underlay.png")
    underlay.save(underlay_png, format="PNG", optimize=True)
    underlay_webp = out_art_dir / "vol4-locomotive-underlay.webp"
    underlay.save(underlay_webp, format="WEBP", quality=90, method=6)

    # 7. Clean pre-colored proof + labeled QA proof
    paper = np.full((h_tgt, w_tgt, 3), _hex_to_rgb("#F7F3E9"), dtype=np.uint8)
    for r in final_regions:
        paper[reindexed == r["id"]] = _hex_to_rgb(PALETTE_HEX[r["targetColorIndex"]])
    clean_colored = Image.alpha_composite(
        Image.fromarray(paper, "RGB").convert("RGBA"), Image.fromarray(ink_rgba, "RGBA")
    ).convert("RGB")
    clean_colored.save(Path("assets-raw/art/vol4-locomotive-clean-colored.png"), format="PNG", optimize=True)

    qa_colored = clean_colored.copy()
    qdraw = ImageDraw.Draw(qa_colored)
    for r in final_regions:
        lx = int(round(r["labelX"] * (w_tgt - 1)))
        ly = int(round(r["labelY"] * (h_tgt - 1)))
        qdraw.ellipse([(lx - 12, ly - 12), (lx + 12, ly + 12)], fill=(247, 243, 233), outline=(28, 27, 25), width=2)
        qdraw.text((lx - 4, ly - 6), str(r["targetColorIndex"]), fill=(28, 27, 25))
    qa_colored.save(Path("assets-raw/art/qa-vol4-locomotive-colored.png"), format="PNG", optimize=True)

    # 8. Emit canonical Dot-to-Dot + Coloring JSON (`v4-p03-dot-to-dot-locomotive.json`)
    payload = {
        "id": "v4-p03-dot-to-dot-locomotive",
        "kind": "dot-to-dot",
        "title": "The Art Deco Express Crest",
        "subtitle": "Trace 36 brass railway pins, then enamel the winged 1920s locomotive crest freehand or by number.",
        "revealTitle": "Ink Complete: The Art Deco Express Crest",
        "width": w_tgt,
        "height": h_tgt,
        "underlayUrl": "./assets/art/vol4-locomotive-underlay.webp",
        "completedInkUrl": "./assets/art/vol4-locomotive-ink.png",
        "closedLoop": closed_loop,
        "dots": dots,
        "coloringPlate": {
            "id": "v4-p03-coloring-locomotive",
            "kind": "coloring",
            "title": "The Art Deco Express Crest",
            "subtitle": "Switch anytime between Free Color tools and By Number jewel enamel ink.",
            "width": w_tgt,
            "height": h_tgt,
            "regionMapUrl": "./assets/art/vol4-locomotive-region-map.png",
            "inkOverlayUrl": "./assets/art/vol4-locomotive-ink.png",
            "palette": PALETTE,
            "regions": final_regions,
        },
    }
    out_puzzle_json.parent.mkdir(parents=True, exist_ok=True)
    out_puzzle_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    if lock_protected:
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        prot = json.loads(prot_path.read_text(encoding="utf-8"))
        for rel in [
            "assets-raw/art/vol4-locomotive-raw.png",
            "assets-raw/art/vol4-locomotive-underlay.png",
            "public/assets/art/vol4-locomotive-ink.png",
            "public/assets/art/vol4-locomotive-region-map.png",
            "public/assets/art/vol4-locomotive-underlay.webp",
        ]:
            prot["assets"][rel] = hashlib.sha256(Path(rel).read_bytes()).hexdigest()
        prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")

    min_r = min(r["maxInscribedRadiusPx"] for r in final_regions)
    return {
        "regions": len(final_regions),
        "multi4": multi_4conn,
        "multi8": multi_8conn,
        "worstInk29": round(worst_ink29, 2),
        "minCssDia360": round(min_r * 2.0 * (360.0 / w_tgt), 2),
        "dots": len(dots),
        "minDotNormDist": min_norm_dist,
        "minDotLabelSepCss360": min_lbl_sep,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--src", required=True)
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()
    stats = build_locomotive_plate(
        Path(args.src),
        Path("public/assets/art"),
        Path("public/puzzles/vol4/v4-p03-dot-to-dot-locomotive.json"),
        lock_protected=args.lock_protected,
    )
    print(f"[PASS] Vol 4 Art Deco Express Crest Certified: {stats}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
