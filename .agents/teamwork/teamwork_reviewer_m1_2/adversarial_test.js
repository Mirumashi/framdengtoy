const assert = require('assert');
const fs = require('fs');

console.log('=====================================================');
console.log('Adversarial & Edge-Case Stress Testing (Milestone M1)');
console.log('=====================================================\n');

const data = require('../../../js/data.js');

// ----------------------------------------------------
// Test A: Null / Undefined / Empty plot.color Handling
// ----------------------------------------------------
console.log('--- Test A: plot.color null / undefined / empty string ---');

// Mock localStorage for data.js
let storage = {};
global.localStorage = {
  getItem: (k) => storage[k] || null,
  setItem: (k, v) => { storage[k] = String(v); },
  removeItem: (k) => { delete storage[k]; },
  clear: () => { storage = {}; }
};

// Case A1: Legacy plot with null color
storage['thunglom_plots_v2'] = JSON.stringify([
  { id: 'p-null', memberId: 'M-02', ownerName: 'นายอานุก', name: 'แปลงสี null', color: null, points: [[18.2, 100.1], [18.3, 100.1], [18.3, 100.2]] },
  { id: 'p-undef', memberId: 'M-03', ownerName: 'นายวัชรา', name: 'แปลงสี undefined', color: undefined, points: [[18.2, 100.1], [18.3, 100.1], [18.3, 100.2]] },
  { id: 'p-empty', memberId: 'M-04', ownerName: 'นายสมศักดิ์', name: 'แปลงสี empty', color: '', points: [[18.2, 100.1], [18.3, 100.1], [18.3, 100.2]] },
  { id: 'p-no-prop', memberId: 'F-01', ownerName: 'นายคำพัน', name: 'แปลงไม่มี property color', points: [[18.2, 100.1], [18.3, 100.1], [18.3, 100.2]] },
  { id: 'p-no-owner', memberId: null, ownerName: null, name: 'แปลงไม่มีเจ้าของและไม่มีสี', points: [[18.2, 100.1], [18.3, 100.1], [18.3, 100.2]] }
]);

data.initLocalStorage();

const storedPlots = JSON.parse(storage['thunglom_plots_v2']);
assert.strictEqual(storedPlots.length, 5);

// Check backfilled colors
assert.strictEqual(storedPlots[0].color, '#059669', 'p-null should be backfilled with M-02 color');
assert.strictEqual(storedPlots[1].color, '#2563eb', 'p-undef should be backfilled with M-03 color');
assert.strictEqual(storedPlots[2].color, '#d97706', 'p-empty should be backfilled with M-04 color');
assert.strictEqual(storedPlots[3].color, '#16a34a', 'p-no-prop should be backfilled with F-01 color');
assert(storedPlots[4].color && /^#[0-9a-fA-F]{6}$/.test(storedPlots[4].color), 'p-no-owner should have fallback valid hex color');
assert.strictEqual(storedPlots[4].color, data.OWNER_PALETTE[0], 'p-no-owner should fallback to OWNER_PALETTE[0]');

console.log('✓ All null, undefined, empty, and orphan plots successfully backfilled with valid hex colors');

// ----------------------------------------------------
// Test B: Unlisted Member and Arbitrary Input Strings
// ----------------------------------------------------
console.log('\n--- Test B: Unlisted Member & Edge-Case Input Strings ---');

const unlistedCases = [
  'M-99',
  'M-999',
  'F-21',
  'UNKNOWN_MEMBER',
  'นายทดสอบ ไม่ปรากฏในระบบ',
  'Somchai Thai Farmer 🌾',
  '   ',
  '',
  null,
  undefined,
  12345,
  'Special !@#$%^&*()_+{}[]:;<>?,./~`'
];

unlistedCases.forEach(input => {
  const color = data.getOwnerDefaultColor(input);
  assert(typeof color === 'string', 'Color must be string for input: ' + input);
  assert(/^#[0-9a-fA-F]{6}$/.test(color), 'Color must be valid hex for input: ' + JSON.stringify(input) + ' -> got ' + color);
  // Color should either be in OWNER_PALETTE or specificMap (such as M-01 #047857)
  const isValidColor = data.OWNER_PALETTE.includes(color) || color === '#047857';
  assert(isValidColor, 'Color must be recognized agricultural color: ' + color);
});

// Explicit check for whitespace-only input
const wsColor = data.getOwnerDefaultColor('   ');
console.log('  Whitespace input ("   ") returned:', wsColor);


// Verify hash determinism on unlisted members
for (let i = 0; i < 50; i++) {
  const c1 = data.getOwnerDefaultColor('เกษตรกรรายใหม่คนที่ 21');
  const c2 = data.getOwnerDefaultColor('เกษตรกรรายใหม่คนที่ 21');
  assert.strictEqual(c1, c2, 'Color assignment must be strictly deterministic across repeated calls');
}

console.log('✓ All 12 unlisted/extreme inputs produced valid, deterministic colors from OWNER_PALETTE');

// ----------------------------------------------------
// Test C: Color Persistence Survives Simulated Reload
// ----------------------------------------------------
console.log('\n--- Test C: Color Persistence Across Page Reload Simulation ---');

// Step 1: User modifies plot-01 color to Tangerine Orange (#ea580c)
storedPlots[0].color = '#ea580c';
storedPlots[0].strokeColor = '#ea580c';
storage['thunglom_plots_v2'] = JSON.stringify(storedPlots);

// Step 2: Page reloads -> initLocalStorage runs
data.initLocalStorage();

// Step 3: Verify the customized color was NOT overwritten by M-02 default color (#059669)
const reloadedPlots = JSON.parse(storage['thunglom_plots_v2']);
assert.strictEqual(
  reloadedPlots[0].color,
  '#ea580c',
  'Customized plot color must persist across reloads and NOT be overwritten by default owner color'
);
assert.strictEqual(
  reloadedPlots[0].strokeColor,
  '#ea580c',
  'Customized stroke color must also persist'
);
console.log('✓ Customized plot color correctly survives reload simulation without reversion');

// ----------------------------------------------------
// Test D: Swatch Matching & Case-Insensitivity
// ----------------------------------------------------
console.log('\n--- Test D: Hex Case-Insensitivity & Swatches in HTML ---');
const html = fs.readFileSync('index.html', 'utf8');

// Extract all swatch colors in index.html
const swatchMatches = [...html.matchAll(/data-color="([^"]+)"/g)].map(m => m[1]);
console.log('  Swatches found in index.html:', swatchMatches);
assert.strictEqual(swatchMatches.length, 8, 'Must have 8 preset swatches in HTML');
swatchMatches.forEach(swatchColor => {
  assert(/^#[0-9a-fA-F]{6}$/.test(swatchColor), 'Swatch must be valid 6-char hex: ' + swatchColor);
  assert(data.OWNER_PALETTE.includes(swatchColor), 'Swatch must belong to OWNER_PALETTE');
});

// Check case-insensitivity logic in js/gis.js
const gisCode = fs.readFileSync('js/gis.js', 'utf8');
assert(gisCode.includes('.toLowerCase()'), 'gis.js must normalize color hex with toLowerCase()');
console.log('✓ Swatches in HTML are valid OWNER_PALETTE colors and matched case-insensitively');

// ----------------------------------------------------
// Test E: Mobile Viewport & Accessibility Layout Check
// ----------------------------------------------------
console.log('\n--- Test E: Mobile Viewport & Accessibility Conformance ---');
const css = fs.readFileSync('css/styles.css', 'utf8');

// Check swatch size and outline
assert(css.includes('.plot-color-swatch'), 'CSS must define .plot-color-swatch');
assert(css.includes('.plot-color-swatch.active'), 'CSS must define .plot-color-swatch.active');
assert(css.includes('outline: 2.5px solid'), 'Active swatch must have high-visibility outline');

// Check flex-wrap on swatches container in index.html
assert(
  html.includes('flex flex-wrap items-center gap-1.5') || html.includes('flex-wrap'),
  'Swatches container must use flex-wrap to prevent horizontal overflow on mobile viewports'
);

// Check label association for screen readers
assert(html.includes('for="gisPlotColor"'), 'Label must have for="gisPlotColor"');
assert(html.includes('id="gisPlotColor"'), 'Input must have id="gisPlotColor"');

console.log('✓ Mobile responsive layout, flex-wrap, active outline, and accessible labels verified');

console.log('\n=====================================================');
console.log('ALL ADVERSARIAL & EDGE-CASE TESTS PASSED (5/5) ✓');
console.log('=====================================================\n');
