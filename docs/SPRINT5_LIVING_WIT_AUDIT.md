# Sprint 5 Living-World Wit, Flavor & Toast Audit (All 35 Puzzle Engines)

> **Scope:** Read-only freeze-safe audit of `src/puzzles/shared/livingWorldWit.ts`, all 35 registered puzzle engines (`34` engine directories under `src/puzzles/` — `mini-crossword` serves both `mini-crossword` and `classic-crossword`), `content/vol{1..4}/living-world-wit*.json`, `content/arcade/arcade-living-wit.json`, and live `public/puzzles/vol3/`, `public/puzzles/vol4/`, and `public/puzzles/arcade2/` payloads.
> **Author:** Puzzle Mechanic Director (Blue Team) · **Status:** Freeze-Safe Blueprint (Zero `src/`, `tests/`, `public/`, or `vite.config.ts` edits)

---

## 1. Executive Headline Findings

1. **16.3 KB of Bespoke Vol. 3 & Vol. 4 Wit Is Written on Disk and 0% Wired in `src/`:**
   - `content/vol3/living-world-wit-vol3.json` (`8,335 bytes`) — **`0` imports anywhere in `src/`**.
   - `content/vol4/living-world-wit-vol4.json` (`7,956 bytes`) — **`0` imports anywhere in `src/`**.
   - `src/puzzles/shared/livingWorldWit.ts` currently serves **only Vol. 1 (`p01..p13`) and Vol. 2 (`v2-*`)**. As a result, Vol. 3 (*Brass Gramophone Conservatory*) and Vol. 4 (*Midnight Express Dining Car*) fall straight through to generic stock fallback strings on Hangman, Connections, Wordle, Murdle, Nonogram, Crosswords, Word Search, Rebus, What's Wrong, Spot the Difference, and Dot-to-Dot.
2. **Zero Cross-Volume Copy Leakage Bugs (Clean Prefix Hygiene):**
   - Every Vol. 1 (`p01-..p13-`) and Vol. 2 (`v2-`) helper in `livingWorldWit.ts` and view files strictly gates on `puzzleId.startsWith(...)`, so Pocket Watch / Bottle Harbor copy **does not** accidentally leak onto Vol. 3–10 or Arcade II.
3. **3 Critical Stale-ID / Format-Swap Traps Caught Before Sprint 5 Wiring:**
   - Blindly importing `living-world-wit-vol3.json` and `living-world-wit-vol4.json` without reconciling IDs would result in **0% hit rate** on 3 flagship pages (`v3-p02-whats-wrong`, `v3-p09-rebus`, and `v4-p02-whats-wrong`). See Section 3 for the exact ID diff table.
4. **Arcade I vs. Arcade II Architecture Split:**
   - **Arcade I (`a01..a05`):** Engines load `livingWorldWit` from `bonus-games-seed.json` with local defaults, while `content/arcade/arcade-living-wit.json` (`16,920 bytes`) is only imported by `arcadeExtraBank.ts` (for bonus boards) and `src/shell/vaultContent.ts` (for margin stamps). Its rich `tieredSolveReactions`, `nonSpoilerRetryLine`, `streakQuips`, and `idleDeskNudge` fields are unused inside puzzle views.
   - **Arcade II (`a06..a14`):** All 9 engines ship bespoke, crisp `*_WIT` constants + 100% per-board `revealToast` coverage (`116/116` boards have unique `revealToast` lines). Zero stock copy bloat, with minor hint-notice standardization opportunities.

---

## 2. Registry Coverage Matrix — All 35 Puzzle Engines

| # | Engine (`src/puzzles/`) | `livingWorldWit.ts` Wired? | `flavorNote` / `revealToast` | Live Volumes Covered | Stock / Generic Fallback Gaps |
|---|---|---|---|---|---|
| 1 | `mini-crossword` (5×5) | Yes (`VOL1_LIVING_WORLD_WIT`) | `authorNote` | Vol. 1 only | Vol. 3 (`miniSolved`) & Vol. 4 (`miniComplete`) unwired; falls back to `Solved cleanly — ${authorNote}` / `Completed with N hints`. |
| 2 | `classic-crossword` (7×7, shares `MiniCrosswordView`) | Yes (`VOL1_LIVING_WORLD_WIT`) | `authorNote` | Vol. 1 only | Vol. 3 (`classicSolved`, `pivotHint`) & Vol. 4 (`classicComplete`) unwired. |
| 3 | `whats-wrong` | Yes (`getPianoGagPunchline`) | `target.caption` | Vol. 1 only | `summaryLine` is ALWAYS stock `` `All ${n} absurdities spotted!` `` across Vol. 1, 3, 4 (L336). |
| 4 | `dot-to-dot` | **No** | `subtitle` only | None | `summaryLine` always stock `` `${revealTitle} — drawn & colored!` `` (L305); ignores Vol. 3 `dragonflyStudioToast` (`dotsConnected`, `framed`). |
| 5 | `coloring` | **No** | None | None | Always stock `` `${title} — finished in warm print color!` `` (L1000) / `` `hand-colored & framed...` `` (L1120). |
| 6 | `nonogram` | Yes (`getNonogramMilestoneLine`) | `flavorNote` (plaque only) | Vol. 1 only | `onSolved.summaryLine` (L201) ignores `flavorNote` & `100%` wit, always sending stock `` `Revealed "${revealTitle}"!` ``; Vol. 3 (`25/50/75/100`) & Vol. 4 (`quarterDone/halfway/complete`) milestones unwired! |
| 7 | `wordle` | Yes (`getWordleRankReaction`, `VOL1_LIVING_WORLD_WIT`) | `definition` | Vol. 1 only | Vol. 3 (`Perfect Pitch`..`Beat the Downbeat` + `loss`) & Vol. 4 (`Nonstop Express`..`Caught the Caboose` + `loss`) unwired; non-Vol. 1 falls back to stock `Found "${word}" in N tries!` & generic loss text. |
| 8 | `word-search` | Yes (`VOL1_LIVING_WORLD_WIT`) | `revealToast` | Vol. 1 only | Vol. 3–10 word finds always flash stock `` `Found ${word}!` `` (L406); Vol. 4 `wordSearchHalfway` & `wordSearchComplete` unwired. |
| 9 | `hangman` | Yes (`getRingmasterStageQuip`, `VOL1_LIVING_WORLD_WIT`) | `entry.flavorNote` | Vol. 1 only | **HIGHEST-IMPACT VOL. 3 GAP:** `v3-p08-hangman` (Maestra on Gramophone Turntable) skips ALL 7 `maestraQuips.stages` (`33 RPM` -> `WHOOSH Into the Cushions!`) + `win`/`tumble` because `HangmanView` hard-gates `isVol1Ringmaster = puzzle.id.startsWith('p07-hangman')`! |
| 10 | `connections` | Yes (`matchConnectionsRedHerringTaunt`, `getConnectionsTierCelebration`, `VOL1_LIVING_WORLD_WIT`) | None | Vol. 1 only | **HIGHEST-IMPACT VOL. 3+4 GAP:** All 5 bespoke Vol. 3 & Vol. 4 red-herring taunts, 8 tier celebrations, `oneAway`, `alreadyGuessed`, and Vol. 4 `lossNoSpoiler` are completely unwired (`0` missing tiles!). |
| 11 | `rebus` | Yes (`getRebusWrongNudge`) | None | Vol. 1 only | `summaryLine` always stock `` `All ${n} visual wordplay cards solved!` `` (L1225); wrong guesses on Vol. 3–10 & Packs #4–#9 all hit the single Vol. 1 universal fallback. |
| 12 | `murdle` | Yes (`getMurdleSuspectVoice`, `VOL1_LIVING_WORLD_WIT`) | None | Vol. 1 only | **HIGHEST-IMPACT VOL. 3+4 GAP:** Vol. 3 suspects (`finnegan`, `ivy`, `barnaby` + `caseClosedVerdict`) & Vol. 4 suspects (`vera`, `henri`, `miles` + `alibiQuip` + `accusedWrong` + `wrongAccusationNoSpoiler`) are 100% ID-matched yet completely mute; non-Vol. 1 `summaryLine` falls back to stock `${culprit} caught!` (L416). |
| 13 | `spot-the-difference` | Yes (Vol. 1 Observatory + Vol. 2 Harbor) | `target.caption` | Vol. 1 & Vol. 2 | Vol. 3 `v3-p11-spot-diff` (Apothecary) uses embedded target captions nicely, but lacks `nearMiss` / `halfway` / `allFound` hooks -> falls back to generic `'Take a closer look — zoom in on both plates.'` and `` `All ${n} differences spotted across both plates!` ``. |
| 14 | `hidden-pictures` | Yes (`getHiddenPictureDiscoveryQuip`, `getHiddenPicturesMilestoneLine`) | `clue` | Vol. 2 | Clean on Vol. 2 (`v2-p02-hidden-pictures`); generic fallback `'Every hidden object spotted!'` for future hidden-picture pages. |
| 15 | `sudoku` | Yes (`getSudokuWitLine`) | `flavorNote` | Vol. 2 (`v2-*`) | Clean on Vol. 2; Mega Packs & future `v5+` Sudoku boards fall back cleanly to `targetBoard.flavorNote`. |
| 16 | `queens` | Yes (`getQueensWitLine`) | `flavorNote` | Vol. 2 (`v2-*`) | Clean on Vol. 2; future/pack boards fall back cleanly to `targetBoard.flavorNote`. |
| 17 | `cryptogram` | Yes (`getCryptogramWitLine`, `getCryptogramSolvedLine`) | `author` | Vol. 2 (`v2-*`) | Clean on Vol. 2; non-Vol. 2 quotes fall back to stock `` `Decoded "${author}"!` ``. |
| 18 | `word-ladder` | Yes (`getWordLadderWitLine`, `getWordLadderSolvedLine`) | None | Vol. 2 (`v2-*`) | Clean on Vol. 2; non-Vol. 2 ladders use generic error/solve strings. |
| 19 | `maze-zip` | Yes (`getMazeZipWitLine`, `getMazeZipSolvedLine`) | `flavorNote` | Vol. 2 (`v2-*`) | Clean on Vol. 2; non-Vol. 2 boards fall back cleanly to `targetBoard.flavorNote`. |
| 20 | `letter-wheel` | Direct import (`living-world-wit-vol2.json` in `engine.ts`) | `flavorNote` | Vol. 2 | Clean on Vol. 2; should route through `livingWorldWit.ts` facade in Sprint 5 for consistency. |
| 21 | `codeword` | Yes (`getCodewordWitLine`) | `flavorNote` | Vol. 2 (`v2-*`) | Clean on Vol. 2; future/pack boards fall back cleanly to `targetBoard.flavorNote`. |
| 22 | `clockwork-bridges` | `bonus-games-seed.json` (`CLOCKWORK_BRIDGES_WIT`) | `revealToast` | Arcade I + Vol. 4 | Live `v4-p03-clockwork-bridges.json` carries bespoke `revealToast`; `arcade-living-wit.json` `tieredSolveReactions` / `streakQuips` unwired. |
| 23 | `gilded-calcudoku` | `bonus-games-seed.json` (`GILDED_CALCUDOKU_WIT`) | `revealToast` | Arcade I | Bespoke local wit + `revealToast`; `arcade-living-wit.json` `tieredSolveReactions` / `streakQuips` unwired. |
| 24 | `lantern-gallery` | `bonus-games-seed.json` (`LANTERN_GALLERY_WIT`) | `revealToast` | Arcade I + Vol. 4 | Live `v4-p09-lantern-gallery.json` carries bespoke `revealToast`; `arcade-living-wit.json` extras unwired. |
| 25 | `cross-wordle` | `bonus-games-seed.json` (`CROSS_WORDLE_WIT`) | `revealToast` | Arcade I + Vol. 4 | Live `v4-p10-cross-wordle.json` has `revealToast`; Vol. 4 `crossWordleLossNoSpoiler` & `arcade-living-wit.json` `nonSpoilerRetryLine` unwired. |
| 26 | `clockwork-jumble` | `bonus-games-seed.json` (`CLOCKWORK_JUMBLE_WIT`) | `revealToast` | Arcade I + Vol. 4 | Live `v4-p12-clockwork-jumble.json` has `revealToast`; Vol. 4 `jumbleLossNoSpoiler` & `arcade-living-wit.json` `nonSpoilerRetryLine` unwired. |
| 27–35 | **9 Arcade II Engines** (`brass-filigree`, `golden-thread`, `brass-kakuro`, `lantern-tents`, `clockwork-skyscrapers`, `starlight-battle`, `clockwork-tectonic`, `brass-hitori`, `brass-nurikabe`) | Local `*_WIT` in each `engine.ts` (`0` shared imports) | **116/116** boards have unique `revealToast` | Arcade II (`a06..a14`) | Strong, authentic voice on every rule warning, halfway cue, and win line (`0` duplicated stock quips across all 9 `*_WIT` blocks). Optional Sprint 5 polish: add multi-board streak celebration hooks when chaining Boards `#2 -> #12`. |

---

## 3. Vol. 3 & Vol. 4 ID Alignment Verification (Ready vs. Stale-ID Traps)

### A. Ready to Wire Immediately in Sprint 5 (100% Exact Live Payload Match)

| Volume | Live Page ID | JSON Section | Verification Proof Against `public/puzzles/` |
|---|---|---|---|
| **Vol. 3** | `v3-p08-hangman` | `maestraQuips` (`stages[0..6]`, `win`, `tumble`) | Exact `pageId`, `maxWrongGuesses === 6` matches 7 stages (`0..6`). **Top priority visual+wit payoff!** |
| **Vol. 3** | `v3-p06-connections` | `connectionsWit` (`oneAway`, `alreadyGuessed`, 3 `redHerrings`, 4 `tierCelebrations`) | **0 missing trigger tiles** across `rh-dash-double-trap`, `rh-dartboard-decoy`, `rh-music-key-trap`. |
| **Vol. 3** | `v3-p07-murdle` | `murdleSuspectVoices` (`finnegan`, `ivy`, `barnaby`, `caseClosedVerdict`) | **3/3 suspect IDs match live `v3-p07-murdle.json`** verbatim. |
| **Vol. 3** | `v3-p05-wordle` | `wordleReactions` (`byGuessCount[1..6]`, `loss`) | Exact `pageId`; zero spoilers on `loss`. |
| **Vol. 3** | `v3-p04-nonogram` | `nonogramMilestones` (`25`, `50`, `75`, `100`) | Exact `pageId`; matches `"Brass Gramophone"` live reveal. |
| **Vol. 3** | `v3-p01-mini-crossword`, `v3-p10-classic-crossword` | `crosswordToast` (`miniSolved`, `classicSolved`, `pivotHint`) | Exact match for Conservatory 5×5 & 7×7. |
| **Vol. 3** | `v3-p03-dot-to-dot-dragonfly` | `dragonflyStudioToast` (`dotsConnected`, `framed`) | Exact `pageId`; matches 36-dot Clockwork Glass Dragonfly. |
| **Vol. 4** | `v4-p06-connections` | `connectionsWit` (`oneAway`, `alreadyGuessed`, `lossNoSpoiler`, 2 `redHerrings`, 4 `tierCelebrations`) | **0 missing trigger tiles** across `rh-cable-rail-trap` & `rh-poles-signal-trap`; zero spoiler on loss. |
| **Vol. 4** | `v4-p05-wordle` | `wordleReactions` (`byGuessCount[1..6]`, `loss`) | Exact `pageId`; zero spoilers on `loss`. |
| **Vol. 4** | `v4-p07-murdle` | `murdleSuspectVoices` (`vera`, `henri`, `miles`, `wrongAccusationNoSpoiler`) | **3/3 suspect IDs match live `v4-p07-murdle.json`**! *(Schema note below: normalize `alibiQuip` vs `quote`, and gate `accusedRight` strictly post-solve to obey No-Spoiler-On-Loss!)* |
| **Vol. 4** | `v4-p04-nonogram` | `nonogramMilestones` (`quarterDone`, `halfway`, `complete`) | Exact `pageId` (`"Brass Steam Locomotive"`). *(Schema note: map `25 -> quarterDone`, `50 -> halfway`, `100 -> complete`.)* |
| **Vol. 4** | `v4-p01-mini-crossword`, `v4-p11-classic-crossword`, `v4-p08-word-search` | `crosswordAndSearchToasts` (`miniComplete`, `classicComplete`, `wordSearchHalfway`, `wordSearchComplete`) | Exact match (`v4-p08-word-search` has 8 words -> halfway = 4). |
| **Vol. 4** | `v4-p10-cross-wordle`, `v4-p12-clockwork-jumble` | `arcadeExpressReactions` (`crossWordleLossNoSpoiler`, `jumbleLossNoSpoiler`) | Complements live `revealToast`s on `v4-p03/p09/p10/p12`. |

### B. 3 Stale-ID / Format-Swap Traps (DO NOT Blindly Wire Without Reconciling!)

| Trap | File & Section | Stale IDs in Wit JSON | Actual Live IDs in `public/puzzles/` | Recommended Sprint 5 Action |
|---|---|---|---|---|
| **TRAP #1 (0/8 match)** | `living-world-wit-vol3.json` → `typewriterGagPunchlines` (`v3-p02-whats-wrong`) | `tw-tablecloth`, `tw-penguin`, `tw-duck`, `tw-marshmallow`, `tw-watermelon`, `tw-cherry`, `tw-gnome`, `tw-icecream` | `tw-submarine`, `tw-croissant`, `tw-snail`, `tw-portafilter`, `tw-pennyfarthing`, `tw-violin`, `tw-divinghelmet`, `tw-pizza` | Live `v3-p02-whats-wrong.json` already ships 8 fresh post-reboot captions! Keep live `target.caption` as source of truth, replace stale JSON items with live IDs (or add a single `allFound` summary line). |
| **TRAP #2 (0/5 match)** | `living-world-wit-vol3.json` → `rebusHintNudges.byFrameId` (`v3-p09-rebus`) | `rb06-highfive`, `rb07-sidekick`, `rb08-squaremeal`, `rb09-mixedfeelings`, `rb10-goldensilence` | `v3-rb01-broken-record`, `v3-rb02-just-in-time`, `v3-rb03-understand`, `v3-rb04-shot-in-dark`, `v3-rb05-mind-over-matter` | Author 5 fresh Conservatory nudges keyed to `v3-rb01..v3-rb05` (and 6 Express nudges for `v4-rb01..v4-rb06`) so Rebus hints stop falling back to the single Vol. 1 line. |
| **TRAP #3 (Format swap, 0/8 match)** | `living-world-wit-vol4.json` → `diningCarSpotDiffPunchlines` (`v4-p02-spot-diff`) | `train-lamp-tassel` .. `train-carpet-border` (10 Spot-Diff targets) | Live `v4-p02-whats-wrong.json` (`dc-giraffe`, `dc-chameleon`, `dc-flamingo`, `dc-clock-roast`, `dc-ducky-trolley`, `dc-watering-can`, `dc-diver-carpet`, `dc-cactus-ice`) | Live `v4-p02` is **What's Wrong?** with 8 fresh captions (and `content/vol4/margin-reactions-and-vault.json` also still lists `v4-p02-spot-diff` under `bonusReplayMarginalia`). Keep live `target.caption`, add a `v4-p02-whats-wrong` `allFound` toast, and flag the `v4-p02-spot-diff` orphan to Content/Writing Director. |

### C. Missing Vol. 3 & Vol. 4 Page Hooks (Nice-to-Have Content Additions)
- `v3-p11-spot-diff` (Clockwork Apothecary, 10 differences): has 10 crisp target captions in JSON, missing `nearMiss`, `halfway`, and `allFound` lines in `living-world-wit-vol3.json`.
- `v3-p12-word-search`: has `revealToast`, missing `wordFound` / `halfway` lines.
- `v4-p03-dot-to-dot-locomotive`: missing `dotsConnected` / `framed` studio toast lines (parallel to Vol. 3's `dragonflyStudioToast`).
- `v4-p13-rebus`: 6 live cards (`v4-rb01..06`), zero nudge lines in `living-world-wit-vol4.json`.

---

## 4. Repeated Stock Copy & Minor Schema Drift to Clean Up in Sprint 5

1. **Duplicate / Generic `summaryLine` Fallbacks Across Core Views:**
   - `NonogramView.tsx:201` always sends `` `Revealed "${targetPuz.revealTitle}"!` `` instead of `getNonogramMilestoneLine(targetPuz.id, 100) ?? targetPuz.flavorNote ?? ...` (even though line 978 already renders the wit line on the plaque!).
   - `WhatsWrongView.tsx:336` always sends `` `All ${puzzle.targets.length} absurdities spotted!` `` (zero volume personality for Piano, Typewriter, or Dining Car).
   - `RebusView.tsx:1225` always sends `` `All ${puz.items.length} visual wordplay cards solved!` ``.
   - `WordSearchView.tsx:406` flashes `` `Found ${outcome.word.word}!` `` on every non-Vol. 1 find (could show volume-aware halfway & editorial flourish on Vol. 3–10).
   - `MurdleView.tsx:416` sends `` `${culpritName} caught!` `` on Vol. 3–10 instead of `caseClosedVerdict` / post-solve suspect confession.
   - `HangmanView.tsx:328,381,470` duplicates the exact `` `${entry.phrase} — ${entry.flavorNote}` `` template in 3 places; extract a tiny `buildHangmanSummaryLine(puzzleId, entry)` helper that honors Vol. 1 Ringmaster & Vol. 3 Maestra win copy.
2. **Schema Normalization Needed Inside `livingWorldWit.ts`:**
   - **Connections `tierCelebrations`:** Vol. 1 stores a map `{ 1: "...", 2: "..." }`; Vol. 3 & Vol. 4 store an array `[{ tier: 1, category: "...", line: "..." }]`. Normalize both inside `getConnectionsTierCelebration(puzzleId, tier)`.
   - **Murdle suspects:** Vol. 1 stores `byId[id] = string`; Vol. 3 stores `suspects: [{ id, name, quote }]`; Vol. 4 stores `suspects: [{ id, name, alibiQuip, accusedWrong, accusedRight }]`. Expose:
     - `getMurdleSuspectVoice(suspectId, suspectName?)` -> returns `quote ?? alibiQuip` (safe pre-solve!).
     - `getMurdleWrongAccusationLine(puzzleId, suspectId)` -> returns Vol. 4 `accusedWrong ?? wrongAccusationNoSpoiler` (**STRICT NO-SPOILER AUDIT REQUIRED:** never reveal who *is* guilty on a wrong guess — note `henri.accusedRight` & `miles.accusedWrong` in `living-world-wit-vol4.json` must be verified carefully; specifically `miles.accusedWrong: "Hold on—re-check which tool went with the Sleeper Berth!"` nudges the player toward Sleeper Berth, so prefer neutral `wrongAccusationNoSpoiler` unless Content Director confirms zero clue leak!).
     - `getMurdleCaseClosedVerdict(puzzleId, culpritId)` -> post-solve ONLY!
   - **Nonogram milestones:** Vol. 1 & Vol. 3 use keys `"25" | "50" | "75" | "100"`; Vol. 4 uses `quarterDone | halfway | complete`. Normalize cleanly inside `getNonogramMilestoneLine(puzzleId, pct)`.

---

## 5. Recommended Sprint 5 Implementation Plan (Low Risk, High Delight, < 20 KB Raw)

1. **Wave 1 — Wire Vol. 3 & Vol. 4 Into `src/puzzles/shared/livingWorldWit.ts` (~250 LOC, zero Shell changes):**
   - Import `living-world-wit-vol3.json` and `living-world-wit-vol4.json` cleanly into `livingWorldWit.ts` (note: keep `puzzles-shared` well under chunk cap — `75.8 kB + ~16 kB raw` = `~92 kB` unminified, or split `vol3/vol4` wit into a tiny lazy helper if needed; at `~16 kB` it stays tiny).
   - Upgrade existing exported helpers (backward-compatible signatures!) to dispatch across `p*` (Vol. 1), `v2-*` (Vol. 2), `v3-*` (Vol. 3), and `v4-*` (Vol. 4):
     - `getHangmanStageQuip` (alias/extend `getRingmasterStageQuip` so `v3-p08-hangman` Maestra fires all 7 turntable RPM quips + `win` + `tumble`!).
     - `matchConnectionsRedHerringTaunt`, `getConnectionsTierCelebration`, `getConnectionsBannerLine(puzzleId, 'oneAway' | 'alreadyGuessed' | 'loss')`.
     - `getWordleRankReaction`, `getWordleLossLine(puzzleId)`.
     - `getMurdleSuspectVoice`, `getMurdleWrongAccusationLine`, `getMurdleCaseClosedVerdict`.
     - `getNonogramMilestoneLine` (and wire `100%` / `flavorNote` into `NonogramView.tsx:201` `summaryLine`).
     - `getCrosswordSolvedLine(puzzleId, kind)`, `getWordSearchToastLine(puzzleId, kind)`.
     - `getDotToDotStudioLine(puzzleId, 'dotsConnected' | 'framed')` -> wire into `DotToDotView.tsx`.
2. **Wave 2 — Reconcile the 3 Stale-ID Sections & Add Missing Vol. 3–4 Hooks (with Content Director):**
   - Update `v3-p09-rebus` (`v3-rb01..05`), `v4-p13-rebus` (`v4-rb01..06`), `v3-p11-spot-diff` (`nearMiss/halfway/allFound`), `v3-p02-whats-wrong` (`allFound`), `v4-p02-whats-wrong` (`allFound`), and `v4-p03-dot-to-dot-locomotive` (`dotsConnected/framed`).
3. **Wave 3 — Arcade I & II Polish + Regression Suite:**
   - Wire `arcade-living-wit.json` `nonSpoilerRetryLine` into `CrossWordleView` / `ClockworkJumbleView` loss states and `tieredSolveReactions` into Arcade I `summaryLine`s.
   - Extend `tests/puzzles/living-world-wit.test.ts` to assert:
     - 100% live-JSON ID alignment (every red-herring tile, Murdle suspect ID, Rebus frame ID, and What's Wrong / Spot-Diff target ID in `livingWorldWit` MUST exist in its corresponding `public/puzzles/` file — making stale-ID drift mathematically impossible!).
     - Zero spoiler leaks on every `loss` / `wrongAccusation` string across Vol. 1–4 and Arcade I–II.
