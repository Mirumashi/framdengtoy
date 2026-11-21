/* ==========================================================================
   ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
   Authentication & Role Session Management
   (แอดมิน, ประธาน: อานุก, รองประธาน: วัชรา เดชอุปการ, สมาชิก 5 คน, เกษตรกร 20 คน)
   ========================================================================== */

let currentUser = null;

function getCurrentUser() {
  const session = localStorage.getItem('thunglom_current_user_v2');
  if (session) {
    try {
      return JSON.parse(session);
    } catch (e) {
      return null;
    }
  }
  return null;
}

function checkAuthGuard() {
  initLocalStorage();
  currentUser = getCurrentUser();

  if (!currentUser) {
    // Default auto-session as President Anuk if opening index directly for convenience, or redirect on explicit logout
    if (sessionStorage.getItem('thunglom_explicit_logout') === 'true') {
      window.location.href = 'login.html';
      return false;
    }
    currentUser = registeredUsers[1] || registeredUsers[0];
    localStorage.setItem('thunglom_current_user_v2', JSON.stringify(currentUser));
  }

  updateHeaderUserUI();
  return true;
}

const ROLE_TIERS = {
  farmer: {
    tier: 'farmer',
    legacyRoles: ['FARMER'],
    label: 'เกษตรกร (farmer)',
    canReportIssue: true,
    canTriageNormalIssue: false,
    canEscalateToPresident: false,
    canApproveExecutiveCase: false,
    canViewExecutiveDashboard: false,
    canManageAllData: false
  },
  org_member: {
    tier: 'org_member',
    legacyRoles: ['MEMBER'],
    label: 'สมาชิกองค์กร (org_member)',
    canReportIssue: true,
    canTriageNormalIssue: true,
    canEscalateToPresident: true,
    canApproveExecutiveCase: false,
    canViewExecutiveDashboard: false,
    canManageAllData: false
  },
  president: {
    tier: 'president',
    legacyRoles: ['PRESIDENT', 'VICE_PRESIDENT'],
    label: 'ประธาน / รองประธาน (president)',
    canReportIssue: true,
    canTriageNormalIssue: true,
    canEscalateToPresident: true,
    canApproveExecutiveCase: true,
    canViewExecutiveDashboard: true,
    canManageAllData: false
  },
  admin: {
    tier: 'admin',
    legacyRoles: ['ADMIN'],
    label: 'แอดมินระบบ (admin)',
    canReportIssue: true,
    canTriageNormalIssue: true,
    canEscalateToPresident: true,
    canApproveExecutiveCase: true,
    canViewExecutiveDashboard: true,
    canManageAllData: true
  }
};

function normalizeRoleTier(roleOrUser) {
  const rawRole = (roleOrUser && typeof roleOrUser === 'object')
    ? (roleOrUser.roleTier || roleOrUser.role)
    : roleOrUser;
  const key = String(rawRole || '').trim().toLowerCase();
  if (key === 'admin') return 'admin';
  if (key === 'president' || key === 'vice_president') return 'president';
  if (key === 'org_member' || key === 'member') return 'org_member';
  return 'farmer';
}

function getRolePermissions(roleOrUser) {
  const target = roleOrUser || getActiveSessionUser();
  const tier = normalizeRoleTier(target);
  return { ...ROLE_TIERS[tier] };
}

function canViewExecutiveDashboard(user) {
  return getRolePermissions(user).canViewExecutiveDashboard;
}

function canTriageIssue(user) {
  return getRolePermissions(user).canTriageNormalIssue;
}

function canResolveEscalatedIssue(user) {
  return getRolePermissions(user).canApproveExecutiveCase;
}

function getRoleDisplayName(role) {
  const tier = normalizeRoleTier(role);
  switch (String(role || '').toUpperCase()) {
    case 'ADMIN': return 'แอดมินระบบ (admin)';
    case 'PRESIDENT': return 'ประธานกลุ่ม (president)';
    case 'VICE_PRESIDENT': return 'รองประธานกลุ่ม (president)';
    case 'MEMBER':
    case 'ORG_MEMBER': return 'สมาชิกองค์กร (org_member)';
    case 'FARMER': return 'เกษตรกร (farmer)';
    default: return ROLE_TIERS[tier].label;
  }
}

function updateHeaderUserUI() {
  if (!currentUser) return;

  const nameEl = document.getElementById('headerUserName');
  const emailEl = document.getElementById('headerUserEmail');
  const avatarEl = document.getElementById('headerAvatar');
  const roleEl = document.getElementById('headerUserRoleText');

  if (nameEl) nameEl.innerText = currentUser.fullName;
  if (emailEl) emailEl.innerText = currentUser.email;
  if (avatarEl) {
    const cleanName = currentUser.fullName.replace(/^(นาย|นางสาว|นาง|นส\.)/, '');
    avatarEl.innerText = cleanName.substring(0, 2);
  }
  if (roleEl) {
    roleEl.innerText = currentUser.roleLabel || getRoleDisplayName(currentUser.role);
  }
}

// Switch active role quickly from any page or login page (supports both 4-tier keys and legacy role keys)
function switchUserRoleQuick(roleKey) {
  initLocalStorage();
  const normalizedTarget = normalizeRoleTier(roleKey);
  const upperKey = String(roleKey || '').toUpperCase();
  const user =
    registeredUsers.find(u => String(u.role || '').toUpperCase() === upperKey) ||
    registeredUsers.find(u => normalizeRoleTier(u.role) === normalizedTarget) ||
    registeredUsers[0];
  if (user) {
    user.roleTier = normalizeRoleTier(user.role);
    sessionStorage.removeItem('thunglom_explicit_logout');
    currentUser = user;
    localStorage.setItem('thunglom_current_user_v2', JSON.stringify(user));
    updateHeaderUserUI();
    updateRoleSwitchButtonsUI();
    if (typeof refreshPagePermissionsUI === 'function') {
      refreshPagePermissionsUI();
    }
    showToast(`สลับบัญชีเป็น: ${user.fullName} (${getRoleDisplayName(user.role)})`);
  }
}

// ==========================================================================
// ระบบตรวจสอบสิทธิ์ตามบทบาท (Role-Based Access Control & Ownership Rules)
// 1. แก้ไขขนาดแปลงนา: เฉพาะ แอดมิน (ADMIN), หัวหน้า/ประธาน (PRESIDENT), รองประธาน (VICE_PRESIDENT), และ สมาชิก (MEMBER) เท่านั้น (เกษตรกร FARMER แก้ไม่ได้)
// 2. การปักหมุดหรืออัปโหลดรูปภาพเข้าเว็บ/เข้าโปรไฟล์: ต้องผ่านการอนุมัติจาก หัวหน้า(ประธาน), รองประธาน, แอดมิน หรือ สมาชิก ก่อน
// 3. ประวัติการทำนา: User ดูประวัติการทำนาของตัวเองได้ แต่ไม่สามารถดู/เพิ่ม/แก้ไขประวัติของคนอื่นได้ ยกเว้น แอดมิน (ADMIN) กับ User เจ้าของนั้นๆ เอง
// ==========================================================================

function getActiveSessionUser() {
  if (typeof currentUser !== 'undefined' && currentUser) return currentUser;
  const fromStorage = getCurrentUser();
  if (fromStorage) return fromStorage;
  if (typeof registeredUsers !== 'undefined' && registeredUsers.length > 0) {
    return registeredUsers[1] || registeredUsers[0];
  }
  return null;
}

// กฎข้อที่ 1: แอดมิน, หัวหน้า(ประธาน), รองประธาน และ สมาชิก แก้ไขขนาดแปลงนาได้ทุกแปลง
// และผู้ใช้งานทุกคน (รวมถึงเกษตรกร FARMER) สามารถแก้ไขแปลงนาได้ถ้าเป็น "แปลงนาของตัวเอง"
function canEditPlotSize(recordOrUser, maybeUser) {
  let u = null;
  let targetRecord = null;

  if (recordOrUser && typeof recordOrUser === 'object') {
    const isUserObj = recordOrUser.role &&
      ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER', 'FARMER'].includes(String(recordOrUser.role).toUpperCase()) &&
      recordOrUser.rai === undefined &&
      recordOrUser.points === undefined &&
      recordOrUser.roleGroup === undefined;
    if (isUserObj) {
      u = recordOrUser;
      targetRecord = maybeUser || null;
    } else {
      targetRecord = recordOrUser;
      u = maybeUser || getActiveSessionUser();
    }
  } else {
    u = maybeUser || getActiveSessionUser();
  }

  if (!u) return true;
  const role = String(u.role || '').toUpperCase();
  if (['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(role)) {
    return true;
  }

  // กรณีเป็นเกษตรกร (FARMER): แก้ไขได้ถ้าเป็นแปลงนาของตัวเอง
  if (!targetRecord && typeof userPlots !== 'undefined' && Array.isArray(userPlots)) {
    if (typeof activePlotId !== 'undefined' && activePlotId) {
      targetRecord = userPlots.find(p => p.id === activePlotId) || null;
    }
  }
  if (targetRecord) {
    return isRecordOwnedByUser(targetRecord, u);
  }
  return false;
}

// กฎข้อที่ 2: ผู้มีสิทธิ์อนุมัติการปักหมุดและอัปโหลดรูปภาพเข้าเว็บ/โปรไฟล์ (หัวหน้า, รองประธาน, แอดมิน, สมาชิก)
function canApprovePinAndPhoto(user) {
  const u = user || getActiveSessionUser();
  if (!u) return true;
  const role = String(u.role || '').toUpperCase();
  return ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(role);
}

// ตรวจสอบว่า User ปัจจุบันเป็นเจ้าของข้อมูลแปลงนา/ข้อมูลสมาชิกนั้นหรือไม่
function isRecordOwnedByUser(record, user) {
  if (!record) return false;
  const u = user || getActiveSessionUser();
  if (!u) return false;

  const recMemberId = record.memberId || record.id || record.code;
  const recCode = record.code || record.memberCode || record.memberId;
  const recName = record.ownerName || record.name || record.author || record.by || '';

  if (u.memberCode && (recMemberId === u.memberCode || recCode === u.memberCode)) {
    return true;
  }

  // Match via communityRoster cross-reference
  if (u.memberCode && typeof communityRoster !== 'undefined' && Array.isArray(communityRoster)) {
    const memberObj = communityRoster.find(m => m.code === u.memberCode || m.id === u.memberCode);
    if (memberObj && (recMemberId === memberObj.id || recMemberId === memberObj.code || recCode === memberObj.id || recCode === memberObj.code)) {
      return true;
    }
  }

  if (u.id && record.userId && u.id === record.userId) {
    return true;
  }

  if (u.fullName && recName) {
    const cleanUser = u.fullName.replace(/^(นาย|นางสาว|นาง|นส\.)/, '').split('(')[0].trim();
    const cleanRec = recName.replace(/^(นาย|นางสาว|นาง|นส\.)/, '').split('(')[0].trim();
    if (cleanUser && cleanRec && (cleanRec.includes(cleanUser) || cleanUser.includes(cleanRec))) {
      return true;
    }
  }

  return false;
}

// กฎข้อที่ 3: เพิ่ม/แก้ไข/ลบประวัติการทำนาได้เฉพาะ แอดมิน (ADMIN) กับ User เจ้าของนั้นๆ เอง (ห้ามเกษตรกรหรือสมาชิกคนอื่นมาแก้บันทึกของเราเด็ดขาด)
function canAccessOrEditMemberHistory(record, user) {
  const u = user || getActiveSessionUser();
  if (!u) return true;
  const role = String(u.role || '').toUpperCase();
  if (role === 'ADMIN') return true;
  return isRecordOwnedByUser(record, u);
}

// กฎข้อที่ 4: การเปิด/ปิดสิทธิ์ให้คนอื่นเข้ามาดูบันทึกการทำนาของแปลงเรา
// historyVisibility: 'PUBLIC_ALL' (เปิดให้ดูทั้งหมด), 'PRIVATE_ALL' (ปิดซ่อนทั้งหมด), 'SELECTIVE' (เปิดเฉพาะบางบันทึกที่ตั้ง isPublic = true)
function getPlotHistoryVisibilityMode(plotOrMember) {
  if (!plotOrMember) return 'PUBLIC_ALL';
  if (plotOrMember.historyVisibility) return plotOrMember.historyVisibility;
  if (typeof userPlots !== 'undefined' && Array.isArray(userPlots)) {
    const linked = userPlots.find(p => p.id === plotOrMember.plotId || p.id === plotOrMember.id || p.memberId === plotOrMember.id || p.memberId === plotOrMember.code);
    if (linked && linked.historyVisibility) return linked.historyVisibility;
  }
  return 'PUBLIC_ALL';
}

function canViewActivityLogItem(logItem, plotOrMember, user) {
  const u = user || getActiveSessionUser();
  if (!u) return true;
  // เจ้าของแปลงหรือแอดมิน ดูบันทึกของตัวเองได้เสมอทุกโหมด
  if (canAccessOrEditMemberHistory(plotOrMember || logItem, u)) {
    return true;
  }
  const mode = getPlotHistoryVisibilityMode(plotOrMember);
  if (mode === 'PRIVATE_ALL') {
    return false;
  }
  if (mode === 'SELECTIVE') {
    return logItem && logItem.isPublic !== false;
  }
  // กรณี PUBLIC_ALL แต่ถ้ารายการนั้นถูกเจ้าของกดซ่อนเฉพาะรายการ (isPublic === false) ก็ซ่อนให้ด้วย
  if (logItem && logItem.isPublic === false) {
    return false;
  }
  return true;
}

function updateRoleSwitchButtonsUI() {
  const u = getActiveSessionUser();
  if (!u) return;
  ['PRESIDENT', 'VICE_PRESIDENT', 'MEMBER', 'FARMER', 'ADMIN'].forEach(r => {
    const btn = document.getElementById(`quickRoleBtn_${r}`);
    if (btn) {
      if (u.role === r) {
        btn.classList.add('ring-2', 'ring-emerald-700', 'shadow-xs');
      } else {
        btn.classList.remove('ring-2', 'ring-emerald-700', 'shadow-xs');
      }
    }
  });
}

function showAuthView(view) {
  const cardLogin = document.getElementById('cardLogin');
  const cardRegister = document.getElementById('cardRegister');
  const cardVerify = document.getElementById('cardVerify');

  if (cardLogin) cardLogin.classList.add('hidden');
  if (cardRegister) cardRegister.classList.add('hidden');
  if (cardVerify) cardVerify.classList.add('hidden');

  if (view === 'login' && cardLogin) cardLogin.classList.remove('hidden');
  if (view === 'register' && cardRegister) cardRegister.classList.remove('hidden');
  if (view === 'verify' && cardVerify) cardVerify.classList.remove('hidden');
}

function handleLogin(e) {
  e.preventDefault();
  initLocalStorage();

  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value.trim();

  const user = registeredUsers.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === pass);

  if (!user) {
    alert("อีเมลหรือรหัสผ่านไม่ถูกต้อง\nสามารถกดปุ่ม 'เข้าสู่ระบบด่วน' ด้านล่างเพื่อเลือกเข้าใช้งานในฐานะ แอดมิน, ประธานอานุก, รองประธานวัชรา, สมาชิก หรือ เกษตรกร ได้ทันทีครับ");
    return;
  }

  loginSuccess(user);
}

function demoLogin(role) {
  initLocalStorage();
  const user = registeredUsers.find(u => u.role === role) || registeredUsers[0];
  if (user) {
    loginSuccess(user);
  }
}

function handleRegister(e) {
  e.preventDefault();
  initLocalStorage();

  const name = document.getElementById('regFullName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const role = document.getElementById('regRole').value;
  const pass = document.getElementById('regPassword').value;
  const confirmPass = document.getElementById('regConfirmPassword').value;

  if (pass !== confirmPass) {
    alert("รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน");
    return;
  }

  if (registeredUsers.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    alert("อีเมลนี้ได้รับการลงทะเบียนในระบบแล้ว");
    return;
  }

  const newUser = {
    id: "usr-" + Date.now(),
    email: email,
    password: pass,
    fullName: name,
    phone: phone,
    role: role,
    roleLabel: getRoleDisplayName(role),
    isVerified: false
  };

  registeredUsers.push(newUser);
  localStorage.setItem('thunglom_users_v2', JSON.stringify(registeredUsers));

  const targetEmailEl = document.getElementById('verifyTargetEmail');
  if (targetEmailEl) targetEmailEl.innerText = email;

  showAuthView('verify');
  showToast("ส่งรหัสยืนยัน 6 หลักไปยังอีเมลแล้ว!");
}

function handleVerifyOtp(e) {
  e.preventDefault();
  const otp = document.getElementById('verifyOtpInput').value.trim();
  if (otp !== '439201') {
    alert("รหัส OTP ไม่ถูกต้อง กรุณากรอกรหัสทดสอบ: 439201");
    return;
  }

  const email = document.getElementById('verifyTargetEmail').innerText;
  const user = registeredUsers.find(u => u.email === email);
  if (user) {
    user.isVerified = true;
    localStorage.setItem('thunglom_users_v2', JSON.stringify(registeredUsers));
    loginSuccess(user);
  }
}

function loginSuccess(user) {
  sessionStorage.removeItem('thunglom_explicit_logout');
  currentUser = user;
  localStorage.setItem('thunglom_current_user_v2', JSON.stringify(user));
  showToast(`เข้าสู่ระบบสำเร็จ: ${user.fullName}`);

  setTimeout(() => {
    window.location.href = 'index.html';
  }, 300);
}

function handleLogout() {
  sessionStorage.setItem('thunglom_explicit_logout', 'true');
  localStorage.removeItem('thunglom_current_user_v2');
  currentUser = null;
  window.location.href = 'login.html';
}

// Expose Auth & RBAC functions globally for UI handlers and test runner sandbox
if (typeof window !== 'undefined') {
  window.ROLE_TIERS = ROLE_TIERS;
  window.normalizeRoleTier = normalizeRoleTier;
  window.getRolePermissions = getRolePermissions;
  window.canViewExecutiveDashboard = canViewExecutiveDashboard;
  window.canTriageIssue = canTriageIssue;
  window.canResolveEscalatedIssue = canResolveEscalatedIssue;
  window.getCurrentUser = getCurrentUser;
  window.checkAuthGuard = checkAuthGuard;
  window.getRoleDisplayName = getRoleDisplayName;
  window.switchUserRoleQuick = switchUserRoleQuick;
  window.getActiveSessionUser = getActiveSessionUser;
  window.canEditPlotSize = canEditPlotSize;
  window.canApprovePinAndPhoto = canApprovePinAndPhoto;
  window.isRecordOwnedByUser = isRecordOwnedByUser;
  window.canAccessOrEditMemberHistory = canAccessOrEditMemberHistory;
  window.getPlotHistoryVisibilityMode = getPlotHistoryVisibilityMode;
  window.canViewActivityLogItem = canViewActivityLogItem;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ROLE_TIERS,
    normalizeRoleTier,
    getRolePermissions,
    canViewExecutiveDashboard,
    canTriageIssue,
    canResolveEscalatedIssue,
    getCurrentUser,
    checkAuthGuard,
    getRoleDisplayName,
    switchUserRoleQuick,
    getActiveSessionUser,
    canEditPlotSize,
    canApprovePinAndPhoto,
    isRecordOwnedByUser,
    canAccessOrEditMemberHistory,
    getPlotHistoryVisibilityMode,
    canViewActivityLogItem,
    handleLogin,
    demoLogin,
    handleRegister,
    handleVerifyOtp,
    handleLogout
  };
}
