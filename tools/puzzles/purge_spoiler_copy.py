#!/usr/bin/env python3
"""
Surgical P0-SLOP-SPOILER-COPY Purge across `public/puzzles/` (+ Vol. 5 Case #10 Murdle tautology fix).
Replaces every ALL-CAPS answer spoiler, category spoiler, and dev-speak leak (`fresh vs Vols`,
`zero overlap`, `zero repeats across Issues`, `180° symmetrical`, `grayscale-solvable`) with warm,
crisp, zero-spoiler editorial copy — ZERO Vault substrings, LF atomic writes, never touches `library.json`.
"""

from __future__ import annotations

import json
import os
import pathlib
import re
from typing import Any

REPO = pathlib.Path(__file__).resolve().parents[2]

# 10 Anthology Vault codes — strictly forbidden in player-facing copy!
VAULT_CODES = {
    "TICKING", "SUNBEAM", "COMPASS", "HARBORS", "MELODIC",
    "VIADUCT", "SOLSTIC", "FRESNEL", "CADENZA", "CAROUSE",
}


def atomic_write_json(path: pathlib.Path, data: Any) -> None:
    text = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_bytes(text.encode("utf-8"))
    os.replace(tmp, path)


CROSS_WORDLE_SUBTITLES: dict[str, str] = {
    "cw24-20-scarf-slant": "Weave six cozy everyday words smoothly in just ten clean swaps.",
    "cw24-26-lilac-lunch": "Align six bright spring-table words smoothly in just ten brisk swaps!",
    "cw24-30-qualm-quote": "Link six crisp parlor words smoothly across the tray in ten clean swaps!",
    "cw24-10-brave-north": "Nine glowing gold tiles chart a clean path across the brass grid.",
    "cw24-13-score-slice": "Six crisp everyday words interlocked across the press tray in eleven smooth swaps.",
    "cw24-14-broil-bring": "Seven glowing gold cues weave six kitchen-table words across twenty-one tiles.",
    "cw24-17-latch-larva": "Six crisp everyday words interlocked neatly in twelve smooth swaps.",
    "cw24-18-envoy-erase": "Interlock six lively everyday words across twenty-one gleaming brass tiles.",
    "cw24-19-poker-putty": "Sort six crisp parlor-table words cleanly in twelve brisk press swaps.",
    "cw24-21-delta-drawn": "Link six sharp everyday words cleanly across the interlocking brass tray.",
    "cw24-22-equal-embed": "Balance six neat everyday words across the tray in eleven brisk swaps.",
    "cw24-25-scold-sheet": "Weave six expressive words across twenty-one brass tiles in eleven swaps.",
    "cw24-27-motif-moody": "Cross six crisp studio words cleanly in eleven press-room swaps.",
    "cw24-28-dealt-drove": "Pair six lively travel-and-table words smoothly across twenty-one brass tiles.",
    "cw24-29-bench-blast": "Interlock six crisp everyday words cleanly in eleven brisk swaps.",
    "cw24-11-craft-cabin": "Eleven glowing gold tiles anchor a nimble trade—watch for repeating letters!",
    "cw24-12-spark-drive": "Six crisp action words interlocked tightly in ten sharp brass-tray swaps.",
    "cw24-15-heart-hello": "Cross six warm everyday words cleanly in eleven crisp press-room swaps.",
    "cw24-16-blond-donut": "A spicy brass-tray challenge—link six interlocking words in eleven sharp swaps.",
    "cw24-23-valid-vigil": "Interlock six sharp everyday words cleanly in eleven thoughtful swaps.",
    "cw24-24-froth-finch": "A spicy showcase tray—weave six crisp words together in eleven clean swaps!",
    "cw24-31-stuff-shape": "Weave six lively everyday words cleanly in twelve thoughtful swaps.",
    "cw24-32-squat-saint": "A sharp interlocking finale—align six crisp words in twelve clean swaps!",
}

VOL_COPY: dict[str, dict[str, str]] = {
    "vol3": {
        "v3-p06-connections": "Sort 16 letterpress tiles into four hidden sets—watch closely for clever overlap decoys.",
        "v3-p10-classic-crossword": "Four crisp seven-letter marquees closing the conservatory recital.",
    },
    "vol4": {
        "v4-p01-mini-crossword": "Ten crisp everyday words tuned for a brisk departure-platform sprint.",
        "v4-p06-connections": "Sort 16 express tiles into four crisp sets—watch closely for clever sleeper-car decoys.",
        "v4-p11-classic-crossword": "Fourteen crisp everyday words across an Alpine-express 7×7 finale.",
        "v4-p13-rebus": "Six crisp ink-and-paper typographic riddles fresh off the Midnight Express press.",
    },
    "vol5": {
        "v5-p01-mini-crossword": "A brisk sunlit glasshouse warm-up with ten lively everyday entries.",
        "v5-p05-wordle": "Six tries to stamp five luminous sky-and-garden words on brass letterpress tiles.",
        "v5-p08-connections": "Sort 16 conservatory tiles into four hidden sets—watch closely for starry decoys.",
        "v5-p09-rebus": "Five crisp ink-and-paper typographic riddles—say what you literally see!",
        "v5-p11-classic-crossword": "Fourteen lively everyday words crowning our cloud-top botanical observatory.",
    },
    "vol6": {
        "v6-p01-mini-crossword": "A brisk deep-sea reading-room warm-up with ten lively everyday entries.",
        "v6-p05-wordle": "Six tries to stamp five sea-and-study words on salt-weathered letterpress tiles.",
        "v6-p08-connections": "Sort 16 lighthouse archive tiles into four hidden sets—watch out for tidal decoys.",
        "v6-p09-rebus": "Five crisp ink-and-paper typographic riddles—say what you literally see!",
        "v6-p11-classic-crossword": "Fourteen crisp everyday words crowning our submerged lighthouse library.",
    },
    "vol7": {
        "v7-p01-mini-crossword": "A brisk opening-night warm-up with ten lively everyday entries.",
        "v7-p05-wordle": "Six tries to stamp five opera-and-music-box words on gilded letterpress tiles.",
        "v7-p08-connections": "Sort 16 velvet opera-box tiles into four hidden sets—watch out for backstage decoys.",
        "v7-p09-rebus": "Five crisp ink-and-paper typographic riddles—say what you literally see!",
        "v7-p11-classic-crossword": "Fourteen crisp everyday words crowning our clockwork opera finale.",
    },
    "vol8": {
        "v8-p01-mini-crossword": "A brisk morning-patisserie warm-up with ten lively everyday entries.",
        "v8-p05-wordle": "Six tries to stamp five bakery-and-cafe words on warm brass letterpress tiles.",
        "v8-p08-connections": "Sort 16 patisserie-counter tiles into four hidden sets—watch out for sweet decoys.",
        "v8-p09-rebus": "Five crisp ink-and-paper typographic riddles—say what you literally see!",
        "v8-p11-classic-crossword": "Fourteen crisp everyday words crowning our sunlit Parisian patisserie.",
    },
    "vol9": {
        "v9-p01-mini-crossword": "A brisk fireside winter warm-up with ten lively everyday entries.",
        "v9-p05-wordle": "Six tries to stamp five alpine-chalet words on frost-rimmed letterpress tiles.",
        "v9-p08-connections": "Sort 16 winter-chalet tiles into four hidden sets—watch out for snowy decoys.",
        "v9-p09-rebus": "Five crisp ink-and-paper typographic riddles—say what you literally see!",
        "v9-p11-classic-crossword": "Fourteen crisp everyday words crowning our alpine winter chalet.",
    },
    "vol10": {
        "v10-p01-mini-crossword": "A brisk midnight-fairground warm-up with ten lively everyday entries.",
        "v10-p05-wordle": "Six tries to stamp five golden-age fairground words on carnival letterpress tiles.",
        "v10-p08-connections": "Sort 16 midway-pavilion tiles into four hidden sets—watch out for dazzling decoys.",
        "v10-p09-rebus": "Five crisp ink-and-paper typographic riddles—say what you literally see!",
        "v10-p11-classic-crossword": "Fourteen crisp everyday words crowning our grand midnight fairground finale.",
    },
}


def main() -> int:
    # Sanity-check our replacement copy for zero Vault substrings!
    all_new_strings = list(CROSS_WORDLE_SUBTITLES.values()) + [
        s for d in VOL_COPY.values() for s in d.values()
    ] + [
        "Signature twin-chamber 6×6 vault linked by a central brass spine.",
        "Fresh fern clippings carpeted the Wind Belfry floor. Who slipped into the Wind Belfry, and what tool did they carry?",
    ]
    for s in all_new_strings:
        up = s.upper()
        for vc in VAULT_CODES:
            assert vc not in up, f"Vault code {vc} found in replacement string: {s}"

    touched: list[str] = []

    # 1. public/puzzles/arcade/a04-cross-wordle.json
    cw_path = REPO / "public/puzzles/arcade/a04-cross-wordle.json"
    cw_doc = json.loads(cw_path.read_text(encoding="utf-8"))
    cw_changed = 0
    for b in cw_doc.get("boards", []):
        if b["id"] in CROSS_WORDLE_SUBTITLES:
            b["subtitle"] = CROSS_WORDLE_SUBTITLES[b["id"]]
            cw_changed += 1
        if b["id"] == "cw24-32-squat-saint" and "Board #32" in b.get("title", ""):
            b["title"] = "Gilded Press Galley"
    assert cw_changed == len(CROSS_WORDLE_SUBTITLES), f"Expected {len(CROSS_WORDLE_SUBTITLES)} cw updates, got {cw_changed}"
    atomic_write_json(cw_path, cw_doc)
    touched.append(f"public/puzzles/arcade/a04-cross-wordle.json ({cw_changed} boards)")

    # 2. public/puzzles/arcade2/a08-brass-kakuro.json (remove 180°-symmetric dev-speak)
    kak_path = REPO / "public/puzzles/arcade2/a08-brass-kakuro.json"
    kak_doc = json.loads(kak_path.read_text(encoding="utf-8"))
    for b in kak_doc.get("boards", []):
        if "180°" in b.get("subtitle", ""):
            b["subtitle"] = "Signature twin-chamber 6×6 vault linked by a central brass spine."
    atomic_write_json(kak_path, kak_doc)
    touched.append("public/puzzles/arcade2/a08-brass-kakuro.json (1 board)")

    # 3. public/puzzles/vol3..vol10 manifests & individual puzzle JSONs
    for vol, mapping in VOL_COPY.items():
        vdir = REPO / "public/puzzles" / vol
        mpath = vdir / "manifest.json"
        if mpath.exists():
            mdoc = json.loads(mpath.read_text(encoding="utf-8"))
            m_hits = 0
            for pg in mdoc.get("pages", []):
                pid = pg.get("puzzleId") or pg.get("id")
                if pid in mapping:
                    pg["subtitle"] = mapping[pid]
                    m_hits += 1
            if m_hits:
                atomic_write_json(mpath, mdoc)
                touched.append(f"public/puzzles/{vol}/manifest.json ({m_hits} pages)")
        for pid, new_copy in mapping.items():
            pfile = vdir / f"{pid}.json"
            if not pfile.exists():
                continue
            pdoc = json.loads(pfile.read_text(encoding="utf-8"))
            if "authorNote" in pdoc and pdoc.get("kind") in ("mini-crossword", "classic-crossword"):
                pdoc["authorNote"] = new_copy
            else:
                pdoc["subtitle"] = new_copy
            atomic_write_json(pfile, pdoc)
            touched.append(f"public/puzzles/{vol}/{pid}.json")

    # 4. content/vol5/vol5-replay-bank.json — Case #10 tautological finalQuestion fix!
    v5rb_path = REPO / "content/vol5/vol5-replay-bank.json"
    v5rb = json.loads(v5rb_path.read_text(encoding="utf-8"))
    murdle_fixed = 0
    for mc in v5rb.get("murdleReplayCases", []):
        if mc.get("id") == "v5-murdle02-missing-pruner":
            mc["finalQuestion"] = (
                "Fresh fern clippings carpeted the Wind Belfry floor. "
                "Who slipped into the Wind Belfry, and what tool did they carry?"
            )
            murdle_fixed += 1
    assert murdle_fixed == 1, "Expected v5-murdle02-missing-pruner in vol5-replay-bank.json"
    atomic_write_json(v5rb_path, v5rb)
    touched.append("content/vol5/vol5-replay-bank.json (Case #10 finalQuestion)")

    # 5. Strict ZERO-SPOILER verification scan across ALL public/puzzles/ (excluding library.json)
    STRICT_DEV = re.compile(
        r"(fresh\s+vs|zero\s+overlap|zero\s+repeats?\s+(across|vs|in)|Issues?\s+1[\s\-–—]+(through|to)?\s*\d|"
        r"Vols?\.?\s*1[\s\-–—]+\d|zero\s+Vol\.?\s*1|180\s*°|symmetrical|"
        r"truly\s+(belong|ride)|borrowed\s+the\s+pruner|grayscale-solvable|Board\s*#\d+)",
        re.IGNORECASE,
    )
    STRICT_CROSS_CAPS = re.compile(r"\bcrossing\s+[A-Z]{3,}\b")
    PLAYER_FIELDS = {"subtitle", "authorNote", "editorialIntro", "flavorNote", "intro", "summary", "blurb", "description", "tagline"}
    remaining: list[str] = []

    def extract_ans(obj: Any) -> set[str]:
        ans: set[str] = set()
        if not isinstance(obj, dict):
            return ans
        if isinstance(obj.get("clues"), list):
            for cl in obj["clues"]:
                if isinstance(cl, dict) and cl.get("answer"):
                    ans.add(str(cl["answer"]).upper())
        ws = obj.get("words")
        if isinstance(ws, dict):
            for d in ("across", "down"):
                for it in ws.get(d, []):
                    if isinstance(it, dict) and it.get("word"):
                        ans.add(str(it["word"]).upper())
        for g in obj.get("groups", []):
            for w in g.get("words", []):
                ans.add(str(w).upper())
        return {a for a in ans if len(a) >= 4}

    def scan(obj: Any, rel: str, pth: str, answers: set[str]) -> None:
        if isinstance(obj, dict):
            loc = answers | extract_ans(obj)
            for k, v in obj.items():
                if k in PLAYER_FIELDS and isinstance(v, str):
                    m = STRICT_DEV.search(v) or STRICT_CROSS_CAPS.search(v)
                    caps = [w for w in re.findall(r"\b[A-Z]{4,}\b", v) if w in loc]
                    if m or caps:
                        remaining.append(f"{rel} {pth}.{k}: dev={m.group(0) if m else ''} caps={caps} :: {v!r}")
                elif isinstance(v, (dict, list)):
                    scan(v, rel, f"{pth}.{k}", loc)
        elif isinstance(obj, list):
            for i, it in enumerate(obj):
                scan(it, rel, f"{pth}[{i}]", answers)

    for jf in sorted((REPO / "public/puzzles").rglob("*.json")):
        if jf.name == "library.json":
            continue
        rel = str(jf.relative_to(REPO)).replace("\\", "/")
        scan(json.loads(jf.read_text(encoding="utf-8")), rel, "$", set())

    print(f"[DONE] Updated {len(touched)} files:")
    for t in touched:
        print(f"  - {t}")
    print(f"[AUDIT] Remaining P0 spoiler / dev-speak hits across ALL public/puzzles/: {len(remaining)}")
    for r in remaining:
        print(f"  LEAK: {r}")
    return 1 if remaining else 0


if __name__ == "__main__":
    raise SystemExit(main())
