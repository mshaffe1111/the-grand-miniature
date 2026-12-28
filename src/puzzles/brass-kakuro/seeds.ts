/**
 * Game #29: Brass Kakuro (Cross-Sums) — Mathematically Proven Unique-Solution Seed Bank
 *
 * All 12 boards (4x 4x4 Breezy, 4x 5x5 Medium, 4x 6x6 Spicy) are solver-certified
 * to have EXACTLY ONE valid 1-9 cross-sum assignment (solutionCount === 1) with
 * zero duplicate digits in any Across or Down run.
 */

export type KakuroCellSpec =
  | { type: 'solid' }
  | { type: 'clue'; down?: number; across?: number }
  | { type: 'open'; solution: number };

export interface BrassKakuroBoard {
  id: string;
  difficulty: 'easy' | 'medium' | 'spicy';
  title: string;
  subtitle: string;
  rows: number;
  cols: number;
  cells: KakuroCellSpec[][];
  revealToast?: string;
}

export interface BrassKakuroData extends BrassKakuroBoard {
  kind?: 'brass-kakuro';
  boards?: BrassKakuroBoard[];
}

export const BRASS_KAKURO_SEED_BOARDS: readonly BrassKakuroBoard[] = [
  {
    "id": "bk-01-brass-ledger",
    "difficulty": "easy",
    "title": "The Pocket Ledger",
    "subtitle": "Warm-up 4×4 cross-sum—spot the forced high and low pairs first.",
    "rows": 4,
    "cols": 4,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 17
        },
        {
          "type": "clue",
          "down": 20
        },
        {
          "type": "clue",
          "down": 3
        }
      ],
      [
        {
          "type": "clue",
          "across": 19
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 2
        }
      ],
      [
        {
          "type": "clue",
          "across": 17
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 1
        }
      ],
      [
        {
          "type": "clue",
          "across": 4
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "solid"
        }
      ]
    ],
    "revealToast": "Balanced to the brass penny—zero stray digits!"
  },
  {
    "id": "bk-02-counterweight-square",
    "difficulty": "easy",
    "title": "Counterweight Square",
    "subtitle": "A crisp 3×3 open vault—every lane sums clean with digits 1–9.",
    "rows": 4,
    "cols": 4,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 17
        },
        {
          "type": "clue",
          "down": 20
        },
        {
          "type": "clue",
          "down": 7
        }
      ],
      [
        {
          "type": "clue",
          "across": 20
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 4
        }
      ],
      [
        {
          "type": "clue",
          "across": 18
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 1
        }
      ],
      [
        {
          "type": "clue",
          "across": 6
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 2
        }
      ]
    ],
    "revealToast": "Counterweights level—every column clicks home!"
  },
  {
    "id": "bk-03-watchmakers-tally",
    "difficulty": "easy",
    "title": "Watchmaker's Tally",
    "subtitle": "Stepped brass columns—cross-check the short pairs to unlock the corner.",
    "rows": 4,
    "cols": 4,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 19
        },
        {
          "type": "clue",
          "down": 11
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 16,
          "across": 17
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        }
      ],
      [
        {
          "type": "clue",
          "across": 10
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        }
      ],
      [
        {
          "type": "clue",
          "across": 19
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 2
        }
      ]
    ],
    "revealToast": "Every notch tallied—clean bench arithmetic!"
  },
  {
    "id": "bk-09-teller-slip",
    "difficulty": "easy",
    "title": "The Teller's Slip",
    "subtitle": "Breezy 4×4 cross-sum—lock the two-digit corner runs first!",
    "rows": 4,
    "cols": 4,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 6
        },
        {
          "type": "clue",
          "down": 19
        },
        {
          "type": "clue",
          "down": 10
        }
      ],
      [
        {
          "type": "clue",
          "across": 12
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 1
        }
      ],
      [
        {
          "type": "clue",
          "across": 20
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        }
      ],
      [
        {
          "type": "clue",
          "across": 3
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "solid"
        }
      ]
    ],
    "revealToast": "Teller's Slip balanced to the exact brass penny!"
  },
  {
    "id": "bk-04-chronometer-ledger",
    "difficulty": "medium",
    "title": "Chronometer Ledger",
    "subtitle": "Twin corner bronze blocks split the 5×5 frame into crisp intersecting sums.",
    "rows": 5,
    "cols": 5,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 6
        },
        {
          "type": "clue",
          "down": 19
        },
        {
          "type": "clue",
          "down": 21
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 20
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "clue",
          "down": 20
        }
      ],
      [
        {
          "type": "clue",
          "across": 25
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        }
      ],
      [
        {
          "type": "clue",
          "across": 15
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 9
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 6
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 3
        }
      ]
    ],
    "revealToast": "Chronometer balanced—not a single repeated digit in sight!"
  },
  {
    "id": "bk-05-foundry-step",
    "difficulty": "medium",
    "title": "Foundry Step-Vault",
    "subtitle": "Sculpted stair-step runs—pair each 2-cell corner sum against its crossing lane.",
    "rows": 5,
    "cols": 5,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 19
        },
        {
          "type": "clue",
          "down": 21
        },
        {
          "type": "solid"
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 3
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "clue",
          "down": 18
        },
        {
          "type": "clue",
          "down": 3
        }
      ],
      [
        {
          "type": "clue",
          "across": 15
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        }
      ],
      [
        {
          "type": "clue",
          "across": 26
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 2
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 17
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "solid"
        }
      ]
    ],
    "revealToast": "Foundry ledger stamped paid in full!"
  },
  {
    "id": "bk-06-gilded-crossbeam",
    "difficulty": "medium",
    "title": "Gilded Crossbeam",
    "subtitle": "Watch the stepped bronze corners—two linked vaults sharing one spine.",
    "rows": 5,
    "cols": 5,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 16
        },
        {
          "type": "clue",
          "down": 20
        },
        {
          "type": "solid"
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 17
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "clue",
          "down": 6
        },
        {
          "type": "clue",
          "down": 24
        }
      ],
      [
        {
          "type": "clue",
          "across": 26
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 8
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 13
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 9
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 10
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 7
        }
      ]
    ],
    "revealToast": "Crossbeam true—all twelve digits seated cleanly!"
  },
  {
    "id": "bk-10-stepped-vault",
    "difficulty": "medium",
    "title": "Stepped Vault Ledger",
    "subtitle": "Cascading 5×5 diagonal chambers—bridge each shared corner cleanly.",
    "rows": 5,
    "cols": 5,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 9
        },
        {
          "type": "clue",
          "down": 12
        },
        {
          "type": "solid"
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 17
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "clue",
          "down": 14
        },
        {
          "type": "clue",
          "down": 24
        }
      ],
      [
        {
          "type": "clue",
          "across": 13
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 7
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 12
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 9
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 17
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        }
      ]
    ],
    "revealToast": "Stepped Vault reconciled—zero repeated numerals!"
  },
  {
    "id": "bk-07-horologists-balance",
    "difficulty": "spicy",
    "title": "Horologist's Balance",
    "subtitle": "A spicy 6×6 twin-chamber vault for sharp cross-sum deduction.",
    "rows": 6,
    "cols": 6,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 9
        },
        {
          "type": "clue",
          "down": 21
        },
        {
          "type": "clue",
          "down": 28
        },
        {
          "type": "solid"
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 22
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 5
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "clue",
          "down": 22
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 12
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 6
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 15,
          "across": 10
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 28
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 4
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 23
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 6
        },
        {
          "type": "solid"
        },
        {
          "type": "solid"
        }
      ]
    ],
    "revealToast": "Masterwork balance—all seventeen brass tumblers aligned!"
  },
  {
    "id": "bk-08-grand-treasury",
    "difficulty": "spicy",
    "title": "The Grand Treasury",
    "subtitle": "Signature 180°-symmetric 6×6 twin-chamber vault linked by a central brass spine.",
    "rows": 6,
    "cols": 6,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 16
        },
        {
          "type": "clue",
          "down": 19
        },
        {
          "type": "clue",
          "down": 22
        },
        {
          "type": "solid"
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 11
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "solid"
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 18
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "clue",
          "down": 18
        },
        {
          "type": "clue",
          "down": 6
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 15
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 2
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 17
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 1
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 20
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 3
        }
      ]
    ],
    "revealToast": "The Grand Treasury balances to the last golden digit!"
  },
  {
    "id": "bk-11-butterfly-ledger",
    "difficulty": "spicy",
    "title": "Butterfly Ledger",
    "subtitle": "Spicy 6×6 twin-wing cross-sum joined through a narrow brass waist.",
    "rows": 6,
    "cols": 6,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 15
        },
        {
          "type": "clue",
          "down": 23
        },
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 8
        },
        {
          "type": "clue",
          "down": 11
        }
      ],
      [
        {
          "type": "clue",
          "across": 17
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "clue",
          "down": 18,
          "across": 15
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 8
        }
      ],
      [
        {
          "type": "clue",
          "across": 28
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 3
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 10,
          "across": 3
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "clue",
          "down": 12
        },
        {
          "type": "clue",
          "down": 9
        }
      ],
      [
        {
          "type": "clue",
          "across": 27
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 8
        }
      ],
      [
        {
          "type": "clue",
          "across": 12
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "clue",
          "across": 4
        },
        {
          "type": "open",
          "solution": 3
        },
        {
          "type": "open",
          "solution": 1
        }
      ]
    ],
    "revealToast": "Butterfly Ledger tallied—both wings in flawless equilibrium!"
  },
  {
    "id": "bk-12-sovereign-sums",
    "difficulty": "spicy",
    "title": "The Sovereign Sums",
    "subtitle": "Collector's 6×6 diagonal stair finale—pure cross-sum deduction.",
    "rows": 6,
    "cols": 6,
    "cells": [
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "down": 3
        },
        {
          "type": "clue",
          "down": 11
        },
        {
          "type": "clue",
          "down": 27
        },
        {
          "type": "solid"
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 18
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "clue",
          "down": 25
        },
        {
          "type": "solid"
        }
      ],
      [
        {
          "type": "clue",
          "across": 20
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "open",
          "solution": 9
        },
        {
          "type": "clue",
          "down": 17
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 19
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 9
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 11
        },
        {
          "type": "open",
          "solution": 2
        },
        {
          "type": "open",
          "solution": 1
        },
        {
          "type": "open",
          "solution": 8
        }
      ],
      [
        {
          "type": "solid"
        },
        {
          "type": "solid"
        },
        {
          "type": "clue",
          "across": 15
        },
        {
          "type": "open",
          "solution": 7
        },
        {
          "type": "open",
          "solution": 8
        },
        {
          "type": "solid"
        }
      ]
    ],
    "revealToast": "Twelve Brass Kakuro ledgers balanced—master accountant's seal!"
  }
];
