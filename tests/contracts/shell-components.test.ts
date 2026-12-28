// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarginNote } from '../../src/components/MarginNote';
import { PaperKeyboard } from '../../src/components/PaperKeyboard';
import { PaperLogicPad } from '../../src/components/PaperLogicPad';
import { PencilTray } from '../../src/components/PencilTray';
import type {
  ColoringSwatch,
  KeyboardEventPayload,
  SavedPuzzleEnvelope,
  VolumeManifest,
} from '../../src/contracts/puzzle';
import { BOOK_THEMES, type BookThemeId } from '../../src/shell/bookThemes';
import { BookShell } from '../../src/shell/BookShell';
import { CoverView } from '../../src/shell/CoverView';
import {
  getAvailableCatalogTypesForPages,
  getMoodForPuzzleKind,
  canonicalizeCatalogType,
} from '../../src/shell/gameModeCatalog';
import { getGenreTheme, type Sprint3PuzzleKind } from '../../src/shell/genreTheme';
import { HOW_TO_PLAY_GUIDES, getHowToPlayGuide } from '../../src/shell/howToPlayGuides';
import { HowToPlaySheet } from '../../src/shell/HowToPlaySheet';
import {
  KeepsakeDrawer,
  buildPrintDownloadFilename,
} from '../../src/shell/KeepsakeDrawer';
import { ISSUE_SHELF_COPY, getIssueShelfEntry } from '../../src/shell/issueShelfCopy';
import {
  KEEPSAKE_AWARDS_CATALOG,
  evaluateKeepsakeAwards,
} from '../../src/shell/keepsakeAwards';
import type { LibraryManifest } from '../../src/shell/libraryCatalog';
import { PreferencesSheet } from '../../src/shell/PreferencesSheet';
import {
  clearBookSave,
  loadBookSave,
  savePuzzleEnvelope,
} from '../../src/shell/storage';
import { TocSheet } from '../../src/shell/TocSheet';
import { UpdateCheckControl } from '../../src/shell/UpdateCheckControl';
import { resetUpdateCheckStateForTest } from '../../src/shell/updateCheck';
import {
  VOL1_MARGINALIA_AND_VAULT,
  findPageForBrassSeal,
  formatFullIssueHonorsLabel,
} from '../../src/shell/vaultContent';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SAMPLE_MANIFEST: VolumeManifest = {
  schemaVersion: 1,
  volumeId: 'vol1',
  issueNumber: 1,
  title: 'FOLDED BACK',
  subtitle: 'The Kitchen-Table Edition',
  editionLabel: 'Pocket Variety Digest • Vol. 1',
  coverArtUrl: './assets/art/vol1-cover.png',
  pages: [
    {
      pageNumber: 1,
      puzzleId: 'p01-mini-crossword',
      kind: 'mini-crossword',
      title: 'Morning Coffee Mini',
      shortTitle: 'Mini Crossword',
      subtitle: 'Five snappy rows, zero obscure crosswordese.',
      estimatedMinutes: 3,
      difficulty: 'easy',
      dataUrl: './puzzles/vol1/p01-mini-crossword.json',
    },
    {
      pageNumber: 2,
      puzzleId: 'p02-whats-wrong',
      kind: 'whats-wrong',
      title: 'Maplewood Public Library',
      shortTitle: 'Maplewood Library',
      subtitle: 'Spot eight things that do not belong.',
      estimatedMinutes: 5,
      difficulty: 'medium',
      dataUrl: './puzzles/vol1/p02-whats-wrong.json',
    },
    {
      pageNumber: 3,
      puzzleId: 'p03-dot-to-dot-cat',
      kind: 'dot-to-dot',
      title: 'The Rooftop Greenhouse Cat',
      shortTitle: 'Greenhouse Cat',
      subtitle: 'Connect the dots, reveal ink, then color.',
      estimatedMinutes: 6,
      difficulty: 'easy',
      dataUrl: './puzzles/vol1/p03-dot-to-dot-cat.json',
    },
    {
      pageNumber: 4,
      puzzleId: 'p04-nonogram',
      kind: 'nonogram',
      title: '8x8 Kitchen Nonogram',
      shortTitle: '8x8 Nonogram',
      subtitle: 'Follow runs to ink a hidden stamp.',
      estimatedMinutes: 4,
      difficulty: 'medium',
      dataUrl: './puzzles/vol1/p04-nonogram.json',
    },
    {
      pageNumber: 5,
      puzzleId: 'p05-wordle',
      kind: 'wordle',
      title: 'Five-Letter Warmup',
      shortTitle: 'Wordle',
      subtitle: 'Six tries to lock the five-letter word.',
      estimatedMinutes: 3,
      difficulty: 'easy',
      dataUrl: './puzzles/vol1/p05-wordle.json',
    },
  ],
};

const EIGHT_PENCILS: ColoringSwatch[] = [
  { index: 1, name: 'Marmalade Ginger', hex: '#DF8234' },
  { index: 2, name: 'Newsstand Red', hex: '#C23B2B' },
  { index: 3, name: 'Vintage Ochre', hex: '#E0A128' },
  { index: 4, name: 'Sage Leaf', hex: '#5D9B6B' },
  { index: 5, name: 'Botanical Pine', hex: '#266541' },
  { index: 6, name: 'Sky Glass', hex: '#5B9BD5' },
  { index: 7, name: 'Architect Cobalt', hex: '#1D4E89' },
  { index: 8, name: 'Warm Umber', hex: '#8B5A3C' },
];

function assertZeroNativeInputs(container: HTMLElement): void {
  const banned = container.querySelectorAll('input, textarea, [contenteditable="true"]');
  expect(banned.length).toBe(0);
}

function dispatchPointer(el: Element, type: 'pointerdown' | 'pointerup'): void {
  const ev = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'pointerId', { value: 1 });
  el.dispatchEvent(ev);
}

describe('Book Shell & Input Kit DOM Contracts (Zero AI-Slop / Zero Native Inputs)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  const renderInto = (element: React.ReactElement) => {
    act(() => {
      root.render(element);
    });
  };

  it('CoverView renders masthead, progress seal, open blade, update check, and zero native inputs', () => {
    const onOpenPrimary = vi.fn();
    renderInto(
      React.createElement(CoverView, {
        manifest: SAMPLE_MANIFEST,
        solvedCount: 2,
        resumePage: SAMPLE_MANIFEST.pages[2]!,
        muted: false,
        onOpenPrimary,
        onOpenToc: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelector('h1')?.textContent).toBe('FOLDED BACK');
    expect(container.textContent).toContain('2/5');
    expect(container.textContent).toContain('RESUME · p. 03');
    expect(container.textContent).toContain('Check for Updates');

    const openBtn = container.querySelector<HTMLButtonElement>('.fb-cover-open-blade');
    expect(openBtn).not.toBeNull();
    act(() => {
      openBtn!.click();
    });
    expect(onOpenPrimary).toHaveBeenCalledTimes(1);
  });

  it('TocSheet renders sculpted frameless genre tags (zero pill bubbles), non-wrapping time tags, and zero native inputs', () => {
    renderInto(
      React.createElement(TocSheet, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: { 'p02-whats-wrong': true },
        muted: false,
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelectorAll('.fb-toc-genre-pill').length).toBe(0);
    const tags = Array.from(container.querySelectorAll('.fb-toc-genre-tag')).map((el) =>
      el.textContent?.trim(),
    );
    expect(tags).toEqual(['WORD', 'ART HUNT', 'TRACE & COLOR', 'PICTURE LOGIC', '5-LETTER']);

    const times = Array.from(container.querySelectorAll('.fb-toc-time-tag')).map((el) =>
      el.textContent?.trim(),
    );
    expect(times).toEqual(['~3 min', '~5 min', '~6 min', '~4 min', '~3 min']);
    expect(container.textContent).toContain('Check for Updates');
  });

  it('KeepsakeDrawer shows teaser below 100%, unlocks Master Certificate + Wax Seal at 100%, and tracks Studio Plate', () => {
    const partialPuzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {
      'p03-dot-to-dot-cat': {
        stateVersion: 1,
        puzzleId: 'p03-dot-to-dot-cat',
        kind: 'dot-to-dot',
        solved: false,
        bookmarked: true,
        elapsedMs: 35000,
        hintsUsed: 0,
        progressPercent: 60,
        data: {
          dotsCompleted: true,
          connectedCount: 30,
          coloringState: { filledRegions: { 1: 1, 2: 2 } },
        },
      },
    };

    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: partialPuzzles,
        bookmarks: { 'p03-dot-to-dot-cat': true },
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-certificate-card')).toBeNull();
    expect(container.querySelector('.fb-certificate-teaser')).not.toBeNull();
    expect(container.textContent).toContain('2 regions colored');

    // Solve all 5 pages -> Master Solver Certificate & Gold-Vermilion Wax Seal unlock
    const allSolved: Record<string, SavedPuzzleEnvelope<unknown>> = {};
    for (const p of SAMPLE_MANIFEST.pages) {
      allSolved[p.puzzleId] = {
        stateVersion: 1,
        puzzleId: p.puzzleId,
        kind: p.kind,
        solved: true,
        solvedAtIso: '2026-12-28T04:15:00Z',
        bookmarked: false,
        elapsedMs: 40000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      };
    }

    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: allSolved,
        bookmarks: {},
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-certificate-card')).not.toBeNull();
    expect(container.querySelector('.fb-wax-seal svg')).not.toBeNull();
    expect(container.textContent).toContain('Master Solver Certificate');
    expect(container.textContent).toContain('5 of 5 Pages Stamped');
  });

  it('PreferencesSheet renders accessible role="slider" 5-pip volume control, motion toggle, and zero native inputs', () => {
    const onSetVolume = vi.fn();
    const onSetReducedMotion = vi.fn();

    renderInto(
      React.createElement(PreferencesSheet, {
        muted: false,
        volume: 0.8,
        reducedMotion: 'system',
        onSetMuted: vi.fn(),
        onSetVolume,
        onSetReducedMotion,
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const slider = container.querySelector<HTMLDivElement>('[role="slider"]');
    expect(slider).not.toBeNull();
    expect(slider?.getAttribute('aria-valuemin')).toBe('0');
    expect(slider?.getAttribute('aria-valuemax')).toBe('100');
    expect(slider?.getAttribute('aria-valuenow')).toBe('80');
    expect(container.querySelectorAll('.fb-volume-pip-bar').length).toBe(5);

    const plusBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Increase volume"]');
    expect(plusBtn).not.toBeNull();
    act(() => {
      plusBtn!.click();
    });
    expect(onSetVolume).toHaveBeenCalledWith(1);

    const reducedBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Reduced',
    );
    expect(reducedBtn).toBeDefined();
    act(() => {
      reducedBtn!.click();
    });
    expect(onSetReducedMotion).toHaveBeenCalledWith('reduce');
  });

  it('PaperKeyboard normalizes TOGGLE_DIR to crisp "⇄" (RT-115), emits GX-03 events, and renders zero native inputs', () => {
    const emitted: KeyboardEventPayload[] = [];
    renderInto(
      React.createElement(PaperKeyboard, {
        spec: {
          kind: 'qwerty',
          primaryActionId: 'TOGGLE_DIR',
          primaryActionLabel: 'Across ⇄',
        },
        onEmit: (ev) => emitted.push(ev),
        onPlayFoley: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const toggleBtn = container.querySelector<HTMLButtonElement>('[data-key="TOGGLE_DIR"]');
    expect(toggleBtn).not.toBeNull();
    expect(toggleBtn?.textContent?.trim()).toBe('⇄');

    const letterA = container.querySelector<HTMLButtonElement>('[data-key="A"]');
    expect(letterA).not.toBeNull();
    act(() => {
      dispatchPointer(letterA!, 'pointerdown');
      dispatchPointer(letterA!, 'pointerup');
    });
    expect(emitted).toContainEqual({ type: 'char', value: 'A' });

    const bs = container.querySelector<HTMLButtonElement>('[data-key="BACKSPACE"]');
    expect(bs).not.toBeNull();
    act(() => {
      dispatchPointer(bs!, 'pointerdown');
    });
    expect(emitted).toContainEqual({ type: 'backspace', clearWord: false });
  });

  it('PaperLogicPad supports nonogram rubber-stamps and 2x5/3x3 sudoku digits with zero native inputs', () => {
    const emitted: KeyboardEventPayload[] = [];
    const onUndo = vi.fn();

    renderInto(
      React.createElement(PaperLogicPad, {
        spec: { kind: 'logic-pad', logicMode: 'nonogram', activeLogicTool: 'fill' },
        canUndo: true,
        onEmit: (ev) => emitted.push(ev),
        onUndo,
        onPlayFoley: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const markBtn = container.querySelector<HTMLButtonElement>('[data-tool="mark"]');
    expect(markBtn).not.toBeNull();
    act(() => {
      dispatchPointer(markBtn!, 'pointerdown');
    });
    expect(emitted).toContainEqual({ type: 'logic-tool', tool: 'mark' });

    renderInto(
      React.createElement(PaperLogicPad, {
        spec: { kind: 'logic-pad', logicMode: 'sudoku-9', activeLogicTool: 'pencil' },
        canUndo: true,
        onEmit: (ev) => emitted.push(ev),
        onUndo,
        onPlayFoley: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const digitButtons = container.querySelectorAll('.fb-digit-key');
    expect(digitButtons.length).toBe(10); // 1..9 + erase
    const fiveBtn = Array.from(digitButtons).find((b) => b.textContent?.trim() === '5');
    expect(fiveBtn).toBeDefined();
    act(() => {
      dispatchPointer(fiveBtn!, 'pointerdown');
    });
    expect(emitted).toContainEqual({ type: 'logic-digit', value: 5 });
  });

  it('PencilTray mounts all 8 colored pencils visibly with data-fit-all="true" and zero native inputs', () => {
    const emitted: KeyboardEventPayload[] = [];
    renderInto(
      React.createElement(PencilTray, {
        spec: {
          kind: 'pencil-tray',
          palette: EIGHT_PENCILS,
          activeColorIndex: 1,
          coloringMode: 'by-number',
          colorProgress: {
            1: { filled: 3, total: 3 },
            8: { filled: 1, total: 4 },
          },
        },
        onEmit: (ev) => emitted.push(ev),
        onPlayFoley: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const rack = container.querySelector('.fb-pencil-rack');
    expect(rack?.getAttribute('data-fit-all')).toBe('true');

    const pencils = container.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    expect(pencils.length).toBe(8);
    expect(pencils[0]?.getAttribute('aria-checked')).toBe('true');
    expect(pencils[0]?.getAttribute('aria-label')).toContain('#1 Marmalade Ginger');

    act(() => {
      pencils[7]!.click();
    });
    expect(emitted).toContainEqual({ type: 'color-select', colorIndex: 8 });

    const findBtn = container.querySelector<HTMLButtonElement>('.fb-find-btn');
    expect(findBtn).not.toBeNull();
    act(() => {
      findBtn!.click();
    });
    expect(emitted).toContainEqual({ type: 'find-remaining' });
  });

  it('MarginNote renders playful editor reaction with role="status", dismisses cleanly, and renders zero native inputs', () => {
    const onDismiss = vi.fn();
    renderInto(
      React.createElement(MarginNote, {
        message: 'Bold ink choice — the cat approves!',
        speaker: 'Margin Editor',
        tone: 'praise',
        onDismiss,
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-margin-note-glyph')).toBeNull();
    expect(container.querySelector('.fb-margin-note-fleuron')).not.toBeNull();
    const status = container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status?.textContent).toContain('Margin Editor');
    expect(status?.textContent).toContain('Bold ink choice');

    const closeBtn = container.querySelector<HTMLButtonElement>('.fb-margin-note-close');
    expect(closeBtn).not.toBeNull();
    act(() => {
      closeBtn!.click();
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    // Null message renders nothing
    renderInto(React.createElement(MarginNote, { message: null }));
    expect(container.querySelector('.fb-margin-note')).toBeNull();
  });

  it('KeepsakeDrawer Meta-Puzzle Vault unlocks secret symbols and unseals at 100%', () => {
    const customSymbols = {
      'p01-mini-crossword': { glyph: '☀', codeToken: 'Z' },
      'p02-whats-wrong': { glyph: '✦', codeToken: 'I' },
      'p03-dot-to-dot-cat': { glyph: '❀', codeToken: 'N' },
      'p04-nonogram': { glyph: '★', codeToken: 'E' },
      'p05-wordle': { glyph: '☽', codeToken: '!' },
    };

    const onVaultUnsealed = vi.fn();

    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        metaSymbols: customSymbols,
        onVaultUnsealedOpen: onVaultUnsealed,
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelectorAll('.fb-vault-slot[data-unlocked="false"]').length).toBe(5);
    expect(container.querySelectorAll('.fb-vault-socket-svg').length).toBe(5);
    expect(container.querySelectorAll('.fb-vault-gear-svg').length).toBe(0);
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-unlocked')).toBe('false');
    expect(onVaultUnsealed).toHaveBeenCalledTimes(0);

    const allSolved: Record<string, SavedPuzzleEnvelope<unknown>> = {};
    for (const p of SAMPLE_MANIFEST.pages) {
      allSolved[p.puzzleId] = {
        stateVersion: 1,
        puzzleId: p.puzzleId,
        kind: p.kind,
        solved: true,
        bookmarked: false,
        elapsedMs: 12000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      };
    }

    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: allSolved,
        bookmarks: {},
        metaSymbols: customSymbols,
        onVaultUnsealedOpen: onVaultUnsealed,
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelectorAll('.fb-vault-slot[data-unlocked="true"]').length).toBe(5);
    expect(container.querySelectorAll('.fb-vault-gear-svg').length).toBe(5);
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-unlocked')).toBe('true');
    expect(container.textContent).toContain('Vault unsealed');
    expect(onVaultUnsealed).toHaveBeenCalledTimes(1);
  });

  it('BookShell mounts polite aria-live status announcer and closes Keepsake modal on Escape from Cover', () => {
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      isMuted: () => false,
      setMuted: vi.fn(),
    };

    renderInto(
      React.createElement(BookShell, {
        manifest: SAMPLE_MANIFEST,
        registry: {},
        audioEngine: mockAudio,
        bookTheme: 'grand-miniature',
        initialView: 'cover',
      }),
    );

    assertZeroNativeInputs(container);
    const rootMain = container.querySelector<HTMLElement>('main.fb-root');
    expect(rootMain?.getAttribute('data-book-theme')).toBe('grand-miniature');

    const liveRegion = container.querySelector('[aria-live="polite"].fb-sr-only');
    expect(liveRegion).not.toBeNull();

    const keepsakeBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Keepsake',
    );
    expect(keepsakeBtn).toBeDefined();
    act(() => {
      keepsakeBtn!.click();
    });
    expect(container.querySelector('.fb-keepsake-sheet')).not.toBeNull();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(container.querySelector('.fb-keepsake-sheet')).toBeNull();
  });

  it('BOOK_THEMES defines grand-miniature flagship theme and all 5 print-medium variants cleanly', () => {
    const ids: BookThemeId[] = [
      'grand-miniature',
      'classic-digest',
      'risograph-almanac',
      'collage-zine',
      'pop-comic',
      'field-atlas',
    ];
    for (const id of ids) {
      const def = BOOK_THEMES[id];
      expect(def).toBeDefined();
      expect(def.label.length).toBeGreaterThan(0);
      expect(def.spineHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(def.paperHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('KeepsakeDrawer dynamically reads completedInkUrl and palette from puzzleCache (zero hardcoded art paths)', () => {
    const dynamicCache = {
      'p03-dot-to-dot-cat': {
        completedInkUrl: './assets/art/moth-ink.png',
        coloringPlate: {
          palette: [
            { index: 1, name: 'Sunburst Gold', hex: '#F0B841' },
            { index: 2, name: 'Ruby Escapement', hex: '#C23B2B' },
          ],
        },
      },
    };

    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        puzzleCache: dynamicCache,
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const thumbImg = container.querySelector<HTMLImageElement>('.fb-studio-thumb-img');
    expect(thumbImg).not.toBeNull();
    expect(thumbImg?.getAttribute('src')).toContain('assets/art/moth-ink.png');
    expect(container.querySelectorAll('.fb-studio-swatch-dot').length).toBe(2);
  });

  it('KeepsakeDrawer Interactive Meta-Vault dials M·C·E·I·H -> C->H->I->M->E with zero native inputs and unlocks Golden Escapement Stamp', () => {
    const allSolved: Record<string, SavedPuzzleEnvelope<unknown>> = {};
    for (const p of SAMPLE_MANIFEST.pages) {
      allSolved[p.puzzleId] = {
        stateVersion: 1,
        puzzleId: p.puzzleId,
        kind: p.kind,
        solved: true,
        bookmarked: false,
        elapsedMs: 15000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      };
    }

    const onVaultCracked = vi.fn();
    const onPlayFoley = vi.fn();

    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: allSolved,
        bookmarks: {},
        onVaultCracked,
        onPlayFoley,
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    // Verify canonical scrambled dial order M · C · E · I · H
    const sealLetters = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-vault-slot')).map(
      (b) => b.getAttribute('data-seal-letter'),
    );
    expect(sealLetters).toEqual(['M', 'C', 'E', 'I', 'H']);

    const tapLetter = (letter: string) => {
      const btn = container.querySelector<HTMLButtonElement>(
        `.fb-vault-slot[data-seal-letter="${letter}"]`,
      );
      expect(btn).not.toBeNull();
      act(() => {
        btn!.click();
      });
    };

    // Wrong sequence first -> gentle retry feedback, vault NOT cracked
    for (const ch of ['M', 'C', 'E', 'I', 'H']) {
      tapLetter(ch);
    }
    expect(onVaultCracked).toHaveBeenCalledTimes(0);
    expect(container.querySelector('.fb-escapement-epilogue')).toBeNull();
    expect(container.querySelector('.fb-vault-feedback')?.textContent).toContain('MCEIH');

    // Correct sequence C -> H -> I -> M -> E -> Golden Escapement Keepsake Stamp unlocked!
    for (const ch of ['C', 'H', 'I', 'M', 'E']) {
      tapLetter(ch);
    }
    assertZeroNativeInputs(container);
    expect(onVaultCracked).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.fb-escapement-epilogue')).not.toBeNull();
    expect(container.querySelector('.fb-escapement-stamp-svg')).not.toBeNull();
    expect(container.textContent).toContain('THE GRAND BELLTOWER CHIMES!');
    expect(container.textContent).toContain('GOLDEN ESCAPEMENT');
  });

  it('BookShell shows frameless Royal Pocket Press marginalia in MarginNote upon solving a page (zero speech bubbles, zero inputs)', () => {
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      isMuted: () => false,
      setMuted: vi.fn(),
    };

    const MockMiniCrossword: React.FC<{ onSolved: (p: { elapsedMs: number; hintsUsed: number; summaryLine: string }) => void }> = ({
      onSolved,
    }) =>
      React.createElement(
        'button',
        {
          type: 'button',
          className: 'mock-solve-trigger',
          onClick: () =>
            onSolved({
              elapsedMs: 12000,
              hintsUsed: 0,
              summaryLine: 'Mini Crossword inked cleanly!',
            }),
        },
        'Solve Page 1',
      );

    renderInto(
      React.createElement(BookShell, {
        manifest: SAMPLE_MANIFEST,
        registry: { 'mini-crossword': MockMiniCrossword as never },
        preloadedPuzzles: { 'p01-mini-crossword': {} },
        audioEngine: mockAudio,
        bookTheme: 'grand-miniature',
        initialView: 1,
      }),
    );

    assertZeroNativeInputs(container);
    // Before solving: no marginalia shown
    expect(container.querySelector('.fb-margin-note')).toBeNull();

    const trigger = container.querySelector<HTMLButtonElement>('.mock-solve-trigger');
    expect(trigger).not.toBeNull();
    act(() => {
      trigger!.click();
    });

    assertZeroNativeInputs(container);
    const note = container.querySelector('.fb-margin-note');
    expect(note).not.toBeNull();
    expect(note?.textContent).toContain('Royal Pocket Press · INKED');
    expect(note?.textContent).toContain(
      'Thumb warmed up—the brass letterpress approves every clean square.',
    );
  });

  it('[EXT-03/07] TocSheet never shows 100% on a lost Wordle game, renders illustrated previews, and uses non-inverted mute ARIA', () => {
    const lostWordle: Record<string, SavedPuzzleEnvelope<unknown>> = {
      'p05-wordle': {
        stateVersion: 1,
        puzzleId: 'p05-wordle',
        kind: 'wordle',
        solved: false,
        bookmarked: false,
        elapsedMs: 42000,
        hintsUsed: 0,
        progressPercent: 100,
        data: { status: 'lost', guesses: ['CRANE', 'SLATE', 'AUDIO', 'BINGO', 'PRISM', 'CLOCK'] },
      },
    };

    renderInto(
      React.createElement(TocSheet, {
        manifest: SAMPLE_MANIFEST,
        puzzles: lostWordle,
        bookmarks: {},
        muted: false,
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(5);
    expect(container.querySelectorAll('.fb-hub-card-art').length).toBe(5);
    expect(container.textContent).not.toContain('100%');
    expect(container.textContent).toContain('Try Again');

    const muteBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Mute audio"]');
    expect(muteBtn).not.toBeNull();
    expect(muteBtn?.getAttribute('aria-pressed')).toBe('false');
  });

  it('[EXT-03/05] BookShell clears solved state on fresh replay round, avoids Tab focus trap on chrome, and opens visual ? How-to-Play', () => {
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      isMuted: () => false,
      setMuted: vi.fn(),
    };

    const MockWordle: React.FC<{
      onSolved: (p: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
      onStateChange: (s: unknown, pct: number) => void;
      onKeyboardSpecChange: (spec: { kind: 'qwerty'; primaryActionId: 'ENTER'; primaryActionLabel: 'ENTER' }) => void;
    }> = ({ onSolved, onStateChange, onKeyboardSpecChange }) => {
      React.useEffect(() => {
        onKeyboardSpecChange({ kind: 'qwerty', primaryActionId: 'ENTER', primaryActionLabel: 'ENTER' });
      }, [onKeyboardSpecChange]);
      return React.createElement(
        'div',
        null,
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'mock-win-wordle',
            onClick: () => {
              onStateChange({ entryIndex: 0, guesses: ['CHIME'], status: 'won' }, 100);
              onSolved({
                puzzleId: 'p05-wordle',
                elapsedMs: 10000,
                hintsUsed: 0,
                summaryLine: 'CHIME — Belltower sound',
              });
            },
          },
          'Win Round 1',
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'mock-next-wordle',
            onClick: () => {
              onStateChange({ entryIndex: 1, guesses: [], currentInput: '', status: 'playing' }, 0);
            },
          },
          'Play Another Word',
        ),
      );
    };

    renderInto(
      React.createElement(BookShell, {
        manifest: SAMPLE_MANIFEST,
        registry: { wordle: MockWordle as never },
        preloadedPuzzles: { 'p05-wordle': {} },
        audioEngine: mockAudio,
        bookTheme: 'grand-miniature',
        initialView: 5,
      }),
    );

    assertZeroNativeInputs(container);
    // Win round 1 -> solved stamp appears
    act(() => {
      container.querySelector<HTMLButtonElement>('.mock-win-wordle')!.click();
    });
    expect(container.querySelector('.fb-margin-note')).not.toBeNull();

    // Start Round 2 ("Play Another Word") -> solved state & marginalia clear immediately!
    act(() => {
      container.querySelector<HTMLButtonElement>('.mock-next-wordle')!.click();
    });
    expect(container.querySelector('.fb-solved-stamp')).toBeNull();
    expect(container.querySelector('.fb-margin-note')).toBeNull();

    // EXT-05: Tab pressed while focused on a chrome button MUST NOT call preventDefault
    const howToBtn = container.querySelector<HTMLButtonElement>('button[aria-label="How to Play"]');
    expect(howToBtn).not.toBeNull();
    howToBtn!.focus();
    const tabEv = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    act(() => {
      window.dispatchEvent(tabEv);
    });
    expect(tabEv.defaultPrevented).toBe(false);

    // Click ? How to Play -> opens visual Field Guide modal with official copy & SVG diagram
    act(() => {
      howToBtn!.click();
    });
    expect(container.querySelector('.fb-howto-sheet')).not.toBeNull();
    expect(container.querySelector('.fb-howto-diagram-svg')).not.toBeNull();
    expect(container.textContent).toContain('Watchmaker’s Tip');

    // Escape closes How-to-Play cleanly
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(container.querySelector('.fb-howto-sheet')).toBeNull();
  });

  it('HOW_TO_PLAY_GUIDES covers all 20 PuzzleKinds from official how-to-play-copy.json and renders visual diagrams cleanly', () => {
    const keys = Object.keys(HOW_TO_PLAY_GUIDES);
    expect(keys.length).toBe(20);
    for (const k of keys) {
      const g = HOW_TO_PLAY_GUIDES[k as keyof typeof HOW_TO_PLAY_GUIDES];
      expect(g.steps.length).toBe(3);
      expect(g.proTip.length).toBeGreaterThan(5);
    }

    renderInto(
      React.createElement(HowToPlaySheet, {
        puzzleKind: 'nonogram',
        viewportMode: 'portrait',
        onClose: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-howto-diagram-svg')).not.toBeNull();
    expect(container.textContent).toContain('8×8 Nonogram');
  });

  it('BookShell seals cached-page revisit race so contextStrip & keyboardSpec never vanish on revisit', () => {
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      isMuted: () => false,
      setMuted: vi.fn(),
    };

    const MockPage1: React.FC<{
      onContextStripChange: (c: { label: string; text: string; counter?: string } | null) => void;
      onKeyboardSpecChange: (s: { kind: 'qwerty' }) => void;
    }> = ({ onContextStripChange, onKeyboardSpecChange }) => {
      React.useEffect(() => {
        onContextStripChange({ label: '1A', text: 'Warm brass clue', counter: '0/5' });
        onKeyboardSpecChange({ kind: 'qwerty' });
      }, [onContextStripChange, onKeyboardSpecChange]);
      return React.createElement('div', { className: 'mock-page-1' }, 'Page 1 Body');
    };

    const MockPage2: React.FC<{
      onContextStripChange: (c: { label: string; text: string; counter?: string } | null) => void;
    }> = ({ onContextStripChange }) => {
      React.useEffect(() => {
        onContextStripChange({ label: 'SPOT IT', text: 'Spot all 8 absurdities.', counter: '0/8' });
      }, [onContextStripChange]);
      return React.createElement('div', { className: 'mock-page-2' }, 'Page 2 Body');
    };

    renderInto(
      React.createElement(BookShell, {
        manifest: SAMPLE_MANIFEST,
        registry: {
          'mini-crossword': MockPage1 as never,
          'whats-wrong': MockPage2 as never,
        },
        preloadedPuzzles: {
          'p01-mini-crossword': { cached: true },
          'p02-whats-wrong': { cached: true },
        },
        audioEngine: mockAudio,
        bookTheme: 'grand-miniature',
        initialView: 1,
      }),
    );

    expect(container.querySelector('.fb-context-strip')?.textContent).toContain('Warm brass clue');
    expect(container.querySelector('.fb-qwerty')).not.toBeNull();

    // Navigate forward to cached Page 2 via Next button
    const nextBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Next'),
    );
    expect(nextBtn).toBeDefined();
    act(() => {
      nextBtn!.click();
    });
    expect(container.querySelector('.fb-context-strip')?.textContent).toContain('SPOT IT');

    // Revisit cached Page 1 via Prev button -> contextStrip & keyboard MUST NOT be wiped by parent effect!
    const prevBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Prev'),
    );
    expect(prevBtn).toBeDefined();
    act(() => {
      prevBtn!.click();
    });
    expect(container.querySelector('.fb-context-strip')?.textContent).toContain('Warm brass clue');
    expect(container.querySelector('.fb-qwerty')).not.toBeNull();
  });

  it('KeepsakeDrawer frames and displays custom hand-colored artworkDataUrl masterpieces cleanly', () => {
    const fakeDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const customColoredPuzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {
      'p03-dot-to-dot-cat': {
        stateVersion: 1,
        puzzleId: 'p03-dot-to-dot-cat',
        kind: 'dot-to-dot',
        solved: true,
        bookmarked: false,
        elapsedMs: 45000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {
          dotsCompleted: true,
          coloringState: {
            artworkDataUrl: fakeDataUrl,
            filledRegions: { 1: 1 },
          },
        },
      },
    };

    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: customColoredPuzzles,
        bookmarks: {},
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const masterpieceImg = container.querySelector<HTMLImageElement>('.fb-studio-masterpiece-img');
    expect(masterpieceImg).not.toBeNull();
    expect(masterpieceImg?.getAttribute('src')).toBe(fakeDataUrl);
    expect(container.textContent).toContain('Your Hand-Colored Keepsakes');
  });

  it('TocSheet 11-page Gallery supports Collector Mood Filter tabs, zero-dead-end Pocket Folio presets, Custom Folio toggles, and Landscape shelf arrows', () => {
    const elevenPageManifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      title: 'THE GRAND MINIATURE',
      subtitle: 'Inside the Brass Pocket Watch',
      pages: [
        ...SAMPLE_MANIFEST.pages,
        {
          pageNumber: 6,
          puzzleId: 'p06-word-search',
          kind: 'word-search',
          title: 'Apron Pocket Word Search',
          shortTitle: 'Word Search',
          subtitle: 'Hunt 10 tools.',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './puzzles/vol1/p06-word-search.json',
        },
        {
          pageNumber: 7,
          puzzleId: 'p07-hangman',
          kind: 'hangman',
          title: 'Vaudeville Hangman',
          shortTitle: 'Hangman',
          subtitle: 'Save the Ringmaster.',
          estimatedMinutes: 3,
          difficulty: 'medium',
          dataUrl: './puzzles/vol1/p07-hangman.json',
        },
        {
          pageNumber: 8,
          puzzleId: 'p08-connections',
          kind: 'connections',
          title: 'Brass Press Connections',
          shortTitle: 'Connections',
          subtitle: 'Sort 16 tiles.',
          estimatedMinutes: 4,
          difficulty: 'medium',
          dataUrl: './puzzles/vol1/p08-connections.json',
        },
        {
          pageNumber: 9,
          puzzleId: 'p09-rebus',
          kind: 'rebus',
          title: 'Brass Sight-Puns',
          shortTitle: 'Rebus Gallery',
          subtitle: 'Crack 5 sight-puns.',
          estimatedMinutes: 3,
          difficulty: 'medium',
          dataUrl: './puzzles/vol1/p09-rebus.json',
        },
        {
          pageNumber: 10,
          puzzleId: 'p10-murdle',
          kind: 'murdle',
          title: 'Missing Golden Gear',
          shortTitle: 'Mini Murdle',
          subtitle: 'Catch the culprit.',
          estimatedMinutes: 5,
          difficulty: 'spicy',
          dataUrl: './puzzles/vol1/p10-murdle.json',
        },
        {
          pageNumber: 11,
          puzzleId: 'p11-classic-crossword',
          kind: 'classic-crossword',
          title: '7x7 Royal Press Finale',
          shortTitle: 'Classic Crossword',
          subtitle: 'Symmetric finale.',
          estimatedMinutes: 6,
          difficulty: 'spicy',
          dataUrl: './puzzles/vol1/p11-classic-crossword.json',
        },
      ],
    };

    const onFolioFilterChange = vi.fn();

    renderInto(
      React.createElement(TocSheet, {
        manifest: elevenPageManifest,
        puzzles: {},
        bookmarks: {},
        muted: false,
        onFolioFilterChange,
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    // All 11 cards visible by default + horizontal shelf nudge buttons mounted for >5 cards
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(11);
    expect(container.querySelector('.fb-hub')?.getAttribute('data-multi-page')).toBe('true');
    expect(container.querySelectorAll('.fb-shelf-nudge').length).toBe(2);

    // Filter by Clockwork Logic -> Nonogram (p04) + Mini Murdle (p10) = 2 cards!
    const logicTab = container.querySelector<HTMLButtonElement>(
      '.fb-hub-filter-tab[data-mood="clockwork-logic"]',
    );
    expect(logicTab).not.toBeNull();
    act(() => {
      logicTab!.click();
    });
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(2);
    expect(onFolioFilterChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'clockwork-logic' }),
    );

    // Filter by Ink & Wit -> Mini CW, Wordle, Word Search, Hangman, Connections, Rebus, Classic CW = 7 cards!
    const witTab = container.querySelector<HTMLButtonElement>(
      '.fb-hub-filter-tab[data-mood="ink-and-wit"]',
    );
    expect(witTab).not.toBeNull();
    act(() => {
      witTab!.click();
    });
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(7);

    // Open Custom Folio picker (zero native inputs!) & test EVERY Pocket Folio Preset never dead-ends
    const customTab = container.querySelector<HTMLButtonElement>('.fb-hub-filter-tab--custom');
    expect(customTab).not.toBeNull();
    act(() => {
      customTab!.click();
    });
    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-custom-folio-panel')).not.toBeNull();

    const presetBtns = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.fb-custom-preset-btn'),
    );
    expect(presetBtns.length).toBe(5);
    for (const btn of presetBtns) {
      act(() => {
        btn.click();
      });
      // Every preset (using phase1FallbackTypes where needed) MUST yield >= 1 playable card!
      expect(container.querySelectorAll('.fb-hub-card').length).toBeGreaterThanOrEqual(1);
    }

    // Apply "5-Minute Espresso Break" specifically -> Crossword (2) + Wordle (1) + Rebus (1) = 4 cards
    const espressoBtn = presetBtns.find((b) => b.textContent?.includes('Espresso Break'));
    expect(espressoBtn).toBeDefined();
    act(() => {
      espressoBtn!.click();
    });
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(4);
    expect(onFolioFilterChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mode: 'custom',
        activePresetId: 'preset-espresso-break',
      }),
    );
  });

  it('Admire Page is NEVER a dead end: mounts first-class Undo/Redo, auto un-solves on Undo, supports Redo, and 2-tap safe Play Again', () => {
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      isMuted: () => false,
      setMuted: vi.fn(),
    };
    const resetSpy = vi.fn();

    const MockStudioPuzzle: React.FC<{
      solved: boolean;
      onStateChange: (s: unknown, pct: number) => void;
      onCapabilitiesChange: (c: { canUndo: boolean; canRedo: boolean; canHint: boolean; isZoomed: boolean }) => void;
      onSolved: (p: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
      registerHandle: (h: {
        requestHint(): void;
        undo(): void;
        redo(): void;
        reset(): void;
        zoomReset(): void;
      } | null) => void;
    }> = ({ onStateChange, onCapabilitiesChange, onSolved, registerHandle }) => {
      const [pct, setPct] = React.useState(50);
      const [canRedo, setCanRedo] = React.useState(false);

      React.useEffect(() => {
        onCapabilitiesChange({ canUndo: pct > 0, canRedo, canHint: false, isZoomed: false });
      }, [canRedo, onCapabilitiesChange, pct]);

      React.useEffect(() => {
        registerHandle({
          requestHint() {},
          undo() {
            const nextPct = Math.max(0, pct - 10);
            setPct(nextPct);
            setCanRedo(true);
            onStateChange({ pct: nextPct }, nextPct);
          },
          redo() {
            const nextPct = Math.min(100, pct + 10);
            setPct(nextPct);
            setCanRedo(false);
            onStateChange({ pct: nextPct }, nextPct);
            if (nextPct === 100) {
              onSolved({
                puzzleId: 'p03-dot-to-dot-cat',
                elapsedMs: 12000,
                hintsUsed: 0,
                summaryLine: 'Studio plate finished!',
              });
            }
          },
          reset() {
            resetSpy();
            setPct(0);
            setCanRedo(false);
          },
          zoomReset() {},
        });
        return () => registerHandle(null);
      }, [onSolved, onStateChange, pct, registerHandle]);

      return React.createElement(
        'button',
        {
          type: 'button',
          className: 'mock-finish-studio',
          onClick: () => {
            setPct(100);
            setCanRedo(false);
            onStateChange({ pct: 100 }, 100);
            onSolved({
              puzzleId: 'p03-dot-to-dot-cat',
              elapsedMs: 15000,
              hintsUsed: 0,
              summaryLine: 'Studio plate finished!',
            });
          },
        },
        `Finish (${pct}%)`,
      );
    };

    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });

    vi.useFakeTimers();
    try {
      renderInto(
        React.createElement(BookShell, {
          manifest: SAMPLE_MANIFEST,
          registry: { 'dot-to-dot': MockStudioPuzzle as never },
          preloadedPuzzles: { 'p03-dot-to-dot-cat': {} },
          audioEngine: mockAudio,
          bookTheme: 'grand-miniature',
          initialView: 3,
        }),
      );

      assertZeroNativeInputs(container);
      // First-class always-visible Undo & Redo buttons exist BEFORE solving
      expect(container.querySelectorAll('button[aria-label="Undo"]').length).toBeGreaterThan(0);
      expect(container.querySelectorAll('button[aria-label="Redo"]').length).toBeGreaterThan(0);

      // Finish puzzle -> advance celebration timers to show CompletionRibbon -> tap "Admire Page"
      act(() => {
        container.querySelector<HTMLButtonElement>('.mock-finish-studio')!.click();
      });
      act(() => {
        vi.advanceTimersByTime(1400);
      });
      const admireBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Admire Page',
      );
      expect(admireBtn).toBeDefined();
      act(() => {
        admireBtn!.click();
      });

      // Admire Action Bar appears (NOT a dead end!) with inline FRAMED/GLAZED seal, Undo, Redo, Play Again, Next Page
      // AND Portrait Studio plates NEVER float .fb-solved-stamp over pigment swatches OR shrink canvas with .fb-page-marginalia-slot!
      const admireBar = container.querySelector('.fb-admire-bar');
      expect(admireBar).not.toBeNull();
      expect(admireBar?.textContent).toContain('Play Again');
      expect(admireBar?.textContent).toContain('Next Page');
      expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
      expect(container.querySelector('.fb-page-marginalia-slot')).toBeNull();

      // Tap Undo right from Admire Bar -> automatically un-solves (progress 90 < 100) and removes SOLVED! stamp!
      const admireUndo = admireBar!.querySelector<HTMLButtonElement>('button[aria-label="Undo"]');
      expect(admireUndo).not.toBeNull();
      act(() => {
        admireUndo!.click();
      });
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
      expect(container.querySelector('.fb-admire-bar')).toBeNull();

      // Tap Redo -> restores solved state back cleanly!
      const redoBtn = container.querySelector<HTMLButtonElement>(
        '.fb-portrait-tools-strip button[aria-label="Redo"]',
      );
      expect(redoBtn).not.toBeNull();
      expect(redoBtn?.disabled).toBe(false);
      act(() => {
        redoBtn!.click();
      });
      expect(container.querySelector('.fb-admire-bar')).not.toBeNull();

      // Safe 2-tap Play Again: 1st tap arms confirm (does NOT reset yet!), 2nd tap resets cleanly!
      const playAgainBtn = container.querySelector<HTMLButtonElement>('.fb-admire-btn--reset');
      expect(playAgainBtn).not.toBeNull();
      expect(playAgainBtn?.textContent).toBe('Play Again');
      act(() => {
        playAgainBtn!.click();
      });
      expect(resetSpy).toHaveBeenCalledTimes(0);
      expect(playAgainBtn?.textContent).toBe('Tap again to reset');
      act(() => {
        playAgainBtn!.click();
      });
      expect(resetSpy).toHaveBeenCalledTimes(1);
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
    } finally {
      vi.useRealTimers();
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('PencilTray Free Color hides Find Remaining & numbered badges, renders 16-pigment Artist Tin, and marks selected swatch label', () => {
    const sixteenPigments: ColoringSwatch[] = Array.from({ length: 16 }, (_, i) => ({
      index: i + 1,
      name: `Pigment ${i + 1}`,
      hex: EIGHT_PENCILS[i % EIGHT_PENCILS.length]!.hex,
    }));

    // By-Number mode: selected swatch includes "(selected)" and keeps Find Remaining + numbered badge
    renderInto(
      React.createElement(PencilTray, {
        spec: {
          kind: 'pencil-tray',
          palette: EIGHT_PENCILS,
          activeColorIndex: 1,
          coloringMode: 'by-number',
          colorProgress: { 1: { filled: 0, total: 12 } },
        },
        onEmit: vi.fn(),
        onPlayFoley: vi.fn(),
      }),
    );
    expect(container.querySelector('.fb-find-btn')).not.toBeNull();
    expect(container.querySelectorAll('.fb-pencil-badge').length).toBe(8);
    expect(container.querySelector('[role="radio"]')?.getAttribute('aria-label')).toBe(
      '#1 Marmalade Ginger (selected) — 0 of 12 filled',
    );

    // Free Color mode: hides Find Remaining + numbered badges, mounts all 16 artist pigments with data-artist-tin="true"
    renderInto(
      React.createElement(PencilTray, {
        spec: {
          kind: 'pencil-tray',
          palette: sixteenPigments,
          activeColorIndex: 12,
          coloringMode: 'free',
        },
        onEmit: vi.fn(),
        onPlayFoley: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-find-btn')).toBeNull();
    expect(container.querySelectorAll('.fb-pencil-badge').length).toBe(0);
    expect(container.querySelector('.fb-pencil-rack')?.getAttribute('data-artist-tin')).toBe('true');
    const slots = container.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    expect(slots.length).toBe(16);
    expect(slots[11]?.getAttribute('aria-label')).toBe('Pigment 12 (selected)');
    expect(slots[0]?.getAttribute('aria-label')).toBe('Pigment 1');
    expect(container.querySelector('.fb-pencil-active-name')?.textContent).toBe('Pigment 12');
  });

  it('PaperLogicPad nonogram dock renders clean 3-button dock (Fill Ink, Mark x, Erase) with zero duplicate Undo', () => {
    renderInto(
      React.createElement(PaperLogicPad, {
        spec: { kind: 'logic-pad', logicMode: 'nonogram', activeLogicTool: 'fill' },
        canUndo: true,
        onEmit: vi.fn(),
        onUndo: vi.fn(),
        onPlayFoley: vi.fn(),
      }),
    );
    const tools = container.querySelectorAll('.fb-stamp-tool-btn');
    expect(tools.length).toBe(3);
    expect(container.querySelector('[data-tool="undo"]')).toBeNull();
  });

  it('HowToPlaySheet renders bespoke diagrams for all 20 PuzzleKinds (zero Crossword TIME fall-through) & Adult Studio tools', () => {
    const nonCrosswordKinds = [
      'word-search',
      'hangman',
      'connections',
      'rebus',
      'sudoku',
      'maze-zip',
      'word-ladder',
      'cryptogram',
      'codeword',
      'coloring',
      'dot-to-dot',
      'spot-the-difference',
    ] as const;

    for (const kind of nonCrosswordKinds) {
      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: kind,
          viewportMode: 'portrait',
          onClose: vi.fn(),
        }),
      );
      const svgText = container.querySelector('.fb-howto-diagram-svg')?.textContent ?? '';
      expect(svgText).not.toContain('Pivot dir');
      if (kind === 'coloring') {
        expect(svgText).toContain('Pencil');
        expect(svgText).toContain('Crayon');
        expect(svgText).toContain('Smudge');
        expect(svgText).toContain('Blend');
      }
    }
  });

  it('BookShell Desktop exposes folio-toc-button testid, sanitizes Pinch-to-zoom copy, and renders Field Ledger notes', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const pianoManifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'p02-whats-wrong',
          kind: 'whats-wrong',
          title: 'Rush Hour Inside the Grand Piano',
          shortTitle: 'Grand Piano',
          subtitle: 'Pinch to zoom inside the open concert grand and circle all 8 slapstick impossibilities!',
          estimatedMinutes: 5,
          difficulty: 'easy',
          dataUrl: './puzzles/vol1/p02-whats-wrong.json',
        },
      ],
    };

    const MockArtView: React.FC<{ onStateChange: (s: unknown, pct: number) => void }> = ({
      onStateChange,
    }) => {
      React.useEffect(() => {
        onStateChange({ foundIds: ['piano-skillet'] }, 13);
      }, [onStateChange]);
      return React.createElement('div', { className: 'mock-art' }, 'Piano Plate');
    };

    try {
      renderInto(
        React.createElement(BookShell, {
          manifest: pianoManifest,
          registry: { 'whats-wrong': MockArtView as never },
          preloadedPuzzles: {
            'p02-whats-wrong': {
              id: 'p02-whats-wrong',
              kind: 'whats-wrong',
              targets: [
                {
                  id: 'piano-skillet',
                  label: 'Spotlight Skillet',
                  caption: 'Serving eggs over easy right before Act Two.',
                },
              ],
            },
          },
          audioEngine: mockAudio,
          bookTheme: 'grand-miniature',
          initialView: 1,
        }),
      );

      const tocBtn = container.querySelector('[data-testid="folio-toc-button"]');
      expect(tocBtn).not.toBeNull();
      expect(tocBtn?.getAttribute('aria-label')).toBe('Table of Contents (Gallery)');

      const deskSub = container.querySelector('.fb-desktop-subtitle')?.textContent ?? '';
      expect(deskSub).not.toMatch(/pinch to zoom/i);
      expect(deskSub).toContain('Use +, −, or scroll to zoom');

      const ledger = container.querySelector('.fb-desktop-field-ledger')?.textContent ?? '';
      expect(ledger).toContain('Spotlight Skillet');
      expect(ledger).toContain('Serving eggs over easy');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('vaultContent derives dynamic issue honors count (11/11 and 12/12) and aliases p04-nonogram-watch', () => {
    expect(formatFullIssueHonorsLabel(11)).toBe('MASTER HOROLOGIST 11/11');
    expect(formatFullIssueHonorsLabel(12)).toBe('MASTER HOROLOGIST 12/12');

    const sealIV = VOL1_MARGINALIA_AND_VAULT.backCoverMetaVault.brassSeals.find(
      (s) => s.sealIndex === 4,
    )!;
    const matched = findPageForBrassSeal(sealIV, [
      {
        pageNumber: 9, // intentionally different pageNumber to prove alias resolution works!
        puzzleId: 'p04-nonogram-watch',
        kind: 'nonogram',
        title: '8x8 Nonogram',
        shortTitle: '8x8 Nonogram',
        subtitle: 'Pocket Watch',
        estimatedMinutes: 4,
        difficulty: 'medium',
        dataUrl: './puzzles/vol1/p04-nonogram-watch.json',
      },
    ]);
    expect(matched?.puzzleId).toBe('p04-nonogram-watch');
  });

  it('KeepsakeDrawer Watchmaker Collector Stamps derive real unlock states across all 12 awards and inspect cleanly with zero native inputs', () => {
    const twelvePages: VolumeManifest['pages'] = [
      { pageNumber: 1, puzzleId: 'p01-mini-crossword', kind: 'mini-crossword', title: 'Mini', shortTitle: 'Mini', subtitle: '', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p01.json' },
      { pageNumber: 2, puzzleId: 'p02-whats-wrong', kind: 'whats-wrong', title: 'Piano', shortTitle: 'Piano', subtitle: '', estimatedMinutes: 5, difficulty: 'easy', dataUrl: './p02.json' },
      { pageNumber: 3, puzzleId: 'p03-dot-to-dot-moth', kind: 'dot-to-dot', title: 'Moth', shortTitle: 'Moth', subtitle: '', estimatedMinutes: 6, difficulty: 'easy', dataUrl: './p03.json' },
      { pageNumber: 4, puzzleId: 'p04-nonogram-watch', kind: 'nonogram', title: 'Watch', shortTitle: 'Watch', subtitle: '', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './p04.json' },
      { pageNumber: 5, puzzleId: 'p05-wordle', kind: 'wordle', title: 'Wordle', shortTitle: 'Wordle', subtitle: '', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p05.json' },
      { pageNumber: 6, puzzleId: 'p06-word-search', kind: 'word-search', title: 'Search', shortTitle: 'Search', subtitle: '', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './p06.json' },
      { pageNumber: 7, puzzleId: 'p07-hangman', kind: 'hangman', title: 'Ringmaster', shortTitle: 'Ringmaster', subtitle: '', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './p07.json' },
      { pageNumber: 8, puzzleId: 'p08-connections', kind: 'connections', title: 'Connections', shortTitle: 'Connections', subtitle: '', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './p08.json' },
      { pageNumber: 9, puzzleId: 'p09-rebus', kind: 'rebus', title: 'Rebus', shortTitle: 'Rebus', subtitle: '', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './p09.json' },
      { pageNumber: 10, puzzleId: 'p10-murdle', kind: 'murdle', title: 'Murdle', shortTitle: 'Murdle', subtitle: '', estimatedMinutes: 6, difficulty: 'spicy', dataUrl: './p10.json' },
      { pageNumber: 11, puzzleId: 'p11-classic-crossword', kind: 'classic-crossword', title: 'Classic', shortTitle: 'Classic', subtitle: '', estimatedMinutes: 8, difficulty: 'spicy', dataUrl: './p11.json' },
      { pageNumber: 12, puzzleId: 'p12-showcase-coloring', kind: 'coloring', title: 'Airship', shortTitle: 'Airship', subtitle: '', estimatedMinutes: 8, difficulty: 'easy', dataUrl: './p12.json' },
    ];

    // 1. Fresh empty save -> 0 / 12 unlocked
    const emptyEval = evaluateKeepsakeAwards({ pages: twelvePages, puzzles: {}, vaultCracked: false });
    expect(emptyEval.length).toBe(12);
    expect(emptyEval.every((a) => !a.unlocked)).toBe(true);

    // 2. Partial real progress -> unlocks exact matching awards and keeps unearned locked
    const partialPuzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {
      'p01-mini-crossword': { stateVersion: 1, puzzleId: 'p01-mini-crossword', kind: 'mini-crossword', solved: true, solvedAtIso: '2026-12-28T01:00:00Z', bookmarked: false, elapsedMs: 60000, hintsUsed: 0, progressPercent: 100, data: {} },
      'p02-whats-wrong': { stateVersion: 1, puzzleId: 'p02-whats-wrong', kind: 'whats-wrong', solved: true, solvedAtIso: '2026-12-28T01:10:00Z', bookmarked: false, elapsedMs: 90000, hintsUsed: 0, progressPercent: 100, data: { foundIds: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] } },
      'p03-dot-to-dot-moth': { stateVersion: 1, puzzleId: 'p03-dot-to-dot-moth', kind: 'dot-to-dot', solved: true, solvedAtIso: '2026-12-28T01:20:00Z', bookmarked: false, elapsedMs: 120000, hintsUsed: 1, progressPercent: 100, data: { coloringState: { artworkDataUrl: 'data:image/webp;base64,AAAA', usedBrushes: ['pencil', 'smudger'] } } },
      'p07-hangman': { stateVersion: 1, puzzleId: 'p07-hangman', kind: 'hangman', solved: true, solvedAtIso: '2026-12-28T01:30:00Z', bookmarked: false, elapsedMs: 70000, hintsUsed: 0, progressPercent: 100, data: { wrongGuesses: 0, status: 'won', completedEntryIds: ['h1', 'h2', 'h3'] } },
      'p08-connections': { stateVersion: 1, puzzleId: 'p08-connections', kind: 'connections', solved: true, solvedAtIso: '2026-12-28T01:40:00Z', bookmarked: false, elapsedMs: 80000, hintsUsed: 0, progressPercent: 100, data: { mistakesMade: 0, status: 'won', replayIndex: 3 } },
      'p10-murdle': { stateVersion: 1, puzzleId: 'p10-murdle', kind: 'murdle', solved: true, solvedAtIso: '2026-12-28T01:50:00Z', bookmarked: false, elapsedMs: 95000, hintsUsed: 0, progressPercent: 100, data: { completedCaseIds: ['c1', 'c2', 'c3'] } },
    };

    const partialEval = evaluateKeepsakeAwards({
      pages: twelvePages,
      puzzles: partialPuzzles,
      vaultCracked: true,
    });
    const byId = new Map(partialEval.map((a) => [a.stamp.id, a]));
    expect(byId.get('award-01-first-stamp')?.unlocked).toBe(true);
    expect(byId.get('award-02-zero-hint')?.unlocked).toBe(true);
    expect(byId.get('award-03-glass-artisan')?.unlocked).toBe(true);
    expect(byId.get('award-04-piano-eagle')?.unlocked).toBe(true);
    expect(byId.get('award-05-octopus-dodger')?.unlocked).toBe(true);
    expect(byId.get('award-06-vault-cracker')?.unlocked).toBe(true);
    expect(byId.get('award-07-full-issue')?.unlocked).toBe(false); // 6/12 solved
    expect(byId.get('award-07-full-issue')?.progressLabel).toBe('6/12');
    expect(byId.get('award-08-blender-virtuoso')?.unlocked).toBe(true);
    expect(byId.get('award-09-midnight-streak')?.unlocked).toBe(true);
    expect(byId.get('award-10-replay-enthusiast')?.unlocked).toBe(true); // 2 + 3 + 2 bonus clears >= 5
    expect(byId.get('award-11-murdle-inspector')?.unlocked).toBe(true);
    expect(byId.get('award-12-connections-master')?.unlocked).toBe(true);

    // 3. Render KeepsakeDrawer and verify all 12 plaques mount + tap-to-inspect displays criteria & ribbonQuip!
    const fullManifest: VolumeManifest = { ...SAMPLE_MANIFEST, pages: twelvePages };
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: fullManifest,
        puzzles: partialPuzzles,
        bookmarks: {},
        vaultCracked: true,
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.textContent).toContain(KEEPSAKE_AWARDS_CATALOG.galleryTitle);
    expect(container.textContent).toContain('11 / 12 Earned');
    const plaques = container.querySelectorAll<HTMLButtonElement>('.fb-award-plaque');
    expect(plaques.length).toBe(12);

    // Tap an unlocked plaque -> reveals canonical criteria & Royal Press ribbonQuip from keepsake-awards.json
    const eagleStamp = KEEPSAKE_AWARDS_CATALOG.stamps.find(
      (s) => s.id === 'award-04-piano-eagle',
    )!;
    const eagleBtn = container.querySelector<HTMLButtonElement>('[data-award-id="award-04-piano-eagle"]');
    expect(eagleBtn?.getAttribute('data-unlocked')).toBe('true');
    act(() => {
      eagleBtn!.click();
    });
    const slip = container.querySelector('.fb-award-detail-slip');
    expect(slip).not.toBeNull();
    expect(slip?.textContent).toContain(eagleStamp.criteria);
    expect(slip?.textContent).toContain(eagleStamp.ribbonQuip);

    // Tap the locked Full Issue plaque -> reveals criteria + 6 / 12 progress without unearned quip
    const fullBtn = container.querySelector<HTMLButtonElement>('[data-award-id="award-07-full-issue"]');
    expect(fullBtn?.getAttribute('data-unlocked')).toBe('false');
    act(() => {
      fullBtn!.click();
    });
    const lockedSlip = container.querySelector('.fb-award-detail-slip');
    expect(lockedSlip?.textContent).toContain('6 / 12');
    expect(lockedSlip?.querySelector('.fb-award-detail-quip')).toBeNull();

    // Collector's Shelf from issue-shelf-copy.json (Issues 02 & 03 + Custom Folio Press) mounts with zero dead buttons!
    const issue2 = getIssueShelfEntry(2)!;
    const issue3 = getIssueShelfEntry(3)!;
    const shelfTeasers = container.querySelectorAll('.fb-vol2-teaser');
    expect(shelfTeasers.length).toBe(2);
    expect(container.textContent).toContain(ISSUE_SHELF_COPY.shelfTitle);
    expect(container.textContent).toContain(issue2.title);
    expect(container.textContent).toContain(issue3.title);
    expect(container.textContent).toContain(ISSUE_SHELF_COPY.customFolioShelfCard.title);
    expect(shelfTeasers[0]?.querySelectorAll('button').length).toBe(0);
    expect(shelfTeasers[0]?.querySelector('img')?.getAttribute('src')).toContain('vol2-cover.webp');
    // Issue 03 has no bundled image yet -> renders Roman III cloth emblem with ZERO speculative 404 <img>!
    expect(shelfTeasers[1]?.querySelector('img')).toBeNull();
    expect(shelfTeasers[1]?.textContent).toContain('III');

    // Full 12/12 Issue Complete renders Issue 01 grandCompletePostscript inside Master Solver Certificate!
    const allTwelveSolved: Record<string, SavedPuzzleEnvelope<unknown>> = {};
    for (const p of twelvePages) {
      allTwelveSolved[p.puzzleId] = {
        stateVersion: 1,
        puzzleId: p.puzzleId,
        kind: p.kind,
        solved: true,
        solvedAtIso: '2026-12-28T05:00:00Z',
        bookmarked: false,
        elapsedMs: 45000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      };
    }
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: fullManifest,
        puzzles: allTwelveSolved,
        bookmarks: {},
        vaultCracked: true,
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    const issue1 = getIssueShelfEntry(1)!;
    expect(container.querySelector('.fb-certificate-postscript')?.textContent).toContain(
      issue1.grandCompletePostscript,
    );
  });

  it('TocSheet multi-page All view mounts data-driven Collector Shelf colophon from issue-shelf-copy.json with zero dead buttons', () => {
    const twelvePages: VolumeManifest['pages'] = Array.from({ length: 12 }, (_, idx) => ({
      pageNumber: idx + 1,
      puzzleId: `p${String(idx + 1).padStart(2, '0')}-wordle`,
      kind: 'wordle',
      title: `Puzzle ${idx + 1}`,
      shortTitle: `Puzzle ${idx + 1}`,
      subtitle: 'Test',
      estimatedMinutes: 3,
      difficulty: 'easy',
      dataUrl: './p05.json',
    }));

    renderInto(
      React.createElement(TocSheet, {
        manifest: { ...SAMPLE_MANIFEST, pages: twelvePages },
        puzzles: {},
        bookmarks: {},
        muted: false,
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(12);
    const issue2 = getIssueShelfEntry(2)!;
    const issue3 = getIssueShelfEntry(3)!;
    const vol2HubPlate = container.querySelector('.fb-hub-vol2-plate');
    expect(vol2HubPlate).not.toBeNull();
    expect(vol2HubPlate?.textContent).toContain(issue2.title);
    expect(vol2HubPlate?.textContent).toContain(issue2.editionStamp);
    expect(vol2HubPlate?.textContent).toContain(issue3.title);
    expect(vol2HubPlate?.querySelectorAll('button').length).toBe(0);
    expect(vol2HubPlate?.querySelector('img')?.getAttribute('src')).toContain('vol2-cover.webp');
  });

  it('BookShell Portrait suppresses floating SOLVED! stamp & persistent marginalia on spot-the-difference twin plates', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const spotManifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      pages: [
        {
          pageNumber: 13,
          puzzleId: 'p13-spot-diff-desk',
          kind: 'spot-the-difference',
          title: "The Watchmaker's Observatory Desk",
          shortTitle: 'Observatory',
          subtitle: 'Compare twin plates cleanly',
          estimatedMinutes: 5,
          difficulty: 'medium',
          dataUrl: './p13.json',
        },
      ],
    };

    const MockSpotDiff: React.FC<{ onSolved: (p: unknown) => void }> = ({ onSolved }) =>
      React.createElement(
        'button',
        {
          type: 'button',
          className: 'mock-spot-solve',
          onClick: () =>
            onSolved({
              puzzleId: 'p13-spot-diff-desk',
              elapsedMs: 12000,
              hintsUsed: 0,
              summaryLine: 'All differences found!',
            }),
        },
        'Solve SpotDiff',
      );

    vi.useFakeTimers();
    try {
      renderInto(
        React.createElement(BookShell, {
          manifest: spotManifest,
          registry: { 'spot-the-difference': MockSpotDiff as never },
          preloadedPuzzles: { 'p13-spot-diff-desk': { targets: [] } },
          audioEngine: mockAudio,
          bookTheme: 'grand-miniature',
          initialView: 13,
        }),
      );
      act(() => {
        container.querySelector<HTMLButtonElement>('.mock-spot-solve')!.click();
      });
      act(() => {
        vi.advanceTimersByTime(1400);
      });
      const admireBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Admire Page',
      );
      act(() => {
        admireBtn!.click();
      });
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
      expect(container.querySelector('.fb-page-marginalia-slot')).toBeNull();
      expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();
    } finally {
      vi.useRealTimers();
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('KeepsakeDrawer Save Print exports local artworkDataUrl with clean filename, zero nested buttons, and brief confirmation', () => {
    expect(
      buildPrintDownloadFilename('Sun-Moth', 'data:image/webp;base64,UklGRh4AAABXRUJQ'),
    ).toBe('the-grand-miniature-sun-moth.webp');
    expect(
      buildPrintDownloadFilename('Brass Airship', 'data:image/png;base64,iVBORw0KGgo='),
    ).toBe('the-grand-miniature-brass-airship.png');

    const fakeArt = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    const sunMothManifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      pages: [
        {
          pageNumber: 3,
          puzzleId: 'p03-dot-to-dot-moth',
          kind: 'dot-to-dot',
          title: 'The Clockwork Sun-Moth',
          shortTitle: 'Sun-Moth',
          subtitle: 'Trace & paint stained glass',
          estimatedMinutes: 6,
          difficulty: 'easy',
          dataUrl: './p03.json',
        },
      ],
    };
    const puzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {
      'p03-dot-to-dot-moth': {
        stateVersion: 1,
        puzzleId: 'p03-dot-to-dot-moth',
        kind: 'dot-to-dot',
        solved: true,
        bookmarked: false,
        elapsedMs: 90000,
        hintsUsed: 0,
        progressPercent: 100,
        data: { coloringState: { artworkDataUrl: fakeArt } },
      },
    };

    const clickedDownloads: Array<{ href: string; download: string }> = [];
    const origCreate = document.createElement.bind(document);
    const createSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreate(tagName);
      if (tagName.toLowerCase() === 'a') {
        vi.spyOn(el as HTMLAnchorElement, 'click').mockImplementation(() => {
          clickedDownloads.push({
            href: (el as HTMLAnchorElement).getAttribute('href') ?? '',
            download: (el as HTMLAnchorElement).getAttribute('download') ?? '',
          });
        });
      }
      return el;
    });

    vi.useFakeTimers();
    try {
      renderInto(
        React.createElement(KeepsakeDrawer, {
          manifest: sunMothManifest,
          puzzles,
          bookmarks: {},
          onPlayFoley: vi.fn(),
          onSelectPage: vi.fn(),
          onClose: vi.fn(),
        }),
      );

      assertZeroNativeInputs(container);
      // Zero nested buttons inside .fb-studio-masterpiece-btn!
      expect(container.querySelector('.fb-studio-masterpiece-btn button')).toBeNull();
      const saveBtn = container.querySelector<HTMLButtonElement>('.fb-save-print-btn');
      expect(saveBtn).not.toBeNull();
      expect(saveBtn?.textContent).toContain('Save Print');

      act(() => {
        saveBtn!.click();
      });
      expect(clickedDownloads.length).toBe(1);
      expect(clickedDownloads[0]).toEqual({
        href: fakeArt,
        download: 'the-grand-miniature-sun-moth.webp',
      });
      expect(saveBtn?.getAttribute('data-saved')).toBe('true');
      expect(saveBtn?.textContent).toContain('Print saved!');

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(saveBtn?.getAttribute('data-saved')).toBe('false');
      expect(saveBtn?.textContent).toContain('Save Print');
    } finally {
      createSpy.mockRestore();
      vi.useRealTimers();
    }
  });

  it('BookShell global Ctrl+Z / Cmd+Z (Undo) & Ctrl+Y / Cmd+Shift+Z (Redo) respect canUndo/canRedo and pause while modals are open', () => {
    const undoSpy = vi.fn();
    const redoSpy = vi.fn();
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const MockEditablePuzzle: React.FC<{
      registerHandle: (h: unknown) => void;
      onCapabilitiesChange: (c: unknown) => void;
    }> = ({ registerHandle, onCapabilitiesChange }) => {
      React.useEffect(() => {
        onCapabilitiesChange({ canUndo: true, canRedo: true, canHint: false, isZoomed: false });
        registerHandle({
          undo: undoSpy,
          redo: redoSpy,
          requestHint: vi.fn(),
          reset: vi.fn(),
          zoomReset: vi.fn(),
        });
        return () => registerHandle(null);
      }, [registerHandle, onCapabilitiesChange]);
      return React.createElement('div', null, 'Editable Stage');
    };

    renderInto(
      React.createElement(BookShell, {
        manifest: SAMPLE_MANIFEST,
        registry: { 'mini-crossword': MockEditablePuzzle as never },
        preloadedPuzzles: { 'p01-mini-crossword': {} },
        audioEngine: mockAudio,
        bookTheme: 'grand-miniature',
        initialView: 1,
      }),
    );

    // Ctrl+Z -> Undo
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true }));
    });
    expect(undoSpy).toHaveBeenCalledTimes(1);

    // Cmd+Z -> Undo
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, cancelable: true }));
    });
    expect(undoSpy).toHaveBeenCalledTimes(2);

    // Ctrl+Y -> Redo
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, cancelable: true }));
    });
    expect(redoSpy).toHaveBeenCalledTimes(1);

    // Cmd+Shift+Z -> Redo
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Z', metaKey: true, shiftKey: true, cancelable: true }),
      );
    });
    expect(redoSpy).toHaveBeenCalledTimes(2);

    // Open How to Play modal -> Ctrl+Z & Ctrl+Y must be ignored while modal is open!
    const howToBtn = container.querySelector<HTMLButtonElement>('button[aria-label="How to Play"]');
    act(() => {
      howToBtn!.click();
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, cancelable: true }));
    });
    expect(undoSpy).toHaveBeenCalledTimes(2);
    expect(redoSpy).toHaveBeenCalledTimes(2);
  });

  it('QA Pass 6 [P0-BLOCKER-P07]: Hangman PaperKeyboard renders 9-9-8 rack with zero dead Backspace and real HTML disabled on spent keys', () => {
    const emitted: KeyboardEventPayload[] = [];
    renderInto(
      React.createElement(PaperKeyboard, {
        layout: 'hangman-998',
        spec: {
          kind: 'qwerty',
          keyStates: {
            A: 'correct',
            Z: 'absent',
            M: 'used',
          },
        },
        onEmit: (ev) => emitted.push(ev),
        onPlayFoley: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const rows = container.querySelectorAll('.fb-qwerty-row');
    expect(rows.length).toBe(3);
    expect(rows[0]?.querySelectorAll('button.fb-key-hit').length).toBe(9);
    expect(rows[1]?.querySelectorAll('button.fb-key-hit').length).toBe(9);
    expect(rows[2]?.querySelectorAll('button.fb-key-hit').length).toBe(8);
    expect(container.querySelector('[data-key="BACKSPACE"]')).toBeNull();

    const keyA = container.querySelector<HTMLButtonElement>('[data-key="A"]')!;
    const keyZ = container.querySelector<HTMLButtonElement>('[data-key="Z"]')!;
    const keyM = container.querySelector<HTMLButtonElement>('[data-key="M"]')!;
    const keyB = container.querySelector<HTMLButtonElement>('[data-key="B"]')!;

    expect(keyA.disabled).toBe(true);
    expect(keyZ.disabled).toBe(true);
    expect(keyM.disabled).toBe(true);
    expect(keyB.disabled).toBe(false);

    // Spent keys must NEVER emit duplicate char events
    act(() => {
      dispatchPointer(keyA, 'pointerdown');
      dispatchPointer(container.querySelector('.fb-qwerty')!, 'pointerup');
      dispatchPointer(keyZ, 'pointerdown');
      dispatchPointer(container.querySelector('.fb-qwerty')!, 'pointerup');
    });
    expect(emitted.length).toBe(0);

    // Unguessed key emits cleanly
    act(() => {
      dispatchPointer(keyB, 'pointerdown');
      dispatchPointer(container.querySelector('.fb-qwerty')!, 'pointerup');
    });
    expect(emitted).toEqual([{ type: 'char', value: 'B' }]);
  });

  it('QA Pass 6 [P1-MAJOR-P02-03 & SHELL-01]: Suppresses Portrait floating stamp on whats-wrong AND hides permanently dead Undo/Redo ghost buttons', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const MockWhatsWrong: React.FC<{
      onCapabilitiesChange: (c: unknown) => void;
      onSolved: (p: unknown) => void;
    }> = ({ onCapabilitiesChange, onSolved }) => {
      React.useEffect(() => {
        onCapabilitiesChange({ canUndo: false, canRedo: false, canHint: true, isZoomed: false });
      }, [onCapabilitiesChange]);
      return React.createElement(
        'button',
        {
          type: 'button',
          className: 'mock-ww-solve',
          onClick: () =>
            onSolved({
              puzzleId: 'p02-whats-wrong',
              elapsedMs: 14000,
              hintsUsed: 0,
              summaryLine: 'All absurdities spotted!',
            }),
        },
        'Solve WhatsWrong',
      );
    };

    vi.useFakeTimers();
    try {
      renderInto(
        React.createElement(BookShell, {
          manifest: SAMPLE_MANIFEST,
          registry: { 'whats-wrong': MockWhatsWrong as never },
          preloadedPuzzles: { 'p02-whats-wrong': { targets: [] } },
          audioEngine: mockAudio,
          bookTheme: 'grand-miniature',
          initialView: 2,
        }),
      );

      // Zero dead Undo/Redo buttons anywhere on whats-wrong (Portrait strip, Desktop bar, Landscape rail!)
      expect(container.querySelector('.fb-portrait-tools-strip')).toBeNull();
      expect(container.querySelector('button[aria-label="Undo"]')).toBeNull();
      expect(container.querySelector('button[aria-label="Redo"]')).toBeNull();

      // Solve -> Admire Page -> floating stamp suppressed on Grand Piano, inline seal rendered cleanly in Admire Bar!
      act(() => {
        container.querySelector<HTMLButtonElement>('.mock-ww-solve')!.click();
      });
      act(() => {
        vi.advanceTimersByTime(1400);
      });
      const admireBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Admire Page',
      );
      act(() => {
        admireBtn!.click();
      });
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
      expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();
      expect(container.querySelector('.fb-admire-bar button[aria-label="Undo"]')).toBeNull();

      // Landscape 844x390 ART_VISUAL_KINDS also suppress floating .fb-solved-stamp (preventing overlap with right studio dock)
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 844 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 390 });
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
      expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });

      // PM Ruling [SHELL-UNDO-DECISION-01]: Undo-capable kinds (e.g., mini-crossword/coloring) keep Portrait Undo/Redo
      // steadily mounted on Turn 0 so coloring/grid pages NEVER suffer a 48px layout shift on Move #1!
      const MockUndoCapable: React.FC<{ onCapabilitiesChange: (c: unknown) => void }> = ({
        onCapabilitiesChange,
      }) => {
        React.useEffect(() => {
          onCapabilitiesChange({ canUndo: false, canRedo: false, canHint: true, isZoomed: false });
        }, [onCapabilitiesChange]);
        return React.createElement('div', null, 'Mini Crossword Stage');
      };
      renderInto(
        React.createElement(BookShell, {
          key: 'undo-capable-mount',
          manifest: SAMPLE_MANIFEST,
          registry: { 'mini-crossword': MockUndoCapable as never },
          preloadedPuzzles: { 'p01-mini-crossword': {} },
          audioEngine: mockAudio,
          bookTheme: 'grand-miniature',
          initialView: 1,
        }),
      );
      expect(container.querySelector('.fb-portrait-tools-strip')).not.toBeNull();
      expect(
        container.querySelector('.fb-portrait-tools-strip button[aria-label="Undo"]'),
      ).not.toBeNull();
    } finally {
      vi.useRealTimers();
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Multi-Volume Collector Bookshelf hides switcher when only vol1 is published and switches live with isolated saves when vol2 publishes', () => {
    const store = new Map<string, string>();
    const memoryStorage: Storage = {
      get length() {
        return store.size;
      },
      clear() {
        store.clear();
      },
      getItem(key: string) {
        return store.has(key) ? (store.get(key) ?? null) : null;
      },
      key(index: number) {
        return Array.from(store.keys())[index] ?? null;
      },
      removeItem(key: string) {
        store.delete(key);
      },
      setItem(key: string, value: string) {
        store.set(String(key), String(value));
      },
    };
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: memoryStorage,
    });

    clearBookSave('vol1');
    clearBookSave('vol2');
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const vol1Manifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      volumeId: 'vol1',
      issueNumber: 1,
      title: 'THE GRAND MINIATURE',
      subtitle: 'Inside the Brass Pocket Watch',
      editionLabel: 'Pocket Almanac • Vol. 1',
    };
    const vol2Manifest: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol2',
      issueNumber: 2,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Ship-in-a-Bottle Archipelago',
      editionLabel: 'Pocket Almanac • Vol. 2',
      coverArtUrl: './assets/art/vol2-cover.webp',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'v2-p01-harbor-mini',
          kind: 'mini-crossword',
          title: 'Harbor Master Mini',
          shortTitle: 'Harbor Mini',
          subtitle: 'Chart the miniature lighthouse.',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './puzzles/vol2/p01.json',
        },
      ],
    };

    const singleVolLibrary: LibraryManifest = {
      schemaVersion: 1,
      defaultVolumeId: 'vol1',
      volumes: [
        {
          volumeId: 'vol1',
          issueNumber: 1,
          title: vol1Manifest.title,
          subtitle: vol1Manifest.subtitle,
          editionLabel: vol1Manifest.editionLabel,
          manifestUrl: './puzzles/vol1/manifest.json',
          published: true,
        },
        {
          volumeId: 'vol2',
          issueNumber: 2,
          title: vol2Manifest.title,
          subtitle: vol2Manifest.subtitle,
          editionLabel: vol2Manifest.editionLabel,
          manifestUrl: './puzzles/vol2/manifest.json',
          published: false,
        },
      ],
    };

    // 1. Sprint 2 single-volume state: ZERO cover switcher tabs and ZERO dead shelf buttons!
    renderInto(
      React.createElement(BookShell, {
        library: singleVolLibrary,
        volumeManifests: { vol1: vol1Manifest },
        registry: {},
        audioEngine: mockAudio,
        bookTheme: 'grand-miniature',
        initialView: 'cover',
      }),
    );
    expect(container.querySelector('.fb-cover-volume-switcher')).toBeNull();

    // 2. Sprint 3 multi-volume state (vol1 + vol2 published): live switcher mounts & preserves mute across isolated saves!
    const multiVolLibrary: LibraryManifest = {
      ...singleVolLibrary,
      volumes: singleVolLibrary.volumes.map((v) => ({ ...v, published: true })),
    };

    renderInto(
      React.createElement(BookShell, {
        library: multiVolLibrary,
        volumeManifests: { vol1: vol1Manifest, vol2: vol2Manifest },
        registry: {},
        audioEngine: mockAudio,
        bookTheme: 'grand-miniature',
        initialView: 'cover',
      }),
    );

    const tabs = container.querySelectorAll<HTMLButtonElement>('.fb-volume-tab');
    expect(tabs.length).toBe(2);
    expect(container.textContent).toContain('Inside the Brass Pocket Watch');

    // Mute audio on Vol 1
    const muteBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Mute audio"]')!;
    act(() => {
      muteBtn.click();
    });
    expect(loadBookSave('vol1').muted).toBe(true);

    // Switch to Vol 2 via Cover tab -> loads Ship-in-a-Bottle Archipelago & keeps audio muted!
    const vol2Tab = container.querySelector<HTMLButtonElement>('[data-volume-id="vol2"]')!;
    act(() => {
      vol2Tab.click();
    });
    expect(container.textContent).toContain('The Ship-in-a-Bottle Archipelago');
    expect(loadBookSave('vol2').muted).toBe(true);

    // Open Keepsake on Vol 2 -> Vol 1 Watchmaker Vault is hidden, Royal Collector's Shelf has live Open Issue No. 01 button!
    const keepsakeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Keepsake'),
    )!;
    act(() => {
      keepsakeBtn.click();
    });
    expect(container.querySelector('.fb-vault-box')).toBeNull();
    const openVol1Btn = container.querySelector<HTMLButtonElement>('[data-open-volume="vol1"]');
    expect(openVol1Btn).not.toBeNull();
    act(() => {
      openVol1Btn!.click();
    });
    expect(container.textContent).toContain('Inside the Brass Pocket Watch');
  });

  it('Sprint 3 shell prep: HowToPlaySheet & gameModeCatalog support all 5 Sprint 3 kinds with bespoke SVGs and zero dead Sprint 2 toggles', () => {
    const sprint3Kinds: Array<{
      kind: Sprint3PuzzleKind;
      expectedMood: string;
      expectedSvgText: string;
      alias: string;
    }> = [
      {
        kind: 'clockwork-bridges',
        expectedMood: 'clockwork-logic',
        expectedSvgText: '2 bridges',
        alias: 'hashi',
      },
      {
        kind: 'gilded-calcudoku',
        expectedMood: 'clockwork-logic',
        expectedSvgText: '2 × 3 = 6×',
        alias: 'kenken',
      },
      {
        kind: 'lantern-gallery',
        expectedMood: 'clockwork-logic',
        expectedSvgText: 'Light every tile',
        alias: 'akari',
      },
      {
        kind: 'cross-wordle',
        expectedMood: 'ink-and-wit',
        expectedSvgText: 'Shared Junction',
        alias: 'waffle',
      },
      {
        kind: 'letter-wheel',
        expectedMood: 'ink-and-wit',
        expectedSvgText: 'Pangram',
        alias: 'spelling-bee',
      },
      {
        kind: 'clockwork-jumble',
        expectedMood: 'ink-and-wit',
        expectedSvgText: 'Punchline!',
        alias: 'jumble',
      },
    ];

    // Sprint 2 manifest MUST NOT expose any unpublished Sprint 3 toggle chips (zero dead buttons!)
    const sprint2Avail = getAvailableCatalogTypesForPages(SAMPLE_MANIFEST.pages).map((t) => t.type);
    for (const item of sprint3Kinds) {
      expect(sprint2Avail).not.toContain(item.kind);
      expect(canonicalizeCatalogType(item.alias)).toBe(item.kind);
      expect(getMoodForPuzzleKind(item.kind)).toBe(item.expectedMood);
      expect(getGenreTheme(item.kind).primary).toMatch(/^#[0-9A-Fa-f]{6}$/);

      const guide = getHowToPlayGuide(item.kind);
      expect(guide.steps.length).toBe(3);
      expect(guide.proTip.length).toBeGreaterThan(8);

      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: item.kind,
          viewportMode: 'portrait',
          onClose: vi.fn(),
        }),
      );
      assertZeroNativeInputs(container);
      const svgText = container.querySelector('.fb-howto-diagram-svg')?.textContent ?? '';
      expect(svgText).toContain(item.expectedSvgText);
      expect(svgText).not.toContain('Tap square to focus word');
    }

    // Once Sprint 3 adds pages into a manifest, getAvailableCatalogTypesForPages exposes them cleanly!
    const sprint3Pages = sprint3Kinds.map((item, idx) => ({
      pageNumber: idx + 1,
      puzzleId: `v3-p0${idx + 1}-${item.kind}`,
      kind: item.kind as unknown as VolumeManifest['pages'][number]['kind'],
      title: item.kind,
      shortTitle: item.kind,
      subtitle: 'Sprint 3 test',
      estimatedMinutes: 4,
      difficulty: 'medium' as const,
      dataUrl: './p.json',
    }));
    const sprint3Avail = getAvailableCatalogTypesForPages(sprint3Pages).map((t) => t.type);
    for (const item of sprint3Kinds) {
      expect(sprint3Avail).toContain(item.kind);
    }
  });

  it('Play My Custom Folio session navigates Prev/Next strictly within filtered folio, shows Folio X of Y, and exits cleanly back to All', () => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (k: string) => (store.has(k) ? (store.get(k) ?? null) : null),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => store.delete(k),
        setItem: (k: string, v: string) => store.set(String(k), String(v)),
      },
    });
    clearBookSave('vol1');

    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const sixPageManifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      pages: [
        ...SAMPLE_MANIFEST.pages,
        {
          pageNumber: 6,
          puzzleId: 'p06-rebus',
          kind: 'rebus',
          title: 'Brass Rebus Gallery',
          shortTitle: 'Rebus',
          subtitle: 'Decode sight-puns.',
          estimatedMinutes: 2,
          difficulty: 'easy',
          dataUrl: './p06.json',
        },
      ],
    };

    const StubPage: React.FC<{ puzzle: { tag: string } }> = ({ puzzle }) =>
      React.createElement('div', { 'data-testid': 'stub-stage' }, puzzle.tag);

    try {
      renderInto(
        React.createElement(BookShell, {
          manifest: sixPageManifest,
          registry: {
            'mini-crossword': StubPage as never,
            'whats-wrong': StubPage as never,
            'dot-to-dot': StubPage as never,
            nonogram: StubPage as never,
            wordle: StubPage as never,
            rebus: StubPage as never,
          },
          preloadedPuzzles: {
            'p01-mini-crossword': { tag: 'STAGE-P01' },
            'p02-whats-wrong': { tag: 'STAGE-P02' },
            'p03-dot-to-dot-cat': { tag: 'STAGE-P03' },
            'p04-nonogram': { tag: 'STAGE-P04' },
            'p05-wordle': { tag: 'STAGE-P05' },
            'p06-rebus': { tag: 'STAGE-P06' },
          },
          audioEngine: mockAudio,
          bookTheme: 'grand-miniature',
          initialView: 'toc',
        }),
      );

      // In All mode, Play My Folio strip MUST NOT appear (zero clutter on default full-issue view!)
      expect(container.querySelector('[data-testid="play-my-folio-btn"]')).toBeNull();

      // Switch to Word (ink-and-wit -> p01 Mini CW, p05 Wordle, p06 Rebus = 3 puzzles)
      const wordTab = container.querySelector<HTMLButtonElement>(
        '.fb-hub-filter-tab[data-mood="ink-and-wit"]',
      )!;
      act(() => {
        wordTab.click();
      });

      const playFolioBtn = container.querySelector<HTMLButtonElement>(
        '[data-testid="play-my-folio-btn"]',
      );
      expect(playFolioBtn).not.toBeNull();
      expect(playFolioBtn?.textContent).toContain('Play My Folio');

      // Launch Folio -> lands on Page 1 ("Folio 1 of 3")
      act(() => {
        playFolioBtn!.click();
      });
      expect(container.querySelector('[data-testid="stub-stage"]')?.textContent).toBe('STAGE-P01');
      expect(container.querySelector('.fb-desktop-page-num')?.textContent).toContain('Folio 1 of 3');

      // Click Next › -> skips Pages 2, 3, 4 and lands straight on Page 5 ("Folio 2 of 3")!
      const nextBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Next ›',
      )!;
      act(() => {
        nextBtn.click();
      });
      expect(container.querySelector('[data-testid="stub-stage"]')?.textContent).toBe('STAGE-P05');
      expect(container.querySelector('.fb-desktop-page-num')?.textContent).toContain('Folio 2 of 3');

      // Click Next › again -> lands on Page 6 ("Folio 3 of 3"), Next › now disabled!
      act(() => {
        nextBtn.click();
      });
      expect(container.querySelector('[data-testid="stub-stage"]')?.textContent).toBe('STAGE-P06');
      expect(container.querySelector('.fb-desktop-page-num')?.textContent).toContain('Folio 3 of 3');
      expect(nextBtn.disabled).toBe(true);

      // Click Prev ‹ -> steps cleanly back to Page 5 ("Folio 2 of 3")
      const prevBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === '‹ Prev',
      )!;
      act(() => {
        prevBtn.click();
      });
      expect(container.querySelector('[data-testid="stub-stage"]')?.textContent).toBe('STAGE-P05');

      // 1-tap Exit Folio -> stays on Page 5, restores full-issue header ("Page 05 of 06"), and Prev ‹ now goes to Page 4!
      const exitBtn = container.querySelector<HTMLButtonElement>('[data-testid="exit-folio-btn"]');
      expect(exitBtn).not.toBeNull();
      act(() => {
        exitBtn!.click();
      });
      expect(container.querySelector('[data-testid="stub-stage"]')?.textContent).toBe('STAGE-P05');
      expect(container.querySelector('.fb-desktop-page-num')?.textContent).toBe('Page 05 of 06');
      expect(container.querySelector('[data-testid="exit-folio-btn"]')).toBeNull();

      act(() => {
        prevBtn.click();
      });
      expect(container.querySelector('[data-testid="stub-stage"]')?.textContent).toBe('STAGE-P04');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('QA Pass 7 [P0-VETO4-KB-01]: PaperKeyboard shows raised antique-ivory key preview popup on pointerdown and clears cleanly after release', () => {
    vi.useFakeTimers();
    try {
      const emitted: KeyboardEventPayload[] = [];
      renderInto(
        React.createElement(PaperKeyboard, {
          spec: { kind: 'qwerty', primaryActionId: 'ENTER', primaryActionLabel: 'ENTER' },
          onEmit: (ev) => emitted.push(ev),
          onPlayFoley: vi.fn(),
        }),
      );

      expect(container.querySelector('[data-testid="key-preview-pop"]')).toBeNull();
      const keyQ = container.querySelector<HTMLButtonElement>('[data-key="Q"]')!;
      act(() => {
        dispatchPointer(keyQ, 'pointerdown');
      });
      const pop = container.querySelector('[data-testid="key-preview-pop"]');
      expect(pop).not.toBeNull();
      expect(pop?.getAttribute('data-letter')).toBe('Q');

      act(() => {
        dispatchPointer(container.querySelector('.fb-qwerty')!, 'pointerup');
      });
      expect(emitted).toEqual([{ type: 'char', value: 'Q' }]);
      // Brief 90ms tactile release echo clears cleanly
      act(() => {
        vi.advanceTimersByTime(120);
      });
      expect(container.querySelector('[data-testid="key-preview-pop"]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('GitHub Pages Check for Updates compares against baked gm-build-id meta, avoids blind reload when current, and flushes SW/CacheStorage while preserving 100% of saves + gm_artwork_*', async () => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (k: string) => (store.has(k) ? (store.get(k) ?? null) : null),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => store.delete(k),
        setItem: (k: string, v: string) => store.set(String(k), String(v)),
      },
    });
    resetUpdateCheckStateForTest();

    // Seed vol1 save, vol2 save, AND custom painted artwork in localStorage!
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'p01-mini-crossword',
        kind: 'mini-crossword',
        solved: true,
        bookmarked: true,
        elapsedMs: 18000,
        hintsUsed: 0,
        progressPercent: 100,
        data: { solved: true },
      },
      'vol1',
    );
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'v2-p01-sudoku',
        kind: 'sudoku',
        solved: true,
        bookmarked: false,
        elapsedMs: 22000,
        hintsUsed: 0,
        progressPercent: 100,
        data: { grid: [] },
      },
      'vol2',
    );
    window.localStorage.setItem(
      'gm_artwork_p12-showcase-coloring',
      'data:image/webp;base64,UklGRh4AAABXRUJQ',
    );

    const vol1Before = window.localStorage.getItem('folded_back_save_v1');
    const vol2Before = window.localStorage.getItem('folded_back_save_v1_vol2');
    const artBefore = window.localStorage.getItem('gm_artwork_p12-showcase-coloring');

    // Bake <meta name="gm-build-id" content="sprint-2-0.2.0" /> into document.head
    const meta = document.createElement('meta');
    meta.name = 'gm-build-id';
    meta.content = 'sprint-2-0.2.0';
    document.head.appendChild(meta);

    const unregisterSpy = vi.fn().mockResolvedValue(true);
    const deleteCacheSpy = vi.fn().mockResolvedValue(true);
    const reloadSpy = vi.fn();
    const origLocation = window.location;
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistrations: vi.fn().mockResolvedValue([{ unregister: unregisterSpy }]),
      },
    });
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: {
        keys: vi.fn().mockResolvedValue(['folded-back-offline-v2']),
        delete: deleteCacheSpy,
      },
    });
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...origLocation, reload: reloadSpy },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ buildId: 'sprint-2-0.2.0', builtAt: '2026-12-28T05:55:00Z' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ buildId: 'sprint-3-0.3.0', builtAt: '2026-12-29T01:00:00Z' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    try {
      renderInto(React.createElement(UpdateCheckControl, { onPlayClick: vi.fn() }));
      const checkBtn = container.querySelector<HTMLButtonElement>('.fb-update-link')!;
      expect(checkBtn.textContent).toContain('Check for Updates');

      // 1. Current build -> reports UP TO DATE • sprint-2-0.2.0 with ZERO blind reload!
      await act(async () => {
        checkBtn.click();
        await Promise.resolve();
      });
      expect(fetchMock).toHaveBeenLastCalledWith(
        expect.stringContaining('version.json'),
        expect.objectContaining({ cache: 'no-store' }),
      );
      expect(container.textContent).toContain('UP TO DATE • sprint-2-0.2.0');
      expect(reloadSpy).toHaveBeenCalledTimes(0);

      // 2. Newer build deployed on GitHub Pages -> shows UPDATE AVAILABLE • Apply ▸
      const recheckBtn = container.querySelector<HTMLButtonElement>('.fb-update-link')!;
      await act(async () => {
        recheckBtn.click();
        await Promise.resolve();
      });
      const applyBtn = container.querySelector<HTMLButtonElement>('[data-testid="apply-update-btn"]');
      expect(applyBtn).not.toBeNull();
      expect(applyBtn?.getAttribute('aria-label')).toContain('sprint-3-0.3.0');

      // 3. Apply Update -> flushes SW & CacheStorage, reloads, preserves 100% of vol1 + vol2 + gm_artwork_*!
      await act(async () => {
        applyBtn!.click();
        await Promise.resolve();
      });
      expect(unregisterSpy).toHaveBeenCalledTimes(1);
      expect(deleteCacheSpy).toHaveBeenCalledWith('folded-back-offline-v2');
      expect(reloadSpy).toHaveBeenCalledTimes(1);
      expect(window.localStorage.getItem('folded_back_save_v1')).toBe(vol1Before);
      expect(window.localStorage.getItem('folded_back_save_v1_vol2')).toBe(vol2Before);
      expect(window.localStorage.getItem('gm_artwork_p12-showcase-coloring')).toBe(artBefore);
    } finally {
      meta.remove();
      vi.unstubAllGlobals();
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: origLocation,
      });
      resetUpdateCheckStateForTest();
    }
  });

  it('Sprint 3 3-Issue Tactile Collector Bookshelf renders framed cover thumbnails, per-issue solved counts, and 1-tap switching across Vol 1, Vol 2, and Bonus Arcade', () => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (k: string) => (store.has(k) ? (store.get(k) ?? null) : null),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => store.delete(k),
        setItem: (k: string, v: string) => store.set(String(k), String(v)),
      },
    });
    clearBookSave('vol1');
    clearBookSave('vol2');
    clearBookSave('arcade');

    // Seed 2 solved puzzles in vol2
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'v2-p01',
        kind: 'sudoku',
        solved: true,
        bookmarked: false,
        elapsedMs: 10000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      },
      'vol2',
    );
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'v2-p02',
        kind: 'queens',
        solved: true,
        bookmarked: false,
        elapsedMs: 12000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      },
      'vol2',
    );

    const threePublished: LibraryManifest['volumes'] = [
      {
        volumeId: 'vol1',
        issueNumber: 1,
        title: 'THE GRAND MINIATURE',
        subtitle: 'Inside the Brass Pocket Watch',
        editionLabel: 'Pocket Almanac • Vol. 1',
        manifestUrl: './puzzles/vol1/manifest.json',
        coverArtUrl: './assets/art/vol1-cover.webp',
        accentHex: '#C23B2B',
        pageCount: 13,
        shortBadge: 'Vol. 01',
        published: true,
      },
      {
        volumeId: 'vol2',
        issueNumber: 2,
        title: 'THE GRAND MINIATURE',
        subtitle: 'The Ship-in-a-Bottle Archipelago',
        editionLabel: 'Pocket Almanac • Vol. 2',
        manifestUrl: './puzzles/vol2/manifest.json',
        coverArtUrl: './assets/art/vol2-cover.webp',
        accentHex: '#1B6B6E',
        pageCount: 11,
        shortBadge: 'Vol. 02',
        published: true,
      },
      {
        volumeId: 'arcade',
        issueNumber: 4,
        title: 'THE GRAND MINIATURE',
        subtitle: 'Bonus Arcade: Games #21–#25',
        editionLabel: 'Collector Bonus • Arcade',
        manifestUrl: './puzzles/arcade/manifest.json',
        accentHex: '#653C78',
        pageCount: 5,
        shortBadge: 'Arcade',
        published: true,
      },
    ];

    const onSelectVol = vi.fn();

    // 1. CoverView displays all 3 issue tabs with framed thumbnails & per-issue solved counts!
    renderInto(
      React.createElement(CoverView, {
        manifest: SAMPLE_MANIFEST,
        solvedCount: 1,
        resumePage: null,
        muted: false,
        publishedVolumes: threePublished,
        activeVolumeId: 'vol1',
        onSelectVolume: onSelectVol,
        onOpenPrimary: vi.fn(),
        onOpenToc: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    const coverTabs = container.querySelectorAll<HTMLButtonElement>('.fb-volume-tab');
    expect(coverTabs.length).toBe(3);
    expect(container.querySelectorAll('.fb-volume-tab-thumb').length).toBe(3);
    expect(coverTabs[1]?.textContent).toContain('Vol. 02');
    expect(coverTabs[1]?.textContent).toContain('2/11');
    expect(coverTabs[2]?.textContent).toContain('Arcade');
    expect(coverTabs[2]?.textContent).toContain('0/5');
    act(() => {
      coverTabs[2]!.click();
    });
    expect(onSelectVol).toHaveBeenCalledWith('arcade');

    // 2. TocSheet multi-page gallery renders BOTH Vol 2 & Bonus Arcade live bookshelf cards with tallies!
    const sixPages = [
      ...SAMPLE_MANIFEST.pages,
      {
        pageNumber: 6,
        puzzleId: 'p06-rebus',
        kind: 'rebus' as const,
        title: 'Rebus',
        shortTitle: 'Rebus',
        subtitle: 'Puns',
        estimatedMinutes: 3,
        difficulty: 'easy' as const,
        dataUrl: './p06.json',
      },
    ];
    renderInto(
      React.createElement(TocSheet, {
        manifest: { ...SAMPLE_MANIFEST, pages: sixPages },
        puzzles: {},
        bookmarks: {},
        muted: false,
        publishedVolumes: threePublished,
        activeVolumeId: 'vol1',
        onSelectVolume: onSelectVol,
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    const openVol2 = container.querySelector<HTMLButtonElement>('[data-open-volume="vol2"]');
    const openArcade = container.querySelector<HTMLButtonElement>('[data-open-volume="arcade"]');
    expect(openVol2?.textContent).toContain('2/11');
    expect(openArcade?.textContent).toContain('0/5');
    act(() => {
      openVol2!.click();
    });
    expect(onSelectVol).toHaveBeenCalledWith('vol2');
  });

  it('Switching volumes with an incompatible Custom Folio filter never strands on an empty gallery and resets cleanly to All with a subtle notice', () => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (k: string) => (store.has(k) ? (store.get(k) ?? null) : null),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => store.delete(k),
        setItem: (k: string, v: string) => store.set(String(k), String(v)),
      },
    });
    clearBookSave('vol1');
    clearBookSave('vol2');

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const vol1Manifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      volumeId: 'vol1',
      issueNumber: 1,
      pages: [
        ...SAMPLE_MANIFEST.pages,
        {
          pageNumber: 6,
          puzzleId: 'p06-coloring',
          kind: 'coloring',
          title: 'Brass Airship',
          shortTitle: 'Airship',
          subtitle: 'Stained glass.',
          estimatedMinutes: 5,
          difficulty: 'easy',
          dataUrl: './p06.json',
        },
      ],
    };
    const vol2Manifest: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol2',
      issueNumber: 2,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Ship-in-a-Bottle Archipelago',
      editionLabel: 'Pocket Almanac • Vol. 2',
      coverArtUrl: './assets/art/vol2-cover.webp',
      pages: Array.from({ length: 6 }, (_, i) => ({
        pageNumber: i + 1,
        puzzleId: `v2-p0${i + 1}-sudoku`,
        kind: 'sudoku' as const,
        title: `Harbor Sudoku ${i + 1}`,
        shortTitle: `Sudoku ${i + 1}`,
        subtitle: 'Pure logic only — zero studio pages.',
        estimatedMinutes: 4,
        difficulty: 'medium' as const,
        dataUrl: `./v2-p0${i + 1}.json`,
      })),
    };

    const twoVolLibrary: LibraryManifest = {
      schemaVersion: 1,
      defaultVolumeId: 'vol1',
      volumes: [
        {
          volumeId: 'vol1',
          issueNumber: 1,
          title: vol1Manifest.title,
          subtitle: vol1Manifest.subtitle,
          editionLabel: vol1Manifest.editionLabel,
          manifestUrl: './puzzles/vol1/manifest.json',
          pageCount: 6,
          published: true,
        },
        {
          volumeId: 'vol2',
          issueNumber: 2,
          title: vol2Manifest.title,
          subtitle: vol2Manifest.subtitle,
          editionLabel: vol2Manifest.editionLabel,
          manifestUrl: './puzzles/vol2/manifest.json',
          pageCount: 6,
          published: true,
        },
      ],
    };

    renderInto(
      React.createElement(BookShell, {
        library: twoVolLibrary,
        volumeManifests: { vol1: vol1Manifest, vol2: vol2Manifest },
        registry: {},
        audioEngine: mockAudio,
        bookTheme: 'grand-miniature',
        initialView: 'toc',
      }),
    );

    // 1. Activate Studio filter on Vol 1 -> shows 2 Studio cards (p03 dot-to-dot + p06 coloring)
    const studioTab = container.querySelector<HTMLButtonElement>(
      '.fb-hub-filter-tab[data-mood="stained-glass-studio"]',
    )!;
    act(() => {
      studioTab.click();
    });
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(2);

    // 2. Return to Cover & switch to Vol 2 (which has 0 Studio pages!) -> open Contents
    const backCoverBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Cover'),
    )!;
    act(() => {
      backCoverBtn.click();
    });
    const vol2Tab = container.querySelector<HTMLButtonElement>('[data-volume-id="vol2"]')!;
    act(() => {
      vol2Tab.click();
    });
    const contentsBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Contents'),
    )!;
    act(() => {
      contentsBtn.click();
    });

    // 3. ZERO empty gallery! Auto-reset cleanly to 'all', rendering all 6 Vol 2 cards + subtle notice!
    expect(loadBookSave('vol2').folioFilter.mode).toBe('all');
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(6);
    const notice = container.querySelector('[data-testid="folio-fallback-notice"]');
    expect(notice).not.toBeNull();
    expect(notice?.textContent).toContain('Showing all 6 pages');

    // Dismiss notice cleanly
    const dismissBtn = notice!.querySelector<HTMLButtonElement>('button[aria-label="Dismiss filter notice"]')!;
    act(() => {
      dismissBtn.click();
    });
    expect(container.querySelector('[data-testid="folio-fallback-notice"]')).toBeNull();
  });

  it('QA Round 8 [P0-BLOCKER-PROGRESS-WIPE & P12-PROGRESS & P02-DUPEZOOM]: Bonus replay never revokes Stamped/Vault Seal, framed Coloring stays 100%, and ART_VISUAL_KINDS never mount duplicate Zoom 1x', () => {
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() {
          return store.size;
        },
        clear: () => store.clear(),
        getItem: (k: string) => (store.has(k) ? (store.get(k) ?? null) : null),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        removeItem: (k: string) => store.delete(k),
        setItem: (k: string, v: string) => store.set(String(k), String(v)),
      },
    });
    clearBookSave('vol1');

    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const MockWordleBonus: React.FC<{
      onSolved: (p: unknown) => void;
      onStateChange: (s: unknown, pct: number) => void;
    }> = ({ onSolved, onStateChange }) =>
      React.createElement(
        'div',
        null,
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'r8-win-wordle',
            onClick: () => {
              onStateChange({ entryIndex: 0, guesses: ['CHIME'], status: 'won' }, 100);
              onSolved({
                puzzleId: 'p05-wordle',
                elapsedMs: 12000,
                hintsUsed: 0,
                summaryLine: 'CHIME solved!',
              });
            },
          },
          'Win Round 1',
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'r8-start-round3',
            onClick: () => {
              onStateChange({ entryIndex: 2, guesses: [], status: 'playing' }, 0);
              onStateChange({ entryIndex: 2, guesses: ['CRANE'], status: 'playing' }, 14);
            },
          },
          'Play Round 3',
        ),
      );

    const MockZoomedArt: React.FC<{
      onCapabilitiesChange: (c: unknown) => void;
      onSolved: (p: unknown) => void;
      onStateChange: (s: unknown, pct: number) => void;
    }> = ({ onCapabilitiesChange, onSolved, onStateChange }) => {
      React.useEffect(() => {
        onCapabilitiesChange({ canUndo: false, canRedo: false, canHint: true, isZoomed: true });
      }, [onCapabilitiesChange]);
      return React.createElement(
        'div',
        null,
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'r8-frame-color',
            onClick: () => {
              onSolved({
                puzzleId: 'p12-showcase-coloring',
                elapsedMs: 20000,
                hintsUsed: 0,
                summaryLine: 'Masterpiece framed!',
              });
              // Subsequent free-color coverage update (<100%) MUST NOT drop solved or revert to 99%!
              onStateChange({ mode: 'free', coveragePercent: 24 }, 24);
              onStateChange({ mode: 'free', coveragePercent: 99 }, 99);
            },
          },
          'Frame Artwork',
        ),
      );
    };

    const r8Manifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      pages: [
        ...SAMPLE_MANIFEST.pages,
        {
          pageNumber: 12,
          puzzleId: 'p12-showcase-coloring',
          kind: 'coloring',
          title: 'The Nautilus Brass Airship',
          shortTitle: 'Brass Airship',
          subtitle: 'Free color & frame.',
          estimatedMinutes: 7,
          difficulty: 'easy',
          dataUrl: './p12.json',
        },
      ],
    };

    try {
      // 1. [P0-BLOCKER-PROGRESS-WIPE]: Solve Wordle Round 1 -> enter Round 3 (progress 14%) -> Stamped ✓ & Brass Seal STAY LOCKED!
      renderInto(
        React.createElement(BookShell, {
          manifest: r8Manifest,
          registry: {
            wordle: MockWordleBonus as never,
            'whats-wrong': MockZoomedArt as never,
            coloring: MockZoomedArt as never,
          },
          preloadedPuzzles: {
            'p05-wordle': {},
            'p02-whats-wrong': { targets: [] },
            'p12-showcase-coloring': {},
          },
          audioEngine: mockAudio,
          bookTheme: 'grand-miniature',
          initialView: 5,
        }),
      );

      act(() => {
        container.querySelector<HTMLButtonElement>('.r8-win-wordle')!.click();
      });
      expect(loadBookSave('vol1').puzzles['p05-wordle']?.solved).toBe(true);

      act(() => {
        container.querySelector<HTMLButtonElement>('.r8-start-round3')!.click();
      });
      // Saved progress MUST remain solved=true & 100% (NEVER reverted to 14% done!)
      expect(loadBookSave('vol1').puzzles['p05-wordle']?.solved).toBe(true);
      expect(loadBookSave('vol1').puzzles['p05-wordle']?.progressPercent).toBe(100);
      // Stage stamp clears cleanly during active Round 3 play so player isn't obstructed!
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();

      // Open Gallery -> p.05 MUST show Stamped ✓ (not 14% done!)
      act(() => {
        container.querySelector<HTMLButtonElement>('.fb-folio button[aria-label="Table of Contents"]')!.click();
      });
      const p05Card = Array.from(container.querySelectorAll('.fb-hub-card')).find((c) =>
        c.textContent?.includes('p.05'),
      )!;
      expect(p05Card.textContent).toContain('Stamped ✓');
      expect(p05Card.textContent).not.toContain('14% done');

      // Open Keepsake -> p05 Brass Vault Seal MUST stay UNLOCKED!
      const keepsakeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.trim() === 'Keepsake',
      )!;
      act(() => {
        keepsakeBtn.click();
      });
      const unlockedSeals = container.querySelectorAll('.fb-vault-slot[data-unlocked="true"]');
      expect(unlockedSeals.length).toBeGreaterThanOrEqual(1);
      act(() => {
        container.querySelector<HTMLButtonElement>('button[aria-label="Close Keepsake"]')!.click();
      });

      // 2. [P1-MAJOR-P02-DUPEZOOM]: Open zoomed Page 2 whats-wrong -> ZERO duplicate BookShell "Zoom 1×" button!
      const p02Card = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-hub-card')).find((c) =>
        c.textContent?.includes('p.02'),
      )!;
      act(() => {
        p02Card.click();
      });
      const zoomButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
        /Zoom 1×|Reset Zoom/i.test(b.textContent ?? ''),
      );
      expect(zoomButtons.length).toBe(0);

      // 3. [P0-BLOCKER-P12-PROGRESS]: Open Page 12 coloring -> Frame Artwork + partial coverage onStateChange -> Stamped ✓ (NEVER 99% done!)
      act(() => {
        container.querySelector<HTMLButtonElement>('.fb-folio button[aria-label="Table of Contents"]')!.click();
      });
      const p12Card = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-hub-card')).find((c) =>
        c.textContent?.includes('p.12'),
      )!;
      act(() => {
        p12Card.click();
      });
      act(() => {
        container.querySelector<HTMLButtonElement>('.r8-frame-color')!.click();
      });
      expect(loadBookSave('vol1').puzzles['p12-showcase-coloring']?.solved).toBe(true);
      expect(loadBookSave('vol1').puzzles['p12-showcase-coloring']?.progressPercent).toBe(100);
      act(() => {
        container.querySelector<HTMLButtonElement>('.fb-folio button[aria-label="Table of Contents"]')!.click();
      });
      const p12CardAfter = Array.from(container.querySelectorAll('.fb-hub-card')).find((c) =>
        c.textContent?.includes('p.12'),
      )!;
      expect(p12CardAfter.textContent).toContain('Stamped ✓');
      expect(p12CardAfter.textContent).not.toContain('99% done');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });
});
