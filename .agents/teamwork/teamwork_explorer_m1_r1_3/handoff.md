# Handoff Report — Explorer 3 (Milestone M1, Iteration 1)

**Scope:** Downstream Type Compatibility Audit (`frontend/src/app/**` & `frontend/src/components/**`) and `ThungLomContext.tsx` Hydration & Sync Architecture.
**Core Assessment:** Changing `HistoryVisibilityMode` directly in `frontend/src/types/thunglom.ts` during M1 **will break `npm run typecheck`** in `SaleCertificatePanel.tsx:113,227,412,598-605` (which M1 is forbidden to edit/delete until M5). Keeping `HistoryVisibilityMode` backward-compatible in M1 while introducing `CanonicalVisibilityMode = 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'` + `AnyHistoryVisibilityMode` and dual normalization guarantees **0 TypeScript errors** in M1, while enabling full 3-level sharing, FastAPI `GET` hydration, actor-aware `logs` re-fetching, URI-safe headers, and strict `403`/`409`/`422` error surfacing.

---

## 1. Observation

### 1.1 Mandatory Pre-Read & Baseline
- Read `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md` (R1–R6, Acceptance Criteria), `d:\งานred\ออกเเบบงาน\PROJECT.md` (Milestones M1–M6, Interface Contracts, Exclusive Write Ownership), and `d:\งานred\ออกเเบบงาน\.agents\rules\thai-academic-doc-style.md` (note: `d:\งานred\ออกเเบบงาน\GEMINI.md` does not exist on disk).
- Ran `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` (`tsc --noEmit` with `"strict": true` in `frontend/tsconfig.json:6`): exited with code `0` (0 errors).

### 1.2 Exhaustive Downstream Consumer Audit (`frontend/src/app/**` & `frontend/src/components/**`)

Every `.ts`/`.tsx` file under `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src` was inspected directly.

#### A. `HistoryVisibilityMode` & Legacy Enum (`'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE'`) References
| File | Lines | Exact Code / Usage | Strict TS Impact if `HistoryVisibilityMode` Changes in M1 |
|---|---|---|---|
| `src/components/SaleCertificatePanel.tsx` | 23 | `import { ..., HistoryVisibilityMode, ... } from '@/types/thunglom';` | **BLOCKER (M5 owns deletion)** |
| `src/components/SaleCertificatePanel.tsx` | 113–117 | `const VISIBILITY_LABEL: Record<HistoryVisibilityMode, string> = { PUBLIC_ALL: ..., SELECTIVE: ..., PRIVATE_ALL: ... };` | **TS2739 / TS2353** if `HistoryVisibilityMode` replaces OR even adds `'PRIVATE' \| 'GROUP_ONLY' \| 'PUBLIC'` to the union (because `Record<K, string>` requires every union member as a key!). |
| `src/components/SaleCertificatePanel.tsx` | 227 | `const visibilityMode: HistoryVisibilityMode = selectedPlot?.historyVisibility ?? 'PUBLIC_ALL';` | **TS2322** if `FarmPlot.historyVisibility` includes `'PRIVATE' \| 'GROUP_ONLY' \| 'PUBLIC'` or `'PUBLIC_ALL'` is removed from `HistoryVisibilityMode`. |
| `src/components/SaleCertificatePanel.tsx` | 412, 598–599, 604–605 | `visibilityMode === 'PRIVATE_ALL'`, `(visibilityMode === 'SELECTIVE' && !log.isPublic)` | **TS2367** (no overlap) if `'PRIVATE_ALL'` / `'SELECTIVE'` are removed from `HistoryVisibilityMode`. |
| `src/app/checklists/page.tsx` | 21 | `import { HistoryVisibilityMode, canViewActivityLog } from '../../types/thunglom';` | Compiles if `HistoryVisibilityMode` remains exported. |
| `src/app/checklists/page.tsx` | 298–307 | `value={selectedPlot.historyVisibility ?? 'PUBLIC_ALL'}` + `handleChangePlotVisibility(e.target.value as HistoryVisibilityMode)` + `<option value="PUBLIC_ALL"\|"SELECTIVE"\|"PRIVATE_ALL">` | Compiles as long as `handleChangePlotVisibility` accepts `HistoryVisibilityMode`. (Note: `<select>` options remain legacy strings until M5 updates `checklists/page.tsx`). |
| `src/app/page.tsx` | — | Does NOT reference `HistoryVisibilityMode` or `'PUBLIC_ALL' \| 'PRIVATE_ALL' \| 'SELECTIVE'`. | No impact. |

#### B. `UserRole` & Auth Consumers
| File | Lines | Exact Code / Usage | Strict TS Impact |
|---|---|---|---|
| `src/app/login/page.tsx` | 15, 27, 84–90, 105, 133, 458 | `const ROLE_LABELS: Record<UserRole, string> = { ADMIN: ..., PRESIDENT: ..., VICE_PRESIDENT: ..., MEMBER: ..., FARMER: ... };` and `INITIAL_SESSIONS.find((s) => s.role === role)` | **TS2741** if `'PUBLIC'` is added to `UserRole`. Keep `UserRole` strictly 5 roles; use `UserRole \| 'PUBLIC'` only inside `ThungLomApiClient` header helpers. |

#### C. `useThungLom()` Consumers & Action Signatures
1. `src/app/layout.tsx:3,27` — Imports `{ ThungLomProvider }`, wraps `{children}`.
2. `src/components/AppShell.tsx:20,62-69` — Reads `activeActor`, `availableSessions`, `switchActor`, `handleLogout`, `statusBanner`, `hasEditPermission`. Toast `useEffect([statusBanner])` (lines 71–82) skips initial mount and displays for 3.6s on every `statusBanner` string change.
3. `src/app/page.tsx:21,62-85,186-228` — Destructures `apiClient`, `activeActor`, `plots`, `selectedPlot`, `servicePins`, `setServicePins`, `hasEditPermission`, `handleSelectPlot`, `setStatusBanner`, `undoCount`, `redoCount`, `handleAddVertexAtLatLng`, `handleInsertVertexAt`, `handleMoveVertex`, `handleDeleteVertexAt`, `handleRemoveLastPin`, `handleShiftFrame`, `handleUndoPin`, `handleRedoPin`, `handleCreateNewPlotWithPoints`, `handleSaveManualSize`, `handleUpdatePlotColor`. Calls `apiClient.createServicePin({...}, activeActor)` directly (line 186) and `apiClient.updateServicePinApproval(pinId, status, activeActor)` directly (line 218). Reads `selectedPin.category`, `categoryLabel`, `photoUrl`, `name`, `priceRate`, `description`, `ownerName`, `phone`, `approvalStatus`, `createdBy`.
4. `src/app/checklists/page.tsx:20,122-134,163,210,300,545,629` — Destructures `activeActor`, `plots`, `selectedPlot`, `hasEditPermission`, `handleSelectPlot`, `activityLogs`, `setStatusBanner`, `handleChangePlotVisibility`, `handleToggleSingleLogVisibility`, `handleToggleLogDone`, `handleAddActivityLog`. Calls:
   - `handleAddActivityLog({ stage, date, title, note, done, isPublic, photoUrl })` (omits `plotId` -> defaults to `selectedPlot.id`).
   - `handleToggleLogDone(log.id)`
   - `handleToggleSingleLogVisibility(log)`
   - `handleChangePlotVisibility(e.target.value as HistoryVisibilityMode)`
   - `canViewActivityLog(activeActor, selectedPlot, log)`
5. `src/app/reports/page.tsx:14-15,36-44,128,564,574,584` — Destructures `activeActor`, `plots`, `selectedPlot`, `issueReports`, `handleSubmitIssueReport`, `handleUpdateIssueStatus`, `handleEscalateIssueToPresident`. Calls:
   - `handleSubmitIssueReport({ plotId, targetAudience, issueType, severity, detail, solution, photoUrl })` -> expects `Promise<boolean>` (omits `escalationMode`).
   - `handleUpdateIssueStatus(item.id, 'กำลังตรวจสอบ')` and `handleUpdateIssueStatus(item.id, 'แก้ไขแล้ว')` (2 args, return ignored).
   - `handleEscalateIssueToPresident(item.id)` (1 arg, return ignored).
   - Reads `IssueOrSystemFeedbackReport` fields: `id`, `status`, `targetAudience`, `escalatedToPresident`, `date`, `issueType`, `plotName`, `plotRaiInfo`, `plotCoords`, `detail`, `photoUrl`, `solution`.
6. `src/app/community/page.tsx:8,11` — Destructures `activeActor`, `plots`, `issueReports`, `setStatusBanner`. Reads `i.status`, `i.escalatedToPresident`, `p.rai`, `p.ngan`, `p.wah`.
7. `src/app/pins/page.tsx:6,9` — Destructures `activeActor`, `apiClient`, `setStatusBanner`, passes to `<VillageServicePinsPanel>`.
8. `src/app/weather/page.tsx:7,11` — Destructures `setStatusBanner`.
9. `src/components/VillageServicePinsPanel.tsx:17-23,59,133,169` — Destructures `servicePins: pins, setServicePins: setPins`. Calls `apiClient.createServicePin({...}, currentSession)` and `apiClient.updateServicePinApproval(pinId, status, currentSession)`. Calls `canApproveServicePins(currentSession)`.
10. `src/components/UnifiedVillageGisMap.tsx:18-28,33-57` — Imports `calculatePolygonAreaThai`, `ActorSession`, `FarmPlot`, `LatLngTuple`, `PIN_CATEGORY_META`, `PinCategory`, `VillageServicePin`, `createOwnerAvatarSvg`, `createServicePhotoSvg`.
11. `src/components/InteractiveSatelliteMap.tsx:22-28,70` — Imports `calculatePolygonAreaThai`, `useThungLom`, `ActorSession`, `FarmPlot`, `LatLngTuple`, `PIN_CATEGORY_META`; destructures `{ servicePins } = useThungLom()`.
12. `src/components/ServicePinsLeafletMap.tsx:7` — Imports `PIN_CATEGORY_META`, `VillageServicePin`.
13. `src/components/CommunityRosterPanel.tsx:4,26,764` — Imports `useThungLom`, `ActorSession`; destructures `{ plots } = useThungLom()`.
14. `src/components/WeatherMarketPanel.tsx` — No imports from `ThungLomContext` or `types/thunglom`.

### 1.3 Existing Bugs Observed in `ThungLomContext.tsx` & `src/types/thunglom.ts`
1. **No initial `GET` hydration**: `ThungLomContext.tsx:144-172` only reads `localStorage` (`thunglom_nextjs_*_v2`) and falls back to `INITIAL_*`; it never calls `GET /api/v1/plots`, `/logs`, `/issues`, `/pins`, `/rice-varieties`, or `/rice-variety-requests`.
2. **Non-ASCII HTTP Header Bug**: `src/types/thunglom.ts:819,866,908` sends raw Thai strings in `'X-Actor-Name'` (e.g., `'นายอานุก'`). Fetch API `Headers` strictly rejects code points `> 0xFF` (`TypeError: String contains non ISO-8859-1 code point`), causing `fetch` to throw synchronously and silently enter offline fallback on every request carrying `X-Actor-Name`.
3. **Missing Actor Headers & Payload Fields**: `ThungLomApiClient.createFarmPlot` (`thunglom.ts:654`) omits `X-Actor-Role`/`X-Actor-Member-Code`; `submitIssueOrSystemFeedback` (`thunglom.ts:817-830`) omits `X-Actor-Role`, `X-Actor-Member-Code`, `plot_coords`, `photo_url`, and `escalation_mode`.
4. **Silent `403`/`409`/`422` Failure Swallowing**: `ThungLomContext.tsx:559-576,605-622,631-642` ignores `!res.ok` (`syncedWithBackend: false`) and still overwrites React state as if the mutation succeeded; `handleAddActivityLog`, `handleToggleLogDone`, `handleUpdatePlotColor`, `handleUpdateIssueStatus`, `handleEscalateIssueToPresident`, `updatePlotPoints` never call FastAPI at all.
5. **Pin Auto-Approval Violation (R1)**: `thunglom.ts:849-856` sets `approvalStatus: autoApprove ? 'APPROVED' : 'PENDING'` in `createServicePin` fallback, violating R1 (`POST /api/v1/pins` must ALWAYS start as `'PENDING'` for all roles).
6. **Hardcoded `http://localhost:8000`**: `ThungLomContext.tsx:30` constructs `new ThungLomApiClient('http://localhost:8000')` instead of `''` (relative `/api/v1/...` via `frontend/next.config.mjs:5-12` rewrite).
7. **Seed Mismatch in `INITIAL_ACTIVITY_LOGS`**: `thunglom.ts:352-402` assigns `by: 'นายสมศักดิ์ รักนา'` to `PLOT-101-A` / `PLOT-101-B` (owned by `M-101` `นายอานุก`) and has no initial logs for `PLOT-102-A`..`PLOT-105-A`.

---

## 2. Logic Chain

1. **Zero-Breakage M1 TypeScript Strategy (`HistoryVisibilityMode` & `UserRole`)**:
   - From Observation 1.2.A, `SaleCertificatePanel.tsx` cannot be touched in M1 (`PROJECT.md:128`) yet is compiled by `tsc --noEmit`. Its `Record<HistoryVisibilityMode, string>` (line 113) and `const visibilityMode: HistoryVisibilityMode = selectedPlot?.historyVisibility ?? 'PUBLIC_ALL'` (line 227) mathematically forbid either replacing `HistoryVisibilityMode` or expanding it to 6 members in M1.
   - Therefore, in M1:
     - Keep `export type HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE';` and `FarmPlot.historyVisibility?: HistoryVisibilityMode;` in `frontend/src/types/thunglom.ts`.
     - Add `export type CanonicalVisibilityMode = 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';` and `export type AnyHistoryVisibilityMode = CanonicalVisibilityMode | HistoryVisibilityMode;`, plus optional `FarmPlot.visibilityMode?: CanonicalVisibilityMode;`.
     - Type `handleChangePlotVisibility: (mode: AnyHistoryVisibilityMode, plotId?: string) => Promise<void>` and `ThungLomApiClient.updatePlotPrivacy(..., historyVisibility: AnyHistoryVisibilityMode, ...)` so M1 `checklists/page.tsx:300` compiles unchanged AND canonical `'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'` values work seamlessly across backend & context. (M5 can switch `HistoryVisibilityMode` to `'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'` once `SaleCertificatePanel.tsx` is deleted and `checklists/page.tsx` is updated).
     - Note: `ts/types.ts` is not imported by any file in `frontend/src/` (verified by `Select-String`), so `ts/types.ts` can adopt `'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'` (or union) freely in M1.
   - From Observation 1.2.B, `login/page.tsx:84` uses `Record<UserRole, string>`, so `UserRole` must remain the 5 authenticated roles; use `UserRole | 'PUBLIC'` only for `X-Actor-Role` header parameters.
2. **Optional Extensions on Existing Interfaces & Signatures**:
   - From Observation 1.2.C, adding optional properties (`workflowStage?`, `escalationMode?`, `memberReviewed?`, etc.) to `IssueOrSystemFeedbackReport`, `approvedAt?` to `VillageServicePin`, `RiceVariety` / `RiceVarietyRequest` types, and making new parameters optional on `handleEscalateIssueToPresident(issueId, options?)`, `handleUpdateIssueStatus(issueId, nextStatus, solution?)`, `handleSubmitIssueReport({ ..., escalationMode? })`, `handleAddActivityLog({ plotId?, ... })` preserves 100% call-site compatibility across `app/reports/page.tsx`, `app/checklists/page.tsx`, `app/page.tsx`, and `app/community/page.tsx`.
3. **Hydration, Actor-Scoped `logs` Sync & Error Surfacing**:
   - From Observation 1.3.1–1.3.4, `ThungLomContext.tsx` must hydrate `activeActor` from `localStorage` first (`sessionHydrated`), normalize any legacy `localStorage` data (`PRIVATE_ALL->PRIVATE`, `SELECTIVE->GROUP_ONLY`, `PUBLIC_ALL->PUBLIC` + legacy issue fields), and then execute FastAPI `GET` hydration for all 6 resources via relative `/api/v1/*` proxy.
   - Because `GET /api/v1/logs` enforces `can_actor_view_log` server-side using `X-Actor-Role` and `X-Actor-Member-Code`, `ThungLomContext.tsx` must re-fetch `/api/v1/logs` whenever `activeActor.role` or `activeActor.memberId` changes, while preserving offline `localStorage` logs when backend is unreachable.
   - To prevent `ByteString` exceptions on Thai names, `X-Actor-Name` must be `encodeURIComponent(actorName)` (paired with `urllib.parse.unquote` in FastAPI).
   - Every mutation must distinguish HTTP `4xx` (`403`/`409`/`422`) from network errors: on `4xx`, parse `detail`, display via `setStatusBanner`, and **abort** local state mutation; only fall back to local mutation when offline (and still run client-side RBAC/workflow guards first).

---

## 3. Caveats

1. **`checklists/page.tsx` M1 Runtime Select Binding**: Until M5 updates `app/checklists/page.tsx:298-307` `<option>` values (`PUBLIC_ALL`, `SELECTIVE`, `PRIVATE_ALL`), keeping `FarmPlot.historyVisibility` populated via `toLegacyVisibility(canonicalMode)` ensures the dropdown continues to display the correct selected option in M1–M4 while `FarmPlot.visibilityMode` and backend payloads use `'PUBLIC' | 'GROUP_ONLY' | 'PRIVATE'`.
2. **`canViewActivityLog` vs Single-Log `isPublic`**: `PROJECT.md:111-115` defines 3-level visibility strictly at plot level (`PRIVATE` -> owner/admin; `GROUP_ONLY` -> owner/admin/`MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`; `PUBLIC` -> everyone). If single-log `isPublic === false` should still hide individual logs from non-owners on `GROUP_ONLY`/`PUBLIC` plots, verify alignment between `backend/main.py:can_actor_view_log` and `src/types/thunglom.ts:canViewActivityLog` so backend and frontend never diverge.
3. **`WeatherMarketPanel.tsx` & `CommunityRosterPanel.tsx` Rice Varieties**: Both currently hardcode 5 varieties (`WeatherMarketPanel.tsx:108-169`, `CommunityRosterPanel.tsx:120-127`). Exposing `riceVarieties` from `ThungLomContext` in M1 prepares M4/M5 to replace those hardcoded lists without touching those components in M1.
4. **Missing `GEMINI.md`**: `d:\งานred\ออกเเบบงาน\GEMINI.md` does not exist; Thai academic wording rules reside in `d:\งานred\ออกเเบบงาน\.agents\rules\thai-academic-doc-style.md` and were checked against all proposed `statusBanner` strings.

---

## 4. Conclusion (Implementation-Ready M1 Specification)

### 4.1 Exact Type & Export Contract for `frontend/src/types/thunglom.ts`

1. **Keep unchanged**:
   - `UserRole = 'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER'`
   - `HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE'` (M1 TS compatibility for `SaleCertificatePanel.tsx` & `checklists/page.tsx`)
   - `IssueTargetAudience`, `PinCategory`, `PinApprovalStatus`, `LatLngTuple`, `ActorSession`, `PIN_CATEGORY_META`, `INITIAL_SESSIONS`.
2. **Add new types & normalization helpers**:
   - `export type CanonicalVisibilityMode = 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';`
   - `export type AnyHistoryVisibilityMode = CanonicalVisibilityMode | HistoryVisibilityMode;`
   - `export type EscalationMode = 'AUTO' | 'MANUAL';`
   - `export type IssueWorkflowStage = 'SUBMITTED' | 'MEMBER_REVIEWED' | 'ESCALATED_TO_EXECUTIVES' | 'IN_PROGRESS' | 'RESOLVED';`
   - `export type RiceVarietyRequestStatus = 'PENDING_APPROVAL' | 'READY_FOR_ADMIN' | 'PUBLISHED' | 'REJECTED';`
   - `export interface RiceVariety { code: string; nameTh: string; description: string; harvestDays?: number | null; isDefault: boolean; createdBy: string; createdAt: string; }`
   - `export interface RiceVarietyRequest { id: string; code: string; nameTh: string; description: string; harvestDays?: number | null; requestedBy: string; requestedByMemberId: string; requestedByRole: string; requestedAt: string; presidentApproved: boolean; presidentApprovedBy?: string | null; presidentApprovedAt?: string | null; vicePresidentApproved: boolean; vicePresidentApprovedBy?: string | null; vicePresidentApprovedAt?: string | null; adminPublished: boolean; publishedBy?: string | null; publishedAt?: string | null; status: RiceVarietyRequestStatus; rejectionReason?: string | null; }`
   - `export function normalizeVisibilityMode(mode?: string | null): CanonicalVisibilityMode` (`PRIVATE_ALL->PRIVATE`, `SELECTIVE->GROUP_ONLY`, `PUBLIC_ALL->PUBLIC`, default `'PUBLIC'`).
   - `export function toLegacyVisibilityMode(mode?: string | null): HistoryVisibilityMode` (`PRIVATE->PRIVATE_ALL`, `GROUP_ONLY->SELECTIVE`, `PUBLIC->PUBLIC_ALL`, default `'PUBLIC_ALL'`).
3. **Extend existing interfaces (backward-compatible)**:
   - `FarmPlot`: keep `historyVisibility?: HistoryVisibilityMode;`, add `visibilityMode?: CanonicalVisibilityMode;`.
   - `VillageServicePin`: add optional `approvedAt?: string | null; createdByRole?: string; createdByMemberId?: string;`.
   - `IssueOrSystemFeedbackReport`: add optional `workflowStage?: IssueWorkflowStage; escalationMode?: EscalationMode; memberReviewed?: boolean; memberReviewedBy?: string | null; memberReviewedAt?: string | null; memberReviewNote?: string | null; escalatedAt?: string | null; manualForwardConfirmed?: boolean; updatedBy?: string | null; updatedAt?: string | null;`.
4. **Update `canViewActivityLog(actor, plot, _log)`**:
   - Normalize `const mode = normalizeVisibilityMode(plot.visibilityMode ?? plot.historyVisibility);`
   - If `canManagePlot(actor, plot)` -> `true`.
   - If `mode === 'PRIVATE'` -> `false`.
   - If `mode === 'GROUP_ONLY'` -> `['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role)`.
   - If `mode === 'PUBLIC'` -> `true`.
5. **Update `ThungLomApiClient`**:
   - Helper `buildActorHeaders(actor?: { role?: UserRole | 'PUBLIC'; memberId?: string; memberCode?: string; name?: string })`:
     - `'X-Actor-Role': actor?.role ?? 'PUBLIC'`
     - `'X-Actor-Member-Code': actor?.memberId ?? actor?.memberCode ?? ''`
     - `'X-Actor-Name': encodeURIComponent(actor?.name ?? 'ผู้เยี่ยมชม')` (critical: avoids `ByteString` crash on Thai characters!).
   - Helper `requestJson<T>(...)` returning `{ ok: boolean; data?: T; syncedWithBackend: boolean; statusCode?: number; errorMessage?: string; isOfflineFallback?: boolean }`:
     - On `!res.ok`: parse JSON `detail` (string or array from FastAPI 422), return `{ ok: false, syncedWithBackend: true, statusCode: res.status, errorMessage }`.
     - On `catch` (network offline): return `{ ok: false, syncedWithBackend: false, isOfflineFallback: true }`.
   - Add/update snake_case <-> camelCase mappers and methods:
     - `listFarmPlots()`, `createFarmPlot(...)` (send actor headers + canonical `history_visibility`), `updateFarmPlot(plotId, patch, actor)` (`PATCH /api/v1/plots/{id}` for `points`, `color`, `rai`, `ngan`, `wah`, `decimal_rai`, `area_sqm`, `rice_variety`), `updatePlotPrivacy(plotId, mode: AnyHistoryVisibilityMode, actor)`, `updateManualPlotSizeKeepFrame(...)`.
     - `listActivityLogs(actor, params?)` (`GET /api/v1/logs`), `createActivityLog(payload, actor)` (`POST /api/v1/logs`), `updateActivityLog(logId, patch, actor)` (`PATCH /api/v1/logs/{id}`), `toggleLogVisibility(logId, isPublic, actor)`, `deleteActivityLog(logId, actor)`.
     - `listIssues(targetAudience?)`, `submitIssueOrSystemFeedback(...)` (include `plot_coords`, `photo_url`, `escalation_mode`, actor headers), `memberReviewIssue(issueId, payload, actor)` (`PATCH /api/v1/issues/{id}/member-review`), `escalateIssueToPresident(issueId, payload, actor)` (`PATCH /api/v1/issues/{id}/escalate`), `updateIssueStatus(issueId, payload, actor)` (`PATCH /api/v1/issues/{id}/status`).
     - `listServicePins(filters?)`, `createServicePin(payload, actor)` (**ALWAYS** set `approvalStatus: 'PENDING'`, `approvedBy: null` in fallback and send actor headers), `updateServicePinApproval(pinId, approvalStatus, actor)`, `deleteServicePin(pinId, actor)`.
     - `listRiceVarieties()`, `listRiceVarietyRequests()`, `requestRiceVariety(payload, actor)`, `approveRiceVarietyRequest(reqId, payload, actor)`, `publishRiceVarietyRequest(reqId, actor)`.

### 4.2 `ThungLomContext.tsx` Hydration, Sync & Handler Specification

1. **Client instance**: `export const apiClient = new ThungLomApiClient('');` (uses Next.js `/api/v1/:path*` proxy).
2. **State**:
   - Existing: `activeActor`, `plots`, `selectedPlotId`, `activityLogs`, `issueReports`, `servicePins`, `undoStackByPlot`, `redoStackByPlot`, `statusBanner`.
   - New: `riceVarieties` (seeded with `INITIAL_RICE_VARIETIES`), `riceVarietyRequests` (`[]`), `sessionHydrated` (`boolean`), `isBackendOnline` (`boolean`).
3. **Storage Keys & Legacy Migration on Mount**:
   - Read `ACTIVE_SESSION_STORAGE_KEY` & `EXPLICIT_LOGOUT_SESSION_KEY` first; set `sessionHydrated = true`.
   - Read `PLOTS_STORAGE_KEY`, `LOGS_STORAGE_KEY`, `ISSUES_STORAGE_KEY`, `PINS_STORAGE_KEY`, plus `RICE_VARIETIES_STORAGE_KEY` (`thunglom_nextjs_rice_varieties_v1`) and `RICE_REQUESTS_STORAGE_KEY` (`thunglom_nextjs_rice_requests_v1`).
   - Run normalizers on parsed `plots` (`normalizeVisibilityMode` + `toLegacyVisibilityMode`), `issues` (backfill `workflowStage`, `escalationMode`, `memberReviewed`, `manualForwardConfirmed`), and `pins` (`approvalStatus` + `categoryLabel`).
4. **Initial FastAPI Hydration (`useEffect` after `sessionHydrated`)**:
   - Parallel `Promise.allSettled` on `listFarmPlots()`, `listActivityLogs(activeActor)`, `listIssues()`, `listServicePins()`, `listRiceVarieties()`, `listRiceVarietyRequests()`.
   - Whenever any endpoint responds `ok: true` with an array, normalize & set state (guarding `plots.length > 0` before replacing `plots` and validating `selectedPlotId`) and set `isBackendOnline = true`. When offline, retain normalized `localStorage` / `INITIAL_*` data.
5. **Actor-Change `logs` Re-Fetch (`useEffect([activeActor.role, activeActor.memberId, sessionHydrated])`)**:
   - Calls `apiClient.listActivityLogs(activeActor)` whenever `activeActor` switches via `switchActor` or login restore.
   - If `res.ok`, replaces `activityLogs` state with server-filtered logs; importantly, do **not** clobber an offline full-logs cache if `res` fails due to offline mode.
6. **Updated & New Context Handlers (`ThungLomContextValue`)**:
   - Keep ALL existing property/method names (`servicePins`, `setServicePins`, etc.) intact.
   - Every mutating handler:
     1. Performs client-side RBAC/workflow guard first (using formal Thai wording from `thai-academic-doc-style.md`).
     2. Awaits `apiClient.*` with `activeActor`.
     3. If `res.statusCode` is `4xx` (`403`/`409`/`422`): surfaces `res.errorMessage` via `setStatusBanner` and **does not** mutate state.
     4. If `res.ok` (synced) or `res.isOfflineFallback` (offline): updates React state (`plots`/`activityLogs`/`issueReports`/`servicePins`/`riceVarieties`/`riceVarietyRequests`) and sets `statusBanner`.
   - Specific handlers to expose in `ThungLomContextValue`:
     - `riceVarieties: RiceVariety[]`
     - `riceVarietyRequests: RiceVarietyRequest[]`
     - `isBackendOnline: boolean`
     - `handleApproveServicePin: (pinId: string, decision: PinApprovalStatus) => Promise<boolean>` (any one of `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`)
     - `handleDeleteServicePin: (pinId: string) => Promise<boolean>`
     - `handleMemberReviewIssue: (issueId: string, options?: { escalationMode?: EscalationMode; note?: string }) => Promise<boolean>` (`MEMBER` only; `AUTO` sets `escalatedToPresident: true, workflowStage: 'ESCALATED_TO_EXECUTIVES'`; `MANUAL` sets `workflowStage: 'MEMBER_REVIEWED', escalatedToPresident: false`)
     - `handleEscalateIssueToPresident: (issueId: string, options?: { forwardToExecutives?: boolean; escalationMode?: EscalationMode }) => Promise<void>` (requires `memberReviewed === true`)
     - `handleUpdateIssueStatus: (issueId: string, nextStatus: 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว', solution?: string) => Promise<void>` (`PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`; requires `memberReviewed && escalatedToPresident`)
     - `handleRequestRiceVariety: (payload: { code: string; nameTh: string; description: string; harvestDays?: number }) => Promise<boolean>`
     - `handleApproveRiceVarietyRequest: (requestId: string, decision: 'APPROVE' | 'REJECT', reason?: string) => Promise<boolean>` (`PRESIDENT` sets `presidentApproved`; `VICE_PRESIDENT` sets `vicePresidentApproved` independently)
     - `handlePublishRiceVariety: (requestId: string) => Promise<boolean>` (`ADMIN` only; blocked unless `presidentApproved && vicePresidentApproved`)
     - `handleAddActivityLog`, `handleToggleLogDone`, `handleDeleteActivityLog: (logId: string) => Promise<boolean>`, `handleToggleSingleLogVisibility`, `handleChangePlotVisibility` (all check ownership via `canManagePlot(activeActor, targetPlot)` on the target log/plot's `plotId`, not blindly `selectedPlot`!)
     - `handleUpdatePlotColor`, `handleSaveManualSize`, and `updatePlotPoints` / `handleUndoPin` / `handleRedoPin` (sync polygon `points`, `color`, and computed area when `!lockFrameOnManualSize` to `PATCH /api/v1/plots/{id}`).

---

## 5. Verification Method

1. **TypeScript Zero-Breakage Gate (must exit `0` with 0 errors without modifying `app/*` or `components/*`)**:
   ```powershell
   npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck
   ```
2. **Static Reference Verification**:
   - Inspect `frontend/src/types/thunglom.ts` to confirm `HistoryVisibilityMode` (`'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE'`), `UserRole` (5 roles), and `FarmPlot.historyVisibility?: HistoryVisibilityMode` are preserved for `SaleCertificatePanel.tsx` and `app/login/page.tsx`.
   - Inspect `frontend/src/context/ThungLomContext.tsx` to confirm `ThungLomContextValue` exports all legacy fields (`servicePins`, `setServicePins`, `handleUpdateIssueStatus`, `handleEscalateIssueToPresident`, `handleToggleLogDone`, `handleAddActivityLog`, etc.) plus all new R1–R4 handlers.
   - Confirm `X-Actor-Name` uses `encodeURIComponent(...)` in `ThungLomApiClient` (no raw Thai characters in `fetch` `headers`).
3. **Runtime / API Integration Verification (once backend M1 is running on `:8000` and `next dev` on `:3000`)**:
   - Verify initial `GET` hydration network calls to `/api/v1/plots`, `/api/v1/logs`, `/api/v1/issues`, `/api/v1/pins`, `/api/v1/rice-varieties`, `/api/v1/rice-variety-requests` return `200`.
   - Switch actor from `PRESIDENT` -> `FARMER` -> `MEMBER` in `AppShell` and verify `GET /api/v1/logs` re-fetches and enforces `PRIVATE` / `GROUP_ONLY` / `PUBLIC` filtering.
   - Trigger forbidden/invalid actions (`FARMER` approving pin -> `403`, `ADMIN` publishing unapproved rice variety -> `409`, escalating unreviewed issue -> `409`) and verify `statusBanner` surfaces FastAPI's `detail` and local state does not mutate.
4. **Invalidation Conditions**:
   - If M5 deletes `SaleCertificatePanel.tsx` and updates `app/checklists/page.tsx` early, `HistoryVisibilityMode` can immediately be narrowed to `CanonicalVisibilityMode` (`'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'`).
   - If backend `PATCH /api/v1/plots/{id}` uses a different path/field contract than specified by the backend explorer, align `ThungLomApiClient.updateFarmPlot` with the backend's exact route.
