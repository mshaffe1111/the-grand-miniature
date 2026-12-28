/**
 * Art-Agnostic Modular Print-Medium Theme Layer for THE GRAND MINIATURE.
 * Allows instant whole-book restyling via data-book-theme="<id>" on .fb-root
 * without rewriting layout CSS.
 */

export type BookThemeId =
  | 'grand-miniature'
  | 'classic-digest'
  | 'risograph-almanac'
  | 'collage-zine'
  | 'pop-comic'
  | 'field-atlas';

export interface BookThemeDefinition {
  id: BookThemeId;
  label: string;
  tagline: string;
  /** Default spine accent hex for preview / metadata */
  spineHex: string;
  /** Default primary paper hex */
  paperHex: string;
}

export const BOOK_THEMES: Record<BookThemeId, BookThemeDefinition> = {
  'grand-miniature': {
    id: 'grand-miniature',
    label: 'The Grand Miniature',
    tagline: 'Sunlit archival letterpress, antique engraved brass hairlines, jewel press inks, and full-bleed Ultra-HD storybook plates.',
    spineHex: '#5E1D1B',
    paperHex: '#F7F3E9',
  },
  'classic-digest': {
    id: 'classic-digest',
    label: 'Classic Pocket Digest',
    tagline: 'Warm cotton-rag paper, crisp letterpress rules, and mid-century ink.',
    spineHex: '#6B2520',
    paperHex: '#F7F3E9',
  },
  'risograph-almanac': {
    id: 'risograph-almanac',
    label: 'Risograph Weird-Almanac',
    tagline: 'Two-tone soy-ink overprint, halftone dot grain, and tilted woodblock headlines.',
    spineHex: '#1D4E89',
    paperHex: '#F8F2E2',
  },
  'collage-zine': {
    id: 'collage-zine',
    label: 'Mixed-Media Collage Zine',
    tagline: 'Tactile newsprint cut-outs, hand-stamped borders, and fearless editorial tape.',
    spineHex: '#2C2A29',
    paperHex: '#F3ECE0',
  },
  'pop-comic': {
    id: 'pop-comic',
    label: 'Pop-Art Comic Annual',
    tagline: 'Ben-Day halftone print screens, bold ink keylines, and punchy off-register drop shadows.',
    spineHex: '#C23B2B',
    paperHex: '#FDF8E7',
  },
  'field-atlas': {
    id: 'field-atlas',
    label: 'Victorian Field Atlas',
    tagline: 'Engraved botanical linen stock, cartographic hairline grids, and brass-ink borders.',
    spineHex: '#26463B',
    paperHex: '#F4EFE2',
  },
};

export const DEFAULT_BOOK_THEME: BookThemeId = 'grand-miniature';
