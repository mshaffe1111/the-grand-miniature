#!/usr/bin/env python3
"""
Compile Page 2 (What's Wrong?: Rush Hour Inside the Grand Piano — Adult Where's Waldo? x New Yorker Edition)
10 scale-matched, palette-integrated adult absurdities over the 1536x2048 Ultra-HD plate:
  1. piano-baguette     (front-left violinist earnestly bowing a French baguette)
  2. piano-noodles      (takeout noodle carton + chopsticks on conductor's brass stand)
  3. piano-mallet       (vintage wooden croquet mallet among the piano hammer row)
  4. piano-teapot       (antique burnished brass teapot hanging from the grand chandelier)
  5. piano-flippers     (espresso rubber swimming flippers beneath VIP crimson balcony gentleman)
  6. piano-penguins     (three tuxedoed penguins holding hymnals in the back choir loft)
  7. piano-plunger      (formal theater usher gripping a wooden toilet plunger by velvet ropes)
  8. piano-tuba-cat     (bow-tied amber tabby cat peeking serenely out of the tuba bell)
  9. piano-cello-broom  (upper-right catwalk stagehand sweeping planks with a wooden cello bow)
 10. piano-book-leg     (far-left carved mahogany balcony column made of stacked leather books)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw


ADULT_PIANO_TARGETS: list[dict] = [
    {
        "id": "piano-baguette",
        "x": 0.145,
        "y": 0.835,
        "radius": 0.072,
        "label": "Baguette Soloist",
        "caption": "Concertmaster swears sourdough gives the second movement a crisper crust.",
    },
    {
        "id": "piano-noodles",
        "x": 0.462,
        "y": 0.800,
        "radius": 0.066,
        "label": "Conductor's Takeout",
        "caption": "Forgot the Beethoven score—conducting straight from the lunch special instead.",
    },
    {
        "id": "piano-mallet",
        "x": 0.352,
        "y": 0.472,
        "radius": 0.062,
        "label": "Croquet Hammer",
        "caption": "One felt hammer retired early; a vintage lawn croquet mallet plays middle C now.",
    },
    {
        "id": "piano-teapot",
        "x": 0.578,
        "y": 0.252,
        "radius": 0.068,
        "label": "Chandelier Teapot",
        "caption": "Polished to match the brass sconces—strictly steeping Earl Grey for intermission.",
    },
    {
        "id": "piano-flippers",
        "x": 0.865,
        "y": 0.495,
        "radius": 0.068,
        "label": "Balcony Swim Flippers",
        "caption": "Black-tie attire upstairs, deep-sea readiness underneath the velvet box.",
    },
    {
        "id": "piano-penguins",
        "x": 0.438,
        "y": 0.298,
        "radius": 0.076,
        "label": "Choir Loft Penguins",
        "caption": "Showed up in flawless evening wear, so nobody dared check their audition cards.",
    },
    {
        "id": "piano-plunger",
        "x": 0.885,
        "y": 0.692,
        "radius": 0.054,
        "label": "Ceremonial Plunger",
        "caption": "House usher stands at formal attention—ready for VIP seating or sudden clogs.",
    },
    {
        "id": "piano-tuba-cat",
        "x": 0.908,
        "y": 0.785,
        "radius": 0.054,
        "label": "Tuba Tabby",
        "caption": "Dressed in a crisp bow tie and fiercely defending the warmest acoustic seat.",
    },
    {
        "id": "piano-cello-broom",
        "x": 0.742,
        "y": 0.275,
        "radius": 0.078,
        "label": "Cello-Bow Sweeper",
        "caption": "Backstage crew ran short on brooms—the catwalk has never sounded more resonant.",
    },
    {
        "id": "piano-book-leg",
        "x": 0.078,
        "y": 0.448,
        "radius": 0.086,
        "label": "Load-Bearing Library",
        "caption": "Fourteen heavy reference volumes holding up the entire left gallery wing.",
    },
]


def compile_adult_grand_piano(
    src_master: Path,
    out_art_dir: Path,
    out_raw_dir: Path,
    out_json: Path,
    manifest_path: Path,
    *,
    lock_protected: bool = False,
) -> dict:
    im = Image.open(src_master).convert("RGB")
    if im.size != (1536, 2048):
        im = im.resize((1536, 2048), Image.Resampling.LANCZOS)
    w, h = im.size

    # Verify zero pairwise circle overlaps in pixel space!
    min_side = min(w, h)
    for i in range(len(ADULT_PIANO_TARGETS)):
        for j in range(i + 1, len(ADULT_PIANO_TARGETS)):
            a, b = ADULT_PIANO_TARGETS[i], ADULT_PIANO_TARGETS[j]
            dist = math.hypot((a["x"] - b["x"]) * w, (a["y"] - b["y"]) * h)
            min_sep = (a["radius"] + b["radius"]) * min_side
            assert dist > min_sep, (
                f"Target overlap between {a['id']} and {b['id']}: "
                f"dist={dist:.1f}px <= sumRadii={min_sep:.1f}px"
            )

    # Export lossless master PNG, Ultra-HD WebP q=90 delivery plate, and crisp 640x480 gallery thumbnail!
    raw_master = out_raw_dir / "grand-piano-whats-wrong.png"
    pub_webp = out_art_dir / "grand-piano-whats-wrong.webp"
    thumb_webp = out_art_dir / "thumbs" / "p02.webp"
    im.save(raw_master, format="PNG", optimize=True)
    im.save(pub_webp, format="WEBP", quality=90, method=6)
    # 4:3 crop centered on the lush gilded balconies, chandelier, harp & symphony pit (y=360..1512)
    im.crop((0, 360, 1536, 360 + 1152)).resize((640, 480), Image.Resampling.LANCZOS).save(
        thumb_webp, format="WEBP", quality=84, method=6
    )

    # Emit canonical p02-whats-wrong.json
    subtitle = "Pinch to zoom into the Victorian piano opera house and spot all 10 subtle, wry impossibilities."
    payload = {
        "id": "p02-whats-wrong",
        "kind": "whats-wrong",
        "title": "Rush Hour Inside the Grand Piano",
        "prompt": subtitle,
        "imageUrl": "./assets/art/grand-piano-whats-wrong.webp",
        "imageWidth": w,
        "imageHeight": h,
        "targets": ADULT_PIANO_TARGETS,
    }
    out_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    # Keep manifest Page 2 subtitle synced with 10 targets!
    if manifest_path.exists():
        m = json.loads(manifest_path.read_text(encoding="utf-8"))
        for pg in m.get("pages", []):
            if pg.get("puzzleId") == "p02-whats-wrong":
                pg["subtitle"] = subtitle
        manifest_path.write_text(json.dumps(m, indent=2) + "\n", encoding="utf-8")

    # Render 10-panel 2x Zoom Verification Sheet so every single adult gag is audited close-up!
    cw, ch = 360, 360
    pad = 12
    cols, rows = 5, 2
    zoom_sheet = Image.new("RGB", (cols * cw + (cols + 1) * pad, rows * ch + (rows + 1) * pad), (28, 27, 25))
    zdraw = ImageDraw.Draw(zoom_sheet)
    half_crop = 175  # 350x350 native crop on 1536x2048 -> ~2.2x close-up zoom!
    for idx, t in enumerate(ADULT_PIANO_TARGETS):
        cx = int(round(t["x"] * w))
        cy = int(round(t["y"] * h))
        x0 = max(0, min(w - 2 * half_crop, cx - half_crop))
        y0 = max(0, min(h - 2 * half_crop, cy - half_crop))
        patch = im.crop((x0, y0, x0 + 2 * half_crop, y0 + 2 * half_crop)).resize((cw, ch), Image.Resampling.LANCZOS)
        c = idx % cols
        r = idx // cols
        px = pad + c * (cw + pad)
        py = pad + r * (ch + pad)
        zoom_sheet.paste(patch, (px, py))
        zdraw.rectangle([(px + 6, py + 6), (px + 250, py + 28)], fill=(28, 27, 25))
        zdraw.text((px + 12, py + 11), f"{idx + 1}. {t['label']} ({t['id']})", fill=(247, 243, 233))
    zoom_out = out_raw_dir / "qa-grand-piano-v2-zooms.png"
    zoom_sheet.save(zoom_out, format="PNG", optimize=True)

    if lock_protected:
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        prot = json.loads(prot_path.read_text(encoding="utf-8"))
        # Also sync grand-piano-whats-wrong-native.png if present
        native_v2 = out_raw_dir / "grand-piano-v2-native.png"
        if native_v2.exists():
            (out_raw_dir / "grand-piano-whats-wrong-native.png").write_bytes(native_v2.read_bytes())
        for rel in [
            "assets-raw/art/grand-piano-whats-wrong-native.png",
            "assets-raw/art/grand-piano-whats-wrong.png",
            "public/assets/art/grand-piano-whats-wrong.webp",
            "public/assets/art/thumbs/p02.webp",
        ]:
            p = Path(rel)
            if p.exists():
                prot["assets"][rel] = hashlib.sha256(p.read_bytes()).hexdigest()
        prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")

    return {
        "targets": len(ADULT_PIANO_TARGETS),
        "webpKb": round(pub_webp.stat().st_size / 1024.0, 1),
        "thumbKb": round(thumb_webp.stat().st_size / 1024.0, 1),
        "zoomSheet": str(zoom_out),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--src", default="assets-raw/art/grand-piano-v2-master.png")
    parser.add_argument("--out-art-dir", default="public/assets/art")
    parser.add_argument("--out-raw-dir", default="assets-raw/art")
    parser.add_argument("--out-json", default="public/puzzles/vol1/p02-whats-wrong.json")
    parser.add_argument("--manifest", default="public/puzzles/vol1/manifest.json")
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()

    stats = compile_adult_grand_piano(
        Path(args.src),
        Path(args.out_art_dir),
        Path(args.out_raw_dir),
        Path(args.out_json),
        Path(args.manifest),
        lock_protected=args.lock_protected,
    )
    print(f"[PASS] Adult 10-Gag Grand Piano compiled: {stats}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
