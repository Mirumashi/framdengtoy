#!/usr/bin/env node
/**
 * Automated E2E Test Suite Runner for Smart Rice Thailand
 * 
 * Usage:
 *   node tests/test-runner.js                 # Run all tests against current workspace
 *   node tests/test-runner.js --verify-suite  # Verify entire 150-test suite against contracts
 *   node tests/test-runner.js --tier 1        # Run only Tier 1 Feature Coverage tests
 *   node tests/test-runner.js --tier 2        # Run only Tier 2 Boundary tests
 *   node tests/test-runner.js --tier 3        # Run only Tier 3 Pairwise tests
 *   node tests/test-runner.js --tier 4        # Run only Tier 4 User Scenario tests
 *   node tests/test-runner.js --milestone M1  # Run Milestone M1 tests (F1, F2, F3)
 *   node tests/test-runner.js --feature F1    # Run tests for specific feature
 *   node tests/test-runner.js --verbose       # Show detailed assertion logs
 *   node tests/test-runner.js --bail          # Stop on first failure
 */

const path = require('path');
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

// Parse CLI flags
const args = process.argv.slice(2);
const options = {
  tier: null,
  milestone: null,
  feature: null,
  bail: false,
  verbose: false,
  verifySuite: false,
  help: false
};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--help' || arg === '-h') options.help = true;
  else if (arg === '--bail' || arg === '-b') options.bail = true;
  else if (arg === '--verbose' || arg === '-v') options.verbose = true;
  else if (arg === '--verify-suite' || arg === '--contract-check') options.verifySuite = true;
  else if (arg === '--tier' && args[i + 1]) { options.tier = parseInt(args[++i], 10); }
  else if (arg === '--milestone' && args[i + 1]) { options.milestone = args[++i].toUpperCase(); }
  else if (arg === '--feature' && args[i + 1]) { options.feature = args[++i].toUpperCase(); }
}

if (options.help) {
  console.log(`
${BOLD}Smart Rice Thailand — E2E Test Suite Runner${RESET}

${BOLD}Options:${RESET}
  --tier <1-4>          Run only tests in specified tier (1: Features, 2: Boundaries, 3: Pairwise, 4: Scenarios)
  --milestone <M1-M4>   Run tests matching specified milestone (e.g. M1, M2, M3, M4)
  --feature <F1-F13>    Run tests covering specific feature code (e.g. F1, F2, ...)
  --verify-suite        Run test suite with contract verification (validates all 150 test definitions)
  --bail                Stop test execution immediately upon first failure
  --verbose             Display individual test execution times and details
  --help                Show this help message

${BOLD}Examples:${RESET}
  node tests/test-runner.js
  node tests/test-runner.js --verify-suite
  node tests/test-runner.js --milestone M1
  node tests/test-runner.js --tier 1 --verbose
`);
  process.exit(0);
}

// Enable contract mode if --verify-suite is passed
if (options.verifySuite) {
  // Global flag for sandbox loader
  process.env.TEST_HARNESS_VERIFY_CONTRACTS = 'true';
}

// Load test suite modules
harness.resetRegistry();
require('./tier1-features');
require('./tier2-boundaries');
require('./tier3-pairwise');
require('./tier4-scenarios');

async function run() {
  const startTime = Date.now();
  console.log(`\n${BOLD}${CYAN}🌾 SMART RICE THAILAND — E2E TEST RUNNER${RESET}`);
  console.log(`${DIM}================================================================${RESET}`);
  if (options.verifySuite) {
    console.log(`${MAGENTA}${BOLD}ℹ Mode: Contract Verification (--verify-suite active)${RESET}`);
  }
  if (options.tier) console.log(`${BLUE}ℹ Filter: Tier ${options.tier}${RESET}`);
  if (options.milestone) console.log(`${BLUE}ℹ Filter: Milestone ${options.milestone}${RESET}`);
  if (options.feature) console.log(`${BLUE}ℹ Filter: Feature ${options.feature}${RESET}`);
  console.log();

  let totalTests = 0;
  let passedTests = 0;
  let failedTests = 0;
  let skippedTests = 0;
  const failureDetails = [];

  const tierStats = {
    1: { name: 'Tier 1: Feature Coverage (≥65)', total: 0, passed: 0, failed: 0 },
    2: { name: 'Tier 2: Boundary & Corner Cases (≥65)', total: 0, passed: 0, failed: 0 },
    3: { name: 'Tier 3: Pairwise Combinations (≥13)', total: 0, passed: 0, failed: 0 },
    4: { name: 'Tier 4: Real-World Scenarios (≥5)', total: 0, passed: 0, failed: 0 }
  };

  for (const suite of harness.registeredSuites) {
    let suiteHeaderPrinted = false;

    for (const test of suite.tests) {
      const meta = test.meta || {};
      const tNum = meta.tier || 1;

      // Filtering checks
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

      totalTests++;
      if (tierStats[tNum]) tierStats[tNum].total++;

      if (!suiteHeaderPrinted) {
        console.log(`${BOLD}${suite.title}${RESET}`);
        suiteHeaderPrinted = true;
      }

      // Execute beforeEach hooks
      for (const bFn of suite.beforeEachFns) {
        try { await bFn(); } catch (e) { console.error('beforeEach error:', e); }
      }

      const testStart = Date.now();
      let pass = true;
      let error = null;

      try {
        await test.fn();
      } catch (err) {
        pass = false;
        error = err;
      }

      // Execute afterEach hooks
      for (const aFn of suite.afterEachFns) {
        try { await aFn(); } catch (e) { console.error('afterEach error:', e); }
      }

      const duration = Date.now() - testStart;

      if (pass) {
        passedTests++;
        if (tierStats[tNum]) tierStats[tNum].passed++;
        if (options.verbose) {
          console.log(`  ${GREEN}✓${RESET} ${test.title} ${DIM}(${duration}ms)${RESET}`);
        } else {
          process.stdout.write(`${GREEN}.${RESET}`);
        }
      } else {
        failedTests++;
        if (tierStats[tNum]) tierStats[tNum].failed++;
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

    if (!options.verbose && suiteHeaderPrinted) {
      console.log();
    }

    if (options.bail && failedTests > 0) break;
  }

  const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log(`\n${DIM}================================================================${RESET}`);
  console.log(`${BOLD}TEST RUN SUMMARY${RESET}`);
  console.log(`${DIM}================================================================${RESET}`);

  for (const [tierNum, s] of Object.entries(tierStats)) {
    if (s.total > 0) {
      const color = s.failed === 0 ? GREEN : RED;
      console.log(`  ${s.name.padEnd(46)} : ${color}${s.passed}/${s.total} passed${RESET} ${s.failed > 0 ? `(${s.failed} failed)` : ''}`);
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

  // Print failure details if any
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

  if (failedTests === 0 && totalTests > 0) {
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

run().catch(err => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
