/**
 * Game #34: Brass Hitori (Classic Nikoli Hitori) — Mathematically Proven Unique Seed Bank
 *
 * All 8 boards (3x 5x5 Breezy, 3x 6x6 Medium, 2x 7x7 Spicy) are solver-certified
 * to have EXACTLY ONE valid Hitori solution (solutionCount === 1) under strict
 * Nikoli rules (no unshaded row/col duplicates, no orthogonally adjacent shaded
 * cells, and 1 single orthogonally connected unshaded region).
 */

export type HitoriCoord = readonly [number, number];

export interface BrassHitoriBoard {
  id: string;
  difficulty: 'easy' | 'medium' | 'spicy';
  title: string;
  subtitle: string;
  size: number;
  /** size x size grid of integers 1..size */
  numbers: number[][];
  /** Canonical unique solution shaded cell coordinates [row, col] */
  solutionShaded: HitoriCoord[];
  revealToast?: string;
}

export interface BrassHitoriData extends BrassHitoriBoard {
  kind?: 'brass-hitori';
  boards?: BrassHitoriBoard[];
}

export const BRASS_HITORI_SEED_BOARDS: readonly BrassHitoriBoard[] = [
  {
    "id": "bh-01-brass-stamp",
    "difficulty": "easy",
    "title": "The Brass Stamp",
    "subtitle": "Breezy 5×5 Hitori—shade duplicates without touching shaded squares or isolating white tiles.",
    "size": 5,
    "numbers": [
      [
        5,
        4,
        4,
        3,
        1
      ],
      [
        2,
        4,
        3,
        4,
        5
      ],
      [
        2,
        3,
        3,
        5,
        5
      ],
      [
        1,
        5,
        2,
        4,
        3
      ],
      [
        3,
        5,
        5,
        2,
        3
      ]
    ],
    "solutionShaded": [
      [
        0,
        1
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
        2,
        2
      ],
      [
        2,
        4
      ],
      [
        4,
        1
      ],
      [
        4,
        4
      ]
    ],
    "revealToast": "Clean ledger—every duplicate stamped out, one connected white field!"
  },
  {
    "id": "bh-02-typeset-tray",
    "difficulty": "easy",
    "title": "Typeset Tray",
    "subtitle": "Spot number sandwiches (like 4-1-4)—the middle tile must stay unshaded!",
    "size": 5,
    "numbers": [
      [
        4,
        4,
        3,
        2,
        5
      ],
      [
        2,
        3,
        3,
        1,
        3
      ],
      [
        3,
        5,
        4,
        3,
        2
      ],
      [
        5,
        4,
        1,
        4,
        1
      ],
      [
        3,
        4,
        2,
        5,
        1
      ]
    ],
    "solutionShaded": [
      [
        0,
        1
      ],
      [
        1,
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
        1
      ],
      [
        3,
        4
      ]
    ],
    "revealToast": "Typeset tray proofed—not a single duplicate left standing!"
  },
  {
    "id": "bh-03-walnut-press",
    "difficulty": "easy",
    "title": "Walnut Press",
    "subtitle": "Mind the corners—keep every unshaded tile linked in one unbroken white path.",
    "size": 5,
    "numbers": [
      [
        4,
        3,
        2,
        5,
        2
      ],
      [
        2,
        2,
        4,
        3,
        4
      ],
      [
        1,
        2,
        2,
        2,
        3
      ],
      [
        3,
        1,
        5,
        2,
        4
      ],
      [
        4,
        4,
        1,
        1,
        3
      ]
    ],
    "solutionShaded": [
      [
        0,
        2
      ],
      [
        1,
        0
      ],
      [
        1,
        4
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
        0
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
    "revealToast": "Walnut press inked sharp—zero isolated pockets!"
  },
  {
    "id": "bh-04-chronicle-sheet",
    "difficulty": "medium",
    "title": "Chronicle Sheet",
    "subtitle": "Classic 6×6 Nikoli Hitori—circle confirmed white tiles to lock surrounding duplicates.",
    "size": 6,
    "numbers": [
      [
        4,
        3,
        6,
        4,
        5,
        2
      ],
      [
        6,
        1,
        4,
        5,
        2,
        3
      ],
      [
        2,
        1,
        4,
        1,
        1,
        3
      ],
      [
        6,
        4,
        2,
        2,
        1,
        6
      ],
      [
        4,
        5,
        5,
        6,
        3,
        1
      ],
      [
        3,
        6,
        1,
        5,
        4,
        2
      ]
    ],
    "solutionShaded": [
      [
        0,
        0
      ],
      [
        1,
        2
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
        4
      ],
      [
        3,
        0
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
        5,
        3
      ],
      [
        5,
        5
      ]
    ],
    "revealToast": "Chronicle Sheet balanced—all six rows and columns crisp!"
  },
  {
    "id": "bh-05-galley-ledger",
    "difficulty": "medium",
    "title": "Galley Ledger",
    "subtitle": "Watch for adjacent twin digits sharing a line with a third match—that lone third must be shaded!",
    "size": 6,
    "numbers": [
      [
        6,
        6,
        3,
        4,
        2,
        4
      ],
      [
        3,
        1,
        5,
        4,
        5,
        4
      ],
      [
        2,
        4,
        5,
        2,
        6,
        3
      ],
      [
        2,
        3,
        1,
        2,
        4,
        4
      ],
      [
        5,
        2,
        3,
        3,
        5,
        6
      ],
      [
        4,
        2,
        2,
        6,
        3,
        1
      ]
    ],
    "solutionShaded": [
      [
        0,
        0
      ],
      [
        0,
        3
      ],
      [
        1,
        2
      ],
      [
        1,
        5
      ],
      [
        2,
        3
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
        4,
        2
      ],
      [
        4,
        4
      ],
      [
        5,
        1
      ]
    ],
    "revealToast": "Galley Ledger approved—every column runs 1–6 clean!"
  },
  {
    "id": "bh-06-inkwell-grid",
    "difficulty": "medium",
    "title": "Inkwell Grid",
    "subtitle": "Weave dark walnut stamps carefully so no white corner gets pinched off.",
    "size": 6,
    "numbers": [
      [
        4,
        1,
        1,
        3,
        5,
        6
      ],
      [
        1,
        5,
        1,
        2,
        4,
        4
      ],
      [
        6,
        4,
        2,
        2,
        3,
        1
      ],
      [
        1,
        1,
        3,
        2,
        2,
        4
      ],
      [
        5,
        2,
        6,
        4,
        1,
        5
      ],
      [
        5,
        3,
        5,
        1,
        6,
        5
      ]
    ],
    "solutionShaded": [
      [
        0,
        2
      ],
      [
        1,
        0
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
        2,
        2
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
      ]
    ],
    "revealToast": "Inkwell Grid stamped—one seamless white labyrinth!"
  },
  {
    "id": "bh-07-folio-proof",
    "difficulty": "spicy",
    "title": "Folio Proof",
    "subtitle": "A spicy 7×7 pressman's Hitori—chain circled cells and diagonal bridges.",
    "size": 7,
    "numbers": [
      [
        6,
        1,
        6,
        5,
        4,
        2,
        2
      ],
      [
        2,
        1,
        4,
        4,
        3,
        5,
        1
      ],
      [
        1,
        5,
        3,
        4,
        3,
        6,
        7
      ],
      [
        1,
        2,
        6,
        7,
        6,
        4,
        3
      ],
      [
        5,
        4,
        1,
        4,
        7,
        3,
        3
      ],
      [
        7,
        3,
        7,
        1,
        2,
        2,
        4
      ],
      [
        7,
        6,
        3,
        3,
        1,
        4,
        4
      ]
    ],
    "solutionShaded": [
      [
        0,
        0
      ],
      [
        0,
        5
      ],
      [
        1,
        1
      ],
      [
        1,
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
        3,
        2
      ],
      [
        3,
        5
      ],
      [
        4,
        3
      ],
      [
        4,
        6
      ],
      [
        5,
        0
      ],
      [
        5,
        4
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
    "revealToast": "Folio Proof certified—forty-nine brass numerals reconciled!"
  },
  {
    "id": "bh-08-grand-hitori",
    "difficulty": "spicy",
    "title": "The Grand Hitori",
    "subtitle": "Our signature 7×7 collector's Hitori finale—pure Nikoli deduction.",
    "size": 7,
    "numbers": [
      [
        5,
        5,
        2,
        4,
        4,
        3,
        6
      ],
      [
        6,
        2,
        7,
        3,
        5,
        7,
        3
      ],
      [
        1,
        4,
        3,
        2,
        6,
        5,
        2
      ],
      [
        1,
        3,
        4,
        5,
        1,
        1,
        4
      ],
      [
        7,
        6,
        1,
        2,
        1,
        4,
        6
      ],
      [
        3,
        7,
        5,
        6,
        2,
        1,
        3
      ],
      [
        3,
        5,
        1,
        1,
        1,
        2,
        6
      ]
    ],
    "solutionShaded": [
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
        2
      ],
      [
        1,
        6
      ],
      [
        2,
        3
      ],
      [
        3,
        0
      ],
      [
        3,
        2
      ],
      [
        3,
        5
      ],
      [
        4,
        4
      ],
      [
        4,
        6
      ],
      [
        5,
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
    "revealToast": "The Grand Hitori stands spotless—master pressman's seal!"
  }
];
