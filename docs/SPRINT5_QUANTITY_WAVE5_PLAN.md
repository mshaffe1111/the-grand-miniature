# Sprint 5 Quantity Wave 5 Plan — Lazy-Chunk Architecture (`+168` Certified Boards)

**Author:** Puzzle Mechanic Director (Blue Team)  
**Target Release:** Sprint 5 (Post-Sprint 4 Gold Master Flip)  
**Roster Lock:** Permanently locked at **35 puzzle engines** (zero engine #36+).  
**Scope:** Wire **`mega-puzzle-pack7.json` (`+32`)**, **`mega-puzzle-pack8.json` (`+56`)**, and **`mega-puzzle-pack9.json` (`+80`)** = **`+168` newly certified boards** (pushing total playable boards past **`700+`**) with **`+0 kB`** impact on initial boot (`index <= 460 kB`) and **every Vite chunk strictly `< 350 kB`**.

---

## 1. Ground-Truth Inventory & Pre-Audit Proof (Read-Only Verified)

All three Wave 5 JSON packs were audited directly on disk during the Sprint 4 freeze:

| Pack File | Disk Size | Boards | Board Types & Counts | Audit Status |
| :--- | ---: | ---: | :--- | :--- |
| `content/arcade/mega-puzzle-pack7.json` | `95.77 KB` | **32** | `bonusMiniCrosswords` (6), `classicCrosswordReplayBoards` (4), `wordSearchReplayBoards` (8 + `adultClues`), `nonogramReplayBoards` (8, unique-solved), `mazeReplayBoards` (6, 8×8 spanning-tree `mode: 'maze'`) | **CERTIFIED** (`tests/puzzles/mega-pack7-audit.test.ts` 5/5 green, `0` errors) |
| `content/arcade/mega-puzzle-pack8.json` | `78.98 KB` | **56** | `codewordReplayBoards` (10), `letterWheelReplayBoards` (10, 29–72 words/hive), `wordLadderReplayBoards` (10, `wl-pack-26..35`), `cryptogramReplayBoards` (10, `cr-pack-24..33`), `bonusCrossWordleBoards` (8, `cw24-33..40`), `bonusClockworkJumbleBoards` (8, `cj-33..40`) | **PRE-AUDITED** (`0` collisions, `0` `beacon`, `0` OS emoji; see adapter notes below) |
| `content/arcade/mega-puzzle-pack9.json` | `85.81 KB` | **80** | `connectionsReplayBoards` (12), `murdleReplayCases` (8: 4× 3×3 + 4× 4×4), `rebusReplayItems` (15 across 3 galleries), `hangmanReplayEntries` (20), `wordleReplayTargets` (25, `w-pack-96..120`) | **PRE-AUDITED** (`0` collisions, `0` vault hits, `0` Wordle/Hangman overlaps, `0` `beacon`, `0` OS emoji) |
| **Total Wave 5** | **`260.56 KB`** | **`+168`** | **16 distinct board pools across Vol. 1, Vol. 2, Vol. 3 & Brass Arcade** | **`internal_dups=0`, `existing_repo_collisions=[]`** |

---

## 2. Dynamic `import()` Lazy-Chunk Architecture (`+0 kB` Initial Boot)

### Why Static Imports Must Be Banned for Wave 5
Sprint 4 Gold Master chunk sizes sit at:
- `index`: **`458.04 kB`** (headroom under Vite's 500 kB ceiling: `41.96 kB`)
- `content-arcade`: **`319.06 kB`** (Packs #1–#6 + Arcade expansion JSONs)
- `content-volumes`: **`306.62 kB`** (Vols 1–10 replay banks)

Statically importing Packs #7–#9 (`+260.56 KB`) into `content-arcade` would blow `content-arcade` to **`~580 kB`** (breaking the `< 500 kB` / `< 350 kB` budget).

### Critical `vite.config.ts` `manualChunks` Rule (Required Upon Freeze Lift)
Currently `vite.config.ts` L59–61 routes every `/content/` file into `'content-arcade'`, which would silently coalesce even dynamically imported JSONs back into `content-arcade`! In Sprint 5, add **3 explicit rules strictly BEFORE `if (id.includes('/content/'))`** (coordinate with Shell/Build owner or apply via PM approval):

```ts
if (id.includes('/content/arcade/mega-puzzle-pack7.json') || id.includes('/src/puzzles/content/wave5Pack7Adapter')) {
  return 'content-mega-wave5a';
}
if (id.includes('/content/arcade/mega-puzzle-pack8.json') || id.includes('/src/puzzles/content/wave5Pack8Adapter')) {
  return 'content-mega-wave5b';
}
if (id.includes('/content/arcade/mega-puzzle-pack9.json') || id.includes('/src/puzzles/content/wave5Pack9Adapter')) {
  return 'content-mega-wave5c';
}
```

### Projected Sprint 5 Chunk Budget (Every Chunk Strictly `< 350 kB` except stable `index <= 460 kB`)
| Chunk Name | Loading Strategy | Projected Raw Size | Projected Gzip | Delta vs Sprint 4 |
| :--- | :--- | ---: | ---: | ---: |
| `index` | Initial | `~459 kB` | `~121 kB` | **`+0–1 kB` (loader hook only)** |
| `content-arcade` | Initial | `319.06 kB` | `91.55 kB` | **`+0.00 kB`** |
| `content-volumes` | Initial | `306.62 kB` | `93.05 kB` | **`+0.00 kB`** |
| `content-mega-wave5a` | **Lazy `import()`** | `~99 kB` | `~25 kB` | New async chunk (Pack #7) |
| `content-mega-wave5b` | **Lazy `import()`** | `~83 kB` | `~22 kB` | New async chunk (Pack #8) |
| `content-mega-wave5c` | **Lazy `import()`** | `~90 kB` | `~24 kB` | New async chunk (Pack #9) |

### Module Topology & Zero-Jank React Hydration Pattern
Create four lightweight modules under `src/puzzles/content/` and `src/puzzles/shared/`:

1. **`src/puzzles/content/wave5Pack7Adapter.ts`** (async chunk `content-mega-wave5a`):
   - Imports `mega-puzzle-pack7.json` statically *inside* the lazy module.
   - Exports typed mappers: `getWave5Pack7MiniCrosswords()`, `getWave5Pack7ClassicCrosswords()`, `getWave5Pack7WordSearchBoards()`, `getWave5Pack7WordSearchAdultClues(boardId)`, `getWave5Pack7NonogramBoards()`, `getWave5Pack7MazeBoards()`.
2. **`src/puzzles/content/wave5Pack8Adapter.ts`** (async chunk `content-mega-wave5b`):
   - Imports `mega-puzzle-pack8.json` statically *inside* the lazy module.
   - Exports typed mappers: `getWave5Pack8CodewordBoards()`, `getWave5Pack8LetterWheelHives()`, `getWave5Pack8WordLadderBoards()`, `getWave5Pack8CryptogramEntries()`, `getWave5Pack8CrossWordleBoards()`, `getWave5Pack8ClockworkJumbleBoards()`.
3. **`src/puzzles/content/wave5Pack9Adapter.ts`** (async chunk `content-mega-wave5c`):
   - Imports `mega-puzzle-pack9.json` statically *inside* the lazy module.
   - Exports typed mappers: `getWave5Pack9ConnectionsBoards()`, `getWave5Pack9MurdleCases()`, `getWave5Pack9RebusGalleries()`, `getWave5Pack9HangmanEntries()`, `getWave5Pack9WordleTargets()`.
4. **`src/puzzles/shared/wave5LazyLoader.ts`** (tiny `< 1.5 kB` coordinator in `puzzles-shared`):
   - Memoized single-flight dynamic `import()` promises + synchronous memory cache (`pack7Cache`, `pack8Cache`, `pack9Cache`):
     - `loadWave5Pack7()`, `loadWave5Pack8()`, `loadWave5Pack9()`
     - `getCachedWave5Pack7()`, `getCachedWave5Pack8()`, `getCachedWave5Pack9()` (enables instant sync reads once loaded, zero flicker on page flips!).
   - **`useWave5ReplayPool<T>(syncPool, enabled, loaderFn, mergeFn)` React hook:**
     - **Render 0 (`t = 0ms`):** Returns `syncPool` immediately — ZERO loading spinner, ZERO layout shift, 100% backward-compatible with all existing synchronous Vitest DOM tests.
     - **Strict Append-Only Index Stability:** Wave 5 boards are ALWAYS appended *after* `syncPool` (deduped by `id`), so existing `replayIndex` values (`0 .. syncPool.length - 1`) in player `localStorage` saves NEVER shift.
     - **Deep-Link / Saved Wave 5 `replayIndex` Protection:** If `savedState.replayIndex >= syncPool.length`, the hook exposes `isResolvingDeepIndex: true` until the async chunk resolves (~5–15ms), preventing premature clamping back to index `0` and pausing `useStaleSolvedSelfHeal` until the target board hydrates!
     - **Word Search Adult Clue Sync Bridge:** When `wave5Pack7` loads, `WordSearchView` reads `getCachedWave5Pack7()?.getWave5Pack7WordSearchAdultClues(boardId)` cleanly inside `getWordSearchClue()` so all 8 Pack #7 Word Searches immediately show bespoke adult clues in Adult Clue Mode.

---

## 3. Exact Per-Engine Adapter Mappings & Edge-Case Guards

### A. Pack #7 (`mega-puzzle-pack7.json` -> `content-mega-wave5a`, `+32` boards)
| JSON Key | Target View / Pool | Count | Exact Mapping & Edge-Case Guard |
| :--- | :--- | :---: | :--- |
| `bonusMiniCrosswords` | `MiniCrosswordView` (`p01-mini-crossword`) | `+6` | Standard 5×5 `RawBonusMini` -> `MiniCrosswordData` (`kind: 'mini-crossword'`). Vol. 1 Minis: `13 -> 19`. |
| `classicCrosswordReplayBoards` | `MiniCrosswordView` (`p11-classic-crossword`) | `+4` | Standard 7×7 -> `MiniCrosswordData` (`kind: 'classic-crossword'`). Vol. 1 Classics: `6 -> 10`. |
| `wordSearchReplayBoards` | `WordSearchView` (`p06-word-search`) | `+8` | Map `placements` with jewel highlighter cycle + register `adultClues` in `wave5Pack7` adult-clue lookup (wired into `getWordSearchClue()`). Vol. 1 Word Search: `11 -> 19`. |
| `nonogramReplayBoards` | `NonogramView` (`p04-nonogram`) | `+8` | Map `matrix -> solution`, compute warm press-ink `revealPalette` + `revealColorGrid`. Vol. 1 Nonogram: `11 -> 19`. |
| `mazeReplayBoards` | `MazeZipView` (`v2-p10-maze`, **`mode: 'maze'`**) | `+6` | **CRITICAL:** `getVol2MazeZipReplayPool()` in `vol2ReplayBank.ts:288` currently early-returns `[primary]` unless `primary.mode === 'zip'`. Extend to support `primary.mode === 'maze'`! Convert Pack #7 `start: {row, col}` & `goal: {row, col}` into `waypoints: [{ number: 1, row: start.row, col: start.col }, { number: 2, row: goal.row, col: goal.col }]`, pass `walls` bitmasks (`N=1, E=2, S=4, W=8`) and `solutionPath: [r, c][]`, `mode: 'maze'`, `kind: 'maze-zip'`. Vol. 2 Reef-Chart Maze: `1 -> 7`! |

### B. Pack #8 (`mega-puzzle-pack8.json` -> `content-mega-wave5b`, `+56` boards)
| JSON Key | Target View / Pool | Count | Exact Mapping & Edge-Case Guard |
| :--- | :--- | :---: | :--- |
| `codewordReplayBoards` | `CodewordView` (`v2-p07-codeword`) | `+10` | `code-pack-11..20` (`grid -> solutionGrid`, `letterToCode`, `starterLetters`, `editorialIntro -> subtitle`, `completionToast -> flavorNote`). Vol. 2 Codeword: `10 -> 20`. |
| `letterWheelReplayBoards` | `LetterWheelView` (`v2-p09-letter-wheel`) | `+10` | **KEY NOTE:** Pack #8 uses key **`letterWheelReplayBoards`** (not `letterWheelReplayHives`). Sanitize via `sanitizeHive()`. All 10 hives (`lw-pack-18..27`, 29–72 words, verified Pangrams) automatically obey `LETTER_WHEEL_STAMP_SCORE_CAP = 90`! Total hives: `17 -> 27`. |
| `wordLadderReplayBoards` | `WordLadderView` (`v2-p08-word-ladder`) | `+10` | **MANDATORY `rungs[0]` STRIP + DICTIONARY MERGE:** All 10 boards (`wl-pack-26..35`) include `startWord` as `rungs[0]` (verified `[True × 10]`). Strip leading `rungs[0]` whenever `rungs[0].word.toUpperCase() === startWord.toUpperCase()`, map `endWord`, AND union every `startWord`, `endWord`, and rung word into the shared `allowedWords` dictionary (`[S4-WL-DICT-01]` rule!). Vol. 2 Word Ladders: `22 -> 32`. |
| `cryptogramReplayBoards` | `CryptogramView` (`v2-p06-cryptogram`) | `+10` | `cr-pack-24..33`: map `attribution -> author`, uppercase `plaintext`/`ciphertext`, auto-pick 2 starter letters via `pickStarterPlaintextLetters()`. Verify zero fixed points (`plaintext[i] !== ciphertext[i]`). Vol. 2 Cryptograms: `23 -> 33`. |
| `bonusCrossWordleBoards` | `CrossWordleView` (`a04-cross-wordle`) | `+8` | `cw24-33..40`: exact `RawMegaCrossWordle` schema (`screwCells`, `lockedAnchorCells`, `startGrid`, `initialFeedback`, `solutionGrid`, `words`). Brass Cross-Wordle: `32 -> 40`. |
| `bonusClockworkJumbleBoards` | `ClockworkJumbleView` (`a05-clockwork-jumble`) | `+8` | `cj-33..40`: exact `RawMegaClockworkJumble` schema (`words`, `circledIndices`, `circledLetterBank`, `punchlinePattern`). Clockwork Jumble: `32 -> 40`. |

### C. Pack #9 (`mega-puzzle-pack9.json` -> `content-mega-wave5c`, `+80` boards)
| JSON Key | Target View / Pool | Count | Exact Mapping & Edge-Case Guard |
| :--- | :--- | :---: | :--- |
| `connectionsReplayBoards` | `ConnectionsView` (`p08-connections`) | `+12` | Exact `RawMegaConnections` schema (`categories` -> 4 `ConnectionsGroup` tiers, 16 `shuffledTiles`). Vol. 1 Connections: `13 -> 25`. |
| `murdleReplayCases` | `MurdleView` (`p10-murdle`) | `+8` | **4× 3×3** (`murdle-pack-39..42`) + **4× 4×4** (`murdle-pack-43..46`). All 8 include explicit `shortLabel`, `blurb`, `quote`, `assignments`, `culprit`, and `finalQuestion`; adapter preserves explicit `shortLabel` with `getEntityShortLabel()` fallback and maps `blurb: s.quote ?? s.blurb ?? s.role`. Verify culprit location appears in `setupBlurb` & `finalQuestion`, plus 4×4 grid sizing on `360×660` & `844×390`. Vol. 1 Murdle: `10 -> 18`. |
| `rebusReplayItems` | `RebusView` (`p09-rebus`) | `+15` (3 galleries) | Grouped by `galleryIndex: 1 | 2 | 3` into `wave5-rebus-encore-1..3` (5 cards each). **5 Native Layout Mappings (ZERO contract changes):**<br>• `split` (`rb-pack-11, 16, 21`): `layoutType: 'split'`, `primaryText: spec.left`, `secondaryText: spec.right`.<br>• `stack` (`rb-pack-12, 17, 22`): `layoutType: 'stack'`, `primaryText: spec.top`, `secondaryText: spec.bottom`.<br>• `inside` (`rb-pack-13, 18, 23`): `layoutType: 'inside'`, `primaryText: `${spec.leftOuter}|${spec.rightOuter}``, `secondaryText: spec.inner` (uses existing `data-rebus-nested="true"` bracket renderer!).<br>• `repeat` (`rb-pack-15, 20, 25`): `layoutType: 'repeat'`, `primaryText: spec.text`, `secondaryText: String(spec.repeatCount)` (renders exact 2, 3, or 4 stacked copies — zero triple-stack bug!).<br>• **`upside-down` (`rb-pack-14, 19, 24`):** Map to `layoutType: 'repeat'`, `primaryText: spec.text`, `secondaryText: 'upside-down'` + add a crisp 15-line `data-rebus-mode="upside-down"` renderer in `RebusView.tsx` (`transform: 'rotate(180deg)'` with subtle antique-brass baseline ticks so `"BOTTOMS UP"`, `"FLIP SIDE"`, `"TURN THE TABLES"` read unmistakably inverted in pure grayscale!). |
| `hangmanReplayEntries` | `HangmanView` (`p07-hangman` & `v3-p08-hangman`) | `+20` | Deduped by `id` & uppercase `phrase` (0 overlaps verified!). Vol. 1 Hangman: `23 -> 43`. |
| `wordleReplayTargets` | `WordleView` (`p05-wordle`) | `+25` | `w-pack-96..120` (0 overlaps & 0 vault hits verified!). **MANDATORY GUARD:** Route every appended entry AND `allowedGuesses` merge through `isAnthologyVaultCode()` + `stripAnthologyVaultTargets()` from `src/puzzles/shared/vaultWordGuard.ts` so none of the 10 Back-Cover Vault codes can ever leak into secret targets while remaining valid guesses! Vol. 1 Wordle: `68 -> 93`. |

---

## 4. Phased Sprint 5 Rollout Sequence (Post `[SPRINT 4 FREEZE LIFTED]`)

1. **Stage 5A — Isolated Wave 5 Adapter & Math Certification (Zero Live Bundle Wiring):**
   - Implement `wave5Pack7Adapter.ts`, `wave5Pack8Adapter.ts`, `wave5Pack9Adapter.ts`, `wave5LazyLoader.ts`, and `useWave5ReplayPool.ts`.
   - Write comprehensive Vitest suite `tests/puzzles/wave5-lazy-bank.test.ts` validating ALL `168` boards deterministically (math solvers, uniqueness, zero profanity, zero vault-code collisions, zero fixed points in cryptograms, Word Ladder 1-letter Hamming step checks + `rungs[0]` stripping, Murdle bijections + culprit pointers, Rebus DOM rendering for all 15 Pack #9 cards including `upside-down`!).
2. **Stage 5B — Lazy Chunk Split & Live View Wiring:**
   - Add the 3 `manualChunks` clauses (`content-mega-wave5a/b/c`) in `vite.config.ts` (with PM sign-off).
   - Wire `useWave5ReplayPool` / `useWave5ReplayData` into the target puzzle views (`MiniCrosswordView`, `WordSearchView`, `NonogramView`, `MazeZipView`, `CodewordView`, `LetterWheelView`, `WordLadderView`, `CryptogramView`, `CrossWordleView`, `ClockworkJumbleView`, `ConnectionsView`, `MurdleView`, `RebusView`, `HangmanView`, `WordleView`), plus the `upside-down` Rebus renderer in `RebusView.tsx`.
   - Verify saved-state deep-link hydration (`savedState.replayIndex` pointing to a Wave 5 board) + `useStaleSolvedSelfHeal` interplay (zero false-unsolve or loop!).
3. **Stage 5C — Build Budget, Zero-Slop & Red-Team Live Certification:**
   - Run full `tsc`, `vitest`, `vite build` chunk-size gate, and hand off clean live build to Red-Team Playwright across Mobile Portrait (`360×660`, `390×844`), Mobile Landscape (`844×390`), and Desktop (`1280×800`).

---

## 5. Binary Definition of Done (DoD) & Verification Matrix

Sprint 5 Quantity Wave 5 is **NOT DONE** until EVERY single check below passes with raw command output:

| # | Gate / Check | Pass Criteria (Binary) | Verification Method |
| :-: | :--- | :--- | :--- |
| 1 | **TypeScript Compile** | `TSC_EXIT=0` (0 errors, 0 warnings) | `npx.cmd tsc --noEmit` |
| 2 | **Wave 5 Complete Math & Integrity Suite** | All `168/168` boards (`32 + 56 + 80`) pass exact deterministic checks; `0` duplicate IDs internally or against Vols 1–10 & Packs #1–#6; `0` `beacon`; `0` OS emoji | `npx.cmd vitest run tests/puzzles/wave5-lazy-bank.test.ts` |
| 3 | **Vault-Code Zero-Leak Guarantee** | `0` collisions with all 10 `ANTHOLOGY_VAULT_CODES` across ALL live Wordle pools after Wave 5 lazy load; all 10 still valid in `allowedGuesses` | `tests/puzzles/vol3-replay-vault-guard.test.ts` + `wave5-lazy-bank.test.ts` |
| 4 | **Word Ladder & Maze Edge-Case Proof** | All 10 Pack #8 ladders strip `rungs[0]` cleanly, validate 1-letter Hamming steps, and include all rung words in `allowedWords`; all 6 Pack #7 mazes connect `64/64` cells & render in `MazeZipView` (`mode: 'maze'`) | `wave5-lazy-bank.test.ts` DOM + engine tests |
| 5 | **Rebus 5-Layout DOM Proof** | All 15 Pack #9 rebuses render single-occurrence crisp plates (`split`, `stack`, `inside` bracketed, `repeat` 2/3/4×, `upside-down` `rotate(180deg)`), zero triple-stacking | `wave5-lazy-bank.test.ts` JSDOM assertions |
| 6 | **Deep-Index Hydration & Stale-Solved Safety** | Hydrating a Wave 5 board (`replayIndex >= syncPool.length`) with `solved: false` or stale `solved: true` loads the exact saved board cleanly with zero clamp-to-0 and zero infinite self-heal loop | `wave5-lazy-bank.test.ts` async act() DOM test |
| 7 | **Full Puzzle + Contracts Test Suite** | `100%` pass across all `50+` files under `tests/puzzles/` & `tests/contracts/contracts.test.ts` | `npx.cmd vitest run tests/puzzles/ tests/contracts/contracts.test.ts` |
| 8 | **Vite Chunk Budget Gate (`0 kB` Boot Impact)** | `BUILD_EXIT=0`, 0 Rollup warnings; `index <= 460 kB`; `content-arcade <= 325 kB`; `content-volumes <= 310 kB`; `content-mega-wave5a`, `wave5b`, `wave5c` each **strictly `< 120 kB`** (every non-index chunk `< 350 kB`!) | `npm.cmd run build` output inspection |
| 9 | **Zero-Slop Static Audit** | `SUB12_FONT_HITS=0`, `OS_EMOJI_HITS=0`, `REAL_JSX_INPUT_HITS=0`, `MURDLE_BARE_SHORTLABEL_HITS=0` | Comment-stripped Python scan across `src/puzzles/` |
| 10 | **Red-Team Live Playwright Verification** | Network tab confirms `content-mega-wave5*.js` chunks do NOT block First Paint and load lazily on demand; zero console errors across `360×660`, `844×390`, `1280×800` | Red-Team E2E pass |
