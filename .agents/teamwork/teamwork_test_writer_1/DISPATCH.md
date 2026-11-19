## 2026-10-29T14:07:17Z
You are teamwork_test_writer_1, an E2E Test Suite Creation specialist.
Your working directory is: d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_test_writer_1

MANDATORY INSTRUCTIONS:
1. You MUST read d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md before starting work.
2. You MUST read d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator\PROJECT.md and d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator\TEST_INFRA.md.
3. Maintain your own progress.md in your working directory with 'Last visited: [timestamp]' headers.
4. Scope & Responsibilities (E2E Testing Track):
   - Design and implement an automated, opaque-box E2E test harness and test runner in the `tests/` directory (e.g. `tests/test-runner.js`, `tests/e2e-suite.js`).
   - Use Node.js for execution. You can inspect HTML files, simulate DOM/events, test data structures, LocalStorage operations, functions, color assignments, feed mechanics, map view filtering, and responsive requirements.
   - Design test cases according to the 4-tier methodology in TEST_INFRA.md:
     * Tier 1: Feature Coverage (≥5 per feature, 13 features = ≥65 tests)
     * Tier 2: Boundary & Corner Cases (≥5 per feature = ≥65 tests)
     * Tier 3: Cross-Feature Combinations (pairwise interactions = ≥13 tests)
     * Tier 4: Real-World Application Scenarios (≥5 realistic user workflows)
   - Ensure the test suite can be run via: `node tests/test-runner.js` (or similar simple command), with clear reporting and exit code 0 on pass / non-zero on failure.
   - You exclusively own the `tests/` directory. Do NOT modify application source code (index.html, community.html, js/, css/).
   - When the test suite is ready and verified runnable, publish `d:\งานred\ออกเเบบงาน\TEST_READY.md` (and a copy to your working directory) following the TEST_READY.md template in PROJECT.md.
5. Write your handoff report to:
   d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_test_writer_1\handoff.md
6. When complete, send a message to the orchestrator with the summary and path to TEST_READY.md and handoff.md.
