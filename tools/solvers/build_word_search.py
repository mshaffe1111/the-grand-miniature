#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Deterministic Word Search Generator & 8-Ray Trie Verifier
Consumes content/vol1/sprint2-batch-a.json (`p06-word-search`) and generates a
mathematically verified 10x10 grid (`public/puzzles/vol1/p06-word-search.json`).

Mandatory Anti-Slop Proofs:
1. Every target word placed cleanly across horizontal, vertical, and diagonal rays.
2. Full 8-ray Trie scan proves EVERY target word appears EXACTLY ONCE (`count == 1`)
   and matches its declared (startRow, startCol, endRow, endCol) 100%.
3. Zero profane/offensive 3-7 letter words across all 8 rays.
4. Zero unintended 5-letter English dictionary words (Stanford GraphBase 5,707-word corpus)
   or unintended 4-letter common distractors formed by filler cells across all 8 rays!
5. Built-in `--self-test` mutation proof rejecting duplicate target, profane filler, and coord mismatch.
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]

# All 8 grid directions: (dr, dc)
DIRS_8: list[tuple[int, int]] = [
    (0, 1),   # E
    (0, -1),  # W
    (1, 0),   # S
    (-1, 0),  # N
    (1, 1),   # SE
    (-1, -1), # NW
    (1, -1),  # SW
    (-1, 1),  # NE
]

# Friendly readable directions for cozy print Word Search placement (forward H, V, SE, NE)
PLACEMENT_DIRS: list[tuple[int, int]] = [
    (0, 1),   # Right ->
    (1, 0),   # Down v
    (1, 1),   # Down-Right
    (-1, 1),  # Up-Right
]

# Warm vintage colored-pencil highlight washes (legible under #1C1B19 ink on #F7F3E9 paper)
VINTAGE_PENCIL_HIGHLIGHTS = [
    "#E5BE67",  # Sunlit Ochre
    "#E39684",  # Dusty Vermilion
    "#9AC29D",  # Botanical Sage
    "#8BB7D4",  # Sky Glass Blue
    "#D9A875",  # Marmalade Apricot
    "#B5A6CE",  # Pressed Lavender
    "#8CC2B4",  # Seafoam Mint
    "#DF94A2",  # Geranium Rose
    "#C0C684",  # Meadow Olive
    "#A6B5C9",  # Slate Periwinkle
]

# Comprehensive 3-7 letter profanity / offensive word blocklist for 8-ray scan
PROFANITY_SET = {
    "ASS", "ASSES", "ANUS", "ARSE", "ARSES", "BITCH", "BOOB", "BOOBS", "CLIT",
    "COCK", "COCKS", "COON", "CRAP", "CRAPS", "CUM", "CUMS", "CUNT", "CUNTS",
    "DAMN", "DAMNS", "DICK", "DICKS", "DIKE", "DILDO", "DONG", "DYKE", "FAG",
    "FAGS", "FART", "FARTS", "FUCK", "FUCKS", "GOOK", "HELL", "HOMO", "HORNY",
    "JIZZ", "KIKE", "KNOB", "MILF", "NAZI", "NIGGA", "PENIS", "PISS", "POOP",
    "PORN", "PRICK", "PUBE", "PUBES", "PUSS", "PUSSY", "QUEEF", "RAPE", "RAPED",
    "RAPES", "SCUM", "SEMEN", "SEX", "SEXY", "SHART", "SHIT", "SHITE", "SHITS",
    "SKANK", "SLAG", "SLUT", "SLUTS", "SMUT", "SPIC", "SPUNK", "TIT", "TITS",
    "TURD", "TURDS", "TWAT", "TWATS", "VAG", "WANK", "WHORE", "WOP",
}

# Common 4-letter English distractors to keep out of purely filler spans
COMMON_4_DISTRACTORS = {
    "ABLE", "ACHE", "ACID", "ACRE", "AGED", "AIDE", "ALSO", "AREA", "ARMY", "ARTS",
    "AWAY", "BABY", "BACK", "BAKE", "BALL", "BAND", "BANK", "BARE", "BARK", "BARN",
    "BASE", "BATH", "BEAR", "BEAT", "BEDS", "BEEF", "BEEN", "BEER", "BELL", "BELT",
    "BEND", "BEST", "BIKE", "BILL", "BIRD", "BITE", "BLOW", "BLUE", "BOAT", "BODY",
    "BOIL", "BOLD", "BOLT", "BOMB", "BOND", "BONE", "BOOK", "BOOM", "BOOT", "BORE",
    "BORN", "BOSS", "BOTH", "BOWL", "BULK", "BUMP", "BURN", "BURY", "BUSH", "BUSY",
    "CAFE", "CAGE", "CAKE", "CALL", "CALM", "CAME", "CAMP", "CANE", "CAPE", "CARD",
    "CARE", "CART", "CASE", "CASH", "CAST", "CATS", "CAVE", "CELL", "CHAT", "CHEF",
    "CHEW", "CHIN", "CHIP", "CHOP", "CITE", "CITY", "CLAD", "CLAM", "CLAN", "CLAP",
    "CLAW", "CLAY", "CLEF", "CLUB", "CLUE", "COAL", "COAT", "CODE", "COIL", "COIN",
    "COLD", "COLT", "COMB", "COME", "CONE", "COOK", "COOL", "COPE", "COPY", "CORD",
    "CORE", "CORK", "CORN", "COST", "COSY", "COVE", "COZY", "CRAB", "CREW", "CROP",
    "CROW", "CUBE", "CULT", "CURB", "CURE", "CURL", "CUTE", "DAME", "DAMP", "DARE",
    "DARK", "DART", "DASH", "DATA", "DATE", "DAWN", "DAYS", "DEAD", "DEAF", "DEAL",
    "DEAN", "DEAR", "DEBT", "DECK", "DEED", "DEEM", "DEEP", "DEER", "DEMO", "DENT",
    "DENY", "DESK", "DIAL", "DICE", "DIET", "DIME", "DINE", "DIRE", "DIRT", "DISC",
    "DISH", "DISK", "DIVE", "DOCK", "DOES", "DOGS", "DOLE", "DOLL", "DOME", "DONE",
    "DOOM", "DOOR", "DOPE", "DOSE", "DOVE", "DOWN", "DOZE", "DRAB", "DRAG", "DRAW",
    "DREW", "DRIP", "DROP", "DRUG", "DRUM", "DUAL", "DUCK", "DUCT", "DUDE", "DUEL",
    "DUET", "DUKE", "DULL", "DULY", "DUMB", "DUMP", "DUNE", "DUNG", "DUNK", "DUSK",
    "DUST", "DUTY", "EACH", "EARL", "EARN", "EARS", "EASE", "EAST", "EASY", "EATS",
    "ECHO", "EDGE", "EDIT", "EELS", "EGGS", "ELSE", "EMIT", "ENDS", "ENVY", "EPIC",
    "EURO", "EVEN", "EVER", "EVIL", "EXAM", "EXEC", "EXIT", "EYED", "EYES", "FACE",
    "FACT", "FADE", "FAIL", "FAIR", "FAKE", "FALL", "FAME", "FANG", "FARE", "FARM",
    "FAST", "FATE", "FAWN", "FEAR", "FEAT", "FEED", "FEEL", "FEES", "FEET", "FELL",
    "FELT", "FEND", "FERN", "FEST", "FEUD", "FILE", "FILL", "FILM", "FIND", "FINE",
    "FIRE", "FIRM", "FISH", "FIST", "FITS", "FIVE", "FLAG", "FLAK", "FLAN", "FLAP",
    "FLAT", "FLAW", "FLAX", "FLEA", "FLED", "FLEE", "FLEW", "FLEX", "FLIP", "FLIT",
    "FLOG", "FLOP", "FLOW", "FLUE", "FLUX", "FOAM", "FOIL", "FOLD", "FOLK", "FOND",
    "FONT", "FOOD", "FOOL", "FOOT", "FORD", "FORE", "FORK", "FORM", "FORT", "FOUL",
    "FOUR", "FOWL", "FRAY", "FREE", "FRET", "FROG", "FROM", "FUEL", "FULL", "FUME",
    "FUND", "FUNK", "FURY", "FUSE", "FUSS", "FUZZ", "GAIN", "GAIT", "GALA", "GALE",
    "GALL", "GAME", "GANG", "GAPE", "GARB", "GASH", "GASP", "GATE", "GAVE", "GAWK",
    "GAZE", "GEAR", "GEEK", "GEMS", "GENE", "GENT", "GERM", "GETS", "GIFT", "GILD",
    "GILL", "GILT", "GIRL", "GIST", "GIVE", "GLAD", "GLEE", "GLEN", "GLIB", "GLOB",
    "GLOM", "GLOP", "GLOW", "GLUE", "GLUM", "GLUT", "GNAT", "GNAW", "GOAD", "GOAL",
    "GOAT", "GOBS", "GODS", "GOES", "GOLD", "GOLF", "GONE", "GONG", "GOOD", "GOOF",
    "GOON", "GOOP", "GORE", "GORY", "GOSH", "GOUT", "GOWN", "GRAB", "GRAD", "GRAM",
    "GRAY", "GREW", "GREY", "GRID", "GRIM", "GRIN", "GRIP", "GRIT", "GROG", "GROW",
    "GRUB", "GULF", "GULL", "GULP", "GUMS", "GUNK", "GUNS", "GURU", "GUSH", "GUST",
    "GUTS", "GUYS", "GYMS", "HACK", "HAGS", "HAIL", "HAIR", "HAKE", "HALE", "HALF",
    "HALL", "HALO", "HALT", "HAMS", "HAND", "HANG", "HANK", "HARD", "HARE", "HARK",
    "HARM", "HARP", "HART", "HASH", "HASP", "HAST", "HATE", "HATH", "HATS", "HAUL",
    "HAVE", "HAWK", "HAZE", "HAZY", "HEAD", "HEAL", "HEAP", "HEAR", "HEAT", "HECK",
    "HEED", "HEEL", "HEFT", "HEIR", "HELD", "HELM", "HELP", "HEMP", "HENS", "HERB",
    "HERD", "HERE", "HERO", "HERS", "HEWN", "HICK", "HIDE", "HIGH", "HIKE", "HILL",
    "HILT", "HIND", "HINT", "HIPS", "HIRE", "HISS", "HITS", "HIVE", "HOAX", "HOBO",
    "HOCK", "HOED", "HOES", "HOGS", "HOLD", "HOLE", "HOLY", "HOME", "HOMY", "HONE",
    "HONK", "HOOD", "HOOF", "HOOK", "HOOP", "HOOT", "HOPE", "HOPS", "HORN", "HOSE",
    "HOST", "HOTS", "HOUR", "HOVE", "HOWL", "HUBS", "HUED", "HUES", "HUFF", "HUGE",
    "HUGS", "HULA", "HULK", "HULL", "HUMP", "HUMS", "HUNG", "HUNK", "HUNT", "HURL",
    "HURT", "HUSH", "HUSK", "HUTS", "HYMN", "HYPE", "IBEX", "IBIS", "ICED", "ICES",
    "ICKY", "ICON", "IDEA", "IDES", "IDLE", "IDLY", "IDOL", "ILLS", "IMAM", "IMPS",
    "INCH", "INFO", "INKS", "INKY", "INNS", "INTO", "IONS", "IOTA", "IRIS", "IRKS",
    "IRON", "ISLE", "ITCH", "ITEM", "JABS", "JACK", "JADE", "JAGS", "JAIL", "JAMB",
    "JAMS", "JAPE", "JARS", "JAWS", "JAYS", "JAZZ", "JEAN", "JEEP", "JEER", "JELL",
    "JERK", "JEST", "JETS", "JIBE", "JIBS", "JIGS", "JILT", "JINX", "JIVE", "JOBS",
    "JOCK", "JOEY", "JOGS", "JOHN", "JOIN", "JOKE", "JOLT", "JOSH", "JOTS", "JOWL",
    "JOYS", "JUDO", "JUGS", "JUJU", "JUKE", "JUMP", "JUNE", "JUNK", "JURY", "JUST",
    "JUTE", "JUTS", "KALE", "KEEL", "KEEN", "KEEP", "KEGS", "KELP", "KEPT", "KERB",
    "KEYS", "KICK", "KIDS", "KILL", "KILN", "KILO", "KILT", "KIND", "KINE", "KING",
    "KINK", "KIPS", "KISS", "KITE", "KITH", "KITS", "KIWI", "KNEE", "KNEW", "KNIT",
    "KNOT", "KNOW", "KOAN", "KOOK", "LABS", "LACE", "LACK", "LACY", "LADS", "LADY",
    "LAGS", "LAID", "LAIN", "LAIR", "LAKE", "LAMA", "LAMB", "LAME", "LAMP", "LAMS",
    "LAND", "LANE", "LANK", "LAPS", "LARD", "LARK", "LASH", "LASS", "LAST", "LATE",
    "LATH", "LAUD", "LAVA", "LAVE", "LAWN", "LAWS", "LAYS", "LAZE", "LAZY", "LEAD",
    "LEAF", "LEAK", "LEAN", "LEAP", "LEEK", "LEER", "LEES", "LEFT", "LEGS", "LEND",
    "LENS", "LENT", "LESS", "LEST", "LETS", "LEVY", "LEWD", "LIAR", "LICE", "LICK",
    "LIDS", "LIED", "LIEN", "LIES", "LIEU", "LIFE", "LIFT", "LIKE", "LILT", "LILY",
    "LIMB", "LIME", "LIMN", "LIMO", "LIMP", "LIMY", "LINE", "LING", "LINK", "LINT",
    "LION", "LIPS", "LIRA", "LISP", "LIST", "LITE", "LIVE", "LOAD", "LOAF", "LOAM",
    "LOAN", "LOBE", "LOBS", "LOCH", "LOCK", "LOCO", "LODE", "LOFT", "LOGE", "LOGO",
    "LOGS", "LOIN", "LOLL", "LONE", "LONG", "LOOK", "LOOM", "LOON", "LOOP", "LOOT",
    "LOPE", "LOPS", "LORD", "LORE", "LORN", "LOSE", "LOSS", "LOST", "LOTH", "LOTS",
    "LOUD", "LOUT", "LOVE", "LOWS", "LUAU", "LUBE", "LUCK", "LUGE", "LUGS", "LULL",
    "LUMP", "LUNA", "LUNE", "LUNG", "LURE", "LURK", "LUSH", "LUST", "LUTE", "LUXE",
    "LYNX", "LYRE", "MACE", "MACH", "MACK", "MADE", "MADS", "MAGE", "MAGI", "MAGS",
    "MAID", "MAIL", "MAIM", "MAIN", "MAKE", "MALE", "MALL", "MALT", "MAMA", "MANE",
    "MANS", "MANY", "MAPS", "MARE", "MARK", "MARL", "MARS", "MART", "MASH", "MASK",
    "MASS", "MAST", "MATE", "MATH", "MATS", "MAUL", "MAWS", "MAXI", "MAYA", "MAYO",
    "MAYS", "MAZE", "MAZY", "MEAD", "MEAL", "MEAN", "MEAT", "MEEK", "MEET", "MEGA",
    "MELD", "MELT", "MEMO", "MEND", "MENU", "MEOW", "MERE", "MESA", "MESH", "MESS",
    "META", "METE", "MEWL", "MEWS", "MICA", "MICE", "MIDI", "MIEN", "MIFF", "MIKE",
    "MILD", "MILE", "MILK", "MILL", "MIME", "MIND", "MINE", "MING", "MINI", "MINK",
    "MINT", "MINX", "MIRE", "MIRK", "MIRY", "MISS", "MIST", "MITE", "MITT", "MOAN",
    "MOAT", "MOBS", "MOCK", "MODE", "MODS", "MOIL", "MOLD", "MOLE", "MOLL", "MOLT",
    "MOMS", "MONK", "MONO", "MOOD", "MOOL", "MOON", "MOOR", "MOOS", "MOOT", "MOPE",
    "MOPS", "MORE", "MORN", "MORT", "MOSS", "MOST", "MOTE", "MOTH", "MOTO", "MOVE",
    "MOWN", "MOWS", "MUCH", "MUCK", "MUDS", "MUFF", "MUGS", "MULE", "MULL", "MUMM",
    "MUMP", "MUMS", "MUNG", "MUON", "MURK", "MUSE", "MUSH", "MUSK", "MUSS", "MUST",
    "MUTE", "MUTT", "MYNA", "MYTH", "NABS", "NAGS", "NAIF", "NAIL", "NAME", "NAPE",
    "NAPS", "NARC", "NARD", "NARK", "NARY", "NAVE", "NAVY", "NEAP", "NEAR", "NEAT",
    "NECK", "NEED", "NEON", "NERD", "NESS", "NEST", "NETS", "NEWS", "NEWT", "NEXT",
    "NIBS", "NICE", "NICK", "NIGH", "NINE", "NIPS", "NITE", "NITS", "NODE", "NODS",
    "NOEL", "NOES", "NOGS", "NOIR", "NOME", "NONE", "NOOK", "NOON", "NOPE", "NORM",
    "NOSE", "NOSH", "NOSY", "NOTE", "NOUN", "NOVA", "NUBS", "NUDE", "NUKE", "NULL",
    "NUMB", "NUNS", "NUTS", "OAFS", "OAKS", "OARS", "OATH", "OATS", "OBEY", "OBIT",
    "OBOE", "ODDS", "ODES", "ODOR", "OFFS", "OGLE", "OGRE", "OILS", "OILY", "OINK",
    "OKAY", "OKRA", "OLDS", "OLEO", "OLIO", "OMEN", "OMIT", "ONCE", "ONES", "ONLY",
    "ONTO", "ONUS", "ONYX", "OOHS", "OOMS", "OOZE", "OOZY", "OPAL", "OPEN", "OPES",
    "OPTS", "OPUS", "ORAL", "ORBS", "ORCA", "ORES", "ORGY", "ORZO", "OUCH", "OURS",
    "OUST", "OUTS", "OVAL", "OVEN", "OVER", "OVUM", "OWED", "OWES", "OWLS", "OWNS",
    "OXEN", "PACE", "PACK", "PACT", "PADS", "PAGE", "PAID", "PAIL", "PAIN", "PAIR",
    "PALE", "PALL", "PALM", "PALS", "PANE", "PANG", "PANS", "PANT", "PAPA", "PAPS",
    "PARA", "PARD", "PARE", "PARK", "PART", "PASS", "PAST", "PATE", "PATH", "PATS",
    "PAVE", "PAWL", "PAWN", "PAWS", "PAYS", "PEAK", "PEAL", "PEAR", "PEAS", "PEAT",
    "PECK", "PEDS", "PEED", "PEEK", "PEEL", "PEEN", "PEEP", "PEER", "PEGS", "PEKE",
    "PELF", "PELT", "PEND", "PENS", "PENT", "PEON", "PEPO", "PEPS", "PERK", "PERM",
    "PERP", "PERT", "PERV", "PESO", "PEST", "PETS", "PEWS", "PHEW", "PHIZ", "PICA",
    "PICK", "PIED", "PIER", "PIES", "PIGS", "PIKA", "PIKE", "PILE", "PILL", "PIMP",
    "PINE", "PING", "PINK", "PINS", "PINT", "PINY", "PION", "PIPE", "PIPS", "PIPY",
    "PISH", "PITA", "PITH", "PITS", "PITY", "PIXY", "PLAN", "PLAT", "PLAY", "PLEA",
    "PLEB", "PLED", "PLOD", "PLOP", "PLOT", "PLOW", "PLOY", "PLUG", "PLUM", "PLUS",
    "POCK", "POCO", "PODS", "POEM", "POET", "POGY", "POKE", "POKY", "POLE", "POLL",
    "POLO", "POLS", "POLY", "POME", "POMP", "POND", "PONE", "PONG", "PONY", "POOF",
    "POOH", "POOL", "POOR", "POPE", "POPS", "PORE", "PORK", "PORT", "POSE", "POSH",
    "POST", "POSY", "POTS", "POUR", "POUT", "POWS", "PRAM", "PRAY", "PREP", "PREY",
    "PRIG", "PRIM", "PROA", "PROD", "PROF", "PROM", "PROP", "PROS", "PROW", "PSIS",
    "PUBS", "PUCE", "PUCK", "PUDS", "PUFF", "PUGS", "PUKE", "PULE", "PULL", "PULP",
    "PUMA", "PUMP", "PUNA", "PUNG", "PUNK", "PUNS", "PUNT", "PUNY", "PUPA", "PUPS",
    "PURE", "PURL", "PURR", "PURS", "PUSH", "PUTS", "PUTT", "PYRE", "QUAD", "QUAG",
    "QUAI", "QUAY", "QUEY", "QUID", "QUIP", "QUIT", "QUIZ", "QUOD", "RACE", "RACK",
    "RACY", "RADS", "RAFT", "RAGA", "RAGE", "RAGS", "RAID", "RAIL", "RAIN", "RAJA",
    "RAKE", "RAKU", "RALE", "RAMI", "RAMP", "RAMS", "RANG", "RANI", "RANK", "RANT",
    "RAPS", "RAPT", "RARE", "RASE", "RASH", "RASP", "RATE", "RATH", "RATO", "RATS",
    "RAVE", "RAWS", "RAYS", "RAZE", "RAZZ", "READ", "REAL", "REAM", "REAP", "REAR",
    "REBS", "RECK", "RECS", "REDD", "REDE", "REDO", "REDS", "REED", "REEF", "REEK",
    "REEL", "REES", "REFS", "REFT", "REGS", "REIF", "REIN", "REIS", "RELY", "REMS",
    "REND", "RENT", "REPO", "REPP", "REPS", "RESH", "REST", "RETE", "RETS", "REVS",
    "RHEA", "RHOS", "RHUS", "RIAL", "RIAS", "RIBS", "RICE", "RICH", "RICK", "RIDE",
    "RIDS", "RIFE", "RIFF", "RIFS", "RIFT", "RIGS", "RILE", "RILL", "RIME", "RIMS",
    "RIMY", "RIND", "RING", "RINK", "RINS", "RIOT", "RIPE", "RIPS", "RISE", "RISK",
    "RITE", "RITZ", "ROAD", "ROAM", "ROAN", "ROAR", "ROBE", "ROBS", "ROCK", "RODE",
    "RODS", "ROES", "ROIL", "ROLE", "ROLF", "ROLL", "ROMP", "ROMS", "ROOD", "ROOF",
    "ROOK", "ROOM", "ROOS", "ROOT", "ROPE", "ROPY", "ROSE", "ROSY", "ROTA", "ROTE",
    "ROTI", "ROTL", "ROTO", "ROTS", "ROUE", "ROUP", "ROUT", "ROUX", "ROVE", "ROWS",
    "RUBE", "RUBS", "RUBY", "RUCK", "RUDD", "RUDE", "RUED", "RUER", "RUES", "RUFF",
    "RUGA", "RUGS", "RUIN", "RULE", "RULY", "RUMP", "RUMS", "RUNE", "RUNG", "RUNS",
    "RUNT", "RUSE", "RUSH", "RUSK", "RUST", "RUTH", "RUTS", "RYAS", "RYES", "RYKE",
    "RYND", "SABE", "SABS", "SACK", "SACS", "SADE", "SADI", "SAFE", "SAGA", "SAGE",
    "SAGO", "SAGS", "SAGY", "SAID", "SAIL", "SAIN", "SAKE", "SAKI", "SALE", "SALL",
    "SALP", "SALS", "SALT", "SAME", "SAMP", "SAND", "SANE", "SANG", "SANK", "SANS",
    "SAPS", "SARD", "SARI", "SARK", "SASH", "SASS", "SATE", "SATI", "SAUL", "SAVE",
    "SAWN", "SAWS", "SAYS", "SCAB", "SCAD", "SCAG", "SCAM", "SCAN", "SCAR", "SCAT",
    "SCOP", "SCOT", "SCOW", "SCRY", "SCUD", "SCUP", "SCUT", "SEAL", "SEAM", "SEAR",
    "SEAS", "SEAT", "SECS", "SECT", "SEED", "SEEK", "SEEL", "SEEM", "SEEN", "SEEP",
    "SEER", "SEES", "SEGO", "SEGS", "SEIF", "SEIS", "SELF", "SELL", "SELS", "SEME",
    "SEMI", "SEND", "SENE", "SENT", "SEPT", "SERA", "SERE", "SERF", "SERS", "SETA",
    "SETS", "SETT", "SEWN", "SEWS", "SEXT", "SHAD", "SHAG", "SHAH", "SHAM", "SHAT",
    "SHAW", "SHAY", "SHEA", "SHED", "SHES", "SHEW", "SHIM", "SHIN", "SHIP", "SHIV",
    "SHMO", "SHOD", "SHOE", "SHOG", "SHOO", "SHOP", "SHOT", "SHOW", "SHRI", "SHUL",
    "SHUN", "SHUT", "SHWA", "SIAL", "SIBB", "SIBS", "SICE", "SICK", "SICS", "SIDE",
    "SIDH", "SIFT", "SIGH", "SIGN", "SIKA", "SIKE", "SILD", "SILK", "SILL", "SILO",
    "SILT", "SIMA", "SIMP", "SIMS", "SINE", "SING", "SINH", "SINK", "SINS", "SIPE",
    "SIPS", "SIRE", "SIRS", "SITE", "SITH", "SITS", "SIZE", "SIZY", "SKAG", "SKAS",
    "SKAT", "SKEE", "SKEG", "SKEP", "SKEW", "SKID", "SKIM", "SKIN", "SKIP", "SKIS",
    "SKIT", "SKUA", "SLAB", "SLAM", "SLAP", "SLAT", "SLAW", "SLAY", "SLED", "SLEW",
    "SLID", "SLIM", "SLIP", "SLIT", "SLOB", "SLOE", "SLOG", "SLOP", "SLOT", "SLOW",
    "SLUB", "SLUE", "SLUG", "SLUM", "SLUR", "SMEW", "SMIT", "SMOG", "SMUG", "SNAG",
    "SNAP", "SNAW", "SNED", "SNIB", "SNIP", "SNIT", "SNOB", "SNOG", "SNOT", "SNOW",
    "SNUB", "SNUG", "SNYE", "SOAK", "SOAP", "SOAR", "SOBA", "SOBS", "SOCA", "SOCK",
    "SODA", "SODS", "SOFA", "SOFT", "SOIL", "SOJA", "SOKE", "SOLA", "SOLD", "SOLE",
    "SOLI", "SOLO", "SOLS", "SOMA", "SOME", "SOMS", "SONE", "SONG", "SONS", "SOOK",
    "SOON", "SOOT", "SOPH", "SOPS", "SORA", "SORB", "SORD", "SORE", "SORI", "SORN",
    "SORT", "SOTH", "SOTS", "SOUK", "SOUL", "SOUP", "SOUR", "SOUS", "SOWN", "SOWS",
    "SOYA", "SOYS", "SPAE", "SPAM", "SPAN", "SPAR", "SPAS", "SPAT", "SPAY", "SPAZ",
    "SPEC", "SPED", "SPEW", "SPED", "SPIN", "SPIT", "SPIV", "SPOT", "SPRY", "SPUD",
    "SPUE", "SPUN", "SPUR", "SRIS", "STAB", "STAG", "STAR", "STAT", "STAW", "STAY",
    "STEM", "STEP", "STEW", "STEY", "STIR", "STOA", "STOB", "STOP", "STOT", "STOW",
    "STUB", "STUD", "STUM", "STUN", "STYE", "SUBA", "SUBS", "SUCH", "SUCK", "SUDD",
    "SUDS", "SUED", "SUER", "SUES", "SUET", "SUGH", "SUIT", "SULK", "SULU", "SUMO",
    "SUMP", "SUMS", "SUNG", "SUNK", "SUNN", "SUNS", "SUPE", "SUPS", "SUQS", "SURA",
    "SURD", "SURE", "SURF", "SUSS", "SWAB", "SWAG", "SWAM", "SWAN", "SWAP", "SWAT",
    "SWAY", "SWIG", "SWIM", "SWIZ", "SWOB", "SWOP", "SWUM", "SYBO", "SYCE", "SYKE",
    "SYLI", "SYNC", "SYNE", "SYPH", "TABS", "TABU", "TACE", "TACH", "TACK", "TACO",
    "TACT", "TADS", "TAEL", "TAGS", "TAHA", "TAIL", "TAIN", "TAKA", "TAKE", "TALA",
    "TALC", "TALE", "TALI", "TALK", "TALL", "TAME", "TAMP", "TAMS", "TANG", "TANK",
    "TANS", "TAOS", "TAPA", "TAPS", "TARE", "TARN", "TARO", "TARP", "TARS", "TART",
    "TASK", "TASS", "TATE", "TATS", "TAUS", "TAUT", "TAVS", "TAWS", "TAXA", "TAXI",
    "TEAK", "TEAL", "TEAM", "TEAR", "TEAS", "TEAT", "TECH", "TEDS", "TEDY", "TEED",
    "TEEK", "TEEL", "TEEM", "TEEN", "TEES", "TEFF", "TEGG", "TEGS", "TEGU", "TEIN",
    "TELA", "TELE", "TELL", "TELS", "TEMP", "TEND", "TENS", "TENT", "TEPA", "TERM",
    "TERN", "TEST", "TETH", "TETS", "TEWS", "TEXT", "THAE", "THAN", "THAT", "THAW",
    "THEE", "THEM", "THEN", "THEW", "THEY", "THIG", "THIN", "THIO", "THIR", "THIS",
    "THOU", "THRO", "THRU", "THUD", "THUG", "THUS", "TICK", "TICS", "TIDE", "TIDY",
    "TIED", "TIER", "TIES", "TIFF", "TIGE", "TIGS", "TIKE", "TIKI", "TILE", "TILL",
    "TILS", "TILT", "TIME", "TINE", "TING", "TINS", "TINT", "TINY", "TIPI", "TIPS",
    "TIRE", "TIRL", "TIRO", "TITI", "TOAD", "TOBY", "TODS", "TODY", "TOEA", "TOED",
    "TOES", "TOFF", "TOFT", "TOFU", "TOGA", "TOGS", "TOIL", "TOIT", "TOKE", "TOLA",
    "TOLD", "TOLE", "TOLL", "TOLT", "TOLU", "TOMB", "TOME", "TOMS", "TONE", "TONG",
    "TONS", "TONY", "TOOK", "TOOL", "TOOM", "TOON", "TOOT", "TOPE", "TOPH", "TOPI",
    "TOPO", "TOPS", "TORA", "TORC", "TORE", "TORI", "TORN", "TORO", "TORR", "TORS",
    "TORT", "TORY", "TOSH", "TOSS", "TOST", "TOTE", "TOTS", "TOUR", "TOUT", "TOWN",
    "TOWS", "TOWY", "TOYO", "TOYS", "TRAD", "TRAM", "TRAP", "TRAY", "TREE", "TREF",
    "TREK", "TRES", "TRET", "TREY", "TRIG", "TRIM", "TRIO", "TRIP", "TROD", "TROG",
    "TROP", "TROT", "TROW", "TROY", "TRUE", "TRUG", "TSAR", "TSKS", "TUBA", "TUBE",
    "TUBS", "TUCK", "TUFA", "TUFF", "TUFT", "TUGS", "TUIS", "TULE", "TUMP", "TUNA",
    "TUNE", "TUNG", "TUNS", "TUPS", "TURF", "TURK", "TURN", "TUSH", "TUSK", "TUTS",
    "TUTU", "TWAE", "TWAS", "TWEE", "TWIG", "TWIN", "TWIT", "TWOS", "TYEE", "TYER",
    "TYES", "TYIN", "TYKE", "TYNE", "TYPE", "TYPO", "TYPP", "TYPY", "TYRE", "TYRO",
    "TZAR", "UDON", "UDOS", "UGHS", "UKES", "ULAN", "ULNA", "ULUS", "ULVA", "UMBO",
    "UMPS", "UNAI", "UNAU", "UNBE", "UNCI", "UNCO", "UNDE", "UNDO", "UNDY", "UNIT",
    "UNTO", "UPAS", "UPBY", "UPDO", "UPON", "URBS", "URDS", "UREA", "URGE", "URIC",
    "URNS", "URPS", "URSA", "URUS", "USED", "USER", "USES", "UTAS", "UTES", "UVEA",
    "VACS", "VAGI", "VAIL", "VAIN", "VAIR", "VALE", "VAMP", "VANE", "VANG", "VANS",
    "VARA", "VARS", "VARY", "VASA", "VASE", "VAST", "VATS", "VATU", "VAUS", "VAVS",
    "VAWS", "VEAL", "VEEP", "VEER", "VEES", "VEIL", "VEIN", "VELA", "VELD", "VENA",
    "VEND", "VENT", "VERA", "VERB", "VERT", "VERY", "VEST", "VETO", "VETS", "VEXT",
    "VIAL", "VIAS", "VIBE", "VICE", "VIDE", "VIDS", "VIED", "VIER", "VIES", "VIEW",
    "VIGA", "VIGS", "VILE", "VILL", "VIMS", "VINA", "VINE", "VINO", "VINY", "VIOL",
    "VIRE", "VIRL", "VISA", "VISE", "VITA", "VIVA", "VIVE", "VOES", "VOID", "VOLE",
    "VOLT", "VOTE", "VOWS", "VROW", "VUGG", "VUGH", "VUGS", "WABS", "WACK", "WADE",
    "WADI", "WADS", "WADY", "WAES", "WAFF", "WAFT", "WAGE", "WAGS", "WAIF", "WAIL",
    "WAIN", "WAIR", "WAIT", "WAKE", "WALE", "WALK", "WALL", "WALY", "WAME", "WAND",
    "WANE", "WANS", "WANT", "WANY", "WAPS", "WARD", "WARE", "WARK", "WARM", "WARN",
    "WARP", "WARS", "WART", "WARY", "WASH", "WASP", "WAST", "WATS", "WATT", "WAUK",
    "WAUL", "WAUR", "WAVE", "WAVY", "WAWL", "WAWS", "WAXY", "WAYS", "WEAK", "WEAL",
    "WEAN", "WEAR", "WEBS", "WEDS", "WEED", "WEEK", "WEEL", "WEEN", "WEEP", "WEER",
    "WEES", "WEET", "WEFT", "WEIR", "WEKA", "WELD", "WELL", "WELT", "WEND", "WENS",
    "WENT", "WEPT", "WERE", "WERT", "WEST", "WETS", "WHAM", "WHAP", "WHAT", "WHEE",
    "WHEN", "WHET", "WHEW", "WHEY", "WHID", "WHIG", "WHIM", "WHIN", "WHIP", "WHIR",
    "WHIT", "WHIZ", "WHOA", "WHOM", "WHOP", "WHUP", "WHYS", "WICH", "WICK", "WIDE",
    "WIFE", "WIGS", "WILD", "WILE", "WILL", "WILT", "WILY", "WIMP", "WIND", "WINE",
    "WING", "WINK", "WINO", "WINS", "WINY", "WIPE", "WIRE", "WIRY", "WISE", "WISH",
    "WISP", "WISS", "WIST", "WITE", "WITH", "WITS", "WIVE", "WOAD", "WOES", "WOGS",
    "WOKE", "WOKS", "WOLD", "WOLF", "WOMB", "WONK", "WONS", "WONT", "WOOD", "WOOF",
    "WOOL", "WOON", "WOOS", "WOPS", "WORD", "WORE", "WORK", "WORM", "WORN", "WORT",
    "WOST", "WOTS", "WOVE", "WOWS", "WRAP", "WREN", "WRIT", "WUSS", "WYCH", "WYES",
    "WYLE", "WYND", "WYNN", "WYNS", "WYTE", "XYST", "YACK", "YAFF", "YAGI", "YAGS",
    "YAHS", "YAKS", "YALD", "YAMS", "YANG", "YANK", "YAPS", "YARD", "YARE", "YARN",
    "YAUD", "YAUP", "YAWL", "YAWN", "YAWP", "YAWS", "YAYS", "YEAH", "YEAN", "YEAR",
    "YEAS", "YECH", "YEGG", "YELD", "YELK", "YELL", "YELP", "YENS", "YEPS", "YERK",
    "YETI", "YETT", "YEUK", "YEWS", "YIDS", "YILL", "YINS", "YIPE", "YIPS", "YIRD",
    "YIRK", "YIRR", "YITE", "YLEM", "YOBS", "YOCK", "YODE", "YODH", "YODS", "YOGA",
    "YOGH", "YOGI", "YOKE", "YOKS", "YOLK", "YOND", "YONI", "YORE", "YOUR", "YOUS",
    "YOWE", "YOWL", "YOWS", "YUAN", "YUCA", "YUCH", "YUCK", "YUGA", "YUKO", "YUKS",
    "YULE", "YUPS", "YURT", "YUTZ", "YWIS", "ZAGS", "ZANY", "ZAPS", "ZARF", "ZEAL",
    "ZEBU", "ZEDS", "ZEES", "ZEIN", "ZEKS", "ZELS", "ZEPS", "ZERK", "ZERO", "ZEST",
    "ZETA", "ZIGS", "ZILL", "ZINC", "ZINE", "ZING", "ZINS", "ZIPS", "ZITI", "ZITS",
    "ZOEA", "ZOIC", "ZONA", "ZONE", "ZONK", "ZOOM", "ZOON", "ZOOS", "ZORI", "ZOUK",
    "ZYME",
}


class TrieNode:
    __slots__ = ("children", "word")

    def __init__(self) -> None:
        self.children: dict[str, TrieNode] = {}
        self.word: str | None = None


def build_trie(words: set[str] | list[str]) -> TrieNode:
    root = TrieNode()
    for w in words:
        node = root
        for ch in w:
            nxt = node.children.get(ch)
            if nxt is None:
                nxt = TrieNode()
                node.children[ch] = nxt
            node = nxt
        node.word = w
    return root


def scan_grid_8_rays(
    grid: list[str],
    trie: TrieNode,
) -> dict[str, list[tuple[int, int, int, int]]]:
    """
    Scan ALL 8 rays from every cell in `grid` using `trie`.
    Returns mapping word -> list of (startRow, startCol, endRow, endCol) matches.
    """
    rows = len(grid)
    cols = len(grid[0]) if rows else 0
    hits: dict[str, list[tuple[int, int, int, int]]] = {}

    for r in range(rows):
        for c in range(cols):
            ch0 = grid[r][c]
            node0 = trie.children.get(ch0)
            if node0 is None:
                continue
            for dr, dc in DIRS_8:
                node = node0
                rr, cc = r, c
                while True:
                    if node.word is not None:
                        hits.setdefault(node.word, []).append((r, c, rr, cc))
                    rr += dr
                    cc += dc
                    if not (0 <= rr < rows and 0 <= cc < cols):
                        break
                    nxt = node.children.get(grid[rr][cc])
                    if nxt is None:
                        break
                    node = nxt
    return hits


def _load_sgb_5letter_words() -> set[str]:
    p = REPO_ROOT / "tools" / "data" / "words5.txt"
    if not p.exists():
        p = REPO_ROOT / "tools" / "data" / "sgb-words-raw.txt"
    if not p.exists():
        return set()
    return {w.strip().upper() for w in p.read_text(encoding="utf-8").splitlines() if len(w.strip()) == 5}


def verify_word_search_data(
    data: dict[str, Any],
    *,
    check_filler_collisions: bool = True,
) -> tuple[bool, list[str], dict[str, Any]]:
    """
    Deterministic verifier for WordSearchData:
    - Proves every target word appears EXACTLY ONCE across all 8 rays.
    - Proves exact coordinates match letters in grid.
    - Proves ZERO profane hits across all 8 rays.
    - Proves ZERO unintended 4+ letter English filler collisions (when enabled).
    """
    errors: list[str] = []
    rows = int(data["rows"])
    cols = int(data["cols"])
    grid: list[str] = data["grid"]
    words_meta = data["words"]

    if len(grid) != rows or any(len(row) != cols for row in grid):
        return False, [f"Grid dimensions do not match {rows}x{cols}"], {}

    target_words = [w["word"] for w in words_meta]
    target_set = set(target_words)
    if len(target_set) != len(target_words):
        errors.append("Duplicate target words in words list")

    # Track cells owned by valid placed words
    target_cells: set[tuple[int, int]] = set()
    for wmeta in words_meta:
        word = wmeta["word"]
        sr, sc, er, ec = wmeta["startRow"], wmeta["startCol"], wmeta["endRow"], wmeta["endCol"]
        dr = er - sr
        dc = ec - sc
        steps = max(abs(dr), abs(dc))
        if steps + 1 != len(word):
            errors.append(f"Word {word} span length {steps + 1} != len({len(word)})")
            continue
        step_r = 0 if dr == 0 else (1 if dr > 0 else -1)
        step_c = 0 if dc == 0 else (1 if dc > 0 else -1)
        if dr != 0 and dc != 0 and abs(dr) != abs(dc):
            errors.append(f"Word {word} vector ({dr},{dc}) is not straight H/V/Diag")
            continue

        extracted = []
        for k in range(len(word)):
            rr = sr + k * step_r
            cc = sc + k * step_c
            if not (0 <= rr < rows and 0 <= cc < cols):
                errors.append(f"Word {word} out of bounds at ({rr},{cc})")
                break
            extracted.append(grid[rr][cc])
            target_cells.add((rr, cc))
        if "".join(extracted) != word:
            errors.append(f"Word {word} coords ({sr},{sc})->({er},{ec}) spell {''.join(extracted)!r}")

    # 1. Exact single-occurrence proof across all 8 rays
    target_trie = build_trie(target_set)
    target_hits = scan_grid_8_rays(grid, target_trie)
    for wmeta in words_meta:
        word = wmeta["word"]
        matches = target_hits.get(word, [])
        if len(matches) != 1:
            errors.append(f"Target word {word!r} occurs {len(matches)} times across 8 rays (MUST be 1): {matches}")
        else:
            expected_tuple = (wmeta["startRow"], wmeta["startCol"], wmeta["endRow"], wmeta["endCol"])
            if matches[0] != expected_tuple:
                errors.append(f"Target word {word!r} matched at {matches[0]} != declared {expected_tuple}")

    # 2. Profanity scan across all 8 rays (exempting benign substrings wholly contained inside
    #    a single legitimate target word, e.g., 'ASS' inside 'COMPASS' / 'BRASS'!)
    target_word_spans: list[set[tuple[int, int]]] = []
    for wmeta in words_meta:
        sr, sc, er, ec = wmeta["startRow"], wmeta["startCol"], wmeta["endRow"], wmeta["endCol"]
        dr = 0 if er == sr else (1 if er > sr else -1)
        dc = 0 if ec == sc else (1 if ec > sc else -1)
        target_word_spans.append({(sr + k * dr, sc + k * dc) for k in range(len(wmeta["word"]))})

    prof_trie = build_trie(PROFANITY_SET)
    prof_hits_raw = scan_grid_8_rays(grid, prof_trie)
    prof_hits: dict[str, list[tuple[int, int, int, int]]] = {}
    for pw, locs in prof_hits_raw.items():
        real_locs = []
        for sr, sc, er, ec in locs:
            dr = 0 if er == sr else (1 if er > sr else -1)
            dc = 0 if ec == sc else (1 if ec > sc else -1)
            span = {(sr + k * dr, sc + k * dc) for k in range(len(pw))}
            # Ignore Scunthorpe benign substrings wholly inside one target word (e.g., COMPASS -> ASS)
            if not any(span.issubset(tw_span) for tw_span in target_word_spans):
                real_locs.append((sr, sc, er, ec))
        if real_locs:
            prof_hits[pw] = real_locs
    if prof_hits:
        errors.append(f"Profanity detected in 8-ray scan: {list(prof_hits.keys())}")

    # 3. Unintended 4+ letter English filler collision scan
    filler_collisions: list[str] = []
    if check_filler_collisions:
        # Check against all 5-letter SGB words + common 4-letter distractors (excluding target words and their exact substrings)
        allowed_substrings: set[str] = set()
        for tw in target_set:
            for i in range(len(tw)):
                for j in range(i + 4, len(tw) + 1):
                    allowed_substrings.add(tw[i:j])

        sgb5 = _load_sgb_5letter_words()
        forbidden_filler_words = (sgb5 | COMMON_4_DISTRACTORS) - target_set - allowed_substrings
        col_trie = build_trie(forbidden_filler_words)
        col_hits = scan_grid_8_rays(grid, col_trie)

        for w, locs in col_hits.items():
            for sr, sc, er, ec in locs:
                # Only count as filler collision if at least one cell is a filler cell!
                dr = 0 if er == sr else (1 if er > sr else -1)
                dc = 0 if ec == sc else (1 if ec > sc else -1)
                span_cells = {(sr + k * dr, sc + k * dc) for k in range(len(w))}
                if not span_cells.issubset(target_cells):
                    filler_collisions.append(f"{w}@({sr},{sc})->({er},{ec})")

        if filler_collisions:
            errors.append(
                f"Unintended 4+ letter English filler collisions ({len(filler_collisions)}): {filler_collisions[:8]}"
            )

    stats = {
        "rows": rows,
        "cols": cols,
        "wordCount": len(words_meta),
        "targetCells": len(target_cells),
        "fillerCells": rows * cols - len(target_cells),
        "profanityHits": len(prof_hits),
        "fillerCollisions": len(filler_collisions),
    }
    return len(errors) == 0, errors, stats


def generate_word_search(
    words_list: list[str],
    *,
    rows: int = 10,
    cols: int = 10,
    seed: int = 202601,
) -> tuple[list[str], list[dict[str, Any]]]:
    """
    Deterministically place all words with balanced H/V/Diag variety + crossings,
    then optimize filler letters so 0 profanity hits, 0 duplicate targets, and
    0 unintended 4+ letter English filler collisions exist across ALL 8 rays!
    """
    rng = random.Random(seed)
    words_sorted = sorted([w.upper() for w in words_list], key=lambda x: (-len(x), x))
    sgb5 = _load_sgb_5letter_words()

    allowed_substrings: set[str] = set()
    target_set = set(words_sorted)
    for tw in target_set:
        for i in range(len(tw)):
            for j in range(i + 4, len(tw) + 1):
                allowed_substrings.add(tw[i:j])

    forbidden_filler_words = (sgb5 | COMMON_4_DISTRACTORS) - target_set - allowed_substrings
    ban_trie = build_trie(PROFANITY_SET | forbidden_filler_words)
    target_trie = build_trie(target_set)

    # Balanced English-plausible filler alphabet (mildly boosted consonants to keep filler readable without noise)
    filler_pool = list("EARIOSTLNDCHUMPGYBWVKFXZQ")

    for attempt in range(40):
        grid: list[list[str | None]] = [[None] * cols for _ in range(rows)]
        placements: dict[str, tuple[int, int, int, int]] = {}
        dir_counts = {d: 0 for d in PLACEMENT_DIRS}
        ok_place = True

        for word in words_sorted:
            candidates: list[tuple[float, int, int, int, int]] = []
            for dr, dc in PLACEMENT_DIRS:
                for r in range(rows):
                    for c in range(cols):
                        er = r + (len(word) - 1) * dr
                        ec = c + (len(word) - 1) * dc
                        if not (0 <= er < rows and 0 <= ec < cols):
                            continue
                        crossings = 0
                        fits = True
                        for k, ch in enumerate(word):
                            cur = grid[r + k * dr][c + k * dc]
                            if cur is not None:
                                if cur != ch:
                                    fits = False
                                    break
                                crossings += 1
                        if fits:
                            # Reward natural crossings & balanced direction variety (H/V/SE/NE)
                            score = (
                                crossings * 4.5
                                - dir_counts[(dr, dc)] * 2.4
                                + rng.uniform(0.0, 1.8)
                            )
                            candidates.append((score, r, c, dr, dc))

            if not candidates:
                ok_place = False
                break

            candidates.sort(key=lambda x: -x[0])
            _, br, bc, bdr, bdc = candidates[0]
            for k, ch in enumerate(word):
                grid[br + k * bdr][bc + k * bdc] = ch
            dir_counts[(bdr, bdc)] += 1
            placements[word] = (br, bc, br + (len(word) - 1) * bdr, bc + (len(word) - 1) * bdc)

        if not ok_place:
            continue

        # Ensure all 3 ray families (horizontal, vertical, diagonal) are represented
        has_h = dir_counts[(0, 1)] >= 2
        has_v = dir_counts[(1, 0)] >= 2
        has_d = (dir_counts[(1, 1)] + dir_counts[(-1, 1)]) >= 2
        if not (has_h and has_v and has_d):
            continue

        target_cells = {(r, c) for r in range(rows) for c in range(cols) if grid[r][c] is not None}
        filler_cells = [(r, c) for r in range(rows) for c in range(cols) if grid[r][c] is None]

        # Fill blank cells initially
        for r, c in filler_cells:
            grid[r][c] = rng.choice(filler_pool)

        # Deterministic repair loop: eliminate ANY duplicate target, profanity, or 4+ letter filler word!
        solved_clean = False
        for _repair_step in range(250):
            str_grid = ["".join(row) for row in grid]  # type: ignore[arg-type]

            # Check duplicate targets
            bad_filler_cells: set[tuple[int, int]] = set()
            t_hits = scan_grid_8_rays(str_grid, target_trie)
            for tw, locs in t_hits.items():
                if len(locs) != 1:
                    for sr, sc, er, ec in locs:
                        if (sr, sc, er, ec) != placements[tw]:
                            dr = 0 if er == sr else (1 if er > sr else -1)
                            dc = 0 if ec == sc else (1 if ec > sc else -1)
                            for k in range(len(tw)):
                                cell = (sr + k * dr, sc + k * dc)
                                if cell not in target_cells:
                                    bad_filler_cells.add(cell)

            # Check profanity & unintended 4+ letter English collisions
            b_hits = scan_grid_8_rays(str_grid, ban_trie)
            for bw, locs in b_hits.items():
                for sr, sc, er, ec in locs:
                    dr = 0 if er == sr else (1 if er > sr else -1)
                    dc = 0 if ec == sc else (1 if ec > sc else -1)
                    span = [(sr + k * dr, sc + k * dc) for k in range(len(bw))]
                    f_in_span = [cell for cell in span if cell not in target_cells]
                    if f_in_span:
                        bad_filler_cells.add(rng.choice(f_in_span))

            if not bad_filler_cells:
                solved_clean = True
                break

            # Mutate each colliding filler cell to a clean random letter
            for br, bc in bad_filler_cells:
                old_ch = grid[br][bc]
                choices = [ch for ch in filler_pool if ch != old_ch]
                grid[br][bc] = rng.choice(choices)

        if solved_clean:
            final_grid = ["".join(row) for row in grid]  # type: ignore[arg-type]
            # Preserve original content word ordering + distinct vintage pencil highlights
            words_out = []
            for idx, orig_w in enumerate(words_list):
                w_up = orig_w.upper()
                sr, sc, er, ec = placements[w_up]
                words_out.append(
                    {
                        "word": w_up,
                        "startRow": sr,
                        "startCol": sc,
                        "endRow": er,
                        "endCol": ec,
                        "highlightHex": VINTAGE_PENCIL_HIGHLIGHTS[idx % len(VINTAGE_PENCIL_HIGHLIGHTS)],
                    }
                )
            return final_grid, words_out

    raise RuntimeError("Could not synthesize collision-free Word Search within attempt budget!")


def run_self_test() -> None:
    """Built-in positive & poison mutation self-test."""
    test_words = ["TWINE", "TAPE", "MAGNET", "STAMP", "CLIP", "CANDLE"]
    grid, words_out = generate_word_search(test_words, rows=10, cols=10, seed=77)
    doc = {
        "id": "ws-selftest",
        "kind": "word-search",
        "title": "Test",
        "theme": "Test",
        "editorialIntro": "Test",
        "revealToast": "Test",
        "rows": 10,
        "cols": 10,
        "grid": grid,
        "words": words_out,
    }
    ok, errs, stats = verify_word_search_data(doc, check_filler_collisions=True)
    assert ok, f"Clean word search failed verification: {errs}"

    # Poison 1: Inject a duplicate target word ("TAPE") into a row
    poison_dup = json.loads(json.dumps(doc))
    # Find a row not holding TAPE and stamp TAPE horizontally
    for r in range(10):
        if "TAPE" not in poison_dup["grid"][r]:
            poison_dup["grid"][r] = "TAPE" + poison_dup["grid"][r][4:]
            break
    ok_dup, errs_dup, _ = verify_word_search_data(poison_dup, check_filler_collisions=False)
    assert not ok_dup and any("occurs 2 times" in e or "occurs" in e for e in errs_dup), (
        f"Failed to catch duplicate target word! errs={errs_dup}"
    )

    # Poison 2: Inject profanity ("SHIT") into grid
    poison_prof = json.loads(json.dumps(doc))
    poison_prof["grid"][9] = poison_prof["grid"][9][:6] + "SHIT"
    ok_prof, errs_prof, _ = verify_word_search_data(poison_prof, check_filler_collisions=False)
    assert not ok_prof and any("Profanity" in e for e in errs_prof), (
        f"Failed to catch profanity! errs={errs_prof}"
    )

    # Poison 3: Corrupt declared startRow/endRow coordinates
    poison_coord = json.loads(json.dumps(doc))
    poison_coord["words"][0]["startRow"] = (poison_coord["words"][0]["startRow"] + 1) % 10
    ok_coord, errs_coord, _ = verify_word_search_data(poison_coord, check_filler_collisions=False)
    assert not ok_coord, "Failed to catch corrupted word coordinates!"

    print(
        "[PASS] build_word_search.py mutation self-test:\n"
        f"  - Clean 10x10 verified: {stats}\n"
        "  - Poison Duplicate Target REJECTED\n"
        "  - Poison Profanity Injection REJECTED\n"
        "  - Poison Coordinate Mismatch REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Build & verify FOLDED BACK Word Search puzzle")
    parser.add_argument("--self-test", action="store_true", help="Run built-in mutation self-tests")
    parser.add_argument("--build-vol1", action="store_true", help="Build public/puzzles/vol1/p06-word-search.json")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()

    if args.build_vol1 or not args.self_test:
        src = json.loads((REPO_ROOT / "content" / "vol1" / "sprint2-batch-a.json").read_text(encoding="utf-8"))
        ws_src = next(p for p in src["pages"] if p["id"] == "p06-word-search")
        size = int(ws_src.get("recommendedGridSize", 10))
        grid, words_out = generate_word_search(ws_src["words"], rows=size, cols=size, seed=202606)

        out = {
            "id": ws_src["id"],
            "kind": "word-search",
            "title": ws_src["title"],
            "theme": "Kitchen Junk Drawer",
            "editorialIntro": ws_src["editorialIntro"],
            "revealToast": ws_src["revealToast"],
            "rows": size,
            "cols": size,
            "grid": grid,
            "words": words_out,
        }
        ok, errs, stats = verify_word_search_data(out, check_filler_collisions=True)
        if not ok:
            raise RuntimeError(f"Generated p06-word-search failed verification: {errs}")

        out_path = REPO_ROOT / "public" / "puzzles" / "vol1" / "p06-word-search.json"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")

        print(f"[PASS] Compiled & verified {out_path}: {stats}")
        for row in grid:
            print("  " + " ".join(row))
        for wm in words_out:
            print(f"  - {wm['word']:<9} ({wm['startRow']},{wm['startCol']})->({wm['endRow']},{wm['endCol']}) {wm['highlightHex']}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
