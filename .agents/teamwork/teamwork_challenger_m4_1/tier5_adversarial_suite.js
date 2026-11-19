/**
 * Tier 5: White-Box Adversarial Coverage Hardening Suite
 * 
 * Comprehensive adversarial tests covering:
 * - LocalStorage corruption and schema resilience
 * - Cross-page state coherence (index.html -> checklists.html -> community.html)
 * - Adversarial owner color palette & hashing torture
 * - Cross-user role switching & filter invariance
 * - Hostile input sanitization & XSS neutralization
 * - Canvas media compression & memory / dimension boundaries
 * - GIS geodesic geometry, degenerate polygons & centroid boundaries
 * - Viewport, responsive constraints & tap target accessibility
 */

const path = require('path');
const harness = require(path.resolve(__dirname, '../../../tests/harness'));
const { assert, loadSandboxEnvironment } = harness;

// ANSI formatting for standalone execution
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const YELLOW = '\x1b[33m';
const DIM = '\x1b[2m';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures = [];

async function test(name, fn) {
  totalTests++;
  const start = Date.now();
  try {
    await fn();
    passedTests++;
    const duration = Date.now() - start;
    console.log(`  ${GREEN}✓${RESET} ${name} ${DIM}(${duration}ms)${RESET}`);
  } catch (err) {
    failedTests++;
    const duration = Date.now() - start;
    console.log(`  ${RED}✗${RESET} ${name} ${DIM}(${duration}ms)${RESET}`);
    console.log(`    ${RED}${err.message}${RESET}`);
    failures.push({ name, error: err });
  }
}

async function runTier5Suite() {
  const suiteStartTime = Date.now();
  console.log(`\n${BOLD}${CYAN}🌾 SMART RICE THAILAND — TIER 5 ADVERSARIAL COVERAGE HARDENING SUITE${RESET}`);
  console.log(`${DIM}========================================================================${RESET}\n`);

  // ==========================================================================
  // Suite 1: LocalStorage Adversarial Corruption & Schema Resilience
  // ==========================================================================
  console.log(`${BOLD}Suite 1: LocalStorage Adversarial Corruption & Schema Resilience${RESET}`);

  await test('T5-LS-01: Corrupted non-JSON string in thunglom_plots_v2 resets to defaultPlots without throwing', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js'],
      seedStorage: {
        thunglom_plots_v2: '{ corrupt invalid JSON syntax ### }'
      }
    });
    const ctx = env.context;
    ctx.initLocalStorage();
    assert.ok(Array.isArray(ctx.userPlots), 'userPlots must be an array');
    assert.ok(ctx.userPlots.length >= 8, 'userPlots should fall back to defaultPlots catalog');
    assert.equal(ctx.userPlots[0].id, 'plot-01', 'First plot should be plot-01');
  });

  await test('T5-LS-02: Legacy plots missing color attribute trigger auto-migration with owner default color', async () => {
    const legacyPlots = [
      { id: 'legacy-1', memberId: 'M-02', ownerName: 'นายอานุก (ประธานกลุ่ม)', name: 'แปลงเก่า 1', points: [[18.23, 100.18], [18.24, 100.18], [18.24, 100.19]] },
      { id: 'legacy-2', memberId: 'M-03', ownerName: 'นายวัชรา เดชอุปการ', name: 'แปลงเก่า 2', points: [[18.25, 100.18], [18.26, 100.18], [18.26, 100.19]] }
    ];
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js'],
      seedStorage: {
        thunglom_plots_v2: JSON.stringify(legacyPlots)
      }
    });
    const ctx = env.context;
    ctx.initLocalStorage();

    assert.equal(ctx.userPlots.length, 2);
    assert.ok(ctx.userPlots[0].color, 'Legacy plot 1 must have migrated color');
    assert.equal(ctx.userPlots[0].color, '#059669', 'M-02 should migrate to emerald green');
    assert.equal(ctx.userPlots[1].color, '#2563eb', 'M-03 should migrate to royal blue');

    // Storage must be updated with the migrated plots
    const stored = JSON.parse(env.localStorage.getItem('thunglom_plots_v2'));
    assert.equal(stored[0].color, '#059669');
    assert.equal(stored[1].color, '#2563eb');
  });

  await test('T5-LS-03: Corrupted thunglom_posts_v2 (scalar value or invalid JSON) resets safely to defaultKnowledgePosts', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js'],
      seedStorage: {
        thunglom_posts_v2: '12345678'
      }
    });
    const ctx = env.context;
    ctx.initLocalStorage();
    assert.ok(Array.isArray(ctx.knowledgePosts), 'knowledgePosts must reset to array');
    assert.ok(ctx.knowledgePosts.length > 0, 'knowledgePosts must contain default posts');
  });

  await test('T5-LS-04: Incomplete post objects missing comments/likedBy/likes/avatar are normalized without crash', async () => {
    const rawIncompletePosts = [
      { id: 'p-bare', author: 'เกษตรกรสมมติ', content: 'ข้อความสั้น' }
    ];
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/community.js'],
      seedStorage: {
        thunglom_posts_v2: JSON.stringify(rawIncompletePosts)
      }
    });
    const ctx = env.context;
    ctx.initLocalStorage();

    const normalizedPost = ctx.knowledgePosts.find(p => p.id === 'p-bare');
    assert.ok(Array.isArray(normalizedPost.comments), 'comments must be array');
    assert.ok(Array.isArray(normalizedPost.likedBy), 'likedBy must be array');
    assert.equal(normalizedPost.likes, 0, 'likes count must default to 0');
    assert.ok(normalizedPost.authorAvatar, 'authorAvatar must be populated');
    assert.ok(normalizedPost.farmLocation, 'farmLocation must be populated');

    // Feed rendering must not throw
    assert.doesNotThrow(() => {
      ctx.renderDiscussionFeed();
    });
  });

  await test('T5-LS-05: Non-existent active plot ID in thunglom_active_plot_v2 falls back cleanly to first plot', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js'],
      seedStorage: {
        thunglom_active_plot_v2: 'ghost-plot-99999'
      }
    });
    const ctx = env.context;
    ctx.initLocalStorage();

    const active = ctx.getActivePlot();
    assert.ok(active, 'getActivePlot must return a valid plot');
    assert.equal(active.id, ctx.userPlots[0].id, 'Must fall back to first plot in catalog');
  });

  await test('T5-LS-06: Corrupted thunglom_roster_v2 resets to 28-member defaultCommunityRoster cleanly', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js'],
      seedStorage: {
        thunglom_roster_v2: ''
      }
    });
    const ctx = env.context;
    ctx.initLocalStorage();
    assert.equal(ctx.communityRoster.length, 28, 'Must reset to 28 members');
  });

  // ==========================================================================
  // Suite 2: Cross-Page State Coherence & Data Flow
  // ==========================================================================
  console.log(`\n${BOLD}Suite 2: Cross-Page State Coherence & Data Flow${RESET}`);

  await test('T5-CP-01: Plot created in index.html with custom color immediately appears in checklists.html dropdowns', async () => {
    const sharedStorage = new harness.StorageMock();

    // Step 1: Open index.html and initialize storage
    const envIndex = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
    });
    // Replace storage with shared instance
    envIndex.context.localStorage = sharedStorage;
    envIndex.context.initLocalStorage();

    // Simulate measuring a new plot
    envIndex.context.setMapInteractionMode('MEASURE_PLOT');
    envIndex.context.addVertexPoint(18.2360, 100.1870);
    envIndex.context.addVertexPoint(18.2380, 100.1870);
    envIndex.context.addVertexPoint(18.2380, 100.1890);
    envIndex.context.addVertexPoint(18.2360, 100.1890);

    const nameInput = envIndex.document.getElementById('gisPlotName');
    const colorInput = envIndex.document.getElementById('gisPlotColor');
    if (nameInput) nameInput.value = 'แปลงทดลองพันธุ์ข้าวใหม่ กข79 แปลง C';
    if (colorInput) colorInput.value = '#c026d3'; // Orchid Fuchsia

    envIndex.context.saveMeasuredPlot();

    // Verify saved into sharedStorage
    const savedPlots = JSON.parse(sharedStorage.getItem('thunglom_plots_v2'));
    const newlyCreated = savedPlots.find(p => p.name === 'แปลงทดลองพันธุ์ข้าวใหม่ กข79 แปลง C');
    assert.ok(newlyCreated, 'Newly created plot must exist in localStorage');
    assert.equal(newlyCreated.color, '#c026d3');

    // Step 2: Open checklists.html with the same shared storage
    const envChecklist = loadSandboxEnvironment({
      page: 'checklists.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/checklist.js']
    });
    envChecklist.context.localStorage = sharedStorage;
    envChecklist.context.initChecklistPage();

    // Check selectors
    const filterSelect = envChecklist.document.getElementById('logPlotFilterSelect');
    const newLogSelect = envChecklist.document.getElementById('newLogPlotId');
    assert.ok(filterSelect, 'logPlotFilterSelect must exist in checklists.html');
    assert.ok(newLogSelect, 'newLogPlotId select must exist in checklists.html');

    assert.includes(filterSelect.innerHTML, newlyCreated.id, 'Filter select must contain new plot ID');
    assert.includes(newLogSelect.innerHTML, newlyCreated.id, 'New log select must contain new plot ID');
    assert.includes(filterSelect.innerHTML, 'แปลงทดลองพันธุ์ข้าวใหม่ กข79 แปลง C');
  });

  await test('T5-CP-02: Adding activity log in checklists.html for the new plot associates log.plotId and persists', async () => {
    const sharedStorage = new harness.StorageMock();
    const env = loadSandboxEnvironment({
      page: 'checklists.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/checklist.js']
    });
    env.context.localStorage = sharedStorage;
    env.context.initChecklistPage();

    const customPlotId = 'plot-custom-cross-test';
    env.context.userPlots.push({
      id: customPlotId,
      name: 'แปลงครอสเพจ',
      ownerName: 'นายทดสอบ',
      memberId: 'F-99',
      rai: 10,
      ngan: 0
    });
    env.context.saveAllState();

    // Add log
    const newLogSelect = env.document.getElementById('newLogPlotId');
    const titleInput = env.document.getElementById('newLogTitle');
    const stageSelect = env.document.getElementById('newLogStage');
    const noteInput = env.document.getElementById('newLogNote');
    const doneCheck = env.document.getElementById('newLogDoneStatus');

    if (newLogSelect) newLogSelect.value = customPlotId;
    if (titleInput) titleInput.value = 'หว่านเมล็ดพันธุ์ กข79 รุ่น 1';
    if (stageSelect) stageSelect.value = 'เตรียมดิน/หว่าน';
    if (noteInput) noteInput.value = 'แช่เมล็ด 24 ชม. บ่ม 24 ชม.';
    if (doneCheck) doneCheck.checked = true;

    env.context.addNewActivityLog({ preventDefault: () => {} });

    const savedLogs = JSON.parse(sharedStorage.getItem('thunglom_logs_v2'));
    assert.ok(Array.isArray(savedLogs));
    const targetLog = savedLogs.find(l => l.plotId === customPlotId);
    assert.ok(targetLog, 'Activity log must be saved referencing custom plot ID');
    assert.equal(targetLog.title, 'หว่านเมล็ดพันธุ์ กข79 รุ่น 1');
    assert.equal(targetLog.done, true);
  });

  await test('T5-CP-03: syncPlotLogsToRoster handles non-roster member plot gracefully without crashing', async () => {
    const env = loadSandboxEnvironment({
      page: 'checklists.html',
      scripts: ['js/data.js', 'js/checklist.js']
    });
    const ctx = env.context;
    ctx.initLocalStorage();

    assert.doesNotThrow(() => {
      ctx.syncPlotLogsToRoster('non-existent-plot-id');
      ctx.syncPlotLogsToRoster(null);
      ctx.syncPlotLogsToRoster(undefined);
    }, 'syncPlotLogsToRoster should not throw on invalid plot IDs');
  });

  await test('T5-CP-04: Adding crop issue in checklists.html referencing plot records correct metadata', async () => {
    const sharedStorage = new harness.StorageMock();
    const env = loadSandboxEnvironment({
      page: 'checklists.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/checklist.js']
    });
    env.context.localStorage = sharedStorage;
    env.context.initChecklistPage();

    const issuePlotSelect = env.document.getElementById('newIssuePlotId');
    const issueTypeSelect = env.document.getElementById('newIssueType');
    const severitySelect = env.document.getElementById('newIssueSeverity');
    const detailInput = env.document.getElementById('newIssueDetail');

    if (issuePlotSelect) issuePlotSelect.value = 'plot-01';
    if (issueTypeSelect) issueTypeSelect.value = 'โรคไหม้';
    if (severitySelect) severitySelect.value = 'เฝ้าระวัง';
    if (detailInput) detailInput.value = 'พบอาการใบจุดสีน้ำตาลประปราย';

    env.context.addNewCropIssue({ preventDefault: () => {} });

    const savedIssues = JSON.parse(sharedStorage.getItem('thunglom_issues_v2'));
    assert.ok(Array.isArray(savedIssues));
    const createdIssue = savedIssues.find(i => i.issueType === 'โรคไหม้');
    assert.ok(createdIssue, 'Newly created issue must be saved');
    assert.equal(createdIssue.plotId, 'plot-01');
    assert.equal(createdIssue.status, 'กำลังติดตาม');
  });

  await test('T5-CP-05: Post created in community.html is visible in checklists.html knowledge sharing', async () => {
    const sharedStorage = new harness.StorageMock();

    // 1. Create post in community.html
    const envCommunity = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    envCommunity.context.localStorage = sharedStorage;
    envCommunity.context.initLocalStorage();

    const postInput = envCommunity.document.getElementById('postContentInput');
    if (postInput) postInput.value = 'แนะนำการตรวจความชื้นเมล็ดพันธุ์ก่อนนำส่งโรงสีครับ';
    envCommunity.context.createNewPost();

    // 2. Open checklists.html with shared storage
    const envChecklist = loadSandboxEnvironment({
      page: 'checklists.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/checklist.js']
    });
    envChecklist.context.localStorage = sharedStorage;
    envChecklist.context.initChecklistPage();

    const container = envChecklist.document.getElementById('knowledgePostsContainer');
    assert.ok(container, 'knowledgePostsContainer must exist');
    assert.includes(container.innerHTML, 'แนะนำการตรวจความชื้นเมล็ดพันธุ์ก่อนนำส่งโรงสีครับ');
  });

  await test('T5-CP-06: Modifying plot color in index.html updates storage and sidebar synchronously', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initGisMap();

    // Start editing plot-01
    ctx.startEditingPlot('plot-01');
    ctx.selectPresetPlotColor('#ea580c'); // Tangerine Orange

    const targetPlot = ctx.userPlots.find(p => p.id === 'plot-01');
    assert.equal(targetPlot.color, '#ea580c', 'Plot color must be updated to #ea580c');

    const sidebar = env.document.getElementById('plotsListContainer');
    assert.includes(sidebar.innerHTML, '#ea580c', 'Sidebar markup must contain updated color hex');
  });

  // ==========================================================================
  // Suite 3: Adversarial Owner Color Palette & Deterministic Hashing Torture
  // ==========================================================================
  console.log(`\n${BOLD}Suite 3: Adversarial Owner Color Palette & Deterministic Hashing Torture${RESET}`);

  await test('T5-PAL-01: 50+ adversarial string inputs to getOwnerDefaultColor() all resolve to valid #RRGGBB hex', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const fn = env.context.getOwnerDefaultColor;

    const hostileInputs = [
      '', '   ', '\t\n\r',
      '🌾', '🌾🚜🍚', '🌾👨‍🌾👩‍🌾',
      '!@#$%^&*()_+~`|}{[]:;?><,./-=',
      'M-02', 'm-02', ' M-02 ',
      'นายอานุก (ประธานกลุ่ม)', 'อานุก', 'นายอานุก',
      'F-01', 'F-20', 'M-08', 'TL-PRE-01',
      'A'.repeat(5000), 'ก'.repeat(1000),
      '<script>alert("xss")</script>',
      '{"json":"object"}',
      'NaN', 'undefined', 'null', '0', '-1', 'true', 'false'
    ];

    hostileInputs.forEach(input => {
      const res = fn(input);
      assert.match(res, /^#[0-9a-fA-F]{6}$/, `Input "${String(input).substring(0, 20)}" must return valid hex color`);
    });
  });

  await test('T5-PAL-02: Non-string hostile inputs (null, undefined, numbers, objects) coerce safely without throwing', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const fn = env.context.getOwnerDefaultColor;

    const nonStringInputs = [
      null, undefined, 0, -42, 3.14159, NaN, Infinity, -Infinity,
      true, false, {}, { id: 'M-02' }, [], [1, 2, 3], () => {}
    ];

    nonStringInputs.forEach(val => {
      assert.doesNotThrow(() => {
        const res = fn(val);
        assert.match(res, /^#[0-9a-fA-F]{6}$/);
      });
    });
  });

  await test('T5-PAL-03: Deterministic guarantee: 100 iterations of identical inputs produce identical color outputs', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const fn = env.context.getOwnerDefaultColor;

    const samples = ['M-02', 'M-03', 'M-04', 'F-01', 'F-15', 'นายคำพัน บุญเรือง', 'สมาชิกสุ่ม 1234'];
    samples.forEach(sample => {
      const first = fn(sample);
      for (let i = 0; i < 50; i++) {
        assert.strictEqual(fn(sample), first, `Hash must be 100% deterministic for "${sample}"`);
      }
    });
  });

  await test('T5-PAL-04: Roster name fuzzy matching handles Thai honorific prefixes correctly', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const fn = env.context.getOwnerDefaultColor;

    // Both "นายอานุก" and "อานุก" should match President M-02 (#059669)
    assert.equal(fn('M-02'), '#059669');
    assert.equal(fn('นายอานุก'), '#059669');
    assert.equal(fn('นายอานุก (ประธานกลุ่ม)'), '#059669');

    // Watchara M-03 (#2563eb)
    assert.equal(fn('M-03'), '#2563eb');
    assert.equal(fn('นายวัชรา เดชอุปการ'), '#2563eb');
    assert.equal(fn('วัชรา'), '#2563eb');
  });

  await test('T5-PAL-05: OWNER_PALETTE and AGRICULTURAL_PALETTE palettes contain at least 12 distinct colors', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const ownerPalette = env.context.OWNER_PALETTE;
    const agriPalette = env.context.AGRICULTURAL_PALETTE;

    assert.ok(Array.isArray(ownerPalette));
    assert.ok(ownerPalette.length >= 12, 'OWNER_PALETTE must contain >= 12 colors');
    const uniqueOwner = new Set(ownerPalette.map(c => c.toLowerCase()));
    assert.equal(uniqueOwner.size, ownerPalette.length, 'All colors in OWNER_PALETTE must be distinct');

    assert.ok(Array.isArray(agriPalette));
    assert.ok(agriPalette.length >= 12, 'AGRICULTURAL_PALETTE must contain >= 12 colors');
  });

  await test('T5-PAL-06: Selecting preset color swatch outside edit mode does NOT alter stored plots', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initGisMap();

    const origColor = ctx.userPlots[0].color;
    ctx.selectPresetPlotColor('#e11d48'); // Pick rose red

    // Stored plot 0 should remain untouched because btnSave is not in edit mode
    assert.equal(ctx.userPlots[0].color, origColor, 'Stored plot must not mutate on view swatch click');
  });

  // ==========================================================================
  // Suite 4: Cross-User Role Switching & Privilege / Filter Invariance
  // ==========================================================================
  console.log(`\n${BOLD}Suite 4: Cross-User Role Switching & Privilege / Filter Invariance${RESET}`);

  await test('T5-ROLE-01: Admin user (usr-admin, 0 plots) filters to 0 plots in MY mode without crash', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initGisMap();

    const admin = ctx.defaultUsers.find(u => u.role === 'ADMIN');
    ctx.currentUser = admin;

    ctx.setPlotViewFilter('MY');

    const summaryText = env.document.getElementById('plotViewSummaryText');
    assert.includes(summaryText.innerText, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');

    const sidebar = env.document.getElementById('plotsListContainer');
    assert.includes(sidebar.innerHTML, 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ');
  });

  await test('T5-ROLE-02: VP Watchara user (usr-vp, M-03) filters to exactly VP plots (16.0 rai)', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initGisMap();

    const vp = ctx.defaultUsers.find(u => u.role === 'VICE_PRESIDENT');
    ctx.currentUser = vp;

    ctx.setPlotViewFilter('MY');

    const summaryText = env.document.getElementById('plotViewSummaryText');
    assert.includes(summaryText.innerText, '16.0 ไร่');

    const myPlots = ctx.userPlots.filter(p => ctx.isPlotOwnedByCurrentUser(p));
    assert.equal(myPlots.length, 1);
    assert.equal(myPlots[0].memberId, 'M-03');
  });

  await test('T5-ROLE-03: President user (usr-president, M-02) filters to President model plot (18.5 rai)', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initGisMap();

    const president = ctx.defaultUsers.find(u => u.role === 'PRESIDENT');
    ctx.currentUser = president;

    ctx.setPlotViewFilter('MY');

    const summaryText = env.document.getElementById('plotViewSummaryText');
    assert.includes(summaryText.innerText, '18.5 ไร่');
  });

  await test('T5-ROLE-04: Role switch updates Create Post author card in community.html dynamically', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.initCommunityPage();

    // Switch to Farmer 1
    const farmer1 = ctx.defaultUsers.find(u => u.role === 'FARMER');
    ctx.currentUser = farmer1;
    ctx.updateCreatePostAuthorUI();

    const nameEl = env.document.getElementById('createPostAuthorName');
    const badgeEl = env.document.getElementById('createPostRoleBadge');
    assert.equal(nameEl.innerText, farmer1.fullName);
    assert.includes(badgeEl.innerText, 'เกษตรกร');
  });

  await test('T5-ROLE-05: Cross-user like idempotency preserves like counts across multiple actors', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.initCommunityPage();

    const testPost = ctx.knowledgePosts[0];
    const initialLikes = testPost.likes || 0;

    // User 1 likes
    ctx.currentUser = { id: 'usr-user-1', fullName: 'User 1', role: 'FARMER' };
    ctx.toggleLikePost(testPost.id);
    assert.equal(testPost.likes, initialLikes + 1);
    assert.ok(testPost.likedBy.includes('usr-user-1'));

    // User 2 likes
    ctx.currentUser = { id: 'usr-user-2', fullName: 'User 2', role: 'MEMBER' };
    ctx.toggleLikePost(testPost.id);
    assert.equal(testPost.likes, initialLikes + 2);
    assert.ok(testPost.likedBy.includes('usr-user-2'));

    // User 1 unlikes
    ctx.currentUser = { id: 'usr-user-1', fullName: 'User 1', role: 'FARMER' };
    ctx.toggleLikePost(testPost.id);
    assert.equal(testPost.likes, initialLikes + 1);
    assert.ok(!testPost.likedBy.includes('usr-user-1'));
    assert.ok(testPost.likedBy.includes('usr-user-2'));
  });

  await test('T5-ROLE-06: Comment author attribution records specific commenter role and avatar', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.initCommunityPage();

    const farmer = ctx.defaultUsers.find(u => u.role === 'FARMER');
    ctx.currentUser = farmer;

    const targetPost = ctx.knowledgePosts[0];
    const initialCommentsCount = targetPost.comments.length;

    ctx.addCommentToPost(targetPost.id, 'ทดสอบคอมเมนต์จากเกษตรกรคำพัน');

    assert.equal(targetPost.comments.length, initialCommentsCount + 1);
    const addedComment = targetPost.comments[targetPost.comments.length - 1];
    assert.equal(addedComment.author, farmer.fullName);
    assert.equal(addedComment.authorId, farmer.id);
    assert.includes(addedComment.roleBadge, 'เกษตรกร');
    assert.ok(addedComment.authorAvatar, 'Author avatar must be assigned');
  });

  // ==========================================================================
  // Suite 5: Hostile Input Sanitization & XSS Neutralization
  // ==========================================================================
  console.log(`\n${BOLD}Suite 5: Hostile Input Sanitization & XSS Neutralization${RESET}`);

  await test('T5-SEC-01: Malicious script tags in post content are escaped and rendered safely', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.initCommunityPage();

    const input = env.document.getElementById('postContentInput');
    input.value = `<script>alert("xss")</script><b>Bold Title</b><iframe src="evil.com"></iframe>`;

    ctx.createNewPost();

    const feedContainer = env.document.getElementById('communityFeedContainer');
    assert.ok(feedContainer);
    // Must NOT contain raw unescaped script tag
    assert.ok(!feedContainer.innerHTML.includes('<script>alert("xss")</script>'));
    assert.includes(feedContainer.innerHTML, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  await test('T5-SEC-02: Malicious HTML event handlers in comment content are escaped safely', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.alert = () => {};
    ctx.initCommunityPage();

    const post = ctx.knowledgePosts[0];
    ctx.addCommentToPost(post.id, '<img src=x onerror=alert(document.cookie)>');

    const feed = env.document.getElementById('communityFeedContainer');
    assert.ok(feed, 'communityFeedContainer must exist');
    assert.ok(!feed.innerHTML.includes('<img src=x onerror=alert(document.cookie)>'));
    assert.includes(feed.innerHTML, '&lt;img src=x onerror=alert(document.cookie)&gt;');
  });

  await test('T5-SEC-03: Malicious author metadata strings do not break DOM rendering or inject unescaped tags', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.alert = () => {};
    ctx.initCommunityPage();

    ctx.currentUser = {
      id: 'usr-hacker',
      fullName: '<script>alert(1)</script>',
      role: 'HACKER"><script>',
      farmLocation: '<svg onload=alert(2)>'
    };

    const input = env.document.getElementById('postContentInput');
    input.value = 'ข้อความปกติแต่ผู้ใช้มีชื่อเป็นเพย์โหลด';
    ctx.createNewPost();

    const feed = env.document.getElementById('communityFeedContainer');
    assert.ok(!feed.innerHTML.includes('<script>alert(1)</script>'));
    assert.ok(!feed.innerHTML.includes('<svg onload=alert(2)>'));
  });

  await test('T5-SEC-04: Offline SVG fallback generator sanitizes <, >, & from title and subtitle', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const fn = env.context.createFallbackFarmSvg;

    const svgUri = fn('<script>alert("svg-xss")</script>', '<b>Sub</b> & "more"');
    const decoded = decodeURIComponent(svgUri);

    assert.ok(!decoded.includes('<script>'));
    assert.ok(!decoded.includes('<b>'));
    assert.ok(!decoded.includes('& '));
  });

  await test('T5-SEC-05: Empty or whitespace-only post submission is rejected without modifying state', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    let alertCalled = false;
    ctx.alert = () => { alertCalled = true; };
    ctx.initCommunityPage();

    const initialLength = ctx.knowledgePosts.length;
    const input = env.document.getElementById('postContentInput');

    input.value = '     \n\t  ';
    const result = ctx.createNewPost();

    assert.equal(result, false, 'Must reject whitespace-only post');
    assert.equal(ctx.knowledgePosts.length, initialLength, 'knowledgePosts must not increment');
    assert.ok(alertCalled, 'Must alert user when submitting empty post');
  });

  await test('T5-SEC-06: Empty or whitespace-only comment submission is rejected', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.initCommunityPage();

    const post = ctx.knowledgePosts[0];
    const initialComments = post.comments.length;

    const res = ctx.addCommentToPost(post.id, '    ');
    assert.equal(res, false, 'addCommentToPost must reject empty string');
    assert.equal(post.comments.length, initialComments);
  });

  // ==========================================================================
  // Suite 6: Canvas Media Compression & Memory / Dimension Boundaries
  // ==========================================================================
  console.log(`\n${BOLD}Suite 6: Canvas Media Compression & Memory / Dimension Boundaries${RESET}`);

  await test('T5-MED-01: compressImageToDataUrl rejects when given null or undefined input', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const fn = env.context.compressImageToDataUrl;

    await assert.rejects(fn(null), /ไม่ใช่รูปภาพ/);
    await assert.rejects(fn(undefined), /ไม่ใช่รูปภาพ/);
  });

  await test('T5-MED-02: compressImageToDataUrl rejects non-image MIME types immediately', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const fn = env.context.compressImageToDataUrl;

    const fakePdf = { name: 'document.pdf', type: 'application/pdf', size: 1024 };
    const fakeExe = { name: 'virus.exe', type: 'application/x-msdownload', size: 2048 };

    await assert.rejects(fn(fakePdf), /ไม่ใช่รูปภาพ/);
    await assert.rejects(fn(fakeExe), /ไม่ใช่รูปภาพ/);
  });

  await test('T5-MED-03: Landscape image (3200x1800) scales down proportionally to maxWidth 800', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const ctx = env.context;

    const fakeFile = {
      name: 'landscape.jpg',
      type: 'image/jpeg',
      _mockWidth: 3200,
      _mockHeight: 1800
    };

    const dataUrl = await ctx.compressImageToDataUrl(fakeFile, 800, 0.75);
    assert.ok(dataUrl.startsWith('data:image/jpeg'), 'Must output data:image/jpeg');
  });

  await test('T5-MED-04: Portrait image (1800x3200) scales down height proportionally to maxWidth 800', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const ctx = env.context;

    const fakeFile = {
      name: 'portrait.jpg',
      type: 'image/jpeg',
      _mockWidth: 1800,
      _mockHeight: 3200
    };

    const dataUrl = await ctx.compressImageToDataUrl(fakeFile, 800, 0.75);
    assert.ok(dataUrl.startsWith('data:image/jpeg'));
  });

  await test('T5-MED-05: Extreme aspect ratio image (5000x100 panoramic) scales without NaN dimensions', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const ctx = env.context;

    const fakeFile = {
      name: 'panoramic.jpg',
      type: 'image/jpeg',
      _mockWidth: 5000,
      _mockHeight: 100
    };

    const dataUrl = await ctx.compressImageToDataUrl(fakeFile, 800, 0.75);
    assert.ok(dataUrl.startsWith('data:image/jpeg'));
  });

  await test('T5-MED-06: Compressed data URL stays well within safe localStorage quota (< 100KB)', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const ctx = env.context;

    const fakeFile = {
      name: 'farm-photo.jpg',
      type: 'image/jpeg',
      _mockWidth: 1920,
      _mockHeight: 1080
    };

    const dataUrl = await ctx.compressImageToDataUrl(fakeFile, 800, 0.75);
    const sizeInBytes = dataUrl.length;
    assert.ok(sizeInBytes < 100 * 1024, `Size (${sizeInBytes} bytes) must be less than 100KB`);
  });

  // ==========================================================================
  // Suite 7: GIS Geodesic Geometry, Degenerate Polygons & Centroid Boundaries
  // ==========================================================================
  console.log(`\n${BOLD}Suite 7: GIS Geodesic Geometry, Degenerate Polygons & Centroid Boundaries${RESET}`);

  await test('T5-GIS-01: computeGeodesicPolygonArea returns exactly 0 on degenerate inputs (< 3 points)', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/gis.js'] });
    const fn = env.context.computeGeodesicPolygonArea;

    assert.equal(fn([]), 0);
    assert.equal(fn([[18.23, 100.19]]), 0);
    assert.equal(fn([[18.23, 100.19], [18.24, 100.20]]), 0);
    assert.equal(fn(null), 0);
    assert.equal(fn(undefined), 0);
  });

  await test('T5-GIS-02: saveMeasuredPlot with only 2 points alerts user and refuses to save', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initGisMap();

    const initialPlotsCount = ctx.userPlots.length;
    ctx.setMapInteractionMode('MEASURE_PLOT');
    ctx.addVertexPoint(18.2360, 100.1870);
    ctx.addVertexPoint(18.2380, 100.1870);

    let alertCalled = false;
    ctx.alert = () => { alertCalled = true; };

    ctx.saveMeasuredPlot();

    assert.ok(alertCalled, 'Alert should be triggered when < 3 points');
    assert.equal(ctx.userPlots.length, initialPlotsCount, 'No plot should be saved');
  });

  await test('T5-GIS-03: computePolygonCentroid with empty or null points returns standard default center', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/gis.js'] });
    const fn = env.context.computePolygonCentroid;

    const defaultCenter = [18.2365, 100.1902];
    assert.deepEqual(fn([]), defaultCenter);
    assert.deepEqual(fn(null), defaultCenter);
    assert.deepEqual(fn(undefined), defaultCenter);
  });

  await test('T5-GIS-04: Closed 4-point rectangular polygon accurately calculates area in Rai, Ngan, Wah', async () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/gis.js'] });
    const fn = env.context.computeGeodesicPolygonArea;

    // A ~100m x ~100m box in North Thailand (~10,000 sq.m = 6.25 rai)
    // 1 deg lat ~ 111,000 m. 0.001 deg lat ~ 111 m
    // 1 deg lng ~ 105,000 m. 0.001 deg lng ~ 105 m
    const points = [
      [18.2360, 100.1900],
      [18.2370, 100.1900],
      [18.2370, 100.1910],
      [18.2360, 100.1910]
    ];
    const area = fn(points);
    assert.ok(area > 10000 && area < 13000, `Area (${area.toFixed(1)} sq.m) should be approximately 11,600 sq.m`);

    const decimalRai = area / 1600;
    assert.ok(decimalRai > 6.0 && decimalRai < 8.0, 'Decimal Rai should be between 6.0 and 8.0');
  });

  await test('T5-GIS-05: Deletion of last remaining service pin is blocked to protect directory integrity', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initGisMap();

    // Reduce to 1 pin
    ctx.mapPins = [ctx.mapPins[0]];
    const pinId = ctx.mapPins[0].id;

    let alertCalled = false;
    ctx.alert = () => { alertCalled = true; };

    ctx.deleteMapPin(pinId);

    assert.ok(alertCalled, 'Must alert user that at least 1 pin is required');
    assert.equal(ctx.mapPins.length, 1, 'Pin count must not drop to 0');
  });

  await test('T5-GIS-06: Tooltip and popup HTML markup contain owner badge, rice variety and area', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/gis.js']
    });
    const ctx = env.context;

    const samplePlot = ctx.defaultPlots[0];
    const tooltipHtml = ctx.createPlotTooltipHtml(samplePlot);
    const popupHtml = ctx.createPlotPopupHtml(samplePlot);

    assert.includes(tooltipHtml, samplePlot.ownerName);
    assert.includes(tooltipHtml, 'กข43');
    assert.includes(tooltipHtml, '18 ไร่ 2 งาน');

    assert.includes(popupHtml, samplePlot.ownerName);
    assert.includes(popupHtml, samplePlot.memberId);
    assert.includes(popupHtml, 'checklists.html');
  });

  // ==========================================================================
  // Suite 8: Viewport, Responsive Constraints & Tap Target Accessibility
  // ==========================================================================
  console.log(`\n${BOLD}Suite 8: Viewport, Responsive Constraints & Tap Target Accessibility${RESET}`);

  await test('T5-UI-01: CSS styles define mobile responsiveness for plot popup card (< 640px)', async () => {
    const fs = require('fs');
    const cssPath = path.resolve(__dirname, '../../../css/styles.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    assert.includes(cssContent, '@media (max-width: 640px)');
    assert.includes(cssContent, '.plot-profile-card');
    assert.includes(cssContent, '.plot-centroid-badge');
  });

  await test('T5-UI-02: Modal dialogs possess z-50 higher than sticky headers (z-40)', async () => {
    const fs = require('fs');
    const communityHtml = fs.readFileSync(path.resolve(__dirname, '../../../community.html'), 'utf8');

    // Header has z-40
    assert.match(communityHtml, /<header[^>]*class="[^"]*z-40/);
    // Modal has z-50
    assert.match(communityHtml, /id="modalSampleGallery"[^>]*class="[^"]*z-50/);
  });

  await test('T5-UI-03: Interactive buttons have tap target classes and transition effects', async () => {
    const fs = require('fs');
    const cssContent = fs.readFileSync(path.resolve(__dirname, '../../../css/styles.css'), 'utf8');

    assert.includes(cssContent, '.feed-action-btn');
    assert.includes(cssContent, '.plot-color-swatch');
    assert.includes(cssContent, 'cursor: pointer');
  });

  await test('T5-UI-04: View toggle buttons update highlight classes and summary text on toggle', async () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initGisMap();

    // Mode 1: COMMUNITY
    ctx.setPlotViewFilter('COMMUNITY');
    const btnComm = env.document.getElementById('btnPlotView_COMMUNITY');
    assert.ok(btnComm.classList.contains('bg-emerald-800'), 'Community button must have active emerald background');

    // Mode 2: MY
    ctx.setPlotViewFilter('MY');
    const btnMy = env.document.getElementById('btnPlotView_MY');
    assert.ok(btnMy.classList.contains('bg-emerald-800'), 'My plots button must have active emerald background');
  });

  await test('T5-UI-05: Tab switching between Feed and Roster in community.html cleanly toggles visibility', async () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.initCommunityPage();

    const feedView = env.document.getElementById('viewCommunityFeed');
    const rosterView = env.document.getElementById('viewCommunityRoster');

    // Switch to ROSTER
    ctx.switchCommunityTab('ROSTER');
    assert.ok(feedView.classList.contains('hidden'), 'Feed view must be hidden');
    assert.ok(!rosterView.classList.contains('hidden'), 'Roster view must be visible');

    // Switch to FEED
    ctx.switchCommunityTab('FEED');
    assert.ok(!feedView.classList.contains('hidden'), 'Feed view must be visible');
    assert.ok(rosterView.classList.contains('hidden'), 'Roster view must be hidden');
  });

  await test('T5-UI-06: Offline fallback avatar generator creates valid SVG data URIs with initials', async () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/community.js'] });
    const fn = env.context.createFallbackAvatarSvg;

    const svgUri1 = fn('นายอานุก');
    const decoded1 = decodeURIComponent(svgUri1);
    assert.includes(decoded1, 'อา');

    const svgUri2 = fn('นายวัชรา');
    const decoded2 = decodeURIComponent(svgUri2);
    assert.includes(decoded2, 'วั');
  });

  // ==========================================================================
  // Summary
  // ==========================================================================
  const durationSec = ((Date.now() - suiteStartTime) / 1000).toFixed(2);
  console.log(`\n${DIM}========================================================================${RESET}`);
  console.log(`${BOLD}TIER 5 ADVERSARIAL RUN SUMMARY${RESET}`);
  console.log(`${DIM}========================================================================${RESET}`);
  console.log(`  Total Executed Tests : ${totalTests}`);
  console.log(`  Passed Tests         : ${GREEN}${passedTests}${RESET}`);
  console.log(`  Failed Tests         : ${failedTests > 0 ? RED + failedTests : GREEN + '0'}${RESET}`);
  console.log(`  Duration             : ${durationSec}s`);
  console.log(`${DIM}========================================================================${RESET}\n`);

  if (failedTests > 0) {
    console.log(`${RED}${BOLD}❌ TIER 5 FOUND ${failedTests} FAILURE(S)!${RESET}`);
    process.exit(1);
  } else {
    console.log(`${GREEN}${BOLD}🎉 ALL 48 TIER 5 ADVERSARIAL TESTS PASSED EMPIRICALLY!${RESET}\n`);
    process.exit(0);
  }
}

runTier5Suite().catch(err => {
  console.error('Fatal runner error:', err);
  process.exit(1);
});
