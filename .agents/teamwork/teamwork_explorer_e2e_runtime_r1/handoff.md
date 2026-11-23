# Runtime & Environment Investigation Handoff (E2E Testing Track)

**Summary**: Python (`C:\Python314\python.exe` and `C:\Windows\py.exe`) exists on the Windows host but is strictly blocked by sandbox ACLs (`Access is denied` / exit `101`) inside the agent execution environment, and neither FastAPI (`:8000`) nor Next.js (`:3000`) is currently active; meanwhile Node `v24.20.0`, `tsc --noEmit`, and the `typescript` compiler API (`node_modules/typescript/lib/typescript.js`) execute cleanly. Accordingly, `tests/nextjs-harness.js` should implement an explicit, non-cheating 3-mode architecture (Live FastAPI, Live Next.js, and Offline/Restricted-Sandbox) that preserves all 152 legacy tests, runs real HTTP/UI checks whenever live servers or host Python are available, runs real `tsc --noEmit` + in-memory `ts.transpileModule` execution + TS AST / backend source-contract checks offline, and **fails loudly** (never faking a pass) if `--live` is requested without reachable servers.

---

## 1. Observation

### 1.1 Mandatory Pre-Read & Workspace Layout
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md`: Exists (42 lines). Defines R1–R6 and Acceptance Criteria (`npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck`, `node tests/test-runner.js`, live FastAPI + `http://localhost:3000`).
- `d:\งานred\ออกเเบบงาน\PROJECT.md`: Exists (129 lines). Defines Milestones M1–M6, E2E Track, and Interface Contracts §1–§5.
- `d:\งานred\ออกเเบบงาน\GEMINI.md`: **Does not exist** (`read_file` returned `file does not exist`). Project rules reside in `d:\งานred\ออกเเบบงาน\AGENTS.md` (36 lines).
- `d:\งานred\ออกเเบบงาน\frontend`: Directory exists at repo root, but `Get-ChildItem -Force "d:\งานred\ออกเเบบงาน\frontend"` returned empty — all active Next.js + FastAPI code lives in `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\`.

### 1.2 Python & FastAPI Runtime Checks
- Batch launcher `เวอร์ชันใหม่_NextJS_FastAPI\เปิดเว็บแบบใหม่.bat:8-9`:
  - `python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000`
  - `cd /d "%~dp0frontend" && npm run dev`
- `เวอร์ชันใหม่_NextJS_FastAPI\backend\requirements.txt:1-3`: `fastapi>=0.111.0`, `uvicorn[standard]>=0.30.0`, `pydantic>=2.7.0`.
- `where.exe python` -> `C:\Python314\python.exe`; `where.exe py` -> `C:\Windows\py.exe`; `where.exe python3` / `where.exe uvicorn` -> not found.
- `Get-ChildItem "C:\Python314"` lists `python.exe`, `pythonw.exe`, `python3.dll`, `python314.dll`, `Scripts`, `Lib`, etc.
- Execution & ACL checks in this sandbox:
  - PowerShell `& "C:\Python314\python.exe" --version`: `Access is denied`
  - PowerShell `python --version`: `Access is denied`
  - PowerShell `py --version`: `Unable to create process using 'C:\Python314\python.exe --version': Access is denied.`
  - `icacls "C:\Python314\python.exe"`: `C:\Python314\python.exe: Access is denied.`
  - `Get-ChildItem "C:\Python314\Lib\site-packages"`: `PermissionDenied ... UnauthorizedAccessException: Access is denied`
  - Node `child_process.spawnSync`:
    - `python --version` -> `status=null, err=ENOENT`
    - `C:\Python314\python.exe --version` (`fs.existsSync` returns `false`) -> `status=null, err=ENOENT`
    - `py --version` (`fs.existsSync('C:\\Windows\\py.exe')` returns `true`) -> `status=101, errOut=Unable to create process using 'C:\Python314\python.exe --version': Access is denied.`
- No `.venv`, `LocalAppData\Programs\Python`, or conda installations were found.

### 1.3 Node, TypeScript, Next.js & Live Port Checks
- `node --version`: `v24.20.0` (built-in global `fetch`, `vm`, `child_process`, `assert`).
- `npm --version`: `11.19.0`.
- `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` (`tsc --noEmit` per `frontend/package.json:11`): exited with code `0` (zero errors).
- `เวอร์ชันใหม่_NextJS_FastAPI\frontend\node_modules\typescript\lib\typescript.js`: exists (`True`). Tested `ts.transpileModule` in Node on `frontend/src/types/thunglom.ts`: successfully compiled TS to CommonJS in-memory and executed exports (`INITIAL_SESSIONS` count `5`, `canApproveServicePins({ role: 'PRESIDENT' }) === true`, `canApproveServicePins({ role: 'FARMER' }) === false`).
- `เวอร์ชันใหม่_NextJS_FastAPI\frontend\next.config.mjs:5-11`: rewrites `/api/v1/:path*` -> `http://localhost:8000/api/v1/:path*`.
- Live port & HTTP checks:
  - `Get-NetTCPConnection -LocalPort 3000,8000` -> empty (no active listeners).
  - Node `fetch('http://127.0.0.1:8000/health/live')` & `fetch('http://127.0.0.1:3000')` -> both `rejected` (`ECONNREFUSED`).

### 1.4 Existing `tests/` Suite & Baseline Inventory (`เวอร์ชันใหม่_NextJS_FastAPI`)
- `node tests/test-runner.js` currently runs **152 tests** (`Tier 1: 65/65`, `Tier 2: 65/65`, `Tier 3: 14/14`, `Tier 4: 8/8`, duration `0.47s`, exit code `0`).
- `tests/harness.js:11`: hardcodes `ROOT_DIR = path.resolve(__dirname, '..', 'เวอร์ชันเก่า_HTML')` — all 152 existing tests target the legacy HTML app only.
- Current `เวอร์ชันใหม่_NextJS_FastAPI` baseline (pre-M1..M5) observed directly:
  - **Backend (`backend/main.py`, `backend/schemas.py`)**:
    - Uses in-memory dicts (`PLOTS_DB` with `plot-01`..`plot-03`, `TL-PRE-01`, `TL-MEM-09`; `LOGS_DB` with `log-101`; `ISSUES_DB`; `PINS_DB`) — no `backend/storage.py` SQLite persistence yet.
    - Default caller headers: `x_actor_role: str = Header(default="FARMER")`, `x_actor_member_code: str = Header(default="TL-PRE-01")` (`main.py:200-201, 240-241, 259-260, 280-281, 307-308, 327-328`) — ownership leak if headers omitted.
    - `update_plot_manual_size` (`main.py:212`) only blocks `role_upper == "FARMER"`, allowing non-owner `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT` to mutate others' plots.
    - `normalize_role_tier` (`main.py:355-356`) collapses `("president", "vice_president")` into `"president"`.
    - `create_service_pin` (`main.py:616, 622`) auto-approves pins for `ADMIN`/`PRESIDENT`/`MEMBER` instead of always creating `"PENDING"`.
    - `pin-mill-01` description (`main.py:537`) still references `"ใบรับรองประวัติการเพาะปลูกข้าว"`.
    - Missing R2/R3/R4 endpoints & schemas: `PATCH /api/v1/issues/{issue_id}/member-review`, `workflow_stage`/`escalation_mode`, `GET /api/v1/rice-varieties`, `GET/POST /api/v1/rice-variety-requests`, `PATCH /api/v1/rice-variety-requests/{req_id}/approve`, `POST /api/v1/rice-variety-requests/{req_id}/publish`, `PATCH /api/v1/logs/{log_id}`, and `'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'` visibility modes.
  - **Database (`init_database.sql`)**:
    - Line 10 still mentions `Digital Rice Sale Verification Certificate`; lacks `rice_varieties`, `rice_variety_requests`, pin `approval_status`, issue `workflow_stage`/`escalation_mode`/`member_reviewed`, and `PRIVATE`/`GROUP_ONLY`/`PUBLIC`.
  - **Frontend (`frontend/src/`)**:
    - Existing App Router pages: `/`, `/certificate` (redirect stub `src/app/certificate/page.tsx`), `/checklists`, `/community`, `/gis`, `/login`, `/pins`, `/reports`, `/smart-engine`, `/weather`. Missing: `/varieties`.
    - `src/components/SaleCertificatePanel.tsx` still exists on disk.
    - `src/types/thunglom.ts:8, 481-497`: `HistoryVisibilityMode` is `'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE'`, and `canViewActivityLog` returns `true` for `PUBLIC_ALL` and `log.isPublic` for `SELECTIVE` without checking `GROUP_ONLY` vs `FARMER`/`PUBLIC`.
    - `src/types/thunglom.ts:849-858`: `createServicePin` fallback auto-approves when `canApproveServicePins(actor)` is true; `submitIssueOrSystemFeedback` (`line 817-820`) omits `X-Actor-Role`.
    - `src/context/ThungLomContext.tsx:145-172`: hydrates only from `localStorage` + `INITIAL_*` (no FastAPI `GET /api/v1/*` hydration), and `handleToggleLogDone`, `handleAddActivityLog`, `handleUpdateIssueStatus`, `handleEscalateIssueToPresident` do not sync to FastAPI.
    - `src/app/page.tsx:128` & `src/components/UnifiedVillageGisMap.tsx:117`: filter `visibleServicePins` to `approvalStatus === 'APPROVED'` only; `UnifiedVillageGisMap.tsx:374-387` renders `40px x 40px` `border-radius:12px` square photo cards instead of circular dots (`จุดวงๆ`).
    - `src/app/reports/page.tsx`: lacks 5-stage Progress Stepper, mandatory member-review step, and `AUTO`/`MANUAL` escalation toggle.
    - `src/app/checklists/page.tsx:251-265`: single plot `<select>` only; lacks member selector/tabs and separated per-plot cards.

---

## 2. Logic Chain

1. **Why Python cannot be relied upon unconditionally inside `node tests/test-runner.js`**:
   - Observation 1.2 proves that although `C:\Python314\python.exe` and `C:\Windows\py.exe` exist on the host, the agent execution sandbox denies access (`Access is denied` / exit `101`).
   - Therefore, if `tests/nextjs-harness.js` unconditionally attempts `spawnSync('python', ...)` and fails on `ENOENT`/`Access is denied`, `node tests/test-runner.js` would be unrunnable inside the sandbox during M1–M5 development. Conversely, if it silently skipped Python HTTP checks and reported PASS when `--live` was requested, that would violate the non-cheating guarantee.

2. **How to design a deterministic, non-cheating 3-mode execution strategy**:
   - **Precondition**: Preserve `tests/harness.js` and `tests/tier1`–`tier4` untouched so all 152 legacy tests keep passing (`0.47s`). Add Next.js + FastAPI verification as modular harness + suites (`tests/nextjs-harness.js` + `tests/tier5-nextjs-fastapi.js` or R1–R6 modules) wired into `tests/test-runner.js` (supporting `--tier 5`, `--track nextjs`, `--live`, `--live-api`, `--live-ui`, `--api-url`, `--ui-url`).
   - **Mode 1 — Live FastAPI Mode**:
     - Triggered when `--live` / `--live-api` is passed OR when `http://127.0.0.1:8000/health/live` (or `process.env.THUNGLOM_API_URL`) responds `200` OR when `probePythonRuntime()` succeeds outside the restricted sandbox.
     - **Isolation**: When `probePythonRuntime()` succeeds and `:8000` is NOT already active, spawn `uvicorn backend.main:app --host 127.0.0.1 --port 18000` with `env.THUNGLOM_DB_PATH` pointing to a fresh `os.tmpdir()` SQLite file (`cwd: 'เวอร์ชันใหม่_NextJS_FastAPI'`), wait for `/health/live`, execute real `fetch` CRUD + RBAC (`200`, `201`, `403`, `409`, `422`) + persistence tests, and tear down the child process + temp DB in `finally`.
     - When an external FastAPI server is already running on `:8000`, use unique test identifiers (e.g. `e2e-${Date.now()}`) and clean up mutable records (`DELETE /api/v1/pins/{id}`, `DELETE /api/v1/logs/{id}`), and **never** use `next build` or mutate production seed records.
     - If `--live` or `--live-api` is set and neither an external server nor `probePythonRuntime()` is available, **fail explicitly** with exit code `1` and exact diagnostic.
   - **Mode 2 — Live Next.js Mode**:
     - Triggered when `--live` / `--live-ui` is passed OR when `http://127.0.0.1:3000` responds.
     - **Safety**: Check port 3000 first; **never** invoke `next build` when port 3000 is active (per R6 & prompt constraint).
     - Fetch SSR HTML for `/`, `/reports`, `/varieties`, `/checklists`, `/community`, `/weather`, `/login` (asserting HTTP `200` and no Next.js error overlays), test `/api/v1/*` proxy rewrite through `:3000/api/v1/plots`, `:3000/api/v1/pins`, `:3000/api/v1/rice-varieties`, and assert HTML invariants (no `(N)` counts in nav/tabs/filters, no certificate UI, formal Thai headers).
     - If `--live` or `--live-ui` is set and `:3000` is unreachable, **fail explicitly** with exit code `1`.
   - **Mode 3 — Offline / Restricted-Sandbox Mode (Default when `:8000` & `:3000` are offline and Python is blocked)**:
     - Observation 1.3 proves Node `v24.20.0`, `npm ... run typecheck` (`tsc --noEmit`), and `node_modules/typescript/lib/typescript.js` all run cleanly in-sandbox.
     - Rather than faking API passes or relying on brittle regexes alone, offline mode runs **4 genuine verification layers**:
       1. **Compiler Gate**: Execute `tsc --noEmit` on `เวอร์ชันใหม่_NextJS_FastAPI/frontend` (or via `typescript/bin/tsc` directly to avoid shell overhead) and require exit code `0`.
       2. **In-Memory TypeScript Execution (`ts.transpileModule`)**: Transpile `src/types/thunglom.ts` (and pure helpers extracted/exported from `ThungLomContext.tsx` such as `calculatePolygonAreaThai`) into CommonJS inside Node, inject a strict `fetch` spy, and genuinely execute:
          - RBAC & privacy matrix (`canViewActivityLog`, `canManagePlot`, `canApproveServicePins`) across all 6 roles × 3 visibility modes + legacy enum mapping.
          - `ThungLomApiClient` contract verification: verify exact HTTP methods, endpoints, `X-Actor-Role`/`X-Actor-Member-Code`/`X-Actor-Name` headers, snake_case JSON bodies, and non-OK response handling (`403`/`409`/`422` must NOT silently report `syncedWithBackend: true`).
       3. **TypeScript Compiler AST Verification (`ts.createSourceFile`)**: Parse `.tsx`/`.ts` files into real ASTs to verify route existence (`/varieties/page.tsx`, etc.), deletion of `SaleCertificatePanel.tsx` + zero dangling imports, JSX UI contracts (circular pin markers for draft + pending + approved pins, 5-stage stepper + Auto/Manual controls on `/reports`, dual-approval workflow UI on `/varieties`, member selector + per-plot cards on `/checklists`, dynamic `riceVarieties` usage instead of hardcoded 5-variety arrays, absence of `(N)` count labels in nav/tabs/filters, and R6 formal Thai checks).
       4. **Backend & SQL Structural Contract Verification**: Inspect `backend/main.py`, `backend/schemas.py`, `backend/storage.py`, and `init_database.sql` for exact route signatures, RBAC separation (`president` vs `vice_president`), `PUBLIC` default headers, SQLite persistence wiring, and DDL parity — while **explicitly printing** `[OFFLINE_ONLY: Live FastAPI HTTP & Live Next.js SSR skipped — run with --live outside sandbox or with servers started via เปิดเว็บแบบใหม่.bat]` in the summary so zero false claims are made.

3. **Why baseline gaps matter right now**:
   - Observation 1.4 shows M1–M5 have not landed yet (`backend/main.py` lacks `storage.py`, R2 `member-review`, R3 `rice-varieties`, R4 `GROUP_ONLY`; `app/varieties/page.tsx` does not exist; `SaleCertificatePanel.tsx` still exists). Therefore, any opaque-box Next.js/FastAPI tests written during E2E Track (before M1–M5 complete) should be expected to **FAIL** on unimplemented R1–R6 features until M1–M5 implement them, while legacy 152 tests continue to pass!

---

## 3. Caveats

- `GEMINI.md` does not exist at `d:\งานred\ออกเเบบงาน\GEMINI.md` (only `AGENTS.md` exists). Any R6 Thai language checks should verify whether `GEMINI.md` exists elsewhere or use the rules referenced in `ORIGINAL_REQUEST.md` §R6 and `PROJECT.md` §F12 (no `(N)` counts in menus/tabs/filters, no rice sale certificate feature, formal Thai while allowing `"แอดมิน"` and `"ปักหมุด"`).
- Because `C:\Python314\Lib\site-packages` also returned `Access is denied` in the sandbox, we could not inspect installed Python package versions inside `C:\Python314`; `probePythonRuntime()` must check `import fastapi, uvicorn, pydantic` at runtime when Python is accessible.
- No Playwright/Puppeteer browser binary was checked or assumed; Live Next.js mode uses pure Node `fetch` against SSR HTML + `/api/v1/*` proxy (zero new npm dependencies, matching `TEST_READY.md` §1).
- If an external FastAPI server is running on `:8000` with persistent `thunglom.db`, tests for endpoints without `DELETE` (e.g., `POST /api/v1/issues`, `POST /api/v1/rice-variety-requests`) will leave uniquely-prefixed test records in the DB unless `THUNGLOM_DB_PATH` is isolated via auto-spawn on ephemeral port `18000`. Prefer auto-spawning on `18000` with a temp `os.tmpdir()` DB whenever Python is executable, and fall back to `:8000` only if `:8000` is already running and Python cannot be spawned (or warn in output).

---

## 4. Conclusion

Implement `tests/nextjs-harness.js` and integrate the new Next.js/FastAPI R1–R6 test tier into `tests/test-runner.js` using the **3-mode deterministic architecture**:

1. **Preserve Legacy Suite**: Keep `tests/harness.js` and `tests/tier1`–`tier4` (152 tests) untouched so `node tests/test-runner.js` remains 100% backward-compatible.
2. **Add CLI Flags to `tests/test-runner.js`**:
   - `--tier <1-5>` (where Tier 5 covers Next.js + FastAPI R1–R6)
   - `--live` (requires BOTH live FastAPI and live Next.js; fails loudly if unreachable)
   - `--live-api` / `--live-ui` (requires FastAPI or Next.js respectively)
   - `--api-url <url>` / `--ui-url <url>` (defaults `http://127.0.0.1:8000`, `http://127.0.0.1:3000`)
3. **Implement `tests/nextjs-harness.js` Capabilities**:
   - `probePythonRuntime()`: Tests `python`, `py`, `C:\Python314\python.exe`, `.venv\Scripts\python.exe` with `['-c', 'import fastapi, uvicorn, pydantic']`. Returns `{ available: boolean, cmd, reason }`.
   - `startIsolatedFastApiServer()`: When `probePythonRuntime().available` is true and no external `--api-url` override is forced, spawns `uvicorn backend.main:app --host 127.0.0.1 --port 18000` with `THUNGLOM_DB_PATH` in `os.tmpdir()`, polls `/health/live`, and guarantees cleanup in `finally`.
   - `probeHttpServer(url)`: Non-destructive `fetch` check with short timeout (`1500ms`). Never runs `next build`.
   - `runFrontendTypecheck()`: Runs `tsc --noEmit` against `เวอร์ชันใหม่_NextJS_FastAPI/frontend/tsconfig.json`.
   - `loadTranspiledTsModule(relPath)`: Uses `เวอร์ชันใหม่_NextJS_FastAPI/frontend/node_modules/typescript/lib/typescript.js` (`ts.transpileModule`) to compile and execute real TS domain/API-client code in Node with a `fetch` spy.
   - `parseTsAst(relPath)`: Uses `ts.createSourceFile` for structural/JSX/contract checks across `frontend/src/`.
   - **Honest Mode Reporting**: Print exact mode matrix (`Live FastAPI`, `Live Next.js`, `Offline TS/AST/Contract`) in the summary banner; never mark unexecuted live HTTP/SSR checks as passed.
4. **Coordinate with M1**: Recommend M1 read `THUNGLOM_DB_PATH = os.environ.get("THUNGLOM_DB_PATH", ...)` in `backend/storage.py` so the test harness can spin up an isolated SQLite DB per test run without ever touching production data.

---

## 5. Verification Method

To independently verify the findings and the test harness strategy:

1. **Verify host Python sandbox status & Node/TypeScript tooling**:
   - `node --version` (expect `v24.x`)
   - `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` (expect exit code `0`)
   - `node tests/test-runner.js` (expect `152/152` passed, exit code `0`)
   - Check live ports before running UI/API tests:
     `node -e "Promise.allSettled([fetch('http://127.0.0.1:8000/health/live'), fetch('http://127.0.0.1:3000')]).then(r => console.log(r.map(x => x.status)))"`
2. **Verify `ts.transpileModule` execution in Node**:
   - Compile and load `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/types/thunglom.ts` via `node_modules/typescript/lib/typescript.js` and assert exported symbols execute cleanly.
3. **Verify Live Mode Integrity (Anti-Cheating Invariant)**:
   - Run `node tests/test-runner.js --tier 5 --live` when `:8000` and `:3000` are stopped and Python is sandbox-blocked -> **MUST exit non-zero (`1`)** with explicit unreachable/sandbox error (invalidation condition: if it exits `0`, the harness is cheating).
   - After M1–M5 complete and `เปิดเว็บแบบใหม่.bat` (or CI server) starts `:8000` and `:3000`, run `node tests/test-runner.js --live` -> **MUST exit `0`** with `Live FastAPI HTTP` and `Live Next.js SSR` executing real `fetch` assertions.
