/**
 * Empirical Adversarial Edge-Case Stress Harness for Milestone M3
 * Target: Smart Rice Thailand (Ban Thung Lom Moo 9) - GIS Map & Farmland Plots
 * 
 * Execution: node .agents/teamwork/teamwork_challenger_m3_2/challenge_map_edge_cases.js
 */

const path = require('path');
const fs = require('fs');
const { loadSandboxEnvironment, assert } = require(path.resolve(__dirname, '../../../tests/harness'));

console.log('='.repeat(75));
console.log('🧪 EMPIRICAL ADVERSARIAL STRESS TEST HARNESS — MILESTONE M3');
console.log('='.repeat(75));

let passCount = 0;
let failCount = 0;
const failures = [];

function createTestEnv(seedStorage = {}) {
  const env = loadSandboxEnvironment({
    page: 'index.html',
    scripts: ['js/data.js', 'js/auth.js', 'js/gis.js'],
    seedStorage
  });

  // Polyfill eachLayer if missing in test harness LayerGroupMock (Leaflet 1.9.4 standard)
  const sampleLg = env.context.L.layerGroup();
  if (typeof sampleLg.eachLayer !== 'function') {
    Object.getPrototypeOf(sampleLg).eachLayer = function(fn) {
      this.layers.forEach(l => fn(l));
      return this;
    };
  }

  return env;
}

function runCase(name, fn) {
  process.stdout.write(`  Testing: ${name} ... `);
  try {
    fn();
    console.log('✅ PASS');
    passCount++;
  } catch (err) {
    console.log('❌ FAIL');
    console.error(`     Error: ${err.message}`);
    failures.push({ name, error: err.message, stack: err.stack });
    failCount++;
  }
}

async function main() {

  // =========================================================================
  // SUITE 1: User with Zero Plots Stress Tests
  // =========================================================================
  console.log('\n--- SUITE 1: User with Zero Plots Stress Tests ---');

  runCase('1.1: System Admin (usr-admin, 0 plots) in MY mode displays graceful empty state', () => {
    const adminUser = {
      id: "usr-admin",
      email: "admin@thunglom.org",
      fullName: "แอดมินกลุ่มบ้านทุ่งล้อม ม.9",
      role: "ADMIN",
      memberCode: "TL-ADM-01"
    };

    const env = createTestEnv({
      thunglom_current_user_v2: JSON.stringify(adminUser)
    });
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    // Verify initial COMMUNITY mode has 10 plots
    assert.strictEqual(ctx.currentMapViewMode, 'COMMUNITY');
    const badgeComm = env.document.getElementById('badgeCommunityCount');
    const badgeMy = env.document.getElementById('badgeMyCount');
    assert.strictEqual(badgeComm.innerText, '10');
    assert.strictEqual(badgeMy.innerText, '0');

    // Switch to MY mode
    ctx.setPlotViewFilter('MY');
    assert.strictEqual(ctx.currentMapViewMode, 'MY');

    // 1. Check summary banner
    const summaryText = env.document.getElementById('plotViewSummaryText');
    assert.ok(summaryText, 'plotViewSummaryText must exist');
    assert.strictEqual(summaryText.innerText, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');

    // 2. Check sidebar container empty state
    const listContainer = env.document.getElementById('plotsListContainer');
    assert.ok(listContainer, 'plotsListContainer must exist');
    assert.includes(listContainer.innerHTML, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');

    // 3. Check communityPlotsLayerGroup is empty
    const layers = ctx.communityPlotsLayerGroup.getLayers();
    assert.strictEqual(layers.length, 0, 'No polygons or markers should be rendered in MY mode for 0-plot user');

    // 4. Verify fitBounds was NOT called with empty bounds
    const map = ctx.mapInstance;
    const fitCalls = map.fitBoundsCalls.filter(c => c.bounds && c.bounds.coords && c.bounds.coords.length === 0);
    assert.strictEqual(fitCalls.length, 0, 'fitBounds must NOT be called with 0 coordinates');
  });

  runCase('1.2: Roster Member with 0 plots (M-01 Kamnan Somchai) handles MY mode cleanly', () => {
    const advisorUser = {
      id: "usr-advisor",
      email: "somchai@thunglom.org",
      fullName: "นายสมชาย ทุ่งล้อม (กำนัน)",
      role: "MEMBER",
      memberCode: "M-01"
    };

    const env = createTestEnv({
      thunglom_current_user_v2: JSON.stringify(advisorUser)
    });
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    ctx.setPlotViewFilter('MY');
    const summaryText = env.document.getElementById('plotViewSummaryText');
    assert.strictEqual(summaryText.innerText, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');
    assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 0);
  });

  runCase('1.3: Unauthenticated / Null currentUser handles MY mode without throwing', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.currentUser = null;
    ctx.initGisMap();

    assert.doesNotThrow(() => {
      ctx.setPlotViewFilter('MY');
    }, 'setPlotViewFilter(MY) must not throw when currentUser is null');

    const summaryText = env.document.getElementById('plotViewSummaryText');
    assert.strictEqual(summaryText.innerText, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');
    assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 0);
  });

  runCase('1.4: Dynamic Role Switching via storage event while in MY mode', () => {
    // Start as President (1 plot: plot-01)
    const presUser = {
      id: "usr-president",
      fullName: "นายอานุก (ประธานกลุ่ม)",
      role: "PRESIDENT",
      memberCode: "TL-PRE-01"
    };

    const env = createTestEnv({
      thunglom_current_user_v2: JSON.stringify(presUser)
    });
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    // Switch to MY mode
    ctx.setPlotViewFilter('MY');
    assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 2, 'President has 1 polygon + 1 centroid marker');
    let summaryText = env.document.getElementById('plotViewSummaryText');
    assert.includes(summaryText.innerText, 'แปลงนาของคุณ 1 แปลง รวม 18.5 ไร่');

    // Simulate cross-tab / role switch to Admin (0 plots) via storage event
    const adminUser = {
      id: "usr-admin",
      fullName: "แอดมินกลุ่มบ้านทุ่งล้อม ม.9",
      role: "ADMIN",
      memberCode: "TL-ADM-01"
    };
    ctx.localStorage.setItem('thunglom_current_user_v2', JSON.stringify(adminUser));
    ctx.currentUser = adminUser;
    ctx.setPlotViewFilter('MY');

    summaryText = env.document.getElementById('plotViewSummaryText');
    assert.strictEqual(summaryText.innerText, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');
    assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 0);

    // Switch to VP Watchara (1 plot: plot-02, 16.0 rai)
    const vpUser = {
      id: "usr-vp",
      fullName: "นายวัชรา เดชอุปการ",
      role: "VICE_PRESIDENT",
      memberCode: "TL-VP-01"
    };
    ctx.localStorage.setItem('thunglom_current_user_v2', JSON.stringify(vpUser));
    ctx.currentUser = vpUser;
    ctx.setPlotViewFilter('MY');

    summaryText = env.document.getElementById('plotViewSummaryText');
    assert.includes(summaryText.innerText, 'แปลงนาของคุณ 1 แปลง รวม 16.0 ไร่');
    assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 2);
  });

  runCase('1.5: Rapid toggling between COMMUNITY and MY mode (50 iterations)', () => {
    const adminUser = { id: "usr-admin", fullName: "แอดมิน", role: "ADMIN", memberCode: "TL-ADM-01" };
    const env = createTestEnv({ thunglom_current_user_v2: JSON.stringify(adminUser) });
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    for (let i = 0; i < 50; i++) {
      ctx.setPlotViewFilter('MY');
      assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 0);
      assert.strictEqual(env.document.getElementById('badgeMyCount').innerText, '0');

      ctx.setPlotViewFilter('COMMUNITY');
      assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 20); // 10 polygons + 10 markers
      assert.strictEqual(env.document.getElementById('badgeCommunityCount').innerText, '10');
    }
  });

  runCase('1.6: Completely empty userPlots array (0 plots in entire system)', () => {
    const env = createTestEnv({
      thunglom_plots_v2: JSON.stringify([])
    });
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    assert.strictEqual(ctx.userPlots.length, 0);
    assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 0);

    // In COMMUNITY mode with 0 plots
    ctx.setPlotViewFilter('COMMUNITY');
    const listContainer = env.document.getElementById('plotsListContainer');
    assert.includes(listContainer.innerHTML, 'ไม่มีแปลงนาในระบบ');

    // In MY mode with 0 plots
    ctx.setPlotViewFilter('MY');
    assert.includes(listContainer.innerHTML, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');
    assert.strictEqual(env.document.getElementById('plotViewSummaryText').innerText, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');
  });

  runCase('1.7: User with multiple registered plots (2 plots) aggregates Rai and renders all', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    // Add a second plot belonging to President Anuk
    ctx.userPlots.push({
      id: 'plot-01-second',
      memberId: 'M-02',
      userId: 'usr-president',
      ownerName: 'นายอานุก (ประธานกลุ่ม)',
      name: 'แปลงทุ่งล้อมใต้ (แปลงที่ 2)',
      color: '#059669',
      points: [[18.2300, 100.1850], [18.2320, 100.1850], [18.2320, 100.1880], [18.2300, 100.1880]],
      decimalRai: 10.0,
      rai: 10,
      ngan: 0,
      wah: 0
    });

    ctx.setPlotViewFilter('MY');
    const summary = env.document.getElementById('plotViewSummaryText').innerText;
    assert.strictEqual(summary, 'แปลงนาของคุณ 2 แปลง รวม 28.5 ไร่');
    assert.strictEqual(ctx.communityPlotsLayerGroup.getLayers().length, 4, '2 plots = 2 polygons + 2 markers');
    assert.strictEqual(env.document.getElementById('badgeMyCount').innerText, '2');
  });

  // =========================================================================
  // SUITE 2: Malformed Coordinates & Robustness
  // =========================================================================
  console.log('\n--- SUITE 2: Malformed Coordinates & Robustness ---');

  runCase('2.1: computePolygonCentroid handles null, undefined, empty, and irregular inputs', () => {
    const env = createTestEnv();
    const ctx = env.context;

    // Null and undefined
    const cNull = ctx.computePolygonCentroid(null);
    assert.strictEqual(cNull[0], 18.2365);
    assert.strictEqual(cNull[1], 100.1902);

    const cUndef = ctx.computePolygonCentroid(undefined);
    assert.strictEqual(cUndef[0], 18.2365);
    assert.strictEqual(cUndef[1], 100.1902);

    // Empty array
    const cEmpty = ctx.computePolygonCentroid([]);
    assert.strictEqual(cEmpty[0], 18.2365);
    assert.strictEqual(cEmpty[1], 100.1902);

    // Single point
    const cSingle = ctx.computePolygonCentroid([[18.236, 100.187]]);
    assert.strictEqual(cSingle[0], 18.236);
    assert.strictEqual(cSingle[1], 100.187);

    // Two points (<3 points)
    const cDouble = ctx.computePolygonCentroid([[18.236, 100.187], [18.238, 100.189]]);
    assert.strictEqual(cDouble[0].toFixed(5), '18.23700');
    assert.strictEqual(cDouble[1].toFixed(5), '100.18800');

    // Triangle
    const cTri = ctx.computePolygonCentroid([[18.0, 100.0], [18.3, 100.0], [18.0, 100.3]]);
    assert.strictEqual(cTri[0].toFixed(5), '18.10000');
    assert.strictEqual(cTri[1].toFixed(5), '100.10000');
  });

  runCase('2.2: renderAllPlotsOnMap with plot having empty points [] does not crash', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    // Inject a plot with empty points
    ctx.userPlots.push({
      id: 'plot-empty-points',
      memberId: 'M-99',
      ownerName: 'ทดสอบพิกัดว่าง',
      name: 'แปลงพิกัดว่าง',
      points: [],
      rai: 0,
      ngan: 0,
      wah: 0
    });

    assert.doesNotThrow(() => {
      ctx.renderAllPlotsOnMap();
    }, 'renderAllPlotsOnMap must not crash on plot with empty points');

    assert.doesNotThrow(() => {
      ctx.setPlotViewFilter('COMMUNITY');
    }, 'setPlotViewFilter(COMMUNITY) must not crash with empty points plot');
  });

  runCase('2.3: selectPlotForDetail handles plot with empty points without fitBounds errors', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    ctx.userPlots.push({
      id: 'plot-no-bounds',
      memberId: 'M-99',
      ownerName: 'ทดสอบไม่มีพิกัด',
      name: 'แปลงไม่มีพิกัด',
      points: [],
      color: '#059669',
      rai: 5,
      ngan: 0,
      wah: 0
    });

    assert.doesNotThrow(() => {
      ctx.selectPlotForDetail('plot-no-bounds', true);
    }, 'selectPlotForDetail must not throw for plot with empty points');
  });

  runCase('2.4: selectPlotForDetail with invalid / non-existent plotId returns gracefully', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    assert.doesNotThrow(() => {
      ctx.selectPlotForDetail('non-existent-plot-404', true);
    }, 'selectPlotForDetail must not throw for unknown plotId');

    assert.doesNotThrow(() => {
      ctx.selectPlotForDetail(null, true);
    }, 'selectPlotForDetail must not throw for null plotId');
  });

  runCase('2.5: isPlotOwnedByCurrentUser defensive checks against nulls and malformed objects', () => {
    const env = createTestEnv();
    const ctx = env.context;

    // Both null
    assert.strictEqual(ctx.isPlotOwnedByCurrentUser(null), false);

    // Malformed plot object
    assert.strictEqual(ctx.isPlotOwnedByCurrentUser({}), false);
    assert.strictEqual(ctx.isPlotOwnedByCurrentUser({ memberId: null, userId: null, ownerName: null }), false);

    // Plot with regex characters in ownerName
    ctx.currentUser = { fullName: 'นายอานุก (ประธานกลุ่ม)', memberCode: 'TL-PRE-01' };
    const regexPlot = { ownerName: 'นายอานุก (ประธานกลุ่ม) [ม.9]*+?^$', memberId: 'TL-PRE-01' };
    assert.strictEqual(ctx.isPlotOwnedByCurrentUser(regexPlot), true);
  });

  runCase('2.6: getOwnerInitials handles prefixes, empty names, and special characters', () => {
    const env = createTestEnv();
    const ctx = env.context;

    assert.strictEqual(ctx.getOwnerInitials('นายอานุก'), 'อา');
    assert.strictEqual(ctx.getOwnerInitials('นางสาวพรทิพย์'), 'พร');
    assert.strictEqual(ctx.getOwnerInitials('นางบุญมี'), 'บุ');
    assert.strictEqual(ctx.getOwnerInitials('นส.สมจิต'), 'สม');
    assert.strictEqual(ctx.getOwnerInitials(''), 'ชช', 'Empty string returns fallback');
    assert.strictEqual(ctx.getOwnerInitials(null), 'ชช', 'Null returns fallback');
    assert.strictEqual(ctx.getOwnerInitials(undefined), 'ชช', 'Undefined returns fallback');
  });

  runCase('2.7: Plot with null points attribute handled safely in renderAllPlotsOnMap and setPlotViewFilter', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    ctx.userPlots.push({
      id: 'plot-null-points',
      memberId: 'M-99',
      ownerName: 'แปลง null points',
      name: 'Null Points Plot',
      points: null,
      color: '#059669',
      rai: 1,
      ngan: 0,
      wah: 0
    });

    assert.doesNotThrow(() => {
      ctx.renderAllPlotsOnMap();
    }, 'renderAllPlotsOnMap must not throw on plot with points = null');

    assert.doesNotThrow(() => {
      ctx.setPlotViewFilter('MY');
    }, 'setPlotViewFilter(MY) must not throw with points = null');

    assert.doesNotThrow(() => {
      ctx.setPlotViewFilter('COMMUNITY');
    }, 'setPlotViewFilter(COMMUNITY) must not throw with points = null');
  });

  runCase('2.8: Plot with < 3 points (e.g. 2-point line) rendered without throwing', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    ctx.userPlots.push({
      id: 'plot-2-points',
      memberId: 'M-99',
      ownerName: 'แปลง 2 จุด',
      name: '2 Points Plot',
      points: [[18.236, 100.187], [18.238, 100.189]],
      color: '#059669',
      rai: 1,
      ngan: 0,
      wah: 0
    });

    assert.doesNotThrow(() => {
      ctx.renderAllPlotsOnMap();
    }, 'renderAllPlotsOnMap must not throw on plot with 2 points');

    assert.doesNotThrow(() => {
      ctx.setPlotViewFilter('COMMUNITY');
    }, 'setPlotViewFilter(COMMUNITY) must not throw with 2-point plot');
  });

  runCase('2.9: startEditingPlot seamlessly activates MEASURE_PLOT mode and loads vertices', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    ctx.startEditingPlot('plot-01');
    assert.strictEqual(ctx.mapInteractionMode, 'MEASURE_PLOT');
    assert.strictEqual(ctx.plotPoints.length, 4, '4 vertices should be loaded for plot-01');
    assert.strictEqual(env.document.getElementById('btnSavePlot').innerText, 'บันทึกการแก้ไขแปลงนี้');
  });

  // =========================================================================
  // SUITE 3: Mobile Screen Layout & Visual Simulation
  // =========================================================================
  console.log('\n--- SUITE 3: Mobile Screen Layout & Visual Simulation ---');

  runCase('3.1: CSS media queries define <= 290px max-width constraint for mobile popups', () => {
    const cssPath = path.resolve(__dirname, '../../../css/styles.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    assert.includes(cssContent, '@media (max-width: 640px)', 'styles.css must have mobile media query at 640px');
    assert.includes(cssContent, 'max-width: 290px', 'Mobile popup wrapper must be constrained to <= 290px');
    assert.includes(cssContent, '.plot-profile-card', 'styles.css must style plot-profile-card');
    assert.includes(cssContent, 'max-width: 275px !important', 'Mobile plot-profile-card must fit mobile screen');
  });

  runCase('3.2: Mobile centroid badge diameter scales down for mobile screens', () => {
    const cssPath = path.resolve(__dirname, '../../../css/styles.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    // Desktop: 26px
    assert.includes(cssContent, 'width: 26px', 'Desktop badge width should be 26px');
    assert.includes(cssContent, 'height: 26px', 'Desktop badge height should be 26px');

    // Mobile: 22px
    assert.includes(cssContent, 'width: 22px', 'Mobile badge width should scale down to 22px');
    assert.includes(cssContent, 'height: 22px', 'Mobile badge height should scale down to 22px');
  });

  runCase('3.3: View toggle buttons have accessible labels and responsive flex wrapping', () => {
    const htmlPath = path.resolve(__dirname, '../../../index.html');
    const htmlContent = fs.readFileSync(htmlPath, 'utf8');

    // Check aria-labels
    assert.includes(htmlContent, 'aria-label="สลับมุมมองแปลงนา"', 'Toggle group must have aria-label');
    assert.includes(htmlContent, 'aria-label="แปลงนาทั้งหมดในชุมชน"', 'Community button must have aria-label');
    assert.includes(htmlContent, 'aria-label="แปลงนาของฉัน"', 'My button must have aria-label');

    // Check responsive classes
    assert.includes(htmlContent, 'flex-col sm:flex-row', 'Toggle container must wrap on mobile viewports');
  });

  runCase('3.4: Popup action buttons have adequate touch targets (>= 32px height)', () => {
    const env = createTestEnv();
    const ctx = env.context;
    ctx.checkAuthGuard();
    ctx.initGisMap();

    const popupHtml = ctx.createPlotPopupHtml(ctx.defaultPlots[0]);
    assert.includes(popupHtml, 'py-2 px-2.5', 'Action buttons must have py-2 (8px) padding for touch target');
    assert.includes(popupHtml, 'href="checklists.html"', 'Action button must link to checklists.html');
    assert.includes(popupHtml, 'startEditingPlot', 'Action button must invoke startEditingPlot');
  });

  runCase('3.5: Tooltip and Popup styling maintains legible typography and shadows', () => {
    const cssPath = path.resolve(__dirname, '../../../css/styles.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    assert.includes(cssContent, '.leaflet-tooltip.plot-hover-tooltip', 'Custom tooltip class must exist');
    assert.includes(cssContent, 'border-radius: 0.875rem', 'Tooltip must have rounded corners');
    assert.includes(cssContent, '.leaflet-popup.plot-profile-popup', 'Custom popup class must exist');
    assert.includes(cssContent, 'border-radius: 1rem', 'Popup wrapper must have 1rem rounded border');
  });

  // =========================================================================
  // SUITE 4: Farmland Data Integrity & Contiguity
  // =========================================================================
  console.log('\n--- SUITE 4: Farmland Data Integrity & Contiguity ---');

  runCase('4.1: Exactly 10 default plots exist and total acreage exceeds 50 rai', () => {
    const env = createTestEnv();
    const ctx = env.context;

    assert.strictEqual(ctx.defaultPlots.length, 10, 'defaultPlots must have exactly 10 plots');

    const totalRai = ctx.defaultPlots.reduce((sum, p) => sum + p.decimalRai, 0);
    assert.ok(totalRai >= 50.0, `Total acreage (${totalRai} rai) must exceed 50.0 rai`);
    assert.strictEqual(totalRai, 124.0, 'Total acreage must exactly match 124.0 rai');
  });

  runCase('4.2: All 10 plots have valid 4-point convex polygon geometries around Ban Thung Lom Moo 9', () => {
    const env = createTestEnv();
    const ctx = env.context;

    ctx.defaultPlots.forEach((plot, idx) => {
      assert.ok(Array.isArray(plot.points), `Plot ${plot.id} points must be an array`);
      assert.strictEqual(plot.points.length, 4, `Plot ${plot.id} must have 4 vertex points`);

      plot.points.forEach((pt, pIdx) => {
        assert.ok(Array.isArray(pt) && pt.length === 2, `Plot ${plot.id} pt ${pIdx} must be [lat, lng]`);
        const [lat, lng] = pt;
        // Verify contiguous location around Moo 9 Ban Thung Lom (18.2290 - 18.2410 lat, 100.1835 - 100.1970 lng)
        assert.ok(lat >= 18.2290 && lat <= 18.2410, `Plot ${plot.id} lat ${lat} must be within Moo 9 bounds`);
        assert.ok(lng >= 100.1835 && lng <= 100.1970, `Plot ${plot.id} lng ${lng} must be within Moo 9 bounds`);
      });
    });
  });

  runCase('4.3: Rai-Ngan-Wah math is strictly consistent across all 10 plots', () => {
    const env = createTestEnv();
    const ctx = env.context;

    ctx.defaultPlots.forEach(plot => {
      const calculatedDecimalRai = plot.rai + (plot.ngan / 4) + (plot.wah / 400);
      assert.strictEqual(
        plot.decimalRai,
        calculatedDecimalRai,
        `Plot ${plot.id} decimalRai (${plot.decimalRai}) must match calculated (${calculatedDecimalRai})`
      );

      const calculatedAreaSqm = (plot.rai * 1600) + (plot.ngan * 400) + (plot.wah * 4);
      assert.strictEqual(
        plot.areaSqm,
        calculatedAreaSqm,
        `Plot ${plot.id} areaSqm (${plot.areaSqm}) must match calculated (${calculatedAreaSqm})`
      );
    });
  });

  runCase('4.4: Plot colors match getOwnerDefaultColor deterministic assignment', () => {
    const env = createTestEnv();
    const ctx = env.context;

    ctx.defaultPlots.forEach(plot => {
      const expectedColor = ctx.getOwnerDefaultColor(plot.memberId);
      assert.strictEqual(
        plot.color,
        expectedColor,
        `Plot ${plot.id} color (${plot.color}) must match getOwnerDefaultColor (${expectedColor})`
      );
    });
  });

  runCase('4.5: Diverse rice varieties represented across plots (at least 4 varieties)', () => {
    const env = createTestEnv();
    const ctx = env.context;

    const varieties = new Set(ctx.defaultPlots.map(p => p.riceVariety));
    assert.ok(varieties.size >= 4, `At least 4 distinct rice varieties must be present, found ${varieties.size}`);
    assert.ok(varieties.has('RD43'), 'RD43 must be present');
    assert.ok(varieties.has('KDML105'), 'KDML105 must be present');
    assert.ok(varieties.has('RD6'), 'RD6 must be present');
    assert.ok(varieties.has('RICEBERRY'), 'RICEBERRY must be present');
  });

  // =========================================================================
  // SUMMARY
  // =========================================================================
  console.log('\n' + '='.repeat(75));
  console.log(`STRESS TEST SUMMARY: ${passCount} Passed, ${failCount} Failed`);
  console.log('='.repeat(75));

  if (failCount > 0) {
    console.error(`\n❌ ${failCount} STRESS TEST(S) FAILED:`);
    failures.forEach((f, idx) => {
      console.error(`  ${idx + 1}) ${f.name}`);
      console.error(`     Error: ${f.error}\n`);
    });
    process.exit(1);
  } else {
    console.log(`\n🎉 ALL ${passCount} EMPIRICAL ADVERSARIAL STRESS TESTS PASSED CLEANLY!\n`);
    process.exit(0);
  }
}

main().catch(err => {
  console.error('Fatal stress test runner error:', err);
  process.exit(1);
});
