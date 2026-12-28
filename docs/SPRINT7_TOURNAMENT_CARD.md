# THE GRAND MINIATURE — 8-Game Original Tournament Playtest Card & Release Copy

> **Purpose:** Crisp player-facing tournament scorecard for the **8 `"★ Only Here"` Original Puzzles** plus drop-in HTML `<meta>`, cover, and changelog templates for the Issue No. 06 & Books of Puzzles release.

---

## 1. The 8-Original "★ Only Here" Tournament Roster

| # | Game | Slug | Category | Elevator Pitch (`<= 70c`) | Core Tactile Verb | Viral 64-Board Book Hook |
| :-: | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | **Twin-Press** | `twin-press` | Logic | Carve one stamp that prints twice rotated to match the proof. | Tap & Carve | Instant spatial "Aha!" when dark double-struck squares unlock both halves of the stamp at once. |
| 2 | **Brass Tension** | `brass-tension` | Logic | Press numbered pins in exact sequence as live gauges shift. | Read & Press | Every tap ripples across a whole row and column—turning a tiny plate into a tense sequence riddle. |
| 3 | **Self-Count** | `self-count` | Logic | Fill a wall-free grid where every digit counts itself truthfully. | Deduce & Fill | Zero walls or extra rules—pure self-referential pattern logic that makes every solved cell feel clever. |
| 4 | **Leap-Spell** | `leap-spell` | Word | Jump letter pegs like solitaire until one final peg spells a word. | Select & Leap | Blends peg solitaire's tactile snap with a Wordle-style reveal—built for 60-second daily share cards. |
| 5 | **Bit-Cascade** | `bit-cascade` | Logic | Plant two or three seed 1s to spark a wave lighting Gold Targets. | Drop & Cascade | Watching a single well-placed seed ripple across a matrix without tripping Red Guards is pure dopamine. |
| 6 | **Sum-Twin** | `sum-twin` | Word | Type one top word so A=1..Z=26 sums auto-spell a second word below. | Type & Balance | Impossible keys dim live while bottom letters calculate themselves—effortless magic on a phone thumb pad. |
| 7 | **Stride-Sort** | `stride-sort` | Logic | Leap-swap any numbered tile by its exact value to sort the tray. | Tap & Vault | One-tap acrobatic leaps with tight Par Gold Seals make "one more try to beat Par" irresistible. |
| 8 | **Ortho-Twins** | `ortho-twins` | Logic | Steer two coupled walkers locked 90° apart onto twin pedestals. | Step & Align | Pinning one walker on a courtyard wall to realign its twin creates instant, memorable choreography moments. |

### Quick Playtest Scorecard (Mobile-First Evaluation)

Rate each candidate from `1` to `10` after playing Boards `#1–#3` cold on a phone:
- **5-Second Grasp:** Did the core rule click on the very first move without re-reading?
- **Thumb Joy:** Does tapping feel crisp, immediate, and rewarding on a `390×844` screen?
- **64-Board Pull:** Would you happily open a dedicated 64-board hardcover Book of this game tomorrow morning?

---

## 2. Release HTML `<meta>` Descriptions, Cover & Changelog Templates

> **Substitution Tokens:** Replace `[K]` with the number of promoted `★ Only Here` Original Books, `[TOTAL_BOOKS]` with `36 + K`, `[ORIG_PUZZLES]` with `64 × K`, `[TOTAL_PUZZLES]` with `2,084 + 64 × K`, `[TOTAL_MEDALS]` with `123 + 3 × K`, and `[WINNERS]` with the promoted book titles. (Upon promotion, the preview Prototype Lab retires so only polished 64-board Flagship Originals ship front-and-center.)

### A. Drop-In `index.html` `<meta>` & Open Graph Tags

**Parameterized Template (`<= 160c` when filled):**
```html
<meta name="description" content="The Grand Miniature: Issue No. 06, 36 Classic Puzzle Books, and [K] Original Books — [TOTAL_PUZZLES]+ handcrafted word, logic, and visual puzzles." />
<meta property="og:title" content="The Grand Miniature — Illustrated Puzzle Anthology & Books of Puzzles" />
<meta property="og:description" content="Explore Issue No. 06 (The Sunken Lighthouse Library) plus [TOTAL_BOOKS] Puzzle Books, [K] ★ Only Here Originals, and an engraved Collector's Trophy Cabinet." />
```

**Ready-to-Paste Presets (Zero-Math Copy/Paste, `64` Boards per Flagship Original):**
- **`K = 2` Promoted Originals (`38` Books · `2,212+` Puzzles · `129` Medals):**
  ```html
  <meta name="description" content="The Grand Miniature: Issue No. 06, 36 Classic Puzzle Books, and 2 Original Books — 2,212+ handcrafted word, logic, and visual puzzles." />
  ```
- **`K = 3` Promoted Originals (`39` Books · `2,276+` Puzzles · `132` Medals):**
  ```html
  <meta name="description" content="The Grand Miniature: Issue No. 06, 36 Classic Puzzle Books, and 3 Original Books — 2,276+ handcrafted word, logic, and visual puzzles." />
  ```
- **`K = 4` Promoted Originals (`40` Books · `2,340+` Puzzles · `135` Medals):**
  ```html
  <meta name="description" content="The Grand Miniature: Issue No. 06, 36 Classic Puzzle Books, and 4 Original Books — 2,340+ handcrafted word, logic, and visual puzzles." />
  ```
- **`K = 8` All Eight Promoted (`44` Books · `2,596+` Puzzles · `147` Medals):**
  ```html
  <meta name="description" content="The Grand Miniature: Issue No. 06, 36 Classic Puzzle Books, and 8 Original Books — 2,596+ handcrafted word, logic, and visual puzzles." />
  ```

### B. Cover & Library Shelf Spotlight Copy

- **Main Library Subtitle (`<= 78c`):**
  `36 Classic Puzzle Books + [K] ★ Only Here Originals — [TOTAL_PUZZLES]+ puzzles.`
- **Spotlight Shelf Header:**
  `★ Only Here — Original Puzzles`
- **Spotlight Shelf Subtitle (`71c`):**
  `Brand-new tactile puzzles invented exclusively for The Grand Miniature.`
- **Issue No. 06 Cover Strip (`68c`):**
  `Issue No. 06 · The Sunken Lighthouse Library — Twelve illustrated pages.`

### C. Player-Facing Release Notes / Changelog Template

```markdown
## What's New in The Grand Miniature

- **Issue No. 06 — The Sunken Lighthouse Library:** Twelve brand-new illustrated puzzle pages set beneath a glass Fresnel cupola, complete with Hidden Pictures, Spot the Difference, Stained-Glass Coloring, Dot-to-Dot, and a fresh Back-Cover Vault.
- **Books of Puzzles Library (`[TOTAL_BOOKS]` Books · `[TOTAL_PUZZLES]+` Puzzles):** Browse every game by clear, everyday titles across **All · Word · Logic · Visual · Originals**, including separate **Maze** and **Zip** books.
- **★ Only Here — `[K]` Brand-New Original Books (`+[ORIG_PUZZLES]` Puzzles):** Introducing full 64-board flagship editions of **[WINNERS]**, invented exclusively for The Grand Miniature with crisp visual rules and spoiler-free share cards.
- **The Collector's Trophy Cabinet (`[TOTAL_MEDALS]` Engraved Medals):** Earn Bronze, Silver, and Gold plaques across every puzzle discipline and grand collection milestone, climbing from Apprentice Collector to Grand Archivist.
- **Spoiler-Free Clean Headers:** Every board title and subtitle across the entire anthology has been polished for clear, distraction-free play on mobile and desktop.
```
