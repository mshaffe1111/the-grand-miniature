#!/usr/bin/env python3
"""
Atomic Volume 1 Flipper — THE GRAND MINIATURE (Issue No. 1: Inside the Brass Pocket Watch)
1. Promotes staged `public/puzzles/vol1/p02-whats-wrong-piano.json` -> `public/puzzles/vol1/p02-whats-wrong.json`.
2. Writes the complete 11-page `public/puzzles/vol1/manifest.json` using Ultra-HD WebP cover & all 11
   bespoke miniature gallery thumbnails (`./assets/art/thumbs/p01.webp`..`p11.webp`), reading canonical
   `id`, `kind`, and `title` straight from each verified puzzle JSON to guarantee ZERO split-brain IDs.
3. Purges ALL obsolete Round 1 (Maplewood Library / Greenhouse Cat / Hot-Air Balloon / old cover PNG)
   files from `public/` so Red-Team `ST-10c` hits ZERO.
4. Refreshes `assets-raw/PROTECTED_ASSETS.json` with ONLY the active curated *THE GRAND MINIATURE* assets.
5. Renders a single crisp 11-panel Gallery Contact Sheet (`assets-raw/art/qa-gallery-11-thumbs.png`) for
   side-by-side visual QA.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw


PAGE_DEFS = [
    (1, "p01-mini-crossword.json", "Mini Crossword", 3, "easy", "p01.webp"),
    (2, "p02-whats-wrong.json", "Grand Piano", 5, "medium", "p02.webp"),
    (3, "p03-dot-to-dot-moth.json", "Sun-Moth", 6, "easy", "p03.webp"),
    (4, "p04-nonogram-watch.json", "8x8 Nonogram", 4, "medium", "p04.webp"),
    (5, "p05-wordle.json", "Wordle", 3, "easy", "p05.webp"),
    (6, "p06-word-search.json", "Word Search", 4, "easy", "p06.webp"),
    (7, "p07-hangman.json", "Hangman", 4, "medium", "p07.webp"),
    (8, "p08-connections.json", "Connections", 5, "spicy", "p08.webp"),
    (9, "p09-rebus.json", "Rebus", 4, "medium", "p09.webp"),
    (10, "p10-murdle.json", "Mini Murdle", 5, "spicy", "p10.webp"),
    (11, "p11-classic-crossword.json", "7x7 Crossword", 6, "medium", "p11.webp"),
]

OBSOLETE_PUBLIC_FILES = [
    "public/assets/art/vol1-cover.png",
    "public/assets/art/maplewood-library.png",
    "public/assets/art/cat-ink.png",
    "public/assets/art/cat-region-map.png",
    "public/assets/art/cat-underlay.png",
    "public/assets/art/hangman-balloon-0.png",
    "public/assets/art/hangman-balloon-1.png",
    "public/assets/art/hangman-balloon-2.png",
    "public/assets/art/hangman-balloon-3.png",
    "public/assets/art/hangman-balloon-4.png",
    "public/assets/art/hangman-balloon-5.png",
    "public/assets/art/hangman-balloon-6.png",
    "public/puzzles/vol1/p03-dot-to-dot-cat.json",
    "public/puzzles/vol1/p04-nonogram.json",
]


def main() -> int:
    root = Path(".").resolve()
    vol1_dir = root / "public" / "puzzles" / "vol1"
    thumbs_dir = root / "public" / "assets" / "art" / "thumbs"

    # 1. Atomically promote staged Grand Piano JSON into canonical p02-whats-wrong.json
    staged_piano = vol1_dir / "p02-whats-wrong-piano.json"
    canon_p02 = vol1_dir / "p02-whats-wrong.json"
    if staged_piano.exists():
        canon_p02.write_text(staged_piano.read_text(encoding="utf-8"), encoding="utf-8")
        staged_piano.unlink()
        print("[OK] Promoted p02-whats-wrong-piano.json -> p02-whats-wrong.json")

    # 2. Tune p02.webp gently if > 100 KB so every gallery thumbnail loads ultra-fast on 3G/4G
    p02_thumb = thumbs_dir / "p02.webp"
    if p02_thumb.exists() and p02_thumb.stat().st_size > 100 * 1024:
        im2 = Image.open(root / "assets-raw/art/grand-piano-whats-wrong.png").convert("RGB")
        im2.crop((0, 260, 1536, 260 + 1152)).resize((640, 480), Image.Resampling.LANCZOS).save(
            p02_thumb, format="WEBP", quality=82, method=6
        )
        print(f"[OK] Optimized p02.webp -> {p02_thumb.stat().st_size / 1024:.1f} KB")

    # 3. Build 11-page manifest reading canonical IDs, kinds, titles & subtitles directly from verified JSONs
    content = json.loads((root / "content/vol1/grand-miniature-vol1.json").read_text(encoding="utf-8"))
    issue = content["issue"]

    pages_manifest = []
    for page_num, filename, short_title, est_min, diff, thumb_name in PAGE_DEFS:
        pfile = vol1_dir / filename
        assert pfile.exists(), f"Missing verified puzzle JSON: {pfile}"
        pdata = json.loads(pfile.read_text(encoding="utf-8"))

        thumb_file = thumbs_dir / thumb_name
        assert thumb_file.exists(), f"Missing gallery thumbnail: {thumb_file}"
        assert len(short_title) <= 20, f"shortTitle too long (>20): {short_title}"

        subtitle = (
            pdata.get("subtitle")
            or pdata.get("prompt")
            or pdata.get("editorialIntro")
            or pdata.get("authorNote")
            or pdata.get("intro")
            or ""
        )
        pages_manifest.append(
            {
                "pageNumber": page_num,
                "puzzleId": pdata["id"],
                "kind": pdata["kind"],
                "title": pdata["title"],
                "shortTitle": short_title,
                "subtitle": subtitle,
                "estimatedMinutes": est_min,
                "difficulty": diff,
                "dataUrl": f"./puzzles/vol1/{filename}",
                "thumbnailUrl": f"./assets/art/thumbs/{thumb_name}",
            }
        )

    manifest = {
        "schemaVersion": 1,
        "volumeId": "vol1",
        "issueNumber": issue["issueNumber"],
        "title": issue["title"],
        "subtitle": issue["subtitle"],
        "editionLabel": issue["editionLabel"],
        "coverArtUrl": "./assets/art/vol1-cover.webp",
        "pages": pages_manifest,
    }
    manifest_path = vol1_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"[PASS] Wrote 11-page THE GRAND MINIATURE manifest -> {manifest_path}")

    # 4. Purge obsolete Round 1 assets from public/ (ST-10c clean!)
    removed = []
    for rel in OBSOLETE_PUBLIC_FILES:
        p = root / rel
        if p.exists():
            p.unlink()
            removed.append(rel)
    print(f"[PASS] Purged {len(removed)} obsolete Round 1 files from public/: {removed}")

    # 5. Refresh PROTECTED_ASSETS.json cleanly with ONLY active curated THE GRAND MINIATURE assets
    curated_rels = [
        "assets-raw/art/proof-grand-miniature-cover.png",
        "public/assets/art/vol1-cover.webp",
        "assets-raw/art/grand-piano-whats-wrong-native.png",
        "assets-raw/art/grand-piano-whats-wrong.png",
        "public/assets/art/grand-piano-whats-wrong.webp",
        "assets-raw/art/moth-raw-lineart.png",
        "assets-raw/art/moth-underlay.png",
        "public/assets/art/moth-ink.png",
        "public/assets/art/moth-region-map.png",
        "public/assets/art/moth-underlay.webp",
    ]
    for i in range(7):
        curated_rels.append(f"assets-raw/art/hangman-ringmaster-{i}.png")
        curated_rels.append(f"public/assets/art/hangman-ringmaster-{i}.webp")
    for i in range(1, 12):
        curated_rels.append(f"public/assets/art/thumbs/p{i:02d}.webp")

    lock_assets = {}
    for rel in curated_rels:
        p = root / rel
        assert p.exists(), f"Expected curated asset missing: {rel}"
        lock_assets[rel] = hashlib.sha256(p.read_bytes()).hexdigest()

    prot_path = root / "assets-raw" / "PROTECTED_ASSETS.json"
    prot_path.write_text(
        json.dumps(
            {
                "schemaVersion": 2,
                "policy": "DO NOT OVERWRITE curated THE GRAND MINIATURE Ultra-HD plates or gallery thumbnails with procedural scripts.",
                "assets": lock_assets,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"[PASS] Locked {len(lock_assets)} active curated assets in PROTECTED_ASSETS.json")

    # 6. Render 11-panel Gallery Contact Sheet for instant side-by-side visual QA
    tw, th = 320, 240
    pad = 12
    cols, rows = 4, 3
    sheet = Image.new("RGB", (cols * tw + (cols + 1) * pad, rows * th + (rows + 1) * pad), (28, 27, 25))
    draw = ImageDraw.Draw(sheet)
    total_thumb_kb = 0.0
    for idx, (page_num, _fn, short_title, _em, _df, thumb_name) in enumerate(PAGE_DEFS):
        c = idx % cols
        r = idx // cols
        x0 = pad + c * (tw + pad)
        y0 = pad + r * (th + pad)
        tf = thumbs_dir / thumb_name
        kb = tf.stat().st_size / 1024.0
        total_thumb_kb += kb
        im = Image.open(tf).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(im, (x0, y0))
        draw.rectangle([(x0 + 6, y0 + 6), (x0 + 210, y0 + 28)], fill=(28, 27, 25))
        draw.text((x0 + 12, y0 + 11), f"P{page_num:02d}: {short_title} ({kb:.0f}KB)", fill=(247, 243, 233))
    sheet_out = root / "assets-raw" / "art" / "qa-gallery-11-thumbs.png"
    sheet.save(sheet_out, format="PNG", optimize=True)
    print(f"[PASS] Saved 11-panel Gallery Contact Sheet -> {sheet_out} (total thumbs: {total_thumb_kb:.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
