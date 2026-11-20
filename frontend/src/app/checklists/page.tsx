"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  FileCheck2,
  Layers,
  Lock,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { useThungLom } from '../../context/ThungLomContext';
import {
  HistoryVisibilityMode,
  IssueTargetAudience,
  canViewActivityLog,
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
    <path d="M0 325 Q200 295 400 325 T640 310 L640 400 L0 400 Z" fill="rgba(255,255,255,0.12)"/>
    <text x="40" y="165" fill="#ffffff" font-family="sans-serif" font-size="30" font-weight="700">${title}</text>
    <text x="40" y="210" fill="rgba(255,255,255,0.9)" font-family="sans-serif" font-size="18">${subtitle}</text>
    <text x="40" y="365" fill="rgba(255,255,255,0.75)" font-family="sans-serif" font-size="14">กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม หมู่ที่ 9</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const STAGE_SAMPLE_PHOTOS: Record<string, { label: string; url: string }> = {
  PREP: {
    label: 'ระยะเตรียมแปลง',
    url: makeStageIllustrationSvg('#5d4037', '#8d6e63', 'ระยะเตรียมแปลงนา', 'ไถดะ ไถแปร ปรับระดับหน้าดิน ไม่เผาตอซัง'),
  },
  SEEDLING: {
    label: 'ระยะกล้า/แตกกอ',
    url: makeStageIllustrationSvg('#1b5e20', '#43a047', 'ระยะกล้าและแตกกอ', 'หว่านเมล็ดพันธุ์คัดพิเศษ 15 กก./ไร่'),
  },
  PANICLE: {
    label: 'ระยะตั้งท้อง/ออกรวง',
    url: makeStageIllustrationSvg('#2e7d32', '#66bb6a', 'ระยะตั้งท้องและออกรวง', 'ใส่ปุ๋ยรับท้องและตัดถอนพันธุ์ปน (Roguing)'),
  },
  HARVEST: {
    label: 'ระยะเก็บเกี่ยว',
    url: makeStageIllustrationSvg('#b45309', '#d97706', 'ระยะเก็บเกี่ยวเมล็ดพันธุ์', 'ระบายน้ำ ตรวจความชื้น เก็บเกี่ยวส่งโรงสี'),
  },
};

const QUICK_ACTIVITY_TEMPLATES = [
  {
    label: 'ไถเตรียมดิน',
    stage: 'ระยะเตรียมดินและเพาะกล้า',
    title: 'ไถดะ-ไถแปร และปรับระดับหน้าดินพร้อมปลูก',
    note: 'ดินร่วนซุย ระดับน้ำสม่ำเสมอ ไม่เผาตอซังตามเกณฑ์ GAP',
    photoKey: 'PREP',
  },
  {
    label: 'หว่านเมล็ดพันธุ์/ปักดำ',
    stage: 'ระยะปักดำ',
    title: 'หว่านเมล็ดพันธุ์ข้าวคัดพิเศษ อัตรา 15 กก./ไร่',
    note: 'เมล็ดพันธุ์กลุ่มบ้านทุ่งล้อม ม.9 งอกสม่ำเสมอ',
    photoKey: 'SEEDLING',
  },
  {
    label: 'ใส่ปุ๋ยบำรุงต้นข้าว',
    stage: 'ระยะแตกกอ',
    title: 'ใส่ปุ๋ยบำรุงระยะแตกกอ / รับท้องตามค่าวิเคราะห์ดิน',
    note: 'ต้นข้าวเขียวแข็งแรง แตกกอดี ลดต้นทุนปุ๋ยเคมี',
    photoKey: 'PANICLE',
  },
  {
    label: 'ตรวจตัดพันธุ์ปน',
    stage: 'ระยะตั้งท้องและออกรวง',
    title: 'เดินสำรวจและตัดถอนพันธุ์ปน / ข้าวดีด (Roguing)',
    note: 'แปลงสะอาด ผ่านเกณฑ์เมล็ดพันธุ์บริสุทธิ์ชั้นพันธุ์ขยาย',
    photoKey: 'PANICLE',
  },
  {
    label: 'เตรียมเก็บเกี่ยว',
    stage: 'ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์',
    title: 'ระบายน้ำออกและตรวจความชื้นก่อนเก็บเกี่ยว',
    note: 'รวงสุกเหลืองทอง ความชื้นเหมาะสม พร้อมเก็บเกี่ยวส่งโรงสี',
    photoKey: 'HARVEST',
  },
];

const INITIAL_KNOWLEDGE_POSTS: KnowledgePost[] = [
  {
    id: 'KP-01',
    topic: 'เทคนิคการตัดถอนพันธุ์ปน (Roguing) 3 ระยะสำคัญสำหรับเมล็ดพันธุ์ข้าว',
    content:
      'ควรเดินสำรวจแปลง 3 ครั้ง คือ ระยะแตกกอสูงสุด ระยะออกรวง 50% และระยะพลับพลึง โดยถอนต้นที่สูงหรือเตี้ยกว่าพันธุ์หลักและต้นที่มีสีใบผิดปกติออกทั้งหมด เพื่อให้ได้ความบริสุทธิ์เกิน 99%',
    author: 'นายอานุก (ประธานกลุ่ม)',
    date: '2026-10-18',
  },
  {
    id: 'KP-02',
    topic: 'การจัดการน้ำแบบเปียกสลับแห้ง (AWD) ช่วยลดเพลี้ยกระโดดและต้นทุนสูบน้ำ',
    content:
      'ปล่อยให้น้ำแห้งขลุกขลิกในระยะแตกกอสลับกับการเติมน้ำ 5 ซม. ช่วยให้รากข้าวแข็งแรง ลำต้นไม่ล้มง่าย และลดความชื้นสะสมที่เป็นแหล่งเพาะพันธุ์เพลี้ยกระโดดสีน้ำตาล',
    author: 'นายวัชระ ใจดี (รองประธาน)',
    date: '2026-10-24',
  },
];

export default function ChecklistsAndIssuesPage() {
  const {
    activeActor,
    plots,
    selectedPlot,
    hasEditPermission,
    handleSelectPlot,
    activityLogs,
    issueReports,
    setStatusBanner,
    handleChangePlotVisibility,
    handleToggleSingleLogVisibility,
    handleToggleLogDone,
    handleAddActivityLog,
    handleSubmitIssueReport,
    handleUpdateIssueStatus,
    handleEscalateIssueToPresident,
  } = useThungLom();

  // ฟอร์มเพิ่มบันทึกกิจกรรมการทำนา
  const [newLogStage, setNewLogStage] = useState<string>('ระยะแตกกอ');
  const [newLogDate, setNewLogDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [newLogTitle, setNewLogTitle] = useState<string>('');
  const [newLogNote, setNewLogNote] = useState<string>('');
  const [newLogDone, setNewLogDone] = useState<boolean>(true);
  const [newLogIsPublic, setNewLogIsPublic] = useState<boolean>(true);
  const [newLogPhotoUrl, setNewLogPhotoUrl] = useState<string>('');

  // โมดอลดูภาพหลักฐานขยาย
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    url: string;
    title: string;
    meta: string;
  } | null>(null);

  // ฟอร์มแจ้งปัญหา 2 ช่องทาง
  const [issueAudience, setIssueAudience] = useState<IssueTargetAudience>('GROUP_ORG');
  const [issuePlotId, setIssuePlotId] = useState<string>(selectedPlot.id);
  const [issueType, setIssueType] = useState<string>('โรคใบไหม้ / โรคใบจุดสีน้ำตาล');
  const [issueSeverity, setIssueSeverity] = useState<string>('ปานกลาง (ต้องรีบดูแล / ปรับปรุงข้อมูล)');
  const [issueDetail, setIssueDetail] = useState<string>('');
  const [issueSolution, setIssueSolution] = useState<string>('');
  const [issuePhotoUrl, setIssuePhotoUrl] = useState<string>('');
  const [issueFilterAudience, setIssueFilterAudience] = useState<'ALL' | IssueTargetAudience>('ALL');

  const handleIssuePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setIssuePhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  // ส่วนที่ 3: คลังองค์ความรู้การเพาะปลูกข้าว
  const [knowledgePosts, setKnowledgePosts] = useState<KnowledgePost[]>(INITIAL_KNOWLEDGE_POSTS);
  const [newPostTopic, setNewPostTopic] = useState<string>('');
  const [newPostContent, setNewPostContent] = useState<string>('');

  const visibleLogsForSelectedPlot = useMemo(() => {
    return activityLogs
      .filter((log) => log.plotId === selectedPlot.id)
      .filter((log) => canViewActivityLog(activeActor, selectedPlot, log));
  }, [activityLogs, selectedPlot, activeActor]);

  const totalLogsCountForSelectedPlot = useMemo(
    () => activityLogs.filter((log) => log.plotId === selectedPlot.id).length,
    [activityLogs, selectedPlot.id]
  );

  const completedLogsCount = useMemo(
    () => visibleLogsForSelectedPlot.filter((l) => l.done).length,
    [visibleLogsForSelectedPlot]
  );

  const progressPercent = useMemo(() => {
    if (visibleLogsForSelectedPlot.length === 0) return 0;
    return Math.round((completedLogsCount / visibleLogsForSelectedPlot.length) * 100);
  }, [completedLogsCount, visibleLogsForSelectedPlot.length]);

  const filteredIssues = useMemo(() => {
    if (issueFilterAudience === 'ALL') return issueReports;
    return issueReports.filter((item) => item.targetAudience === issueFilterAudience);
  }, [issueReports, issueFilterAudience]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewLogPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyQuickTemplate = (tpl: (typeof QUICK_ACTIVITY_TEMPLATES)[number]) => {
    setNewLogStage(tpl.stage);
    setNewLogTitle(tpl.title);
    setNewLogNote(tpl.note);
    setNewLogPhotoUrl(STAGE_SAMPLE_PHOTOS[tpl.photoKey].url);
    setStatusBanner(`เลือกแม่แบบกิจกรรม "${tpl.label}" พร้อมภาพหลักฐานตัวอย่างแล้ว`);
  };

  const onSubmitLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogTitle.trim()) return;
    handleAddActivityLog({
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
  };

  const onSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueDetail.trim()) return;
    const ok = await handleSubmitIssueReport({
      plotId: issuePlotId,
      targetAudience: issueAudience,
      issueType,
      severity: issueSeverity,
      detail: issueDetail,
      solution: issueSolution,
      photoUrl: issuePhotoUrl || undefined,
    });
    if (ok) {
      setIssueDetail('');
      setIssueSolution('');
      setIssuePhotoUrl('');
    }
  };

  const onSubmitKnowledgePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostTopic.trim() || !newPostContent.trim()) return;
    const created: KnowledgePost = {
      id: `KP-${Date.now().toString().slice(-4)}`,
      topic: newPostTopic.trim(),
      content: newPostContent.trim(),
      author: `${activeActor.name.split(' (')[0]} (${activeActor.roleLabel})`,
      date: new Date().toISOString().slice(0, 10),
    };
    setKnowledgePosts((prev) => [created, ...prev]);
    setNewPostTopic('');
    setNewPostContent('');
    setStatusBanner(`บันทึกองค์ความรู้ "${created.topic}" เข้าสู่คลังความรู้กลุ่มเรียบร้อยแล้ว`);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* แถบเลือกแปลงนา */}
        <section className="flex flex-col gap-3 rounded-xl border border-[#dde0d8] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3d473f]">
              <Layers className="h-4 w-4 text-[#1b5e20]" />
              <span>เลือกแปลงเพาะปลูก:</span>
            </span>
            <select
              aria-label="เลือกแปลงนา"
              value={selectedPlot.id}
              onChange={(e) => {
                const found = plots.find((p) => p.id === e.target.value);
                if (found) {
                  handleSelectPlot(found);
                  setIssuePlotId(found.id);
                }
              }}
              className="rounded-lg border border-[#cfd4c9] bg-[#f8f9f5] px-3 py-1.5 text-xs font-semibold text-[#1c241e]"
            >
              {plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — เจ้าของ: {p.ownerName} ({p.rai} ไร่ {p.ngan} งาน)
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* ส่วนที่ 1: ระบบบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก (Progress Bar + แม่แบบด่วน + ภาพถ่าย 4 ระยะ + Privacy 3 โหมด) */}
        <section className="rounded-xl border border-[#dde0d8] bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-3 border-b border-[#eceee7] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1b5e20]">
                ส่วนที่ 1 : ระบบบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก (เพื่อป้องกันการหลงลืม)
              </span>
              <h2 className="mt-0.5 font-heading text-lg font-bold text-[#1c241e]">
                บันทึกกิจกรรมการทำนาและทะเบียนภาพถ่ายหลักฐาน — {selectedPlot.name}
              </h2>
            </div>

            <div className="flex flex-col items-start sm:items-end">
              <span className="flex items-center gap-1 text-xs font-semibold text-[#3d473f]">
                <Lock className="h-3.5 w-3.5 text-[#1b5e20]" />
                <span>โหมดการเปิดเผยประวัติแปลงนา:</span>
              </span>
              <select
                aria-label="โหมดการเปิดเผยประวัติแปลงนา"
                disabled={!hasEditPermission}
                value={selectedPlot.historyVisibility ?? 'PUBLIC_ALL'}
                onChange={(e) =>
                  handleChangePlotVisibility(e.target.value as HistoryVisibilityMode)
                }
                className="mt-1 rounded-lg border border-[#cfd4c9] bg-[#f8f9f5] px-2.5 py-1.5 text-xs font-semibold text-[#1c241e] disabled:opacity-50"
              >
                <option value="PUBLIC_ALL">เปิดเผยทุกบันทึกให้สมาชิกดูได้ (PUBLIC_ALL)</option>
                <option value="SELECTIVE">เลือกเปิดเผยเฉพาะบางบันทึก (SELECTIVE)</option>
                <option value="PRIVATE_ALL">ซ่อนบันทึกทั้งหมดเป็นส่วนตัว (PRIVATE_ALL)</option>
              </select>
            </div>
          </div>

          {/* แถบความคืบหน้า (Progress Bar) */}
          <div className="rounded-lg border border-[#e2e5dd] bg-[#f8f9f5] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#3d473f]">
                ความคืบหน้ากิจกรรมการเพาะปลูกที่บันทึกไว้ (แสดงผล {visibleLogsForSelectedPlot.length} จาก{' '}
                {totalLogsCountForSelectedPlot} รายการ):
              </span>
              <span className="font-bold text-[#1b5e20]">
                ดำเนินการแล้ว {completedLogsCount} / {visibleLogsForSelectedPlot.length} รายการ ({progressPercent}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e2e5dd]">
              <div
                className="h-full rounded-full bg-[#1b5e20] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {!hasEditPermission && (
            <div className="flex items-center gap-2 rounded-lg border border-[#e5d5b5] bg-[#fdf8ed] px-3.5 py-2.5 text-xs text-[#6e511b]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#b45309]" />
              <span>
                ท่านกำลังดูข้อมูลในฐานะสมาชิกท่านอื่น ระบบแสดงเฉพาะรายการบันทึกที่เจ้าของแปลงอนุญาตให้เปิดเผยเท่านั้น
                และสงวนสิทธิ์การแก้ไขไว้เฉพาะเจ้าของแปลงหรือแอดมิน
              </span>
            </div>
          )}

          {/* ฟอร์มเพิ่มกิจกรรม + แม่แบบมาตรฐาน 5 ขั้นตอน + แนบภาพหลักฐาน */}
          {hasEditPermission && (
            <form
              onSubmit={onSubmitLog}
              className="rounded-lg border border-[#dde0d8] bg-[#fafaf7] p-4 space-y-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#1c241e]">เพิ่มบันทึกกิจกรรมการทำนาใหม่:</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#5a665c]">แม่แบบกิจกรรมมาตรฐาน:</span>
                  {QUICK_ACTIVITY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => applyQuickTemplate(tpl)}
                      className="rounded-md border border-[#cfd4c9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3d473f] transition hover:border-[#1b5e20] hover:bg-[#edf5ef] hover:text-[#144718]"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="block font-semibold text-[#3d473f]">ระยะการเพาะปลูก</label>
                  <select
                    value={newLogStage}
                    onChange={(e) => setNewLogStage(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#cfd4c9] bg-white px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="ระยะเตรียมดินและเพาะกล้า">1. ระยะเตรียมดินและเพาะกล้า</option>
                    <option value="ระยะปักดำ">2. ระยะปักดำ / หว่านเมล็ดพันธุ์</option>
                    <option value="ระยะแตกกอ">3. ระยะแตกกอและบำรุงต้นข้าว</option>
                    <option value="ระยะตั้งท้องและออกรวง">4. ระยะตั้งท้อง ออกรวง และตัดพันธุ์ปน</option>
                    <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">5. ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-[#3d473f]">วันที่ดำเนินการ</label>
                  <input
                    type="date"
                    value={newLogDate}
                    onChange={(e) => setNewLogDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#cfd4c9] bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block font-semibold text-[#3d473f]">หัวข้อกิจกรรมการทำนา</label>
                  <input
                    type="text"
                    required
                    value={newLogTitle}
                    onChange={(e) => setNewLogTitle(e.target.value)}
                    placeholder="เช่น ใส่ปุ๋ยระยะแตกกอ / สำรวจและตัดถอนพันธุ์ปนครั้งที่ 2"
                    className="mt-1 w-full rounded-md border border-[#cfd4c9] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <input
                    type="text"
                    value={newLogNote}
                    onChange={(e) => setNewLogNote(e.target.value)}
                    placeholder="รายละเอียดการปฏิบัติงาน / ต้นทุน / ผลการตรวจแปลงเพิ่มเติม..."
                    className="w-full rounded-md border border-[#cfd4c9] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
                  <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#144718]">
                    <input
                      type="checkbox"
                      checked={newLogDone}
                      onChange={(e) => setNewLogDone(e.target.checked)}
                      className="h-4 w-4 accent-[#1b5e20]"
                    />
                    <span>ทำเสร็จแล้ว</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-[#3d473f]">
                    <input
                      type="checkbox"
                      checked={newLogIsPublic}
                      onChange={(e) => setNewLogIsPublic(e.target.checked)}
                      className="h-4 w-4 accent-[#1b5e20]"
                    />
                    <span>เปิดให้สมาชิกดูได้</span>
                  </label>
                </div>
              </div>

              {/* แนบภาพถ่ายหลักฐานจากเครื่องหรือเลือกภาพ 4 ระยะ */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e6e8e1] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#cfd4c9] bg-white px-3 py-1.5 font-semibold text-[#1c241e] hover:bg-[#eef1ea]">
                    <Camera className="h-3.5 w-3.5 text-[#1b5e20]" />
                    <span>แนบรูปหลักฐานจากเครื่อง</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <span className="text-[11px] text-[#5a665c]">หรือภาพตัวอย่าง 4 ระยะ:</span>
                  {Object.entries(STAGE_SAMPLE_PHOTOS).map(([key, item]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNewLogPhotoUrl(item.url)}
                      className="rounded border border-[#cfd4c9] bg-white px-2 py-1 text-[11px] font-medium text-[#3d473f] hover:bg-[#edf5ef]"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {newLogPhotoUrl && (
                    <div className="flex items-center gap-2 rounded-md border border-[#b7d9bf] bg-white px-2 py-1">
                      <img
                        src={newLogPhotoUrl}
                        alt="ตัวอย่างภาพหลักฐาน"
                        className="h-7 w-10 rounded object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setNewLogPhotoUrl('')}
                        className="text-[11px] font-semibold text-[#b91c1c] hover:underline"
                      >
                        ลบภาพ
                      </button>
                    </div>
                  )}
                  <button
                    type="submit"
                    className="rounded-lg bg-[#1b5e20] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#144718]"
                  >
                    บันทึกกิจกรรมการทำนา
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* ทะเบียนภาพถ่ายหลักฐาน 4 ระยะสำคัญ */}
          <div className="rounded-lg border border-[#e2e5dd] bg-[#f8f9f5] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-bold text-[#1c241e]">
                  ทะเบียนภาพถ่ายหลักฐานการเพาะปลูกแยกตามระยะ (4 ระยะสำคัญ)
                </h3>
                <p className="text-[11px] text-[#5a665c]">
                  คลิกที่ภาพเพื่อตรวจสอบขนาดขยายสำหรับเก็บเป็นประวัติการเพาะปลูกประจำแปลง
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Object.entries(STAGE_SAMPLE_PHOTOS).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    setLightboxPhoto({
                      url: item.url,
                      title: `${item.label} — ${selectedPlot.name}`,
                      meta: `เจ้าของแปลง: ${selectedPlot.ownerName} • พันธุ์ข้าว: ${selectedPlot.riceVariety}`,
                    })
                  }
                  className="group overflow-hidden rounded-lg border border-[#d8dcd3] bg-white text-left transition hover:border-[#1b5e20]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#eef1ea]">
                    <img
                      src={item.url}
                      alt={item.label}
                      className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                    />
                  </div>
                  <div className="px-2.5 py-2 text-[11px] font-bold text-[#1c241e]">
                    {item.label}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* รายการบันทึกกิจกรรมการทำนา */}
          <div className="space-y-2.5">
            {visibleLogsForSelectedPlot.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#cfd4c9] bg-[#fafaf7] p-6 text-center text-sm text-[#5a665c]">
                ไม่พบรายการบันทึกที่เปิดเผยสำหรับผู้เข้าชม หรือเจ้าของแปลงตั้งค่าซ่อนประวัติการทำนาไว้เป็นส่วนตัว
              </div>
            ) : (
              visibleLogsForSelectedPlot.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-[#e2e5dd] bg-[#fafaf7] p-4 transition hover:border-[#b9c2b8]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        disabled={!hasEditPermission}
                        onClick={() => handleToggleLogDone(log.id)}
                        className="mt-0.5 text-[#1b5e20] disabled:opacity-60"
                        title="สลับสถานะดำเนินการเสร็จสิ้น"
                      >
                        {log.done ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <Circle className="h-5 w-5 text-[#9ca69d]" />
                        )}
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#e8efe9] px-2 py-0.5 text-[11px] font-semibold text-[#1b5e20]">
                            {log.stage}
                          </span>
                          <span className="font-mono text-xs text-[#5a665c]">{log.date}</span>
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                              log.isPublic
                                ? 'bg-[#e6f4ea] text-[#137333]'
                                : 'bg-[#fce8e6] text-[#c5221f]'
                            }`}
                          >
                            {log.isPublic ? (
                              <>
                                <Eye className="h-3 w-3" />
                                <span>เปิดเผยสาธารณะ</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3 w-3" />
                                <span>ซ่อนเฉพาะเจ้าของแปลง</span>
                              </>
                            )}
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-[#1c241e]">{log.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#3d473f]">{log.note}</p>
                        <div className="mt-1.5 text-[11px] text-[#5f6b61]">
                          ผู้บันทึกข้อมูล: <strong>{log.by}</strong>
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
                              meta: `${log.stage} • วันที่ ${log.date} • ผู้บันทึก: ${log.by}`,
                            })
                          }
                          className="overflow-hidden rounded-md border border-[#cfd4c9]"
                          title="คลิกดูภาพหลักฐานขยาย"
                        >
                          <img
                            src={log.photoUrl}
                            alt={log.title}
                            className="h-12 w-16 object-cover"
                          />
                        </button>
                      )}
                      {hasEditPermission && (
                        <button
                          type="button"
                          onClick={() => handleToggleSingleLogVisibility(log)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#cfd4c9] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1c241e] hover:bg-[#f1f5f2]"
                        >
                          {log.isPublic ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5 text-[#b91c1c]" />
                              <span>ซ่อนรายการนี้</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5 text-[#1b5e20]" />
                              <span>เปิดเผย</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* ส่วนที่ 2 (7 คอลัมน์): แจ้งปัญหา 2 ช่องทาง + ส่วนที่ 3 (5 คอลัมน์): คลังองค์ความรู้การทำนา */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* ส่วนที่ 2: แจ้งปัญหา 2 ช่องทาง */}
          <div className="rounded-xl border border-[#dde0d8] bg-white p-5 sm:p-6 lg:col-span-7">
            <div className="border-b border-[#eceee7] pb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#b45309]">
                ส่วนที่ 2 : ระบบติดตามและตรวจสอบประวัติปัญหาที่เกิดขึ้นในแต่ละแปลงนา
              </span>
              <h2 className="mt-0.5 font-heading text-lg font-bold text-[#1c241e]">
                แจ้งปัญหาการเพาะปลูกถึงกลุ่ม / แจ้งปัญหาระบบถึงแอดมิน
              </h2>
            </div>

            <form onSubmit={onSubmitIssue} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setIssueAudience('GROUP_ORG');
                    setIssueType('โรคใบไหม้ / โรคใบจุดสีน้ำตาล');
                    setIssueSeverity('ปานกลาง (ต้องรีบดูแล / ปรับปรุงข้อมูล)');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border p-2.5 font-bold transition ${
                    issueAudience === 'GROUP_ORG'
                      ? 'border-[#1b5e20] bg-[#edf5ef] text-[#144718]'
                      : 'border-[#cfd4c9] bg-[#fafaf7] text-[#4a554c]'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4" />
                  <span>1. แจ้งปัญหาแปลงนาถึงกลุ่ม</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIssueAudience('SYSTEM_ADMIN');
                    setIssueType('แจ้งปัญหาระบบ / พิกัดแผนที่คลาดเคลื่อน');
                    setIssueSeverity('ต่ำ (พบจุดเล็กน้อย / ข้อเสนอแนะทั่วไป)');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border p-2.5 font-bold transition ${
                    issueAudience === 'SYSTEM_ADMIN'
                      ? 'border-[#1e3a8a] bg-[#eff6ff] text-[#1e3a8a]'
                      : 'border-[#cfd4c9] bg-[#fafaf7] text-[#4a554c]'
                  }`}
                >
                  <Wrench className="h-4 w-4" />
                  <span>2. แจ้งแอดมิน / เสนอแนะระบบ</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-[#3d473f]">แปลงเพาะปลูกต้นทาง</label>
                  <select
                    value={issuePlotId}
                    onChange={(e) => setIssuePlotId(e.target.value)}
                    className="mt-1 h-[34px] w-full truncate rounded-md border border-[#cfd4c9] bg-white px-2.5 text-xs font-medium"
                  >
                    {plots.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.rai} ไร่ {p.ngan} งาน)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#3d473f]">ประเภทเรื่อง</label>
                  <select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#cfd4c9] bg-white px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="โรคใบไหม้ / โรคใบจุดสีน้ำตาล">โรคใบไหม้ / โรคใบจุดสีน้ำตาล</option>
                    <option value="ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน">ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน</option>
                    <option value="เพลี้ยไฟ / เพลี้ยกระโดดสีน้ำตาล">เพลี้ยไฟ / เพลี้ยกระโดดสีน้ำตาล</option>
                    <option value="ฝนแล้ง / ขาดแคลนน้ำในแปลง">ฝนแล้ง / ขาดแคลนน้ำในแปลง</option>
                    <option value="แจ้งปัญหาระบบ / พิกัดแผนที่คลาดเคลื่อน">แจ้งปัญหาระบบ / พิกัดแผนที่คลาดเคลื่อน</option>
                    <option value="ข้อเสนอแนะพัฒนาระบบสารสนเทศ">ข้อเสนอแนะพัฒนาระบบสารสนเทศ</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#3d473f]">ระดับความสำคัญ</label>
                  <input
                    type="text"
                    required
                    value={issueSeverity}
                    onChange={(e) => setIssueSeverity(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#cfd4c9] bg-white px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={issueDetail}
                  onChange={(e) => setIssueDetail(e.target.value)}
                  placeholder="รายละเอียดปัญหาที่พบ หรือเรื่องที่ต้องการแจ้ง..."
                  className="w-full rounded-md border border-[#cfd4c9] bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={issueSolution}
                  onChange={(e) => setIssueSolution(e.target.value)}
                  placeholder="แนวทางการจัดการเบื้องต้น (ถ้ามี)..."
                  className="w-full rounded-md border border-[#cfd4c9] bg-white px-3 py-2 text-xs"
                />
              </div>

              {/* บังคับแนบรูปภาพหลักฐานและพิกัดแปลงสำหรับเกษตรกรแจ้งปัญหาโรคพืช/ขอรับต้นกล้า */}
              <div className="rounded-lg border border-[#dde0d8] bg-[#fafaf7] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#b7d9bf] bg-[#edf5ef] px-2.5 py-1 text-[11px] font-bold text-[#144718] hover:bg-[#dfeee2]">
                      <Camera className="h-3.5 w-3.5" />
                      <span>แนบรูปหลักฐาน (บังคับสำหรับเกษตรกร/ขอต้นกล้า)</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleIssuePhotoUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setIssuePhotoUrl(STAGE_SAMPLE_PHOTOS.PANICLE.url)}
                      className="rounded border border-[#cfd4c9] bg-white px-2 py-1 text-[11px] font-semibold text-[#3d473f] hover:bg-[#f1f2ec]"
                    >
                      ภาพโรคพืชตัวอย่าง
                    </button>
                    <button
                      type="button"
                      onClick={() => setIssuePhotoUrl(STAGE_SAMPLE_PHOTOS.SEEDLING.url)}
                      className="rounded border border-[#cfd4c9] bg-white px-2 py-1 text-[11px] font-semibold text-[#3d473f] hover:bg-[#f1f2ec]"
                    >
                      ภาพขอต้นกล้าตัวอย่าง
                    </button>
                  </div>
                  {issuePhotoUrl && (
                    <div className="flex items-center gap-2">
                      <img
                        src={issuePhotoUrl}
                        alt="ภาพหลักฐานปัญหา"
                        className="h-7 w-10 rounded border border-[#cfd4c9] object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setIssuePhotoUrl('')}
                        className="text-[11px] font-semibold text-[#b91c1c] hover:underline"
                      >
                        ลบภาพ
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className={`w-full rounded-lg px-4 py-2 text-xs font-bold text-white transition ${
                  issueAudience === 'GROUP_ORG'
                    ? 'bg-[#b45309] hover:bg-[#92400e]'
                    : 'bg-[#1e3a8a] hover:bg-[#172e6e]'
                }`}
              >
                {issueAudience === 'GROUP_ORG'
                  ? 'ส่งรายงานปัญหาแปลงนาถึงกลุ่มผู้ผลิตเมล็ดพันธุ์'
                  : 'ส่งแจ้งปัญหาระบบ / ข้อเสนอแนะถึงแอดมิน'}
              </button>
            </form>

            <div className="mt-5 border-t border-[#eceee7] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#3d473f]">รายการแจ้งปัญหาล่าสุด</h3>
                <select
                  value={issueFilterAudience}
                  onChange={(e) =>
                    setIssueFilterAudience(e.target.value as 'ALL' | IssueTargetAudience)
                  }
                  className="rounded-md border border-[#cfd4c9] bg-[#fafaf7] px-2.5 py-1 text-xs font-semibold"
                >
                  <option value="ALL">ทุกช่องทาง ({issueReports.length})</option>
                  <option value="GROUP_ORG">แจ้งกลุ่ม/องค์กร (GROUP_ORG)</option>
                  <option value="SYSTEM_ADMIN">แจ้งแอดมินระบบ (SYSTEM_ADMIN)</option>
                </select>
              </div>

              <div className="mt-3 space-y-2.5">
                {filteredIssues.map((item) => {
                  const statusBadgeClass =
                    item.status === 'รอดำเนินการ'
                      ? 'bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]'
                      : item.status === 'แก้ไขแล้ว'
                      ? 'bg-[#dcfce7] text-[#166534] border-[#86efac]'
                      : 'bg-[#fef3c7] text-[#92400e] border-[#fcd34d]';
                  const statusDisplay =
                    item.status === 'กำลังติดตาม' ? 'กำลังตรวจสอบ' : item.status;
                  const isOrgMember = activeActor.role === 'MEMBER';
                  const isExecutive = ['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(
                    activeActor.role
                  );
                  const canTriage = isOrgMember || isExecutive;

                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-[#e2e5dd] bg-[#fafaf7] p-3 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-bold ${statusBadgeClass}`}
                          >
                            {statusDisplay}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              item.targetAudience === 'SYSTEM_ADMIN'
                                ? 'bg-[#dbeafe] text-[#1e3a8a]'
                                : 'bg-[#e8efe9] text-[#1b5e20]'
                            }`}
                          >
                            {item.targetLabel}
                          </span>
                          {item.escalatedToPresident && (
                            <span className="rounded border border-[#d8b4fe] bg-[#f3e8ff] px-2 py-0.5 text-[10px] font-bold text-[#6b21a8]">
                              ส่งต่อให้ประธานแล้ว
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-[#5f6b61]">{item.date}</span>
                      </div>

                      <div className="font-bold text-[#1c241e]">{item.issueType}</div>
                      <div className="text-[11px] text-[#3d473f]">
                        แปลงต้นทาง: <strong>{item.plotName}</strong> ({item.plotRaiInfo})
                        {item.plotCoords ? ` • พิกัด (${item.plotCoords})` : ''}
                      </div>
                      <p className="text-[#3d473f]">{item.detail}</p>
                      {item.photoUrl && (
                        <img
                          src={item.photoUrl}
                          alt="ภาพหลักฐานปัญหา"
                          className="h-20 w-32 rounded border border-[#cfd4c9] object-cover"
                        />
                      )}
                      <div className="rounded bg-white px-2.5 py-1.5 text-[11px] text-[#4a554c]">
                        แนวทาง: {item.solution}
                      </div>

                      {/* ปุ่มคัดกรอง 2 ระดับ (org_member คัดกรอง/ส่งต่อให้ประธาน, president/admin อนุมัติปิดเคส) */}
                      {canTriage && item.status !== 'แก้ไขแล้ว' && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {item.status === 'รอดำเนินการ' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateIssueStatus(item.id, 'กำลังตรวจสอบ')}
                              className="rounded bg-[#d97706] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#b45309]"
                            >
                              รับเรื่อง / กำลังตรวจสอบ
                            </button>
                          )}
                          {isOrgMember && !item.escalatedToPresident && (
                            <button
                              type="button"
                              onClick={() => handleEscalateIssueToPresident(item.id)}
                              className="rounded bg-[#7e22ce] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#6b21a8]"
                            >
                              ส่งต่อให้ประธาน
                            </button>
                          )}
                          {(isExecutive || (isOrgMember && !item.escalatedToPresident)) && (
                            <button
                              type="button"
                              onClick={() => handleUpdateIssueStatus(item.id, 'แก้ไขแล้ว')}
                              className="rounded bg-[#15803d] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#166534]"
                            >
                              แก้ไขแล้ว
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ส่วนที่ 3: คลังองค์ความรู้และเทคนิคการเพาะปลูกเมล็ดพันธุ์ข้าว */}
          <div className="rounded-xl border border-[#dde0d8] bg-white p-5 sm:p-6 lg:col-span-5">
            <div className="border-b border-[#eceee7] pb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1b5e20]">
                ส่วนที่ 3 : ระบบแบ่งปันและแลกเปลี่ยนองค์ความรู้
              </span>
              <h2 className="mt-0.5 flex items-center gap-2 font-heading text-lg font-bold text-[#1c241e]">
                <BookOpen className="h-5 w-5 text-[#1b5e20]" />
                <span>คลังองค์ความรู้และเทคนิคการเพาะปลูกข้าว</span>
              </h2>
            </div>

            <form
              onSubmit={onSubmitKnowledgePost}
              className="mt-4 space-y-2.5 rounded-lg border border-[#e2e5dd] bg-[#fafaf7] p-4 text-xs"
            >
              <div className="font-bold text-[#1c241e]">บันทึกองค์ความรู้และเทคนิคการเพาะปลูกใหม่:</div>
              <input
                type="text"
                required
                value={newPostTopic}
                onChange={(e) => setNewPostTopic(e.target.value)}
                placeholder="หัวข้อองค์ความรู้ เช่น แนวทางการคัดแยกพันธุ์ปนก่อนเก็บเกี่ยว..."
                className="w-full rounded-md border border-[#cfd4c9] bg-white px-3 py-2 text-xs"
              />
              <textarea
                rows={3}
                required
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                placeholder="ระบุรายละเอียดเทคนิคหรือข้อแนะนำที่เป็นประโยชน์ต่อสมาชิกในกลุ่ม..."
                className="w-full rounded-md border border-[#cfd4c9] bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-[#1b5e20] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#144718]"
              >
                บันทึกองค์ความรู้เข้าสู่ระบบ
              </button>
            </form>

            <div className="mt-4 space-y-3">
              {knowledgePosts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-lg border border-[#e2e5dd] bg-[#fafaf7] p-3.5 text-xs"
                >
                  <div className="font-bold text-[#1c241e]">{post.topic}</div>
                  <p className="mt-1.5 leading-relaxed text-[#3d473f]">{post.content}</p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#5a665c]">
                    <span>ผู้แบ่งปัน: <strong>{post.author}</strong></span>
                    <span className="font-mono">{post.date}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* โมดอลดูภาพหลักฐานการทำนาแบบขยาย (Photo Lightbox) */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c241e]/75 p-4 backdrop-blur-xs"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-xl border border-[#cfd4c9] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#144718] px-4 py-3 text-white">
              <h3 className="font-heading text-sm font-bold">{lightboxPhoto.title}</h3>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="rounded-md bg-white/10 p-1 text-white hover:bg-white/20"
                aria-label="ปิดภาพขยาย"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.title}
                className="max-h-80 w-full rounded-lg border border-[#dde0d8] object-cover"
              />
              <div className="rounded-lg border border-[#c8dfd0] bg-[#edf5ef] px-3 py-2 text-xs text-[#144718]">
                {lightboxPhoto.meta}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
