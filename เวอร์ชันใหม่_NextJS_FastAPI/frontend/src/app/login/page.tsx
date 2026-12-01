'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  Sprout,
  UserPlus,
  Users,
} from 'lucide-react';
import { API_BASE_URL, ActorSession, INITIAL_SESSIONS, UserRole } from '@/types/thunglom';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabaseClient';
import { Input, FieldLabel } from '../../components/ui/form-controls';
import { Button } from '../../components/ui/button';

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
  const [authView, setAuthView] = useState<'login' | 'register' | 'verify' | 'forgot'>('login');
  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  // Login Form
  const [loginEmail, setLoginEmail] = useState<string>('081-234-5601');
  const [loginPassword, setLoginPassword] = useState<string>('password123');

  // Register Form
  const [regName, setRegName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regRole, setRegRole] = useState<UserRole>('FARMER');
  const [regPassword, setRegPassword] = useState<string>('password123');
  const [regConfirmPassword, setRegConfirmPassword] = useState<string>('password123');

  // Forgot Password via Verified Phone / Linked Email
  const [forgotIdentifier, setForgotIdentifier] = useState<string>('');
  const [forgotOtp, setForgotOtp] = useState<string>('');
  const [forgotNewPassword, setForgotNewPassword] = useState<string>('');
  const [forgotDemoOtp, setForgotDemoOtp] = useState<string>('');

  // Google Login
  const [googlePickerOpen, setGooglePickerOpen] = useState<boolean>(false);
  const [googleEmailInput, setGoogleEmailInput] = useState<string>('anuk@thunglom.org');
  const [googleNameInput, setGoogleNameInput] = useState<string>('');
  const [isGoogleOAuthLoading, setIsGoogleOAuthLoading] = useState<boolean>(false);

  // OTP Verification
  const [pendingAccount, setPendingAccount] = useState<StoredAccount | null>(null);
  const [otpCode, setOtpCode] = useState<string>('439201');
  const [rememberMe, setRememberMe] = useState<boolean>(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const flashRaw = window.sessionStorage.getItem('thunglom_login_flash_notice');
      if (flashRaw) {
        window.sessionStorage.removeItem('thunglom_login_flash_notice');
        const parsed = JSON.parse(flashRaw) as { type?: 'info' | 'error'; text?: string };
        if (parsed?.text) {
          setNotice({ type: parsed.type === 'error' ? 'error' : 'info', text: parsed.text });
          return;
        }
      }
      const params = new URLSearchParams(window.location.search);
      const queryNotice = params.get('notice');
      if (queryNotice) {
        const queryType = params.get('type') === 'error' ? 'error' : 'info';
        setNotice({ type: queryType, text: queryNotice });
      }
    } catch {
      // ignore invalid flash notice
    }
  }, []);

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
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      if (rememberMe) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      }
      window.sessionStorage.removeItem('thunglom_explicit_logout');
      window.sessionStorage.removeItem('thunglom_guest_mode');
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

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    const identifier = loginEmail.trim();
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password: loginPassword }),
      });
      if (res.ok) {
        const acc = await res.json();
        saveSessionAndEnter({
          userId: acc.user_id,
          memberId: acc.member_id,
          name: acc.name,
          role: acc.role as UserRole,
          roleLabel: acc.role_label,
          avatarUrl: acc.avatar_url || undefined,
          phone: acc.phone || undefined,
          email: acc.email || undefined,
        });
        return;
      }
      if (res.status < 500) {
        const err = await res.json().catch(() => ({}));
        setNotice({
          type: 'error',
          text: err?.detail || 'ชื่อ / เบอร์มือถือ / อีเมล หรือรหัสผ่านไม่ถูกต้อง',
        });
        return;
      }
    } catch {
      // Fallback to localStorage if FastAPI is offline
    }

    const accounts = getAccounts();
    const digits = identifier.replace(/\D+/g, '');
    const found = accounts.find((a) => {
      const aDigits = a.phone.replace(/\D+/g, '');
      const idMatch =
        a.email.toLowerCase() === identifier.toLowerCase() ||
        a.memberId.toLowerCase() === identifier.toLowerCase() ||
        a.name.toLowerCase().includes(identifier.toLowerCase()) ||
        (digits.length >= 9 && aDigits === digits);
      return idMatch && a.password === loginPassword;
    });
    if (!found) {
      setNotice({
        type: 'error',
        text: 'ชื่อ / เบอร์มือถือ / อีเมล หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
      });
      return;
    }
    saveSessionAndEnter({
      userId: found.userId,
      memberId: found.memberId,
      name: found.name,
      role: found.role,
      roleLabel: found.roleLabel,
      phone: found.phone,
      email: found.email,
    });
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!regName.trim() || !regPhone.trim()) {
      setNotice({ type: 'error', text: 'กรุณากรอกชื่อ-นามสกุลและเบอร์มือถือให้ครบถ้วน' });
      return;
    }
    if (regPassword.length < 6) {
      setNotice({ type: 'error', text: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' });
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setNotice({ type: 'error', text: 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน' });
      return;
    }

    let createdAccount: StoredAccount | null = null;
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          phone: regPhone.trim(),
          email: regEmail.trim(),
          password: regPassword,
          role: regRole === 'MEMBER' ? 'MEMBER' : 'FARMER',
          auth_provider: regEmail.trim() ? 'EMAIL' : 'STANDARD',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'error', text: data?.detail || 'ลงทะเบียนไม่สำเร็จ' });
        return;
      }
      createdAccount = {
        userId: data.user_id,
        memberId: data.member_id,
        email: data.email || '',
        password: regPassword,
        name: data.name,
        phone: data.phone,
        role: (data.role as UserRole) || 'FARMER',
        roleLabel: data.role_label || ROLE_LABELS[regRole],
      };
    } catch {
      const accounts = getAccounts();
      if (regEmail.trim() && accounts.some((a) => a.email.toLowerCase() === regEmail.trim().toLowerCase())) {
        setNotice({ type: 'error', text: 'อีเมลนี้ถูกลงทะเบียนในระบบแล้ว' });
        return;
      }
      createdAccount = {
        userId: `U-${Date.now().toString().slice(-4)}`,
        memberId: `M-${Date.now().toString().slice(-3)}`,
        email: regEmail.trim(),
        password: regPassword,
        name: regName.trim(),
        phone: regPhone.trim(),
        role: regRole,
        roleLabel: ROLE_LABELS[regRole],
      };
    }

    const accounts = getAccounts();
    const nextAccounts = [...accounts, createdAccount];
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(nextAccounts));
    }
    setPendingAccount(createdAccount);
    setNotice({
      type: 'info',
      text: `ลงทะเบียนสำเร็จ! ส่งรหัสยืนยัน 6 หลักไปยัง ${createdAccount.phone || createdAccount.email} แล้ว (รหัสทดสอบ: 439201) — หลังยืนยันแล้ว บัญชีจะต้องรอประธาน รองประธาน หรือแอดมินอนุมัติก่อนเข้าใช้งาน`,
    });
    setAuthView('verify');
  }

  async function handleRequestForgotOtp() {
    setNotice(null);
    if (!forgotIdentifier.trim()) {
      setNotice({ type: 'error', text: 'กรุณากรอกอีเมลที่เชื่อมกับบัญชี' });
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/forgot-password/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: forgotIdentifier.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'error', text: data?.detail || 'ไม่พบบัญชีที่ยืนยันเบอร์/อีเมลไว้' });
        return;
      }
      setForgotDemoOtp(data.demo_otp || '');
      setNotice({ type: 'info', text: data.message || 'ส่งรหัส OTP กู้คืนรหัสผ่านแล้ว' });
    } catch {
      setNotice({ type: 'error', text: 'ไม่สามารถเชื่อมต่อ Backend ได้ กรุณาเปิด FastAPI :8000' });
    }
  }

  async function handleResetForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (forgotNewPassword.length < 6) {
      setNotice({ type: 'error', text: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' });
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/forgot-password/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: forgotIdentifier.trim(),
          otp_code: forgotOtp.trim(),
          new_password: forgotNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'error', text: data?.detail || 'รหัส OTP ไม่ถูกต้อง' });
        return;
      }
      setForgotOtp('');
      setForgotNewPassword('');
      setForgotDemoOtp('');
      setLoginEmail(forgotIdentifier.trim());
      setAuthView('login');
      setNotice({ type: 'info', text: 'ตั้งรหัสผ่านใหม่สำเร็จแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่' });
    } catch {
      setNotice({ type: 'error', text: 'ไม่สามารถเชื่อมต่อ Backend ได้' });
    }
  }

  async function handleGoogleButtonClick() {
    setNotice(null);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('thunglom_oauth_remember_me', rememberMe ? 'true' : 'false');
    }

    if (!isSupabaseConfigured) {
      setGooglePickerOpen((p) => !p);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setNotice({ type: 'error', text: 'ไม่สามารถเริ่มต้นตัวเชื่อมต่อ Supabase Auth ได้' });
      return;
    }

    setIsGoogleOAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) {
        setNotice({ type: 'error', text: error.message || 'ไม่สามารถเชื่อมต่อหน้าล็อกอิน Google ได้' });
        setIsGoogleOAuthLoading(false);
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ Google OAuth',
      });
      setIsGoogleOAuthLoading(false);
    }
  }

  async function handleGoogleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const email = googleEmailInput.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setNotice({ type: 'error', text: 'กรุณากรอกอีเมลบัญชี Google ที่ถูกต้อง' });
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name: googleNameInput.trim() || email.split('@')[0],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: 'error', text: data?.detail || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ' });
        return;
      }
      saveSessionAndEnter({
        userId: data.user_id,
        memberId: data.member_id,
        name: data.name,
        role: (data.role as UserRole) || 'FARMER',
        roleLabel: data.role_label || 'เกษตรกรเครือข่าย',
        avatarUrl: data.avatar_url || undefined,
        phone: data.phone || undefined,
        email: data.email || undefined,
      });
    } catch {
      setNotice({ type: 'error', text: 'ไม่สามารถเชื่อมต่อ Backend ได้ กรุณาเปิด FastAPI :8000' });
    }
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
    setPendingAccount(null);
    setOtpCode('');
    setNotice({
      type: 'info',
      text: `ยืนยันรหัส OTP สำหรับ "${pendingAccount.name}" สำเร็จแล้ว! กรุณารอประธาน รองประธาน หรือแอดมินอนุมัติบัญชีก่อนเข้าสู่ระบบ`,
    });
    setAuthView('login');
  }

  return (
    <div className="app-auth-page min-h-screen bg-[#f6f5f0] text-[#1c241e] flex items-center justify-center p-4 py-10">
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
                <span>สมาชิกกลุ่มหลัก</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleQuickRoleLogin('FARMER')}
                className="p-2.5 rounded-lg bg-emerald-900/90 hover:bg-emerald-800 text-emerald-100 font-semibold text-left transition flex items-center justify-between border border-emerald-700"
              >
                <span>เกษตรกรเครือข่าย</span>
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
            <div className="min-h-[44px] flex items-center">
              {notice ? (
                <div
                  role="alert"
                  className={`w-full rounded-lg border px-3.5 py-2.5 text-xs font-medium flex items-start gap-2 transition-opacity duration-150 ${
                    notice.type === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{notice.text}</span>
                </div>
              ) : (
                <div className="h-[40px] w-full opacity-0 pointer-events-none" aria-hidden="true" />
              )}
            </div>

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
                    <label className="block font-bold text-stone-700 mb-1.5">
                      ชื่อ / เบอร์มือถือ / อีเมลที่เชื่อมไว้:
                    </label>
                    <Input
                      type="text"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="เช่น 081-234-5601, นายอานุก หรือ anuk@thunglom.org"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-700 focus:outline-none font-medium"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block font-bold text-stone-700">รหัสผ่าน:</label>
                      <button
                        type="button"
                        onClick={() => {
                          setNotice(null);
                          setForgotIdentifier(loginEmail);
                          setAuthView('forgot');
                        }}
                        className="text-[11px] font-bold text-amber-700 hover:underline"
                      >
                        ลืมรหัสผ่าน? กู้คืนด้วยเบอร์มือถือ
                      </button>
                    </div>
                    <Input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-700 focus:outline-none font-medium"
                    />
                  </div>
                  <label className="flex items-start gap-2 cursor-pointer text-xs text-stone-700 select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-emerald-800 shrink-0"
                    />
                    <span>
                      <strong className="text-stone-900">จดจำการเข้าสู่ระบบ</strong>{' '}
                      <span className="text-stone-500">
                        (หากไม่ติ๊ก ระบบจะออกจากระบบอัตโนมัติเมื่อปิดหน้าเว็บ)
                      </span>
                    </span>
                  </label>
                  <Button
                    type="submit"
                    className="w-full"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>เข้าสู่ระบบ</span>
                  </Button>
                </form>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isGoogleOAuthLoading}
                    onClick={() => void handleGoogleButtonClick()}
                    className="w-full py-2.5 px-4 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 font-bold text-xs transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Mail className="w-4 h-4 text-rose-600" />
                    <span>
                      {isGoogleOAuthLoading
                        ? 'กำลังเชื่อมต่อไปยัง Google...'
                        : 'เข้าสู่ระบบด้วยบัญชี Google'}
                    </span>
                  </button>

                  {!isSupabaseConfigured && googlePickerOpen && (
                    <form
                      onSubmit={handleGoogleLoginSubmit}
                      className="rounded-lg border border-amber-200 bg-stone-50 p-3 space-y-2.5 text-xs"
                    >
                      <div className="inline-flex items-center rounded-md bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-900 border border-amber-300">
                        โหมดทดสอบในเครื่อง (ใส่คีย์ Supabase ใน .env.local เพื่อเปิดหน้าล็อกอิน Google จริง)
                      </div>
                      <div className="font-bold text-stone-800">
                        เลือก/กรอกอีเมล Google ที่เชื่อมไว้ (สร้างบัญชีให้อัตโนมัติหากเป็นผู้ใช้ใหม่)
                      </div>
                      <Input
                        type="email"
                        required
                        value={googleEmailInput}
                        onChange={(e) => setGoogleEmailInput(e.target.value)}
                        placeholder="yourname@gmail.com"
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                      <Input
                        type="text"
                        value={googleNameInput}
                        onChange={(e) => setGoogleNameInput(e.target.value)}
                        placeholder="ชื่อแสดงผล (สำหรับบัญชีใหม่ ไม่บังคับ)"
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                      <button
                        type="submit"
                        className="w-full py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white font-bold"
                      >
                        ดำเนินการต่อด้วย Google
                      </button>
                    </form>
                  )}
                </div>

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
                    <FieldLabel>ชื่อ-นามสกุล:</FieldLabel>
                    <Input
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
                      <FieldLabel>เบอร์โทรศัพท์:</FieldLabel>
                      <Input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="08X-XXX-XXXX"
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                    <div>
                      <FieldLabel>
                        อีเมลที่เชื่อม (ไม่บังคับ — ใส่เพื่อล็อกอินผ่านอีเมลได้):
                      </FieldLabel>
                      <Input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="name@thunglom.org"
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <FieldLabel>รหัสผ่าน:</FieldLabel>
                      <Input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                    <div>
                      <FieldLabel>ยืนยันรหัสผ่าน:</FieldLabel>
                      <Input
                        type="password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    </div>
                  </div>
                  <label className="flex items-start gap-2 cursor-pointer text-xs text-stone-700 select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-emerald-800 shrink-0"
                    />
                    <span>
                      <strong className="text-stone-900">จดจำการเข้าสู่ระบบ</strong>{' '}
                      <span className="text-stone-500">
                        (หากไม่ติ๊ก ระบบจะออกจากระบบอัตโนมัติเมื่อปิดหน้าเว็บ)
                      </span>
                    </span>
                  </label>
                  <Button
                    type="submit"
                    className="w-full"
                  >
                    บันทึกข้อมูลและรับรหัสยืนยัน 6 หลัก
                  </Button>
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
                  <Input
                    type="text"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full text-center text-xl font-bold tracking-[0.35em] py-2.5 rounded-lg border border-stone-300 bg-stone-50"
                  />
                  <Button
                    type="submit"
                    className="w-full"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>ยืนยันตัวตนและเข้าสู่ระบบ</span>
                  </Button>
                </form>
              </div>
            )}

            {/* VIEW 4: FORGOT PASSWORD VIA VERIFIED PHONE / LINKED EMAIL */}
            {authView === 'forgot' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-amber-700">
                  <KeyRound className="w-5 h-5" />
                  <h2 className="text-lg font-bold text-stone-900">กู้คืนรหัสผ่านด้วยอีเมล</h2>
                </div>
                <p className="text-xs text-stone-600">
                  กรอกอีเมลที่เชื่อมกับบัญชีเพื่อรับรหัส OTP ตั้งรหัสผ่านใหม่
                </p>
                <div className="flex gap-2 text-xs">
                  <Input
                    type="text"
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    placeholder="อีเมลที่เชื่อมกับบัญชี"
                    className="flex-1 px-3 py-2 rounded-lg border border-stone-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleRequestForgotOtp}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold whitespace-nowrap"
                  >
                    ขอรหัส OTP
                  </button>
                </div>
                {forgotDemoOtp && (
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                    รหัส OTP ทดสอบสำหรับกู้รหัสผ่าน: <span className="font-mono">{forgotDemoOtp}</span>
                  </div>
                )}
                <form onSubmit={handleResetForgotPassword} className="space-y-3 text-xs">
                  <Input
                    type="text"
                    required
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value)}
                    placeholder="กรอกรหัส OTP 6 หลัก"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white font-mono"
                  />
                  <Input
                    type="password"
                    required
                    minLength={6}
                    value={forgotNewPassword}
                    onChange={(e) => setForgotNewPassword(e.target.value)}
                    placeholder="ตั้งรหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)"
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                  />
                  <Button
                    type="submit"
                    className="w-full"
                  >
                    ยืนยัน OTP และตั้งรหัสผ่านใหม่
                  </Button>
                </form>
                <div className="pt-2 border-t border-stone-200 text-center text-xs">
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
          </div>
        </div>
      </div>
    </div>
  );
}
