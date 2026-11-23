# BRIEFING — 2026-11-21T07:06:00Z

## Mission
Phase 0 Survey (Explorer 1): Map the entire Next.js Frontend codebase under `d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend` (and check interactions with root legacy files), analyzing how Requirements R1–R6 apply to existing files, types, components, API integrations, and Thai copy.

## 🔒 My Identity
- Archetype: explorer
- Roles: GIS and Map Architecture investigation, codebase analysis, synthesis and recommendation
- Working directory: d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_survey_1
- Original parent: ad510aec-24e3-45fb-8a29-5fc51759559e
- Milestone: GIS and Map Architecture Survey
- Updated Roles (2026-11-21T07:05:35Z): Explorer 1 (Frontend Next.js Survey) in Phase 0 Survey
- Updated Original/Current Parent (2026-11-21T07:05:35Z): e9ca56aa-fa3c-4f5b-988c-05d3ee82d94e
- Updated Milestone (2026-11-21T07:05:35Z): Phase 0 Survey — Next.js Frontend (R1–R6)

## 🔒 Key Constraints
- Read-only investigation — do NOT implement or modify codebase files
- Deliver handoff report to `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_survey_1\handoff.md`
- Report back to orchestrator via `send_message`
- Added (2026-11-21T07:05:35Z): Do NOT run `next build` while `next dev` runs on port 3000; adhere to GEMINI.md Thai academic language rules and R6 constraints.

## Current Parent
- Conversation ID: e9ca56aa-fa3c-4f5b-988c-05d3ee82d94e
- Updated: 2026-11-21T07:06:00Z

## Investigation State
- **Explored paths**: `ORIGINAL_REQUEST.md`, `GEMINI.md`, `AGENTS.md`, `เวอร์ชันใหม่_NextJS_FastAPI/เปิดเว็บแบบใหม่.bat`, `เวอร์ชันใหม่_NextJS_FastAPI/ts/types.ts`, `tests/test-runner.js`, `tests/harness.js`, and 100% of `เวอร์ชันใหม่_NextJS_FastAPI/frontend` config + `src/**` files (`package.json`, `tsconfig.json`, `next.config.mjs`, `tailwind.config.js`, `src/app/*`, `src/components/*`, `src/context/ThungLomContext.tsx`, `src/types/thunglom.ts`).
- **Key findings**:
  1. Baseline `npm run typecheck` passes (`tsc --noEmit` exit 0); neither port 3000 nor 8000 is running; `d:\งานred\ออกเเบบงาน\frontend` is empty; `tests/harness.js` targets `เวอร์ชันเก่า_HTML` (not Next.js).
  2. `ThungLomContext` hydrates only from `INITIAL_*` + `localStorage` (no initial `GET` from FastAPI); `ThungLomApiClient` hardcodes `http://localhost:8000` bypassing `next.config.mjs` rewrite `/api/v1/:path*`; many mutations never call `apiClient`.
  3. R1: `UnifiedVillageGisMap.tsx` renders service pins as rounded-square images (not circular dots with center icons/abbreviations), hides `PENDING` pins from the map, and `createServicePin` auto-approves for `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`/`ADMIN`.
  4. R2: `app/reports/page.tsx` lacks Progress Stepper and Auto/Manual escalation controls; `handleUpdateIssueStatus` and `handleEscalateIssueToPresident` are local-only.
  5. R3: Rice varieties are hardcoded across 6 files; no request/dual-approval/admin-publish workflow exists.
  6. R4: `app/checklists/page.tsx` uses a single flat plot `<select>` with no member selector or grouped plot cards; privacy modes are `PUBLIC_ALL`/`SELECTIVE`/`PRIVATE_ALL` (missing `GROUP_ONLY` semantics).
  7. R6: Parenthesized counts `(N)` remain in `login/page.tsx`, `CommunityRosterPanel.tsx`, `InteractiveSatelliteMap.tsx`, `VillageServicePinsPanel.tsx`; `SaleCertificatePanel.tsx` and several certificate strings still exist despite `/certificate` redirecting to `/`.
- **Unexplored areas**: Backend FastAPI files (`เวอร์ชันใหม่_NextJS_FastAPI/backend/*` and `init_database.sql`) — outside Explorer 1 scope (covered by Explorer 2).

## Key Decisions Made
- Completed full read-only frontend survey and verified all line numbers, types, and baseline typecheck. Ready to write `handoff.md`.

## Artifact Index
- DISPATCH.md — record of orchestrator instructions
- progress.md — liveness heartbeat and step tracking
- handoff.md — final 5-component handoff report
