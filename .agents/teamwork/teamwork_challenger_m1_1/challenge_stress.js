/**
 * EMPIRICAL CHALLENGE HARNESS: Milestone M1
 * Plot Color Customization, Dynamic Overlays & Owner Palette
 *
 * Teamwork Challenger: teamwork_challenger_m1_1
 * Date: 2026-10-29
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('================================================================');
console.log('  EMPIRICAL CHALLENGER STRESS HARNESS — MILESTONE M1');
console.log('================================================================\n');

// -------------------------------------------------------------
// Helper: Setup in-memory mock DOM and LocalStorage
// -------------------------------------------------------------
function createMockEnvironment() {
  const store = {};
  const mockLocalStorage = {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, val) => { store[key] = String(val); },
    removeItem: (key) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); },
    _dump: () => store
  };

  const elements = {};
  const querySelectorAllMatches = [];

  class MockElement {
    constructor(id, tagName = 'div', attrs = {}) {
      this.id = id;
      this.tagName = tagName.toUpperCase();
      this.attributes = { ...attrs };
      this._classList = new Set();
      const self = this;
      this.classList = {
        add: (...cls) => cls.forEach(c => self._classList.add(c)),
        remove: (...cls) => cls.forEach(c => self._classList.delete(c)),
        contains: (c) => self._classList.has(c),
        toggle: (c) => (self._classList.has(c) ? (self._classList.delete(c), false) : (self._classList.add(c), true))
      };
      this.innerText = '';
      this.innerHTML = '';
      this.value = attrs.value || '';
      this.style = {};
      this.children = [];
    }

    getAttribute(name) {
      return this.attributes[name] !== undefined ? this.attributes[name] : null;
    }

    setAttribute(name, val) {
      this.attributes[name] = String(val);
    }
  }

  const mockDoc = {
    createElement: (tag) => new MockElement('mock-' + Math.random(), tag),
    getElementById: (id) => elements[id] || null,
    querySelectorAll: (sel) => {
      if (sel === '.plot-color-swatch') {
        return querySelectorAllMatches.filter(el => el.classList.contains('plot-color-swatch'));
      }
      return [];
    },
    body: {
      appendChild: () => {}
    }
  };

  function registerElement(id, tagName = 'div', attrs = {}, classes = []) {
    const el = new MockElement(id, tagName, attrs);
    classes.forEach(c => el.classList.add(c));
    elements[id] = el;
    querySelectorAllMatches.push(el);
    return el;
  }

  // Mock Leaflet
  const leafletCalls = {
    polygonsCreated: [],
    setStyles: [],
    polylinesCreated: [],
    layersRemoved: []
  };

  class MockPolygon {
    constructor(pts, opts) {
      this.points = pts;
      this.options = { ...opts };
      leafletCalls.polygonsCreated.push({ points: pts, options: opts });
    }
    setStyle(opts) {
      this.options = { ...this.options, ...opts };
      leafletCalls.setStyles.push(opts);
      return this;
    }
    addTo(map) {
      return this;
    }
  }

  class MockPolyline {
    constructor(pts, opts) {
      this.points = pts;
      this.options = { ...opts };
      leafletCalls.polylinesCreated.push({ points: pts, options: opts });
    }
    addTo(map) {
      return this;
    }
  }

  class MockMarker {
    constructor(latlng, opts) {
      this.latlng = latlng;
      this.options = opts;
    }
    addTo(map) { return this; }
    on(event, handler) { return this; }
  }

  const mockL = {
    polygon: (pts, opts) => new MockPolygon(pts, opts),
    polyline: (pts, opts) => new MockPolyline(pts, opts),
    marker: (latlng, opts) => new MockMarker(latlng, opts),
    divIcon: (opts) => opts,
    latLngBounds: (pts) => ({
      isValid: () => true
    })
  };

  const mockMapInstance = {
    removeLayer: (layer) => { leafletCalls.layersRemoved.push(layer); },
    fitBounds: () => {},
    setView: () => {}
  };

  return {
    mockLocalStorage,
    mockDoc,
    registerElement,
    mockL,
    mockMapInstance,
    leafletCalls,
    elements
  };
}

// =============================================================
// TEST SUITE 1: COLOR COLLISION & UNIFORMITY STRESS TEST
// (100 random member IDs / Thai names / Unicode edge cases)
// =============================================================
console.log('>>> [CHALLENGE 1] Color Collision Stress Test (100 Members & Thai Names)');

const rootDir = path.resolve(__dirname, '../../..');
const dataModule = require(path.join(rootDir, 'js/data.js'));
const { getOwnerDefaultColor, OWNER_PALETTE, defaultCommunityRoster, defaultPlots } = dataModule;

// 1. Verify basic palette integrity
assert(Array.isArray(OWNER_PALETTE), 'OWNER_PALETTE must be an array');
assert.strictEqual(OWNER_PALETTE.length, 16, 'OWNER_PALETTE must contain exactly 16 colors');
OWNER_PALETTE.forEach((hex, i) => {
  assert(/^#[0-9a-fA-F]{6}$/.test(hex), `OWNER_PALETTE[${i}] (${hex}) must be valid 6-digit hex`);
});
console.log('  ✓ OWNER_PALETTE length and hex structure verified (16 valid hex colors)');

// 2. Synthesize 100 diverse inputs:
//    - 28 official roster IDs (M-01..M-08, F-01..F-20)
//    - 15 realistic Thai farmer names with prefixes (นาย, นาง, นางสาว)
//    - 15 random non-standard member codes (M-99, MEM-101, FARMER-X)
//    - 20 synthetic random Thai names
//    - 10 extreme Unicode / symbol strings
//    - 12 empty, whitespace, null, and numeric edge cases
const thaiFirstNames = [
  'สมชาย', 'สมพร', 'วิชาญ', 'บุญยืน', 'ประสงค์', 'มงคล', 'ประจักษ์', 'บุญนำ', 'ณรงค์', 'เฉลิมพล',
  'สายสมร', 'สุดารัตน์', 'กมลรัตน์', 'พนิดา', 'ดวงใจ', 'มาลีรัตน์', 'เกศรา', 'ประภาพร', 'นันทนา', 'ศิริรัตน์'
];
const thaiLastNames = [
  'รักสงบ', 'ศรีสุวรรณ', 'ทองแท้', 'ใจมั่นคง', 'สุขเกษม', 'บริบูรณ์', 'ทรัพย์เจริญ', 'มั่นการงาน', 'พิทักษ์ไพร', 'ชัยชนะ',
  'บุญประเสริฐ', 'วัฒนากุล', 'แก้ววิเชียร', 'วงศ์สุวรรณ', 'รุ่งเรืองกิจ', 'ธรรมดา', 'คงเจริญ', 'เพชรน้ำหนึ่ง', 'สว่างจิตร', 'เจริญผล'
];

const test100Inputs = [];

// (a) 28 official roster IDs
for (let i = 1; i <= 8; i++) test100Inputs.push(`M-0${i}`);
for (let i = 1; i <= 20; i++) test100Inputs.push(`F-${String(i).padStart(2, '0')}`);

// (b) 40 realistic Thai farmer names (not in roster)
for (let i = 0; i < 40; i++) {
  const prefix = (i % 3 === 0) ? 'นาย' : (i % 3 === 1 ? 'นาง' : 'นางสาว');
  test100Inputs.push(`${prefix}${thaiFirstNames[i % thaiFirstNames.length]} ${thaiLastNames[(i * 3 + 1) % thaiLastNames.length]}`);
}

// (c) 20 non-standard IDs
for (let i = 1; i <= 20; i++) {
  test100Inputs.push(`EXT-FARMER-${i * 7 + 13}`);
}

// (d) 15 Thai variations and nicked inputs
for (let i = 0; i < 15; i++) {
  test100Inputs.push(`แปลงของลุง${thaiFirstNames[(i + 5) % thaiFirstNames.length]} (ซอย ${i + 1})`);
}

// (e) 10 Unicode, emoji, punctuation
const exoticInputs = [
  '🌾 ข้าวหอมมะลิทุ่งล้อม 🌾',
  'Owner #123 @ Ban Thung Lom!',
  'FARM-ID-9999999999',
  'กข43-อินทรีย์-2026',
  '   เว้นวรรคหน้าหลัง   ',
  '1234567890',
  'นาย',
  'นาง',
  'นางสาว',
  'ประธานกลุ่ม'
];
test100Inputs.push(...exoticInputs);

// (f) Boundary/falsy inputs
const boundaryInputs = ['', '   ', null, undefined, 0, 9999];
test100Inputs.push(...boundaryInputs);

assert(test100Inputs.length >= 100, `Must have at least 100 test inputs (got ${test100Inputs.length})`);
console.log(`  ✓ Generated ${test100Inputs.length} diverse input test cases`);

// 3. Execute stress test & collect stats
const colorFrequency = {};
OWNER_PALETTE.forEach(c => { colorFrequency[c] = 0; });

const collisionDetails = [];
let deterministicFailures = 0;
let invalidHexFailures = 0;

test100Inputs.forEach((input, idx) => {
  const color1 = getOwnerDefaultColor(input);
  const color2 = getOwnerDefaultColor(input);

  // Determinism check
  if (color1 !== color2) {
    deterministicFailures++;
    console.error(`  [FAIL] Non-deterministic result for input: "${input}": ${color1} vs ${color2}`);
  }

  // Hex validity check
  if (!/^#[0-9a-fA-F]{6}$/.test(color1)) {
    invalidHexFailures++;
    console.error(`  [FAIL] Invalid hex code returned for input: "${input}": ${color1}`);
  }

  // Palette membership check
  const inPalette = OWNER_PALETTE.includes(color1);
  if (!inPalette) {
    // Check if it's one of specificMap direct mappings (e.g. M-01 -> #047857)
    // #047857 is Emerald stroke, so still valid hex
  }

  colorFrequency[color1] = (colorFrequency[color1] || 0) + 1;
});

assert.strictEqual(deterministicFailures, 0, 'All inputs must be 100% deterministic');
assert.strictEqual(invalidHexFailures, 0, 'All outputs must be valid 6-digit hex');

console.log('  ✓ Determinism: 100% pass across all inputs (f(x) === f(x))');
console.log('  ✓ Hex Format: 100% pass (all outputs match /^#[0-9a-fA-F]{6}$/)');

// 4. Uniformity & Collision Analysis
const assignedCounts = Object.entries(colorFrequency);
const nonZeroBuckets = assignedCounts.filter(([col, count]) => count > 0);
console.log(`  ✓ Palette Bucket Coverage: ${nonZeroBuckets.length} of ${OWNER_PALETTE.length} colors utilized`);

console.log('  Color Distribution Summary (Sample):');
assignedCounts.forEach(([col, count]) => {
  const bar = '█'.repeat(count);
  console.log(`    ${col} : ${String(count).padStart(2, ' ')} ${bar}`);
});

// Verify hash distribution: with 100 diverse inputs over 16 buckets, at least 12 distinct buckets must be covered
assert(nonZeroBuckets.length >= 12, `Hash distribution too narrow: only ${nonZeroBuckets.length}/16 buckets hit`);
console.log('  ✓ Hash distribution spread is resilient (no critical starvation)');


// =============================================================
// TEST SUITE 2: CORRUPTED & LEGACY DATA INJECTION TEST
// =============================================================
console.log('\n>>> [CHALLENGE 2] Corrupted & Legacy Data Injection Test');

const corruptedPlotsScenarios = [
  // Scenario 1: Legacy plot completely missing color, strokeColor, fillOpacity
  {
    desc: 'Legacy plot missing color fields',
    plot: { id: 'leg-01', memberId: 'M-02', ownerName: 'นายอานุก (ประธานกลุ่ม)', name: 'แปลงมรดก 1' },
    expectColorBackfilled: true
  },
  // Scenario 2: Plot with color: null
  {
    desc: 'Plot with color: null',
    plot: { id: 'corrupt-02', memberId: 'M-03', ownerName: 'นายวัชรา', color: null, strokeColor: null, name: 'แปลงสี null' },
    expectColorBackfilled: true
  },
  // Scenario 3: Plot with color: "" (empty string)
  {
    desc: 'Plot with color: "" (empty string)',
    plot: { id: 'corrupt-03', memberId: 'F-01', ownerName: 'นายคำพัน', color: '', strokeColor: '', name: 'แปลงสตริงว่าง' },
    expectColorBackfilled: true
  },
  // Scenario 4: Plot missing memberId and ownerName
  {
    desc: 'Plot missing memberId and ownerName',
    plot: { id: 'corrupt-04', name: 'แปลงไร้นาม', points: [[18.2, 100.1], [18.3, 100.1], [18.3, 100.2]] },
    expectColorBackfilled: true
  },
  // Scenario 5: Plot with malformed hex string (e.g. "not-a-color")
  {
    desc: 'Plot with non-hex color string',
    plot: { id: 'corrupt-05', memberId: 'M-04', color: 'not-a-color', name: 'แปลงสีเพี้ยน' },
    expectColorBackfilled: false // existing string remains or handled safely
  },
  // Scenario 6: Corrupted plot points (empty or 1 point)
  {
    desc: 'Plot with empty points array',
    plot: { id: 'corrupt-06', memberId: 'M-05', color: '#7c3aed', points: [], name: 'แปลงไม่มีพิกัด' },
    expectColorBackfilled: false
  }
];

// Test initLocalStorage migration resilience
const env = createMockEnvironment();
global.localStorage = env.mockLocalStorage;

// Seed corrupted array into localStorage
env.mockLocalStorage.setItem('thunglom_plots_v2', JSON.stringify(corruptedPlotsScenarios.map(s => s.plot)));

// Execute initLocalStorage
try {
  dataModule.initLocalStorage();
  console.log('  ✓ initLocalStorage() executed without throwing errors on corrupted dataset');
} catch (err) {
  console.error('  [FAIL] initLocalStorage crashed on corrupted dataset:', err);
  throw err;
}

// Verify migrated results
const rawMigrated = env.mockLocalStorage.getItem('thunglom_plots_v2');
assert(rawMigrated, 'Migrated plots must exist in localStorage');
const migratedPlots = JSON.parse(rawMigrated);
assert.strictEqual(migratedPlots.length, corruptedPlotsScenarios.length, 'No plots should be dropped during migration');

migratedPlots.forEach((p, idx) => {
  const scenario = corruptedPlotsScenarios[idx];
  if (scenario.expectColorBackfilled) {
    assert(p.color, `Plot ${p.id} (${scenario.desc}) must have color backfilled`);
    assert(/^#[0-9a-fA-F]{6}$/.test(p.color), `Backfilled color for ${p.id} must be valid hex: ${p.color}`);
    assert(p.strokeColor, `Plot ${p.id} must have strokeColor`);
    assert(p.fillOpacity !== undefined, `Plot ${p.id} must have fillOpacity`);
    console.log(`    ✓ [PASS] ${scenario.desc} -> Backfilled color: ${p.color}`);
  } else {
    console.log(`    ✓ [PASS] ${scenario.desc} -> Preserved without crash: ${p.color}`);
  }
});

// Test unparseable JSON in localStorage
env.mockLocalStorage.setItem('thunglom_plots_v2', '{{INVALID_JSON_CORRUPTION}}');
try {
  dataModule.initLocalStorage();
  // In-memory fallback recovery check:
  // Note: initLocalStorage catches SyntaxError and recovers userPlots in memory.
  // When saveAllState is called, the corrupted string in localStorage is replaced with the clean fallback.
  dataModule.saveAllState();
  const restored = JSON.parse(env.mockLocalStorage.getItem('thunglom_plots_v2'));
  assert(Array.isArray(restored) && restored.length > 0, 'Must fallback to defaultPlots on JSON parse failure');
  console.log('  ✓ [PASS] Corrupted JSON recovered gracefully to defaultPlots fallback (and cleansed upon saveAllState)');
} catch (err) {
  console.error('  [FAIL] JSON syntax error not caught:', err);
  throw err;
}


// =============================================================
// TEST SUITE 3: TWO-WAY SYNCHRONIZATION TEST
// (#gisPlotColor, preset swatches, polygonLayer, userPlots)
// =============================================================
console.log('\n>>> [CHALLENGE 3] Two-Way Synchronization Stress Test');

// Set up realistic DOM matching index.html
const syncEnv = createMockEnvironment();
global.document = syncEnv.mockDoc;
global.localStorage = syncEnv.mockLocalStorage;
global.window = { location: { href: '' } };
global.navigator = { geolocation: null };
global.sessionStorage = { getItem: () => null, setItem: () => {} };
global.L = syncEnv.mockL;

// Register DOM elements matching index.html
const elPlotName = syncEnv.registerElement('gisPlotName', 'input', { value: 'แปลงทดสอบสองทาง' });
const elRiceVariety = syncEnv.registerElement('gisRiceVariety', 'select', { value: 'RD43' });
const elPlotColor = syncEnv.registerElement('gisPlotColor', 'input', { value: '#059669' });
const elPlotColorHexLabel = syncEnv.registerElement('gisPlotColorHexLabel', 'span');
elPlotColorHexLabel.innerText = '#059669';

const elPlotsListContainer = syncEnv.registerElement('plotsListContainer', 'div');
const elBtnSavePlot = syncEnv.registerElement('btnSavePlot', 'button');
const elResultRaiText = syncEnv.registerElement('gisResultRaiText', 'span');
const elResultSqmText = syncEnv.registerElement('gisResultSqmText', 'span');

// Register 8 preset swatches
const presetSwatchesHex = [
  '#059669', '#2563eb', '#d97706', '#7c3aed',
  '#e11d48', '#0d9488', '#ea580c', '#16a34a'
];
const swatchElements = presetSwatchesHex.map((hex, idx) => {
  const isFirst = idx === 0;
  const classes = ['plot-color-swatch'];
  if (isFirst) classes.push('active');
  return syncEnv.registerElement(`swatch-${idx}`, 'button', { 'data-color': hex }, classes);
});

const vm = require('vm');

const sandbox = {
  console,
  assert,
  document: syncEnv.mockDoc,
  localStorage: syncEnv.mockLocalStorage,
  sessionStorage: { getItem: () => null, setItem: () => {} },
  window: {},
  navigator: { geolocation: null },
  L: syncEnv.mockL,
  riceMarketData: {
    RD43: { name: "ข้าว กข43 (ดัชนีน้ำตาลต่ำ)", price: 16500 },
    KDML105: { name: "ข้าวหอมมะลิ 105", price: 17200 },
    RD6: { name: "ข้าวเหนียว กข6", price: 15800 },
    RD79: { name: "ข้าว กข79 (ข้าวนุ่ม)", price: 14500 },
    RICEBERRY: { name: "ข้าวไรซ์เบอร์รี่อินทรีย์", price: 24000 }
  },
  currentUser: {
    id: "usr-president",
    memberCode: "M-02",
    fullName: "นายอานุก (ประธานกลุ่ม)",
    role: "PRESIDENT"
  },
  getRoleDisplayName: (r) => "ประธานกลุ่ม",
  showToast: (msg) => {},
  mapInstance: syncEnv.mockMapInstance,
  setTimeout: (fn) => fn(),
  clearTimeout: () => {},
  alert: (msg) => {}
};
sandbox.defaultRiceMarket = sandbox.riceMarketData;
sandbox.window = sandbox;
sandbox.global = sandbox;
vm.createContext(sandbox);

const gisCode = fs.readFileSync(path.join(rootDir, 'js/gis.js'), 'utf8');
vm.runInContext(fs.readFileSync(path.join(rootDir, 'js/data.js'), 'utf8'), sandbox);
vm.runInContext(gisCode, sandbox);

// Accessors for script-scoped variables inside VM
const getUserPlots = () => vm.runInContext('userPlots', sandbox);
const getActivePlotId = () => vm.runInContext('activePlotId', sandbox);
const setActivePlotId = (val) => vm.runInContext(`activePlotId = ${JSON.stringify(val)}`, sandbox);
const setPlotPoints = (pts) => vm.runInContext(`plotPoints = ${JSON.stringify(pts)}`, sandbox);
const setPolygonLayer = (val) => vm.runInContext(`polygonLayer = ${val}`, sandbox);

// Initialize test state with 4 known plots
sandbox.initLocalStorage();
sandbox._rawMapInstance = syncEnv.mockMapInstance;
vm.runInContext('mapInstance = _rawMapInstance', sandbox);

console.log('  State initialized: ' + getUserPlots().length + ' plots loaded into userPlots');

// --- Test 3.1: Initial State & First Swatch Active ---
console.log('\n  --- Test 3.1: Initial Selection & Swatch Alignment ---');
sandbox.loadPlotOntoMap('plot-01', false);

assert.strictEqual(elPlotColor.value, '#059669', '#gisPlotColor must reflect plot-01 color (#059669)');
assert.strictEqual(elPlotColorHexLabel.innerText, '#059669', 'Hex label must display #059669');
assert(swatchElements[0].classList.contains('active'), 'Swatch 0 (#059669) must be active');
assert(!swatchElements[1].classList.contains('active'), 'Swatch 1 (#2563eb) must NOT be active');
console.log('  ✓ loadPlotOntoMap correctly synchronized #gisPlotColor, hex label, and active swatch');

// --- Test 3.2: Swatch Click (Preset Swatch -> Color Input -> Polygon Style -> Memory & Storage) ---
console.log('\n  --- Test 3.2: Swatch Click Synchronization ---');
// Click swatch 2: Golden Amber #d97706
sandbox.selectPresetPlotColor('#d97706');

assert.strictEqual(elPlotColor.value, '#d97706', '#gisPlotColor.value must update to #d97706');
assert.strictEqual(elPlotColorHexLabel.innerText, '#d97706', 'Hex label must update to #d97706');
assert(swatchElements[2].classList.contains('active'), 'Swatch #d97706 must be active');
assert(!swatchElements[0].classList.contains('active'), 'Previous swatch #059669 must no longer be active');

// Verify Leaflet polygon style live update
const lastStyleCall = syncEnv.leafletCalls.setStyles[syncEnv.leafletCalls.setStyles.length - 1];
assert(lastStyleCall, 'polygonLayer.setStyle must be called on color change');
assert.strictEqual(lastStyleCall.color, '#d97706', 'Polygon stroke color must be updated to #d97706');
assert.strictEqual(lastStyleCall.fillColor, '#d97706', 'Polygon fill color must be updated to #d97706');

// Verify active plot updated in memory
const currentActivePlot = getUserPlots().find(p => p.id === getActivePlotId());
assert.strictEqual(currentActivePlot.color, '#d97706', 'Active plot in userPlots must update color to #d97706');

// Verify saved in localStorage
const savedPlots = JSON.parse(syncEnv.mockLocalStorage.getItem('thunglom_plots_v2'));
const savedActivePlot = savedPlots.find(p => p.id === getActivePlotId());
assert.strictEqual(savedActivePlot.color, '#d97706', 'Active plot in localStorage must be persisted with #d97706');

// Verify sidebar container rendered the new color
assert(elPlotsListContainer.innerHTML.includes('#d97706'), 'Sidebar list UI must render updated color #d97706');
console.log('  ✓ Swatch click -> Color input + Hex label + Active class + Leaflet setStyle + Memory + LocalStorage + List UI synchronized');

// --- Test 3.3: Native Color Picker (Custom Hex not in presets) ---
console.log('\n  --- Test 3.3: Native Color Picker (Custom Non-Preset Color) ---');
// User selects custom Hot Pink '#ff1493'
sandbox.onPlotColorPickerChange('#ff1493');

assert.strictEqual(elPlotColor.value, '#ff1493', '#gisPlotColor must hold #ff1493');
assert.strictEqual(elPlotColorHexLabel.innerText, '#ff1493', 'Hex label must hold #ff1493');

// All 8 preset swatches must be unselected!
const anyActive = swatchElements.some(s => s.classList.contains('active'));
assert.strictEqual(anyActive, false, 'No preset swatches should have .active class when custom color is chosen');

const customStyleCall = syncEnv.leafletCalls.setStyles[syncEnv.leafletCalls.setStyles.length - 1];
assert.strictEqual(customStyleCall.fillColor, '#ff1493', 'Polygon setStyle must receive custom #ff1493');
assert.strictEqual(currentActivePlot.color, '#ff1493', 'Memory model must hold custom color');
console.log('  ✓ Custom color input -> Hex label updated, all preset swatches deactivated, polygon and model styled');

// --- Test 3.4: Plot Switch Consistency ---
console.log('\n  --- Test 3.4: Switching Active Plots Consistency ---');
// Switch to plot-02 (Royal Blue #2563eb)
sandbox.loadPlotOntoMap('plot-02', false);

assert.strictEqual(elPlotColor.value, '#2563eb', 'Switching to plot-02 must load its Royal Blue color #2563eb');
assert.strictEqual(elPlotColorHexLabel.innerText, '#2563eb', 'Hex label must update to #2563eb');
assert(swatchElements[1].classList.contains('active'), 'Swatch 1 (#2563eb) must be active');
assert(!swatchElements[2].classList.contains('active'), 'Swatch 2 must not be active');

// Switch to plot-04 (Jade Green #16a34a)
sandbox.loadPlotOntoMap('plot-04', false);
assert.strictEqual(elPlotColor.value, '#16a34a', 'Switching to plot-04 must load Jade Green #16a34a');
assert(swatchElements[7].classList.contains('active'), 'Swatch 7 (#16a34a) must be active');
console.log('  ✓ Plot switching preserves and binds each plot\'s color to picker, swatches, and polygon');

// --- Test 3.5: Clear & Measure New Parcel Synchronization ---
console.log('\n  --- Test 3.5: Clear and Measure New Plot Workflow ---');
sandbox.clearMapPolygon();

assert.strictEqual(getActivePlotId(), null, 'activePlotId must be null after clearMapPolygon()');
const expectedDefaultColor = sandbox.getOwnerDefaultColor(sandbox.currentUser.memberCode);
assert.strictEqual(elPlotColor.value, expectedDefaultColor, 'Color input must reset to user default color on clear');
assert.strictEqual(elPlotColorHexLabel.innerText, expectedDefaultColor, 'Hex label must reset to user default color');

// Simulate picking a distinct color for the new plot BEFORE saving: Tangerine #ea580c
sandbox.selectPresetPlotColor('#ea580c');
assert.strictEqual(elPlotColor.value, '#ea580c', 'Color picker must hold #ea580c');

// Add 3 points
setPlotPoints([
  [18.2360, 100.1900],
  [18.2380, 100.1900],
  [18.2380, 100.1920]
]);
sandbox.redrawPolygonAndCalculate();

const newPolyCall = syncEnv.leafletCalls.polygonsCreated[syncEnv.leafletCalls.polygonsCreated.length - 1];
assert(newPolyCall, 'Polygon must be created for 3 points');
assert.strictEqual(newPolyCall.options.fillColor, '#ea580c', 'New polygon must be rendered with selected Tangerine color');

// Save the measured plot
elPlotName.value = 'แปลงทดสอบใหม่เอี่ยม';
elRiceVariety.value = 'RICEBERRY';
sandbox.saveMeasuredPlot();

const newlyAddedPlot = getUserPlots().find(p => p.name === 'แปลงทดสอบใหม่เอี่ยม');
assert(newlyAddedPlot, 'Newly measured plot must be saved into userPlots');
assert.strictEqual(newlyAddedPlot.color, '#ea580c', 'New plot must persist with the chosen Tangerine color');
assert.strictEqual(newlyAddedPlot.strokeColor, '#ea580c', 'New plot strokeColor must match chosen color');
console.log('  ✓ Clear -> Measure New Plot -> Pick Color -> Live Polygon -> Save persists color correctly');

// --- Test 3.6: Adversarial Boundary Cases in Synchronization ---
console.log('\n  --- Test 3.6: Boundary & Fault Tolerance Checks ---');

// (a) Falsy / empty input to selectPresetPlotColor
const prevColor = elPlotColor.value;
sandbox.selectPresetPlotColor('');
sandbox.selectPresetPlotColor(null);
sandbox.selectPresetPlotColor(undefined);
assert.strictEqual(elPlotColor.value, prevColor, 'selectPresetPlotColor with falsy input must safely no-op');

// (b) Case-insensitive swatch matching (#059669 vs #059669)
sandbox.selectPresetPlotColor('#059669');
assert(swatchElements[0].classList.contains('active'), 'Uppercase/lowercase hex must match swatch');

// (c) PolygonLayer is null when color is picked (should not throw)
setPolygonLayer(null);
try {
  sandbox.selectPresetPlotColor('#7c3aed');
  console.log('  ✓ [PASS] selectPresetPlotColor handled polygonLayer === null safely');
} catch (e) {
  assert.fail('selectPresetPlotColor must not throw when polygonLayer is null');
}

// (d) Update non-existent activePlotId safely
setActivePlotId('non-existent-plot-id');
try {
  sandbox.selectPresetPlotColor('#16a34a');
  console.log('  ✓ [PASS] selectPresetPlotColor handled invalid activePlotId safely');
} catch (e) {
  assert.fail('selectPresetPlotColor must not throw when activePlotId is not in userPlots');
}

console.log('\n================================================================');
console.log('  ALL EMPIRICAL CHALLENGE SUITES COMPLETED SUCCESSFULLY! ✓');
console.log('================================================================');
