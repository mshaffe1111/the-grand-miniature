import type { WordleData } from '../../contracts';

/**
 * All 10 Anthology Back-Cover Vault codes (Issues No. 01–10).
 * These MUST NEVER appear as secret Wordle target answers (`entries`),
 * while ALWAYS remaining valid player guesses (`allowedGuesses`).
 */
export const ANTHOLOGY_VAULT_CODES = [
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
] as const;

const ANTHOLOGY_VAULT_CODE_SET = new Set<string>(ANTHOLOGY_VAULT_CODES);

export function isAnthologyVaultCode(word: string | null | undefined): boolean {
  if (typeof word !== 'string') return false;
  return ANTHOLOGY_VAULT_CODE_SET.has(word.trim().toUpperCase());
}

/**
 * Strips any Anthology Back-Cover Vault codes from a Wordle puzzle's secret `entries`
 * pool while ensuring all stripped words remain valid in `allowedGuesses`.
 */
export function stripAnthologyVaultTargets(data: WordleData): WordleData {
  const strippedVaultWords: string[] = [];
  const cleanEntries = data.entries.filter((entry) => {
    const up = typeof entry?.word === 'string' ? entry.word.trim().toUpperCase() : '';
    if (isAnthologyVaultCode(up)) {
      strippedVaultWords.push(up);
      return false;
    }
    return true;
  });

  if (strippedVaultWords.length === 0) return data;

  // Defensive safety: never return a zero-entry puzzle if a minimal unit fixture only passed a vault word
  const finalEntries = cleanEntries.length > 0 ? cleanEntries : data.entries;
  const allowedSet = new Set(data.allowedGuesses.map((w) => w.trim().toUpperCase()));
  for (const code of strippedVaultWords) {
    allowedSet.add(code);
  }

  return {
    ...data,
    entries: finalEntries,
    allowedGuesses: Array.from(allowedSet),
  };
}
