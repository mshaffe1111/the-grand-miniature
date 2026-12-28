"""Stop hook: enforces continuous execution for Project Leader and verification gate for subagents."""
from __future__ import annotations

from pathlib import Path

from _common import (
    emit,
    get_continuous_config,
    get_team_roster,
    is_leader,
    load_hook_state,
    read_payload,
    summarize_active_milestone,
)


def allow_stop() -> None:
    emit({"decision": "allow"})


def continue_work(reason: str) -> None:
    emit({"decision": "continue", "reason": reason})


def main() -> None:
    payload = read_payload()
    term_reason = str(payload.get("terminationReason") or "")
    execution_num = int(payload.get("executionNum") or 0)
    continuation_active = bool(payload.get("continuationActive", False))

    # Never trap errors, user cancellations, or hard limits.
    if term_reason and term_reason != "NO_TOOL_CALL":
        allow_stop()
        return

    cfg = get_continuous_config()
    conv_id = str(payload.get("conversationId") or "default")
    state = load_hook_state(payload)
    conv_state = state.get(conv_id, {})

    # Supervised specialist agent: block stopping once if source files were edited with zero verification.
    if not is_leader(payload, cfg):
        if (
            conv_state.get("dirtyCodeEdits")
            and not conv_state.get("verifiedAfterLastEdit")
            and not continuation_active
        ):
            files = ", ".join(Path(p).name for p in (conv_state.get("editedFiles") or [])[-5:])
            continue_work(
                f"SUPERVISED AGENT VERIFICATION GATE: You modified code ({files}) without running "
                "a passing verification command afterward. Run typecheck/tests/build now and include "
                "raw command output before reporting back to the Project Leader."
            )
            return
        allow_stop()
        return

    # Project Leader continuous-mode enforcement.
    if not cfg.get("enabled") or cfg.get("stopRequestedByLeader"):
        allow_stop()
        return

    max_cont = int(cfg.get("maxAutoContinuationsPerTurn") or 8)
    if execution_num >= max_cont:
        allow_stop()
        return

    # ZERO-IDLE TEAM GUARD: Only yield when ALL managed specialists are actively executing.
    # If ANY specialist is sitting idle while milestone items remain unverified, block stop and force PM dispatch!
    roster = get_team_roster()
    members = roster.get("members", [])
    idle_workers = [
        m.get("id") for m in members if not str(m.get("status") or "").startswith("active_")
    ]
    active_workers = [
        m.get("id") for m in members if str(m.get("status") or "").startswith("active_")
    ]
    title, failing, total = summarize_active_milestone(str(cfg.get("activeMilestone") or ""))

    if failing and idle_workers:
        idle_list = ", ".join(str(w) for w in idle_workers)
        continue_work(
            f"ZERO-IDLE TEAM GUARD ({execution_num + 1}/{max_cont}): {len(idle_workers)} specialist(s) "
            f"are sitting IDLE ({idle_list}) while '{title}' has {len(failing)}/{total} unverified items! "
            "NEVER leave team members idle—immediately assign high-value next-sprint or quality-polish work "
            "to every idle specialist before yielding."
        )
        return

    if active_workers and not idle_workers:
        allow_stop()
        return
    if failing:
        ids = ", ".join(item.get("id", "?") for item in failing)
        continue_work(
            f"CONTINUOUS MODE ACTIVE ({execution_num + 1}/{max_cont}): Milestone '{title}' still has "
            f"{len(failing)}/{total} unverified item(s) in .agents/FEATURE_LEDGER.json ({ids}). "
            "Do NOT stop early—audit results, fix gaps, or dispatch the next specialist now. "
            "Only pause by setting stopRequestedByLeader=true in .agents/CONTINUOUS_MODE.json "
            "if genuinely blocked on a human decision."
        )
        return

    allow_stop()


if __name__ == "__main__":
    main()
