#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Deterministic Word Ladder BFS Solver & Verifier
Uses `networkx` wildcard-bucket graph construction over our clean curated English
dictionaries (4-letter common English + 5-letter Stanford GraphBase `tools/data/words5.txt`,
zero profanity) to prove:
1. Exact BFS optimal `par` (shortest path length).
2. Strict 1-letter Hamming step validity on every rung.
3. 100% real English dictionary membership on every rung (rejects gibberish!).
4. Built-in `--self-test` mutation proof rejecting 2-letter jumps, non-dictionary rungs,
   and false `par` claims!
"""

from __future__ import annotations

import argparse
import json
from collections import defaultdict
from pathlib import Path
from typing import Any

import networkx as nx

REPO_ROOT = Path(__file__).resolve().parents[2]

# Reuse clean 4-letter everyday English corpus & profanity list from build_word_search.py
import sys
THIS_DIR = Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

from build_word_search import COMMON_4_DISTRACTORS, PROFANITY_SET

# Additional everyday 4-letter words so standard Word Ladders (COLD->WARM, HEAD->TAIL, etc.) have full rich coverage
EXTRA_COMMON_4 = {
    "CORD", "WORD", "WORM", "WARM", "COLD", "HEAD", "HEAL", "TEAL", "TELL", "TALL",
    "TAIL", "HATE", "LOVE", "HAVE", "HOVE", "ROVE", "DOVE", "LIVE", "LAVE", "LATE",
    "FOUR", "FIVE", "FOUL", "FOOL", "FOOT", "FORT", "FORE", "FIRE", "FINE", "LINE",
    "LIME", "TIME", "TIDE", "WIDE", "WINE", "WIRE", "WISE", "RISE", "RICE", "MICE",
    "MILK", "MILE", "MILD", "WILD", "WILL", "WALL", "WALK", "TALK", "TASK", "MASK",
    "MAST", "FAST", "LAST", "CAST", "CART", "PART", "PARK", "DARK", "DARE", "CARE",
    "CAKE", "MAKE", "LAKE", "LATE", "DATE", "GATE", "GAME", "NAME", "SAME", "TAME",
    "SHIP", "SHOP", "SHOT", "SHOW", "SLOW", "SNOW", "GROW", "GLOW", "FLOW", "BLOW",
    "BLUE", "GLUE", "TRUE", "TREE", "FREE", "FLEE", "FLEA", "PLEA", "PLAY", "PLAN",
    "CLAN", "CLAP", "CLIP", "SLIP", "SLAP", "SNAP", "SOAP", "SOAK", "SOAR", "STAR",
    "STAY", "SWAY", "SWAN", "SWAM", "SWIM", "SLIM", "SLAM", "CLAM", "CALM", "PALM",
    "PALE", "TALE", "TALL", "BALL", "BELL", "BELT", "BOLT", "BOAT", "COAT", "GOAT",
    "GOLD", "HOLD", "SOLD", "FOLD", "TOLD", "BOLD", "BOND", "BAND", "HAND", "LAND",
    "SAND", "SEND", "BEND", "LEND", "MEND", "MIND", "WIND", "WING", "RING", "SING",
    "KING", "KIND", "FIND", "FOND", "POND", "PONY", "BONY", "BODY", "BODE", "BONE",
    "CONE", "TONE", "ZONE", "NONE", "DONE", "DOVE", "MOVE", "MORE", "SORE", "SORT",
    "PORT", "POST", "MOST", "MOSS", "LOSS", "LOSE", "ROSE", "NOSE", "NOTE", "VOTE",
    "BOOK", "COOK", "LOOK", "HOOK", "NOOK", "TOOK", "TOOL", "POOL", "COOL", "WOOL",
    "WOOD", "GOOD", "FOOD", "MOOD", "MOON", "NOON", "SOON", "SPOON"[:4], "RAIN",
    "PAIN", "MAIN", "GAIN", "VAIN", "VEIN", "REIN", "RUIN", "RUNG", "RANG", "SANG",
    "SONG", "LONG", "LUNG", "HUNG", "HUNT", "HURT", "CURT", "CURE", "PURE", "SURE",
    "SEED", "FEED", "NEED", "WEED", "WEEK", "SEEK", "MEEK", "MEET", "FEET", "FEEL",
    "PEEL", "REEL", "KEEL", "KEEP", "DEEP", "DEER", "BEER", "BEAR", "PEAR", "WEAR",
    "TEAR", "YEAR", "NEAR", "HEAR", "HEAT", "SEAT", "BEAT", "MEAT", "NEAT", "NEST",
    "BEST", "REST", "WEST", "TEST", "TEXT", "NEXT", "NEWT", "NEWS", "FEWS", "DEWS",
    "DAWN", "FAWN", "LAWN", "PAWN", "YAWN", "YARN", "BARN", "BARK", "LARK", "MARK",
    "MARS", "CARS", "CARD", "WARD", "YARD", "HARD", "HARE", "HARM", "FARM", "FORM",
    "FORK", "CORK", "CORN", "HORN", "TORN", "BORN", "BURN", "TURN", "TURF", "SURF",
    "CATS", "DOGS", "COTS", "DOTS", "COGS", "LOGS", "BOGS", "BAGS", "BATS", "RATS",
    "HATS", "MATS", "PATS", "POTS", "LOTS", "ROTS", "RODS", "NODS", "PODS", "CODS",
}


def load_dictionary(word_len: int) -> set[str]:
    """Load clean, uppercase, profanity-free English dictionary of exact length `word_len`."""
    if word_len == 4:
        words4_path = REPO_ROOT / "tools" / "data" / "words4.txt"
        base = ({w.upper() for w in COMMON_4_DISTRACTORS | EXTRA_COMMON_4 if len(w) == 4 and w.isalpha()}) - PROFANITY_SET
        words4_path.parent.mkdir(parents=True, exist_ok=True)
        if not words4_path.exists():
            words4_path.write_text("\n".join(sorted(base)) + "\n", encoding="utf-8")
        return base
    if word_len == 5:
        p = REPO_ROOT / "tools" / "data" / "words5.txt"
        if not p.exists():
            raise FileNotFoundError(f"Missing 5-letter dictionary: {p}")
        return {w.strip().upper() for w in p.read_text(encoding="utf-8").splitlines() if len(w.strip()) == 5} - PROFANITY_SET
    raise ValueError(f"Unsupported word ladder length: {word_len} (supported: 4, 5)")


def build_ladder_graph(words: set[str]) -> nx.Graph:
    """Build Hamming-distance-1 graph in O(N * L) via wildcard buckets."""
    buckets: dict[str, list[str]] = defaultdict(list)
    for w in words:
        for i in range(len(w)):
            key = w[:i] + "*" + w[i + 1 :]
            buckets[key].append(w)

    g = nx.Graph()
    g.add_nodes_from(words)
    for group in buckets.values():
        if len(group) < 2:
            continue
        for i in range(len(group)):
            u = group[i]
            for j in range(i + 1, len(group)):
                g.add_edge(u, group[j])
    return g


def hamming_distance(a: str, b: str) -> int:
    if len(a) != len(b):
        return -1
    return sum(1 for x, y in zip(a, b) if x != y)


def solve_word_ladder(
    start: str,
    end: str,
    *,
    graph: nx.Graph | None = None,
    dictionary: set[str] | None = None,
) -> dict[str, Any]:
    s = start.strip().upper()
    e = end.strip().upper()
    if len(s) != len(e):
        return {"solvable": False, "error": f"Length mismatch: {s} vs {e}"}

    words = dictionary if dictionary is not None else load_dictionary(len(s))
    if s not in words or e not in words:
        missing = [w for w in (s, e) if w not in words]
        return {"solvable": False, "error": f"Words not in clean dictionary: {missing}"}

    g = graph if graph is not None else build_ladder_graph(words)
    try:
        path = nx.shortest_path(g, s, e)
    except nx.NetworkXNoPath:
        return {"solvable": False, "error": f"No dictionary path exists between {s} and {e}"}

    par = len(path) - 1
    # Count up to 10 shortest paths to verify clean flexibility
    alt_paths = []
    for idx, p in enumerate(nx.all_shortest_paths(g, s, e)):
        alt_paths.append(p)
        if idx >= 9:
            break

    return {
        "solvable": True,
        "start": s,
        "end": e,
        "wordLength": len(s),
        "par": par,
        "optimalPath": path,
        "shortestPathCountCapped10": len(alt_paths),
    }


def verify_word_ladder_solution(
    start: str,
    end: str,
    path: list[str],
    declared_par: int | None = None,
    *,
    dictionary: set[str] | None = None,
    graph: nx.Graph | None = None,
) -> tuple[bool, list[str]]:
    """
    Strictly verify a proposed Word Ladder solution path:
    - Starts at `start`, ends at `end`.
    - Every rung is in clean English dictionary.
    - Every adjacent step has exact Hamming distance == 1.
    - No repeated rungs.
    - If `declared_par` is provided, proves `declared_par == true BFS shortest path length`.
    """
    errors: list[str] = []
    s = start.strip().upper()
    e = end.strip().upper()
    norm_path = [w.strip().upper() for w in path]

    if not norm_path or norm_path[0] != s or norm_path[-1] != e:
        errors.append(f"Path endpoints {norm_path[:1]}..{norm_path[-1:]} != ({s} -> {e})")

    words = dictionary if dictionary is not None else load_dictionary(len(s))
    seen: set[str] = set()
    for i, w in enumerate(norm_path):
        if len(w) != len(s):
            errors.append(f"Rung[{i}] {w!r} length != {len(s)}")
        if w not in words:
            errors.append(f"Rung[{i}] {w!r} is NOT a valid English dictionary word!")
        if w in seen:
            errors.append(f"Rung[{i}] {w!r} repeats an earlier word!")
        seen.add(w)
        if i > 0:
            hd = hamming_distance(norm_path[i - 1], w)
            if hd != 1:
                errors.append(
                    f"Illegal step {norm_path[i - 1]!r} -> {w!r}: Hamming distance={hd} (MUST be 1!)"
                )

    if declared_par is not None and not errors:
        res = solve_word_ladder(s, e, graph=graph, dictionary=words)
        if not res["solvable"]:
            errors.append(res["error"])
        elif res["par"] != declared_par:
            errors.append(
                f"Declared par={declared_par} != mathematically optimal BFS par={res['par']} (path={res['optimalPath']})"
            )

    return len(errors) == 0, errors


def run_self_test() -> None:
    """
    Built-in Mutation Self-Test:
    1. Solves & verifies clean 4-letter (COLD->WARM) and 5-letter (FLOUR->BREAD) ladders via BFS.
    2. REJECTS 2-letter jump poison (COLD -> WARD).
    3. REJECTS non-dictionary gibberish rung poison (COLD -> CXLD).
    4. REJECTS wrong par claim poison (claiming par=6 when true BFS par=4).
    """
    d4 = load_dictionary(4)
    g4 = build_ladder_graph(d4)
    d5 = load_dictionary(5)
    g5 = build_ladder_graph(d5)

    res4 = solve_word_ladder("COLD", "WARM", graph=g4, dictionary=d4)
    assert res4["solvable"] and res4["par"] == 4, f"COLD->WARM failed: {res4}"
    ok4, errs4 = verify_word_ladder_solution("COLD", "WARM", res4["optimalPath"], declared_par=4, dictionary=d4, graph=g4)
    assert ok4, f"Clean 4-letter verification failed: {errs4}"

    res5 = solve_word_ladder("FLOUR", "BREAD", graph=g5, dictionary=d5)
    assert res5["solvable"] and res5["par"] >= 4, f"FLOUR->BREAD failed: {res5}"
    ok5, errs5 = verify_word_ladder_solution("FLOUR", "BREAD", res5["optimalPath"], declared_par=res5["par"], dictionary=d5, graph=g5)
    assert ok5, f"Clean 5-letter verification failed: {errs5}"

    # Poison 1: 2-letter jump (COLD -> WORD: C->W and L->R = Hamming distance 2!)
    ok_jump, errs_jump = verify_word_ladder_solution("COLD", "WARM", ["COLD", "WORD", "WORM", "WARM"], dictionary=d4, graph=g4)
    assert not ok_jump and any("Hamming distance=2" in e for e in errs_jump), f"Failed to reject 2-letter jump: {errs_jump}"

    # Poison 2: Non-dictionary gibberish rung
    ok_gib, errs_gib = verify_word_ladder_solution("COLD", "WARM", ["COLD", "CXLD", "WALD", "WALM", "WARM"], dictionary=d4, graph=g4)
    assert not ok_gib and any("NOT a valid English dictionary word" in e for e in errs_gib), f"Failed to reject gibberish: {errs_gib}"

    # Poison 3: False par claim
    ok_par, errs_par = verify_word_ladder_solution("COLD", "WARM", res4["optimalPath"], declared_par=6, dictionary=d4, graph=g4)
    assert not ok_par and any("Declared par=6" in e for e in errs_par), f"Failed to reject false par: {errs_par}"

    print(
        "[PASS] solve_word_ladder.py mutation self-test:\n"
        f"  - Clean 4-letter (COLD->WARM): par={res4['par']}, path={' -> '.join(res4['optimalPath'])} (dict={len(d4)} words)\n"
        f"  - Clean 5-letter (FLOUR->BREAD): par={res5['par']}, path={' -> '.join(res5['optimalPath'])} (dict={len(d5)} words)\n"
        "  - Poison 2-Letter Jump (COLD->WARD) REJECTED\n"
        "  - Poison Non-Dictionary Gibberish (CXLD) REJECTED\n"
        "  - Poison False Par (par=6 vs optimal 4) REJECTED"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Word Ladder BFS solver & verifier")
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--solve", nargs=2, metavar=("START", "END"))
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
    if args.solve:
        print(json.dumps(solve_word_ladder(args.solve[0], args.solve[1]), indent=2))
    if not args.self_test and not args.solve:
        run_self_test()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
