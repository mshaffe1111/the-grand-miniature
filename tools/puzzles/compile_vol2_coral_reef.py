#!/usr/bin/env python3
"""
Compile Vol 2 Hero Suite #2 — Hidden Pictures: The Clockwork Coral Reef Bazaar
Emits schema-compliant `public/puzzles/vol2/v2-p02-hidden-pictures.json`, gallery thumb
`public/assets/art/thumbs/v2-p02.webp`, 10-reticle target proof (`qa-vol2-coral-reef-targets.png`),
and 10-panel 2x close-up verification sheet (`qa-vol2-coral-reef-zooms.png`).
"""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw


CORAL_REEF_OBJECTS: list[dict] = [
    {
        "id": "crb01-banana",
        "name": "Banana",
        "x": 0.142,
        "y": 0.185,
        "radius": 0.068,
        "clue": "Curved golden crest arching cleanly atop the upper-left seashell stall awning.",
    },
    {
        "id": "crb02-skeleton-key",
        "name": "Skeleton Key",
        "x": 0.516,
        "y": 0.175,
        "radius": 0.068,
        "clue": "Wrought-brass ornament suspended right beneath the upper-center kelp-lantern crossbeam.",
    },
    {
        "id": "crb03-teacup",
        "name": "Teacup",
        "x": 0.850,
        "y": 0.088,
        "radius": 0.068,
        "clue": "Turned upside-down as the brass finial dome atop the upper-right diving-bell tea kiosk.",
    },
    {
        "id": "crb04-eyeglasses",
        "name": "Eyeglasses",
        "x": 0.140,
        "y": 0.402,
        "radius": 0.072,
        "clue": "Twin round brass rings joined by an arched bridge along the mid-left coral walkway rail.",
    },
    {
        "id": "crb05-pizza-slice",
        "name": "Slice of Pizza",
        "x": 0.318,
        "y": 0.452,
        "radius": 0.065,
        "clue": "Triangular crust-rimmed pennant disguised among the center-left bazaar bunting flags.",
    },
    {
        "id": "crb06-paintbrush",
        "name": "Paintbrush",
        "x": 0.435,
        "y": 0.562,
        "radius": 0.072,
        "clue": "Slanted diagonally right beside the emerald sea-fern fronds next to the brass waterwheel.",
    },
    {
        "id": "crb07-crown",
        "name": "Crown",
        "x": 0.896,
        "y": 0.545,
        "radius": 0.068,
        "clue": "Jagged golden crown ridge crowning the mid-right pearl merchant's canopy.",
    },
    {
        "id": "crb08-umbrella",
        "name": "Umbrella",
        "x": 0.310,
        "y": 0.742,
        "radius": 0.072,
        "clue": "Translucent jellyfish parasol dangling a crisp curved J-handle near the lower-left divers.",
    },
    {
        "id": "crb09-safety-pin",
        "name": "Safety Pin",
        "x": 0.498,
        "y": 0.825,
        "radius": 0.068,
        "clue": "Coiled brass fastener looping around the wooden pier post to moor the sunken barge.",
    },
    {
        "id": "crb10-feather",
        "name": "Quill Feather",
        "x": 0.858,
        "y": 0.842,
        "radius": 0.078,
        "clue": "Ivory-and-amber calligraphic quill plume sweeping upward off the lower-right clockwork seahorse's back.",
    },
]


def main() -> int:
    img_path = Path("public/assets/art/vol2-coral-reef.webp")
    im = Image.open(img_path).convert("RGB")
    w, h = im.size
    assert (w, h) == (1536, 2048), f"Expected 1536x2048, got {(w, h)}"

    # Verify zero pairwise overlaps!
    min_side = min(w, h)
    for i in range(len(CORAL_REEF_OBJECTS)):
        for j in range(i + 1, len(CORAL_REEF_OBJECTS)):
            a, b = CORAL_REEF_OBJECTS[i], CORAL_REEF_OBJECTS[j]
            dist = math.hypot((a["x"] - b["x"]) * w, (a["y"] - b["y"]) * h)
            min_sep = (a["radius"] + b["radius"]) * min_side
            assert dist > min_sep, f"Overlap between {a['id']} and {b['id']}: {dist:.1f} <= {min_sep:.1f}"

    # Export crisp 640x480 gallery thumbnail (center-weighted bazaar arch + waterwheel + divers!)
    thumb_path = Path("public/assets/art/thumbs/v2-p02.webp")
    thumb_path.parent.mkdir(parents=True, exist_ok=True)
    im.crop((0, 320, 1536, 320 + 1152)).resize((640, 480), Image.Resampling.LANCZOS).save(
        thumb_path, format="WEBP", quality=86, method=6
    )

    # Render targets overlay proof
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(ov)
    for idx, o in enumerate(CORAL_REEF_OBJECTS, start=1):
        cx, cy = o["x"] * w, o["y"] * h
        rad = o["radius"] * min_side
        odraw.ellipse([(cx - rad, cy - rad), (cx + rad, cy + rad)], outline=(194, 59, 43, 245), fill=(194, 59, 43, 45), width=4)
        odraw.ellipse([(cx - 4, cy - 4), (cx + 4, cy + 4)], fill=(29, 78, 137, 255))
        odraw.rectangle([(cx - 48, cy - rad - 20), (cx + 88, cy - rad - 2)], fill=(28, 27, 25, 225))
        odraw.text((cx - 42, cy - rad - 17), f"{idx}:{o['name']}", fill=(247, 243, 233, 255))
    targets_out = Path("assets-raw/art/qa-vol2-coral-reef-targets.png")
    Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB").save(targets_out, format="PNG")

    # Render 10-panel 2x close-up verification sheet
    cw, ch = 360, 360
    pad = 12
    sheet = Image.new("RGB", (5 * cw + 6 * pad, 2 * ch + 3 * pad), (28, 27, 25))
    sdraw = ImageDraw.Draw(sheet)
    half = 165
    for idx, o in enumerate(CORAL_REEF_OBJECTS):
        cx, cy = int(round(o["x"] * w)), int(round(o["y"] * h))
        x0 = max(0, min(w - 2 * half, cx - half))
        y0 = max(0, min(h - 2 * half, cy - half))
        patch = im.crop((x0, y0, x0 + 2 * half, y0 + 2 * half)).resize((cw, ch), Image.Resampling.LANCZOS)
        px = pad + (idx % 5) * (cw + pad)
        py = pad + (idx // 5) * (ch + pad)
        sheet.paste(patch, (px, py))
        sdraw.rectangle([(px + 6, py + 6), (px + 240, py + 28)], fill=(28, 27, 25))
        sdraw.text((px + 12, py + 11), f"{idx + 1}. {o['name']} ({o['id']})", fill=(247, 243, 233))
    zooms_out = Path("assets-raw/art/qa-vol2-coral-reef-zooms.png")
    sheet.save(zooms_out, format="PNG", optimize=True)

    # Emit canonical HiddenPicturesData JSON
    payload = {
        "id": "v2-p02-hidden-pictures",
        "kind": "hidden-pictures",
        "title": "The Clockwork Coral Reef Bazaar",
        "prompt": "Ten everyday objects hide organically inside the underwater brass bazaar—pinch-zoom to spot them all!",
        "imageUrl": "./assets/art/vol2-coral-reef.webp",
        "imageWidth": w,
        "imageHeight": h,
        "objects": CORAL_REEF_OBJECTS,
    }
    out_json = Path("public/puzzles/vol2/v2-p02-hidden-pictures.json")
    out_json.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    # Lock SHA-256 digests in PROTECTED_ASSETS.json
    prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
    prot = json.loads(prot_path.read_text(encoding="utf-8"))
    for rel in [
        "assets-raw/art/vol2-coral-reef.png",
        "public/assets/art/vol2-coral-reef.webp",
        "public/assets/art/thumbs/v2-p02.webp",
    ]:
        p = Path(rel)
        if p.exists():
            prot["assets"][rel] = hashlib.sha256(p.read_bytes()).hexdigest()
    prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")

    print(
        f"[PASS] Vol 2 Coral Reef Bazaar Hidden Pictures certified: 10 non-overlapping objects, "
        f"webp={img_path.stat().st_size/1024:.1f}KB, thumb={thumb_path.stat().st_size/1024:.1f}KB"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
