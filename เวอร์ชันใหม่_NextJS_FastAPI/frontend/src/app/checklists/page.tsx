"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Folder,
  FolderOpen,
  Link2,
  Lock,
  MapPin,
  MoreHorizontal,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sprout,
  Square,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import ChecklistCalendarView from '../../components/ChecklistCalendarView';
import { Input, Textarea, FieldLabel } from '../../components/ui/form-controls';
import { Button } from '../../components/ui/button';
import { useThungLom } from '../../context/ThungLomContext';
import {
  ActivityLogShareRequest,
  CanonicalVisibilityMode,
  FarmPlot,
  FarmingActivityLog,
  HISTORY_VISIBILITY_META,
  canManagePlot,
  canViewActivityLog,
  normalizeVisibilityMode,
} from '../../types/thunglom';

interface KnowledgePost {
  id: string;
  topic: string;
  content: string;
  author: string;
  date: string;
}

function makeStageIllustrationSvg(bg1: string, bg2: string, title: string, subtitle: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="640" height="400" fill="url(#g)"/>
    <path d="M0 280 Q160 245 320 275 T640 260 L640 400 L0 400 Z" fill="rgba(255,255,255,0.14)"/>
    <text x="40" y="165" fill="#ffffff" font-family="sans-serif" font-size="30" font-weight="700">${title}</text>
    <text x="40" y="210" fill="rgba(255,255,255,0.9)" font-family="sans-serif" font-size="18">${subtitle}</text>
    <text x="40" y="365" fill="rgba(255,255,255,0.75)" font-family="sans-serif" font-size="14">กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม หมู่ที่ 9</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const STAGE_SAMPLE_PHOTOS: Record<string, { label: string; url: string }> = {
  PREP: {
    label: 'ระยะเตรียมแปลง',
    url: makeStageIllustrationSvg('#5d4037', '#8d6e63', 'ระยะเตรียมแปลงนา', 'ไถดะ ไถแปร ปรับระดับหน้าดิน'),
  },
  SEEDLING: {
    label: 'ระยะกล้า/แตกกอ',
    url: makeStageIllustrationSvg('#1b5e20', '#43a047', 'ระยะกล้าและแตกกอ', 'หว่านเมล็ดพันธุ์คัดพิเศษ 15 กก./ไร่'),
  },
  PANICLE: {
    label: 'ระยะตั้งท้อง/ออกรวง',
    url: makeStageIllustrationSvg('#2e7d32', '#66bb6a', 'ระยะตั้งท้องและออกรวง', 'ใส่ปุ๋ยรับท้องและตัดถอนพันธุ์ปน'),
  },
  HARVEST: {
    label: 'ระยะเก็บเกี่ยว',
    url: makeStageIllustrationSvg('#b45309', '#d97706', 'ระยะเก็บเกี่ยวเมล็ดพันธุ์', 'ระบายน้ำ ตรวจความชื้น เก็บเกี่ยว'),
  },
};

const QUICK_ACTIVITY_TEMPLATES = [
  {
    label: 'ไถเตรียมดิน',
    stage: 'ระยะเตรียมดินและเพาะกล้า',
    title: 'ไถดะ-ไถแปร และปรับระดับหน้าดินพร้อมปลูก',
    note: 'ดินร่วนซุย ระดับน้ำสม่ำเสมอ ไม่เผาตอซัง',
    photoKey: 'PREP',
  },
  {
    label: 'หว่านเมล็ดพันธุ์',
    stage: 'ระยะปักดำ',
    title: 'หว่านเมล็ดพันธุ์ข้าวคัดพิเศษ อัตรา 15 กก./ไร่',
    note: 'เมล็ดพันธุ์กลุ่มบ้านทุ่งล้อม ม.9 งอกสม่ำเสมอ',
    photoKey: 'SEEDLING',
  },
  {
    label: 'ใส่ปุ๋ยบำรุง',
    stage: 'ระยะแตกกอ',
    title: 'ใส่ปุ๋ยบำรุงระยะแตกกอ / รับท้องตามค่าวิเคราะห์ดิน',
    note: 'ต้นข้าวเขียวแข็งแรง แตกกอดี',
    photoKey: 'PANICLE',
  },
  {
    label: 'ตัดถอนพันธุ์ปน',
    stage: 'ระยะตั้งท้องและออกรวง',
    title: 'เดินสำรวจและตัดถอนพันธุ์ปน / ข้าวดีด (Roguing)',
    note: 'แปลงสะอาด ผ่านเกณฑ์เมล็ดพันธุ์บริสุทธิ์',
    photoKey: 'PANICLE',
  },
  {
    label: 'เตรียมเก็บเกี่ยว',
    stage: 'ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์',
    title: 'ระบายน้ำออกและตรวจความชื้นก่อนเก็บเกี่ยว',
    note: 'รวงสุกเหลืองทอง พร้อมเก็บเกี่ยวส่งโรงสี',
    photoKey: 'HARVEST',
  },
];

const INITIAL_KNOWLEDGE_POSTS: KnowledgePost[] = [
  {
    id: 'KP-01',
    topic: 'เทคนิคการตัดถอนพันธุ์ปน (Roguing) 3 ระยะสำคัญ',
    content:
      'ควรเดินสำรวจแปลง 3 ครั้ง คือ ระยะแตกกอสูงสุด ระยะออกรวง 50% และระยะพลับพลึง โดยถอนต้นที่สูงหรือเตี้ยกว่าพันธุ์หลักออกทั้งหมด',
    author: 'นายอานุก',
    date: '2026-10-18',
  },
  {
    id: 'KP-02',
    topic: 'การจัดการน้ำแบบเปียกสลับแห้ง ช่วยลดเพลี้ยกระโดด',
    content:
      'ปล่อยให้น้ำแห้งขลุกขลิกในระยะแตกกอสลับกับการเติมน้ำ 5 ซม. ช่วยให้รากข้าวแข็งแรงและลดความชื้นสะสมที่เป็นแหล่งเพาะพันธุ์เพลี้ย',
    author: 'นายวัชระ ใจดี',
    date: '2026-10-24',
  },
];

const STARRED_PLOTS_STORAGE_KEY = 'thunglom_starred_plots_v1';

type ChecklistStatusTab = 'ALL' | 'TODO' | 'DONE';

export default function FarmingChecklistsPage() {
  const {
    apiClient,
    activeActor,
    plots,
    activityLogs,
    riceVarieties,
    setStatusBanner,
    handleChangePlotVisibility,
    handleSetPlotArchived,
    handleDeletePlot,
    handleToggleSingleLogVisibility,
    handleToggleLogDone,
    handleAddActivityLog,
    handleDeleteActivityLog,
    handleSubmitIssueReport,
  } = useThungLom();

  // เลือกดูรายชื่อสมาชิกรายบุคคล (ค่าเริ่มต้นดูของทุกคนหรือเลือกเฉพาะบุคคลได้)
  const [selectedMemberId, setSelectedMemberId] = useState<string>('ALL');
  const [activitySearchQuery, setActivitySearchQuery] = useState<string>('');
  const [statusTab, setStatusTab] = useState<ChecklistStatusTab>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [photoUploadError, setPhotoUploadError] = useState<string>('');
  const [starredOnly, setStarredOnly] = useState<boolean>(false);
  const [openAddPlotId, setOpenAddPlotId] = useState<string | null>(null);
  const [quickAddScrollPlotId, setQuickAddScrollPlotId] = useState<string | null>(null);
  // สถานะเปิด-ปิดแฟ้มแปลงนา (Accordion Folder) และติดดาวแฟ้มแปลง
  const [openFolderPlots, setOpenFolderPlots] = useState<Record<string, boolean>>({});
  const prefersReducedMotion = useReducedMotion();
  const [viewMode, setViewMode] = useState<'FOLDERS' | 'CALENDAR'>('FOLDERS');
  const [confirmDeletePlot, setConfirmDeletePlot] = useState<FarmPlot | null>(null);
  const [isDeletingPlot, setIsDeletingPlot] = useState<boolean>(false);
  const canDeletePlotPerm = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role);
  const [starredPlotIds, setStarredPlotIds] = useState<string[]>([]);
  const [starredHydrated, setStarredHydrated] = useState<boolean>(false);
  const [archivedPlots, setArchivedPlots] = useState<FarmPlot[]>([]);
  const [showArchivedModal, setShowArchivedModal] = useState<boolean>(false);
  const [hiddenPlotIds, setHiddenPlotIds] = useState<string[]>([]);
  const [hiddenHydrated, setHiddenHydrated] = useState<boolean>(false);
  const [showHiddenModal, setShowHiddenModal] = useState<boolean>(false);
  const [linkedPlotIdsByPlotId, setLinkedPlotIdsByPlotId] = useState<Record<string, string[]>>({});
  const [linkingPlotId, setLinkingPlotId] = useState<string | null>(null);
  const [mapChoiceTarget, setMapChoiceTarget] = useState<{
    primary: FarmPlot;
    linked: FarmPlot[];
  } | null>(null);
  const [confirmCancelPublicShare, setConfirmCancelPublicShare] = useState<{
    plot: FarmPlot;
    nextMode: CanonicalVisibilityMode;
  } | null>(null);
  const [confirmDeleteLog, setConfirmDeleteLog] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [sharingLog, setSharingLog] = useState<{
    log: FarmingActivityLog;
    plotName: string;
  } | null>(null);
  const [shareRecipientInput, setShareRecipientInput] = useState<string>('');
  const [incomingShareRequests, setIncomingShareRequests] = useState<ActivityLogShareRequest[]>([]);

  // ฟอร์มเพิ่มบันทึกกิจกรรมการทำนารายแปลง
  const [newLogStage, setNewLogStage] = useState<string>('ระยะแตกกอ');
  const [newLogDate, setNewLogDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [newLogTitle, setNewLogTitle] = useState<string>('');
  const [newLogNote, setNewLogNote] = useState<string>('');
  const [newLogDone, setNewLogDone] = useState<boolean>(false);
  const [newLogIsPublic, setNewLogIsPublic] = useState<boolean>(true);
  const [newLogPhotoUrl, setNewLogPhotoUrl] = useState<string>('');

  const [lightboxPhoto, setLightboxPhoto] = useState<{
    url: string;
    title: string;
    meta: string;
  } | null>(null);

  const [reportingLog, setReportingLog] = useState<{
    log: FarmingActivityLog;
    plotName: string;
  } | null>(null);
  const [logReportReason, setLogReportReason] = useState<string>('ข้อมูลบันทึกไม่ตรงความจริง');
  const [logReportDetail, setLogReportDetail] = useState<string>('');

  const [knowledgePosts, setKnowledgePosts] = useState<KnowledgePost[]>(INITIAL_KNOWLEDGE_POSTS);
  const [newPostTopic, setNewPostTopic] = useState<string>('');
  const [newPostContent, setNewPostContent] = useState<string>('');

  // โหลดและบันทึกสถานะติดดาวแยกตามรหัสผู้ใช้ใน localStorage
  useEffect(() => {
    const actorKey = activeActor.userId || activeActor.memberId || activeActor.role;
    try {
      const raw = window.localStorage.getItem(`${STARRED_PLOTS_STORAGE_KEY}_${actorKey}`);
      const fallbackRaw = !raw ? window.localStorage.getItem(STARRED_PLOTS_STORAGE_KEY) : null;
      const source = raw ?? fallbackRaw;
      if (source) {
        const parsed = JSON.parse(source);
        if (Array.isArray(parsed)) {
          setStarredPlotIds(parsed.filter((item): item is string => typeof item === 'string'));
        }
      } else {
        setStarredPlotIds([]);
      }
    } catch {
      setStarredPlotIds([]);
    } finally {
      setStarredHydrated(true);
    }
  }, [activeActor.userId, activeActor.memberId, activeActor.role]);

  useEffect(() => {
    if (!starredHydrated) return;
    const actorKey = activeActor.userId || activeActor.memberId || activeActor.role;
    try {
      window.localStorage.setItem(
        `${STARRED_PLOTS_STORAGE_KEY}_${actorKey}`,
        JSON.stringify(starredPlotIds)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [starredPlotIds, starredHydrated, activeActor.userId, activeActor.memberId, activeActor.role]);

  // โหลดแฟ้มในคลังและคำขอแชร์บันทึกขาเข้าเมื่อสลับบัญชี
  useEffect(() => {
    let cancelled = false;
    async function loadArchivedAndInbox() {
      if (!activeActor.memberId) {
        setArchivedPlots([]);
        setIncomingShareRequests([]);
        return;
      }
      const [archRes, inboxRes] = await Promise.allSettled([
        apiClient.listFarmPlots(undefined, { includeArchived: true, actor: activeActor }),
        apiClient.listIncomingLogShareRequests(activeActor),
      ]);
      if (cancelled) return;
      if (archRes.status === 'fulfilled' && archRes.value.ok && archRes.value.data) {
        setArchivedPlots(archRes.value.data.filter((item) => Boolean(item.archived)));
      }
      if (inboxRes.status === 'fulfilled' && inboxRes.value.ok && inboxRes.value.data) {
        setIncomingShareRequests(inboxRes.value.data);
      }
    }
    void loadArchivedAndInbox();
    return () => {
      cancelled = true;
    };
  }, [apiClient, activeActor]);

  const toggleStarPlot = (plotId: string) => {
    setStarredPlotIds((prev) =>
      prev.includes(plotId) ? prev.filter((id) => id !== plotId) : [...prev, plotId]
    );
  };

  const onArchiveOrRestorePlot = async (plot: FarmPlot, nextArchived: boolean) => {
    const updated = await handleSetPlotArchived(plot.id, nextArchived, plot);
    if (!updated) return;
    if (nextArchived) {
      setArchivedPlots((prev) => [...prev.filter((item) => item.id !== plot.id), { ...updated, archived: true }]);
    } else {
      setArchivedPlots((prev) => prev.filter((item) => item.id !== plot.id));
    }
  };

  useEffect(() => {
    const actorKey = activeActor.userId || activeActor.memberId || activeActor.role;
    try {
      const rawHidden = window.localStorage.getItem(`thunglom_hidden_folders_v1_${actorKey}`);
      const parsedHidden = rawHidden ? JSON.parse(rawHidden) : [];
      setHiddenPlotIds(Array.isArray(parsedHidden) ? parsedHidden.filter((x): x is string => typeof x === 'string') : []);
    } catch {
      setHiddenPlotIds([]);
    } finally {
      setHiddenHydrated(true);
    }
    try {
      const rawLinks = window.localStorage.getItem('thunglom_linked_folders_v1');
      const parsedLinks = rawLinks ? JSON.parse(rawLinks) : {};
      setLinkedPlotIdsByPlotId(parsedLinks && typeof parsedLinks === 'object' ? parsedLinks : {});
    } catch {
      setLinkedPlotIdsByPlotId({});
    }
  }, [activeActor]);

  useEffect(() => {
    if (!hiddenHydrated) return;
    const actorKey = activeActor.userId || activeActor.memberId || activeActor.role;
    try {
      window.localStorage.setItem(`thunglom_hidden_folders_v1_${actorKey}`, JSON.stringify(hiddenPlotIds));
    } catch {
      // ignore storage quota errors
    }
  }, [hiddenPlotIds, hiddenHydrated, activeActor]);

  const toggleHidePlotFolder = (plotId: string, plotName?: string) => {
    setHiddenPlotIds((prev) => {
      const isHidden = prev.includes(plotId);
      const next = isHidden ? prev.filter((id) => id !== plotId) : [...prev, plotId];
      setStatusBanner(
        isHidden
          ? `แสดงแฟ้ม "${plotName ?? plotId}" กลับมาแล้ว`
          : `ซ่อนแฟ้ม "${plotName ?? plotId}" ออกจากหน้าหลักแล้ว (เปิดดูคืนได้ในปุ่ม แฟ้มที่ซ่อน)`
      );
      return next;
    });
  };

  const toggleLinkPlots = (sourcePlotId: string, targetPlotId: string) => {
    if (sourcePlotId === targetPlotId) return;
    setLinkedPlotIdsByPlotId((prev) => {
      const currentForSource = prev[sourcePlotId] ?? [];
      const currentForTarget = prev[targetPlotId] ?? [];
      const alreadyLinked = currentForSource.includes(targetPlotId);
      const next = {
        ...prev,
        [sourcePlotId]: alreadyLinked
          ? currentForSource.filter((id) => id !== targetPlotId)
          : [...currentForSource, targetPlotId],
        [targetPlotId]: alreadyLinked
          ? currentForTarget.filter((id) => id !== sourcePlotId)
          : [...currentForTarget, sourcePlotId],
      };
      try {
        window.localStorage.setItem('thunglom_linked_folders_v1', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const onSendShareRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sharingLog || !shareRecipientInput.trim()) return;
    const recipientQuery = shareRecipientInput.trim();
    const res = await apiClient.createLogShareRequest(sharingLog.log.id, recipientQuery, activeActor);
    if (!res.ok || !res.data) {
      setStatusBanner(res.errorMessage || 'ไม่สามารถส่งคำขอแชร์บันทึกได้ กรุณาตรวจสอบชื่อผู้ใช้หรือรหัสสมาชิก');
      return;
    }
    setStatusBanner(
      `ส่งคำขอแชร์บันทึก "${sharingLog.log.title}" ให้ "${res.data.recipientName}" แล้ว (รอผู้รับกดยอมรับ)`
    );
    setSharingLog(null);
    setShareRecipientInput('');
  };

  const onRespondToShareRequest = async (requestId: string, decision: 'ACCEPTED' | 'REJECTED') => {
    const res = await apiClient.respondToLogShareRequest(requestId, decision, activeActor);
    if (!res.ok || !res.data) {
      setStatusBanner(res.errorMessage || 'ไม่สามารถตอบรับคำขอแชร์ได้');
      return;
    }
    setIncomingShareRequests((prev) =>
      decision === 'REJECTED'
        ? prev.filter((item) => item.id !== requestId)
        : prev.map((item) => (item.id === requestId ? { ...item, ...res.data, status: 'ACCEPTED' } : item))
    );
    setStatusBanner(
      decision === 'ACCEPTED'
        ? `ยอมรับบันทึกที่แชร์ "${res.data.title}" แล้ว`
        : 'ปฏิเสธคำขอแชร์บันทึกแล้ว'
    );
  };

  useEffect(() => {
    if (!quickAddScrollPlotId || openAddPlotId !== quickAddScrollPlotId) return;
    const form = document.getElementById(`add-log-form-${quickAddScrollPlotId}`);
    if (!form) return;
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    form.querySelector<HTMLInputElement>('input[type="text"]')?.focus({ preventScroll: true });
    setQuickAddScrollPlotId(null);
  }, [openAddPlotId, quickAddScrollPlotId]);

  // รายชื่อเจ้าของแปลงทั้งหมดสำหรับตัวเลือกดูรายบุคคล
  const memberList = useMemo(() => {
    const map = new Map<string, { memberId: string; ownerName: string; ownerRole: string }>();
    plots.forEach((p) => {
      if (
        normalizeVisibilityMode(p.historyVisibility ?? p.visibilityMode) === 'PRIVATE' &&
        !canViewActivityLog(activeActor, p)
      ) return;
      if (!map.has(p.memberId)) {
        map.set(p.memberId, {
          memberId: p.memberId,
          ownerName: p.ownerName,
          ownerRole: p.ownerRole,
        });
      }
    });
    return Array.from(map.values());
  }, [activeActor, plots]);

  // เปิดแฟ้มแปลงนาอัตโนมัติเมื่อลิงก์มาจากหน้าแผนที่ (?plotId=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetPlotId = params.get('plotId');
    if (!targetPlotId) return;
    const foundPlot = plots.find((p) => p.id === targetPlotId);
    if (foundPlot) {
      setSelectedMemberId(foundPlot.memberId);
      setOpenFolderPlots((prev) => ({ ...prev, [foundPlot.id]: true }));
    }
  }, [plots]);

  // แปลงนาที่แสดงแยกเป็นการ์ดตามรายชื่อสมาชิกที่เลือก
  const memberPlots = useMemo(() => {
    if (selectedMemberId === 'ALL') return plots;
    return plots.filter((p) => p.memberId === selectedMemberId);
  }, [plots, selectedMemberId]);

  const visibleMemberPlots = useMemo(
    () => memberPlots.filter((plot) =>
      normalizeVisibilityMode(plot.historyVisibility ?? plot.visibilityMode) !== 'PRIVATE' ||
      canViewActivityLog(activeActor, plot)
    ),
    [activeActor, memberPlots]
  );

  const varietyNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    riceVarieties.forEach((v) => {
      map[v.code.toUpperCase()] = v.nameTh;
    });
    return map;
  }, [riceVarieties]);

  const searchablePlots = useMemo(() => {
    const query = activitySearchQuery.trim().toLowerCase();
    const filtered = visibleMemberPlots.filter((plot) => {
      if (hiddenPlotIds.includes(plot.id)) return false;
      if (starredOnly && !starredPlotIds.includes(plot.id)) return false;
      const visibilityMode = normalizeVisibilityMode(plot.historyVisibility ?? plot.visibilityMode);
      const variety = varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety;
      const plotText = `${plot.name} ${plot.ownerName} ${plot.memberId} ${plot.ownerRole} ${variety}`.toLowerCase();
      if (!query || plotText.includes(query)) return true;
      const lockedByPrivacy = visibilityMode === 'GROUP_ONLY' &&
        !['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(activeActor.role);
      if (lockedByPrivacy) return false;
      return activityLogs.some((log) =>
        log.plotId === plot.id &&
        canViewActivityLog(activeActor, plot, log) &&
        `${log.title} ${log.note} ${log.stage}`.toLowerCase().includes(query)
      );
    });
    return [...filtered].sort((a, b) => Number(starredPlotIds.includes(b.id)) - Number(starredPlotIds.includes(a.id)));
  }, [activeActor, activityLogs, activitySearchQuery, hiddenPlotIds, starredOnly, starredPlotIds, varietyNameMap, visibleMemberPlots]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { validateAndReadImageFile } = await import('../../lib/imageValidation');
    const result = await validateAndReadImageFile(file, {
      allowedFormats: ['JPEG', 'PNG', 'WEBP'],
      maxSizeMb: 5,
    });
    if (!result.valid || !result.dataUrl) {
      const msg = result.error || 'ไฟล์ภาพไม่ถูกต้อง';
      setPhotoUploadError(msg);
      setStatusBanner(msg);
      e.target.value = '';
      return;
    }
    setPhotoUploadError('');
    setNewLogPhotoUrl(result.dataUrl);
    setStatusBanner(`ตรวจสอบไฟล์ภาพจริง (${result.detectedFormat}) สำเร็จ`);
  };

  const applyQuickTemplate = (
    plotId: string,
    tpl: (typeof QUICK_ACTIVITY_TEMPLATES)[number]
  ) => {
    setOpenAddPlotId(plotId);
    setNewLogStage(tpl.stage);
    setNewLogTitle(tpl.title);
    setNewLogNote(tpl.note);
    setNewLogPhotoUrl(STAGE_SAMPLE_PHOTOS[tpl.photoKey].url);
    setStatusBanner(`เลือกแม่แบบ "${tpl.label}" พร้อมภาพหลักฐานแล้ว กดบันทึกได้เลย`);
  };

  const onSubmitLogForPlot = (e: React.FormEvent, plotId: string) => {
    e.preventDefault();
    if (!newLogTitle.trim()) return;
    void handleAddActivityLog({
      plotId,
      stage: newLogStage,
      date: newLogDate,
      title: newLogTitle,
      note: newLogNote,
      done: newLogDone,
      isPublic: newLogIsPublic,
      photoUrl: newLogPhotoUrl || undefined,
    });
    setNewLogTitle('');
    setNewLogNote('');
    setNewLogPhotoUrl('');
    setOpenAddPlotId(null);
  };

  const onSubmitKnowledgePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostTopic.trim() || !newPostContent.trim()) return;
    const created: KnowledgePost = {
      id: `KP-${Date.now().toString().slice(-4)}`,
      topic: newPostTopic.trim(),
      content: newPostContent.trim(),
      author: activeActor.name.split(' (')[0],
      date: new Date().toISOString().slice(0, 10),
    };
    setKnowledgePosts((prev) => [created, ...prev]);
    setNewPostTopic('');
    setNewPostContent('');
    setStatusBanner(`บันทึกองค์ความรู้ "${created.topic}" เรียบร้อยแล้ว`);
  };

  const canDeleteKnowledgePost = (post: KnowledgePost) => {
    const actorShortName = activeActor.name.split(' (')[0];
    return (
      post.author === actorShortName ||
      ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role)
    );
  };

  const handleDeleteKnowledgePost = (post: KnowledgePost) => {
    if (!canDeleteKnowledgePost(post)) return;
    setKnowledgePosts((prev) => prev.filter((item) => item.id !== post.id));
    setStatusBanner(`ลบบทความ "${post.topic}" เรียบร้อยแล้ว`);
  };

  const onSubmitLogReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingLog) return;
    const { log, plotName } = reportingLog;
    const detailText = [
      `รายงานบันทึกการทำนา: "${log.title}"`,
      `แปลงนา: ${plotName} (${log.stage})`,
      `ผู้บันทึก: ${log.by} • วันที่ ${log.date}`,
      `สาเหตุ: ${logReportReason}`,
      logReportDetail.trim() ? `รายละเอียดเพิ่มเติม: ${logReportDetail.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' • ');

    const ok = await handleSubmitIssueReport({
      plotId: log.plotId,
      targetAudience: 'GROUP_ORG',
      issueType: `รายงานบันทึกการทำนา (${logReportReason})`,
      severity: 'ปานกลาง (ต้องรีบดูแล)',
      detail: detailText,
      solution: 'รอสมาชิกกลุ่มและแอดมินตรวจสอบความถูกต้องของบันทึกการทำนา',
      escalationMode: 'MANUAL',
    });
    if (ok) {
      setReportingLog(null);
      setLogReportDetail('');
      setStatusBanner(`ส่งรายงานตรวจสอบบันทึก "${log.title}" เข้าศูนย์ตรวจสอบแล้ว`);
    }
  };

  return (
    <AppShell>
      <div className="space-y-2 xl:space-y-3">
        {/* ส่วนหัวและแถบเลือกรายชื่อสมาชิก + ตัวกรองแยกสถานะ/ระยะ */}
        <section className="rounded-xl border border-stone-200 bg-white p-1.5 space-y-1 xl:p-2 xl:space-y-2 shadow-2xs">
          <div className="flex items-center justify-between gap-2 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <span className="hidden text-xs font-bold uppercase tracking-wider text-emerald-800">
                สมุดบันทึกกิจกรรมการทำนาแยกตามรายบุคคลและแต่ละแปลงนา
              </span>
              <h1 className="mt-0 xl:mt-1 whitespace-nowrap font-heading text-lg sm:text-xl xl:text-2xl font-bold text-stone-950">
                บันทึกการทำนา
              </h1>
              <p className="mt-1 hidden max-w-prose text-sm text-stone-600">
                ค้นหาแปลงและกิจกรรม แล้วบันทึกความคืบหน้าได้ในแฟ้มของแต่ละแปลง
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-stone-300 bg-stone-100 p-1 text-xs font-bold"
                role="group"
                aria-label="สลับมุมมองหน้าบันทึก"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'FOLDERS'}
                  onClick={() => setViewMode('FOLDERS')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                    viewMode === 'FOLDERS'
                      ? 'bg-emerald-900 text-white shadow-2xs'
                      : 'text-stone-700 hover:bg-white'
                  }`}
                >
                  <Folder className="h-3.5 w-3.5" />
                  <span>แฟ้มแปลง</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'CALENDAR'}
                  onClick={() => setViewMode('CALENDAR')}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                    viewMode === 'CALENDAR'
                      ? 'bg-emerald-900 text-white shadow-2xs'
                      : 'text-stone-700 hover:bg-white'
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>ปฏิทิน</span>
                </button>
              </div>
              {searchablePlots.some((plot) => canManagePlot(activeActor, plot)) && (
                <Button
                  type="button"
                  title="เพิ่มบันทึกใหม่ในแปลงแรกที่แสดง"
                  aria-label="เพิ่มบันทึกใหม่ในแปลงแรกที่แสดง"
                  onClick={() => {
                    const plot = searchablePlots.find((item) => canManagePlot(activeActor, item));
                    if (!plot) return;
                    setOpenFolderPlots((previous) => ({ ...previous, [plot.id]: true }));
                    setOpenAddPlotId(plot.id);
                    setQuickAddScrollPlotId(plot.id);
                  }}
                  className="min-h-11 whitespace-nowrap rounded-lg px-3.5 text-sm"
                >
                  <Plus className="h-4 w-4 sm:mr-1.5" />
                  <span aria-hidden="true" className="sm:hidden">เพิ่มบันทึก</span>
                  <span className="hidden sm:inline">เพิ่มบันทึกใหม่</span>
                </Button>
              )}
              <details className="relative">
                <summary aria-label="จัดการแฟ้มและทางลัด" className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-stone-300 bg-white px-2 sm:px-3 text-sm font-bold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800">
                  <MoreHorizontal className="h-4 w-4 sm:hidden" aria-hidden="true" />
                  <span className="hidden sm:inline">เพิ่มเติม</span>
                </summary>
                <div className="absolute right-0 top-full z-40 mt-2 grid w-64 gap-1 rounded-xl border border-stone-200 bg-white p-2 shadow-lg sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      memberPlots.forEach((plot) => { next[plot.id] = true; });
                      setOpenFolderPlots(next);
                    }}
                    className="rounded-lg px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    เปิดทุกแฟ้ม
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      memberPlots.forEach((plot) => { next[plot.id] = false; });
                      setOpenFolderPlots(next);
                    }}
                    className="rounded-lg px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    พับปิดทุกแฟ้ม
                  </button>
                  <button
                    type="button"
                    onClick={() => setStarredOnly((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    <Star className={`h-4 w-4 ${starredOnly ? 'fill-amber-500 text-amber-600' : 'text-amber-600'}`} />
                    <span>{starredOnly ? 'แสดงทุกแฟ้ม' : `เฉพาะติดดาว (${starredPlotIds.length})`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowArchivedModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    <Archive className="h-4 w-4 text-stone-700" />
                    <span>คลังแฟ้มที่เก็บ ({archivedPlots.length})</span>
                  </button>
                  <Link
                    href="/varieties"
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    <Sprout className="h-4 w-4 text-emerald-800" />
                    <span>ขอเพิ่มพันธุ์ข้าวใหม่</span>
                  </Link>
                </div>
              </details>
            </div>
          </div>

          {viewMode === 'FOLDERS' && (
          <div className="relative rounded-xl border border-stone-200 bg-stone-50 p-2 xl:p-2 space-y-0 xl:space-y-2">
            <div className="relative flex items-center gap-2 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(12rem,17rem)] xl:gap-3">
              <label className="relative block min-w-0 flex-1">
                <span className="sr-only">ค้นหาแปลงและกิจกรรม</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-600" />
                <Input
                  type="search"
                  value={activitySearchQuery}
                  onChange={(e) => setActivitySearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อแปลง สมาชิก พันธุ์ข้าว หรือกิจกรรม..."
                  className="w-full bg-white pl-10 pr-3 text-sm placeholder:text-stone-600"
                />
              </label>
              <details className="relative shrink-0 xl:hidden">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800 shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800">
                  ตัวกรอง ({Number(Boolean(activitySearchQuery.trim())) + Number(selectedMemberId !== 'ALL') + Number(statusTab !== 'ALL') + Number(stageFilter !== 'ALL')})
                </summary>
                <div className="absolute right-0 top-full z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] space-y-3 rounded-xl border border-stone-200 bg-white p-3 shadow-xl">
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-stone-700">สมาชิก</span>
                    <select aria-label="กรองตามสมาชิก" value={selectedMemberId} onChange={(e) => setSelectedMemberId(e.target.value)} className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-800">
                      <option value="ALL">สมาชิกทั้งหมด</option>
                      {memberList.map((member) => <option key={member.memberId} value={member.memberId}>{member.ownerName} · {member.ownerRole}</option>)}
                    </select>
                  </label>
                  <div>
                    <span className="mb-1 block text-xs font-bold text-stone-700">สถานะ</span>
                    <div className="grid grid-cols-3 rounded-lg border border-stone-300 bg-white p-1 text-xs font-bold" role="group" aria-label="กรองตามสถานะ">
                      {([['ALL', 'ทั้งหมด'], ['TODO', 'ยังไม่เสร็จ'], ['DONE', 'ทำเสร็จแล้ว']] as const).map(([status, label]) => (
                        <button key={status} type="button" aria-pressed={statusTab === status} onClick={() => setStatusTab(status)} className={`min-h-11 rounded-md px-1.5 py-1 transition ${statusTab === status ? status === 'TODO' ? 'bg-amber-700 text-white' : 'bg-emerald-900 text-white' : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-stone-700">ระยะการทำนา</span>
                    <select aria-label="กรองตามระยะการเพาะปลูก" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-800">
                      <option value="ALL">ทุกระยะการทำนา</option>
                      <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                      <option value="ระยะปักดำ">ระยะปักดำ</option>
                      <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                      <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                      <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                    </select>
                  </label>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-stone-700">ตรงคำค้น {searchablePlots.length} / {visibleMemberPlots.length} แปลง</span>
                    <button type="button" onClick={() => { setActivitySearchQuery(''); setSelectedMemberId('ALL'); setStatusTab('ALL'); setStageFilter('ALL'); }} className="min-h-11 rounded px-1 py-1 font-bold text-emerald-900 underline decoration-emerald-700 underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800">ล้างตัวกรอง</button>
                  </div>
                </div>
              </details>
              <label className="hidden xl:block">
                <span className="sr-only">กรองตามสมาชิก</span>
                <select
                  aria-label="กรองตามสมาชิก"
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800"
                >
                  <option value="ALL">สมาชิกทั้งหมด</option>
                  {memberList.map((member) => (
                    <option key={member.memberId} value={member.memberId}>
                      {member.ownerName} · {member.ownerRole}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="hidden flex-col gap-2 xl:flex xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex flex-wrap rounded-lg border border-stone-300 bg-white p-1 text-sm font-bold" role="group" aria-label="กรองตามสถานะ">
                  {([
                    ['ALL', 'ทั้งหมด'],
                    ['TODO', 'ยังไม่เสร็จ'],
                    ['DONE', 'ทำเสร็จแล้ว'],
                  ] as const).map(([status, label]) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={statusTab === status}
                      onClick={() => setStatusTab(status)}
                      className={`min-h-9 rounded-md px-3 py-1.5 transition ${
                        statusTab === status
                          ? status === 'TODO' ? 'bg-amber-700 text-white' : 'bg-emerald-900 text-white'
                          : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <select
                  aria-label="กรองตามระยะการเพาะปลูก"
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  className="min-h-10 max-w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800"
                >
                  <option value="ALL">ทุกระยะการทำนา</option>
                  <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                  <option value="ระยะปักดำ">ระยะปักดำ</option>
                  <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                  <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                  <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                </select>
                <button
                  type="button"
                  aria-pressed={starredOnly}
                  onClick={() => setStarredOnly((prev) => !prev)}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                    starredOnly
                      ? 'border-amber-400 bg-amber-100 text-amber-950'
                      : 'border-stone-300 bg-white text-stone-800 hover:bg-amber-50'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${starredOnly ? 'fill-amber-500 text-amber-600' : 'text-stone-500'}`} />
                  <span>ติดดาว ({starredPlotIds.length})</span>
                </button>
                {Boolean(activeActor.memberId) && (
                  <button
                    type="button"
                    onClick={() => setShowArchivedModal(true)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    <Archive className="h-3.5 w-3.5 text-stone-600" />
                    <span>คลังแฟ้ม ({archivedPlots.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowHiddenModal(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800 hover:bg-stone-100"
                >
                  <EyeOff className="h-3.5 w-3.5 text-stone-600" />
                  <span>แฟ้มที่ซ่อน ({hiddenPlotIds.length})</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-stone-700">
                  ตรงคำค้น {searchablePlots.length} / {visibleMemberPlots.length} แปลง
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActivitySearchQuery('');
                    setSelectedMemberId('ALL');
                    setStatusTab('ALL');
                    setStageFilter('ALL');
                    setStarredOnly(false);
                  }}
                  className="rounded px-1 py-1 font-bold text-emerald-900 underline decoration-emerald-700 underline-offset-2 hover:text-emerald-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800"
                >
                  ล้างตัวกรอง
                </button>
              </div>
            </div>
          </div>
          )}

        </section>

        {viewMode === 'CALENDAR' ? (
          <ChecklistCalendarView
            activeActor={activeActor}
            plots={plots}
            activityLogs={activityLogs}
            onToggleLogDone={handleToggleLogDone}
            onAddActivityLog={handleAddActivityLog}
            onNotify={setStatusBanner}
          />
        ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* ฝั่งซ้าย 8 คอลัมน์: แสดงแฟ้มเปิด-ปิดแยกตามแต่ละแปลงนา */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-4">
            {searchablePlots.length === 0 ? (
              <div className="rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-700" role="status">
                ไม่พบแปลงหรือบันทึกที่ตรงกับตัวกรองนี้
              </div>
            ) : searchablePlots.map((plot, idx) => {
              const visibilityMode = normalizeVisibilityMode(
                plot.historyVisibility ?? plot.visibilityMode
              );
              const visibilityMeta = HISTORY_VISIBILITY_META[visibilityMode];
              const isPlotOwnerOrAdmin = canManagePlot(activeActor, plot);
              const isFolderOpen = openFolderPlots[plot.id] ?? idx === 0;
              const isStarredPlot = starredPlotIds.includes(plot.id);

              // บันทึกทั้งหมดในแปลงนี้ที่ผู้ใช้งานปัจจุบันมีสิทธิ์มองเห็น
              const plotRawLogs = activityLogs.filter((l) => l.plotId === plot.id);
              const visiblePlotLogs = plotRawLogs.filter((log) =>
                canViewActivityLog(activeActor, plot, log)
              );

              if (visibilityMode === 'PRIVATE' && !canViewActivityLog(activeActor, plot)) {
                return null;
              }

              // ตรวจสอบว่าแปลงถูกจำกัดสิทธิ์การดูทั้งหมดหรือไม่ (GROUP_ONLY สำหรับผู้ไม่มีสิทธิ์)
              const isPlotLockedByPrivacy =
                !isPlotOwnerOrAdmin &&
                visibilityMode === 'GROUP_ONLY' &&
                !['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(
                  activeActor.role
                );

              const doneCount = visiblePlotLogs.filter((l) => l.done).length;
              const todoCount = visiblePlotLogs.filter((l) => !l.done).length;
              const progressPercent =
                visiblePlotLogs.length === 0
                  ? 0
                  : Math.round((doneCount / visiblePlotLogs.length) * 100);

              const varietyLabel =
                varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety;
              const searchQuery = activitySearchQuery.trim().toLowerCase();
              const plotMatchesQuery =
                !searchQuery ||
                `${plot.name} ${plot.ownerName} ${plot.memberId} ${plot.ownerRole} ${varietyLabel}`
                  .toLowerCase()
                  .includes(searchQuery);
              const displayedLogs = visiblePlotLogs.filter((log) => {
                if (statusTab === 'TODO' && log.done) return false;
                if (statusTab === 'DONE' && !log.done) return false;
                if (stageFilter !== 'ALL' && log.stage !== stageFilter) return false;
                if (
                  searchQuery &&
                  !plotMatchesQuery &&
                  !`${log.title} ${log.note} ${log.stage}`.toLowerCase().includes(searchQuery)
                ) return false;
                return true;
              });
              const isAddOpenForThisPlot = openAddPlotId === plot.id;
              const linkedIds = linkedPlotIdsByPlotId[plot.id] ?? [];
              const linkedPlots = plots.filter((p) => linkedIds.includes(p.id) && p.id !== plot.id);

              return (
                <div key={plot.id} id={`plot-${plot.id}`} className="group">
                  {/* หูแฟ้มเอกสารด้านบน (Folder Tab) */}
                  <div className="flex items-center justify-between px-1">
                    <div className="inline-flex items-center gap-1.5 rounded-t-xl border-2 border-b-0 border-stone-200 bg-stone-100/90 px-3 py-1 text-[11px] font-bold text-stone-700">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: plot.color }}
                      />
                      <span>แฟ้ม #{idx + 1}</span>
                      <span className="text-stone-400">•</span>
                      <span className="text-emerald-800">{varietyLabel}</span>
                      {linkedPlots.length > 0 && (
                        <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-900">
                          <Link2 className="h-2.5 w-2.5" />
                          +{linkedPlots.length} แปลง
                        </span>
                      )}
                    </div>
                  </div>
                  <section
                    style={{ borderLeftColor: plot.color, borderLeftWidth: '5px' }}
                    className="overflow-hidden rounded-b-xl rounded-tr-xl border-2 border-stone-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                  >
                  {/* สันแฟ้มแต่ละแปลงนา — คลิกเพื่อเปิด/ปิดแฟ้ม */}
                  <div className="flex flex-col gap-2 border-b border-stone-100 bg-stone-50/70 p-3 sm:p-4 xl:p-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenFolderPlots((prev) => ({
                          ...prev,
                          [plot.id]: !isFolderOpen,
                        }))
                      }
                      className="flex flex-1 items-start gap-3 text-left min-w-0"
                    >
                      <div className="mt-0.5 rounded-lg border border-emerald-200 bg-emerald-100 p-2 text-emerald-900 shrink-0">
                        {isFolderOpen ? (
                          <FolderOpen className="h-5 w-5" />
                        ) : (
                          <Folder className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex min-w-0 items-start gap-2">
                          <span className="mt-1 inline-block h-3 w-3 rounded-full border border-white shadow-xs shrink-0" style={{ backgroundColor: plot.color }} />
                          <h2 className="min-w-0 flex-1 font-heading text-base sm:text-lg font-bold text-stone-950">
                            {plot.name}
                          </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs font-semibold text-stone-700">
                          <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 font-bold text-emerald-900">
                            {progressPercent}% · {doneCount}/{visiblePlotLogs.length}
                          </span>
                          <span>
                            {plot.ownerName} · <strong className="text-emerald-900">{varietyLabel}</strong>
                            <span className="sm:hidden"> · {visibilityMeta.shortLabel}</span>
                            <span className="hidden sm:inline"> · {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.</span>
                          </span>
                        </div>
                      </div>
                      <motion.span
                        className="mt-1 shrink-0 text-stone-500 inline-flex"
                        animate={{ rotate: isFolderOpen ? 90 : 0 }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.01 }
                            : { duration: 0.18, ease: [0.16, 1, 0.3, 1] }
                        }
                      >
                        <ChevronRight className="h-5 w-5" />
                      </motion.span>
                    </button>

                    {linkedPlots.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 py-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-bold text-sky-900">
                          <Link2 className="h-3.5 w-3.5" />
                          <span>แปลงที่เชื่อมในแฟ้มนี้:</span>
                        </span>
                        {linkedPlots.map((lp) => (
                          <button
                            key={lp.id}
                            type="button"
                            onClick={() => {
                              setHiddenPlotIds((prev) => prev.filter((id) => id !== lp.id));
                              setOpenFolderPlots((prev) => ({ ...prev, [lp.id]: true }));
                              window.setTimeout(() => {
                                document.getElementById(`plot-${lp.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              }, 80);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-300 bg-white px-2 py-0.5 font-bold text-sky-900 hover:bg-sky-100"
                          >
                            <span
                              className="inline-block h-2 w-2 rounded-full"
                              style={{ backgroundColor: lp.color }}
                            />
                            <span>{lp.name}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="hidden flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/70 sm:flex">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {linkedPlots.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => setMapChoiceTarget({ primary: plot, linked: linkedPlots })}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-950 hover:bg-emerald-100"
                          >
                            <MapPin className="h-3.5 w-3.5 text-emerald-800" />
                            <span>ดูบนแผนที่ & GPS ({linkedPlots.length + 1})</span>
                          </button>
                        ) : (
                          <Link
                            href={`/?plotId=${encodeURIComponent(plot.id)}#village-gis-map-section`}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-950 hover:bg-emerald-100"
                          >
                            <MapPin className="h-3.5 w-3.5 text-emerald-800" />
                            <span>ดูบนแผนที่ & GPS</span>
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleStarPlot(plot.id)}
                          className={`inline-flex min-h-11 items-center gap-1 rounded-lg border px-3 text-xs font-bold transition ${
                            isStarredPlot
                              ? 'border-amber-400 bg-amber-100 text-amber-950'
                              : 'border-stone-300 bg-white text-stone-800 hover:bg-amber-50'
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              isStarredPlot ? 'fill-amber-500 text-amber-600' : 'text-stone-400'
                            }`}
                          />
                          <span>{isStarredPlot ? 'ติดดาวแล้ว' : 'ติดดาว'}</span>
                        </button>
                        {isPlotOwnerOrAdmin && (
                          <button
                            type="button"
                            onClick={() => void onArchiveOrRestorePlot(plot, true)}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-700 hover:bg-stone-100"
                            title="เก็บแฟ้มเก่าเข้าคลัง (สามารถกู้คืนได้)"
                          >
                            <Archive className="h-3.5 w-3.5 text-stone-600" />
                            <span>เก็บแฟ้มเข้าคลัง</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleHidePlotFolder(plot.id, plot.name)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-700 hover:bg-stone-100"
                          title="ซ่อนแฟ้มที่ไม่อยากเห็นชั่วคราว"
                        >
                          <EyeOff className="h-3.5 w-3.5 text-stone-600" />
                          <span>ซ่อนแฟ้ม</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLinkingPlotId(plot.id)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-3 text-xs font-bold text-sky-900 hover:bg-sky-100"
                          title="เชื่อมแฟ้มแปลงอื่นมาไว้ด้วยกัน (เช่น 1 แฟ้ม 2 แปลง)"
                        >
                          <Link2 className="h-3.5 w-3.5 text-sky-700" />
                          <span>เชื่อมแปลง ({linkedPlots.length})</span>
                        </button>
                        {(canDeletePlotPerm || isPlotOwnerOrAdmin) && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePlot(plot)}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-bold text-rose-800 hover:bg-rose-100"
                            title="ลบแฟ้มแปลงนานี้ถาวร (ไม่สามารถกู้คืนได้)"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-700" />
                            <span>ลบแฟ้มถาวร</span>
                          </button>
                        )}
                        <Lock className="h-3.5 w-3.5 text-emerald-800" />
                        <select
                          aria-label={`ระดับสิทธิ์การแชร์ของ ${plot.name}`}
                          disabled={!isPlotOwnerOrAdmin}
                          value={visibilityMode}
                          onChange={(e) => {
                            const nextMode = e.target.value as CanonicalVisibilityMode;
                            if (visibilityMode === 'PUBLIC' && nextMode !== 'PUBLIC') {
                              setConfirmCancelPublicShare({ plot, nextMode });
                            } else {
                              void handleChangePlotVisibility(nextMode, plot.id);
                            }
                          }}
                          className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-900 disabled:opacity-55"
                        >
                          <option value="PRIVATE">
                            {HISTORY_VISIBILITY_META.PRIVATE.shortLabel}
                          </option>
                          <option value="GROUP_ONLY">
                            {HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel}
                          </option>
                          <option value="PUBLIC">
                            {HISTORY_VISIBILITY_META.PUBLIC.shortLabel}
                          </option>
                        </select>
                      </div>

                      {isPlotOwnerOrAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenFolderPlots((prev) => ({ ...prev, [plot.id]: true }));
                            setOpenAddPlotId(isAddOpenForThisPlot ? null : plot.id);
                          }}
                          className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-sm font-bold text-white hover:bg-emerald-900 sm:w-auto sm:min-h-10 sm:text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>เพิ่มบันทึกในแปลงนี้</span>
                        </button>
                      )}
                    </div>

                    <details className="border-t border-stone-200/70 pt-2 sm:hidden">
                      <summary className="group flex min-h-11 cursor-pointer list-none items-center justify-between rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800">
                        <span>จัดการแปลงและสิทธิ์การแชร์</span>
                        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                      </summary>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {linkedPlots.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => setMapChoiceTarget({ primary: plot, linked: linkedPlots })}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-950"
                          >
                            <MapPin className="h-3.5 w-3.5" /> ดูบนแผนที่ & GPS ({linkedPlots.length + 1})
                          </button>
                        ) : (
                          <Link
                            href={`/?plotId=${encodeURIComponent(plot.id)}#village-gis-map-section`}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-950"
                          >
                            <MapPin className="h-3.5 w-3.5" /> ดูบนแผนที่ & GPS
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleStarPlot(plot.id)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800"
                        >
                          <Star className={`h-3.5 w-3.5 ${isStarredPlot ? 'fill-amber-500 text-amber-600' : 'text-stone-500'}`} />
                          {isStarredPlot ? 'ติดดาวแล้ว' : 'ติดดาว'}
                        </button>
                        {isPlotOwnerOrAdmin && (
                          <button
                            type="button"
                            onClick={() => void onArchiveOrRestorePlot(plot, true)}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-700"
                          >
                            <Archive className="h-3.5 w-3.5" /> เก็บแฟ้มเข้าคลัง
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleHidePlotFolder(plot.id, plot.name)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-700"
                        >
                          <EyeOff className="h-3.5 w-3.5" /> ซ่อนแฟ้ม
                        </button>
                        <button
                          type="button"
                          onClick={() => setLinkingPlotId(plot.id)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-3 text-xs font-bold text-sky-900"
                        >
                          <Link2 className="h-3.5 w-3.5" /> เชื่อมแปลง ({linkedPlots.length})
                        </button>
                        {(canDeletePlotPerm || isPlotOwnerOrAdmin) && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePlot(plot)}
                            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-bold text-rose-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> ลบแฟ้มถาวร
                          </button>
                        )}
                        <select
                          aria-label={`ระดับสิทธิ์การแชร์ของ ${plot.name}`}
                          disabled={!isPlotOwnerOrAdmin}
                          value={visibilityMode}
                          onChange={(e) => {
                            const nextMode = e.target.value as CanonicalVisibilityMode;
                            if (visibilityMode === 'PUBLIC' && nextMode !== 'PUBLIC') {
                              setConfirmCancelPublicShare({ plot, nextMode });
                            } else {
                              void handleChangePlotVisibility(nextMode, plot.id);
                            }
                          }}
                          className="min-h-11 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2 text-xs font-bold text-stone-900 disabled:opacity-80"
                        >
                          <option value="PRIVATE">{HISTORY_VISIBILITY_META.PRIVATE.shortLabel}</option>
                          <option value="GROUP_ONLY">{HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel}</option>
                          <option value="PUBLIC">{HISTORY_VISIBILITY_META.PUBLIC.shortLabel}</option>
                        </select>
                        {isPlotOwnerOrAdmin && (
                          <button
                            type="button"
                            onClick={() => { setOpenFolderPlots((prev) => ({ ...prev, [plot.id]: true })); setOpenAddPlotId(isAddOpenForThisPlot ? null : plot.id); }}
                            className="min-h-11 w-full rounded-lg bg-emerald-800 px-3 text-sm font-bold text-white"
                          >
                            + เพิ่มบันทึกในแปลงนี้
                          </button>
                        )}
                      </div>
                    </details>
                  </div>

                  <AnimatePresence initial={false}>
                    {isFolderOpen && (
                      <motion.div
                        key={`folder-body-${plot.id}`}
                        initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={prefersReducedMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.01 }
                            : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
                        }
                        className="overflow-hidden"
                      >
                        <div className="p-2 sm:p-3 space-y-2 sm:space-y-3">

                  {/* กรณีถูกจำกัดสิทธิ์ตามระดับ PRIVATE / GROUP_ONLY */}
                  {isPlotLockedByPrivacy ? (
                    <div className="rounded-xl border border-amber-300 bg-amber-50/75 p-4 flex items-start gap-3 text-sm text-amber-950">
                      <ShieldCheck className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
                      <div>
                        <div className="font-bold">
                          บันทึกของแปลงนี้ถูกตั้งค่าเป็น &ldquo;{visibilityMeta.label}&rdquo;
                        </div>
                        <p className="mt-0.5 text-xs text-amber-900">
                          {visibilityMeta.description}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* แถบความคืบหน้าของแปลงนี้ */}
                      <div className="hidden rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-stone-900">
                            ความคืบหน้าของแปลงนี้: ทำเสร็จแล้ว{' '}
                            <strong className="text-emerald-800">{doneCount}</strong> รายการ • ยังไม่เสร็จ{' '}
                            <strong className="text-amber-800">{todoCount}</strong> รายการ
                          </span>
                          <span className="font-heading text-sm font-extrabold text-emerald-900">
                            {progressPercent}%
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white border border-emerald-200">
                          <div
                            className="h-full rounded-full bg-emerald-700 transition-all duration-300"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* ฟอร์มเพิ่มบันทึกสำหรับแปลงนี้ */}
                      {isPlotOwnerOrAdmin && isAddOpenForThisPlot && (
                        <form
                          id={`add-log-form-${plot.id}`}
                          onSubmit={(e) => onSubmitLogForPlot(e, plot.id)}
                          className="rounded-xl border-2 border-emerald-200 bg-emerald-50/40 p-4 space-y-3 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-emerald-950">
                              เพิ่มรายการกิจกรรมการทำนาลงใน {plot.name}:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {QUICK_ACTIVITY_TEMPLATES.map((tpl) => (
                                <button
                                  key={tpl.label}
                                  type="button"
                                  onClick={() => applyQuickTemplate(plot.id, tpl)}
                                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-800 hover:border-emerald-700 hover:bg-emerald-50"
                                >
                                  {tpl.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                            <div className="sm:col-span-5">
                              <FieldLabel htmlFor={`new-log-stage-${plot.id}`} className="text-stone-800">
                                ระยะการเพาะปลูก
                              </FieldLabel>
                              <select
                                id={`new-log-stage-${plot.id}`}
                                value={newLogStage}
                                onChange={(e) => setNewLogStage(e.target.value)}
                                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold"
                              >
                                <option value="ระยะเตรียมดินและเพาะกล้า">1. ระยะเตรียมดินและเพาะกล้า</option>
                                <option value="ระยะปักดำ">2. ระยะปักดำ / หว่านเมล็ดพันธุ์</option>
                                <option value="ระยะแตกกอ">3. ระยะแตกกอและบำรุงต้นข้าว</option>
                                <option value="ระยะตั้งท้องและออกรวง">4. ระยะตั้งท้อง ออกรวง และตัดพันธุ์ปน</option>
                                <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">5. ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                              </select>
                            </div>
                            <div className="sm:col-span-3">
                              <FieldLabel htmlFor={`new-log-date-${plot.id}`} className="text-stone-800">วันที่</FieldLabel>
                              <Input
                                id={`new-log-date-${plot.id}`}
                                type="date"
                                value={newLogDate}
                                onChange={(e) => setNewLogDate(e.target.value)}
                                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                              />
                            </div>
                            <div className="sm:col-span-4 flex items-end pb-1">
                              <label className="flex cursor-pointer items-center gap-2 font-bold text-emerald-950">
                                <input
                                  type="checkbox"
                                  checked={newLogDone}
                                  onChange={(e) => setNewLogDone(e.target.checked)}
                                  className="h-5 w-5 accent-emerald-800"
                                />
                                <span>ติ๊กว่าทำเสร็จแล้ว</span>
                              </label>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <FieldLabel htmlFor={`new-log-title-${plot.id}`} className="text-stone-800">
                              ชื่อกิจกรรม <span className="text-rose-700" aria-hidden="true">*</span>
                            </FieldLabel>
                            <Input
                              id={`new-log-title-${plot.id}`}
                              type="text"
                              required
                              value={newLogTitle}
                              onChange={(e) => setNewLogTitle(e.target.value)}
                              placeholder="ชื่อกิจกรรม เช่น ใส่ปุ๋ยรับท้อง / ถอนพันธุ์ปนครั้งที่ 2..."
                              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <FieldLabel htmlFor={`new-log-note-${plot.id}`} className="text-stone-800">
                              รายละเอียดเพิ่มเติม
                            </FieldLabel>
                            <Textarea
                              id={`new-log-note-${plot.id}`}
                              rows={3}
                              value={newLogNote}
                              onChange={(e) => setNewLogNote(e.target.value)}
                              placeholder="หมายเหตุหรือรายละเอียดเพิ่มเติม..."
                              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100">
                                <Camera className="h-4 w-4 text-emerald-800" />
                                <span>แนบรูปภาพ</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={handlePhotoUpload}
                                  className="hidden"
                                />
                              </label>
                              {photoUploadError && (
                                <p className="w-full rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-800" role="alert">
                                  {photoUploadError}
                                </p>
                              )}
                              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-stone-700">
                                <input
                                  type="checkbox"
                                  checked={newLogIsPublic}
                                  onChange={(e) => setNewLogIsPublic(e.target.checked)}
                                  className="h-4 w-4 accent-emerald-800"
                                />
                                <span>เปิดเผยรายการนี้ตามสิทธิ์แปลงนา</span>
                              </label>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setOpenAddPlotId(null)}
                                className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700"
                              >
                                ยกเลิก
                              </button>
                              <Button
                                type="submit"
                                className="min-h-0 rounded-lg text-sm"
                              >
                                บันทึกรายการ
                              </Button>
                            </div>
                          </div>
                        </form>
                      )}

                      {/* รายการเช็กลิสต์ของแปลงนี้ */}
                      {isPlotOwnerOrAdmin && displayedLogs.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
                          <label className="inline-flex items-center gap-2 font-bold text-stone-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={
                                displayedLogs.length > 0 &&
                                displayedLogs.every((l) => selectedLogIds.includes(l.id))
                              }
                              onChange={(e) => {
                                const plotLogIds = displayedLogs.map((l) => l.id);
                                setSelectedLogIds((prev) =>
                                  e.target.checked
                                    ? Array.from(new Set([...prev, ...plotLogIds]))
                                    : prev.filter((id) => !plotLogIds.includes(id))
                                );
                              }}
                              className="h-4 w-4 accent-emerald-800"
                            />
                            <span>เลือกบันทึกทั้งหมดในแปลงนี้ ({displayedLogs.length} รายการ)</span>
                          </label>
                          {displayedLogs.some((l) => selectedLogIds.includes(l.id)) && (
                            <button
                              type="button"
                              onClick={async () => {
                                const targets = displayedLogs
                                  .filter((l) => selectedLogIds.includes(l.id))
                                  .map((l) => l.id);
                                for (const id of targets) {
                                  await handleDeleteActivityLog(id);
                                }
                                setSelectedLogIds((prev) =>
                                  prev.filter((id) => !targets.includes(id))
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-3 py-1.5 font-bold text-white hover:bg-rose-800"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>
                                ลบบันทึกที่เลือก ({displayedLogs.filter((l) => selectedLogIds.includes(l.id)).length})
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                      <div className="space-y-2.5">
                        {displayedLogs.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600">
                            ไม่พบรายการบันทึกในหมวดที่เลือกสำหรับแปลงนี้
                          </div>
                        ) : (
                          displayedLogs.map((log) => (
                            <div
                              key={log.id}
                              className={`rounded-xl border p-3.5 transition ${
                                log.done
                                  ? 'border-emerald-200 bg-emerald-50/35'
                                  : 'border-amber-300 bg-amber-50/50'
                              }`}
                            >
                              <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
                                <div className="flex w-full min-w-0 items-start gap-3 sm:flex-1">
                                  {isPlotOwnerOrAdmin && (
                                    <input
                                      type="checkbox"
                                      aria-label={`เลือกบันทึก ${log.title}`}
                                      checked={selectedLogIds.includes(log.id)}
                                      onChange={(e) =>
                                        setSelectedLogIds((prev) =>
                                          e.target.checked
                                            ? [...prev, log.id]
                                            : prev.filter((id) => id !== log.id)
                                        )
                                      }
                                      className="mt-1 h-4 w-4 shrink-0 accent-emerald-800"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    disabled={!isPlotOwnerOrAdmin}
                                    onClick={() => handleToggleLogDone(log.id)}
                                    aria-label={log.done ? 'ยกเลิกสถานะทำเสร็จ' : 'ทำเครื่องหมายรายการเสร็จ'}
                                    aria-pressed={log.done}
                                    className="-m-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center transition active:scale-95 disabled:opacity-50"
                                    title={
                                      log.done
                                        ? 'ติ๊กออกเพื่อเปลี่ยนเป็นยังไม่เสร็จ'
                                        : 'ติ๊กถูกเมื่อทำเสร็จแล้ว'
                                    }
                                  >
                                    {log.done ? (
                                      <CheckSquare className="h-6 w-6 text-emerald-700" />
                                    ) : (
                                      <Square className="h-6 w-6 text-amber-600" />
                                    )}
                                  </button>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={`rounded-lg px-2.5 py-0.5 text-xs font-bold ${
                                          log.done
                                            ? 'bg-emerald-700 text-white'
                                            : 'bg-amber-700 text-white'
                                        }`}
                                      >
                                        {log.done ? 'ทำเสร็จแล้ว' : 'ยังไม่เสร็จ'}
                                      </span>
                                      <span className="rounded-lg bg-white border border-stone-200 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                                        {log.stage}
                                      </span>
                                      <span className="font-mono text-xs text-stone-600">
                                        {log.date}
                                      </span>
                                    </div>

                                    <h3
                                      className={`mt-1.5 font-heading text-sm font-bold ${
                                        log.done ? 'text-stone-800' : 'text-stone-950'
                                      }`}
                                    >
                                      {log.title}
                                    </h3>
                                    <p className="mt-0.5 text-xs leading-relaxed text-stone-700">
                                      {log.note}
                                    </p>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-stone-600">
                                      <span>
                                        ผู้บันทึก: <strong>{log.by}</strong>
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-1 font-bold ${
                                          log.isPublic ? 'text-emerald-800' : 'text-rose-700'
                                        }`}
                                      >
                                        {log.isPublic ? (
                                          <>
                                            <Eye className="h-3.5 w-3.5" />
                                            <span>เปิดเผยตามสิทธิ์แปลง</span>
                                          </>
                                        ) : (
                                          <>
                                            <EyeOff className="h-3.5 w-3.5" />
                                            <span>ส่วนตัวเฉพาะเจ้าของแปลง</span>
                                          </>
                                        )}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                                  {log.photoUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setLightboxPhoto({
                                          url: log.photoUrl!,
                                          title: log.title,
                                          meta: `${plot.name} • ${log.stage} • วันที่ ${log.date}`,
                                        })
                                      }
                                      className="overflow-hidden rounded-lg border border-stone-300"
                                    >
                                      <img
                                        src={log.photoUrl}
                                        alt={log.title}
                                        className="h-14 w-20 object-cover"
                                      />
                                    </button>
                                  )}
                                  {isPlotOwnerOrAdmin && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSharingLog({ log, plotName: plot.name });
                                          setShareRecipientInput('');
                                        }}
                                        className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                                      >
                                        <Share2 className="h-3.5 w-3.5" />
                                        <span>แชร์ให้สมาชิก</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleSingleLogVisibility(log)}
                                        className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800 hover:bg-stone-100"
                                      >
                                        {log.isPublic ? 'ซ่อนเป็นส่วนตัว' : 'เปิดเผย'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDeleteLog({ id: log.id, title: log.title })
                                        }
                                        className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        <span>ลบ</span>
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReportingLog({ log, plotName: plot.name });
                                      setLogReportDetail('');
                                    }}
                                    className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 hover:bg-amber-100"
                                  >
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    <span>รายงาน</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
                </div>
              );
            })}
          </div>

          {/* ฝั่งขวา 4 คอลัมน์: คำขอแชร์บันทึก + คำอธิบายสิทธิ์ 3 ระดับ + ภาพ 4 ระยะ + คลังความรู้ */}
          <aside className="space-y-6 lg:col-span-4 xl:col-span-3">
            {Boolean(activeActor.memberId) && (
              <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 font-heading text-sm font-bold text-stone-950">
                    <Share2 className="h-4 w-4 text-emerald-800" />
                    <span>บันทึกที่แชร์ถึงฉัน</span>
                  </h2>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-900">
                    {incomingShareRequests.filter((item) => item.status === 'PENDING').length} รอยืนยัน
                  </span>
                </div>
                {incomingShareRequests.length === 0 ? (
                  <p className="text-xs text-stone-600">
                    ยังไม่มีคำขอแชร์บันทึกจากสมาชิกรายอื่น
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {incomingShareRequests.map((req) => (
                      <div
                        key={req.id}
                        className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                          req.status === 'PENDING'
                            ? 'border-amber-300 bg-amber-50/60'
                            : 'border-emerald-200 bg-emerald-50/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-stone-950">{req.title}</span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              req.status === 'PENDING'
                                ? 'bg-amber-700 text-white'
                                : 'bg-emerald-800 text-white'
                            }`}
                          >
                            {req.status === 'PENDING' ? 'รอยืนยันรับ' : 'รับแล้ว'}
                          </span>
                        </div>
                        <div className="text-stone-700">
                          จาก <strong>{req.senderName}</strong> · แปลง {req.plotName} ({req.stage})
                        </div>
                        {req.status === 'ACCEPTED' ? (
                          <div className="rounded-lg border border-stone-200 bg-white p-2 text-stone-800 space-y-1">
                            <p className="leading-relaxed">{req.note}</p>
                            <div className="text-[11px] text-stone-500">
                              วันที่บันทึก: {req.date} · สถานะ: {req.done ? 'ทำเสร็จแล้ว' : 'ยังไม่เสร็จ'}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void onRespondToShareRequest(req.id, 'ACCEPTED')}
                              className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-900"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>ยืนยันรับ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void onRespondToShareRequest(req.id, 'REJECTED')}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-bold text-stone-700 hover:bg-stone-100"
                            >
                              ปฏิเสธ
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <details className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs text-xs">
              <summary className="cursor-pointer font-heading text-base font-bold text-stone-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800">
                อธิบายสิทธิ์การแชร์
              </summary>
              <div className="mt-3 space-y-2.5">
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5">
                <strong className="text-rose-900">1. ส่วนตัว (PRIVATE):</strong>{' '}
                <span className="text-stone-700">{HISTORY_VISIBILITY_META.PRIVATE.description}</span>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
                <strong className="text-amber-950">2. เฉพาะกลุ่ม (GROUP_ONLY):</strong>{' '}
                <span className="text-stone-700">{HISTORY_VISIBILITY_META.GROUP_ONLY.description}</span>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5">
                <strong className="text-emerald-950">3. สาธารณะ (PUBLIC):</strong>{' '}
                <span className="text-stone-700">{HISTORY_VISIBILITY_META.PUBLIC.description}</span>
              </div>
              </div>
            </details>

            <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-3">
              <h2 className="font-heading text-base font-bold text-stone-950">
                ภาพถ่ายหลักฐาน 4 ระยะสำคัญ
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {Object.entries(STAGE_SAMPLE_PHOTOS).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setLightboxPhoto({
                        url: item.url,
                        title: item.label,
                        meta: 'ภาพมาตรฐานประกอบการบันทึกกิจกรรมการทำนา บ้านทุ่งล้อม ม.9',
                      })
                    }
                    className="overflow-hidden rounded-lg border border-stone-200 bg-stone-50 text-left hover:border-emerald-700"
                  >
                    <img
                      src={item.url}
                      alt={item.label}
                      className="aspect-[16/10] w-full bg-stone-100 object-contain"
                    />
                    <div className="px-2 py-1.5 text-xs font-bold text-stone-900">
                      {item.label}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
              <h2 className="flex items-center gap-2 font-heading text-base font-bold text-stone-950">
                <BookOpen className="h-5 w-5 text-emerald-800" />
                <span>คลังความรู้การทำนา</span>
              </h2>

              <form onSubmit={onSubmitKnowledgePost} className="space-y-2.5 text-sm">
                <Input
                  type="text"
                  required
                  value={newPostTopic}
                  onChange={(e) => setNewPostTopic(e.target.value)}
                  placeholder="หัวข้อเทคนิคการทำนา..."
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:bg-white"
                />
                <Textarea
                  rows={2}
                  required
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  placeholder="แบ่งปันเคล็ดลับดูแลแปลงนา..."
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:bg-white"
                />
                <Button
                  type="submit"
                  className="w-full min-h-0 rounded-xl text-sm"
                >
                  บันทึกความรู้
                </Button>
              </form>

              <div className="space-y-3">
                {knowledgePosts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-stone-950">{post.topic}</h3>
                      {canDeleteKnowledgePost(post) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteKnowledgePost(post)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>ลบ</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-stone-700">{post.content}</p>
                    <div className="flex items-center justify-between text-[11px] text-stone-500">
                      <span>{post.author}</span>
                      <span className="font-mono">{post.date}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </aside>
        </div>
        )}
      </div>

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/75 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-xl border border-stone-300 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-emerald-950 px-4 py-3 text-white">
              <h3 className="font-heading text-sm font-bold">{lightboxPhoto.title}</h3>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="rounded-md bg-white/10 p-1 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.title}
                className="max-h-80 w-full rounded-lg object-cover"
              />
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-950">
                {lightboxPhoto.meta}
              </div>
            </div>
          </div>
        </div>
      )}

      {reportingLog && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setReportingLog(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-700" />
                <h3 className="font-heading text-base font-bold text-stone-950">
                  รายงานบันทึกการทำนา
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportingLog(null)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={onSubmitLogReport} className="space-y-3 text-xs">
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 space-y-1">
                <div className="font-bold text-stone-900">{reportingLog.log.title}</div>
                <div>แปลง: {reportingLog.plotName} • ผู้บันทึก: {reportingLog.log.by}</div>
              </div>
              <div>
                <FieldLabel className="text-stone-800">สาเหตุที่รายงาน:</FieldLabel>
                <select
                  value={logReportReason}
                  onChange={(e) => setLogReportReason(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900"
                >
                  <option value="ข้อมูลบันทึกไม่ตรงความจริง">ข้อมูลบันทึกไม่ตรงความจริง</option>
                  <option value="เนื้อหาไม่เหมาะสม / สแปม">เนื้อหาไม่เหมาะสม / สแปม</option>
                  <option value="บันทึกผิดแปลงนา">บันทึกผิดแปลงนา</option>
                </select>
              </div>
              <div>
                <FieldLabel className="text-stone-800">รายละเอียดเพิ่มเติม:</FieldLabel>
                <Textarea
                  rows={3}
                  value={logReportDetail}
                  onChange={(e) => setLogReportDetail(e.target.value)}
                  placeholder="ระบุเหตุผลเพื่อให้แอดมินและสมาชิกกลุ่มตรวจสอบ..."
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReportingLog(null)}
                  className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 font-bold text-stone-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-700 px-4 py-2 font-bold text-white hover:bg-amber-800"
                >
                  ส่งรายงานตรวจสอบ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {sharingLog && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setSharingLog(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="h-5 w-5 text-emerald-800" />
                <h3 className="font-heading text-base font-bold text-stone-950">
                  ส่งคำขอแชร์บันทึกให้สมาชิก
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSharingLog(null)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={onSendShareRequest} className="space-y-3 text-xs">
              <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 space-y-1">
                <div className="font-bold text-stone-900">{sharingLog.log.title}</div>
                <div>แปลง: {sharingLog.plotName} • {sharingLog.log.stage}</div>
              </div>
              <div>
                <FieldLabel htmlFor="share-recipient-input" className="text-stone-800">
                  ชื่อผู้ใช้ รหัสสมาชิก หรืออีเมลผู้รับ:
                </FieldLabel>
                <Input
                  id="share-recipient-input"
                  type="text"
                  required
                  value={shareRecipientInput}
                  onChange={(e) => setShareRecipientInput(e.target.value)}
                  placeholder="เช่น นายสมศักดิ์, M-104 หรือ member@thunglom.org"
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {memberList
                    .filter((m) => m.memberId !== activeActor.memberId)
                    .map((m) => (
                      <button
                        key={m.memberId}
                        type="button"
                        onClick={() => setShareRecipientInput(m.memberId)}
                        className="rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[11px] font-bold text-stone-700 hover:border-emerald-600 hover:bg-emerald-50"
                      >
                        {m.ownerName} ({m.memberId})
                      </button>
                    ))}
                </div>
              </div>
              <p className="text-[11px] text-stone-600">
                ผู้รับจะเห็นคำขอในกล่อง &ldquo;บันทึกที่แชร์ถึงฉัน&rdquo; และต้องกด <strong>ยืนยันรับ</strong> ก่อนจึงจะเปิดอ่านรายละเอียดบันทึกนี้ได้
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSharingLog(null)}
                  className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 font-bold text-stone-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-800 px-4 py-2 font-bold text-white hover:bg-emerald-900"
                >
                  ส่งคำขอแชร์
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showArchivedModal && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setShowArchivedModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <Archive className="h-5 w-5 text-stone-700" />
                <h3 className="font-heading text-base font-bold text-stone-950">
                  คลังแฟ้มแปลงนาที่เก็บไว้ ({archivedPlots.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowArchivedModal(false)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {archivedPlots.length === 0 ? (
              <p className="py-4 text-center text-xs text-stone-600">
                ยังไม่มีแฟ้มแปลงนาในคลัง เมื่อกด &ldquo;เก็บแฟ้มเข้าคลัง&rdquo; แฟ้มจะถูกย้ายมาพักไว้ที่นี่โดยไม่ลบบันทึกเดิม
              </p>
            ) : (
              <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {archivedPlots.map((plot) => (
                  <div
                    key={plot.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-stone-950">{plot.name}</div>
                      <div className="text-stone-600">
                        เจ้าของ: {plot.ownerName} • {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void onArchiveOrRestorePlot(plot, false)}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 font-bold text-white hover:bg-emerald-900"
                      >
                        <ArchiveRestore className="h-3.5 w-3.5" />
                        <span>กู้คืนแฟ้ม</span>
                      </button>
                      {(canDeletePlotPerm || canManagePlot(activeActor, plot)) && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePlot(plot)}
                          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-800 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>ลบแฟ้มถาวร</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {showHiddenModal && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setShowHiddenModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <EyeOff className="h-5 w-5 text-stone-700" />
                <h3 className="font-heading text-base font-bold text-stone-950">
                  แฟ้มที่ซ่อนไว้ ({hiddenPlotIds.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHiddenModal(false)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {hiddenPlotIds.length === 0 ? (
              <p className="py-4 text-center text-xs text-stone-600">
                ยังไม่มีแฟ้มที่ซ่อนไว้ — กดปุ่ม &ldquo;ซ่อนแฟ้ม&rdquo; บนแฟ้มที่ไม่อยากเห็นได้ตลอดเวลา
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {plots
                  .filter((p) => hiddenPlotIds.includes(p.id))
                  .map((plot) => (
                    <div
                      key={plot.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-stone-950">{plot.name}</div>
                        <div className="text-stone-600">
                          เจ้าของ: {plot.ownerName} • {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleHidePlotFolder(plot.id, plot.name)}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 font-bold text-white hover:bg-emerald-900"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>นำกลับมาแสดง</span>
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
      {linkingPlotId && (() => {
        const sourcePlot = plots.find((p) => p.id === linkingPlotId);
        if (!sourcePlot) return null;
        const linkedIds = linkedPlotIdsByPlotId[sourcePlot.id] ?? [];
        const otherPlots = plots.filter(
          (p) => p.id !== sourcePlot.id && !p.archived && p.memberId === sourcePlot.memberId
        );
        return (
          <div
            className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
            onClick={() => setLinkingPlotId(null)}
          >
            <div
              className="w-full max-w-lg rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2">
                  <Link2 className="h-5 w-5 text-sky-700" />
                  <div>
                    <h3 className="font-heading text-base font-bold text-stone-950">
                      เชื่อมแปลงเข้ากับแฟ้มนี้
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      แฟ้มหลัก: {sourcePlot.name} (เฉพาะแปลงของเจ้าของเดียวกัน)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLinkingPlotId(null)}
                  className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {otherPlots.length === 0 ? (
                <p className="py-4 text-center text-xs text-stone-600">
                  ยังไม่มีแปลงนาอื่นของเจ้าของเดียวกันให้เชื่อมเข้าแฟ้มนี้
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {otherPlots.map((candidate) => {
                    const isLinked = linkedIds.includes(candidate.id);
                    return (
                      <div
                        key={candidate.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-stone-950 truncate">{candidate.name}</div>
                          <div className="text-stone-600 truncate">
                            {candidate.ownerName} • {candidate.rai} ไร่ {candidate.ngan} งาน {candidate.wah} ตร.ว.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleLinkPlots(sourcePlot.id, candidate.id)}
                          className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 font-bold ${
                            isLinked
                              ? 'border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                              : 'bg-sky-700 text-white hover:bg-sky-800'
                          }`}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span>{isLinked ? 'ยกเลิกเชื่อม' : 'เชื่อมเข้าแฟ้ม'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {mapChoiceTarget && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setMapChoiceTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-emerald-700" />
                <div>
                  <h3 className="font-heading text-base font-bold text-stone-950">
                    เลือกแปลงที่จะดูบนแผนที่ & GPS
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    แฟ้มนี้มีแปลงที่เชื่อมอยู่ {mapChoiceTarget.linked.length + 1} แปลง
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMapChoiceTarget(null)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {[mapChoiceTarget.primary, ...mapChoiceTarget.linked].map((targetPlot, idx) => (
                <Link
                  key={targetPlot.id}
                  href={`/?plotId=${encodeURIComponent(targetPlot.id)}#village-gis-map-section`}
                  onClick={() => setMapChoiceTarget(null)}
                  className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs hover:border-emerald-400 hover:bg-emerald-50/70 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-bold text-stone-950">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: targetPlot.color }}
                      />
                      <span className="truncate">{targetPlot.name}</span>
                      {idx === 0 && (
                        <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900">
                          แปลงหลัก
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-stone-600 truncate">
                      {targetPlot.riceVariety} • {targetPlot.rai} ไร่ {targetPlot.ngan} งาน {targetPlot.wah} ตร.ว.
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 font-bold text-white">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>เปิดแผนที่</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
      {confirmCancelPublicShare && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setConfirmCancelPublicShare(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-amber-600" />
                <h3 className="font-heading text-base font-bold text-stone-950">
                  ยืนยันการยกเลิกแชร์แบบเปิดเผย
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmCancelPublicShare(null)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-stone-700 leading-relaxed">
              ท่านต้องการยกเลิกการแชร์แบบเปิดเผยของแฟ้ม{' '}
              <strong>&ldquo;{confirmCancelPublicShare.plot.name}&rdquo;</strong>{' '}
              และเปลี่ยนเป็น{' '}
              <strong>{HISTORY_VISIBILITY_META[confirmCancelPublicShare.nextMode].shortLabel}</strong>{' '}
              ใช่หรือไม่?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmCancelPublicShare(null)}
                className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700"
              >
                คงแบบเปิดเผยไว้
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmCancelPublicShare;
                  setConfirmCancelPublicShare(null);
                  await handleChangePlotVisibility(target.nextMode, target.plot.id);
                }}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                ยืนยันยกเลิกแชร์เปิดเผย
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmDeleteLog && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-stone-950/65 p-4"
          onClick={() => setConfirmDeleteLog(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border-2 border-rose-300 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-rose-700" />
                <h3 className="font-heading text-base font-bold text-stone-950">
                  แจ้งเตือนยืนยันการลบบันทึก
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteLog(null)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-stone-700 leading-relaxed">
              ท่านต้องการลบบันทึก <strong>&ldquo;{confirmDeleteLog.title}&rdquo;</strong> ออกจากแปลงนานี้ใช่หรือไม่? (เมื่อลบแล้วไม่สามารถกู้คืนได้)
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteLog(null);
                  setStatusBanner('ยกเลิกการลบบันทึกแล้ว');
                }}
                className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = confirmDeleteLog.id;
                  setConfirmDeleteLog(null);
                  await handleDeleteActivityLog(id);
                }}
                className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800"
              >
                ยืนยันลบ
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmDeletePlot && (
        <div
          className="fixed inset-0 z-[1250] flex items-center justify-center bg-stone-950/70 p-4"
          onClick={() => !isDeletingPlot && setConfirmDeletePlot(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border-2 border-rose-400 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-rose-700" />
                <h3 className="font-heading text-base font-bold text-stone-950">
                  ยืนยันการลบแฟ้มแปลงนาถาวร
                </h3>
              </div>
              <button
                type="button"
                disabled={isDeletingPlot}
                onClick={() => setConfirmDeletePlot(null)}
                className="rounded-md p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-stone-700 leading-relaxed">
              <p>
                ท่านต้องการลบแฟ้มแปลงนา <strong>&ldquo;{confirmDeletePlot.name}&rdquo;</strong> (เจ้าของ:{' '}
                {confirmDeletePlot.ownerName}) ออกจากระบบอย่างถาวรใช่หรือไม่?
              </p>
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-900">
                คำเตือน: การลบถาวรจะลบข้อมูลแปลงนาและบันทึกกิจกรรมทั้งหมดในแฟ้มนี้ และไม่สามารถกู้คืนได้
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingPlot}
                onClick={() => {
                  setConfirmDeletePlot(null);
                  setStatusBanner('ยกเลิกการลบแฟ้มแปลงนาแล้ว');
                }}
                className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isDeletingPlot}
                onClick={async () => {
                  const target = confirmDeletePlot;
                  setIsDeletingPlot(true);
                  try {
                    const ok = await handleDeletePlot(target.id);
                    if (ok) {
                      setArchivedPlots((prev) => prev.filter((item) => item.id !== target.id));
                      setConfirmDeletePlot(null);
                    }
                  } finally {
                    setIsDeletingPlot(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{isDeletingPlot ? 'กำลังลบ...' : 'ยืนยันลบถาวร'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
