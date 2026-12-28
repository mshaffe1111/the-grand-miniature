# Sprint 5 Difficulty Ramp & Progression Audit (All 5 Live Manifests + Vol. 4 + `seeds.ts`)

> **Scope:** Read-only freeze-safe audit of `difficulty` (`easy` / `medium` / `spicy`) across `public/puzzles/{vol1,vol2,vol3,arcade,arcade2}/manifest.json`, compiled `public/puzzles/vol4/*.json` + `content/vol4/grand-miniature-vol4-seed.json`, and every multi-board pool in `public/puzzles/arcade*/` and `src/puzzles/**/seeds.ts`.
> **Author:** Puzzle Mechanic Director (Blue Team) · **Status:** Freeze-Safe Blueprint (Zero `src/`, `tests/`, `public/`, or `vite.config.ts` edits)

---

## 1. Executive Summary Table

| Volume / Pack | Pages | Opens `easy`? | Distribution (`E / M / S`) | Manifest vs. Payload Mismatches | Top Finding |
|---|---|---|---|---|---|
| **Vol. 1** (`vol1`) | 13 | **Yes** (`p.01` 5×5 Mini) | `5 / 6 / 2` | `0` | **Gold-standard ramp.** Zero consecutive `spicy`; smooth alternating breathers + `easy` p.12 cooldown. |
| **Vol. 2** (`vol2`) | 13 | **No** (`p.01` `medium`) | `5 / 6 / 2` | `0` | Opens `medium -> medium` (`p.01` 7-target Spot-Diff, `p.02` Hidden Pictures) before first `easy` at `p.03` (6×6 Sudoku). Paired puzzles (`Sudoku`, `Queens`, `Maze/Zip`) ramp cleanly. |
| **Vol. 3** (`vol3`) | 12 | **Yes** (`p.01` 5×5 Mini) | `4 / 6 / 2` | `0` | Clean `easy` opener & `easy` p.12 closer; minor mid-book `spicy -> spicy` double-punch (`p.06 Connections` -> `p.07 Murdle`). |
| **Arcade I** (`arcade`) | 5 | **No** (`p.01..04` `medium`) | `1 / 4 / 0` | `1` (`easy` vs `breezy`) | **HIGHEST-PRIORITY SPRINT 5 FIX:** Opens on 4 straight `medium` pages, uses non-canonical 5-tier vocabulary (`breezy/medium/sharp/spicy/master`), AND **all 5/5 games have sawtooth board ordering** — burying `breezy` warm-ups at Board `#5/#6` right after `master`/`spicy` (`#4`) and placing `8×8`/`6×6` `spicy` at `#2` before `7×7`/`5×5` `sharp` at `#3`! |
| **Arcade II** (`arcade2`) | 9 | **No** (`p.01` `medium`) | `2 / 5 / 2` | `7` (`medium`/`spicy` vs `easy`) | **8/9 engines have textbook monotonic `4E -> 4M -> 4S` ramps** matching grid growth (`4×4 -> 5×5 -> 6×6` etc.)! Two small fixes: (a) `a07-golden-thread` (`20` boards) has a wave-append sawtooth (`E,E,E,M,M,M,S,S,E,...`), and (b) 7/9 manifest badges stamp genre ceiling (`medium`/`spicy`) instead of Board `#1`'s `easy` warm-up (leaving `p.01` `medium`). |
| **Vol. 4** (`vol4`, staged) | 14 files (no manifest yet) | N/A (needs manifest) | `13/14` files missing `difficulty` | N/A | Needs canonical `public/puzzles/vol4/manifest.json` opening `p.01` `easy`, resolving `p03` slot collision (`v4-p03-clockwork-bridges.json` vs `v4-p03-dot-to-dot-locomotive.json`), and normalizing `v4-p10` `"sharp"` -> `"spicy"`/`"medium"`. |

---

## 2. Detailed Per-Volume & Per-Board Findings

### A. Volume 1 (`public/puzzles/vol1/manifest.json` — 13 Pages) — PASS
- **Ramp:** `E -> M -> E -> M -> E -> E -> M -> S -> M -> S -> M -> E -> M`
- **Verdict:** Textbook casual-adult pacing. Opens on `p.01` 5×5 Mini Crossword (`easy`), separates its two `spicy` peaks (`p.08 Connections`, `p.10 Murdle`) with `p.09 Rebus (medium)`, and gives an `easy` Showcase Coloring breather (`p.12`) before the `p.13` Observatory Spot-Diff finale. Zero changes needed.

### B. Volume 2 (`public/puzzles/vol2/manifest.json` — 13 Pages) — 1 MINOR LABEL POLISH
- **Ramp:** `M -> M -> E -> M -> E -> S -> M -> S -> E -> M -> E -> M -> E`
- **What's great:** Every paired escalation works cleanly: `p.03` 6×6 Sudoku (`easy`) -> `p.04` 9×9 Sudoku (`medium`); `p.05` 6×6 Queens (`easy`) -> `p.06` 7×7 Queens (`spicy`); `p.11` 8×8 Maze (`easy`) -> `p.12` 5×5 Zip (`medium`). Zero consecutive `spicy` pages.
- **Sprint 5 tweak:** `p.01 v2-p01-spot-diff` has only **7 differences** (fewer than Vol. 1's 8 and Vol. 3's 10) and plays like a welcoming visual warm-up. Re-tagging `p.01` from `medium` -> `easy` in `vol2/manifest.json` gives Vol. 2 a true warm `easy` opener without renumbering any pages or touching player saves.

### C. Volume 3 (`public/puzzles/vol3/manifest.json` — 12 Pages) — PASS (WITH TEMPLATE NOTE)
- **Ramp:** `E -> M -> E -> M -> E -> S -> S -> M -> M -> M -> M -> E`
- **Verdict:** Opens cleanly on `p.01` 5×5 Mini Crossword (`easy`) and closes warmly on `p.12` Word Search (`easy`). Only minor pacing note is back-to-back `spicy` at `p.06 Connections` + `p.07 Murdle` (acceptable on live Vol. 3 to preserve saved page IDs; avoid back-to-back `spicy` in Vol. 4–10 manifests!).

### D. Arcade I (`public/puzzles/arcade/manifest.json` — 5 Pages, 40 Boards) — 3 REAL RAMP BUGS TO FIX IN SPRINT 5

1. **Sawtooth Board Ordering & Buried `breezy` Warm-Ups Across ALL 5/5 Games:**
   Wave 2 appended Pack #2 (`#5..#8`) onto Starter Boards (`#1..#4`) without sorting by difficulty/size — AND inside Starters `#1..#4`, `#2` (`spicy`, larger grid) precedes `#3` (`sharp`, smaller grid):
   - **`a01-clockwork-bridges` (`8` boards):**
     `#1 medium (7×7, 12 isl)` -> **`#2 spicy (8×8, 16 isl)`** -> `#3 sharp (7×7, 13 isl)` -> `#4 master (8×8, 17 isl)` -> `#5 medium (7×7, 12 isl)` -> `#6 sharp (7×7, 13 isl)` -> `#7 spicy (8×8, 16 isl)` -> `#8 master (8×8, 17 isl)`
   - **`a02-gilded-calcudoku` (`8` boards):**
     `#1 medium (5×5)` -> **`#2 spicy (6×6)`** -> `#3 sharp (5×5)` -> `#4 master (6×6)` -> **`#5 breezy (5×5)` [BURIED AFTER MASTER!]** -> `#6 medium (5×5)` -> `#7 sharp (6×6)` -> `#8 spicy (6×6)`
   - **`a03-lantern-gallery` (`8` boards):**
     `#1 medium (7×7)` -> **`#2 spicy (8×8)`** -> `#3 sharp (7×7)` -> `#4 master (8×8)` -> **`#5 breezy (7×7)` [BURIED AFTER MASTER!]** -> `#6 medium (7×7)` -> `#7 sharp (8×8)` -> `#8 spicy (8×8)`
   - **`a04-cross-wordle` (`8` boards):**
     `#1 medium` -> `#2 medium` -> `#3 sharp` -> `#4 spicy` -> `#5 medium` -> `#6 sharp` -> `#7 sharp` -> `#8 spicy`
   - **`a05-clockwork-jumble` (`8` boards):**
     `#1 breezy` -> `#2 medium` -> `#3 sharp` -> `#4 spicy` -> `#5 medium` -> **`#6 breezy`** -> `#7 sharp` -> `#8 spicy`
2. **Non-Canonical 5-Tier Difficulty Vocabulary (`breezy` / `medium` / `sharp` / `spicy` / `master`):**
   - `a05-clockwork-jumble` manifest says `easy`, while payload says `breezy` (`MANIFEST != PAYLOAD`).
   - All 9 Arcade II engines standardize cleanly on the 3-tier UI contract (`easy` / `medium` / `spicy`). Mapping `breezy -> easy`, `sharp -> medium`, `master -> spicy` (or sorting strictly `breezy < medium < sharp < spicy < master` with smaller grid first!) eliminates every surprise spike.
3. **No `easy` Opener on `arcade/manifest.json`:**
   - Currently `p.01..p.04` are all `medium` and `p.05` (`clockwork-jumble`) is the sole `easy` entry. Once `gc-05-pocket-ledger` (`5×5 breezy`) and `lg-05-west-wing` (`7×7 breezy`) move to Board `#1` (plus an optional `easy` opener for `a01`), Arcade I opens smoothly from Page 1 onward!
   - *(Save-safety note for Sprint 5: When reordering `boards[]` in Arcade I or Golden Thread, preserve `board.id` lookup in `hydrate*State` so existing mid-board saves re-index cleanly rather than resetting players!)*

### E. Arcade II (`public/puzzles/arcade2/manifest.json` — 9 Pages, 116 Boards) — 8/9 TEXTBOOK MONOTONIC, 2 SMALL POLISH ITEMS

1. **`seeds.ts` & Live `public/puzzles/arcade2/*.json` Per-Board Ramp Audit:**
   - **8/9 Engines (`100%` Monotonic Perfection — Zero Grid Spikes!):**
     * `a06-brass-filigree` (`12`): `4× E (4×4) -> 4× M (5×5) -> 4× S (6×6)` ✅
     * `a08-brass-kakuro` (`12`): `4× E (4×4) -> 4× M (5×5) -> 4× S (6×6)` ✅
     * `a09-lantern-tents` (`12`): `4× E (5×5) -> 4× M (6×6) -> 4× S (7×7)` ✅
     * `a10-clockwork-skyscrapers` (`12`): `4× E (4×4) -> 4× M (5×5) -> 4× S (5×5)` ✅ *(see `docs/SPRINT5_ARCADE2_ONRAMP_REVIEW.md` for intra-tier Easy clue-density polish)*
     * `a11-starlight-battle` (`12`): `4× E (6×6) -> 4× M (8×8) -> 4× S (9×9)` ✅
     * `a12-clockwork-tectonic` (`12`): `4× E (5×5) -> 4× M (6×6) -> 4× S (7×7)` ✅
     * `a13-brass-hitori` (`12`): `4× E (5×5) -> 4× M (6×6) -> 4× S (7×7)` ✅
     * `a14-brass-nurikabe` (`12`): `4× E (5×5) -> 4× M (6×6) -> 4× S (7×7)` ✅
   - **1/9 Non-Monotonic (`a07-golden-thread`, `20` boards):**
     * Live order: `E, E, E, M, M, M, S, S | E, M, M, S | E, E, M, M, M, M, S, S` (`mono=False` due to 3-pack concatenation: 8 + 4 + 8).
     * **Sprint 5 fix:** Sort `GOLDEN_THREAD_SEED_BOARDS` (and compiled `a07-golden-thread.json`) strictly `6× easy -> 9× medium -> 5× spicy`!
2. **Manifest Badge vs. Board `#1` Payload Alignment (`7/9` diffs):**
   - `arcade2/manifest.json` labels `p.01` `brass-filigree` (`medium`), `p.03` `brass-kakuro` (`medium`), `p.05` `clockwork-skyscrapers` (`medium`), `p.06` `starlight-battle` (`spicy`), `p.07` `clockwork-tectonic` (`medium`), `p.08` `brass-hitori` (`medium`), and `p.09` `brass-nurikabe` (`spicy`) based on *genre ceiling*, even though all 9 Board `#1` payloads are `difficulty: "easy"`.
   - **Recommended Sprint 5 choice:** Either (1) keep `p.01 a06-brass-filigree` as `easy` (so Arcade II opens `easy` on `4×4` Slitherlink warm-up!) while leaving mid/late genre complexity badges (`medium` / `spicy`) intentional, OR (2) surface the active board's live badge (`Easy · #1/12` -> `Medium · #5/12` -> `Spicy · #9/12`) so manifest & live board never appear contradictory.

### F. Volume 4 (`public/puzzles/vol4/` — Pre-Staged, No `manifest.json` Yet)

- **Audit Findings:**
  1. `public/puzzles/vol4/manifest.json` does not exist yet (ready to generate in Sprint 5).
  2. **13 of 14** compiled JSONs lack a `difficulty` property; only `v4-p10-cross-wordle.json` defines `difficulty: "medium"` with `boards: ["medium", "sharp"]` (`"sharp"` should normalize to `"spicy"` or `"medium"`).
  3. **Duplicate `p03` file slot:** Both `v4-p03-clockwork-bridges.json` and `v4-p03-dot-to-dot-locomotive.json` sit in `public/puzzles/vol4/` — assign distinct sequential page numbers when authoring `vol4/manifest.json`.
- **Recommended Canonical Vol. 4 Ramp (Warm `easy` Opener, Zero Consecutive `spicy`):**
  1. `p.01` `v4-p01-mini-crossword` (`easy`)
  2. `p.02` `v4-p02-whats-wrong` (`medium`)
  3. `p.03` `v4-p03-dot-to-dot-locomotive` (`easy`)
  4. `p.04` `v4-p04-nonogram` (`medium`)
  5. `p.05` `v4-p05-wordle` (`easy`)
  6. `p.06` `v4-p03-clockwork-bridges` -> re-slot `v4-p06` (`medium`)
  7. `p.07` `v4-p06-connections` (`spicy`)
  8. `p.08` `v4-p08-word-search` (`easy` — breather!)
  9. `p.09` `v4-p09-lantern-gallery` (`medium`)
  10. `p.10` `v4-p07-murdle` (`spicy`)
  11. `p.11` `v4-p10-cross-wordle` (`medium`)
  12. `p.12` `v4-p11-classic-crossword` (`medium`)
  13. `p.13` `v4-p12-clockwork-jumble` (`easy`) / `v4-p13-rebus` (`medium`)

---

## 3. Sprint 5 Action Checklist (Zero-Risk Execution Order)

1. **Sort Arcade I (`a01..a05`) & Golden Thread (`a07`) board pools monotonically** (`easy/breezy -> medium -> sharp -> spicy -> master`, smaller grid before larger grid), with `board.id` hydration safety so existing saves never misalign.
2. **Add an automated Vitest ramp guard (`tests/puzzles/difficulty-ramp.test.ts`)** asserting:
   - Every live `manifest.json` starts on `easy` (or an explicitly allow-listed warm-up), has zero invalid difficulty tokens outside `easy | medium | spicy`, and avoids accidental `spicy -> spicy` streaks on new volumes (`vol4+`).
   - Every multi-board Arcade I & Arcade II pool is monotonically non-decreasing in both difficulty tier AND grid area (`rows * cols`).
3. **Flip `vol2/manifest.json` `p.01` (`v2-p01-spot-diff`, 7 targets) and `arcade2/manifest.json` `p.01` (`a06-brass-filigree`, 4×4 easy opener) to `easy`** so every live shelf opens on a welcoming `easy` first page.
4. **Emit `public/puzzles/vol4/manifest.json`** using the smooth ramp in Section 2F and stamp canonical `easy | medium | spicy` fields onto all Vol. 4 payloads.
