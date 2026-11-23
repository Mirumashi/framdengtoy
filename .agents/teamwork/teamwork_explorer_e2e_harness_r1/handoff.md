# E2E Harness & Runner Design Handoff Report

**Core Summary:** `tests/test-runner.js` currently loads four explicit legacy modules (`tier1-features.js` through `tier4-scenarios.js`), already awaits `async` test functions, and passes **152/152** tests against `เวอร์ชันเก่า_HTML` (`tests/harness.js:11`). Extending `tests/` for `เวอร์ชันใหม่_NextJS_FastAPI` (R1–R6 / F1–F12) cleanly requires adding `tests/nextjs-harness.js` + `tests/nextjs-tier1..4*.js` wired into `tests/test-runner.js` with `target` namespacing (`legacy` vs `nextjs`), `NX-F1..NX-F12` / `NX-M1..NX-M6` prefix support, `--legacy` / `--nextjs` / `--live` CLI flags, `beforeAll` / `afterAll` lifecycle hooks with per-test timeout guards, and fixing an existing `.includes()` substring-filter bug in `tests/test-runner.js:127-134`.

---

## 1. Observation

### 1.1 Existing `tests/test-runner.js` Mechanics (255 lines)
- **Explicit Module Loading (`tests/test-runner.js:84-88`)**:
  ```js
  harness.resetRegistry();
  require('./tier1-features');
  require('./tier2-boundaries');
  require('./tier3-pairwise');
  require('./tier4-scenarios');
  ```
  There is no directory scan; `test-runner.js` explicitly `require()`s each suite file, which registers `describe()` and `it()` entries into `harness.registeredSuites`.
- **CLI Flag Parsing (`tests/test-runner.js:33-53`)**:
  - `--help` / `-h` → `options.help = true` (prints usage and `process.exit(0)` at lines 55–75)
  - `--bail` / `-b` → `options.bail = true`
  - `--verbose` / `-v` → `options.verbose = true`
  - `--verify-suite` / `--contract-check` → `options.verifySuite = true` (sets `process.env.TEST_HARNESS_VERIFY_CONTRACTS = 'true'` at line 80)
  - `--tier <1-4>` → `options.tier = parseInt(args[++i], 10)`
  - `--milestone <M>` → `options.milestone = args[++i].toUpperCase()`
  - `--feature <F>` → `options.feature = args[++i].toUpperCase()`
- **Filtering & Substring Collision Bug (`tests/test-runner.js:122-134`)**:
  ```js
  if (options.tier && tNum !== options.tier) {
    skippedTests++;
    continue;
  }
  if (options.milestone && !String(meta.milestone || '').includes(options.milestone)) {
    skippedTests++;
    continue;
  }
  if (options.feature && !String(meta.feature || '').includes(options.feature)) {
    skippedTests++;
    continue;
  }
  ```
  Because `.includes()` performs a substring check, running `node tests/test-runner.js --feature F1` actually matched **63 tests** across `F1`, `F10`, `F11`, `F12`, and `F13` (verified empirically: `Total Executed Tests : 63`, `Skipped (Filtered) : 89`).
- **Async Execution & Hooks (`tests/test-runner.js:144-163`)**:
  - `run()` is `async function run()` (line 90).
  - It executes `await bFn()` for `suite.beforeEachFns`, `await test.fn()`, and `await aFn()` for `suite.afterEachFns`.
  - There is currently NO `beforeAll` / `afterAll` support, NO per-test timeout guard, and errors inside `beforeEach`/`afterEach` only call `console.error(...)` without failing the test.
- **Count Tracking & Exit Codes (`tests/test-runner.js:102-113, 206-255`)**:
  - Tracks `totalTests`, `passedTests`, `failedTests`, `skippedTests`, and `tierStats[1..4]` (hardcoded legacy threshold labels `(≥65)`, `(≥65)`, `(≥13)`, `(≥5)`).
  - Exit code `0` iff `failedTests === 0 && totalTests > 0` (lines 240–242).
  - Exit code `1` when `totalTests === 0` (lines 243–245), `failedTests > 0` (lines 246–249), or unhandled error in `run().catch(...)` (lines 252–255).

### 1.2 Existing `tests/harness.js` Mechanics (935 lines) & 152/152 Legacy Pass
- **Hardcoded Legacy Target (`tests/harness.js:11`)**:
  `const ROOT_DIR = path.resolve(__dirname, '..', 'เวอร์ชันเก่า_HTML');`
- **Browser & VM Sandbox (`tests/harness.js:599-696`)**:
  - `loadSandboxEnvironment()` reads HTML from `ROOT_DIR`, parses `<head>`/`<body>` via regex into `DocumentMock` (`DOMNode`, `DOMElement`), attaches `StorageMock` (`localStorage`/`sessionStorage`), `createLeafletMock()`, `HTMLCanvasElementMock`, `FileReaderMock`, `ImageMock`, and executes `เวอร์ชันเก่า_HTML/js/*.js` inside Node `vm.createContext(windowMock)` after rewriting top-level `const`/`let` to `var` (`line 680`).
  - When `enableReferenceContracts` or `TEST_HARNESS_VERIFY_CONTRACTS === 'true'`, `injectReferenceContracts(context)` (`lines 699-777`) injects legacy M1–M4 reference helpers (`OWNER_COLOR_PALETTE`, `getOwnerDefaultColor`, `compressImageToDataUrl`, `SAMPLE_FARM_ASSETS`, `createFallbackFarmSvg`).
- **Registry & Assertions (`tests/harness.js:782-915`)**:
  - `assert` (`ok`, `equal`, `strictEqual`, `notEqual`, `deepEqual`, `includes`, `match`, `throws`, `doesNotThrow`, `rejects`) + `AssertionError`.
  - `describe`, `it`, `beforeEach`, `afterEach`, `registeredSuites`, `resetRegistry`.
  - `it(testTitle, testFn, meta)` defaults `meta = { tier: meta.tier || 1, feature: meta.feature || 'F1', milestone: meta.milestone || 'M1' }`.
- **Verified Baseline Runs (Node `v24.20.0`, native `fetch` & `AbortSignal.timeout` available)**:
  - `node tests/test-runner.js` → Exit `0`, **152/152 passed** in `0.61s` (`Tier 1: 65/65`, `Tier 2: 65/65`, `Tier 3: 14/14`, `Tier 4: 8/8` [`T4-S01`..`T4-S08`]).
  - `node tests/test-runner.js --verify-suite` → Exit `0`, **152/152 passed** in `0.53s`.
  - `node tests/test-runner.js --milestone M1` → Exit `0`, **34/34 passed** in `0.13s`.

### 1.3 ID Collision Between Legacy (`TEST_READY.md`) and Next.js (`PROJECT.md`)
- **Legacy (`เวอร์ชันเก่า_HTML`, `tests/tier1-4`)** uses:
  - Features: `F1`–`F13` (Plot Colors, Community Feed, Community vs Personal Map, Responsive Aesthetics)
  - Milestones: `M1`–`M4`
- **New Next.js + FastAPI (`เวอร์ชันใหม่_NextJS_FastAPI`, `PROJECT.md:17-43`)** ALSO uses:
  - Features: `F1`–`F12` (Durable Storage, Auth Header Fix, Context Sync, Circular Service Pins, Pin Verification, Issue 5-Stage Stepper, Auto/Manual Escalation, Rice Variety Dual Approval, Dynamic Variety Propagation, Checklists Member/Plot Redesign, 3-Level Sharing, R6 Language/No-`(N)`/No-Certificate Cleanup) + `F13` (E2E Suite itself)
  - Milestones: `M1`–`M6` (`M1` Backend/Context, `M2` GIS Pins, `M3` Reports Stepper, `M4` Varieties, `M5` Checklists/R6, `M6` Final Gate)

### 1.4 Reference `TEST_INFRA.md` Template Observed
- `.agents/teamwork/orchestrator/TEST_INFRA.md` (44 lines) defines the exact sections expected for `TEST_INFRA.md`:
  1. Title (`# E2E Test Infra: ...`)
  2. `## Test Philosophy`
  3. `## Feature Inventory` (table: `# | Feature | Source | Tier 1 | Tier 2 | Tier 3`)
  4. `## Test Architecture`
  5. `## Real-World Application Scenarios (Tier 4)` (table: `# | Scenario | Features Exercised | Complexity`)
  6. `## Coverage Thresholds`

---

## 2. Logic Chain

1. **Legacy Preservation**: Because `tests/harness.js:11` and `tests/tier1-features.js`–`tier4-scenarios.js` pass 152/152 cleanly via Node `vm` simulation on `เวอร์ชันเก่า_HTML`, leaving those four tier files and `loadSandboxEnvironment` behavior untouched guarantees 0% regression risk for the 152 legacy tests.
2. **Modular Extension Over Monolith**: `เวอร์ชันใหม่_NextJS_FastAPI` runs on FastAPI (`:8000`) + Next.js App Router (`:3000`) + TypeScript + SQLite/SQL DDL (`PROJECT.md:4-6`), which cannot be loaded into `loadSandboxEnvironment()` (DOM/vanilla JS `vm`). Creating a separate `tests/nextjs-harness.js` alongside modular `tests/nextjs-tier1-features.js`, `tests/nextjs-tier2-boundaries.js`, `tests/nextjs-tier3-pairwise.js`, and `tests/nextjs-tier4-scenarios.js` mirrors the proven 4-tier layout while keeping legacy and Next.js execution cleanly decoupled.
3. **Resolving Filter & ID Collisions**: Because both codebases use `F1`–`F12` and `M1`–`M4`, and `test-runner.js:127-134` currently uses `.includes()`, adding `target` metadata (`'legacy' | 'nextjs'`) + token-exact matching + canonical `NX-F1..NX-F12` / `NX-M1..NX-M6` tags (with smart normalization when `--nextjs` is supplied) prevents both cross-target collisions and `F1`-vs-`F10` substring leaks.
4. **Async, Server Lifecycle & Clean Failures**: `test-runner.js:154` already `await`s `test.fn()`, so async `fetch()` and child-process tests work natively in Node 24. Adding `beforeAll`/`afterAll` (executed ONLY when a suite has ≥1 non-filtered test), a `try/finally` cleanup guarantee on `--bail`, and a per-test timeout guard prevents FastAPI/HTTP hangs or leaked child processes during `--legacy` or partial `--milestone` runs.

---

## 3. Exact Design for Extending `tests/`

### 3.1 Modular File Architecture in `tests/`

```
tests/
├── harness.js                   # Existing legacy VM/DOM harness + shared registry (add target default & beforeAll/afterAll)
├── tier1-features.js            # Existing 65 legacy tests (UNTOUCHED)
├── tier2-boundaries.js          # Existing 65 legacy tests (UNTOUCHED)
├── tier3-pairwise.js            # Existing 14 legacy tests (UNTOUCHED)
├── tier4-scenarios.js           # Existing 8 legacy tests  (UNTOUCHED)
├── nextjs-harness.js            # NEW: Next.js + FastAPI opaque-box helpers (HTTP fetch, backend spawn/probe, TS/SQL/R6 checks, nextjsDescribe/nextjsIt)
├── nextjs-tier1-features.js     # NEW: Next.js/FastAPI Tier 1 Feature Coverage (≥60 tests: 5 × NX-F1..NX-F12)
├── nextjs-tier2-boundaries.js   # NEW: Next.js/FastAPI Tier 2 Boundary & RBAC/Error Cases (≥60 tests: 5 × NX-B1..NX-B12)
├── nextjs-tier3-pairwise.js     # NEW: Next.js/FastAPI Tier 3 Cross-Feature Pairwise (≥12 tests: NX-T3-P01..)
├── nextjs-tier4-scenarios.js    # NEW: Next.js/FastAPI Tier 4 E2E Workflows & R6 Hygiene (≥6 tests: NX-T4-S01..)
└── test-runner.js               # UPDATED: --legacy / --nextjs / --live flags, token-exact filters, beforeAll/afterAll, timeout guard, target+tier summary
```

### 3.2 `tests/harness.js` Minimal Backwards-Compatible Additions
In `tests/harness.js` (`lines 874-935`), add optional `beforeAll`/`afterAll` and `target` metadata defaulting to `'legacy'` so existing `tier1`–`tier4` files need **zero edits**:

```js
function describe(suiteTitle, suiteFn, suiteMeta = {}) {
  const suite = {
    title: suiteTitle,
    target: suiteMeta.target || 'legacy',
    tests: [],
    beforeAllFns: [],
    afterAllFns: [],
    beforeEachFns: [],
    afterEachFns: []
  };
  const prevSuite = currentSuite;
  currentSuite = suite;
  registeredSuites.push(suite);
  suiteFn();
  currentSuite = prevSuite;
}

function it(testTitle, testFn, meta = {}) {
  if (!currentSuite) throw new Error(`Test '${testTitle}' must be inside a describe() block`);
  currentSuite.tests.push({
    title: testTitle,
    fn: testFn,
    meta: {
      target: meta.target || currentSuite.target || 'legacy',
      tier: meta.tier || 1,
      feature: meta.feature || 'F1',
      milestone: meta.milestone || 'M1',
      req: meta.req || ''
    }
  });
}

function beforeAll(fn) { if (currentSuite) currentSuite.beforeAllFns.push(fn); }
function afterAll(fn)  { if (currentSuite) currentSuite.afterAllFns.push(fn); }
```
Export `beforeAll` and `afterAll` in `module.exports` (`harness.js:917-935`).

### 3.3 `tests/nextjs-harness.js` Responsibilities
1. **Suite Registration Wrappers**:
   - `describeNext(title, fn)` → calls `harness.describe(title, fn, { target: 'nextjs' })`
   - `itNext(title, fn, meta)` → normalizes `meta` with `target: 'nextjs'`, prefixing `feature` (`F1` → `NX-F1`, `'F1,F2'` → `'NX-F1,NX-F2'`) and `milestone` (`M1` → `NX-M1`) automatically if not already prefixed.
   - Re-exports `beforeAll`, `afterAll`, `beforeEach`, `afterEach`, `assert`.
2. **Project & Source Inspection Helpers (Opaque-Box & R6 Hygiene)**:
   - `NEXTJS_ROOT = path.resolve(__dirname, '..', 'เวอร์ชันใหม่_NextJS_FastAPI')`
   - `FRONTEND_SRC = path.join(NEXTJS_ROOT, 'frontend', 'src')`
   - `BACKEND_DIR = path.join(NEXTJS_ROOT, 'backend')`
   - Helpers: `readRel(relPath)`, `walkSrcFiles(dir, exts)` (for R6 static checks: no `(N)` on menus/tabs/filters, no `SaleCertificatePanel`/certificate leaks, formal Thai compliance per `GEMINI.md`).
3. **Async HTTP Client & Server Lifecycle Helpers**:
   - `API_BASE_URL = process.env.TEST_API_BASE_URL || 'http://127.0.0.1:8000'`
   - `WEB_BASE_URL = process.env.TEST_WEB_BASE_URL || 'http://127.0.0.1:3000'`
   - `IS_LIVE_MODE = process.env.TEST_HARNESS_LIVE === 'true'`
   - `apiRequest(method, apiPath, { actorRole, actorMemberCode, actorName, body, baseUrl, timeoutMs = 5000 })`: uses Node 24 native `fetch()` + `AbortSignal.timeout(timeoutMs)` and returns `{ status, ok, data, rawText, headers }`.
   - `probeHttp(url)` / `ensureFastApiContext()`:
     - In `--live` mode (or if `:8000/health/live` is already up): targets the running server cleanly (note: tests that mutate state should create unique timestamped IDs and avoid breaking seed records!).
     - In default (non-`--live`) mode: probes `127.0.0.1:8000/health/live` first, or spawns an isolated ephemeral FastAPI `uvicorn` instance on a free port (`127.0.0.1:8019` with a temp SQLite DB path via env var if supported) in `beforeAll` and terminates it cleanly in `afterAll` — falling back gracefully / failing clearly only if Python runtime is unavailable (see Caveats).
   - `fetchWebRoute(route)` (for `--live` `:3000` SSR/proxy checks: `/`, `/reports`, `/varieties`, `/checklists`, `/community`, `/login`, `/api/v1/plots`).

### 3.4 Collision-Free Namespacing & CLI Flag Handling in `tests/test-runner.js`

#### New & Updated CLI Flags
| Flag | Behavior |
|---|---|
| *(default, no target flag)* | Runs **ALL** tests: 152 Legacy (`target: 'legacy'`) + all Next.js/FastAPI (`target: 'nextjs'`). |
| `--legacy` | Filters `meta.target === 'legacy'` (runs ONLY the 152 `เวอร์ชันเก่า_HTML` tests). |
| `--nextjs` | Filters `meta.target === 'nextjs'` (runs ONLY the new R1–R6 Next.js/FastAPI tests). |
| `--live` | Sets `process.env.TEST_HARNESS_LIVE = 'true'` to enable live HTTP assertions against `:8000` / `:3000` (defaults `WEB_BASE_URL=http://127.0.0.1:3000`, `API_BASE_URL=http://127.0.0.1:8000`). |
| `--tier <1-4>` | Filters `meta.tier === n`. Works standalone or combined with `--legacy` / `--nextjs`. |
| `--milestone <M>` | Token-exact match against `meta.milestone` (see normalization rules below). |
| `--feature <F>` | Token-exact match against `meta.feature` (fixes the `.includes('F1')` bug!). |
| `--verify-suite` | Sets `TEST_HARNESS_VERIFY_CONTRACTS=true` AND runs a post-load structural invariant check on Next.js suites (e.g., verifies every `NX-F1`..`NX-F12` has `>=5` Tier 1 and `>=5` Tier 2 tests, and Legacy still has `152` tests). |
| `--bail` / `-b` | Stops immediately on first failure while still running `afterAll` cleanup hooks. |
| `--verbose` / `-v` | Prints per-test pass/fail + duration `(ms)`. |

#### Exact Filter & Namespacing Algorithm (Zero Collisions)
1. **Token-Exact Matching Helper**:
   ```js
   function hasToken(csvStr, targetToken) {
     const want = String(targetToken || '').trim().toUpperCase();
     const tokens = String(csvStr || '')
       .toUpperCase()
       .split(/[\s,]+/)
       .filter(Boolean);
     return tokens.includes(want);
   }
   ```
   - `--feature F1` matches `'F1'` and `'F1,F2'`, **never** `'F10'`/`'F11'`/`'F12'`/`'F13'`.
2. **Prefix-Based Unambiguous Resolution**:
   - Legacy tests retain `target: 'legacy'`, `feature: 'F1'..'F13'`, `milestone: 'M1'..'M4'`.
   - Next.js tests use `target: 'nextjs'`, `feature: 'NX-F1'..'NX-F12'`, `milestone: 'NX-M1'..'NX-M6'`.
   - In `test-runner.js`, normalize the user's `--feature` and `--milestone` filters based on `--legacy` / `--nextjs`:
     - If `--nextjs` is passed and `--feature F3` (unprefixed `F\d+`) is passed → normalize filter to `'NX-F3'`.
     - If `--nextjs` is passed and `--milestone M1` (unprefixed `M\d+`) is passed → normalize filter to `'NX-M1'`.
     - If `--feature NX-F1` or `--milestone NX-M1` is passed WITHOUT `--nextjs` → automatically restricts or matches `NX-F1` / `NX-M1` cleanly without touching Legacy `F1` / `M1`.
     - If `--feature F1` or `--milestone M1` is passed WITHOUT `--legacy` or `--nextjs` → matches ONLY `F1` / `M1` (Legacy), avoiding accidental double-matching of unrelated features (`Plot Colors` vs `Durable Storage`).
     - Optional alias `--req R1..R6` can also filter `meta.req` on Next.js tests if desired.
   - Guard mutual exclusivity: if both `--legacy` and `--nextjs` are passed together, treat as "run both" (equivalent to default).

#### Async Lifecycle & Summary Updates in `test-runner.js`
1. **Pre-filter tests per suite BEFORE running hooks**:
   - Compute `matchingTests = suite.tests.filter(matchesCliFilters)`.
   - If `matchingTests.length === 0`, add `suite.tests.length` to `skippedTests` and `continue` — **never** execute `beforeAll` / `afterAll` for skipped suites!
2. **Hook Execution with `try / finally` + Timeout**:
   ```js
   if (matchingTests.length > 0) {
     try {
       for (const bAll of suite.beforeAllFns) await bAll();
       for (const test of matchingTests) {
         // beforeEach -> runWithTimeout(test.fn(), testTimeoutMs) -> afterEach
       }
     } finally {
       for (const aAll of suite.afterAllFns) {
         try { await aAll(); } catch (e) { console.error('afterAll error:', e); }
       }
     }
   }
   ```
   - Wrap `test.fn()` in a timeout helper (`const TEST_TIMEOUT_MS = Number(process.env.TEST_TIMEOUT_MS || 15000)` using `Promise.race` with `.unref()` timer) so hung HTTP calls fail cleanly instead of stalling CI/gates.
3. **Summary Output**:
   - Keep Tier 1–4 breakdown lines, removing hardcoded `(≥65)` when `--nextjs` or combined mode is active (or show dynamic counts per tier + per target: `Legacy (เวอร์ชันเก่า_HTML): 152/152`, `Next.js+FastAPI (เวอร์ชันใหม่): X/X`).
   - Preserve exact exit-code contract: `failedTests === 0 && totalTests > 0 ? 0 : 1`.

### 3.5 Required Contents of `d:\งานred\ออกเเบบงาน\TEST_INFRA.md`
Following `.agents/teamwork/orchestrator/TEST_INFRA.md` as the structural template, `TEST_INFRA.md` at project root should contain:
1. **Header**: `# E2E Test Infra: ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9`
2. **`## Test Philosophy`**:
   - Opaque-box, requirement-driven verification derived from `ORIGINAL_REQUEST.md` (R1–R6) and `PROJECT.md` (F1–F13).
   - Dual-target strategy: pure-Node VM/DOM simulation for preserved Legacy HTML (`เวอร์ชันเก่า_HTML`) + HTTP/API, RBAC state-machine, TypeScript/SQL contract, R6 static hygiene, and optional `--live` (`:8000` / `:3000`) verification for `เวอร์ชันใหม่_NextJS_FastAPI`.
   - Methodology: Category-Partition + Boundary Value Analysis + Pairwise + Real-World Workload Testing.
3. **`## Feature Inventory`**:
   - Complete table for `NX-F1`..`NX-F12` (`PROJECT.md § Feature Inventory`) + `F13` (E2E & Regression Suite), mapping each to `Source` (`R1`–`R6`), `Milestone` (`M1`–`M6`), `Tier 1 (≥5)`, `Tier 2 (≥5)`, and `Tier 3 (✓)`.
   - Explicit subsection/row noting Legacy `F1`–`F13` (152 tests, preserved unchanged).
4. **`## Test Architecture`**:
   - Exact file map (`tests/test-runner.js`, `tests/harness.js`, `tests/tier1..4*.js`, `tests/nextjs-harness.js`, `tests/nextjs-tier1..4*.js`).
   - CLI flag matrix (`--legacy`, `--nextjs`, `--live`, `--tier`, `--milestone`, `--feature`, `--verify-suite`, `--bail`, `--verbose`).
   - Async execution, `beforeAll`/`afterAll` lifecycle, namespacing (`NX-F*` / `NX-M*`), and exit code semantics (`0` iff all executed tests pass and `totalTests > 0`).
5. **`## Real-World Application Scenarios (Tier 4)`**:
   - Table of ≥5 new end-to-end Next.js/FastAPI scenarios covering R1 (circular draft + pending pin + single-verifier approval), R2 (submit issue → mandatory `MEMBER` screening → `AUTO` vs `MANUAL` forwarding → `PRESIDENT`/`VICE_PRESIDENT`/`ADMIN` status update), R3 (submit rice variety → single approval blocks admin → dual `PRESIDENT`+`VICE_PRESIDENT` approval → admin publish → available in plot forms/filters), R4 (checklists member selector + per-plot cards + `PRIVATE`/`GROUP_ONLY`/`PUBLIC` visibility across roles), and R6 (static/live hygiene: zero `(N)` on menus/tabs/filters, zero sale certificate, formal Thai).
   - Plus reference to the 8 preserved legacy Tier 4 scenarios (`T4-S01`..`T4-S08`).
6. **`## Coverage Thresholds`**:
   - Next.js/FastAPI Suite: Tier 1 `≥ 60` (5 × 12 features), Tier 2 `≥ 60` (5 × 12 features), Tier 3 `≥ 12`, Tier 4 `≥ 5` → **≥ 137 new tests**.
   - Preserved Legacy Suite: **152 tests** (65 T1 + 65 T2 + 14 T3 + 8 T4).
   - Combined Total Threshold: **≥ 289 tests** (`node tests/test-runner.js`).

---

## 4. Caveats

1. **Python / FastAPI Subprocess Execution in Restricted Sandboxes**: As previously observed in `teamwork_explorer_survey_3/handoff.md:60,127`, `python --version` returned `Access is denied` inside a restricted PowerShell sandbox earlier. Therefore, `tests/nextjs-harness.js` should be checked against the runtime explorer's findings (`teamwork_explorer_e2e_runtime_r1`) to decide whether default `node tests/test-runner.js` starts an ephemeral FastAPI server automatically, probes `:8000` when running, or runs offline HTTP/contract checks by default and full live API/SSR checks under `--live` (or when `:8000` is reachable).
2. **`TEST_READY.md` Legacy Count Drift**: `TEST_READY.md` at root currently documents `150` tests (6 Tier 4 scenarios), whereas `tests/tier4-scenarios.js` already has `8` scenarios (`T4-S01`..`T4-S08`), making the real legacy count **152**. The updated `TEST_READY.md` published at gate pass must accurately report `152` legacy tests + new Next.js/FastAPI tests.
3. **Live Mutation Isolation**: When `--live` runs against a persistent SQLite `thunglom.db` on `:8000`, Tier 1–4 API tests must use unique test IDs / cleanup calls (or a dedicated test-mode DB reset) so repeated `node tests/test-runner.js --live` runs remain idempotent and do not pollute seed counts.

---

## 5. Conclusion

The cleanest, zero-regression architecture is to leave `tests/tier1-features.js` through `tests/tier4-scenarios.js` (152 tests) untouched with implicit `target: 'legacy'`, add `beforeAll`/`afterAll` and `target` metadata support to `tests/harness.js`, create `tests/nextjs-harness.js` + `tests/nextjs-tier1..4*.js` tagged with `target: 'nextjs'`, `NX-F1..NX-F12`, and `NX-M1..NX-M6`, and upgrade `tests/test-runner.js` with token-exact filtering (fixing the existing `F1`/`F10` `.includes()` bug), `--legacy` / `--nextjs` / `--live` flags, async timeout guards, and combined + per-target reporting.

---

## 6. Verification Method

1. **Verify Baseline Legacy Suite (Pre-Edit)**:
   ```powershell
   node "d:\งานred\ออกเเบบงาน\tests\test-runner.js"
   ```
   Expected: Exit `0`, `152/152` passed.
2. **Verify Post-Implementation Runner & Filtering Invariants**:
   - `node tests/test-runner.js --legacy` → Must execute **exactly 152** tests and exit `0`.
   - `node tests/test-runner.js --legacy --feature F1` → Must execute **only F1** tests (not `F10`–`F13` as the current `.includes()` bug does).
   - `node tests/test-runner.js --nextjs --milestone M1` and `node tests/test-runner.js --milestone NX-M1` → Must execute **only** Next.js M1 tests with 0 legacy tests included.
   - `node tests/test-runner.js --verify-suite` → Must validate both legacy contracts and Next.js tier/feature coverage counts (`>=5` T1 and `>=5` T2 per `NX-F1..NX-F12`).
   - `node tests/test-runner.js` → Must run all `152 + N` tests cleanly and exit `0` once M1–M5 pass.
3. **Invalidation Conditions**: Any edits to `tests/test-runner.js`, `tests/harness.js`, or `tests/tier1..4*.js` invalidate the line numbers cited in Section 1.
