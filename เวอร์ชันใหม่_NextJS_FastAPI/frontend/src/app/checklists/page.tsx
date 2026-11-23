"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Folder,
  FolderOpen,
  Lock,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sprout,
  Square,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { useThungLom } from '../../context/ThungLomContext';
import {
  CanonicalVisibilityMode,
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

type ChecklistStatusTab = 'ALL' | 'TODO' | 'DONE';

export default function FarmingChecklistsPage() {
  const {
    activeActor,
    plots,
    activityLogs,
    riceVarieties,
    setStatusBanner,
    handleChangePlotVisibility,
    handleToggleSingleLogVisibility,
    handleToggleLogDone,
    handleAddActivityLog,
    handleDeleteActivityLog,
    handleSubmitIssueReport,
  } = useThungLom();

  // เลือกดูรายชื่อสมาชิกรายบุคคล (ค่าเริ่มต้นดูของทุกคนหรือเลือกเฉพาะบุคคลได้)
  const [selectedMemberId, setSelectedMemberId] = useState<string>('ALL');
  const [memberSearchQuery, setMemberSearchQuery] = useState<string>('');
  const [statusTab, setStatusTab] = useState<ChecklistStatusTab>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [openAddPlotId, setOpenAddPlotId] = useState<string | null>(null);
  // สถานะเปิด-ปิดแฟ้มแปลงนา (Accordion Folder) และติดดาวแฟ้มแปลง
  const [openFolderPlots, setOpenFolderPlots] = useState<Record<string, boolean>>({});
  const [starredPlotIds, setStarredPlotIds] = useState<string[]>([]);
  const [confirmDeleteLog, setConfirmDeleteLog] = useState<{
    id: string;
    title: string;
  } | null>(null);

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

  // รายชื่อเจ้าของแปลงทั้งหมดสำหรับตัวเลือกดูรายบุคคล
  const memberList = useMemo(() => {
    const map = new Map<string, { memberId: string; ownerName: string; ownerRole: string }>();
    plots.forEach((p) => {
      if (!map.has(p.memberId)) {
        map.set(p.memberId, {
          memberId: p.memberId,
          ownerName: p.ownerName,
          ownerRole: p.ownerRole,
        });
      }
    });
    return Array.from(map.values());
  }, [plots]);

  const filteredMemberList = useMemo(() => {
    const q = memberSearchQuery.trim().toLowerCase();
    if (!q) return memberList;
    const matched = memberList.filter(
      (m) =>
        m.ownerName.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q) ||
        m.ownerRole.toLowerCase().includes(q)
    );
    return matched.sort((a, b) => {
      const aStarts = a.ownerName.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.ownerName.toLowerCase().startsWith(q) ? 0 : 1;
      return aStarts - bStarts;
    });
  }, [memberList, memberSearchQuery]);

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

  const varietyNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    riceVarieties.forEach((v) => {
      map[v.code.toUpperCase()] = v.nameTh;
    });
    return map;
  }, [riceVarieties]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setNewLogPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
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
      <div className="space-y-6">
        {/* ส่วนหัวและแถบเลือกรายชื่อสมาชิก + ตัวกรองแยกสถานะ/ระยะ */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 block">
                สมุดบันทึกกิจกรรมการทำนาแยกตามรายบุคคลและแต่ละแปลงนา
              </span>
              <h1 className="mt-1 font-heading text-xl sm:text-2xl font-bold text-stone-950">
                บันทึกการทำนาแบบเช็กลิสต์แยกแต่ละแปลง (พร้อมสิทธิ์การแชร์ 3 ระดับ)
              </h1>
              <p className="mt-1 text-sm text-stone-600">
                เลือกรายชื่อสมาชิกเพื่อดูบันทึกแยกแต่ละแปลงนา โดยระบบตรวจสอบสิทธิ์การแชร์ 3 ระดับ (ส่วนตัว, เฉพาะกลุ่ม, สาธารณะ) อัตโนมัติ
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next: Record<string, boolean> = {};
                  memberPlots.forEach((p) => {
                    next[p.id] = true;
                  });
                  setOpenFolderPlots(next);
                }}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
              >
                เปิดทุกแฟ้ม
              </button>
              <button
                type="button"
                onClick={() => {
                  const next: Record<string, boolean> = {};
                  memberPlots.forEach((p) => {
                    next[p.id] = false;
                  });
                  setOpenFolderPlots(next);
                }}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
              >
                พับปิดทุกแฟ้ม
              </button>
              <Link
                href="/varieties"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-950 hover:bg-emerald-100"
              >
                <Sprout className="h-4 w-4 text-emerald-800" />
                <span>ขอเพิ่มพันธุ์ข้าวใหม่</span>
              </Link>
              <Link
                href="/reports"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100"
              >
                <AlertTriangle className="h-4 w-4 text-amber-700" />
                <span>ไปหน้าแจ้งปัญหา / ขอรับต้นกล้า</span>
              </Link>
            </div>
          </div>

          {/* แถบเลือกดูตามรายชื่อสมาชิก (Member Selector + พิมพ์ค้นหาชื่อใกล้เคียง) */}
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-stone-800">
                <Users className="h-4 w-4 text-emerald-800" />
                <span>เลือกดูบันทึกแปลงนาตามรายชื่อสมาชิก:</span>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
                <input
                  type="text"
                  value={memberSearchQuery}
                  onChange={(e) => setMemberSearchQuery(e.target.value)}
                  placeholder="พิมพ์ชื่อสมาชิกเพื่อค้นหาชื่อใกล้เคียง..."
                  className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-8 pr-8 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none"
                />
                {memberSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setMemberSearchQuery('')}
                    aria-label="ล้างคำค้นหาสมาชิก"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {memberSearchQuery.trim() && (
              <div className="rounded-lg border border-emerald-200 bg-white p-2.5 space-y-1.5">
                <div className="text-[11px] font-bold text-emerald-900">
                  รายชื่อสมาชิกที่ใกล้เคียงคำค้น "{memberSearchQuery.trim()}":
                </div>
                {filteredMemberList.length === 0 ? (
                  <div className="text-xs text-stone-500 py-1">
                    ไม่พบสมาชิกที่ชื่อตรงกับคำค้นหา กรุณาลองพิมพ์ชื่ออื่น
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {filteredMemberList.map((m) => (
                      <button
                        key={`suggest-${m.memberId}`}
                        type="button"
                        onClick={() => {
                          setSelectedMemberId(m.memberId);
                          setMemberSearchQuery(m.ownerName);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                          selectedMemberId === m.memberId
                            ? 'border-emerald-800 bg-emerald-900 text-white'
                            : 'border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                        }`}
                      >
                        <span>{m.ownerName}</span>
                        <span className="text-[10px] opacity-80">· {m.ownerRole}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedMemberId('ALL');
                  setMemberSearchQuery('');
                }}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  selectedMemberId === 'ALL'
                    ? 'bg-emerald-900 text-white shadow-2xs'
                    : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                }`}
              >
                แสดงสมาชิกทั้งหมด
              </button>
              {filteredMemberList.map((m) => (
                <button
                  key={m.memberId}
                  type="button"
                  onClick={() => setSelectedMemberId(m.memberId)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                    selectedMemberId === m.memberId
                      ? 'bg-emerald-900 text-white shadow-2xs'
                      : 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                  }`}
                >
                  {m.ownerName}
                </button>
              ))}
            </div>
          </div>

          {/* ตัวกรองสถานะเช็กลิสต์และระยะการเพาะปลูก */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-1 text-sm font-bold">
              <button
                type="button"
                onClick={() => setStatusTab('ALL')}
                className={`rounded-lg px-3.5 py-2 transition ${
                  statusTab === 'ALL'
                    ? 'bg-emerald-900 text-white shadow-2xs'
                    : 'text-stone-700 hover:text-stone-950'
                }`}
              >
                ทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => setStatusTab('TODO')}
                className={`rounded-lg px-3.5 py-2 transition ${
                  statusTab === 'TODO'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-stone-700 hover:text-stone-950'
                }`}
              >
                ยังไม่เสร็จ
              </button>
              <button
                type="button"
                onClick={() => setStatusTab('DONE')}
                className={`rounded-lg px-3.5 py-2 transition ${
                  statusTab === 'DONE'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-stone-700 hover:text-stone-950'
                }`}
              >
                ทำเสร็จแล้ว
              </button>
            </div>

            <select
              aria-label="กรองตามระยะการเพาะปลูก"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-800"
            >
              <option value="ALL">ทุกระยะการทำนา</option>
              <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
              <option value="ระยะปักดำ">ระยะปักดำ</option>
              <option value="ระยะแตกกอ">ระยะแตกกอ</option>
              <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
              <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
            </select>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* ฝั่งซ้าย 8 คอลัมน์: แสดงแฟ้มเปิด-ปิดแยกตามแต่ละแปลงนา */}
          <div className="lg:col-span-8 space-y-4">
            {memberPlots.map((plot, idx) => {
              const visibilityMode = normalizeVisibilityMode(
                plot.visibilityMode ?? plot.historyVisibility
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

              // ตรวจสอบว่าแปลงถูกจำกัดสิทธิ์การดูทั้งหมดหรือไม่ (PRIVATE หรือ GROUP_ONLY สำหรับผู้ไม่มีสิทธิ์)
              const isPlotLockedByPrivacy =
                !isPlotOwnerOrAdmin &&
                (visibilityMode === 'PRIVATE' ||
                  (visibilityMode === 'GROUP_ONLY' &&
                    !['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(
                      activeActor.role
                    )));

              const doneCount = visiblePlotLogs.filter((l) => l.done).length;
              const todoCount = visiblePlotLogs.filter((l) => !l.done).length;
              const progressPercent =
                visiblePlotLogs.length === 0
                  ? 0
                  : Math.round((doneCount / visiblePlotLogs.length) * 100);

              const displayedLogs = visiblePlotLogs.filter((log) => {
                if (statusTab === 'TODO' && log.done) return false;
                if (statusTab === 'DONE' && !log.done) return false;
                if (stageFilter !== 'ALL' && log.stage !== stageFilter) return false;
                return true;
              });

              const varietyLabel =
                varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety;
              const isAddOpenForThisPlot = openAddPlotId === plot.id;

              return (
                <section
                  key={plot.id}
                  className="overflow-hidden rounded-xl border-2 border-stone-200 bg-white shadow-2xs transition"
                >
                  {/* สันแฟ้มแต่ละแปลงนา — คลิกเพื่อเปิด/ปิดแฟ้ม */}
                  <div className="flex flex-col gap-3 border-b border-stone-100 bg-stone-50/70 p-4 sm:p-5">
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
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-block h-3 w-3 rounded-full border border-white shadow-xs shrink-0"
                            style={{ backgroundColor: plot.color }}
                          />
                          <h2 className="font-heading text-base sm:text-lg font-bold text-stone-950">
                            {plot.name}
                          </h2>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                              visibilityMode === 'PRIVATE'
                                ? 'border-rose-300 bg-rose-50 text-rose-900'
                                : visibilityMode === 'GROUP_ONLY'
                                ? 'border-amber-300 bg-amber-50 text-amber-950'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            }`}
                          >
                            สิทธิ์การแชร์: {visibilityMeta.shortLabel}
                          </span>
                          <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                            ความคืบหน้า {progressPercent}%
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-stone-600">
                          เจ้าของแปลง: <strong className="text-stone-900">{plot.ownerName}</strong> • พันธุ์ข้าว:{' '}
                          <strong className="text-emerald-900">{varietyLabel}</strong> • เนื้อที่:{' '}
                          {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.
                        </div>
                      </div>
                      <span className="mt-1 shrink-0 text-stone-500">
                        {isFolderOpen ? (
                          <ChevronDown className="h-5 w-5" />
                        ) : (
                          <ChevronRight className="h-5 w-5" />
                        )}
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/70">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/?plotId=${plot.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-950 hover:bg-emerald-100"
                        >
                          <MapPin className="h-3.5 w-3.5 text-emerald-800" />
                          <span>ดูบนแผนที่ & GPS</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setStarredPlotIds((prev) =>
                              prev.includes(plot.id)
                                ? prev.filter((id) => id !== plot.id)
                                : [...prev, plot.id]
                            );
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                            isStarredPlot
                              ? 'border-amber-400 bg-amber-100 text-amber-950'
                              : 'border-stone-200 bg-white text-stone-600 hover:bg-amber-50'
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              isStarredPlot ? 'fill-amber-500 text-amber-600' : 'text-stone-400'
                            }`}
                          />
                          <span>{isStarredPlot ? 'ติดดาวแล้ว' : 'ติดดาว'}</span>
                        </button>
                        <Lock className="h-3.5 w-3.5 text-emerald-800" />
                        <select
                          aria-label={`ระดับสิทธิ์การแชร์ของ ${plot.name}`}
                          disabled={!isPlotOwnerOrAdmin}
                          value={visibilityMode}
                          onChange={(e) =>
                            handleChangePlotVisibility(
                              e.target.value as CanonicalVisibilityMode,
                              plot.id
                            )
                          }
                          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 disabled:opacity-55"
                        >
                          <option value="PRIVATE">
                            {HISTORY_VISIBILITY_META.PRIVATE.label}
                          </option>
                          <option value="GROUP_ONLY">
                            {HISTORY_VISIBILITY_META.GROUP_ONLY.label}
                          </option>
                          <option value="PUBLIC">
                            {HISTORY_VISIBILITY_META.PUBLIC.label}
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
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-900"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>เพิ่มบันทึกในแปลงนี้</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isFolderOpen && (
                    <div className="p-5 sm:p-6 space-y-4">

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
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2">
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
                              <label className="block font-bold text-stone-800 mb-1">
                                ระยะการเพาะปลูก
                              </label>
                              <select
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
                              <label className="block font-bold text-stone-800 mb-1">วันที่</label>
                              <input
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

                          <input
                            type="text"
                            required
                            value={newLogTitle}
                            onChange={(e) => setNewLogTitle(e.target.value)}
                            placeholder="ชื่อกิจกรรม เช่น ใส่ปุ๋ยรับท้อง / ถอนพันธุ์ปนครั้งที่ 2..."
                            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm"
                          />
                          <input
                            type="text"
                            value={newLogNote}
                            onChange={(e) => setNewLogNote(e.target.value)}
                            placeholder="หมายเหตุหรือรายละเอียดเพิ่มเติม..."
                            className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm"
                          />

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100">
                                <Camera className="h-4 w-4 text-emerald-800" />
                                <span>แนบรูปภาพ</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handlePhotoUpload}
                                  className="hidden"
                                />
                              </label>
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
                              <button
                                type="submit"
                                className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-900"
                              >
                                บันทึกรายการ
                              </button>
                            </div>
                          </div>
                        </form>
                      )}

                      {/* รายการเช็กลิสต์ของแปลงนี้ */}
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
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                  <button
                                    type="button"
                                    disabled={!isPlotOwnerOrAdmin}
                                    onClick={() => handleToggleLogDone(log.id)}
                                    className="mt-0.5 shrink-0 transition active:scale-95 disabled:opacity-50"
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
                                            : 'bg-amber-600 text-white'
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

                                <div className="flex items-center gap-2">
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
                                        onClick={() => handleToggleSingleLogVisibility(log)}
                                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
                                      >
                                        {log.isPublic ? 'ซ่อนเป็นส่วนตัว' : 'เปิดเผย'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDeleteLog({ id: log.id, title: log.title })
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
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
                                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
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
                  )}
                </section>
              );
            })}
          </div>

          {/* ฝั่งขวา 4 คอลัมน์: คำอธิบายสิทธิ์ 3 ระดับ + ภาพ 4 ระยะ + คลังความรู้ */}
          <aside className="space-y-6 lg:col-span-4">
            <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-2.5 text-xs">
              <h2 className="font-heading text-base font-bold text-stone-950">
                สิทธิ์การแชร์บันทึกการทำนา 3 ระดับ
              </h2>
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
            </section>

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
                      className="h-24 w-full object-cover"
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
                <input
                  type="text"
                  required
                  value={newPostTopic}
                  onChange={(e) => setNewPostTopic(e.target.value)}
                  placeholder="หัวข้อเทคนิคการทำนา..."
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:bg-white"
                />
                <textarea
                  rows={2}
                  required
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  placeholder="แบ่งปันเคล็ดลับดูแลแปลงนา..."
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:bg-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-emerald-800 py-2 text-sm font-bold text-white hover:bg-emerald-900"
                >
                  บันทึกความรู้
                </button>
              </form>

              <div className="space-y-3">
                {knowledgePosts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 space-y-1.5"
                  >
                    <h3 className="text-sm font-bold text-stone-950">{post.topic}</h3>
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
      </div>

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 p-4"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4"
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
                <label className="block font-bold text-stone-800 mb-1">สาเหตุที่รายงาน:</label>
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
                <label className="block font-bold text-stone-800 mb-1">รายละเอียดเพิ่มเติม:</label>
                <textarea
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
      {confirmDeleteLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4"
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
    </AppShell>
  );
}
