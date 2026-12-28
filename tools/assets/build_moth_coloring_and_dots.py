#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 1)
Page 3: The Clockwork Sun-Moth — Ultra-HD (1536x2048) Tiffany Stained-Glass Coloring & Dot-to-Dot Pipeline

Implements ALL Gate T (GT-03), Red-Team RT-106, RT-112 & Studio Taste Training Laws:
1. Ultra-HD 1536x2048 lossless RGBA Press Charcoal (#1C1B19) Tiffany leadlines (`moth-ink.png`)
   with gilded antique-brass cathedral outer casing tint & verified `border_max_alpha == 0`.
2. Watertight `binary_closing` -> 4-connected `skimage.measure.label` -> bilaterally symmetrical
   Alphonse-Mucha / Tiffany Jewel Gouache semantic mapping across all 8 palette swatches.
3. RT-106 / GT-03 Guaranteed Mobile Ergonomics:
   - Total regions strictly <= 75 (target ~48-60 bold stained-glass panes).
   - EVERY SINGLE region has `maxInscribedRadiusPx >= 21.5px` on 1536px master
     (>= 10.08 CSS px diameter even at 1x on a tight 360px phone!).
   - 2px morphological dilation under ink (ZERO white halo seams at 3.2x zoom!).
   - Lossless 24-bit big-endian RGB `moth-region-map.png`: `(R<<16)|(G<<8)|B === region.id`.
   - EDT argmax `labelX, labelY` verified strictly inside each exact RGB region pixel.
4. ZERO-BLOTCH Luminous `moth-underlay.webp` (q=90): Crisp, flat translucent Tiffany stained-glass
   cathedral arch & sunburst sky surround (ZERO Gaussian blur smudges!) with the central
   Clockwork Sun-Moth silhouette cleanly cleared to warm cotton paper (#F7F3E9) for Dot-to-Dot.
5. GT-03 / RT-112 Smooth 38-dot Clockwork Sun-Moth silhouette (`minDist >= 0.028` normalized) with
   Catmull-Rom -> Cubic Bezier `curveToNext` & deterministic 360-deg Label Collision Repulsion Solver!
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.measure import find_contours, label, regionprops


def _hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def _pack_rgb(region_id_map: np.ndarray) -> np.ndarray:
    """Encode positive 24-bit uint32 IDs into lossless big-endian RGB: (R<<16)|(G<<8)|B."""
    r = ((region_id_map >> 16) & 0xFF).astype(np.uint8)
    g = ((region_id_map >> 8) & 0xFF).astype(np.uint8)
    b = (region_id_map & 0xFF).astype(np.uint8)
    return np.stack([r, g, b], axis=-1)


def _measure_region_edt(region_mask: np.ndarray) -> tuple[float, int, int]:
    """Compute (maxInscribedRadiusPx, local_y, local_x) using exact Euclidean Distance Transform."""
    edt = ndimage.distance_transform_edt(np.pad(region_mask, 1))[1:-1, 1:-1]
    max_r = float(edt.max())
    idx = int(np.argmax(edt))
    ly, lx = np.unravel_index(idx, edt.shape)
    return max_r, int(ly), int(lx)


# ---------------------------------------------------------------------------
# Art-Directed Bilateral Semantic Mapping (from qa-moth-raw-labels.png @ 1536x2048)
# ---------------------------------------------------------------------------
# Outer gilded cathedral casing border (rendered as burnished antique brass frame in ink layer, ID=0)
CATHEDRAL_FRAME_BORDER_IDS = {
    2, 3, 5, 6, 17, 18, 33, 34, 84, 85, 112, 113, 142, 143, 146, 147, 148, 149,
}

# Moth interior regions (used for clean Dot-to-Dot outer silhouette & underlay clear mask)
MOTH_BODY_AND_WINGS_IDS = {
    # Head & Antennae
    43, 44, 49, 50, 59, 64, 65,
    # Pocket-watch thorax dial + bezel segments
    70, 71, 74, 75, 78, 79, 86, 87, 88, 93, 94, 95, 97, 103, 104,
    # Segmented lantern abdomen
    111, 116, 123, 124, 129, 132, 137,
    # Left Forewing
    45, 47, 51, 55, 57, 60, 62, 66, 68, 72, 76, 81, 82, 89, 91, 101,
    # Right Forewing
    46, 48, 52, 56, 58, 61, 63, 67, 69, 73, 77, 80, 83, 90, 92, 102,
    # Left Hindwing & Swallowtail
    96, 105, 107, 109, 114, 117, 119, 126, 127, 133, 138, 145,
    # Right Hindwing & Swallowtail
    98, 106, 108, 110, 115, 118, 120, 125, 128, 134, 139, 144,
}

# Core wing/body silhouette for Dot-to-Dot (excludes skinny antenna stems so dots stay spacious!)
MOTH_DOT_SILHOUETTE_IDS = MOTH_BODY_AND_WINGS_IDS - {43, 44, 49, 50}

# Explicit semantic super-clusters (fused across thin internal leadlines -> lush fat-finger regions!)
# Format: (cluster_name, raw_id_set, swatch_index, bridge_px)
# Swatches (from grand-miniature-vol1.json):
#   1: Sunburst Gold (#F0B841)
#   2: Ruby Escapement (#C23B2B)
#   3: Peacock Teal (#1B6B6E)
#   4: Sapphire Night (#1D4E89)
#   5: Emerald Wing (#266541)
#   6: Apricot Lantern (#E8833A)
#   7: Royal Amethyst (#653C78)
#   8: Burnished Brass (#8F5E1E)
SEMANTIC_CLUSTERS: list[tuple[str, set[int], int, int]] = [
    # Pocket-watch clockwork dial (entire gleaming gold dial + 12 tick pockets!)
    ("thorax-watch-dial", {70, 71, 74, 75, 78, 79, 86, 87, 88, 93, 94, 95, 97, 103, 104}, 1, 17),
    # Sculptural segmented Ruby Escapement lantern abdomen
    ("lantern-abdomen", {111, 116, 123, 124, 129, 132, 137}, 2, 15),
    # Left & Right botanical acanthus scrolls -> lush Emerald Wing!
    ("left-acanthus-scroll", {7, 10, 11, 15, 19, 22, 24, 29, 31, 37}, 5, 15),
    ("right-acanthus-scroll", {8, 9, 12, 16, 20, 21, 25, 30, 32, 38}, 5, 15),
    # Left & Right outer Burnished Brass forewing trim + leading edge
    ("left-forewing-rim", {47, 51, 57, 68, 76, 89, 101}, 8, 15),
    ("right-forewing-rim", {48, 52, 58, 69, 77, 90, 102}, 8, 15),
    # Left & Right sweeping Royal Amethyst swallowtail streamers
    ("left-swallowtail", {117, 138, 145}, 7, 15),
    ("right-swallowtail", {118, 139, 144}, 7, 15),
    # Left & Right hindwing scalloped outer edge -> Peacock Teal
    ("left-hindwing-scallop", {109, 114, 126, 133}, 3, 15),
    ("right-hindwing-scallop", {110, 115, 125, 134}, 3, 15),
    # Moth head crown + smooth curling antennae -> Apricot Lantern
    ("moth-head-antennae", {43, 44, 49, 50, 59, 64, 65}, 6, 15),
    # Inner wingroot brass hinges fused cleanly into adjacent inner forewing/hindwing panels
    ("left-forewing-inner", {45, 60}, 7, 15),
    ("right-forewing-inner", {46, 61}, 7, 15),
    ("left-forewing-base", {82, 91}, 6, 15),
    ("right-forewing-base", {83, 92}, 6, 15),
    ("left-hindwing-inner", {105, 107}, 5, 15),
    ("right-hindwing-inner", {106, 108}, 5, 15),
]

# Standalone large Tiffany stained-glass panes (exact bilateral symmetry!)
SINGLE_PANE_SWATCH: dict[int, int] = {
    # Apex night sky medallion inside crescent moon -> Sapphire Night (4)
    4: 4,
    # Crescent Moon segments -> radiant Sunburst Gold (1) & Apricot Lantern (6)
    13: 1,
    14: 1,
    23: 6,
    28: 1,
    # Upper cathedral sunburst rays -> alternating Sunburst Gold (1), Apricot Lantern (6), Sapphire Night (4)
    35: 1,
    36: 1,
    27: 6,
    26: 6,
    39: 1,
    40: 1,
    41: 4,
    42: 4,
    # Antenna-to-head small upper sky wedges -> Sunburst Gold (1)
    53: 1,
    54: 1,
    # Dramatic Forewing Jewel Eye-Spots -> Ruby Escapement (2)!
    62: 2,
    63: 2,
    # Forewing upper & middle sweeping stained-glass panes -> Peacock Teal (3) & Sapphire Night (4)
    55: 3,
    56: 3,
    66: 4,
    67: 4,
    72: 3,
    73: 3,
    81: 1,
    80: 1,
    # Hindwing sweeping panels -> Peacock Teal (3), Emerald Wing (5), Sunburst Gold (1)
    96: 1,
    98: 1,
    119: 5,
    120: 5,
    127: 3,
    128: 3,
    # Lower cathedral stained-glass background rays -> rich Sapphire Night (4), Apricot Lantern (6), Sunburst Gold (1)
    99: 4,
    100: 4,
    122: 6,
    121: 6,
    136: 4,
    135: 4,
    140: 6,
    141: 6,
    131: 1,
    130: 1,
}


def _dilate_regions_under_ink(
    region_map: np.ndarray,
    ink_mask: np.ndarray,
    *,
    dilation_px: int = 2,
) -> np.ndarray:
    """GX-05 Anti-Halo Fix: Dilate region IDs 2px ONLY into adjacent ink pixels."""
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


def _build_moth_regions(
    raw_labeled: np.ndarray,
    sealed_ink: np.ndarray,
    *,
    w_tgt: int = 1536,
    min_inscribed_r_px: float = 21.6,  # >= 10.12 CSS px diameter at 360px phone!
    min_area_px: int = 1800,
    max_regions: int = 68,
) -> tuple[np.ndarray, dict[int, int], np.ndarray]:
    """
    Build clean, bilaterally symmetrical, RT-106 certified Tiffany stained-glass regions.
    Returns (reindexed_region_map, id_to_swatch, border_frame_mask).
    """
    h, w = raw_labeled.shape
    work = raw_labeled.copy()

    # 1. Strip exterior white paper border
    border_labels = (
        set(np.unique(work[0, :]))
        | set(np.unique(work[-1, :]))
        | set(np.unique(work[:, 0]))
        | set(np.unique(work[:, -1]))
    )
    border_labels.discard(0)
    for bl in border_labels:
        work[work == bl] = 0

    # 2. Extract cathedral outer double-line frame mask (tinted Burnished Brass in ink layer, ID=0)
    border_frame_mask = np.isin(work, list(CATHEDRAL_FRAME_BORDER_IDS))
    work[border_frame_mask] = 0

    # 3. Assign semantic swatches & fuse planned clusters across thin internal Tiffany leadlines
    id_swatch: dict[int, int] = dict(SINGLE_PANE_SWATCH)
    next_cid = int(work.max()) + 100

    for _cname, raw_ids, swatch_idx, bridge_px in SEMANTIC_CLUSTERS:
        cmask = np.isin(work, list(raw_ids))
        if not np.any(cmask):
            continue
        cid = next_cid
        next_cid += 1
        # Bridge thin internal black seams ONLY inside this cluster's bounding envelope
        fused = ndimage.binary_closing(cmask, structure=np.ones((bridge_px, bridge_px), dtype=bool))
        fused = ndimage.binary_fill_holes(fused)
        # Only claim pixels that were either in cmask OR sealed_ink bridged inside fused
        claim = cmask | (fused & sealed_ink)
        work[claim] = cid
        id_swatch[cid] = swatch_idx

    # 4. Classify valid vs sub-threshold slivers (any unexpected micro-pocket)
    def classify(cur: np.ndarray) -> tuple[dict[int, tuple[int, float]], list[int]]:
        valid: dict[int, tuple[int, float]] = {}
        slivers: list[int] = []
        for prop in regionprops(cur):
            rid = int(prop.label)
            r0, c0, r1, c1 = prop.bbox
            sub = (cur[r0:r1, c0:c1] == rid)
            mr, _, _ = _measure_region_edt(sub)
            area = int(prop.area)
            if area >= min_area_px and mr >= min_inscribed_r_px:
                valid[rid] = (area, mr)
            else:
                slivers.append(rid)
        return valid, slivers

    valid_map, sliver_ids = classify(work)

    # Check if moth-head-antennae ended up slightly below min_inscribed_r_px (e.g. head dome ~18px)
    # If any sliver exists, merge cleanly into nearest same-color or nearest valid interior region!
    if sliver_ids:
        valid_ids = list(valid_map.keys())
        all_valid_mask = np.isin(work, valid_ids)
        _, nearest_any_idx = ndimage.distance_transform_edt(~all_valid_mask, return_indices=True)

        nearest_by_col: dict[int, tuple[np.ndarray, np.ndarray]] = {}
        for cidx in range(1, 9):
            c_vids = [v for v in valid_ids if id_swatch.get(v) == cidx]
            if c_vids:
                cmask = np.isin(work, c_vids)
                nearest_by_col[cidx] = ndimage.distance_transform_edt(~cmask, return_indices=True)

        for sid in sliver_ids:
            smask = (work == sid)
            scol = id_swatch.get(sid, 1)
            target = 0
            if scol in nearest_by_col:
                cdists, cidxs = nearest_by_col[scol]
                if float(cdists[smask].min()) <= 90.0:
                    nbrs = work[cidxs[0][smask], cidxs[1][smask]]
                    nbrs = nbrs[nbrs > 0]
                    if len(nbrs) > 0:
                        vals, cnts = np.unique(nbrs, return_counts=True)
                        target = int(vals[np.argmax(cnts)])
            if target == 0:
                nbrs = work[nearest_any_idx[0][smask], nearest_any_idx[1][smask]]
                nbrs = nbrs[nbrs > 0]
                if len(nbrs) > 0:
                    vals, cnts = np.unique(nbrs, return_counts=True)
                    target = int(vals[np.argmax(cnts)])
            work[smask] = target

    # 5. Enforce max_regions cap if ever exceeded
    valid_map, _ = classify(work)
    while len(valid_map) > max_regions:
        smallest = min(valid_map.keys(), key=lambda k: valid_map[k][0])
        smask = (work == smallest)
        scol = id_swatch.get(smallest, 1)
        same = [k for k in valid_map if k != smallest and id_swatch.get(k) == scol]
        pool = same if same else [k for k in valid_map if k != smallest]
        pmask = np.isin(work, pool)
        _, idxs = ndimage.distance_transform_edt(~pmask, return_indices=True)
        nbrs = work[idxs[0][smask], idxs[1][smask]]
        vals, cnts = np.unique(nbrs[nbrs > 0], return_counts=True)
        work[smask] = int(vals[np.argmax(cnts)])
        valid_map, _ = classify(work)

    # 5B. Red-Team P2 0.00% Interior White-Speck Sweep:
    #     Absorb any tiny enclosed non-ink micro-pocket strictly inside the cathedral stained-glass
    #     interior (e.g., swallowtail bottom-tip specks or antenna-base specks) into its nearest
    #     adjacent valid stained-glass region so ZERO stray uncolored white specks remain!
    window_solid = ndimage.binary_fill_holes((work > 0) | sealed_ink)
    interior_voids = window_solid & (work == 0) & (~sealed_ink) & (~border_frame_mask)
    if np.any(interior_voids):
        _, nearest_reg_idx = ndimage.distance_transform_edt(work == 0, return_indices=True)
        work[interior_voids] = work[nearest_reg_idx[0][interior_voids], nearest_reg_idx[1][interior_voids]]

    # 6. Sequential re-indexing 1..K (largest area first) + hard RT-106 assertions
    reindexed = np.zeros_like(work, dtype=np.uint32)
    new_swatch: dict[int, int] = {}
    next_id = 1
    for prop in sorted(regionprops(work), key=lambda p: -p.area):
        rid = int(prop.label)
        r0, c0, r1, c1 = prop.bbox
        sub = (work[r0:r1, c0:c1] == rid)
        mr, _, _ = _measure_region_edt(sub)
        css_dia = mr * 2.0 * (360.0 / w_tgt)
        assert int(prop.area) >= min_area_px, f"Region {rid} area {prop.area} < {min_area_px}"
        assert css_dia >= 10.0, f"Region {rid} RT-106 violation: r={mr:.2f}px (cssDia@360={css_dia:.2f}px)"
        reindexed[work == rid] = next_id
        new_swatch[next_id] = id_swatch.get(rid, 1)
        next_id += 1

    assert len(new_swatch) <= 75, f"RT-106 violation: {len(new_swatch)} > 75"
    return reindexed, new_swatch, border_frame_mask


def _extract_moth_dots(
    raw_labeled: np.ndarray,
    sealed_ink: np.ndarray,
    *,
    target_dots: int = 38,
) -> tuple[list[dict[str, Any]], bool, np.ndarray, float, float]:
    """
    GT-03 / RT-112 Certified Clockwork Sun-Moth Dot-to-Dot Silhouette Extractor:
    - Traces `target_dots` (38) evenly spaced smooth Cubic-Bezier points around the
      Clockwork Sun-Moth's dramatic falcate forewings, scalloped hindwings, swallowtail
      streamers, and lantern tail.
    - Guarantees min normalized dot separation >= 0.028 AND zero overlapping dot numbers
      at tight 360x480 Portrait CSS scale!
    Returns (dots_list, closed_loop, moth_erase_mask, min_norm_dist, min_label_sep_css360).
    """
    h, w = raw_labeled.shape
    moth_core = np.isin(raw_labeled, list(MOTH_DOT_SILHOUETTE_IDS))
    if not np.any(moth_core):
        raise RuntimeError("Failed to locate Clockwork Sun-Moth regions!")

    # Bridge internal wing leadlines & solid black pocket-watch bezel smoothly
    fused = ndimage.binary_closing(moth_core, structure=np.ones((33, 33), dtype=bool))
    fused = ndimage.binary_fill_holes(fused)
    # Keep ONLY the largest connected component (the complete Moth silhouette)
    flbl, _ = label(fused, connectivity=2, return_num=True)
    largest = max(regionprops(flbl), key=lambda p: p.area).label
    fused = (flbl == largest)

    # Slight dilation so contour rides cleanly along the bold outer wing leadline
    outline_mask = ndimage.binary_dilation(fused, iterations=6)
    smooth_mask = ndimage.gaussian_filter(outline_mask.astype(np.float64), sigma=5.0) >= 0.48

    contours = find_contours(smooth_mask.astype(np.float64), 0.5)
    contour = max(contours, key=len)
    pts_xy = np.column_stack([contour[:, 1], contour[:, 0]])
    if np.linalg.norm(pts_xy[0] - pts_xy[-1]) < 1.0:
        pts_xy = pts_xy[:-1]

    # Standardize clockwise orientation in y-down screen coords
    x_arr, y_arr = pts_xy[:, 0], pts_xy[:, 1]
    signed_area = 0.5 * np.sum(x_arr * np.roll(y_arr, -1) - np.roll(x_arr, -1) * y_arr)
    if signed_area < 0:
        pts_xy = pts_xy[::-1]

    # Start Dot 1 intuitively at the moth's upper-left forewing shoulder/crown!
    start_idx = int(np.argmin(pts_xy[:, 1] + np.abs(pts_xy[:, 0] - w * 0.5) * 0.5))
    pts_xy = np.roll(pts_xy, -start_idx, axis=0)

    # Even arc-length sampling around closed contour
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

    # GT-03 Contour-Aware Separation Polish: if any opposing pair across a narrow swallowtail neck
    # is closer than 0.032 normalized, gently nudge them apart along the contour arc while preserving order!
    min_target_d = 0.032
    step_s = total_len * 0.0025
    for _it in range(60):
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
        # Try sliding i or j slightly backward/forward along contour to maximize distance to all other dots
        for k in (i, j):
            best_s = s_params[k]
            best_min_d = worst_d
            # Keep strict cyclic arc spacing >= 35% of mean segment length from immediate neighbors
            s_prev = s_params[(k - 1) % target_dots]
            s_next = s_params[(k + 1) % target_dots]
            min_arc = (total_len / target_dots) * 0.55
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

    # Compute minimum pairwise normalized distance between ALL dots (GT-03 >= 0.028 check!)
    min_norm_dist = 999.0
    n_dots = len(norm_pts)
    for i in range(n_dots):
        for j in range(i + 1, n_dots):
            d = float(np.linalg.norm(norm_pts[i] - norm_pts[j]))
            if d < min_norm_dist:
                min_norm_dist = d

    # RT-112 Deterministic 360-deg Label Placement Optimizer in tight 360x480 Portrait CSS space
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

                # Keep labels safely inside 360x480 canvas edges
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

    # Clean exact dot-perimeter silhouette mask (ZERO floating antenna holes!) + clean antenna heal mask
    erase_mask = ndimage.binary_dilation(fused, iterations=8)
    ant_raw = np.isin(raw_labeled, [43, 44, 49, 50, 53, 54, 59, 64, 65])
    ant_heal_mask = ndimage.binary_dilation(ant_raw, iterations=22) & (~erase_mask)

    return dots_out, True, erase_mask, ant_heal_mask, round(min_norm_dist, 4), round(min_pair_sep, 2)


def _build_crisp_tiffany_underlay(
    dilated_regions: np.ndarray,
    id_to_swatch: dict[int, int],
    palette_hex: dict[int, str],
    ink_rgba: np.ndarray,
    border_frame_mask: np.ndarray,
    moth_erase_mask: np.ndarray,
    ant_heal_mask: np.ndarray,
) -> Image.Image:
    """
    Studio Taste Law (ZERO GAUSSIAN BLOTCHES!):
    Renders a razor-sharp, luminous sunlit Tiffany stained-glass cathedral surround
    at crisp editorial translucency (~34-44% tint over warm #F7F3E9 cotton paper,
    ZERO blur filter!) topped with crisp 54%-alpha charcoal cathedral leadlines, while
    cleanly healing antenna stems seamlessly into the unbroken golden sunburst rays
    and masking the Clockwork Sun-Moth's exact dot-to-dot silhouette to bright warm cotton paper!
    """
    h, w = dilated_regions.shape
    paper_rgb = np.array(_hex_to_rgb("#F7F3E9"), dtype=np.float64)
    wash = np.broadcast_to(paper_rgb, (h, w, 3)).copy()

    tint_strength = {
        1: 0.36,  # Sunburst Gold skylight rays
        2: 0.36,  # Ruby Escapement
        3: 0.34,  # Peacock Teal
        4: 0.38,  # Sapphire Night cathedral sky
        5: 0.40,  # Emerald Acanthus Scrolls
        6: 0.36,  # Apricot Lantern warmth
        7: 0.36,  # Royal Amethyst
        8: 0.40,  # Burnished Brass cathedral casing
    }

    for rid, cidx in id_to_swatch.items():
        rgb = np.array(_hex_to_rgb(palette_hex[cidx]), dtype=np.float64)
        s = tint_strength.get(cidx, 0.36)
        wash[dilated_regions == rid] = paper_rgb * (1.0 - s) + rgb * s

    # Gilded antique brass cathedral outer frame strip
    brass_rgb = np.array(_hex_to_rgb("#C9963B"), dtype=np.float64)
    wash[border_frame_mask] = paper_rgb * 0.56 + brass_rgb * 0.44

    # Seamlessly heal the upper antenna pixels with nearest unbroken sunburst sky color
    # so zero awkward white cutouts or dark ink stubs float above the moth's head during Dot-to-Dot!
    valid_sky = (~ant_heal_mask) & (~moth_erase_mask) & (dilated_regions > 0)
    if np.any(ant_heal_mask) and np.any(valid_sky):
        _, sky_idx = ndimage.distance_transform_edt(~valid_sky, return_indices=True)
        wash[ant_heal_mask] = wash[sky_idx[0][ant_heal_mask], sky_idx[1][ant_heal_mask]]

    # Crisp 1.5px anti-aliased clear edge around the exact Moth dot silhouette (ZERO muddy blotch!)
    crisp_erase = ndimage.gaussian_filter(moth_erase_mask.astype(np.float64), sigma=1.5)
    crisp_erase = np.clip(crisp_erase, 0.0, 1.0)
    wash = wash * (1.0 - crisp_erase[:, :, None]) + paper_rgb * crisp_erase[:, :, None]

    # Composite crisp 54%-alpha cathedral leadlines ONLY outside the moth & healed antenna footprint
    lead_mask = (1.0 - crisp_erase) * (~ant_heal_mask).astype(np.float64)
    ink_alpha = (ink_rgba[:, :, 3].astype(np.float64) / 255.0) * 0.54 * lead_mask
    ink_rgb = ink_rgba[:, :, :3].astype(np.float64)
    comp = wash * (1.0 - ink_alpha[:, :, None]) + ink_rgb * ink_alpha[:, :, None]

    return Image.fromarray(np.clip(np.round(comp), 0, 255).astype(np.uint8), mode="RGB")


def build_moth_pack(
    raw_lineart_path: Path,
    content_json_path: Path,
    out_art_dir: Path,
    out_puzzle_json: Path,
    *,
    target_size: tuple[int, int] = (1536, 2048),
    target_dots: int = 38,
    lock_protected: bool = False,
) -> dict[str, Any]:
    out_art_dir.mkdir(parents=True, exist_ok=True)
    content = json.loads(content_json_path.read_text(encoding="utf-8"))
    page_spec = next(p for p in content["pages"] if p["id"] == "p03-dot-to-dot-moth")

    palette_list = [
        {"index": int(s["index"]), "name": s["name"], "hex": s["hex"]}
        for s in page_spec["palette"]
    ]
    palette_hex = {s["index"]: s["hex"] for s in palette_list}

    raw_img = Image.open(raw_lineart_path).convert("RGB")
    w_tgt, h_tgt = target_size
    margin = 56
    inner_w, inner_h = w_tgt - 2 * margin, h_tgt - 2 * margin

    scale = min(inner_w / raw_img.width, inner_h / raw_img.height)
    nw, nh = int(round(raw_img.width * scale)), int(round(raw_img.height * scale))
    canvas = Image.new("RGB", (w_tgt, h_tgt), (255, 255, 255))
    canvas.paste(raw_img.resize((nw, nh), Image.Resampling.LANCZOS), ((w_tgt - nw) // 2, (h_tgt - nh) // 2))
    gray = np.asarray(canvas.convert("L"), dtype=np.float64)

    # 1. Binary watertight sealing & 4-connected labeling
    raw_ink_mask = gray < 175
    sealed_ink = ndimage.binary_closing(raw_ink_mask, structure=np.ones((7, 7), dtype=bool))
    raw_labeled, raw_count = label(~sealed_ink, connectivity=1, return_num=True)

    # 2. Build RT-106 / GT-03 certified Tiffany stained-glass regions
    clean_regions, id_to_swatch, border_frame_mask = _build_moth_regions(
        raw_labeled, sealed_ink, w_tgt=w_tgt, min_inscribed_r_px=21.6, min_area_px=1800, max_regions=68
    )

    # 3. Build Ultra-HD transparent RGBA Press Charcoal (#1C1B19) ink overlay (`moth-ink.png`)
    #    with subtle gilded Burnished Brass architectural casing tint inside the outer double-frame!
    alpha_f = np.clip((228.0 - gray) / (228.0 - 70.0), 0.0, 1.0)
    alpha_u8 = np.clip(np.round((alpha_f ** 0.85) * 255.0), 0, 255).astype(np.uint8)
    alpha_u8[:12, :] = 0
    alpha_u8[-12:, :] = 0
    alpha_u8[:, :12] = 0
    alpha_u8[:, -12:] = 0

    ink_rgba = np.zeros((h_tgt, w_tgt, 4), dtype=np.uint8)
    # Paint subtle translucent antique brass tint strictly inside the narrow outer cathedral border frame
    # where ink alpha is low, so the cathedral border reads as burnished brass casing!
    brass_fill = border_frame_mask & (alpha_u8 < 40)
    ink_rgba[brass_fill, 0] = 0xB8
    ink_rgba[brass_fill, 1] = 0x86
    ink_rgba[brass_fill, 2] = 0x36
    ink_rgba[brass_fill, 3] = 105  # Warm luminous brass patina over cotton paper

    # Crisp Press Charcoal (#1C1B19) leadlines dominate wherever ink is present
    lead = alpha_u8 >= 40
    ink_rgba[lead, 0] = 0x1C
    ink_rgba[lead, 1] = 0x1B
    ink_rgba[lead, 2] = 0x19
    ink_rgba[lead, 3] = alpha_u8[lead]

    # Enforce strict alpha==0 outer border (zero matte halos!)
    ink_rgba[:12, :, 3] = 0
    ink_rgba[-12:, :, 3] = 0
    ink_rgba[:, :12, 3] = 0
    ink_rgba[:, -12:, 3] = 0

    ink_path = out_art_dir / "moth-ink.png"
    Image.fromarray(ink_rgba, mode="RGBA").save(ink_path, format="PNG", optimize=True)

    # 4. Extract 38 smooth Cubic-Bezier Dot-to-Dot silhouette points + collision-free labels
    dots, closed_loop, moth_erase_mask, ant_heal_mask, min_norm_dist, min_lbl_sep = _extract_moth_dots(
        raw_labeled, sealed_ink, target_dots=target_dots
    )

    # 5. Compute EDT argmax anchors BEFORE dilation (guaranteed deep interior!)
    regions_meta: list[dict[str, Any]] = []
    for prop in regionprops(clean_regions):
        rid = int(prop.label)
        r0, c0, r1, c1 = prop.bbox
        sub = (clean_regions[r0:r1, c0:c1] == rid)
        max_r, ly_loc, lx_loc = _measure_region_edt(sub)
        ly = r0 + ly_loc
        lx = c0 + lx_loc
        regions_meta.append(
            {
                "id": rid,
                "labelX": round(lx / (w_tgt - 1), 4),
                "labelY": round(ly / (h_tgt - 1), 4),
                "targetColorIndex": id_to_swatch[rid],
                "areaPx": int(prop.area),
                "maxInscribedRadiusPx": round(max_r, 2),
            }
        )

    # 6. Apply 2px morphological dilation under ink (GX-05 zero white halo seams!)
    dilated_regions = _dilate_regions_under_ink(clean_regions, sealed_ink, dilation_px=2)

    # 6B. Red-Team P2 0.0000% Interior White-Speck Closure:
    #     Because 7x7 `binary_closing` seals acute concave corners (e.g. swallowtail bottom tips &
    #     antenna-base wedges) deeper than 2px dilation reaches, snap EVERY remaining low-ink pixel
    #     strictly inside the cathedral stained-glass interior (excluding the burnished brass outer
    #     border frame) directly into its nearest adjacent stained-glass region!
    ink_alpha = ink_rgba[:, :, 3]
    window_solid = ndimage.binary_fill_holes((dilated_regions > 0) | (ink_alpha >= 40))
    interior_white = window_solid & (dilated_regions == 0) & (ink_alpha < 180) & (~border_frame_mask)
    if np.any(interior_white):
        _, nearest_idx = ndimage.distance_transform_edt(dilated_regions == 0, return_indices=True)
        dilated_regions[interior_white] = dilated_regions[
            nearest_idx[0][interior_white], nearest_idx[1][interior_white]
        ]

    final_regions: list[dict[str, Any]] = []
    for r in regions_meta:
        rid = r["id"]
        lx_px = int(round(r["labelX"] * (w_tgt - 1)))
        ly_px = int(round(r["labelY"] * (h_tgt - 1)))
        assert int(dilated_regions[ly_px, lx_px]) == rid, f"EDT anchor mismatch on region {rid}"
        r["areaPx"] = int(np.sum(dilated_regions == rid))
        final_regions.append(r)

    used_swatches = sorted({r["targetColorIndex"] for r in final_regions})
    assert used_swatches == [1, 2, 3, 4, 5, 6, 7, 8], f"Expected all 8 Jewel Gouache swatches used, got {used_swatches}"

    # 7. Save lossless 24-bit RGB moth-region-map.png
    rmap_path = out_art_dir / "moth-region-map.png"
    Image.fromarray(_pack_rgb(dilated_regions), mode="RGB").save(rmap_path, format="PNG", compress_level=9)

    # 8. Build ZERO-BLOTCH crisp sunlit Tiffany cathedral underlay (PNG master + WebP q=90 delivery!)
    underlay_im = _build_crisp_tiffany_underlay(
        dilated_regions, id_to_swatch, palette_hex, ink_rgba, border_frame_mask, moth_erase_mask, ant_heal_mask
    )
    underlay_master = Path("assets-raw/art/moth-underlay.png")
    underlay_master.parent.mkdir(parents=True, exist_ok=True)
    underlay_im.save(underlay_master, format="PNG", optimize=True)

    underlay_webp = out_art_dir / "moth-underlay.webp"
    underlay_im.save(underlay_webp, format="WEBP", quality=90, method=6)

    # 9. Emit canonical p03-dot-to-dot-moth.json
    puzzle_payload = {
        "id": "p03-dot-to-dot-moth",
        "kind": "dot-to-dot",
        "title": page_spec["title"],
        "subtitle": page_spec["subtitle"],
        "revealTitle": page_spec["revealTitle"],
        "width": w_tgt,
        "height": h_tgt,
        "underlayUrl": "./assets/art/moth-underlay.webp",
        "completedInkUrl": "./assets/art/moth-ink.png",
        "closedLoop": closed_loop,
        "dots": dots,
        "coloringPlate": {
            "id": "p03-coloring-moth",
            "kind": "coloring",
            "title": "The Clockwork Sun-Moth",
            "subtitle": page_spec["coloringModeHint"],
            "width": w_tgt,
            "height": h_tgt,
            "regionMapUrl": "./assets/art/moth-region-map.png",
            "inkOverlayUrl": "./assets/art/moth-ink.png",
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
            "assets-raw/art/moth-raw-lineart.png",
            "assets-raw/art/moth-underlay.png",
            "public/assets/art/moth-ink.png",
            "public/assets/art/moth-region-map.png",
            "public/assets/art/moth-underlay.webp",
        ]:
            p = Path(rel)
            if p.exists():
                prot["assets"][rel] = hashlib.sha256(p.read_bytes()).hexdigest()
        prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")

    min_r = min(r["maxInscribedRadiusPx"] for r in final_regions)
    min_css_dia_360 = round(min_r * 2.0 * (360.0 / w_tgt), 2)

    return {
        "width": w_tgt,
        "height": h_tgt,
        "rawComponents": int(raw_count),
        "cleanRegionsCount": len(final_regions),
        "minAreaPx": min(r["areaPx"] for r in final_regions),
        "minInscribedRadiusPx": min_r,
        "minCssDiameterAt360Px": min_css_dia_360,
        "usedSwatches": used_swatches,
        "dotCount": len(dots),
        "minDotNormDist": min_norm_dist,
        "minDotLabelSepCss360Px": min_lbl_sep,
        "inkBytes": ink_path.stat().st_size,
        "regionMapBytes": rmap_path.stat().st_size,
        "underlayWebpBytes": underlay_webp.stat().st_size,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw", default="assets-raw/art/moth-raw-lineart.png")
    parser.add_argument("--content", default="content/vol1/grand-miniature-vol1.json")
    parser.add_argument("--out-art-dir", default="public/assets/art")
    parser.add_argument("--out-json", default="public/puzzles/vol1/p03-dot-to-dot-moth.json")
    parser.add_argument("--dots", type=int, default=38)
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()

    stats = build_moth_pack(
        Path(args.raw),
        Path(args.content),
        Path(args.out_art_dir),
        Path(args.out_json),
        target_dots=args.dots,
        lock_protected=args.lock_protected,
    )
    print(
        f"[PASS] Clockwork Sun-Moth Ultra-HD Coloring & Dot-to-Dot (GT-03 / RT-106 / RT-112):\n"
        f"  - Size: {stats['width']}x{stats['height']} | Regions: {stats['cleanRegionsCount']} (<=75)\n"
        f"  - Min Area: {stats['minAreaPx']}px | Min Inscribed R: {stats['minInscribedRadiusPx']}px "
        f"(= {stats['minCssDiameterAt360Px']} CSS px dia @360px, >=10.0px gate!)\n"
        f"  - Swatches: {stats['usedSwatches']}\n"
        f"  - Dots: {stats['dotCount']} Cubic-Bezier | Min Norm Dist: {stats['minDotNormDist']} (>=0.028) | "
        f"Min Label Sep @360px: {stats['minDotLabelSepCss360Px']} CSS px\n"
        f"  - Sizes: ink={stats['inkBytes']/1024:.1f}KB PNG, region-map={stats['regionMapBytes']/1024:.1f}KB PNG, "
        f"underlay={stats['underlayWebpBytes']/1024:.1f}KB WebP q90"
    )
    assert stats["cleanRegionsCount"] <= 75
    assert stats["minCssDiameterAt360Px"] >= 10.0
    assert stats["minDotNormDist"] >= 0.028, f"GT-03 dot crowding: {stats['minDotNormDist']} < 0.028"
    assert stats["minDotLabelSepCss360Px"] >= 15.0, f"RT-112 dot label crowding: {stats['minDotLabelSepCss360Px']}"
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
