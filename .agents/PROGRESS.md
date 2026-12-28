# CLASSIC PUZZLES — PROGRESS & HANDOFF LOG

## Current Status
- **Active Brand & Milestone:** ***THE GRAND MINIATURE*** — Sprint 2 (`sprint-2-0.2.0`, Issue No. 1: 13 pages) **CERTIFIED & LIVE ON GITHUB PAGES** (`https://mshaffe1111.github.io/the-grand-miniature/`). **Sprint 3 (`sprint-3-0.3.0`, ALL 26 PUZZLE KINDS ACROSS 3 VOLUMES — 31 LIVE PAGES / 60+ BOARDS)** 95% complete and staging atomic `library.json` flip!
- **Real-Time Test Machine URL:** `http://127.0.0.1:4173` (Vite dev live server running via `task-221`).
- **Live Public GitHub Pages:** `https://mshaffe1111.github.io/the-grand-miniature/` (repo: `https://github.com/mshaffe1111/the-grand-miniature`).
- **Approved Visual Benchmarks:** `.agents/skills/studio-taste-training/GOLDEN_BENCHMARK_COVER.png` and `GOLDEN_BENCHMARK_MOTH.png`.

## Completed & Certified
- **Volume 1 (*Inside the Brass Pocket Watch* — 13 Pages):** All 13 pages live, Red-Team `UNCONDITIONAL GO`, 13/13 cohesive golden-age tabletop gallery cards, Adult Coloring Book Studio (4-connected `Lines On`, Wax Crayon, Prismacolor Pencil, Watercolor Wash, Paper Smudger, Colorless Blender, Touch Loupe, `Save Print`), full-bleed open-sky *Nautilus Brass Airship* (`60` zones, `0.0000%` voids), Adult 10-Absurdity *Grand Piano*, Two-Picture *Watchmaker's Observatory Desk* (`SSIM = 1.0000`).
- **Volume 2 (*The Ship-in-a-Bottle Archipelago* — 13 Pages):** `public/puzzles/vol2/manifest.json` 100% solver-certified (`validate_pack.py` PASS, `14.80:1` cover contrast, `SSIM=1.0000` Drydock Spot Diff, Gate T 10/10 Coral Reef Hidden Pictures, 6×6 & 9×9 Sudoku, 6×6 & 7×7 Queens, Cryptogram, Codeword, Word Ladder, Letter Wheel 5 hives/181 words, Maze, Zip, full-bleed *Ernst Haeckel* Clockwork Glass Jellyfish coloring `0.0000%` voids, 13/13 tabletop thumbnails).
- **Bonus Volume (*The Watchmaker's Brass Arcade* — 5 Games × 8 Proven Boards = 40 Boards):** `public/puzzles/arcade/manifest.json` 100% solver-certified (`solve_brass_arcade.py` 40/40 unique, `15.06:1` trilogy cover parity, 5/5 tabletop thumbnails): Clockwork Bridges (#21), Gilded Calcudoku (#22), Lantern Gallery (#23), Brass Cross-Wordle (#24), Clockwork Jumble (#25).
- **Mobile 4G Chunk Splitting:** `vite.config.ts` `manualChunks` reduced main bundle `-65.7%` (`382.57 kB`, `0` Vite warnings, `DIST_ROOT_LEAKS=0`), 3-Volume Switcher verified across all 4 viewports (`360×660`, `390×844`, `844×390`, `1280×800`).

## Active Team Dispatch (5/5 Active, ZERO Idle)
1. **Puzzle Writer Director (`5403972e-35b6-48bb-bd01-724918a7dd88`):** Finishing `content/shared/curated-playlists.json` (8 cross-volume 26-game playlists) + Vol 2 Codeword/Cryptogram/Word Ladder replay depth.
2. **UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`):** Building Sprint 4 Cross-Volume Curated Folios & Genre Picker, 4–6 volume scroll-snap bookshelf scaling, and parchment scrollbars (`[P2-POLISH-SCROLLBAR]`).
3. **Puzzle Mechanic Director (`fc287a5b-83af-4109-a04e-aad45c6c62cc`):** Finishing Round 11 fixes (`[P0-BLOCKER-P11-SOFTLOCK]` on `p.01`/`p.11`, `[P1-MAJOR-P07-CALLIT]` `⌫` + bolt count, `[P1-MAJOR-P08-PIN-SYM]` tier glyphs + Pin-lock, Round 10 `MurdleView`/`WordSearchView` fixes, 2 Murdle test syncs) + 8-board multi-board switchers across Brass Arcade & Vol 2.
4. **Python Solver, Audio & Art Director (`d0e3b144-68a0-4b64-84e7-00b2e38a3efa`):** Cleaning `[P12-PRETINT-01]` blank Nautilus ink plate + building Sprint 4 Volume 3 (*The Brass Gramophone Conservatory*) Ultra-HD art, cover, non-window coloring plate, and solver-verified packs.
5. **Red-Team Technical Auditor (`17808228-06f9-477b-bf5b-9eb320f7345c`):** Completing Sprint 3 Wave 2 audit + staging `tests/e2e/sprint3.spec.ts` across all 4 viewports for Sprint 3 `UNCONDITIONAL GO` certification.

## External Independent QA (`add8600c-4497-4ec2-badc-d17a735eb59d`)
- Strictly outside the team, reports directly to User. Currently running Round 12; receives clean black-box Sprint 3 handoff immediately upon Red-Team certification + GitHub Pages publish of `sprint-3-0.3.0`.
