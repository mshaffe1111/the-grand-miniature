# PHASE 2 ADULT SPOT THE DIFFERENCE BANK — MASTER SCENE BRIEFS

> **Studio Craft Law:** Built directly to our **Adult *New Yorker × Where's Waldo?* Master-Level Standard** (zero neon giveaways, zero toddler-obvious color blasts, zero unfair 3-pixel tricks) and `GOLDEN_BENCHMARK_COVER.png` European storybook gouache & fine Press Charcoal (`#1C1B19`) hand-inked linework.
> **Shared Production Contract:** Every brief targets **`16:10` Horizontal (`1600×1000` twin plates)** for **Lockstep Top-vs-Bottom Twin-Zoom on Mobile Portrait** and **Side-by-Side Open Spread on Landscape/PC**. Generate **Plate A** cleanly first; generate **Plate B** strictly via targeted masked `img2img` inpainting on the **10 non-overlapping zones (`minDist >= 0.13` normalized)**; verify exact **10 clean diff clusters** via Python `scikit-image` with zero 11th ghost drift and zero embedded English text/letters/numerals.

---

## SCENE 1 — *THE CLOCKWORK APOTHECARY SHELF*

- **Self-Rejected Draft #1:** Glowing neon green potion flasks popping out against a dark black shelf where half the bottles magically disappear → *Cartoon alchemy game; zero subtlety. REJECTED.*
- **Adult Master-Level Setting:** Sun-dappled walnut wall of an antique Parisian watchmaker-apothecary cabinet packed with amber tincture bottles, coiled brass springs in glass bell jars, mortar and pestle, dried botanical presses, a precision balance scale, wax-sealed specimen drawers, hanging brass sieves, and two-inch miniature apothecaries climbing rolling library ladders.
- **10 Subtle, Palette-Integrated Structural Swaps (Plate A → Plate B):**

| # | Swap ID | Spatial Zone | Plate A (Original) | Plate B (Subtle Structural Swap) | Adult Discovery Punchline (`<= 62c`) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `apoth-scale-tilt` | Center Bench | Brass balance scale rests **perfectly level** | Left brass pan tilts **noticeably lower** under one tiny pearl | *"One pearl too heavy—the apothecary's math just tipped."* |
| 2 | `apoth-stopper-swap` | Upper-Left Shelf | Tall amber bottle sealed with a **faceted glass stopper** | Sealed with a **tapered dark cork stopper** | *"Glass stopper swapped for cork—mind the evaporation."* |
| 3 | `apoth-ladder-rung` | Far-Left Ladder | Rolling walnut ladder shows **five horizontal rungs** | Middle rung removed—only **four rungs** remain | *"Missing fourth rung—check your footing before climbing."* |
| 4 | `apoth-mortar-angle` | Lower-Left Counter | Porcelain pestle leans **toward the left rim** of mortar | Pestle flipped to lean **toward the right rim** | *"Pestle flipped sides—somebody ground saffron left-handed."* |
| 5 | `apoth-drawer-pull` | Mid-Center Cabinet | Brass specimen drawer has a **circular ring pull** | Ring pull replaced with a **horizontal shell cup pull** | *"Hardware mismatch on Drawer Four—antique purists weep."* |
| 6 | `apoth-bell-jar-moth` | Upper-Center Dome | Glass bell jar displays a **mounted brass pocket gear** | Gear swapped for a **tiny dried gilded moth** | *"Pocket gear replaced by an archival moth—quiet upgrade."* |
| 7 | `apoth-sieve-ribbon` | Upper-Right Hook | Hanging copper herb sieve tied with **plain hemp twine** | Twine replaced by a **neatly tied deep ruby ribbon** | *"Upgraded hemp twine to ruby silk—strictly ceremonial."* |
| 8 | `apoth-wax-seal` | Lower-Center Desk | Folded parchment parcel bears **one round crimson seal** | Parcel stamped with **two overlapping wax seals** | *"Double-sealed parcel—clearly classified apothecary tea."* |
| 9 | `apoth-spectacles` | Lower-Right Ledger | Brass pince-nez spectacles sit **folded shut** on ledger | Spectacles resting **open flat** across the margin | *"Spectacles unfolded—somebody checked the fine print."* |
| 10 | `apoth-cat-tail` | Far-Right Top Shelf | Tiny sculpted bronze apothecary cat curls tail **leftward** | Bronze figurine's tail curls **rightward** | *"Bronze figurine switched its tail—subtle feline dissent."* |

### Nano Banana Plate A Base Prompt
> **Prompt:** `Ultra-HD 16:10 wide European storybook gouache and fine Press Charcoal (#1C1B19) hand-inked architectural illustration of a sunlit antique Parisian Clockwork Apothecary Shelf packed with amber glass tincture jars, brass spring bell jars, wooden specimen drawers, a brass balance scale resting level at center bench, a five-rung rolling walnut ladder on the far left, a porcelain mortar with pestle leaning left at lower-left, a single crimson wax-sealed parcel at lower-center, folded brass spectacles on an open blank ledger at lower-right, a copper sieve hanging by plain twine at upper-right, and a tiny bronze cat figurine curling its tail left on the far-right top shelf. Warm sunlit archival palette (#F7F3E9, #F0B841, #C23B2B, #1B6B6E, #266541, #8F5E1E), crisp museum linework, bustling two-inch miniature apothecaries in quiet motion, ZERO text, ZERO letters, ZERO numbers, ZERO watermarks.`

---

## SCENE 2 — *THE MIDNIGHT EXPRESS DINING CAR*

- **Self-Rejected Draft #1:** Bright red cartoon train with giant floating elephants and flashing neon signs outside the windows → *Kids' sticker book; fails adult tone. REJECTED.*
- **Adult Master-Level Setting:** Wood-paneled Art-Deco luxury sleeper dining car gliding through starlit Alpine mountains — crisp cotton-rag linen tables, pleated brass table lamps, gleaming silver cloches, velvet banquettes, crystal water goblets, brass luggage racks overhead, and tiny well-dressed miniature passengers & waiters in formal evening wear.
- **10 Subtle, Palette-Integrated Structural Swaps (Plate A → Plate B):**

| # | Swap ID | Spatial Zone | Plate A (Original) | Plate B (Subtle Structural Swap) | Adult Discovery Punchline (`<= 62c`) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `train-lamp-tassel` | Upper-Left Sconce | Pleated brass wall lamp hangs **two silk tassels** | Left tassel vanished—only **one tassel** remains | *"Missing silk tassel—either turbulence or a souvenir hunter."* |
| 2 | `train-moon-phase` | Upper-Center Window | Starlit Alpine pane frames a **thin waxing crescent moon** | Moon shifted to a **full luminous silver orb** | *"Full moon arrived ahead of schedule through the Alps."* |
| 3 | `train-cloche-knob` | Center-Left Table | Domed silver serving cloche topped with a **round finial** | Finial swapped for a **tiny brass miniature teapot knob** | *"Teapot finial on the dinner cloche—subtle menu hint."* |
| 4 | `train-waiter-tray` | Center Aisle | Tuxedoed waiter balances **two stemmed wine flutes** | Tray carries **three neatly spaced wine flutes** | *"Bonus flute appeared mid-turn—impressive railway balance."* |
| 5 | `train-luggage-strap` | Upper-Right Rack | Leather valise overhead bound by **two parallel straps** | Center buckle shifted—**single middle belt strap** | *"Single luggage strap now—hope the conductor brakes gently."* |
| 6 | `train-napkin-fold` | Lower-Left Table | Starched linen napkin folded in a **tall bishop's mitre** | Napkin folded flat into a **crisp diagonal triangle** | *"Waitstaff downgraded the napkin fold between courses."* |
| 7 | `train-flower-vase` | Lower-Center Table | Slim brass bud vase holds **a single crimson rose** | Rose swapped for **a sprig of golden mimosa blooms** | *"Table centerpiece swapped from rose to mimosa mid-tunnel."* |
| 8 | `train-pocket-chain` | Mid-Right Passenger | Gentleman's waistcoat shows a **looped brass watch chain** | Brass watch chain **completely absent** from waistcoat | *"Missing pocket-watch chain—alert the dining-car sleuth!"* |
| 9 | `train-curtain-tie` | Far-Right Window | Velvet window drape gathered by a **braided gold cord** | Drape hangs **straight and untied** beside the pane | *"Velvet drape unfastened—somebody wanted less mountain view."* |
| 10 | `train-carpet-border` | Lower-Right Aisle | Art-Deco aisle runner patterned with **diamond lozenges** | One runner tile shows a **compass star medallion** | *"Hidden compass medallion woven right into the carpet border."* |

### Nano Banana Plate A Base Prompt
> **Prompt:** `Ultra-HD 16:10 wide European storybook gouache and fine Press Charcoal (#1C1B19) hand-inked architectural interior of a richly paneled Art-Deco Midnight Express Dining Car gliding past snowy Alpine peaks under a crescent moon visible through tall arched windows. Warm golden table lamps illuminate white linen tables, silver serving cloches, crystal goblets, velvet banquettes, brass overhead luggage racks, and tiny two-inch formal passengers and waiters in subtle motion. Exact Plate A anchors: two tassels on upper-left wall lamp; waxing crescent moon in center window; round finial on center-left silver cloche; aisle waiter holding two wine flutes; two-strap leather valise on upper-right rack; tall folded napkin at lower-left table; single crimson rose in lower-center brass vase; looped gold watch chain on mid-right gentleman's waistcoat; tied-back far-right velvet curtain; diamond-lozenge Art-Deco aisle carpet. Rich warm nocturnal jewel palette (#1D4E89, #F0B841, #C23B2B, #266541, #8F5E1E, #F7F3E9), zero 3D CGI plastic, ZERO text, ZERO letters, ZERO numbers, ZERO watermarks.`

---

## SCENE 3 — *THE MINIATURE TOYMAKER'S ATTIC*

- **Self-Rejected Draft #1:** Chaotic bright-primary nursery floor covered in giant plastic blocks and loud clowns → *Childish toy catalog; zero collector charm. REJECTED.*
- **Adult Master-Level Setting:** Timber-beamed European clockmaker-toymaker's garret bathed in slanted dormer skylight — carved wooden marionettes hanging cleanly from rafter crossbars, tin wind-up locomotives on shelving, nested matryoshka dolls, brass music-box cylinders, hand-painted wooden sailboats, drafting blueprints, and miniature artisans polishing gears and woodcarvings.
- **10 Subtle, Palette-Integrated Structural Swaps (Plate A → Plate B):**

| # | Swap ID | Spatial Zone | Plate A (Original) | Plate B (Subtle Structural Swap) | Adult Discovery Punchline (`<= 62c`) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `attic-weathervane` | Dormer Skylight | Silhouetted roof vane outside window points **east (right)** | Weathervane pivoted cleanly **west (left)** | *"Wind shifted across the garret roof while we blinked."* |
| 2 | `attic-marionette-hat` | Upper-Left Rafter | Hanging wooden harlequin puppet wears a **two-point jester cap** | Puppet wears a **tiny cylindrical stove-pipe hat** | *"Harlequin traded bells for formal evening millinery."* |
| 3 | `attic-train-smokestack` | Upper-Center Shelf | Painted tin locomotive has a **tall flared funnel stack** | Funnel replaced by a **stubby flat brass dome** | *"Flared smokestack swapped for a low-bridge brass dome."* |
| 4 | `attic-matryoshka` | Mid-Left Ledge | Row of **four** painted nesting dolls descends left-to-right | Smallest fourth doll missing—only **three** dolls stand | *"Smallest nesting doll crawled back inside its sibling."* |
| 5 | `attic-music-crank` | Center Workbench | Brass music-box cylinder features crank on its **right side** | Winding crank mounted cleanly on the **left side** | *"Music box re-geared backward—plays Chopin in reverse."* |
| 6 | `attic-sailboat-pennant` | Mid-Right Shelf | Carved wooden pond yacht flies a **triangular burgee flag** | Flag replaced by a **swallowtail notched pennant** | *"Regatta pennant notched—subtle admiralty promotion."* |
| 7 | `attic-wood-plane` | Lower-Left Bench | Cast-iron carpenter's plane sits beside **curled wood shavings** | Curled shavings swept cleanly **bare off the timber** | *"Bench swept spotless—rare moment of workshop tidiness."* |
| 8 | `attic-rocking-horse` | Lower-Center Floor | Carved walnut rocking horse sports a **crimson painted saddle** | Saddle painted **deep peacock teal** instead | *"Repainted the saddle peacock teal before the varnish dried."* |
| 9 | `attic-lantern-pane` | Far-Right Post | Hanging brass garret lantern has **diamond leaded muntins** | Lantern glass switched to **plain vertical mullions** | *"Leaded lantern glass swapped for crisp vertical mullions."* |
| 10 | `attic-spool-count` | Lower-Right Basket | Wicker notions basket displays **three** stacked thread spools | Basket holds **four** neatly stacked thread spools | *"One extra silk spool snuck into the notions basket."* |

### Nano Banana Plate A Base Prompt
> **Prompt:** `Ultra-HD 16:10 wide European storybook gouache and fine Press Charcoal (#1C1B19) hand-inked architectural illustration of a sunlit timber-beamed Miniature Toymaker's Attic bathed in slanted golden dormer skylight. Warm aged oak shelves hold antique painted tin locomotives, carved wooden sailboats, brass music boxes, nesting wooden dolls, hanging harlequin marionettes, woodcarving planes, and bustling two-inch miniature artisans polishing clockwork springs. Exact Plate A anchors: silhouette roof weathervane pointing right outside the upper skylight; hanging upper-left marionette in two-point jester cap; upper-center tin locomotive with flared funnel stack; four painted nesting dolls on mid-left ledge; center bench music box with right-side brass crank; mid-right pond yacht flying a triangular flag; lower-left iron wood plane surrounded by curled shavings; lower-center walnut rocking horse with crimson (#C23B2B) saddle; far-right hanging lantern with diamond leaded glass; lower-right wicker basket holding three thread spools. Archival warm gouache palette (#F7F3E9, #F0B841, #C23B2B, #1B6B6E, #1D4E89, #266541, #8F5E1E), crisp hand-inked silhouettes, zero 3D plastic, ZERO text, ZERO letters, ZERO numbers, ZERO watermarks.`
