/**
 * Back-Cover Keepsake & Progress Folio for THE GRAND MINIATURE.
 * Accessible from Cover and TOC:
 *  - Unlocks illustrated Issue Master Solver Certificate & Gold-Vermilion Wax Seal at 100% completion
 *  - Displays Studio Keepsake Thumbnail progress for Issue No. 1 dot-to-dot / coloring plates
 *  - Renders miniature genre-tinted SOLVED seals, play ledger, and Dog-Ear Bookmark quick-jumps
 * Zero SaaS cards, zero <13px labels, zero ellipsis truncation.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { FoleyCueId, FoleyPlayOptions } from '../contracts/audio';
import {
  resolveAssetUrl,
  type ColoringSwatch,
  type SavedPuzzleEnvelope,
  type VolumeManifest,
  type VolumePageRef,
} from '../contracts/puzzle';
import { getGenreTheme } from './genreTheme';
import {
  ISSUE_SHELF_COPY,
  getIssueRomanNumeral,
  getIssueShelfEntry,
  getVerifiedShelfCoverUrl,
} from './issueShelfCopy';
import {
  KEEPSAKE_AWARDS_CATALOG,
  evaluateKeepsakeAwards,
  type EvaluatedKeepsakeAward,
} from './keepsakeAwards';
import type { LibraryVolumeRef } from './libraryCatalog';
import { loadBookSave } from './storage';
import {
  VOL1_MARGINALIA_AND_VAULT,
  findPageForBrassSeal,
  formatFullIssueHonorsLabel,
  getDynamicIssuePageCount,
  getOrderedDialSeals,
} from './vaultContent';

export interface MetaVaultSymbol {
  /** Collectible icon / sigil earned by solving this page */
  glyph: string;
  /** Short secret key token or letter revealed inside the back-cover vault */
  codeToken: string;
  /** Optional fragment caption shown once unlocked */
  clueFragment?: string;
}

export interface KeepsakeDrawerProps {
  manifest: VolumeManifest;
  puzzles: Record<string, SavedPuzzleEnvelope<unknown>>;
  bookmarks: Record<string, boolean>;
  /** Optional cached puzzle JSON map (used to resolve dynamic completedInkUrl / palette) */
  puzzleCache?: Record<string, unknown>;
  /** Optional per-page secret symbols for the Back-Cover Meta-Puzzle Vault */
  metaSymbols?: Record<string, MetaVaultSymbol>;
  /** Published anthology volumes from library.json (activates Royal Collector's Shelf buttons only when live!) */
  publishedVolumes?: LibraryVolumeRef[];
  activeVolumeId?: string;
  onSelectVolume?: (volumeId: string) => void;
  /** Whether the Watchmaker's Back-Cover Meta-Vault riddle has already been cracked */
  vaultCracked?: boolean;
  /** True when the player has blended art with Paper Smudger or Colorless Blender Marker */
  blenderToolUsed?: boolean;
  /** Count of puzzles solved in the current sitting (for Midnight Chime Streak award) */
  sessionSolvedCount?: number;
  /** Optional celebratory chime callback triggered once when opening an unsealed 5/5 Vault */
  onVaultUnsealedOpen?: () => void;
  /** Optional callback fired when player taps C -> H -> I -> M -> E to crack the Watchmaker's Riddle */
  onVaultCracked?: () => void;
  /** Optional tactile foley trigger for brass dial taps */
  onPlayFoley?: (cue: FoleyCueId, options?: FoleyPlayOptions) => void;
  onSelectPage: (page: VolumePageRef) => void;
  onClose: () => void;
}

/** Engraved 8-tooth Watchmaker's Gear-Glyph SVG for unlocked Meta-Puzzle Vault seals */
const WatchmakerGearGlyph: React.FC<{ inkHex: string; glyph: string; engaged?: boolean }> = ({
  inkHex,
  glyph,
  engaged = false,
}) => (
  <svg
    className="fb-vault-gear-svg"
    viewBox="0 0 44 44"
    width="40"
    height="40"
    aria-hidden="true"
  >
    {/* 8 precision watchmaker gear teeth */}
    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
      <rect
        key={deg}
        x="19.5"
        y="1.5"
        width="5"
        height="5.5"
        rx="0.8"
        fill={engaged ? '#C23B2B' : '#9A7228'}
        transform={`rotate(${deg} 22 22)`}
      />
    ))}
    {/* Outer engraved brass bezel & inner jewel ring */}
    <circle
      cx="22"
      cy="22"
      r="16.2"
      fill={engaged ? '#FBF1D4' : '#FFFDF8'}
      stroke={engaged ? '#C23B2B' : '#9A7228'}
      strokeWidth={engaged ? '2' : '1.6'}
    />
    <circle
      cx="22"
      cy="22"
      r="13.2"
      fill="none"
      stroke={engaged ? '#C23B2B' : inkHex}
      strokeWidth="1.2"
      strokeDasharray="3 1.5"
    />
    <text
      x="22"
      y="27"
      textAnchor="middle"
      fill={engaged ? '#C23B2B' : '#1C1B19'}
      fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
      fontSize="16"
      fontWeight="800"
    >
      {glyph}
    </text>
  </svg>
);

/** Engraved Golden Escapement Keepsake Stamp SVG unlocked when C -> H -> I -> M -> E chimes */
const GoldenEscapementStamp: React.FC<{ label: string }> = ({ label }) => (
  <svg
    className="fb-escapement-stamp-svg"
    viewBox="0 0 112 112"
    width="96"
    height="96"
    aria-hidden="true"
  >
    {/* 12 precision ratchet escapement teeth */}
    {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
      <polygon
        key={deg}
        points="53,3 59,3 61,11 51,11"
        fill="#D49A2A"
        stroke="#1C1B19"
        strokeWidth="1"
        transform={`rotate(${deg} 56 56)`}
      />
    ))}
    {/* Outer brass gear ring & ruby jewel track */}
    <circle cx="56" cy="56" r="44" fill="#FBF3DC" stroke="#9A7228" strokeWidth="2.4" />
    <circle cx="56" cy="56" r="38" fill="none" stroke="#C23B2B" strokeWidth="1.4" strokeDasharray="5 2" />
    {/* Four engraved brass clockwork spokes */}
    <line x1="56" y1="18" x2="56" y2="94" stroke="#9A7228" strokeWidth="1.2" opacity="0.45" />
    <line x1="18" y1="56" x2="94" y2="56" stroke="#9A7228" strokeWidth="1.2" opacity="0.45" />
    {/* Inner parchment medallion */}
    <circle cx="56" cy="56" r="28" fill="#FFFDF8" stroke="#1C1B19" strokeWidth="1.4" />
    <circle cx="56" cy="24" r="3.2" fill="#C23B2B" />
    <text
      x="56"
      y="45"
      textAnchor="middle"
      fill="#735318"
      fontFamily="'IBM Plex Sans', sans-serif"
      fontSize="6.8"
      fontWeight="700"
      letterSpacing="0.5"
    >
      {label.length > 12 ? 'ESCAPEMENT' : label}
    </text>
    <text
      x="56"
      y="62"
      textAnchor="middle"
      fill="#C23B2B"
      fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
      fontSize="16"
      fontWeight="800"
      letterSpacing="0.6"
    >
      12:15
    </text>
    <text
      x="56"
      y="75"
      textAnchor="middle"
      fill="#1C1B19"
      fontFamily="'IBM Plex Sans', sans-serif"
      fontSize="9"
      fontWeight="700"
      letterSpacing="1.6"
    >
      CHIME
    </text>
  </svg>
);

/** Engraved Circular Brass Wax-and-Ink Collector Stamp Medallion (12 bespoke geometric motifs, zero emojis!) */
const CollectorStampMedallion: React.FC<{
  award: EvaluatedKeepsakeAward;
}> = ({ award }) => {
  const { stamp, unlocked } = award;
  const bezelColor = unlocked ? '#D49A2A' : '#9B8F78';
  const waxFill = unlocked ? stamp.accentHex : '#EFE8D7';
  const motifStroke = unlocked ? stamp.textOnAccentHex : '#7C7260';

  const renderMotif = () => {
    switch (stamp.id) {
      case 'award-01-first-stamp':
        // Open pocket folio with fresh wax press
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21 Q22 19 28 22 Q34 19 40 21 V36 Q34 34 28 37 Q22 34 16 36 Z" />
            <line x1="28" y1="22" x2="28" y2="37" />
            <circle cx="34" cy="28" r="2.2" fill={motifStroke} />
          </g>
        );
      case 'award-02-zero-hint':
        // Precision watchmaker calipers & escapement crown
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <circle cx="28" cy="20" r="3" />
            <path d="M26 23 L19 37 M30 23 L37 37" />
            <path d="M21 31 Q28 35 35 31" />
          </g>
        );
      case 'award-03-glass-artisan':
        // Gothic stained-glass arch window with leading mullions
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <path d="M19 37 V26 Q19 18 28 15 Q37 18 37 26 V37 Z" />
            <line x1="28" y1="15" x2="28" y2="37" />
            <line x1="19" y1="27" x2="37" y2="27" />
            <circle cx="28" cy="22" r="2.2" />
          </g>
        );
      case 'award-04-piano-eagle':
        // Watchmaker's loupe framing concert piano harp strings
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <circle cx="26" cy="26" r="8.5" />
            <line x1="32.5" y1="32.5" x2="39" y2="39" strokeWidth="2.4" />
            <line x1="22" y1="22" x2="22" y2="30" strokeWidth="1.2" />
            <line x1="26" y1="20" x2="26" y2="31" strokeWidth="1.2" />
            <line x1="30" y1="22" x2="30" y2="29" strokeWidth="1.2" />
          </g>
        );
      case 'award-05-octopus-dodger':
        // Ringmaster's brass-trimmed top hat above 6 held bolts
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <path d="M21 29 L22.5 18 H33.5 L35 29" />
            <line x1="17" y1="29" x2="39" y2="29" strokeWidth="2" />
            {[19, 22.6, 26.2, 29.8, 33.4, 37].map((x) => (
              <circle key={x} cx={x} cy="35" r="1.3" fill={motifStroke} stroke="none" />
            ))}
          </g>
        );
      case 'award-06-vault-cracker':
        // Golden belltower chiming at 12:15
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 35 H35 L33 24 Q33 18 28 16 Q23 18 23 24 Z" />
            <circle cx="28" cy="37.5" r="1.8" fill={motifStroke} stroke="none" />
            <path d="M16 24 Q14 27 16 30 M40 24 Q42 27 40 30" />
          </g>
        );
      case 'award-07-full-issue':
        // Laurel-wreathed pocket watch showing 12:15 sharp
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <circle cx="28" cy="29" r="9.5" />
            <path d="M25 18 H31 M28 18 V19.5" />
            <line x1="28" y1="29" x2="28" y2="23" strokeWidth="1.8" />
            <line x1="28" y1="29" x2="34" y2="29" strokeWidth="1.8" />
          </g>
        );
      case 'award-08-blender-virtuoso':
        // Crossed paper tortillon & blender over prism diamond
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="28,16 37,28 28,40 19,28" opacity="0.55" />
            <line x1="18" y1="36" x2="37" y2="19" strokeWidth="2.1" />
            <line x1="19" y1="20" x2="36" y2="36" strokeWidth="1.7" />
          </g>
        );
      case 'award-09-midnight-streak':
        // Crescent moon cradling five gleaming pendulum weights
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinecap="round">
            <path d="M32 17 A9 9 0 1 0 36 33 A7 7 0 1 1 32 17 Z" />
            {[21, 24.5, 28, 31.5, 35].map((x) => (
              <circle key={x} cx={x} cy="37" r="1.35" fill={motifStroke} stroke="none" />
            ))}
          </g>
        );
      case 'award-10-replay-enthusiast':
        // Double-winding brass pocket key encircled by fleuron stars
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <circle cx="22" cy="28" r="5" />
            <line x1="27" y1="28" x2="39" y2="28" />
            <line x1="34" y1="28" x2="34" y2="33" />
            <line x1="38" y1="28" x2="38" y2="32" />
          </g>
        );
      case 'award-11-murdle-inspector':
        // Monocled watchmaker crest & miniature wrench
        return (
          <g stroke={motifStroke} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="24" cy="25" r="6.5" />
            <path d="M29 30 Q33 34 34 39" strokeDasharray="2 2" />
            <path d="M34 18 L39 23 M33 23 L38 18" />
          </g>
        );
      case 'award-12-connections-master':
      default:
        // Four interlocked jewel letterpress blocks in symmetrical diamond
        return (
          <g stroke={motifStroke} strokeWidth="1.5" fill="none" strokeLinejoin="round">
            <polygon points="28,15 34,21 28,27 22,21" />
            <polygon points="35,22 41,28 35,34 29,28" />
            <polygon points="28,29 34,35 28,41 22,35" />
            <polygon points="21,22 27,28 21,34 15,28" />
          </g>
        );
    }
  };

  return (
    <svg
      className="fb-award-medallion-svg"
      viewBox="0 0 56 64"
      width="50"
      height="58"
      aria-hidden="true"
    >
      {/* Twin narrow cloth ribbons beneath unlocked seal */}
      {unlocked && (
        <g opacity="0.92">
          <polygon
            points="18,44 26,44 23,62 19,57 14,61"
            fill={stamp.accentHex}
            stroke="#1C1B19"
            strokeWidth="0.9"
          />
          <polygon
            points="30,44 38,44 42,61 37,57 33,62"
            fill="#D49A2A"
            stroke="#1C1B19"
            strokeWidth="0.9"
          />
        </g>
      )}
      {/* 12 subtle watchmaker bezel notches */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
        <rect
          key={deg}
          x="26.4"
          y="2.2"
          width="3.2"
          height="4.2"
          rx="0.6"
          fill={bezelColor}
          opacity={unlocked ? 0.95 : 0.45}
          transform={`rotate(${deg} 28 28)`}
        />
      ))}
      {/* Outer engraved brass bezel */}
      <circle
        cx="28"
        cy="28"
        r="21.5"
        fill={unlocked ? '#F6DFA8' : '#F4EFE3'}
        stroke={bezelColor}
        strokeWidth={unlocked ? '1.9' : '1.4'}
        strokeDasharray={unlocked ? undefined : '4 2.5'}
      />
      {/* Inner colored wax-and-ink disc */}
      <circle
        cx="28"
        cy="28"
        r="17.8"
        fill={waxFill}
        stroke={unlocked ? '#1C1B19' : '#B9AE96'}
        strokeWidth="1.1"
      />
      <circle
        cx="28"
        cy="28"
        r="15.2"
        fill="none"
        stroke={unlocked ? motifStroke : '#B9AE96'}
        strokeWidth="0.7"
        strokeDasharray="2.5 2"
        opacity={unlocked ? 0.55 : 0.4}
      />
      {/* Bespoke geometric motif */}
      <g opacity={unlocked ? 1 : 0.48}>{renderMotif()}</g>
    </svg>
  );
};

const STAMP_TILTS = [-7, 5, -5, 6, -6, 4];

const FALLBACK_STUDIO_PALETTE = [
  '#F0B841',
  '#C23B2B',
  '#1B6B6E',
  '#1D4E89',
  '#266541',
  '#E8833A',
  '#653C78',
  '#8F5E1E',
];

function extractStudioMediaFromPuzzle(raw: unknown): {
  inkUrl: string | null;
  paletteHexes: string[] | null;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { inkUrl: null, paletteHexes: null };
  }
  const obj = raw as Record<string, unknown>;
  let inkUrl: string | null = null;
  if (typeof obj.completedInkUrl === 'string' && obj.completedInkUrl.trim().length > 0) {
    inkUrl = obj.completedInkUrl.trim();
  } else if (typeof obj.inkOverlayUrl === 'string' && obj.inkOverlayUrl.trim().length > 0) {
    inkUrl = obj.inkOverlayUrl.trim();
  } else if (
    obj.coloringPlate &&
    typeof obj.coloringPlate === 'object' &&
    typeof (obj.coloringPlate as Record<string, unknown>).inkOverlayUrl === 'string'
  ) {
    inkUrl = String((obj.coloringPlate as Record<string, unknown>).inkOverlayUrl).trim();
  }

  let paletteHexes: string[] | null = null;
  const rawPalette =
    Array.isArray(obj.palette)
      ? obj.palette
      : obj.coloringPlate &&
          typeof obj.coloringPlate === 'object' &&
          Array.isArray((obj.coloringPlate as Record<string, unknown>).palette)
        ? (obj.coloringPlate as { palette: unknown[] }).palette
        : null;

  if (rawPalette && rawPalette.length > 0) {
    const hexes = rawPalette
      .map((s) => (s && typeof s === 'object' ? (s as ColoringSwatch).hex : null))
      .filter((h): h is string => typeof h === 'string' && h.length > 0);
    if (hexes.length > 0) {
      paletteHexes = hexes;
    }
  }

  return { inkUrl, paletteHexes };
}

function formatTotalTime(totalMs: number): string {
  const totalSec = Math.max(0, Math.floor(totalMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatCompletedDate(iso?: string): string {
  if (!iso) return 'Verified Edition';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Verified Edition';
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface StudioProgressSummary {
  page: VolumePageRef;
  dotsCompleted: boolean;
  connectedCount: number;
  coloredRegionCount: number;
  usedColorIndices: number[];
  artworkDataUrl: string | null;
  solved: boolean;
  progressPercent: number;
}

function readCustomArtworkDataUrl(
  puzzleId: string,
  rawState: unknown,
): string | null {
  if (rawState && typeof rawState === 'object' && !Array.isArray(rawState)) {
    const rec = rawState as Record<string, unknown>;
    if (typeof rec.artworkDataUrl === 'string' && rec.artworkDataUrl.startsWith('data:image/')) {
      return rec.artworkDataUrl;
    }
    if (rec.coloringState && typeof rec.coloringState === 'object') {
      const cs = rec.coloringState as Record<string, unknown>;
      if (typeof cs.artworkDataUrl === 'string' && cs.artworkDataUrl.startsWith('data:image/')) {
        return cs.artworkDataUrl;
      }
    }
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(`gm_artwork_${puzzleId}`);
      if (saved && saved.startsWith('data:image/')) {
        return saved;
      }
    }
  } catch {
    // Private browsing or unavailable localStorage
  }
  return null;
}

/** Build a clean, MIME-accurate local filename for 1-tap Save Print export (zero network calls!) */
export function buildPrintDownloadFilename(shortTitle: string, dataUrl: string): string {
  const slug =
    shortTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'keepsake-plate';
  const ext = dataUrl.startsWith('data:image/webp')
    ? 'webp'
    : dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')
      ? 'jpg'
      : 'png';
  return `the-grand-miniature-${slug}.${ext}`;
}

/** Trigger an instant local browser download directly from an artworkDataUrl (zero network call!) */
export function triggerLocalPrintDownload(dataUrl: string, filename: string): boolean {
  if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) {
    return false;
  }
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

function inspectAllStudioArtworks(
  pages: VolumePageRef[],
  puzzles: Record<string, SavedPuzzleEnvelope<unknown>>,
): Array<{ page: VolumePageRef; artworkDataUrl: string; solved: boolean }> {
  const results: Array<{ page: VolumePageRef; artworkDataUrl: string; solved: boolean }> = [];
  for (const page of pages) {
    if (page.kind !== 'dot-to-dot' && page.kind !== 'coloring') continue;
    const env = puzzles[page.puzzleId];
    const dataUrl = readCustomArtworkDataUrl(page.puzzleId, env?.data);
    if (dataUrl) {
      results.push({ page, artworkDataUrl: dataUrl, solved: Boolean(env?.solved) });
    }
  }
  return results;
}

function inspectStudioProgress(
  pages: VolumePageRef[],
  puzzles: Record<string, SavedPuzzleEnvelope<unknown>>,
): StudioProgressSummary | null {
  const studioPage = pages.find(
    (p) => p.kind === 'dot-to-dot' || p.kind === 'coloring',
  );
  if (!studioPage) return null;

  const env = puzzles[studioPage.puzzleId];
  const raw = env?.data;
  let dotsCompleted = false;
  let connectedCount = 0;
  let coloredRegionCount = 0;
  const usedSet = new Set<number>();

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    if (typeof rec.dotsCompleted === 'boolean') dotsCompleted = rec.dotsCompleted;
    if (typeof rec.connectedCount === 'number' && Number.isFinite(rec.connectedCount)) {
      connectedCount = rec.connectedCount;
    }

    const coloringObj =
      rec.coloringState && typeof rec.coloringState === 'object'
        ? (rec.coloringState as Record<string, unknown>)
        : rec;

    if (
      coloringObj.filledRegions &&
      typeof coloringObj.filledRegions === 'object' &&
      !Array.isArray(coloringObj.filledRegions)
    ) {
      const entries = Object.values(coloringObj.filledRegions as Record<string, unknown>);
      coloredRegionCount = entries.length;
      for (const val of entries) {
        if (typeof val === 'number' && Number.isFinite(val)) {
          usedSet.add(val);
        }
      }
    }
  }

  return {
    page: studioPage,
    dotsCompleted,
    connectedCount,
    coloredRegionCount,
    usedColorIndices: Array.from(usedSet).sort((a, b) => a - b),
    artworkDataUrl: readCustomArtworkDataUrl(studioPage.puzzleId, raw),
    solved: Boolean(env?.solved),
    progressPercent: env?.progressPercent ?? 0,
  };
}

export const KeepsakeDrawer: React.FC<KeepsakeDrawerProps> = ({
  manifest,
  puzzles,
  bookmarks,
  puzzleCache,
  metaSymbols,
  publishedVolumes,
  activeVolumeId,
  onSelectVolume,
  vaultCracked = false,
  blenderToolUsed = false,
  sessionSolvedCount = 0,
  onVaultUnsealedOpen,
  onVaultCracked,
  onPlayFoley,
  onSelectPage,
  onClose,
}) => {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [failedShelfSlugs, setFailedShelfSlugs] = useState<Record<string, boolean>>({});
  const [savedPrintId, setSavedPrintId] = useState<string | null>(null);
  const savedPrintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedPrintTimerRef.current !== null) {
        window.clearTimeout(savedPrintTimerRef.current);
      }
    };
  }, []);

  const handleSavePrint = (puzzleId: string, shortTitle: string, artworkDataUrl: string) => {
    const filename = buildPrintDownloadFilename(shortTitle, artworkDataUrl);
    const ok = triggerLocalPrintDownload(artworkDataUrl, filename);
    if (!ok) return;
    onPlayFoley?.('pencil_tap', { pitchRate: 1.08 });
    setSavedPrintId(puzzleId);
    if (savedPrintTimerRef.current !== null) {
      window.clearTimeout(savedPrintTimerRef.current);
    }
    savedPrintTimerRef.current = window.setTimeout(() => {
      setSavedPrintId((prev) => (prev === puzzleId ? null : prev));
    }, 2800);
  };
  const chimeFiredRef = useRef(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [inspectedAwardId, setInspectedAwardId] = useState<string | null>(null);
  const awardDetailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (inspectedAwardId && typeof awardDetailRef.current?.scrollIntoView === 'function') {
      awardDetailRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [inspectedAwardId]);
  const [fetchedStudioMedia, setFetchedStudioMedia] = useState<{
    puzzleId: string;
    inkUrl: string | null;
    paletteHexes: string[] | null;
  } | null>(null);

  // Interactive Watchmaker's Back-Cover Meta-Vault state (M · C · E · I · H -> CHIME, zero native text fields!)
  const vaultConfig = VOL1_MARGINALIA_AND_VAULT.backCoverMetaVault;
  const orderedDialSeals = useMemo(() => getOrderedDialSeals(vaultConfig), [vaultConfig]);
  const [dialSequence, setDialSequence] = useState<number[]>([]);
  const [dialFeedback, setDialFeedback] = useState<string | null>(null);
  const [dialWrong, setDialWrong] = useState(false);
  const [showRiddleHint, setShowRiddleHint] = useState(false);
  const [inspectedSealIndex, setInspectedSealIndex] = useState<number | null>(null);
  const [localVaultCracked, setLocalVaultCracked] = useState(vaultCracked);
  const [justCrackedAnim, setJustCrackedAnim] = useState(false);

  useEffect(() => {
    if (vaultCracked) {
      setLocalVaultCracked(true);
    }
  }, [vaultCracked]);

  const pages = manifest.pages;
  const totalPages = pages.length;

  let solvedCount = 0;
  let totalElapsedMs = 0;
  let totalHints = 0;
  let latestSolvedIso: string | undefined;
  const bookmarkedPages: VolumePageRef[] = [];

  for (const page of pages) {
    const env = puzzles[page.puzzleId];
    if (env?.solved) {
      solvedCount += 1;
      if (env.solvedAtIso && (!latestSolvedIso || env.solvedAtIso > latestSolvedIso)) {
        latestSolvedIso = env.solvedAtIso;
      }
    }
    if (env?.elapsedMs) totalElapsedMs += env.elapsedMs;
    if (env?.hintsUsed) totalHints += env.hintsUsed;
    if (bookmarks[page.puzzleId] || env?.bookmarked) {
      bookmarkedPages.push(page);
    }
  }

  const completionPct = totalPages > 0 ? Math.round((solvedCount / totalPages) * 100) : 0;
  const isIssueComplete = totalPages > 0 && solvedCount >= totalPages;
  const issueNumPadded = String(manifest.issueNumber).padStart(2, '0');
  const currentIssueShelf = getIssueShelfEntry(manifest.issueNumber);
  const currentVolId = activeVolumeId ?? manifest.volumeId;
  const shelfIssues = useMemo(
    () =>
      ISSUE_SHELF_COPY.issues
        .filter((i) => i.issueNumber !== manifest.issueNumber)
        .sort((a, b) => a.issueNumber - b.issueNumber),
    [manifest.issueNumber],
  );
  const hasOtherPublishedVolumes = useMemo(
    () => (publishedVolumes ?? []).some((v) => v.volumeId !== currentVolId),
    [publishedVolumes, currentVolId],
  );
  const studio = inspectStudioProgress(pages, puzzles);
  const customArtworks = inspectAllStudioArtworks(pages, puzzles);

  // Resolve 5 Brass Dial Seals against manifest pages & save state
  const sealEntries = useMemo(
    () =>
      orderedDialSeals.map((seal) => {
        const matchedPage = findPageForBrassSeal(seal, pages);
        const unlocked = Boolean(matchedPage && puzzles[matchedPage.puzzleId]?.solved);
        const customSym = matchedPage ? metaSymbols?.[matchedPage.puzzleId] : undefined;
        return {
          seal,
          matchedPage,
          unlocked,
          displayLetter: seal.engravedLetter,
          customGlyph: customSym?.glyph,
          customToken: customSym?.codeToken,
        };
      }),
    [orderedDialSeals, pages, puzzles, metaSymbols],
  );

  const unlockedSealsCount = sealEntries.filter((e) => e.unlocked).length;
  const allSealsUnlocked =
    orderedDialSeals.length > 0 && unlockedSealsCount >= vaultConfig.requiredSealsCount;
  const isVaultCracked = vaultCracked || localVaultCracked;
  const dynamicIssueTotal = getDynamicIssuePageCount(totalPages, vaultConfig);
  const earnedFullHorologist = totalPages > 0 && solvedCount >= dynamicIssueTotal;
  const fullHonorsStampLabel = formatFullIssueHonorsLabel(totalPages, vaultConfig);

  const collectorAwards = useMemo(
    () =>
      evaluateKeepsakeAwards({
        pages,
        puzzles,
        vaultCracked: isVaultCracked,
        blenderToolUsed,
        sessionSolvedCount,
      }),
    [pages, puzzles, isVaultCracked, blenderToolUsed, sessionSolvedCount],
  );
  const earnedAwardsCount = collectorAwards.filter((a) => a.unlocked).length;
  const inspectedAward =
    collectorAwards.find((a) => a.stamp.id === inspectedAwardId) ?? null;

  const acceptedNormalizedAnswers = useMemo(() => {
    const set = new Set<string>();
    set.add(vaultConfig.finalRiddle.answer.replace(/\s+/g, '').toUpperCase());
    for (const ans of vaultConfig.finalRiddle.acceptedAnswers) {
      set.add(ans.replace(/\s+/g, '').toUpperCase());
    }
    return set;
  }, [vaultConfig]);

  const handleDialSealTap = (entry: (typeof sealEntries)[number]) => {
    // Locked seal: jump straight to its source page so the player can unlock it
    if (!entry.unlocked) {
      if (entry.matchedPage) {
        onSelectPage(entry.matchedPage);
      }
      return;
    }

    // Fewer than 5 seals unlocked: inspect this seal's engraved clue line
    if (!allSealsUnlocked) {
      onPlayFoley?.('pencil_tap', { pitchRate: 1.02 });
      setInspectedSealIndex((prev) =>
        prev === entry.seal.sealIndex ? null : entry.seal.sealIndex,
      );
      return;
    }

    // Already cracked: inspect clue line cleanly
    if (isVaultCracked) {
      onPlayFoley?.('ui_click');
      setInspectedSealIndex((prev) =>
        prev === entry.seal.sealIndex ? null : entry.seal.sealIndex,
      );
      return;
    }

    // All 5 unlocked & winding the Watchmaker's Riddle (M · C · E · I · H -> CHIME)
    const id = entry.seal.sealIndex;
    let nextSeq: number[];
    if (dialWrong) {
      nextSeq = [id];
      setDialWrong(false);
      setDialFeedback(null);
    } else if (dialSequence.includes(id)) {
      nextSeq = dialSequence.filter((item) => item !== id);
      setDialFeedback(null);
    } else {
      nextSeq = [...dialSequence, id];
    }

    setDialSequence(nextSeq);
    onPlayFoley?.('pencil_tap', { pitchRate: 0.94 + nextSeq.length * 0.06 });

    if (nextSeq.length === orderedDialSeals.length) {
      const candidate = nextSeq
        .map(
          (sealId) =>
            orderedDialSeals.find((s) => s.sealIndex === sealId)?.engravedLetter ?? '',
        )
        .join('')
        .toUpperCase();

      if (acceptedNormalizedAnswers.has(candidate)) {
        setLocalVaultCracked(true);
        setJustCrackedAnim(true);
        setDialWrong(false);
        setDialFeedback(null);
        onVaultCracked?.();
      } else {
        setDialWrong(true);
        setDialFeedback(
          `“${candidate}” clicks short of 12:15 — tap any brass seal or Reset Dial to wind again.`,
        );
        onPlayFoley?.('error_thud');
      }
    }
  };

  // Move keyboard focus cleanly into dialog on open
  useEffect(() => {
    closeBtnRef.current?.focus({ preventScroll: true });
  }, []);

  // Celebratory chime once when opening an unsealed 5/5 Meta-Puzzle Vault
  useEffect(() => {
    if ((allSealsUnlocked || isIssueComplete) && !chimeFiredRef.current) {
      chimeFiredRef.current = true;
      onVaultUnsealedOpen?.();
    }
  }, [allSealsUnlocked, isIssueComplete, onVaultUnsealedOpen]);

  const cachedStudioData = studio ? puzzleCache?.[studio.page.puzzleId] : undefined;
  const cachedMedia = extractStudioMediaFromPuzzle(cachedStudioData);

  // If the Studio plate hasn't been opened yet, dynamically inspect its puzzle JSON for completedInkUrl & palette
  useEffect(() => {
    if (!studio) return;
    if (cachedMedia.inkUrl) return;
    if (fetchedStudioMedia?.puzzleId === studio.page.puzzleId) return;
    if (typeof fetch !== 'function') return;

    let cancelled = false;
    fetch(resolveAssetUrl(studio.page.dataUrl), { cache: 'default' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (cancelled || !data) return;
        const parsed = extractStudioMediaFromPuzzle(data);
        setFetchedStudioMedia({
          puzzleId: studio.page.puzzleId,
          inkUrl: parsed.inkUrl,
          paletteHexes: parsed.paletteHexes,
        });
      })
      .catch(() => {
        // Silent graceful fallback to typographic page badge if offline
      });

    return () => {
      cancelled = true;
    };
  }, [studio?.page.puzzleId, studio?.page.dataUrl, cachedMedia.inkUrl, fetchedStudioMedia?.puzzleId]);

  const matchedFetched =
    studio && fetchedStudioMedia && fetchedStudioMedia.puzzleId === studio.page.puzzleId
      ? fetchedStudioMedia
      : null;
  const rawInkUrl = cachedMedia.inkUrl ?? matchedFetched?.inkUrl ?? null;
  const studioThumbSrc = rawInkUrl ? resolveAssetUrl(rawInkUrl) : null;
  const studioPaletteHexes =
    cachedMedia.paletteHexes ?? matchedFetched?.paletteHexes ?? FALLBACK_STUDIO_PALETTE;

  return (
    <div
      className="fb-sheet-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="fb-keepsake-sheet fb-paper-surface"
        role="dialog"
        aria-modal="true"
        aria-label="Back-Cover Keepsake and Progress Folio"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="fb-keepsake-header">
          <div>
            <h2 className="fb-keepsake-title">Back-Cover Keepsake</h2>
            <p className="fb-keepsake-sub fb-tabular">
              Issue No. {issueNumPadded} · {manifest.editionLabel}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="fb-btn fb-sheet-close-btn"
            aria-label="Close Keepsake"
            onClick={onClose}
          >
            Close
          </button>
        </header>

        <div className="fb-keepsake-scroll">
          {/* Grand Master Solver Certificate & Gold-Vermilion Wax Seal (Unlocked at 100%) */}
          {isIssueComplete ? (
            <div
              className="fb-certificate-card"
              role="region"
              aria-label={`Issue No. ${issueNumPadded} Master Solver Certificate`}
            >
              <div className="fb-certificate-inner">
                <div className="fb-certificate-copy">
                  <p className="fb-certificate-kicker fb-tabular">
                    Issue No. {issueNumPadded} · Complete Edition
                  </p>
                  <h3 className="fb-certificate-heading">Master Solver Certificate</h3>
                  <p className="fb-certificate-body">
                    Every puzzle in <strong>{manifest.title}</strong> has been solved and verified
                    in ink ({formatTotalTime(totalElapsedMs)} · {formatCompletedDate(latestSolvedIso)}).
                  </p>
                  {currentIssueShelf?.grandCompletePostscript && (
                    <p className="fb-certificate-postscript">
                      ✦ &ldquo;{currentIssueShelf.grandCompletePostscript}&rdquo;
                    </p>
                  )}
                </div>

                {/* Illustrated Gold-Vermilion Scalloped Wax Seal */}
                <div className="fb-wax-seal" aria-hidden="true">
                  <svg viewBox="0 0 92 108" width="84" height="98">
                    {/* Twin trailing editorial gold-vermilion ribbons */}
                    <polygon points="28,68 42,68 38,104 31,96 22,102" fill="#C23B2B" stroke="#1C1B19" strokeWidth="1.2" />
                    <polygon points="50,68 64,68 70,102 61,96 54,104" fill="#D49A2A" stroke="#1C1B19" strokeWidth="1.2" />
                    {/* Gold starburst scalloped outer wax collar */}
                    <polygon
                      points="46,4 53,12 63,8 66,18 77,19 76,29 85,35 80,45 85,55 76,61 77,71 66,72 63,82 53,78 46,86 39,78 29,82 26,72 15,71 16,61 7,55 12,45 7,35 16,29 15,19 26,18 29,8 39,12"
                      fill="#D49A2A"
                      stroke="#1C1B19"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                    {/* Deep vermilion embossed inner wax disc */}
                    <circle cx="46" cy="45" r="27" fill="#C23B2B" stroke="#FAF7F0" strokeWidth="1.6" />
                    <circle cx="46" cy="45" r="22" fill="none" stroke="#F6DFA8" strokeWidth="1" strokeDasharray="3 2" />
                    <text
                      x="46"
                      y="42"
                      textAnchor="middle"
                      fill="#FAF7F0"
                      fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
                      fontSize="14"
                      fontWeight="800"
                    >
                      100%
                    </text>
                    <text
                      x="46"
                      y="55"
                      textAnchor="middle"
                      fill="#F6DFA8"
                      fontFamily="'IBM Plex Sans', sans-serif"
                      fontSize="8.5"
                      fontWeight="700"
                      letterSpacing="0.8"
                    >
                      MASTER
                    </text>
                  </svg>
                </div>
              </div>
            </div>
          ) : (
            <div className="fb-certificate-teaser">
              <span className="fb-certificate-teaser-title">
                Master Solver Certificate
              </span>
              <span className="fb-certificate-teaser-sub fb-tabular">
                Stamp all {totalPages} pages to earn the Issue No. {issueNumPadded} Gold-Vermilion Wax Seal.
              </span>
            </div>
          )}

          {/* Editorial Issue Completion Bar & Ledger */}
          <div className="fb-keepsake-ledger">
            <div className="fb-keepsake-progress-head">
              <span className="fb-keepsake-ratio fb-tabular">
                {solvedCount} of {totalPages} Pages Stamped
              </span>
              <span className="fb-keepsake-pct fb-tabular">{completionPct}%</span>
            </div>
            <div className="fb-keepsake-rule-track" aria-hidden="true">
              <div
                className="fb-keepsake-rule-fill"
                style={{ width: `${completionPct}%` }}
              />
            </div>

            <dl className="fb-keepsake-stats">
              <div className="fb-keepsake-stat-item">
                <dt>Play Time</dt>
                <dd className="fb-tabular">{formatTotalTime(totalElapsedMs)}</dd>
              </div>
              <div className="fb-keepsake-stat-item">
                <dt>Dog-Eared</dt>
                <dd className="fb-tabular">{bookmarkedPages.length}</dd>
              </div>
              <div className="fb-keepsake-stat-item">
                <dt>Hints Used</dt>
                <dd className="fb-tabular">{totalHints}</dd>
              </div>
            </dl>
          </div>

          {/* Interactive Back-Cover Meta-Vault (Issue No. 01: M · C · E · I · H -> CHIME, strictly zero native text fields!) */}
          {manifest.issueNumber === 1 && (
          <div className="fb-keepsake-section">
            <div className="fb-vault-header">
              <h3
                className="fb-keepsake-section-heading"
                style={{ borderBottom: 'none', paddingBottom: 0 }}
              >
                {vaultConfig.vaultTitle}
              </h3>
              <span className="fb-vault-count fb-tabular">
                {isVaultCracked
                  ? vaultConfig.collectorEpilogue.keepsakeStampLabel
                  : `${unlockedSealsCount} / ${vaultConfig.requiredSealsCount} Brass Seals`}
              </span>
            </div>

            <div
              className="fb-vault-box"
              data-unlocked={allSealsUnlocked ? 'true' : 'false'}
              data-cracked={isVaultCracked ? 'true' : 'false'}
              role="region"
              aria-label="Back-Cover Meta-Puzzle Vault"
            >
              {/* Golden Escapement Keepsake Stamp & Epilogue once CHIME is dialed */}
              {isVaultCracked && (
                <div
                  className="fb-escapement-epilogue"
                  role="region"
                  aria-label="Golden Escapement Keepsake Stamp"
                >
                  <div className="fb-escapement-copy">
                    <p className="fb-escapement-kicker fb-tabular">
                      {vaultConfig.collectorEpilogue.keepsakeStampLabel} · C · H · I · M · E
                    </p>
                    <h4 className="fb-escapement-headline">
                      {vaultConfig.collectorEpilogue.headline}
                    </h4>
                    <p className="fb-escapement-note">
                      {vaultConfig.collectorEpilogue.epilogueNote}
                    </p>
                  </div>
                  <div
                    className="fb-escapement-stamp"
                    data-just-cracked={justCrackedAnim ? 'true' : 'false'}
                  >
                    {justCrackedAnim && (
                      <div className="fb-vault-chime-burst" aria-hidden="true">
                        {[
                          { dx: -56, dy: -28, rot: -25, color: '#D49A2A', sym: '✦' },
                          { dx: -32, dy: -52, rot: 20, color: '#C23B2B', sym: '◆' },
                          { dx: 12, dy: -56, rot: 45, color: '#D49A2A', sym: '✦' },
                          { dx: 48, dy: -36, rot: -35, color: '#266541', sym: '◆' },
                          { dx: 58, dy: 8, rot: 30, color: '#D49A2A', sym: '✦' },
                          { dx: 44, dy: 46, rot: -40, color: '#C23B2B', sym: '◆' },
                          { dx: -8, dy: 56, rot: 15, color: '#D49A2A', sym: '✦' },
                          { dx: -48, dy: 38, rot: -20, color: '#1D4E89', sym: '◆' },
                        ].map((sp, i) => (
                          <span
                            key={i}
                            className="fb-vault-chime-spark"
                            style={
                              {
                                '--dx': `${sp.dx}px`,
                                '--dy': `${sp.dy}px`,
                                '--rot': `${sp.rot}deg`,
                                color: sp.color,
                                animationDelay: `${i * 26}ms`,
                              } as React.CSSProperties
                            }
                          >
                            {sp.sym}
                          </span>
                        ))}
                      </div>
                    )}
                    <GoldenEscapementStamp
                      label={vaultConfig.collectorEpilogue.keepsakeStampLabel}
                    />
                  </div>
                </div>
              )}

              {/* Watchmaker's Riddle Prompt & Hairline 5-Letter Brass Winding Tray (zero native text fields!) */}
              {allSealsUnlocked && !isVaultCracked && (
                <div className="fb-vault-riddle">
                  <p className="fb-vault-riddle-prompt">{vaultConfig.finalRiddle.prompt}</p>
                  <div
                    className="fb-vault-tray"
                    data-wrong={dialWrong ? 'true' : 'false'}
                    role="status"
                    aria-live="polite"
                    aria-label="Dialed Watchmaker word"
                  >
                    {orderedDialSeals.map((_, slotIdx) => {
                      const chosenSealId = dialSequence[slotIdx];
                      const chosenLetter =
                        chosenSealId !== undefined
                          ? (orderedDialSeals.find((s) => s.sealIndex === chosenSealId)
                              ?.engravedLetter ?? '')
                          : '';
                      return (
                        <span
                          key={slotIdx}
                          className="fb-vault-tray-slot"
                          data-filled={chosenLetter ? 'true' : 'false'}
                        >
                          {chosenLetter || '·'}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5 Engraved Brass Dial Seal Medallions in Scrambled Dial Order (M · C · E · I · H) */}
              <div className="fb-vault-slots">
                {sealEntries.map((entry) => {
                  const { seal, matchedPage, unlocked, displayLetter } = entry;
                  const pageNum = String(matchedPage?.pageNumber ?? seal.sealIndex).padStart(
                    2,
                    '0',
                  );
                  const theme = matchedPage ? getGenreTheme(matchedPage.kind) : null;
                  const engagedIdx = dialSequence.indexOf(seal.sealIndex);
                  const isEngaged = allSealsUnlocked && !isVaultCracked && engagedIdx >= 0;

                  return (
                    <button
                      key={seal.sourcePageId}
                      type="button"
                      className="fb-btn fb-vault-slot"
                      data-unlocked={unlocked ? 'true' : 'false'}
                      data-engaged={isEngaged ? 'true' : 'false'}
                      data-seal-letter={displayLetter}
                      aria-pressed={allSealsUnlocked && !isVaultCracked ? isEngaged : undefined}
                      style={
                        unlocked
                          ? ({
                              '--vault-ink': theme?.primary ?? '#9A7228',
                            } as React.CSSProperties)
                          : undefined
                      }
                      aria-label={
                        !unlocked
                          ? `Locked brass seal ${seal.romanNumeral} from page ${pageNum}, tap to play`
                          : allSealsUnlocked && !isVaultCracked
                            ? `Brass dial seal ${displayLetter} (${seal.romanNumeral})${isEngaged ? `, dialed position ${engagedIdx + 1}` : ', tap to wind'}`
                            : `Unlocked brass seal ${seal.romanNumeral}, letter ${displayLetter}`
                      }
                      onClick={() => handleDialSealTap(entry)}
                    >
                      {unlocked ? (
                        <WatchmakerGearGlyph
                          inkHex={theme?.primary ?? '#9A7228'}
                          glyph={displayLetter}
                          engaged={isEngaged}
                        />
                      ) : (
                        <svg
                          className="fb-vault-socket-svg"
                          viewBox="0 0 44 44"
                          width="40"
                          height="40"
                          aria-hidden="true"
                        >
                          <circle
                            cx="22"
                            cy="22"
                            r="15"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.2"
                            strokeDasharray="3 3"
                          />
                          <line
                            x1="22"
                            y1="11"
                            x2="22"
                            y2="33"
                            stroke="currentColor"
                            strokeWidth="0.8"
                            opacity="0.45"
                          />
                          <line
                            x1="11"
                            y1="22"
                            x2="33"
                            y2="22"
                            stroke="currentColor"
                            strokeWidth="0.8"
                            opacity="0.45"
                          />
                          <text
                            x="22"
                            y="26"
                            textAnchor="middle"
                            fill="currentColor"
                            fontSize="13"
                            fontWeight="700"
                          >
                            ?
                          </text>
                        </svg>
                      )}
                      <span className="fb-vault-token fb-tabular">
                        {isEngaged
                          ? `#${engagedIdx + 1}`
                          : unlocked
                            ? seal.romanNumeral
                            : `p.${pageNum}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Frameless Dial Controls while Winding (Reset Dial + Riddle Nudge, >=44px) */}
              {allSealsUnlocked && !isVaultCracked && (
                <div className="fb-vault-controls">
                  <button
                    type="button"
                    className="fb-btn fb-vault-action-link"
                    disabled={dialSequence.length === 0}
                    onClick={() => {
                      onPlayFoley?.('ui_click');
                      setDialSequence([]);
                      setDialWrong(false);
                      setDialFeedback(null);
                    }}
                  >
                    Reset Dial
                  </button>
                  <button
                    type="button"
                    className="fb-btn fb-vault-action-link"
                    aria-expanded={showRiddleHint}
                    onClick={() => {
                      onPlayFoley?.('hint_rustle');
                      setShowRiddleHint((prev) => !prev);
                    }}
                  >
                    {showRiddleHint ? 'Hide Nudge' : 'Riddle Nudge'}
                  </button>
                </div>
              )}

              {dialFeedback && (
                <p className="fb-vault-feedback" role="status" aria-live="polite">
                  {dialFeedback}
                </p>
              )}

              {allSealsUnlocked && !isVaultCracked && showRiddleHint && (
                <p className="fb-vault-hint">
                  ☞ {vaultConfig.finalRiddle.hint}
                </p>
              )}

              {/* Inspected Seal Clue Line when tapping an unlocked seal */}
              {inspectedSealIndex !== null && (!allSealsUnlocked || isVaultCracked) && (() => {
                const inspected = sealEntries.find(
                  (e) => e.seal.sealIndex === inspectedSealIndex,
                );
                if (!inspected || !inspected.unlocked) return null;
                return (
                  <p className="fb-vault-clue-note">
                    <strong>
                      Seal {inspected.seal.romanNumeral} ({inspected.displayLetter}):
                    </strong>{' '}
                    {inspected.seal.clueLine}
                  </p>
                );
              })()}

              {/* Full Issue Honors Banner once every Issue No. 1 page is stamped (dynamic X/X) */}
              {earnedFullHorologist && (
                <div className="fb-vault-horologist-honors">
                  <span className="fb-vault-horologist-label fb-tabular">
                    ✦ {fullHonorsStampLabel}
                  </span>
                  <p className="fb-vault-caption">
                    {vaultConfig.collectorEpilogue.fullIssueHonors.note}
                  </p>
                </div>
              )}

              <p className="fb-vault-caption">
                {isVaultCracked
                  ? 'Vault unsealed — the Watchmaker’s escapement keeps perfect 12:15 time.'
                  : allSealsUnlocked
                    ? 'Vault unsealed — tap the five brass seal medallions in order to wind the riddle.'
                    : vaultConfig.vaultSubtitle}
              </p>
            </div>
          </div>
          )}

          {/* Watchmaker's Collector Brass Stamps (12 bespoke seals from content/shared/keepsake-awards.json — zero bubbles/boxes!) */}
          <div
            className="fb-keepsake-section"
            role="region"
            aria-label={KEEPSAKE_AWARDS_CATALOG.galleryTitle}
          >
            <div className="fb-vault-header">
              <h3
                className="fb-keepsake-section-heading"
                style={{ borderBottom: 'none', paddingBottom: 0 }}
              >
                {KEEPSAKE_AWARDS_CATALOG.galleryTitle}
              </h3>
              <span className="fb-vault-count fb-tabular">
                {earnedAwardsCount} / {collectorAwards.length} Earned
              </span>
            </div>
            <p className="fb-awards-subtitle">{KEEPSAKE_AWARDS_CATALOG.gallerySubtitle}</p>

            <div className="fb-awards-grid">
              {collectorAwards.map((award) => {
                const isSelected = inspectedAwardId === award.stamp.id;
                return (
                  <button
                    key={award.stamp.id}
                    type="button"
                    className="fb-btn fb-award-plaque"
                    data-award-id={award.stamp.id}
                    data-unlocked={award.unlocked ? 'true' : 'false'}
                    data-selected={isSelected ? 'true' : 'false'}
                    aria-pressed={isSelected}
                    aria-label={`${award.stamp.title} — ${award.unlocked ? 'Earned' : `Locked (${award.progressLabel})`}: ${award.stamp.criteria}`}
                    style={
                      {
                        '--award-accent': award.parchmentInkHex,
                      } as React.CSSProperties
                    }
                    onClick={() => {
                      onPlayFoley?.(award.unlocked ? 'pencil_tap' : 'ui_click', {
                        pitchRate: award.unlocked ? 1.06 : 0.96,
                      });
                      setInspectedAwardId((prev) =>
                        prev === award.stamp.id ? null : award.stamp.id,
                      );
                    }}
                  >
                    <CollectorStampMedallion award={award} />
                    <span className="fb-award-title">{award.stamp.title}</span>
                    <span className="fb-award-status fb-tabular">
                      {award.unlocked ? '✦ Earned' : award.progressLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {inspectedAward && (
              <div
                ref={awardDetailRef}
                className="fb-award-detail-slip"
                data-unlocked={inspectedAward.unlocked ? 'true' : 'false'}
                style={
                  {
                    '--award-accent': inspectedAward.parchmentInkHex,
                  } as React.CSSProperties
                }
                role="status"
                aria-live="polite"
              >
                <div className="fb-award-detail-head">
                  <span className="fb-award-detail-title">{inspectedAward.stamp.title}</span>
                  <span className="fb-award-detail-badge fb-tabular">
                    {inspectedAward.unlocked
                      ? '✦ Stamped'
                      : `${inspectedAward.progressCurrent} / ${inspectedAward.progressTarget}`}
                  </span>
                </div>
                <p className="fb-award-detail-criteria">{inspectedAward.stamp.criteria}</p>
                {inspectedAward.unlocked && (
                  <p className="fb-award-detail-quip">
                    &ldquo;{inspectedAward.stamp.ribbonQuip}&rdquo;
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Hand-Colored Studio Keepsake Masterpiece Gallery (when player has custom artworkDataUrl!) */}
          {customArtworks.length > 0 && (
            <div className="fb-keepsake-section">
              <h3 className="fb-keepsake-section-heading">Your Hand-Colored Keepsakes</h3>
              <div className="fb-studio-masterpiece-gallery">
                {customArtworks.map((item) => {
                  const isSaved = savedPrintId === item.page.puzzleId;
                  return (
                    <div key={item.page.puzzleId} className="fb-studio-masterpiece-card">
                      <button
                        type="button"
                        className="fb-btn fb-studio-masterpiece-btn"
                        aria-label={`Open hand-colored masterpiece: ${item.page.shortTitle}`}
                        onClick={() => onSelectPage(item.page)}
                      >
                        <span className="fb-studio-masterpiece-frame">
                          <img
                            src={item.artworkDataUrl}
                            alt={`Hand-colored ${item.page.shortTitle}`}
                            className="fb-studio-masterpiece-img"
                          />
                        </span>
                        <span className="fb-studio-masterpiece-caption">
                          <span className="fb-studio-thumb-title">{item.page.shortTitle}</span>
                          <span className="fb-studio-thumb-status fb-tabular">
                            p. {String(item.page.pageNumber).padStart(2, '0')} · Tap to admire or paint ▸
                          </span>
                        </span>
                      </button>
                      <div className="fb-studio-masterpiece-actions">
                        <button
                          type="button"
                          className="fb-btn fb-save-print-btn"
                          data-saved={isSaved ? 'true' : 'false'}
                          aria-label={
                            isSaved
                              ? `Print saved for ${item.page.shortTitle}`
                              : `Save print of ${item.page.shortTitle}`
                          }
                          onClick={() =>
                            handleSavePrint(
                              item.page.puzzleId,
                              item.page.shortTitle,
                              item.artworkDataUrl,
                            )
                          }
                        >
                          {isSaved ? (
                            <span>✓ Print saved!</span>
                          ) : (
                            <>
                              <svg
                                width="15"
                                height="15"
                                viewBox="0 0 16 16"
                                aria-hidden="true"
                              >
                                <path
                                  d="M8 2.2v7.6m0 0l-2.8-2.8M8 9.8l2.8-2.8M2.8 12.6h10.4"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                              <span>Save Print</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Studio Keepsake Plate Progress */}
          {studio && (
            <div className="fb-keepsake-section">
              <h3 className="fb-keepsake-section-heading">Studio Keepsake Plate</h3>
              <button
                type="button"
                className="fb-btn fb-studio-thumb-card"
                onClick={() => onSelectPage(studio.page)}
              >
                <span className="fb-studio-thumb-frame" aria-hidden="true">
                  {studio.artworkDataUrl ? (
                    <img
                      src={studio.artworkDataUrl}
                      alt=""
                      className="fb-studio-thumb-img fb-studio-thumb-img--colored"
                    />
                  ) : studioThumbSrc && !thumbFailed ? (
                    <img
                      src={studioThumbSrc}
                      alt=""
                      className="fb-studio-thumb-img"
                      style={{
                        opacity: studio.dotsCompleted || studio.coloredRegionCount > 0 || studio.solved ? 1 : 0.42,
                      }}
                      onError={() => setThumbFailed(true)}
                    />
                  ) : (
                    <span className="fb-studio-thumb-fallback fb-tabular">
                      p. {String(studio.page.pageNumber).padStart(2, '0')}
                    </span>
                  )}
                </span>

                <span className="fb-studio-thumb-meta">
                  <span className="fb-studio-thumb-title">{studio.page.shortTitle}</span>
                  <span className="fb-studio-thumb-status fb-tabular">
                    {studio.solved
                      ? 'Ink & color studio complete!'
                      : studio.coloredRegionCount > 0
                        ? `${studio.coloredRegionCount} regions colored (${Math.round(studio.progressPercent)}%)`
                        : studio.dotsCompleted
                          ? 'Outline traced — ready to color!'
                          : studio.connectedCount > 0
                            ? `${studio.connectedCount} dots connected`
                            : 'Tap to trace dots or color plate'}
                  </span>
                  <span className="fb-studio-swatches" aria-hidden="true">
                    {studioPaletteHexes.map((hex, i) => {
                      const idx = i + 1;
                      const filled = studio.solved || studio.usedColorIndices.includes(idx);
                      return (
                        <span
                          key={`${idx}-${hex}`}
                          className="fb-studio-swatch-dot"
                          data-filled={filled ? 'true' : 'false'}
                          style={{ backgroundColor: filled ? hex : 'transparent', borderColor: hex }}
                        />
                      );
                    })}
                  </span>
                </span>

                <span style={{ color: '#266541', fontWeight: 700, fontSize: 16 }} aria-hidden="true">
                  ▸
                </span>
              </button>
            </div>
          )}

          {/* Miniature Genre-Tinted SOLVED Stamp Gallery */}
          <div className="fb-keepsake-section">
            <h3 className="fb-keepsake-section-heading">Issue Stamp Folio</h3>
            <div className="fb-keepsake-stamps">
              {pages.map((page, idx) => {
                const env = puzzles[page.puzzleId];
                const isSolved = Boolean(env?.solved);
                const isLost =
                  !isSolved &&
                  Boolean(
                    env?.data &&
                      typeof env.data === 'object' &&
                      !Array.isArray(env.data) &&
                      (env.data as Record<string, unknown>).status === 'lost',
                  );
                const progress = isSolved ? 100 : isLost ? 0 : Math.min(99, env?.progressPercent ?? 0);
                const tilt = STAMP_TILTS[idx % STAMP_TILTS.length] ?? -6;
                const pageNum = String(page.pageNumber).padStart(2, '0');
                const theme = getGenreTheme(page.kind);

                return (
                  <button
                    key={page.puzzleId}
                    type="button"
                    className="fb-btn fb-keepsake-stamp-cell"
                    data-solved={isSolved ? 'true' : 'false'}
                    onClick={() => onSelectPage(page)}
                  >
                    {isSolved ? (
                      <span
                        className="fb-mini-seal"
                        style={{ transform: `rotate(${tilt}deg)` }}
                        aria-hidden="true"
                      >
                        <svg viewBox="0 0 72 72" width="58" height="58">
                          <circle
                            cx="36"
                            cy="36"
                            r="31"
                            fill="rgba(247, 243, 233, 0.45)"
                            stroke={theme.primary}
                            strokeWidth="2.8"
                            strokeDasharray="12 1.6 24 1.4"
                          />
                          <circle
                            cx="36"
                            cy="36"
                            r="26"
                            fill="none"
                            stroke={theme.primary}
                            strokeWidth="1.2"
                          />
                          <text
                            x="36"
                            y="33"
                            textAnchor="middle"
                            fill={theme.primary}
                            fontFamily="'Fraunces Variable', 'Fraunces', Georgia, serif"
                            fontSize="12"
                            fontWeight="800"
                          >
                            SOLVED
                          </text>
                          <text
                            x="36"
                            y="47"
                            textAnchor="middle"
                            fill={theme.primary}
                            fontFamily="'IBM Plex Sans', sans-serif"
                            fontSize="10"
                            fontWeight="700"
                          >
                            p. {pageNum}
                          </text>
                        </svg>
                      </span>
                    ) : (
                      <span
                        className="fb-mini-seal-empty fb-tabular"
                        style={{ borderColor: theme.primary, color: theme.primary }}
                        aria-hidden="true"
                      >
                        p. {pageNum}
                      </span>
                    )}

                    <span className="fb-keepsake-cell-title">{page.shortTitle}</span>
                    <span className="fb-keepsake-cell-meta fb-tabular">
                      {isSolved && env
                        ? formatTotalTime(env.elapsedMs)
                        : progress > 0
                          ? `${Math.round(progress)}% in progress`
                          : theme.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dog-Ear Bookmarks Quick-Jump */}
          <div className="fb-keepsake-section">
            <h3 className="fb-keepsake-section-heading">Dog-Ear Bookmarks</h3>
            {bookmarkedPages.length === 0 ? (
              <p className="fb-keepsake-empty-note">
                Fold the top-right corner of any puzzle page to pin a quick bookmark here.
              </p>
            ) : (
              <ul className="fb-keepsake-bookmarks">
                {bookmarkedPages.map((page) => (
                  <li key={page.puzzleId}>
                    <button
                      type="button"
                      className="fb-btn fb-keepsake-bookmark-btn"
                      onClick={() => onSelectPage(page)}
                    >
                      <span className="fb-toc-dogear-tag" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 16 16">
                          <path d="M3 2h10v12l-5-3.4L3 14V2z" fill="currentColor" />
                        </svg>
                      </span>
                      <span className="fb-tabular" style={{ color: 'var(--graphite)' }}>
                        p. {String(page.pageNumber).padStart(2, '0')}
                      </span>
                      <span style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>
                        {page.shortTitle}
                      </span>
                      <span aria-hidden="true">▸</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* The Royal Collector's Shelf — Data-Driven Anthology Issues 02 & 03 + Custom Folio Press (ZERO hardcoded shelf copy, ZERO dead buttons!) */}
          <div
            className="fb-keepsake-section"
            role="region"
            aria-label={ISSUE_SHELF_COPY.shelfTitle}
          >
            <div className="fb-vault-header">
              <h3
                className="fb-keepsake-section-heading"
                style={{ borderBottom: 'none', paddingBottom: 0 }}
              >
                {ISSUE_SHELF_COPY.shelfTitle}
              </h3>
              <span className="fb-vol2-kicker fb-tabular">
                {hasOtherPublishedVolumes ? 'Anthology Shelf' : 'Coming Next'}
              </span>
            </div>
            <p className="fb-awards-subtitle">{ISSUE_SHELF_COPY.shelfSubtitle}</p>

            <div className="fb-shelf-spine-list">
              {shelfIssues.map((issue) => {
                const pubVol = publishedVolumes?.find(
                  (v) => v.issueNumber === issue.issueNumber && v.volumeId !== currentVolId,
                );
                const coverPath =
                  getVerifiedShelfCoverUrl(issue.coverAssetSlug) ?? pubVol?.coverArtUrl ?? null;
                const showCover = Boolean(coverPath && !failedShelfSlugs[issue.coverAssetSlug]);
                const pubSolvedCount = pubVol
                  ? Object.values(loadBookSave(pubVol.volumeId).puzzles).filter((p) => p?.solved)
                      .length
                  : 0;
                const pubTotal = pubVol?.pageCount ?? issue.pageCount ?? 0;
                const pubTally = pubTotal > 0 ? `${pubSolvedCount}/${pubTotal}` : `${pubSolvedCount} stamped`;
                return (
                  <div
                    key={issue.id}
                    className="fb-vol2-teaser"
                    style={{ '--shelf-accent': issue.accentHex } as React.CSSProperties}
                  >
                    <div
                      className="fb-vol2-cover-plate"
                      style={{ backgroundColor: issue.accentHex }}
                      aria-hidden="true"
                    >
                      {showCover && coverPath ? (
                        <img
                          src={resolveAssetUrl(coverPath)}
                          alt=""
                          className="fb-vol2-cover-img"
                          onError={() =>
                            setFailedShelfSlugs((prev) => ({
                              ...prev,
                              [issue.coverAssetSlug]: true,
                            }))
                          }
                        />
                      ) : (
                        <span
                          className="fb-vol2-cover-fallback"
                          style={{ color: issue.textOnAccentHex }}
                        >
                          {getIssueRomanNumeral(issue.issueNumber)}
                        </span>
                      )}
                    </div>
                    <div className="fb-vol2-copy">
                      <p className="fb-vol2-issue-tag fb-tabular" style={{ color: issue.accentHex }}>
                        {issue.editionStamp}
                        {pubVol ? ` · ${pubTally}` : ''}
                      </p>
                      <h4 className="fb-vol2-title">{issue.title}</h4>
                      <p className="fb-vol2-tagline">{issue.tagline}</p>
                      <p className="fb-vol2-desc">{issue.teaserNote}</p>
                      {pubVol && onSelectVolume && (
                        <button
                          type="button"
                          className="fb-btn fb-shelf-open-vol-btn fb-tabular"
                          data-open-volume={pubVol.volumeId}
                          onClick={() => onSelectVolume(pubVol.volumeId)}
                        >
                          Open {pubVol.shortBadge ?? `Issue No. ${String(issue.issueNumber).padStart(2, '0')}`} ({pubTally}) ▸
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Any extra published Sprint 3 volumes (e.g. Bonus Arcade) not yet listed in issue-shelf-copy.json */}
              {(publishedVolumes ?? [])
                .filter(
                  (v) =>
                    v.volumeId !== currentVolId &&
                    !ISSUE_SHELF_COPY.issues.some((i) => i.issueNumber === v.issueNumber),
                )
                .map((extraVol) => {
                  const slugKey = `extra-${extraVol.volumeId}`;
                  const showCover = Boolean(extraVol.coverArtUrl && !failedShelfSlugs[slugKey]);
                  const accent = extraVol.accentHex ?? '#653C78';
                  const solvedNum = Object.values(loadBookSave(extraVol.volumeId).puzzles).filter(
                    (p) => p?.solved,
                  ).length;
                  const tally = extraVol.pageCount ? `${solvedNum}/${extraVol.pageCount}` : `${solvedNum} stamped`;
                  const openLabel =
                    extraVol.shortBadge ?? `Vol. ${String(extraVol.issueNumber).padStart(2, '0')}`;
                  return (
                    <div
                      key={slugKey}
                      className="fb-vol2-teaser"
                      style={{ '--shelf-accent': accent } as React.CSSProperties}
                    >
                      <div
                        className="fb-vol2-cover-plate"
                        style={{ backgroundColor: accent }}
                        aria-hidden="true"
                      >
                        {showCover && extraVol.coverArtUrl ? (
                          <img
                            src={resolveAssetUrl(extraVol.coverArtUrl)}
                            alt=""
                            className="fb-vol2-cover-img"
                            onError={() =>
                              setFailedShelfSlugs((prev) => ({ ...prev, [slugKey]: true }))
                            }
                          />
                        ) : (
                          <span className="fb-vol2-cover-fallback" style={{ color: '#FAF7F0' }}>
                            {getIssueRomanNumeral(extraVol.issueNumber)}
                          </span>
                        )}
                      </div>
                      <div className="fb-vol2-copy">
                        <p className="fb-vol2-issue-tag fb-tabular" style={{ color: accent }}>
                          {extraVol.editionLabel} · {tally}
                        </p>
                        <h4 className="fb-vol2-title">{extraVol.subtitle || extraVol.title}</h4>
                        {onSelectVolume && (
                          <button
                            type="button"
                            className="fb-btn fb-shelf-open-vol-btn fb-tabular"
                            data-open-volume={extraVol.volumeId}
                            onClick={() => onSelectVolume(extraVol.volumeId)}
                          >
                            Open {openLabel} ({tally}) ▸
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

              <div
                className="fb-shelf-custom-note"
                style={
                  {
                    '--shelf-accent': ISSUE_SHELF_COPY.customFolioShelfCard.accentHex,
                  } as React.CSSProperties
                }
              >
                <span className="fb-vol2-issue-tag fb-tabular">
                  {ISSUE_SHELF_COPY.customFolioShelfCard.editionStamp}
                </span>
                <span className="fb-shelf-custom-title">
                  {ISSUE_SHELF_COPY.customFolioShelfCard.title}
                </span>
                <span className="fb-vol2-desc">
                  {ISSUE_SHELF_COPY.customFolioShelfCard.tagline}{' '}
                  {ISSUE_SHELF_COPY.customFolioShelfCard.teaserNote}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
