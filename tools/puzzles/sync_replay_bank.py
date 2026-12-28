#!/usr/bin/env python3
"""
Merge verified replay bank targets from content/vol1/vol1-replay-bank.json into
public/puzzles/vol1/p05-wordle.json (5 -> 30 targets) and public/puzzles/vol1/p07-hangman.json
(3 -> 11 idioms) if requested, verifying all schema constraints cleanly.
"""

from __future__ import annotations

import json
from pathlib import Path


def main() -> int:
    bank = json.loads(Path("content/vol1/vol1-replay-bank.json").read_text(encoding="utf-8"))

    # 1. Prune any legacy Back-Cover Vault code words (WALTZ, CRUMB) & merge verified replay Wordles -> 30 clean targets!
    vault_codes = {"CHIME", "CHART", "TEMPO", "RAILS", "PETAL", "FLARE", "WALTZ", "CRUMB", "CEDAR", "MIRTH"}
    p05_path = Path("public/puzzles/vol1/p05-wordle.json")
    p05 = json.loads(p05_path.read_text(encoding="utf-8"))
    pruned = [e for e in p05["entries"] if e["word"].upper() not in vault_codes]
    removed_n = len(p05["entries"]) - len(pruned)
    p05["entries"] = pruned
    existing_w = {e["word"].upper() for e in p05["entries"]}
    allowed = set(p05["allowedGuesses"])
    added_w = 0
    for t in bank["wordleReplayTargets"]:
        w = t["word"].upper()
        if w in existing_w or w in vault_codes:
            continue
        assert w in allowed, f"Replay Wordle {w!r} missing from allowedGuesses!"
        defn = t["revealNote"]
        assert len(defn) <= 95, f"Wordle definition > 95 chars ({len(defn)}) for {w}"
        p05["entries"].append({"word": w, "definition": defn})
        existing_w.add(w)
        added_w += 1
    p05_path.write_text(json.dumps(p05, indent=2) + "\n", encoding="utf-8")
    print(f"[PASS] p05-wordle.json synced: -{removed_n} vault codes, +{added_w} -> {len(p05['entries'])} verified non-vault targets")

    # 2. Merge 8 verified Vaudeville Hangman replay idioms into p07-hangman.json -> 11 total phrases!
    p07_path = Path("public/puzzles/vol1/p07-hangman.json")
    p07 = json.loads(p07_path.read_text(encoding="utf-8"))
    existing_h = {e["id"] for e in p07["entries"]}
    added_h = 0
    for r in bank.get("hangmanReplayRounds", []):
        if r["id"] in existing_h:
            continue
        assert 6 <= len(r["phrase"]) <= 32, f"Hangman phrase len out of bounds: {r['phrase']}"
        assert len(r["hint"]) <= 95, f"Hangman hint > 95: {len(r['hint'])}"
        assert len(r["flavorNote"]) <= 110, f"Hangman flavorNote > 110: {len(r['flavorNote'])}"
        p07["entries"].append(
            {
                "id": r["id"],
                "phrase": r["phrase"],
                "category": r["category"],
                "hint": r["hint"],
                "flavorNote": r["flavorNote"],
            }
        )
        existing_h.add(r["id"])
        added_h += 1
    p07_path.write_text(json.dumps(p07, indent=2) + "\n", encoding="utf-8")
    print(f"[PASS] p07-hangman.json synced: +{added_h} -> {len(p07['entries'])} verified vaudeville idioms")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
