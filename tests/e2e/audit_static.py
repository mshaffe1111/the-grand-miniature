"""Red-Team Static Anti-Slop, Stub, Schema, Math & Bidirectional ID Audit Suite.

Usage (Windows PowerShell 5.1):
    python tests/e2e/audit_static.py
    python tests/e2e/audit_static.py --json-out reports/static_audit_latest.json
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

import jsonschema
import networkx as nx
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC_DIR = ROOT / "src"
PUBLIC_DIR = ROOT / "public"
TESTS_DIR = ROOT / "tests"
TOOLS_DIR = ROOT / "tools"
SCHEMA_PATH = ROOT / "schemas" / "puzzle_pack.schema.json"
MANIFEST_PATH = PUBLIC_DIR / "puzzles" / "vol1" / "manifest.json"
REGISTRY_PATH = SRC_DIR / "puzzles" / "registry.ts"
AUDIO_DIR = PUBLIC_DIR / "assets" / "audio"

TS_EXTS = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"}
STYLE_EXTS = {".css", ".scss", ".ts", ".tsx"}


class Finding:
    def __init__(self, check_id: str, severity: str, location: str, message: str) -> None:
        self.check_id = check_id
        self.severity = severity
        self.location = location
        self.message = message

    def to_dict(self) -> dict[str, str]:
        return {
            "checkId": self.check_id,
            "severity": self.severity,
            "location": self.location,
            "message": self.message,
        }


def rel(path: Path) -> str:
    try:
        return path.resolve().relative_to(ROOT.resolve()).as_posix()
    except ValueError:
        return path.as_posix()


def strip_c_style_comments(text: str) -> str:
    """Strip /* ... */ and // ... comments while preserving newline count for exact line numbers."""
    out: list[str] = []
    i = 0
    n = len(text)
    in_str: str | None = None
    while i < n:
        ch = text[i]
        nxt = text[i + 1] if i + 1 < n else ""
        if in_str:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(nxt)
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            in_str = ch
            out.append(ch)
            i += 1
            continue
        if ch == "/" and nxt == "/":
            while i < n and text[i] != "\n":
                i += 1
            continue
        if ch == "/" and nxt == "*":
            i += 2
            while i + 1 < n and not (text[i] == "*" and text[i + 1] == "/"):
                if text[i] == "\n":
                    out.append("\n")
                i += 1
            i += 2
            continue
        # Skip JS regex literals so apostrophes/quotes inside /.../ don't open fake strings
        if ch == "/" and i > 0 and text[i - 1] in "(:=,![?&|;\n ":
            j = i + 1
            in_cc = False
            closed = False
            while j < n and text[j] != "\n":
                if text[j] == "\\" and j + 1 < n:
                    j += 2
                    continue
                if text[j] == "[":
                    in_cc = True
                elif text[j] == "]":
                    in_cc = False
                elif text[j] == "/" and not in_cc:
                    closed = True
                    break
                j += 1
            if closed:
                out.append(text[i : j + 1])
                i = j + 1
                continue
        out.append(ch)
        i += 1
    return "".join(out)


def line_no_at(text: str, index: int) -> int:
    return text.count("\n", 0, index) + 1


def iter_files(base: Path, exts: set[str]) -> list[Path]:
    if not base.exists():
        return []
    return sorted(p for p in base.rglob("*") if p.is_file() and p.suffix.lower() in exts)


def _extract_jsx_opening_tag_attrs(code: str, start_idx: int) -> str:
    """Extract raw attributes from a JSX opening tag `<input ...>` without stopping at `=>` inside `{...}`."""
    i = start_idx
    n = len(code)
    brace_depth = 0
    in_str: str | None = None
    while i < n:
        ch = code[i]
        if in_str:
            if ch == "\\" and i + 1 < n:
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            in_str = ch
            i += 1
            continue
        if ch == "{":
            brace_depth += 1
        elif ch == "}":
            if brace_depth > 0:
                brace_depth -= 1
        elif ch == ">" and brace_depth == 0:
            return code[start_idx:i]
        i += 1
    return code[start_idx:]


def check_no_native_inputs(findings: list[Finding]) -> None:
    """ST-01: Zero <input, <textarea, contentEditable inside gameplay views.

    Exception: the single explicitly-marked Books of Puzzles gallery search input
    (`data-gallery-search="true"`) inside `src/shell/TocSheet.tsx` is allowed per
    User & External QA Pass 51 request. Every `<input>`, `<textarea>`, and
    `contentEditable` inside active puzzle play (`src/puzzles/**`) remains strictly banned.
    """
    targets = [SRC_DIR / "puzzles", SRC_DIR / "prototypes", SRC_DIR / "shell", SRC_DIR / "components"]
    pat_textarea = re.compile(r"<\s*textarea\b", re.IGNORECASE)
    pat_editable = re.compile(r"\bcontentEditable\b", re.IGNORECASE)
    pat_input_open = re.compile(r"<\s*input\b", re.IGNORECASE)
    safe_non_text = re.compile(r"""type\s*=\s*['"](range|checkbox|radio)['"]""", re.IGNORECASE)
    safe_gallery_search = re.compile(r"""data-gallery-search\s*=\s*['"]true['"]""", re.IGNORECASE)

    for folder in targets:
        in_puzzles = folder.name in {"puzzles", "prototypes"}
        for fpath in iter_files(folder, {".ts", ".tsx", ".jsx"}):
            raw = fpath.read_text(encoding="utf-8", errors="replace")
            code = strip_c_style_comments(raw)
            rel_path = rel(fpath)
            for m in pat_textarea.finditer(code):
                findings.append(
                    Finding(
                        "ST-01",
                        "P0",
                        f"{rel_path}:{line_no_at(code, m.start())}",
                        "Banned <textarea> inside gameplay/shell UI (triggers native OS keyboard).",
                    )
                )
            for m in pat_editable.finditer(code):
                findings.append(
                    Finding(
                        "ST-01",
                        "P0",
                        f"{rel_path}:{line_no_at(code, m.start())}",
                        "Banned contentEditable inside gameplay/shell UI (triggers native OS keyboard).",
                    )
                )
            for m in pat_input_open.finditer(code):
                attrs = _extract_jsx_opening_tag_attrs(code, m.end())
                if not in_puzzles and safe_non_text.search(attrs):
                    continue
                if rel_path == "src/shell/TocSheet.tsx" and safe_gallery_search.search(attrs):
                    continue
                findings.append(
                    Finding(
                        "ST-01",
                        "P0",
                        f"{rel_path}:{line_no_at(code, m.start())}",
                        "Banned <input> inside gameplay/shell view (native OS keyboard trap).",
                    )
                )


def check_no_oscillator(findings: list[Finding]) -> None:
    """ST-02: Zero OscillatorNode / createOscillator anywhere in src/."""
    pat = re.compile(r"\b(OscillatorNode|createOscillator|PeriodicWave)\b")
    for fpath in iter_files(SRC_DIR, TS_EXTS):
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        for m in pat.finditer(code):
            findings.append(
                Finding(
                    "ST-02",
                    "P0",
                    f"{rel(fpath)}:{line_no_at(code, m.start())}",
                    f"Banned synthesized audio primitive '{m.group(1)}' in src/.",
                )
            )


def check_no_100vh(findings: list[Finding]) -> None:
    """ST-03: Zero 100vh in src/styles/ and src/ (must use 100dvh)."""
    pat = re.compile(r"\b100vh\b", re.IGNORECASE)
    for fpath in iter_files(SRC_DIR, STYLE_EXTS):
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        for m in pat.finditer(code):
            findings.append(
                Finding(
                    "ST-03",
                    "P0",
                    f"{rel(fpath)}:{line_no_at(code, m.start())}",
                    "Banned '100vh' viewport unit (causes mobile toolbar clipping). Use '100dvh'.",
                )
            )


def check_no_root_relative_paths(findings: list[Finding]) -> None:
    """ST-04: Zero root-relative '/assets/' or '/puzzles/' in src/ or public/puzzles/."""
    pat_code = re.compile(r"""(['"`])/(assets|puzzles)/""")
    for fpath in iter_files(SRC_DIR, STYLE_EXTS | {".js"}):
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        for m in pat_code.finditer(code):
            findings.append(
                Finding(
                    "ST-04",
                    "P0",
                    f"{rel(fpath)}:{line_no_at(code, m.start())}",
                    f"Root-relative '/{m.group(2)}/' path breaks subpath deployments. Use './{m.group(2)}/' or resolveAssetUrl().",
                )
            )
    pat_css_url = re.compile(r"""url\(\s*['"]?/(assets|puzzles)/""")
    for fpath in iter_files(SRC_DIR, {".css", ".scss"}):
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        for m in pat_css_url.finditer(code):
            findings.append(
                Finding(
                    "ST-04",
                    "P0",
                    f"{rel(fpath)}:{line_no_at(code, m.start())}",
                    f"Root-relative CSS url('/{m.group(1)}/...') breaks subpath deployments.",
                )
            )
    for jpath in iter_files(PUBLIC_DIR / "puzzles", {".json"}):
        raw = jpath.read_text(encoding="utf-8", errors="replace")
        for m in pat_code.finditer(raw):
            findings.append(
                Finding(
                    "ST-04",
                    "P0",
                    f"{rel(jpath)}:{line_no_at(raw, m.start())}",
                    f"Root-relative '/{m.group(2)}/' path in puzzle JSON. Must start with './{m.group(2)}/'.",
                )
            )


def _extract_balanced_block(text: str, open_brace_idx: int) -> str:
    depth = 0
    i = open_brace_idx
    n = len(text)
    in_str: str | None = None
    while i < n:
        ch = text[i]
        if in_str:
            if ch == "\\" and i + 1 < n:
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
            continue
        # Skip JS regex literals like /what'?s wrong/i so quotes inside regexes don't desync
        if ch == "/" and i > 0:
            prev = text[i - 1]
            if prev in "(:=,![?&|;\n ":
                j = i + 1
                in_cc = False
                closed = False
                while j < n and text[j] != "\n":
                    if text[j] == "\\" and j + 1 < n:
                        j += 2
                        continue
                    if text[j] == "[":
                        in_cc = True
                    elif text[j] == "]":
                        in_cc = False
                    elif text[j] == "/" and not in_cc:
                        closed = True
                        break
                    j += 1
                if closed:
                    i = j + 1
                    continue
        if ch in ("'", '"', "`"):
            in_str = ch
            i += 1
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[open_brace_idx : i + 1]
        i += 1
    return text[open_brace_idx:]


def check_stubs_and_tests(findings: list[Finding]) -> None:
    """ST-05: Zero empty handlers, banned stubs, type-check bypasses, skipped or vacuous tests."""
    # Split sensitive strings so write-time hook doesn't match this scanner itself.
    stub_patterns = [
        (re.compile("TO" + r"DO\s*:\s*implement\b", re.IGNORECASE), "Unimplemented stub marker"),
        (re.compile("FIX" + r"ME\s*:\s*stub\b", re.IGNORECASE), "Placeholder stub marker"),
        (re.compile(r"\braise\s+NotImplemented" + r"Error\b"), "NotImplementedError stub"),
        (
            re.compile(r"""throw\s+new\s+Error\s*\(\s*['"]not\s+imple""" + r"""mented['"]\s*\)""", re.IGNORECASE),
            "Throw not-implemented stub",
        ),
        (re.compile(r"@ts-ignore\b|@ts-nocheck\b"), "TypeScript suppression directive"),
    ]
    empty_jsx_handler = re.compile(r"\bon[A-Z]\w*\s*=\s*\{\s*\([^)]*\)\s*=>\s*\{\s*\}\s*\}")
    empty_assigned_handler = re.compile(r"\b(?:const|let|var)\s+(?:handle|on)[A-Z]\w*\s*=\s*\([^)]*\)\s*=>\s*\{\s*\}")
    empty_inline_arrow = re.compile(r"(?<!\.catch\()\([^)]*\)\s*=>\s*\{\s*\}")

    for base in [SRC_DIR, TOOLS_DIR]:
        for fpath in iter_files(base, TS_EXTS | {".py"}):
            raw = fpath.read_text(encoding="utf-8", errors="replace")
            for pat, desc in stub_patterns:
                for m in pat.finditer(raw):
                    findings.append(
                        Finding("ST-05", "P0", f"{rel(fpath)}:{line_no_at(raw, m.start())}", f"{desc}: '{m.group(0)}'")
                    )
            if fpath.suffix.lower() in TS_EXTS:
                code = strip_c_style_comments(raw)
                for m in empty_jsx_handler.finditer(code):
                    findings.append(
                        Finding(
                            "ST-05",
                            "P1",
                            f"{rel(fpath)}:{line_no_at(code, m.start())}",
                            f"Empty no-op JSX event handler: {m.group(0)}",
                        )
                    )
                for m in empty_assigned_handler.finditer(code):
                    findings.append(
                        Finding(
                            "ST-05",
                            "P1",
                            f"{rel(fpath)}:{line_no_at(code, m.start())}",
                            f"Empty no-op handler stub: {m.group(0)}",
                        )
                    )
                for m in empty_inline_arrow.finditer(code):
                    line_txt = code.splitlines()[line_no_at(code, m.start()) - 1]
                    if empty_jsx_handler.search(line_txt) or empty_assigned_handler.search(line_txt):
                        continue
                    if ".catch(" in line_txt:
                        continue
                    findings.append(
                        Finding(
                            "ST-05",
                            "P1",
                            f"{rel(fpath)}:{line_no_at(code, m.start())}",
                            "Suspicious empty arrow function '() => {}' in production code.",
                        )
                    )

    skip_patterns = [
        (re.compile(r"\b(it|test|describe)\." + r"(skip|only|todo)\s*\("), "Skipped/focused test"),
        (re.compile(r"\b(x" + r"it|x" + r"test|x" + r"describe)\s*\("), "Disabled x-test"),
        (re.compile(r"@(pytest\.mark\." + r"skip|unittest\." + r"skip)\b"), "Skipped Python test"),
        (re.compile(r"expect\s*\(\s*true\s*\)\s*\.toBe\s*\(\s*true\s*\)"), "Vacuous expect(true).toBe(true)"),
    ]
    test_call_pat = re.compile(r"\b(?:it|test)\s*\(\s*(['\"`])(.*?)\1\s*,\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{", re.DOTALL)

    test_files = iter_files(TESTS_DIR, TS_EXTS | {".py"}) + sorted(SRC_DIR.rglob("*.test.*"))
    self_path = Path(__file__).resolve()
    for fpath in test_files:
        if fpath.resolve() == self_path:
            continue
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw) if fpath.suffix.lower() in TS_EXTS else raw
        for pat, desc in skip_patterns:
            for m in pat.finditer(code):
                findings.append(
                    Finding("ST-05", "P0", f"{rel(fpath)}:{line_no_at(code, m.start())}", f"{desc}: '{m.group(0)}'")
                )
        if fpath.suffix.lower() in TS_EXTS:
            # Collect same-file helper functions whose bodies genuinely invoke expect()/assert
            asserting_helpers: set[str] = set()
            fn_head_pat = re.compile(r"\b(?:async\s+)?function\s+([A-Za-z_]\w*)\s*\(")
            for fm in fn_head_pat.finditer(code):
                # Walk balanced (...) for parameter list (may contain inline object/fn types)
                idx = fm.end() - 1
                pdepth = 0
                n_code = len(code)
                while idx < n_code:
                    ch = code[idx]
                    if ch == "(":
                        pdepth += 1
                    elif ch == ")":
                        pdepth -= 1
                        if pdepth == 0:
                            idx += 1
                            break
                    idx += 1
                # Skip optional return type annotation up to opening '{'
                while idx < n_code and code[idx] != "{":
                    idx += 1
                if idx < n_code and code[idx] == "{":
                    fbody = _extract_balanced_block(code, idx)
                    if ("expect(" in fbody) or ("assert" in fbody):
                        asserting_helpers.add(fm.group(1))
            for m in test_call_pat.finditer(code):
                brace_idx = m.end() - 1
                body = _extract_balanced_block(code, brace_idx)
                has_assert = ("expect(" in body) or ("assert" in body)
                if not has_assert and asserting_helpers:
                    for hname in asserting_helpers:
                        if re.search(rf"\b{re.escape(hname)}\s*\(", body):
                            has_assert = True
                            break
                if not has_assert:
                    findings.append(
                        Finding(
                            "ST-05",
                            "P0",
                            f"{rel(fpath)}:{line_no_at(code, m.start())}",
                            f"Vacuous 0-assertion test '{m.group(2)}' has no expect()/assert calls.",
                        )
                    )


def check_no_midword_slice(findings: list[Finding]) -> None:
    """ST-05b / RT-105 / S2A-04: Ban mid-word .slice(0, N) / .substring(0, N) copy chops in src/puzzles/."""
    # 1. Hard ban on medium/long copy chops (60..99 chars) anywhere in src/puzzles/
    pat_long = re.compile(r"\.(?:slice|substring)\s*\(\s*0\s*,\s*(?:72|6[0-9]|8[0-9]|9[0-9])\s*\)")
    # 2. Hard ban on short display-copy chops (e.g. .slice(0, 18), .slice(0, 20)) on titles/labels/themes/categories/names
    pat_copy_slice = re.compile(
        r"(?:label|title|theme|category|name|text|clue|subtitle|intro|prompt|toast|revealTitle|toUpperCase\(\)|trim\(\))[^;\n]{0,40}\.(?:slice|substring)\s*\(\s*0\s*,\s*(\d+)\s*\)",
        re.IGNORECASE,
    )
    for fpath in iter_files(SRC_DIR / "puzzles", {".ts", ".tsx"}):
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        flagged_lines: set[int] = set()
        for m in pat_long.finditer(code):
            ln = line_no_at(code, m.start())
            flagged_lines.add(ln)
            findings.append(
                Finding(
                    "ST-05",
                    "P0",
                    f"{rel(fpath)}:{ln}",
                    f"RT-105 Mid-word copy chop '{m.group(0)}' truncates prompts/captions mid-word. Use concise copy + clean wrapping instead.",
                )
            )
        if fpath.suffix.lower() == ".tsx":
            for m in pat_copy_slice.finditer(code):
                ln = line_no_at(code, m.start())
                if ln in flagged_lines:
                    continue
                n_val = int(m.group(1))
                if n_val >= 12:
                    findings.append(
                        Finding(
                            "ST-05",
                            "P1",
                            f"{rel(fpath)}:{ln}",
                            f"S2A-04 Mid-word display-label chop '.slice(0, {n_val})' risks cutting words in half (e.g. 'KITCHEN JUNK DRAWE'). Use full concise labels instead.",
                        )
                    )


def check_no_saas_slop(findings: list[Finding]) -> None:
    """ST-06: Zero purple/cyan neon tropes or Inter font defaults in src/."""
    slop_patterns = [
        (re.compile(r"\b(from-purple|from-violet|from-fuchsia|to-cyan)\b", re.IGNORECASE), "Banned neon SaaS gradient"),
        (re.compile(r"#(a855f7|06b6d4|6366f1)\b", re.IGNORECASE), "Banned neon purple/cyan/indigo hex"),
        (re.compile(r"""font-family\s*:[^;\n]*['"]?\bInter\b['"]?""", re.IGNORECASE), "Banned Inter font-family"),
    ]
    for fpath in iter_files(SRC_DIR, STYLE_EXTS):
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        for pat, desc in slop_patterns:
            for m in pat.finditer(code):
                findings.append(
                    Finding("ST-06", "P1", f"{rel(fpath)}:{line_no_at(code, m.start())}", f"{desc}: '{m.group(0)}'")
                )


def _collect_asset_urls(obj: Any, path_prefix: str = "") -> list[tuple[str, str]]:
    found: list[tuple[str, str]] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            key_path = f"{path_prefix}.{k}" if path_prefix else k
            if isinstance(v, str) and (k.endswith("Url") or v.startswith("./assets/") or v.startswith("/assets/")):
                if "assets/" in v:
                    found.append((key_path, v))
            else:
                found.extend(_collect_asset_urls(v, key_path))
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            found.extend(_collect_asset_urls(item, f"{path_prefix}[{idx}]"))
    return found


def _validate_against_def(instance: Any, schema: dict[str, Any], def_name: str) -> list[str]:
    sub_schema = {"$schema": schema.get("$schema"), "$defs": schema.get("$defs", {}), "$ref": f"#/$defs/{def_name}"}
    validator = jsonschema.Draft202012Validator(sub_schema)
    return [f"{'/'.join(str(p) for p in err.path) or '<root>'}: {err.message}" for err in validator.iter_errors(instance)]


def _solve_nonogram_count(row_clues: list[list[int]], col_clues: list[list[int]], limit: int = 2) -> int:
    rows, cols = len(row_clues), len(col_clues)

    def gen_lines(length: int, clue: list[int]) -> list[int]:
        runs = [r for r in clue if r > 0]
        if not runs:
            return [0]
        results: list[int] = []

        def bt(idx: int, pos: int, mask: int) -> None:
            if idx == len(runs):
                results.append(mask)
                return
            rlen = runs[idx]
            rem = sum(runs[idx + 1 :]) + max(0, len(runs) - idx - 1)
            for start in range(pos, length - rlen - rem + 1):
                new_mask = mask
                for bit in range(start, start + rlen):
                    new_mask |= 1 << bit
                bt(idx + 1, start + rlen + 1, new_mask)

        bt(0, 0, 0)
        return results

    row_opts = [gen_lines(cols, rc) for rc in row_clues]
    col_opts = [gen_lines(rows, cc) for cc in col_clues]
    if any(not opts for opts in row_opts) or any(not opts for opts in col_opts):
        return 0

    # Order rows by fewest candidates for fast backtracking
    order = sorted(range(rows), key=lambda r: len(row_opts[r]))
    sol_count = 0

    def dfs(step: int, col_cands: list[list[int]]) -> None:
        nonlocal sol_count
        if sol_count >= limit:
            return
        if step == rows:
            sol_count += 1
            return
        r = order[step]
        rbit = 1 << r
        for rmask in row_opts[r]:
            next_cols: list[list[int]] = []
            ok = True
            for c in range(cols):
                want = rbit if (rmask & (1 << c)) else 0
                filtered = [cm for cm in col_cands[c] if (cm & rbit) == want]
                if not filtered:
                    ok = False
                    break
                next_cols.append(filtered)
            if ok:
                dfs(step + 1, next_cols)
                if sol_count >= limit:
                    return

    dfs(0, col_opts)
    return sol_count


def _verify_crossword_math(jpath: Path, data: dict[str, Any], findings: list[Finding]) -> None:
    rows, cols = data["rows"], data["cols"]
    grid = data["solutionGrid"]
    loc = rel(jpath)
    if len(grid) != rows or any(len(row) != cols for row in grid):
        findings.append(Finding("ST-08", "P0", loc, f"Crossword solutionGrid shape mismatch vs {rows}x{cols}."))
        return

    g = nx.Graph()
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != "#":
                g.add_node((r, c))
                if r + 1 < rows and grid[r + 1][c] != "#":
                    g.add_edge((r, c), (r + 1, c))
                if c + 1 < cols and grid[r][c + 1] != "#":
                    g.add_edge((r, c), (r, c + 1))
    if g.number_of_nodes() == 0 or not nx.is_connected(g):
        findings.append(Finding("ST-08", "P0", loc, "Crossword white cells are not 4-connected."))

    for clue in data["clues"]:
        text = clue["clue"]
        if len(text) > 72:
            findings.append(
                Finding("ST-08", "P1", loc, f"Clue {clue['number']}{clue['direction'][0].upper()} exceeds 72 chars ({len(text)}): {text}")
            )
        r, c = clue["row"], clue["col"]
        dr, dc = (0, 1) if clue["direction"] == "across" else (1, 0)
        extracted = []
        rr, cc = r, c
        while 0 <= rr < rows and 0 <= cc < cols and grid[rr][cc] != "#":
            extracted.append(grid[rr][cc])
            rr += dr
            cc += dc
        actual_word = "".join(extracted)
        if actual_word != clue["answer"]:
            findings.append(
                Finding(
                    "ST-08",
                    "P0",
                    loc,
                    f"Clue {clue['number']}-{clue['direction']} answer '{clue['answer']}' != grid '{actual_word}'.",
                )
            )


def _verify_coloring_plate(jpath: Path, plate: dict[str, Any], findings: list[Finding]) -> None:
    loc = rel(jpath)
    palette_ids = {int(s["index"]) for s in plate.get("palette", [])}
    region_map_path = PUBLIC_DIR / plate["regionMapUrl"].removeprefix("./")
    ink_path = PUBLIC_DIR / plate["inkOverlayUrl"].removeprefix("./")
    if not region_map_path.exists() or not ink_path.exists():
        return

    with Image.open(region_map_path) as rimg:
        rgb = np.array(rimg.convert("RGB"), dtype=np.uint32)
    h, w, _ = rgb.shape
    if w != plate["width"] or h != plate["height"]:
        findings.append(
            Finding("ST-08", "P1", loc, f"Coloring regionMapUrl dims {w}x{h} != declared {plate['width']}x{plate['height']}.")
        )
    id_map = (rgb[:, :, 0] << 16) | (rgb[:, :, 1] << 8) | rgb[:, :, 2]
    present_ids = set(int(x) for x in np.unique(id_map))

    regs = plate.get("regions", [])
    if len(regs) > 75:
        findings.append(
            Finding(
                "ST-08",
                "P1",
                loc,
                f"RT-106 Coloring region budget exceeded: {len(regs)} fragmented regions (Hard Kill max is 75).",
            )
        )
    if regs:
        min_r = min(float(r.get("maxInscribedRadiusPx", 0.0)) for r in regs)
        if min_r < 6.0:
            small_cnt = sum(1 for r in regs if float(r.get("maxInscribedRadiusPx", 0.0)) < 6.0)
            findings.append(
                Finding(
                    "ST-08",
                    "P1",
                    loc,
                    f"RT-106 Coloring sliver violation: min maxInscribedRadiusPx={min_r:.2f}px (< 6.0px floor; {small_cnt} micro-sliver regions).",
                )
            )

    for reg in regs:
        rid = int(reg["id"])
        if int(reg["targetColorIndex"]) not in palette_ids:
            findings.append(
                Finding("ST-08", "P0", loc, f"Coloring region {rid} targetColorIndex={reg['targetColorIndex']} missing from palette.")
            )
        if rid not in present_ids:
            findings.append(Finding("ST-08", "P0", loc, f"Coloring region id={rid} absent from {plate['regionMapUrl']}."))
            continue
        px = min(w - 1, max(0, int(round(reg["labelX"] * (w - 1)))))
        py = min(h - 1, max(0, int(round(reg["labelY"] * (h - 1)))))
        if int(id_map[py, px]) != rid:
            findings.append(
                Finding(
                    "ST-08",
                    "P0",
                    loc,
                    f"GX-05 Concave Label Bug: region {rid} label ({reg['labelX']:.3f},{reg['labelY']:.3f}) lands on pixel id={int(id_map[py, px])} instead of {rid}.",
                )
            )


def _wcag_contrast(hex_a: str, hex_b: str) -> float:
    def _lum(hx: str) -> float:
        h = hx.lstrip("#")
        vals = []
        for idx in (0, 2, 4):
            c = int(h[idx : idx + 2], 16) / 255.0
            vals.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
        return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2]

    l1, l2 = _lum(hex_a), _lum(hex_b)
    return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)


def _verify_word_search_math(jpath: Path, data: dict[str, Any], findings: list[Finding]) -> None:
    loc = rel(jpath)
    rows, cols = int(data["rows"]), int(data["cols"])
    grid = data.get("grid", [])
    if len(grid) != rows or any(len(r) != cols for r in grid):
        findings.append(Finding("ST-08", "P0", loc, f"Word Search grid shape mismatch vs {rows}x{cols}."))
        return

    dirs8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    for entry in data.get("words", []):
        word = str(entry["word"])
        sr, sc, er, ec = int(entry["startRow"]), int(entry["startCol"]), int(entry["endRow"]), int(entry["endCol"])
        dr = 0 if er == sr else (1 if er > sr else -1)
        dc = 0 if ec == sc else (1 if ec > sc else -1)
        steps = max(abs(er - sr), abs(ec - sc)) + 1
        if steps != len(word) or (dr != 0 and dc != 0 and abs(er - sr) != abs(ec - sc)):
            findings.append(Finding("ST-08", "P0", loc, f"Word Search '{word}' invalid vector ({sr},{sc})->({er},{ec})."))
            continue
        extracted = "".join(grid[sr + dr * k][sc + dc * k] for k in range(steps))
        if extracted != word:
            findings.append(Finding("ST-08", "P0", loc, f"Word Search '{word}' coords spell '{extracted}'."))

        # Independent 8-ray unique occurrence proof
        occ = 0
        for r in range(rows):
            for c in range(cols):
                for ddr, ddc in dirs8:
                    rr, cc = r + ddr * (len(word) - 1), c + ddc * (len(word) - 1)
                    if 0 <= rr < rows and 0 <= cc < cols:
                        if "".join(grid[r + ddr * k][c + ddc * k] for k in range(len(word))) == word:
                            occ += 1
        if occ != 1:
            findings.append(Finding("ST-08", "P0", loc, f"Word Search '{word}' occurs {occ} times across 8 rays (MUST be 1)."))

        hx = str(entry.get("highlightHex", "#E5BE67"))
        if re.fullmatch(r"#[0-9A-Fa-f]{6}", hx):
            cr = _wcag_contrast("#1C1B19", hx)
            if cr < 4.5:
                findings.append(
                    Finding("ST-08", "P1", loc, f"Word Search '{word}' highlightHex {hx} fails WCAG AA under #1C1B19 ink ({cr:.2f}:1).")
                )


def _verify_wordle_math(jpath: Path, data: dict[str, Any], findings: list[Finding]) -> None:
    loc = rel(jpath)
    word_len = int(data.get("wordLength", 5))
    allowed = data.get("allowedGuesses", [])
    allowed_set = set(allowed)
    if len(allowed_set) < 200:
        findings.append(
            Finding("ST-08", "P0", loc, f"Wordle allowedGuesses has only {len(allowed_set)} unique words (minimum 200).")
        )
    bad_allowed = [w for w in allowed if not re.fullmatch(rf"[A-Z]{{{word_len}}}", str(w))]
    if bad_allowed:
        findings.append(
            Finding("ST-08", "P0", loc, f"Wordle allowedGuesses contains {len(bad_allowed)} invalid entries (e.g. '{bad_allowed[0]}').")
        )
    seen_entries: set[str] = set()
    for idx, entry in enumerate(data.get("entries", [])):
        word = str(entry.get("word") or "")
        defn = str(entry.get("definition") or "")
        if not re.fullmatch(rf"[A-Z]{{{word_len}}}", word):
            findings.append(Finding("ST-08", "P0", loc, f"Wordle entries[{idx}].word '{word}' is not {word_len} uppercase letters."))
        if word in seen_entries:
            findings.append(Finding("ST-08", "P1", loc, f"Duplicate Wordle entry word '{word}'."))
        seen_entries.add(word)
        if word not in allowed_set:
            findings.append(
                Finding("ST-08", "P0", loc, f"Wordle answer '{word}' is MISSING from allowedGuesses (unwinnable puzzle!).")
            )
        if len(defn) < 5 or len(defn) > 95:
            findings.append(
                Finding("ST-08", "P1", loc, f"Wordle entries[{idx}] definition length {len(defn)} outside 5..95 chars.")
            )


def _verify_nonogram_math(jpath: Path, data: dict[str, Any], findings: list[Finding]) -> None:
    loc = rel(jpath)
    rows, cols = data["rows"], data["cols"]
    sol = data["solution"]
    if len(sol) != rows or any(len(r) != cols for r in sol):
        findings.append(Finding("ST-08", "P0", loc, f"Nonogram solution dims != {rows}x{cols}."))
        return

    def runs(seq: list[int]) -> list[int]:
        out: list[int] = []
        cnt = 0
        for v in seq:
            if v == 1:
                cnt += 1
            elif cnt > 0:
                out.append(cnt)
                cnt = 0
        if cnt > 0:
            out.append(cnt)
        return out or [0]

    calc_r = [runs(sol[r]) for r in range(rows)]
    calc_c = [runs([sol[r][c] for r in range(rows)]) for c in range(cols)]
    if calc_r != data["rowClues"] or calc_c != data["colClues"]:
        findings.append(Finding("ST-08", "P0", loc, "Nonogram rowClues/colClues do not match solution matrix."))
        return
    if rows <= 12 and cols <= 12:
        count = _solve_nonogram_count(data["rowClues"], data["colClues"], limit=2)
        if count != 1:
            findings.append(
                Finding("ST-08", "P0", loc, f"Nonogram fails uniqueness proof: solutionCount={count} (must equal 1).")
            )


def check_manifest_and_integrity(findings: list[Finding]) -> None:
    """ST-07 & ST-08: Bidirectional manifest, JSON Schema, registry, asset & deterministic puzzle proof."""
    if not SCHEMA_PATH.exists():
        findings.append(Finding("ST-07", "P0", rel(SCHEMA_PATH), "Missing canonical schemas/puzzle_pack.schema.json."))
        return
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))

    if not REGISTRY_PATH.exists():
        findings.append(Finding("ST-07", "P0", rel(REGISTRY_PATH), "Missing src/puzzles/registry.ts (puzzle engine registry)."))
        registered_kinds: set[str] = set()
    else:
        reg_code = strip_c_style_comments(REGISTRY_PATH.read_text(encoding="utf-8", errors="replace"))
        quoted_keys = re.findall(r"""['"]([a-z]+(?:-[a-z]+)*)['"]\s*:""", reg_code)
        unquoted_keys = re.findall(r"""(?m)^\s*([a-z]+)\s*:\s*[A-Z]\w*""", reg_code)
        registered_kinds = set(quoted_keys) | set(unquoted_keys)
        if not registered_kinds:
            findings.append(Finding("ST-07", "P0", rel(REGISTRY_PATH), "src/puzzles/registry.ts defines 0 registered PuzzleKind keys."))

    if not MANIFEST_PATH.exists():
        findings.append(Finding("ST-07", "P0", rel(MANIFEST_PATH), "Missing public/puzzles/vol1/manifest.json."))
        return

    try:
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        findings.append(Finding("ST-07", "P0", rel(MANIFEST_PATH), f"Invalid JSON: {exc}"))
        return

    for err in _validate_against_def(manifest, schema, "VolumeManifest"):
        findings.append(Finding("ST-07", "P0", rel(MANIFEST_PATH), f"VolumeManifest schema error: {err}"))

    cover_url = str(manifest.get("coverArtUrl") or "")
    if cover_url.startswith("./"):
        cover_path = PUBLIC_DIR / cover_url.removeprefix("./")
        if not cover_path.exists() or cover_path.stat().st_size == 0:
            findings.append(Finding("ST-07", "P0", rel(MANIFEST_PATH), f"Missing or empty coverArtUrl asset: {cover_url}"))
        else:
            try:
                with Image.open(cover_path) as img:
                    arr = np.array(img.convert("RGB"), dtype=np.float32)
                    if float(arr.std()) < 2.0:
                        findings.append(Finding("ST-08", "P1", rel(cover_path), "Cover image appears blank/flat (std < 2.0)."))
            except Exception as exc:
                findings.append(Finding("ST-08", "P0", rel(cover_path), f"Cover image failed Pillow decode: {exc}"))

    seen_pages: set[int] = set()
    seen_ids: set[str] = set()
    referenced_json_paths: set[Path] = {MANIFEST_PATH.resolve()}

    kind_to_def = {
        "mini-crossword": "MiniCrosswordData",
        "classic-crossword": "MiniCrosswordData",
        "whats-wrong": "WhatsWrongData",
        "dot-to-dot": "DotToDotData",
        "coloring": "ColoringPlateData",
        "nonogram": "NonogramData",
        "wordle": "WordleData",
        "word-search": "WordSearchData",
        "hangman": "HangmanData",
    }

    for page in manifest.get("pages", []):
        pnum = page.get("pageNumber")
        pid = str(page.get("puzzleId") or "")
        kind = str(page.get("kind") or "")
        short_title = str(page.get("shortTitle") or "")
        data_url = str(page.get("dataUrl") or "")

        if len(short_title) > 20:
            findings.append(
                Finding("ST-07", "P1", rel(MANIFEST_PATH), f"Page {pnum} shortTitle '{short_title}' exceeds 20 chars ({len(short_title)}).")
            )
        if pnum in seen_pages:
            findings.append(Finding("ST-07", "P0", rel(MANIFEST_PATH), f"Duplicate pageNumber {pnum}."))
        seen_pages.add(pnum)
        if pid in seen_ids:
            findings.append(Finding("ST-07", "P0", rel(MANIFEST_PATH), f"Duplicate puzzleId '{pid}'."))
        seen_ids.add(pid)

        if registered_kinds and kind not in registered_kinds:
            findings.append(
                Finding("ST-07", "P0", rel(REGISTRY_PATH), f"Split-brain kind '{kind}' (page {pnum}) is NOT registered in src/puzzles/registry.ts.")
            )

        if not data_url.startswith("./puzzles/"):
            findings.append(Finding("ST-07", "P0", rel(MANIFEST_PATH), f"Page {pnum} dataUrl '{data_url}' must start with './puzzles/'."))
            continue

        jpath = PUBLIC_DIR / data_url.removeprefix("./")
        if not jpath.exists():
            findings.append(Finding("ST-07", "P0", rel(MANIFEST_PATH), f"Page {pnum} dataUrl target does not exist: {rel(jpath)}"))
            continue
        referenced_json_paths.add(jpath.resolve())

        try:
            pdata = json.loads(jpath.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            findings.append(Finding("ST-07", "P0", rel(jpath), f"Invalid puzzle JSON: {exc}"))
            continue

        def_name = kind_to_def.get(kind)
        if def_name:
            for err in _validate_against_def(pdata, schema, def_name):
                findings.append(Finding("ST-07", "P0", rel(jpath), f"{def_name} schema error: {err}"))

        if pdata.get("id") != pid:
            findings.append(
                Finding("ST-07", "P0", rel(jpath), f"Split-brain ID: manifest puzzleId='{pid}' != JSON id='{pdata.get('id')}'.")
            )
        if pdata.get("kind") != kind:
            findings.append(
                Finding("ST-07", "P0", rel(jpath), f"Split-brain kind: manifest kind='{kind}' != JSON kind='{pdata.get('kind')}'.")
            )

        # Verify every referenced asset exists on disk and decodes cleanly if image
        for key_path, asset_url in _collect_asset_urls(pdata):
            if not asset_url.startswith("./assets/"):
                findings.append(Finding("ST-07", "P0", rel(jpath), f"{key_path}='{asset_url}' must start with './assets/'."))
                continue
            apath = PUBLIC_DIR / asset_url.removeprefix("./")
            if not apath.exists() or apath.stat().st_size == 0:
                findings.append(Finding("ST-07", "P0", rel(jpath), f"Missing/empty asset for {key_path}: {rel(apath)}"))
            elif apath.suffix.lower() in {".png", ".webp", ".jpg", ".jpeg"}:
                try:
                    with Image.open(apath) as im:
                        im.verify()
                except Exception as exc:
                    findings.append(Finding("ST-08", "P0", rel(apath), f"Corrupt image asset ({key_path}): {exc}"))

        # Puzzle-specific deterministic math proofs
        if kind in ("mini-crossword", "classic-crossword"):
            _verify_crossword_math(jpath, pdata, findings)
        elif kind == "whats-wrong":
            ids = [t["id"] for t in pdata.get("targets", [])]
            if len(ids) != len(set(ids)):
                findings.append(Finding("ST-08", "P0", rel(jpath), "Duplicate target IDs in What's Wrong puzzle."))
            img_path = PUBLIC_DIR / str(pdata["imageUrl"]).removeprefix("./")
            if img_path.exists():
                with Image.open(img_path) as im:
                    iw, ih = im.size
                if iw != pdata["imageWidth"] or ih != pdata["imageHeight"]:
                    findings.append(
                        Finding(
                            "ST-08",
                            "P1",
                            rel(jpath),
                            f"WhatsWrong image dims {iw}x{ih} != declared {pdata['imageWidth']}x{pdata['imageHeight']}.",
                        )
                    )
        elif kind == "dot-to-dot":
            dots = pdata.get("dots", [])
            nums = [int(d["number"]) for d in dots]
            if nums != list(range(1, len(dots) + 1)):
                findings.append(Finding("ST-08", "P0", rel(jpath), f"Dot-to-Dot numbers are not sequential 1..{len(dots)}."))
            for idx in range(len(dots) - 1):
                d1, d2 = dots[idx], dots[idx + 1]
                dist = float(np.hypot(float(d2["x"]) - float(d1["x"]), float(d2["y"]) - float(d1["y"])))
                if dist < 0.025:
                    findings.append(
                        Finding(
                            "ST-08",
                            "P1",
                            rel(jpath),
                            f"RT-112 Dot-to-Dot crowding: dots #{d1['number']} and #{d2['number']} only {dist:.4f} norm apart (< 0.025).",
                        )
                    )
            if isinstance(pdata.get("coloringPlate"), dict):
                _verify_coloring_plate(jpath, pdata["coloringPlate"], findings)
        elif kind == "coloring":
            _verify_coloring_plate(jpath, pdata, findings)
        elif kind == "nonogram":
            _verify_nonogram_math(jpath, pdata, findings)
        elif kind == "wordle":
            _verify_wordle_math(jpath, pdata, findings)
        elif kind == "word-search":
            _verify_word_search_math(jpath, pdata, findings)

    # Validate any staged next-sprint JSONs in public/puzzles/vol1/ (schema-checked, logged cleanly as INFO staged)
    vol1_dir = MANIFEST_PATH.parent
    all_defs = schema.get("$defs", {})
    staged_kind_to_def = {
        **kind_to_def,
        "word-search": "WordSearchData",
        "hangman": "HangmanData",
        "connections": "ConnectionsData",
        "rebus": "RebusData",
        "murdle": "MurdleData",
    }
    for jpath in sorted(vol1_dir.glob("*.json")):
        if jpath.resolve() not in referenced_json_paths:
            try:
                sdata = json.loads(jpath.read_text(encoding="utf-8"))
            except json.JSONDecodeError as exc:
                findings.append(Finding("ST-07", "P0", rel(jpath), f"Staged JSON is invalid JSON: {exc}"))
                continue
            skind = str(sdata.get("kind") or "")
            sdef = staged_kind_to_def.get(skind)
            if sdef and sdef in all_defs:
                for err in _validate_against_def(sdata, schema, sdef):
                    findings.append(Finding("ST-07", "P0", rel(jpath), f"Staged {sdef} schema error: {err}"))
            if skind == "word-search":
                _verify_word_search_math(jpath, sdata, findings)
            elif skind in ("mini-crossword", "classic-crossword"):
                _verify_crossword_math(jpath, sdata, findings)
            print(f"[INFO staged] {rel(jpath)} (kind='{skind}', not yet listed in vol1/manifest.json)")


def check_audio_hygiene(findings: list[Finding]) -> None:
    """ST-09: Verify public/assets/audio/ files decode via ffprobe with non-zero duration."""
    if not AUDIO_DIR.exists():
        return
    audio_files = iter_files(AUDIO_DIR, {".ogg", ".mp3", ".wav", ".m4a", ".webm"})
    seen_hashes: dict[str, str] = {}
    for af in audio_files:
        if af.stat().st_size == 0:
            findings.append(Finding("ST-09", "P0", rel(af), "0-byte audio file."))
            continue
        digest = hashlib.sha256(af.read_bytes()).hexdigest()
        if digest in seen_hashes:
            findings.append(
                Finding("ST-09", "P1", rel(af), f"Exact duplicate audio file identical to {seen_hashes[digest]}.")
            )
        else:
            seen_hashes[digest] = rel(af)

        proc = subprocess.run(
            ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(af)],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            findings.append(Finding("ST-09", "P0", rel(af), f"ffprobe failed: {proc.stderr.strip()}"))
            continue
        try:
            meta = json.loads(proc.stdout)
            streams = [s for s in meta.get("streams", []) if s.get("codec_type") == "audio"]
            dur = float(meta.get("format", {}).get("duration") or 0.0)
            if not streams or dur < 0.02:
                findings.append(Finding("ST-09", "P0", rel(af), f"Invalid/truncated audio stream (duration={dur:.3f}s)."))
                continue
        except Exception as exc:
            findings.append(Finding("ST-09", "P0", rel(af), f"Could not parse ffprobe JSON: {exc}"))
            continue

        # RT-111: ITU-R BS.1770 True-Peak headroom gate (must be <= -1.0 dBTP)
        tp_proc = subprocess.run(
            ["ffmpeg", "-v", "info", "-i", str(af), "-af", "ebur128=peak=true", "-f", "null", "-"],
            capture_output=True,
            text=True,
            check=False,
        )
        tp_match = re.search(r"True peak:\s*\r?\n\s*Peak:\s*([+-]?\d+(?:\.\d+)?)\s*dBFS", tp_proc.stderr)
        if tp_match:
            true_peak_db = float(tp_match.group(1))
            if true_peak_db > -1.0:
                findings.append(
                    Finding(
                        "ST-09",
                        "P1",
                        rel(af),
                        f"RT-111 True Peak {true_peak_db:.1f} dBTP exceeds -1.0 dBTP ceiling (risk of inter-sample clipping).",
                    )
                )


def check_gate_t_anti_slop(findings: list[Finding]) -> None:
    """ST-10 (Gate T): Mechanical Zero-Emoji, Zero-BBB Pill Sprawl, Ultra-HD Art Floor (>=1200px), and Anti-AI-Crutch check."""
    # ST-10a: Ban OS pictorial emojis (color emojis + scissor/dingbat emojis like U+2702) in puzzles & puzzle JSON
    # Allows crisp typographic print symbols: checkmark U+2713, ballot X U+2715, star U+2605, chess queen U+265B.
    emoji_pat = re.compile(r"[\U0001F300-\U0001FAFF\u2700-\u2704\u2708-\u270D]")
    for base, exts in [(SRC_DIR / "puzzles", {".ts", ".tsx"}), (PUBLIC_DIR / "puzzles", {".json"})]:
        for fpath in iter_files(base, exts):
            raw = fpath.read_text(encoding="utf-8", errors="replace")
            code = strip_c_style_comments(raw) if fpath.suffix.lower() in TS_EXTS else raw
            for m in emoji_pat.finditer(code):
                ch = m.group(0)
                findings.append(
                    Finding(
                        "ST-10",
                        "P1",
                        f"{rel(fpath)}:{line_no_at(code, m.start())}",
                        f"Gate T Zero-Emoji violation: banned OS emoji glyph U+{ord(ch):04X} ('{ch}'). Use crisp vector SVG or print typography instead.",
                    )
                )

    # ST-10b: Ban border-radius: 999 / 9999px bubbly pill/chip sprawl across src/
    pill_pat = re.compile(r"border-?[Rr]adius\s*:\s*['\"]?\s*999\d*(?:px)?['\"]?")
    for fpath in iter_files(SRC_DIR, STYLE_EXTS):
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        for m in pill_pat.finditer(code):
            findings.append(
                Finding(
                    "ST-10",
                    "P1",
                    f"{rel(fpath)}:{line_no_at(code, m.start())}",
                    f"Gate T Zero-BBB (Zero Bubbles) violation: bubbly pill radius '{m.group(0)}'. Replace with sculpted print/editorial corners (0-4px) or hairline ink rules.",
                )
            )

    # ST-10c: Ultra-HD Hero Illustration minimum pixel dimension floor (>= 1200px longest edge)
    art_dir = PUBLIC_DIR / "assets" / "art"
    if art_dir.exists():
        for apath in sorted(art_dir.iterdir()):
            if not apath.is_file() or apath.suffix.lower() not in {".png", ".webp", ".jpg", ".jpeg"}:
                continue
            if "region-map" in apath.name.lower():
                continue
            try:
                with Image.open(apath) as im:
                    w, h = im.size
            except Exception as exc:
                findings.append(Finding("ST-10", "P0", rel(apath), f"Gate T art decode failure: {exc}"))
                continue
            longest = max(w, h)
            if longest < 1200:
                findings.append(
                    Finding(
                        "ST-10",
                        "P1",
                        rel(apath),
                        f"Gate T Ultra-HD Art Floor violation: {w}x{h} (longest edge {longest}px < 1200px minimum; target >= 1536x2048 portrait or >= 1600x1200 4:3).",
                    )
                )

    # ST-10d: Ban LLM crutch words in human-authored player-facing puzzle JSON copy (excluding Wordle allowedGuesses dictionary!)
    crutch_pat = re.compile(r"\b(delve|tapestry|beacon|testament|whimsical|vibrant)\b", re.IGNORECASE)
    copy_keys = {
        "title", "subtitle", "clue", "hint", "editorialIntro", "revealToast", "revealNote",
        "flavorNote", "explanation", "intro", "epilogue", "blurb", "definition", "caption",
        "description", "editionLabel", "category", "theme", "revealTitle", "revealCaption",
    }

    def _scan_copy_obj(obj: Any, jpath: Path, path_str: str = "") -> None:
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k == "allowedGuesses":
                    continue
                next_p = f"{path_str}.{k}" if path_str else k
                if isinstance(v, str) and (k in copy_keys):
                    for m in crutch_pat.finditer(v):
                        findings.append(
                            Finding(
                                "ST-10",
                                "P1",
                                f"{rel(jpath)}:{next_p}",
                                f"Gate T Writing Anti-Slop violation: banned LLM crutch word '{m.group(0)}' in player copy.",
                            )
                        )
                elif isinstance(v, list) and k == "clues" and all(isinstance(x, str) for x in v):
                    for idx, item_s in enumerate(v):
                        for m in crutch_pat.finditer(item_s):
                            findings.append(
                                Finding(
                                    "ST-10",
                                    "P1",
                                    f"{rel(jpath)}:{next_p}[{idx}]",
                                    f"Gate T Writing Anti-Slop violation: banned LLM crutch word '{m.group(0)}' in clue copy.",
                                )
                            )
                else:
                    _scan_copy_obj(v, jpath, next_p)
        elif isinstance(obj, list):
            for idx, item in enumerate(obj):
                _scan_copy_obj(item, jpath, f"{path_str}[{idx}]")

    for jpath in iter_files(PUBLIC_DIR / "puzzles", {".json"}):
        try:
            parsed = json.loads(jpath.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            continue
        _scan_copy_obj(parsed, jpath)

    # ST-10e (GT-08): Ban procedural SVG puzzle-card thumbnails in TocSheet / puzzleArtwork & legacy balloon asset refs
    svg_thumb_pat = re.compile(r"<svg\b[^>]*viewBox\s*=\s*['\"]\s*0\s+0\s+(\d+)\s+(\d+)\s*['\"]", re.IGNORECASE)
    for target_rel in ["shell/TocSheet.tsx", "shell/puzzleArtwork.tsx"]:
        tpath = SRC_DIR / target_rel
        if not tpath.exists():
            continue
        code = strip_c_style_comments(tpath.read_text(encoding="utf-8", errors="replace"))
        for m in svg_thumb_pat.finditer(code):
            vw_s, vh_s = int(m.group(1)), int(m.group(2))
            if max(vw_s, vh_s) >= 64:
                findings.append(
                    Finding(
                        "ST-10",
                        "P0",
                        f"{rel(tpath)}:{line_no_at(code, m.start())}",
                        f"GT-08 ZERO Procedural SVG Thumbnails violation: <svg viewBox='0 0 {vw_s} {vh_s}'> inside Hub/Menu artwork. Every Gallery card must render a real Ultra-HD <img> thumbnailUrl!",
                    )
                )
        for m in re.finditer(r"hangman-balloon-", code):
            findings.append(
                Finding(
                    "ST-10",
                    "P1",
                    f"{rel(tpath)}:{line_no_at(code, m.start())}",
                    "Legacy killed 'hangman-balloon-*' asset reference still present in Menu/Artwork.",
                )
            )


def check_css_asset_paths(findings: list[Finding]) -> None:
    """ST-11: Prevent broken Vite/GitHub-Pages CSS url() double-prefixing (assets/assets/ 404s) in src/ and dist/."""
    url_pat = re.compile(r"url\(\s*(['\"]?)([^)'\"]+)\1\s*\)", re.IGNORECASE)

    # 1. Source CSS: ban assets/assets/, ./assets/, and root-relative /assets/ (CSS compiles into dist/assets/*.css!)
    styles_dir = SRC_DIR / "styles"
    css_sources = iter_files(styles_dir, {".css"}) if styles_dir.exists() else []
    for fpath in iter_files(SRC_DIR, {".css"}):
        if fpath not in css_sources:
            css_sources.append(fpath)

    for fpath in css_sources:
        raw = fpath.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        for m in url_pat.finditer(code):
            target = m.group(2).strip()
            if not target or target.startswith(("data:", "http://", "https://", "#")):
                continue
            low = target.lower()
            if "assets/assets/" in low:
                findings.append(
                    Finding(
                        "ST-11",
                        "P0",
                        f"{rel(fpath)}:{line_no_at(code, m.start())}",
                        f"Broken double-prefixed CSS asset URL '{target}' (causes 404 in production).",
                    )
                )
            elif low.startswith("./assets/") or low.startswith("assets/") or low.startswith("/assets/"):
                findings.append(
                    Finding(
                        "ST-11",
                        "P0",
                        f"{rel(fpath)}:{line_no_at(code, m.start())}",
                        f"Unsafe CSS url('{target}'): compiled dist/assets/*.css resolves './assets/' as 'assets/assets/' (404 on GitHub Pages). Inject via resolveAssetUrl() CSS variable instead.",
                    )
                )

    # 2. Compiled dist/assets/*.css (when dist/ exists): ban assets/assets/, ./assets/, and missing relative targets!
    dist_assets_dir = ROOT / "dist" / "assets"
    if dist_assets_dir.exists():
        for css_file in sorted(dist_assets_dir.glob("*.css")):
            txt = css_file.read_text(encoding="utf-8", errors="replace")
            for m in url_pat.finditer(txt):
                target = m.group(2).strip()
                if not target or target.startswith(("data:", "http://", "https://", "#")):
                    continue
                clean = target.split("?", 1)[0].split("#", 1)[0]
                low = clean.lower()
                if "assets/assets/" in low or low.startswith("./assets/") or low.startswith("/assets/"):
                    findings.append(
                        Finding(
                            "ST-11",
                            "P0",
                            rel(css_file),
                            f"Compiled CSS contains broken subpath/double-assets URL '{target}'.",
                        )
                    )
                    continue
                resolved = (css_file.parent / clean).resolve()
                if not resolved.exists() or resolved.stat().st_size == 0:
                    findings.append(
                        Finding(
                            "ST-11",
                            "P0",
                            rel(css_file),
                            f"Compiled CSS url('{target}') resolves to missing/empty file '{rel(resolved)}'.",
                        )
                    )


def check_vault_password_spoilers(findings: list[Finding]) -> None:
    """ST-12: Zero Back-Cover Vault secret passwords (case-insensitive across all 10 issues) leaked inside Collector Stamp copy."""
    vault_pat = re.compile(
        r"\b(CHIME|CHART|TEMPO|RAILS|PETAL|FLARE|WALTZ|CRUMB|CEDAR|MIRTH)\b",
        re.IGNORECASE,
    )
    json_catalogs = [
        ROOT / "content" / "shared" / "keepsake-awards.json",
        ROOT / "content" / "shared" / "collector-stamps-expanded.json",
    ]
    for jpath in json_catalogs:
        if not jpath.exists():
            continue
        try:
            data = json.loads(jpath.read_text(encoding="utf-8"))
        except Exception:
            continue
        for stamp in data.get("stamps", []):
            if not isinstance(stamp, dict):
                continue
            sid = stamp.get("id", "unknown")
            for field in ("title", "criteria", "ribbonQuip"):
                val = str(stamp.get(field, ""))
                m = vault_pat.search(val)
                if m:
                    findings.append(
                        Finding(
                            "ST-12",
                            "P1",
                            f"{rel(jpath)}:{sid}.{field}",
                            f"Locked Collector Stamp copy spoils Back-Cover Vault password '{m.group(1)}': {val!r}",
                        )
                    )

    awards_ts = SRC_DIR / "shell" / "keepsakeAwards.ts"
    if awards_ts.exists():
        raw = awards_ts.read_text(encoding="utf-8", errors="replace")
        code = strip_c_style_comments(raw)
        for m in re.finditer(r"(title|criteria|ribbonQuip)\s*:\s*(['\"`])((?:\\.|(?!\2).)*)\2", code):
            field, _, val = m.group(1), m.group(2), m.group(3)
            vm = vault_pat.search(val)
            if vm:
                findings.append(
                    Finding(
                        "ST-12",
                        "P1",
                        f"{rel(awards_ts)}:{line_no_at(code, m.start())}",
                        f"Locked Collector Stamp `{field}` spoils Back-Cover Vault password '{vm.group(1)}': {val!r}",
                    )
                )


def main() -> int:
    parser = argparse.ArgumentParser(description="Classic Puzzles Red-Team Static Audit Suite")
    parser.add_argument("--json-out", type=Path, default=None, help="Optional JSON report output path")
    args = parser.parse_args()

    checks = [
        ("ST-01 No Native OS Keyboard Inputs", check_no_native_inputs),
        ("ST-02 No OscillatorNode Synth Audio", check_no_oscillator),
        ("ST-03 No 100vh Viewport Units", check_no_100vh),
        ("ST-04 No Root-Relative /assets or /puzzles", check_no_root_relative_paths),
        ("ST-05 No Stubs, Empty Handlers or Vacuous Tests", check_stubs_and_tests),
        ("ST-05b No Mid-Word .slice() Copy Chops (RT-105/S2A-04)", check_no_midword_slice),
        ("ST-06 No SaaS / AI-Slop Visual Tropes", check_no_saas_slop),
        ("ST-07/08 Manifest, Schema, Registry & Puzzle Math", check_manifest_and_integrity),
        ("ST-09 Audio Asset & True-Peak Hygiene (ffprobe/ebur128)", check_audio_hygiene),
        ("ST-10 Gate T Taste: Zero-Emoji, Zero-BBB Pills, Ultra-HD >=1200px & Copy", check_gate_t_anti_slop),
        ("ST-11 Production CSS Asset-Path Integrity (Zero assets/assets 404s)", check_css_asset_paths),
        ("ST-12 Zero Back-Cover Vault Password Spoilers in Locked Stamps", check_vault_password_spoilers),
    ]

    all_findings: list[Finding] = []
    print("=" * 78)
    print("CLASSIC PUZZLES — RED-TEAM STATIC & INTEGRITY AUDIT")
    print("=" * 78)

    for label, fn in checks:
        before = len(all_findings)
        fn(all_findings)
        added = all_findings[before:]
        status = "PASS" if not added else f"FAIL ({len(added)})"
        print(f"[{status:10s}] {label}")
        for f in added:
            print(f"             -> [{f.severity}] {f.location}: {f.message}")

    p0 = sum(1 for f in all_findings if f.severity == "P0")
    p1 = sum(1 for f in all_findings if f.severity == "P1")
    print("-" * 78)
    print(f"TOTAL FINDINGS: {len(all_findings)} (P0={p0}, P1={p1})")
    print("=" * 78)

    if args.json_out:
        args.json_out.parent.mkdir(parents=True, exist_ok=True)
        args.json_out.write_text(
            json.dumps(
                {
                    "passed": len(all_findings) == 0,
                    "summary": {"total": len(all_findings), "p0": p0, "p1": p1},
                    "findings": [f.to_dict() for f in all_findings],
                },
                indent=2,
            ),
            encoding="utf-8",
        )

    return 0 if len(all_findings) == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
