/**
 * Sprint 5 High Contrast Ink Accessibility Tokens (`SPRINT5_HIGH_CONTRAST_PUZZLES_AUDIT.md`):
 *
 * Reactive CSS custom-property tokens matching `src/styles/book.css` (`:root` +
 * `[data-high-contrast='true']`), with crisp fallbacks for isolated jsdom unit tests
 * where `book.css` is not loaded.
 *
 * When a player toggles `High Contrast Ink = ON` in Preferences:
 *  - `paperRule`: `#D5CCB8` (1.39:1) -> `#7A6747` (5.2:1 dark bronze-ink grid hairlines!)
 *  - `graphite`:  `#4A4E54` (7.3:1)  -> `#222428` (deep press charcoal for pencil notes!)
 *  - `ink`:       `#1C1B19` (15.6:1) -> `#0B0A09` (~19:1 crisp press black!)
 *  - `paper`:     `#F7F3E9`          -> `#FFFDF8` (bright archival cream!)
 */

import { PRINT_PALETTE } from '../../contracts';

export const PUZZLE_CSS_TOKENS = {
  paper: `var(--paper, ${PRINT_PALETTE.paper})`,
  paperWarm: `var(--paper-warm, ${PRINT_PALETTE.paperWarm})`,
  paperRule: `var(--paper-rule, ${PRINT_PALETTE.paperRule})`,
  ink: `var(--ink, ${PRINT_PALETTE.ink})`,
  graphite: `var(--graphite, ${PRINT_PALETTE.graphite})`,
  vermilion: `var(--vermilion, ${PRINT_PALETTE.vermilion})`,
  cobalt: `var(--cobalt, ${PRINT_PALETTE.cobalt})`,
  pressGreen: `var(--press-green, ${PRINT_PALETTE.pressGreen})`,
  ochre: `var(--ochre, ${PRINT_PALETTE.ochre})`,
  inkOnAccent: `var(--ink-on-accent, ${PRINT_PALETTE.inkOnAccent})`,
} as const;
