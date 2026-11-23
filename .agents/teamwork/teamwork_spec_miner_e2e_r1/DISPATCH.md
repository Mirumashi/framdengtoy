## 2026-11-21T07:12:55Z
Sender: c84840ee-25aa-402b-a25c-ce42c4c8da53

You are a Specification Miner for the E2E Testing Track (opaque-box, requirement-driven).

## Mandatory Pre-Read
Read these files first before doing anything else:
1. `d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md`
2. `d:\งานred\ออกเเบบงาน\PROJECT.md`
3. `d:\งานred\ออกเเบบงาน\GEMINI.md` (note: absent at root; authoritative Thai academic rules found in `.agents/rules/thai-academic-doc-style.md`)
4. `d:\งานred\ออกเเบบงาน\AGENTS.md`

## State Folder
Your state folder is: `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_spec_miner_e2e_r1`
Create `progress.md` (with `Last visited: [timestamp]` heartbeat) and `handoff.md` in your state folder. Write ONLY inside your state folder — do NOT modify project files.

## Objective
Extract a complete, requirement-driven, opaque-box 4-Tier E2E test specification matrix covering ALL product features F1–F12 (R1–R6) in `PROJECT.md § Feature Inventory` and `ORIGINAL_REQUEST.md`:
1. Tier 1 (Feature Coverage): At least 5 concrete, opaque-box test cases per feature across F1–F12 (minimum 60 tests).
2. Tier 2 (Boundary, Corner, RBAC & Negative Cases): At least 5 concrete test cases per feature across F1–F12 (minimum 60 tests).
3. Tier 3 (Cross-Feature Pairwise Interactions): At least 14 pairwise combination tests covering interactions across F1–F12.
4. Tier 4 (Real-World Application Scenarios): At least 6 complete end-to-end user journeys exercising multiple roles and features together.
5. R6 Automated Verification Rules: Exact regex/AST/text assertions for zero `(N)` counts, zero active Sale Certificate feature, and formal Thai academic wording.

## Deliverable
Write your complete specification to `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_spec_miner_e2e_r1\handoff.md` and send a concise summary + path via `send_message` to `c84840ee-25aa-402b-a25c-ce42c4c8da53`.
