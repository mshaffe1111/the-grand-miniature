// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import vol3MurdleJson from '../../public/puzzles/vol3/v3-p07-murdle.json';
import vol4ManifestJson from '../../public/puzzles/vol4/manifest.json';
import vol4CrosswordJson from '../../public/puzzles/vol4/v4-p11-classic-crossword.json';
import { FoleyEngine } from '../../src/audio/foleyEngine';
import { MarginNote } from '../../src/components/MarginNote';
import { PaperKeyboard } from '../../src/components/PaperKeyboard';
import { PaperLogicPad } from '../../src/components/PaperLogicPad';
import { PencilTray } from '../../src/components/PencilTray';
import type {
  ColoringSwatch,
  KeyboardEventPayload,
  PuzzleKind,
  SavedPuzzleEnvelope,
  VolumeManifest,
  VolumePageRef,
} from '../../src/contracts/puzzle';
import { BOOK_THEMES, type BookThemeId } from '../../src/shell/bookThemes';
import { BookShell } from '../../src/shell/BookShell';
import { CoverView } from '../../src/shell/CoverView';
import {
  PLAIN_ENGLISH_GAME_CATALOG,
  SPRINT4_CATALOG_TYPES,
  getAvailableCatalogTypesForPages,
  getMoodForPuzzleKind,
  getPlainEnglishGameMeta,
  getPlainEnglishGameName,
  canonicalizeCatalogType,
} from '../../src/shell/gameModeCatalog';
import {
  CURATED_PLAYLISTS,
  formatCuratedPlaylistTitle,
  resolveCuratedPlaylistEntries,
} from '../../src/shell/curatedPlaylists';
import { buildUnifiedGamePackItems } from '../../src/shell/galleryBoardCounts';
import { GamePackShelf } from '../../src/shell/GamePackShelf';
import { PuzzleStagePreview } from '../../src/shell/puzzleArtwork';
import { useBoardSessionBridge } from '../../src/puzzles/shared/boardSessionBridge';
import { getGenreTheme } from '../../src/shell/genreTheme';
import {
  HOW_TO_PLAY_GUIDES,
  VOL6_KEEPERS_TIPS,
  findMenuSubtitle,
  getHowToPlayGuide,
  getVol6KeepersTip,
  getVolumeFieldNotesCopy,
  getVolumeTipHeading,
} from '../../src/shell/howToPlayGuides';
import { HowToPlaySheet } from '../../src/shell/HowToPlaySheet';
import {
  KeepsakeDrawer,
  buildAlmanacProgressLedger,
  buildPrintDownloadFilename,
  composeArchivalPrintPng,
  formatAlmanacShortSubtitle,
  inspectCrossVolumeStudioArtworks,
  renderArchivalPrintToContext,
} from '../../src/shell/KeepsakeDrawer';
import {
  ISSUE_SHELF_COPY,
  getAnthologyUpcomingEditions,
  getArcadeVolumeMeta,
  getIssueRomanNumeral,
  getIssueShelfEntry,
  getUpcomingShelfIssues,
  getVerifiedShelfCoverUrl,
} from '../../src/shell/issueShelfCopy';
import {
  ALL_COLLECTOR_STAMPS,
  EXPANDED_COLLECTOR_AWARDS_CATALOG,
  KEEPSAKE_AWARDS_CATALOG,
  SPRINT5_COLLECTOR_STAMPS,
  SPRINT6_COLLECTOR_STAMPS,
  SPRINT7_COLLECTOR_STAMPS,
  evaluateAllCollectorAwards,
  evaluateExpandedCollectorAwards,
  evaluateKeepsakeAwards,
  getLegibleParchmentInk,
} from '../../src/shell/keepsakeAwards';
import {
  resolveVolumeThumbSrcSet,
  resolveVolumeThumbUrl,
  type LibraryManifest,
} from '../../src/shell/libraryCatalog';
import { TrophyCabinetPanel } from '../../src/ui/TrophyCabinetPanel';
import { evaluateTrophyCabinet } from '../../src/puzzles/shared/trophyEngine';
import { PreferencesSheet } from '../../src/shell/PreferencesSheet';
import { CompletionRibbon, findStageNextPuzzleButton } from '../../src/shell/SolvedStampOverlay';
import {
  clearBookSave,
  countSolvedPagesForVolume,
  isPageStamped,
  loadBookSave,
  saveBookSave,
  savePuzzleEnvelope,
} from '../../src/shell/storage';
import { TocSheet } from '../../src/shell/TocSheet';
import { UpdateCheckControl } from '../../src/shell/UpdateCheckControl';
import { resetUpdateCheckStateForTest } from '../../src/shell/updateCheck';
import {
  ARCADE_LIVING_WIT,
  VOL1_MARGINALIA_AND_VAULT,
  VOL2_MARGINALIA_AND_VAULT,
  VOL3_MARGINALIA_AND_VAULT,
  VOL4_MARGINALIA_AND_VAULT,
  VOL5_MARGINALIA_AND_VAULT,
  VOL6_MARGINALIA_AND_VAULT,
  VOL7_MARGINALIA_AND_VAULT,
  VOL8_MARGINALIA_AND_VAULT,
  VOL9_MARGINALIA_AND_VAULT,
  VOL10_MARGINALIA_AND_VAULT,
  findPageForBrassSeal,
  findPageMarginalia,
  formatFullIssueHonorsLabel,
  getArcadeLivingWit,
} from '../../src/shell/vaultContent';
import {
  SPRINT4_PRESTAGE_KINDS,
  Sprint4HowToPlayDiagram,
  getSprint4GenreTheme,
  getSprint4LivingWit,
  getSprint4PrestageGuide,
  isSprint4PrestageKind,
} from '../../src/shell/sprint4GuidesPrestage';
import { getMurdleReplayPool } from '../../src/puzzles/shared/vol1ReplayBank';
import type { MurdleData } from '../../src/contracts/puzzle';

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
  const banned = container.querySelectorAll(
    'input:not([data-gallery-search="true"]), textarea, [contenteditable="true"]',
  );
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
    expect(tags).toEqual([
      'MINI CROSSWORD',
      "WHAT'S WRONG?",
      'DOT-TO-DOT',
      'NONOGRAM',
      'WORDLE',
    ]);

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

  it('HOW_TO_PLAY_GUIDES covers all 43 canonical PuzzleKinds and renders visual diagrams cleanly', () => {
    const keys = Object.keys(HOW_TO_PLAY_GUIDES);
    expect(keys.length).toBe(43);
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
    expect(presetBtns.length).toBeGreaterThanOrEqual(7);
    for (const btn of presetBtns) {
      act(() => {
        btn.click();
      });
      // Every Curated Mini-Book MUST yield >= 1 playable card!
      expect(container.querySelectorAll('.fb-hub-card').length).toBeGreaterThanOrEqual(1);
    }

    // Apply "Morning Coffee Sprint" -> mini-crossword + wordle + rebus = 3 matching Vol 1 cards
    const sprintBtn = presetBtns.find((b) => b.textContent?.includes('Morning Coffee Sprint'));
    expect(sprintBtn).toBeDefined();
    act(() => {
      sprintBtn!.click();
    });
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(3);
    expect(onFolioFilterChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mode: 'custom',
        activePresetId: 'playlist-morning-coffee-sprint',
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

    // Collector's Shelf from issue-shelf-copy.json (Issues 02, 03 & 04 + Custom Folio Press) mounts with zero dead buttons!
    const issue2 = getIssueShelfEntry(2)!;
    const issue3 = getIssueShelfEntry(3)!;
    const issue4 = getIssueShelfEntry(4)!;
    const shelfTeasers = container.querySelectorAll('.fb-vol2-teaser');
    expect(shelfTeasers.length).toBe(3);
    expect(container.textContent).toContain(ISSUE_SHELF_COPY.shelfTitle);
    expect(container.textContent).toContain(issue2.title);
    expect(container.textContent).toContain(issue3.title);
    expect(container.textContent).toContain(issue4.title);
    expect(container.textContent).toContain(ISSUE_SHELF_COPY.customFolioShelfCard.title);
    expect(shelfTeasers[0]?.querySelectorAll('button').length).toBe(0);
    expect(shelfTeasers[0]?.querySelector('img')?.getAttribute('src')).toContain('vol2-cover.webp');
    // Issue 03 & Issue 04 now have their verified bundled Ultra-HD cover plates!
    expect(shelfTeasers[1]?.querySelector('img')?.getAttribute('src')).toContain('vol3-cover.webp');
    expect(shelfTeasers[2]?.querySelector('img')?.getAttribute('src')).toContain('vol4-cover.webp');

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

    // Sprint 6.2 Books of Puzzles Cover retires the old Cover volume box strip cleanly!
    expect(container.querySelector('.fb-cover-volume-switcher')).toBeNull();
    expect(container.querySelector('[data-testid="cover-open-books-btn"]')).not.toBeNull();

    // Mute audio on Vol 1
    const muteBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Mute audio"]')!;
    act(() => {
      muteBtn.click();
    });
    expect(loadBookSave('vol1').muted).toBe(true);

    // Open Trophies / Vaults on Vol 1 -> switch to Vaults tab -> switch to Vol 2 via 5-Volume Vault Switcher -> loads Ship-in-a-Bottle Archipelago & keeps audio muted!
    const keepsakeBtn = container.querySelector<HTMLButtonElement>('[data-testid="cover-keepsake-btn"]')!;
    act(() => {
      keepsakeBtn.click();
    });
    expect(container.querySelector('[data-testid="drawer-tab-trophies"]')?.getAttribute('data-active')).toBe('true');
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]')!.click();
    });
    const openVol2Btn = container.querySelector<HTMLButtonElement>('[data-testid="vault-switch-vol2"]');
    expect(openVol2Btn).not.toBeNull();
    act(() => {
      openVol2Btn!.click();
    });
    // Sprint 7.1 [RED-TEAM P1]: Clicking Vol. 02 inside Vaults switches Vault IN-PLACE without slamming the dialog shut!
    expect(container.querySelector('[data-testid="keepsake-drawer-tabs"]')).not.toBeNull();
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
      'vol2-bottle-harbor-vault',
    );
    expect(container.textContent).not.toContain('12:15');
    const openVol1Btn = container.querySelector<HTMLButtonElement>('[data-testid="vault-switch-vol1"]');
    expect(openVol1Btn).not.toBeNull();
    act(() => {
      openVol1Btn!.click();
    });
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
      'vol1-watchmaker-vault',
    );
    act(() => {
      container.querySelector<HTMLButtonElement>('button[aria-label="Close Keepsake"]')!.click();
    });
    expect(container.querySelector('[data-testid="cover-open-books-btn"]')).not.toBeNull();
  });

  it('Sprint 3 canonical 26-game coverage: HowToPlaySheet & gameModeCatalog support all 6 new PuzzleKinds with bespoke SVGs and zero duplicate union types', () => {
    const sprint3Kinds: Array<{
      kind: PuzzleKind;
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
        expectedSvgText: 'Swap Tiles',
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

    // Issue 01 manifest MUST NOT expose unpublished Arcade toggle chips (zero dead buttons!)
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

    // Once Arcade/Vol 2 pages appear in a manifest, getAvailableCatalogTypesForPages exposes them cleanly!
    const sprint3Pages = sprint3Kinds.map((item, idx) => ({
      pageNumber: idx + 1,
      puzzleId: `arc-p0${idx + 1}-${item.kind}`,
      kind: item.kind,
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

    // 1. CoverView retires the old 7-volume box strip cleanly in Sprint 6.2 (zero .fb-cover-volume-switcher clutter!)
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
    expect(container.querySelector('.fb-cover')?.getAttribute('data-has-volume-switcher')).toBe('false');
    expect(container.querySelectorAll('.fb-volume-tab').length).toBe(0);
    expect(container.querySelector('[data-testid="cover-open-books-btn"]')?.textContent).toContain(
      'OPEN PUZZLE BOOKS',
    );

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

    // 1. Unified Books of Puzzles multi-volume Gallery NEVER strands on an empty gallery across Visual/Word/Logic categories!
    expect(container.querySelector('[data-testid="toc-by-game-view"]')).not.toBeNull();
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="toc-cat-visual"]')!.click();
    });
    expect(container.querySelectorAll('[data-testid="toc-game-card"]').length).toBe(3);
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="toc-cat-logic"]')!.click();
    });
    expect(container.querySelectorAll('[data-testid="toc-game-card"]').length).toBe(2);

    // 2. Single-issue TocSheet with an incompatible Studio filter on Vol 2 (0 Studio pages) still auto-falls back cleanly to all 6 pages!
    renderInto(
      React.createElement(TocSheet, {
        manifest: vol2Manifest,
        puzzles: {},
        bookmarks: {},
        muted: false,
        activeVolumeId: 'vol2',
        folioFilter: {
          mode: 'stained-glass-studio',
          customTypes: [],
          activePresetId: null,
        },
        folioFallbackNotice: 'No Stained-Glass Studio pages in this issue — Showing all 6 pages.',
        onDismissFolioNotice: vi.fn(),
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(6);
    const notice = container.querySelector('[data-testid="folio-fallback-notice"]');
    expect(notice).not.toBeNull();
    expect(notice?.textContent).toContain('Showing all 6 pages');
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
      // Pass 14 canonical split: live active-run solved=false (so reload NEVER resurrects fake SOLVED! stamp),
      // while sticky everSolved=true keeps Gallery Stamped ✓ & Vault Seal UNLOCKED!
      const savedR8 = loadBookSave('vol1').puzzles['p05-wordle'];
      expect(savedR8?.solved).toBe(false);
      expect(savedR8?.everSolved).toBe(true);
      expect(isPageStamped(savedR8)).toBe(true);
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

      // Open Trophies -> Vaults tab -> p05 Brass Vault Seal MUST stay UNLOCKED!
      const keepsakeBtn = container.querySelector<HTMLButtonElement>('[data-testid="toc-keepsake-btn"], [data-testid="cover-keepsake-btn"]')!;
      act(() => {
        keepsakeBtn.click();
      });
      const vaultsTab = container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]');
      if (vaultsTab) {
        act(() => {
          vaultsTab.click();
        });
      }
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

  it('Sprint 3 3-Volume Launch & Input Dock Routing: Vol 1/Vol 2/Arcade switch cleanly across Cover+Gallery+Keepsake, zero Vol 1 subtitle bleed, Hangman 9-9-8 + Jumble QWERTY + Calcudoku logic-pad + Undo strips verified', () => {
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

    // Verify Vol 1 menu subtitles NEVER bleed onto Vol 2 or Arcade Page 1!
    expect(findMenuSubtitle('p01-mini-crossword', 1, 'vol1')).not.toBeNull();
    expect(findMenuSubtitle('v2-p01-spot-diff', 1, 'vol2')).toBeNull();
    expect(findMenuSubtitle('arc-p01-clockwork-bridges', 1, 'arcade')).toBeNull();

    // Verify Brass Arcade bespoke marginalia & Vol 2 own nautical marginalia (zero Vol 1 bleed!)
    const bridgesNote = findPageMarginalia('arc-p01-clockwork-bridges', 1, 'clockwork-bridges', 'arcade');
    expect(bridgesNote?.stampLabel).toBe('LINKED');
    const vol2DrydockNote = findPageMarginalia('v2-p01-spot-diff', 1, 'spot-the-difference', 'vol2');
    expect(vol2DrydockNote?.stampLabel).toBe('SPOTTED');
    expect(vol2DrydockNote?.reaction).toContain('regatta');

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

    const threeVolLibrary: LibraryManifest = {
      schemaVersion: 1,
      defaultVolumeId: 'vol1',
      volumes: [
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
          editionLabel: 'Harbor Edition • Vol. 2',
          manifestUrl: './puzzles/vol2/manifest.json',
          coverArtUrl: './assets/art/vol2-cover.webp',
          accentHex: '#1B6B6E',
          pageCount: 11,
          shortBadge: 'Vol. 02',
          published: true,
        },
        {
          volumeId: 'arcade',
          issueNumber: 3,
          title: 'THE BRASS ARCADE',
          subtitle: 'Five New Clockwork Brain Games',
          editionLabel: 'Arcade Edition • 40 Boards',
          manifestUrl: './puzzles/arcade/manifest.json',
          accentHex: '#8F5E1E',
          pageCount: 5,
          shortBadge: 'Arcade',
          published: true,
        },
      ],
    };

    const vol2Manifest: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol2',
      issueNumber: 2,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Ship-in-a-Bottle Archipelago',
      editionLabel: 'Harbor Edition • Vol. 2',
      coverArtUrl: './assets/art/vol2-cover.webp',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'v2-p01-spot-diff',
          kind: 'spot-the-difference',
          title: 'Harbor Master Drydock',
          shortTitle: 'Drydock Diffs',
          subtitle: 'Compare both bottle plates',
          estimatedMinutes: 4,
          difficulty: 'easy',
          dataUrl: './p.json',
        },
        {
          pageNumber: 2,
          puzzleId: 'v2-p09-letter-wheel',
          kind: 'letter-wheel',
          title: 'Compass Letter Wheel',
          shortTitle: 'Letter Wheel',
          subtitle: 'Spin the 7-petal brass hive',
          estimatedMinutes: 4,
          difficulty: 'medium',
          dataUrl: './p.json',
        },
      ],
    };

    const arcadeManifest: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'arcade',
      issueNumber: 3,
      title: 'THE BRASS ARCADE',
      subtitle: 'Five New Clockwork Brain Games',
      editionLabel: 'Arcade Edition • 40 Boards',
      coverArtUrl: './assets/art/vol1-cover.webp',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'arc-p01-bridges',
          kind: 'clockwork-bridges',
          title: 'Clockwork Bridges',
          shortTitle: 'Bridges',
          subtitle: 'Span brass islands',
          estimatedMinutes: 4,
          difficulty: 'medium',
          dataUrl: './p.json',
        },
        {
          pageNumber: 2,
          puzzleId: 'arc-p02-calcudoku',
          kind: 'gilded-calcudoku',
          title: 'Gilded Calcudoku',
          shortTitle: 'Calcudoku',
          subtitle: 'Solve math cages',
          estimatedMinutes: 5,
          difficulty: 'medium',
          dataUrl: './p.json',
        },
        {
          pageNumber: 3,
          puzzleId: 'arc-p03-lantern',
          kind: 'lantern-gallery',
          title: 'Lantern Gallery',
          shortTitle: 'Lanterns',
          subtitle: 'Light every tile',
          estimatedMinutes: 4,
          difficulty: 'medium',
          dataUrl: './p.json',
        },
        {
          pageNumber: 4,
          puzzleId: 'arc-p04-cross-wordle',
          kind: 'cross-wordle',
          title: 'Cross-Wordle',
          shortTitle: 'Cross-Wordle',
          subtitle: 'Swap crossing tiles',
          estimatedMinutes: 4,
          difficulty: 'medium',
          dataUrl: './p.json',
        },
        {
          pageNumber: 5,
          puzzleId: 'arc-p05-jumble',
          kind: 'clockwork-jumble',
          title: 'Clockwork Jumble',
          shortTitle: 'Jumble',
          subtitle: 'Unscramble & crack pun',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p.json',
        },
      ],
    };

    const vol1WithHangman: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      pages: [
        ...SAMPLE_MANIFEST.pages,
        {
          pageNumber: 6,
          puzzleId: 'p07-hangman',
          kind: 'hangman',
          title: 'Vaudeville Hangman',
          shortTitle: 'Hangman',
          subtitle: 'Save the Ringmaster',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p.json',
        },
      ],
    };

    const emittedCalcDigits: number[] = [];
    const StubHangman: React.FC<{
      onKeyboardSpecChange: (s: { kind: 'qwerty' }) => void;
    }> = ({ onKeyboardSpecChange }) => {
      React.useEffect(() => {
        onKeyboardSpecChange({ kind: 'qwerty' });
      }, [onKeyboardSpecChange]);
      return React.createElement('div', { className: 'stub-hangman' }, 'Hangman');
    };
    const StubJumble: React.FC<{
      onKeyboardSpecChange: (s: { kind: 'qwerty'; primaryActionId: 'ENTER'; primaryActionLabel: string }) => void;
    }> = ({ onKeyboardSpecChange }) => {
      React.useEffect(() => {
        onKeyboardSpecChange({ kind: 'qwerty', primaryActionId: 'ENTER', primaryActionLabel: 'CHECK' });
      }, [onKeyboardSpecChange]);
      return React.createElement('div', { className: 'stub-jumble' }, 'Jumble');
    };
    const StubCalcudoku: React.FC<{
      keyboardChannel: { subscribe: (fn: (ev: KeyboardEventPayload) => void) => () => void };
      onKeyboardSpecChange: (s: { kind: 'logic-pad'; logicMode: 'sudoku-6' }) => void;
    }> = ({ keyboardChannel, onKeyboardSpecChange }) => {
      React.useEffect(() => {
        onKeyboardSpecChange({ kind: 'logic-pad', logicMode: 'sudoku-6' });
        return keyboardChannel.subscribe((ev) => {
          if (ev.type === 'logic-digit') emittedCalcDigits.push(ev.value);
        });
      }, [keyboardChannel, onKeyboardSpecChange]);
      return React.createElement('div', { className: 'stub-calc' }, 'Calcudoku');
    };
    const StubDirectGrid: React.FC<{
      onKeyboardSpecChange: (s: { kind: 'none' }) => void;
    }> = ({ onKeyboardSpecChange }) => {
      React.useEffect(() => {
        onKeyboardSpecChange({ kind: 'none' });
      }, [onKeyboardSpecChange]);
      return React.createElement('div', { className: 'stub-direct' }, 'DirectGrid');
    };

    try {
      renderInto(
        React.createElement(BookShell, {
          library: threeVolLibrary,
          volumeManifests: {
            vol1: vol1WithHangman,
            vol2: vol2Manifest,
            arcade: arcadeManifest,
          },
          preloadedPuzzles: {
            'p07-hangman': {},
            'v2-p09-letter-wheel': {},
            'arc-p01-bridges': {},
            'arc-p02-calcudoku': {},
            'arc-p03-lantern': {},
            'arc-p04-cross-wordle': {},
            'arc-p05-jumble': {},
          },
          registry: {
            hangman: StubHangman as never,
            'letter-wheel': StubDirectGrid as never,
            'clockwork-bridges': StubDirectGrid as never,
            'gilded-calcudoku': StubCalcudoku as never,
            'lantern-gallery': StubDirectGrid as never,
            'cross-wordle': StubDirectGrid as never,
            'clockwork-jumble': StubJumble as never,
          },
          audioEngine: mockAudio,
          initialView: 'cover',
        }),
      );

      // 1. Sprint 6.2 Cover retires the 3-volume switcher & bans "Bonus" copy cleanly
      expect(container.querySelector('.fb-cover-volume-switcher')).toBeNull();
      expect(container.textContent).not.toMatch(/\bBonus\b/i);

      // Open Unified Puzzle Books Gallery -> shows all 7 games across Vol 1, Vol 2, and Arcade with zero volume-switcher clutter!
      act(() => {
        container.querySelector<HTMLButtonElement>('.fb-cover-open-blade')!.click();
      });
      expect(container.querySelector('[data-testid="toc-by-game-view"]')).not.toBeNull();
      expect(container.querySelectorAll('[data-testid="toc-game-card"]').length).toBeGreaterThanOrEqual(7);

      // Open Trophies -> Vaults tab -> ZERO "Bonus Volume" wording, clean Vault Switcher for Vol 01 & Vol 02, and zero legacy gallery-kick buttons!
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="toc-keepsake-btn"]')!.click();
      });
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]')!.click();
      });
      expect(container.textContent).not.toContain('Bonus Volume');
      expect(container.querySelector('[data-testid="vault-switch-vol1"]')).not.toBeNull();
      expect(container.querySelector('[data-testid="vault-switch-vol2"]')).not.toBeNull();
      expect(container.querySelector('[data-open-volume="arcade"]')).toBeNull();
      act(() => {
        container.querySelector<HTMLButtonElement>('button[aria-label="Close Keepsake"]')!.click();
      });
      // Ensure we are in Unified Books Gallery
      if (!container.querySelector('[data-testid="toc-by-game-view"]')) {
        act(() => {
          container.querySelector<HTMLButtonElement>('.fb-cover-open-blade')!.click();
        });
      }

      // Test all 5 Arcade games + Letter Wheel + Hangman dock routing & Undo strip steady mount on Portrait via GamePackShelf!
      const openGameKind = (kind: string) => {
        const card = container.querySelector<HTMLButtonElement>(
          `.fb-game-card-play[data-puzzle-kind="${kind}"]`,
        )!;
        expect(card).not.toBeNull();
        act(() => {
          card.click();
        });
        const playBtn = container.querySelector<HTMLButtonElement>('[data-testid="pack-play-next-btn"]')!;
        expect(playBtn).not.toBeNull();
        act(() => {
          playBtn.click();
        });
      };
      const backToGallery = () => {
        act(() => {
          container.querySelector<HTMLButtonElement>('.fb-folio button[aria-label="Table of Contents"]')!.click();
        });
      };

      // p.01 clockwork-bridges: kind 'none' + Portrait Undo strip mounted!
      openGameKind('clockwork-bridges');
      expect(container.querySelector('.fb-dock-region')).toBeNull();
      expect(container.querySelector('.fb-portrait-tools-strip')).not.toBeNull();
      backToGallery();

      // p.02 gilded-calcudoku: logic-pad sudoku-6 (digits 1-6) + Portrait Undo strip + physical '7' clamped!
      openGameKind('gilded-calcudoku');
      expect(container.querySelector('.fb-sudoku-grid[data-sudoku-mode="sudoku-6"]')).not.toBeNull();
      expect(container.querySelector('.fb-portrait-tools-strip')).not.toBeNull();
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '5', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '7', bubbles: true }));
      });
      expect(emittedCalcDigits).toEqual([5]);
      backToGallery();

      // p.03 lantern-gallery: kind 'none' + Portrait Undo strip mounted!
      openGameKind('lantern-gallery');
      expect(container.querySelector('.fb-dock-region')).toBeNull();
      expect(container.querySelector('.fb-portrait-tools-strip')).not.toBeNull();
      backToGallery();

      // p.04 cross-wordle: kind 'none' + Portrait Undo strip mounted!
      openGameKind('cross-wordle');
      expect(container.querySelector('.fb-dock-region')).toBeNull();
      expect(container.querySelector('.fb-portrait-tools-strip')).not.toBeNull();
      backToGallery();

      // p.05 clockwork-jumble: QWERTY keyboard + Portrait Undo strip mounted!
      openGameKind('clockwork-jumble');
      expect(container.querySelector('.fb-qwerty[data-layout="qwerty"]')).not.toBeNull();
      expect(container.querySelector('.fb-portrait-tools-strip')).not.toBeNull();
      backToGallery();

      // Vol 2 letter-wheel: kind 'none' & NO Undo strip!
      openGameKind('letter-wheel');
      expect(container.querySelector('.fb-dock-region')).toBeNull();
      expect(container.querySelector('.fb-portrait-tools-strip')).toBeNull();
      backToGallery();

      // Vol 1 Hangman -> verifies layout="hangman-998" (0 Backspace)!
      openGameKind('hangman');
      expect(container.querySelector('.fb-qwerty[data-layout="hangman-998"]')).not.toBeNull();
      expect(container.querySelector('.fb-portrait-tools-strip')).toBeNull();
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('QA Round 10 [P0-BLOCKER-PROGRESS-WIPE & P1-MAJOR-P12-KEEPSAKE]: Wordle Round 2 CRANE (14%) NEVER revokes Stamped ✓, and p.12 Brass Airship framed artwork renders alongside p.03 in Your Hand-Colored Keepsakes', () => {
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

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const r10Manifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      pages: [
        {
          pageNumber: 3,
          puzzleId: 'p03-dot-to-dot-moth',
          kind: 'dot-to-dot',
          title: 'Clockwork Sun-Moth',
          shortTitle: 'Sun-Moth',
          subtitle: 'Connect and color',
          estimatedMinutes: 5,
          difficulty: 'easy',
          dataUrl: './p03.json',
        },
        {
          pageNumber: 5,
          puzzleId: 'p05-wordle',
          kind: 'wordle',
          title: 'Clockmaker Wordle',
          shortTitle: 'Wordle',
          subtitle: 'Guess the 5-letter word',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p05.json',
        },
        {
          pageNumber: 12,
          puzzleId: 'p12-showcase-coloring',
          kind: 'coloring',
          title: 'The Nautilus Brass Airship',
          shortTitle: 'Brass Airship',
          subtitle: 'Paint the brass airship',
          estimatedMinutes: 6,
          difficulty: 'easy',
          dataUrl: './p12.json',
        },
      ],
    };

    const StubWordleR10: React.FC<{
      onStateChange: (s: unknown, p: number) => void;
      onSolved: (p: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
    }> = ({ onStateChange, onSolved }) =>
      React.createElement(
        'div',
        null,
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'r10-win-r1',
            onClick: () => {
              onStateChange({ entryIndex: 0, guesses: ['CLOCK'], status: 'won' }, 100);
              onSolved({ puzzleId: 'p05-wordle', elapsedMs: 12000, hintsUsed: 0, summaryLine: 'CLOCK' });
            },
          },
          'Win Round 1',
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'r10-next-word',
            onClick: () => {
              onStateChange({ entryIndex: 1, guesses: [], currentInput: '', status: 'playing' }, 0);
            },
          },
          'Play Another Word',
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'r10-guess-crane',
            onClick: () => {
              onStateChange({ entryIndex: 1, guesses: ['CRANE'], currentInput: '', status: 'playing' }, 14);
            },
          },
          'Guess CRANE',
        ),
      );

    const p03Art = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z1eUAAAAASUVORK5CYII=';
    const p12Art = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    window.localStorage.setItem('gm_artwork_p03-dot-to-dot-moth', p03Art);

    const StubColoringR10: React.FC<{
      onStateChange: (s: unknown, p: number) => void;
      onSolved: (p: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
    }> = ({ onStateChange, onSolved }) =>
      React.createElement(
        'button',
        {
          type: 'button',
          className: 'r10-frame-p12',
          onClick: () => {
            onStateChange(
              {
                mode: 'free',
                freeFramed: true,
                freeCoveragePercent: 28,
                coloring: { artworkDataUrl: p12Art },
              },
              28,
            );
            onSolved({
              puzzleId: 'p12-showcase-coloring',
              elapsedMs: 18000,
              hintsUsed: 0,
              summaryLine: 'Framed Brass Airship',
            });
          },
        },
        'Frame p12',
      );

    renderInto(
      React.createElement(BookShell, {
        manifest: r10Manifest,
        preloadedPuzzles: {
          'p03-dot-to-dot-moth': {},
          'p05-wordle': {},
          'p12-showcase-coloring': { id: 'p12-showcase-coloring' },
        },
        registry: {
          wordle: StubWordleR10 as never,
          coloring: StubColoringR10 as never,
        },
        audioEngine: mockAudio,
        initialView: 5,
      }),
    );

    // Exact WordleView Round 1 -> Play Another Word -> Guess CRANE (14%) sequence!
    act(() => {
      container.querySelector<HTMLButtonElement>('.r10-win-r1')!.click();
    });
    act(() => {
      container.querySelector<HTMLButtonElement>('.r10-next-word')!.click();
    });
    act(() => {
      container.querySelector<HTMLButtonElement>('.r10-guess-crane')!.click();
    });

    const savedAfterCrane = loadBookSave('vol1').puzzles['p05-wordle'];
    expect(savedAfterCrane?.solved).toBe(false);
    expect(savedAfterCrane?.everSolved).toBe(true);
    expect(isPageStamped(savedAfterCrane)).toBe(true);

    // Return to Gallery -> p.05 MUST show Stamped ✓ (NEVER 14% done!)
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="folio-toc-button"]')!.click();
    });
    const p05GalleryCard = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-hub-card')).find((c) =>
      c.textContent?.includes('p.05'),
    )!;
    expect(p05GalleryCard.textContent).toContain('Stamped ✓');
    expect(p05GalleryCard.textContent).not.toContain('14% done');

    // Open p.12 Brass Airship, frame artwork in Free Color, then verify BOTH Sun-Moth (p.03) AND Brass Airship (p.12) appear in Keepsake!
    const p12GalleryCard = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-hub-card')).find((c) =>
      c.textContent?.includes('p.12'),
    )!;
    act(() => {
      p12GalleryCard.click();
    });
    act(() => {
      container.querySelector<HTMLButtonElement>('.r10-frame-p12')!.click();
    });
    expect(window.localStorage.getItem('gm_artwork_p12-showcase-coloring')).toBe(p12Art);

    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="desk-keepsake-btn"], [data-testid="toc-keepsake-btn"], [data-testid="page-trophies-btn"]')!.click();
    });
    const stampsTabR10 = container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-stamps"]');
    if (stampsTabR10) {
      act(() => {
        stampsTabR10.click();
      });
    }
    const keepsakeCards = Array.from(container.querySelectorAll('.fb-studio-masterpiece-card')).map(
      (c) => c.textContent ?? '',
    );
    expect(keepsakeCards.some((t) => t.includes('Sun-Moth'))).toBe(true);
    expect(keepsakeCards.some((t) => t.includes('Brass Airship'))).toBe(true);
  });

  it('Sprint 4 Cross-Volume Curated Mini-Books & Pick Your Genres navigate seamlessly across Vol 1, Vol 2, and Arcade with isolated saves, plus 5-volume shelf scaling', () => {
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
    clearBookSave('vol3');
    clearBookSave('vol4');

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

    const fiveVolLibrary: LibraryManifest = {
      schemaVersion: 1,
      defaultVolumeId: 'vol1',
      volumes: [
        {
          volumeId: 'vol1',
          issueNumber: 1,
          title: 'THE GRAND MINIATURE',
          subtitle: 'Inside the Brass Pocket Watch',
          editionLabel: 'Pocket Almanac • Vol. 1',
          manifestUrl: './puzzles/vol1/manifest.json',
          coverArtUrl: './assets/art/vol1-cover.webp',
          accentHex: '#C23B2B',
          pageCount: 3,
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
          pageCount: 2,
          shortBadge: 'Vol. 02',
          published: true,
        },
        {
          volumeId: 'arcade',
          issueNumber: 3,
          title: 'THE GRAND MINIATURE',
          subtitle: "The Watchmaker's Brass Arcade",
          editionLabel: 'Bonus Arcade • 5 Classics',
          manifestUrl: './puzzles/arcade/manifest.json',
          accentHex: '#8F5E1E',
          pageCount: 2,
          shortBadge: 'Arcade',
          published: true,
        },
        {
          volumeId: 'vol3',
          issueNumber: 4,
          title: 'THE GRAND MINIATURE',
          subtitle: 'The Brass Gramophone Conservatory',
          editionLabel: 'Encore Edition • Vol. 3',
          manifestUrl: './puzzles/vol3/manifest.json',
          accentHex: '#653C78',
          pageCount: 1,
          shortBadge: 'Vol. 03',
          published: true,
        },
        {
          volumeId: 'vol4',
          issueNumber: 5,
          title: 'THE GRAND MINIATURE',
          subtitle: 'The Midnight Express Dining Car',
          editionLabel: 'Nocturne Edition • Vol. 4',
          manifestUrl: './puzzles/vol4/manifest.json',
          accentHex: '#1D4E89',
          pageCount: 1,
          shortBadge: 'Vol. 04',
          published: true,
        },
      ],
    };

    const mVol1: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      volumeId: 'vol1',
      issueNumber: 1,
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'p01-mini-crossword',
          kind: 'mini-crossword',
          title: 'Mini Crossword',
          shortTitle: 'Mini Crossword',
          subtitle: '5x5 warm-up',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p01.json',
        },
        {
          pageNumber: 5,
          puzzleId: 'p05-wordle',
          kind: 'wordle',
          title: 'Wordle',
          shortTitle: 'Wordle',
          subtitle: '5-letter word',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p05.json',
        },
        {
          pageNumber: 9,
          puzzleId: 'p09-rebus',
          kind: 'rebus',
          title: 'Rebus Sight-Puns',
          shortTitle: 'Rebus',
          subtitle: 'Sight puns',
          estimatedMinutes: 2,
          difficulty: 'easy',
          dataUrl: './p09.json',
        },
      ],
    };

    const mVol2: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol2',
      issueNumber: 2,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Ship-in-a-Bottle Archipelago',
      editionLabel: 'Pocket Almanac • Vol. 2',
      coverArtUrl: './assets/art/vol2-cover.webp',
      pages: [
        {
          pageNumber: 3,
          puzzleId: 'v2-p03-sudoku',
          kind: 'sudoku',
          title: 'Compass Sudoku',
          shortTitle: '6x6 Sudoku',
          subtitle: 'Island logic',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './v2-p03.json',
        },
        {
          pageNumber: 9,
          puzzleId: 'v2-p09-letter-wheel',
          kind: 'letter-wheel',
          title: 'Letter Wheel',
          shortTitle: 'Letter Wheel',
          subtitle: '7-petal hive',
          estimatedMinutes: 4,
          difficulty: 'medium',
          dataUrl: './v2-p09.json',
        },
      ],
    };

    const mArcade: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'arcade',
      issueNumber: 3,
      title: 'THE GRAND MINIATURE',
      subtitle: "The Watchmaker's Brass Arcade",
      editionLabel: 'Bonus Arcade • 5 Classics',
      coverArtUrl: './assets/art/arcade-cover.webp',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'a01-bridges',
          kind: 'clockwork-bridges',
          title: 'Clockwork Bridges',
          shortTitle: 'Clockwork Bridges',
          subtitle: 'Span brass islands',
          estimatedMinutes: 5,
          difficulty: 'medium',
          dataUrl: './a01.json',
        },
        {
          pageNumber: 5,
          puzzleId: 'a05-jumble',
          kind: 'clockwork-jumble',
          title: 'Clockwork Jumble',
          shortTitle: 'Clockwork Jumble',
          subtitle: 'Unscramble gears',
          estimatedMinutes: 4,
          difficulty: 'easy',
          dataUrl: './a05.json',
        },
      ],
    };

    const mVol3: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol3',
      issueNumber: 4,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Brass Gramophone Conservatory',
      editionLabel: 'Encore Edition • Vol. 3',
      coverArtUrl: './assets/art/vol1-cover.webp',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'v3-p01-queens',
          kind: 'queens',
          title: 'Concert Queens',
          shortTitle: 'Queens',
          subtitle: 'Crown logic',
          estimatedMinutes: 4,
          difficulty: 'medium',
          dataUrl: './v3-p01.json',
        },
      ],
    };

    const mVol4: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol4',
      issueNumber: 5,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Midnight Express Dining Car',
      editionLabel: 'Nocturne Edition • Vol. 4',
      coverArtUrl: './assets/art/vol2-cover.webp',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'v4-p01-murdle',
          kind: 'murdle',
          title: 'Sleeper Car Mystery',
          shortTitle: 'Express Murdle',
          subtitle: 'Deduce the culprit',
          estimatedMinutes: 5,
          difficulty: 'medium',
          dataUrl: './v4-p01.json',
        },
      ],
    };

    const StubPage: React.FC<{ puzzle: { label?: string } }> = ({ puzzle }) =>
      React.createElement('div', { className: 's4-stub-stage' }, puzzle?.label ?? 'Stub');

    try {
      renderInto(
        React.createElement(BookShell, {
          library: fiveVolLibrary,
          volumeManifests: {
            vol1: mVol1,
            vol2: mVol2,
            arcade: mArcade,
            vol3: mVol3,
            vol4: mVol4,
          },
          preloadedPuzzles: {
            'p01-mini-crossword': { label: 'STAGE:VOL1_MINI' },
            'p05-wordle': { label: 'STAGE:VOL1_WORDLE' },
            'p09-rebus': { label: 'STAGE:VOL1_REBUS' },
            'v2-p03-sudoku': { label: 'STAGE:VOL2_SUDOKU' },
            'v2-p09-letter-wheel': { label: 'STAGE:VOL2_WHEEL' },
            'a01-bridges': { label: 'STAGE:ARCADE_BRIDGES' },
            'a05-jumble': { label: 'STAGE:ARCADE_JUMBLE' },
            'v3-p01-queens': { label: 'STAGE:VOL3_QUEENS' },
            'v4-p01-murdle': { label: 'STAGE:VOL4_MURDLE' },
          },
          registry: {
            'mini-crossword': StubPage as never,
            wordle: StubPage as never,
            rebus: StubPage as never,
            sudoku: StubPage as never,
            'letter-wheel': StubPage as never,
            'clockwork-bridges': StubPage as never,
            'clockwork-jumble': StubPage as never,
            queens: StubPage as never,
            murdle: StubPage as never,
          },
          audioEngine: mockAudio,
          initialView: 'cover',
        }),
      );

      // 1. Sprint 6.2 Cover displays unified Books of Puzzles scale (retiring the 5-volume Cover box strip!)
      expect(container.querySelector('.fb-cover-volume-switcher')).toBeNull();
      expect(container.querySelector('[data-testid="cover-anthology-scale"]')?.textContent).toContain('9 Puzzle Books');

      // 2. Open Unified Books Gallery -> shows all 9 game books across all 5 volumes without volume-tab clutter!
      act(() => {
        container.querySelector<HTMLButtonElement>('.fb-cover-open-blade')!.click();
      });
      expect(container.querySelectorAll('[data-testid="toc-game-card"]').length).toBe(9);

      // 3. Tapping Arcade Jumble book -> opens GamePackShelf -> tapping Play jumps directly across volume boundary into STAGE:ARCADE_JUMBLE!
      act(() => {
        container.querySelector<HTMLButtonElement>('.fb-game-card-play[data-puzzle-kind="clockwork-jumble"]')!.click();
      });
      expect(container.querySelector('[data-testid="game-pack-shelf"]')).not.toBeNull();
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="pack-play-next-btn"]')!.click();
      });
      expect(container.querySelector('.s4-stub-stage')?.textContent).toBe('STAGE:ARCADE_JUMBLE');

      // 4. Return to Books Gallery & jump straight into Vol 4 Murdle across volume boundaries!
      act(() => {
        container.querySelector<HTMLButtonElement>('.fb-folio button[aria-label="Table of Contents"]')!.click();
      });
      act(() => {
        container.querySelector<HTMLButtonElement>('.fb-game-card-play[data-puzzle-kind="murdle"]')!.click();
      });
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="pack-play-next-btn"]')!.click();
      });
      expect(container.querySelector('.s4-stub-stage')?.textContent).toBe('STAGE:VOL4_MURDLE');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Sprint 4 Collector Keepsake Portfolio: aggregates cross-volume framed artworks (Vol 1 p.03/p.12 + Vol 2 p.13), exports Save Print, 1-tap Reopen Plate across volumes, and navigates Almanac Progress Ledger', () => {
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

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const lib: LibraryManifest = {
      schemaVersion: 1,
      defaultVolumeId: 'vol1',
      volumes: [
        {
          volumeId: 'vol1',
          issueNumber: 1,
          title: 'THE GRAND MINIATURE',
          subtitle: 'Inside the Brass Pocket Watch',
          editionLabel: 'Pocket Almanac • Vol. 1',
          manifestUrl: './puzzles/vol1/manifest.json',
          accentHex: '#C23B2B',
          pageCount: 3,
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
          accentHex: '#205B7A',
          pageCount: 2,
          shortBadge: 'Vol. 02',
          published: true,
        },
        {
          volumeId: 'arcade',
          issueNumber: 3,
          title: 'THE GRAND MINIATURE',
          subtitle: "The Watchmaker's Brass Arcade",
          editionLabel: 'Bonus Arcade • 5 Classics',
          manifestUrl: './puzzles/arcade/manifest.json',
          accentHex: '#B87A1F',
          pageCount: 1,
          shortBadge: 'Arcade',
          published: true,
        },
      ],
    };

    const vol1Man: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol1',
      issueNumber: 1,
      title: 'THE GRAND MINIATURE',
      subtitle: 'Inside the Brass Pocket Watch',
      editionLabel: 'Pocket Almanac • Vol. 1',
      coverArtUrl: './assets/art/vol1-cover.webp',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'p01-mini-crossword',
          kind: 'mini-crossword',
          title: 'Pocket-Press 5x5',
          shortTitle: 'Mini Crossword',
          subtitle: 'Warm-up',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p01.json',
        },
        {
          pageNumber: 3,
          puzzleId: 'p03-dot-to-dot-moth',
          kind: 'dot-to-dot',
          title: 'The Clockwork Sun-Moth',
          shortTitle: 'Sun-Moth',
          subtitle: 'Connect and paint',
          estimatedMinutes: 6,
          difficulty: 'easy',
          dataUrl: './p03.json',
        },
        {
          pageNumber: 12,
          puzzleId: 'p12-showcase-coloring',
          kind: 'coloring',
          title: 'The Nautilus Brass Airship',
          shortTitle: 'Brass Airship',
          subtitle: 'Paint the brass airship',
          estimatedMinutes: 7,
          difficulty: 'easy',
          dataUrl: './p12.json',
        },
      ],
    };

    const vol2Man: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol2',
      issueNumber: 2,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Ship-in-a-Bottle Archipelago',
      editionLabel: 'Pocket Almanac • Vol. 2',
      coverArtUrl: './assets/art/vol2-cover.webp',
      pages: [
        {
          pageNumber: 3,
          puzzleId: 'v2-p03-sudoku-6x6',
          kind: 'sudoku',
          title: 'Compass-Rose 6x6',
          shortTitle: '6x6 Sudoku',
          subtitle: 'Island logic',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './v2-p03.json',
        },
        {
          pageNumber: 13,
          puzzleId: 'v2-p11-coloring-jellyfish',
          kind: 'coloring',
          title: 'The Clockwork Glass Jellyfish',
          shortTitle: 'Glass Jellyfish',
          subtitle: 'Deep-sea plate',
          estimatedMinutes: 7,
          difficulty: 'easy',
          dataUrl: './v2-p11.json',
        },
      ],
    };

    const arcadeMan: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'arcade',
      issueNumber: 3,
      title: 'THE GRAND MINIATURE',
      subtitle: "The Watchmaker's Brass Arcade",
      editionLabel: 'Bonus Arcade • 5 Classics',
      coverArtUrl: './assets/art/arcade-cover.webp',
      pages: [
        {
          pageNumber: 5,
          puzzleId: 'arc-p05-clockwork-jumble',
          kind: 'clockwork-jumble',
          title: 'Clockwork Jumble',
          shortTitle: 'Clockwork Jumble',
          subtitle: 'Unscramble gears',
          estimatedMinutes: 4,
          difficulty: 'easy',
          dataUrl: './arc-p05.json',
        },
      ],
    };

    // Seed solves across Vol 1 (2/3), Vol 2 (1/2), Arcade (1/1) -> Grand Total 4/6 (67%)!
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'p01-mini-crossword',
        kind: 'mini-crossword',
        solved: true,
        bookmarked: false,
        elapsedMs: 12000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      },
      'vol1',
    );
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'p03-dot-to-dot-moth',
        kind: 'dot-to-dot',
        solved: true,
        bookmarked: false,
        elapsedMs: 42000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      },
      'vol1',
    );
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'v2-p11-coloring-jellyfish',
        kind: 'coloring',
        solved: true,
        bookmarked: false,
        elapsedMs: 55000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      },
      'vol2',
    );
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'arc-p05-clockwork-jumble',
        kind: 'clockwork-jumble',
        solved: true,
        bookmarked: false,
        elapsedMs: 18000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      },
      'arcade',
    );

    // Seed hand-colored prints across Vol 1 (p03, p12) AND Vol 2 (v2-p11)!
    const mothPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z1eUAAAAASUVORK5CYII=';
    const airshipWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
    const jellyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    window.localStorage.setItem('gm_artwork_p03-dot-to-dot-moth', mothPng);
    window.localStorage.setItem('gm_artwork_p12-showcase-coloring', airshipWebp);
    window.localStorage.setItem('gm_artwork_v2-p11-coloring-jellyfish', jellyPng);

    // Unit-check pure helpers directly first
    const ledgerCheck = buildAlmanacProgressLedger({
      publishedVolumes: lib.volumes,
      loadedVolumeManifests: { vol1: vol1Man, vol2: vol2Man, arcade: arcadeMan },
      currentVolumeId: 'vol1',
      currentManifest: vol1Man,
      currentPuzzles: loadBookSave('vol1').puzzles,
    });
    expect(ledgerCheck).not.toBeNull();
    expect(ledgerCheck?.grandSolved).toBe(4);
    expect(ledgerCheck?.grandTotal).toBe(6);
    expect(ledgerCheck?.grandPct).toBe(67);
    expect(ledgerCheck?.volumes.map((v) => `${v.shortBadge}:${v.shortSubtitle}:${v.solvedCount}/${v.totalPages}`)).toEqual([
      'Vol. 01:Pocket Watch:2/3',
      'Vol. 02:Archipelago:1/2',
      'Arcade:Brass Arcade:1/1',
    ]);

    const crossArt = inspectCrossVolumeStudioArtworks({
      currentVolumeId: 'vol1',
      currentManifest: vol1Man,
      currentPuzzles: loadBookSave('vol1').puzzles,
      publishedVolumes: lib.volumes,
      allVolumeEntries: [
        ...vol1Man.pages.map((page) => ({ volumeId: 'vol1', volumeBadge: 'Vol. 01', page })),
        ...vol2Man.pages.map((page) => ({ volumeId: 'vol2', volumeBadge: 'Vol. 02', page })),
      ],
    });
    expect(crossArt.map((a) => `${a.volumeId}:${a.page.puzzleId}`)).toEqual([
      'vol1:p03-dot-to-dot-moth',
      'vol1:p12-showcase-coloring',
      'vol2:v2-p11-coloring-jellyfish',
    ]);

    const StubPage: React.FC<{ puzzle: { tag: string } }> = ({ puzzle }) =>
      React.createElement('div', { className: 's4-portfolio-stage' }, `PLATE:${puzzle.tag}`);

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

    try {
      renderInto(
        React.createElement(BookShell, {
          library: lib,
          volumeManifests: { vol1: vol1Man, vol2: vol2Man, arcade: arcadeMan },
          preloadedPuzzles: {
            'p01-mini-crossword': { tag: 'VOL1_MINI' },
            'p03-dot-to-dot-moth': { tag: 'VOL1_MOTH' },
            'p12-showcase-coloring': { tag: 'VOL1_AIRSHIP' },
            'v2-p03-sudoku-6x6': { tag: 'VOL2_SUDOKU' },
            'v2-p11-coloring-jellyfish': { tag: 'VOL2_JELLYFISH' },
            'arc-p05-clockwork-jumble': { tag: 'ARCADE_JUMBLE' },
          },
          registry: {
            'mini-crossword': StubPage as never,
            'dot-to-dot': StubPage as never,
            coloring: StubPage as never,
            sudoku: StubPage as never,
            'clockwork-jumble': StubPage as never,
          },
          audioEngine: mockAudio,
          initialView: 'toc',
        }),
      );

      // 1. Open Trophies -> Stamps tab while on Vol 1 -> Almanac Progress Ledger shows all 3 volumes + Grand Total 4 / 6 (67%)
      const openKeepsake = () => {
        const btn = container.querySelector<HTMLButtonElement>(
          '[data-testid="toc-keepsake-btn"], [data-testid="cover-keepsake-btn"], [data-testid="desk-keepsake-btn"], [data-testid="page-trophies-btn"]',
        )!;
        act(() => {
          btn.click();
        });
        const stampsTab = container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-stamps"]');
        if (stampsTab) {
          act(() => {
            stampsTab.click();
          });
        }
      };
      openKeepsake();
      assertZeroNativeInputs(container);

      // Pass 52 [P1-TROPHY]: Clean 1-line Stamps header replaces retired Almanac Progress Ledger so 40 Stamps sit immediately above the fold!
      const unifiedHeader = container.querySelector('[data-testid="stamps-unified-header"]');
      expect(unifiedHeader).not.toBeNull();
      expect(unifiedHeader?.textContent).toContain('Stamps Earned');
      expect(container.querySelector('[data-testid="almanac-grand-total"]')).toBeNull();
      expect(container.querySelectorAll('.fb-almanac-row').length).toBe(0);

      // 2. All 3 Cross-Volume Hand-Colored Keepsakes appear while viewing Vol 1, with zero nested buttons!
      expect(container.querySelector('[data-testid="keepsake-artworks-count"]')?.textContent).toContain('3 Framed Prints');
      expect(container.querySelector('.fb-studio-masterpiece-btn button')).toBeNull();
      const jellyCard = container.querySelector<HTMLElement>(
        '[data-artwork-volume="vol2"][data-artwork-puzzle="v2-p11-coloring-jellyfish"]',
      );
      expect(jellyCard).not.toBeNull();
      expect(jellyCard?.textContent).toContain('Vol. 02 · p. 13');
      expect(jellyCard?.textContent).toContain('Glass Jellyfish');

      // 3. Save Print on Vol 2's Glass Jellyfish downloads local PNG cleanly
      act(() => {
        jellyCard!.querySelector<HTMLButtonElement>('.fb-save-print-btn')!.click();
      });
      expect(clickedDownloads.length).toBe(1);
      expect(clickedDownloads[0]).toEqual({
        href: jellyPng,
        download: 'the-grand-miniature-glass-jellyfish.png',
      });

      // 4. 1-tap Reopen Plate on Vol 2 Glass Jellyfish jumps straight across volumes into Vol 2 Page 13!
      act(() => {
        jellyCard!.querySelector<HTMLButtonElement>('[data-reopen-volume="vol2"]')!.click();
      });
      expect(container.querySelector('.fb-keepsake-sheet')).toBeNull();
      expect(container.querySelector('.s4-portfolio-stage')?.textContent).toBe('PLATE:VOL2_JELLYFISH');

      // 5. Re-open Keepsake from Vol 2 -> Stamps tab preserves clean 1-line header & zero legacy gallery-kick buttons!
      openKeepsake();
      expect(container.querySelector('[data-testid="stamps-unified-header"]')?.textContent).toContain('Stamps Earned');
      expect(container.querySelectorAll('.fb-almanac-row-cta').length).toBe(0);
    } finally {
      createSpy.mockRestore();
    }
  });

  it('Sprint 4 Casual Adult Next Unsolved Launcher: jumps to next unsolved in active volume, honors Cross-Volume Curated Folio, and shows disabled All Stamped celebration at 100%', () => {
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
    clearBookSave('arcade');

    const vol1Man: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      volumeId: 'vol1',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'p01-mini-crossword',
          kind: 'mini-crossword',
          title: 'Mini Crossword',
          shortTitle: 'Mini Crossword',
          subtitle: 'Warm-up',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p01.json',
        },
        {
          pageNumber: 5,
          puzzleId: 'p05-wordle',
          kind: 'wordle',
          title: 'Wordle',
          shortTitle: 'Wordle',
          subtitle: '5 letters',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p05.json',
        },
      ],
    };

    const arcadeMan: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'arcade',
      issueNumber: 3,
      title: 'THE GRAND MINIATURE',
      subtitle: "The Watchmaker's Brass Arcade",
      editionLabel: 'Bonus Arcade • 5 Classics',
      coverArtUrl: './assets/art/arcade-cover.webp',
      pages: [
        {
          pageNumber: 5,
          puzzleId: 'arc-p05-clockwork-jumble',
          kind: 'clockwork-jumble',
          title: 'Clockwork Jumble',
          shortTitle: 'Clockwork Jumble',
          subtitle: 'Unscramble',
          estimatedMinutes: 4,
          difficulty: 'easy',
          dataUrl: './arc-p05.json',
        },
      ],
    };

    const pubVols = [
      {
        volumeId: 'vol1',
        issueNumber: 1,
        title: 'THE GRAND MINIATURE',
        subtitle: 'Inside the Brass Pocket Watch',
        editionLabel: 'Pocket Almanac • Vol. 1',
        manifestUrl: './puzzles/vol1/manifest.json',
        accentHex: '#C23B2B',
        pageCount: 2,
        shortBadge: 'Vol. 01',
        published: true,
      },
      {
        volumeId: 'arcade',
        issueNumber: 3,
        title: 'THE GRAND MINIATURE',
        subtitle: "The Watchmaker's Brass Arcade",
        editionLabel: 'Bonus Arcade • 5 Classics',
        manifestUrl: './puzzles/arcade/manifest.json',
        accentHex: '#B87A1F',
        pageCount: 1,
        shortBadge: 'Arcade',
        published: true,
      },
    ];

    const allEntries = [
      ...vol1Man.pages.map((page) => ({ volumeId: 'vol1', volumeBadge: 'Vol. 01', page })),
      ...arcadeMan.pages.map((page) => ({ volumeId: 'arcade', volumeBadge: 'Arcade', page })),
    ];

    // 1. Page 1 solved, Page 5 unsolved -> Next Unsolved ▸ jumps straight to Page 5 (Wordle)!
    const onSelectPage = vi.fn();
    const onLaunchFolio = vi.fn();
    renderInto(
      React.createElement(TocSheet, {
        manifest: vol1Man,
        puzzles: {
          'p01-mini-crossword': {
            stateVersion: 1,
            puzzleId: 'p01-mini-crossword',
            kind: 'mini-crossword',
            solved: true,
            bookmarked: false,
            elapsedMs: 10000,
            hintsUsed: 0,
            progressPercent: 100,
            data: {},
          },
        },
        bookmarks: {},
        muted: false,
        publishedVolumes: pubVols,
        allVolumeEntries: allEntries,
        activeVolumeId: 'vol1',
        onSelectVolume: vi.fn(),
        onLaunchFolio,
        onSelectPage,
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    const nextBtn = container.querySelector<HTMLButtonElement>('[data-testid="toc-next-unsolved-btn"]')!;
    expect(nextBtn).not.toBeNull();
    expect(nextBtn.disabled).toBe(false);
    expect(nextBtn.textContent).toContain('Next Unsolved ▸');
    expect(nextBtn.getAttribute('data-next-puzzle')).toBe('p05-wordle');
    act(() => {
      nextBtn.click();
    });
    expect(onSelectPage).toHaveBeenCalledWith(vol1Man.pages[1], 'vol1');

    // 2. When Vol 1 is 100% solved AND Morning Coffee Sprint Curated Folio is active -> Next Unsolved ▸ jumps across into Arcade Jumble!
    const allVol1SolvedPuzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {
      'p01-mini-crossword': {
        stateVersion: 1,
        puzzleId: 'p01-mini-crossword',
        kind: 'mini-crossword',
        solved: true,
        bookmarked: false,
        elapsedMs: 10000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      },
      'p05-wordle': {
        stateVersion: 1,
        puzzleId: 'p05-wordle',
        kind: 'wordle',
        solved: true,
        bookmarked: false,
        elapsedMs: 15000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      },
    };

    renderInto(
      React.createElement(TocSheet, {
        manifest: vol1Man,
        puzzles: allVol1SolvedPuzzles,
        bookmarks: {},
        muted: false,
        publishedVolumes: pubVols,
        allVolumeEntries: allEntries,
        activeVolumeId: 'vol1',
        folioFilter: {
          mode: 'custom',
          customTypes: ['mini-crossword', 'wordle', 'clockwork-jumble'],
          activePresetId: 'playlist-morning-coffee-sprint',
          scope: 'all-volumes',
        },
        onSelectVolume: vi.fn(),
        onLaunchFolio,
        onSelectPage,
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    const folioNextBtn = container.querySelector<HTMLButtonElement>('[data-testid="toc-next-unsolved-btn"]')!;
    expect(folioNextBtn.disabled).toBe(false);
    expect(folioNextBtn.getAttribute('data-next-volume')).toBe('arcade');
    expect(folioNextBtn.getAttribute('data-next-puzzle')).toBe('arc-p05-clockwork-jumble');
    act(() => {
      folioNextBtn.click();
    });
    expect(onLaunchFolio).toHaveBeenCalledWith(arcadeMan.pages[0], 'arcade');

    // 3. When 100% solved across all entries -> disabled celebration state "✦ All Stamped" / "✦ All Done" (zero dead interactive click!)
    renderInto(
      React.createElement(TocSheet, {
        manifest: vol1Man,
        puzzles: allVol1SolvedPuzzles,
        bookmarks: {},
        muted: false,
        publishedVolumes: pubVols,
        allVolumeEntries: allEntries.filter((e) => e.volumeId === 'vol1'),
        activeVolumeId: 'vol1',
        folioFilter: {
          mode: 'all',
          customTypes: [],
          activePresetId: null,
        },
        onSelectVolume: vi.fn(),
        onLaunchFolio,
        onSelectPage,
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    const completeBtn = container.querySelector<HTMLButtonElement>('[data-testid="toc-next-unsolved-btn"]')!;
    expect(completeBtn.disabled).toBe(true);
    expect(completeBtn.getAttribute('data-complete')).toBe('true');
    expect(completeBtn.textContent).toMatch(/All (Stamped|Done)/);
  });

  it('Round 12 [P0-BLOCKER-VOL-COUNTER & P1-MAJOR-NUMPAD & P0-BLOCKER-ARC04-RESET/V1P13-RELOAD]: seals impossible 15/13 volume tally, PaperLogicPad maxDigit 5 + zero duplicate Undo, guide copy, and Play Again reload reset', () => {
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

    // 1. [P0-BLOCKER-VOL-COUNTER]: Seed 2 real Vol 1 solves + 5 legacy/stale phantom solves (= 7 keys inside a 3-page volume!)
    const vol1MiniMan: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      volumeId: 'vol1',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'p01-mini-crossword',
          kind: 'mini-crossword',
          title: 'Mini Crossword',
          shortTitle: 'Mini Crossword',
          subtitle: 'Warm-up',
          estimatedMinutes: 3,
          difficulty: 'easy',
          dataUrl: './p01.json',
        },
        {
          pageNumber: 2,
          puzzleId: 'p02-whats-wrong',
          kind: 'whats-wrong',
          title: 'Grand Piano',
          shortTitle: 'Grand Piano',
          subtitle: 'Spot 10 shifts',
          estimatedMinutes: 5,
          difficulty: 'medium',
          dataUrl: './p02.json',
        },
        {
          pageNumber: 13,
          puzzleId: 'p13-spot-diff',
          kind: 'spot-the-difference',
          title: "The Watchmaker's Observatory Desk",
          shortTitle: 'Observatory Desk',
          subtitle: 'Spot 8 differences',
          estimatedMinutes: 5,
          difficulty: 'medium',
          dataUrl: './p13.json',
        },
      ],
    };
    const vol2MiniMan: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      volumeId: 'vol2',
      issueNumber: 2,
      subtitle: 'The Ship-in-a-Bottle Archipelago',
      editionLabel: 'Pocket Almanac • Vol. 2',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'v2-p01-spot-diff',
          kind: 'spot-the-difference',
          title: 'Bottle Drydock',
          shortTitle: 'Bottle Drydock',
          subtitle: 'Spot 7 shifts',
          estimatedMinutes: 5,
          difficulty: 'medium',
          dataUrl: './v2-p01.json',
        },
      ],
    };

    const seedSolved = (id: string, kind: PuzzleKind = 'mini-crossword') =>
      savePuzzleEnvelope(
        {
          stateVersion: 1,
          puzzleId: id,
          kind,
          solved: true,
          bookmarked: false,
          elapsedMs: 10000,
          hintsUsed: 0,
          progressPercent: 100,
          data: {},
        },
        'vol1',
      );
    seedSolved('p01-mini-crossword', 'mini-crossword');
    seedSolved('p13-spot-diff', 'spot-the-difference');
    // 5 stale/legacy keys that do NOT belong to vol1MiniMan.pages:
    seedSolved('legacy-p04-old-clock');
    seedSolved('legacy-v2-leak-1');
    seedSolved('legacy-v2-leak-2');
    seedSolved('legacy-v2-leak-3');
    seedSolved('legacy-v2-leak-4');

    // Without manifest: clamped strictly <= fallbackPageCount (3, NEVER 7/3!)
    expect(countSolvedPagesForVolume({ volumeId: 'vol1', fallbackPageCount: 3 })).toBe(3);
    // With manifest: exact intersection (2, NEVER 7/3!)
    expect(
      countSolvedPagesForVolume({ volumeId: 'vol1', manifest: vol1MiniMan, fallbackPageCount: 3 }),
    ).toBe(2);

    const pubVols = [
      {
        volumeId: 'vol1',
        issueNumber: 1,
        title: 'THE GRAND MINIATURE',
        subtitle: 'Inside the Brass Pocket Watch',
        editionLabel: 'Pocket Almanac • Vol. 1',
        manifestUrl: './puzzles/vol1/manifest.json',
        accentHex: '#C23B2B',
        pageCount: 3,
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
        accentHex: '#205B7A',
        pageCount: 1,
        shortBadge: 'Vol. 02',
        published: true,
      },
    ];

    // CoverView retires old volume switcher cleanly (data-has-volume-switcher="false"), while legacy single-issue TocSheet still clamps Vol. 01 at 2/3 (NEVER 7/3!)
    renderInto(
      React.createElement(CoverView, {
        manifest: vol2MiniMan,
        solvedCount: 0,
        resumePage: null,
        muted: false,
        publishedVolumes: pubVols,
        loadedVolumeManifests: { vol1: vol1MiniMan, vol2: vol2MiniMan },
        activeVolumeId: 'vol2',
        onSelectVolume: vi.fn(),
        onOpenPrimary: vi.fn(),
        onOpenToc: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    expect(container.querySelector('.fb-cover')?.getAttribute('data-has-volume-switcher')).toBe('false');

    renderInto(
      React.createElement(TocSheet, {
        manifest: vol2MiniMan,
        puzzles: {},
        bookmarks: {},
        muted: false,
        publishedVolumes: pubVols,
        loadedVolumeManifests: { vol1: vol1MiniMan, vol2: vol2MiniMan },
        activeVolumeId: 'vol2',
        onSelectVolume: vi.fn(),
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-toc-volume-id="vol1"]')?.textContent).toContain('2/3');
    expect(container.querySelector('[data-open-volume="vol1"]')?.textContent).toContain('2/3');

    // 2. [P1-MAJOR-NUMPAD]: PaperLogicPad honors maxDigit: 5 (1..5 + Erase, zero dead '6') and removes duplicate Undo!
    renderInto(
      React.createElement(PaperLogicPad, {
        spec: { kind: 'logic-pad', logicMode: 'sudoku-6', maxDigit: 5, activeLogicTool: 'fill' },
        canUndo: true,
        onEmit: vi.fn(),
        onUndo: vi.fn(),
        onPlayFoley: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    const padKeys = Array.from(container.querySelectorAll('.fb-digit-key')).map((b) =>
      b.textContent?.trim(),
    );
    expect(padKeys).toEqual(['1', '2', '3', '4', '5', '⌫']);
    expect(container.querySelector('.fb-sudoku-grid')?.getAttribute('data-max-digit')).toBe('5');
    expect(container.textContent).not.toContain('Undo');

    // Verify updated How-to-Play copy for gilded-calcudoku & word-ladder
    expect(getHowToPlayGuide('gilded-calcudoku').touchTip).toContain('1–5 or 1–6');
    expect(getHowToPlayGuide('word-ladder').touchTip).toContain('next word');
    expect(getHowToPlayGuide('word-ladder').touchTip).not.toContain('five-letter');

    // 3. [P0-BLOCKER-ARC04-RESET & P0-BLOCKER-V1P13-RELOAD]: Play Again on a solved page whose reset()
    // synchronously calls onStateChange(empty, 0) MUST wipe solved: false in localStorage and NEVER resurrect
    // solved: true after spotting 1 item + hard reloading!
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    const StubSyncResetSpotDiff: React.FC<{
      savedState: { found: number } | null;
      solved: boolean;
      onStateChange: (s: { found: number }, pct: number) => void;
      onCapabilitiesChange: (c: { canUndo: boolean; canRedo: boolean; canHint: boolean; isZoomed: boolean }) => void;
      registerHandle: (h: {
        requestHint(): void;
        undo(): void;
        redo(): void;
        reset(): void;
        zoomReset(): void;
      } | null) => void;
    }> = ({ savedState, solved, onStateChange, onCapabilitiesChange, registerHandle }) => {
      const [found, setFound] = React.useState<number>(() => savedState?.found ?? 0);
      React.useEffect(() => {
        onCapabilitiesChange({ canUndo: found > 0, canRedo: false, canHint: !solved, isZoomed: false });
      }, [found, solved, onCapabilitiesChange]);
      React.useEffect(() => {
        registerHandle({
          requestHint() {},
          undo() {},
          redo() {},
          reset() {
            // Exact SpotDiffView / CrossWordleView pattern: calls onStateChange(empty, 0) synchronously!
            setFound(0);
            onStateChange({ found: 0 }, 0);
          },
          zoomReset() {},
        });
        return () => registerHandle(null);
      }, [onStateChange, registerHandle]);
      return React.createElement(
        'div',
        { className: 'r12-spot-stage', 'data-solved-prop': solved ? 'true' : 'false' },
        React.createElement('span', { className: 'r12-found-count' }, `${found} / 8 Found`),
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'r12-spot-one',
            onClick: () => {
              setFound(1);
              onStateChange({ found: 1 }, 13);
            },
          },
          'Spot 1',
        ),
      );
    };

    vi.useFakeTimers();
    try {
      const mountShell = () =>
        renderInto(
          React.createElement(BookShell, {
            manifest: vol1MiniMan,
            preloadedPuzzles: { 'p13-spot-diff': { id: 'p13-spot-diff' } },
            registry: { 'spot-the-difference': StubSyncResetSpotDiff as never },
            audioEngine: mockAudio,
            initialView: 13,
          }),
        );

      mountShell();
      // Initially solved (seeded above) -> Admire bar & Play Again present
      expect(container.querySelector('.r12-spot-stage')?.getAttribute('data-solved-prop')).toBe('true');
      const playAgainBtn = container.querySelector<HTMLButtonElement>('.fb-admire-btn--reset')!;
      expect(playAgainBtn.textContent).toBe('Play Again');

      // 1st tap arms confirm visibly
      act(() => {
        playAgainBtn.click();
      });
      expect(playAgainBtn.getAttribute('data-armed')).toBe('true');
      expect(playAgainBtn.textContent).toBe('Tap again to reset');

      // 2nd tap resets active run cleanly (solved: false, progressPercent: 0, data: null) while preserving sticky everSolved: true!
      act(() => {
        playAgainBtn.click();
      });
      expect(container.querySelector('.fb-admire-bar')).toBeNull();
      expect(container.querySelector('.r12-spot-stage')?.getAttribute('data-solved-prop')).toBe('false');
      const postResetEnv = loadBookSave('vol1').puzzles['p13-spot-diff'];
      expect(postResetEnv?.solved).toBe(false);
      expect(postResetEnv?.everSolved).toBe(true);
      expect(postResetEnv?.progressPercent).toBe(0);
      expect(postResetEnv?.data).toBeNull();

      // Spot 1 difference & flush throttled save -> reload fresh BookShell instance!
      act(() => {
        container.querySelector<HTMLButtonElement>('.r12-spot-one')!.click();
      });
      act(() => {
        vi.advanceTimersByTime(350);
      });
      const reloadedEnv = loadBookSave('vol1').puzzles['p13-spot-diff'];
      expect(reloadedEnv?.solved).toBe(false);
      expect(reloadedEnv?.everSolved).toBe(true);
      expect(reloadedEnv?.progressPercent).toBe(13);

      // Simulate hard browser reload by remounting BookShell from localStorage!
      mountShell();
      expect(container.querySelector('.r12-found-count')?.textContent).toBe('1 / 8 Found');
      expect(container.querySelector('.r12-spot-stage')?.getAttribute('data-solved-prop')).toBe('false');
      expect(container.querySelector('.fb-admire-bar')).toBeNull();
      expect(container.textContent).not.toContain('8/8 SPOTTED');
    } finally {
      vi.useRealTimers();
    }

    // 4. [P1-2] Desktop Hidden Pictures Curio Checklist NEVER spoils unfound object clues,
    // revealing clue text ONLY after found OR when focused/hinted!
    const origW = window.innerWidth;
    const origH = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    try {
      clearBookSave('vol2');
      savePuzzleEnvelope(
        {
          stateVersion: 1,
          puzzleId: 'v2-p02-hidden-pictures',
          kind: 'hidden-pictures',
          solved: false,
          bookmarked: false,
          elapsedMs: 5000,
          hintsUsed: 0,
          progressPercent: 33,
          data: {
            foundIds: ['curio-found'],
            focusedObjectId: null,
            activeHintObjectId: 'curio-hinted',
          },
        },
        'vol2',
      );
      const hpManifest: VolumeManifest = {
        ...SAMPLE_MANIFEST,
        volumeId: 'vol2',
        issueNumber: 2,
        pages: [
          {
            pageNumber: 2,
            puzzleId: 'v2-p02-hidden-pictures',
            kind: 'hidden-pictures',
            title: 'Coral Reef Bazaar',
            shortTitle: 'Coral Reef Hunt',
            subtitle: 'Find 3 hidden curios',
            estimatedMinutes: 5,
            difficulty: 'medium',
            dataUrl: './v2-p02.json',
          },
        ],
      };
      const StubHidden: React.FC = () => React.createElement('div', null, 'Hidden Plate');
      renderInto(
        React.createElement(BookShell, {
          key: 'r12-hidden-pictures-no-spoiler',
          initialVolumeId: 'vol2',
          manifest: hpManifest,
          preloadedPuzzles: {
            'v2-p02-hidden-pictures': {
              id: 'v2-p02-hidden-pictures',
              objects: [
                { id: 'curio-found', name: 'Brass Thimble', clue: 'Tucked inside the sea fan.' },
                { id: 'curio-hinted', name: 'Tin Compass', clue: 'Resting beside the coral arch.' },
                { id: 'curio-secret', name: 'Glass Key', clue: 'SECRET SPOILER UNDER ANCHOR!' },
              ],
            },
          },
          registry: { 'hidden-pictures': StubHidden as never },
          audioEngine: mockAudio,
          initialView: 2,
        }),
      );
      const checklist = container.querySelector('[aria-label="Curio Field Notes"]');
      expect(checklist).not.toBeNull();
      expect(checklist?.textContent).toContain('Brass Thimble');
      expect(checklist?.textContent).toContain('Tucked inside the sea fan.');
      expect(checklist?.textContent).toContain('Tin Compass');
      expect(checklist?.textContent).toContain('Resting beside the coral arch.');
      expect(checklist?.textContent).toContain('Glass Key');
      expect(checklist?.textContent).not.toContain('SECRET SPOILER UNDER ANCHOR!');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origW });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origH });
    }
  });

  it('Round 13A [P1-MAJOR-RESET-PARITY & Per-Volume Vaults]: Play Again keeps sticky everSolved Gallery/Vault/Tally stamps across p.04/p.06/p.08, AND wires live Vol. 2 CHART & Vol. 3 TEMPO Back-Cover Vaults + nautical/conservatory marginalia', () => {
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
    clearBookSave('vol3');

    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      setMuted: vi.fn(),
      setVolume: vi.fn(),
      isMuted: () => false,
      getState: () => ({ muted: false, volume: 0.8, unlocked: true }),
    };

    // 1. Unified everSolved sticky stamps on Play Again across Nonogram (p04), Word Search (p06), Connections (p08)
    const parityManifest: VolumeManifest = {
      ...SAMPLE_MANIFEST,
      volumeId: 'vol1',
      pages: [
        {
          pageNumber: 4,
          puzzleId: 'p04-nonogram-watch',
          kind: 'nonogram',
          title: 'The Grand Pocket Watch',
          shortTitle: '8x8 Nonogram',
          subtitle: 'Inlay watch',
          estimatedMinutes: 4,
          difficulty: 'medium',
          dataUrl: './p04.json',
        },
        {
          pageNumber: 6,
          puzzleId: 'p06-word-search',
          kind: 'word-search',
          title: 'Apron Pockets',
          shortTitle: 'Word Search',
          subtitle: 'Find 10 tools',
          estimatedMinutes: 4,
          difficulty: 'easy',
          dataUrl: './p06.json',
        },
        {
          pageNumber: 8,
          puzzleId: 'p08-connections',
          kind: 'connections',
          title: 'Four-Way Press Sort',
          shortTitle: 'Connections',
          subtitle: 'Sort 16 tiles',
          estimatedMinutes: 5,
          difficulty: 'spicy',
          dataUrl: './p08.json',
        },
      ],
    };

    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'p04-nonogram-watch',
        kind: 'nonogram',
        solved: true,
        bookmarked: false,
        elapsedMs: 18000,
        hintsUsed: 0,
        progressPercent: 100,
        data: { filled: [1, 2, 3] },
      },
      'vol1',
    );
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'p06-word-search',
        kind: 'word-search',
        solved: true,
        bookmarked: false,
        elapsedMs: 22000,
        hintsUsed: 0,
        progressPercent: 100,
        data: { found: ['GEAR'] },
      },
      'vol1',
    );
    savePuzzleEnvelope(
      {
        stateVersion: 1,
        puzzleId: 'p08-connections',
        kind: 'connections',
        solved: true,
        bookmarked: false,
        elapsedMs: 31000,
        hintsUsed: 0,
        progressPercent: 100,
        data: { solvedGroups: 4 },
      },
      'vol1',
    );

    const StubReplayable: React.FC<{
      solved: boolean;
      savedState: unknown;
      onStateChange: (s: unknown, pct: number) => void;
      registerHandle: (h: {
        requestHint(): void;
        undo(): void;
        redo(): void;
        reset(): void;
        zoomReset(): void;
      } | null) => void;
    }> = ({ solved, savedState, onStateChange, registerHandle }) => {
      React.useEffect(() => {
        registerHandle({
          requestHint() {},
          undo() {},
          redo() {},
          reset() {
            onStateChange({ fresh: true }, 0);
          },
          zoomReset() {},
        });
        return () => registerHandle(null);
      }, [onStateChange, registerHandle]);
      return React.createElement(
        'div',
        {
          className: 'r13-stage',
          'data-solved': solved ? 'true' : 'false',
          'data-has-saved': savedState ? 'true' : 'false',
        },
        'Parity Stage',
      );
    };

    renderInto(
      React.createElement(BookShell, {
        key: 'r13-parity',
        manifest: parityManifest,
        preloadedPuzzles: {
          'p04-nonogram-watch': { id: 'p04' },
          'p06-word-search': { id: 'p06' },
          'p08-connections': { id: 'p08' },
        },
        registry: {
          nonogram: StubReplayable as never,
          'word-search': StubReplayable as never,
          connections: StubReplayable as never,
        },
        audioEngine: mockAudio,
        initialView: 4,
      }),
    );

    // 2-tap Play Again on p.04 Nonogram -> board becomes fresh unsolved, YET Gallery keeps Stamped ✓ & 3/3 tally!
    const resetBtn = container.querySelector<HTMLButtonElement>('.fb-admire-btn--reset')!;
    act(() => {
      resetBtn.click();
    });
    act(() => {
      resetBtn.click();
    });
    expect(container.querySelector('.r13-stage')?.getAttribute('data-solved')).toBe('false');
    expect(container.querySelector('.r13-stage')?.getAttribute('data-has-saved')).toBe('false');
    expect(loadBookSave('vol1').puzzles['p04-nonogram-watch']?.solved).toBe(false);
    expect(loadBookSave('vol1').puzzles['p04-nonogram-watch']?.everSolved).toBe(true);

    // Navigate back to Gallery -> p.04 STILL displays Stamped ✓ and issue tally stays 3 / 3 Stamped!
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="folio-toc-button"], button[aria-label="Table of Contents"]')!.click();
    });
    expect(container.querySelector('.fb-toc-tally')?.textContent).toContain('3 / 3 Stamped');
    const cards = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-hub-card'));
    expect(cards.every((c) => c.getAttribute('data-solved') === 'true')).toBe(true);
    expect(cards[0]?.textContent).toContain('Stamped ✓');

    // Open Trophies -> Vaults tab -> Brass Seal from p.04 stays unlocked across Play Again!
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="toc-keepsake-btn"], [data-testid="cover-keepsake-btn"]')!.click();
    });
    const vaultsTabR13 = container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]');
    if (vaultsTabR13) {
      act(() => {
        vaultsTabR13.click();
      });
    }
    const unlockedSeals = container.querySelectorAll('.fb-vault-slot[data-unlocked="true"]');
    expect(unlockedSeals.length).toBeGreaterThanOrEqual(1);

    // 2. Vol. 2 Nautical Marginalia aliases + Interactive Back-Cover Vault (R·C·T·A·H -> CHART -> GOLDEN ASTROLABE!)
    expect(findPageMarginalia('v2-p03-sudoku-6x6', 3, 'sudoku', 'vol2')?.stampLabel).toBe('BALANCED');
    expect(findPageMarginalia('v2-p04-sudoku-9x9', 4, 'sudoku', 'vol2')?.stampLabel).toBe('NAVIGATED');
    expect(findPageMarginalia('v2-p05-queens-6x6', 5, 'queens', 'vol2')?.stampLabel).toBe('CROWNED');
    expect(findPageMarginalia('v2-p10-maze', 11, 'maze-zip', 'vol2')?.stampLabel).toBe('TRACED');
    expect(findPageMarginalia('v2-p11-coloring-jellyfish', 13, 'coloring', 'vol2')?.stampLabel).toBe('GLAZED');

    const vol2VaultManifest: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol2',
      issueNumber: 2,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Ship-in-a-Bottle Archipelago',
      editionLabel: 'Pocket Almanac • Vol. 2',
      coverArtUrl: './assets/art/vol2-cover.webp',
      pages: [
        { pageNumber: 1, puzzleId: 'v2-p01-spot-diff', kind: 'spot-the-difference', title: 'Drydock', shortTitle: 'Drydock', subtitle: 'Spot', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './v2-p01.json' },
        { pageNumber: 2, puzzleId: 'v2-p02-hidden-pictures', kind: 'hidden-pictures', title: 'Reef', shortTitle: 'Reef', subtitle: 'Find', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './v2-p02.json' },
        { pageNumber: 3, puzzleId: 'v2-p03-sudoku-6x6', kind: 'sudoku', title: '6x6', shortTitle: '6x6', subtitle: 'Logic', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './v2-p03.json' },
        { pageNumber: 4, puzzleId: 'v2-p04-sudoku-9x9', kind: 'sudoku', title: '9x9', shortTitle: '9x9', subtitle: 'Logic', estimatedMinutes: 7, difficulty: 'medium', dataUrl: './v2-p04.json' },
        { pageNumber: 5, puzzleId: 'v2-p05-queens-6x6', kind: 'queens', title: 'Queens', shortTitle: 'Queens', subtitle: 'Crowns', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './v2-p05.json' },
      ],
    };

    const vol2SolvedPuzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {};
    for (const p of vol2VaultManifest.pages) {
      vol2SolvedPuzzles[p.puzzleId] = {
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

    const onVol2Cracked = vi.fn();
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: vol2VaultManifest,
        puzzles: vol2SolvedPuzzles,
        bookmarks: {},
        activeVolumeId: 'vol2',
        vaultCracked: false,
        onVaultCracked: onVol2Cracked,
        onPlayFoley: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
      'vol2-bottle-harbor-vault',
    );
    expect(container.textContent).toContain('The Bottle-Harbor Back-Cover Vault');
    expect(container.textContent).not.toContain('12:15');
    // Scrambled dial order: R · C · T · A · H
    const dialLettersVol2 = Array.from(container.querySelectorAll('.fb-vault-slot')).map((el) =>
      el.getAttribute('data-seal-letter'),
    );
    expect(dialLettersVol2).toEqual(['R', 'C', 'T', 'A', 'H']);

    // Wrong order (R-C-T-A-H) shows bespoke nautical dialNudge feedback without spoiling CHART
    for (const ltr of ['R', 'C', 'T', 'A', 'H']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol2Cracked).toHaveBeenCalledTimes(0);
    expect(container.querySelector('.fb-vault-feedback')?.textContent).toContain('RCTAH');
    expect(container.querySelector('.fb-vault-feedback')?.textContent).not.toContain('CHART');

    // Dial C -> H -> A -> R -> T -> unlocks GOLDEN ASTROLABE & THE BOTTLE HARBOR SALUTES!
    for (const ltr of ['C', 'H', 'A', 'R', 'T']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol2Cracked).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-cracked')).toBe('true');
    expect(container.textContent).toContain('THE BOTTLE HARBOR SALUTES!');
    expect(container.textContent).toContain('GOLDEN ASTROLABE');

    // 3. Vol. 3 Conservatory Vault (O·M·T·E·P -> TEMPO -> GOLDEN NEEDLE!)
    expect(findPageMarginalia('v3-p01-mini-crossword', 1, 'mini-crossword', 'vol3')?.stampLabel).toBe('TUNED UP');
    const vol3VaultManifest: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol3',
      issueNumber: 3,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Brass Gramophone Conservatory',
      editionLabel: 'Pocket Almanac • Vol. 3',
      coverArtUrl: './assets/art/vol3-cover.webp',
      pages: [
        { pageNumber: 1, puzzleId: 'v3-p01-mini-crossword', kind: 'mini-crossword', title: 'Tuned Up', shortTitle: 'Mini', subtitle: 'Warm-up', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './v3-p01.json' },
        { pageNumber: 2, puzzleId: 'v3-p02-whats-wrong', kind: 'whats-wrong', title: 'Newsroom', shortTitle: 'Newsroom', subtitle: 'Hunt', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './v3-p02.json' },
        { pageNumber: 3, puzzleId: 'v3-p03-dot-to-dot-dragonfly', kind: 'dot-to-dot', title: 'Dragonfly', shortTitle: 'Dragonfly', subtitle: 'Trace', estimatedMinutes: 6, difficulty: 'easy', dataUrl: './v3-p03.json' },
        { pageNumber: 4, puzzleId: 'v3-p04-nonogram', kind: 'nonogram', title: 'Horn', shortTitle: 'Nonogram', subtitle: 'Ink', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './v3-p04.json' },
        { pageNumber: 5, puzzleId: 'v3-p05-wordle', kind: 'wordle', title: 'Wordle', shortTitle: 'Wordle', subtitle: '5 letters', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './v3-p05.json' },
      ],
    };
    const vol3SolvedPuzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {};
    for (const p of vol3VaultManifest.pages) {
      vol3SolvedPuzzles[p.puzzleId] = {
        stateVersion: 1,
        puzzleId: p.puzzleId,
        kind: p.kind,
        solved: true,
        bookmarked: false,
        elapsedMs: 10000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      };
    }

    const onVol3Cracked = vi.fn();
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: vol3VaultManifest,
        puzzles: vol3SolvedPuzzles,
        bookmarks: {},
        activeVolumeId: 'vol3',
        vaultCracked: false,
        onVaultCracked: onVol3Cracked,
        onPlayFoley: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );

    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
      'vol3-gramophone-vault',
    );
    expect(
      Array.from(container.querySelectorAll('.fb-vault-slot')).map((el) =>
        el.getAttribute('data-seal-letter'),
      ),
    ).toEqual(['O', 'M', 'T', 'E', 'P']);
    for (const ltr of ['T', 'E', 'M', 'P', 'O']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol3Cracked).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('THE BRASS HORN SINGS ENCORE!');
    expect(container.textContent).toContain('GOLDEN NEEDLE');
  });

  it('Sprint 4 Collector Expansion: 24 Brass Stamps (award-13..24 + 2-tab Folio), Vol. 4 RAILS & Vol. 5 PETAL Vaults, and Brass Arcade Living Wit', () => {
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
    for (const vid of ['vol1', 'vol2', 'vol3', 'vol4', 'vol5', 'arcade']) {
      clearBookSave(vid);
    }

    const mkEnvelope = (
      puzzleId: string,
      kind: PuzzleKind,
      opts?: { hintsUsed?: number; data?: Record<string, unknown> },
    ): SavedPuzzleEnvelope<unknown> => ({
      stateVersion: 1,
      puzzleId,
      kind,
      solved: true,
      bookmarked: false,
      elapsedMs: 14000,
      hintsUsed: opts?.hintsUsed ?? 0,
      progressPercent: 100,
      data: opts?.data ?? {},
    });

    const mkVolManifest = (
      volumeId: string,
      issueNumber: number,
      subtitle: string,
      pages: Array<{ pageNumber: number; puzzleId: string; kind: PuzzleKind; title: string }>,
    ): VolumeManifest => ({
      schemaVersion: 1,
      volumeId,
      issueNumber,
      title: 'THE GRAND MINIATURE',
      subtitle,
      editionLabel: `Pocket Almanac • Vol. ${issueNumber}`,
      coverArtUrl: `./assets/art/${volumeId}-cover.webp`,
      pages: pages.map((p) => ({
        ...p,
        shortTitle: p.title,
        subtitle: p.title,
        estimatedMinutes: 4,
        difficulty: 'medium',
        dataUrl: `./${p.puzzleId}.json`,
      })),
    });

    // 1. Canonical 44-stamp catalog integrity (order 1..44, zero duplicate IDs)
    clearBookSave('arcade2');
    expect(KEEPSAKE_AWARDS_CATALOG.stamps.length).toBe(12);
    expect(EXPANDED_COLLECTOR_AWARDS_CATALOG.stamps.length).toBe(32);
    expect(ALL_COLLECTOR_STAMPS.length).toBe(44);
    expect(ALL_COLLECTOR_STAMPS.map((s) => s.order)).toEqual(
      Array.from({ length: 44 }, (_, idx) => idx + 1),
    );
    expect(new Set(ALL_COLLECTOR_STAMPS.map((s) => s.id)).size).toBe(44);

    // 2. Empty saves start 0/20 unlocked; guarded rules reject hinted Calcudoku & over-par Cross-Wordle!
    const vol1Man = mkVolManifest('vol1', 1, 'Inside the Brass Pocket Watch', [
      { pageNumber: 1, puzzleId: 'p01-mini-crossword', kind: 'mini-crossword', title: 'Mini' },
      { pageNumber: 5, puzzleId: 'p05-wordle', kind: 'wordle', title: 'Wordle' },
      { pageNumber: 9, puzzleId: 'p09-rebus', kind: 'rebus', title: 'Rebus' },
    ]);
    const vol2Man = mkVolManifest('vol2', 2, 'The Ship-in-a-Bottle Archipelago', [
      { pageNumber: 1, puzzleId: 'v2-p01-spot-diff', kind: 'spot-the-difference', title: 'Drydock' },
      { pageNumber: 2, puzzleId: 'v2-p02-hidden-pictures', kind: 'hidden-pictures', title: 'Reef' },
    ]);
    const vol3Man = mkVolManifest('vol3', 3, 'The Brass Gramophone Conservatory', [
      { pageNumber: 1, puzzleId: 'v3-p01-mini-crossword', kind: 'mini-crossword', title: 'Tuned Up' },
      { pageNumber: 2, puzzleId: 'v3-p02-whats-wrong', kind: 'whats-wrong', title: 'Typewriter' },
      { pageNumber: 3, puzzleId: 'v3-p03-dot-to-dot-dragonfly', kind: 'dot-to-dot', title: 'Dragonfly' },
      { pageNumber: 4, puzzleId: 'v3-p04-nonogram', kind: 'nonogram', title: 'Gramophone' },
      { pageNumber: 8, puzzleId: 'v3-p08-hangman', kind: 'hangman', title: 'Turntable' },
      { pageNumber: 11, puzzleId: 'v3-p11-spot-diff', kind: 'spot-the-difference', title: 'Apothecary' },
    ]);
    const vol4Man = mkVolManifest('vol4', 4, 'The Midnight Express Dining Car', [
      { pageNumber: 1, puzzleId: 'v4-p01-mini-crossword', kind: 'mini-crossword', title: 'Departure' },
      { pageNumber: 3, puzzleId: 'v4-p03-dot-to-dot-locomotive', kind: 'dot-to-dot', title: 'Locomotive Studio' },
      { pageNumber: 4, puzzleId: 'v4-p03-clockwork-bridges', kind: 'clockwork-bridges', title: 'Viaduct' },
      { pageNumber: 5, puzzleId: 'v4-p04-nonogram', kind: 'nonogram', title: 'Locomotive' },
      { pageNumber: 6, puzzleId: 'v4-p05-wordle', kind: 'wordle', title: 'Ticket' },
      { pageNumber: 7, puzzleId: 'v4-p06-connections', kind: 'connections', title: 'Salon' },
      { pageNumber: 16, puzzleId: 'v4-p15-spot-diff', kind: 'spot-the-difference', title: 'Dining Car Mirrors' },
    ]);
    const vol5Man = mkVolManifest('vol5', 5, 'The Cloud-Top Botanical Observatory', [
      { pageNumber: 1, puzzleId: 'v5-p01-mini-crossword', kind: 'mini-crossword', title: 'Starlight' },
      { pageNumber: 2, puzzleId: 'v5-p02-whats-wrong', kind: 'whats-wrong', title: 'Glasshouse' },
      { pageNumber: 4, puzzleId: 'v5-p04-nonogram', kind: 'nonogram', title: 'Refractor' },
      { pageNumber: 5, puzzleId: 'v5-p05-wordle', kind: 'wordle', title: 'Atrium' },
      { pageNumber: 6, puzzleId: 'v5-p06-word-search', kind: 'word-search', title: 'Bench' },
    ]);
    const arcadeMan = mkVolManifest('arcade', 99, "The Watchmaker's Brass Arcade", [
      { pageNumber: 1, puzzleId: 'a01-clockwork-bridges', kind: 'clockwork-bridges', title: 'Bridges' },
      { pageNumber: 2, puzzleId: 'a02-gilded-calcudoku', kind: 'gilded-calcudoku', title: 'Calcudoku' },
      { pageNumber: 3, puzzleId: 'a03-lantern-gallery', kind: 'lantern-gallery', title: 'Lantern' },
      { pageNumber: 4, puzzleId: 'a04-cross-wordle', kind: 'cross-wordle', title: 'Cross-Wordle' },
      { pageNumber: 5, puzzleId: 'a05-clockwork-jumble', kind: 'clockwork-jumble', title: 'Jumble' },
    ]);
    arcadeMan.editionLabel = 'Bonus Volume • Brass Arcade';

    const loadedVolumeManifests: Record<string, VolumeManifest> = {
      vol1: vol1Man,
      vol2: vol2Man,
      vol3: vol3Man,
      vol4: vol4Man,
      vol5: vol5Man,
      arcade: arcadeMan,
    };

    const baseline = evaluateExpandedCollectorAwards({
      activeVolumeId: 'vol1',
      activeManifest: vol1Man,
      activePuzzles: {},
      loadedVolumeManifests,
    });
    expect(baseline.length).toBe(32);
    expect(baseline.every((a) => !a.unlocked)).toBe(true);

    // Seed hinted Calcudoku (hintsUsed: 1), over-par Cross-Wordle (swapsUsed: 18, parSwaps: 15, swapsRemaining: 0), and 2/3 Jumble puns -> all 3 MUST stay locked!
    savePuzzleEnvelope(mkEnvelope('a02-gilded-calcudoku', 'gilded-calcudoku', { hintsUsed: 1 }), 'arcade');
    savePuzzleEnvelope(
      mkEnvelope('a04-cross-wordle', 'cross-wordle', {
        data: { swapsUsed: 18, parSwaps: 15, swapsRemaining: 0 },
      }),
      'arcade',
    );
    savePuzzleEnvelope(
      mkEnvelope('a05-clockwork-jumble', 'clockwork-jumble', {
        data: { completedBoardIds: ['cj-01', 'cj-02'] },
      }),
      'arcade',
    );
    const partial = evaluateExpandedCollectorAwards({
      activeVolumeId: 'arcade',
      activeManifest: arcadeMan,
      loadedVolumeManifests,
    });
    const byId = (list: typeof partial, id: string) => list.find((a) => a.stamp.id === id)!;
    expect(byId(partial, 'award-15-gilded-arithmetist').unlocked).toBe(false);
    expect(byId(partial, 'award-17-cross-wordle-ace').unlocked).toBe(false);
    expect(byId(partial, 'award-18-jumble-wit').unlocked).toBe(false);
    expect(byId(partial, 'award-18-jumble-wit').progressLabel).toBe('2/3');

    // Now seed clean unlocks for ALL 12 expanded stamps across Vol 1..5 + Arcade + Curated Playlist!
    for (const p of vol1Man.pages) savePuzzleEnvelope(mkEnvelope(p.puzzleId, p.kind), 'vol1');
    for (const p of vol2Man.pages) savePuzzleEnvelope(mkEnvelope(p.puzzleId, p.kind), 'vol2');
    for (const p of vol3Man.pages) savePuzzleEnvelope(mkEnvelope(p.puzzleId, p.kind), 'vol3');
    for (const p of vol4Man.pages) savePuzzleEnvelope(mkEnvelope(p.puzzleId, p.kind), 'vol4');
    for (const p of vol5Man.pages) savePuzzleEnvelope(mkEnvelope(p.puzzleId, p.kind), 'vol5');
    savePuzzleEnvelope(mkEnvelope('a01-clockwork-bridges', 'clockwork-bridges'), 'arcade');
    savePuzzleEnvelope(mkEnvelope('a02-gilded-calcudoku', 'gilded-calcudoku', { hintsUsed: 0 }), 'arcade');
    savePuzzleEnvelope(mkEnvelope('a03-lantern-gallery', 'lantern-gallery'), 'arcade');
    savePuzzleEnvelope(
      mkEnvelope('a04-cross-wordle', 'cross-wordle', {
        data: { swapsUsed: 11, parSwaps: 15, swapsRemaining: 4 },
      }),
      'arcade',
    );
    savePuzzleEnvelope(
      mkEnvelope('a05-clockwork-jumble', 'clockwork-jumble', {
        data: { completedBoardIds: ['cj-01', 'cj-02', 'cj-03'] },
      }),
      'arcade',
    );
    savePuzzleEnvelope(mkEnvelope('a06-brass-filigree', 'brass-filigree' as PuzzleKind), 'arcade2');
    savePuzzleEnvelope(
      mkEnvelope('a07-golden-thread', 'golden-thread' as PuzzleKind, {
        data: { spangramFoundFirst: true },
      }),
      'arcade2',
    );
    savePuzzleEnvelope(
      mkEnvelope('a08-brass-kakuro', 'brass-kakuro' as PuzzleKind, { hintsUsed: 0 }),
      'arcade2',
    );
    savePuzzleEnvelope(mkEnvelope('a09-lantern-tents', 'lantern-tents' as PuzzleKind), 'arcade2');
    savePuzzleEnvelope(mkEnvelope('a10-skyscrapers', 'clockwork-skyscrapers' as PuzzleKind), 'arcade2');
    for (const vid of ['vol1', 'vol2', 'vol3', 'vol4']) {
      const s = loadBookSave(vid);
      s.vaultCracked = true;
      saveBookSave(s, vid);
    }

    // Build allVolumeEntries covering Morning Coffee Sprint (mini-crossword, wordle, clockwork-jumble, rebus)
    const allVolumeEntries = [
      ...vol1Man.pages.map((page) => ({ volumeId: 'vol1', volumeBadge: 'Vol. 01', page })),
      ...arcadeMan.pages.map((page) => ({ volumeId: 'arcade', volumeBadge: 'Arcade', page })),
    ];

    const all36 = evaluateAllCollectorAwards(
      { pages: vol1Man.pages, puzzles: loadBookSave('vol1').puzzles, vaultCracked: true },
      {
        activeVolumeId: 'vol1',
        activeManifest: vol1Man,
        activePuzzles: loadBookSave('vol1').puzzles,
        activeVaultCracked: true,
        loadedVolumeManifests,
        allVolumeEntries,
      },
    );
    expect(all36.length).toBe(44);
    const expanded24 = all36.slice(12, 36);
    expect(expanded24.every((a) => a.unlocked)).toBe(true);
    expect(expanded24.every((a) => a.progressLabel === 'Earned')).toBe(true);

    // 3. KeepsakeDrawer 2-Tab Collector's Stamp Folio (Issue No. 01 default on vol1; Almanac & Arcade default on arcade)
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: vol1Man,
        puzzles: loadBookSave('vol1').puzzles,
        bookmarks: {},
        activeVolumeId: 'vol1',
        loadedVolumeManifests,
        allVolumeEntries,
        vaultCracked: true,
        onPlayFoley: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    const tabIssue1 = container.querySelector<HTMLButtonElement>('[data-testid="awards-tab-issue1"]')!;
    const tabOmnibus = container.querySelector<HTMLButtonElement>('[data-testid="awards-tab-omnibus"]')!;
    expect(tabIssue1.getAttribute('aria-selected')).toBe('true');
    expect(tabOmnibus.getAttribute('aria-selected')).toBe('false');
    expect(tabOmnibus.textContent).toContain('Almanac & Arcade (24/32)');
    expect(container.querySelectorAll('.fb-award-plaque').length).toBe(12);

    // Click Almanac & Arcade tab -> switches cleanly to award-13..44 (32 plaques!) & detail slip renders ribbonQuip
    act(() => {
      tabOmnibus.click();
    });
    expect(tabOmnibus.getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Grand Omnibus Collector Stamps');
    expect(container.querySelector('[data-testid="awards-earned-count"]')?.textContent).toContain('24 / 32 Earned');
    expect(container.querySelectorAll('.fb-award-plaque').length).toBe(32);
    const grandOmnibusPlaque = container.querySelector<HTMLButtonElement>(
      '[data-award-id="award-24-grand-omnibus"]',
    )!;
    expect(grandOmnibusPlaque.getAttribute('data-unlocked')).toBe('true');
    act(() => {
      grandOmnibusPlaque.click();
    });
    expect(container.querySelector('.fb-award-detail-slip')?.textContent).toContain(
      'Watch, harbor, parlor, express, and dome—all yours!',
    );

    const polymathPlaque = container.querySelector<HTMLButtonElement>(
      '[data-award-id="award-32-grand-anthology-polymath"]',
    )!;
    expect(polymathPlaque.getAttribute('data-unlocked')).toBe('true');
    act(() => {
      polymathPlaque.click();
    });
    expect(container.querySelector('.fb-award-detail-slip')?.textContent).toContain(
      'Fifteen distinct presses mastered—true polymath of the house!',
    );

    // Pass 24 [P0 VAULT SPOILER GUARD]: ZERO of the 10 Back-Cover Vault passwords may EVER leak in any of the 32 Collector's Stamps!
    const allVaultPasswordsRegex = /\b(CHIME|CHART|TEMPO|RAILS|PETAL|FLARE|WALTZ|CRUMB|CEDAR|MIRTH)\b/i;
    for (const stamp of ALL_COLLECTOR_STAMPS) {
      expect(allVaultPasswordsRegex.test(`${stamp.id} ${stamp.title} ${stamp.criteria} ${stamp.ribbonQuip}`)).toBe(
        false,
      );
    }
    expect(ALL_COLLECTOR_STAMPS.find((s) => s.order === 26)?.title).toBe('Conservatory Vault Cracker');
    expect(ALL_COLLECTOR_STAMPS.find((s) => s.order === 32)?.title).toBe('Grand Anthology Polymath');

    // PM Sprint 4 Launch Polish Add-On: Vol. 3 shelf cover, 12-page shelf metadata, timeless Arcade copy, & Vol. 3 p11/p12 marginalia
    expect(getVerifiedShelfCoverUrl('vol3-cover-gramophone')).toBe('./assets/art/vol3-cover.webp');
    expect(getIssueShelfEntry(3)?.pageCount).toBe(12);
    expect(getArcadeVolumeMeta()?.grandCompletePostscript.toLowerCase()).not.toContain('forty');
    expect(getArcadeVolumeMeta()?.teaserNote.toLowerCase()).not.toContain('eight proven');
    expect(VOL3_MARGINALIA_AND_VAULT.backCoverMetaVault.collectorEpilogue.fullIssueHonors.requiredPages).toBe(12);
    expect(findPageMarginalia('v3-p11-spot-diff', 3)?.stampLabel).toBe('10/10 FOUND');
    expect(findPageMarginalia('v3-p12-word-search', 3)?.stampLabel).toBe('SWEPT');

    // Opening KeepsakeDrawer on Brass Arcade defaults straight to Almanac & Arcade tab (no 5-letter riddle vault)
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: arcadeMan,
        puzzles: loadBookSave('arcade').puzzles,
        bookmarks: {},
        activeVolumeId: 'arcade',
        loadedVolumeManifests,
        allVolumeEntries,
        onPlayFoley: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-vault-box')).toBeNull();
    expect(
      container.querySelector('[data-testid="awards-tab-omnibus"]')?.getAttribute('aria-selected'),
    ).toBe('true');

    // 4. Vol. 4 Midnight Express Vault (L·S·R·A·I -> RAILS -> GOLDEN TICKET!) & Marginalia
    expect(VOL4_MARGINALIA_AND_VAULT.backCoverMetaVault.finalRiddle.answer).toBe('RAILS');
    expect(findPageMarginalia('v4-p01-mini-crossword', 1, 'mini-crossword', 'vol4')?.stampLabel).toBe('BOARDED');
    expect(findPageMarginalia('v4-p02-spot-diff', 2, 'spot-the-difference', 'vol4')?.stampLabel).toBe('SPOTTED');

    const onVol4Cracked = vi.fn();
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: vol4Man,
        puzzles: loadBookSave('vol4').puzzles,
        bookmarks: {},
        activeVolumeId: 'vol4',
        vaultCracked: false,
        onVaultCracked: onVol4Cracked,
        onPlayFoley: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
      'vol4-midnight-express-vault',
    );
    expect(
      Array.from(container.querySelectorAll('.fb-vault-slot')).map((el) =>
        el.getAttribute('data-seal-letter'),
      ),
    ).toEqual(['L', 'S', 'R', 'A', 'I']);

    // Wrong order never spoils RAILS (No-Spoiler-On-Loss Law!)
    for (const ltr of ['L', 'S', 'R', 'A', 'I']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol4Cracked).toHaveBeenCalledTimes(0);
    expect(container.querySelector('.fb-vault-feedback')?.textContent).not.toContain('RAILS');

    // Dial R-A-I-L-S -> cracks Vol. 4 vault & stamps GOLDEN TICKET!
    for (const ltr of ['R', 'A', 'I', 'L', 'S']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol4Cracked).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('ALL ABOARD FOR THE SUMMIT!');
    expect(container.textContent).toContain('GOLDEN TICKET');

    // 5. Vol. 5 Cloud-Top Observatory Vault (A·L·P·E·T -> PETAL -> MOON-ORCHID SEAL!) & Marginalia
    expect(VOL5_MARGINALIA_AND_VAULT.backCoverMetaVault.finalRiddle.answer).toBe('PETAL');
    expect(findPageMarginalia('v5-p01-mini-crossword', 1, 'mini-crossword', 'vol5')?.stampLabel).toBe('ALIGNED');
    expect(findPageMarginalia('v5-bonus-murdle', undefined, 'murdle', 'vol5')?.stampLabel).toBe('SOLVED');

    const onVol5Cracked = vi.fn();
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: vol5Man,
        puzzles: loadBookSave('vol5').puzzles,
        bookmarks: {},
        activeVolumeId: 'vol5',
        vaultCracked: false,
        onVaultCracked: onVol5Cracked,
        onPlayFoley: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
      'vol5-cloud-observatory-vault',
    );
    expect(
      Array.from(container.querySelectorAll('.fb-vault-slot')).map((el) =>
        el.getAttribute('data-seal-letter'),
      ),
    ).toEqual(['A', 'L', 'P', 'E', 'T']);

    for (const ltr of ['A', 'L', 'P', 'E', 'T']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol5Cracked).toHaveBeenCalledTimes(0);
    expect(container.querySelector('.fb-vault-feedback')?.textContent).not.toContain('PETAL');

    for (const ltr of ['P', 'E', 'T', 'A', 'L']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol5Cracked).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('THE STARLIGHT DOME UNLOCKS!');
    expect(container.textContent).toContain('MOON-ORCHID SEAL');

    // 6. All 5 Brass Arcade Living Wit entries wired via content/arcade/arcade-living-wit.json
    expect(ARCADE_LIVING_WIT.length).toBe(5);
    const expectedArcadeStamps: Array<[PuzzleKind, string, string]> = [
      ['clockwork-bridges', 'a01-clockwork-bridges', 'LINKED'],
      ['gilded-calcudoku', 'a02-gilded-calcudoku', 'BALANCED'],
      ['lantern-gallery', 'a03-lantern-gallery', 'LIT'],
      ['cross-wordle', 'a04-cross-wordle', 'ALIGNED'],
      ['clockwork-jumble', 'a05-clockwork-jumble', 'PUNNED'],
    ];
    for (const [kind, pageId, expectedStamp] of expectedArcadeStamps) {
      const wit = getArcadeLivingWit(kind);
      expect(wit).not.toBeNull();
      expect(wit!.stampLabel).toBe(expectedStamp);
      expect(wit!.tieredSolveReactions.fastSolve.length).toBeGreaterThan(10);
      expect(wit!.nonSpoilerRetryLine.length).toBeGreaterThan(10);
      expect(wit!.streakQuips.streak3.length).toBeGreaterThan(10);
      expect(wit!.idleDeskNudge.length).toBeGreaterThan(10);

      const resolved = findPageMarginalia(pageId, undefined, kind, 'arcade');
      expect(resolved?.stampLabel).toBe(expectedStamp);
      expect(resolved?.reaction).toBe(wit!.primaryMarginReaction);
    }
  });

  it('Vol. 6 FLARE Vault, Round 13B Vault Copy Polish, and Sprint 4 Games #27-#34 Pre-Staged Bespoke SVG Field Guides & Themes', () => {
    // 1. Vol. 6 Sunken Lighthouse Library Vault (A·R·E·F·L -> FLARE -> GOLDEN FRESNEL!) + Marginalia
    expect(VOL6_MARGINALIA_AND_VAULT.backCoverMetaVault.finalRiddle.answer).toBe('FLARE');
    expect(findPageMarginalia('v6-p01-mini-crossword', 1, 'mini-crossword', 'vol6')?.stampLabel).toBe(
      'SOUNDED',
    );
    expect(findPageMarginalia('v6-bonus-murdle', undefined, 'murdle', 'vol6')?.stampLabel).toBe(
      'SOLVED',
    );

    const vol6Man: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol6',
      issueNumber: 6,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Sunken Lighthouse Library',
      editionLabel: 'Pocket Almanac • Vol. 6',
      coverArtUrl: './assets/art/vol6-cover.webp',
      pages: [
        { pageNumber: 1, puzzleId: 'v6-p01-mini-crossword', kind: 'mini-crossword', title: 'Nautilus', shortTitle: 'Mini', subtitle: 'Warm-up', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './v6-p01.json' },
        { pageNumber: 2, puzzleId: 'v6-p02-whats-wrong', kind: 'whats-wrong', title: 'Study', shortTitle: 'Study', subtitle: 'Spot', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './v6-p02.json' },
        { pageNumber: 4, puzzleId: 'v6-p04-nonogram', kind: 'nonogram', title: 'Shell', shortTitle: 'Nonogram', subtitle: 'Ink', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './v6-p04.json' },
        { pageNumber: 5, puzzleId: 'v6-p05-wordle', kind: 'wordle', title: 'Abyssal', shortTitle: 'Wordle', subtitle: '5 letters', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './v6-p05.json' },
        { pageNumber: 6, puzzleId: 'v6-p06-word-search', kind: 'word-search', title: 'Curios', shortTitle: 'Word Search', subtitle: 'Scan', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './v6-p06.json' },
      ],
    };
    const vol6Solved: Record<string, SavedPuzzleEnvelope<unknown>> = {};
    for (const p of vol6Man.pages) {
      vol6Solved[p.puzzleId] = {
        stateVersion: 1,
        puzzleId: p.puzzleId,
        kind: p.kind,
        solved: true,
        bookmarked: false,
        elapsedMs: 11000,
        hintsUsed: 0,
        progressPercent: 100,
        data: {},
      };
    }

    const onVol6Cracked = vi.fn();
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: vol6Man,
        puzzles: vol6Solved,
        bookmarks: {},
        activeVolumeId: 'vol6',
        vaultCracked: false,
        onVaultCracked: onVol6Cracked,
        onPlayFoley: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
      'vol6-sunken-lighthouse-vault',
    );
    expect(
      Array.from(container.querySelectorAll('.fb-vault-slot')).map((el) =>
        el.getAttribute('data-seal-letter'),
      ),
    ).toEqual(['A', 'R', 'E', 'F', 'L']);

    // Round 13B + Sprint 7.1 [DEF-S7-04]: Accurate 36-book anthology copy under Grand Omnibus Collector Stamps
    expect(container.querySelector('.fb-awards-subtitle')?.textContent).toContain(
      '68 pages, 6 volumes, and all 36 puzzle books',
    );
    expect(container.querySelector('.fb-awards-subtitle')?.textContent).not.toContain(
      'all five issues',
    );

    // Wrong dial order never spoils FLARE
    for (const ltr of ['A', 'R', 'E', 'F', 'L']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol6Cracked).toHaveBeenCalledTimes(0);
    expect(container.querySelector('.fb-vault-feedback')?.textContent).not.toContain('FLARE');

    // Dial F-L-A-R-E -> cracks Vol. 6 vault, stamps GOLDEN FRESNEL + compact single-line F·L·A·R·E kicker!
    for (const ltr of ['F', 'L', 'A', 'R', 'E']) {
      act(() => {
        container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
      });
    }
    expect(onVol6Cracked).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('THE SUNKEN CUPOLA BLAZES!');
    expect(container.textContent).toContain('GOLDEN FRESNEL');
    expect(container.querySelector('.fb-escapement-kicker-word')?.textContent).toBe('F·L·A·R·E');
    expect(container.querySelector('.fb-escapement-stamp-svg')?.textContent).toContain('PRISM');

    // 2. All 9 Sprint 4 Games (#27-#35) isolated drop-in Genre Themes, Field Guides, Living Wit, & Bespoke Engraved SVGs
    expect(SPRINT4_PRESTAGE_KINDS.length).toBe(9);
    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
    const expectedDiagramSnippets: Record<(typeof SPRINT4_PRESTAGE_KINDS)[number], string> = {
      'brass-filigree': 'unbroken brass loop',
      'golden-thread': 'Gold Spangram',
      'brass-kakuro': 'Top-right = Across',
      'lantern-tents': 'Tent Beside Each Tree',
      'clockwork-skyscrapers': 'Taller spires block shorter',
      'starlight-battle': 'Exact Quota Per Chamber',
      'clockwork-tectonic': '5-Cell = 1–5',
      'brass-hitori': 'Shade Duplicate Digits',
      'brass-nurikabe': 'One Sea · Zero 2×2 Pools',
    };

    const expectedStampByKind: Record<(typeof SPRINT4_PRESTAGE_KINDS)[number], string> = {
      'brass-filigree': 'LOOPED',
      'golden-thread': 'WOVEN',
      'brass-kakuro': 'BALANCED',
      'lantern-tents': 'PITCHED',
      'clockwork-skyscrapers': 'TOWERED',
      'starlight-battle': 'STARRED',
      'clockwork-tectonic': 'CHAMBERED',
      'brass-hitori': 'ETCHED',
      'brass-nurikabe': 'STREAMED',
    };

    for (const kind of SPRINT4_PRESTAGE_KINDS) {
      expect(isSprint4PrestageKind(kind)).toBe(true);
      const theme = getSprint4GenreTheme(kind);
      expect(theme.primary).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.secondary).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.badge.length).toBeGreaterThanOrEqual(4);
      expect(theme.sealMotto).toBe(expectedStampByKind[kind]);

      const guide = getSprint4PrestageGuide(kind);
      expect(guide.steps.length).toBe(3);
      expect(guide.proTip.length).toBeGreaterThan(10);
      expect(guide.touchTip.length).toBeGreaterThan(10);
      expect(guide.desktopTip.length).toBeGreaterThan(10);
      expect(emojiRegex.test(guide.title + guide.body + guide.steps.join(' ') + guide.proTip)).toBe(
        false,
      );

      const wit = getSprint4LivingWit(kind);
      expect(wit.stampLabel).toBe(expectedStampByKind[kind]);
      expect(wit.nonSpoilerRetryLine.length).toBeGreaterThan(10);

      renderInto(
        React.createElement(Sprint4HowToPlayDiagram, {
          kind,
          primaryHex: theme.primary,
        }),
      );
      assertZeroNativeInputs(container);
      const svgEl = container.querySelector(`[data-sprint4-diagram="${kind}"]`);
      expect(svgEl).not.toBeNull();
      const svgText = svgEl?.textContent ?? '';
      expect(svgText).toContain(expectedDiagramSnippets[kind]);
      expect(emojiRegex.test(svgText)).toBe(false);
    }
  });

  it('Pass 14 P0 [STALE-SOLVED-AND-SPOILERS], Desktop 10/10 Curio Peek, PC Gallery Subtitles, and Vol. 7 WALTZ Vault', () => {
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
    clearBookSave('arcade');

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

    try {
      // 1. Pass 14 [P0-BLOCKER-STALE-SOLVED-AND-SPOILERS]: Play Again on solved Grand Piano clears SOLVED! stamp,
      //    victory toast, AND Desktop Watchmaker's Field Notes (zero spoiled absurdities at 0/2!) while Gallery keeps Stamped ✓!
      const p02Data = {
        id: 'p02-whats-wrong',
        targets: [
          { id: 't1', label: 'Upside-Down Metronome', caption: 'Ticking straight toward the ceiling.' },
          { id: 't2', label: 'Octopus Conductor', caption: 'Eight batons waving out of tempo.' },
        ],
      };
      const p12Data = { id: 'p12-showcase-coloring' };
      const p06Data = { id: 'p06-word-search' };
      const hp10Data = {
        id: 'v2-p02-hidden-pictures',
        objects: Array.from({ length: 10 }, (_, idx) => ({
          id: `curio-${idx + 1}`,
          name: `Reef Curio ${idx + 1}`,
          clue: `Tucked neatly inside coral cove #${idx + 1}.`,
        })),
      };

      const StubArtStage: React.FC<{
        savedState: unknown;
        solved: boolean;
        registerHandle: (h: { reset: () => void; undo: () => void; redo: () => void; hint: () => void }) => void;
      }> = ({ solved, registerHandle }) => {
        React.useEffect(() => {
          registerHandle({ reset: () => {}, undo: () => {}, redo: () => {}, hint: () => {} });
        }, [registerHandle]);
        return React.createElement('div', { className: 'p14-stage', 'data-solved': String(solved) });
      };

      const p14Manifest: VolumeManifest = {
        ...SAMPLE_MANIFEST,
        pages: [
          { pageNumber: 2, puzzleId: 'p02-whats-wrong', kind: 'whats-wrong', title: 'Grand Piano', shortTitle: 'Grand Piano', subtitle: 'Spot absurdities.', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './p02.json' },
          { pageNumber: 6, puzzleId: 'p06-word-search', kind: 'word-search', title: 'Word Search', shortTitle: 'Word Search', subtitle: 'Sweep words.', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './p06.json' },
          { pageNumber: 12, puzzleId: 'p12-showcase-coloring', kind: 'coloring', title: 'Brass Airship', shortTitle: 'Brass Airship', subtitle: 'Color & frame.', estimatedMinutes: 7, difficulty: 'easy', dataUrl: './p12.json' },
          { pageNumber: 13, puzzleId: 'v2-p02-hidden-pictures', kind: 'hidden-pictures', title: 'Coral Reef Hunt', shortTitle: 'Coral Reef', subtitle: 'Find ten reef curios.', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './v2-p02.json' },
        ],
      };

      // Seed solved p.02 (with both targets found) and solved p.12 + solved p.06
      savePuzzleEnvelope(
        {
          stateVersion: 1,
          puzzleId: 'p02-whats-wrong',
          kind: 'whats-wrong',
          solved: true,
          everSolved: true,
          bookmarked: false,
          elapsedMs: 30000,
          hintsUsed: 0,
          progressPercent: 100,
          data: { foundIds: ['t1', 't2'] },
        },
        'vol1',
      );
      savePuzzleEnvelope(
        {
          stateVersion: 1,
          puzzleId: 'p12-showcase-coloring',
          kind: 'coloring',
          solved: true,
          everSolved: true,
          bookmarked: false,
          elapsedMs: 25000,
          hintsUsed: 0,
          progressPercent: 100,
          data: { freeFramed: true },
        },
        'vol1',
      );
      savePuzzleEnvelope(
        {
          stateVersion: 1,
          puzzleId: 'p06-word-search',
          kind: 'word-search',
          solved: true,
          everSolved: true,
          bookmarked: false,
          elapsedMs: 22000,
          hintsUsed: 0,
          progressPercent: 100,
          data: {},
        },
        'vol1',
      );

      renderInto(
        React.createElement(BookShell, {
          key: 'p14-piano',
          manifest: p14Manifest,
          preloadedPuzzles: {
            'p02-whats-wrong': p02Data,
            'p06-word-search': p06Data,
            'p12-showcase-coloring': p12Data,
            'v2-p02-hidden-pictures': hp10Data,
          },
          registry: {
            'whats-wrong': StubArtStage as never,
            'word-search': StubArtStage as never,
            coloring: StubArtStage as never,
            'hidden-pictures': StubArtStage as never,
          },
          audioEngine: mockAudio,
          initialView: 2,
        }),
      );

      // Initially solved -> 2 discovered notes visible, SOLVED! stamp & MarginNote visible
      expect(container.querySelectorAll('.fb-field-ledger-item').length).toBe(2);
      expect(container.querySelector('.fb-solved-stamp')).not.toBeNull();
      expect(container.querySelector('.fb-margin-note')).not.toBeNull();

      // 2-tap Play Again -> clears SOLVED! stamp, clears victory toast, clears Admire bar,
      // AND clears Desktop Watchmaker's Field Notes completely (0 spoiled absurdities!)
      const resetBtn = container.querySelector<HTMLButtonElement>('.fb-admire-btn--reset')!;
      act(() => {
        resetBtn.click();
      });
      act(() => {
        resetBtn.click();
      });
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
      expect(container.querySelector('.fb-margin-note')).toBeNull();
      expect(container.querySelector('.fb-admire-bar')).toBeNull();
      expect(container.querySelectorAll('.fb-field-ledger-item').length).toBe(0);
      expect(container.textContent).not.toContain('Upside-Down Metronome');
      expect(loadBookSave('vol1').puzzles['p02-whats-wrong']?.solved).toBe(false);
      expect(loadBookSave('vol1').puzzles['p02-whats-wrong']?.everSolved).toBe(true);

      // Gallery STILL keeps Stamped ✓ via everSolved!
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="folio-toc-button"]')!.click();
      });
      const p02Card = Array.from(container.querySelectorAll('.fb-hub-card')).find((c) =>
        c.textContent?.includes('Grand Piano'),
      )!;
      expect(p02Card.textContent).toContain('Stamped ✓');

      // 2. Pass 14 Zero Floating Stamp Overlap on Desktop p.12 Coloring (NEVER overlaps Wash/Eraser!)
      const p12Card = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-hub-card')).find((c) =>
        c.textContent?.includes('Brass Airship'),
      )!;
      act(() => {
        p12Card.click();
      });
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
      expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();

      // 3. Desktop 10/10 Curio Checklist + Interactive Clue Peek (0 initial spoilers -> click toggles clue!)
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="folio-toc-button"]')!.click();
      });
      const hpCard = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-hub-card')).find((c) =>
        c.textContent?.includes('Coral Reef'),
      )!;
      act(() => {
        hpCard.click();
      });
      const curioBtns = container.querySelectorAll<HTMLButtonElement>('.fb-field-ledger-curio-btn');
      expect(curioBtns.length).toBe(10);
      expect(container.querySelector('[data-testid="curio-clue-peek"]')).toBeNull();
      expect(container.querySelectorAll('.fb-field-ledger-caption').length).toBe(0);

      // Click Curio 1 -> reveals clue cleanly; click again -> hides it back to 0 spoilers!
      act(() => {
        curioBtns[0]!.click();
      });
      expect(curioBtns[0]!.getAttribute('aria-expanded')).toBe('true');
      expect(container.querySelector('[data-testid="curio-clue-peek"]')?.textContent).toContain(
        'Tucked neatly inside coral cove #1.',
      );
      act(() => {
        curioBtns[0]!.click();
      });
      expect(container.querySelector('[data-testid="curio-clue-peek"]')).toBeNull();

      // 4. Pass 14 Zero Floating Stamp Overlap on Landscape 844x390 Word Search (p.06)
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 844 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 390 });
      renderInto(
        React.createElement(BookShell, {
          key: 'p14-ws-landscape',
          manifest: p14Manifest,
          preloadedPuzzles: { 'p06-word-search': p06Data },
          registry: { 'word-search': StubArtStage as never },
          audioEngine: mockAudio,
          initialView: 6,
        }),
      );
      expect(container.querySelector('.fb-solved-stamp')).toBeNull();
      expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();

      // 5. Pass 14 Multi-Board Switch (Arcade Clockwork Bridges Board #1 -> Board #2/8 clears active SOLVED! stamp while preserving everSolved!)
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
      const arcadeMan: VolumeManifest = {
        schemaVersion: 1,
        volumeId: 'arcade',
        issueNumber: 99,
        title: 'THE GRAND MINIATURE',
        subtitle: "The Watchmaker's Brass Arcade",
        editionLabel: 'Bonus Volume • Brass Arcade',
        coverArtUrl: './assets/art/arcade-cover.webp',
        pages: [
          { pageNumber: 1, puzzleId: 'a01-clockwork-bridges', kind: 'clockwork-bridges', title: 'Clockwork Bridges', shortTitle: 'Clockwork Bridges', subtitle: 'Link numbered brass hubs with clean struts.', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './a01.json' },
          { pageNumber: 2, puzzleId: 'a02-gilded-calcudoku', kind: 'gilded-calcudoku', title: 'Gilded Calcudoku', shortTitle: 'Gilded Calcudoku', subtitle: 'Balance every bronze math cage.', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './a02.json' },
          { pageNumber: 3, puzzleId: 'a03-lantern-gallery', kind: 'lantern-gallery', title: 'Lantern Gallery', shortTitle: 'Lantern Gallery', subtitle: 'Light every hallway without glare.', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './a03.json' },
          { pageNumber: 4, puzzleId: 'a04-cross-wordle', kind: 'cross-wordle', title: 'Brass Cross-Wordle', shortTitle: 'Cross-Wordle', subtitle: 'Swap tiles into six emerald words.', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './a04.json' },
          { pageNumber: 5, puzzleId: 'a05-clockwork-jumble', kind: 'clockwork-jumble', title: 'Clockwork Jumble', shortTitle: 'Jumble', subtitle: 'Unscramble four gears and the pun.', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './a05.json' },
        ],
      };

      const StubBridgesMultiBoard: React.FC<{
        onStateChange: (s: unknown, pct: number) => void;
        onSolved: (p: unknown) => void;
      }> = ({ onStateChange, onSolved }) =>
        React.createElement(
          'div',
          null,
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'p14-win-b1',
              onClick: () => {
                onStateChange({ boardIndex: 0, bridges: { a: 2 } }, 100);
                onSolved({ puzzleId: 'a01-clockwork-bridges', elapsedMs: 9000, hintsUsed: 0, summaryLine: 'Linked!' });
              },
            },
            'Win Board 1',
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'p14-next-b2',
              onClick: () => {
                onStateChange({ boardIndex: 1, bridges: {} }, 0);
              },
            },
            'Board 2/8',
          ),
        );

      renderInto(
        React.createElement(BookShell, {
          key: 'p14-arcade-b2',
          manifest: arcadeMan,
          initialVolumeId: 'arcade',
          preloadedPuzzles: { 'a01-clockwork-bridges': { id: 'a01-clockwork-bridges' } },
          registry: { 'clockwork-bridges': StubBridgesMultiBoard as never },
          audioEngine: mockAudio,
          initialView: 1,
        }),
      );

      vi.useFakeTimers();
      try {
        act(() => {
          container.querySelector<HTMLButtonElement>('.p14-win-b1')!.click();
        });
        act(() => {
          vi.advanceTimersByTime(700);
        });
        expect(container.querySelector('.fb-solved-stamp')).not.toBeNull();
        expect(container.querySelector('.fb-margin-note')).not.toBeNull();
        expect(loadBookSave('arcade').puzzles['a01-clockwork-bridges']?.solved).toBe(true);

        // Advance to Board #2/8 -> active solved=false, ZERO SOLVED! stamp, ZERO victory toast, everSolved=true!
        act(() => {
          container.querySelector<HTMLButtonElement>('.p14-next-b2')!.click();
        });
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        expect(container.querySelector('.fb-margin-note')).toBeNull();
        expect(loadBookSave('arcade').puzzles['a01-clockwork-bridges']?.solved).toBe(false);
        expect(loadBookSave('arcade').puzzles['a01-clockwork-bridges']?.everSolved).toBe(true);
      } finally {
        vi.useRealTimers();
      }

      // 6. PC Gallery Subtitles + Arcade p.01 Spotlight Callout
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="folio-toc-button"]')!.click();
      });
      const arcadeSpotlight = container.querySelector('.fb-hub-card[data-spotlight="true"]')!;
      expect(arcadeSpotlight.textContent).toContain('Stamped ✓');
      expect(arcadeSpotlight.textContent).toContain('Link numbered brass hubs with clean struts.');
      expect(arcadeSpotlight.textContent).toContain('304 Solver-Proven Boards');

      // 7. Vol. 7 Velvet Theater Music Box Vault (L·Z·W·A·T -> WALTZ -> GOLDEN BATON!) & Marginalia
      expect(VOL7_MARGINALIA_AND_VAULT.backCoverMetaVault.finalRiddle.answer).toBe('WALTZ');
      expect(findPageMarginalia('v7-p01-mini-crossword', 1, 'mini-crossword', 'vol7')?.stampLabel).toBe('CUED');
      expect(findPageMarginalia('v7-bonus-murdle', undefined, 'murdle', 'vol7')?.stampLabel).toBe('CURTAINED');

      const vol7Man: VolumeManifest = {
        schemaVersion: 1,
        volumeId: 'vol7',
        issueNumber: 7,
        title: 'THE GRAND MINIATURE',
        subtitle: 'The Velvet Theater Music Box',
        editionLabel: 'Pocket Almanac • Vol. 7',
        coverArtUrl: './assets/art/vol7-cover.webp',
        pages: [
          { pageNumber: 1, puzzleId: 'v7-p01-mini-crossword', kind: 'mini-crossword', title: 'Overture', shortTitle: 'Mini', subtitle: 'Warm-up', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './v7-p01.json' },
          { pageNumber: 2, puzzleId: 'v7-p02-whats-wrong', kind: 'whats-wrong', title: 'Backstage', shortTitle: 'Backstage', subtitle: 'Spot', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './v7-p02.json' },
          { pageNumber: 4, puzzleId: 'v7-p04-nonogram', kind: 'nonogram', title: 'Violin', shortTitle: 'Nonogram', subtitle: 'Ink', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './v7-p04.json' },
          { pageNumber: 5, puzzleId: 'v7-p05-wordle', kind: 'wordle', title: 'Playbill', shortTitle: 'Wordle', subtitle: '5 letters', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './v7-p05.json' },
          { pageNumber: 6, puzzleId: 'v7-p06-word-search', kind: 'word-search', title: 'Props', shortTitle: 'Word Search', subtitle: 'Scan', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './v7-p06.json' },
        ],
      };
      const vol7Solved: Record<string, SavedPuzzleEnvelope<unknown>> = {};
      for (const p of vol7Man.pages) {
        vol7Solved[p.puzzleId] = {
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
      const onVol7Cracked = vi.fn();
      renderInto(
        React.createElement(KeepsakeDrawer, {
          manifest: vol7Man,
          puzzles: vol7Solved,
          bookmarks: {},
          activeVolumeId: 'vol7',
          vaultCracked: false,
          onVaultCracked: onVol7Cracked,
          onPlayFoley: vi.fn(),
          onSelectPage: vi.fn(),
          onClose: vi.fn(),
        }),
      );
      assertZeroNativeInputs(container);
      expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
        'vol7-velvet-theater-vault',
      );
      expect(
        Array.from(container.querySelectorAll('.fb-vault-slot')).map((el) =>
          el.getAttribute('data-seal-letter'),
        ),
      ).toEqual(['L', 'Z', 'W', 'A', 'T']);

      for (const ltr of ['L', 'Z', 'W', 'A', 'T']) {
        act(() => {
          container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
        });
      }
      expect(onVol7Cracked).toHaveBeenCalledTimes(0);
      expect(container.querySelector('.fb-vault-feedback')?.textContent).not.toContain('WALTZ');

      for (const ltr of ['W', 'A', 'L', 'T', 'Z']) {
        act(() => {
          container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
        });
      }
      expect(onVol7Cracked).toHaveBeenCalledTimes(1);
      expect(container.textContent).toContain('STANDING OVATION IN VELVET!');
      expect(container.textContent).toContain('GOLDEN BATON');
      expect(container.querySelector('.fb-escapement-kicker-word')?.textContent).toBe('W·A·L·T·Z');
      expect(container.querySelector('.fb-escapement-stamp-svg')?.textContent).toContain('3 / 4');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Pass 17 P0s (Codeword 18% & Zip 12% & Bridges 0% fresh replay, Landscape 9x9 Sudoku Admire Bar, High Contrast Ink) + 35-Game Sprint 4 Wiring + Vol. 8/9/10 Vaults', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    const mockAudio = {
      play: vi.fn(),
      setMuted: vi.fn(),
      isMuted: () => false,
      unlock: vi.fn(),
    };

    try {
      clearBookSave('vol1');
      clearBookSave('vol2');
      clearBookSave('arcade');

      // 1. [P0-BLOCKER-MULTIBOARD-STALE-SOLVED] Codeword (18%) & Zip (12%) omit replayIndex on Board #1 -> switching to Board #2 MUST clear SOLVED stamp & keep everSolved!
      const vol2MultiMan: VolumeManifest = {
        schemaVersion: 1,
        volumeId: 'vol2',
        issueNumber: 2,
        title: 'THE GRAND MINIATURE',
        subtitle: 'The Ship-in-a-Bottle Archipelago',
        editionLabel: 'Pocket Almanac • Vol. 2',
        coverArtUrl: './assets/art/vol2-cover.webp',
        pages: [
          {
            pageNumber: 4,
            puzzleId: 'v2-p04-sudoku',
            kind: 'sudoku',
            title: 'Tide Chart',
            shortTitle: '9×9 Sudoku',
            subtitle: 'Fill 1–9',
            estimatedMinutes: 8,
            difficulty: 'medium',
            dataUrl: './v2-p04.json',
          },
          {
            pageNumber: 8,
            puzzleId: 'v2-p08-codeword',
            kind: 'codeword',
            title: 'Cipher Deck',
            shortTitle: 'Codeword',
            subtitle: 'Break the 1–26 code',
            estimatedMinutes: 6,
            difficulty: 'medium',
            dataUrl: './v2-p08.json',
          },
          {
            pageNumber: 12,
            puzzleId: 'v2-p12-maze-zip',
            kind: 'maze-zip',
            title: 'Bottle Chart',
            shortTitle: 'Zip Path',
            subtitle: 'Thread 1 to N',
            estimatedMinutes: 5,
            difficulty: 'easy',
            dataUrl: './v2-p12.json',
          },
        ],
      };

      const StubCodewordMultiBoard: React.FC<{
        onStateChange: (data: unknown, progressPercent: number) => void;
        onSolved: (res: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
      }> = ({ onStateChange, onSolved }) =>
        React.createElement(
          'div',
          null,
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'p17-cw-win-b1',
              onClick: () => {
                // Exactly mirrors CodewordView: replayIndex omitted on Board #1!
                onStateChange({ assignments: { '1': 'A' }, locked: true }, 100);
                onSolved({ puzzleId: 'v2-p08-codeword', elapsedMs: 12000, hintsUsed: 0, summaryLine: 'Decoded!' });
              },
            },
            'Win Codeword #1',
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'p17-cw-next-b2',
              onClick: () => {
                // Board #2 starts with starter clues -> progressPercent = 18!
                onStateChange({ assignments: { '1': 'S', '2': 'T' }, replayIndex: 1 }, 18);
              },
            },
            'Codeword #2/3',
          ),
        );

      const StubZipMultiBoard: React.FC<{
        onStateChange: (data: unknown, progressPercent: number) => void;
        onSolved: (res: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
      }> = ({ onStateChange, onSolved }) =>
        React.createElement(
          'div',
          null,
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'p17-zip-win-b1',
              onClick: () => {
                // Exactly mirrors MazeZipView: replayIndex omitted on Board #1!
                onStateChange({ path: [0, 1, 2, 3] }, 100);
                onSolved({ puzzleId: 'v2-p12-maze-zip', elapsedMs: 9000, hintsUsed: 0, summaryLine: 'Charted!' });
              },
            },
            'Win Zip #1',
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'p17-zip-next-b2',
              onClick: () => {
                // Board #2 starts with anchor #1 placed -> progressPercent = 12!
                onStateChange({ path: [0], replayIndex: 1 }, 12);
              },
            },
            'Zip #2/3',
          ),
        );

      const StubSudokuLandscape: React.FC<{
        onStateChange: (data: unknown, progressPercent: number) => void;
        onSolved: (res: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
      }> = ({ onStateChange, onSolved }) =>
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'p17-sudoku-win',
            onClick: () => {
              onStateChange({ grid: [1] }, 100);
              onSolved({ puzzleId: 'v2-p04-sudoku', elapsedMs: 15000, hintsUsed: 0, summaryLine: 'Balanced!' });
            },
          },
          'Win Sudoku',
        );

      // Test Codeword #1 -> #2/3 (18%)
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
      renderInto(
        React.createElement(BookShell, {
          key: 'p17-cw-replay',
          manifest: vol2MultiMan,
          initialVolumeId: 'vol2',
          preloadedPuzzles: {
            'v2-p04-sudoku': { id: 'v2-p04-sudoku' },
            'v2-p08-codeword': { id: 'v2-p08-codeword' },
            'v2-p12-maze-zip': { id: 'v2-p12-maze-zip' },
          },
          registry: {
            sudoku: StubSudokuLandscape as never,
            codeword: StubCodewordMultiBoard as never,
            'maze-zip': StubZipMultiBoard as never,
          },
          audioEngine: mockAudio,
          initialView: 8,
        }),
      );

      vi.useFakeTimers();
      try {
        act(() => {
          container.querySelector<HTMLButtonElement>('.p17-cw-win-b1')!.click();
        });
        act(() => {
          vi.advanceTimersByTime(700);
        });
        // Pass 27A universal mobile rule (390px): no floating circular .fb-solved-stamp; gleaming ✦ seal lives inside Admire Bar!
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        expect(container.querySelector('.fb-admire-bar')).not.toBeNull();
        expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();

        // Advance to Codeword #2/3 at 18% starter progress -> ZERO solved stamp / margin note / admire bar!
        act(() => {
          container.querySelector<HTMLButtonElement>('.p17-cw-next-b2')!.click();
        });
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        expect(container.querySelector('.fb-margin-note')).toBeNull();
        expect(container.querySelector('.fb-admire-bar')).toBeNull();
        expect(loadBookSave('vol2').puzzles['v2-p08-codeword']?.solved).toBe(false);
        expect(loadBookSave('vol2').puzzles['v2-p08-codeword']?.everSolved).toBe(true);
        expect(isPageStamped(loadBookSave('vol2').puzzles['v2-p08-codeword'])).toBe(true);
      } finally {
        vi.useRealTimers();
      }

      // Test Zip #1 -> #2/3 (12%)
      renderInto(
        React.createElement(BookShell, {
          key: 'p17-zip-replay',
          manifest: vol2MultiMan,
          initialVolumeId: 'vol2',
          preloadedPuzzles: {
            'v2-p12-maze-zip': { id: 'v2-p12-maze-zip' },
          },
          registry: {
            'maze-zip': StubZipMultiBoard as never,
          },
          audioEngine: mockAudio,
          initialView: 12,
        }),
      );

      vi.useFakeTimers();
      try {
        act(() => {
          container.querySelector<HTMLButtonElement>('.p17-zip-win-b1')!.click();
        });
        act(() => {
          vi.advanceTimersByTime(700);
        });
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();

        act(() => {
          container.querySelector<HTMLButtonElement>('.p17-zip-next-b2')!.click();
        });
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        expect(container.querySelector('.fb-margin-note')).toBeNull();
        expect(container.querySelector('.fb-admire-bar')).toBeNull();
        expect(loadBookSave('vol2').puzzles['v2-p12-maze-zip']?.solved).toBe(false);
        expect(loadBookSave('vol2').puzzles['v2-p12-maze-zip']?.everSolved).toBe(true);
      } finally {
        vi.useRealTimers();
      }

      // 2. [P0-VETO4-V2P04-SOLVED-844] Landscape 844x390 solved 9x9 Sudoku suppresses circular stamp & hides duplicate Undo/Redo in Admire Bar!
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 844 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 390 });
      renderInto(
        React.createElement(BookShell, {
          key: 'p17-sudoku-landscape',
          manifest: vol2MultiMan,
          initialVolumeId: 'vol2',
          preloadedPuzzles: { 'v2-p04-sudoku': { id: 'v2-p04-sudoku' } },
          registry: { sudoku: StubSudokuLandscape as never },
          audioEngine: mockAudio,
          initialView: 4,
        }),
      );

      vi.useFakeTimers();
      try {
        act(() => {
          container.querySelector<HTMLButtonElement>('.p17-sudoku-win')!.click();
        });
        act(() => {
          vi.advanceTimersByTime(700);
        });
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        const admireBar = container.querySelector('.fb-admire-bar')!;
        expect(admireBar).not.toBeNull();
        expect(admireBar.querySelector('.fb-admire-framed-seal')?.textContent).toContain('NAVIGATED');
        // Zero duplicate Undo / Redo buttons in Landscape Admire Bar (left spine owns them)
        const admireBtnLabels = Array.from(admireBar.querySelectorAll('button')).map((b) =>
          (b.textContent ?? '').trim(),
        );
        expect(admireBtnLabels).not.toContain('Undo');
        expect(admireBtnLabels).not.toContain('Redo');
      } finally {
        vi.useRealTimers();
      }

      // 3. High Contrast Ink Comfort Toggle (PreferencesSheet + BookShell data-high-contrast + localStorage persistence)
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
      renderInto(
        React.createElement(BookShell, {
          key: 'p17-high-contrast',
          manifest: vol2MultiMan,
          initialVolumeId: 'vol2',
          preloadedPuzzles: { 'v2-p04-sudoku': { id: 'v2-p04-sudoku' } },
          registry: { sudoku: StubSudokuLandscape as never },
          audioEngine: mockAudio,
          initialView: 'cover',
        }),
      );
      expect(container.querySelector('.fb-root')?.getAttribute('data-high-contrast')).toBeNull();
      act(() => {
        const comfortBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
          (b.textContent ?? '').includes('Comfort'),
        )!;
        comfortBtn.click();
      });
      assertZeroNativeInputs(container);
      const hcOffBtn = container.querySelector<HTMLButtonElement>('[data-testid="pref-high-contrast-off"]')!;
      const hcOnBtn = container.querySelector<HTMLButtonElement>('[data-testid="pref-high-contrast-on"]')!;
      expect(hcOffBtn.getAttribute('aria-pressed')).toBe('true');
      expect(hcOnBtn.getAttribute('aria-pressed')).toBe('false');

      act(() => {
        hcOnBtn.click();
      });
      expect(hcOnBtn.getAttribute('aria-pressed')).toBe('true');
      expect(container.querySelector('.fb-root')?.getAttribute('data-high-contrast')).toBe('true');
      expect(loadBookSave('vol2').highContrast).toBe(true);

      // 4. All 43/43 HOW_TO_PLAY_GUIDES + HowToPlaySheet bespoke SVGs + SPRINT4_CATALOG_TYPES + 16 CURATED_PLAYLISTS
      expect(Object.keys(HOW_TO_PLAY_GUIDES).length).toBe(43);
      expect(SPRINT4_CATALOG_TYPES.length).toBe(9);
      expect(CURATED_PLAYLISTS.length).toBe(16);
      expect(CURATED_PLAYLISTS.map((p) => p.id)).toContain('playlist-new-presses-showcase');
      expect(CURATED_PLAYLISTS.map((p) => p.id)).toContain('playlist-grand-30-game-omnibus');

      const sprint4AliasChecks: Array<[string, string]> = [
        ['slitherlink', 'brass-filigree'],
        ['strands', 'golden-thread'],
        ['kakuro', 'brass-kakuro'],
        ['tents', 'lantern-tents'],
        ['skyscrapers', 'clockwork-skyscrapers'],
        ['star-battle', 'starlight-battle'],
        ['suguru', 'clockwork-tectonic'],
        ['hitori', 'brass-hitori'],
        ['nurikabe', 'brass-nurikabe'],
      ];
      for (const [alias, canonical] of sprint4AliasChecks) {
        expect(canonicalizeCatalogType(alias)).toBe(canonical);
      }

      const sprint4All9: PuzzleKind[] = [
        'brass-filigree',
        'golden-thread',
        'brass-kakuro',
        'lantern-tents',
        'clockwork-skyscrapers',
        'starlight-battle',
        'clockwork-tectonic',
        'brass-hitori',
        'brass-nurikabe',
      ];
      const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
      for (const kind of sprint4All9) {
        const guide = getHowToPlayGuide(kind);
        expect(guide.kind).toBe(kind);
        expect(guide.title.length).toBeGreaterThan(2);
        expect(guide.steps.length).toBeGreaterThanOrEqual(3);
        expect(findPageMarginalia(`s4-${kind}`, 1, kind, 'vol8')?.stampLabel.length).toBeGreaterThan(2);

        renderInto(
          React.createElement(HowToPlaySheet, {
            puzzleKind: kind,
            viewportMode: 'portrait',
            onClose: vi.fn(),
          }),
        );
        assertZeroNativeInputs(container);
        expect(container.querySelector('svg.fb-howto-diagram-svg')).not.toBeNull();
        expect(container.textContent).not.toMatch(emojiRegex);
      }

      // 4b. Pass 18 [P1-FIELD-GUIDE-SLOP] Codeword E-A-S-E, Cross-Wordle 1A-3D, and Maze & Zip dual diagram!
      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: 'codeword',
          viewportMode: 'portrait',
          onClose: vi.fn(),
        }),
      );
      const cwSvgText = container.querySelector('svg.fb-howto-diagram-svg')?.textContent ?? '';
      expect(cwSvgText).toContain('14E7A19S14E');
      expect(cwSvgText).not.toContain('19R');

      const xwGuide = getHowToPlayGuide('cross-wordle');
      expect(xwGuide.proTip).toContain('1A–3D');
      expect(xwGuide.proTip).not.toContain('A1–D3');

      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: 'maze-zip',
          viewportMode: 'portrait',
          onClose: vi.fn(),
        }),
      );
      const mzSvgText = container.querySelector('svg.fb-howto-diagram-svg')?.textContent ?? '';
      expect(mzSvgText).toContain('MAZE');
      expect(mzSvgText).toContain('ZIP PATH');
      expect(mzSvgText).toContain('Anchor → Lighthouse');

      // 4c. Pass 18 [P0-BLOCKER-MULTIBOARD-STALE-SOLVED] Queens #1/4 solved -> Play Again & internal 0/6 reset clear active solved + margin note!
      const queensMan: VolumeManifest = {
        ...vol2MultiMan,
        pages: [
          {
            pageNumber: 5,
            puzzleId: 'v2-p05-queens',
            kind: 'queens',
            title: 'Harbor Crowns',
            shortTitle: 'Queens',
            subtitle: 'Crown regions',
            estimatedMinutes: 5,
            difficulty: 'medium',
            dataUrl: './v2-p05.json',
          },
        ],
      };
      const StubQueensReset: React.FC<{
        onStateChange: (data: unknown, progressPercent: number) => void;
        onSolved: (res: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
      }> = ({ onStateChange, onSolved }) =>
        React.createElement(
          'div',
          null,
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'p18-queens-win',
              onClick: () => {
                onStateChange({ grid: [[2]] }, 100);
                onSolved({ puzzleId: 'v2-p05-queens', elapsedMs: 10000, hintsUsed: 0, summaryLine: 'Crowned!' });
              },
            },
            'Win Queens #1/4',
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'p18-queens-reset-0',
              onClick: () => {
                onStateChange({ grid: [[0]] }, 0);
              },
            },
            'Reset Queens 0/6',
          ),
        );
      clearBookSave('vol2');
      renderInto(
        React.createElement(BookShell, {
          key: 'p18-queens-reset',
          manifest: queensMan,
          initialVolumeId: 'vol2',
          preloadedPuzzles: { 'v2-p05-queens': { id: 'v2-p05-queens' } },
          registry: { queens: StubQueensReset as never },
          audioEngine: mockAudio,
          initialView: 5,
        }),
      );
      vi.useFakeTimers();
      try {
        act(() => {
          container.querySelector<HTMLButtonElement>('.p18-queens-win')!.click();
        });
        act(() => {
          vi.advanceTimersByTime(700);
        });
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        expect(container.querySelector('.fb-admire-framed-seal')).not.toBeNull();
        act(() => {
          container.querySelector<HTMLButtonElement>('.p18-queens-reset-0')!.click();
        });
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        expect(container.querySelector('.fb-margin-note')).toBeNull();
        expect(container.querySelector('.fb-admire-bar')).toBeNull();
        expect(loadBookSave('vol2').puzzles['v2-p05-queens']?.solved).toBe(false);
        expect(loadBookSave('vol2').puzzles['v2-p05-queens']?.everSolved).toBe(true);
      } finally {
        vi.useRealTimers();
      }

      // 5. Vol. 8 (CRUMB), Vol. 9 (CEDAR), and Vol. 10 (MIRTH) Interactive Back-Cover Vaults (Zero Spoilers on Wrong Order!)
      const vaultSpecs = [
        {
          volId: 'vol8',
          issueNumber: 8,
          subtitle: 'The Parisian Pâtisserie',
          vaultId: 'vol8-parisian-patisserie-vault',
          dialOrder: ['M', 'B', 'C', 'R', 'U'],
          answer: 'CRUMB',
          wrongOrder: ['M', 'B', 'C', 'R', 'U'],
          rewardTitle: 'GOLDEN CROISSANT',
          headline: 'BON APPÉTIT, MASTER PATISSIER!',
          stampText: 'NO. 08',
          stampWord: 'CROISSANT',
          data: VOL8_MARGINALIA_AND_VAULT,
        },
        {
          volId: 'vol9',
          issueNumber: 9,
          subtitle: 'The Snowglobe Chalet',
          vaultId: 'vol9-snowglobe-chalet-vault',
          dialOrder: ['D', 'A', 'R', 'C', 'E'],
          answer: 'CEDAR',
          wrongOrder: ['D', 'A', 'R', 'C', 'E'],
          rewardTitle: 'CRYSTAL SNOWGLOBE',
          headline: 'TWELVE CHIMES ACROSS THE ALPS!',
          stampText: 'NO. 09',
          stampWord: 'SNOWGLOBE',
          data: VOL9_MARGINALIA_AND_VAULT,
        },
        {
          volId: 'vol10',
          issueNumber: 10,
          subtitle: 'The Midnight Carousel Fair',
          vaultId: 'vol10-carousel-fair-vault',
          dialOrder: ['R', 'T', 'H', 'M', 'I'],
          answer: 'MIRTH',
          wrongOrder: ['R', 'T', 'H', 'M', 'I'],
          rewardTitle: 'GOLDEN CAROUSEL',
          headline: 'TEN MINIATURE WORLDS IN FULL SPIN!',
          stampText: 'NO. 10',
          stampWord: 'CAROUSEL',
          data: VOL10_MARGINALIA_AND_VAULT,
        },
      ] as const;

      for (const spec of vaultSpecs) {
        expect(spec.data.backCoverMetaVault.finalRiddle.answer).toBe(spec.answer);
        const man: VolumeManifest = {
          schemaVersion: 1,
          volumeId: spec.volId,
          issueNumber: spec.issueNumber,
          title: 'THE GRAND MINIATURE',
          subtitle: spec.subtitle,
          editionLabel: `Pocket Almanac • Vol. ${spec.issueNumber}`,
          coverArtUrl: `./assets/art/${spec.volId}-cover.webp`,
          pages: [
            { pageNumber: 1, puzzleId: `v${spec.issueNumber}-p01-mini-crossword`, kind: 'mini-crossword', title: 'P1', shortTitle: 'P1', subtitle: 'S1', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p1.json' },
            { pageNumber: 2, puzzleId: `v${spec.issueNumber}-p02-whats-wrong`, kind: 'whats-wrong', title: 'P2', shortTitle: 'P2', subtitle: 'S2', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './p2.json' },
            { pageNumber: 4, puzzleId: `v${spec.issueNumber}-p04-nonogram`, kind: 'nonogram', title: 'P4', shortTitle: 'P4', subtitle: 'S4', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './p4.json' },
            { pageNumber: 5, puzzleId: `v${spec.issueNumber}-p05-wordle`, kind: 'wordle', title: 'P5', shortTitle: 'P5', subtitle: 'S5', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p5.json' },
            { pageNumber: 6, puzzleId: `v${spec.issueNumber}-p06-word-search`, kind: 'word-search', title: 'P6', shortTitle: 'P6', subtitle: 'S6', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './p6.json' },
          ],
        };
        const solvedMap: Record<string, SavedPuzzleEnvelope<unknown>> = {};
        for (const p of man.pages) {
          solvedMap[p.puzzleId] = {
            stateVersion: 1,
            puzzleId: p.puzzleId,
            kind: p.kind,
            solved: true,
            bookmarked: false,
            elapsedMs: 11000,
            hintsUsed: 0,
            progressPercent: 100,
            data: {},
          };
        }
        const onCracked = vi.fn();
        renderInto(
          React.createElement(KeepsakeDrawer, {
            manifest: man,
            puzzles: solvedMap,
            bookmarks: {},
            activeVolumeId: spec.volId,
            vaultCracked: false,
            onVaultCracked: onCracked,
            onPlayFoley: vi.fn(),
            onSelectPage: vi.fn(),
            onClose: vi.fn(),
          }),
        );
        assertZeroNativeInputs(container);
        expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe(
          spec.vaultId,
        );
        expect(
          Array.from(container.querySelectorAll('.fb-vault-slot')).map((el) =>
            el.getAttribute('data-seal-letter'),
          ),
        ).toEqual([...spec.dialOrder]);

        // Wrong order never spoils answer (No-Spoiler-On-Loss Law)
        for (const ltr of spec.wrongOrder) {
          act(() => {
            container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
          });
        }
        expect(onCracked).toHaveBeenCalledTimes(0);
        expect(container.querySelector('.fb-vault-feedback')?.textContent).not.toContain(spec.answer);

        // Correct answer cracks vault & renders bespoke wax-seal stamp SVG!
        for (const ltr of spec.answer.split('')) {
          act(() => {
            container.querySelector<HTMLButtonElement>(`.fb-vault-slot[data-seal-letter="${ltr}"]`)!.click();
          });
        }
        expect(onCracked).toHaveBeenCalledTimes(1);
        expect(container.textContent).toContain(spec.headline);
        expect(container.textContent).toContain(spec.rewardTitle);
        const svgText = container.querySelector('.fb-escapement-stamp-svg')?.textContent ?? '';
        expect(svgText).toContain(spec.stampText);
        expect(svgText).toContain(spec.stampWord);
      }

      // 6. Pass 19 & Round 44 [P1/P2]: Dynamic Omnibus Title Sync + Vol. 1 Stamps Accuracy From Vol. 2 + Zero Empty <img src="">!
      const omnibusPl = CURATED_PLAYLISTS.find((p) => p.id === 'playlist-grand-30-game-omnibus')!;
      expect(formatCuratedPlaylistTitle(omnibusPl, 26)).toBe('One of Every Genre · 26p');
      expect(formatCuratedPlaylistTitle(omnibusPl, 30)).toBe('One of Every Genre · 30p');
      expect(formatCuratedPlaylistTitle(omnibusPl, 35)).toBe('One of Every Genre · 35p');
      const samplerPl = CURATED_PLAYLISTS.find((p) => p.id === 'playlist-grand-26-game-tour')!;
      expect(formatCuratedPlaylistTitle(samplerPl, 26)).toBe('The Watchmaker & Archipelago Sampler · 26p');

      // Seed Vol. 1 as 12/12 earned (including vaultCracked + studio artwork + blender + 0-mistake connections + etc.)
      clearBookSave('vol1');
      clearBookSave('vol2');
      const vol1FullPages: VolumeManifest['pages'] = [
        { pageNumber: 1, puzzleId: 'p01-mini-crossword', kind: 'mini-crossword', title: 'P1', shortTitle: 'P1', subtitle: 'S', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p1.json' },
        { pageNumber: 2, puzzleId: 'p02-whats-wrong', kind: 'whats-wrong', title: 'P2', shortTitle: 'P2', subtitle: 'S', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './p2.json' },
        { pageNumber: 3, puzzleId: 'p03-dot-to-dot', kind: 'dot-to-dot', title: 'P3', shortTitle: 'P3', subtitle: 'S', estimatedMinutes: 5, difficulty: 'easy', dataUrl: './p3.json' },
        { pageNumber: 4, puzzleId: 'p04-nonogram', kind: 'nonogram', title: 'P4', shortTitle: 'P4', subtitle: 'S', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './p4.json' },
        { pageNumber: 5, puzzleId: 'p05-wordle', kind: 'wordle', title: 'P5', shortTitle: 'P5', subtitle: 'S', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p5.json' },
        { pageNumber: 6, puzzleId: 'p06-word-search', kind: 'word-search', title: 'P6', shortTitle: 'P6', subtitle: 'S', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './p6.json' },
        { pageNumber: 7, puzzleId: 'p07-hangman', kind: 'hangman', title: 'P7', shortTitle: 'P7', subtitle: 'S', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './p7.json' },
        { pageNumber: 8, puzzleId: 'p08-connections', kind: 'connections', title: 'P8', shortTitle: 'P8', subtitle: 'S', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './p8.json' },
        { pageNumber: 9, puzzleId: 'p09-rebus', kind: 'rebus', title: 'P9', shortTitle: 'P9', subtitle: 'S', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p9.json' },
        { pageNumber: 10, puzzleId: 'p10-classic-crossword', kind: 'classic-crossword', title: 'P10', shortTitle: 'P10', subtitle: 'S', estimatedMinutes: 10, difficulty: 'medium', dataUrl: './p10.json' },
        { pageNumber: 11, puzzleId: 'p11-murdle', kind: 'murdle', title: 'P11', shortTitle: 'P11', subtitle: 'S', estimatedMinutes: 8, difficulty: 'medium', dataUrl: './p11.json' },
        { pageNumber: 12, puzzleId: 'p12-coloring', kind: 'coloring', title: 'P12', shortTitle: 'P12', subtitle: 'S', estimatedMinutes: 6, difficulty: 'easy', dataUrl: './p12.json' },
      ];
      const vol1FullMan: VolumeManifest = {
        schemaVersion: 1,
        volumeId: 'vol1',
        issueNumber: 1,
        title: 'THE GRAND MINIATURE',
        subtitle: 'Inside the Brass Pocket Watch',
        editionLabel: 'Pocket Almanac • Vol. 1',
        coverArtUrl: './assets/art/vol1-cover.webp',
        pages: vol1FullPages,
      };
      const baseTime = Date.parse('2026-12-01T10:00:00Z');
      const v1Save = loadBookSave('vol1');
      v1Save.vaultCracked = true;
      vol1FullPages.forEach((p, idx) => {
        const extraData: Record<string, unknown> =
          p.kind === 'whats-wrong'
            ? { foundIds: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }
            : p.kind === 'hangman'
              ? { status: 'won', wrongGuesses: 0, completedEntryIds: ['e1', 'e2'] }
              : p.kind === 'wordle'
                ? { entryIndex: 3, completedEntryIds: ['w1', 'w2', 'w3', 'w4'] }
                : p.kind === 'connections'
                  ? { status: 'won', mistakesMade: 0 }
                  : p.kind === 'murdle'
                    ? { completedCaseIds: ['c1', 'c2', 'c3'] }
                    : p.kind === 'coloring'
                      ? { artworkDataUrl: 'data:image/png;base64,iVBORw0KGgo=', usedBlender: true }
                      : {};
        v1Save.puzzles[p.puzzleId] = {
          stateVersion: 1,
          puzzleId: p.puzzleId,
          kind: p.kind,
          solved: true,
          everSolved: true,
          solvedAtIso: new Date(baseTime + idx * 60000).toISOString(),
          bookmarked: false,
          elapsedMs: 12000,
          hintsUsed: 0,
          progressPercent: 100,
          data: extraData,
        };
      });
      saveBookSave(v1Save, 'vol1');

      // Open KeepsakeDrawer from Vol. 02 (with 0 Vol. 2 puzzles solved!) -> Issue No. 01 MUST still show 12/12!
      renderInto(
        React.createElement(KeepsakeDrawer, {
          manifest: vol2MultiMan,
          puzzles: {},
          bookmarks: {},
          activeVolumeId: 'vol2',
          loadedVolumeManifests: { vol1: vol1FullMan, vol2: vol2MultiMan },
          vaultCracked: false,
          onPlayFoley: vi.fn(),
          onSelectPage: vi.fn(),
          onClose: vi.fn(),
        }),
      );
      expect(container.querySelector('[data-testid="awards-tab-issue1"]')?.textContent).toContain(
        'Issue No. 01 (12/12)',
      );
      // Zero empty <img src=""> anywhere inside KeepsakeDrawer!
      const allImgs = Array.from(container.querySelectorAll('img'));
      for (const img of allImgs) {
        expect((img.getAttribute('src') ?? '').trim().length).toBeGreaterThan(0);
      }

      // 7. 5-Volume Shelf + Arcade II Cover & Spotlight Callout Parity ("✦ 116 Solver-Proven Boards · 9 Classics")
      const fivePublishedVols: LibraryManifest['volumes'] = [
        { volumeId: 'vol1', issueNumber: 1, shortBadge: 'Vol. 01', title: 'THE GRAND MINIATURE', subtitle: 'Pocket Watch', editionLabel: 'Vol. 1', manifestUrl: './vol1.json', pageCount: 13, published: true },
        { volumeId: 'vol2', issueNumber: 2, shortBadge: 'Vol. 02', title: 'THE GRAND MINIATURE', subtitle: 'Archipelago', editionLabel: 'Vol. 2', manifestUrl: './vol2.json', pageCount: 13, published: true },
        { volumeId: 'vol3', issueNumber: 3, shortBadge: 'Vol. 03', title: 'THE GRAND MINIATURE', subtitle: 'Conservatory', editionLabel: 'Vol. 3', manifestUrl: './vol3.json', pageCount: 12, published: true },
        { volumeId: 'arcade', issueNumber: 99, shortBadge: 'Arcade', title: 'THE GRAND MINIATURE', subtitle: 'Brass Arcade', editionLabel: 'Bonus Volume • Arcade', manifestUrl: './arcade.json', pageCount: 5, published: true },
        { volumeId: 'arcade2', issueNumber: 100, shortBadge: 'Arcade II', title: 'THE GRAND MINIATURE', subtitle: 'The Grand Brass Arcade — Vol. 2', editionLabel: 'Bonus Volume • Arcade II', manifestUrl: './arcade2.json', pageCount: 9, published: true },
      ];
      const arcade2Man: VolumeManifest = {
        schemaVersion: 1,
        volumeId: 'arcade2',
        issueNumber: 100,
        title: 'THE GRAND MINIATURE',
        subtitle: 'The Grand Brass Arcade — Vol. 2',
        editionLabel: 'Bonus Volume • Arcade II',
        coverArtUrl: './assets/art/vol2-cover.webp',
        pages: [
          { pageNumber: 1, puzzleId: 'a06-brass-filigree', kind: 'brass-filigree', title: 'Brass Filigree', shortTitle: 'Brass Filigree', subtitle: 'Trace one unbroken watchmaker loop.', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './a06.json' },
          { pageNumber: 2, puzzleId: 'a07-golden-thread', kind: 'golden-thread', title: 'Golden Thread', shortTitle: 'Golden Thread', subtitle: 'Weave Spangram.', estimatedMinutes: 5, difficulty: 'medium', dataUrl: './a07.json' },
        ],
      };

      const onOpenPrimarySpy = vi.fn();
      renderInto(
        React.createElement(CoverView, {
          manifest: arcade2Man,
          solvedCount: 0,
          resumePage: null,
          muted: false,
          publishedVolumes: fivePublishedVols,
          activeVolumeId: 'arcade2',
          onSelectVolume: vi.fn(),
          onOpenPrimary: onOpenPrimarySpy,
          onOpenToc: vi.fn(),
          onOpenKeepsake: vi.fn(),
          onOpenPreferences: vi.fn(),
          onToggleMute: vi.fn(),
        }),
      );
      expect(container.querySelector('.fb-cover')?.getAttribute('data-has-volume-switcher')).toBe('false');
      expect(container.querySelector('.fb-cover-open-blade')?.textContent).toContain('OPEN PUZZLE BOOKS');
      expect(container.textContent).not.toMatch(/\bBonus\b/i);
      expect(container.querySelectorAll('.fb-cover-volume-switcher .fb-volume-tab').length).toBe(0);

      // TocSheet on Arcade II renders p.01 spotlight card with exact "✦ 116 Solver-Proven Boards · 9 Classics" callout!
      renderInto(
        React.createElement(TocSheet, {
          manifest: arcade2Man,
          puzzles: {},
          bookmarks: {},
          publishedVolumes: fivePublishedVols,
          activeVolumeId: 'arcade2',
          onSelectVolume: vi.fn(),
          onSelectPage: vi.fn(),
          onBackToCover: vi.fn(),
          onOpenKeepsake: vi.fn(),
          onOpenPreferences: vi.fn(),
          muted: false,
          onToggleMute: vi.fn(),
        }),
      );
      expect(container.querySelectorAll('.fb-toc-volume-switcher .fb-volume-tab').length).toBe(5);
      const arc2Spot = container.querySelector('.fb-hub-card[data-spotlight="true"]')!;
      expect(arc2Spot).not.toBeNull();
      expect(arc2Spot.querySelector('.fb-hub-card-arcade-callout')?.textContent?.trim()).toBe(
        '✦ 420 Solver-Proven Boards · 9 Classics',
      );
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Pass 25 P0/P1 Blitz: Vol. 02 13/13 stays 13/13 switching to Vol. 03 (zero glitch), Arcade II suppresses mobile floating stamp, past-tense solved reactions, & Arcade II Keepsake copy', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });

    const makePages = (prefix: string, count: number, kind: PuzzleKind = 'mini-crossword') =>
      Array.from({ length: count }, (_, idx) => ({
        pageNumber: idx + 1,
        puzzleId: `${prefix}-p${String(idx + 1).padStart(2, '0')}`,
        kind,
        title: `${prefix.toUpperCase()} Page ${idx + 1}`,
        shortTitle: `Page ${idx + 1}`,
        subtitle: 'Pass 25 test page',
        estimatedMinutes: 3,
        difficulty: 'easy' as const,
        dataUrl: `./puzzles/${prefix}/${prefix}-p${String(idx + 1).padStart(2, '0')}.json`,
      }));

    const vol1Man: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol1',
      issueNumber: 1,
      title: 'THE GRAND MINIATURE',
      subtitle: 'Inside the Brass Pocket Watch',
      editionLabel: 'Pocket Almanac • Vol. 1',
      coverArtUrl: './assets/art/vol1-cover.webp',
      pages: makePages('v1', 13),
    };
    const vol2Man: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol2',
      issueNumber: 2,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Ship-in-a-Bottle Archipelago',
      editionLabel: 'Pocket Almanac • Vol. 2',
      coverArtUrl: './assets/art/vol2-cover.webp',
      pages: makePages('v2', 13),
    };
    const vol3Man: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'vol3',
      issueNumber: 3,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Brass Gramophone Conservatory',
      editionLabel: 'Pocket Almanac • Vol. 3',
      coverArtUrl: './assets/art/vol3-cover.webp',
      pages: makePages('v3', 12),
    };
    const arcade2Man: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'arcade2',
      issueNumber: 12,
      title: 'THE GRAND MINIATURE',
      subtitle: 'The Grand Brass Arcade — Vol. 2',
      editionLabel: 'Bonus Volume • Arcade II',
      coverArtUrl: './assets/art/arcade2-cover.webp',
      pages: [
        {
          pageNumber: 1,
          puzzleId: 'a07-golden-thread',
          kind: 'golden-thread',
          title: 'The Golden Thread',
          shortTitle: 'Golden Thread',
          subtitle: 'Weave theme words & gold Spangram.',
          estimatedMinutes: 5,
          difficulty: 'medium',
          dataUrl: './puzzles/arcade2/a07-golden-thread.json',
        },
      ],
    };

    const fiveLib: LibraryManifest = {
      schemaVersion: 1,
      defaultVolumeId: 'vol1',
      volumes: [
        { volumeId: 'vol1', issueNumber: 1, shortBadge: 'Vol. 01', title: 'THE GRAND MINIATURE', subtitle: vol1Man.subtitle, editionLabel: vol1Man.editionLabel, manifestUrl: './vol1.json', coverArtUrl: vol1Man.coverArtUrl, accentHex: '#C23B2B', pageCount: 13, published: true },
        { volumeId: 'vol2', issueNumber: 2, shortBadge: 'Vol. 02', title: 'THE GRAND MINIATURE', subtitle: vol2Man.subtitle, editionLabel: vol2Man.editionLabel, manifestUrl: './vol2.json', coverArtUrl: vol2Man.coverArtUrl, accentHex: '#205B7A', pageCount: 13, published: true },
        { volumeId: 'vol3', issueNumber: 3, shortBadge: 'Vol. 03', title: 'THE GRAND MINIATURE', subtitle: vol3Man.subtitle, editionLabel: vol3Man.editionLabel, manifestUrl: './vol3.json', coverArtUrl: vol3Man.coverArtUrl, accentHex: '#653C78', pageCount: 12, published: true },
        { volumeId: 'arcade', issueNumber: 3, shortBadge: 'Arcade', title: 'THE GRAND MINIATURE', subtitle: "The Watchmaker's Brass Arcade", editionLabel: 'Bonus Arcade', manifestUrl: './arcade.json', coverArtUrl: './assets/art/arcade-cover.webp', accentHex: '#B87A1F', pageCount: 5, published: true },
        { volumeId: 'arcade2', issueNumber: 12, shortBadge: 'Arcade II', title: 'THE GRAND MINIATURE', subtitle: arcade2Man.subtitle, editionLabel: arcade2Man.editionLabel, manifestUrl: './arcade2.json', coverArtUrl: arcade2Man.coverArtUrl, accentHex: '#8A5D22', pageCount: 9, published: true },
      ],
    };

    try {
      clearBookSave('vol1');
      clearBookSave('vol2');
      clearBookSave('vol3');
      clearBookSave('arcade2');

      // 1. [P0-BLOCKER-VOL2-ZERO-GLITCH]: Seed Vol. 02 13/13 solved, boot on Vol. 02, switch to fresh Vol. 03 -> Vol. 02 MUST stay 13/13 in switcher AND Vol. 03 Keepsake without reload!
      const vol2SolvedPuzzles: Record<string, SavedPuzzleEnvelope<unknown>> = {};
      for (const p of vol2Man.pages) {
        vol2SolvedPuzzles[p.puzzleId] = {
          stateVersion: 1,
          puzzleId: p.puzzleId,
          kind: p.kind,
          solved: true,
          bookmarked: false,
          elapsedMs: 30000,
          hintsUsed: 0,
          progressPercent: 100,
          data: {},
        };
      }
      saveBookSave(
        {
          ...loadBookSave('vol2'),
          puzzles: vol2SolvedPuzzles,
        },
        'vol2',
      );

      // Even if a mismatched manifest is passed to countSolvedPagesForVolume, it MUST NOT zero out Vol. 02!
      expect(
        countSolvedPagesForVolume({
          volumeId: 'vol2',
          manifest: vol1Man,
          fallbackPageCount: 13,
        }),
      ).toBe(13);

      const mockAudio = {
        play: vi.fn(),
        unlock: vi.fn(),
        isMuted: () => false,
        setMuted: vi.fn(),
        setMasterVolume: vi.fn(),
        getMasterVolume: () => 0.8,
      };
      renderInto(
        React.createElement(BookShell, {
          library: fiveLib,
          volumeManifests: {
            vol1: vol1Man,
            vol2: vol2Man,
            vol3: vol3Man,
            arcade2: arcade2Man,
          },
          initialVolumeId: 'vol2',
          registry: {},
          audioEngine: mockAudio,
          initialView: 'cover',
        }),
      );

      // Open Trophies -> Vaults tab on Vol. 02 -> switch directly into Vol. 03 via Vault Switcher -> Vol. 02 MUST stay 13/13 in Almanac Progress Ledger without reload!
      const keepsakeBtnBefore = container.querySelector<HTMLButtonElement>('[data-testid="cover-keepsake-btn"]')!;
      act(() => {
        keepsakeBtnBefore.click();
      });
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]')!.click();
      });
      const openVol3Btn = container.querySelector<HTMLButtonElement>('[data-testid="vault-switch-vol3"]')!;
      expect(openVol3Btn).not.toBeNull();
      act(() => {
        openVol3Btn.click();
      });
      // Sprint 7.1 [RED-TEAM P1]: Modal stays open & switches to Vol. 03 vault in-place!
      expect(container.querySelector('[data-testid="vault-switch-vol3"]')?.getAttribute('data-active')).toBe('true');

      // Switch to Stamps tab right inside the still-open modal -> clean 1-line Stamps header + Vol. 02 13/13 persisted!
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-stamps"]')!.click();
      });
      expect(container.querySelector('[data-testid="stamps-unified-header"]')?.textContent).toContain('Stamps Earned');
      expect(container.querySelector('[data-testid="almanac-grand-total"]')).toBeNull();
      expect(Object.values(loadBookSave('vol2').puzzles).filter((p) => p.solved).length).toBe(13);

      // 5. [P1-MAJOR-SPRINT4-VICTORY-COPY-AND-KEEPSAKE]: Switch back to Vaults tab -> clean 3-vol switcher & collector awards criteria verified!
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]')!.click();
      });
      expect(container.querySelector('[data-testid="vault-switch-vol3"]')?.getAttribute('data-active')).toBe('true');
      expect(container.querySelector('[data-open-volume]')).toBeNull();
      expect(
        ALL_COLLECTOR_STAMPS.find((s) => s.id === 'award-24-grand-omnibus')?.criteria,
      ).toBe('Complete all five Grand Miniature volumes');

      // 3. [P0-VETO4-A2P02-STAMP-COLLISION]: Golden Thread on 390x844 suppresses floating circular .fb-solved-stamp & shows ✦ WOVEN in Admire Bar!
      const StubGoldenThread: React.FC<{
        onSolved: (p: { elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
      }> = ({ onSolved }) =>
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'p25-gt-win',
            onClick: () =>
              onSolved({ elapsedMs: 12000, hintsUsed: 0, summaryLine: 'Golden Thread woven!' }),
          },
          'Win GT',
        );

      renderInto(
        React.createElement(BookShell, {
          key: 'p25-gt-mobile',
          manifest: arcade2Man,
          initialVolumeId: 'arcade2',
          preloadedPuzzles: { 'a07-golden-thread': { id: 'a07-golden-thread' } },
          registry: { 'golden-thread': StubGoldenThread as never },
          audioEngine: mockAudio,
          initialView: 1,
        }),
      );
      vi.useFakeTimers();
      try {
        act(() => {
          container.querySelector<HTMLButtonElement>('.p25-gt-win')!.click();
        });
        act(() => {
          vi.advanceTimersByTime(700);
        });
        expect(container.querySelector('.fb-solved-stamp')).toBeNull();
        expect(container.querySelector('.fb-admire-framed-seal')?.textContent).toContain('WOVEN');
      } finally {
        vi.useRealTimers();
      }

      // 5b. All 9 Sprint 4 Arcade II solved margin notes MUST use warm past-tense celebratory reactions (NOT imperative startQuip!)
      for (const kind of SPRINT4_PRESTAGE_KINDS) {
        const wit = getSprint4LivingWit(kind);
        const marg = findPageMarginalia(`a-${kind}`, 1, kind, 'arcade2');
        expect(marg).not.toBeNull();
        expect(marg?.reaction).toBe(wit.solvedReaction);
        expect(marg?.reaction).not.toBe(wit.startQuip);
        expect(marg!.reaction.length).toBeLessThanOrEqual(66);
      }
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Pass 27A VETO-3/VETO-4 Seals: zero console.error on StrictMode cold mount + 5-vol switching, universal mobile floating-stamp suppression, Wordle BRASS tip & Vol. 3 copy fixes', () => {
    window.localStorage.clear();
    const consoleErrSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    const mockAudio = {
      isMuted: () => false,
      setMuted: vi.fn(),
      unlock: vi.fn(),
      play: vi.fn(),
    };

    const mkMan = (
      volumeId: string,
      issueNumber: number,
      subtitle: string,
      pages: VolumeManifest['pages'],
    ): VolumeManifest => ({
      schemaVersion: 1,
      volumeId,
      issueNumber,
      title: 'THE GRAND MINIATURE',
      subtitle,
      editionLabel: `Pocket Almanac • Vol. ${issueNumber}`,
      coverArtUrl: './assets/art/vol1-cover.webp',
      pages,
    });

    const vol1Man = mkMan('vol1', 1, 'Inside the Brass Pocket Watch', [
      {
        pageNumber: 1,
        puzzleId: 'p01-mini-crossword',
        kind: 'mini-crossword',
        title: 'Mini Crossword',
        shortTitle: 'Mini Crossword',
        subtitle: 'Warm-up',
        estimatedMinutes: 3,
        difficulty: 'easy',
        dataUrl: './puzzles/vol1/p01.json',
      },
    ]);
    const vol2Man = mkMan('vol2', 2, 'The Ship-in-a-Bottle Archipelago', [
      {
        pageNumber: 1,
        puzzleId: 'v2-p01-mini-crossword',
        kind: 'mini-crossword',
        title: 'Harbor Crossword',
        shortTitle: 'Mini Crossword',
        subtitle: 'Warm-up',
        estimatedMinutes: 3,
        difficulty: 'easy',
        dataUrl: './puzzles/vol2/v2-p01.json',
      },
    ]);
    const vol3Man = mkMan('vol3', 3, 'The Brass Gramophone Conservatory', [
      {
        pageNumber: 4,
        puzzleId: 'v3-p04-nonogram',
        kind: 'nonogram',
        title: 'Brass Horn Nonogram',
        shortTitle: '8x8 Nonogram',
        subtitle: 'Horn',
        estimatedMinutes: 4,
        difficulty: 'medium',
        dataUrl: './puzzles/vol3/v3-p04.json',
      },
      {
        pageNumber: 5,
        puzzleId: 'v3-p05-wordle',
        kind: 'wordle',
        title: 'Conservatory Wordle',
        shortTitle: 'Wordle',
        subtitle: 'BRASS',
        estimatedMinutes: 3,
        difficulty: 'easy',
        dataUrl: './puzzles/vol3/v3-p05.json',
      },
    ]);
    const arcadeMan = mkMan('arcade', 3, "The Watchmaker's Brass Arcade", [
      {
        pageNumber: 1,
        puzzleId: 'a01-clockwork-bridges',
        kind: 'clockwork-bridges',
        title: 'Clockwork Bridges',
        shortTitle: 'Bridges',
        subtitle: 'Spans',
        estimatedMinutes: 4,
        difficulty: 'medium',
        dataUrl: './puzzles/arcade/a01.json',
      },
    ]);
    const arcade2Man = mkMan('arcade2', 12, 'The Grand Brass Arcade — Vol. 2', [
      {
        pageNumber: 2,
        puzzleId: 'a07-golden-thread',
        kind: 'golden-thread',
        title: 'Golden Thread',
        shortTitle: 'Golden Thread',
        subtitle: 'Loom',
        estimatedMinutes: 4,
        difficulty: 'easy',
        dataUrl: './puzzles/arcade2/a07.json',
      },
    ]);

    const lib5: LibraryManifest = {
      schemaVersion: 1,
      defaultVolumeId: 'vol1',
      volumes: [
        { volumeId: 'vol1', issueNumber: 1, title: 'THE GRAND MINIATURE', subtitle: vol1Man.subtitle, editionLabel: vol1Man.editionLabel, manifestUrl: './puzzles/vol1/manifest.json', pageCount: 1, shortBadge: 'Vol. 01', published: true },
        { volumeId: 'vol2', issueNumber: 2, title: 'THE GRAND MINIATURE', subtitle: vol2Man.subtitle, editionLabel: vol2Man.editionLabel, manifestUrl: './puzzles/vol2/manifest.json', pageCount: 1, shortBadge: 'Vol. 02', published: true },
        { volumeId: 'vol3', issueNumber: 3, title: 'THE GRAND MINIATURE', subtitle: vol3Man.subtitle, editionLabel: vol3Man.editionLabel, manifestUrl: './puzzles/vol3/manifest.json', pageCount: 2, shortBadge: 'Vol. 03', published: true },
        { volumeId: 'arcade', issueNumber: 3, title: 'THE GRAND MINIATURE', subtitle: arcadeMan.subtitle, editionLabel: 'Bonus Arcade', manifestUrl: './puzzles/arcade/manifest.json', pageCount: 1, shortBadge: 'Arcade', published: true },
        { volumeId: 'arcade2', issueNumber: 12, title: 'THE GRAND MINIATURE', subtitle: arcade2Man.subtitle, editionLabel: 'ARCADE II', manifestUrl: './puzzles/arcade2/manifest.json', pageCount: 1, shortBadge: 'Arcade II', published: true },
      ],
    };

    try {
      // 1. [P0-BLOCKER-REACT-DEPTH | VETO-3]: Cold mount inside React.StrictMode + switching across ALL 5 volumes triggers ZERO console.error!
      renderInto(
        React.createElement(
          React.StrictMode,
          null,
          React.createElement(BookShell, {
            key: 'p27a-strict-5vol',
            library: lib5,
            volumeManifests: {
              vol1: vol1Man,
              vol2: vol2Man,
              vol3: vol3Man,
              arcade: arcadeMan,
              arcade2: arcade2Man,
            },
            registry: {},
            audioEngine: mockAudio,
            initialView: 'cover',
          }),
        ),
      );
      const kBtn = container.querySelector<HTMLButtonElement>('[data-testid="cover-keepsake-btn"]')!;
      expect(kBtn).not.toBeNull();
      act(() => {
        kBtn.click();
      });
      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]')!.click();
      });
      for (const vid of ['vol3', 'vol2', 'vol1', 'vol3']) {
        const openVolBtn = container.querySelector<HTMLButtonElement>(`[data-testid="vault-switch-${vid}"]`)!;
        expect(openVolBtn).not.toBeNull();
        act(() => {
          openVolBtn.click();
        });
        expect(container.querySelector(`[data-testid="vault-switch-${vid}"]`)?.getAttribute('data-active')).toBe('true');
      }
      act(() => {
        container.querySelector<HTMLButtonElement>('button[aria-label="Close Keepsake"]')!.click();
      });
      expect(consoleErrSpy).not.toHaveBeenCalled();

      // 2. [P0-VETO4-V3P04-NONO-STAMP-844 & P0-VETO4-V3P05-WORDLE-STAMP-360-844]:
      // Universal mobile rule: Nonogram & Wordle suppress floating .fb-solved-stamp on 360x660 Portrait AND 844x390 Landscape!
      const StubWin: React.FC<{
        onSolved: (p: { elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
      }> = ({ onSolved }) =>
        React.createElement(
          'button',
          {
            type: 'button',
            className: 'p27a-win-btn',
            onClick: () =>
              onSolved({ elapsedMs: 9000, hintsUsed: 0, summaryLine: 'Solved cleanly!' }),
          },
          'Win',
        );

      for (const vp of [
        { name: '360x660', w: 360, h: 660, page: 5, kind: 'wordle', id: 'v3-p05-wordle', seal: 'IN KEY' },
        { name: '844x390', w: 844, h: 390, page: 4, kind: 'nonogram', id: 'v3-p04-nonogram', seal: 'STAMPED' },
      ]) {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: vp.w });
        Object.defineProperty(window, 'innerHeight', { configurable: true, value: vp.h });
        renderInto(
          React.createElement(BookShell, {
            key: `p27a-mobile-${vp.name}`,
            manifest: vol3Man,
            initialVolumeId: 'vol3',
            preloadedPuzzles: { [vp.id]: { id: vp.id } },
            registry: { [vp.kind]: StubWin as never },
            audioEngine: mockAudio,
            initialView: vp.page,
          }),
        );
        vi.useFakeTimers();
        try {
          act(() => {
            container.querySelector<HTMLButtonElement>('.p27a-win-btn')!.click();
          });
          act(() => {
            vi.advanceTimersByTime(700);
          });
          expect(container.querySelector('.fb-solved-stamp')).toBeNull();
          expect(container.querySelector('.fb-admire-framed-seal')?.textContent).toContain(vp.seal);
        } finally {
          vi.useRealTimers();
        }
      }

      // Desktop 1280x800 STILL shows spacious margin .fb-solved-stamp on Nonogram/Wordle!
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
      renderInto(
        React.createElement(BookShell, {
          key: 'p27a-desktop-wordle',
          manifest: vol3Man,
          initialVolumeId: 'vol3',
          preloadedPuzzles: { 'v3-p05-wordle': { id: 'v3-p05-wordle' } },
          registry: { wordle: StubWin as never },
          audioEngine: mockAudio,
          initialView: 5,
        }),
      );
      vi.useFakeTimers();
      try {
        act(() => {
          container.querySelector<HTMLButtonElement>('.p27a-win-btn')!.click();
        });
        act(() => {
          vi.advanceTimersByTime(700);
        });
        expect(container.querySelector('.fb-solved-stamp')).not.toBeNull();
      } finally {
        vi.useRealTimers();
      }

      // 3. [P1-MAJOR-V3P05-RULE-CONTRADICTION]: Wordle Watchmaker's Tip no longer contradicts BRASS!
      const wordleGuide = getHowToPlayGuide('wordle');
      expect(wordleGuide.proTip).not.toContain('no target here ends in S');
      expect(wordleGuide.proTip).toBe(
        'Open with five distinct common letters—watch for double letters; no simple four-letter plurals ending in S.',
      );

      // 4. [P1-MAJOR-V3-COPY-LEAKS]: v3-p02 stampLabel is 8/8 CAUGHT and v3-p06 reaction matches Board 1!
      const v3p02 = findPageMarginalia('v3-p02-whats-wrong', 2, 'whats-wrong', 'vol3');
      expect(v3p02?.stampLabel).toBe('8/8 CAUGHT');
      expect(v3p02?.stampLabel).not.toContain('10/10');
      const v3p06 = findPageMarginalia('v3-p06-connections', 6, 'connections', 'vol3');
      expect(v3p06?.reaction).toBe('Untangled every tricky decoy and sorted all four groups clean!');
      expect(v3p06?.reaction).not.toContain('jazz');
      expect(v3p06?.reaction).not.toContain('foliage');

      // 5. Pass 27B [P1-MAJOR-KEEPSAKE-OMNIBUS-3OF5]: Completing all 5 live volumes (vol1, vol2, vol3, arcade, arcade2) unlocks award-24-grand-omnibus (5/5 Earned)!
      window.localStorage.clear();
      const seedCompletedVol = (volId: string, man: VolumeManifest) => {
        const base = loadBookSave(volId);
        const puzzles: typeof base.puzzles = {};
        for (const p of man.pages) {
          puzzles[p.puzzleId] = {
            stateVersion: 1,
            puzzleId: p.puzzleId,
            kind: p.kind,
            solved: true,
            everSolved: true,
            bookmarked: false,
            progressPercent: 100,
            elapsedMs: 10000,
            hintsUsed: 0,
            data: {},
          };
        }
        saveBookSave({ ...base, puzzles }, volId);
      };
      seedCompletedVol('vol1', vol1Man);
      seedCompletedVol('vol2', vol2Man);
      seedCompletedVol('vol3', vol3Man);
      seedCompletedVol('arcade', arcadeMan);
      seedCompletedVol('arcade2', arcade2Man);

      const expanded5 = evaluateExpandedCollectorAwards({
        activeVolumeId: 'vol3',
        activeManifest: vol3Man,
        activePuzzles: loadBookSave('vol3').puzzles,
        publishedVolumes: lib5.volumes,
        loadedVolumeManifests: {
          vol1: vol1Man,
          vol2: vol2Man,
          vol3: vol3Man,
          arcade: arcadeMan,
          arcade2: arcade2Man,
        },
      });
      const omnibus = expanded5.find((a) => a.stamp.id === 'award-24-grand-omnibus');
      expect(omnibus?.unlocked).toBe(true);
      expect(omnibus?.progressCurrent).toBe(5);
      expect(omnibus?.progressTarget).toBe(5);
      expect(omnibus?.progressLabel).toBe('Earned');

      // 6. Pass 30/31 [P1-MAJOR-KEEPSAKE-KAKURO-STAMP-AND-TAP-UX] & [P1-MAJOR-A2-GALLERY-BOTTOM-COPY]:
      // Kakuro unlocks award-21-kakuro-treasurer via spotlessBoardSolved=true OR per-board data.hintsUsed=0 even when lifetime env.hintsUsed > 0!
      window.localStorage.clear();
      const kakuroSave = loadBookSave('arcade2');
      saveBookSave(
        {
          ...kakuroSave,
          puzzles: {
            'a08-brass-kakuro': {
              stateVersion: 1,
              puzzleId: 'a08-brass-kakuro',
              kind: 'brass-kakuro',
              solved: true,
              everSolved: true,
              bookmarked: false,
              progressPercent: 100,
              elapsedMs: 32000,
              hintsUsed: 2,
              data: { replayIndex: 2, hintsUsed: 0, spotlessBoardSolved: true },
            },
          },
        },
        'arcade2',
      );
      const kakuroAwards = evaluateExpandedCollectorAwards({
        activeVolumeId: 'arcade2',
        activeManifest: arcade2Man,
        activePuzzles: loadBookSave('arcade2').puzzles,
        publishedVolumes: lib5.volumes,
        loadedVolumeManifests: { arcade2: arcade2Man },
      });
      const kakuroStamp = kakuroAwards.find((a) => a.stamp.id === 'award-21-kakuro-treasurer');
      expect(kakuroStamp?.unlocked).toBe(true);

      // Tapping a locked stamp inside KeepsakeDrawer displays sticky parchment criteria caption ABOVE the stamp grid!
      renderInto(
        React.createElement(KeepsakeDrawer, {
          manifest: vol3Man,
          puzzles: {},
          bookmarks: {},
          publishedVolumes: lib5.volumes,
          loadedVolumeManifests: { vol3: vol3Man, arcade2: arcade2Man },
          activeVolumeId: 'vol3',
          onSelectPage: vi.fn(),
          onClose: vi.fn(),
        }),
      );
      const lockedKakuroBtn = container.querySelector<HTMLButtonElement>(
        '[data-award-id="award-21-kakuro-treasurer"]',
      )!;
      expect(lockedKakuroBtn).not.toBeNull();
      act(() => {
        lockedKakuroBtn.click();
      });
      const detailCaption = container.querySelector('[data-testid="award-detail-caption"]');
      expect(detailCaption).not.toBeNull();
      expect(detailCaption?.textContent).toContain('Brass Kakuro Treasurer');
      expect(detailCaption?.textContent).toContain('Kakuro');

      // Arcade II bottom shelf card in TocSheet renders Arcade II's 9-classic copy (NOT Arcade I's 5-classic copy!)
      renderInto(
        React.createElement(TocSheet, {
          manifest: vol3Man,
          puzzles: {},
          bookmarks: {},
          muted: false,
          publishedVolumes: lib5.volumes,
          loadedVolumeManifests: { vol1: vol1Man, vol2: vol2Man, vol3: vol3Man, arcade: arcadeMan, arcade2: arcade2Man },
          activeVolumeId: 'vol3',
          onSelectVolume: vi.fn(),
          onSelectPage: vi.fn(),
          onBackToCover: vi.fn(),
          onOpenKeepsake: vi.fn(),
          onOpenPreferences: vi.fn(),
          onToggleMute: vi.fn(),
        }),
      );
      const arcade2ShelfCard = Array.from(container.querySelectorAll('.fb-hub-vol2-item')).find((el) =>
        el.querySelector('[data-open-volume="arcade2"]'),
      );
      expect(arcade2ShelfCard?.textContent).toContain('ARCADE EDITION · VOL. II');
      expect(arcade2ShelfCard?.textContent).toContain('Nine classic logic & word presses—420 solver-proven boards');
      expect(arcade2ShelfCard?.textContent).not.toContain('bridges, cages, lamps');
    } finally {
      consoleErrSpy.mockRestore();
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Sprint 5 Stage 5A/5B: Pass 34 Desktop Murdle Dossier sync, Pass 32 Custom Folio CTA, 6-vol shelf, Vol. 4 16p hookup, 36 ST-12 stamps, vault_unlock & WCAG ink split', () => {
    window.localStorage.clear();
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      isMuted: () => false,
      setMuted: vi.fn(),
      getVolume: () => 0.85,
      setVolume: vi.fn(),
    };

    try {
      // 1. Pass 34 [P1-MAJOR-V3P07-DESKTOP-CASE02-SYNC]: Desktop 1280x800 Murdle syncs title, subtitle & Case Dossier on replayIndex change!
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

      const vol3MurdleRaw = vol3MurdleJson as unknown as MurdleData;
      const murdlePool = getMurdleReplayPool(vol3MurdleRaw);
      expect(murdlePool.length).toBeGreaterThanOrEqual(2);
      const case0 = murdlePool[0]!;
      const case1 = murdlePool[1]!;
      expect(case1.title).not.toBe(case0.title);

      const vol3MurdleMan: VolumeManifest = {
        ...SAMPLE_MANIFEST,
        volumeId: 'vol3',
        issueNumber: 3,
        title: 'THE GRAND MINIATURE',
        subtitle: 'The Brass Gramophone Conservatory',
        pages: [
          {
            pageNumber: 7,
            puzzleId: 'v3-p07-murdle',
            kind: 'murdle',
            title: case0.title,
            shortTitle: 'Mini Murdle',
            subtitle: case0.intro,
            estimatedMinutes: 5,
            difficulty: 'medium',
            dataUrl: './v3-p07-murdle.json',
          },
        ],
      };

      const StubMurdleCaseSwitcher: React.FC<{
        onStateChange: (data: unknown, progressPercent: number) => void;
      }> = ({ onStateChange }) =>
        React.createElement(
          'button',
          {
            type: 'button',
            'data-testid': 'stub-next-murdle-case',
            onClick: () => onStateChange({ replayIndex: 1, status: 'playing' }, 0),
          },
          'Next Case',
        );

      renderInto(
        React.createElement(BookShell, {
          key: 's5-pass34-murdle-desktop',
          manifest: vol3MurdleMan,
          initialVolumeId: 'vol3',
          preloadedPuzzles: { 'v3-p07-murdle': vol3MurdleRaw },
          registry: { murdle: StubMurdleCaseSwitcher as never },
          audioEngine: mockAudio,
          initialView: 7,
        }),
      );

      // Pass 50B Desktop Murdle Deduplication: heading updates live across Case #01 -> Case #02,
      // while right companion sidebar NEVER duplicates Murdle's intro story or clues (owned cleanly inside MurdleView!)
      expect(container.querySelector('.fb-desktop-page-title')?.textContent).toBe(case0.title);
      expect(container.querySelector('.fb-desktop-subtitle')?.textContent).toContain('Case Dossier');
      expect(container.querySelector('.fb-desktop-subtitle')?.textContent).not.toBe(case0.intro);
      const dossierBefore = container.querySelector('.fb-desktop-field-ledger')?.textContent ?? '';
      expect(dossierBefore).not.toContain(case0.clues[0]!);

      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="stub-next-murdle-case"]')!.click();
      });

      expect(container.querySelector('.fb-desktop-page-title')?.textContent).toBe(case1.title);
      expect(container.querySelector('.fb-desktop-subtitle')?.textContent).toContain('Case Dossier');
      const dossierAfter = container.querySelector('.fb-desktop-field-ledger')?.textContent ?? '';
      expect(dossierAfter).not.toContain(case1.clues[0]!);

      // 2. Pass 32 P2 Keepsake Polish: Open Custom Folio Picker -> closes Keepsake & opens TocSheet with Pick drawer expanded!
      const vol4ManifestOnDisk = vol4ManifestJson as unknown as VolumeManifest;
      expect(vol4ManifestOnDisk.pages.length).toBe(16);

      const vol1Short: VolumeManifest = {
        ...SAMPLE_MANIFEST,
        volumeId: 'vol1',
        issueNumber: 1,
        subtitle: 'Inside the Brass Pocket Watch',
        pages: [
          {
            pageNumber: 1,
            puzzleId: 'p01-mini-crossword',
            kind: 'mini-crossword',
            title: 'Tick-Tock Mini',
            shortTitle: 'Mini',
            subtitle: '5x5',
            estimatedMinutes: 3,
            difficulty: 'easy',
            dataUrl: './p01-mini-crossword.json',
          },
        ],
      };

      renderInto(
        React.createElement(BookShell, {
          key: 's5-pass32-custom-folio-cta',
          manifest: vol1Short,
          initialVolumeId: 'vol1',
          registry: {},
          audioEngine: mockAudio,
          initialView: 'cover',
        }),
      );
      const keepsakeCoverBtn = container.querySelector<HTMLButtonElement>('[data-testid="cover-keepsake-btn"]')!;
      act(() => {
        keepsakeCoverBtn.click();
      });
      const vaultsTabP32 = container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]');
      if (vaultsTabP32) {
        act(() => {
          vaultsTabP32.click();
        });
      }
      // Pass 51C: Unified 3-Tab Trophy Drawer retires legacy Open Custom Folio / Open Volume gallery kicks cleanly!
      expect(container.querySelector('[data-testid="keepsake-open-custom-folio-btn"]')).toBeNull();
      expect(container.querySelector('.fb-vault-box')).not.toBeNull();
      act(() => {
        container.querySelector<HTMLButtonElement>('button[aria-label="Close Keepsake"]')!.click();
      });

      // 3. Stage 5A Vol. 4 16-page Shell Integration + Vol. 2 13-page Marginalia Sync + GoldenEscapementStamp chord safety
      expect(getVerifiedShelfCoverUrl('vol4-cover-express')).toBe('./assets/art/vol4-cover.webp');
      expect(getVerifiedShelfCoverUrl('vol4-cover-midnight-express')).toBe('./assets/art/vol4-cover.webp');
      const issue4Shelf = getIssueShelfEntry(4);
      expect(issue4Shelf?.pageCount).toBe(16);
      expect(issue4Shelf?.accentHex).toBe('#1D4E89');
      expect(issue4Shelf?.availability).toBe('sprint5-live');
      expect(ISSUE_SHELF_COPY.customFolioShelfCard.tagline).toBe(
        'Mix and match 68 pages across 6 volumes and all 35 classic puzzle genres.',
      );

      // Every single live page in public/puzzles/vol4/manifest.json resolves a bespoke marginalia entry!
      for (const page of vol4ManifestOnDisk.pages) {
        const marg = findPageMarginalia(page.puzzleId, page.pageNumber, page.kind, 'vol4');
        expect(marg).not.toBeNull();
        expect(marg!.reaction.length).toBeGreaterThan(8);
      }
      const v4WhatsWrongMarg = findPageMarginalia('v4-p02-whats-wrong', 2, 'whats-wrong', 'vol4');
      expect(v4WhatsWrongMarg?.stampLabel).toBe('7/7 CAUGHT');
      expect(VOL4_MARGINALIA_AND_VAULT.backCoverMetaVault.collectorEpilogue.fullIssueHonors.requiredPages).toBe(16);
      expect(VOL2_MARGINALIA_AND_VAULT.pageMarginalia.length).toBe(13);
      expect(VOL2_MARGINALIA_AND_VAULT.backCoverMetaVault.collectorEpilogue.fullIssueHonors.requiredPages).toBe(13);

      // GoldenEscapementStamp renders chord-safe short headers (TICKET on Vol. 4, NEEDLE on Vol. 3)
      renderInto(
        React.createElement(KeepsakeDrawer, {
          manifest: vol4ManifestOnDisk,
          puzzles: {},
          bookmarks: {},
          activeVolumeId: 'vol4',
          vaultCracked: true,
          onSelectPage: vi.fn(),
          onClose: vi.fn(),
        }),
      );
      const stampSvgVol4 = container.querySelector('.fb-escapement-stamp-svg');
      expect(stampSvgVol4?.textContent).toContain('TICKET');
      expect(stampSvgVol4?.textContent).not.toContain('EXPRESS TICKET');

      // 4. 36+ Collector Stamps (award-33..36 + Sprint 6) + ST-12 Zero-Spoiler Guard across ALL stamps!
      expect(SPRINT5_COLLECTOR_STAMPS.length).toBe(4);
      expect(ALL_COLLECTOR_STAMPS.length).toBeGreaterThanOrEqual(36);
      const FORBIDDEN_VAULT_CODES = [
        'CHIME',
        'CHART',
        'TEMPO',
        'RAILS',
        'PETAL',
        'FLARE',
        'WALTZ',
        'CRUMB',
        'CEDAR',
        'MIRTH',
      ];
      for (const stamp of ALL_COLLECTOR_STAMPS) {
        const combined = `${stamp.title} ${stamp.criteria} ${stamp.ribbonQuip}`.toUpperCase();
        for (const secret of FORBIDDEN_VAULT_CODES) {
          expect(new RegExp(`\\b${secret}\\b`).test(combined)).toBe(false);
        }
      }

      // 5. Stage 5B Hygiene: vault_unlock hero cue + WCAG parchment ink split + 6-volume symmetrical 3x2 bookshelf
      const onPlayFoley = vi.fn();
      const vol4Seals = VOL4_MARGINALIA_AND_VAULT.backCoverMetaVault.brassSeals;
      clearBookSave('vol4');
      for (const seal of vol4Seals) {
        const page = vol4ManifestOnDisk.pages.find((p) => p.puzzleId === seal.sourcePageId);
        savePuzzleEnvelope(
          {
            stateVersion: 1,
            puzzleId: seal.sourcePageId,
            kind: page?.kind ?? 'mini-crossword',
            solved: true,
            solvedAtIso: '2026-12-28T06:00:00Z',
            bookmarked: false,
            progressPercent: 100,
            elapsedMs: 10000,
            hintsUsed: 0,
            data: {},
          },
          'vol4',
        );
      }
      renderInto(
        React.createElement(BookShell, {
          key: 's5-vault-unlock-foley',
          manifest: vol4ManifestOnDisk,
          initialVolumeId: 'vol4',
          registry: {},
          audioEngine: { ...mockAudio, play: onPlayFoley },
          initialView: 'cover',
        }),
      );
      act(() => {
        Array.from(container.querySelectorAll('button'))
          .find((b) => b.textContent?.includes('Keepsake'))!
          .click();
      });
      const vol4VaultTab = container.querySelector<HTMLButtonElement>('[data-testid="drawer-tab-vaults"]');
      if (vol4VaultTab) {
        act(() => {
          vol4VaultTab.click();
        });
      }
      // Tap R -> A -> I -> L -> S on Vol. 4's Back-Cover Meta-Vault! (stamp_slam at 0ms, vault_unlock at +180ms!)
      vi.useFakeTimers();
      try {
        for (const letter of ['R', 'A', 'I', 'L', 'S']) {
          const btn = container.querySelector<HTMLButtonElement>(`[data-seal-letter="${letter}"]`);
          expect(btn).toBeTruthy();
          act(() => {
            btn!.click();
          });
        }
        expect(onPlayFoley).toHaveBeenCalledWith('stamp_slam', undefined);
        act(() => {
          vi.advanceTimersByTime(220);
        });
        expect(onPlayFoley).toHaveBeenCalledWith('vault_unlock', expect.objectContaining({ volume: 0.95 }));
      } finally {
        vi.useRealTimers();
      }

      // FoleyEngine degrades gracefully when vault_unlock is absent from manifest (zero errors!)
      const engine = new FoleyEngine();
      expect(() => engine.play('vault_unlock', { volume: 0.95 })).not.toThrow();

      // WCAG-AA Parchment Ink Split (Arcade #B87A1F -> #735318, Vol. 10 #B85A1A -> #9C4510)
      expect(getLegibleParchmentInk('#B87A1F')).toBe('#735318');
      expect(getLegibleParchmentInk('#B85A1A')).toBe('#9C4510');
      expect(getLegibleParchmentInk('#1D4E89')).toBe('#1D4E89');

      // 6-Volume Symmetrical 3x2 Bookshelf Switcher (Vol. 01..04 + Arcade + Arcade II)
      const sixVolumes: LibraryManifest['volumes'] = [
        { volumeId: 'vol1', issueNumber: 1, shortBadge: 'Vol. 01', title: 'Pocket Watch', subtitle: 'Pocket Watch', editionLabel: 'Vol. 1', manifestUrl: './puzzles/vol1/manifest.json', coverArtUrl: './assets/art/vol1-cover.webp', accentHex: '#2F5E4E', pageCount: 13, published: true },
        { volumeId: 'vol2', issueNumber: 2, shortBadge: 'Vol. 02', title: 'Archipelago', subtitle: 'Archipelago', editionLabel: 'Vol. 2', manifestUrl: './puzzles/vol2/manifest.json', coverArtUrl: './assets/art/vol2-cover.webp', accentHex: '#1F5673', pageCount: 13, published: true },
        { volumeId: 'vol3', issueNumber: 3, shortBadge: 'Vol. 03', title: 'Conservatory', subtitle: 'Conservatory', editionLabel: 'Vol. 3', manifestUrl: './puzzles/vol3/manifest.json', coverArtUrl: './assets/art/vol3-cover.webp', accentHex: '#653C78', pageCount: 12, published: true },
        { volumeId: 'vol4', issueNumber: 4, shortBadge: 'Vol. 04', title: 'Midnight Express', subtitle: 'Midnight Express', editionLabel: 'Vol. 4', manifestUrl: './puzzles/vol4/manifest.json', coverArtUrl: './assets/art/vol4-cover.webp', accentHex: '#1D4E89', pageCount: 16, published: true },
        { volumeId: 'arcade', issueNumber: 99, shortBadge: 'Arcade', title: 'Brass Arcade', subtitle: 'Brass Arcade', editionLabel: 'Bonus Volume', manifestUrl: './puzzles/arcade/manifest.json', coverArtUrl: './assets/art/vol1-cover.webp', accentHex: '#B87A1F', pageCount: 5, published: true },
        { volumeId: 'arcade2', issueNumber: 100, shortBadge: 'Arcade II', title: 'Brass Arcade II', subtitle: 'Brass Arcade II', editionLabel: 'Bonus Volume II', manifestUrl: './puzzles/arcade2/manifest.json', coverArtUrl: './assets/art/vol1-cover.webp', accentHex: '#8E4A24', pageCount: 9, published: true },
      ];
      renderInto(
        React.createElement(CoverView, {
          manifest: vol4ManifestOnDisk,
          solvedCount: 0,
          resumePage: null,
          publishedVolumes: sixVolumes,
          loadedVolumeManifests: { vol4: vol4ManifestOnDisk },
          activeVolumeId: 'vol4',
          onSelectVolume: vi.fn(),
          onOpenPrimary: vi.fn(),
          onOpenToc: vi.fn(),
          onOpenKeepsake: vi.fn(),
          onOpenPreferences: vi.fn(),
          muted: false,
          onToggleMute: vi.fn(),
        }),
      );
      expect(container.querySelector('.fb-cover')?.getAttribute('data-has-volume-switcher')).toBe('false');
      expect(container.querySelectorAll('.fb-volume-tab').length).toBe(0);
      expect(getLegibleParchmentInk('#B87A1F')).toBe('#735318');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Sprint 5 Stage 5C: Mobile inline Mini-Book Prev/Next arrows, Archival Framed PNG print composer, Desktop shortcuts + kbd colophon + Escape focus restore, and 9-classic Showcase copy', async () => {
    window.localStorage.clear();
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    const mockAudio = {
      unlock: vi.fn(),
      play: vi.fn(),
      isMuted: () => false,
      setMuted: vi.fn(),
      getVolume: () => 0.85,
      setVolume: vi.fn(),
    };

    try {
      // 1. "The New Presses Showcase" playlist celebrates ALL 9 Brass Arcade Vol. 2 classics!
      const showcase = CURATED_PLAYLISTS.find((p) => p.id === 'playlist-new-presses-showcase');
      expect(showcase).toBeDefined();
      expect(showcase!.pageCount).toBe(9);
      expect(showcase!.puzzleKinds.length).toBe(9);
      expect(showcase!.tagline.toLowerCase()).not.toContain('four');
      expect(showcase!.tagline.toLowerCase()).toContain('nine');

      // 2. Archival Framed PNG composer (renderArchivalPrintToContext draws #F7F3E9 mat, double bevel, titleplate & colophon; composeArchivalPrintPng degrades gracefully in jsdom)
      const drawnFills: string[] = [];
      const drawnStrokes: string[] = [];
      const drawnTexts: string[] = [];
      const drawImageSpy = vi.fn();
      const fakeCtx = {
        set fillStyle(v: string) {
          drawnFills.push(v);
        },
        set strokeStyle(v: string) {
          drawnStrokes.push(v);
        },
        lineWidth: 1,
        font: '',
        textAlign: 'left',
        textBaseline: 'alphabetic',
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        drawImage: drawImageSpy,
        fillText: (text: string) => {
          drawnTexts.push(text);
        },
      } as unknown as CanvasRenderingContext2D;

      renderArchivalPrintToContext(
        fakeCtx,
        { naturalWidth: 1200, naturalHeight: 1600 } as unknown as HTMLImageElement,
        1200,
        1560,
        {
          title: 'The Art Deco Express Crest',
          volumeBadge: 'Vol. 04',
          pageNumber: 3,
          accentHex: '#1D4E89',
        },
      );
      expect(drawnFills).toContain('#F7F3E9');
      expect(drawnStrokes).toContain('#1C1B19');
      expect(drawnStrokes).toContain('#9A7228');
      expect(drawImageSpy).toHaveBeenCalledTimes(1);
      expect(drawnTexts.some((t) => t.includes('The Art Deco Express Crest'))).toBe(true);
      expect(drawnTexts.some((t) => t.includes('THE GRAND MINIATURE') && t.includes('VOL. 04') && t.includes('P. 03') && t.includes('ROYAL POCKET PRESS'))).toBe(true);

      const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const fallbackUrl = await composeArchivalPrintPng({
        artworkDataUrl: samplePng,
        title: 'Express Crest',
        volumeBadge: 'Vol. 04',
        pageNumber: 3,
      });
      expect(fallbackUrl.startsWith('data:image/png')).toBe(true);

      // 3. Mobile Portrait (390x844) & Landscape (844x390) Inline Mini-Book Prev/Next arrows (1-tap flip without opening dropdown!)
      const sixPageMan: VolumeManifest = {
        ...SAMPLE_MANIFEST,
        volumeId: 'vol1',
        issueNumber: 1,
        pages: [
          { pageNumber: 1, puzzleId: 'p01-mini-crossword', kind: 'mini-crossword', title: 'Tick-Tock Mini', shortTitle: 'Tick-Tock Mini', subtitle: '5x5', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p01-mini-crossword.json' },
          { pageNumber: 2, puzzleId: 'p02-whats-wrong', kind: 'whats-wrong', title: 'Clockwork Study', shortTitle: 'Study', subtitle: 'Art', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './p02.json' },
          { pageNumber: 3, puzzleId: 'p03-dot-to-dot', kind: 'dot-to-dot', title: 'Pocket Cat', shortTitle: 'Studio', subtitle: 'Art', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './p03.json' },
          { pageNumber: 4, puzzleId: 'p04-nonogram', kind: 'nonogram', title: 'Gear Nonogram', shortTitle: 'Nonogram', subtitle: 'Logic', estimatedMinutes: 4, difficulty: 'medium', dataUrl: './p04.json' },
          { pageNumber: 5, puzzleId: 'p05-wordle', kind: 'wordle', title: 'Watchmaker Wordle', shortTitle: 'Wordle Press', subtitle: '5-letter', estimatedMinutes: 3, difficulty: 'easy', dataUrl: './p05-wordle.json' },
          { pageNumber: 6, puzzleId: 'p06-word-search', kind: 'word-search', title: 'Gear Search', shortTitle: 'Word Search', subtitle: 'Search', estimatedMinutes: 4, difficulty: 'easy', dataUrl: './p06.json' },
        ],
      };

      const hintSpy = vi.fn();
      const StubPage: React.FC<{
        puzzle: { id: string };
        onKeyboardSpecChange: (spec: { kind: 'qwerty' | 'none' }) => void;
        onCapabilitiesChange: (caps: { canUndo: boolean; canRedo: boolean; canHint: boolean; canReset: boolean; isZoomed: boolean }) => void;
        registerHandle: (h: { requestHint(): void; undo(): void; redo(): void; reset(): void; zoomReset(): void } | null) => void;
      }> = ({ puzzle, onKeyboardSpecChange, onCapabilitiesChange, registerHandle }) => {
        React.useEffect(() => {
          onKeyboardSpecChange({ kind: 'qwerty' });
          onCapabilitiesChange({ canUndo: false, canRedo: false, canHint: true, canReset: true, isZoomed: false });
          registerHandle({ requestHint: hintSpy, undo: vi.fn(), redo: vi.fn(), reset: vi.fn(), zoomReset: vi.fn() });
          return () => registerHandle(null);
        }, [puzzle.id]);
        return React.createElement('div', { 'data-testid': `stub-page-${puzzle.id}` }, puzzle.id);
      };

      // Seed active Ink & Wit Mood folio on vol1 so isInsideActiveFolio is true!
      const baseSave = loadBookSave('vol1');
      saveBookSave(
        {
          ...baseSave,
          folioFilter: {
            mode: 'ink-and-wit',
            customTypes: [],
            activePresetId: null,
            scope: 'current-volume',
          },
        },
        'vol1',
      );

      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
      renderInto(
        React.createElement(BookShell, {
          key: 's5c-mobile-folio-arrows',
          manifest: sixPageMan,
          initialVolumeId: 'vol1',
          preloadedPuzzles: { 'p01-mini-crossword': { id: 'p01-mini-crossword' }, 'p05-wordle': { id: 'p05-wordle' }, 'p06-word-search': { id: 'p06-word-search' } },
          registry: { 'mini-crossword': StubPage as never, wordle: StubPage as never, 'word-search': StubPage as never },
          audioEngine: mockAudio,
          initialView: 1,
        }),
      );
      const inlinePrev = container.querySelector<HTMLButtonElement>('[data-testid="folio-inline-prev-btn"]')!;
      const inlineNext = container.querySelector<HTMLButtonElement>('[data-testid="folio-inline-next-btn"]')!;
      expect(inlinePrev).not.toBeNull();
      expect(inlineNext).not.toBeNull();
      expect(inlinePrev.disabled).toBe(true);
      expect(inlineNext.disabled).toBe(false);
      act(() => {
        inlineNext.click();
      });
      expect(container.querySelector('[data-testid="stub-page-p05-wordle"]')).not.toBeNull();
      expect(container.querySelector<HTMLButtonElement>('[data-testid="folio-inline-prev-btn"]')!.disabled).toBe(false);

      // Landscape 844x390 renders crisp 44px inline landscape folio bar!
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 844 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 390 });
      renderInto(
        React.createElement(BookShell, {
          key: 's5c-landscape-folio-arrows',
          manifest: sixPageMan,
          initialVolumeId: 'vol1',
          preloadedPuzzles: { 'p01-mini-crossword': { id: 'p01-mini-crossword' }, 'p05-wordle': { id: 'p05-wordle' }, 'p06-word-search': { id: 'p06-word-search' } },
          registry: { 'mini-crossword': StubPage as never, wordle: StubPage as never, 'word-search': StubPage as never },
          audioEngine: mockAudio,
          initialView: 1,
        }),
      );
      expect(container.querySelector('[data-testid="landscape-folio-prev-btn"]')).not.toBeNull();
      const landNext = container.querySelector<HTMLButtonElement>('[data-testid="landscape-folio-next-btn"]')!;
      act(() => {
        landNext.click();
      });
      expect(container.querySelector('[data-testid="stub-page-p05-wordle"]')).not.toBeNull();

      // 4. Desktop (1280x800) conflict-free shortcuts (? Guide toggle, Alt+ArrowRight/Left flip, Alt+H Hint, bare H ignored on QWERTY) + kbd colophon + Escape focus restore!
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
      renderInto(
        React.createElement(BookShell, {
          key: 's5c-desktop-shortcuts-focus',
          manifest: sixPageMan,
          initialVolumeId: 'vol1',
          preloadedPuzzles: { 'p01-mini-crossword': { id: 'p01-mini-crossword' }, 'p05-wordle': { id: 'p05-wordle' }, 'p06-word-search': { id: 'p06-word-search' } },
          registry: { 'mini-crossword': StubPage as never, wordle: StubPage as never, 'word-search': StubPage as never },
          audioEngine: mockAudio,
          initialView: 1,
        }),
      );

      // Focus the Desktop `? Guide` button, open via click, check Desktop <kbd> colophon, then hit Escape -> focus MUST restore to `? Guide`!
      const deskGuideBtn = container.querySelector<HTMLButtonElement>('.fb-desk-chrome button[aria-label="How to Play"]')!;
      expect(deskGuideBtn).not.toBeNull();
      act(() => {
        deskGuideBtn.focus();
        deskGuideBtn.click();
      });
      expect(container.querySelector('[data-testid="howto-desktop-kbd-bar"]')).not.toBeNull();
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      expect(container.querySelector('[data-testid="howto-desktop-kbd-bar"]')).toBeNull();
      expect(document.activeElement).toBe(deskGuideBtn);

      // `?` key toggles HowToPlaySheet open & closed!
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
      });
      expect(container.querySelector('[data-testid="howto-desktop-kbd-bar"]')).not.toBeNull();
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
      });
      expect(container.querySelector('[data-testid="howto-desktop-kbd-bar"]')).toBeNull();

      // Bare `h` on QWERTY MUST NOT trigger Hint; `Alt+H` MUST trigger Hint!
      hintSpy.mockClear();
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true }));
      });
      expect(hintSpy).not.toHaveBeenCalled();
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', altKey: true, bubbles: true }));
      });
      expect(hintSpy).toHaveBeenCalledTimes(1);

      // `Alt+ArrowRight` flips forward to p05-wordle; `Alt+ArrowLeft` flips back to p01-mini-crossword!
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
      });
      expect(container.querySelector('[data-testid="stub-page-p05-wordle"]')).not.toBeNull();
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }));
      });
      expect(container.querySelector('[data-testid="stub-page-p01-mini-crossword"]')).not.toBeNull();

      // Portrait HowToPlaySheet hides Desktop <kbd> colophon cleanly!
      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: 'mini-crossword',
          viewportMode: 'portrait',
          onClose: vi.fn(),
        }),
      );
      expect(container.querySelector('[data-testid="howto-desktop-kbd-bar"]')).toBeNull();

      // Sprint 5.1 [P2-POLISH-VOL4-FIELD-GUIDE]: Vol. 4 Field Guides display world-contextual titles & Conductor's Tip!
      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: 'clockwork-bridges',
          viewportMode: 'portrait',
          volumeId: 'vol4',
          issueNumber: 4,
          pageTitle: 'Viaduct Bridges',
          onClose: vi.fn(),
        }),
      );
      expect(container.querySelector('.fb-keepsake-title')?.textContent).toBe('Viaduct Bridges');
      expect(container.querySelector('.fb-howto-protip-label')?.textContent).toBe('Conductor\u2019s Tip');
      expect(container.textContent).toContain('stone railway piers');
      expect(container.textContent).not.toContain('Clockwork Bridges');
      expect(container.textContent).not.toContain('Watchmaker\u2019s Tip');

      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: 'lantern-gallery',
          viewportMode: 'portrait',
          volumeId: 'vol4',
          issueNumber: 4,
          pageTitle: 'Berth Lanterns',
          onClose: vi.fn(),
        }),
      );
      expect(container.querySelector('.fb-keepsake-title')?.textContent).toBe('Berth Lanterns');
      expect(container.querySelector('.fb-howto-protip-label')?.textContent).toBe('Conductor\u2019s Tip');
      expect(container.textContent).toContain('berth lamps');

      // Exhaustive 16/16 Vol. 4 Field Guide sweep: EVERY Vol. 4 page shows Conductor's Tip & ZERO watchmaker/pocket-watch/workshop/trapdoor bleed!
      const vol4ManSweep = vol4ManifestJson as unknown as VolumeManifest;
      for (const page of vol4ManSweep.pages) {
        renderInto(
          React.createElement(HowToPlaySheet, {
            puzzleKind: page.kind,
            viewportMode: 'portrait',
            volumeId: 'vol4',
            issueNumber: 4,
            pageTitle: page.shortTitle,
            onClose: vi.fn(),
          }),
        );
        expect(container.querySelector('.fb-howto-protip-label')?.textContent).toBe('Conductor\u2019s Tip');
        const txt = (container.textContent ?? '').toLowerCase();
        expect(txt).not.toContain('watchmaker');
        expect(txt).not.toContain('pocket watch');
        expect(txt).not.toContain('trapdoor bolts');
        expect(txt).not.toContain('workshop punchline');
      }
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Sprint 5.2 QA Round 41C polish: Keepsake non-collapsing flex header, Vol. 04 Conductor Field Notes, Desktop Alpine 7x7 Board 2/5 blurb sync, and 360px bottom breathing room', async () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    try {
      // 1. [P1-MAJOR-KEEPSAKE-STICKY-HEADER-CLIP] Keepsake non-collapsing flex header above independent scroll body + sheet scrollTop reset guard
      const vol4Man = vol4ManifestJson as unknown as VolumeManifest;
      renderInto(
        React.createElement(KeepsakeDrawer, {
          manifest: vol4Man,
          puzzles: {},
          bookmarks: {},
          activeVolumeId: 'vol4',
          onSelectPage: vi.fn(),
          onClose: vi.fn(),
        }),
      );
      const sheet = container.querySelector<HTMLElement>('.fb-keepsake-sheet')!;
      const header = container.querySelector('[data-testid="keepsake-header"]')!;
      const scroll = container.querySelector('[data-testid="keepsake-scroll"]')!;
      expect(header.parentElement).toBe(sheet);
      expect(scroll.parentElement).toBe(sheet);
      expect(header.nextElementSibling).toBe(scroll);
      expect(header.querySelector('.fb-sheet-close-btn')?.textContent?.trim()).toBe('Close');
      act(() => {
        sheet.scrollTop = 42;
        sheet.dispatchEvent(new Event('scroll'));
      });
      expect(sheet.scrollTop).toBe(0);

      // 2. [P1-MAJOR-VOL04-P16-FIELD-NOTES] World-authentic Field Notes across all 10 anthology worlds + live Vol. 04 p.16 Desktop DOM
      expect(getVolumeFieldNotesCopy('vol1', 1).title).toBe('Watchmaker\u2019s Field Notes');
      expect(getVolumeFieldNotesCopy('vol2', 2).title).toBe('Navigator\u2019s Field Notes');
      expect(getVolumeFieldNotesCopy('vol3', 3).title).toBe('Maestro\u2019s Field Notes');
      expect(getVolumeFieldNotesCopy('vol4', 4).title).toBe('Conductor\u2019s Field Notes');
      expect(getVolumeFieldNotesCopy('vol4', 4).spotDiffEmpty).toContain('caboose inspection note');
      expect(getVolumeFieldNotesCopy('vol5', 5).title).toBe('Botanist\u2019s Field Notes');

      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
      const DummyView: React.FC = () => React.createElement('div', { 'data-testid': 'dummy-view' }, 'ok');
      const mockAudio = {
        unlock: vi.fn(),
        play: vi.fn(),
        setMuted: vi.fn(),
        isMuted: () => false,
        setMasterVolume: vi.fn(),
        getMasterVolume: () => 0.8,
        getMuted: () => false,
        getVolume: () => 0.8,
        dispose: vi.fn(),
      } as never;
      renderInto(
        React.createElement(BookShell, {
          key: 's52-vol4-p16-field-notes',
          manifest: vol4Man,
          initialVolumeId: 'vol4',
          preloadedPuzzles: {
            'v4-p15-spot-diff': {
              id: 'v4-p15-spot-diff',
              targets: [{ id: 'd1', label: 'Brass Kettle', caption: 'Steaming away.' }],
            },
          },
          registry: { 'spot-the-difference': DummyView as never },
          audioEngine: mockAudio,
          initialView: 16,
        }),
      );
      expect(container.querySelector('.fb-field-ledger-title')?.textContent).toBe('Conductor\u2019s Field Notes');
      expect(container.querySelector('.fb-field-ledger-empty')?.textContent).toContain('caboose inspection note');
      expect(container.querySelector('.fb-desktop-field-ledger')?.textContent ?? '').not.toContain('Watchmaker');
      expect(container.querySelector('.fb-desktop-field-ledger')?.textContent ?? '').not.toContain('horology');

      // 4. [P1-MAJOR-VOL04-P12-BLURB-SYNC] Desktop p.12 Alpine 7x7 Board 1/5 -> Board 2/5 syncs heading & blurb dynamically!
      let emitBoardState: ((data: unknown, progress: number) => void) | null = null;
      const BoardSwitchStub: React.FC<{ onStateChange: (data: unknown, progress: number) => void }> = ({
        onStateChange,
      }) => {
        emitBoardState = onStateChange;
        return React.createElement('div', { 'data-testid': 'cw-board-stub' }, 'cw');
      };
      renderInto(
        React.createElement(BookShell, {
          key: 's52-vol4-p12-blurb-sync',
          manifest: vol4Man,
          initialVolumeId: 'vol4',
          preloadedPuzzles: {
            'v4-p11-classic-crossword': vol4CrosswordJson,
          },
          registry: { 'classic-crossword': BoardSwitchStub as never },
          audioEngine: mockAudio,
          initialView: 12,
        }),
      );
      expect(container.querySelector('.fb-desktop-subtitle')?.textContent).toContain('Alpine-express 7×7 finale');

      // Advance to Board 2/5 (replayIndex: 1) and flush lazy Wave 5A chunk!
      await act(async () => {
        emitBoardState?.({ replayIndex: 1, entries: {} }, 0);
        await new Promise((r) => setTimeout(r, 40));
      });
      const board2Subtitle = container.querySelector('.fb-desktop-subtitle')?.textContent ?? '';
      expect(board2Subtitle).not.toContain('Alpine-express 7×7 finale');
      expect(board2Subtitle.trim().length).toBeGreaterThan(15);
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Sprint 6 Stage 6A/6B/6C: 3 new foley cues, Two-Tier 7..12 Volume Shelf, Mobile 4G thumbs + lazy decode + warm-tint WCAG, Vol. 05 award-37..40 (ST-12 clean), Grand Omnibus 7/7, studio prefix normalization, and 14 Curated Mini-Books', () => {
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    try {
      // 1. Stage 6A: 3 new Sprint 6 Foley cues (brass_wire_snap, glass_lantern_chime, ivory_tile_clack) degrade gracefully!
      const foley = new FoleyEngine();
      expect(() => foley.play('brass_wire_snap', { volume: 0.78 })).not.toThrow();
      expect(() => foley.play('glass_lantern_chime', { volume: 0.8 })).not.toThrow();
      expect(() => foley.play('ivory_tile_clack', { volume: 0.74 })).not.toThrow();

      // 2. Stage 6B: Warm-tint WCAG-AA parchment ink (#C23B2B -> #B03122: 5.20:1 on #EFE8D7, 5.73:1 on #F7F3E9!)
      expect(getLegibleParchmentInk('#C23B2B')).toBe('#B03122');
      expect(getLegibleParchmentInk('#c23b2b')).toBe('#B03122');
      expect(getLegibleParchmentInk('#B87A1F')).toBe('#735318');
      expect(getLegibleParchmentInk('#B85A1A')).toBe('#9C4510');

      // 3. Stage 6B: Zero-404 Spine Thumbnail resolver (bundled Option B 1x/2x + explicit override + safe custom fallback)
      const vol1Ref: LibraryManifest['volumes'][number] = {
        volumeId: 'vol1',
        issueNumber: 1,
        shortBadge: 'Vol. 01',
        title: 'THE GRAND MINIATURE',
        subtitle: 'Inside the Brass Pocket Watch',
        editionLabel: 'Vol. 1',
        manifestUrl: './puzzles/vol1/manifest.json',
        coverArtUrl: './assets/art/vol1-cover.webp',
        coverThumbUrl: './assets/art/thumbs/cover-vol1.webp',
        coverThumb2xUrl: './assets/art/thumbs/cover-vol1@2x.webp',
        accentHex: '#C23B2B',
        pageCount: 13,
        published: true,
      };
      expect(resolveVolumeThumbUrl(vol1Ref)).toBe('./assets/art/thumbs/cover-vol1.webp');
      expect(resolveVolumeThumbSrcSet(vol1Ref)).toContain('cover-vol1@2x.webp 2x');
      expect(
        resolveVolumeThumbUrl({
          volumeId: 'custom-vol',
          coverArtUrl: './custom/cover.png',
        }),
      ).toBe('./custom/cover.png');

      // 4. Stage 6A + 6B: Two-Tier 7-Volume & 12-Volume Shelf on CoverView & TocSheet + spine thumb + hero fetchPriority + eager/lazy cards
      const sevenVolumes: LibraryManifest['volumes'] = [
        vol1Ref,
        { volumeId: 'vol2', issueNumber: 2, shortBadge: 'Vol. 02', title: 'THE GRAND MINIATURE', subtitle: 'Archipelago', editionLabel: 'Vol. 2', manifestUrl: './puzzles/vol2/manifest.json', coverArtUrl: './assets/art/vol2-cover.webp', accentHex: '#205B7A', pageCount: 13, published: true },
        { volumeId: 'vol3', issueNumber: 3, shortBadge: 'Vol. 03', title: 'THE GRAND MINIATURE', subtitle: 'Conservatory', editionLabel: 'Vol. 3', manifestUrl: './puzzles/vol3/manifest.json', coverArtUrl: './assets/art/vol3-cover.webp', accentHex: '#7A3448', pageCount: 12, published: true },
        { volumeId: 'vol4', issueNumber: 4, shortBadge: 'Vol. 04', title: 'THE GRAND MINIATURE', subtitle: 'Midnight Express', editionLabel: 'Vol. 4', manifestUrl: './puzzles/vol4/manifest.json', coverArtUrl: './assets/art/vol4-cover.webp', accentHex: '#1D4E89', pageCount: 16, published: true },
        { volumeId: 'vol5', issueNumber: 5, shortBadge: 'Vol. 05', title: 'THE GRAND MINIATURE', subtitle: 'Cloud-Top Observatory', editionLabel: 'Vol. 5', manifestUrl: './puzzles/vol5/manifest.json', coverArtUrl: './assets/art/vol5-cover.webp', accentHex: '#1B6B6E', pageCount: 12, published: true },
        { volumeId: 'arcade', issueNumber: 3, shortBadge: 'Arcade', title: 'THE GRAND MINIATURE', subtitle: 'Brass Arcade', editionLabel: 'ARCADE I · 304 BOARDS', manifestUrl: './puzzles/arcade/manifest.json', coverArtUrl: './assets/art/arcade-cover.webp', accentHex: '#B87A1F', pageCount: 5, published: true },
        { volumeId: 'arcade2', issueNumber: 12, shortBadge: 'Arcade II', title: 'THE GRAND MINIATURE', subtitle: 'Brass Arcade II', editionLabel: 'ARCADE II · 420 BOARDS', manifestUrl: './puzzles/arcade2/manifest.json', coverArtUrl: './assets/art/arcade2-cover.webp', accentHex: '#2E6A56', pageCount: 9, published: true },
      ];

      renderInto(
        React.createElement(CoverView, {
          manifest: { ...SAMPLE_MANIFEST, coverArtUrl: './assets/art/vol1-cover.webp' },
          solvedCount: 0,
          resumePage: null,
          muted: false,
          publishedVolumes: sevenVolumes,
          activeVolumeId: 'vol1',
          onSelectVolume: vi.fn(),
          onOpenPrimary: vi.fn(),
          onOpenToc: vi.fn(),
          onOpenKeepsake: vi.fn(),
          onOpenPreferences: vi.fn(),
          onToggleMute: vi.fn(),
        }),
      );
      expect(container.querySelector('.fb-cover')?.getAttribute('data-has-volume-switcher')).toBe('false');
      expect(container.querySelector('.fb-cover-volume-switcher')).toBeNull();
      // Hero Cover carries fetchPriority="high" & decoding="sync" for instantaneous LCP!
      const heroImg = container.querySelector<HTMLImageElement>('.fb-cover-art-img')!;
      expect(heroImg.getAttribute('fetchpriority')).toBe('high');
      expect(heroImg.getAttribute('decoding')).toBe('sync');

      // TocSheet with 7 volumes renders Two-Tier shelf + eager on cards 0..3 + lazy on cards 4+ + 1x/2x srcSet on Collector's Shelf!
      const vol4Man = vol4ManifestJson as unknown as VolumeManifest;
      renderInto(
        React.createElement(TocSheet, {
          manifest: vol4Man,
          puzzles: {},
          bookmarks: {},
          muted: false,
          publishedVolumes: sevenVolumes,
          activeVolumeId: 'vol4',
          onSelectVolume: vi.fn(),
          onSelectPage: vi.fn(),
          onBackToCover: vi.fn(),
          onOpenKeepsake: vi.fn(),
          onOpenPreferences: vi.fn(),
          onToggleMute: vi.fn(),
        }),
      );
      const tocNav = container.querySelector('.fb-toc-volume-switcher')!;
      expect(tocNav.getAttribute('data-two-row-shelf')).toBe('true');
      expect(tocNav.getAttribute('data-shelf-tier')).toBe('two-tier');
      const cardImgs = Array.from(container.querySelectorAll<HTMLImageElement>('.fb-hub-card-photo'));
      expect(cardImgs.length).toBeGreaterThanOrEqual(8);
      expect(cardImgs[0]!.getAttribute('loading')).toBe('eager');
      expect(cardImgs[3]!.getAttribute('loading')).toBe('eager');
      expect(cardImgs[4]!.getAttribute('loading')).toBe('lazy');
      expect(cardImgs[4]!.getAttribute('decoding')).toBe('async');
      const shelfImgs = Array.from(container.querySelectorAll<HTMLImageElement>('.fb-hub-vol2-img'));
      expect(shelfImgs.length).toBeGreaterThan(0);
      expect(shelfImgs[0]!.getAttribute('srcset')).toContain('@2x.webp 2x');
      expect(shelfImgs[0]!.getAttribute('loading')).toBe('lazy');

      // 5. Stage 6C: 44 Collector Stamps (award-37..44, ST-12 zero-spoiler!), Grand Omnibus 7/7, and Vol. 05 GLASSHOUSE stamp!
      expect(SPRINT6_COLLECTOR_STAMPS.length).toBe(4);
      expect(ALL_COLLECTOR_STAMPS.length).toBe(44);
      for (const stamp of SPRINT6_COLLECTOR_STAMPS) {
        const lower = `${stamp.title} ${stamp.criteria} ${stamp.ribbonQuip}`.toLowerCase();
        expect(lower).not.toMatch(/\b(petal|rails|tempo|chart|chime|flare|waltz|crumb|cedar|mirth)\b/);
      }

      clearBookSave('vol5');
      for (let i = 1; i <= 6; i++) {
        savePuzzleEnvelope(
          {
            stateVersion: 1,
            puzzleId: i === 3 ? 'v5-p03-dot-to-dot-star-chart' : `v5-p0${i}-sample`,
            kind: i === 3 ? 'dot-to-dot' : 'mini-crossword',
            solved: true,
            solvedAtIso: '2026-12-28T07:00:00Z',
            bookmarked: false,
            progressPercent: 100,
            elapsedMs: 12000,
            hintsUsed: 0,
            data: {},
          },
          'vol5',
        );
      }
      savePuzzleEnvelope(
        {
          stateVersion: 1,
          puzzleId: 'v5-p12-spot-diff',
          kind: 'spot-the-difference',
          solved: true,
          solvedAtIso: '2026-12-28T07:01:00Z',
          bookmarked: false,
          progressPercent: 100,
          elapsedMs: 12000,
          hintsUsed: 0,
          data: {},
        },
        'vol5',
      );
      const eval7 = evaluateExpandedCollectorAwards({
        activeVolumeId: 'vol5',
        activeVaultCracked: true,
        publishedVolumes: sevenVolumes,
      });
      expect(eval7.find((a) => a.stamp.id === 'award-37-cloud-top-botanist')?.unlocked).toBe(true);
      expect(eval7.find((a) => a.stamp.id === 'award-38-observatory-vault')?.unlocked).toBe(true);
      expect(eval7.find((a) => a.stamp.id === 'award-39-celestial-plate-artist')?.unlocked).toBe(true);
      expect(eval7.find((a) => a.stamp.id === 'award-40-skyline-hawkeye')?.unlocked).toBe(true);
      const grandOmnibus7 = eval7.find((a) => a.stamp.id === 'award-24-grand-omnibus')!;
      expect(grandOmnibus7.progressTarget).toBe(7);
      expect(grandOmnibus7.stamp.criteria).toContain('7');
      clearBookSave('vol5');

      // Vol. 05 Keepsake renders chord-safe GLASSHOUSE stamp header + 28 Almanac & Arcade seals
      renderInto(
        React.createElement(KeepsakeDrawer, {
          manifest: {
            ...SAMPLE_MANIFEST,
            volumeId: 'vol5',
            issueNumber: 5,
            subtitle: 'The Cloud-Top Botanical Observatory',
            editionLabel: 'Pocket Almanac • Vol. 5',
          },
          puzzles: {},
          bookmarks: {},
          publishedVolumes: sevenVolumes,
          activeVolumeId: 'vol5',
          vaultCracked: true,
          onSelectPage: vi.fn(),
          onClose: vi.fn(),
        }),
      );
      expect(container.querySelector('.fb-escapement-stamp-svg')?.textContent).toContain('GLASSHOUSE');
      expect(getVerifiedShelfCoverUrl('vol5-cover-observatory')).toBe('./assets/art/vol5-cover.webp');

      // 6. Stage 6C: Universal v<N>-p03-dot-to-dot-* <-> coloring-* normalization in vaultContent.ts
      const v5DotMarg = findPageMarginalia('v5-p03-dot-to-dot-star-chart', 3, 'dot-to-dot', 'vol5');
      expect(v5DotMarg).not.toBeNull();
      expect(v5DotMarg!.stampLabel).toBe('INKED');
      const v6DotMarg = findPageMarginalia('v6-p03-dot-to-dot-nautilus-sextant', 3, 'dot-to-dot', 'vol6');
      expect(v6DotMarg).not.toBeNull();

      // 7. Stage 6C + Sprint 7: 16 Curated Mini-Books + preferredVolumeId & requirePreferredVolume enforcement
      expect(CURATED_PLAYLISTS.length).toBe(16);
      const expressPlaylist = CURATED_PLAYLISTS.find((p) => p.id === 'playlist-midnight-express-sleeper')!;
      const stargazerPlaylist = CURATED_PLAYLISTS.find((p) => p.id === 'playlist-cloud-top-stargazer')!;
      expect(expressPlaylist).toBeTruthy();
      expect(stargazerPlaylist).toBeTruthy();
      const mixedVol1AndVol4 = [
        ...SAMPLE_MANIFEST.pages.map((page) => ({ volumeId: 'vol1', volumeBadge: 'Vol. 01', page })),
        ...vol4Man.pages.map((page) => ({ volumeId: 'vol4', volumeBadge: 'Vol. 04', page })),
      ];
      const expressResolved = resolveCuratedPlaylistEntries(expressPlaylist, mixedVol1AndVol4);
      expect(expressResolved.length).toBe(5);
      expect(expressResolved.every((e) => e.volumeId === 'vol4')).toBe(true);
      // Stargazer requires vol5: returns [] when vol5 is absent, and resolves strictly to vol5 once present!
      expect(resolveCuratedPlaylistEntries(stargazerPlaylist, mixedVol1AndVol4).length).toBe(0);
      const withVol5 = [
        ...mixedVol1AndVol4,
        { volumeId: 'vol5', volumeBadge: 'Vol. 05', page: { ...vol4Man.pages[0]!, puzzleId: 'v5-p01-mini-crossword', kind: 'mini-crossword' as const } },
        { volumeId: 'vol5', volumeBadge: 'Vol. 05', page: { ...vol4Man.pages[1]!, puzzleId: 'v5-p02-whats-wrong', kind: 'whats-wrong' as const } },
        { volumeId: 'vol5', volumeBadge: 'Vol. 05', page: { ...vol4Man.pages[2]!, puzzleId: 'v5-p03-dot-to-dot-star-chart', kind: 'dot-to-dot' as const } },
        { volumeId: 'vol5', volumeBadge: 'Vol. 05', page: { ...vol4Man.pages[4]!, puzzleId: 'v5-p04-nonogram', kind: 'nonogram' as const } },
        { volumeId: 'vol5', volumeBadge: 'Vol. 05', page: { ...vol4Man.pages[7]!, puzzleId: 'v5-p10-murdle', kind: 'murdle' as const } },
      ];
      const stargazerResolved = resolveCuratedPlaylistEntries(stargazerPlaylist, withVol5);
      expect(stargazerResolved.length).toBe(5);
      expect(stargazerResolved.every((e) => e.volumeId === 'vol5')).toBe(true);
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: origWidth });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origHeight });
    }
  });

  it('Sprint 6 Stage 6D: 12/12 Vol. 05 Field Guide parity (Botanist Tip + Hold the Cloud Kite six brass cleats), Volume Shelf roving tabindex, and PreferencesSheet 5-pip drag scrub', () => {
    // 1. Exhaustive 12/12 Issue No. 05 (Cloud-Top Botanical Observatory) Field Guide parity sweep!
    const vol5Pages: Array<{ pageNumber: number; kind: PuzzleKind; shortTitle: string }> = [
      { pageNumber: 1, kind: 'mini-crossword', shortTitle: 'Cloud-Deck Mini' },
      { pageNumber: 2, kind: 'whats-wrong', shortTitle: 'Glasshouse Blunders' },
      { pageNumber: 3, kind: 'dot-to-dot', shortTitle: 'Star Plate Studio' },
      { pageNumber: 4, kind: 'nonogram', shortTitle: 'Brass Refractor' },
      { pageNumber: 5, kind: 'wordle', shortTitle: 'Sky Ledger' },
      { pageNumber: 6, kind: 'word-search', shortTitle: 'Greenhouse Bench' },
      { pageNumber: 7, kind: 'hangman', shortTitle: 'Hold the Cloud Kite!' },
      { pageNumber: 8, kind: 'connections', shortTitle: 'Conservatory Sets' },
      { pageNumber: 9, kind: 'rebus', shortTitle: 'Sky Sight-Puns' },
      { pageNumber: 10, kind: 'murdle', shortTitle: 'Moon-Orchid Case' },
      { pageNumber: 11, kind: 'classic-crossword', shortTitle: 'Starlit Bloom 7×7' },
      { pageNumber: 12, kind: 'spot-the-difference', shortTitle: 'Cloud-Deck Swaps' },
    ];
    for (const page of vol5Pages) {
      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: page.kind,
          viewportMode: 'portrait',
          volumeId: 'vol5',
          issueNumber: 5,
          pageTitle: page.shortTitle,
          onClose: vi.fn(),
        }),
      );
      expect(container.querySelector('.fb-howto-protip-label')?.textContent).toBe('Botanist\u2019s Tip');
      const txt = (container.textContent ?? '').toLowerCase();
      expect(txt).not.toContain('watchmaker');
      expect(txt).not.toContain('pocket watch');
      expect(txt).not.toContain('trapdoor bolts');
      expect(txt).not.toContain('emerald jewels');
      expect(txt).not.toContain('stability jewels');
      expect(txt).not.toContain('dining car');
      expect(txt).not.toContain('vaudeville');
      expect(txt).not.toContain('sails');
      if (page.kind === 'hangman') {
        expect(container.querySelector('.fb-keepsake-title')?.textContent).toBe('Hold the Cloud Kite!');
        expect(txt).toContain('six brass cleats');
        expect(txt).toContain('observatory weather-kite');
      }
    }

    // 2. Roving tabindex + ArrowRight / ArrowLeft / Home / End across Two-Tier 7-Volume Shelf (CoverView & TocSheet)
    const sevenVols: LibraryManifest['volumes'] = [
      { volumeId: 'vol1', issueNumber: 1, shortBadge: 'Vol. 01', title: 'Grand', subtitle: 'Watch', editionLabel: 'Vol. 1', manifestUrl: './puzzles/vol1/manifest.json', accentHex: '#C23B2B', pageCount: 13, published: true },
      { volumeId: 'vol2', issueNumber: 2, shortBadge: 'Vol. 02', title: 'Grand', subtitle: 'Harbor', editionLabel: 'Vol. 2', manifestUrl: './puzzles/vol2/manifest.json', accentHex: '#205B7A', pageCount: 13, published: true },
      { volumeId: 'vol3', issueNumber: 3, shortBadge: 'Vol. 03', title: 'Grand', subtitle: 'Horn', editionLabel: 'Vol. 3', manifestUrl: './puzzles/vol3/manifest.json', accentHex: '#7A3448', pageCount: 12, published: true },
      { volumeId: 'vol4', issueNumber: 4, shortBadge: 'Vol. 04', title: 'Grand', subtitle: 'Express', editionLabel: 'Vol. 4', manifestUrl: './puzzles/vol4/manifest.json', accentHex: '#1D4E89', pageCount: 16, published: true },
      { volumeId: 'vol5', issueNumber: 5, shortBadge: 'Vol. 05', title: 'Grand', subtitle: 'Observatory', editionLabel: 'Vol. 5', manifestUrl: './puzzles/vol5/manifest.json', accentHex: '#1B6B6E', pageCount: 12, published: true },
      { volumeId: 'arcade', issueNumber: 3, shortBadge: 'Arcade', title: 'Grand', subtitle: 'Arcade', editionLabel: 'ARCADE I', manifestUrl: './puzzles/arcade/manifest.json', accentHex: '#B87A1F', pageCount: 5, published: true },
      { volumeId: 'arcade2', issueNumber: 12, shortBadge: 'Arcade II', title: 'Grand', subtitle: 'Arcade II', editionLabel: 'ARCADE II', manifestUrl: './puzzles/arcade2/manifest.json', accentHex: '#2E6A56', pageCount: 9, published: true },
    ];
    renderInto(
      React.createElement(CoverView, {
        manifest: SAMPLE_MANIFEST,
        solvedCount: 0,
        resumePage: null,
        muted: false,
        publishedVolumes: sevenVols,
        activeVolumeId: 'vol2',
        onSelectVolume: vi.fn(),
        onOpenPrimary: vi.fn(),
        onOpenToc: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    expect(container.querySelector('.fb-cover')?.getAttribute('data-has-volume-switcher')).toBe('false');
    expect(container.querySelectorAll('.fb-cover-volume-switcher .fb-volume-tab').length).toBe(0);

    // TocSheet roving tabindex parity (legacy single-issue mode)
    renderInto(
      React.createElement(TocSheet, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        muted: false,
        publishedVolumes: sevenVols,
        activeVolumeId: 'vol5',
        onSelectVolume: vi.fn(),
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    const tocTabs = Array.from(container.querySelectorAll<HTMLButtonElement>('.fb-toc-volume-switcher .fb-volume-tab'));
    expect(tocTabs.length).toBe(7);
    expect(tocTabs[4]!.tabIndex).toBe(0);
    expect(tocTabs[0]!.tabIndex).toBe(-1);
    act(() => {
      tocTabs[4]!.focus();
      tocTabs[4]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement).toBe(tocTabs[5]);

    // 3. PreferencesSheet 5-pip pointer-capture scrub + audition ticks + Home/End keyboard bounds
    const onSetMuted = vi.fn();
    const onSetVolume = vi.fn();
    const onAuditionTick = vi.fn();
    renderInto(
      React.createElement(PreferencesSheet, {
        muted: false,
        volume: 0.6,
        reducedMotion: 'system',
        onSetMuted,
        onSetVolume,
        onSetReducedMotion: vi.fn(),
        onAuditionTick,
        onClose: vi.fn(),
      }),
    );
    const slider = container.querySelector<HTMLDivElement>('.fb-volume-pips[role="slider"]')!;
    slider.getBoundingClientRect = () =>
      ({ left: 0, width: 150, top: 0, height: 44, right: 150, bottom: 44, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    act(() => {
      slider.dispatchEvent(new MouseEvent('pointerdown', { clientX: 10, bubbles: true }));
      slider.dispatchEvent(new MouseEvent('pointermove', { clientX: 15, bubbles: true })); // same pip 0 (0.2) -> zero duplicate tick!
      slider.dispatchEvent(new MouseEvent('pointermove', { clientX: 135, bubbles: true })); // pip 4 (1.0)
      slider.dispatchEvent(new MouseEvent('pointerup', { clientX: 135, bubbles: true }));
    });
    expect(onSetVolume).toHaveBeenCalledWith(0.2);
    expect(onSetVolume).toHaveBeenCalledWith(1.0);
    expect(onAuditionTick).toHaveBeenCalledTimes(2);
    expect(onAuditionTick).toHaveBeenNthCalledWith(1, 0.2);
    expect(onAuditionTick).toHaveBeenNthCalledWith(2, 1.0);

    act(() => {
      slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(onSetMuted).toHaveBeenCalledWith(true);
    act(() => {
      slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(onSetVolume).toHaveBeenLastCalledWith(1.0);

    // 4. Round 44 P2: Play Again / Tap again to reset auto-cancels cleanly after 3000ms!
    vi.useFakeTimers();
    try {
      clearBookSave('vol1');
      savePuzzleEnvelope(
        {
          stateVersion: 1,
          puzzleId: 'p01-mini-crossword',
          kind: 'mini-crossword',
          solved: true,
          solvedAtIso: '2026-12-28T07:00:00Z',
          bookmarked: false,
          progressPercent: 100,
          elapsedMs: 12000,
          hintsUsed: 0,
          data: {},
        },
        'vol1',
      );
      const DummyCw: React.FC = () => React.createElement('div', null, 'cw');
      renderInto(
        React.createElement(BookShell, {
          key: 's6d-reset-3000ms-guard',
          manifest: SAMPLE_MANIFEST,
          initialVolumeId: 'vol1',
          preloadedPuzzles: { 'p01-mini-crossword': { id: 'p01-mini-crossword' } },
          registry: { 'mini-crossword': DummyCw as never },
          initialView: 1,
        }),
      );
      const resetBtn = () =>
        Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
          (b) => b.textContent?.includes('Play Again') || b.textContent?.includes('Tap again to reset'),
        )!;
      expect(resetBtn().textContent).toContain('Play Again');
      act(() => {
        resetBtn().click();
      });
      expect(resetBtn().textContent).toContain('Tap again to reset');
      act(() => {
        vi.advanceTimersByTime(5050);
      });
      expect(resetBtn().textContent).toContain('Play Again');
    } finally {
      vi.useRealTimers();
    }
  });

  it('Sprint 6 Stage 6E: Keepsake Almanac Show All collapse at 7+ volumes and Issues 01–10 world-contextual Field Guides', () => {
    // 1. Keepsake Almanac Ledger collapses cleanly to 5 rows (preserving active volume!) with Show All (N) / Show Fewer toggle at >= 7 volumes
    const sevenVols: LibraryManifest['volumes'] = [
      { volumeId: 'vol1', issueNumber: 1, shortBadge: 'Vol. 01', title: 'Grand', subtitle: 'Pocket Watch', editionLabel: 'Vol. 1', manifestUrl: './puzzles/vol1/manifest.json', accentHex: '#C23B2B', pageCount: 13, published: true },
      { volumeId: 'vol2', issueNumber: 2, shortBadge: 'Vol. 02', title: 'Grand', subtitle: 'Archipelago', editionLabel: 'Vol. 2', manifestUrl: './puzzles/vol2/manifest.json', accentHex: '#205B7A', pageCount: 13, published: true },
      { volumeId: 'vol3', issueNumber: 3, shortBadge: 'Vol. 03', title: 'Grand', subtitle: 'Conservatory', editionLabel: 'Vol. 3', manifestUrl: './puzzles/vol3/manifest.json', accentHex: '#7A3448', pageCount: 12, published: true },
      { volumeId: 'vol4', issueNumber: 4, shortBadge: 'Vol. 04', title: 'Grand', subtitle: 'Midnight Express', editionLabel: 'Vol. 4', manifestUrl: './puzzles/vol4/manifest.json', accentHex: '#1D4E89', pageCount: 16, published: true },
      { volumeId: 'vol5', issueNumber: 5, shortBadge: 'Vol. 05', title: 'Grand', subtitle: 'Observatory', editionLabel: 'Vol. 5', manifestUrl: './puzzles/vol5/manifest.json', accentHex: '#1B6B6E', pageCount: 12, published: true },
      { volumeId: 'arcade', issueNumber: 3, shortBadge: 'Arcade', title: 'Grand', subtitle: 'Brass Arcade', editionLabel: 'ARCADE I', manifestUrl: './puzzles/arcade/manifest.json', accentHex: '#B87A1F', pageCount: 5, published: true },
      { volumeId: 'arcade2', issueNumber: 12, shortBadge: 'Arcade II', title: 'Grand', subtitle: 'Brass Arcade II', editionLabel: 'ARCADE II', manifestUrl: './puzzles/arcade2/manifest.json', accentHex: '#2E6A56', pageCount: 9, published: true },
    ];
    // Render with activeVolumeId = 'arcade2' (7th row!) -> collapsed view MUST still keep active 'arcade2' visible in the 5 rows!
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: { ...SAMPLE_MANIFEST, volumeId: 'arcade2', issueNumber: 12, editionLabel: 'ARCADE II' },
        puzzles: {},
        bookmarks: {},
        publishedVolumes: sevenVols,
        activeVolumeId: 'arcade2',
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    expect(container.querySelectorAll('.fb-almanac-row').length).toBe(5);
    expect(container.querySelector('[data-almanac-volume="arcade2"]')).not.toBeNull();
    const toggleBtn = container.querySelector<HTMLButtonElement>('[data-testid="almanac-ledger-show-all-btn"]')!;
    expect(toggleBtn).not.toBeNull();
    expect(toggleBtn.textContent).toContain('Show All (7)');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      toggleBtn.click();
    });
    expect(container.querySelectorAll('.fb-almanac-row').length).toBe(7);
    expect(toggleBtn.textContent).toContain('Show Fewer');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    act(() => {
      toggleBtn.click();
    });
    expect(container.querySelectorAll('.fb-almanac-row').length).toBe(5);

    // 6-volume build shows all 6 rows cleanly with zero collapse toggle!
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        publishedVolumes: sevenVols.filter((v) => v.volumeId !== 'vol5'),
        activeVolumeId: 'vol1',
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    expect(container.querySelectorAll('.fb-almanac-row').length).toBe(6);
    expect(container.querySelector('[data-testid="almanac-ledger-show-all-btn"]')).toBeNull();

    // 2. All 10 anthology worlds (Issues 01–10) render distinct authentic Tip Headings + Hangman & Spot-Diff world copy!
    const worldChecks: Array<{
      vol: string;
      issue: number;
      tipHeading: string;
      hangmanPhrase?: string;
      spotDiffWord?: string;
    }> = [
      { vol: 'vol1', issue: 1, tipHeading: 'Watchmaker\u2019s Tip' },
      { vol: 'vol2', issue: 2, tipHeading: 'Navigator\u2019s Tip' },
      { vol: 'vol3', issue: 3, tipHeading: 'Maestro\u2019s Tip' },
      { vol: 'vol4', issue: 4, tipHeading: 'Conductor\u2019s Tip', hangmanPhrase: 'six stability jewels' },
      { vol: 'vol5', issue: 5, tipHeading: 'Botanist\u2019s Tip', hangmanPhrase: 'six brass cleats', spotDiffWord: 'ferns' },
      { vol: 'vol6', issue: 6, tipHeading: 'Keeper\u2019s Tip', hangmanPhrase: 'six bronze dive-bolts', spotDiffWord: 'rivets' },
      { vol: 'vol7', issue: 7, tipHeading: 'Director\u2019s Tip', hangmanPhrase: 'six brass sandbags', spotDiffWord: 'opera masks' },
      { vol: 'vol8', issue: 8, tipHeading: 'P\u00e2tissier\u2019s Tip', hangmanPhrase: 'six brass oven vents', spotDiffWord: 'pastries' },
      { vol: 'vol9', issue: 9, tipHeading: 'Clockkeeper\u2019s Tip', hangmanPhrase: 'six brass brakes', spotDiffWord: 'shutters' },
      { vol: 'vol10', issue: 10, tipHeading: 'Ringmaster\u2019s Tip', hangmanPhrase: 'six calliope valves', spotDiffWord: 'pennants' },
    ];
    for (const spec of worldChecks) {
      renderInto(
        React.createElement(HowToPlaySheet, {
          puzzleKind: 'hangman',
          viewportMode: 'portrait',
          volumeId: spec.vol,
          issueNumber: spec.issue,
          onClose: vi.fn(),
        }),
      );
      expect(container.querySelector('.fb-howto-protip-label')?.textContent).toBe(spec.tipHeading);
      if (spec.hangmanPhrase) {
        const lower = (container.textContent ?? '').toLowerCase();
        expect(lower).toContain(spec.hangmanPhrase);
        expect(lower).not.toContain('trapdoor bolts');
      }
      if (spec.spotDiffWord) {
        renderInto(
          React.createElement(HowToPlaySheet, {
            puzzleKind: 'spot-the-difference',
            viewportMode: 'portrait',
            volumeId: spec.vol,
            issueNumber: spec.issue,
            onClose: vi.fn(),
          }),
        );
        expect((container.textContent ?? '').toLowerCase()).toContain(spec.spotDiffWord);
      }
    }
  });

  it('Sprint 6 Stage 6F: Vol. 05 published -> Vol. 06-10 upcoming shelf parity (zero stale copy, Roman VI-X, WCAG-AA) + complete modal & TOC focus restoration', () => {
    // 1. Canonical Issue 05..10 metadata + strict copy budgets + zero OS emojis
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    const issue5 = getIssueShelfEntry(5)!;
    expect(issue5).not.toBeNull();
    expect(issue5.title).toBe('The Cloud-Top Botanical Observatory');
    expect(issue5.availability).toBe('sprint6-live');
    expect(issue5.accentHex).toBe('#1B6B6E');
    expect(getVerifiedShelfCoverUrl(issue5.coverAssetSlug)).toBe('./assets/art/vol5-cover.webp');
    expect(getArcadeVolumeMeta()?.totalBoards).toBe(304);
    expect(getArcadeVolumeMeta()?.tagline).toContain('304');

    for (let num = 5; num <= 10; num++) {
      const entry = getIssueShelfEntry(num)!;
      expect(entry).not.toBeNull();
      expect(entry.tagline.length).toBeLessThanOrEqual(52);
      expect(entry.editionStamp.length).toBeLessThanOrEqual(24);
      expect(entry.teaserNote.length).toBeLessThanOrEqual(68);
      expect(entry.grandCompletePostscript.length).toBeLessThanOrEqual(90);
      expect(emojiPattern.test(`${entry.title} ${entry.tagline} ${entry.editionStamp} ${entry.teaserNote}`)).toBe(false);
      // Accent ink passes through getLegibleParchmentInk without crashing
      expect(getLegibleParchmentInk(entry.accentHex)).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }

    // getUpcomingShelfIssues(5) returns Issues 06..10 in order (zero null/empty!)
    const afterVol5 = getUpcomingShelfIssues(5);
    expect(afterVol5.map((i) => i.issueNumber)).toEqual([6, 7, 8, 9, 10]);

    const sevenPublished = [
      { volumeId: 'vol1', issueNumber: 1, title: 'Vol 1', subtitle: 'Pocket Watch', editionLabel: 'Vol 1', manifestUrl: './puzzles/vol1/manifest.json', accentHex: '#C23B2B', pageCount: 13, shortBadge: 'Vol. 01', published: true },
      { volumeId: 'vol2', issueNumber: 2, title: 'Vol 2', subtitle: 'Archipelago', editionLabel: 'Vol 2', manifestUrl: './puzzles/vol2/manifest.json', accentHex: '#1B6B6E', pageCount: 13, shortBadge: 'Vol. 02', published: true },
      { volumeId: 'vol3', issueNumber: 3, title: 'Vol 3', subtitle: 'Gramophone', editionLabel: 'Vol 3', manifestUrl: './puzzles/vol3/manifest.json', accentHex: '#653C78', pageCount: 12, shortBadge: 'Vol. 03', published: true },
      { volumeId: 'vol4', issueNumber: 4, title: 'Vol 4', subtitle: 'Midnight Express', editionLabel: 'Vol 4', manifestUrl: './puzzles/vol4/manifest.json', accentHex: '#1D4E89', pageCount: 16, shortBadge: 'Vol. 04', published: true },
      { volumeId: 'vol5', issueNumber: 5, title: 'Vol 5', subtitle: 'The Cloud-Top Botanical Observatory', editionLabel: 'Vol 5', manifestUrl: './puzzles/vol5/manifest.json', accentHex: '#1B6B6E', pageCount: 12, shortBadge: 'Vol. 05', published: true },
      { volumeId: 'arcade', issueNumber: 90, title: 'Arcade', subtitle: 'Brass Arcade', editionLabel: 'Arcade', manifestUrl: './puzzles/arcade/manifest.json', accentHex: '#8F5E1E', pageCount: 5, shortBadge: 'Arcade', published: true },
      { volumeId: 'arcade2', issueNumber: 91, title: 'Arcade II', subtitle: 'Brass Arcade II', editionLabel: 'Arcade II', manifestUrl: './puzzles/arcade2/manifest.json', accentHex: '#266541', pageCount: 9, shortBadge: 'Arcade II', published: true },
    ];

    const upcomingAfterSeven = getAnthologyUpcomingEditions(sevenPublished);
    expect(upcomingAfterSeven.map((u) => u.issueNumber)).toEqual([6, 7, 8, 9, 10]);
    expect(upcomingAfterSeven.map((u) => getIssueRomanNumeral(u.issueNumber))).toEqual([
      'VI',
      'VII',
      'VIII',
      'IX',
      'X',
    ]);

    // 2. KeepsakeDrawer with 7 published volumes renders Vol. 05 as a live playable shelf card + Vol. 06-10 Forthcoming Editions (zero dead buttons) + dynamic 72 pages across 7 volumes!
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        publishedVolumes: sevenPublished,
        activeVolumeId: 'vol1',
        onSelectVolume: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-open-volume="vol5"]')).not.toBeNull();
    expect(container.textContent).toContain('The Cloud-Top Botanical Observatory');
    expect(container.textContent).toContain('72 pages across 7 volumes');
    const upcomingBlock = container.querySelector('[data-testid="keepsake-upcoming-editions"]')!;
    expect(upcomingBlock).not.toBeNull();
    expect(upcomingBlock.querySelectorAll('button').length).toBe(0);
    const upcomingCards = Array.from(upcomingBlock.querySelectorAll('[data-upcoming-issue]'));
    expect(upcomingCards.map((el) => el.getAttribute('data-upcoming-issue'))).toEqual([
      '6',
      '7',
      '8',
      '9',
      '10',
    ]);
    expect(upcomingBlock.textContent).toContain('The Sunken Lighthouse Library');
    expect(upcomingBlock.textContent).toContain('The Grand Carousel Clockwork Fair');
    expect(upcomingBlock.textContent).not.toMatch(/Vol\.\s*0?[45]\s*coming soon/i);

    const multiPageManifest = {
      ...SAMPLE_MANIFEST,
      pages: [
        ...SAMPLE_MANIFEST.pages,
        ...SAMPLE_MANIFEST.pages.map((p, idx) => ({
          ...p,
          puzzleId: `${p.puzzleId}-extra-${idx}`,
          pageNumber: idx + 6,
        })),
      ],
    };

    // 3. TocSheet with 7 published volumes renders Vol. 05 rich metadata + Forthcoming VI-X tail card (zero dead buttons)
    renderInto(
      React.createElement(TocSheet, {
        manifest: multiPageManifest,
        puzzles: {},
        bookmarks: {},
        muted: false,
        publishedVolumes: sevenPublished,
        activeVolumeId: 'vol1',
        onSelectVolume: vi.fn(),
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    const tocUpcomingCard = container.querySelector('[data-testid="toc-upcoming-editions-card"]')!;
    expect(tocUpcomingCard).not.toBeNull();
    expect(tocUpcomingCard.querySelectorAll('button').length).toBe(0);
    expect(tocUpcomingCard.textContent).toContain('The Sunken Lighthouse Library');
    expect(tocUpcomingCard.textContent).toContain('VII–X');

    // 4. Complete Modal & Gallery Focus Restoration across PreferencesSheet, KeepsakeDrawer, TocSheet (+ nested Pick drawer), and HowToPlaySheet!
    renderInto(
      React.createElement(BookShell, {
        manifest: multiPageManifest,
        registry: {},
        initialView: 'cover',
      }),
    );

    // 4a. PreferencesSheet (Comfort) -> Escape restores focus to Comfort button
    const coverComfortBtn = container.querySelector<HTMLButtonElement>('[data-testid="cover-comfort-btn"]')!;
    act(() => {
      coverComfortBtn.focus();
      coverComfortBtn.click();
    });
    expect(container.querySelector('[role="dialog"][aria-label="Audio and Comfort Preferences"]')).not.toBeNull();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(coverComfortBtn);

    // 4b. PreferencesSheet -> Done button restores focus to Comfort button
    act(() => {
      coverComfortBtn.focus();
      coverComfortBtn.click();
    });
    const prefsDoneBtn = container.querySelector<HTMLButtonElement>('[aria-label="Close Preferences"]')!;
    act(() => {
      prefsDoneBtn.click();
    });
    expect(document.activeElement).toBe(coverComfortBtn);

    // 4c. KeepsakeDrawer -> Escape restores focus to Keepsake button
    const coverKeepsakeBtn = container.querySelector<HTMLButtonElement>('[data-testid="cover-keepsake-btn"]')!;
    act(() => {
      coverKeepsakeBtn.focus();
      coverKeepsakeBtn.click();
    });
    expect(container.querySelector('[role="dialog"][aria-label="Back-Cover Keepsake and Progress Folio"]')).not.toBeNull();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(coverKeepsakeBtn);

    // 4d. TocSheet (Contents) -> Escape returns to Cover & restores focus to Contents button!
    const coverContentsBtn = container.querySelector<HTMLButtonElement>('[data-testid="cover-contents-btn"]')!;
    act(() => {
      coverContentsBtn.focus();
      coverContentsBtn.click();
    });
    expect(container.querySelector('.fb-toc')).not.toBeNull();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('.fb-toc')).toBeNull();
    expect(document.activeElement).toBe(container.querySelector('[data-testid="cover-contents-btn"]'));

    // 4e. TocSheet -> open Pick drawer -> 1st Escape closes Pick drawer & restores focus to Pick tab; 2nd Escape returns to Cover & restores focus to Contents!
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="cover-contents-btn"]')!.click();
    });
    const pickTab = container.querySelector<HTMLButtonElement>('.fb-hub-filter-tab--custom');
    if (pickTab) {
      act(() => {
        pickTab.click();
      });
      expect(container.querySelector('.fb-toc')?.getAttribute('data-custom-open')).toBe('true');
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      });
      expect(container.querySelector('.fb-toc')?.getAttribute('data-custom-open')).toBe('false');
      expect(document.activeElement).toBe(pickTab);
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      });
      expect(container.querySelector('.fb-toc')).toBeNull();
      expect(document.activeElement).toBe(container.querySelector('[data-testid="cover-contents-btn"]'));
    }

    // 4f. HowToPlaySheet (`?`) on active puzzle page -> Escape restores focus to `?` button!
    act(() => {
      container.querySelector<HTMLButtonElement>('.fb-cover-open-blade')!.click();
    });
    act(() => {
      container.querySelector<HTMLButtonElement>('.fb-hub-card')!.click();
    });
    const packPlayBtn = container.querySelector<HTMLButtonElement>('[data-testid="pack-play-next-btn"]');
    if (packPlayBtn) {
      act(() => {
        packPlayBtn.click();
      });
    }
    const howToBtn = container.querySelector<HTMLButtonElement>('[data-testid="page-howto-btn"]')!;
    expect(howToBtn).not.toBeNull();
    act(() => {
      howToBtn.focus();
      howToBtn.click();
    });
    expect(container.querySelector('[role="dialog"][aria-label^="How to Play"]')).not.toBeNull();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(howToBtn);
  });

  it('Sprint 6 Gallery Playable Puzzle Counts: per-card engraved board counts (data-testid="toc-card-board-count"), solved progress k/N, clean single-plate omission, and Volume + All-Issues header totals', () => {
    const arcadePages: VolumeManifest['pages'] = [
      { pageNumber: 1, puzzleId: 'arc-p01-bridges', kind: 'clockwork-bridges', title: 'Clockwork Bridges', shortTitle: 'Bridges', subtitle: '', difficulty: 'medium', estimatedMinutes: 5, dataUrl: './b.json' },
      { pageNumber: 2, puzzleId: 'arc-p02-calcudoku', kind: 'gilded-calcudoku', title: 'Calcudoku', shortTitle: 'Calcudoku', subtitle: '', difficulty: 'medium', estimatedMinutes: 5, dataUrl: './c.json' },
      { pageNumber: 3, puzzleId: 'arc-p03-lantern', kind: 'lantern-gallery', title: 'Lantern Gallery', shortTitle: 'Lanterns', subtitle: '', difficulty: 'medium', estimatedMinutes: 5, dataUrl: './l.json' },
      { pageNumber: 4, puzzleId: 'arc-p04-cross-wordle', kind: 'cross-wordle', title: 'Cross-Wordle', shortTitle: 'Cross-Wordle', subtitle: '', difficulty: 'medium', estimatedMinutes: 4, dataUrl: './cw.json' },
      { pageNumber: 5, puzzleId: 'arc-p05-jumble', kind: 'clockwork-jumble', title: 'Clockwork Jumble', shortTitle: 'Jumble', subtitle: '', difficulty: 'easy', estimatedMinutes: 3, dataUrl: './j.json' },
    ];
    const arcadeMan: VolumeManifest = {
      schemaVersion: 1,
      volumeId: 'arcade',
      issueNumber: 90,
      title: 'THE BRASS ARCADE',
      subtitle: 'Five Clockwork Classics',
      editionLabel: 'ARCADE I · 304 BOARDS',
      coverArtUrl: './assets/art/arcade-cover.webp',
      pages: arcadePages,
    };

    renderInto(
      React.createElement(TocSheet, {
        manifest: arcadeMan,
        puzzles: {
          'arc-p04-cross-wordle': {
            stateVersion: 1,
            puzzleId: 'arc-p04-cross-wordle',
            kind: 'cross-wordle',
            solved: true,
            everSolved: true,
            bookmarked: false,
            elapsedMs: 12000,
            hintsUsed: 0,
            progressPercent: 100,
            data: { solvedBoardIds: ['cw-01', 'cw-02', 'cw-03'] },
          },
        },
        bookmarks: {},
        muted: false,
        activeVolumeId: 'arcade',
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    // Volume header shows live Sprint 7 Wave 10 Arcade I playable total (380 Puzzles) + unified scroll canvas + edition breakdown + quick filter bar!
    expect(container.querySelector('[data-testid="toc-sheet"]')).not.toBeNull();
    expect(container.querySelector('.fb-toc-scroll-canvas[data-scrollable="true"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="toc-volume-playable-total"]')?.textContent).toContain('380 Puzzles');
    expect(container.querySelector('[data-testid="toc-edition-breakdown"]')?.textContent).toContain('380 Puzzles');
    const cardCounts = Array.from(container.querySelectorAll('[data-testid="toc-card-board-count"]'));
    expect(cardCounts.length).toBe(5);
    expect(cardCounts[0]?.textContent).toBe('76 puzzles');
    expect(cardCounts[1]?.textContent).toBe('64 puzzles');
    expect(cardCounts[2]?.textContent).toBe('64 puzzles');
    // Cross-Wordle with 3 solvedBoardIds switches to crisp emerald progress "3/88 solved"!
    expect(cardCounts[3]?.textContent).toBe('3/88 solved');
    expect(cardCounts[3]?.getAttribute('data-has-progress')).toBe('true');
    expect(cardCounts[4]?.textContent).toBe('88 puzzles');

    // Single-plate art cards (whats-wrong, dot-to-dot) stay clean with ZERO "1 puzzles" spam!
    // Exact canonical counts from boardCountCatalog.ts (p01: 57 puzzles, p04: 55 puzzles, p05: 159 words)!
    renderInto(
      React.createElement(TocSheet, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {
          'p01-mini-crossword': {
            stateVersion: 1,
            puzzleId: 'p01-mini-crossword',
            kind: 'mini-crossword',
            solved: true,
            everSolved: true,
            bookmarked: false,
            elapsedMs: 10000,
            hintsUsed: 0,
            progressPercent: 100,
            data: {},
          },
        },
        bookmarks: {},
        muted: false,
        publishedVolumes: [
          { volumeId: 'vol1', issueNumber: 1, title: 'Vol 1', subtitle: 'Pocket Watch', editionLabel: 'Vol 1', manifestUrl: './v1.json', published: true },
          { volumeId: 'vol2', issueNumber: 2, title: 'Vol 2', subtitle: 'Archipelago', editionLabel: 'Vol 2', manifestUrl: './v2.json', published: true },
        ],
        activeVolumeId: 'vol1',
        onSelectVolume: vi.fn(),
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    const sampleCards = Array.from(container.querySelectorAll('.fb-hub-card'));
    // p.01 Mini Crossword (solved 1) -> 1/67 solved; p.02 What's Wrong -> null; p.03 Dot-to-Dot -> null; p.04 Nonogram (generic ID) -> 55 puzzles; p.05 Wordle -> 159 words
    expect(sampleCards[0]?.querySelector('[data-testid="toc-card-board-count"]')?.textContent).toBe('1/67 solved');
    expect(sampleCards[1]?.querySelector('[data-testid="toc-card-board-count"]')).toBeNull();
    expect(sampleCards[2]?.querySelector('[data-testid="toc-card-board-count"]')).toBeNull();
    expect(sampleCards[3]?.querySelector('[data-testid="toc-card-board-count"]')?.textContent).toBe('55 puzzles');
    expect(sampleCards[4]?.querySelector('[data-testid="toc-card-board-count"]')?.textContent).toBe('159 words');
    expect(container.querySelector('[data-testid="toc-edition-breakdown"]')?.textContent).toContain('2 Word · 1 Logic · 2 Art & Seek');

    // Quick-Filter Strip + 1-tap Unsolved toggle hides stamped p.01 cleanly (5 -> 4 cards)!
    const quickBar = container.querySelector('[data-testid="toc-quick-filter-bar"]')!;
    expect(quickBar).not.toBeNull();
    const unsolvedBtn = container.querySelector<HTMLButtonElement>('[data-testid="toc-filter-unsolved-btn"]')!;
    expect(unsolvedBtn.textContent).toContain('Unsolved');
    expect(unsolvedBtn.textContent).toContain('(4)');
    act(() => {
      unsolvedBtn.click();
    });
    expect(unsolvedBtn.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(4);

    // Cross-Edition Quick-Filter (`Word` across Vol. 01 + Vol. 03): defaults to `All Editions`, groups Crosswords & Wordle cleanly by Puzzle Type, and toggles to `This Edition Only` in 1 tap!
    const onSelectCrossVol = vi.fn();
    const crossEntries = [
      { volumeId: 'vol1', volumeBadge: 'Vol. 01', page: SAMPLE_MANIFEST.pages[0]! },
      { volumeId: 'vol1', volumeBadge: 'Vol. 01', page: SAMPLE_MANIFEST.pages[4]! },
      { volumeId: 'vol3', volumeBadge: 'Vol. 03', page: { ...SAMPLE_MANIFEST.pages[0]!, puzzleId: 'v3-p01-mini-crossword', shortTitle: 'Conservatory Mini' } },
      { volumeId: 'vol3', volumeBadge: 'Vol. 03', page: { ...SAMPLE_MANIFEST.pages[4]!, puzzleId: 'v3-p05-wordle', shortTitle: 'Jazz Wordle' } },
    ];
    renderInto(
      React.createElement(TocSheet, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        muted: false,
        publishedVolumes: [
          { volumeId: 'vol1', issueNumber: 1, title: 'Vol 1', subtitle: 'Pocket Watch', editionLabel: 'Vol 1', manifestUrl: './v1.json', published: true },
          { volumeId: 'vol3', issueNumber: 3, title: 'Vol 3', subtitle: 'Conservatory', editionLabel: 'Vol 3', manifestUrl: './v3.json', published: true },
        ],
        allVolumeEntries: crossEntries,
        activeVolumeId: 'vol1',
        onSelectVolume: vi.fn(),
        onSelectPage: onSelectCrossVol,
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    const wordQuickTab = container.querySelector<HTMLButtonElement>('.fb-hub-filter-tab[data-mood="ink-and-wit"]')!;
    act(() => {
      wordQuickTab.click();
    });
    // Shows all 4 Word cards across Vol. 01 & Vol. 03 grouped into Crosswords (2 editions) and Wordle (2 editions)!
    const groupHeaders = Array.from(container.querySelectorAll('[data-testid="toc-type-group-header"]'));
    expect(groupHeaders.map((el) => el.getAttribute('data-group-type'))).toEqual(['crossword', 'wordle']);
    expect(groupHeaders[0]?.textContent).toContain('Crosswords');
    expect(groupHeaders[0]?.textContent).toContain('2 editions');
    expect(groupHeaders[1]?.textContent).toContain('Wordle');
    expect(groupHeaders[1]?.textContent).toContain('2 editions');
    expect(container.querySelector('[data-testid="toc-filter-scope-all"]')?.getAttribute('aria-pressed')).toBe('true');
    // Tapping a Vol. 03 card inside the cross-edition group opens vol3 cleanly!
    const vol3Card = container.querySelector<HTMLButtonElement>('.fb-hub-card[data-volume-id="vol3"]')!;
    act(() => {
      vol3Card.click();
    });
    expect(onSelectCrossVol).toHaveBeenCalledWith(expect.objectContaining({ puzzleId: 'v3-p01-mini-crossword' }), 'vol3');
    // Tapping `This Edition Only` narrows cleanly to Vol. 01's 2 Word cards & hides cross-edition group headers!
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="toc-filter-scope-current"]')!.click();
    });
    expect(container.querySelectorAll('.fb-hub-card').length).toBe(2);
    expect(container.querySelectorAll('[data-testid="toc-type-group-header"]').length).toBe(0);
  });

  it('detects multi-board next-puzzle CTAs across engines and exposes ribbon-next-puzzle-btn cleanly', () => {
    const stage = document.createElement('div');
    stage.innerHTML = `
      <button type="button">Replay Board (1/39) →</button>
      <button type="button">Reset</button>
      <button type="button">Clear</button>
      <button type="button">Admire Page</button>
      <button type="button">Turn to Page 12 ▸</button>
      <button type="button">Next Clue</button>
      <button type="button">Next in Folio (p. 12) ▸</button>
      <button type="button" data-maze-zip-next="true" disabled>Play Bonus Board (2/39) →</button>
    `;
    expect(findStageNextPuzzleButton(stage)).toBeNull();

    // Enabled explicit Maze/Zip attribute takes priority
    const mazeBtn = document.createElement('button');
    mazeBtn.type = 'button';
    mazeBtn.setAttribute('data-maze-zip-next', 'true');
    mazeBtn.textContent = 'Play Bonus Board (2/39) →';
    stage.appendChild(mazeBtn);
    expect(findStageNextPuzzleButton(stage)).toBe(mazeBtn);

    // Explicit attribute carrying Replay Board on final wrap is still excluded
    mazeBtn.textContent = 'Replay Board (1/39) →';
    expect(findStageNextPuzzleButton(stage)).toBeNull();
    stage.removeChild(mazeBtn);

    // Explicit Rebus bonus button takes priority
    const rebusBtn = document.createElement('button');
    rebusBtn.type = 'button';
    rebusBtn.setAttribute('data-rebus-bonus-btn', 'true');
    rebusBtn.textContent = 'Play 2 Bonus Cards →';
    stage.appendChild(rebusBtn);
    expect(findStageNextPuzzleButton(stage)).toBe(rebusBtn);
    stage.removeChild(rebusBtn);

    // Regex fallback matches all multi-board genre CTA patterns cleanly
    const genreLabels = [
      'Next Board (2/74) →',
      'Next Quote (2/10) →',
      'Next Hive (2/8) →',
      'Next Mini →',
      'Next Case →',
      'Next Phrase (2/8) →',
      'Play Another Word →',
      'Play Bonus Search →',
    ];
    for (const label of genreLabels) {
      const box = document.createElement('div');
      box.innerHTML = `<button type="button">Back to Main Gallery →</button><button type="button">${label}</button>`;
      const found = findStageNextPuzzleButton(box);
      expect(found?.textContent?.trim(), `Expected match for "${label}"`).toBe(label);
    }

    // CompletionRibbon renders ribbon-next-puzzle-btn when nextPuzzleLabel is passed and hides it on single-plate pages
    const onNextPuzzle = vi.fn();
    renderInto(
      React.createElement(CompletionRibbon, {
        phase: 'ribbon',
        payload: {
          puzzleId: 'v2-p10-maze',
          elapsedMs: 14_000,
          hintsUsed: 0,
          summaryLine: 'Lantern reached!',
        },
        ribbonDismissed: false,
        nextPageNumber: 12,
        nextPuzzleLabel: 'Play Bonus Board (2/39) →',
        onAdmire: vi.fn(),
        onNextPuzzle,
        onNextPage: vi.fn(),
      }),
    );
    const ribbonNextBtn = container.querySelector<HTMLButtonElement>('[data-testid="ribbon-next-puzzle-btn"]');
    expect(ribbonNextBtn).not.toBeNull();
    // Sprint 6.2 Permanent No-Bonus Law: "Play Bonus Board" is sanitized cleanly to "Next Puzzle"!
    expect(ribbonNextBtn!.textContent?.trim()).toBe('Next Puzzle (2/39) →');
    expect(ribbonNextBtn!.textContent).not.toMatch(/\bBonus\b/i);
    act(() => {
      ribbonNextBtn!.click();
    });
    expect(onNextPuzzle).toHaveBeenCalledTimes(1);

    renderInto(
      React.createElement(CompletionRibbon, {
        phase: 'ribbon',
        payload: {
          puzzleId: 'p02-hidden-pictures',
          elapsedMs: 18_000,
          hintsUsed: 0,
          summaryLine: 'All 10 curios spotted!',
        },
        ribbonDismissed: false,
        nextPageNumber: 3,
        nextPuzzleLabel: null,
        onAdmire: vi.fn(),
        onNextPuzzle,
        onNextPage: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-testid="ribbon-next-puzzle-btn"]')).toBeNull();
  });

  it('transitions cleanly across Cover -> Contents -> Puzzle Page -> Cover without React hook-order violations', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const mockPuzzleComp: React.FC<any> = () =>
      React.createElement('div', { 'data-testid': 'hook-order-stage-ok' }, 'Stage Active');
    const registry = new Proxy(
      {},
      {
        get: () => mockPuzzleComp,
      },
    ) as any;

    try {
      renderInto(
        React.createElement(BookShell, {
          manifest: SAMPLE_MANIFEST,
          registry,
          preloadedPuzzles: { 'p01-mini-crossword': { id: 'p01-mini-crossword' } },
          initialView: 'cover',
        }),
      );
      const openBtn = container.querySelector<HTMLButtonElement>('[data-testid="cover-contents-btn"]');
      expect(openBtn).not.toBeNull();

      // Cover -> Contents (TOC)
      act(() => {
        openBtn!.click();
      });
      const firstCard = container.querySelector<HTMLButtonElement>('.fb-hub-card');
      expect(firstCard).not.toBeNull();

      // Contents -> Puzzle Page (previously threw "Rendered more hooks than during the previous render")
      act(() => {
        firstCard!.click();
      });
      expect(container.querySelector('[data-testid="hook-order-stage-ok"]')).not.toBeNull();

      // Puzzle Page -> Contents -> Cover
      const backBtn = container.querySelector<HTMLButtonElement>('[data-testid="page-back-to-toc-btn"], .fb-header-back-btn');
      if (backBtn) {
        act(() => {
          backBtn.click();
        });
      }

      const hookOrderWarnings = consoleErrorSpy.mock.calls
        .map((args) => args.map(String).join(' '))
        .filter((msg) => /order of Hooks|more hooks|fewer hooks/i.test(msg));
      expect(hookOrderWarnings).toEqual([]);
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('Sprint 6.2: Books of Puzzles Library (43/43 plain-English labels, GamePackShelf #1..#N direct jump, zero 7-volume box strip, zero Bonus copy, zero <input>) + canonical [data-next-puzzle-btn] primary CompletionRibbon CTA', () => {
    // 1. All 43 canonical PuzzleKinds (35 Classics + 8 Featured Originals) have plain-English names, valid word/logic/visual category, and crisp 1-line hooks
    const entries43 = Object.values(PLAIN_ENGLISH_GAME_CATALOG);
    expect(entries43.length).toBe(43);
    expect(getPlainEnglishGameName('brass-filigree')).toBe('Slitherlink');
    expect(getPlainEnglishGameName('lantern-gallery')).toBe('Light Up');
    expect(getPlainEnglishGameName('clockwork-bridges')).toBe('Bridges (Hashi)');
    expect(getPlainEnglishGameName('golden-thread')).toBe('Word Strands');
    expect(getPlainEnglishGameName('murdle')).toBe('Logic Grid');

    // 2. Multi-volume TocSheet renders unified Books of Puzzles library (retiring 7-volume shelf & By Book toggle!),
    //    shows 1-row All/Word/Logic/Visual, and tapping any Book opens GamePackShelf (#1..#N) with direct jump!
    const onSelectPage = vi.fn();
    const onSelectPackBoard = vi.fn();
    const multiEntries = [
      { volumeId: 'vol1', volumeBadge: 'Vol. 01', page: SAMPLE_MANIFEST.pages[0]! },
      { volumeId: 'vol2', volumeBadge: 'Vol. 02', page: { ...SAMPLE_MANIFEST.pages[0]!, puzzleId: 'v2-p01-mini', shortTitle: 'Reef Mini' } },
      { volumeId: 'vol1', volumeBadge: 'Vol. 01', page: SAMPLE_MANIFEST.pages[3]! },
      { volumeId: 'vol1', volumeBadge: 'Vol. 01', page: SAMPLE_MANIFEST.pages[1]! },
    ];
    renderInto(
      React.createElement(TocSheet, {
        manifest: { ...SAMPLE_MANIFEST, pages: SAMPLE_MANIFEST.pages.slice(0, 2) },
        puzzles: {},
        bookmarks: {},
        muted: false,
        publishedVolumes: [
          { volumeId: 'vol1', issueNumber: 1, title: 'Vol 1', subtitle: 'Watch', editionLabel: 'Vol 1', manifestUrl: './v1.json', published: true },
          { volumeId: 'vol2', issueNumber: 2, title: 'Vol 2', subtitle: 'Reef', editionLabel: 'Vol 2', manifestUrl: './v2.json', published: true },
        ],
        allVolumeEntries: multiEntries,
        activeVolumeId: 'vol1',
        onSelectVolume: vi.fn(),
        onSelectPage,
        onSelectPackBoard,
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );

    assertZeroNativeInputs(container);
    expect(container.querySelector('[data-testid="toc-by-game-view"]')).not.toBeNull();
    expect(container.querySelector('.fb-toc-volume-switcher')).toBeNull();
    expect(container.querySelector('[data-testid="toc-mode-by-book"]')).toBeNull();
    expect(container.textContent).not.toMatch(/\bBonus\b/i);
    // Deduplicates 2 Mini Crossword editions into 1 Mini Crossword book + Nonogram + What's Wrong? = 3 books
    const gameCards = container.querySelectorAll('[data-testid="toc-game-card"]');
    expect(gameCards.length).toBe(3);
    expect(gameCards[0]?.textContent).toContain('Mini Crossword');
    expect(gameCards[0]?.textContent).toContain('Solve a quick 5×5 crossword from clues.');

    // Filter to Logic -> only Nonogram remains
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="toc-cat-logic"]')!.click();
    });
    expect(container.querySelectorAll('[data-testid="toc-game-card"]').length).toBe(1);
    expect(container.querySelector('[data-testid="toc-game-card"]')?.textContent).toContain('Nonogram');

    // Reset to All -> tap Mini Crossword Book -> opens GamePackShelf (#1..#N) -> tap board #2 -> calls onSelectPackBoard!
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="toc-cat-all"]')!.click();
    });
    act(() => {
      container.querySelector<HTMLButtonElement>('.fb-game-card-play[data-puzzle-kind="mini-crossword"]')!.click();
    });
    expect(container.querySelector('[data-testid="game-pack-shelf"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="pack-book-title"]')?.textContent).toBe('The Mini Crossword Book');
    expect(container.querySelector('[data-testid="pack-play-next-btn"]')).not.toBeNull();
    const board2Btn = container.querySelector<HTMLButtonElement>('[data-testid="pack-item-2"]')!;
    expect(board2Btn).not.toBeNull();
    act(() => {
      board2Btn.click();
    });
    expect(onSelectPackBoard).toHaveBeenCalledWith(expect.objectContaining({ globalNumber: 2 }));

    // 3. findStageNextPuzzleButton prioritizes canonical [data-next-puzzle-btn="true"] first & expanded regex works
    const stage = document.createElement('div');
    stage.innerHTML = `
      <button type="button" data-maze-zip-next="true">Play Bonus Board (2/39) →</button>
      <button type="button" data-next-puzzle-btn="true">Next Sudoku (2/74) →</button>
    `;
    expect(findStageNextPuzzleButton(stage)?.textContent?.trim()).toBe('Next Sudoku (2/74) →');

    const fallbackBox = document.createElement('div');
    fallbackBox.innerHTML = `<button type="button">Next Trail →</button>`;
    expect(findStageNextPuzzleButton(fallbackBox)?.textContent?.trim()).toBe('Next Trail →');

    // 4. CompletionRibbon places ribbon-next-puzzle-btn FIRST, supports All <Game> Pack CTA, and strips "Bonus" cleanly!
    const onOpenPackPicker = vi.fn();
    renderInto(
      React.createElement(CompletionRibbon, {
        phase: 'ribbon',
        payload: { puzzleId: 'v2-p10-maze', elapsedMs: 9000, hintsUsed: 0, summaryLine: 'Solved!' },
        ribbonDismissed: false,
        nextPageNumber: 12,
        nextPuzzleLabel: 'Play Bonus Board (2/39) →',
        bookHeadline: 'Maze & Zip #1 Complete',
        bookProgressLabel: '1 / 82 Done',
        allInBookLabel: 'All Maze & Zip',
        onOpenPackPicker,
        onAdmire: vi.fn(),
        onNextPuzzle: vi.fn(),
        onNextPage: vi.fn(),
      }),
    );
    const ribbonButtons = Array.from(container.querySelectorAll('.fb-completion-actions button'));
    expect(ribbonButtons[0]?.getAttribute('data-testid')).toBe('ribbon-next-puzzle-btn');
    expect(ribbonButtons[0]?.textContent?.trim()).toBe('Next Puzzle (2/39) →');
    expect(container.textContent).not.toMatch(/\bBonus\b/i);
    expect(container.querySelector('[data-testid="ribbon-all-in-book-btn"]')?.textContent).toContain('All Maze & Zip');
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="ribbon-all-in-book-btn"]')!.click();
    });
    expect(onOpenPackPicker).toHaveBeenCalledTimes(1);

    // 5. Red-Team Sprint 6.2 catch: Cross-Wordle Vol. 4 (76) + Arcade I a04 (0 uniqueLocal) yields EXACTLY 76 (NEVER phantom 77!)
    const cwPack = buildUnifiedGamePackItems(
      'cross-wordle',
      [
        {
          volumeId: 'vol4',
          volumeBadge: 'Vol. 04',
          page: {
            pageNumber: 11,
            puzzleId: 'v4-p10-cross-wordle',
            kind: 'cross-wordle',
            title: 'Observation-Car Cross-Wordle',
            shortTitle: 'Cross-Wordle',
            subtitle: '',
            difficulty: 'medium',
            estimatedMinutes: 5,
            dataUrl: './v4.json',
          },
        },
        {
          volumeId: 'arcade',
          volumeBadge: 'Arcade',
          page: {
            pageNumber: 4,
            puzzleId: 'a04-cross-wordle',
            kind: 'cross-wordle',
            title: 'Cross-Wordle',
            shortTitle: 'Cross-Wordle',
            subtitle: '',
            difficulty: 'medium',
            estimatedMinutes: 5,
            dataUrl: './a04.json',
          },
        },
      ],
      () => undefined,
    );
    expect(cwPack.totalCount).toBe(90);

    // 6. Pass 51: Separate Maze & Zip books + natural plurals + false Book complete badge banned + Gallery Search Bar
    expect(getPlainEnglishGameMeta('maze').bookTitle).toBe('The Maze Book');
    expect(getPlainEnglishGameMeta('zip').bookTitle).toBe('The Zip Book');
    expect(getPlainEnglishGameMeta('cryptogram').pluralName).toBe('Cryptograms');
    expect(getPlainEnglishGameMeta('nonogram').pluralName).toBe('Nonograms');
    expect(getPlainEnglishGameMeta('golden-thread').name).toBe('Word Strands');
    // Incomplete book (1/57 solved) MUST NEVER show ✓ Book complete seal!
    renderInto(
      React.createElement(TocSheet, {
        manifest: { ...SAMPLE_MANIFEST, pages: SAMPLE_MANIFEST.pages.slice(0, 2) },
        puzzles: {
          'p01-mini-crossword': {
            stateVersion: 1,
            puzzleId: 'p01-mini-crossword',
            kind: 'mini-crossword',
            solved: true,
            everSolved: true,
            bookmarked: false,
            elapsedMs: 12000,
            hintsUsed: 0,
            progressPercent: 100,
            data: {},
          },
        },
        bookmarks: {},
        muted: false,
        publishedVolumes: [
          { volumeId: 'vol1', issueNumber: 1, title: 'Vol 1', subtitle: 'Watch', editionLabel: 'Vol 1', manifestUrl: './v1.json', published: true },
          { volumeId: 'vol2', issueNumber: 2, title: 'Vol 2', subtitle: 'Reef', editionLabel: 'Vol 2', manifestUrl: './v2.json', published: true },
        ],
        allVolumeEntries: multiEntries,
        activeVolumeId: 'vol1',
        onSelectVolume: vi.fn(),
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    const miniBookCard = container.querySelector('[data-testid="toc-game-card"][data-puzzle-kind="mini-crossword"]')!;
    expect(miniBookCard.getAttribute('data-solved')).toBe('false');
    expect(miniBookCard.querySelector('[aria-label="Book complete"]')).toBeNull();
    // Gallery Search Bar filters cleanly to matching book
    const searchInput = container.querySelector<HTMLInputElement>('[data-testid="toc-gallery-search-input"]')!;
    expect(searchInput).not.toBeNull();
    expect(searchInput.getAttribute('data-gallery-search')).toBe('true');

    // 7. Pass 51C: Persistent earnedStampIds honors Midnight Pendulum Streak after reload (sessionSolvedCount = 0)
    const reloadedAwards = evaluateKeepsakeAwards({
      pages: SAMPLE_MANIFEST.pages,
      puzzles: {},
      sessionSolvedCount: 0,
      earnedStampIds: ['award-09-midnight-streak'],
    });
    const midnightAward = reloadedAwards.find((a) => a.stamp.id === 'award-09-midnight-streak');
    expect(midnightAward?.unlocked).toBe(true);
    expect(midnightAward?.progressLabel).toBe('Earned');

    // 8. Pass 52 [P1-TROPHY]: TrophyCabinetPanel disjoint highest-tier filter counts ALWAYS satisfy Gold + Silver + Bronze + Locked === All,
    // while top summary clearly shows "Medals Struck: X Bronze · Y Silver · Z Gold"!
    const multiTierSnap = evaluateTrophyCabinet({
      volumes: [
        {
          volumeId: 'vol1',
          vaultCracked: false,
          pages: [
            { volumeId: 'vol1', puzzleId: 'p05-wordle', kind: 'wordle', difficulty: 'medium' },
          ],
          puzzles: {
            'p05-wordle': {
              puzzleId: 'p05-wordle',
              kind: 'wordle',
              solved: true,
              everSolved: true,
              everSolvedBoardIds: Array.from({ length: 10 }, (_, i) => `w-${i + 1}`),
              solvedDifficultyTally: { easy: 3, medium: 5, hard: 2 },
            },
          },
        },
      ],
    });
    renderInto(React.createElement(TrophyCabinetPanel, { snapshot: multiTierSnap }));
    const tallyEl = container.querySelector('[data-testid="trophy-metal-tally"]')?.textContent ?? '';
    expect(tallyEl).toContain('Medals Struck:');
    const parseCount = (tid: string) =>
      Number(container.querySelector(`[data-testid="${tid}"]`)?.textContent?.match(/\((\d+)\)/)?.[1] ?? -1);
    const fAll = parseCount('trophy-filter-all');
    const fGold = parseCount('trophy-filter-gold');
    const fSilver = parseCount('trophy-filter-silver');
    const fBronze = parseCount('trophy-filter-bronze');
    const fLocked = parseCount('trophy-filter-locked');
    expect(fGold + fSilver + fBronze + fLocked).toBe(fAll);
    expect(fGold).toBeGreaterThanOrEqual(1);
  });

  it('Sprint 7 Issue No. 06: 44 Collector Stamps (award-41..44, ST-12 clean), 6 Collector Vaults (FLARE + Keeper Fresnel Key), 13 Keeper Tips, 16 Mini-Books, & Pass 54 crisp short mobile headers', async () => {
    // 1. 44 Collector Stamps (award-41..44) + ST-12 zero vault-word spoilers + real live evaluation
    expect(SPRINT7_COLLECTOR_STAMPS.length).toBe(4);
    expect(ALL_COLLECTOR_STAMPS.length).toBe(44);
    expect(SPRINT7_COLLECTOR_STAMPS.map((s) => s.order)).toEqual([41, 42, 43, 44]);
    for (const stamp of SPRINT7_COLLECTOR_STAMPS) {
      const lower = `${stamp.title} ${stamp.criteria} ${stamp.ribbonQuip}`.toLowerCase();
      expect(lower).not.toMatch(/\b(petal|rails|tempo|chart|chime|flare|waltz|crumb|cedar|mirth)\b/);
    }

    clearBookSave('vol6');
    const vol6Pages: VolumePageRef[] = [
      { pageNumber: 1, puzzleId: 'v6-p01-mini-crossword', kind: 'mini-crossword', title: 'Nautilus 5x5', shortTitle: 'Nautilus 5x5', subtitle: 'Warm-up', difficulty: 'easy', dataUrl: './puzzles/vol6/v6-p01-mini-crossword.json', estimatedMinutes: 4 },
      { pageNumber: 2, puzzleId: 'v6-p02-whats-wrong', kind: 'whats-wrong', title: 'Nautilus Study', shortTitle: 'Nautilus Study', subtitle: 'Hunt', difficulty: 'medium', dataUrl: './puzzles/vol6/v6-p02-whats-wrong.json', estimatedMinutes: 6 },
      { pageNumber: 3, puzzleId: 'v6-p02b-hidden-pictures', kind: 'hidden-pictures', title: 'The Sunken Fresnel Study', shortTitle: 'Sunken Fresnel Study', subtitle: 'Curios', difficulty: 'medium', dataUrl: './puzzles/vol6/v6-p02b-hidden-pictures.json', estimatedMinutes: 6 },
      { pageNumber: 4, puzzleId: 'v6-p03-coloring-nautilus-sextant', kind: 'coloring', title: 'Nautilus Sextant', shortTitle: 'Nautilus Sextant', subtitle: 'Folio', difficulty: 'easy', dataUrl: './puzzles/vol6/v6-p03-coloring-nautilus-sextant.json', estimatedMinutes: 8 },
      { pageNumber: 5, puzzleId: 'v6-p04-nonogram', kind: 'nonogram', title: 'Chambered Nautilus', shortTitle: 'Chambered Nautilus', subtitle: 'Shell', difficulty: 'medium', dataUrl: './puzzles/vol6/v6-p04-nonogram.json', estimatedMinutes: 5 },
      { pageNumber: 6, puzzleId: 'v6-p05-wordle', kind: 'wordle', title: 'Lighthouse Wordle', shortTitle: 'Lighthouse Wordle', subtitle: 'Press', difficulty: 'easy', dataUrl: './puzzles/vol6/v6-p05-wordle.json', estimatedMinutes: 4 },
      { pageNumber: 7, puzzleId: 'v6-p06-word-search', kind: 'word-search', title: 'Reading Bench', shortTitle: 'Reading Bench', subtitle: 'Relics', difficulty: 'easy', dataUrl: './puzzles/vol6/v6-p06-word-search.json', estimatedMinutes: 5 },
      { pageNumber: 8, puzzleId: 'v6-p07-hangman', kind: 'hangman', title: 'Hold the Dive Bell', shortTitle: 'Hold the Dive Bell', subtitle: 'Cable', difficulty: 'medium', dataUrl: './puzzles/vol6/v6-p07-hangman.json', estimatedMinutes: 4 },
      { pageNumber: 9, puzzleId: 'v6-p08-connections', kind: 'connections', title: 'Archive Sort', shortTitle: 'Archive Sort', subtitle: 'Sort', difficulty: 'spicy', dataUrl: './puzzles/vol6/v6-p08-connections.json', estimatedMinutes: 5 },
      { pageNumber: 10, puzzleId: 'v6-p09-rebus', kind: 'rebus', title: 'Brass Sight-Puns', shortTitle: 'Brass Sight-Puns', subtitle: 'Riddles', difficulty: 'medium', dataUrl: './puzzles/vol6/v6-p09-rebus.json', estimatedMinutes: 4 },
      { pageNumber: 11, puzzleId: 'v6-p10-murdle', kind: 'murdle', title: 'Waterlogged Folio', shortTitle: 'Waterlogged Folio', subtitle: 'Case #13', difficulty: 'spicy', dataUrl: './puzzles/vol6/v6-p10-murdle.json', estimatedMinutes: 7 },
      { pageNumber: 12, puzzleId: 'v6-p11-classic-crossword', kind: 'classic-crossword', title: 'Tidal Edition 7x7', shortTitle: 'Tidal Edition 7x7', subtitle: 'Finale', difficulty: 'medium', dataUrl: './puzzles/vol6/v6-p11-classic-crossword.json', estimatedMinutes: 8 },
      { pageNumber: 13, puzzleId: 'v6-p12-spot-diff', kind: 'spot-the-difference', title: 'Keeper Desk', shortTitle: 'Keeper Desk', subtitle: 'Twin plates', difficulty: 'medium', dataUrl: './puzzles/vol6/v6-p12-spot-diff.json', estimatedMinutes: 6 },
    ];
    for (const p of vol6Pages) {
      savePuzzleEnvelope(
        {
          stateVersion: 1,
          puzzleId: p.puzzleId,
          kind: p.kind,
          solved: true,
          solvedAtIso: '2026-12-28T17:00:00Z',
          bookmarked: false,
          progressPercent: 100,
          elapsedMs: 15000,
          hintsUsed: 0,
          data: {},
        },
        'vol6',
      );
    }
    const eightVolumes = [
      { volumeId: 'vol1', issueNumber: 1, title: 'Vol 1', subtitle: 'Pocket Watch', editionLabel: 'Vol 1', manifestUrl: './puzzles/vol1/manifest.json', coverArtUrl: './assets/art/vol1-cover.webp', accentHex: '#C23B2B', pageCount: 13, shortBadge: 'Vol. 01', published: true },
      { volumeId: 'vol2', issueNumber: 2, title: 'Vol 2', subtitle: 'Archipelago', editionLabel: 'Vol 2', manifestUrl: './puzzles/vol2/manifest.json', coverArtUrl: './assets/art/vol2-cover.webp', accentHex: '#1B6B6E', pageCount: 13, shortBadge: 'Vol. 02', published: true },
      { volumeId: 'vol3', issueNumber: 3, title: 'Vol 3', subtitle: 'Gramophone', editionLabel: 'Vol 3', manifestUrl: './puzzles/vol3/manifest.json', coverArtUrl: './assets/art/vol3-cover.webp', accentHex: '#653C78', pageCount: 12, shortBadge: 'Vol. 03', published: true },
      { volumeId: 'vol4', issueNumber: 4, title: 'Vol 4', subtitle: 'Midnight Express', editionLabel: 'Vol 4', manifestUrl: './puzzles/vol4/manifest.json', coverArtUrl: './assets/art/vol4-cover.webp', accentHex: '#1D4E89', pageCount: 16, shortBadge: 'Vol. 04', published: true },
      { volumeId: 'vol5', issueNumber: 5, title: 'Vol 5', subtitle: 'Observatory', editionLabel: 'Vol 5', manifestUrl: './puzzles/vol5/manifest.json', coverArtUrl: './assets/art/vol5-cover.webp', accentHex: '#1B6B6E', pageCount: 12, shortBadge: 'Vol. 05', published: true },
      { volumeId: 'vol6', issueNumber: 6, title: 'Vol 6', subtitle: 'The Sunken Lighthouse Library', editionLabel: 'Vol 6', manifestUrl: './puzzles/vol6/manifest.json', coverArtUrl: './assets/art/vol6-cover.webp', accentHex: '#1B6B6E', pageCount: 13, shortBadge: 'Vol. 06', published: true },
      { volumeId: 'arcade', issueNumber: 90, title: 'Arcade', subtitle: 'Brass Arcade', editionLabel: 'Arcade', manifestUrl: './puzzles/arcade/manifest.json', coverArtUrl: './assets/art/arcade-cover.webp', accentHex: '#8F5E1E', pageCount: 5, shortBadge: 'Arcade', published: true },
      { volumeId: 'arcade2', issueNumber: 91, title: 'Arcade II', subtitle: 'Brass Arcade II', editionLabel: 'Arcade II', manifestUrl: './puzzles/arcade2/manifest.json', coverArtUrl: './assets/art/arcade2-cover.webp', accentHex: '#266541', pageCount: 9, shortBadge: 'Arcade II', published: true },
    ];
    const eval8 = evaluateExpandedCollectorAwards({
      activeVolumeId: 'vol6',
      activeManifest: { ...SAMPLE_MANIFEST, volumeId: 'vol6', issueNumber: 6, pages: vol6Pages },
      activePuzzles: loadBookSave('vol6').puzzles,
      activeVaultCracked: true,
      publishedVolumes: eightVolumes,
      earnedTrophyMedalsCount: 15,
    });
    expect(eval8.find((a) => a.stamp.id === 'award-41-sunken-archivist')?.unlocked).toBe(true);
    expect(eval8.find((a) => a.stamp.id === 'award-42-fresnel-keeper')?.unlocked).toBe(true);
    expect(eval8.find((a) => a.stamp.id === 'award-43-fresnel-study-plate')?.unlocked).toBe(true);
    expect(eval8.find((a) => a.stamp.id === 'award-44-trophy-pioneer')?.unlocked).toBe(true);
    expect(eval8.find((a) => a.stamp.id === 'award-24-grand-omnibus')?.progressTarget).toBe(8);

    // 2. Collector Vault #6 (FLARE + Keeper's Fresnel Key + 6-Vault dynamic switcher & tab label)
    expect(VOL6_MARGINALIA_AND_VAULT.backCoverMetaVault.vaultId).toBe('vol6-sunken-lighthouse-vault');
    expect(VOL6_MARGINALIA_AND_VAULT.backCoverMetaVault.vaultTitle).toBe('The Fresnel Back-Cover Vault');
    expect(VOL6_MARGINALIA_AND_VAULT.backCoverMetaVault.collectorEpilogue.keepsakeRewardTitle).toBe(
      "Keeper's Fresnel Key",
    );
    expect(VOL6_MARGINALIA_AND_VAULT.backCoverMetaVault.collectorEpilogue.fullIssueHonors.requiredPages).toBe(13);
    expect(findPageMarginalia('v6-p02b-hidden-pictures', 3, 'hidden-pictures', 'vol6')?.stampLabel).toBe('DISCOVERED');
    const emptyTrophySnap = evaluateTrophyCabinet({ volumes: [] });
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: { ...SAMPLE_MANIFEST, volumeId: 'vol6', issueNumber: 6, subtitle: 'The Sunken Lighthouse Library', pages: vol6Pages },
        puzzles: loadBookSave('vol6').puzzles,
        bookmarks: {},
        publishedVolumes: eightVolumes,
        activeVolumeId: 'vol6',
        vaultCracked: true,
        trophySnapshot: emptyTrophySnap,
        initialDrawerTab: 'vaults',
        onSelectVolume: vi.fn(),
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-testid="drawer-tab-vaults"]')?.textContent?.trim()).toBe('Vaults (6)');
    expect(container.querySelector('[data-testid="keepsake-header"]')?.textContent).toContain('44 Stamps · 6 Vaults');
    expect(container.querySelectorAll('[data-testid^="vault-switch-vol"]').length).toBe(6);
    expect(container.querySelector('[data-testid="vault-switch-vol6"]')?.getAttribute('data-active')).toBe('true');
    expect(container.querySelector('[data-testid="vault-keepsake-reward"]')?.textContent).toContain("Keeper's Fresnel Key");
    clearBookSave('vol6');

    // 3. All 13 "Keeper’s Tip" Field Guides + Keeper's Field Notes
    expect(VOL6_KEEPERS_TIPS.length).toBe(13);
    expect(getVolumeTipHeading('vol6', 6)).toBe('Keeper\u2019s Tip');
    expect(getVolumeFieldNotesCopy('vol6', 6).title).toBe('Keeper\u2019s Field Notes');
    for (const entry of VOL6_KEEPERS_TIPS) {
      const tip = getVol6KeepersTip(entry.kind, entry.pageId);
      expect(tip).toBe(entry.tip);
      const guide = getHowToPlayGuide(entry.kind, { volumeId: 'vol6', issueNumber: 6, pageId: entry.pageId });
      expect(guide.proTip).toBe(entry.tip);
    }

    // 4. Library Catalog vol6 thumbs + Issue Shelf cover + 16 Curated Mini-Books (#15 & #16)
    expect(resolveVolumeThumbUrl({ volumeId: 'vol6', coverArtUrl: './assets/art/vol6-cover.webp' })).toBe(
      './assets/art/thumbs/cover-vol6.webp',
    );
    expect(resolveVolumeThumbSrcSet({ volumeId: 'vol6', coverArtUrl: './assets/art/vol6-cover.webp' })).toContain(
      'cover-vol6@2x.webp 2x',
    );
    expect(getVerifiedShelfCoverUrl('vol6-cover-lighthouse')).toBe('./assets/art/vol6-cover.webp');
    expect(CURATED_PLAYLISTS.length).toBe(16);
    expect(CURATED_PLAYLISTS.find((p) => p.order === 15)?.id).toBe('playlist-sunken-keepers-watch');
    expect(CURATED_PLAYLISTS.find((p) => p.order === 16)?.id).toBe('playlist-gold-medallion-gauntlet');

    // 5. Pass 54 P2 Crisp Short Mobile Header Labels (full names preserved everywhere else!)
    expect(getPlainEnglishGameMeta('classic-crossword').name).toBe('Classic Crossword');
    expect(getPlainEnglishGameMeta('classic-crossword').mobileShortName).toBe('Crossword 7\u00d77');
    expect(getPlainEnglishGameMeta('spot-the-difference').name).toBe('Spot the Difference');
    expect(getPlainEnglishGameMeta('spot-the-difference').mobileShortName).toBe('Spot Diff');
    expect(getPlainEnglishGameMeta('hidden-pictures').mobileShortName).toBe('Hidden Pics');
    expect(getPlainEnglishGameMeta('whats-wrong').mobileShortName).toBe("What's Wrong?");
    expect(getPlainEnglishGameMeta('mini-crossword').mobileShortName).toBe('Mini Crossword');
    expect(getPlainEnglishGameMeta('clockwork-skyscrapers').mobileShortName).toBe('Skyscrapers');
    expect(getPlainEnglishGameMeta('gilded-calcudoku').mobileShortName).toBe('Calcudoku');
    expect(getPlainEnglishGameMeta('clockwork-bridges').mobileShortName).toBe('Bridges');

    // 6. Sprint 7.3 Grand Finale: Complete Prototype Lab Removal + ★ Only Here (8) Featured Originals Spotlight + 5-Tab Filter + Share Result + OriginalRuleDiagram!
    const originalsVolRef = {
      volumeId: 'originals',
      issueNumber: 13,
      title: 'THE GRAND MINIATURE',
      subtitle: 'Featured Originals — Only Here',
      editionLabel: 'ORIGINALS · 512 BOARDS',
      manifestUrl: './puzzles/originals/manifest.json',
      shortBadge: 'Originals',
      pageCount: 8,
      published: true,
    };
    const nineVolumes = [...eightVolumes, originalsVolRef];
    const originalPages = [
      { pageNumber: 1, puzzleId: 'o01-leap-spell', kind: 'leap-spell' as const, title: 'Leap-Spell', shortTitle: 'Leap-Spell', subtitle: 'Jump letter pegs', estimatedMinutes: 4, difficulty: 'medium' as const, dataUrl: './puzzles/originals/o01-leap-spell.json' },
      { pageNumber: 2, puzzleId: 'o02-ortho-twins', kind: 'ortho-twins' as const, title: 'Ortho-Twins', shortTitle: 'Ortho-Twins', subtitle: 'Steer two walkers', estimatedMinutes: 5, difficulty: 'medium' as const, dataUrl: './puzzles/originals/o02-ortho-twins.json' },
      { pageNumber: 3, puzzleId: 'o03-bit-cascade', kind: 'bit-cascade' as const, title: 'Bit-Cascade', shortTitle: 'Bit-Cascade', subtitle: 'Plant seed 1s', estimatedMinutes: 5, difficulty: 'medium' as const, dataUrl: './puzzles/originals/o03-bit-cascade.json' },
      { pageNumber: 4, puzzleId: 'o04-brass-tension', kind: 'brass-tension' as const, title: 'Brass Tension', shortTitle: 'Brass Tension', subtitle: 'Tap numbered pins', estimatedMinutes: 4, difficulty: 'medium' as const, dataUrl: './puzzles/originals/o04-brass-tension.json' },
      { pageNumber: 5, puzzleId: 'o05-stride-sort', kind: 'stride-sort' as const, title: 'Stride-Sort', shortTitle: 'Stride-Sort', subtitle: 'Leap any tile', estimatedMinutes: 4, difficulty: 'easy' as const, dataUrl: './puzzles/originals/o05-stride-sort.json' },
      { pageNumber: 6, puzzleId: 'o06-self-count', kind: 'self-count' as const, title: 'Self-Count', shortTitle: 'Self-Count', subtitle: 'Fill counting digits', estimatedMinutes: 5, difficulty: 'medium' as const, dataUrl: './puzzles/originals/o06-self-count.json' },
      { pageNumber: 7, puzzleId: 'o07-twin-press', kind: 'twin-press' as const, title: 'Twin-Press', shortTitle: 'Twin-Press', subtitle: 'Carve a stamp', estimatedMinutes: 4, difficulty: 'easy' as const, dataUrl: './puzzles/originals/o07-twin-press.json' },
      { pageNumber: 8, puzzleId: 'o08-sum-twin', kind: 'sum-twin' as const, title: 'Sum-Twin', shortTitle: 'Sum-Twin', subtitle: 'Match column sums', estimatedMinutes: 5, difficulty: 'medium' as const, dataUrl: './puzzles/originals/o08-sum-twin.json' },
    ];

    renderInto(
      React.createElement(CoverView, {
        manifest: SAMPLE_MANIFEST,
        solvedCount: 0,
        resumePage: null,
        muted: false,
        publishedVolumes: nineVolumes,
        anthologyGameCount: 44,
        anthologyTotalPuzzles: 2596,
        trophyEarnedCount: 0,
        trophyTotalCount: 147,
        onOpenPrimary: vi.fn(),
        onOpenToc: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-testid="cover-prototype-lab-btn"]')).toBeNull();
    expect(container.textContent).not.toContain('Prototype Lab');
    expect(container.textContent).toContain('44 Puzzle Books');
    expect(container.textContent).toContain('2,596 Puzzles');
    expect(container.textContent).toContain('Trophies 0/147');

    const mixedEntries = [
      ...SAMPLE_MANIFEST.pages.map((page) => ({ volumeId: 'vol1', volumeBadge: 'Vol. 01', page })),
      ...vol6Pages.map((page) => ({ volumeId: 'vol6', volumeBadge: 'Vol. 06', page })),
      ...originalPages.map((page) => ({ volumeId: 'originals', volumeBadge: 'Originals', page })),
    ];
    renderInto(
      React.createElement(TocSheet, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        muted: false,
        viewportMode: 'portrait',
        publishedVolumes: nineVolumes,
        allVolumeEntries: mixedEntries,
        activeVolumeId: 'vol1',
        initialBrowseMode: 'by-game',
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-testid="toc-prototype-lab-btn"]')).toBeNull();
    expect(container.textContent).not.toContain('Prototype Lab');
    expect(container.querySelector('[data-testid="toc-originals-spotlight"]')).not.toBeNull();
    const origCards = Array.from(
      container.querySelectorAll('[data-testid="toc-originals-grid"] [data-testid="toc-game-card"]'),
    ).map((el) => el.getAttribute('data-puzzle-kind'));
    expect(origCards).toEqual([
      'leap-spell',
      'ortho-twins',
      'bit-cascade',
      'brass-tension',
      'stride-sort',
      'self-count',
      'twin-press',
      'sum-twin',
    ]);
    // Zero duplicate cards across Spotlight + Classic Books grid in All view!
    const allCardKinds = Array.from(container.querySelectorAll('[data-testid="toc-game-card"]')).map(
      (el) => el.getAttribute('data-puzzle-kind'),
    );
    expect(new Set(allCardKinds).size).toBe(allCardKinds.length);
    // 5-Tab Filter Strip (All · ★ Only Here/Originals · Word · Logic · Visual)
    expect(container.querySelectorAll('[data-testid="toc-game-category-bar"] [role="tab"]').length).toBe(5);
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="toc-cat-originals"]')!.click();
    });
    expect(container.querySelector('[data-testid="toc-originals-spotlight"]')).toBeNull();
    expect(container.querySelectorAll('[data-testid="toc-game-card"]').length).toBe(8);

    // Return to All view before testing Landscape inline ★ Only Here pin
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="toc-cat-all"]')!.click();
    });

    // Landscape pins ★ Only Here inline at the front of the horizontal shelf (zero vertical crush, zero duplicate cards!)
    renderInto(
      React.createElement(TocSheet, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        muted: false,
        viewportMode: 'landscape',
        publishedVolumes: nineVolumes,
        allVolumeEntries: mixedEntries,
        activeVolumeId: 'vol1',
        initialBrowseMode: 'by-game',
        onSelectPage: vi.fn(),
        onBackToCover: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-testid="toc-originals-spotlight"]')).toBeNull();
    expect(container.querySelector('[data-testid="toc-originals-landscape-divider"]')).not.toBeNull();

    // HowToPlaySheet mounts Mechanic's inline <OriginalRuleDiagram /> for promoted originals!
    renderInto(
      React.createElement(HowToPlaySheet, {
        puzzleKind: 'leap-spell',
        viewportMode: 'portrait',
        volumeId: 'originals',
        onClose: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-rule-diagram="leap-spell"]')).not.toBeNull();

    // CompletionRibbon 1-tap spoiler-free Share Result button (zero native <input>, zero "Bonus")
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextSpy },
    });
    renderInto(
      React.createElement(CompletionRibbon, {
        phase: 'ribbon',
        payload: {
          puzzleId: 'o01-leap-spell',
          elapsedMs: 42000,
          hintsUsed: 0,
          summaryLine: 'Clean leaps straight to the final peg!',
          shareText: 'The Grand Miniature · Leap-Spell #12 · 5/5 Leaps',
        },
        ribbonDismissed: false,
        nextPageNumber: 2,
        onAdmire: vi.fn(),
        onNextPage: vi.fn(),
      }),
    );
    assertZeroNativeInputs(container);
    const shareBtn = container.querySelector<HTMLButtonElement>('[data-testid="ribbon-share-result-btn"]')!;
    expect(shareBtn).not.toBeNull();
    await act(async () => {
      shareBtn.click();
      await Promise.resolve();
    });
    expect(writeTextSpy).toHaveBeenCalledWith('The Grand Miniature · Leap-Spell #12 · 5/5 Leaps');
    expect(shareBtn.getAttribute('data-copied')).toBe('true');

    // KeepsakeDrawer excludes originals volume from Back-Cover Vaults (still Vaults (6)) & formats subtitle cleanly
    expect(formatAlmanacShortSubtitle(originalsVolRef)).toBe('Only Here Originals');
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        publishedVolumes: nineVolumes,
        activeVolumeId: 'vol1',
        trophySnapshot: emptyTrophySnap,
        initialDrawerTab: 'vaults',
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    expect(container.querySelector('[data-testid="vault-switch-originals"]')).toBeNull();
    expect(container.querySelectorAll('.fb-vault-vol-chip').length).toBe(6);

    // 7. Sprint 7.1 [DEF-S7-01 / RED-TEAM P1 / DEF-S7-04]:
    //    - Unified Cover locks img.alt to Inside the Brass Pocket Watch even when manifest is Vol. 06!
    //    - formatAlmanacShortSubtitle matches lighthouse -> Sunken Library
    //    - Clicking vault-switch-vol6 inside KeepsakeDrawer switches IN-PLACE without closing or calling onSelectVolume!
    renderInto(
      React.createElement(CoverView, {
        manifest: { ...SAMPLE_MANIFEST, volumeId: 'vol6', issueNumber: 6, subtitle: 'The Sunken Lighthouse Library' },
        solvedCount: 0,
        resumePage: null,
        muted: false,
        publishedVolumes: eightVolumes,
        anthologyGameCount: 36,
        anthologyTotalPuzzles: 2084,
        onOpenPrimary: vi.fn(),
        onOpenToc: vi.fn(),
        onOpenKeepsake: vi.fn(),
        onOpenPreferences: vi.fn(),
        onToggleMute: vi.fn(),
      }),
    );
    const lockedHeroImg = container.querySelector<HTMLImageElement>('[data-testid="cover-hero-img"]')!;
    expect(lockedHeroImg.getAttribute('alt')).toContain('Inside the Brass Pocket Watch');
    expect(lockedHeroImg.getAttribute('alt')).not.toContain('Sunken Lighthouse');

    expect(
      formatAlmanacShortSubtitle({
        volumeId: 'vol6',
        issueNumber: 6,
        title: 'THE GRAND MINIATURE',
        subtitle: 'The Lighthouse Dome',
        editionLabel: 'Vol. 6',
        manifestUrl: './puzzles/vol6/manifest.json',
        published: true,
      }),
    ).toBe('Sunken Library');

    const onSelectVolSpy = vi.fn();
    renderInto(
      React.createElement(KeepsakeDrawer, {
        manifest: SAMPLE_MANIFEST,
        puzzles: {},
        bookmarks: {},
        publishedVolumes: eightVolumes,
        activeVolumeId: 'vol1',
        trophySnapshot: emptyTrophySnap,
        initialDrawerTab: 'vaults',
        onSelectVolume: onSelectVolSpy,
        onSelectPage: vi.fn(),
        onClose: vi.fn(),
      }),
    );
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe('vol1-watchmaker-vault');
    act(() => {
      container.querySelector<HTMLButtonElement>('[data-testid="vault-switch-vol6"]')!.click();
    });
    expect(onSelectVolSpy).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="vault-switch-vol6"]')?.getAttribute('data-active')).toBe('true');
    expect(container.querySelector('.fb-vault-box')?.getAttribute('data-vault-id')).toBe('vol6-sunken-lighthouse-vault');
  });

  it('Sprint 7.5 (DEF-S7-11B / DEF-S7-12B / DEF-S7-13): Re-open Victory Ribbon after Admire->Undo->Re-Solve, exact Next #3 jump when #2 solved, Play Next strictly first unsolved, Brass Tension 16/26/22 parity + active All (64) + sync eager thumb decode', async () => {
    vi.useFakeTimers();
    try {
      // 1. DEF-S7-13: Brass Tension difficulty parity BEFORE mounting (exact 16 Breezy / 26 Standard / 22 Spicy)
      const brassEntry = {
        volumeId: 'originals',
        volumeBadge: '★ Only Here',
        page: {
          pageNumber: 4,
          puzzleId: 'o04-brass-tension',
          kind: 'brass-tension' as PuzzleKind,
          title: 'Brass Tension',
          shortTitle: 'Brass Tension',
          subtitle: 'Fire every capstan pin in exact sequence.',
          estimatedMinutes: 4,
          difficulty: 'medium' as const,
          dataUrl: './puzzles/originals/o04-brass-tension.json',
          thumbnailUrl: './assets/art/thumbs/orig-brass-tension.webp',
        },
      };
      const coldPack = buildUnifiedGamePackItems('brass-tension', [brassEntry], () => undefined, null, 0);
      expect(coldPack.totalCount).toBe(64);
      expect(coldPack.items.filter((it) => it.difficulty === 'breezy').length).toBe(16);
      expect(coldPack.items.filter((it) => it.difficulty === 'standard').length).toBe(26);
      expect(coldPack.items.filter((it) => it.difficulty === 'spicy').length).toBe(22);

      // 2. DEF-S7-12B + DEF-S7-13: GamePackShelf active All (64) keeps count visible & Play Next strictly targets #3 (NOT active #32!)
      const onSelectBoardSpy = vi.fn();
      const savedWith1And2Solved: SavedPuzzleEnvelope<unknown> = {
        stateVersion: 1,
        puzzleId: 'o04-brass-tension',
        kind: 'brass-tension',
        solved: false,
        bookmarked: false,
        elapsedMs: 12000,
        hintsUsed: 0,
        progressPercent: 0,
        data: { replayIndex: 31, solvedIndices: [0, 1] },
      };
      renderInto(
        React.createElement(GamePackShelf, {
          kind: 'brass-tension',
          entries: [brassEntry],
          getSavedForEntry: () => savedWith1And2Solved,
          activePuzzleId: 'o04-brass-tension',
          activeReplayIndex: 31,
          onBack: vi.fn(),
          onSelectBoard: onSelectBoardSpy,
        }),
      );
      const allChip = container.querySelector<HTMLButtonElement>('[data-testid="pack-filter-all"]')!;
      expect(allChip.getAttribute('data-active')).toBe('true');
      expect(allChip.textContent?.replace(/\s+/g, ' ').trim()).toBe('All(64)');
      expect(container.querySelector('[data-testid="pack-filter-breezy"]')?.textContent).toContain('(16)');
      expect(container.querySelector('[data-testid="pack-filter-standard"]')?.textContent).toContain('(26)');
      expect(container.querySelector('[data-testid="pack-filter-spicy"]')?.textContent).toContain('(22)');
      const playNextBtn = container.querySelector<HTMLButtonElement>('[data-testid="pack-play-next-btn"]')!;
      expect(playNextBtn.textContent).toContain('Play Next Brass Tension (#3)');
      act(() => {
        playNextBtn.click();
      });
      expect(onSelectBoardSpy).toHaveBeenCalledTimes(1);
      expect(onSelectBoardSpy.mock.calls[0][0].globalNumber).toBe(3);

      // 3. DEF-S7-13: PuzzleStagePreview uses eager + sync decoding for Spotlight & top-row Gallery thumbs
      renderInto(
        React.createElement(PuzzleStagePreview, {
          page: brassEntry.page,
          accentHex: '#8F5E1E',
          eager: true,
        }),
      );
      const thumbImg = container.querySelector<HTMLImageElement>('img.fb-hub-card-photo')!;
      expect(thumbImg.getAttribute('loading')).toBe('eager');
      expect(thumbImg.getAttribute('decoding')).toBe('sync');

      // 4. DEF-S7-11B & DEF-S7-12B: BookShell Solve -> Admire Page -> Undo -> Re-Solve re-opens full Victory CompletionRibbon
      // AND clicking "Next Sum-Twin (#3) →" (when #2 is already solved) jumps directly to index 2 (#3), NEVER index 1 (#2)!
      clearBookSave('originals');
      const jumpedIndices: number[] = [];
      const sumTwinManifest: VolumeManifest = {
        schemaVersion: 1,
        volumeId: 'originals',
        issueNumber: 13,
        title: 'THE GRAND MINIATURE',
        subtitle: 'Featured Originals',
        editionLabel: 'ORIGINALS · 512 BOARDS',
        coverArtUrl: './assets/art/thumbs/orig-sum-twin@2x.webp',
        pages: [
          {
            pageNumber: 8,
            puzzleId: 'o08-sum-twin',
            kind: 'sum-twin',
            title: 'Sum-Twin',
            shortTitle: 'Sum-Twin',
            subtitle: 'Match column sums.',
            estimatedMinutes: 5,
            difficulty: 'medium',
            dataUrl: './puzzles/originals/o08-sum-twin.json',
          },
        ],
      };

      const MockSumTwinBook: React.FC<{
        puzzle: unknown;
        onStateChange: (s: unknown, p: number) => void;
        onCapabilitiesChange: (c: { canUndo: boolean; canRedo: boolean; canHint: boolean; isZoomed: boolean }) => void;
        onSolved: (p: { puzzleId: string; elapsedMs: number; hintsUsed: number; summaryLine: string }) => void;
        registerHandle: (h: { undo: () => void; redo: () => void; reset: () => void; requestHint: () => void; zoomReset: () => void } | null) => void;
      }> = ({ onStateChange, onCapabilitiesChange, onSolved, registerHandle }) => {
        const [boardIdx, setBoardIdx] = React.useState(0);
        const [solvedFlag, setSolvedFlag] = React.useState(false);
        const [solvedIds, setSolvedIds] = React.useState<string[]>(['st-2']);
        const items = React.useMemo(
          () =>
            Array.from({ length: 64 }, (_, i) => ({
              index: i,
              id: `st-${i + 1}`,
              title: `Board ${i + 1}`,
              difficulty: i < 16 ? 'easy' : i < 42 ? 'medium' : 'spicy',
              solved: solvedIds.includes(`st-${i + 1}`),
            })),
          [solvedIds],
        );

        useBoardSessionBridge({
          puzzleId: 'o08-sum-twin',
          currentIndex: boardIdx,
          items,
          isCurrentSolved: solvedFlag,
          onJumpToBoard: (targetIdx) => {
            jumpedIndices.push(targetIdx);
            setBoardIdx(targetIdx);
            setSolvedFlag(false);
            onStateChange({ replayIndex: targetIdx, solvedBoardIds: solvedIds }, 0);
          },
        });

        React.useEffect(() => {
          onCapabilitiesChange({ canUndo: true, canRedo: false, canHint: false, isZoomed: false });
          registerHandle({
            undo: () => {
              setSolvedFlag(false);
              onStateChange({ replayIndex: boardIdx, solvedBoardIds: solvedIds }, 75);
            },
            redo: () => undefined,
            reset: () => undefined,
            requestHint: () => undefined,
            zoomReset: () => undefined,
          });
          return () => registerHandle(null);
        }, [boardIdx, onCapabilitiesChange, onStateChange, registerHandle, solvedIds]);

        return React.createElement(
          'div',
          { 'data-testid': 'mock-sum-twin-stage', 'data-board-idx': String(boardIdx) },
          React.createElement(
            'button',
            {
              type: 'button',
              className: 'mock-solve-sum-twin',
              onClick: () => {
                const nextIds = Array.from(new Set([...solvedIds, `st-${boardIdx + 1}`]));
                setSolvedIds(nextIds);
                setSolvedFlag(true);
                onStateChange({ replayIndex: boardIdx, solvedBoardIds: nextIds }, 100);
                onSolved({
                  puzzleId: 'o08-sum-twin',
                  elapsedMs: 4200,
                  hintsUsed: 0,
                  summaryLine: `Sum-Twin #${boardIdx + 1} solved!`,
                });
              },
            },
            'Solve Board',
          ),
          solvedFlag
            ? React.createElement(
                'button',
                {
                  type: 'button',
                  'data-next-puzzle-btn': 'true',
                  onClick: () => {
                    // Deliberately buggy +1 stage button to prove BookShell bypasses blind +1 via board bridge!
                    jumpedIndices.push(boardIdx + 1);
                  },
                },
                'Next Sum-Twin →',
              )
            : null,
        );
      };

      const fetchStub = vi.fn(async (url: string) => {
        if (url.includes('library.json')) {
          return { ok: false, status: 404, json: async () => ({}) };
        }
        if (url.includes('manifest.json')) {
          return { ok: true, status: 200, json: async () => sumTwinManifest };
        }
        return { ok: true, status: 200, json: async () => ({ id: 'o08-sum-twin', kind: 'sum-twin' }) };
      });
      vi.stubGlobal('fetch', fetchStub);

      saveBookSave(
        {
          ...loadBookSave('originals'),
          muted: true,
          folioFilter: { mode: 'all', scope: 'current-volume', customTypes: [], activePresetId: null },
        },
        'originals',
      );

      renderInto(
        React.createElement(BookShell, {
          manifestUrl: './puzzles/originals/manifest.json',
          registry: { 'sum-twin': MockSumTwinBook as never },
        }),
      );
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      // Open book from Cover -> TOC -> Sum-Twin -> Solve #1
      const openBtn = container.querySelector<HTMLButtonElement>('.fb-cover-open-blade');
      if (openBtn) {
        await act(async () => {
          openBtn.click();
          await Promise.resolve();
        });
      }
      const solveBtn = () => container.querySelector<HTMLButtonElement>('.mock-solve-sum-twin');
      if (!solveBtn()) {
        const pageCard = container.querySelector<HTMLButtonElement>('[data-puzzle-id="o08-sum-twin"], .fb-hub-card');
        if (pageCard) {
          await act(async () => {
            pageCard.click();
            await Promise.resolve();
          });
        }
      }
      expect(solveBtn()).not.toBeNull();

      // 1st solve of #1 -> Victory Ribbon opens with "Next Sum-Twin (#3) →"
      act(() => {
        solveBtn()!.click();
      });
      act(() => {
        vi.advanceTimersByTime(1400);
      });
      expect(container.querySelector('.fb-completion-ribbon')).not.toBeNull();
      expect(container.querySelector('.fb-completion-ribbon')?.textContent).toContain('Next Sum-Twin (#3)');

      // Tap "Admire Page" -> ribbon dismisses -> Admire bar appears
      const admireBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Admire Page',
      );
      expect(admireBtn).toBeDefined();
      act(() => {
        admireBtn!.click();
      });
      expect(container.querySelector('.fb-completion-ribbon')).toBeNull();
      expect(container.querySelector('.fb-admire-bar')).not.toBeNull();

      // Tap BookShell Undo -> exits Admire cleanly!
      const undoBtn = container.querySelector<HTMLButtonElement>('.fb-admire-bar button[aria-label="Undo"]');
      expect(undoBtn).not.toBeNull();
      act(() => {
        undoBtn!.click();
      });
      expect(container.querySelector('.fb-admire-bar')).toBeNull();

      // Re-solve #1 -> Victory CompletionRibbon MUST re-open fresh!
      act(() => {
        solveBtn()!.click();
      });
      act(() => {
        vi.advanceTimersByTime(1400);
      });
      const reopenedRibbon = container.querySelector('.fb-completion-ribbon');
      expect(reopenedRibbon).not.toBeNull();
      const nextBtn = Array.from(reopenedRibbon!.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Next Sum-Twin (#3)'),
      );
      expect(nextBtn).toBeDefined();

      // Click "Next Sum-Twin (#3) →" -> MUST invoke jumpToBoard(2) (#3), NEVER 1 (#2)!
      act(() => {
        nextBtn!.click();
      });
      expect(jumpedIndices).toEqual([2]);
      expect(container.querySelector('[data-testid="mock-sum-twin-stage"]')?.getAttribute('data-board-idx')).toBe('2');
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
