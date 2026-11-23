# Project: ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 (Next.js + FastAPI)

## Architecture
- **Frontend (`เวอร์ชันใหม่_NextJS_FastAPI/frontend`)**: Next.js 14 App Router (`:3000`), React 18, TypeScript (`strict`), Tailwind CSS, Leaflet satellite GIS maps. `next.config.mjs` rewrites `/api/v1/:path*` to `http://localhost:8000/api/v1/:path*`.
- **Global Client State (`src/context/ThungLomContext.tsx`)**: Hydrates from FastAPI `GET /api/v1/*` endpoints on startup (with fallback to aligned seed data + `localStorage` cache when offline), and propagates mutations via `ThungLomApiClient` (`src/types/thunglom.ts`) with actor headers (`X-Actor-Role`, `X-Actor-Member-Code`, `X-Actor-Name`).
- **Backend (`เวอร์ชันใหม่_NextJS_FastAPI/backend`)**: FastAPI (`:8000`), Pydantic v2 schemas (`schemas.py`), SQLite persistence (`storage.py` -> `thunglom.db`) initialized with seed records aligned to frontend `M-101`..`M-105` / `PLOT-101-A`..`PLOT-105-A`, plus PostgreSQL/PostGIS DDL parity in `init_database.sql`.
- **Role Model (5 Authenticated Roles + Guest/Public)**:
  - `ADMIN`: แอดมินระบบ (system configuration, add dual-approved rice varieties, oversee issues/plots)
  - `PRESIDENT`: ประธานกลุ่ม (independent executive role — R1 verify pins, R2 update escalated issues, R3 president approval)
  - `VICE_PRESIDENT`: รองประธานกลุ่ม (independent executive role — R1 verify pins, R2 update escalated issues, R3 vice-president approval)
  - `MEMBER`: สมาชิกกลุ่มหลัก (R1 verify pins, R2 mandatory initial issue screening & Auto/Manual forwarding, R3 submit rice requests)
  - `FARMER`: เกษตรกรเครือข่าย / ผู้ใช้งานทั่วไป (external to internal `GROUP_ONLY` checklists; can submit issues/rice requests/draft service pins pending verification; views `PUBLIC` data)
  - Unauthenticated / `PUBLIC`: Guest view (`PUBLIC` data only; cannot mutate protected resources)

## Feature Inventory

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| F1 | Durable Backend Storage & Aligned Seed | SQLite persistence (`backend/storage.py`) + PostgreSQL DDL parity (`init_database.sql`) + aligned seed IDs (`M-101`, `PLOT-101-A`, etc.) & multi-plot checklist seeds | M1 | Survey E2 / R5 |
| F2 | Auth Header Fix & Strict Role Separation | Default caller role to `PUBLIC`/`""` (fix `TL-PRE-01` ownership leak), separate `PRESIDENT` vs `VICE_PRESIDENT`, fix plot `manual-size` ownership check | M1 | Survey E2 / R3, R4, R5 |
| F3 | Context API Hydration & Mutation Sync | Hydrate `plots`, `logs`, `issues`, `pins`, `riceVarieties`, `riceVarietyRequests` from FastAPI `GET` endpoints and sync all mutations via `/api/v1/*` proxy | M1 | Survey E1, E2 / R5 |
| F4 | Circular Service Pin Markers & Pre-Pin Circle | Render draft pin before confirmation and all saved pins (`PENDING` and `APPROVED`) on `UnifiedVillageGisMap.tsx` as circular dots ("จุดวงๆ") color-coded by category with center icon/symbol and status indicator | M2 | R1 / Survey E1 |
| F5 | Pin Pending-by-Default & Single-Verifier Flow | Force all newly created pins (all roles) to start as `"รอตรวจสอบ"` (`PENDING`), visible on map, clickable for photo/details, and verified to `"ยืนยันแล้ว"` (`APPROVED`) by any one of `MEMBER`, `PRESIDENT`, or `VICE_PRESIDENT` | M1, M2 | R1 / Survey E1, E2 |
| F6 | Issue 5-Stage Progress Stepper UI & Data | Add explicit 5-stage workflow (`รอดำเนินการ` -> `ผ่านการตรวจสอบจากสมาชิกกลุ่ม` -> `ส่งต่อถึงประธานและรองประธาน` -> `กำลังดำเนินการแก้ไข` -> `แก้ไขแล้ว`) and visual Progress Stepper on `app/reports/page.tsx` | M1, M3 | R2 / Survey E1, E2 |
| F7 | Mandatory Member Screening & Auto/Manual Forwarding | Enforce group-member (`MEMBER`) verification before executive escalation; add `AUTO` (auto-forward after member review) vs `MANUAL` (wait for tick/confirm forward) mode; allow `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` to update progress status | M1, M3 | R2 / Survey E1, E2 |
| F8 | Rice Variety Request & Dual Approval Backend/UI | Allow users/members to request new rice varieties; require independent approval from BOTH `PRESIDENT` and `VICE_PRESIDENT`; block `ADMIN` publish until both approve; add `/varieties` workflow UI | M1, M4 | R3 / Survey E1, E2 |
| F9 | Dynamic Rice Variety Propagation Across System | Replace hardcoded 5-variety lists in draw-plot form, edit-plot form, map filters, checklist filters, `WeatherMarketPanel.tsx`, and `CommunityRosterPanel.tsx` with dynamic `riceVarieties` from Context/API | M2, M4, M5 | R3 / Survey E1 |
| F10 | Checklists Member Selector & Per-Plot Cards | Redesign `app/checklists/page.tsx` with member selector/tabs and separated per-plot cards/sections for clear reading and management | M5 | R4 / Survey E1 |
| F11 | 3-Level Sharing Enforcement (`PRIVATE`, `GROUP_ONLY`, `PUBLIC`) | Enforce `PRIVATE` (owner+admin), `GROUP_ONLY` (owner+admin+`MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`), and `PUBLIC` (everyone incl. `FARMER`/guest) across Backend & Frontend, with backward-compatible mapping for legacy enum values | M1, M5 | R4 / Survey E1, E2 |
| F12 | R6 Language, No-`(N)` & No-Certificate Cleanup | Remove all `(N)` counts on menus/tabs/filters, remove `SaleCertificatePanel.tsx` & residual certificate text, enforce formal Thai (`GEMINI.md`) across UI, backend seeds, and SQL comments | M1, M4, M5 | R6 / Survey E1, E3 |
| F13 | E2E & Regression Test Suite (`tests/`) | Preserve all 152 existing tests in `tests/` and add comprehensive opaque-box tests for Next.js + FastAPI R1–R6 workflows runnable via `node tests/test-runner.js` | E2E Track, M6 | Acceptance Criteria |

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Backend Persistence, Contracts & Context Sync | `backend/*`, `init_database.sql`, `frontend/src/types/thunglom.ts`, `ts/types.ts`, `frontend/src/context/ThungLomContext.tsx` | none | IN_PROGRESS (`8e65618f-e3e1-4eea-aa60-36dee024478d`) |
| M2 | Service Pins Circular Map & Plot Variety UI (R1, R3-map) | `UnifiedVillageGisMap.tsx`, `app/page.tsx`, `ServicePinsLeafletMap.tsx`, `VillageServicePinsPanel.tsx` | M1 | PLANNED |
| M3 | Problem Reports Stepper & Auto/Manual Escalation (R2) | `app/reports/page.tsx` | M1 | PLANNED |
| M4 | Rice Variety Request & Dual Approval Workflow (R3, Nav) | `app/varieties/page.tsx`, `components/RiceVarietyWorkflowPanel.tsx`, `components/AppShell.tsx` | M1 | PLANNED |
| M5 | Checklists Redesign, 3-Level Privacy & R6 Cleanup (R4, R6) | `app/checklists/page.tsx`, `app/layout.tsx`, `app/login/page.tsx`, `app/weather/page.tsx`, `app/community/page.tsx`, `components/InteractiveSatelliteMap.tsx`, `components/CommunityRosterPanel.tsx`, `components/WeatherMarketPanel.tsx`, remove `SaleCertificatePanel.tsx` | M1 | PLANNED |
| E2E | E2E Testing Track (Parallel) | `TEST_INFRA.md`, `tests/*` (preserving 152 legacy tests + adding Next.js/FastAPI Tiers 1–4 suite), `TEST_READY.md` | none (requirement-driven) | IN_PROGRESS (`c84840ee-25aa-402b-a25c-ce42c4c8da53`) |
| M6 | Final Milestone (Phase 1: Tiers 1–4 Pass; Phase 2: Tier 5 Hardening) | Full E2E pass (`typecheck`, `node tests/test-runner.js`, live FastAPI + `http://localhost:3000` verification) + adversarial coverage hardening | M1–M5, E2E (`TEST_READY.md`) | PLANNED |

## Interface Contracts

### 1. Actor Headers & Role Normalization
- Headers sent by `ThungLomApiClient`:
  - `X-Actor-Role`: `'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER' | 'PUBLIC'` (default on backend: `'PUBLIC'`)
  - `X-Actor-Member-Code`: member ID e.g. `'M-101'` (default on backend: `''`)
  - `X-Actor-Name`: actor display name (default on backend: `'ผู้เยี่ยมชม'`)
- **Critical Rule**: `PRESIDENT` and `VICE_PRESIDENT` MUST remain distinct roles (`'president'` vs `'vice_president'`) in backend RBAC helpers.

### 2. R1 — Service Pins (`/api/v1/pins`)
- `PinCategory`: `'MILL' | 'TRACTOR' | 'SUCTION' | 'OTHER'`
- `PinApprovalStatus`: `'PENDING' | 'APPROVED' | 'REJECTED'` (UI labels: `PENDING` = `"รอตรวจสอบ"`, `APPROVED` = `"ยืนยันแล้ว"`, `REJECTED` = `"ไม่ผ่านการตรวจสอบ"`)
- `POST /api/v1/pins` (any authenticated role including `FARMER`): ALWAYS creates pin with `approval_status = "PENDING"`, `approved_by = None`.
- `PATCH /api/v1/pins/{pin_id}/approval`:
  - Body: `{ approval_status: 'APPROVED' | 'REJECTED' | 'PENDING' }`
  - Allowed roles: `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT` (and `ADMIN` if system-admin override; `FARMER` and `PUBLIC` -> `403 Forbidden`).
  - When `APPROVED`, records `approved_by` and `approved_at`.
- `DELETE /api/v1/pins/{pin_id}`: Allowed for creator or `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`/`ADMIN`.

### 3. R2 — Issue Reports (`/api/v1/issues`)
- `EscalationMode`: `'AUTO' | 'MANUAL'`
- `IssueWorkflowStage`: `'SUBMITTED' | 'MEMBER_REVIEWED' | 'ESCALATED_TO_EXECUTIVES' | 'IN_PROGRESS' | 'RESOLVED'`
- `IssueStatus`: `'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว'`
- Schema fields on `IssueReportResponse`:
  - `workflow_stage`: `IssueWorkflowStage`
  - `escalation_mode`: `'AUTO' | 'MANUAL'`
  - `member_reviewed`: `bool`, `member_reviewed_by?: str`, `member_reviewed_at?: str`, `member_review_note?: str`
  - `escalated_to_president`: `bool`, `escalated_by?: str`, `escalated_at?: str`, `manual_forward_confirmed: bool`
  - `updated_by?: str`, `updated_at?: str`
- Endpoints:
  - `POST /api/v1/issues`: Creates with `workflow_stage="SUBMITTED"`, `status="รอดำเนินการ"`, `member_reviewed=False`, `escalated_to_president=False`, `escalation_mode` (`"AUTO"` or `"MANUAL"`, default `"MANUAL"`). Preserves photo requirement for `FARMER` / `"ต้นกล้า"` (`422`).
  - `PATCH /api/v1/issues/{issue_id}/member-review`:
    - Allowed roles: `MEMBER` (or `ADMIN`? No, require `MEMBER` to satisfy "ต้องผ่านขั้นตอนการตรวจสอบจากสมาชิกกลุ่มก่อน", or allow `MEMBER` only -> `403` for `FARMER`/`PRESIDENT`/`VICE_PRESIDENT` so executives cannot bypass member screening!).
    - Body: `{ escalation_mode?: 'AUTO' | 'MANUAL', note?: str }`
    - Sets `member_reviewed = True`, `member_reviewed_by`, `member_reviewed_at`.
    - If `escalation_mode == 'AUTO'`, automatically sets `escalated_to_president = True`, `workflow_stage = 'ESCALATED_TO_EXECUTIVES'`, `status = 'กำลังตรวจสอบ'`.
    - If `escalation_mode == 'MANUAL'`, sets `workflow_stage = 'MEMBER_REVIEWED'`, `status = 'กำลังตรวจสอบ'`, `escalated_to_president = False` (waits for explicit forward tick/confirm).
  - `PATCH /api/v1/issues/{issue_id}/escalate`:
    - Body: `{ forward_to_executives: bool = True, escalation_mode?: 'AUTO' | 'MANUAL' }`
    - Requires `member_reviewed == True` (otherwise `409 Conflict`: `"เรื่องร้องเรียนต้องผ่านการตรวจสอบจากสมาชิกกลุ่มก่อนส่งต่อ"`).
    - Allowed roles: `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` (for forwarding confirmation by member/admin). Sets `escalated_to_president = True`, `manual_forward_confirmed = True`, `workflow_stage = 'ESCALATED_TO_EXECUTIVES'`, `escalated_by`. (If `forward_to_executives == False`, keeps `escalated_to_president = False`, `workflow_stage = 'MEMBER_REVIEWED'`).
  - `PATCH /api/v1/issues/{issue_id}/status`:
    - Body: `{ status: 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว', solution?: str, workflow_stage?: IssueWorkflowStage }`
    - Allowed roles: `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` (`MEMBER` & `FARMER` -> `403`).
    - Requires `escalated_to_president == True` (or if `escalation_mode == 'MANUAL'` and `member_reviewed == True`? Wait: R2 says "เรื่องร้องเรียนทุกเรื่องต้องผ่านขั้นตอนการตรวจสอบจากสมาชิกกลุ่มก่อนส่งต่อไปยังประธานและรองประธาน ... โดยประธาน รองประธาน และแอดมินสามารถอัปเดตสถานะความคืบหน้าได้"; therefore block with `409` if `not member_reviewed` or if `not escalated_to_president`!). Sets `workflow_stage = 'IN_PROGRESS'` (when `กำลังตรวจสอบ`) or `'RESOLVED'` (when `แก้ไขแล้ว`).

### 4. R3 — Rice Varieties & Dual-Approval Workflow (`/api/v1/rice-varieties`, `/api/v1/rice-variety-requests`)
- `RiceVariety`: `{ code: str, name_th: str, description: str, harvest_days?: int, is_default: bool, created_by: str, created_at: str }`
- `RiceVarietyRequest`: `{ id: str, code: str, name_th: str, description: str, harvest_days?: int, requested_by: str, requested_by_member_id: str, requested_by_role: str, requested_at: str, president_approved: bool, president_approved_by?: str, president_approved_at?: str, vice_president_approved: bool, vice_president_approved_by?: str, vice_president_approved_at?: str, admin_published: bool, published_by?: str, published_at?: str, status: 'PENDING_APPROVAL' | 'READY_FOR_ADMIN' | 'PUBLISHED' | 'REJECTED', rejection_reason?: str }`
- Endpoints:
  - `GET /api/v1/rice-varieties`: Public list of active system rice varieties.
  - `GET /api/v1/rice-variety-requests`: List all rice variety requests.
  - `POST /api/v1/rice-variety-requests`: Allowed for any authenticated role (`MEMBER`, `FARMER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`; `PUBLIC` -> `403`). Validates unique `code`/`name_th` (`409` if already exists in active varieties or pending requests).
  - `PATCH /api/v1/rice-variety-requests/{req_id}/approve`:
    - Body: `{ decision: 'APPROVE' | 'REJECT', reason?: str }`
    - Allowed roles: ONLY `PRESIDENT` or `VICE_PRESIDENT` (`403` for `ADMIN`, `MEMBER`, `FARMER`, `PUBLIC`).
    - `PRESIDENT` sets `president_approved = True` (never touches `vice_president_approved`).
    - `VICE_PRESIDENT` sets `vice_president_approved = True` (never touches `president_approved`).
    - If both `president_approved` and `vice_president_approved` are `True`, status becomes `'READY_FOR_ADMIN'`.
  - `POST /api/v1/rice-variety-requests/{req_id}/publish`:
    - Allowed roles: ONLY `ADMIN` (`403` for all others).
    - **Dual-Approval Guard**: If `not (president_approved and vice_president_approved)`, returns `409 Conflict` (`"ต้องได้รับการอนุมัติจากทั้งประธานและรองประธานก่อนจึงจะเพิ่มเข้าระบบได้"`).
    - Inserts into `RICE_VARIETIES_DB`, marks `admin_published = True`, `status = 'PUBLISHED'`.

### 5. R4 — Checklists & 3-Level Sharing (`/api/v1/plots`, `/api/v1/logs`)
- `HistoryVisibilityMode`: `'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'` (backend & frontend also normalize legacy `'PRIVATE_ALL'->'PRIVATE'`, `'SELECTIVE'->'GROUP_ONLY'`, `'PUBLIC_ALL'->'PUBLIC'`).
- Visibility Enforcement (`can_actor_view_log` / `canViewActivityLog`):
  - Owner (`actor.memberId == plot.memberId`) or `ADMIN` -> always `True`.
  - `PRIVATE` -> `False` for all others.
  - `GROUP_ONLY` -> `True` ONLY if `actor.role in ('MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN')`; `False` for `FARMER` and `PUBLIC`.
  - `PUBLIC` -> `True` for everyone (including `FARMER` and `PUBLIC`).
- Endpoints:
  - `GET /api/v1/logs?member_id=...&plot_id=...`: Filters logs strictly through `can_actor_view_log` using caller's `X-Actor-Role` and `X-Actor-Member-Code`.
  - `POST /api/v1/logs`, `PATCH /api/v1/logs/{log_id}` (toggle `done` / edit `note`/`title`), `PATCH /api/v1/logs/{log_id}/visibility`, `DELETE /api/v1/logs/{log_id}`: Owner or `ADMIN` only (`403` otherwise).

## Code Layout (Exclusive Write Ownership)

| Milestone | Exclusive Files Owned |
|-----------|----------------------|
| **M1** | `เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py`, `เวอร์ชันใหม่_NextJS_FastAPI/backend/schemas.py`, `เวอร์ชันใหม่_NextJS_FastAPI/backend/storage.py`, `เวอร์ชันใหม่_NextJS_FastAPI/init_database.sql`, `เวอร์ชันใหม่_NextJS_FastAPI/ts/types.ts`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/types/thunglom.ts`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/context/ThungLomContext.tsx` |
| **M2** | `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/UnifiedVillageGisMap.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/page.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/ServicePinsLeafletMap.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/VillageServicePinsPanel.tsx` |
| **M3** | `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/reports/page.tsx` |
| **M4** | `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/varieties/page.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/RiceVarietyWorkflowPanel.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/AppShell.tsx` |
| **M5** | `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/checklists/page.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/layout.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/login/page.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/weather/page.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/community/page.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/InteractiveSatelliteMap.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/CommunityRosterPanel.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/WeatherMarketPanel.tsx`, `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/SaleCertificatePanel.tsx` (delete) |
| **E2E Track** | `TEST_INFRA.md`, `TEST_READY.md`, `tests/test-runner.js`, `tests/tier5-nextjs-fastapi.js` (or new `tests/*` files without breaking `tier1`–`tier4`) |
