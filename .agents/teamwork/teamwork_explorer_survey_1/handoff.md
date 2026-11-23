# Phase 0 Survey Handoff Report — Explorer 1 (Next.js Frontend)

**Summary:** The Next.js 14 App Router frontend at `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend` currently passes `tsc --noEmit` cleanly and shares state via `ThungLomContext` backed by `INITIAL_*` constants and `localStorage`, with only partial optimistic writes to FastAPI. Substantial structural gaps exist across R1–R6: service pins render as rounded-square images with `PENDING` pins hidden and auto-approved for 4 roles (R1), problem reports lack a Progress Stepper and Auto/Manual escalation controls (R2), rice varieties are hardcoded across 6 files with no approval workflow (R3), checklists lack member/plot grouping and `GROUP_ONLY` privacy enforcement (R4), initial backend hydration is absent (R5), and several `(N)` parenthesized counts and Sale Certificate references remain in secondary files (R6).

---

## 1. Observation

### 1.1 Workspace, Build Configuration & Legacy Root Interactions

- **Config & Scripts (`เวอร์ชันใหม่_NextJS_FastAPI/frontend/package.json:1-30`)**:
  - Package: `thunglom-rice-seed-gis-nextjs` v`2.4.0`, Next.js `^14.2.16`, React `^18.3.1`, TypeScript `^5.6.3`, Tailwind CSS `^3.4.14`, Leaflet `^1.9.4`, `@types/leaflet` `^1.9.22`, `lucide-react` `^0.454.0`.
  - Scripts: `"dev": "next dev -p 3000"`, `"build": "next build"`, `"start": "next start -p 3000"`, `"lint": "next lint"`, `"typecheck": "tsc --noEmit"`.
- **TypeScript (`tsconfig.json:1-26`)**:
  - `strict: true`, `noEmit: true`, `paths: { "@/*": ["./src/*"] }`.
- **Next.js Proxy (`next.config.mjs:1-15`)**:
  - Rewrites `/api/v1/:path*` → `http://localhost:8000/api/v1/:path*`.
- **Launcher (`เวอร์ชันใหม่_NextJS_FastAPI/เปิดเว็บแบบใหม่.bat:1-11`)**:
  - Starts FastAPI (`python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000`) and Next.js (`npm run dev` in `frontend`).
- **Root Workspace Interactions**:
  - `d:\งานred\ออกเเบบงาน\frontend` exists as an empty directory (no files).
  - `d:\งานred\ออกเเบบงาน\tests\harness.js:11` sets `const ROOT_DIR = path.resolve(__dirname, '..', 'เวอร์ชันเก่า_HTML');` — meaning `node tests/test-runner.js` currently executes against the legacy HTML/JS app in `เวอร์ชันเก่า_HTML/`, NOT `เวอร์ชันใหม่_NextJS_FastAPI/frontend`.
  - `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\ts\types.ts:1-221` is an older duplicate of `frontend/src/types/thunglom.ts` (lacks `VillageServicePin`, `PinCategory`, `PinApprovalStatus`, `escalatedToPresident`, and `'รอดำเนินการ'`).
- **Runtime & Typecheck Baseline**:
  - `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` exited with code `0` (clean).
  - `Get-NetTCPConnection -LocalPort 3000,8000` returned empty (neither `next dev` nor `uvicorn` is currently running).

---

### 1.2 Complete File Inventory (`เวอร์ชันใหม่_NextJS_FastAPI/frontend`)

| File Path (relative to `เวอร์ชันใหม่_NextJS_FastAPI/frontend/`) | Lines | Responsibility |
|---|---:|---|
| `package.json` | 30 | Dependencies (`next`, `react`, `leaflet`, `lucide-react`) & scripts (`dev`, `typecheck`, `lint`, `build`, `start`) |
| `tsconfig.json` | 26 | Strict TypeScript config with `@/*` → `./src/*` alias |
| `next.config.mjs` | 15 | `reactStrictMode: true`, rewrite `/api/v1/:path*` → `http://localhost:8000/api/v1/:path*` |
| `tailwind.config.js` | 12 | Tailwind scan paths (`./src/app/**`, `./src/components/**`, `./src/pages/**`) |
| `postcss.config.js` | - | PostCSS configuration for Tailwind CSS |
| `next-env.d.ts` | - | Next.js TypeScript ambient declarations |
| `src/types/thunglom.ts` | 917 | Domain types (`UserRole`, `FarmPlot`, `FarmingActivityLog`, `IssueOrSystemFeedbackReport`, `VillageServicePin`), `INITIAL_*` seed datasets, permission helpers (`canManagePlot`, `canViewActivityLog`, `canApproveServicePins`), SVG generators, `ThungLomApiClient` |
| `src/context/ThungLomContext.tsx` | 832 | Global client state (`activeActor`, `plots`, `selectedPlot`, `activityLogs`, `issueReports`, `servicePins`, undo/redo stacks), `localStorage` persistence, `calculatePolygonAreaThai`, action handlers |
| `src/app/layout.tsx` | 31 | Root HTML (`lang="th"`), Google Fonts (`IBM Plex Sans Thai`, `Sarabun`), wraps children in `<ThungLomProvider>` |
| `src/app/globals.css` | 126 | Editorial Agri-Tech CSS tokens, focus-visible accessibility, Leaflet tile/focus overrides, toast animation |
| `src/app/page.tsx` | 1079 | Main GIS & Service Pin workspace (`PIN_SERVICE` / `MEASURE_PLOT` modes), pending pin approval queue, pin creation form, plot size editor, My/Other plot lists, service pin directory |
| `src/app/checklists/page.tsx` | 761 | Farming activity checklist by single selected plot, 3-level privacy dropdown, progress bar, TODO/DONE tabs, stage filter, add activity form, 4-stage sample gallery, local knowledge posts |
| `src/app/reports/page.tsx` | 603 | Issue/seedling/admin report submission & 2-tier triage list (`GROUP_ORG` vs `SYSTEM_ADMIN`), 4 summary filter cards, evidence photo upload, status update & manual president escalation |
| `src/app/community/page.tsx` | 177 | Executive Dashboard (for `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`) + wraps `CommunityRosterPanel` |
| `src/app/login/page.tsx` | 549 | 1-click role entry for 5 roles (`PRESIDENT`, `VICE_PRESIDENT`, `MEMBER`, `FARMER`, `ADMIN`), email/password login, registration + mock OTP (`439201`) stored in `localStorage` |
| `src/app/weather/page.tsx` | 34 | Hosts `WeatherMarketPanel` and route navigation helper |
| `src/app/pins/page.tsx` | 20 | Standalone legacy-style route hosting `VillageServicePinsPanel` |
| `src/app/gis/page.tsx` | 12 | Client redirect shim → `/` |
| `src/app/certificate/page.tsx` | 12 | Client redirect shim → `/` (`RemovedCertificateRedirect`) |
| `src/app/smart-engine/page.tsx` | 12 | Client redirect shim → `/` (`RemovedSmartEngineRedirect`) |
| `src/components/AppShell.tsx` | 333 | Sticky top nav (`/` , `/checklists`, `/reports`, `/community`, `/weather`), user badge, login/logout buttons, quick role switcher bar (5 roles), guide modal, toast banner |
| `src/components/UnifiedVillageGisMap.tsx` | 780 | Primary Leaflet satellite map used on `/`: plots with owner avatars, approved service pins, red pill draft pin, draw-new-plot polygon tool, vertex editing |
| `src/components/CommunityRosterPanel.tsx` | 2056 | Community feed (posts/comments/likes/images) + 28-member roster table, role filter, CSV export, add member form, member detail modal |
| `src/components/WeatherMarketPanel.tsx` | 1246 | 5 rice varieties market price cards (`INITIAL_RICE_MARKET`) + modal editor (`localStorage`), live Open-Meteo 7-day weather + drought watch, nearby mills list |
| `src/components/VillageServicePinsPanel.tsx` | 559 | Secondary service pins page panel used at `/pins` (not linked in `AppShell` nav) |
| `src/components/ServicePinsLeafletMap.tsx` | 307 | Leaflet map used only inside `VillageServicePinsPanel.tsx` |
| `src/components/InteractiveSatelliteMap.tsx` | 898 | Older satellite map component; **unused** by any `src/app/**/page.tsx` |
| `src/components/SaleCertificatePanel.tsx` | 736 | Printable A4 Sale Certificate component; **unused** by any `src/app/**/page.tsx` (since `/certificate` redirects to `/`) |

---

### 1.3 `ThungLomContext`, Types, Auth/Role State & API Integration (R5)

#### Exact Types & Interfaces (`src/types/thunglom.ts`)
- `UserRole`: `'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER'` (lines 6). **Note:** No `'GUEST'` role exists.
- `HistoryVisibilityMode`: `'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE'` (line 8).
- `IssueTargetAudience`: `'GROUP_ORG' | 'SYSTEM_ADMIN'` (line 10).
- `PinCategory`: `'MILL' | 'TRACTOR' | 'SUCTION' | 'OTHER'` (line 12).
- `PinApprovalStatus`: `'APPROVED' | 'PENDING' | 'REJECTED'` (line 14).
- `ActorSession` (`thunglom.ts:36-42`): `{ userId, memberId, name, role: UserRole, roleLabel }`.
  - Default on first load (`ThungLomContext.tsx:135`): `INITIAL_SESSIONS[0]` (`U-01` / `M-101` / `นายอานุก` / `PRESIDENT`).
  - Persisted in `localStorage['thunglom_nextjs_active_session_v1']` (`ThungLomContext.tsx:23,219-229,253`); logout sets `sessionStorage['thunglom_explicit_logout'] = 'true'` and redirects to `/login` (`ThungLomContext.tsx:218-223,263-271`).
- `VillageServicePin` (`thunglom.ts:18-34`): `{ id, category, categoryLabel, name, ownerName, phone, priceRate, description, lat, lng, photoUrl?, approvalStatus, createdBy, approvedBy?, createdAt }`.
- `FarmPlot` (`thunglom.ts:44-69`): `{ id, memberId, userId?, ownerName, ownerRole, name, color, strokeColor?, fillOpacity?, riceVariety, startDate?, points: LatLngTuple[], areaSqm, decimalRai, rai, ngan, wah, lockFrameOnManualSize?, manualSizeNote?, historyVisibility?, profilePhoto? }`.
- `FarmingActivityLog` (`thunglom.ts:71-85`): `{ id, plotId, date, stage, title, note, done, isPublic, by, photoUrl?, likes, likedBy }`.
- `IssueOrSystemFeedbackReport` (`thunglom.ts:87-108`): `{ id, plotId, plotName, plotRaiInfo?, ownerName, date, targetAudience, targetLabel, issueType, severity, status, plotCoords?, photoUrl?, escalatedToPresident?, escalatedBy?, detail, solution, likes, likedBy }`.

#### `ThungLomContextValue` (`src/context/ThungLomContext.tsx:63-127`)
Provides `apiClient`, `activeActor`, `availableSessions`, `switchActor`, `handleLogout`, `plots`, `selectedPlot`, `hasEditPermission`, `handleSelectPlot`, `activityLogs`, `issueReports`, `servicePins`, `setServicePins`, `statusBanner`, `setStatusBanner`, `undoCount`, `redoCount`, plot geometry handlers, `handleSaveManualSize`, `handleUpdatePlotColor`, `handleChangePlotVisibility`, `handleToggleSingleLogVisibility`, `handleToggleLogDone`, `handleAddActivityLog`, `handleSubmitIssueReport`, `handleUpdateIssueStatus`, `handleEscalateIssueToPresident`.

#### Existing `ThungLomApiClient` Endpoints (`src/types/thunglom.ts:612-917`)
Constructor defaults `baseUrl = 'http://localhost:8000'` (`ThungLomContext.tsx:30`), which calls FastAPI directly rather than relative `/api/v1/...` (so `next.config.mjs` rewrite is unused by `apiClient`). Every method silently catches network/HTTP errors and returns `{ ..., syncedWithBackend: false }` with local fallback data:
1. `POST ${baseUrl}/api/v1/plots` (`createFarmPlot`, line 652)
2. `PATCH ${baseUrl}/api/v1/plots/${plotId}/privacy` (`updatePlotPrivacy`, line 689; headers `X-Actor-Role`, `X-Actor-Member-Code`)
3. `PATCH ${baseUrl}/api/v1/logs/${logId}/visibility` (`toggleLogVisibility`, line 712; headers `X-Actor-Role`, `X-Actor-Member-Code`)
4. `PATCH ${baseUrl}/api/v1/plots/${plotId}/manual-size` (`updateManualPlotSizeKeepFrame`, line 750; headers `X-Actor-Role`, `X-Actor-Member-Code`)
5. `POST ${baseUrl}/api/v1/issues` (`submitIssueOrSystemFeedback`, line 815; header `X-Actor-Name`) — **Note**: `plot_coords`, `photo_url`, `escalation_mode` are not sent in payload!
6. `POST ${baseUrl}/api/v1/pins` (`createServicePin`, line 861; headers `X-Actor-Role`, `X-Actor-Name`)
7. `PATCH ${baseUrl}/api/v1/pins/${pinId}/approval` (`updateServicePinApproval`, line 903; headers `X-Actor-Role`, `X-Actor-Name`)

#### Missing Frontend–Backend Sync Calls
- **Zero initial `GET` hydration** on mount in `ThungLomContext.tsx` (only reads `localStorage` keys `thunglom_nextjs_plots_v2`, `thunglom_nextjs_logs_v2`, `thunglom_nextjs_issues_v2`, `thunglom_nextjs_pins_v2` at lines 145-172).
- **Local-only mutations (no `apiClient` call)**:
  - `handleToggleLogDone` (`ThungLomContext.tsx:590-598`)
  - `handleAddActivityLog` (`ThungLomContext.tsx:645-677`)
  - `handleUpdateIssueStatus` (`ThungLomContext.tsx:740-761`)
  - `handleEscalateIssueToPresident` (`ThungLomContext.tsx:763-781`)
  - `handleUpdatePlotColor` (`ThungLomContext.tsx:579-588`)
  - All plot vertex edits (`updatePlotPoints`, `handleUndoPin`, `handleRedoPin`)

---

### 1.4 R1 Analysis — Service Pins & Verification (`UnifiedVillageGisMap.tsx` & `app/page.tsx`)

- **Props of `UnifiedVillageGisMap` (`UnifiedVillageGisMap.tsx:33-57`)**:
  - `mode: 'PIN_SERVICE' | 'MEASURE_PLOT'`, `plotViewMode: 'COMMUNITY' | 'MY'`, `pinCategoryFilter: 'ALL' | PinCategory`, `plots`, `selectedPlot`, `servicePins`, `selectedPinId`, `draftPinLat`, `draftPinLng`, `activeActor`, `hasEditPermission`, plus callbacks `onSelectPlot`, `onSelectPin`, `onPickDraftPinLatLng`, `onAddVertexAtLatLng`, `onInsertVertexAt`, `onMoveVertex`, `onDeleteVertexAt`, `onCreateNewPlotWithPoints`.
- **Service Categories & Colors (`thunglom.ts:503-535`)**:
  - `MILL`: `'โรงสีข้าวแต่ละแห่ง'`, `#047857` (emerald)
  - `TRACTOR`: `'รถไถรับจ้าง'`, `#b45309` (amber)
  - `SUCTION`: `'รถดูดข้าวเปลือก'`, `#4338ca` (indigo)
  - `OTHER`: `'บริการชุมชนอื่นๆ'`, `#be123c` (rose)
  - Currently **no short center icon/symbol** is defined in `PIN_CATEGORY_META`.
- **How Service Pins Currently Render (`UnifiedVillageGisMap.tsx:115-121, 362-404`)**:
  - `visibleServicePins` filters `p.approvalStatus === 'APPROVED'` ONLY (`line 117`). `PENDING` pins are **not rendered on the map**.
  - Marker HTML (`lines 374-386`) renders a `40px x 40px` **rounded-square (`border-radius: 12px`)** thumbnail `<img>` plus a category pill below it — **not** circular dots ("จุดวงๆ") with category color and center icon/abbreviation.
  - Clicking a marker calls `onSelectPin(pin.id)` (`line 400`), which updates `selectedPin` card in `app/page.tsx:451-504` showing image, priceRate, description, ownerName, phone (but **no approval status badge or verify button** in the detail card).
- **How Draft Pin Before Confirming Currently Renders (`UnifiedVillageGisMap.tsx:412-433`)**:
  - When `mode === 'PIN_SERVICE'`, renders a draggable red pill badge `"● จุดที่จะปักหมุดใหม่"` (`border-radius: 999px; padding: 3px 10px`), **not** a circular dot ("จุดวงๆ") matching the selected category/preview.
- **How Pin Creation & Verification Currently Work (`app/page.tsx:168-228`, `thunglom.ts:499-501, 842-895`)**:
  - `canApproveServicePins(actor)` returns `true` for `['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER']`.
  - `ThungLomApiClient.createServicePin` (`thunglom.ts:849-855`) **auto-approves** (`approvalStatus: autoApprove ? 'APPROVED' : 'PENDING'`) for `ADMIN`, `PRESIDENT`, `VICE_PRESIDENT`, `MEMBER`! Only `FARMER` creates `PENDING`. This violates R1 ("เมื่อปักหมุดเสร็จแล้วหมุดจะมีสถานะ 'รอตรวจสอบ' โดยยังคงแสดงเป็นจุดวงๆ สถานะรอตรวจสอบบนแผนที่เพื่อให้ผู้เกี่ยวข้องเห็นและกดยืนยันได้").
  - Pending pins only appear in an amber banner box above the page (`app/page.tsx:252-317`), not on the map.
  - Note: `handleApprovePinDecision` (`app/page.tsx:217-228`) sets `approvalStatus` locally without updating `approvedBy` or checking `canApprovePins` in the handler itself. Also note `canApproveServicePins` includes `ADMIN`, whereas R1 specifies verification by `(สมาชิก ประธาน หรือรองประธาน)`.

---

### 1.5 R2 Analysis — Problem Reports Progress Stepper & Auto/Manual Escalation (`app/reports/page.tsx`)

- **Current Data & Statuses (`thunglom.ts:87-108, 418-472`, `ThungLomContext.tsx:679-781`, `app/reports/page.tsx:33-592`)**:
  - Status values used: `'รอดำเนินการ'`, `'กำลังตรวจสอบ'`, `'กำลังติดตาม'` (mapped in UI at `reports/page.tsx:504` to display `'กำลังตรวจสอบ'`), `'แก้ไขแล้ว'`.
  - Summary filter cards (`reports/page.tsx:162-226`): Pending (`รอดำเนินการ`), Reviewing (`กำลังตรวจสอบ`), Resolved (`แก้ไขแล้ว`), Escalated (`ส่งต่อให้ประธาน`).
  - `IssueOrSystemFeedbackReport` has `escalatedToPresident?: boolean` and `escalatedBy?: string`, but **no** `escalationMode` (`AUTO` / `MANUAL`), **no** `memberVerified` / `memberReviewedBy` step, **no** `currentStep`, and **no** distinct `VICE_PRESIDENT` review tracking.
- **Current Workflow Gaps vs R2**:
  1. **No Progress Stepper UI** on report cards (`reports/page.tsx:507-594`); only flat status badges appear.
  2. **No Auto vs Manual escalation checkbox/toggle** anywhere in submission form (`reports/page.tsx:241-435`) or member triage actions (`reports/page.tsx:559-592`).
  3. **No enforcement that issues pass Member review first**: Currently `PRESIDENT`, `VICE_PRESIDENT`, and `ADMIN` (`isExecutive`) can immediately click `"รับเรื่อง / กำลังตรวจสอบ"` or `"ทำเครื่องหมายว่าแก้ไขแล้ว"` on a `'รอดำเนินการ'` issue (`reports/page.tsx:561, 581`) without `MEMBER` having screened/forwarded it.
  4. **Direct resolution by `MEMBER`**: Line 581 allows `isOrgMember` to click `"ทำเครื่องหมายว่าแก้ไขแล้ว"` on any non-escalated issue directly, bypassing President/Vice President completely.
  5. **No backend persistence** for `handleUpdateIssueStatus` or `handleEscalateIssueToPresident` (`ThungLomContext.tsx:740-781`).
  6. **Photo requirement**: `ThungLomContext.tsx:691-698` & `reports/page.tsx:120-127` enforce photo attachment for `FARMER` or `ต้นกล้า` issues (`GROUP_ORG`).

---

### 1.6 R3 Analysis — Rice Variety Definitions, Usage & Request Workflow

- **Current Hardcoded Rice Variety Definitions (6 locations)**:
  1. `src/types/thunglom.ts:54`: `riceVariety: 'RD43' | 'KDML105' | 'RD6' | 'RD79' | 'RICEBERRY' | string`
  2. `src/components/UnifiedVillageGisMap.tsx:678-688`: `<select>` options (`KDML105`, `RD6`, `RD43`, `RD79`, `RICEBERRY`) in Draw New Plot form.
  3. `src/components/InteractiveSatelliteMap.tsx:800-810`: `<select>` options in unused map component.
  4. `src/components/CommunityRosterPanel.tsx:120-127`: `RICE_VARIETY_LABEL` map (`RD43`, `KDML105`, `RD6`, `RD79`, `RICEBERRY`, `'-'`). Note `newMemberVariety` state at line 776 has no `<select>` rendered in the add-member form (lines 1742-1805).
  5. `src/components/WeatherMarketPanel.tsx:39, 108-169, 414`: `type RiceVarietyKey`, `INITIAL_RICE_MARKET` (5 items), and line 414 `if (Array.isArray(parsed) && parsed.length === 5)` which rejects localStorage market data if count ≠ 5!
  6. `src/components/SaleCertificatePanel.tsx:53-84`: `RICE_VARIETY_META` (unused component).
- **Filter/Plot Gaps**:
  - `app/page.tsx` Panel B (edit plot, lines 694-893) has **no** rice variety selector to update an existing plot's variety, and **no** rice variety filter on the map/plot lists.
  - `app/checklists/page.tsx` has **no** rice variety filter.
- **Rice Variety Request Workflow**: **Does not exist anywhere** in the frontend (no types, no context state, no UI form for members to request a new variety, no dual-approval UI requiring BOTH `PRESIDENT` and `VICE_PRESIDENT` approval, no `ADMIN` publish action, no backend endpoints).

---

### 1.7 R4 Analysis — Farming Checklists by Member & Plot under 3 Privacy Levels (`app/checklists/page.tsx`)

- **Current Layout (`src/app/checklists/page.tsx:241-641`)**:
  - Top bar (`lines 245-266`): Single flat `<select>` dropdown (`{p.name} — {p.ownerName}`) across all `plots`, controlling `selectedPlot` in `ThungLomContext`.
  - Left column (`col-span-8`): Displays checklists for **only the single `selectedPlot`** (`activityLogs.filter(log => log.plotId === selectedPlot.id)` at line 162).
  - Inside that single plot view: Privacy `<select>` (`lines 295-307`), Progress bar (`lines 312-329`), Status tabs (`ทั้งหมด | ยังไม่เสร็จ | ทำเสร็จแล้ว`, `lines 333-367`), Stage `<select>` (`lines 370-382`), Add form (`lines 407-521`), and checklist cards (`lines 524-640`).
  - Right column (`col-span-4`): 4-stage static sample photos (`lines 645-674`) and local-only `knowledgePosts` state (`lines 156, 676-722`, not persisted to localStorage or backend).
- **Why Current UX is Hard to Read & Manage**:
  1. **No member selector/filter**: Users cannot select a member (e.g., `นายอานุก`, `นางสาวดวงใจ`) to see all of that member's plots and records together.
  2. **No per-plot cards/sections**: Switching plots requires reopening a flat `<select>` where plots from all members are mixed together; owners with multiple plots (`M-101` has `PLOT-101-A` and `PLOT-101-B`) cannot view their plots separated cleanly into plot cards/sections on one screen.
  3. **Empty data for other plots**: `INITIAL_ACTIVITY_LOGS` (`thunglom.ts:350-416`) only seeds logs for `PLOT-101-A` (4 logs) and `PLOT-101-B` (1 log), and incorrectly attributes `by: 'นายสมศักดิ์ รักนา'` even though `PLOT-101-A/B` belong to `M-101` (`นายอานุก`). Plots `PLOT-102-A`, `PLOT-103-A`, `PLOT-104-A`, `PLOT-105-A` start with zero logs.
- **Privacy Enforcement Gaps (`thunglom.ts:474-497`)**:
  - Current enum: `HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE'`, whereas R4 requires **3 privacy levels**: `PRIVATE`, `GROUP_ONLY`, `PUBLIC`!
  - Current `canViewActivityLog(actor, plot, log)` (`thunglom.ts:481-497`):
    - If `canManagePlot(actor, plot)` (`ADMIN` or `actor.memberId === plot.memberId`) → `true`.
    - If `PRIVATE_ALL` → `false`.
    - If `PUBLIC_ALL` → `true` (even for `FARMER`!).
    - If `SELECTIVE` → returns `Boolean(log.isPublic)` (does NOT check whether viewer is a group member vs external/farmer!).
    - **Missing `GROUP_ONLY` level**: There is currently no distinction between `GROUP_ONLY` (group members/board: `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`) and `PUBLIC` (everyone including `FARMER` / external). Also per-log `isPublic` boolean cannot represent 3-level sharing if logs themselves need `PRIVATE` / `GROUP_ONLY` / `PUBLIC` or plot-level `PRIVATE` / `GROUP_ONLY` / `PUBLIC`.
  - Also `handleAddActivityLog` (`ThungLomContext.tsx:645-677`) and `handleToggleLogDone` (`590-598`) do NOT call any FastAPI backend endpoint.

---

### 1.8 R6 Analysis — Language Rules (`GEMINI.md`) & Project Constraints

- **1. Parenthesized Counts `(N)` Violations** (forbidden on menus, tabs, filters):
  - `AppShell.tsx` main nav and `app/page.tsx` category filters have **no** `(N)` counts (clean).
  - **Violations / occurrences found in**:
    - `src/app/login/page.tsx`: lines `60, 70, 88, 89, 257, 307, 315, 461, 462` (`(5 คน)`, `(20 คน)`, `(รวม 28 คน)` in role labels, cards, and dropdown `<option>`s).
    - `src/components/CommunityRosterPanel.tsx`: lines `158, 184, 197` (`(1/20)`, `(1/5)`), `1507, 1565` (`ถูกใจ ({post.likes})`), `1623-1624` (`(รวม {rosterStats.totalCount} คน)`). (Note: lines 1192-1194 & 1208-1210 use rounded pill badges without parentheses on tabs).
    - `src/components/InteractiveSatelliteMap.tsx`: lines `621, 644, 648` (`ทุกแปลง ({plots.length})`, `แสดงสมาชิกทุกคน ({ownerSummaryList.length} คน)`, `{o.ownerName} ({o.count} แปลง)`).
    - `src/components/VillageServicePinsPanel.tsx`: lines `235, 506` (`({pendingPins.length} รายการรออนุมัติ)`, `({approvedPins.length} รายการ)`).
- **2. Sale Certificate (`ใบรับรองประวัติการเพาะปลูกข้าว...`) Violations**:
  - `src/app/certificate/page.tsx` and `src/app/smart-engine/page.tsx` redirect to `/`, **but** residual files and text remain:
    - `src/components/SaleCertificatePanel.tsx` (entire 736-line file still in `src/components/`).
    - `src/app/layout.tsx:8` (page `<meta name="description">` still mentions `"และใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต"`).
    - `src/app/weather/page.tsx:20` (`certificate: '/smart-engine'`).
    - `src/app/community/page.tsx:170` (`onOpenCertificate={() => {}}`).
    - `src/components/CommunityRosterPanel.tsx:30, 139, 742` (`onOpenCertificate` prop + post-01 text mentioning `"ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต"`).
    - `src/components/WeatherMarketPanel.tsx:63, 119, 181, 206, 1047, 1086-1089` (`certificateBonus`, `"แนะนำจัดเตรียมใบรับรองประวัติการเพาะปลูกข้าว..."`, `"เมื่อนำใบรับรองประวัติการเพาะปลูกข้าวไปแสดง"`).
    - `src/types/thunglom.ts:464` (`ISS-2026-02` `issueType: 'ข้อเสนอแนะระบบแผนที่และการส่งออกใบรับรอง'`).
- **3. Formal Thai Language Check (`GEMINI.md`)**:
  - Searched all `src/**` files for `เช็ค`, `ดูสมาชิก`, `กันลืม`, `ตัวเช็ค`, `ในละแวก`, `แต่ละที่`, `ปักรูป`, `อยากได้`, `อยากรู้` → **0 matches** (previous academic-language cleanup was applied).
  - Remaining minor informal/English-mixed strings to watch when adding/editing UI:
    - `AppShell.tsx:222-225` (`สมาชิกองค์กร (org_member)`, `เกษตรกร (farmer)`, `แอดมินระบบ (admin)`), `CommunityRosterPanel.tsx:872-874` (same role strings), `app/page.tsx:584, 611, 621, 650, 908` (informal placeholders/labels like `"ใช้พิกัด GPS ฉัน"`, `"รถไถพี่หนาน ม.9"`).

---

## 2. Logic Chain

1. **Why R1 requires refactoring both rendering and creation/approval logic**:
   - Observation 1.4 shows `UnifiedVillageGisMap.tsx` filters out `PENDING` pins (`line 117`), renders approved pins as rounded-square images (`line 377`), and renders draft pins as a red pill (`line 415`), while `ThungLomApiClient.createServicePin` (`thunglom.ts:849-855`) auto-approves pins for 4 out of 5 roles.
   - Therefore, to satisfy R1, **all** newly created pins must initially enter `'PENDING'` (`"รอตรวจสอบ"`), both `'PENDING'` and `'APPROVED'` pins must render on the map as circular dots (`จุดวงๆ`) with category color + center icon/symbol + status indicator, the draft picker must also render as a circular dot, and `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT` (plus `ADMIN` if permitted) must be able to click and verify a `'PENDING'` pin directly into `'APPROVED'` (`"ยืนยันแล้ว"`).
2. **Why R2 cannot be solved in `reports/page.tsx` UI alone**:
   - Observation 1.5 & 1.3 show `IssueOrSystemFeedbackReport` lacks fields for member verification, escalation mode (`AUTO` vs `MANUAL`), and step tracking, while `handleUpdateIssueStatus` and `handleEscalateIssueToPresident` in `ThungLomContext.tsx` do not call FastAPI at all.
   - Therefore, both the TypeScript contract (`thunglom.ts`), context handlers (`ThungLomContext.tsx`), FastAPI endpoints, and `app/reports/page.tsx` must enforce the ordered workflow: `Submit` → `Member Review` → `(Auto or Manual Trigger)` → `President & Vice President Decision` → `Resolved`, with `PRESIDENT`, `VICE_PRESIDENT`, and `ADMIN` able to update progress statuses.
3. **Why R3 requires centralizing Rice Varieties into a shared dynamic list**:
   - Observation 1.6 shows 5 rice varieties are hardcoded across 6 files (and `WeatherMarketPanel.tsx:414` even checks `parsed.length === 5`).
   - Therefore, adding an admin-published variety from the R3 approval workflow requires lifting the rice variety catalog into `ThungLomContext` (loaded from FastAPI + fallback seed), replacing hardcoded `<option>` lists in `UnifiedVillageGisMap.tsx`, `app/page.tsx`, `CommunityRosterPanel.tsx`, and `WeatherMarketPanel.tsx`, and adding the request/dual-approval (`PRESIDENT` + `VICE_PRESIDENT`)/admin-publish UI.
4. **Why R4 requires both layout redesign and privacy model alignment**:
   - Observation 1.7 shows `app/checklists/page.tsx` only displays one plot from a flat `<select>` and `HistoryVisibilityMode` uses `'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE'` without a true `GROUP_ONLY` distinction (`MEMBER`/`PRESIDENT`/`VICE_PRESIDENT` vs `FARMER`/guest).
   - Therefore, R4 needs (a) a member selector + per-plot grouped cards/sections in `app/checklists/page.tsx`, (b) aligned 3-level privacy (`PRIVATE`, `GROUP_ONLY`, `PUBLIC` or mapped cleanly with backward compatibility) enforced consistently in `canViewActivityLog` and FastAPI, and (c) seeded logs across multiple members/plots so the grouped view is immediately functional.
5. **Why R5/R6 require coordinated API client & cleanup**:
   - Observation 1.3 & 1.8 show `ThungLomContext` never hydrates from FastAPI `GET` endpoints and `SaleCertificatePanel.tsx` + certificate strings + `(N)` counts still linger in secondary files. Also `tests/harness.js` tests `เวอร์ชันเก่า_HTML`, so Acceptance Criteria for `node tests/test-runner.js` must account for either keeping legacy tests green or extending test coverage appropriately.

---

## 3. Caveats

1. **Backend not inspected in this report**: `เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py`, `backend/schemas.py`, and `init_database.sql` are covered by Explorer 2; exact existing FastAPI endpoint schemas and CORS/header rules must be reconciled with Explorer 2's report before implementation.
2. **Legacy `tests/test-runner.js` scope**: Observed `tests/harness.js:11` points to `เวอร์ชันเก่า_HTML`, not `เวอร์ชันใหม่_NextJS_FastAPI/frontend`. Whether new test cases for R1–R6 should be added to `tests/` (or a Next.js/FastAPI verification script integrated into `test-runner.js`) needs orchestrator decision during planning.
3. **Role semantics for `FARMER` vs `MEMBER` vs `Guest` under R4 (`GROUP_ONLY`)**: Currently `UserRole` has `ADMIN | PRESIDENT | VICE_PRESIDENT | MEMBER | FARMER` (no `GUEST`). Under R4's `GROUP_ONLY` level, whether `FARMER` (external/network farmers) is excluded from `GROUP_ONLY` or included must be explicitly confirmed with Backend/Orchestrator.
4. **Unused/legacy-mirror components**: `InteractiveSatelliteMap.tsx`, `VillageServicePinsPanel.tsx` (`/pins`), `ServicePinsLeafletMap.tsx`, and `SaleCertificatePanel.tsx` still exist in `src/components/`. Updating or removing them avoids stale code/R6 violations.

---

## 4. Conclusion

### Identified Gaps, Risks & Milestone Decomposition Recommendations

| Area | Key Gaps Found | Risks / Dependencies | Suggested Milestone Scope |
|---|---|---|---|
| **M1: Backend & Context Sync (R5)** | No initial `GET` hydration in `ThungLomContext`; `baseUrl` bypasses Next.js proxy; local-only issue/log/variety state; stale `ts/types.ts` | `localStorage` stale data overriding fresh backend state; CORS if using `:8000` directly instead of `/api/v1` proxy | Align `thunglom.ts`, `ThungLomApiClient`, initial `GET` hydration + fallback, and backend endpoints first |
| **M2: Service Pins & Verification (R1)** | Square photo markers instead of circular dots; `PENDING` hidden from map; draft pin is red pill not circle; 4 roles auto-approve on create; no map-click verify action | `canApproveServicePins` vs R1 (`MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`); removing auto-approve breaks old assumption if not updated in both UI & API | Update `UnifiedVillageGisMap.tsx` (circular dot markers for draft, pending, approved + center symbol) & `app/page.tsx` (pending status on create, verify button) |
| **M3: Issue Stepper & Auto/Manual Escalation (R2)** | No Progress Stepper UI; no Auto/Manual escalation checkbox/mode; `MEMBER` can resolve without board or executive can skip `MEMBER`; no backend sync for status/escalation | Must preserve `GROUP_ORG` vs `SYSTEM_ADMIN` routing and photo requirement for `FARMER`/seedling requests | Extend `IssueOrSystemFeedbackReport`, add Stepper + Auto/Manual controls in `app/reports/page.tsx`, enforce step transitions in Context + FastAPI |
| **M4: Rice Variety Request & Dual Approval (R3)** | Rice varieties hardcoded in 6 places; `WeatherMarketPanel` checks `length === 5`; no request/approval/admin-publish flow; plot edit lacks variety selector | Must prevent `ADMIN` from publishing until BOTH `PRESIDENT` AND `VICE_PRESIDENT` approve; dynamic options must propagate to map draw/edit/filters & weather | Centralize rice varieties in `ThungLomContext` + new Request/Approval UI (in dedicated section/page or modal) + wire into plot forms & filters |
| **M5: Checklists by Member/Plot & 3 Privacy Levels (R4)** | Flat plot dropdown shows 1 plot only; no member tabs/selector; no per-plot cards; `GROUP_ONLY` privacy missing (`PUBLIC_ALL`/`SELECTIVE`/`PRIVATE_ALL`); logs only seeded for 2 plots | Legacy `localStorage` `historyVisibility` values (`PUBLIC_ALL`, `SELECTIVE`, `PRIVATE_ALL`) need migration/mapping to `PUBLIC`, `GROUP_ONLY`, `PRIVATE` | Redesign `app/checklists/page.tsx` (member selector + grouped plot cards) + update `canViewActivityLog` & backend privacy checks |
| **M6: R6 Cleanup & Verification** | `(N)` counts in `login`, `CommunityRosterPanel`, `InteractiveSatelliteMap`, `VillageServicePinsPanel`; `SaleCertificatePanel.tsx` & certificate copy in `layout.tsx`, `WeatherMarketPanel`, `thunglom.ts`; `tests/test-runner.js` points to `เวอร์ชันเก่า_HTML` | Leaving `SaleCertificatePanel.tsx` or certificate copy violates R6 acceptance criteria; running `next build` while `next dev` runs on `:3000` is forbidden | Purge certificate component/copy, remove remaining `(N)` counts, verify `GEMINI.md` Thai copy, run `typecheck` & tests |

---

## 5. Verification Method

To independently verify every observation in this report:

1. **Baseline TypeScript Check**:
   ```powershell
   npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck
   ```
   Expected: exits `0` with no errors.
2. **File & Code Inspection Targets**:
   - Roles, types, initial seeds, `ThungLomApiClient`: `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/types/thunglom.ts`
   - Global state & localStorage hydration: `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/context/ThungLomContext.tsx`
   - R1: `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/components/UnifiedVillageGisMap.tsx` (lines 115–121, 362–433) and `src/app/page.tsx` (lines 168–317, 451–504)
   - R2: `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/reports/page.tsx` (lines 162–594)
   - R3: Hardcoded variety search across `src/types/thunglom.ts:54`, `src/components/UnifiedVillageGisMap.tsx:683-687`, `src/components/WeatherMarketPanel.tsx:39,108-169,414`, `src/components/CommunityRosterPanel.tsx:120-127`, `src/components/InteractiveSatelliteMap.tsx:805-809`
   - R4: `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/app/checklists/page.tsx` (lines 160–308) and `src/types/thunglom.ts:481-497`
   - R6: `src/components/SaleCertificatePanel.tsx`, `src/app/layout.tsx:8`, `src/components/WeatherMarketPanel.tsx:119,181,206,1047`, `src/app/login/page.tsx:60,70,257,307,315,461-462`
   - Legacy test target check: `d:\งานred\ออกเเบบงาน\tests\harness.js:11`
3. **Invalidation Conditions**:
   - Any edits to `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/**` or `next.config.mjs` invalidate the line numbers and gap list above.
   - Starting `next dev` on port 3000 invalidates the port-inactive observation and activates the R6 constraint forbidding `next build`.
