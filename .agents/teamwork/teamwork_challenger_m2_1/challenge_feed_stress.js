/**
 * EMPIRICAL ADVERSARIAL STRESS TEST HARNESS FOR MILESTONE M2
 * 
 * Target: Facebook-Style Community Discussion Board & Media Handling
 * Tests:
 * 1. High-Volume Posting (30 consecutive posts with attachments)
 * 2. High-Volume Commenting (100 threaded comments across posts)
 * 3. Quota Stress & LocalStorage Limit Protection (5MB envelope validation)
 * 4. Concurrency & Rapid Toggle State Invariants (Multi-user race & state consistency)
 * 5. Edge cases: XSS sanitization, Unicode/Thai diacritics, empty boundaries
 */

const path = require('path');
const fs = require('fs');

const harness = require(path.resolve(__dirname, '../../../tests/harness'));
const { loadSandboxEnvironment, assert } = harness;

// ANSI Colors
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const MAGENTA = '\x1b[35m';

const results = {
  total: 0,
  passed: 0,
  failed: 0,
  failures: []
};

function test(name, fn) {
  results.total++;
  process.stdout.write(`  [TEST] ${name} ... `);
  try {
    fn();
    results.passed++;
    console.log(`${GREEN}PASS${RESET}`);
  } catch (err) {
    results.failed++;
    console.log(`${RED}FAIL${RESET}`);
    console.error(`    ${RED}Error: ${err.message}${RESET}`);
    results.failures.push({ name, error: err });
  }
}

async function testAsync(name, fn) {
  results.total++;
  process.stdout.write(`  [TEST] ${name} ... `);
  try {
    await fn();
    results.passed++;
    console.log(`${GREEN}PASS${RESET}`);
  } catch (err) {
    results.failed++;
    console.log(`${RED}FAIL${RESET}`);
    console.error(`    ${RED}Error: ${err.message}${RESET}`);
    results.failures.push({ name, error: err });
  }
}

async function runAdversarialStressSuite() {
  console.log(`\n${BOLD}${MAGENTA}================================================================${RESET}`);
  console.log(`${BOLD}${MAGENTA}🔥 EMPIRICAL CHALLENGER: MILESTONE M2 ADVERSARIAL STRESS SUITE${RESET}`);
  console.log(`${BOLD}${MAGENTA}================================================================${RESET}\n`);

  // Initialize sandbox with community.html and all supporting scripts
  const env = loadSandboxEnvironment({
    page: 'community.html',
    scripts: ['js/data.js', 'js/auth.js', 'js/community.js']
  });
  const ctx = env.context;
  const doc = env.document;
  const storage = ctx.localStorage;

  ctx.initLocalStorage();
  ctx.alert = () => {}; // Browser window.alert stub
  const initialPostCount = ctx.knowledgePosts.length;
  console.log(`${CYAN}ℹ Baseline post count: ${initialPostCount}${RESET}`);

  // --------------------------------------------------------------------------
  // SECTION 1: High-Volume Posting (30 Consecutive Posts with Attachments)
  // --------------------------------------------------------------------------
  console.log(`\n${BOLD}${YELLOW}>>> SECTION 1: High-Volume Posting (30 Consecutive Posts with Attachments)${RESET}`);

  const categories = ['เมล็ดพันธุ์', 'โรคพืช', 'ราคาตลาด', 'เครื่องจักร', 'ทั่วไป'];
  const sampleAssets = ctx.SAMPLE_FARM_ASSETS || [];
  const createdPostIds = [];

  test('1.1: 30 consecutive posts creation with attachments and category rotation', () => {
    const inputEl = doc.getElementById('postContentInput');
    assert.ok(inputEl, 'postContentInput element must exist');

    for (let i = 1; i <= 30; i++) {
      const cat = categories[(i - 1) % categories.length];
      const asset = sampleAssets[(i - 1) % sampleAssets.length];
      
      // Set category
      ctx.setNewPostCategory(cat);

      // Set input text
      inputEl.value = `[Stress Post #${i}] การทดสอบโพสต์ระบบชุมชนความจุสูง หมวดหมู่วิชาการเกษตร ${cat} ลำดับที่ ${i}/30 บันทึกข้อมูลสภาพแปลงนาและการใช้น้ำ`;

      // Attach sample image
      if (asset) {
        ctx.selectSampleImage(asset.id, asset.title);
      }

      // Small delay to ensure timestamp advancement if needed
      const beforeCount = ctx.knowledgePosts.length;
      const success = ctx.createNewPost();
      assert.strictEqual(success, true, `Post #${i} should publish successfully`);
      assert.strictEqual(ctx.knowledgePosts.length, beforeCount + 1, `Post #${i} must increment knowledgePosts length`);

      const newestPost = ctx.knowledgePosts[0];
      createdPostIds.push(newestPost.id);
      assert.strictEqual(newestPost.category, cat, `Post #${i} category should be ${cat}`);
      assert.ok(newestPost.content.includes(`[Stress Post #${i}]`), `Post #${i} content must match input`);
      if (asset) {
        assert.ok(newestPost.image, `Post #${i} should have attached image`);
      }
    }

    assert.strictEqual(ctx.knowledgePosts.length, initialPostCount + 30, `Total posts must be ${initialPostCount + 30}`);
  });

  test('1.2: Post ID uniqueness under rapid sequential posting', () => {
    const idSet = new Set(createdPostIds);
    assert.strictEqual(idSet.size, createdPostIds.length, `All 30 created post IDs must be strictly unique (found ${idSet.size} unique out of ${createdPostIds.length})`);
  });

  test('1.3: Reverse chronological sorting validation across 30 posts', () => {
    for (let i = 0; i < ctx.knowledgePosts.length - 1; i++) {
      const curr = ctx.knowledgePosts[i];
      const next = ctx.knowledgePosts[i + 1];
      assert.ok(curr.timestamp >= next.timestamp, `Post at index ${i} (ts=${curr.timestamp}) must be >= index ${i + 1} (ts=${next.timestamp})`);
    }
  });

  test('1.4: Post count badge and DOM feed card rendering under 33 total posts', () => {
    ctx.renderDiscussionFeed();
    const countBadge = doc.getElementById('badgePostCount');
    if (countBadge) {
      assert.strictEqual(parseInt(countBadge.innerText, 10), initialPostCount + 30, 'Post count badge must reflect 33 posts');
    }

    const feedContainer = doc.getElementById('communityFeedContainer');
    assert.ok(feedContainer, '#communityFeedContainer must exist');

    // Count rendered article elements or feed-card classes in DOM
    const cards = feedContainer.querySelectorAll('.feed-card');
    assert.strictEqual(cards.length, initialPostCount + 30, `Feed container must render all ${initialPostCount + 30} cards`);
  });

  test('1.5: Category filtering accuracy across high-volume dataset', () => {
    categories.forEach(cat => {
      ctx.filterFeedByCategory(cat);
      const expectedCount = ctx.knowledgePosts.filter(p => p.category === cat).length;
      const feedContainer = doc.getElementById('communityFeedContainer');
      const renderedCards = feedContainer.querySelectorAll('.feed-card');
      assert.strictEqual(renderedCards.length, expectedCount, `Category '${cat}' should render exactly ${expectedCount} cards`);
    });

    // Reset filter to ALL
    ctx.filterFeedByCategory('ALL');
  });

  // --------------------------------------------------------------------------
  // SECTION 2: High-Volume Commenting (100 Threaded Comments Across Posts)
  // --------------------------------------------------------------------------
  console.log(`\n${BOLD}${YELLOW}>>> SECTION 2: High-Volume Commenting (100 Comments Across Posts)${RESET}`);

  test('2.1: Submit 100 comments distributed across posts from diverse roles', () => {
    // 5 roles to simulate
    const testUsers = [
      { id: 'usr-president', fullName: 'นายอานุก (ประธานกลุ่ม)', role: 'PRESIDENT', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200' },
      { id: 'usr-vp', fullName: 'นายวัชรา เดชอุปการ', role: 'VICE_PRESIDENT', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200' },
      { id: 'usr-mem1', fullName: 'นายสมศักดิ์ รักษ์ทุ่งล้อม', role: 'MEMBER', avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=200' },
      { id: 'usr-far1', fullName: 'นายคำพัน บุญเรือง', role: 'FARMER', avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200' },
      { id: 'usr-far2', fullName: 'นางสมศรี ใจดี', role: 'FARMER', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200' }
    ];

    let totalCommentsAdded = 0;
    const targetPostCount = Math.min(10, ctx.knowledgePosts.length);

    for (let c = 1; c <= 100; c++) {
      // Pick target post round-robin among first 10 posts
      const targetPost = ctx.knowledgePosts[(c - 1) % targetPostCount];
      const user = testUsers[(c - 1) % testUsers.length];
      ctx.currentUser = user;

      const commentText = `ความคิดเห็นทดสอบความจุ #${c} โดย ${user.fullName} เกี่ยวกับปัญหาแปลงนาและการจัดการน้ำระดับ ม.9`;
      const success = ctx.addCommentToPost(targetPost.id, commentText);
      assert.strictEqual(success, true, `Comment #${c} must succeed`);
      totalCommentsAdded++;
    }

    assert.strictEqual(totalCommentsAdded, 100, 'Must have successfully added 100 comments');
  });

  test('2.2: Verify comment counters, authorship integrity and insertion order', () => {
    let totalVerifiedComments = 0;
    const targetPostCount = Math.min(10, ctx.knowledgePosts.length);

    for (let pIdx = 0; pIdx < targetPostCount; pIdx++) {
      const post = ctx.knowledgePosts[pIdx];
      assert.ok(Array.isArray(post.comments), 'post.comments must be array');
      totalVerifiedComments += post.comments.length;

      // Verify each comment has valid fields
      post.comments.forEach((cmt, idx) => {
        assert.ok(cmt.id, `Comment at idx ${idx} must have id`);
        assert.ok(cmt.author, `Comment at idx ${idx} must have author`);
        assert.ok(cmt.content, `Comment at idx ${idx} must have content`);
        assert.ok(cmt.roleBadge, `Comment at idx ${idx} must have roleBadge`);
        assert.ok(cmt.timestamp, `Comment at idx ${idx} must have timestamp`);
      });

      // Verify insertion order: timestamps are ascending or non-decreasing
      for (let i = 0; i < post.comments.length - 1; i++) {
        assert.ok(post.comments[i].timestamp <= post.comments[i + 1].timestamp, `Comments must maintain chronological insertion order`);
      }
    }

    // 100 new comments distributed across the 10 target posts
    assert.strictEqual(totalVerifiedComments, 100, `Total comments across the 10 target posts must be 100`);

    // Across entire knowledgePosts (30 stress posts + 3 baseline posts)
    const totalAllComments = ctx.knowledgePosts.reduce((acc, p) => acc + (p.comments ? p.comments.length : 0), 0);
    assert.strictEqual(totalAllComments, 103, `Total comments across all posts must be 103 (100 stress + 3 baseline)`);
  });

  test('2.3: Comment DOM thread rendering and counter synchronization', () => {
    ctx.renderDiscussionFeed();
    const firstPost = ctx.knowledgePosts[0];
    const counterEl = doc.getElementById(`commentCounter_${firstPost.id}`);
    assert.ok(counterEl, `commentCounter_${firstPost.id} must exist in DOM`);
    const parsedCount = parseInt(counterEl.innerHTML || counterEl.innerText, 10);
    assert.strictEqual(parsedCount, firstPost.comments.length, 'DOM counter must match actual comments array length');

    // Verify all comments for firstPost are rendered verbatim in the feed HTML
    const container = doc.getElementById('communityFeedContainer');
    const containerHtml = container._innerHTML || container.innerHTML;
    assert.ok(containerHtml, 'Rendered feed HTML must not be empty');

    firstPost.comments.forEach((cmt, idx) => {
      assert.ok(containerHtml.includes(cmt.content), `Comment #${idx} content '${cmt.content}' must be rendered in feed HTML`);
      assert.ok(containerHtml.includes(cmt.author), `Comment #${idx} author '${cmt.author}' must be rendered in feed HTML`);
    });
  });

  // --------------------------------------------------------------------------
  // SECTION 3: Quota Stress Test & LocalStorage 5MB Limit Protection
  // --------------------------------------------------------------------------
  console.log(`\n${BOLD}${YELLOW}>>> SECTION 3: Quota Stress Test & LocalStorage 5MB Limit Protection${RESET}`);

  await testAsync('3.1: Canvas compression downscales large simulated camera photos to < 80KB', async () => {
    // Simulate a 4000x3000 camera photo upload (approx 4MB raw)
    const simulatedFile = {
      name: 'large_rice_field_4k.jpg',
      type: 'image/jpeg',
      size: 4500000,
      dataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(500000) // 500KB mock payload
    };

    const compressedDataUrl = await ctx.compressImageToDataUrl(simulatedFile, 800, 0.75);
    assert.ok(compressedDataUrl.startsWith('data:image/jpeg'), 'Compressed result must be JPEG data URL');

    const sizeInBytes = compressedDataUrl.length;
    console.log(`\n    Compressed image size: ${(sizeInBytes / 1024).toFixed(2)} KB`);
    assert.ok(sizeInBytes < 85 * 1024, `Compressed image size (${(sizeInBytes / 1024).toFixed(2)} KB) must be < 85KB`);
  });

  test('3.2: LocalStorage size after 30 posts + 100 comments remains well under 5MB browser limit', () => {
    ctx.saveAllState();
    const rawStored = storage.getItem('thunglom_posts_v2');
    assert.ok(rawStored, 'thunglom_posts_v2 must be stored in localStorage');

    const storedSizeBytes = Buffer.byteLength(rawStored, 'utf8');
    const storedSizeKB = storedSizeBytes / 1024;
    const storedSizeMB = storedSizeKB / 1024;
    console.log(`\n    Total thunglom_posts_v2 LocalStorage size: ${storedSizeKB.toFixed(2)} KB (${storedSizeMB.toFixed(3)} MB)`);

    // Standard LocalStorage quota is ~5MB (5,242,880 bytes).
    // Our 30 posts + 100 comments must occupy < 500KB (or < 1MB) thanks to reference URLs and compression.
    assert.ok(storedSizeBytes < 1024 * 1024, `LocalStorage posts payload (${storedSizeKB.toFixed(2)} KB) must be < 1MB (well below 5MB limit)`);
  });

  test('3.3: Storage recovery resilience against malformed / corrupted LocalStorage data', () => {
    // Save current valid posts
    const validJson = storage.getItem('thunglom_posts_v2');

    // Inject corrupted JSON
    storage.setItem('thunglom_posts_v2', '{"corrupted": true, [invalid json');
    ctx.initLocalStorage();
    assert.ok(Array.isArray(ctx.knowledgePosts), 'knowledgePosts must recover as an array');
    assert.ok(ctx.knowledgePosts.length >= 3, 'Must restore default seeded posts upon corruption');

    // Inject non-array valid JSON
    storage.setItem('thunglom_posts_v2', JSON.stringify({ not: "an array" }));
    ctx.initLocalStorage();
    assert.ok(Array.isArray(ctx.knowledgePosts), 'knowledgePosts must recover as an array even if stored as object');

    // Restore stress test data
    storage.setItem('thunglom_posts_v2', validJson);
    ctx.initLocalStorage();
    assert.strictEqual(ctx.knowledgePosts.length, initialPostCount + 30, 'Stress posts successfully restored');
  });

  test('3.4: High-density image payload stress: 30 posts with embedded Base64 Data URIs (1.5MB) persist & reload safely', () => {
    // Construct a separate sandbox to test high-density embedded Base64 posts
    const hdEnv = loadSandboxEnvironment({ page: 'community.html', scripts: ['js/data.js', 'js/auth.js', 'js/community.js'] });
    const hdCtx = hdEnv.context;
    hdCtx.initLocalStorage();
    hdCtx.alert = () => {};

    // 50KB mock base64 data URL per image
    const mockBase64Img = 'data:image/jpeg;base64,' + 'B'.repeat(50000);

    for (let i = 1; i <= 30; i++) {
      hdCtx.knowledgePosts.unshift({
        id: `post-hd-${i}`,
        authorId: 'usr-president',
        author: 'นายอานุก (ประธานกลุ่ม)',
        content: `โพสต์ความละเอียดสูงภาพถ่ายแปลงนา #${i}`,
        image: mockBase64Img,
        category: 'ทั่วไป',
        likes: 0,
        likedBy: [],
        comments: []
      });
    }

    hdCtx.saveAllState();
    const stored = hdCtx.localStorage.getItem('thunglom_posts_v2');
    const byteLen = Buffer.byteLength(stored, 'utf8');
    const mbLen = byteLen / (1024 * 1024);
    console.log(`\n    30 Embedded Base64 posts size: ${mbLen.toFixed(2)} MB (${byteLen} bytes)`);

    assert.ok(mbLen >= 1.4 && mbLen <= 2.0, `Expected 1.4MB - 2.0MB payload (actual: ${mbLen.toFixed(2)} MB)`);
    assert.ok(mbLen < 5.0, 'Must remain under 5MB browser quota ceiling');

    // Verify reload from LocalStorage
    hdCtx.initLocalStorage();
    assert.strictEqual(hdCtx.knowledgePosts.length, 33, 'All 33 posts must survive reload');
    assert.strictEqual(hdCtx.knowledgePosts[0].image.length, mockBase64Img.length, 'Base64 image data must remain uncorrupted');

    // Verify render of high-density posts
    hdCtx.renderDiscussionFeed();
    const container = hdEnv.document.getElementById('communityFeedContainer');
    assert.ok(container._innerHTML.includes('post-hd-30'), 'DOM must contain post-hd-30 card');
  });

  // --------------------------------------------------------------------------
  // SECTION 4: Concurrency & Rapid Toggle State Invariants
  // --------------------------------------------------------------------------
  console.log(`\n${BOLD}${YELLOW}>>> SECTION 4: Concurrency & Rapid Toggle State Invariants${RESET}`);

  test('4.1: Multi-user concurrent like toggles maintains likes === likedBy.length invariant', () => {
    const post = ctx.knowledgePosts[0];
    post.likes = 0;
    post.likedBy = [];

    const userIds = [
      'usr-01', 'usr-02', 'usr-03', 'usr-04', 'usr-05',
      'usr-06', 'usr-07', 'usr-08', 'usr-09', 'usr-10',
      'usr-11', 'usr-12', 'usr-13', 'usr-14', 'usr-15'
    ];

    // 15 users sequentially like the post
    userIds.forEach(uid => {
      ctx.currentUser = { id: uid, fullName: `User ${uid}`, role: 'FARMER' };
      ctx.toggleLikePost(post.id);
    });

    assert.strictEqual(post.likes, 15, 'Post likes should be exactly 15');
    assert.strictEqual(post.likedBy.length, 15, 'likedBy array should have 15 user IDs');

    // Verify all IDs are in likedBy
    userIds.forEach(uid => {
      assert.ok(post.likedBy.includes(uid), `likedBy must include ${uid}`);
    });

    // 7 users unlike
    const unlikingUsers = userIds.slice(0, 7);
    unlikingUsers.forEach(uid => {
      ctx.currentUser = { id: uid, fullName: `User ${uid}`, role: 'FARMER' };
      ctx.toggleLikePost(post.id);
    });

    assert.strictEqual(post.likes, 8, 'Post likes should decrease to 8');
    assert.strictEqual(post.likedBy.length, 8, 'likedBy array should decrease to 8');

    // Invariant check: post.likes must equal post.likedBy.length
    assert.strictEqual(post.likes, post.likedBy.length, 'Invariant likes === likedBy.length must strictly hold');
  });

  test('4.2: Rapid double-toggle idempotency (ON then OFF returns to baseline)', () => {
    const post = ctx.knowledgePosts[1];
    const initialLikes = post.likes;
    const initialLikedByLength = post.likedBy.length;
    const testUser = { id: 'usr-rapid-tester', fullName: 'Rapid Tester', role: 'MEMBER' };
    ctx.currentUser = testUser;

    // Toggle 1: Like
    ctx.toggleLikePost(post.id);
    assert.strictEqual(post.likes, initialLikes + 1, 'Like must increment');
    assert.ok(post.likedBy.includes(testUser.id), 'likedBy must include test user');

    // Toggle 2: Unlike
    ctx.toggleLikePost(post.id);
    assert.strictEqual(post.likes, initialLikes, 'Likes must return to original');
    assert.strictEqual(post.likedBy.length, initialLikedByLength, 'likedBy count must return to original');
    assert.ok(!post.likedBy.includes(testUser.id), 'likedBy must not contain test user');
  });

  test('4.3: Randomized stress interleaving: 100 rapid like/unlike actions invariant verification', () => {
    const post = ctx.knowledgePosts[2];
    post.likes = 0;
    post.likedBy = [];

    const actors = ['uA', 'uB', 'uC', 'uD', 'uE', 'uF', 'uG', 'uH'];

    // Perform 100 randomized actions
    for (let i = 0; i < 100; i++) {
      const actorId = actors[i % actors.length];
      ctx.currentUser = { id: actorId, fullName: `Actor ${actorId}`, role: 'FARMER' };
      ctx.toggleLikePost(post.id);

      // Verify invariant after EVERY single operation
      assert.strictEqual(post.likes, post.likedBy.length, `Iteration ${i}: Invariant post.likes === post.likedBy.length violated! (likes=${post.likes}, arrayLen=${post.likedBy.length})`);
      assert.ok(post.likes >= 0, `Iteration ${i}: likes count became negative (${post.likes})`);
    }

    console.log(`\n    100 interleaved toggles finished: final likes = ${post.likes}, unique likers = ${post.likedBy.length}`);
  });

  test('4.4: Negative clamp defense: unliking a zero-like post cannot produce negative numbers', () => {
    const post = ctx.knowledgePosts[3];
    post.likes = 0;
    post.likedBy = [];

    // Force call toggle when user was NOT in likedBy (should add)
    ctx.currentUser = { id: 'usr-fresh', fullName: 'Fresh User', role: 'FARMER' };
    ctx.toggleLikePost(post.id);
    assert.strictEqual(post.likes, 1);

    // Toggle off
    ctx.toggleLikePost(post.id);
    assert.strictEqual(post.likes, 0);

    // Manually force likedBy to be empty and likes to be 0, then tamper with state to trigger decrement
    post.likedBy = ['usr-fresh'];
    post.likes = 0; // Inconsistent edge state
    ctx.toggleLikePost(post.id);
    assert.strictEqual(post.likes, 0, 'Math.max(0, post.likes - 1) must prevent negative likes');
  });

  // --------------------------------------------------------------------------
  // SECTION 5: Edge Cases, Security & Input Sanitization
  // --------------------------------------------------------------------------
  console.log(`\n${BOLD}${YELLOW}>>> SECTION 5: Edge Cases, Security & Input Sanitization${RESET}`);

  test('5.1: XSS / Script Injection sanitization in post content and comments', () => {
    const maliciousPayload = '<script>window.pwned=true;alert("XSS")</script><img src="x" onerror="window.pwned=true">';
    const inputEl = doc.getElementById('postContentInput');
    inputEl.value = maliciousPayload;
    ctx.createNewPost();

    const created = ctx.knowledgePosts[0];
    assert.strictEqual(created.content, maliciousPayload, 'Raw content stored verbatim');

    // Render feed
    ctx.renderDiscussionFeed();

    const feedHtml = doc.getElementById('communityFeedContainer').innerHTML;
    assert.ok(!feedHtml.includes('<script>window.pwned=true'), 'Raw unescaped <script> tag must NOT exist in rendered DOM HTML');
    assert.ok(feedHtml.includes('&lt;script&gt;'), 'HTML special characters must be properly escaped (&lt;script&gt;)');

    // Also test comments
    ctx.addCommentToPost(created.id, maliciousPayload);
    ctx.renderDiscussionFeed();
    const updatedHtml = doc.getElementById('communityFeedContainer').innerHTML;
    assert.ok(!updatedHtml.includes('<img src="x" onerror="window.pwned=true">'), 'Raw unescaped onerror attribute must NOT exist in comment HTML');
  });

  test('5.2: Complex Thai diacritics, unicode emoji, and zero-width characters in posts', () => {
    const thaiText = 'ข้าวพันธุ์ กข43 🌾 แข็งแรงดี ไม่พบเพลี้ยกระโดดสีน้ำตาล ณ วันที่ ๒๙ ตุลาคม ๒๕๖๙ 🇹🇭 💯';
    const inputEl = doc.getElementById('postContentInput');
    inputEl.value = thaiText;
    ctx.createNewPost();

    const latest = ctx.knowledgePosts[0];
    assert.strictEqual(latest.content, thaiText, 'Thai text with diacritics and emojis must be preserved exactly');

    ctx.renderDiscussionFeed();
    const feedHtml = doc.getElementById('communityFeedContainer').innerHTML;
    assert.ok(feedHtml.includes('กข43 🌾'), 'Thai text and emoji must render in DOM');
  });

  test('5.3: Whitespace-only post and comment rejection boundaries', () => {
    const inputEl = doc.getElementById('postContentInput');
    const countBefore = ctx.knowledgePosts.length;

    inputEl.value = '    \n\t   ';
    const postRes = ctx.createNewPost();
    assert.strictEqual(postRes, false, 'Whitespace-only post must return false and be rejected');
    assert.strictEqual(ctx.knowledgePosts.length, countBefore, 'knowledgePosts length must not change');

    const commentRes = ctx.addCommentToPost(ctx.knowledgePosts[0].id, '    \n   ');
    assert.strictEqual(commentRes, false, 'Whitespace-only comment must return false and be rejected');
  });

  test('5.4: Extremely long text handling (5,000+ characters) without UI crash', () => {
    const longText = 'คำแนะนำการดูแลแปลงนาข้าวอินทรีย์ '.repeat(200); // ~6,400 chars
    const inputEl = doc.getElementById('postContentInput');
    inputEl.value = longText;
    const res = ctx.createNewPost();
    assert.strictEqual(res, true, 'Long text post creation must succeed');

    // Render feed
    ctx.renderDiscussionFeed();
    const cardEl = doc.getElementById(`postCard_${ctx.knowledgePosts[0].id}`);
    assert.ok(cardEl, 'Post card must render successfully for 6,400 char post');
  });

  // --------------------------------------------------------------------------
  // Summary & Verdict
  // --------------------------------------------------------------------------
  console.log(`\n${BOLD}${MAGENTA}================================================================${RESET}`);
  console.log(`${BOLD}${MAGENTA}🏁 ADVERSARIAL STRESS SUITE COMPLETE${RESET}`);
  console.log(`${BOLD}${MAGENTA}================================================================${RESET}`);
  console.log(`Total Stress Tests : ${results.total}`);
  console.log(`${GREEN}Passed Tests       : ${results.passed}${RESET}`);
  console.log(`${results.failed > 0 ? RED : GREEN}Failed Tests       : ${results.failed}${RESET}`);

  if (results.failed > 0) {
    console.log(`\n${RED}FAILURES DETAIL:${RESET}`);
    results.failures.forEach((f, idx) => {
      console.log(`${idx + 1}. ${f.name}: ${f.error.message}`);
    });
    process.exit(1);
  } else {
    console.log(`\n${BOLD}${GREEN}🎉 ALL ${results.passed} ADVERSARIAL STRESS CHALLENGES PASSED!${RESET}\n`);
    process.exit(0);
  }
}

runAdversarialStressSuite().catch(err => {
  console.error("Fatal suite runner error:", err);
  process.exit(1);
});
