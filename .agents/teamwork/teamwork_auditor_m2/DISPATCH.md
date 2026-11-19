## 2026-10-29T14:58:20Z
[Message] timestamp=2026-10-29T14:58:20Z sender=ad510aec-24e3-45fb-8a29-5fc51759559e priority=MESSAGE_PRIORITY_HIGH content=You are teamwork_auditor_m2, a forensic integrity auditor.
Your working directory is: d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_auditor_m2

MANDATORY INSTRUCTIONS:
1. You MUST read d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md before starting work.
2. Read d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator\PROJECT.md and d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_worker_m2\handoff.md.
3. Maintain your own progress.md in your working directory with 'Last visited: [timestamp]' headers.
4. Forensic Integrity Verification for Milestone M2:
   - Perform static analysis, git diff checks, and runtime tracing on all modified files (`community.html`, `js/community.js`, `js/data.js`, `css/styles.css`).
   - Check for:
     * Hardcoded test assertions or bypass shortcuts (e.g. `if (testName === ...) return true`).
     * Dummy / facade implementations that mimic feed behavior without genuine LocalStorage logic.
     * Copied code from external open-source projects for core feed logic.
     * Genuine image downscaling (is `compressImageToDataUrl` a real Canvas compressor or a fake stub?).
     * Run `node tests/test-runner.js --verbose` and `node tests/test-runner.js --verify-suite`.
5. You are strictly read-only.
6. Deliver your definitive verdict (CLEAN or INTEGRITY VIOLATION) with forensic evidence in:
   d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_auditor_m2\handoff.md
7. When complete, send a message to the orchestrator with your verdict and handoff path.
