# Sprint 5 Casual-Adult On-Ramp & Difficulty-Curve Review — Arcade Vol. 2 (Games `#27–#35`)

**Author:** Puzzle Mechanic Director (Blue Team)  
**Audit Mode:** 100% Read-Only (Sprint 4 Gold Freeze compliant — zero modifications to `src/`, `tests/`, `public/`, or `vite.config.ts`).  
**North Star:** *NYT Mon–Tue* casual-adult sweet spot on Boards `#1–#2` (friendly grid size, unmistakable 10-second first deduction, zero opening brick walls) ramping smoothly into `#3–#4` Easy graduation and `#5+` Medium/Spicy mastery.

---

## Executive Verdict Across All 9 Brand-New Classics (`a06..a14`)

- **5 of 9 games ALREADY ship an A+ casual-adult Board `#1`:** Brass Filigree (`#27`), Golden Thread (`#28`), Brass Kakuro (`#29`), Lantern Tents (`#30`), and Brass Hitori (`#34`), plus Brass Nurikabe (`#35`) has a strong `#1` with a gentle `#2/#3` swap opportunity.
- **4 surgical Easy-tier reorders queued for Sprint 5** eliminate sneaky early friction — led by **Clockwork Skyscrapers (`#31`)**, **Clockwork Tectonic (`#33`)**, **Starlight Battle (`#32`)**, and **Brass Nurikabe (`#35`)** (plus minor `#3/#4` polish on Brass Filigree & `#2/#4` polish on Lantern Tents).
- **Zero opening brick walls found in Sprint 4 Gold Master:** Every single one of the 9 games already opens on its smallest grid (`4×4`, `5×5`, `6×6 1-star`, or `6×8` familiar coffee theme) — these Sprint 5 reorders simply elevate good on-ramps to *unforgettable* 10-second "Aha!" openings.

---

## Per-Game Boards `#1–#4` Quantitative Audit & Sprint 5 Reorder Recommendations

| # | Game (`public/puzzles/arcade2/`) | Board `#1`–`#4` Metrics (Easy Tier) | On-Ramp Verdict | Sprint 5 Reorder Suggestion |
| :-: | :--- | :--- | :---: | :--- |
| **27** | **Brass Filigree** (`a06`) | `#1 bf-01` `4×4` (`0s=1, 3s=1, corner3=1`)<br>`#2 bf-02` `4×4` (`0s=2, 3s=0`)<br>`#3 bf-03` `4×4` (`0s=0, 3s=0`)<br>`#4 bf-09` `4×4` (`0s=3, 3s=1`) | **A-** (`#1` great; `#3` lacks any `0`/`3` anchor while `#4` has four!) | Swap **`#4 bf-09` -> `#3`** and **`#3 bf-03` -> `#4`** (graduating to no-`0`/no-`3` right before `5×5` `#5`). |
| **28** | **Golden Thread** (`a07`) | `#1 gt-01` *Morning Coffee Bar* (`CAFFEINE` — `ESPRESSO/LATTE/MOCHA`)<br>`#2 gt-02` *Clockmaker's Bench* (`TIMEPIECE`)<br>`#3 gt-03` *Harbor Lights* (`SEAFARING`)<br>`#4 gt-04` *Jazz Club Night* (`SAXOPHONE`, Medium) | **A+** (`#1` is an instant couch-play hit!) | **Keep order as-is.** *(Side note for Content Director: `#3 gt-03-harbor-lights` uses theme word `BEACON` — optional Sprint 5 word swap if strict zero-`beacon` extends to nautical grid words.)* |
| **29** | **Brass Kakuro** (`a08`) | `#1 bk-01` `4×4` (`8` open, `2` forced unique runs)<br>`#2 bk-02` `4×4` (`9` open, `2` forced runs)<br>`#3 bk-03` `4×4` (`8` open, `2` forced runs)<br>`#4 bk-09` `4×4` (`8` open, `2` forced runs) | **A+** (All four `4×4` boards have balanced unique sums before `5×5` `#5`) | **Keep order as-is.** |
| **30** | **Lantern Tents** (`a09`) | `#1 lt-01` `5×5` (`5` trees, `1` zero-row + `1` zero-col)<br>`#2 lt-02` `5×5` (`5` trees, `0` zero-rows + `1` zero-col)<br>`#3 lt-03` `5×5` (`5` trees, `1` zero-row + `1` zero-col)<br>`#4 lt-09` `5×5` (`5` trees, `0` zero-rows + `3` zero-cols!) | **A** (`#1` teaches zero-row/col grass clearing immediately) | Optional Sprint 5 polish: swap **`#4 lt-09` (`3` zero-cols) -> `#2`**, nudging `#2 lt-02` to `#4`. |
| **31** | **Clockwork Skyscrapers** (`a10`) | `#1 cs-01` `4×4` (`8` clues: `2` ones, **`0` fours**)<br>`#2 cs-02` `4×4` (`7` clues: **`0` ones, `0` fours!**)<br>`#3 cs-03` `4×4` (`7` clues: `2` ones, `0` fours)<br>`#4 cs-09` `4×4` (`9` clues: **`3` ones + `1` four!**) | **B- (BIGGEST SPRINT 5 WIN!)** `#4` teaches BOTH core deductions (`1` = tallest front tower AND `4` = `1-2-3-4` staircase!), while `#2` has zero `1`s or `4`s! | **Promote `#4 cs-09-lantern-row` -> `#1`** (`9` clues, `3×` `1`, `1×` `4`), **`cs-01` -> `#2`**, **`cs-03` -> `#3`**, **`cs-02` -> `#4`** (indirect deduction capstone before `5×5` `#5`!). |
| **32** | **Starlight Battle** (`a11`) | `#1 sb-01` `6×6` 1-star (`minReg=2`, `1` tiny reg)<br>`#2 sb-02` `6×6` 1-star (**`minReg=4`, `0` tiny regs!**)<br>`#3 sb-09` `6×6` 1-star (`minReg=2`, `1` tiny reg)<br>`#4 sb-10` `6×6` 1-star (`minReg=2`, **`2` tiny regs `[2, 3]`!**) | **B+** (`#1` solid, but `#2` jumps straight to `minReg=4` while `#3` & `#4` are gentler!) | Reorder Easy tier: **`#4 sb-10` -> `#1`** (`[2, 3]` twin footholds), **`sb-01` -> `#2`**, **`sb-09` -> `#3`**, **`sb-02` -> `#4`** (`minReg=4` bridge into `8×8 2-star` `#5`). |
| **33** | **Clockwork Tectonic** (`a12`) | `#1 ct-01` `5×5` (**`4/25` givens = `16%`**, `1` 2-cell)<br>`#2 ct-02` `5×5` (**`6/25` givens = `24%`**, `1` 2-cell)<br>`#3 ct-03` `5×5` (**`7/25` givens = `28%`**, `0` 2-cell)<br>`#4 ct-09` `5×5` (`6/25` givens = `24%`, `1` 2-cell) | **B (HIGH-VALUE SWAP!)** `#1` actually has the *fewest* givens in the entire Easy tier (`16%` vs `24–28%` on `#2/#3`)! | **Promote `#2 ct-02` (`24%` givens + 2-cell) -> `#1`**, **`#3 ct-03` (`28%`) -> `#2`**, **`#4 ct-09` -> `#3`**, **`#1 ct-01` (`16%`) -> `#4`** right before `6×6` `#5`! |
| **34** | **Brass Hitori** (`a13`) | `#1 bh-01` `5×5` (`7` shades, **`10` adj pairs**, `2` sandwiches)<br>`#2 bh-02` `5×5` (`6` shades, `5` pairs, `4` sandwiches)<br>`#3 bh-03` `5×5` (`8` shades, `7` pairs, `6` sandwiches)<br>`#4 bh-09` `5×5` (`7` shades, `4` pairs, `6` sandwiches) | **A+** (`#1` gives 10 immediate adjacent-pair footholds!) | **Keep order as-is.** |
| **35** | **Brass Nurikabe** (`a14`) | `#1 bn-01` `5×5` (`4` islands, `1` one-island, `1` forced sep)<br>`#2 bn-02` `5×5` (`4` islands, **`0` one-islands, `0` forced seps**, `max=5`)<br>`#3 bn-03` `5×5` (`5` islands, **`1` one-island, `1` forced sep, `max=3`**)<br>`#4 bn-09` `5×5` (`4` islands, `0` one-islands, `max=5`) | **B+** (`#1` great, but `#3` is clearly gentler than `#2`!) | Swap **`#3 bn-03-lantern-shoals` -> `#2`** and **`#2 bn-02-tidal-ledger` -> `#3`** so the first two boards both reinforce `1`-island framing & forced separation before `max=5` boards! |

---

## Save-Compatibility Tradeoff Note for Sprint 5 Reordering
- Because `localStorage` currently stores numeric `replayIndex` (`0..11`), reordering existing Boards `#1–#4` after live players have an in-progress save on Board `#1` could map an old `replayIndex: 0` onto a newly promoted board (`hydrate*State` resets cleanly on grid mismatch, or preserves only if same dimensions).
- **Recommended Sprint 5 Mitigation:** Add an optional `boardId?: string` field alongside `replayIndex` in Sprint 5 save envelopes (`hydrate` resolves by `boardId` first when present, falling back to `replayIndex`), OR apply the Easy-tier reorder in the Sprint 5 launch commit before broad Arcade Vol. 2 player progression accumulates. Either way, every existing unit test & `pool[0].id !== pool[1].id` invariant stays 100% deterministic.
