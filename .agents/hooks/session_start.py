"""SessionStart hook: pins role-specific Agent Card (PM or registered specialist) and live ledger state."""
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


def main() -> None:
    payload = read_payload()
    cfg = get_continuous_config()
    card, member = load_card_for_conversation(payload, cfg)
    title, failing, total = summarize_active_milestone(str(cfg.get("activeMilestone") or ""))
    remaining = ", ".join(item.get("id", "?") for item in failing) if failing else "ALL PASSING"

    conv_id = str(payload.get("conversationId") or "default")
    state = load_hook_state(payload)
    conv_state = state.get(conv_id, {})
    conv_state["sessionAnchored"] = True
    state[conv_id] = conv_state
    save_hook_state(payload, state)

    if is_leader(payload, cfg):
        role_banner = (
            f"[PROJECT MANAGER SESSION ANCHOR]\n"
            f"- Continuous Mode: {'ENABLED' if cfg.get('enabled') else 'PAUSED (' + str(cfg.get('mode', 'planning')) + ')'}\n"
            f"- Active Milestone: {title} ({total - len(failing)}/{total} verified)\n"
            f"- Unverified Items: {remaining}\n"
            f"- First Step: Check .agents/FEATURE_LEDGER.json, .agents/TEAM_ROSTER.json & .agents/PROGRESS.md.\n\n"
            f"{card}"
        )
    elif member is not None:
        role_name = str(member.get("role") or member.get("id") or "Specialist")
        assignment = str(member.get("currentAssignment") or "Stand by for PM brief")
        role_banner = (
            f"[REGISTERED TEAM MEMBER SESSION ANCHOR — {role_name}]\n"
            f"- Active Milestone: {title}\n"
            f"- Current Assignment: {assignment}\n"
            f"- Boundary Fence: {member.get('fence', 'Follow PM brief')}\n\n"
            f"{card}"
        )
    else:
        role_banner = (
            f"[CLASSIC PUZZLES WORKSPACE STANDARDS]\n"
            f"- Active Milestone: {title}\n"
            f"- Viewport Priority: 1. Mobile Portrait (390x844/360x660) -> 2. Mobile Landscape (844x390) -> 3. PC (1280x800).\n"
            f"- For New Internal Team Members: Check in via send_message to Project Manager (052004dc-021a-457f-a2f1-f01b10f0b1f6) to receive your Agent Card & brief.\n"
            f"- For Independent External Testers: Remain 100% code-blind and report directly to the User (send raw objective findings to PM)."
        )

    emit(
        {
            "injectSteps": [
                {
                    "systemMessage": {
                        "systemMessage": role_banner,
                    }
                }
            ]
        }
    )


if __name__ == "__main__":
    main()
