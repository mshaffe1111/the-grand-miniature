# Sprint 5 High Contrast Ink Audit — Puzzle Grids, Hairlines & Pencil Marks (All 35 Views)

**Author:** Puzzle Mechanic Director (Blue Team)  
**Audit Mode:** 100% Read-Only (Sprint 4 Gold Freeze compliant — zero modifications to `src/`, `tests/`, `public/`, or `vite.config.ts`).

---

## Executive Discovery (High-Leverage Sprint 5 Accessibility Win!)

- **Book Shell (`src/styles/book.css`):** `[data-high-contrast='true']` already defines crisp high-contrast CSS custom properties:
  - `--paper`: `#F7F3E9` -> **`#FFFDF8`**
  - `--paper-rule`: `#D5CCB8` (`1.39:1` pale hairline) -> **`#7A6747`** (**`5.2:1` dark bronze-ink border!**)
  - `--ink`: `#1C1B19` -> **`#0B0A09`**
  - `--graphite`: `#4A4E54` -> **`#222...`** (deep press charcoal for pencil notes & secondary text)
- **Puzzle Views (`src/puzzles/*/*View.tsx`):** **`0` of 35 puzzle views currently consume `var(--*)` CSS variables or detect `[data-high-contrast='true']`!**
  - Instead, **21 views** bind cell borders to static `PRINT_PALETTE.paperRule` (`'#D5CCB8'`), **28 views** bind pencil notes & hints to static `PRINT_PALETTE.graphite` (`'#4A4E54'`), and **7 views** hardcode pale custom border hexes (`#EAD07E`..`#CBBFA6`, `1.37–1.64:1`).
  - As a result, toggling **`High Contrast Ink = ON`** sharpens the Book Shell chrome & keyboards beautifully, **while leaving interior puzzle grid hairlines and pencil marks unchanged!**

---

## 1. Specific Low-Contrast Inline Hexes Flagged Across `src/puzzles/`

### A. Static `PRINT_PALETTE` Hairlines & Pencil Marks (Not Reactive to `data-high-contrast`)
| Static Token | Hex & Baseline Contrast on `#F7F3E9` | Views Affected | High Contrast Target (`book.css`) |
| :--- | :--- | :---: | :--- |
| `PRINT_PALETTE.paperRule` | `#D5CCB8` (`1.39:1`) | **21 views** (`BrassFiligree`, `BrassHitori`, `Codeword`, `Coloring`, `DotToDot`, `GoldenThread`, `Hangman`, `HiddenPictures`, `LanternTents`, `MazeZip`, `MiniCrossword`, `Murdle`, `Nonogram`, `Queens`, `SpotDiff`, `Sudoku`, `WordLadder`, `WordSearch`, `Wordle`, etc.) | `var(--paper-rule, #D5CCB8)` -> **`#7A6747` (`5.2:1`)** |
| `PRINT_PALETTE.graphite` | `#4A4E54` (`7.3:1`, soft in bright sun on small pencil notes) | **28 views** (all digit-pad pencil marks, clue counters, sub-labels) | `var(--graphite, #4A4E54)` -> **`#222` (`~14:1`)** |
| `PRINT_PALETTE.ink` | `#1C1B19` (`15.6:1`) | All 35 views | `var(--ink, #1C1B19)` -> **`#0B0A09` (`~19:1`)** |
| `PRINT_PALETTE.paper` / `paperWarm` | `#F7F3E9` / `#EDE6D6` | All 35 views | `var(--paper, #F7F3E9)` / `var(--paper-warm, #EDE6D6)` |

### B. Hardcoded Pale Inline Borders (`< 1.65:1` on Paper)
| Hex | Contrast on `#F7F3E9` | Views Affected | Sprint 5 Fix |
| :--- | :---: | :--- | :--- |
| `#EAD07E` | `1.37:1` | `WordSearchView.tsx` | Route decorative hairline borders to `var(--paper-rule, #EAD07E)` |
| `#D6C8AC` | `1.49:1` | `ConnectionsView.tsx`, `CrossWordleView.tsx`, `LanternGalleryView.tsx` | Route cell/card borders to `var(--paper-rule, #D6C8AC)` |
| `#D4C7AC` | `1.51:1` | `LetterWheelView.tsx` | Route Found Words divider to `var(--paper-rule, #D4C7AC)` |
| `#CFC1A2` | `1.61:1` | `NonogramView.tsx` | Route inner nonogram hairlines to `var(--paper-rule, #CFC1A2)` |
| `#CBBFA6` | `1.64:1` | `ColoringView.tsx` | Route swatch borders to `var(--paper-rule, #CBBFA6)` |

### C. Mid-Tone Inline Text (`< 4.5:1` WCAG AA on Paper)
| File & Line | Hex & Contrast | Context | Sprint 5 Fix |
| :--- | :---: | :--- | :--- |
| `RebusView.tsx:L669` | `#7A7162` (`4.34:1`) | `"1st"` muted badge in `rb06-second-hand` | Darken to `var(--graphite, #5B5449)` (`> 6.5:1`) |
| `RebusView.tsx:L681` | `#9A9182` (`2.81:1`) | Intentionally muted `"HAND"` (`1st`) in `rb06-second-hand` | Under High Contrast, sharpen to `var(--graphite, #6A6256)` (`opacity: 0.85` -> `> 5.0:1`) while keeping `"2nd HAND"` visually bolder & ruby-accented! |

*(All other text colors across all 35 puzzle views already clear WCAG AA `>= 4.5:1`! And the 4 `opacity <= 0.65` lines found are strictly `@keyframes` pulse animations, never resting text.)*

---

## 2. Zero-Overhead Sprint 5 Implementation Architecture (`PUZZLE_CSS_TOKENS`)

Create a tiny shared token map **`src/puzzles/shared/puzzleThemeVars.ts`** (zero contract changes, zero React context re-renders, 100% automatic CSS cascade when Book Shell toggles `[data-high-contrast='true']`!):

```ts
/**
 * Reactive CSS-variable equivalents of PRINT_PALETTE for DOM puzzle views.
 * Automatically sharpen borders (`#D5CCB8 -> #7A6747`), pencil marks (`#4A4E54 -> #222`),
 * and paper/ink contrast whenever Book Shell sets `[data-high-contrast='true']`!
 * (Keep raw hex `PRINT_PALETTE` strictly for Canvas 2D `ctx.fillStyle` / `ctx.strokeStyle`.)
 */
export const PUZZLE_CSS_TOKENS = {
  paper: 'var(--paper, #F7F3E9)',
  paperWarm: 'var(--paper-warm, #EDE6D6)',
  paperKeycap: 'var(--paper-keycap, #FDFBF6)',
  paperRule: 'var(--paper-rule, #D5CCB8)',
  ink: 'var(--ink, #1C1B19)',
  graphite: 'var(--graphite, #4A4E54)',
  vermilion: 'var(--vermilion, #C23B2B)',
  cobalt: 'var(--cobalt, #1D4E89)',
  pressGreen: 'var(--press-green, #266541)',
} as const;
```

### Priority Rollout Order in Sprint 5
1. **Tier 1 (High-Density Grids & Pencil Marks — Highest Visual Impact):**
   - `SudokuView`, `BrassKakuroView`, `ClockworkSkyscrapersView`, `ClockworkTectonicView`, `GildedCalcudokuView`, `NonogramView`, `MiniCrosswordView`, `CodewordView`, `MurdleView`, `BrassFiligreeView`, `BrassHitoriView`, `BrassNurikabeView`, `LanternTentsView`, `StarlightBattleView`.
2. **Tier 2 (Word & Card Games):**
   - `WordleView`, `CrossWordleView`, `ConnectionsView`, `ClockworkJumbleView`, `WordSearchView`, `LetterWheelView`, `CryptogramView`, `WordLadderView`, `HangmanView`, `RebusView` (incl. `L669`/`L681` contrast lift).
3. **Tier 3 (Canvas Views):**
   - `DotToDotView` (read `getComputedStyle` `--ink` for pin labels & guide stroke under High Contrast) & `ColoringView` swatch frame borders.

---

## 3. Binary Sprint 5 Verification Gate (DoD)
1. **CSS-Var Reactivity Proof:** Vitest DOM audit asserts grid hairlines & pencil notes in Tier 1 views reference `var(--paper-rule` / `var(--graphite` (zero hardcoded `#D5CCB8` / `#D6C8AC` grid borders).
2. **WCAG AA Text Floor:** Static hex-contrast scan across `src/puzzles/` confirms **0** non-disabled resting text colors `< 4.5:1` on `#F7F3E9` (resolving `RebusView.tsx:L669` & `L681`).
3. **Red-Team Live Visual Check:** Toggle `High Contrast Ink` ON inside Sudoku 9×9, Brass Filigree, and Mini Crossword at `360×660` & `1280×800` and verify visually darker cell hairlines (`#7A6747`) and crisp charcoal pencil notes (`#222`).
