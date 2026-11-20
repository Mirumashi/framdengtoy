"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  HelpCircle,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Sprout,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useThungLom } from '../context/ThungLomContext';

interface NavGroup {
  groupLabel: string;
  items: {
    href: string;
    matchPaths?: string[];
    label: string;
    shortDesc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

// จัดโครงสร้างหน้าหลัก 5 หน้าอ้างอิงตามสถาปัตยกรรมระบบเดิม (index, community, checklists, weather, smart-engine)
const NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'แผนที่และพิกัดบริการ',
    items: [
      {
        href: '/',
        matchPaths: ['/', '/gis', '/pins'],
        label: 'แผนที่โรงสีข้าวและบริการชุมชน',
        shortDesc: 'แปลงนาสมาชิก (GIS) และหมุดบริการ',
        icon: MapPin,
      },
    ],
  },
  {
    groupLabel: 'ทะเบียนสมาชิกและแปลงนา',
    items: [
      {
        href: '/community',
        label: 'ตรวจสอบข้อมูลพื้นที่เพาะปลูก',
        shortDesc: 'ชุมชนและทำเนียบสมาชิก 28 คน',
        icon: Users,
      },
      {
        href: '/checklists',
        label: 'บันทึกกิจกรรมการทำนาและปัญหา',
        shortDesc: 'บันทึกกันลืม (Privacy 3 โหมด) & แจ้งปัญหา',
        icon: ClipboardList,
      },
    ],
  },
  {
    groupLabel: 'ราคาและสภาพอากาศ',
    items: [
      {
        href: '/weather',
        label: 'แนวโน้มราคาข้าวและสภาพอากาศ',
        shortDesc: 'ราคาวันนี้/พรุ่งนี้ และดาวเทียมอากาศ',
        icon: TrendingUp,
      },
    ],
  },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'แผนที่โรงสีข้าว บริการชุมชน และแปลงนาสมาชิก (GIS)',
    subtitle: 'ตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลง ปักหมุดขอบเขต และจัดการหมุดโรงสี/รถไถ/รถดูดข้าว',
  },
  '/pins': {
    title: 'ระบบปักหมุดโรงสีข้าวและบริการชุมชน',
    subtitle: 'ค้นหาและปักหมุดโรงสีข้าว รถไถ และรถดูดข้าวเปลือกในพื้นที่ใกล้เคียงพร้อมอัตราค่าบริการ',
  },
  '/community': {
    title: 'ตรวจสอบข้อมูลพื้นที่เพาะปลูก (28 คน) และชุมชน',
    subtitle: 'แลกเปลี่ยนองค์ความรู้และตรวจสอบจำนวนพื้นที่เพาะปลูกและประวัติของสมาชิกรายบุคคล',
  },
  '/checklists': {
    title: 'บันทึกกิจกรรมการทำนาและประวัติปัญหา',
    subtitle: 'บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก ตั้งค่าความเป็นส่วนตัว 3 โหมด และแยกแจ้งปัญหา 2 ช่องทาง',
  },
  '/weather': {
    title: 'แนวโน้มราคาข้าวและสภาพอากาศดาวเทียม',
    subtitle: 'ติดตามราคารับซื้อข้าวเปลือกวันนี้และวันพรุ่งนี้ พร้อมข้อมูลพยากรณ์อากาศบ้านทุ่งล้อม ม.9',
  },
  '/smart-engine': {
    title: 'ใบรับรองประวัติการเพาะปลูกข้าว',
    subtitle: 'สร้างและพิมพ์ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต',
  },
  '/certificate': {
    title: 'ใบรับรองประวัติการเพาะปลูกข้าว',
    subtitle: 'สร้างและพิมพ์ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต',
  },
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  // แสดง Toast ลอยมุมขวาล่างทุกครั้งที่ statusBanner เปลี่ยนแปลง (ตอบสนองผู้ใช้ทันที)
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

  const roleBadgeStyle =
    activeActor.role === 'ADMIN'
      ? 'bg-[#1c241e] text-white'
      : activeActor.role === 'PRESIDENT' || activeActor.role === 'VICE_PRESIDENT'
      ? 'bg-[#fef3c7] text-[#92400e] border border-[#fcd34d]'
      : activeActor.role === 'MEMBER'
      ? 'bg-[#dbeafe] text-[#1e40af] border border-[#bfdbfe]'
      : 'bg-[#e8efe9] text-[#144718] border border-[#c8dfd0]';

  const currentMeta = PAGE_META[pathname] ?? PAGE_META['/'];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center justify-between border-b border-[#e6e8e1] px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1b5e20] text-white">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <div className="font-heading text-sm font-bold leading-tight text-[#1c241e]">
                บ้านทุ่งล้อม ม.9
              </div>
              <div className="text-[11px] font-medium text-[#5a665c]">
                กลุ่มเมล็ดพันธุ์ข้าว อ.จุน
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1.5 text-[#4a554c] hover:bg-[#f1f2ec] lg:hidden"
            aria-label="ปิดเมนู"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="เมนูหลัก" className="space-y-5 px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.groupLabel}>
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#727e74]">
                {group.groupLabel}
              </div>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.matchPaths
                    ? item.matchPaths.includes(pathname)
                    : pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`group flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors duration-150 ${
                          isActive
                            ? 'bg-[#edf5ef] text-[#144718]'
                            : 'text-[#3d473f] hover:bg-[#f4f5f0] hover:text-[#1c241e]'
                        }`}
                      >
                        <Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            isActive ? 'text-[#1b5e20]' : 'text-[#6c786e] group-hover:text-[#1b5e20]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div
                            className={`text-[13px] leading-snug ${
                              isActive ? 'font-bold text-[#144718]' : 'font-semibold'
                            }`}
                          >
                            {item.label}
                          </div>
                          <div className="truncate text-[11px] text-[#667268]">
                            {item.shortDesc}
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* ส่วนท้าย Sidebar: การ์ดโปรไฟล์ผู้ใช้ + สลับบทบาท 5 ระดับ + เข้า/ออกจากระบบ */}
      <div className="border-t border-[#e6e8e1] bg-[#fafaf7] p-3.5">
        <div className="flex items-center gap-2.5 pb-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#b7d9bf] bg-[#edf5ef] font-heading text-xs font-bold text-[#144718]">
            {actorInitials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-[#1c241e]">{activeActor.name}</div>
            <span
              className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${roleBadgeStyle}`}
            >
              {activeActor.roleLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5a665c]">
          <UserCheck className="h-3.5 w-3.5 text-[#1b5e20]" />
          <span>สลับบัญชีทดสอบสิทธิ์:</span>
        </div>
        <select
          id="actor-role-switcher"
          aria-label="สลับบทบาทผู้ใช้งาน"
          value={activeActor.userId}
          onChange={(e) => {
            const found = availableSessions.find((s) => s.userId === e.target.value);
            if (found) switchActor(found);
          }}
          className="mt-1.5 w-full rounded-lg border border-[#cfd4c9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c241e] focus:border-[#1b5e20]"
        >
          {availableSessions.map((session) => (
            <option key={session.userId} value={session.userId}>
              {session.name} ({session.roleLabel})
            </option>
          ))}
        </select>

        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#cfd4c9] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#1b5e20] transition-colors hover:bg-[#edf5ef]"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>เข้าสู่ระบบ</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e5cccc] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#991b1b] transition-colors hover:bg-[#fef2f2]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f6f5f0] text-[#1c241e]">
      <aside className="hidden w-64 shrink-0 border-r border-[#dde0d8] bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:block print:hidden">
        {SidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-[#1c241e]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] border-r border-[#dde0d8] bg-white shadow-xl">
            {SidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64 print:pl-0">
        <header className="sticky top-0 z-30 border-b border-[#dde0d8] bg-white/95 backdrop-blur-sm print:hidden">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-md border border-[#d8dcd3] bg-[#f8f9f5] p-2 text-[#1c241e] hover:bg-[#eef1ea] lg:hidden"
                aria-label="เปิดเมนูนำทาง"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate font-heading text-base font-bold text-[#1c241e] sm:text-lg">
                  {currentMeta.title}
                </h1>
                <p className="hidden truncate text-xs text-[#5a665c] sm:block">
                  {currentMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4d8ce] bg-[#fafaf7] px-2.5 py-1.5 text-xs font-semibold text-[#3d473f] transition-colors hover:bg-[#eef1ea]"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#1b5e20]" />
                <span className="hidden sm:inline">คู่มือการใช้งาน</span>
              </button>
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold md:inline-flex ${
                  hasEditPermission
                    ? 'border-[#b7d9bf] bg-[#edf5ef] text-[#144718]'
                    : 'border-[#e4d5b7] bg-[#fdf8ed] text-[#7c5615]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {hasEditPermission ? 'สิทธิ์เจ้าของแปลง / แอดมิน' : 'โหมดผู้เข้าชม'}
                </span>
              </span>
            </div>
          </div>

          <div className="border-t border-[#eef0e9] bg-[#f8faf7] px-4 py-1.5 sm:px-6">
            <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2 text-[#2c4a30]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1b5e20]" />
                <span className="truncate">{statusBanner}</span>
              </div>
              {/* ปุ่มสลับสิทธิ์ผู้ใช้งานด่วน 5 บทบาทในคลิกเดียว */}
              <div className="hidden flex-wrap items-center gap-1 xl:flex">
                <span className="mr-1 text-[11px] font-semibold text-[#5a665c]">สลับสิทธิ์ด่วน:</span>
                {availableSessions.slice(0, 5).map((session) => {
                  const isCurrent = session.userId === activeActor.userId;
                  const shortLabel =
                    session.role === 'PRESIDENT'
                      ? 'ประธาน'
                      : session.role === 'VICE_PRESIDENT'
                      ? 'รองประธาน'
                      : session.role === 'MEMBER'
                      ? 'สมาชิก'
                      : session.role === 'FARMER'
                      ? 'เกษตรกร'
                      : 'แอดมิน';
                  return (
                    <button
                      key={session.userId}
                      type="button"
                      onClick={() => switchActor(session)}
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                        isCurrent
                          ? 'border-[#1b5e20] bg-[#1b5e20] text-white'
                          : 'border-[#d4d8ce] bg-white text-[#3d473f] hover:bg-[#edf5ef]'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>

      {/* โมดอลคู่มือการใช้งานระบบ 5 โมดูล */}
      {guideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c241e]/45 p-4 print:hidden">
          <div className="w-full max-w-lg rounded-xl border border-[#d4d8ce] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e6e8e1] pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-[#1b5e20]" />
                <h2 className="font-heading text-base font-bold text-[#1c241e]">
                  คู่มือการใช้งานระบบสารสนเทศบ้านทุ่งล้อม ม.9
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-md p-1 text-[#5a665c] hover:bg-[#f1f2ec]"
                aria-label="ปิดคู่มือ"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#3d473f]">
              <li>
                <strong>1. แผนที่โรงสีข้าวและบริการชุมชน (/):</strong> แสดงแปลงนาสมาชิกทุกคนบนภาพถ่ายดาวเทียมจริง คลิกเลือกแปลง ลากหมุดมุมแปลง หรือสลับไปยังมุมมองปักหมุดบริการหมู่บ้าน (โรงสี รถไถ รถดูดข้าว)
              </li>
              <li>
                <strong>2. ตรวจสอบข้อมูลพื้นที่เพาะปลูก (/community):</strong> ดูทำเนียบสมาชิก 28 คน ค้นหาจำนวนไร่ แลกเปลี่ยนองค์ความรู้ และส่งออกรายงาน CSV
              </li>
              <li>
                <strong>3. บันทึกกิจกรรมการทำนาและปัญหา (/checklists):</strong> บันทึกการทำนาตามระยะ ปรับความเป็นส่วนตัวได้ 3 โหมด และแยกแจ้งปัญหาถึงกลุ่มหรือแอดมิน
              </li>
              <li>
                <strong>4. แนวโน้มราคาข้าวและสภาพอากาศ (/weather):</strong> ตรวจสอบราคาข้าวเปลือกวันนี้/พรุ่งนี้ 5 พันธุ์ พร้อมพยากรณ์อากาศดาวเทียมสด
              </li>
            </ul>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="rounded-lg bg-[#1b5e20] px-4 py-2 text-xs font-semibold text-white hover:bg-[#144718]"
              >
                เข้าใจแล้ว เริ่มใช้งาน
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Toast Notification ลอยมุมขวาล่าง ตอบสนองทุกการกระทำของผู้ใช้ */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border border-[#b7d9bf] bg-white px-4 py-3 text-xs font-semibold text-[#144718] shadow-lg print:hidden"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1b5e20]" />
          <span className="leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-1 rounded p-0.5 text-[#5a665c] hover:bg-[#f1f2ec]"
            aria-label="ปิดการแจ้งเตือน"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
