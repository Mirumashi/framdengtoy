# BRIEFING — 2026-11-21T07:04:51Z

## Mission
Orchestrate the enhancement of the Ban Thung Lom Moo 9 Rice Seed Group Information System (`เวอร์ชันใหม่_NextJS_FastAPI` Next.js Frontend + FastAPI Backend) covering R1–R6 with full E2E and unit/API verification.

## 🔒 My Identity
- Archetype: Project Orchestrator (`self`)
- Roles: orchestrator, user_liaison, human_reporter, successor
- Working directory: `d:\งานred\ออกเเบบงาน`
- State folder: `d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator_r1`
- Original parent: Sentinel
- Original parent conversation ID: `894b6f57-319f-4634-b187-6ebfd27062ab`

## 🔒 My Workflow
- **Pattern**: Project Pattern (Dual Track: Implementation Track + E2E Testing Track)
- **Scope document**: `d:\งานred\ออกเเบบงาน\PROJECT.md` (to be created after Survey)
- **Iteration config**: Survey 3 Explorers; Iteration loop uses 3 Explorers, 1 Worker, 2 Reviewers, 2 Challengers, 1 Forensic Auditor (`teamwork_auditor`). Max 32 iterations.
1. **Decompose**: Survey with 3 Explorers -> define Architecture, Feature Inventory, Milestones (3-7), Interface Contracts, Code Layout in `PROJECT.md` -> cross-check all features assigned.
2. **Dispatch & Execute**: Delegate milestones to sub-orchestrators (`self`) + parallel E2E Testing Track (`self`), followed by Final Milestone (Phase 1 E2E Tiers 1-4 -> Phase 2 Tier 5 adversarial coverage).
3. **On failure**: Retry -> Replace -> Skip (non-critical only; never skip Auditor) -> Redistribute -> Redesign.
4. **Succession**: Self-succeed at 16 cumulative spawns (once all non-sub-orchestrator subagents complete).
- **Work items**:
  1. Phase 0 Survey (3 Explorers) [done]
  2. Create `PROJECT.md` & decompose into Implementation Milestones + E2E Testing Track [done]
  3. Execute Implementation Track (M1 -> M2,M3,M4,M5) + E2E Testing Track [in-progress]
  4. Final Milestone (E2E Tiers 1-4 Pass + Tier 5 Adversarial Coverage) [pending]
  5. Final Synthesis & Report to Sentinel [pending]
- **Current phase**: 3 (Execute Implementation M1 & E2E Testing Track)
- **Current focus**: M1 (Backend Persistence, Contracts & Context Sync) + E2E Testing Track running in parallel.

## 🔒 Key Constraints
- DISPATCH-ONLY orchestrator: never edit source code, never run build/test commands directly, never investigate code directly.
- Pass `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md` path in every subagent dispatch.
- Follow `GEMINI.md`: formal written Thai (allow "แอดมิน" and "ปักหมุด"), never overwrite `.docx` originals, save review docs in `โฟเด้อเเก้ไขโปรดตรวจ`.
- R6 constraints: NO parenthesized counts `(N)` on menus/tabs/filters; NO Sale Certificate (ใบรับรองประวัติการเพาะปลูกข้าว); DO NOT run `next build` while `next dev` is running on port 3000.
- Never reuse a subagent after handoff — always spawn fresh.
- R4 requirement: Include in final report an explanation of how `app/checklists/page.tsx` is now easier to read and manage.

## Current Parent
- Conversation ID: `894b6f57-319f-4634-b187-6ebfd27062ab`
- Updated: 2026-11-21T07:04:51Z

## Key Decisions Made
- Starting Phase 0 Survey with 3 parallel `teamwork_explorer` agents covering Frontend, Backend/DB, and Tests/Rules.

## Team Roster
| Agent | Type | Work Item | Status | Conv ID |
|-------|------|-----------|--------|---------|
| teamwork_explorer_survey_1 | teamwork_explorer | Frontend Survey (Next.js) | completed | `4c063108-885b-4641-9606-208254211b05` |
| teamwork_explorer_survey_2 | teamwork_explorer | Backend, DB & Runtime Survey | completed | `d3e5122e-38ae-4bd6-81ba-ce3a3c189efb` |
| teamwork_explorer_survey_3 | teamwork_explorer | Tests, Constraints & Docs Survey | completed | `3230a5c5-befe-4644-8f14-d380863c7d23` |
| sub_orch_m1 | self | Milestone M1: Backend, Contracts & Context Sync | in-progress | `8e65618f-e3e1-4eea-aa60-36dee024478d` |
| sub_orch_e2e | self | E2E Testing Track (Tiers 1-4 & TEST_READY.md) | in-progress | `c84840ee-25aa-402b-a25c-ce42c4c8da53` |

## Succession Status
- Succession required: yes (if spawns >= 16)
- Spawn count: 5 / 16
- Pending subagents: `8e65618f-e3e1-4eea-aa60-36dee024478d`, `c84840ee-25aa-402b-a25c-ce42c4c8da53`
- Predecessor: none
- Successor spawned: not yet spawned
- Successor generation: none
- Successor state folder: none

## Active Timers
- Heartbeat cron: `e9ca56aa-fa3c-4f5b-988c-05d3ee82d94e/task-47`
- Safety timer: `e9ca56aa-fa3c-4f5b-988c-05d3ee82d94e/task-75`

## Artifact Index
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md` — Authoritative user request
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator_r1\DISPATCH.md` — Dispatch log
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator_r1\progress.md` — Liveness & step checklist
