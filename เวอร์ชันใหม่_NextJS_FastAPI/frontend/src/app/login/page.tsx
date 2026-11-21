'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LogIn,
  ShieldCheck,
  Sprout,
  UserPlus,
  Users,
} from 'lucide-react';
import { ActorSession, INITIAL_SESSIONS, UserRole } from '@/types/thunglom';

const SESSION_STORAGE_KEY = 'thunglom_nextjs_active_session_v1';
const REGISTERED_USERS_KEY = 'thunglom_nextjs_registered_users_v1';

interface StoredAccount {
  userId: string;
  memberId: string;
  email: string;
  password: string;
  name: string;
  phone: string;
  role: UserRole;
  roleLabel: string;
}

const DEFAULT_ACCOUNTS: StoredAccount[] = [
  {
    userId: 'U-01',
    memberId: 'M-101',
    email: 'anuk@thunglom.org',
    password: 'password123',
    name: 'นายอานุก (ประธานกลุ่ม)',
    phone: '081-234-5601',
    role: 'PRESIDENT',
    roleLabel: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
  },
  {
    userId: 'U-03',
    memberId: 'M-103',
    email: 'watchara@thunglom.org',
    password: 'password123',
    name: 'นายวัชรา เดชอุปการ (รองประธานกลุ่ม)',
    phone: '081-234-5602',
    role: 'VICE_PRESIDENT',
    roleLabel: 'รองประธานกลุ่มเมล็ดพันธุ์ข้าว',
  },
  {
    userId: 'U-04',
    memberId: 'M-104',
    email: 'member@thunglom.org',
    password: 'password123',
    name: 'นายสมศักดิ์ รักนา (สมาชิกองค์กร ม.9)',
    phone: '089-411-1001',
    role: 'MEMBER',
    roleLabel: 'สมาชิกกลุ่มหลัก (5 คน)',
  },
  {
    userId: 'U-02',
    memberId: 'M-102',
    email: 'farmer1@thunglom.org',
    password: 'password123',
    name: 'นางสาวดวงใจ ทุ่งล้อม (เกษตรกรเครือข่าย)',
    phone: '086-511-2001',
    role: 'FARMER',
    roleLabel: 'เกษตรกรเครือข่าย (20 คน)',
  },
  {
    userId: 'U-00',
    memberId: 'M-000',
    email: 'admin@thunglom.org',
    password: 'password123',
    name: 'แอดมินส่วนกลาง (ผู้ดูแลระบบสารสนเทศ)',
    phone: '081-100-9900',
    role: 'ADMIN',
    roleLabel: 'แอดมินดูแลระบบ',
  },
];

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'แอดมินดูแลระบบ',
  PRESIDENT: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
  VICE_PRESIDENT: 'รองประธานกลุ่มเมล็ดพันธุ์ข้าว',
  MEMBER: 'สมาชิกกลุ่มหลัก (5 คน)',
  FARMER: 'เกษตรกรเครือข่าย (20 คน)',
};

export default function LoginPage() {
  const router = useRouter();
  const [authView, setAuthView] = useState<'login' | 'register' | 'verify'>('login');
  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  // Login Form
  const [loginEmail, setLoginEmail] = useState<string>('anuk@thunglom.org');
  const [loginPassword, setLoginPassword] = useState<string>('password123');

  // Register Form
  const [regName, setRegName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regRole, setRegRole] = useState<UserRole>('FARMER');
  const [regPassword, setRegPassword] = useState<string>('password123');
  const [regConfirmPassword, setRegConfirmPassword] = useState<string>('password123');

  // OTP Verification
  const [pendingAccount, setPendingAccount] = useState<StoredAccount | null>(null);
  const [otpCode, setOtpCode] = useState<string>('439201');

  function getAccounts(): StoredAccount[] {
    if (typeof window === 'undefined') return DEFAULT_ACCOUNTS;
    try {
      const raw = window.localStorage.getItem(REGISTERED_USERS_KEY);
      if (!raw) return DEFAULT_ACCOUNTS;
      const parsed = JSON.parse(raw) as StoredAccount[];
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ACCOUNTS;
    } catch {
      return DEFAULT_ACCOUNTS;
    }
  }

  function saveSessionAndEnter(session: ActorSession) {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      window.sessionStorage.removeItem('thunglom_explicit_logout');
    }
    router.push('/');
  }

  function handleQuickRoleLogin(role: UserRole) {
    const accounts = getAccounts();
    const matched =
      accounts.find((a) => a.role === role) ??
      DEFAULT_ACCOUNTS.find((a) => a.role === role) ??
      DEFAULT_ACCOUNTS[0];

    // Prefer exact session from INITIAL_SESSIONS if matching role exists for full demo sync
    const presetSession = INITIAL_SESSIONS.find((s) => s.role === role);
    const session: ActorSession = presetSession ?? {
      userId: matched.userId,
      memberId: matched.memberId,
      name: matched.name,
      role: matched.role,
      roleLabel: matched.roleLabel,
    };
    saveSessionAndEnter(session);
  }

  function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    const accounts = getAccounts();
    const found = accounts.find(
      (a) =>
        a.email.toLowerCase() === loginEmail.trim().toLowerCase() &&
        a.password === loginPassword
    );
    if (!found) {
      setNotice({
        type: 'error',
        text: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง หรือเลือกปุ่มเข้าสู่ระบบตามบทบาทด้านซ้าย',
      });
      return;
    }
    saveSessionAndEnter({
      userId: found.userId,
      memberId: found.memberId,
      name: found.name,
      role: found.role,
      roleLabel: found.roleLabel,
    });
  }

  function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim()) {
      setNotice({ type: 'error', text: 'กรุณากรอกชื่อ-นามสกุลและอีเมลให้ครบถ้วน' });
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setNotice({ type: 'error', text: 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน' });
      return;
    }
    const accounts = getAccounts();
    if (accounts.some((a) => a.email.toLowerCase() === regEmail.trim().toLowerCase())) {
      setNotice({ type: 'error', text: 'อีเมลนี้ถูกลงทะเบียนในระบบแล้ว' });
      return;
    }

    const newAcc: StoredAccount = {
      userId: `U-${Date.now().toString().slice(-4)}`,
      memberId: `M-${Date.now().toString().slice(-3)}`,
      email: regEmail.trim(),
      password: regPassword,
      name: regName.trim(),
      phone: regPhone.trim() || '08X-XXX-XXXX',
      role: regRole,
      roleLabel: ROLE_LABELS[regRole],
    };

    const nextAccounts = [...accounts, newAcc];
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(nextAccounts));
    }
    setPendingAccount(newAcc);
    setNotice({
      type: 'info',
      text: `ส่งรหัสยืนยัน 6 หลักไปยัง ${newAcc.email} เรียบร้อยแล้ว (รหัสทดสอบ: 439201)`,
    });
    setAuthView('verify');
  }

  function handleVerifyOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (otpCode.trim() !== '439201') {
      setNotice({ type: 'error', text: 'รหัสยืนยัน 6 หลักไม่ถูกต้อง (กรุณาใช้รหัสทดสอบ: 439201)' });
      return;
    }
    if (!pendingAccount) {
      setAuthView('login');
      return;
    }
    saveSessionAndEnter({
      userId: pendingAccount.userId,
      memberId: pendingAccount.memberId,
      name: pendingAccount.name,
      role: pendingAccount.role,
      roleLabel: pendingAccount.roleLabel,
    });
  }

  return (
    <div className="min-h-screen bg-[#f6f5f0] text-[#1c241e] flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Organization Identity & Quick Role Entry */}
        <div className="lg:col-span-6 rounded-xl bg-[#064e3b] text-white p-6 sm:p-8 flex flex-col justify-between border border-emerald-900 shadow-sm">
          <div>
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-md bg-emerald-900/90 border border-emerald-700 text-amber-300 text-xs font-semibold mb-4">
              <Sprout className="w-4 h-4" />
              <span>วิสาหกิจชุมชนผู้ผลิตเมล็ดพันธุ์ข้าว</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-white">
              กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 mt-2 leading-relaxed">
              ระบบสารสนเทศตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลง บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก
              ระบบความเป็นส่วนตัว 3 โหมด พิกัดโรงสีข้าวและบริการชุมชนในพื้นที่ใกล้เคียง
              พร้อมศูนย์แจ้งปัญหาแปลงนาและขอรับต้นกล้าแบบติดตามสถานะได้ทันที
            </p>

            {/* Personnel Summary */}
            <div className="mt-6 rounded-lg bg-emerald-900/50 border border-emerald-800 p-4 space-y-2.5 text-xs">
              <div className="font-bold text-amber-300 flex items-center space-x-1.5">
                <Users className="w-4 h-4" />
                <span>โครงสร้างบุคลากรในระบบ (รวม 28 คน)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-emerald-50">
                <div className="rounded-md bg-emerald-950/60 p-2.5 border border-emerald-800/80">
                  <span className="text-[11px] text-emerald-300 block">ประธานกลุ่ม</span>
                  <strong className="text-xs text-white">นายอานุก</strong>
                </div>
                <div className="rounded-md bg-emerald-950/60 p-2.5 border border-emerald-800/80">
                  <span className="text-[11px] text-emerald-300 block">รองประธานกลุ่ม</span>
                  <strong className="text-xs text-white">นายวัชรา เดชอุปการ</strong>
                </div>
                <div className="rounded-md bg-emerald-950/60 p-2.5 border border-emerald-800/80">
                  <span className="text-[11px] text-emerald-300 block">สมาชิกกลุ่มหลัก</span>
                  <strong className="text-xs text-white">จำนวน 5 คน</strong>
                </div>
                <div className="rounded-md bg-emerald-950/60 p-2.5 border border-emerald-800/80">
                  <span className="text-[11px] text-emerald-300 block">เกษตรกรเครือข่ายและแอดมิน</span>
                  <strong className="text-xs text-white">เกษตรกร 20 คน • แอดมิน 1</strong>
                </div>
              </div>
            </div>
          </div>

          {/* 1-Click Role Login Buttons */}
          <div className="mt-6 pt-5 border-t border-emerald-800/80">
            <p className="text-xs font-bold text-amber-300 mb-2.5">
              เลือกบทบาทเพื่อเข้าใช้งานระบบทันที (ทดสอบสิทธิ์แต่ละระดับ):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleQuickRoleLogin('PRESIDENT')}
                className="p-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-left transition flex items-center justify-between"
              >
                <span>ประธานกลุ่ม: นายอานุก</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickRoleLogin('VICE_PRESIDENT')}
                className="p-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white font-semibold text-left transition flex items-center justify-between border border-emerald-600"
              >
                <span>รองประธาน: นายวัชรา</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickRoleLogin('MEMBER')}
                className="p-2.5 rounded-lg bg-emerald-900/90 hover:bg-emerald-800 text-emerald-100 font-semibold text-left transition flex items-center justify-between border border-emerald-700"
              >
                <span>สมาชิกกลุ่มหลัก (5 คน)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickRoleLogin('FARMER')}
                className="p-2.5 rounded-lg bg-emerald-900/90 hover:bg-emerald-800 text-emerald-100 font-semibold text-left transition flex items-center justify-between border border-emerald-700"
              >
                <span>เกษตรกรเครือข่าย (20 คน)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickRoleLogin('ADMIN')}
                className="sm:col-span-2 p-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-100 font-semibold text-left transition flex items-center justify-between border border-stone-600"
              >
                <span>แอดมินดูแลระบบ (จัดการข้อมูลพื้นที่เพาะปลูก / คิวอนุมัติ / ราคาข้าว)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Login / Register / OTP Card */}
        <div className="lg:col-span-6 flex flex-col justify-center">
          <div className="rounded-xl border border-[#d8dad3] bg-white p-6 sm:p-8 shadow-sm space-y-5">
            {notice && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 ${
                  notice.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice.text}</span>
              </div>
            )}

            {/* VIEW 1: LOGIN */}
            {authView === 'login' && (
              <div className="space-y-5">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800 block">
                    ระบบยืนยันตัวตนผู้ใช้งาน
                  </span>
                  <h2 className="text-xl font-bold text-stone-900 mt-0.5">ลงชื่อเข้าใช้งานระบบ</h2>
                  <p className="text-xs text-stone-500 mt-1">
                    สำหรับบุคลากร สมาชิก และเกษตรกรกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-stone-700 mb-1.5">อีเมลผู้ใช้งาน:</label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-700 focus:outline-none font-medium"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1.5">รหัสผ่าน:</label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-700 focus:outline-none font-medium"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-lg bg-[#1b5e20] hover:bg-[#144718] text-white font-bold transition flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>เข้าสู่ระบบ</span>
                  </button>
                </form>

                <div className="pt-4 border-t border-stone-200 flex items-center justify-between text-xs">
                  <span className="text-stone-500">ยังไม่มีบัญชีในระบบ?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null);
                      setAuthView('register');
                    }}
                    className="font-bold text-emerald-800 hover:underline flex items-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>ลงทะเบียนสมาชิก / เกษตรกรใหม่</span>
                  </button>
                </div>
              </div>
            )}

            {/* VIEW 2: REGISTER */}
            {authView === 'register' && (
              <div className="space-y-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800 block">
                    ลงทะเบียนเข้าสู่ทำเนียบกลุ่ม
                  </span>
                  <h2 className="text-lg font-bold text-stone-900 mt-0.5">
                    ลงทะเบียนบุคลากร / เกษตรกรใหม่
                  </h2>
                </div>

                <form onSubmit={handleRegisterSubmit} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">ชื่อ-นามสกุล:</label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="เช่น นายสมชาย รักษ์นา"
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-stone-700 mb-1">อีเมล:</label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="name@thunglom.org"
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-stone-700 mb-1">เบอร์โทรศัพท์:</label>
                      <input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="08X-XXX-XXXX"
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">ตำแหน่งในกลุ่ม:</label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as UserRole)}
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-stone-50 font-semibold"
                    >
                      <option value="FARMER">เกษตรกรในเครือข่าย (20 คน)</option>
                      <option value="MEMBER">สมาชิกกลุ่มเมล็ดพันธุ์ (5 คน)</option>
                      <option value="VICE_PRESIDENT">รองประธานกลุ่ม</option>
                      <option value="PRESIDENT">ประธานกลุ่ม</option>
                      <option value="ADMIN">แอดมินระบบ</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-stone-700 mb-1">รหัสผ่าน:</label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-stone-700 mb-1">ยืนยันรหัสผ่าน:</label>
                      <input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-lg bg-[#1b5e20] hover:bg-[#144718] text-white font-bold transition"
                  >
                    บันทึกข้อมูลและรับรหัสยืนยัน 6 หลัก
                  </button>
                </form>

                <div className="pt-3 border-t border-stone-200 text-center text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setNotice(null);
                      setAuthView('login');
                    }}
                    className="text-stone-600 hover:text-stone-900 font-semibold"
                  >
                    ← กลับไปหน้าลงชื่อเข้าใช้งาน
                  </button>
                </div>
              </div>
            )}

            {/* VIEW 3: OTP VERIFICATION */}
            {authView === 'verify' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-emerald-800">
                  <KeyRound className="w-5 h-5" />
                  <h2 className="text-lg font-bold text-stone-900">ยืนยันรหัสสมาชิก 6 หลัก (OTP)</h2>
                </div>
                <p className="text-xs text-stone-600">
                  ส่งรหัสยืนยันไปยัง{' '}
                  <strong className="text-emerald-900">{pendingAccount?.email}</strong> แล้ว
                  (รหัสทดสอบ: <strong>439201</strong>)
                </p>
                <form onSubmit={handleVerifyOtpSubmit} className="space-y-4 text-xs">
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full text-center text-xl font-bold tracking-[0.35em] py-2.5 rounded-lg border border-stone-300 bg-stone-50"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-[#1b5e20] hover:bg-[#144718] text-white font-bold flex items-center justify-center gap-1.5"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>ยืนยันตัวตนและเข้าสู่ระบบ</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
