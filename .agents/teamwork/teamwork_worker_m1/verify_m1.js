const fs = require('fs');
const assert = require('assert');

console.log('========================================');
console.log('Running Milestone M1 Verification Suite');
console.log('========================================\n');

// 1. Test data.js
const data = require('../../../js/data.js');

console.log('--- Test 1: Agricultural Palette & Owner Color Mapper ---');
assert(Array.isArray(data.OWNER_PALETTE), 'OWNER_PALETTE must be an array');
assert(data.OWNER_PALETTE.length >= 12 && data.OWNER_PALETTE.length <= 20, 'OWNER_PALETTE length should be between 12 and 20');
data.OWNER_PALETTE.forEach(c => assert(/^#[0-9a-fA-F]{6}$/.test(c), 'Invalid hex color: ' + c));
console.log('✓ OWNER_PALETTE contains ' + data.OWNER_PALETTE.length + ' valid hex colors');

console.log('\n--- Test 2: getOwnerDefaultColor ---');
const colorAnuk = data.getOwnerDefaultColor('M-02');
const colorWatchara = data.getOwnerDefaultColor('M-03');
const colorSomsak = data.getOwnerDefaultColor('M-04');
const colorKhampan = data.getOwnerDefaultColor('F-01');

assert.strictEqual(colorAnuk, '#059669', 'President Anuk should be Emerald #059669');
assert.strictEqual(colorWatchara, '#2563eb', 'VP Watchara should be Royal Blue #2563eb');
assert.strictEqual(colorSomsak, '#d97706', 'Member Somsak should be Amber #d97706');
assert.strictEqual(colorKhampan, '#16a34a', 'Farmer Khampan should be Jade #16a34a');
assert(colorAnuk !== colorWatchara && colorWatchara !== colorSomsak && colorSomsak !== colorKhampan, 'Colors must be distinct across owners');

// Test name fallback
assert.strictEqual(data.getOwnerDefaultColor('นายอานุก (ประธานกลุ่ม)'), '#059669');
assert.strictEqual(data.getOwnerDefaultColor('นายวัชรา เดชอุปการ (รองประธาน)'), '#2563eb');

// Test random unknown name deterministic hash
const randomColor1 = data.getOwnerDefaultColor('เกษตรกรทดสอบ');
const randomColor2 = data.getOwnerDefaultColor('เกษตรกรทดสอบ');
assert.strictEqual(randomColor1, randomColor2, 'Deterministic hashing must produce stable colors');
assert(/^#[0-9a-fA-F]{6}$/.test(randomColor1), 'Must produce valid hex');
console.log('✓ getOwnerDefaultColor deterministic assignment verified');

console.log('\n--- Test 3: defaultPlots Properties ---');
assert(Array.isArray(data.defaultPlots) && data.defaultPlots.length >= 4);
data.defaultPlots.forEach((plot) => {
  assert(plot.color, 'Plot ' + plot.id + ' must have color');
  assert(plot.strokeColor, 'Plot ' + plot.id + ' must have strokeColor');
  assert(plot.fillOpacity !== undefined, 'Plot ' + plot.id + ' must have fillOpacity');
  assert(/^#[0-9a-fA-F]{6}$/.test(plot.color), 'Plot ' + plot.id + ' color must be valid hex');
  console.log('  Plot ' + plot.id + ' (' + plot.ownerName + ') -> color: ' + plot.color + ', stroke: ' + plot.strokeColor);
});
console.log('✓ All defaultPlots have color, strokeColor, fillOpacity');

console.log('\n--- Test 4: Backward-Compatible Migration in initLocalStorage ---');
const mockStorage = {
  'thunglom_plots_v2': JSON.stringify([
    { id: 'old-plot-1', memberId: 'M-02', ownerName: 'นายอานุก (ประธานกลุ่ม)', name: 'แปลงเก่าไม่มีสี', points: [[18.2, 100.1], [18.3, 100.1], [18.3, 100.2]] },
    { id: 'old-plot-2', memberId: 'M-03', ownerName: 'นายวัชรา', name: 'แปลงเก่า 2', points: [[18.2, 100.1], [18.3, 100.1], [18.3, 100.2]] }
  ])
};
global.localStorage = {
  getItem: (k) => mockStorage[k] || null,
  setItem: (k, v) => { mockStorage[k] = v; }
};

data.initLocalStorage();
const migratedPlots = JSON.parse(mockStorage['thunglom_plots_v2']);
assert.strictEqual(migratedPlots[0].color, '#059669', 'Old plot 1 should be migrated to owner color');
assert.strictEqual(migratedPlots[1].color, '#2563eb', 'Old plot 2 should be migrated to owner color');
assert(migratedPlots[0].strokeColor, 'Migrated plot should have strokeColor');
assert(migratedPlots[0].fillOpacity !== undefined, 'Migrated plot should have fillOpacity');
console.log('✓ Migration successfully assigned colors to legacy plots');

console.log('\n--- Test 5: Verify HTML Elements in index.html ---');
const htmlContent = fs.readFileSync('index.html', 'utf8');
assert(htmlContent.includes('id="gisPlotColor"'), 'index.html must have #gisPlotColor');
assert(htmlContent.includes('id="plotColorSwatchesContainer"'), 'index.html must have #plotColorSwatchesContainer');
assert(htmlContent.includes('id="gisPlotColorHexLabel"'), 'index.html must have #gisPlotColorHexLabel');
assert(htmlContent.includes('plot-color-swatch'), 'index.html must have .plot-color-swatch');
assert(htmlContent.includes('selectPresetPlotColor'), 'index.html must have selectPresetPlotColor');
assert(htmlContent.includes('onPlotColorPickerChange'), 'index.html must have onPlotColorPickerChange');
console.log('✓ index.html controls verified');

console.log('\n--- Test 6: Verify CSS Rules in css/styles.css ---');
const cssContent = fs.readFileSync('css/styles.css', 'utf8');
assert(cssContent.includes('#gisPlotColor'), 'css must style #gisPlotColor');
assert(cssContent.includes('.plot-color-swatch'), 'css must style .plot-color-swatch');
assert(cssContent.includes('.plot-color-swatch.active'), 'css must style active swatch');
assert(cssContent.includes('.plot-card-item'), 'css must style .plot-card-item');
assert(cssContent.includes('.plot-color-pill'), 'css must style .plot-color-pill');
assert(cssContent.includes('.plot-owner-badge'), 'css must style .plot-owner-badge');
console.log('✓ css/styles.css styling rules verified');

console.log('\n--- Test 7: Verify js/gis.js Color Handling ---');
const gisContent = fs.readFileSync('js/gis.js', 'utf8');
assert(gisContent.includes('selectPresetPlotColor'), 'gis.js must have selectPresetPlotColor');
assert(gisContent.includes('onPlotColorPickerChange'), 'gis.js must have onPlotColorPickerChange');
assert(gisContent.includes('updateActiveSwatchHighlight'), 'gis.js must have updateActiveSwatchHighlight');
assert(gisContent.includes('plot-color-pill'), 'gis.js must render plot-color-pill');
assert(gisContent.includes('border-left: 4px solid ${plotColor}'), 'gis.js must render color border-left accent');
assert(gisContent.includes('gisPlotColor'), 'gis.js must reference gisPlotColor');
console.log('✓ js/gis.js color handling verified');

console.log('\n========================================');
console.log('ALL VERIFICATION TESTS PASSED (7/7) ✓');
console.log('========================================\n');
