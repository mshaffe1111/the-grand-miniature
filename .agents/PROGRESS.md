# CLASSIC PUZZLES — PROGRESS & HANDOFF LOG

## Current Status
- **Active Brand & Milestone:** ***THE GRAND MINIATURE — Issue No. 1: Inside the Brass Pocket Watch*** (Sprint 2 AAA Craft & Mechanics Reboot — preparing atomic flip to `sprint-2-grand-miniature-0.2.0`).
- **Real-Time Test Machine URL:** `http://127.0.0.1:4173` (Vite dev live server running via `task-221`; currently holding `0.1.0/0.1.1` until Hero Suite #3 + UI/Mechanic fixes land for atomic `sprint-2-grand-miniature-0.2.0` manifest flip).
- **Approved Visual North Star:** `.agents/skills/studio-taste-training/GOLDEN_BENCHMARK_COVER.png` (`public/assets/art/vol1-cover.webp`, `1536x2048`, `367.7 KB`, Red-Team UNCONDITIONAL PASS).
- **Completed Issue No. 1 Hero Suites (Gate T Certified + PM Visually Verified):**
  - **Cover:** *Inside the Brass Pocket Watch* (`vol1-cover.webp`, 14.79:1 AAA sky contrast).
  - **Hero Suite #1 (Page 2):** *Rush Hour Inside the Grand Piano* (`grand-piano-whats-wrong.webp`, `1536x2048`, 8 dead-center calibrated slapstick gags, 0 text/slop).
  - **Hero Suite #2 (Page 3):** *The Clockwork Sun-Moth* (`moth-ink.png`, `moth-region-map.png`, `moth-underlay.webp`, 38 Cubic-Bezier dots, 57 Alphonse Mucha x Tiffany stained-glass panes, `minRad=23.02px`, 0 misassigned colors).
  - **All 8 Logic/Text Packs Certified:** `p01` Mini Crossword, `p04` Grand Pocket Watch 8x8 Nonogram, `p05` Wordle (`5,707` words), `p06` Watchmaker's Apron Word Search, `p08` Connections (Latin 4x4), `p09` Rebus, `p10` Missing Golden Gear Murdle (`1/36`), `p11` Classic 7x7 Crossword.
- **Active Team Dispatch (5/5 Active, ZERO Idle — Enforced by `stop_gate.py`):**
  1. **Puzzle Writer Director (`5403972e-35b6-48bb-bd01-724918a7dd88`):** Just finished `[MV-01]` & `content/shared/how-to-play-copy.json` (all 20 guides + Issue 1 menu subtitles); now writing `content/vol1/living-world-wit.json` (Ringmaster bolt quips, Piano gag punchlines, Connections red-herring taunts, Murdle suspect voices) + Replay Bank #2.
  2. **UI Director (`dceb3527-125e-4a39-a918-4c1cb2df6415`):** Rebuilding Cover Title Screen, Illustrated AAA `TocSheet.tsx` Menu, on-demand `?` `HowToPlaySheet.tsx`, interactive `CHIME` `KeepsakeDrawer.tsx`, killing 80%-blank PC right page, fixing `[EXT-01/03/05/07]` & `SOLVED!` vs Dog-Ear overlap.
  3. **Puzzle Mechanic Director (`fc287a5b-83af-4109-a04e-aad45c6c62cc`):** Fixing all External Playtester Pass 1-4 P0/P1 defects (Nonogram dead `Erase` + larger cells + brass/emerald tiles; Dot-to-Dot 2-stage reset & `50%` gate + persistent swatch tray; Wordle `Clear Page` & Round 2 fake win + colorblind glyphs; Mini Crossword `Check Mistakes`; Art Viewport `+`/`-`/`1x` buttons + wheel-zoom banner fix).
  4. **Python Solver, Audio & Art Director (`d0e3b144-68a0-4b64-84e7-00b2e38a3efa`):** Painting Hero Suite #3 (*Don't Drop the Ringmaster!* 7-stage `1600x1200` WebP over Coral Octopus, Stages 0-1 cleared, Stage 2+ in flight) + upgrading 5 high-freq foley cues to 5 round-robin variants each.
  5. **Red-Team Technical Auditor (`17808228-06f9-477b-bf5b-9eb320f7345c`):** Adding Pass 4 permanent Playwright regression assertions & standing ready to certify Hero Suite #3 + integrated `sprint-2-grand-miniature-0.2.0` across all 4 viewports.

## Locked Decisions
1. **Brand & World:** ***THE GRAND MINIATURE — Issue No. 1: Inside the Brass Pocket Watch*** (collectible illustrated puzzle book wrapper housing elevated AAA bespoke puzzle experiences — *Professor Layton x Storyteller x Monument Valley x 51 Worldwide Games*).
2. **Viewport Priority:** 1. Mobile Portrait (`390x844` / `360x660`) -> 2. Mobile Landscape (`844x390`) -> 3. PC (`1280x800+`).
3. **Studio Taste Law (`.agents/skills/studio-taste-training/SKILL.md`):** Zero stock clip-art, zero bubbles/blocks/blotches, zero procedural Canvas/`ImageDraw` characters, Ultra-HD Retina art, and passing the Screenshot Test against `GOLDEN_BENCHMARK_COVER.png`.
4. **External Independent QA (`add8600c-4497-4ec2-badc-d17a735eb59d`):** Strictly outside the team, reports to User; black-box handoff ONLY after 100% Red-Team green + PM visual verification.
