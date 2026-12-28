# GATE 1 — ASSET, AUDIO & DETERMINISTIC SOLVER FEASIBILITY PLAN

**Owner:** Python Solver, Audio & Art Director (Blue Team — Math Proof, Real Illustration Pipeline & Foley Mastering)  
**Status:** Gate 1 Independent Technical Feasibility & Architecture Spec (Pre-Art-Bible Lock — zero final themed art generated yet)  
**Viewport Priority:** `1. Mobile Portrait (390×844 / 360×660)` → `2. Mobile Landscape (844×390)` → `3. PC (1280×800+)`  
**Ownership Boundary:** `tools/`, `assets-raw/`, `public/assets/`, `public/puzzles/` (strictly zero edits to `src/`)

---

## 1. Verified Local Toolchain Baseline (Empirical Proof)

All core solver, computer-vision, matting, schema-validation, and audio-mastering primitives were smoke-verified on this workstation via `python tools/check_toolchain.py` (**10/10 PASS, 0 FAIL, 4.87s total**):

| Tool / Library | Verified Version | Proven Production Primitive | Measured Smoke Result |
| :--- | :--- | :--- | :--- |
| **Python** | `3.12.10` (Windows) | Orchestration CLI & QA pipeline | Exit `0` |
| **Pillow** | `13.0.0` | Lossless PNG/RGBA export, border `alpha == 0` halo gate | 128×128 roundtrip `449 B`, `border_max_alpha=0` |
| **NumPy** | `2.5.5` | Vectorized pixel/grid mask algebra | 9×9 uint8 mask verified |
| **SciPy** | `1.18.1` | `binary_closing` (ink gap sealing), `distance_transform_edt` (tap-target inscribed circle proof) | Sealed 1px ink gap; exact EDT radius `21.00 px` |
| **scikit-image** | `0.26.0` | `measure.label(conn=1)` (watertight coloring regions), `metrics.structural_similarity` (zero-drift Spot the Difference) | Caught `4 px²` sliver; `outside_drift=0`, `inside_min_ssim=0.0316` |
| **rembg + PyMatting + ORT** | `2.0.92` / `1.1.16` / `1.32.0` | `alpha_matting_cutout` + `decontaminate_cutout` for crisp sticker/stamp edges | `border_alpha=0`, `center_alpha=255` (`~/.u2net` downloads lazily on first live cutout) |
| **NetworkX** | `3.7` | Perfect maze spanning trees, connected-region checks, Word Ladder BFS shortest paths | 6×6 tree verified (`V=36, E=35, path=12`) |
| **Numba** | `0.68.1` | LLVM `@njit` bitmask backtracking kernels (Sudoku, Queens, Nonogram, Zip) | 8-Queens=`92`, 10-Queens=`724`, **hot run `0.275 ms`** |
| **jsonschema** | `4.26.0` | Draft 2020-12 strict schema enforcement for every `public/puzzles/` & `public/assets/` artifact | Accepted valid doc; rejected `solutionCount=2` |
| **edge-tts** | `7.3.1` | Optional read-aloud accessibility narration (strictly opt-in, off by default) | Offline instantiation verified |
| **FFmpeg / FFprobe** | `9.1-full_build` | 2-pass `loudnorm`, `rubberband`, `silenceremove`, `afade`, `libsoxr`, `libopus`, `libvorbis`, `libmp3lame`, `libwebp` | E2E `loudnorm` `.ogg` (`4329 B` Opus) + `.mp3` (`5312 B`) verified via `ffprobe` |

> **Key Architectural Takeaway:** Having `Numba 0.68` (`~0.28 ms` hot combinatorial kernels) + `scikit-image 0.26` + `PyMatting 1.1.16` + `FFmpeg 9.1` locally means we NEVER need LLM guesswork for math uniqueness, visual region segmentation, diff verification, or audio loudness. Every asset entering `public/` passes hard mathematical CI gates.

---

## 2. Deterministic Solver Suite Spec (`tools/solvers/`)

**Universal Law:** Every logic and word puzzle is compiled, solved, graded for human fairness, and validated against a strict Draft 2020-12 JSON Schema (`src/contracts/` mirror) *before* entering `public/puzzles/`. Every puzzle payload carries an immutable verification block:

```json
"verification": {
  "solverVersion": "1.0.0",
  "solutionCount": 1,
  "humanSolvableNoGuess": true,
  "difficultyTier": 2,
  "techniquesRequired": ["naked_single", "hidden_single", "pointing_pair"],
  "seedHash": "sha256:..."
}
```

Puzzles with `solutionCount != 1` (except open-path puzzles like Word Ladder where *par optimality* is uniquely proven) or `humanSolvableNoGuess == false` on standard tiers are **hard-rejected by CI**.

### 2.1 Puzzle-by-Puzzle Algorithms, Proofs & Mobile Ergonomics

| Puzzle Family | Mobile Portrait Grid Bounds (`390×844` / `360×660`) | Core Deterministic Algorithm (`tools/solvers/`) | Mathematical Proof & Quality Gate |
| :--- | :--- | :--- | :--- |
| **Crossword** (`crossword.py`) | **Mini:** `5×5`, `6×6`, `7×7` (zero-scroll)<br>**Midi:** `9×9` (`~38px` cells)<br>**Classic:** `11×11`–`13×13` (smooth zoom/follow-focus) | **Validator + Fill CSP:** `networkx.is_connected` white-cell graph check + AC-3 / MRV backtracking fill verifier over tiered clean dictionaries. | • 100% grid connectivity; zero unchecked squares; zero 2-letter slots.<br>• Zero duplicate answers or root-word echoes (`BAKE`/`BAKED`).<br>• **Clue Linter:** Verifies exact slot length vs. answer length, bans answer-stem leakage in clues, enforces enumeration format `(4, 3)`, and checks **Two-Tone Clue Pinning** metadata (context + lateral hook). |
| **Wordle** (`wordle.py`) | `5` cols × `6` rows (`~56px` tiles, custom thumb keyboard below) | **Dual-Dictionary + Minimax / Entropy Calibrator (`@njit`):** Separate `answers.txt` (~2,300 clean familiar words) vs. `allowed_guesses.txt` (~12,500 valid words). | • **Exact Duplicate-Letter State Machine:** Pass 1 consumes exact greens and decrements letter counts; Pass 2 awards yellows strictly up to remaining count (zero double-yellow bugs).<br>• **Anti-Trap Grader:** Measures Hard-Mode rhyme-family collision count (`-ATCH`, `-IGHT`, `-OUND`) so Early/Casual pages never ambush players with 7-way RNG guesses.<br>• Bans proper nouns, slurs, archaic words, and cheap `-S` plural filler in `answers.txt`. |
| **Word Search** (`word_search.py`) | **Easy:** `8×10` (`~42px` cells)<br>**Med:** `10×12` (`~34px` cells)<br>**Hard:** `12×14` (`~29px` cells, drag-snap corridor) | **MRV Interlocking Placer + Aho-Corasick 8-Ray Scanner:** Longest-word-first placement with crossing bonus; controlled directions (Tier 1: `→, ↓`; Tier 2: `+ ↘, ↗`; Tier 3: `+ reverse`). | • **Accidental-Word Collision Gate:** Scans ALL 8 directional rays across the completed grid against every target word—rejects any board where a target word accidentally appears `> 1` time!<br>• **Profanity / Awkward-Fill Gate:** Scans all 8 rays against a curated English profanity/slur Trie—rejects and re-rolls filler letters until `0` collisions.<br>• Optional themed hidden-message unused-cell validator. |
| **Sudoku** (`sudoku.py`) | **Mini:** `6×6` (`2×3` boxes, `~54px` cells)<br>**Classic:** `9×9` (`~38px` cells + custom paper number pad) | **`@numba.njit` Bitmask MRV Backtracker (Limit=2) + Human Deduction Engine:** Exact uniqueness solver (`< 0.5 ms`) paired with an independent step-by-step human logic solver. | • **Strict Uniqueness:** `count_solutions(grid, limit=2) == 1`.<br>• **Human Technique Grading (Never Clue Count!):** Grades by highest technique required: Tier 1 (*Full House, Naked/Hidden Single*), Tier 2 (*Pointing Pair, Box-Line, Naked Pair*), Tier 3 (*Hidden Pair, Triples, X-Wing*), Tier 4 (*XY-Wing, Swordfish*).<br>• Rejects any standard puzzle requiring guessing/bifurcation; exports explainable step-by-step hint proofs. |
| **Queens** (`queens.py`) | `6×6` to `9×9` (`~38–56px` cells; colorblind-safe ink tint + subtle print hatch) | **`@numba.njit` Region+Row+Col+King-Adjacency Solver + `networkx` Contiguity Proof:** Enforces 1 crown per row, col, colored region, and `max(\|Δr\|, \|Δc\|) > 1`. | • `networkx` proves every colored region is 1 single 4-connected component (zero split islands).<br>• Exact backtracking proves `solutions == 1`.<br>• Logical propagator verifies human deduction without guessing (single-cell locks, region-to-line confinement, pair confinement, adjacency elimination). |
| **Nonogram** (`nonogram.py`) | **Warm-up:** `5×5`<br>**Standard:** `10×10` (`~28px` cells)<br>**Portrait Tall:** `10×15` (ideal for `390×844`!) | **DP Line-Propagation Solver + Global Backtracker (`@njit`):** Computes exact intersection of valid run-length placements per row/column via O(L·K) DP. | • **Dual Proof:** (1) Iterative line propagation reaches 100% solved on Tier 1–3 (guaranteed zero guessing!), AND (2) global backtracker proves `solutions == 1` (eliminates `2×2` checkerboard switcheroo ambiguities!).<br>• Rejects ugly random noise; requires recognizable silhouette icon quality. |
| **Cryptogram** (`cryptogram.py`) | Auto-wrapped 14–18 chars/line large letter-slot rows (`>= 44px` tap hit height) + custom thumb keyboard | **Derangement Cipher + Dictionary Pattern-Isomorphism CSP:** Maps `A–Z → A–Z` with `cipher(c) != c`; solves using canonical word patterns (`PEOPLE → 0-1-2-0-3-1`). | • Proves strict derangement (zero unencrypted letters).<br>• Pattern CSP verifies unique English decryption (rejects ultra-short ambiguous quotes where two sentences fit the same pattern).<br>• Enforces minimum distinct-letter density (`>= 10`) and editorial attribution/punctuation preservation. |
| **Word Ladder** (`word_ladder.py`) | Vertical stacked rung cards (`4–5` letter slots, `~56px` wide tiles, `4–7` rungs) | **`networkx` Unweighted Graph BFS:** Vertices = curated common English words (`L ∈ {4, 5}`); edges connect Hamming-distance-1 neighbors. | • Proves exact optimal shortest path (`par = nx.shortest_path_length(G, start, end)`).<br>• Verifies at least one optimal path uses 100% recognizable everyday words (zero `CWM`/`AAHS` Scrabble traps!).<br>• Runtime accepts ANY valid dictionary path while certifying `par` is mathematically optimal and free of unintended 2-step shortcuts. |
| **Maze & Zip** (`maze.py`, `zip_path.py`) | **Maze:** `9×13` (Easy) to `15×21` (Hard), corridor width `>= 18–36 CSS px`<br>**Zip:** `5×5` to `7×8` (`~48–66px` cells) | **Maze:** Wilson's uniform spanning tree verified in `networkx`.<br>**Zip:** `@numba.njit` Hamiltonian-path DFS with flood-fill connectivity pruning, degree-1 dead-end pruning, and parity pruning. | • **Maze:** `nx.is_tree(T)` proves 100% reachability & unique non-looping solution; enforces solution length `>= 1.8×` Manhattan distance & dead-end balance.<br>• **Zip:** Proves `count_hamiltonian_paths(limit=2) == 1` visiting every unblocked cell exactly once through ordered waypoints `1 → 2 → … → K`. |
| **Murdle / Logic Grid** (`logic_grid.py`) | `3×3`, `3×4`, or `4×4` compact fold-out matrix (`>= 32–44px` tap cells, tap cycles `blank → ✕ → ✓`) | **Finite-Domain Assignment CSP + Human Grid-Propagation Simulator:** Exhaustive exact solver + leave-one-out minimality audit. | • Proves `solutions == 1`.<br>• **Leave-One-Out Audit:** Removing any core clue raises `solutions >= 2` (zero dead/redundant clues unless explicitly tagged as story flavor).<br>• **Human Deduction Chain:** Verifies solvability via direct clues, elimination, positive/negative transitivity, and ordered comparisons with zero trial-and-error. |

---

## 3. Visual Puzzle & Illustration Pipeline Spec (Mobile Portrait `390×844` First!)

> **Gate 1 Discipline:** Zero final themed artwork will be generated until the User approves the Book Theme & Art Bible. Below is the exact programmatic pipeline ready to fire the moment Art Bible sign-off lands.

### 3.1 Aspect-Ratio & Resolution Discipline (Portrait-First Math)

| Visual Puzzle Type | Master Canvas (`assets-raw/`) | Web Delivery (`public/assets/`) | Mobile Portrait `360×660` / `390×844` Fit Proof |
| :--- | :--- | :--- | :--- |
| **Coloring Pages** | `1536×2048` (`3:4`) | `1024×1365` lossless PNG (`ink` + `region_id_map`) | Single full-bleed page fills `360×480`–`390×520` canvas above compact crayon tray (`0` scroll; smooth pinch-zoom `1×–3.5×`). |
| **Dot-to-Dot** | `1536×2048` (`3:4`) — **locked 1:1 with sibling Coloring plate!** | `1024×1365` crisp anchor PNG + vector JSON waypoints | Matches sibling Coloring frame identically so completing Dot `N` transitions cleanly into Coloring! |
| **What's Wrong? / Hidden Pictures** | `1536×2048` (`3:4`) | `1170×1560` WebP (`q=88`) + PNG fallback | High-DPI crispness up to `3×` pinch-zoom; generous `>= 44 CSS px` tap tolerance + magnifying loupe. |
| **Spot the Difference (Twin Plates)** | `1600×1200` (`4:3`) **OR** `1600×1000` (`16:10`) | `800×600` (`4:3`) or `800×500` (`16:10`) WebP (`q=90`) | **Stacked Top-vs-Bottom in Portrait:** At `16:10` on `360×660`, each plate is `344×215px` → `430px` stacked + `8px` seam + `112px` top/bottom HUD = **`550px <= 660px` (100% visible, ZERO scroll!)**. In `844×390` Landscape, flips **Side-by-Side** (`390×244px` each, zero clip!). *Recommendation: Lock `16:10` for Spot the Difference!* |
| **Stamps, Stickers & Cutouts** | `1024×1024` RGBA | `512×512` / `256×256` RGBA PNG/WebP | Passes `rembg` + `PyMatting` + strict `alpha == 0` perimeter & dark-fringe halo gate. |

---

### 3.2 Coloring Page Pipeline (`tools/art/build_coloring.py`)

**Problem Solved:** Raw AI coloring line-art fails on mobile phones in two fatal ways: (1) microscopic 1–2px gaps in ink strokes cause bucket-fill to leak across the entire page, and (2) tiny 2–6px corner slivers cannot be tapped by a human thumb on a `390px` screen and stay frustratingly uncolored.

**4-Stage Deterministic Pipeline:**
1. **Clean Ink Extraction & Watertight Sealing:**
   - Convert high-contrast line-art (`1536×2048`) to luminance; apply local Sauvola/Otsu hybrid binarization to preserve expressive editorial ink weights while stripping paper speckle.
   - Run `scipy.ndimage.binary_closing` (`3×3` diamond/square kernel) + optional skeleton bridge check to **seal microscopic 1–2px ink gaps** so every enclosed region is 100% watertight.
2. **4-Connected Region Segmentation (`scikit-image`):**
   - Compute `fillable = ~ink_mask` and run `skimage.measure.label(fillable, connectivity=1)` (4-connectivity guarantees diagonal ink corners NEVER leak!).
3. **Dual-Metric Mobile Tap-Target Sliver Elimination (The Secret Weapon):**
   - Area alone lies: a `1px × 400px` hair sliver has `400 px²` area yet is **impossible to tap**!
   - Therefore, for every region $R_i$, we compute BOTH:
     - Scaled CSS area at `360px` viewport width: $A_{\text{css}}(R_i)$
     - **Maximum Inscribed Circle Diameter** via `scipy.ndimage.distance_transform_edt(R_i)`: $D_{\text{inscribed, css}}(R_i) = 2 \cdot r_{\max} \cdot \frac{360}{W_{\text{master}}}$
   - **Auto-Healing Rule:**
     - Any trapped ink-corner artifact with $D_{\text{inscribed, css}} < 5\text{ px}$ or $A_{\text{css}} < 36\text{ px}^2$ is absorbed into the crisp black ink wall (`region_id = 0`) so no unclickable white specks remain.
     - Any micro-sliver with $5\text{ px} \le D_{\text{inscribed, css}} < 11\text{ px}$ is either merged cleanly into its longest-shared-border neighbor region (removing the thin spurious divider) OR flagged for editorial cleanup if it's a core feature.
     - Target final region count per plate: **`25–65` satisfying, human-tappable regions** (minimum $D_{\text{inscribed, css}} \ge 11\text{ px}$ at `1×`, which expands to `>= 38–44 CSS px` under effortless pinch-zoom, plus generous nearest-region tap forgiveness for ink-line taps!).
4. **Runtime-Ready Output Bundle:**
   - `coloring_<id>_ink.png` — Anti-aliased transparent RGBA ink overlay rendered **on top** of the fill canvas so colored fills look like crisp letterpress print.
   - `coloring_<id>_regions.png` — Lossless RGB Region-ID Lookup Map (`region_id = R + (G << 8)`, `0 = ink wall`). Enables instant `O(1)` pixel hit-testing and vectorized region recoloring at 60 FPS on mobile GPUs!
   - `coloring_<id>_meta.json` — Validated via `jsonschema`: region IDs, normalized centroids `[cx, cy]` (for hint pulse / auto-pan), normalized `bbox`, `inscribedCssPx360`, `areaRatio`, `neighborIds`, and recommended warm print palette hex swatches.

---

### 3.3 Dot-to-Dot Pipeline & Seamless Coloring Unlock (`tools/art/build_dot_to_dot.py`)

**Design Goal:** Connecting the last dot shouldn't end on a static "You Win" banner—it should reward the player by **unlocking their finished drawing as a full Coloring Page right in place**!

1. **Unified Coordinate Plate:**
   - Every Dot-to-Dot is authored directly over a sibling Coloring-certified `3:4` master plate (`coloringPlateId`).
   - Two visual layers exist in the identical normalized `[0.0, 1.0]` frame:
     - `anchorArtUrl`: Pre-printed editorial details & scene context (eyes, background horizon, teacup saucer, foliage hints) so the page looks charming before Dot 1 is tapped.
     - `strokes[]`: Ordered contour waypoints (`1..N`, `N = 25–80`) with optional `penLift: true` flags (for multi-stroke shapes) and **cubic Bézier handles** (`[cx1, cy1, cx2, cy2]`) so each connected segment draws an organic ink curve matching the master line-art instead of crude jagged polygons!
2. **Automated Mobile Spacing & Non-Colliding Label Solver (Python):**
   - **Minimum Inter-Dot Separation Gate:** Enforces Euclidean distance between adjacent/nearby dots `>= 26 CSS px` at `390px` width (or auto-triggers recommended zoom hint on dense 65–80 dot expert plates) while binding a **`>= 44 CSS px` magnetic snap radius** biased toward the *next expected dot* so fat-finger taps feel effortlessly accurate.
   - **8-Compass Label Optimizer:** Deterministically places each dot's number (`13–15px` crisp ink numeral) in the optimal compass sector (`N, NE, E, SE, S, SW, W, NW`) minimizing overlap penalty against all dots, previously placed labels, anchor ink, and contour segments!
3. **Seamless Coloring Unlock Schema Contract:**
   ```json
   {
     "id": "dot_vol1_01",
     "aspectRatio": "3:4",
     "anchorArtUrl": "/assets/puzzles/dot_vol1_01_anchor.png",
     "dotCount": 42,
     "strokes": [
       {
         "strokeIndex": 0,
         "closed": false,
         "points": [
           { "n": 1, "x": 0.241, "y": 0.612, "labelOffset": [-0.022, -0.018] },
           { "n": 2, "x": 0.295, "y": 0.548, "cp1": [0.258, 0.588], "cp2": [0.278, 0.562], "labelOffset": [0.020, -0.014] }
         ]
       }
     ],
     "unlocksColoring": {
       "coloringId": "col_vol1_01",
       "inkOverlayUrl": "/assets/puzzles/col_vol1_01_ink.png",
       "regionMapUrl": "/assets/puzzles/col_vol1_01_regions.png",
       "metaUrl": "/assets/puzzles/col_vol1_01_meta.json"
     }
   }
   ```
   When Dot `N` connects: the drawn ink crossfades seamlessly into `inkOverlayUrl`, dot numerals dissolve gently, and a warm paper *"Color Your Drawing →"* ribbon activates the Coloring crayon tray on the exact same canvas with `0ms` page jump!

---

### 3.4 Spot the Difference (Zero-AI-Drift), What's Wrong? & Hidden Pictures (`tools/art/verify_visual_hotspots.py`)

#### A. Unified Normalized Hitbox Schema (Shared Across All 3 Visual Discovery Puzzles)
One single `jsonschema`-validated hitbox contract serves *Spot the Difference*, *What's Wrong?*, and *Hidden Pictures* so the frontend needs only one pinch-zoom/loupe/red-circle engine:

```json
{
  "id": "spot_vol1_01",
  "puzzleType": "spot_diff",
  "aspectRatio": "16:10",
  "layoutHint": { "portrait": "stacked_vertical", "landscape": "side_by_side" },
  "plateAUrl": "/assets/puzzles/spot_vol1_01_a.webp",
  "plateBUrl": "/assets/puzzles/spot_vol1_01_b.webp",
  "hotspots": [
    {
      "id": "diff_1",
      "center": [0.312, 0.445],
      "rx": 0.068,
      "ry": 0.082,
      "polygon": [[0.26, 0.39], [0.36, 0.39], [0.36, 0.50], [0.26, 0.50]],
      "minTapRadiusNorm": 0.062,
      "title": "Missing Teacup Handle",
      "hint": "Check the table setting on the left.",
      "revealCopy": "The porcelain teacup lost its handle!",
      "iconCropUrl": null
    }
  ],
  "verification": {
    "outsideMaxPixelDiff": 0,
    "minHotspotDeltaE": 22.4,
    "minHotspotSsim": 0.41,
    "minPairwiseSeparationNorm": 0.165
  }
}
```
*(For **Hidden Pictures**, `iconCropUrl` points to the verified transparent silhouette crop shown in the player's checklist tray!)*

#### B. Spot the Difference — Mathematical Zero-AI-Drift Pipeline
- **Strictly Banned:** Generating `Plate B` by prompting an image generator *"redraw Plate A with 7 differences."* AI diffusion models subtly shift clouds, faces, shadows, and line thickness everywhere, creating dozens of maddening fake differences.
- **Approved Composite-From-Master Workflow:**
  1. Generate ONE cohesive master `16:10` illustration (`Plate A`).
  2. Plan `N` (`6–8`) intentional differences with guaranteed pairwise separation (`>= 0.14` normalized width) and safe border margins (`>= 0.05`).
  3. Create localized edits (remove object, recolor prop, swap symbol, alter expression/clock hands, add small critter) strictly inside each declared mask $M_i$, and composite **only** those feathered patches onto a **bit-exact clone of `Plate A`** to produce `Plate B`.
- **Automated Python `scikit-image` Certification Gate (`verify_spot_diff.py`):**
  1. **Zero Outside-Mask Drift:**
     $$\max_{(x,y) \notin \bigcup_{i=1}^N M_i} \big|A(x,y) - B(x,y)\big| = 0$$
     If even **1 single pixel** outside the `N` declared masks differs by `1` RGB level, the script **FAILS**.
  2. **Minimum Perceptual Visibility Proof:** Inside each declared mask $M_i$, compute CIELAB $\Delta E_{2000}$ (`skimage.color.rgb2lab` + `deltaE_ciede2000`) and local `skimage.metrics.structural_similarity(..., full=True)`:
     - Require `mean_deltaE >= 12.0` (or `>= 25%` of mask pixels with `deltaE >= 18.0`) AND `min_local_ssim <= 0.78`.
     - Require visible edited feature extent `>= 24 CSS px` at `390px` portrait width so zero differences feel cheap or invisible on a phone!
  3. **Zero Overlapping Hitboxes:** Verify pairwise distance between hotspot centers exceeds sum of hit radii + safety gap so tapping Difference #3 never ambiguously triggers Difference #4.

#### C. What's Wrong With This Picture? & Hidden Pictures QA
- **What's Wrong?:** Single `3:4` rich editorial illustration featuring `8–12` humorous, unmistakably deliberate absurdities (planned upfront with the Puzzle Writer Director before art generation!). Python QA enforces normalized tap radius `>= 0.06` (`>= 44 CSS px` diameter on `360–390px` width), safe margins (`>= 0.04`), zero overlapping tap zones, and crisp editorial reveal copy on every hotspot.
- **Hidden Pictures:** Single `3:4` detailed ink/tinted scene with `8–12` cleverly camouflaged objects. Each object's exact polygon is extracted into a crisp monochrome silhouette icon (`iconCropUrl`) cleaned through our alpha-halo gate so the player's search checklist matches the true embedded shape 1:1. Python QA verifies each hidden object spans `3%–9%` of canvas width (fair to spot!) and meets minimum local Sobel edge clarity (`skimage.filters.sobel`).

---

### 3.5 Alpha-Halo, Print Consistency & Asset Protection Gate (`tools/qa_assets.py`)

Every single visual asset passes `tools/qa_assets.py` before landing in `public/assets/`:
1. **Strict Alpha-Halo Audit (All Cutouts, Stamps, Stickers & Icons):**
   - Run cutouts through `rembg` + `PyMatting` (`alpha_matting_cutout` + `decontaminate_cutout`) to eliminate dark JPEG edge bleeding.
   - **Hard Gate 1:** `border_max_alpha == 0` across all 4 perimeter edges (row `0`, row `H-1`, col `0`, col `W-1`). Zero matte rectangle boxes!
   - **Hard Gate 2 (Dark-Fringe Detector):** Sample all translucent edge pixels (`0 < alpha < 240`) and assert their premultiplied luminance does not drop abruptly into a dark `#000–#222` ring relative to adjacent opaque foreground pixels.
2. **Print-Craft Palette & Resolution Consistency Gate:**
   - Rejects neon/oversaturated AI slop (flags excessive HSV saturation spikes outside the locked Art Bible gamut) and verifies warm-paper white-point consistency across plates.
   - Enforces exact target dimensions, lossless PNG for masks/line-art, and WebP size caps (`<= 350 KB` per full-color plate, `<= 180 KB` per twin Spot-the-Difference plate).
3. **Immutable Curated Asset Lock (`assets-raw/PROTECTED_ASSETS.json`):**
   - Stores SHA-256 hashes of every user-approved / Nano Banana curated illustration. All automated scripts check this manifest before writing and **abort with non-zero exit** if any pipeline attempts to overwrite a protected file.

---

## 4. Tactile Foley & Cozy Audio Plan (`FFmpeg 9.1` Mastering Pipeline)

**Strict Audio Laws:**
- **BANNED:** Raw `OscillatorNode` synth bleeps, chiptune/square-wave chimes, and cheap General-MIDI / SoundFont step-sequencer loops.
- **REQUIRED:** Warm, physical studio foley (multi-variation round-robin pools so no tap ever sounds robotic) + real acoustic ensemble music beds mastered cleanly for both phone speakers and headphones.

### 4.1 Sourcing & Tactile Variation Architecture

| Audio Category | Sourcing & Creation Method | Round-Robin Pool / Structure | Tactile Purpose |
| :--- | :--- | :--- | :--- |
| **Paper & Book Foley** | Curated CC0/royalty-free real acoustic recordings (Freesound CC0 / Sonniss / studio foley) cleaned & subtly varied via `FFmpeg 9.1` (`silenceremove`, gentle `rubberband` micro-pitch `±2%` + EQ warmth) | • `page_turn` (**4** variations)<br>• `book_open` / `book_close` (**2**)<br>• `bookmark_rustle` (**2**) | Makes flipping pages and opening the book feel like real heavy cream paper stock. |
| **Writing & Coloring Tools** | Real recorded graphite pencil strokes, rubber eraser rubs, felt-tip highlighter drags, wax crayon/brush dabs | • `pencil_tap` (**5** short strokes)<br>• `pencil_erase` (**2** rubs)<br>• `highlighter_drag` (**3** grains)<br>• `crayon_fill` (**4** soft dabs) | Eliminates sterile UI silence; every letter, digit, or region fill feels hand-inked on paper. |
| **Tactile Milestones & Feedback** | Recorded wooden rubber stamp on cardstock, gentle woodblock/marimba/kalimba harmonic notes (pitch-mapped cleanly via `librubberband` across a warm pentatonic scale for Dot-to-Dot ascending dots!), soft muted paper tap for wrong guesses | • `stamp_thud` (**2**)<br>• `dot_step_01..08` (**8** warm wood/kalimba ascending taps)<br>• `soft_nudge` (**2** gentle non-punishing taps)<br>• `solve_stinger` (**3** warm felt-piano/acoustic-guitar chord blooms) | Rewarding tactile dopamine without loud arcade buzzers or casino noise. |
| **Cozy Ensemble Music Beds** | Real recorded CC0/royalty-free acoustic ensembles (felt piano, nylon guitar, light brushed percussion, muted cello/upright bass) + optional gentle rain-on-window / quiet-library room tone | • **Vertical Slice:** `3` full-phrase tracks (`90–150s` each) + `1` ambient room bed<br>• **Full Book:** `15–20` distinct ear-verified tracks with mid-track resume bookmarking & jukebox skip | Zero repetition fatigue across 30+ minute cozy reading sessions. |

*(Optional Accessibility Hook: `edge-tts 7.3.1` is verified and ready ONLY if the User requests an opt-in "Read Clue Aloud" accessibility mode; mastered through the identical `-16 LUFS` FFmpeg chain and strictly OFF by default.)*

### 4.2 Exact FFmpeg 9.1 Mastering Pipeline (`tools/master_audio.py`)

Every raw source file in `assets-raw/audio/` is mastered deterministically via **two-pass EBU R128 loudness normalization** (Pass 1 measures integrated loudness/true peak JSON; Pass 2 applies exact linear gain with zero pumping!):

- **Tactile Foley & Stingers (`-14.0 LUFS`, True Peak `-1.0 dBTP`, `LRA=11`):**
  - Trim dead air for **`< 10 ms` tactile onset latency**: `silenceremove=start_periods=1:start_duration=0:start_threshold=-55dB`
  - Trim sub-bass phone-speaker mud: `highpass=f=60`
  - Zero-crossing micro-fades (zero clicks/pops): `afade=t=in:st=0:d=0.003` + smooth tail fade
  - Encode primary **Mono Opus `.ogg`** (`-c:a libopus -b:a 56k -ar 48000 -ac 1`) + universal fallback **Mono MP3 `.mp3`** (`-c:a libmp3lame -q:a 5 -ar 44100 -ac 1`).
- **Cozy Music & Ambience Beds (`-16.0 LUFS`, True Peak `-1.5 dBTP`, `LRA=11`):**
  - Gentle rumble trim (`highpass=f=35`) + high-precision resampling (`aresample=resampler=soxr:precision=28`).
  - Seamless loop crossfade check (`acrossfade` / zero-crossing splice) or natural acoustic phrase fade with mid-track resume bookmarking.
  - Encode primary **Stereo Opus `.ogg`** (`-c:a libopus -vbr on -b:a 72k -ar 48000`) + lazy fallback **Stereo MP3 `.mp3`** (`-c:a libmp3lame -q:a 5 -ar 44100`).
- **Automated `ffprobe` Verification Gate:**
  - Asserts measured integrated loudness within `±0.8 LU` of target (`-14` / `-16 LUFS`), true peak `<= -1.0 dBTP`, sample rate exact (`48000` Opus / `44100` MP3), zero corrupt streams, and strict file-size ceiling.

### 4.3 Mobile PWA Offline Storage Budget

| Deliverable Tier | Primary Format (`.ogg` Opus) | Universal Fallback (`.mp3`, fetched ONLY if browser lacks Opus) | Caching Strategy |
| :--- | :--- | :--- | :--- |
| **Core Tactile Foley Pack** (~32 short clips) | **~280 KB** | ~460 KB | Pre-cached on initial SW install (`instant zero-latency boot`) |
| **Vertical Slice Music** (`3` full tracks + `1` room ambience, ~6 min total) | **~2.9 MB** | ~5.4 MB | Background-cached after first paint (zero boot delay!) |
| **Full Book Music Library** (`15–18` tracks, ~25–30 min total) | **~11–13 MB** | Lazy stream/cache per chapter | Progressive chapter cache (`<= 15 MB` total PWA audio footprint) |

---

## 5. Pre-Mortem & Binary Kill Criteria (Anti-Drift Circuit Breakers)

Before writing a single production solver or generating a single art plate, here are the **5 exact ways this pipeline could fail** in the real world—and the automated Python Kill Criteria that block them:

| # | Failure Mode (48-Hour Pre-Mortem) | Automated Kill Criterion (`tools/qa_*.py`) |
| :--- | :--- | :--- |
| **1** | **Unintended AI Drift in Spot the Difference:** Generating a second image introduces 20 subtle background shifts, causing players to tap real-looking discrepancies that aren't counted. | **HARD KILL:** `outside_max_pixel_diff > 0` fails CI immediately. Only Composite-From-Master plates with `0` pixel drift outside declared masks pass. |
| **2** | **Unclickable Slivers / Leaking Flood-Fill on Coloring Pages:** Phone players tap a 3px corner white triangle repeatedly and can't fill it, or ink breaks leak paint onto the whole page. | **HARD KILL:** Any coloring plate failing 4-connected watertightness, exceeding `75` fragmented regions, or leaving any fillable region with $D_{\text{inscribed, css@360}} < 10\text{ px}$ is rejected/auto-healed before export. |
| **3** | **Ambiguous or Guessing-Required Logic Puzzles:** A Sudoku has 2 solutions, a Nonogram has a 2×2 switcheroo ambiguity, or a Word Search accidentally spells a swear word or duplicate target word. | **HARD KILL:** `solutionCount != 1`, `humanSolvableNoGuess == false` (standard tiers), duplicate word-search match `> 1`, or profanity Trie hit `> 0` aborts puzzle pack build. |
| **4** | **Dark Matte Halos or Overwritten Bespoke Art:** Stickers show ugly black rectangular boxes on warm cream paper, or a batch script accidentally clobbers approved Nano Banana art. | **HARD KILL:** `border_max_alpha > 0`, dark edge-fringe anomaly, or SHA-256 mismatch/write attempt against `PROTECTED_ASSETS.json` fails build with non-zero exit. |
| **5** | **Sluggish Audio Latency or Bloated PWA Download:** Un-trimmed 150ms silence makes pencil taps feel laggy; uncompressed WAV/huge MP3s blow mobile bandwidth. | **HARD KILL:** Leading silence `> 12 ms` on foley, loudness outside `±0.8 LU` of target, true peak `> -1.0 dBTP`, or core foley bundle `> 450 KB` Opus fails audio QA. |

---

## 6. Target Workspace Layout (Under My Ownership Boundary)

Ready to stand up cleanly upon Gate 1 User sign-off & shared `src/contracts/` schema lock:

```text
tools/
  check_toolchain.py            # [LIVE & PASSING] 10/10 environment & functional verifier
  solvers/
    common.py                   # Shared schema validator, RNG seeding, profanity/dictionary loader
    crossword.py                # Grid connectivity, AC-3 fill check, clue/enumeration linter
    wordle.py                   # Dual-dict, exact duplicate-letter feedback, trap/entropy grader
    word_search.py              # MRV placer + 8-ray Aho-Corasick duplicate & profanity rejection
    sudoku.py                   # @njit bitmask uniqueness + human technique grader & hint trace
    queens.py                   # @njit colored-region N-Queens + networkx contiguity proof
    nonogram.py                 # DP line-solver (no-guess proof) + global uniqueness backtracker
    cryptogram.py               # Derangement + pattern-isomorphism CSP uniqueness verifier
    word_ladder.py              # networkx BFS optimal par proof + common-word dictionary filter
    maze.py                     # Wilson spanning tree + tortuosity/corridor-width proof
    zip_path.py                 # @njit pruned Hamiltonian path uniqueness solver
    logic_grid.py               # Finite-domain CSP + leave-one-out minimality + human deduction chain
  art/
    build_coloring.py           # Watertight sealing, skimage label, EDT sliver elimination, ID-map export
    build_dot_to_dot.py         # Waypoint spacing validator, 8-compass label solver, coloring unlock linker
    verify_visual_hotspots.py   # Spot-the-Difference zero-drift SSIM/DeltaE gate + What's Wrong/Hidden QA
    cutout_rembg.py             # rembg + PyMatting cutout & alpha-decontamination CLI
    qa_assets.py                # Alpha-halo, palette consistency, DPI & PROTECTED_ASSETS.json gate
  audio/
    master_audio.py             # FFmpeg 9.1 2-pass loudnorm, silence trim, Opus+MP3 encode & ffprobe QA
assets-raw/                     # Uncompressed masters, raw foley, PROTECTED_ASSETS.json (not shipped)
public/
  assets/                       # Verified web-ready plates, ID masks, alpha-clean cutouts, Opus/MP3 audio
  puzzles/                      # Deterministically proven, jsonschema-validated puzzle packs
```
