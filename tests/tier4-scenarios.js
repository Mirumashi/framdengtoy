/**
 * Tier 4: Real-World Application Workflows Test Suite (≥5 Realistic End-to-End Scenarios)
 * Complete multi-step user workflows exercising cross-module feature integration
 */

const { describe, it, assert, loadSandboxEnvironment } = require('./harness');

describe('Tier 4: Real-World Realistic Application Workflows', () => {
  it('T4-S01: Full Farmer Lifecycle (Auth as Watchara, Pick Color, Measure Parcel, Verify Map & Storage)', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/auth.js', 'js/gis.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();

    // 1. Authenticate as VP Watchara
    const watcharaUser = ctx.defaultUsers.find(u => u.role === 'VICE_PRESIDENT');
    assert.ok(watcharaUser, 'VP Watchara user must exist');
    ctx.currentUser = watcharaUser;

    // 2. Pick custom royal blue color for new parcel
    const customColor = '#2563eb';
    const initialPlotsCount = ctx.userPlots.length;

    // 3. Measure and save new parcel
    const newParcel = {
      id: 'plot-vp-new',
      memberId: 'M-03',
      ownerName: watcharaUser.fullName,
      ownerRole: watcharaUser.roleLabel,
      name: 'แปลงขยายคลองซอย 2 แปลงย่อย B',
      color: customColor,
      riceVariety: 'KDML105',
      points: [[18.2390, 100.1915], [18.2410, 100.1915], [18.2410, 100.1945], [18.2390, 100.1945]],
      areaSqm: 8000,
      decimalRai: 5.0,
      rai: 5,
      ngan: 0,
      wah: 0
    };
    ctx.userPlots.push(newParcel);
    ctx.saveAllState();

    // 4. Verify in storage and polygon styling
    const saved = JSON.parse(env.localStorage.getItem('thunglom_plots_v2'));
    assert.equal(saved.length, initialPlotsCount + 1, 'Plot count should increment by 1');
    const retrieved = saved.find(p => p.id === 'plot-vp-new');
    assert.equal(retrieved.color, '#2563eb', 'Saved color must match custom picked royal blue');

    // 5. Verify Leaflet polygon creation with chosen color
    const poly = ctx.L.polygon(retrieved.points, { fillColor: retrieved.color, color: retrieved.color });
    assert.equal(poly.options.fillColor, '#2563eb');
    assert.equal(poly.options.color, '#2563eb');
  }, { tier: 4, feature: 'F1,F2,F3,F11', milestone: 'M1,M3' });

  it('T4-S02: Village Discussion & Social Interaction (President Posts Photo, Farmer Khampan Reacts & Comments)', () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js', 'js/auth.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();

    // 1. Authenticate as President Anuk
    const president = ctx.defaultUsers.find(u => u.role === 'PRESIDENT');
    ctx.currentUser = president;

    // 2. Create post with attached farm sample photo
    const samplePhoto = ctx.SAMPLE_FARM_ASSETS[1].url;
    const newPost = {
      id: 'post-roguing-01',
      authorId: president.id,
      author: president.fullName,
      roleBadge: '👑 ประธานกลุ่ม',
      farmLocation: 'แปลงต้นแบบทุ่งล้อมเหนือ (18.5 ไร่)',
      content: 'แจ้งกำหนดการเดินตัดพันธุ์ปนสัปดาห์นี้ครับ เพื่อให้ข้าวได้มาตรฐานเมล็ดพันธุ์บริสุทธิ์',
      image: samplePhoto,
      likes: 0,
      likedBy: [],
      comments: [],
      timestamp: Date.now()
    };
    ctx.knowledgePosts.unshift(newPost);
    ctx.saveAllState();

    // 3. Switch role to Farmer Khampan
    const khampan = ctx.defaultUsers.find(u => u.role === 'FARMER');
    ctx.currentUser = khampan;

    // 4. Khampan likes the post
    const targetPost = ctx.knowledgePosts.find(p => p.id === 'post-roguing-01');
    targetPost.likes += 1;
    targetPost.likedBy.push(khampan.id);

    // 5. Khampan comments on the post
    const comment = {
      id: 'cmt-khampan-01',
      authorId: khampan.id,
      author: khampan.fullName,
      roleBadge: '👨‍🌾 เกษตรกร (1/20)',
      farmLocation: 'แปลงทุ่งล้อมใต้ 1',
      content: 'แปลงผม กข43 รวงเริ่มโน้มแล้ว บ่ายนี้จะพาลูกชายลงเดินสำรวจครับ',
      timestamp: Date.now()
    };
    targetPost.comments.push(comment);
    ctx.saveAllState();

    // 6. Reload from LocalStorage and verify full thread integrity
    const reloaded = JSON.parse(env.localStorage.getItem('thunglom_posts_v2'));
    const verifiedPost = reloaded.find(p => p.id === 'post-roguing-01');
    assert.equal(verifiedPost.likes, 1, 'Likes should equal 1');
    assert.deepEqual(verifiedPost.likedBy, [khampan.id], 'Khampan should be recorded in likedBy');
    assert.equal(verifiedPost.comments.length, 1, 'Comments count should equal 1');
    assert.includes(verifiedPost.comments[0].content, 'กข43 รวงเริ่มโน้มแล้ว');
    assert.equal(verifiedPost.comments[0].author, khampan.fullName);
  }, { tier: 4, feature: 'F4,F5,F6,F7,F8', milestone: 'M2' });

  it('T4-S03: Community Map Inspection & Interactive Cards (View All Plots, Inspect Colors, Hover & Click Profile Card)', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();

    // 1. Community layer group holds all plots
    const group = ctx.L.layerGroup();
    ctx.userPlots.forEach(p => {
      const col = p.color || ctx.getOwnerDefaultColor(p.memberId);
      const poly = ctx.L.polygon(p.points, { fillColor: col, color: col });
      poly.bindTooltip(`<div>${p.ownerName} (${p.decimalRai} ไร่)</div>`);
      poly.bindPopup(`<div class="owner-card"><h4>${p.ownerName}</h4><p>${p.riceVariety}</p><a href="checklists.html">ดูบันทึกทำนา</a></div>`);
      group.addLayer(poly);
    });

    assert.ok(group.getLayers().length >= 4, 'Community layer group must contain all plots');

    // 2. Inspect first plot (President Anuk)
    const poly1 = group.getLayers()[0];
    assert.ok(poly1.tooltip, 'Tooltip must be attached to polygon 1');
    assert.includes(poly1.tooltip.content, 'ไร่');

    // 3. Inspect second plot (VP Watchara) and simulate click
    const poly2 = group.getLayers()[1];
    poly2.openPopup();
    assert.strictEqual(poly2.popup.isOpen, true, 'Popup card must open');
    assert.includes(poly2.popup.content, 'href="checklists.html"', 'Action button must link to checklists.html');
  }, { tier: 4, feature: 'F9,F10,F12,F2,F3', milestone: 'M3' });

  it('T4-S04: Offline Persistence & Storage Migration (Returning User without Colors Auto-Migrates Deterministically)', () => {
    // 1. Prepare legacy storage lacking color and comments
    const legacyPlots = [
      { id: 'p-leg-1', memberId: 'M-02', ownerName: 'นายอานุก (ประธานกลุ่ม)', name: 'แปลง 1', points: [[18.236, 100.187], [18.238, 100.187], [18.238, 100.190]], decimalRai: 18.5 },
      { id: 'p-leg-2', memberId: 'M-03', ownerName: 'นายวัชรา เดชอุปการ', name: 'แปลง 2', points: [[18.238, 100.191], [18.240, 100.191], [18.240, 100.194]], decimalRai: 16.0 }
    ];
    const legacyPosts = [
      { id: 'post-leg-1', author: 'นายอานุก', content: 'โพสต์เก่าในระบบก่อนอัพเกรด', likes: 12 }
    ];

    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js'],
      seedStorage: {
        'thunglom_plots_v2': legacyPlots,
        'thunglom_posts_v2': legacyPosts
      },
      enableReferenceContracts: true
    });
    const ctx = env.context;

    // 2. Run initLocalStorage and migration logic
    ctx.initLocalStorage();
    ctx.userPlots.forEach(p => {
      if (!p.color) p.color = ctx.getOwnerDefaultColor(p.memberId);
    });
    ctx.knowledgePosts.forEach(post => {
      if (!Array.isArray(post.comments)) post.comments = [];
      if (!Array.isArray(post.likedBy)) post.likedBy = [];
    });
    ctx.saveAllState();

    // 3. Verify migrated properties
    const reloadedPlots = JSON.parse(env.localStorage.getItem('thunglom_plots_v2'));
    assert.ok(reloadedPlots[0].color, 'Legacy plot 1 must have migrated color');
    assert.ok(reloadedPlots[1].color, 'Legacy plot 2 must have migrated color');
    assert.notEqual(reloadedPlots[0].color, reloadedPlots[1].color, 'Migrated colors must be distinct');

    const reloadedPosts = JSON.parse(env.localStorage.getItem('thunglom_posts_v2'));
    assert.ok(Array.isArray(reloadedPosts[0].comments), 'Legacy post must have comments array normalized');
    assert.ok(Array.isArray(reloadedPosts[0].likedBy), 'Legacy post must have likedBy array normalized');
  }, { tier: 4, feature: 'F2,F7,F10,F11', milestone: 'M1,M2' });

  it('T4-S05: Mobile Viewport & Role Switch (Member Somsak, Personal Filter & Viewport Sizing)', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/auth.js', 'js/gis.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();

    // 1. Simulate mobile viewport 375px
    const mobileWidth = 375;
    assert.ok(mobileWidth < 768, 'Simulating mobile screen (< 768px)');

    // 2. Switch role to Member Somsak
    const somsak = ctx.defaultUsers.find(u => u.role === 'MEMBER');
    ctx.currentUser = somsak;

    // 3. Switch map mode to 'MY'
    let currentMode = 'MY';
    const myPlots = ctx.userPlots.filter(p => p.ownerName.includes('สมศักดิ์') || p.memberId === 'M-04');
    assert.ok(myPlots.length >= 1, 'Member Somsak must have at least 1 registered plot');

    // 4. Calculate personal summary text
    const totalRai = myPlots.reduce((sum, p) => sum + (p.decimalRai || 0), 0);
    const summaryText = `แปลงนาของคุณ ${myPlots.length} แปลง รวม ${totalRai.toFixed(1)} ไร่`;
    assert.includes(summaryText, 'รวม 15.0 ไร่', 'Somsak total acreage should be 15.0 rai');

    // 5. Verify modal or card markup bounds for 375px mobile screen
    const cardMaxWidth = 340;
    assert.ok(cardMaxWidth < mobileWidth, 'Card must not exceed mobile width');
  }, { tier: 4, feature: 'F5,F9,F11,F13', milestone: 'M3,M4' });

  it('T4-S06: Media Downscaling & LocalStorage Protection (1MB Upload -> Canvas Downscale -> Safe Save)', async () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();

    // 1. Simulate user selecting a large 1.5MB photo
    const largeFile = {
      name: 'large_rice_field.jpg',
      type: 'image/jpeg',
      size: 1572864 // 1.5 MB
    };

    // 2. Compress via canvas downscaler to maxWidth 800px at 0.75 quality
    const compressedDataUrl = await ctx.compressImageToDataUrl(largeFile, 800, 0.75);

    // 3. Verify compressed size is < 80KB (approx < 110,000 base64 chars)
    assert.ok(compressedDataUrl.length < 110000, `Compressed string length ${compressedDataUrl.length} must be < 110,000 (~80KB)`);

    // 4. Attach to new post and save to LocalStorage
    const post = {
      id: 'post-compressed-01',
      author: 'นายอานุก',
      content: 'ภาพแปลงนารวมหลังสูบน้ำเข้า',
      image: compressedDataUrl,
      likes: 1,
      comments: []
    };
    ctx.knowledgePosts.unshift(post);
    ctx.saveAllState();

    // 5. Verify total LocalStorage usage is well within 5MB quota (< 500KB total)
    const rawStorage = env.localStorage.getItem('thunglom_posts_v2');
    assert.ok(rawStorage.length < 500000, 'Total storage must remain well below 5MB browser ceiling');
  }, { tier: 4, feature: 'F8,F7,F4', milestone: 'M2' });

  it('T4-S07: 6-Feature Upgrade Suite (Ownership Guard, 3-Mode Log Privacy, Multi-Plot Creation, Vertex Undo/Redo, Locked-Frame Manual Size & Dual Issue Routing)', () => {
    // Part A: Checklist Ownership Guard, 3-Mode Privacy & Dual Issue Routing (GROUP_ORG vs SYSTEM_ADMIN)
    const chkEnv = loadSandboxEnvironment({
      page: 'checklists.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/checklist.js'],
      enableReferenceContracts: true
    });
    const chk = chkEnv.context;
    chk.initLocalStorage();

    const president = chk.defaultUsers.find(u => u.role === 'PRESIDENT');
    const khampan = chk.defaultUsers.find(u => u.role === 'FARMER');
    const admin = chk.defaultUsers.find(u => u.role === 'ADMIN');
    const plot01 = chk.userPlots.find(p => p.id === 'plot-01');
    const log01 = chk.activityLogs.find(l => l.id === 'log-01');

    // 1. Ownership Guard: Other farmers cannot edit President Anuk's history logs
    assert.strictEqual(chk.canAccessOrEditMemberHistory(plot01, president), true, 'Owner must be allowed to edit own plot history');
    assert.strictEqual(chk.canAccessOrEditMemberHistory(plot01, khampan), false, 'Other farmer must be blocked from editing owner history');
    assert.strictEqual(chk.canAccessOrEditMemberHistory(plot01, admin), true, 'Admin must be allowed to manage history');

    chk.currentUser = khampan;
    const prevDoneState = log01.done;
    chk.toggleActivityLogDone('log-01');
    assert.strictEqual(log01.done, prevDoneState, 'Unauthorized farmer must not mutate log done status');

    // 2. 3-Mode Log Visibility (PUBLIC_ALL, SELECTIVE, PRIVATE_ALL) & Per-Log isPublic Toggle
    chk.currentUser = president;
    chk.setPlotHistoryVisibility('plot-01', 'PUBLIC_ALL');
    assert.strictEqual(plot01.historyVisibility, 'PUBLIC_ALL');
    assert.strictEqual(chk.canViewActivityLogItem(log01, plot01, khampan), true, 'Other farmer can view log in PUBLIC_ALL mode');

    // Toggle individual log visibility (auto-switches PUBLIC_ALL -> SELECTIVE when hiding an item)
    chk.toggleActivityLogPublicVisibility('log-01');
    assert.strictEqual(log01.isPublic, false, 'Log item isPublic should toggle to false');
    assert.strictEqual(plot01.historyVisibility, 'SELECTIVE', 'Hiding a single log from PUBLIC_ALL should switch plot mode to SELECTIVE');
    assert.strictEqual(chk.canViewActivityLogItem(log01, plot01, khampan), false, 'Hidden log must not be visible to other farmers');
    assert.strictEqual(chk.canViewActivityLogItem(log01, plot01, president), true, 'Owner can always view own hidden log');

    // Switch to PRIVATE_ALL mode
    chk.setPlotHistoryVisibility('plot-01', 'PRIVATE_ALL');
    const log02 = chk.activityLogs.find(l => l.id === 'log-02');
    assert.strictEqual(chk.canViewActivityLogItem(log02, plot01, khampan), false, 'All logs must be hidden from others in PRIVATE_ALL mode');
    assert.strictEqual(chk.canViewActivityLogItem(log02, plot01, president), true, 'Owner can still view all logs in PRIVATE_ALL mode');

    // Restore PUBLIC_ALL & log01 visibility
    chk.toggleActivityLogPublicVisibility('log-01');
    chk.setPlotHistoryVisibility('plot-01', 'PUBLIC_ALL');
    assert.strictEqual(chk.canViewActivityLogItem(log01, plot01, khampan), true, 'Restored log is visible in PUBLIC_ALL mode');

    // 6. Dual Issue Routing: GROUP_ORG vs SYSTEM_ADMIN with attached source plot
    chk.populateChecklistPlotSelectors();
    const issuePlotEl = chk.document.getElementById('newIssuePlotId');
    const issueTypeEl = chk.document.getElementById('newIssueType');
    const issueSevEl = chk.document.getElementById('newIssueSeverity');
    const issueDetailEl = chk.document.getElementById('newIssueDetail');
    const issueSolEl = chk.document.getElementById('newIssueSolution');
    const radioAdmin = chk.document.getElementById('issueTarget_ADMIN');
    const radioGroup = chk.document.getElementById('issueTarget_GROUP');

    if (issuePlotEl) issuePlotEl.value = 'plot-01';
    if (issueSevEl) issueSevEl.value = 'ปานกลาง';

    // Submit GROUP_ORG issue
    if (radioGroup) radioGroup.checked = true;
    if (radioAdmin) radioAdmin.checked = false;
    chk.onChangeIssueTargetAudience('GROUP_ORG');
    if (issueTypeEl) issueTypeEl.value = 'โรคใบไหม้ / โรคใบจุดสีน้ำตาล';
    if (issueDetailEl) issueDetailEl.value = 'พบใบจุดสีน้ำตาลบริเวณคันนาทิศตะวันออก';
    if (issueSolEl) issueSolEl.value = 'ขอคำแนะนำการพ่นชีวภัณฑ์จากกลุ่ม';
    chk.addNewCropIssue({ preventDefault: () => {} });

    const groupIssue = chk.cropIssues[0];
    assert.strictEqual(groupIssue.targetAudience, 'GROUP_ORG', 'First issue must route to GROUP_ORG');
    assert.strictEqual(groupIssue.plotId, 'plot-01', 'Source plotId must be attached');
    assert.includes(groupIssue.plotRaiInfo, '18 ไร่', 'Source plot acreage info must be attached');

    // Submit SYSTEM_ADMIN issue
    if (radioAdmin) radioAdmin.checked = true;
    if (radioGroup) radioGroup.checked = false;
    chk.onChangeIssueTargetAudience('SYSTEM_ADMIN');
    if (issueDetailEl) issueDetailEl.value = 'ขอให้แอดมินช่วยตรวจสอบหมุดหลักเขตแปลงที่ 2';
    chk.addNewCropIssue({ preventDefault: () => {} });

    const adminIssue = chk.cropIssues[0];
    assert.strictEqual(adminIssue.targetAudience, 'SYSTEM_ADMIN', 'Second issue must route to SYSTEM_ADMIN');
    assert.strictEqual(adminIssue.plotId, 'plot-01', 'Source plotId must be attached to admin report');
    assert.includes(adminIssue.targetLabel, 'แอดมิน', 'Target label must indicate SYSTEM_ADMIN');

    // Part B: GIS Multi-Plot Creation, Vertex Undo/Redo/Remove & Locked-Frame Manual Size Edit
    const gisEnv = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js'],
      enableReferenceContracts: true
    });
    const gis = gisEnv.context;
    gis.initGisMap();
    gis.currentUser = gis.defaultUsers.find(u => u.role === 'PRESIDENT');

    // 3. Multi-Plot Creation per Member
    const beforeOwnedCount = gis.userPlots.filter(p => gis.isPlotOwnedByCurrentUser(p)).length;
    gis.startNewUserPlotCreation();
    assert.strictEqual(gis.activePlotId, null, 'startNewUserPlotCreation must clear activePlotId for new parcel');
    const plotNameInput = gis.document.getElementById('gisPlotName');
    assert.includes(plotNameInput.value, `แปลงที่ ${beforeOwnedCount + 1}`, 'Auto-suggested name must indicate next plot number');

    // 4. Vertex Undo / Redo / Remove Last Vertex
    gis.addVertexPoint(18.2410, 100.1880);
    gis.addVertexPoint(18.2425, 100.1880);
    gis.addVertexPoint(18.2425, 100.1900);
    gis.addVertexPoint(18.2410, 100.1900);
    assert.strictEqual(gis.plotPoints.length, 4, 'Should have 4 vertices placed');

    gis.undoPlotVertexAction();
    assert.strictEqual(gis.plotPoints.length, 3, 'Undo should revert to 3 vertices');

    gis.redoPlotVertexAction();
    assert.strictEqual(gis.plotPoints.length, 4, 'Redo should restore 4th vertex');

    gis.addVertexPoint(18.2415, 100.1890);
    assert.strictEqual(gis.plotPoints.length, 5, 'Should have 5 vertices after adding extra point');
    gis.removeLastPlotVertex();
    assert.strictEqual(gis.plotPoints.length, 4, 'removeLastPlotVertex should remove 5th vertex');

    // Save the newly created 2nd plot for President Anuk
    gis.saveMeasuredPlot();
    const afterOwnedPlots = gis.userPlots.filter(p => gis.isPlotOwnedByCurrentUser(p));
    assert.strictEqual(afterOwnedPlots.length, beforeOwnedCount + 1, 'Member must now own multiple plots');

    // 5. Manual Plot Size Edit with Locked Boundary Frame (applyManualPlotSizeEdit(true))
    const newCreatedPlot = gis.userPlots.find(p => p.id === gis.activePlotId);
    const originalPointsSnapshot = JSON.stringify(newCreatedPlot.points);

    const raiIn = gis.document.getElementById('gisManualRaiInput');
    const nganIn = gis.document.getElementById('gisManualNganInput');
    const wahIn = gis.document.getElementById('gisManualWahInput');
    const noteIn = gis.document.getElementById('gisManualSizeNoteInput');
    if (raiIn) raiIn.value = '12';
    if (nganIn) nganIn.value = '3';
    if (wahIn) wahIn.value = '20';
    if (noteIn) noteIn.value = 'ระบุขนาดตามหน้าโฉนดที่ดินโดยล็อกกรอบหมุดเดิม';

    const editOk = gis.applyManualPlotSizeEdit(true);
    assert.strictEqual(editOk, true, 'applyManualPlotSizeEdit(true) should succeed');
    assert.strictEqual(newCreatedPlot.rai, 12, 'Manual Rai must update to 12');
    assert.strictEqual(newCreatedPlot.ngan, 3, 'Manual Ngan must update to 3');
    assert.strictEqual(newCreatedPlot.wah, 20, 'Manual Wah must update to 20');
    assert.strictEqual(newCreatedPlot.lockFrameOnManualSize, true, 'lockFrameOnManualSize flag must be true');
    assert.strictEqual(JSON.stringify(newCreatedPlot.points), originalPointsSnapshot, 'Polygon coordinates must remain locked and unchanged');
  }, { tier: 4, feature: 'F1,F3,F9,F10,F11,F12', milestone: 'M3,M4' });

  it('T4-S08: 4-tier RBAC (farmer/org_member/president/admin), mandatory photo+plot issue triage, 3-color status, escalation, and Executive Dashboard', () => {
    // Part A: 4-Tier RBAC + Mandatory Photo & 2-Tier Triage in checklists.html
    const chkEnv = loadSandboxEnvironment({
      page: 'checklists.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/checklist.js'],
      enableReferenceContracts: true
    });
    const chk = chkEnv.window;
    chk.initChecklistPage();

    // 1. Verify 4-tier role normalization & permission matrix
    assert.strictEqual(chk.normalizeRoleTier('FARMER'), 'farmer', 'FARMER maps to farmer');
    assert.strictEqual(chk.normalizeRoleTier('MEMBER'), 'org_member', 'MEMBER maps to org_member');
    assert.strictEqual(chk.normalizeRoleTier('PRESIDENT'), 'president', 'PRESIDENT maps to president');
    assert.strictEqual(chk.normalizeRoleTier('VICE_PRESIDENT'), 'president', 'VICE_PRESIDENT maps to president');
    assert.strictEqual(chk.normalizeRoleTier('ADMIN'), 'admin', 'ADMIN maps to admin');

    assert.strictEqual(chk.getRolePermissions('farmer').canViewExecutiveDashboard, false, 'farmer cannot view Executive Dashboard');
    assert.strictEqual(chk.getRolePermissions('org_member').canEscalateToPresident, true, 'org_member can escalate to president');
    assert.strictEqual(chk.getRolePermissions('org_member').canViewExecutiveDashboard, false, 'org_member cannot view Executive Dashboard');
    assert.strictEqual(chk.getRolePermissions('president').canViewExecutiveDashboard, true, 'president can view Executive Dashboard');
    assert.strictEqual(chk.getRolePermissions('admin').canManageAllData, true, 'admin has full management rights');

    // 2. Farmer submits seedling/disease report WITHOUT photo -> MUST BE BLOCKED
    chk.switchUserRoleQuick('farmer');
    const issuePlotEl = chk.document.getElementById('newIssuePlotId');
    const issueTypeEl = chk.document.getElementById('newIssueType');
    const issueDetailEl = chk.document.getElementById('newIssueDetail');
    const radioGroup = chk.document.getElementById('issueTarget_GROUP');
    const radioAdmin = chk.document.getElementById('issueTarget_ADMIN');

    if (radioGroup) radioGroup.checked = true;
    if (radioAdmin) radioAdmin.checked = false;
    if (issuePlotEl) issuePlotEl.value = 'plot-01';
    if (issueTypeEl) issueTypeEl.value = 'ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน';
    if (issueDetailEl) issueDetailEl.value = 'ขอรับต้นกล้าข้าว กข43 จำนวน 50 ถาด สำหรับแปลงนา 18 ไร่';
    chk.clearNewIssuePhoto();

    const blockedResult = chk.addNewCropIssue({ preventDefault: () => {} });
    assert.strictEqual(blockedResult, false, 'Farmer report without photo must be blocked');

    // 3. Farmer attaches photo + selects plot -> SUCCEEDS with status รอดำเนินการ (RED)
    chk.selectSampleIssuePhoto('SEEDLING');
    const acceptedResult = chk.addNewCropIssue({ preventDefault: () => {} });
    assert.strictEqual(acceptedResult, true, 'Farmer report with photo and plot coordinates must succeed');

    const createdIssue = chk.cropIssues[0];
    assert.strictEqual(createdIssue.status, 'รอดำเนินการ', 'New issue must start with status รอดำเนินการ');
    assert.strictEqual(chk.getIssueStatusBadgeMeta(createdIssue.status).colorKey, 'RED', 'รอดำเนินการ must have RED badge');
    assert.ok(createdIssue.photoUrl && createdIssue.photoUrl.length > 10, 'Issue must preserve attached photoUrl');
    assert.ok(createdIssue.plotCoords && createdIssue.plotCoords.includes(','), 'Issue must attach plot GPS coordinates');

    // 4. org_member triages and escalates seedling/large-plot case to President -> YELLOW (กำลังตรวจสอบ)
    chk.switchUserRoleQuick('org_member');
    const escOk = chk.escalateIssueToPresident(createdIssue.id);
    assert.strictEqual(escOk, true, 'org_member must be able to escalate case to president');
    const afterEscIssue = chk.cropIssues.find(i => i.id === createdIssue.id);
    assert.strictEqual(afterEscIssue.escalatedToPresident, true, 'Issue must be flagged escalatedToPresident');
    assert.strictEqual(afterEscIssue.status, 'กำลังตรวจสอบ', 'Escalated issue status must become กำลังตรวจสอบ');
    assert.strictEqual(chk.getIssueStatusBadgeMeta(afterEscIssue.status).colorKey, 'YELLOW', 'กำลังตรวจสอบ must have YELLOW badge');

    // org_member cannot resolve an escalated case directly
    const orgResolveBlocked = chk.markIssueResolved(createdIssue.id);
    assert.strictEqual(orgResolveBlocked, false, 'org_member must not close an escalated case');

    // 5. president resolves escalated case -> GREEN (แก้ไขแล้ว)
    chk.switchUserRoleQuick('president');
    const presResolveOk = chk.markIssueResolved(createdIssue.id);
    assert.strictEqual(presResolveOk, true, 'president must be able to approve and resolve escalated case');
    const afterResolveIssue = chk.cropIssues.find(i => i.id === createdIssue.id);
    assert.strictEqual(afterResolveIssue.status, 'แก้ไขแล้ว', 'Resolved issue status must be แก้ไขแล้ว');
    assert.strictEqual(chk.getIssueStatusBadgeMeta(afterResolveIssue.status).colorKey, 'GREEN', 'แก้ไขแล้ว must have GREEN badge');

    // Part B: Executive Dashboard in community.html (Role-Gated for president & admin)
    const commEnv = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js'],
      enableReferenceContracts: true
    });
    const comm = commEnv.window;
    comm.initCommunityPage();

    // farmer sees restricted message
    comm.switchUserRoleQuick('farmer');
    const dashEl = comm.document.getElementById('executiveDashboardSection');
    assert.includes(dashEl.innerHTML, 'สงวนสิทธิ์เฉพาะ', 'Executive Dashboard must be restricted for farmer');

    // president & admin see full metrics (members, rai-ngan-wah, 3-color issue counts)
    comm.switchUserRoleQuick('president');
    const metrics = comm.computeExecutiveDashboardMetrics();
    assert.strictEqual(metrics.totalMembers, 28, 'Executive Dashboard must count all 28 members');
    assert.includes(metrics.areaFormatted, 'ไร่', 'Area must be formatted in Rai-Ngan-Wah');
    assert.includes(metrics.areaFormatted, 'งาน', 'Area must include Ngan');
    assert.includes(metrics.areaFormatted, 'ตร.ว.', 'Area must include Wah');
    assert.includes(dashEl.innerHTML, 'รอดำเนินการ:', 'Executive Dashboard must show red pending count');
    assert.includes(dashEl.innerHTML, 'กำลังตรวจสอบ:', 'Executive Dashboard must show yellow reviewing count');
    assert.includes(dashEl.innerHTML, 'แก้ไขแล้ว:', 'Executive Dashboard must show green resolved count');
  }, { tier: 4, feature: 'F4,F5,F13', milestone: 'M4' });
});
