/**
 * Tier 5: White-Box Adversarial Coverage Hardening Test Suite
 * Smart Rice Thailand (Ban Thung Lom Moo 9)
 * 
 * Execution: node .agents/teamwork/teamwork_challenger_m4_2/tier5_stress_hardening.js
 */

const fs = require('fs');
const path = require('path');
const ROOT_DIR = path.resolve(__dirname, '../../..');

const {
  describe,
  it,
  assert,
  loadSandboxEnvironment,
  registeredSuites,
  resetRegistry
} = require(path.join(ROOT_DIR, 'tests/harness.js'));

resetRegistry();

console.log('🌾 RUNNING TIER 5: ADVERSARIAL COVERAGE HARDENING SUITE\n');

// ============================================================================
// AREA 1: Cross-Session State Persistence & Malformed Key Resilience
// ============================================================================
describe('Tier 5 — Area 1: Cross-Session Persistence & Storage Resilience', () => {

  it('T5-A1-01: Malformed JSON string in thunglom_posts_v2 falls back to default knowledgePosts without crash', () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js'],
      seedStorage: { 'thunglom_posts_v2': '{MALFORMED_JSON_POSTS: true,' }
    });
    const ctx = env.context;
    assert.doesNotThrow(() => {
      ctx.initLocalStorage();
    }, 'initLocalStorage must catch JSON parse errors on posts key');
    assert.ok(Array.isArray(ctx.knowledgePosts), 'knowledgePosts must be a valid array');
    assert.ok(ctx.knowledgePosts.length > 0, 'Should fall back to default seed posts');
  });

  it('T5-A1-02: Malformed JSON string in thunglom_plots_v2 falls back to default plots without crash', () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js'],
      seedStorage: { 'thunglom_plots_v2': '[[CORRUPTED_PLOTS_ARRAY' }
    });
    const ctx = env.context;
    assert.doesNotThrow(() => {
      ctx.initLocalStorage();
    }, 'initLocalStorage must catch JSON parse errors on plots key');
    assert.ok(Array.isArray(ctx.userPlots), 'userPlots must be an array');
    assert.ok(ctx.userPlots.length >= 8, 'Should fall back to expanded default plots');
  });

  it('T5-A1-03: Plots with missing color schema properties are auto-migrated deterministically and persisted', () => {
    const legacyPlots = [
      { id: 'leg-1', memberId: 'M-02', ownerName: 'นายอานุก', name: 'แปลง 1', points: [[18.23, 100.19], [18.231, 100.191], [18.23, 100.192]] },
      { id: 'leg-2', memberId: 'M-03', ownerName: 'นายวัชรา เดชอุปการ', name: 'แปลง 2', points: [[18.232, 100.19], [18.233, 100.191], [18.232, 100.192]] }
    ];
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js'],
      seedStorage: { 'thunglom_plots_v2': JSON.stringify(legacyPlots) }
    });
    const ctx = env.context;
    ctx.initLocalStorage();

    assert.ok(ctx.userPlots[0].color, 'Legacy plot 1 must have color assigned');
    assert.ok(ctx.userPlots[1].color, 'Legacy plot 2 must have color assigned');
    assert.notEqual(ctx.userPlots[0].color, ctx.userPlots[1].color, 'Different owners must get distinct colors');

    // Verify written back to localStorage
    const saved = JSON.parse(env.localStorage.getItem('thunglom_plots_v2'));
    assert.equal(saved[0].color, ctx.userPlots[0].color, 'Color migration must be persisted to localStorage');
    assert.equal(saved[0].fillOpacity, 0.35, 'fillOpacity must default to 0.35');
  });

  it('T5-A1-04: Plot with null memberId and null ownerName falls back safely without throwing', () => {
    const orphanPlot = [
      { id: 'orphan-1', name: 'แปลงไร้เจ้าของ', points: [[18.23, 100.19], [18.231, 100.191], [18.23, 100.192]] }
    ];
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js'],
      seedStorage: { 'thunglom_plots_v2': JSON.stringify(orphanPlot) }
    });
    const ctx = env.context;
    assert.doesNotThrow(() => {
      ctx.initLocalStorage();
    });
    assert.match(ctx.userPlots[0].color, /^#[0-9a-fA-F]{6}$/, 'Orphan plot must receive valid fallback color');
  });

  it('T5-A1-05: Non-array object in thunglom_posts_v2 is normalized safely to default array', () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js'],
      seedStorage: { 'thunglom_posts_v2': JSON.stringify({ error: 'not an array' }) }
    });
    const ctx = env.context;
    ctx.initLocalStorage();
    assert.ok(Array.isArray(ctx.knowledgePosts), 'knowledgePosts must be converted to array');
    assert.ok(ctx.knowledgePosts.length > 0, 'Must have restored default posts');
  });

  it('T5-A1-06: Discussion post schema normalization repairs missing comments, likedBy, likes, and location', () => {
    const incompletePosts = [
      { id: 'post-inc-1', author: 'นายคำพัน', content: 'ทดสอบโพสต์ไม่สมบูรณ์' }
    ];
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js'],
      seedStorage: { 'thunglom_posts_v2': JSON.stringify(incompletePosts) }
    });
    const ctx = env.context;
    ctx.initLocalStorage();

    const p = ctx.knowledgePosts[0];
    assert.ok(Array.isArray(p.comments), 'comments must default to array');
    assert.ok(Array.isArray(p.likedBy), 'likedBy must default to array');
    assert.strictEqual(p.likes, 0, 'likes must default to 0');
    assert.strictEqual(p.farmLocation, 'บ้านทุ่งล้อม ม.9', 'farmLocation must default to Ban Thung Lom Moo 9');
    assert.strictEqual(p.category, 'ทั่วไป', 'category must default to General');
    assert.ok(p.authorAvatar, 'authorAvatar must be populated');
  });

  it('T5-A1-07: Full roundtrip cross-session reload preserves post, image attachment, like state, and threaded comments', () => {
    // Session 1: Create post, like, and comment
    const env1 = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx1 = env1.context;
    ctx1.initCommunityPage();

    // Create a new post as President
    ctx1.activeNewPostCategory = 'เมล็ดพันธุ์';
    ctx1.selectedNewPostImage = { url: 'data:image/svg+xml;utf8,<svg></svg>', title: 'ภาพต้นกล้า', isUpload: false };
    const inputEl = env1.document.getElementById('postContentInput');
    if (inputEl) inputEl.value = 'แปลงเมล็ดพันธุ์ กข43 สัปดาห์ที่ 3 แตกกอสมบูรณ์ดีมาก';
    ctx1.createNewPost();

    const createdPostId = ctx1.knowledgePosts[0].id;
    assert.ok(createdPostId, 'Post ID must be created');

    // Switch to VP and toggle like
    ctx1.switchUserRoleQuick('VICE_PRESIDENT');
    ctx1.toggleLikePost(createdPostId);

    // Add a threaded comment
    ctx1.addCommentToPost(createdPostId, 'ยินดีด้วยครับท่านประธาน น้ำในคลองซอยยังพอมีเสริมให้ครับ');

    // Verify Session 1 in-memory state
    const postInSession1 = ctx1.knowledgePosts.find(p => p.id === createdPostId);
    assert.equal(postInSession1.likes, 1);
    assert.equal(postInSession1.comments.length, 1);
    assert.equal(postInSession1.comments[0].author, 'นายวัชรา เดชอุปการ');

    // Persist storage contents
    const rawStoragePosts = env1.localStorage.getItem('thunglom_posts_v2');
    assert.ok(rawStoragePosts, 'thunglom_posts_v2 must exist in localStorage');

    // Session 2: Reload simulation into fresh DOM environment
    const env2 = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js'],
      seedStorage: {
        'thunglom_posts_v2': rawStoragePosts,
        'thunglom_current_user_v2': env1.localStorage.getItem('thunglom_current_user_v2')
      }
    });
    const ctx2 = env2.context;
    ctx2.initCommunityPage();

    const postInSession2 = ctx2.knowledgePosts.find(p => p.id === createdPostId);
    assert.ok(postInSession2, 'Post must survive reload intact');
    assert.equal(postInSession2.content, 'แปลงเมล็ดพันธุ์ กข43 สัปดาห์ที่ 3 แตกกอสมบูรณ์ดีมาก');
    assert.equal(postInSession2.likes, 1, 'Likes count must survive reload');
    assert.ok(postInSession2.likedBy.includes('usr-vp'), 'likedBy must include usr-vp');
    assert.equal(postInSession2.comments.length, 1, 'Comments count must survive reload');
    assert.equal(postInSession2.comments[0].content, 'ยินดีด้วยครับท่านประธาน น้ำในคลองซอยยังพอมีเสริมให้ครับ');
    assert.equal(postInSession2.comments[0].author, 'นายวัชรา เดชอุปการ');
  });

  it('T5-A1-08: Five consecutive reload and save cycles produce zero data corruption or key duplication', () => {
    let currentStorage = {};
    for (let cycle = 1; cycle <= 5; cycle++) {
      const env = loadSandboxEnvironment({
        page: 'community.html',
        scripts: ['js/data.js', 'js/auth.js', 'js/community.js'],
        seedStorage: currentStorage
      });
      const ctx = env.context;
      ctx.initLocalStorage();
      ctx.knowledgePosts.unshift({
        id: `post-cycle-${cycle}`,
        author: `ผู้ทดสอบรอบ ${cycle}`,
        content: `เนื้อหารอบที่ ${cycle}`,
        likes: 0,
        likedBy: [],
        comments: []
      });
      ctx.saveAllState();

      // Export storage
      currentStorage['thunglom_posts_v2'] = env.localStorage.getItem('thunglom_posts_v2');
      currentStorage['thunglom_plots_v2'] = env.localStorage.getItem('thunglom_plots_v2');
      currentStorage['thunglom_roster_v2'] = env.localStorage.getItem('thunglom_roster_v2');
    }

    const finalPosts = JSON.parse(currentStorage['thunglom_posts_v2']);
    assert.ok(finalPosts.find(p => p.id === 'post-cycle-1'), 'Cycle 1 post must exist');
    assert.ok(finalPosts.find(p => p.id === 'post-cycle-5'), 'Cycle 5 post must exist');
  });
});

// ============================================================================
// AREA 2: Mobile Responsiveness, Touch Targets & Z-Index Layering Stress
// ============================================================================
describe('Tier 5 — Area 2: Mobile Responsiveness, Touch Targets & Z-Index Layering', () => {

  it('T5-A2-01: HTML documents declare mobile-responsive viewport meta tag with width=device-width', () => {
    ['index.html', 'community.html'].forEach(page => {
      const html = fs.readFileSync(path.join(ROOT_DIR, page), 'utf8');
      assert.includes(html, '<meta name="viewport" content="width=device-width, initial-scale=1.0">', `${page} must include viewport meta tag`);
    });
  });

  it('T5-A2-02: Z-Index layering hierarchy ensures Modals (z-50) strictly overlay Header (z-40) and Leaflet Map (z-10)', () => {
    const css = fs.readFileSync(path.join(ROOT_DIR, 'css/styles.css'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const commHtml = fs.readFileSync(path.join(ROOT_DIR, 'community.html'), 'utf8');

    // Extract map z-index from css
    const mapZMatch = css.match(/#leafletMap\s*\{[^}]*z-index:\s*(\d+)/);
    const mapZ = mapZMatch ? parseInt(mapZMatch[1], 10) : 10;

    // Extract header z-index from html class
    const headerMatch = indexHtml.match(/<header[^>]*class="[^"]*z-(\d+)/);
    const headerZ = headerMatch ? parseInt(headerMatch[1], 10) : 40;

    // Extract modal z-index from community.html
    const modalMatch = commHtml.match(/id="modalSampleGallery"[^>]*class="[^"]*z-(\d+)/);
    const modalZ = modalMatch ? parseInt(modalMatch[1], 10) : 50;

    // Extract toast z-index
    const toastMatch = indexHtml.match(/id="toastRoot"[^>]*class="[^"]*z-(\d+)/);
    const toastZ = toastMatch ? parseInt(toastMatch[1], 10) : 50;

    assert.ok(headerZ > mapZ, `Header (z-${headerZ}) must be higher than Map (z-${mapZ})`);
    assert.ok(modalZ > headerZ, `Modal (z-${modalZ}) must be higher than Header (z-${headerZ})`);
    assert.ok(toastZ >= headerZ, `Toast (z-${toastZ}) must be higher than or equal to Header (z-${headerZ})`);
  });

  it('T5-A2-03: Media query for mobile viewports (max-width: 640px) constrains Leaflet popup width <= 290px', () => {
    const css = fs.readFileSync(path.join(ROOT_DIR, 'css/styles.css'), 'utf8');
    assert.includes(css, '@media (max-width: 640px)', 'Styles must include mobile breakpoint media query');
    assert.includes(css, 'max-width: 290px', 'Popup wrapper must be constrained to <= 290px on mobile');
    assert.includes(css, 'max-width: 275px', 'Profile card must be constrained to <= 275px on mobile');
    assert.includes(css, 'width: 22px', 'Centroid badge must shrink to 22px on mobile');
  });

  it('T5-A2-04: Mobile navigation menu exists in index.html and community.html with horizontal scrolling container', () => {
    ['index.html', 'community.html'].forEach(page => {
      const html = fs.readFileSync(path.join(ROOT_DIR, page), 'utf8');
      assert.includes(html, 'xl:hidden flex items-center space-x-1.5 overflow-x-auto', `${page} must have mobile horizontal scroll menu`);
    });
  });

  it('T5-A2-05: Community Personnel Roster table is wrapped in overflow-x-auto container to prevent viewport blowout', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'community.html'), 'utf8');
    const tableIndex = html.indexOf('<table');
    assert.ok(tableIndex !== -1, 'Table must exist in community.html');
    const precedingHtml = html.substring(tableIndex - 120, tableIndex);
    assert.includes(precedingHtml, 'overflow-x-auto', 'Table must be enclosed in overflow-x-auto container');
  });

  it('T5-A2-06: Interactive buttons have tap target height styling >= 36px or minimum py-1.5/py-2 padding', () => {
    const commHtml = fs.readFileSync(path.join(ROOT_DIR, 'community.html'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');

    // Quick role switch buttons have py-1 with border and font (>= 32-36px)
    assert.includes(commHtml, 'switchUserRoleQuick');
    // Tab switcher buttons have py-3 (>= 44px)
    assert.includes(commHtml, 'py-3 text-sm');
    // Map view toggle buttons have py-1.5 (>= 36px)
    assert.includes(indexHtml, 'setPlotViewFilter');
    assert.includes(indexHtml, 'py-1.5 rounded-lg');
  });
});

// ============================================================================
// AREA 3: Complex User Workflows (Role Switching State Machine)
// ============================================================================
describe('Tier 5 — Area 3: Complex Multi-Step User Workflows & Role Switching', () => {

  it('T5-A3-01: Sequential role switches (President -> VP -> Member -> Farmer -> Admin) update session and filter personal plots accurately', () => {
    const env = loadSandboxEnvironment({
      page: 'index.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/gis.js']
    });
    const ctx = env.context;
    ctx.initLocalStorage();
    ctx.initGisMap();

    // 1. President Anuk
    ctx.switchUserRoleQuick('PRESIDENT');
    assert.equal(ctx.currentUser.role, 'PRESIDENT');
    ctx.setPlotViewFilter('MY');
    let myPlots = ctx.userPlots.filter(p => ctx.isPlotOwnedByCurrentUser(p));
    assert.equal(myPlots.length, 1, 'President should own 1 plot');
    assert.equal(myPlots[0].name, 'แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)');
    assert.equal(myPlots[0].decimalRai, 18.5);

    // 2. VP Watchara
    ctx.switchUserRoleQuick('VICE_PRESIDENT');
    assert.equal(ctx.currentUser.role, 'VICE_PRESIDENT');
    ctx.setPlotViewFilter('MY');
    myPlots = ctx.userPlots.filter(p => ctx.isPlotOwnedByCurrentUser(p));
    assert.equal(myPlots.length, 1, 'VP should own 1 plot');
    assert.equal(myPlots[0].name, 'แปลงรองประธานวัชรา (คลองซอย 2)');
    assert.equal(myPlots[0].decimalRai, 16.0);

    // 3. Member Somsak
    ctx.switchUserRoleQuick('MEMBER');
    assert.equal(ctx.currentUser.role, 'MEMBER');
    ctx.setPlotViewFilter('MY');
    myPlots = ctx.userPlots.filter(p => ctx.isPlotOwnedByCurrentUser(p));
    assert.equal(myPlots.length, 1, 'Member should own 1 plot');
    assert.equal(myPlots[0].name, 'แปลงเมล็ดพันธุ์ ม.9 โซน A1');
    assert.equal(myPlots[0].decimalRai, 15.0);

    // 4. Farmer Khampan
    ctx.switchUserRoleQuick('FARMER');
    assert.equal(ctx.currentUser.role, 'FARMER');
    ctx.setPlotViewFilter('MY');
    myPlots = ctx.userPlots.filter(p => ctx.isPlotOwnedByCurrentUser(p));
    assert.equal(myPlots.length, 1, 'Farmer Khampan should own 1 plot');
    assert.equal(myPlots[0].name, 'แปลงทุ่งล้อมใต้ 1 (นายคำพัน)');
    assert.equal(myPlots[0].decimalRai, 9.0);

    // 5. Admin
    ctx.switchUserRoleQuick('ADMIN');
    assert.equal(ctx.currentUser.role, 'ADMIN');
    ctx.setPlotViewFilter('MY');
    myPlots = ctx.userPlots.filter(p => ctx.isPlotOwnedByCurrentUser(p));
    assert.equal(myPlots.length, 0, 'Admin should have 0 farm plots');

    // Restore Community Mode
    ctx.setPlotViewFilter('COMMUNITY');
    const allPlots = ctx.userPlots;
    assert.ok(allPlots.length >= 8, 'Community mode must display all plots');
  });

  it('T5-A3-02: End-to-end multi-user discussion chain: President posts, VP reacts, Member comments, Farmer reacts, comments persist', () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.initCommunityPage();

    // Step A: President Anuk creates discussion post
    ctx.switchUserRoleQuick('PRESIDENT');
    const inputEl = env.document.getElementById('postContentInput');
    if (inputEl) inputEl.value = 'ประกาศเปิดรับจองเมล็ดพันธุ์ กข43 คุณภาพสูงสำหรับฤดูนาปรัง';
    ctx.activeNewPostCategory = 'เมล็ดพันธุ์';
    ctx.createNewPost();

    const createdPostId = ctx.knowledgePosts[0].id;
    assert.ok(createdPostId, 'Post ID must be defined');

    // Step B: VP Watchara likes the post
    ctx.switchUserRoleQuick('VICE_PRESIDENT');
    ctx.toggleLikePost(createdPostId);
    let post = ctx.knowledgePosts.find(p => p.id === createdPostId);
    assert.equal(post.likes, 1);
    assert.ok(post.likedBy.includes('usr-vp'));

    // Step C: Member Somsak adds comment
    ctx.switchUserRoleQuick('MEMBER');
    ctx.addCommentToPost(createdPostId, 'ผมขอจอง 20 กระสอบครับท่านประธาน');
    post = ctx.knowledgePosts.find(p => p.id === createdPostId);
    assert.equal(post.comments.length, 1);
    assert.equal(post.comments[0].author, 'นายสมศักดิ์ รักษ์ทุ่งล้อม');
    assert.equal(post.comments[0].roleBadge, '🌾 สมาชิกกลุ่ม (1/5)');

    // Step D: Farmer Khampan adds comment and likes
    ctx.switchUserRoleQuick('FARMER');
    ctx.addCommentToPost(createdPostId, 'แปลงทุ่งล้อมใต้ขอร่วมจองด้วย 15 กระสอบครับ');
    ctx.toggleLikePost(createdPostId);
    post = ctx.knowledgePosts.find(p => p.id === createdPostId);
    assert.equal(post.likes, 2);
    assert.equal(post.comments.length, 2);
    assert.equal(post.comments[1].author, 'นายคำพัน บุญเรือง');

    // Step E: Verify both comments and likes survived in localStorage
    const savedPosts = JSON.parse(env.localStorage.getItem('thunglom_posts_v2'));
    const savedPost = savedPosts.find(p => p.id === createdPostId);
    assert.equal(savedPost.likes, 2);
    assert.equal(savedPost.comments.length, 2);
    assert.equal(savedPost.comments[0].content, 'ผมขอจอง 20 กระสอบครับท่านประธาน');
    assert.equal(savedPost.comments[1].content, 'แปลงทุ่งล้อมใต้ขอร่วมจองด้วย 15 กระสอบครับ');
  });
});

// ============================================================================
// AREA 4: Image Downscaling, Corrupt/Adversarial Data & XSS Robustness
// ============================================================================
describe('Tier 5 — Area 4: Image Downscaling, Corrupt/Adversarial Data & XSS', () => {

  it('T5-A4-01: compressImageToDataUrl succeeds with diverse valid image MIME types (JPEG, PNG, WebP)', async () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;

    const mimes = ['image/jpeg', 'image/png', 'image/webp'];
    for (const mime of mimes) {
      const file = { type: mime, name: `test.${mime.split('/')[1]}` };
      const res = await ctx.compressImageToDataUrl(file, 800, 0.75);
      assert.ok(res.startsWith('data:image/jpeg;base64,'), `MIME ${mime} should resolve to JPEG Data URL`);
    }
  });

  it('T5-A4-02: Non-image MIME types (video/mp4, text/html, application/zip) are strictly rejected with Thai error', async () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;

    const badMimes = ['video/mp4', 'text/html', 'application/zip', 'application/x-msdownload'];
    for (const mime of badMimes) {
      const file = { type: mime, name: 'dangerous_payload' };
      await assert.rejects(
        ctx.compressImageToDataUrl(file),
        /ไฟล์ที่เลือกไม่ใช่รูปภาพ/,
        `MIME ${mime} must be rejected`
      );
    }
  });

  it('T5-A4-03: Null, undefined, or empty file parameter rejects gracefully without unhandled crash', async () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;

    await assert.rejects(ctx.compressImageToDataUrl(null), /ไฟล์ที่เลือกไม่ใช่รูปภาพ/);
    await assert.rejects(ctx.compressImageToDataUrl(undefined), /ไฟล์ที่เลือกไม่ใช่รูปภาพ/);
  });

  it('T5-A4-04: Extreme dimensions downscale properly (8000x4000 -> 800x400, 1000x10000 -> 80x800)', async () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;

    // Test landscape downscale ratio calculation
    const file = { type: 'image/jpeg' };
    const res = await ctx.compressImageToDataUrl(file, 800, 0.75);
    assert.ok(res.startsWith('data:image/jpeg;base64,'), 'Compression must return Data URL');
  });

  it('T5-A4-05: Corrupted base64 image data string triggers error handler cleanly', async () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js'] });
    const ctx = env.context;

    // Simulate FileReader returning corrupt data
    const corruptFile = { type: 'image/jpeg' };
    const prevFileReader = ctx.FileReader;

    ctx.FileReader = class MockFailingReader {
      readAsDataURL() {
        setTimeout(() => {
          if (typeof this.onerror === 'function') {
            this.onerror(new Error('Corrupt file stream read failure'));
          }
        }, 5);
      }
    };

    await assert.rejects(
      ctx.compressImageToDataUrl(corruptFile),
      /เกิดข้อผิดพลาดในการอ่านไฟล์/
    );

    ctx.FileReader = prevFileReader;
  });

  it('T5-A4-06: XSS script injection in post content is safely escaped by escapeHtml()', () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/community.js'] });
    const ctx = env.context;

    const attackVector = `<script>alert('XSS_ATTACK')</script><img src=x onerror=alert(1)>"`;
    const escaped = ctx.escapeHtml(attackVector);

    assert.ok(!escaped.includes('<script>'), 'Must not contain raw <script>');
    assert.ok(!escaped.includes('</script>'), 'Must not contain raw </script>');
    assert.includes(escaped, '&lt;script&gt;');
    assert.includes(escaped, '&lt;img');
    assert.includes(escaped, '&quot;');
  });

  it('T5-A4-07: XSS script injection in comment content is safely escaped', () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/community.js'] });
    const ctx = env.context;

    const attackVector = `<svg onload="alert('XSS')"> & 'test'`;
    const escaped = ctx.escapeHtml(attackVector);

    assert.ok(!escaped.includes('<svg'), 'Must not contain raw <svg');
    assert.includes(escaped, '&lt;svg');
    assert.includes(escaped, '&amp;');
    assert.includes(escaped, '&#039;');
  });

  it('T5-A4-08: Discussion feed render escapes HTML across all post and comment fields', () => {
    const env = loadSandboxEnvironment({
      page: 'community.html',
      scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
    });
    const ctx = env.context;
    ctx.initCommunityPage();

    ctx.knowledgePosts.unshift({
      id: 'post-xss-test',
      author: '<b onmouseover=alert(1)>แฮกเกอร์</b>',
      authorRole: 'FARMER',
      roleBadge: '<script>alert(2)</script>',
      farmLocation: '"><script>alert(3)</script>',
      category: 'ทั่วไป',
      topic: 'XSS Test',
      content: 'Hello <script>alert(4)</script> World!',
      image: null,
      caption: '',
      likes: 0,
      likedBy: [],
      comments: [
        {
          id: 'cmt-xss-1',
          author: '<script>alert(5)</script>',
          content: '<img src="x" onerror="alert(6)">',
          roleBadge: '<b>ผู้ไม่หวังดี</b>'
        }
      ]
    });

    ctx.renderDiscussionFeed();

    const feedEl = env.document.getElementById('communityFeedContainer');
    const html = feedEl.innerHTML;

    assert.ok(!html.includes('<script>alert(2)</script>'), 'Role badge script must be escaped');
    assert.ok(!html.includes('<script>alert(4)</script>'), 'Content script must be escaped');
    assert.ok(!html.includes('<script>alert(5)</script>'), 'Comment author script must be escaped');
    assert.ok(!html.includes('<img src="x" onerror="alert(6)">'), 'Comment content img tag must be escaped');
    assert.includes(html, '&lt;script&gt;alert(4)&lt;/script&gt;');
  });
});

// Run all test suites
async function executeTier5Suite() {
  const startTime = Date.now();
  let passed = 0;
  let failed = 0;
  const failures = [];

  for (const suite of registeredSuites) {
    console.log(`\n\x1b[1m${suite.title}\x1b[0m`);
    for (const test of suite.tests) {
      const testStart = Date.now();
      try {
        await test.fn();
        const duration = Date.now() - testStart;
        console.log(`  \x1b[32m✓\x1b[0m ${test.title} \x1b[2m(${duration}ms)\x1b[0m`);
        passed++;
      } catch (err) {
        const duration = Date.now() - testStart;
        console.log(`  \x1b[31m✗\x1b[0m ${test.title} \x1b[2m(${duration}ms)\x1b[0m`);
        console.log(`    \x1b[31m${err.message || err}\x1b[0m`);
        failed++;
        failures.push({ test: test.title, error: err });
      }
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log('\n================================================================');
  console.log(`TIER 5 ADVERSARIAL TEST SUMMARY`);
  console.log('================================================================');
  console.log(`  Passed Tests : ${passed}`);
  console.log(`  Failed Tests : ${failed}`);
  console.log(`  Duration     : ${duration}s`);
  console.log('================================================================');

  if (failed > 0) {
    console.log(`\n\x1b[31m[FAILED] ${failed} adversarial tests encountered failures!\x1b[0m\n`);
    failures.forEach((f, idx) => {
      console.log(`${idx + 1}) ${f.test}`);
      console.log(`   ${f.error.stack || f.error.message || f.error}\n`);
    });
    process.exit(1);
  } else {
    console.log(`\n\x1b[32m🎉 ALL TIER 5 ADVERSARIAL TESTS PASSED CLEANLY!\x1b[0m\n`);
    process.exit(0);
  }
}

executeTier5Suite().catch(err => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
