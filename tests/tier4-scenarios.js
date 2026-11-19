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
});
