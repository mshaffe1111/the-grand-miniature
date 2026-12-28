"""PM live watchdog: prints exact last activity timestamp & call counts for every managed specialist."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

AGENTS_DIR = Path(__file__).resolve().parent.parent
ROSTER_PATH = AGENTS_DIR / "TEAM_ROSTER.json"
AUDIT_PATH = AGENTS_DIR / "state" / "audit_trail.jsonl"


def main() -> None:
    roster = json.loads(ROSTER_PATH.read_text(encoding="utf-8"))
    members = roster.get("members", [])
    last_by_id: dict[str, dict] = {}
    counts: dict[str, int] = {}

    if AUDIT_PATH.exists():
        for line in AUDIT_PATH.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                ev = json.loads(line)
            except json.JSONDecodeError:
                continue
            cid = str(ev.get("conversationId") or "")
            counts[cid] = counts.get(cid, 0) + 1
            last_by_id[cid] = ev

    now = datetime.now(timezone.utc)
    print(f"=== PM TEAM WATCHDOG ({now.strftime('%H:%M:%S UTC')}) ===")
    for m in members:
        cid = str(m.get("conversationId") or "")
        role = str(m.get("role") or m.get("id"))
        status = str(m.get("status") or "unknown")
        ev = last_by_id.get(cid)
        if ev:
            ts_str = str(ev.get("ts") or "")
            try:
                dt = datetime.fromisoformat(ts_str)
                age_s = int((now - dt).total_seconds())
                age_lbl = f"{age_s}s ago"
            except Exception:
                age_lbl = ts_str
            detail = f"{ev.get('tool')} {str(ev.get('path') or ev.get('cmd') or '')[:55]}"
        else:
            age_lbl = "no-file-or-cmd-logged"
            detail = "-"
        print(
            f"- {role[:38]:38s} | {status:16s} | calls={counts.get(cid, 0):3d} | {age_lbl:10s} | {detail}"
        )


if __name__ == "__main__":
    main()
