# E2E Test Infra: ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9

## Test Philosophy
- **Opaque-box, requirement-driven**: All Next.js + FastAPI test cases are derived directly from `ORIGINAL_REQUEST.md` (`R1`–`R6`), `PROJECT.md` (`F1`–`F13` and `Interface Contracts`), and `.agents/rules/thai-academic-doc-style.md` (`GEMINI.md` Thai academic wording standard).
- **Dual-Target Architecture**:
  - **Legacy Target (`เวอร์ชันเก่า_HTML`)**: Preserves all **152** existing pure-Node VM/DOM/Leaflet/Canvas simulation tests (`tests/tier1-features.js`–`tests/tier4-scenarios.js`) with zero modification.
  - **Next.js + FastAPI Target (`เวอร์ชันใหม่_NextJS_FastAPI`)**: Implements **141** new requirement-driven tests across 4 tiers (`tests/nextjs-tier1-features.js`–`tests/nextjs-tier4-scenarios.js`) using a non-cheating 3-mode harness (`tests/nextjs-harness.js`):
    1. **Live FastAPI Mode**: Real `fetch()` HTTP CRUD, SQLite persistence, and RBAC (`200`/`201`/`403`/`404`/`409`/`422`) against `http://127.0.0.1:8000` (or auto-spawned isolated `uvicorn` on `:18000` with temporary `THUNGLOM_DB_PATH`).
    2. **Live Next.js Mode**: Real SSR HTML route verification and `/api/v1/*` proxy forwarding against `http://127.0.0.1:3000` (never running `next build` while `next dev` is active).
    3. **Offline / Restricted-Sandbox Mode**: Genuine `tsc --noEmit` compiler checks, in-memory `ts.transpileModule` execution of TypeScript domain/API client modules with a `fetch` spy, `ts.createSourceFile` AST UI/route/contract verification, Python/SQL contract verification, and deterministic R6 static hygiene validators.
  - **Anti-Cheating Guarantee**: Running with `--live`, `--live-api`, or `--live-ui` when target servers/Python are unreachable fails loudly with exit code `1`.
- **Methodology**: Category-Partition + Boundary Value Analysis + Pairwise + Real-World Workload Testing.

## Feature Inventory

### Next.js + FastAPI Features (`target: 'nextjs'`, `NX-F1`–`NX-F12`)

| # | Feature | Source | Milestone | Tier 1 | Tier 2 | Tier 3 |
|---|---------|--------|-----------|:------:|:------:|:------:|
| 1 | `NX-F1`: Durable Backend Storage & Aligned Seed | `PROJECT.md §F1`, `R5` | `NX-M1` | 5 | 5 | ✓ |
| 2 | `NX-F2`: Auth Header Fix & Strict Role Separation | `PROJECT.md §F2`, `R3/R4/R5` | `NX-M1` | 5 | 5 | ✓ |
| 3 | `NX-F3`: Context API Hydration & Mutation Sync | `PROJECT.md §F3`, `R5` | `NX-M1` | 5 | 5 | ✓ |
| 4 | `NX-F4`: Circular Service Pin Markers & Pre-Pin Circle | `PROJECT.md §F4`, `R1` | `NX-M2` | 5 | 5 | ✓ |
| 5 | `NX-F5`: Pin Pending-by-Default & Single-Verifier Flow | `PROJECT.md §F5`, `R1` | `NX-M1/NX-M2` | 5 | 5 | ✓ |
| 6 | `NX-F6`: Issue 5-Stage Progress Stepper UI & Data | `PROJECT.md §F6`, `R2` | `NX-M1/NX-M3` | 5 | 5 | ✓ |
| 7 | `NX-F7`: Mandatory Member Screening & Auto/Manual Forwarding | `PROJECT.md §F7`, `R2` | `NX-M1/NX-M3` | 5 | 5 | ✓ |
| 8 | `NX-F8`: Rice Variety Request & Dual Approval Workflow | `PROJECT.md §F8`, `R3` | `NX-M1/NX-M4` | 5 | 5 | ✓ |
| 9 | `NX-F9`: Dynamic Rice Variety Propagation Across System | `PROJECT.md §F9`, `R3` | `NX-M2/NX-M4/NX-M5` | 5 | 5 | ✓ |
| 10 | `NX-F10`: Checklists Member Selector & Per-Plot Cards | `PROJECT.md §F10`, `R4` | `NX-M5` | 5 | 5 | ✓ |
| 11 | `NX-F11`: 3-Level Sharing Enforcement (`PRIVATE`, `GROUP_ONLY`, `PUBLIC`) | `PROJECT.md §F11`, `R4` | `NX-M1/NX-M5` | 5 | 5 | ✓ |
| 12 | `NX-F12`: R6 Language, No-`(N)` & No-Certificate Cleanup | `PROJECT.md §F12`, `R6` | `NX-M1/NX-M4/NX-M5` | 5 | 5 | ✓ |
| 13 | `F13`: E2E & Regression Test Suite (`tests/`) | `PROJECT.md §F13`, Acceptance | `E2E / NX-M6` | — | — | ✓ |

### Preserved Legacy HTML Features (`target: 'legacy'`, `F1`–`F13`)
- Preserved unchanged in `tests/tier1-features.js` (65), `tests/tier2-boundaries.js` (65), `tests/tier3-pairwise.js` (14), and `tests/tier4-scenarios.js` (8) = **152 tests** targeting `เวอร์ชันเก่า_HTML`.

## Test Architecture
- **Test Runner**: `tests/test-runner.js` (Node.js 24+, zero external test framework dependencies).
- **File Layout**:
  - `tests/harness.js` — Legacy VM/DOM/Leaflet/Canvas simulator + shared `describe`/`it`/`beforeAll`/`afterAll`/`beforeEach`/`afterEach`/`assert` registry (`target` defaults to `'legacy'`).
  - `tests/tier1-features.js` .. `tests/tier4-scenarios.js` — Preserved 152 legacy tests (untouched).
  - `tests/nextjs-harness.js` — 3-mode Next.js + FastAPI harness (`describeNext`, `itNext`, FastAPI probe/auto-spawn, Next.js SSR/proxy probe, `tsc --noEmit`, `ts.transpileModule`, `ts.createSourceFile` AST, SQL/Python contract checkers, R6 static validators).
  - `tests/nextjs-tier1-features.js` — 60 Tier 1 tests (`NX-T1-F01-01`..`NX-T1-F12-05`).
  - `tests/nextjs-tier2-boundaries.js` — 60 Tier 2 boundary/RBAC/negative tests (`NX-T2-F01-01`..`NX-T2-F12-05`).
  - `tests/nextjs-tier3-pairwise.js` — 15 Tier 3 cross-feature pairwise tests (`NX-T3-P01`..`NX-T3-P15`).
  - `tests/nextjs-tier4-scenarios.js` — 6 Tier 4 multi-role end-to-end scenarios (`NX-T4-S01`..`NX-T4-S06`).
- **CLI Flags**:
  - `--legacy` / `--nextjs`: Scope execution to `target === 'legacy'` or `target === 'nextjs'` (default runs both = 293 tests).
  - `--live`, `--live-api`, `--live-ui`, `--api-url <url>`, `--ui-url <url>`: Require live FastAPI (`:8000`) and/or Next.js (`:3000`); fail with exit `1` if unreachable.
  - `--tier <1-4>`, `--milestone <M>`, `--feature <F>`, `--req <R1-R6>`: Token-exact filtering (`hasToken()`, zero `F1` vs `F10` collision; auto-normalizes `F*` -> `NX-F*` and `M*` -> `NX-M*` when `--nextjs` is set).
  - `--verify-suite`: Validates legacy contracts + structural thresholds (152 legacy + `>=5` T1 & `>=5` T2 per `NX-F1..NX-F12`, `>=14` T3, `>=6` T4).
  - `--bail`, `--verbose`, `--help`.
- **Lifecycle & Timeout**: Pre-filters matching tests before invoking `beforeAll`/`afterAll` inside `try/finally`; enforces `TEST_TIMEOUT_MS` (default `15000ms`) per test.
- **Pass/Fail Semantics**: Process exits with code `0` iff `failedTests === 0 && totalTests > 0` (and live-mode requirements are satisfied); non-zero (`1`) otherwise.

## Real-World Application Scenarios (Tier 4)

| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| `NX-T4-S01` | Service Pin Lifecycle: Pre-Pin Circle -> Pending Map Pin -> Single-Verifier Approval (`VICE_PRESIDENT`) -> Reload Persistence | `NX-F1, NX-F3, NX-F4, NX-F5, NX-F12` | High |
| `NX-T4-S02` | Issue Triage Journey: Mandatory Member Screening & `AUTO` vs `MANUAL` Escalation across 5 Roles | `NX-F1, NX-F2, NX-F3, NX-F6, NX-F7` | High |
| `NX-T4-S03` | Rice Variety Dual-Approval (`PRESIDENT` + `VICE_PRESIDENT` -> `ADMIN` Publish) & System-Wide Propagation | `NX-F1, NX-F2, NX-F3, NX-F8, NX-F9, NX-F12` | High |
| `NX-T4-S04` | Multi-Plot Checklists Redesign & 3-Level Sharing Enforcement (`PRIVATE`, `GROUP_ONLY`, `PUBLIC`) | `NX-F1, NX-F2, NX-F3, NX-F10, NX-F11, NX-F12` | High |
| `NX-T4-S05` | Ownership Guard, Default Public Safety & Plot Measurement Parity (`lockFrameOnManualSize`) | `NX-F1, NX-F2, NX-F3, NX-F11` | Medium |
| `NX-T4-S06` | Full-Stack R6 Compliance (`R6-A` no `(N)`, `R6-B` no certificate, `R6-C` formal Thai) & Cross-Route Audit | `NX-F12, NX-F4, NX-F6, NX-F8, NX-F10` | High |

- Preserved Legacy Scenarios: `T4-S01`..`T4-S08` (8 scenarios in `tests/tier4-scenarios.js`).

## Coverage Thresholds
- **Next.js + FastAPI Suite (`target: 'nextjs'`)**:
  - Tier 1: `>= 60` tests (`5 × 12` features `NX-F1`..`NX-F12`) — implemented: **60**
  - Tier 2: `>= 60` tests (`5 × 12` boundary/RBAC/negative cases) — implemented: **60**
  - Tier 3: `>= 14` tests (cross-feature pairwise interactions) — implemented: **15**
  - Tier 4: `>= 6` tests (multi-role end-to-end workflows) — implemented: **6**
  - **Next.js Subtotal**: **141 tests**
- **Preserved Legacy HTML Suite (`target: 'legacy'`)**:
  - Tier 1: **65** + Tier 2: **65** + Tier 3: **14** + Tier 4: **8** = **152 tests**
- **Combined Total Threshold**: `>= 293` test cases (**293** implemented: 152 Legacy + 141 Next.js/FastAPI).
