"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Sprout,
  Store,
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
    label: string;
    shortDesc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'พื้นที่และแผนที่',
    items: [
      {
        href: '/',
        label: 'แผนที่แปลงนา (GIS)',
        shortDesc: 'ดาวเทียมและขอบเขตแปลงสมาชิก',
        icon: MapPin,
      },
      {
        href: '/pins',
        label: 'หมุดบริการหมู่บ้าน',
        shortDesc: 'โรงสี รถไถ รถดูดข้าว',
        icon: Store,
      },
    ],
  },
  {
    groupLabel: 'บริหารจัดการกลุ่ม',
    items: [
      {
        href: '/community',
        label: 'ชุมชนและสมาชิก',
        shortDesc: 'กระดานความรู้และทำเนียบ 28 คน',
        icon: Users,
      },
      {
        href: '/checklists',
        label: 'บันทึกการทำนา',
        shortDesc: 'กิจกรรมรายระยะและแจ้งปัญหา',
        icon: ClipboardList,
      },
    ],
  },
  {
    groupLabel: 'ตลาดและเอกสาร',
    items: [
      {
        href: '/weather',
        label: 'ราคาข้าวและอากาศ',
        shortDesc: 'แนวโน้มราคาและพยากรณ์ดาวเทียม',
        icon: TrendingUp,
      },
      {
        href: '/certificate',
        label: 'ใบรับรองประวัติข้าว',
        shortDesc: 'เอกสารยืนยันสำหรับจำหน่ายผลผลิต',
        icon: FileCheck2,
      },
    ],
  },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'แผนที่แปลงนาสมาชิก (Satellite GIS)',
    subtitle: 'ตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลง ปักหมุดขอบเขต และจัดการแปลงนาหลายแปลง',
  },
  '/pins': {
    title: 'หมุดบริการหมู่บ้าน',
    subtitle: 'ค้นหาและปักหมุดโรงสีข้าว รถไถ และบริการเกษตรในพื้นที่ใกล้เคียงพร้อมอัตราค่าบริการ',
  },
  '/community': {
    title: 'ชุมชนและทำเนียบสมาชิก (28 คน)',
    subtitle: 'แลกเปลี่ยนองค์ความรู้และตรวจสอบจำนวนพื้นที่เพาะปลูกของสมาชิกรายบุคคล',
  },
  '/checklists': {
    title: 'บันทึกกิจกรรมการทำนาและแจ้งปัญหา',
    subtitle: 'บันทึกกิจกรรมตามระยะการเพาะปลูก ตั้งค่าความเป็นส่วนตัว 3 โหมด และแยกแจ้งปัญหา 2 ช่องทาง',
  },
  '/weather': {
    title: 'แนวโน้มราคาข้าวและสภาพอากาศดาวเทียม',
    subtitle: 'ติดตามราคารับซื้อข้าวเปลือกวันนี้และวันพรุ่งนี้ พร้อมข้อมูลพยากรณ์อากาศบ้านทุ่งล้อม ม.9',
  },
  '/certificate': {
    title: 'ใบรับรองประวัติการเพาะปลูกข้าว',
    subtitle: 'สร้างและพิมพ์เอกสารรับรองประวัติการเพาะปลูกสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต',
  },
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const {
    activeActor,
    availableSessions,
    switchActor,
    handleLogout,
    statusBanner,
    hasEditPermission,
  } = useThungLom();

  const currentMeta = PAGE_META[pathname] ?? PAGE_META['/'];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      {/* ส่วนหัวแบรนด์ประจำกลุ่ม */}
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

        {/* เมนูนำทางจัดกลุ่มตามงานจริง */}
        <nav aria-label="เมนูหลัก" className="space-y-5 px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.groupLabel}>
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#727e74]">
                {group.groupLabel}
              </div>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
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

      {/* ส่วนท้าย Sidebar: บัญชีผู้ใช้ปัจจุบัน + สลับบทบาท + เข้า/ออกจากระบบ */}
      <div className="border-t border-[#e6e8e1] bg-[#fafaf7] p-3.5">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#4a554c]">
          <UserCheck className="h-3.5 w-3.5 text-[#1b5e20]" />
          <span>บัญชีที่ใช้งานอยู่</span>
        </div>
        <select
          id="actor-role-switcher"
          aria-label="สลับบทบาทผู้ใช้งาน"
          value={activeActor.userId}
          onChange={(e) => {
            const found = availableSessions.find((s) => s.userId === e.target.value);
            if (found) switchActor(found);
          }}
          className="mt-1.5 w-full rounded-md border border-[#cfd4c9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1c241e] focus:border-[#1b5e20]"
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
            className="inline-flex items-center justify-center gap-1 rounded-md border border-[#cfd4c9] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#1b5e20] transition-colors hover:bg-[#edf5ef]"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>เข้าสู่ระบบ</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-1 rounded-md border border-[#e5cccc] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#991b1b] transition-colors hover:bg-[#fef2f2]"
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
      {/* แถบเมนูด้านซ้ายสำหรับหน้าจอเดสก์ท็อป */}
      <aside className="hidden w-64 shrink-0 border-r border-[#dde0d8] bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:block print:hidden">
        {SidebarContent}
      </aside>

      {/* ลิ้นชักเมนูสำหรับมือถือ/แท็บเล็ต */}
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

      {/* พื้นที่เนื้อหาหลักฝั่งขวา */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64 print:pl-0">
        {/* แถบหัวเรื่องบางกระชับ (Slim Context Bar) */}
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

            {/* ป้ายสิทธิ์การเข้าถึงแปลงปัจจุบัน */}
            <div className="hidden shrink-0 items-center gap-2 md:flex">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                  hasEditPermission
                    ? 'border-[#b7d9bf] bg-[#edf5ef] text-[#144718]'
                    : 'border-[#e4d5b7] bg-[#fdf8ed] text-[#7c5615]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {hasEditPermission ? 'สิทธิ์เจ้าของแปลง / แอดมิน' : 'โหมดผู้เข้าชม (อ่านอย่างเดียว)'}
                </span>
              </span>
            </div>
          </div>

          {/* แถบสถานะการทำงานแบบบางกระชับ */}
          <div className="border-t border-[#eef0e9] bg-[#f8faf7] px-4 py-1.5 sm:px-6">
            <div className="mx-auto flex max-w-[1400px] items-center gap-2 text-xs text-[#2c4a30]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1b5e20]" />
              <span className="truncate">{statusBanner}</span>
            </div>
          </div>
        </header>

        {/* พื้นที่แสดงเนื้อหาของแต่ละหน้า */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
