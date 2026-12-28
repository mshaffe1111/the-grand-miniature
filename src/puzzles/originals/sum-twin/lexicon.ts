import type { SumTwinBoard } from '../shared/types';

const liveCache = new Map<number, Set<string>>();
const pendingFetches = new Map<number, Promise<Set<string> | null>>();

function resolvePublicJsonUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\.\//, '');
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      return new URL(clean, document.baseURI).toString();
    } catch {
      // Fallback below
    }
  }
  return `./${clean}`;
}

export function buildBaselineSumTwinLexicon(board: SumTwinBoard): Set<string> {
  const set = new Set<string>();
  set.add(board.topWord.toUpperCase());
  set.add(board.bottomWord.toUpperCase());
  const pairs = board.proof?.sampleEverydayPairs;
  if (Array.isArray(pairs)) {
    for (const pair of pairs) {
      for (const w of pair) {
        if (typeof w === 'string' && w.trim().length === board.wordLength) {
          set.add(w.trim().toUpperCase());
        }
      }
    }
  }
  return set;
}

export function getCachedLiveSumTwinLexicon(wordLength: number): Set<string> | null {
  return liveCache.get(wordLength) ?? null;
}

export function loadLiveSumTwinLexicon(wordLength: number): Promise<Set<string> | null> {
  const existing = liveCache.get(wordLength);
  if (existing) return Promise.resolve(existing);
  const inFlight = pendingFetches.get(wordLength);
  if (inFlight) return inFlight;
  if (typeof fetch !== 'function') return Promise.resolve(null);

  const relativePath =
    wordLength === 4
      ? './puzzles/vol2/v2-p08-word-ladder.json'
      : './puzzles/vol1/p05-wordle.json';
  const url = resolvePublicJsonUrl(relativePath);

  const promise = fetch(url, { cache: 'default' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as {
        allowedWords?: unknown;
        allowedGuesses?: unknown;
      };
      const rawList = wordLength === 4 ? data.allowedWords : data.allowedGuesses;
      if (!Array.isArray(rawList)) return null;
      const words = new Set<string>();
      for (const item of rawList) {
        if (typeof item === 'string' && item.length === wordLength) {
          words.add(item.toUpperCase());
        }
      }
      if (words.size > 0) {
        liveCache.set(wordLength, words);
        return words;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      pendingFetches.delete(wordLength);
    });

  pendingFetches.set(wordLength, promise);
  return promise;
}

export function mergeSumTwinLexicons(
  baseline: ReadonlySet<string>,
  live: ReadonlySet<string> | null,
): Set<string> {
  if (!live || live.size === 0) return new Set(baseline);
  const merged = new Set<string>(live);
  for (const w of baseline) merged.add(w);
  return merged;
}
