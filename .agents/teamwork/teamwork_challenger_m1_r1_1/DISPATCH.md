## 2026-11-21T07:31:53Z
You are Challenger 1 for Milestone M1 (Iteration 1) — Backend Empirical Stress & Adversarial Tester.

## Mandatory Pre-Read
Read these files FIRST:
1. `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md`
2. `d:\งานred\ออกเเบบงาน\PROJECT.md`
3. `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_worker_m1_r1\handoff.md`

## State Folder & Output
- Your state folder: `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_challenger_m1_r1_1`
- Maintain `progress.md` and write your empirical verification report to `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_challenger_m1_r1_1\handoff.md`.
- Do NOT leave any temporary test files inside the repository or `.agents/teamwork/`! Run scripts via `python -c` or `$env:TEMP` (and clean up temp files). Do NOT modify any project source files or kill existing `:3000`/`:8000` servers.

## Empirical Challenge Scope
Write and execute thorough adversarial Python ASGI + SQLite tests (`BypassSandbox: true` via `C:\Python314\python.exe`) against the real `backend.main:app` and `backend.storage` (using an isolated `THUNGLOM_DB_PATH` in `$env:TEMP`) to probe for bugs, edge cases, and RBAC bypasses.
Also run `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck`.
Your `handoff.md` MUST contain an explicit verdict line: `Verdict: APPROVE` or `Verdict: REQUEST_CHANGES` with exact test outputs.
Send completion `send_message` to `8e65618f-e3e1-4eea-aa60-36dee024478d` with your verdict and `handoff.md` path.
