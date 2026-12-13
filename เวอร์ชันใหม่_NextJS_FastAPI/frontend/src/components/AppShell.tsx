"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Toaster, toast } from 'sonner';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Shield,
  Sprout,
  Sun,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useThungLom } from '../context/ThungLomContext';
import { getUnifiedRoleLabel } from '../types/thunglom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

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
    href: '/board',
    label: 'กระดานชุมชน',
    mobileLabel: 'กระดาน',
    icon: MessageSquare,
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
    label: 'ศูนย์ตรวจสอบ',
    mobileLabel: 'ตรวจงาน',
    icon: Shield,
  },
  {
    href: '/profile',
    label: 'โปรไฟล์',
    mobileLabel: 'โปรไฟล์',
    icon: UserCheck,
  },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [guideOpen, setGuideOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [toastEnabled, setToastEnabled] = useState(true);
  const toastEnabledRef = useRef(true);
  const isFirstBannerRef = useRef(true);

  const {
    activeActor,
    availableSessions,
    switchActor,
    handleLogout,
    statusBanner,
    hasEditPermission,
    issueReports,
    plots,
    servicePins,
    handleSelectPlot,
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
      const savedToast = window.localStorage.getItem('thunglom_toast_enabled');
      if (savedToast === 'false') {
        toastEnabledRef.current = false;
        setToastEnabled(false);
      }
      const savedDismissed = window.sessionStorage.getItem('thunglom_dismissed_issue_alert_count');
      if (savedDismissed) {
        const parsed = Number.parseInt(savedDismissed, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          setDismissedAlertCount(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleToastEnabled = () => {
    const next = !toastEnabled;
    toastEnabledRef.current = next;
    setToastEnabled(next);
    try {
      window.localStorage.setItem('thunglom_toast_enabled', next ? 'true' : 'false');
    } catch {
      // ignore
    }
    if (!next) {
      toast.dismiss();
    } else {
      toast.success('เปิดการแจ้งเตือนมุมจอและอุปกรณ์แล้ว', { id: 'toast-toggle', duration: 2200 });
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        void Notification.requestPermission().then((perm) => {
          if (perm === 'granted') {
            new Notification('เปิดการแจ้งเตือนกลุ่มเมล็ดพันธุ์ข้าวทุ่งล้อม ม.9 แล้ว', {
              body: 'ระบบจะแจ้งเตือนงานทำนาและปัญหาแปลงนาให้บนอุปกรณ์นี้',
              icon: '/images/thunglom-logo-dark.jpg',
            });
          }
        });
      }
    }
  };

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
  const displayRoleLabel = getUnifiedRoleLabel(activeActor.role, activeActor.roleLabel);
  const canAccessInspectionCenter = ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(
    activeActor.role
  );
  const isMapSurface = pathname === '/' || pathname.startsWith('/gis') || pathname.startsWith('/pins');
  const canReceiveIssueAlert = canAccessInspectionCenter;
  const pendingIssues = issueReports.filter((i) => i.status === 'รอดำเนินการ');
  const pendingIssueCount = pendingIssues.length;
  const latestPendingIssue = pendingIssues[0] ?? null;
  const pendingPlots = plots.filter((p) => !p.archived && p.approvalStatus === 'PENDING');
  const pendingPins = servicePins.filter((p) => p.approvalStatus === 'PENDING');
  const totalNotificationCount = canAccessInspectionCenter
    ? pendingIssueCount + pendingPlots.length + pendingPins.length
    : 0;
  const showNewIssueAlertBanner =
    canReceiveIssueAlert &&
    pendingIssueCount > 0 &&
    pendingIssueCount !== dismissedAlertCount &&
    pathname !== '/reports';

  useEffect(() => {
    if (isFirstBannerRef.current) {
      isFirstBannerRef.current = false;
      return;
    }
    if (!statusBanner || !toastEnabledRef.current) return;
    if (statusBanner.startsWith('🔔 ถึงเวลาแจ้งเตือน')) {
      toast.success(statusBanner, {
        id: 'status-banner',
        duration: 7000,
        action: {
          label: 'ไปหน้าเช็คลิสต์',
          onClick: () => router.push('/checklists'),
        },
      });
      return;
    }
    toast.success(statusBanner, { id: 'status-banner', duration: 3600 });
  }, [statusBanner, router]);

  const actorInitials = activeActor.name
    .replace(/^(นาย|นางสาว|นาง|น\.ส\.)/, '')
    .trim()
    .slice(0, 2);

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f5] dark:bg-[#0f1411] text-stone-800 dark:text-stone-200">
      {/* ======================================================== */}
      {/* TOP APP NAVIGATION BAR                                   */}
      {/* ======================================================== */}
      <header className="sticky top-0 z-[1100] bg-[#faf9f5]/[0.92] dark:bg-[#0f1411]/[0.92] backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800/80 print:hidden transition-colors">
        <div className="max-w-screen-2xl mx-auto px-3 sm:px-5 lg:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Identity */}
          <Link href="/" className="flex items-center gap-2.5 min-w-[40px] flex-1 overflow-hidden group">
            <div className="w-9 h-9 rounded-full bg-white dark:bg-[#0f1411] border border-stone-200 dark:border-stone-700 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <img
                src="/images/thunglom-logo.jpg"
                alt="โลโก้กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9"
                className="w-full h-full object-cover dark:hidden"
              />
              <img
                src="/images/thunglom-logo-dark.jpg"
                alt="โลโก้กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 (ดาร์กโหมด)"
                className="hidden w-full h-full object-cover dark:block"
              />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <span className="font-heading font-bold text-xs sm:text-sm tracking-tight text-stone-900 dark:text-stone-100 block leading-tight truncate">
                กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
              </span>
              <span className="hidden xl:block text-[11px] text-stone-500 dark:text-stone-400 font-medium truncate">
                ระบบสารสนเทศการรับแจ้งปัญหาการทำนาและบริการชุมชน
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links (4 ปุ่มหลัก + เมนูเพิ่มเติมแบบชี้เมาส์/คลิก เฉพาะบนคอม) */}
          <nav className="hidden xl:flex items-center space-x-1 text-xs 2xl:text-sm font-semibold shrink-0">
            {NAV_ITEMS.filter((item) =>
              ['/', '/checklists', '/reports', '/board', '/community'].includes(item.href)
            ).map((item) => {
              const Icon = item.icon;
              const isActive = item.matchPaths
                ? item.matchPaths.includes(pathname)
                : pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-lg flex items-center space-x-1.5 whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] ${
                    isActive
                      ? 'bg-emerald-900 dark:bg-emerald-800 text-white shadow-xs'
                      : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/60 hover:text-stone-950 dark:hover:text-stone-100'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-200' : 'text-stone-600 dark:text-stone-400'}`}
                  />
                  <span>{item.label}</span>
                  {item.href === '/reports' && canReceiveIssueAlert && pendingIssueCount > 0 && (
                    <span
                      title="มีเรื่องแจ้งปัญหาใหม่รอดำเนินการ"
                      className="ml-0.5 inline-flex h-4 min-w-4 2xl:h-5 2xl:min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white animate-pulse"
                    >
                      {pendingIssueCount}
                    </span>
                  )}
                </Link>
              );
            })}

            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`px-2.5 py-1.5 2xl:px-3 2xl:py-2 rounded-lg flex items-center space-x-1.5 whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                    ['/varieties', '/weather', '/admin', '/profile'].includes(pathname)
                      ? 'bg-emerald-900 dark:bg-emerald-800 text-white shadow-xs'
                      : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/60 hover:text-stone-950 dark:hover:text-stone-100'
                  }`}
                >
                  <MoreHorizontal className="w-4 h-4 shrink-0" />
                  <span>เพิ่มเติม</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {NAV_ITEMS.filter((item) =>
                  ['/varieties', '/weather', '/admin', '/profile'].includes(item.href) &&
                  (item.href !== '/admin' || canAccessInspectionCenter)
                ).map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  const displayLabel =
                    item.href === '/admin' && activeActor.role === 'ADMIN'
                      ? 'ตรวจสอบ/แอดมิน'
                      : item.label;
                  return (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link
                        href={item.href}
                        className={
                          isActive
                            ? 'bg-emerald-900 text-white focus:bg-emerald-900 focus:text-white'
                            : 'text-stone-700'
                        }
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-200' : 'text-stone-600'}`}
                        />
                        <span>{displayLabel}</span>
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          {/* User Profile, Theme Toggle, Guide & Logout */}
          <div className="flex items-center gap-1.5 shrink-0">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="ศูนย์รวมแจ้งเตือน"
                  title="ศูนย์รวมแจ้งเตือน (แปลงนา, หมุดบริการ, ปัญหาใหม่)"
                  className={`relative flex min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] xl:min-h-0 xl:min-w-0 xl:h-9 xl:w-9 justify-center rounded-lg text-xs font-semibold shrink-0 transition items-center border ${
                    totalNotificationCount > 0
                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700'
                      : toastEnabled
                        ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-500 border-stone-200'
                  }`}
                >
                  {toastEnabled ? (
                    <Bell className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                  ) : (
                    <BellOff className="w-4 h-4 shrink-0 text-stone-500" />
                  )}
                  {totalNotificationCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9.5px] font-extrabold text-white shadow-xs">
                      {totalNotificationCount}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-1.5rem))] p-2">
                <div className="px-2 py-1.5 text-xs font-bold text-[var(--ink-primary)] border-b border-[var(--border-hairline)] flex items-center justify-between">
                  <span>ศูนย์แจ้งเตือนและคิวตรวจสอบ</span>
                  {totalNotificationCount > 0 && (
                    <span className="rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 px-2 py-0.5 text-[10px] font-bold">
                      รอตรวจ {totalNotificationCount}
                    </span>
                  )}
                </div>
                <div className="py-1.5 space-y-1 text-xs">
                  {canAccessInspectionCenter ? (
                    <>
                      <DropdownMenuItem
                        onSelect={() => {
                          if (pendingPlots[0]) handleSelectPlot(pendingPlots[0]);
                          router.push('/');
                        }}
                        className="flex items-start justify-between gap-2 rounded-md p-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--ink-primary)]">
                            แปลงนาสร้าง/แก้ไขใหม่รออนุมัติ
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)] truncate">
                            {pendingPlots.length > 0
                              ? `ล่าสุด: ${pendingPlots[0].name}`
                              : 'ไม่มีแปลงรออนุมัติ'}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            pendingPlots.length > 0
                              ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                              : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
                          }`}
                        >
                          {pendingPlots.length}
                        </span>
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onSelect={() => router.push('/admin')}
                        className="flex items-start justify-between gap-2 rounded-md p-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--ink-primary)]">
                            หมุดบริการใหม่/แก้ไขรออนุมัติ
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)] truncate">
                            {pendingPins.length > 0
                              ? `ล่าสุด: ${pendingPins[0].name}`
                              : 'ไม่มีหมุดบริการรออนุมัติ'}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            pendingPins.length > 0
                              ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
                              : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
                          }`}
                        >
                          {pendingPins.length}
                        </span>
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onSelect={() => router.push('/reports')}
                        className="flex items-start justify-between gap-2 rounded-md p-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--ink-primary)]">
                            ปัญหาแปลงนารอดำเนินการ
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)] truncate">
                            {latestPendingIssue
                              ? `ล่าสุด: ${latestPendingIssue.plotName}`
                              : 'ไม่มีปัญหาค้างตรวจ'}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            pendingIssueCount > 0
                              ? 'bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200'
                              : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
                          }`}
                        >
                          {pendingIssueCount}
                        </span>
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <div className="px-2 py-2 text-[11px] text-[var(--ink-muted)]">
                      การสร้างหรือแก้ไขแปลงนา/หมุดบริการของท่านจะส่งเข้าคิวให้สมาชิกกลุ่มและผู้บริหารตรวจสอบอัตโนมัติ
                    </div>
                  )}
                </div>
                <div className="pt-1.5 mt-1 border-t border-[var(--border-hairline)] space-y-1">
                  <DropdownMenuItem asChild>
                    <Link
                      href="/notifications"
                      className="w-full flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    >
                      <span>เปิดหน้าแจ้งเตือนรวม (3 กอง)</span>
                      <span>→</span>
                    </Link>
                  </DropdownMenuItem>
                  <button
                    type="button"
                    onClick={toggleToastEnabled}
                    className="w-full flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)]"
                  >
                    <span>แจ้งเตือนป๊อปอัปมุมจอ</span>
                    <span className={toastEnabled ? 'text-emerald-700 font-bold' : 'text-stone-500'}>
                      {toastEnabled ? 'เปิดอยู่' : 'ปิดอยู่'}
                    </span>
                  </button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={isDarkMode ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
              title={isDarkMode ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
              className="hidden min-h-[44px] min-w-[44px] xl:min-h-0 xl:min-w-0 xl:h-9 xl:w-9 justify-center rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold shrink-0 transition sm:flex items-center border border-stone-200"
            >
              {isDarkMode ? (
                <Sun className="w-4 h-4 shrink-0 text-amber-500" />
              ) : (
                <Moon className="w-4 h-4 shrink-0 text-stone-700" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="คู่มือการใช้งาน"
              title="คู่มือการใช้งาน"
              className="hidden min-h-[44px] min-w-[44px] xl:min-h-0 xl:min-w-0 xl:h-9 xl:w-9 justify-center rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold shrink-0 transition sm:flex items-center border border-stone-200"
            >
              <HelpCircle className="w-4 h-4 shrink-0 text-emerald-800" />
            </button>

            <Link
              href="/profile"
              title={`แก้ไขโปรไฟล์ • ${activeActor.name} (${displayRoleLabel})`}
              className="flex items-center gap-2 pl-2 ml-0.5 border-l border-stone-200 dark:border-stone-700 rounded-lg py-1 pr-2 hover:bg-stone-100 dark:hover:bg-[#1c2620] transition"
            >
              {activeActor.avatarUrl ? (
                <img
                  src={activeActor.avatarUrl}
                  alt={activeActor.name}
                  className="w-8 h-8 rounded-full object-cover border border-emerald-300 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 flex items-center justify-center font-bold text-xs shrink-0">
                  {actorInitials}
                </div>
              )}
              <div className="hidden md:block text-left">
                <span className="block text-xs font-bold text-stone-900 leading-tight max-w-[140px] truncate">
                  {activeActor.name}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold block max-w-[140px] truncate">
                  {displayRoleLabel}
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="ออกจากระบบ / สลับบัญชี"
              title="ออกจากระบบ / สลับบัญชี"
              className="min-h-[44px] min-w-[44px] xl:min-h-0 xl:min-w-0 xl:h-9 xl:px-2.5 justify-center rounded-lg text-stone-600 hover:text-rose-700 hover:bg-rose-50 transition border border-stone-200 inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">สลับบัญชี</span>
            </button>
          </div>
        </div>

      </header>

      {/* ======================================================== */}
      {/* MAIN CONTENT (max-w-7xl ตรงตามแบบต้นฉบับ)                */}
      {/* ======================================================== */}
      <main
        data-page-kind={isMapSurface ? 'map' : 'content'}
        className={`flex-1 ${isMapSurface ? 'max-w-7xl' : 'max-w-screen-2xl'} mx-auto px-4 sm:px-6 lg:px-8 ${isMapSurface ? 'pt-4 sm:pt-5 space-y-4' : 'py-2 xl:py-3 space-y-2 xl:space-y-3'} pb-24 xl:pb-8 w-full`}
      >
        {/* Quick Role Switcher & Permission Status Bar (แถบทดสอบสิทธิ์แบบกะทัดรัด) */}
        <details className="hidden xl:block rounded-lg border border-stone-200/80 bg-stone-100/80 px-3 py-1 text-[11px] print:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-stone-700 font-semibold">
            <Shield className="h-3 w-3 text-emerald-800" />
            <span>จำลองสิทธิ์: {displayRoleLabel}</span>
            <span className="ml-auto text-stone-700">
              {activeActor.role === 'FARMER'
                ? hasEditPermission
                  ? 'แก้ไขแปลงของตนเองได้'
                  : 'ดูข้อมูลและแจ้งปัญหาได้'
                : hasEditPermission
                ? 'แก้ไขแปลงและอนุมัติได้'
                : 'ดูข้อมูลตามสิทธิ์'}
            </span>
          </summary>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/80 pt-1.5 mt-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="hidden md:flex text-stone-700 font-semibold items-center gap-1 mr-1">
              <Shield className="w-3 h-3 text-emerald-800" />
              <span>จำลองสิทธิ์:</span>
            </span>
            {availableSessions.slice(0, 5).map((session) => {
              const isCurrent = session.userId === activeActor.userId;
              const btnLabel =
                session.role === 'PRESIDENT'
                  ? 'ประธาน / รองประธาน (อานุก)'
                  : session.role === 'VICE_PRESIDENT'
                  ? 'ประธาน / รองประธาน (วัชรา)'
                  : session.role === 'MEMBER'
                  ? 'สมาชิกองค์กร'
                  : session.role === 'FARMER'
                  ? 'เกษตรกร'
                  : 'แอดมินระบบ';
              return (
                <button
                  key={session.userId}
                  type="button"
                  onClick={() => switchActor(session)}
                  className={`px-2.5 py-0.5 rounded-md font-semibold transition ${
                    isCurrent
                      ? 'bg-emerald-900 text-white'
                      : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
                  }`}
                >
                  {btnLabel}
                </button>
              );
            })}
          </div>

          <div className="text-[11px] font-medium text-stone-600">
            {activeActor.role === 'ADMIN' ||
            activeActor.role === 'PRESIDENT' ||
            activeActor.role === 'VICE_PRESIDENT' ||
            activeActor.role === 'MEMBER'
              ? `${displayRoleLabel}${
                  hasEditPermission ? ' • แก้ไขแปลงและอนุมัติได้' : ' • ตรวจสอบและอนุมัติได้'
                }`
              : activeActor.role === 'FARMER'
              ? `${displayRoleLabel}${
                  hasEditPermission ? ' • แก้ไขแปลงของตนเองได้' : ' • ดูข้อมูลและแจ้งปัญหาได้'
                }`
              : 'ผู้เข้าชม • อ่านข้อมูลที่เปิดเผยและแจ้งปัญหาได้'}
          </div>
        </div>
        </details>

        {/* แถบแจ้งเตือนเมื่อมีปัญหาใหม่รอดำเนินการ */}
        {showNewIssueAlertBanner && latestPendingIssue && (
          <div
            role="alert"
            className="rounded-lg border border-stone-200 border-l-4 border-l-rose-600 bg-white px-3.5 py-1 xl:py-0 flex flex-wrap items-center justify-between gap-2 xl:gap-3 text-xs print:hidden"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <div className="min-w-0 flex flex-wrap items-baseline gap-x-2">
                <span className="hidden font-bold text-stone-900 xl:inline">
                  ปัญหาใหม่รอดำเนินการ {pendingIssueCount} รายการ
                </span>
                <span className="font-bold text-stone-900 xl:hidden">
                  มีปัญหาใหม่ {pendingIssueCount} รายการ
                </span>
                <span className="hidden text-stone-600 truncate xl:inline">
                  {latestPendingIssue.issueType} • {latestPendingIssue.plotName} (ผู้แจ้ง: {latestPendingIssue.ownerName})
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/reports"
                className="inline-flex min-h-11 items-center rounded-md bg-rose-700 px-3 font-bold text-white hover:bg-rose-800 transition"
              >
                <span className="xl:hidden">ดู</span>
                <span className="hidden xl:inline">ดูเรื่องแจ้งปัญหา</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDismissedAlertCount(pendingIssueCount);
                  try {
                    window.sessionStorage.setItem('thunglom_dismissed_issue_alert_count', String(pendingIssueCount));
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex min-h-11 items-center rounded-md border border-stone-200 bg-stone-50 px-3 font-semibold text-stone-700 hover:bg-stone-100 transition"
                aria-label="ซ่อนแจ้งเตือนปัญหาใหม่"
              >
                ซ่อน
              </button>
            </div>
          </div>
        )}

        {isMapSurface ? children : <div className="app-content">{children}</div>}
      </main>

      {/* โมดอลคู่มือการใช้งานระบบ */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/55 p-4 print:hidden"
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

      {/* Toast Notification (Sonner) */}
      <Toaster position="bottom-right" offset={{ bottom: 88, right: 24 }} mobileOffset={{ bottom: 80, right: 16, left: 16 }} richColors closeButton />

      {/* เมนูลอย "เพิ่มเติม" สำหรับมือถือ */}
      {mobileMoreOpen && (
        <div
          onClick={() => setMobileMoreOpen(false)}
        className="xl:hidden fixed inset-0 z-[1040] bg-black/40 backdrop-blur-xs print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-16 right-3 left-3 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-3 shadow-2xl space-y-1.5"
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
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {NAV_ITEMS.filter((item) =>
                ['/board', '/varieties', '/weather', '/admin'].includes(item.href) &&
                (item.href !== '/admin' || canAccessInspectionCenter)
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
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button type="button" onClick={toggleToastEnabled} aria-pressed={toastEnabled} className="min-h-11 rounded-xl border border-stone-200 bg-stone-50 px-2 text-xs font-bold text-stone-800">
                {toastEnabled ? 'ปิดแจ้งเตือน' : 'เปิดแจ้งเตือน'}
              </button>
              <button type="button" onClick={toggleDarkMode} className="min-h-11 rounded-xl border border-stone-200 bg-stone-50 px-2 text-xs font-bold text-stone-800">
                {isDarkMode ? 'โหมดสว่าง' : 'โหมดมืด'}
              </button>
              <button type="button" onClick={() => { setGuideOpen(true); setMobileMoreOpen(false); }} className="min-h-11 rounded-xl border border-stone-200 bg-stone-50 px-2 text-xs font-bold text-stone-800">
                คู่มือ
              </button>
            </div>
            {availableSessions.length > 0 && (
              <details className="mt-2 rounded-xl border border-stone-200 bg-white">
                <summary className="cursor-pointer rounded-xl px-3 py-2.5 text-xs font-bold text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800">
                  สลับบัญชีทดสอบ · {displayRoleLabel}
                </summary>
                <div className="grid grid-cols-2 gap-1.5 border-t border-stone-100 p-2">
                  {availableSessions.slice(0, 5).map((session) => {
                    const isCurrent = session.userId === activeActor.userId;
                    const label = session.role === 'PRESIDENT'
                      ? 'ประธาน / รองฯ (1)'
                      : session.role === 'VICE_PRESIDENT'
                      ? 'ประธาน / รองฯ (2)'
                      : session.role === 'MEMBER'
                      ? 'สมาชิกองค์กร'
                      : session.role === 'FARMER'
                      ? 'เกษตรกร'
                      : 'แอดมินระบบ';
                    return (
                      <button
                        key={session.userId}
                        type="button"
                        onClick={() => {
                          switchActor(session);
                          setMobileMoreOpen(false);
                        }}
                        aria-pressed={isCurrent}
                        className={`min-h-10 rounded-lg px-2.5 py-2 text-left text-xs font-semibold ${
                          isCurrent
                            ? 'bg-emerald-900 text-white'
                            : 'bg-stone-50 text-stone-800 hover:bg-stone-100'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </details>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (กดด้วยนิ้วโป้งง่ายบนมือถือ < md) */}
      <nav
        aria-label="แถบเมนูหลักบนมือถือ"
        className="xl:hidden fixed bottom-0 inset-x-0 z-[1050] border-t border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-[#121714]/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(0,0,0,0.06)] print:hidden transition-colors pb-[max(0.25rem,env(safe-area-inset-bottom))]"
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
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-all duration-150 active:scale-[0.95] ${
                  isActive
                    ? 'text-emerald-800 dark:text-emerald-400'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                <div
                  className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-all duration-200 ${
                    isActive ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.href === '/reports' && canReceiveIssueAlert && pendingIssueCount > 0 && (
                    <span className="absolute -top-0.5 right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white animate-pulse">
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
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-all duration-150 active:scale-[0.95] ${
              mobileMoreOpen || ['/varieties', '/weather', '/admin'].includes(pathname)
                ? 'text-emerald-800 dark:text-emerald-400'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
            }`}
          >
            <div
              className={`flex h-7 w-12 items-center justify-center rounded-full transition-all duration-200 ${
                mobileMoreOpen || ['/varieties', '/weather', '/admin'].includes(pathname)
                  ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200'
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
