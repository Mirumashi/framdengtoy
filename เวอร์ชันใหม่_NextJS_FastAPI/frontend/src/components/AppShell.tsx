"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  LogIn,
  LogOut,
  MapPin,
  Shield,
  Sprout,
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
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [guideOpen, setGuideOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const isFirstBannerRef = useRef(true);

  const {
    activeActor,
    availableSessions,
    switchActor,
    handleLogout,
    statusBanner,
    hasEditPermission,
  } = useThungLom();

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
    <div className="min-h-screen flex flex-col bg-[#faf9f5] text-stone-800">
      {/* ======================================================== */}
      {/* TOP APP NAVIGATION BAR (ตรงตามแบบต้นฉบับของระบบเดิม)     */}
      {/* ======================================================== */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          {/* Brand Identity */}
          <Link href="/" className="flex items-center space-x-2.5 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-900 flex items-center justify-center text-white shadow-xs shrink-0">
              <Sprout className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="font-heading font-bold text-sm tracking-tight text-stone-900 block leading-tight whitespace-nowrap">
                กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
              </span>
              <span className="hidden 2xl:block text-[11px] text-stone-500 font-medium whitespace-nowrap">
                ระบบสารสนเทศตรวจสอบพื้นที่เพาะปลูกและบริการชุมชน
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links (ตัวหนังสือใหญ่ อ่านง่ายสำหรับเกษตรกร) */}
          <nav className="hidden xl:flex items-center space-x-1 text-sm font-semibold shrink-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.matchPaths
                ? item.matchPaths.includes(pathname)
                : pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-2 rounded-lg flex items-center space-x-1.5 whitespace-nowrap shrink-0 transition ${
                    isActive
                      ? 'bg-emerald-900 text-white shadow-xs'
                      : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-200' : 'text-stone-600'}`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* User Profile, Guide & Login/Logout */}
          <div className="flex items-center space-x-2 shrink-0">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold whitespace-nowrap shrink-0 transition flex items-center space-x-1.5 border border-stone-200"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-emerald-800" />
              <span className="hidden sm:inline">คู่มือ</span>
            </button>

            <div className="flex items-center space-x-2 pl-2 border-l border-stone-200">
              <div className="w-8 h-8 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 flex items-center justify-center font-bold text-xs">
                {actorInitials}
              </div>
              <div className="hidden md:block text-left">
                <span className="block text-xs font-bold text-stone-900 leading-tight max-w-[130px] truncate">
                  {activeActor.name}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold block">
                  {activeActor.roleLabel}
                </span>
              </div>
            </div>

            <Link
              href="/login"
              title="หน้าเข้าสู่ระบบ / สมัครสมาชิก"
              className="p-2 rounded-lg text-stone-600 hover:text-emerald-800 hover:bg-emerald-50 transition border border-stone-200"
            >
              <LogIn className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="สลับบัญชี / ออกจากระบบ"
              className="p-2 rounded-lg text-stone-500 hover:text-rose-700 hover:bg-rose-50 transition border border-stone-200"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Bar */}
        <div className="xl:hidden flex items-center space-x-1.5 overflow-x-auto px-4 py-2 bg-stone-50 border-t border-stone-200 text-xs font-semibold">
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
              </Link>
            );
          })}
        </div>
      </header>

      {/* ======================================================== */}
      {/* MAIN CONTENT (max-w-7xl ตรงตามแบบต้นฉบับ)                */}
      {/* ======================================================== */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 w-full">
        {/* Quick Role Switcher & Permission Status Bar */}
        <div className="rounded-xl px-4 py-2.5 bg-white border border-stone-200 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-stone-500 font-semibold flex items-center gap-1.5 mr-1">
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
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border ${
              hasEditPermission
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-amber-50 text-amber-900 border-amber-200'
            }`}
          >
            {hasEditPermission
              ? 'สิทธิ์ปัจจุบัน: เจ้าของแปลง / ผู้ดูแล (แก้ไขแปลงและอนุมัติได้)'
              : 'สิทธิ์ปัจจุบัน: ผู้เข้าชม (อ่านข้อมูลที่เปิดเผยและแจ้งปัญหาได้)'}
          </div>
        </div>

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
          className="animate-toast-in fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border border-emerald-300 bg-white px-4 py-3 text-xs font-semibold text-emerald-950 shadow-lg print:hidden"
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
    </div>
  );
}
