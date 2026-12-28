# SPRINT 5 DESKTOP OPEN-BOOK SPREAD & KEYBOARD POLISH PLAN (`1280×800` / `1440×900+`)

**Author:** UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`)  
**Status:** Read-Only Blueprint (Authored During Sprint 4 Gold Freeze — Zero `src/`/`tests/`/`public/`/`content/` Edits)  
**Scope:** PC / Desktop open-book desk craft (`1280×800`, `1440×900`, `1920×1080`), conflict-free Desktop keyboard shortcuts & `?` Field Guide shortcut colophon, and 5–10 volume Desktop Collector Shelf ergonomics.

---

## 1. Conflict-Free Desktop Keyboard Shortcuts & `?` Field Guide Colophon

Read-only audit of `src/shell/BookShell.tsx:1597–1746` confirmed strong existing Desktop support (`Ctrl+Z` / `⌘Z` Undo, `Ctrl+Y` / `⌘⇧Z` Redo, `[` / `]` Page Flip, `Esc` Close Sheet, `Tab` / `Space` Crossword navigation, `1–9` / `F` / `X` / `Backspace` logic-pad entry) — and highlighted **one crucial anti-conflict rule**: bare letter keys (`A–Z`) type directly into QWERTY word puzzles (`Crossword`, `Wordle`, `Hangman`, `Cryptogram`, `Codeword`, `Jumble`, etc.), and bare arrow keys navigate grid cells inside puzzles. Therefore, global shortcuts MUST NEVER collide with typing or cell movement!

### Live + Sprint 5 Desktop Shortcut Matrix (`BookShell.tsx`)

| Shortcut | Scope | Action | Status |
| :--- | :--- | :--- | :--- |
| `Ctrl+Z` / `⌘Z` | All Undo-capable pages | Undo last move (`capabilities.canUndo`) | Live (`BookShell.tsx:1636`) |
| `Ctrl+Y` / `⌘⇧Z` | All Undo-capable pages | Redo (`capabilities.canRedo`) | Live (`BookShell.tsx:1638,1645`) |
| `[` / `]` or `Alt+←` / `Alt+→` | Active puzzle page | Flip to Previous / Next page (never steals bare `←`/`→` grid navigation!) | `[` `]` Live; add `Alt+←`/`Alt+→` in Sprint 5 |
| `?` (`Shift+/`) | Active puzzle page (no modal open) | Toggle `?` Field Guide sheet (zero collision with `A–Z` typing!) | Add in Sprint 5 |
| `Alt+H` (and bare `H` on non-QWERTY pages) | Active puzzle page (`capabilities.canHint`) | Request gentle Watchmaker Hint (bare `H` strictly disabled when `keyboardSpec.kind === 'qwerty'`) | Add in Sprint 5 |
| `P` (plus existing `F`, `X`, `1–9`, `Del`) | `logic-pad` grids (`Sudoku`, `Kakuro`, `Skyscrapers`, `Tectonic`, `Calcudoku`) | Toggle **Pencil** candidate notes (`tool: 'pencil'`) alongside `F` (Ink/Fill) and `X` (Mark ×) | `F`/`X`/`1–9` Live; add `P` in Sprint 5 |
| `Esc` | Any open sheet (`? Guide`, `Keepsake`, `Comfort`) | Dismiss modal & restore focus to originating trigger button | Dismiss Live; focus restore in Sprint 5 |

### Frameless Desktop Shortcut Colophon in `HowToPlaySheet.tsx`
- Render **strictly when `viewportMode === 'desktop'`** (zero extra lines on Mobile Portrait or Landscape!) right beneath the existing `Keyboard & Mouse` tip row (`HowToPlaySheet.tsx:1060–1067`):
  - Single engraved antique-brass hairline footer (`.fb-howto-kbd-bar`, zero boxy cards or pill clusters) displaying `<kbd className="fb-kbd-key">` letterpress keys tailored honestly to the current `puzzleKind`:
    - **Universal keys:** `Ctrl+Z` Undo · `Ctrl+Y` Redo · `[ ]` Flip Page · `Alt+H` Hint · `Esc` Close
    - **Contextual keys:** `Tab` Next Clue & `Space` Pivot (Crosswords) | `1–9` Digit & `P` Pencil (Number Logic) | `F` Fill & `X` Mark (Marking Logic)
- Mirror the same crisp micro-line beneath `[ ] Flip Page` in the Desktop right-hand companion margin (`BookShell.tsx`): `[ ] Flip Page · ? Guide · Ctrl+Z Undo` (`13px`, `--graphite` / `--ink` in High Contrast).

---

## 2. 5–10 Volume Desktop Collector Shelf Ergonomics (`CoverView` & `TocSheet`)

At `1280×800` and `1440×900`, the Cover and Gallery sit in two very different container widths:

| Surface | Desktop Container Width | 5–6 Volumes (`Vol. 01..04` + `Arcade` I/II) | 7–12 Volumes (`Vol. 01..10` + `Arcade` I/II) |
| :--- | :--- | :--- | :--- |
| **Desktop Cover (`CoverView.tsx`)** | `min(560px, 100%)` portrait collector annual (`book.css:705`) | Already overflows horizontally (`~795px > 512px` inner width). | Deep horizontal shelf (`~1,450px` total). |
| **Desktop Gallery (`TocSheet.tsx`)** | `min(1120px–1240px, 100vw - 64px)` full desk spread | Fits **all 6 volumes cleanly in 1 centered row** (`~820px < 1060px`, zero scroll needed!). | Overflows cleanly starting at **Vol. 07** (`9` total volumes). |

### Precision Desktop Shelf Polish Blueprint
1. **Frameless Brass `‹` / `›` Overflow Chevrons + Vertical-to-Horizontal Mouse Wheel (`CoverView.tsx`, `TocSheet.tsx`):**
   - Measure live overflow (`canScrollLeft = el.scrollLeft > 4`, `canScrollRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4`) via `onScroll` + `ResizeObserver`.
   - When all tabs fit (e.g., 5–6 volumes on Desktop Gallery), render **zero** scroll chevrons and **zero** edge fades — pure symmetrical editorial centering (`justify-content: center`).
   - Whenever `canScrollLeft || canScrollRight` is true (Desktop Cover at 5+ vols, Desktop Gallery at 7+ vols), show ONLY the active edge's soft cotton-rag feather + a frameless `44×44px` brass `‹` / `›` nudge button (`aria-label="Scroll earlier volumes"` / `"Scroll later volumes"`), AND map vertical mouse-wheel `deltaY` smoothly to `scrollLeft` on hover so desktop mouse users never struggle to reach `Vol. 04..10` or `Arcade II`.
2. **Editorial Hairline Divider Between Numbered Issues & Bonus Arcades:**
   - Insert a subtle `1px × 22px` antique-brass vertical divider rule (`aria-hidden="true"`, `.fb-volume-group-rule`) between the last main numbered issue (`Vol. 01..10`) and the first Bonus Arcade tab (`Arcade`, `Arcade II`) so players instantly distinguish serialized story volumes from evergreen Arcade workbenches at a glance.
3. **High-DPI Cover Thumbnail Crispness Inside Volume Tabs:**
   - Keep `.fb-volume-tab-thumb` at `22×28px` portrait miniature aspect ratio (`border: 1px solid rgba(28, 27, 25, 0.25)`, `object-fit: cover`) with `vol1..vol4` + `arcade` + `arcade2` thumbnails pre-verified (`0` broken icons, `0` speculative 404s).

---

## 3. Open-Book Desk Proportions & Comfort Polish (`1280×800` → `1440×900` / `1920×1080`)

1. **Responsive Wide-Monitor Open Spread Scaling (`>= 1400px`):**
   - Preserve our proven `1280×800` layout untouched (`10/10` Curio Checklist + Clue Peek + zero clipping).
   - Add a clean `@media (min-width: 1400px) and (min-height: 860px)` enhancement expanding `.fb-page-frame` max-width from `1120px` → `1240px` and `.fb-toc` max-width from `1120px` → `1220px`, with the right companion rail clamped cleanly (`clamp(304px, 27vw, 368px)`). This gives spacious `9×9` Sudoku, `7×7` Classic Crosswords, `8×8` Starlight Battle, and twin-plate Spot-the-Difference extra canvas clarity on `1440×900` laptops & desktop monitors while keeping text columns strictly within editorial reading measure (`<= 58ch`).
2. **Center-Spine Book Gutter Realism & Zero-Clutter Top Ribbon:**
   - Keep the top walnut-desk ribbon (`← Gallery`, `< Prev`, `Next >` | `? Guide`, `Hint`, `Undo`, `Redo`, `Keepsake`, `Comfort`, `Sound`) anchored cleanly in a single non-wrapping line, adding crisp native `title` tooltips showing each button's Desktop shortcut (`Undo (Ctrl+Z)`, `Redo (Ctrl+Y)`, `How to Play (?)`, `Previous Page ([)`, `Next Page (])`).
3. **4-Column Desktop Gallery Symmetry on 12-Page Issues (`Vol. 03`, `Vol. 04`, etc.):**
   - Verify 12-page issues (`Vol. 03`, `Vol. 04`) render in a spotless **4×3 symmetrical grid** at `1280×800` & `1440×900` (zero lonely orphan card on row 4!) while 9-page `Arcade II` renders a balanced **3×3 square grid** (with `p.01` hero callout cleanly aligned) and 5-page `Arcade` renders a balanced top-row/bottom-row composition.

---

## 4. Sprint 5 Desktop Definition of Done (Binary Gates)
- **Live Edge Verification at `1280×800` AND `1440×900` (Standard + High Contrast Ink):**
  - Keyboard shortcut suite verified live (`Ctrl+Z`/`Ctrl+Y`, `[`/`]`, `Alt+←`/`Alt+→`, `?` Guide toggle, `Esc` focus return, `P` Pencil toggle on logic grids, and ZERO collision when typing `H`/`P`/`Z` in Crossword/Wordle).
  - `?` Field Guide Desktop shortcut colophon renders `<kbd>` keys cleanly with zero horizontal wrap or overflow.
  - 6-volume & synthetic 10-volume Desktop Cover (`560px`) + Gallery (`1280×800` / `1440×900`) shelves show zero clipped tabs, zero false-positive scroll feathers when all tabs fit, and working `‹`/`›` brass arrows + mouse-wheel scroll when overflowing.
  - Zero console errors, `audit_static.py` `TOTAL FINDINGS: 0`, and every bundle chunk `< 500 kB`.
