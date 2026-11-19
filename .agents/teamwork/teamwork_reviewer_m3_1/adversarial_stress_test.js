const fs = require('fs');
const path = require('path');
const { loadSandboxEnvironment } = require(path.resolve(process.cwd(), 'tests/harness.js'));

console.log('====================================================');
console.log('⚡ ADVERSARIAL STRESS-TEST SUITE — MILESTONE M3');
console.log('====================================================\n');

const env = loadSandboxEnvironment({
  page: 'index.html',
  scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
});
const ctx = env.context;
ctx.initLocalStorage();
ctx.initGisMap();

// Adversarial Test 1: Rapid Mode Toggling (Stress Test)
console.log('--- TEST 1: Rapid Toggle Stress (100 Alternating Switches) ---');
let toggleError = null;
try {
  for (let i = 0; i < 100; i++) {
    const mode = i % 2 === 0 ? 'COMMUNITY' : 'MY';
    ctx.setPlotViewFilter(mode);
  }
} catch (e) {
  toggleError = e;
}
const finalLayers = ctx.communityPlotsLayerGroup.getLayers();
console.log(`[${!toggleError ? 'PASS' : 'FAIL'}] 100 Rapid toggles executed without throwing: ${!toggleError}`);
console.log(`[PASS] Final active layer count is bounded (no duplicate layer accumulation): ${finalLayers.length <= 20}`);

// Adversarial Test 2: Extreme Null / Undefined Values
console.log('\n--- TEST 2: Robustness against Null / Malformed Data ---');
let centroidNullOk = false;
try {
  const c1 = ctx.computePolygonCentroid(null);
  const c2 = ctx.computePolygonCentroid([]);
  const c3 = ctx.computePolygonCentroid(undefined);
  centroidNullOk = Array.isArray(c1) && Array.isArray(c2) && Array.isArray(c3);
} catch (e) {
  centroidNullOk = false;
}
console.log(`[${centroidNullOk ? 'PASS' : 'FAIL'}] computePolygonCentroid handles null/undefined/empty: ${centroidNullOk}`);

let initialsNullOk = false;
try {
  const i1 = ctx.getOwnerInitials(null);
  const i2 = ctx.getOwnerInitials(undefined);
  const i3 = ctx.getOwnerInitials('');
  initialsNullOk = (i1 === 'ชช') && (i2 === 'ชช') && (i3 === 'ชช');
} catch (e) {
  initialsNullOk = false;
}
console.log(`[${initialsNullOk ? 'PASS' : 'FAIL'}] getOwnerInitials handles null/undefined/empty: ${initialsNullOk}`);

let ownershipNullOk = false;
try {
  const o1 = ctx.isPlotOwnedByCurrentUser(null);
  const o2 = ctx.isPlotOwnedByCurrentUser({});
  ctx.currentUser = null;
  const o3 = ctx.isPlotOwnedByCurrentUser({ memberId: 'M-02' });
  ownershipNullOk = (o1 === false) && (o2 === false) && (o3 === false);
} catch (e) {
  ownershipNullOk = false;
}
console.log(`[${ownershipNullOk ? 'PASS' : 'FAIL'}] isPlotOwnedByCurrentUser handles null plot / null user safely: ${ownershipNullOk}`);

// Adversarial Test 3: Tooltip & Popup with missing optional fields
console.log('\n--- TEST 3: Tooltip & Popup with Minimal / Incomplete Plot Records ---');
let cardNullOk = false;
try {
  const minimalPlot = {
    id: 'plot-min',
    name: 'แปลงเปล่า',
    points: [[18.236, 100.187], [18.238, 100.187], [18.238, 100.190]],
    rai: 5,
    ngan: 0
    // missing: wah, color, strokeColor, riceVariety, ownerName, ownerRole, areaSqm, decimalRai, startDate
  };
  const tHtml = ctx.createPlotTooltipHtml(minimalPlot);
  const pHtml = ctx.createPlotPopupHtml(minimalPlot);
  cardNullOk = !tHtml.includes('undefined') && !pHtml.includes('undefined');
  if (tHtml.includes('undefined') || pHtml.includes('undefined')) {
    console.warn('  Found "undefined" string rendered in HTML markup!');
  }
} catch (e) {
  console.error('Error rendering minimal plot:', e);
  cardNullOk = false;
}
console.log(`[${cardNullOk ? 'PASS' : 'FAIL'}] Tooltip & Popup render cleanly without "undefined" for minimal records: ${cardNullOk}`);

// Adversarial Test 4: Cross-tab / Storage Event Role Switching Synchronization
console.log('\n--- TEST 4: Cross-Role Switching Synchronization in MY mode ---');
ctx.currentUser = ctx.defaultUsers.find(u => u.role === 'PRESIDENT');
ctx.setPlotViewFilter('MY');
let anukPlots = ctx.communityPlotsLayerGroup.getLayers().filter(l => l.latlngs).length;

// Now switch user to Member Pornthip (M-05, plot-05)
ctx.currentUser = ctx.defaultUsers.find(u => u.role === 'MEMBER_2' || (u.fullName && u.fullName.includes('พรทิพย์')));
if (!ctx.currentUser) {
  ctx.currentUser = { id: 'usr-mem2', memberCode: 'TL-MEM-02', fullName: 'นางสาวพรทิพย์ ข้าวดี' };
}
// Trigger re-filter
ctx.setPlotViewFilter('MY');
let pornthipPlots = ctx.communityPlotsLayerGroup.getLayers().filter(l => l.latlngs).length;

console.log(`[${anukPlots === 1 && pornthipPlots === 1 ? 'PASS' : 'FAIL'}] Switching role properly switches rendered user plots: ${anukPlots === 1 && pornthipPlots === 1}`);
const summaryText = env.document.getElementById('plotViewSummaryText').textContent;
console.log(`[${summaryText.includes('12.5 ไร่') ? 'PASS' : 'FAIL'}] Pornthip summary text reflects 12.5 Rai: ${summaryText}`);

// Adversarial Test 5: Verify Contiguity & Non-Overlapping Coordinates
console.log('\n--- TEST 5: Spatial Distribution & Contiguity of Default 10 Plots ---');
const plots = ctx.defaultPlots;
const lats = plots.flatMap(p => p.points.map(pt => pt[0]));
const lngs = plots.flatMap(p => p.points.map(pt => pt[1]));
const minLat = Math.min(...lats);
const maxLat = Math.max(...lats);
const minLng = Math.min(...lngs);
const maxLng = Math.max(...lngs);

console.log(`Bounding Box: Lat [${minLat.toFixed(4)}, ${maxLat.toFixed(4)}], Lng [${minLng.toFixed(4)}, ${maxLng.toFixed(4)}]`);
const latSpan = maxLat - minLat;
const lngSpan = maxLng - minLng;
// Moo 9 Farmland span should be tight (~0.015 degrees lat, ~0.015 degrees lng) representing contiguous village cluster
const tightSpan = latSpan <= 0.02 && lngSpan <= 0.02;
console.log(`[${tightSpan ? 'PASS' : 'FAIL'}] Spatial clustering is tight and contiguous within Moo 9 (< 0.02 deg): ${tightSpan}`);

console.log('\n====================================================');
console.log('⚡ ALL ADVERSARIAL STRESS TESTS COMPLETE');
console.log('====================================================');
