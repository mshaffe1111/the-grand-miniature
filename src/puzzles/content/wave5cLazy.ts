/**
 * Sprint 5 Quantity Wave 5C — Lazy Chunk (`content-mega-wave5c`)
 * Loads `content/arcade/mega-puzzle-pack9.json` (+80 certified boards) strictly on demand:
 *  - Connections (+12)
 *  - Murdle (+8)
 *  - Rebus (+15 / 3 five-card galleries, incl. native `upside-down` renderer!)
 *  - Hangman (+20, filtered through 10-word Anthology Vault Guard)
 *  - Wordle (+25, filtered through 10-word Anthology Vault Guard)
 */

import megaPack9Raw from '../../../content/arcade/mega-puzzle-pack9.json';
import { isAnthologyVaultCode } from '../shared/vaultWordGuard';
import type {
  ConnectionsData,
  ConnectionsGroup,
  HangmanEntry,
  MurdleData,
  MurdleEntity,
  RebusData,
  RebusItem,
  WordleEntry,
} from '../../contracts';

interface RawConnections {
  id: string;
  title: string;
  subtitle: string;
  maxMistakes: number;
  shuffledTiles: string[];
  categories: Array<{
    tier: number;
    colorHex: string;
    textHex: string;
    title: string;
    tiles?: string[];
    words?: string[];
    celebrationLine: string;
  }>;
}

interface RawMurdle {
  id: string;
  shortTitle: string;
  title: string;
  setupBlurb: string;
  finalQuestion?: string;
  suspects: Array<{ id: string; name: string; role?: string; bio?: string; quote?: string }>;
  items: Array<{ id: string; name: string }>;
  locations: Array<{ id: string; name: string }>;
  clues: Array<string | { index: number; text: string }>;
  solution: {
    culprit: string;
    item: string;
    location: string;
    assignments: Record<string, { item: string; location: string }>;
  };
  revealNote: string;
}

interface RawRebus {
  id: string;
  galleryIndex?: number;
  layout?: string;
  displaySpec: {
    layout?: string;
    left?: string;
    right?: string;
    top?: string;
    bottom?: string;
    outer?: string;
    inner?: string;
    leftOuter?: string;
    rightOuter?: string;
    text?: string;
    repeatCount?: number;
    accentHex?: string;
  };
  acceptedAnswers: string[];
  hint: string;
  revealNote: string;
}

interface RawHangman {
  id: string;
  category: string;
  phrase: string;
  hint: string;
  flavorNote: string;
}

interface RawWordle {
  id: string;
  word: string;
  flavorNote?: string;
  revealNote?: string;
}

function makeShortLabel(fullName: string, kind: 'suspect' | 'item' | 'location'): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fullName;
  if (kind === 'suspect') {
    const first = parts[0];
    if (
      /^(chef|dr\.?|doctor|mr\.?|ms\.?|sir|lady|baron|madame|maestro|inspector|conductor|duchess|professor|captain)$/i.test(
        first,
      ) &&
      parts[1]
    ) {
      return parts[1];
    }
    return first;
  }
  return parts[parts.length - 1];
}

export function getWave5Connections(): ConnectionsData[] {
  const list = (megaPack9Raw.connectionsReplayBoards ?? []) as unknown as RawConnections[];
  return list.map((raw) => {
    const groups = raw.categories.slice(0, 4).map((cat, idx): ConnectionsGroup => {
      const diff = Math.min(4, Math.max(1, cat.tier || idx + 1)) as 1 | 2 | 3 | 4;
      const src = cat.tiles ?? cat.words ?? [];
      const words = [
        src[0] ?? '',
        src[1] ?? '',
        src[2] ?? '',
        src[3] ?? '',
      ] as [string, string, string, string];
      return {
        id: `${raw.id}-g${diff}`,
        difficulty: diff,
        category: cat.title,
        explanation: cat.celebrationLine,
        bandHex: cat.colorHex,
        textHex: cat.textHex,
        words,
      };
    });
    return {
      id: raw.id,
      kind: 'connections',
      title: raw.title,
      subtitle: raw.subtitle,
      maxMistakes: raw.maxMistakes || 4,
      groups: groups as [ConnectionsGroup, ConnectionsGroup, ConnectionsGroup, ConnectionsGroup],
      initialOrder: [...raw.shuffledTiles],
    };
  });
}

export function getWave5Murdles(): MurdleData[] {
  const list = (megaPack9Raw.murdleReplayCases ?? []) as unknown as RawMurdle[];
  return list.map((raw) => {
    const suspects: MurdleEntity[] = raw.suspects.map((s) => ({
      id: s.id,
      name: s.name,
      shortLabel: makeShortLabel(s.name, 'suspect'),
      blurb: s.quote ?? s.bio ?? s.role ?? s.name,
    }));
    const items: MurdleEntity[] = raw.items.map((it) => ({
      id: it.id,
      name: it.name,
      shortLabel: makeShortLabel(it.name, 'item'),
      blurb: it.name,
    }));
    const locations: MurdleEntity[] = raw.locations.map((loc) => ({
      id: loc.id,
      name: loc.name,
      shortLabel: makeShortLabel(loc.name, 'location'),
      blurb: loc.name,
    }));
    const solution: Record<string, { itemId: string; locationId: string }> = {};
    for (const [sid, pair] of Object.entries(raw.solution.assignments)) {
      if (!pair) continue;
      solution[sid] = { itemId: pair.item, locationId: pair.location };
    }
    const caseNumMatch = raw.shortTitle.match(/#?\d+/);
    const caseNumber = caseNumMatch ? `CASE ${caseNumMatch[0]}` : raw.shortTitle.toUpperCase();
    return {
      id: raw.id,
      kind: 'murdle',
      title: raw.title,
      caseNumber,
      intro: raw.finalQuestion ? `${raw.setupBlurb} ${raw.finalQuestion}` : raw.setupBlurb,
      suspects,
      items,
      locations,
      clues: raw.clues.map((c) => (typeof c === 'string' ? c : c.text)),
      solution,
      culpritSuspectId: raw.solution.culprit,
      epilogue: raw.revealNote,
    };
  });
}

function mapWave5RebusItem(raw: RawRebus): RebusItem {
  const spec = raw.displaySpec ?? {};
  const kind = (spec.layout ?? raw.layout ?? 'stack').toLowerCase();
  const accentHex = spec.accentHex ?? '#1C1B19';

  if (kind === 'split') {
    return {
      id: raw.id,
      layoutType: 'split',
      primaryText: spec.left ?? '',
      secondaryText: spec.right ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (kind === 'stack') {
    return {
      id: raw.id,
      layoutType: 'stack',
      primaryText: spec.top ?? '',
      secondaryText: spec.bottom ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (kind === 'inside') {
    const outerWord =
      spec.leftOuter || spec.rightOuter
        ? `${spec.leftOuter ?? ''} ${spec.rightOuter ?? ''}`.trim()
        : spec.outer ?? '';
    return {
      id: raw.id,
      layoutType: 'inside',
      primaryText: outerWord,
      secondaryText: spec.inner ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (kind === 'upside-down') {
    return {
      id: raw.id,
      layoutType: 'upside-down',
      primaryText: spec.text ?? '',
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  if (kind === 'repeat') {
    const count = Math.max(2, Math.min(4, spec.repeatCount ?? 2));
    const token = spec.text ?? '';
    return {
      id: raw.id,
      layoutType: 'repeat',
      primaryText: Array.from({ length: count }, () => token).join(' '),
      accentHex,
      acceptedAnswers: [...raw.acceptedAnswers],
      hint: raw.hint,
      revealNote: raw.revealNote,
    };
  }
  return {
    id: raw.id,
    layoutType: 'stack',
    primaryText: spec.text ?? spec.top ?? '',
    secondaryText: spec.bottom,
    accentHex,
    acceptedAnswers: [...raw.acceptedAnswers],
    hint: raw.hint,
    revealNote: raw.revealNote,
  };
}

export function getWave5RebusGalleries(): RebusData[] {
  const list = (megaPack9Raw.rebusReplayItems ?? []) as unknown as RawRebus[];
  if (list.length === 0) return [];
  const items = list.map(mapWave5RebusItem);
  const galleries: RebusData[] = [];
  for (let i = 0; i < items.length; i += 5) {
    const slice = items.slice(i, i + 5);
    const gNum = Math.floor(i / 5) + 1;
    galleries.push({
      id: `mega-p9-rebus-gallery-${gNum}`,
      kind: 'rebus',
      title: `Grand Press Sight-Puns · Gallery ${gNum + 2}`,
      subtitle: 'Five crisp grayscale visual idioms from the Wave 5 vault.',
      items: slice,
    });
  }
  return galleries;
}

export function getWave5HangmanEntries(): HangmanEntry[] {
  const list = (megaPack9Raw.hangmanReplayEntries ?? []) as unknown as RawHangman[];
  return list
    .filter((raw) => {
      const up = raw.phrase.trim().toUpperCase();
      return !isAnthologyVaultCode(up);
    })
    .map((raw) => ({
      id: raw.id,
      phrase: raw.phrase.toUpperCase(),
      category: raw.category,
      hint: raw.hint,
      flavorNote: raw.flavorNote,
    }));
}

export function getWave5WordleEntries(): WordleEntry[] {
  const list = (megaPack9Raw.wordleReplayTargets ?? []) as unknown as RawWordle[];
  const seen = new Set<string>();
  const out: WordleEntry[] = [];
  for (const raw of list) {
    const up = raw.word.trim().toUpperCase();
    if (up.length !== 5 || isAnthologyVaultCode(up) || seen.has(up)) continue;
    seen.add(up);
    out.push({
      word: up,
      definition: raw.revealNote ?? raw.flavorNote ?? 'Crisp five-letter collector word.',
    });
  }
  return out;
}
