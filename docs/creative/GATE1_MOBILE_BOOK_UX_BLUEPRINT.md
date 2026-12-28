# GATE 1 — CLASSIC PUZZLES MOBILE-FIRST BOOK UX BLUEPRINT

**Author:** UI Director (Book Shell & Mobile-First UI Engineer — Blue Team)  
**Stage:** Gate 1 — Code-Blind Creative Design Room & User Concept Sign-Off  
**Viewport Priority Order:** `1. Mobile Portrait (390×844 / 360×660)` → `2. Mobile Landscape (844×390)` → `3. PC (1280×800+)`  
**Craft North Star:** Classic tactile editorial print (*Penny Dell*, *Games Magazine*, *Monocle*, *Highlights* activity annuals), *NYT Games* thumb-zone ergonomics, and Nintendo physical kinesthetics.

---

## 0. Print Material, Palette & Typography Tokens (Zero SaaS / Zero AI-Slop)

Every screen—Cover, Table of Contents, Puzzle Page, Hint Margin Slip, Settings Sheet, and Solved Stamp Ceremony—is built from one physical print system. Generic dark-mode glassmorphism, neon purple/cyan gradients, `Inter`-everywhere `rounded-xl` card grids, and boxed corner icon bars are permanently banned.

### Paper & Press-Ink Color System (WCAG AA Verified)
| Token | Hex | Material Role | Contrast on `--paper-stock` |
| :--- | :--- | :--- | :--- |
| `--paper-stock` | `#F7F3E9` | Uncoated warm cotton-rag book page | Baseline |
| `--paper-margin` | `#EDE6D6` | Folded page underside, dock tray, TOC margin tint | Surface separation |
| `--paper-keycap` | `#FDFBF6` | Raised letterpress keycaps & tactile tiles | Crisp tactile step |
| `--desk-mat` | `#24302C` | PC desk backdrop (archival green-slate drafting mat) | Frame contrast |
| `--ink-primary` | `#1C1B19` | Dense pressman's carbon ink (grid lines, body, masthead) | **15.4 : 1** (AAA) |
| `--ink-graphite` | `#4A4E54` | Pencil marks, crossed-out clues, secondary labels | **7.4 : 1** (AAA) |
| `--ink-vermilion` | `#C23B2B` | Newsstand red: editorial accents, Solved stamp, Spot-Diff circles | **5.2 : 1** (AA) |
| `--ink-cobalt` | `#1D4E89` | Architect's blue: active cell cursor, focus rings, link accents | **7.7 : 1** (AAA) |
| `--ink-press-green` | `#266541` | Verified word/row fill, completed TOC checkmarks | **6.4 : 1** (AA+) |
| `--wash-highlight` | `#F4E19A` | Soft translucent yellow highlighter wash for active clue/word | Decorative wash under `--ink-primary` |

### Strict 2-Font Editorial System (Zero 3rd Monospace Font)
1. **Display & Print Accent (`Fraunces`, variable `opsz` + `SOFT`):** Cover masthead, puzzle page headers, Table of Contents chapter headings, and distressed `SOLVED!` rubber-stamp graphics. Tight display tracking (`-0.025em` to `-0.04em`).
2. **Grid, Clues & Controls (`IBM Plex Sans` with `font-variant-numeric: tabular-nums`):** Chosen specifically because `1`, `4`, `6`, `7`, `9`, `I`, `l`, `0`, and `O` remain unmistakable at mobile grid sizes without needing a 3rd monospace font.
3. **Strict 3-Size Body Hierarchy (Below Hero/Masthead):**
   - `--text-section`: `18px` (`1.125rem`, semibold) — Section headers, active modal headings.
   - `--text-body`: `15px` (`0.9375rem`, regular/medium) — Clues, TOC entries, primary controls.
   - `--text-compact`: `13px` (`0.8125rem`, medium) — Folio metadata, keycap secondary pips, page numbers. **Hard floor: zero `< 13px` readable UI copy** (only Nonogram micro-counts or Sudoku pencil sub-digits inside zoomable cells may scale down to `10–11px` proportionally).

---

## 1. Three-Viewport Book Anatomy (Exact Pixel Budgets & Safe Zones)

Every vertical and horizontal budget below is mathematically verified to hit **zero unintended scrolling** and **zero clipped controls** on the tightest target screen (`360×660`) first, then scales gracefully upward.

### 1A. Viewport Priority #1: Mobile Portrait (`390×844` Primary & `360×660` Tight Floor)
**Physical Metaphor:** A single crisp printed page from a puzzle book **folded cleanly back in half** for one-handed commuting or couch play. **Zero side-by-side two-page spreads in portrait.**

#### Vertical Budget Breakdown (`height: 100dvh`, zero vertical scroll)
| Region | `360×660` Tight Floor (Browser Chrome / Compact Phone) | `390×844` Primary (PWA: `47px` top + `34px` bottom safe area = `763px` usable) | Notes & Hard Invariants |
| :--- | :---: | :---: | :--- |
| **Safe Area Top** | `env(safe-area-inset-top)` (`0px` on test floor) | `47px` (Dynamic Island / Notch) | Paper stock bleeds seamlessly to `y = 0` behind status bar. |
| **1. Running Folio Bar** | **`44px`** | **`48px`** | Left `TOC` (`44×44`), Center `p. 04 · Sudoku ▾` (`212px+` clear width, zero `...`, taps open Quick Page Ribbon), Right `Hint` (`44×44`) + `More` (`44×44`). Subtle `1px` double hairline book rule below. |
| **2. Context Strip** *(Conditional)* | **`0px`** (Sudoku/Art/Maze) or **`48px`** (Crossword Active Clue / Spot-Diff Progress) | **`0px`** or **`52px`** | Crossword: `◄` (`44px`) \| 2-line wrapping clue (`14–15px`, up to 72 chars, tap to expand if longer) \| `►` (`44px`). |
| **3. Active Puzzle Stage** *(Hero Surface, `flex: 1 1 0; min-height: 0`)* | **Crossword:** `396px × 344px`<br>**Sudoku:** `336px × 336px` square (`+104px` breathing margin)<br>**Nonogram/Queens:** `536px × 344px`<br>**Spot the Diff:** `2 × 274px` stacked plates (`+6px` divider)<br>**Coloring:** `476px × 348px`<br>**Hidden/Dot/Maze:** `516px × 348px` | **Crossword:** `475px × 370px`<br>**Sudoku:** `366px × 366px` square (`+175px` breathing margin)<br>**Nonogram/Queens:** `635px × 370px`<br>**Spot the Diff:** `2 × 325px` stacked plates (`+8px` divider)<br>**Coloring:** `575px × 374px`<br>**Hidden/Dot/Maze:** `615px × 374px` | Minimum `8–12px` left/right paper margin (`16px` on drag puzzles to stay clear of iOS left-edge swipe-back!). Top-right corner holds subtle `44×44px` **Dog-Ear Bookmark** fold target. |
| **4. Bottom Thumb-Zone Dock** | **QWERTY (3 rows):** `160px`<br>**Sudoku Pad (Tools + 2×5):** `152px`<br>**Logic Stamp Dock:** `64px`<br>**Coloring Pencil Tray:** `120px`<br>**Art/Hidden Strip:** `84px` | **QWERTY (3 rows):** `172px`<br>**Sudoku Pad (Tools + 2×5):** `164px`<br>**Logic Stamp Dock:** `72px`<br>**Coloring Pencil Tray:** `132px`<br>**Art/Hidden Strip:** `92px` | Flush to bottom safe area; paper-margin background `#EDE6D6` separated by crisp `1px` ink rule. Zero OS keyboard popups. |
| **Safe Area Bottom** | `env(safe-area-inset-bottom)` (`0px` on test floor) | `34px` (Home Indicator) | Dock background extends smoothly into bottom safe area so there is no awkward white/black chin. |
| **Total Height Check** | `44 + 48 + 396 + 160 + 12 (pad) = 660px` (Exact `0px` overflow) | `47 + 48 + 52 + 475 + 172 + 16 + 34 = 844px` (Exact `0px` overflow) | **Guaranteed `scrollHeight <= innerHeight`.** |

#### Mobile Portrait ASCII Wireframes (`390×844` / `360×660`)
```text
┌──────────────────────────────┐  ┌──────────────────────────────┐
│ [≡]  p. 04 · Crossword ▾ [?][⋮]│  │ [≡]  p. 11 · Spot Diff ▾ [?][⋮]│  <- 44-48px Running Folio
├──────────────────────────────┤  ├──────────────────────────────┤
│ [◄] 14A: Folded paper crane  │  │  Found: ● ● ○ ○ ○  (2/5) [1×]│  <- 40-52px Context Strip
│     art form (7)         [►] │  ├──────────────────────────────┤
├──────────────────────────────┤  │ ┌──────────────────────────┐ │
│   ┌──┬──┬──┬──┬──┬──┬──┐  ⌜  │  │ │     PLATE A (Original)   │ │  <- 49% Stage Height
│   │O │R │I │G │A │M │I │ (ear)│  │ │   Synchronized Pan/Zoom  │ │     (~274-325px)
│   ├──┼──┼──┼──┼──┼──┼──┤     │  │ └──────────────────────────┘ │
│   │  │  │■ │  │  │  │  │     │  │ ═══════════ A / B ══════════ │  <- 6px Ink Rule
│   └──┴──┴──┴──┴──┴──┴──┘     │  │ ┌──────────────────────────┐ │
│   Active Puzzle Stage        │  │ │     PLATE B (Altered)    │ │  <- 49% Stage Height
│   (396-475px clear height)   │  │ │   Tap either plate!      │ │     (~274-325px)
├──────────────────────────────┤  │ └──────────────────────────┘ │
│ [Q][W][E][R][T][Y][U][I][O][P]│  └──────────────────────────────┘
│  [A][S][D][F][G][H][J][K][L] │    (No bottom keyboard needed!
│ [⇄] [Z][X][C][V][B][N][M] [⌫]│     Full height given to art!)
└──────────────────────────────┘
  <- 160-172px Paper QWERTY Dock
```

---

### 1B. Viewport Priority #2: Mobile Landscape (`844×390`)
**Physical Metaphor:** An open **Split Draftsman's Workbench**. Stacking a header + puzzle + bottom keyboard vertically inside `390px` height is strictly banned (it crushes the puzzle to `< 160px`!).

#### Horizontal Split Budget (`844px` width × `390px` height; usable after notch/home bar ≈ `740px × 369px`)
1. **Left Spine Utility Rail (`52px` wide, `100%` height, inside `safe-area-inset-left`):**
   - Replaces the top folio completely so the puzzle claims the **full `369px` vertical height**!
   - Vertical stack of `44×44px` ink controls: `TOC` (top), `p. 04` vertical page badge (taps open Quick Page Ribbon), `Hint`, `Dog-Ear`, `Menu` (bottom).
2. **Center-Left Active Puzzle Stage (`360px–420px` wide × `369px` tall):**
   - A `9×9` Sudoku grid gets **`348×348px`** (`38.6px` cells — *larger* than `360×660` portrait!).
   - *Spot the Difference* automatically flips its CSS Grid from `rows: 1fr 1fr` (Portrait) to **`columns: 1fr 1fr`** (Landscape), giving each art plate `~340×336px` side-by-side!
3. **Right Open-Margin Control Workbench (`270px–340px` wide × `369px` tall):**
   - **Zero-Occlusion Pointer Rule:** The layout container wrapping the right workbench uses **`pointer-events: none`** across any open margin padding; only actual control clusters receive `pointer-events: auto`, guaranteeing 100% of puzzle tiles near the center boundary remain first-tap clickable.
   - **Crossword/Word:** Multi-line Active Clue card (`96px` top, zero truncation) + right-docked 3-row QWERTY (`180px` tall) + `Across/Down` & `Check` bar (`48px`).
   - **Sudoku:** Classic `3×3` letterpress Numpad (`1–9` at **`76×56px` per key!**) + `[ Ink | Pencil | ⌫ | Undo ]` row underneath.
   - **Coloring:** Vertical colored-pencil rack peeking in from the right edge + `[ Fill | Brush | Erase | Undo ]` strip.

```text
┌───┬──────────────────────────┬───────────────────────┐
│[≡]│                          │ 14A: Folded paper     │
│   │                          │ crane art form (7)    │
│p04│    ACTIVE PUZZLE STAGE   │  [◄ Prev]   [Next ►]  │
│   │     (360 × 360 px)       ├───────────────────────┤
│[?]│   Full vertical height!  │ [Q][W][E][R][T][Y]... │  <- Right-docked
│   │                          │  [A][S][D][F][G]...   │     Workbench
│[⌜]│                          │ [⇄] [Z][X][C]... [⌫]  │     (pointer-events:none
│[⋮]│                          │     [Ink | Pencil]    │      on empty wrapper)
└───┴──────────────────────────┴───────────────────────┘
 52px        360-420px                 270-340px
```

---

### 1C. Viewport Priority #3: PC / Desktop (`1280×800+`)
**Physical Metaphor:** A **cozy open two-page printed puzzle book** resting flat on a warm archival drafting mat (`#24302C`), complete with a subtle central binding crease shadow and layered paper-edge page stacks whose thickness reflects your current page position in the book.

- **Book Spread Frame:** Centered `max-width: 1180px`, `height: min(740px, calc(100dvh - 56px))`, split cleanly down the center spine (`50% / 50%`, or `66% / 34%` folio split for oversized art plates).
- **Zero Wasted Half-Pages — Adaptive Spread Pairing:**
  - *Crossword / Cryptogram:* **Left Page** = Full crisp grid (`~500px`); **Right Page** = Authentic 2-column printed **Across & Down Clue Directory** (clickable clues, highlighter-yellow active row, graphite strikethrough on solved clues).
  - *Sudoku / Nonogram / Queens:* **Left Page** = Generous `520×520px` printed grid; **Right Page** = Printed Rules/Legend box, tactile letterpress `3×3` Numpad & Tool Tray, Progress/Timer ledger, and the `SOLVED!` Stamp Landing Pedestal.
  - *Spot the Difference:* **Left Page** = Original Illustration Plate; **Right Page** = Altered Plate (synchronized hover/zoom optional).
  - *Hidden Pictures / What's Wrong? / Coloring:* **Primary 66% Folio Plate** = Large framed high-DPI artwork; **Right 34% Page Margin** = Inked silhouette checklist or full 12–24 colored-pencil artist tray.
- **Desk Edge Controls (Outside the Paper):** Subtle woven **silk bookmark ribbon** peeking above the top spine (`Table of Contents`), plus quiet top-right desk icons (`Audio Foley`, `Shortcuts ?`, `Fullscreen`) so the book pages themselves stay pure editorial print.
- **Physical Keyboard Shortcut Map (Active Globally on PC, Zero `<input>` Focus Hacks):**
  - `A–Z` / `1–9`: Direct entry into selected cell.
  - `Arrow Keys` / `WASD` (grid mode): Move cell cursor (skipping black squares in Crosswords).
  - `Space` / `Enter`: Toggle `Across ↔ Down` (Crossword) or cycle mark `Fill → Cross → Clear` (Nonogram/Queens).
  - `Tab` / `Shift+Tab`: Jump to Next / Previous clue or unsolved region.
  - `P` or `Shift + Digit`: Toggle/enter Graphite Pencil mark mode.
  - `Backspace` / `Delete`: Clear cell & step backward along active word.
  - `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z`: Undo / Redo.
  - `[` / `]` or `PageUp` / `PageDown`: Turn to Previous / Next page.
  - `H`: Open Margin Hint Slip; `B`: Fold/Unfold Dog-Ear Bookmark; `0`: Reset Zoom (`1×`).

---

## 2. Custom Thumb-Zone Input Kit (Banning OS Keyboards Forever)

**Architectural Law:** Zero `<input>`, `<textarea>`, or `contenteditable` elements may exist inside any active puzzle view. All touch input goes through four reusable, paper-styled tactile components under `src/components/input/`, while desktop hardware keyboards bind to a non-input `tabindex="0"` stage listener.

### 2.1 `PaperKeyboard` (QWERTY Letter Dock — Crossword, Wordle, Hangman, Cryptogram)
- **Layout:** Strictly **3 rows** (`160px` on `360×660`, `172px` on `390×844`) — never a 4th row that steals puzzle height!
  - Row 1: `Q W E R T Y U I O P`
  - Row 2: `A S D F G H J K L` (indented half-key cleanly)
  - Row 3: `[Context Action >= 52px]` `Z X C V B N M` `[⌫ >= 52px]`
    - *Crossword:* Context Action = `⇄` (Across/Down pivot).
    - *Wordle:* Context Action = `ENTER` (`↵` check guess).
    - *Cryptogram:* Context Action = `NEXT` (jump to next blank cipher letter).
    - *Hangman:* Context Action omitted (centered `Z–M` with wider keys) + `⌫` replaced by Hint/Pass or clean symmetry.
- **Ergonomic Truth on `360px` Width (Zero Dishonest Sizing):**
  - Since 10 keys across `360px` physically yields `32.5–33px` visual keycaps (`36px` on `390px`), **every key is strictly `44–48px` tall** AND sits inside **flush `0px` dead-zone hit targets** (so tapping between keys never drops an input).
  - **Elevated Ink Key-Pop + Slide-to-Correct:** On `pointerdown`, a crisp enlarged letterpress tile (`48×58px`) pops `48px` directly above the key (above the thumbpad). Sliding your thumb horizontally updates the highlighted key live; releasing (`pointerup`) commits the letter; sliding upward off the tray cancels cleanly without typing!
  - **Long-Press `⌫` (`350ms`):** Clears the entire active Crossword word or Cryptogram cipher assignment with a soft pencil-eraser scrub sound.
- **Semantic Ink States:** Supports clean paper-native states (`idle`, `absent-crossed` graphite hatch, `present-ochre` highlighter wash, `correct-green` press ink, `mapped-cipher` tiny superscript tag).

### 2.2 `PaperLogicPad` (Number & Symbol Dock — Sudoku, Nonogram, Queens, Logic Grid)
- **Sudoku Mode (Portrait Geometry Win!):**
  - Because a square `9×9` Sudoku grid on `360×660` is width-capped at `336×336px`, there is **`256px` of open space below it**. Putting `1–9` in a cramped 1-row strip (`36px` wide keys) would be terrible UX!
  - Instead, `PaperLogicPad` uses a **2-row × 5-column letterpress grid** (`1–5` on row 1, `6–9` + `⌫` on row 2), yielding giant **`66×48px` keys on `360×660`** (`72×52px` on `390×844`), sitting cleanly beneath a `44px` segmented tool bar (`[ Ink | Pencil ]` + `Undo` + `Check`).
  - **Visual Mode Affordance (Zero Confusion):** Switching to `Pencil` mode transforms the keycap numerals into italic graphite corner-marks (`1..9`) with a dashed graphite underline—you know you're in pencil mode in `0.2s` without reading text!
  - Each digit displays subtle printed remaining-count pips (`···`); once all 9 instances are placed, the tile softly dims with a tiny press-green tick.
- **Nonogram / Queens / Logic Mode:**
  - Compact `64–72px` stamp dock featuring oversized **`80–110px × 52px`** tactile rubber-stamp switches (`■ Fill`, `× Cross`, `♛ Crown`) + `Undo` (`48×52px`).
  - **Axis-Locked Drag Painting:** Dragging across grid cells locks cleanly to either the active row or active column after `12px` of pointer travel—preventing messy diagonal stray marks when filling a 7-cell Nonogram bar!

### 2.3 `PencilTray` (Coloring Swatch Dock & Brush/Fill Toggle)
- **Tactile Metaphor:** Real illustrated **sharpened colored-pencil tips** peeking vertically from the bottom edge of the paper (`120–132px` total dock height in Portrait; right-edge horizontal rack in Landscape).
- **Row 1 (`44px`):** Connected segmented control `[ Flood Fill | Wax Pencil | Eraser ]` + Brush Tip (`S / M / L` visible ink dot) + `Undo` (`44×44`) + `Reset Zoom` (`44×44`).
- **Row 2 (`68px`):** Horizontally flickable pencil rack (`touch-action: pan-x`) where each pencil target is **`>= 48×64px`**. Selecting a pencil slides it smoothly **up `+14px`** with a cast paper shadow and a light cedar-wood tap foley!
- **Stay-in-the-Lines Assist:** Flood Fill fills bounded regions with organic paper-tooth pigment texture (never flat solid MS-Paint hex). Wax Pencil clips strokes softly to the tapped region's ink boundary by default (with a subtle `"Freehand"` toggle in tools for artists who want manual shading).

### 2.4 `TactileArtStage` (Pinch-Zoom, Pan & Finger-Offset Loupe)
Used across *What's Wrong?*, *Hidden Pictures*, *Spot the Difference*, *Coloring*, *Dot-to-Dot*, and *Maze*.
- **Unified Multi-Touch Pointer Engine (`touch-action: none`):**
  - **2-Finger Pinch & Pan (Always Available):** Anchored precisely at the midpoint between the two fingers (`scale: 1.0×` to `4.0×`), smoothly clamped to plate bounds with soft spring return at `1.0×` and a subtle `1×` quick-reset pill that appears ONLY when `scale > 1.05`.
  - **1-Finger Behavior:**
    - *Hidden Pictures / What's Wrong? / Spot the Difference / Coloring (Fill):* Short tap (`< 10px` drift, `< 220ms`) registers target mark/fill; drag pans smoothly when zoomed (`scale > 1.02`).
    - *Dot-to-Dot / Maze / Coloring (Brush):* 1-finger drag directly draws the graphite line/stroke!
  - **Synchronized Twin-Plate Mode (*Spot the Difference*):** Both Plate A (Original) and Plate B (Altered) share one unified `{ u, v, scale }` camera state. Pinching or panning either plate moves both in 60 FPS lockstep; tapping a found difference on *either* plate draws a hand-inked vermilion circle simultaneously on both plates!
- **The Finger-Offset Magnifying Loupe (Defeating Fat-Finger Occlusion):**
  - Triggered automatically during active 1-finger drag in *Dot-to-Dot* & *Maze*, or on brief press-and-hold (`> 110ms`) in *Hidden Pictures* / *What's Wrong?*.
  - **Geometry:** Circular **`108px` diameter** brass-and-ink magnifying lens (`2.2×` razor-sharp canvas magnification, thin carbon crosshair at center, subtle paper drop shadow) positioned **`76px` vertically ABOVE the finger contact point**.
  - **Smart Edge Avoidance:** If the finger approaches within `120px` of the top viewport edge, the loupe smoothly orbits laterally (`±84px` left/right away from the hand) so it NEVER clips beneath the top folio bar!
  - **Forgiving Magnetic Precision:**
    - *Dot-to-Dot:* `22px` screen-space magnetic snap to the next sequential numbered dot (accompanied by a crisp graphite dot-tick foley and instant line latch).
    - *Hidden Pictures / Spot the Diff / What's Wrong?:* Minimum **`44px` screen-space forgiving capture diameter** around small visual targets (normalized cleanly across zoom levels), with nearest-hit disambiguation and subtle graphite miss-puff feedback (never harsh red error flashes!).

---

## 3. Heroic Cover, 60 FPS Page-Flip & "SOLVED!" Stamp Kinesthetics

### 3.1 Anti-Boxy Heroic Start Screen — "The Living Newsstand Annual Cover"
*Rule-of-5 Decision:* We explicitly killed stacked SaaS category cards, heavy WebGL 3D bookshelves (GPU bloat + unreadable at `360px`), tiny-column newspaper mocks (squint trap), and sterile 3-button splash screens.

- **Full-Bleed Editorial Composition (`100dvh`, bleeding seamlessly to `y = 0`):**
  - **Cloth Spine Strip (`16px` left edge in Portrait, `24px` on PC):** Debossed linen-cloth texture (`#24302C` or rich bookbinder's oxblood `#6E2620`) with a subtle metallic-gold vertical rule and paper-fold gutter shadow, immediately grounding the viewport as a physical volume.
  - **Monumental Masthead:** Edge-to-edge **Fraunces** display title (`CLASSIC PUZZLES`) spanning `~88%` of cover width (`clamp(2.75rem, 11vw, 5.75rem)`, `line-height: 0.92`, `-0.035em` tracking) anchored cleanly over crisp `2px` + `1px` double letterpress rules. Edition details (`Illustrated Edition · 24 Handcrafted Pages`) sit as refined typographic colophon text—zero pill badges, zero eyebrow kickers, zero stat strips.
  - **Centerpiece Custom Editorial Cover Art:** Seamless bespoke illustration rendered directly onto `#F7F3E9` cotton paper stock (zero rectangular card box or vignette halo—strict `alpha == 0` edges verified!). Responds with ultra-subtle `<= 4px` paper-depth parallax on pointer movement (disabled under `prefers-reduced-motion`).
  - **Single Bold Primary Open Affordance:** An angled **bottom-right folded corner ribbon / turn-tab** (`OPEN VOLUME ▸` for new players, or `RESUME · p. 04 ▸` for returning players with a crimson silk ribbon tail!). Tapping it—OR physically dragging the bottom-right cover corner leftward—turns the cover open directly into the Table of Contents or your bookmarked page!
  - **Frameless Bottom Colophon Links:** Clean inline text rules (`Contents` · `Audio On/Off`) along the lower press margin—zero boxed corner buttons.

### 3.2 Zero-Atari-Side-Game Parity (TOC, Hint Slip & Settings)
- **Table of Contents (`Page i–ii`):** Styled like a true deluxe book index with dotted leader lines (`04 · Morning Sudoku ........... ✓`), typographic section headings (*Logic & Numbers*, *Words & Wit*, *Keen Eye & Art*), hand-stamped vermilion/green completion marks in the margin, and folded dog-ear badges on bookmarked pages. Zero SaaS cards!
- **Margin Hint Slip:** Tapping `Hint` unfurls a small **creased paper margin-note slip** docked cleanly at the top-right (never obscuring the active puzzle cell!) offering progressive gentle nudges (Level 1: *Nudge / Strategy tip* → Level 2: *Highlight target cell/region* → Level 3: *Reveal letter/item*).
- **Dog-Ear Bookmark:** Tapping the top-right corner of any puzzle page (`44×44px` hit zone) creases down an authentic folded paper dog-ear (`transform` + reverse-paper triangle + crisp crease foley) and pins the page in both the TOC and Quick Page Ribbon.

### 3.3 60 FPS GPU-Composited Page-Flip Kinesthetics
*Hardware Target:* Locked **60 FPS** on AMD Radeon integrated GPUs and mid-range phones (`>= 30 FPS` hard floor via `QualityGovernor`), zero heavy WebGL mesh overhead, zero blurred text.
- **Compositor-Only Architecture:** Animates ONLY `transform`, `opacity`, and `clip-path` — ZERO per-frame `box-shadow`, `width`, `height`, or `filter` repaints!
- **Motion Curve & Feel:** **`300ms` duration**, `cubic-bezier(0.22, 1, 0.36, 1)` physical paper sweep, **immediately interruptible** (rapidly tapping Next 4 times skips cleanly through pages without queuing animation lag).
  - *Mobile Portrait (Folded Page):* Outgoing page hinges from `transform-origin: left center` (`perspective(1400px) rotateY(0deg → -108deg)`) while a lightweight GPU-composited linear-gradient cast-shadow layer sweeps smoothly across the incoming page (`transform: translateX` + `opacity`).
  - *PC Open Spread:* True center-spine leaf flip (`transform-origin: center` spine, `rotateY(0deg → -180deg)`, `backface-visibility: hidden`) showing the genuine printed reverse side of the turning sheet before settling onto the left stack.
- **Reduced Motion (`prefers-reduced-motion: reduce`):** Instant clean `160ms` opacity cross-fade with gentle paper-tap audio.
- **Foley Synchronization:** Pool of `4–5` distinct real recorded uncoated-paper page-flip samples (normalized `-16 LUFS`, micro-pitch varied `±3%`) triggered at `t = 20ms` of the flip.

### 3.4 The "SOLVED!" Rubber-Stamp Ceremony (Zero `0ms` Teardown)
Players earn a moment to admire their completed crossword, finished Sudoku, or fully colored illustration—we NEVER yank the puzzle away on the final tap!
1. **`t = 0ms` (Final Correct Input):** The final tile/word/dot settles cleanly with a subtle `240ms` warm-ink verification ripple across the solved grid or completed art lines.
2. **`t = 280ms` (Admiration Beat):** Brief `140ms` quiet breath showing the complete solved puzzle unobstructed.
3. **`t = 420ms` (Rubber Stamp Slam!):** A distressed double-ring vermilion press-ink **`SOLVED!`** stamp (`-8°` organic hand-stamped rotation, SVG ink-bleed edge texture) slams into the upper corner/margin from `scale(1.85)` → `scale(0.95)` → `scale(1.0)` over `160ms`, accompanied by a crisp `2px` damped page thud and a real recorded wooden rubber-stamp foley hit!
4. **`t = 680ms` (Permanent Ink + Quiet Folio Action Bar):**
   - The `SOLVED!` stamp remains **permanently inked onto that page** in your saved book (visible every time you flip back!).
   - In the bottom dock zone (leaving the solved puzzle 100% visible above!), a clean paper **Completion Strip** glides up showing `03:42 · No Hints · Page 04 Complete` (`tabular-nums`) plus two crisp actions: `[ Admire Page ]` (hides bar so you can inspect/zoom your work) and **`[ Turn to Page 05 ▸ ]`** (primary vermilion ink CTA).

---

## 4. Mobile Pre-Mortem: Top 5 Real-World Phone Failures & Day-1 Kill Criteria

*Pre-Mortem Premise:* Assume it is 48 hours after launch and our external independent tester just failed the mobile build. Here are the **exact 5 root causes** that kill web puzzle books on real phones, paired with non-negotiable CSS, Pointer, and Verification Kill Criteria locked from Day 1.

| # | Real-World Failure Mode | How It Breaks Play on a Phone | Hard Day-1 Kill Criteria (CSS / Pointer / Runtime Rules) | Automated Verification Gate |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Browser Gesture Hijack** *(Pull-to-Refresh, Rubber-Banding, iOS Edge Swipe-Back)* | Dragging downward in Word Search, Maze, or Coloring triggers Android Pull-to-Refresh (wiping the board) or iOS elastic scroll; dragging near the left edge triggers iOS Back navigation. | • `html, body, #root { overscroll-behavior: none; overflow: hidden; position: fixed; inset: 0; }` during active play.<br>• `touch-action: none; user-select: none; -webkit-touch-callout: none;` on ALL puzzle stages, canvases, and custom keyboards (`touch-action: pan-y` strictly isolated to TOC/clue scroll containers).<br>• Minimum **`16px` outer paper margin** on drag-based puzzles (keeping drag starts outside iOS's `0–16px` edge-back zone). | Playwright mobile touch-drag downward from top 30% of every drag puzzle asserts `window.scrollY === 0`, zero navigation events, and zero root transform shift. |
| **2** | **`100vh` Viewport Lie & Notch / Toolbar Clipping** | Using `100vh` pushes the bottom row of the QWERTY keyboard (`Z–M`, `⌫`) 60–90px off-screen behind Safari's address bar or iOS home indicator, or collapses the puzzle stage to `0px`. | • **BAN raw `100vh`** across all CSS! Use `height: 100dvh` paired with a `visualViewport.height` CSS custom property fallback (`--app-dvh`).<br>• Bake `env(safe-area-inset-top/bottom/left/right)` directly into shell layout tokens.<br>• Every flex stage chain enforces `min-height: 0; min-width: 0` (banning `flex: 1 1 0` inside `height: auto`). | Sweep `360×660`, `390×844`, and `844×390`: assert `scrollHeight <= innerHeight`, every bottom-dock keycap `rect.bottom <= innerHeight`, and every active puzzle stage `height >= 240px`. |
| **3** | **Native OS Keyboard Popup & iOS Auto-Zoom Trap** | Any stray `<input>` or `contenteditable` pops the OS virtual keyboard (crushing the puzzle to 300px) and triggers iOS Safari's `<16px` auto-zoom, leaving the whole book permanently zoomed. | • **ZERO `<input>`, `<textarea>`, or `contenteditable` nodes inside any active puzzle view** (100% custom `PaperKeyboard` / `PaperLogicPad` + non-input `tabindex="0"` desktop `keydown` capture).<br>• Use `touch-action: manipulation` on buttons (stops double-tap zoom without violating a11y via `user-scalable=no`).<br>• If any non-play utility form ever uses `<input>`, enforce `font-size: max(16px, 1rem)`. | Red Team DOM audit asserts `document.querySelectorAll('input, textarea, [contenteditable="true"]').length === 0` across every mounted puzzle route. |
| **4** | **Fat-Finger Occlusion & Micro-Hitbox Rage** | Fingertip (`~48px` pad) hides small numbered dots, hidden objects, or tight grid cells; players miss by 3px and get silent non-responses or unfair wrong marks. | • All primary buttons, folio controls, and `PaperLogicPad` keys strictly **`>= 44×44px`** (`66×48px` on Sudoku portrait!).<br>• QWERTY keys strictly **`>= 44px` tall** with flush `0px` hit-slop + **`+48px` elevated key-pop preview + slide-to-correct on `pointerup`**.<br>• Mandatory **Finger-Offset Loupe (`108px` Ø, `2.2×`, `-76px` offset + top-edge flip)** + **`>= 44px` screen-space forgiving capture radius** on Art/Dot/Maze puzzles.<br>• Grids `>= 13×13` in portrait auto-enable zoom/pan or active-word framing (`>= 32px` effective cell size). | Bounding-box audit asserts `0` non-QWERTY interactive controls `< 44px` in either axis and `0` truncated `scrollWidth > clientWidth` (`...`) labels across all 3 viewports. |
| **5** | **Retina Blur (`dpr=1`), Flip Jank & iOS Silent Audio Lock** | Canvas renders blurry at 1x CSS pixels; CSS page-flip repaints `box-shadow` at 18 FPS on integrated GPUs; iOS Safari silently drops Web Audio before gesture unlock or clips rapid taps. | • Back every `<canvas>` at `Math.min(devicePixelRatio || 1, 2.5)` (sharp Retina without mobile OOM).<br>• Animate ONLY compositor properties (`transform`, `opacity`, `clip-path`); run lightweight `QualityGovernor` (`60 FPS` target / `30 FPS` floor).<br>• Unlock single shared Web Audio `AudioContext` on first `pointerdown` (cover open); pre-decode `-16 LUFS` normalized foley pools (`3–5` variants/action), `max 6` concurrent voices + `-1 dBTP` limiter. Zero `OscillatorNode` bleeps! | Runtime check verifies `canvas.width >= Math.round(rect.width * Math.min(dpr, 2))`, zero console/audio decode errors, and `< 20ms` avg frame time during page turn. |

---

## 5. Proposed Shell ↔ Puzzle Contract Surface (Ready for Gate 2 Lock)

So `src/shell/` and `src/puzzles/` stay 100% decoupled with zero split-brain drift in Gate 2, every puzzle page should expose a declarative layout descriptor to the Book Shell:

```ts
export type InputKitType =
  | 'qwerty-crossword'
  | 'qwerty-word'
  | 'qwerty-cipher'
  | 'numpad-sudoku'
  | 'logic-stamps'
  | 'pencil-tray'
  | 'art-checklist'
  | 'art-minimal'
  | 'none';

export type SpreadMode =
  | 'single-centered'        // Portrait: full page | PC: left grid + right rules/pad
  | 'grid-and-clues'         // Portrait: clue strip + grid | PC: left grid + right 2-col clues
  | 'twin-plates'            // Portrait: stacked A/B | Landscape & PC: side-by-side A/B
  | 'folio-illustration';    // Portrait: full canvas + bottom strip | PC: 66% art + 34% margin

export interface PuzzleShellConfig {
  id: string;
  pageNumber: number;
  title: string;
  chapter: 'logic' | 'words' | 'visual';
  inputKit: InputKitType;
  spreadMode: SpreadMode;
  needsContextStripInPortrait: boolean;
  supportsPinchZoom: boolean;
  supportsFingerLoupe: boolean;
  edgeSafeMarginPx: 12 | 16; // 16px enforced for drag-based puzzles
}
```

---

## 6. Gate 1 Acceptance Checklist
- [x] Exact pixel budgets verified (`0px` overflow) for `360×660`, `390×844`, `844×390`, and `1280×800+`.
- [x] Custom Thumb-Zone Input Kit replaces native OS keyboards across all puzzle families (QWERTY, 2×5/3×3 Sudoku Pad, Logic Stamps, Sharpened Pencil Tray, Pinch-Zoom + Finger-Offset Loupe).
- [x] Heroic anti-boxy Cover, GPU-composited 60 FPS Page-Flip, Dog-Ear Bookmarking, and non-blocking `SOLVED!` Rubber-Stamp Ceremony specified with full visual parity across TOC, Hints, and Settings.
- [x] Top 5 mobile web failure modes locked behind objective Day-1 CSS, Pointer, and Automated Verification Kill Criteria.
