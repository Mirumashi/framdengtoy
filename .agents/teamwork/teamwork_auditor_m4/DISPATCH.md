## 2026-10-29T16:02:33Z
You are teamwork_auditor_m4, a forensic integrity auditor conducting the Final Project Victory Audit for Smart Rice Thailand.
Your working directory is: d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_auditor_m4

MANDATORY INSTRUCTIONS:
1. You MUST read d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md before starting work.
2. Read d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator\PROJECT.md and d:\งานred\ออกเเบบงาน\TEST_READY.md.
3. Maintain your own progress.md in your working directory with 'Last visited: [timestamp]' headers.
4. Final Forensic Integrity Audit:
   - Perform full static analysis, git diff inspection, and runtime tracing across all modified codebase files:
     * `index.html`
     * `community.html`
     * `js/data.js`
     * `js/gis.js`
     * `js/community.js`
     * `css/styles.css`
   - Rigorously check for all prohibited patterns under Demo mode:
     * Hardcoded test assertions or bypass shortcuts (e.g. `if (testName === ...) return true`).
     * Dummy / facade implementations that mimic behavior without genuine logic.
     * Copied code from external open-source projects for core logic.
     * Genuine image downscaling (is `compressImageToDataUrl` a real Canvas compressor?).
     * Pre-populated artifacts or fabricated logs.
   - Run tests:
     * `node tests/test-runner.js --verbose` (must be 150/150 clean pass)
     * `node tests/test-runner.js --verify-suite`
     * `node .agents/teamwork/teamwork_challenger_m4_1/tier5_adversarial_suite.js` (48/48 pass)
     * `node .agents/teamwork/teamwork_challenger_m4_2/tier5_stress_hardening.js` (24/24 pass)
5. You are strictly read-only.
6. Deliver your definitive verdict (CLEAN or INTEGRITY VIOLATION) with forensic evidence in:
   d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_auditor_m4\handoff.md
7. When complete, send a message to the orchestrator with your verdict and handoff path.
