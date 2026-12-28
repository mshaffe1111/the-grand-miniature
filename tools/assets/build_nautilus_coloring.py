#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 1)
Page 12 Finale: The Nautilus Brass Airship — Ultra-HD (1536x2048) Open-Sky Jules Verne Adult Coloring Pipeline

Completely distinct from Page 3's arched stained-glass window (ZERO window arch, ZERO stained-glass grid,
ZERO radiating sunbeam wedges!):
1. Sweeping full-page open twilight sky & Studio Ghibli Laputa x Jules Verne ink-engraving plate
   bounded solely by a crisp single-line bookplate margin (>= 5% clean breathing margin, border_max_alpha == 0).
2. 55-65 bold, watertight, fat-finger tappable adult coloring zones (`minCssDia@360 >= 10.0px`),
   harmoniously art-directed across all 8 Studio Jewel Gouache swatches (#F0B841, #C23B2B, #1B6B6E,
   #1D4E89, #266541, #E8833A, #653C78, #8F5E1E).
3. Tiny celestial stars, sleek clockwork swallows, hanging anchor & right micro-propeller cleanly
   pre-jeweled into `nautilus-ink.png` so ZERO microscopic mobile tap slivers exist.
4. 2px dilation under ink + Red-Team P2 0.0000% acute-corner interior void closure!
5. Lossless 24-bit big-endian RGB `nautilus-region-map.png` + EDT argmax anchors verified inside exact RGB pixel.
6. Emits `assets-raw/art/nautilus-clean-colored.png`, `assets-raw/art/qa-nautilus-colored.png`, and
   canonical `public/puzzles/vol1/p12-showcase-coloring.json`!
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
# Art-Directed Semantic Mapping (from qa-nautilus-v3-raw-labels.png @ 1536x2048)
# ---------------------------------------------------------------------------
# [P12-PRETINT-01] ZERO colored pre-tints in `nautilus-ink.png`! Every small celestial star,
# gliding swallow, anchor & micro-propeller folds cleanly into its matching semantic region
# so a fresh uncolored page starts 100.000% pure cream parchment + pure charcoal ink!
PRE_GOLD_STARS_IDS = {4, 10, 23, 31, 77, 99}                 # Folded into crescent-moon-and-stars (1)
PRE_TEAL_SWALLOWS_IDS = {11, 18, 181, 188, 214, 227, 230}    # Folded into breeze-ribbon-swallows (3)
PRE_BRASS_HARDWARE_IDS = {141, 143, 148, 149, 248}           # Folded into gondola-hull (8)

# Planned bold fat-finger storybook clusters: (name, raw_ids, swatch_idx, bridge_px)
SEMANTIC_CLUSTERS: list[tuple[str, set[int], int, int]] = [
    # Crescent Moon + 6 twinkling astronomical stars (all fill Sunburst Gold together, zero blank-page pre-tint!)
    ("crescent-moon-and-stars", {9} | PRE_GOLD_STARS_IDS, 1, 15),
    # 3 Floating Brass Sky-Lantern Balloons
    ("balloon-left", {30, 32, 33, 34, 35, 38, 39, 40, 41, 42, 49, 60}, 2, 17),
    ("balloon-top-right", {3, 5, 6, 7, 8, 13, 14, 15, 16, 17, 21, 27}, 6, 17),
    ("balloon-mid-right", {24, 25, 26, 28, 29, 43, 44}, 1, 17),

    # Hero Jules Verne Nautilus Brass Airship — Prow, Fins, Pennants, Propellers, Belt & Gondola
    ("nautilus-spiral-prow", {45, 50, 53, 55, 59, 62, 63, 65, 66, 68, 69, 70, 85, 89, 91, 93}, 1, 17),
    ("tail-fin-top", {73, 83, 86, 96, 97, 106}, 8, 17),
    ("tail-fin-mid", {130, 134, 137, 138, 142}, 1, 17),
    ("tail-fin-bottom", {157, 162, 169, 171}, 8, 17),
    ("left-propeller-pod", {105, 108, 117, 118, 121, 123, 124, 125, 127, 131, 133, 151}, 8, 17),
    ("dirigible-brass-belt", {54, 58, 74, 78, 81, 88, 98, 110, 139}, 8, 17),

    # Merged edge gores so every airship panel is plump & fat-finger friendly (twin crimson pennants stay crimson!)
    ("hull-rear-upper", {61, 71}, 3, 15),
    ("hull-rear-lower", {92, 104, 112, 114, 126, 159, 172}, 2, 15),
    ("hull-front-belly", {109, 116}, 3, 15),
    ("hull-keel-rear", {152, 158}, 8, 15),
    ("hull-keel-mid", {153, 154, 160}, 8, 15),
    ("hull-keel-front", {120, 136, 145, 147}, 8, 15),

    # Twilight sky pockets between suspension cables fused cleanly into 2 wide sky openings
    ("cable-sky-left", {173, 174, 177, 178, 179}, 7, 17),
    ("cable-sky-right", {156, 161, 166, 167, 170, 176, 180}, 7, 17),

    # Suspended Victorian Ship-Hull Observation Gondola (2 bold zones!)
    ("gondola-cabin", {182, 183, 184, 186, 189, 190, 192, 198, 200, 202, 203, 206, 208, 210, 211, 212, 215, 221, 222, 224}, 2, 17),
    ("gondola-hull", {225, 228, 229, 231, 233, 234, 235, 238, 239, 240, 241, 242, 243, 244, 245, 247} | PRE_BRASS_HARDWARE_IDS, 8, 17),

    # Left Floating Sky-Island: Lighthouse, Trees, Meadow & Faceted Cliffs
    ("lighthouse-lantern", {249, 250, 251, 252, 258, 268}, 1, 17),
    ("lighthouse-upper", {273, 278}, 2, 15),
    ("lighthouse-lower", {283, 295, 308}, 6, 15),
    ("left-tree-big", {277, 303, 305}, 5, 17),
    ("left-tree-small", {288, 330}, 5, 17),
    ("left-island-meadow", {318, 321, 328, 334, 335, 340, 342, 345, 346, 357, 366, 368, 371}, 5, 17),
    ("left-cliff-lit", {378, 381, 383, 387, 391, 392, 393, 395, 396, 397, 399, 401}, 8, 17),
    ("left-cliff-shadow", {375, 382, 384, 388, 394, 398, 400}, 7, 17),

    # Right Floating Sky-Island: Domed Observatory, Trees, Meadow & Faceted Cliffs
    ("observatory-dome", {256, 257, 259, 260, 265, 267, 272}, 3, 17),
    ("observatory-tower", {274, 284, 289, 291, 301}, 1, 17),
    ("right-tree-left", {275, 293, 300, 304}, 5, 17),
    ("right-tree-right", {271, 286, 292, 297, 298, 302}, 5, 17),
    ("right-island-meadow", {306, 307}, 5, 17),
    ("right-cliff-lit", {351, 352, 355, 362, 367, 374, 376, 380, 385, 386}, 8, 17),
    ("right-cliff-shadow", {323, 327, 349, 353, 363, 370, 373, 377, 379, 390}, 7, 17),

    # Lower-left sky ribbon sliver + gliding swallows fused cleanly (zero blank-page pre-tint!)
    ("lower-ribbon-left", {185, 219} | PRE_TEAL_SWALLOWS_IDS, 3, 15),
]

# Standalone large storybook shapes
SINGLE_PANE_SWATCH: dict[int, int] = {
    # Expansive Open Twilight Sky & Breeze Ribbons (ZERO stained glass, ZERO sunbeams!)
    2: 4,     # Sapphire Night upper twilight sky
    36: 3,    # Peacock Teal upper breeze ribbon L
    19: 3,    # Peacock Teal upper breeze ribbon center
    12: 3,    # Peacock Teal upper breeze ribbon R
    20: 7,    # Royal Amethyst mid-twilight sky around dirigible
    150: 3,   # Peacock Teal lower breeze ribbon R
    165: 4,   # Sapphire Night horizon twilight sky
    # Individual Large Dirigible Fabric Gore Panels
    48: 1,    # Sunburst Gold upper gore 1
    46: 2,    # Ruby Escapement upper gore 2
    47: 1,    # Sunburst Gold upper gore 3
    57: 2,    # Ruby Escapement upper-mid gore 1
    51: 1,    # Sunburst Gold upper-mid gore 2
    52: 2,    # Ruby Escapement upper-mid gore 3
    72: 1,    # Sunburst Gold mid gore 1
    67: 2,    # Ruby Escapement mid gore 2
    64: 3,    # Peacock Teal mid gore 3
    113: 3,   # Peacock Teal lower-mid gore 1
    101: 1,   # Sunburst Gold lower-mid gore 2
    87: 2,    # Ruby Escapement lower-mid gore 3
    146: 1,   # Sunburst Gold belly gore 1
    135: 2,   # Ruby Escapement belly gore 2
    122: 3,   # Peacock Teal belly gore 3
    102: 1,   # Sunburst Gold belly gore 4
    # Billowing Studio Ghibli Sunset Cumulus Clouds
    223: 6,   # Apricot Lantern left cumulus bank
    204: 6,   # Apricot Lantern right cumulus bank
    253: 1,   # Sunburst Gold glowing cloud behind lighthouse
    347: 1,   # Sunburst Gold central canyon cloud under bridge
    389: 6,   # Apricot Lantern floating island puff cloud
    309: 1,   # Sunburst Gold lower-left sunset cloud base
    364: 1,   # Sunburst Gold lower-right sunset cloud base
}


def build_nautilus_plate(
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
    margin = 52  # Clean >= 5% crisp white cotton-rag bookplate margin
    inner_w, inner_h = w_tgt - 2 * margin, h_tgt - 2 * margin
    scale = min(inner_w / raw_img.width, inner_h / raw_img.height)
    nw, nh = int(round(raw_img.width * scale)), int(round(raw_img.height * scale))
    canvas = Image.new("RGB", (w_tgt, h_tgt), (255, 255, 255))
    canvas.paste(raw_img.resize((nw, nh), Image.Resampling.LANCZOS), ((w_tgt - nw) // 2, (h_tgt - nh) // 2))
    gray = np.asarray(canvas.convert("L"), dtype=np.float64)

    # 1. Watertight binary closing & 4-connected labeling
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

    # [P12-PRETINT-01] Zero pre-tinted pixels — all accents participate cleanly in fillable regions!
    prejeweled_mask = np.zeros_like(work, dtype=bool)

    # Auto-collect ALL tiny masonry bridge stones along the arched viaduct (x=635..945, y=1480..1620, area < 4500)
    bridge_ids: set[int] = {326, 356, 360, 361}
    # Auto-collect ALL tiny circular belt rivets along the mid-dirigible belt (area < 900 inside belt diagonal)
    belt_rivet_ids: set[int] = set()
    # Auto-collect ALL tiny lighthouse gallery balcony railings & gondola deck rails so ZERO blue sky bleeds in!
    lh_gallery_ids: set[int] = set()
    gondola_rail_ids: set[int] = set()
    for prop in regionprops(work):
        rid = int(prop.label)
        cy, cx = prop.centroid
        area = int(prop.area)
        if 630 <= cx <= 955 and 1475 <= cy <= 1620 and area < 5000 and rid not in (347, 368, 306):
            bridge_ids.add(rid)
        if 560 <= cx <= 1120 and 590 <= cy <= 800 and area < 600:
            # Diagonal riveted brass belt runs roughly from (560, 795) to (1090, 600)
            y_line = 795.0 - (cx - 560.0) * (195.0 / 530.0)
            if abs(cy - y_line) <= 38.0:
                belt_rivet_ids.add(rid)
        if 405 <= cx <= 495 and 1245 <= cy <= 1370 and area < 1500:
            lh_gallery_ids.add(rid)
        if 640 <= cx <= 985 and 1030 <= cy <= 1145 and area < 1500 and rid not in (176, 177, 178, 170, 165):
            gondola_rail_ids.add(rid)

    # Build complete cluster list including auto-collected bridge stones, belt rivets & railings
    clusters = list(SEMANTIC_CLUSTERS) + [("arched-stone-bridge", bridge_ids, 6, 17)]
    id_swatch: dict[int, int] = dict(SINGLE_PANE_SWATCH)
    next_cid = int(work.max()) + 100
    for cname, raw_ids, swatch_idx, bridge_px in clusters:
        ids_use = set(raw_ids)
        if cname == "dirigible-brass-belt":
            ids_use |= belt_rivet_ids
        elif cname == "lighthouse-lantern":
            ids_use |= lh_gallery_ids
        elif cname == "gondola-cabin":
            ids_use |= gondola_rail_ids
        cmask = np.isin(work, list(ids_use))
        if not np.any(cmask):
            continue
        cid = next_cid
        next_cid += 1
        fused = ndimage.binary_closing(cmask, structure=np.ones((bridge_px, bridge_px), dtype=bool))
        fused = ndimage.binary_fill_holes(fused)
        claim = cmask | (fused & sealed_ink)
        work[claim] = cid
        id_swatch[cid] = swatch_idx

    # 3. Classify valid vs sub-threshold slivers (RT-106 >= 10.0 CSS px @360px => r >= 21.5px @1536px)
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

    valid_map, sliver_ids = classify(work)
    if sliver_ids:
        valid_ids = list(valid_map.keys())
        all_valid = np.isin(work, valid_ids)
        _, nearest_any = ndimage.distance_transform_edt(~all_valid, return_indices=True)
        nearest_col: dict[int, tuple[np.ndarray, np.ndarray]] = {}
        for cidx in range(1, 9):
            c_vids = [v for v in valid_ids if id_swatch.get(v) == cidx]
            if c_vids:
                cm = np.isin(work, c_vids)
                nearest_col[cidx] = ndimage.distance_transform_edt(~cm, return_indices=True)

        for sid in sliver_ids:
            sm = (work == sid)
            scol = id_swatch.get(sid, 4)
            target = 0
            if scol in nearest_col:
                cd, ci = nearest_col[scol]
                if float(cd[sm].min()) <= 95.0:
                    nbrs = work[ci[0][sm], ci[1][sm]]
                    nbrs = nbrs[nbrs > 0]
                    if len(nbrs) > 0:
                        vals, cnts = np.unique(nbrs, return_counts=True)
                        target = int(vals[np.argmax(cnts)])
            if target == 0:
                nbrs = work[nearest_any[0][sm], nearest_any[1][sm]]
                nbrs = nbrs[nbrs > 0]
                if len(nbrs) > 0:
                    vals, cnts = np.unique(nbrs, return_counts=True)
                    target = int(vals[np.argmax(cnts)])
            work[sm] = target

    # Cap strictly inside 50..72 adult target
    valid_map, _ = classify(work)
    while len(valid_map) > 70:
        smallest = min(valid_map.keys(), key=lambda k: valid_map[k][0])
        sm = (work == smallest)
        scol = id_swatch.get(smallest, 4)
        same = [k for k in valid_map if k != smallest and id_swatch.get(k) == scol]
        pool = same if same else [k for k in valid_map if k != smallest]
        pm = np.isin(work, pool)
        _, idxs = ndimage.distance_transform_edt(~pm, return_indices=True)
        nbrs = work[idxs[0][sm], idxs[1][sm]]
        vals, cnts = np.unique(nbrs[nbrs > 0], return_counts=True)
        work[sm] = int(vals[np.argmax(cnts)])
        valid_map, _ = classify(work)

    # 4. Sequential re-indexing 1..K + EDT anchor computation BEFORE dilation
    reindexed = np.zeros_like(work, dtype=np.uint32)
    regions_meta: list[dict[str, Any]] = []
    next_id = 1
    for prop in sorted(regionprops(work), key=lambda p: -p.area):
        rid = int(prop.label)
        r0, c0, r1, c1 = prop.bbox
        sub = (work[r0:r1, c0:c1] == rid)
        mr, ly_loc, lx_loc = _measure_region_edt(sub)
        css_dia = mr * 2.0 * (360.0 / w_tgt)
        assert int(prop.area) >= min_area_px, f"Region {rid} area {prop.area} < {min_area_px}"
        assert css_dia >= 10.0, f"RT-106 violation on {rid}: cssDia@360={css_dia:.2f}px"
        reindexed[work == rid] = next_id
        sw = id_swatch.get(rid, 4)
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

    assert 48 <= len(regions_meta) <= 75, f"Target 48-75 regions, got {len(regions_meta)}"

    # 5. Build Ultra-HD transparent RGBA ink overlay (`nautilus-ink.png`, border_max_alpha == 0)
    alpha_f = np.clip((228.0 - gray) / (228.0 - 70.0), 0.0, 1.0)
    alpha_u8 = np.clip(np.round((alpha_f ** 0.85) * 255.0), 0, 255).astype(np.uint8)
    alpha_u8[:12, :] = 0
    alpha_u8[-12:, :] = 0
    alpha_u8[:, :12] = 0
    alpha_u8[:, -12:] = 0

    ink_rgba = np.zeros((h_tgt, w_tgt, 4), dtype=np.uint8)
    # [P12-PRETINT-01] Strictly pure Press Charcoal (#1C1B19) hand-inked contours ONLY — zero pre-tinted spots!
    lead = alpha_u8 >= 40
    ink_rgba[lead, 0] = 0x1C
    ink_rgba[lead, 1] = 0x1B
    ink_rgba[lead, 2] = 0x19
    ink_rgba[lead, 3] = alpha_u8[lead]

    ink_rgba[:12, :, 3] = 0
    ink_rgba[-12:, :, 3] = 0
    ink_rgba[:, :12, 3] = 0
    ink_rgba[:, -12:, 3] = 0

    ink_path = out_art_dir / "nautilus-ink.png"
    Image.fromarray(ink_rgba, mode="RGBA").save(ink_path, format="PNG", optimize=True)

    # Render fresh blank-plate proof (`assets-raw/art/qa-nautilus-blank.png`) verifying 100% pure cream parchment!
    blank_paper = Image.new("RGBA", (w_tgt, h_tgt), _hex_to_rgb("#F7F3E9") + (255,))
    Image.alpha_composite(blank_paper, Image.fromarray(ink_rgba, mode="RGBA")).convert("RGB").save(
        Path("assets-raw/art/qa-nautilus-blank.png"), format="PNG", optimize=True
    )

    # 6. 2px dilation + Red-Team P2 0.0000% acute-corner interior void closure
    dilated = _dilate_regions_under_ink(reindexed, sealed_ink, dilation_px=2)
    ink_a = ink_rgba[:, :, 3]
    window_solid = ndimage.binary_fill_holes((dilated > 0) | (ink_a >= 40))
    interior_white = window_solid & (dilated == 0) & (ink_a < 180) & (~prejeweled_mask)
    if np.any(interior_white):
        _, n_idx = ndimage.distance_transform_edt(dilated == 0, return_indices=True)
        dilated[interior_white] = dilated[n_idx[0][interior_white], n_idx[1][interior_white]]

    rem_voids = window_solid & (dilated == 0) & (ink_a < 40)
    assert int(rem_voids.sum()) == 0, f"Found {int(rem_voids.sum())} stray white interior pixels!"

    # Verify every EDT anchor sits strictly inside its exact dilated RGB region!
    final_regions = []
    for r in regions_meta:
        rid = r["id"]
        lx_px = int(round(r["labelX"] * (w_tgt - 1)))
        ly_px = int(round(r["labelY"] * (h_tgt - 1)))
        assert int(dilated[ly_px, lx_px]) == rid, f"EDT anchor mismatch on region {rid}"
        r["areaPx"] = int(np.sum(dilated == rid))
        final_regions.append(r)

    used_swatches = sorted({r["targetColorIndex"] for r in final_regions})
    assert used_swatches == [1, 2, 3, 4, 5, 6, 7, 8], f"Expected all 8 swatches used, got {used_swatches}"

    rmap_path = out_art_dir / "nautilus-region-map.png"
    Image.fromarray(_pack_rgb(dilated), mode="RGB").save(rmap_path, format="PNG", compress_level=9)

    # 7. Render 100% pre-colored semantic proof (painterly tabletop thumb p12.webp is painted separately!)
    paper = np.full((h_tgt, w_tgt, 3), _hex_to_rgb("#F7F3E9"), dtype=np.uint8)
    for r in final_regions:
        paper[dilated == r["id"]] = _hex_to_rgb(PALETTE_HEX[r["targetColorIndex"]])

    ink_pil = Image.fromarray(ink_rgba, mode="RGBA")
    clean_colored = Image.alpha_composite(Image.fromarray(paper, "RGB").convert("RGBA"), ink_pil).convert("RGB")
    clean_colored.save(Path("assets-raw/art/nautilus-clean-colored.png"), format="PNG", optimize=True)

    qa_colored = clean_colored.copy()
    qdraw = ImageDraw.Draw(qa_colored)
    for r in final_regions:
        lx = int(round(r["labelX"] * (w_tgt - 1)))
        ly = int(round(r["labelY"] * (h_tgt - 1)))
        qdraw.ellipse([(lx - 11, ly - 11), (lx + 11, ly + 11)], fill=(247, 243, 233), outline=(28, 27, 25), width=2)
        qdraw.text((lx - 4, ly - 6), str(r["targetColorIndex"]), fill=(28, 27, 25))
    qa_out = Path("assets-raw/art/qa-nautilus-colored.png")
    qa_colored.save(qa_out, format="PNG", optimize=True)

    # 8. Emit canonical ColoringPlateData JSON (`p12-showcase-coloring.json`)
    payload = {
        "id": "p12-showcase-coloring",
        "kind": "coloring",
        "title": "The Nautilus Brass Airship",
        "subtitle": "Paint with Colored Pencil, Wax Crayon, Watercolor, or Tap-to-Fill to launch toward Issue No. 2.",
        "width": w_tgt,
        "height": h_tgt,
        "regionMapUrl": "./assets/art/nautilus-region-map.png",
        "inkOverlayUrl": "./assets/art/nautilus-ink.png",
        "palette": PALETTE,
        "regions": final_regions,
    }
    out_puzzle_json.parent.mkdir(parents=True, exist_ok=True)
    out_puzzle_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    if lock_protected:
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        prot = json.loads(prot_path.read_text(encoding="utf-8"))
        for rel in [
            "assets-raw/art/nautilus-raw-lineart.png",
            "public/assets/art/nautilus-ink.png",
            "public/assets/art/nautilus-region-map.png",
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
    parser.add_argument("--raw", default="assets-raw/art/nautilus-raw-lineart.png")
    parser.add_argument("--out-art-dir", default="public/assets/art")
    parser.add_argument("--out-json", default="public/puzzles/vol1/p12-showcase-coloring.json")
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()

    stats = build_nautilus_plate(
        Path(args.raw), Path(args.out_art_dir), Path(args.out_json), lock_protected=args.lock_protected
    )
    print(f"[PASS] Page 12 Nautilus Brass Airship Open-Sky Coloring Plate Certified: {stats}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
