# Handoff Report — Challenger 1 (Milestone M1, Iteration 1: Backend Empirical Stress & Adversarial Tester)

Verdict: REQUEST_CHANGES

---

## 1. Observation

1. **Frontend Typecheck**:
   - Command: `npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck`
   - Output: Exited `0` (`tsc --noEmit` completed with 0 errors).

2. **Adversarial Python ASGI + SQLite Test Run 1** (`BypassSandbox: true`, `C:\Python314\python.exe`, isolated `THUNGLOM_DB_PATH` in `$env:TEMP`, cleaned up after run):
   - Verbatim output:
     ```
     PASSED_COUNT=104
     FINDINGS_COUNT=4
     FAIL [public_spoof_member_code_logs]: PUBLIC with X-Actor-Member-Code=M-101 leaked private/internal logs: ['LOG-2026-02', 'LOG-2026-04', 'LOG-2026-06']
     FAIL [r2_no_regress_resolved_on_re_review]: Calling member-review on RESOLVED issue returned st=200, workflow_stage=MEMBER_REVIEWED, escalated_to_president=False
     FAIL [r3_whitespace_only_rejected]: Whitespace-only code/name_th returned 201: {'id': 'RVR-1795246417426-A66E', 'code': '', 'name_th': '', 'description': '', 'harvest_days': None, 'requested_by': 'ผู้ทดสอบ', 'requested_by_member_id': 'M-104', 'requested_by_role': 'MEMBER', 'requested_at': '2026-11-21', 'president_approved': False, 'president_approved_by': None, 'president_approved_at': None, 'vice_president_approved': False, 'vice_president_approved_by': None, 'vice_president_approved_at': None, 'admin_published': False, 'published_by': None, 'published_at': None, 'status': 'PENDING_APPROVAL', 'rejection_reason': None}
     FAIL [sqlite_persists_mutations]: mutations not persisted
     ```
   - *(Note on 4th failure above: `sqlite_persists_mutations` failed in Run 1 solely because Run 1's `r2_no_regress_resolved_on_re_review` test had just regressed `iss_manual["id"]` from `RESOLVED` back to `MEMBER_REVIEWED` before checking the DB row; verified cleanly in Run 2 below.)*

3. **Adversarial Python ASGI + SQLite Test Run 2** (Isolated SQLite persistence re-test + additional R2/schema edge-case probes):
   - Verbatim output:
     ```
     PERSISTENCE_CLEAN: True
     ESCALATE_FALSE_ON_RESOLVED: 200 MEMBER_REVIEWED False แก้ไขแล้ว
     CONTRADICTORY_STAGE_IN_STATUS: 200 แก้ไขแล้ว SUBMITTED
     WHITESPACE_PLOT: 201 '   '
     MALFORMED_POINTS: 201
     INVALID_MANUAL_SIZE: 422
     ```

4. **Direct Source Observations**:
   - `เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py:158-161` (`can_actor_view_log`):
     ```python
     if actor.role_tier == "admin":
         return True
     if actor.member_code and plot.get("member_id") == actor.member_code:
         return True
     ```
     Missing `actor.role_tier != "public"`, unlike `verify_plot_ownership_or_admin` (`main.py:141`), `delete_service_pin` (`main.py:842`), and frontend `canManagePlot`/`canViewActivityLog` (`frontend/src/types/thunglom.ts:886,896`).
   - `เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py:518-573` (`member_review_issue`) and `581-639` (`escalate_issue_to_president`): Neither endpoint checks whether the issue is already `ESCALATED_TO_EXECUTIVES`, `IN_PROGRESS`, or `RESOLVED` before overwriting `workflow_stage`, `escalated_to_president`, and `status`.
   - `เวอร์ชันใหม่_NextJS_FastAPI/backend/main.py:676-684` (`update_issue_status`): Accepts `payload.workflow_stage` verbatim without checking consistency with `payload.status`.
   - `เวอร์ชันใหม่_NextJS_FastAPI/backend/schemas.py:293-298` (`RiceVarietyRequestCreate`) and `27-58` (`FarmPlotBase`): `min_length=2` runs without stripping whitespace, and `points: List[List[float]] = Field(..., min_length=3)` does not validate that each point has `>= 2` coordinates.

5. **Verified Passing Behaviors (104/107 Run 1 checks + `PERSISTENCE_CLEAN: True`)**:
   - All 19 protected mutation/executive endpoints reject missing headers (`PUBLIC` default) with `403`, and reject spoofed/unknown `X-Actor-Role` values (`SUPERUSER`, `""`, `"   "`, `"%20%20"`, `"OWNER"`, `"VICE-PRESIDENT"`, `"STAFF"`) with `403`.
   - URL-encoded Thai `X-Actor-Name` (`%E0%B8%99%E0%B8%B2%E0%B8%A2%E0%B8%AD%E0%B8%B2%E0%B8%99%E0%B8%B8%E0%B8%81`) decodes cleanly to `'นายอานุก'`.
   - `POST /api/v1/plots` blocks non-ADMIN `member_id` spoofing (`403`); `PATCH /plots/{id}`, `/manual-size`, `/privacy` block `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT` on others' plots (`403`).
   - R1: All roles create pins as `PENDING` (`approved_by=None`); `FARMER`/`PUBLIC` blocked from `/approval` (`403`); `MEMBER`/`PRESIDENT`/`VICE_PRESIDENT`/`ADMIN` approve/reject (`200`); `DELETE /pins/{id}` blocks non-creator `FARMER` (`403`) and `PUBLIC` spoofing creator (`403`), allows creator `FARMER` (`200`).
   - R2: Photo required (`422`) for `FARMER`/`"ต้นกล้า"` with `GROUP_ORG`; `/member-review` strictly `MEMBER`-only (`403` for `PRESIDENT`/`VICE_PRESIDENT`/`ADMIN`/`FARMER`/`PUBLIC`); `/escalate` & `/status` return `409` before `member_reviewed`; `MANUAL` stops at `MEMBER_REVIEWED` and blocks `/status` (`409`) until `/escalate`; `AUTO` jumps to `ESCALATED_TO_EXECUTIVES`; `/status` allows `PRESIDENT`/`VICE_PRESIDENT`/`ADMIN` (`200`) and blocks `MEMBER`/`FARMER`/`PUBLIC` (`403`).
   - R3: Duplicate `code`/`name_th` (case/trim-insensitive) returns `409`; `ADMIN` publish returns `409` before approval, with `PRESIDENT`-only (`RVR-2026-01`), with `VICE_PRESIDENT`-only, and on `REJECTED` requests; `PRESIDENT` and `VICE_PRESIDENT` flags stay strictly isolated; non-`ADMIN` blocked on `/publish` (`403`); dual-approved request publishes (`200`) and appears in `GET /api/v1/rice-varieties`.
   - R4 & SQLite: Full `GET /api/v1/logs` visibility matrix across `PUBLIC`, `FARMER`, `MEMBER`, `PRESIDENT`, `VICE_PRESIDENT`, `ADMIN`, and owners (`M-101`, `M-105`), `?member_id=`/`?plot_id=` filters, `PATCH /logs/{id}` owner/`ADMIN` toggle (`200`) vs non-owner (`403`), and SQLite persistence across `storage.init_db()` re-runs (`PERSISTENCE_CLEAN: True`, no duplicate seeds).

---

## 2. Logic Chain

1. **Challenge 1 — [HIGH] Unauthenticated `PUBLIC` / Unknown-Role Privacy Bypass in `GET /api/v1/logs`**:
   - Observation 2 & 4 show `can_actor_view_log` (`backend/main.py:160`) grants unconditional owner access whenever `actor.member_code == plot["member_id"]`, without verifying `actor.role_tier != "public"`.
   - Because `X-Actor-Member-Code` is an unverified header and `PUBLIC` (or unknown spoofed roles like `SUPERUSER`) normalizes to `role_tier == "public"`, any guest caller supplying `X-Actor-Member-Code: M-101` bypasses both `PRIVATE` (`PLOT-101-B`: `LOG-2026-04`, `LOG-2026-06`) and `is_public=False` (`LOG-2026-02`).
   - This directly breaks R4 (`PRIVATE`, `GROUP_ONLY`, `PUBLIC` enforcement by caller role) and diverges from frontend `canViewActivityLog` (`thunglom.ts:886,896`).
   - **Mitigation**: Require `actor.role_tier != "public" and actor.member_code and plot.get("member_id") == actor.member_code` in `can_actor_view_log` (`backend/main.py:160`).

2. **Challenge 2 — [MEDIUM] R2 Issue State-Machine Regression & Contradictory Stage Updates**:
   - Observation 2, 3 & 4 show `member_review_issue` (`backend/main.py:518-573`) and `escalate_issue_to_president` (`backend/main.py:581-639`) lack terminal/progressed-stage guards, allowing a `MEMBER` to downgrade a `RESOLVED` issue back to `MEMBER_REVIEWED` (`escalated_to_president=False`) or leave `status="แก้ไขแล้ว"` paired with `workflow_stage="MEMBER_REVIEWED"`. Additionally, `update_issue_status` (`backend/main.py:676-684`) accepts contradictory `workflow_stage` (e.g., `status="แก้ไขแล้ว"` + `workflow_stage="SUBMITTED"`).
   - **Mitigation**:
     - Reject `/member-review` with `409 Conflict` if `issue.get("workflow_stage") in ("IN_PROGRESS", "RESOLVED")` or `issue.get("status") == "แก้ไขแล้ว"` (or if already `escalated_to_president` / `member_reviewed`, unless explicitly intended before escalation).
     - Reject `/escalate` with `forward_to_executives=False` (`409 Conflict`) once `workflow_stage in ("IN_PROGRESS", "RESOLVED")` or `status == "แก้ไขแล้ว"`.
     - In `update_issue_status`, enforce stage/status consistency (derive `workflow_stage` from `status`, or reject mismatched `workflow_stage` with `422`).

3. **Challenge 3 — [MEDIUM] Blank / Whitespace-Only & Malformed Schema Inputs Accepted (`201`)**:
   - Observation 2, 3 & 4 show `POST /api/v1/rice-variety-requests` accepts `{"code": "   ", "name_th": "   "}` (`201`) and strips them to `""` in `create_rice_variety_request`, creating empty-code/empty-name rows. Similarly, `FarmPlotBase` accepts whitespace-only `name`/`owner_name` and 1-element `points` (`[[19.31], [19.32], [19.33]]`).
   - **Mitigation**: Strip string fields in Pydantic `mode="before"` validators (or reject blank strings) on `RiceVarietyRequestCreate` and `FarmPlotBase` (`min_length=2` after strip), and validate `all(len(pt) >= 2 for pt in points)` on plot polygons.

---

## 3. Caveats

- Existing processes on `:3000` and `:8000` were NOT touched or restarted per dispatch rules; all backend ASGI tests ran in-process against `backend.main:app` with isolated temporary `THUNGLOM_DB_PATH` files in `$env:TEMP` (which were deleted afterward).
- Live HTTP concurrency / network-level tests against a restarted `:8000` uvicorn server are deferred until the fixes are applied and `:8000` is restarted in E2E/M6.

---

## 4. Conclusion

Verdict: REQUEST_CHANGES

M1's backend architecture, R1–R4 happy-path state machines, SQLite persistence, and frontend TypeScript compilation (`typecheck` exit `0`) are largely solid (104/107 core assertions passed, `PERSISTENCE_CLEAN: True`), **but** empirical adversarial testing uncovered 3 concrete backend bugs that must be fixed in `backend/main.py` and `backend/schemas.py` before M1 can be approved:
1. **[HIGH]** `can_actor_view_log` (`backend/main.py:160`) omits `actor.role_tier != "public"`, allowing `PUBLIC` / unknown-role callers spoofing `X-Actor-Member-Code` to read `PRIVATE` and `is_public=False` logs (`LOG-2026-02`, `LOG-2026-04`, `LOG-2026-06`).
2. **[MEDIUM]** R2 endpoints (`backend/main.py:518-639, 676-684`) allow regressing `RESOLVED` issues back to `MEMBER_REVIEWED` via `/member-review` or `/escalate(forward_to_executives=False)` and allow contradictory `status` vs `workflow_stage` on `/status`.
3. **[MEDIUM]** `RiceVarietyRequestCreate` (`backend/schemas.py:293-298`) and `FarmPlotBase` (`backend/schemas.py:27-58`) accept whitespace-only strings (`code=""`, `name_th=""` persisted on `201`) and 1-coordinate polygon points.

---

## 5. Verification Method

After the M1 worker patches `backend/main.py` and `backend/schemas.py`:
1. Run frontend typecheck:
   ```powershell
   npm --prefix "d:\งานred\ออกเเบบงาน\เวอร์ชันใหม่_NextJS_FastAPI\frontend" run typecheck
   ```
   Expected: exit code `0`.
2. Re-run the isolated `THUNGLOM_DB_PATH` ASGI + SQLite adversarial suite against `backend.main:app` verifying all 104 previous passing cases **plus** the 4 newly failed probes:
   - `GET /api/v1/logs` with `X-Actor-Role: PUBLIC` (or `SUPERUSER`) + `X-Actor-Member-Code: M-101` returns ONLY `PUBLIC` logs (`LOG-2026-07`, `LOG-2026-08`, `LOG-2026-11`, `LOG-2026-12`), NOT `LOG-2026-02`, `LOG-2026-04`, `LOG-2026-06`.
   - `PATCH /api/v1/issues/{resolved_id}/member-review` and `PATCH /api/v1/issues/{resolved_id}/escalate` (`forward_to_executives=False`) return `409 Conflict` and preserve `workflow_stage == "RESOLVED"`.
   - `POST /api/v1/rice-variety-requests` with `{"code": "   ", "name_th": "   "}` returns `422`.
3. Invalidation conditions: any `200` on `PUBLIC` member-code log leak, any state regression of `RESOLVED` issues, or any `201` on blank `code`/`name_th`.
