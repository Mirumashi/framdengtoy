/**
 * Adversarial Stress Test Suite for Milestone M1
 * Author: teamwork_auditor_m1 (Critic / Specialist / Auditor)
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '../../..');
const { loadSandboxEnvironment } = require(path.join(ROOT_DIR, 'tests/harness.js'));
const dataModule = require(path.join(ROOT_DIR, 'js/data.js'));

console.log('===============================================================');
console.log('ADVERSARIAL STRESS TESTING — MILESTONE M1');
console.log('===============================================================\n');

let stressPassed = 0;
let stressFailed = 0;

function stress(name, fn) {
  try {
    fn();
    stressPassed++;
    console.log(`[STRESS PASS] ${name}`);
  } catch (err) {
    stressFailed++;
    console.error(`[STRESS FAIL] ${name}: ${err.message}`);
  }
}

// 1. Boundary & Malformed Inputs to getOwnerDefaultColor
stress('getOwnerDefaultColor handles extreme inputs safely', () => {
  const extremeInputs = [
    null, undefined, 0, false, true, {}, [], () => {},
    NaN, Infinity, -Infinity,
    Symbol('foo'),
    '   \t\n\r   ',
    '#059669',
    '<script>alert(1)</script>',
    'DROP TABLE plots;',
    '🌱'.repeat(500)
  ];
  extremeInputs.forEach(input => {
    let result;
    assert.doesNotThrow(() => {
      result = dataModule.getOwnerDefaultColor(input);
    }, `Failed on input: ${String(input)}`);
    assert(/^#[0-9a-fA-F]{6}$/.test(result), `Result must be valid hex: got ${result}`);
  });
});

// 2. Corrupted LocalStorage Recovery
stress('initLocalStorage survives corrupted JSON in thunglom_plots_v2', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] });
  const ctx = env.context;
  env.localStorage.setItem('thunglom_plots_v2', '{ corrupt json !!!');
  
  assert.doesNotThrow(() => {
    ctx.initLocalStorage();
  });
  assert(Array.isArray(ctx.userPlots), 'userPlots must fall back to defaultPlots array');
  assert(ctx.userPlots.length >= 4, 'Must have at least 4 plots from default');
});

// 3. Degenerate and Boundary Polygon Geometries
stress('redrawPolygonAndCalculate handles 0, 1, 2 points gracefully', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initLocalStorage();
  ctx.initGisMap();

  // 0 points
  ctx.plotPoints = [];
  assert.doesNotThrow(() => ctx.redrawPolygonAndCalculate());
  assert.strictEqual(ctx.polygonLayer, null);

  // 1 point
  ctx.plotPoints = [[18.2, 100.1]];
  assert.doesNotThrow(() => ctx.redrawPolygonAndCalculate());
  assert.strictEqual(ctx.polygonLayer, null);

  // 2 points (polyline guide mode)
  ctx.plotPoints = [[18.2, 100.1], [18.3, 100.2]];
  assert.doesNotThrow(() => ctx.redrawPolygonAndCalculate());
  assert.strictEqual(ctx.polygonLayer, null);
  assert.notStrictEqual(ctx.polylineLayer, null);

  // 3 collinear points
  ctx.plotPoints = [[18.2, 100.1], [18.2, 100.2], [18.2, 100.3]];
  assert.doesNotThrow(() => ctx.redrawPolygonAndCalculate());
  assert.notStrictEqual(ctx.polygonLayer, null);
});

// 4. Multiple clearMapPolygon idempotency
stress('clearMapPolygon is idempotent and resets picker and swatches', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initLocalStorage();
  ctx.initGisMap();

  assert.doesNotThrow(() => {
    ctx.clearMapPolygon();
    ctx.clearMapPolygon();
    ctx.clearMapPolygon();
  });
  assert.strictEqual(ctx.activePlotId, null);
  assert.strictEqual(ctx.plotPoints.length, 0);
  assert.strictEqual(ctx.polygonLayer, null);
});

// 5. Rapid color changes and case insensitivity
stress('selectPresetPlotColor handles uppercase, lowercase, and rapid switching', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initLocalStorage();
  ctx.initGisMap();

  ctx.loadPlotOntoMap('plot-01', false);

  const colors = ['#2563EB', '#d97706', '#E11D48', '#059669'];
  colors.forEach(c => {
    ctx.selectPresetPlotColor(c);
    const activePlot = ctx.userPlots.find(p => p.id === 'plot-01');
    assert.strictEqual(activePlot.color, c);
    assert.strictEqual(ctx.polygonLayer.options.fillColor, c);
  });
});

console.log('\n===============================================================');
console.log(`STRESS RESULTS: ${stressPassed}/${stressPassed + stressFailed} PASSED`);
console.log('===============================================================\n');

if (stressFailed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
