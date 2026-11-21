"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckSquare,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Plus,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { useThungLom } from '../../context/ThungLomContext';
import { HistoryVisibilityMode, canViewActivityLog } from '../../types/thunglom';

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
    selectedPlot,
    hasEditPermission,
    handleSelectPlot,
    activityLogs,
    setStatusBanner,
    handleChangePlotVisibility,
    handleToggleSingleLogVisibility,
    handleToggleLogDone,
    handleAddActivityLog,
  } = useThungLom();

  // แยกแท็บสถานะและตัวกรองระยะเพื่อจัดการงานได้ง่ายขึ้นมาก
  const [statusTab, setStatusTab] = useState<ChecklistStatusTab>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [showAddForm, setShowAddForm] = useState<boolean>(false);

  // ฟอร์มเพิ่มบันทึกกิจกรรมการทำนา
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

  const [knowledgePosts, setKnowledgePosts] = useState<KnowledgePost[]>(INITIAL_KNOWLEDGE_POSTS);
  const [newPostTopic, setNewPostTopic] = useState<string>('');
  const [newPostContent, setNewPostContent] = useState<string>('');

  const allVisiblePlotLogs = useMemo(() => {
    return activityLogs
      .filter((log) => log.plotId === selectedPlot.id)
      .filter((log) => canViewActivityLog(activeActor, selectedPlot, log));
  }, [activityLogs, selectedPlot, activeActor]);

  const todoCount = useMemo(
    () => allVisiblePlotLogs.filter((l) => !l.done).length,
    [allVisiblePlotLogs]
  );
  const doneCount = useMemo(
    () => allVisiblePlotLogs.filter((l) => l.done).length,
    [allVisiblePlotLogs]
  );
  const progressPercent = useMemo(() => {
    if (allVisiblePlotLogs.length === 0) return 0;
    return Math.round((doneCount / allVisiblePlotLogs.length) * 100);
  }, [doneCount, allVisiblePlotLogs.length]);

  const displayedLogs = useMemo(() => {
    return allVisiblePlotLogs.filter((log) => {
      if (statusTab === 'TODO' && log.done) return false;
      if (statusTab === 'DONE' && !log.done) return false;
      if (stageFilter !== 'ALL' && log.stage !== stageFilter) return false;
      return true;
    });
  }, [allVisiblePlotLogs, statusTab, stageFilter]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setNewLogPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const applyQuickTemplate = (tpl: (typeof QUICK_ACTIVITY_TEMPLATES)[number]) => {
    setShowAddForm(true);
    setNewLogStage(tpl.stage);
    setNewLogTitle(tpl.title);
    setNewLogNote(tpl.note);
    setNewLogPhotoUrl(STAGE_SAMPLE_PHOTOS[tpl.photoKey].url);
    setStatusBanner(`เลือกแม่แบบ "${tpl.label}" พร้อมภาพหลักฐานแล้ว กดบันทึกได้เลย`);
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
    setShowAddForm(false);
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

  return (
    <AppShell>
      <div className="space-y-6">
        {/* แถบเลือกแปลงนาและลิงก์ไปหน้าแจ้งปัญหาที่แยกออกไปแล้ว */}
        <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-5 shadow-2xs flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-800">
              <Layers className="h-4 w-4 text-emerald-800" />
              <span>เลือกแปลงเพาะปลูก:</span>
            </span>
            <select
              aria-label="เลือกแปลงนา"
              value={selectedPlot.id}
              onChange={(e) => {
                const found = plots.find((p) => p.id === e.target.value);
                if (found) handleSelectPlot(found);
              }}
              className="rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm font-bold text-stone-900"
            >
              {plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.ownerName}
                </option>
              ))}
            </select>
          </div>

          <Link
            href="/reports"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-950 transition hover:bg-amber-100"
          >
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            <span>ไปหน้าแจ้งปัญหา / ขอรับต้นกล้า →</span>
          </Link>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* ฝั่งซ้าย 8 คอลัมน์: เช็กลิสต์บันทึกการทำนาแบบติ๊กถูกและแยกหมวดชัดเจน */}
          <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs lg:col-span-8 space-y-5">
            <div className="flex flex-col gap-3 border-b border-stone-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-heading text-xl font-bold text-stone-950">
                  เช็กลิสต์บันทึกการทำนา — {selectedPlot.name}
                </h1>
                <p className="mt-0.5 text-sm text-stone-600">
                  กดช่องสี่เหลี่ยมหน้างานเพื่อติ๊กถูกว่าทำเสร็จแล้ว แยกดูงานค้างและงานเสร็จได้ทันที
                </p>
              </div>

              <div className="flex flex-col items-start sm:items-end">
                <span className="flex items-center gap-1 text-xs font-bold text-stone-600">
                  <Lock className="h-3.5 w-3.5 text-emerald-800" />
                  <span>ความเป็นส่วนตัวของแปลงนี้:</span>
                </span>
                <select
                  aria-label="โหมดการเปิดเผยประวัติแปลงนา"
                  disabled={!hasEditPermission}
                  value={selectedPlot.historyVisibility ?? 'PUBLIC_ALL'}
                  onChange={(e) =>
                    handleChangePlotVisibility(e.target.value as HistoryVisibilityMode)
                  }
                  className="mt-1 rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-900 disabled:opacity-50"
                >
                  <option value="PUBLIC_ALL">เปิดเผยให้สมาชิกดูได้ทั้งหมด</option>
                  <option value="SELECTIVE">เลือกเปิดเผยเฉพาะบางรายการ</option>
                  <option value="PRIVATE_ALL">ซ่อนทั้งหมดเป็นส่วนตัว</option>
                </select>
              </div>
            </div>

            {/* แถบสรุปความคืบหน้าใหญ่ชัดเจน */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-bold text-stone-900">
                  ความคืบหน้าการทำนา: ทำเสร็จแล้ว{' '}
                  <strong className="text-emerald-800">{doneCount}</strong> รายการ • ยังไม่เสร็จ{' '}
                  <strong className="text-amber-800">{todoCount}</strong> รายการ
                </span>
                <span className="font-heading text-base font-extrabold text-emerald-900">
                  {progressPercent}%
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-white border border-emerald-200">
                <div
                  className="h-full rounded-full bg-emerald-700 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* แถบแยกหมวดบันทึก (ทั้งหมด | ยังไม่เสร็จ | ทำเสร็จแล้ว) + กรองตามระยะ + ปุ่มเพิ่มบันทึก */}
            <div className="flex flex-wrap items-center justify-between gap-3">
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

              <div className="flex flex-wrap items-center gap-2">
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

                {hasEditPermission && (
                  <button
                    type="button"
                    onClick={() => setShowAddForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-900"
                  >
                    <Plus className="h-4 w-4" />
                    <span>เพิ่มรายการทำนา</span>
                  </button>
                )}
              </div>
            </div>

            {!hasEditPermission && (
              <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                <ShieldCheck className="h-5 w-5 shrink-0 text-amber-700" />
                <span>
                  ท่านกำลังดูข้อมูลแปลงของสมาชิกท่านอื่น ระบบแสดงเฉพาะรายการที่เจ้าของแปลงอนุญาตให้เปิดเผย
                </span>
              </div>
            )}

            {/* ฟอร์มเพิ่มรายการทำนาใหม่ (พับเปิดได้ + 5 แม่แบบด่วน) */}
            {hasEditPermission && showAddForm && (
              <form
                onSubmit={onSubmitLog}
                className="rounded-xl border-2 border-emerald-200 bg-emerald-50/40 p-4 space-y-3.5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-emerald-950">เพิ่มรายการกิจกรรมการทำนาใหม่:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_ACTIVITY_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => applyQuickTemplate(tpl)}
                        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-800 hover:border-emerald-700 hover:bg-emerald-50"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="block font-bold text-stone-800 mb-1">ระยะการเพาะปลูก</label>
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
                      <span>เปิดให้สมาชิกอื่นดูได้</span>
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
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

            {/* รายการบันทึกแบบติ๊กถูกใหญ่ อ่านง่าย แยกสถานะชัดเจน */}
            <div className="space-y-3">
              {displayedLogs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-600">
                  ไม่พบรายการบันทึกในหมวดที่เลือก
                </div>
              ) : (
                displayedLogs.map((log) => (
                  <div
                    key={log.id}
                    className={`rounded-xl border p-4 transition ${
                      log.done
                        ? 'border-emerald-200 bg-emerald-50/35'
                        : 'border-amber-300 bg-amber-50/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        {/* ปุ่มติ๊กถูกขนาดใหญ่กดง่ายสำหรับเกษตรกร */}
                        <button
                          type="button"
                          disabled={!hasEditPermission}
                          onClick={() => handleToggleLogDone(log.id)}
                          className="mt-0.5 shrink-0 transition active:scale-95 disabled:opacity-50"
                          title={log.done ? 'ติ๊กออกเพื่อเปลี่ยนเป็นยังไม่เสร็จ' : 'ติ๊กถูกเมื่อทำเสร็จแล้ว'}
                        >
                          {log.done ? (
                            <CheckSquare className="h-7 w-7 text-emerald-700" />
                          ) : (
                            <Square className="h-7 w-7 text-amber-600" />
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
                            <span className="font-mono text-xs text-stone-600">{log.date}</span>
                          </div>

                          <h3
                            className={`mt-1.5 font-heading text-base font-bold ${
                              log.done ? 'text-stone-800' : 'text-stone-950'
                            }`}
                          >
                            {log.title}
                          </h3>
                          <p className="mt-1 text-sm leading-relaxed text-stone-700">{log.note}</p>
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
                                  <span>เปิดเผย</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" />
                                  <span>ส่วนตัว</span>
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
                                meta: `${log.stage} • วันที่ ${log.date}`,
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
                        {hasEditPermission && (
                          <button
                            type="button"
                            onClick={() => handleToggleSingleLogVisibility(log)}
                            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
                          >
                            {log.isPublic ? 'ตั้งเป็นส่วนตัว' : 'เปิดเผย'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* ฝั่งขวา 4 คอลัมน์: อัลบั้ม 4 ระยะ + คลังองค์ความรู้ */}
          <aside className="space-y-6 lg:col-span-4">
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
                        title: `${item.label} — ${selectedPlot.name}`,
                        meta: `เจ้าของแปลง: ${selectedPlot.ownerName}`,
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
    </AppShell>
  );
}
