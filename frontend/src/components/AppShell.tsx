"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  LogIn,
  LogOut,
  MapPin,
  Store,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useThungLom } from '../context/ThungLomContext';

const NAV_ITEMS = [
  {
    href: '/',
    label: '1. แผนที่แปลงนา (GIS)',
    icon: MapPin,
  },
  {
    href: '/pins',
    label: '2. ปักหมุดบริการหมู่บ้าน',
    icon: Store,
  },
  {
    href: '/community',
    label: '3. ชุมชน & สมาชิก (28 คน)',
    icon: Users,
  },
  {
    href: '/checklists',
    label: '4. บันทึกการทำนา & แจ้งปัญหา',
    icon: ClipboardList,
  },
  {
    href: '/weather',
    label: '5. ราคาข้าว & อากาศดาวเทียม',
    icon: TrendingUp,
  },
  {
    href: '/certificate',
    label: '6. ใบรับรองประวัติการเพาะปลูก',
    icon: FileCheck2,
  },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    activeActor,
    availableSessions,
    switchActor,
    handleLogout,
    statusBanner,
    hasEditPermission,
  } = useThungLom();

  return (
    <div className="min-h-screen bg-[#f6f5f0] text-[#1c241e]">
      {/* แถบหัวเรื่องหลักแบบ Editorial Agri-Tech */}
      <header className="border-b border-[#d4d6ce] bg-[#ffffff] print:hidden">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1b5e20]">
                <span>ระบบสารสนเทศภูมิศาสตร์เพื่อการผลิตเมล็ดพันธุ์ข้าว</span>
                <span>•</span>
                <span>บ้านทุ่งล้อม หมู่ที่ 9 ต.ห้วยข้าวก่ำ อ.จุน จ.พะเยา</span>
              </div>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-[#1c241e] sm:text-2xl">
                ระบบตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลงและใบรับรองประวัติการเพาะปลูกข้าว
              </h1>
            </div>

            {/* สลับบทบาทผู้ใช้งาน + ปุ่มเข้าสู่ระบบ / ออกจากระบบ */}
            <div className="rounded-lg border border-[#cfd3c9] bg-[#f8f9f5] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="actor-role-switcher"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#3d473f]"
                >
                  <UserCheck className="h-4 w-4 text-[#1b5e20]" />
                  <span>ผู้ใช้งานปัจจุบัน / สลับบทบาท:</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1 rounded border border-[#cfd3c9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1b5e20] transition-colors hover:bg-[#edf5ef]"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>หน้าเข้าสู่ระบบ</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 rounded border border-[#e3c7c7] bg-[#fff7f7] px-2.5 py-1 text-[11px] font-semibold text-[#991b1b] transition-colors hover:bg-[#fee2e2]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>ออกจากระบบ</span>
                  </button>
                </div>
              </div>
              <select
                id="actor-role-switcher"
                value={activeActor.userId}
                onChange={(e) => {
                  const found = availableSessions.find((s) => s.userId === e.target.value);
                  if (found) {
                    switchActor(found);
                  }
                }}
                className="mt-1.5 w-full rounded border border-[#b8beb2] bg-white px-3 py-1.5 text-sm font-medium text-[#1c241e] focus:border-[#1b5e20] focus:outline-none"
              >
                {availableSessions.map((session) => (
                  <option key={session.userId} value={session.userId}>
                    {session.name} — [{session.roleLabel}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* แถบรายงานสถานะการทำงาน */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-[#c8dfd0] bg-[#edf5ef] px-3.5 py-2 text-xs text-[#164a1a]">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1b5e20]" />
              <span>{statusBanner}</span>
            </div>
            <div className="font-mono text-[11px] text-[#3d5a40]">
              สิทธิ์ต่อแปลงที่เลือก:{' '}
              <strong>
                {hasEditPermission
                  ? 'เจ้าของแปลง / แอดมิน (อนุญาตแก้ไขหมุดและบันทึกนา)'
                  : 'ผู้เข้าชมแปลงสมาชิกอื่น (อ่านได้เฉพาะข้อมูลที่เปิดเผย)'}
              </strong>
            </div>
          </div>

          {/* แถบเมนูนำทางแยกหน้าอิสระ 6 หน้าหลัก */}
          <nav
            aria-label="เมนูหลักแยกตามหน้า"
            className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#e6e8e1] pt-3 text-xs font-semibold"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 transition ${
                    isActive
                      ? 'bg-[#1b5e20] text-white shadow-xs'
                      : 'bg-[#f6f5f0] text-[#3d473f] hover:bg-[#e8efe9] hover:text-[#1b5e20]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
