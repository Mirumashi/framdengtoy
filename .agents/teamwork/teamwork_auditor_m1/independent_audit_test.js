/**
 * Independent Forensic Audit Test Suite for Milestone M1
 * Author: teamwork_auditor_m1 (Forensic Integrity Auditor)
 * Mode: Demo Mode (ORIGINAL_REQUEST.md §8)
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const vm = require('vm');

const ROOT_DIR = path.resolve(__dirname, '../../..');

console.log('===============================================================');
console.log('STARTING INDEPENDENT FORENSIC AUDIT — MILESTONE M1');
console.log('===============================================================\n');

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;
const failures = [];

function check(name, fn) {
  totalChecks++;
  try {
    fn();
    passedChecks++;
    console.log(`[PASS] ${name}`);
  } catch (err) {
    failedChecks++;
    failures.push({ name, error: err.message, stack: err.stack });
    console.error(`[FAIL] ${name}: ${err.message}`);
  }
}

// -----------------------------------------------------------------------------
// CHECK 1: Anti-Cheat & Hardcoded Test Bypass Detection
// -----------------------------------------------------------------------------
console.log('\n--- PHASE 1: Anti-Cheat & Hardcode Static Analysis ---');

const m1Files = ['js/data.js', 'js/gis.js', 'index.html', 'css/styles.css'];

m1Files.forEach(file => {
  const fullPath = path.join(ROOT_DIR, file);
  const content = fs.readFileSync(fullPath, 'utf8');

  check(`Anti-Cheat Scan: ${file} contains no test-specific bypasses`, () => {
    const forbiddenPatterns = [
      /if\s*\(\s*testName/i,
      /if\s*\(\s*isTest/i,
      /if\s*\(\s*process\.env\.NODE_ENV\s*===/i,
      /__test__/i,
      /return\s+(true|false)\s*;\s*\/\/\s*for test/i,
      /\/\* bypass \*\//i
    ];
    forbiddenPatterns.forEach(pattern => {
      assert(!pattern.test(content), `Found suspicious test bypass pattern ${pattern} in ${file}`);
    });
  });

  check(`Facade Scan: ${file} does not contain empty facade stubs`, () => {
    // Check for functions whose entire body is just "return true;" or "return '#059669';"
    const emptyStubs = /function\s+([a-zA-Z0-9_$]+)\s*\([^)]*\)\s*\{\s*return\s+['"#0-9a-zA-Z]+;\s*\}/g;
    let match;
    while ((match = emptyStubs.exec(content)) !== null) {
      assert.fail(`Detected potential facade stub function: ${match[0]} in ${file}`);
    }
  });
});

// -----------------------------------------------------------------------------
// CHECK 2: External Code Copying Audit (Demo Mode)
// -----------------------------------------------------------------------------
console.log('\n--- PHASE 2: External Code Copying & Dependency Audit ---');

check('index.html only references permitted CDNs (Tailwind, Leaflet 1.9.4, Lucide)', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  const scriptSrcs = [];
  const srcRegex = /<script\s+[^>]*src=["']([^"']+)["']/g;
  let match;
  while ((match = srcRegex.exec(indexHtml)) !== null) {
    scriptSrcs.push(match[1]);
  }
  const allowedCdns = [
    'https://cdn.tailwindcss.com',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    'https://unpkg.com/lucide@latest'
  ];
  scriptSrcs.forEach(src => {
    if (src.startsWith('http://') || src.startsWith('https://')) {
      assert(allowedCdns.includes(src), `Unexpected external script dependency: ${src}`);
    }
  });
});

// -----------------------------------------------------------------------------
// CHECK 3: Data Logic Integrity (js/data.js)
// -----------------------------------------------------------------------------
console.log('\n--- PHASE 3: js/data.js Logic & Math Rigor ---');

const dataModule = require(path.join(ROOT_DIR, 'js/data.js'));

check('OWNER_PALETTE satisfies diversity constraints', () => {
  const palette = dataModule.OWNER_PALETTE;
  assert(Array.isArray(palette), 'OWNER_PALETTE must be an array');
  assert(palette.length >= 12, 'Must have at least 12 colors');
  const uniqueColors = new Set(palette.map(c => c.toLowerCase()));
  assert.strictEqual(uniqueColors.size, palette.length, 'All palette colors must be distinct');
});

check('getOwnerDefaultColor deterministic assignment & fallback distribution', () => {
  const rosterIds = ['M-01', 'M-02', 'M-03', 'M-04', 'M-05', 'M-06', 'M-07', 'M-08',
                     'F-01', 'F-02', 'F-03', 'F-04', 'F-05', 'F-06', 'F-07', 'F-08'];
  const colors = rosterIds.map(id => dataModule.getOwnerDefaultColor(id));
  
  // Verify deterministic repeatability
  rosterIds.forEach((id, idx) => {
    assert.strictEqual(dataModule.getOwnerDefaultColor(id), colors[idx], `Color for ${id} must be deterministic`);
  });

  // Verify diversity across roster
  const uniqueCount = new Set(colors).size;
  assert(uniqueCount >= 10, `Expected at least 10 unique colors across first 16 members, got ${uniqueCount}`);

  // Test hash fallback with adversarial inputs
  const weirdInputs = [
    '', '   ', '123', '🌾 ข้าวไรซ์เบอร์รี่', 'Special %^&* Characters',
    'A'.repeat(1000), 'ทดสอบเกษตรกร_999999'
  ];
  weirdInputs.forEach(input => {
    const col1 = dataModule.getOwnerDefaultColor(input);
    const col2 = dataModule.getOwnerDefaultColor(input);
    assert.strictEqual(col1, col2, `Hash fallback must be deterministic for input: "${input.substring(0, 20)}"`);
    assert(/^#[0-9a-fA-F]{6}$/.test(col1), `Color must be valid 6-char hex for input: "${input.substring(0, 20)}"`);
  });
});

check('defaultPlots initial data compliance', () => {
  const plots = dataModule.defaultPlots;
  assert(Array.isArray(plots) && plots.length >= 4, 'Must have at least 4 default plots');
  plots.forEach(plot => {
    assert(plot.id, 'Plot must have id');
    assert(plot.color && /^#[0-9a-fA-F]{6}$/.test(plot.color), `Plot ${plot.id} must have valid hex color`);
    assert(plot.strokeColor && /^#[0-9a-fA-F]{6}$/.test(plot.strokeColor), `Plot ${plot.id} must have valid strokeColor`);
    assert(typeof plot.fillOpacity === 'number' && plot.fillOpacity > 0 && plot.fillOpacity <= 1, `Plot ${plot.id} must have valid fillOpacity`);
    assert(plot.areaSqm > 0, `Plot ${plot.id} must have calculated area`);
  });
});

check('initLocalStorage non-destructive migration', () => {
  const legacyPlots = [
    { id: 'leg-01', memberId: 'M-02', ownerName: 'นายอานุก (ประธานกลุ่ม)', name: 'แปลง 1', points: [[18.2, 100.1], [18.2, 100.2], [18.1, 100.2]] },
    { id: 'leg-02', memberId: 'F-03', ownerName: 'นายประเสริฐ', name: 'แปลง 2', points: [[18.2, 100.1], [18.2, 100.2], [18.1, 100.2]] }
  ];
  const storageMap = {
    'thunglom_plots_v2': JSON.stringify(legacyPlots)
  };
  global.localStorage = {
    getItem: k => storageMap[k] || null,
    setItem: (k, v) => { storageMap[k] = v; }
  };
  
  dataModule.initLocalStorage();
  const migrated = JSON.parse(storageMap['thunglom_plots_v2']);
  assert.strictEqual(migrated.length, 2, 'Migration must preserve all plots');
  assert.strictEqual(migrated[0].color, '#059669', 'M-02 should migrate to emerald');
  assert(migrated[1].color, 'F-03 should have color assigned');
  assert(migrated[0].strokeColor, 'Stroke color should be set');
  assert.strictEqual(migrated[0].fillOpacity, 0.35, 'fillOpacity should default to 0.35');
});

// -----------------------------------------------------------------------------
// CHECK 4: GIS & DOM Runtime Simulation (js/gis.js)
// -----------------------------------------------------------------------------
console.log('\n--- PHASE 4: js/gis.js Runtime Behavioral Simulation ---');

const { loadSandboxEnvironment } = require(path.join(ROOT_DIR, 'tests/harness.js'));

check('Color picker synchronization and live polygon update', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initLocalStorage();
  ctx.initGisMap();

  // Load a plot onto the map
  ctx.loadPlotOntoMap('plot-01', false);

  assert.strictEqual(ctx.activePlotId, 'plot-01');
  const colorInput = env.document.getElementById('gisPlotColor');
  const hexLabel = env.document.getElementById('gisPlotColorHexLabel');
  assert.strictEqual(colorInput.value.toLowerCase(), '#059669');
  assert.strictEqual(hexLabel.innerText.toLowerCase(), '#059669');

  // Change color to Royal Blue via selectPresetPlotColor
  ctx.selectPresetPlotColor('#2563eb');

  assert.strictEqual(colorInput.value.toLowerCase(), '#2563eb');
  assert.strictEqual(hexLabel.innerText.toLowerCase(), '#2563eb');
  assert.strictEqual(ctx.polygonLayer.options.fillColor, '#2563eb');
  assert.strictEqual(ctx.polygonLayer.options.color, '#2563eb');

  // Verify memory update
  const updatedPlot = ctx.userPlots.find(p => p.id === 'plot-01');
  assert.strictEqual(updatedPlot.color, '#2563eb');
});

check('saveMeasuredPlot updates existing plot and saves new plot correctly', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initLocalStorage();

  // Test updating existing plot
  ctx.loadPlotOntoMap('plot-02', false);
  const colorInput = env.document.getElementById('gisPlotColor');
  colorInput.value = '#d97706';
  ctx.saveMeasuredPlot();

  const plot2 = ctx.userPlots.find(p => p.id === 'plot-02');
  assert.strictEqual(plot2.color, '#d97706', 'Plot 2 color should be updated to amber');

  // Test creating new plot
  ctx.clearMapPolygon();
  ctx.plotPoints = [
    [18.2300, 100.1900],
    [18.2320, 100.1900],
    [18.2320, 100.1930],
    [18.2300, 100.1930]
  ];
  colorInput.value = '#7c3aed'; // Purple
  const initialCount = ctx.userPlots.length;
  ctx.saveMeasuredPlot();

  assert.strictEqual(ctx.userPlots.length, initialCount + 1, 'New plot should be appended');
  const newPlot = ctx.userPlots[ctx.userPlots.length - 1];
  assert.strictEqual(newPlot.color, '#7c3aed', 'New plot must retain selected color');
  assert(newPlot.areaSqm > 0, 'New plot must compute valid area');
  assert.strictEqual(newPlot.fillOpacity, 0.35, 'New plot must have fillOpacity 0.35');
});

check('renderPlotsListUI outputs styled color elements', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initLocalStorage();
  ctx.renderPlotsListUI();

  const container = env.document.getElementById('plotsListContainer');
  assert(container, 'plotsListContainer must exist');
  assert(container.innerHTML.includes('plot-color-pill'), 'Must contain .plot-color-pill');
  assert(container.innerHTML.includes('border-left: 4px solid'), 'Must contain border-left color accent');
  assert(container.innerHTML.includes('plot-owner-badge'), 'Must contain .plot-owner-badge');
});

// -----------------------------------------------------------------------------
// CHECK 5: CSS Rules Verification (css/styles.css)
// -----------------------------------------------------------------------------
console.log('\n--- PHASE 5: CSS Stylesheet Integrity ---');

check('css/styles.css contains all required M1 visual classes', () => {
  const css = fs.readFileSync(path.join(ROOT_DIR, 'css/styles.css'), 'utf8');
  const requiredSelectors = [
    '#gisPlotColor',
    '#gisPlotColor::-webkit-color-swatch-wrapper',
    '#gisPlotColor::-webkit-color-swatch',
    '#gisPlotColor::-moz-color-swatch',
    '#gisPlotColor:focus',
    '.plot-color-swatch',
    '.plot-color-swatch:hover',
    '.plot-color-swatch.active',
    '.plot-card-item',
    '.plot-color-pill',
    '.plot-owner-badge'
  ];
  requiredSelectors.forEach(sel => {
    assert(css.includes(sel), `Missing CSS selector: ${sel}`);
  });
});

// -----------------------------------------------------------------------------
// CHECK 6: Worker Verification Script Audit (teamwork_worker_m1/verify_m1.js)
// -----------------------------------------------------------------------------
console.log('\n--- PHASE 6: Audit of Worker M1 Verification Script ---');

check('verify_m1.js performs genuine checks and does not mock out assertions', () => {
  const verifyScriptPath = path.join(ROOT_DIR, '.agents/teamwork/teamwork_worker_m1/verify_m1.js');
  assert(fs.existsSync(verifyScriptPath), 'verify_m1.js must exist');
  const scriptContent = fs.readFileSync(verifyScriptPath, 'utf8');

  // Verify that it uses assert module and actually tests properties
  assert(scriptContent.includes('const assert = require(\'assert\');'), 'Must require assert');
  assert(scriptContent.includes('data.OWNER_PALETTE'), 'Must test data.OWNER_PALETTE');
  assert(scriptContent.includes('data.getOwnerDefaultColor'), 'Must test data.getOwnerDefaultColor');
  assert(scriptContent.includes('data.defaultPlots'), 'Must test data.defaultPlots');
  assert(scriptContent.includes('data.initLocalStorage()'), 'Must test data.initLocalStorage');

  // Verify it contains no cheating return bypasses
  assert(!scriptContent.includes('return true; // cheat'), 'No cheating stubs in verify_m1.js');
  assert(!scriptContent.includes('process.exit(0) // early exit'), 'No premature exit');
});

// -----------------------------------------------------------------------------
// AUDIT SUMMARY
// -----------------------------------------------------------------------------
console.log('\n===============================================================');
console.log(`AUDIT RESULTS: ${passedChecks}/${totalChecks} CHECKS PASSED`);
if (failedChecks > 0) {
  console.log(`VERDICT: INTEGRITY VIOLATION (${failedChecks} failures)`);
  failures.forEach(f => console.error(` - ${f.name}: ${f.error}`));
} else {
  console.log('VERDICT: CLEAN — NO INTEGRITY VIOLATIONS DETECTED');
}
console.log('===============================================================\n');

if (failedChecks > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
