/**
 * Independent Victory Audit Test Script
 * Conducted by independent Victory Auditor
 * Tests R1, R2, R3, R4 against real application code
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '../../..');

console.log('🌾 INDEPENDENT VICTORY AUDITOR TEST SUITE');
console.log('Testing codebase at:', ROOT_DIR);

// Create minimal mock DOM & environment
class SimpleStorage {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
  clear() { this.map.clear(); }
}

function createAuditEnv() {
  const localStorage = new SimpleStorage();
  const elements = new Map();

  function makeEl(id, tag = 'div') {
    const el = {
      id,
      tagName: tag.toUpperCase(),
      innerText: '',
      innerHTML: '',
      value: '',
      className: '',
      classList: {
        contains: (c) => (el.className || '').includes(c),
        add: (c) => { if (!el.className.includes(c)) el.className += ' ' + c; },
        remove: (c) => { el.className = el.className.replace(new RegExp('\\b' + c + '\\b', 'g'), '').trim(); }
      },
      attributes: {},
      setAttribute: (k, v) => { el.attributes[k] = String(v); },
      getAttribute: (k) => el.attributes[k] || null,
      style: {},
      children: [],
      childNodes: [],
      appendChild: (ch) => { el.children.push(ch); el.childNodes.push(ch); return ch; },
      addEventListener: () => {},
      removeEventListener: () => {}
    };
    elements.set(id, el);
    return el;
  }

  // Prepopulate standard UI element IDs
  [
    'leafletMap', 'gisPlotName', 'gisRiceVariety', 'gisPlotColor', 'gisPlotColorHexLabel',
    'btnPlotView_COMMUNITY', 'btnPlotView_MY', 'badgeCommunityCount', 'badgeMyCount',
    'plotViewSummaryText', 'plotsListContainer', 'panelMeasurePlotForm', 'panelAddPinForm',
    'btnModePinService', 'btnModeMeasurePlot', 'mapModeInstructionBanner', 'btnSavePlot',
    'communityFeedContainer', 'createPostAvatar', 'createPostAuthorName', 'createPostRoleBadge',
    'createPostFarmLocation', 'postContentInput', 'postImagePreviewContainer', 'postImagePreviewImg',
    'postImagePreviewTitle', 'feedShowingCount', 'tabBtnFeed', 'tabBtnRoster',
    'viewCommunityFeed', 'viewCommunityRoster', 'rosterTableBody', 'rosterShowingCount',
    'selectedPinSpotlight', 'pinDirectoryGrid', 'pinCountBadge'
  ].forEach(id => makeEl(id));

  const doc = {
    getElementById: (id) => elements.get(id) || makeEl(id),
    querySelectorAll: (sel) => [],
    createElement: (tag) => makeEl('dynamic-' + Math.random(), tag),
    body: makeEl('body', 'body')
  };

  const layers = [];
  const L = {
    map: () => ({
      setView: () => {},
      fitBounds: () => {},
      on: () => {},
      removeLayer: () => {}
    }),
    tileLayer: () => ({ addTo: () => {} }),
    layerGroup: () => {
      const grp = {
        layers: [],
        addTo: () => grp,
        clearLayers: () => { grp.layers = []; },
        addLayer: (l) => { grp.layers.push(l); return grp; },
        removeLayer: (l) => {
          const idx = grp.layers.indexOf(l);
          if (idx !== -1) grp.layers.splice(idx, 1);
        }
      };
      return grp;
    },
    polygon: (pts, opts) => {
      const p = {
        pts,
        opts,
        _plotId: null,
        addTo: (grp) => { if (grp && grp.addLayer) grp.addLayer(p); return p; },
        bindTooltip: (content) => { p._tooltip = content; return p; },
        bindPopup: (content) => { p._popup = content; return p; },
        on: (evt, handler) => { p['on_' + evt] = handler; return p; },
        setStyle: (newOpts) => { Object.assign(p.opts, newOpts); return p; },
        openPopup: () => {}
      };
      return p;
    },
    marker: (latlng, opts) => {
      const m = {
        latlng,
        opts,
        addTo: (grp) => { if (grp && grp.addLayer) grp.addLayer(m); return m; },
        on: (evt, handler) => { m['on_' + evt] = handler; return m; },
        bindPopup: (content) => { m._popup = content; return m; }
      };
      return m;
    },
    circleMarker: (latlng, opts) => ({
      latlng,
      opts,
      addTo: (map) => ({ bindPopup: () => ({ openPopup: () => {} }) }),
      bindPopup: () => ({ openPopup: () => {} })
    }),
    divIcon: (opts) => opts,
    latLngBounds: (pts) => ({ pts, isValid: () => true })
  };

  const sandbox = {
    window: null,
    globalThis: null,
    document: doc,
    localStorage,
    L,
    lucide: { createIcons: () => {} },
    showToast: () => {},
    alert: () => {},
    confirm: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
    currentUser: null,
    console,
    setTimeout,
    clearTimeout,
    Date,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Promise
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const context = vm.createContext(sandbox);

  // Load actual application scripts in order
  ['js/data.js', 'js/auth.js', 'js/gis.js', 'js/community.js'].forEach(file => {
    let code = fs.readFileSync(path.join(ROOT_DIR, file), 'utf8');
    code = code.replace(/^(const|let)\s+([a-zA-Z0-9_$]+)/gm, 'var $2');
    vm.runInContext(code, context, { filename: file });
  });

  return { context, elements, localStorage };
}

let passed = 0;
let total = 0;
function test(desc, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`  ✓ ${desc}`);
  } catch (err) {
    console.error(`  ✗ ${desc}:`, err.message);
    throw err;
  }
}

// -------------------------------------------------------------
// Test Suite Execution
// -------------------------------------------------------------
const { context, elements, localStorage } = createAuditEnv();

console.log('\n--- AUDITING R1: Customizable Plot Coloring ---');
test('OWNER_PALETTE has 16 distinctive colors', () => {
  assert(Array.isArray(context.OWNER_PALETTE), 'OWNER_PALETTE must be array');
  assert.strictEqual(context.OWNER_PALETTE.length, 16);
  context.OWNER_PALETTE.forEach(c => {
    assert(/^#[0-9a-fA-F]{6}$/.test(c), `Color ${c} must be 6-digit hex`);
  });
});

test('getOwnerDefaultColor deterministic assignment', () => {
  const cPresident = context.getOwnerDefaultColor('M-02');
  const cVp = context.getOwnerDefaultColor('M-03');
  const cFar1 = context.getOwnerDefaultColor('F-01');
  assert.strictEqual(cPresident, '#059669', 'M-02 president should be emerald');
  assert.strictEqual(cVp, '#2563eb', 'M-03 VP should be blue');
  assert.strictEqual(cFar1, '#16a34a', 'F-01 should be jade');
  assert.notStrictEqual(cPresident, cVp, 'Different owners must have different colors');
});

test('Fallback hashing for arbitrary farmers is deterministic', () => {
  const color1 = context.getOwnerDefaultColor('เกษตรกรนิรนาม ทดสอบ 1');
  const color2 = context.getOwnerDefaultColor('เกษตรกรนิรนาม ทดสอบ 1');
  assert.strictEqual(color1, color2, 'Same name must yield same color');
  assert(context.OWNER_PALETTE.includes(color1), 'Color must belong to OWNER_PALETTE');
});

console.log('\n--- AUDITING R2: Facebook-Style Community Discussion Board ---');
test('Community posts initialize with mock data', () => {
  context.initLocalStorage();
  context.initCommunityPage();
  const rawPosts = localStorage.getItem('thunglom_posts_v2');
  assert(rawPosts, 'thunglom_posts_v2 must exist in localStorage');
  const posts = JSON.parse(rawPosts);
  assert(Array.isArray(posts) && posts.length >= 3, 'Must have at least 3 initial posts');
});

test('New post creation prepends to feed and persists in LocalStorage', () => {
  const initialCount = JSON.parse(localStorage.getItem('thunglom_posts_v2')).length;
  
  // Set current user
  context.currentUser = {
    id: 'usr-far1',
    memberCode: 'F-01',
    fullName: 'นายคำพัน บุญเรือง',
    role: 'FARMER',
    roleTitle: 'เกษตรกรบ้านทุ่งล้อม',
    avatar: 'https://example.com/avatar.jpg',
    farmLocation: 'แปลงทุ่งล้อมใต้ 1 (9 ไร่)'
  };
  
  // Set input content
  const contentInput = elements.get('postContentInput');
  contentInput.value = 'ทดสอบการโพสต์โดย Victory Auditor: สอบถามเรื่องปุ๋ยอินทรีย์';
  
  context.createNewPost();
  
  const updatedPosts = JSON.parse(localStorage.getItem('thunglom_posts_v2'));
  assert.strictEqual(updatedPosts.length, initialCount + 1, 'Post count must increment by 1');
  assert.strictEqual(updatedPosts[0].author, 'นายคำพัน บุญเรือง');
  assert.strictEqual(updatedPosts[0].content, 'ทดสอบการโพสต์โดย Victory Auditor: สอบถามเรื่องปุ๋ยอินทรีย์');
});

test('Idempotent reaction / like toggling', () => {
  const posts = JSON.parse(localStorage.getItem('thunglom_posts_v2'));
  const targetPost = posts[0];
  const initialLikes = targetPost.likes || 0;
  
  // First like
  context.toggleLikePost(targetPost.id);
  let stored = JSON.parse(localStorage.getItem('thunglom_posts_v2')).find(p => p.id === targetPost.id);
  assert.strictEqual(stored.likes, initialLikes + 1, 'Likes should increase by 1');
  
  // Second click (unlike)
  context.toggleLikePost(targetPost.id);
  stored = JSON.parse(localStorage.getItem('thunglom_posts_v2')).find(p => p.id === targetPost.id);
  assert.strictEqual(stored.likes, initialLikes, 'Likes should revert back to original count');
});

test('Adding threaded comment increments count and persists', () => {
  const posts = JSON.parse(localStorage.getItem('thunglom_posts_v2'));
  const targetPost = posts[0];
  const initialCommentCount = (targetPost.comments || []).length;
  
  context.addCommentToPost(targetPost.id, 'ความเห็นทดสอบจาก Auditor: ได้ผลผลิตดีมากครับ');
  
  const stored = JSON.parse(localStorage.getItem('thunglom_posts_v2')).find(p => p.id === targetPost.id);
  assert.strictEqual(stored.comments.length, initialCommentCount + 1);
  const latestComment = stored.comments[stored.comments.length - 1];
  assert.strictEqual(latestComment.content, 'ความเห็นทดสอบจาก Auditor: ได้ผลผลิตดีมากครับ');
  assert.strictEqual(latestComment.author, 'นายคำพัน บุญเรือง');
});

test('Personnel roster of 28 members is preserved with filtering', () => {
  assert(Array.isArray(context.defaultCommunityRoster));
  assert.strictEqual(context.defaultCommunityRoster.length, 28, 'Must have exactly 28 members');
  
  // Test roster tab switch
  context.switchCommunityTab('ROSTER');
  const viewRoster = elements.get('viewCommunityRoster');
  assert(!viewRoster.classList.contains('hidden'), 'Roster view should not be hidden when active');
});

console.log('\n--- AUDITING R3: Community Overview Map vs Personal Plot Map ---');
test('Default plots contains 10 contiguous plots totaling 124.0 rai', () => {
  assert(Array.isArray(context.defaultPlots), 'defaultPlots must be array');
  assert.strictEqual(context.defaultPlots.length, 10, 'Must have 10 default plots');
  const totalRai = context.defaultPlots.reduce((sum, p) => sum + p.decimalRai, 0);
  assert.strictEqual(totalRai, 124.0, 'Total rai should equal 124.0 rai');
});

test('Community Overview mode renders all 10 plots with owner colors and profile cards', () => {
  context.initGisMap();
  context.setPlotViewFilter('COMMUNITY');
  
  assert.strictEqual(context.currentMapViewMode, 'COMMUNITY');
  const badgeComm = elements.get('badgeCommunityCount');
  assert.strictEqual(badgeComm.innerText, 10);
  
  // Verify community layer has 20 elements (10 polygons + 10 centroid markers)
  assert.strictEqual(context.communityPlotsLayerGroup.layers.length, 20);
});

test('Personal Map mode filters to current user plots', () => {
  // Set current user as President (M-02)
  context.currentUser = {
    id: 'usr-president',
    memberCode: 'M-02',
    fullName: 'นายอานุก'
  };
  
  context.setPlotViewFilter('MY');
  assert.strictEqual(context.currentMapViewMode, 'MY');
  
  // M-02 has 1 plot (plot-01)
  const badgeMy = elements.get('badgeMyCount');
  assert.strictEqual(badgeMy.innerText, 1);
  
  // Layer group should now only contain 2 elements (1 polygon + 1 centroid marker)
  assert.strictEqual(context.communityPlotsLayerGroup.layers.length, 2);
  
  // Verify the rendered polygon belongs to plot-01
  const poly = context.communityPlotsLayerGroup.layers.find(l => l.pts);
  assert.strictEqual(poly._plotId, 'plot-01');
});

test('Owner Profile Card generation includes all required metadata', () => {
  const plot = context.defaultPlots[0];
  const popupHtml = context.createPlotPopupHtml(plot);
  
  assert(popupHtml.includes('นายอานุก'), 'Popup must include owner name');
  assert(popupHtml.includes('RD43') || popupHtml.includes('กข43'), 'Popup must include rice variety');
  assert(popupHtml.includes('18 ไร่ 2 งาน') || popupHtml.includes('18.5'), 'Popup must include plot area');
  assert(popupHtml.includes('plot-profile-card'), 'Popup must contain profile card wrapper');
});

console.log('\n--- AUDITING R4: Sample Images and Media Handling ---');
test('Curated farm sample assets exist and contain 6 entries', () => {
  const assets = context.SAMPLE_FARM_ASSETS;
  assert(Array.isArray(assets), 'SAMPLE_FARM_ASSETS must be array');
  assert.strictEqual(assets.length, 6, 'Must contain 6 sample farm assets');
  assets.forEach(a => {
    assert(a.id && a.title && a.url, 'Asset must have id, title, and url');
  });
});

test('Fallback farm SVG generator works without errors', () => {
  const svg = context.createFallbackFarmSvg('แปลงนาทดสอบ', 'คำอธิบาย');
  assert(svg.startsWith('data:image/svg+xml'), 'Must return SVG data URI');
  assert(decodeURIComponent(svg).includes('แปลงนาทดสอบ'), 'Must include title');
});

console.log('\n--- AUDITING ADVERSARIAL & CORNER CASE HARDENING ---');
test('XSS sanitization in posts and comments', () => {
  const xssPayload = '<script>alert("pwned")</script><img src=x onerror=alert(1)>';
  const escaped = context.escapeHtml(xssPayload);
  assert(!escaped.includes('<script>'), 'Script tag must be escaped');
  assert(!escaped.includes('<img'), 'Image tag must be escaped');
  assert(escaped.includes('&lt;script&gt;'), 'Must encode angle brackets');
  assert(escaped.includes('&lt;img'), 'Must encode img angle brackets');
});

test('Corrupted LocalStorage recovery', () => {
  localStorage.setItem('thunglom_posts_v2', '{invalid_json');
  localStorage.setItem('thunglom_plots_v2', 'null_corrupted');
  // Re-init storage
  assert.doesNotThrow(() => {
    context.initLocalStorage();
  }, 'initLocalStorage must recover from corrupted storage without throwing');
  assert(Array.isArray(context.userPlots), 'userPlots must recover to valid array');
});

test('Defensive guards on null/undefined/number inputs', () => {
  assert.doesNotThrow(() => {
    context.getOwnerDefaultColor(null);
    context.getOwnerDefaultColor(undefined);
    context.getOwnerDefaultColor("");
    context.getOwnerDefaultColor(12345);
    context.isPlotOwnedByCurrentUser(null);
    context.isPlotOwnedByCurrentUser(undefined);
    context.selectPresetPlotColor(null);
    context.selectPresetPlotColor(undefined);
  }, 'All core helpers must withstand null/undefined inputs');
});

test('Multi-cycle view toggle stability', () => {
  for (let i = 0; i < 5; i++) {
    context.setPlotViewFilter('COMMUNITY');
    assert.strictEqual(context.currentMapViewMode, 'COMMUNITY');
    context.setPlotViewFilter('MY');
    assert.strictEqual(context.currentMapViewMode, 'MY');
  }
});

console.log(`\n======================================================`);
console.log(`INDEPENDENT AUDIT RESULT: ${passed} / ${total} CHECKS PASSED`);
console.log(`======================================================\n`);
