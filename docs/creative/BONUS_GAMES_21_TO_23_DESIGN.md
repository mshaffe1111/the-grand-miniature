# BONUS PUZZLE GAMES #21–#23 — EXECUTIVE GAME DESIGN & KINESTHETICS SPEC

> **Mandate:** Expand ***THE GRAND MINIATURE***'s canonical 20-game repertoire with **3 unforgettable adult bonus puzzle games** for Sprint 3+ (`#21 Clockwork Bridges`, `#22 Gilded Calcudoku`, `#23 Lantern Gallery`).
> **Non-Negotiable Laws:** Adult-First *NYT Games × Nikoli × New Yorker* depth (zero toddler fillers), **Mobile Portrait (`390×844` / `360×660`) FIRST** (zero native OS keyboard popups, `>= 44×44px` tap targets), frameless print-folio aesthetic (`#F7F3E9` cotton rag + `#1C1B19` Press Charcoal + locked Jewel Gouache), and **100% deterministic Python uniqueness proofs** for every seeded puzzle (`content/shared/bonus-games-seed.json`).

---

## 1. RULE-OF-5 ANTI-ANCHORING SELECTION (CHOOSING GAME #23)

Before committing to Game #23 alongside **#21 *Clockwork Bridges*** (Graph-Network Dragging) and **#22 *Gilded Calcudoku*** (Arithmetic Latin-Square Deduction), we evaluated **five genuinely distinct adult puzzle candidates** strictly on `390×844` portrait ergonomics, `0.5`-second visual affordance, and mental-muscle contrast against Games #1–#22:

| Candidate | Core Mechanic | Verdict | Ruthless Studio Critique |
| :--- | :--- | :---: | :--- |
| **A. Pocket Kakuro** (*Cross-Sums*) | Diagonal split sum-clues (`17\8`) across intersecting runs | **REJECTED** | Diagonal half-triangle clues squeeze legibility hard at `360–390px` portrait, AND stacking a second arithmetic-digit keypad puzzle right behind #22 *Gilded Calcudoku* creates immediate genre fatigue. |
| **B. Brass Filigree Loop** (*Slitherlink*) | Trace closed edge loop around `0–3` numbered cells | **REJECTED** | Strong adult puzzle, but tapping thin inter-cell borders causes high fat-finger error rates on phones unless grid shrinks to tiny `4×4` boards, and path-tracing overlaps with #20 *Maze & Zip*. |
| **C. Lantern Gallery** (*Brass Akari / Light Up*) | Tap open floor squares to light Tiffany lamps without line-of-sight glare, matching `0–4` pillar counts | **WINNER (#23)** | **Instant `0.5s` tactile magic!** Zero keypad needed; `7×7` / `8×8` cells hold generous `44–50px` square targets; tapping a tile floods entire corridors with luminous Sunburst Gold (`#F0B841`) Tiffany light; pure optical constraint propagation totally distinct from #1–#22! |
| **D. Bell-Tower Skylines** (*Skyscrapers*) | `1–N` Latin square constrained by outer visibility counts | **REJECTED** | Creates a *third* Latin-square keypad puzzle alongside Sudoku (#14) and Calcudoku (#22); edge headers shrink board cells. |
| **E. Ink Islands** (*Nurikabe*) | Shade connected sea around numbered islands with zero `2×2` pools | **REJECTED** | Four simultaneous global rules (`island count`, `non-touching islands`, `connected sea`, `no 2×2 pools`) fight our crisp 3-step `<= 14`-word `?` Field Guide law. |

**Resulting Sprint 3+ Tactile Trio:**
- **#21 *Clockwork Bridges*** (`clockwork-bridges`) → **Spatial Graph Connectivity** (direct drag-to-link, zero keypad).
- **#22 *Gilded Calcudoku*** (`gilded-calcudoku`) → **Arithmetic Latin-Square Deduction** (custom ivory `1–6` thumb pad + Graphite Mode, zero OS keyboard).
- **#23 *Lantern Gallery*** (`lantern-gallery`) → **Optical Line-of-Sight Illumination** (direct tap-to-light, zero keypad).

---

## 2. GAME #21 — *CLOCKWORK BRIDGES* (BRASS *HASHIWOKAKERO*)

### Player Experience Goal (First 3 Seconds)
The player sees gleaming engraved brass gear-hubs stamped with bold numerals (`1–8`) anchored on cream drafting parchment. Sliding a thumb between any two aligned gears snaps a rigid brass tie-rod straight into place with a metallic *click-clack*; dragging again doubles the strut into twin parallel rails; a third drag clears it. Once a gear's exact spoke count is met, its rim glows **Emerald Wing (`#266541`)**—and when the final strut unifies the whole grid, every gear rotates one crisp detent together!

### Tactile Mobile Controls (`390×844` Portrait -> Landscape -> PC)
- **Primary Gesture (`direct-grid`, zero keypad):**
  1. **Drag-to-Link:** Press on any gear-hub and flick/drag orthogonally toward an aligned neighbor hub (`1` strut → `2` struts → `0` clear). Magnetic snap activates past `30%` of cell pitch so short thumb flicks feel effortless.
  2. **Tap-Corridor Fallback:** Tapping directly on the empty open track between two aligned gears cycles `0 → 1 → 2 → 0` for effortless one-handed play.
- **Visual Clarity & Ergonomics:**
  - `7×7` (`medium`) yields `>= 48px` hub pitch on `390px` portrait; `8×8` (`spicy`) yields `>= 44px` hub pitch with safe-area padding.
  - **Live Error Telegraphing (Never Silent):** Attempting to draw across an existing perpendicular strut gives a gentle brass *tink* bounce + dashed crimson highlight (`#C23B2B`) showing the blocking rod. Over-filling a gear (`count > target`) tints its numeral crimson immediately.
  - **Connected-Island Check:** If every gear's number is satisfied yet two separate clockwork sub-clusters exist, pulse the smaller isolated cluster softly in **Apricot Lantern (`#E8833A`)** with a margin nudge (*"Every spoke matches, yet two gear clusters drift apart."*).

### Adult Difficulty Progression
- **Breezy / Warm-up (`6×6`, `9–10` gears):** Corner `4`s, edge `6`s, and clean single-step cascades.
- **Medium (`7×7`, `12` gears — Seed `cb-01-escapement`):** `14` bridges across `3` real cycles and `3` crossing intersections; forces anti-isolated-pair deduction (`2=2` trap avoidance).
- **Spicy (`8×8`, `16` gears — Seed `cb-02-pendulum`):** `18` bridges, `4` crossing corridors, `7` double struts; demands deep crossing-elimination + global connectivity planning.

### Pre-Mortem Failure Guards (Gary Klein Check)
1. **Risk: Accidental Diagonal Drags Triggering Wrong Neighbor.** → *Guard:* Enforce strict `±25°` cardinal cone snap + clear ghost preview rod before pointer release.
2. **Risk: Unclear Single vs. Double Strut Contrast on Small Phones.** → *Guard:* Single strut = centered `3px` Burnished Brass bar (`#8F5E1E`); Double strut = twin crisp `2.5px` parallel Press Charcoal + Gold rails separated by `6px` clear parchment gap.
3. **Risk: Accidental Tree-Only Easy Puzzles.** → *Guard:* Generator hard-gate enforces `bridges >= islands + 2` (guaranteed cycles) and `solutionCount === 1` via exhaustive backtracking solver.

---

## 3. GAME #22 — *GILDED CALCUDOKU* (BRASS-CAGED *KENKEN*)

### Player Experience Goal (First 3 Seconds)
A crisp archival Latin square partitioned by unmistakable thick **Burnished Brass (`#8F5E1E`)** and **Press Charcoal (`#1C1B19`)** double-ruled cage walls, with sharp upper-left operation stamps (`12×`, `2÷`, `1−`, `9+`) set in high-contrast ink. Every filled cage whispers a tiny brass tally chime when its math checks out, delivering the cleanest "aha!" blend of Sudoku elimination and rapid mental arithmetic in the folio.

### Tactile Mobile Controls (`390×844` Portrait -> Landscape -> PC)
- **Zero OS Keyboard (`custom-1-9` slim thumb tray):**
  - Custom `1–5` (on `5×5`) or `1–6` (on `6×6`) letterpress digit tray docked cleanly in the bottom thumb zone (`>= 48×48px` keys), paired with **Graphite Mode (Pencil Candidates)**, **Erase**, and **Undo**.
  - Landscape (`844×390`) & PC: Square board anchored left/center (`65%` width), custom thumb keypad docked cleanly in the right open margin with full physical `1–6` + arrow keyboard support on desktop.
- **Readability & Anti-Clutter Law:**
  - `5×5` (`medium`) = `64px` square cells; `6×6` (`spicy`) = `54px` square cells on `390px` portrait.
  - Cage labels pinned strictly top-left (`11–12px` bold tabular numerals, `>= 8:1` contrast) while player digits sit generously centered (`24px` Fraunces/serif) and pencil candidates occupy a tidy bottom-right `2×3` micro-grid so labels NEVER collide with digits!
  - **Cage-Check Assist:** Completed cages with wrong arithmetic glow subtly in muted Ruby Escapement (`#C23B2B` hairline) without spoiling the answer (strictly honoring our Permanent No-Spoiler-On-Loss Law!).

### Adult Difficulty Progression
- **Medium (`5×5`, `1–5` — Seed `gc-01-brass-ledger`):** `11` cages covering all four operations (`+`, `−`, `×`, `÷`), `1` welcoming `=2` brass anchor, mental-math ceiling `<= 12×`.
- **Spicy (`6×6`, `1–6` — Seed `gc-02-royal-mint`):** `16` cages, **`0` given singletons** (zero freebies!), full `+ − × ÷` repertoire including prime-factor anchor cages (`30×`, `36×`, `18×`, `6÷`, `4÷`) with clean mental-math ceiling `<= 36×` (no ugly `720×` calculator bloat!).

### Pre-Mortem Failure Guards
1. **Risk: Cage Walls Visually Confused With Internal Cell Hairlines.** → *Guard:* Internal cage cell seams use `1px` dashed `#C7BAA2` hairline; outer cage walls use thick `3.5px` solid `#1C1B19` inked border with a subtle warm inner brass tint strip (`#F0B841` at `8%` opacity) on the selected cage.
2. **Risk: Ambiguous Subtraction / Division Order.** → *Guard:* Field Guide & tooltip clearly state `−` and `÷` are order-independent on 2-cell cages (`|a−b|` and `max/min`, always exact integers).
3. **Risk: Calculator-Ugly Products (`240×`, `432×`).** → *Guard:* Generator hard-caps max product at `60` (`5×5`) and `120` (`6×6`), verified unique (`solutionCount === 1`).

---

## 4. GAME #23 — *LANTERN GALLERY* (BRASS *AKARI* / LIGHT UP)

### Player Experience Goal (First 3 Seconds)
The player looks down into a darkened brass-walled watch-gallery floor punctuated by solid charcoal pillars stamped with bold gold numerals (`0–4`) and silent unnumbered stone piers (`#`). One tap on any open parchment square ignites a glowing **Sunburst Gold (`#F0B841`)** Tiffany lantern—instantly washing its entire unobstructed row and column in warm translucent skylight amber (`#F0B841` at `28%` opacity) with a crisp glass-lantern *snick*! Solving the board literally illuminates a dark museum floor pane by pane until the whole rotunda blazes warm gold.

### Tactile Mobile Controls (`390×844` Portrait -> Landscape -> PC)
- **Primary Gesture (`direct-grid`, zero keypad):**
  - **1-Tap Cycle:** `Empty` → `Tiffany Brass Lantern` → `Graphite × (Known Dark)` → `Empty`.
  - **Optional Fast-Mark Toggle (Bottom Ribbon):** Single pill-free brass toggle switching default tap between **Lamp** and **Dark ×** (or long-press any square to drop a Graphite `×` directly, mirroring our beloved *Queens* ergonomics!).
- **Immediate Optical Feedback:**
  - **Zero-Glare Conflict:** If two lanterns share an unobstructed row or column, BOTH lanterns pulse **Ruby Escapement (`#C23B2B`)** with a crisp crimson laser-beam hairline connecting them so the clash is readable in `0.2s`—zero mystery!
  - **Pillar Satisfaction:** Numbered pillars start crisp warm ivory (`#F7F3E9`) on dark charcoal (`#1C1B19`); when exact adjacent lamp count is met, the numeral shifts to luminous **Sunburst Gold (`#F0B841`)**; if exceeded, it shifts **Ruby Escapement (`#C23B2B`)**.
  - **Unlit Counter:** Clean minimalist corner tally (`14 DARK LEFT`) drops to `0` on solve—eliminating frustrating "which tiny square did I miss?" hunts!

### Adult Difficulty Progression
- **Medium (`7×7` — Seed `lg-01-cloister`):** `12` pillars (`6` numbered `0/1/2/2/3/3` + `6` unnumbered `#`), `10` Tiffany lanterns (`48px` square cells on `390px` portrait). Teaches `0`-exclusion, `3`-corner locks, and first sole-illuminator deductions.
- **Spicy (`8×8` — Seed `lg-02-cathedral`):** `16` pillars (**only `6` numbered `0/1/2/3/3/3` + `10` unnumbered `#`!**), `13` Tiffany lanterns (`44px` square cells on `390px` portrait). Genuine *Nikoli* adult magic: players must deduce dark corridors through indirect diagonal-exclusion and sole-illuminator chains with zero guesswork!

### Pre-Mortem Failure Guards
1. **Risk: Players Confuse "Lit Square" With "Can Place Lantern Here".** → *Guard:* Already-lit corridors display a warm golden tint (`#F0B841` @ `26%`) and subtly resist accidental glare (if a player taps an already-lit square expecting to mark it dark, smart-assist defaults straight to Graphite `×` instead of triggering an instant glare error unless they explicitly confirm!).
2. **Risk: Unnumbered `#` Pillars Look Like Missing Numbers / Glitches.** → *Guard:* Render unnumbered pillars with a clean etched brass rosette ornament inside `#1C1B19` stone so they look intentionally architectural rather than blank!
3. **Risk: Colorblind Ambiguity Between Unlit Parchment and Lit Amber.** → *Guard:* Pair warm Sunburst Gold illumination with subtle diagonal engraved sun-ray hatching at `10%` opacity + explicit `DARK LEFT` counter so lit vs. unlit states stay 100% distinct in monochrome.

---

## 5. DETERMINISTIC SOLVER PROOF SUMMARY (`content/shared/bonus-games-seed.json`)

Every seeded starter puzzle in `content/shared/bonus-games-seed.json` has been exhaustively verified via independent Python backtracking solvers (`solutionCount === 1`, zero ambiguities, zero violations):

| Game | Seed ID | Difficulty | Geometry | Mathematical Uniqueness Proof Summary |
| :--- | :--- | :---: | :---: | :--- |
| **#21 Clockwork Bridges** | `cb-01-escapement` | `medium` | `7×7`, `12` gears | `14` bridges (`6` double, `3` cycles, `3` crossing lanes), 1 connected component, `solutionCount === 1` |
| **#21 Clockwork Bridges** | `cb-02-pendulum` | `spicy` | `8×8`, `16` gears | `18` bridges (`7` double, `3` cycles, `4` crossing lanes), 1 connected component, `solutionCount === 1` |
| **#22 Gilded Calcudoku** | `gc-01-brass-ledger` | `medium` | `5×5`, `11` cages | `1` anchor (`=2`), all 4 ops (`+ − × ÷`), max product `12`, Latin + cage `solutionCount === 1` |
| **#22 Gilded Calcudoku** | `gc-02-royal-mint` | `spicy` | `6×6`, `16` cages | **`0` singletons**, all 4 ops (`+ − × ÷`), max product `36`, Latin + cage `solutionCount === 1` |
| **#23 Lantern Gallery** | `lg-01-cloister` | `medium` | `7×7`, `12` pillars | `6` numbered (`0/1/2/2/3/3`) + `6` `#`, `10` lamps, `100%` lit, `0` glare, `solutionCount === 1` |
| **#23 Lantern Gallery** | `lg-02-cathedral` | `spicy` | `8×8`, `16` pillars | `6` numbered (`0/1/2/3/3/3`) + `10` `#`, `13` lamps, `100%` lit, `0` glare, `solutionCount === 1` |
