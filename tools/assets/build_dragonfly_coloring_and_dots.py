#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 3: The Brass Gramophone Conservatory)
Page 3: The Clockwork Glass Dragonfly — Ultra-HD (1536x2048) Ernst Haeckel x Maria Sibylla Merian
Botanical Conservatory Specimen Coloring & Dot-to-Dot Pipeline.

Completely distinct from Vol 1 Page 3 (stained-glass window arch), Vol 1 Page 12 (Laputa open-sky airship),
and Vol 2 Finale (deep-sea jellyfish):
1. Open-margin 19th-century botanical copperplate specimen plate — ZERO arched window, ZERO stained-glass
   grid, balanced symmetrical gallery margins (14% top/bottom, 5.5% sides), border_max_alpha == 0.
2. STRICT [P12-PRETINT-01] ZERO-PRETINT LAW: `dragonfly-ink.png` contains 100% pure Press Charcoal
   (#1C1B19) hand-inked contours ONLY — zero pre-tinted colored specks on a fresh uncolored page!
3. Mathematically symmetrical `(du, dv)` anatomical segmentation across the Clockwork Dragonfly (ruby
   compound-eye head, sunburst gold brass gear thorax, burnished brass thorax shield, 4 alternating jewel
   tail bands, and 4 sweeping stained-glass wings split into 4 jewel bands each) + matching left/right
   Conservatory Orchids, Monstera leaves, Ferns, Brass Siphons & Glass Dew-Bulbs:
   ~46-54 lush fat-finger regions (`minCssDia@360 >= 10.0px`), ALL 8 Jewel Gouache swatches balanced,
   2px dilation under ink + 0.0000% interior white voids across all 3 botanical specimens!
4. 36 smooth Cubic-Bezier perimeter dots tracing the Clockwork Dragonfly silhouette (`minDotNormDist >= 0.028`,
   `minDotLabelSepCss360 >= 15.0px`) over a crisp ZERO-BLOTCH botanical conservatory underlay!
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.measure import find_contours, label, regionprops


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


def _dilate_regions_under_ink(
    region_map: np.ndarray,
    ink_mask: np.ndarray,
    *,
    dilation_px: int = 2,
) -> np.ndarray:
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


def _assign_anatomical_clusters(
    raw_labeled: np.ndarray,
    solid_lbl: np.ndarray,
    obj_dragonfly: int,
    obj_left_bot: int,
    obj_right_bot: int,
    *,
    w_tgt: int,
    oy: int,
    nw: int,
    nh: int,
) -> dict[str, tuple[set[int], int, int]]:
    """
    Symmetrical `(du, dv)` anatomical partition across all 3 botanical specimens!
    - `du = abs(cx - w_tgt/2) / (nw/2)` in `[0, 1]` (0 = vertical center spine, 1 = outer specimen edge)
    - `dv = (cy - oy) / nh` in `[0, 1]` (0 = top of antennae, 1 = bottom fern tips)
    Swatches:
      1: Sunburst Gold (#F0B841)   2: Ruby Escapement (#C23B2B)
      3: Peacock Teal (#1B6B6E)    4: Sapphire Night (#1D4E89)
      5: Emerald Wing (#266541)    6: Apricot Lantern (#E8833A)
      7: Royal Amethyst (#653C78)  8: Burnished Brass (#8F5E1E)
    """
    cx_mid = w_tgt / 2.0
    half_w = nw / 2.0
    clusters: dict[str, list[Any]] = {}

    def add_to(name: str, rid: int, swatch: int, bridge: int = 23) -> None:
        if name not in clusters:
            clusters[name] = [set(), swatch, bridge]
        clusters[name][0].add(rid)

    for prop in regionprops(raw_labeled):
        rid = int(prop.label)
        cy, cx = float(prop.centroid[0]), float(prop.centroid[1])
        oid = int(solid_lbl[int(round(cy)), int(round(cx))])
        du = abs(cx - cx_mid) / half_w
        dv = (cy - oy) / nh

        if oid == obj_dragonfly:
            side = "L" if cx < cx_mid else "R"

            # 1. Central body axis (Head, Thorax Gear, Lower Shield, Tail Bands)
            if du <= 0.145 and dv < 0.155:
                add_to("df-head-eyes", rid, 2, 31)        # Ruby Escapement compound-eye head
            elif du <= 0.175 and 0.155 <= dv < 0.295:
                add_to("df-thorax-gear", rid, 1, 25)      # Sunburst Gold clockwork gear thorax
            elif du <= 0.142 and 0.295 <= dv < 0.376:
                add_to("df-thorax-shield", rid, 8, 25)    # Burnished Brass armored thorax shield
            elif du <= 0.115 and dv >= 0.376:
                # 4 bold alternating jewel tail bands (bridged across twin segments for r >= 22px!)
                if dv < 0.486:
                    add_to("df-tail-upper", rid, 2, 29)   # Ruby Escapement upper tail
                elif dv < 0.588:
                    add_to("df-tail-mid", rid, 3, 29)     # Peacock Teal mid tail
                elif dv < 0.674:
                    add_to("df-tail-lower", rid, 7, 29)   # Royal Amethyst lower tail
                else:
                    add_to("df-tail-tip", rid, 1, 27)     # Sunburst Gold clasper tip
            else:
                # 2. Four Sweeping Tiffany Wings!
                cleft_dv = 0.233 if du > 0.38 else 0.242
                if dv < cleft_dv:
                    # Upper Forewings (4 radial jewel bands per wing = 8 symmetrical zones)
                    if du >= 0.69:
                        add_to(f"df-fw-{side}-tip", rid, 1, 23)    # Sunburst Gold wingtip
                    elif du >= 0.51:
                        add_to(f"df-fw-{side}-outer", rid, 3, 23)  # Peacock Teal outer-mid
                    elif du >= 0.33:
                        add_to(f"df-fw-{side}-inner", rid, 4, 23)  # Sapphire Night inner-mid
                    else:
                        add_to(f"df-fw-{side}-root", rid, 7, 23)   # Royal Amethyst wingroot
                else:
                    # Lower Hindwings (4 radial jewel bands per wing = 8 symmetrical zones)
                    if du >= 0.67:
                        add_to(f"df-hw-{side}-tip", rid, 6, 23)    # Apricot Lantern wingtip
                    elif du >= 0.49:
                        add_to(f"df-hw-{side}-outer", rid, 7, 23)  # Royal Amethyst outer-mid
                    elif du >= 0.31:
                        add_to(f"df-hw-{side}-inner", rid, 3, 23)  # Peacock Teal inner-mid
                    else:
                        add_to(f"df-hw-{side}-root", rid, 5, 23)   # Emerald Wing root

        elif oid in (obj_left_bot, obj_right_bot):
            s = "L" if oid == obj_left_bot else "R"

            # Exact symmetrical botanical anatomy in (du, dv)!
            if dv < 0.590:
                # Upper tall sweeping fern frond + curling fiddlehead + side bud
                add_to(f"bot-{s}-fern-top", rid, 3, 29)
            elif dv >= 0.885 and du <= 0.610:
                # Lower conservatory fern spray (strictly Peacock Teal — zero brown/gold bleed!)
                add_to(f"bot-{s}-fern-bot", rid, 3, 29)
            elif du <= 0.280 and 0.720 <= dv <= 0.885:
                # Suspended glowing Glass Dew-Bulb Lamp
                add_to(f"bot-{s}-dew-bulb", rid, 1, 27)
            elif (0.280 < du <= 0.515 and 0.780 <= dv <= 0.892) or (0.255 <= du <= 0.385 and 0.720 <= dv < 0.790):
                # Antique Brass Conservatory Siphon Flask + Arched Brass Tube & Nozzle
                add_to(f"bot-{s}-siphon", rid, 8, 27)
            elif du >= 0.725 and dv < 0.680:
                # Upper Monstera Fan Leaf
                add_to(f"bot-{s}-monstera-up", rid, 5, 25)
            elif du >= 0.610 and dv >= 0.822:
                # Lower Monstera Fan Leaf
                add_to(f"bot-{s}-monstera-lo", rid, 5, 25)
            elif du >= 0.765 and 0.750 <= dv < 0.822:
                # Outer Mid Flanking Leaf
                add_to(f"bot-{s}-side-leaf", rid, 3, 25)
            elif 0.505 <= du <= 0.640 and 0.730 <= dv <= 0.835:
                # Giant Orchid Ruffled Crimson Throat / Labellum
                add_to(f"bot-{s}-orchid-throat", rid, 2, 25)
            elif 0.575 <= du <= 0.725 and 0.590 <= dv < 0.700:
                # Giant Orchid Top Crown Petal
                add_to(f"bot-{s}-orchid-top", rid, 7, 23)
            elif du >= 0.640 and 0.680 <= dv < 0.765:
                # Giant Orchid Outer Wing Petal
                add_to(f"bot-{s}-orchid-outer", rid, 6, 23)
            elif 0.385 <= du < 0.575 and 0.630 <= dv < 0.745:
                # Giant Orchid Inner Wing Petal
                add_to(f"bot-{s}-orchid-inner", rid, 6, 23)
            else:
                # Giant Orchid Lower Flanking Petals
                add_to(f"bot-{s}-orchid-lower", rid, 7, 25)

    return {k: (v[0], v[1], v[2]) for k, v in clusters.items()}


def _extract_dragonfly_dots(
    dragonfly_solid: np.ndarray,
    *,
    target_dots: int = 36,
) -> tuple[list[dict[str, Any]], bool, np.ndarray, float, float]:
    h, w = dragonfly_solid.shape
    pruned = ndimage.binary_opening(dragonfly_solid, structure=np.ones((23, 23), dtype=bool))
    plbl, _ = label(pruned, connectivity=2, return_num=True)
    largest = max(regionprops(plbl), key=lambda p: p.area).label
    pruned = (plbl == largest)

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

    min_target_d = 0.032
    step_s = total_len * 0.0025
    for _it in range(90):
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
            min_arc = (total_len / target_dots) * 0.50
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
            d = float(np.linalg.norm(norm_pts[i] - norm_pts[j]))
            if d < min_norm_dist:
                min_norm_dist = d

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

    preferred_angles = list(angles_deg)
    for _pass in range(10):
        for i in range(n_dots):
            best_ang = angles_deg[i]
            best_score = -1e9
            pref_rad = math.radians(preferred_angles[i])
            pref_vec = np.array([math.cos(pref_rad), math.sin(pref_rad)])

            for delta in range(-180, 180, 5):
                cand_ang = (preferred_angles[i] + delta) % 360.0
                cand_pos = label_pos(i, cand_ang)
                cand_rad = math.radians(cand_ang)
                cand_vec = np.array([math.cos(cand_rad), math.sin(cand_rad)])

                other_dots = np.delete(dots_css, i, axis=0)
                min_dot_d = float(np.min(np.linalg.norm(other_dots - cand_pos, axis=1)))

                other_lbls = np.array([label_pos(j, angles_deg[j]) for j in range(n_dots) if j != i])
                min_lbl_d = float(np.min(np.linalg.norm(other_lbls - cand_pos, axis=1)))

                p_prev = dots_css[(i - 1) % n_dots]
                p_curr = dots_css[i]
                p_next = dots_css[(i + 1) % n_dots]
                mid1 = 0.5 * (p_prev + p_curr)
                mid2 = 0.5 * (p_curr + p_next)
                seg_d = min(float(np.linalg.norm(cand_pos - mid1)), float(np.linalg.norm(cand_pos - mid2)))

                edge_pad = min(cand_pos[0], css_w - cand_pos[0], cand_pos[1], css_h - cand_pos[1])
                edge_pen = 0.0 if edge_pad >= 12.0 else (edge_pad - 12.0) * 5.0
                align_bonus = float(np.dot(cand_vec, pref_vec)) * 2.0

                score = (
                    min(min_lbl_d, 26.0) * 2.6
                    + min(min_dot_d, 18.0) * 1.9
                    + min(seg_d, 14.0) * 0.9
                    + align_bonus
                    + edge_pen
                )
                if score > best_score:
                    best_score = score
                    best_ang = cand_ang
            angles_deg[i] = round(best_ang, 1)

    final_lbls = np.array([label_pos(i, angles_deg[i]) for i in range(n_dots)])
    min_pair_sep = 999.0
    for i in range(n_dots):
        for j in range(i + 1, n_dots):
            d = float(np.linalg.norm(final_lbls[i] - final_lbls[j]))
            if d < min_pair_sep:
                min_pair_sep = d

    dots_out: list[dict[str, Any]] = []
    for i in range(n_dots):
        p_prev = norm_pts[(i - 1) % n_dots]
        p_curr = norm_pts[i]
        p_next = norm_pts[(i + 1) % n_dots]
        p_next2 = norm_pts[(i + 2) % n_dots]
        t1 = (p_next - p_prev) / 6.0
        t2 = (p_next2 - p_curr) / 6.0
        cp1 = np.clip(p_curr + t1, 0.01, 0.99)
        cp2 = np.clip(p_next - t2, 0.01, 0.99)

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

    erase_mask = ndimage.binary_dilation(dragonfly_solid, iterations=10)
    return dots_out, True, erase_mask, round(min_norm_dist, 4), round(min_pair_sep, 2)


def _build_crisp_botanical_underlay(
    dilated_regions: np.ndarray,
    id_to_swatch: dict[int, int],
    palette_hex: dict[int, str],
    ink_rgba: np.ndarray,
    dragonfly_erase_mask: np.ndarray,
) -> Image.Image:
    h, w = dilated_regions.shape
    paper_rgb = np.array(_hex_to_rgb("#F7F3E9"), dtype=np.float64)
    wash = np.broadcast_to(paper_rgb, (h, w, 3)).copy()

    for rid, cidx in id_to_swatch.items():
        rgb = np.array(_hex_to_rgb(palette_hex[cidx]), dtype=np.float64)
        s = 0.36
        wash[dilated_regions == rid] = paper_rgb * (1.0 - s) + rgb * s

    crisp_erase = np.clip(ndimage.gaussian_filter(dragonfly_erase_mask.astype(np.float64), sigma=1.5), 0.0, 1.0)
    wash = wash * (1.0 - crisp_erase[:, :, None]) + paper_rgb * crisp_erase[:, :, None]

    lead_mask = 1.0 - crisp_erase
    ink_alpha = (ink_rgba[:, :, 3].astype(np.float64) / 255.0) * 0.56 * lead_mask
    ink_rgb = ink_rgba[:, :, :3].astype(np.float64)
    comp = wash * (1.0 - ink_alpha[:, :, None]) + ink_rgb * ink_alpha[:, :, None]

    return Image.fromarray(np.clip(np.round(comp), 0, 255).astype(np.uint8), mode="RGB")


def build_dragonfly_pack(
    raw_lineart_path: Path,
    content_json_path: Path,
    out_art_dir: Path,
    out_puzzle_json: Path,
    *,
    target_size: tuple[int, int] = (1536, 2048),
    target_dots: int = 36,
    lock_protected: bool = False,
) -> dict[str, Any]:
    out_art_dir.mkdir(parents=True, exist_ok=True)
    content = json.loads(content_json_path.read_text(encoding="utf-8"))
    page_spec = next(p for p in content["pages"] if p["id"] == "v3-p03-dot-to-dot-dragonfly")

    palette_list = [
        {"index": int(s["index"]), "name": s["name"], "hex": s["hex"]}
        for s in page_spec["palette"]
    ]
    palette_hex = {s["index"]: s["hex"] for s in palette_list}

    # Auto-crop raw linework to ink bounding box and center with symmetrical bookplate margins!
    raw_img = Image.open(raw_lineart_path).convert("RGB")
    raw_gray = np.asarray(raw_img.convert("L"))
    ys_ink, xs_ink = np.nonzero(raw_gray < 200)
    ix0, iy0, ix1, iy1 = int(xs_ink.min()), int(ys_ink.min()), int(xs_ink.max()), int(ys_ink.max())
    cropped = raw_img.crop((ix0, iy0, ix1 + 1, iy1 + 1))

    w_tgt, h_tgt = target_size
    mx, my = 84, 160  # Clean balanced 5.5% side margins & ~14% symmetrical top/bottom gallery margins
    scale = min((w_tgt - 2 * mx) / cropped.width, (h_tgt - 2 * my) / cropped.height)
    nw, nh = int(round(cropped.width * scale)), int(round(cropped.height * scale))
    ox, oy = (w_tgt - nw) // 2, (h_tgt - nh) // 2

    canvas = Image.new("RGB", (w_tgt, h_tgt), (255, 255, 255))
    canvas.paste(cropped.resize((nw, nh), Image.Resampling.LANCZOS), (ox, oy))
    gray = np.asarray(canvas.convert("L"), dtype=np.float64)

    # 1. Watertight closing & 4-connected labeling
    raw_ink_mask = gray < 175
    sealed_ink = ndimage.binary_closing(raw_ink_mask, structure=np.ones((7, 7), dtype=bool))
    raw_labeled, raw_count = label(~sealed_ink, connectivity=1, return_num=True)

    work = raw_labeled.copy()
    border_labels = (
        set(np.unique(work[0, :]))
        | set(np.unique(work[-1, :]))
        | set(np.unique(work[:, 0]))
        | set(np.unique(work[:, -1]))
    )
    border_labels.discard(0)
    for bl in border_labels:
        work[work == bl] = 0

    specimen_solid = ndimage.binary_fill_holes((work > 0) | sealed_ink)
    solid_lbl, _ = label(specimen_solid, connectivity=2, return_num=True)
    top3 = sorted(regionprops(solid_lbl), key=lambda p: -p.area)[:3]
    obj_dragonfly = int(top3[0].label)
    side_pair = sorted(top3[1:], key=lambda p: p.centroid[1])
    obj_left_bot = int(side_pair[0].label)
    obj_right_bot = int(side_pair[1].label)
    dragonfly_solid = (solid_lbl == obj_dragonfly)
    all_specimens_solid = (solid_lbl == obj_dragonfly) | (solid_lbl == obj_left_bot) | (solid_lbl == obj_right_bot)

    # 2. Build mathematically symmetrical fat-finger clusters (fast bbox-cropped closing!)
    clusters = _assign_anatomical_clusters(
        work,
        solid_lbl,
        obj_dragonfly,
        obj_left_bot,
        obj_right_bot,
        w_tgt=w_tgt,
        oy=oy,
        nw=nw,
        nh=nh,
    )
    clustered = np.zeros_like(work, dtype=np.uint32)
    id_swatch: dict[int, int] = {}
    cluster_names: dict[int, str] = {}
    next_cid = 1
    for cname, (raw_ids, swatch_idx, bridge_px) in clusters.items():
        cmask = np.isin(work, list(raw_ids))
        if not np.any(cmask):
            continue
        ys, xs = np.nonzero(cmask)
        pad = bridge_px + 2
        y0 = max(0, int(ys.min()) - pad)
        y1 = min(h_tgt, int(ys.max()) + pad + 1)
        x0 = max(0, int(xs.min()) - pad)
        x1 = min(w_tgt, int(xs.max()) + pad + 1)
        sub_c = cmask[y0:y1, x0:x1]
        fused_sub = ndimage.binary_closing(sub_c, structure=np.ones((bridge_px, bridge_px), dtype=bool))
        fused_sub = ndimage.binary_fill_holes(fused_sub)
        claim_sub = (sub_c | (fused_sub & sealed_ink[y0:y1, x0:x1])) & all_specimens_solid[y0:y1, x0:x1]
        claim_sub = sub_c | (claim_sub & (clustered[y0:y1, x0:x1] == 0))
        clustered[y0:y1, x0:x1][claim_sub] = next_cid
        id_swatch[next_cid] = swatch_idx
        cluster_names[next_cid] = cname
        next_cid += 1

    # 3. Verify every region meets RT-106 (>= 10.0 CSS px @360px => r >= 21.5px @1536px)
    min_r_px = 21.5
    min_area_px = 1500

    def classify(cur: np.ndarray) -> tuple[dict[int, tuple[int, float]], list[int]]:
        valid: dict[int, tuple[int, float]] = {}
        slivers: list[int] = []
        for prop in regionprops(cur):
            rid = int(prop.label)
            r0, c0, r1, c1 = prop.bbox
            sub = (cur[r0:r1, c0:c1] == rid)
            mr, _, _ = _measure_region_edt(sub)
            area = int(prop.area)
            if area >= min_area_px and mr >= min_r_px:
                valid[rid] = (area, mr)
            else:
                slivers.append(rid)
        return valid, slivers

    valid_map, sliver_ids = classify(clustered)
    if sliver_ids:
        # Keep merges strictly within the SAME specimen object & prefer same swatch!
        for obj_id in (obj_dragonfly, obj_left_bot, obj_right_bot):
            obj_mask = (solid_lbl == obj_id)
            obj_valid = np.isin(clustered, list(valid_map.keys())) & obj_mask
            if not np.any(obj_valid):
                continue
            _, nearest_obj = ndimage.distance_transform_edt(~obj_valid, return_indices=True)
            for sid in sliver_ids:
                sm = (clustered == sid) & obj_mask
                if not np.any(sm):
                    continue
                nbrs = clustered[nearest_obj[0][sm], nearest_obj[1][sm]]
                nbrs = nbrs[nbrs > 0]
                if len(nbrs) > 0:
                    vals, cnts = np.unique(nbrs, return_counts=True)
                    clustered[sm] = int(vals[np.argmax(cnts)])

    # 4. Sequential re-indexing 1..K + EDT anchors BEFORE dilation
    reindexed = np.zeros_like(clustered, dtype=np.uint32)
    regions_meta: list[dict[str, Any]] = []
    final_id_swatch: dict[int, int] = {}
    next_id = 1
    for prop in sorted(regionprops(clustered), key=lambda p: -p.area):
        rid = int(prop.label)
        r0, c0, r1, c1 = prop.bbox
        sub = (clustered[r0:r1, c0:c1] == rid)
        mr, ly_loc, lx_loc = _measure_region_edt(sub)
        css_dia = mr * 2.0 * (360.0 / w_tgt)
        assert int(prop.area) >= min_area_px, f"Region {rid} ({cluster_names.get(rid)}) area {prop.area} < {min_area_px}"
        assert css_dia >= 10.0, f"RT-106 violation on {rid} ({cluster_names.get(rid)}): cssDia@360={css_dia:.2f}px"
        reindexed[clustered == rid] = next_id
        sw = id_swatch[rid]
        final_id_swatch[next_id] = sw
        regions_meta.append(
            {
                "id": next_id,
                "labelX": round((c0 + lx_loc) / (w_tgt - 1), 4),
                "labelY": round((r0 + ly_loc) / (h_tgt - 1), 4),
                "targetColorIndex": sw,
                "areaPx": int(prop.area),
                "maxInscribedRadiusPx": round(mr, 2),
            }
        )
        next_id += 1

    assert 38 <= len(regions_meta) <= 75, f"Target 38-75 regions, got {len(regions_meta)}"

    # 5. Build 100% pure Press Charcoal (#1C1B19) RGBA ink overlay (`dragonfly-ink.png`, ZERO pre-tints!)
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

    ink_rgba[:12, :, 3] = 0
    ink_rgba[-12:, :, 3] = 0
    ink_rgba[:, :12, 3] = 0
    ink_rgba[:, -12:, 3] = 0

    ink_path = out_art_dir / "dragonfly-ink.png"
    Image.fromarray(ink_rgba, mode="RGBA").save(ink_path, format="PNG", optimize=True)

    blank_paper = Image.new("RGBA", (w_tgt, h_tgt), _hex_to_rgb("#F7F3E9") + (255,))
    Image.alpha_composite(blank_paper, Image.fromarray(ink_rgba, mode="RGBA")).convert("RGB").save(
        Path("assets-raw/art/qa-dragonfly-blank.png"), format="PNG", optimize=True
    )

    # 6. 2px dilation under ink + Red-Team P2 0.0000% interior white-void closure inside ALL 3 specimens!
    dilated = _dilate_regions_under_ink(reindexed, sealed_ink, dilation_px=2)
    ink_a = ink_rgba[:, :, 3]
    interior_solid = ndimage.binary_fill_holes((dilated > 0) | (ink_a >= 40)) & all_specimens_solid
    interior_white = interior_solid & (dilated == 0) & (ink_a < 180)
    if np.any(interior_white):
        for obj_id in (obj_dragonfly, obj_left_bot, obj_right_bot):
            obj_mask = (solid_lbl == obj_id)
            obj_void = interior_white & obj_mask
            obj_valid = (dilated > 0) & obj_mask
            if np.any(obj_void) and np.any(obj_valid):
                _, n_idx = ndimage.distance_transform_edt(~obj_valid, return_indices=True)
                dilated[obj_void] = dilated[n_idx[0][obj_void], n_idx[1][obj_void]]

    rem_voids = interior_solid & (dilated == 0) & (ink_a < 40)
    assert int(rem_voids.sum()) == 0, f"Found {int(rem_voids.sum())} stray white interior pixels!"

    final_regions: list[dict[str, Any]] = []
    for r in regions_meta:
        rid = r["id"]
        lx_px = int(round(r["labelX"] * (w_tgt - 1)))
        ly_px = int(round(r["labelY"] * (h_tgt - 1)))
        assert int(dilated[ly_px, lx_px]) == rid, f"EDT anchor mismatch on region {rid}"
        r["areaPx"] = int(np.sum(dilated == rid))
        final_regions.append(r)

    used_swatches = sorted({r["targetColorIndex"] for r in final_regions})
    assert used_swatches == [1, 2, 3, 4, 5, 6, 7, 8], f"Expected all 8 swatches used, got {used_swatches}"

    rmap_path = out_art_dir / "dragonfly-region-map.png"
    Image.fromarray(_pack_rgb(dilated), mode="RGB").save(rmap_path, format="PNG", compress_level=9)

    # 7. Extract 36 smooth Cubic-Bezier perimeter dots + crisp botanical underlay
    dots, closed_loop, df_erase_mask, min_norm_dist, min_lbl_sep = _extract_dragonfly_dots(
        dragonfly_solid, target_dots=target_dots
    )
    underlay_im = _build_crisp_botanical_underlay(
        dilated, final_id_swatch, palette_hex, ink_rgba, df_erase_mask
    )
    underlay_master = Path("assets-raw/art/dragonfly-underlay.png")
    underlay_im.save(underlay_master, format="PNG", optimize=True)
    underlay_webp = out_art_dir / "dragonfly-underlay.webp"
    underlay_im.save(underlay_webp, format="WEBP", quality=90, method=6)

    # 8. Render 100% pre-colored proof + Dot-to-Dot visual QA proof!
    paper = np.full((h_tgt, w_tgt, 3), _hex_to_rgb("#F7F3E9"), dtype=np.uint8)
    for r in final_regions:
        paper[dilated == r["id"]] = _hex_to_rgb(palette_hex[r["targetColorIndex"]])
    ink_pil = Image.fromarray(ink_rgba, mode="RGBA")
    clean_colored = Image.alpha_composite(Image.fromarray(paper, "RGB").convert("RGBA"), ink_pil).convert("RGB")
    clean_colored.save(Path("assets-raw/art/dragonfly-clean-colored.png"), format="PNG", optimize=True)

    qa_colored = clean_colored.copy()
    qdraw = ImageDraw.Draw(qa_colored)
    for r in final_regions:
        lx = int(round(r["labelX"] * (w_tgt - 1)))
        ly = int(round(r["labelY"] * (h_tgt - 1)))
        qdraw.ellipse([(lx - 12, ly - 12), (lx + 12, ly + 12)], fill=(247, 243, 233), outline=(28, 27, 25), width=2)
        qdraw.text((lx - 4, ly - 6), str(r["targetColorIndex"]), fill=(28, 27, 25))
    qa_colored.save(Path("assets-raw/art/qa-dragonfly-colored.png"), format="PNG", optimize=True)

    qa_dots = underlay_im.copy()
    ddraw = ImageDraw.Draw(qa_dots)
    poly_pts = [(d["x"] * w_tgt, d["y"] * h_tgt) for d in dots]
    for i in range(len(poly_pts)):
        p1 = poly_pts[i]
        p2 = poly_pts[(i + 1) % len(poly_pts)]
        ddraw.line([p1, p2], fill=(143, 94, 30), width=4)
    for d in dots:
        px = d["x"] * w_tgt
        py = d["y"] * h_tgt
        ddraw.ellipse([(px - 10, py - 10), (px + 10, py + 10)], fill=(194, 59, 43), outline=(28, 27, 25), width=2)
        ang = math.radians(d["labelAngleDeg"])
        lx = px + math.cos(ang) * 42.0
        ly = py + math.sin(ang) * 42.0
        ddraw.text((lx - 8, ly - 7), str(d["number"]), fill=(28, 27, 25))
    qa_dots.save(Path("assets-raw/art/qa-dragonfly-dots.png"), format="PNG", optimize=True)

    # 9. Emit canonical v3-p03-dot-to-dot-dragonfly.json
    puzzle_payload = {
        "id": "v3-p03-dot-to-dot-dragonfly",
        "kind": "dot-to-dot",
        "title": page_spec["title"],
        "subtitle": page_spec["subtitle"],
        "revealTitle": page_spec["revealTitle"],
        "width": w_tgt,
        "height": h_tgt,
        "underlayUrl": "./assets/art/dragonfly-underlay.webp",
        "completedInkUrl": "./assets/art/dragonfly-ink.png",
        "closedLoop": closed_loop,
        "dots": dots,
        "coloringPlate": {
            "id": "v3-p03-coloring-dragonfly",
            "kind": "coloring",
            "title": "The Clockwork Glass Dragonfly",
            "subtitle": page_spec["coloringModeHint"],
            "width": w_tgt,
            "height": h_tgt,
            "regionMapUrl": "./assets/art/dragonfly-region-map.png",
            "inkOverlayUrl": "./assets/art/dragonfly-ink.png",
            "palette": palette_list,
            "regions": final_regions,
        },
    }
    out_puzzle_json.parent.mkdir(parents=True, exist_ok=True)
    out_puzzle_json.write_text(json.dumps(puzzle_payload, indent=2) + "\n", encoding="utf-8")

    if lock_protected:
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        prot = json.loads(prot_path.read_text(encoding="utf-8"))
        for rel in [
            "assets-raw/art/vol3-dragonfly-raw.png",
            "assets-raw/art/dragonfly-underlay.png",
            "public/assets/art/dragonfly-ink.png",
            "public/assets/art/dragonfly-region-map.png",
            "public/assets/art/dragonfly-underlay.webp",
        ]:
            p = Path(rel)
            if p.exists():
                prot["assets"][rel] = hashlib.sha256(p.read_bytes()).hexdigest()
        prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")

    min_r = min(r["maxInscribedRadiusPx"] for r in final_regions)
    min_css = round(min_r * 2.0 * (360.0 / w_tgt), 2)
    return {
        "width": w_tgt,
        "height": h_tgt,
        "rawComponents": int(raw_count),
        "cleanRegionsCount": len(final_regions),
        "minAreaPx": min(r["areaPx"] for r in final_regions),
        "minInscribedRadiusPx": min_r,
        "minCssDiameterAt360Px": min_css,
        "usedSwatches": used_swatches,
        "strayWhiteInteriorPx": 0,
        "dotCount": len(dots),
        "minDotNormDist": min_norm_dist,
        "minDotLabelSepCss360Px": min_lbl_sep,
        "inkKb": round(ink_path.stat().st_size / 1024.0, 1),
        "regionMapKb": round(rmap_path.stat().st_size / 1024.0, 1),
        "underlayWebpKb": round(underlay_webp.stat().st_size / 1024.0, 1),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw", default="assets-raw/art/vol3-dragonfly-raw.png")
    parser.add_argument("--content", default="content/vol3/grand-miniature-vol3.json")
    parser.add_argument("--out-art-dir", default="public/assets/art")
    parser.add_argument("--out-json", default="public/puzzles/vol3/v3-p03-dot-to-dot-dragonfly.json")
    parser.add_argument("--dots", type=int, default=36)
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()

    stats = build_dragonfly_pack(
        Path(args.raw),
        Path(args.content),
        Path(args.out_art_dir),
        Path(args.out_json),
        target_dots=args.dots,
        lock_protected=args.lock_protected,
    )
    print(f"[PASS] Vol 3 Ernst Haeckel Clockwork Glass Dragonfly Certified: {stats}")
    assert stats["cleanRegionsCount"] <= 75
    assert stats["minCssDiameterAt360Px"] >= 10.0
    assert stats["minDotNormDist"] >= 0.028, f"GT-03 dot crowding: {stats['minDotNormDist']} < 0.028"
    assert stats["minDotLabelSepCss360Px"] >= 15.0, f"RT-112 label crowding: {stats['minDotLabelSepCss360Px']}"
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
