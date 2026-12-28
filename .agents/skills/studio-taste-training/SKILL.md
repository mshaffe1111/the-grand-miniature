---
name: studio-taste-training
description: >-
  Mandatory Acceptable vs. Unacceptable Studio Taste, Ultra-HD Art Craft, and Anti-Slop
  Training Bible for Classic Puzzles. Every director and auditor MUST read, internalize,
  and pass the Screenshot Test before shipping any concept, illustration, UI, or puzzle.
---

# STUDIO TASTE & ANTI-SLOP TRAINING BIBLE (ACCEPTABLE vs. UNACCEPTABLE)

> **OFFICIAL USER-APPROVED GOLDEN BENCHMARKS (MANDATORY VISUAL BAR):**
> 1. **`.agents/skills/studio-taste-training/GOLDEN_BENCHMARK_COVER.png`** (*THE GRAND MINIATURE — Inside the Brass Pocket Watch*, `1536×2048` — Hero Storybook Illustration Bar)
> 2. **`.agents/skills/studio-taste-training/GOLDEN_BENCHMARK_MOTH.png`** (*The Clockwork Sun-Moth* — Alphonse Mucha × Louis Comfort Tiffany Pointed-Arch Stained-Glass Cathedral Window, `1536×2048` — Puzzle Art & Craft Elevation Bar)
> **PERMANENT STUDIO LEARNING LESSON (USER-REINFORCED):** Why did *The Clockwork Sun-Moth* earn explicit User praise as *"the type of learning everybody should be doing"*? Because the Art Director **SELF-REJECTED** its first plain-floating butterfly draft under the Screenshot Test instead of settling for "neat/acceptable," and rebuilt an ordinary coloring worksheet into a luminous, museum-grade **Alphonse Mucha × Tiffany stained-glass cathedral window** with burnished-brass framing, crisp symmetrical jewel panes, zero blurry blotches, zero slivers, and zero color misassignments.
> **ZERO COOKIE-CUTTER TEMPLATE RECYCLING LAW (HARD VETO):** Never repeat the same framing crutch (e.g. arched stained-glass windows + radiating sunbeam wedges) across multiple coloring or visual pages! `GOLDEN_BENCHMARK_MOTH.png` sets the **CRAFT BAR**—not a template to clone. Every single coloring page MUST have its own unmistakable silhouette, composition, and artistic craft tradition (e.g. *Johanna Basford × Jules Verne* sweeping ink-engraving sky voyage, *Ernst Haeckel* deep-sea naturalist plate, *cutaway architectural diorama*, *botanical wreath*, *aerial canal map*).
> **RULE FOR EVERY DIRECTOR (ART, UI, MECHANICS, WRITING, RED-TEAM):** Never settle for Draft #1 if it looks merely "clean" or "ordinary," and never recycle a framing template from another page. Self-reject ordinary or derivative drafts on sight, compare side-by-side against `GOLDEN_BENCHMARK_COVER.png` and `GOLDEN_BENCHMARK_MOTH.png` via `read_file`, and **make the ordinary special**. Anything noticeably below this bar is **REJECTED ON SIGHT**.

> **#1 INSTANT-REJECTION PET PEEVE (USER'S EXACT WORDS):**
> **"NO BORING, BLAND, LIFELESS PICTURES! NO 'GUY SITTING ON A CHAIR'! NO CHEAP SANITIZED BALLOON GOING UP IN THE AIR FOR HANGMAN!"**
> Every single illustration MUST burst with **action, outrageous personality, expressive characters, visual comedy, and Ultra-HD spectacle**. If a scene is static, polite, dull, or swaps a classic game mechanic for a bizarrely bland sanitized substitute, **REJECT IT ON SIGHT.**

> **ZERO TOLERANCE LAW:** The User and the Independent Real-Time Play Tester judge every screen, illustration, clue, and interaction against this exact standard. Passing `tsc` and Playwright is ONLY the baseline engineering floor — shipping boring stock-looking art, bubbles, blocks, blotches, or generic AI themes is an immediate FAILURE.

---

## 1. THE FIVE NON-NEGOTIABLE VIBE & ART LAWS

1. **ONE UNIFIED, UNMISTAKABLE VIBE THROUGHOUT THE ENTIRE GAME:**
   - Every screen — Cover, Table of Contents, Crossword, Wordle, What's Wrong?, Dot-to-Dot, Coloring, Nonogram, Word Search, Hangman, Connections, Rebus, Murdle, Keepsake, and Audio — must feel unmistakably crafted inside **ONE signature creative world**.
   - Never pair an ornate Cover with sterile black-and-white worksheets or generic app chrome.
2. **BESPOKE, FUN, CREATIVE IDEAS — ZERO STOCK PICTURES:**
   - We design **our own** original, imaginative, memorable scenes, worlds, characters, and visual gags.
   - If a scene looks like something you'd find on page 1 of a stock illustration site or Pinterest "cozy aesthetic" search, **KILL IT IMMEDIATELY**.
3. **ZERO BUBBLES · ZERO BLOCKS · ZERO BLOTCHES (HARD VISUAL BAN):**
   - **NO BUBBLES:** No cartoon speech bubbles, no blobby pill/bubble badges cluttering screens, no bubbly glossy shapes, no generic floating rounded-pill SaaS chips.
   - **NO BLOCKS:** No stacked rectangular card grids, no boxy frames choking illustrations, no flat lifeless solid-color rectangles, no generic SaaS block-soup layouts.
   - **NO BLOTCHES:** No muddy blurred watercolor blotches, no sloppy smeared patches, no crude procedural ovals/splashes/shapes drawn on top of artwork, no faint unintended box seams.
4. **STUNNING ULTRA-HD ARTWORK — USE REAL TOOLS, NEVER CANVAS/PROCEDURAL "BUBBLE PEOPLE":**
   - **STRICTLY BANNED:** Drawing characters, props, "bubble people", cartoon holes, ropes, or scenes procedurally with HTML5 Canvas/SVG primitives or Python `ImageDraw`.
   - **REQUIRED:** Use **Nano Banana (`image-generator`)** to its full **Ultra-HD** ceiling for EVERY illustration, character, cover, and visual puzzle (`>= 1536×2048` portrait / `>= 1600×1200` 4:3 masters — rich lighting, depth, expressive hilarious acting, vibrant color, intricate storytelling). Use **Python (`Pillow`/`scikit-image`/`rembg`)** strictly for precision masking, watertight coloring segmentation, alpha cutouts, coordinate verification, and math solvers — NEVER for faking art!
5. **THE MANDATORY "SCREENSHOT TEST" GATE (APPLIES TO EVERY DIRECTOR & RED-TEAM):**
   - Before submitting or approving ANY art plate, UI screen, or puzzle concept, answer honestly:
     > *"Would a stranger scrolling on their phone stop cold and screenshot this to text a friend because it looks stunning and unlike every other puzzle game — OR does it look like clean stock clip-art from a generic template pack?"*
   - If the answer is *"it looks neat/clean like stock clip-art"*, **IT FAILS. REDESIGN IT BEFORE SUBMITTING.**

---

## 2. OUR OWN HALL OF SHAME — EXPLICITLY REJECTED AS UNACCEPTABLE

Never repeat ANY of these stock-AI failures from our first draft:

| Category | UNACCEPTABLE (Instant Rejection) | ACCEPTABLE (The Studio Bar) |
| :--- | :--- | :--- |
| **Cover & Subjects** | Sleeping cat on windowsill with coffee mug & notebook; generic quiet library; symmetrical clip-art greenhouse flowers; plain red-and-white striped hot-air balloon on an empty green hill; generic New England lighthouse pier or woodland campfire. | Original, imaginative, story-packed, joyful worlds & characters you've NEVER seen in a stock pack — rich with playful personality, visual wit, and bespoke art direction unique to THIS game. |
| **Illustration Craft** | Flat smooth vector clip-art shading; low-res blurry plates; muddy watercolor blotches; procedural black/brown ovals or straight sticks pasted onto paintings; balloon/character crowns clipped by frame borders; garbled AI text. | Ultra-HD, gallery-worthy, cohesive art direction with rich lighting, atmospheric depth, razor-sharp clean linework/rendering, crisp zero-clip framing, and zero rendered text glitches. |
| **UI & Layout Craft** | Stacked rectangular blocks/cards; blobby speech bubbles & pill-chip clutter; sterile black-and-white worksheets; heavy dark boxes choking artwork; visible image seams; clipped text (`.slice()`); hidden buttons/pencils; `<44px` mobile taps. | Sculpted, frameless, editorial/storybook composition; clean hairline ink rules & bespoke ornamental dividers; full-bleed visual breathing room; rich harmonious color identity across every puzzle; effortless mobile thumb ergonomics. |
| **Puzzle Writing & Humor** | Generic *"Kitchen-Table Edition"* filler; LLM crutch words (*delve, tapestry, beacon, testament, crucial, vibrant, whimsical*); Mad-Lib clues; repeated clue words; answer leaks (`tie-dye` for `DYE`); swallowed hints. | Sharp, playful, genuinely funny human voice; surprising visual sight-gags; deducible "Aha!" clues; cohesive issue-wide personality that makes players smile out loud. |
| **Red-Team Auditing** | Giving stock clip-art a `"10/10 PASS"` just because `tsc`, `jsonschema`, and Playwright passed! | Treating technical hygiene (`tsc`/Playwright/solvers) as ONLY the minimum floor — and **FAILING** any build that fails Originality, Ultra-HD sharpness, Zero Bubbles/Blocks/Blotches, or the Screenshot Test! |

---

## 3. CALIBRATION CHECKLIST (RUN BEFORE EVERY SUBMISSION)

1. **Stock Check:** Could this scene/visual appear on page 1 of a stock clip-art website? *(Must be **NO**.)*
2. **BBB Check:** Are there ANY bubbles, boxy blocks, or muddy blotches anywhere on screen? *(Must be **ZERO**.)*
3. **Ultra-HD Check:** Is the art rendered at crisp Ultra-HD Retina clarity with genuine depth, lighting, and zero procedural paste-ons or border clips? *(Must be **YES**.)*
4. **Unified Vibe Check:** Does this page unmistakably belong to the exact same cohesive, joyful, one-of-a-kind world as the Cover? *(Must be **YES**.)*
5. **Screenshot Test:** Would a player screenshot this and show a friend? *(Must be **YES**.)*
