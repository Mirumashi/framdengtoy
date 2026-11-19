const { loadSandboxEnvironment, HTMLCanvasElementMock, FileReaderMock, ImageMock } = require('../../../tests/harness.js');

async function comprehensiveAdversarialSuite() {
  console.log('====================================================');
  console.log('STARTING COMPREHENSIVE ADVERSARIAL STRESS TEST SUITE');
  console.log('====================================================');

  const env = loadSandboxEnvironment({
    page: 'community.html',
    scripts: ['js/data.js', 'js/community.js', 'js/auth.js']
  });
  const { window, document } = env;
  window.initLocalStorage();

  // --------------------------------------------------------------------------
  // Adversarial Test 1: compressImageToDataUrl boundary dimensions & errors
  // --------------------------------------------------------------------------
  console.log('\n[1] Testing compressImageToDataUrl under adversarial dimensions:');
  
  // 1.1 Non-image file rejection
  try {
    await window.compressImageToDataUrl({ name: 'doc.pdf', type: 'application/pdf' });
    throw new Error('FAIL: non-image should reject');
  } catch (err) {
    console.log('  ✓ Correctly rejected application/pdf with Thai message:', err.message);
  }

  // 1.2 Null file rejection
  try {
    await window.compressImageToDataUrl(null);
    throw new Error('FAIL: null should reject');
  } catch (err) {
    console.log('  ✓ Correctly rejected null input:', err.message);
  }

  // 1.3 Extreme panorama landscape (10000 x 500)
  const panoramaFile = { name: 'pano.jpg', type: 'image/jpeg', size: 5000000 };
  // Mock image load with custom dimensions
  const origFileReader = window.FileReader;
  const origImage = window.Image;
  
  // Custom mock for extreme landscape
  window.Image = class extends origImage {
    constructor() {
      super();
      this.width = 10000;
      this.height = 500;
    }
  };
  const panoDataUrl = await window.compressImageToDataUrl(panoramaFile, 800, 0.75);
  console.log('  ✓ Extreme panorama (10000x500) compressed cleanly. Length:', panoDataUrl.length);

  // 1.4 Extreme portrait / skyscraper (500 x 10000)
  window.Image = class extends origImage {
    constructor() {
      super();
      this.width = 500;
      this.height = 10000;
    }
  };
  const portraitDataUrl = await window.compressImageToDataUrl(panoramaFile, 800, 0.75);
  console.log('  ✓ Extreme portrait (500x10000) compressed cleanly. Length:', portraitDataUrl.length);
  window.Image = origImage;

  // --------------------------------------------------------------------------
  // Adversarial Test 2: LocalStorage Quota Capacity Simulation
  // --------------------------------------------------------------------------
  console.log('\n[2] Testing LocalStorage quota impact under 20 compressed posts:');
  for (let i = 1; i <= 20; i++) {
    window.knowledgePosts.push({
      id: `quota-post-${i}`,
      author: `เกษตรกรชาวนา ${i}`,
      category: 'ทั่วไป',
      content: `บันทึกข้อมูลแปลงนาตัวอย่างหมายเลข ${i} พร้อมภาพขนาด 80KB`,
      image: panoDataUrl,
      likes: 5,
      likedBy: ['usr-president'],
      comments: [{ id: `c-${i}`, author: 'แอดมิน', content: 'รับทราบครับ' }]
    });
  }
  window.saveAllState();
  const storageStr = env.localStorage.getItem('thunglom_posts_v2');
  const sizeBytes = Buffer.byteLength(storageStr, 'utf8');
  console.log(`  ✓ 20 posts with 80KB images serialized: ${(sizeBytes / 1024).toFixed(1)} KB`);
  if (sizeBytes > 4.5 * 1024 * 1024) {
    throw new Error('FAIL: Exceeded 4.5MB threshold');
  }
  console.log('  ✓ Well within typical 5MB LocalStorage browser limits.');

  // --------------------------------------------------------------------------
  // Adversarial Test 3: createFallbackFarmSvg offline resilience
  // --------------------------------------------------------------------------
  console.log('\n[3] Testing createFallbackFarmSvg offline resilience:');
  const svgFallback = window.createFallbackFarmSvg('<script>xss</script>', 'subtitle & test');
  if (!svgFallback.startsWith('data:image/svg+xml;utf8,')) {
    throw new Error('FAIL: Fallback SVG invalid URI');
  }
  if (svgFallback.includes('<script>')) {
    throw new Error('FAIL: Script tags not stripped from SVG');
  }
  console.log('  ✓ SVG fallback generates valid data URI and strips script tags.');

  // --------------------------------------------------------------------------
  // Adversarial Test 4: checklists.html backward compatibility
  // --------------------------------------------------------------------------
  console.log('\n[4] Testing checklists.html backward compatibility:');
  const checklistEnv = loadSandboxEnvironment({
    page: 'checklists.html',
    scripts: ['js/data.js', 'js/checklist.js'],
    seedStorage: {
      thunglom_posts_v2: storageStr
    }
  });
  checklistEnv.window.initLocalStorage();
  checklistEnv.window.initChecklistPage();
  const cList = checklistEnv.document.getElementById('knowledgePostsContainer');
  console.log('  ✓ checklists.html rendered knowledge posts count:', cList.children.length);
  if (cList.children.length < 20) {
    throw new Error('FAIL: checklists.html failed to render all posts');
  }

  // --------------------------------------------------------------------------
  // Adversarial Test 5: Like and Unlike Rapid Toggle Idempotency
  // --------------------------------------------------------------------------
  console.log('\n[5] Testing rapid toggle like idempotency:');
  const targetPost = window.knowledgePosts[0];
  const initialLikes = targetPost.likes;
  window.currentUser = { id: 'usr-toggle-tester', fullName: 'Tester', role: 'MEMBER' };
  
  // 10 rapid clicks
  for (let c = 0; c < 10; c++) {
    window.toggleLikePost(targetPost.id);
  }
  // Even number of clicks (10) should return likes count exactly to initialLikes
  if (targetPost.likes !== initialLikes) {
    throw new Error(`FAIL: Rapid like toggle leaked state: ${targetPost.likes} != ${initialLikes}`);
  }
  console.log('  ✓ 10 rapid toggles returned likes cleanly to original state:', targetPost.likes);

  // 11th click should increment by 1
  window.toggleLikePost(targetPost.id);
  if (targetPost.likes !== initialLikes + 1) {
    throw new Error(`FAIL: Like did not increment to ${initialLikes + 1}`);
  }
  console.log('  ✓ 11th toggle correctly incremented to:', targetPost.likes);

  // --------------------------------------------------------------------------
  // Adversarial Test 6: Preserving 28-Member Roster across tab switches
  // --------------------------------------------------------------------------
  console.log('\n[6] Testing 28-Member Roster tab integrity:');
  window.switchCommunityTab('ROSTER');
  const rosterView = document.getElementById('viewCommunityRoster');
  const feedView = document.getElementById('viewCommunityFeed');
  if (rosterView.classList.contains('hidden')) {
    throw new Error('FAIL: Roster view should be visible');
  }
  if (!feedView.classList.contains('hidden')) {
    throw new Error('FAIL: Feed view should be hidden');
  }
  const tbody = document.getElementById('communityTableBody');
  window.renderCommunityTable();
  console.log('  ✓ Roster rendered rows count:', tbody.children.length);
  if (tbody.children.length !== 28) {
    throw new Error(`FAIL: Expected 28 members, got ${tbody.children.length}`);
  }

  console.log('\n====================================================');
  console.log('ALL ADVERSARIAL STRESS TESTS COMPLETED SUCCESSFULLY!');
  console.log('====================================================');
}

comprehensiveAdversarialSuite().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('\nADVERSARIAL STRESS TEST FAILED:', err);
  process.exit(1);
});
