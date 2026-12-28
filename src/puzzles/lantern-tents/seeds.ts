/**
 * Game #30: Lantern Tents (Classic Tents & Trees) — Mathematically Proven Unique Seed Bank
 *
 * All 12 boards (4x 5x5 Breezy, 4x 6x6 Medium, 4x 7x7 Spicy) are solver-certified
 * to have EXACTLY ONE valid tent placement (solutionCount === 1) satisfying exact
 * row/column tallies, zero 8-way tent contact, and a 1-to-1 tree-tent bijection.
 */

export type TentCoord = readonly [number, number];

export interface LanternTentsBoard {
  id: string;
  difficulty: 'easy' | 'medium' | 'spicy';
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  rowClues: number[];
  colClues: number[];
  trees: TentCoord[];
  solutionTents: TentCoord[];
  revealToast?: string;
}

export interface LanternTentsData extends LanternTentsBoard {
  kind?: 'lantern-tents';
  boards?: LanternTentsBoard[];
}

export const LANTERN_TENTS_SEED_BOARDS: readonly LanternTentsBoard[] = [
  {
    "id": "lt-01-pine-clearing",
    "difficulty": "easy",
    "title": "The Pine Clearing",
    "subtitle": "Breezy 5×5 grove—pitch one lantern tent beside every miniature tree.",
    "rows": 5,
    "cols": 5,
    "rowClues": [
      1,
      1,
      0,
      1,
      2
    ],
    "colClues": [
      1,
      1,
      1,
      0,
      2
    ],
    "trees": [
      [
        0,
        0
      ],
      [
        0,
        4
      ],
      [
        3,
        0
      ],
      [
        4,
        2
      ],
      [
        4,
        3
      ]
    ],
    "solutionTents": [
      [
        0,
        1
      ],
      [
        1,
        4
      ],
      [
        3,
        2
      ],
      [
        4,
        0
      ],
      [
        4,
        4
      ]
    ],
    "revealToast": "Campfire lit—all five brass tents pitched in quiet harmony!"
  },
  {
    "id": "lt-02-lantern-grove",
    "difficulty": "easy",
    "title": "Lantern Grove",
    "subtitle": "Watch the zero lanes and corners—no two glowing tents may touch.",
    "rows": 5,
    "cols": 5,
    "rowClues": [
      1,
      1,
      1,
      1,
      1
    ],
    "colClues": [
      2,
      0,
      1,
      1,
      1
    ],
    "trees": [
      [
        0,
        4
      ],
      [
        1,
        2
      ],
      [
        2,
        1
      ],
      [
        2,
        3
      ],
      [
        4,
        1
      ]
    ],
    "solutionTents": [
      [
        0,
        2
      ],
      [
        1,
        4
      ],
      [
        2,
        0
      ],
      [
        3,
        3
      ],
      [
        4,
        0
      ]
    ],
    "revealToast": "Every pine has its own lantern pavilion—cozy night ahead!"
  },
  {
    "id": "lt-03-birch-meadow",
    "difficulty": "easy",
    "title": "Birch Meadow",
    "subtitle": "Five clockwork trees, five neat meadow pitches—spot the forced row first.",
    "rows": 5,
    "cols": 5,
    "rowClues": [
      2,
      1,
      0,
      1,
      1
    ],
    "colClues": [
      1,
      1,
      1,
      0,
      2
    ],
    "trees": [
      [
        0,
        3
      ],
      [
        1,
        0
      ],
      [
        2,
        2
      ],
      [
        4,
        0
      ],
      [
        4,
        4
      ]
    ],
    "solutionTents": [
      [
        0,
        0
      ],
      [
        0,
        4
      ],
      [
        1,
        2
      ],
      [
        3,
        4
      ],
      [
        4,
        1
      ]
    ],
    "revealToast": "Meadow settled—not a single canvas guy-rope crossed!"
  },
  {
    "id": "lt-09-cedar-meadow",
    "difficulty": "easy",
    "title": "Cedar Meadow",
    "subtitle": "Breezy 5×5 grove—clear zero-count lanes first, then pitch five tents.",
    "rows": 5,
    "cols": 5,
    "rowClues": [
      1,
      1,
      1,
      1,
      1
    ],
    "colClues": [
      0,
      2,
      0,
      3,
      0
    ],
    "trees": [
      [
        0,
        1
      ],
      [
        0,
        2
      ],
      [
        2,
        4
      ],
      [
        3,
        0
      ],
      [
        3,
        3
      ]
    ],
    "solutionTents": [
      [
        0,
        3
      ],
      [
        1,
        1
      ],
      [
        2,
        3
      ],
      [
        3,
        1
      ],
      [
        4,
        3
      ]
    ],
    "revealToast": "Cedar Meadow glowing warm—all five lanterns pitched!"
  },
  {
    "id": "lt-04-cedar-terrace",
    "difficulty": "medium",
    "title": "Cedar Terrace",
    "subtitle": "Classic 6×6 campsite—mind diagonal neighbors as you trim the grass.",
    "rows": 6,
    "cols": 6,
    "rowClues": [
      1,
      1,
      2,
      1,
      1,
      1
    ],
    "colClues": [
      1,
      2,
      0,
      1,
      1,
      2
    ],
    "trees": [
      [
        0,
        1
      ],
      [
        2,
        4
      ],
      [
        2,
        5
      ],
      [
        3,
        1
      ],
      [
        3,
        4
      ],
      [
        4,
        2
      ],
      [
        4,
        4
      ]
    ],
    "solutionTents": [
      [
        0,
        0
      ],
      [
        1,
        5
      ],
      [
        2,
        1
      ],
      [
        2,
        3
      ],
      [
        3,
        5
      ],
      [
        4,
        1
      ],
      [
        5,
        4
      ]
    ],
    "revealToast": "Cedar Terrace aglow—all seven brass pavilions staked clean!"
  },
  {
    "id": "lt-05-timber-ridge",
    "difficulty": "medium",
    "title": "Timber Ridge",
    "subtitle": "Seven tall pines along the ridge—use column tallies to pin tight pairs.",
    "rows": 6,
    "cols": 6,
    "rowClues": [
      2,
      0,
      1,
      1,
      1,
      2
    ],
    "colClues": [
      3,
      0,
      1,
      1,
      1,
      1
    ],
    "trees": [
      [
        0,
        1
      ],
      [
        0,
        2
      ],
      [
        1,
        4
      ],
      [
        2,
        0
      ],
      [
        4,
        0
      ],
      [
        4,
        5
      ],
      [
        5,
        2
      ]
    ],
    "solutionTents": [
      [
        0,
        0
      ],
      [
        0,
        3
      ],
      [
        2,
        4
      ],
      [
        3,
        0
      ],
      [
        4,
        2
      ],
      [
        5,
        0
      ],
      [
        5,
        5
      ]
    ],
    "revealToast": "Ridge camp pitched to perfection—zero crowded corners!"
  },
  {
    "id": "lt-06-firefly-glade",
    "difficulty": "medium",
    "title": "Firefly Glade",
    "subtitle": "Weave around clustered trees—every single tree claims its own unique tent.",
    "rows": 6,
    "cols": 6,
    "rowClues": [
      1,
      2,
      0,
      2,
      1,
      1
    ],
    "colClues": [
      1,
      1,
      0,
      2,
      1,
      2
    ],
    "trees": [
      [
        0,
        5
      ],
      [
        1,
        2
      ],
      [
        1,
        3
      ],
      [
        2,
        5
      ],
      [
        3,
        4
      ],
      [
        5,
        0
      ],
      [
        5,
        3
      ]
    ],
    "solutionTents": [
      [
        0,
        3
      ],
      [
        1,
        1
      ],
      [
        1,
        5
      ],
      [
        3,
        3
      ],
      [
        3,
        5
      ],
      [
        4,
        0
      ],
      [
        5,
        4
      ]
    ],
    "revealToast": "Firefly Glade shines warm—all seven canvas lanterns lit!"
  },
  {
    "id": "lt-10-spruce-hollow",
    "difficulty": "medium",
    "title": "Spruce Hollow",
    "subtitle": "Medium 6×6 clearing—watch diagonal no-touch corners around crowded pines.",
    "rows": 6,
    "cols": 6,
    "rowClues": [
      0,
      3,
      0,
      1,
      2,
      1
    ],
    "colClues": [
      1,
      1,
      2,
      1,
      1,
      1
    ],
    "trees": [
      [
        0,
        3
      ],
      [
        1,
        0
      ],
      [
        2,
        5
      ],
      [
        3,
        3
      ],
      [
        4,
        1
      ],
      [
        4,
        5
      ],
      [
        5,
        3
      ]
    ],
    "solutionTents": [
      [
        1,
        1
      ],
      [
        1,
        3
      ],
      [
        1,
        5
      ],
      [
        3,
        2
      ],
      [
        4,
        0
      ],
      [
        4,
        4
      ],
      [
        5,
        2
      ]
    ],
    "revealToast": "Spruce Hollow settled—seven cozy camps, zero crowding!"
  },
  {
    "id": "lt-07-alpine-encampment",
    "difficulty": "spicy",
    "title": "Alpine Encampment",
    "subtitle": "A spicy 7×7 highland meadow with ten miniature pines to shelter.",
    "rows": 7,
    "cols": 7,
    "rowClues": [
      1,
      1,
      1,
      1,
      2,
      0,
      4
    ],
    "colClues": [
      3,
      1,
      1,
      1,
      2,
      0,
      2
    ],
    "trees": [
      [
        0,
        2
      ],
      [
        0,
        4
      ],
      [
        2,
        1
      ],
      [
        3,
        0
      ],
      [
        4,
        3
      ],
      [
        4,
        5
      ],
      [
        5,
        0
      ],
      [
        5,
        2
      ],
      [
        5,
        6
      ],
      [
        6,
        5
      ]
    ],
    "solutionTents": [
      [
        0,
        1
      ],
      [
        1,
        4
      ],
      [
        2,
        0
      ],
      [
        3,
        3
      ],
      [
        4,
        0
      ],
      [
        4,
        6
      ],
      [
        6,
        0
      ],
      [
        6,
        2
      ],
      [
        6,
        4
      ],
      [
        6,
        6
      ]
    ],
    "revealToast": "Highland camp secured—ten golden lanterns beneath the stars!"
  },
  {
    "id": "lt-08-grand-campground",
    "difficulty": "spicy",
    "title": "The Grand Campground",
    "subtitle": "Our signature 7×7 collector's clearing—ten tents, zero guesswork.",
    "rows": 7,
    "cols": 7,
    "rowClues": [
      2,
      1,
      1,
      2,
      1,
      1,
      2
    ],
    "colClues": [
      1,
      2,
      1,
      1,
      2,
      1,
      2
    ],
    "trees": [
      [
        0,
        1
      ],
      [
        0,
        4
      ],
      [
        1,
        3
      ],
      [
        2,
        0
      ],
      [
        3,
        2
      ],
      [
        4,
        5
      ],
      [
        4,
        6
      ],
      [
        5,
        1
      ],
      [
        5,
        4
      ],
      [
        6,
        6
      ]
    ],
    "solutionTents": [
      [
        0,
        2
      ],
      [
        0,
        5
      ],
      [
        1,
        0
      ],
      [
        2,
        3
      ],
      [
        3,
        1
      ],
      [
        3,
        6
      ],
      [
        4,
        4
      ],
      [
        5,
        6
      ],
      [
        6,
        1
      ],
      [
        6,
        4
      ]
    ],
    "revealToast": "The Grand Campground gleams—every brass tent pitched true!"
  },
  {
    "id": "lt-11-alpine-ridge",
    "difficulty": "spicy",
    "title": "Alpine Ridge",
    "subtitle": "Spicy 7×7 timberline—pair all ten pines cleanly across tall ridges.",
    "rows": 7,
    "cols": 7,
    "rowClues": [
      2,
      0,
      3,
      0,
      2,
      0,
      3
    ],
    "colClues": [
      1,
      2,
      1,
      2,
      1,
      2,
      1
    ],
    "trees": [
      [
        0,
        2
      ],
      [
        0,
        4
      ],
      [
        1,
        3
      ],
      [
        2,
        2
      ],
      [
        2,
        4
      ],
      [
        3,
        0
      ],
      [
        3,
        5
      ],
      [
        5,
        2
      ],
      [
        5,
        6
      ],
      [
        6,
        3
      ]
    ],
    "solutionTents": [
      [
        0,
        1
      ],
      [
        0,
        3
      ],
      [
        2,
        1
      ],
      [
        2,
        3
      ],
      [
        2,
        5
      ],
      [
        4,
        0
      ],
      [
        4,
        5
      ],
      [
        6,
        2
      ],
      [
        6,
        4
      ],
      [
        6,
        6
      ]
    ],
    "revealToast": "Alpine Ridge aglow—every lantern paired one-to-one!"
  },
  {
    "id": "lt-12-sovereign-pines",
    "difficulty": "spicy",
    "title": "Sovereign Pines",
    "subtitle": "Collector's 7×7 grand woodland finale—ten lantern tents in perfect solitude.",
    "rows": 7,
    "cols": 7,
    "rowClues": [
      4,
      0,
      1,
      2,
      0,
      1,
      2
    ],
    "colClues": [
      1,
      2,
      1,
      2,
      1,
      0,
      3
    ],
    "trees": [
      [
        0,
        5
      ],
      [
        1,
        0
      ],
      [
        1,
        2
      ],
      [
        1,
        6
      ],
      [
        3,
        2
      ],
      [
        3,
        6
      ],
      [
        4,
        3
      ],
      [
        6,
        0
      ],
      [
        6,
        2
      ],
      [
        6,
        6
      ]
    ],
    "solutionTents": [
      [
        0,
        0
      ],
      [
        0,
        2
      ],
      [
        0,
        4
      ],
      [
        0,
        6
      ],
      [
        2,
        6
      ],
      [
        3,
        1
      ],
      [
        3,
        3
      ],
      [
        5,
        6
      ],
      [
        6,
        1
      ],
      [
        6,
        3
      ]
    ],
    "revealToast": "Twelve Lantern Groves pitched—master woodsman's seal!"
  }
];
