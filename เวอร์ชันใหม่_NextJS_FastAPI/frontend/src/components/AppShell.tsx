"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  LogOut,
  MapPin,
  Moon,
  MoreHorizontal,
  Shield,
  Sprout,
  Sun,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useThungLom } from '../context/ThungLomContext';

const NAV_ITEMS = [
  {
    href: '/',
    matchPaths: ['/', '/gis', '/pins'],
    label: 'แผนที่และบริการ',
    mobileLabel: 'แผนที่',
    icon: MapPin,
  },
  {
    href: '/checklists',
    label: 'บันทึกการทำนา',
    mobileLabel: 'บันทึกทำนา',
    icon: ClipboardList,
  },
  {
    href: '/reports',
    label: 'แจ้งปัญหา',
    mobileLabel: 'แจ้งปัญหา',
    icon: AlertTriangle,
  },
  {
    href: '/varieties',
    label: 'พันธุ์ข้าว',
    mobileLabel: 'พันธุ์ข้าว',
    icon: Sprout,
  },
  {
    href: '/community',
    label: 'สมาชิกและชุมชน',
    mobileLabel: 'สมาชิก',
    icon: Users,
  },
  {
    href: '/weather',
    label: 'ราคาข้าวและอากาศ',
    mobileLabel: 'ราคา/อากาศ',
    icon: TrendingUp,
  },
  {
    href: '/admin',
    label: 'ตรวจสอบ/แอดมิน',
    mobileLabel: 'แอดมิน',
    icon: Shield,
  },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [guideOpen, setGuideOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [roleBarOpenOnMobile, setRoleBarOpenOnMobile] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const isFirstBannerRef = useRef(true);

  const {
    activeActor,
    availableSessions,
    switchActor,
    handleLogout,
    statusBanner,
    hasEditPermission,
    issueReports,
  } = useThungLom();

  const [dismissedAlertCount, setDismissedAlertCount] = useState<number>(0);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('thunglom_theme');
      const prefersDark =
        saved === 'dark' ||
        (!saved && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
      setIsDarkMode(Boolean(prefersDark));
      document.documentElement.classList.toggle('dark', Boolean(prefersDark));
    } catch {
      // ignore
    }
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('thunglom_theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  };
  const pendingIssues = issueReports.filter((i) => i.status === 'รอดำเนินการ');
  const pendingIssueCount = pendingIssues.length;
  const latestPendingIssue = pendingIssues[0] ?? null;
  const showNewIssueAlertBanner =
    pendingIssueCount > 0 && pendingIssueCount !== dismissedAlertCount && pathname !== '/reports';

  useEffect(() => {
    if (isFirstBannerRef.current) {
      isFirstBannerRef.current = false;
      return;
    }
    if (!statusBanner) return;
    setToastMessage(statusBanner);
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [statusBanner]);

  const actorInitials = activeActor.name
    .replace(/^(นาย|นางสาว|นาง|น\.ส\.)/, '')
    .trim()
    .slice(0, 2);

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f5] dark:bg-[#0f1411] text-stone-800">
      {/* ======================================================== */}
      {/* TOP APP NAVIGATION BAR (ตรงตามแบบต้นฉบับของระบบเดิม)     */}
      {/* ======================================================== */}
      <header className="sticky top-0 z-[1100] bg-white/95 backdrop-blur-md border-b border-stone-200 print:hidden">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          {/* Brand Identity */}
          <Link href="/" className="flex items-center space-x-2 min-w-0 flex-1 xl:flex-initial">
            <div className="w-9 h-9 rounded-lg bg-emerald-900 flex items-center justify-center text-white shadow-xs shrink-0">
              <Sprout className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="font-heading font-bold text-xs sm:text-sm tracking-tight text-stone-900 block leading-tight truncate max-w-[165px] sm:max-w-none">
                กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
              </span>
              <span className="hidden 2xl:block text-[11px] text-stone-500 font-medium whitespace-nowrap">
                ระบบสารสนเทศตรวจสอบพื้นที่เพาะปลูกและบริการชุมชน
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center space-x-0.5 2xl:space-x-1 text-xs 2xl:text-sm font-semibold shrink-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.matchPaths
                ? item.matchPaths.includes(pathname)
                : pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-2 py-1.5 2xl:px-3 2xl:py-2 rounded-lg flex items-center space-x-1 2xl:space-x-1.5 whitespace-nowrap shrink-0 transition ${
                    isActive
                      ? 'bg-emerald-900 text-white shadow-xs'
                      : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 2xl:w-4 2xl:h-4 shrink-0 ${isActive ? 'text-emerald-200' : 'text-stone-600'}`}
                  />
                  <span>{item.label}</span>
                  {item.href === '/reports' && pendingIssueCount > 0 && (
                    <span
                      title="มีเรื่องแจ้งปัญหาใหม่รอดำเนินการ"
                      className="ml-0.5 inline-flex h-4 min-w-4 2xl:h-5 2xl:min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white"
                    >
                      {pendingIssueCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* User Profile, Theme Toggle, Guide & Logout */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              title={isDarkMode ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
              className="px-2 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold whitespace-nowrap shrink-0 transition flex items-center space-x-1 border border-stone-200"
            >
              {isDarkMode ? (
                <Sun className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              ) : (
                <Moon className="w-3.5 h-3.5 shrink-0 text-stone-700" />
              )}
              <span className="hidden 2xl:inline">{isDarkMode ? 'โหมดสว่าง' : 'โหมดมืด'}</span>
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              title="คู่มือการใช้งาน"
              className="px-2 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold whitespace-nowrap shrink-0 transition flex items-center space-x-1 border border-stone-200"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-emerald-800" />
              <span className="hidden 2xl:inline">คู่มือ</span>
            </button>

            <div className="flex items-center space-x-1.5 pl-1.5 sm:pl-2 border-l border-stone-200">
              <div
                title={`${activeActor.name} (${activeActor.roleLabel})`}
                className="w-8 h-8 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 flex items-center justify-center font-bold text-xs shrink-0"
              >
                {actorInitials}
              </div>
              <div className="hidden md:block xl:hidden 2xl:block text-left">
                <span className="block text-xs font-bold text-stone-900 leading-tight max-w-[115px] truncate">
                  {activeActor.name}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold block max-w-[115px] truncate">
                  {activeActor.roleLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="ออกจากระบบ / สลับบัญชี"
              className="px-2 py-1.5 rounded-lg text-stone-600 hover:text-rose-700 hover:bg-rose-50 transition border border-stone-200 inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden 2xl:inline">สลับบัญชี / ออก</span>
            </button>
          </div>
        </div>

        {/* Tablet Navigation Bar (มือถือ < md ใช้ Bottom Tab Bar ด้านล่างแทน) */}
        <div className="hidden md:flex xl:hidden items-center space-x-1.5 overflow-x-auto px-4 py-2 bg-stone-50 border-t border-stone-200 text-xs font-semibold">
          {NAV_ITEMS.map((item) => {
            const isActive = item.matchPaths
              ? item.matchPaths.includes(pathname)
              : pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
                  isActive
                    ? 'bg-emerald-900 text-white'
                    : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-100'
                }`}
              >
                {item.mobileLabel}
                {item.href === '/reports' && pendingIssueCount > 0 && (
                  <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {pendingIssueCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </header>

      {/* ======================================================== */}
      {/* MAIN CONTENT (max-w-7xl ตรงตามแบบต้นฉบับ)                */}
      {/* ======================================================== */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-6 space-y-5 w-full">
        {/* Quick Role Switcher & Permission Status Bar (พับได้บนมือถือ) */}
        <div className="rounded-xl px-3.5 py-2.5 bg-white border border-stone-200 shadow-2xs space-y-2 md:space-y-0 md:flex md:flex-wrap md:items-center md:justify-between gap-2 text-xs print:hidden">
          <div className="flex items-center justify-between gap-2 md:hidden">
            <span className="text-stone-700 font-bold flex items-center gap-1.5 truncate">
              <Shield className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
              <span className="truncate">สิทธิ์: {activeActor.name}</span>
            </span>
            <button
              type="button"
              onClick={() => setRoleBarOpenOnMobile((prev) => !prev)}
              className="rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1 text-[11px] font-bold text-stone-800 shrink-0"
            >
              {roleBarOpenOnMobile ? 'พับแถบสิทธิ์' : 'สลับสิทธิ์ทดสอบ'}
            </button>
          </div>

          <div
            className={`${
              roleBarOpenOnMobile ? 'flex' : 'hidden md:flex'
            } flex-wrap items-center gap-1.5`}
          >
            <span className="hidden md:flex text-stone-500 font-semibold items-center gap-1.5 mr-1">
              <Shield className="w-3.5 h-3.5 text-emerald-800" />
              <span>จำลองสิทธิ์ผู้ใช้งาน:</span>
            </span>
            {availableSessions.slice(0, 5).map((session) => {
              const isCurrent = session.userId === activeActor.userId;
              const btnLabel =
                session.role === 'PRESIDENT'
                  ? 'ประธาน (อานุก)'
                  : session.role === 'VICE_PRESIDENT'
                  ? 'รองประธาน (วัชรา)'
                  : session.role === 'MEMBER'
                  ? 'สมาชิกองค์กร (org_member)'
                  : session.role === 'FARMER'
                  ? 'เกษตรกร (farmer)'
                  : 'แอดมินระบบ (admin)';
              return (
                <button
                  key={session.userId}
                  type="button"
                  onClick={() => switchActor(session)}
                  className={`px-2.5 py-1 rounded-md border font-semibold transition ${
                    isCurrent
                      ? 'bg-emerald-900 text-white border-emerald-900 shadow-2xs'
                      : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                  }`}
                >
                  {btnLabel}
                </button>
              );
            })}
          </div>

          <div
            className={`${
              roleBarOpenOnMobile ? 'block' : 'hidden md:block'
            } text-[11px] font-semibold px-2.5 py-1 rounded-md border ${
              hasEditPermission || ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(activeActor.role)
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-amber-50 text-amber-900 border-amber-200'
            }`}
          >
            {activeActor.role === 'ADMIN' ||
            activeActor.role === 'PRESIDENT' ||
            activeActor.role === 'VICE_PRESIDENT' ||
            activeActor.role === 'MEMBER'
              ? `สิทธิ์ปัจจุบัน: ${activeActor.roleLabel}${
                  hasEditPermission ? ' (แก้ไขแปลงและอนุมัติได้)' : ' (ตรวจสอบและอนุมัติได้)'
                }`
              : activeActor.role === 'FARMER'
              ? `สิทธิ์ปัจจุบัน: ${activeActor.roleLabel}${
                  hasEditPermission ? ' (แก้ไขแปลงของตนเองได้)' : ' (ดูข้อมูลและแจ้งปัญหาได้)'
                }`
              : 'สิทธิ์ปัจจุบัน: ผู้เข้าชม (อ่านข้อมูลที่เปิดเผยและแจ้งปัญหาได้)'}
          </div>
        </div>

        {/* แถบแจ้งเตือนเมื่อมีปัญหาใหม่รอดำเนินการ */}
        {showNewIssueAlertBanner && latestPendingIssue && (
          <div
            role="alert"
            className="rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs print:hidden"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-rose-950">
                  แจ้งเตือน: มีปัญหาใหม่รอดำเนินการ {pendingIssueCount} รายการ
                </div>
                <div className="text-rose-800 truncate">
                  ล่าสุด: {latestPendingIssue.issueType} • {latestPendingIssue.plotName} (ผู้แจ้ง:{' '}
                  {latestPendingIssue.ownerName})
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/reports"
                className="rounded-lg bg-rose-700 px-3.5 py-1.5 font-bold text-white hover:bg-rose-800"
              >
                เปิดดูหน้าแจ้งปัญหา
              </Link>
              <button
                type="button"
                onClick={() => setDismissedAlertCount(pendingIssueCount)}
                className="rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 font-bold text-rose-800 hover:bg-rose-100"
                aria-label="ซ่อนแจ้งเตือนปัญหาใหม่"
              >
                ปิดชั่วคราว
              </button>
            </div>
          </div>
        )}

        {children}
      </main>

      {/* โมดอลคู่มือการใช้งานระบบ */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-4 print:hidden"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-stone-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-emerald-800" />
                <h2 className="font-heading text-base font-bold text-stone-900">
                  คู่มือการใช้งานระบบสารสนเทศบ้านทุ่งล้อม ม.9
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
                aria-label="ปิดคู่มือ"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-stone-700">
              <li>
                <strong>1. แผนที่โรงสีข้าวและบริการชุมชน (/):</strong> แสดงแปลงนาสมาชิกทุกคนบนภาพถ่ายดาวเทียมจริง วาดแปลงใหม่ ลากหมุดมุม หรือสลับไปโหมดปักหมุดโรงสี/รถไถ/รถดูดข้าว
              </li>
              <li>
                <strong>2. ตรวจสอบข้อมูลพื้นที่เพาะปลูก (/community):</strong> ดู Executive Dashboard (สำหรับประธานและแอดมิน), กระดานชุมชน และทำเนียบสมาชิก 28 คน
              </li>
              <li>
                <strong>3. บันทึกกิจกรรมการทำนาและประวัติปัญหา (/checklists):</strong> บันทึกการทำนาตามระยะพร้อมรูปถ่าย, ตั้งค่า Privacy 3 โหมด และคัดกรองปัญหา 2 ระดับ (ป้ายสีแดง/เหลือง/เขียว + ส่งต่อให้ประธาน)
              </li>
              <li>
                <strong>4. แนวโน้มราคาข้าวและสภาพอากาศ (/weather):</strong> ตรวจสอบราคาข้าววันนี้/พรุ่งนี้ 5 พันธุ์ พร้อมพยากรณ์อากาศดาวเทียมสด
              </li>
            </ul>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900"
              >
                เข้าใจแล้ว เริ่มใช้งาน
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification ลอยมุมขวาล่าง */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-20 md:bottom-5 right-4 md:right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border border-emerald-300 bg-white px-4 py-3 text-xs font-semibold text-emerald-950 shadow-lg print:hidden"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span className="leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-1 rounded p-0.5 text-stone-500 hover:bg-stone-100"
            aria-label="ปิดการแจ้งเตือน"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* เมนูลอย "เพิ่มเติม" สำหรับมือถือ */}
      {mobileMoreOpen && (
        <div
          onClick={() => setMobileMoreOpen(false)}
          className="md:hidden fixed inset-0 z-[1040] bg-black/40 backdrop-blur-xs print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-16 right-3 left-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-2xl space-y-1.5"
          >
            <div className="flex items-center justify-between px-2 pb-1.5 border-b border-stone-100">
              <span className="text-xs font-bold text-stone-700">เมนูเพิ่มเติม</span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                aria-label="ปิดเมนูเพิ่มเติม"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {NAV_ITEMS.filter((item) =>
                ['/varieties', '/weather', '/admin'].includes(item.href)
              ).map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMoreOpen(false)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition ${
                      isActive
                        ? 'border-emerald-800 bg-emerald-900 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.mobileLabel}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (กดด้วยนิ้วโป้งง่ายบนมือถือ < md) */}
      <nav
        aria-label="แถบเมนูหลักบนมือถือ"
        className="md:hidden fixed bottom-0 inset-x-0 z-[1050] border-t border-stone-200 bg-white/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(0,0,0,0.06)] print:hidden"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.filter((item) =>
            ['/', '/checklists', '/reports', '/community'].includes(item.href)
          ).map((item) => {
            const Icon = item.icon;
            const isActive = item.matchPaths
              ? item.matchPaths.includes(pathname)
              : pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMoreOpen(false)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition ${
                  isActive
                    ? 'text-emerald-800'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <div
                  className={`relative flex h-7 w-11 items-center justify-center rounded-full transition ${
                    isActive ? 'bg-emerald-100 text-emerald-900' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.href === '/reports' && pendingIssueCount > 0 && (
                    <span className="absolute -top-0.5 right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white">
                      {pendingIssueCount}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full px-1">{item.mobileLabel}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMoreOpen((prev) => !prev)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition ${
              mobileMoreOpen || ['/varieties', '/weather', '/admin'].includes(pathname)
                ? 'text-emerald-800'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <div
              className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                mobileMoreOpen || ['/varieties', '/weather', '/admin'].includes(pathname)
                  ? 'bg-emerald-100 text-emerald-900'
                  : ''
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </div>
            <span>เพิ่มเติม</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
