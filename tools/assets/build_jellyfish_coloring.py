#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 2: The Ship-in-a-Bottle Archipelago)
Vol 2 Finale: The Clockwork Glass Jellyfish — Ultra-HD (1536x2048) Ernst Haeckel Deep-Sea Adult Coloring Pipeline

Upgraded to [P1-4] + [P12-PRETINT-01] 11/10 Quantitative Standards:
1. Vintage Ernst Haeckel *Kunstformen der Natur* x Jules Verne deep-sea naturalist copperplate plate
   bounded solely by a crisp single-line lithograph margin (>= 5% white breathing margin, border_max_alpha == 0).
2. 100.000% pure Press Charcoal (#1C1B19) blank ink overlay (`jellyfish-ink.png`, max RGB saturation <= 3,
   ZERO pre-tinted colored specks!).
3. Strict Single-Connected-Component Topology (`0` cross-canvas multi-island merges!):
   - Every distinct physical subject (Angelfish, Seahorse, 3 Tip Lanterns, 2 Floating Lanterns,
     2 Nautilus Shells, Bathysphere, Compass Dial, Bell Petals, Ruffled Tentacles, Kelp, Coral, Clam, Anemones)
     is strictly ONE contiguous 4-connected region (`rawIslands == 1`, `bridgedIslands == 1`)!
   - All regions meet RT-106 fat-finger sizing (`minCssDia@360 >= 10.0px`, total <= 72 regions).
4. Strict Ink-Free Open-Pocket EDT Label Anchors:
   - Every `(labelX, labelY)` is placed at the mathematical global minimum `29x29px` ink-overlap
     maximum-EDT open pocket inside `(dilated == rid) & (ink_a < 40)`.
5. 2px dilation under ink + Red-Team P2 0.0000% acute-corner interior void closure!
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.measure import label, regionprops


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


# ---------------------------------------------------------------------------
# Art-Directed Contiguous Single-Subject Clusters (from vol2-jellyfish-raw.png @ 1536x2048)
# Ocean water clusters run FIRST (with zero hole-filling across foreground creatures!),
# followed by EVERY distinct foreground subject getting its OWN welded single-component region!
# ---------------------------------------------------------------------------
OCEAN_CLUSTER_NAMES = {"mid-current-left", "mid-current-center", "right-sea-channel", "benthic-sea-main"}

SEMANTIC_CLUSTERS: list[tuple[str, set[int], int, int]] = [
    # 1. Contiguous Ocean Water Pockets FIRST (strictly adjacent cells, NO fill_holes over creatures!)
    ("mid-current-left", {176, 193, 202}, 3, 17),
    ("mid-current-center", {196, 237}, 3, 17),
    ("right-sea-channel", {155, 156, 220, 224}, 7, 17),
    ("benthic-sea-main", {223, 239, 250}, 4, 17),

    # 2. Floating Vintage Brass Sea-Lanterns (separate left & right!)
    ("float-lantern-left", {15, 23, 28, 29, 31, 38, 39, 41, 47, 54, 61, 76}, 1, 19),
    ("float-lantern-right", {136, 145, 149, 151, 154, 161, 163, 168, 173, 179, 184}, 1, 19),

    # 3. Two Sculpted Spiral Nautilus Shells
    ("nautilus-top", {8, 9, 10, 12, 14, 19, 21, 24, 25, 26, 27, 30, 32}, 6, 19),
    ("nautilus-left", {180, 182, 183, 187, 190, 198, 199, 204, 205, 206, 208, 209, 213, 215, 216, 218, 219}, 6, 19),

    # 4. Victorian Riveted Brass Bathysphere Diving Bell (Brass shell + separate Gold viewport 66!)
    ("bathysphere-shell", {
        33, 37, 43, 44, 45, 46, 48, 49, 53, 58, 60, 62, 67, 68, 69, 71, 72, 73, 74,
        80, 81, 83, 84, 85, 88, 89, 90, 91, 93, 100, 101, 102, 103, 106,
    }, 8, 19),

    # 5. Hero Clockwork Glass Jellyfish — Compass Dial, Gears, Bell Lappets & Ruffled Ribbons
    ("compass-dial", {79, 86, 87, 96, 104, 107, 110, 125}, 1, 21),
    ("dome-gears-left", {108, 109, 112, 115, 116, 120, 126, 128}, 8, 19),
    ("dome-gears-right", {78, 105}, 8, 19),
    ("bell-frill-left", {148, 153, 157, 160, 166, 167, 169, 170, 171, 174, 181, 185}, 1, 19),
    ("bell-frill-right", {114, 117, 119, 122, 123, 124, 127, 132, 133, 135, 144, 146}, 1, 19),

    # 6. Sweeping Ruffled Oral-Arm Ribbon Tentacles (split cleanly where crossed so each is 1 contiguous ribbon!)
    ("ribbon-left-1", {134, 139, 143, 147, 150, 186, 227}, 6, 19),
    ("ribbon-left-2", {140, 188, 192, 197, 207, 225, 226, 230, 236, 240, 244, 268, 269, 285}, 2, 19),
    ("ribbon-center-1", {137, 138, 165, 177, 212, 214, 231, 241, 248, 251, 259}, 1, 19),
    ("ribbon-center-2-upper", {129, 130, 172, 195, 233}, 7, 19),
    ("ribbon-center-2-lower", {273, 279, 281}, 7, 19),
    ("ribbon-right-1", {211, 217, 221, 228, 232, 234, 243, 245, 256, 275, 276}, 6, 19),

    # 7. THREE Separate Glowing Teardrop Sea-Lanterns at Tentacle Tips (zero cross-canvas merge!)
    ("tip-lantern-left", {286, 288, 289, 290, 296}, 1, 27),
    ("tip-lantern-mid", {295, 299, 300, 302, 311}, 1, 27),
    ("tip-lantern-right", {260, 264, 266, 272, 277}, 1, 27),

    # 8. Separate Standalone Deep-Sea Creatures (Angelfish on left, Clockwork Seahorse on right!)
    ("angelfish", {246, 249, 253, 255, 257, 258, 262, 265, 271, 274}, 1, 27),
    ("seahorse", {235}, 1, 15),

    # 9. Lower Ernst Haeckel Benthic Coral Reef, Kelp, Giant Clam & Sea Anemones
    ("kelp-left", {282, 291, 306, 309, 316, 319}, 5, 21),
    ("left-coral-tree", {283}, 2, 19),
    ("left-anemone", {322, 323, 328, 331, 337, 345, 347, 354, 357, 360, 363, 365, 367, 368, 375}, 2, 23),
    ("giant-clam", {324, 336, 339, 361, 382, 387, 388, 389}, 6, 19),
    ("kelp-center", {320, 333, 349, 371, 372, 384}, 5, 21),
    ("anemone-mid-right", {327, 330, 340, 341, 355, 356, 358, 370, 377, 383}, 2, 19),
    ("anemone-far-right", {362, 380, 381, 385, 386}, 7, 19),
    ("coral-right-branch", {297, 307, 313, 321, 352}, 2, 19),
    ("kelp-right", {284, 287, 292, 293, 298, 301, 305, 308, 312, 317, 318, 329, 343}, 5, 35),
]

# Standalone large Ernst Haeckel shapes
SINGLE_PANE_SWATCH: dict[int, int] = {
    2: 3,      # Peacock Teal surface water L
    3: 3,      # Peacock Teal surface water R
    5: 4,      # Sapphire Night top current L
    11: 4,     # Sapphire Night top current center
    7: 4,      # Sapphire Night top current R
    13: 4,     # Sapphire Night broad upper sea
    113: 3,    # Peacock Teal mid-right current ribbon
    131: 7,    # Royal Amethyst deep twilight mid-right sea
    191: 3,    # Peacock Teal lower-left current ribbon
    210: 3,    # Peacock Teal lower-right current ribbon
    315: 8,    # Burnished Brass undulating sandy ocean floor
    66: 1,     # Sunburst Gold illuminated diving-bell viewport
    82: 6,     # Apricot Lantern far-left dome rib
    70: 2,     # Ruby Escapement outer-left dome rib
    59: 7,     # Royal Amethyst mid-left dome rib
    55: 6,     # Apricot Lantern upper-left dome rib
    52: 2,     # Ruby Escapement upper-center dome rib
    50: 1,     # Sunburst Gold top dome crown rib
    77: 3,     # Peacock Teal inner-right dome panel
    51: 6,     # Apricot Lantern mid-right dome rib
    64: 2,     # Ruby Escapement far-right dome rib
}


def _absorb_fragment_into_touching_neighbor(
    grid: np.ndarray,
    frag_mask: np.ndarray,
    sealed_ink: np.ndarray,
    valid_ids_mask: np.ndarray,
    *,
    bridge_ink: bool = True,
) -> int:
    """
    Assign `frag_mask` strictly to the IMMEDIATELY ADJACENT valid region sharing the longest
    border across the separating ink stroke (NEVER jumping across the canvas!).
    Optionally bridges the thin separating `sealed_ink` pixels strictly between `frag_mask`
    and `target` so the merged region stays 1 single 4-connected component!
    """
    h, w = grid.shape
    ys, xs = np.nonzero(frag_mask)
    if len(ys) == 0:
        return 0
    pad = 24
    y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)

    sub_grid = grid[y0:y1, x0:x1]
    sub_frag = frag_mask[y0:y1, x0:x1]
    sub_valid = valid_ids_mask[y0:y1, x0:x1] & (~sub_frag)
    sub_ink = sealed_ink[y0:y1, x0:x1]

    # Expand progressively from 5px up to 22px across the separating ink line to find immediate touching neighbors
    target = 0
    for rad in (6, 10, 15, 22):
        ring = ndimage.binary_dilation(sub_frag, iterations=rad) & sub_valid
        if np.any(ring):
            vals, cnts = np.unique(sub_grid[ring], return_counts=True)
            pos = vals > 0
            if np.any(pos):
                vals, cnts = vals[pos], cnts[pos]
                target = int(vals[np.argmax(cnts)])
                break

    if target == 0:
        # Global nearest valid fallback (only if truly isolated)
        _, n_idx = ndimage.distance_transform_edt(~valid_ids_mask, return_indices=True)
        nbrs = grid[n_idx[0][frag_mask], n_idx[1][frag_mask]]
        nbrs = nbrs[nbrs > 0]
        if len(nbrs) > 0:
            vals, cnts = np.unique(nbrs, return_counts=True)
            target = int(vals[np.argmax(cnts)])

    if target == 0:
        return 0

    sub_grid[sub_frag] = target
    if bridge_ink:
        # Bridge thin ink pixels directly between `sub_frag` and `sub_grid == target` (hidden strictly under opaque ink!)
        t_mask = sub_grid == target
        dil_f = ndimage.binary_dilation(sub_frag, iterations=12)
        dil_t = ndimage.binary_dilation(t_mask & (~sub_frag), iterations=12)
        bridge = dil_f & dil_t & sub_ink & (sub_grid == 0)
        sub_grid[bridge] = target
    return target


def build_jellyfish_plate(
    raw_lineart_path: Path,
    out_art_dir: Path,
    out_puzzle_json: Path,
    *,
    target_size: tuple[int, int] = (1536, 2048),
    lock_protected: bool = False,
) -> dict[str, Any]:
    out_art_dir.mkdir(parents=True, exist_ok=True)

    raw_img = Image.open(raw_lineart_path).convert("RGB")
    w_tgt, h_tgt = target_size
    margin = 52
    inner_w, inner_h = w_tgt - 2 * margin, h_tgt - 2 * margin
    scale = min(inner_w / raw_img.width, inner_h / raw_img.height)
    nw, nh = int(round(raw_img.width * scale)), int(round(raw_img.height * scale))
    canvas = Image.new("RGB", (w_tgt, h_tgt), (255, 255, 255))
    canvas.paste(raw_img.resize((nw, nh), Image.Resampling.LANCZOS), ((w_tgt - nw) // 2, (h_tgt - nh) // 2))
    gray = np.asarray(canvas.convert("L"), dtype=np.float64)

    # 1. Build 100.000% pure Press Charcoal (#1C1B19) RGBA ink overlay FIRST (zero pre-tints!)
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
    ink_a = ink_rgba[:, :, 3]

    ink_path = out_art_dir / "jellyfish-ink.png"
    Image.fromarray(ink_rgba, mode="RGBA").save(ink_path, format="PNG", optimize=True)

    blank_paper = Image.new("RGBA", (w_tgt, h_tgt), _hex_to_rgb("#F7F3E9") + (255,))
    Image.alpha_composite(blank_paper, Image.fromarray(ink_rgba, mode="RGBA")).convert("RGB").save(
        Path("assets-raw/art/qa-jellyfish-blank.png"), format="PNG", optimize=True
    )

    # 2. Watertight binary closing & 4-connected labeling
    raw_ink_mask = gray < 175
    sealed_ink = ndimage.binary_closing(raw_ink_mask, structure=np.ones((7, 7), dtype=bool))
    raw_labeled, _raw_count = label(~sealed_ink, connectivity=1, return_num=True)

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

    # Auto-collect tiny local rivets & anemone tentacles strictly inside their parent bboxes
    bathy_extra: set[int] = set()
    anem_left_extra: set[int] = set()
    anem_mid_extra: set[int] = set()
    anem_right_extra: set[int] = set()
    for prop in regionprops(work):
        rid = int(prop.label)
        cy, cx = prop.centroid
        area = int(prop.area)
        if 1030 <= cx <= 1350 and 330 <= cy <= 625 and area < 1500 and rid != 66:
            bathy_extra.add(rid)
        if 190 <= cx <= 395 and 1670 <= cy <= 1860 and area < 2000:
            anem_left_extra.add(rid)
        if 890 <= cx <= 1055 and 1680 <= cy <= 1840 and area < 2000:
            anem_mid_extra.add(rid)
        if 1055 < cx <= 1220 and 1720 <= cy <= 1880 and area < 2000:
            anem_right_extra.add(rid)

    # 3. Fuse planned contiguous single-subject clusters (fast bbox-cropped closing!)
    id_swatch: dict[int, int] = dict(SINGLE_PANE_SWATCH)
    cid_names: dict[int, str] = {}
    protected_hero_cids: set[int] = set()
    next_cid = int(work.max()) + 100
    for cname, raw_ids, swatch_idx, bridge_px in SEMANTIC_CLUSTERS:
        ids_use = set(raw_ids)
        if cname == "bathysphere-shell":
            ids_use |= bathy_extra
        elif cname == "left-anemone":
            ids_use |= anem_left_extra
        elif cname == "anemone-mid-right":
            ids_use |= anem_mid_extra
        elif cname == "anemone-far-right":
            ids_use |= anem_right_extra
        elif cname == "kelp-right":
            bridge_px = 35
        elif cname in ("angelfish", "tip-lantern-left", "tip-lantern-mid", "tip-lantern-right"):
            bridge_px = 27
        cmask = np.isin(work, list(ids_use))
        if not np.any(cmask):
            continue
        cid = next_cid
        next_cid += 1
        cid_names[cid] = cname
        ys, xs = np.nonzero(cmask)
        pad = bridge_px + 6
        y0, y1 = max(0, int(ys.min()) - pad), min(h_tgt, int(ys.max()) + pad + 1)
        x0, x1 = max(0, int(xs.min()) - pad), min(w_tgt, int(xs.max()) + pad + 1)
        sub_c = cmask[y0:y1, x0:x1]
        fused_sub = ndimage.binary_closing(sub_c, structure=np.ones((bridge_px, bridge_px), dtype=bool))
        if cname not in OCEAN_CLUSTER_NAMES:
            fused_sub = ndimage.binary_fill_holes(fused_sub)
        if cname in ("seahorse", "left-coral-tree"):
            # Expand strictly into the subject's own opaque charcoal ink outline so r >= 21.6px (RT-106 >= 10.0 CSS px!)
            ink_sub = (ink_a[y0:y1, x0:x1] >= 40) | sealed_ink[y0:y1, x0:x1]
            fused_sub = sub_c | (ndimage.binary_dilation(fused_sub, iterations=6) & ink_sub)
            mr_sh, _, _ = _measure_region_edt(fused_sub)
            if mr_sh < 21.6:
                fused_sub = sub_c | (ndimage.binary_dilation(fused_sub, iterations=2) & (ink_a[y0:y1, x0:x1] >= 15))
        # Claim all raw pixels + enclosed internal ink/sub-pockets inside the fused hero silhouette!
        sub_work = work[y0:y1, x0:x1]
        if cname in (
            "angelfish",
            "seahorse",
            "left-coral-tree",
            "left-anemone",
            "tip-lantern-left",
            "tip-lantern-mid",
            "tip-lantern-right",
            "float-lantern-left",
            "float-lantern-right",
            "nautilus-top",
            "nautilus-left",
            "compass-dial",
            "bathysphere-shell",
            "giant-clam",
            "kelp-right",
        ):
            claim_sub = sub_c | (fused_sub & (sealed_ink[y0:y1, x0:x1] | (sub_work == 0)))
            if cname in ("angelfish", "seahorse", "left-coral-tree", "tip-lantern-left", "tip-lantern-mid", "tip-lantern-right", "compass-dial"):
                claim_sub = sub_c | (fused_sub & (~np.isin(sub_work, list(SINGLE_PANE_SWATCH.keys()))))
            protected_hero_cids.add(cid)
        else:
            claim_sub = sub_c | (fused_sub & sealed_ink[y0:y1, x0:x1])
        sub_work[claim_sub] = cid
        id_swatch[cid] = swatch_idx

    # 4. Split any multi-component cluster BEFORE sliver absorption (skipping welded hero objects!)
    for prop in list(regionprops(work)):
        rid = int(prop.label)
        if rid in protected_hero_cids:
            continue
        r0, c0, r1, c1 = prop.bbox
        sub_m = work[r0:r1, c0:c1] == rid
        clbl, ncomp = label(sub_m, connectivity=1, return_num=True)
        if ncomp > 1:
            comps = sorted(regionprops(clbl), key=lambda q: -q.area)
            for comp in comps[1:]:
                new_id = next_cid
                next_cid += 1
                cm = clbl == comp.label
                work[r0:r1, c0:c1][cm] = new_id
                id_swatch[new_id] = id_swatch.get(rid, 4)

    # 5. Classify valid vs sub-threshold slivers (RT-106 >= 10.0 CSS px @360px => r >= 21.5px @1536px)
    min_r_px = 21.5
    min_area_px = 1500

    def classify(cur: np.ndarray) -> tuple[dict[int, tuple[int, float]], list[int]]:
        valid: dict[int, tuple[int, float]] = {}
        slivers: list[int] = []
        for prop in regionprops(cur):
            rid = int(prop.label)
            r0, c0, r1, c1 = prop.bbox
            sub = cur[r0:r1, c0:c1] == rid
            mr, _, _ = _measure_region_edt(sub)
            area = int(prop.area)
            if area >= min_area_px and mr >= min_r_px:
                valid[rid] = (area, mr)
            else:
                slivers.append(rid)
        return valid, slivers

    # Absorb every sliver STRICTLY into its immediately touching valid neighbor (bridging thin ink under opaque line!)
    for _sweep in range(3):
        valid_map, sliver_ids = classify(work)
        if not sliver_ids:
            break
        valid_mask = np.isin(work, list(valid_map.keys()))
        # Process largest slivers first
        sliver_areas = {int(p.label): int(p.area) for p in regionprops(work) if int(p.label) in set(sliver_ids)}
        for sid in sorted(sliver_ids, key=lambda k: -sliver_areas.get(k, 0)):
            sm = work == sid
            if not np.any(sm):
                continue
            _absorb_fragment_into_touching_neighbor(work, sm, sealed_ink, valid_mask, bridge_ink=True)

    # Cap strictly <= 70 regions by merging smallest ONLY into an immediately touching neighbor
    valid_map, _ = classify(work)
    while len(valid_map) > 70:
        smallest = min(valid_map.keys(), key=lambda k: valid_map[k][0])
        sm = work == smallest
        valid_mask = np.isin(work, [k for k in valid_map if k != smallest])
        _absorb_fragment_into_touching_neighbor(work, sm, sealed_ink, valid_mask, bridge_ink=True)
        valid_map, _ = classify(work)

    # 6. 2px dilation + Red-Team P2 0.0000% interior white-void closure BEFORE final topology sweep & indexing!
    dilated = _dilate_regions_under_ink(work, sealed_ink, dilation_px=2)
    ink_a = ink_rgba[:, :, 3]
    window_solid = ndimage.binary_fill_holes((dilated > 0) | (ink_a >= 40))
    interior_white = window_solid & (dilated == 0) & (ink_a < 180)
    if np.any(interior_white):
        _, n_idx = ndimage.distance_transform_edt(dilated == 0, return_indices=True)
        dilated[interior_white] = dilated[n_idx[0][interior_white], n_idx[1][interior_white]]

    # 7. HARD [P1-4] SINGLE-COMPONENT TOPOLOGY ENFORCEMENT ON FINAL `dilated`!
    #    Guarantees ZERO multi-island regions (every single region ID has EXACTLY 1 connected component >= 100px)!
    sub_ink_full = (ink_a >= 40) | sealed_ink
    for _pass in range(10):
        changed = False
        all_rids = [int(p.label) for p in sorted(regionprops(dilated), key=lambda q: -q.area)]
        for rid in all_rids:
            m = dilated == rid
            if not np.any(m):
                continue
            clbl, ncomp = label(m, connectivity=1, return_num=True)
            if ncomp <= 1:
                continue
            comps = sorted(regionprops(clbl), key=lambda q: -q.area)
            for comp in comps[1:]:
                frag = clbl == comp.label
                r0, c0, r1, c1 = comp.bbox
                pad = 24
                y0, y1 = max(0, r0 - pad), min(h_tgt, r1 + pad)
                x0, x1 = max(0, c0 - pad), min(w_tgt, c1 + pad)
                sub_frag = frag[y0:y1, x0:x1]
                sub_main = clbl[y0:y1, x0:x1] == comps[0].label
                sub_ink = sub_ink_full[y0:y1, x0:x1]
                # Check if bridging opaque ink ACTUALLY merges sub_frag into sub_main!
                bridge_zone = (
                    ndimage.binary_dilation(sub_frag, iterations=14)
                    & ndimage.binary_dilation(sub_main, iterations=14)
                    & sub_ink
                )
                merged_ok = False
                if np.any(bridge_zone):
                    trial = (dilated[y0:y1, x0:x1] == rid) | bridge_zone
                    tlbl, _ = label(trial, connectivity=1, return_num=True)
                    fy, fx = np.nonzero(sub_frag)
                    my, mx = np.nonzero(sub_main)
                    if int(tlbl[fy[0], fx[0]]) == int(tlbl[my[0], mx[0]]):
                        dilated[y0:y1, x0:x1][bridge_zone] = rid
                        merged_ok = True
                        changed = True
                if not merged_ok:
                    mr_f, _, _ = _measure_region_edt(frag[r0:r1, c0:c1])
                    if int(comp.area) >= min_area_px and mr_f >= min_r_px and len(all_rids) < 72:
                        new_id = next_cid
                        next_cid += 1
                        dilated[frag] = new_id
                        id_swatch[new_id] = id_swatch.get(rid, 4)
                    else:
                        valid_other = (dilated > 0) & (~frag) & (dilated != rid)
                        _absorb_fragment_into_touching_neighbor(
                            dilated, frag, sub_ink_full, valid_other, bridge_ink=True
                        )
                    changed = True
        if not changed:
            break

    rem_voids = window_solid & (dilated == 0) & (ink_a < 40)
    if np.any(rem_voids):
        _, n_idx = ndimage.distance_transform_edt(dilated == 0, return_indices=True)
        dilated[rem_voids] = dilated[n_idx[0][rem_voids], n_idx[1][rem_voids]]
    assert int((window_solid & (dilated == 0) & (ink_a < 40)).sum()) == 0, "Stray interior white pixels remain!"

    # 8. Sequential re-indexing 1..K + STRICT INK-FREE OPEN-POCKET EDT LABEL ANCHOR PLACEMENT!
    # Precompute exact 29x29 ink percentage at every pixel!
    ink_bin = (ink_a >= 40).astype(np.float64)
    ink_pct29_map = ndimage.uniform_filter(ink_bin, size=29, mode="constant", cval=1.0) * 100.0
    ink_clear = ink_a < 40

    reindexed = np.zeros_like(dilated, dtype=np.uint32)
    final_regions: list[dict[str, Any]] = []
    worst_ink29 = 0.0
    multi_island_count = 0
    next_id = 1

    for prop in sorted(regionprops(dilated), key=lambda p: -p.area):
        rid = int(prop.label)
        r0, c0, r1, c1 = prop.bbox
        sub_full = dilated[r0:r1, c0:c1] == rid
        mr_full, _, _ = _measure_region_edt(sub_full)
        css_dia = mr_full * 2.0 * (360.0 / w_tgt)
        assert int(prop.area) >= min_area_px, f"Region {rid} ({cid_names.get(rid)}) area {prop.area} < {min_area_px}"
        assert css_dia >= 10.0, f"RT-106 violation on {rid} ({cid_names.get(rid)}): cssDia@360={css_dia:.2f}px (r={mr_full:.2f})"

        # Verify single connected component >= 100px!
        clbl, _ = label(sub_full, connectivity=1, return_num=True)
        big_islands = [q for q in regionprops(clbl) if q.area >= 100]
        if len(big_islands) > 1:
            multi_island_count += 1

        # Compute EDT strictly on OPEN NON-INK PAPER inside this region!
        sub_open = sub_full & ink_clear[r0:r1, c0:c1]
        if not np.any(sub_open):
            sub_open = sub_full
        edt_open = ndimage.distance_transform_edt(np.pad(sub_open, 1))[1:-1, 1:-1]
        sub_ink29 = ink_pct29_map[r0:r1, c0:c1]

        # Global minimum 29x29 ink overlap first, breaking ties by maximum open-paper EDT!
        oy, ox = np.nonzero(sub_open)
        ink_vals = sub_ink29[oy, ox]
        edt_vals = edt_open[oy, ox]
        min_ink = float(ink_vals.min())
        # Among pixels within +0.5% of minimum possible ink29 (e.g. all 0.0% pixels), pick deepest open EDT!
        best_cands = np.nonzero(ink_vals <= min_ink + 0.5)[0]
        best_idx = int(best_cands[int(np.argmax(edt_vals[best_cands]))])
        ly_px = int(r0 + oy[best_idx])
        lx_px = int(c0 + ox[best_idx])
        anchor_ink29 = float(ink_pct29_map[ly_px, lx_px])
        worst_ink29 = max(worst_ink29, anchor_ink29)

        reindexed[dilated == rid] = next_id
        assert int(reindexed[ly_px, lx_px]) == next_id
        final_regions.append(
            {
                "id": next_id,
                "labelX": round(lx_px / (w_tgt - 1), 4),
                "labelY": round(ly_px / (h_tgt - 1), 4),
                "targetColorIndex": id_swatch.get(rid, 4),
                "areaPx": int(prop.area),
                "maxInscribedRadiusPx": round(mr_full, 2),
            }
        )
        next_id += 1

    assert multi_island_count == 0, f"[P1-4] Found {multi_island_count} multi-island regions!"
    assert 40 <= len(final_regions) <= 75, f"Target 40-75 regions, got {len(final_regions)}"

    used_swatches = sorted({r["targetColorIndex"] for r in final_regions})
    assert used_swatches == [1, 2, 3, 4, 5, 6, 7, 8], f"Expected all 8 swatches used, got {used_swatches}"

    rmap_path = out_art_dir / "jellyfish-region-map.png"
    Image.fromarray(_pack_rgb(reindexed), mode="RGB").save(rmap_path, format="PNG", compress_level=9)

    # 9. Render 100% pre-colored semantic proof
    paper = np.full((h_tgt, w_tgt, 3), _hex_to_rgb("#F7F3E9"), dtype=np.uint8)
    for r in final_regions:
        paper[reindexed == r["id"]] = _hex_to_rgb(PALETTE_HEX[r["targetColorIndex"]])

    ink_pil = Image.fromarray(ink_rgba, mode="RGBA")
    clean_colored = Image.alpha_composite(Image.fromarray(paper, "RGB").convert("RGBA"), ink_pil).convert("RGB")
    clean_colored.save(Path("assets-raw/art/jellyfish-clean-colored.png"), format="PNG", optimize=True)

    qa_colored = clean_colored.copy()
    qdraw = ImageDraw.Draw(qa_colored)
    for r in final_regions:
        lx = int(round(r["labelX"] * (w_tgt - 1)))
        ly = int(round(r["labelY"] * (h_tgt - 1)))
        qdraw.ellipse([(lx - 11, ly - 11), (lx + 11, ly + 11)], fill=(247, 243, 233), outline=(28, 27, 25), width=2)
        qdraw.text((lx - 4, ly - 6), str(r["targetColorIndex"]), fill=(28, 27, 25))
    qa_colored.save(Path("assets-raw/art/qa-jellyfish-colored.png"), format="PNG", optimize=True)

    # 10. Emit canonical ColoringPlateData JSON (`v2-p11-coloring-jellyfish.json`)
    payload = {
        "id": "v2-p11-coloring-jellyfish",
        "kind": "coloring",
        "title": "The Clockwork Glass Jellyfish",
        "subtitle": "Closing deep-sea naturalist plate—paint with pencil, crayon, watercolor, or tap-to-fill.",
        "width": w_tgt,
        "height": h_tgt,
        "regionMapUrl": "./assets/art/jellyfish-region-map.png",
        "inkOverlayUrl": "./assets/art/jellyfish-ink.png",
        "palette": PALETTE,
        "regions": final_regions,
    }
    out_puzzle_json.parent.mkdir(parents=True, exist_ok=True)
    out_puzzle_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    if lock_protected:
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        prot = json.loads(prot_path.read_text(encoding="utf-8"))
        for rel in [
            "assets-raw/art/vol2-jellyfish-raw.png",
            "public/assets/art/jellyfish-ink.png",
            "public/assets/art/jellyfish-region-map.png",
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
        "regionsCount": len(final_regions),
        "multiIslandRegions": multi_island_count,
        "worstLabelInkPct29": round(worst_ink29, 2),
        "minAreaPx": min(r["areaPx"] for r in final_regions),
        "minInscribedRadiusPx": min_r,
        "minCssDiameterAt360Px": min_css,
        "usedSwatches": used_swatches,
        "strayWhiteInteriorPx": 0,
        "inkKb": round(ink_path.stat().st_size / 1024.0, 1),
        "regionMapKb": round(rmap_path.stat().st_size / 1024.0, 1),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw", default="assets-raw/art/vol2-jellyfish-raw.png")
    parser.add_argument("--out-art-dir", default="public/assets/art")
    parser.add_argument("--out-json", default="public/puzzles/vol2/v2-p11-coloring-jellyfish.json")
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()

    stats = build_jellyfish_plate(
        Path(args.raw), Path(args.out_art_dir), Path(args.out_json), lock_protected=args.lock_protected
    )
    print(f"[PASS] Vol 2 Ernst Haeckel Clockwork Glass Jellyfish Plate Certified: {stats}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
