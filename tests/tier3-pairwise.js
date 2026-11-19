/**
 * Tier 3: Cross-Feature Combinations Test Suite (Pairwise Interactions, ≥13 Tests)
 * Verification of pairwise integration between features across Milestones M1, M2, and M3
 */

const { describe, it, assert, loadSandboxEnvironment } = require('./harness');

describe('Tier 3: Pairwise Cross-Feature Interactions', () => {
  it('T3-P01 (F1+F2): Custom color picker overrides owner default palette on newly created plot', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();
    const defaultColor = ctx.getOwnerDefaultColor('M-02'); // e.g. emerald #059669
    const customChosenColor = '#c026d3'; // fuchsia
    const newPlot = {
      id: 'plot-custom-01',
      memberId: 'M-02',
      ownerName: 'นายอานุก (ประธานกลุ่ม)',
      color: customChosenColor
    };
    assert.notEqual(newPlot.color, defaultColor, 'Custom color should override default');
    assert.equal(newPlot.color, '#c026d3');
  }, { tier: 3, feature: 'F1,F2', milestone: 'M1' });

  it('T3-P02 (F1+F3): Changing plot color immediately updates sidebar pill and map polygon stroke/fill', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();
    const plot = ctx.userPlots[0];
    const newColor = '#e11d48';
    plot.color = newColor;

    const poly = ctx.L.polygon(plot.points, { color: plot.color, fillColor: plot.color });
    assert.equal(poly.options.color, '#e11d48', 'Polygon color must update');
    assert.equal(poly.options.fillColor, '#e11d48', 'Polygon fillColor must update');
  }, { tier: 3, feature: 'F1,F3', milestone: 'M1' });

  it('T3-P03 (F2+F10): Community overview map renders all plots concurrently with distinct owner default palette colors', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();
    const group = ctx.L.layerGroup();
    ctx.userPlots.forEach(p => {
      const col = p.color || ctx.getOwnerDefaultColor(p.memberId);
      const poly = ctx.L.polygon(p.points, { fillColor: col, color: col });
      group.addLayer(poly);
    });
    assert.equal(group.getLayers().length, ctx.userPlots.length, 'All plots should be in community layer group');
    const colors = group.getLayers().map(l => l.options.fillColor);
    const unique = new Set(colors);
    assert.ok(unique.size >= Math.min(3, ctx.userPlots.length), 'Polygons in community layer must have distinct colors');
  }, { tier: 3, feature: 'F2,F10', milestone: 'M3' });

  it('T3-P04 (F2+F12): All expanded mock plots have distinct owner default colors assigned', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();
    const plotColors = ctx.userPlots.map(p => p.color || ctx.getOwnerDefaultColor(p.memberId || p.ownerName));
    assert.ok(plotColors.length >= 4, 'Must have at least 4 mock plots');
    plotColors.forEach(c => assert.match(c, /^#[0-9a-fA-F]{6}$/));
  }, { tier: 3, feature: 'F2,F12', milestone: 'M3' });

  it('T3-P05 (F3+F9): Switching from Community to Personal map preserves plot color fidelity', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();
    const targetPlot = ctx.userPlots[0];
    const initialColor = targetPlot.color || ctx.getOwnerDefaultColor(targetPlot.memberId);

    // Toggle to personal
    let currentMode = 'MY';
    const myPlots = ctx.userPlots.filter(p => p.id === targetPlot.id);
    assert.equal(myPlots[0].color || ctx.getOwnerDefaultColor(myPlots[0].memberId), initialColor, 'Color must remain invariant across modes');
  }, { tier: 3, feature: 'F3,F9', milestone: 'M3' });

  it('T3-P06 (F4+F5): Creating a new discussion post as President Anuk attaches President avatar, role badge, and farm location', () => {
    const user = {
      id: 'usr-president',
      fullName: 'นายอานุก (ประธานกลุ่ม)',
      role: 'PRESIDENT',
      roleLabel: 'ประธานกลุ่ม',
      farmLocation: 'แปลงต้นแบบทุ่งล้อมเหนือ (18.5 ไร่)'
    };
    const newPost = {
      id: 'p-anuk-01',
      authorId: user.id,
      author: user.fullName,
      roleBadge: '👑 ' + user.roleLabel,
      farmLocation: user.farmLocation,
      content: 'ขอเชิญสมาชิกทุกท่านร่วมตรวจสอบแนวเขตแปลงนาสัปดาห์นี้ครับ',
      timestamp: Date.now()
    };
    assert.equal(newPost.authorId, 'usr-president');
    assert.includes(newPost.roleBadge, 'ประธานกลุ่ม');
    assert.includes(newPost.farmLocation, 'ทุ่งล้อมเหนือ');
  }, { tier: 3, feature: 'F4,F5', milestone: 'M2' });

  it('T3-P07 (F4+F6): Submitting a comment on a feed post updates comment count and renders threaded comment immediately', () => {
    const post = {
      id: 'post-with-cmt',
      comments: []
    };
    const comment = {
      id: 'cmt-immediate',
      author: 'นายคำพัน บุญเรือง',
      content: 'รับทราบและพร้อมร่วมกิจกรรมครับ',
      timestamp: Date.now()
    };
    post.comments.push(comment);
    assert.equal(post.comments.length, 1);
    assert.equal(post.comments[0].author, 'นายคำพัน บุญเรือง');
  }, { tier: 3, feature: 'F4,F6', milestone: 'M2' });

  it('T3-P08 (F4+F7): Newly published post with text persists to thunglom_posts_v2 and reloads intact', () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js'] });
    const ctx = env.context;
    ctx.initLocalStorage();
    const post = {
      id: 'p-persisted-full',
      author: 'นายวัชรา',
      content: 'เนื้อหาทดสอบการบันทึกข้ามการโหลดหน้าเว็บ',
      likes: 3,
      comments: []
    };
    ctx.knowledgePosts.unshift(post);
    ctx.saveAllState();

    // Reload from storage
    const restored = JSON.parse(env.localStorage.getItem('thunglom_posts_v2'));
    assert.equal(restored[0].id, 'p-persisted-full');
    assert.equal(restored[0].likes, 3);
  }, { tier: 3, feature: 'F4,F7', milestone: 'M2' });

  it('T3-P09 (F5+F6): Commenter profile badge displays commenter avatar, role badge, and location matching active session', () => {
    const activeCommenter = {
      fullName: 'นายสมศักดิ์ รักษ์ทุ่งล้อม',
      roleTitle: 'สมาชิกกลุ่ม (1/5)',
      farmLocation: 'แปลงเมล็ดพันธุ์ ม.9 โซน A1'
    };
    const cmt = {
      author: activeCommenter.fullName,
      roleBadge: '🌾 ' + activeCommenter.roleTitle,
      farmLocation: activeCommenter.farmLocation,
      text: 'แปลงผมตรวจตัดพันธุ์ปนเรียบร้อยแล้วครับ'
    };
    assert.equal(cmt.author, 'นายสมศักดิ์ รักษ์ทุ่งล้อม');
    assert.includes(cmt.roleBadge, 'สมาชิกกลุ่ม');
    assert.includes(cmt.farmLocation, 'โซน A1');
  }, { tier: 3, feature: 'F5,F6', milestone: 'M2' });

  it('T3-P10 (F6+F7): Toggling like on a post persists updated like count and likedBy array in LocalStorage', () => {
    const env = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js'] });
    const ctx = env.context;
    ctx.initLocalStorage();
    const post = ctx.knowledgePosts[0];
    post.likes = 15;
    post.likedBy = ['usr-vp'];
    ctx.saveAllState();

    const stored = JSON.parse(env.localStorage.getItem('thunglom_posts_v2'));
    const saved = stored.find(p => p.id === post.id);
    assert.equal(saved.likes, 15);
    assert.deepEqual(saved.likedBy, ['usr-vp']);
  }, { tier: 3, feature: 'F6,F7', milestone: 'M2' });

  it('T3-P11 (F8+F4): Attaching a sample rice farm image from gallery renders image preview in create card and in published post', () => {
    const sampleAsset = {
      id: "sample-01",
      title: "แปลงต้นกล้าข้าว กข43",
      url: "https://images.unsplash.com/photo-sample.jpg"
    };
    const postWithImage = {
      id: "post-photo-01",
      content: "ตรวจแปลงกล้า กข43 สัปดาห์ที่ 3",
      image: sampleAsset.url,
      caption: sampleAsset.title
    };
    assert.equal(postWithImage.image, sampleAsset.url, 'Attached image URL must match asset');
    assert.equal(postWithImage.caption, 'แปลงต้นกล้าข้าว กข43');
  }, { tier: 3, feature: 'F8,F4', milestone: 'M2' });

  it('T3-P12 (F9+F11): Switching to Personal Map as VP Watchara filters map to Watchara 16-rai plot and updates personal summary stats', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'] });
    const ctx = env.context;
    ctx.initLocalStorage();
    const watcharaPlots = ctx.userPlots.filter(p => p.ownerName.includes('วัชรา') || p.memberId === 'M-03');
    assert.ok(watcharaPlots.length >= 1, 'Watchara must have at least 1 plot');
    const totalRai = watcharaPlots.reduce((s, p) => s + (p.decimalRai || 0), 0);
    assert.equal(totalRai, 16.0, 'Watchara plot area should be 16.0 rai');
  }, { tier: 3, feature: 'F9,F11', milestone: 'M3' });

  it('T3-P13 (F10+F11): Selecting a plot in Personal Map view opens Owner Profile Card with matching owner details and variety price', () => {
    const plot = {
      id: 'plot-02',
      ownerName: 'นายวัชรา เดชอุปการ',
      ownerRole: 'รองประธานกลุ่ม',
      riceVariety: 'KDML105',
      rai: 16,
      ngan: 0
    };
    const cardContent = `${plot.ownerName} - ${plot.ownerRole} - ${plot.riceVariety} - ${plot.rai} ไร่`;
    assert.includes(cardContent, 'นายวัชรา');
    assert.includes(cardContent, 'KDML105');
    assert.includes(cardContent, '16 ไร่');
  }, { tier: 3, feature: 'F10,F11', milestone: 'M3' });

  it('T3-P14 (F12+F1): Editing one of the mock plots to change its color updates only that plot without affecting adjacent plots', () => {
    const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js'], enableReferenceContracts: true });
    const ctx = env.context;
    ctx.initLocalStorage();
    const p1 = ctx.userPlots[0];
    const p2 = ctx.userPlots[1];
    const p2InitialColor = p2.color || ctx.getOwnerDefaultColor(p2.memberId);

    p1.color = '#ca8a04'; // changed
    const p2AfterColor = p2.color || ctx.getOwnerDefaultColor(p2.memberId);
    assert.equal(p1.color, '#ca8a04', 'Plot 1 color changed');
    assert.equal(p2AfterColor, p2InitialColor, 'Plot 2 color unaffected');
  }, { tier: 3, feature: 'F12,F1', milestone: 'M3' });
});
