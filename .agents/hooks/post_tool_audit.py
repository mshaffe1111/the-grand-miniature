"""PostToolUse hook: tracks per-agent code edits, verification commands, and error streaks."""
from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

from _common import LOCAL_STATE_DIR, emit, load_hook_state, read_payload, save_hook_state

SOURCE_EXTENSIONS = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".css", ".html"}
VERIFY_CMD_PATTERN = re.compile(
    r"\b(?:npm\.cmd|npx\.cmd|vitest|tsc|pytest|python|playwright|node|eslint|vite)\b",
    re.IGNORECASE,
)


def append_audit(entry: dict) -> None:
    try:
        LOCAL_STATE_DIR.mkdir(parents=True, exist_ok=True)
        audit_path = LOCAL_STATE_DIR / "audit_trail.jsonl"
        with audit_path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except Exception:
        pass


def main() -> None:
    payload = read_payload()
    tool_call = payload.get("toolCall")
    if not isinstance(tool_call, dict):
        emit({})
        return

    tool_name = str(tool_call.get("name") or "")
    args = tool_call.get("args") if isinstance(tool_call.get("args"), dict) else {}
    error_str = str(payload.get("error") or "").strip()
    conv_id = str(payload.get("conversationId") or "default")

    state = load_hook_state(payload)
    conv_state = state.get(conv_id, {})

    now_iso = datetime.now(timezone.utc).isoformat()

    if tool_name in ("write_file", "edit_file") and not error_str:
        path_str = str(args.get("Path") or "")
        norm = path_str.replace("\\", "/").lower()
        if "/.agents/" not in norm and Path(path_str).suffix.lower() in SOURCE_EXTENSIONS:
            conv_state["dirtyCodeEdits"] = True
            conv_state["verifiedAfterLastEdit"] = False
            edited = list(conv_state.get("editedFiles") or [])
            if path_str not in edited:
                edited.append(path_str)
            conv_state["editedFiles"] = edited[-20:]
            append_audit(
                {
                    "ts": now_iso,
                    "conversationId": conv_id,
                    "tool": tool_name,
                    "path": path_str,
                }
            )

    elif tool_name == "run_command":
        cmd = str(args.get("CommandLine") or "")
        if error_str:
            conv_state["consecutiveCommandErrors"] = int(
                conv_state.get("consecutiveCommandErrors") or 0
            ) + 1
            conv_state["circuitBreakerWarned"] = False
        else:
            conv_state["consecutiveCommandErrors"] = 0
            conv_state["circuitBreakerWarned"] = False
            if VERIFY_CMD_PATTERN.search(cmd):
                conv_state["verifiedAfterLastEdit"] = True
                conv_state["lastVerificationCmd"] = cmd[:160]
        append_audit(
            {
                "ts": now_iso,
                "conversationId": conv_id,
                "tool": "run_command",
                "cmd": cmd[:160],
                "ok": not bool(error_str),
            }
        )

    state[conv_id] = conv_state
    save_hook_state(payload, state)
    emit({})


if __name__ == "__main__":
    main()
