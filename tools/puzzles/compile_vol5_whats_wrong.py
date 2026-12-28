#!/usr/bin/env python3
"""
Compile Volume 5 Page 2: Chaos Inside the Starlight Glasshouse (Portrait 3:4 1536x2048 Camouflaged Adult What's Wrong).
- Saves lossless 1536x2048 PNG master (`assets-raw/art/vol5-glasshouse-whats-wrong.png`)
- Exports Ultra-HD 1536x2048 WebP q=90 (`public/assets/art/vol5-glasshouse-whats-wrong.webp`)
- Exports crisp full-bleed 640x480 gallery card (`public/assets/art/thumbs/v5-p02.webp`)
- Renders annotated reticle + 10x close-up zoom verification sheets (`qa-vol5-glasshouse-targets.png`, `qa-vol5-glasshouse-zooms.png`)
- Emits schema-validated `public/puzzles/vol5/v5-p02-whats-wrong.json` and SHA-256 locks all 3 art files!
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path

from jsonschema import Draft202012Validator
from PIL import Image, ImageDraw


TARGETS = [
    {
        "id": "v5ww-welder-owl",
        "x": 0.214,
        "y": 0.145,
        "radius": 0.066,
        "label": "Goggled Night Owl",
        "caption": "Safety-first night owl perched on the upper dome arch—ready for solar flare season.",
    },
    {
        "id": "v5ww-ceiling-sundial",
        "x": 0.628,
        "y": 0.165,
        "radius": 0.070,
        "label": "Ceiling Sundial",
        "caption": "Inverted bronze garden sundial bolted overhead—accurate twice a lunar eclipse.",
    },
    {
        "id": "v5ww-french-horn",
        "x": 0.308,
        "y": 0.342,
        "radius": 0.078,
        "label": "French-Horn Optics",
        "caption": "Coiled brass French horn mounted on the observatory tripod—great acoustics, terrible focal length.",
    },
    {
        "id": "v5ww-star-can",
        "x": 0.818,
        "y": 0.415,
        "radius": 0.086,
        "label": "Starlight Spout",
        "caption": "High-altitude irrigation—tarnished verdigris watering can pouring pure five-pointed starlight.",
    },
    {
        "id": "v5ww-pinking-shears",
        "x": 0.195,
        "y": 0.608,
        "radius": 0.070,
        "label": "Zigzag Fern Trim",
        "caption": "Tailor-cut conservatory fronds—trimming the prize fern with oversized iron tailor shears.",
    },
    {
        "id": "v5ww-leashed-cloud",
        "x": 0.840,
        "y": 0.610,
        "radius": 0.092,
        "label": "Leashed Cumulus",
        "caption": "House-trained cumulus cloud tethered to the iron balcony rail—only drizzles when excited.",
    },
    {
        "id": "v5ww-baguette-compass",
        "x": 0.445,
        "y": 0.715,
        "radius": 0.084,
        "label": "Baguette Compass",
        "caption": "Crusty golden French baguette balanced as the compass needle—always points straight toward brunch.",
    },
    {
        "id": "v5ww-gravy-boat",
        "x": 0.268,
        "y": 0.822,
        "radius": 0.074,
        "label": "Gravy-Boat Watering",
        "caption": "Rich demi-glace feeding from an antique pewter gravy boat—prize orchids demand fine dining.",
    },
    {
        "id": "v5ww-billiard-cactus",
        "x": 0.545,
        "y": 0.862,
        "radius": 0.090,
        "label": "Billiard Cactus",
        "caption": "Rare corner-pocket barrel cactus bristling with wooden cues and billiard balls—handle with cue chalk.",
    },
    {
        "id": "v5ww-jetpack-snail",
        "x": 0.812,
        "y": 0.866,
        "radius": 0.090,
        "label": "Jetpack Snail",
        "caption": "Rocket-assisted gastropod with twin brass thrusters—breaking conservatory bench speed limits.",
    },
]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--src", required=True)
    parser.add_argument("--lock-protected", action="store_true")
    args = parser.parse_args()

    im = Image.open(args.src).convert("RGB").resize((1536, 2048), Image.Resampling.LANCZOS)
    w, h = im.size
    min_side = min(w, h)

    # Verify zero pairwise overlaps!
    for i in range(len(TARGETS)):
        for j in range(i + 1, len(TARGETS)):
            a, b = TARGETS[i], TARGETS[j]
            dist = math.hypot((a["x"] - b["x"]) * w, (a["y"] - b["y"]) * h)
            min_sep = (a["radius"] + b["radius"]) * min_side
            assert dist > min_sep, f"Overlap between {a['id']} and {b['id']}: {dist:.1f} <= {min_sep:.1f}"

    raw_png = Path("assets-raw/art/vol5-glasshouse-whats-wrong.png")
    pub_webp = Path("public/assets/art/vol5-glasshouse-whats-wrong.webp")
    thumb_webp = Path("public/assets/art/thumbs/v5-p02.webp")
    qa_png = Path("assets-raw/art/qa-vol5-glasshouse-targets.png")
    qa_zooms = Path("assets-raw/art/qa-vol5-glasshouse-zooms.png")
    out_json = Path("public/puzzles/vol5/v5-p02-whats-wrong.json")

    raw_png.parent.mkdir(parents=True, exist_ok=True)
    pub_webp.parent.mkdir(parents=True, exist_ok=True)
    thumb_webp.parent.mkdir(parents=True, exist_ok=True)
    out_json.parent.mkdir(parents=True, exist_ok=True)

    im.save(raw_png, format="PNG", optimize=True)
    im.save(pub_webp, format="WEBP", quality=90, method=6)
    # Crisp full-bleed 4:3 gallery thumbnail framing the vaulted dome arch, French horn mezzanine, spiral stairs & chart table cleanly (zero clipped lower figures!)
    y_crop = int(h * 0.175)
    im.crop((0, y_crop, w, y_crop + 1152)).resize((640, 480), Image.Resampling.LANCZOS).save(
        thumb_webp, format="WEBP", quality=88, method=6
    )

    # Render annotated reticle QA sheet
    qa = im.convert("RGBA")
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(ov)
    for idx, t in enumerate(TARGETS, start=1):
        cx, cy = t["x"] * w, t["y"] * h
        rad = t["radius"] * min_side
        draw.ellipse([(cx - rad, cy - rad), (cx + rad, cy + rad)], outline=(194, 59, 43, 250), fill=(194, 59, 43, 45), width=5)
        lx0 = max(6, min(w - 195, cx - 56))
        ly0 = max(6, cy - rad - 26)
        draw.rectangle([(lx0, ly0), (lx0 + 188, ly0 + 22)], fill=(28, 27, 25, 230))
        draw.text((lx0 + 8, ly0 + 5), f"{idx}: {t['id']}", fill=(247, 243, 233, 255))
    Image.alpha_composite(qa, ov).convert("RGB").save(qa_png, format="PNG", optimize=True)

    # Render 10x 2x-zoom verification sheet (5x2 grid)
    cw, ch, pad, half = 340, 340, 12, 165
    sheet = Image.new("RGB", (5 * cw + 6 * pad, 2 * ch + 3 * pad), (28, 27, 25))
    sd = ImageDraw.Draw(sheet)
    for idx, t in enumerate(TARGETS):
        cx, cy = int(round(t["x"] * w)), int(round(t["y"] * h))
        x0 = max(0, min(w - 2 * half, cx - half))
        y0 = max(0, min(h - 2 * half, cy - half))
        patch = im.crop((x0, y0, x0 + 2 * half, y0 + 2 * half)).resize((cw, ch), Image.Resampling.LANCZOS)
        px = pad + (idx % 5) * (cw + pad)
        py = pad + (idx // 5) * (ch + pad)
        sheet.paste(patch, (px, py))
        sd.rectangle([(px + 6, py + 6), (px + 324, py + 28)], fill=(28, 27, 25))
        sd.text((px + 12, py + 11), f"{idx + 1}. {t['label']} ({t['id']})", fill=(247, 243, 233))
    sheet.save(qa_zooms, format="PNG", optimize=True)

    payload = {
        "id": "v5-p02-whats-wrong",
        "kind": "whats-wrong",
        "title": "Chaos Inside the Starlight Glasshouse",
        "prompt": "Pinch to zoom through the vaulted glasshouse observatory and spot all 10 camouflaged absurdities!",
        "imageUrl": "./assets/art/vol5-glasshouse-whats-wrong.webp",
        "imageWidth": w,
        "imageHeight": h,
        "targets": TARGETS,
    }
    schema = json.loads(Path("schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    errs = list(Draft202012Validator(schema).iter_errors(payload))
    assert not errs, f"Schema error in v5-p02-whats-wrong.json: {[e.message for e in errs[:3]]}"
    out_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    if args.lock_protected:
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        prot = json.loads(prot_path.read_text(encoding="utf-8"))
        for rel in [
            "assets-raw/art/vol5-glasshouse-whats-wrong.png",
            "public/assets/art/vol5-glasshouse-whats-wrong.webp",
            "public/assets/art/thumbs/v5-p02.webp",
        ]:
            prot["assets"][rel] = hashlib.sha256(Path(rel).read_bytes()).hexdigest()
        prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")

    print(
        f"[PASS] v5-p02-whats-wrong (Portrait {w}x{h}): targets={len(TARGETS)}, "
        f"webp={pub_webp.stat().st_size/1024:.1f}KB, thumb={thumb_webp.stat().st_size/1024:.1f}KB, zooms={qa_zooms}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
