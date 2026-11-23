# Handoff Report — Worker (Milestone M1, Iteration 1: Backend Persistence, Contracts & Context Sync)

**Status:** Complete (Hard Handoff)  
**Owner Scope:** Strictly limited to the 7 M1 files (`backend/storage.py`, `backend/schemas.py`, `backend/main.py`, `init_database.sql`, `frontend/src/types/thunglom.ts`, `ts/types.ts`, `frontend/src/context/ThungLomContext.tsx`); `app/*`, `components/*`, and `tests/*` untouched.

---

## 1. Observation

1. **Files Created / Modified (Exclusive M1 Write Scope)**:
   - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\backend\storage.py` (new): stdlib `sqlite3` persistence module (`DB_PATH = Path(__file__).resolve().parent / "thunglom.db"`, `WAL` mode, `foreign_keys = ON`, `check_same_thread=False`, context-managed connections, `THUNGLOM_DB_PATH` override support for isolated tests, idempotent per-table empty-check `init_db()`). Seeds 6 plots (`PLOT-101-A`..`PLOT-105-A`), 14 multi-plot activity logs (`LOG-2026-01`..`LOG-2026-14` across all 6 plots with `by == plot.owner_name`, `LOG-2026-02` `is_public=False`, and `PLOT-101-B`/`PLOT-105-A` logs `is_public=True` so plot-level `PRIVATE` blocking is genuinely exercised), 4 service pins (`pin-mill-01`, `pin-tractor-01`, `pin-suction-01` `APPROVED`, `pin-other-01` `PENDING`), 3 issue reports (`ISS-2026-00`..`ISS-2026-02` with R6-clean `issue_type`), 5 default rice varieties (`RD43`, `KDML105`, `RD6`, `RD79`, `RICEBERRY`), and 1 partial-approval seed request (`RVR-2026-01`, `RD85`, `president_approved=True`, `vice_president_approved=False`, `status='PENDING_APPROVAL'`).
   - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\backend\schemas.py`: Added `CanonicalVisibilityMode` (`PRIVATE` | `GROUP_ONLY` | `PUBLIC`) with `normalize_visibility_mode` validators accepting legacy `PUBLIC_ALL` | `PRIVATE_ALL` | `SELECTIVE`; added `FarmPlotUpdate`, `ActivityLogUpdate`, `EscalationMode`, `IssueWorkflowStage`, `IssueMemberReviewUpdate`, `IssueEscalateUpdate`, updated `IssueStatusUpdate` & `IssueReportResponse`, updated `ServicePinResponse` (`created_by_member_id`, `approved_at`), and added `RiceVarietyResponse`, `RiceVarietyRequestCreate`, `RiceVarietyApprovalUpdate`, `RiceVarietyRequestResponse`.
   - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\backend\main.py`: Replaced ephemeral dicts with `backend.storage`; changed `get_actor_context` defaults to `X-Actor-Role="PUBLIC"`, `X-Actor-Member-Code=""`, `X-Actor-Name="ผู้เยี่ยมชม"` with `urllib.parse.unquote` decoding; strictly separated `"president"` and `"vice_president"` (and defaulted unknown/empty roles to `"public"`) in `normalize_role_tier`; enforced `verify_plot_ownership_or_admin` on `PATCH /api/v1/plots/{plot_id}`, `PATCH /api/v1/plots/{plot_id}/manual-size`, `PATCH /api/v1/plots/{plot_id}/privacy`, and `/api/v1/logs*`; enforced authenticated non-spoofing check on `POST /api/v1/plots`; implemented R1 (`PENDING`-only pin creation + single-verifier approval + creator/board delete), R2 (5-stage issue workflow, `MEMBER`-only `/member-review`, `AUTO`/`MANUAL` `/escalate` with `409` guard, executive/admin `/status` with `409` guards), R3 (`/rice-varieties`, `/rice-variety-requests`, `409` duplicate check, `PRESIDENT`/`VICE_PRESIDENT` isolated `/approve`, `ADMIN`-only `/publish` with dual-approval `409` guard), and R4 (`can_actor_view_log` 3-level matrix + `GET /api/v1/logs?member_id=...&plot_id=...` + `PATCH /api/v1/logs/{log_id}`).
   - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\init_database.sql`: Cleaned lines 6–10 to formal Thai (removed `เช็คดู`, `ดูว่า`, `กันลืม`, `ตัวเช็คประวัติเอาไปแสดงเวลาไปขายข้าว`, `Digital Rice Sale Verification Certificate`, and `verified_for_sale`), added `rice_varieties` + `rice_variety_requests` tables and 5 default + `RICEBERRY` market trend rows, and added R1/R2/R4 columns, constraints, and indexes matching `storage.py`.
   - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend\src\types\thunglom.ts`: Preserved `UserRole` (5 roles) and `HistoryVisibilityMode` (`PUBLIC_ALL | PRIVATE_ALL | SELECTIVE`) + `FarmPlot.historyVisibility?: HistoryVisibilityMode` for zero-breakage M1 compilation; added `ActorRole`, `CanonicalVisibilityMode`, `AnyHistoryVisibilityMode`, `FarmPlot.visibilityMode`, `HISTORY_VISIBILITY_META`, `normalizeVisibilityMode`, `toLegacyVisibilityMode`; added R1 `PIN_CATEGORY_META` (`shortLabel`, `shortSymbol`, `svgPath`) & `PIN_APPROVAL_STATUS_LABEL`, R2 `ISSUE_WORKFLOW_STAGES` & `normalizeIssueWorkflowStage`, R3 `RiceVariety` & `RiceVarietyRequest` + initial seeds; aligned all 6 plots, 14 logs, 3 issues, and 4 pins with `storage.py`; added 10 RBAC helpers matching `backend/main.py`; updated `ThungLomApiClient` to default `baseUrl` to `''` in browser, `encodeURIComponent` actor headers, parse FastAPI `detail` errors, force `PENDING` on `createServicePin` fallback, and expose full GET/PATCH/POST/DELETE methods + snake_case <-> camelCase mappers.
   - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\ts\types.ts`: Synchronized domain contracts, RBAC helpers, `encodeActorHeaderValue` / `buildActorHeaders`, and `ThungLomApiClient` (using `globalThis.process?.env` safe lookup so standalone `tsc --strict` passes without `@types/node`).
   - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend\src\context\ThungLomContext.tsx`: Switched `apiClient` to `new ThungLomApiClient()`; added `riceVarieties`, `riceVarietyRequests`, `isBackendOnline`; added legacy `localStorage` normalization; added startup `Promise.allSettled` FastAPI `GET` hydration for all 6 datasets; added actor-scoped `GET /api/v1/logs` re-fetching on `activeActor` change without clobbering offline cache; enforced `4xx` abort-and-surface-error behavior; wired all existing and new R1–R4 handlers (`handleApproveServicePin`, `handleDeleteServicePin`, `handleMemberReviewIssue`, `handleEscalateIssueToPresident`, `handleUpdateIssueStatus`, `handleRequestRiceVariety`, `handleApproveRiceVarietyRequest`, `handlePublishRiceVariety`, `handleAddActivityLog`, `handleToggleLogDone`, `handleDeleteActivityLog`, `handleChangePlotVisibility`, `handleUpdatePlotColor`, `updatePlotPoints`, `handleUndoPin`, `handleRedoPin`).

2. **Observed Verification Commands & Outputs**:
   - `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck`: Exited `0` (0 errors).
   - `npx --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" tsc --noEmit --strict --target ES2020 --moduleResolution bundler --skipLibCheck "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\ts\types.ts"`: Exited `0` (0 errors).
   - Python verification suite (`BypassSandbox: true`, in-process ASGI caller against `backend.main:app` with isolated `THUNGLOM_DB_PATH` temp SQLite DB + verifying default `backend/thunglom.db` exists): Exited `0`, printed `ALL_M1_VERIFICATIONS_PASSED`.
   - `git status --short`: Confirmed no `app/*`, `components/*`, or `tests/*` files were modified by M1.

---

## 2. Logic Chain

1. **Zero-Breakage TS Compatibility**: Downstream `SaleCertificatePanel.tsx:113` uses `Record<HistoryVisibilityMode, string>` and `app/login/page.tsx:84` uses `Record<UserRole, string>`. Keeping `UserRole` (5 roles) and `HistoryVisibilityMode` (`PUBLIC_ALL | PRIVATE_ALL | SELECTIVE`) intact in `frontend/src/types/thunglom.ts` while introducing `ActorRole`, `CanonicalVisibilityMode`, and `AnyHistoryVisibilityMode` allowed both existing pages and the new canonical 3-level privacy system (`PRIVATE | GROUP_ONLY | PUBLIC`) to compile with 0 errors in M1.
2. **Backend/Frontend Seed & Contract Parity**: Aligning `storage.py` and `thunglom.ts` on `M-101`..`M-105`, `PLOT-101-A`..`PLOT-105-A`, `LOG-2026-01`..`LOG-2026-14`, `ISS-2026-00`..`ISS-2026-02`, `pin-*`, `INITIAL_RICE_VARIETIES`, and `RVR-2026-01`, plus encoding `X-Actor-Name` with `encodeURIComponent` and decoding with `urllib.parse.unquote`, eliminates offline-vs-online ID mismatches and browser `fetch()` `ByteString` crashes on Thai actor names.
3. **Strict RBAC & Workflow Guards**: Separating `president` vs `vice_president` and defaulting empty/unknown roles to `public` in `normalize_role_tier` enabled independent R3 dual-approval (`PRESIDENT` and `VICE_PRESIDENT` flags isolated, `409` on premature `ADMIN` publish), strict R2 5-stage gating (`MEMBER`-only `/member-review`, `409` before review/escalation), R1 `PENDING`-by-default pins, and R4 ownership + 3-level visibility enforcement.

---

## 3. Caveats

1. **Python Test Transport**: `fastapi.testclient.TestClient` (`starlette.testclient`) raised `RuntimeError: The starlette.testclient module requires the httpx2 package to be installed` in `C:\Python314\python.exe`. Backend verification ran the exact FastAPI ASGI application (`backend.main:app`) in-process via an `asyncio` ASGI HTTP scope/receive/send harness against an isolated temp SQLite database (`THUNGLOM_DB_PATH`).
2. **Existing Live `:8000` Process**: Per dispatch instructions, existing processes on `:3000` and `:8000` were not killed. Before live HTTP/E2E tests run against `http://localhost:8000`, the `:8000` `uvicorn` process must be restarted so it loads the updated M1 `backend/main.py` and `backend/storage.py`.
3. **Legacy `<select>` Options in `app/checklists/page.tsx`**: Out of scope for M1 (`M5` owns `app/checklists/page.tsx`); `FarmPlot.historyVisibility` stays populated via `toLegacyVisibilityMode()` alongside canonical `FarmPlot.visibilityMode` until M5 updates the UI dropdown and removes `SaleCertificatePanel.tsx`.

---

## 4. Conclusion

Milestone M1 is complete and verified: SQLite persistence (`backend/storage.py` -> `thunglom.db`), updated FastAPI schemas/endpoints/RBAC (`backend/schemas.py`, `backend/main.py`), PostgreSQL DDL parity + R6 cleanup (`init_database.sql`), zero-breakage TS contracts/RBAC/API client (`frontend/src/types/thunglom.ts`, `ts/types.ts`), and full Context hydration/sync (`frontend/src/context/ThungLomContext.tsx`) all pass TypeScript compilation (`0` errors) and all R1–R6 behavioral and persistence assertions.

---

## 5. Verification Method

1. **Frontend & Shared TS Typechecks**:
   ```powershell
   npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck
   npx --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" tsc --noEmit --strict --target ES2020 --moduleResolution bundler --skipLibCheck "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\ts\types.ts"
   ```
   Expected: both exit with code `0`.
2. **Backend Persistence, Auth/RBAC, R1–R4 State Machines & R6 Static Check** (`BypassSandbox: true`):
   - Import `backend.storage`, `backend.schemas`, `backend.main` and confirm `เวอร์ชันใหม่_NextJS_FastAPI/backend/thunglom.db` initializes idempotently.
   - Exercise ASGI endpoints against an isolated `THUNGLOM_DB_PATH` for: `PUBLIC` `403` defaults, plot ownership on `/manual-size` & `PATCH /plots/{id}`, URL-encoded Thai `X-Actor-Name` decoding, R1 `PENDING`-by-default + single-verifier approval + creator delete, R2 `MEMBER`-only `/member-review` + `AUTO`/`MANUAL` + `409` guards + executive/admin `/status`, R3 dual-approval (`PRESIDENT` vs `VICE_PRESIDENT` isolation + `409` before both approve + `ADMIN` publish), R4 3-level privacy matrix (`PUBLIC`/`FARMER`/`MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`/`ADMIN`/owner + `member_id` filter + `PATCH /logs/{id}`), SQLite durability across `init_db()`, and absence of `ใบรับรอง`, `Certificate`, `เช็คดู`, `กันลืม` across all 7 files.
3. **Invalidation Conditions**: Any TypeScript error in `frontend` or `ts/types.ts`, any `403`/`409`/`201` status mismatch, any `PRESIDENT`/`VICE_PRESIDENT` cross-flag mutation, or duplicate rows on `init_db()` re-run invalidates completion.
