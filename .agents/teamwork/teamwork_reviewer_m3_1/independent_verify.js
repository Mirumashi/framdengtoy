const fs = require('fs');
const path = require('path');
const { loadSandboxEnvironment } = require(path.resolve(process.cwd(), 'tests/harness.js'));

console.log('====================================================');
console.log('🌾 INDEPENDENT ADVERSARIAL VERIFICATION — MILESTONE M3');
console.log('====================================================\n');

// 1. Verify index.html
console.log('--- TEST 1: DOM Elements in index.html ---');
const indexHtml = fs.readFileSync('index.html', 'utf8');
const domChecks = [
  { id: 'btnPlotView_COMMUNITY', desc: 'Community view toggle button' },
  { id: 'btnPlotView_MY', desc: 'Personal view toggle button' },
  { id: 'badgeCommunityCount', desc: 'Community plot count badge' },
  { id: 'badgeMyCount', desc: 'Personal plot count badge' },
  { id: 'plotViewSummaryText', desc: 'Summary text element' },
  { id: 'leafletMap', desc: 'Leaflet map container' },
  { id: 'plotsListContainer', desc: 'Plots sidebar container' }
];

let domPassed = 0;
domChecks.forEach(c => {
  const found = indexHtml.includes(`id="${c.id}"`);
  console.log(`[${found ? 'PASS' : 'FAIL'}] ${c.desc} (#${c.id}): ${found}`);
  if (found) domPassed++;
});

// Check aria-labels and data-view-mode
const hasAriaLabelComm = indexHtml.includes('aria-label="แปลงนาทั้งหมดในชุมชน"');
const hasAriaLabelMy = indexHtml.includes('aria-label="แปลงนาของฉัน"');
const hasDataViewComm = indexHtml.includes('data-view-mode="COMMUNITY"');
const hasDataViewMy = indexHtml.includes('data-view-mode="MY"');
console.log(`[${hasAriaLabelComm && hasAriaLabelMy ? 'PASS' : 'FAIL'}] Accessible aria-labels on toggle buttons: ${hasAriaLabelComm && hasAriaLabelMy}`);
console.log(`[${hasDataViewComm && hasDataViewMy ? 'PASS' : 'FAIL'}] data-view-mode attributes on toggle buttons: ${hasDataViewComm && hasDataViewMy}`);

// 2. Load full environment using harness loader
const env = loadSandboxEnvironment({
  page: 'index.html',
  scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
});
const ctx = env.context;
ctx.initLocalStorage();

// Verify js/data.js and defaultPlots
console.log('\n--- TEST 2: Farmland Mock Data in js/data.js ---');
const defaultPlots = ctx.defaultPlots;
console.log(`Plots count: ${defaultPlots ? defaultPlots.length : 0} (Expected 10)`);
let totalRai = 0;
let formulasOk = true;
let coordsOk = true;
const plotIds = new Set();
const memberIds = new Set();
const varieties = new Set();

defaultPlots.forEach((p, idx) => {
  totalRai += p.decimalRai;
  plotIds.add(p.id);
  if (p.memberId) memberIds.add(p.memberId);
  if (p.riceVariety) varieties.add(p.riceVariety);

  // Check formula consistency
  const expDec = p.rai + (p.ngan / 4) + ((p.wah || 0) / 400);
  const expSqm = (p.rai * 1600) + (p.ngan * 400) + ((p.wah || 0) * 4);
  if (Math.abs(expDec - p.decimalRai) > 0.001 || Math.abs(expSqm - p.areaSqm) > 1) {
    formulasOk = false;
    console.error(`  Formula discrepancy in ${p.id}: decimalRai=${p.decimalRai} vs ${expDec}, areaSqm=${p.areaSqm} vs ${expSqm}`);
  }

  // Check geographical bounding box (Moo 9 Ban Thung Lom: ~18.225 - 18.245 lat, 100.180 - 100.200 lng)
  p.points.forEach(pt => {
    if (pt[0] < 18.220 || pt[0] > 18.245 || pt[1] < 100.180 || pt[1] > 100.200) {
      coordsOk = false;
      console.error(`  Point out of Moo 9 bounds in ${p.id}: [${pt[0]}, ${pt[1]}]`);
    }
  });

  // Verify color corresponds to owner
  const expectedOwnerColor = ctx.getOwnerDefaultColor(p.memberId || p.ownerName);
  if (p.color !== expectedOwnerColor) {
    console.warn(`  Plot ${p.id} color (${p.color}) does not match getOwnerDefaultColor (${expectedOwnerColor})`);
  }
});

console.log(`[${defaultPlots.length === 10 ? 'PASS' : 'FAIL'}] Exactly 10 mock plots registered: ${defaultPlots.length === 10}`);
console.log(`[${Math.abs(totalRai - 124.0) < 0.01 ? 'PASS' : 'FAIL'}] Total mock farmland: ${totalRai.toFixed(2)} Rai (Expected 124.0 Rai)`);
console.log(`[${formulasOk ? 'PASS' : 'FAIL'}] Mathematical area conversion consistency: ${formulasOk}`);
console.log(`[${coordsOk ? 'PASS' : 'FAIL'}] All plot vertices inside Ban Thung Lom Moo 9 bounds: ${coordsOk}`);
console.log(`[${plotIds.size === 10 ? 'PASS' : 'FAIL'}] Unique plot IDs without collision: ${plotIds.size === 10}`);
console.log(`[${varieties.size >= 4 ? 'PASS' : 'FAIL'}] Diverse rice varieties (${Array.from(varieties).join(', ')}): ${varieties.size >= 4}`);

// 3. Verify Leaflet GIS Engine in js/gis.js
console.log('\n--- TEST 3: GIS Engine Functions in js/gis.js ---');
console.log('userPlots count in context:', ctx.userPlots.length);

// Test computePolygonCentroid
const testPts = [[18.2360, 100.1875], [18.2380, 100.1875], [18.2380, 100.1905], [18.2360, 100.1905]];
const centroid = ctx.computePolygonCentroid(testPts);
const expLat = (18.2360 + 18.2380) / 2;
const expLng = (100.1875 + 100.1905) / 2;
const centroidOk = Math.abs(centroid[0] - expLat) < 0.0001 && Math.abs(centroid[1] - expLng) < 0.0001;
console.log(`[${centroidOk ? 'PASS' : 'FAIL'}] computePolygonCentroid accurately computes [${centroid[0]}, ${centroid[1]}]: ${centroidOk}`);

// Test createPlotTooltipHtml
const tooltipHtml = ctx.createPlotTooltipHtml(ctx.userPlots[0]);
const hasTooltipOwner = tooltipHtml.includes('นายอานุก');
const hasTooltipVariety = tooltipHtml.includes('RD43') || tooltipHtml.includes('กข43');
const hasTooltipRai = tooltipHtml.includes('18 ไร่ 2 งาน');
console.log(`[${hasTooltipOwner && hasTooltipVariety && hasTooltipRai ? 'PASS' : 'FAIL'}] Tooltip renders owner, variety, and area size: ${hasTooltipOwner && hasTooltipVariety && hasTooltipRai}`);

// Test createPlotPopupHtml
const popupHtml = ctx.createPlotPopupHtml(ctx.userPlots[0]);
const hasPopupOwner = popupHtml.includes('นายอานุก');
const hasPopupRole = popupHtml.includes('ประธานกลุ่ม');
const hasPopupVariety = popupHtml.includes('RD43') || popupHtml.includes('กข43');
const hasPopupPrice = popupHtml.includes('บ./ตัน') || popupHtml.includes('ราคาตลาด');
const hasPopupArea = popupHtml.includes('18 ไร่ 2 งาน') && popupHtml.includes('29,600');
const hasPopupActionChecklist = popupHtml.includes('checklists.html');
const hasPopupActionEdit = popupHtml.includes('startEditingPlot');
console.log(`[${hasPopupOwner && hasPopupRole && hasPopupVariety && hasPopupPrice && hasPopupArea ? 'PASS' : 'FAIL'}] Owner Profile Card contains rich details & market price: ${hasPopupOwner && hasPopupRole && hasPopupVariety && hasPopupPrice && hasPopupArea}`);
console.log(`[${hasPopupActionChecklist && hasPopupActionEdit ? 'PASS' : 'FAIL'}] Owner Profile Card has checklist link and edit boundary action: ${hasPopupActionChecklist && hasPopupActionEdit}`);

// Test mapInstance and communityPlotsLayerGroup
ctx.initGisMap();
console.log(`[${ctx.communityPlotsLayerGroup ? 'PASS' : 'FAIL'}] communityPlotsLayerGroup created and attached to map: ${Boolean(ctx.communityPlotsLayerGroup)}`);

// Test setPlotViewFilter('COMMUNITY')
ctx.setPlotViewFilter('COMMUNITY');
const commLayers = ctx.communityPlotsLayerGroup.getLayers();
const commPolys = commLayers.filter(l => l.latlngs);
console.log(`[${commPolys.length === 10 ? 'PASS' : 'FAIL'}] COMMUNITY mode renders all 10 plots on map: ${commPolys.length === 10} (Count: ${commPolys.length})`);

const btnComm = env.document.getElementById('btnPlotView_COMMUNITY');
const btnMy = env.document.getElementById('btnPlotView_MY');
const summaryEl = env.document.getElementById('plotViewSummaryText');
const badgeComm = env.document.getElementById('badgeCommunityCount');
const badgeMy = env.document.getElementById('badgeMyCount');

console.log(`[${btnComm.className.includes('bg-emerald-800') ? 'PASS' : 'FAIL'}] Active COMMUNITY button has highlight style: ${btnComm.className.includes('bg-emerald-800')}`);
console.log(`[${badgeComm.textContent == '10' ? 'PASS' : 'FAIL'}] Community badge shows count 10: ${badgeComm.textContent}`);

// Test setPlotViewFilter('MY')
// 1. Current user = President Anuk (M-02)
ctx.currentUser = ctx.defaultUsers.find(u => u.role === 'PRESIDENT');
ctx.setPlotViewFilter('MY');
const myLayersAnuk = ctx.communityPlotsLayerGroup.getLayers().filter(l => l.latlngs);
console.log(`[${myLayersAnuk.length === 1 ? 'PASS' : 'FAIL'}] MY mode as President Anuk renders 1 plot: ${myLayersAnuk.length === 1} (Count: ${myLayersAnuk.length})`);
console.log(`[${summaryEl.textContent.includes('18.5 ไร่') ? 'PASS' : 'FAIL'}] Summary text reflects 18.5 ไร่: ${summaryEl.textContent}`);

// 2. Current user = VP Watchara (M-03)
ctx.currentUser = ctx.defaultUsers.find(u => u.role === 'VICE_PRESIDENT');
ctx.setPlotViewFilter('MY');
const myLayersVp = ctx.communityPlotsLayerGroup.getLayers().filter(l => l.latlngs);
console.log(`[${myLayersVp.length === 1 ? 'PASS' : 'FAIL'}] MY mode as VP Watchara renders 1 plot: ${myLayersVp.length === 1} (Count: ${myLayersVp.length})`);
console.log(`[${summaryEl.textContent.includes('16.0 ไร่') ? 'PASS' : 'FAIL'}] Summary text reflects 16.0 ไร่: ${summaryEl.textContent}`);

// 3. User with zero plots (e.g. non-farmer admin or guest)
ctx.currentUser = { id: 'usr-guest', fullName: 'ผู้เยี่ยมชมระบบ', memberCode: 'GUEST-01' };
ctx.setPlotViewFilter('MY');
const myLayersGuest = ctx.communityPlotsLayerGroup.getLayers().filter(l => l.latlngs);
console.log(`[${myLayersGuest.length === 0 ? 'PASS' : 'FAIL'}] MY mode for user with 0 plots renders 0 polygons: ${myLayersGuest.length === 0}`);
console.log(`[${summaryEl.textContent === 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ' ? 'PASS' : 'FAIL'}] Zero-plot clean fallback message: ${summaryEl.textContent}`);

const sidebarEl = env.document.getElementById('plotsListContainer');
console.log(`[${sidebarEl.innerHTML.includes('คุณยังไม่มีแปลงนา') ? 'PASS' : 'FAIL'}] Sidebar container displays zero-plot empty state: true`);

// 4. Verify CSS styling rules in css/styles.css
console.log('\n--- TEST 4: CSS Stylesheet Rules in css/styles.css ---');
const css = fs.readFileSync('css/styles.css', 'utf8');
const cssRules = [
  '.plot-centroid-badge',
  '.leaflet-tooltip.plot-hover-tooltip',
  '.leaflet-popup.plot-profile-popup',
  '.plot-view-toggle-btn',
  '@media (max-width: 640px)'
];
cssRules.forEach(r => {
  const present = css.includes(r);
  console.log(`[${present ? 'PASS' : 'FAIL'}] CSS selector "${r}" present: ${present}`);
});

console.log('\n====================================================');
console.log('ADVERSARIAL VERIFICATION COMPLETE');
console.log('====================================================');
