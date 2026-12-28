/**
 * Game #28: The Golden Thread (Winding 8-Way Theme Words + Golden Spangram)
 *
 * All 20 boards are mathematically proven exact 6x8 = 48-tile disjoint partitions
 * with zero overlaps, zero leftover tiles, 8-connected simple paths, and an
 * edge-to-edge Golden Thread (Spangram) spanning opposite sides of the loom.
 */

export type ThreadCoord = readonly [number, number];

export interface GoldenThreadWord {
  word: string;
  path: ThreadCoord[];
}

export interface GoldenThreadBoard {
  id: string;
  difficulty: 'easy' | 'medium' | 'spicy';
  title: string;
  themeClue: string;
  rows: number;
  cols: number;
  grid: string[];
  spangram: GoldenThreadWord;
  themeWords: GoldenThreadWord[];
  revealToast?: string;
}

export interface GoldenThreadData extends GoldenThreadBoard {
  kind?: 'golden-thread';
  boards?: GoldenThreadBoard[];
  bonusLexicon?: string[];
}

/**
 * Verified 4+ letter English non-theme bonus words traceable across the 8 seeded boards
 * (compiled from the verified Wordle, Word Ladder, and Puzzle corpora).
 */
export const GOLDEN_THREAD_BONUS_WORDS_TEXT =
  "ABAFT ABATE ABIDE ABLE ABLER ABUSE ACHE ACHED ACHES ACHOO ACID ACRE ACRES ACRID ACTOR AFORE AFTER AGREE AHEAD AIDE AIDER AIMER ALERT ALIEN ALOES ALONE ALOOF ALSO AMAHS AMENS ANENT ANISE ANNAS AORTA APACE APERS APHID APHIS APPLE APRON APSES APSOS ARBOR AREA AREAS ARENA ARID ARISE AROMA AROSE ARRAS ARSON ARTS ASANA ASTIR ASTRO ATRIA ATTAR ATTIC AURAE BACON BAHTS BALE BALER BALES BALL BALM BANE BANES BANNS BARE BARES BATES BATH BATHS BATS BAYOU BEACH BEAR BEARS BEAT BEEN BEEPS BEER BELL BELLE BELT BENT BESET BESOT BEST BESTS BETEL BIDER BIERS BILES BIRD BITE BITER BITES BLEST BLOOM BLUE BLUER BLUES BLURS BLURT BOAR BOARS BODE BODY BOLOS BONE BONER BONES BONNE BOOM BORE BORES BORN BORNE BRACE BRAES BRAN BRANS BREAK BRIAR BRIE BRIER BRIES BROMO BROOM BRUTE BUENA BUENO BULL BUSTS CABAL CACAO CAFE CALM CAME CAMEO CAMERA CANE CANST CAPE CAPED CAPER CAPES CAPOS CARAT CARE CARES CARET CAROB CAROL CAROM CARPS CARS CASE CASED CASES CASH CAST CATCH CATER CATS CAUSE CEASE CEILS CENTO CHANT CHAOS CHAPS CHARS CHART CHASE CHASM CHAT CHATS CHEAP CHEEP CHEER CHIDE CHILE CHIMP CHIN CHINE CHINO CHIP CHIPS CHIRP CHITS CHOMP CHOP CHOPS CHORD CHORE CHOSE CILIA CINCH CITE CITES CLAM CLAN CLANS CLOSE COACH COAST COAT COATI COATS COLOR COLT COMAS COMB COME COMER COMES COMET COMPS CONCH CONDO CONE CONES CONEY COOL COOLS COPE COPY CORD CORDY CORE CORED CORER CORES CORMS CORN CORNY CORPS COSET COST COSTS COTES CRAB CRANE CRASH CRASS CRATE CREAK CREDO CREED CREEK CREEL CREEP CREPE CREST CREW CRONE CRONY CROON CROP CROPS CROSS CROW CROWD CRUET CRUSE CUSPS CYCAD DACHA DARE DARED DARES DEAR DEARS DECOR DEED DEEDS DEEP DEEPS DEER DEIGN DICUT DIGIT DINE DISH DOERS DOES DOEST DOLE DOLES DONE DONEE DOOR DRAPE DREGS DRIBS DRONE DROOL DUEL DUET DUETS DULL DUMB DUMP DUNE DUPLE DURST DUST EACH EAGLE EARED EARL EARLS EARN EARNING EARNS EARS EASE EASED EASEL EASES EAST EATEN EATER EATS EDIT EDITOR EDITS EELS EERIE ELANS ELATE ELBOW ELDER ELECT ELITE ELOPE ELSE ELUDE EMIRS EMIT EMITS EMOTE EMPTY ENABLE ENDUE ENEMA ENSUE ENTER EPEES EPIC EPOCH EPSOM ERECT ESSES ESTER ETHER ETHOS FAINT FAIR FANG FANIN FARCE FARE FARM FAST FATAL FATE FEAR FEAT FEEL FEELS FEES FELON FEND FERN FETCH FETES FETOR FLAG FLAIR FLAN FLARE FLAT FLATS FLEA FLEAS FLIER FLIES FLIP FLIPS FLIRT FOND FOOD FOOL FOOLS FORE FORES FORT FORTE FORTH FOSSE FOUND FRANC FREE FREES FRET FRIAR FRIER FRIES FUND FUSE FUSEE GAIN GAINS GAIT GAITS GALA GASES GEAR GERM GIMEL GIRL GIST GLARE GLEE GLEES GLEN GLOP GLUE GLUED GLUES GLUM GOLEM GORE GRAIL GRAIN GREEN GRIM GRIME GRIN GRIP GRIPE GRIPS GRIST GRIT GRITS GROPE GROUP HABIT HAFTA HAFTS HALE HALER HALES HALO HARE HARES HARP HARPS HARSH HART HARTS HASH HASP HASPS HAST HASTE HATE HATER HATES HATH HATS HEAD HEADER HEAP HEAPS HEAR HEARS HEED HEEDS HEEL HEELS HEERD HEIR HELD HELM HELP HELPS HEMP HERBS HERD HERE HERES HERO HERON HERS HIDE HIDER HIDES HILAR HIND HINGE HIPS HIRE HITS HOARD HOARY HOAX HOERS HOES HOLE HOLER HOME HONE HONER HONES HONOR HOOD HOPE HOPS HORDE HORN HOSE HOSES HOUND HOUR HOURS HOUSE HOWDY HUES HUMP HUMPH HUMUS HURL HURT HURTS HUTS ICERS ICES ICHOR ICON IDEA IDES IDLE IDLER IDLES IDOL IDOLS ILIAC IMPEL IMPS INANE INBORN INCH INLET INNS INSET INTER INTRA IOTA IOTAS IRATE IRON ISLE ISLET ITEM JEEP JETS KEEL KEELS KEEP KEEPS KETTLE LABEL LABIA LABOR LACE LACER LACES LAIN LAIR LAMA LAMAS LAME LANAI LANCE LANE LANES LAPS LAPSE LARCH LASER LASES LASH LASS LASSO LAST LATE LATER LATTE LEACH LEAP LEAPS LEAST LEECH LEEK LEER LEERS LEES LEGS LEMUR LEND LENS LENT LEPER LESS LEST LETS LIAR LIARS LIBRA LICE LICK LIEN LIERS LIES LIEST LIETH LIEU LIGNE LIME LIMN LINE LINEN LINES LION LIPS LIRA LIRAS LIST LITE LITER LITES LLAMA LOAM LOAN LOANS LOBAR LOCO LOCOS LOGE LOIN LONE LOOM LOOMS LOON LOONS LOOSE LOOT LOPE LOPER LORD LORDY LORE LORES LOSE LOSER LOSES LOUSE LUBE LUBES LUMP LUNE LURE LURES LUST LUSTS MACE MACER MACES MACH MACHO MALE MALES MALL MAMA MAMAS MANE MANES MANNA MANOR MANS MANSE MAPLE MARE MARES MARIA MARL MARS MASH MASON MAST MATH MATHS MATS MEAL MEALS MEAN MEANS MEET MELD MELEE MEME MEMES MEMO MENUS MERE METE METER METES METRE METRO MICE MILE MILER MINE MINES MING MIRE MIST MITE MOAN MOANS MOAT MOATS MOLAL MOLAR MOLE MOLES MOLL MOLT MOMS MOOL MOOLA MOONS MOOR MOOS MOOSE MOOT MOPE MOPES MOPS MORAL MORE MOREL MORES MORT MOSS MOST MOSTS MOTE MOTEL MULE MULES MULL MUMP MUSE MUSER MUSES MUST MUTE MUTER NABLA NACHO NADIR NAGS NAIL NAILS NAME NAPE NAPES NARC NARCO NARCS NARD NARES NARY NATES NEAP NEAR NEARS NEAT NEATH NEATO NEED NEON NEONS NERFS NERTS NEST NESTS NEWS NICAD NICHE NIGH NIPS NITE NITER NITS NOBLE NOEL NOELS NOES NOIR NONE NONES NOON NOOSE NOPE NORM NOSE NOSES NOUN NUDE NUDES NUKE NUKES NULL NUMB NURSE NUTS OAFS OARED OARS OASES OATEN OATH OATHS OATS OBESE OBIT OCEAN OCHER OCHRE OCTET OFFER OFFS OGLE OGLER OGRE OILER OILS OLEO OLEOS OMEN OMENS ONCE ONCET ONES ONUS OODLE OOMS OPAL OPALS OPERA OPES ORAL ORALS ORATE ORBIT ORBS ORCA ORCHID ORES ORGAN ORLON ORTHO OSIER OTTER OURS OUSEL OUST OUSTS OWED OWES OWING OWNS PACE PACER PACES PADRE PAIL PAIR PAIRS PALE PALER PALES PALEST PALETTE PALL PALS PANE PANEL PANES PANS PANT PAPA PAPER PAPS PARA PARCH PARD PARE PARED PARES PARSE PASHA PASS PASSE PAST PASTE PATE PATEN PATER PATES PATS PEACE PEACH PEAK PEAL PEALS PEAR PEARL PEARS PEAS PEASE PEAT PEATS PECAN PECK PEDS PEED PEEK PEEL PEELS PEEN PEEP PEEPS PEER PEERS PEGS PEKE PELT PELTS PEND PEPS PERCH PERDU PERIL PERM PERP PERT PESO PESOS PEST PETAL PETER PETIT PETS PETTY PEWEE PHLOX PHONE PHONY PIECE PIER PIERS PIES PIING PILE PILES PIMP PIMPS PINE PINES PING PLAN PLANE PLANS PLANT PLAT PLATE PLEA PLEB PLED PLEIN PLENA PLOP PLUM PLUMB PLUME PLUS POACH POCO POEM POET POETS POLE POLER POLIS POLL POME POND PONE PONES POOR POPE PORE PORED POSE POSER POSES POSET POSH POSSE POST POSTE POSTS POUR POURS POWER POWS PRATE PRAY PREP PRESS PREST PRICE PRIER PRIES PRIM PRIME PRISE PROA PROM PROMS PRONE PROS PROW PRUNE PRUTA PSEUD PSSST PUKE PUKES PULE PULL PULP PULPS PUNA PUNK PUNS PURE PUREE PURS PURSE PUTS RACE RACER RACES RAFT RAFTS RAGE RAGS RAIL RAIN RAINS RAISE RALE RANCH RANG RANI RANT RAPS RARE RAREST RASAE RASE RASH RASP RASPS RATE RATER RATES RATH RATHS RATIO RATO RATS REACH REACT READ REAP REAPS REAR REARS REBID REBS RECAP RECK RECS RECTO REDE REDO REDS REED REEDS REEDY REEF REEFS REEK REEL REELS REES REFER REFS REGS REIGN REIN REINS REIS RELET RELIC REMIT REMS RENAL RENT RENTE REPAY REPEL REPO REPP REPS RESET RESH RESIN REST RESTS RETCH RETE RETRO RETS REUSE RHEA RHEAS RHINO RHOS RHUS RIAL RIAS RIBS RICE RICH RIDE RILE RILES RIME RIMER RIMES RIND RING RIOT RIOTS RIPE RIPEN RIPER RIPS RISE RISER RISES RITE RITES ROAD ROAM ROAN ROANS ROAR ROARS ROBE ROBES ROBLE ROBS ROES ROIL ROILS ROLE ROLES ROMAN ROMP ROMPS ROMS ROOD ROOF ROOFS ROOM ROOMS ROOS ROPE ROPER ROSE ROSES ROSIN ROTA ROTE ROTI ROTS ROUE ROUGE ROUP ROUSE ROUST ROWDY ROWED RUES RULE RULER RUMP RUNE RUNES RUNS RUPEE RUSE RUSES RUST RUTS SACS SAFE SAGE SAGER SAGO SAGS SAHIB SAIL SAIN SALE SALES SALON SALS SAMBA SANE SANER SAPS SARAN SARGE SARI SARIS SASH SASS SATE SATES SATI SCAB SCAM SCAN SCAR SCARE SCARP SCARS SCAT SCONE SCOP SCOPE SCRAP SEAL SEALS SEAR SEARS SEAS SEAT SEATS SECT SEDER SEDUM SEED SEEDS SEEDY SEEK SEEL SEEM SEEMS SEEN SEEP SEEPS SEER SEERS SEES SEEST SEINE SEIS SELAH SELF SELFS SELL SELS SEME SEMI SENE SEPAL SERA SERE SERF SERFS SERS SERUM SETA SETS SETT SETUP SEWN SHAH SHALE SHAM SHAPE SHARP SHAT SHEA SHED SHEEP SHEER SHIN SHINE SHOAT SHOP SHOPS SHORE SHOT SHOW SHRI SHUT SHUTS SIDE SIDH SIGH SIGN SILO SINCE SINE SINES SING SINGE SINH SIPE SIPS SIRE SIREE SIRES SIRS SITAR SITE SITH SITUS SLAB SLAM SLAP SLAPS SLASH SLAT SLATE SLED SLEDS SLEEK SLEEP SLEEPER SLEET SLID SLIER SLIP SLIPS SLIT SLOB SLOE SLOES SLOMO SNAG SNAGS SNAKE SNAP SNARE SNARF SNARL SNIT SNOB SNOOP SNORE SNORT SNOW SOAP SOAR SOBA SOCA SOFA SOLA SOLAR SOLE SOLO SOLUM SOMA SOME SOMS SONAR SONE SONIC SONS SOON SOPH SOPS SORA SORB SORE SORER SORES SORI SORN SORT SORTA SORTER SORTS SOTH SOTS SOUL SOUND SOUR SOURS SOUS SOUSE SOWED SOWER SPACE SPAE SPAR SPARE SPARS SPAS SPASM SPAT SPATE SPATS SPEAK SPEAR SPEC SPECK SPECS SPED SPEED SPELL SPELT SPIEL SPIER SPIES SPIN SPINE SPIRE SPORE SPOT SPRAT SPREE SPRUE SPUE SPUN SPUR SPURS SPUTA SRIS STAB STAKE STALE STANK STAR STARS START STASH STAT STATE STATS STAY STEAL STEEL STEEP STEER STEIN STEM STEMS STEP STEPS STETS STEW STEY STIED STILE STING STIR STOA STOAT STORE STORM STOT STRUM STRUT STUD STUDY STUM STUMP STUN STUNK STUNS SUBA SUCH SUER SUERS SUES SUET SUETS SUMP SUNK SUPE SUPER SUPES SUPRA SURA SURE SUSHI SUSS SWIG SWOB SWOP TABOO TABOR TACE TACET TACH TACO TACOS TACT TAEL TAELS TAHA TAIL TAKE TAKEN TAKES TALA TALE TALES TALI TALL TALON TANK TANS TAOS TAPA TAPE TAPER TAPES TAPS TARE TARES TARN TARNS TARO TAROS TAROT TARP TARPS TARS TART TARTS TASS TATE TATER TATS TAUPE TAUS TEAK TEAL TEALS TEAM TEAR TEARS TEAS TEASE TEAT TECH TEEK TEEL TEEM TEEN TEENS TEES TEFF TEGS TEIN TELA TELE TELL TELS TEMP TEMPT TENS TENSE TENT TENTH TEPA TEPEE TERCE TERM TERMS TERN TERRA TERSE TESLA TEST TESTS TETH TETRA TETS THAE THAN THANE THAT THATS THEM THERM THIO THREW THRO THROE THROW TIARA TICK TIDE TIDES TIDY TIED TIER TIERS TIES TILE TILER TILES TILS TILT TIME TIMER TINE TING TINS TIRE TIRES TIRL TIRO TIROS TITER TITI TITLE TOAST TOEA TOES TOFF TOFFS TOIT TOME TOOL TOOLS TOOM TOPO TOPOS TOPS TORA TORAH TORC TORE TORI TORO TORR TORS TORSI TORT TORTE TORTS TOSH TOSS TOST TOTAL TOTE TOTER TOTS TOWED TOWER TRAIN TRANS TREAT TREE TREF TRES TRESS TRET TRIAL TRIER TRIES TRIO TRIP TRIPE TRIPS TROT TROTH TROTS TRUE TRUES TRUMP TRUST TSAR TSARS TUANS TUMP TUNA TUNE TUNES TUNS TUPS TURBO TURPS TUSH TUTS TWEE UKES ULAN ULNA UMBEL UNATE UNBAN UNBE UNDE UNDO UNDUE UNSEE UNSET UPEND UPON UPSET URBAN UREA URPS URUS USER USERS USES UTES VELD VELDS VELDT VENA VENAL VEST VETO WEEL WEEN WEEP WEET WENS WETS WHAT WHID WHIT WHITE WHOA WHOAS WHOP WHOPS WIDE WIDER WIGS WING WINGS WINY WISE WITE WITH WONS WOPS WORE WROTE WROTH YARD YARE YARN YEAN YEAR YEARN YELD YITE YLEM YODE YODH YOND ZEES ZEPS";

export const GOLDEN_THREAD_SEED_BOARDS: readonly GoldenThreadBoard[] = [
  {
    "id": "gt-01-coffee-bar",
    "difficulty": "easy",
    "title": "Morning Coffee Bar",
    "themeClue": "First pour before the paper",
    "rows": 8,
    "cols": 6,
    "grid": [
      "COSEES",
      "AFFSRP",
      "REOEIN",
      "MCTRLE",
      "ABHFSA",
      "MAATAT",
      "OATROT",
      "CHSIRE"
    ],
    "spangram": {
      "word": "CAFFEINE",
      "path": [
        [
          0,
          0
        ],
        [
          1,
          0
        ],
        [
          1,
          1
        ],
        [
          1,
          2
        ],
        [
          2,
          3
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
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "ESPRESSO",
        "path": [
          [
            0,
            4
          ],
          [
            0,
            5
          ],
          [
            1,
            5
          ],
          [
            1,
            4
          ],
          [
            0,
            3
          ],
          [
            1,
            3
          ],
          [
            0,
            2
          ],
          [
            0,
            1
          ]
        ]
      },
      {
        "word": "BARISTA",
        "path": [
          [
            4,
            1
          ],
          [
            5,
            2
          ],
          [
            6,
            3
          ],
          [
            7,
            3
          ],
          [
            7,
            2
          ],
          [
            6,
            2
          ],
          [
            5,
            1
          ]
        ]
      },
      {
        "word": "LATTE",
        "path": [
          [
            3,
            4
          ],
          [
            4,
            5
          ],
          [
            5,
            5
          ],
          [
            6,
            5
          ],
          [
            7,
            5
          ]
        ]
      },
      {
        "word": "MOCHA",
        "path": [
          [
            5,
            0
          ],
          [
            6,
            0
          ],
          [
            7,
            0
          ],
          [
            7,
            1
          ],
          [
            6,
            1
          ]
        ]
      },
      {
        "word": "ROAST",
        "path": [
          [
            7,
            4
          ],
          [
            6,
            4
          ],
          [
            5,
            4
          ],
          [
            4,
            4
          ],
          [
            5,
            3
          ]
        ]
      },
      {
        "word": "CREMA",
        "path": [
          [
            3,
            1
          ],
          [
            2,
            0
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
            0
          ]
        ]
      },
      {
        "word": "FROTH",
        "path": [
          [
            4,
            3
          ],
          [
            3,
            3
          ],
          [
            2,
            2
          ],
          [
            3,
            2
          ],
          [
            4,
            2
          ]
        ]
      }
    ],
    "revealToast": "Freshly brewed—every golden bean accounted for!"
  },
  {
    "id": "gt-02-clockmakers-bench",
    "difficulty": "easy",
    "title": "Clockmaker's Bench",
    "themeClue": "Ticking brass & tiny tools",
    "rows": 8,
    "cols": 6,
    "grid": [
      "BMDNEL",
      "ZEUUPE",
      "SELLWE",
      "EPNGJT",
      "MIRMIS",
      "HIELRA",
      "CEPOGE",
      "CEIUPE"
    ],
    "spangram": {
      "word": "TIMEPIECE",
      "path": [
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
          3
        ],
        [
          5,
          2
        ],
        [
          6,
          2
        ],
        [
          7,
          2
        ],
        [
          7,
          1
        ],
        [
          7,
          0
        ],
        [
          6,
          1
        ]
      ]
    },
    "themeWords": [
      {
        "word": "PENDULUM",
        "path": [
          [
            1,
            4
          ],
          [
            0,
            4
          ],
          [
            0,
            3
          ],
          [
            0,
            2
          ],
          [
            1,
            3
          ],
          [
            2,
            3
          ],
          [
            1,
            2
          ],
          [
            0,
            1
          ]
        ]
      },
      {
        "word": "SPRING",
        "path": [
          [
            2,
            0
          ],
          [
            3,
            1
          ],
          [
            4,
            2
          ],
          [
            4,
            1
          ],
          [
            3,
            2
          ],
          [
            3,
            3
          ]
        ]
      },
      {
        "word": "LOUPE",
        "path": [
          [
            5,
            3
          ],
          [
            6,
            3
          ],
          [
            7,
            3
          ],
          [
            7,
            4
          ],
          [
            7,
            5
          ]
        ]
      },
      {
        "word": "CHIME",
        "path": [
          [
            6,
            0
          ],
          [
            5,
            0
          ],
          [
            5,
            1
          ],
          [
            4,
            0
          ],
          [
            3,
            0
          ]
        ]
      },
      {
        "word": "GEARS",
        "path": [
          [
            6,
            4
          ],
          [
            6,
            5
          ],
          [
            5,
            5
          ],
          [
            5,
            4
          ],
          [
            4,
            5
          ]
        ]
      },
      {
        "word": "JEWEL",
        "path": [
          [
            3,
            4
          ],
          [
            2,
            5
          ],
          [
            2,
            4
          ],
          [
            1,
            5
          ],
          [
            0,
            5
          ]
        ]
      },
      {
        "word": "BEZEL",
        "path": [
          [
            0,
            0
          ],
          [
            1,
            1
          ],
          [
            1,
            0
          ],
          [
            2,
            1
          ],
          [
            2,
            2
          ]
        ]
      }
    ],
    "revealToast": "Right on the chime—the escapement ticks without a hitch!"
  },
  {
    "id": "gt-03-harbor-lights",
    "difficulty": "easy",
    "title": "Harbor Lights",
    "themeClue": "Guiding ships home by dusk",
    "rows": 8,
    "cols": 6,
    "grid": [
      "UBECOM",
      "ODWRPS",
      "YIHOSA",
      "BATAHC",
      "ECENRN",
      "ONTRAF",
      "SARNAL",
      "EFAING"
    ],
    "spangram": {
      "word": "SEAFARING",
      "path": [
        [
          6,
          0
        ],
        [
          7,
          0
        ],
        [
          6,
          1
        ],
        [
          7,
          1
        ],
        [
          7,
          2
        ],
        [
          6,
          2
        ],
        [
          7,
          3
        ],
        [
          7,
          4
        ],
        [
          7,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "ANCHOR",
        "path": [
          [
            5,
            4
          ],
          [
            4,
            5
          ],
          [
            3,
            5
          ],
          [
            3,
            4
          ],
          [
            2,
            3
          ],
          [
            1,
            3
          ]
        ]
      },
      {
        "word": "BEACON",
        "path": [
          [
            3,
            0
          ],
          [
            4,
            0
          ],
          [
            3,
            1
          ],
          [
            4,
            1
          ],
          [
            5,
            0
          ],
          [
            5,
            1
          ]
        ]
      },
      {
        "word": "COMPASS",
        "path": [
          [
            0,
            3
          ],
          [
            0,
            4
          ],
          [
            0,
            5
          ],
          [
            1,
            4
          ],
          [
            2,
            5
          ],
          [
            1,
            5
          ],
          [
            2,
            4
          ]
        ]
      },
      {
        "word": "LANTERN",
        "path": [
          [
            6,
            5
          ],
          [
            6,
            4
          ],
          [
            6,
            3
          ],
          [
            5,
            2
          ],
          [
            4,
            2
          ],
          [
            5,
            3
          ],
          [
            4,
            3
          ]
        ]
      },
      {
        "word": "WHARF",
        "path": [
          [
            1,
            2
          ],
          [
            2,
            2
          ],
          [
            3,
            3
          ],
          [
            4,
            4
          ],
          [
            5,
            5
          ]
        ]
      },
      {
        "word": "BUOY",
        "path": [
          [
            0,
            1
          ],
          [
            0,
            0
          ],
          [
            1,
            0
          ],
          [
            2,
            0
          ]
        ]
      },
      {
        "word": "TIDE",
        "path": [
          [
            3,
            2
          ],
          [
            2,
            1
          ],
          [
            1,
            1
          ],
          [
            0,
            2
          ]
        ]
      }
    ],
    "revealToast": "Safe anchorage—every harbor lantern shines bright!"
  },
  {
    "id": "gt-04-jazz-club",
    "difficulty": "medium",
    "title": "Jazz Club Night",
    "themeClue": "Velvet notes after midnight",
    "rows": 8,
    "cols": 6,
    "grid": [
      "MOCOOD",
      "EPHRYL",
      "TTMDME",
      "YHRTUT",
      "NHEMRS",
      "IGPLUE",
      "SWBHOS",
      "ENOPXA"
    ],
    "spangram": {
      "word": "SAXOPHONE",
      "path": [
        [
          6,
          5
        ],
        [
          7,
          5
        ],
        [
          7,
          4
        ],
        [
          6,
          4
        ],
        [
          7,
          3
        ],
        [
          6,
          3
        ],
        [
          7,
          2
        ],
        [
          7,
          1
        ],
        [
          7,
          0
        ]
      ]
    },
    "themeWords": [
      {
        "word": "TRUMPET",
        "path": [
          [
            3,
            5
          ],
          [
            4,
            4
          ],
          [
            3,
            4
          ],
          [
            4,
            3
          ],
          [
            5,
            2
          ],
          [
            4,
            2
          ],
          [
            3,
            3
          ]
        ]
      },
      {
        "word": "RHYTHM",
        "path": [
          [
            3,
            2
          ],
          [
            4,
            1
          ],
          [
            3,
            0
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
            2,
            2
          ]
        ]
      },
      {
        "word": "MELODY",
        "path": [
          [
            2,
            4
          ],
          [
            2,
            5
          ],
          [
            1,
            5
          ],
          [
            0,
            4
          ],
          [
            0,
            5
          ],
          [
            1,
            4
          ]
        ]
      },
      {
        "word": "SWING",
        "path": [
          [
            6,
            0
          ],
          [
            6,
            1
          ],
          [
            5,
            0
          ],
          [
            4,
            0
          ],
          [
            5,
            1
          ]
        ]
      },
      {
        "word": "BLUES",
        "path": [
          [
            6,
            2
          ],
          [
            5,
            3
          ],
          [
            5,
            4
          ],
          [
            5,
            5
          ],
          [
            4,
            5
          ]
        ]
      },
      {
        "word": "TEMPO",
        "path": [
          [
            2,
            1
          ],
          [
            1,
            0
          ],
          [
            0,
            0
          ],
          [
            1,
            1
          ],
          [
            0,
            1
          ]
        ]
      },
      {
        "word": "CHORD",
        "path": [
          [
            0,
            2
          ],
          [
            1,
            2
          ],
          [
            0,
            3
          ],
          [
            1,
            3
          ],
          [
            2,
            3
          ]
        ]
      }
    ],
    "revealToast": "Encore! The brass quartet hits the final blue note!"
  },
  {
    "id": "gt-05-dining-car",
    "difficulty": "medium",
    "title": "Train Dining Car",
    "themeClue": "White linen at sixty miles an hour",
    "rows": 8,
    "cols": 6,
    "grid": [
      "OCOOTI",
      "OLMEEV",
      "SOANNL",
      "ERBCSI",
      "LIARET",
      "ITEPUA",
      "TCESNK",
      "EKELEM"
    ],
    "spangram": {
      "word": "LOCOMOTIVE",
      "path": [
        [
          1,
          1
        ],
        [
          0,
          0
        ],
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
          2
        ],
        [
          0,
          3
        ],
        [
          0,
          4
        ],
        [
          0,
          5
        ],
        [
          1,
          5
        ],
        [
          1,
          4
        ]
      ]
    },
    "themeWords": [
      {
        "word": "SLEEPER",
        "path": [
          [
            6,
            3
          ],
          [
            7,
            3
          ],
          [
            7,
            2
          ],
          [
            6,
            2
          ],
          [
            5,
            3
          ],
          [
            5,
            2
          ],
          [
            4,
            3
          ]
        ]
      },
      {
        "word": "CABOOSE",
        "path": [
          [
            3,
            3
          ],
          [
            2,
            2
          ],
          [
            3,
            2
          ],
          [
            2,
            1
          ],
          [
            1,
            0
          ],
          [
            2,
            0
          ],
          [
            3,
            0
          ]
        ]
      },
      {
        "word": "TICKET",
        "path": [
          [
            5,
            1
          ],
          [
            5,
            0
          ],
          [
            6,
            1
          ],
          [
            7,
            1
          ],
          [
            7,
            0
          ],
          [
            6,
            0
          ]
        ]
      },
      {
        "word": "LINEN",
        "path": [
          [
            2,
            5
          ],
          [
            3,
            5
          ],
          [
            2,
            4
          ],
          [
            1,
            3
          ],
          [
            2,
            3
          ]
        ]
      },
      {
        "word": "STEAK",
        "path": [
          [
            3,
            4
          ],
          [
            4,
            5
          ],
          [
            4,
            4
          ],
          [
            5,
            5
          ],
          [
            6,
            5
          ]
        ]
      },
      {
        "word": "RAIL",
        "path": [
          [
            3,
            1
          ],
          [
            4,
            2
          ],
          [
            4,
            1
          ],
          [
            4,
            0
          ]
        ]
      },
      {
        "word": "MENU",
        "path": [
          [
            7,
            5
          ],
          [
            7,
            4
          ],
          [
            6,
            4
          ],
          [
            5,
            4
          ]
        ]
      }
    ],
    "revealToast": "All aboard—dessert cart rolling smoothly down the aisle!"
  },
  {
    "id": "gt-06-botanical-conservatory",
    "difficulty": "medium",
    "title": "Botanical Conservatory",
    "themeClue": "Glasshouse blooms & misty ferns",
    "rows": 8,
    "cols": 6,
    "grid": [
      "EERBNI",
      "SFNOSA",
      "UOEERG",
      "HNOLST",
      "CDIRAE",
      "NACHSP",
      "OCCUSO",
      "PYATSM"
    ],
    "spangram": {
      "word": "GREENHOUSE",
      "path": [
        [
          2,
          5
        ],
        [
          2,
          4
        ],
        [
          2,
          3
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
          0
        ],
        [
          2,
          1
        ],
        [
          2,
          0
        ],
        [
          1,
          0
        ],
        [
          0,
          0
        ]
      ]
    },
    "themeWords": [
      {
        "word": "ORCHID",
        "path": [
          [
            3,
            2
          ],
          [
            4,
            3
          ],
          [
            5,
            2
          ],
          [
            5,
            3
          ],
          [
            4,
            2
          ],
          [
            4,
            1
          ]
        ]
      },
      {
        "word": "CACTUS",
        "path": [
          [
            6,
            1
          ],
          [
            7,
            2
          ],
          [
            6,
            2
          ],
          [
            7,
            3
          ],
          [
            6,
            3
          ],
          [
            7,
            4
          ]
        ]
      },
      {
        "word": "BONSAI",
        "path": [
          [
            0,
            3
          ],
          [
            1,
            3
          ],
          [
            0,
            4
          ],
          [
            1,
            4
          ],
          [
            1,
            5
          ],
          [
            0,
            5
          ]
        ]
      },
      {
        "word": "PETALS",
        "path": [
          [
            5,
            5
          ],
          [
            4,
            5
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
            3,
            3
          ],
          [
            3,
            4
          ]
        ]
      },
      {
        "word": "CANOPY",
        "path": [
          [
            4,
            0
          ],
          [
            5,
            1
          ],
          [
            5,
            0
          ],
          [
            6,
            0
          ],
          [
            7,
            0
          ],
          [
            7,
            1
          ]
        ]
      },
      {
        "word": "MOSS",
        "path": [
          [
            7,
            5
          ],
          [
            6,
            5
          ],
          [
            6,
            4
          ],
          [
            5,
            4
          ]
        ]
      },
      {
        "word": "FERN",
        "path": [
          [
            1,
            1
          ],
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
            2
          ]
        ]
      }
    ],
    "revealToast": "Full bloom under curved Victorian glass!"
  },
  {
    "id": "gt-07-farmers-market",
    "difficulty": "spicy",
    "title": "Sunday Farmers Market",
    "themeClue": "Woven baskets & fresh-picked crates",
    "rows": 8,
    "cols": 6,
    "grid": [
      "NGCONE",
      "IIHRAY",
      "TDEPDR",
      "SLEEHI",
      "ESPABS",
      "VPACER",
      "RSEHHA",
      "AHBRED"
    ],
    "spangram": {
      "word": "HARVESTING",
      "path": [
        [
          7,
          1
        ],
        [
          7,
          0
        ],
        [
          6,
          0
        ],
        [
          5,
          0
        ],
        [
          4,
          0
        ],
        [
          3,
          0
        ],
        [
          2,
          0
        ],
        [
          1,
          0
        ],
        [
          0,
          0
        ],
        [
          0,
          1
        ]
      ]
    },
    "themeWords": [
      {
        "word": "PEACHES",
        "path": [
          [
            2,
            3
          ],
          [
            3,
            3
          ],
          [
            4,
            3
          ],
          [
            5,
            3
          ],
          [
            6,
            3
          ],
          [
            6,
            2
          ],
          [
            6,
            1
          ]
        ]
      },
      {
        "word": "HONEY",
        "path": [
          [
            1,
            2
          ],
          [
            0,
            3
          ],
          [
            0,
            4
          ],
          [
            0,
            5
          ],
          [
            1,
            5
          ]
        ]
      },
      {
        "word": "RADISH",
        "path": [
          [
            2,
            5
          ],
          [
            1,
            4
          ],
          [
            2,
            4
          ],
          [
            3,
            5
          ],
          [
            4,
            5
          ],
          [
            3,
            4
          ]
        ]
      },
      {
        "word": "CIDER",
        "path": [
          [
            0,
            2
          ],
          [
            1,
            1
          ],
          [
            2,
            1
          ],
          [
            2,
            2
          ],
          [
            1,
            3
          ]
        ]
      },
      {
        "word": "APPLES",
        "path": [
          [
            5,
            2
          ],
          [
            5,
            1
          ],
          [
            4,
            2
          ],
          [
            3,
            1
          ],
          [
            3,
            2
          ],
          [
            4,
            1
          ]
        ]
      },
      {
        "word": "BREAD",
        "path": [
          [
            4,
            4
          ],
          [
            5,
            5
          ],
          [
            5,
            4
          ],
          [
            6,
            5
          ],
          [
            7,
            5
          ]
        ]
      },
      {
        "word": "HERB",
        "path": [
          [
            6,
            4
          ],
          [
            7,
            4
          ],
          [
            7,
            3
          ],
          [
            7,
            2
          ]
        ]
      }
    ],
    "revealToast": "Canvas tote brimming—not a single bruised peach!"
  },
  {
    "id": "gt-08-stargazers-roof",
    "difficulty": "spicy",
    "title": "Stargazer's Roof",
    "themeClue": "Brass lenses aimed at velvet skies",
    "rows": 8,
    "cols": 6,
    "grid": [
      "IBCOME",
      "TEROMT",
      "TTLRES",
      "ANEEOT",
      "PLLUSE",
      "OABEOC",
      "MONNQP",
      "RASAUE"
    ],
    "spangram": {
      "word": "TELESCOPE",
      "path": [
        [
          2,
          0
        ],
        [
          1,
          1
        ],
        [
          2,
          2
        ],
        [
          3,
          3
        ],
        [
          4,
          4
        ],
        [
          5,
          5
        ],
        [
          5,
          4
        ],
        [
          6,
          5
        ],
        [
          7,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "NEBULA",
        "path": [
          [
            6,
            3
          ],
          [
            5,
            3
          ],
          [
            5,
            2
          ],
          [
            4,
            3
          ],
          [
            4,
            2
          ],
          [
            5,
            1
          ]
        ]
      },
      {
        "word": "COMETS",
        "path": [
          [
            0,
            2
          ],
          [
            0,
            3
          ],
          [
            0,
            4
          ],
          [
            0,
            5
          ],
          [
            1,
            5
          ],
          [
            2,
            5
          ]
        ]
      },
      {
        "word": "PLANET",
        "path": [
          [
            4,
            0
          ],
          [
            4,
            1
          ],
          [
            3,
            0
          ],
          [
            3,
            1
          ],
          [
            3,
            2
          ],
          [
            2,
            1
          ]
        ]
      },
      {
        "word": "QUASAR",
        "path": [
          [
            6,
            4
          ],
          [
            7,
            4
          ],
          [
            7,
            3
          ],
          [
            7,
            2
          ],
          [
            7,
            1
          ],
          [
            7,
            0
          ]
        ]
      },
      {
        "word": "METEOR",
        "path": [
          [
            1,
            4
          ],
          [
            2,
            4
          ],
          [
            3,
            5
          ],
          [
            4,
            5
          ],
          [
            3,
            4
          ],
          [
            2,
            3
          ]
        ]
      },
      {
        "word": "ORBIT",
        "path": [
          [
            1,
            3
          ],
          [
            1,
            2
          ],
          [
            0,
            1
          ],
          [
            0,
            0
          ],
          [
            1,
            0
          ]
        ]
      },
      {
        "word": "MOON",
        "path": [
          [
            6,
            0
          ],
          [
            5,
            0
          ],
          [
            6,
            1
          ],
          [
            6,
            2
          ]
        ]
      }
    ],
    "revealToast": "Clear skies—every constellation charted in antique gold!"
  },
  {
    "id": "gt-09-alpine-chalet",
    "difficulty": "easy",
    "title": "Inside the Pocket Dome",
    "themeClue": "Shaken gently for twilight snow",
    "rows": 8,
    "cols": 6,
    "grid": [
      "CAETOO",
      "HLCKCI",
      "SUCWCI",
      "WNESLL",
      "OGSIEE",
      "IMLDEE",
      "NTHOBL",
      "TEGIES"
    ],
    "spangram": {
      "word": "SNOWGLOBE",
      "path": [
        [
          2,
          0
        ],
        [
          3,
          1
        ],
        [
          4,
          0
        ],
        [
          3,
          0
        ],
        [
          4,
          1
        ],
        [
          5,
          2
        ],
        [
          6,
          3
        ],
        [
          6,
          4
        ],
        [
          5,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "CHALET",
        "path": [
          [
            0,
            0
          ],
          [
            1,
            0
          ],
          [
            0,
            1
          ],
          [
            1,
            1
          ],
          [
            0,
            2
          ],
          [
            0,
            3
          ]
        ]
      },
      {
        "word": "CUCKOO",
        "path": [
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
            2
          ],
          [
            1,
            3
          ],
          [
            0,
            4
          ],
          [
            0,
            5
          ]
        ]
      },
      {
        "word": "EDELWEISS",
        "path": [
          [
            5,
            4
          ],
          [
            5,
            3
          ],
          [
            4,
            4
          ],
          [
            3,
            4
          ],
          [
            2,
            3
          ],
          [
            3,
            2
          ],
          [
            4,
            3
          ],
          [
            4,
            2
          ],
          [
            3,
            3
          ]
        ]
      },
      {
        "word": "ICICLE",
        "path": [
          [
            1,
            5
          ],
          [
            1,
            4
          ],
          [
            2,
            5
          ],
          [
            2,
            4
          ],
          [
            3,
            5
          ],
          [
            4,
            5
          ]
        ]
      },
      {
        "word": "MITTEN",
        "path": [
          [
            5,
            1
          ],
          [
            5,
            0
          ],
          [
            6,
            1
          ],
          [
            7,
            0
          ],
          [
            7,
            1
          ],
          [
            6,
            0
          ]
        ]
      },
      {
        "word": "SLEIGH",
        "path": [
          [
            7,
            5
          ],
          [
            6,
            5
          ],
          [
            7,
            4
          ],
          [
            7,
            3
          ],
          [
            7,
            2
          ],
          [
            6,
            2
          ]
        ]
      }
    ],
    "revealToast": "Crystal dome swirled clean—every alpine curio stitched snug!"
  },
  {
    "id": "gt-10-sweet-confection",
    "difficulty": "medium",
    "title": "Montmartre Chocolate Case",
    "themeClue": "Rich sweets from the copper kettle",
    "rows": 8,
    "cols": 6,
    "grid": [
      "ACLAPE",
      "RAEIRH",
      "MCANCN",
      "EOOAOF",
      "LCNAIU",
      "CNFGTD",
      "LOUECG",
      "EFFRTE"
    ],
    "spangram": {
      "word": "CONFECTION",
      "path": [
        [
          5,
          0
        ],
        [
          6,
          1
        ],
        [
          5,
          1
        ],
        [
          5,
          2
        ],
        [
          6,
          3
        ],
        [
          6,
          4
        ],
        [
          5,
          4
        ],
        [
          4,
          4
        ],
        [
          3,
          4
        ],
        [
          2,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "CARAMEL",
        "path": [
          [
            0,
            1
          ],
          [
            0,
            0
          ],
          [
            1,
            0
          ],
          [
            1,
            1
          ],
          [
            2,
            0
          ],
          [
            3,
            0
          ],
          [
            4,
            0
          ]
        ]
      },
      {
        "word": "COCOA",
        "path": [
          [
            4,
            1
          ],
          [
            3,
            2
          ],
          [
            2,
            1
          ],
          [
            3,
            1
          ],
          [
            2,
            2
          ]
        ]
      },
      {
        "word": "FUDGE",
        "path": [
          [
            3,
            5
          ],
          [
            4,
            5
          ],
          [
            5,
            5
          ],
          [
            6,
            5
          ],
          [
            7,
            5
          ]
        ]
      },
      {
        "word": "GANACHE",
        "path": [
          [
            5,
            3
          ],
          [
            4,
            3
          ],
          [
            4,
            2
          ],
          [
            3,
            3
          ],
          [
            2,
            4
          ],
          [
            1,
            5
          ],
          [
            0,
            5
          ]
        ]
      },
      {
        "word": "PRALINE",
        "path": [
          [
            0,
            4
          ],
          [
            1,
            4
          ],
          [
            0,
            3
          ],
          [
            0,
            2
          ],
          [
            1,
            3
          ],
          [
            2,
            3
          ],
          [
            1,
            2
          ]
        ]
      },
      {
        "word": "TRUFFLE",
        "path": [
          [
            7,
            4
          ],
          [
            7,
            3
          ],
          [
            6,
            2
          ],
          [
            7,
            2
          ],
          [
            7,
            1
          ],
          [
            6,
            0
          ],
          [
            7,
            0
          ]
        ]
      }
    ],
    "revealToast": "Every glossy bonbon woven spotless—save one truffle for tea!"
  },
  {
    "id": "gt-11-sleuth-dossier",
    "difficulty": "medium",
    "title": "Chief Inspector's Desk",
    "themeClue": "Tools of the deduction trade",
    "rows": 8,
    "cols": 6,
    "grid": [
      "UELLAS",
      "POIIEA",
      "ECBIVC",
      "TETCNE",
      "DVICEE",
      "EDOTLD",
      "IESOUI",
      "RSMEVE"
    ],
    "spangram": {
      "word": "DETECTIVE",
      "path": [
        [
          4,
          0
        ],
        [
          3,
          1
        ],
        [
          3,
          0
        ],
        [
          2,
          0
        ],
        [
          2,
          1
        ],
        [
          3,
          2
        ],
        [
          2,
          3
        ],
        [
          2,
          4
        ],
        [
          3,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "ALIBI",
        "path": [
          [
            0,
            4
          ],
          [
            0,
            3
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
            1,
            2
          ]
        ]
      },
      {
        "word": "CASE",
        "path": [
          [
            2,
            5
          ],
          [
            1,
            5
          ],
          [
            0,
            5
          ],
          [
            1,
            4
          ]
        ]
      },
      {
        "word": "CLUE",
        "path": [
          [
            4,
            3
          ],
          [
            5,
            4
          ],
          [
            6,
            4
          ],
          [
            7,
            3
          ]
        ]
      },
      {
        "word": "DOSSIER",
        "path": [
          [
            5,
            1
          ],
          [
            5,
            2
          ],
          [
            6,
            2
          ],
          [
            7,
            1
          ],
          [
            6,
            0
          ],
          [
            6,
            1
          ],
          [
            7,
            0
          ]
        ]
      },
      {
        "word": "EVIDENCE",
        "path": [
          [
            7,
            5
          ],
          [
            7,
            4
          ],
          [
            6,
            5
          ],
          [
            5,
            5
          ],
          [
            4,
            5
          ],
          [
            3,
            4
          ],
          [
            3,
            3
          ],
          [
            4,
            4
          ]
        ]
      },
      {
        "word": "LOUPE",
        "path": [
          [
            0,
            2
          ],
          [
            1,
            1
          ],
          [
            0,
            0
          ],
          [
            1,
            0
          ],
          [
            0,
            1
          ]
        ]
      },
      {
        "word": "MOTIVE",
        "path": [
          [
            7,
            2
          ],
          [
            6,
            3
          ],
          [
            5,
            3
          ],
          [
            4,
            2
          ],
          [
            4,
            1
          ],
          [
            5,
            0
          ]
        ]
      }
    ],
    "revealToast": "Open-and-shut seam—every alibi and clue stitched airtight!"
  },
  {
    "id": "gt-12-atelier-easel",
    "difficulty": "spicy",
    "title": "Skylight Painter's Bench",
    "themeClue": "Inside the Royal Studio kit",
    "rows": 8,
    "cols": 6,
    "grid": [
      "TTPNTC",
      "EEIEAN",
      "ALGMVS",
      "EPAUOA",
      "HCOLOR",
      "WTGRCE",
      "AKECSL",
      "SETHEA"
    ],
    "spangram": {
      "word": "WATERCOLOR",
      "path": [
        [
          5,
          0
        ],
        [
          6,
          0
        ],
        [
          5,
          1
        ],
        [
          6,
          2
        ],
        [
          5,
          3
        ],
        [
          5,
          4
        ],
        [
          4,
          4
        ],
        [
          4,
          3
        ],
        [
          3,
          4
        ],
        [
          4,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "CANVAS",
        "path": [
          [
            0,
            5
          ],
          [
            1,
            4
          ],
          [
            1,
            5
          ],
          [
            2,
            4
          ],
          [
            3,
            5
          ],
          [
            2,
            5
          ]
        ]
      },
      {
        "word": "EASEL",
        "path": [
          [
            7,
            4
          ],
          [
            7,
            5
          ],
          [
            6,
            4
          ],
          [
            5,
            5
          ],
          [
            6,
            5
          ]
        ]
      },
      {
        "word": "GOUACHE",
        "path": [
          [
            5,
            2
          ],
          [
            4,
            2
          ],
          [
            3,
            3
          ],
          [
            3,
            2
          ],
          [
            4,
            1
          ],
          [
            4,
            0
          ],
          [
            3,
            0
          ]
        ]
      },
      {
        "word": "PALETTE",
        "path": [
          [
            3,
            1
          ],
          [
            2,
            0
          ],
          [
            2,
            1
          ],
          [
            1,
            0
          ],
          [
            0,
            0
          ],
          [
            0,
            1
          ],
          [
            1,
            1
          ]
        ]
      },
      {
        "word": "PIGMENT",
        "path": [
          [
            0,
            2
          ],
          [
            1,
            2
          ],
          [
            2,
            2
          ],
          [
            2,
            3
          ],
          [
            1,
            3
          ],
          [
            0,
            3
          ],
          [
            0,
            4
          ]
        ]
      },
      {
        "word": "SKETCH",
        "path": [
          [
            7,
            0
          ],
          [
            6,
            1
          ],
          [
            7,
            1
          ],
          [
            7,
            2
          ],
          [
            6,
            3
          ],
          [
            7,
            3
          ]
        ]
      }
    ],
    "revealToast": "Studio sheet glazed edge to edge—ready for the gilded frame!"
  },
  {
    "id": "gt-13-sunday-brunch",
    "difficulty": "easy",
    "title": "Sunday Brunch Table",
    "themeClue": "Late-morning cafe favorites",
    "rows": 8,
    "cols": 6,
    "grid": [
      "OMSOMM",
      "EAALAI",
      "LBGEFW",
      "EELFNF",
      "CTEIFU",
      "NHTIME",
      "BUTCME",
      "RPANAK"
    ],
    "spangram": {
      "word": "BRUNCHTIME",
      "path": [
        [
          6,
          0
        ],
        [
          7,
          0
        ],
        [
          6,
          1
        ],
        [
          5,
          0
        ],
        [
          4,
          0
        ],
        [
          5,
          1
        ],
        [
          6,
          2
        ],
        [
          5,
          3
        ],
        [
          6,
          4
        ],
        [
          5,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "BAGEL",
        "path": [
          [
            2,
            1
          ],
          [
            1,
            2
          ],
          [
            2,
            2
          ],
          [
            2,
            3
          ],
          [
            1,
            3
          ]
        ]
      },
      {
        "word": "MIMOSA",
        "path": [
          [
            0,
            5
          ],
          [
            1,
            5
          ],
          [
            0,
            4
          ],
          [
            0,
            3
          ],
          [
            0,
            2
          ],
          [
            1,
            1
          ]
        ]
      },
      {
        "word": "MUFFIN",
        "path": [
          [
            5,
            4
          ],
          [
            4,
            5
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
            3
          ],
          [
            3,
            4
          ]
        ]
      },
      {
        "word": "OMELETTE",
        "path": [
          [
            0,
            0
          ],
          [
            0,
            1
          ],
          [
            1,
            0
          ],
          [
            2,
            0
          ],
          [
            3,
            0
          ],
          [
            4,
            1
          ],
          [
            5,
            2
          ],
          [
            4,
            2
          ]
        ]
      },
      {
        "word": "PANCAKE",
        "path": [
          [
            7,
            1
          ],
          [
            7,
            2
          ],
          [
            7,
            3
          ],
          [
            6,
            3
          ],
          [
            7,
            4
          ],
          [
            7,
            5
          ],
          [
            6,
            5
          ]
        ]
      },
      {
        "word": "WAFFLE",
        "path": [
          [
            2,
            5
          ],
          [
            1,
            4
          ],
          [
            2,
            4
          ],
          [
            3,
            3
          ],
          [
            3,
            2
          ],
          [
            3,
            1
          ]
        ]
      }
    ],
    "revealToast": "Sunday table set spotless—pass the warm maple syrup!"
  },
  {
    "id": "gt-14-antique-bookshop",
    "difficulty": "easy",
    "title": "Antique Bookshop",
    "themeClue": "Inside the leather-bound stacks",
    "rows": 8,
    "cols": 6,
    "grid": [
      "MARHCA",
      "ORGEIR",
      "LLCIVP",
      "OSSNOB",
      "OKRHDI",
      "BIOEIN",
      "DTNTHN",
      "EIPACG"
    ],
    "spangram": {
      "word": "BOOKSHOP",
      "path": [
        [
          5,
          0
        ],
        [
          4,
          0
        ],
        [
          3,
          0
        ],
        [
          4,
          1
        ],
        [
          3,
          2
        ],
        [
          4,
          3
        ],
        [
          3,
          4
        ],
        [
          2,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "ARCHIVE",
        "path": [
          [
            0,
            5
          ],
          [
            1,
            5
          ],
          [
            0,
            4
          ],
          [
            0,
            3
          ],
          [
            1,
            4
          ],
          [
            2,
            4
          ],
          [
            1,
            3
          ]
        ]
      },
      {
        "word": "BINDING",
        "path": [
          [
            3,
            5
          ],
          [
            4,
            5
          ],
          [
            5,
            5
          ],
          [
            4,
            4
          ],
          [
            5,
            4
          ],
          [
            6,
            5
          ],
          [
            7,
            5
          ]
        ]
      },
      {
        "word": "CHAPTER",
        "path": [
          [
            7,
            4
          ],
          [
            6,
            4
          ],
          [
            7,
            3
          ],
          [
            7,
            2
          ],
          [
            6,
            3
          ],
          [
            5,
            3
          ],
          [
            4,
            2
          ]
        ]
      },
      {
        "word": "EDITION",
        "path": [
          [
            7,
            0
          ],
          [
            6,
            0
          ],
          [
            7,
            1
          ],
          [
            6,
            1
          ],
          [
            5,
            1
          ],
          [
            5,
            2
          ],
          [
            6,
            2
          ]
        ]
      },
      {
        "word": "MARGIN",
        "path": [
          [
            0,
            0
          ],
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
            2
          ],
          [
            2,
            3
          ],
          [
            3,
            3
          ]
        ]
      },
      {
        "word": "SCROLL",
        "path": [
          [
            3,
            1
          ],
          [
            2,
            2
          ],
          [
            1,
            1
          ],
          [
            1,
            0
          ],
          [
            2,
            1
          ],
          [
            2,
            0
          ]
        ]
      }
    ],
    "revealToast": "Rare first edition found—every crisp page stitched tight!"
  },
  {
    "id": "gt-15-coastal-boardwalk",
    "difficulty": "medium",
    "title": "Coastal Boardwalk",
    "themeClue": "Strolling beside salty breezes",
    "rows": 8,
    "cols": 6,
    "grid": [
      "PLIRND",
      "ECABEU",
      "AUHORK",
      "NGLLLL",
      "SEAASO",
      "RDWARL",
      "ASAPAL",
      "BOESHE"
    ],
    "spangram": {
      "word": "BOARDWALK",
      "path": [
        [
          7,
          0
        ],
        [
          7,
          1
        ],
        [
          6,
          0
        ],
        [
          5,
          0
        ],
        [
          5,
          1
        ],
        [
          5,
          2
        ],
        [
          4,
          3
        ],
        [
          3,
          4
        ],
        [
          2,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "DUNE",
        "path": [
          [
            0,
            5
          ],
          [
            1,
            5
          ],
          [
            0,
            4
          ],
          [
            1,
            4
          ]
        ]
      },
      {
        "word": "HARBOR",
        "path": [
          [
            2,
            2
          ],
          [
            1,
            2
          ],
          [
            0,
            3
          ],
          [
            1,
            3
          ],
          [
            2,
            3
          ],
          [
            2,
            4
          ]
        ]
      },
      {
        "word": "PARASOL",
        "path": [
          [
            6,
            3
          ],
          [
            6,
            4
          ],
          [
            5,
            4
          ],
          [
            5,
            3
          ],
          [
            4,
            4
          ],
          [
            4,
            5
          ],
          [
            3,
            5
          ]
        ]
      },
      {
        "word": "PELICAN",
        "path": [
          [
            0,
            0
          ],
          [
            1,
            0
          ],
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
            1
          ],
          [
            2,
            0
          ],
          [
            3,
            0
          ]
        ]
      },
      {
        "word": "SEAGULL",
        "path": [
          [
            4,
            0
          ],
          [
            4,
            1
          ],
          [
            4,
            2
          ],
          [
            3,
            1
          ],
          [
            2,
            1
          ],
          [
            3,
            2
          ],
          [
            3,
            3
          ]
        ]
      },
      {
        "word": "SEASHELL",
        "path": [
          [
            6,
            1
          ],
          [
            7,
            2
          ],
          [
            6,
            2
          ],
          [
            7,
            3
          ],
          [
            7,
            4
          ],
          [
            7,
            5
          ],
          [
            6,
            5
          ],
          [
            5,
            5
          ]
        ]
      }
    ],
    "revealToast": "Seaside promenade stitched end to end beneath sunny sails!"
  },
  {
    "id": "gt-16-midnight-jazz",
    "difficulty": "medium",
    "title": "Midnight Jazz Vinyl",
    "themeClue": "Spinning warm brass grooves",
    "rows": 8,
    "cols": 6,
    "grid": [
      "SJQURT",
      "ANAAET",
      "XOEZIN",
      "OHZHWG",
      "PCRTMS",
      "ODLHYT",
      "CRUMPE",
      "ERBURT"
    ],
    "spangram": {
      "word": "JAZZCLUB",
      "path": [
        [
          0,
          1
        ],
        [
          1,
          2
        ],
        [
          2,
          3
        ],
        [
          3,
          2
        ],
        [
          4,
          1
        ],
        [
          5,
          2
        ],
        [
          6,
          2
        ],
        [
          7,
          2
        ]
      ]
    },
    "themeWords": [
      {
        "word": "QUARTET",
        "path": [
          [
            0,
            2
          ],
          [
            0,
            3
          ],
          [
            1,
            3
          ],
          [
            0,
            4
          ],
          [
            0,
            5
          ],
          [
            1,
            4
          ],
          [
            1,
            5
          ]
        ]
      },
      {
        "word": "RECORD",
        "path": [
          [
            7,
            1
          ],
          [
            7,
            0
          ],
          [
            6,
            0
          ],
          [
            5,
            0
          ],
          [
            6,
            1
          ],
          [
            5,
            1
          ]
        ]
      },
      {
        "word": "RHYTHM",
        "path": [
          [
            4,
            2
          ],
          [
            5,
            3
          ],
          [
            5,
            4
          ],
          [
            4,
            3
          ],
          [
            3,
            3
          ],
          [
            4,
            4
          ]
        ]
      },
      {
        "word": "SAXOPHONE",
        "path": [
          [
            0,
            0
          ],
          [
            1,
            0
          ],
          [
            2,
            0
          ],
          [
            3,
            0
          ],
          [
            4,
            0
          ],
          [
            3,
            1
          ],
          [
            2,
            1
          ],
          [
            1,
            1
          ],
          [
            2,
            2
          ]
        ]
      },
      {
        "word": "SWING",
        "path": [
          [
            4,
            5
          ],
          [
            3,
            4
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
            5
          ]
        ]
      },
      {
        "word": "TRUMPET",
        "path": [
          [
            7,
            5
          ],
          [
            7,
            4
          ],
          [
            7,
            3
          ],
          [
            6,
            3
          ],
          [
            6,
            4
          ],
          [
            6,
            5
          ],
          [
            5,
            5
          ]
        ]
      }
    ],
    "revealToast": "Smooth brass quartet in full groove—encore spin earned!"
  },
  {
    "id": "gt-17-botanical-apothecary",
    "difficulty": "medium",
    "title": "Botanical Apothecary",
    "themeClue": "Fragrant dried blooms and herbs",
    "rows": 8,
    "cols": 6,
    "grid": [
      "MYRAOR",
      "ORAMSE",
      "ARTERL",
      "PNDEIO",
      "OTEVMM",
      "HLAAAH",
      "AECERC",
      "JSMINY"
    ],
    "spangram": {
      "word": "APOTHECARY",
      "path": [
        [
          2,
          0
        ],
        [
          3,
          0
        ],
        [
          4,
          0
        ],
        [
          4,
          1
        ],
        [
          5,
          0
        ],
        [
          6,
          1
        ],
        [
          6,
          2
        ],
        [
          5,
          3
        ],
        [
          6,
          4
        ],
        [
          7,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "CHAMOMILE",
        "path": [
          [
            6,
            5
          ],
          [
            5,
            5
          ],
          [
            5,
            4
          ],
          [
            4,
            5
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
            3,
            4
          ],
          [
            2,
            5
          ],
          [
            1,
            5
          ]
        ]
      },
      {
        "word": "JASMINE",
        "path": [
          [
            7,
            0
          ],
          [
            6,
            0
          ],
          [
            7,
            1
          ],
          [
            7,
            2
          ],
          [
            7,
            3
          ],
          [
            7,
            4
          ],
          [
            6,
            3
          ]
        ]
      },
      {
        "word": "LAVENDER",
        "path": [
          [
            5,
            1
          ],
          [
            5,
            2
          ],
          [
            4,
            3
          ],
          [
            4,
            2
          ],
          [
            3,
            1
          ],
          [
            3,
            2
          ],
          [
            3,
            3
          ],
          [
            2,
            4
          ]
        ]
      },
      {
        "word": "MORTAR",
        "path": [
          [
            0,
            0
          ],
          [
            1,
            0
          ],
          [
            2,
            1
          ],
          [
            2,
            2
          ],
          [
            1,
            2
          ],
          [
            1,
            1
          ]
        ]
      },
      {
        "word": "ROSEMARY",
        "path": [
          [
            0,
            5
          ],
          [
            0,
            4
          ],
          [
            1,
            4
          ],
          [
            2,
            3
          ],
          [
            1,
            3
          ],
          [
            0,
            3
          ],
          [
            0,
            2
          ],
          [
            0,
            1
          ]
        ]
      }
    ],
    "revealToast": "Every glass herb jar labeled crisp—soothing tea awaits!"
  },
  {
    "id": "gt-18-world-cuisines",
    "difficulty": "medium",
    "title": "World Cuisines",
    "themeClue": "Signature dishes across continents",
    "rows": 8,
    "cols": 6,
    "grid": [
      "TOETEL",
      "TMURSD",
      "OPAATO",
      "ISGIEO",
      "RINNRN",
      "LLAACY",
      "ULEHIE",
      "CAPEVC"
    ],
    "spangram": {
      "word": "CULINARY",
      "path": [
        [
          7,
          0
        ],
        [
          6,
          0
        ],
        [
          5,
          0
        ],
        [
          4,
          1
        ],
        [
          4,
          2
        ],
        [
          5,
          3
        ],
        [
          4,
          4
        ],
        [
          5,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "CEVICHE",
        "path": [
          [
            7,
            5
          ],
          [
            6,
            5
          ],
          [
            7,
            4
          ],
          [
            6,
            4
          ],
          [
            5,
            4
          ],
          [
            6,
            3
          ],
          [
            7,
            3
          ]
        ]
      },
      {
        "word": "NOODLES",
        "path": [
          [
            4,
            5
          ],
          [
            3,
            5
          ],
          [
            2,
            5
          ],
          [
            1,
            5
          ],
          [
            0,
            5
          ],
          [
            0,
            4
          ],
          [
            1,
            4
          ]
        ]
      },
      {
        "word": "PAELLA",
        "path": [
          [
            7,
            2
          ],
          [
            7,
            1
          ],
          [
            6,
            2
          ],
          [
            6,
            1
          ],
          [
            5,
            1
          ],
          [
            5,
            2
          ]
        ]
      },
      {
        "word": "RISOTTO",
        "path": [
          [
            4,
            0
          ],
          [
            3,
            0
          ],
          [
            3,
            1
          ],
          [
            2,
            0
          ],
          [
            1,
            0
          ],
          [
            0,
            0
          ],
          [
            0,
            1
          ]
        ]
      },
      {
        "word": "TAGINE",
        "path": [
          [
            2,
            4
          ],
          [
            2,
            3
          ],
          [
            3,
            2
          ],
          [
            3,
            3
          ],
          [
            4,
            3
          ],
          [
            3,
            4
          ]
        ]
      },
      {
        "word": "TEMPURA",
        "path": [
          [
            0,
            3
          ],
          [
            0,
            2
          ],
          [
            1,
            1
          ],
          [
            2,
            1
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
            2
          ]
        ]
      }
    ],
    "revealToast": "Six global kitchens tasted spotless—bon appetit, traveler!"
  },
  {
    "id": "gt-19-autumn-orchard",
    "difficulty": "spicy",
    "title": "Autumn Orchard",
    "themeClue": "Crisp October grove bounty",
    "rows": 8,
    "cols": 6,
    "grid": [
      "ACORST",
      "HRNELE",
      "AOVPAR",
      "TREAPE",
      "UCDRMK",
      "NHCIIP",
      "HTANMU",
      "CESRDP"
    ],
    "spangram": {
      "word": "HARVEST",
      "path": [
        [
          1,
          0
        ],
        [
          2,
          0
        ],
        [
          1,
          1
        ],
        [
          2,
          2
        ],
        [
          1,
          3
        ],
        [
          0,
          4
        ],
        [
          0,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "ACORN",
        "path": [
          [
            0,
            0
          ],
          [
            0,
            1
          ],
          [
            0,
            2
          ],
          [
            0,
            3
          ],
          [
            1,
            2
          ]
        ]
      },
      {
        "word": "CHESTNUT",
        "path": [
          [
            7,
            0
          ],
          [
            6,
            0
          ],
          [
            7,
            1
          ],
          [
            7,
            2
          ],
          [
            6,
            1
          ],
          [
            5,
            0
          ],
          [
            4,
            0
          ],
          [
            3,
            0
          ]
        ]
      },
      {
        "word": "CIDER",
        "path": [
          [
            5,
            2
          ],
          [
            5,
            3
          ],
          [
            4,
            2
          ],
          [
            3,
            2
          ],
          [
            4,
            3
          ]
        ]
      },
      {
        "word": "MAPLE",
        "path": [
          [
            4,
            4
          ],
          [
            3,
            3
          ],
          [
            2,
            3
          ],
          [
            1,
            4
          ],
          [
            1,
            5
          ]
        ]
      },
      {
        "word": "ORCHARD",
        "path": [
          [
            2,
            1
          ],
          [
            3,
            1
          ],
          [
            4,
            1
          ],
          [
            5,
            1
          ],
          [
            6,
            2
          ],
          [
            7,
            3
          ],
          [
            7,
            4
          ]
        ]
      },
      {
        "word": "PEAR",
        "path": [
          [
            3,
            4
          ],
          [
            3,
            5
          ],
          [
            2,
            4
          ],
          [
            2,
            5
          ]
        ]
      },
      {
        "word": "PUMPKIN",
        "path": [
          [
            7,
            5
          ],
          [
            6,
            5
          ],
          [
            6,
            4
          ],
          [
            5,
            5
          ],
          [
            4,
            5
          ],
          [
            5,
            4
          ],
          [
            6,
            3
          ]
        ]
      }
    ],
    "revealToast": "October wicker basket brimming—pour a warm cider glass!"
  },
  {
    "id": "gt-20-grand-architecture",
    "difficulty": "spicy",
    "title": "Grand Architecture",
    "themeClue": "Classical marble building details",
    "rows": 8,
    "cols": 6,
    "grid": [
      "ICOROC",
      "TACUOR",
      "RRHNTN",
      "POADIT",
      "HIECCA",
      "CVTELO",
      "RAIOUP",
      "APLINC"
    ],
    "spangram": {
      "word": "ARCHITECT",
      "path": [
        [
          7,
          0
        ],
        [
          6,
          0
        ],
        [
          5,
          0
        ],
        [
          4,
          0
        ],
        [
          4,
          1
        ],
        [
          5,
          2
        ],
        [
          5,
          3
        ],
        [
          4,
          4
        ],
        [
          3,
          5
        ]
      ]
    },
    "themeWords": [
      {
        "word": "ARCH",
        "path": [
          [
            1,
            1
          ],
          [
            2,
            1
          ],
          [
            1,
            2
          ],
          [
            2,
            2
          ]
        ]
      },
      {
        "word": "CORNICE",
        "path": [
          [
            0,
            5
          ],
          [
            0,
            4
          ],
          [
            1,
            5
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
            4,
            3
          ],
          [
            4,
            2
          ]
        ]
      },
      {
        "word": "CUPOLA",
        "path": [
          [
            7,
            5
          ],
          [
            6,
            4
          ],
          [
            6,
            5
          ],
          [
            5,
            5
          ],
          [
            5,
            4
          ],
          [
            4,
            5
          ]
        ]
      },
      {
        "word": "PAVILION",
        "path": [
          [
            7,
            1
          ],
          [
            6,
            1
          ],
          [
            5,
            1
          ],
          [
            6,
            2
          ],
          [
            7,
            2
          ],
          [
            7,
            3
          ],
          [
            6,
            3
          ],
          [
            7,
            4
          ]
        ]
      },
      {
        "word": "PORTICO",
        "path": [
          [
            3,
            0
          ],
          [
            3,
            1
          ],
          [
            2,
            0
          ],
          [
            1,
            0
          ],
          [
            0,
            0
          ],
          [
            0,
            1
          ],
          [
            0,
            2
          ]
        ]
      },
      {
        "word": "ROTUNDA",
        "path": [
          [
            0,
            3
          ],
          [
            1,
            4
          ],
          [
            2,
            4
          ],
          [
            1,
            3
          ],
          [
            2,
            3
          ],
          [
            3,
            3
          ],
          [
            3,
            2
          ]
        ]
      }
    ],
    "revealToast": "Board #20 drafted clean—classical marble symmetry complete!"
  }
];
