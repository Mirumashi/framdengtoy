#!/usr/bin/env node
/**
 * Automated E2E Test Suite Runner for ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
 * Supports both Legacy HTML (เวอร์ชันเก่า_HTML) and Next.js + FastAPI (เวอร์ชันใหม่_NextJS_FastAPI)
 */

const harness = require('./harness');

// ANSI Color Constants
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const BLUE = '\x1b[34m';
const MAGENTA = '\x1b[35m';

const TEST_TIMEOUT_MS = Number(process.env.TEST_TIMEOUT_MS || 15000);

// Parse CLI flags
const args = process.argv.slice(2);
const options = {
  target: null,       // 'legacy' | 'nextjs' | null (both)
  legacyFlag: false,
  nextjsFlag: false,
  live: false,
  liveApi: false,
  liveUi: false,
  apiUrl: null,
  uiUrl: null,
  tier: null,
  milestone: null,
  feature: null,
  req: null,
  bail: false,
  verbose: false,
  verifySuite: false,
  help: false
};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--help' || arg === '-h') options.help = true;
  else if (arg === '--legacy') options.legacyFlag = true;
  else if (arg === '--nextjs') options.nextjsFlag = true;
  else if (arg === '--live') {
    options.live = true;
    options.liveApi = true;
    options.liveUi = true;
  } else if (arg === '--live-api') options.liveApi = true;
  else if (arg === '--live-ui') options.liveUi = true;
  else if (arg === '--api-url' && args[i + 1]) options.apiUrl = args[++i];
  else if (arg.startsWith('--api-url=')) options.apiUrl = arg.slice('--api-url='.length);
  else if (arg === '--ui-url' && args[i + 1]) options.uiUrl = args[++i];
  else if (arg.startsWith('--ui-url=')) options.uiUrl = arg.slice('--ui-url='.length);
  else if (arg === '--bail' || arg === '-b') options.bail = true;
  else if (arg === '--verbose' || arg === '-v') options.verbose = true;
  else if (arg === '--verify-suite' || arg === '--contract-check') options.verifySuite = true;
  else if (arg === '--tier' && args[i + 1]) options.tier = parseInt(args[++i], 10);
  else if (arg.startsWith('--tier=')) options.tier = parseInt(arg.slice('--tier='.length), 10);
  else if (arg === '--milestone' && args[i + 1]) options.milestone = args[++i].toUpperCase();
  else if (arg.startsWith('--milestone=')) options.milestone = arg.slice('--milestone='.length).toUpperCase();
  else if (arg === '--feature' && args[i + 1]) options.feature = args[++i].toUpperCase();
  else if (arg.startsWith('--feature=')) options.feature = arg.slice('--feature='.length).toUpperCase();
  else if (arg === '--req' && args[i + 1]) options.req = args[++i].toUpperCase();
  else if (arg.startsWith('--req=')) options.req = arg.slice('--req='.length).toUpperCase();
}

if (options.legacyFlag && !options.nextjsFlag) options.target = 'legacy';
else if (options.nextjsFlag && !options.legacyFlag) options.target = 'nextjs';
else options.target = null; // default or both flags -> run both

// Normalize unprefixed F*/M* filters when --nextjs is explicitly selected
if (options.target === 'nextjs') {
  if (options.feature && /^F\d+$/.test(options.feature)) {
    options.feature = `NX-${options.feature}`;
  }
  if (options.milestone && /^M\d+$/.test(options.milestone)) {
    options.milestone = `NX-${options.milestone}`;
  }
}

if (options.help) {
  console.log(`
${BOLD}Smart Rice Thailand — Dual-Target E2E Test Suite Runner${RESET}

${BOLD}Target Options:${RESET}
  (default)             Run BOTH Legacy HTML (152) and Next.js+FastAPI (141) suites = 293 tests
  --legacy              Run ONLY Legacy HTML suite (เวอร์ชันเก่า_HTML: 152 tests)
  --nextjs              Run ONLY Next.js + FastAPI suite (เวอร์ชันใหม่_NextJS_FastAPI: 141 tests)

${BOLD}Live Runtime Options (Next.js + FastAPI):${RESET}
  --live                Require BOTH Live FastAPI (:8000) and Live Next.js (:3000); fail if unreachable
  --live-api            Require Live FastAPI (:8000 or auto-spawned uvicorn); fail if unreachable
  --live-ui             Require Live Next.js (:3000); fail if unreachable
  --api-url <url>       Override FastAPI base URL (default: http://127.0.0.1:8000)
  --ui-url <url>        Override Next.js base URL (default: http://127.0.0.1:3000)

${BOLD}Filter & Verification Options:${RESET}
  --tier <1-4>          Run only tests in specified tier (1: Features, 2: Boundaries, 3: Pairwise, 4: Scenarios)
  --milestone <M>       Token-exact milestone filter (Legacy: M1-M4; Next.js: NX-M1..NX-M6 or M1..M6 with --nextjs)
  --feature <F>         Token-exact feature filter (Legacy: F1-F13; Next.js: NX-F1..NX-F12 or F1..F12 with --nextjs)
  --req <R1-R6>         Filter Next.js tests by requirement ID (R1..R6)
  --verify-suite        Verify legacy reference contracts AND Next.js 4-tier structural coverage thresholds
  --bail, -b            Stop test execution immediately upon first failure (still runs afterAll cleanup)
  --verbose, -v         Display individual test execution times and details
  --help, -h            Show this help message

${BOLD}Examples:${RESET}
  node tests/test-runner.js
  node tests/test-runner.js --legacy --feature F1
  node tests/test-runner.js --nextjs --tier 1 --verbose
  node tests/test-runner.js --nextjs --live
  node tests/test-runner.js --verify-suite
`);
  process.exit(0);
}

// Configure environment flags BEFORE requiring suite modules
if (options.verifySuite) {
  process.env.TEST_HARNESS_VERIFY_CONTRACTS = 'true';
}
if (options.live) {
  process.env.TEST_HARNESS_LIVE = 'true';
}
if (options.liveApi) {
  process.env.TEST_HARNESS_LIVE_API = 'true';
}
if (options.liveUi) {
  process.env.TEST_HARNESS_LIVE_UI = 'true';
}
if (options.apiUrl) {
  process.env.TEST_API_BASE_URL = options.apiUrl;
}
if (options.uiUrl) {
  process.env.TEST_WEB_BASE_URL = options.uiUrl;
}

// Token-exact matching helper (fixes .includes() F1 vs F10 collision bug)
function hasToken(csvStr, targetToken) {
  const want = String(targetToken || '').trim().toUpperCase();
  if (!want) return false;
  const tokens = String(csvStr || '')
    .toUpperCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  return tokens.includes(want);
}

function matchesCliFilters(test, suite) {
  const meta = test.meta || {};
  const target = meta.target || suite.target || 'legacy';
  const tNum = meta.tier || 1;

  if (options.target && target !== options.target) return false;
  if (options.tier && tNum !== options.tier) return false;
  if (options.milestone && !hasToken(meta.milestone, options.milestone)) return false;
  if (options.feature && !hasToken(meta.feature, options.feature)) return false;
  if (options.req && !hasToken(meta.req, options.req)) return false;

  return true;
}

function runWithTimeout(fn, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`Test exceeded timeout of ${timeoutMs}ms`));
      }
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    Promise.resolve()
      .then(() => fn())
      .then((res) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(res);
        }
      })
      .catch((err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      });
  });
}

function validateSuiteStructure(suites) {
  const errors = [];
  const legacyTests = [];
  const nextjsTests = [];

  for (const suite of suites) {
    for (const test of suite.tests) {
      const target = (test.meta && test.meta.target) || suite.target || 'legacy';
      if (target === 'legacy') legacyTests.push(test);
      else if (target === 'nextjs') nextjsTests.push(test);
    }
  }

  if (legacyTests.length !== 152) {
    errors.push(`Legacy test count invariant failed: expected 152, got ${legacyTests.length}`);
  }

  const nextjsFeatures = Array.from({ length: 12 }, (_, idx) => `NX-F${idx + 1}`);
  for (const feat of nextjsFeatures) {
    const t1 = nextjsTests.filter(
      (t) => t.meta.tier === 1 && hasToken(t.meta.feature, feat)
    ).length;
    const t2 = nextjsTests.filter(
      (t) => t.meta.tier === 2 && hasToken(t.meta.feature, feat)
    ).length;
    if (t1 < 5) {
      errors.push(`Structural threshold failed: ${feat} Tier 1 count is ${t1} (required >= 5)`);
    }
    if (t2 < 5) {
      errors.push(`Structural threshold failed: ${feat} Tier 2 count is ${t2} (required >= 5)`);
    }
  }

  const nxT3 = nextjsTests.filter((t) => t.meta.tier === 3).length;
  const nxT4 = nextjsTests.filter((t) => t.meta.tier === 4).length;
  if (nxT3 < 14) {
    errors.push(`Structural threshold failed: Next.js Tier 3 count is ${nxT3} (required >= 14)`);
  }
  if (nxT4 < 6) {
    errors.push(`Structural threshold failed: Next.js Tier 4 count is ${nxT4} (required >= 6)`);
  }

  return {
    ok: errors.length === 0,
    errors,
    counts: {
      legacy: legacyTests.length,
      nextjs: nextjsTests.length,
      nextjsT1: nextjsTests.filter((t) => t.meta.tier === 1).length,
      nextjsT2: nextjsTests.filter((t) => t.meta.tier === 2).length,
      nextjsT3: nxT3,
      nextjsT4: nxT4
    }
  };
}

// Load test suite modules
harness.resetRegistry();
require('./tier1-features');
require('./tier2-boundaries');
require('./tier3-pairwise');
require('./tier4-scenarios');

const nextjsHarness = require('./nextjs-harness');
require('./nextjs-tier1-features');
require('./nextjs-tier2-boundaries');
require('./nextjs-tier3-pairwise');
require('./nextjs-tier4-scenarios');

async function run() {
  const startTime = Date.now();
  console.log(`\n${BOLD}${CYAN}🌾 SMART RICE THAILAND — DUAL-TARGET E2E TEST RUNNER${RESET}`);
  console.log(`${DIM}================================================================${RESET}`);
  if (options.verifySuite) {
    console.log(`${MAGENTA}${BOLD}ℹ Mode: Contract & Suite Structure Verification (--verify-suite active)${RESET}`);
  }
  if (options.target) console.log(`${BLUE}ℹ Target: ${options.target}${RESET}`);
  if (options.live || options.liveApi || options.liveUi) {
    console.log(`${BLUE}ℹ Live Requirements: API=${options.liveApi ? 'REQUIRED' : 'auto'}, UI=${options.liveUi ? 'REQUIRED' : 'auto'}${RESET}`);
  }
  if (options.tier) console.log(`${BLUE}ℹ Filter: Tier ${options.tier}${RESET}`);
  if (options.milestone) console.log(`${BLUE}ℹ Filter: Milestone ${options.milestone}${RESET}`);
  if (options.feature) console.log(`${BLUE}ℹ Filter: Feature ${options.feature}${RESET}`);
  if (options.req) console.log(`${BLUE}ℹ Filter: Requirement ${options.req}${RESET}`);

  let structuralFailure = false;
  if (options.verifySuite) {
    const check = validateSuiteStructure(harness.registeredSuites);
    if (check.ok) {
      console.log(
        `${GREEN}✓ Structural Thresholds Verified:${RESET} Legacy=${check.counts.legacy}, Next.js=${check.counts.nextjs} ` +
        `(T1=${check.counts.nextjsT1}, T2=${check.counts.nextjsT2}, T3=${check.counts.nextjsT3}, T4=${check.counts.nextjsT4})`
      );
    } else {
      structuralFailure = true;
      console.log(`${RED}${BOLD}✗ Structural Threshold Verification Failed:${RESET}`);
      for (const e of check.errors) {
        console.log(`  ${RED}- ${e}${RESET}`);
      }
    }
  }
  console.log();

  let totalTests = 0;
  let passedTests = 0;
  let failedTests = 0;
  let skippedTests = 0;
  const failureDetails = [];

  const targetStats = {
    legacy: { name: 'Legacy HTML (เวอร์ชันเก่า_HTML)', total: 0, passed: 0, failed: 0 },
    nextjs: { name: 'Next.js + FastAPI (เวอร์ชันใหม่)', total: 0, passed: 0, failed: 0 }
  };

  const tierStats = {
    1: { name: 'Tier 1: Feature Coverage', total: 0, passed: 0, failed: 0 },
    2: { name: 'Tier 2: Boundary & Corner Cases', total: 0, passed: 0, failed: 0 },
    3: { name: 'Tier 3: Pairwise Combinations', total: 0, passed: 0, failed: 0 },
    4: { name: 'Tier 4: Real-World Scenarios', total: 0, passed: 0, failed: 0 }
  };

  let executedNextjs = false;

  try {
    for (const suite of harness.registeredSuites) {
      const matchingTests = suite.tests.filter((t) => matchesCliFilters(t, suite));
      skippedTests += suite.tests.length - matchingTests.length;

      if (matchingTests.length === 0) {
        continue;
      }

      if (suite.target === 'nextjs') {
        executedNextjs = true;
      }

      console.log(`${BOLD}${suite.title}${RESET}`);

      let beforeAllError = null;
      try {
        for (const bAll of suite.beforeAllFns || []) {
          await bAll();
        }
      } catch (err) {
        beforeAllError = err;
      }

      try {
        if (beforeAllError) {
          for (const test of matchingTests) {
            const meta = test.meta || {};
            const tNum = meta.tier || 1;
            const targetKey = meta.target || suite.target || 'legacy';

            totalTests++;
            failedTests++;
            if (tierStats[tNum]) {
              tierStats[tNum].total++;
              tierStats[tNum].failed++;
            }
            if (targetStats[targetKey]) {
              targetStats[targetKey].total++;
              targetStats[targetKey].failed++;
            }
            failureDetails.push({
              suite: suite.title,
              test: test.title,
              error: beforeAllError,
              meta
            });
            if (options.verbose) {
              console.log(`  ${RED}✗${RESET} ${test.title} ${DIM}(suite setup failed)${RESET}`);
              console.log(`    ${RED}${beforeAllError.message || beforeAllError}${RESET}`);
            } else {
              process.stdout.write(`${RED}F${RESET}`);
            }
            if (options.bail) break;
          }
        } else {
          for (const test of matchingTests) {
            const meta = test.meta || {};
            const tNum = meta.tier || 1;
            const targetKey = meta.target || suite.target || 'legacy';

            totalTests++;
            if (tierStats[tNum]) tierStats[tNum].total++;
            if (targetStats[targetKey]) targetStats[targetKey].total++;

            let hookError = null;
            for (const bFn of suite.beforeEachFns || []) {
              try {
                await bFn();
              } catch (e) {
                hookError = e;
              }
            }

            const testStart = Date.now();
            let pass = true;
            let error = null;

            if (hookError) {
              pass = false;
              error = hookError;
            } else {
              try {
                await runWithTimeout(test.fn, TEST_TIMEOUT_MS);
              } catch (err) {
                pass = false;
                error = err;
              }
            }

            for (const aFn of suite.afterEachFns || []) {
              try {
                await aFn();
              } catch (e) {
                if (pass) {
                  pass = false;
                  error = e;
                }
              }
            }

            const duration = Date.now() - testStart;

            if (pass) {
              passedTests++;
              if (tierStats[tNum]) tierStats[tNum].passed++;
              if (targetStats[targetKey]) targetStats[targetKey].passed++;
              if (options.verbose) {
                console.log(`  ${GREEN}✓${RESET} ${test.title} ${DIM}(${duration}ms)${RESET}`);
              } else {
                process.stdout.write(`${GREEN}.${RESET}`);
              }
            } else {
              failedTests++;
              if (tierStats[tNum]) tierStats[tNum].failed++;
              if (targetStats[targetKey]) targetStats[targetKey].failed++;
              failureDetails.push({ suite: suite.title, test: test.title, error, meta });
              if (options.verbose) {
                console.log(`  ${RED}✗${RESET} ${test.title} ${DIM}(${duration}ms)${RESET}`);
                console.log(`    ${RED}${error.message || error}${RESET}`);
              } else {
                process.stdout.write(`${RED}F${RESET}`);
              }

              if (options.bail) {
                console.log(`\n\n${RED}${BOLD}[BAIL] Stopping immediately on first test failure.${RESET}`);
                break;
              }
            }
          }
        }
      } finally {
        for (const aAll of suite.afterAllFns || []) {
          try {
            await aAll();
          } catch (e) {
            console.error('afterAll error:', e);
          }
        }
      }

      if (!options.verbose) {
        console.log();
      }

      if (options.bail && failedTests > 0) break;
    }
  } finally {
    await nextjsHarness.teardownRuntime();
  }

  const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);
  const modeStatus = nextjsHarness.getExecutionModeSummary();

  console.log(`\n${DIM}================================================================${RESET}`);
  console.log(`${BOLD}TEST RUN SUMMARY${RESET}`);
  console.log(`${DIM}================================================================${RESET}`);

  if (executedNextjs) {
    console.log(`  ${BOLD}Active Next.js/FastAPI Execution Modes:${RESET}`);
    console.log(`    - Live FastAPI       : ${modeStatus.liveFastApi ? `${GREEN}${modeStatus.apiLabel}${RESET}` : `${YELLOW}OFFLINE (${modeStatus.apiReason})${RESET}`}`);
    console.log(`    - Live Next.js       : ${modeStatus.liveNextjs ? `${GREEN}${modeStatus.uiLabel}${RESET}` : `${YELLOW}OFFLINE (${modeStatus.uiReason})${RESET}`}`);
    console.log(`    - Offline TS/AST/SQL : ${GREEN}ACTIVE (tsc --noEmit, ts.transpileModule, ts.createSourceFile, Python/SQL/R6 contracts)${RESET}`);
    if (!modeStatus.liveFastApi || !modeStatus.liveNextjs) {
      console.log(`    ${YELLOW}[OFFLINE_ONLY: Live FastAPI HTTP and/or Live Next.js SSR skipped — run with --live outside sandbox or with servers started via เปิดเว็บแบบใหม่.bat]${RESET}`);
    }
    console.log(`${DIM}----------------------------------------------------------------${RESET}`);
  }

  console.log(`  ${BOLD}By Target:${RESET}`);
  for (const [, ts] of Object.entries(targetStats)) {
    if (ts.total > 0) {
      const color = ts.failed === 0 ? GREEN : RED;
      console.log(`    ${ts.name.padEnd(44)} : ${color}${ts.passed}/${ts.total} passed${RESET} ${ts.failed > 0 ? `(${ts.failed} failed)` : ''}`);
    }
  }

  console.log(`${DIM}----------------------------------------------------------------${RESET}`);
  console.log(`  ${BOLD}By Tier:${RESET}`);
  for (const [, s] of Object.entries(tierStats)) {
    if (s.total > 0) {
      const color = s.failed === 0 ? GREEN : RED;
      console.log(`    ${s.name.padEnd(44)} : ${color}${s.passed}/${s.total} passed${RESET} ${s.failed > 0 ? `(${s.failed} failed)` : ''}`);
    }
  }

  console.log(`${DIM}----------------------------------------------------------------${RESET}`);
  console.log(`  Total Executed Tests : ${BOLD}${totalTests}${RESET}`);
  console.log(`  Passed Tests         : ${GREEN}${BOLD}${passedTests}${RESET}`);
  console.log(`  Failed Tests         : ${failedTests > 0 ? RED : GREEN}${BOLD}${failedTests}${RESET}`);
  if (skippedTests > 0) {
    console.log(`  Skipped (Filtered)   : ${YELLOW}${skippedTests}${RESET}`);
  }
  console.log(`  Duration             : ${totalDuration}s`);
  console.log(`${DIM}================================================================${RESET}`);

  if (failureDetails.length > 0) {
    console.log(`\n${RED}${BOLD}FAILED TESTS BREAKDOWN (${failureDetails.length}):${RESET}\n`);
    failureDetails.forEach((f, idx) => {
      console.log(`${RED}${BOLD}${idx + 1}) [${f.meta.feature || 'FEAT'}] ${f.suite} > ${f.test}${RESET}`);
      console.log(`   ${RED}Error: ${f.error.message || f.error}${RESET}`);
      if (f.error.actual !== undefined && f.error.expected !== undefined) {
        console.log(`   ${DIM}Actual:   ${JSON.stringify(f.error.actual)}${RESET}`);
        console.log(`   ${DIM}Expected: ${JSON.stringify(f.error.expected)}${RESET}`);
      }
      if (options.verbose && f.error.stack) {
        console.log(`   ${DIM}${f.error.stack.split('\n').slice(1, 4).join('\n   ')}${RESET}`);
      }
      console.log();
    });
  }

  if (structuralFailure) {
    console.log(`\n${RED}${BOLD}❌ STRUCTURAL SUITE INVARIANTS FAILED.${RESET}\n`);
    process.exit(1);
  } else if (failedTests === 0 && totalTests > 0) {
    console.log(`\n${GREEN}${BOLD}🎉 ALL ${totalTests} TESTS PASSED CLEANLY!${RESET}\n`);
    process.exit(0);
  } else if (totalTests === 0) {
    console.log(`\n${YELLOW}${BOLD}⚠ No tests matched the specified filter criteria.${RESET}\n`);
    process.exit(1);
  } else {
    console.log(`\n${RED}${BOLD}❌ ${failedTests} TEST(S) FAILED.${RESET}\n`);
    process.exit(1);
  }
}

run().catch(async (err) => {
  console.error('Fatal test runner error:', err);
  try {
    await nextjsHarness.teardownRuntime();
  } catch {
    // ignore teardown error
  }
  process.exit(1);
});
