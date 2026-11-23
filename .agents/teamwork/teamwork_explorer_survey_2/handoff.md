# Phase 0 Survey Handoff: FastAPI Backend, Database & Runtime Survey

> **Summary:** `เวอร์ชันใหม่_NextJS_FastAPI/backend` exposes 18 FastAPI routes backed exclusively by volatile in-memory Python dictionaries (`PLOTS_DB`, `LOGS_DB`, `ISSUES_DB`, `PINS_DB`) with header-based trust auth (`X-Actor-Role`, `X-Actor-Member-Code`, `X-Actor-Name`) and disconnected PostgreSQL/PostGIS DDL in `init_database.sql`. Neither the Next.js server (`:3000`) nor FastAPI (`:8000`) is running on localhost, and significant schema, RBAC, persistence, and workflow gaps block R1–R5.

---

## 1. Observation

### 1.1 Complete File Inventory (Backend, Database, Config & Contracts)

| File Path | Size | Lines | Role / Current Status |
|---|---:|---:|---|
| `เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py` | 29,012 B | 673 | FastAPI app (`v2.2.0`), CORS, in-memory dicts, RBAC helpers, 18 API endpoints |
| `เวอร์ชันใหม่_NextJS_FastAPI/backend/schemas.py` | 6,083 B | 169 | Pydantic v2 domain models (`FarmPlot*`, `ActivityLog*`, `Issue*`, `ServicePin*`, `ExecutiveDashboardResponse`) |
| `เวอร์ชันใหม่_NextJS_FastAPI/backend/requirements.txt` | 59 B | 3 | `fastapi>=0.111.0`, `uvicorn[standard]>=0.30.0`, `pydantic>=2.7.0` (no DB driver listed) |
| `เวอร์ชันใหม่_NextJS_FastAPI/backend/__pycache__/` | — | — | `main.cpython-314.pyc`, `schemas.cpython-314.pyc` (compiled previously under Python 3.14) |
| `เวอร์ชันใหม่_NextJS_FastAPI/init_database.sql` | 10,868 B | 155 | PostgreSQL + PostGIS DDL (7 tables, 8 indexes, 4 `rice_market_trends` rows); **not wired** to `backend/main.py` |
| `เวอร์ชันใหม่_NextJS_FastAPI/เปิดเว็บแบบใหม่.bat` | 750 B | 11 | Launches `python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000` and `npm run dev` on `:3000` |
| `เวอร์ชันใหม่_NextJS_FastAPI/frontend/next.config.mjs` | 301 B | 15 | Proxies `/api/v1/:path*` → `http://localhost:8000/api/v1/:path*` |
| `เวอร์ชันใหม่_NextJS_FastAPI/frontend/package.json` | 1,018 B | 30 | Next.js `^14.2.16`, `dev: next dev -p 3000`, `typecheck: tsc --noEmit` |
| `เวอร์ชันใหม่_NextJS_FastAPI/ts/types.ts` | 7,167 B | 221 | Legacy standalone TS contract (superseded by `frontend/src/types/thunglom.ts`) |
| `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/types/thunglom.ts` | 36,930 B | 917 | Active TS types, `INITIAL_*` client seed arrays, `ThungLomApiClient` (`baseUrl='http://localhost:8000'`) |
| `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/context/ThungLomContext.tsx` | 33,309 B | 832 | Hybrid `localStorage` + partial `ThungLomApiClient` state provider |
| `เวอร์ชันเก่า_HTML/js/data.js` | — | 1,620 | Legacy static HTML app client-side seed data (not used by Next.js/FastAPI) |
| `tests/test-runner.js` (+ `harness.js`, `tier1..4*.js`) | — | — | Node E2E test suite at repo root |

No `.env`, `.db`, `.sqlite`, `.json` storage files, `models.py`, or `database.py` exist under `เวอร์ชันใหม่_NextJS_FastAPI`.

---

### 1.2 Current Database Engine & Persistence Mechanism

1. **Runtime Storage (`backend/main.py:56-130, 528-580`)**:
   - Pure **in-memory Python dicts** initialized at module import:
     - `PLOTS_DB`: 3 plots (`plot-01`, `plot-02`, `plot-03`) owned by `TL-PRE-01` and `TL-MEM-09` with coords near `18.23xx, 100.18xx`.
     - `LOGS_DB`: 1 log (`log-101` on `plot-01`).
     - `ISSUES_DB`: `{}` (empty at startup).
     - `PINS_DB`: 3 pre-approved pins (`pin-mill-01`, `pin-tractor-01`, `pin-suction-01`) with coords near `19.31xx, 99.98xx` and `photo_url: ""`.
   - Zero disk persistence (`sqlite3`, JSON file, PostgreSQL driver absent from `requirements.txt` and `main.py`). All writes are lost when `uvicorn` restarts.

2. **PostgreSQL/PostGIS Schema (`init_database.sql:13-155`)**:
   - Defines 7 tables: `group_members`, `farm_plots` (`GEOMETRY(Polygon, 4326)`, `history_visibility IN ('PUBLIC_ALL','PRIVATE_ALL','SELECTIVE')`), `farming_activity_logs` (`is_public`), `crop_issue_reports` (`target_audience IN ('GROUP_ORG','SYSTEM_ADMIN')`, `resolution_status`, `escalated_to_president`, `escalated_by`), `community_knowledge_posts`, `community_map_pins` (lacks `approval_status`, `created_by`, `approved_by`), and `rice_market_trends` (seeded with `RD6`, `KDML105`, `RD43`, `RD79`).
   - **Disconnected** from `backend/main.py` and missing R2 Auto/Manual escalation, R3 rice variety request/dual-approval tables, and R4 `GROUP_ONLY` visibility.

3. **Frontend Seed & Persistence Divergence (`thunglom.ts`, `ThungLomContext.tsx:25-28, 144-208`)**:
   - Frontend seeds `INITIAL_FARM_PLOTS` (`PLOT-101-A`..`PLOT-105-A`, `memberId: M-101`..`M-105`, coords `19.31xx, 99.98xx`), `INITIAL_ACTIVITY_LOGS` (`LOG-2026-01`..`05`), `INITIAL_ISSUE_REPORTS` (`ISS-2026-00`..`02`), `INITIAL_SERVICE_PINS` (`pin-mill-01`, `pin-tractor-01`, `pin-suction-01`) into browser `localStorage` (`thunglom_nextjs_*_v2`).
   - `ThungLomContext.tsx` **never calls `GET /api/v1/plots`, `GET /api/v1/logs`, `GET /api/v1/issues`, or `GET /api/v1/pins`** to hydrate from FastAPI, and backend seed IDs (`plot-01`, `TL-PRE-01`) do **not** match frontend seed IDs (`PLOT-101-A`, `M-101`).

---

### 1.3 Authentication, Session & Role Identification Mechanism

- **Frontend (`app/login/page.tsx:31-174`, `thunglom.ts:110-146`)**: Mock/local `localStorage` session (`thunglom_nextjs_active_session_v1`) with 5 roles: `ADMIN`, `PRESIDENT`, `VICE_PRESIDENT`, `MEMBER`, `FARMER` (and `DEFAULT_ACCOUNTS` with hardcoded `"password123"`). No backend `/login` endpoint, JWT, or cookie exists.
- **Backend (`main.py`)**: Stateless trust-based HTTP headers:
  - `X-Actor-Role` (`x_actor_role: str = Header(default="FARMER")`)
  - `X-Actor-Member-Code` (`x_actor_member_code: str = Header(default="TL-PRE-01")`)
  - `X-Actor-Name` (`x_actor_name: str = Header(default=...)`)
- **Role normalization (`main.py:351-359`)**:
  ```python
  def normalize_role_tier(role: str) -> str:
      key = (role or "").strip().lower()
      if key == "admin": return "admin"
      if key in ("president", "vice_president"): return "president"
      if key in ("org_member", "member"): return "org_member"
      return "farmer"
  ```
  - **Critical finding**: `PRESIDENT` and `VICE_PRESIDENT` collapse into `"president"`.
- **Ownership check (`main.py:133-145`)**: `verify_plot_ownership_or_admin` allows `ADMIN` or `plot.get("member_id") == actor_member_code`.
- **Header Default Auth Bug (`main.py:201, 241, 260, 281, 308, 328`)**: `x_actor_member_code` defaults to `"TL-PRE-01"`, which is the owner of `plot-01` and `plot-02`. Thus omitting `X-Actor-Member-Code` grants read/write/delete access to `plot-01` and `plot-02` even when `x_actor_role` defaults to `"FARMER"`.

---

### 1.4 Current API Endpoint Catalog (18 Endpoints in `backend/main.py`)

| # | Method & Path | Auth / Role Check | Request Schema / Params | Response Schema & Status | Business Rules & Observations |
|---:|---|---|---|---|---|
| 1 | `GET /health/live` (`main.py:165`) | None | None | `dict` (`200`) | Returns `{"status":"ok","service":"ban-thung-lom-m9-api","version":"2.2.0"}` |
| 2 | `GET /api/v1/plots` (`main.py:170`) | None | `Query: member_id?: str` | `List[FarmPlotResponse]` (`200`) | Filters `PLOTS_DB` by `member_id` if given |
| 3 | `POST /api/v1/plots` (`main.py:178`) | **None** | `FarmPlotCreate` | `FarmPlotResponse` (`201`) | Generates `plot-{ms}`, inserts into `PLOTS_DB` without role/ownership check |
| 4 | `PATCH /api/v1/plots/{plot_id}/manual-size` (`main.py:192`) | `X-Actor-Role`, `X-Actor-Member-Code` | `FarmPlotSizeManualUpdate` | `FarmPlotResponse` (`200`, `403`, `404`) | Blocks `FARMER` if `plot["member_id"] != x_actor_member_code`; note `PRESIDENT`/`VICE_PRESIDENT`/`MEMBER` pass `role_upper == "FARMER"` check! |
| 5 | `PATCH /api/v1/plots/{plot_id}/privacy` (`main.py:232`) | `verify_plot_ownership_or_admin` | `FarmPlotPrivacyUpdate` (`PUBLIC_ALL\|PRIVATE_ALL\|SELECTIVE`) | `FarmPlotResponse` (`200`, `403`, `404`) | Updates `plot["history_visibility"]` |
| 6 | `GET /api/v1/logs` (`main.py:252`) | `can_actor_view_log` | `Query: plot_id?: str` | `List[ActivityLogResponse]` (`200`) | Filters by `plot_id` & plot `history_visibility` (`ADMIN` or owner sees all; `PRIVATE_ALL` hides all; `SELECTIVE` checks `is_public`; `PUBLIC_ALL` checks `is_public`) |
| 7 | `POST /api/v1/logs` (`main.py:272`) | `verify_plot_ownership_or_admin` | `ActivityLogCreate` + `X-Actor-Name` | `ActivityLogResponse` (`201`, `403`, `404`) | Creates `log-{ms}` with `likes=0` |
| 8 | `PATCH /api/v1/logs/{log_id}/visibility` (`main.py:299`) | `verify_plot_ownership_or_admin` | `ActivityLogVisibilityUpdate` (`is_public: bool`) | `ActivityLogResponse` (`200`, `403`, `404`) | Toggles `log["is_public"]` |
| 9 | `DELETE /api/v1/logs/{log_id}` (`main.py:320`) | `verify_plot_ownership_or_admin` | Path `log_id` | `ActivityLogDeleteResponse` (`200`, `403`, `404`) | Deletes from `LOGS_DB` |
| 10 | `POST /api/v1/issues` (`main.py:362`) | `X-Actor-Role`, `X-Actor-Name` | `IssueReportCreate` | `IssueReportResponse` (`201`, `422`) | If `target_audience=="GROUP_ORG"` and (`farmer` or `"ต้นกล้า"` in `issue_type`), requires non-empty `photo_url` (`422`); sets `status="รอดำเนินการ"`, `escalated_to_president=False` |
| 11 | `GET /api/v1/issues` (`main.py:509`) | None | `Query: target_audience?: str` | `List[IssueReportResponse]` (`200`) | Filters by `target_audience` unless `"ALL"` |
| 12 | `PATCH /api/v1/issues/{issue_id}/status` (`main.py:412`) | `normalize_role_tier` != `farmer` | `IssueStatusUpdate` (`รอดำเนินการ\|กำลังตรวจสอบ\|แก้ไขแล้ว`) | `IssueReportResponse` (`200`, `403`, `404`) | If `escalated_to_president` and `status=="แก้ไขแล้ว"`, requires `president` (incl. `vice_president`) or `admin` |
| 13 | `PATCH /api/v1/issues/{issue_id}/escalate` (`main.py:444`) | `normalize_role_tier` != `farmer` | Path `issue_id`, `X-Actor-Name` | `IssueReportResponse` (`200`, `403`, `404`) | Sets `escalated_to_president=True`, `escalated_by`, `status="กำลังตรวจสอบ"` |
| 14 | `GET /api/v1/dashboard/executive` (`main.py:469`) | `normalize_role_tier` in `("president","admin")` | None | `ExecutiveDashboardResponse` (`200`, `403`) | Aggregates `PLOTS_DB` area and `ISSUES_DB` counts (`total_members` hardcoded `28`) |
| 15 | `GET /api/v1/pins` (`main.py:587`) | None | `Query: category?, approval_status?` | `List[ServicePinResponse]` (`200`) | Filters `PINS_DB` |
| 16 | `POST /api/v1/pins` (`main.py:604`) | `can_actor_approve_pins` (`admin`, `president`, `org_member`) | `ServicePinCreate` + `X-Actor-Role`, `X-Actor-Name` | `ServicePinResponse` (`201`) | **Auto-approves** (`APPROVED`) if caller is `admin`/`president`/`org_member`; only `FARMER` gets `PENDING` |
| 17 | `PATCH /api/v1/pins/{pin_id}/approval` (`main.py:632`) | `can_actor_approve_pins` | `ServicePinApprovalUpdate` (`APPROVED\|PENDING\|REJECTED`) | `ServicePinResponse` (`200`, `403`, `404`) | Updates `approval_status` and `approved_by` |
| 18 | `DELETE /api/v1/pins/{pin_id}` (`main.py:656`) | `can_actor_approve_pins` | Path `pin_id` | `{"deleted": True, "pin_id": str}` (`200`, `403`, `404`) | Deletes from `PINS_DB` |

---

### 1.5 Runtime Environment Check (Read-Only)

- **Port 3000 (`next dev`)**: **Not running**. `netstat -ano | Select-String ":3000|:8000"` and `Get-NetTCPConnection -LocalPort 3000,8000` returned empty; `Invoke-WebRequest http://127.0.0.1:3000` failed (`Unable to connect to the remote server`).
- **Port 8000 (FastAPI `uvicorn`)**: **Not running**. `Invoke-WebRequest http://127.0.0.1:8000/health/live` failed (`Unable to connect to the remote server`).
- **Running Processes**: `Get-Process -Name node, python*` returned empty.
- **Node.js / npm**: `node v24.20.0`, `npm 11.19.0`; `เวอร์ชันใหม่_NextJS_FastAPI/frontend/node_modules` exists.
- **Python**: `where python` shows `C:\Python314\python.exe` and `C:\Windows\py.exe`, and `backend/__pycache__/main.cpython-314.pyc` confirms Python 3.14 was used outside the sandbox. However, executing `python`, `C:\Python314\python.exe`, or `cmd /c python` inside this tool sandbox returned `Access is denied` (`UnauthorizedAccessException`), and `fs.existsSync('C:\\Python314\\python.exe')` returned `false` (sandbox restriction). No `.venv` / `venv` exists in the repository.

---

## 2. Logic Chain

1. **Why R1–R5 cannot rely on current backend as-is**:
   - From Obs 1.2, `backend/main.py` has no disk/DB persistence and its seed IDs (`plot-01`, `TL-PRE-01`) mismatch `thunglom.ts` (`PLOT-101-A`, `M-101`). Meanwhile `ThungLomContext.tsx` never hydrates from FastAPI GET endpoints and only invokes 6 of 18 backend routes (`POST /plots`, `PATCH /plots/{id}/manual-size`, `PATCH /plots/{id}/privacy`, `PATCH /logs/{id}/visibility`, `POST /issues`, `POST /pins`, `PATCH /pins/{id}/approval`).
2. **Exact R1 Gaps (Service Pins)**:
   - Obs 1.4 (#16): `create_service_pin` auto-approves pins for `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` (`approval_status = "APPROVED"`). R1 explicitly requires every newly created pin to enter status `"รอตรวจสอบ"` (`PENDING` / `รอตรวจสอบ`), remain visible on the map as a circular marker in `"รอตรวจสอบ"` state, and transition to `"ยืนยันแล้ว"` (`APPROVED` / `ยืนยันแล้ว`) only after a separate verification call by an eligible reviewer (`MEMBER`, `PRESIDENT`, `VICE_PRESIDENT` — and optionally `ADMIN`).
   - Also `ServicePinApprovalUpdate` / `ServicePinResponse` use `"APPROVED" | "PENDING" | "REJECTED"` without Thai status labels (`"รอตรวจสอบ"` / `"ยืนยันแล้ว"`), and `DELETE /api/v1/pins/{pin_id}` is never called by frontend (`VillageServicePinsPanel.tsx:185`).
3. **Exact R2 Gaps (Issue Progress Stepper, Group Member Review & Auto/Manual Escalation)**:
   - Obs 1.4 (#10, #12, #13): `IssueReportCreate` and `IssueReportResponse` lack:
     - Explicit workflow stage / stepper field (e.g., `workflow_stage`: submitted → group member reviewed → escalated to president & vice president → in progress → resolved).
     - Group member review tracking (`group_reviewed: bool`, `group_reviewed_by`, `group_reviewed_at`, `group_review_note`) mandatory **before** forwarding to president & vice president.
     - Forwarding mode fields (`escalation_mode: Literal["AUTO", "MANUAL"]`, `forward_to_executives: bool` / manual confirmation state). Currently `escalate_issue_to_president` (`main.py:449`) does not enforce prior group-member review or support Auto vs Manual semantics, and `update_issue_status` (`main.py:422`) lets `MEMBER` skip straight to `"แก้ไขแล้ว"` when unescalated, whereas R2 states president, vice president, and admin update progress after escalation/routing.
     - Frontend `handleUpdateIssueStatus` and `handleEscalateIssueToPresident` (`ThungLomContext.tsx:740-781`) do not call backend at all.
4. **Exact R3 Gaps (Rice Variety Request -> Dual Approval by President & Vice President -> Admin Add)**:
   - Obs 1.2 & 1.4: Zero rice variety tables, schemas, or endpoints exist in `backend/main.py` or `backend/schemas.py`. Frontend hardcodes `RD43`, `KDML105`, `RD6`, `RD79`, `RICEBERRY` across 6+ components.
   - Obs 1.3: `normalize_role_tier` (`main.py:355-356`) merges `"president"` and `"vice_president"` into `"president"`. For R3 dual approval, backend **must** check exact roles `PRESIDENT` vs `VICE_PRESIDENT` independently so one cannot satisfy both approvals.
   - Required endpoints/models:
     - `RICE_VARIETIES` store (seeded with `RD43`, `KDML105`, `RD6`, `RD79`, `RICEBERRY`) + `GET /api/v1/rice-varieties`.
     - `RICE_VARIETY_REQUESTS` store + `GET/POST /api/v1/rice-variety-requests`.
     - Approval endpoint (`PATCH /api/v1/rice-variety-requests/{id}/approve`) enforcing distinct `PRESIDENT` and `VICE_PRESIDENT` sign-off (`president_approved`, `vice_president_approved`).
     - Admin publish endpoint (`POST /api/v1/rice-variety-requests/{id}/publish` or `add`) enforcing `ADMIN` role AND blocking (`400`/`403`/`409`) unless BOTH `president_approved` and `vice_president_approved` are `True`.
5. **Exact R4 Gaps (Plot Checklists per Member & Plot with `PRIVATE`, `GROUP_ONLY`, `PUBLIC` 3-Tier Sharing)**:
   - Obs 1.4 (#6–#9) & 1.3:
     - Current backend uses `HistoryVisibilityMode = "PUBLIC_ALL" | "PRIVATE_ALL" | "SELECTIVE"` + `is_public: bool`. There is **no `GROUP_ONLY`** tier distinguishing logged-in group members/farmers/executives (`FARMER`, `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`) from `PUBLIC`/guest viewers!
     - `GET /api/v1/logs` filters only by `plot_id` (not `member_id`), and defaults `x_actor_member_code="TL-PRE-01"`, leaking `plot-01`/`plot-02` private logs to unauthenticated callers.
     - `PATCH /api/v1/plots/{plot_id}/manual-size` (`main.py:212`) only checks `if role_upper == "FARMER"`, inadvertently allowing `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT` to edit another owner's plot size; and `ThungLomContext.tsx` does not sync `handleAddActivityLog` (`POST /api/v1/logs`) or `handleToggleLogDone` (`PATCH /api/v1/logs/{id}` missing entirely).
6. **Exact R5 Gaps (Backend-Frontend Sync & Durable Storage)**:
   - `backend/main.py` needs durable storage (e.g., SQLite via Python stdlib `sqlite3` or JSON persistence file in `backend/`, plus updated `init_database.sql` for PostgreSQL parity), unified seed IDs matching `thunglom.ts`, and `ThungLomApiClient` methods for all new/missing endpoints (`GET` hydration, logs CRUD/toggle, issues status/review/escalate, pins delete, rice varieties & requests).

---

## 3. Caveats

- Because `C:\Python314\python.exe` returned `Access is denied` inside the agent sandbox, Python package versions installed globally (`fastapi`, `uvicorn`, `pydantic`, `pytest`) and live `uvicorn` startup could not be executed inside this sandbox; observations on Python version (`3.14`) rely on `where python` and `__pycache__/*.cpython-314.pyc`.
- `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/UnifiedVillageGisMap.tsx` and `ServicePinsLeafletMap.tsx` were not read in full (handled by Explorer 1); only rice-variety/API references were grepped across `frontend/src/`.
- No source files were modified; all observations reflect the repository state at `2026-11-21T07:08:00Z`.

---

## 4. Conclusion

The existing FastAPI backend (`เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py`, `schemas.py`) is an in-memory v2.2.0 prototype with 18 endpoints that is only partially wired to `ThungLomContext.tsx`, lacks disk/SQL persistence, uses mismatched seed IDs, and has a default `X-Actor-Member-Code: TL-PRE-01` bypass. To satisfy R1–R5, the implementation phase must:
1. Add durable persistence (SQLite/JSON in `backend/` with optional PostgreSQL DDL updates in `init_database.sql`) and align seed IDs/records with `thunglom.ts`.
2. Fix header auth defaults (default guest/public actor instead of `TL-PRE-01`) and separate `PRESIDENT` vs `VICE_PRESIDENT` in role checks.
3. Update R1 (`/api/v1/pins` POST to start as `PENDING`/`รอตรวจสอบ` without auto-approve, plus verification endpoint/rules for `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`).
4. Extend R2 (`/api/v1/issues` schemas & endpoints for progress stepper stages, mandatory group-member review before escalation, `AUTO`/`MANUAL` forwarding modes, and executive/admin status updates).
5. Build R3 (`/api/v1/rice-varieties` and `/api/v1/rice-variety-requests` with strict dual-approval by both `PRESIDENT` and `VICE_PRESIDENT` before `ADMIN` can publish to active varieties).
6. Extend R4 (`PRIVATE` / `GROUP_ONLY` / `PUBLIC` visibility enforcement across `PUBLIC`/guest vs group roles vs owner/`ADMIN`, `member_id` & `plot_id` filtering, and `POST`/`PATCH`/`DELETE` log sync including `done` toggle).

---

## 5. Verification Method

1. **Inspect backend files directly**:
   - `เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py` (lines 1–673)
   - `เวอร์ชันใหม่_NextJS_FastAPI/backend/schemas.py` (lines 1–169)
   - `เวอร์ชันใหม่_NextJS_FastAPI/init_database.sql` (lines 1–155)
   - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/types/thunglom.ts` (lines 612–917)
   - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/context/ThungLomContext.tsx` (lines 131–832)
2. **Check localhost runtime (from host/terminal)**:
   - `netstat -ano | Select-String ":3000|:8000"`
   - `Invoke-WebRequest http://127.0.0.1:8000/health/live` and `http://127.0.0.1:3000`
3. **Project verification commands (post-implementation)**:
   - `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck`
   - `node tests/test-runner.js`
   - FastAPI `TestClient` / HTTP endpoint checks verifying status codes (`200`, `201`, `403`, `409`, `422`), RBAC enforcement (`PRESIDENT` + `VICE_PRESIDENT` dual approval), and `PRIVATE`/`GROUP_ONLY`/`PUBLIC` isolation.
4. **Invalidation conditions**:
   - Any external startup of `uvicorn` on `:8000` or `next dev` on `:3000` after `2026-11-21T07:08:00Z` invalidates Section 1.5 runtime status.
