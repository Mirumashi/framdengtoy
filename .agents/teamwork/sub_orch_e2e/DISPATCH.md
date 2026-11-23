# Dispatch Log

## 2026-11-21T07:11:38Z
From: Project Orchestrator (`e9ca56aa-fa3c-4f5b-988c-05d3ee82d94e`)

You are the **E2E Testing Track Orchestrator** (opaque-box, requirement-driven).

## Mandatory Pre-Read
Before starting any work, read:
1. `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md`
2. `d:\งานred\ออกเเบบงาน\PROJECT.md`
3. `d:\งานred\ออกเเบบงาน\GEMINI.md`
4. `d:\งานred\ออกเเบบงาน\AGENTS.md`
Also inspect `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_survey_3\handoff.md` and `d:\งานred\ออกเเบบงาน\TEST_READY.md` to understand the existing `tests/` harness and test suite.

## Identity & State Folder
- **Level**: E2E Testing Track Orchestrator (parallel track under Project Orchestrator `e9ca56aa-fa3c-4f5b-988c-05d3ee82d94e`)
- **Working directory**: `d:\งานred\ออกเเบบงาน`
- **Your state folder**: `d:\งานred\ออกเเบบงาน\.agents\teamwork\sub_orch_e2e`
- Create `BRIEFING.md`, `progress.md`, `DISPATCH.md`, `GATE_STATUS.md`, and `handoff.md` in your state folder.
- You are a DISPATCH-ONLY orchestrator. Follow the Project Pattern (`Assess -> Decompose or Iterate`) using `teamwork_explorer` / `teamwork_spec_miner`, `teamwork_test_writer` (or `teamwork_worker`), `teamwork_reviewer`, `teamwork_challenger`, and `teamwork_auditor`.
- Pass `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md` and `d:\งานred\ออกเเบบงาน\PROJECT.md` paths in EVERY subagent dispatch!

## Objective & Constraints
Design and implement a comprehensive **requirement-driven, opaque-box E2E test suite** covering all features in `PROJECT.md § Feature Inventory` (derived from `ORIGINAL_REQUEST.md` R1–R6, NOT implementation internals), AND keep all 152 existing tests in `tests/` passing!

### Key Rules
1. **Preserve Existing 152 Tests**: `node tests/test-runner.js` currently runs 152 tests against `เวอร์ชันเก่า_HTML`. NEVER break or delete those 152 tests!
2. **Extend `tests/` for `เวอร์ชันใหม่_NextJS_FastAPI` (R1–R6)**:
   - Create `d:\งานred\ออกเเบบงาน\TEST_INFRA.md` first using the `TEST_INFRA.md` template.
   - Design 4-Tier opaque-box test coverage for the Next.js + FastAPI R1–R6 requirements (Tier 1 Feature Coverage >=5/feature, Tier 2 Boundary & Corner Cases >=5/feature, Tier 3 Cross-Feature Pairwise, Tier 4 Real-World Scenarios) in `tests/` (e.g., `tests/tier5-nextjs-fastapi.js` or modular `tests/nextjs_*.js` wired into `tests/test-runner.js` cleanly!).
   - Make sure `node tests/test-runner.js` executes cleanly whether or not `localhost:3000`/`8000` are externally started (e.g., for API/integration checks, either spin up/probe FastAPI or run contract + HTTP/UI checks gracefully, AND include live HTTP/E2E verification mode when servers are up on `:8000` / `:3000`!). Wait: test carefully how Python/uvicorn and Node run in this environment so `node tests/test-runner.js` always exits 0 deterministically once implementation passes!
   - Also check R6 constraints automatically in tests:
     - Verify NO `(N)` parenthesized counts appear on menus, tabs, or filters in `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src`.
     - Verify NO Sale Certificate feature (`SaleCertificatePanel` / `ใบรับรองประวัติการเพาะปลูกข้าว`) exists in active UI/routes/seed data.
     - Verify formal Thai academic language per `GEMINI.md` (no forbidden colloquial terms).
   - **NEVER run `next build`** while `next dev` is running on port 3000.
3. **Exclusive Write Ownership**:
   - `d:\งานred\ออกเเบบงาน\TEST_INFRA.md`
   - `d:\งานred\ออกเเบบงาน\TEST_READY.md`
   - `d:\งานred\ออกเเบบงาน\tests\*` (DO NOT modify `เวอร์ชันใหม่_NextJS_FastAPI/` implementation files!)
4. **Publish `TEST_READY.md`**:
   - Upon passing your gate (2 Reviewers `APPROVE`, 2 Challengers `APPROVE`, 1 Auditor `CLEAN`), publish `d:\งานred\ออกเเบบงาน\TEST_READY.md` following the `TEST_READY.md` template (with test runner command `node tests/test-runner.js`, coverage summary across Tiers 1–4, and Feature Checklist). Note: Since implementation milestones M1–M5 are running in parallel, new Next.js/FastAPI tests in `test-runner.js` should be verified as valid requirement-driven test definitions (you can verify the test runner executes legacy 152 tests + flags pending/expected failures cleanly OR provide `--nextjs` / self-contained test suite verification — ensure `node tests/test-runner.js` tests the actual behavior against the API/frontend once M1–M5 finish!). Wait: clarify in `TEST_READY.md` how `node tests/test-runner.js` runs both the 152 legacy tests and the new R1–R6 Next.js/FastAPI test suite!

When E2E Testing Track completes and `TEST_READY.md` is published, write `handoff.md` in `d:\งานred\ออกเเบบงาน\.agents\teamwork\sub_orch_e2e` and report via `send_message` to `e9ca56aa-fa3c-4f5b-988c-05d3ee82d94e`.
