# Handoff Report — Explorer 2 (Milestone M1, Iteration 1)

**Core Findings:** `frontend/src/types/thunglom.ts` and `ts/types.ts` require coordinated R1–R4 contract upgrades (`HistoryVisibilityMode = 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'`, R1 `PIN_CATEGORY_META` center symbols + `PENDING`-only pin creation, R2 5-stage issue stepper + `AUTO`/`MANUAL` escalation, R3 `RiceVariety` & `RiceVarietyRequest`), strict RBAC helpers separating `ADMIN` inclusions/exclusions per `PROJECT.md`, aligned 6-plot seeds fixing `PLOT-101-A/B` ownership mismatches and R6 certificate text, and `ThungLomApiClient` fixes for `baseUrl = ''` proxy routing, `encodeURIComponent` on `X-Actor-Name` (preventing browser `fetch()` `TypeError` on Thai characters), and snake_case <-> camelCase hydration/mutation methods. **Critical M1 build blocker discovered:** unused `SaleCertificatePanel.tsx` uses `Record<HistoryVisibilityMode, string>` with legacy keys and will break `npm run typecheck` in M1 unless deleted in M1 (moving its deletion from M5) or updated.

---

## 1. Observation

### 1.1 Mandatory Pre-Read & Environment
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md` (lines 1–42) and `d:\งานred\ออกเเบบงาน\PROJECT.md` (lines 1–129) were read in full.
- `d:\งานred\ออกเเบบงาน\GEMINI.md` does not exist (`read_file` returned `file does not exist`; recursive search for `*GEMINI*` under `d:\งานred\ออกเเบบงาน` returned empty).
- Baseline typecheck: `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck` (`tsc --noEmit`) exited with code `0` cleanly.

### 1.2 `frontend/src/types/thunglom.ts` (917 lines)
- **Roles & Visibility (`thunglom.ts:6-8`)**:
  - Line 6: `export type UserRole = 'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER';`
  - Line 8: `export type HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE';`
  - Consumer check (`app/login/page.tsx:84`): `const ROLE_LABELS: Record<UserRole, string> = { ADMIN: ..., PRESIDENT: ..., VICE_PRESIDENT: ..., MEMBER: ..., FARMER: ... };` — adding `'PUBLIC'` directly to `UserRole` would fail `tsc --noEmit` in `app/login/page.tsx`.
  - Consumer check (`components/SaleCertificatePanel.tsx:113-117, 412, 598-605`): `const VISIBILITY_LABEL: Record<HistoryVisibilityMode, string> = { PUBLIC_ALL: ..., SELECTIVE: ..., PRIVATE_ALL: ... }` and strict `=== 'PRIVATE_ALL'` / `=== 'SELECTIVE'` comparisons. Grep for `SaleCertificatePanel` across `frontend/src` confirms **0 imports** anywhere (`app/certificate/page.tsx:1-12` is already `RemovedCertificateRedirect`), yet `frontend/tsconfig.json:24` includes `"**/*.tsx"`, so `tsc --noEmit` still typechecks `SaleCertificatePanel.tsx`.
  - Consumer check (`app/checklists/page.tsx:298-306`): uses `selectedPlot.historyVisibility ?? 'PUBLIC_ALL'` on `<select value={...}>` and `e.target.value as HistoryVisibilityMode` (typecheck-compatible in M1 if `SaleCertificatePanel.tsx` is removed/updated).
- **R1 Service Pins (`thunglom.ts:12-34, 499-535, 842-916`)**:
  - `VillageServicePin` (`thunglom.ts:18-34`) lacks `createdByMemberId?: string` and `approvedAt?: string | null`.
  - `canApproveServicePins` (`thunglom.ts:499-501`) returns `['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(actor.role)`.
  - `PIN_CATEGORY_META` (`thunglom.ts:503-535`) has `label`, `color`, `badgeBg`, `badgeText`, `badgeBorder`, but lacks a short center icon/symbol for circular map markers (`UnifiedVillageGisMap.tsx:374-386` currently renders 40x40 rounded-square photo thumbnails).
  - `ThungLomApiClient.createServicePin` (`thunglom.ts:849-858`) runs `const autoApprove = canApproveServicePins(actor);` and sets `approvalStatus: autoApprove ? 'APPROVED' : 'PENDING'`, violating R1 / `PROJECT.md § Interface Contracts #2` (all newly created pins must start as `'PENDING'`).
- **R2 Issues (`thunglom.ts:87-108, 418-472, 792-840`)**:
  - `IssueOrSystemFeedbackReport` (`thunglom.ts:87-108`) lacks `workflowStage`, `escalationMode`, `memberReviewed`, `memberReviewedBy`, `memberReviewedAt`, `memberReviewNote`, `escalatedAt`, `manualForwardConfirmed`, `updatedBy`, `updatedAt`.
  - `ThungLomApiClient.submitIssueOrSystemFeedback` (`thunglom.ts:821-830`) omits `plot_coords`, `photo_url`, and `escalation_mode` in the JSON body sent to `POST /api/v1/issues`, breaking `FARMER` photo validation in `backend/main.py:379-387`, and hardcodes fallback `status: 'กำลังติดตาม'` (`thunglom.ts:809`) instead of `'รอดำเนินการ'`.
- **R3 Rice Varieties (`thunglom.ts:54`)**:
  - Only `riceVariety: 'RD43' | 'KDML105' | 'RD6' | 'RD79' | 'RICEBERRY' | string` exists; no `RiceVariety`, `RiceVarietyRequest`, `RiceVarietyRequestStatus`, or `INITIAL_RICE_VARIETIES`.
- **Aligned Seed Mismatches & R6 Cleanup (`thunglom.ts:179-610`)**:
  - `INITIAL_FARM_PLOTS` defines `PLOT-101-A` (`thunglom.ts:181-185`) and `PLOT-101-B` (`thunglom.ts:209-213`) as owned by `memberId: 'M-101'`, `ownerName: 'นายอานุก'`.
  - `INITIAL_ACTIVITY_LOGS` (`thunglom.ts:350-416`) only covers `PLOT-101-A` (`LOG-2026-01/02/03/05`) and `PLOT-101-B` (`LOG-2026-04`) — NO logs for `PLOT-102-A`, `PLOT-103-A`, `PLOT-104-A`, or `PLOT-105-A` — and all 5 logs incorrectly set `by: 'นายสมศักดิ์ รักนา'` (lines 360, 373, 386, 399, 412) instead of `'นายอานุก'`.
  - `INITIAL_ISSUE_REPORTS`: `ISS-2026-01` (`plotId: 'PLOT-101-A'`, line 443) and `ISS-2026-02` (`plotId: 'PLOT-101-B'`, line 460) also incorrectly set `ownerName: 'นายสมศักดิ์ รักนา'` instead of `'นายอานุก'`.
  - `ISS-2026-02` (`thunglom.ts:464`) has `issueType: 'ข้อเสนอแนะระบบแผนที่และการส่งออกใบรับรอง'` (references `ใบรับรอง`, violating R6).
  - `INITIAL_SERVICE_PINS` (`thunglom.ts:558-559, 582-583, 606-607`) uses parenthetical suffixes like `'นายสมศักดิ์ รักนา (เจ้าของแปลง ม.9)'` and `'แอดมินส่วนกลาง (ผู้ดูแลระบบสารสนเทศ)'`.
- **RBAC Helpers (`thunglom.ts:474-501`)**:
  - `canManagePlot` (`thunglom.ts:474-479`): checks `actor.role === 'ADMIN'` or `actor.memberId === plot.memberId` (no guard if `actor.memberId === ''` and `plot.memberId === ''`).
  - `canViewActivityLog` (`thunglom.ts:481-497`): checks legacy `'PRIVATE_ALL'` / `'PUBLIC_ALL'` / `log.isPublic`, does not enforce `'GROUP_ONLY'` role restriction (`MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN` only; `FARMER` and `PUBLIC` blocked).
  - Missing helpers: `canReviewIssueAsMember`, `canEscalateIssue`, `canUpdateIssueStatus`, `canApproveRiceVarietyRequest`, `canPublishRiceVariety`, `canSubmitRiceVarietyRequest`.
- **`ThungLomApiClient`, `next.config.mjs` & Fetch Header Encoding**:
  - `frontend/next.config.mjs:5-12` rewrites `/api/v1/:path*` -> `http://localhost:8000/api/v1/:path*`.
  - `thunglom.ts:613` and `ThungLomContext.tsx:30` hardcode `'http://localhost:8000'` instead of defaulting to `''` in the browser to use the Next.js proxy.
  - `thunglom.ts:819, 866, 908` and `ts/types.ts:203` pass raw Thai strings in `'X-Actor-Name': actor.name` (e.g. `'นายอานุก'`). In browser `fetch()` (and Node `undici`), any header value containing code points `> 0xFF` (`ISO-8859-1`) throws `TypeError: Failed to execute 'fetch' on 'Window': String contains non ISO-8859-1 code point`, causing `ThungLomApiClient`'s `try/catch` to fail silently and return `syncedWithBackend: false` before any HTTP request leaves the browser.
  - `ThungLomApiClient` is missing GET hydration methods (`listFarmPlots`, `listActivityLogs`, `listIssues`, `listServicePins`, `listRiceVarieties`, `listRiceVarietyRequests`) and mutation methods (`updatePlotPoints`, `updatePlotColor`, `createActivityLog`, `updateActivityLog`, `deleteActivityLog`, `deleteServicePin`, `memberReviewIssue`, `escalateIssue`, `updateIssueStatus`, `createRiceVarietyRequest`, `approveRiceVarietyRequest`, `publishRiceVariety`), as well as snake_case <-> camelCase response mappers.
- **`เวอร์ชันใหม่_NextJS_FastAPI/ts/types.ts` (221 lines)**:
  - Out of sync: lacks service pin types, R2 issue workflow types, R3 rice variety types, canonical `HistoryVisibilityMode`, RBAC helpers, header encoding, snake_case <-> camelCase mappers, and new `ThungLomApiClient` methods.

---

## 2. Logic Chain (Implementation-Ready M1 Specification)

### 2.1 `frontend/src/types/thunglom.ts` — Exact Types & Constants

1. **Roles & Actor Identity** (preserving `app/login/page.tsx` `Record<UserRole, string>`):
```ts
export type UserRole = 'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER';
export type ActorRole = UserRole | 'PUBLIC';

export interface ActorSession {
  userId: string;
  memberId: string;
  name: string;
  role: UserRole;
  roleLabel: string;
}

export interface ActorContextLike {
  userId?: string;
  memberId: string;
  name?: string;
  role: ActorRole;
}
```
2. **R1 — Service Pins**:
```ts
export type PinCategory = 'MILL' | 'TRACTOR' | 'SUCTION' | 'OTHER';
export type PinApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const PIN_APPROVAL_STATUS_LABEL: Record<PinApprovalStatus, string> = {
  PENDING: 'รอตรวจสอบ',
  APPROVED: 'ยืนยันแล้ว',
  REJECTED: 'ไม่ผ่านการตรวจสอบ',
};

export interface PinCategoryMetaItem {
  label: string;
  shortLabel: string;
  shortSymbol: string; // Center symbol inside circular dot (no emoji)
  svgPath: string;     // Clean 24x24 Lucide-compatible SVG inner elements for Leaflet divIcon
  color: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}
```
- `PIN_CATEGORY_META` values (preserving all existing colors/classes + adding `shortLabel`, `shortSymbol`, `svgPath`):
  - `MILL`: `shortLabel: 'โรงสี'`, `shortSymbol: 'สี'`, `color: '#047857'` (plus wheat/factory SVG paths)
  - `TRACTOR`: `shortLabel: 'รถไถ'`, `shortSymbol: 'ไถ'`, `color: '#b45309'` (plus tractor SVG paths)
  - `SUCTION`: `shortLabel: 'รถดูด'`, `shortSymbol: 'ดูด'`, `color: '#4338ca'` (plus wind/suction SVG paths)
  - `OTHER`: `shortLabel: 'อื่นๆ'`, `shortSymbol: 'อื่น'`, `color: '#be123c'` (plus wrench/service SVG paths)
- `VillageServicePin`: add `createdByMemberId?: string;` and `approvedAt?: string | null;`.

3. **R2 — Issue Reports & 5-Stage Escalation**:
```ts
export type EscalationMode = 'AUTO' | 'MANUAL';

export type IssueWorkflowStage =
  | 'SUBMITTED'
  | 'MEMBER_REVIEWED'
  | 'ESCALATED_TO_EXECUTIVES'
  | 'IN_PROGRESS'
  | 'RESOLVED';

export type IssueStatus = 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว';

export const ISSUE_WORKFLOW_STAGES: ReadonlyArray<{
  key: IssueWorkflowStage;
  step: number;
  label: string;
  shortLabel: string;
}> = [
  { key: 'SUBMITTED', step: 1, label: 'รอดำเนินการ', shortLabel: 'รับเรื่อง' },
  { key: 'MEMBER_REVIEWED', step: 2, label: 'ผ่านการตรวจสอบจากสมาชิกกลุ่ม', shortLabel: 'สมาชิกตรวจ' },
  { key: 'ESCALATED_TO_EXECUTIVES', step: 3, label: 'ส่งต่อถึงประธานและรองประธาน', shortLabel: 'ส่งต่อผู้บริหาร' },
  { key: 'IN_PROGRESS', step: 4, label: 'กำลังดำเนินการแก้ไข', shortLabel: 'กำลังแก้ไข' },
  { key: 'RESOLVED', step: 5, label: 'แก้ไขแล้ว', shortLabel: 'แก้ไขแล้ว' },
];
```
- Extended `IssueOrSystemFeedbackReport` (keeping new fields optional at the interface boundary for backward compatibility while populating them in all seeds, mappers, and `ThungLomContext`):
```ts
export interface IssueOrSystemFeedbackReport {
  id: string;
  plotId: string;
  plotName: string;
  plotRaiInfo?: string;
  ownerName: string;
  date: string;
  targetAudience: IssueTargetAudience;
  targetLabel: string;
  issueType: string;
  severity: string;
  status: IssueStatus | 'กำลังติดตาม' | string;
  plotCoords?: string;
  photoUrl?: string;
  workflowStage?: IssueWorkflowStage;
  escalationMode?: EscalationMode;
  memberReviewed?: boolean;
  memberReviewedBy?: string | null;
  memberReviewedAt?: string | null;
  memberReviewNote?: string;
  escalatedToPresident?: boolean;
  escalatedBy?: string | null;
  escalatedAt?: string | null;
  manualForwardConfirmed?: boolean;
  updatedBy?: string | null;
  updatedAt?: string | null;
  detail: string;
  solution: string;
  likes: number;
  likedBy: string[];
}
```
- Helper `normalizeIssueWorkflowStage(issue: Partial<IssueOrSystemFeedbackReport>): IssueWorkflowStage`:
  - If `issue.workflowStage` is a valid `IssueWorkflowStage`, return it.
  - Otherwise derive from legacy fields: `status === 'แก้ไขแล้ว'` -> `'RESOLVED'`; `escalatedToPresident && (status === 'กำลังตรวจสอบ' || status === 'กำลังติดตาม')` -> `'IN_PROGRESS'`; `escalatedToPresident` -> `'ESCALATED_TO_EXECUTIVES'`; `memberReviewed` -> `'MEMBER_REVIEWED'`; else `'SUBMITTED'`.

4. **R3 — Rice Varieties & Dual-Approval Workflow**:
```ts
export interface RiceVariety {
  code: string;
  nameTh: string;
  description: string;
  harvestDays?: number | null;
  isDefault: boolean;
  createdBy: string;
  createdAt: string;
}

export type RiceVarietyRequestStatus =
  | 'PENDING_APPROVAL'
  | 'READY_FOR_ADMIN'
  | 'PUBLISHED'
  | 'REJECTED';

export interface RiceVarietyRequest {
  id: string;
  code: string;
  nameTh: string;
  description: string;
  harvestDays?: number | null;
  requestedBy: string;
  requestedByMemberId: string;
  requestedByRole: UserRole | string;
  requestedAt: string;
  presidentApproved: boolean;
  presidentApprovedBy?: string | null;
  presidentApprovedAt?: string | null;
  vicePresidentApproved: boolean;
  vicePresidentApprovedBy?: string | null;
  vicePresidentApprovedAt?: string | null;
  adminPublished: boolean;
  publishedBy?: string | null;
  publishedAt?: string | null;
  status: RiceVarietyRequestStatus;
  rejectionReason?: string | null;
}
```
- `INITIAL_RICE_VARIETIES`: 5 default varieties (`RD43`, `KDML105`, `RD6`, `RD79`, `RICEBERRY`) with `isDefault: true`, `createdBy: 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9'`, `createdAt: '2026-01-01'`.
- `INITIAL_RICE_VARIETY_REQUESTS`: 1 aligned seed request (`RVR-2026-01`, code `'RD85'`, nameTh `'ข้าว กข85 (พื้นแข็งผลผลิตสูง)'`, `requestedBy: 'นายสมศักดิ์ รักนา'`, `requestedByMemberId: 'M-104'`, `requestedByRole: 'MEMBER'`, `presidentApproved: true`, `presidentApprovedBy: 'นายอานุก'`, `vicePresidentApproved: false`, `adminPublished: false`, `status: 'PENDING_APPROVAL'`) — demonstrates partial approval waiting for `VICE_PRESIDENT` before `ADMIN` can publish (must match `backend/storage.py` seed!).

5. **R4 — 3-Level Sharing & Normalization**:
```ts
export type HistoryVisibilityMode = 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';

export const HISTORY_VISIBILITY_META: Record<
  HistoryVisibilityMode,
  { label: string; description: string }
> = {
  PRIVATE: {
    label: 'ส่วนตัว (เฉพาะเจ้าของแปลงและแอดมิน)',
    description: 'เปิดดูได้เฉพาะเจ้าของแปลงนาและแอดมินผู้ดูแลระบบเท่านั้น',
  },
  GROUP_ONLY: {
    label: 'เฉพาะกลุ่ม (สมาชิก ประธาน รองประธาน และแอดมิน)',
    description: 'สมาชิกกลุ่มหลัก ประธาน รองประธาน และแอดมินสามารถดูบันทึกได้ (ซ่อนจากเกษตรกรเครือข่ายและผู้เยี่ยมชม)',
  },
  PUBLIC: {
    label: 'สาธารณะ (ทุกคนดูได้)',
    description: 'เปิดเผยให้สมาชิกกลุ่ม เกษตรกรเครือข่าย และผู้เยี่ยมชมดูบันทึกการทำนาได้',
  },
};

export function normalizeVisibilityMode(raw?: string | null): HistoryVisibilityMode {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'PRIVATE':
    case 'PRIVATE_ALL':
      return 'PRIVATE';
    case 'GROUP_ONLY':
    case 'SELECTIVE':
      return 'GROUP_ONLY';
    case 'PUBLIC':
    case 'PUBLIC_ALL':
    default:
      return 'PUBLIC';
  }
}
```

### 2.2 Exact RBAC Helper Functions (Verified Against `PROJECT.md § Interface Contracts`)

| Function | Exact Rule (`ADMIN` Inclusion/Exclusion Verified) |
|---|---|
| `canManagePlot(actor, plot)` | **Includes `ADMIN`**. Returns `true` if `actor?.role === 'ADMIN'` or `(Boolean(actor?.memberId) && actor.memberId === plot.memberId)`. |
| `canViewActivityLog(actor, plot, _log?)` | **Includes `ADMIN`**. If `canManagePlot(actor, plot)` -> `true`. Else `mode = normalizeVisibilityMode(plot.historyVisibility)`: `'PRIVATE'` -> `false`; `'GROUP_ONLY'` -> `['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor?.role ?? 'PUBLIC')`; `'PUBLIC'` -> `true`. (Matches `PROJECT.md § Interface Contracts #5` strictly; optional 3rd param preserves `checklists/page.tsx:163` call signature.) |
| `canApproveServicePins(actor)` | **Includes `ADMIN`** (per `PROJECT.md #2`: `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, and `ADMIN` override). Returns `['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(actor?.role ?? 'PUBLIC')`. |
| `canReviewIssueAsMember(actor)` | **EXCLUDES `ADMIN` (`MEMBER` only)** per `PROJECT.md #3` ("require `MEMBER` ... `403` for `FARMER`/`PRESIDENT`/`VICE_PRESIDENT` so executives cannot bypass member screening"). Returns `actor?.role === 'MEMBER'`. |
| `canEscalateIssue(actor, issue?)` | **Includes `ADMIN`** per `PROJECT.md #3` ("Allowed roles: `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`"). Role check: `['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor?.role ?? 'PUBLIC')`. If `issue` is provided, also requires `Boolean(issue.memberReviewed)`. |
| `canUpdateIssueStatus(actor, issue?)` | **Includes `ADMIN`** per `PROJECT.md #3` ("Allowed roles: `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`; `MEMBER` & `FARMER` -> `403`"). Role check: `['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor?.role ?? 'PUBLIC')`. If `issue` is provided, also requires `Boolean(issue.memberReviewed) && Boolean(issue.escalatedToPresident)`. |
| `canSubmitRiceVarietyRequest(actor)` | **Includes `ADMIN`** (any authenticated role). Returns `['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER', 'FARMER'].includes(actor?.role ?? 'PUBLIC')`. |
| `canApproveRiceVarietyRequest(actor)` | **EXCLUDES `ADMIN`** per `PROJECT.md #4` ("ONLY `PRESIDENT` or `VICE_PRESIDENT`; `403` for `ADMIN`, `MEMBER`, `FARMER`, `PUBLIC`"). Returns `actor?.role === 'PRESIDENT' || actor?.role === 'VICE_PRESIDENT'`. |
| `canPublishRiceVariety(actor, request?)` | **ONLY `ADMIN`** per `PROJECT.md #4`. Role check: `actor?.role === 'ADMIN'`. If `request` is provided, also requires `request.presidentApproved && request.vicePresidentApproved && !request.adminPublished && request.status !== 'REJECTED'`. |

### 2.3 Aligned Seed Datasets (`INITIAL_*`)

1. **`INITIAL_FARM_PLOTS` (6 plots, balanced 3-level visibility)**:
   - `PLOT-101-A` (`M-101`, `นายอานุก`): `historyVisibility: 'GROUP_ONLY'`
   - `PLOT-101-B` (`M-101`, `นายอานุก`): `historyVisibility: 'PRIVATE'`
   - `PLOT-102-A` (`M-102`, `นางสาวดวงใจ ทุ่งล้อม`): `historyVisibility: 'PUBLIC'`
   - `PLOT-103-A` (`M-103`, `นายวัชรา เดชอุปการ`): `historyVisibility: 'GROUP_ONLY'`
   - `PLOT-104-A` (`M-104`, `นายสมศักดิ์ รักนา`): `historyVisibility: 'PUBLIC'`
   - `PLOT-105-A` (`M-105`, `นายประเสริฐ พะเยา`): `historyVisibility: 'PRIVATE'`

2. **`INITIAL_ACTIVITY_LOGS` (aligned across all 6 plots, `by === plot.ownerName`)**:
   - `PLOT-101-A` (`นายอานุก`, `GROUP_ONLY`): `LOG-2026-01`, `LOG-2026-02`, `LOG-2026-03`, `LOG-2026-05` — fix `by` from `'นายสมศักดิ์ รักนา'` -> `'นายอานุก'`! (Keep `isPublic: true` except `LOG-2026-02` note cleaned to formal wording without implying `PRIVATE_ALL` override.)
   - `PLOT-101-B` (`นายอานุก`, `PRIVATE`): `LOG-2026-04` (fix `by` -> `'นายอานุก'`, `isPublic: false`) + `LOG-2026-06` (`done: false`, `by: 'นายอานุก'`, `isPublic: false`).
   - `PLOT-102-A` (`นางสาวดวงใจ ทุ่งล้อม`, `PUBLIC`): `LOG-2026-07` (`done: true`, `isPublic: true`) + `LOG-2026-08` (`done: false`, `isPublic: true`).
   - `PLOT-103-A` (`นายวัชรา เดชอุปการ`, `GROUP_ONLY`): `LOG-2026-09` (`done: true`, `isPublic: true`) + `LOG-2026-10` (`done: false`, `isPublic: true`).
   - `PLOT-104-A` (`นายสมศักดิ์ รักนา`, `PUBLIC`): `LOG-2026-11` (`done: true`, `isPublic: true`) + `LOG-2026-12` (`done: false`, `isPublic: true`).
   - `PLOT-105-A` (`นายประเสริฐ พะเยา`, `PRIVATE`): `LOG-2026-13` (`done: true`, `isPublic: false`) + `LOG-2026-14` (`done: false`, `isPublic: false`).

3. **`INITIAL_ISSUE_REPORTS` (aligned ownership, R2 workflow fields, R6 cleanup)**:
   - `ISS-2026-00` (`PLOT-102-A`, `นางสาวดวงใจ ทุ่งล้อม`): `status: 'รอดำเนินการ'`, `workflowStage: 'SUBMITTED'`, `escalationMode: 'MANUAL'`, `memberReviewed: false`, `escalatedToPresident: false`, `manualForwardConfirmed: false`.
   - `ISS-2026-01` (`PLOT-101-A`, fix `ownerName` -> `'นายอานุก'`): `status: 'กำลังตรวจสอบ'`, `workflowStage: 'ESCALATED_TO_EXECUTIVES'`, `escalationMode: 'AUTO'`, `memberReviewed: true`, `memberReviewedBy: 'นายสมศักดิ์ รักนา'`, `memberReviewedAt: '2026-09-12'`, `escalatedToPresident: true`, `escalatedBy: 'นายสมศักดิ์ รักนา'`, `escalatedAt: '2026-09-12'`, `manualForwardConfirmed: true`.
   - `ISS-2026-02` (`PLOT-101-B`, fix `ownerName` -> `'นายอานุก'`, fix R6 `issueType` from `'ข้อเสนอแนะระบบแผนที่และการส่งออกใบรับรอง'` -> `'ข้อเสนอแนะระบบแผนที่และการบันทึกขนาดพื้นที่แปลงนา'`): `status: 'แก้ไขแล้ว'`, `workflowStage: 'RESOLVED'`, `escalationMode: 'MANUAL'`, `memberReviewed: true`, `memberReviewedBy: 'นายสมศักดิ์ รักนา'`, `escalatedToPresident: true`, `escalatedBy: 'นายสมศักดิ์ รักนา'`, `manualForwardConfirmed: true`, `updatedBy: 'แอดมินส่วนกลาง'`.

4. **`INITIAL_SERVICE_PINS`**:
   - Clean `createdBy` / `approvedBy` names to match `INITIAL_SESSIONS` (`'นายสมศักดิ์ รักนา'`, `'แอดมินส่วนกลาง'`), add `createdByMemberId` (`'M-104'`, `'M-000'`, `'M-104'`) and `approvedAt`.
   - Add 1 `PENDING` seed pin (`pin-other-01`, category `'OTHER'`, `approvalStatus: 'PENDING'`, `createdBy: 'นางสาวดวงใจ ทุ่งล้อม'`, `createdByMemberId: 'M-102'`, `approvedBy: null`, `approvedAt: null`) so R1 pending-pin visibility & single-verifier approval are immediately testable on initial load (align ID `'pin-other-01'` with `backend/storage.py`!).

### 2.4 `ThungLomApiClient`, Proxy `baseUrl` & Browser Fetch Header Encoding

1. **`baseUrl` Default**:
   ```ts
   constructor(
     private readonly baseUrl: string = typeof window !== 'undefined'
       ? (process.env.NEXT_PUBLIC_API_BASE_URL ?? '')
       : (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000')
   ) {}
   ```
   - In `ThungLomContext.tsx:30`, update `new ThungLomApiClient('http://localhost:8000')` -> `new ThungLomApiClient()`. Browser calls use `''` + `/api/v1/...` -> Next.js rewrite (`next.config.mjs:8-10`) forwards to `http://localhost:8000/api/v1/...`.

2. **Browser Fetch Header Encoding (`encodeURIComponent` <-> `urllib.parse.unquote`)**:
   - **Frontend (`thunglom.ts` & `ts/types.ts`)**:
     ```ts
     export function encodeActorHeaderValue(value: string): string {
       if (!value) return '';
       return encodeURIComponent(value);
     }
     ```
     Send on every `ThungLomApiClient` request via `buildActorHeaders(actor)`:
     - `'X-Actor-Role': actor?.role ?? 'PUBLIC'`
     - `'X-Actor-Member-Code': encodeActorHeaderValue(actor?.memberId ?? '')`
     - `'X-Actor-Name': encodeActorHeaderValue(actor?.name ?? 'ผู้เยี่ยมชม')`
   - **Backend coordination (`backend/main.py`)**:
     Add `decode_actor_header(raw: Optional[str], default: str = "") -> str` using `urllib.parse.unquote(val)` when `'%' in val` (which seamlessly decodes browser `encodeURIComponent('นายอานุก')` while remaining a no-op for plain ASCII or raw UTF-8 strings from `curl`/`TestClient`).

3. **Mappers & Complete `ThungLomApiClient` API Surface**:
   - **Mappers (snake_case -> camelCase)**: `mapFarmPlotFromApi`, `mapActivityLogFromApi`, `mapIssueReportFromApi`, `mapServicePinFromApi`, `mapRiceVarietyFromApi`, `mapRiceVarietyRequestFromApi`.
   - **Hydration GETs**:
     - `listFarmPlots(actor?, memberId?)` -> `GET /api/v1/plots`
     - `listActivityLogs(actor, params?: { plotId?: string; memberId?: string })` -> `GET /api/v1/logs` (with `X-Actor-*` headers)
     - `listIssues(actor?, targetAudience?: IssueTargetAudience | 'ALL')` -> `GET /api/v1/issues`
     - `listServicePins(actor?, filters?: { category?: PinCategory | 'ALL'; approvalStatus?: PinApprovalStatus | 'ALL' })` -> `GET /api/v1/pins`
     - `listRiceVarieties()` -> `GET /api/v1/rice-varieties`
     - `listRiceVarietyRequests(actor?)` -> `GET /api/v1/rice-variety-requests`
   - **Mutations** (returning `{ data?; syncedWithBackend: boolean; statusCode?: number; errorMessage?: string }` using a shared `parseErrorDetail(res)` helper for 403/409/422 messages):
     - Plots: `createFarmPlot`, `updatePlotPoints` (`PATCH /api/v1/plots/{id}/points` or `/plots/{id}` — align exact path with Backend Explorer/Implementer), `updatePlotColor`, `updatePlotPrivacy` (`PATCH /api/v1/plots/{id}/privacy` sending normalized `HistoryVisibilityMode`), `updateManualPlotSizeKeepFrame` (`PATCH /api/v1/plots/{id}/manual-size`).
     - Logs: `createActivityLog` (`POST /api/v1/logs`), `updateActivityLog` (`PATCH /api/v1/logs/{id}`), `toggleLogVisibility` (`PATCH /api/v1/logs/{id}/visibility`), `deleteActivityLog` (`DELETE /api/v1/logs/{id}`).
     - Service Pins (R1): `createServicePin` (`POST /api/v1/pins` — fallback ALWAYS `approvalStatus: 'PENDING'`, `approvedBy: null`, `approvedAt: null`), `updateServicePinApproval` (`PATCH /api/v1/pins/{id}/approval`), `deleteServicePin` (`DELETE /api/v1/pins/{id}`).
     - Issues (R2): `submitIssueOrSystemFeedback` (`POST /api/v1/issues` — MUST include `plot_coords`, `photo_url`, `escalation_mode`, and accept `ActorContextLike | string` for backward compatibility; fallback `status: 'รอดำเนินการ'`, `workflowStage: 'SUBMITTED'`), `memberReviewIssue` (`PATCH /api/v1/issues/{id}/member-review`), `escalateIssue` (`PATCH /api/v1/issues/{id}/escalate`), `updateIssueStatus` (`PATCH /api/v1/issues/{id}/status`).
     - Rice Varieties (R3): `createRiceVarietyRequest` (`POST /api/v1/rice-variety-requests`), `approveRiceVarietyRequest` (`PATCH /api/v1/rice-variety-requests/{id}/approve`), `publishRiceVariety` (`POST /api/v1/rice-variety-requests/{id}/publish`).

### 2.5 `เวอร์ชันใหม่_NextJS_FastAPI/ts/types.ts` Sync Plan
- Update `ts/types.ts` to mirror all shared domain types (`UserRole`, `ActorRole`, `ActorSession`, `ActorContextLike`, `HistoryVisibilityMode`, `PinCategory`, `PinApprovalStatus`, `PIN_APPROVAL_STATUS_LABEL`, `PIN_CATEGORY_META`, `VillageServicePin`, `EscalationMode`, `IssueWorkflowStage`, `IssueStatus`, `ISSUE_WORKFLOW_STAGES`, `IssueOrSystemFeedbackReport`, `RiceVariety`, `RiceVarietyRequestStatus`, `RiceVarietyRequest`), helper functions (`normalizeVisibilityMode`, `normalizeIssueWorkflowStage`, `encodeActorHeaderValue`, all 9 RBAC helpers), and the synchronized `ThungLomApiClient` methods + mappers + `baseUrl` default + `encodeActorHeaderValue` headers.

---

## 3. Caveats
1. **M1 `typecheck` Blocker (`SaleCertificatePanel.tsx`)**: `PROJECT.md § Code Layout` assigns `SaleCertificatePanel.tsx (delete)` to M5, while M1 owns `thunglom.ts`. Changing `HistoryVisibilityMode` to `'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'` in M1 causes `tsc --noEmit` to fail on `SaleCertificatePanel.tsx:113, 412, 598-605` unless `SaleCertificatePanel.tsx` is deleted in M1 (safe since it has 0 imports and `/certificate` already redirects to `/`). **Recommendation to Orchestrator:** authorize M1 to delete `SaleCertificatePanel.tsx` early, or have M5 delete it concurrently before the M1 `typecheck` gate.
2. **Legacy `localStorage` Cache Compatibility**: Returning users may have `'PUBLIC_ALL'`/`'SELECTIVE'`/`'PRIVATE_ALL'` or legacy `IssueOrSystemFeedbackReport` objects without `workflowStage` stored in `localStorage` (`thunglom_nextjs_plots_v2`, `thunglom_nextjs_issues_v2`). `ThungLomContext.tsx` hydration should run `normalizeVisibilityMode` and `normalizeIssueWorkflowStage` on `localStorage` reads as well as API responses.
3. **Missing `GEMINI.md` at Root**: `d:\งานred\ออกเเบบงาน\GEMINI.md` does not exist; formal Thai rules were cross-checked against `ORIGINAL_REQUEST.md` R6 and `.agents/skills/multi-agent-squad/SKILL.md`.
4. **Plot Points / Color Endpoint Alignment**: `backend/main.py` does not yet have `PATCH /api/v1/plots/{id}/points` or `PATCH /api/v1/plots/{id}/color`; M1 Backend + Frontend implementers must align the exact route path (e.g., `PATCH /api/v1/plots/{plot_id}` or `/points` + `/color`).

---

## 4. Conclusion
1. Implement all R1–R4 contracts, `UserRole` + `ActorRole`, `PIN_CATEGORY_META` center symbols, `ISSUE_WORKFLOW_STAGES`, `RiceVariety` / `RiceVarietyRequest`, `normalizeVisibilityMode`, `encodeActorHeaderValue`, and the 9 RBAC helpers (strictly matching `PROJECT.md § Interface Contracts` for `ADMIN` inclusion/exclusion) in `frontend/src/types/thunglom.ts` and mirror them in `ts/types.ts`.
2. Align `INITIAL_FARM_PLOTS`, `INITIAL_ACTIVITY_LOGS`, `INITIAL_ISSUE_REPORTS`, `INITIAL_SERVICE_PINS`, `INITIAL_RICE_VARIETIES`, and `INITIAL_RICE_VARIETY_REQUESTS` across all 6 plots (`PLOT-101-A`..`PLOT-105-A`), fix `'นายสมศักดิ์ รักนา'` misattributions on `PLOT-101-A/B`, distribute `PRIVATE`/`GROUP_ONLY`/`PUBLIC` evenly, and replace `'ใบรับรอง'` in `ISS-2026-02`.
3. Update `ThungLomApiClient` to default `baseUrl` to `''` in the browser, encode `X-Actor-Name` and `X-Actor-Member-Code` with `encodeURIComponent` (paired with `urllib.parse.unquote` in `backend/main.py`), remove client-side pin auto-approval, include `photo_url`/`plot_coords`/`escalation_mode` in `POST /api/v1/issues`, and expose full GET hydration + mutation methods with snake_case <-> camelCase mappers.
4. Authorize deleting dead `SaleCertificatePanel.tsx` during M1 so `npm run typecheck` passes cleanly at the M1 gate.

---

## 5. Verification Method
1. **TypeScript Check**:
   ```powershell
   npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck
   ```
   Expected: Exit code `0`, 0 errors (once `SaleCertificatePanel.tsx` is removed/updated).
2. **Browser Header Encoding & Proxy Check**:
   - Inspect `ThungLomApiClient` in `thunglom.ts` and `ts/types.ts` to confirm `baseUrl` defaults to `''` when `typeof window !== 'undefined'`, and all `X-Actor-Name` / `X-Actor-Member-Code` headers pass through `encodeActorHeaderValue` (`encodeURIComponent`).
   - Run browser/Node `fetch` check with Thai `X-Actor-Name: encodeURIComponent('นายอานุก')` against FastAPI `/api/v1/issues` and `/api/v1/pins` and verify stored `owner_name` / `created_by` decodes back to `'นายอานุก'` (not `'%E0%B8%...'` and no `TypeError`).
3. **Contract & Seed Alignment Check**:
   - Verify `INITIAL_ACTIVITY_LOGS` contains logs for all 6 plots (`PLOT-101-A`, `PLOT-101-B`, `PLOT-102-A`, `PLOT-103-A`, `PLOT-104-A`, `PLOT-105-A`) with `log.by === plot.ownerName`.
   - Verify grep for `ใบรับรอง|Certificate|PUBLIC_ALL|PRIVATE_ALL|SELECTIVE` in `thunglom.ts` and `ts/types.ts` only matches `normalizeVisibilityMode` legacy conversion cases (no seed/UI residuals).
4. **Regression Test Suite**:
   ```powershell
   node tests/test-runner.js
   ```
   Expected: All existing tests pass.
5. **Invalidation Conditions**: If `backend/main.py` uses different route paths for plot points/color or rice variety endpoints than `PROJECT.md § Interface Contracts`, `ThungLomApiClient` method URLs must be updated to match before M1 completion.
