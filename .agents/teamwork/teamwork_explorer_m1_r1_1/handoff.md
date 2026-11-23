# Handoff Report — Explorer 1 (Milestone M1, Iteration 1: Backend, SQLite Persistence & PostgreSQL DDL)

**Core Summary:** Current `backend/main.py` stores all state in ephemeral in-memory dicts with mismatched `plot-01`/`TL-PRE-01` seeds, defaults unauthenticated callers to `FARMER`/`TL-PRE-01` (and `MEMBER` on `/escalate`), conflates `PRESIDENT` and `VICE_PRESIDENT` in `normalize_role_tier`, omits ownership enforcement for non-`FARMER` roles on `/manual-size`, auto-approves pins for privileged roles, and lacks persistence/endpoints for R2 member-review + Auto/Manual escalation, R3 rice-variety dual-approval, R4 3-level sharing + `PATCH /logs/{log_id}`, and R6 text cleanup. Below is the complete, implementation-ready specification for `backend/storage.py`, `backend/schemas.py`, `backend/main.py`, and `init_database.sql`.

---

## 1. Observation

### 1.1 Pre-Read & Project Rules
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md` (lines 1–42) defines R1–R6 and Acceptance Criteria.
- `d:\งานred\ออกเเบบงาน\PROJECT.md` (lines 1–129) defines exclusive M1 ownership (`backend/main.py`, `backend/schemas.py`, `backend/storage.py`, `init_database.sql`, `ts/types.ts`, `frontend/src/types/thunglom.ts`, `frontend/src/context/ThungLomContext.tsx`) and Interface Contracts §§ 1–5.
- `d:\งานred\ออกเเบบงาน\GEMINI.md` **does not exist** (`read_file` returned `file does not exist`, and recursive `Get-ChildItem -Filter "GEMINI.md"` returned empty). The Thai academic style rules referenced as `GEMINI.md` reside in `d:\งานred\ออกเเบบงาน\.agents\rules\thai-academic-doc-style.md` (lines 1–17).

### 1.2 Backend Current State (`เวอร์ชันใหม่_NextJS_FastAPI/backend/`)
- `backend/requirements.txt` (lines 1–3): `fastapi>=0.111.0`, `uvicorn[standard]>=0.30.0`, `pydantic>=2.7.0`. No SQLAlchemy/psycopg installed; stdlib `sqlite3` is available.
- **Ephemeral Storage & Mismatched Seeds (`backend/main.py:56-130, 528-580`)**:
  - `PLOTS_DB` (`main.py:57-112`) seeds `plot-01`..`plot-03` with `member_id` `"TL-PRE-01"`, `"TL-MEM-09"` and Phrae coordinates (`18.23xx, 100.18xx`), whereas `frontend/src/types/thunglom.ts:110-146, 179-348` seeds `M-101`..`M-105` and `PLOT-101-A`..`PLOT-105-A` with Phayao coordinates (`19.31xx, 99.98xx`).
  - `LOGS_DB` (`main.py:114-128`) has only 1 log (`log-101` on `plot-01`). Meanwhile `thunglom.ts:350-416` has logs only on `PLOT-101-A` and `PLOT-101-B`, and `LOG-2026-01..05` erroneously set `by: 'นายสมศักดิ์ รักนา'` on `นายอานุก`'s plots (`M-101`).
  - `ISSUES_DB` (`main.py:130`) is empty `{}` instead of aligned seeds `ISS-2026-00`..`ISS-2026-02` (`thunglom.ts:418-472`). Notice `thunglom.ts:443, 460` also set `ownerName: 'นายสมศักดิ์ รักนา'` for `PLOT-101-A/B`, and line 464 has `'ข้อเสนอแนะระบบแผนที่และการส่งออกใบรับรอง'` (R6 certificate residual).
  - `PINS_DB` (`main.py:528-580`) seeds `pin-mill-01`, `pin-tractor-01`, `pin-suction-01`, but line 537 states: `"รับซื้อข้าวเปลือกและเมล็ดพันธุ์จากสมาชิกกลุ่ม ม.9 ให้ราคาพิเศษเมื่อแสดงใบรับรองประวัติการเพาะปลูกข้าว"` (R6 violation).
- **Auth Header & RBAC Bugs (`backend/main.py`)**:
  - Lines `200-201, 240-241, 259-260, 280-282, 307-308, 327-328, 370-371, 420, 475, 612-613, 640-641, 662` default `x_actor_role="FARMER"` and `x_actor_member_code="TL-PRE-01"`, allowing headerless callers to impersonate `TL-PRE-01`.
  - Line `451` (`escalate_issue_to_president`) defaults `x_actor_role="MEMBER"`, allowing anonymous callers to escalate issues.
  - Lines `355-356` (`normalize_role_tier`): `if key in ("president", "vice_president"): return "president"` merges both roles and defaults unknown roles to `"farmer"` (line 359).
  - Lines `211-216` (`update_plot_manual_size`): `if role_upper == "FARMER" and plot["member_id"] != x_actor_member_code` leaves `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, and `PUBLIC` unblocked from editing other farmers' plots.
  - Line `184` (`create_farm_plot`) accepts no actor headers and performs no auth/ownership check.
  - No `urllib.parse.unquote` decoding on `x_actor_name` (required when browsers URL-encode Thai characters to satisfy ISO-8859-1 `fetch` header rules).
- **R1–R4 Contract Gaps (`backend/main.py` & `backend/schemas.py`)**:
  - R1 (`main.py:616-625`): `auto_approved = can_actor_approve_pins(x_actor_role)` auto-approves pins instead of always starting at `PENDING`. `delete_service_pin` (`main.py:664`) blocks creators who are `FARMER`.
  - R2 (`main.py:362-467`, `schemas.py:94-126`): Missing `workflow_stage`, `escalation_mode`, `member_reviewed*`, `manual_forward_confirmed`, `escalated_at`, `updated_by`, `updated_at`; missing `PATCH /api/v1/issues/{issue_id}/member-review`; `/escalate` lacks `member_reviewed` `409` guard and `forward_to_executives` body; `/status` allows `MEMBER` (violates R2 executive/admin-only update) and lacks `409` guard requiring `member_reviewed` + `escalated_to_president`.
  - R3: `rice_varieties` and `rice_variety_requests` schemas, storage, and all 5 endpoints are absent.
  - R4 (`schemas.py:11`, `main.py:148-163, 252-349`): `HistoryVisibilityMode` uses legacy `PUBLIC_ALL | PRIVATE_ALL | SELECTIVE` instead of `PRIVATE | GROUP_ONLY | PUBLIC` (with legacy normalization); `GET /api/v1/logs` lacks `member_id` query param; `PATCH /api/v1/logs/{log_id}` and `PATCH /api/v1/plots/{plot_id}` do not exist (`ThungLomContext.tsx:579, 590` only mutate local React state).
- **R6 & PostgreSQL DDL (`init_database.sql`)**:
  - Lines `6-10` contain spoken Thai (`"เช็คดู"`, `"ดูว่ามีกี่ไร่"`, `"กันลืม"`) and line 10 explicitly lists `"ตัวเช็คประวัติเอาไปแสดงเวลาไปขายข้าว (Digital Rice Sale Verification Certificate)"`.
  - Missing `rice_varieties` and `rice_variety_requests` tables, R1 `approval_status`/`created_by`/`approved_by`/`approved_at` columns on `community_map_pins`, R2 `workflow_stage`/`escalation_mode`/`member_reviewed*` columns on `crop_issue_reports`, and R4 `PRIVATE`/`GROUP_ONLY`/`PUBLIC` `CHECK` values on `farm_plots`.
- **Python Execution & Live Port Check**:
  - Inside sandbox (`BypassSandbox: false`): `python --version` and `Get-Command python` fail with `Access is denied` (`UnauthorizedAccessException`).
  - With `BypassSandbox: true`: `C:\Python314\python.exe` runs cleanly (`Python 3.14.7`, `fastapi: 0.165.0`, `pydantic: 2.14.4`, `sqlite3: 3.50.4`).
  - Live listeners detected via `Get-NetTCPConnection`: port `3000` (`PID 31648`) and port `8000` (`PID 34644`).

---

## 2. Logic Chain

1. **Why SQLite in `backend/storage.py`?** `requirements.txt` contains only FastAPI/Uvicorn/Pydantic (no Postgres driver or ORM), and `backend/` has no DB file. Using stdlib `sqlite3` at `Path(__file__).resolve().parent / "thunglom.db"` with `WAL` mode, `foreign_keys=ON`, `check_same_thread=False`, context-managed connections, and per-table empty-check seeding provides zero-dependency durability across restarts regardless of `uvicorn` working directory.
2. **Why URL-decode `X-Actor-Name` + default to `PUBLIC`/`""`/`ผู้เยี่ยมชม`?** Browser `fetch()` throws `TypeError` on non-ISO-8859-1 header strings (Thai names), so `ThungLomApiClient` must `encodeURIComponent(name)` and FastAPI must `urllib.parse.unquote(x_actor_name)`. Changing defaults from `FARMER`/`TL-PRE-01` (and `MEMBER` on `/escalate`) to `PUBLIC`/`""`/`ผู้เยี่ยมชม` eliminates anonymous ownership leaks.
3. **Why split `PRESIDENT` and `VICE_PRESIDENT` in `normalize_role_tier`?** `main.py:355-356` maps both to `"president"`, making it impossible to distinguish whether the president or vice president approved an R3 rice variety request. Separating `"president"` vs `"vice_president"` (and returning `"public"` instead of `"farmer"` for unrecognized/empty roles) enforces strict R3 dual-approval and prevents unauthenticated `POST /pins` or `POST /rice-variety-requests`.
4. **Why add `PATCH /api/v1/plots/{plot_id}` and `PATCH /api/v1/logs/{log_id}`?** `ThungLomContext.tsx` supports plot color/points edits (`updatePlotPoints`, `handleUpdatePlotColor`) and checklist `done` toggling (`handleToggleLogDone`), which currently stay local-only. Exposing these two ownership-guarded endpoints completes Context-to-SQLite synchronization.
5. **Why keep legacy enum normalization for `history_visibility`?** Existing seeds/tests may pass `PUBLIC_ALL`/`SELECTIVE`/`PRIVATE_ALL`. Accepting both canonical (`PUBLIC`/`GROUP_ONLY`/`PRIVATE`) and legacy enums in Pydantic validators while normalizing to canonical values preserves backward compatibility and enforces R4 3-level sharing.

---

## 3. Specification for Milestone M1

### 3.1 `backend/storage.py` (SQLite Persistence -> `backend/thunglom.db`)

- **Database path & connection management**:
  ```python
  DB_PATH = Path(__file__).resolve().parent / "thunglom.db"

  @contextmanager
  def get_conn(db_path: Path = DB_PATH):
      conn = sqlite3.connect(str(db_path), check_same_thread=False, timeout=10.0)
      conn.row_factory = sqlite3.Row
      conn.execute("PRAGMA foreign_keys = ON;")
      conn.execute("PRAGMA journal_mode = WAL;")
      try:
          yield conn
          conn.commit()
      except Exception:
          conn.rollback()
          raise
      finally:
          conn.close()
  ```
- **SQLite DDL (6 tables + indexes)**:
  1. `plots`: `id TEXT PRIMARY KEY`, `member_id TEXT NOT NULL`, `user_id TEXT NOT NULL DEFAULT ''`, `owner_name TEXT NOT NULL`, `owner_role TEXT NOT NULL DEFAULT 'สมาชิกกลุ่ม'`, `name TEXT NOT NULL`, `rice_variety TEXT NOT NULL DEFAULT 'RD43'`, `color TEXT NOT NULL DEFAULT '#059669'`, `stroke_color TEXT NOT NULL DEFAULT ''`, `fill_opacity REAL NOT NULL DEFAULT 0.25`, `start_date TEXT NOT NULL DEFAULT ''`, `rai INTEGER NOT NULL DEFAULT 0`, `ngan INTEGER NOT NULL DEFAULT 0`, `wah INTEGER NOT NULL DEFAULT 0`, `decimal_rai REAL NOT NULL DEFAULT 0.0`, `area_sqm REAL NOT NULL DEFAULT 0.0`, `points_json TEXT NOT NULL`, `lock_frame_on_manual_size INTEGER NOT NULL DEFAULT 0`, `manual_size_note TEXT NOT NULL DEFAULT ''`, `history_visibility TEXT NOT NULL DEFAULT 'PUBLIC'`, `profile_photo TEXT NOT NULL DEFAULT ''`.
  2. `activity_logs`: `id TEXT PRIMARY KEY`, `plot_id TEXT NOT NULL REFERENCES plots(id) ON DELETE CASCADE`, `date TEXT NOT NULL`, `stage TEXT NOT NULL`, `title TEXT NOT NULL`, `note TEXT NOT NULL DEFAULT ''`, `done INTEGER NOT NULL DEFAULT 1`, `is_public INTEGER NOT NULL DEFAULT 1`, `photo_url TEXT NOT NULL DEFAULT ''`, `by TEXT NOT NULL`, `likes INTEGER NOT NULL DEFAULT 0`, `liked_by_json TEXT NOT NULL DEFAULT '[]'`.
  3. `issue_reports`: `id TEXT PRIMARY KEY`, `plot_id TEXT NOT NULL`, `plot_name TEXT NOT NULL`, `plot_rai_info TEXT NOT NULL DEFAULT ''`, `plot_coords TEXT NOT NULL DEFAULT ''`, `photo_url TEXT NOT NULL DEFAULT ''`, `target_audience TEXT NOT NULL DEFAULT 'GROUP_ORG'`, `target_label TEXT NOT NULL`, `issue_type TEXT NOT NULL`, `severity TEXT NOT NULL DEFAULT 'ปานกลาง'`, `detail TEXT NOT NULL`, `solution TEXT NOT NULL DEFAULT ''`, `owner_name TEXT NOT NULL`, `owner_member_id TEXT NOT NULL DEFAULT ''`, `date TEXT NOT NULL`, `status TEXT NOT NULL DEFAULT 'รอดำเนินการ'`, `workflow_stage TEXT NOT NULL DEFAULT 'SUBMITTED'`, `escalation_mode TEXT NOT NULL DEFAULT 'MANUAL'`, `member_reviewed INTEGER NOT NULL DEFAULT 0`, `member_reviewed_by TEXT DEFAULT NULL`, `member_reviewed_at TEXT DEFAULT NULL`, `member_review_note TEXT NOT NULL DEFAULT ''`, `escalated_to_president INTEGER NOT NULL DEFAULT 0`, `escalated_by TEXT DEFAULT NULL`, `escalated_at TEXT DEFAULT NULL`, `manual_forward_confirmed INTEGER NOT NULL DEFAULT 0`, `updated_by TEXT DEFAULT NULL`, `updated_at TEXT DEFAULT NULL`, `likes INTEGER NOT NULL DEFAULT 0`, `liked_by_json TEXT NOT NULL DEFAULT '[]'`.
  4. `service_pins`: `id TEXT PRIMARY KEY`, `category TEXT NOT NULL`, `category_label TEXT NOT NULL`, `name TEXT NOT NULL`, `owner_name TEXT NOT NULL`, `phone TEXT NOT NULL DEFAULT ''`, `price_rate TEXT NOT NULL`, `description TEXT NOT NULL`, `lat REAL NOT NULL`, `lng REAL NOT NULL`, `photo_url TEXT NOT NULL DEFAULT ''`, `approval_status TEXT NOT NULL DEFAULT 'PENDING'`, `created_by TEXT NOT NULL`, `created_by_member_id TEXT NOT NULL DEFAULT ''`, `approved_by TEXT DEFAULT NULL`, `approved_at TEXT DEFAULT NULL`, `created_at TEXT NOT NULL`.
  5. `rice_varieties`: `code TEXT PRIMARY KEY`, `name_th TEXT NOT NULL UNIQUE`, `description TEXT NOT NULL DEFAULT ''`, `harvest_days INTEGER DEFAULT NULL`, `is_default INTEGER NOT NULL DEFAULT 0`, `created_by TEXT NOT NULL`, `created_at TEXT NOT NULL`.
  6. `rice_variety_requests`: `id TEXT PRIMARY KEY`, `code TEXT NOT NULL`, `name_th TEXT NOT NULL`, `description TEXT NOT NULL DEFAULT ''`, `harvest_days INTEGER DEFAULT NULL`, `requested_by TEXT NOT NULL`, `requested_by_member_id TEXT NOT NULL DEFAULT ''`, `requested_by_role TEXT NOT NULL`, `requested_at TEXT NOT NULL`, `president_approved INTEGER NOT NULL DEFAULT 0`, `president_approved_by TEXT DEFAULT NULL`, `president_approved_at TEXT DEFAULT NULL`, `vice_president_approved INTEGER NOT NULL DEFAULT 0`, `vice_president_approved_by TEXT DEFAULT NULL`, `vice_president_approved_at TEXT DEFAULT NULL`, `admin_published INTEGER NOT NULL DEFAULT 0`, `published_by TEXT DEFAULT NULL`, `published_at TEXT DEFAULT NULL`, `status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL'`, `rejection_reason TEXT DEFAULT NULL`.
  - Indexes: `idx_plots_member_id`, `idx_logs_plot_id`, `idx_issues_audience`, `idx_pins_status`, `idx_rvr_status`.
- **JSON Serialization**:
  - `points` <-> `points_json` (`json.dumps` / `json.loads`).
  - `liked_by` <-> `liked_by_json` (`json.dumps` / `json.loads`).
  - `plot_coords` stored as `str` (e.g. `'19.31750, 99.98520'`); if a caller supplies a list/tuple, convert to `f"{lat}, {lng}"` or `json.dumps` safely.
- **Idempotent Initialization (`init_db`)**:
  - Run `CREATE TABLE IF NOT EXISTS` for all 6 tables + indexes.
  - Seed each table ONLY when `SELECT COUNT(*) FROM <table>` == `0` (for `plots`, `activity_logs`, `issue_reports`, `service_pins`, `rice_varieties`; `rice_variety_requests` starts empty).
  - Invoke `init_db()` at FastAPI module initialization (and in `lifespan`) so both `uvicorn` and `TestClient(app)` (with or without `with` block) see a ready DB.
- **Aligned Seed Records (matching `thunglom.ts`)**:
  - **Plots (`plots`)**:
    | `id` | `member_id` | `owner_name` | `owner_role` | `rice_variety` | Area (`rai/ngan/wah` / `sqm`) | `history_visibility` | `lock_frame` |
    |---|---|---|---|---|---|---|---|
    | `PLOT-101-A` | `M-101` | `นายอานุก` | `ประธานกลุ่มเมล็ดพันธุ์ข้าว` | `KDML105` | `12/3/0` (`20400.0`, `12.75`) | `GROUP_ONLY` | `True` |
    | `PLOT-101-B` | `M-101` | `นายอานุก` | `ประธานกลุ่มเมล็ดพันธุ์ข้าว` | `RD6` | `8/2/0` (`13600.0`, `8.5`) | `PUBLIC` | `True` |
    | `PLOT-102-A` | `M-102` | `นางสาวดวงใจ ทุ่งล้อม` | `เกษตรกรผู้ผลิตข้าว` | `RD43` | `6/0/0` (`9600.0`, `6.0`) | `PUBLIC` | `False` |
    | `PLOT-103-A` | `M-103` | `นายวัชรา เดชอุปการ` | `รองประธานกลุ่มเมล็ดพันธุ์ข้าว` | `RD6` | `10/2/0` (`16800.0`, `10.5`) | `GROUP_ONLY` | `True` |
    | `PLOT-104-A` | `M-104` | `นายสมศักดิ์ รักนา` | `สมาชิกองค์กร` | `RICEBERRY` | `7/2/0` (`12000.0`, `7.5`) | `PUBLIC` | `False` |
    | `PLOT-105-A` | `M-105` | `นายประเสริฐ พะเยา` | `สมาชิกผู้ผลิตเมล็ดพันธุ์` | `KDML105` | `9/2/0` (`15200.0`, `9.5`) | `PRIVATE` | `True` |
    *(Exact `points`, `color`, `stroke_color`, `fill_opacity`, `start_date`, `manual_size_note` copied verbatim from `thunglom.ts:180-347`.)*
  - **Activity Logs (`activity_logs`)** — multi-plot coverage with matching `by == plot.owner_name` and mixed `PRIVATE` / `GROUP_ONLY` / `PUBLIC` visibility:
    - `PLOT-101-A` (`GROUP_ONLY`, `นายอานุก`): `LOG-2026-01` (`is_public=True`, `done=True`), `LOG-2026-02` (`is_public=False`, `done=True`, internal cost note), `LOG-2026-03` (`is_public=True`, `done=True`), `LOG-2026-05` (`is_public=True`, `done=False`) — fix `by` from `'นายสมศักดิ์ รักนา'` -> `'นายอานุก'`.
    - `PLOT-101-B` (`PUBLIC`, `นายอานุก`): `LOG-2026-04` (`is_public=True`, `done=True`) — fix `by` -> `'นายอานุก'`.
    - `PLOT-102-A` (`PUBLIC`, `นางสาวดวงใจ ทุ่งล้อม`): `LOG-2026-06` (`2026-08-12`, `ระยะแตกกอ`, `is_public=True`, `done=True`, `by='นางสาวดวงใจ ทุ่งล้อม'`).
    - `PLOT-103-A` (`GROUP_ONLY`, `นายวัชรา เดชอุปการ`): `LOG-2026-07` (`2026-09-02`, `ระยะตั้งท้องและออกรวง`, `is_public=True`, `done=True`, `by='นายวัชรา เดชอุปการ'`).
    - `PLOT-104-A` (`PUBLIC`, `นายสมศักดิ์ รักนา`): `LOG-2026-08` (`2026-09-18`, `ระยะตั้งท้องและออกรวง`, `is_public=True`, `done=False`, `by='นายสมศักดิ์ รักนา'`).
    - `PLOT-105-A` (`PRIVATE`, `นายประเสริฐ พะเยา`): `LOG-2026-09` (`2026-09-20`, `ระยะเตรียมดินและเพาะกล้า`, `is_public=False`, `done=True`, `by='นายประเสริฐ พะเยา'`).
  - **Service Pins (`service_pins`)**:
    - `pin-mill-01` (`MILL`, `19.3182, 99.9845`), `pin-tractor-01` (`TRACTOR`, `19.3171, 99.9858`), `pin-suction-01` (`SUCTION`, `19.3163, 99.9871`) aligned to `thunglom.ts:538-609` with `approval_status="APPROVED"` and **R6-clean description** on `pin-mill-01` (`"รับซื้อข้าวเปลือกและเมล็ดพันธุ์จากสมาชิกกลุ่ม ม.9 ราคายุติธรรม ชั่งตวงมาตรฐาน พร้อมลานตากและบริการคัดแยกพันธุ์"`).
  - **Issue Reports (`issue_reports`)**:
    - `ISS-2026-00` (`PLOT-102-A`, `นางสาวดวงใจ ทุ่งล้อม`, `GROUP_ORG`, `workflow_stage="SUBMITTED"`, `escalation_mode="MANUAL"`, `member_reviewed=False`, `escalated_to_president=False`, `manual_forward_confirmed=False`, `status="รอดำเนินการ"`, `plot_coords="19.31750, 99.98520"`).
    - `ISS-2026-01` (`PLOT-101-A`, `owner_name="นายอานุก"`, `owner_member_id="M-101"`, `GROUP_ORG`, `workflow_stage="ESCALATED_TO_EXECUTIVES"`, `escalation_mode="AUTO"`, `member_reviewed=True`, `member_reviewed_by="นายสมศักดิ์ รักนา"`, `escalated_to_president=True`, `escalated_by="นายสมศักดิ์ รักนา"`, `status="กำลังตรวจสอบ"`).
    - `ISS-2026-02` (`PLOT-101-B`, `owner_name="นายอานุก"`, `owner_member_id="M-101"`, `SYSTEM_ADMIN`, **R6-clean `issue_type`**: `"ข้อเสนอแนะระบบแผนที่และข้อมูลขนาดแปลงนา"`, `workflow_stage="RESOLVED"`, `escalation_mode="MANUAL"`, `member_reviewed=True`, `escalated_to_president=True`, `manual_forward_confirmed=True`, `status="แก้ไขแล้ว"`, `updated_by="แอดมินส่วนกลาง"`).
  - **Rice Varieties (`rice_varieties`)**:
    - `RD43` (`ข้าว กข43`, `100` days, `is_default=True`)
    - `KDML105` (`ข้าวขาวดอกมะลิ 105`, `120` days, `is_default=True`)
    - `RD6` (`ข้าวเหนียว กข6`, `130` days, `is_default=True`)
    - `RD79` (`ข้าว กข79`, `115` days, `is_default=True`)
    - `RICEBERRY` (`ข้าวไรซ์เบอร์รี่`, `125` days, `is_default=True`)

### 3.2 Auth Header Defaults & Strict RBAC (`backend/main.py`)

- **Shared Actor Dependency (`get_actor_context`)**:
  - `x_actor_role: str = Header(default="PUBLIC")`
  - `x_actor_member_code: str = Header(default="")`
  - `x_actor_name: str = Header(default="ผู้เยี่ยมชม")`
  - Decode all headers with `urllib.parse.unquote(val).strip()` (handles URL-encoded UTF-8 Thai names from browser `fetch` safely while remaining a no-op for ASCII).
- **`normalize_role_tier(role: str) -> str`**:
  - `"ADMIN"` -> `"admin"`
  - `"PRESIDENT"` -> `"president"`
  - `"VICE_PRESIDENT"` -> `"vice_president"` *(strictly distinct from `"president"`!)*
  - `"MEMBER"` / `"ORG_MEMBER"` -> `"org_member"`
  - `"FARMER"` -> `"farmer"`
  - anything else / `"PUBLIC"` / `""` -> `"public"`
- **Ownership Guard (`verify_plot_ownership_or_admin`)**:
  - Allow if `role_tier == "admin"`.
  - Otherwise require `bool(actor_member_code) and plot.get("member_id") == actor_member_code`; else `403 Forbidden`.
  - Apply to: `PATCH /api/v1/plots/{plot_id}`, `PATCH /api/v1/plots/{plot_id}/manual-size` *(fixes existing bug where `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`/`PUBLIC` bypassed the check)*, `PATCH /api/v1/plots/{plot_id}/privacy`, `POST /api/v1/logs`, `PATCH /api/v1/logs/{log_id}`, `PATCH /api/v1/logs/{log_id}/visibility`, `DELETE /api/v1/logs/{log_id}`.
- **`POST /api/v1/plots` Auth Check**:
  - Require `role_tier != "public"` (`403` for `PUBLIC`).
  - If `role_tier != "admin"`, require `actor_member_code` non-empty and `payload.member_id == actor_member_code` (`403` if spoofing another member's `member_id`).

### 3.3 Endpoints & Schemas (`backend/schemas.py` & `backend/main.py`)

| Route | Method | Allowed Roles | Key Request / Query / Guard / Status Codes |
|---|---|---|---|
| `/health/live` | `GET` | Any | `200` `{status, service, version}` |
| `/api/v1/plots` | `GET` | Any | Query `member_id?`; `200` `List[FarmPlotResponse]` (normalized visibility) |
| `/api/v1/plots` | `POST` | Authenticated (`!= PUBLIC`) | `FarmPlotCreate`; non-admin `member_id` must match actor; `201` / `403` / `422` |
| `/api/v1/plots/{plot_id}` | `PATCH` | Owner or `ADMIN` | `FarmPlotUpdate` (optional `name`, `color`, `stroke_color`, `fill_opacity`, `rice_variety`, `points`, `rai`, `ngan`, `wah`, `decimal_rai`, `area_sqm`, `lock_frame_on_manual_size`, `manual_size_note`, `history_visibility`); `200` / `403` / `404` / `422` |
| `/api/v1/plots/{plot_id}/manual-size` | `PATCH` | Owner or `ADMIN` | `FarmPlotSizeManualUpdate`; computes `area_sqm` & `decimal_rai`; `200` / `403` / `404` |
| `/api/v1/plots/{plot_id}/privacy` | `PATCH` | Owner or `ADMIN` | `FarmPlotPrivacyUpdate` (`PRIVATE`/`GROUP_ONLY`/`PUBLIC`, normalizes legacy); `200` / `403` / `404` |
| `/api/v1/logs` | `GET` | Any (filtered) | Query `member_id?`, `plot_id?`; enforces `can_actor_view_log` (`PRIVATE`: owner/admin only; `GROUP_ONLY`: owner/admin/`MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`; `PUBLIC`: all; individual `is_public=False`: owner/admin only); `200` |
| `/api/v1/logs` | `POST` | Plot Owner or `ADMIN` | `ActivityLogCreate`; `201` / `403` / `404` |
| `/api/v1/logs/{log_id}` | `PATCH` | Plot Owner or `ADMIN` | `ActivityLogUpdate` (optional `done`, `title`, `note`, `stage`, `date`, `is_public`, `photo_url`); `200` / `403` / `404` |
| `/api/v1/logs/{log_id}/visibility` | `PATCH` | Plot Owner or `ADMIN` | `ActivityLogVisibilityUpdate`; `200` / `403` / `404` |
| `/api/v1/logs/{log_id}` | `DELETE` | Plot Owner or `ADMIN` | `200` `ActivityLogDeleteResponse` / `403` / `404` |
| `/api/v1/pins` | `GET` | Any | Query `category?`, `approval_status?`; returns all matching pins (`PENDING` & `APPROVED` visible on map); `200` |
| `/api/v1/pins` | `POST` | Authenticated (`!= PUBLIC`) | `ServicePinCreate`; **ALWAYS** forces `approval_status="PENDING"`, `approved_by=None`, `approved_at=None`; `201` / `403` / `422` |
| `/api/v1/pins/{pin_id}/approval` | `PATCH` | `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` | `ServicePinApprovalUpdate` (`APPROVED`/`REJECTED`/`PENDING`); sets/clears `approved_by` & `approved_at`; `200` / `403` (`FARMER`, `PUBLIC`) / `404` |
| `/api/v1/pins/{pin_id}` | `DELETE` | Pin creator (`member_id` match) or `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`/`ADMIN` | `200` `{deleted, pin_id}` / `403` / `404` |
| `/api/v1/issues` | `GET` | Any | Query `target_audience?`; `200` `List[IssueReportResponse]` |
| `/api/v1/issues` | `POST` | Authenticated (`!= PUBLIC`) | `IssueReportCreate` (includes `escalation_mode: 'AUTO'\|'MANUAL' = 'MANUAL'`); `GROUP_ORG` + (`farmer` or `"ต้นกล้า"` in `issue_type`) requires non-empty `photo_url` (`422`); sets `workflow_stage="SUBMITTED"`, `member_reviewed=False`, `escalated_to_president=False`; `201` / `403` / `422` |
| `/api/v1/issues/{issue_id}/member-review` | `PATCH` | **ONLY `MEMBER`** | `IssueMemberReviewUpdate` (`escalation_mode?`, `note?`); sets `member_reviewed=True`; if `AUTO` -> `escalated_to_president=True`, `workflow_stage="ESCALATED_TO_EXECUTIVES"`, `status="กำลังตรวจสอบ"`; if `MANUAL` -> `escalated_to_president=False`, `workflow_stage="MEMBER_REVIEWED"`, `status="กำลังตรวจสอบ"`; `200` / `403` / `404` |
| `/api/v1/issues/{issue_id}/escalate` | `PATCH` | `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` | Optional `IssueEscalateUpdate` (`forward_to_executives: bool = True`, `escalation_mode?`); **409 Conflict** if `not member_reviewed`; sets `escalated_to_president=True`, `manual_forward_confirmed=True`, `workflow_stage="ESCALATED_TO_EXECUTIVES"` (or keeps `MEMBER_REVIEWED` if `False`); `200` / `403` / `404` / `409` |
| `/api/v1/issues/{issue_id}/status` | `PATCH` | `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` | `IssueStatusUpdate` (`status`, `solution?`, `workflow_stage?`); **409 Conflict** if `not member_reviewed` or `not escalated_to_president`; maps `กำลังตรวจสอบ`->`IN_PROGRESS`, `แก้ไขแล้ว`->`RESOLVED`; `200` / `403` (`MEMBER`, `FARMER`, `PUBLIC`) / `404` / `409` |
| `/api/v1/dashboard/executive` | `GET` | `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` | Computes areas & issue metrics from SQLite; `200` / `403` |
| `/api/v1/rice-varieties` | `GET` | Any | `200` `List[RiceVarietyResponse]` |
| `/api/v1/rice-variety-requests` | `GET` | Any | `200` `List[RiceVarietyRequestResponse]` |
| `/api/v1/rice-variety-requests` | `POST` | Authenticated (`!= PUBLIC`) | `RiceVarietyRequestCreate` (`code`, `name_th`, `description`, `harvest_days?`); **409 Conflict** if `code` or `name_th` exists in `rice_varieties` or active (`!= REJECTED`) `rice_variety_requests`; `201` / `403` / `409` / `422` |
| `/api/v1/rice-variety-requests/{req_id}/approve` | `PATCH` | **ONLY `PRESIDENT` or `VICE_PRESIDENT`** | `RiceVarietyApprovalUpdate` (`decision: 'APPROVE'\|'REJECT'`, `reason?`); `PRESIDENT` sets only `president_approved*`; `VICE_PRESIDENT` sets only `vice_president_approved*`; if both `True` -> `status="READY_FOR_ADMIN"`; `REJECT` -> `status="REJECTED"`; `409` if already `PUBLISHED` or `REJECTED`; `200` / `403` / `404` / `409` |
| `/api/v1/rice-variety-requests/{req_id}/publish` | `POST` | **ONLY `ADMIN`** | No required body; **409 Conflict** if `not (president_approved and vice_president_approved)`, or already `PUBLISHED`, or `REJECTED`, or duplicate variety; inserts into `rice_varieties`, sets `admin_published=True`, `status="PUBLISHED"`; `200` / `403` / `404` / `409` |

### 3.4 `init_database.sql` R6 Cleanup & PostgreSQL DDL Parity

- **R6 Header Comment Cleanup (`init_database.sql:6-10`)**:
  - Replace line 6 `"เช็คดูไร่นาสมาชิกแต่ละคนว่ามีกี่ไร่และดูประวัติการปลูก"` -> `"ระบบตรวจสอบจำนวนพื้นที่เพาะปลูกและประวัติการเพาะปลูกของสมาชิกแต่ละราย"`
  - Replace line 7 `"(กันลืม)"` -> `"(เพื่อป้องกันการหลงลืม)"`
  - **Remove line 10** (`Digital Rice Sale Verification Certificate` / `"ตัวเช็คประวัติเอาไปแสดงเวลาไปขายข้าว"`) and replace with R3/R4 formal summary (`"ระบบคำขอเพิ่มประเภทข้าวใหม่แบบอนุมัติคู่ (ประธานและรองประธาน) และการควบคุมสิทธิ์การเข้าถึงข้อมูล 3 ระดับ"`).
  - Also remove `verified_for_sale` from `group_members` (line 32) if no sale-verification certificate concept remains.
- **PostgreSQL DDL Parity**:
  - `farm_plots.history_visibility`: `DEFAULT 'PUBLIC' CHECK (history_visibility IN ('PRIVATE', 'GROUP_ONLY', 'PUBLIC', 'PUBLIC_ALL', 'PRIVATE_ALL', 'SELECTIVE'))`.
  - `crop_issue_reports`: add `workflow_stage VARCHAR(40) NOT NULL DEFAULT 'SUBMITTED'`, `escalation_mode VARCHAR(10) NOT NULL DEFAULT 'MANUAL' CHECK (escalation_mode IN ('AUTO', 'MANUAL'))`, `member_reviewed BOOLEAN NOT NULL DEFAULT FALSE`, `member_reviewed_by VARCHAR(150)`, `member_reviewed_at TIMESTAMP WITH TIME ZONE`, `member_review_note TEXT`, `escalated_at TIMESTAMP WITH TIME ZONE`, `manual_forward_confirmed BOOLEAN NOT NULL DEFAULT FALSE`, `updated_by VARCHAR(150)`, `updated_at TIMESTAMP WITH TIME ZONE`, `liked_by_json TEXT DEFAULT '[]'`.
  - `farming_activity_logs`: add `liked_by_json TEXT DEFAULT '[]'`.
  - `community_map_pins`: add `approval_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED'))`, `created_by VARCHAR(150)`, `created_by_member_id VARCHAR(40)`, `approved_by VARCHAR(150)`, `approved_at TIMESTAMP WITH TIME ZONE`.
  - Add `rice_varieties` and `rice_variety_requests` tables + indexes matching SQLite schema, plus `INSERT` seeds for the 5 default `rice_varieties` (`RD43`, `KDML105`, `RD6`, `RD79`, `RICEBERRY`) and add `RICEBERRY` to `rice_market_trends`.

### 3.5 Python Execution Environment Notes

- **Sandbox (`BypassSandbox: false`)**: `python` / `Get-Command python` fails with `Access is denied` (`UnauthorizedAccessException`).
- **Elevated (`BypassSandbox: true`)**: `C:\Python314\python.exe` runs `Python 3.14.7`, `fastapi 0.165.0`, `pydantic 2.14.4`, `sqlite3 3.50.4`.
- **Important Note for Implementer**: Port `8000` is currently listening (`PID 34644`) running the old `backend/main.py`. After M1 backend edits, restart or verify the uvicorn process on port `8000` (using `BypassSandbox: true`) so live HTTP/E2E tests hit the updated code rather than the stale process!

---

## 4. Caveats

1. **`GEMINI.md` Path Discrepancy**: `d:\งานred\ออกเเบบงาน\GEMINI.md` does not exist; the Thai academic style rules are at `d:\งานred\ออกเเบบงาน\.agents\rules\thai-academic-doc-style.md`.
2. **Individual `log.is_public=False` vs Plot `history_visibility`**: Specifying `can_actor_view_log` to enforce `if not log_item.get("is_public", True): return False` (for non-owner/non-admin) preserves `PATCH /api/v1/logs/{log_id}/visibility` (`toggle_single_log_visibility`) AND keeps `LOG-2026-02` (`is_public=False` internal cost note) hidden while all default `is_public=True` logs follow the 3-level plot rule (`PRIVATE` / `GROUP_ONLY` / `PUBLIC`).
3. **Seed `ISS-2026-01` Status Label**: `thunglom.ts:449` uses `'กำลังติดตาม'`, whereas `schemas.py:94` and `PROJECT.md:67` define `IssueStatus` as `'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว'`. Backend seed should use `'กำลังตรวจสอบ'` (matching Pydantic `Literal`), and `thunglom.ts` should align to `'กำลังตรวจสอบ'`.
4. **Live Uvicorn Process (`PID 34644`)**: Running on port `8000` right now; must be restarted after M1 backend updates (or run `TestClient` against `backend.main:app` in unit checks).

---

## 5. Conclusion

Milestone M1 backend implementation requires creating `backend/storage.py` (6-table SQLite DB at `backend/thunglom.db` with idempotent aligned seeds matching `thunglom.ts`), refactoring `backend/schemas.py` and `backend/main.py` to fix the `PUBLIC`/`""` auth defaults, strict `PRESIDENT` vs `VICE_PRESIDENT` separation, plot ownership checks, URL-encoded header decoding, and R1–R4 state machines/guards, and updating `init_database.sql` for R6 cleanup and full PostgreSQL DDL parity.

---

## 6. Verification Method

1. **Syntax & Schema Import Check** (with `BypassSandbox: true`):
   ```powershell
   python -c "import sys; sys.path.insert(0, 'เวอร์ชันใหม่_NextJS_FastAPI'); import backend.storage, backend.schemas, backend.main; print('OK')"
   ```
2. **FastAPI `TestClient` Behavioral Verification** (with `BypassSandbox: true`, using temporary `DB_PATH` or clean `thunglom.db`):
   - Verify unauthenticated (`PUBLIC`, no headers) `PATCH /api/v1/plots/PLOT-101-A/manual-size`, `POST /api/v1/plots`, `POST /api/v1/pins`, `PATCH /api/v1/issues/ISS-2026-00/escalate`, and `POST /api/v1/rice-variety-requests` all return `403`.
   - Verify `POST /api/v1/pins` by `MEMBER`/`PRESIDENT`/`ADMIN` returns `201` with `approval_status == "PENDING"`, and `PATCH .../approval` by `FARMER` returns `403`, by `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT` returns `200` (`"APPROVED"`).
   - Verify R2: `PATCH .../status` before `member-review` returns `409`; `PATCH .../escalate` before `member-review` returns `409`; `PATCH .../member-review` by `PRESIDENT`/`FARMER` returns `403`; `MEMBER` review with `AUTO` jumps to `ESCALATED_TO_EXECUTIVES`; `MEMBER` review with `MANUAL` stays at `MEMBER_REVIEWED` and requires `PATCH .../escalate` before `PRESIDENT`/`VICE_PRESIDENT`/`ADMIN` can `PATCH .../status`.
   - Verify R3: `POST /api/v1/rice-variety-requests` -> `POST .../publish` by `ADMIN` before dual approval returns `409`; `PRESIDENT` approve keeps `vice_president_approved == False` and `publish` still returns `409`; `VICE_PRESIDENT` approve flips status to `READY_FOR_ADMIN`; `ADMIN` publish returns `200` and `GET /api/v1/rice-varieties` includes the new variety.
   - Verify R4: `GET /api/v1/logs` as `PUBLIC` and `FARMER` sees `PUBLIC` (`is_public=True`) logs only, not `GROUP_ONLY` or `PRIVATE`; as `MEMBER` sees `PUBLIC` + `GROUP_ONLY`, not `PRIVATE` (`PLOT-105-A`, `LOG-2026-02`); `PATCH /api/v1/logs/{log_id}` toggles `done` for owner/`ADMIN` (`200`) and rejects others (`403`).
   - Verify SQLite persistence across `init_db()` re-invocation and data survival without re-seeding duplicates.
3. **R6 Static Check**:
   - Inspect `backend/main.py`, `backend/storage.py`, and `init_database.sql` for zero occurrences of `ใบรับรอง`, `Certificate`, `เช็คดู`, `กันลืม`, `ดูว่า`.
4. **Invalidation Conditions**: Any test failing `403`/`409`/`201` contract codes, duplicate rows after `init_db()`, or `PRESIDENT`/`VICE_PRESIDENT` cross-mutation invalidates completion.
