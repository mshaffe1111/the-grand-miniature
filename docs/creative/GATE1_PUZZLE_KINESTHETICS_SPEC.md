# GATE 1 — PUZZLE KINESTHETICS & RUNTIME CONTRACT SPECIFICATION

**Author:** Puzzle Mechanic Director (Puzzle Mechanics & Canvas Engineer — Blue Team)  
**Reports To:** Project Manager  
**Phase:** Gate 1 — Independent Silent Divergence (100% Code-Free)  
**Viewport Priority Order:** `1. Mobile Portrait (390×844 / 360×660)` → `2. Mobile Landscape (844×390)` → `3. PC (1280×800+)`

---

## 0. Shared Tactile Grammar, Viewport Budgets & Canvas Primitives

A great variety puzzle book feels like **one cohesive physical object**, never 15 unrelated mini-apps fighting over gestures. Every puzzle engine in `src/puzzles/` inherits four shared touch & viewport laws:

### 0.1 Viewport Spatial Contracts
| Viewport Tier | Primary Posture | Non-Negotiable Spatial Budget |
| :--- | :--- | :--- |
| **1. Mobile Portrait** (`360×660` min / `390×844` standard) | Folded-back single printed page, one-thumb or thumb+index play | • Top printed folio bar: `38–42px` max (safe-area aware via `env(safe-area-inset-top)`).<br>• Zero page scrolling during active puzzle play (`scrollHeight === clientHeight`, `overscroll-behavior: contain`).<br>• Bottom thumb-zone dock (custom paper keyboard, number pad, swatch tray, or utility bar) padded with `env(safe-area-inset-bottom)`.<br>• Minimum `44×44px` effective tap target on every primary control and hotspot. |
| **2. Mobile Landscape** (`844×390`) | Split desk workbench | • Left/center `62–76%` width: full-height puzzle page (`390px` minus subtle `28–32px` folio or floating corner tools).<br>• Right `24–38%` width: docked active clues, palette, or compact keypad.<br>• Transparent overlay wrappers use `pointer-events: none` so `100%` of the stage stays clickable and unclipped. |
| **3. PC / Wide Tablet** (`1280×800+`) | Open printed book spread on a cozy desk | • Natural two-page spread where appropriate (grid left / clues or word bank right; facing pages for *Spot the Difference*; generous full-bleed art canvas with wooden pencil margin tray for art puzzles).<br>• Full physical keyboard parity (`A–Z`, `0–9`, Arrow/WASD, `Backspace`, `Enter`, `Space`, `Ctrl/Cmd+Z`) + mouse wheel zoom + right-click secondary action (`×` / pencil notes). |

### 0.2 Unified `InteractivePaperViewport` Camera Rig
Shared by *What's Wrong?*, *Coloring*, *Dot-to-Dot*, *Spot the Difference*, *Hidden Pictures*, and large *Nonograms* / *Mazes*:
- **Pinch-to-Zoom:** 2-finger pinch anchored at the live touch midpoint; scale clamped `[1.0, 4.5]` with gentle spring rubber-band `[0.92, 4.9]` settling in `220ms` (`cubic-bezier(0.22, 1, 0.36, 1)`).
- **Double-Tap Quick Zoom (Tap-Inspect Puzzles):** Double-tap toggles smoothly between `1.0×` and `2.4×` centered on the tap point (`260ms`).
- **Tap vs. Pan vs. Draw Disambiguation:**
  - **Tap-to-Inspect puzzles** (*What's Wrong?*, *Hidden Pictures*, *Spot the Difference*, *Coloring*): pointer travel `< 8px` & duration `< 260ms` & `pointerCount === 1` = **Tap**; travel `>= 8px` = **1-Finger Pan** (active whenever `scale > 1.02`).
  - **Drag-to-Draw puzzles** (*Dot-to-Dot*, *Maze*, *Zip*): 1-finger drag starting within the active nib/dot grab radius = **Draw**; 1-finger drag starting on neutral paper (when `scale > 1.02`) = **Pan**; **2-finger touch ALWAYS cancels any uncommitted accidental stroke** within `90ms` and transitions cleanly into simultaneous 2-finger zoom+pan.
- **High-DPI Rendering:** Backing `<canvas>` scales strictly by `Math.min(window.devicePixelRatio || 1, 2.5)` (auto-capped smoothly by performance governor if frame time exceeds `16.6ms`) so ink lines stay razor-sharp even at `4×` zoom.

### 0.3 Finger-Offset Magnifying Loupe (Touch Precision Lifeline)
Active on touch pointers for *Coloring*, *Dot-to-Dot*, *What's Wrong?*, and *Hidden Pictures* (suppressed on mouse cursors where no finger blocks the view):
- **Trigger:** Automatically spawns after a `140ms` touch hold OR immediately during precision line dragging (*Dot-to-Dot*).
- **Geometry:** `92px` diameter warm-brass/ink-rimmed circular lens displaying `2.2×` crisp canvas magnification with a fine graphite crosshair centered on the true contact point.
- **Anti-Clipping Auto-Flip:** Defaults `76px` directly above the contact point; if the finger enters the top `115px` of the viewport, smoothly orbits to `76px` left or right (whichever has more open space) so the loupe **never clips offscreen**.

### 0.4 Custom Thumb-Zone Input Discipline (Zero Native OS Keyboards)
- **Strict Ban:** Zero `<input>`, `<textarea>`, or `contenteditable` focus during gameplay.
- **Latency Split (`pointerdown` vs. `pointerup`):**
  - Character keys (`A–Z`, `1–9`), direction toggles, and `Backspace` fire on **`pointerdown`** for `< 16ms` snappy letterpress feel (with invisible hit-slop bridges filling visual `2–3px` keycap gaps so thumbs never dead-tap dead margins!).
  - Commit & destructive keys (`ENTER`, `SUBMIT`, `CHECK`, `RESET`) fire on **`pointerup` inside bounds** so an accidental brush never submits an unfinished Wordle row or resets a board.
  - Holding `Backspace` fires once on `pointerdown`, pauses `380ms`, then auto-repeats every `75ms`.

### 0.5 Universal 3-Beat Post-Solve Celebration (Zero `0ms` Teardowns!)
No puzzle may ever cut away or cover the board the instant the winning move lands:
1. **Beat 1 — Board Completion Ripple (`0ms → 650–1000ms`):** Input locks safely (`inputLocked = true`), and the puzzle itself plays a bespoke physical payoff (tile wave, gold ink cascade, hidden lines inking in, pixel-to-color crossfade, golden path spark).
2. **Beat 2 — Printed Stamp & Foley Crescendo (`650ms → 1350ms`):** A warm rubber-ink stamp (*"SOLVED!"*, *"MASTERPIECE!"*, *"ALL SPOTTED!"*) lands in a non-occluding folio corner/margin with ink-pad thud + paper rustle. The solved page stays `100%` visible.
3. **Beat 3 — Persistent Non-Blocking Completion Ribbon (`1350ms+`):** Slides smoothly into the **bottom thumb-zone dock** (replacing the keyboard/tray—NEVER darkening the art behind a full-screen modal!). The player can still pan, zoom, and admire their completed page, read the post-solve flavor note, or tap the primary CTA (*"Next Page →"* / *"Color Your Drawing!"*).

---

## 1. Core 7 Puzzles — Deep Tactile Touch Mechanics

### 1.1 Crosswords (`5×5` Mini through `9×9` Midi)
- **Core Verb & 1.5s Affordance:** Tap any square → active word glows pale buttercream, active square glows warm amber, active clue appears directly above the custom paper QWERTY dock.
- **Viewport Layout:**
  - **Portrait (`360×660` / `390×844`):** Top folio (`38px`) → Crisp printed grid (`5×5` at `~56px`/cell; `7×7` at `~44px`/cell; `9×9` at `~36px`/cell on `360px` width; top-left clue numbers in crisp `8.5–10px` serif tucked cleanly away from `20–24px` centered ink letters) → **Sticky Clue Bar (`54px`)** directly above the custom QWERTY dock (`182px`) with `44×44px` `<` and `>` clue-cycling buttons flanking the clue text. Zero scrolling required!
  - **Landscape (`844×390`):** Square grid left (`~340×340px`); right workbench stacks active clue bar over compact QWERTY dock.
  - **PC (`1280×800+`):** Open book spread—Left page = grid + active clue header; Right page = clean 2-column printed Across & Down clue sheet with active clue highlighted in soft yellow highlighter and completed clues crossed cleanly in graphite.
- **Selection & Direction Toggle:**
  - Tap unselected cell: selects cell and preserves active direction (`Across` / `Down`) unless that cell only has a valid word in the perpendicular direction (auto-flips cleanly).
  - Tap *already selected* cell (or tap the active clue text): toggles `Across ↔ Down` if both directions exist.
  - Cross-referenced clues (e.g., *"See 4-Down"*) softly underline the referenced word in dashed warm ochre.
- **Smart Auto-Advance (Empty vs. Overwrite Split):**
  - **Typing into an EMPTY cell:** Writes letter and advances to the **next empty cell** in the active word (skipping over already-filled crossing letters!). If the remainder of the word is full, wraps to the first empty cell earlier in the same word; if the entire word is now full, advances cleanly to the first empty cell of the next incomplete clue in the same direction (with a subtle slide transition on the clue bar + soft paper tick).
  - **Typing into an ALREADY-FILLED cell (intentional edit):** Overwrites the letter and steps strictly `+1` sequential cell (never skipping filled cells while editing a misspelled word!).
  - **Black-square discipline:** Never silently leap across a black square mid-word without advancing the clue bar.
- **Backspace Behavior:**
  - If active cell contains an unlocked letter → erase it and stay in that cell.
  - If active cell is empty (or locked-verified) → step backward 1 cell in the active word (skipping locked-verified cells) and erase that cell. At index 0 of an empty word, step back to the tail of the previous clue.
- **Pencil Mode vs. Ink Mode & Error-Check:**
  - **Pencil Mode** (wooden-pencil toggle on the clue bar): renders entries in lighter graphite (`#6D6B66`) with subtle italic slant; typing in Ink Mode cleanly overwrites Pencil marks.
  - **Check (`Letter` / `Word` / `Puzzle`):** Marks wrong letters with a classic printed **red diagonal slash** (keeping the letter visible so the player sees what they wrote!) and softly locks verified-correct cells with deep fountain-blue ink so stray Backspaces never delete confirmed answers.
  - **Full-Grid-With-Mistake Grace:** If all squares are filled but `>= 1` letter is wrong, show a gentle warm banner in the clue bar: *"Almost there—one or more letters need another look."* with a 1-tap `Check Mistakes` pill.
- **Post-Solve Payoff:** Diagonal gold-ink wave sweeps across filled cells (`35ms` stagger per diagonal) → rubber `"SOLVED!"` stamp → bottom ribbon with time, clean-solve seal, and `Next Page →`.

### 1.2 Wordle (`5-Letter` Classic, extensible `4–6` letters)
- **Core Verb & 1.5s Affordance:** Empty crisp letterpress tiles waiting on row 1 + custom bottom QWERTY dock; tapping any letter immediately pops it into the active tile.
- **Viewport Layout:**
  - **Portrait:** Folio (`38px`) → Centered 6×5 tile board (`54×54px` tiles on `390×844`, `46×46px` on `360×660`, `6px` gutters) → Reserved `28px` inline ink-toast lane (zero layout shift!) → Custom paper-keycap QWERTY (`186px`, `ENTER` and `⌫` `>= 58px` wide).
  - **Landscape:** Tile grid left (`~255×310px`); right column = inline feedback/definition lane + QWERTY dock.
  - **PC:** Centered editorial letterpress column + full physical keyboard support.
- **Staggered Tile-Flip Reveal & Invalid-Word Feedback:**
  - **Letter entry:** Instant `1.0 → 1.10 → 1.0` spring pop (`110ms`), border darkens to charcoal ink, crisp mechanical-pencil tap foley.
  - **Invalid submit (`ENTER` on `pointerup`):** `< 5` letters or unknown word → horizontal head-shake (`±7px`, 3 oscillations over `320ms`), dull wooden thud foley, reserved-lane ink note (*"Not in word list"* / *"Need 5 letters"*). Never wipes the player's row.
  - **Valid submit:** Locks input for `1.52s` while executing a **3D staggered paper-tile flip**:
    - Tile `i` starts at `i × 220ms`, duration `420ms` (`rotateX(0° → 90° → 0°)`).
    - At `90°` (`210ms`), swaps face color (Warm Sage Green = exact, Mustard Ochre = present elsewhere, Muted Charcoal Slate = absent) + optional high-contrast corner symbols (circle / triangle / dash for colorblind accessibility) + wooden-tile clack foley (`+1` semitone pitch step per green hit).
  - **Exact Duplicate-Letter Fairness:** Mandatory two-pass evaluation (Pass 1 allocates exact Greens and decrements target-letter frequency counts; Pass 2 allocates Yellows left-to-right only while remaining frequency > 0; extras resolve Gray).
- **Keyboard State Synchronization:**
  - Keyboard key colors update strictly **after tile #5 finishes flipping** (`~1320ms`) so the keyboard never spoils a reveal early!
  - Strict monotonic precedence: `Correct (Green) > Present (Yellow) > Absent (Gray) > Unused`.
- **Standard vs. Hard Mode:** Default = Standard; optional Hard Mode toggle (locked after Guess #1) validates revealed positions/letters with explicit plain-English feedback (*"3rd letter must be R"* / *"Must include A"*).
- **Post-Solve & Loss Payoff:**
  - **Win:** Winning row performs a joyful staggered wave hop (`90ms` stagger, `480ms` arc), editorial praise stamp (*"Splendid!"*, *"Phew!"*), **plus a printed 1-line dictionary definition** of the word in the bottom completion ribbon!
  - **Loss:** Gentle printed reveal card displays the target word + 1-line definition + `Try Another` / `Next Page →`.

### 1.3 Word Search (Colored-Pencil Highlighter Grid)
- **Core Verb & 1.5s Affordance:** Touch the first letter of any word and glide your thumb straight across the letters to paint a translucent colored-pencil highlight pill.
- **Viewport Layout:**
  - **Portrait:** Folio (`38px`) → Live **Floating Letter Preview Pill (`26px` reserved strip)** above the grid showing currently highlighted letters (`C · A · S · T · L · E`) so your thumb NEVER hides what you're spelling! → Crisp square grid (`8×8` to `12×12`, `~344×344px` on `360px`, bold readable slab-serif ink) → Printed 2–3 column **Word Bank** below (`14–15px` uppercase print, subtle strikethrough on found words; bank scrolls internally *only* if >15 words while the grid itself stays `100%` scroll-locked!).
  - **Landscape:** Square grid left (`340×340px`); Word Bank + progress tally docked right.
  - **PC:** Open book spread—Left page = grid; Right page = themed decorative Word Bank with matching pencil-color check dots.
- **8-Way Magnetic Ray Snapping with Hysteresis (Anti-Slip Math):**
  1. `pointerdown` inside grid locks anchor cell `(r0, c0)` with `touch-action: none` (zero page-scroll hijack!).
  2. Deadzone: while `hypot(dx, dy) < 0.35 × cellSize`, keep single cell selected (prevents erratic angle jitter at stroke start).
  3. Quantize `atan2(dy, dx)` to the nearest **8-way compass ray** (`0°, ±45°, ±90°, ±135°, 180°`).
  4. **Angular Hysteresis (`±6°` sticky zone):** Once locked to a ray—crucially on `±45°` diagonals—switching to a neighbor ray requires exceeding `22.5° + 6° = 28.5°` from the locked ray. Diagonal dragging becomes rock-solid under a human thumb!
  5. Project pointer distance onto the unit ray vector `u` and quantize by step length (`cellSize` cardinal, `cellSize × √2` diagonal), clamped cleanly inside grid bounds.
  6. Every `±1` cell step plays a crisp graphite-scratch tick with subtle upward pitch progression.
- **Tap-Start + Tap-End Accessibility Fallback:** Tapping cell A then tapping cell B along any valid 8-way ray selects and submits that exact span—effortless for motor accessibility and `12×12` grids!
- **Translucent Colored-Pencil Pill Rendering:** Drawn beneath the ink letters (`mix-blend-mode: multiply` on warm paper) using rounded-cap strokes with subtle paper-grain edges, cycling a harmonious 6-hue vintage pencil palette (amber, sage, dusty rose, slate blue, soft plum, terracotta) so crossing letters stay `100%` legible.
- **Release & Hint Feedback:**
  - Match (forward or backward): pill locks permanently with a `1.04×` spring swell, warm chime, and a `260ms` animated graphite strikethrough across the word in the Word Bank + matching color dot.
  - Non-match: pill fades cleanly (`180ms`) with a soft eraser brush sound—zero harsh buzzer!
  - Hint: pulses a warm golden ink ring around the **first letter** of an unfound word (and highlights that word in the bank); a 2nd hint pulses the directional arrow toward letter #2.

### 1.4 Hangman (Editorial Ink-Sketch Edition)
- **Core Verb & 1.5s Affordance:** Category tag + hand-ruled phrase blanks + A–Z letterpress dock; 1 tap per letter with instant ink reveal or progressive editorial sketch stroke.
- **Viewport Layout:**
  - **Portrait:** Folio (`38px`) → Upper Ink-Sketch Stage (`~215–250px`: warm printed sketch frame + category badge + 6 ink-drop life pips `●●●●○○`) → Phrase Blanks (`~80–110px`: hand-ruled ink underlines with strict word-boundary wrapping so multi-word phrases NEVER split a word across lines!) → Custom 3-row paper A–Z dock (`~175px`, zero `ENTER` key needed).
  - **Landscape:** Ink sketch left (`~38%`); right column = category badge, phrase underlines, and A–Z dock.
  - **PC:** Open book spread—Left page = full-height inked editorial sketch; Right page = category, phrase blanks, and clickable/typeable A–Z tile tray.
- **Progressive Illustrated Ink-Sketch Reveal (Zero Stick-Figure Primitives!):**
  - Uses curated multi-layer editorial pen-and-ink illustrations (6 progressive layers authored as real art assets, NOT `ctx.arc`/`ctx.lineTo` stick figures!).
  - Each wrong guess animates the next layer onto the paper via a directional **fountain-pen stroke reveal mask** (`380ms`) synced to pen-scratch foley.
- **Tactile Feedback & Tension:**
  - **Hit:** All matching slots pop in left-to-right (`70ms` stagger) in dark fountain ink with ascending chime notes; key receives a soft sage-ink circle and locks disabled.
  - **Miss:** Key receives an animated hand-drawn **red-pencil diagonal slash (`\`)** and fades to `45%` opacity; next sketch layer inks in; one life pip empties cleanly.
  - **Last-Life Tension (`1` try left):** Subtle warm-sepia pulse on the final pip and sketch border (editorial tension, zero neon!).
- **Post-Round Payoff:**
  - **Win:** Sketch swaps to a cheerful illustrated celebration flourish, phrase underlines shimmer gold, and a crisp 1-line trivia/flavor note prints cleanly below.
  - **Loss:** Unrevealed letters populate the empty slots in **editorial red ink** so the full answer is unmistakable, accompanied by the 1-line flavor note and `Next Page →` / `Try Another`.

### 1.5 What's Wrong With This Picture? (Absurdity Spotter)
- **Core Verb & 1.5s Affordance:** Full-bleed richly illustrated scene + bottom progress pips (`0 / 7 FOUND`); pinch to inspect details, tap directly on anything absurd to circle it in red pencil and reveal the joke!
- **Viewport Layout:**
  - **Portrait:** Folio (`38px`) → **Full-bleed interactive illustration stage (`75–80%` viewport height)** → Bottom Discovery Bar (`66–76px`): progress pips (`3 / 7`), latest funny caption pill, `1×` reset chip (appears only when zoomed), and Hint magnifying glass.
  - **Landscape:** Full-height artwork left (`~76%`); right column = vertical discovery pips, funny caption card, Hint, and `1×` reset.
  - **PC:** Wide framed illustration + right-margin Printed Discovery Ledger listing every joke uncovered so far.
- **Zoom, Pan & Forgiving Mobile Hit-Radius Expansion:**
  - Powered by `InteractivePaperViewport` (`1.0× → 4.0×` pinch-zoom, smooth 1-finger pan when zoomed, double-tap `1.0× ↔ 2.4×`, press-hold offset loupe for tight spots).
  - **Hit-Slop Math:** Authored polygons/ellipses in normalized `[0..1]` space expand dynamically at runtime by `max(18px, 24px / sqrt(scale))` CSS pixels (guaranteeing `>= 44×44px` minimum tappable diameter even unzoomed!). On overlapping padded hitboxes, select the hotspot with the shortest Euclidean distance to its true contour.
  - Tapping an **already-found** red circle pulses it softly and re-surfaces its funny caption (never counts as a miss!).
- **Hand-Drawn Red-Pencil Circle & Reveal Caption:**
  - Valid find triggers an organic, slightly hand-imperfect **red colored-pencil loop** (`1.12` revolutions with paper-grain stroke, drawn smoothly over `420ms` + wax-pencil scribble foley) right on the scene, while the bottom strip springs open with the witty 1-line reveal caption!
- **Fair Anti-Screen-Mashing Cooldown (Sliding-Window Escalation):**
  - Track missed taps inside a rolling `3.5s` window:
    - **Misses #1 & #2:** Tiny graphite `"×"` puff at tap point (`450ms` fade) + soft muted tap. **Zero lockout**—honest misses never feel sluggish.
    - **Miss #3 within `3.5s`:** Gentle paper toast *"Look closely—avoid rapid tapping!"* + soft `600ms` ripple.
    - **Miss #4+ (spam pattern):** Activates a **`1.8s` "Take a Closer Look" cooldown** (warm-sepia radial sand-ring around the counter; blocks miss taps while keeping pinch-zoom & pan `100%` responsive!). Resets cleanly after pausing or finding a real item.
- **Hint & Post-Solve Celebration:**
  - Hint smoothly pans toward an unfound item's quadrant and breathes a soft warm **spotlight ring** (`~22%` image width radius—guides discovery without instant spoiling!).
  - On final find: smooth `450ms` zoom-out to `1.0×` so all red circles glow together, `"ALL SPOTTED!"` stamp lands, and a scrollable **"Review All Jokes"** drawer lets players tap any caption to smoothly zoom straight to that detail.

### 1.6 Coloring Page / Color-by-Number (Tactile Print & Watercolor Studio)
- **Core Verb & 1.5s Affordance:** Pick a numbered colored pencil from the bottom tray → matching uncolored regions gently cross-hatch → tap any region to flood it with warm textured color!
- **Viewport Layout:**
  - **Portrait:** Folio (`38px`, includes Undo, `1×` zoom reset, **"Find Remaining" Radar Pulse**, and *Color-by-Number / Free Color* mode switch where supported) → Full-bleed line-art Canvas (`74–78%` height) → Bottom **Swatch Tray (`84–92px`)**: horizontal swipeable tray of chunky colored-pencil nibs / watercolor pans (`48×56px` hit targets!), each displaying its crisp number badge and a **radial progress ring** around the swatch that ticks to a checkmark + gently dims once `100%` of that color's regions are filled!
  - **Landscape:** Artwork left (`~76%`); right vertical swatch rail + utility tools.
  - **PC:** Full-height centered art page + wooden colored-pencil tray on right margin (`1–9` number shortcuts, wheel zoom, `Space`+drag pan).
- **Pre-Segmented High-DPI Region Flood-Fill (Zero Pixel-Halo Artifacts):**
  - Dual-layer asset architecture:
    1. **Lossless Indexed Region ID Map** (`regionId: 0..N`, pre-validated offline to ban leaks and unreachable `< 4px` micro-slivers, dilated `1px` underneath line edges).
    2. **Crisp Anti-Aliased Ink Line-Art Overlay** composited cleanly **above** the color buffer (`multiply` blend mode).
  - Tap hit-test is an exact `O(1)` lookup into the Region ID map (zero laggy runtime BFS flood-fill!).
  - **Paper-Tooth Bloom Animation:** Tapping a valid region reveals a radial watercolor/colored-pencil bloom expanding from the tap point over `260ms` with subtle paper grain + soft brush-fill foley!
- **Color-by-Number Assist, Loupe & "Find Remaining" Pulse Helper:**
  - Active swatch softly cross-hatches all remaining regions belonging to that number (warm neutral graphite hatch, zero harsh neon); guide numbers hide cleanly once a region is filled and scale legibly on zoom.
  - Wrong-number tap in Color-by-Number mode gives a gentle paper wobble + briefly highlights that region's actual number badge (never harsh!).
  - **Press-Hold Loupe:** Holding for `>= 140ms` pops the `92px` finger-offset loupe (`2.2×`) with a live nib crosshair—lifting the finger fills the exact targeted micro-region!
  - **"Find Remaining" Helper:** Tapping the sparkle-radar button (or tapping an active swatch that still has remaining spots) smoothly animates pan+zoom straight to the smallest uncolored region for the active color (or any remaining region) and pulses a concentric gold target ring—permanently killing the *"stuck at 99% hunting a 6px dot"* frustration!
- **Post-Solve Celebration:** Smooth zoom-out to `1.0×`, remaining guide numbers dissolve (`300ms`), warm diagonal paper sheen sweeps the finished art, `"MASTERPIECE!"` seal lands in the margin, and the page stays fully zoomable/admirable.

### 1.7 Connect the Numbers (Dot-to-Dot → "Color Your Drawing!")
- **Core Verb & 1.5s Affordance:** Dot `1` pulses warmly with a subtle directional cue toward `2`; drag continuously from `1 → 2 → 3...` (or tap `2`, `3`, `4`...) to ink the hidden picture!
- **Viewport Layout:**
  - **Portrait:** Folio (`38px`, live progress `14 / 45`, Hint, `1×` reset) → Full-bleed cream drawing sheet (`80–84%` height) → Slim bottom utility bar (`52px`: `Find Next Dot`, `Undo`, `Auto-Follow Camera` toggle).
  - **Landscape & PC:** Full-height hero canvas with compact right-margin progress + controls.
- **Sequential Magnetic Dot Snapping (`N → N+1`), Rubber-Band Line & Loupe:**
  - **Hybrid Fluid Control (Both Active Seamlessly):**
    1. **Continuous Pencil Drag:** Grab within `26px` CSS radius of active dot `N` and drag toward `N+1`. A crisp live **rubber-band graphite line** stretches from `N` to the nib while the **Finger-Offset Loupe** (`76px` above thumb) keeps dense dot clusters crystal clear!
    2. **Quick Tap-to-Connect:** Tapping directly on `N+1` smoothly strokes a hand-drawn ink line from `N → N+1` over `140ms`. Players can effortlessly switch between sweeping curves and tapping long jumps.
  - **Magnetic Lock & Zero-Lift Chaining:**
    - When the dragged nib enters within `22px` CSS radius of `N+1` (or crosses `N+1`'s hit disc during a fast flick), the line snaps cleanly onto `N+1`, commits a graceful quadratic Bézier curve (using authored curve control points where provided so silhouettes look hand-drawn, never jagged!), and **immediately advances the active anchor to `N+1` without lifting your thumb!** Players glide through `12 → 13 → 14 → 15` in one thrilling continuous stroke.
    - Touching wrong dots (`N+2`, `N+7`) causes a gentle damped number wobble on that dot without disconnecting the rubber-band line from `N`.
  - **Rising Chime Pitch:** Each sequential snap triggers a crisp pencil stroke + warm marimba/harp harmonic ascending a gentle pentatonic scale across streaks (gracefully resetting every 10 dots so it stays musical, never shrill).
  - **Find Next Dot Helper:** If zoomed in or lost in a 60-dot drawing, tapping `Find Next Dot` smoothly pans to frame `N` and `N+1` together with a subtle dotted compass pulse!
- **Signature Seamless *"Color Your Drawing!"* Transition:**
  1. Connecting the final dot triggers Beat 1 (`0ms → 550ms`): dot numbers fade softly away (`350ms`) while hidden interior line-art details (eyes, fur, window panes, shading lines) ink onto the page via a fountain-pen reveal (`450ms`)!
  2. Beat 2 (`550ms → 1150ms`): `"DRAWING COMPLETE!"` stamp lands in the margin.
  3. Beat 3 (`1150ms+`): Bottom ribbon spotlights **`🎨 Color Your Drawing!`** alongside `Next Page →`.
  4. Tapping **`Color Your Drawing!`** keeps the exact finished drawing live on screen (zero jarring reload!) and slides the **Coloring Studio Swatch Tray** up from the bottom (`320ms`), seamlessly passing the artwork's companion Region ID map into the Coloring engine!

---

## 2. Top Modern Puzzle Additions — Crisp Tactile Specs

### 2.1 Connections (`4×4` Category Grouper)
- **Layout:** Portrait = 4×4 crisp printed card grid (`~80×74px` tiles on `360px`, dynamic 1–2 line condensed-serif type `13–16px`, zero ellipsis truncation!) + 4 ink-dot mistake pips + bottom action bar (`Shuffle` · `Deselect` · `Submit`). Landscape/PC docks actions and remaining pips beside the 4×4 board.
- **Touch Choreography:**
  - Tap card: tactile stamp-press (`scale 0.96 → 1.0`, `110ms`), card inverts to charcoal ink; tapping a 5th card nudges the selection counter gently without silently unpicking an earlier tile.
  - `Submit` (`pointerup` only, enabled at exactly 4 selected): 4 tiles execute a crisp left-to-right anticipation hop (`80ms` stagger).
  - **Correct:** Smooth `380ms` FLIP glide merges the 4 tiles into a full-width printed tier banner (Yellow → Sage → Sky → Plum) revealing category name + words + ink-stamp thud.
  - **3-of-4 Near Miss:** Gentle shake + `One away...` printed note (`1.4s` dwell).
  - **Duplicate-Guess Guard:** Re-submitting an already-tried 4-tile combination shows `Already guessed!` with **zero life penalty**.
  - **Loss Payoff:** Remaining unsolved categories cascade open one-by-one (`450ms` cadence) so the player always gets the *"Aha!"* reveal.

### 2.2 Spot the Difference (Synchronized Dual-Viewport Showpiece)
- **Mandatory Responsive Auto-Flip:**
  - **Mobile Portrait (`390×844` / `360×660`):** **Top vs. Bottom** stacked with a crisp `4px` printed divider so each image spans `100%` viewport width (`~348–378px` wide)!
  - **Mobile Landscape (`844×390`) & PC (`1280×800+`):** Automatically flips to **Left vs. Right** open-book facing pages with zero state loss across rotation!
- **Synchronized Twin-Camera Rig:** Both frames share ONE normalized camera transform `(scale, tx, ty)`. Pinch-zooming or panning either image moves its twin in `60 FPS` lockstep so corresponding details remain perfectly aligned for rapid eye-flicks!
- **Dual-Tap Confirmation & Fairness:** Tapping the difference on *either* image immediately draws matching hand-drawn red-pencil circles on **both images simultaneously**. Inherits forgiving mobile hit-radius padding (`>= 44px` CSS equivalent), press-hold loupe, Hint dual-ring focus, and the sliding-window anti-mashing grace system.

### 2.3 Hidden Pictures (Editorial Ink-Seek)
- **Layout:** Full-bleed monochrome editorial ink scene (`74–78%` portrait height) + bottom scrollable **Visual Object Strip (`80–86px`)** displaying crisp silhouette icons paired with 1-word labels (`[🥄 Spoon]`, `[🌙 Moon]`, `[🐟 Fish]`) so players hunt exact shapes.
- **Tactile Payoff:** Smooth `1.0× → 4.5×` pinch-zoom + 1-finger pan + offset loupe. Tapping any bottom silhouette pops a crisp `1.5×` clarity card while held. Finding an object blooms warm **watercolor/ochre tint directly inside its disguised ink silhouette** (`350ms`) while a subtle sparkle arc checks off and tints its bottom strip icon! Inherits forgiving hit-slop and sliding-window anti-mashing grace.

### 2.4 Sudoku (`6×6` Mini & `9×9` Classic)
- **Layout:** Portrait = Folio (`38px`) → Square crisp grid (`344×344px` on `360px`, bold `2.5px` ink box rules, clean `3×3` sub-cell pencil notes) → Bottom **Number Dock (`~124px`)**: action row (`Undo` · `Erase` · `Pencil Notes` · `Hint` · `Digit-Lock`) above `1–9` (or `1–6`) paper keycaps (`>= 44px` height, each with a tiny subtle remaining-count pip that dims cleanly when all instances of that digit are placed!). Landscape docks a `3×3` keypad + vertical tools on the right; PC adds `1–9`, Arrow keys, `N`/`Space` for Notes, and `Shift+1–9` for instant note toggle.
- **Dual Flow (Cell-First + Digit-First):**
  - *Cell-First (Default):* Tap cell → highlights row/column/box + softly illuminates all matching digits on the board → tap digit to enter (or toggle note in Pencil Mode).
  - *Digit-First (Fast Flow):* Long-press (`260ms`) or double-tap any digit keycap to pin it; subsequent single taps on empty cells rapidly stamp that digit/note with zero back-and-forth!
- **Auto-Clean Notes, Honest Conflicts & Teaching Hints:**
  - Placing a pen digit automatically prunes that candidate from peer row/col/box pencil notes (fully reversible on Undo!).
  - Purely rule-based conflict highlighting flags duplicate digits in the same row/col/box in crisp editorial red ink immediately without spoiling the hidden solution.
  - Smart Hint highlights the exact constraining row/col/box with a 1-line logical deduction (*"Only this square in Box 5 can hold a 7"*) before offering 1-tap placement.

### 2.5 Queens / Star Battle (Region Logic)
- **Layout:** Portrait = Folio (`38px`) → Square `6×6`–`9×9` grid with soft vintage watercolor region washes + bold ink region borders (100% readable in grayscale/colorblind vision!) → Bottom utility bar (`56px`: `Undo` · `Auto-×` toggle · `Hint` · `Clear`). Landscape/PC docks the concise printed 3-rule reminder beside the board.
- **1-Tap `×`-First Cycle & Drag-to-Paint `×`:**
  - Single tap cycles **`Empty → × (eliminate) → 👑 (place crown) → Empty`** (putting `×` first matches elimination-heavy muscle memory and avoids accidental crown spam; double-tap quickly drops a `👑`; PC Right-Click toggles `👑` directly!).
  - **1-Finger Drag-to-Paint `×`:** Dragging across empty cells rapidly sweeps `×` marks in one continuous stroke—never overwriting placed `👑` crowns! Starting a drag on `×` sweeps erasures.
  - **Optional Auto-`×` Assist:** Placing a `👑` places lighter translucent pencil-`×` marks across its row, column, region, and 8 diagonal neighbors (automatically retracted if the `👑` is lifted!).
  - **Grace-Delayed Clash Alert (`280ms`):** Rule violations (same row/col/region or diagonal touch) draw a crisp red-ink clash indicator after `280ms` so fast double-taps cycling past `👑` don't flicker angrily.

### 2.6 Nonograms / Picross (`5×5`, `10×10`, `15×15`)
- **Layout:** Portrait = Folio (`38px`) → Grid + top/left clue strips (`15×15` enables smooth `1.0×–2.8×` pinch-zoom with **sticky frozen clue headers** so row/column numbers never scroll out of sight!) → Bottom chunky segmented mode toggle **`[ ■ Ink Fill | × Cross Out ]`** (`>= 48px` tall thumb switch!) + `Undo` + `Hint`. PC maps Left-Drag = Fill, Right-Drag = Cross Out.
- **Hard Axis-Locked Drag Painting (Zero Neighbor-Column Smears!):**
  - `pointerdown` sets the exact intent from tool + starting cell (`Fill Empty → Paint Fill`, `Fill Filled → Erase Fill`, etc.) and **never overwrites `×` when painting `■` (or `■` when painting `×`)**.
  - Stepping into the 2nd cell **hard-locks the drag axis (`ROW` or `COL`)** until release—thumbs can wander `25px` off-line and the stroke still paints dead-straight!
  - **Live Floating Run Counter Badge (`"5"`)** tracks beside the finger mid-drag so players never lose count on long lines.
- **Smart Clue Dimming & Color Reveal:** Completed runs dim automatically; completing a full line tints its clue header sage and optionally fills remaining blanks with light `×`. On solve, grid lines & `×` marks dissolve (`450ms`) into a **full-color miniature printed illustration** with its title revealed beneath!

### 2.7 Logic Grid Puzzles (Murdle / Dell Classic)
- **Layout:**
  - **Portrait (`360×660` / `390×844`):** Top `~54%` = crisp interactive Logic Grid (`3×3` or `4×4` blocks, pinch-zoomable up to `2.2×` with sticky headers on `4×4`); Bottom `~38%` = **Pinned Scrollable Printed Clue Cards** right beneath the grid (`min-height 44px` per card; tap a clue to cross it off in graphite, double-tap to star!). Compact tab toggle switches the lower pane between `Clues` and a live auto-synced `Notebook Summary` (*Suspect → Item → Place*).
  - **Landscape & PC:** Side-by-side split—Grid left, full Clue Sheet + live Notebook Summary right!
- **Tactile Precision:**
  - Tap cycles `Empty → × → ✓ → Empty`; axis-locked drag paints `×` rapidly inside a sub-block (never overwriting `✓`).
  - **Auto-Cross Elimination:** Confirming `✓` automatically places softer pencil-`×` marks across the rest of that row & column within that sub-block (cleanly undone if `✓` is removed, keeping manual `×` intact!).
  - **Crosshair Axis Guide:** Pressing/selecting any cell softly highlights its exact row label and column label so players never mark an off-by-one intersection.

### 2.8 Mazes & Zip (Continuous Path-Drawing)
- **Layout:** Portrait = Folio (`38px`) → Full-bleed Maze or Zip board (`76–82%` height) → Slim bottom utility bar (`54px`: `Undo` · `Backtrack to Fork` · `Hint` · `Restart`). Landscape/PC docks controls cleanly to the right + supports Arrow/WASD stepping.
- **Maze Corridor Physics:**
  - Generous `32px` grab radius around the current pencil tip.
  - **Corridor Wall-Sliding & 90° Corner Auto-Glide:** Finger velocity projects cleanly along open corridor centerlines instead of dead-stopping on wall friction; single-exit bends glide smoothly around corners!
  - **Live Backtracking:** Dragging backward over your own trail smoothly erases it like a pencil eraser; tapping any earlier point on your trail (or `Backtrack to Fork`) snaps cleanly back to that junction.
- **Zip (Hamiltonian Numbered Path) Corner-Cut Recovery:**
  - Continuous 1-finger drag `1 → 2 → 3 → ... → N` visiting every cell without crossing walls or your own ribbon.
  - **Diagonal L-Elbow Assist:** Because thumbs naturally cut `90°` turns diagonally on phones, moving diagonally from `(r, c)` to `(r+1, c+1)` checks whether exactly ONE orthogonal elbow (`(r+1, c)` or `(r, c+1)`) is valid and open—automatically routing the colored-pencil ribbon cleanly around the corner!
  - Checkpoints pop with ascending harmonic chimes; hitting a wall or skipping a sequence number produces a soft rubber bounce (never wiping your progress!).
- **Post-Solve Payoff:** A luminous golden spark races smoothly from `Start → Finish` (`1 → N`) along the solved path before the `"SOLVED!"` stamp lands.

---

## 3. Proposed Unified `PuzzlePage` Runtime Contract (`src/contracts/puzzle.ts`)

Designed for the Project Manager to review and lock in Gate 2 so **all 15+ puzzle engines** plug into the Book Shell with **zero split-brain coupling**, **zero native `<input>` hacks**, and **clean cross-page handoffs** (such as Dot-to-Dot → Coloring).

### 3.1 Architecture Split (Enforced Across Every Module in `src/puzzles/<kind>/`)
- **`engine.ts` (Pure Deterministic Logic):** Zero DOM, zero React/Canvas imports. Pure functions for `createInitialState`, `applyAction`, `evaluateProgress`, `getHint`, and `isSolved`—100% unit-testable in `tests/puzzles/` with deterministic Vitest suites.
- **`View.tsx` (Canvas/SVG Tactile Shell):** Thin high-DPI renderer & pointer-gesture translator consuming `PuzzlePageProps` and publishing semantic foley/progress/keyboard declarations.

### 3.2 Proposed TypeScript Interfaces

```ts
export type PuzzleKind =
  | 'crossword'
  | 'wordle'
  | 'word-search'
  | 'hangman'
  | 'whats-wrong'
  | 'coloring'
  | 'dot-to-dot'
  | 'connections'
  | 'spot-the-difference'
  | 'hidden-pictures'
  | 'sudoku'
  | 'queens'
  | 'nonogram'
  | 'logic-grid'
  | 'maze'
  | 'zip';

export type ViewportMode = 'mobile-portrait' | 'mobile-landscape' | 'desktop';

export interface ViewportMetrics {
  mode: ViewportMode;
  stageWidth: number;       // Exact available puzzle-stage CSS px (after shell folio & dock)
  stageHeight: number;
  dpr: number;              // Capped by QualityGovernor (<= 2.5)
  isTouchPrimary: boolean;  // Enables finger-offset loupe & touch hit-slop
  reducedMotion: boolean;   // Respects prefers-reduced-motion
}

/** Semantic audio cues resolved by Book Shell's real loudness-normalized foley engine */
export type FoleyCueId =
  | 'pencil_tap'
  | 'pencil_scratch_tick'
  | 'pencil_erase'
  | 'ink_write'
  | 'ink_stamp'
  | 'tile_flip_exact'
  | 'tile_flip_present'
  | 'tile_flip_absent'
  | 'tile_shake_invalid'
  | 'word_found_chime'
  | 'red_circle_scribble'
  | 'brush_bloom'
  | 'dot_connect_chime'
  | 'sketch_stroke_miss'
  | 'rule_clash_soft'
  | 'undo_rustle'
  | 'hint_chime'
  | 'solve_ripple'
  | 'solve_fanfare';

export interface FoleyOptions {
  pitchSemitones?: number;  // e.g. +1 per sequential Wordle green or Dot-to-Dot streak
  intensity?: number;       // 0.0..1.0
}

/** Custom paper-styled thumb-zone keyboard requested declaratively by the active puzzle */
export type ShellKeyboardLayout =
  | 'none'
  | 'qwerty'                // Crossword (optional Enter hidden), Wordle (Enter + Backspace)
  | 'alpha-az'              // Hangman (single-tap A-Z, no Enter/Backspace)
  | 'numpad-6'              // 6x6 Sudoku
  | 'numpad-9';             // 9x9 Sudoku

export type KeyVisualState =
  | 'default'
  | 'correct'
  | 'present'
  | 'absent'
  | 'disabled'
  | 'locked-active';        // e.g. pinned Digit-First key in Sudoku

export interface ShellKeyboardSpec {
  layout: ShellKeyboardLayout;
  showEnter?: boolean;
  showBackspace?: boolean;
  showPencilToggle?: boolean;
  pencilActive?: boolean;
  enterEnabled?: boolean;
  keyStates?: Record<string, KeyVisualState>;
  keyBadges?: Record<string, string>; // e.g. remaining digit count pips on Sudoku pad
}

/** Unified input event emitted by BOTH Shell touch docks AND physical PC keyboards */
export type KeyboardInputEvent =
  | { type: 'char'; char: string; shiftKey?: boolean }
  | { type: 'backspace' }
  | { type: 'enter' }
  | { type: 'arrow'; dir: 'up' | 'down' | 'left' | 'right' }
  | { type: 'toggle-pencil' }
  | { type: 'digit-lock'; digit: string | null };

export interface KeyboardInputChannel {
  subscribe(listener: (event: KeyboardInputEvent) => void): () => void;
}

export interface PuzzleProgress {
  ratio: number;            // 0.0..1.0 clamped
  completedUnits: number;   // e.g., 4 of 7 absurdities found, 28 of 45 dots connected
  totalUnits: number;
  mistakes?: number;
  statusLabel?: string;     // Crisp printed folio indicator, e.g. "4 / 7 FOUND"
}

export interface PuzzleFollowUpAction {
  type: 'handoff-coloring' | 'replay-harder';
  label: string;            // e.g. "Color Your Drawing!"
  targetPuzzleId?: string;
  handoffPayload?: Record<string, unknown>;
}

export interface PuzzleSolvePayload {
  outcome: 'solved' | 'revealed-loss';
  elapsedMs: number;
  hintsUsed: number;
  mistakes: number;
  cleanSolve: boolean;
  /** Ms the Shell waits for Beat 1 board ripple before dropping stamp + bottom ribbon (>= 650ms) */
  celebrationDwellMs: number;
  stampLabel?: string;      // e.g. "SOLVED!", "MASTERPIECE!", "ALL SPOTTED!"
  flavorNote?: string;      // Optional 1-line post-solve payoff (Wordle definition, joke summary)
  followUpAction?: PuzzleFollowUpAction;
}

export interface HintResult {
  applied: boolean;
  message?: string;         // Optional 1-line teaching note (e.g. Sudoku Naked Single explanation)
  cooldownMs?: number;
}

export interface PuzzleCapabilities {
  canUndo: boolean;
  canRedo: boolean;
  canHint: boolean;
  isZoomed: boolean;        // Lets Shell show a clean "1×" reset chip only when zoomed
}

export interface SavedPuzzleEnvelope<TState = unknown> {
  stateVersion: number;     // Protects players from stale localStorage schema crashes across updates
  state: TState;
}

/** Imperative commands exposed by every Puzzle Engine to Book Shell chrome (Undo / Hint / Reset) */
export interface PuzzleEngineHandle<TState = unknown> {
  requestHint(): HintResult;
  undo(): boolean;
  redo(): boolean;
  reset(): void;
  zoomReset?(): void;
  getSerializableState(): SavedPuzzleEnvelope<TState>;
}

/** Unified props contract injected by Book Shell into every Puzzle Page component */
export interface PuzzlePageProps<TData = unknown, TState = unknown> {
  puzzleId: string;
  puzzleKind: PuzzleKind;
  puzzleData: TData;
  savedState: SavedPuzzleEnvelope<TState> | null;
  viewport: ViewportMetrics;
  isSolvedLocked: boolean;  // True during/after post-solve admiration (keeps pan/zoom alive!)
  keyboardInput: KeyboardInputChannel;
  onKeyboardSpecChange: (spec: ShellKeyboardSpec) => void;
  onCapabilitiesChange: (caps: PuzzleCapabilities) => void;
  onStateChange: (nextState: SavedPuzzleEnvelope<TState>) => void;
  onProgress: (progress: PuzzleProgress) => void;
  onSolved: (payload: PuzzleSolvePayload) => void;
  onPlayFoley: (cue: FoleyCueId, options?: FoleyOptions) => void;
  engineRef: React.RefObject<PuzzleEngineHandle<TState> | null>;
}
```

### 3.3 Why This Contract Eliminates Drift & Split-Brain Bugs
1. **Single Keyboard Pipe (`keyboardInput` + `onKeyboardSpecChange`):** Puzzles never render duplicate keyboards or touch native `<input>` elements, AND physical PC keyboards work automatically across all word/number puzzles via the exact same event bus.
2. **Guaranteed Anti-`0ms`-Teardown (`celebrationDwellMs` + `isSolvedLocked`):** The Shell never unmounts the puzzle on `onSolved`; it waits `celebrationDwellMs` (`>= 650ms`), stamps the page, and slides a non-blocking ribbon into the bottom dock while keeping `InteractivePaperViewport` pan/zoom alive!
3. **First-Class Cross-Page Handoff (`followUpAction`):** Dot-to-Dot → *"Color Your Drawing!"* uses a typed contract hook instead of bespoke shell hacks.
4. **Clean Persistence (`savedState` + `onStateChange`):** Shell throttles saves cleanly to `localStorage` and survives mid-puzzle orientation flips (`Portrait ↔ Landscape`) without dropping a single stroke or zoom state.

---

## 4. "Rule of 5" Key Kinesthetic Decisions (What We Rejected & Why)

To prevent anchoring on Idea #1, we stress-tested alternative interaction models on the 3 highest-risk phone mechanics:

| Mechanic | Rejected Instincts (Killed) | Chosen Winning Mechanism |
| :--- | :--- | :--- |
| **Word Search Drag** | (1) Raw cell hover path (slips off diagonals); (2) Tap every letter one-by-one (tedious); (3) Magnifier-only click; (4) Scroll-enabled grid (hijacks swipe). | **8-Way Magnetic Ray Snap + `±6°` Diagonal Hysteresis + Floating Letter Preview Pill + Tap-Start/Tap-End Fallback.** |
| **Spot the Difference (Portrait)** | (1) Side-by-side tiny thumbnails (unplayable at `360px`); (2) Tab-flip Image A / Image B (destroys visual comparison!); (3) Independent zoom per image (misaligned headache); (4) Auto-flicker overlay (ruins game). | **Top-vs-Bottom Full-Width Stack in Portrait with Synchronized Lockstep Twin-Camera Zoom/Pan**, auto-flipping to **Side-by-Side** in Landscape/PC. |
| **Queens / Logic Grid Tap Order** | (1) `Empty → 👑 → ×` (causes constant premature conflict flashes & slows elimination); (2) Separate mandatory `👑 / ×` bottom tool toggle (doubles thumb travel); (3) Long-press for `×` (way too slow). | **1-Tap `Empty → × → 👑 → Empty` + 1-Finger Drag-to-Paint `×` (never overwriting `👑`/`✓`) + `280ms` clash grace delay.** |

---

## 5. Gameplay Pre-Mortem — Top 5 Mobile Touch Failure Modes & Binary Kill Criteria

*Pre-Mortem Premise:* Imagine it is 48 hours after our first playable build and the external Real-Time Game Tester graded it an **F** on a `360×660` phone. Here are the **5 exact failure modes** that would cause that F—and the binary **Kill Criteria** that make each one structurally impossible:

### Failure Mode 1 — Thumb Occlusion & Fat-Finger Miss Spiral
- **How It Kills Fun:** On `360×660`, a player's fingertip covers `~40×40px` of screen. Trying to tap a `14px` coloring petal, dot `#38`, or tiny absurdity fails 3 times in a row; players blame themselves and close the book.
- **Binary Kill Criterion:** **FAIL / KILL** if any interactive button or visual hotspot has an effective touch target `< 44×44` CSS px (after dynamic hit-slop padding), OR if *Coloring*, *Dot-to-Dot*, *What's Wrong?*, or *Hidden Pictures* ships without BOTH `>= 3.0×` pinch-zoom AND a finger-offset magnifying loupe (`>= 70px` above contact point, auto-repositioning away from top viewport edge).

### Failure Mode 2 — Gesture Fight (Scroll Hijack, Stray Pinch Ink & Diagonal/Axis Slip)
- **How It Kills Fun:** Dragging a diagonal word in Word Search triggers browser pull-to-refresh or scrolls the screen; dragging down a Nonogram column paints adjacent columns; putting a second finger down to pinch-zoom on Dot-to-Dot commits an ugly stray pencil line.
- **Binary Kill Criterion:** **FAIL / KILL** if any active puzzle stage lacks `touch-action: none` + `overscroll-behavior: contain`, OR Word Search lacks `8-way` magnetic ray snapping with diagonal hysteresis, OR Nonogram/Logic Grid drag-paint lacks `ROW/COL` axis locking, OR initiating a 2-finger pinch ever commits an unintended 1-finger ink stroke.

### Failure Mode 3 — Native OS Keyboard Ambush & Portrait Viewport Squash
- **How It Kills Fun:** Tapping a Crossword cell or Wordle tile opens the phone's OS keyboard, crushing viewport height by 45%, hiding the active clue offscreen, and creating janky double-scrolling.
- **Binary Kill Criterion:** **FAIL / KILL** if any puzzle focuses a native `<input>`/`<textarea>`/`contenteditable` during gameplay, OR if any puzzle on `360×660` Portrait overflows vertically (`scrollHeight > clientHeight`), clips controls, or forces scrolling between the active clue/board and the bottom thumb dock.

### Failure Mode 4 — The `0ms` Win Snatch & Muted Dopamine Cliff
- **How It Kills Fun:** The millisecond the final dot connects, final tile fills, or final region colors, the finished puzzle snaps away behind an opaque `"You Win!"` dialog—stealing the physical joy of seeing the completed printed page.
- **Binary Kill Criterion:** **FAIL / KILL** if any puzzle tears down or covers the completed board in `< 1200ms` after the winning move, omits a board-local completion animation before showing the stamp/ribbon, or blocks the user from admiring/zooming their solved page.

### Failure Mode 5 — Brute-Force Cheese vs. Clunky Friction Tax
- **How It Kills Fun:** Either visual search puzzles (*What's Wrong?*, *Spot the Difference*, *Hidden Pictures*) can be cheated in 5 seconds by furiously screen-mashing, OR puzzles force multi-click confirmation taxes (`tap → confirm → submit`), penalize duplicate Connections guesses, or strand players at `99%` hunting one 6px uncolored sliver.
- **Binary Kill Criterion:** **FAIL / KILL** if visual search puzzles lack the sliding-window anti-mashing cooldown (grace on misses 1–2, throttle on `>= 4` misses in `3.5s`), OR if core moves require `> 1` superfluous confirmation click, OR if *Coloring* / *Dot-to-Dot* lack a 1-tap camera-focus `"Find Next / Remaining"` helper.

---

*Ready for Gate 1 Cross-Examination & Gate 2 Contract Lock.*
