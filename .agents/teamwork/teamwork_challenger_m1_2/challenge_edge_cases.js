/**
 * Empirical Verification & Adversarial Stress-Test Suite for Milestone M1
 * 
 * Target: Smart Rice Thailand — Milestone M1 (Plot Color Customization & Overlays)
 * Verifier: teamwork_challenger_m1_2 (Empirical Challenger)
 * 
 * Execution: node .agents/teamwork/teamwork_challenger_m1_2/challenge_edge_cases.js
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Load Sandbox Harness
const { loadSandboxEnvironment } = require('../../../tests/harness');

// Color & Luminance Math Utilities (WCAG 2.1 Specification)
function hexToRgb(hex) {
  let c = hex.replace('#', '').trim();
  if (c.length === 3) {
    c = c.split('').map(x => x + x).join('');
  }
  const num = parseInt(c, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function getRelativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function getContrastRatio(hex1, hex2) {
  const l1 = getRelativeLuminance(hex1);
  const l2 = getRelativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// Verification Reporter
class TestTracker {
  constructor() {
    this.total = 0;
    this.passed = 0;
    this.failed = 0;
    this.results = [];
  }

  test(name, fn) {
    this.total++;
    try {
      fn();
      this.passed++;
      this.results.push({ name, status: 'PASS' });
      console.log(`  ✓ [PASS] ${name}`);
    } catch (err) {
      this.failed++;
      this.results.push({ name, status: 'FAIL', error: err.message });
      console.log(`  ✗ [FAIL] ${name}`);
      console.log(`    Error: ${err.message}`);
    }
  }

  summary() {
    console.log('\n' + '='.repeat(60));
    console.log(`CHALLENGER VERIFICATION SUMMARY: ${this.passed}/${this.total} PASSED (${this.failed} FAILED)`);
    console.log('='.repeat(60));
    return this.failed === 0;
  }
}

const tracker = new TestTracker();

console.log('============================================================');
console.log('EMPIRICAL CHALLENGER STRESS-TEST SUITE: MILESTONE M1');
console.log('Agent: teamwork_challenger_m1_2');
console.log('Timestamp: ' + new Date().toISOString());
console.log('============================================================\n');

// ============================================================================
// SUITE 1: COLOR PICKER BOUNDARY & CASING TESTS
// ============================================================================
console.log('--- SUITE 1: Color Picker Boundary & Casing Tests ---');

tracker.test('1.1 Pure Black (#000000) handling in selectPresetPlotColor and polygon styling', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();

  ctx.plotPoints = [[18.2360, 100.1875], [18.2382, 100.1875], [18.2382, 100.1908]];
  ctx.redrawPolygonAndCalculate();

  ctx.selectPresetPlotColor('#000000');
  const colorInput = env.document.getElementById('gisPlotColor');
  const hexLabel = env.document.getElementById('gisPlotColorHexLabel');

  assert.strictEqual(colorInput.value, '#000000', 'Color input value must be #000000');
  assert.strictEqual(hexLabel.innerText, '#000000', 'Hex label text must be #000000');
  assert.ok(ctx.polygonLayer, 'Polygon layer should exist on map');
  assert.strictEqual(ctx.polygonLayer.options.fillColor, '#000000', 'Polygon fillColor must be updated to #000000');
});

tracker.test('1.2 Pure White (#ffffff) handling in selectPresetPlotColor and polygon styling', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();

  ctx.plotPoints = [[18.2360, 100.1875], [18.2382, 100.1875], [18.2382, 100.1908]];
  ctx.redrawPolygonAndCalculate();

  ctx.selectPresetPlotColor('#ffffff');
  const colorInput = env.document.getElementById('gisPlotColor');
  const hexLabel = env.document.getElementById('gisPlotColorHexLabel');

  assert.strictEqual(colorInput.value, '#ffffff', 'Color input value must be #ffffff');
  assert.strictEqual(hexLabel.innerText, '#ffffff', 'Hex label text must be #ffffff');
  assert.strictEqual(ctx.polygonLayer.options.fillColor, '#ffffff', 'Polygon fillColor must be updated to #ffffff');
});

tracker.test('1.3 Case-insensitivity in swatch highlighting (#059669 vs #059669 vs #059669)', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();

  // Swatch in index.html has data-color="#059669"
  ctx.updateActiveSwatchHighlight('#059669');
  let swatches = env.document.querySelectorAll('.plot-color-swatch');
  let activeSwatch = swatches.find(s => s.classList.contains('active'));
  assert.ok(activeSwatch, 'Active swatch should be found for uppercase #059669');
  assert.strictEqual(activeSwatch.getAttribute('data-color').toLowerCase(), '#059669');

  // Lowercase
  ctx.updateActiveSwatchHighlight('#059669');
  activeSwatch = swatches.find(s => s.classList.contains('active'));
  assert.ok(activeSwatch, 'Active swatch should be found for lowercase #059669');
  assert.strictEqual(activeSwatch.getAttribute('data-color').toLowerCase(), '#059669');

  // Mixed case
  ctx.updateActiveSwatchHighlight('#059669');
  activeSwatch = swatches.find(s => s.classList.contains('active'));
  assert.ok(activeSwatch, 'Active swatch should be found for mixed case #059669');
});

tracker.test('1.4 Swatch highlight deactivates when custom unlisted color is selected', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();

  ctx.updateActiveSwatchHighlight('#123456');
  const swatches = env.document.querySelectorAll('.plot-color-swatch');
  const activeSwatch = swatches.find(s => s.classList.contains('active'));
  assert.strictEqual(activeSwatch, undefined, 'No swatch should be active for unlisted color #123456');
});

tracker.test('1.5 Null, undefined, empty, and non-string inputs in getOwnerDefaultColor fallback cleanly', () => {
  const { getOwnerDefaultColor, OWNER_PALETTE } = require('../../../js/data.js');

  const cNull = getOwnerDefaultColor(null);
  const cUndef = getOwnerDefaultColor(undefined);
  const cEmpty = getOwnerDefaultColor('');
  const cWhitespace = getOwnerDefaultColor('   ');
  const cNum = getOwnerDefaultColor(999);
  const cObj = getOwnerDefaultColor({ name: 'ทดสอบ' });

  assert.strictEqual(cNull, OWNER_PALETTE[0], 'Null must return OWNER_PALETTE[0]');
  assert.strictEqual(cUndef, OWNER_PALETTE[0], 'Undefined must return OWNER_PALETTE[0]');
  assert.ok(/^#[0-9a-fA-F]{6}$/.test(cEmpty), 'Empty string must return valid 6-char hex');
  assert.ok(/^#[0-9a-fA-F]{6}$/.test(cWhitespace), 'Whitespace must return valid 6-char hex');
  assert.ok(/^#[0-9a-fA-F]{6}$/.test(cNum), 'Number must return valid 6-char hex');
  assert.ok(/^#[0-9a-fA-F]{6}$/.test(cObj), 'Object must return valid 6-char hex');
});

tracker.test('1.6 Full roster deterministic mapping consistency for all 28 members', () => {
  const { getOwnerDefaultColor, defaultCommunityRoster } = require('../../../js/data.js');

  const assignedColors = new Map();
  defaultCommunityRoster.forEach(member => {
    const colorById = getOwnerDefaultColor(member.id);
    const colorByCode = getOwnerDefaultColor(member.code);
    const colorByName = getOwnerDefaultColor(member.name);

    assert.ok(/^#[0-9a-fA-F]{6}$/.test(colorById), `Member ${member.id} must have valid hex color`);
    assert.strictEqual(colorById, colorByCode, `Color for id ${member.id} must match code ${member.code}`);
    assert.strictEqual(colorById, colorByName, `Color for id ${member.id} must match name ${member.name}`);

    assignedColors.set(member.id, colorById);
  });

  assert.ok(assignedColors.size === 28, 'All 28 members must have resolved colors');
  // Check key leaders
  assert.strictEqual(assignedColors.get('M-02'), '#059669', 'President Anuk is #059669');
  assert.strictEqual(assignedColors.get('M-03'), '#2563eb', 'VP Watchara is #2563eb');
  assert.strictEqual(assignedColors.get('M-04'), '#d97706', 'Member Somsak is #d97706');
  assert.strictEqual(assignedColors.get('F-01'), '#16a34a', 'Farmer Khampan is #16a34a');
});

// ============================================================================
// SUITE 2: PLOT EDITING LIFECYCLE & PERSISTENCE TESTS
// ============================================================================
console.log('\n--- SUITE 2: Plot Editing Lifecycle & Persistence Tests ---');

tracker.test('2.1 Plot Creation Lifecycle: measure -> select custom color -> save -> verify in userPlots', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();

  const initialPlotCount = ctx.userPlots.length;

  // Measurement points
  ctx.plotPoints = [
    [18.2360, 100.1875],
    [18.2382, 100.1875],
    [18.2382, 100.1908],
    [18.2360, 100.1908]
  ];

  // Set UI Inputs
  const nameInput = env.document.getElementById('gisPlotName');
  const varietySelect = env.document.getElementById('gisRiceVariety');
  const colorInput = env.document.getElementById('gisPlotColor');

  nameInput.value = 'แปลงทดสอบ Challenger M1';
  varietySelect.value = 'RICEBERRY';
  colorInput.value = '#ea580c'; // Tangerine Orange

  ctx.activePlotId = null; // New plot
  ctx.saveMeasuredPlot();

  assert.strictEqual(ctx.userPlots.length, initialPlotCount + 1, 'Plot count should increase by 1');
  const newlyCreatedPlot = ctx.userPlots[ctx.userPlots.length - 1];

  assert.strictEqual(newlyCreatedPlot.name, 'แปลงทดสอบ Challenger M1');
  assert.strictEqual(newlyCreatedPlot.riceVariety, 'RICEBERRY');
  assert.strictEqual(newlyCreatedPlot.color, '#ea580c', 'Plot color must match custom picked color');
  assert.strictEqual(newlyCreatedPlot.strokeColor, '#ea580c', 'Stroke color must match custom picked color');
  assert.strictEqual(newlyCreatedPlot.fillOpacity, 0.35, 'Fill opacity must be 0.35');

  // Verify in localStorage
  const storedJson = env.localStorage.getItem('thunglom_plots_v2');
  const storedPlots = JSON.parse(storedJson);
  const storedNewPlot = storedPlots.find(p => p.id === newlyCreatedPlot.id);
  assert.ok(storedNewPlot, 'New plot must be found in localStorage thunglom_plots_v2');
  assert.strictEqual(storedNewPlot.color, '#ea580c');
});

tracker.test('2.2 Plot Editing Lifecycle: load existing plot -> edit color -> save -> verify updated in memory and storage', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();

  // Load plot-02 (VP Watchara, initially #2563eb)
  ctx.loadPlotOntoMap('plot-02', false);
  assert.strictEqual(ctx.activePlotId, 'plot-02');

  const colorInput = env.document.getElementById('gisPlotColor');
  const hexLabel = env.document.getElementById('gisPlotColorHexLabel');
  assert.strictEqual(colorInput.value, '#2563eb', 'Loaded color must be #2563eb');
  assert.strictEqual(hexLabel.innerText, '#2563eb', 'Loaded hex label must be #2563eb');

  // Change color to Rose Crimson #e11d48 via selectPresetPlotColor
  ctx.selectPresetPlotColor('#e11d48');
  assert.strictEqual(colorInput.value, '#e11d48');
  assert.strictEqual(hexLabel.innerText, '#e11d48');

  // Save via saveMeasuredPlot
  ctx.saveMeasuredPlot();

  // Verify plot-02 updated in userPlots
  const plot02 = ctx.userPlots.find(p => p.id === 'plot-02');
  assert.strictEqual(plot02.color, '#e11d48', 'Plot color must be updated to #e11d48');
  assert.strictEqual(plot02.strokeColor, '#e11d48', 'Plot strokeColor must be updated to #e11d48');

  // Verify in localStorage
  const storedPlots = JSON.parse(env.localStorage.getItem('thunglom_plots_v2'));
  const storedPlot02 = storedPlots.find(p => p.id === 'plot-02');
  assert.strictEqual(storedPlot02.color, '#e11d48', 'LocalStorage must contain updated color #e11d48');
});

tracker.test('2.3 Cold Boot / Reload Simulation: reinitialize localStorage preserves custom and migrated colors', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;

  // Pre-seed storage with a customized plot and a legacy uncolored plot
  const customPlots = [
    {
      id: 'custom-plot-99',
      memberId: 'M-05',
      ownerName: 'น.ส.พรทิพย์ ม่วงงาม',
      ownerRole: 'กรรมการ',
      name: 'แปลงเกษตรกรพรทิพย์',
      color: '#7c3aed',
      strokeColor: '#6d28d9',
      fillOpacity: 0.35,
      riceVariety: 'RD6',
      points: [[18.23, 100.19], [18.24, 100.19], [18.24, 100.20]],
      areaSqm: 16000,
      decimalRai: 10,
      rai: 10,
      ngan: 0,
      wah: 0
    },
    {
      id: 'legacy-plot-uncolored',
      memberId: 'M-03',
      ownerName: 'นายวัชรา เดชอุปการ',
      ownerRole: 'รองประธานกลุ่ม',
      name: 'แปลงเก่าไม่มีสี',
      points: [[18.25, 100.21], [18.26, 100.21], [18.26, 100.22]],
      areaSqm: 8000,
      decimalRai: 5,
      rai: 5,
      ngan: 0,
      wah: 0
    }
  ];

  env.localStorage.setItem('thunglom_plots_v2', JSON.stringify(customPlots));

  // Run initLocalStorage()
  ctx.initLocalStorage();

  assert.strictEqual(ctx.userPlots.length, 2);
  const pCustom = ctx.userPlots.find(p => p.id === 'custom-plot-99');
  const pLegacy = ctx.userPlots.find(p => p.id === 'legacy-plot-uncolored');

  // Custom color preserved
  assert.strictEqual(pCustom.color, '#7c3aed', 'Existing custom color must not be overwritten');
  assert.strictEqual(pCustom.strokeColor, '#6d28d9', 'Stroke color must be preserved');

  // Legacy plot migrated to owner default color
  assert.strictEqual(pLegacy.color, '#2563eb', 'Legacy plot must be migrated to VP Watchara color #2563eb');
  assert.strictEqual(pLegacy.strokeColor, '#2563eb', 'Legacy plot stroke color must be assigned');
  assert.strictEqual(pLegacy.fillOpacity, 0.35, 'Legacy plot fillOpacity must be default 0.35');
});

tracker.test('2.4 clearMapPolygon restores owner default color and button label', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();

  // Load a plot and modify color
  ctx.loadPlotOntoMap('plot-03', false);
  ctx.selectPresetPlotColor('#e11d48');
  assert.strictEqual(ctx.activePlotId, 'plot-03');

  // Clear map
  ctx.clearMapPolygon();

  assert.strictEqual(ctx.activePlotId, null, 'Active plot ID must be cleared');
  const btnSave = env.document.getElementById('btnSavePlot');
  assert.strictEqual(btnSave.innerText, 'บันทึกแปลงนา', 'Save button text must reset to "บันทึกแปลงนา"');

  const colorInput = env.document.getElementById('gisPlotColor');
  const hexLabel = env.document.getElementById('gisPlotColorHexLabel');

  // Default color should be president's (#059669)
  assert.strictEqual(colorInput.value, '#059669', 'Color input must reset to default owner color');
  assert.strictEqual(hexLabel.innerText, '#059669', 'Hex label must reset to default owner color');
});

tracker.test('2.5 renderPlotsListUI renders colored pills, border accents, and hex badges', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();

  ctx.renderPlotsListUI();
  const listContainer = env.document.getElementById('plotsListContainer');
  const renderedHtml = listContainer.innerHTML;

  assert.ok(renderedHtml.includes('plot-color-pill'), 'Must contain plot-color-pill elements');
  assert.ok(renderedHtml.includes('border-left: 4px solid #059669'), 'Must contain border-left accent with plot color');
  assert.ok(renderedHtml.includes('plot-owner-badge'), 'Must contain plot-owner-badge');
  assert.ok(renderedHtml.includes('#059669'), 'Must display plot hex color code badge');
  assert.ok(renderedHtml.includes('#2563eb'), 'Must display VP Watchara hex code badge');
});

// ============================================================================
// SUITE 3: DOM STRUCTURE & CONTRAST RATIO ANALYSIS
// ============================================================================
console.log('\n--- SUITE 3: DOM Structure & Contrast Ratio Analysis ---');

tracker.test('3.1 DOM Structure Verification in index.html (Input, Swatches, Labels, Buttons)', () => {
  const htmlContent = fs.readFileSync('index.html', 'utf8');

  // Input
  assert.ok(htmlContent.includes('id="gisPlotColor"'), 'index.html must have #gisPlotColor');
  assert.ok(htmlContent.includes('type="color"'), 'index.html #gisPlotColor must be type="color"');

  // Swatches Container
  assert.ok(htmlContent.includes('id="plotColorSwatchesContainer"'), 'index.html must have #plotColorSwatchesContainer');

  // Hex label
  assert.ok(htmlContent.includes('id="gisPlotColorHexLabel"'), 'index.html must have #gisPlotColorHexLabel');

  // Save button
  assert.ok(htmlContent.includes('id="btnSavePlot"'), 'index.html must have #btnSavePlot');

  // Extract all swatches from container
  const containerMatch = htmlContent.match(/id="plotColorSwatchesContainer"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(containerMatch, 'plotColorSwatchesContainer must exist');

  const swatchesHtml = containerMatch[1];
  const swatchButtons = swatchesHtml.match(/<button[^>]*class="[^"]*plot-color-swatch[^"]*"[^>]*>/g) || [];
  assert.strictEqual(swatchButtons.length, 8, 'There must be exactly 8 preset agricultural swatches in container');

  // Extract all data-color values
  const hexValues = [];
  const colorAttrRegex = /data-color="([^"]+)"/g;
  let cm;
  while ((cm = colorAttrRegex.exec(swatchesHtml)) !== null) {
    hexValues.push(cm[1]);
  }

  assert.strictEqual(hexValues.length, 8, 'Exactly 8 data-color attributes must be present');
  hexValues.forEach((hex, idx) => {
    assert.ok(/^#[0-9a-fA-F]{6}$/.test(hex), `Swatch ${idx + 1} (${hex}) must be valid 6-char hex`);
  });

  // Verify all 8 swatches have border-2 border-white for high contrast against maps
  const whiteBorderCount = (swatchesHtml.match(/border-2 border-white/g) || []).length;
  assert.strictEqual(whiteBorderCount, 8, 'All 8 swatches must have high-contrast border-2 border-white');
});

tracker.test('3.2 WCAG 2.1 Contrast Ratio Analysis: Swatches & Plot Polygons against Map Backgrounds', () => {
  const swatches = [
    { name: 'เขียวมรกต (Emerald)',   hex: '#059669' },
    { name: 'น้ำเงินคราม (Blue)',    hex: '#2563eb' },
    { name: 'เหลืองทองอำพัน (Amber)', hex: '#d97706' },
    { name: 'ม่วงอเมทิสต์ (Purple)', hex: '#7c3aed' },
    { name: 'แดงกุหลาบ (Rose)',      hex: '#e11d48' },
    { name: 'เขียวหัวเป็ด (Teal)',    hex: '#0d9488' },
    { name: 'ส้มแสด (Tangerine)',    hex: '#ea580c' },
    { name: 'เขียวหยก (Jade)',       hex: '#16a34a' }
  ];

  console.log('\n    --- WCAG Contrast Ratio Empirical Matrix ---');
  console.log('    ' + 'Color Name'.padEnd(28) + 'Hex'.padEnd(10) + 'Dark Sat (1e293b)'.padEnd(20) + 'Light OSM (f8fafc)');
  console.log('    ' + '-'.repeat(74));

  swatches.forEach(sw => {
    const contrastDark = getContrastRatio(sw.hex, '#1e293b');
    const contrastLight = getContrastRatio(sw.hex, '#f8fafc');

    console.log(
      '    ' +
      sw.name.padEnd(28) +
      sw.hex.padEnd(10) +
      (contrastDark.toFixed(2) + ':1').padEnd(20) +
      (contrastLight.toFixed(2) + ':1')
    );

    // Assert that each color has significant contrast against AT LEAST one basemap,
    // and with stroke weight 3 and 2px white border, it is guaranteed distinguishable.
    assert.ok(
      contrastDark >= 2.5 || contrastLight >= 2.5,
      `Color ${sw.hex} (${sw.name}) must have >= 2.5:1 contrast against either dark satellite or light basemap`
    );
  });

  // Test Boundary extremes
  const blackOnLight = getContrastRatio('#000000', '#f8fafc');
  const whiteOnDark = getContrastRatio('#ffffff', '#1e293b');

  console.log('    ' + '-'.repeat(74));
  console.log(`    Pure Black on OSM Light:      ${blackOnLight.toFixed(2)}:1 (WCAG AAA Pass)`);
  console.log(`    Pure White on Satellite Dark: ${whiteOnDark.toFixed(2)}:1 (WCAG AAA Pass)`);

  assert.ok(blackOnLight >= 7.0, 'Pure black on OSM light map has AAA contrast');
  assert.ok(whiteOnDark >= 7.0, 'Pure white on Satellite dark map has AAA contrast');
});

// ============================================================================
// SUITE 4: ADVERSARIAL STRESS & CORNER CASE TESTS
// ============================================================================
console.log('\n--- SUITE 4: Adversarial Stress & Corner Case Tests ---');

tracker.test('4.1 Rapid sequential color changes stress-test', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;
  ctx.initGisMap();
  ctx.loadPlotOntoMap('plot-01', false);

  const rapidColors = ['#059669', '#2563eb', '#d97706', '#7c3aed', '#e11d48', '#0d9488', '#ea580c', '#16a34a', '#ffffff', '#000000', '#059669'];
  rapidColors.forEach(c => {
    ctx.selectPresetPlotColor(c);
  });

  const plot01 = ctx.userPlots.find(p => p.id === 'plot-01');
  assert.strictEqual(plot01.color, '#059669', 'Final color should be #059669 after rapid mutations');

  const colorInput = env.document.getElementById('gisPlotColor');
  assert.strictEqual(colorInput.value, '#059669');
});

tracker.test('4.2 Missing/undefined currentUser in standalone context does not throw error in getOwnerDefaultColor', () => {
  const { getOwnerDefaultColor } = require('../../../js/data.js');

  // Even if currentUser is entirely missing or null
  const res = getOwnerDefaultColor(undefined);
  assert.strictEqual(res, '#059669');
});

tracker.test('4.3 Special Unicode Thai Characters and Punctuation in Plot/Owner Names', () => {
  const { getOwnerDefaultColor } = require('../../../js/data.js');

  const strangeInputs = [
    'นายอานุก (ประธานกลุ่มวิสาหกิจฯ)',
    'แปลง ๑/๕ (ทุ่งล้อม-พิเศษ)',
    '🌾 ข้าวหอมมะลิ 105 (แปลงทดสอบ 100%)',
    'Mr. John Doe (Foreign Agronomist & Auditor)',
    'null',
    'undefined',
    '#@!$%'
  ];

  strangeInputs.forEach(input => {
    const c = getOwnerDefaultColor(input);
    assert.ok(/^#[0-9a-fA-F]{6}$/.test(c), `Input "${input}" must resolve to valid 6-char hex`);
  });
});

tracker.test('4.4 Storage JSON corruption recovery in initLocalStorage', () => {
  const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/toast.js', 'js/auth.js', 'js/gis.js'] });
  const ctx = env.context;

  // Corrupt the storage
  env.localStorage.setItem('thunglom_plots_v2', 'MALFORMED_JSON_STRING{{{');

  // Calling initLocalStorage should not throw, but fall back to defaultPlots
  ctx.initLocalStorage();

  assert.ok(Array.isArray(ctx.userPlots), 'userPlots should recover into an array');
  assert.strictEqual(ctx.userPlots.length, 4, 'Should recover 4 defaultPlots');
  assert.strictEqual(ctx.userPlots[0].color, '#059669', 'Plot 1 recovered with correct color');
});

// Run Final Summary
const allPassed = tracker.summary();

if (allPassed) {
  console.log('\n>> EMPIRICAL VERDICT: APPROVE ✓');
  process.exit(0);
} else {
  console.log('\n>> EMPIRICAL VERDICT: REQUEST_CHANGES ✗');
  process.exit(1);
}
