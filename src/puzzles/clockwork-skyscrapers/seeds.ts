/**
 * Game #31: Clockwork Skyscrapers (Tower Sightlines) — Mathematically Proven Unique Seed Bank
 *
 * All 12 boards (4x 4x4 Breezy, 4x 5x5 Medium, 4x 5x5 Spicy) are solver-certified
 * to have EXACTLY ONE valid Latin-square tower arrangement (solutionCount === 1)
 * matching every brass spyglass sightline clue on all 4 edges.
 */

export type SpyglassClue = number | null;

export interface ClockworkSkyscrapersBoard {
  id: string;
  difficulty: 'easy' | 'medium' | 'spicy';
  title: string;
  subtitle: string;
  /** 4 (4x4) or 5 (5x5) */
  size: 4 | 5;
  top: SpyglassClue[];
  bottom: SpyglassClue[];
  left: SpyglassClue[];
  right: SpyglassClue[];
  solution: number[][];
  revealToast?: string;
}

export interface ClockworkSkyscrapersData extends ClockworkSkyscrapersBoard {
  kind?: 'clockwork-skyscrapers';
  boards?: ClockworkSkyscrapersBoard[];
}

export const CLOCKWORK_SKYSCRAPERS_SEED_BOARDS: readonly ClockworkSkyscrapersBoard[] = [
  {
    "id": "cs-01-belfry-row",
    "difficulty": "easy",
    "title": "Belfry Row",
    "subtitle": "Breezy 4×4 skyline—place the tallest 4-spires first behind every '1' spyglass.",
    "size": 4,
    "top": [
      3,
      2,
      null,
      2
    ],
    "bottom": [
      null,
      null,
      2,
      null
    ],
    "left": [
      null,
      null,
      1,
      3
    ],
    "right": [
      null,
      3,
      null,
      1
    ],
    "solution": [
      [
        1,
        2,
        4,
        3
      ],
      [
        3,
        4,
        2,
        1
      ],
      [
        4,
        3,
        1,
        2
      ],
      [
        2,
        1,
        3,
        4
      ]
    ],
    "revealToast": "Four brass belfries standing tall—every horizon line clear!"
  },
  {
    "id": "cs-02-clocktower-quad",
    "difficulty": "easy",
    "title": "Clocktower Quad",
    "subtitle": "Heights 1–4 once per avenue—use each '4' spyglass to lock a rising staircase.",
    "size": 4,
    "top": [
      null,
      null,
      2,
      null
    ],
    "bottom": [
      null,
      3,
      2,
      null
    ],
    "left": [
      2,
      null,
      null,
      null
    ],
    "right": [
      2,
      2,
      3,
      null
    ],
    "solution": [
      [
        1,
        4,
        2,
        3
      ],
      [
        3,
        2,
        4,
        1
      ],
      [
        4,
        3,
        1,
        2
      ],
      [
        2,
        1,
        3,
        4
      ]
    ],
    "revealToast": "Clocktower Quad aligned—every brass vane catches the noon sun!"
  },
  {
    "id": "cs-03-brass-skyline",
    "difficulty": "easy",
    "title": "The Brass Skyline",
    "subtitle": "Trim clues around the courtyard—cross-check opposing spyglasses to pin corners.",
    "size": 4,
    "top": [
      1,
      null,
      2,
      null
    ],
    "bottom": [
      null,
      2,
      null,
      null
    ],
    "left": [
      1,
      2,
      null,
      null
    ],
    "right": [
      3,
      null,
      3,
      null
    ],
    "solution": [
      [
        4,
        3,
        1,
        2
      ],
      [
        2,
        1,
        4,
        3
      ],
      [
        3,
        4,
        2,
        1
      ],
      [
        1,
        2,
        3,
        4
      ]
    ],
    "revealToast": "Horizon spotless—not a single spire out of line!"
  },
  {
    "id": "cs-09-lantern-row",
    "difficulty": "easy",
    "title": "Lantern Row",
    "subtitle": "Breezy 4×4 skyline—plant 4-towers next to every 1-spyglass first.",
    "size": 4,
    "top": [
      1,
      null,
      null,
      3
    ],
    "bottom": [
      4,
      2,
      2,
      1
    ],
    "left": [
      1,
      2,
      null,
      null
    ],
    "right": [
      null,
      2,
      null,
      null
    ],
    "solution": [
      [
        4,
        1,
        3,
        2
      ],
      [
        3,
        2,
        4,
        1
      ],
      [
        2,
        4,
        1,
        3
      ],
      [
        1,
        3,
        2,
        4
      ]
    ],
    "revealToast": "Lantern Row aligned—all four brass tiers gleaming!"
  },
  {
    "id": "cs-04-observatory-spires",
    "difficulty": "medium",
    "title": "Observatory Spires",
    "subtitle": "Classic 5×5 avenue—heights 1 to 5 rise without repeating in any lane.",
    "size": 5,
    "top": [
      3,
      null,
      3,
      null,
      1
    ],
    "bottom": [
      null,
      3,
      2,
      2,
      2
    ],
    "left": [
      4,
      null,
      3,
      3,
      null
    ],
    "right": [
      1,
      null,
      2,
      null,
      null
    ],
    "solution": [
      [
        1,
        3,
        2,
        4,
        5
      ],
      [
        4,
        5,
        1,
        3,
        2
      ],
      [
        3,
        2,
        4,
        5,
        1
      ],
      [
        2,
        4,
        5,
        1,
        3
      ],
      [
        5,
        1,
        3,
        2,
        4
      ]
    ],
    "revealToast": "Observatory skyline calibrated—all five tower tiers verified!"
  },
  {
    "id": "cs-05-guildhall-towers",
    "difficulty": "medium",
    "title": "Guildhall Towers",
    "subtitle": "Balance 1–5 across every sightline—watch where the grand 5-spire must hide.",
    "size": 5,
    "top": [
      2,
      3,
      2,
      null,
      null
    ],
    "bottom": [
      null,
      2,
      3,
      null,
      3
    ],
    "left": [
      4,
      1,
      2,
      null,
      null
    ],
    "right": [
      null,
      null,
      2,
      4,
      null
    ],
    "solution": [
      [
        1,
        3,
        2,
        4,
        5
      ],
      [
        5,
        4,
        1,
        2,
        3
      ],
      [
        3,
        2,
        5,
        1,
        4
      ],
      [
        2,
        5,
        4,
        3,
        1
      ],
      [
        4,
        1,
        3,
        5,
        2
      ]
    ],
    "revealToast": "Guildhall bell-towers raised to exact brass specification!"
  },
  {
    "id": "cs-06-chronometer-peaks",
    "difficulty": "medium",
    "title": "Chronometer Peaks",
    "subtitle": "Opposing edge spyglasses squeeze each middle spire into its sole slot.",
    "size": 5,
    "top": [
      4,
      null,
      3,
      2,
      3
    ],
    "bottom": [
      null,
      2,
      2,
      3,
      2
    ],
    "left": [
      null,
      3,
      3,
      null,
      null
    ],
    "right": [
      null,
      null,
      1,
      null,
      null
    ],
    "solution": [
      [
        2,
        5,
        3,
        4,
        1
      ],
      [
        1,
        3,
        2,
        5,
        4
      ],
      [
        3,
        2,
        4,
        1,
        5
      ],
      [
        4,
        1,
        5,
        3,
        2
      ],
      [
        5,
        4,
        1,
        2,
        3
      ]
    ],
    "revealToast": "Every chronometer spire leveled—zero sightline clashes!"
  },
  {
    "id": "cs-10-foundry-spires",
    "difficulty": "medium",
    "title": "Foundry Spires",
    "subtitle": "Medium 5×5 district—cross-reference opposing sightlines to lock the 5-spires.",
    "size": 5,
    "top": [
      null,
      3,
      1,
      2,
      3
    ],
    "bottom": [
      3,
      null,
      2,
      2,
      null
    ],
    "left": [
      2,
      null,
      3,
      2,
      2
    ],
    "right": [
      null,
      null,
      2,
      null,
      3
    ],
    "solution": [
      [
        3,
        1,
        5,
        4,
        2
      ],
      [
        5,
        4,
        2,
        3,
        1
      ],
      [
        2,
        3,
        1,
        5,
        4
      ],
      [
        4,
        2,
        3,
        1,
        5
      ],
      [
        1,
        5,
        4,
        2,
        3
      ]
    ],
    "revealToast": "Foundry Spires raised—every sightline exact!"
  },
  {
    "id": "cs-07-cathedral-horizon",
    "difficulty": "spicy",
    "title": "Cathedral Horizon",
    "subtitle": "A spicy sparse-clue 5×5 skyline—deduce hidden '5's from dual sightlines.",
    "size": 5,
    "top": [
      null,
      1,
      null,
      2,
      4
    ],
    "bottom": [
      null,
      4,
      2,
      null,
      null
    ],
    "left": [
      null,
      null,
      null,
      null,
      null
    ],
    "right": [
      4,
      4,
      null,
      2,
      null
    ],
    "solution": [
      [
        2,
        5,
        4,
        3,
        1
      ],
      [
        5,
        4,
        3,
        1,
        2
      ],
      [
        1,
        3,
        2,
        5,
        4
      ],
      [
        4,
        1,
        5,
        2,
        3
      ],
      [
        3,
        2,
        1,
        4,
        5
      ]
    ],
    "revealToast": "Cathedral Horizon complete—pure architectural deduction!"
  },
  {
    "id": "cs-08-grand-skyline",
    "difficulty": "spicy",
    "title": "The Grand Skyline",
    "subtitle": "Minimal brass spyglasses, maximum clarity—our collector's 5×5 finale.",
    "size": 5,
    "top": [
      null,
      2,
      null,
      null,
      null
    ],
    "bottom": [
      3,
      null,
      null,
      2,
      null
    ],
    "left": [
      null,
      1,
      null,
      3,
      null
    ],
    "right": [
      null,
      3,
      2,
      1,
      null
    ],
    "solution": [
      [
        4,
        2,
        3,
        5,
        1
      ],
      [
        5,
        1,
        4,
        2,
        3
      ],
      [
        2,
        5,
        1,
        3,
        4
      ],
      [
        3,
        4,
        2,
        1,
        5
      ],
      [
        1,
        3,
        5,
        4,
        2
      ]
    ],
    "revealToast": "The Grand Skyline stands complete—master draftsman's seal earned!"
  },
  {
    "id": "cs-11-observatory-ridge",
    "difficulty": "spicy",
    "title": "Observatory Ridge",
    "subtitle": "Spicy 5×5 horizon—lean spyglass clues reward pure Latin-square deduction.",
    "size": 5,
    "top": [
      3,
      1,
      2,
      null,
      2
    ],
    "bottom": [
      null,
      2,
      3,
      null,
      null
    ],
    "left": [
      null,
      3,
      null,
      null,
      3
    ],
    "right": [
      2,
      null,
      4,
      null,
      1
    ],
    "solution": [
      [
        1,
        5,
        3,
        2,
        4
      ],
      [
        2,
        3,
        5,
        4,
        1
      ],
      [
        5,
        1,
        4,
        3,
        2
      ],
      [
        4,
        2,
        1,
        5,
        3
      ],
      [
        3,
        4,
        2,
        1,
        5
      ]
    ],
    "revealToast": "Observatory Ridge surveyed—not a spire out of place!"
  },
  {
    "id": "cs-12-sovereign-skyline",
    "difficulty": "spicy",
    "title": "The Sovereign Skyline",
    "subtitle": "Collector's 5×5 finale—minimal brass sightlines, maximum architectural grace.",
    "size": 5,
    "top": [
      2,
      null,
      2,
      null,
      null
    ],
    "bottom": [
      2,
      3,
      null,
      null,
      4
    ],
    "left": [
      2,
      null,
      3,
      null,
      null
    ],
    "right": [
      null,
      3,
      2,
      3,
      null
    ],
    "solution": [
      [
        4,
        1,
        3,
        2,
        5
      ],
      [
        3,
        5,
        1,
        4,
        2
      ],
      [
        1,
        2,
        5,
        3,
        4
      ],
      [
        5,
        4,
        2,
        1,
        3
      ],
      [
        2,
        3,
        4,
        5,
        1
      ]
    ],
    "revealToast": "Twelve Clockwork Skylines raised—master surveyor's seal!"
  }
];
