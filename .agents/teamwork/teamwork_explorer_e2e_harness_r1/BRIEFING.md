# BRIEFING — 2026-11-21T07:12:57Z

## Mission
Design the E2E test runner and modular harness architecture to extend `tests/` for `เวอร์ชันใหม่_NextJS_FastAPI` (R1–R6 / F1–F12) while preserving 100% of the 152 existing `เวอร์ชันเก่า_HTML` tests.

## 🔒 My Identity
- Archetype: Teamwork explorer
- Roles: Read-Only Codebase Explorer (E2E Testing Track)
- Working directory: d:\งานred\ออกเเบบงาน
- State folder: d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_e2e_harness_r1
- Original parent: c84840ee-25aa-402b-a25c-ce42c4c8da53
- Milestone: E2E Harness & Runner Design

## 🔒 Key Constraints
- Read-only investigation — do NOT implement or modify project files
- Write ONLY inside state folder: `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_e2e_harness_r1`
- Must preserve all 152 existing legacy tests (`เวอร์ชันเก่า_HTML`)

## Current Parent
- Conversation ID: c84840ee-25aa-402b-a25c-ce42c4c8da53
- Updated: 2026-11-21T07:12:57Z

## Investigation State
- **Explored paths**:
  - `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md`
  - `d:\งานred\ออกเเบบงาน\PROJECT.md`
  - `d:\งานred\ออกเเบบงาน\TEST_READY.md`
  - `d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator\TEST_INFRA.md`
  - `d:\งานred\ออกเเบบงาน\tests\test-runner.js`
  - `d:\งานred\ออกเเบบงาน\tests\harness.js`
  - `d:\งานred\ออกเเบบงาน\tests\tier1-features.js`, `tier2-boundaries.js`, `tier3-pairwise.js`, `tier4-scenarios.js`
  - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\backend\main.py`, `schemas.py`, `requirements.txt`, `frontend\package.json`, `next.config.mjs`
- **Key findings**:
  - `tests/test-runner.js` already supports `async` test functions (`await test.fn()`) and passes 152/152 legacy tests (`Tier 1: 65`, `Tier 2: 65`, `Tier 3: 14`, `Tier 4: 8`).
  - Substring filter bug found in `test-runner.js:127-134`: `--feature F1` currently matches `F1`, `F10`, `F11`, `F12`, `F13` (63 tests) due to `.includes()`.
  - `harness.js:11` hardcodes `ROOT_DIR = เวอร์ชันเก่า_HTML`; lacks `beforeAll`/`afterAll` hooks and target namespacing (`legacy` vs `nextjs`).
  - Legacy features (`F1`–`F13`, `M1`–`M4`) and Next.js features (`F1`–`F12`, `M1`–`M6`) overlap in IDs; clean namespacing (`target: 'legacy' | 'nextjs'`, `NX-F1..NX-F12`, `NX-M1..NX-M6`, plus `--legacy`/`--nextjs`/`--live`) resolves all collisions cleanly.
- **Unexplored areas**: None within scope.

## Key Decisions Made
- Recommended preserving legacy `tests/tier1..4` untouched (`target: 'legacy'`), adding `tests/nextjs-harness.js` + `tests/nextjs-tier1..4*.js` (`target: 'nextjs'`), fixing `.includes()` to token-exact matching, adding `beforeAll`/`afterAll` + timeout guards + `--legacy`/`--nextjs`/`--live` flags, and documenting the structure in `TEST_INFRA.md` per `.agents/teamwork/orchestrator/TEST_INFRA.md`.

## Artifact Index
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_e2e_harness_r1\DISPATCH.md` — Dispatch log
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_e2e_harness_r1\BRIEFING.md` — Persistent working memory
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_e2e_harness_r1\progress.md` — Liveness heartbeat
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_e2e_harness_r1\handoff.md` — Final 5-component handoff report
