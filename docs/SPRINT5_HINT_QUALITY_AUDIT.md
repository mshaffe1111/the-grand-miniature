# Sprint 5 Hint Quality & Non-Spoiler Audit (All 35 Puzzle Engines)

> **Scope:** Read-only freeze-safe audit of `requestHint()`, `canHint`, and underlying engine `apply*Hint` / `request*Hint` routines across all **35 registered puzzle engines** (`34` engine directories under `src/puzzles/`).
> **Author:** Puzzle Mechanic Director (Blue Team) · **Status:** Freeze-Safe Blueprint (Zero `src/`, `tests/`, `public/`, or `vite.config.ts` edits)

---

## 1. Executive Headline Verdict

- **35 / 35 Engines Wire `requestHint()` + `canHint` + `hint_rustle` Foley:** Zero unwired or permanently dead Hint handlers across the entire 35-engine roster!
- **Zero Full-Puzzle One-Tap Spoilers:** Every single engine gives a bounded, incremental nudge (1 cell, 1 letter, 1 clue/deduction, 1 zoom-pulse target, 1 two-step path extension, or 2-to-3-tile cluster) — **no engine reveals an entire puzzle, culprit, Connections set, or secret phrase on one tap**.
- **Gold-Standard Contradiction-First Logic Across All Logic Grids (`17 / 17`):** Every deductive grid engine (`sudoku`, `queens`, `nonogram`, `clockwork-bridges`, `gilded-calcudoku`, `lantern-gallery`, `brass-filigree`, `brass-kakuro`, `lantern-tents`, `clockwork-skyscrapers`, `starlight-battle`, `clockwork-tectonic`, `brass-hitori`, `brass-nurikabe`, plus `mini-crossword` / `classic-crossword` / `cross-wordle`) corrects a mistaken player entry *before* handing away a fresh open cell.
- **5 Real Sprint 5 Edge-Case Polish Wins Caught (`1× P1`, `4× P2`):**
  1. **`[P1]` Word Search Adult-Clues-Mode Spoiler (`WordSearchView.tsx:279`):** `requestHint()` unconditionally flashes `` `Look for "${word.word}" starting at the glowing letter` `` even when the player toggled the word bank into **Clues** mode — spoiling the hidden word instead of keeping it masked behind its clue!
  2. **`[P2]` Wordle All-5-Green Silent No-Op (`WordleView.tsx:452-462` + `wordle/engine.ts:219`):** When all 5 letter positions are already green (via guesses or prior hints) but the player hasn't pressed Enter yet, `canHint` stays `true` (`status === 'playing'`) while `applyWordleHint()` returns `revealedPosition: null` -> silent no-op.
  3. **`[P2]` Rebus Tap #3+ Overwrite & Double-Charge (`rebus/engine.ts:153-167`):** Tap #1 reveals `item.hint`, Tap #2 pre-fills the opening `35%` prefix (great!), but Tap #3+ overwrites whatever the player has typed back to the same `35%` prefix and keeps incrementing `hintsUsed`.
  4. **`[P2]` Connections Tap #3+ Repeat Charge (`connections/engine.ts:267-276`):** Tap #1 highlights 2 tiles, Tap #2 upgrades to 3 tiles (correctly capped at 3 so tile #4 is never spoiled!), but Tap #3+ re-selects the identical 3 tiles while incrementing `hintsUsed` every tap.
  5. **`[P2]` Static Target Lock on Repeated Taps (`letter-wheel/engine.ts:511` & `word-search/engine.ts:373`):** Both always pick the exact same first unfound word (`unfoundPangram ?? remaining[0]` / `words.find(unfound)`), so tapping Hint twice in a row repeats the identical message/glow and double-increments `hintsUsed` instead of cycling to another unfound word (or escalating cleanly).

---

## 2. Full 35-Engine `requestHint()` Verification Matrix

| # | Engine | `canHint` Guard | Hint Behavior (1 Tap) | Fixes Wrong Move First? | Full-Solve Spoiler Risk | Dead No-Op Risk | Rating / Sprint 5 Note |
|---|---|---|---|---|---|---|---|
| 1 | `mini-crossword` (5×5) | `!isSolvedNow` | Reveals 1 unresolved cell (active cell -> active word -> first open), marks `revealed` | Yes (unresolved includes wrong) | None | None | **PASS** |
| 2 | `classic-crossword` (7×7) | `!isSolvedNow` | Same as above (shared `MiniCrosswordView`) | Yes | None | None | **PASS** |
| 3 | `whats-wrong` | `!isSolvedNow && found < total` | Marks 1 unfound gag's pulse halo + auto-zooms/pans (`>= 1.8×`) without auto-solving it | N/A | None | None | **PASS** |
| 4 | `dot-to-dot` | `!state.dotsCompleted` | Pulses next target dot & pans/zooms (`>= 2.0×`) to midpoint between anchor and next dot | N/A | None | None | **PASS** |
| 5 | `coloring` | `!isFree && !isSolvedNow` | In By-Number mode: auto-selects missing swatch + zooms (`2.4×`) & pulses remaining region; cleanly disabled in Free mode | N/A | None | None | **PASS** |
| 6 | `nonogram` | `!isSolvedNow` | Fixes 1 player contradiction first, else fills 1 square in most-nearly-complete row + pulse | **Yes** | None | None | **PASS** |
| 7 | `wordle` | `status === 'playing' && flippingRow === null` | Reveals 1 non-green letter position (`hintedLetters`) + toast | N/A | None (1 slot/tap) | **Edge Case (`[P2]`)** when all 5 positions already green | Show `"All letters known — type & press Enter!"` or disable `canHint`. |
| 8 | `word-search` | `!isSolvedNow` | Pulses starting cell of 1 unfound word + flash message | N/A | **`[P1]` in Clues mode!** | Repeat tap repeats word #1 (`[P2]`) | Mask `word.word` in Adult Clues mode; cycle unfound words on repeat tap. |
| 9 | `hangman` | `!isRoundOver` | Reveals 1 unguessed letter in active phrase (triggers solve if final letter) | N/A | None (1 letter/tap) | None | **PASS** |
| 10 | `connections` | `!isFinished && !submitting` | Tap #1 selects 2 tiles of easiest unsolved group; Tap #2 upgrades to 3 tiles (never 4!) | N/A | None (hard-capped at 3/4) | Repeat tap #3+ charges `hintsUsed` (`[P2]`) | Stop double-charging `hintsUsed` on tap #3+; clarify toast. |
| 11 | `rebus` | `!isAllSolved && !isCardSolved` | Tap #1 shows editorial `item.hint`; Tap #2 pre-fills first `35%` letters | N/A | None | Tap #3+ resets typed text + charges `hintsUsed` (`[P2]`) | Guard tap #3+ so user input isn't overwritten. |
| 12 | `murdle` | `!isSolvedNow` | Confirms 1 missing `suspect-item` or `suspect-location` check + auto-crosses + deduction toast; once grid full, returns `"All deductions marked — ready to make your accusation!"` without charging `hintsUsed` | N/A | None | None (cleanly handled at `murdle/engine.ts:480`!) | **PASS (Gold Standard)** |
| 13 | `spot-the-difference` | `!isSolvedNow && found < total` | Pulses 1 unfound difference + lockstep twin-plate auto-pan/zoom (`>= 1.85×`) without auto-claiming it | N/A | None | None | **PASS** |
| 14 | `hidden-pictures` | `!isSolvedNow && found < total` | Pulses 1 unfound object + pans/zooms (`>= 1.8×`) without auto-claiming it | N/A | None | None | **PASS** |
| 15 | `sudoku` | `!isSolvedNow` | Fixes 1 wrong digit first, else places 1 naked/hidden single with **teaching explanation banner** (`5.2s`) & prunes peer notes | **Yes** | None | None | **PASS (Gold Standard)** |
| 16 | `queens` | `!isSolvedNow` | Removes 1 misplaced crown (-> `×`) first, else places 1 true crown + auto-`×` + pulse | **Yes** | None | None | **PASS** |
| 17 | `cryptogram` | `!isEntrySolved` | Reveals & locks 1 uncracked cipher-to-plain letter (prioritizing active selected cipher letter) | Yes (fixes wrong mapping) | None (1 letter/tap) | None | **PASS** |
| 18 | `codeword` | `!isSolvedNow` | Reveals & locks 1 uncracked code-to-letter (prioritizing active code) | Yes | None (1 code/tap) | None | **PASS** |
| 19 | `word-ladder` | `!isSolvedNow` | Tap #1 reveals which letter index changes & target char; Tap #2 solves that single rung | N/A | None (1 rung max) | None | **PASS (Great 2-tier nudge)** |
| 20 | `letter-wheel` | `!progress.isCompleteHive` | Reveals length + 2-letter prefix (`"Hunt a 7-letter Pangram starting 'BR…'"`), NYT Spelling Bee style — never reveals full word | N/A | None | Repeat tap repeats same word (`[P2]`) | Rotate through `remaining[hintsUsed % remaining.length]` on repeat taps. |
| 21 | `maze-zip` | `!isSolvedNow` | Trims off-solution divergence and extends valid path by `+2` steps | Yes (prunes wrong branch) | None (`+2` cells/tap) | None | **PASS** |
| 22 | `clockwork-bridges` | `!evaluation.isSolved` | Clears 1 misplaced strut first, else locks 1 forced strut + pulse + toast | **Yes** | None | None | **PASS** |
| 23 | `gilded-calcudoku` | `!evaluation.isSolved` | Fixes 1 misplaced digit first, else stamps 1 verified digit + toast | **Yes** | None | None | **PASS** |
| 24 | `lantern-gallery` | `!evaluation.isSolved` | Dims 1 misplaced lantern first, else lights 1 key lantern + pulse + toast | **Yes** | None | None | **PASS** |
| 25 | `cross-wordle` | `evaluation.status === 'playing'` | Performs 1 optimal swap (prefers 2-for-1 mutual lock, else locks 1 tile) + highlight + toast | **Yes** | None | None | **PASS** |
| 26 | `clockwork-jumble` | `!isSolvedNow && !isLostNow` | Reveals & locks 1 next letter of active unsolved word (or punchline) + skips redundant prefix | Yes (preserves valid prefix) | None (1 letter/tap) | None | **PASS** |
| 27 | `brass-filigree` | `!isSolvedNow` | Rules out 1 misplaced wire first, else places 1 forced wire + pulse + toast | **Yes** | None | None | **PASS** |
| 28 | `golden-thread` | `!isSolvedNow` | Tap #1 draws dashed brass halo around 1 unfound word (zero path spoiler!); Tap #2 pulses its starting letter; Tap #3 cycles to next unfound word! Spool button gives helpful `"Find N more non-theme words"` feedback if uncharged | N/A | None | None | **PASS (Gold Standard)** |
| 29 | `brass-kakuro` | `!isSolvedNow` | Fixes 1 wrong digit first, else places 1 key cross-sum digit + pulse + toast | **Yes** | None | None | **PASS** |
| 30 | `lantern-tents` | `!isSolvedNow` | Clears 1 misplaced tent to grass first, else pitches 1 forced tent + pulse + toast | **Yes** | None | None | **PASS** |
| 31 | `clockwork-skyscrapers` | `!isSolvedNow` | Fixes 1 wrong tower height first, else raises 1 forced tower + pulse + toast | **Yes** | None | None | **PASS** |
| 32 | `starlight-battle` | `!isSolvedNow` | Rules out 1 misplaced star first, else places 1 forced star + pulse + toast | **Yes** | None | None | **PASS** |
| 33 | `clockwork-tectonic` | `!isSolvedNow` | Fixes 1 wrong chamber digit first, else places 1 key chamber digit + pulse + toast | **Yes** | None | None | **PASS** |
| 34 | `brass-hitori` | `!isSolvedNow` | Unshades & circles 1 wrongly shaded white cell first, else shades 1 forced duplicate + pulse + toast | **Yes** | None | None | **PASS** |
| 35 | `brass-nurikabe` | `!isSolvedNow` | Fixes wrong water / wrong dot first, else paints 1 forced stream or island dot + pulse + toast | **Yes** | None | None | **PASS** |

---

## 3. Sprint 5 Targeted Polish Checklist (Total ~45 LOC Across 5 Files)

1. **`[P1]` `src/puzzles/word-search/WordSearchView.tsx:279` + `word-search/engine.ts:368`:**
   - When `bankMode === 'clues'`, never print `word.word` in `setFlashMessage` — use `'Glowing letter marks the start of one hidden clue!'`.
   - In `requestWordSearchHint`, if `state.hintedWord` is already unfound and equals the first unfound word, advance to the next unfound word so a second Hint tap is genuinely useful.
2. **`[P2]` `src/puzzles/wordle/WordleView.tsx:452-462`:**
   - When `applyWordleHint` returns `revealedPosition === null` while `status === 'playing'`, show `showToast('All letters are already green — enter the word to stamp!', 2000)` (or gate `canHint` on `knownGreenCount < puzzle.wordLength`).
3. **`[P2]` `src/puzzles/rebus/engine.ts:152-167`:**
   - If `alreadyShown` AND `normalizeRebusAnswer(state.currentInput).startsWith(prefix)`, don't overwrite the player's typed continuation or double-charge `hintsUsed`; return a gentle nudge flag so `RebusView` flashes `'Opening letters already unlocked — sound out the picture!'`.
4. **`[P2]` `src/puzzles/connections/engine.ts:266-279`:**
   - If `alreadyHinted.length >= 3` for the current target group, return `{ state, hintedGroup: target, hintedPair: alreadyHinted }` without incrementing `hintsUsed`, and let `ConnectionsView` flash `'3 words from one set are already highlighted — spot the 4th!'`.
5. **`[P2]` `src/puzzles/letter-wheel/engine.ts:511-516`:**
   - Index into `remaining[state.hintsUsed % remaining.length]` (after prioritizing an unfound pangram only on tap #1 / when not just hinted) so repeated Hint taps cycle across different unfound words instead of repeating word #0 endlessly.
6. **Add a single cross-engine Hint Contract Test (`tests/puzzles/hint-quality.test.ts`):**
   - Verifies zero full-puzzle 1-tap spoilers, zero Adult-Clues-mode word leaks in Word Search, and zero silent no-ops across repeated taps on Wordle, Rebus, Connections, Letter Wheel, and Word Search.
