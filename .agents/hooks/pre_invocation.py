"""PreInvocation hook: detects context compression and long-trajectory drift to re-pin the role's Agent Card."""
from __future__ import annotations

from _common import (
    emit,
    get_continuous_config,
    is_leader,
    load_card_for_conversation,
    load_hook_state,
    read_payload,
    save_hook_state,
    summarize_active_milestone,
)

DRIFT_STEP_INTERVAL = 25


def main() -> None:
    payload = read_payload()
    conv_id = str(payload.get("conversationId") or "default")
    invocation_num = int(payload.get("invocationNum") or 0)
    initial_steps = int(payload.get("initialNumSteps") or 0)

    state = load_hook_state(payload)
    conv_state = state.get(conv_id, {})
    last_steps = int(conv_state.get("lastSeenSteps") or 0)
    last_bucket = int(conv_state.get("lastAnchorBucket") or 0)
    consecutive_errors = int(conv_state.get("consecutiveCommandErrors") or 0)

    cfg = get_continuous_config()
    card, member = load_card_for_conversation(payload, cfg)
    title, failing, total = summarize_active_milestone(str(cfg.get("activeMilestone") or ""))
    remaining = ", ".join(item.get("id", "?") for item in failing) if failing else "ALL PASSING"

    inject_message: str | None = None

    # 1. Detect context compression / rewind (trajectory step count dropped).
    if last_steps > 5 and initial_steps < last_steps:
        if is_leader(payload, cfg):
            header = (
                "[POST-COMPRESSION RECOVERY TRIGGERED — PROJECT MANAGER]\n"
                "Context was just compressed or reset. Re-read .agents/FEATURE_LEDGER.json, "
                ".agents/TEAM_ROSTER.json, .agents/PROGRESS.md, and .agents/CONTINUOUS_MODE.json.\n"
                f"- Active Milestone: {title} ({total - len(failing)}/{total} verified)\n"
                f"- Unverified Items: {remaining}\n\n"
            )
            inject_message = header + card
        elif member is not None:
            role_name = str(member.get("role") or member.get("id") or "Specialist")
            assignment = str(member.get("currentAssignment") or "Check with PM")
            inject_message = (
                f"[POST-COMPRESSION RECOVERY TRIGGERED — {role_name}]\n"
                f"- Active Milestone: {title} | Current Assignment: {assignment}\n"
                f"- Boundary Fence: {member.get('fence', 'Follow PM brief')}\n\n"
                f"{card}"
            )
        conv_state["lastAnchorBucket"] = initial_steps // DRIFT_STEP_INTERVAL
    # 2. 3-Strike Circuit Breaker reminder if repeated command failures occurred.
    elif consecutive_errors >= 3 and not conv_state.get("circuitBreakerWarned"):
        inject_message = (
            "[3-STRIKE CIRCUIT BREAKER]\n"
            f"You hit {consecutive_errors} consecutive command failures. Stop repeating the same fix: "
            "diagnose the root cause, inspect exact stderr, or pivot architecture before retrying."
        )
        conv_state["circuitBreakerWarned"] = True
    # 3. Periodic anti-drift re-anchor every DRIFT_STEP_INTERVAL steps (debounced per bucket).
    else:
        current_bucket = initial_steps // DRIFT_STEP_INTERVAL
        if current_bucket > last_bucket and current_bucket > 0:
            if is_leader(payload, cfg):
                inject_message = (
                    f"[PROJECT MANAGER ANTI-DRIFT ANCHOR — STEP {initial_steps}]\n"
                    f"- Priority: 1. Mobile Portrait (390x844/360x660) -> 2. Landscape (844x390) -> 3. PC.\n"
                    f"- Active Milestone: {title} | Remaining: {remaining}\n"
                    "- TASTE LAW: ONE unified fun bespoke world. ZERO stock art, ZERO bubbles/blocks/blotches, ULTRA-HD art, Screenshot Test mandatory."
                )
            elif member is not None:
                role_name = str(member.get("role") or member.get("id") or "Specialist")
                inject_message = (
                    f"[{role_name} ANTI-DRIFT ANCHOR — STEP {initial_steps}]\n"
                    f"- Fence: {member.get('fence', '')} | Assignment: {member.get('currentAssignment', '')}\n"
                    "- TASTE LAW (.agents/skills/studio-taste-training/SKILL.md): ZERO stock art, ZERO bubbles/blocks/blotches, ULTRA-HD craft, Screenshot Test mandatory."
                )
            conv_state["lastAnchorBucket"] = current_bucket
        elif invocation_num == 0 and not conv_state.get("sessionAnchored"):
            if is_leader(payload, cfg) or member is not None:
                inject_message = (
                    f"[AGENT CARD ANCHOR]\n"
                    f"- Active Milestone: {title} ({total - len(failing)}/{total} verified)\n\n"
                    f"{card}"
                )
            conv_state["sessionAnchored"] = True

    conv_state["lastSeenSteps"] = initial_steps
    state[conv_id] = conv_state
    save_hook_state(payload, state)

    if inject_message:
        emit(
            {
                "injectSteps": [
                    {
                        "systemMessage": {
                            "systemMessage": inject_message,
                        }
                    }
                ],
                "terminationBehavior": "",
            }
        )
    else:
        emit({})


if __name__ == "__main__":
    main()
