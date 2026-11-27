"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Layers,
  MapPin,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sprout,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { Input } from '../../components/ui/form-controls';
import { useThungLom } from '../../context/ThungLomContext';
import {
  API_BASE_URL,
  FarmPlot,
  HISTORY_VISIBILITY_META,
  PIN_APPROVAL_STATUS_LABEL,
  PinApprovalStatus,
  UserRole,
  buildActorHeaders,
  canApproveRiceVarietyRequest,
  canApproveServicePins,
  canDeleteServicePin,
  canEscalateIssue,
  canManagePlot,
  canPublishRiceVariety,
  canReviewIssueAsMember,
  canUpdateIssueStatus,
  normalizeIssueWorkflowStage,
  normalizeVisibilityMode,
} from '../../types/thunglom';

type AdminTab = 'PLOTS_AUDIT' | 'REPORTS_AUDIT' | 'PINS_AUDIT' | 'VARIETY_SYSTEM' | 'USERS_AUDIT';
type ReportCategoryFilter = 'ALL' | 'LOG' | 'POST' | 'PIN' | 'ISSUE';

interface AdminUserAccount {
  user_id: string;
  member_id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  role_label: string;
  avatar_url: string;
  pending_name: string;
  pending_avatar_url: string;
  profile_approval_status: 'APPROVED' | 'PENDING' | 'REJECTED';
  profile_approved_by: string;
}

const ROLE_DEFAULT_LABELS: Record<UserRole, string> = {
  FARMER: 'เกษตรกรเครือข่าย',
  MEMBER: 'สมาชิกองค์กร',
  VICE_PRESIDENT: 'รองประธานกลุ่มเมล็ดพันธุ์ข้าว',
  PRESIDENT: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
  ADMIN: 'แอดมินดูแลระบบ',
};

export default function AdminAuditDashboardPage() {
  const {
    apiClient,
    activeActor,
    plots,
    servicePins,
    issueReports,
    riceVarieties,
    riceVarietyRequests,
    isBackendOnline,
    setStatusBanner,
    handleSelectPlot,
    handleApprovePlot,
    handleSetPlotArchived,
    handleApproveServicePin,
    handleDeleteServicePin,
    handleMemberReviewIssue,
    handleEscalateIssueToPresident,
    handleUpdateIssueStatus,
    handleApproveRiceVarietyRequest,
    handlePublishRiceVariety,
  } = useThungLom();

  const [activeTab, setActiveTab] = useState<AdminTab>('PLOTS_AUDIT');
  const [reportCategory, setReportCategory] = useState<ReportCategoryFilter>('ALL');
  const [plotSearch, setPlotSearch] = useState<string>('');
  const [plotStatusFilter, setPlotStatusFilter] = useState<'ALL' | PinApprovalStatus | 'ARCHIVED'>('ALL');
  const [pinFilter, setPinFilter] = useState<'ALL' | PinApprovalStatus>('ALL');
  const [userSearch, setUserSearch] = useState<string>('');
  const [archivedPlots, setArchivedPlots] = useState<FarmPlot[]>([]);
  const [userAccounts, setUserAccounts] = useState<AdminUserAccount[]>([]);
  const [pendingProfiles, setPendingProfiles] = useState<AdminUserAccount[]>([]);
  const [isRefreshingAdminData, setIsRefreshingAdminData] = useState<boolean>(false);

  const isAdmin = activeActor.role === 'ADMIN';
  const isExecutiveOrAdmin = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role);
  const isStaff = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(activeActor.role);
  const canApprovePins = canApproveServicePins(activeActor);

  const loadAdminBackendData = useCallback(async () => {
    if (!isStaff) return;
    setIsRefreshingAdminData(true);
    try {
      const headers = buildActorHeaders(activeActor);
      const [pendingRes, usersRes, archivedRes] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/v1/profile/pending/list`, { headers }),
        fetch(`${API_BASE_URL}/api/v1/admin/users`, { headers }),
        apiClient.listFarmPlots(undefined, { includeArchived: true, actor: activeActor }),
      ]);

      if (pendingRes.status === 'fulfilled' && pendingRes.value.ok) {
        const list = await pendingRes.value.json();
        if (Array.isArray(list)) setPendingProfiles(list);
      }

      if (usersRes.status === 'fulfilled' && usersRes.value.ok) {
        const list = await usersRes.value.json();
        if (Array.isArray(list)) setUserAccounts(list);
      }

      if (
        archivedRes.status === 'fulfilled' &&
        archivedRes.value.ok &&
        archivedRes.value.data
      ) {
        setArchivedPlots(archivedRes.value.data.filter((item) => Boolean(item.archived)));
      }
    } catch {
      // keep existing offline state
    } finally {
      setIsRefreshingAdminData(false);
    }
  }, [activeActor, apiClient, isStaff]);

  useEffect(() => {
    void loadAdminBackendData();
  }, [loadAdminBackendData]);

  const handleProfileApprovalDecision = async (
    userId: string,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/profile/${encodeURIComponent(userId)}/approval`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify({ decision }),
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setStatusBanner(err.detail || `อนุมัติโปรไฟล์ไม่สำเร็จ (HTTP ${res.status})`);
        return;
      }
      const updated = (await res.json()) as AdminUserAccount;
      setPendingProfiles((prev) => prev.filter((p) => p.user_id !== userId));
      setUserAccounts((prev) =>
        prev.map((u) => (u.user_id === userId ? { ...u, ...updated } : u))
      );
      setStatusBanner(
        decision === 'APPROVED'
          ? `อนุมัติการแก้ไขโปรไฟล์ของ "${updated.name}" เรียบร้อยแล้ว`
          : `ปฏิเสธคำขอแก้ไขโปรไฟล์ของ "${updated.name}" แล้ว`
      );
    } catch {
      setStatusBanner('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกผลการอนุมัติโปรไฟล์ได้');
    }
  };

  const handleChangeUserRole = async (userId: string, nextRole: UserRole) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(userId)}/role`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify({
            role: nextRole,
            role_label: ROLE_DEFAULT_LABELS[nextRole],
          }),
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setStatusBanner(err.detail || `ปรับสิทธิ์ผู้ใช้ไม่สำเร็จ (HTTP ${res.status})`);
        return;
      }
      const updated = (await res.json()) as AdminUserAccount;
      setUserAccounts((prev) =>
        prev.map((u) => (u.user_id === userId ? { ...u, ...updated } : u))
      );
      setStatusBanner(`ปรับระดับสิทธิ์ของ "${updated.name}" เป็น "${updated.role_label}" แล้ว`);
    } catch {
      setStatusBanner('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อปรับระดับสิทธิ์ผู้ใช้ได้');
    }
  };

  const handleAdminArchiveToggle = async (plot: FarmPlot, nextArchived: boolean) => {
    const updated = await handleSetPlotArchived(plot.id, nextArchived);
    if (!updated) return;
    if (nextArchived) {
      setArchivedPlots((prev) => [
        ...prev.filter((item) => item.id !== plot.id),
        { ...updated, archived: true },
      ]);
    } else {
      setArchivedPlots((prev) => prev.filter((item) => item.id !== plot.id));
    }
  };

  const handleFastTrackCloseIssue = async (issueId: string) => {
    const target = issueReports.find((i) => i.id === issueId);
    if (!target) return;
    if (!target.memberReviewed && canReviewIssueAsMember(activeActor)) {
      await handleMemberReviewIssue(issueId, {
        escalationMode: 'AUTO',
        note: 'แอดมิน/ผู้บริหารตรวจสอบและรับเรื่องด่วนผ่านแดชบอร์ด',
      });
    } else if (!target.escalatedToPresident && canEscalateIssue(activeActor)) {
      await handleEscalateIssueToPresident(issueId, {
        forwardToExecutives: true,
        escalationMode: 'AUTO',
      });
    }
    await handleUpdateIssueStatus(
      issueId,
      'แก้ไขแล้ว',
      'ตรวจสอบโดยแอดมิน/ผู้บริหารและดำเนินการปิดรายการเรียบร้อยแล้ว'
    );
  };

  const varietyNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    riceVarieties.forEach((v) => {
      map[v.code.toUpperCase()] = v.nameTh;
    });
    return map;
  }, [riceVarieties]);

  // จำแนกรายงานออกเป็นหมวด: บันทึก, กระทู้, หมุด, ปัญหาแปลงนา
  const categorizedReports = useMemo(() => {
    return issueReports.map((item) => {
      let sourceKind: Exclude<ReportCategoryFilter, 'ALL'> = 'ISSUE';
      let sourceLabel = 'ปัญหาแปลงนา / คำร้อง';
      if (item.issueType.includes('บันทึก')) {
        sourceKind = 'LOG';
        sourceLabel = 'รีพอตบันทึกการทำนา';
      } else if (item.issueType.includes('กระทู้')) {
        sourceKind = 'POST';
        sourceLabel = 'รีพอตกระทู้ชุมชน';
      } else if (item.issueType.includes('หมุด')) {
        sourceKind = 'PIN';
        sourceLabel = 'รีพอตหมุดบริการ';
      }
      return { item, sourceKind, sourceLabel };
    });
  }, [issueReports]);

  const filteredReports = useMemo(() => {
    if (reportCategory === 'ALL') return categorizedReports;
    return categorizedReports.filter((r) => r.sourceKind === reportCategory);
  }, [categorizedReports, reportCategory]);

  const combinedPlotsForAudit = useMemo(() => {
    if (plotStatusFilter === 'ARCHIVED') {
      return archivedPlots;
    }
    const base = plots.filter((p) => {
      if (plotStatusFilter === 'ALL') return true;
      const status = p.approvalStatus ?? 'APPROVED';
      return status === plotStatusFilter;
    });
    const q = plotSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((p) => {
      const variety = varietyNameMap[p.riceVariety.toUpperCase()] ?? p.riceVariety;
      return `${p.name} ${p.ownerName} ${p.memberId} ${variety}`.toLowerCase().includes(q);
    });
  }, [archivedPlots, plotSearch, plotStatusFilter, plots, varietyNameMap]);

  const filteredPins = useMemo(() => {
    if (pinFilter === 'ALL') return servicePins;
    return servicePins.filter((pin) => pin.approvalStatus === pinFilter);
  }, [pinFilter, servicePins]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return userAccounts;
    return userAccounts.filter((u) =>
      `${u.name} ${u.member_id} ${u.email} ${u.phone} ${u.role_label}`.toLowerCase().includes(q)
    );
  }, [userAccounts, userSearch]);

  const dashboardMetrics = useMemo(() => {
    let totalWah = 0;
    plots.forEach((p) => {
      totalWah += p.rai * 400 + p.ngan * 100 + p.wah;
    });
    const totalRai = Math.floor(totalWah / 400);
    const totalNgan = Math.floor((totalWah % 400) / 100);
    const pendingPlots = plots.filter((p) => p.approvalStatus === 'PENDING').length;
    const pendingPins = servicePins.filter((p) => p.approvalStatus === 'PENDING').length;
    const readyVarieties = riceVarietyRequests.filter(
      (r) =>
        r.presidentApproved &&
        r.vicePresidentApproved &&
        !r.adminPublished &&
        r.status !== 'REJECTED'
    ).length;
    const pendingVarieties = riceVarietyRequests.filter(
      (r) => r.status === 'PENDING_APPROVAL'
    ).length;
    const unresolvedIssues = issueReports.filter((i) => i.status !== 'แก้ไขแล้ว').length;
    const contentReportsCount = categorizedReports.filter((r) => r.sourceKind !== 'ISSUE').length;

    return {
      totalPlots: plots.length,
      pendingPlots,
      archivedCount: archivedPlots.length,
      areaText: `${totalRai} ไร่ ${totalNgan} งาน`,
      pendingPins,
      totalPins: servicePins.length,
      readyVarieties,
      pendingVarieties,
      contentReportsCount,
      unresolvedIssues,
      totalIssues: issueReports.length,
      totalUsers: userAccounts.length,
      pendingProfilesCount: pendingProfiles.length,
    };
  }, [
    archivedPlots.length,
    categorizedReports,
    issueReports,
    pendingProfiles.length,
    plots,
    riceVarietyRequests,
    servicePins,
    userAccounts.length,
  ]);

  if (!isStaff) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-2xs space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-800">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-lg font-bold text-stone-950">
            หน้าศูนย์ตรวจสอบสงวนสิทธิ์สำหรับสมาชิกกลุ่มขึ้นไป
          </h1>
          <p className="text-sm text-stone-600">
            บัญชีเกษตรกรมีหน้าที่ดูข้อมูลแผนที่ แก้ไขแปลงนาของตนเอง และแจ้งปัญหาหรือรายงานข้อมูลเท่านั้น
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              href="/"
              className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900"
            >
              กลับหน้าแผนที่
            </Link>
            <Link
              href="/reports"
              className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
            >
              ไปหน้าแจ้งปัญหา / รีพอต
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-5">
        {/* ส่วนหัวแดชบอร์ดแอดมินและศูนย์ตรวจสอบข้อมูล */}
        <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 block">
                ศูนย์ตรวจสอบข้อมูลและแดชบอร์ดผู้ดูแลระบบ
              </span>
              <h1 className="mt-1 font-heading text-xl sm:text-2xl font-bold text-stone-950">
                แดชบอร์ดแอดมิน — จัดการแปลงนา รีพอต หมุดบริการ พันธุ์ข้าว และสมาชิก
              </h1>
              <p className="mt-1 text-sm text-stone-600">
                ตรวจสอบและอนุมัติข้อมูลได้จากหน้าเดียว ทั้งแปลงนาที่แก้ไข, เรื่องร้องเรียน 5 ขั้นตอน, หมุดบริการหมู่บ้าน, คิวพันธุ์ข้าว และสิทธิ์บัญชีผู้ใช้
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              <button
                type="button"
                onClick={() => void loadAdminBackendData()}
                disabled={isRefreshingAdminData}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingAdminData ? 'animate-spin' : ''}`} />
                <span>รีเฟรชข้อมูล</span>
              </button>
              <span
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                  isBackendOnline
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                ฐานข้อมูล: {isBackendOnline ? 'ออนไลน์ (SQLite)' : 'โหมดออฟไลน์'}
              </span>
              <span className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-bold text-white">
                {activeActor.name} ({activeActor.roleLabel})
              </span>
            </div>
          </div>

          {!isAdmin && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-700 shrink-0" />
              <span>
                ท่านกำลังใช้งานในสิทธิ์ <strong>{activeActor.roleLabel}</strong> — สามารถตรวจสอบแปลงนา ยืนยันหมุดบริการ และร่วมอนุมัติตามบทบาทได้ (การเผยแพร่พันธุ์ข้าวขั้นสุดท้ายและตั้งสิทธิ์แอดมินสงวนไว้สำหรับแอดมินระบบ)
              </span>
            </div>
          )}

          {/* การ์ดสถิติสำหรับแอดมิน */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => setActiveTab('PLOTS_AUDIT')}
              className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-left transition hover:border-emerald-400"
            >
              <div className="text-xs font-bold text-emerald-900">แปลงนาในระบบ</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-emerald-950">
                {dashboardMetrics.totalPlots} แปลง
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-800">
                {dashboardMetrics.areaText} • รอตรวจ {dashboardMetrics.pendingPlots} • คลัง {dashboardMetrics.archivedCount}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('REPORTS_AUDIT')}
              className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-left transition hover:border-amber-400"
            >
              <div className="text-xs font-bold text-amber-900">คำร้อง & รีพอตคงค้าง</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-amber-950">
                {dashboardMetrics.unresolvedIssues} รายการ
              </div>
              <div className="mt-0.5 text-[11px] text-amber-800">
                รีพอตเนื้อหา {dashboardMetrics.contentReportsCount} • ทั้งหมด {dashboardMetrics.totalIssues}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('PINS_AUDIT')}
              className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-left transition hover:border-rose-400"
            >
              <div className="text-xs font-bold text-rose-900">หมุดบริการรอตรวจสอบ</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-rose-950">
                {dashboardMetrics.pendingPins} หมุด
              </div>
              <div className="mt-0.5 text-[11px] text-rose-800">
                จากหมุดบริการทั้งหมด {dashboardMetrics.totalPins} หมุด
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('VARIETY_SYSTEM')}
              className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-left transition hover:border-blue-400"
            >
              <div className="text-xs font-bold text-blue-900">คิวพันธุ์ข้าวใหม่</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-blue-950">
                {dashboardMetrics.readyVarieties} พร้อมเพิ่ม
              </div>
              <div className="mt-0.5 text-[11px] text-blue-800">
                รอประธาน/รองอนุมัติคู่ {dashboardMetrics.pendingVarieties} รายการ
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('USERS_AUDIT')}
              className="col-span-2 lg:col-span-1 rounded-xl border border-stone-300 bg-stone-100/80 p-3.5 text-left transition hover:border-stone-400"
            >
              <div className="text-xs font-bold text-stone-800">บัญชีสมาชิก & โปรไฟล์</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-stone-950">
                {dashboardMetrics.totalUsers || 5} บัญชี
              </div>
              <div className="mt-0.5 text-[11px] text-stone-700">
                คำขอแก้ชื่อ/รูปโปรไฟล์ {dashboardMetrics.pendingProfilesCount} รายการ
              </div>
            </button>
          </div>

          {/* แท็บสลับหมวดตรวจสอบ */}
          <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('PLOTS_AUDIT')}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'PLOTS_AUDIT'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>แปลงนา & คลังแฟ้ม ({plots.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('REPORTS_AUDIT')}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'REPORTS_AUDIT'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
              <span>รีพอต & คำร้อง ({dashboardMetrics.unresolvedIssues})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PINS_AUDIT')}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'PINS_AUDIT'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <MapPin className="h-4 w-4" />
              <span>หมุดบริการ ({dashboardMetrics.pendingPins} รอตรวจ)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('VARIETY_SYSTEM')}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'VARIETY_SYSTEM'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <Sprout className="h-4 w-4" />
              <span>คิวพันธุ์ข้าว ({riceVarietyRequests.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('USERS_AUDIT')}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'USERS_AUDIT'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>จัดการสมาชิก & โปรไฟล์ ({pendingProfiles.length} รออนุมัติ)</span>
            </button>
          </div>
        </section>

        {/* คิวอนุมัติการแก้ไขชื่อและรูปโปรไฟล์ (แสดงเตือนด้านบนทุกแท็บเมื่อมีรายการค้าง) */}
        {pendingProfiles.length > 0 && (
          <section className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 sm:p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-heading text-sm text-amber-950">
                คำขอแก้ไขชื่อและรูปโปรไฟล์รอตรวจสอบยืนยัน ({pendingProfiles.length} รายการ)
              </strong>
              <span className="font-semibold text-amber-900">
                สมาชิกกลุ่ม ประธาน รองประธาน และแอดมินสามารถอนุมัติได้
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingProfiles.map((prof) => (
                <div
                  key={prof.user_id}
                  className="rounded-lg border border-amber-200 bg-white p-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    {prof.pending_avatar_url || prof.avatar_url ? (
                      <img
                        src={prof.pending_avatar_url || prof.avatar_url}
                        alt={prof.pending_name || prof.name}
                        className="h-11 w-11 rounded-full object-cover border border-emerald-400"
                      />
                    ) : (
                      <div className="h-11 w-11 rounded-full bg-emerald-100 text-emerald-900 flex items-center justify-center font-bold">
                        {(prof.pending_name || prof.name).slice(0, 2)}
                      </div>
                    )}
                    <div>
                      <div className="font-bold text-stone-950">
                        ชื่อใหม่: {prof.pending_name || prof.name}
                      </div>
                      <div className="text-[11px] text-stone-600">
                        เดิม: {prof.name} • {prof.role_label} ({prof.member_id})
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleProfileApprovalDecision(prof.user_id, 'APPROVED')}
                      className="rounded-md bg-emerald-800 px-3 py-1.5 font-bold text-white hover:bg-emerald-900"
                    >
                      อนุมัติโปรไฟล์
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleProfileApprovalDecision(prof.user_id, 'REJECTED')}
                      className="rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                    >
                      ไม่อนุมัติ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* แท็บ 1: ตรวจสอบแปลงนา (เพิ่มแปลง / แก้ไขขนาด / ระดับสิทธิ์ / คลังแฟ้ม) */}
        {activeTab === 'PLOTS_AUDIT' && (
          <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  รายการตรวจสอบการเพิ่มและแก้ไขแปลงนาทั้งหมด
                </h2>
                <p className="text-xs text-stone-600">
                  ค้นหาแปลง ตรวจสอบสถานะการอนุมัติ และจัดการเก็บหรือกู้คืนแฟ้มแปลงนาในคลัง
                </p>
              </div>
              <Link
                href="/"
                className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
              >
                ไปหน้าแผนที่เพื่อแก้ไขแปลงนา
              </Link>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <label className="relative block flex-1 max-w-md">
                <span className="sr-only">ค้นหาแปลงนา</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
                <Input
                  type="search"
                  value={plotSearch}
                  onChange={(e) => setPlotSearch(e.target.value)}
                  placeholder="ค้นหาชื่อแปลง เจ้าของ รหัสสมาชิก หรือพันธุ์ข้าว..."
                  className="w-full bg-stone-50 pl-9 pr-3 text-xs"
                />
              </label>
              <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                {(
                  [
                    ['ALL', `แปลงปกติ (${plots.length})`],
                    ['PENDING', `รอตรวจสอบ (${dashboardMetrics.pendingPlots})`],
                    ['APPROVED', 'อนุมัติแล้ว'],
                    ['REJECTED', 'ไม่ผ่าน'],
                    ['ARCHIVED', `คลังแฟ้มที่เก็บ (${archivedPlots.length})`],
                  ] as const
                ).map(([status, label]) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setPlotStatusFilter(status)}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      plotStatusFilter === status
                        ? 'bg-emerald-900 text-white'
                        : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-stone-100 text-stone-700 font-bold">
                  <tr>
                    <th className="px-3.5 py-3">ชื่อแปลงนา</th>
                    <th className="px-3.5 py-3">เจ้าของแปลง</th>
                    <th className="px-3.5 py-3">พันธุ์ข้าว</th>
                    <th className="px-3.5 py-3">ขนาดพื้นที่ (ไร่-งาน-วา)</th>
                    <th className="px-3.5 py-3">จำนวนหมุด / ล็อกกรอบ</th>
                    <th className="px-3.5 py-3">สิทธิ์การแชร์ & สถานะ</th>
                    <th className="px-3.5 py-3 text-right">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 bg-white">
                  {combinedPlotsForAudit.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                        ไม่พบรายการแปลงนาในหมวดที่เลือก
                      </td>
                    </tr>
                  ) : (
                    combinedPlotsForAudit.map((plot) => {
                      const visMode = normalizeVisibilityMode(
                        plot.visibilityMode ?? plot.historyVisibility
                      );
                      const visLabel = HISTORY_VISIBILITY_META[visMode].shortLabel;
                      const varietyLabel =
                        varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety;
                      const canManageThisPlot = canManagePlot(activeActor, plot);
                      return (
                        <tr key={plot.id} className="hover:bg-stone-50">
                          <td className="px-3.5 py-3">
                            <div className="flex items-center gap-2 font-bold text-stone-950">
                              <span
                                className="inline-block h-3 w-3 rounded-full shrink-0"
                                style={{ backgroundColor: plot.color }}
                              />
                              <span>{plot.name}</span>
                            </div>
                            {plot.pendingEditReason && (
                              <div className="mt-0.5 text-[11px] font-semibold text-amber-800">
                                ล่าสุด: {plot.pendingEditReason}
                              </div>
                            )}
                            {plot.manualSizeNote && (
                              <div className="mt-0.5 text-[11px] text-stone-500">
                                หมายเหตุ: {plot.manualSizeNote}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3 font-semibold text-stone-800">
                            <div>{plot.ownerName}</div>
                            <div className="text-[11px] text-stone-500">{plot.memberId}</div>
                          </td>
                          <td className="px-3.5 py-3 font-semibold text-emerald-900">
                            {varietyLabel}
                          </td>
                          <td className="px-3.5 py-3 font-bold text-stone-900">
                            {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.
                          </td>
                          <td className="px-3.5 py-3">
                            <div>{plot.points.length} จุด</div>
                            <div className="text-[11px] text-stone-500">
                              {plot.lockFrameOnManualSize ? 'ล็อกกรอบหมุด' : 'คำนวณตามหมุด'}
                            </div>
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="flex flex-col gap-1 items-start">
                              <span className="rounded-md border border-stone-300 bg-stone-50 px-2 py-0.5 font-bold text-stone-800">
                                {visLabel} ({visMode})
                              </span>
                              {plot.archived ? (
                                <span className="rounded-md border border-stone-400 bg-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-800">
                                  อยู่ในคลังแฟ้ม
                                </span>
                              ) : (
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                                    plot.approvalStatus === 'PENDING'
                                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                                      : plot.approvalStatus === 'REJECTED'
                                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                                      : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                  }`}
                                >
                                  {plot.approvalStatus === 'PENDING'
                                    ? 'รอตรวจสอบอนุมัติ'
                                    : plot.approvalStatus === 'REJECTED'
                                    ? 'ไม่ผ่านการอนุมัติ'
                                    : 'อนุมัติแล้ว'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {!plot.archived && plot.approvalStatus !== 'APPROVED' && canApprovePins && (
                                <button
                                  type="button"
                                  onClick={() => handleApprovePlot(plot.id, 'APPROVED')}
                                  className="rounded-lg bg-emerald-700 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-800"
                                >
                                  อนุมัติ
                                </button>
                              )}
                              {!plot.archived && plot.approvalStatus === 'PENDING' && canApprovePins && (
                                <button
                                  type="button"
                                  onClick={() => handleApprovePlot(plot.id, 'REJECTED')}
                                  className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  ไม่อนุมัติ
                                </button>
                              )}
                              {canManageThisPlot && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleAdminArchiveToggle(plot, !plot.archived)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-bold text-stone-700 hover:bg-stone-100"
                                >
                                  {plot.archived ? (
                                    <>
                                      <ArchiveRestore className="h-3.5 w-3.5 text-emerald-800" />
                                      <span>กู้คืนแฟ้ม</span>
                                    </>
                                  ) : (
                                    <>
                                      <Archive className="h-3.5 w-3.5 text-stone-600" />
                                      <span>เก็บเข้าคลัง</span>
                                    </>
                                  )}
                                </button>
                              )}
                              {!plot.archived && (
                                <>
                                  <Link
                                    href={`/?plotId=${plot.id}`}
                                    onClick={() => handleSelectPlot(plot)}
                                    className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 font-bold text-emerald-900 hover:bg-emerald-100"
                                  >
                                    ดูบนแผนที่
                                  </Link>
                                  <Link
                                    href={`/checklists?plotId=${plot.id}`}
                                    onClick={() => handleSelectPlot(plot)}
                                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-bold text-stone-800 hover:bg-stone-100"
                                  >
                                    ดูบันทึก
                                  </Link>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* แท็บ 2: ตรวจสอบรีพอตในบันทึก ในกระทู้ และหมุดบริการ (พร้อมดำเนินการ 5 ขั้นตอนได้ทันที) */}
        {activeTab === 'REPORTS_AUDIT' && (
          <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  ศูนย์ตรวจสอบรายการรีพอตจากบันทึกการทำนา กระทู้ชุมชน หมุดบริการ และคำร้อง
                </h2>
                <p className="text-xs text-stone-600">
                  ดำเนินการตรวจรับเบื้องต้น ส่งต่อผู้บริหาร หรือปิดงานแก้ไขได้โดยตรงจากแดชบอร์ด
                </p>
              </div>
              <Link
                href="/reports"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>เปิดหน้าจัดการปัญหาเต็มรูปแบบ</span>
              </Link>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-bold">
              {(
                [
                  ['ALL', `ทั้งหมด (${categorizedReports.length})`],
                  ['LOG', 'รีพอตบันทึกการทำนา'],
                  ['POST', 'รีพอตกระทู้ชุมชน'],
                  ['PIN', 'รีพอตหมุดบริการ'],
                  ['ISSUE', 'ปัญหาแปลงนา / ขอต้นกล้า'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setReportCategory(key)}
                  className={`rounded-lg px-3.5 py-2 transition ${
                    reportCategory === key
                      ? 'bg-emerald-900 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {filteredReports.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-600">
                  ไม่พบรายการรีพอตในหมวดที่เลือก
                </div>
              ) : (
                filteredReports.map(({ item, sourceLabel }) => {
                  const stage = normalizeIssueWorkflowStage(item);
                  const canMemberReview = !item.memberReviewed && canReviewIssueAsMember(activeActor);
                  const canEscalate =
                    item.memberReviewed &&
                    !item.escalatedToPresident &&
                    canEscalateIssue(activeActor);
                  const canCloseDirectly = canUpdateIssueStatus(activeActor, item);

                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-stone-900 px-2.5 py-1 font-bold text-white">
                            {sourceLabel}
                          </span>
                          <span
                            className={`rounded-md border px-2.5 py-1 font-bold ${
                              item.status === 'แก้ไขแล้ว'
                                ? 'border-emerald-300 bg-emerald-100 text-emerald-950'
                                : 'border-amber-300 bg-amber-50 text-amber-950'
                            }`}
                          >
                            {item.status} ({stage})
                          </span>
                          <span className="text-stone-700 font-semibold">
                            ผู้แจ้ง: {item.ownerName} • แปลง: {item.plotName}
                          </span>
                        </div>
                        <span className="font-mono text-stone-500">{item.date}</span>
                      </div>
                      <h3 className="font-heading text-sm font-bold text-stone-950">
                        {item.issueType}
                      </h3>
                      <p className="text-stone-800 leading-relaxed">{item.detail}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-200/70">
                        <span className="text-stone-600">
                          <strong>แนวทาง/สถานะล่าสุด:</strong> {item.solution}
                        </span>
                        {item.status !== 'แก้ไขแล้ว' && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {canMemberReview && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleMemberReviewIssue(item.id, {
                                    escalationMode: 'AUTO',
                                    note: 'ตรวจสอบเบื้องต้นและส่งต่อผู้บริหารจากหน้าแดชบอร์ด',
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-bold text-emerald-900 hover:bg-emerald-100"
                              >
                                <ArrowRight className="h-3.5 w-3.5" />
                                <span>รับเรื่อง & ส่งต่อผู้บริหาร</span>
                              </button>
                            )}
                            {canEscalate && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleEscalateIssueToPresident(item.id, {
                                    forwardToExecutives: true,
                                    escalationMode: 'AUTO',
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 font-bold text-blue-900 hover:bg-blue-100"
                              >
                                <ArrowRight className="h-3.5 w-3.5" />
                                <span>ยืนยันส่งต่อผู้บริหาร</span>
                              </button>
                            )}
                            {(canCloseDirectly || isExecutiveOrAdmin) && (
                              <button
                                type="button"
                                onClick={() => void handleFastTrackCloseIssue(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>ดำเนินการเสร็จสิ้น (ปิดรายการ)</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* แท็บ 3: ตรวจสอบหมุดบริการหมู่บ้าน */}
        {activeTab === 'PINS_AUDIT' && (
          <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  ตรวจสอบหมุดบริการหมู่บ้าน (ยืนยัน / ไม่ผ่าน / ลบหมุด)
                </h2>
                <p className="text-xs text-stone-600">
                  แสดงข้อมูลผู้ปักหมุดและผู้ให้บริการครบถ้วน สมาชิกกลุ่ม ประธาน รองประธาน และแอดมินสามารถยืนยันหรือลบหมุดได้
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                {(
                  [
                    ['ALL', `ทั้งหมด (${servicePins.length})`],
                    ['PENDING', `รอตรวจสอบ (${dashboardMetrics.pendingPins})`],
                    ['APPROVED', 'ยืนยันแล้ว'],
                    ['REJECTED', 'ไม่ผ่าน'],
                  ] as const
                ).map(([status, label]) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setPinFilter(status)}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      pinFilter === status
                        ? 'bg-emerald-900 text-white'
                        : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredPins.map((pin) => (
                <article
                  key={pin.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900">{pin.categoryLabel}</span>
                    <span
                      className={`rounded-md border px-2 py-0.5 font-bold ${
                        pin.approvalStatus === 'APPROVED'
                          ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                          : pin.approvalStatus === 'PENDING'
                          ? 'border-amber-300 bg-amber-100 text-amber-900'
                          : 'border-rose-300 bg-rose-100 text-rose-900'
                      }`}
                    >
                      {PIN_APPROVAL_STATUS_LABEL[pin.approvalStatus]}
                    </span>
                  </div>
                  <h3 className="font-heading text-sm font-bold text-stone-950">{pin.name}</h3>
                  <div className="text-stone-700 space-y-0.5">
                    <div>
                      <strong>ผู้ให้บริการ:</strong> {pin.ownerName} • โทร {pin.phone} • อัตราค่าบริการ{' '}
                      {pin.priceRate}
                    </div>
                    <div>
                      <strong>ผู้ปักหมุด:</strong> {pin.createdBy || pin.ownerName} • พิกัด{' '}
                      {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {pin.approvalStatus !== 'APPROVED' && canApprovePins && (
                      <button
                        type="button"
                        onClick={() => void handleApproveServicePin(pin.id, 'APPROVED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>ยืนยันหมุด</span>
                      </button>
                    )}
                    {pin.approvalStatus === 'PENDING' && canApprovePins && (
                      <button
                        type="button"
                        onClick={() => void handleApproveServicePin(pin.id, 'REJECTED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>ไม่ผ่าน</span>
                      </button>
                    )}
                    {canDeleteServicePin(activeActor, pin) && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteServicePin(pin.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>ลบหมุดนี้</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* แท็บ 4: คิวพันธุ์ข้าวสำหรับผู้บริหารและแอดมิน */}
        {activeTab === 'VARIETY_SYSTEM' && (
          <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  คิวเพิ่มพันธุ์ข้าวเข้าระบบ (อนุมัติคู่โดยประธานและรองประธาน ก่อนแอดมินเผยแพร่)
                </h2>
                <p className="text-xs text-stone-600">
                  ประธานและรองประธานกดอนุมัติส่วนของตนได้ที่นี่ เมื่อครบทั้ง 2 ท่าน แอดมินสามารถกดเพิ่มพันธุ์ข้าวเข้าสู่ระบบได้ทันที
                </p>
              </div>
              <Link
                href="/varieties"
                className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
              >
                เปิดหน้าพันธุ์ข้าวทั้งหมด
              </Link>
            </div>

            <div className="space-y-3">
              {riceVarietyRequests.map((req) => {
                const canPub = canPublishRiceVariety(activeActor, req);
                const canDualApprove =
                  canApproveRiceVarietyRequest(activeActor) &&
                  req.status !== 'PUBLISHED' &&
                  req.status !== 'REJECTED';
                const alreadyApprovedByCurrentRole =
                  (activeActor.role === 'PRESIDENT' && req.presidentApproved) ||
                  (activeActor.role === 'VICE_PRESIDENT' && req.vicePresidentApproved);

                return (
                  <div
                    key={req.id}
                    className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-emerald-900 px-2 py-0.5 font-bold text-white">
                          {req.code}
                        </span>
                        <strong className="text-sm text-stone-950">{req.nameTh}</strong>
                        <span className="text-stone-500">
                          ผู้ขอ: {req.requestedBy} ({req.requestedAt})
                        </span>
                      </div>
                      {req.description && (
                        <p className="text-stone-600">{req.description}</p>
                      )}
                      <div className="text-stone-700 font-semibold">
                        ประธาน:{' '}
                        <span className={req.presidentApproved ? 'text-emerald-800' : 'text-amber-800'}>
                          {req.presidentApproved ? 'อนุมัติแล้ว' : 'รออนุมัติ'}
                        </span>{' '}
                        • รองประธาน:{' '}
                        <span className={req.vicePresidentApproved ? 'text-emerald-800' : 'text-amber-800'}>
                          {req.vicePresidentApproved ? 'อนุมัติแล้ว' : 'รออนุมัติ'}
                        </span>{' '}
                        • สถานะ: <strong>{req.status}</strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canDualApprove && !alreadyApprovedByCurrentRole && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void handleApproveRiceVarietyRequest(req.id, 'APPROVE')
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 font-bold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            <span>
                              อนุมัติในนาม{activeActor.role === 'PRESIDENT' ? 'ประธาน' : 'รองประธาน'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleApproveRiceVarietyRequest(
                                req.id,
                                'REJECT',
                                'ไม่ผ่านเกณฑ์สายพันธุ์เมล็ดพันธุ์ของกลุ่ม'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-4 w-4" />
                            <span>ไม่อนุมัติ</span>
                          </button>
                        </>
                      )}

                      {isAdmin && req.status !== 'PUBLISHED' && req.status !== 'REJECTED' && (
                        <button
                          type="button"
                          disabled={!canPub}
                          onClick={() => void handlePublishRiceVariety(req.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-4 py-2 font-bold text-white hover:bg-blue-900 disabled:opacity-40"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          <span>เพิ่มพันธุ์ข้าวเข้าระบบ</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* แท็บ 5: จัดการบัญชีสมาชิก บทบาท และคำขอโปรไฟล์ */}
        {activeTab === 'USERS_AUDIT' && (
          <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  รายชื่อบัญชีผู้ใช้งานและจัดการระดับสิทธิ์ ({userAccounts.length} บัญชี)
                </h2>
                <p className="text-xs text-stone-600">
                  ตรวจสอบข้อมูลติดต่อ สถานะการอนุมัติโปรไฟล์ และปรับบทบาทสมาชิกในกลุ่มเมล็ดพันธุ์ข้าว
                </p>
              </div>
              <label className="relative block w-full sm:w-72">
                <span className="sr-only">ค้นหาสมาชิก</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
                <Input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ รหัสสมาชิก อีเมล เบอร์โทร..."
                  className="w-full bg-stone-50 pl-9 pr-3 text-xs"
                />
              </label>
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-stone-100 text-stone-700 font-bold">
                  <tr>
                    <th className="px-3.5 py-3">ชื่อ - นามสกุล</th>
                    <th className="px-3.5 py-3">รหัสสมาชิก / บัญชี</th>
                    <th className="px-3.5 py-3">ข้อมูลติดต่อ</th>
                    <th className="px-3.5 py-3">สถานะโปรไฟล์</th>
                    <th className="px-3.5 py-3">บทบาทปัจจุบัน</th>
                    <th className="px-3.5 py-3 text-right">ปรับระดับสิทธิ์</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 bg-white">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                        ไม่พบบัญชีผู้ใช้ที่ตรงกับคำค้นหา
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((user) => (
                      <tr key={user.user_id} className="hover:bg-stone-50">
                        <td className="px-3.5 py-3 font-bold text-stone-950">
                          <div>{user.name}</div>
                          {user.pending_name && (
                            <div className="text-[11px] font-semibold text-amber-800">
                              ขอเปลี่ยนชื่อเป็น: {user.pending_name}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-stone-700">
                          <div>{user.member_id}</div>
                          <div className="text-[11px] text-stone-500">{user.user_id}</div>
                        </td>
                        <td className="px-3.5 py-3 text-stone-700">
                          <div>{user.phone || '-'}</div>
                          <div className="text-[11px] text-stone-500">{user.email || '-'}</div>
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                              user.profile_approval_status === 'PENDING'
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : user.profile_approval_status === 'REJECTED'
                                ? 'border-rose-300 bg-rose-50 text-rose-800'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            }`}
                          >
                            {user.profile_approval_status === 'PENDING'
                              ? 'รออนุมัติโปรไฟล์'
                              : user.profile_approval_status === 'REJECTED'
                              ? 'ไม่ผ่านอนุมัติ'
                              : 'ปกติ'}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 font-bold text-emerald-900">
                          {user.role_label} ({user.role})
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <select
                              aria-label={`ปรับระดับสิทธิ์ของ ${user.name}`}
                              disabled={!isExecutiveOrAdmin || (user.role === 'ADMIN' && !isAdmin)}
                              value={user.role}
                              onChange={(e) =>
                                void handleChangeUserRole(
                                  user.user_id,
                                  e.target.value as UserRole
                                )
                              }
                              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 disabled:opacity-50"
                            >
                              <option value="FARMER">เกษตรกรเครือข่าย (FARMER)</option>
                              <option value="MEMBER">สมาชิกองค์กร (MEMBER)</option>
                              <option value="VICE_PRESIDENT">รองประธานกลุ่ม (VICE_PRESIDENT)</option>
                              <option value="PRESIDENT">ประธานกลุ่ม (PRESIDENT)</option>
                              {(isAdmin || user.role === 'ADMIN') && (
                                <option value="ADMIN">แอดมินระบบ (ADMIN)</option>
                              )}
                            </select>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
