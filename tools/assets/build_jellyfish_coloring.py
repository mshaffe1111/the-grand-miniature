#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Issue No. 2: The Ship-in-a-Bottle Archipelago)
Vol 2 Finale: The Clockwork Glass Jellyfish — Ultra-HD (1536x2048) Ernst Haeckel Deep-Sea Adult Coloring Pipeline

Completely distinct from Vol 1 Page 3 (stained-glass arch) and Vol 1 Page 12 (Laputa open-sky airship):
1. Vintage Ernst Haeckel *Kunstformen der Natur* x Jules Verne deep-sea naturalist copperplate plate
   bounded solely by a crisp single-line lithograph margin (>= 5% white breathing margin, border_max_alpha == 0).
2. 48-65 bold, watertight, fat-finger tappable adult coloring zones (`minCssDia@360 >= 10.0px`),
   harmoniously art-directed across all 8 Studio Jewel Gouache swatches (#F0B841, #C23B2B, #1B6B6E,
   #1D4E89, #266541, #E8833A, #653C78, #8F5E1E).
3. Tiny rising glass bubbles & delicate seahorse silhouette cleanly pre-jeweled into `jellyfish-ink.png`
   so ZERO microscopic mobile tap slivers exist.
4. 2px dilation under ink + Red-Team P2 0.0000% acute-corner interior void closure!
5. Lossless 24-bit big-endian RGB `jellyfish-region-map.png` + EDT argmax anchors verified inside exact RGB pixel.
6. Emits `assets-raw/art/jellyfish-clean-colored.png`, `assets-raw/art/qa-jellyfish-colored.png`, and
   canonical `public/puzzles/vol2/v2-p11-coloring-jellyfish.json`!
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
# Art-Directed Semantic Mapping (from qa-jellyfish-haeckel-raw-labels.png @ 1536x2048)
# ---------------------------------------------------------------------------
# Tiny rising glass bubbles & delicate seahorse silhouette pre-jeweled cleanly into jellyfish-ink.png!
PRE_PEARL_BUBBLES_IDS = {6, 34, 95, 111, 118, 152, 222, 229, 242}
PRE_GOLD_SEAHORSE_IDS = {235}

# Planned bold fat-finger deep-sea naturalist clusters: (name, raw_ids, swatch_idx, bridge_px)
SEMANTIC_CLUSTERS: list[tuple[str, set[int], int, int]] = [
    # Floating Vintage Brass Sea-Lanterns
    ("float-lantern-left", {15, 23, 28, 29, 31, 38, 39, 41, 47, 54, 61, 76}, 1, 17),
    ("float-lantern-right", {136, 145, 149, 151, 154, 161, 163, 168, 173, 179, 184}, 1, 17),

    # Two Sculpted Spiral Nautilus Shells
    ("nautilus-top", {8, 9, 10, 12, 14, 19, 21, 24, 25, 26, 27, 30, 32}, 6, 17),
    ("nautilus-left", {180, 182, 183, 187, 190, 198, 199, 204, 205, 206, 208, 209, 213, 215, 216, 218, 219}, 6, 17),

    # Victorian Riveted Brass Bathysphere Diving Bell (Brass shell + glowing Gold viewport 66!)
    ("bathysphere-shell", {
        33, 37, 43, 44, 45, 46, 48, 49, 53, 58, 60, 62, 67, 68, 69, 71, 72, 73, 74,
        80, 81, 83, 84, 85, 88, 89, 90, 91, 93, 100, 101, 102, 103, 106,
    }, 8, 17),

    # Hero Clockwork Glass Jellyfish — Compass Dial, Gears, Bell Lappets & Ruffled Ribbons
    ("compass-dial", {79, 86, 87, 96, 104, 107, 110, 125}, 1, 17),
    ("dome-gears-left", {108, 109, 112, 115, 116, 120, 126, 128}, 8, 17),
    ("dome-gears-right", {78, 105}, 8, 17),
    ("bell-frill-left", {148, 153, 157, 160, 166, 167, 169, 170, 171, 174, 181, 185}, 1, 17),
    ("bell-frill-right", {114, 117, 119, 122, 123, 124, 127, 132, 133, 135, 144, 146}, 1, 17),

    # Sweeping Ruffled Oral-Arm Ribbon Tentacles (broad plump colorable swaths!)
    ("ribbon-left-1", {134, 139, 143, 147, 150, 186, 227}, 6, 17),
    ("ribbon-left-2", {140, 188, 192, 197, 207, 225, 226, 230, 236, 240, 244, 268, 269, 285}, 2, 17),
    ("ribbon-center-1", {137, 138, 165, 177, 212, 214, 231, 241, 248, 251, 259}, 1, 17),
    ("ribbon-center-2", {129, 130, 172, 195, 233, 273, 279, 281}, 7, 17),
    ("ribbon-right-1", {211, 217, 221, 228, 232, 234, 243, 245, 256, 275, 276}, 6, 17),

    # All 3 Glowing Teardrop Sea-Lanterns at Tentacle Tips (tap lights all 3 bright Sunburst Gold together!)
    ("tip-lanterns-trio", {260, 264, 266, 272, 277, 286, 288, 289, 290, 295, 296, 299, 300, 302, 311}, 1, 17),

    # Naturalist Striped Angelfish
    ("angelfish", {246, 249, 253, 255, 257, 258, 262, 265, 271, 274}, 1, 17),

    # Lower Ernst Haeckel Benthic Coral Reef, Kelp, Giant Clam & Sea Anemones
    ("kelp-left", {282, 291, 306, 309, 316, 319}, 5, 17),
    ("left-coral-and-anemone", {283, 322, 323, 328, 331, 337, 345, 347, 354, 357, 360, 363, 365, 367, 368, 375}, 2, 17),
    ("giant-clam", {324, 336, 339, 361, 382, 387, 388, 389}, 6, 17),
    ("kelp-center", {320, 333, 349, 371, 372, 384}, 5, 17),
    ("anemone-mid-right", {327, 330, 340, 341, 355, 356, 358, 370, 377, 383}, 2, 17),
    ("anemone-far-right", {362, 380, 381, 385, 386}, 7, 17),
    ("coral-right-branch", {297, 307, 313, 321, 352}, 2, 17),
    ("kelp-right", {284, 287, 292, 293, 298, 301, 305, 308, 312, 317, 318, 329, 343}, 5, 17),

    # Merge minor current pockets cleanly (193 stays Peacock Teal sea current; 239 & 250 stay deep Sapphire sea!)
    ("mid-current-left", {176, 193, 202}, 3, 15),
    ("mid-current-center", {196, 237}, 3, 15),
    ("right-sea-channel", {155, 156, 220, 224}, 7, 15),
    ("benthic-sea-main", {223, 239, 250}, 4, 15),
]

# Standalone large Ernst Haeckel shapes
SINGLE_PANE_SWATCH: dict[int, int] = {
    # Pelagic Ocean Strata & Sweeping Curved Current Ribbons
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
    # Glowing Bathysphere Glass Viewport
    66: 1,     # Sunburst Gold illuminated diving-bell viewport
    # Jellyfish Translucent Umbrella Dome Bell Petals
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
    margin = 52  # Clean >= 5% crisp white naturalist-plate margin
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

    # Extract pre-jeweled tiny rising bubbles & delicate seahorse silhouette
    bubble_mask = np.isin(work, list(PRE_PEARL_BUBBLES_IDS))
    seahorse_mask = np.isin(work, list(PRE_GOLD_SEAHORSE_IDS))
    prejeweled_mask = bubble_mask | seahorse_mask
    work[prejeweled_mask] = 0

    # Auto-collect ALL tiny bathysphere rivets/porthole rings & anemone tentacles cleanly into their parent clusters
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

    # 2. Fuse planned semantic clusters across internal ink strokes
    id_swatch: dict[int, int] = dict(SINGLE_PANE_SWATCH)
    next_cid = int(work.max()) + 100
    for cname, raw_ids, swatch_idx, bridge_px in SEMANTIC_CLUSTERS:
        ids_use = set(raw_ids)
        if cname == "bathysphere-shell":
            ids_use |= bathy_extra
        elif cname == "left-coral-and-anemone":
            ids_use |= anem_left_extra
        elif cname == "anemone-mid-right":
            ids_use |= anem_mid_extra
        elif cname == "anemone-far-right":
            ids_use |= anem_right_extra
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
                if float(cd[sm].min()) <= 115.0:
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

    # Cap strictly inside 44..68 adult target
    valid_map, _ = classify(work)
    while len(valid_map) > 68:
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

    assert 40 <= len(regions_meta) <= 75, f"Target 40-75 regions, got {len(regions_meta)}"

    # 5. Build Ultra-HD transparent RGBA ink overlay (`jellyfish-ink.png`, border_max_alpha == 0)
    alpha_f = np.clip((228.0 - gray) / (228.0 - 70.0), 0.0, 1.0)
    alpha_u8 = np.clip(np.round((alpha_f ** 0.85) * 255.0), 0, 255).astype(np.uint8)
    alpha_u8[:12, :] = 0
    alpha_u8[-12:, :] = 0
    alpha_u8[:, :12] = 0
    alpha_u8[:, -12:] = 0

    ink_rgba = np.zeros((h_tgt, w_tgt, 4), dtype=np.uint8)
    # Pearlescent pale aqua-ivory rising bubbles
    bm = ndimage.binary_dilation(bubble_mask, iterations=2) & (alpha_u8 < 40)
    ink_rgba[bm] = [0xDA, 0xEE, 0xF0, 215]
    # Gleaming Sunburst Gold miniature clockwork seahorse
    sm_k = ndimage.binary_dilation(seahorse_mask, iterations=2) & (alpha_u8 < 40)
    ink_rgba[sm_k] = [0xF0, 0xB8, 0x41, 240]

    # Crisp Press Charcoal (#1C1B19) naturalist ink contours on top
    lead = alpha_u8 >= 40
    ink_rgba[lead, 0] = 0x1C
    ink_rgba[lead, 1] = 0x1B
    ink_rgba[lead, 2] = 0x19
    ink_rgba[lead, 3] = alpha_u8[lead]

    ink_rgba[:12, :, 3] = 0
    ink_rgba[-12:, :, 3] = 0
    ink_rgba[:, :12, 3] = 0
    ink_rgba[:, -12:, 3] = 0

    ink_path = out_art_dir / "jellyfish-ink.png"
    Image.fromarray(ink_rgba, mode="RGBA").save(ink_path, format="PNG", optimize=True)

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

    rmap_path = out_art_dir / "jellyfish-region-map.png"
    Image.fromarray(_pack_rgb(dilated), mode="RGB").save(rmap_path, format="PNG", compress_level=9)

    # 7. Render 100% pre-colored semantic proof (painterly tabletop thumb v2-p11.webp is painted separately!)
    paper = np.full((h_tgt, w_tgt, 3), _hex_to_rgb("#F7F3E9"), dtype=np.uint8)
    for r in final_regions:
        paper[dilated == r["id"]] = _hex_to_rgb(PALETTE_HEX[r["targetColorIndex"]])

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
    qa_out = Path("assets-raw/art/qa-jellyfish-colored.png")
    qa_colored.save(qa_out, format="PNG", optimize=True)

    # 8. Emit canonical ColoringPlateData JSON (`v2-p11-coloring-jellyfish.json`)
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
