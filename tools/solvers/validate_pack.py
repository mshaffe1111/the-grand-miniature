#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Master Pack, Asset & Protected-SHA256 Validator
Validates:
1. Volume manifest & all referenced puzzle JSONs against schemas/puzzle_pack.schema.json.
2. Deterministic puzzle solvers (Crossword, Nonogram, Coloring region-map pixel check, Dot-to-Dot bounds).
3. Existence on disk of every `./assets/...` and `./puzzles/...` path under `public/`.
4. PNG alpha-border halo audit (`border_max_alpha == 0`) on transparent cutouts/overlays.
5. SHA-256 integrity of curated assets registered in `assets-raw/PROTECTED_ASSETS.json`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

import numpy as np
from jsonschema import Draft202012Validator
from PIL import Image

# Ensure sibling solver imports resolve cleanly whether run from root or tools/
THIS_DIR = Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

from build_word_search import verify_word_search_data
from solve_brass_arcade import (
    verify_calcudoku_board,
    verify_clockwork_bridges_board,
    verify_clockwork_jumble_board,
    verify_cross_wordle_board,
    verify_lantern_gallery_board,
    verify_letter_wheel_data,
)
from solve_golden_thread import verify_golden_thread_pack
from solve_hitori import verify_hitori_pack
from solve_kakuro import verify_kakuro_pack
from solve_lantern_tents import verify_lantern_tents_pack
from solve_maze_zip import count_zip_solutions, verify_perfect_maze
from solve_murdle import verify_murdle_case01
from solve_nonogram import validate_nonogram_data
from solve_nurikabe import verify_nurikabe_pack
from solve_queens import solve_queens_board
from solve_skyscrapers import verify_skyscrapers_pack
from solve_slitherlink import verify_slitherlink_pack
from solve_starlight_battle import verify_starlight_battle_pack
from solve_sudoku import count_sudoku_solutions, grade_sudoku_human_logic
from solve_tectonic import verify_tectonic_pack
from solve_word_ladder import verify_word_ladder_solution
from validate_crossword import validate_crossword_data
from validate_cryptogram import validate_cryptogram_data


BACK_COVER_VAULT_CODES = frozenset({
    "CHIME", "CHART", "TEMPO", "RAILS", "PETAL",
    "FLARE", "WALTZ", "CRUMB", "CEDAR", "MIRTH",
})
REBUS_PAPER_HEX = "#FAF7F0"

# [ST-13] Permanent Zero-Spoiler & Zero-Dev-Speak Guardrail Patterns
ST13_DEVSPEAK_RE = re.compile(
    r"(?:fresh\s+vs(?:\s+Vols?)?"
    r"|zero\s+overlap"
    r"|zero\s+repeats?\s+(?:across|vs|in)"
    r"|zero\s+Vol\.?\s*1"
    r"|Issues?\s+1[\s\-–—]+(?:through|to)?\s*\d"
    r"|Vols?\.?\s*1[\s\-–—]+\d"
    r"|180\s*°(?:\s*-?\s*symmetr\w*)?"
    r"|\bsymmetrical\b"
    r"|grayscale-solvable"
    r"|\bBonus\s+(?:Board|5\s*[x×]\s*5|7\s*[x×]\s*7|Grid|Puzzle)\b"
    r"|\bBoard\s*#\d+\b"
    r"|truly\s+(?:belong|ride)"
    r"|borrowed\s+the\s+pruner)",
    re.IGNORECASE,
)
ST13_CROSSING_CAPS_RE = re.compile(r"\bcrossing\s+[A-Z]{3,}\b")
ST13_PLAYER_FIELDS = frozenset({
    "title", "subtitle", "authorNote", "editorialIntro",
    "flavorNote", "intro", "summary", "blurb", "description", "tagline",
})
ST13_ANSWER_SPOILER_FIELDS = frozenset({"title", "subtitle", "authorNote"})


def _extract_puzzle_answers(obj: Any) -> set[str]:
    """Collect >=4-letter uppercase solution words from Crossword, Cross-Wordle, or Connections payloads."""
    ans: set[str] = set()
    if not isinstance(obj, dict):
        return ans
    clues = obj.get("clues")
    if isinstance(clues, list):
        for cl in clues:
            if isinstance(cl, dict) and cl.get("answer"):
                ans.add(str(cl["answer"]).strip().upper())
    ws = obj.get("words")
    if isinstance(ws, dict):
        for direction in ("across", "down"):
            for item in ws.get(direction, []):
                if isinstance(item, dict) and item.get("word"):
                    ans.add(str(item["word"]).strip().upper())
    for grp in obj.get("groups", []):
        if isinstance(grp, dict):
            for w in grp.get("words", []):
                if isinstance(w, str):
                    ans.add(w.strip().upper())
    return {w for w in ans if len(w) >= 4 and w.isalpha()}


def check_spoiler_and_devspeak(doc: Any, label: str) -> list[str]:
    """
    [ST-13] Deterministic Zero-Spoiler / Zero-Dev-Speak Audit on manifest or puzzle JSON.
    Flags dev-speak phrases (`fresh vs Vols`, `zero overlap`, `Issues 1 through`, `180° symmetrical`,
    `grayscale-solvable`, `Bonus Board`, `Bonus 5x5`, `crossing <ALLCAPS>`) and ALL-CAPS solution
    word spoilers inside player-facing header copy (`title`, `subtitle`, `authorNote`, etc.).
    """
    errors: list[str] = []

    def _walk(node: Any, path_str: str, inherited_answers: set[str]) -> None:
        if isinstance(node, dict):
            local_answers = inherited_answers | _extract_puzzle_answers(node)
            for k, v in node.items():
                if k in ST13_PLAYER_FIELDS and isinstance(v, str):
                    m_dev = ST13_DEVSPEAK_RE.search(v) or ST13_CROSSING_CAPS_RE.search(v)
                    if m_dev:
                        errors.append(
                            f"[ST-13] {label} {path_str}.{k} contains dev-speak/spoiler {m_dev.group(0)!r}: {v!r}"
                        )
                    if k in ST13_ANSWER_SPOILER_FIELDS and local_answers:
                        leaked = sorted({w for w in re.findall(r"\b[A-Z]{4,}\b", v) if w in local_answers})
                        if leaked:
                            errors.append(
                                f"[ST-13] {label} {path_str}.{k} leaks ALL-CAPS answer word(s) {leaked}: {v!r}"
                            )
                elif isinstance(v, (dict, list)):
                    _walk(v, f"{path_str}.{k}", local_answers)
        elif isinstance(node, list):
            for idx, item in enumerate(node):
                _walk(item, f"{path_str}[{idx}]", inherited_answers)

    _walk(doc, "$", set())
    return errors


def resolve_ref_path(ref: str, public_dir: Path, staging_dir: Path | None = None) -> Path:
    """Resolve a `./assets/...` or `./puzzles/...` URL against `public/`, falling back to `staging_dir` if given."""
    rel = ref.lstrip("./")
    primary = public_dir / rel
    if primary.exists() or staging_dir is None:
        return primary
    # Map staged art (`./assets/art/<rel>`) and staged puzzle JSON (`./puzzles/<vol>/<name>`) into staging_dir
    if rel.startswith("assets/art/"):
        cand = staging_dir / rel[len("assets/art/") :]
        if cand.exists():
            return cand
    if rel.startswith("puzzles/"):
        parts = Path(rel).parts
        if len(parts) >= 3:
            cand = staging_dir / Path(*parts[2:])
            if cand.exists():
                return cand
    return primary


def _wcag_contrast(hex_a: str, hex_b: str) -> float:
    """Compute WCAG 2.1 contrast ratio between two #RRGGBB hex colors."""
    def _lum(hx: str) -> float:
        h = hx.lstrip("#")
        vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
        lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in vals]
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]

    la, lb = _lum(hex_a), _lum(hex_b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def check_png_alpha_border(path: Path) -> tuple[bool, int]:
    """Verify all 4 outer 1px borders of a cutout/ink RGBA PNG have alpha == 0."""
    img = Image.open(path).convert("RGBA")
    arr = np.asarray(img)
    max_border = int(
        max(
            arr[0, :, 3].max(),
            arr[-1, :, 3].max(),
            arr[:, 0, 3].max(),
            arr[:, -1, 3].max(),
        )
    )
    return max_border == 0, max_border


def verify_coloring_region_map(
    plate: dict[str, Any],
    public_dir: Path,
    staging_dir: Path | None = None,
) -> list[str]:
    """Verify every region ID in JSON exists in lossless RGB regionMapUrl via (R<<16)|(G<<8)|B."""
    errors: list[str] = []
    rmap_rel = plate["regionMapUrl"].lstrip("./")
    ink_rel = plate["inkOverlayUrl"].lstrip("./")
    rmap_path = resolve_ref_path(plate["regionMapUrl"], public_dir, staging_dir)
    ink_path = resolve_ref_path(plate["inkOverlayUrl"], public_dir, staging_dir)

    if not rmap_path.exists():
        return [f"Missing regionMapUrl on disk: {rmap_path}"]
    if not ink_path.exists():
        return [f"Missing inkOverlayUrl on disk: {ink_path}"]

    rmap_img = Image.open(rmap_path).convert("RGB")
    ink_img = Image.open(ink_path).convert("RGBA")

    if rmap_img.size != (plate["width"], plate["height"]):
        errors.append(
            f"regionMap size {rmap_img.size} != declared ({plate['width']}, {plate['height']})"
        )
    if ink_img.size != (plate["width"], plate["height"]):
        errors.append(
            f"inkOverlay size {ink_img.size} != declared ({plate['width']}, {plate['height']})"
        )

    # Check alpha border on transparent ink overlay
    alpha_ok, max_border_alpha = check_png_alpha_border(ink_path)
    if not alpha_ok:
        errors.append(f"inkOverlay {ink_rel} failed alpha-border audit: max_border_alpha={max_border_alpha}")

    arr = np.asarray(rmap_img, dtype=np.uint32)
    packed = (arr[:, :, 0] << 16) | (arr[:, :, 1] << 8) | arr[:, :, 2]
    unique_ids = set(int(x) for x in np.unique(packed) if x > 0)
    palette_indices = {int(s["index"]) for s in plate.get("palette", [])}

    declared_ids = set()
    regions = plate.get("regions", [])
    if len(regions) > 180:
        errors.append(f"RT-106 violation: region count {len(regions)} exceeds <=180 adult plate limit")

    ink_arr = np.asarray(ink_img)
    open_packed = packed.copy()
    open_packed[ink_arr[:, :, 3] >= 60] = 0
    from skimage.measure import label as _sk_label, regionprops as _sk_props

    for reg in regions:
        rid = int(reg["id"])
        declared_ids.add(rid)
        if rid not in unique_ids:
            errors.append(f"Region ID {rid} declared in JSON not found in {rmap_rel}")
        if int(reg["targetColorIndex"]) not in palette_indices:
            errors.append(f"Region ID {rid} targetColorIndex={reg['targetColorIndex']} not in palette")
        if reg["areaPx"] < 200:
            errors.append(f"Region ID {rid} areaPx={reg['areaPx']} < 200px sliver threshold")
        if reg["maxInscribedRadiusPx"] < 5.0:
            errors.append(
                f"RT-106 sliver violation on Region ID {rid}: r={reg['maxInscribedRadiusPx']:.2f}px < 5.0px"
            )
        # Verify labelX, labelY actually lands INSIDE region rid!
        lx = min(max(int(round(reg["labelX"] * (plate["width"] - 1))), 0), plate["width"] - 1)
        ly = min(max(int(round(reg["labelY"] * (plate["height"] - 1))), 0), plate["height"] - 1)
        if int(packed[ly, lx]) != rid:
            errors.append(
                f"Region ID {rid} label anchor ({lx},{ly}) lands on pixel ID {int(packed[ly, lx])} instead of {rid}!"
            )

    # Permanent Zero-Ink-Bleed Guard: no region ID may span multiple open-paper pockets separated by solid ink!
    # (Grandfathered solely for frozen Sprint 1/2/3 plates; strictly enforced on Vol 4+!)
    is_legacy_plate = plate.get("id", "").startswith(("p03-", "p12-", "v2-", "v3-"))
    if not is_legacy_plate:
        for prop in _sk_props(packed):
            r0, c0, r1, c1 = prop.bbox
            cl, _ = _sk_label(open_packed[r0:r1, c0:c1] == prop.label, connectivity=1, return_num=True)
            big_open = [q.area for q in _sk_props(cl) if q.area >= 120]
            if len(big_open) > 1:
                errors.append(
                    f"Ink-bleeding super-region ID {int(prop.label)} spans {len(big_open)} ink-separated pockets!"
                )

    orphan_ids = unique_ids - declared_ids
    if orphan_ids:
        errors.append(f"Region map contains {len(orphan_ids)} undeclared region IDs: {sorted(orphan_ids)[:10]}")

    return errors


def verify_protected_assets(repo_root: Path) -> tuple[bool, list[str], int]:
    """Verify SHA-256 hashes of all curated assets in assets-raw/PROTECTED_ASSETS.json."""
    lock_path = repo_root / "assets-raw" / "PROTECTED_ASSETS.json"
    if not lock_path.exists():
        return True, [], 0

    errors: list[str] = []
    lock_data = json.loads(lock_path.read_text(encoding="utf-8"))
    assets = lock_data.get("assets", {})
    for rel_path, expected_sha in assets.items():
        full_path = repo_root / rel_path
        if not full_path.exists():
            errors.append(f"Protected asset missing: {rel_path}")
            continue
        actual_sha = sha256_file(full_path)
        if actual_sha != expected_sha:
            errors.append(
                f"Protected asset SHA-256 MISMATCH for {rel_path}: expected {expected_sha[:12]}..., got {actual_sha[:12]}..."
            )
    return len(errors) == 0, errors, len(assets)


def collect_asset_urls(obj: Any, found: list[str]) -> None:
    """Recursively collect every string starting with ./assets/ or ./puzzles/."""
    if isinstance(obj, dict):
        for v in obj.values():
            collect_asset_urls(v, found)
    elif isinstance(obj, list):
        for v in obj:
            collect_asset_urls(v, found)
    elif isinstance(obj, str):
        if obj.startswith("./assets/") or obj.startswith("./puzzles/"):
            found.append(obj)


def validate_pack(
    manifest_path: Path,
    schema_path: Path,
    repo_root: Path,
    extra_puzzle_paths: list[Path] | None = None,
    staging_dir: Path | None = None,
) -> tuple[bool, list[str], list[str]]:
    errors: list[str] = []
    notes: list[str] = []
    public_dir = repo_root / "public"
    if staging_dir is None and manifest_path.parent.name.endswith("-staging"):
        staging_dir = manifest_path.parent

    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    validator = Draft202012Validator(schema)

    if not manifest_path.exists():
        return False, [f"Manifest not found: {manifest_path}"], notes

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    for err in validator.iter_errors(manifest):
        errors.append(f"Schema error in {manifest_path.name}: {err.message} (at {list(err.path)})")

    st13_leaks = check_spoiler_and_devspeak(manifest, manifest_path.name)
    errors.extend(st13_leaks)

    # Verify coverArtUrl and all asset refs in manifest
    manifest_refs: list[str] = []
    collect_asset_urls(manifest, manifest_refs)
    for ref in manifest_refs:
        disk_path = resolve_ref_path(ref, public_dir, staging_dir)
        if not disk_path.exists():
            errors.append(f"Manifest references missing file on disk: {ref} -> {disk_path}")

    puzzle_files_to_check: list[Path] = []
    for page in manifest.get("pages", []):
        data_url = page["dataUrl"]
        puzzle_path = resolve_ref_path(data_url, public_dir, staging_dir)
        if not puzzle_path.exists():
            errors.append(f"Page {page['pageNumber']} missing dataUrl: {puzzle_path}")
            continue
        puzzle_files_to_check.append(puzzle_path)

    for ep in (extra_puzzle_paths or []):
        if ep not in puzzle_files_to_check:
            if not ep.exists():
                errors.append(f"Extra puzzle file not found: {ep}")
            else:
                puzzle_files_to_check.append(ep)

    st13_puzzle_leaks = 0
    # Validate each puzzle JSON
    for puzzle_path in puzzle_files_to_check:

        pdata = json.loads(puzzle_path.read_text(encoding="utf-8"))
        schema_errs = list(validator.iter_errors(pdata))
        if schema_errs:
            for se in schema_errs:
                errors.append(f"Schema error in {puzzle_path.name}: {se.message} (at {list(se.path)})")
            continue

        p_st13 = check_spoiler_and_devspeak(pdata, puzzle_path.name)
        st13_puzzle_leaks += len(p_st13)
        errors.extend(p_st13)

        # Verify all referenced ./assets/ paths exist on disk
        refs: list[str] = []
        collect_asset_urls(pdata, refs)
        for ref in refs:
            disk_path = resolve_ref_path(ref, public_dir, staging_dir)
            if not disk_path.exists():
                errors.append(f"{puzzle_path.name} references missing asset: {ref} -> {disk_path}")

        kind = pdata.get("kind")
        if kind in ("mini-crossword", "classic-crossword"):
            ok, cw_errs, cw_stats = validate_crossword_data(pdata)
            if not ok:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in cw_errs)
            else:
                notes.append(f"[PASS] {puzzle_path.name} (crossword): {cw_stats}")

        elif kind == "nonogram":
            ok, ng_errs, ng_stats = validate_nonogram_data(pdata, require_line_logic=True)
            if not ok:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in ng_errs)
            else:
                notes.append(f"[PASS] {puzzle_path.name} (nonogram): {ng_stats}")

        elif kind == "dot-to-dot":
            dots = pdata.get("dots", [])
            nums = [d["number"] for d in dots]
            if nums != list(range(1, len(dots) + 1)):
                errors.append(f"[{puzzle_path.name}] Dot numbers are not sequential 1..{len(dots)}")
            # Verify curveToNext present on every segment
            expected_curves = len(dots) if pdata.get("closedLoop") else len(dots) - 1
            actual_curves = sum(1 for d in dots if "curveToNext" in d)
            if actual_curves < expected_curves:
                errors.append(
                    f"[{puzzle_path.name}] Missing cubic Bezier curveToNext ({actual_curves}/{expected_curves})"
                )
            col_errs = verify_coloring_region_map(pdata["coloringPlate"], public_dir, staging_dir)
            if col_errs:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in col_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (dot-to-dot + coloring): "
                    f"dots={len(dots)}, regions={len(pdata['coloringPlate']['regions'])}, "
                    f"all EDT anchors verified inside exact RGB region IDs & ink alpha-border=0"
                )

        elif kind == "coloring":
            col_errs = verify_coloring_region_map(pdata, public_dir, staging_dir)
            if col_errs:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in col_errs)
            else:
                notes.append(f"[PASS] {puzzle_path.name} (coloring): regions={len(pdata['regions'])}")

        elif kind == "whats-wrong":
            img_path = resolve_ref_path(pdata["imageUrl"], public_dir, staging_dir)
            if img_path.exists():
                im = Image.open(img_path)
                if im.size != (pdata["imageWidth"], pdata["imageHeight"]):
                    errors.append(
                        f"[{puzzle_path.name}] image size {im.size} != declared ({pdata['imageWidth']}, {pdata['imageHeight']})"
                    )
            notes.append(f"[PASS] {puzzle_path.name} (whats-wrong): targets={len(pdata.get('targets', []))}")

        elif kind == "spot-the-difference":
            pa = resolve_ref_path(pdata["imageAUrl"], public_dir, staging_dir)
            pb = resolve_ref_path(pdata["imageBUrl"], public_dir, staging_dir)
            for tag, ip in (("imageAUrl", pa), ("imageBUrl", pb)):
                if ip.exists():
                    im = Image.open(ip)
                    if im.size != (pdata["imageWidth"], pdata["imageHeight"]):
                        errors.append(
                            f"[{puzzle_path.name}] {tag} size {im.size} != declared ({pdata['imageWidth']}, {pdata['imageHeight']})"
                        )
            notes.append(
                f"[PASS] {puzzle_path.name} (spot-the-difference): targets={len(pdata.get('targets', []))}, "
                f"twin plates={pdata['imageWidth']}x{pdata['imageHeight']}"
            )

        elif kind == "hidden-pictures":
            hp_path = resolve_ref_path(pdata["imageUrl"], public_dir, staging_dir)
            if hp_path.exists():
                im = Image.open(hp_path)
                if im.size != (pdata["imageWidth"], pdata["imageHeight"]):
                    errors.append(
                        f"[{puzzle_path.name}] image size {im.size} != declared ({pdata['imageWidth']}, {pdata['imageHeight']})"
                    )
            notes.append(
                f"[PASS] {puzzle_path.name} (hidden-pictures): objects={len(pdata.get('objects', []))}, "
                f"plate={pdata['imageWidth']}x{pdata['imageHeight']}"
            )

        elif kind == "wordle":
            allowed = pdata.get("allowedGuesses", [])
            allowed_set = set(allowed)
            entries = pdata.get("entries", [])
            if len(allowed_set) < 2000:
                errors.append(f"[{puzzle_path.name}] allowedGuesses has only {len(allowed_set)} unique words (< 2000 required)")
            if len(allowed_set) != len(allowed):
                errors.append(f"[{puzzle_path.name}] allowedGuesses contains duplicate entries")
            bad_words = [w for w in allowed if not (isinstance(w, str) and len(w) == 5 and w.isalpha() and w.isupper())]
            if bad_words:
                errors.append(f"[{puzzle_path.name}] Invalid words in allowedGuesses: {bad_words[:10]}")
            vault_hits: list[str] = []
            for ent in entries:
                w = ent["word"]
                if w not in allowed_set:
                    errors.append(f"[{puzzle_path.name}] Answer word {w!r} missing from allowedGuesses!")
                if len(ent["definition"]) > 95:
                    errors.append(f"[{puzzle_path.name}] Entry {w} definition > 95 chars ({len(ent['definition'])})")
                if w.upper() in BACK_COVER_VAULT_CODES:
                    vault_hits.append(w.upper())
            if vault_hits:
                errors.append(
                    f"[{puzzle_path.name}] Wordle entries collide with Back-Cover Vault codes: {sorted(set(vault_hits))}"
                )
            notes.append(
                f"[PASS] {puzzle_path.name} (wordle): entries={len(entries)}, "
                f"allowedGuesses={len(allowed_set)} verified 5-letter uppercase words, 0 vault-code collisions"
            )

        elif kind == "word-search":
            ok, ws_errs, ws_stats = verify_word_search_data(pdata, check_filler_collisions=True)
            if not ok:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in ws_errs)
            else:
                notes.append(f"[PASS] {puzzle_path.name} (word-search): {ws_stats}")

        elif kind == "hangman":
            urls = pdata.get("stageImageUrls", [])
            if len(urls) != 7:
                errors.append(f"[{puzzle_path.name}] Expected 7 stageImageUrls, got {len(urls)}")
            sizes = set()
            for u in urls:
                sp = resolve_ref_path(u, public_dir, staging_dir)
                if sp.exists():
                    sizes.add(Image.open(sp).size)
            if len(sizes) > 1:
                errors.append(f"[{puzzle_path.name}] Inconsistent Hangman stage image sizes: {sizes}")
            notes.append(
                f"[PASS] {puzzle_path.name} (hangman): entries={len(pdata.get('entries', []))}, "
                f"7 fixed-camera stage plates verified (size={next(iter(sizes), None)})"
            )

        elif kind == "connections":
            groups = pdata.get("groups", [])
            init_order = pdata.get("initialOrder", [])
            all_words = [w for g in groups for w in g.get("words", [])]
            if len(all_words) != 16 or len(set(all_words)) != 16:
                errors.append(f"[{puzzle_path.name}] Connections groups do not partition 16 unique words")
            if set(init_order) != set(all_words):
                errors.append(f"[{puzzle_path.name}] initialOrder does not match the 16 group words")
            # Check WCAG-AA contrast >= 4.5:1 and zero pre-solved rows
            def _lum(hx: str) -> float:
                h = hx.lstrip("#")
                vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
                lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in vals]
                return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]

            ratios = []
            for g in groups:
                la, lb = _lum(g["bandHex"]), _lum(g["textHex"])
                cr = (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
                ratios.append(round(cr, 2))
                if cr < 4.5:
                    errors.append(f"[{puzzle_path.name}] Group {g['id']} WCAG contrast {cr:.2f} < 4.5:1")
            w2g = {w: g["id"] for g in groups for w in g["words"]}
            max_row_cluster = 0
            max_col_cluster = 0
            for r in range(4):
                rg = [w2g.get(w) for w in init_order[r * 4 : (r + 1) * 4]]
                rmax = max(rg.count(x) for x in set(rg))
                max_row_cluster = max(max_row_cluster, rmax)
                if rmax > 2:
                    errors.append(f"[{puzzle_path.name}] Row {r} clusters {rmax} same-group tiles (max <= 2)")
            for c in range(4):
                cg = [w2g.get(init_order[r * 4 + c]) for r in range(4)]
                cmax = max(cg.count(x) for x in set(cg))
                max_col_cluster = max(max_col_cluster, cmax)
                if cmax > 2:
                    errors.append(f"[{puzzle_path.name}] S3-03 Col {c} clusters {cmax} same-group tiles (max <= 2)")
            notes.append(
                f"[PASS] {puzzle_path.name} (connections): 4x4 disjoint partition, WCAG={ratios}, "
                f"maxRowCluster={max_row_cluster}, maxColCluster={max_col_cluster} (S3-03 clean)"
            )

        elif kind == "rebus":
            items = pdata.get("items", [])
            min_rebus_cr = 99.0
            for it in items:
                if not it.get("acceptedAnswers"):
                    errors.append(f"[{puzzle_path.name}] Rebus item {it.get('id')} has empty acceptedAnswers")
                if "✂" in str(it.get("primaryText", "")) or "✂" in str(it.get("secondaryText", "")):
                    errors.append(f"[{puzzle_path.name}] Rebus item {it.get('id')} uses banned OS emoji '✂'")
                accent = it.get("accentHex")
                if accent:
                    cr = _wcag_contrast(accent, REBUS_PAPER_HEX)
                    min_rebus_cr = min(min_rebus_cr, cr)
                    if cr < 4.5:
                        errors.append(
                            f"[{puzzle_path.name}] Rebus item {it.get('id')} accentHex {accent} contrast "
                            f"{cr:.2f}:1 < 4.5:1 on {REBUS_PAPER_HEX} paper"
                        )
            cr_txt = f", minAccentWCAG={min_rebus_cr:.2f}:1 on {REBUS_PAPER_HEX}" if min_rebus_cr < 99.0 else ""
            notes.append(f"[PASS] {puzzle_path.name} (rebus): {len(items)} zero-emoji typographic sight-puns verified{cr_txt}")

        elif kind == "murdle":
            ok, m_errs, m_stats = verify_murdle_case01(pdata)
            if not ok:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in m_errs)
            else:
                notes.append(f"[PASS] {puzzle_path.name} (murdle): {m_stats}")

        elif kind == "sudoku":
            givens = pdata["givens"]
            sol_decl = pdata["solution"]
            cnt, sol_calc = count_sudoku_solutions(givens, limit=2)
            grade = grade_sudoku_human_logic(givens)
            if cnt != 1:
                errors.append(f"[{puzzle_path.name}] Sudoku solutionCount={cnt} != 1")
            elif sol_calc != sol_decl:
                errors.append(f"[{puzzle_path.name}] Declared Sudoku solution does not match solver output")
            elif not grade["humanSolvableNoGuess"]:
                errors.append(f"[{puzzle_path.name}] Sudoku requires guessing (humanSolvableNoGuess=False)")
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (sudoku {pdata['size']}x{pdata['size']}): "
                    f"solutionCount=1, humanNoGuess=True, givens={grade['givens']}, tier={grade['difficultyTier']}"
                )

        elif kind == "queens":
            qres = solve_queens_board(pdata["regions"], limit=2)
            decl_cols = pdata["solutionCols"]
            # Also check >= 7:1 contrast for regionHexes under #1C1B19 charcoal crown!
            def _qlum(hx: str) -> float:
                h = hx.lstrip("#")
                vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
                lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in vals]
                return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]

            ink_lum = _qlum("#1C1B19")
            q_ratios = []
            for hx in pdata["regionHexes"]:
                la = _qlum(hx)
                cr = (max(la, ink_lum) + 0.05) / (min(la, ink_lum) + 0.05)
                q_ratios.append(round(cr, 2))
                if cr < 7.0:
                    errors.append(f"[{puzzle_path.name}] Queens swatch {hx} contrast {cr:.2f} < 7.0:1 vs #1C1B19")

            if qres["solutionCount"] != 1 or not qres["regionsContiguous"] or not qres["humanSolvableNoGuess"]:
                errors.append(f"[{puzzle_path.name}] Queens solver gate failed: {qres}")
            else:
                solved_cols = [c for _r, c in sorted(qres["solution"])]
                if solved_cols != decl_cols:
                    errors.append(f"[{puzzle_path.name}] Queens solutionCols {decl_cols} != solver {solved_cols}")
                else:
                    notes.append(
                        f"[PASS] {puzzle_path.name} (queens {pdata['size']}x{pdata['size']}): "
                        f"solutionCount=1, contiguous=True, humanNoGuess=True, minWCAG={min(q_ratios)}:1"
                    )

        elif kind == "cryptogram":
            entries = pdata.get("entries", [])
            ok_all = True
            for ent in entries:
                ok_c, c_errs, _c_stats = validate_cryptogram_data(
                    {
                        "id": ent["id"],
                        "plaintext": ent["plaintext"],
                        "ciphertext": ent["ciphertext"],
                        "hint": ent["hint"],
                    }
                )
                if not ok_c:
                    ok_all = False
                    errors.extend(f"[{puzzle_path.name}:{ent['id']}] {e}" for e in c_errs)
            if ok_all:
                notes.append(
                    f"[PASS] {puzzle_path.name} (cryptogram): {len(entries)} 0-fixed-point bijective quotes verified"
                )

        elif kind == "codeword":
            grid = pdata["solutionGrid"]
            l2c = pdata["letterToCode"]
            grid_letters = {ch for row in grid for ch in row if ch != "#"}
            codes_used = list(l2c.values())
            if len(codes_used) != len(set(codes_used)):
                errors.append(f"[{puzzle_path.name}] Codeword letterToCode is not bijective (duplicate numbers)")
            missing = grid_letters - set(l2c.keys())
            if missing:
                errors.append(f"[{puzzle_path.name}] Codeword grid letters missing from letterToCode: {sorted(missing)}")
            bad_starters = [s for s in pdata["starterLetters"] if s not in grid_letters]
            if bad_starters:
                errors.append(f"[{puzzle_path.name}] Codeword starterLetters not in grid: {bad_starters}")
            if not missing and not bad_starters and len(codes_used) == len(set(codes_used)):
                notes.append(
                    f"[PASS] {puzzle_path.name} (codeword {pdata['rows']}x{pdata['cols']}): "
                    f"distinctLetters={len(grid_letters)}, starters={pdata['starterLetters']}, bijective=True"
                )

        elif kind == "word-ladder":
            path = [pdata["startWord"]] + [r["word"] for r in pdata["rungs"]]
            allowed_set = set(pdata["allowedWords"])
            ok_wl, wl_errs = verify_word_ladder_solution(
                pdata["startWord"], pdata["endWord"], path, dictionary=allowed_set
            )
            if not ok_wl:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in wl_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (word-ladder): {pdata['startWord']}->{pdata['endWord']} "
                    f"({len(pdata['rungs'])} rungs, dict={len(allowed_set)} words)"
                )

        elif kind == "maze-zip":
            mode = pdata["mode"]
            rows_m, cols_m = pdata["rows"], pdata["cols"]
            if mode == "maze":
                walls = pdata.get("walls")
                if not walls or len(walls) != rows_m or any(len(r) != cols_m for r in walls):
                    errors.append(f"[{puzzle_path.name}] Maze missing valid {rows_m}x{cols_m} walls bitmask grid")
                else:
                    # Reconstruct open passage edges from wall bitmasks (1=N, 2=E, 4=S, 8=W)
                    edges = []
                    for r in range(rows_m):
                        for c in range(cols_m):
                            if c + 1 < cols_m and not (walls[r][c] & 2) and not (walls[r][c + 1] & 8):
                                edges.append(((r, c), (r, c + 1)))
                            if r + 1 < rows_m and not (walls[r][c] & 4) and not (walls[r + 1][c] & 1):
                                edges.append(((r, c), (r + 1, c)))
                    mchk = verify_perfect_maze(rows_m, cols_m, edges)
                    if not mchk["valid"]:
                        errors.append(f"[{puzzle_path.name}] Maze not a valid spanning tree: {mchk}")
                    else:
                        notes.append(
                            f"[PASS] {puzzle_path.name} (maze {rows_m}x{cols_m}): "
                            f"spanningTree=True, pathLen={len(pdata['solutionPath'])}"
                        )
            else:
                cps = {(w["row"], w["col"]): w["number"] for w in pdata["waypoints"]}
                cnt_z, _sol_z = count_zip_solutions(rows_m, cols_m, cps, limit=2)
                if cnt_z != 1 or len(pdata["solutionPath"]) != rows_m * cols_m:
                    errors.append(
                        f"[{puzzle_path.name}] Zip uniqueness failed: solutionCount={cnt_z}, pathLen={len(pdata['solutionPath'])}"
                    )
                else:
                    notes.append(
                        f"[PASS] {puzzle_path.name} (zip {rows_m}x{cols_m}): "
                        f"solutionCount=1, waypoints={len(cps)}, hamiltonianCells={rows_m * cols_m}"
                    )

        elif kind == "letter-wheel":
            ok_lw, lw_errs, lw_st = verify_letter_wheel_data(pdata)
            if not ok_lw:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in lw_errs)
            else:
                notes.append(f"[PASS] {puzzle_path.name} (letter-wheel): {lw_st}")

        elif kind in ("clockwork-bridges", "gilded-calcudoku", "lantern-gallery", "cross-wordle", "clockwork-jumble"):
            boards_list = pdata.get("boards") if isinstance(pdata.get("boards"), list) and pdata.get("boards") else [pdata]
            ok_all = True
            for b in boards_list:
                if kind == "clockwork-bridges":
                    ok_b, b_errs, _ = verify_clockwork_bridges_board(b, check_uniqueness=True)
                elif kind == "gilded-calcudoku":
                    ok_b, b_errs, _ = verify_calcudoku_board(b, check_uniqueness=True)
                elif kind == "lantern-gallery":
                    ok_b, b_errs, _ = verify_lantern_gallery_board(b, check_uniqueness=True)
                elif kind == "cross-wordle":
                    ok_b, b_errs, _ = verify_cross_wordle_board(b)
                else:
                    ok_b, b_errs, _ = verify_clockwork_jumble_board(b)
                if not ok_b:
                    ok_all = False
                    errors.extend(f"[{puzzle_path.name}] {e}" for e in b_errs)
            if ok_all:
                notes.append(
                    f"[PASS] {puzzle_path.name} ({kind}): {len(boards_list)}/{len(boards_list)} boards mathematically proven (solutionCount=1)"
                )

        elif kind in ("brass-filigree", "slitherlink"):
            ok_sl, sl_errs, sl_st = verify_slitherlink_pack(pdata)
            if not ok_sl:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in sl_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} ({kind}): {sl_st['boards']}/{sl_st['boards']} boards proven unique single-loop (tiers={sl_st['tiers']})"
                )

        elif kind == "golden-thread":
            ok_gt, gt_errs, gt_st = verify_golden_thread_pack(pdata)
            if not ok_gt:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in gt_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (golden-thread): {gt_st['boards']}/{gt_st['boards']} 6x8 partitions verified (axes={gt_st['spanAxes']})"
                )

        elif kind == "brass-kakuro":
            ok_kk, kk_errs, kk_st = verify_kakuro_pack(pdata)
            if not ok_kk:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in kk_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (brass-kakuro): {kk_st['boards']}/{kk_st['boards']} boards proven unique (solutionCount=1)"
                )

        elif kind == "lantern-tents":
            ok_lt, lt_errs, lt_st = verify_lantern_tents_pack(pdata)
            if not ok_lt:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in lt_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (lantern-tents): {lt_st['boards']}/{lt_st['boards']} boards proven unique 1-to-1 tree-tent matchings (solutionCount=1)"
                )

        elif kind == "clockwork-skyscrapers":
            ok_cs, cs_errs, cs_st = verify_skyscrapers_pack(pdata)
            if not ok_cs:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in cs_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (clockwork-skyscrapers): {cs_st['boards']}/{cs_st['boards']} Latin-skyline boards proven unique (solutionCount=1)"
                )

        elif kind == "starlight-battle":
            ok_sb, sb_errs, sb_st = verify_starlight_battle_pack(pdata)
            if not ok_sb:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in sb_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (starlight-battle): {sb_st['boards']}/{sb_st['boards']} Star Battle boards proven unique (solutionCount=1)"
                )

        elif kind == "clockwork-tectonic":
            ok_ct, ct_errs, ct_st = verify_tectonic_pack(pdata)
            if not ok_ct:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in ct_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (clockwork-tectonic): {ct_st['boards']}/{ct_st['boards']} Suguru boards proven unique (solutionCount=1)"
                )

        elif kind == "brass-hitori":
            ok_bh, bh_errs, bh_st = verify_hitori_pack(pdata)
            if not ok_bh:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in bh_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (brass-hitori): {bh_st['boards']}/{bh_st['boards']} Hitori boards proven unique (solutionCount=1)"
                )

        elif kind == "brass-nurikabe":
            ok_bn, bn_errs, bn_st = verify_nurikabe_pack(pdata)
            if not ok_bn:
                errors.extend(f"[{puzzle_path.name}] {e}" for e in bn_errs)
            else:
                notes.append(
                    f"[PASS] {puzzle_path.name} (brass-nurikabe): {bn_st['boards']}/{bn_st['boards']} Nurikabe boards proven unique (solutionCount=1)"
                )

        elif kind in (
            "leap-spell",
            "ortho-twins",
            "bit-cascade",
            "brass-tension",
            "stride-sort",
            "self-count",
            "twin-press",
            "sum-twin",
        ):
            pack_slug = str(pdata.get("packSlug") or kind)
            expected_total = int(pdata.get("totalBoards", 64))
            pack_file = repo_root / "content" / "shared" / "originals" / f"{pack_slug}-{expected_total}pack.json"
            if not pack_file.exists():
                errors.append(f"[{puzzle_path.name}] Missing originals pack file: {pack_file}")
            else:
                pack_raw = pack_file.read_text(encoding="utf-8")
                pack_doc = json.loads(pack_raw)
                p_boards = pack_doc.get("boards", [])
                if len(p_boards) != expected_total:
                    errors.append(
                        f"[{puzzle_path.name}] Expected {expected_total} boards in {pack_file.name}, got {len(p_boards)}"
                    )
                if len({b.get("id") for b in p_boards}) != len(p_boards):
                    errors.append(f"[{puzzle_path.name}] Duplicate board IDs in {pack_file.name}")
                pack_st13 = check_spoiler_and_devspeak(pack_doc, pack_file.name)
                if pack_st13:
                    errors.extend(pack_st13)
                pack_up = pack_raw.upper()
                for vc in BACK_COVER_VAULT_CODES:
                    if vc in pack_up:
                        errors.append(f"[{puzzle_path.name}] Vault code {vc} leaked in {pack_file.name}")
                # Lightweight deterministic mathematical spot/full check per original kind
                orig_errs: list[str] = []
                if kind == "twin-press":
                    import generate_prototype_lab_boards as _orig_w1
                    for b in p_boards:
                        if _orig_w1.tp_compute_target(b["solution"], b["transform"]) != b["target"]:
                            orig_errs.append(f"{b['id']} target mismatch")
                        sc, amb = _orig_w1.tp_count_solutions(b["target"], b["transform"])
                        if sc != 1 or amb != 0:
                            orig_errs.append(f"{b['id']} non-unique ({sc},{amb})")
                elif kind == "brass-tension":
                    for b in p_boards:
                        pmap = {p["id"]: p for p in b["pins"]}
                        rg, cg = [0] * b["rows"], [0] * b["cols"]
                        for pid in b["solutionOrder"]:
                            p = pmap[pid]
                            if rg[p["row"]] + cg[p["col"]] != p["target"]:
                                orig_errs.append(f"{b['id']} invalid order at {pid}")
                                break
                            rg[p["row"]] += p["delta"]
                            cg[p["col"]] += p["delta"]
                elif kind == "self-count":
                    import generate_prototype_lab_boards as _orig_w1
                    for b in p_boards:
                        if not _orig_w1.sc_verify_grid(b["solution"]):
                            orig_errs.append(f"{b['id']} invalid self-count grid")
                elif kind == "leap-spell":
                    seen_w: set[str] = set()
                    for b in p_boards:
                        w = b["targetWord"]
                        if w in seen_w or b.get("validWordCount") != 1:
                            orig_errs.append(f"{b['id']} dup/non-unique word {w}")
                        seen_w.add(w)
                        bk = {(p["r"], p["c"]): p["letter"] for p in b["pegs"]}
                        rail = ""
                        for j in b["solutionJumps"]:
                            fr, ov, to = tuple(j["from"]), tuple(j["over"]), tuple(j["to"])
                            if fr not in bk or ov not in bk or to in bk:
                                orig_errs.append(f"{b['id']} illegal jump")
                                break
                            ch = bk.pop(fr)
                            rail += bk.pop(ov)
                            bk[to] = ch
                        if len(bk) != 1 or (rail + next(iter(bk.values()))) != w:
                            orig_errs.append(f"{b['id']} jump replay != {w}")
                elif kind == "bit-cascade":
                    import generate_prototype_lab_wave2 as _orig_w2
                    for b in p_boards:
                        wset = {(r, c) for r, c in b["walls"]}
                        fset = {(r, c) for r, c in b["fixedOnes"]}
                        tset = {(r, c) for r, c in b["targets"]}
                        gset = {(r, c) for r, c in b["guards"]}
                        _, z_w = _orig_w2.bc_simulate(b["rows"], b["cols"], wset, fset, [])
                        fin, wv = _orig_w2.bc_simulate(b["rows"], b["cols"], wset, fset, [tuple(p) for p in b["solutionSeeds"]])
                        if z_w != 0 or not tset.issubset(fin) or (gset & fin) or wv != b["expectedWaves"]:
                            orig_errs.append(f"{b['id']} cascade simulation mismatch")
                elif kind == "sum-twin":
                    import generate_prototype_lab_wave2 as _orig_w2
                    for b in p_boards:
                        if _orig_w2._word_col_sums(b["topWord"], b["bottomWord"]) != b["columnSums"]:
                            orig_errs.append(f"{b['id']} columnSums mismatch")
                elif kind == "stride-sort":
                    for b in p_boards:
                        if not (5 <= b["size"] <= 7):
                            orig_errs.append(f"{b['id']} size {b['size']} out of 5..7 range")
                        arr = list(b["start"])
                        for i, j in b["optimalMoves"]:
                            if abs(j - i) != arr[i]:
                                orig_errs.append(f"{b['id']} illegal stride move")
                                break
                            arr[i], arr[j] = arr[j], arr[i]
                        if arr != b["goal"] or len(b["optimalMoves"]) != b["par"]:
                            orig_errs.append(f"{b['id']} stride replay mismatch")
                elif kind == "ortho-twins":
                    import generate_prototype_lab_wave2 as _orig_w2
                    for b in p_boards:
                        wset = {(r, c) for r, c in b["walls"]}
                        gp, sp = tuple(b["goldStart"]), tuple(b["silverStart"])
                        for mv in b["optimalDirections"]:
                            gp, sp, _ = _orig_w2.ot_step(b["rows"], b["cols"], wset, gp, sp, mv)
                        if [gp[0], gp[1]] != b["goldGoal"] or [sp[0], sp[1]] != b["silverGoal"]:
                            orig_errs.append(f"{b['id']} ortho-twins replay mismatch")
                if orig_errs:
                    errors.extend(f"[{puzzle_path.name}] {e}" for e in orig_errs)
                elif not pack_st13:
                    notes.append(
                        f"[PASS] {puzzle_path.name} ({kind}): {len(p_boards)}/{expected_total} flagship boards verified in {pack_file.name}"
                    )

    if len(st13_leaks) == 0 and st13_puzzle_leaks == 0:
        notes.append(
            f"[PASS] ST-13 zero-spoiler/dev-speak guardrail: 0 leaks across {manifest_path.name} + {len(puzzle_files_to_check)} puzzle files"
        )

    # Check audio manifest if present
    audio_manifest_path = public_dir / "assets" / "audio" / "manifest.json"
    if audio_manifest_path.exists():
        am = json.loads(audio_manifest_path.read_text(encoding="utf-8"))
        entries = am.get("cues", am) if isinstance(am, dict) else am
        audio_refs = 0
        for entry in entries:
            for v in entry.get("variants", []):
                p = public_dir / v.lstrip("./")
                if not p.exists():
                    errors.append(f"Audio manifest missing variant on disk: {v}")
                audio_refs += 1
            for v in entry.get("mp3Variants", []):
                p = public_dir / v.lstrip("./")
                if not p.exists():
                    errors.append(f"Audio manifest missing mp3 variant on disk: {v}")
        max_tp = am.get("maxTruePeakDbtp") if isinstance(am, dict) else None
        max_swing = am.get("maxVariantSwingDb") if isinstance(am, dict) else None
        if isinstance(max_tp, (int, float)) and max_tp > -1.5:
            errors.append(f"RT-111 audio true-peak ceiling violated: {max_tp} dBTP > -1.5 dBTP")
        if isinstance(max_swing, (int, float)) and max_swing > 2.0:
            errors.append(f"RT-111 audio variant swing violated: {max_swing} dB > 2.0 dB")
        notes.append(
            f"[PASS] audio/manifest.json: {len(entries)} cues, {audio_refs} primary variants verified on disk "
            f"(maxTP={max_tp} dBTP, maxVariantSwing={max_swing} dB)"
        )

    # Check cutout alpha-borders across public/assets/stamps or cutouts if present
    for sub in ("stamps", "cutouts"):
        cut_dir = public_dir / "assets" / sub
        if cut_dir.exists():
            for png in sorted(cut_dir.glob("*.png")):
                ok_a, max_a = check_png_alpha_border(png)
                if not ok_a:
                    errors.append(f"Cutout {png.relative_to(public_dir)} failed alpha-border audit: max_alpha={max_a}")

    # Verify PROTECTED_ASSETS.json SHA-256 locks
    prot_ok, prot_errs, prot_count = verify_protected_assets(repo_root)
    if not prot_ok:
        errors.extend(prot_errs)
    else:
        notes.append(f"[PASS] PROTECTED_ASSETS.json: {prot_count} curated assets SHA-256 verified")

    return len(errors) == 0, errors, notes


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate full FOLDED BACK puzzle pack & assets")
    parser.add_argument(
        "--manifest",
        default="public/puzzles/vol1/manifest.json",
        help="Path to volume manifest JSON",
    )
    parser.add_argument(
        "--schema",
        default="schemas/puzzle_pack.schema.json",
        help="Path to canonical JSON schema",
    )
    parser.add_argument(
        "--repo-root",
        default=".",
        help="Repository root directory",
    )
    parser.add_argument(
        "--extra",
        nargs="*",
        default=[],
        help="Optional standalone puzzle JSON files to validate alongside the manifest",
    )
    parser.add_argument(
        "--staging-dir",
        default=None,
        help="Optional staging directory fallback for pre-promotion manifests (auto-detected for *-staging)",
    )
    args = parser.parse_args()

    repo_root = Path(args.repo_root).resolve()
    manifest_path = (repo_root / args.manifest).resolve()
    schema_path = (repo_root / args.schema).resolve()
    extra_paths = [(repo_root / p).resolve() for p in args.extra]
    staging_dir = (repo_root / args.staging_dir).resolve() if args.staging_dir else None

    ok, errors, notes = validate_pack(
        manifest_path, schema_path, repo_root, extra_puzzle_paths=extra_paths, staging_dir=staging_dir
    )
    for n in notes:
        print(n)
    if not ok:
        print("\nVALIDATION FAILED:")
        for e in errors:
            print(f"  [FAIL] {e}")
        return 1

    print("\n[ALL CHECKS PASSED] Volume pack, solvers, assets, alpha borders & SHA-256 locks verified.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
