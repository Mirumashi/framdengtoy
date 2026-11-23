# Handoff Report — Independent Reviewer #1 (E2E Testing Track, Iteration 1)

**Agent**: `teamwork_reviewer_e2e_r1_1` (`697b9535-9ba9-4aea-8084-45309629d4f0`)  
**Parent**: `sub_orch_e2e` (`c84840ee-25aa-402b-a25c-ce42c4c8da53`)  
**Type**: Hard Handoff  
**Date**: 2026-11-21T07:35:00Z  
**Verdict**: **`REQUEST_CHANGES`**

---

## 1. Observation

### 1.1 Verification Commands Executed (Read-Only)
1. `git status -s tests/ TEST_INFRA.md` -> Exit `0`:
   - Modified: `tests/harness.js`, `tests/test-runner.js`
   - Added: `TEST_INFRA.md`, `tests/nextjs-harness.js`, `tests/nextjs-tier1-features.js`, `tests/nextjs-tier2-boundaries.js`, `tests/nextjs-tier3-pairwise.js`, `tests/nextjs-tier4-scenarios.js`
   - Legacy `tests/tier1-features.js`..`tests/tier4-scenarios.js`: **untouched**.
2. `node tests/test-runner.js --legacy` -> Exit `0`, **`152/152 passed`**, `Skipped (Filtered): 141`, Duration `0.48s`.
3. `node tests/test-runner.js --legacy --feature F1` -> Exit `0`, **`15/15 passed`** (`T1: 5/5`, `T2: 5/5`, `T3: 3/3`, `T4: 2/2`), `Skipped (Filtered): 278`, Duration `0.12s`.
4. `node tests/test-runner.js --nextjs --milestone M1 --tier 1` -> `29/35 passed (6 failed)`, `Skipped (Filtered): 258`.
5. `node tests/test-runner.js --nextjs --req R1 --tier 1` -> `6/10 passed (4 failed)`, `Skipped (Filtered): 283`.
6. `node tests/test-runner.js --nextjs --feature F1` -> `13/20 passed (7 failed)`, `Skipped (Filtered): 273`.
7. `node tests/test-runner.js --verify-suite` -> Exit `1`, printed:
   - `✓ Structural Thresholds Verified: Legacy=152, Next.js=141 (T1=60, T2=60, T3=15, T4=6)`
   - Legacy: `152/152 passed`; Next.js + FastAPI: `87/141 passed (54 failed)`, Duration `5.20s`.
   - Active modes: `Live FastAPI: OFFLINE (EACCES; Python blocked/unavailable ...)`, `Live Next.js: OFFLINE (EACCES)`, `Offline TS/AST/SQL: ACTIVE`.
8. `node tests/test-runner.js --nextjs --live` -> Exit `1`, `0/141 passed`, all 141 failed with `LIVE_API_UNREACHABLE` (loud failure verified).
9. `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` -> Exit `0` (`tsc --noEmit`).

### 1.2 Direct Code & Contract Observations (Failures on Already-Compliant Code + R6 False Positives)
1. **R6-A False Positives on Reaction Buttons (`tests/nextjs-harness.js:616-644`)**:
   - `validateR6A_NoParenthesizedCounts()` checks all `<button>`, `<option>`, `<link>`, `<a>`, `<nav>` elements in `frontend/src`.
   - In `--verify-suite` output, `NX-T1-F12-01`, `NX-T3-P15`, and `NX-T4-S06` flagged:
     - `CommunityRosterPanel.tsx:1492` (`<button>` Like post): `<span>{isLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} ({post.likes})</span>` -> hit `"} ({post.likes})"`
     - `CommunityRosterPanel.tsx:1550` (`<button>` Like comment): `<span>{cmtLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} ({cmt.likes})</span>` -> hit `"} ({cmt.likes})"`
   - `ORIGINAL_REQUEST.md § R6` specifies: *"ไม่แสดงตัวเลขจำนวนในวงเล็บบนเมนู แท็บ หรือตัวกรอง"* ("on menus, tabs, or filters"). Social Like/reaction buttons are NOT menus, tabs, or filters.
2. **Reversed `.indexOf()` Slices Producing Empty Strings `""` Against `backend/main.py`**:
   - In `backend/main.py`: `def list_issues` is at line `445`, `def escalate_issue_to_president` is at line `581`, `def update_issue_status` is at line `647`, and `def get_executive_dashboard` is at line `705`.
   - `tests/nextjs-tier1-features.js:834` (`NX-T1-F07-04`), `tests/nextjs-tier2-boundaries.js:514` (`NX-T2-F07-03`), and `tests/nextjs-tier2-boundaries.js:539` (`NX-T2-F07-04`) execute:
     `mainPy.slice(mainPy.indexOf('def update_issue_status'), mainPy.indexOf('def escalate_issue_to_president'))`
     Since `647 > 581`, this returns `""` and fails even though `backend/main.py:656-698` implements all three requirements (`403` for non-exec, `409` if `not member_reviewed` or `not escalated_to_president`, allows `president`, `vice_president`, `admin`).
   - `tests/nextjs-tier2-boundaries.js:184-185` (`NX-T2-F02-03`) and `tests/nextjs-tier3-pairwise.js:341-342` (`NX-T3-P14`) execute:
     `mainPy.slice(mainPy.indexOf('def get_executive_dashboard'), mainPy.indexOf('def list_issues'))`
     Since `705 > 445`, this returns `""` and fails even though `backend/main.py:708-737` implements the exact `{"president", "vice_president", "admin"}` guard and counters. Moreover, `NX-T2-F02-03` line 185 checks `/not in\s*\(\s*["']president["']/` (requiring tuple `(...)`, rejecting Python set `{"president", ...}` used on line 708).
3. **Mis-Targeted `.indexOf()` Slices in `UnifiedVillageGisMap.tsx` (Will Fail Forever Even After M2)**:
   - `tests/nextjs-tier1-features.js:407-412` (`NX-T1-F04-03`) executes:
     `mapSrc.slice(mapSrc.indexOf('visibleServicePins.forEach'), mapSrc.indexOf('verticesLayerRef'))`
     In `UnifiedVillageGisMap.tsx`, `const verticesLayerRef = ...` is declared at **line 86**, while `visibleServicePins.forEach` is at **line 367** (the second `verticesLayerRef` is at line 408). Without a `fromIndex`, `indexOf('verticesLayerRef')` returns line 86 (`< line 367`), so `pinBlock` is `""`! This makes `NX-T1-F04-03` fail unconditionally even on compliant M2 code (and makes `!/border-radius\s*:\s*12px/.test(pinBlock)` pass vacuously).
   - `tests/nextjs-tier1-features.js:387-392` (`NX-T1-F04-01`) executes:
     `const draftSection = mapSrc.slice(mapSrc.indexOf("mode === 'PIN_SERVICE'")); ... draftSection.slice(0, 1800)`
     In `UnifiedVillageGisMap.tsx`, `"mode === 'PIN_SERVICE'"` first matches `if (st.mode === 'PIN_SERVICE')` at **line 183**, ~10,000 characters above the draft marker rendering block at **line 412** (`if (mode === 'PIN_SERVICE')`)! Thus `draftSection.slice(0, 1800)` stops around line 235 and never inspects line 412+.
4. **Mis-Targeted `.indexOf()` Slices in `ThungLomContext.tsx` (False Failures on Compliant M1)**:
   - `tests/nextjs-tier1-features.js:306` (`NX-T1-F03-02`), `tests/nextjs-tier1-features.js:362` (`NX-T1-F03-04`), and `tests/nextjs-tier3-pairwise.js:297` (`NX-T3-P12`) call `ctxSrc.indexOf('handleAddActivityLog')` and `ctxSrc.indexOf('handleToggleLogDone')`.
   - Those match the TypeScript interface declarations in `ThungLomContext.tsx:169-170`, NOT the implementations at `ThungLomContext.tsx:917` and `:936` (which DO call `apiClient.updateActivityLog(...)` and `apiClient.createActivityLog(...)`). In `NX-T3-P12`, the slice covers only lines 169–170!
5. **Overly Coupled Context Regex (`NX-T1-F03-01`, `tests/nextjs-tier1-features.js:272-273`)**:
   - Checks `/\/api\/v1\/plots/.test(ctxSrc) || /fetch.*plots/i.test(ctxSrc)` and `/\/api\/v1\/logs/.test(ctxSrc) || /getActivityLogs|fetchLogs/i.test(ctxSrc)`.
   - `ThungLomContext.tsx:319,378` delegates URLs to `ThungLomApiClient` via `apiClient.listFarmPlots()` and `apiClient.listActivityLogs(activeActor)` (exactly as specified in `PROJECT.md`), causing false failures.
6. **Pin Filter Check Inspects `main.py` Instead of `storage.py` (`NX-T2-F05-05`, `tests/nextjs-tier2-boundaries.js:393-394`)**:
   - Checks `mainPy` for `/approval_status\s*!=\s*["']ALL["']/`, whereas `backend/main.py:753` delegates to `storage.list_service_pins(...)` and the filter sits in `backend/storage.py:1494`.
7. **Object-Spread Test Bug Overriding `historyVisibility` Without Clearing `visibilityMode` (`NX-T1-F11-01`, `NX-T1-F11-03`, `NX-T3-P11`)**:
   - `tests/nextjs-tier1-features.js:1073,1131` and `tests/nextjs-tier3-pairwise.js:259-261` do `{ ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'PRIVATE' }`.
   - Because `INITIAL_FARM_PLOTS[0]` already has `visibilityMode: 'GROUP_ONLY'` and `INITIAL_FARM_PLOTS[1]` has `visibilityMode: 'PRIVATE'`, `canViewActivityLog` (`thunglom.ts:902`) reads `plot.visibilityMode ?? plot.historyVisibility` and uses the stale `visibilityMode`, falsely failing compliant M1 `thunglom.ts`.
8. **Hardcoded State Variable Names (`NX-T2-F04-03`, `tests/nextjs-tier2-boundaries.js:296`)**:
   - Checks `/!pinName\.trim\(\)/` and `/!pinPriceRate\.trim\(\)/` in `frontend/src/app/page.tsx`.
   - `app/page.tsx:95-96,170` already validates `if (!newPinName.trim() || !newPinPriceRate.trim() || !newPinDescription.trim())` using `newPinName`/`newPinPriceRate`.

### 1.3 Verified Positive Aspects
- **Legacy Preservation & Filtering**: All 152 legacy tests untouched and pass; `hasToken()` + `NX-F*`/`NX-M*` normalization works cleanly with zero `F1` vs `F10` collision.
- **API Interface Contracts (`PROJECT.md` §1–§5)**: Every live HTTP path, method, `X-Actor-*` header, request/response field name, and expected status (`200`, `201`, `403`, `404`, `409`, `422`) in `nextjs-tier1..4*.js` matches `PROJECT.md § Interface Contracts` and `backend/schemas.py`.
- **R6-B & R6-C Precision**: `validateR6B_NoSaleCertificate` and `validateR6C_FormalThai` accurately catch forbidden items while allowing `"แอดมิน"` and `"ปักหมุด"`.
- **Structural Thresholds**: `60` T1 + `60` T2 (5 per `NX-F1..NX-F12`) + `15` T3 + `6` T4 = `141` Next.js tests + `152` Legacy = `293` total.

---

## 2. Logic Chain

1. Every live HTTP contract (paths, methods, headers, schemas, status codes) aligns accurately with `PROJECT.md § Interface Contracts`.
2. However, in offline mode (the only mode runnable inside the current sandbox, and also checked whenever `--live` is not forced), **8 defects** across `nextjs-harness.js` and `nextjs-tier1..3*.js` produce **false failures on compliant M1 code** (`ThungLomContext.tsx`, `thunglom.ts`, `backend/main.py`, `backend/storage.py`), **would fail forever on compliant M2 code** (`UnifiedVillageGisMap.tsx`, `app/page.tsx`), and **trigger R6-A false positives on non-menu/non-tab/non-filter Like buttons** (`CommunityRosterPanel.tsx:1492,1550`).
3. Therefore, the test suite cannot pass cleanly once M1–M5 complete unless these test-side defects are fixed -> Verdict MUST be **`REQUEST_CHANGES`**.

---

## 3. Caveats

- Live FastAPI (`:8000` / `:18000`) and Live Next.js (`:3000`) HTTP paths could not be executed inside this sandbox due to `EACCES` on Python and localhost sockets; live HTTP parity was verified statically against `backend/main.py`, `backend/schemas.py`, `backend/storage.py`, and `PROJECT.md`.
- Note on `login/page.tsx:302,310,461,462` (`(5 คน)`, `(20 คน)`): `app/login/page.tsx` is listed in M5 scope in `PROJECT.md`, so M5 may update it, whereas `CommunityRosterPanel.tsx:1492,1550` (`ถูกใจ ({post.likes})` / `ถูกใจ ({cmt.likes})`) are reaction buttons clearly outside R6-A ("เมนู แท็บ หรือตัวกรอง").

---

## 4. Conclusion

**Verdict: `REQUEST_CHANGES`**

Require the E2E Test Writer to fix these **8 findings** before approval:
1. **[Critical] `tests/nextjs-harness.js:616-644` (`validateR6A_NoParenthesizedCounts`)**: Narrow scope / exclude non-menu, non-tab, non-filter UI buttons (specifically reaction/Like buttons such as `ถูกใจ ({post.likes})` and `ถูกใจ ({cmt.likes})` in `CommunityRosterPanel.tsx:1492,1550`, and consider quick-login/non-filter `<option>`/`<button>` labels per R6 "บนเมนู แท็บ หรือตัวกรอง").
2. **[Critical] `tests/nextjs-tier1-features.js:387,407` (`NX-T1-F04-01`, `NX-T1-F04-03`)**: Fix mis-targeted `.indexOf()` slices on `UnifiedVillageGisMap.tsx`:
   - Line 387: anchor at `if (mode === 'PIN_SERVICE')` (or `verticesLayerRef`), not `"mode === 'PIN_SERVICE'"` which hits `st.mode === 'PIN_SERVICE'` at line 183.
   - Line 407: use `indexOf('verticesLayerRef', startIdx)` (passing `startIdx`), not `indexOf('verticesLayerRef')` which hits line 86 (`< line 367`) and yields `""`.
3. **[Critical] `tests/nextjs-tier1-features.js:834` (`NX-T1-F07-04`), `tests/nextjs-tier2-boundaries.js:184-185,514,539` (`NX-T2-F02-03`, `NX-T2-F07-03`, `NX-T2-F07-04`), `tests/nextjs-tier3-pairwise.js:341` (`NX-T3-P14`)**: Replace order-dependent `mainPy.slice(indexOf('def A'), indexOf('def B'))` with a helper `extractPyFn(mainPy, 'def_name')` that slices from `def <name>` up to the next `\ndef ` / `\n@app.` (or EOF), and accept Python set `{...}` as well as tuple `(...)` in `NX-T2-F02-03:185`.
4. **[Critical] `tests/nextjs-tier1-features.js:272-273,306,362` (`NX-T1-F03-01`, `02`, `04`) & `tests/nextjs-tier3-pairwise.js:297` (`NX-T3-P12`)**:
   - In `NX-T1-F03-01`, accept `apiClient.listFarmPlots` and `apiClient.listActivityLogs` hydration calls in `ThungLomContext.tsx`.
   - In `NX-T1-F03-02`, `04`, and `NX-T3-P12`, match `const handleAddActivityLog` / `const handleToggleLogDone` (or extract TS implementation bodies) instead of matching the TypeScript interface declarations on lines 169–170.
5. **[Major] `tests/nextjs-tier1-features.js:1073,1131` (`NX-T1-F11-01`, `03`) & `tests/nextjs-tier3-pairwise.js:259-261` (`NX-T3-P11`)**: When overriding `historyVisibility` on cloned `INITIAL_FARM_PLOTS` objects, also clear `visibilityMode: undefined` (or test via `normalizeVisibilityMode` / explicit `visibilityMode` omission) so `plot.visibilityMode` doesn't mask `historyVisibility`.
6. **[Major] `tests/nextjs-tier2-boundaries.js:393-394` (`NX-T2-F05-05`)**: Check `nh.readBackendBundle().allPy` (which includes `backend/storage.py`) rather than only `mainPy` for `approval_status != "ALL"`.
7. **[Major] `tests/nextjs-tier2-boundaries.js:296` (`NX-T2-F04-03`)**: Match `(?:newPinName|pinName)\.trim\(\)` and `(?:newPinPriceRate|pinPriceRate)\.trim\(\)` in `app/page.tsx` so the existing `newPinName`/`newPinPriceRate` validation isn't falsely rejected.
8. **[Minor] `tests/nextjs-harness.js:278-294` (`restartSpawnedFastApi`)**: Wait briefly for child `exit` event (rather than fixed 300ms) to avoid Windows port-reuse flakes when live-spawned tests run outside the sandbox.

---

## 5. Verification Method

After the test writer applies fixes, re-run from `d:\งานred\ออกเเบบงาน`:
1. `node tests/test-runner.js --legacy` -> Expect `152/152 passed`, exit `0`.
2. `node tests/test-runner.js --legacy --feature F1` -> Expect `15/15 passed` (`278` skipped), exit `0`.
3. `node tests/test-runner.js --verify-suite` -> Expect `✓ Structural Thresholds Verified`, **0 failures on already-implemented M1 targets (`NX-F1`, `NX-F2`, `NX-F3`, `NX-F5` backend, `NX-F8` backend, `NX-F11` domain logic)**, and **0 false-positive R6-A violations on `CommunityRosterPanel.tsx` Like buttons**.
4. `node tests/test-runner.js --nextjs --live` -> Expect exit `1` (`LIVE_API_UNREACHABLE`) in offline sandbox.
5. `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` -> Expect exit `0`.
- **Invalidation Condition**: Any edits to `tests/*` or `TEST_INFRA.md` invalidate this review and require re-running steps 1–5.
