/**
 * Visual How-to-Play Field Guide Loader covering ALL 35 canonical PuzzleKinds.
 * Consumes content/shared/how-to-play-copy.json + Sprint 4 copy catalogs via sprint4GuidesPrestage
 * as single source of truth, resolving typeAliases cleanly to official steps, proTips, and menu subtitles.
 */

import rawHowToPlay from '../../content/shared/how-to-play-copy.json';
import rawVol6LivingWit from '../../content/vol6/living-world-wit-vol6.json';
import type { PuzzleKind } from '../contracts/puzzle';
import {
  SPRINT4_HOW_TO_PLAY_GUIDES,
  SPRINT4_PRESTAGE_KINDS,
  isSprint4PrestageKind,
} from './sprint4GuidesPrestage';

interface RawGuideEntry {
  type: string;
  aliases: string[];
  displayName: string;
  steps: [string, string, string];
  proTip: string;
}

interface RawMenuSubtitleEntry {
  pageId: string;
  pageNumber: number;
  type: string;
  shortTitle: string;
  menuSubtitle: string;
  isMetaVault?: boolean;
}

interface RawHowToPlayFile {
  typeAliases: Record<string, string>;
  puzzleGuides: RawGuideEntry[];
  issue1MenuSubtitles: RawMenuSubtitleEntry[];
}

export interface HowToPlayGuide {
  kind: PuzzleKind;
  title: string;
  steps: [string, string, string];
  proTip: string;
  touchTip: string;
  desktopTip: string;
}

const DATA = rawHowToPlay as unknown as RawHowToPlayFile;

const CONTROLS_BY_KIND: Record<PuzzleKind, { touchTip: string; desktopTip: string }> = {
  'mini-crossword': {
    touchTip: 'Tap cells directly or tap ⇄ on the paper keyboard to switch direction.',
    desktopTip: 'Type A–Z directly, Space flips direction, Tab jumps to the next clue.',
  },
  'classic-crossword': {
    touchTip: 'Tap squares to focus; tap ⇄ to swap Across and Down anytime.',
    desktopTip: 'Type A–Z, press Space to pivot direction, Tab for next clue.',
  },
  'whats-wrong': {
    touchTip: 'Pinch to zoom, hold gently for the loupe, tap absurdities cleanly.',
    desktopTip: 'Scroll wheel zooms in, drag pans the plate, click absurdities to circle.',
  },
  'dot-to-dot': {
    touchTip: 'Tap dots in order or glide your finger along the numbered trail.',
    desktopTip: 'Click numbered pins sequentially; scroll to zoom, Ctrl+Z/Ctrl+Y to Undo/Redo.',
  },
  coloring: {
    touchTip: 'Pinch to zoom into small glass facets, then tap or brush to shade with color.',
    desktopTip: 'Paint with studio brushes or tap panels, scroll to zoom, Ctrl+Z/Ctrl+Y to Undo/Redo.',
  },
  nonogram: {
    touchTip: 'Drag across rows or columns with ■ Fill or × Mark selected.',
    desktopTip: 'Click or drag cells; press F for Fill, X for Mark ×, Ctrl+Z/Ctrl+Y to Undo/Redo.',
  },
  wordle: {
    touchTip: 'Tap letters on the paper keyboard, then tap ENTER to stamp.',
    desktopTip: 'Type A–Z on your keyboard, Enter submits, Backspace erases.',
  },
  'word-search': {
    touchTip: 'Touch and glide straight across letters in any of 8 directions.',
    desktopTip: 'Click and drag straight across letters from start to finish.',
  },
  hangman: {
    touchTip: 'Tap letters on the bottom keyboard; used letters dim automatically.',
    desktopTip: 'Type A–Z directly to test letters at full speed.',
  },
  connections: {
    touchTip: 'Tap four tiles to group them; use Shuffle to spot fresh connections.',
    desktopTip: 'Click four tiles to group them, then click Submit.',
  },
  rebus: {
    touchTip: 'Type letters on the bottom keyboard and tap ENTER to verify.',
    desktopTip: 'Type letters directly and hit Enter to verify your answer.',
  },
  murdle: {
    touchTip: 'Tap grid boxes to cycle blank → × → ✓ effortlessly.',
    desktopTip: 'Click boxes to mark × or ✓; Ctrl+Z/Ctrl+Y undoes or redoes marks.',
  },
  'spot-the-difference': {
    touchTip: 'Pinch-zoom and pan both scenes together; tap differences on either.',
    desktopTip: 'Scroll to zoom synchronized twin plates and click differences.',
  },
  'hidden-pictures': {
    touchTip: 'Pinch-zoom into fine artwork and tap camouflaged objects.',
    desktopTip: 'Scroll to zoom, drag to explore, and click each hidden item.',
  },
  sudoku: {
    touchTip: 'Tap a square, then tap digits 1–9 or Pencil Notes below.',
    desktopTip: 'Click a cell and press 1–9; Backspace erases, Ctrl+Z/Ctrl+Y for Undo/Redo.',
  },
  queens: {
    touchTip: 'Tap cells to cycle blank → × → ♛; drag to mark multiple × quickly.',
    desktopTip: 'Click cells to place × or ♛; Ctrl+Z/Ctrl+Y steps backward or forward.',
  },
  cryptogram: {
    touchTip: 'Tap any cipher tile, then tap its decoded letter on the keyboard.',
    desktopTip: 'Click a cipher letter and type A–Z; Backspace clears the mapping.',
  },
  codeword: {
    touchTip: 'Tap a numbered square and assign its letter on the bottom keyboard.',
    desktopTip: 'Click a numbered square and press A–Z to decode all matches.',
  },
  'word-ladder': {
    touchTip: 'Tap a rung and type its next word below.',
    desktopTip: 'Click any rung, type letters A–Z, and press Enter.',
  },
  'maze-zip': {
    touchTip: 'Press Start and glide through cells; drag backward to unwind.',
    desktopTip: 'Click and drag from Start through waypoints; Ctrl+Z undoes.',
  },
  'letter-wheel': {
    touchTip: 'Tap brass wheel petals to spell, Shuffle to spin, and Enter to bank.',
    desktopTip: 'Type wheel letters directly on your keyboard, Space shuffles, Enter banks.',
  },
  'clockwork-bridges': {
    touchTip: 'Drag between two islands (or tap a bridge lane) to cycle 1 → 2 → clear.',
    desktopTip: 'Click or drag between brass islands; Ctrl+Z/Ctrl+Y undoes or redoes spans.',
  },
  'gilded-calcudoku': {
    touchTip: 'Tap a square, then enter digits 1 through the grid size (e.g., 1–5 or 1–6) or toggle Pencil Notes on the pad.',
    desktopTip: 'Click a cell and press digits 1 through the grid size (e.g., 1–5 or 1–6); Backspace erases, Ctrl+Z/Ctrl+Y undoes.',
  },
  'lantern-gallery': {
    touchTip: 'Tap a floor tile to cycle blank → lantern → × mark.',
    desktopTip: 'Click tiles to place lanterns or × marks; Ctrl+Z/Ctrl+Y steps history.',
  },
  'cross-wordle': {
    touchTip: 'Tap one unlocked tile, then tap another to swap them cleanly in place.',
    desktopTip: 'Click any two unlocked tiles to swap them; Ctrl+Z/Ctrl+Y undoes or redoes.',
  },
  'clockwork-jumble': {
    touchTip: 'Tap scrambled tiles (or type below) to place letters; tap a slot to lift.',
    desktopTip: 'Type A–Z directly to fill the active row; Enter checks, Backspace lifts.',
  },
  'brass-filigree': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['brass-filigree'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['brass-filigree'].desktopTip,
  },
  'golden-thread': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['golden-thread'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['golden-thread'].desktopTip,
  },
  'brass-kakuro': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['brass-kakuro'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['brass-kakuro'].desktopTip,
  },
  'lantern-tents': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['lantern-tents'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['lantern-tents'].desktopTip,
  },
  'clockwork-skyscrapers': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['clockwork-skyscrapers'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['clockwork-skyscrapers'].desktopTip,
  },
  'starlight-battle': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['starlight-battle'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['starlight-battle'].desktopTip,
  },
  'clockwork-tectonic': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['clockwork-tectonic'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['clockwork-tectonic'].desktopTip,
  },
  'brass-hitori': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['brass-hitori'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['brass-hitori'].desktopTip,
  },
  'brass-nurikabe': {
    touchTip: SPRINT4_HOW_TO_PLAY_GUIDES['brass-nurikabe'].touchTip,
    desktopTip: SPRINT4_HOW_TO_PLAY_GUIDES['brass-nurikabe'].desktopTip,
  },
  'leap-spell': {
    touchTip: 'Tap any letter peg to light open jump holes two squares away, then tap a glowing socket.',
    desktopTip: 'Click any peg and click a lit landing hole; use Step Back or Reset anytime.',
  },
  'ortho-twins': {
    touchTip: 'Tap the brass compass D-pad or swipe directly on the courtyard; Silver always turns 90° CW.',
    desktopTip: 'Press Arrow keys or WASD (or click the D-pad) to steer Gold while Silver steps 90° CW.',
  },
  'bit-cascade': {
    touchTip: 'Tap open 0 relays to plant or lift seed 1s; Gold Targets (◎) and Red Guards (×) never hold seeds.',
    desktopTip: 'Click open 0 relays to toggle seeds and watch the wave ripple across the matrix.',
  },
  'brass-tension': {
    touchTip: 'Tap any green-glowing pin whose number matches its row gauge plus column gauge.',
    desktopTip: 'Click armed Gold (+1) circles or Copper (-1) octagons in exact sequence; Step Back unwinds.',
  },
  'stride-sort': {
    touchTip: 'Tap a numbered tile K to auto-leap if only one partner exists, or tap a glowing ±K landing tile.',
    desktopTip: 'Click any numbered brass tile to swap it exactly K spaces left or right; aim for Par!',
  },
  'self-count': {
    touchTip: 'Tap an open square and pick a digit on the paper number pad below; green ✓ marks exact counts.',
    desktopTip: 'Click a cell and press 1–5 (or Arrow keys to move, Backspace to clear).',
  },
  'twin-press': {
    touchTip: 'Tap squares on the bottom Brass Stamp Carver to toggle raised teeth and watch the proof update.',
    desktopTip: 'Hover or click stamp squares to highlight both upright (blue) and rotated (gold) hits.',
  },
  'sum-twin': {
    touchTip: 'Tap a top slot and pick any active key on the paper keyboard; impossible keys dim automatically.',
    desktopTip: 'Type A–Z directly, Backspace or Undo snaps straight back to the edited column, Arrows move.',
  },
};

const FALLBACK_GUIDES: Partial<
  Record<PuzzleKind, { displayName: string; steps: [string, string, string]; proTip: string }>
> = {
  'clockwork-bridges': {
    displayName: 'Clockwork Bridges',
    steps: [
      'Link numbered brass islands straight across or down with one or two bridges.',
      'Each island number shows the exact total of bridges attached to it.',
      'Bridges never cross, and every island must join into one single network.',
    ],
    proTip: 'Corner 4s and edge 6s lock double bridges immediately.',
  },
  'gilded-calcudoku': {
    displayName: 'Gilded Calcudoku',
    steps: [
      'Place each digit once per row and column—just like a mini Sudoku.',
      'Each bold brass cage shows a target number and math operation (+, −, ×, ÷).',
      'Digits inside a cage must combine using that operation to hit the target.',
    ],
    proTip: 'Fill single-cell freebie cages first, then crack multiplication cages.',
  },
  'lantern-gallery': {
    displayName: 'Lantern Gallery',
    steps: [
      'Place brass lanterns in open corridors to light every floor tile.',
      'Lanterns shine horizontally and vertically until blocked—never let two glare directly.',
      'Numbered wall blocks tell how many lanterns must sit orthogonally beside them.',
    ],
    proTip: 'Mark × around 0 walls first, then satisfy 4 and corner 2 walls.',
  },
  'cross-wordle': {
    displayName: 'Cross-Wordle',
    steps: [
      'Swap brass letter tiles across the waffle grid to spell six crossing five-letter words.',
      'Emerald tiles are locked right; amber belongs elsewhere in that word; slate belongs elsewhere.',
      'Solve all three across and three down words before your fifteen brass swaps run out.',
    ],
    proTip: 'Tap any 1A–3D badge to read a clue, and swap corner junctions into emerald first.',
  },
  'letter-wheel': {
    displayName: 'Letter Wheel',
    steps: [
      'Tap wheel letters to spell everyday words of four or more letters.',
      'Every valid word must include the central brass letter at least once.',
      'Letters may repeat—hit Shuffle to spark fresh combos and chase the pangram.',
    ],
    proTip: 'Hunt the pangram using all seven letters—it scores a huge bonus.',
  },
  'clockwork-jumble': {
    displayName: 'Clockwork Jumble',
    steps: [
      'Unscramble each row of jumbled brass letter tiles into an everyday word.',
      'Every solved word drops its circled brass-gear letters into the bonus tray.',
      'Arrange those bonus letters to crack the illustrated workshop punchline.',
    ],
    proTip: 'Tap Shuffle on a stubborn word—fresh letter orders make answers pop.',
  },
  'leap-spell': {
    displayName: 'Leap-Spell',
    steps: [
      'Tap any letter peg to light up open jump holes two squares away.',
      'Tap a lit hole to leap over the middle peg and stamp its letter into the Word Rail.',
      'Clear down to one standing peg—it snaps in last to spell a real English word.',
    ],
    proTip: 'Work backward from the ending letter—the last standing peg fills the final slot!',
  },
  'ortho-twins': {
    displayName: 'Ortho-Twins',
    steps: [
      'Tap a direction arrow (or swipe) to step Gold—Silver always steps 90° clockwise.',
      'Press one walker against a courtyard wall to hold it steady while its twin moves freely.',
      'Land Gold and Silver on their matching pedestals on the exact same step!',
    ],
    proTip: 'Stuck out of sync? Park one walker against a corner wall to realign its twin.',
  },
  'bit-cascade': {
    displayName: 'Bit-Cascade',
    steps: [
      'Tap open 0 relays to plant your allotted 2 or 3 seed 1s.',
      'Every 0 touching two or more orthogonal neighbor 1s flips to 1 in a chain wave.',
      'Light every Gold Target (◎) while keeping every Red Guard (×) untouched at 0.',
    ],
    proTip: 'Shield every Red Guard (×) by letting at most one of its four neighbors flip to 1.',
  },
  'brass-tension': {
    displayName: 'Brass Tension',
    steps: [
      'Find a pin whose printed number equals its current row gauge plus column gauge.',
      'Tap Gold +1 circles to raise both gauges, or Copper -1 octagons to lower them.',
      'Press every pin in exact order without stranding any remaining pin out of reach.',
    ],
    proTip: 'Think one tap ahead—pressing a pin changes gauges across its whole row and column.',
  },
  'stride-sort': {
    displayName: 'Stride-Sort',
    steps: [
      'Tap any numbered tile K to leap-swap it with the tile sitting exactly K spaces away.',
      'Single-partner tiles auto-leap on one tap; two-way tiles light both landing spots.',
      'Arrange the entire row from 1 upward—match or beat Par to earn a Gold Seal!',
    ],
    proTip: 'Big numbers can only leap from the tray’s outer ends—anchor large tiles early!',
  },
  'self-count': {
    displayName: 'Self-Count',
    steps: [
      'Tap a square and enter 1 to the grid size (1–4 on 4×4, 1–5 on 5×5).',
      'Count every matching digit across that cell’s row and column, including itself once.',
      'Make every square in the grid tell the exact truth about its own count.',
    ],
    proTip: 'A 1 must stand completely alone in its row and column—lock 1s first to narrow neighbors.',
  },
  'twin-press': {
    displayName: 'Twin-Press',
    steps: [
      'Tap squares on the blank stamp block to carve or clear raised teeth.',
      'Watch your live proof stamp twice: once upright and once turned 90°.',
      'Match every blank, light-ink, and dark double-struck square on the target sheet.',
    ],
    proTip: 'Lock dark squares first—both twin spots need teeth—then clear every blank pair.',
  },
  'sum-twin': {
    displayName: 'Sum-Twin',
    steps: [
      'Tap a top slot and pick any active letter (impossible keys dim automatically).',
      'Watch the matching bottom letter auto-calculate so Top + Bottom equals the column sum.',
      'Win when both rows spell two distinct, everyday English words at the same time.',
    ],
    proTip: 'Check extreme sums first—small totals force A–E letters, big totals force late ones.',
  },
};

function findRawGuideOrNull(kind: string): RawGuideEntry | null {
  const canonicalType = DATA.typeAliases[kind] ?? kind;
  return (
    DATA.puzzleGuides.find((g) => g.type === canonicalType || g.type === kind) ??
    DATA.puzzleGuides.find((g) => g.aliases.includes(kind)) ??
    null
  );
}

const ALL_KINDS: PuzzleKind[] = [
  'mini-crossword',
  'classic-crossword',
  'wordle',
  'word-search',
  'hangman',
  'whats-wrong',
  'dot-to-dot',
  'coloring',
  'nonogram',
  'connections',
  'rebus',
  'murdle',
  'spot-the-difference',
  'hidden-pictures',
  'sudoku',
  'queens',
  'cryptogram',
  'codeword',
  'word-ladder',
  'maze-zip',
  'letter-wheel',
  'clockwork-bridges',
  'gilded-calcudoku',
  'lantern-gallery',
  'cross-wordle',
  'clockwork-jumble',
  ...SPRINT4_PRESTAGE_KINDS,
  'leap-spell',
  'ortho-twins',
  'bit-cascade',
  'brass-tension',
  'stride-sort',
  'self-count',
  'twin-press',
  'sum-twin',
];

export const HOW_TO_PLAY_GUIDES: Record<PuzzleKind, HowToPlayGuide> = ALL_KINDS.reduce(
  (acc, kind) => {
    if (isSprint4PrestageKind(kind)) {
      const s4 = SPRINT4_HOW_TO_PLAY_GUIDES[kind];
      acc[kind] = {
        kind,
        title: s4.title.replace(/^How to Play\s+/i, ''),
        steps: s4.steps,
        proTip: s4.proTip,
        touchTip: s4.touchTip,
        desktopTip: s4.desktopTip,
      };
      return acc;
    }
    const raw = findRawGuideOrNull(kind);
    const fallback = FALLBACK_GUIDES[kind];
    const controls = CONTROLS_BY_KIND[kind];
    const resolved = raw ?? fallback ?? DATA.puzzleGuides[0]!;
    acc[kind] = {
      kind,
      title: resolved.displayName,
      steps: resolved.steps,
      proTip: resolved.proTip,
      touchTip: controls.touchTip,
      desktopTip: controls.desktopTip,
    };
    return acc;
  },
  {} as Record<PuzzleKind, HowToPlayGuide>,
);

export interface HowToPlayVolumeContext {
  volumeId?: string;
  issueNumber?: number;
  pageTitle?: string;
  pageId?: string;
}

export interface Vol6KeeperTipEntry {
  pageNumber: number;
  pageId: string;
  kind: PuzzleKind | string;
  tip: string;
}

/** All 13 Issue No. 06 ("The Sunken Lighthouse Library") world-contextual Keeper's Tips */
export const VOL6_KEEPERS_TIPS: readonly Vol6KeeperTipEntry[] = Array.isArray(
  (rawVol6LivingWit as { keepersTips?: { byPage?: unknown } }).keepersTips?.byPage,
)
  ? (
      rawVol6LivingWit as {
        keepersTips: { byPage: Vol6KeeperTipEntry[] };
      }
    ).keepersTips.byPage
  : [];

export function getVol6KeepersTip(
  kind: PuzzleKind | string,
  pageId?: string,
): string | null {
  if (pageId) {
    const exact = VOL6_KEEPERS_TIPS.find((entry) => entry.pageId === pageId);
    if (exact?.tip) return exact.tip;
    if (/^v6-p03-(?:dot-to-dot|coloring)-/i.test(pageId)) {
      const studio = VOL6_KEEPERS_TIPS.find((entry) =>
        /^v6-p03-(?:dot-to-dot|coloring)-/i.test(entry.pageId),
      );
      if (studio?.tip) return studio.tip;
    }
  }
  const byKind = VOL6_KEEPERS_TIPS.find(
    (entry) =>
      entry.kind === kind ||
      (kind === 'dot-to-dot' && entry.kind === 'coloring'),
  );
  return byKind?.tip ?? null;
}

/** World-authentic Field Guide tip attribution across all 10 anthology volumes & Brass Arcades */
export function getVolumeTipHeading(volumeId?: string, issueNumber?: number): string {
  const id = (volumeId ?? '').trim().toLowerCase();
  if (id === 'originals') return 'Inventor\u2019s Tip';
  if (id === 'arcade' || id === 'arcade2') return 'Watchmaker\u2019s Tip';
  const num =
    id.startsWith('vol') && /^\d+$/.test(id.slice(3))
      ? Number(id.slice(3))
      : typeof issueNumber === 'number'
        ? issueNumber
        : 1;
  switch (num) {
    case 2:
      return 'Navigator\u2019s Tip';
    case 3:
      return 'Maestro\u2019s Tip';
    case 4:
      return 'Conductor\u2019s Tip';
    case 5:
      return 'Botanist\u2019s Tip';
    case 6:
      return 'Keeper\u2019s Tip';
    case 7:
      return 'Director\u2019s Tip';
    case 8:
      return 'P\u00e2tissier\u2019s Tip';
    case 9:
      return 'Clockkeeper\u2019s Tip';
    case 10:
      return 'Ringmaster\u2019s Tip';
    default:
      return 'Watchmaker\u2019s Tip';
  }
}

export interface VolumeFieldNotesCopy {
  title: string;
  spotDiffEmpty: string;
  whatsWrongEmpty: string;
}

/** World-authentic Desktop right-rail Field Notes heading & empty-state copy across all 10 volumes & Arcades */
export function getVolumeFieldNotesCopy(
  volumeId?: string,
  issueNumber?: number,
): VolumeFieldNotesCopy {
  const id = (volumeId ?? '').trim().toLowerCase();
  if (id === 'originals') {
    return {
      title: 'Inventor\u2019s Field Notes',
      spotDiffEmpty: 'Inspect every original brass workbench plate and log your findings here.',
      whatsWrongEmpty: 'Inspect every original brass workbench plate and log your findings here.',
    };
  }
  if (id === 'arcade' || id === 'arcade2') {
    return {
      title: 'Watchmaker\u2019s Field Notes',
      spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the brasswork note here.',
      whatsWrongEmpty: 'Spot an absurdity on the plate to ink its punchline note here.',
    };
  }
  const num =
    id.startsWith('vol') && /^\d+$/.test(id.slice(3))
      ? Number(id.slice(3))
      : typeof issueNumber === 'number'
        ? issueNumber
        : 1;
  switch (num) {
    case 2:
      return {
        title: 'Navigator\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the maritime inspection note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its shipboard note here.',
      };
    case 3:
      return {
        title: 'Maestro\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the conservatory note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its recital note here.',
      };
    case 4:
      return {
        title: 'Conductor\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the caboose inspection note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its dining-car note here.',
      };
    case 5:
      return {
        title: 'Botanist\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the glasshouse specimen note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its botanical note here.',
      };
    case 6:
      return {
        title: 'Keeper\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the lighthouse keeper note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its sunken-study note here.',
      };
    case 7:
      return {
        title: 'Director\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the studio cut note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its production note here.',
      };
    case 8:
      return {
        title: 'P\u00e2tissier\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the patisserie inspection note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its kitchen note here.',
      };
    case 9:
      return {
        title: 'Clockkeeper\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the lighthouse inspection note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its watchtower note here.',
      };
    case 10:
      return {
        title: 'Ringmaster\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the pavilion inspection note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its showground note here.',
      };
    default:
      return {
        title: 'Watchmaker\u2019s Field Notes',
        spotDiffEmpty: 'Spot a difference between Plate A and Plate B to log the horology note here.',
        whatsWrongEmpty: 'Spot an absurdity on the plate to ink its punchline note here.',
      };
  }
}

export function getHowToPlayGuide(
  kind: PuzzleKind | string,
  ctx?: HowToPlayVolumeContext,
): HowToPlayGuide {
  const base =
    kind in HOW_TO_PLAY_GUIDES
      ? HOW_TO_PLAY_GUIDES[kind as PuzzleKind]
      : HOW_TO_PLAY_GUIDES['mini-crossword'];

  const volId = (ctx?.volumeId ?? '').trim().toLowerCase();
  const resolvedIssueNum =
    volId === 'arcade' || volId === 'arcade2'
      ? 0
      : volId.startsWith('vol') && /^\d+$/.test(volId.slice(3))
        ? Number(volId.slice(3))
        : typeof ctx?.issueNumber === 'number'
          ? ctx.issueNumber
          : 1;
  const isVol4 = resolvedIssueNum === 4;

  if (isVol4 && kind === 'clockwork-bridges') {
    return {
      ...base,
      title: ctx?.pageTitle?.trim() || 'Viaduct Bridges',
      steps: [
        'Link numbered stone railway piers straight across or down with one or two brass rails.',
        'Each pier number shows the exact total of rail spans attached to it.',
        'Spans never cross, and every railway pier must join into one continuous Alpine viaduct.',
      ],
      proTip: 'Corner 4 piers and edge 6 piers lock double brass rails immediately.',
      touchTip: 'Drag between two stone piers (or tap a rail lane) to cycle 1 → 2 → clear.',
      desktopTip: 'Click or drag between stone piers; Ctrl+Z/Ctrl+Y undoes or redoes spans.',
    };
  }

  if (isVol4 && kind === 'lantern-gallery') {
    return {
      ...base,
      title: ctx?.pageTitle?.trim() || 'Berth Lanterns',
      steps: [
        'Place warm brass berth lamps in open sleeper corridors to illuminate every floor tile.',
        'Lamps shine horizontally and vertically until blocked—never let two glare directly.',
        'Numbered compartment walls show how many berth lamps must sit orthogonally beside them.',
      ],
      proTip: 'Mark × around 0 compartment walls first, then satisfy 4 and corner 2 walls.',
      touchTip: 'Tap a corridor tile to cycle blank → berth lamp → × mark.',
      desktopTip: 'Click corridor tiles to place berth lamps or × marks; Ctrl+Z/Ctrl+Y steps history.',
    };
  }

  if (isVol4 && kind === 'clockwork-jumble') {
    return {
      ...base,
      title: ctx?.pageTitle?.trim() || 'Express Jumble',
      steps: [
        'Unscramble each row of jumbled brass letter tiles into an everyday word.',
        'Every solved word drops its circled brass-ticket letters into the bonus tray.',
        'Arrange those bonus letters to crack the illustrated dining-car punchline.',
      ],
    };
  }

  if (kind === 'hangman') {
    switch (resolvedIssueNum) {
      case 4:
        return {
          ...base,
          steps: [
            'Read the dining-car category and clue to size up the hidden railway idiom.',
            'Tap letters on the A–Z keyboard to fill every matching blank.',
            'Solve the full phrase before all six stability jewels pop loose.',
          ],
        };
      case 5:
        return {
          ...base,
          title: ctx?.pageTitle?.trim() || 'Hold the Cloud Kite!',
          steps: [
            'Read the observatory category and clue to size up the hidden sky-craft idiom.',
            'Tap letters on the A–Z keyboard to fill every matching blank.',
            'Solve the full phrase before all six brass cleats slip loose on the observatory weather-kite.',
          ],
        };
      case 6: {
        const vol6Tip = getVol6KeepersTip(kind, ctx?.pageId);
        return {
          ...base,
          title: ctx?.pageTitle?.trim() || 'Hold the Dive Bell!',
          steps: [
            'Read the sunken lighthouse category and clue to size up the hidden deep-sea idiom.',
            'Tap letters on the A–Z keyboard to fill every matching blank.',
            'Solve the full phrase before all six bronze dive-bolts give way on the sunken lighthouse bell.',
          ],
          ...(vol6Tip ? { proTip: vol6Tip } : {}),
        };
      }
      case 7:
        return {
          ...base,
          title: ctx?.pageTitle?.trim() || 'Hold the Curtain Rig!',
          steps: [
            'Read the velvet theater category and clue to size up the hidden backstage idiom.',
            'Tap letters on the A–Z keyboard to fill every matching blank.',
            'Solve the full phrase before all six brass sandbags drop across the velvet theater stage.',
          ],
        };
      case 8:
        return {
          ...base,
          title: ctx?.pageTitle?.trim() || 'Hold the Souffl\u00e9 Dome!',
          steps: [
            'Read the clockwork patisserie category and clue to size up the hidden baker\u2019s idiom.',
            'Tap letters on the A–Z keyboard to fill every matching blank.',
            'Solve the full phrase before all six brass oven vents pop open in the clockwork patisserie.',
          ],
        };
      case 9:
        return {
          ...base,
          title: ctx?.pageTitle?.trim() || 'Hold the Alpine Sled!',
          steps: [
            'Read the snowglobe chalet category and clue to size up the hidden winter idiom.',
            'Tap letters on the A–Z keyboard to fill every matching blank.',
            'Solve the full phrase before all six brass brakes slip loose on the snowglobe chalet rail.',
          ],
        };
      case 10:
        return {
          ...base,
          title: ctx?.pageTitle?.trim() || 'Hold the Calliope!',
          steps: [
            'Read the carousel fair category and clue to size up the hidden showground idiom.',
            'Tap letters on the A–Z keyboard to fill every matching blank.',
            'Solve the full phrase before all six calliope valves whistle open at the carousel fair.',
          ],
        };
      default:
        break;
    }
  }

  if (resolvedIssueNum === 6) {
    const vol6Tip = getVol6KeepersTip(kind, ctx?.pageId);
    if (vol6Tip) {
      return { ...base, proTip: vol6Tip };
    }
  }

  if (kind === 'spot-the-difference') {
    const spotDiffProTipByIssue: Record<number, string> = {
      5: 'Sweep left to right in bands—watch brass lenses, jars, gauges, and ferns.',
      6: 'Sweep left to right in bands—watch brass lenses, charts, lanterns, and shelves.',
      7: 'Sweep left to right in bands—watch opera masks, lamps, curtains, and props.',
      8: 'Sweep left to right in bands—watch copper tins, pastries, clocks, and trays.',
      9: 'Sweep left to right in bands—watch shutters, lanterns, skis, and pine trim.',
      10: 'Sweep left to right in bands—watch brass poles, pennants, lamps, and ribbons.',
    };
    const worldTip = spotDiffProTipByIssue[resolvedIssueNum];
    if (worldTip) {
      return { ...base, proTip: worldTip };
    }
  }

  return base;
}

/**
 * Look up concise <=38-char Exhibition Menu subtitle for an Issue 1 page.
 * Strictly guards against bleeding Issue 1 subtitles onto Issue 2 (`v2-*`) or Arcade pages!
 */
export function findMenuSubtitle(
  pageId: string,
  pageNumber?: number,
  volumeId?: string,
): string | null {
  const exact = DATA.issue1MenuSubtitles.find((m) => m.pageId === pageId);
  if (exact) return exact.menuSubtitle;

  const isVol1Context =
    volumeId === 'vol1' ||
    (volumeId === undefined && /^p\d+/i.test(pageId));

  if (isVol1Context && typeof pageNumber === 'number') {
    const byNum = DATA.issue1MenuSubtitles.find(
      (m) => !m.isMetaVault && m.pageNumber === pageNumber,
    );
    if (byNum) return byNum.menuSubtitle;
  }
  return null;
}
