const assert = require('assert');
const fs = require('fs');

console.log('=====================================================');
console.log('DOM & GIS Functionality Simulation Stress Test');
console.log('=====================================================\n');

// Set up minimal browser DOM globals
let mockElements = {};
let mockStorage = {};

global.localStorage = {
  getItem: (k) => mockStorage[k] || null,
  setItem: (k, v) => { mockStorage[k] = String(v); },
  removeItem: (k) => { delete mockStorage[k]; },
  clear: () => { mockStorage = {}; }
};



function createElement(id, tag = 'div') {
  const el = {
    id,
    tagName: tag.toUpperCase(),
    value: '',
    innerText: '',
    innerHTML: '',
    attributes: {},
    style: {},
    classList: {
      _classes: new Set(),
      add: function(c) { this._classes.add(c); },
      remove: function(c) { this._classes.delete(c); },
      contains: function(c) { return this._classes.has(c); }
    },
    getAttribute: function(name) { return this.attributes[name] || null; },
    setAttribute: function(name, val) { this.attributes[name] = val; }
  };
  mockElements[id] = el;
  return el;
}

global.document = {
  getElementById: (id) => mockElements[id] || null,
  querySelectorAll: (selector) => {
    if (selector === '.plot-color-swatch') {
      return Object.values(mockElements).filter(el => el.classList.contains('plot-color-swatch'));
    }
    return [];
  }
};

// Create required DOM elements
const inputColor = createElement('gisPlotColor', 'input');
const hexLabel = createElement('gisPlotColorHexLabel', 'span');
const plotsContainer = createElement('plotsListContainer', 'div');
const mapContainer = createElement('leafletMap', 'div');
const nameInput = createElement('gisPlotName', 'input');
const varietySelect = createElement('gisRiceVariety', 'select');
const btnSave = createElement('btnSavePlot', 'button');
const raiText = createElement('gisResultRaiText', 'span');
const sqmText = createElement('gisResultSqmText', 'span');

// Create mock swatches
const swatchColors = ['#059669', '#2563eb', '#d97706', '#7c3aed', '#e11d48', '#0d9488', '#ea580c', '#16a34a'];
swatchColors.forEach((hex, i) => {
  const swatch = createElement('swatch-' + i, 'button');
  swatch.classList.add('plot-color-swatch');
  swatch.setAttribute('data-color', hex);
});

// Load data.js
const data = require('../../../js/data.js');

// Mock GIS globals
global.currentUser = {
  id: 'usr-president',
  memberCode: 'M-02',
  fullName: 'นายอานุก (ประธานกลุ่ม)',
  role: 'PRESIDENT'
};
global.userPlots = JSON.parse(JSON.stringify(data.defaultPlots));
global.activePlotId = 'plot-01';
global.polygonLayer = {
  style: {},
  setStyle: function(s) { Object.assign(this.style, s); }
};
global.showToast = function(msg) {};
global.riceMarketData = {
  RD43: { name: 'ข้าว กข43' },
  KDML105: { name: 'ข้าวขาวดอกมะลิ 105' }
};
global.defaultRiceMarket = { RD43: { name: 'ข้าว กข43' } };
global.saveAllState = function() {
  mockStorage['thunglom_plots_v2'] = JSON.stringify(global.userPlots);
};

const vm = require('vm');
const dataRaw = fs.readFileSync('js/data.js', 'utf8');
const gisRaw = fs.readFileSync('js/gis.js', 'utf8');

const mapObj = {
  removeLayer: () => {},
  fitBounds: () => {},
  setView: () => {},
  on: () => {}
};

const sandbox = {
  document: global.document,
  window: {},
  localStorage: global.localStorage,
  navigator: { geolocation: { getCurrentPosition: () => {} } },
  L: {
    map: () => mapObj,
    tileLayer: () => ({ addTo: () => ({}) }),
    layerGroup: () => ({ addTo: () => ({ clearLayers: () => {} }), clearLayers: () => {} }),
    latLngBounds: () => ({}),
    marker: () => ({ addTo: () => ({ on: () => {}, bindPopup: () => ({}) }) }),
    polygon: (pts, opts) => {
      const poly = {
        style: Object.assign({}, opts),
        addTo: () => poly,
        setStyle: function(s) { Object.assign(this.style, s); }
      };
      return poly;
    },
    polyline: () => ({ addTo: () => ({}) }),
    divIcon: () => ({})
  },
  showToast: function(msg) {},
  alert: function(msg) {},
  console: console
};

vm.createContext(sandbox);
vm.runInContext(dataRaw, sandbox);
vm.runInContext(gisRaw, sandbox);


// Run initGisMap in the simulated browser environment
sandbox.initGisMap();


sandbox.selectPresetPlotColor('#2563eb');
assert.strictEqual(inputColor.value, '#2563eb');
assert.strictEqual(hexLabel.innerText, '#2563eb');
const activePoly = vm.runInContext('polygonLayer', sandbox);
assert(activePoly, 'polygonLayer must be non-null');
assert.strictEqual(activePoly.style.color, '#2563eb');
assert.strictEqual(activePoly.style.fillColor, '#2563eb');
console.log('✓ Color picker, hex label, and Leaflet polygon style updated synchronously');

console.log('\n--- Test 2: Active Swatch Highlight ---');
const royalBlueSwatch = Object.values(mockElements).find(el => el.getAttribute('data-color') === '#2563eb');
const emeraldSwatch = Object.values(mockElements).find(el => el.getAttribute('data-color') === '#059669');
assert(royalBlueSwatch.classList.contains('active'), 'Royal blue swatch should be active');
assert(!emeraldSwatch.classList.contains('active'), 'Emerald swatch should NOT be active');
console.log('✓ Swatch active class highlighted correctly and cleared from others');

console.log('\n--- Test 3: selectPresetPlotColor with null / undefined / empty ---');
// Should gracefully no-op without throwing
sandbox.selectPresetPlotColor(null);
sandbox.selectPresetPlotColor(undefined);
sandbox.selectPresetPlotColor('');
assert.strictEqual(inputColor.value, '#2563eb', 'Value should remain unchanged on invalid color input');
console.log('✓ Null/undefined/empty input safely ignored without errors');

console.log('\n--- Test 4: renderPlotsListUI with colors and badges ---');
sandbox.renderPlotsListUI();
assert(plotsContainer.innerHTML.includes('border-left: 4px solid'), 'List cards must have border-left color accent');
assert(plotsContainer.innerHTML.includes('plot-color-pill'), 'List cards must have plot-color-pill');
assert(plotsContainer.innerHTML.includes('plot-owner-badge'), 'List cards must have plot-owner-badge');
assert(plotsContainer.innerHTML.includes('#2563eb'), 'List cards should reflect updated color');
console.log('✓ renderPlotsListUI outputs correct HTML structure with color accents');

console.log('\n=====================================================');
console.log('ALL GIS SIMULATION TESTS PASSED (4/4) ✓');
console.log('=====================================================\n');
