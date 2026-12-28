#!/usr/bin/env python3
"""
Compile Hero Suite #3 — Page 7: Don't Drop the Ringmaster! (7-Stage Anchored Img2Img Hangman)
1. Resizes all 7 pixel-locked Nano Banana stages (0..6) cleanly to 1600x1200 Ultra-HD:
   - Lossless PNG masters -> assets-raw/art/hangman-ringmaster-0..6.png
   - Ultra-HD WebP q=90 delivery plates -> public/assets/art/hangman-ringmaster-0..6.webp
2. Generates crisp 640x480 WebP gallery thumbnail -> public/assets/art/thumbs/p07.webp
3. Renders 7-panel side-by-side continuity & headroom contact sheet -> assets-raw/art/qa-ringmaster-7stage-sheet.png
4. Compiles canonical public/puzzles/vol1/p07-hangman.json from content/vol1/grand-miniature-vol1.json
5. Optionally locks all 7 masters + WebP plates + p07.webp SHA-256 digests in assets-raw/PROTECTED_ASSETS.json
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw


def compile_ringmaster(
    stage_sources: list[Path],
    content_path: Path,
    out_art_dir: Path,
    out_raw_dir: Path,
    out_json: Path,
    *,
    lock_protected: bool = False,
) -> dict:
    assert len(stage_sources) == 7, f"Expected 7 stages (0..6), got {len(stage_sources)}"
    out_art_dir.mkdir(parents=True, exist_ok=True)
    out_raw_dir.mkdir(parents=True, exist_ok=True)
    thumbs_dir = out_art_dir / "thumbs"
    thumbs_dir.mkdir(parents=True, exist_ok=True)

    stage_urls: list[str] = []
    processed_imgs: list[Image.Image] = []
    webp_sizes_kb: list[float] = []
    locked_rels: list[str] = []

    for idx, src in enumerate(stage_sources):
        assert src.exists(), f"Missing stage {idx} image: {src}"
        im = Image.open(src).convert("RGB")
        # Exact 4:3 Ultra-HD 1600x1200
        up = im.resize((1600, 1200), Image.Resampling.LANCZOS)

        raw_png = out_raw_dir / f"hangman-ringmaster-{idx}.png"
        up.save(raw_png, format="PNG", optimize=True)
        locked_rels.append(f"assets-raw/art/hangman-ringmaster-{idx}.png")

        pub_webp = out_art_dir / f"hangman-ringmaster-{idx}.webp"
        up.save(pub_webp, format="WEBP", quality=90, method=6)
        locked_rels.append(f"public/assets/art/hangman-ringmaster-{idx}.webp")

        webp_sizes_kb.append(round(pub_webp.stat().st_size / 1024.0, 1))
        stage_urls.append(f"./assets/art/hangman-ringmaster-{idx}.webp")
        processed_imgs.append(up)

    # Crisp 640x480 gallery thumbnail (dramatic slightly tightened center crop of Stage 0 Master!)
    s0 = processed_imgs[0]
    # Trim 10% left/right/top/bottom to spotlight the smug Ringmaster + trapdoor + glowing coral octopus!
    thumb0 = s0.crop((140, 105, 1460, 1095)).resize((640, 480), Image.Resampling.LANCZOS)
    thumb_path = thumbs_dir / "p07.webp"
    thumb0.save(thumb_path, format="WEBP", quality=88, method=6)
    locked_rels.append("public/assets/art/thumbs/p07.webp")

    # 7-panel continuity & headroom contact sheet (4x2 grid)
    tw, th = 640, 480
    pad = 16
    sheet = Image.new("RGB", (tw * 4 + pad * 5, th * 2 + pad * 3), (28, 27, 25))
    draw = ImageDraw.Draw(sheet)
    for idx, im in enumerate(processed_imgs):
        col = idx % 4
        row = idx // 4
        x0 = pad + col * (tw + pad)
        y0 = pad + row * (th + pad)
        tile = im.resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(tile, (x0, y0))
        draw.rectangle([(x0 + 8, y0 + 8), (x0 + 130, y0 + 34)], fill=(28, 27, 25))
        draw.text((x0 + 16, y0 + 14), f"STAGE {idx} ({webp_sizes_kb[idx]}KB)", fill=(247, 243, 233))
    sheet_path = out_raw_dir / "qa-ringmaster-7stage-sheet.png"
    sheet.save(sheet_path, format="PNG", optimize=True)

    # Compile canonical HangmanData JSON from content/vol1/grand-miniature-vol1.json
    content = json.loads(content_path.read_text(encoding="utf-8"))
    page = next(p for p in content["pages"] if p["id"] == "p07-hangman")
    entries = [
        {
            "id": r["id"],
            "phrase": r["phrase"],
            "category": r["category"],
            "hint": r["hint"],
            "flavorNote": r["flavorNote"],
        }
        for r in page["rounds"]
    ]

    payload = {
        "id": "p07-hangman",
        "kind": "hangman",
        "title": page["title"],
        "subtitle": page["subtitle"],
        "maxWrongGuesses": 6,
        "stageImageUrls": stage_urls,
        "entries": entries,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    if lock_protected:
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        prot = json.loads(prot_path.read_text(encoding="utf-8"))
        for rel in locked_rels:
            p = Path(rel)
            if p.exists():
                prot["assets"][rel] = hashlib.sha256(p.read_bytes()).hexdigest()
        prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")

    return {
        "stages": 7,
        "dimensions": "1600x1200",
        "webpSizesKb": webp_sizes_kb,
        "totalWebpKb": round(sum(webp_sizes_kb), 1),
        "thumbKb": round(thumb_path.stat().st_size / 1024.0, 1),
        "entries": len(entries),
        "sheetPath": str(sheet_path),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--stages", nargs=7, required=True, help="7 input stage image paths (0..6)")
    parser.add_argument("--content", default="content/vol1/grand-miniature-vol1.json")
    parser.add_argument("--out-art-dir", default="public/assets/art")
    parser.add_argument("--out-raw-dir", default="assets-raw/art")
    parser.add_argument("--out-json", default="public/puzzles/vol1/p07-hangman.json")
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()

    stats = compile_ringmaster(
        [Path(p) for p in args.stages],
        Path(args.content),
        Path(args.out_art_dir),
        Path(args.out_raw_dir),
        Path(args.out_json),
        lock_protected=args.lock_protected,
    )
    print(f"[PASS] Ringmaster 7-Stage Hangman compiled: {stats}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
