"""Automated contract test suite for all 5 Classic Puzzles lifecycle hooks."""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

HOOKS_DIR = Path(__file__).resolve().parent
AGENTS_DIR = HOOKS_DIR.parent


def run_hook(script_name: str, payload: dict) -> dict:
    proc = subprocess.run(
        [sys.executable, str(HOOKS_DIR / script_name)],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
        cwd=str(AGENTS_DIR),
        check=True,
    )
    assert proc.stderr.strip() == "", f"{script_name} emitted stderr: {proc.stderr}"
    return json.loads(proc.stdout)


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        base_leader = {
            "conversationId": "052004dc-021a-457f-a2f1-f01b10f0b1f6",
            "artifactDirectoryPath": tmp,
            "cwd": str(AGENTS_DIR.parent),
        }
        base_worker = {
            "conversationId": "worker-subagent-001",
            "artifactDirectoryPath": tmp,
            "cwd": str(AGENTS_DIR.parent),
        }
        base_registered = {
            "conversationId": "5403972e-35b6-48bb-bd01-724918a7dd88",
            "artifactDirectoryPath": tmp,
            "cwd": str(AGENTS_DIR.parent),
        }

        # 1. SessionStart (Leader + Registered Member + Unregistered/External)
        out = run_hook("session_start.py", base_leader)
        assert "injectSteps" in out and len(out["injectSteps"]) == 1
        assert "PROJECT MANAGER SESSION ANCHOR" in out["injectSteps"][0]["systemMessage"]["systemMessage"]

        out_reg = run_hook("session_start.py", base_registered)
        reg_msg = out_reg["injectSteps"][0]["systemMessage"]["systemMessage"]
        assert "REGISTERED TEAM MEMBER SESSION ANCHOR" in reg_msg and "PUZZLE WRITER DIRECTOR" in reg_msg

        out_w = run_hook("session_start.py", base_worker)
        assert "CLASSIC PUZZLES WORKSPACE STANDARDS" in out_w["injectSteps"][0]["systemMessage"]["systemMessage"]

        # 1b. Role Fence Enforcement (Puzzle Writer Director blocked from src/, allowed in docs/creative/)
        out_fence_deny = run_hook(
            "pre_tool_guard.py",
            {
                **base_registered,
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": str(AGENTS_DIR.parent / "src" / "hack.ts"), "Content": "export const x = 1;"},
                },
            },
        )
        assert out_fence_deny["decision"] == "deny" and "ROLE FENCE GUARD" in out_fence_deny["reason"]

        out_fence_ok = run_hook(
            "pre_tool_guard.py",
            {
                **base_registered,
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": str(AGENTS_DIR.parent / "docs" / "creative" / "pitch.md"), "Content": "# Pitch"},
                },
            },
        )
        assert out_fence_ok["decision"] == "allow"

        # 2. PreInvocation (normal -> no spam; step drop -> compression recovery; step 25 -> drift anchor)
        out = run_hook("pre_invocation.py", {**base_leader, "invocationNum": 1, "initialNumSteps": 10})
        assert out == {}, f"Expected debounced empty output, got {out}"

        out = run_hook("pre_invocation.py", {**base_leader, "invocationNum": 0, "initialNumSteps": 3})
        assert "POST-COMPRESSION RECOVERY TRIGGERED" in out["injectSteps"][0]["systemMessage"]["systemMessage"]
        assert out["terminationBehavior"] == ""

        out = run_hook("pre_invocation.py", {**base_leader, "invocationNum": 0, "initialNumSteps": 26})
        assert "ANTI-DRIFT ANCHOR" in out["injectSteps"][0]["systemMessage"]["systemMessage"]

        # 3. PreToolUse (blocks skipped tests, TODO stubs, empty-evidence ledger flip, --no-verify, bare npm)
        out = run_hook(
            "pre_tool_guard.py",
            {
                **base_worker,
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": "src/puzzle.test.ts", "Content": "it.skip('broken', () => {})"},
                },
            },
        )
        assert out["decision"] == "deny"

        out = run_hook(
            "pre_tool_guard.py",
            {
                **base_worker,
                "toolCall": {
                    "name": "write_file",
                    "args": {"Path": "src/solver.ts", "Content": "// TODO: implement\nexport const x = 1;"},
                },
            },
        )
        assert out["decision"] == "deny"

        out = run_hook(
            "pre_tool_guard.py",
            {
                **base_worker,
                "toolCall": {
                    "name": "write_file",
                    "args": {
                        "Path": "c:/repo/.agents/FEATURE_LEDGER.json",
                        "Content": json.dumps(
                            {"milestones": [{"id": "m1", "items": [{"id": "i1", "passing": True, "evidence": ""}]}]}
                        ),
                    },
                },
            },
        )
        assert out["decision"] == "deny"

        out = run_hook(
            "pre_tool_guard.py",
            {
                **base_worker,
                "toolCall": {"name": "run_command", "args": {"CommandLine": "npm run build"}},
            },
        )
        assert out["decision"] == "deny" and "npm.cmd" in out["reason"]

        out = run_hook(
            "pre_tool_guard.py",
            {
                **base_worker,
                "toolCall": {"name": "run_command", "args": {"CommandLine": "npm.cmd run build"}},
            },
        )
        assert out["decision"] == "allow"

        # 4. PostToolUse + Stop gate for supervised worker (edit without verify -> continue; then verify -> allow)
        out = run_hook(
            "post_tool_audit.py",
            {
                **base_worker,
                "toolCall": {"name": "write_file", "args": {"Path": "src/crossword.ts", "Content": "export const a = 1;"}},
            },
        )
        assert out == {}

        out = run_hook(
            "stop_gate.py",
            {**base_worker, "terminationReason": "NO_TOOL_CALL", "executionNum": 0, "continuationActive": False},
        )
        assert out["decision"] == "continue" and "VERIFICATION GATE" in out["reason"]

        out = run_hook(
            "post_tool_audit.py",
            {
                **base_worker,
                "toolCall": {"name": "run_command", "args": {"CommandLine": "npx.cmd vitest run"}},
            },
        )
        assert out == {}

        out = run_hook(
            "stop_gate.py",
            {**base_worker, "terminationReason": "NO_TOOL_CALL", "executionNum": 1, "continuationActive": True},
        )
        assert out["decision"] == "allow"

        # 5. Stop gate for Leader when all 5 members are active -> yields cleanly for reactive wakeup
        out = run_hook(
            "stop_gate.py",
            {**base_leader, "terminationReason": "NO_TOOL_CALL", "executionNum": 0, "continuationActive": False},
        )
        assert out["decision"] == "allow"

        # 5b. Verify ZERO-IDLE TEAM GUARD blocks stop if any member is idle while continuous mode enabled
        roster_p = AGENTS_DIR / "TEAM_ROSTER.json"
        cfg_p = AGENTS_DIR / "CONTINUOUS_MODE.json"
        orig_roster = roster_p.read_text(encoding="utf-8")
        orig_cfg = cfg_p.read_text(encoding="utf-8")
        try:
            r_data = json.loads(orig_roster)
            c_data = json.loads(orig_cfg)
            c_data["enabled"] = True
            c_data["stopRequestedByLeader"] = False
            r_data["members"][0]["status"] = "standby_idle"
            roster_p.write_text(json.dumps(r_data), encoding="utf-8")
            cfg_p.write_text(json.dumps(c_data), encoding="utf-8")
            out_idle = run_hook(
                "stop_gate.py",
                {**base_leader, "terminationReason": "NO_TOOL_CALL", "executionNum": 0, "continuationActive": False},
            )
            assert out_idle["decision"] == "continue" and "ZERO-IDLE TEAM GUARD" in out_idle["reason"], out_idle
        finally:
            roster_p.write_text(orig_roster, encoding="utf-8")
            cfg_p.write_text(orig_cfg, encoding="utf-8")

        # 6. Validate hooks.json structure
        hooks_cfg = json.loads((AGENTS_DIR / "hooks.json").read_text(encoding="utf-8"))
        assert "classic-puzzles-governance" in hooks_cfg
        for ev in ("SessionStart", "PreInvocation", "PreToolUse", "PostToolUse", "Stop"):
            assert ev in hooks_cfg["classic-puzzles-governance"]

    print("ALL 17 HOOK, ROLE-FENCE & ZERO-IDLE CONTRACT TESTS PASSED!")


if __name__ == "__main__":
    main()
