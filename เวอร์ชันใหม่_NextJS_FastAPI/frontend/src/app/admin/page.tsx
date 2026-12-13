"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  Layers,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sprout,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import AdminStatsCharts from '../../components/AdminStatsCharts';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/form-controls';
import { useThungLom } from '../../context/ThungLomContext';
import {
  API_BASE_URL,
  FarmPlot,
  HISTORY_VISIBILITY_META,
  PIN_APPROVAL_STATUS_LABEL,
  PlotSizeRequest,
  getUnifiedRoleLabel,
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

type AdminTab = 'PLOTS_AUDIT' | 'REPORTS_AUDIT' | 'PINS_AUDIT' | 'VARIETY_SYSTEM' | 'USERS_AUDIT' | 'STATS_CHARTS' | 'SYSTEM_HEALTH';

interface SystemAuditLog {
  id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string;
  detail: string;
  created_at: string;
}

interface StorageStatusInfo {
  supabase_configured: boolean;
  active_mode: string;
  active_mode_label: string;
  supabase_url_host: string;
  storage_bucket: string;
  sqlite_path: string;
}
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
  account_status?: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  account_approved_by?: string;
  is_suspended?: boolean;
}

const ROLE_DEFAULT_LABELS: Record<UserRole, string> = {
  FARMER: 'เกษตรกรเครือข่าย',
  MEMBER: 'สมาชิกองค์กร',
  VICE_PRESIDENT: 'ประธาน / รองประธาน',
  PRESIDENT: 'ประธาน / รองประธาน',
  ADMIN: 'แอดมินดูแลระบบ',
};

export default function AdminAuditDashboardPage() {
  const {
    apiClient,
    activeActor,
    plots,
    activityLogs,
    servicePins,
    issueReports,
    riceVarieties,
    riceVarietyRequests,
    isBackendOnline,
    setStatusBanner,
    handleSelectPlot,
    handleCreateNewPlot,
    handleApprovePlot,
    handleSetPlotArchived,
    handleDeletePlot,
    handleDeleteIssueReport,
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
  const [plotVarietyFilter, setPlotVarietyFilter] = useState<string>('ALL');
  const [plotSortBy, setPlotSortBy] = useState<'DEFAULT' | 'AREA_DESC' | 'AREA_ASC' | 'NAME'>('DEFAULT');
  const [showCreatePlotModal, setShowCreatePlotModal] = useState<boolean>(false);
  const [newAdminPlotName, setNewAdminPlotName] = useState<string>('');
  const [newAdminPlotVariety, setNewAdminPlotVariety] = useState<string>('กข43');
  const [pinFilter, setPinFilter] = useState<'ALL' | PinApprovalStatus>('ALL');
  const [userSearch, setUserSearch] = useState<string>('');
  const [archivedPlots, setArchivedPlots] = useState<FarmPlot[]>([]);
  const [userAccounts, setUserAccounts] = useState<AdminUserAccount[]>([]);
  const [pendingProfiles, setPendingProfiles] = useState<AdminUserAccount[]>([]);
  const [isRefreshingAdminData, setIsRefreshingAdminData] = useState<boolean>(false);
  const [selectedPlotIds, setSelectedPlotIds] = useState<string[]>([]);
  const [selectedIssueIds, setSelectedIssueIds] = useState<string[]>([]);
  const [selectedPinIds, setSelectedPinIds] = useState<string[]>([]);
  const [auditLogs, setAuditLogs] = useState<SystemAuditLog[]>([]);
  const [storageStatus, setStorageStatus] = useState<StorageStatusInfo | null>(null);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState<boolean>(false);
  const [supabaseSyncMessage, setSupabaseSyncMessage] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [isExportingBackup, setIsExportingBackup] = useState<boolean>(false);
  const [isCreateUserOpen, setIsCreateUserOpen] = useState<boolean>(false);
  const [createUserForm, setCreateUserForm] = useState<{
    name: string;
    member_id: string;
    phone: string;
    email: string;
    password: string;
    role: UserRole;
  }>({
    name: '',
    member_id: '',
    phone: '',
    email: '',
    password: '',
    role: 'FARMER',
  });
  const [editingUser, setEditingUser] = useState<AdminUserAccount | null>(null);
  const [editUserForm, setEditUserForm] = useState<{
    name: string;
    member_id: string;
    phone: string;
    email: string;
    role: UserRole;
    account_status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
    password: string;
  }>({
    name: '',
    member_id: '',
    phone: '',
    email: '',
    role: 'FARMER',
    account_status: 'APPROVED',
    password: '',
  });
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<AdminUserAccount | null>(null);
  const [userModalError, setUserModalError] = useState<string>('');
  const [isSavingUser, setIsSavingUser] = useState<boolean>(false);
  const [plotSizeRequests, setPlotSizeRequests] = useState<PlotSizeRequest[]>([]);

  useEffect(() => {
    let active = true;
    void apiClient.listPlotSizeRequests(activeActor).then((res) => {
      if (active && res.ok && res.data) {
        setPlotSizeRequests(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [apiClient, activeActor]);

  const handleDecidePlotSizeRequest = async (reqId: string, decision: 'APPROVE' | 'REJECT') => {
    const res = await apiClient.decidePlotSizeRequest(reqId, decision, activeActor);
    if (res.ok && res.data) {
      setPlotSizeRequests((prev) => prev.map((r) => (r.id === reqId ? res.data! : r)));
      await loadAdminBackendData();
      setStatusBanner(
        decision === 'APPROVE'
          ? `อนุมัติขนาดแปลงใหม่ของ "${res.data.plotName}" แล้ว — ทุกคนจะเห็นขนาดใหม่ทันที`
          : `ปฏิเสธคำขอปรับขนาดแปลง "${res.data.plotName}" แล้ว (คงขนาดเดิมไว้)`
      );
    } else {
      setStatusBanner(res.errorMessage || 'ไม่สามารถดำเนินการคำขอปรับขนาดแปลงได้');
    }
  };

  const isAdmin = activeActor.role === 'ADMIN';
  const isExecutiveOrAdmin = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role);
  const isStaff = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(activeActor.role);
  const canApprovePins = canApproveServicePins(activeActor);

  const loadAdminBackendData = useCallback(async () => {
    if (!isStaff) return;
    setIsRefreshingAdminData(true);
    try {
      const headers = buildActorHeaders(activeActor);
      const [pendingRes, usersRes, archivedRes, auditRes, storageRes] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/v1/profile/pending/list`, { headers }),
        fetch(`${API_BASE_URL}/api/v1/admin/users`, { headers }),
        apiClient.listFarmPlots(undefined, { includeArchived: true, actor: activeActor }),
        isExecutiveOrAdmin
          ? fetch(`${API_BASE_URL}/api/v1/admin/audit-logs`, { headers })
          : Promise.resolve(null),
        isExecutiveOrAdmin
          ? fetch(`${API_BASE_URL}/api/v1/admin/storage-status`, { headers })
          : Promise.resolve(null),
      ]);

      if (pendingRes.status === 'fulfilled' && pendingRes.value.ok) {
        const list = await pendingRes.value.json();
        if (Array.isArray(list)) setPendingProfiles(list);
      }

      if (usersRes.status === 'fulfilled' && usersRes.value.ok) {
        const list = await usersRes.value.json();
        if (Array.isArray(list)) setUserAccounts(list);
      }

      if (auditRes.status === 'fulfilled' && auditRes.value && auditRes.value.ok) {
        const logs = await auditRes.value.json();
        if (Array.isArray(logs)) setAuditLogs(logs);
      }

      if (storageRes.status === 'fulfilled' && storageRes.value && storageRes.value.ok) {
        const statusData = (await storageRes.value.json()) as StorageStatusInfo;
        if (statusData && typeof statusData.active_mode === 'string') {
          setStorageStatus(statusData);
        }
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

  const pendingAccounts = useMemo(
    () => userAccounts.filter((u) => u.account_status === 'PENDING_APPROVAL'),
    [userAccounts]
  );

  const handleApproveUserAccount = async (userId: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(userId)}/account-approval`,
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
        setStatusBanner(err.detail || `อนุมัติบัญชีไม่สำเร็จ (HTTP ${res.status})`);
        return;
      }
      const updated = (await res.json()) as AdminUserAccount;
      setUserAccounts((prev) =>
        prev.map((u) => (u.user_id === userId ? { ...u, ...updated } : u))
      );
      setStatusBanner(
        decision === 'APPROVED'
          ? `อนุมัติบัญชี "${updated.name}" เข้าใช้งานเรียบร้อยแล้ว`
          : `ปฏิเสธคำขอสมัครใช้งานของ "${updated.name}" แล้ว`
      );
    } catch {
      setStatusBanner('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่ออนุมัติผู้สมัครใช้งานได้');
    }
  };

  const handleToggleUserSuspend = async (user: AdminUserAccount) => {
    const nextSuspended = !user.is_suspended;
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(user.user_id)}/suspend`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify({ suspended: nextSuspended }),
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setStatusBanner(err.detail || `ปรับสถานะบัญชีไม่สำเร็จ (HTTP ${res.status})`);
        return;
      }
      const updated = (await res.json()) as AdminUserAccount;
      setUserAccounts((prev) =>
        prev.map((u) => (u.user_id === user.user_id ? { ...u, ...updated } : u))
      );
      setStatusBanner(
        nextSuspended
          ? `ระงับการใช้งานบัญชี "${updated.name}" ชั่วคราวแล้ว`
          : `ปลดระงับบัญชี "${updated.name}" เรียบร้อยแล้ว`
      );
      void loadAdminBackendData();
    } catch {
      setStatusBanner('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อระงับบัญชีได้');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserModalError('');
    if (!createUserForm.name.trim()) {
      setUserModalError('กรุณากรอกชื่อ - นามสกุล');
      return;
    }
    if (!createUserForm.phone.trim() && !createUserForm.email.trim()) {
      setUserModalError('กรุณากรอกเบอร์โทรศัพท์หรืออีเมลอย่างน้อย 1 ช่อง');
      return;
    }
    if (createUserForm.password.length < 6) {
      setUserModalError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }
    setIsSavingUser(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(activeActor),
        },
        body: JSON.stringify({
          name: createUserForm.name.trim(),
          member_id: createUserForm.member_id.trim() || undefined,
          phone: createUserForm.phone.trim(),
          email: createUserForm.email.trim(),
          password: createUserForm.password,
          role: createUserForm.role,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setUserModalError(err.detail || `เพิ่มผู้ใช้ไม่สำเร็จ (HTTP ${res.status})`);
        return;
      }
      const created = (await res.json()) as AdminUserAccount;
      setUserAccounts((prev) => [...prev, created]);
      setIsCreateUserOpen(false);
      setCreateUserForm({ name: '', member_id: '', phone: '', email: '', password: '', role: 'FARMER' });
      setStatusBanner(`เพิ่มบัญชีผู้ใช้ "${created.name}" (${created.member_id}) เรียบร้อยแล้ว`);
      void loadAdminBackendData();
    } catch {
      setUserModalError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อเพิ่มผู้ใช้ได้');
    } finally {
      setIsSavingUser(false);
    }
  };

  const openEditUserModal = (user: AdminUserAccount) => {
    setUserModalError('');
    setEditingUser(user);
    setEditUserForm({
      name: user.name,
      member_id: user.member_id,
      phone: user.phone || '',
      email: user.email || '',
      role: user.role,
      account_status: user.account_status || 'APPROVED',
      password: '',
    });
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setUserModalError('');
    if (!editUserForm.name.trim()) {
      setUserModalError('กรุณากรอกชื่อ - นามสกุล');
      return;
    }
    if (editUserForm.password && editUserForm.password.length < 6) {
      setUserModalError('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }
    setIsSavingUser(true);
    try {
      const payload: Record<string, string> = {
        name: editUserForm.name.trim(),
        member_id: editUserForm.member_id.trim(),
        phone: editUserForm.phone.trim(),
        email: editUserForm.email.trim(),
        role: editUserForm.role,
        account_status: editUserForm.account_status,
      };
      if (editUserForm.password) {
        payload.password = editUserForm.password;
      }
      const res = await fetch(
        `${API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(editingUser.user_id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setUserModalError(err.detail || `แก้ไขข้อมูลผู้ใช้ไม่สำเร็จ (HTTP ${res.status})`);
        return;
      }
      const updated = (await res.json()) as AdminUserAccount;
      setUserAccounts((prev) =>
        prev.map((u) => (u.user_id === editingUser.user_id ? { ...u, ...updated } : u))
      );
      setEditingUser(null);
      setStatusBanner(`บันทึกข้อมูลผู้ใช้ "${updated.name}" เรียบร้อยแล้ว`);
      void loadAdminBackendData();
    } catch {
      setUserModalError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อแก้ไขผู้ใช้ได้');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!confirmDeleteUser) return;
    setIsSavingUser(true);
    setUserModalError('');
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/admin/users/${encodeURIComponent(confirmDeleteUser.user_id)}`,
        {
          method: 'DELETE',
          headers: { ...buildActorHeaders(activeActor) },
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setUserModalError(err.detail || `ลบผู้ใช้ไม่สำเร็จ (HTTP ${res.status})`);
        return;
      }
      setUserAccounts((prev) => prev.filter((u) => u.user_id !== confirmDeleteUser.user_id));
      setStatusBanner(`ลบบัญชีผู้ใช้ "${confirmDeleteUser.name}" เรียบร้อยแล้ว`);
      setConfirmDeleteUser(null);
      void loadAdminBackendData();
    } catch {
      setUserModalError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อลบผู้ใช้ได้');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleExportSystemBackup = async () => {
    setIsExportingBackup(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/admin/export-backup`, {
        headers: buildActorHeaders(activeActor),
      });
      if (!res.ok) {
        setStatusBanner(`สำรองข้อมูลไม่สำเร็จ (HTTP ${res.status})`);
        return;
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `thunglom-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusBanner('ดาวน์โหลดไฟล์สำรองข้อมูลระบบ (JSON) เรียบร้อยแล้ว');
      void loadAdminBackendData();
    } catch {
      setStatusBanner('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อสำรองข้อมูลได้');
    } finally {
      setIsExportingBackup(false);
    }
  };

  const handleBulkDeletePlots = async () => {
    if (!isExecutiveOrAdmin || selectedPlotIds.length === 0) return;
    let deletedCount = 0;
    for (const id of selectedPlotIds) {
      if (await handleDeletePlot(id)) deletedCount += 1;
    }
    setArchivedPlots((prev) => prev.filter((p) => !selectedPlotIds.includes(p.id)));
    setSelectedPlotIds([]);
    setStatusBanner(`ลบแปลงนาที่เลือก ${deletedCount} รายการเรียบร้อยแล้ว`);
  };

  const handleBulkDeleteIssues = async () => {
    if (!isExecutiveOrAdmin || selectedIssueIds.length === 0) return;
    let deletedCount = 0;
    for (const id of selectedIssueIds) {
      if (await handleDeleteIssueReport(id)) deletedCount += 1;
    }
    setSelectedIssueIds([]);
    setStatusBanner(`ลบรายการแจ้งปัญหาที่เลือก ${deletedCount} รายการเรียบร้อยแล้ว`);
  };

  const handleBulkDeletePins = async () => {
    if (!isExecutiveOrAdmin || selectedPinIds.length === 0) return;
    let deletedCount = 0;
    for (const id of selectedPinIds) {
      if (await handleDeleteServicePin(id)) deletedCount += 1;
    }
    setSelectedPinIds([]);
    setStatusBanner(`ลบหมุดบริการที่เลือก ${deletedCount} รายการเรียบร้อยแล้ว`);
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

  const progressByPlotId = useMemo(() => {
    const map: Record<string, { total: number; done: number; pct: number }> = {};
    activityLogs.forEach((l) => {
      if (!map[l.plotId]) map[l.plotId] = { total: 0, done: 0, pct: 0 };
      map[l.plotId].total += 1;
      if (l.done) map[l.plotId].done += 1;
    });
    Object.values(map).forEach((v) => {
      v.pct = v.total > 0 ? Math.round((v.done / v.total) * 100) : 0;
    });
    return map;
  }, [activityLogs]);

  const combinedPlotsForAudit = useMemo(() => {
    const source = plotStatusFilter === 'ARCHIVED' ? archivedPlots : plots;
    const base = source.filter((p) => {
      if (plotStatusFilter !== 'ALL' && plotStatusFilter !== 'ARCHIVED') {
        const status = p.approvalStatus ?? 'APPROVED';
        if (status !== plotStatusFilter) return false;
      }
      if (plotVarietyFilter !== 'ALL') {
        const variety = varietyNameMap[p.riceVariety.toUpperCase()] ?? p.riceVariety;
        if (variety !== plotVarietyFilter && p.riceVariety !== plotVarietyFilter) return false;
      }
      const q = plotSearch.trim().toLowerCase();
      if (!q) return true;
      const variety = varietyNameMap[p.riceVariety.toUpperCase()] ?? p.riceVariety;
      return `${p.name} ${p.ownerName} ${p.memberId} ${variety}`.toLowerCase().includes(q);
    });
    if (plotSortBy === 'AREA_DESC') return [...base].sort((a, b) => b.decimalRai - a.decimalRai);
    if (plotSortBy === 'AREA_ASC') return [...base].sort((a, b) => a.decimalRai - b.decimalRai);
    if (plotSortBy === 'NAME') return [...base].sort((a, b) => a.name.localeCompare(b.name, 'th'));
    return base;
  }, [archivedPlots, plotSearch, plotStatusFilter, plotVarietyFilter, plotSortBy, plots, varietyNameMap]);

  const availablePlotVarieties = useMemo(() => {
    const set = new Set<string>();
    [...plots, ...archivedPlots].forEach((p) => {
      const label = varietyNameMap[p.riceVariety.toUpperCase()] ?? p.riceVariety;
      if (label) set.add(label);
    });
    return Array.from(set);
  }, [plots, archivedPlots, varietyNameMap]);

  const totalFilteredRai = useMemo(
    () => combinedPlotsForAudit.reduce((sum, p) => sum + (p.decimalRai || 0), 0),
    [combinedPlotsForAudit]
  );

  const handleExportPlotsCsv = () => {
    if (combinedPlotsForAudit.length === 0) return;
    const headers = ['ชื่อแปลงนา', 'เจ้าของแปลง', 'รหัสสมาชิก', 'พันธุ์ข้าว', 'ไร่', 'งาน', 'ตร.ว.', 'ไร่ทศนิยม', 'จำนวนหมุด', 'สถานะ', 'วันที่สร้าง/เริ่มปลูก', 'ความคืบหน้าบันทึก'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = combinedPlotsForAudit.map((p) => {
      const prog = progressByPlotId[p.id];
      const variety = varietyNameMap[p.riceVariety.toUpperCase()] ?? p.riceVariety;
      const dateStr = p.createdAt ? p.createdAt.slice(0, 10) : p.startDate || p.approvedAt?.slice(0, 10) || '-';
      return [
        p.name,
        p.ownerName,
        p.memberId,
        variety,
        p.rai,
        p.ngan,
        p.wah,
        p.decimalRai,
        p.points.length,
        p.archived ? 'อยู่ในคลังแฟ้ม' : (p.approvalStatus ?? 'APPROVED'),
        dateStr,
        prog ? `${prog.done}/${prog.total} (${prog.pct}%)` : '0/0 (0%)',
      ].map(esc).join(',');
    });
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thunglom-plots-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusBanner(`ส่งออกข้อมูลแปลงนา ${combinedPlotsForAudit.length} แปลงเป็นไฟล์ CSV แล้ว`);
  };

  const handleBulkArchivePlots = async (archived: boolean) => {
    if (!isExecutiveOrAdmin || selectedPlotIds.length === 0) return;
    const targets = combinedPlotsForAudit.filter((p) => selectedPlotIds.includes(p.id));
    for (const p of targets) {
      await handleSetPlotArchived(p.id, archived, p);
    }
    setSelectedPlotIds([]);
    await loadAdminBackendData();
  };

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
                {activeActor.name} ({getUnifiedRoleLabel(activeActor.role, activeActor.roleLabel)})
              </span>
            </div>
          </div>

          {!isAdmin && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-700 shrink-0" />
              <span>
                ท่านกำลังใช้งานในสิทธิ์ <strong>{getUnifiedRoleLabel(activeActor.role, activeActor.roleLabel)}</strong> — สามารถตรวจสอบแปลงนา ยืนยันหมุดบริการ และร่วมอนุมัติตามบทบาทได้ (การเผยแพร่พันธุ์ข้าวขั้นสุดท้ายและตั้งสิทธิ์แอดมินสงวนไว้สำหรับแอดมินระบบ)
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
              <span>
                แปลงนา & คลังแฟ้ม ({plots.length})
                {plotSizeRequests.filter((r) => r.status === 'PENDING').length > 0
                  ? ` · รออนุมัติ ${plotSizeRequests.filter((r) => r.status === 'PENDING').length}`
                  : ''}
              </span>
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
              <span>จัดการสมาชิก & โปรไฟล์ ({pendingAccounts.length + pendingProfiles.length} รออนุมัติ)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('STATS_CHARTS')}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'STATS_CHARTS'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              <span>สถิติ &amp; กราฟ</span>
            </button>
            {isExecutiveOrAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('SYSTEM_HEALTH')}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                  activeTab === 'SYSTEM_HEALTH'
                    ? 'bg-emerald-900 text-white'
                    : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>ประวัติ &amp; สำรองข้อมูล ({auditLogs.length})</span>
              </button>
            )}
          </div>
        </section>

        {/* คิวอนุมัติผู้สมัครใช้งานใหม่ (ประธาน / รองประธาน / แอดมิน ช่วยกันอนุมัติได้) */}
        {isExecutiveOrAdmin && pendingAccounts.length > 0 && (
          <section className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 sm:p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-heading text-sm text-emerald-950">
                ผู้สมัครใช้งานใหม่รออนุมัติเข้าสู่ระบบ ({pendingAccounts.length} บัญชี)
              </strong>
              <span className="font-semibold text-emerald-900">
                ประธาน รองประธาน และแอดมินสามารถช่วยกันอนุมัติได้
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingAccounts.map((acc) => (
                <div
                  key={acc.user_id}
                  className="rounded-lg border border-emerald-200 bg-white p-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-stone-950">{acc.name}</div>
                    <div className="text-[11px] text-stone-600">
                      {acc.role_label} ({acc.member_id}) • โทร {acc.phone || '-'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleApproveUserAccount(acc.user_id, 'APPROVED')}
                      className="rounded-md bg-emerald-800 px-3 py-1.5 font-bold text-white hover:bg-emerald-900"
                    >
                      อนุมัติเข้าใช้งาน
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleApproveUserAccount(acc.user_id, 'REJECTED')}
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

        {showCreatePlotModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreatePlotModal(false)}>
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="font-heading text-base font-bold text-stone-950">สร้างแปลงนาใหม่</h3>
                <button type="button" onClick={() => setShowCreatePlotModal(false)} className="rounded p-1 text-stone-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminPlotName.trim()) return;
                  await handleCreateNewPlot(newAdminPlotName.trim(), newAdminPlotVariety);
                  setNewAdminPlotName('');
                  setShowCreatePlotModal(false);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-bold text-stone-700">ชื่อแปลงนา *</label>
                  <Input
                    required
                    value={newAdminPlotName}
                    onChange={(e) => setNewAdminPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมเหนือ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">พันธุ์ข้าว</label>
                  <select
                    value={newAdminPlotVariety}
                    onChange={(e) => setNewAdminPlotVariety(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="กข43">กข43</option>
                    <option value="ขาวดอกมะลิ 105">ขาวดอกมะลิ 105</option>
                    <option value="กข6">กข6</option>
                    <option value="พิษณุโลก 2">พิษณุโลก 2</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreatePlotModal(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้างแปลงนา</Button>
                </div>
              </form>
            </div>
          </div>
        )}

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

        {showCreatePlotModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreatePlotModal(false)}>
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="font-heading text-base font-bold text-stone-950">สร้างแปลงนาใหม่</h3>
                <button type="button" onClick={() => setShowCreatePlotModal(false)} className="rounded p-1 text-stone-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminPlotName.trim()) return;
                  await handleCreateNewPlot(newAdminPlotName.trim(), newAdminPlotVariety);
                  setNewAdminPlotName('');
                  setShowCreatePlotModal(false);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-bold text-stone-700">ชื่อแปลงนา *</label>
                  <Input
                    required
                    value={newAdminPlotName}
                    onChange={(e) => setNewAdminPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมเหนือ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">พันธุ์ข้าว</label>
                  <select
                    value={newAdminPlotVariety}
                    onChange={(e) => setNewAdminPlotVariety(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="กข43">กข43</option>
                    <option value="ขาวดอกมะลิ 105">ขาวดอกมะลิ 105</option>
                    <option value="กข6">กข6</option>
                    <option value="พิษณุโลก 2">พิษณุโลก 2</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreatePlotModal(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้างแปลงนา</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* แท็บ 1: ตรวจสอบแปลงนา (เพิ่มแปลง / แก้ไขขนาด / ระดับสิทธิ์ / คลังแฟ้ม) */}
        {activeTab === 'PLOTS_AUDIT' && (
          <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
            {plotSizeRequests.filter((r) => r.status === 'PENDING').length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading text-sm font-bold text-amber-950">
                    คำขอปรับขนาด/ขอบเขตแปลงรออนุมัติ ({plotSizeRequests.filter((r) => r.status === 'PENDING').length})
                  </h3>
                  <span className="text-[11px] font-semibold text-amber-900">
                    ผู้อื่นจะยังเห็นขนาดเดิมจนกว่าจะกดอนุมัติ
                  </span>
                </div>
                <div className="space-y-2">
                  {plotSizeRequests
                    .filter((r) => r.status === 'PENDING')
                    .map((req) => {
                      const currentPlot = plots.find((p) => p.id === req.plotId);
                      return (
                        <div
                          key={req.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white p-3 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-stone-950">
                              {req.plotName} • ผู้ขอ: {req.requestedBy}
                            </div>
                            <div className="text-stone-700">
                              {currentPlot && (
                                <span className="mr-2 text-stone-500">
                                  เดิม: {currentPlot.rai} ไร่ {currentPlot.ngan} งาน {currentPlot.wah} ตร.ว. →
                                </span>
                              )}
                              <strong className="text-emerald-900">
                                ใหม่ที่ขอ: {req.rai} ไร่ {req.ngan} งาน {req.wah} ตร.ว.
                              </strong>
                            </div>
                          </div>
                          {isStaff && (
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => void handleDecidePlotSizeRequest(req.id, 'APPROVE')}
                                className="min-h-9 text-xs"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                <span>อนุมัติให้แสดงผลใหม่</span>
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void handleDecidePlotSizeRequest(req.id, 'REJECT')}
                                className="min-h-9 border-rose-300 text-rose-700 hover:bg-rose-50 text-xs"
                              >
                                <XCircle className="h-3.5 w-3.5 mr-1" />
                                <span>ไม่อนุมัติ</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  รายการตรวจสอบการเพิ่มและแก้ไขแปลงนาทั้งหมด
                </h2>
                <p className="text-xs text-stone-600">
                  ค้นหาแปลง ตรวจสอบสถานะการอนุมัติ และจัดการเก็บหรือกู้คืนแฟ้มแปลงนาในคลัง
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreatePlotModal(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>สร้างแปลงใหม่</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPlotsCsv}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-800" />
                  <span>ส่งออก CSV</span>
                </button>
                <Link
                  href="/"
                  className="rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  ไปหน้าแผนที่เพื่อแก้ไขแปลงนา
                </Link>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <label className="relative block flex-1 min-w-[200px] max-w-md">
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
                <select
                  aria-label="กรองตามพันธุ์ข้าว"
                  value={plotVarietyFilter}
                  onChange={(e) => setPlotVarietyFilter(e.target.value)}
                  className="min-h-10 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-800"
                >
                  <option value="ALL">ทุกพันธุ์ข้าว</option>
                  {availablePlotVarieties.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
                <select
                  aria-label="เรียงลำดับแปลงนา"
                  value={plotSortBy}
                  onChange={(e) => setPlotSortBy(e.target.value as 'DEFAULT' | 'AREA_DESC' | 'AREA_ASC' | 'NAME')}
                  className="min-h-10 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-800"
                >
                  <option value="DEFAULT">เรียงตามลำดับปกติ</option>
                  <option value="AREA_DESC">พื้นที่: มาก → น้อย</option>
                  <option value="AREA_ASC">พื้นที่: น้อย → มาก</option>
                  <option value="NAME">ชื่อแปลง (ก–ฮ)</option>
                </select>
              </div>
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

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700">
              <span>
                แสดง <strong className="text-emerald-900">{combinedPlotsForAudit.length}</strong> แปลง • พื้นที่รวม{' '}
                <strong className="text-emerald-900">{totalFilteredRai.toFixed(2)}</strong> ไร่
              </span>
              {(plotVarietyFilter !== 'ALL' || plotSortBy !== 'DEFAULT' || plotSearch.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setPlotSearch('');
                    setPlotVarietyFilter('ALL');
                    setPlotSortBy('DEFAULT');
                  }}
                  className="text-emerald-800 underline underline-offset-2 font-bold"
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>

            {isExecutiveOrAdmin && selectedPlotIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs">
                <span className="font-bold text-rose-900">
                  เลือกแปลงนาไว้ {selectedPlotIds.length} รายการ
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleBulkArchivePlots(plotStatusFilter !== 'ARCHIVED')}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-3 py-1.5 font-bold text-stone-800 hover:bg-stone-100"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>{plotStatusFilter === 'ARCHIVED' ? 'กู้คืนที่เลือก' : 'เก็บเข้าคลังที่เลือก'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBulkDeletePlots()}
                    className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-3 py-1.5 font-bold text-white hover:bg-rose-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ลบแปลงนาที่เลือก ({selectedPlotIds.length})</span>
                  </button>
                </div>
              </div>
            )}
            {/* Mobile Card View (< md) */}
            <div className="space-y-2.5 md:hidden">
              {combinedPlotsForAudit.length === 0 ? (
                <div className="rounded-xl border border-stone-200 bg-white p-6 text-center text-xs text-stone-500">
                  ไม่พบรายการแปลงนาในหมวดที่เลือก
                </div>
              ) : (
                combinedPlotsForAudit.map((plot) => {
                  const varietyLabel = varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety;
                  const prog = progressByPlotId[plot.id];
                  const dateLabel = plot.createdAt
                    ? plot.createdAt.slice(0, 10)
                    : plot.startDate || plot.approvedAt?.slice(0, 10) || '-';
                  return (
                    <div key={`m-${plot.id}`} className="rounded-xl border border-stone-200 bg-white p-3.5 text-xs space-y-2 shadow-2xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-stone-950 min-w-0">
                          <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: plot.color }} />
                          <span className="truncate">{plot.name}</span>
                        </div>
                        <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                          {prog ? `${prog.pct}% (${prog.done}/${prog.total})` : '0%'}
                        </span>
                      </div>
                      <div className="text-stone-700">
                        เจ้าของ: <strong>{plot.ownerName}</strong> ({plot.memberId}) • พันธุ์: <strong>{varietyLabel}</strong>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-stone-600">
                        <span>{plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว. ({plot.points.length} จุด)</span>
                        <span>สร้าง/เริ่ม: {dateLabel}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {!plot.archived && (
                          <>
                            <Link
                              href={`/?plotId=${plot.id}`}
                              onClick={() => handleSelectPlot(plot)}
                              className="inline-flex min-h-9 items-center rounded-lg border border-emerald-300 bg-emerald-50 px-3 font-bold text-emerald-900"
                            >
                              ดูบนแผนที่
                            </Link>
                            <Link
                              href={`/checklists?plotId=${plot.id}`}
                              onClick={() => handleSelectPlot(plot)}
                              className="inline-flex min-h-9 items-center rounded-lg border border-stone-300 bg-white px-3 font-bold text-stone-800"
                            >
                              ดูบันทึก
                            </Link>
                          </>
                        )}
                        {canManagePlot(activeActor, plot) && (
                          <button
                            type="button"
                            onClick={() => void handleAdminArchiveToggle(plot, !plot.archived)}
                            className="inline-flex min-h-9 items-center rounded-lg border border-stone-300 bg-white px-3 font-bold text-stone-700"
                          >
                            {plot.archived ? 'กู้คืนแฟ้ม' : 'เก็บเข้าคลัง'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="hidden md:block overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-stone-100 text-stone-700 font-bold">
                  <tr>
                    {isExecutiveOrAdmin && (
                      <th className="px-3 py-3 w-10">
                        <input
                          type="checkbox"
                          aria-label="เลือกแปลงนาทั้งหมด"
                          checked={
                            combinedPlotsForAudit.length > 0 &&
                            combinedPlotsForAudit.every((pl) => selectedPlotIds.includes(pl.id))
                          }
                          onChange={(e) =>
                            setSelectedPlotIds(
                              e.target.checked ? combinedPlotsForAudit.map((pl) => pl.id) : []
                            )
                          }
                          className="h-4 w-4 accent-emerald-800"
                        />
                      </th>
                    )}
                    <th className="px-3.5 py-3">ชื่อแปลงนา</th>
                    <th className="px-3.5 py-3">เจ้าของแปลง</th>
                    <th className="px-3.5 py-3">พันธุ์ข้าว</th>
                    <th className="px-3.5 py-3">ขนาดพื้นที่ (ไร่-งาน-วา)</th>
                    <th className="px-3.5 py-3">จำนวนหมุด / ล็อกกรอบ</th>
                    <th className="px-3.5 py-3">สิทธิ์การแชร์ & สถานะ</th>
                    <th className="px-3.5 py-3">วันที่สร้าง & บันทึกงาน</th>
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
                          {isExecutiveOrAdmin && (
                            <td className="px-3 py-3">
                              <input
                                type="checkbox"
                                aria-label={`เลือก ${plot.name}`}
                                checked={selectedPlotIds.includes(plot.id)}
                                onChange={(e) =>
                                  setSelectedPlotIds((prev) =>
                                    e.target.checked
                                      ? [...prev, plot.id]
                                      : prev.filter((id) => id !== plot.id)
                                  )
                                }
                                className="h-4 w-4 accent-emerald-800"
                              />
                            </td>
                          )}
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
                          <td className="px-3.5 py-3">
                            {(() => {
                              const prog = progressByPlotId[plot.id];
                              const dateLabel = plot.createdAt
                                ? plot.createdAt.slice(0, 10)
                                : plot.startDate || plot.approvedAt?.slice(0, 10) || '-';
                              return (
                                <div className="space-y-1">
                                  <div className="font-semibold text-stone-800">
                                    สร้าง/เริ่ม: {dateLabel}
                                  </div>
                                  <div className="text-[11px] font-bold text-emerald-900">
                                    บันทึก: {prog ? `${prog.done}/${prog.total} (${prog.pct}%)` : '0/0 (0%)'}
                                  </div>
                                </div>
                              );
                            })()}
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

        {showCreatePlotModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreatePlotModal(false)}>
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="font-heading text-base font-bold text-stone-950">สร้างแปลงนาใหม่</h3>
                <button type="button" onClick={() => setShowCreatePlotModal(false)} className="rounded p-1 text-stone-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminPlotName.trim()) return;
                  await handleCreateNewPlot(newAdminPlotName.trim(), newAdminPlotVariety);
                  setNewAdminPlotName('');
                  setShowCreatePlotModal(false);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-bold text-stone-700">ชื่อแปลงนา *</label>
                  <Input
                    required
                    value={newAdminPlotName}
                    onChange={(e) => setNewAdminPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมเหนือ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">พันธุ์ข้าว</label>
                  <select
                    value={newAdminPlotVariety}
                    onChange={(e) => setNewAdminPlotVariety(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="กข43">กข43</option>
                    <option value="ขาวดอกมะลิ 105">ขาวดอกมะลิ 105</option>
                    <option value="กข6">กข6</option>
                    <option value="พิษณุโลก 2">พิษณุโลก 2</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreatePlotModal(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้างแปลงนา</Button>
                </div>
              </form>
            </div>
          </div>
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

            {isExecutiveOrAdmin && filteredReports.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
                <label className="inline-flex items-center gap-2 font-bold text-stone-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={
                      filteredReports.length > 0 &&
                      filteredReports.every(({ item }) => selectedIssueIds.includes(item.id))
                    }
                    onChange={(e) =>
                      setSelectedIssueIds(
                        e.target.checked ? filteredReports.map(({ item }) => item.id) : []
                      )
                    }
                    className="h-4 w-4 accent-emerald-800"
                  />
                  <span>เลือกทั้งหมด ({filteredReports.length} รายการ)</span>
                </label>
                {selectedIssueIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleBulkDeleteIssues()}
                    className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-3 py-1.5 font-bold text-white hover:bg-rose-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ลบที่เลือก ({selectedIssueIds.length})</span>
                  </button>
                )}
              </div>
            )}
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
                          {isExecutiveOrAdmin && (
                            <input
                              type="checkbox"
                              aria-label={`เลือก ${item.issueType}`}
                              checked={selectedIssueIds.includes(item.id)}
                              onChange={(e) =>
                                setSelectedIssueIds((prev) =>
                                  e.target.checked
                                    ? [...prev, item.id]
                                    : prev.filter((id) => id !== item.id)
                                )
                              }
                              className="h-4 w-4 accent-emerald-800"
                            />
                          )}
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

        {showCreatePlotModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreatePlotModal(false)}>
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="font-heading text-base font-bold text-stone-950">สร้างแปลงนาใหม่</h3>
                <button type="button" onClick={() => setShowCreatePlotModal(false)} className="rounded p-1 text-stone-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminPlotName.trim()) return;
                  await handleCreateNewPlot(newAdminPlotName.trim(), newAdminPlotVariety);
                  setNewAdminPlotName('');
                  setShowCreatePlotModal(false);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-bold text-stone-700">ชื่อแปลงนา *</label>
                  <Input
                    required
                    value={newAdminPlotName}
                    onChange={(e) => setNewAdminPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมเหนือ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">พันธุ์ข้าว</label>
                  <select
                    value={newAdminPlotVariety}
                    onChange={(e) => setNewAdminPlotVariety(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="กข43">กข43</option>
                    <option value="ขาวดอกมะลิ 105">ขาวดอกมะลิ 105</option>
                    <option value="กข6">กข6</option>
                    <option value="พิษณุโลก 2">พิษณุโลก 2</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreatePlotModal(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้างแปลงนา</Button>
                </div>
              </form>
            </div>
          </div>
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

            {isExecutiveOrAdmin && filteredPins.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
                <label className="inline-flex items-center gap-2 font-bold text-stone-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={
                      filteredPins.length > 0 &&
                      filteredPins.every((pin) => selectedPinIds.includes(pin.id))
                    }
                    onChange={(e) =>
                      setSelectedPinIds(
                        e.target.checked ? filteredPins.map((pin) => pin.id) : []
                      )
                    }
                    className="h-4 w-4 accent-emerald-800"
                  />
                  <span>เลือกหมุดบริการทั้งหมด ({filteredPins.length} รายการ)</span>
                </label>
                {selectedPinIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleBulkDeletePins()}
                    className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-3 py-1.5 font-bold text-white hover:bg-rose-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ลบหมุดที่เลือก ({selectedPinIds.length})</span>
                  </button>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredPins.map((pin) => (
                <article
                  key={pin.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-bold text-emerald-900 cursor-pointer">
                      {isExecutiveOrAdmin && (
                        <input
                          type="checkbox"
                          checked={selectedPinIds.includes(pin.id)}
                          onChange={(e) =>
                            setSelectedPinIds((prev) =>
                              e.target.checked
                                ? [...prev, pin.id]
                                : prev.filter((id) => id !== pin.id)
                            )
                          }
                          className="h-4 w-4 accent-emerald-800"
                        />
                      )}
                      <span>{pin.categoryLabel}</span>
                    </label>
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

        {showCreatePlotModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreatePlotModal(false)}>
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="font-heading text-base font-bold text-stone-950">สร้างแปลงนาใหม่</h3>
                <button type="button" onClick={() => setShowCreatePlotModal(false)} className="rounded p-1 text-stone-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminPlotName.trim()) return;
                  await handleCreateNewPlot(newAdminPlotName.trim(), newAdminPlotVariety);
                  setNewAdminPlotName('');
                  setShowCreatePlotModal(false);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-bold text-stone-700">ชื่อแปลงนา *</label>
                  <Input
                    required
                    value={newAdminPlotName}
                    onChange={(e) => setNewAdminPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมเหนือ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">พันธุ์ข้าว</label>
                  <select
                    value={newAdminPlotVariety}
                    onChange={(e) => setNewAdminPlotVariety(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="กข43">กข43</option>
                    <option value="ขาวดอกมะลิ 105">ขาวดอกมะลิ 105</option>
                    <option value="กข6">กข6</option>
                    <option value="พิษณุโลก 2">พิษณุโลก 2</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreatePlotModal(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้างแปลงนา</Button>
                </div>
              </form>
            </div>
          </div>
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
                  (activeActor.role === 'VICE_PRESIDENT' && req.vicePresidentApproved) ||
                  (activeActor.role === 'ADMIN' && req.presidentApproved && req.vicePresidentApproved);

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
                              {activeActor.role === 'ADMIN'
                                ? 'อนุมัติแทนฉุกเฉิน (แอดมิน)'
                                : 'อนุมัติในนามประธาน / รองประธาน'}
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

        {showCreatePlotModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreatePlotModal(false)}>
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="font-heading text-base font-bold text-stone-950">สร้างแปลงนาใหม่</h3>
                <button type="button" onClick={() => setShowCreatePlotModal(false)} className="rounded p-1 text-stone-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminPlotName.trim()) return;
                  await handleCreateNewPlot(newAdminPlotName.trim(), newAdminPlotVariety);
                  setNewAdminPlotName('');
                  setShowCreatePlotModal(false);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-bold text-stone-700">ชื่อแปลงนา *</label>
                  <Input
                    required
                    value={newAdminPlotName}
                    onChange={(e) => setNewAdminPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมเหนือ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">พันธุ์ข้าว</label>
                  <select
                    value={newAdminPlotVariety}
                    onChange={(e) => setNewAdminPlotVariety(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="กข43">กข43</option>
                    <option value="ขาวดอกมะลิ 105">ขาวดอกมะลิ 105</option>
                    <option value="กข6">กข6</option>
                    <option value="พิษณุโลก 2">พิษณุโลก 2</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreatePlotModal(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้างแปลงนา</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* แท็บ 5: จัดการบัญชีสมาชิก บทบาท และคำขอโปรไฟล์ */}
        {/* แท็บ 6: สถานะระบบ ประวัติการทำงาน (Audit Log) และสำรองข้อมูล */}
        {activeTab === 'STATS_CHARTS' && (
          <AdminStatsCharts plots={plots} issueReports={issueReports} />
        )}

        {activeTab === 'SYSTEM_HEALTH' && isExecutiveOrAdmin && (
          <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  สถานะระบบ ประวัติการทำงาน (Audit Log) และสำรองข้อมูล
                </h2>
                <p className="text-xs text-stone-600">
                  ตรวจสอบความพร้อมของฐานข้อมูล ย้อนดูประวัติการอนุมัติ/ลบข้อมูล และดาวน์โหลดไฟล์สำรอง
                </p>
              </div>
              <button
                type="button"
                disabled={isExportingBackup}
                onClick={() => void handleExportSystemBackup()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-950 disabled:opacity-50"
              >
                <span>{isExportingBackup ? 'กำลังส่งออก...' : 'ดาวน์โหลดสำรองข้อมูล (JSON)'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                <div className="text-stone-500">เซิร์ฟเวอร์ FastAPI</div>
                <div className="mt-1 font-bold text-emerald-800">
                  {isBackendOnline ? 'เชื่อมต่อปกติ (Online)' : 'ออฟไลน์'}
                </div>
              </div>
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                <div className="text-stone-500">ฐานข้อมูล SQLite</div>
                <div className="mt-1 font-bold text-stone-900">
                  {plots.length} แปลงนา • {userAccounts.length} บัญชี
                </div>
              </div>
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                <div className="text-stone-500">บันทึก Audit Log ล่าสุด</div>
                <div className="mt-1 font-bold text-stone-900">{auditLogs.length} รายการ</div>
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-stone-500 font-semibold">สถานะฐานข้อมูลและคลังรูปภาพ (Supabase / Local)</div>
                  <div className="text-sm font-bold text-stone-900">
                    {storageStatus?.active_mode_label || (isBackendOnline ? 'กำลังตรวจสอบสถานะ...' : 'ออฟไลน์ (ยังไม่ได้เชื่อมต่อ Backend)')}
                  </div>
                  <div className="text-[11px] text-stone-600 flex flex-wrap gap-x-3 gap-y-1">
                    <span>โหมด: {storageStatus?.active_mode || '-'}</span>
                    <span>Supabase Host: {storageStatus?.supabase_url_host || '-'}</span>
                    <span>Storage Bucket: {storageStatus?.storage_bucket || '-'}</span>
                    <span>SQLite: {storageStatus?.sqlite_path || '-'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSyncingSupabase || !storageStatus?.supabase_configured}
                  onClick={async () => {
                    setSupabaseSyncMessage(null);
                    if (!storageStatus?.supabase_configured) {
                      const msg = 'กรุณาใส่คีย์ Supabase ใน backend/.env ก่อนโอนข้อมูล';
                      setSupabaseSyncMessage({ type: 'error', text: msg });
                      setStatusBanner(msg);
                      return;
                    }
                    setIsSyncingSupabase(true);
                    try {
                      const res = await fetch(`${API_BASE_URL}/api/v1/admin/sync-supabase`, {
                        method: 'POST',
                        headers: buildActorHeaders(activeActor),
                      });
                      const data = (await res.json().catch(() => ({}))) as { message?: string; detail?: string };
                      if (!res.ok) {
                        const errText = data.detail || 'ไม่สามารถโอนข้อมูลขึ้น Supabase ได้';
                        setSupabaseSyncMessage({ type: 'error', text: errText });
                        setStatusBanner(errText);
                        return;
                      }
                      const okText = data.message || 'โอนข้อมูลขึ้น Supabase สำเร็จแล้ว';
                      setSupabaseSyncMessage({ type: 'info', text: okText });
                      setStatusBanner(okText);
                      await loadAdminBackendData();
                    } catch {
                      const errText = 'ไม่สามารถเชื่อมต่อ Backend เพื่อโอนข้อมูลขึ้น Supabase ได้';
                      setSupabaseSyncMessage({ type: 'error', text: errText });
                      setStatusBanner(errText);
                    } finally {
                      setIsSyncingSupabase(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSupabase ? 'animate-spin' : ''}`} />
                  <span>{isSyncingSupabase ? 'กำลังโอนข้อมูล...' : 'โอนข้อมูลขึ้น Supabase'}</span>
                </button>
              </div>

              {!storageStatus?.supabase_configured && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                  ยังไม่ได้ตั้งค่าคีย์ Supabase บนเซิร์ฟเวอร์ — กรุณาใส่ <code className="font-mono font-bold">SUPABASE_URL</code> และ <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code> ใน <code className="font-mono font-bold">backend/.env</code> ก่อนกดโอนข้อมูล
                </div>
              )}

              {supabaseSyncMessage && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                    supabaseSyncMessage.type === 'error'
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  {supabaseSyncMessage.text}
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-stone-100 text-stone-700 font-bold">
                  <tr>
                    <th className="px-3.5 py-2.5">เวลา (UTC)</th>
                    <th className="px-3.5 py-2.5">ผู้ดำเนินการ</th>
                    <th className="px-3.5 py-2.5">กิจกรรม</th>
                    <th className="px-3.5 py-2.5">รายละเอียด</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 bg-white">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-stone-500">
                        ยังไม่มีบันทึกประวัติการทำงานในรอบนี้
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-stone-50">
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-stone-500 whitespace-nowrap">
                          {log.created_at.replace('T', ' ').slice(0, 19)}
                        </td>
                        <td className="px-3.5 py-2.5 font-bold text-stone-900">
                          {log.actor_name} <span className="text-stone-500 font-normal">({log.actor_role})</span>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-emerald-900">
                          {log.action}
                        </td>
                        <td className="px-3.5 py-2.5 text-stone-700">{log.detail}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {showCreatePlotModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreatePlotModal(false)}>
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="font-heading text-base font-bold text-stone-950">สร้างแปลงนาใหม่</h3>
                <button type="button" onClick={() => setShowCreatePlotModal(false)} className="rounded p-1 text-stone-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminPlotName.trim()) return;
                  await handleCreateNewPlot(newAdminPlotName.trim(), newAdminPlotVariety);
                  setNewAdminPlotName('');
                  setShowCreatePlotModal(false);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-bold text-stone-700">ชื่อแปลงนา *</label>
                  <Input
                    required
                    value={newAdminPlotName}
                    onChange={(e) => setNewAdminPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมเหนือ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">พันธุ์ข้าว</label>
                  <select
                    value={newAdminPlotVariety}
                    onChange={(e) => setNewAdminPlotVariety(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="กข43">กข43</option>
                    <option value="ขาวดอกมะลิ 105">ขาวดอกมะลิ 105</option>
                    <option value="กข6">กข6</option>
                    <option value="พิษณุโลก 2">พิษณุโลก 2</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreatePlotModal(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้างแปลงนา</Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* แท็บ 5: จัดการสมาชิก & อนุมัติโปรไฟล์ */}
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
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative block w-full sm:w-64">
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
                {isAdmin && (
                  <Button
                    type="button"
                    onClick={() => {
                      setUserModalError('');
                      setIsCreateUserOpen(true);
                    }}
                    className="min-h-10 rounded-lg px-3 text-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>เพิ่มผู้ใช้ใหม่</span>
                  </Button>
                )}
              </div>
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
                            {user.is_suspended
                              ? 'ถูกระงับชั่วคราว'
                              : user.account_status === 'PENDING_APPROVAL'
                              ? 'รออนุมัติสมัครใหม่'
                              : user.account_status === 'REJECTED'
                              ? 'ไม่อนุมัติบัญชี'
                              : user.profile_approval_status === 'PENDING'
                              ? 'รออนุมัติโปรไฟล์'
                              : user.profile_approval_status === 'REJECTED'
                              ? 'ไม่ผ่านอนุมัติ'
                              : 'ปกติ'}
                          </span>
                          {isExecutiveOrAdmin && user.account_status === 'PENDING_APPROVAL' && (
                            <div className="mt-1.5 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleApproveUserAccount(user.user_id, 'APPROVED')}
                                className="rounded bg-emerald-800 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-900"
                              >
                                อนุมัติ
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleApproveUserAccount(user.user_id, 'REJECTED')}
                                className="rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                ปฏิเสธ
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-3 font-bold text-emerald-900">
                          {getUnifiedRoleLabel(user.role, user.role_label)} ({user.role})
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
                              <option value="VICE_PRESIDENT">ประธาน / รองประธาน (VICE_PRESIDENT)</option>
                              <option value="PRESIDENT">ประธาน / รองประธาน (PRESIDENT)</option>
                              {(isAdmin || user.role === 'ADMIN') && (
                                <option value="ADMIN">แอดมินระบบ (ADMIN)</option>
                              )}
                            </select>
                            {isExecutiveOrAdmin && user.user_id !== activeActor.userId && (
                              <button
                                type="button"
                                disabled={user.role === 'ADMIN' && !isAdmin}
                                onClick={() => void handleToggleUserSuspend(user)}
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-40 ${
                                  user.is_suspended
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                                    : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                }`}
                              >
                                {user.is_suspended ? 'ปลดระงับ' : 'ระงับ'}
                              </button>
                            )}
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditUserModal(user)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
                                >
                                  <Pencil className="h-3 w-3" />
                                  <span>แก้ไข</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={user.user_id === activeActor.userId}
                                  onClick={() => {
                                    setUserModalError('');
                                    setConfirmDeleteUser(user);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>ลบ</span>
                                </button>
                              </>
                            )}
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

        {showCreatePlotModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreatePlotModal(false)}>
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h3 className="font-heading text-base font-bold text-stone-950">สร้างแปลงนาใหม่</h3>
                <button type="button" onClick={() => setShowCreatePlotModal(false)} className="rounded p-1 text-stone-500">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newAdminPlotName.trim()) return;
                  await handleCreateNewPlot(newAdminPlotName.trim(), newAdminPlotVariety);
                  setNewAdminPlotName('');
                  setShowCreatePlotModal(false);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="mb-1 block font-bold text-stone-700">ชื่อแปลงนา *</label>
                  <Input
                    required
                    value={newAdminPlotName}
                    onChange={(e) => setNewAdminPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมเหนือ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">พันธุ์ข้าว</label>
                  <select
                    value={newAdminPlotVariety}
                    onChange={(e) => setNewAdminPlotVariety(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="กข43">กข43</option>
                    <option value="ขาวดอกมะลิ 105">ขาวดอกมะลิ 105</option>
                    <option value="กข6">กข6</option>
                    <option value="พิษณุโลก 2">พิษณุโลก 2</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreatePlotModal(false)}>ยกเลิก</Button>
                  <Button type="submit">สร้างแปลงนา</Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Modal: เพิ่มผู้ใช้ใหม่ (แอดมินเท่านั้น) */}
      {isCreateUserOpen && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="font-heading text-base font-bold text-stone-950">เพิ่มบัญชีผู้ใช้ใหม่</h3>
              <button
                type="button"
                aria-label="ปิดหน้าต่าง"
                onClick={() => setIsCreateUserOpen(false)}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateUser(e)} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-stone-700">ชื่อ - นามสกุล *</label>
                <Input
                  required
                  value={createUserForm.name}
                  onChange={(e) => setCreateUserForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="เช่น นายสมชาย ใจดี"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-bold text-stone-700">รหัสสมาชิก (ถ้ามี)</label>
                  <Input
                    value={createUserForm.member_id}
                    onChange={(e) => setCreateUserForm((p) => ({ ...p, member_id: e.target.value }))}
                    placeholder="เว้นว่างเพื่อสร้างอัตโนมัติ"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">บทบาท</label>
                  <select
                    value={createUserForm.role}
                    onChange={(e) =>
                      setCreateUserForm((p) => ({ ...p, role: e.target.value as UserRole }))
                    }
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="FARMER">เกษตรกรเครือข่าย</option>
                    <option value="MEMBER">สมาชิกองค์กร</option>
                    <option value="VICE_PRESIDENT">ประธาน / รองประธาน (2)</option>
                    <option value="PRESIDENT">ประธาน / รองประธาน (1)</option>
                    <option value="ADMIN">แอดมินระบบ</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-bold text-stone-700">เบอร์โทรศัพท์</label>
                  <Input
                    value={createUserForm.phone}
                    onChange={(e) => setCreateUserForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="08xxxxxxxx"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">อีเมล</label>
                  <Input
                    type="email"
                    value={createUserForm.email}
                    onChange={(e) => setCreateUserForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="name@example.com"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-stone-700">รหัสผ่านเริ่มต้น *</label>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={createUserForm.password}
                  onChange={(e) => setCreateUserForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                />
              </div>
              {userModalError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                  {userModalError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateUserOpen(false)}>
                  ยกเลิก
                </Button>
                <Button type="submit" disabled={isSavingUser}>
                  {isSavingUser ? 'กำลังบันทึก...' : 'เพิ่มผู้ใช้'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: แก้ไขข้อมูลผู้ใช้ (แอดมินเท่านั้น) */}
      {editingUser && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="font-heading text-base font-bold text-stone-950">
                แก้ไขข้อมูลผู้ใช้: {editingUser.name}
              </h3>
              <button
                type="button"
                aria-label="ปิดหน้าต่าง"
                onClick={() => setEditingUser(null)}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveEditUser(e)} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-stone-700">ชื่อ - นามสกุล *</label>
                <Input
                  required
                  value={editUserForm.name}
                  onChange={(e) => setEditUserForm((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-bold text-stone-700">รหัสสมาชิก *</label>
                  <Input
                    required
                    value={editUserForm.member_id}
                    onChange={(e) => setEditUserForm((p) => ({ ...p, member_id: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">บทบาท</label>
                  <select
                    value={editUserForm.role}
                    onChange={(e) =>
                      setEditUserForm((p) => ({ ...p, role: e.target.value as UserRole }))
                    }
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="FARMER">เกษตรกรเครือข่าย</option>
                    <option value="MEMBER">สมาชิกองค์กร</option>
                    <option value="VICE_PRESIDENT">ประธาน / รองประธาน (2)</option>
                    <option value="PRESIDENT">ประธาน / รองประธาน (1)</option>
                    <option value="ADMIN">แอดมินระบบ</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-bold text-stone-700">เบอร์โทรศัพท์</label>
                  <Input
                    value={editUserForm.phone}
                    onChange={(e) => setEditUserForm((p) => ({ ...p, phone: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">อีเมล</label>
                  <Input
                    type="email"
                    value={editUserForm.email}
                    onChange={(e) => setEditUserForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-bold text-stone-700">สถานะบัญชี</label>
                  <select
                    value={editUserForm.account_status}
                    onChange={(e) =>
                      setEditUserForm((p) => ({
                        ...p,
                        account_status: e.target.value as 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED',
                      }))
                    }
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="APPROVED">อนุมัติแล้ว (APPROVED)</option>
                    <option value="PENDING_APPROVAL">รออนุมัติ (PENDING)</option>
                    <option value="REJECTED">ไม่อนุมัติ (REJECTED)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-stone-700">รหัสผ่านใหม่ (ไม่เปลี่ยนเว้นว่าง)</label>
                  <Input
                    type="password"
                    minLength={6}
                    value={editUserForm.password}
                    onChange={(e) => setEditUserForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="เว้นว่างหากไม่เปลี่ยน"
                  />
                </div>
              </div>
              {userModalError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                  {userModalError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>
                  ยกเลิก
                </Button>
                <Button type="submit" disabled={isSavingUser}>
                  {isSavingUser ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: ยืนยันการลบผู้ใช้ */}
      {confirmDeleteUser && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3">
            <h3 className="font-heading text-base font-bold text-rose-700">ยืนยันลบบัญชีผู้ใช้</h3>
            <p className="text-xs text-stone-700 leading-relaxed">
              ต้องการลบบัญชี <strong>{confirmDeleteUser.name}</strong> ({confirmDeleteUser.member_id}) ถาวรใช่หรือไม่? การลบไม่สามารถกู้คืนได้
            </p>
            {userModalError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {userModalError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setConfirmDeleteUser(null)}>
                ยกเลิก
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isSavingUser}
                onClick={() => void handleDeleteUser()}
              >
                {isSavingUser ? 'กำลังลบ...' : 'ลบบัญชีถาวร'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
