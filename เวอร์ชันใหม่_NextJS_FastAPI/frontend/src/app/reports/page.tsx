"use client";

import { Input, Textarea } from '../../components/ui/form-controls';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  Folder,
  FolderOpen,
  Forward,
  HelpCircle,
  MapPin,
  MessageSquare,
  Pin,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import AppShell from '../../components/AppShell';
import WorkflowStepList from '../../components/WorkflowStepList';
import { formatDynamicThaiArea } from '../../utils/plotGeometry';
import { useThungLom } from '../../context/ThungLomContext';
import {
  EscalationMode,
  ISSUE_WORKFLOW_STAGES,
  IssueOrSystemFeedbackReport,
  IssueStatus,
  IssueTargetAudience,
  MAP_ALERT_VISIBILITY_META,
  MapAlertVisibility,
  canEscalateIssue,
  canReviewIssueAsMember,
  canUpdateIssueStatus,
  canViewIssueReport,
  normalizeIssueWorkflowStage,
} from '../../types/thunglom';

function makeIssueSampleSvg(bg1: string, bg2: string, title: string, subtitle: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
    <defs><linearGradient id="ig" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="640" height="360" fill="url(#ig)"/>
    <text x="36" y="155" fill="#ffffff" font-family="sans-serif" font-size="30" font-weight="800">${title}</text>
    <text x="36" y="205" fill="rgba(255,255,255,0.92)" font-family="sans-serif" font-size="20">${subtitle}</text>
    <text x="36" y="325" fill="rgba(255,255,255,0.8)" font-family="sans-serif" font-size="14">หลักฐานภาพถ่ายจากแปลงนา • บ้านทุ่งล้อม ม.9</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const ISSUE_SAMPLE_PHOTOS = {
  DISEASE: makeIssueSampleSvg('#991b1b', '#dc2626', 'ภาพอาการโรคพืช / แมลงศัตรูข้าว', 'พบใบจุดสีน้ำตาลและเพลี้ยกระโดดบริเวณขอบแปลง'),
  SEEDLING: makeIssueSampleSvg('#065f46', '#10b981', 'ภาพแปลงขอรับต้นกล้าสนับสนุน', 'พื้นที่นาเตรียมพร้อมรอรับต้นกล้าพันธุ์ดี ม.9'),
};

const STARRED_STORAGE_KEY = 'thunglom_starred_issues_v1';

type StatusFilter = 'ALL' | 'PENDING' | 'REVIEWING' | 'RESOLVED' | 'ESCALATED' | 'STARRED';

type ReportCategoryTab = 'ALL' | 'PLOT_ISSUE' | 'PLOT_REPORT' | 'PIN_REPORT' | 'CONTENT_REPORT';

function classifyReportCategory(issueType: string): {
  key: Exclude<ReportCategoryTab, 'ALL'>;
  label: string;
  badgeClass: string;
} {
  const t = issueType || '';
  if (t.includes('รายงานแปลงนา')) {
    return {
      key: 'PLOT_REPORT',
      label: 'รีพอตแปลงนา',
      badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    };
  }
  if (t.includes('หมุด')) {
    return {
      key: 'PIN_REPORT',
      label: 'รีพอตหมุดบริการ',
      badgeClass: 'border-sky-300 bg-sky-50 text-sky-900',
    };
  }
  if (t.includes('บันทึก') || t.includes('กระทู้')) {
    return {
      key: 'CONTENT_REPORT',
      label: 'รีพอตบันทึก/กระทู้',
      badgeClass: 'border-indigo-300 bg-indigo-50 text-indigo-900',
    };
  }
  return {
    key: 'PLOT_ISSUE',
    label: 'ปัญหาแปลงนา/คำร้อง',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
  };
}

interface PendingActionConfirm {
  issueId: string;
  issueTitle: string;
  actionLabel: string;
  warningText: string;
  onConfirm: () => Promise<void> | void;
}

export default function IssueReportsPage() {
  const {
    activeActor,
    plots,
    servicePins,
    selectedPlot,
    issueReports,
    setStatusBanner,
    handleSubmitIssueReport,
    handleMemberReviewIssue,
    handleUpdateIssueStatus,
    handleEditIssueDetails,
    handleAddIssueReply,
    handleAddIssueCustomStep,
    handleUpdateIssueCustomStep,
    handleEscalateIssueToPresident,
    handleDeleteIssueReport,
    handleApprovePlot,
    handleSelectPlot,
  } = useThungLom();
  const prefersReducedMotion = useReducedMotion();

  const [issueAudience, setIssueAudience] = useState<IssueTargetAudience>('GROUP_ORG');
  const [reportMode, setReportMode] = useState<'OWN_PLOT' | 'SEARCH_REPORT'>('OWN_PLOT');
  const [searchTargetQuery, setSearchTargetQuery] = useState<string>('');
  const [selectedServiceTargetId, setSelectedServiceTargetId] = useState<string>('');
  const [issuePlotId, setIssuePlotId] = useState<string>(selectedPlot.id);
  const [issueType, setIssueType] = useState<string>('โรคใบไหม้ / โรคใบจุดสีน้ำตาล');
  const [issueSeverity, setIssueSeverity] = useState<string>('ปานกลาง (ต้องรีบดูแล)');
  const [issueDetail, setIssueDetail] = useState<string>('');
  const [issueSolution, setIssueSolution] = useState<string>('');
  const [issuePhotoUrl, setIssuePhotoUrl] = useState<string>('');
  const [issueEscalationMode, setIssueEscalationMode] = useState<EscalationMode>('MANUAL');
  const [issueMapVisibility, setIssueMapVisibility] = useState<MapAlertVisibility>('MEMBERS');
  const [formError, setFormError] = useState<string>('');

  // สถานะเปิด-ปิดแฟ้มแต่ละรายการ (Accordion Folder UI)
  const [openFolderIds, setOpenFolderIds] = useState<Record<string, boolean>>({});
  // ติดดาวติดตามปัญหาแยกรายผู้ใช้งาน
  const [starredIds, setStarredIds] = useState<string[]>([]);
  // โหมดแก้ไขรายละเอียดแฟ้มปัญหา
  const [editingIssueId, setEditingIssueId] = useState<string | null>(null);
  const [editDetailDraft, setEditDetailDraft] = useState<string>('');
  const [editSolutionDraft, setEditSolutionDraft] = useState<string>('');
  const [editSeverityDraft, setEditSeverityDraft] = useState<string>('');
  const [editMapVisibilityDraft, setEditMapVisibilityDraft] = useState<MapAlertVisibility>('MEMBERS');
  // กล่องแจ้งเตือนยืนยันก่อนดำเนินการ
  const [pendingConfirm, setPendingConfirm] = useState<PendingActionConfirm | null>(null);

  // สถานะคัดกรองรายรายการ
  const [reviewModeByIssue, setReviewModeByIssue] = useState<Record<string, EscalationMode>>({});
  const [reviewNoteByIssue, setReviewNoteByIssue] = useState<Record<string, string>>({});
  const [manualConfirmByIssue, setManualConfirmByIssue] = useState<Record<string, boolean>>({});
  const [solutionDraftByIssue, setSolutionDraftByIssue] = useState<Record<string, string>>({});
  const [replyDraftByIssue, setReplyDraftByIssue] = useState<Record<string, string>>({});
  const [replyKindByIssue, setReplyKindByIssue] = useState<Record<string, 'QUESTION' | 'ANSWER' | 'COMMENT'>>({});
  const [replyPinnedByIssue, setReplyPinnedByIssue] = useState<Record<string, boolean>>({});

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [selectedIssueIds, setSelectedIssueIds] = useState<string[]>([]);
  const isExecutiveOrAdmin = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role);
  const [categoryTab, setCategoryTab] = useState<ReportCategoryTab>('ALL');
  const [showPendingPlotsTab, setShowPendingPlotsTab] = useState<boolean>(false);
  const [rejectPlotIdInReports, setRejectPlotIdInReports] = useState<string | null>(null);
  const [rejectPlotReasonInReports, setRejectPlotReasonInReports] = useState<string>('');
  const canReviewPendingPlots = ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(
    activeActor.role
  );
  const pendingApprovalPlots = useMemo(
    () => plots.filter((p) => !p.archived && p.approvalStatus === 'PENDING'),
    [plots]
  );
  const [audienceFilter, setAudienceFilter] = useState<'ALL' | IssueTargetAudience>('ALL');
  const [mobileReportTab, setMobileReportTab] = useState<'CREATE' | 'TRACK'>('CREATE');

  useEffect(() => {
    if (selectedPlot?.id) {
      setIssuePlotId(selectedPlot.id);
    }
  }, [selectedPlot?.id]);

  // โหลดรายการที่ติดดาวของผู้ใช้ปัจจุบัน
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`${STARRED_STORAGE_KEY}_${activeActor.userId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setStarredIds(parsed);
        else setStarredIds([]);
      } else {
        setStarredIds([]);
      }
    } catch {
      setStarredIds([]);
    }
  }, [activeActor.userId]);

  const toggleStarIssue = (issueId: string, issueTitle: string) => {
    setStarredIds((prev) => {
      const exists = prev.includes(issueId);
      const next = exists ? prev.filter((id) => id !== issueId) : [...prev, issueId];
      try {
        window.localStorage.setItem(
          `${STARRED_STORAGE_KEY}_${activeActor.userId}`,
          JSON.stringify(next)
        );
      } catch {
        // ignore storage error
      }
      setStatusBanner(
        exists
          ? `ยกเลิกการติดดาวติดตาม "${issueTitle}" แล้ว`
          : `ติดดาวติดตามปัญหา "${issueTitle}" เรียบร้อยแล้ว`
      );
      return next;
    });
  };

  const toggleFolder = (issueId: string) => {
    setOpenFolderIds((prev) => ({
      ...prev,
      [issueId]: !prev[issueId],
    }));
  };

  const isMemberReviewer = canReviewIssueAsMember(activeActor);
  const isEscalator = canEscalateIssue(activeActor);
  const isExecutive = ['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(activeActor.role);
  const canConfigureRoutingAndAlert = isMemberReviewer || isExecutive;

  const selectedSourcePlot = useMemo(
    () => plots.find((p) => p.id === issuePlotId) ?? selectedPlot,
    [plots, issuePlotId, selectedPlot]
  );

  const visibleIssueReports = useMemo(
    () => issueReports.filter((item) => canViewIssueReport(activeActor, item)),
    [issueReports, activeActor]
  );

  const summary = useMemo(() => {
    return {
      pending: visibleIssueReports.filter((i) => i.status === 'รอดำเนินการ').length,
      reviewing: visibleIssueReports.filter(
        (i) => i.status === 'กำลังตรวจสอบ' || i.status === 'กำลังติดตาม'
      ).length,
      resolved: visibleIssueReports.filter((i) => i.status === 'แก้ไขแล้ว').length,
      escalated: visibleIssueReports.filter((i) => Boolean(i.escalatedToPresident)).length,
      starred: visibleIssueReports.filter((i) => starredIds.includes(i.id)).length,
    };
  }, [visibleIssueReports, starredIds]);

  const filteredIssues = useMemo(() => {
    return visibleIssueReports.filter((item) => {
      if (categoryTab !== 'ALL' && classifyReportCategory(item.issueType).key !== categoryTab) {
        return false;
      }
      if (audienceFilter !== 'ALL' && item.targetAudience !== audienceFilter) return false;
      if (statusFilter === 'STARRED' && !starredIds.includes(item.id)) return false;
      if (statusFilter === 'PENDING' && item.status !== 'รอดำเนินการ') return false;
      if (
        statusFilter === 'REVIEWING' &&
        item.status !== 'กำลังตรวจสอบ' &&
        item.status !== 'กำลังติดตาม'
      )
        return false;
      if (statusFilter === 'RESOLVED' && item.status !== 'แก้ไขแล้ว') return false;
      if (statusFilter === 'ESCALATED' && !item.escalatedToPresident) return false;
      return true;
    });
  }, [visibleIssueReports, categoryTab, audienceFilter, statusFilter, starredIds]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { validateAndReadImageFile } = await import('../../lib/imageValidation');
    const result = await validateAndReadImageFile(file, {
      allowedFormats: ['JPEG', 'PNG', 'WEBP'],
      maxSizeMb: 5,
    });
    if (!result.valid || !result.dataUrl) {
      setFormError(result.error || 'ไฟล์ภาพไม่ถูกต้อง');
      e.target.value = '';
      return;
    }
    setIssuePhotoUrl(result.dataUrl);
    setFormError('');
  };

  const resetSubmitForm = () => {
    setIssueDetail('');
    setIssueSolution('');
    setIssuePhotoUrl('');
    setFormError('');
  };

  const actorShortName = activeActor.name.split(' (')[0].trim();
  const ownPlots = useMemo(
    () =>
      plots.filter(
        (p) =>
          !p.archived &&
          (p.ownerName === activeActor.name || p.ownerName === actorShortName)
      ),
    [plots, activeActor.name, actorShortName]
  );
  const searchNeedle = searchTargetQuery.trim().toLowerCase();
  const matchedPlotsForReport = useMemo(() => {
    const active = plots.filter((p) => !p.archived);
    if (!searchNeedle) return active.slice(0, 8);
    return active
      .filter(
        (p) =>
          p.name.toLowerCase().includes(searchNeedle) ||
          (p.ownerName || '').toLowerCase().includes(searchNeedle)
      )
      .slice(0, 12);
  }, [plots, searchNeedle]);
  const matchedPinsForReport = useMemo(() => {
    if (!searchNeedle) return servicePins.slice(0, 6);
    return servicePins
      .filter(
        (pin) =>
          pin.name.toLowerCase().includes(searchNeedle) ||
          (pin.ownerName || '').toLowerCase().includes(searchNeedle)
      )
      .slice(0, 10);
  }, [servicePins, searchNeedle]);
  const selectedServiceTarget = useMemo(
    () => servicePins.find((p) => p.id === selectedServiceTargetId) ?? null,
    [servicePins, selectedServiceTargetId]
  );

  useEffect(() => {
    if (reportMode === 'OWN_PLOT' && ownPlots.length > 0 && !ownPlots.some((p) => p.id === issuePlotId)) {
      setIssuePlotId(ownPlots[0].id);
    }
  }, [reportMode, ownPlots, issuePlotId]);

  const onSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (reportMode === 'OWN_PLOT' && ownPlots.length === 0) {
      setFormError('ยังไม่พบแปลงนาที่เป็นชื่อของคุณ กรุณาเปลี่ยนไปใช้โหมด "รีพอตแปลง / บริการอื่น"');
      return;
    }
    if (reportMode === 'SEARCH_REPORT' && !selectedServiceTarget && !issuePlotId) {
      setFormError('กรุณาค้นหาและเลือกแปลงนาหรือหมุดบริการที่ต้องการรีพอต');
      return;
    }
    if (!issueDetail.trim()) {
      setFormError('กรุณากรอกรายละเอียดปัญหาหรือสิ่งที่ต้องการขอรับความช่วยเหลือ');
      return;
    }
    const isSeedlingRequest =
      issueType.includes('ขอรับต้นกล้า') || issueType.includes('เมล็ดพันธุ์สนับสนุน');
    if (
      reportMode === 'OWN_PLOT' &&
      (activeActor.role === 'FARMER' || isSeedlingRequest) &&
      !issuePhotoUrl
    ) {
      setFormError(
        'กรุณาแนบรูปภาพหลักฐานจากแปลงนา (หรือกดปุ่มใช้ภาพตัวอย่างด้านบน) ก่อนส่งคำร้องแจ้งปัญหาหรือขอรับต้นกล้า'
      );
      return;
    }
    const submitPlotId =
      reportMode === 'SEARCH_REPORT' && selectedServiceTarget
        ? ownPlots[0]?.id || plots[0]?.id || issuePlotId
        : issuePlotId;
    const submitDetail =
      reportMode === 'SEARCH_REPORT' && selectedServiceTarget
        ? `[รีพอตหมุดบริการ: ${selectedServiceTarget.name}] ${issueDetail.trim()}`
        : issueDetail;
    const ok = await handleSubmitIssueReport({
      plotId: submitPlotId,
      targetAudience: issueAudience,
      issueType,
      severity: issueSeverity,
      detail: submitDetail,
      solution: issueSolution,
      photoUrl: issuePhotoUrl || undefined,
      escalationMode: canConfigureRoutingAndAlert ? issueEscalationMode : 'MANUAL',
      mapAlertVisibility: canConfigureRoutingAndAlert ? issueMapVisibility : 'MEMBERS',
    });
    if (ok) {
      resetSubmitForm();
      setSearchTargetQuery('');
      setSelectedServiceTargetId('');
    }
  };

  const startEditingIssue = (item: IssueOrSystemFeedbackReport) => {
    setEditingIssueId(item.id);
    setEditDetailDraft(item.detail);
    setEditSolutionDraft(item.solution);
    setEditSeverityDraft(item.severity);
    setEditMapVisibilityDraft(item.mapAlertVisibility ?? 'MEMBERS');
    setOpenFolderIds((prev) => ({ ...prev, [item.id]: true }));
  };

  const canEditIssue = (item: IssueOrSystemFeedbackReport) => {
    const actorShortName = activeActor.name.split(' (')[0].trim();
    return (
      isExecutive ||
      isMemberReviewer ||
      item.ownerMemberId === activeActor.memberId ||
      item.ownerName === actorShortName
    );
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* ส่วนหัวแฟ้มรายงานปัญหาและสถิติ */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-amber-800 block">
                ศูนย์แฟ้มรับแจ้งปัญหาแปลงนา คัดกรองโดยสมาชิกกลุ่ม และส่งต่อถึงประธานและรองประธาน
              </span>
              <h1 className="mt-1 font-heading text-xl sm:text-2xl font-bold text-stone-950">
                แฟ้มแจ้งปัญหาโรคพืช ขอรับต้นกล้า และติดตามขั้นตอนการแก้ไข 5 ระดับ
              </h1>
              <p className="mt-1 text-sm text-stone-700">
                กดเปิด-ปิดแต่ละแฟ้มเพื่อดูรายละเอียด ติดดาวติดตามปัญหาที่สำคัญ และมีระบบแจ้งเตือนยืนยันพร้อมปุ่มแก้ไขหรือยกเลิกทุกขั้นตอน
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'STARRED' ? 'ALL' : 'STARRED')}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                statusFilter === 'STARRED'
                  ? 'border-amber-500 bg-amber-100 text-amber-950 ring-2 ring-amber-300'
                  : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <Star className="h-4 w-4 fill-amber-500 text-amber-600" />
              <span>แฟ้มที่ติดดาวติดตาม • {summary.starred}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'PENDING' ? 'ALL' : 'PENDING')}
              className={`rounded-xl border p-4 text-left transition ${
                statusFilter === 'PENDING'
                  ? 'border-rose-500 bg-rose-50 ring-2 ring-rose-300'
                  : 'border-rose-200 bg-rose-50/60 hover:bg-rose-50'
              }`}
            >
              <div className="text-sm font-bold text-rose-800">รอดำเนินการ</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-rose-900">
                {summary.pending}
              </div>
              <div className="mt-0.5 text-xs text-rose-700">รอสมาชิกกลุ่มตรวจสอบ</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'REVIEWING' ? 'ALL' : 'REVIEWING')}
              className={`rounded-xl border p-4 text-left transition ${
                statusFilter === 'REVIEWING'
                  ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-300'
                  : 'border-amber-200 bg-amber-50/60 hover:bg-amber-50'
              }`}
            >
              <div className="text-sm font-bold text-amber-900">กำลังตรวจสอบ</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-amber-950">
                {summary.reviewing}
              </div>
              <div className="mt-0.5 text-xs text-amber-800">กำลังดำเนินการแก้ไข</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'RESOLVED' ? 'ALL' : 'RESOLVED')}
              className={`rounded-xl border p-4 text-left transition ${
                statusFilter === 'RESOLVED'
                  ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-300'
                  : 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50'
              }`}
            >
              <div className="text-sm font-bold text-emerald-900">แก้ไขแล้ว</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-emerald-950">
                {summary.resolved}
              </div>
              <div className="mt-0.5 text-xs text-emerald-800">ปิดแฟ้มเรียบร้อยแล้ว</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'ESCALATED' ? 'ALL' : 'ESCALATED')}
              className={`rounded-xl border p-4 text-left transition ${
                statusFilter === 'ESCALATED'
                  ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-300'
                  : 'border-sky-200 bg-sky-50/60 hover:bg-sky-50'
              }`}
            >
              <div className="text-sm font-bold text-sky-900">ส่งต่อถึงประธานและรองประธาน</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-sky-950">
                {summary.escalated}
              </div>
              <div className="mt-0.5 text-xs text-sky-800">ผ่านสมาชิกตรวจและส่งต่อผู้บริหารแล้ว</div>
            </button>
          </div>
        </section>

        {/* สลับแท็บบนมือถือ (< lg): แจ้งปัญหาใหม่ | ติดตามแฟ้ม */}
        <div className="lg:hidden inline-flex w-full rounded-xl border border-stone-300 bg-stone-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMobileReportTab('CREATE')}
            className={`flex-1 min-h-11 rounded-lg px-3 py-2 transition ${
              mobileReportTab === 'CREATE'
                ? 'bg-emerald-900 text-white shadow-xs'
                : 'text-stone-700'
            }`}
          >
            + แจ้งปัญหา / ขอต้นกล้า
          </button>
          <button
            type="button"
            onClick={() => setMobileReportTab('TRACK')}
            className={`flex-1 min-h-11 rounded-lg px-3 py-2 transition ${
              mobileReportTab === 'TRACK'
                ? 'bg-emerald-900 text-white shadow-xs'
                : 'text-stone-700'
            }`}
          >
            ติดตามแฟ้ม ({summary.pending + summary.reviewing + summary.resolved + summary.escalated})
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* ฝั่งซ้าย 5 คอลัมน์: ฟอร์มเปิดแฟ้มแจ้งปัญหาใหม่ */}
          <section className={`${mobileReportTab === 'CREATE' ? 'block' : 'hidden lg:block'} rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs lg:col-span-5 space-y-4`}>
            <div className="border-b border-stone-100 pb-3">
              <h2 className="font-heading text-lg font-bold text-stone-950">
                สร้างแฟ้มแจ้งปัญหาหรือขอรับต้นกล้าใหม่
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                {canConfigureRoutingAndAlert
                  ? 'เลือกแปลงนา แนบรูปภาพ และกำหนดรูปแบบการส่งต่อถึงประธานและรองประธาน'
                  : 'เลือกแปลงนา แนบรูปภาพ และระบุปัญหาหรือคำถามเพื่อส่งให้สมาชิกกลุ่มตรวจสอบ'}
              </p>
            </div>

            <form onSubmit={onSubmitIssue} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setIssueAudience('GROUP_ORG');
                    setIssueType('โรคใบไหม้ / โรคใบจุดสีน้ำตาล');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border-2 p-3 text-sm font-bold transition ${
                    issueAudience === 'GROUP_ORG'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4 text-emerald-800" />
                  <span>แจ้งกลุ่ม / ขอต้นกล้า</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIssueAudience('SYSTEM_ADMIN');
                    setIssueType('แจ้งปัญหาระบบ / พิกัดแผนที่คลาดเคลื่อน');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border-2 p-3 text-sm font-bold transition ${
                    issueAudience === 'SYSTEM_ADMIN'
                      ? 'border-blue-700 bg-blue-50 text-blue-950'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Wrench className="h-4 w-4 text-blue-800" />
                  <span>แจ้งแอดมินระบบ</span>
                </button>
              </div>

              <div className="space-y-2.5">
                <label className="block font-bold text-stone-800">
                  1. เลือกรูปแบบการแจ้ง:
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReportMode('OWN_PLOT');
                      setSelectedServiceTargetId('');
                      if (ownPlots[0]) setIssuePlotId(ownPlots[0].id);
                    }}
                    className={`rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition ${
                      reportMode === 'OWN_PLOT'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span className="block">แจ้งปัญหาแปลงตัวเอง</span>
                    <span className="block text-[11px] font-normal opacity-80">เลือกได้เฉพาะแปลงของคุณ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportMode('SEARCH_REPORT')}
                    className={`rounded-xl border-2 px-3 py-2 text-left text-xs font-bold transition ${
                      reportMode === 'SEARCH_REPORT'
                        ? 'border-sky-700 bg-sky-50 text-sky-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <span className="block">รีพอตแปลง / บริการอื่น</span>
                    <span className="block text-[11px] font-normal opacity-80">ค้นหาจากชื่อแปลงหรือบริการ</span>
                  </button>
                </div>

                {reportMode === 'OWN_PLOT' ? (
                  ownPlots.length > 0 ? (
                    <select
                      value={issuePlotId}
                      onChange={(e) => setIssuePlotId(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900"
                    >
                      {ownPlots.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.rai} ไร่ {p.ngan} งาน)
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-900">
                      ยังไม่พบแปลงนาที่เป็นชื่อของคุณ ({actorShortName}) กรุณาเลือกโหมด &ldquo;รีพอตแปลง / บริการอื่น&rdquo; แทนครับ
                    </div>
                  )
                ) : (
                  <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/40 p-2.5">
                    <Input
                      type="text"
                      value={searchTargetQuery}
                      onChange={(e) => setSearchTargetQuery(e.target.value)}
                      placeholder="พิมพ์ชื่อแปลงนา หรือชื่อบริการเพื่อค้นหา..."
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900"
                    />
                    <div className="max-h-44 overflow-y-auto space-y-1 text-xs">
                      {matchedPlotsForReport.length > 0 && (
                        <div className="px-1 pt-0.5 text-[10.5px] font-bold text-stone-500">แปลงนา</div>
                      )}
                      {matchedPlotsForReport.map((p) => {
                        const active = !selectedServiceTargetId && issuePlotId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSelectedServiceTargetId('');
                              setIssuePlotId(p.id);
                            }}
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition ${
                              active
                                ? 'border-emerald-700 bg-emerald-50 font-bold text-emerald-950'
                                : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                            }`}
                          >
                            <span className="block truncate">{p.name}</span>
                            <span className="block text-[10.5px] font-normal text-stone-500">
                              เจ้าของ: {p.ownerName || 'สมาชิก'} • {p.rai} ไร่ {p.ngan} งาน
                            </span>
                          </button>
                        );
                      })}
                      {matchedPinsForReport.length > 0 && (
                        <div className="px-1 pt-1.5 text-[10.5px] font-bold text-stone-500">หมุดบริการชุมชน</div>
                      )}
                      {matchedPinsForReport.map((pin) => {
                        const active = selectedServiceTargetId === pin.id;
                        return (
                          <button
                            key={pin.id}
                            type="button"
                            onClick={() => setSelectedServiceTargetId(pin.id)}
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition ${
                              active
                                ? 'border-sky-700 bg-sky-100 font-bold text-sky-950'
                                : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                            }`}
                          >
                            <span className="block truncate">{pin.name}</span>
                            <span className="block text-[10.5px] font-normal text-stone-500">
                              ผู้ให้บริการ: {pin.ownerName || 'สมาชิก'}
                            </span>
                          </button>
                        );
                      })}
                      {matchedPlotsForReport.length === 0 && matchedPinsForReport.length === 0 && (
                        <div className="px-2 py-2 text-center text-[11px] text-stone-500">
                          ไม่พบแปลงนาหรือบริการที่ตรงกับ &ldquo;{searchTargetQuery}&rdquo;
                        </div>
                      )}
                    </div>
                    {selectedServiceTarget && (
                      <div className="text-[11px] font-bold text-sky-800">
                        กำลังรีพอตบริการ: {selectedServiceTarget.name}
                      </div>
                    )}
                  </div>
                )}

                {reportMode === 'OWN_PLOT' && selectedSourcePlot?.points?.[0] && (
                  <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>
                      พิกัดแปลง: {selectedSourcePlot.points[0][0].toFixed(5)},{' '}
                      {selectedSourcePlot.points[0][1].toFixed(5)}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-stone-800 mb-1.5">2. ประเภทเรื่อง:</label>
                  <select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-semibold text-stone-900"
                  >
                    <option value="โรคใบไหม้ / โรคใบจุดสีน้ำตาล">โรคใบไหม้ / โรคใบจุดสีน้ำตาล</option>
                    <option value="ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน">ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน</option>
                    <option value="เพลี้ยไฟ / เพลี้ยกระโดดสีน้ำตาล">เพลี้ยไฟ / เพลี้ยกระโดดสีน้ำตาล</option>
                    <option value="ฝนแล้ง / ขาดแคลนน้ำในแปลง">ฝนแล้ง / ขาดแคลนน้ำในแปลง</option>
                    <option value="หอยเชอรี่กัดกินต้นกล้า">หอยเชอรี่กัดกินต้นกล้า</option>
                    <option value="แจ้งปัญหาระบบ / พิกัดแผนที่คลาดเคลื่อน">แจ้งปัญหาระบบ / พิกัดแผนที่</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1.5">ระดับความเร่งด่วน:</label>
                  <select
                    value={issueSeverity}
                    onChange={(e) => setIssueSeverity(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-semibold text-stone-900"
                  >
                    <option value="ต่ำ (เฝ้าระวังทั่วไป)">ต่ำ (เฝ้าระวังทั่วไป)</option>
                    <option value="ปานกลาง (ต้องรีบดูแล)">ปานกลาง (ต้องรีบดูแล)</option>
                    <option value="สูง (เร่งด่วน / ระบาดหนัก)">สูง (เร่งด่วน / ระบาดหนัก)</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2.5">
                <div className="font-bold text-stone-900">
                  3. แนบรูปภาพหลักฐาน (บังคับสำหรับเกษตรกร / ขอรับต้นกล้า):
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-11 sm:min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900">
                    <Camera className="h-4 w-4" />
                    <span>ถ่ายรูปจากกล้อง / เลือกจากเครื่อง</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIssuePhotoUrl(ISSUE_SAMPLE_PHOTOS.DISEASE);
                      setFormError('');
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    ใช้ภาพโรคพืชตัวอย่าง
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIssuePhotoUrl(ISSUE_SAMPLE_PHOTOS.SEEDLING);
                      setFormError('');
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    ใช้ภาพขอต้นกล้าตัวอย่าง
                  </button>
                </div>
                {issuePhotoUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={issuePhotoUrl}
                      alt="ภาพหลักฐาน"
                      className="h-16 w-24 rounded-lg border border-stone-300 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setIssuePhotoUrl('')}
                      className="text-xs font-bold text-rose-700 hover:underline"
                    >
                      ลบรูปภาพนี้
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-stone-800 mb-1.5">
                  4. รายละเอียดปัญหาหรือสิ่งที่ต้องการขอรับความช่วยเหลือ:
                </label>
                <Textarea
                  rows={3}
                  required
                  value={issueDetail}
                  onChange={(e) => setIssueDetail(e.target.value)}
                  placeholder="ระบุอาการที่พบในแปลง หรือจำนวนต้นกล้าที่ต้องการขอรับการสนับสนุน..."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-800 mb-1.5">
                  แนวทางเบื้องต้น (ถ้ามี):
                </label>
                <Input
                  type="text"
                  value={issueSolution}
                  onChange={(e) => setIssueSolution(e.target.value)}
                  placeholder="เช่น ระบายน้ำออกแล้ว หรือต้องการให้เจ้าหน้าที่เข้ามาตรวจแปลง"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900"
                />
              </div>

              {canConfigureRoutingAndAlert && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-2">
                  <div className="font-bold text-rose-950 text-xs">
                    5. ใครเห็นจุดแดงบนแผนที่ได้บ้าง?
                  </div>
                  <div className="grid grid-cols-1 gap-2 text-xs">
                    {(
                      [
                        { key: 'FARMER' as MapAlertVisibility, label: 'เจ้าของแปลงกับคนแจ้ง', desc: 'คนอื่นไม่เห็นจุดแดงนี้' },
                        { key: 'MEMBERS' as MapAlertVisibility, label: 'คนในกลุ่มทั้งหมด', desc: 'ซ่อนจากคนนอก/ผู้เยี่ยมชม' },
                        { key: 'LEADERS' as MapAlertVisibility, label: 'ประธาน รองประธาน และแอดมิน', desc: 'ซ่อนจากคนอื่นทั้งหมด' },
                      ]
                    ).map((item) => {
                      const active = issueMapVisibility === item.key;
                      return (
                        <label
                          key={item.key}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 font-semibold ${
                            active
                              ? 'border-rose-700 bg-rose-100 text-rose-950'
                              : 'border-stone-200 bg-white text-stone-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="issueMapVisibility"
                            value={item.key}
                            checked={active}
                            onChange={() => setIssueMapVisibility(item.key)}
                            className="mt-0.5 accent-rose-700"
                          />
                          <span>
                            <span className="block font-bold">{item.label}</span>
                            <span className="block text-[11px] font-normal opacity-80">{item.desc}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {formError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-bold text-rose-800">
                  {formError}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetSubmitForm();
                    setStatusBanner('ยกเลิกการกรอกข้อมูลและล้างแบบฟอร์มแล้ว');
                  }}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-bold text-stone-700 hover:bg-stone-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className={`flex-1 rounded-xl py-3 text-base font-bold text-white shadow-xs transition ${
                    issueAudience === 'GROUP_ORG'
                      ? 'bg-emerald-800 hover:bg-emerald-900'
                      : 'bg-blue-800 hover:bg-blue-900'
                  }`}
                >
                  {issueAudience === 'GROUP_ORG'
                    ? 'ส่งรายงานแจ้งปัญหาถึงกลุ่ม'
                    : 'ส่งแจ้งปัญหาถึงแอดมินระบบ'}
                </button>
              </div>
            </form>
          </section>

          {/* ฝั่งขวา 7 คอลัมน์: ตู้แฟ้มเปิด-ปิดรายการปัญหา */}
          <section className={`${mobileReportTab === 'TRACK' ? 'block' : 'hidden lg:block'} rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs lg:col-span-7 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  แฟ้มเอกสารติดตามและคัดกรองปัญหา
                </h2>
                <p className="text-sm text-stone-600">
                  คลิกที่สันแฟ้มเพื่อเปิด-ปิดอ่านรายละเอียด หรือกดปุ่มดาวเพื่อติดตามเรื่องสำคัญ
                </p>
              </div>
              <select
                aria-label="กรองตามช่องทาง"
                value={audienceFilter}
                onChange={(e) =>
                  setAudienceFilter(e.target.value as 'ALL' | IssueTargetAudience)
                }
                className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-900"
              >
                <option value="ALL">ทุกช่องทาง</option>
                <option value="GROUP_ORG">เฉพาะแจ้งกลุ่ม / ขอต้นกล้า</option>
                <option value="SYSTEM_ADMIN">เฉพาะแจ้งแอดมินระบบ</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs font-bold pb-1 border-b border-stone-100">
              {(
                [
                  ['ALL', 'ทุกหมวดหมู่'],
                  ['PLOT_ISSUE', 'ปัญหาแปลงนา / คำร้อง'],
                  ['PLOT_REPORT', 'รีพอตแปลงนา'],
                  ['PIN_REPORT', 'รีพอตหมุดบริการ'],
                  ['CONTENT_REPORT', 'รีพอตบันทึก / กระทู้'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setShowPendingPlotsTab(false);
                    setCategoryTab(key);
                  }}
                  className={`min-h-[40px] sm:min-h-0 rounded-lg px-3 py-1.5 transition ${
                    !showPendingPlotsTab && categoryTab === key
                      ? 'bg-stone-900 text-white shadow-2xs'
                      : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
              {canReviewPendingPlots && (
                <button
                  type="button"
                  onClick={() => setShowPendingPlotsTab(true)}
                  className={`min-h-[40px] sm:min-h-0 rounded-lg px-3 py-1.5 transition inline-flex items-center gap-1.5 ${
                    showPendingPlotsTab
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
                  }`}
                >
                  <span>รออนุมัติแปลง</span>
                  <span className="rounded-full bg-white/80 dark:bg-stone-900/70 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900 dark:text-amber-200">
                    {pendingApprovalPlots.length}
                  </span>
                </button>
              )}
            </div>

            {showPendingPlotsTab && canReviewPendingPlots ? (
              <div className="space-y-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-amber-950 dark:text-amber-200">
                      คิวแปลงนาที่รอตรวจสอบและอนุมัติ ({pendingApprovalPlots.length} แปลง)
                    </div>
                    <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80">
                      แยกจากขั้นตอนแจ้งปัญหา 5 ขั้นชัดเจน อนุมัติหรือไม่อนุมัติที่นี่แล้วแผนที่กับหน้าแอดมินจะอัปเดตตรงกันทันที
                    </p>
                  </div>
                </div>
                {pendingApprovalPlots.length === 0 ? (
                  <div className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-5 text-center text-stone-600 dark:text-stone-400">
                    ไม่มีแปลงนาที่รอตรวจสอบในขณะนี้
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pendingApprovalPlots.map((plot) => (
                      <div
                        key={plot.id}
                        className="rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-stone-900 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-bold text-stone-900 dark:text-stone-100">
                              {plot.name}
                            </div>
                            <div className="text-[11px] text-stone-600 dark:text-stone-400">
                              เจ้าของ: {plot.ownerName} • {formatDynamicThaiArea(plot.rai, plot.ngan, plot.wah)} • พันธุ์ {plot.riceVariety}
                            </div>
                            {plot.pendingEditReason && (
                              <div className="text-[11px] text-amber-800 dark:text-amber-300">
                                หมายเหตุการแก้ไข: {plot.pendingEditReason}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <Link
                              href="/"
                              onClick={() => handleSelectPlot(plot)}
                              className="inline-flex min-h-9 items-center gap-1 rounded-md border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2.5 py-1.5 font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700"
                            >
                              <MapPin className="h-3.5 w-3.5" />
                              <span>ดูแปลงบนแผนที่</span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                handleApprovePlot(plot.id, 'APPROVED');
                                setStatusBanner(`อนุมัติแปลง "${plot.name}" เรียบร้อยแล้ว`);
                              }}
                              className="inline-flex min-h-9 items-center rounded-md bg-emerald-800 px-3 py-1.5 font-bold text-white hover:bg-emerald-900"
                            >
                              อนุมัติ
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectPlotIdInReports(plot.id);
                                setRejectPlotReasonInReports('');
                              }}
                              className="inline-flex min-h-9 items-center rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 font-bold text-rose-800 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                            >
                              ไม่อนุมัติ
                            </button>
                          </div>
                        </div>

                        {rejectPlotIdInReports === plot.id && (
                          <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 p-2.5 space-y-2">
                            <div className="text-[11px] font-bold text-rose-900 dark:text-rose-200">
                              เหตุผล / คอมเมนต์ที่ไม่อนุมัติส่งกลับเจ้าของแปลง:
                            </div>
                            <textarea
                              rows={2}
                              value={rejectPlotReasonInReports}
                              onChange={(e) => setRejectPlotReasonInReports(e.target.value)}
                              placeholder="เช่น หมุดมุมแปลงล้ำแนวคันนา กรุณาปรับขอบเขตแล้วส่งใหม่..."
                              className="w-full rounded-md border border-rose-300 dark:border-rose-700 bg-white dark:bg-stone-900 px-2.5 py-1.5 text-xs text-stone-900 dark:text-stone-100"
                            />
                            <div className="flex items-center gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectPlotIdInReports(null);
                                  setRejectPlotReasonInReports('');
                                }}
                                className="rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1 text-[11px] font-semibold text-stone-700 dark:text-stone-300"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const reason = rejectPlotReasonInReports.trim();
                                  if (!reason) {
                                    setStatusBanner('กรุณาระบุเหตุผลก่อนกดยืนยันไม่อนุมัติ');
                                    return;
                                  }
                                  handleApprovePlot(plot.id, 'REJECTED', reason);
                                  setRejectPlotIdInReports(null);
                                  setRejectPlotReasonInReports('');
                                }}
                                className="rounded-md bg-rose-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-800"
                              >
                                ยืนยันไม่อนุมัติและส่งคอมเมนต์
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 text-xs font-bold">
              {(
                [
                  ['ALL', 'ทั้งหมด'],
                  ['STARRED', 'ที่ติดดาวติดตาม'],
                  ['PENDING', 'รอดำเนินการ'],
                  ['REVIEWING', 'กำลังตรวจสอบ'],
                  ['RESOLVED', 'แก้ไขแล้ว'],
                  ['ESCALATED', 'ส่งต่อถึงประธานและรองประธาน'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-lg px-3.5 py-2 transition ${
                    statusFilter === key
                      ? 'bg-emerald-900 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {isExecutiveOrAdmin && filteredIssues.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
                  <label className="inline-flex items-center gap-2 font-bold text-stone-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        filteredIssues.length > 0 &&
                        filteredIssues.every((iss) => selectedIssueIds.includes(iss.id))
                      }
                      onChange={(e) =>
                        setSelectedIssueIds(
                          e.target.checked ? filteredIssues.map((iss) => iss.id) : []
                        )
                      }
                      className="h-4 w-4 accent-emerald-800"
                    />
                    <span>เลือกทั้งหมด ({filteredIssues.length} รายการ)</span>
                  </label>
                  {selectedIssueIds.length > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        for (const id of selectedIssueIds) {
                          await handleDeleteIssueReport(id);
                        }
                        setSelectedIssueIds([]);
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-3 py-1.5 font-bold text-white hover:bg-rose-800"
                    >
                      <span>ลบรายการแจ้งปัญหาที่เลือก ({selectedIssueIds.length})</span>
                    </button>
                  )}
                </div>
              )}
              {filteredIssues.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-600">
                  ไม่พบแฟ้มรายการแจ้งปัญหาในหมวดที่เลือก
                </div>
              ) : (
                filteredIssues.map((item, idx) => {
                  const workflowStage = normalizeIssueWorkflowStage(item);
                  const currentStageObj =
                    ISSUE_WORKFLOW_STAGES.find((s) => s.key === workflowStage) ??
                    ISSUE_WORKFLOW_STAGES[0];
                  const currentStepNum = currentStageObj.step;

                  const formatShortThaiDate = (raw?: string | null) => {
                    if (!raw) return '';
                    const d = new Date(raw);
                    if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
                    return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
                  };

                  const currentActionSummary =
                    workflowStage === 'SUBMITTED'
                      ? 'รับเรื่องแล้ว · รอสมาชิกกลุ่มตรวจสอบเบื้องต้น'
                      : workflowStage === 'MEMBER_REVIEWED'
                      ? `สมาชิกตรวจแล้ว${item.memberReviewedBy ? ` โดย ${item.memberReviewedBy}` : ''} · รอส่งต่อผู้บริหาร`
                      : workflowStage === 'ESCALATED_TO_EXECUTIVES'
                      ? `ส่งต่อถึงประธานและรองประธานแล้ว${item.escalatedBy ? ` โดย ${item.escalatedBy}` : ''} · รอดำเนินการแก้ไข`
                      : workflowStage === 'IN_PROGRESS'
                      ? `กำลังดำเนินการแก้ไข${item.updatedBy ? ` โดย ${item.updatedBy}` : ''}`
                      : `แก้ไขเรียบร้อยแล้ว${item.updatedBy ? ` โดย ${item.updatedBy}` : ''}`;

                  const getStageDetailMeta = (stageKey: string) => {
                    if (stageKey === 'SUBMITTED') {
                      return `${item.ownerName}${item.date ? ` • ${item.date}` : ''}`;
                    }
                    if (stageKey === 'MEMBER_REVIEWED' && item.memberReviewedBy) {
                      const dt = formatShortThaiDate(item.memberReviewedAt);
                      return `${item.memberReviewedBy}${dt ? ` • ${dt}` : ''}`;
                    }
                    if (stageKey === 'ESCALATED_TO_EXECUTIVES' && item.escalatedBy) {
                      const dt = formatShortThaiDate(item.escalatedAt);
                      return `${item.escalatedBy}${dt ? ` • ${dt}` : ''}`;
                    }
                    if (stageKey === 'IN_PROGRESS' && workflowStage === 'IN_PROGRESS' && item.updatedBy) {
                      const dt = formatShortThaiDate(item.updatedAt);
                      return `${item.updatedBy}${dt ? ` • ${dt}` : ''}`;
                    }
                    if (stageKey === 'RESOLVED' && workflowStage === 'RESOLVED' && item.updatedBy) {
                      const dt = formatShortThaiDate(item.updatedAt);
                      return `${item.updatedBy}${dt ? ` • ${dt}` : ''}`;
                    }
                    return '';
                  };

                  const isPending = item.status === 'รอดำเนินการ';
                  const isResolved = item.status === 'แก้ไขแล้ว' || workflowStage === 'RESOLVED';
                  const badgeClass = isPending
                    ? 'bg-rose-100 text-rose-900 border-rose-300'
                    : isResolved
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-amber-100 text-amber-950 border-amber-300';
                  const statusLabel =
                    item.status === 'กำลังติดตาม' ? 'กำลังตรวจสอบ' : item.status;

                  const isStarred = starredIds.includes(item.id);
                  const isOpen = openFolderIds[item.id] ?? idx === 0;
                  const isEditingThis = editingIssueId === item.id;

                  const selectedReviewMode: EscalationMode =
                    reviewModeByIssue[item.id] ?? item.escalationMode ?? 'MANUAL';
                  const reviewNote = reviewNoteByIssue[item.id] ?? '';
                  const isManualConfirmed = manualConfirmByIssue[item.id] ?? true;
                  const canExecUpdate = canUpdateIssueStatus(activeActor, item);

                  const folderTopColor = isResolved
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : item.escalatedToPresident
                    ? 'border-sky-300 bg-sky-50/35'
                    : isPending
                    ? 'border-rose-300 bg-rose-50/40'
                    : 'border-amber-300 bg-amber-50/40';

                  return (
                    <article
                      key={item.id}
                      className={`overflow-hidden rounded-xl border-2 transition shadow-2xs ${folderTopColor}`}
                    >
                      {/* สันแฟ้ม (Folder Tab Header) — คลิกเพื่อเปิด/ปิดแฟ้ม */}
                      <div className="flex items-start justify-between gap-3 bg-white/90 px-4 py-3.5 border-b border-stone-200/80">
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
                            className="mt-2.5 h-4 w-4 shrink-0 accent-emerald-800"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => toggleFolder(item.id)}
                          className="flex flex-1 items-start gap-3 text-left min-w-0"
                        >
                          <div className="mt-0.5 rounded-lg bg-amber-100 p-2 text-amber-900 shrink-0 border border-amber-200">
                            {isOpen ? (
                              <FolderOpen className="h-5 w-5" />
                            ) : (
                              <Folder className="h-5 w-5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                                  classifyReportCategory(item.issueType).badgeClass
                                }`}
                              >
                                {classifyReportCategory(item.issueType).label}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}
                              >
                                {statusLabel}
                              </span>
                              <span className="rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700">
                                ขั้นที่ {currentStepNum}: {currentStageObj.shortLabel}
                              </span>
                              {item.escalatedToPresident && (
                                <span className="rounded-md border border-sky-300 bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-900">
                                  ถึงประธานและรองประธาน
                                </span>
                              )}
                            </div>
                            <h3 className="font-heading text-base font-bold text-stone-950 truncate">
                              {item.issueType}
                            </h3>
                            <div className="text-xs font-semibold text-emerald-900 truncate">
                              {item.plotName} • ผู้แจ้ง: {item.ownerName} • {item.date}
                            </div>
                            {/* แถบความคืบหน้า 5 ขั้นแบบย่อ (เห็นได้ทันทีโดยไม่ต้องเปิดแฟ้ม) */}
                            <div className="pt-1 space-y-1">
                              <div className="flex items-center gap-1" aria-hidden="true">
                                {ISSUE_WORKFLOW_STAGES.map((st) => {
                                  const done = st.step < currentStepNum || workflowStage === 'RESOLVED';
                                  const active = st.step === currentStepNum && workflowStage !== 'RESOLVED';
                                  return (
                                    <span
                                      key={st.key}
                                      className={`h-1.5 flex-1 rounded-full ${
                                        done
                                          ? 'bg-emerald-600 dark:bg-emerald-500'
                                          : active
                                          ? 'bg-amber-500 dark:bg-amber-400'
                                          : 'bg-stone-200 dark:bg-stone-700'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                              <div className="text-xs font-semibold text-stone-700 dark:text-stone-300 truncate">
                                <span className="font-bold text-stone-900 dark:text-stone-100">ตอนนี้:</span> {currentActionSummary}
                              </div>
                            </div>
                          </div>
                          <span className="mt-1 shrink-0 text-stone-500">
                            {isOpen ? (
                              <ChevronDown className="h-5 w-5" />
                            ) : (
                              <ChevronRight className="h-5 w-5" />
                            )}
                          </span>
                        </button>

                        {/* ปุ่มติดดาวติดตามปัญหา */}
                        <button
                          type="button"
                          onClick={() => toggleStarIssue(item.id, item.issueType)}
                          title={isStarred ? 'ยกเลิกติดดาวติดตาม' : 'ติดดาวติดตามปัญหานี้'}
                          className={`shrink-0 rounded-lg border px-2.5 py-2 text-xs font-bold transition flex items-center gap-1 ${
                            isStarred
                              ? 'border-amber-400 bg-amber-100 text-amber-950'
                              : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-amber-50'
                          }`}
                        >
                          <Star
                            className={`h-4 w-4 ${
                              isStarred ? 'fill-amber-500 text-amber-600' : 'text-stone-400'
                            }`}
                          />
                          <span className="hidden sm:inline">
                            {isStarred ? 'ติดตามอยู่' : 'ติดดาว'}
                          </span>
                        </button>
                      </div>

                      {/* เนื้อหาภายในแฟ้มเมื่อเปิดออก */}
                      {isOpen && (
                        <div className="p-4 space-y-3 bg-white/70">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-lg px-2.5 py-1 font-bold ${
                                  item.targetAudience === 'SYSTEM_ADMIN'
                                    ? 'bg-blue-100 text-blue-900'
                                    : 'bg-emerald-100 text-emerald-900'
                                }`}
                              >
                                {item.targetAudience === 'SYSTEM_ADMIN'
                                  ? 'ถึงแอดมินระบบ'
                                  : 'ถึงกลุ่มเมล็ดพันธุ์'}
                              </span>
                              <span className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-700">
                                โหมดส่งต่อ:{' '}
                                {item.escalationMode === 'AUTO'
                                  ? 'อัตโนมัติ (Auto)'
                                  : item.escalationMode === 'NONE'
                                  ? 'ไม่ส่งต่อผู้บริหาร (จบในระดับสมาชิกกลุ่ม)'
                                  : 'กำหนดเอง (Manual)'}
                              </span>
                              <span className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 font-semibold text-stone-700">
                                ความเร่งด่วน: {item.severity}
                              </span>
                            </div>

                            {canEditIssue(item) && !isEditingThis && (
                              <button
                                type="button"
                                onClick={() => startEditingIssue(item)}
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-emerald-800" />
                                <span>แก้ไขข้อมูลแฟ้ม</span>
                              </button>
                            )}
                          </div>

                          {/* 5-Stage Visual Progress Stepper + Custom Workflow Steps */}
                          <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2.5 dark:border-stone-700 dark:bg-[var(--surface-card)]">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-stone-800 dark:text-stone-100">
                              <span>ขั้นตอนการดำเนินงานแก้ไขปัญหา 5 ขั้นตอน:</span>
                              <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                                {workflowStage !== 'RESOLVED' && !prefersReducedMotion && (
                                  <span className="inline-block h-2 w-2 rounded-full bg-amber-500 animate-pulse motion-reduce:animate-none" />
                                )}
                                ขั้นที่ {currentStepNum}: {currentStageObj.label}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                              <motion.div
                                initial={false}
                                animate={{
                                  width: `${workflowStage === 'RESOLVED' ? 100 : Math.max(12, (currentStepNum / 5) * 100)}%`,
                                }}
                                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.45, ease: 'easeOut' }}
                                className={`h-full rounded-full ${
                                  workflowStage === 'RESOLVED' ? 'bg-emerald-600' : 'bg-amber-500'
                                }`}
                              />
                            </div>
                            <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-5 text-[11px]">
                              {ISSUE_WORKFLOW_STAGES.map((stage) => {
                                const isDoneStep =
                                  stage.step < currentStepNum || workflowStage === 'RESOLVED';
                                const isCurrentStep =
                                  stage.step === currentStepNum && workflowStage !== 'RESOLVED';
                                const actorMeta = getStageDetailMeta(stage.key);
                                return (
                                  <motion.li
                                    key={stage.key}
                                    layout={!prefersReducedMotion}
                                    className={`rounded-lg border px-2.5 py-2 font-semibold transition ${
                                      isDoneStep
                                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
                                        : isCurrentStep
                                        ? 'border-amber-400 bg-amber-50 text-amber-950 ring-1 ring-amber-300 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-200'
                                        : 'border-stone-200 bg-stone-50 text-stone-500 dark:border-stone-800 dark:bg-stone-900/40 dark:text-stone-400'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1 font-bold">
                                      <span>ขั้นที่ {stage.step}: {stage.shortLabel}</span>
                                      {isDoneStep && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />}
                                    </div>
                                    <div className="mt-0.5 text-[11px] leading-snug">
                                      {stage.label}
                                    </div>
                                    {actorMeta && (
                                      <div className="mt-1 truncate text-[11px] font-medium opacity-85">
                                        {actorMeta}
                                      </div>
                                    )}
                                    {stage.key === 'MEMBER_REVIEWED' && item.memberReviewNote && (
                                      <div className="mt-0.5 line-clamp-2 text-[11px] font-normal italic opacity-90">
                                        &ldquo;{item.memberReviewNote}&rdquo;
                                      </div>
                                    )}
                                  </motion.li>
                                );
                              })}
                            </ol>
                            <div className="border-t border-stone-100 pt-2 dark:border-stone-800">
                              <div className="mb-1.5 text-[11px] font-bold text-stone-700 dark:text-stone-300">
                                ขั้นตอนย่อย / งานติดตามต่อเนื่อง:
                              </div>
                              <WorkflowStepList
                                steps={item.customSteps ?? []}
                                canEdit={canExecUpdate || canReviewIssueAsMember(activeActor)}
                                onAddStep={(title, reason) =>
                                  handleAddIssueCustomStep(item.id, title, reason)
                                }
                                onToggleStepStatus={(stepId, nextStatus) =>
                                  handleUpdateIssueCustomStep(item.id, stepId, nextStatus)
                                }
                              />
                            </div>
                          </div>

                          {/* โหมดแก้ไขข้อมูลแฟ้ม (มีปุ่มบันทึก + ยกเลิก) */}
                          {isEditingThis ? (
                            <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50/40 p-3.5 space-y-3 text-xs">
                              <div className="font-bold text-emerald-950">
                                แก้ไขรายละเอียดและแนวทางดำเนินการในแฟ้มนี้:
                              </div>
                              <div>
                                <label className="block font-bold text-stone-800 mb-1">
                                  ระดับความเร่งด่วน:
                                </label>
                                <select
                                  value={editSeverityDraft}
                                  onChange={(e) => setEditSeverityDraft(e.target.value)}
                                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold"
                                >
                                  <option value="ต่ำ (เฝ้าระวังทั่วไป)">ต่ำ (เฝ้าระวังทั่วไป)</option>
                                  <option value="ปานกลาง (ต้องรีบดูแล)">ปานกลาง (ต้องรีบดูแล)</option>
                                  <option value="สูง (เร่งด่วน / ระบาดหนัก)">สูง (เร่งด่วน / ระบาดหนัก)</option>
                                </select>
                              </div>
                              <div>
                                <label className="block font-bold text-stone-800 mb-1">
                                  รายละเอียดปัญหา:
                                </label>
                                <Textarea
                                  rows={3}
                                  value={editDetailDraft}
                                  onChange={(e) => setEditDetailDraft(e.target.value)}
                                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
                                />
                              </div>
                              <div>
                                <label className="block font-bold text-stone-800 mb-1">
                                  แนวทางดำเนินการ:
                                </label>
                                <Input
                                  type="text"
                                  value={editSolutionDraft}
                                  onChange={(e) => setEditSolutionDraft(e.target.value)}
                                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
                                />
                              </div>
                              {canConfigureRoutingAndAlert && (
                                <div>
                                  <label className="block font-bold text-stone-800 mb-1">
                                    สิทธิ์การเห็นจุดแดงแจ้งเตือนบนแผนที่:
                                  </label>
                                  <select
                                    value={editMapVisibilityDraft}
                                    onChange={(e) =>
                                      setEditMapVisibilityDraft(e.target.value as MapAlertVisibility)
                                    }
                                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
                                  >
                                    <option value="FARMER">เฉพาะเกษตรกรเจ้าของแปลง</option>
                                    <option value="MEMBERS">สมาชิกกลุ่ม ประธาน และรองประธาน</option>
                                    <option value="LEADERS">เฉพาะประธานและรองประธาน</option>
                                  </select>
                                </div>
                              )}
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingIssueId(null);
                                    setStatusBanner('ยกเลิกการแก้ไขข้อมูลแฟ้มแล้ว');
                                  }}
                                  className="rounded-lg border border-stone-300 bg-white px-3.5 py-1.5 font-bold text-stone-700 hover:bg-stone-100"
                                >
                                  ยกเลิก
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleEditIssueDetails(item.id, {
                                      detail: editDetailDraft,
                                      solution: editSolutionDraft,
                                      severity: editSeverityDraft,
                                      mapAlertVisibility: canConfigureRoutingAndAlert
                                        ? editMapVisibilityDraft
                                        : item.mapAlertVisibility,
                                    });
                                    setEditingIssueId(null);
                                  }}
                                  className="rounded-lg bg-emerald-800 px-4 py-1.5 font-bold text-white hover:bg-emerald-900"
                                >
                                  บันทึกการแก้ไข
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs">
                                <span className="inline-flex items-center gap-1.5 font-bold text-rose-900">
                                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-600" />
                                  จุดแดงบนแผนที่:{' '}
                                  {
                                    MAP_ALERT_VISIBILITY_META[
                                      item.mapAlertVisibility ?? 'MEMBERS'
                                    ].label
                                  }
                                </span>
                                <Link
                                  href={(() => {
                                    const [latStr, lngStr] = (item.plotCoords ?? '')
                                      .split(',')
                                      .map((s) => s.trim());
                                    const hasCoords =
                                      latStr &&
                                      lngStr &&
                                      Number.isFinite(Number(latStr)) &&
                                      Number.isFinite(Number(lngStr));
                                    return `/?plotId=${encodeURIComponent(item.plotId)}${
                                      hasCoords ? `&lat=${latStr}&lng=${lngStr}` : ''
                                    }#village-gis-map-section`;
                                  })()}
                                  className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-2.5 py-1 font-bold text-rose-900 hover:bg-rose-100"
                                >
                                  <MapPin className="h-3.5 w-3.5" />
                                  <span>ดูตำแหน่งจุดแดงบนแผนที่</span>
                                </Link>
                              </div>
                              <p className="text-sm leading-relaxed text-stone-800 bg-white rounded-lg border border-stone-200 p-3">
                                {item.detail}
                              </p>

                              {item.photoUrl && (
                                <img
                                  src={item.photoUrl}
                                  alt="ภาพหลักฐานปัญหา"
                                  className="h-32 w-48 rounded-lg border border-stone-300 object-cover"
                                />
                              )}

                              <div className="rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 text-xs text-stone-700 space-y-1">
                                <div>
                                  <strong>แนวทางดำเนินการ:</strong> {item.solution}
                                </div>
                                {item.memberReviewed && (
                                  <div className="text-emerald-800">
                                    <strong>ผู้ตรวจสอบขั้นสมาชิกกลุ่ม:</strong>{' '}
                                    {item.memberReviewedBy || 'สมาชิกองค์กร'}
                                    {item.memberReviewNote
                                      ? ` • หมายเหตุ: ${item.memberReviewNote}`
                                      : ''}
                                  </div>
                                )}
                                {item.escalatedToPresident && (
                                  <div className="text-sky-900">
                                    <strong>ส่งต่อถึงประธานและรองประธานโดย:</strong>{' '}
                                    {item.escalatedBy || item.memberReviewedBy || 'สมาชิกองค์กร'}
                                  </div>
                                )}
                                {item.updatedBy && (
                                  <div className="text-stone-500">
                                    <strong>อัปเดตสถานะล่าสุดโดย:</strong> {item.updatedBy}
                                  </div>
                                )}
                              </div>
                            </>
                          )}

                          {/* ขั้นที่ 1 -> 2: สมาชิกกลุ่มตรวจเบื้องต้น (มีแจ้งเตือนยืนยัน + ยกเลิก) */}
                          {!item.memberReviewed && !isResolved && (
                            <div className="rounded-xl border border-amber-300 bg-amber-50/75 p-3.5 space-y-2.5 text-xs">
                              <div className="flex items-center gap-1.5 font-bold text-amber-950">
                                <ShieldCheck className="h-4 w-4 text-amber-800" />
                                <span>
                                  ขั้นที่ 2: การตรวจสอบเบื้องต้นจากสมาชิกกลุ่ม (ต้องผ่านขั้นตอนนี้ก่อนส่งต่อถึงประธานและรองประธาน)
                                </span>
                              </div>

                              {isMemberReviewer ? (
                                <div className="space-y-2.5">
                                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-stone-800">
                                    <input
                                      type="checkbox"
                                      checked={selectedReviewMode === 'AUTO'}
                                      onChange={(e) =>
                                        setReviewModeByIssue((prev) => ({
                                          ...prev,
                                          [item.id]: e.target.checked ? 'AUTO' : 'MANUAL',
                                        }))
                                      }
                                      className="h-4 w-4 accent-sky-800"
                                    />
                                    <span>
                                      ติ๊กส่งต่ออัตโนมัติ (Auto) ให้ประธานและรองประธานทันทีเมื่อยืนยันผลตรวจ
                                    </span>
                                  </label>

                                  <div className="flex flex-wrap gap-2">
                                    <Input
                                      type="text"
                                      value={reviewNote}
                                      onChange={(e) =>
                                        setReviewNoteByIssue((prev) => ({
                                          ...prev,
                                          [item.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="บันทึกผลตรวจเบื้องต้นของสมาชิกกลุ่ม (ถ้ามี)..."
                                      className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingConfirm({
                                          issueId: item.id,
                                          issueTitle: item.issueType,
                                          actionLabel:
                                            selectedReviewMode === 'AUTO'
                                              ? 'ยืนยันผ่านการตรวจและส่งต่ออัตโนมัติ'
                                              : 'ยืนยันผ่านการตรวจจากสมาชิกกลุ่ม',
                                          warningText:
                                            selectedReviewMode === 'AUTO'
                                              ? 'เมื่อยืนยันแล้ว แฟ้มนี้จะถูกส่งต่อถึงประธานและรองประธานโดยอัตโนมัติ'
                                              : 'เมื่อยืนยันแล้ว แฟ้มนี้จะผ่านขั้นสมาชิกกลุ่มและรอการยืนยันส่งต่อแบบ Manual',
                                          onConfirm: async () => {
                                            await handleMemberReviewIssue(item.id, {
                                              escalationMode: selectedReviewMode,
                                              note: reviewNote,
                                            });
                                          },
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      <span>
                                        {selectedReviewMode === 'AUTO'
                                          ? 'ยืนยันผ่านการตรวจและส่งต่ออัตโนมัติ (Auto)'
                                          : 'ยืนยันผ่านการตรวจจากสมาชิกกลุ่ม (Manual)'}
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-amber-900 font-medium">
                                  แฟ้มนี้กำลังรอสมาชิกกลุ่ม (MEMBER) ตรวจสอบเบื้องต้นก่อนส่งต่อให้ประธานและรองประธานพิจารณา
                                </div>
                              )}
                            </div>
                          )}

                          {/* ขั้นที่ 2 -> 3: ส่งต่อแบบ MANUAL หรือยืนยันไม่ส่งต่อ (NONE) */}
                          {item.memberReviewed && !item.escalatedToPresident && !isResolved && (
                            <div
                              className={`rounded-xl border p-3.5 space-y-2.5 text-xs ${
                                item.escalationMode === 'NONE'
                                  ? 'border-emerald-300 bg-emerald-50/75'
                                  : 'border-sky-300 bg-sky-50/75'
                              }`}
                            >
                              <div
                                className={`font-bold ${
                                  item.escalationMode === 'NONE'
                                    ? 'text-emerald-950'
                                    : 'text-sky-950'
                                }`}
                              >
                                {item.escalationMode === 'NONE'
                                  ? 'ขั้นที่ 3: ยืนยันไม่ส่งต่อให้ประธานและรองประธานแล้ว (ดูแลและปิดงานในระดับสมาชิกกลุ่ม)'
                                  : 'ขั้นที่ 3: ยืนยันการส่งต่อแฟ้มให้ประธานและรองประธานพิจารณา (โหมดกำหนดเอง Manual)'}
                              </div>
                              {isEscalator ? (
                                item.escalationMode === 'NONE' ? (
                                  <div className="space-y-2.5">
                                    <p className="text-emerald-900 font-medium">
                                      แฟ้มนี้ถูกตั้งค่าให้จบในระดับสมาชิกกลุ่มโดยไม่ส่งต่อผู้บริหาร ท่านสามารถบันทึกแนวทางแก้ไขและกดปิดแฟ้มด้านล่าง หรือเปลี่ยนใจส่งต่อให้ประธานและรองประธานได้
                                    </p>
                                    <Input
                                      type="text"
                                      value={solutionDraftByIssue[item.id] ?? item.solution}
                                      onChange={(e) =>
                                        setSolutionDraftByIssue((prev) => ({
                                          ...prev,
                                          [item.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="ระบุผลการดูแลแก้ไขในระดับสมาชิกกลุ่ม..."
                                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingConfirm({
                                            issueId: item.id,
                                            issueTitle: item.issueType,
                                            actionLabel: 'ปิดแฟ้มว่าแก้ไขแล้ว (ระดับสมาชิกกลุ่ม)',
                                            warningText:
                                              'เมื่อกดยืนยัน แฟ้มนี้จะถูกบันทึกสถานะเป็น "แก้ไขแล้ว" ในระดับสมาชิกกลุ่มทันที',
                                            onConfirm: async () => {
                                              await handleUpdateIssueStatus(
                                                item.id,
                                                'แก้ไขแล้ว',
                                                solutionDraftByIssue[item.id] ?? item.solution
                                              );
                                            },
                                          })
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        <span>ทำเครื่องหมายว่าแก้ไขแล้ว (จบในระดับสมาชิกกลุ่ม)</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingConfirm({
                                            issueId: item.id,
                                            issueTitle: item.issueType,
                                            actionLabel: 'เปลี่ยนใจส่งต่อถึงประธานและรองประธาน',
                                            warningText:
                                              'เมื่อส่งต่อแล้ว ประธานและรองประธานจะได้รับแฟ้มนี้เพื่อดำเนินการพิจารณาต่อไป',
                                            onConfirm: async () => {
                                              await handleEscalateIssueToPresident(item.id, {
                                                forwardToExecutives: true,
                                                escalationMode: 'MANUAL',
                                              });
                                            },
                                          })
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3.5 py-2 text-xs font-bold text-sky-900 hover:bg-sky-50"
                                      >
                                        <Forward className="h-3.5 w-3.5" />
                                        <span>ส่งต่อถึงประธานและรองประธาน</span>
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-2.5">
                                    <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-sky-950">
                                      <input
                                        type="checkbox"
                                        checked={isManualConfirmed}
                                        onChange={(e) =>
                                          setManualConfirmByIssue((prev) => ({
                                            ...prev,
                                            [item.id]: e.target.checked,
                                          }))
                                        }
                                        className="h-4 w-4 accent-sky-800"
                                      />
                                      <span>
                                        ติ๊กยืนยันส่งต่อแฟ้มนี้ให้ประธานและรองประธานพิจารณาอนุมัติ
                                      </span>
                                    </label>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={!isManualConfirmed}
                                        onClick={() =>
                                          setPendingConfirm({
                                            issueId: item.id,
                                            issueTitle: item.issueType,
                                            actionLabel: 'ยืนยันส่งต่อถึงประธานและรองประธาน',
                                            warningText:
                                              'เมื่อส่งต่อแล้ว ประธานและรองประธานจะได้รับแฟ้มนี้เพื่อดำเนินการแก้ไขหรืออนุมัติต่อไป',
                                            onConfirm: async () => {
                                              await handleEscalateIssueToPresident(item.id, {
                                                forwardToExecutives: true,
                                                escalationMode: 'MANUAL',
                                              });
                                            },
                                          })
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-50"
                                      >
                                        <Forward className="h-3.5 w-3.5" />
                                        <span>ส่งต่อถึงประธานและรองประธาน</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingConfirm({
                                            issueId: item.id,
                                            issueTitle: item.issueType,
                                            actionLabel: 'ยืนยันไม่ส่งต่อให้ประธานและรองประธาน',
                                            warningText:
                                              'แฟ้มนี้จะถูกกำหนดให้จบในระดับสมาชิกกลุ่ม โดยไม่ส่งต่อถึงประธานและรองประธาน และสมาชิกกลุ่มสามารถปิดงานแก้ไขได้ทันที',
                                            onConfirm: async () => {
                                              setManualConfirmByIssue((prev) => ({
                                                ...prev,
                                                [item.id]: false,
                                              }));
                                              await handleEscalateIssueToPresident(item.id, {
                                                forwardToExecutives: false,
                                                escalationMode: 'NONE',
                                              });
                                            },
                                          })
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                                      >
                                        <X className="h-3.5 w-3.5 text-rose-700" />
                                        <span>ยืนยันไม่ส่งต่อให้ประธานและรองประธาน</span>
                                      </button>
                                    </div>
                                  </div>
                                )
                              ) : (
                                <div className="text-sky-900">
                                  {item.escalationMode === 'NONE'
                                    ? 'สมาชิกกลุ่มรับเรื่องดูแลในระดับกลุ่มแล้ว (ไม่ส่งต่อผู้บริหาร)'
                                    : 'ผ่านการตรวจสอบจากสมาชิกกลุ่มแล้ว รอยืนยันการส่งต่อถึงประธานและรองประธาน'}
                                </div>
                              )}
                            </div>
                          )}

                          {/* ขั้นที่ 4 -> 5: ประธาน รองประธาน และแอดมิน อัปเดตสถานะ */}
                          {isExecutive && !isResolved && (
                            <div className="rounded-xl border border-emerald-200 bg-white p-3.5 space-y-2 text-xs">
                              <div className="font-bold text-stone-900">
                                การพิจารณาและอัปเดตสถานะโดยประธาน รองประธาน และแอดมิน:
                              </div>
                              {canExecUpdate ? (
                                <div className="space-y-2">
                                  <Input
                                    type="text"
                                    value={solutionDraftByIssue[item.id] ?? item.solution}
                                    onChange={(e) =>
                                      setSolutionDraftByIssue((prev) => ({
                                        ...prev,
                                        [item.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="ระบุผลการพิจารณาหรือการดำเนินการแก้ไข..."
                                    className="w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs"
                                  />
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingConfirm({
                                          issueId: item.id,
                                          issueTitle: item.issueType,
                                          actionLabel: 'รับเรื่องและกำลังดำเนินการแก้ไข',
                                          warningText:
                                            'ระบบจะเปลี่ยนสถานะแฟ้มเป็น "กำลังดำเนินการแก้ไข" และบันทึกชื่อผู้ดำเนินการ',
                                          onConfirm: async () => {
                                            await handleUpdateIssueStatus(
                                              item.id,
                                              'กำลังตรวจสอบ' as IssueStatus,
                                              solutionDraftByIssue[item.id] ?? item.solution
                                            );
                                          },
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
                                    >
                                      <Clock className="h-3.5 w-3.5" />
                                      <span>รับเรื่อง / กำลังดำเนินการแก้ไข</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingConfirm({
                                          issueId: item.id,
                                          issueTitle: item.issueType,
                                          actionLabel: 'ปิดแฟ้มว่าแก้ไขแล้ว',
                                          warningText:
                                            'คำเตือน: เมื่อกดยืนยันแล้ว แฟ้มนี้จะถูกปิดสถานะเป็น "แก้ไขแล้ว" กรุณาตรวจสอบแนวทางแก้ไขให้ถูกต้องก่อนยืนยัน',
                                          onConfirm: async () => {
                                            await handleUpdateIssueStatus(
                                              item.id,
                                              'แก้ไขแล้ว',
                                              solutionDraftByIssue[item.id] ?? item.solution
                                            );
                                          },
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      <span>ทำเครื่องหมายว่าแก้ไขแล้ว</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-amber-800 font-semibold">
                                  ต้องผ่านการตรวจสอบจากสมาชิกกลุ่มและส่งต่อถึงประธานและรองประธานก่อน จึงจะอัปเดตสถานะขั้นผู้บริหารได้
                                </div>
                              )}
                            </div>
                          )}

                          {/* กล่องถาม-ตอบและสื่อสารภายในแฟ้มปัญหา (Q&A) */}
                          <div className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-2.5 text-xs dark:border-stone-700 dark:bg-[var(--surface-card)]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 font-bold text-stone-900 dark:text-stone-100">
                                <MessageSquare className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                                <span>กระดานถาม-ตอบและสื่อสารในแฟ้มปัญหานี้</span>
                              </div>
                              <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                {(item.replies ?? []).length} ข้อความ
                              </span>
                            </div>

                            {(item.replies ?? []).length === 0 ? (
                              <div className="text-stone-500 dark:text-stone-400">
                                ยังไม่มีข้อความถาม-ตอบในแฟ้มนี้ — เลือกประเภทข้อความด้านล่างเพื่อถามคำถาม ตอบแนวทางแก้ หรือแจ้งความคืบหน้าได้ทันที
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {[...(item.replies ?? [])]
                                  .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
                                  .map((rep) => {
                                    const kind = rep.kind ?? 'COMMENT';
                                    const kindBadge =
                                      kind === 'QUESTION'
                                        ? { label: 'คำถาม', cls: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200' }
                                        : kind === 'ANSWER'
                                        ? { label: 'คำตอบ / แนวทาง', cls: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200' }
                                        : { label: 'ความคืบหน้า', cls: 'border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300' };
                                    return (
                                      <div
                                        key={rep.id}
                                        className={`rounded-lg border px-3 py-2 space-y-1 ${
                                          rep.pinned
                                            ? 'border-amber-300 bg-amber-50/70 dark:border-amber-700/70 dark:bg-amber-950/30'
                                            : 'border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-900/40'
                                        }`}
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${kindBadge.cls}`}>
                                              {kind === 'QUESTION' && <HelpCircle className="h-3 w-3" />}
                                              {kindBadge.label}
                                            </span>
                                            {rep.pinned && (
                                              <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                                                <Pin className="h-3 w-3" />
                                                ปักหมุดสรุป
                                              </span>
                                            )}
                                            <span className="font-bold text-emerald-950 dark:text-emerald-200">
                                              {rep.authorName}{' '}
                                              <span className="font-semibold text-stone-600 dark:text-stone-400">
                                                • {rep.authorRoleLabel}
                                              </span>
                                            </span>
                                          </div>
                                          <span className="text-[11px] text-stone-500 dark:text-stone-400">
                                            {rep.createdAt}
                                          </span>
                                        </div>
                                        <p className="text-stone-800 dark:text-stone-200 leading-relaxed">{rep.message}</p>
                                      </div>
                                    );
                                  })}
                              </div>
                            )}

                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const draft = (replyDraftByIssue[item.id] ?? '').trim();
                                if (!draft) return;
                                const selectedKind = replyKindByIssue[item.id] ?? 'COMMENT';
                                const isPinned = Boolean(replyPinnedByIssue[item.id]);
                                handleAddIssueReply(item.id, draft, {
                                  kind: selectedKind,
                                  pinned: isPinned,
                                });
                                setReplyDraftByIssue((prev) => ({ ...prev, [item.id]: '' }));
                                setReplyPinnedByIssue((prev) => ({ ...prev, [item.id]: false }));
                              }}
                              className="space-y-2 pt-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 dark:border-stone-700 dark:bg-stone-900">
                                  {(
                                    [
                                      { key: 'COMMENT', label: 'แจ้งความคืบหน้า' },
                                      { key: 'QUESTION', label: 'ถามคำถาม' },
                                      { key: 'ANSWER', label: 'ตอบแนวทางแก้' },
                                    ] as const
                                  ).map((opt) => {
                                    const activeKind = (replyKindByIssue[item.id] ?? 'COMMENT') === opt.key;
                                    return (
                                      <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() =>
                                          setReplyKindByIssue((prev) => ({ ...prev, [item.id]: opt.key }))
                                        }
                                        className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                                          activeKind
                                            ? 'bg-emerald-800 text-white'
                                            : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                                {canExecUpdate && (
                                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(replyPinnedByIssue[item.id])}
                                      onChange={(e) =>
                                        setReplyPinnedByIssue((prev) => ({
                                          ...prev,
                                          [item.id]: e.target.checked,
                                        }))
                                      }
                                      className="rounded border-amber-400 text-amber-700"
                                    />
                                    <Pin className="h-3 w-3" />
                                    <span>ปักหมุดคำตอบสรุป</span>
                                  </label>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Input
                                  type="text"
                                  value={replyDraftByIssue[item.id] ?? ''}
                                  onChange={(e) =>
                                    setReplyDraftByIssue((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="พิมพ์คำถาม คำตอบ หรือแจ้งความคืบหน้า..."
                                  className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-xs text-stone-900 focus:bg-white dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                                />
                                {(replyDraftByIssue[item.id] ?? '').trim().length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyDraftByIssue((prev) => ({ ...prev, [item.id]: '' }));
                                      setStatusBanner('ยกเลิกการพิมพ์ข้อความตอบกลับแล้ว');
                                    }}
                                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
                                  >
                                    ยกเลิก
                                  </button>
                                )}
                                <button
                                  type="submit"
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                                >
                                  <Send className="h-3.5 w-3.5" />
                                  <span>ส่งข้อความ</span>
                                </button>
                              </div>
                            </form>
                          </div>

                          {/* ปุ่มพับปิดแฟ้มด้านล่าง */}
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => toggleFolder(item.id)}
                              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                            >
                              พับปิดแฟ้มนี้
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>

      {/* โมดอลแจ้งเตือนยืนยันก่อนดำเนินการสำคัญ (มีปุ่มยืนยัน + แก้ไข/ยกเลิก) */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setPendingConfirm(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border-2 border-amber-300 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0" />
                <h3 className="font-heading text-base font-bold text-stone-950">
                  แจ้งเตือนยืนยันการดำเนินการ
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
                <div className="font-bold text-stone-900">แฟ้ม: {pendingConfirm.issueTitle}</div>
                <div className="mt-1 font-semibold text-emerald-900">
                  การดำเนินการ: {pendingConfirm.actionLabel}
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950 font-medium leading-relaxed">
                {pendingConfirm.warningText}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const target = issueReports.find((r) => r.id === pendingConfirm.issueId);
                  setPendingConfirm(null);
                  if (target) startEditingIssue(target);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>แก้ไขก่อน</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingConfirm(null);
                  setStatusBanner('ยกเลิกการดำเนินการเรียบร้อยแล้ว');
                }}
                className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  await fn();
                }}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900"
              >
                ยืนยันดำเนินการ
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
