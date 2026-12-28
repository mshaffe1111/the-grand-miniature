"""Shared utilities for Classic Puzzles Antigravity lifecycle hooks."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

AGENTS_DIR = Path(__file__).resolve().parent.parent
WORKSPACE_ROOT = AGENTS_DIR.parent
AGENT_CARD_PATH = AGENTS_DIR / "AGENT_CARD.md"
LEDGER_PATH = AGENTS_DIR / "FEATURE_LEDGER.json"
CONTINUOUS_MODE_PATH = AGENTS_DIR / "CONTINUOUS_MODE.json"
TEAM_ROSTER_PATH = AGENTS_DIR / "TEAM_ROSTER.json"
LOCAL_STATE_DIR = AGENTS_DIR / "state"


def read_payload() -> dict[str, Any]:
    raw = sys.stdin.read().strip()
    if not raw:
        return {}
    try:
        data = json.loads(raw)
        return data if isinstance(data, dict) else {}
    except json.JSONDecodeError:
        return {}


def emit(obj: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(obj, ensure_ascii=False))
    sys.stdout.flush()


def load_json_file(path: Path, default: dict[str, Any]) -> dict[str, Any]:
    try:
        if path.exists():
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
    except Exception:
        pass
    return dict(default)


def load_agent_card() -> str:
    try:
        if AGENT_CARD_PATH.exists():
            return AGENT_CARD_PATH.read_text(encoding="utf-8").strip()
    except Exception:
        pass
    return (
        "# CLASSIC PUZZLES PROJECT LEADER\n"
        "- Mobile Portrait First -> Landscape -> PC. Zero AI slop, zero stubs, zero self-grading."
    )


def get_continuous_config() -> dict[str, Any]:
    return load_json_file(
        CONTINUOUS_MODE_PATH,
        {
            "enabled": False,
            "mode": "planning",
            "leaderConversationId": "",
            "activeMilestone": "",
            "maxAutoContinuationsPerTurn": 8,
            "stopRequestedByLeader": False,
        },
    )


def get_ledger() -> dict[str, Any]:
    return load_json_file(LEDGER_PATH, {"milestones": []})


def summarize_active_milestone(active_id: str) -> tuple[str, list[dict[str, Any]], int]:
    ledger = get_ledger()
    milestones = ledger.get("milestones", [])
    target = None
    for ms in milestones:
        if ms.get("id") == active_id:
            target = ms
            break
    if target is None and milestones:
        for ms in milestones:
            items = ms.get("items", [])
            if any(not item.get("passing", False) for item in items):
                target = ms
                break
        if target is None:
            target = milestones[-1]
    if target is None:
        return ("Unconfigured Milestone", [], 0)
    items = target.get("items", [])
    failing = [i for i in items if not i.get("passing", False)]
    return (str(target.get("title", target.get("id", "Unknown"))), failing, len(items))


def get_state_path(payload: dict[str, Any]) -> Path:
    art_dir = payload.get("artifactDirectoryPath")
    if isinstance(art_dir, str) and art_dir.strip():
        base = Path(art_dir) / "scratch"
    else:
        base = LOCAL_STATE_DIR
    base.mkdir(parents=True, exist_ok=True)
    return base / ".classic_puzzles_hook_state.json"


def load_hook_state(payload: dict[str, Any]) -> dict[str, Any]:
    return load_json_file(get_state_path(payload), {})


def save_hook_state(payload: dict[str, Any], state: dict[str, Any]) -> None:
    path = get_state_path(payload)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(state, indent=2), encoding="utf-8")


def get_team_roster() -> dict[str, Any]:
    return load_json_file(TEAM_ROSTER_PATH, {"members": []})


def find_member_by_conversation(conv_id: str) -> dict[str, Any] | None:
    if not conv_id:
        return None
    roster = get_team_roster()
    for member in roster.get("members", []):
        if str(member.get("conversationId") or "").strip() == conv_id:
            return member
    return None


def load_card_for_conversation(payload: dict[str, Any], cfg: dict[str, Any]) -> tuple[str, dict[str, Any] | None]:
    if is_leader(payload, cfg):
        return (load_agent_card(), None)
    conv_id = str(payload.get("conversationId") or "").strip()
    member = find_member_by_conversation(conv_id)
    if member:
        rel_card = str(member.get("cardPath") or "").strip()
        if rel_card:
            card_file = WORKSPACE_ROOT / rel_card
            try:
                if card_file.exists():
                    return (card_file.read_text(encoding="utf-8").strip(), member)
            except Exception:
                pass
    return (load_agent_card(), member)


def is_leader(payload: dict[str, Any], cfg: dict[str, Any]) -> bool:
    leader_id = str(cfg.get("leaderConversationId") or "").strip()
    conv_id = str(payload.get("conversationId") or "").strip()
    if not leader_id:
        return True
    return conv_id == leader_id
