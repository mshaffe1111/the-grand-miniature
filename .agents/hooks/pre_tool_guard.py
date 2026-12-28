"""PreToolUse hook: blocks lazy stubs, skipped tests, unverified ledger flips, and shortcut commands."""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from _common import (
    WORKSPACE_ROOT,
    emit,
    find_member_by_conversation,
    get_continuous_config,
    is_leader,
    read_payload,
)

CODE_EXTENSIONS = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py"}

FORBIDDEN_STUB_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(?:it|test|describe)\.skip\s*\("), "Skipped test (*.skip) is forbidden."),
    (re.compile(r"\b(?:xit|xdescribe|xtest)\s*\("), "Disabled test (xit/xdescribe) is forbidden."),
    (re.compile(r"@(?:pytest\.mark\.skip|unittest\.skip)\b"), "Skipped Python test is forbidden."),
    (re.compile(r"TODO\s*:\s*implement\b", re.IGNORECASE), "Unimplemented 'TODO: implement' stub is forbidden."),
    (re.compile(r"FIXME\s*:\s*stub\b", re.IGNORECASE), "Placeholder 'FIXME: stub' is forbidden."),
    (re.compile(r"\braise\s+NotImplementedError\b"), "NotImplementedError placeholder stub is forbidden."),
    (
        re.compile(r"""throw\s+new\s+Error\s*\(\s*['"]not\s+implemented['"]\s*\)""", re.IGNORECASE),
        "Throw 'not implemented' stub is forbidden.",
    ),
]

FORBIDDEN_CMD_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"--no-verify\b"), "Git/hook bypass (--no-verify) is forbidden."),
    (re.compile(r"--passWithNoTests\b"), "Bypassing empty test suites (--passWithNoTests) is forbidden."),
    (re.compile(r"\bSKIP_TESTS\s*=\s*1\b"), "Skipping tests (SKIP_TESTS=1) is forbidden."),
    (re.compile(r"\bgit\s+push\b[^\n]*\s(?:--force|-f)\b"), "Force-pushing git history is forbidden."),
]

# Detect bare `npm ` or `npx ` at command start or after `;` / `|` without `.cmd`.
BARE_NPM_PATTERN = re.compile(r"(?:^|[;|]\s*)(npm|npx)(?!\.cmd\b)\s+", re.IGNORECASE)


def deny(reason: str) -> None:
    emit({"decision": "deny", "reason": reason})


def allow() -> None:
    emit({"decision": "allow"})


def is_hook_or_doc_path(path_str: str) -> bool:
    norm = path_str.replace("\\", "/").lower()
    if "/.agents/" in norm or norm.endswith("/.agents"):
        return True
    return False


def collect_written_chunks(tool_name: str, args: dict[str, Any]) -> list[str]:
    chunks: list[str] = []
    if tool_name == "write_file":
        content = args.get("Content")
        if isinstance(content, str):
            chunks.append(content)
    elif tool_name == "edit_file":
        rep = args.get("Replacement")
        if isinstance(rep, str):
            chunks.append(rep)
        edits = args.get("Edits")
        if isinstance(edits, list):
            for edit in edits:
                if isinstance(edit, dict) and isinstance(edit.get("Replacement"), str):
                    chunks.append(edit["Replacement"])
    return chunks


def check_ledger_integrity(tool_name: str, args: dict[str, Any]) -> str | None:
    if tool_name == "write_file":
        content = args.get("Content")
        if not isinstance(content, str):
            return None
        try:
            data = json.loads(content)
        except json.JSONDecodeError as exc:
            return f"FEATURE_LEDGER.json must be valid JSON: {exc}"
        for ms in data.get("milestones", []):
            for item in ms.get("items", []):
                if item.get("passing") is True:
                    ev = str(item.get("evidence") or "").strip()
                    if len(ev) < 12:
                        return (
                            f"ANTI-CHECKBOX GUARD: Item '{item.get('id')}' cannot be marked "
                            "passing=true without concrete proof (>=12 chars) in 'evidence'."
                        )
    elif tool_name == "edit_file":
        for chunk in collect_written_chunks(tool_name, args):
            if '"passing": true' in chunk and '"evidence": ""' in chunk:
                return (
                    "ANTI-CHECKBOX GUARD: Cannot flip passing=true while leaving evidence empty."
                )
    return None


def main() -> None:
    payload = read_payload()
    tool_call = payload.get("toolCall")
    if not isinstance(tool_call, dict):
        allow()
        return

    tool_name = str(tool_call.get("name") or "")
    args = tool_call.get("args")
    if not isinstance(args, dict):
        allow()
        return

    if tool_name in ("write_file", "edit_file"):
        path_str = str(args.get("Path") or "")

        # Enforce role file-ownership fence for registered team members (PM exempt).
        cfg = get_continuous_config()
        if not is_leader(payload, cfg):
            conv_id = str(payload.get("conversationId") or "").strip()
            member = find_member_by_conversation(conv_id)
            if member:
                forbidden = member.get("forbiddenWritePrefixes") or []
                try:
                    rel = Path(path_str).resolve().relative_to(WORKSPACE_ROOT.resolve()).as_posix()
                except Exception:
                    rel = path_str.replace("\\", "/").lstrip("/")
                for prefix in forbidden:
                    if rel.lower().startswith(str(prefix).lower()):
                        deny(
                            f"ROLE FENCE GUARD ({member.get('role')}): You are fenced off from "
                            f"writing inside '{prefix}' (tried '{rel}'). Stay in your owned boundary "
                            "or report to the Project Manager."
                        )
                        return

        if path_str.replace("\\", "/").endswith(".agents/FEATURE_LEDGER.json"):
            err = check_ledger_integrity(tool_name, args)
            if err:
                deny(err)
                return
            allow()
            return

        if not is_hook_or_doc_path(path_str) and Path(path_str).suffix.lower() in CODE_EXTENSIONS:
            for chunk in collect_written_chunks(tool_name, args):
                for pattern, message in FORBIDDEN_STUB_PATTERNS:
                    if pattern.search(chunk):
                        deny(f"ANTI-SHORTCUT GUARD ({Path(path_str).name}): {message}")
                        return
        allow()
        return

    if tool_name == "run_command":
        cmd = str(args.get("CommandLine") or "")
        for pattern, message in FORBIDDEN_CMD_PATTERNS:
            if pattern.search(cmd):
                deny(f"ANTI-SHORTCUT GUARD: {message}")
                return
        match = BARE_NPM_PATTERN.search(cmd)
        if match:
            tool_cmd = match.group(1).lower()
            deny(
                f"WINDOWS POWERSHELL GUARD: '{tool_cmd}.ps1' is blocked by ExecutionPolicy on this PC. "
                f"Use '{tool_cmd}.cmd' instead."
            )
            return

    allow()


if __name__ == "__main__":
    main()
