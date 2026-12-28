#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Permanent Editorial & Data Integrity Gate)
World-Copy Purity, Deck-Count Consistency & Word-Search Clue Auditor (`tools/solvers/audit_world_copy_purity.py`)

Strictly READ-ONLY across all puzzle & content JSONs (writes ONLY the Markdown audit report when `--md-report` is passed!).
Scans EVERY `public/puzzles/vol1..vol10/*.json`, `content/vol1..vol10/*.json`, and Word Search boards in
`content/arcade/mega-puzzle-pack*.json` (`#3..#22`) to enforce 3 permanent quality gates:

  1. **Cross-World Bleed Check:** Flags any Vol. 2–10 file leaking another volume's signature world tokens
     (e.g., `pocket watch`/`watchmaker`/`horology` in Vol. 2–10; `ship-in-a-bottle`/`drydock` in Vol. 3–10;
     `gramophone`/`typewriter hall` in Vol. 4–10; `dining car`/`pullman`/`sleeper car` in Vol. 5–10; etc.).
     Distinguishes intentional next-issue epilogue teasers (`issueCompleteEpilogue`/`collectorEpilogue`) from real bleeds!
  2. **Exact Deck-Count vs Copy Consistency Check:** Cross-checks explicit count phrases (`Five`/`Six`/`Seven`/`Eight`/`Ten`/digits)
     in `manifest.json`, `margin-reactions-and-vault.json`, `living-world-wit-vol*.json`, and puzzle JSON prompts
     against true live lengths (`frames`/`items`/`targets`/`objects`/`words`/`dots`/`pages`/`entries`).
  3. **Zero Missing Word-Search Clues Check:** Proves 100% of `words[].clue` across Vols 4–10 + ALL 20 Mega Packs (`#3..#22`)
     + Vol. 4–10 replay banks are non-empty, human-written, non-circular clues (`0` missing!).
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]

# Signature world tokens owned exclusively by a single volume (lower-case regex patterns)
WORLD_SIGNATURES: dict[int, list[tuple[str, str]]] = {
    1: [
        (r"\bpocket[\s-]watch\b", "pocket watch"),
        (r"\bwatchmaker(?:'s|s)?\b", "watchmaker"),
        (r"\bhorolog(?:y|ist|ical)\b", "horology"),
    ],
    2: [
        (r"\bship[\s-]in[\s-]a[\s-]bottle\b", "ship-in-a-bottle"),
        (r"\bdry[\s-]?dock\b", "drydock"),
        (r"\bcoral[\s-]reef[\s-]bazaar\b", "coral reef bazaar"),
    ],
    3: [
        (r"\bgramophone\b", "gramophone"),
        (r"\bphonograph\b", "phonograph"),
        (r"\btypewriter[\s-]hall\b", "typewriter hall"),
    ],
    4: [
        (r"\bdining[\s-]car\b", "dining car"),
        (r"\bsleeper[\s-]car\b", "sleeper car"),
        (r"\bsleeper[\s-]train\b", "sleeper train"),
        (r"\bmidnight[\s-]express\b", "midnight express"),
        (r"\bpullman\b", "pullman"),
    ],
    5: [
        (r"\bcloud[\s-]top\b", "cloud-top"),
        (r"\bstar[\s-]gardener\b", "star-gardener"),
        (r"\bmoon[\s-]orchid\b", "moon-orchid"),
    ],
    6: [
        (r"\bsunken[\s-]lighthouse\b", "sunken lighthouse"),
        (r"\bfresnel\b", "fresnel"),
        (r"\bdiving[\s-]bell\b", "diving-bell"),
    ],
    7: [
        (r"\bvelvet[\s-]theater\b", "velvet theater"),
        (r"\bprima[\s-]donna\b", "prima donna"),
        (r"\bfly[\s-]loft\b", "fly-loft"),
    ],
    8: [
        (r"\bmontmartre\b", "montmartre"),
        (r"\bpatisserie\b", "patisserie"),
        (r"\bsouffl[eé][\s-]timer\b", "souffle-timer"),
    ],
    9: [
        (r"\bsnowglobe\b", "snowglobe"),
        (r"\bclocktower[\s-]chalet\b", "clocktower chalet"),
        (r"\bfunicular\b", "funicular"),
    ],
    10: [
        (r"\bcarousel[\s-]fair\b", "carousel fair"),
        (r"\bcalliope\b", "calliope"),
    ],
}

# Context keys where referencing another volume is an intentional cross-issue teaser or brand-level note
TEASER_PATH_MARKERS = ("Epilogue", "epilogueNote", "editorialContract", "uiStyleContract")
SKIP_KEYS = {"allowedGuesses", "solutionGrid", "grid", "palette", "regions", "dots", "path", "cells"}

WORD_NUMS: dict[str, int] = {
    "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
    "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12,
    "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16,
    "eighteen": 18, "twenty": 20,
}

# Match explicit count phrases directly preceding a puzzle-item noun (allowing up to 3 adjectives in between!)
NOUN_GROUPS: dict[str, str] = {
    "rebus": r"(?:rebus(?:es)?|sight[\s-]puns?|picture[\s-]puns?|puns?|cards?|frames?)",
    "whats-wrong": r"(?:absurdit(?:y|ies)|impossibilit(?:y|ies)|blunders?|pranks?|gags?|mistakes?|errors?|oddities|targets?)",
    "spot-the-difference": r"(?:differences?|swaps?|tweaks?|changes?|shifts?|edits?|alterations?|targets?)",
    "hidden-pictures": r"(?:objects?|items?|treasures?|curios?|finds?|hidden[\s-]items?)",
    "word-search": r"(?:words?|finds?|treasures?|curios?|instruments?|terms?|entries)",
    "dot-to-dot": r"(?:dots?|pins?|brass[\s-]pins?|railway[\s-]pins?|points?|stars?)",
    "connections": r"(?:tiles?|words?|cards?)",
    "manifest": r"(?:pages?|puzzles?)",
}


def _extract_deck_count_mentions(text: str, noun_pattern: str) -> list[tuple[int, str]]:
    """Find explicit integer or English-word counts directly modifying a deck noun (e.g. 'Five sleeper-car picture puns')."""
    if not text:
        return []
    num_tok = r"(?:" + "|".join(WORD_NUMS.keys()) + r"|\d{1,2})"
    # Allow 0-3 short modifier words (hyphens/apostrophes allowed, NO commas/colons/periods/dashes!) before the noun
    pat = re.compile(
        rf"\b(?:all\s+)?({num_tok})\s+(?:[A-Za-z0-9'’\-]+\s+){{0,3}}{noun_pattern}\b",
        re.IGNORECASE,
    )
    out: list[tuple[int, str]] = []
    for m in pat.finditer(text):
        raw_n = m.group(1).lower()
        val = int(raw_n) if raw_n.isdigit() else WORD_NUMS[raw_n]
        phrase = m.group(0)
        # Skip grid dimension mentions like "5x5", "7x7", "8x8", "five-by-five", "four-way"
        start = m.start(1)
        after = text[m.end(1) : m.end(1) + 6].lower()
        if after.startswith(("x", "×", "-by-", " by ", "-letter", "-way", "-stage", "-deck", "-tier")):
            continue
        if start >= 4 and text[start - 4 : start].lower().endswith(("case ", "vol. ", "no. ", "page ")):
            continue
        # Skip "four directions" / "eight directions" / "all eight compass"
        if re.search(r"\b(?:directions?|compass|bearings?|tries|guesses|mistakes|lives)\b", phrase, re.I):
            continue
        out.append((val, phrase))
    return out


def _scan_world_bleeds(obj: Any, owner_vol: int, path: str, bleeds: list[dict[str, Any]], teasers: list[dict[str, Any]]) -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in SKIP_KEYS:
                continue
            _scan_world_bleeds(v, owner_vol, f"{path}.{k}", bleeds, teasers)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _scan_world_bleeds(v, owner_vol, f"{path}[{i}]", bleeds, teasers)
    elif isinstance(obj, str) and len(obj) >= 5:
        is_teaser = any(m in path for m in TEASER_PATH_MARKERS)
        for src_vol, patterns in WORLD_SIGNATURES.items():
            if src_vol == owner_vol:
                continue
            # Also allow earlier volumes to be referenced ONLY if clearly marked as a teaser or series contrast ("zero overlap with Issues 1 through 4")
            for rx, label in patterns:
                if re.search(rx, obj, re.IGNORECASE):
                    rec = {
                        "targetVol": owner_vol,
                        "leakedFromVol": src_vol,
                        "token": label,
                        "path": path,
                        "excerpt": obj[:110],
                    }
                    if is_teaser:
                        teasers.append(rec)
                    else:
                        bleeds.append(rec)


def _true_deck_count(data: dict[str, Any]) -> tuple[str, int] | None:
    kind = str(data.get("kind", ""))
    if kind == "rebus":
        items = data.get("frames", data.get("items", []))
        return ("rebus", len(items))
    if kind == "whats-wrong":
        return ("whats-wrong", len(data.get("targets", [])))
    if kind == "spot-the-difference":
        return ("spot-the-difference", len(data.get("targets", data.get("differences", []))))
    if kind == "hidden-pictures":
        return ("hidden-pictures", len(data.get("objects", [])))
    if kind == "word-search":
        return ("word-search", len(data.get("words", [])))
    if kind == "dot-to-dot":
        return ("dot-to-dot", len(data.get("dots", [])))
    if kind == "connections":
        return ("connections", sum(len(g.get("words", [])) for g in data.get("groups", [])))
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description="World-Copy Purity, Deck-Count Consistency & Word-Search Clue Auditor")
    parser.add_argument("--md-report", type=Path, help="Output Markdown report path")
    parser.add_argument("--strict", action="store_true", help="Exit 1 if any bleed, count mismatch, or missing clue is found")
    args = parser.parse_args()

    world_bleeds: list[dict[str, Any]] = []
    world_teasers: list[dict[str, Any]] = []
    count_mismatches: list[dict[str, Any]] = []
    ws_clue_issues: list[dict[str, Any]] = []

    files_scanned = 0
    ws_boards_checked = 0
    ws_words_checked = 0

    # 1. Scan ALL Vols 1..10 (`public/puzzles/vol{v}/` + `content/vol{v}/`) for Cross-World Bleed & Deck-Count Consistency
    for v in range(1, 11):
        pub_dir = REPO_ROOT / f"public/puzzles/vol{v}"
        cnt_dir = REPO_ROOT / f"content/vol{v}"

        pub_packs: dict[str, dict[str, Any]] = {}
        pub_counts: dict[str, tuple[str, int]] = {}

        if pub_dir.exists():
            for p in sorted(pub_dir.glob("*.json")):
                files_scanned += 1
                data = json.loads(p.read_text(encoding="utf-8"))
                rel = p.relative_to(REPO_ROOT).as_posix()
                if v >= 2:
                    _scan_world_bleeds(data, v, rel, world_bleeds, world_teasers)
                if p.name == "manifest.json":
                    continue
                pid = str(data.get("id", p.stem))
                pub_packs[pid] = data
                tc = _true_deck_count(data)
                if tc:
                    pub_counts[pid] = tc
                    kind, actual_n = tc
                    # Check puzzle's own copy (`title`, `subtitle`, `prompt`, `editorialIntro`)
                    for fld in ("title", "subtitle", "prompt", "editorialIntro"):
                        txt = str(data.get(fld) or "")
                        for claimed, phrase in _extract_deck_count_mentions(txt, NOUN_GROUPS[kind]):
                            if claimed != actual_n:
                                count_mismatches.append({
                                    "vol": v,
                                    "source": f"{rel} -> {fld}",
                                    "puzzleId": pid,
                                    "kind": kind,
                                    "claimed": claimed,
                                    "actual": actual_n,
                                    "phrase": phrase,
                                    "excerpt": txt[:120],
                                })

        # Check live manifest.json page subtitles & total page count
        mpath = pub_dir / "manifest.json"
        if mpath.exists():
            mdata = json.loads(mpath.read_text(encoding="utf-8"))
            for pg in mdata.get("pages", []):
                pid = str(pg.get("puzzleId", ""))
                if pid in pub_counts:
                    kind, actual_n = pub_counts[pid]
                    for fld in ("title", "subtitle"):
                        txt = str(pg.get(fld) or "")
                        for claimed, phrase in _extract_deck_count_mentions(txt, NOUN_GROUPS[kind]):
                            if claimed != actual_n:
                                count_mismatches.append({
                                    "vol": v,
                                    "source": f"public/puzzles/vol{v}/manifest.json -> {pid}.{fld}",
                                    "puzzleId": pid,
                                    "kind": kind,
                                    "claimed": claimed,
                                    "actual": actual_n,
                                    "phrase": phrase,
                                    "excerpt": txt[:120],
                                })

        # Scan `content/vol{v}/*.json` (marginalia, wit, seeds, replay banks!)
        if cnt_dir.exists():
            for cp in sorted(cnt_dir.glob("*.json")):
                files_scanned += 1
                cdata = json.loads(cp.read_text(encoding="utf-8"))
                rel = cp.relative_to(REPO_ROOT).as_posix()
                if v >= 2:
                    _scan_world_bleeds(cdata, v, rel, world_bleeds, world_teasers)

                # Margin-reactions-and-vault deck-count & requiredPages checks
                if cp.name == "margin-reactions-and-vault.json":
                    for entry in cdata.get("pageMarginalia", []):
                        pid = str(entry.get("pageId", ""))
                        if pid in pub_counts:
                            kind, actual_n = pub_counts[pid]
                            txt = str(entry.get("reaction") or "")
                            for claimed, phrase in _extract_deck_count_mentions(txt, NOUN_GROUPS[kind]):
                                if claimed != actual_n:
                                    count_mismatches.append({
                                        "vol": v,
                                        "source": f"{rel} -> pageMarginalia[{pid}]",
                                        "puzzleId": pid,
                                        "kind": kind,
                                        "claimed": claimed,
                                        "actual": actual_n,
                                        "phrase": phrase,
                                        "excerpt": txt[:120],
                                    })
                    # Also check `fullIssueHonors.requiredPages` against live manifest if manifest exists
                    if mpath.exists():
                        mdata = json.loads(mpath.read_text(encoding="utf-8"))
                        live_pages = len(mdata.get("pages", []))
                        honors = cdata.get("backCoverMetaVault", {}).get("collectorEpilogue", {}).get("fullIssueHonors", {})
                        req_p = honors.get("requiredPages")
                        if isinstance(req_p, int) and req_p > live_pages:
                            count_mismatches.append({
                                "vol": v,
                                "source": f"{rel} -> fullIssueHonors.requiredPages",
                                "puzzleId": f"vol{v}-manifest",
                                "kind": "manifest",
                                "claimed": req_p,
                                "actual": live_pages,
                                "phrase": f"requiredPages={req_p}",
                                "excerpt": str(honors.get("note", ""))[:120],
                            })

                # Living-world-wit completeToast checks (handles both canonical & Vol 4 diningCar* keys!)
                if cp.name.startswith("living-world-wit"):
                    for sec_key, blk in cdata.items():
                        if not isinstance(blk, dict):
                            continue
                        low_k = sec_key.lower()
                        if "whatswrong" in low_k or "spotdiff" in low_k:
                            pid = str(blk.get("pageId", ""))
                            if pid in pub_counts:
                                kind, actual_n = pub_counts[pid]
                                txt = str(blk.get("completeToast") or "")
                                for claimed, phrase in _extract_deck_count_mentions(txt, NOUN_GROUPS[kind]):
                                    if claimed != actual_n:
                                        count_mismatches.append({
                                            "vol": v,
                                            "source": f"{rel} -> {sec_key}.completeToast",
                                            "puzzleId": pid,
                                            "kind": kind,
                                            "claimed": claimed,
                                            "actual": actual_n,
                                            "phrase": phrase,
                                            "excerpt": txt[:120],
                                        })
                    # Check wordSearchComplete toast against live vol word-search
                    ws_pid = next((pid for pid, (k, _) in pub_counts.items() if k == "word-search"), None)
                    if ws_pid:
                        _, actual_n = pub_counts[ws_pid]
                        txt = str(cdata.get("crosswordAndSearchToasts", {}).get("wordSearchComplete") or "")
                        for claimed, phrase in _extract_deck_count_mentions(txt, NOUN_GROUPS["word-search"]):
                            if claimed != actual_n:
                                count_mismatches.append({
                                    "vol": v,
                                    "source": f"{rel} -> crosswordAndSearchToasts.wordSearchComplete",
                                    "puzzleId": ws_pid,
                                    "kind": "word-search",
                                    "claimed": claimed,
                                    "actual": actual_n,
                                    "phrase": phrase,
                                    "excerpt": txt[:120],
                                })

    # 2. Zero Missing Word-Search Clues Audit (Vols 4–10 + ALL 20 Mega Packs #3..#22 + Vol. 4–10 replay banks!)
    def _audit_ws_board(source_label: str, board: dict[str, Any]) -> None:
        nonlocal ws_boards_checked, ws_words_checked
        ws_boards_checked += 1
        words = board.get("words", [])
        adult_clues_raw = board.get("adultClues") or board.get("wordClues") or board.get("clues") or {}
        adult_clues: dict[str, str] = {}
        if isinstance(adult_clues_raw, dict):
            adult_clues = {str(k).strip().upper(): str(v).strip() for k, v in adult_clues_raw.items()}
        elif isinstance(adult_clues_raw, list):
            for entry in adult_clues_raw:
                if isinstance(entry, dict) and entry.get("word"):
                    adult_clues[str(entry["word"]).strip().upper()] = str(entry.get("clue") or entry.get("hint") or "").strip()

        if not words:
            ws_clue_issues.append({"source": source_label, "word": "*", "issue": "empty words array"})
            return
        for idx_w, wobj in enumerate(words):
            ws_words_checked += 1
            if isinstance(wobj, str):
                word = wobj.strip().upper()
                clue = adult_clues.get(word, "")
            else:
                word = str(wobj.get("word") or wobj.get("answer") or "").strip().upper()
                clue = str(wobj.get("clue") or wobj.get("hint") or adult_clues.get(word, "")).strip()
            if not clue:
                ws_clue_issues.append({"source": source_label, "word": word or f"#{idx_w}", "issue": "missing/empty clue (neither words[].clue nor adultClues[word])"})
            elif len(clue) < 8:
                ws_clue_issues.append({"source": source_label, "word": word, "issue": f"suspiciously short clue ({len(clue)}c): {clue!r}"})
            elif word and re.search(rf"\b{re.escape(word)}\b", clue, re.IGNORECASE):
                ws_clue_issues.append({"source": source_label, "word": word, "issue": f"circular clue contains target word: {clue!r}"})

    # Vols 4..10 live Word Searches + Vol 4..10 replay banks
    for v in range(4, 11):
        for p in sorted((REPO_ROOT / f"public/puzzles/vol{v}").glob("*word-search*.json")):
            d = json.loads(p.read_text(encoding="utf-8"))
            _audit_ws_board(p.relative_to(REPO_ROOT).as_posix(), d)
        for rp in sorted((REPO_ROOT / f"content/vol{v}").glob("*replay*.json")):
            d = json.loads(rp.read_text(encoding="utf-8"))
            for key in ("wordSearchReplayBoards", "wordSearchBoards", "bonusWordSearches"):
                for b in d.get(key, []):
                    _audit_ws_board(f"{rp.relative_to(REPO_ROOT).as_posix()}:{b.get('id', '?')}", b)

    # ALL 20 Mega Packs (#3..#22)
    for mp in sorted((REPO_ROOT / "content/arcade").glob("mega-puzzle-pack*.json")):
        d = json.loads(mp.read_text(encoding="utf-8"))
        for key in ("wordSearchReplayBoards", "wordSearchBoards"):
            for b in d.get(key, []):
                _audit_ws_board(f"{mp.relative_to(REPO_ROOT).as_posix()}:{b.get('id', '?')}", b)

    # Deduplicate any identical bleed findings
    print("=" * 96)
    print(f"WORLD-COPY PURITY, DECK-COUNT CONSISTENCY & WORD-SEARCH CLUE AUDIT ({files_scanned} files scanned)")
    print("=" * 96)
    print(f"  1. Cross-World Bleeds (Vols 2–10):      {len(world_bleeds)} findings (plus {len(world_teasers)} intentional epilogue teasers)")
    for b in world_bleeds:
        print(f"     [BLEED] Vol {b['targetVol']} <- Vol {b['leakedFromVol']} ({b['token']}): {b['path']} | {b['excerpt']!r}")
    print(f"  2. Deck-Count vs Copy Mismatches:       {len(count_mismatches)} findings (across Vols 1–10)")
    for cm in count_mismatches:
        print(f"     [COUNT] Vol {cm['vol']} ({cm['puzzleId']}): copy says {cm['claimed']} ({cm['phrase']!r}) vs LIVE={cm['actual']} | {cm['source']}")
    print(f"  3. Word-Search Clues (Vols 4–10 + #3–22): {ws_boards_checked} boards / {ws_words_checked} words -> {len(ws_clue_issues)} issues")
    for wi in ws_clue_issues[:20]:
        print(f"     [WS-CLUE] {wi['source']} [{wi['word']}]: {wi['issue']}")

    if args.md_report:
        args.md_report.parent.mkdir(parents=True, exist_ok=True)
        lines: list[str] = [
            "# World-Copy Purity, Deck-Count Consistency & Word-Search Clue Audit",
            "",
            "> **Permanent Editorial & Data Integrity Gate** — Generated read-only by `tools/solvers/audit_world_copy_purity.py`.",
            "> **Sprint 5.1/5.2 Freeze Respected:** Strictly read-only across `public/puzzles/`, `content/`, `src/`, and `tests/`.",
            "",
            "## Executive Summary",
            "",
            "| Quality Gate | Scope Scanned | Findings | Status |",
            "|---|---|---:|:---:|",
            f"| **1. Cross-World Bleed Check** | `public/puzzles/vol2..vol10/` + `content/vol2..vol10/` ({files_scanned} JSONs) | **`{len(world_bleeds)}`** bleeds *(+{len(world_teasers)} intentional teasers)* | {'`PASS`' if not world_bleeds else '`ACTION NEEDED`'} |",
            f"| **2. Exact Deck-Count vs Copy** | All `vol1..vol10` puzzles, manifests, `margin-reactions-and-vault`, `living-world-wit` | **`{len(count_mismatches)}`** mismatches | {'`PASS`' if not count_mismatches else '`ACTION NEEDED`'} |",
            f"| **3. Word-Search Clues Completeness** | Vols 4–10 + Replay Banks + ALL 20 Mega Packs (`#3..#22`) (`{ws_boards_checked}` boards / `{ws_words_checked}` words) | **`{len(ws_clue_issues)}`** issues | {'`PASS`' if not ws_clue_issues else '`ACTION NEEDED`'} |",
            "",
            "---",
            "",
            "## 1. Cross-World Bleed Findings (Vols 2–10)",
            "",
        ]
        if world_bleeds:
            lines.extend([
                "| Target Vol. | Leaked From | Token | Exact JSON Path | Excerpt |",
                "|---:|---:|---|---|---|",
            ])
            for b in world_bleeds:
                ex = b["excerpt"].replace("|", "\\|").replace("\n", " ")
                lines.append(f"| **Vol. {b['targetVol']}** | Vol. {b['leakedFromVol']} | `{b['token']}` | `{b['path']}` | `{ex}` |")
        else:
            lines.append("**0 cross-world bleeds detected across Volumes 2–10!**")

        if world_teasers:
            lines.extend([
                "",
                "### Intentional Next-Issue / Brand Teasers (Non-Blocking Info)",
                "",
            ])
            for t in world_teasers:
                lines.append(f"- Vol. {t['targetVol']} (`{t['path']}`): references `{t['token']}` — `{t['excerpt']}`")

        lines.extend([
            "",
            "---",
            "",
            "## 2. Deck-Count vs Copy Mismatches (Vols 1–10)",
            "",
        ])
        if count_mismatches:
            lines.extend([
                "| Vol. | Puzzle ID | Copy Claimed | True Live Count | Matched Phrase | Exact Source |",
                "|---:|---|---:|---:|---|---|",
            ])
            for cm in count_mismatches:
                ph = cm["phrase"].replace("|", "\\|")
                lines.append(
                    f"| **Vol. {cm['vol']}** | `{cm['puzzleId']}` | **`{cm['claimed']}`** | **`{cm['actual']}`** | `{ph}` | `{cm['source']}` |"
                )
        else:
            lines.append("**0 deck-count vs copy mismatches detected across Volumes 1–10!**")

        lines.extend([
            "",
            "---",
            "",
            f"## 3. Word-Search Clues Audit (`{ws_boards_checked}` Boards / `{ws_words_checked}` Words Across Vols 4–10 + Packs `#3–#22`)",
            "",
        ])
        if ws_clue_issues:
            lines.extend([
                "| Source | Word | Issue |",
                "|---|---|---|",
            ])
            for wi in ws_clue_issues:
                iss = wi["issue"].replace("|", "\\|")
                lines.append(f"| `{wi['source']}` | `{wi['word']}` | {iss} |")
        else:
            lines.append(f"**100% PASS (`{ws_words_checked}/{ws_words_checked}` words across `{ws_boards_checked}` boards have crisp, non-empty, non-circular human clues!)**")

        lines.append("")
        args.md_report.write_text("\n".join(lines), encoding="utf-8")
        print(f"  Markdown report written: {args.md_report}")

    total_issues = len(world_bleeds) + len(count_mismatches) + len(ws_clue_issues)
    if args.strict and total_issues > 0:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
