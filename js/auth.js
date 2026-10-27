/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   Authentication & User Session Management
   ========================================================================== */

let currentUser = null;

function getCurrentUser() {
  const session = localStorage.getItem('smart_rice_current_user');
  if (session) {
    try {
      return JSON.parse(session);
    } catch (e) {
      return null;
    }
  }
  return null;
}

// Session Guard: Checks if user is authenticated; if not, redirects to login.html
function checkAuthGuard() {
  initLocalStorage();
  currentUser = getCurrentUser();

  if (!currentUser) {
    window.location.href = 'login.html';
    return false;
  }

  updateHeaderUserUI();
  return true;
}

// Update Top Navigation Bar with Current User Info
function updateHeaderUserUI() {
  if (!currentUser) return;

  const nameEl = document.getElementById('headerUserName');
  const emailEl = document.getElementById('headerUserEmail');
  const avatarEl = document.getElementById('headerAvatar');
  const roleEl = document.getElementById('headerUserRoleText');

  if (nameEl) nameEl.innerText = currentUser.fullName;
  if (emailEl) emailEl.innerText = currentUser.email;
  if (avatarEl) avatarEl.innerText = currentUser.fullName.substring(0, 2);

  if (roleEl) {
    let roleText = "เกษตรกร";
    if (currentUser.role === 'LEADER') roleText = "หัวหน้ากลุ่มข้าว";
    if (currentUser.role === 'ADVISOR') roleText = "เจ้าหน้าที่เกษตร";
    roleEl.innerText = roleText;
  }
}

// ==========================================
// AUTH ACTIONS (LOGIN, DEMO, REGISTER, OTP)
// ==========================================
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

  const user = registeredUsers.find(u => u.email === email && u.password === pass);

  if (!user) {
    alert("อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง\n(บัญชีทดสอบ: somkhuan@huaima.org / password123)");
    return;
  }

  loginSuccess(user);
}

function demoLogin(role) {
  initLocalStorage();
  const user = registeredUsers.find(u => u.role === role);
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

  if (registeredUsers.some(u => u.email === email)) {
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
    isVerified: false
  };

  registeredUsers.push(newUser);
  localStorage.setItem('smart_rice_users', JSON.stringify(registeredUsers));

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
    localStorage.setItem('smart_rice_users', JSON.stringify(registeredUsers));
    loginSuccess(user);
  }
}

function loginSuccess(user) {
  currentUser = user;
  localStorage.setItem('smart_rice_current_user', JSON.stringify(user));
  showToast(`เข้าสู่ระบบสำเร็จ: ${user.fullName}`);

  setTimeout(() => {
    window.location.href = 'index.html';
  }, 350);
}

function handleLogout() {
  if (confirm("คุณต้องการออกจากระบบหรือไม่?")) {
    localStorage.removeItem('smart_rice_current_user');
    currentUser = null;
    window.location.href = 'login.html';
  }
}
