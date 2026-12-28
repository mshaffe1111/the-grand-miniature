#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE) — Gold-Standard Curated Everyday English Lexicon Builder
Intersects official public-domain ENABLE1 (172,823 verified English dictionary spellings) with
Peter Norvig's Google Trillion-Word Corpus frequency table (`count_1w.txt`, 333,333 words) so EVERY
accepted Letter Wheel word is:
  1. 100% genuine dictionary-verified English (ENABLE1 — zero typos, zero URLs, zero proper-noun slang).
  2. Ranked by real-world human English frequency (accepts every normal everyday adult word & inflection
     while filtering out obscure Scrabble ghost words like GAED/GIEING/AING/REEARNING).
  3. Strictly family-safe (profanity & slurs stripped).
"""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = REPO_ROOT / "tools" / "data"

# Strict family-safe profanity, slur & anatomy-slang blocklist (whole-word uppercase)
PROFANITY_BLOCKLIST: frozenset[str] = frozenset(
    {
        "ANAL", "ANUS", "ARSE", "ARSED", "ARSES", "BALLS", "BASTARD", "BITCH", "BITCHED",
        "BITCHING", "BOOB", "BOOBS", "BWANA", "CLIT", "COCK", "COCKED", "COCKING", "COON",
        "CRAP", "CRAPPED", "CRAPPING", "CUNT", "DAMN", "DAMNED", "DAMNING", "DICK", "DICKED",
        "DILDO", "DYKE", "FAGGOT", "FART", "FARTED", "FARTING", "FUCK", "FUCKED", "FUCKER",
        "FUCKING", "GOOK", "HELL", "HOMO", "HORNY", "JERK", "JERKED", "JERKING", "JIZZ",
        "KIKE", "KNOB", "MILF", "MUFF", "NIGGA", "NIGGER", "NIGGERS", "NIGGARD", "NIGGARDED",
        "NIGGARDING", "NIGGLING", "NIPPLE", "PENILE", "PENIS", "PIMP", "PISS", "PISSED",
        "PISSING", "POOP", "PORN", "PRICK", "PUSSY", "QUEER", "RAPE", "RAPED", "RAPING",
        "RAPIST", "RECTUM", "RETARD", "SCROTUM", "SEMEN", "SHAG", "SHAGGED", "SHAGGING",
        "SHIT", "SHITTED", "SHITTING", "SHITTY", "SKANK", "SLUT", "SLUTTY", "SMUT", "SPIC",
        "TARD", "TITS", "TITTY", "TURD", "TWAT", "VAGINA", "WANK", "WANKED", "WANKER",
        "WANKING", "WHORE", "WHORED", "WHORING",
    }
)

# Rare non-everyday words / proper-noun lookalikes in ENABLE1+Norvig to exclude cleanly
OBSCURE_EXCLUSIONS: frozenset[str] = frozenset(
    {
        "ABBA", "AGEE", "AGGIE", "AGIN", "AING", "ALBA", "ANABAENA", "BAAL", "BABA",
        "BANI", "BENE", "BIBB", "BIRR", "BORA", "BRAE", "BREE", "BREN", "BRIN", "DANG",
        "DEANING", "DIEING", "EGER", "GAED", "GAGA", "GANE", "GEED", "GEEING", "GNAR",
        "GREE", "IRING", "KAKA", "KANE", "KENT", "LALA", "LEBEN", "NANA", "PELE", "PENNA",
        "PENNINE", "PILI", "PINA", "PIPI", "RAGA", "REDDING", "REDING", "REGINA",
        "ROBBIN", "TAKA",
    }
)

# Everyday adult words guaranteed included if present in ENABLE1 (even if web-frequency dipped below cutoff)
EVERYDAY_GUARANTEES: frozenset[str] = frozenset(
    {
        "AGAR", "AGEING", "ANGERING", "ANKLET", "APACE", "APIECE", "APPAL", "APPALL",
        "ARABLE", "ARBOR", "ARRAIGN", "ARRAIGNED", "ARRAIGNING", "ARREARAGE", "BABBLE",
        "BABBLER", "BABKA", "BABOON", "BAIRN", "BALEEN", "BANAL", "BANKABLE", "BAOBAB",
        "BARBELL", "BARNACLE", "BARRIO", "BARROW", "BEARABLE", "BETAKE", "BETAKEN",
        "BLAB", "BLABBER", "BLARE", "BLEAR", "BOBBIN", "BONBON", "BOOR", "BRIO", "CABAL",
        "CABANA", "CANAPE", "CANCELABLE", "CANCELLABLE", "CAPELIN", "CEREBRAL", "CLABBER",
        "CLEANABLE", "CLEARABLE", "DAGGER", "DANDER", "DANDIER", "DARNING", "DEADENING",
        "DEGRADE", "DEGRADED", "DEGRADING", "DEIGN", "DEIGNED", "DEIGNING", "DERANGE",
        "DERANGED", "DERANGING", "DERIDING", "DERRINGER", "DIGGER", "DINGED", "DINGIER",
        "DINGING", "DIRGE", "DRAGGED", "DRAGGING", "DRAINAGE", "DRAINING", "DREADING",
        "DREDGE", "DREDGED", "DREDGER", "DREDGING", "DREG", "EARRING", "EDGED", "EDGIER",
        "EDGING", "EGAD", "EGGING", "ENDANGER", "ENDANGERED", "ENDANGERING", "ENDEARING",
        "ENGAGE", "ENGAGED", "ENGAGING", "ENGENDER", "ENGENDERED", "ENGENDERING", "ENGINE",
        "ENGINEER", "ENGINEERED", "ENGINEERING", "ENGRAIN", "ENGRAINED", "ENGRAINING",
        "ENRAGE", "ENRAGED", "ENRAGING", "EPEE", "GANDER", "GANGING", "GANGRENE", "GARAGED",
        "GARAGING", "GARDENED", "GARDENER", "GARDENING", "GARDENIA", "GARNER", "GARNERED",
        "GARNERING", "GEARED", "GEARING", "GINGERING", "GINNING", "GIRDER", "GRAINED",
        "GRAINIER", "GRAINING", "GRANGE", "GRANGER", "GREED", "GREEDIER", "GREEN", "GREENER",
        "GREENING", "GRENADE", "GRENADIER", "GRIDDING", "GRINDER", "GRINDING", "GRINNED",
        "GRINNING", "ICECAP", "INBORN", "INGRAIN", "INGRAINED", "INGRAINING", "INNING",
        "IPECAC", "KALE", "KANBAN", "KATAKANA", "KEBAB", "KEEL", "KETTLE", "KNEEL", "KNELL",
        "KNELT", "LAPEL", "LATKE", "LEARNABLE", "LEEK", "NABOB", "NAGGED", "NAGGER",
        "NAGGING", "NAPE", "NEARING", "NINEPIN", "PAEAN", "PAELLA", "PALPABLE", "PANACEA",
        "PANINI", "PANPIPE", "PAPA", "PAPAL", "PECAN", "PELICAN", "PENAL", "PENANCE",
        "PENCE", "PENICILLIN", "PENNE", "PICCALILLI", "PINEAL", "PINEAPPLE", "PINNACLE",
        "PIPELINE", "PIPPIN", "PLIE", "RABBI", "RABBLE", "RAGED", "RAGGED", "RAGGING",
        "RAGING", "RAIDING", "RAINBOW", "RAINING", "RANGED", "RANGER", "RANGING", "REARING",
        "REARRANGE", "REARRANGED", "REARRANGING", "REBALANCE", "REBAR", "RECALLABLE",
        "REGAIN", "REGAINED", "REGAINING", "REGARD", "REGARDED", "REGARDING", "REGGAE",
        "REGRADE", "REGRADED", "REGRADING", "REIGN", "REIGNED", "REIGNING", "REINING",
        "RELABEL", "RENDERING", "RENDING", "RENEGE", "RENEGED", "RENEGING", "REREADING",
        "RIBBON", "RIDGE", "RIDGED", "RIDGING", "RIGGED", "RIGGER", "RIGGING", "RINGED",
        "RINGER", "RINGING", "ROBIN", "TAKEABLE", "TAKEN", "TALKABLE", "TEAK", "TEAKETTLE",
    }
)


def ensure_dictionaries() -> tuple[Path, Path]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    enable1_path = DATA_DIR / "enable1.txt"
    norvig_path = DATA_DIR / "norvig_count_1w.txt"
    if not enable1_path.exists():
        txt = urllib.request.urlopen(
            "https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt", timeout=15
        ).read().decode("utf-8")
        enable1_path.write_text(txt, encoding="utf-8")
    if not norvig_path.exists():
        txt = urllib.request.urlopen(
            "https://norvig.com/ngrams/count_1w.txt", timeout=20
        ).read().decode("utf-8")
        norvig_path.write_text(txt, encoding="utf-8")
    return enable1_path, norvig_path


def load_curated_english_lexicon(min_norvig_count: int = 120_000) -> set[str]:
    """
    Build a high-precision ~35,000-45,000 everyday adult English lexicon by intersecting
    ENABLE1 with Norvig Google Web Trillion-Word frequency >= `min_norvig_count`, plus our
    curated SGB 4/5-letter lists & guaranteed everyday words, minus profanity & obscure noise.
    """
    enable1_path, norvig_path = ensure_dictionaries()
    enable1 = {
        w.strip().upper()
        for w in enable1_path.read_text(encoding="utf-8").splitlines()
        if w.strip().isalpha()
    }

    freq_words: set[str] = set()
    for line in norvig_path.read_text(encoding="utf-8").splitlines():
        parts = line.split("\t")
        if len(parts) != 2:
            continue
        w, cnt_s = parts[0].strip().upper(), parts[1].strip()
        if not w.isalpha() or len(w) < 4:
            continue
        if int(cnt_s) >= min_norvig_count:
            freq_words.add(w)

    w4 = {w.strip().upper() for w in (DATA_DIR / "words4.txt").read_text(encoding="utf-8").splitlines() if w.strip().isalpha()}
    w5 = {w.strip().upper() for w in (DATA_DIR / "words5.txt").read_text(encoding="utf-8").splitlines() if w.strip().isalpha()}

    # Combine real frequency corpus + SGB 4/5 + guaranteed everyday adult words, ALL strictly verified in ENABLE1!
    lex = ((freq_words | w4 | w5 | EVERYDAY_GUARANTEES) & enable1) - PROFANITY_BLOCKLIST - (OBSCURE_EXCLUSIONS - {"PAPA"})
    return lex


def get_hive_valid_words(center: str, outer: list[str], lexicon: set[str]) -> list[str]:
    c = center.upper()
    allowed = {c} | {ch.upper() for ch in outer}
    return sorted(
        w
        for w in lexicon
        if len(w) >= 4 and c in w and set(w).issubset(allowed)
    )


def score_word(word: str, center: str, outer: list[str]) -> int:
    allowed = {center.upper()} | {ch.upper() for ch in outer}
    base = 1 if len(word) == 4 else len(word)
    return base + (7 if set(word) == allowed else 0)


def main() -> int:
    lex = load_curated_english_lexicon(min_norvig_count=120_000)
    enable1 = {
        w.strip().upper()
        for w in (DATA_DIR / "enable1.txt").read_text(encoding="utf-8").splitlines()
        if w.strip().isalpha()
    }
    print(f"Loaded Norvig>=120k ∩ ENABLE1 curated English lexicon: {len(lex):,} words (from {len(enable1):,} ENABLE1)")

    lw = json.loads((REPO_ROOT / "public/puzzles/vol2/v2-p09-letter-wheel.json").read_text(encoding="utf-8"))
    must24 = [
        "GREEN", "ENGINE", "EDGE", "GREED", "GANDER", "EARRING", "DAGGER", "RIDGE",
        "DIGGER", "GRINDER", "DRAINING", "DREADING", "REIGNED", "INGRAINED", "RIGGED",
        "REARING", "NAGGING", "RAIDING", "DERANGED", "RINGED", "GRAINED", "GRINNING",
        "REIGNING", "RIDGED",
    ]
    for h in lw["hives"]:
        center = h["center"]
        outer = h["outer"]
        allowed = {center} | set(outer)
        old_ws = set(h["validWords"])
        new_ws = get_hive_valid_words(center, outer, lex)
        new_set = set(new_ws)
        pangrams = [w for w in new_ws if set(w) == allowed]
        max_pts = sum(score_word(w, center, outer) for w in new_ws)
        print(f"\n=== {h['id']} ({center} + {''.join(outer)}) ===")
        print(f"  old={len(old_ws)} -> curated={len(new_ws)}, maxScore={max_pts}, master@55%={int(max_pts*0.55)}, pangrams={pangrams}")
        if h["id"] == "lw01-charts":
            missing24 = [w for w in must24 if w not in new_set]
            print(f"  must24 missing: {missing24}")
            assert not missing24, f"Missing required everyday words: {missing24}"
        dropped_old = sorted(old_ws - new_set)
        if dropped_old:
            print(f"  WARNING dropped old words: {dropped_old}")
        print(f"  WORDS ({len(new_ws)}): {', '.join(new_ws)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
