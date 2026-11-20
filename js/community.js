/* ==========================================================================
   ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
   Community Module: Facebook-Style Discussion Feed & Member Farm Plot Checker
   (กระดานสนทนาชุมชน • ทำเนียบไร่นาสมาชิก 28 คน • ระบบจัดการรูปภาพ & ย่อขนาด)
   ========================================================================== */

// Global State for Community Views
let activeCommunityTab = 'FEED'; // 'FEED' or 'ROSTER'
let activeRosterFilter = 'ALL';
let rosterSearchQuery = '';
let activeFeedCategory = 'ALL';
let feedSearchQuery = '';
let activeNewPostCategory = 'เมล็ดพันธุ์';
let selectedNewPostImage = null; // { url, title, isUpload }

// ==========================================================================
// 1. Initialization
// ==========================================================================
function initCommunityPage() {
  initLocalStorage();

  // Initialize view tabs
  switchCommunityTab('FEED');

  // Initialize UI components
  updateCreatePostAuthorUI();
  initSampleGalleryModalUI();
  renderExecutiveDashboard();
  renderCommunityApprovalQueue();
  renderDiscussionFeed();
  renderPersonnelSummaryMetrics();
  renderCommunityTable();

  // Listen for storage changes across tabs
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('storage', (e) => {
      if (e.key === 'thunglom_posts_v2' || e.key === 'thunglom_approvals_v2') {
        initLocalStorage();
        renderCommunityApprovalQueue();
        renderDiscussionFeed();
      } else if (e.key === 'thunglom_roster_v2') {
        initLocalStorage();
        renderCommunityTable();
      }
    });
  }
}

// Hook into quick role switch to keep Create Post card responsive
if (typeof window !== 'undefined') {
  const prevQuickSwitch = window.switchUserRoleQuick;
  window.switchUserRoleQuick = function(roleKey) {
    if (typeof prevQuickSwitch === 'function') {
      prevQuickSwitch(roleKey);
    }
    updateCreatePostAuthorUI();
    renderExecutiveDashboard();
    renderCommunityApprovalQueue();
    renderDiscussionFeed();
    renderCommunityTable();
  };
}

function renderCommunityApprovalQueue() {
  const container = document.getElementById('communityApprovalQueue');
  if (!container) return;

  const canApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto() : true;
  const list = (typeof pendingApprovals !== 'undefined' && Array.isArray(pendingApprovals)) ? pendingApprovals : [];
  const pendingItems = list.filter(item => item.status === 'PENDING');

  container.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-stone-100">
      <div class="flex items-center space-x-2">
        <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${pendingItems.length > 0 ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-emerald-100 text-emerald-900'}">
          🛡️ คิวรออนุมัติ (${pendingItems.length} รายการ)
        </span>
        <strong class="font-display text-xs sm:text-sm text-stone-900">
          ระบบอนุมัติการอัปโหลดภาพเข้าโปรไฟล์ / ภาพโพสต์ / การปักหมุด
        </strong>
      </div>
      <span class="text-[11px] font-semibold ${canApprove ? 'text-emerald-800' : 'text-amber-800'}">
        ${canApprove
          ? '✓ คุณมีสิทธิ์อนุมัติ (หัวหน้า / รองประธาน / แอดมิน / สมาชิก)'
          : '⏳ บัญชีเกษตรกร: เมื่ออัปโหลดรูปภาพเข้าโปรไฟล์หรือปักหมุด ต้องรอหัวหน้า รองประธาน แอดมิน หรือสมาชิกอนุมัติก่อน'}
      </span>
    </div>

    ${pendingItems.length === 0 ? `
      <div class="p-2.5 rounded-xl bg-stone-50 text-center text-xs text-stone-500">
        ✓ ไม่มีคำขออัปโหลดรูปภาพหรือปักหมุดค้างรออนุมัติ
      </div>
    ` : `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        ${pendingItems.map(req => `
          <div class="p-3 rounded-xl bg-amber-50/50 border border-amber-200 flex gap-3 items-start text-xs">
            <img src="${req.photo}" alt="${req.title}" class="w-16 h-16 rounded-lg object-cover border border-stone-200 shrink-0 bg-white">
            <div class="flex-1 min-w-0 space-y-1">
              <div class="font-bold text-stone-900 truncate">${req.title}</div>
              <div class="text-[11px] text-stone-600 line-clamp-1">${req.description || ''}</div>
              <div class="text-[10px] text-emerald-900 font-semibold">ผู้ส่ง: ${req.requesterName} (${req.requesterRoleLabel || req.requesterRole})</div>
              <div class="pt-1 flex items-center gap-2">
                ${canApprove ? `
                  <button type="button" onclick="approveCommunityRequest('${req.id}')" class="px-2.5 py-1 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-[11px] transition">
                    ✓ อนุมัติขึ้นเว็บ
                  </button>
                  <button type="button" onclick="rejectCommunityRequest('${req.id}')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px] transition">
                    ✕ ปฏิเสธ
                  </button>
                ` : `
                  <span class="px-2 py-0.5 rounded bg-stone-200/80 text-stone-700 font-semibold text-[10px]">
                    🔒 รอหัวหน้า / รองประธาน / แอดมิน / สมาชิก กดอนุมัติ
                  </span>
                `}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `}
  `;
}

function approveCommunityRequest(reqId) {
  const canApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto() : true;
  if (!canApprove) {
    alert("⛔ เฉพาะหัวหน้า(ประธาน) รองประธาน แอดมิน และสมาชิกเท่านั้นที่มีสิทธิ์อนุมัติรูปภาพและการปักหมุด");
    return;
  }

  const req = (typeof pendingApprovals !== 'undefined' ? pendingApprovals : []).find(r => r.id === reqId);
  if (!req) return;

  const approver = getCurrentUserSafe();
  req.status = 'APPROVED';
  req.approvedBy = approver.fullName;

  if (req.type === 'PIN_UPLOAD' && req.pinPayload) {
    req.pinPayload.approvalStatus = 'APPROVED';
    mapPins.unshift(req.pinPayload);
  } else if (req.type === 'PROFILE_PHOTO') {
    if (req.targetUserId) {
      const u = registeredUsers.find(item => item.id === req.targetUserId);
      if (u) u.avatar = req.photo;
      if (currentUser && currentUser.id === req.targetUserId) {
        currentUser.avatar = req.photo;
        localStorage.setItem('thunglom_current_user_v2', JSON.stringify(currentUser));
      }
    }
    if (req.targetPlotId) {
      const p = userPlots.find(item => item.id === req.targetPlotId);
      if (p) p.profilePhoto = req.photo;
    }
    if (req.targetMemberId) {
      const m = communityRoster.find(item => item.id === req.targetMemberId || item.code === req.targetMemberId);
      if (m) m.profilePhoto = req.photo;
    }
  } else if (req.type === 'POST_IMAGE' && req.targetPostId) {
    const post = knowledgePosts.find(p => p.id === req.targetPostId);
    if (post) {
      post.imageApprovalStatus = 'APPROVED';
      post.approvedBy = approver.fullName;
    }
  }

  saveAllState();
  updateCreatePostAuthorUI();
  renderCommunityApprovalQueue();
  renderDiscussionFeed();
  renderCommunityTable();
  if (typeof showToast === 'function') {
    showToast(`✓ อนุมัติ "${req.title}" เรียบร้อยแล้ว!`);
  }
}

function rejectCommunityRequest(reqId) {
  const canApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto() : true;
  if (!canApprove) {
    alert("⛔ เฉพาะหัวหน้า(ประธาน) รองประธาน แอดมิน และสมาชิกเท่านั้นที่มีสิทธิ์จัดการคำขออนุมัติ");
    return;
  }
  const req = (typeof pendingApprovals !== 'undefined' ? pendingApprovals : []).find(r => r.id === reqId);
  if (!req) return;
  req.status = 'REJECTED';
  saveAllState();
  renderCommunityApprovalQueue();
  if (typeof showToast === 'function') {
    showToast(`ปฏิเสธคำขอ "${req.title}" แล้ว`);
  }
}

async function handleUserAvatarUpload(event) {
  const file = event && event.target && event.target.files && event.target.files[0];
  if (!file) return;

  try {
    const dataUrl = await compressImageToDataUrl(file, 400, 0.8);
    const user = getCurrentUserSafe();
    const canDirectApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto(user) : true;

    if (!canDirectApprove) {
      const reqObj = {
        id: "req-avatar-" + Date.now(),
        type: "PROFILE_PHOTO",
        status: "PENDING",
        requesterId: user.id,
        requesterName: user.fullName,
        requesterRole: user.role,
        requesterRoleLabel: user.roleLabel || "เกษตรกร",
        targetUserId: user.id,
        targetMemberId: user.memberCode || "M-09",
        createdAt: formatThaiDate(new Date()),
        title: `ขออัปโหลดรูปเข้าโปรไฟล์: ${user.fullName}`,
        description: "อัปโหลดรูปภาพโปรไฟล์สมาชิก/แปลงนาเข้าสู่ระบบ",
        photo: dataUrl
      };
      if (typeof pendingApprovals !== 'undefined' && Array.isArray(pendingApprovals)) {
        pendingApprovals.unshift(reqObj);
      }
      saveAllState();
      renderCommunityApprovalQueue();
      if (typeof showToast === 'function') {
        showToast("⏳ ส่งรูปโปรไฟล์เข้าคิวรออนุมัติแล้ว! ต้องรอหัวหน้า รองประธาน แอดมิน หรือสมาชิกอนุมัติก่อน");
      }
    } else {
      user.avatar = dataUrl;
      if (typeof currentUser !== 'undefined' && currentUser) {
        currentUser.avatar = dataUrl;
        localStorage.setItem('thunglom_current_user_v2', JSON.stringify(currentUser));
      }
      saveAllState();
      updateCreatePostAuthorUI();
      renderDiscussionFeed();
      if (typeof showToast === 'function') {
        showToast("✓ อัปเดตรูปภาพโปรไฟล์ของคุณเรียบร้อยแล้ว!");
      }
    }
  } catch (err) {
    alert("ไม่สามารถอัปโหลดรูปภาพได้ กรุณาลองใหม่อีกครั้ง");
  }
}

// ==========================================================================
// 2. View Tab Switching (Feed vs. 28-Member Roster)
// ==========================================================================
function switchCommunityTab(tabName) {
  activeCommunityTab = tabName;

  const feedView = document.getElementById('viewCommunityFeed');
  const rosterView = document.getElementById('viewCommunityRoster');
  const tabBtnFeed = document.getElementById('tabBtnFeed');
  const tabBtnRoster = document.getElementById('tabBtnRoster');

  if (tabName === 'FEED') {
    if (feedView) feedView.classList.remove('hidden');
    if (rosterView) rosterView.classList.add('hidden');

    if (tabBtnFeed) {
      tabBtnFeed.className = "px-5 py-3 text-sm font-bold border-b-2 border-emerald-800 text-emerald-950 flex items-center space-x-2 transition bg-emerald-50/40";
    }
    if (tabBtnRoster) {
      tabBtnRoster.className = "px-5 py-3 text-sm font-semibold border-b-2 border-transparent text-stone-500 hover:text-stone-800 hover:border-stone-300 flex items-center space-x-2 transition";
    }
    renderDiscussionFeed();
  } else {
    if (feedView) feedView.classList.add('hidden');
    if (rosterView) rosterView.classList.remove('hidden');

    if (tabBtnFeed) {
      tabBtnFeed.className = "px-5 py-3 text-sm font-semibold border-b-2 border-transparent text-stone-500 hover:text-stone-800 hover:border-stone-300 flex items-center space-x-2 transition";
    }
    if (tabBtnRoster) {
      tabBtnRoster.className = "px-5 py-3 text-sm font-bold border-b-2 border-emerald-800 text-emerald-950 flex items-center space-x-2 transition bg-emerald-50/40";
    }
    renderPersonnelSummaryMetrics();
    renderCommunityTable();
  }

  if (typeof lucide !== 'undefined' && lucide.createIcons) {
    lucide.createIcons();
  }
}

// ==========================================================================
// 3. User Metadata Resolvers
// ==========================================================================
function getCurrentUserSafe() {
  if (typeof currentUser !== 'undefined' && currentUser) {
    return currentUser;
  }
  if (typeof registeredUsers !== 'undefined' && registeredUsers.length > 0) {
    return registeredUsers[1] || registeredUsers[0];
  }
  return {
    id: "usr-president",
    fullName: "นายอานุก (ประธานกลุ่ม)",
    role: "PRESIDENT",
    roleLabel: "ประธานกลุ่ม",
    memberCode: "TL-PRE-01"
  };
}

function getUserFarmLocation(user) {
  if (!user) return "บ้านทุ่งล้อม ม.9";
  if (user.farmLocation) return user.farmLocation;

  if (typeof communityRoster !== 'undefined' && Array.isArray(communityRoster)) {
    const member = communityRoster.find(m => 
      (user.memberCode && m.code === user.memberCode) ||
      (user.id && m.id === user.id) ||
      (m.name && user.fullName && (m.name.includes(user.fullName) || user.fullName.includes(m.name)))
    );
    if (member && member.plotName) {
      const area = member.decimalRai > 0 ? ` (${member.decimalRai} ไร่)` : '';
      return `${member.plotName}${area}`;
    }
  }

  if (user.role === 'PRESIDENT') return "แปลงต้นแบบทุ่งล้อมเหนือ (18.5 ไร่ • กข43)";
  if (user.role === 'VICE_PRESIDENT') return "แปลงคลองซอย 2 ม.9 (16.0 ไร่ • มะลิ 105)";
  if (user.role === 'MEMBER') return "แปลงเมล็ดพันธุ์ ม.9 โซน A1 (15.0 ไร่)";
  if (user.role === 'FARMER') return "แปลงทุ่งล้อมใต้ 1 (9.0 ไร่)";
  return "บ้านทุ่งล้อม ม.9";
}

function getRoleBadgeText(roleKey) {
  const role = String(roleKey || '').toUpperCase();
  if (role.includes('PRESIDENT') && !role.includes('VICE')) return "👑 ประธานกลุ่ม";
  if (role.includes('VICE')) return "🛡️ รองประธานกลุ่ม";
  if (role.includes('MEMBER')) return "🌾 สมาชิกกลุ่ม (1/5)";
  if (role.includes('FARMER')) return "👨‍🌾 เกษตรกร (1/20)";
  if (role.includes('ADMIN')) return "⚙️ แอดมินระบบ";
  return "สมาชิกกลุ่ม";
}

function createFallbackAvatarSvg(name) {
  const clean = String(name || 'ส').replace(/^(นาย|นางสาว|นาง|นส\.)/, '').trim();
  const initials = clean.substring(0, 2) || "TL";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
    <rect width="80" height="80" rx="40" fill="#065F46"/>
    <text x="40" y="48" font-family="'Noto Sans Thai', sans-serif" font-size="28" font-weight="bold" fill="#FDE047" text-anchor="middle">${initials}</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatTimeAgo(timestamp) {
  if (!timestamp) return 'เมื่อสักครู่';
  const now = Date.now();
  const diffSec = Math.floor((now - timestamp) / 1000);
  if (diffSec < 60) return 'เมื่อสักครู่';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ชม. ที่แล้ว`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'เมื่อวานนี้';
  if (diffDays < 7) return `${diffDays} วันที่แล้ว`;
  return formatThaiDate(new Date(timestamp));
}

// ==========================================================================
// 4. Create Post Card Operations
// ==========================================================================
function updateCreatePostAuthorUI() {
  const user = getCurrentUserSafe();
  const nameEl = document.getElementById('createPostAuthorName');
  const avatarEl = document.getElementById('createPostAvatar');
  const badgeEl = document.getElementById('createPostRoleBadge');
  const locEl = document.getElementById('createPostFarmLocation');

  if (nameEl) nameEl.innerText = user.fullName;
  if (badgeEl) badgeEl.innerText = getRoleBadgeText(user.role);
  if (locEl) locEl.innerText = `📍 ${getUserFarmLocation(user)}`;

  if (avatarEl) {
    const avatarUrl = user.avatar || getFarmerAvatar(user.role);
    avatarEl.src = avatarUrl;
    avatarEl.onerror = function() {
      this.onerror = null;
      this.src = createFallbackAvatarSvg(user.fullName);
    };
  }
}

function setNewPostCategory(catName) {
  activeNewPostCategory = catName;
  ['เมล็ดพันธุ์', 'โรคพืช', 'ราคาตลาด', 'เครื่องจักร', 'ทั่วไป'].forEach(cat => {
    const btn = document.getElementById(`btnPostCat_${cat}`);
    if (btn) {
      if (cat === catName) {
        btn.className = "category-chip category-chip-active";
      } else {
        btn.className = "category-chip category-chip-inactive";
      }
    }
  });
}

function fillQuickCommunityPost(catName, text) {
  if (catName) setNewPostCategory(catName);
  const inputEl = document.getElementById('postContentInput');
  if (inputEl && text) {
    inputEl.value = text;
    inputEl.focus();
  }
  if (typeof showToast === 'function') {
    showToast(`⚡ กรอกข้อความหมวด "${catName}" แล้ว กด "🚀 โพสต์สู่ชุมชน" ได้ทันที!`);
  }
}

function triggerImageUpload() {
  const fileInput = document.getElementById('postImageFileInput');
  if (fileInput) fileInput.click();
}

async function handlePostImageUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.type || !file.type.startsWith('image/')) {
    alert("ไฟล์ที่เลือกไม่ใช่รูปภาพ กรุณาเลือกไฟล์ JPG, PNG หรือ WebP");
    if (typeof showToast === 'function') showToast("ไฟล์ที่เลือกไม่ใช่รูปภาพ");
    event.target.value = '';
    return;
  }

  try {
    const dataUrl = await compressImageToDataUrl(file, 800, 0.75);
    selectedNewPostImage = {
      url: dataUrl,
      title: file.name,
      isUpload: true
    };

    renderAttachedImagePreview();
    if (typeof showToast === 'function') {
      showToast("แนบและย่อขนาดรูปภาพเรียบร้อย (< 80KB)");
    }
  } catch (err) {
    console.error("Image upload compression failed:", err);
    alert(err.message || "เกิดข้อผิดพลาดในการประมวลผลรูปภาพ");
  }
}

function renderAttachedImagePreview() {
  const container = document.getElementById('postImagePreviewContainer');
  const imgEl = document.getElementById('postImagePreviewImg');
  const titleEl = document.getElementById('postImagePreviewTitle');

  if (!container || !imgEl) return;

  if (selectedNewPostImage && selectedNewPostImage.url) {
    imgEl.src = selectedNewPostImage.url;
    if (titleEl) titleEl.innerText = selectedNewPostImage.title || "รูปภาพแนบ";
    container.classList.remove('hidden');
  } else {
    container.classList.add('hidden');
    imgEl.src = '';
  }
}

function removeSelectedImage() {
  selectedNewPostImage = null;
  renderAttachedImagePreview();
  const fileInput = document.getElementById('postImageFileInput');
  if (fileInput) fileInput.value = '';
}

// Sample Farm Assets Modal Picker
function initSampleGalleryModalUI() {
  const grid = document.getElementById('sampleGalleryGrid');
  if (!grid) return;

  const assets = (typeof getSampleFarmImages === 'function') ? getSampleFarmImages() : (typeof SAMPLE_FARM_ASSETS !== 'undefined' ? SAMPLE_FARM_ASSETS : []);

  grid.innerHTML = assets.map(asset => `
    <div onclick="selectSampleImage('${asset.id}', '${asset.title}')" class="sample-gallery-card group bg-stone-50 border border-stone-200 p-2.5 rounded-xl hover:border-emerald-600 transition">
      <div class="h-28 rounded-lg overflow-hidden bg-stone-200 relative mb-2">
        <img src="${asset.thumb || asset.url}" alt="${asset.title}" class="w-full h-full object-cover group-hover:scale-105 transition duration-200" onerror="this.onerror=null;this.src='${createFallbackFarmSvg(asset.category, asset.title)}'">
        <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-stone-900/75 text-white text-[10px] font-bold backdrop-blur-xs">
          ${asset.category}
        </span>
      </div>
      <div class="text-left">
        <h5 class="font-bold text-xs text-stone-900 group-hover:text-emerald-800 truncate">${asset.title}</h5>
        <p class="text-[11px] text-stone-500 truncate">${asset.subtitle}</p>
      </div>
    </div>
  `).join('');
}

function openSampleGalleryModal() {
  const modal = document.getElementById('modalSampleGallery');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeSampleGalleryModal() {
  const modal = document.getElementById('modalSampleGallery');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function selectSampleImage(assetIdOrUrl, title) {
  const assets = (typeof getSampleFarmImages === 'function') ? getSampleFarmImages() : (typeof SAMPLE_FARM_ASSETS !== 'undefined' ? SAMPLE_FARM_ASSETS : []);
  const found = assets.find(a => a.id === assetIdOrUrl || a.url === assetIdOrUrl);

  const url = found ? found.url : assetIdOrUrl;
  const imageTitle = title || (found ? found.title : "ภาพประกอบแปลงนา");

  selectedNewPostImage = {
    url,
    title: imageTitle,
    isUpload: false
  };

  renderAttachedImagePreview();
  closeSampleGalleryModal();
  if (typeof showToast === 'function') {
    showToast(`เลือกภาพ "${imageTitle}" เรียบร้อยแล้ว`);
  }
}

// Submit New Community Post
function createNewPost(event) {
  if (event && event.preventDefault) event.preventDefault();

  const inputEl = document.getElementById('postContentInput');
  if (!inputEl) return false;

  const rawText = inputEl.value;
  const trimmed = (rawText || '').trim();

  // Boundary condition check: reject empty or whitespace-only post
  if (!trimmed) {
    alert("กรุณากรอกข้อความที่ต้องการโพสต์หรือคำถามเรื่องทำนา");
    if (typeof showToast === 'function') showToast("กรุณากรอกข้อความก่อนโพสต์");
    return false;
  }

  const user = getCurrentUserSafe();
  const farmLoc = getUserFarmLocation(user);
  const roleBadge = getRoleBadgeText(user.role);
  const authorAvatar = user.avatar || getFarmerAvatar(user.role);
  const canDirectApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto(user) : true;
  const hasImage = !!(selectedNewPostImage && selectedNewPostImage.url);

  const newPost = {
    id: "post-" + Date.now(),
    authorId: user.id || "usr-president",
    author: user.fullName,
    authorRole: user.role,
    roleBadge,
    farmLocation: farmLoc,
    authorAvatar,
    date: formatThaiDate(new Date()),
    timestamp: Date.now(),
    category: activeNewPostCategory || "ทั่วไป",
    topic: `${activeNewPostCategory}: ${trimmed.substring(0, 45)}${trimmed.length > 45 ? '...' : ''}`,
    content: trimmed,
    image: hasImage ? selectedNewPostImage.url : null,
    caption: hasImage ? selectedNewPostImage.title : "",
    imageApprovalStatus: hasImage ? (canDirectApprove ? "APPROVED" : "PENDING") : "APPROVED",
    likes: 0,
    likedBy: [],
    comments: []
  };

  // Prepend to feed (reverse chronological: newest first)
  knowledgePosts.unshift(newPost);

  // If image was uploaded by a Farmer, also add to approval queue so Board/Admin/Member can approve it
  if (hasImage && !canDirectApprove && typeof pendingApprovals !== 'undefined' && Array.isArray(pendingApprovals)) {
    pendingApprovals.unshift({
      id: "req-postimg-" + Date.now(),
      type: "POST_IMAGE",
      status: "PENDING",
      requesterId: user.id,
      requesterName: user.fullName,
      requesterRole: user.role,
      requesterRoleLabel: user.roleLabel || "เกษตรกร",
      targetPostId: newPost.id,
      createdAt: formatThaiDate(new Date()),
      title: `ขออัปโหลดรูปประกอบโพสต์: ${newPost.topic}`,
      description: trimmed,
      photo: selectedNewPostImage.url
    });
  }

  saveAllState();

  // Reset form
  inputEl.value = '';
  removeSelectedImage();
  renderCommunityApprovalQueue();
  renderDiscussionFeed();

  if (typeof showToast === 'function') {
    if (hasImage && !canDirectApprove) {
      showToast("⏳ โพสต์ข้อความแล้ว (รูปภาพที่แนบกำลังรอหัวหน้า/รองประธาน/แอดมิน/สมาชิกอนุมัติ)");
    } else {
      showToast("เผยแพร่โพสต์สู่กระดานสนทนาชุมชนเรียบร้อยแล้ว!");
    }
  }
  return true;
}

// ==========================================================================
// 5. Discussion Feed Rendering & Filtering
// ==========================================================================
function filterFeedByCategory(categoryKey) {
  activeFeedCategory = categoryKey;
  ['ALL', 'เมล็ดพันธุ์', 'โรคพืช', 'ราคาตลาด', 'เครื่องจักร', 'ทั่วไป'].forEach(cat => {
    const btn = document.getElementById(`btnFilterFeed_${cat}`);
    if (btn) {
      if (cat === categoryKey) {
        btn.className = "category-chip category-chip-active";
      } else {
        btn.className = "category-chip category-chip-inactive";
      }
    }
  });
  renderDiscussionFeed();
}

function onSearchFeedInput(val) {
  feedSearchQuery = (val || '').trim().toLowerCase();
  renderDiscussionFeed();
}

function renderDiscussionFeed() {
  const container = document.getElementById('communityFeedContainer') || document.getElementById('communityFeedStream');
  if (!container) return;

  const countBadge = document.getElementById('badgePostCount');
  if (countBadge) countBadge.innerText = knowledgePosts.length;

  const user = getCurrentUserSafe();
  const currentUserId = user.id;

  // Filter posts
  let filtered = knowledgePosts.filter(post => {
    if (activeFeedCategory !== 'ALL' && post.category !== activeFeedCategory) {
      return false;
    }
    if (feedSearchQuery) {
      const haystack = `${post.author} ${post.roleBadge} ${post.category} ${post.topic} ${post.content} ${post.farmLocation}`.toLowerCase();
      return haystack.includes(feedSearchQuery);
    }
    return true;
  });

  const countEl = document.getElementById('feedShowingCount');
  if (countEl) countEl.innerText = `แสดง ${filtered.length} จาก ${knowledgePosts.length} โพสต์`;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="agri-card p-12 text-center bg-white space-y-3">
        <div class="text-4xl">🌾</div>
        <h4 class="font-display font-bold text-base text-stone-800">ยังไม่มีโพสต์ในหมวดหมู่นี้</h4>
        <p class="text-xs text-stone-500 max-w-sm mx-auto">ร่วมเป็นคนแรกที่เริ่มการสนทนา แลกเปลี่ยนเทคนิคการทำนา หรือสอบถามพี่น้องชาวนาบ้านทุ่งล้อม ม.9 ได้เลย!</p>
        <button onclick="setNewPostCategory('ทั่วไป');document.getElementById('postContentInput').focus()" class="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs transition">
          ✍️ เริ่มเขียนโพสต์แรก
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(post => {
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const likedBy = Array.isArray(post.likedBy) ? post.likedBy : [];
    const isLiked = likedBy.includes(currentUserId);
    const timeDisplay = formatTimeAgo(post.timestamp) || post.date || "เมื่อสักครู่";
    const avatarUrl = post.authorAvatar || getFarmerAvatar(post.roleBadge || post.author);

    // Escape text safely to prevent HTML script injection
    const escapedContent = escapeHtml(post.content);
    const escapedAuthor = escapeHtml(post.author);
    const escapedRoleBadge = escapeHtml(post.roleBadge || 'สมาชิกกลุ่ม');
    const escapedFarmLoc = escapeHtml(post.farmLocation || 'บ้านทุ่งล้อม ม.9');
    const escapedCategory = escapeHtml(post.category || 'ทั่วไป');
    const escapedImageParam = post.image ? String(post.image).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;') : '';
    const safeDataImgUrl = post.image ? String(post.image).replace(/"/g, '&quot;').replace(/'/g, '&#039;') : '';

    return `
      <article class="feed-card agri-card p-5 bg-white space-y-4" id="postCard_${post.id}">
        
        <!-- Post Header -->
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-center space-x-3">
            <img src="${avatarUrl}" alt="${escapedAuthor}" class="w-11 h-11 rounded-full object-cover border-2 border-emerald-700/30 shrink-0" onerror="this.onerror=null;this.src='${createFallbackAvatarSvg(post.author)}'">
            <div>
              <div class="flex flex-wrap items-center gap-1.5">
                <strong class="font-bold text-stone-900 text-sm hover:underline cursor-pointer">${escapedAuthor}</strong>
                <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-[10px] font-bold">
                  ${escapedRoleBadge}
                </span>
              </div>
              <div class="flex items-center space-x-2 text-[11px] text-stone-500 mt-0.5">
                <span>📍 ${escapedFarmLoc}</span>
                <span>•</span>
                <span title="${post.date}">${timeDisplay}</span>
              </div>
            </div>
          </div>

          <span class="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[10px] font-bold shrink-0">
            🏷️ ${escapedCategory}
          </span>
        </div>

        <!-- Post Content Body -->
        <div class="text-xs sm:text-sm text-stone-800 leading-relaxed whitespace-pre-line break-words">
          ${escapedContent}
        </div>

        <!-- Attached Media Image (if any) -->
        ${post.image ? `
        <div class="rounded-xl overflow-hidden border border-stone-200 bg-stone-100 shadow-2xs">
          <img src="${post.image}" alt="${escapeHtml(post.caption || 'ภาพประกอบ')}" class="w-full max-h-96 object-cover cursor-pointer hover:opacity-95 transition" data-zoom-url="${safeDataImgUrl}" onclick="zoomImageModal(this.getAttribute('data-zoom-url') || this.src || '${escapedImageParam}')" onerror="this.onerror=null;this.src='${createFallbackFarmSvg(post.category, post.author)}'">
          ${post.caption ? `<div class="px-3 py-1.5 bg-stone-50 text-[11px] text-stone-600 border-t border-stone-100 italic">${escapeHtml(post.caption)}</div>` : ''}
        </div>
        ` : ''}

        <!-- Engagement Stats Bar -->
        <div class="flex items-center justify-between text-xs text-stone-500 pt-2 pb-1 border-b border-stone-100">
          <button type="button" onclick="toggleLikePost('${post.id}')" class="flex items-center space-x-1.5 hover:opacity-80 cursor-pointer transition" title="คลิกเพื่อกดถูกใจโพสต์นี้">
            <span class="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-white text-[10px] shadow-2xs">👍</span>
            <span class="w-5 h-5 rounded-full bg-rose-500 flex items-center justify-center text-white text-[10px] shadow-2xs -ml-2.5">❤️</span>
            <span class="font-semibold ${isLiked ? 'text-blue-700' : 'text-stone-700'} ml-1" id="likeCounter_${post.id}">${post.likes || 0} คน</span>
          </button>
          <button type="button" onclick="focusCommentInput('${post.id}')" class="hover:underline text-stone-600 font-medium">
            <span id="commentCounter_${post.id}">${comments.length}</span> ความคิดเห็น
          </button>
        </div>

        <!-- Action Buttons Bar -->
        <div class="grid grid-cols-3 gap-1 py-0.5 border-b border-stone-100">
          <button type="button" onclick="toggleLikePost('${post.id}')" class="feed-action-btn ${isLiked ? 'active-like' : ''} text-center" title="กดถูกใจ">
            <span>👍</span>
            <span>${isLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} (${post.likes || 0})</span>
          </button>
          <button type="button" onclick="focusCommentInput('${post.id}')" class="feed-action-btn text-center" title="แสดงความคิดเห็น">
            <span>💬</span>
            <span>ความคิดเห็น</span>
          </button>
          <button type="button" onclick="sharePost('${post.id}')" class="feed-action-btn text-center" title="แชร์โพสต์">
            <span>🔗</span>
            <span>แชร์</span>
          </button>
        </div>

        <!-- Threaded Comments Section -->
        <div class="space-y-3 pt-1">
          <!-- Existing Comments List -->
          <div class="space-y-2.5" id="commentsThread_${post.id}">
            ${comments.map(c => {
              const cAvatar = c.authorAvatar || getFarmerAvatar(c.roleBadge || c.author);
              const cTime = formatTimeAgo(c.timestamp) || c.date || "เมื่อสักครู่";
              const cEscapedContent = escapeHtml(c.content || c.text || '');
              const cEscapedAuthor = escapeHtml(c.author || 'สมาชิก');
              const cEscapedRole = escapeHtml(c.roleBadge || 'เกษตรกร');
              const cEscapedLoc = escapeHtml(c.farmLocation || '');
              const cLikes = typeof c.likes === 'number' ? c.likes : 0;
              const cLikedBy = Array.isArray(c.likedBy) ? c.likedBy : [];
              const cIsLiked = cLikedBy.includes(currentUserId);

              return `
                <div class="flex items-start space-x-2.5 text-xs">
                  <img src="${cAvatar}" alt="${cEscapedAuthor}" class="w-8 h-8 rounded-full object-cover border border-stone-200 shrink-0 mt-0.5" onerror="this.onerror=null;this.src='${createFallbackAvatarSvg(c.author)}'">
                  <div class="flex-1">
                    <div class="comment-bubble">
                      <div class="flex flex-wrap items-center justify-between gap-1 mb-0.5">
                        <div class="flex items-center space-x-1.5">
                          <strong class="font-bold text-stone-900">${cEscapedAuthor}</strong>
                          <span class="px-1.5 py-0.2 rounded-full bg-white text-stone-700 border border-stone-200 text-[9px] font-semibold">${cEscapedRole}</span>
                        </div>
                        <span class="text-[10px] text-stone-400">${cTime}</span>
                      </div>
                      ${cEscapedLoc ? `<div class="text-[10px] text-stone-400 mb-1">📍 ${cEscapedLoc}</div>` : ''}
                      <p class="text-stone-800 leading-relaxed whitespace-pre-line">${cEscapedContent}</p>
                    </div>
                    <div class="flex items-center space-x-3 mt-1 pl-2 text-[11px]">
                      <button type="button" onclick="toggleLikeComment('${post.id}', '${c.id}')" class="font-bold transition flex items-center space-x-1 ${cIsLiked ? 'text-blue-600' : 'text-stone-500 hover:text-blue-600'}">
                        <span>👍</span>
                        <span>${cIsLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} (${cLikes})</span>
                      </button>
                      <button type="button" onclick="focusCommentInput('${post.id}')" class="text-stone-500 hover:text-emerald-800 font-semibold transition">
                        ตอบกลับ
                      </button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Add Comment Input Box -->
          <div class="flex items-center space-x-2 pt-1">
            <img src="${user.avatar || getFarmerAvatar(user.role)}" alt="${escapeHtml(user.fullName)}" class="w-8 h-8 rounded-full object-cover border border-emerald-300 shrink-0" onerror="this.onerror=null;this.src='${createFallbackAvatarSvg(user.fullName)}'">
            <div class="flex-1 flex items-center space-x-1.5">
              <input type="text" id="commentInput_${post.id}" onkeydown="if(event.key==='Enter') submitComment('${post.id}')" placeholder="เขียนความคิดเห็นหรือข้อเสนอแนะต่อโพสต์นี้..." class="flex-1 px-3.5 py-2 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-700 focus:outline-none text-xs transition">
              <button onclick="submitComment('${post.id}')" class="px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs flex items-center space-x-1 transition shrink-0 shadow-2xs">
                <span>ส่ง</span>
                <span>➤</span>
              </button>
            </div>
          </div>
        </div>

      </article>
    `;
  }).join('');

  if (typeof lucide !== 'undefined' && lucide.createIcons) {
    lucide.createIcons();
  }
}

// ==========================================================================
// 6. Interactive Reactions & Comments Operations
// ==========================================================================
function toggleLikePost(postId) {
  const post = knowledgePosts.find(p => p.id === postId);
  if (!post) return;

  if (!Array.isArray(post.likedBy)) post.likedBy = [];
  if (typeof post.likes !== 'number') post.likes = 0;

  const user = getCurrentUserSafe();
  const userId = user.id || "usr-president";
  const hasLiked = post.likedBy.includes(userId);

  if (hasLiked) {
    post.likedBy = post.likedBy.filter(id => id !== userId);
    post.likes = Math.max(0, post.likes - 1);
  } else {
    post.likedBy.push(userId);
    post.likes += 1;
  }

  saveAllState();
  renderDiscussionFeed();
}

function toggleLikeComment(postId, commentId) {
  const post = knowledgePosts.find(p => p.id === postId);
  if (!post || !Array.isArray(post.comments)) return;
  const cmt = post.comments.find(c => c.id === commentId);
  if (!cmt) return;

  if (!Array.isArray(cmt.likedBy)) cmt.likedBy = [];
  if (typeof cmt.likes !== 'number') cmt.likes = 0;

  const user = getCurrentUserSafe();
  const userId = user.id || "usr-president";
  if (cmt.likedBy.includes(userId)) {
    cmt.likedBy = cmt.likedBy.filter(id => id !== userId);
    cmt.likes = Math.max(0, cmt.likes - 1);
  } else {
    cmt.likedBy.push(userId);
    cmt.likes += 1;
  }

  saveAllState();
  renderDiscussionFeed();
}

function focusCommentInput(postId) {
  const input = document.getElementById(`commentInput_${postId}`);
  if (input) {
    input.focus();
    input.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function submitComment(postId) {
  const input = document.getElementById(`commentInput_${postId}`);
  if (!input) return;

  const text = input.value;
  const success = addCommentToPost(postId, text);
  if (success) {
    input.value = '';
  }
}

function addCommentToPost(postId, commentText) {
  const trimmed = (commentText || '').trim();
  if (!trimmed) return false;

  const post = knowledgePosts.find(p => p.id === postId);
  if (!post) return false;

  if (!Array.isArray(post.comments)) post.comments = [];

  const user = getCurrentUserSafe();
  const roleBadge = getRoleBadgeText(user.role);
  const farmLocation = getUserFarmLocation(user);
  const authorAvatar = user.avatar || getFarmerAvatar(user.role);

  const commentObj = {
    id: "cmt-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4),
    authorId: user.id || "usr-president",
    author: user.fullName,
    authorRole: user.role,
    roleBadge,
    farmLocation,
    authorAvatar,
    content: trimmed,
    timestamp: Date.now(),
    date: formatThaiDate(new Date()),
    likes: 0,
    likedBy: []
  };

  post.comments.push(commentObj);
  saveAllState();
  renderDiscussionFeed();

  if (typeof showToast === 'function') {
    showToast("ส่งความคิดเห็นเรียบร้อยแล้ว!");
  }
  return true;
}

function sharePost(postId) {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    const url = `${window.location.origin}${window.location.pathname}#postCard_${postId}`;
    navigator.clipboard.writeText(url).catch(() => {});
  }
  if (typeof showToast === 'function') {
    showToast("คัดลอกลิงก์โพสต์ลงคลิปบอร์ดเรียบร้อยแล้ว!");
  }
}

function zoomImageModal(imgUrl) {
  if (!imgUrl || typeof imgUrl !== 'string') return;
  const cleanUrl = imgUrl.trim();
  if (/^(javascript|vbscript):/i.test(cleanUrl)) return;
  window.open(cleanUrl, '_blank');
}

// ==========================================================================
// 7. Personnel Structure & 28-Member Farm Plot Checker (Preserved Features)
// ==========================================================================
function renderPersonnelSummaryMetrics() {
  const totalRai = communityRoster.reduce((acc, m) => acc + (parseFloat(m.decimalRai) || 0), 0);
  const memberCount = communityRoster.filter(m => m.roleGroup === 'MEMBER').length;
  const farmerCount = communityRoster.filter(m => m.roleGroup === 'FARMER').length;

  const totalRaiEl = document.getElementById('metricTotalGroupRai');
  const memberCountEl = document.getElementById('metricMemberCount');
  const farmerCountEl = document.getElementById('metricFarmerCount');

  if (totalRaiEl) totalRaiEl.innerText = `${totalRai.toFixed(1)} ไร่`;
  if (memberCountEl) memberCountEl.innerText = `${memberCount} คน`;
  if (farmerCountEl) farmerCountEl.innerText = `${farmerCount} คน`;
}

function filterRosterByGroup(groupKey) {
  activeRosterFilter = groupKey;
  ['ALL', 'BOARD', 'MEMBER', 'FARMER', 'ADMIN'].forEach(g => {
    const btn = document.getElementById(`btnRosterFilter_${g}`);
    if (btn) {
      if (g === groupKey) {
        btn.className = "px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-800 text-white shadow-2xs transition";
      } else {
        btn.className = "px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 transition";
      }
    }
  });
  renderCommunityTable();
}

function onSearchRosterInput(val) {
  rosterSearchQuery = (val || '').trim().toLowerCase();
  renderCommunityTable();
}

function getRoleBadgeHtml(m) {
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  if (m.roleGroup === 'ADMIN') {
    return `<span class="px-2.5 py-0.5 rounded-md bg-stone-800 text-white text-[11px] font-bold">${esc(m.roleTitle)}</span>`;
  }
  if (m.roleGroup === 'BOARD') {
    return `<span class="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">${esc(m.roleTitle)}</span>`;
  }
  if (m.roleGroup === 'MEMBER') {
    return `<span class="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold">${esc(m.roleTitle)}</span>`;
  }
  return `<span class="px-2.5 py-0.5 rounded-md bg-stone-100 text-stone-800 border border-stone-200 text-[11px] font-semibold">${esc(m.roleTitle)}</span>`;
}

function getIssueStatusBadgeHtml(status) {
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  if (status === 'ปลอดปัญหา' || status === 'ปกติ') {
    return `<span class="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">${esc(status)}</span>`;
  }
  if (status === 'แก้ไขแล้ว') {
    return `<span class="px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-bold">แก้ไขแล้ว</span>`;
  }
  return `<span class="px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-300 text-[11px] font-bold">${esc(status)}</span>`;
}

function renderCommunityTable() {
  const tbody = document.getElementById('communityTableBody');
  if (!tbody) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  let filtered = communityRoster.filter(m => {
    if (activeRosterFilter !== 'ALL' && m.roleGroup !== activeRosterFilter) return false;
    if (rosterSearchQuery) {
      const hay = `${m.name} ${m.code} ${m.roleTitle} ${m.plotName} ${m.historySummary} ${m.issueDetail}`.toLowerCase();
      return hay.includes(rosterSearchQuery);
    }
    return true;
  });

  const countEl = document.getElementById('rosterShowingCount');
  if (countEl) countEl.innerText = `แสดง ${filtered.length} จาก ${communityRoster.length} คน`;

  tbody.innerHTML = filtered.map((m, idx) => {
    const riceObj = riceMarketData[m.riceVariety];
    const riceTitle = riceObj ? riceObj.name : m.riceVariety;
    const areaDisplay = m.decimalRai > 0 ? `${m.rai} ไร่ ${m.ngan} งาน (${m.decimalRai} ไร่)` : `-`;
    const canViewAndEditHistory = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(m) : true;
    const canEditSize = typeof canEditPlotSize === 'function' ? canEditPlotSize(m) : true;
    const isOwnRecord = typeof isRecordOwnedByUser === 'function' ? isRecordOwnedByUser(m) : false;
    const currentUserObj = getCurrentUserSafe();
    const mLikes = typeof m.likes === 'number' ? m.likes : 0;
    const mLikedBy = Array.isArray(m.likedBy) ? m.likedBy : [];
    const mIsLiked = mLikedBy.includes(currentUserObj.id || 'usr-president');

    return `
      <tr class="hover:bg-stone-50/90 transition border-b border-stone-100">
        <td class="px-4 py-3.5 font-mono text-[11px] text-stone-500">${idx + 1}</td>
        <td class="px-4 py-3.5">
          <div class="font-bold text-stone-900 text-xs">${esc(m.name)}</div>
          <div class="text-[11px] text-stone-500">รหัส: ${esc(m.code)} • โทร. ${esc(m.phone)}</div>
        </td>
        <td class="px-4 py-3.5">${getRoleBadgeHtml(m)}</td>
        <td class="px-4 py-3.5">
          <div class="font-bold text-emerald-900 text-xs">${areaDisplay}</div>
          <div class="text-[11px] text-stone-500">${esc(m.plotName)}</div>
          <div class="text-[10px] mt-0.5 ${canEditSize ? 'text-emerald-700 font-semibold' : 'text-stone-400'}">
            ${canEditSize ? (isOwnRecord ? 'แก้ไขขนาดได้ (แปลงของคุณเอง)' : 'แก้ไขขนาดได้') : 'แก้ไขได้เฉพาะแปลงของตัวเอง'}
          </div>
        </td>
        <td class="px-4 py-3.5 text-xs font-semibold text-stone-800">${esc(riceTitle)}</td>
        <td class="px-4 py-3.5 max-w-xs">
          ${(() => {
            const visMode = typeof getPlotHistoryVisibilityMode === 'function' ? getPlotHistoryVisibilityMode(m) : (m.historyVisibility || 'PUBLIC_ALL');
            if (!canViewAndEditHistory && visMode === 'PRIVATE_ALL') {
              return `<p class="text-[11px] text-stone-400 italic">เจ้าของแปลงตั้งค่าปิดซ่อนบันทึกการทำนา (ส่วนตัว)</p>`;
            }
            return `<p class="text-[11px] text-stone-700 leading-relaxed line-clamp-2">${esc(m.historySummary)}</p>`;
          })()}
          <div class="flex flex-wrap items-center gap-1.5 mt-1">
            <button type="button" onclick="likeMemberHistory('${esc(m.id)}')" class="px-2 py-0.5 rounded-md border text-[10px] font-bold transition flex items-center space-x-1 ${
              mIsLiked
                ? 'bg-emerald-800 text-white border-emerald-900'
                : 'bg-white hover:bg-stone-100 text-stone-700 border-stone-300'
            }">
              <span>${mIsLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} (${mLikes})</span>
            </button>
            <span class="px-2 py-0.2 rounded text-[10px] font-bold ${
              canViewAndEditHistory
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-stone-100 text-stone-600 border border-stone-200'
            }">
              ${canViewAndEditHistory ? 'เพิ่ม/แก้ไขประวัติได้' : 'ตรวจสอบบันทึกได้'}
            </span>
          </div>
        </td>
        <td class="px-4 py-3.5">
          ${getIssueStatusBadgeHtml(m.issueStatus)}
          <div class="text-[10px] text-stone-500 mt-0.5 max-w-[170px] truncate" title="${esc(m.issueDetail)}">${esc(m.issueDetail)}</div>
        </td>
        <td class="px-4 py-3.5 text-right whitespace-nowrap space-x-1">
          <button type="button" onclick="openMemberHistoryModal('${esc(m.id)}')" class="px-2.5 py-1.5 rounded-lg ${canViewAndEditHistory ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-950' : 'bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200'} text-[11px] font-bold transition">
            ${canViewAndEditHistory ? 'ตรวจสอบ/จัดการประวัติ' : 'ตรวจสอบประวัติ'}
          </button>
          ${m.decimalRai > 0 ? `
          <a href="smart-engine.html?memberId=${esc(m.id)}" class="inline-block px-2.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-[11px] font-bold transition">
            ใบรับรองประวัติ
          </a>
          ` : ''}
        </td>
      </tr>
    `;
  }).join('');
}

function likeMemberHistory(memberId, reopenModal = false) {
  const m = communityRoster.find(item => item.id === memberId);
  if (!m) return;
  if (!Array.isArray(m.likedBy)) m.likedBy = [];
  if (typeof m.likes !== 'number') m.likes = 0;

  const user = getCurrentUserSafe();
  const userId = user.id || 'usr-president';
  if (m.likedBy.includes(userId)) {
    m.likedBy = m.likedBy.filter(id => id !== userId);
    m.likes = Math.max(0, m.likes - 1);
  } else {
    m.likedBy.push(userId);
    m.likes += 1;
    if (typeof showToast === 'function') {
      showToast(`👍 กดถูกใจให้กำลังใจบันทึกการทำนาของ ${m.name} แล้ว!`);
    }
  }
  saveAllState();
  renderCommunityTable();
  if (reopenModal) {
    openMemberHistoryModal(memberId);
  }
}

function adjustModalMemberPlotSize(memberId, dRai, dNgan) {
  const raiEl = document.getElementById(`modalEditRai_${memberId}`);
  const nganEl = document.getElementById(`modalEditNgan_${memberId}`);
  if (!raiEl || !nganEl) return;
  let totalNgan = (Math.max(0, parseInt(raiEl.value, 10) || 0) * 4) + (Math.max(0, parseInt(nganEl.value, 10) || 0)) + (dRai * 4) + dNgan;
  if (totalNgan < 1) totalNgan = 1;
  raiEl.value = Math.floor(totalNgan / 4);
  nganEl.value = totalNgan % 4;
}

function openMemberHistoryModal(memberId) {
  const m = communityRoster.find(item => item.id === memberId);
  if (!m) return;

  const modal = document.getElementById('modalMemberHistory');
  const content = document.getElementById('modalMemberHistoryContent');
  if (!modal || !content) return;

  const riceObj = riceMarketData[m.riceVariety] || defaultRiceMarket.RD43;
  const canEditSize = typeof canEditPlotSize === 'function' ? canEditPlotSize(m) : true;
  const canViewAndEditHistory = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(m) : true;
  const currentUserObj = getCurrentUserSafe();
  const mLikes = typeof m.likes === 'number' ? m.likes : 0;
  const mLikedBy = Array.isArray(m.likedBy) ? m.likedBy : [];
  const mIsLiked = mLikedBy.includes(currentUserObj.id || 'usr-president');

  content.innerHTML = `
    <div class="space-y-4 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-200">
        <div>
          <span class="text-[11px] text-emerald-800 font-bold block">ข้อมูลไร่นาและประวัติรายบุคคล • กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9</span>
          <h3 class="font-display font-bold text-lg text-stone-900">${m.name} (${m.roleTitle})</h3>
        </div>
        <div class="flex items-center space-x-2">
          <button type="button" onclick="likeMemberHistory('${m.id}', true)" class="px-3 py-1 rounded-full border text-xs font-bold transition flex items-center space-x-1 ${
            mIsLiked
              ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
              : 'bg-white hover:bg-blue-50 text-blue-700 border-blue-300'
          }">
            <span>👍 ${mIsLiked ? 'ถูกใจแล้ว' : 'กดไลค์ให้กำลังใจ'} (${mLikes})</span>
          </button>
          ${getRoleBadgeHtml(m)}
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
          <span class="text-[11px] text-stone-500 block">ขนาดที่นาทั้งหมด:</span>
          <strong class="font-display text-base text-emerald-900">${m.rai} ไร่ ${m.ngan} งาน (${m.decimalRai} ไร่)</strong>
        </div>
        <div class="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
          <span class="text-[11px] text-stone-500 block">ชื่อแปลง & พันธุ์ข้าว:</span>
          <strong class="text-stone-900 block">${m.plotName}</strong>
          <span class="text-[11px] text-emerald-800 font-semibold">${riceObj ? riceObj.name : m.riceVariety}</span>
        </div>
        <div class="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
          <span class="text-[11px] text-stone-500 block">ราคาตลาดวันนี้ / พรุ่งนี้:</span>
          <strong class="text-amber-800 block">วันนี้: ฿${(riceObj.priceToday || 11800).toLocaleString()}/ตัน</strong>
          <span class="text-[11px] text-emerald-700 font-bold">พรุ่งนี้: ฿${(riceObj.priceTomorrow || 12000).toLocaleString()}/ตัน</span>
        </div>
      </div>

      <!-- ส่วนแก้ไขขนาดแปลงนา -->
      <div class="p-4 rounded-xl ${canEditSize ? 'bg-stone-50 border border-stone-200' : 'bg-rose-50/60 border border-rose-200'} space-y-2">
        <div class="flex items-center justify-between">
          <strong class="text-stone-900">📐 1. การแก้ไขขนาดแปลงนา (ไร่ - งาน):</strong>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${canEditSize ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}">
            ${canEditSize ? '✓ สิทธิ์ของคุณสามารถแก้ขนาดได้' : '🔒 แก้ไขได้เฉพาะแปลงของตนเอง'}
          </span>
        </div>
        ${canEditSize ? `
          <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span class="text-[11px] text-stone-500">ปรับขนาดด่วน:</span>
            <button type="button" onclick="adjustModalMemberPlotSize('${m.id}', -1, 0)" class="px-2 py-0.5 rounded bg-white hover:bg-stone-100 border border-stone-300 font-bold text-[11px]">-1 ไร่</button>
            <button type="button" onclick="adjustModalMemberPlotSize('${m.id}', 1, 0)" class="px-2 py-0.5 rounded bg-white hover:bg-stone-100 border border-stone-300 font-bold text-[11px]">+1 ไร่</button>
            <button type="button" onclick="adjustModalMemberPlotSize('${m.id}', 0, -1)" class="px-2 py-0.5 rounded bg-white hover:bg-stone-100 border border-stone-300 font-bold text-[11px]">-1 งาน</button>
            <button type="button" onclick="adjustModalMemberPlotSize('${m.id}', 0, 1)" class="px-2 py-0.5 rounded bg-white hover:bg-stone-100 border border-stone-300 font-bold text-[11px]">+1 งาน</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 items-end">
            <div>
              <label class="block text-[11px] text-stone-600 mb-0.5">จำนวนไร่:</label>
              <input type="number" id="modalEditRai_${m.id}" value="${m.rai}" min="0" max="500" class="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white font-bold text-xs">
            </div>
            <div>
              <label class="block text-[11px] text-stone-600 mb-0.5">จำนวนงาน (0-3):</label>
              <input type="number" id="modalEditNgan_${m.id}" value="${m.ngan}" min="0" max="3" class="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white font-bold text-xs">
            </div>
            <button type="button" onclick="saveMemberPlotSize('${m.id}')" class="py-1.5 px-3 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs transition">
              💾 บันทึกขนาดแปลง
            </button>
          </div>
        ` : `
          <p class="text-[11px] text-rose-900">
            ⛔ เฉพาะแอดมิน หัวหน้า(ประธาน) รองประธาน สมาชิกกลุ่ม หรือเจ้าของแปลงนาตัวเองเท่านั้นที่สามารถแก้ไขขนาดแปลงนาได้ (ไม่สามารถแก้ไขแปลงนาของผู้อื่นได้)
          </p>
        `}
      </div>

      <!-- ส่วนดูประวัติการทำนา & รูปภาพหลักฐาน (ทุกคนดูและกดไลค์ได้ แต่เพิ่ม/แก้ไขได้เฉพาะเจ้าของแปลงและแอดมิน) -->
      <div class="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-bold text-emerald-950 block">📋 2. ประวัติการทำนา & รูปภาพหลักฐานของ ${m.name}:</span>
          <div class="flex items-center space-x-1.5">
            <button type="button" onclick="likeMemberHistory('${m.id}', true)" class="px-2.5 py-0.5 rounded-full border text-[10px] font-bold transition ${
              mIsLiked ? 'bg-blue-600 text-white border-blue-700' : 'bg-white text-blue-700 border-blue-300 hover:bg-blue-50'
            }">
              👍 ${mIsLiked ? 'ถูกใจแล้ว' : 'ถูกใจบันทึกนี้'} (${mLikes})
            </button>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${
              canViewAndEditHistory ? 'bg-emerald-800 text-white' : 'bg-sky-100 text-sky-900 border border-sky-200'
            }">
              ${canViewAndEditHistory ? '✓ สิทธิ์เจ้าของ/แอดมิน: เพิ่มประวัติได้' : '👁️ โหมดดูบันทึกผู้อื่น (กดไลค์ได้)'}
            </span>
          </div>
        </div>
        <p class="text-stone-700 leading-relaxed bg-white p-3 rounded-lg border border-emerald-100">${m.historySummary}</p>

        <!-- แสดงรูปภาพหลักฐานการทำนาของสมาชิก -->
        ${(() => {
          const linkedPlot = typeof userPlots !== 'undefined' ? userPlots.find(p => p.memberId === m.id) : null;
          const memberLogs = (linkedPlot && typeof activityLogs !== 'undefined')
            ? activityLogs.filter(l => l.plotId === linkedPlot.id && l.photoUrl)
            : [];
          const customPhotos = Array.isArray(m.historyPhotos) ? m.historyPhotos : [];
          const allPhotos = [
            ...customPhotos,
            ...memberLogs.map(l => ({ title: `${l.stage}: ${l.title}`, date: l.date, photoUrl: l.photoUrl }))
          ].slice(0, 4);
          if (allPhotos.length === 0 && typeof getStageDefaultProofPhoto === 'function') {
            allPhotos.push({ title: m.plotName || 'ภาพหลักฐานแปลงนา', date: 'ต.ค. 2569', photoUrl: getStageDefaultProofPhoto(m.historySummary) });
          }
          return allPhotos.length > 0 ? `
            <div class="space-y-1.5 pt-1">
              <div class="text-[11px] font-bold text-emerald-950">📸 รูปภาพหลักฐานการทำนาที่บันทึกไว้ (${allPhotos.length} ภาพ):</div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                ${allPhotos.map(ph => `
                  <div class="rounded-lg overflow-hidden border border-emerald-200 bg-white shadow-2xs">
                    <img src="${ph.photoUrl}" alt="${ph.title}" class="w-full h-16 object-cover">
                    <div class="p-1.5 text-[10px]">
                      <div class="font-bold text-stone-800 truncate">${ph.title}</div>
                      <div class="text-stone-500">${ph.date || ''}</div>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : '';
        })()}

        ${canViewAndEditHistory ? `
          <div class="pt-2 border-t border-emerald-200/70 space-y-2">
            <label class="block font-bold text-emerald-950 text-[11px]">➕ เพิ่มบันทึกประวัติการทำนาพร้อมแนบรูปหลักฐาน:</label>
            <div class="flex flex-col sm:flex-row gap-2">
              <input type="text" id="modalNewHistoryInput_${m.id}" placeholder="เช่น ใส่ปุ๋ยบำรุงรอบ 2 / ตรวจตัดพันธุ์ปนเรียบร้อย..." class="flex-1 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs">
              <label class="cursor-pointer px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs flex items-center justify-center space-x-1 shrink-0 transition">
                <span>📷 แนบรูปหลักฐาน</span>
                <input type="file" id="modalNewHistoryPhoto_${m.id}" accept="image/*" onchange="handleModalHistoryPhotoChange(event, '${m.id}')" class="hidden">
              </label>
              <button type="button" onclick="saveMemberHistoryEntry('${m.id}')" class="px-3.5 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs shrink-0 transition">
                + บันทึกพร้อมรูป
              </button>
            </div>
            <div id="modalNewHistoryPhotoStatus_${m.id}" class="text-[11px] text-emerald-800 font-semibold hidden"></div>
          </div>
        ` : `
          <div class="p-2.5 rounded-lg bg-white/90 border border-emerald-200 text-[11px] text-stone-600 flex items-center justify-between">
            <span>🔒 การเพิ่มหรือแก้ไขประวัติการทำนาสงวนสิทธิ์เฉพาะเจ้าของแปลง (<strong>${m.name}</strong>) และแอดมินระบบ</span>
          </div>
        `}
      </div>

      <div class="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
        <div class="flex items-center justify-between">
          <span class="font-bold text-stone-900">🩺 สถานะการดูแลแปลงนา:</span>
          ${getIssueStatusBadgeHtml(m.issueStatus)}
        </div>
        <p class="text-stone-700 leading-relaxed">${m.issueDetail}</p>
      </div>

      <div class="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
        <span class="text-[11px] text-stone-500">รับรองข้อมูลโดย: ประธานอานุก & รองประธานวัชรา เดชอุปการ</span>
        <div class="flex items-center space-x-2">
          <button type="button" onclick="closeMemberHistoryModal()" class="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 font-semibold hover:bg-stone-100">
            ปิดหน้าต่าง
          </button>
          ${m.decimalRai > 0 ? `
          <a href="smart-engine.html?memberId=${m.id}" class="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold">
            🏅 เปิดตัวเช็คเอาไปแสดงเวลาขายข้าว →
          </a>
          ` : ''}
        </div>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function saveMemberPlotSize(memberId) {
  const m = communityRoster.find(item => item.id === memberId);
  if (!m) return false;

  const canEdit = typeof canEditPlotSize === 'function' ? canEditPlotSize(m) : true;
  if (!canEdit) {
    if (typeof alert === 'function') {
      alert("⛔ เฉพาะแอดมิน หัวหน้า(ประธาน) รองประธาน สมาชิกกลุ่ม หรือเจ้าของแปลงนาตัวเองเท่านั้นที่สามารถแก้ไขขนาดแปลงนาได้");
    }
    return false;
  }

  const raiEl = document.getElementById(`modalEditRai_${memberId}`);
  const nganEl = document.getElementById(`modalEditNgan_${memberId}`);
  const newRai = Math.max(0, parseInt(raiEl ? raiEl.value : m.rai, 10) || 0);
  const newNgan = Math.max(0, Math.min(3, parseInt(nganEl ? nganEl.value : m.ngan, 10) || 0));
  const newDecimal = parseFloat((newRai + (newNgan * 0.25)).toFixed(2));

  m.rai = newRai;
  m.ngan = newNgan;
  m.decimalRai = newDecimal;

  // Sync to userPlots if linked (including scaling polygon points to match the new size!)
  if (typeof userPlots !== 'undefined' && Array.isArray(userPlots)) {
    const plot = userPlots.find(p => p.memberId === m.id || p.memberId === m.code);
    if (plot) {
      plot.rai = newRai;
      plot.ngan = newNgan;
      plot.decimalRai = newDecimal;
      plot.areaSqm = Math.round(newDecimal * 1600);
      if (typeof scalePolygonPointsToAreaSqm === 'function' && Array.isArray(plot.points) && plot.points.length >= 3) {
        plot.points = scalePolygonPointsToAreaSqm(plot.points, plot.areaSqm);
      }
    }
  }

  saveAllState();
  renderPersonnelSummaryMetrics();
  renderCommunityTable();
  openMemberHistoryModal(memberId);
  if (typeof showToast === 'function') {
    showToast(`✓ แก้ไขขนาดแปลงของ ${m.name} เป็น ${newRai} ไร่ ${newNgan} งาน เรียบร้อยแล้ว!`);
  }
  return true;
}

let pendingModalHistoryPhotoDataUrl = null;

async function handleModalHistoryPhotoChange(event, memberId) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;
  try {
    if (typeof compressImageToDataUrl === 'function') {
      pendingModalHistoryPhotoDataUrl = await compressImageToDataUrl(file, 800, 0.82);
    } else {
      pendingModalHistoryPhotoDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
        reader.readAsDataURL(file);
      });
    }
    const statusEl = document.getElementById(`modalNewHistoryPhotoStatus_${memberId}`);
    if (statusEl) {
      statusEl.innerText = `✓ แนบรูปภาพหลักฐาน "${file.name}" พร้อมบันทึกแล้ว`;
      statusEl.classList.remove('hidden');
    }
  } catch (e) {
    if (typeof showToast === 'function') showToast("เกิดข้อผิดพลาดในการอ่านไฟล์รูปภาพ");
  }
}

function saveMemberHistoryEntry(memberId) {
  const m = communityRoster.find(item => item.id === memberId);
  if (!m) return false;

  const canHistory = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(m) : true;
  if (!canHistory) {
    if (typeof alert === 'function') {
      alert("⛔ คุณไม่สามารถดูหรือเพิ่ม/แก้ไขประวัติการทำนาของคนอื่นได้ (อนุญาตเฉพาะแอดมินและเจ้าของแปลงนั้นๆ เอง)");
    }
    return false;
  }

  const inputEl = document.getElementById(`modalNewHistoryInput_${memberId}`);
  const text = (inputEl ? inputEl.value : '').trim();
  if (!text) {
    if (typeof alert === 'function') {
      alert("กรุณากรอกรายละเอียดประวัติการทำนาที่ต้องการเพิ่ม");
    }
    return false;
  }

  const dateStr = formatThaiDate(new Date());
  const photoUrl = pendingModalHistoryPhotoDataUrl || (typeof getStageDefaultProofPhoto === 'function' ? getStageDefaultProofPhoto(text) : '');
  m.historySummary = `${text} (${dateStr}) • ${m.historySummary || ''}`;
  if (!Array.isArray(m.historyPhotos)) m.historyPhotos = [];
  if (photoUrl) {
    m.historyPhotos.unshift({ title: text, date: dateStr, photoUrl });
  }

  // Also append to activityLogs if member has a linked plot
  if (typeof userPlots !== 'undefined' && typeof activityLogs !== 'undefined') {
    const linkedPlot = userPlots.find(p => p.memberId === m.id);
    if (linkedPlot) {
      activityLogs.unshift({
        id: "log-" + Date.now(),
        plotId: linkedPlot.id,
        date: new Date().toISOString().split('T')[0],
        stage: "บันทึกเพิ่มเติม",
        title: text,
        note: "บันทึกพร้อมรูปภาพหลักฐานการทำนา",
        done: true,
        by: m.name,
        photoUrl
      });
    }
  }

  pendingModalHistoryPhotoDataUrl = null;
  saveAllState();
  renderCommunityTable();
  openMemberHistoryModal(memberId);
  if (typeof showToast === 'function') {
    showToast(`📸 บันทึกเพิ่มประวัติการทำนาพร้อมรูปหลักฐานของ ${m.name} เรียบร้อยแล้ว!`);
  }
  return true;
}

function closeMemberHistoryModal() {
  const modal = document.getElementById('modalMemberHistory');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function exportCommunityCSV() {
  let csv = "\uFEFFลำดับ,รหัสสมาชิก,ชื่อ-นามสกุล,ตำแหน่งในกลุ่ม,เบอร์โทรศัพท์,ชื่อแปลงนา,พันธุ์ข้าว,จำนวนไร่,จำนวนงาน,รวมไร่ทศนิยม,ประวัติการทำนา,สถานะปัญหาแปลงนา,รายละเอียดปัญหา\n";

  communityRoster.forEach((m, idx) => {
    const riceObj = riceMarketData[m.riceVariety];
    const riceTitle = riceObj ? riceObj.name : m.riceVariety;
    const row = [
      idx + 1,
      `"${m.code}"`,
      `"${m.name}"`,
      `"${m.roleTitle}"`,
      `"${m.phone}"`,
      `"${m.plotName}"`,
      `"${riceTitle}"`,
      m.rai,
      m.ngan,
      m.decimalRai,
      `"${m.historySummary}"`,
      `"${m.issueStatus}"`,
      `"${m.issueDetail}"`
    ];
    csv += row.join(",") + "\n";
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ทำเนียบไร่นาสมาชิก_กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม_ม9.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  if (typeof showToast === 'function') {
    showToast("ดาวน์โหลดไฟล์ Excel (CSV) ทำเนียบไร่นาสมาชิกครบ 28 คนเรียบร้อย!");
  }
}

// ==========================================================================
// Executive Dashboard (สำหรับประธาน/รองประธาน และแอดมิน)
// ==========================================================================
function computeExecutiveDashboardMetrics() {
  const roster = (typeof communityRoster !== 'undefined' && Array.isArray(communityRoster)) ? communityRoster : [];
  const issues = (typeof cropIssues !== 'undefined' && Array.isArray(cropIssues)) ? cropIssues : [];

  const totalMembers = roster.length;
  const roleCounts = {
    president: roster.filter(m => m.roleGroup === 'BOARD').length,
    org_member: roster.filter(m => m.roleGroup === 'MEMBER').length,
    farmer: roster.filter(m => m.roleGroup === 'FARMER').length,
    admin: roster.filter(m => m.roleGroup === 'ADMIN').length
  };

  let totalWahAll = 0;
  roster.forEach(m => {
    const r = Number(m.rai || 0);
    const n = Number(m.ngan || 0);
    const w = Number(m.wah || 0);
    if (r > 0 || n > 0 || w > 0) {
      totalWahAll += (r * 400) + (n * 100) + w;
    } else if (Number(m.decimalRai || 0) > 0) {
      totalWahAll += Math.round(Number(m.decimalRai) * 400);
    }
  });

  const totalRai = Math.floor(totalWahAll / 400);
  const remAfterRai = totalWahAll % 400;
  const totalNgan = Math.floor(remAfterRai / 100);
  const totalWah = remAfterRai % 100;
  const totalDecimalRai = Number((totalWahAll / 400).toFixed(2));

  const issueStats = {
    pending: issues.filter(i => i.status === 'รอดำเนินการ').length,
    reviewing: issues.filter(i => i.status === 'กำลังตรวจสอบ' || i.status === 'กำลังติดตาม').length,
    resolved: issues.filter(i => i.status === 'แก้ไขแล้ว').length,
    escalated: issues.filter(i => Boolean(i.escalatedToPresident)).length,
    total: issues.length
  };

  return {
    totalMembers,
    roleCounts,
    totalRai,
    totalNgan,
    totalWah,
    totalDecimalRai,
    areaFormatted: `${totalRai} ไร่ ${totalNgan} งาน ${totalWah} ตร.ว.`,
    issueStats
  };
}

function renderExecutiveDashboard() {
  const container = document.getElementById('executiveDashboardSection');
  if (!container) return;

  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const allowed = typeof canViewExecutiveDashboard === 'function'
    ? canViewExecutiveDashboard(user)
    : true;

  if (!allowed) {
    container.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
        <div class="flex items-center space-x-2">
          <span class="px-2.5 py-0.5 rounded-md bg-stone-200 text-stone-800 font-bold">Executive Dashboard</span>
          <span>แผงสรุปภาพรวมผู้บริหารสงวนสิทธิ์เฉพาะ <strong>ประธาน/รองประธาน (president)</strong> และ <strong>แอดมิน (admin)</strong></span>
        </div>
        <span class="text-[11px] text-amber-800 font-semibold">สิทธิ์ปัจจุบันไม่มีการเข้าถึงแดชบอร์ดผู้บริหาร</span>
      </div>
    `;
    return;
  }

  const m = computeExecutiveDashboardMetrics();
  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
      <div>
        <span class="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">Executive Dashboard • แผงควบคุมผู้บริหารกลุ่ม</span>
        <h2 class="font-display font-bold text-base sm:text-lg text-stone-900">
          สรุปสถิติสมาชิก พื้นที่เพาะปลูกรวม และสถานะปัญหาแปลงนา (สำหรับประธานและแอดมิน)
        </h2>
      </div>
      <span class="px-2.5 py-1 rounded-md bg-emerald-900 text-amber-300 text-[11px] font-bold">
        สิทธิ์เข้าถึง: ประธาน / แอดมิน
      </span>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
      <div class="p-3.5 rounded-lg bg-stone-50 border border-stone-200">
        <span class="text-[11px] text-stone-500 font-semibold block">จำนวนสมาชิกทั้งหมดในระบบ</span>
        <strong class="font-display text-xl text-stone-900 block mt-0.5">${m.totalMembers} คน</strong>
        <span class="text-[11px] text-stone-600 block mt-1">ประธาน/รอง ${m.roleCounts.president} • องค์กร ${m.roleCounts.org_member} • เกษตรกร ${m.roleCounts.farmer} • แอดมิน ${m.roleCounts.admin}</span>
      </div>

      <div class="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200">
        <span class="text-[11px] text-emerald-800 font-semibold block">พื้นที่เพาะปลูกรวมทั้งหมด</span>
        <strong class="font-display text-lg text-emerald-950 block mt-0.5">${m.areaFormatted}</strong>
        <span class="text-[11px] text-emerald-800 block mt-1">(${m.totalDecimalRai} ไร่) ครอบคลุมทุกแปลงในกลุ่ม</span>
      </div>

      <div class="p-3.5 rounded-lg bg-stone-50 border border-stone-200 space-y-1.5">
        <span class="text-[11px] text-stone-500 font-semibold block">จำนวนปัญหาแยกตามสถานะ (รวม ${m.issueStats.total} เคส)</span>
        <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span class="px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[11px]">รอดำเนินการ: ${m.issueStats.pending}</span>
          <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px]">กำลังตรวจสอบ: ${m.issueStats.reviewing}</span>
          <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[11px]">แก้ไขแล้ว: ${m.issueStats.resolved}</span>
        </div>
      </div>

      <div class="p-3.5 rounded-lg bg-purple-50/70 border border-purple-200">
        <span class="text-[11px] text-purple-900 font-semibold block">เคสส่งต่อถึงประธาน (ขอต้นกล้า / แปลงใหญ่)</span>
        <strong class="font-display text-xl text-purple-950 block mt-0.5">${m.issueStats.escalated} รายการ</strong>
        <a href="checklists.html" class="text-[11px] font-bold text-purple-800 hover:underline inline-block mt-1">ไปหน้าคัดกรองและอนุมัติปัญหา →</a>
      </div>
    </div>
  `;
}

// Expose Community functions globally for UI handlers and test runner sandbox
if (typeof window !== 'undefined') {
  window.computeExecutiveDashboardMetrics = computeExecutiveDashboardMetrics;
  window.renderExecutiveDashboard = renderExecutiveDashboard;
  window.initCommunityPage = initCommunityPage;
  window.switchCommunityTab = switchCommunityTab;
  window.createNewPost = createNewPost;
  window.renderDiscussionFeed = renderDiscussionFeed;
  window.toggleLikePost = toggleLikePost;
  window.addCommentToPost = addCommentToPost;
  window.filterFeedByCategory = filterFeedByCategory;
  window.onSearchFeedInput = onSearchFeedInput;
  window.handlePostImageUpload = handlePostImageUpload;
  window.selectSampleImage = selectSampleImage;
  window.removeSelectedImage = removeSelectedImage;
  window.filterRosterByGroup = filterRosterByGroup;
  window.onSearchRosterInput = onSearchRosterInput;
  window.renderPersonnelSummaryMetrics = renderPersonnelSummaryMetrics;
  window.renderCommunityTable = renderCommunityTable;
  window.exportCommunityCSV = exportCommunityCSV;
  window.openMemberHistoryModal = openMemberHistoryModal;
  window.saveMemberPlotSize = saveMemberPlotSize;
  window.saveMemberHistoryEntry = saveMemberHistoryEntry;
}

// Module export for CommonJS testing environments
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    computeExecutiveDashboardMetrics,
    renderExecutiveDashboard,
    initCommunityPage,
    switchCommunityTab,
    createNewPost,
    renderDiscussionFeed,
    toggleLikePost,
    addCommentToPost,
    filterFeedByCategory,
    onSearchFeedInput,
    handlePostImageUpload,
    selectSampleImage,
    removeSelectedImage,
    filterRosterByGroup,
    onSearchRosterInput,
    renderPersonnelSummaryMetrics,
    renderCommunityTable,
    exportCommunityCSV,
    openMemberHistoryModal,
    saveMemberPlotSize,
    saveMemberHistoryEntry
  };
}
