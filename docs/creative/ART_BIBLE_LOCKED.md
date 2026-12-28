# ART BIBLE LOCKED — *FOLDED BACK* (SPRINT 1 VERTICAL SLICE)

**Owner:** Puzzle Writer Director (Creative & Art Direction)  
**Primary Consumer:** Python Director (Nano Banana + Pillow / `scikit-image` / `rembg` Art Pipeline)  
**Status:** LOCKED FOR SPRINT 1 — Unified with UI Director's WCAG-AA Print Token Spec  

---

## 1. Studio Visual School
**Warm Franco-Belgian *Ligne Claire* × Mid-Century Editorial Gouache** (*The New Yorker* × *Tintin* × Classic *Games Magazine* Spot Ink).  
Every illustrated asset—**Front Cover, *What's Wrong?*, Dot-to-Dot Ink Plates, Coloring Plates, and Rubber Stamps**—must look drawn by one cohesive print shop on real cotton-rag paper.

---

## 2. Locked WCAG-AA Paper & Ink Palette
Use these exact hex tokens across every prompt, color-grading pass, swatch tray, and UI chrome element. Never use harsh digital `#000000` or sterile `#FFFFFF`.

| Token | Hex | Contrast Rule & Visual Role |
| :--- | :---: | :--- |
| **Cotton Rag Paper** | `#F7F3E9` | Primary page stock; add subtle `2%–3%` uncoated paper tooth |
| **Heavy Centerfold Stock** | `#EDE6D6` | Drawing plates, folded spine margins, swatch trays, card backs |
| **Press Charcoal** | `#1C1B19` | All primary *Ligne Claire* outlines, puzzle grids, body ink |
| **Editor's Vermilion** | `#C23B2B` | Rubber completion stamps, grease-pencil circles, key accents (`#F7F3E9` text on fill) |
| **Press Cobalt** | `#1D4E89` | Word-section ink, pen-mode letters, high-contrast scene props (`#F7F3E9` text on fill) |
| **Press Green** | `#266541` | Foliage accents, solved ticks, Wordle correct tiles (`#F7F3E9` text on fill) |
| **Press Ochre** | `#D49A2A` | Highlighters, warm sunlit washes, present tiles (**MUST pair with dark `#1C1B19` text for WCAG-AA—NEVER white text!**) |

---

## 3. Uniform *Ligne Claire* Linework & Pipeline Specs
- **Stroke Discipline:** Crisp monoline nib outlines in Press Charcoal (`#1C1B19`): `2.5px–3.5px` optical stroke at 1x mobile display for primary silhouettes; `1.5px` for secondary interior details (wood grain, leaf veins, collar stitching).
- **Coloring & Dot-to-Dot Pure Ink Plates:**
  - Generate pure monochrome `#1C1B19` closed contours on `#F7F3E9`—**zero gray shading, zero cross-hatching, zero broken perimeter gaps**.
  - Target `28–40` generously sized closed regions (`>= 400px²` at 1x before zoom) so flood-fill never leaks and mobile taps never hit microscopic slivers.
  - Python extracts transparent RGBA ink overlay so runtime coloring renders pigment **underneath** the ink via Multiply blend mode.
- **Rubber Stamps & Grease-Pencil Marks:**
  - Stamps (`SOLVED`, `INK COMPLETE`) use carved rubber edges at `86%–90%` opacity with faint paper-fiber knockouts and organic `±2°–4°` hand-stamped rotation.
  - *What's Wrong?* discoveries animate a hand-drawn vermilion grease-pencil loop (`#C23B2B`) cleanly around the target bounding box.

---

## 4. Red-Team Guardrails (`GX-10` — Zero Text & High-Contrast Targets)
1. **ZERO English Text / Numerals Inside Generated Illustrations:** Never prompt signs (`"RETURNS"`, `"QUIET"`), readable book titles, spine letters, or clock numbers—eliminates garbled AI typography 100%. Use simple geometric dots/ticks on clocks and clean color-blocked book spines.
2. **High-Contrast Silhouette Separation (Mobile `390×844` First):** Place every *What's Wrong?* target in its own non-overlapping octant zone (`>= 5%` frame width at 1x) against a contrasting backdrop (e.g., white sheep on **Press Cobalt `#1D4E89`** armchair; **sunshine-yellow rain boots** between dark cobalt/pine books; gleaming silver fork & knife against a large clean `#F7F3E9` clock dial).
3. **Viewport Orientation Discipline:** *What's Wrong?*, *Dot-to-Dot*, and *Coloring* compose vertically (`3:4`) for full-bleed Portrait + pinch-zoom/offset loupe; future *Spot the Difference* pairs use `16:10` plates stacking Top-vs-Bottom in Portrait and Side-by-Side in Landscape/PC.

---

## 5. Nano Banana Prompt Anchors & Anti-Slop Blacklist
- **Positive Style Anchor:**
  > `Mid-century editorial book illustration in crisp Franco-Belgian ligne claire ink and flat matte gouache wash, uniform Press Charcoal outlines (#1C1B19), warm uncoated cotton-rag paper (#F7F3E9), restrained print palette (Press Cobalt #1D4E89, Press Green #266541, Editor's Vermilion #C23B2B, Press Ochre #D49A2A), clear readable silhouettes, flat even daylight, zero English text or numerals, zero 3D gloss.`
- **Mandatory Negative Blacklist:**
  > `text, words, letters, signs, labels, numerals, book titles, 3D render, Pixar or Disney glossy plastic shading, neon cyan, purple glow, soft airbrush gradients, photographic bokeh blur, heavy painterly smudge, dark muddy shadows, extra fingers, accidental anatomy distortions, watermark`
