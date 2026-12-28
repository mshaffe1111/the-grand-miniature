#!/usr/bin/env python3
"""
Classic Puzzles (FOLDED BACK) — Deterministic Murdle / Logic Grid CSP Solver
Enumerates all bijective entity assignments (suspect -> item, suspect -> location),
evaluates formal clue constraints, proves strict uniqueness (`solutionCount === 1`),
runs Leave-One-Out clue-minimality audit (`redundantClues == 0`), and includes a
built-in `--self-test` mutation proof rejecting contradictory (`0`) and ambiguous (`>=2`) boards.
"""

from __future__ import annotations

import argparse
import itertools
import json
from pathlib import Path
from typing import Any, Callable


Assignment = dict[str, tuple[str, str]]  # suspect_id -> (item_id, location_id)
Predicate = Callable[[Assignment], bool]


def solve_logic_grid(
    suspects: list[str],
    items: list[str],
    locations: list[str],
    predicates: list[Predicate],
) -> list[Assignment]:
    """Exhaustively find all valid bijective assignments satisfying every clue predicate."""
    valid: list[Assignment] = []
    for item_perm in itertools.permutations(items):
        for loc_perm in itertools.permutations(locations):
            asgn: Assignment = {
                s: (item_perm[i], loc_perm[i]) for i, s in enumerate(suspects)
            }
            if all(pred(asgn) for pred in predicates):
                valid.append(asgn)
    return valid


def audit_clue_minimality(
    suspects: list[str],
    items: list[str],
    locations: list[str],
    predicates: list[Predicate],
) -> tuple[list[Assignment], list[int]]:
    """
    Prove exact uniqueness AND run Leave-One-Out minimality check.
    Returns (solutions, redundant_clue_indices).
    """
    sols = solve_logic_grid(suspects, items, locations, predicates)
    redundant: list[int] = []
    if len(sols) == 1:
        for i in range(len(predicates)):
            subset = [p for j, p in enumerate(predicates) if j != i]
            sub_sols = solve_logic_grid(suspects, items, locations, subset)
            if len(sub_sols) == 1:
                redundant.append(i)
    return sols, redundant


def verify_murdle_case01(data: dict[str, Any]) -> tuple[bool, list[str], dict[str, Any]]:
    """
    Deterministically prove Case #01 (supports both Grand Miniature 'Vanishing Golden Pretzel'
    and legacy 'Saffron Tart' schemas) from formal clue predicates, proving:
      - solutionCount === 1
      - redundantClues === 0 (Leave-One-Out minimality)
      - 100% match with declared solution & culpritSuspectId
      - all clue cards <= 95 chars
    """
    errors: list[str] = []
    suspects = [s["id"] for s in data["suspects"]]
    items = [it["id"] for it in data["items"]]
    locations = [loc["id"] for loc in data["locations"]]
    item_set = set(items)

    for idx, clue in enumerate(data.get("clues", [])):
        if len(clue) > 95:
            errors.append(f"Clue[{idx}] exceeds 95 chars ({len(clue)} chars): {clue!r}")

    if {"spyglass", "glove", "wrench"}.issubset(item_set):
        # Grand Miniature Case #01 — The Missing Golden Gear:
        def clue1(a: Assignment) -> bool:
            return any(it == "wrench" and loc == "coatroom" for it, loc in a.values()) and a["bellini"][0] != "wrench"

        def clue2(a: Assignment) -> bool:
            return any(it == "spyglass" and loc == "tower" for it, loc in a.values())

        def clue3(a: Assignment) -> bool:
            return a["pippa"][1] == "bakery"

        predicates = [clue1, clue2, clue3]
        scene_loc = "coatroom"
    elif {"needle", "shears", "duster"}.issubset(item_set):
        # Grand Miniature Vol 3 Case #02 — The Sabotaged Vinyl Record:
        def clue1(a: Assignment) -> bool:
            return any(it == "shears" and loc == "pit" for it, loc in a.values()) and a["barnaby"][0] != "shears"

        def clue2(a: Assignment) -> bool:
            return any(it == "needle" and loc == "dome" for it, loc in a.values())

        def clue3(a: Assignment) -> bool:
            return a["finnegan"][1] == "gallery"

        predicates = [clue1, clue2, clue3]
        scene_loc = "pit"
    elif {"punch", "cloche", "scarf"}.issubset(item_set):
        # Grand Miniature Vol 4 Case #05 — The Vanished Express Timetable:
        def clue1(a: Assignment) -> bool:
            return any(it == "cloche" and loc == "dining" for it, loc in a.values())

        def clue2(a: Assignment) -> bool:
            return a["vera"][1] == "deck" and a["vera"][0] != "punch"

        def clue3(a: Assignment) -> bool:
            return a["henri"][1] != "berth"

        predicates = [clue1, clue2, clue3]
        scene_loc = "berth"
    elif {"glove", "watch", "teapot"}.issubset(item_set):
        # Vol 4 Replay Case #06 — The Vanished Brass Ticket Punch:
        def clue1(a: Assignment) -> bool:
            return a["arthur"][1] != "deck" and all(loc != "deck" for it, loc in a.values() if it == "glove")

        def clue2(a: Assignment) -> bool:
            return a["nadia"][1] != "lounge" and all(loc != "deck" for it, loc in a.values() if it == "teapot")

        def clue3(a: Assignment) -> bool:
            return all(loc != "baggage" for it, loc in a.values() if it == "teapot") and a["nadia"][1] != "deck"

        predicates = [clue1, clue2, clue3]
        scene_loc = "baggage"
    elif {"whisk", "compass", "menu"}.issubset(item_set):
        # Vol 4 Replay Case #07 — The Collapsed Midnight Souffle:
        def clue1(a: Assignment) -> bool:
            return a["sylvie"][0] == "menu"

        def clue2(a: Assignment) -> bool:
            return any(it == "menu" and loc == "salon" for it, loc in a.values()) and a["aloysius"][0] != "whisk"

        def clue3(a: Assignment) -> bool:
            return all(loc != "caboose" for it, loc in a.values() if it == "whisk")

        predicates = [clue1, clue2, clue3]
        scene_loc = "galley"
    elif {"key", "brooch", "bow", "lantern"}.issubset(item_set):
        # Vol 4 Replay Case #08 (4x4 Spicy!) — The Sleeper Car Sabotage:
        def clue1(a: Assignment) -> bool:
            return a["marco"][0] == "bow"

        def clue2(a: Assignment) -> bool:
            return any(it == "bow" and loc == "vault" for it, loc in a.values()) and any(
                it == "lantern" and loc == "pantry" for it, loc in a.values()
            )

        def clue3(a: Assignment) -> bool:
            return a["felix"][0] not in ("key", "brooch")

        def clue4(a: Assignment) -> bool:
            return a["ingrid"][0] != "key"

        def clue5(a: Assignment) -> bool:
            return all(loc != "dome" for it, loc in a.values() if it == "key")

        predicates = [clue1, clue2, clue3, clue4, clue5]
        scene_loc = "comp4"
    elif {"trowel", "eyepiece", "reel"}.issubset(item_set):
        # Grand Miniature Vol 5 Case #09 — The Missing Moon-Orchid Bulb:
        def clue1(a: Assignment) -> bool:
            return any(it == "eyepiece" and loc == "dome" for it, loc in a.values())

        def clue2(a: Assignment) -> bool:
            return any(it == "reel" and loc == "deck" for it, loc in a.values()) and a["linnea"][1] != "dome"

        def clue3(a: Assignment) -> bool:
            return a["galileo"][0] != "eyepiece" and a["linnea"][0] != "trowel"

        predicates = [clue1, clue2, clue3]
        scene_loc = "terrace"
    elif {"pruner", "sextant", "flask"}.issubset(item_set):
        # Vol 5 Replay Case #10 — The Missing Brass Pruner:
        def clue1(a: Assignment) -> bool:
            return a["orion"][1] != "arbor" and all(loc != "arbor" for it, loc in a.values() if it == "pruner")

        def clue2(a: Assignment) -> bool:
            return a["violet"][1] != "catwalk" and all(loc != "arbor" for it, loc in a.values() if it == "flask")

        def clue3(a: Assignment) -> bool:
            return all(loc != "belfry" for it, loc in a.values() if it == "flask") and a["violet"][1] != "arbor"

        predicates = [clue1, clue2, clue3]
        scene_loc = "belfry"
    elif {"prism", "trowel", "map"}.issubset(item_set):
        # Vol 5 Replay Case #11 — The Swiped Starlight Prism:
        def clue1(a: Assignment) -> bool:
            return a["stella"][0] == "map"

        def clue2(a: Assignment) -> bool:
            return any(it == "map" and loc == "veranda" for it, loc in a.values()) and a["jasper"][0] != "prism"

        def clue3(a: Assignment) -> bool:
            return all(loc != "nursery" for it, loc in a.values() if it == "prism")

        predicates = [clue1, clue2, clue3]
        scene_loc = "cupola"
    elif {"lens", "shears", "compass", "vial"}.issubset(item_set):
        # Vol 5 Replay Case #12 (4x4 Spicy!) — The Starlight Dome Conspiracy:
        def clue1(a: Assignment) -> bool:
            return any(it == "vial" and loc == "atrium" for it, loc in a.values())

        def clue2(a: Assignment) -> bool:
            return any(it == "lens" and loc == "rotunda" for it, loc in a.values()) and a["astrid"][0] != "lens"

        def clue3(a: Assignment) -> bool:
            return a["darius"][1] == "balcony" and a["darius"][0] != "compass"

        def clue4(a: Assignment) -> bool:
            return a["astrid"][1] != "atrium"

        def clue5(a: Assignment) -> bool:
            return a["bernard"][0] != "vial"

        predicates = [clue1, clue2, clue3, clue4, clue5]
        scene_loc = "atrium"
    elif {"astrolabe", "nib", "lens"}.issubset(item_set):
        # Grand Miniature Vol 6 Case #13 — The Waterlogged First Folio:
        def clue1(a: Assignment) -> bool:
            return a["marina"][1] == "stacks"

        def clue2(a: Assignment) -> bool:
            return a["theo"][0] == "astrolabe"

        def clue3(a: Assignment) -> bool:
            return a["theo"][1] != "cupola" and all(loc != "cupola" for it, loc in a.values() if it == "nib")

        predicates = [clue1, clue2, clue3]
        scene_loc = "cupola"
    elif {"sextant", "key", "quill"}.issubset(item_set):
        # Vol 6 Replay Case #14 — The Missing Brass Sextant:
        def clue1(a: Assignment) -> bool:
            return a["cora"][1] != "gallery" and all(loc != "gallery" for it, loc in a.values() if it == "sextant")

        def clue2(a: Assignment) -> bool:
            return a["finn"][1] != "pier" and all(loc != "gallery" for it, loc in a.values() if it == "quill")

        def clue3(a: Assignment) -> bool:
            return all(loc != "vault" for it, loc in a.values() if it == "quill") and a["finn"][1] != "gallery"

        predicates = [clue1, clue2, clue3]
        scene_loc = "vault"
    elif {"hourglass", "bell", "ledger"}.issubset(item_set):
        # Vol 6 Replay Case #15 — The Frozen Watch Hourglass:
        def clue1(a: Assignment) -> bool:
            return a["nora"][0] == "ledger"

        def clue2(a: Assignment) -> bool:
            return any(it == "ledger" and loc == "deck" for it, loc in a.values()) and a["edwin"][0] != "hourglass"

        def clue3(a: Assignment) -> bool:
            return all(loc != "bindery" for it, loc in a.values() if it == "hourglass")

        predicates = [clue1, clue2, clue3]
        scene_loc = "dome"
    elif {"compass", "lamp", "loupe", "journal"}.issubset(item_set):
        # Vol 6 Replay Case #16 (4x4 Spicy!) — The Abyssal Study Conspiracy:
        def clue1(a: Assignment) -> bool:
            return any(it == "journal" and loc == "study" for it, loc in a.values())

        def clue2(a: Assignment) -> bool:
            return any(it == "compass" and loc == "turret" for it, loc in a.values()) and a["beatrix"][0] != "compass"

        def clue3(a: Assignment) -> bool:
            return a["victor"][1] == "alcove" and a["victor"][0] != "loupe"

        def clue4(a: Assignment) -> bool:
            return a["beatrix"][1] != "study"

        def clue5(a: Assignment) -> bool:
            return a["owen"][0] != "journal"

        predicates = [clue1, clue2, clue3, clue4, clue5]
        scene_loc = "study"
    elif {"baton", "mask", "key"}.issubset(item_set):
        # Grand Miniature Vol 7 Case #17 — The Vanished Conductor's Baton:
        def clue1(a: Assignment) -> bool:
            return any(it == "key" and loc == "pit" for it, loc in a.values())

        def clue2(a: Assignment) -> bool:
            return a["lorenzo"][1] == "flyloft" and a["bianca"][0] != "key"

        def clue3(a: Assignment) -> bool:
            return all(loc != "flyloft" for it, loc in a.values() if it == "mask")

        predicates = [clue1, clue2, clue3]
        scene_loc = "flyloft"
    elif {"glasses", "fan", "ticket"}.issubset(item_set):
        # Vol 7 Replay Case #18 — The Missing Pearl Opera Glasses:
        def clue1(a: Assignment) -> bool:
            return a["rosina"][1] != "foyer" and all(loc != "foyer" for it, loc in a.values() if it == "glasses")

        def clue2(a: Assignment) -> bool:
            return a["dante"][1] != "booth" and all(loc != "foyer" for it, loc in a.values() if it == "ticket")

        def clue3(a: Assignment) -> bool:
            return all(loc != "wing" for it, loc in a.values() if it == "ticket") and a["dante"][1] != "foyer"

        predicates = [clue1, clue2, clue3]
        scene_loc = "wing"
    elif {"score", "comb", "bow"}.issubset(item_set):
        # Vol 7 Replay Case #19 — The Swapped Finale Score:
        def clue1(a: Assignment) -> bool:
            return a["gideon"][0] == "bow"

        def clue2(a: Assignment) -> bool:
            return any(it == "bow" and loc == "stage" for it, loc in a.values()) and a["vivienne"][0] != "score"

        def clue3(a: Assignment) -> bool:
            return all(loc != "greenroom" for it, loc in a.values() if it == "score")

        predicates = [clue1, clue2, clue3]
        scene_loc = "balcony"
    elif {"tiara", "wand", "cape", "program"}.issubset(item_set):
        # Vol 7 Replay Case #20 (4x4 Spicy!) — The Opening-Night Playbill Plot:
        def clue1(a: Assignment) -> bool:
            return any(it == "program" and loc == "wardrobe" for it, loc in a.values())

        def clue2(a: Assignment) -> bool:
            return any(it == "tiara" and loc == "loge" for it, loc in a.values()) and a["octavia"][0] != "tiara"

        def clue3(a: Assignment) -> bool:
            return a["henri"][1] == "pit" and a["henri"][0] != "cape"

        def clue4(a: Assignment) -> bool:
            return a["octavia"][1] != "wardrobe"

        def clue5(a: Assignment) -> bool:
            return a["sebastian"][0] != "program"

        predicates = [clue1, clue2, clue3, clue4, clue5]
        scene_loc = "wardrobe"
    elif {"piping", "sifter", "tongs"}.issubset(item_set):
        # Grand Miniature Vol 8 Case #21 — The Vanished Gold-Leaf Eclair:
        def clue1(a: Assignment) -> bool:
            return any(it == "tongs" and loc == "counter" for it, loc in a.values())

        def clue2(a: Assignment) -> bool:
            return a["colette"][1] == "pantry" and a["marcel"][0] != "sifter"

        def clue3(a: Assignment) -> bool:
            return a["amelia"][0] == "tongs"

        predicates = [clue1, clue2, clue3]
        scene_loc = "oven"
    elif {"spatula", "ladle", "grinder"}.issubset(item_set):
        # Vol 8 Replay Case #22 — The Vanished Icing Spatula:
        def clue1(a: Assignment) -> bool:
            return a["rene"][1] != "veranda" and all(loc != "veranda" for it, loc in a.values() if it == "spatula")

        def clue2(a: Assignment) -> bool:
            return a["claudette"][1] != "kitchen" and all(loc != "veranda" for it, loc in a.values() if it == "grinder")

        def clue3(a: Assignment) -> bool:
            return all(loc != "cellar" for it, loc in a.values() if it == "grinder") and a["claudette"][1] != "veranda"

        predicates = [clue1, clue2, clue3]
        scene_loc = "cellar"
    elif {"scale", "scoop", "timer"}.issubset(item_set):
        # Vol 8 Replay Case #23 — The Tilted Brass Scale:
        def clue1(a: Assignment) -> bool:
            return a["simone"][0] == "timer"

        def clue2(a: Assignment) -> bool:
            return any(it == "timer" and loc == "terrace" for it, loc in a.values()) and a["louis"][0] != "scale"

        def clue3(a: Assignment) -> bool:
            return all(loc != "display" for it, loc in a.values() if it == "scale")

        predicates = [clue1, clue2, clue3]
        scene_loc = "loft"
    elif {"torch", "mold", "tray", "book"}.issubset(item_set):
        # Vol 8 Replay Case #24 (4x4 Spicy!) — The Secret Recipe Ledger Plot:
        def clue1(a: Assignment) -> bool:
            return any(it == "book" and loc == "vault" for it, loc in a.values())

        def clue2(a: Assignment) -> bool:
            return any(it == "torch" and loc == "parlor" for it, loc in a.values()) and a["odette"][0] != "torch"

        def clue3(a: Assignment) -> bool:
            return a["henriette"][1] == "bar" and a["henriette"][0] != "tray"

        def clue4(a: Assignment) -> bool:
            return a["odette"][1] != "vault"

        def clue5(a: Assignment) -> bool:
            return a["pierre"][0] != "book"

        predicates = [clue1, clue2, clue3, clue4, clue5]
        scene_loc = "vault"
    elif {"spyglass", "glove", "whisk"}.issubset(item_set):
        def clue1(a: Assignment) -> bool:
            return any(it == "whisk" and loc == "coatroom" for it, loc in a.values()) and a["bellini"][0] != "whisk"

        def clue2(a: Assignment) -> bool:
            return any(it == "spyglass" and loc == "tower" for it, loc in a.values())

        def clue3(a: Assignment) -> bool:
            return a["pippa"][1] == "bakery"

        predicates = [clue1, clue2, clue3]
        scene_loc = "coatroom"
    else:
        # Legacy Case #01 fallback
        def clue1(a: Assignment) -> bool:
            return any(it == "trowel" and loc == "coatroom" for it, loc in a.values()) and a["bellini"][0] != "trowel"

        def clue2(a: Assignment) -> bool:
            return any(it == "teapot" and loc == "sunroom" for it, loc in a.values())

        def clue3(a: Assignment) -> bool:
            return a["pippa"][1] == "pantry"

        predicates = [clue1, clue2, clue3]
        scene_loc = "coatroom"

    sols, redundant = audit_clue_minimality(suspects, items, locations, predicates)
    if len(sols) != 1:
        errors.append(f"Murdle uniqueness failed: solutionCount={len(sols)} (MUST be 1)")
    if redundant:
        errors.append(f"Murdle has redundant clues at indices: {redundant}")

    if len(sols) == 1:
        solved = sols[0]
        declared = data["solution"]
        for s_id, (exp_item, exp_loc) in solved.items():
            dec = declared.get(s_id, {})
            if dec.get("itemId") != exp_item or dec.get("locationId") != exp_loc:
                errors.append(
                    f"Declared solution mismatch for {s_id}: got {dec}, solver proved {(exp_item, exp_loc)}"
                )
        scene_suspects = [s for s, (_, loc) in solved.items() if loc == scene_loc]
        if scene_suspects != [data["culpritSuspectId"]]:
            errors.append(
                f"Culprit mismatch: declared {data['culpritSuspectId']!r}, {scene_loc} suspect={scene_suspects}"
            )

    stats = {
        "suspects": len(suspects),
        "solutionCount": len(sols),
        "redundantClues": len(redundant),
        "clueCount": len(data.get("clues", [])),
        "maxClueLen": max((len(c) for c in data.get("clues", [])), default=0),
    }
    return len(errors) == 0, errors, stats


def run_self_test() -> None:
    """Built-in positive & negative mutation tests proving Murdle CSP rejects 0-sol & multi-sol cases."""
    suspects = ["a", "b", "c"]
    items = ["x", "y", "z"]
    locs = ["l1", "l2", "l3"]

    # 1. Clean unique case (0 redundant clues)
    p1: Predicate = lambda m: any(it == "z" and loc == "l3" for it, loc in m.values()) and m["a"][0] != "z"
    p2: Predicate = lambda m: any(it == "x" and loc == "l1" for it, loc in m.values())
    p3: Predicate = lambda m: m["c"][1] == "l2"
    sols, redundant = audit_clue_minimality(suspects, items, locs, [p1, p2, p3])
    assert len(sols) == 1 and len(redundant) == 0, f"Clean Murdle failed: sols={len(sols)}, red={redundant}"

    # 2. Poison A: Ambiguous under-constrained case (drop p3 -> solutionCount >= 2)
    ambig_sols = solve_logic_grid(suspects, items, locs, [p1, p2])
    assert len(ambig_sols) > 1, f"Failed to detect ambiguous Murdle! Got {len(ambig_sols)}"

    # 3. Poison B: Contradictory impossible case (add c == l1 while c == l2 -> solutionCount == 0)
    p_contra: Predicate = lambda m: m["c"][1] == "l1"
    contra_sols = solve_logic_grid(suspects, items, locs, [p1, p2, p3, p_contra])
    assert len(contra_sols) == 0, f"Failed to detect contradictory Murdle! Got {len(contra_sols)}"

    print(
        "[PASS] solve_murdle.py mutation self-test:\n"
        f"  - Clean 3x3x3 Logic Grid: solutionCount=1, redundantClues=0\n"
        f"  - Poison Ambiguous Grid REJECTED: solutionCount={len(ambig_sols)}\n"
        f"  - Poison Contradictory Grid REJECTED: solutionCount={len(contra_sols)}"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic Murdle / Logic Grid CSP verifier")
    parser.add_argument("file", nargs="?", help="Murdle JSON file to verify")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        if not args.file:
            return 0

    if not args.file:
        parser.error("Provide a Murdle JSON file or --self-test")

    data = json.loads(Path(args.file).read_text(encoding="utf-8"))
    ok, errs, stats = verify_murdle_case01(data)
    if ok:
        print(f"[PASS] {args.file}: {stats}")
        return 0
    print(f"[FAIL] {args.file}:")
    for e in errs:
        print(f"  - {e}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
