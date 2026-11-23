# BRIEFING — 2026-11-21T07:20:00Z

## Mission
Explorer 2 for M1 (Iteration 1): Produce an implementation-ready specification for TypeScript contracts (`thunglom.ts`, `ts/types.ts`), aligned seed datasets, RBAC & visibility helpers, and `ThungLomApiClient` + Fetch header encoding.

## 🔒 My Identity
- Archetype: Explorer
- Roles: Investigator, Synthesizer
- Working directory: `d:\งานred\ออกเเบบงาน`
- State folder: `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_2`
- Original parent: `8e65618f-e3e1-4eea-aa60-36dee024478d`
- Milestone: M1 (Iteration 1)

## 🔒 Key Constraints
- Read-only investigation — do NOT modify any source code files
- Write reports/progress only inside `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_2`
- Follow `PROJECT.md` Interface Contracts and R1–R6 requirements

## Current Parent
- Conversation ID: `8e65618f-e3e1-4eea-aa60-36dee024478d`
- Updated: 2026-11-21T07:20:00Z

## Investigation State
- **Explored paths**:
  - `.agents/teamwork/ORIGINAL_REQUEST.md`
  - `PROJECT.md` (`GEMINI.md` does not exist at repo root)
  - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/types/thunglom.ts` (lines 1–917)
  - `เวอร์ชันใหม่_NextJS_FastAPI/ts/types.ts` (lines 1–221)
  - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/next.config.mjs`
  - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/context/ThungLomContext.tsx`
  - `เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py`, `backend/schemas.py`, `init_database.sql`
  - Consumers: `app/login/page.tsx`, `app/checklists/page.tsx`, `app/reports/page.tsx`, `app/page.tsx`, `app/community/page.tsx`, `app/certificate/page.tsx`, `components/SaleCertificatePanel.tsx`, `components/AppShell.tsx`, `components/UnifiedVillageGisMap.tsx`, `components/ServicePinsLeafletMap.tsx`, `components/VillageServicePinsPanel.tsx`, `components/CommunityRosterPanel.tsx`
- **Key findings**:
  - Browser `fetch()` throws `TypeError` on Thai characters in `X-Actor-Name` unless encoded with `encodeURIComponent` + decoded with `urllib.parse.unquote` in FastAPI.
  - `SaleCertificatePanel.tsx` (0 imports, scheduled for deletion in M5) uses `Record<HistoryVisibilityMode, string>` with legacy keys; changing `HistoryVisibilityMode` in M1 requires deleting `SaleCertificatePanel.tsx` in M1 or updating it so `tsc --noEmit` passes.
  - `UserRole` must stay `'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER'` (preserving `app/login/page.tsx` `Record<UserRole, string>`), while introducing `ActorRole = UserRole | 'PUBLIC'` for guest headers/checks.
  - `INITIAL_ACTIVITY_LOGS` and `INITIAL_ISSUE_REPORTS` have `'นายสมศักดิ์ รักนา'` attributed to `PLOT-101-A`/`PLOT-101-B` (owned by `M-101` `'นายอานุก'`), and `ISS-2026-02` contains `'ใบรับรอง'` (R6).
  - `ThungLomApiClient.createServicePin` currently auto-approves pins client-side; must be removed so all new pins start as `'PENDING'`.
  - `ThungLomApiClient.submitIssueOrSystemFeedback` omits `photo_url` and `plot_coords` from POST body.
- **Unexplored areas**: None within assigned scope.

## Key Decisions Made
- Keep `UserRole` as 5 authenticated roles + add `ActorRole = UserRole | 'PUBLIC'` + `ActorLike` for helpers.
- Coordinate `encodeURIComponent` in `ThungLomApiClient` with `urllib.parse.unquote` in `backend/main.py`.
- Distribute `INITIAL_FARM_PLOTS` visibility evenly across `PRIVATE` (`PLOT-101-B`, `PLOT-105-A`), `GROUP_ONLY` (`PLOT-101-A`, `PLOT-103-A`), `PUBLIC` (`PLOT-102-A`, `PLOT-104-A`) and seed `INITIAL_ACTIVITY_LOGS` across all 6 plots.

## Artifact Index
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_2\DISPATCH.md` — Dispatch log
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_2\progress.md` — Liveness heartbeat
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_2\handoff.md` — Final 5-component handoff report
