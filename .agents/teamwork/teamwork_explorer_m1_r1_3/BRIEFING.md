# BRIEFING — 2026-11-21T07:17:00Z

## Mission
Audit downstream type compatibility for `ThungLomContext.tsx` and `src/types/thunglom.ts` across `frontend/src/app/**` and `frontend/src/components/**`, and design the M1 hydration & sync architecture for `ThungLomContext.tsx`.

## 🔒 My Identity
- Archetype: Teamwork Explorer (Explorer 3)
- Roles: Read-only Investigator, Synthesizer
- Working directory: `d:\งานred\ออกเเบบงาน`
- State folder: `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_3`
- Original parent: `8e65618f-e3e1-4eea-aa60-36dee024478d`
- Milestone: M1 (Iteration 1)

## 🔒 Key Constraints
- Read-only investigation — do NOT modify any source code files.
- M1 may ONLY modify `ThungLomContext.tsx` and `src/types/thunglom.ts` (NOT `app/*` or `components/*`), and `npm run typecheck` MUST pass with 0 errors at the end of M1.

## Current Parent
- Conversation ID: `8e65618f-e3e1-4eea-aa60-36dee024478d`
- Updated: 2026-11-21T07:17:00Z

## Investigation State
- **Explored paths**:
  - `ORIGINAL_REQUEST.md`, `PROJECT.md`, `.agents/rules/thai-academic-doc-style.md`
  - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/context/ThungLomContext.tsx`
  - `เวอร์ชันใหม่_NextJS_FastAPI/frontend/src/types/thunglom.ts`
  - `เวอร์ชันใหม่_NextJS_FastAPI/ts/types.ts`, `backend/main.py`, `backend/schemas.py`, `init_database.sql`
  - All files under `frontend/src/app/**` and `frontend/src/components/**`
- **Key findings**:
  - `SaleCertificatePanel.tsx:113,227,412,598-605` (owned by M5, not editable in M1) enforces `Record<HistoryVisibilityMode, string>` with keys `PUBLIC_ALL | SELECTIVE | PRIVATE_ALL`; changing `HistoryVisibilityMode` in M1 breaks `tsc --noEmit`.
  - `app/login/page.tsx:84` enforces `Record<UserRole, string>` on 5 roles (`ADMIN|PRESIDENT|VICE_PRESIDENT|MEMBER|FARMER`); `'PUBLIC'` must NOT be added to `UserRole`.
  - `ThungLomApiClient` passes raw Thai `X-Actor-Name` into `fetch` headers (causes `ByteString` `TypeError` in browser/Node fetch) and discards HTTP `403/409/422` `detail` errors, causing `ThungLomContext` to mutate state offline even when backend rejects!
  - `ThungLomApiClient.createServicePin` currently auto-approves for non-FARMER roles (`thunglom.ts:849`), violating R1 pending-by-default.
- **Unexplored areas**: None within M1 frontend/downstream scope (`GEMINI.md` does not exist at root; `.agents/rules/thai-academic-doc-style.md` holds the Thai academic rules).

## Key Decisions Made
- Recommend keeping `HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE'` in `frontend/src/types/thunglom.ts` for M1 zero-breakage, adding `CanonicalVisibilityMode = 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'` + `AnyHistoryVisibilityMode` + dual fields/normalization on `FarmPlot` (`visibilityMode` + `historyVisibility`), until M5 deletes `SaleCertificatePanel.tsx` and updates `app/checklists/page.tsx`.
- Recommend URI-encoding `X-Actor-Name` (or body fallback) and surfacing `403/409/422` backend `detail` via `statusBanner` without local state mutation.

## Artifact Index
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_3\handoff.md` — Final M1 specification report
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_3\progress.md` — Heartbeat log
- `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_m1_r1_3\DISPATCH.md` — Dispatch log
