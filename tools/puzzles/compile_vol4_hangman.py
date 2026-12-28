#!/usr/bin/env python3
"""
Compile Volume 4 Hangman: Hold the Silver Cloche! (7-Stage Anchored Img2Img Vaudeville Hangman — Express Maître d')
1. Resizes all 7 pixel-locked full-bleed Nano Banana stages (0..6) cleanly to 1600x1200 Ultra-HD:
   - Lossless PNG masters -> assets-raw/art/hangman-maitred-0..6.png
   - Ultra-HD WebP q=90 delivery plates -> public/assets/art/hangman-maitred-0..6.webp
2. Generates crisp 640x480 WebP gallery thumbnail -> public/assets/art/thumbs/v4-p08-hangman.webp (and v4-p14.webp / manifest thumb)
3. Renders 7-panel side-by-side continuity & headroom contact sheet -> assets-raw/art/qa-vol4-hangman-7stage.png
4. Compiles canonical public/puzzles/vol4/v4-p14-hangman.json (or custom --out-json) from content/vol4/vol4-replay-bank.json
5. Locks all 7 masters + WebP plates + gallery thumb SHA-256 digests in assets-raw/PROTECTED_ASSETS.json
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw
from jsonschema import Draft202012Validator


def compile_vol4_hangman(
    stage_sources: list[Path],
    replay_path: Path,
    out_art_dir: Path,
    out_raw_dir: Path,
    out_json: Path,
    thumb_name: str,
    puzzle_id: str,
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
        im = Image.open(src).convert("RGB").resize((1600, 1200), Image.Resampling.LANCZOS)

        raw_png = out_raw_dir / f"hangman-maitred-{idx}.png"
        im.save(raw_png, format="PNG", optimize=True)
        locked_rels.append(f"assets-raw/art/hangman-maitred-{idx}.png")

        pub_webp = out_art_dir / f"hangman-maitred-{idx}.webp"
        im.save(pub_webp, format="WEBP", quality=90, method=6)
        locked_rels.append(f"public/assets/art/hangman-maitred-{idx}.webp")

        webp_sizes_kb.append(round(pub_webp.stat().st_size / 1024.0, 1))
        stage_urls.append(f"./assets/art/hangman-maitred-{idx}.webp")
        processed_imgs.append(im)

    # Crisp 640x480 gallery thumbnail (slightly tightened dramatic crop of Stage 0 Master!)
    s0 = processed_imgs[0]
    thumb0 = s0.crop((96, 72, 1504, 1128)).resize((640, 480), Image.Resampling.LANCZOS)
    thumb_path = thumbs_dir / thumb_name
    thumb0.save(thumb_path, format="WEBP", quality=88, method=6)
    locked_rels.append(f"public/assets/art/thumbs/{thumb_name}")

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
        sheet.paste(im.resize((tw, th), Image.Resampling.LANCZOS), (x0, y0))
        draw.rectangle([(x0 + 8, y0 + 8), (x0 + 150, y0 + 34)], fill=(28, 27, 25))
        draw.text((x0 + 16, y0 + 14), f"STAGE {idx} ({webp_sizes_kb[idx]}KB)", fill=(247, 243, 233))
    sheet_path = out_raw_dir / "qa-vol4-hangman-7stage.png"
    sheet.save(sheet_path, format="PNG", optimize=True)

    replay = json.loads(replay_path.read_text(encoding="utf-8"))
    entries = []
    for r in replay["hangmanReplayRounds"]:
        # [P1][V4-BACK-TO-BACK-CUT-CORNERS] Swap duplicate Rebus phrase cleanly to a fresh dining-car pun!
        if r["phrase"].strip().upper() == "CUT CORNERS":
            entries.append(
                {
                    "id": "v4-hm06-first-class-fare",
                    "phrase": "FIRST CLASS FARE",
                    "category": "Dining Car",
                    "hint": "Top-tier culinary standard—and a deluxe midnight railway ticket.",
                    "flavorNote": "Both the gourmet menu beneath our silver cloches and a velvet sleeper berth!",
                }
            )
        else:
            entries.append(
                {
                    "id": r["id"],
                    "phrase": r["phrase"],
                    "category": r["category"],
                    "hint": r["hint"],
                    "flavorNote": r["flavorNote"],
                }
            )
    assert len(entries) >= 3, "Expected >= 3 Express Hangman entries"

    payload = {
        "id": puzzle_id,
        "kind": "hangman",
        "title": "Hold the Silver Cloche!",
        "subtitle": "Crack the railway idiom before six popped stability jewels send the Maître d' tumbling into the velvet booth!",
        "maxWrongGuesses": 6,
        "stageImageUrls": stage_urls,
        "entries": entries,
    }
    schema = json.loads(Path("schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    errs = list(Draft202012Validator(schema).iter_errors(payload))
    assert not errs, f"Schema error in {out_json}: {[e.message for e in errs[:3]]}"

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
    parser.add_argument("--stages", nargs=7, required=True)
    parser.add_argument("--replay", default="content/vol4/vol4-replay-bank.json")
    parser.add_argument("--out-art-dir", default="public/assets/art")
    parser.add_argument("--out-raw-dir", default="assets-raw/art")
    parser.add_argument("--out-json", default="public/puzzles/vol4/v4-p14-hangman.json")
    parser.add_argument("--thumb-name", default="v4-p14.webp")
    parser.add_argument("--puzzle-id", default="v4-p14-hangman")
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()

    stats = compile_vol4_hangman(
        [Path(p) for p in args.stages],
        Path(args.replay),
        Path(args.out_art_dir),
        Path(args.out_raw_dir),
        Path(args.out_json),
        args.thumb_name,
        args.puzzle_id,
        lock_protected=args.lock_protected,
    )
    print(f"[PASS] Vol 4 Maître d' 7-Stage Hangman compiled: {stats}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
