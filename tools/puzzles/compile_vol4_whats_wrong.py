#!/usr/bin/env python3
"""
Compile Volume 4 Page 2: Midnight Rush in the Express Dining Car (Portrait 3:4 1536x2048 Camouflaged Adult What's Wrong).
- Saves lossless 1536x2048 PNG master (`assets-raw/art/vol4-dining-whats-wrong.png`)
- Exports Ultra-HD 1536x2048 WebP q=90 (`public/assets/art/vol4-dining-whats-wrong.webp`)
- Exports crisp full-bleed 640x480 gallery card (`public/assets/art/thumbs/v4-p02.webp`)
- Renders annotated reticle + 8x close-up zoom verification sheets (`qa-vol4-dining-targets.png`, `qa-vol4-dining-zooms.png`)
- Emits schema-validated `public/puzzles/vol4/v4-p02-whats-wrong.json` and SHA-256 locks all 3 art files!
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
        "id": "dc-french-horn",
        "x": 0.350,
        "y": 0.095,
        "radius": 0.088,
        "label": "Luggage-Rack French Horn",
        "caption": "Coiled brass French horn masquerading smoothly among the top-deck luggage rails.",
    },
    {
        "id": "dc-pineapple-sconce",
        "x": 0.675,
        "y": 0.155,
        "radius": 0.068,
        "label": "Pineapple Wall Sconce",
        "caption": "Gilded Art Deco pineapple glowing politely as a first-class mahogany sconce.",
    },
    {
        "id": "dc-alpine-balloon",
        "x": 0.060,
        "y": 0.365,
        "radius": 0.065,
        "label": "Twilight Alpine Balloon",
        "caption": "Vintage striped hot-air balloon drifting quietly past the snowy mountain pass.",
    },
    {
        "id": "dc-violin-chandelier",
        "x": 0.680,
        "y": 0.338,
        "radius": 0.092,
        "label": "Chandelier Mahogany Violin",
        "caption": "Antique dark-wood violin and bow doubling as the dining chandelier crossbeam.",
    },
    {
        "id": "dc-sextant-cloche",
        "x": 0.225,
        "y": 0.635,
        "radius": 0.075,
        "label": "Silver-Cloche Sextant",
        "caption": "Lifted the mirror-silver dome to reveal a polished brass nautical sextant.",
    },
    {
        "id": "dc-aladdin-tea",
        "x": 0.770,
        "y": 0.642,
        "radius": 0.068,
        "label": "Brass Oil-Lamp Tea",
        "caption": "Pouring steaming midnight Earl Grey straight from a tarnished brass genie lamp.",
    },
    {
        "id": "dc-chess-knight",
        "x": 0.245,
        "y": 0.915,
        "radius": 0.072,
        "label": "Chess-Knight Pedestal",
        "caption": "Carved dark-walnut chess knight secretly holding up the lower-deck booth table.",
    },
    {
        "id": "dc-spyglass-bucket",
        "x": 0.830,
        "y": 0.875,
        "radius": 0.075,
        "label": "Chilled Brass Spyglass",
        "caption": "Collapsible antique brass telescope chilling quietly inside the silver ice bucket.",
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

    raw_png = Path("assets-raw/art/vol4-dining-whats-wrong.png")
    pub_webp = Path("public/assets/art/vol4-dining-whats-wrong.webp")
    thumb_webp = Path("public/assets/art/thumbs/v4-p02.webp")
    qa_png = Path("assets-raw/art/qa-vol4-dining-targets.png")
    qa_zooms = Path("assets-raw/art/qa-vol4-dining-zooms.png")
    out_json = Path("public/puzzles/vol4/v4-p02-whats-wrong.json")

    raw_png.parent.mkdir(parents=True, exist_ok=True)
    pub_webp.parent.mkdir(parents=True, exist_ok=True)
    thumb_webp.parent.mkdir(parents=True, exist_ok=True)
    out_json.parent.mkdir(parents=True, exist_ok=True)

    im.save(raw_png, format="PNG", optimize=True)
    im.save(pub_webp, format="WEBP", quality=90, method=6)
    # Crisp full-bleed 4:3 gallery thumbnail centered across the vibrant middle decks (y=0.22..0.78)
    y_crop = int(h * 0.22)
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
        draw.rectangle([(cx - 56, cy - rad - 24), (cx + 125, cy - rad - 2)], fill=(28, 27, 25, 230))
        draw.text((cx - 48, cy - rad - 19), f"{idx}: {t['id']}", fill=(247, 243, 233, 255))
    Image.alpha_composite(qa, ov).convert("RGB").save(qa_png, format="PNG", optimize=True)

    # Render 8x 2x-zoom verification sheet
    cw, ch, pad, half = 360, 360, 12, 165
    sheet = Image.new("RGB", (4 * cw + 5 * pad, 2 * ch + 3 * pad), (28, 27, 25))
    sd = ImageDraw.Draw(sheet)
    for idx, t in enumerate(TARGETS):
        cx, cy = int(round(t["x"] * w)), int(round(t["y"] * h))
        x0 = max(0, min(w - 2 * half, cx - half))
        y0 = max(0, min(h - 2 * half, cy - half))
        patch = im.crop((x0, y0, x0 + 2 * half, y0 + 2 * half)).resize((cw, ch), Image.Resampling.LANCZOS)
        px = pad + (idx % 4) * (cw + pad)
        py = pad + (idx // 4) * (ch + pad)
        sheet.paste(patch, (px, py))
        sd.rectangle([(px + 6, py + 6), (px + 290, py + 28)], fill=(28, 27, 25))
        sd.text((px + 12, py + 11), f"{idx + 1}. {t['label']} ({t['id']})", fill=(247, 243, 233))
    sheet.save(qa_zooms, format="PNG", optimize=True)

    payload = {
        "id": "v4-p02-whats-wrong",
        "kind": "whats-wrong",
        "title": "Midnight Rush in the Express Dining Car",
        "prompt": "Pinch to zoom through the four-deck Pullman dining car and spot all 8 camouflaged impossibilities!",
        "imageUrl": "./assets/art/vol4-dining-whats-wrong.webp",
        "imageWidth": w,
        "imageHeight": h,
        "targets": TARGETS,
    }
    schema = json.loads(Path("schemas/puzzle_pack.schema.json").read_text(encoding="utf-8"))
    errs = list(Draft202012Validator(schema).iter_errors(payload))
    assert not errs, f"Schema error in v4-p02-whats-wrong.json: {[e.message for e in errs[:3]]}"
    out_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    if args.lock_protected:
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        prot = json.loads(prot_path.read_text(encoding="utf-8"))
        for rel in [
            "assets-raw/art/vol4-dining-whats-wrong.png",
            "public/assets/art/vol4-dining-whats-wrong.webp",
            "public/assets/art/thumbs/v4-p02.webp",
        ]:
            prot["assets"][rel] = hashlib.sha256(Path(rel).read_bytes()).hexdigest()
        prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")

    print(
        f"[PASS] v4-p02-whats-wrong (Portrait {w}x{h}): targets={len(TARGETS)}, "
        f"webp={pub_webp.stat().st_size/1024:.1f}KB, thumb={thumb_webp.stat().st_size/1024:.1f}KB, zooms={qa_zooms}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
