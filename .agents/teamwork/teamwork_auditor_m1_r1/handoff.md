# Forensic Audit Report & Handoff — Milestone M1 (Iteration 1)

**Work Product**: Milestone M1 deliverables (`เวอร์ชันใหม่_NextJS_FastAPI/backend/storage.py`, `backend/schemas.py`, `backend/main.py`, `init_database.sql`, `frontend/src/types/thunglom.ts`, `ts/types.ts`, `frontend/src/context/ThungLomContext.tsx`)  
**Profile**: General Project (Integrity mode: `development` per `ORIGINAL_REQUEST.md`)  
**Verdict**: CLEAN

---

## Phase Results

- **Write-Ownership Integrity**: PASS — `git -c core.quotepath=false status --short "เวอร์ชันใหม่_NextJS_FastAPI" "tests"` and `"เวอร์ชันเก่า_HTML"` / `"frontend/src/app"` / `"frontend/src/components"` confirmed zero unauthorized edits outside the 7 M1 files (`backend/storage.py`, `backend/schemas.py`, `backend/main.py`, `init_database.sql`, `frontend/src/types/thunglom.ts`, `ts/types.ts`, `frontend/src/context/ThungLomContext.tsx`), generated `backend/thunglom.db` + `frontend/tsconfig.tsbuildinfo`, and the parallel E2E track's `tests/*`.
- **Pre-Populated Artifact Detection**: PASS — `PREPOPULATED_ARTIFACTS: []` inside `เวอร์ชันใหม่_NextJS_FastAPI` (excluding `node_modules`/`.next`); `backend/thunglom.db` exists (`102,400` bytes) with all 6 tables (`plots`: 6, `activity_logs`: 14, `issue_reports`: 3, `service_pins`: 4, `rice_varieties`: 5, `rice_variety_requests`: 1).
- **No Facades / Real SQLite Persistence (2-Process Verified)**: PASS — `backend/storage.py` uses stdlib `sqlite3` (`WAL` + `foreign_keys = ON`) with real `INSERT`/`SELECT`/`UPDATE`/`DELETE` SQL statements; `backend/main.py` contains zero in-memory dict stores or hardcoded stubs. Write mutations in Process 1 (`PLOT-103-A` color, `pin1` creation + approval, `pin2` creation + deletion, `MANUAL` & `AUTO` issue workflows, `RD99` rice variety request -> dual approval -> publish, `LOG-*` create + patch) persisted across a fresh Python Process 2 reload with idempotent `init_db()` (`PROCESS_2_PERSISTENCE_AND_IDEMPOTENCY_VERIFIED`).
- **RBAC & Workflow State-Machine Integrity (`backend/main.py`)**: PASS —
  - `get_actor_context` (`backend/main.py:86-94`) defaults to `PUBLIC` / `""` / `"ผู้เยี่ยมชม"` with `urllib.parse.unquote` decoding; zero `TL-PRE-01` or `FARMER` defaults.
  - `normalize_role_tier` (`backend/main.py:63-75`) strictly separates `"president"` vs `"vice_president"` and defaults unknown/empty roles to `"public"`. Verified `PRESIDENT` editing `VICE_PRESIDENT` plot `PLOT-103-A` returns `403`.
  - `POST /api/v1/pins` (`backend/main.py:756-789`) ignores any client-supplied `approval_status` and forces `"PENDING"`, `approved_by=None` (verified even when `ADMIN` sends `approval_status="APPROVED"`). `PATCH /pins/{id}/approval` allows `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`/`ADMIN` and blocks `FARMER`/`PUBLIC` with `403`.
  - `POST /api/v1/issues` enforces `422` when `FARMER` omits `photo_url` on `GROUP_ORG`; `/member-review` (`backend/main.py:513-573`) is restricted to `MEMBER` (`403` for `PRESIDENT`/`FARMER`/`ADMIN`); `/escalate` (`576-639`) returns `409` if `not member_reviewed`; `/status` (`642-697`) restricts to `PRESIDENT`/`VICE_PRESIDENT`/`ADMIN` (`403` for `MEMBER`) and returns `409` if `not member_reviewed` or `not escalated_to_president`. Both `MANUAL` and `AUTO` forwarding paths verified.
  - `POST /api/v1/rice-variety-requests/{id}/publish` (`backend/main.py:1008-1075`) restricts to `ADMIN` (`403` otherwise) and returns `409` until BOTH `president_approved` AND `vice_president_approved` are `True`. `/approve` (`927-1005`) restricts to `PRESIDENT`/`VICE_PRESIDENT` (`403` for `ADMIN`/`MEMBER`) and isolates each role's flag.
  - `GET /api/v1/logs` (`backend/main.py:319-336`) filters through `can_actor_view_log` (`149-169`): verified `PUBLIC`, `MEMBER`, `M-101` owner, and `ADMIN` visibility matrices for `PUBLIC`, `GROUP_ONLY`, `PRIVATE`, and `is_public=False`.
- **Context & API Client Integrity (`ThungLomContext.tsx` & `thunglom.ts` / `ts/types.ts`)**: PASS —
  - `ThungLomApiClient` uses real `fetch()` to `/api/v1/*` with `encodeURIComponent` on `X-Actor-Member-Code`, `X-Actor-Name` (`encodeActorHeaderValue` at `thunglom.ts:1142-1157`, `ts/types.ts:333-346`), and URL path/query parameters.
  - `ThungLomContext.tsx` hydrates all 6 datasets via `Promise.allSettled` on mount (`318-364`) and re-fetches actor-scoped `/api/v1/logs` on `activeActor` changes (`373-390`).
  - All awaited mutation handlers check `statusCode >= 400 && errorMessage` (and `parseErrorDetail` guarantees non-empty `errorMessage` on every non-OK HTTP response) and abort without mutating state on `4xx` responses.
- **TypeScript Compilation**: PASS — Both `frontend` (`npm run typecheck`) and `ts/types.ts` (`tsc --noEmit --strict`) exited `0`.
- **R6 Integrity**: PASS — Static scan across all 7 M1 files returned `R6_AND_STATIC_HITS: 0` for `ใบรับรอง`, `certificate`, `เช็คดู`, `ตรวจเช็ค`, `กันลืม`, `ดูว่า`, `ในละแวก`, `TL-PRE-01`, `อยากได้`, `อยากรู้ว่า`.

---

## 1. Observation

1. **Git Scope & Untouched Directories**:
   - `git -c core.quotepath=false status --short "เวอร์ชันเก่า_HTML" "เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app" "เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components"` produced empty output (`exit 0`).
   - `git -c core.quotepath=false status --short "เวอร์ชันใหม่_NextJS_FastAPI"` showed only the 7 M1 files plus `backend/thunglom.db` and `frontend/tsconfig.tsbuildinfo`.
2. **Typechecks**:
   - `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` -> `TS_EXIT:0` (0 errors).
   - `npx --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" tsc --noEmit --strict --target ES2020 --moduleResolution bundler --skipLibCheck "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\ts\types.ts"` -> `SHARED_TS_EXIT:0` (0 errors).
3. **2-Process Persistence & ASGI Verification**:
   - Process 1 wrote plot color, created/approved/deleted pins, drove `MANUAL` and `AUTO` issue state machines, drove `RD99` rice variety dual-approval + publish, and created/patched a farming log against an isolated temp SQLite DB (`THUNGLOM_DB_PATH`).
   - Process 2 (fresh `python` invocation against the same temp DB) printed `PROCESS_2_PERSISTENCE_AND_IDEMPOTENCY_VERIFIED` (`exit 0`), confirming zero duplicate seed rows on `init_db()` re-run and full persistence of all Process 1 mutations.
4. **R6 & Artifact Scan**:
   - `R6_AND_STATIC_HITS: 0` across all 7 M1 files.
   - `PREPOPULATED_ARTIFACTS: []` across `เวอร์ชันใหม่_NextJS_FastAPI`.
   - Read-only inspection of `backend/thunglom.db`: `plots=6`, `activity_logs=14`, `issue_reports=3`, `service_pins=4`, `rice_varieties=5`, `rice_variety_requests=1`.

---

## 2. Logic Chain

1. Static line-by-line inspection of `storage.py`, `schemas.py`, `main.py`, `init_database.sql`, `thunglom.ts`, `ts/types.ts`, and `ThungLomContext.tsx` established no hardcoded stubs, no in-memory state replacements, no `TL-PRE-01` fallback, distinct `president`/`vice_president` tiers, `encodeURIComponent`/`unquote` header parity, and strict `4xx` abort handling in Context handlers.
2. Independent `tsc` runs confirmed strict TypeScript validity across both `frontend` and `ts/types.ts`.
3. Independent two-process Python execution against `backend.main:app` and `THUNGLOM_DB_PATH` empirically proved that all RBAC denials (`403`/`409`/`422`), state transitions, and SQLite writes persist across separate OS process lifetimes without duplicate seeding.
4. Git status and R6 pattern scans confirmed exclusive write-ownership compliance and zero residual certificate/spoken-Thai violations.
5. Therefore, every forensic check passes and the work product verdict is **CLEAN**.

---

## 3. Caveats

1. Existing `:3000` (`next dev`) and `:8000` (`uvicorn`) processes were intentionally not killed or restarted per dispatch constraints; live HTTP verification against `:8000` requires restarting the `:8000` server to load the updated M1 `backend/main.py` and `backend/storage.py`.
2. Legacy `HistoryVisibilityMode` (`PUBLIC_ALL | PRIVATE_ALL | SELECTIVE`) remains in `thunglom.ts` alongside canonical `CanonicalVisibilityMode` (`PRIVATE | GROUP_ONLY | PUBLIC`) strictly for M1 zero-breakage compatibility with `SaleCertificatePanel.tsx` and `app/checklists/page.tsx` (owned by M5).

---

## 4. Conclusion

**Verdict: CLEAN** — Milestone M1 (Iteration 1) passes all forensic integrity, write-ownership, SQLite persistence, RBAC/workflow state-machine, TypeScript compilation, Context sync, and R6 checks with zero integrity violations.

---

## 5. Verification Method

Re-run independently via:
1. `git -c core.quotepath=false status --short "เวอร์ชันใหม่_NextJS_FastAPI" "เวอร์ชันเก่า_HTML"`
2. `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck`
3. `npx --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" tsc --noEmit --strict --target ES2020 --moduleResolution bundler --skipLibCheck "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\ts\types.ts"`
4. Two-process Python ASGI + `THUNGLOM_DB_PATH` SQLite test (Process 1 writes + RBAC assertions -> Process 2 reads + asserts durability & idempotency).
- **Invalidation conditions**: Any failure in typecheck, any `403`/`409`/`422` bypass, any cross-process data loss, any unauthorized edit outside M1 scope, or any R6 pattern hit.

---

## Evidence

```text
> thunglom-rice-seed-gis-nextjs@2.4.0 typecheck
> tsc --noEmit

---TS_EXIT:0---
---SHARED_TS_EXIT:0---
```

```text
R6_AND_STATIC_HITS: 0
PREPOPULATED_ARTIFACTS: []
THUNGLOM_DB_EXISTS: True SIZE: 102400
TABLES: ['activity_logs', 'issue_reports', 'plots', 'rice_varieties', 'rice_variety_requests', 'service_pins']
  plots: 6
  activity_logs: 14
  issue_reports: 3
  service_pins: 4
  rice_varieties: 5
  rice_variety_requests: 1
```

```text
{"pin1_id": "pin-1795246596154-3E00", "iss_man_id": "ISS-1795246596205-2032", "iss_auto_id": "ISS-1795246596265-C210", "rvr_id": "RVR-1795246596291-012B", "new_log_id": "LOG-1795246596382-2DA8"}
PROCESS_1_OK: {"pin1_id": "pin-1795246596154-3E00", "iss_man_id": "ISS-1795246596205-2032", "iss_auto_id": "ISS-1795246596265-C210", "rvr_id": "RVR-1795246596291-012B", "new_log_id": "LOG-1795246596382-2DA8"}
PROCESS_2_PERSISTENCE_AND_IDEMPOTENCY_VERIFIED
```
