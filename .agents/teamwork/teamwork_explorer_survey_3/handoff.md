# Phase 0 Explorer 3 Handoff Report: Test Suite, Constraints & Project Architecture Survey

**Core Summary:** `node tests/test-runner.js` passes **152/152** tests in 0.82s using a pure-Node DOM/VM/Leaflet simulator that targets **only** the legacy `เวอร์ชันเก่า_HTML` directory (`tests/harness.js:11`), while `เวอร์ชันใหม่_NextJS_FastAPI` currently has zero unit/E2E tests (only `tsc --noEmit`, which passes with exit code 0). Several residual R6 violations exist in `เวอร์ชันใหม่_NextJS_FastAPI`, notably a parenthesized count `ทุกแปลง ({plots.length})` in `InteractiveSatelliteMap.tsx:621` and leftover sale-certificate component/text references across frontend and backend files.

---

## 1. Observation

### 1.1 Project Root Directory Inventory (`d:\งานred\ออกเเบบงาน`)
Direct filesystem listing (`Get-ChildItem -Force`) shows:

| Item | Type | Size / Notes |
|---|---|---|
| `.agents/` | Dir | Teamwork orchestration state & `.agents/skills/multi-agent-squad/SKILL.md` |
| `.git/` | Dir (Hidden) | Git repository |
| `frontend/` | Dir | **Empty directory (0 files)** leftover at root |
| `tests/` | Dir | Pure-Node E2E test suite (6 `.js` files) |
| `เวอร์ชันเก่า_HTML/` | Dir | Legacy multi-page HTML/CSS/JS app (`index.html`, `gis.html`, `checklists.html`, `community.html`, `login.html`, `smart-engine.html`, `weather.html`, `css/styles.css`, `js/*.js`, `เปิดเว็บแบบเก่า.bat`) |
| `เวอร์ชันใหม่_NextJS_FastAPI/` | Dir | Active Next.js 14 + FastAPI + PostgreSQL/PostGIS codebase |
| `.gitignore` | File | 252 bytes (`node_modules/`, `.next/`, `__pycache__/`, `.env`, etc.) |
| `AGENTS.md` | File | 4,672 bytes — 6-role Multi-Agent Squad guide |
| `GEMINI.md` | File | 4,690 bytes — Thai academic writing & `.docx` protection rules |
| `README.md` | File | 27,230 bytes — Legacy architecture documentation (Hua Ma / Ban Thung Lom) |
| `TEST_READY.md` | File | 6,255 bytes — Test suite specification (dated 2026-10-29, documents 150 tests) |

- **`PROJECT.md` and `TEST_INFRA.md` do NOT exist** at root (referenced in `tests/tier1-features.js:3` and `TEST_READY.md:84`, but absent from workspace).

### 1.2 `เวอร์ชันใหม่_NextJS_FastAPI/` Structure & Config
- **Launcher**: `เปิดเว็บแบบใหม่.bat` starts FastAPI (`python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000`) and Next.js (`cd frontend && npm run dev` on port 3000).
- **Database DDL**: `init_database.sql` (10,868 bytes) — PostgreSQL + PostGIS schema (`group_members`, `farm_plots`, `farming_activity_logs`, `crop_issue_reports`, `community_knowledge_posts`, `community_map_pins`, etc.).
- **Shared TS Reference**: `ts/types.ts` (7,167 bytes) — legacy/standalone TS contracts (`ThungLomApiClient`).
- **Backend (`backend/`)**:
  - `requirements.txt`: `fastapi>=0.111.0`, `uvicorn[standard]>=0.30.0`, `pydantic>=2.7.0` (no `pytest` or test dependencies listed).
  - `schemas.py` (6,083 bytes), `main.py` (29,012 bytes, 18 `@app.*` routes on lines 165–656).
  - **No Python test files** (`*test*`) exist in `backend/`.
- **Frontend (`frontend/`)**:
  - `package.json`: `"name": "thunglom-rice-seed-gis-nextjs"`, `"version": "2.4.0"`, scripts: `dev` (`next dev -p 3000`), `build` (`next build`), `start`, `lint` (`next lint`), `typecheck` (`tsc --noEmit`). No Jest/Vitest/Playwright dependency or test script.
  - `next.config.mjs`: Rewrites `/api/v1/:path*` → `http://localhost:8000/api/v1/:path*`.
  - `src/app/`: `page.tsx`, `layout.tsx`, `globals.css`, `checklists/page.tsx`, `community/page.tsx`, `gis/page.tsx`, `login/page.tsx`, `pins/page.tsx`, `reports/page.tsx`, `smart-engine/page.tsx`, `weather/page.tsx`, `certificate/page.tsx` (redirect-only stub `RemovedCertificateRedirect`).
  - `src/components/`: `AppShell.tsx`, `CommunityRosterPanel.tsx`, `InteractiveSatelliteMap.tsx`, `SaleCertificatePanel.tsx` (unused 736-line component), `ServicePinsLeafletMap.tsx`, `UnifiedVillageGisMap.tsx`, `VillageServicePinsPanel.tsx`, `WeatherMarketPanel.tsx`.
  - `src/context/ThungLomContext.tsx`, `src/types/thunglom.ts`.
  - **No frontend test files** (`*test*`) exist in `frontend/src/`.

### 1.3 Automated Test Infrastructure (`tests/`) Breakdown
`tests/` contains 6 pure-Node.js files (zero external npm dependencies):

| File | Bytes | Role |
|---|---|---|
| `tests/test-runner.js` | 9,540 | CLI runner supporting `--tier <1-4>`, `--milestone <M1-M4>`, `--feature <F1-F13>`, `--verify-suite`, `--bail`, `--verbose`. Loads `tier1-features.js` through `tier4-scenarios.js` and exits `0` iff `failedTests === 0 && totalTests > 0`. |
| `tests/harness.js` | 29,028 | Headless browser simulator (`StorageMock`, `DOMElement`/`DocumentMock`, `HTMLCanvasElementMock`, `createLeafletMock`, `FileReaderMock`, `ImageMock`, Node `vm` sandbox loader, `assert` helpers, optional `injectReferenceContracts`). **Line 11 hardcodes `const ROOT_DIR = path.resolve(__dirname, '..', 'เวอร์ชันเก่า_HTML');`**. |
| `tests/tier1-features.js` | 41,824 | 65 feature specification tests (5 × F1–F13). |
| `tests/tier2-boundaries.js` | 34,447 | 65 boundary/corner case tests (5 × B1–B13). |
| `tests/tier3-pairwise.js` | 11,439 | 14 pairwise interaction tests (`T3-P01` to `T3-P14`). |
| `tests/tier4-scenarios.js` | 28,611 | **8** end-to-end workflows (`T4-S01` to `T4-S08`; `TEST_READY.md` is slightly stale and lists 6/150 instead of 8/152). `T4-S07` & `T4-S08` test 4-tier RBAC, mandatory photo+plot issue triage, 3-color status, escalation, and Executive Dashboard on `เวอร์ชันเก่า_HTML/checklists.html`, `index.html`, and `community.html`. |

**Execution Results Observed:**
- `node "d:\งานred\ออกเเบบงาน\tests\test-runner.js"` → Exit code `0`, **152/152 passed** (Tier 1: 65/65, Tier 2: 65/65, Tier 3: 14/14, Tier 4: 8/8) in `0.82s`.
- `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` → Exit code `0` (`tsc --noEmit` clean, zero errors).
- `netstat -ano | Select-String ":3000|:8000"` → No output (neither Next.js `:3000` nor FastAPI `:8000` is currently running).
- `python --version` / `python -m pytest --version` → `Access is denied` (`UnauthorizedAccessException` in current PowerShell sandbox).

### 1.4 Git Status & Recent Commits
- `git status --short` shows:
  - Modified teamwork metadata files under `.agents/teamwork/` and `เวอร์ชันใหม่_NextJS_FastAPI/frontend/tsconfig.tsbuildinfo`.
  - Deleted (`D`) working-tree files in `โฟเด้อเเก้ไขโปรดตรวจ/*.docx`, `โฟเด้อเเก้ไขโปรดตรวจ/*.md`, `ใบงาน_3_ตรวจทานตรงนี้.docx`, `ใบงานที่_3_กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม.md` (already deleted in working tree prior to Phase 0).
- Recent git log (`git log -n 15 --oneline`):
  - `837b72a` `fix(audit): persist state to localStorage, unify actor/plot identities, sync Executive Dashboard member count, role-gate roster add, and remove stale certificate text`
  - `27b2539` `fix(roster): sync newly registered /login users, map plot updates, and direct add-member form into Community Roster table`
  - `41478ee` `feat(farmer-ux): split dedicated /reports issue page, add checkbox & status-tab checklist manager, 3-step easy service pinning, and farmer-friendly larger typography per NFR-02`
  - `b96d4d8` `feat(gis-ui): unify legacy map layout in Next.js with owner profile avatars on plots, service photos on map & cards, user's own plots pinned first, and remove parenthesized counts`
  - `6bf576f` `chore(structure): cleanly separate legacy HTML/JS into เวอร์ชันเก่า_HTML and Next.js+FastAPI into เวอร์ชันใหม่_NextJS_FastAPI with 1-click launchers`

### 1.5 Complete Constraints Checklist (R6, `GEMINI.md`, `AGENTS.md`) & Current Violations

#### A. Formal Thai Academic Writing Rules (`GEMINI.md` §1 & R6)
- **Allowed domain terms**: `"แอดมิน"` and `"ปักหมุด"`.
- **Forbidden colloquial words → Required formal Thai replacements**:
  - `เช็คดู` / `ตรวจเช็ค` / `เช็คนาแต่ละไร่` → `"ตรวจสอบ"` / `"ตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลง"`
  - `ดูสมาชิกแต่ละคนว่ามีกี่ไร่และประวัติ` → `"ตรวจสอบจำนวนพื้นที่เพาะปลูกและประวัติของสมาชิกรายบุคคล"`
  - `บันทึกในการทำนาว่าจะทำอะไร (กันลืม)` → `"บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก (เพื่อป้องกันการหลงลืม)"`
  - `ดูว่าแปลงไหนมีปัญหาอะไรบ้าง` → `"ตรวจสอบประวัติและประเภทปัญหาที่เกิดขึ้นในแต่ละแปลงนา"`
  - `ตัวเช็ค` / `ตัวเช็คประวัติเอาไปแสดงเวลาไปขายข้าว` → `"ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต"` (Note: R6 forbids adding the sale certificate feature itself!)
  - `ในละแวก` / `โรงสีแต่ละที่` / `พร้อมปักรูป` → `"ในพื้นที่ใกล้เคียง"` / `"โรงสีข้าวแต่ละแห่ง"` / `"พร้อมแนบรูปภาพและแสดงอัตราค่าบริการ"`
  - Problem statements must NOT start with `อยากได้...` or `อยากรู้ว่า...`; must state systemic problem (e.g., `"ขาดช่องทาง..."`, `"ไม่มีระบบฐานข้อมูล..."`, `"ไม่สามารถติดตาม..."`).
- **Current Scan Findings**:
  - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/**` and `backend/*.py`: **0 matches** for colloquial terms (`เช็ค`, `กันลืม`, `ในละแวก`, `โรงสีแต่ละที่`, `พร้อมปักรูป`, `อยากได้`, `อยากรู้ว่า`).
  - `เวอร์ชันใหม่_NextJS_FastAPI/init_database.sql:6-10`: SQL header comments still contain colloquial phrases (`เช็คดูไร่นา...`, `กันลืม`, `ตัวเช็คประวัติเอาไปแสดงเวลาไปขายข้าว`).

#### B. No Parenthesized Counts `(N)` on Menus, Tabs, or Filters (R6)
- **Hard Violation Found**:
  - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/InteractiveSatelliteMap.tsx:621`: Filter button renders `ทุกแปลง ({plots.length})`.
  - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/InteractiveSatelliteMap.tsx:644`: `<select>` option renders `แสดงสมาชิกทุกคน ({ownerSummaryList.length} คน)` (filter dropdown).
- **Edge Cases / Review Items** (not menus/tabs/filters, verify if acceptable or clean up):
  - `CommunityRosterPanel.tsx:1507,1565`: Like button counters `{isLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} ({post.likes})` and `({cmt.likes})`.
  - `login/page.tsx:60,70,88,89,307,315,461,462`: Role descriptions `สมาชิกกลุ่มหลัก (5 คน)`, `เกษตรกรเครือข่าย (20 คน)`.

#### C. No Sale Certificate Feature (ใบรับรองประวัติการเพาะปลูกข้าว) (R6)
- `certificate/page.tsx` redirects to `/` (`RemovedCertificateRedirect`), and `AppShell.tsx` nav has no certificate link, **HOWEVER** leftover component & text references remain:
  - `frontend/src/components/SaleCertificatePanel.tsx` (lines 1–736): Unused file still present in repo containing full sale-certificate UI.
  - `frontend/src/app/layout.tsx:8`: Metadata description still mentions `และใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต`.
  - `frontend/src/app/weather/page.tsx:20`: `certificate: '/smart-engine'` key still present.
  - `frontend/src/app/community/page.tsx:170` & `CommunityRosterPanel.tsx:30,742`: Dead `onOpenCertificate` prop still wired (`onOpenCertificate={() => {}}`).
  - `frontend/src/components/CommunityRosterPanel.tsx:139`: Seed announcement text mentions `ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิตแก่โรงสีข้าวแต่ละแห่ง`.
  - `frontend/src/components/WeatherMarketPanel.tsx:63,119,181,206,1047,1086,1089`: `certificateBonus` field and UI banner still advertise `ใบรับรองประวัติการเพาะปลูกข้าว`.
  - `frontend/src/types/thunglom.ts:464`: Seed issue `issueType` mentions `การส่งออกใบรับรอง`.
  - `backend/main.py:537`: `pin-mill-01` description still states `ให้ราคาพิเศษเมื่อแสดงใบรับรองประวัติการเพาะปลูกข้าว`.

#### D. Build / Process / Document Rules (R6, `GEMINI.md` §2, `AGENTS.md`)
- Never run `next build` while `next dev` is running on port 3000 (corrupts `.next` cache).
- Never overwrite `.docx` originals; academic edits go to `โฟเด้อเเก้ไขโปรดตรวจ` (not applicable unless `.docx` work is requested).
- `.agents/teamwork/` must hold only agent metadata (never source code/tests/data).
- Follow 6-role ownership boundaries in `AGENTS.md` / `.agents/skills/multi-agent-squad/SKILL.md`.

---

## 2. Logic Chain

1. From `tests/harness.js:11` (`ROOT_DIR = path.resolve(__dirname, '..', 'เวอร์ชันเก่า_HTML')`) and the absence of any test files in `เวอร์ชันใหม่_NextJS_FastAPI`, we deduce that `node tests/test-runner.js` currently validates **only** the legacy HTML/JS app via Node VM simulation — it does **not** exercise `เวอร์ชันใหม่_NextJS_FastAPI` (Next.js frontend or FastAPI backend).
2. Because Acceptance Criteria explicitly require both `node tests/test-runner.js` passing (existing + new tests) **and** real Next.js/FastAPI verification (`tsc --noEmit`, FastAPI HTTP status/schema/RBAC checks, and `http://localhost:3000` behavior), new automated tests for R1–R4 in `tests/` must either test pure/shared domain contract modules or HTTP/API/source contracts without breaking the existing 152 legacy VM tests in `เวอร์ชันเก่า_HTML` (or extend both `เวอร์ชันเก่า_HTML` if needed and add Next.js/FastAPI verification tests in `tests/`).
3. From the regex scan in `เวอร์ชันใหม่_NextJS_FastAPI`, even though commit `837b72a` removed certificate navigation, `InteractiveSatelliteMap.tsx:621` still retains `ทุกแปลง ({plots.length})` and multiple components/backend seed records still reference `ใบรับรองประวัติการเพาะปลูกข้าว` or `SaleCertificatePanel.tsx`. These must be cleaned up under R6.
4. Because `next.config.mjs` rewrites `/api/v1/*` → `http://localhost:8000/api/v1/*` and `ThungLomContext` bridges frontend state with FastAPI, R5 (Backend schemas, endpoints, DB DDL, and `ThungLomContext` client methods) is the shared foundation required before or alongside UI wiring for R1–R4.

---

## 3. Caveats

1. **Python / pytest sandbox restriction**: Running `python --version` and `Get-Command` in PowerShell returned `Access is denied` (`UnauthorizedAccessException`) in this environment, so Python interpreter version and FastAPI runtime execution could not be verified directly via CLI here (only inspected `backend/requirements.txt`, `schemas.py`, `main.py`).
2. **Legacy HTML files (`เวอร์ชันเก่า_HTML/`)**: Were not scanned line-by-line for colloquial Thai text or certificate references because `ORIGINAL_REQUEST.md` explicitly scopes R1–R5 to `เวอร์ชันใหม่_NextJS_FastAPI` (only `tests/` targets `เวอร์ชันเก่า_HTML`).
3. **`TEST_READY.md` count drift**: `TEST_READY.md` reports 150 tests (6 Tier 4 scenarios), whereas `tests/tier4-scenarios.js` currently contains 8 scenarios (`T4-S01`..`T4-S08`), making the actual total 152 tests.

---

## 4. Conclusion & Feature-to-Requirement Mapping / Dependency Ordering

### Feature-to-Requirement Mapping (R1–R6)

| Req | Target Layer / Files | Scope |
|---|---|---|
| **R1** | `UnifiedVillageGisMap.tsx`, `app/page.tsx`, `ServicePinsLeafletMap.tsx` (if shared), `ThungLomContext.tsx`, `types/thunglom.ts`, `backend/main.py` & `schemas.py` | Circular service pins (color-coded by category + center icon, clickable for detail/photo), circular draft placement marker before confirmation, `"รอตรวจสอบ"` status on map after creation, single-approval transition to `"ยืนยันแล้ว"` by any of `org_member` / `president` / `vice_president` (note: check `VICE_PRESIDENT` normalization & `MEMBER` / `FARMER` role mapping carefully!). |
| **R2** | `app/reports/page.tsx`, `ThungLomContext.tsx`, `types/thunglom.ts`, `backend/main.py` & `schemas.py`, `init_database.sql` | Issue Progress Stepper (all issues must pass group-member review step before reaching President & Vice President), Auto vs Manual forwarding toggle/checkbox (`Auto`: auto-forward after group review; `Manual`: wait for explicit forward confirmation), status updates by President, Vice President, and Admin. |
| **R3** | `types/thunglom.ts`, `ThungLomContext.tsx`, `backend/main.py` & `schemas.py`, `init_database.sql`, UI (e.g., `checklists` / `community` / plot form & filters) | Rice Variety Request workflow: Member/User submits request → requires **dual approval** by **both** President AND Vice President → only then unlocked for Admin to add to active system rice varieties → new variety immediately selectable in plot forms and system filters. |
| **R4** | `app/checklists/page.tsx`, `ThungLomContext.tsx`, `types/thunglom.ts`, `backend/main.py` & `schemas.py` | Redesign `/checklists` for clarity: member selector/tabs to inspect per-member logs, clear separation of cards/categories per farm plot, strict enforcement of 3 sharing levels (`PRIVATE`/`PRIVATE_ALL`, `GROUP_ONLY`/`SELECTIVE`, `PUBLIC`/`PUBLIC_ALL` — reconcile exact enum naming across backend/frontend), plus answer summary explaining readability improvements. |
| **R5** | `backend/schemas.py`, `backend/main.py`, `init_database.sql`, `frontend/src/context/ThungLomContext.tsx`, `frontend/src/types/thunglom.ts` | FastAPI endpoints, Pydantic schemas, PostgreSQL DDL, and frontend `ThungLomContext` API integration + persistence for R1–R4. |
| **R6** | `InteractiveSatelliteMap.tsx:621,644`, `SaleCertificatePanel.tsx`, `layout.tsx:8`, `WeatherMarketPanel.tsx`, `CommunityRosterPanel.tsx`, `weather/page.tsx:20`, `thunglom.ts:464`, `backend/main.py:537`, `init_database.sql:6-10`, plus all new UI copy | Remove `({plots.length})` / parenthesized counts on menus/tabs/filters; remove residual sale-certificate copy/props/unused panel; enforce formal Thai academic language everywhere; never run `next build` while `next dev` runs on `:3000`. |

### Conservative Dependency Ordering Suggestion (Execution Waves)
1. **Wave 1 — Shared Contracts, Backend API & DB Schema (R5 + R6 cleanup prep)**:
   - Update `init_database.sql`, `backend/schemas.py`, `backend/main.py`, `frontend/src/types/thunglom.ts`, and `ThungLomContext.tsx` with unified types, endpoints, and RBAC rules for R1 (circular pin verification), R2 (stepper + Auto/Manual forwarding), R3 (rice variety request dual-approval + admin add), and R4 (3-tier sharing levels).
   - Clean up residual R6 items (`backend/main.py:537`, `init_database.sql:6-10`, `thunglom.ts:464`).
2. **Wave 2 — Parallel Frontend Feature Implementation (R1, R2, R3, R4 + R6 UI hygiene)**:
   - **Track A (R1)**: `UnifiedVillageGisMap.tsx` + `app/page.tsx` circular pins, circular pre-pin marker, `"รอตรวจสอบ"` → `"ยืนยันแล้ว"` verification flow. (Can also clean `InteractiveSatelliteMap.tsx:621` if in GIS scope.)
   - **Track B (R2)**: `app/reports/page.tsx` Progress Stepper + group-member gate + Auto/Manual forwarding toggle + President/VP/Admin status controls.
   - **Track C (R3)**: Rice variety request submission, President + VP dual-approval UI, Admin add-variety UI, dynamic propagation to plot forms and system rice-variety filters.
   - **Track D (R4)**: `app/checklists/page.tsx` per-member selector + per-plot card grouping + strict 3-level sharing enforcement.
   - **Track E (R6 Cleanup)**: Remove `SaleCertificatePanel.tsx` / residual certificate copy in `layout.tsx`, `WeatherMarketPanel.tsx`, `CommunityRosterPanel.tsx`, `weather/page.tsx`, and remove `(N)` counts on `InteractiveSatelliteMap.tsx:621,644`.
3. **Wave 3 — Verification & Test Suite Update**:
   - Run `tsc --noEmit` (`npm --prefix "...\frontend" run typecheck`).
   - Add automated tests in `tests/` covering R1–R4 contracts/workflows (preserving all 152 existing tests) and run `node tests/test-runner.js`.
   - Start FastAPI (`:8000`) & Next.js (`:3000`, `next dev` only — no `next build`), test live FastAPI HTTP status/RBAC/state transitions and live browser E2E at `http://localhost:3000` (check for zero `(N)` counts, zero certificate UI, formal Thai wording).

---

## 5. Verification Method

To independently verify all observations in this report:
1. **Verify existing test suite**:
   ```powershell
   node "d:\งานred\ออกเเบบงาน\tests\test-runner.js"
   ```
   Expected: Exit code `0`, `152/152 passed`. Confirm `tests/harness.js:11` points to `เวอร์ชันเก่า_HTML`.
2. **Verify Next.js TypeScript compilation**:
   ```powershell
   npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck
   ```
   Expected: Exit code `0` (`tsc --noEmit`).
3. **Verify R6 violations**:
   - Inspect `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend\src\components\InteractiveSatelliteMap.tsx` lines `620-645` (`ทุกแปลง ({plots.length})`).
   - Inspect `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend\src\components\SaleCertificatePanel.tsx`, `app\layout.tsx:8`, `components\WeatherMarketPanel.tsx:63,119,181,206,1047,1086`, `backend\main.py:537`.
4. **Verify active ports before starting servers or builds**:
   ```powershell
   netstat -ano | Select-String ":3000|:8000"
   ```
   **Invalidation condition**: Any edits to `เวอร์ชันใหม่_NextJS_FastAPI` or `tests/` after `2026-11-21T07:10:00Z` invalidate the line numbers and pass counts recorded above.
