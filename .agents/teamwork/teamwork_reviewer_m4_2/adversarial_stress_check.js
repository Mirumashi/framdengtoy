const fs = require('fs');
const path = require('path');
const { loadSandboxEnvironment } = require('../../../tests/harness');

console.log('================================================================');
console.log('💥 ADVERSARIAL STRESS-TESTING & EDGE CASE MINING');
console.log('================================================================\n');

let allPassed = true;
function assert(desc, condition, detail) {
  if (condition) {
    console.log(`  ✓ ${desc}${detail ? ` (${detail})` : ''}`);
  } else {
    console.error(`  ❌ FAIL: ${desc}${detail ? ` - ${detail}` : ''}`);
    allPassed = false;
  }
}

// -----------------------------------------------------------------
// Test 1: Rapid Map Toggle Stress (Layer Leakage & State Invariance)
// -----------------------------------------------------------------
console.log('1. High-Frequency Map View Filter Rapid Toggling:');
const envIndex = loadSandboxEnvironment({
  page: 'index.html',
  scripts: ['js/data.js', 'js/gis.js'],
  storageKeyPrefix: 'thunglom_'
});

envIndex.context.initLocalStorage();
envIndex.context.initGisMap();

const initialLayerCount = envIndex.context.communityPlotsLayerGroup.getLayers().length;

// Toggle 100 times back and forth
for (let i = 0; i < 100; i++) {
  envIndex.context.setPlotViewFilter(i % 2 === 0 ? 'MY' : 'COMMUNITY');
}
// Set back to COMMUNITY
envIndex.context.setPlotViewFilter('COMMUNITY');
const finalLayerCount = envIndex.context.communityPlotsLayerGroup.getLayers().length;

assert('Layer group cleans up properly and does not leak duplicate layers', finalLayerCount === initialLayerCount, `Initial: ${initialLayerCount}, Final: ${finalLayerCount}`);
assert('Active view mode state is COMMUNITY', envIndex.context.currentMapViewMode === 'COMMUNITY');

// -----------------------------------------------------------------
// Test 2: Role Switching Invariance across all 28 roster members
// -----------------------------------------------------------------
console.log('\n2. Role Switch Invariance across all 28 Community Roster Members:');
const roster = envIndex.context.communityRoster;
assert('Roster has exactly 28 members', roster.length === 28);

let failedMemberMatches = 0;
roster.forEach(member => {
  // Simulate active session as this member
  envIndex.context.currentUser = {
    id: member.id,
    userId: member.id,
    fullName: member.fullName,
    roleBadge: member.role || 'เกษตรกร',
    role: member.role || 'farmer',
    memberCode: member.memberCode
  };

  try {
    envIndex.context.setPlotViewFilter('MY');
    const myPlotsCount = envIndex.context.userPlots.filter(p => envIndex.context.isPlotOwnedByCurrentUser(p)).length;
    // Check that getOwnerDefaultColor never fails
    const color = envIndex.context.getOwnerDefaultColor(member.id);
    if (!color || !color.startsWith('#') || color.length !== 7) {
      failedMemberMatches++;
    }
  } catch (err) {
    failedMemberMatches++;
  }
});

assert('All 28 roster members switch cleanly without exception or invalid color', failedMemberMatches === 0, `${28 - failedMemberMatches}/28 succeeded`);

// -----------------------------------------------------------------
// Test 3: Large Volume Discussion Feed Persistence & Serialization
// -----------------------------------------------------------------
console.log('\n3. Discussion Feed Volume Stress:');
const envCommunity = loadSandboxEnvironment({
  page: 'community.html',
  scripts: ['js/data.js', 'js/community.js'],
  storageKeyPrefix: 'thunglom_'
});

envCommunity.context.initLocalStorage();
if (typeof envCommunity.context.initCommunityPage === 'function') {
  envCommunity.context.initCommunityPage();
}

const originalPostCount = envCommunity.context.knowledgePosts.length;
// Add 25 simulated posts with 2 comments each
for (let i = 0; i < 25; i++) {
  const post = {
    id: `stress-post-${i}`,
    author: `เกษตรกรทดสอบ ${i}`,
    authorAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&auto=format&fit=crop&q=80',
    roleBadge: 'สมาชิกกลุ่ม',
    farmLocation: 'ม.9 บ้านทุ่งล้อม',
    date: new Date().toISOString(),
    content: `โพสต์ทดสอบความเสถียรลำดับที่ ${i} เพื่อตรวจสอบการจัดเก็บข้อมูลและการประมวลผลขนาดใหญ่`,
    likes: i * 3,
    likedBy: [`usr-0`, `usr-${i}`],
    comments: [
      {
        id: `stress-comment-${i}-1`,
        author: 'ประธานอนุกูล',
        roleBadge: 'ประธานกลุ่ม',
        content: `ขอให้รักษามาตรฐานแปลงนี้ต่อไปครับ (${i})`,
        date: new Date().toISOString()
      },
      {
        id: `stress-comment-${i}-2`,
        author: 'วัชระ บุญมา',
        roleBadge: 'รองประธาน',
        content: `ข้อมูลสภาพอากาศแปลงข้างเคียงปกติดีครับ`,
        date: new Date().toISOString()
      }
    ]
  };
  envCommunity.context.knowledgePosts.unshift(post);
}

try {
  envCommunity.context.saveAllState();
  const rawStorage = envCommunity.context.localStorage.getItem('thunglom_posts_v2');
  assert('Large volume feed serializes into localStorage without error', rawStorage && rawStorage.length > 5000, `Storage size: ${(rawStorage.length / 1024).toFixed(1)} KB`);

  // Re-load in a fresh sandbox to test deserialization
  const envReload = loadSandboxEnvironment({
    page: 'community.html',
    scripts: ['js/data.js', 'js/community.js'],
    seedStorage: {
      'thunglom_posts_v2': rawStorage
    }
  });
  envReload.context.initLocalStorage();
  assert('Deserialized posts count matches expected total', envReload.context.knowledgePosts.length === originalPostCount + 25);
  assert('Threaded comments preserved perfectly on reloaded posts', envReload.context.knowledgePosts[0].comments.length === 2);
} catch (err) {
  assert('Discussion feed volume stress', false, err.message);
}

// -----------------------------------------------------------------
// Test 4: Geodesic Area Calculation on Hostile Polygons
// -----------------------------------------------------------------
console.log('\n4. Geodesic Geometry Hostile Inputs Stress:');
const computeGeodesicPolygonArea = envIndex.context.computeGeodesicPolygonArea;

assert('Null input returns 0', computeGeodesicPolygonArea(null) === 0);
assert('Empty array returns 0', computeGeodesicPolygonArea([]) === 0);
assert('1 point returns 0', computeGeodesicPolygonArea([[19.0, 99.0]]) === 0);
assert('2 collinear points return 0', computeGeodesicPolygonArea([[19.0, 99.0], [19.1, 99.1]]) === 0);
assert('Points with NaN lat/lng handle safely without crash', computeGeodesicPolygonArea([[NaN, NaN], [19.0, 99.0], [19.1, 99.1]]) === 0 || isNaN(computeGeodesicPolygonArea([[NaN, NaN], [19.0, 99.0], [19.1, 99.1]])));

// -----------------------------------------------------------------
// Test 5: Fallback Farm SVG Generation under Malicious Escapes
// -----------------------------------------------------------------
console.log('\n5. SVG Fallback Generator Malicious Escaping:');
const createFallbackFarmSvg = envIndex.context.createFallbackFarmSvg;
const maliciousSvg = createFallbackFarmSvg('<script>alert("xss")</script>', '"><img src=x onerror=alert(1)>');
assert('Generated SVG contains no raw script tags', !maliciousSvg.includes('<script>'));
assert('Generated SVG contains valid svg data URI prefix', maliciousSvg.startsWith('data:image/svg+xml;utf8,'));

console.log('\n================================================================');
console.log(`STRESS TEST RESULT: ${allPassed ? 'ALL STRESS TESTS PASSED CLEANLY' : 'FAILURES DETECTED'}`);
console.log('================================================================');

process.exit(allPassed ? 0 : 1);
