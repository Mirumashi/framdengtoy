# Dispatch Log

## 2026-11-21T07:36:26Z
Dispatched as `teamwork_test_writer_e2e_r2` (Iteration 2 Remediation Worker) for the E2E Testing Track by `c84840ee-25aa-402b-a25c-ce42c4c8da53`.

Required fixes:
1. Fix Live-Mode Seed Corruption & Non-Idempotency (`try/finally` restoration of seed plot privacy/dimensions, unique nonces for both `code` and `name_th` in rice variety requests, `try/finally` for pin/log `DELETE` cleanups, safe handling of created plots on persistent `:8000`).
2. Fix Offline `.slice(indexOf, indexOf)` & Scope Bugs (`extractPythonDef`, `extractTsImplementation`, `readBackendBundle().allPy`, `UnifiedVillageGisMap.tsx` slices, `ThungLomContext.tsx` hydration & implementation checks).
3. Fix `INITIAL_FARM_PLOTS` Spread Bug (`visibilityMode: undefined` or consistent `visibilityMode` + `historyVisibility`).
4. Fix R6-A False Positives & Relax Fragile Variable Names (`validateR6A_NoParenthesizedCounts` excluding reaction/Like buttons while preserving menus/tabs/filters checks; `NX-T2-F04-03` `newPinName`/`pinName`; relax brittle local variable names in `NX-T2-F04-01`, `NX-T2-F06-04`, `NX-T2-F10-05`).
5. Fix `tests/nextjs-harness.js` Spawn/Restart/Proxy Races & `test-runner.js` `--tier` Validation (`proc.stdout.resume()`, ephemeral port allocation, await exit/close before respawn/unlink + `.db-wal`/`.db-shm`, `--live` `:8000` alignment fail-loud, `--tier <1-4>` validation).
