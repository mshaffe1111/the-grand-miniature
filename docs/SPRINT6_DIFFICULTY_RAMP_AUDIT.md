# SPRINT 6 FIRST-BOARD DIFFICULTY RAMP & BADGE AUDIT (ALL 35 LIVE ENGINES)

**Author:** Puzzle Mechanic Director (`fc287a5b-83af-4109-a04e-aad45c6c62cc`)  
**Scope:** Strictly Read-Only Audit across all 6 live volumes (`vol1`, `vol2`, `vol3`, `vol4`, `arcade`, `arcade2`) covering **35/35 live engines** (zero edits to `src/`, `tests/`, `public/`, or `vite.config.ts`).  
**North Star:** Casual Smart Adult Sweet Spot (*NYT Mon–Wed* / *Penny Dell*) — every engine's Board #1 (`index 0`) and early progression (`#0 → #4`) must welcome players with `Breezy`/`Easy`/`Medium` traction (never ambushing Turn 1–2 with an unlabelled `Spicy`/`Master` brick wall) while keeping Pass 38 `0..N-1` save indices 100% bleed-free.

---

## 1. Executive Verdict

- **Board #1 (`index 0`) Ambush Check:** **`35/35` (`100%`) PASS!** ZERO engines ambush players with a `Spicy` or `Master` puzzle on `index 0`! Every single engine opens on `Breezy`/`Easy` (`22` engines) or fair `Medium` (`13` engines — e.g., `8×8` Nonogram, `7×7` Bridges/Lanterns, `5×5` Calcudoku, `3×3` Murdle, `7×7` Codeword with 3 free starter letters).
- **Early Ramp (`#0 → #4`) & Badge Clarity Findings (`4` Concrete Sprint 6 Wins):**
  1. **`[P1]` Arcade I Sawtooth Ambush on Boards `#1` & `#3` (`a01` Bridges, `a02` Calcudoku, `a03` Lantern Gallery, `a04` Cross-Wordle):** All 3 Arcade I logic classics jump from `#0 medium` directly into **`#1 spicy (6×6 / 8×8)`** and **`#3 master (6×6 / 8×8)`**, while their welcoming **`breezy`** boards (`6×6` Lanterns, `5×5` Calcudoku, `5×5` Cross-Wordle) sit buried at `#4`, `#8`, and `#9`!
  2. **`[P1]` Missing Per-Board Difficulty Badges on `8/14` Arcade Views:** All **`5/5` Arcade I views** (`clockwork-bridges`, `gilded-calcudoku`, `lantern-gallery`, `cross-wordle`, `clockwork-jumble`) + **`3/9` Arcade II views** (`brass-kakuro`, `clockwork-skyscrapers`, `clockwork-tectonic`) have rich per-board `difficulty` metadata in JSON (`breezy`..`master`) and render **ZERO** difficulty badge — leaving players completely unwarned when they step onto a `SPICY` or `MASTER` board!
  3. **`[P1]` Manifest-vs-Board Tag Mismatch on `arcade2/manifest.json` & `vol1/3/4` Murdle:** `brass-nurikabe` and `starlight-battle` are tagged `spicy` in `arcade2/manifest.json` even though Boards `#0..#3` are ALL `easy` (`5×5` / `6×6`), scaring off casual players on the TOC. Likewise, `vol1/vol3/vol4` Murdle pages are `3×3` (`3` suspects, `3–4` clues — clean `Medium` warm-ups) yet tagged `spicy` in manifests.
  4. **`[P2]` Zero `Breezy` Boards in `clockwork-bridges` Pool (`0/48` incl. Pack #21):** `a01` (`32` boards) + `pack21` (`16` boards) contain `14 medium / 14 sharp / 14 spicy / 6 master` (`0 breezy` `5×5`/`6×6` warm-ups). Queue `6` gentle `5×5`/`6×6` `breezy` Bridges boards in Pack `#22`!

---

## 2. Complete 35-Engine Live First-Board & Early-Ramp Matrix

### A. Arcade I — Classic Logic & Word Shelf (`5` Engines · `public/puzzles/arcade/`)

| # | Engine | Manifest Tag | Board #0 (`index 0`) | Early Ramp (`#0 → #4` + Buried Warm-Ups) | In-View Diff Badge? | Verdict |
|---:|---|---|---|---|:-:|:---|
| 1 | `clockwork-bridges` | `medium` | `cb-01` `medium` (`7×7`) | `#0 med (7×7)` → **`#1 spicy (8×8)`** → `#2 sharp (7×7)` → **`#3 master (8×8)`** → `#4 med (7×7)` · *(`0` breezy boards in `a01` + `pack21`)* | **NO** | **⚠️ P1 RAMP + BADGE** |
| 2 | `gilded-calcudoku` | `medium` | `gc-01` `medium` (`5×5`) | `#0 med (5×5)` → **`#1 spicy (6×6)`** → `#2 sharp (5×5)` → **`#3 master (6×6)`** → `#4 breezy (5×5)` · *(`breezy` buried at `#4, #8, #9` + `6× 4×4` in `pack21`)* | **NO** | **⚠️ P1 RAMP + BADGE** |
| 3 | `lantern-gallery` | `medium` | `lg-01` `medium` (`7×7`) | `#0 med (7×7)` → **`#1 spicy (8×8)`** → `#2 sharp (7×7)` → **`#3 master (8×8)`** → `#4 breezy (7×7)` · *(`6×6 breezy` buried at `#8, #9`)* | **NO** | **⚠️ P1 RAMP + BADGE** |
| 4 | `cross-wordle` | `medium` | `cw24-01` `medium` (`5×5`) | `#0 med` → `#1 med` → `#2 sharp` → **`#3 spicy`** → `#4 med` · *(`8` `breezy` boards buried at `#8+`)* | **NO** | **⚠️ P1 RAMP + BADGE** |
| 5 | `clockwork-jumble` | `easy` | `cj-01` **`breezy`** (`4w`) | `#0 breezy` → `#1 med` → `#2 sharp` → `#3 spicy` → `#4 med` → `#5 breezy` | **NO** | **⚠️ P2 BADGE ONLY** |

### B. Arcade II — Gilded Parlor Classics (`9` Engines · `public/puzzles/arcade2/`) — **TEXTBOOK `9/9` RAMP!**

| # | Engine | Manifest Tag | Board #0 (`index 0`) | Early Ramp (`#0 → #9`) | In-View Diff Badge? | Verdict |
|---:|---|---|---|---|:-:|:---|
| 6 | `brass-filigree` | `medium` | `bf-01` **`easy`** (`4×4`) | `#0..#3 easy (4×4)` → `#4..#7 med (5×5)` → `#8..#9 spicy (6×6)` | **YES** | **✅ GOLD** |
| 7 | `golden-thread` | `easy` | `gt-01` **`easy`** (`8×6`) | `#0..#2 easy` → `#3..#5 med` → `#6..#7 spicy` | **YES** | **✅ GOLD** |
| 8 | `brass-kakuro` | `medium` | `bk-01` **`easy`** (`4×4`) | `#0..#3 easy (4×4)` → `#4..#7 med (5×5)` → `#8..#9 spicy (6×6)` | **NO** | **⚠️ P2 ADD BADGE** |
| 9 | `lantern-tents` | `easy` | `lt-01` **`easy`** (`5×5`) | `#0..#3 easy (5×5)` → `#4..#7 med (6×6)` → `#8..#9 spicy (7×7)` | **YES** | **✅ GOLD** |
| 10 | `clockwork-skyscrapers` | `medium` | `cs-01` **`easy`** (`4×4`) | `#0..#3 easy (4×4)` → `#4..#7 med (5×5)` → `#8..#9 spicy (5×5)` | **NO** | **⚠️ P2 ADD BADGE** |
| 11 | `starlight-battle` | **`spicy`** ⚠️ | `sb-01` **`easy`** (`6×6`) | `#0..#3 easy (6×6)` → `#4..#7 med (8×8)` → `#8..#9 spicy (9×9)` | **YES** | **⚠️ P1 MANIFEST TAG** |
| 12 | `clockwork-tectonic` | `medium` | `ct-01` **`easy`** (`5×5`) | `#0..#3 easy (5×5)` → `#4..#7 med (6×6)` → `#8..#9 spicy (7×7)` | **NO** | **⚠️ P2 ADD BADGE** |
| 13 | `brass-hitori` | `medium` | `bh-01` **`easy`** (`5×5`) | `#0..#3 easy (5×5)` → `#4..#7 med (6×6)` → `#8..#9 spicy (7×7)` | **YES** | **✅ GOLD** |
| 14 | `brass-nurikabe` | **`spicy`** ⚠️ | `bn-01` **`easy`** (`5×5`) | `#0..#3 easy (5×5)` → `#4..#7 med (6×6)` → `#8..#9 spicy (7×7)` | **YES** | **⚠️ P1 MANIFEST TAG** |

### C. Anthology Word, Cipher & Logic Classics (`16` Engines · `public/puzzles/vol1..vol4/`) — **`16/16` WELCOMING OPENERS!**

| # | Engine | First Appearance(s) | Manifest Tag | Opening Board #0 Structural Metrics | Verdict |
|---:|---|---|---|---|---|
| 15 | `mini-crossword` | `vol1/3/4 p.1` | `easy` | `5×5` grid, `10` crisp clues — textbook Issue Page 1 warm-up | **✅ PASS** |
| 16 | `classic-crossword` | `vol1/3/4` | `medium` | `7×7` editorial grid (`14–22` clues) — breezy mid-week feel | **✅ PASS** |
| 17 | `wordle` | `vol1/3/4` | `easy` | `#0` answers: `CRISP` (`vol1`), `BRASS` (`vol3`), `TRAIN` (`vol4`) — common 5-letter anchors | **✅ PASS** |
| 18 | `word-search` | `vol1/3/4` | `easy` | `10×10` (`10` words) / `9×9` (`8` words) + optional Adult-Clues toggle | **✅ PASS** |
| 19 | `hangman` | `vol1/3/4` | `medium` | `#0` idioms: `AT THE DROP OF A HAT` / `FACE THE MUSIC` / `OFF THE RAILS` — iconic & fair | **✅ PASS** |
| 20 | `connections` | `vol1/3/4` | `spicy` | Built-in `Yellow → Green → Blue → Purple` 4-tier ramp on every board | **✅ PASS** |
| 21 | `rebus` | `vol1/3/4` | `medium` | `5` hand-crafted sight-puns per issue w/ progressive Studio Hint nudges | **✅ PASS** |
| 22 | `murdle` | `vol1/3/4` | **`spicy`** ⚠️ | `3×3` grid (`3` suspects, `3–4` clean clues) — welcoming casual deduction! *(Manifest tag `spicy` overstates `3×3` opening difficulty; save `spicy` for `4×4` cases)* | **✅ PASS** *(P2 tag polish)* |
| 23 | `nonogram` | `vol1/3/4` | `medium` | `8×8` silhouette (`Pocket Watch`, `Gramophone`, `Locomotive`) — approachable Medium | **✅ PASS** |
| 24 | `sudoku` | `vol2 p.3` → `p.4` | `easy` → `medium` | Opens `6×6` (`12/36 = 33%` givens) BEFORE `9×9` (`26/81 = 32%` givens) — textbook ramp! | **✅ GOLD** |
| 25 | `queens` | `vol2 p.5` → `p.6` | `easy` → `spicy` | Opens `6×6` (`Six-Isle Atoll`) BEFORE `7×7` (`Seven-Reef Regatta`) — textbook ramp! | **✅ GOLD** |
| 26 | `cryptogram` | `vol2 p.7` | `medium` | `#0` `81`-char quote with **`2` starter letters (`E`, `T`)** pre-filled — zero cold-start wall | **✅ PASS** |
| 27 | `codeword` | `vol2 p.8` | `spicy` | `#0` `7×7` cipher with **`3` starter letters (`E`, `D`, `S`)** pre-filled — fair entry | **✅ PASS** |
| 28 | `word-ladder` | `vol2 p.9` | `easy` | `#0` `COLD → WARM` (classic 4-step warm-up) — universally beloved opener | **✅ GOLD** |
| 29 | `letter-wheel` | `vol2 p.10` | `medium` | `#0` center `G` + `ADEINR` (**`231` valid words!**) — instant gratification | **✅ GOLD** |
| 30 | `maze-zip` | `vol2 p.11` → `p.12` | `easy` → `medium` | Opens `8×8` classic Maze (`p.11`) BEFORE `5×5` 6-waypoint Zip (`p.12`) — textbook ramp! | **✅ GOLD** |

### D. Ultra-HD Illustrated Art Engines (`5` Engines · `public/puzzles/vol1..vol4/`) — **`5/5` WELCOMING!**

| # | Engine | Live Issues | Manifest Tag | Opening Scope | Verdict |
|---:|---|---|---|---|---|
| 31 | `dot-to-dot` | `vol1/3/4 p.3` | `easy` | `36–38` numbered dots + Stage 2 Coloring reward | **✅ PASS** |
| 32 | `coloring` | `vol1/2` | `easy` | `53–60` crisp closed watercolor regions + magnifier reticle | **✅ PASS** |
| 33 | `whats-wrong` | `vol1/3/4 p.2` | `medium` | `7–10` humorous visual anachronisms w/ witty discoveries | **✅ PASS** |
| 34 | `spot-the-difference` | `vol1/2/3/4` | `medium` | `7–10` clear paired-plate differences w/ synchronized zoom | **✅ PASS** |
| 35 | `hidden-pictures` | `vol2 p.2` | `medium` | *Clockwork Coral Reef Bazaar* seek-and-find | **✅ PASS** |

---

## 3. Recommended Sprint 6 Remediation Plan (Zero Pass 38 Save-Bleed!)

1. **`[P1]` Wire Editorial Per-Board Difficulty Badge on All `8` Missing Arcade Views (Stage 6B — `src/puzzles/`):**
   - Add a compact, high-contrast print tier chip (`BREEZY` / `EASY` / `MEDIUM` / `SHARP` / `SPICY` / `MASTER`, `>= 12px`, `PUZZLE_CSS_TOKENS` aware) to the board header bar of:
     * **Arcade I (`5/5`):** `ClockworkBridgesView`, `GildedCalcudokuView`, `LanternGalleryView`, `CrossWordleView`, `ClockworkJumbleView`
     * **Arcade II (`3/9`):** `BrassKakuroView`, `ClockworkSkyscrapersView`, `ClockworkTectonicView`
   - Result: **`14/14` (`100%`) Arcade engines** clearly telegraph board difficulty right next to the board title!
2. **`[P1]` Smooth Arcade I `Next Board` Progression WITHOUT Mutating Frozen `0..N-1` Indices (Stage 6B — Zero Save-Bleed!):**
   - **CRITICAL Pass 38 Invariant:** Do **NOT** shuffle `a01..a05` array indices `0..31` / `0..49` in place — that would shift legacy `boardIndex` saves AND break any E2E fixture assuming `boards[0]`.
   - Instead, add a tiny shared pure helper `pickNextSmoothBoardIndex(boards, currentIdx, solvedIds)` in `src/puzzles/shared/saveHygiene.ts` (for `ClockworkBridgesView`, `GildedCalcudokuView`, `LanternGalleryView`, `CrossWordleView`, `ClockworkJumbleView`):
     * Keep `boards[0]` as the default initial load (fair `medium` / `breezy` — zero E2E regressions!).
     * When the player taps **"Next Board"** (or auto-advances after solving `#0`), step through unsolved boards sorted gently by tier rank (`breezy/easy (0) → medium (1) → sharp (2) → spicy (3) → master (4)`, tie-breaking by original array order), while preserving `Prev`/`Board Picker` access to every board!
     * Result: Solving `gc-01 (medium)` or `lg-01 (medium)` seamlessly serves `gc-05 (breezy)` / `lg-05 (breezy)` / `gc-pack-33 (4×4 breezy)` instead of ambushing the player with `spicy 6×6`/`8×8` on Turn 2 and `master` on Turn 4 — with **`0%` save-bleed risk!**
3. **`[P1]` Manifest Tag Polish (PM / Art-Content Coordination — Post-Freeze):**
   - Update `public/puzzles/arcade2/manifest.json` so `a11-starlight-battle` and `a14-brass-nurikabe` reflect their actual `Easy → Spicy` onboarding ramp (`easy` or `medium`, matching `a06`, `a08`, `a10`, `a12`, `a13`), and consider shifting `vol1/vol3/vol4` `3×3` Murdle manifest badges from `spicy` → `medium`.
4. **`[P2]` Pack `#22` Content Request (`Clockwork Bridges`):**
   - Request `6` welcoming `5×5`/`6×6` **`breezy`** *Clockwork Bridges* boards from Puzzle Architect for Pack `#22` so Bridges matches Calcudoku & Lantern Gallery's full `Breezy → Master` breadth.

---

## 4. Exact Arcade I `Next Board` Call Sites & `solvedBoardIds` State Audit

Read-only inspection of all 5 Arcade I views confirmed they share an identical 1-line linear wrap `(replayIndex + 1) % seedPool.length` and currently drop board completion history on switch:

| Engine View | `Next Board` Handler Line | CTA Button Label Line | Current Advance Logic | Sprint 6 Upgrade |
|---|---:|---:|---|---|
| `src/puzzles/clockwork-bridges/ClockworkBridgesView.tsx` | `L378` | `L1010` | `(replayIndex + 1) % seedPool.length` | `pickNextSmoothBoardIndex(seedPool, replayIndex, state.solvedBoardIds)` + carry `solvedBoardIds` |
| `src/puzzles/gilded-calcudoku/GildedCalcudokuView.tsx` | `L403` | `L769` | `(replayIndex + 1) % seedPool.length` | Same + truthful next-tier CTA preview |
| `src/puzzles/lantern-gallery/LanternGalleryView.tsx` | `L323` | `L972` | `(replayIndex + 1) % seedPool.length` | Same + truthful next-tier CTA preview |
| `src/puzzles/cross-wordle/CrossWordleView.tsx` | `L384` | `L1013` | `(replayIndex + 1) % seedPool.length` | Same + truthful next-tier CTA preview |
| `src/puzzles/clockwork-jumble/ClockworkJumbleView.tsx` | `L436` | `L1063` | `(replayIndex + 1) % seedPool.length` | Same + truthful next-tier CTA preview |

- **Lightweight `solvedBoardIds?: string[]` Envelope Field:** Add optional `solvedBoardIds?: string[]` to each Arcade I state interface (deduped append on solve, carried forward across `handlePlayNext*`, preserved through `withBoardSaveStamp` — max `74` short IDs = `~1.2 kB`). Legacy saves without `solvedBoardIds` hydrate cleanly as `[]` with zero migration needed.
- **Truthful CTA Button Copy (Anti-Surprise Catch):** Replace `Next Board (${replayIndex + 2}/${seedPool.length}) →` with a truthful preview derived from `nextIdx = pickNextSmoothBoardIndex(...)`:
  - Unsolved boards remain: ``Next Board · ${formatDifficultyTier(nextBoard.difficulty)} (${solvedCount}/${seedPool.length}) →``
  - All boards solved: ``All ${seedPool.length} Solved · Replay (${formatDifficultyTier(nextBoard.difficulty)}) →``

---

## 5. `pickNextSmoothBoardIndex()` Contract & Unit Test Matrix

Drop-in pure helpers for `src/puzzles/shared/saveHygiene.ts` (zero side effects, zero mutation of frozen `0..N-1` board arrays, 100% Pass 38 save-bleed safe):

### 5.1 Canonical TypeScript Contract

```ts
export interface SmoothOrderedBoard {
  id: string;
  difficulty?: string;
}

/**
 * Canonical Casual-Smart Adult tier rank:
 *   0: breezy / easy
 *   1: medium (also default fallback for missing/unrecognized labels)
 *   2: sharp
 *   3: spicy
 *   4: master
 */
export function getDifficultyTierRank(difficulty?: string): number {
  const norm = (difficulty ?? '').trim().toLowerCase();
  if (norm === 'breezy' || norm === 'easy') return 0;
  if (norm === 'medium') return 1;
  if (norm === 'sharp') return 2;
  if (norm === 'spicy') return 3;
  if (norm === 'master') return 4;
  return 1;
}

/**
 * Stable canonical index order: ascending tier rank (`breezy/easy -> master`),
 * strictly tie-broken by original frozen array index (`a - b`).
 */
export function buildSmoothDifficultyOrder<T extends SmoothOrderedBoard>(
  pool: readonly T[],
): number[] {
  return pool
    .map((_, idx) => idx)
    .sort((a, b) => {
      const rankDiff =
        getDifficultyTierRank(pool[a]?.difficulty) -
        getDifficultyTierRank(pool[b]?.difficulty);
      return rankDiff !== 0 ? rankDiff : a - b;
    });
}

/**
 * Picks the next board index in smooth `breezy/easy -> medium -> sharp -> spicy -> master`
 * order WITHOUT mutating `pool` indices (preserving Pass 38 `0..N-1` save stability!):
 *
 * 1. `pool.length <= 1` -> returns `0`.
 * 2. Compute `smoothOrder = buildSmoothDifficultyOrder(pool)` and `solvedSet`.
 * 3. **Post-solve flow (`currentBoard.id` IS in `solvedSet`):**
 *    Scan `smoothOrder` from rank-0 start (`0 .. n-1`) and return the FIRST index `idx`
 *    where `idx !== currentIdx` and `!solvedSet.has(pool[idx].id)`.
 *    (Guarantees finishing `#0 medium` immediately serves the first unsolved `breezy` board
 *    like `gc-05` / `lg-05` instead of jumping to `#1 spicy`!)
 * 4. **Manual skip flow (`currentBoard.id` is NOT in `solvedSet`):**
 *    Scan strictly forward from `pos = smoothOrder.indexOf(currentIdx)` via `(pos + step) % n`
 *    for the FIRST `idx !== currentIdx` where `!solvedSet.has(pool[idx].id)`.
 *    (Prevents 2-board ping-pong when repeatedly skipping unsolved boards!)
 * 5. **All-boards-solved wrap:**
 *    Advance cleanly one step forward in `smoothOrder`: `smoothOrder[(pos + 1) % n]`,
 *    cycling every board in smooth tier order and wrapping back to `smoothOrder[0]`.
 */
export function pickNextSmoothBoardIndex<T extends SmoothOrderedBoard>(
  pool: readonly T[],
  currentIdx: number,
  solvedBoardIds?: readonly string[] | ReadonlySet<string>,
): number {
  const n = pool.length;
  if (n <= 1) return 0;

  const safeCurrent = Math.min(Math.max(0, Math.floor(currentIdx)), n - 1);
  const solvedSet =
    solvedBoardIds instanceof Set
      ? solvedBoardIds
      : new Set<string>(solvedBoardIds ?? []);
  const smoothOrder = buildSmoothDifficultyOrder(pool);
  const pos = Math.max(0, smoothOrder.indexOf(safeCurrent));
  const currentSolved = solvedSet.has(pool[safeCurrent].id);

  if (currentSolved) {
    for (let i = 0; i < n; i++) {
      const cand = smoothOrder[i];
      if (cand !== safeCurrent && !solvedSet.has(pool[cand].id)) {
        return cand;
      }
    }
  } else {
    for (let step = 1; step < n; step++) {
      const cand = smoothOrder[(pos + step) % n];
      if (cand !== safeCurrent && !solvedSet.has(pool[cand].id)) {
        return cand;
      }
    }
  }

  // All boards solved -> clean wrap through smoothOrder
  return smoothOrder[(pos + 1) % n];
}
```

### 5.2 Mandatory Unit Test Matrix (`tests/puzzles/sprint6-wave7-8.test.ts` — `10` Cases)

| # | Test Case | Input / Setup | Expected Exact Output |
|---:|---|---|---|
| 1 | **Empty / 1-board pool** | `pool = []` or `[b0]`, `currentIdx = 0` | Returns `0` (never `NaN` or `-1`) |
| 2 | **Case-insensitive + fallback rank** | `'BREEZY'`, `' Easy '`, `undefined`, `'unknown'`, `'Sharp'`, `'SPICY'`, `'Master'` | Ranks `0, 0, 1, 1, 2, 3, 4` |
| 3 | **Stable tie-breaker within tier** | 4 `breezy` boards at raw indices `[4, 8, 9, 32]` | `buildSmoothDifficultyOrder` keeps exact `[4, 8, 9, 32]` order |
| 4 | **Real Arcade I Calcudoku post-solve `#0` (`a02`)** | Real `a02` (`#0 med`, `#1 spicy`, `#2 sharp`, `#3 master`, `#4 breezy`), `currentIdx = 0`, `solved = ['gc-01-brass-ledger']` | Jumps to **`4`** (`gc-05-pocket-ledger`, `breezy`) — skips `#1 spicy` & `#3 master`! |
| 5 | **Real Arcade I Bridges post-solve `#0` (`a01`, zero breezy)** | Real `a01` (`#0 med`, `#1 spicy`, `#2 sharp`, `#3 master`, `#4 med`), `currentIdx = 0`, `solved = ['cb-01-escapement']` | Jumps to **`4`** (`cb-05-escapement-ii`, next `medium`) — skips `#1 spicy` & `#3 master`! |
| 6 | **Full post-solve monotonicity** | Repeatedly mark current board solved and call `pickNextSmoothBoardIndex` `N` times on `a03-lantern-gallery` | Visits ALL `N` unique boards with zero repeats: every `breezy` -> every `medium` -> every `sharp` -> every `spicy` -> every `master`! |
| 7 | **Unsolved manual skip (anti-ping-pong)** | `solved = []`, call `pickNextSmoothBoardIndex` repeatedly starting from `smoothOrder[0]` | Visits `smoothOrder[1]`, `smoothOrder[2]`, ..., `smoothOrder[n-1]`, wrapping back to `smoothOrder[0]` — ZERO 2-board oscillation! |
| 8 | **All-boards-solved clean wrap** | `solved` contains every `id` in `pool` | Steps strictly forward `smoothOrder[(pos + 1) % n]`; from last `master` board wraps cleanly to `smoothOrder[0]` (first `breezy`/`easy` board) |
| 9 | **Out-of-bounds `currentIdx` clamping** | `currentIdx = -5` or `999` | Clamps safely to `[0, n-1]` and returns valid index without throwing |
| 10 | **Late-loaded lazy Pack #21 weaving** | Append `pack21` (`4×4 breezy` at `32..37`) after solving `#0` + base `breezy` boards | Automatically surfaces newly appended `pack21` `4×4 breezy` (`32..37`) BEFORE escalating into `sharp`/`spicy`/`master`, while keeping `0..31` indices 100% frozen! |

