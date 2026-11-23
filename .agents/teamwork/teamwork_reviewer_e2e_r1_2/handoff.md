# Handoff Report — Independent Reviewer #2 (`teamwork_reviewer_e2e_r1_2`)

**Agent**: `teamwork_reviewer_e2e_r1_2` (`357ec1af-75d2-41e9-bcda-1249777f7a28`)  
**Parent**: `sub_orch_e2e` (`c84840ee-25aa-402b-a25c-ce42c4c8da53`)  
**Type**: Hard Handoff  
**Date**: 2026-11-21T07:36:00Z  

---

## Review Summary

**Verdict**: **REQUEST_CHANGES**  
**Overall Risk Assessment**: **HIGH**

While the dual-target architecture (`tests/test-runner.js`, `tests/harness.js`, `TEST_INFRA.md`), token-exact filtering (`hasToken`), legacy test preservation (`152/152`), and `--live` fail-loud anti-cheating gate are well-engineered, adversarial inspection uncovered **2 Critical** and **2 Major** defects in the E2E suite itself:
1. Live-mode tests corrupt seed records (`PLOT-101-A`, `PLOT-101-B`, `PLOT-104-A`) and submit non-unique rice variety names, causing **run #2 against a persistent FastAPI DB to fail**.
2. Over a dozen offline assertions have **indexOf-order bugs, TypeScript-interface slice bugs, `INITIAL_FARM_PLOTS` spread bugs, and wrong variable names**, causing **false failures on valid M1 code today** and **guaranteed false failures even after M1/M2 complete**.
3. `nextjs-harness.js` has a `uvicorn` stdout pipe deadlock hazard, a fixed-300ms restart race, and a `--live` port mismatch when `:3000` proxies to `:8000` while `:18000` auto-spawns.

---

## 1. Observation

### A. Verified Command Results & Exclusive Write Ownership
1. `git diff --name-only -- tests/tier1-features.js tests/tier2-boundaries.js tests/tier3-pairwise.js tests/tier4-scenarios.js TEST_READY.md`: Exit `0`, empty diff (0 legacy test files modified; `TEST_READY.md` untouched).
2. `git diff -- tests/harness.js`: Cleanly adds `target`, `req`, `beforeAll`, `afterAll` (`tests/harness.js:874-949`).
3. `node tests/test-runner.js --legacy`: Exit `0`, `152/152 passed`, `Skipped (Filtered): 141`, `0.46s`.
4. `node tests/test-runner.js --verify-suite`: Printed `✓ Structural Thresholds Verified: Legacy=152, Next.js=141 (T1=60, T2=60, T3=15, T4=6)`; executed `293` tests (`239/293 passed`, `54 failed`, `3.78s`, Exit `1`).
5. `node tests/test-runner.js --nextjs --live`: Failed loudly with Exit `1`, `0/141 passed`, `LIVE_API_UNREACHABLE: Live FastAPI required (--live / --live-api) but http://127.0.0.1:8000/health/live is unreachable (EACCES; ...)`, `0.18s`.
6. `node tests/test-runner.js --nextjs --tier 1`..`4`:
   - Tier 1: `32/60 passed (28 failed)` (`2.17s`, Exit `1`)
   - Tier 2: `48/60 passed (12 failed)` (`0.85s`, Exit `1`)
   - Tier 3: `6/15 passed (9 failed)` (`0.88s`, Exit `1`)
   - Tier 4: `1/6 passed (5 failed)` (`1.81s`, Exit `1`)
7. `node tests/test-runner.js --nextjs --feature NX-F11 --verbose`: `9/15 passed (6 failed)` (`0.64s`, Exit `1`), confirming `NX-T1-F11-01`, `NX-T1-F11-03`, and `NX-T3-P11` fail on valid `types/thunglom.ts` due to test spread bugs.

### B. Findings

#### [Critical] Finding 1 — Live-Mode Seed Corruption & Non-Idempotent Mutations on Persistent DB
- **Where**:
  - `tests/nextjs-tier1-features.js:196-207` (`NX-T1-F02-03`), `220-231` (`NX-T1-F02-04`), `242-249` (`NX-T1-F02-05`), `1055-1059` (`NX-T1-F11-01`), `1118-1122` (`NX-T1-F11-03`), `1140-1148` (`NX-T1-F11-04`)
  - `tests/nextjs-tier4-scenarios.js:230-237` (`NX-T4-S05`)
  - `tests/nextjs-tier2-boundaries.js:581, 598, 609, 629, 648` (`NX-T2-F08-01..04`) and `70-98` (`NX-T2-F01-03`)
- **What & Why**:
  1. **Seed privacy corruption breaks Run #2**: `backend/storage.py:84` seeds `PLOT-101-A` as `GROUP_ONLY` and `storage.py:112` seeds `PLOT-101-B` as `PRIVATE`. `NX-T1-F11-03` patches `PLOT-101-B` to `PUBLIC` and never restores `PRIVATE`. `NX-T1-F11-04` loops `['PRIVATE_ALL', 'SELECTIVE', 'PUBLIC_ALL']` on `PLOT-101-A`, leaving `PLOT-101-A` as `PUBLIC`. On a second run of `--nextjs --live` (or `--live --tier 1`) against persistent `:8000` (`thunglom.db`), `NX-T1-F02-01` (`tests/nextjs-tier1-features.js:166`) asserts `!ids.includes('LOG-2026-01')` expecting `PLOT-101-A` to be `GROUP_ONLY` — **which fails immediately**.
  2. **Seed manual-size corruption**: `NX-T1-F02-03`, `NX-T1-F02-04` (clears `manual_size_note` to `""`), `NX-T1-F02-05`, and `NX-T4-S05` mutate `PLOT-101-A` / `PLOT-104-A` sizes without restoring original values.
  3. **Non-unique `name_th` fails Run #2**: `backend/main.py:896` & `backend/storage.py:1578` reject duplicate active `code` OR `name_th` with `409 Conflict`. `NX-T2-F08-01` (`'ข้าวไม่อนุมัติ'`), `NX-T2-F08-02` (`'ข้าวอนุมัติเดี่ยว ก'`, `'ข้าวอนุมัติเดี่ยว ข'`), `NX-T2-F08-03` (`'ข้าวทดสอบสิทธิ์อนุมัติ'`), and `NX-T2-F08-04` (`'ข้าวทดสอบสิทธิ์เผยแพร่'`) use **constant `name_th` strings**. On Run #2 against a persistent DB, `POST /api/v1/rice-variety-requests` returns `409` and `cr.data.id` is `undefined`. Also `Date.now().toString().slice(-3)` (only 1,000 values) risks intra-run collisions.
  4. **Leaked test records**: `NX-T2-F01-03` inserts an uncleaned `1000`-rai plot into `thunglom.db`, and pin/log `DELETE` cleanups (`NX-T1-F03-02`, `F03-04`, `F05-01..04`, `T2-F05-01`, `T2-F05-05`, `T3-P01`, `T3-P03`, `T3-P12`, `T4-S01`) are not in `try/finally`.
- **Suggestion**: Restore original plot size/note/privacy in `try/finally` (or `afterAll`), include a unique nonce (`Date.now() + Math.random().toString(36).slice(2, 6)`) in BOTH `code` and `name_th` on all rice variety requests, wrap pin/log `DELETE` cleanups in `try/finally`, and avoid polluting persistent `:8000` DB with 1000-rai plots (or add test-only cleanup / run destructive plot creation only when `LIVE_SPAWNED` or clean up via dedicated fixture).

#### [Critical] Finding 2 — Broken Offline `.slice(indexOf, indexOf)` & `INITIAL_FARM_PLOTS` Spread Bugs (Causing False Failures & False Passes)
- **Where & What**:
  1. **Reversed `indexOf` slices returning `""` (5 tests falsely failing on valid M1 `backend/main.py`)**:
     - `tests/nextjs-tier1-features.js:834` (`NX-T1-F07-04`): `mainPy.slice(mainPy.indexOf('def update_issue_status'), mainPy.indexOf('def escalate_issue_to_president'))` -> in `backend/main.py`, `escalate_issue_to_president` is at line `581` BEFORE `update_issue_status` at line `647`, so `.slice()` returns `""`.
     - `tests/nextjs-tier2-boundaries.js:184-185` (`NX-T2-F02-03`): `get_executive_dashboard` (line `705`) is AFTER `list_issues` (line `445`) -> `""`. Line `185` also hardcodes tuple `(` (`/not in\s*\(\s*["']president["']/`) instead of Python set `{` (`backend/main.py:708`).
     - `tests/nextjs-tier2-boundaries.js:514` (`NX-T2-F07-03`): `update_issue_status` (`647`) > `escalate_issue_to_president` (`581`) -> `""`.
     - `tests/nextjs-tier2-boundaries.js:539-541` (`NX-T2-F07-04`): `update_issue_status` (`647`) > `escalate_issue_to_president` (`581`) -> `""`, plus line `541` hardcodes `if role_tier not in (` instead of `actor.role_tier not in {` (`backend/main.py:656`).
     - `tests/nextjs-tier3-pairwise.js:341` (`NX-T3-P14`): `get_executive_dashboard` (`705`) > `list_issues` (`445`) -> `""`.
  2. **Wrong file scope**:
     - `tests/nextjs-tier2-boundaries.js:393-394` (`NX-T2-F05-05`) checks `/approval_status\s*!=\s*["']ALL["']/` in `backend/main.py` only, missing `backend/storage.py:1494` where filtering lives (`readBackendBundle().allPy`).
  3. **TypeScript interface / `useRef` / wrong-occurrence `.indexOf()` slices**:
     - `tests/nextjs-tier1-features.js:306` (`NX-T1-F03-02`) and `362` (`NX-T1-F03-04`) match `handleAddActivityLog` / `handleToggleLogDone` in `interface ThungLomContextValue` (`ThungLomContext.tsx:169-170`), NOT the implementation bodies!
     - `tests/nextjs-tier3-pairwise.js:297` (`NX-T3-P12`): `ctxSrc.slice(ctxSrc.indexOf('handleToggleLogDone'), ctxSrc.indexOf('handleAddActivityLog'))` slices lines `169-170` (the 1-line TS interface signature!) — **guaranteed to fail offline even after M1 completes `ThungLomContext.tsx`**.
     - `tests/nextjs-tier1-features.js:407` (`NX-T1-F04-03`): `mapSrc.slice(mapSrc.indexOf('visibleServicePins.forEach'), mapSrc.indexOf('verticesLayerRef'))` -> `verticesLayerRef` first appears at `UnifiedVillageGisMap.tsx:86` (`useRef`), BEFORE line `367` (`visibleServicePins.forEach`) -> returns `""`, causing `!(/border-radius:12px/.test(pinBlock))` to **falsely pass on empty string**.
     - `tests/nextjs-tier1-features.js:387` (`NX-T1-F04-01`): `mapSrc.indexOf("mode === 'PIN_SERVICE'")` hits line `307` (`polygon.on('click')`) instead of line `412` (`draftPinIcon`), so `.slice(0, 1800)` terminates before the draft pin code!
  4. **`INITIAL_FARM_PLOTS` spread bug (`visibilityMode` overrides `historyVisibility`)**:
     - `frontend/src/types/thunglom.ts:902` evaluates `plot.visibilityMode ?? plot.historyVisibility`. Every entry in `INITIAL_FARM_PLOTS` defines `visibilityMode` (`'GROUP_ONLY'` on `[0]`, `'PRIVATE'` on `[1]`).
     - `tests/nextjs-tier1-features.js:1073` (`NX-T1-F11-01`), `1131` (`NX-T1-F11-03`), and `tests/nextjs-tier3-pairwise.js:259-261` (`NX-T3-P11`) spread `INITIAL_FARM_PLOTS[0]` / `[1]` while only setting `historyVisibility`, leaving the original `visibilityMode` intact — causing **3 false failures on valid M1 `thunglom.ts`** (`NX-T1-F11-02`, `1105`; `F11-04`, `1151`; `T2-F11-02`, `794`; `T2-F11-03`, `818` also have the same latent bug, passing only by coincidence).
- **Suggestion**:
  - Replace fragile `indexOf(fnA)..indexOf(fnB)` Python slicing with a proper `extractPythonDef(pySrc, defName)` helper (matching `def <name>(` to next top-level `def `/EOF) or AST/block extraction, and `extractTsImplementation(tsSrc, fnName)` (matching `const <name> =` / `async function <name>`).
  - Update `NX-T1-F11-*` / `NX-T2-F11-*` / `NX-T3-P11` / `NX-T4-S04` plot mocks to explicitly override `visibilityMode: undefined` (when testing legacy `historyVisibility` fallback) or set both `visibilityMode` and `historyVisibility`.

#### [Major] Finding 3 — `nextjs-harness.js` Child-Process Deadlock Hazard, Restart/Teardown Races & `--live` Port Mismatch
- **Where**: `tests/nextjs-harness.js:160-192`, `216-264`, `278-318`; `tests/test-runner.js:166-194`.
- **What & Why**:
  1. **Stdout pipe buffer deadlock**: `spawnIsolatedFastApi` (`tests/nextjs-harness.js:172-179`) uses `stdio: ['ignore', 'pipe', 'pipe']` and attaches `'data'` only to `proc.stderr`, never draining `proc.stdout` (`uvicorn` access logs). On Windows, once `stdout` fills the OS pipe buffer (~64KB), `uvicorn` blocks indefinitely.
  2. **Restart & unlink races**: `restartSpawnedFastApi` (`278-294`) sends `SIGTERM` and sleeps a fixed `300ms` before spawning on hardcoded port `18000`, without awaiting `proc` `exit`/`close` (on Windows, `waitForHealth` can hit the dying process or collide on `18000`). Similarly `teardownRuntime` (`296-318`) sends `SIGTERM` and immediately tries `fs.unlinkSync` on `tempDbPath` without waiting for process exit (leaving orphaned `.db`/`.db-wal`/`.db-shm` files on Windows `EBUSY`).
  3. **`--live` port mismatch**: In `--live` mode when `:3000` (`next dev`) is up and `:8000` is down while Python is available, `ensureRuntimeContext` (`216-228`) auto-spawns FastAPI on `:18000` and marks `liveFastApi = true`, even though `next.config.mjs` proxies `/api/v1/*` to `:8000`, causing proxy tests (`NX-T1-F03-01`, `NX-T2-F03-05`) to hit dead `:8000`.
- **Suggestion**: Drain `proc.stdout` (`proc.stdout.resume()` or `'ignore'`), await `exit`/`close` (with `SIGKILL` fallback) in `restartSpawnedFastApi` and `teardownRuntime` before respawning/unlinking, probe a free ephemeral port for isolated `uvicorn` (and disallow `:18000` auto-spawn fallback when `--live` / `requireLiveUi` requires `:3000`->`:8000` proxy alignment, or probe `:3000/api/v1/plots` directly).

#### [Major] Finding 4 — Fragile White-Box Variable Name Coupling in Offline UI Checks
- **Where**:
  - `tests/nextjs-tier2-boundaries.js:296` (`NX-T2-F04-03`): asserts `/!pinName\.trim\(\)/` and `/!pinPriceRate\.trim\(\)/`, whereas `frontend/src/app/page.tsx:95-96, 170` already uses `newPinName` and `newPinPriceRate`!
  - `tests/nextjs-tier2-boundaries.js:285` (`NX-T2-F04-01`): `/pinCategoryFilter\s*!==\s*['"]ALL['"]\s*&&\s*p\.category\s*!==\s*pinCategoryFilter/`
  - `tests/nextjs-tier2-boundaries.js:444` (`NX-T2-F06-04`): `/statusFilter\s*===\s*['"]ESCALATED['"]\s*&&\s*!item\.escalatedToPresident/`
  - `tests/nextjs-tier2-boundaries.js:764` (`NX-T2-F10-05`): requires literal `useMemo` + `selectedMemberId`.
- **What & Why**: Ties offline UI tests to exact local variable names/hooks rather than observable contracts (and `NX-T2-F04-03` already fails against the real variable names in `app/page.tsx`). Meanwhile, `getJsxElementsByTag` and `getAstImports` in `tests/nextjs-harness.js:542-581` are unused by `nextjs-tier1..4*.js`.
- **Suggestion**: Fix `NX-T2-F04-03` to accept `!newPinName.trim()` / `!pinName.trim()` (or better, verify form error validation contract / AST), and relax local iterator/hook names where equivalent behavior is valid.

#### [Minor] Finding 5 — `validateR6A_NoParenthesizedCounts` Scope & Invalid `--tier` Arg Handling
- **Where**: `tests/nextjs-harness.js:621`, `tests/test-runner.js:61-62`.
- **What & Why**:
  1. `validateR6A_NoParenthesizedCounts` flags `ถูกใจ ({post.likes})` / `({cmt.likes})` in `CommunityRosterPanel.tsx:1507, 1565` (a Like button counter, whereas R6 specifies menus/tabs/filters: `"ไม่แสดงตัวเลขจำนวนในวงเล็บบนเมนู แท็บ หรือตัวกรอง"`). Confirm whether Like buttons are intended to be excluded or converted to non-parenthesized text.
  2. Passing non-numeric `--tier foo` yields `NaN`, silently matching all tiers (`if (options.tier)` is falsy) instead of failing fast.

---

## 2. Logic Chain

1. Running `git diff` and `--legacy` confirms the existing 152 Legacy tests and `TEST_READY.md` were not altered (`tests/harness.js` changes are additive and backward-compatible).
2. Running `--verify-suite` and `--nextjs --live` confirms structural counts (`152 + 141 = 293`) and fail-loud live enforcement (`LIVE_API_UNREACHABLE`, Exit `1`).
3. However, cross-checking failing tests against `backend/main.py`, `backend/storage.py`, `types/thunglom.ts`, `ThungLomContext.tsx`, `UnifiedVillageGisMap.tsx`, and `app/page.tsx` proves that at least **10+ offline failures/false-passes** stem from defects in the test assertions (`indexOf` ordering, TS interface slices, `INITIAL_FARM_PLOTS` spread with `visibilityMode`, `newPinName` vs `pinName`), not missing product features.
4. Tracing all `POST`/`PATCH`/`DELETE` live paths against `backend/storage.py` proves that a second run of `--nextjs --live` against persistent `:8000` will fail on `NX-T1-F02-01` (due to un-restored `PLOT-101-A` privacy) and `NX-T2-F08-01..04` (due to hardcoded `name_th` triggering `409 Conflict`).
5. Tracing `spawnIsolatedFastApi` and `restartSpawnedFastApi` reveals un-drained `stdout` pipe deadlock and `SIGTERM`+300ms port `:18000` race hazards.
6. Therefore, **REQUEST_CHANGES** is required before M6 / live E2E verification.

---

## 3. Caveats

- In this sandbox, Python (`EACCES` / missing `.venv`) and localhost sockets (`EACCES`) are blocked, so live HTTP (`uvicorn`) and Next.js SSR (`:3000`) paths were verified via static code-path tracing rather than live network execution.
- `GEMINI.md` does not exist at `d:\งานred\ออกเเบบงาน\GEMINI.md` (referenced in `TEST_INFRA.md` as `.agents/rules/thai-academic-doc-style.md`).

---

## 4. Conclusion

**Verdict: `REQUEST_CHANGES`**.  
Ask `teamwork_test_writer_e2e_r1` to resolve Findings 1–4 (and review Finding 5) in `tests/nextjs-harness.js` and `tests/nextjs-tier1..4*.js` (and `tests/test-runner.js` for `--tier` validation) before accepting the E2E suite.

---

## 5. Verification Method

After test fixes are applied, re-run from `d:\งานred\ออกเเบบงาน`:
1. `node tests/test-runner.js --legacy` -> Expect `152/152 passed`, Exit `0`.
2. `node tests/test-runner.js --verify-suite` -> Expect `Structural Thresholds Verified: Legacy=152, Next.js=141`, and **all M1 backend/domain tests (`NX-F1`, `NX-F2`, `NX-F5` backend, `NX-F7` backend, `NX-F8` backend, `NX-F11` domain `thunglom.ts` tests `NX-T1-F11-01..04`, `NX-T3-P11`, `NX-T3-P14`) MUST pass** (only genuine unimplemented M1-Context/M2–M5 UI items should fail).
3. `node tests/test-runner.js --nextjs --live` (outside sandbox with `:8000` + `:3000` running, **run twice consecutively** against the same persistent `thunglom.db`) -> Both Run 1 and Run 2 must stay clean without seed privacy corruption or `409` duplicate `name_th` failures.
4. `git diff -- tests/tier1-features.js tests/tier2-boundaries.js tests/tier3-pairwise.js tests/tier4-scenarios.js` -> Must remain empty.
- **Invalidation Condition**: Any changes to `tests/nextjs-harness.js`, `tests/nextjs-tier1..4*.js`, or `tests/test-runner.js` require re-running steps 1–4.
