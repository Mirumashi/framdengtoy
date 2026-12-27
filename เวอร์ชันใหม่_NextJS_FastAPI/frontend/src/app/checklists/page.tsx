"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import UnifiedChecklistCreateModal, { UnifiedCreateKind } from '../../components/UnifiedChecklistCreateModal';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Bell,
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
  FolderPlus,
  Globe,
  GripVertical,
  Link2,
  Lock,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sprout,
  Square,
  Star,
  StickyNote,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import ChecklistBoardView from '../../components/ChecklistBoardView';
import ChecklistCalendarView from '../../components/ChecklistCalendarView';
import { Input, Textarea, FieldLabel } from '../../components/ui/form-controls';
import { Button } from '../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../components/ui/dropdown-menu';
import { TimeWheelPicker } from '../../components/ui/TimeWheelPicker';
import { useThungLom } from '../../context/ThungLomContext';
import {
  ActivityLogShareRequest,
  CanonicalVisibilityMode,
  FarmPlot,
  FarmingActivityLog,
  FolderShareLinkPreview,
  HISTORY_VISIBILITY_META,
  NoteFolder,
  QuickNote,
  ShareLogMode,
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

interface ScheduledAlert {
  id: string;
  mode: 'ONCE' | 'WINDOW';
  time: string;
  windowStart: string;
  windowEnd: string;
  intervalMins: number;
  subject: string;
  body: string;
  withEmail: boolean;
  toEmail?: string;
  webhookUrl?: string;
  dateMode?: 'EVERY_DAY' | 'SINGLE_DATE' | 'DATE_RANGE';
  date?: string;
  dateStart?: string;
  dateEnd?: string;
  repeatDaily?: boolean;
  enabled?: boolean;
  lastFiredSlot?: string;
  sourceKind?: 'CUSTOM' | 'NOTE' | 'LOG';
  sourceId?: string;
  createdAt?: string;
}

function playReminderChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore audio autoplay restrictions
  }
}

const SCHEDULED_ALERTS_STORAGE_KEY = 'thunglom_scheduled_alerts_v1';
const LOG_SUBNOTES_STORAGE_KEY = 'thunglom_log_subnotes_v1';
const NEARBY_PLOT_RADIUS_KM = 30;

interface LogSubNote {
  id: string;
  logId: string;
  authorId: string;
  authorName: string;
  content: string;
  visibilityMode: 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';
  createdAt: string;
}

function getPlotCentroid(plot: FarmPlot): [number, number] | null {
  if (!Array.isArray(plot.points) || plot.points.length === 0) return null;
  let latSum = 0;
  let lngSum = 0;
  let count = 0;
  for (const pt of plot.points) {
    if (Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
      latSum += pt[0];
      lngSum += pt[1];
      count += 1;
    }
  }
  return count > 0 ? [latSum / count, lngSum / count] : null;
}

function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function formatThaiDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace('T', ' ');
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear() + 543;
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min} น.`;
}

function parseHHMMToMins(hhmm: string): number | null {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

const NOTE_COLOR_PRESETS = [
  '#15803d',
  '#0d9488',
  '#0284c7',
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#475569',
] as const;

function ColorPickerField({
  label,
  value,
  fallbackColor = '#15803d',
  onChange,
  onClear,
}: {
  label: string;
  value: string;
  fallbackColor?: string;
  onChange: (color: string) => void;
  onClear: () => void;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {NOTE_COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            title={`เลือกสี ${c}`}
            aria-label={`เลือกสี ${c}`}
            onClick={() => onChange(c)}
            style={{ backgroundColor: c }}
            className={`h-6 w-6 rounded-full border transition ${
              value.toLowerCase() === c.toLowerCase()
                ? 'scale-110 border-stone-900 ring-2 ring-stone-400 ring-offset-1'
                : 'border-white/80 opacity-85 hover:opacity-100'
            }`}
          />
        ))}
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50">
          <input
            type="color"
            aria-label="เลือกสีอิสระ"
            value={value || fallbackColor}
            onChange={(e) => onChange(e.target.value)}
            className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
          />
          <span>เลือกสีเอง</span>
        </label>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
        >
          ล้างสี
        </button>
      </div>
    </div>
  );
}

function sortByOrderIds<T extends { id: string }>(items: T[], orderIds: string[]): T[] {
  if (orderIds.length === 0) return items;
  const rank = new Map<string, number>();
  orderIds.forEach((id, i) => rank.set(id, i));
  return [...items].sort((a, b) => {
    const ra = rank.get(a.id);
    const rb = rank.get(b.id);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return 0;
  });
}

function reorderIds(
  prevOrder: string[],
  currentVisibleIds: string[],
  sourceId: string,
  targetId: string
): string[] {
  if (!sourceId || !targetId || sourceId === targetId) return prevOrder;
  const merged = [...prevOrder];
  for (const id of currentVisibleIds) {
    if (!merged.includes(id)) merged.push(id);
  }
  const fromIdx = merged.indexOf(sourceId);
  const toIdx = merged.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return prevOrder;
  const next = [...merged];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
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
    selectedPlot,
    activityLogs,
    riceVarieties,
    setStatusBanner,
    handleUpdatePlotColor,
    handleCreateNewPlot,
    handleChangePlotVisibility,
    handleSetPlotArchived,
    handleDeletePlot,
    handleToggleSingleLogVisibility,
    handleToggleLogDone,
    handleUpdateActivityLog,
    handleAddActivityLog,
    handlePrependLocalActivityLog,
    handleDeleteActivityLog,
    handleSubmitIssueReport,
  } = useThungLom();

  // เลือกดูรายชื่อสมาชิกรายบุคคล (ค่าเริ่มต้นดูของทุกคนหรือเลือกเฉพาะบุคคลได้)
  const [selectedMemberId, setSelectedMemberId] = useState<string>('ALL');
  const [scopeFilter, setScopeFilter] = useState<'MINE' | 'SHARED' | 'ALL'>('ALL');
  const [showDistantPlots, setShowDistantPlots] = useState<boolean>(false);
  const [activitySearchQuery, setActivitySearchQuery] = useState<string>('');
  const [statusTab, setStatusTab] = useState<ChecklistStatusTab>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [logSortMode, setLogSortMode] = useState<'TIME_DESC' | 'TIME_ASC' | 'CUSTOM'>('TIME_DESC');
  const [logOrderIds, setLogOrderIds] = useState<string[]>([]);
  const logOrderLoadedRef = useRef<boolean>(false);
  const [draggedLogId, setDraggedLogId] = useState<string | null>(null);
  const [draggedSubNoteId, setDraggedSubNoteId] = useState<string | null>(null);
  const [subNoteOrderIds, setSubNoteOrderIds] = useState<string[]>([]);
  const [alertFilterFolderId, setAlertFilterFolderId] = useState<string>('ALL');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!logOrderLoadedRef.current) {
      logOrderLoadedRef.current = true;
      try {
        const raw = window.localStorage.getItem('thunglom_log_order_ids_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) setLogOrderIds(parsed as string[]);
        }
      } catch {
        // ignore
      }
      return;
    }
    try {
      window.localStorage.setItem('thunglom_log_order_ids_v1', JSON.stringify(logOrderIds));
    } catch {
      // ignore
    }
  }, [logOrderIds]);
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [deleteModePlotId, setDeleteModePlotId] = useState<string | null>(null);
  const [photoUploadError, setPhotoUploadError] = useState<string>('');
  const [starredOnly, setStarredOnly] = useState<boolean>(false);
  const [openAddPlotId, setOpenAddPlotId] = useState<string | null>(null);
  const [quickAddScrollPlotId, setQuickAddScrollPlotId] = useState<string | null>(null);
  // สถานะเปิด-ปิดแฟ้มแปลงนา (Accordion Folder) และติดดาวแฟ้มแปลง
  const [openFolderPlots, setOpenFolderPlots] = useState<Record<string, boolean>>({});
  const prefersReducedMotion = useReducedMotion();
  const [viewMode, setViewMode] = useState<'FOLDERS' | 'BOARD' | 'CALENDAR'>('FOLDERS');
  const [confirmDeletePlot, setConfirmDeletePlot] = useState<FarmPlot | null>(null);
  const [isDeletingPlot, setIsDeletingPlot] = useState<boolean>(false);
  const canDeletePlotPerm = activeActor.role === 'ADMIN';
  const [starredPlotIds, setStarredPlotIds] = useState<string[]>([]);
  const [starredHydrated, setStarredHydrated] = useState<boolean>(false);
  const [archivedPlots, setArchivedPlots] = useState<FarmPlot[]>([]);
  const [showArchivedModal, setShowArchivedModal] = useState<boolean>(false);
  const [hiddenPlotIds, setHiddenPlotIds] = useState<string[]>([]);
  const [hiddenHydrated, setHiddenHydrated] = useState<boolean>(false);
  const [showHiddenModal, setShowHiddenModal] = useState<boolean>(false);
  const [linkedPlotIdsByPlotId, setLinkedPlotIdsByPlotId] = useState<Record<string, string[]>>({});
  const [selectedLinkedPlotByFolder, setSelectedLinkedPlotByFolder] = useState<Record<string, string>>({});
  const [customFolderAddLogId, setCustomFolderAddLogId] = useState<string | null>(null);
  const [customFolderTargetPlotId, setCustomFolderTargetPlotId] = useState<string>('');
  const [linkingPlotId, setLinkingPlotId] = useState<string | null>(null);
  const [mapChoiceTarget, setMapChoiceTarget] = useState<{
    primary: FarmPlot | null;
    linked: FarmPlot[];
    folderName?: string;
  } | null>(null);
  const [confirmCancelPublicShare, setConfirmCancelPublicShare] = useState<{
    plot: FarmPlot;
    nextMode: CanonicalVisibilityMode;
  } | null>(null);

  // แฟ้มอิสระ + โน้ตด่วนนอกแฟ้ม (ลากวาง/ย้ายเข้าแฟ้มได้ + สิทธิ์ 3 ระดับ) + แจ้งเตือนคอม/มือถือ & เมล
  const [noteFolders, setNoteFolders] = useState<NoteFolder[]>([]);
  const [quickNotes, setQuickNotes] = useState<QuickNote[]>([]);
  const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);
  const [draggedFolderId, setDraggedFolderId] = useState<string | null>(null);
  const [draggedPlotId, setDraggedPlotId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [folderOrderIds, setFolderOrderIds] = useState<string[]>([]);
  const [folderOrderHydrated, setFolderOrderHydrated] = useState<boolean>(false);
  const [noteOrderIds, setNoteOrderIds] = useState<string[]>([]);
  const [noteOrderHydrated, setNoteOrderHydrated] = useState<boolean>(false);
  const [noteColors, setNoteColors] = useState<Record<string, string>>({});
  const [noteColorsHydrated, setNoteColorsHydrated] = useState<boolean>(false);
  const [logEndDates, setLogEndDates] = useState<Record<string, string>>({});
  const [logEndDatesHydrated, setLogEndDatesHydrated] = useState<boolean>(false);
  const pendingLogEndDateRef = useRef<{
    plotId: string;
    date: string;
    title: string;
    endDate: string;
  } | null>(null);
  const [plotFolderOverrides, setPlotFolderOverrides] = useState<
    Record<string, { name?: string; color?: string }>
  >({});
  const [editingPlotFolder, setEditingPlotFolder] = useState<{
    id: string;
    name: string;
    color: string;
  } | null>(null);
  const [editingLog, setEditingLog] = useState<{
    id: string;
    plotId: string;
    title: string;
    note: string;
    stage: string;
    date: string;
    endDate: string;
    done: boolean;
    isPublic: boolean;
    color: string;
  } | null>(null);
  const [editingFolder, setEditingFolder] = useState<{
    id: string;
    name: string;
    description: string;
    visibilityMode: CanonicalVisibilityMode;
    color: string;
  } | null>(null);
  const [editingNote, setEditingNote] = useState<{
    id: string;
    title: string;
    note: string;
    visibilityMode: CanonicalVisibilityMode;
    color: string;
  } | null>(null);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [newFolderDesc, setNewFolderDesc] = useState<string>('');
  const [newFolderVisibility, setNewFolderVisibility] = useState<CanonicalVisibilityMode>('PRIVATE');
  const [newFolderSelectedPlotIds, setNewFolderSelectedPlotIds] = useState<string[]>([]);
  const [newFolderError, setNewFolderError] = useState<string | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState<boolean>(false);
  const [isInboxFormOpen, setIsInboxFormOpen] = useState<boolean>(false);
  const [unifiedCreateOpen, setUnifiedCreateOpen] = useState<boolean>(false);
  const [unifiedCreateKind, setUnifiedCreateKind] = useState<UnifiedCreateKind>('LOG');
  const [unifiedCreateLockedFolderId, setUnifiedCreateLockedFolderId] = useState<string | undefined>(undefined);
  const [unifiedCreateLockedLabel, setUnifiedCreateLockedLabel] = useState<string | undefined>(undefined);
  const openUnifiedCreate = (kind: UnifiedCreateKind, folderId?: string, folderLabel?: string) => {
    setUnifiedCreateKind(kind);
    setUnifiedCreateLockedFolderId(folderId);
    setUnifiedCreateLockedLabel(folderLabel);
    setUnifiedCreateOpen(true);
  };
  const [newNoteTitle, setNewNoteTitle] = useState<string>('');
  const [newNoteBody, setNewNoteBody] = useState<string>('');
  const [newNoteVisibility, setNewNoteVisibility] = useState<CanonicalVisibilityMode>('PRIVATE');
  const [newNoteTargetFolderId, setNewNoteTargetFolderId] = useState<string>('');
  const [alertModalOpen, setAlertModalOpen] = useState<boolean>(false);
  const [alertSourceKind, setAlertSourceKind] = useState<'CUSTOM' | 'NOTE' | 'LOG'>('CUSTOM');
  const [alertSourceId, setAlertSourceId] = useState<string>('');
  const [selectedAlertNoteIds, setSelectedAlertNoteIds] = useState<string[]>([]);
  const [selectedAlertLogIds, setSelectedAlertLogIds] = useState<string[]>([]);
  const [alertEmailTo, setAlertEmailTo] = useState<string>('');
  const [alertWebhookUrl, setAlertWebhookUrl] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem('thunglom_alert_webhook_url_v1');
      if (saved) setAlertWebhookUrl(saved);
    } catch {
      // ignore
    }
  }, []);
  const [alertSubject, setAlertSubject] = useState<string>('แจ้งเตือนงานทำนา กลุ่มเมล็ดพันธุ์ข้าวทุ่งล้อม ม.9');
  const [alertBody, setAlertBody] = useState<string>('');
  const [isSendingAlert, setIsSendingAlert] = useState<boolean>(false);
  const [alertScheduleMode, setAlertScheduleMode] = useState<'NOW' | 'ONCE' | 'WINDOW'>('NOW');
  const [alertTime, setAlertTime] = useState<string>('12:00');
  const [alertWindowStart, setAlertWindowStart] = useState<string>('14:00');
  const [alertWindowEnd, setAlertWindowEnd] = useState<string>('16:00');
  const [alertIntervalMins, setAlertIntervalMins] = useState<number>(30);
  const [alertDateMode, setAlertDateMode] = useState<'EVERY_DAY' | 'SINGLE_DATE' | 'DATE_RANGE'>('EVERY_DAY');
  const [alertDate, setAlertDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [alertDateStart, setAlertDateStart] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [alertDateEnd, setAlertDateEnd] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [activeReminderToast, setActiveReminderToast] = useState<{
    subject: string;
    body: string;
    timeLabel: string;
  } | null>(null);
  const [scheduledAlerts, setScheduledAlerts] = useState<ScheduledAlert[]>([]);
  const scheduledAlertsHydratedRef = useRef<boolean>(false);

  const [folderShareTarget, setFolderShareTarget] = useState<{
    sourceType: 'PLOT' | 'CUSTOM_FOLDER';
    id: string;
    name: string;
    visibilityMode: CanonicalVisibilityMode;
    sharedWith: string[];
  } | null>(null);
  const [sharedWithInput, setSharedWithInput] = useState<string>('');
  const [folderShareMode, setFolderShareMode] = useState<'VIEW_ONLY' | 'COPY_TO_USE'>('VIEW_ONLY');
  const [folderShareUrl, setFolderShareUrl] = useState<string>('');
  const [folderShareBusy, setFolderShareBusy] = useState<boolean>(false);
  const [incomingFolderShare, setIncomingFolderShare] = useState<FolderShareLinkPreview | null>(null);
  const [incomingFolderTargetPlotId, setIncomingFolderTargetPlotId] = useState<string>('');
  const [copyingFolderShare, setCopyingFolderShare] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('folderShare')?.trim();
    if (!token) return;
    void (async () => {
      const res = await apiClient.getFolderShareLinkPreview(token);
      if (res.ok && res.data) {
        setIncomingFolderShare(res.data);
      } else {
        setStatusBanner(res.errorMessage || 'ไม่พบลิงก์แชร์แฟ้มนี้ หรือลิงก์หมดอายุแล้ว');
      }
    })();
  }, [setStatusBanner]);

  useEffect(() => {
    let active = true;
    void (async () => {
      let localFolders: NoteFolder[] = [];
      let localNotes: QuickNote[] = [];
      try {
        const rawFolders = window.localStorage.getItem('thunglom_local_note_folders_v1');
        if (rawFolders) {
          const parsed = JSON.parse(rawFolders);
          if (Array.isArray(parsed)) localFolders = parsed;
        }
        const rawNotes = window.localStorage.getItem('thunglom_local_quick_notes_v1');
        if (rawNotes) {
          const parsed = JSON.parse(rawNotes);
          if (Array.isArray(parsed)) localNotes = parsed;
        }
      } catch {
        // ignore localStorage read errors
      }
      const [fldRes, noteRes, subRes, alertRes] = await Promise.all([
        apiClient.listNoteFolders(activeActor),
        apiClient.listQuickNotes(activeActor),
        apiClient.listLogSubNotes(activeActor),
        apiClient.listScheduledAlerts(activeActor),
      ]);
      if (!active) return;
      const apiFolders = fldRes.ok && fldRes.data ? fldRes.data : [];
      const mergedFolders = [
        ...apiFolders,
        ...localFolders.filter((lf) => !apiFolders.some((af) => af.id === lf.id)),
      ];
      setNoteFolders(mergedFolders);

      const apiNotes = noteRes.ok && noteRes.data ? noteRes.data : [];
      const mergedNotes = [
        ...apiNotes,
        ...localNotes.filter((ln) => !apiNotes.some((an) => an.id === ln.id)),
      ];
      setQuickNotes(mergedNotes);

      if (subRes.ok && subRes.data) {
        setLogSubNotes((prev) => {
          const grouped: Record<string, LogSubNote[]> = { ...prev };
          subRes.data!.forEach((sn) => {
            const list = grouped[sn.logId] ?? [];
            if (!list.some((item) => item.id === sn.id)) {
              grouped[sn.logId] = [...list, sn];
            }
          });
          return grouped;
        });
      }

      if (alertRes.ok && alertRes.data) {
        const mapped: ScheduledAlert[] = alertRes.data.map((r) => ({
          id: String(r.id ?? ''),
          mode: (String(r.mode ?? 'ONCE') as 'ONCE' | 'WINDOW'),
          time: String(r.time ?? '08:00'),
          windowStart: String(r.window_start ?? '08:00'),
          windowEnd: String(r.window_end ?? '17:00'),
          intervalMins: Number(r.interval_mins ?? 30),
          subject: String(r.subject ?? ''),
          body: String(r.body ?? ''),
          withEmail: Boolean(r.with_email),
          toEmail: r.email_to ? String(r.email_to) : undefined,
          webhookUrl: r.webhook_url ? String(r.webhook_url) : undefined,
          dateMode: (String(r.date_mode ?? 'EVERY_DAY') as 'EVERY_DAY' | 'SINGLE_DATE' | 'DATE_RANGE'),
          date: r.date ? String(r.date) : undefined,
          dateStart: r.date_start ? String(r.date_start) : undefined,
          dateEnd: r.date_end ? String(r.date_end) : undefined,
          repeatDaily: String(r.date_mode ?? 'EVERY_DAY') === 'EVERY_DAY',
          enabled: r.enabled !== false,
          lastFiredSlot: r.last_fired_slot ? String(r.last_fired_slot) : undefined,
          sourceKind: (String(r.source_kind ?? 'CUSTOM') as 'CUSTOM' | 'NOTE' | 'LOG'),
          sourceId: r.source_id ? String(r.source_id) : undefined,
          createdAt: String(r.created_at ?? ''),
        }));
        setScheduledAlerts((prev) => [
          ...mapped,
          ...prev.filter((la) => !mapped.some((ma) => ma.id === la.id)),
        ]);
      }
    })();
    return () => {
      active = false;
    };
  }, [apiClient, activeActor]);

  const handleCreateCustomFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) {
      setNewFolderError('กรุณากรอกชื่อแฟ้มก่อนกดสร้าง');
      return;
    }
    if (!activeActor.memberId) {
      setNewFolderError('กรุณาสลับบัญชีเข้าสู่ระบบด้านบนก่อนสร้างแฟ้ม');
      return;
    }
    setNewFolderError(null);
    setIsCreatingFolder(true);
    try {
      const res = await apiClient.createNoteFolder(
        { name, description: newFolderDesc.trim(), visibilityMode: newFolderVisibility },
        activeActor
      );
      let created: NoteFolder | null = res.ok && res.data ? res.data : null;
      let savedLocally = false;

      if (!created) {
        // Fallback to localStorage when backend is unavailable or returns transient failure
        const nowIso = new Date().toISOString();
        created = {
          id: `local-folder-${Date.now()}`,
          name,
          description: newFolderDesc.trim(),
          color: '#047857',
          ownerMemberId: activeActor.memberId,
          ownerName: activeActor.name.split(' (')[0],
          visibilityMode: newFolderVisibility,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        savedLocally = true;
        try {
          const raw = window.localStorage.getItem('thunglom_local_note_folders_v1');
          const existing: NoteFolder[] = raw ? JSON.parse(raw) : [];
          window.localStorage.setItem(
            'thunglom_local_note_folders_v1',
            JSON.stringify([created, ...(Array.isArray(existing) ? existing : [])])
          );
        } catch {
          // ignore storage quota errors
        }
      }

      if (created) {
        const createdId = created.id;
        setNoteFolders((prev) => [created!, ...prev]);
        setOpenFolderPlots((prev) => ({ ...prev, [createdId]: true }));
        if (newFolderSelectedPlotIds.length > 0) {
          setLinkedPlotIdsByPlotId((prev) => {
            const next = { ...prev, [createdId]: [...newFolderSelectedPlotIds] };
            try {
              window.localStorage.setItem('thunglom_linked_folders_v1', JSON.stringify(next));
            } catch {
              // ignore storage quota errors
            }
            return next;
          });
        }
        const attachedCount = newFolderSelectedPlotIds.length;
        setNewFolderName('');
        setNewFolderDesc('');
        setNewFolderSelectedPlotIds([]);
        setNewFolderError(null);
        setIsCreateFolderOpen(false);
        setStatusBanner(
          `สร้างแฟ้มใหม่ "${created.name}" (${HISTORY_VISIBILITY_META[created.visibilityMode].shortLabel})${
            attachedCount > 0 ? ` พร้อมแนบ ${attachedCount} แปลง` : ''
          }${savedLocally ? ' (บันทึกในเครื่อง)' : ' เรียบร้อยแล้ว'}`
        );
      }
    } catch (err) {
      setNewFolderError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างแฟ้ม');
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const handleChangeCustomFolderVisibility = async (folderId: string, nextMode: CanonicalVisibilityMode) => {
    const res = await apiClient.updateNoteFolder(folderId, { visibilityMode: nextMode }, activeActor);
    if (res.ok && res.data) {
      setNoteFolders((prev) => prev.map((f) => (f.id === folderId ? res.data! : f)));
      setStatusBanner(`อัปเดตสิทธิ์แฟ้มเป็น "${HISTORY_VISIBILITY_META[nextMode].shortLabel}" แล้ว`);
    } else {
      setStatusBanner(res.errorMessage || 'ไม่สามารถเปลี่ยนสิทธิ์แฟ้มได้');
    }
  };

  const handleDeleteCustomFolder = async (folderId: string, folderName: string) => {
    const res = await apiClient.deleteNoteFolder(folderId, activeActor);
    if (res.ok) {
      setNoteFolders((prev) => prev.filter((f) => f.id !== folderId));
      setQuickNotes((prev) => prev.map((n) => (n.folderId === folderId ? { ...n, folderId: '' } : n)));
      setStatusBanner(`ลบแฟ้ม "${folderName}" แล้ว (โน้ตด้านในถูกย้ายกลับไปหน้าโน้ตนอกแฟ้ม)`);
    } else {
      setStatusBanner(res.errorMessage || 'ไม่สามารถลบแฟ้มได้');
    }
  };

  const handleCreateQuickNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newNoteTitle.trim();
    if (!title) return;
    const res = await apiClient.createQuickNote(
      {
        folderId: newNoteTargetFolderId,
        title,
        note: newNoteBody.trim(),
        visibilityMode: newNoteVisibility,
      },
      activeActor
    );
    if (res.ok && res.data) {
      setQuickNotes((prev) => [res.data!, ...prev]);
      if (newNoteColor) {
        handleChangeNoteColor(res.data.id, newNoteColor);
      }
      if (newNotePhotoUrl) {
        setNotePhotos((prev) => {
          const next = { ...prev, [res.data!.id]: newNotePhotoUrl };
          try {
            window.localStorage.setItem('thunglom_note_photos_v1', JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }
      if (newNoteEnableAlert) {
        const isRange = newNoteAlertDateMode === 'DATE_RANGE' && newNoteAlertEndDate >= newNoteAlertDate;
        const newScheduled: ScheduledAlert = {
          id:
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : `sched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          mode: newNoteAlertMode,
          time: newNoteAlertTime || '08:00',
          windowStart: newNoteAlertWindowStart || '08:00',
          windowEnd: newNoteAlertWindowEnd || '17:00',
          intervalMins: newNoteAlertIntervalMins || 30,
          subject: res.data.title,
          body: newNoteBody.trim(),
          withEmail: false,
          dateMode: newNoteAlertDateMode,
          date: newNoteAlertDateMode === 'SINGLE_DATE' ? newNoteAlertDate : undefined,
          dateStart: isRange ? newNoteAlertDate : undefined,
          dateEnd: isRange ? newNoteAlertEndDate : undefined,
          repeatDaily: newNoteAlertDateMode === 'EVERY_DAY',
          enabled: true,
          createdAt: new Date().toISOString(),
        };
        setScheduledAlerts((prev) => [newScheduled, ...prev]);
      }
      setNewNoteTitle('');
      setNewNoteBody('');
      setNewNoteColor('');
      setNewNotePhotoUrl('');
      setNewNoteEnableAlert(false);
      setNewNoteAlertEndDate('');
      setIsInboxFormOpen(false);
      setStatusBanner(
        newNoteTargetFolderId
          ? `บันทึกโน้ต "${res.data.title}" ลงในแฟ้มเรียบร้อยแล้ว`
          : `บันทึกโน้ตนอกแฟ้ม "${res.data.title}" แล้ว (ลากไปเก็บในแฟ้มได้ทันที)`
      );
    } else {
      setStatusBanner(res.errorMessage || 'ไม่สามารถบันทึกโน้ตได้');
    }
  };

  const handleMoveQuickNote = async (noteId: string, targetFolderId: string) => {
    const res = await apiClient.updateQuickNote(noteId, { folderId: targetFolderId }, activeActor);
    if (res.ok && res.data) {
      setQuickNotes((prev) => prev.map((n) => (n.id === noteId ? res.data! : n)));
      if (targetFolderId) {
        setOpenFolderPlots((prev) => ({ ...prev, [targetFolderId]: true }));
      }
      const targetName =
        targetFolderId === ''
          ? 'หน้าโน้ตนอกแฟ้ม'
          : noteFolders.find((f) => f.id === targetFolderId)?.name ??
            plots.find((p) => p.id === targetFolderId)?.name ??
            'แฟ้มที่เลือก';
      setStatusBanner(`ย้ายโน้ตเข้า "${targetName}" เรียบร้อยแล้ว`);
    } else {
      setStatusBanner(res.errorMessage || 'ไม่สามารถย้ายโน้ตเข้าแฟ้มนี้ได้ (สงวนสิทธิ์เฉพาะเจ้าของแฟ้ม)');
    }
  };

  const handleToggleQuickNoteDone = async (note: QuickNote) => {
    const res = await apiClient.updateQuickNote(note.id, { isDone: !note.isDone }, activeActor);
    if (res.ok && res.data) {
      setQuickNotes((prev) => prev.map((n) => (n.id === note.id ? res.data! : n)));
    }
  };

  const handleChangeQuickNoteVisibility = async (noteId: string, nextMode: CanonicalVisibilityMode) => {
    const res = await apiClient.updateQuickNote(noteId, { visibilityMode: nextMode }, activeActor);
    if (res.ok && res.data) {
      setQuickNotes((prev) => prev.map((n) => (n.id === noteId ? res.data! : n)));
      setStatusBanner(`ตั้งค่าสิทธิ์โน้ตเป็น "${HISTORY_VISIBILITY_META[nextMode].shortLabel}" แล้ว`);
    }
  };

  const handleDeleteQuickNote = async (noteId: string) => {
    const res = await apiClient.deleteQuickNote(noteId, activeActor);
    if (res.ok) {
      setQuickNotes((prev) => prev.filter((n) => n.id !== noteId));
      setStatusBanner('ลบโน้ตเรียบร้อยแล้ว');
    } else {
      setStatusBanner(res.errorMessage || 'ไม่สามารถลบโน้ตได้');
    }
  };

  const handleChangeNoteColor = (noteId: string, color: string) => {
    setNoteColors((prev) => {
      if (!color) {
        const next = { ...prev };
        delete next[noteId];
        return next;
      }
      return { ...prev, [noteId]: color };
    });
  };

  const handleChangeLogEndDate = (logId: string, endDate: string, startDate?: string) => {
    setLogEndDates((prev) => {
      if (!endDate || (startDate && endDate <= startDate)) {
        const next = { ...prev };
        delete next[logId];
        return next;
      }
      return { ...prev, [logId]: endDate };
    });
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SCHEDULED_ALERTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setScheduledAlerts(parsed as ScheduledAlert[]);
        }
      }
    } catch {
      // ignore localStorage read errors
    } finally {
      scheduledAlertsHydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!scheduledAlertsHydratedRef.current) return;
    try {
      window.localStorage.setItem(SCHEDULED_ALERTS_STORAGE_KEY, JSON.stringify(scheduledAlerts));
    } catch {
      // ignore localStorage write errors
    }
  }, [scheduledAlerts]);

  const triggerDeviceNotification = async (title: string, body: string): Promise<boolean> => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm === 'granted') {
      const notif = new Notification(title, { body, icon: '/images/thunglom-logo-dark.jpg' });
      notif.onclick = () => {
        window.focus();
        window.location.assign('/checklists');
        notif.close();
      };
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (scheduledAlerts.length === 0) return;

    const checkScheduledAlerts = () => {
      const now = new Date();
      const today =
        now.getFullYear() +
        '-' +
        String(now.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(now.getDate()).padStart(2, '0');
      const hhmm =
        String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      const totalMins = now.getHours() * 60 + now.getMinutes();
      const slot = `${today}-${hhmm}`;

      const dueItems = scheduledAlerts.filter((item) => {
        if (item.enabled === false) return false;
        if (item.lastFiredSlot === slot) return false;
        const dMode = item.dateMode ?? (item.repeatDaily === false ? 'SINGLE_DATE' : 'EVERY_DAY');
        if (dMode === 'SINGLE_DATE' && item.date && today !== item.date) return false;
        if (dMode === 'DATE_RANGE') {
          if (!item.dateStart || !item.dateEnd || today < item.dateStart || today > item.dateEnd) {
            return false;
          }
        }
        if (item.repeatDaily === false && !item.dateMode && item.lastFiredSlot?.startsWith(today)) {
          return false;
        }
        if (item.mode === 'ONCE') {
          const targetMins = parseHHMMToMins(item.time);
          if (targetMins === null) return false;
          const firedTodayForTime = item.lastFiredSlot?.startsWith(today);
          return !firedTodayForTime && totalMins >= targetMins && totalMins <= targetMins + 2;
        }
        const startMins = parseHHMMToMins(item.windowStart);
        const endMins = parseHHMMToMins(item.windowEnd);
        if (startMins === null || endMins === null || endMins < startMins || item.intervalMins <= 0) {
          return false;
        }
        if (totalMins < startMins || totalMins > endMins) return false;
        const lastSlotMins =
          item.lastFiredSlot && item.lastFiredSlot.startsWith(today + '-')
            ? parseHHMMToMins(item.lastFiredSlot.slice(today.length + 1))
            : null;
        if (lastSlotMins === null) return true;
        return (
          (totalMins - startMins) % item.intervalMins === 0 ||
          totalMins - lastSlotMins >= item.intervalMins
        );
      });

      if (dueItems.length === 0) return;

      const dueIds = new Set(dueItems.map((d) => d.id));
      setScheduledAlerts((prev) =>
        prev.map((item) => (dueIds.has(item.id) ? { ...item, lastFiredSlot: slot } : item))
      );

      for (const item of dueItems) {
        const bodyText = item.body || 'แจ้งเตือนรายการบันทึกการทำนา';
        playReminderChime();
        setActiveReminderToast({
          subject: item.subject,
          body: bodyText,
          timeLabel: `${hhmm} น.`,
        });
        void triggerDeviceNotification(item.subject, bodyText);
        setStatusBanner(`ถึงเวลาแจ้งเตือน (${hhmm} น.): ${item.subject}`);
        if (item.withEmail) {
          void apiClient.sendEmailNotification(
            {
              toEmail: item.toEmail || undefined,
              subject: item.subject,
              body: item.body || item.subject,
            },
            activeActor
          );
        }
      }
    };

    checkScheduledAlerts();
    const timer = window.setInterval(checkScheduledAlerts, 5_000);
    return () => window.clearInterval(timer);
  }, [scheduledAlerts, activeActor, setStatusBanner]);

  const handleToggleScheduledAlert = (alertId: string) => {
    const target = scheduledAlerts.find((item) => item.id === alertId);
    const nextEnabled = target ? target.enabled === false : true;
    setScheduledAlerts((prev) =>
      prev.map((item) =>
        item.id === alertId ? { ...item, enabled: nextEnabled } : item
      )
    );
    void apiClient.updateScheduledAlert(alertId, { enabled: nextEnabled }, activeActor);
  };

  const handleDeleteScheduledAlert = (alertId: string) => {
    setScheduledAlerts((prev) => prev.filter((item) => item.id !== alertId));
    void apiClient.deleteScheduledAlert(alertId, activeActor);
    setStatusBanner('ลบรายการแจ้งเตือนที่ตั้งเวลาไว้แล้ว');
  };

  const handleSendAlertSubmit = async (e: React.FormEvent, withEmail: boolean) => {
    e.preventDefault();
    setIsSendingAlert(true);
    try {
      if (alertScheduleMode !== 'NOW') {
        if (alertScheduleMode === 'WINDOW') {
          const startMins = parseHHMMToMins(alertWindowStart);
          const endMins = parseHHMMToMins(alertWindowEnd);
          if (startMins === null || endMins === null || endMins < startMins) {
            setStatusBanner('กรุณาระบุช่วงเวลาเริ่มต้นและสิ้นสุดให้ถูกต้อง');
            return;
          }
        }
        if (alertDateMode === 'DATE_RANGE' && alertDateEnd < alertDateStart) {
          setStatusBanner('กรุณาระบุวันสิ้นสุดให้มากกว่าหรือเท่ากับวันเริ่มต้น');
          return;
        }
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
          await Notification.requestPermission();
        }
        if (alertWebhookUrl.trim()) {
          try {
            window.localStorage.setItem('thunglom_alert_webhook_url_v1', alertWebhookUrl.trim());
          } catch {
            // ignore
          }
        }
        const subjectText = alertSubject.trim() || 'แจ้งเตือนงานทำนา กลุ่มเมล็ดพันธุ์ข้าวทุ่งล้อม ม.9';
        const apiRes = await apiClient.createScheduledAlert(
          {
            mode: alertScheduleMode,
            time: alertTime,
            window_start: alertWindowStart,
            window_end: alertWindowEnd,
            interval_mins: alertIntervalMins,
            subject: subjectText,
            body: alertBody.trim(),
            with_email: withEmail,
            email_to: alertEmailTo.trim(),
            webhook_url: alertWebhookUrl.trim(),
            date_mode: alertDateMode,
            date: alertDateMode === 'SINGLE_DATE' ? alertDate : null,
            date_start: alertDateMode === 'DATE_RANGE' ? alertDateStart : null,
            date_end: alertDateMode === 'DATE_RANGE' ? alertDateEnd : null,
            enabled: true,
            source_kind: alertSourceKind,
            source_id: alertSourceId,
          },
          activeActor
        );
        const createdId =
          apiRes.ok && apiRes.data?.id
            ? String(apiRes.data.id)
            : typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `sched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const newScheduled: ScheduledAlert = {
          id: createdId,
          mode: alertScheduleMode,
          time: alertTime,
          windowStart: alertWindowStart,
          windowEnd: alertWindowEnd,
          intervalMins: alertIntervalMins,
          subject: subjectText,
          body: alertBody.trim(),
          withEmail,
          toEmail: alertEmailTo.trim() || undefined,
          webhookUrl: alertWebhookUrl.trim() || undefined,
          dateMode: alertDateMode,
          date: alertDateMode === 'SINGLE_DATE' ? alertDate : undefined,
          dateStart: alertDateMode === 'DATE_RANGE' ? alertDateStart : undefined,
          dateEnd: alertDateMode === 'DATE_RANGE' ? alertDateEnd : undefined,
          repeatDaily: alertDateMode === 'EVERY_DAY',
          enabled: true,
          sourceKind: alertSourceKind,
          sourceId: alertSourceId || undefined,
          createdAt: new Date().toISOString(),
        };
        setScheduledAlerts((prev) => [newScheduled, ...prev]);
        setStatusBanner(
          alertScheduleMode === 'ONCE'
            ? `ตั้งเวลาแจ้งเตือน "${newScheduled.subject}" เวลา ${newScheduled.time} น. เรียบร้อยแล้ว`
            : `ตั้งเวลาแจ้งเตือน "${newScheduled.subject}" ช่วง ${newScheduled.windowStart}–${newScheduled.windowEnd} น. (ทุก ${newScheduled.intervalMins} นาที) เรียบร้อยแล้ว`
        );
        return;
      }

      const notifSent = await triggerDeviceNotification(alertSubject, alertBody || 'แจ้งเตือนรายการบันทึกการทำนา');
      playReminderChime();
      if (alertWebhookUrl.trim()) {
        void apiClient.dispatchWebhookAlert(
          { webhookUrl: alertWebhookUrl.trim(), subject: alertSubject, body: alertBody || alertSubject },
          activeActor
        );
      }
      setActiveReminderToast({
        subject: alertSubject.trim() || 'แจ้งเตือนรายการบันทึกการทำนา',
        body: alertBody.trim() || 'แจ้งเตือนรายการบันทึกการทำนา',
        timeLabel: 'แจ้งเตือนทันที',
      });
      setStatusBanner(
        notifSent
          ? 'ส่งการแจ้งเตือนขึ้นหน้าจอเรียบร้อยแล้ว'
          : 'แสดงแจ้งเตือนบนหน้าเว็บแล้ว (หากต้องการแจ้งเตือนระดับระบบด้วย ให้กดอนุญาต Notification บนเบราว์เซอร์)'
      );
      setAlertModalOpen(false);
      if (withEmail && false) {
        await apiClient.sendEmailNotification(
          { toEmail: undefined, subject: alertSubject, body: alertBody || alertSubject },
          activeActor
        );
      }
    } finally {
      setIsSendingAlert(false);
    }
  };
  const [confirmDeleteLog, setConfirmDeleteLog] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [sharingLog, setSharingLog] = useState<{
    log: FarmingActivityLog;
    plotName: string;
  } | null>(null);
  const [shareRecipientInput, setShareRecipientInput] = useState<string>('');
  const [shareMode, setShareMode] = useState<ShareLogMode>('VIEW_ONLY');
  const [shareTargetPlotByRequest, setShareTargetPlotByRequest] = useState<Record<string, string>>({});
  const [respondingShareId, setRespondingShareId] = useState<string | null>(null);
  const [incomingShareRequests, setIncomingShareRequests] = useState<ActivityLogShareRequest[]>([]);

  // ฟอร์มเพิ่มบันทึกกิจกรรมการทำนารายแปลง
  const [newLogStage, setNewLogStage] = useState<string>('ระยะแตกกอ');
  const [newLogDate, setNewLogDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [newLogEndDate, setNewLogEndDate] = useState<string>('');
  const [newLogTitle, setNewLogTitle] = useState<string>('');
  const [newLogNote, setNewLogNote] = useState<string>('');
  const [newLogDone, setNewLogDone] = useState<boolean>(false);
  const [newLogIsPublic, setNewLogIsPublic] = useState<boolean>(true);
  const [newLogPhotoUrl, setNewLogPhotoUrl] = useState<string>('');
  const [newLogEnableAlert, setNewLogEnableAlert] = useState<boolean>(false);
  const [newLogAlertTime, setNewLogAlertTime] = useState<string>('08:00');
  const [newNoteColor, setNewNoteColor] = useState<string>('');
  const [newNoteEnableAlert, setNewNoteEnableAlert] = useState<boolean>(false);
  const [newNoteAlertDate, setNewNoteAlertDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [newNoteAlertEndDate, setNewNoteAlertEndDate] = useState<string>('');
  const [newNoteAlertTime, setNewNoteAlertTime] = useState<string>('08:00');
  const [newNoteAlertMode, setNewNoteAlertMode] = useState<'ONCE' | 'WINDOW'>('ONCE');
  const [newNoteAlertWindowStart, setNewNoteAlertWindowStart] = useState<string>('08:00');
  const [newNoteAlertWindowEnd, setNewNoteAlertWindowEnd] = useState<string>('17:00');
  const [newNoteAlertIntervalMins, setNewNoteAlertIntervalMins] = useState<number>(30);
  const [newNoteAlertDateMode, setNewNoteAlertDateMode] = useState<'SINGLE_DATE' | 'DATE_RANGE' | 'EVERY_DAY'>('SINGLE_DATE');
  const [logSubNotes, setLogSubNotes] = useState<Record<string, LogSubNote[]>>({});
  const logSubNotesLoadedRef = useRef<boolean>(false);
  const [openSubNoteFormLogId, setOpenSubNoteFormLogId] = useState<string | null>(null);
  const [subNoteText, setSubNoteText] = useState<string>('');
  const [subNoteVisibility, setSubNoteVisibility] = useState<'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'>('GROUP_ONLY');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!logSubNotesLoadedRef.current) {
      logSubNotesLoadedRef.current = true;
      try {
        const raw = window.localStorage.getItem(LOG_SUBNOTES_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, LogSubNote[]>;
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            setLogSubNotes(parsed);
          }
        }
      } catch {
        // ignore
      }
      return;
    }
    try {
      window.localStorage.setItem(LOG_SUBNOTES_STORAGE_KEY, JSON.stringify(logSubNotes));
    } catch {
      // ignore storage quota errors
    }
  }, [logSubNotes]);
  const [newNotePhotoUrl, setNewNotePhotoUrl] = useState<string>('');
  const [notePhotos, setNotePhotos] = useState<Record<string, string>>({});
  const [createModalKind, setCreateModalKind] = useState<'NOTE_FOLDER' | 'PLOT_FOLDER'>('NOTE_FOLDER');
  const [newPlotVarietyInput, setNewPlotVarietyInput] = useState<string>('กข43');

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

  // โหลดและบันทึกลำดับแฟ้ม/โน้ตแยกตามผู้ใช้ และสีโน้ตใน localStorage
  useEffect(() => {
    const actorKey = activeActor.userId || activeActor.memberId || activeActor.role;
    try {
      const rawFolderOrder = window.localStorage.getItem(`thunglom_folder_order_v1_${actorKey}`);
      if (rawFolderOrder) {
        const parsed = JSON.parse(rawFolderOrder);
        if (Array.isArray(parsed)) {
          setFolderOrderIds(parsed.filter((item): item is string => typeof item === 'string'));
        } else {
          setFolderOrderIds([]);
        }
      } else {
        setFolderOrderIds([]);
      }
    } catch {
      setFolderOrderIds([]);
    } finally {
      setFolderOrderHydrated(true);
    }

    try {
      const rawNoteOrder = window.localStorage.getItem(`thunglom_note_order_v1_${actorKey}`);
      if (rawNoteOrder) {
        const parsed = JSON.parse(rawNoteOrder);
        if (Array.isArray(parsed)) {
          setNoteOrderIds(parsed.filter((item): item is string => typeof item === 'string'));
        } else {
          setNoteOrderIds([]);
        }
      } else {
        setNoteOrderIds([]);
      }
    } catch {
      setNoteOrderIds([]);
    } finally {
      setNoteOrderHydrated(true);
    }
  }, [activeActor.userId, activeActor.memberId, activeActor.role]);

  useEffect(() => {
    if (!folderOrderHydrated) return;
    const actorKey = activeActor.userId || activeActor.memberId || activeActor.role;
    try {
      window.localStorage.setItem(
        `thunglom_folder_order_v1_${actorKey}`,
        JSON.stringify(folderOrderIds)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [folderOrderIds, folderOrderHydrated, activeActor.userId, activeActor.memberId, activeActor.role]);

  useEffect(() => {
    if (!noteOrderHydrated) return;
    const actorKey = activeActor.userId || activeActor.memberId || activeActor.role;
    try {
      window.localStorage.setItem(
        `thunglom_note_order_v1_${actorKey}`,
        JSON.stringify(noteOrderIds)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [noteOrderIds, noteOrderHydrated, activeActor.userId, activeActor.memberId, activeActor.role]);

  useEffect(() => {
    try {
      const rawColors = window.localStorage.getItem('thunglom_note_colors_v1');
      if (rawColors) {
        const parsed = JSON.parse(rawColors);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const clean: Record<string, string> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === 'string') clean[k] = v;
          }
          setNoteColors(clean);
        }
      }
      const rawNotePhotos = window.localStorage.getItem('thunglom_note_photos_v1');
      if (rawNotePhotos) {
        const parsedPhotos = JSON.parse(rawNotePhotos);
        if (parsedPhotos && typeof parsedPhotos === 'object' && !Array.isArray(parsedPhotos)) {
          setNotePhotos(parsedPhotos as Record<string, string>);
        }
      }
    } catch {
      setNoteColors({});
    } finally {
      setNoteColorsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!noteColorsHydrated) return;
    try {
      window.localStorage.setItem('thunglom_note_colors_v1', JSON.stringify(noteColors));
    } catch {
      // ignore storage quota errors
    }
  }, [noteColors, noteColorsHydrated]);

  useEffect(() => {
    try {
      const rawEndDates = window.localStorage.getItem('thunglom_log_end_dates_v1');
      if (rawEndDates) {
        const parsed = JSON.parse(rawEndDates);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const clean: Record<string, string> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === 'string' && v) clean[k] = v;
          }
          setLogEndDates(clean);
        }
      }
    } catch {
      setLogEndDates({});
    } finally {
      setLogEndDatesHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!logEndDatesHydrated) return;
    try {
      window.localStorage.setItem('thunglom_log_end_dates_v1', JSON.stringify(logEndDates));
    } catch {
      // ignore storage quota errors
    }
  }, [logEndDates, logEndDatesHydrated]);

  useEffect(() => {
    const pending = pendingLogEndDateRef.current;
    if (!pending) return;
    const matched = activityLogs.find(
      (l) =>
        l.plotId === pending.plotId &&
        l.date.slice(0, 10) === pending.date &&
        l.title === pending.title
    );
    if (matched) {
      handleChangeLogEndDate(matched.id, pending.endDate, pending.date);
      pendingLogEndDateRef.current = null;
    }
  }, [activityLogs]);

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
    const isHidden = hiddenPlotIds.includes(plotId);
    setHiddenPlotIds((prev) =>
      prev.includes(plotId) ? prev.filter((id) => id !== plotId) : [...prev, plotId]
    );
    setStatusBanner(
      isHidden
        ? `แสดงแฟ้ม "${plotName ?? plotId}" กลับมาแล้ว`
        : `ซ่อนแฟ้ม "${plotName ?? plotId}" ออกจากหน้าหลักแล้ว (เปิดดูคืนได้ในปุ่ม แฟ้มที่ซ่อน)`
    );
  };

  const toggleLinkPlots = (sourcePlotId: string, targetPlotId: string) => {
    if (sourcePlotId === targetPlotId) return;
    const isSourcePlot = plots.some((p) => p.id === sourcePlotId);
    setLinkedPlotIdsByPlotId((prev) => {
      const currentForSource = prev[sourcePlotId] ?? [];
      const currentForTarget = prev[targetPlotId] ?? [];
      const alreadyLinked = currentForSource.includes(targetPlotId);
      const next: Record<string, string[]> = {
        ...prev,
        [sourcePlotId]: alreadyLinked
          ? currentForSource.filter((id) => id !== targetPlotId)
          : [...currentForSource, targetPlotId],
      };
      if (isSourcePlot) {
        next[targetPlotId] = alreadyLinked
          ? currentForTarget.filter((id) => id !== sourcePlotId)
          : [...currentForTarget, sourcePlotId];
      }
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
    const res = await apiClient.createLogShareRequest(
      sharingLog.log.id,
      recipientQuery,
      activeActor,
      shareMode
    );
    if (!res.ok || !res.data) {
      setStatusBanner(res.errorMessage || 'ไม่สามารถส่งคำขอแชร์บันทึกได้ กรุณาตรวจสอบชื่อผู้ใช้หรือรหัสสมาชิก');
      return;
    }
    const modeText = shareMode === 'COPY_TO_USE' ? 'แบบให้นำไปใช้ต่อ (คัดลอกเข้าแปลง)' : 'แบบให้ดูอย่างเดียว';
    setStatusBanner(
      `ส่งคำขอแชร์บันทึก "${sharingLog.log.title}" ${modeText} ให้ "${res.data.recipientName}" แล้ว (รอผู้รับกดยอมรับ)`
    );
    setSharingLog(null);
    setShareRecipientInput('');
    setShareMode('VIEW_ONLY');
  };

  const onRespondToShareRequest = async (
    req: ActivityLogShareRequest,
    decision: 'ACCEPTED' | 'REJECTED'
  ) => {
    if (respondingShareId === req.id) return;
    const manageablePlots = plots.filter((p) => !p.archived && canManagePlot(activeActor, p));
    const isCopyMode = req.shareMode === 'COPY_TO_USE';
    const targetPlotId =
      decision === 'ACCEPTED' && isCopyMode
        ? shareTargetPlotByRequest[req.id] || manageablePlots[0]?.id || ''
        : undefined;
    if (decision === 'ACCEPTED' && isCopyMode && !targetPlotId) {
      setStatusBanner('คุณยังไม่มีแปลงนาสำหรับคัดลอกบันทึก กรุณาสร้างแปลงนาก่อนกดยอมรับ');
      return;
    }
    setRespondingShareId(req.id);
    try {
      const res = await apiClient.respondToLogShareRequest(req.id, decision, activeActor, targetPlotId);
      if (!res.ok || !res.data) {
        setStatusBanner(res.errorMessage || 'ไม่สามารถตอบรับคำขอแชร์ได้');
        return;
      }
      if (decision === 'ACCEPTED' && res.data.copiedLog) {
        handlePrependLocalActivityLog(res.data.copiedLog);
      }
      setIncomingShareRequests((prev) =>
        decision === 'REJECTED'
          ? prev.filter((item) => item.id !== req.id)
          : prev.map((item) => (item.id === req.id ? { ...item, ...res.data, status: 'ACCEPTED' } : item))
      );
      if (decision === 'ACCEPTED' && isCopyMode && res.data.copiedLog) {
        const targetName = plots.find((p) => p.id === res.data?.copiedLog?.plotId)?.name ?? 'แปลงของคุณ';
        setStatusBanner(`รับและคัดลอกบันทึก "${res.data.title}" เข้าแปลง "${targetName}" เรียบร้อยแล้ว`);
      } else {
        setStatusBanner(
          decision === 'ACCEPTED'
            ? `ยอมรับบันทึกที่แชร์ "${res.data.title}" แล้ว (เปิดดูอย่างเดียว)`
            : 'ปฏิเสธคำขอแชร์บันทึกแล้ว'
        );
      }
    } finally {
      setRespondingShareId((cur) => (cur === req.id ? null : cur));
    }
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

  const hasOwnedItems = useMemo(() => {
    if (!activeActor.memberId) return false;
    const ownsPlot = plots.some((p) => p.memberId === activeActor.memberId && !p.archived);
    const ownsFolder = noteFolders.some((f) => f.ownerMemberId === activeActor.memberId);
    return ownsPlot || ownsFolder;
  }, [activeActor.memberId, noteFolders, plots]);

  useEffect(() => {
    if (!activeActor.memberId) {
      setScopeFilter('ALL');
      return;
    }
    setScopeFilter(hasOwnedItems ? 'MINE' : 'ALL');
  }, [activeActor.memberId, hasOwnedItems]);

  // แปลงนาที่แสดงแยกเป็นการ์ดตามรายชื่อสมาชิกที่เลือก
  const memberPlots = useMemo(() => {
    if (selectedMemberId === 'ALL') return plots;
    return plots.filter((p) => p.memberId === selectedMemberId);
  }, [plots, selectedMemberId]);

  const sharedPlotIdSet = useMemo(() => {
    const ids = new Set<string>();
    incomingShareRequests.forEach((req) => {
      if (req.status === 'REJECTED') return;
      const targetLog = activityLogs.find((l) => l.id === req.logId);
      if (targetLog?.plotId) {
        ids.add(targetLog.plotId);
      } else {
        const matchedPlot = plots.find((p) => p.name === req.plotName);
        if (matchedPlot) ids.add(matchedPlot.id);
      }
    });
    return ids;
  }, [activityLogs, incomingShareRequests, plots]);

  const actorPlotCentroids = useMemo(() => {
    if (!activeActor.memberId) return [] as Array<[number, number]>;
    return plots
      .filter((p) => p.memberId === activeActor.memberId)
      .map(getPlotCentroid)
      .filter((c): c is [number, number] => c !== null);
  }, [activeActor.memberId, plots]);

  const { visibleMemberPlots, hiddenDistantCount } = useMemo(() => {
    let distantSkipped = 0;
    const filtered = memberPlots.filter((plot) => {
      const vis = normalizeVisibilityMode(plot.historyVisibility ?? plot.visibilityMode);
      if (vis === 'PRIVATE' && !canViewActivityLog(activeActor, plot)) return false;

      const isMine = Boolean(activeActor.memberId) && plot.memberId === activeActor.memberId;
      const isShared =
        !isMine &&
        (sharedPlotIdSet.has(plot.id) ||
          vis === 'GROUP_ONLY' ||
          Boolean(activeActor.memberId && (linkedPlotIdsByPlotId[plot.id] ?? []).length > 0));

      if (scopeFilter === 'MINE') {
        return isMine;
      }
      if (scopeFilter === 'SHARED') {
        return isShared;
      }
      // โหมด "ทั้งหมด": แสดงแปลงของเรา + แปลงที่แชร์ + แปลงใกล้เคียงในระยะ 30 กม. ตามพิกัดแผนที่
      if (!showDistantPlots && !isMine && !isShared && actorPlotCentroids.length > 0) {
        const centroid = getPlotCentroid(plot);
        if (centroid) {
          const isNearby = actorPlotCentroids.some(
            (mine) => haversineKm(mine, centroid) <= NEARBY_PLOT_RADIUS_KM
          );
          if (!isNearby) {
            distantSkipped += 1;
            return false;
          }
        }
      }
      return true;
    });
    return { visibleMemberPlots: filtered, hiddenDistantCount: distantSkipped };
  }, [
    activeActor,
    actorPlotCentroids,
    linkedPlotIdsByPlotId,
    memberPlots,
    scopeFilter,
    sharedPlotIdSet,
    showDistantPlots,
  ]);

  const visibleNoteFolders = useMemo(() => {
    const base = noteFolders.filter((f) => {
      const isMine = Boolean(activeActor.memberId) && f.ownerMemberId === activeActor.memberId;
      const vis = normalizeVisibilityMode(f.visibilityMode);
      if (vis === 'PRIVATE' && !isMine && activeActor.role !== 'ADMIN') return false;
      if (scopeFilter === 'MINE') return isMine;
      if (scopeFilter === 'SHARED') {
        return !isMine && (vis === 'GROUP_ONLY' || vis === 'PUBLIC');
      }
      return true;
    });
    return sortByOrderIds(base, folderOrderIds);
  }, [activeActor.memberId, activeActor.role, folderOrderIds, noteFolders, scopeFilter]);

  const inboxNotes = useMemo(
    () => sortByOrderIds(quickNotes.filter((n) => !n.folderId), noteOrderIds),
    [noteOrderIds, quickNotes]
  );

  const varietyNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    riceVarieties.forEach((v) => {
      map[v.code.toUpperCase()] = v.nameTh;
    });
    return map;
  }, [riceVarieties]);

  const { totalTodoCount, totalDoneCount } = useMemo(() => {
    let todo = 0;
    let done = 0;
    visibleMemberPlots.forEach((plot) => {
      if (hiddenPlotIds.includes(plot.id)) return;
      activityLogs.forEach((log) => {
        if (log.plotId !== plot.id) return;
        if (!canViewActivityLog(activeActor, plot, log)) return;
        if (log.done) done += 1;
        else todo += 1;
      });
    });
    return { totalTodoCount: todo, totalDoneCount: done };
  }, [activeActor, activityLogs, hiddenPlotIds, visibleMemberPlots]);

  const searchablePlots = useMemo(() => {
    const query = activitySearchQuery.trim().toLowerCase();
    const filtered = visibleMemberPlots.filter((plot) => {
      if (hiddenPlotIds.includes(plot.id)) return false;
      if (starredOnly && !starredPlotIds.includes(plot.id)) return false;
      const visibilityMode = normalizeVisibilityMode(plot.historyVisibility ?? plot.visibilityMode);
      const lockedByPrivacy = visibilityMode === 'GROUP_ONLY' &&
        !['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(activeActor.role);
      const plotLogs = lockedByPrivacy
        ? []
        : activityLogs.filter((log) => log.plotId === plot.id && canViewActivityLog(activeActor, plot, log));
      if (statusTab === 'TODO' && !plotLogs.some((l) => !l.done)) return false;
      if (statusTab === 'DONE' && !plotLogs.some((l) => l.done)) return false;
      const variety = varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety;
      const plotText = `${plot.name} ${plot.ownerName} ${plot.memberId} ${plot.ownerRole} ${variety}`.toLowerCase();
      if (!query || plotText.includes(query)) return true;
      if (lockedByPrivacy) return false;
      return plotLogs.some((log) =>
        `${log.title} ${log.note} ${log.stage}`.toLowerCase().includes(query)
      );
    });
    const baseSorted = [...filtered].sort(
      (a, b) => Number(starredPlotIds.includes(b.id)) - Number(starredPlotIds.includes(a.id))
    );
    return sortByOrderIds(baseSorted, folderOrderIds);
  }, [activeActor, activityLogs, activitySearchQuery, folderOrderIds, hiddenPlotIds, starredOnly, starredPlotIds, statusTab, varietyNameMap, visibleMemberPlots]);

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

  const appendScheduledAlertFromLog = (
    title: string,
    startDate: string,
    endDate?: string,
    time = '08:00',
    note = ''
  ) => {
    const hasRange = Boolean(endDate && endDate > startDate);
    const newScheduled: ScheduledAlert = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `sched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mode: 'ONCE',
      time: time || '08:00',
      windowStart: '08:00',
      windowEnd: '18:00',
      intervalMins: 15,
      subject: title.trim() || 'แจ้งเตือนงานทำนา',
      body: note.trim(),
      withEmail: false,
      dateMode: hasRange ? 'DATE_RANGE' : 'SINGLE_DATE',
      date: hasRange ? undefined : startDate,
      dateStart: hasRange ? startDate : undefined,
      dateEnd: hasRange ? endDate : undefined,
      repeatDaily: false,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    setScheduledAlerts((prev) => [newScheduled, ...prev]);
  };

  const onSubmitLogForPlot = (e: React.FormEvent, plotId: string) => {
    e.preventDefault();
    if (!newLogTitle.trim()) return;
    const trimmedTitle = newLogTitle.trim();
    if (newLogEndDate && newLogEndDate > newLogDate) {
      pendingLogEndDateRef.current = {
        plotId,
        date: newLogDate,
        title: trimmedTitle,
        endDate: newLogEndDate,
      };
    }
    if (newLogEnableAlert) {
      appendScheduledAlertFromLog(
        trimmedTitle,
        newLogDate,
        newLogEndDate,
        newLogAlertTime,
        newLogNote
      );
    }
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
    setNewLogEndDate('');
    setNewLogPhotoUrl('');
    setNewLogEnableAlert(false);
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
        <section className="rounded-xl border border-stone-200 bg-white p-2 space-y-2 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <h1 className="whitespace-nowrap font-heading text-lg sm:text-xl xl:text-2xl font-bold text-stone-950">
                บันทึกการทำนา
              </h1>
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
              <div
                className="inline-flex rounded-lg border border-stone-300 bg-stone-100 p-1 text-xs font-bold"
                role="group"
                aria-label="สลับมุมมองหน้าบันทึก"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'FOLDERS'}
                  onClick={() => setViewMode('FOLDERS')}
                  className={`inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-md px-3 py-1 transition ${
                    viewMode === 'FOLDERS'
                      ? 'bg-emerald-900 text-white shadow-sm'
                      : 'text-stone-700 hover:bg-white dark:text-stone-300 dark:hover:bg-[#1c2620] dark:hover:text-stone-100'
                  }`}
                >
                  <Folder className="h-3.5 w-3.5" />
                  <span>แฟ้มแปลง</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'BOARD'}
                  onClick={() => setViewMode('BOARD')}
                  className={`inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-md px-3 py-1 transition ${
                    viewMode === 'BOARD'
                      ? 'bg-emerald-900 text-white shadow-sm'
                      : 'text-stone-700 hover:bg-white dark:text-stone-300 dark:hover:bg-[#1c2620] dark:hover:text-stone-100'
                  }`}
                >
                  <StickyNote className="h-3.5 w-3.5" />
                  <span>กระดาน</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'CALENDAR'}
                  onClick={() => setViewMode('CALENDAR')}
                  className={`inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-md px-3 py-1 transition ${
                    viewMode === 'CALENDAR'
                      ? 'bg-emerald-900 text-white shadow-sm'
                      : 'text-stone-700 hover:bg-white dark:text-stone-300 dark:hover:bg-[#1c2620] dark:hover:text-stone-100'
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>ปฏิทิน</span>
                </button>
              </div>
              {viewMode === 'FOLDERS' && (
              <div className="flex flex-wrap items-center gap-2">
                {Boolean(activeActor.memberId) && (
                  <>
                    <Button
                      type="button"
                      onClick={() => openUnifiedCreate('LOG')}
                      className="min-h-10 whitespace-nowrap rounded-lg px-4 text-sm font-bold"
                    >
                      <Plus className="h-4 w-4 sm:mr-1" />
                      <span>สร้าง</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setAlertModalOpen(true)}
                      className="min-h-10 whitespace-nowrap rounded-lg px-3 text-sm"
                    >
                      <Bell className="h-4 w-4 text-amber-600 sm:mr-1" />
                      <span>
                        แจ้งเตือน{scheduledAlerts.length > 0 ? ` (${scheduledAlerts.length})` : ''}
                      </span>
                    </Button>
                  </>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      aria-label="จัดการแฟ้มและทางลัด"
                      className="min-h-10 min-w-10 rounded-lg px-2.5 sm:px-3"
                    >
                      <MoreHorizontal className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
                      <span className="hidden sm:inline">เพิ่มเติม</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    {viewMode === 'FOLDERS' && (
                      <>
                        <DropdownMenuItem
                          onClick={() => {
                            const next: Record<string, boolean> = {};
                            memberPlots.forEach((plot) => { next[plot.id] = true; });
                            setOpenFolderPlots(next);
                          }}
                        >
                          <FolderOpen className="h-4 w-4 text-stone-600" />
                          <span>เปิดทุกแฟ้ม</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            const next: Record<string, boolean> = {};
                            memberPlots.forEach((plot) => { next[plot.id] = false; });
                            setOpenFolderPlots(next);
                          }}
                        >
                          <Folder className="h-4 w-4 text-stone-600" />
                          <span>พับปิดทุกแฟ้ม</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                      </>
                    )}
                    {Boolean(activeActor.memberId) && (
                      <DropdownMenuItem onClick={() => setShowArchivedModal(true)}>
                        <Archive className="h-4 w-4 text-stone-600" />
                        <span>คลังแฟ้มที่เก็บ ({archivedPlots.length})</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => setShowHiddenModal(true)}>
                      <EyeOff className="h-4 w-4 text-stone-600" />
                      <span>แฟ้มที่ซ่อน ({hiddenPlotIds.length})</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              )}
            </div>
          </div>

          {viewMode === 'FOLDERS' && (
          <div className="relative rounded-xl border border-stone-200 bg-stone-50 p-2 xl:p-2 space-y-0 xl:space-y-2">
            <div
              className={`relative flex flex-wrap items-center gap-2 xl:grid xl:gap-3 ${
                activeActor.memberId
                  ? 'xl:grid-cols-[auto_minmax(0,1fr)_minmax(12rem,17rem)]'
                  : 'xl:grid-cols-[minmax(0,1fr)_minmax(12rem,17rem)]'
              }`}
            >
              {Boolean(activeActor.memberId) && (
                <div
                  className="inline-flex shrink-0 rounded-lg border border-stone-300 bg-white p-1 text-xs font-bold"
                  role="group"
                  aria-label="ขอบเขตการแสดงผล"
                >
                  <button
                    type="button"
                    aria-pressed={scopeFilter === 'MINE'}
                    onClick={() => setScopeFilter('MINE')}
                    className={`min-h-9 rounded-md px-2.5 py-1 transition ${
                      scopeFilter === 'MINE'
                        ? 'bg-emerald-900 text-white'
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                    }`}
                  >
                    ของฉัน
                  </button>
                  <button
                    type="button"
                    aria-pressed={scopeFilter === 'SHARED'}
                    onClick={() => setScopeFilter('SHARED')}
                    className={`min-h-9 rounded-md px-2.5 py-1 transition ${
                      scopeFilter === 'SHARED'
                        ? 'bg-emerald-900 text-white'
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                    }`}
                  >
                    แชร์กับฉัน
                  </button>
                  <button
                    type="button"
                    aria-pressed={scopeFilter === 'ALL'}
                    onClick={() => setScopeFilter('ALL')}
                    className={`min-h-9 rounded-md px-2.5 py-1 transition ${
                      scopeFilter === 'ALL'
                        ? 'bg-emerald-900 text-white'
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-950'
                    }`}
                  >
                    ทั้งหมด
                  </button>
                </div>
              )}
              {scopeFilter === 'ALL' && (hiddenDistantCount > 0 || showDistantPlots) && (
                <button
                  type="button"
                  onClick={() => setShowDistantPlots((prev) => !prev)}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-900 hover:bg-sky-100"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>
                    {showDistantPlots
                      ? 'ซ่อนแปลงไกล (>30 กม.)'
                      : `แสดงเฉพาะใกล้เคียง ≤30 กม. (+ดูอีก ${hiddenDistantCount} แปลงไกล)`}
                  </span>
                </button>
              )}
              <label className="relative block min-w-[11rem] flex-1">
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
                  ตัวกรอง ({Number(Boolean(activitySearchQuery.trim())) + Number(selectedMemberId !== 'ALL') + Number(statusTab !== 'ALL') + Number(stageFilter !== 'ALL') + Number(starredOnly)})
                </summary>
                <div className="absolute right-0 top-full z-30 mt-2 w-[min(21rem,calc(100vw-2.5rem))] space-y-3 rounded-xl border border-stone-200 bg-white p-3 shadow-xl">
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
                      <option value="ไม่ระบุระยะ (บันทึกทั่วไป)">ไม่ระบุระยะ (บันทึกทั่วไป)</option>
                      <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                      <option value="ระยะปักดำ">ระยะปักดำ</option>
                      <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                      <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                      <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                      <option value="อื่นๆ">อื่นๆ</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    aria-pressed={starredOnly}
                    onClick={() => setStarredOnly((prev) => !prev)}
                    className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border px-3 text-xs font-bold transition ${
                      starredOnly
                        ? 'border-amber-400 bg-amber-100 text-amber-950'
                        : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-50'
                    }`}
                  >
                    <Star className={`h-4 w-4 ${starredOnly ? 'fill-amber-500 text-amber-600' : 'text-stone-500'}`} />
                    <span>เฉพาะแฟ้มติดดาว ({starredPlotIds.length})</span>
                  </button>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-stone-700">ตรงคำค้น {searchablePlots.length} / {visibleMemberPlots.length} แปลง</span>
                    <button type="button" onClick={() => { setActivitySearchQuery(''); setSelectedMemberId('ALL'); setStatusTab('ALL'); setStageFilter('ALL'); setStarredOnly(false); }} className="min-h-11 rounded px-1 py-1 font-bold text-emerald-900 underline decoration-emerald-700 underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800">ล้างตัวกรอง</button>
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
                    ['TODO', `ยังไม่เสร็จ (${totalTodoCount})`],
                    ['DONE', `ทำเสร็จแล้ว (${totalDoneCount})`],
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
                  <option value="ไม่ระบุระยะ (บันทึกทั่วไป)">ไม่ระบุระยะ (บันทึกทั่วไป)</option>
                  <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                  <option value="ระยะปักดำ">ระยะปักดำ</option>
                  <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                  <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                  <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                  <option value="อื่นๆ">อื่นๆ</option>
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
            scheduledAlerts={scheduledAlerts}
            logEndDates={logEndDates}
            noteColors={noteColors}
            onOpenAlertModal={() => setAlertModalOpen(true)}
            onCreateQuickNote={async ({ title, note, date }) => {
              const res = await apiClient.createQuickNote(
                {
                  folderId: '',
                  title,
                  note: note ?? '',
                  stage: 'บันทึกทั่วไป',
                  date,
                  visibilityMode: 'PRIVATE',
                },
                activeActor
              );
              if (res.ok && res.data) {
                setQuickNotes((prev) => [res.data!, ...prev]);
                setStatusBanner(`เพิ่มโน้ตวันที่ ${date} "${res.data.title}" เรียบร้อยแล้ว`);
              } else {
                setStatusBanner(res.errorMessage || 'ไม่สามารถสร้างโน้ตได้');
              }
            }}
            onToggleLogDone={handleToggleLogDone}
            onAddActivityLog={async (payload) => {
              if (payload.endDate && payload.endDate > payload.date) {
                pendingLogEndDateRef.current = {
                  plotId: payload.plotId,
                  date: payload.date,
                  title: payload.title,
                  endDate: payload.endDate,
                };
              }
              if (payload.alert?.enabled) {
                appendScheduledAlertFromLog(
                  payload.title,
                  payload.date,
                  payload.endDate,
                  payload.alert.time,
                  payload.note
                );
              }
              await handleAddActivityLog(payload);
            }}
            onNotify={setStatusBanner}
          />
        ) : viewMode === 'BOARD' ? (
          <ChecklistBoardView
            activeActor={activeActor}
            plots={plots}
            activityLogs={activityLogs}
            noteFolders={noteFolders}
            quickNotes={quickNotes}
            onToggleLogDone={handleToggleLogDone}
            onToggleQuickNoteDone={handleToggleQuickNoteDone}
            onMoveQuickNote={handleMoveQuickNote}
            onOpenCreateFolder={() => setIsCreateFolderOpen(true)}
            onOpenCreateNote={() => {
              openUnifiedCreate('NOTE', '', 'โน้ตด่วนนอกแฟ้ม');
            }}
            scheduledAlerts={scheduledAlerts}
            onNotify={setStatusBanner}
            noteColors={noteColors}
            onChangeNoteColor={handleChangeNoteColor}
            logEndDates={logEndDates}
            onAttachPhotoToLog={(logId, photoUrl) => void handleUpdateActivityLog(logId, { photoUrl })}
            notePhotos={notePhotos}
            onAttachPhotoToNote={(noteId, photoUrl) => {
              setNotePhotos((prev) => {
                const next = { ...prev, [noteId]: photoUrl };
                try {
                  window.localStorage.setItem('thunglom_note_photos_v1', JSON.stringify(next));
                } catch {
                  // ignore
                }
                return next;
              });
            }}
            onRemindNode={(title, body) => {
              setAlertSubject(`แจ้งเตือน: ${title}`);
              setAlertBody(body);
              setAlertModalOpen(true);
            }}
            onCreateQuickNote={async ({ title, note, folderId, visibilityMode }) => {
              const res = await apiClient.createQuickNote(
                {
                  folderId: folderId ?? '',
                  title,
                  note: note ?? '',
                  stage: 'บันทึกทั่วไป',
                  date: new Date().toISOString().slice(0, 10),
                  visibilityMode: visibilityMode ?? 'PRIVATE',
                },
                activeActor
              );
              if (res.ok && res.data) {
                setQuickNotes((prev) => [res.data!, ...prev]);
                setStatusBanner(`แปะโน้ต "${res.data.title}" ลงกระดานแล้ว`);
              } else {
                setStatusBanner(res.errorMessage || 'ไม่สามารถสร้างโน้ตบนกระดานได้');
              }
            }}
            onAddPlotLogQuick={async ({ plotId, title, stage, note }) => {
              await handleAddActivityLog({
                plotId,
                stage: stage || 'บันทึกทั่วไป',
                date: new Date().toISOString().slice(0, 10),
                title,
                note: note || '',
                done: false,
                isPublic: true,
              });
              setStatusBanner(`เพิ่มบันทึก "${title}" ลงกระดานแล้ว`);
            }}
            logSubNotes={logSubNotes}
            onDetachSubNote={async (subnoteId, logId) => {
              const res = await apiClient.detachLogSubNote(subnoteId, activeActor);
              if (res.ok && res.data) {
                setLogSubNotes((prev) => ({
                  ...prev,
                  [logId]: (prev[logId] ?? []).filter((sn) => sn.id !== subnoteId),
                }));
                setQuickNotes((prev) => [res.data!, ...prev]);
                setStatusBanner(`แยกโน้ต "${res.data.title}" ออกมาเป็นโน้ตอิสระแล้ว`);
              } else {
                setStatusBanner(res.errorMessage || 'ไม่สามารถแยกโน้ตใต้บันทึกได้');
              }
            }}
          />
        ) : (
        <div className={incomingShareRequests.length > 0 ? 'grid grid-cols-1 gap-6 lg:grid-cols-12 items-start' : 'space-y-4'}>
          {/* พื้นที่หลัก: เต็มความกว้างอัตโนมัติเมื่อไม่มีคำขอแชร์ค้าง (จัดเรียง order-1 โน้ตนอกแฟ้ม, order-2 แฟ้มแปลงนา #1/#2, order-3 แฟ้มสร้างเอง) */}
          <div className={incomingShareRequests.length > 0 ? 'lg:col-span-8 xl:col-span-9 flex flex-col gap-4' : 'flex flex-col gap-4'}>
            {/* 1. หน้าโน้ตบันทึกนอกแฟ้ม (แสดงเต็มเมื่อมีโน้ตหรือเปิดฟอร์มจดโน้ต; ถ้ายุบไว้จะเป็นแถบเล็กกะทัดรัด) */}
            {Boolean(activeActor.memberId) && (isInboxFormOpen || quickNotes.filter((n) => !n.folderId).length > 0) && (
              <section
                onDragOver={(e) => {
                  if (!draggedNoteId) return;
                  e.preventDefault();
                  setDragOverFolderId('INBOX');
                }}
                onDragLeave={() => {
                  if (dragOverFolderId === 'INBOX') setDragOverFolderId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const raw = e.dataTransfer.getData('text/plain');
                  setDragOverFolderId(null);
                  setDraggedNoteId(null);
                  if (raw.startsWith('reorder-folder:') || raw.startsWith('reorder-plot:')) return;
                  const nid = raw.startsWith('reorder-note:')
                    ? raw.slice('reorder-note:'.length)
                    : raw.startsWith('note:')
                      ? raw.slice('note:'.length)
                      : raw || draggedNoteId;
                  if (nid) void handleMoveQuickNote(nid, '');
                }}
                className={`order-1 rounded-xl border bg-white p-4 shadow-2xs transition ${
                  dragOverFolderId === 'INBOX'
                    ? 'border-emerald-700 ring-2 ring-emerald-600/40 bg-emerald-50/40'
                    : 'border-stone-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StickyNote className="h-4 w-4 text-amber-600" />
                    <h2 className="font-heading text-sm font-bold text-stone-900">
                      โน้ตด่วนนอกแฟ้ม ({quickNotes.filter((n) => !n.folderId).length})
                    </h2>
                    <span className="hidden sm:inline text-xs text-stone-500">
                      — ลากไปวางบนแฟ้ม หรือเลือกย้ายเข้าแฟ้มได้
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openUnifiedCreate('NOTE', '', 'โน้ตด่วนนอกแฟ้ม')}
                      className="min-h-9 rounded-lg text-xs"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      <span>สร้างเพิ่ม</span>
                    </Button>
                  </div>
                </div>

                {inboxNotes.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {inboxNotes.map((note) => {
                        const isOwnerOrAdmin =
                          activeActor.role === 'ADMIN' ||
                          (Boolean(activeActor.memberId) && activeActor.memberId === note.ownerMemberId);
                        return (
                          <div
                            key={note.id}
                            draggable={isOwnerOrAdmin}
                            onDragStart={(e) => {
                              setDraggedNoteId(note.id);
                              e.dataTransfer.setData('text/plain', `reorder-note:${note.id}`);
                            }}
                            onDragEnd={() => {
                              setDraggedNoteId(null);
                              setDragOverFolderId(null);
                            }}
                            onDragOver={(e) => {
                              if (draggedNoteId && draggedNoteId !== note.id) {
                                e.preventDefault();
                              }
                            }}
                            onDrop={(e) => {
                              const raw = e.dataTransfer.getData('text/plain');
                              const sourceNoteId = raw.startsWith('reorder-note:')
                                ? raw.slice('reorder-note:'.length)
                                : draggedNoteId;
                              if (
                                sourceNoteId &&
                                sourceNoteId !== note.id &&
                                inboxNotes.some((n) => n.id === sourceNoteId)
                              ) {
                                e.preventDefault();
                                e.stopPropagation();
                                setDraggedNoteId(null);
                                setDragOverFolderId(null);
                                setNoteOrderIds((prev) =>
                                  reorderIds(prev, inboxNotes.map((n) => n.id), sourceNoteId, note.id)
                                );
                              }
                            }}
                            style={
                              noteColors[note.id]
                                ? {
                                    borderColor: noteColors[note.id],
                                    borderWidth: '2px',
                                    backgroundColor: `${noteColors[note.id]}18`,
                                    boxShadow: `inset 5px 0 0 ${noteColors[note.id]}`,
                                  }
                                : undefined
                            }
                            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                              noteColors[note.id]
                                ? ''
                                : 'border-stone-200 bg-stone-50/70 hover:bg-stone-50'
                            }`}
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-2">
                              {isOwnerOrAdmin && (
                                <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-stone-400" />
                              )}
                              <button
                                type="button"
                                onClick={() => isOwnerOrAdmin && void handleToggleQuickNoteDone(note)}
                                aria-label="ทำเครื่องหมายเสร็จแล้ว"
                                className="mt-0.5 shrink-0 text-emerald-800"
                              >
                                {note.isDone ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-stone-400" />}
                              </button>
                              <div className="min-w-0 flex-1">
                                <div className={`flex items-center gap-1.5 font-bold text-stone-900 ${note.isDone ? 'line-through opacity-60' : ''}`}>
                                  {noteColors[note.id] && (
                                    <span
                                      className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: noteColors[note.id] }}
                                    />
                                  )}
                                  <span>{note.title}</span>
                                </div>
                                {note.note && <div className="text-[11px] text-stone-600">{note.note}</div>}
                                {notePhotos[note.id] && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxPhoto({
                                        url: notePhotos[note.id],
                                        title: note.title,
                                        meta: `${note.ownerName} • ${formatThaiDateTime(note.createdAt)}`,
                                      })
                                    }
                                    className="mt-1.5 block overflow-hidden rounded-lg border border-stone-200"
                                  >
                                    <img
                                      src={notePhotos[note.id]}
                                      alt={note.title}
                                      className="h-24 w-36 object-cover hover:opacity-90"
                                    />
                                  </button>
                                )}
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-stone-500">
                                  <span>
                                    {note.ownerName} • {HISTORY_VISIBILITY_META[note.visibilityMode].shortLabel}
                                    {note.createdAt && ` • สร้างเมื่อ ${formatThaiDateTime(note.createdAt)}`}
                                    {note.updatedAt && note.updatedAt !== note.createdAt && ` • แก้ไข ${formatThaiDateTime(note.updatedAt)}`}
                                  </span>
                                  {(() => {
                                    const matched = scheduledAlerts.find(
                                      (a) =>
                                        a.enabled &&
                                        a.subject.replace(/^แจ้งเตือน:\s*/, '').trim().toLowerCase() ===
                                          note.title.trim().toLowerCase()
                                    );
                                    if (!matched) return null;
                                    const timeStr = matched.mode === 'WINDOW' ? matched.windowStart || matched.time : matched.time;
                                    const dateStr = matched.date || matched.dateStart;
                                    const target = dateStr ? new Date(`${dateStr}T${timeStr || '08:00'}:00`) : null;
                                    const overdue = Boolean(target && !Number.isNaN(target.getTime()) && target.getTime() < Date.now());
                                    const label = matched.repeatDaily || matched.dateMode === 'EVERY_DAY'
                                      ? `แจ้งเตือน ทุกวัน ${timeStr}`
                                      : dateStr
                                        ? `แจ้งเตือน ${dateStr.split('-')[2]}/${dateStr.split('-')[1]} ${timeStr}`
                                        : `แจ้งเตือน ${timeStr}`;
                                    return (
                                      <span
                                        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                                          overdue
                                            ? 'bg-rose-100 text-rose-800'
                                            : 'bg-amber-100 text-amber-900'
                                        }`}
                                      >
                                        <Bell className="h-2.5 w-2.5" />
                                        <span>{label}</span>
                                      </span>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>

                            {isOwnerOrAdmin && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  title="แก้ไขโน้ต"
                                  aria-label={`แก้ไขโน้ต ${note.title}`}
                                  onClick={() =>
                                    setEditingNote({
                                      id: note.id,
                                      title: note.title,
                                      note: note.note || '',
                                      visibilityMode: note.visibilityMode,
                                      color: noteColors[note.id] || '#15803d',
                                    })
                                  }
                                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-emerald-700" />
                                  <span>แก้ไข</span>
                                </button>
                                <select
                                  aria-label={`ย้ายโน้ต ${note.title} เข้าแฟ้ม`}
                                  value=""
                                  onChange={(e) => {
                                    if (e.target.value) void handleMoveQuickNote(note.id, e.target.value);
                                  }}
                                  className="min-h-9 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-bold text-stone-800"
                                >
                                  <option value="">ย้ายเข้าแฟ้ม...</option>
                                  {noteFolders.map((f) => (
                                    <option key={f.id} value={f.id}>
                                      📁 {f.name}
                                    </option>
                                  ))}
                                  {memberPlots.filter((p) => canManagePlot(activeActor, p)).map((p) => (
                                    <option key={p.id} value={p.id}>
                                      🌾 {p.name}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  aria-label={`สิทธิ์การมองเห็นของ ${note.title}`}
                                  value={note.visibilityMode}
                                  onChange={(e) =>
                                    void handleChangeQuickNoteVisibility(
                                      note.id,
                                      e.target.value as CanonicalVisibilityMode
                                    )
                                  }
                                  className="min-h-9 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-semibold text-stone-700"
                                >
                                  <option value="PRIVATE">{HISTORY_VISIBILITY_META.PRIVATE.shortLabel}</option>
                                  <option value="GROUP_ONLY">{HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel}</option>
                                  <option value="PUBLIC">{HISTORY_VISIBILITY_META.PUBLIC.shortLabel}</option>
                                </select>
                                <button
                                  type="button"
                                  title="ส่งแจ้งเตือนโน้ตนี้"
                                  onClick={() => {
                                    setAlertSubject(`แจ้งเตือน: ${note.title}`);
                                    setAlertBody(note.note || note.title);
                                    setAlertModalOpen(true);
                                  }}
                                  className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                                >
                                  <Bell className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="ลบโน้ต"
                                  onClick={() => void handleDeleteQuickNote(note.id)}
                                  className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </section>
            )}

            {/* 2. แฟ้มอิสระที่ผู้ใช้สร้างเอง (รองรับ Drag & Drop และสิทธิ์ 3 ระดับ) */}
            <div className="order-3 space-y-4">
            {visibleNoteFolders.map((folder, fIdx) => {
              const folderNotes = sortByOrderIds(
                quickNotes.filter((n) => n.folderId === folder.id),
                noteOrderIds
              );
              const isOpen = openFolderPlots[folder.id] ?? true;
              const isOwnerOrAdmin =
                activeActor.role === 'ADMIN' ||
                (Boolean(activeActor.memberId) && activeActor.memberId === folder.ownerMemberId);
              const folderLinkedIds = linkedPlotIdsByPlotId[folder.id] ?? [];
              const folderLinkedPlots = plots.filter((p) => folderLinkedIds.includes(p.id) && !p.archived);
              const manageableLinkedPlots = folderLinkedPlots.filter((p) => canManagePlot(activeActor, p));
              const activeLinkedFilter = selectedLinkedPlotByFolder[folder.id] ?? 'ALL';
              const filteredLinkedPlots =
                activeLinkedFilter === 'ALL'
                  ? folderLinkedPlots
                  : folderLinkedPlots.filter((p) => p.id === activeLinkedFilter);
              const linkedPlotLogs = activityLogs.filter((log) => {
                const targetPlot = filteredLinkedPlots.find((p) => p.id === log.plotId);
                if (!targetPlot) return false;
                return canViewActivityLog(activeActor, targetPlot, log);
              });
              return (
                <div key={folder.id} className="group">
                  <div className="flex items-center justify-between px-1">
                    <div className="inline-flex flex-wrap items-center gap-1.5 rounded-t-xl border border-b-0 border-stone-200 bg-stone-100/90 px-3 py-1 text-xs font-bold text-stone-700">
                      <span>แฟ้ม #{searchablePlots.length + fIdx + 1}</span>
                      {isOwnerOrAdmin ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                          ของฉัน
                        </span>
                      ) : normalizeVisibilityMode(folder.visibilityMode) === 'GROUP_ONLY' ? (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-900">
                          แชร์กับฉัน
                        </span>
                      ) : (
                        <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                          เปิดเผยจากสมาชิก
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-stone-500">
                        • โน้ต {folderNotes.length}
                        {linkedPlotLogs.length > 0 ? ` • บันทึก ${linkedPlotLogs.length}` : ''}
                      </span>
                      {folderLinkedPlots.length > 0 && (
                        <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-900">
                          <Link2 className="h-3 w-3" />
                          +{folderLinkedPlots.length} แปลง
                        </span>
                      )}
                    </div>
                  </div>
                <motion.section
                  layout={!prefersReducedMotion ? 'position' : false}
                  transition={{ layout: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }}
                  onDragOver={(e) => {
                    if (!draggedNoteId && (!draggedFolderId || draggedFolderId === folder.id)) return;
                    e.preventDefault();
                    if (dragOverFolderId !== folder.id) setDragOverFolderId(folder.id);
                  }}
                  onDragLeave={(e) => {
                    if (
                      !e.currentTarget.contains(e.relatedTarget as Node) &&
                      dragOverFolderId === folder.id
                    ) {
                      setDragOverFolderId(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const raw = e.dataTransfer.getData('text/plain');
                    setDragOverFolderId(null);
                    if (raw.startsWith('reorder-folder:') || draggedFolderId) {
                      const sourceFolderId = raw.startsWith('reorder-folder:')
                        ? raw.slice('reorder-folder:'.length)
                        : draggedFolderId;
                      setDraggedFolderId(null);
                      if (sourceFolderId && sourceFolderId !== folder.id) {
                        setFolderOrderIds((prev) =>
                          reorderIds(prev, visibleNoteFolders.map((f) => f.id), sourceFolderId, folder.id)
                        );
                      }
                      return;
                    }
                    setDraggedNoteId(null);
                    if (raw.startsWith('reorder-plot:')) return;
                    const nid = raw.startsWith('reorder-note:')
                      ? raw.slice('reorder-note:'.length)
                      : raw.startsWith('note:')
                        ? raw.slice('note:'.length)
                        : raw || draggedNoteId;
                    if (nid) void handleMoveQuickNote(nid, folder.id);
                  }}
                  style={
                    draggedFolderId === folder.id || dragOverFolderId === folder.id
                      ? { borderLeftColor: folder.color || '#1b5e20', borderLeftWidth: '5px' }
                      : {
                          borderColor: folder.color || '#1b5e20',
                          boxShadow: `inset 5px 0 0 ${folder.color || '#1b5e20'}`,
                        }
                  }
                  className={`relative overflow-hidden rounded-xl border bg-white transition-shadow duration-150 ${
                    draggedFolderId === folder.id
                      ? 'z-20 opacity-90 border-emerald-500 ring-2 ring-emerald-400 shadow-[0_18px_38px_-10px_rgba(16,185,129,0.35)]'
                      : dragOverFolderId === folder.id
                      ? 'border-emerald-600 ring-2 ring-emerald-500/70 shadow-lg'
                      : 'shadow-sm hover:shadow-md'
                  }`}
                >
                  {dragOverFolderId === folder.id && draggedFolderId && draggedFolderId !== folder.id && (
                    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-1 bg-emerald-500" />
                  )}
                  <div className="flex flex-col gap-3 border-b border-stone-100 bg-stone-50/70 p-4 sm:p-5">
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <span
                        draggable
                        title="ลากเพื่อจัดลำดับแฟ้ม"
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedFolderId(folder.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', `reorder-folder:${folder.id}`);
                          const cardEl = e.currentTarget.closest('section');
                          if (cardEl && e.dataTransfer.setDragImage) {
                            e.dataTransfer.setDragImage(cardEl, 24, 24);
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedFolderId(null);
                          setDragOverFolderId(null);
                        }}
                        className="mt-0.5 inline-flex h-11 w-9 shrink-0 cursor-grab items-center justify-center rounded-lg border border-stone-200 bg-stone-100/80 text-stone-500 hover:bg-emerald-50 hover:text-emerald-800 active:cursor-grabbing"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedFolderId(folder.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', `reorder-folder:${folder.id}`);
                          const cardEl = e.currentTarget.closest('section');
                          if (cardEl && e.dataTransfer.setDragImage) {
                            e.dataTransfer.setDragImage(cardEl, 24, 24);
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedFolderId(null);
                          setDragOverFolderId(null);
                        }}
                        onClick={() => setOpenFolderPlots((prev) => ({ ...prev, [folder.id]: !isOpen }))}
                        className="flex min-w-0 flex-1 cursor-grab items-start gap-2.5 text-left active:cursor-grabbing"
                      >
                        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-900">
                          {isOpen ? <FolderOpen className="h-5 w-5" /> : <Folder className="h-5 w-5" />}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex min-w-0 items-start gap-2">
                            <span
                              className="mt-1.5 inline-block h-3 w-3 rounded-full border border-white shadow-sm shrink-0"
                              style={{ backgroundColor: folder.color || '#1b5e20' }}
                            />
                            <h3 className="min-w-0 flex-1 font-heading text-base sm:text-lg font-bold text-stone-950">
                              {folder.name} ({folderNotes.length})
                            </h3>
                          </div>
                          <p className="truncate text-xs font-semibold text-stone-600">
                            {folder.ownerName} • {HISTORY_VISIBILITY_META[folder.visibilityMode].shortLabel}
                            {folder.createdAt ? ` · สร้างเมื่อ ${formatThaiDateTime(folder.createdAt)}` : ''}
                            {folder.description ? ` · ${folder.description}` : ''}
                          </p>
                        </div>
                        <ChevronRight
                          className={`mt-1 h-5 w-5 shrink-0 text-stone-500 transition-transform ${
                            isOpen ? 'rotate-90' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {isOwnerOrAdmin && (
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-stone-200/70 pt-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {folderLinkedPlots.length === 1 ? (
                            <Link
                              href={`/?plotId=${encodeURIComponent(folderLinkedPlots[0].id)}#village-gis-map-section`}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50"
                            >
                              <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                              <span>ดูพิกัด</span>
                            </Link>
                          ) : folderLinkedPlots.length > 1 ? (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() =>
                                setMapChoiceTarget({
                                  primary: null,
                                  linked: folderLinkedPlots,
                                  folderName: folder.name,
                                })
                              }
                              className="min-h-9 rounded-lg px-2.5 text-xs"
                            >
                              <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                              <span>ดูพิกัด ({folderLinkedPlots.length})</span>
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setLinkingPlotId(folder.id)}
                            className="min-h-9 rounded-lg px-2.5 text-xs"
                          >
                            <Link2 className="h-3.5 w-3.5 text-sky-700" />
                            <span>แนบแปลง ({folderLinkedPlots.length})</span>
                          </Button>
                          <select
                            aria-label={`สิทธิ์ของแฟ้ม ${folder.name}`}
                            value={folder.visibilityMode}
                            onChange={(e) =>
                              void handleChangeCustomFolderVisibility(
                                folder.id,
                                e.target.value as CanonicalVisibilityMode
                              )
                            }
                            className="min-h-9 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-900"
                          >
                            <option value="PRIVATE">{HISTORY_VISIBILITY_META.PRIVATE.shortLabel}</option>
                            <option value="GROUP_ONLY">{HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel}</option>
                            <option value="PUBLIC">{HISTORY_VISIBILITY_META.PUBLIC.shortLabel}</option>
                          </select>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            title="แก้ไขสี/ชื่อแฟ้ม"
                            aria-label={`แก้ไขแฟ้ม ${folder.name}`}
                            onClick={() =>
                              setEditingFolder({
                                id: folder.id,
                                name: folder.name,
                                description: folder.description || '',
                                visibilityMode: folder.visibilityMode,
                                color: folder.color || '#1b5e20',
                              })
                            }
                            className="hidden sm:inline-flex min-h-9 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100"
                          >
                            <Pencil className="h-3.5 w-3.5 text-emerald-700" />
                            <span>แก้ไขสี/ชื่อแฟ้ม</span>
                          </button>
                          <button
                            type="button"
                            title="ลบแฟ้มนี้"
                            onClick={() => void handleDeleteCustomFolder(folder.id, folder.name)}
                            className="hidden sm:inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>ลบแฟ้ม</span>
                          </button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              openUnifiedCreate(
                                manageableLinkedPlots.length > 0 ? 'LOG' : 'NOTE',
                                folder.id,
                                folder.name
                              )
                            }
                            className="min-h-9 rounded-lg px-3 text-xs font-bold"
                          >
                            <Plus className="h-3.5 w-3.5 mr-1" />
                            <span>สร้างเพิ่ม</span>
                          </Button>
                        </div>
                      </div>
                    )}

                    {folderLinkedPlots.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50/70 px-2.5 py-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-bold text-sky-900">
                          <Link2 className="h-3.5 w-3.5" />
                          <span>แปลงที่แนบในแฟ้มนี้ (กดเลือกดูบันทึกได้):</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedLinkedPlotByFolder((prev) => ({ ...prev, [folder.id]: 'ALL' }))
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-bold transition ${
                            activeLinkedFilter === 'ALL'
                              ? 'border-sky-700 bg-sky-700 text-white'
                              : 'border-sky-300 bg-white text-sky-900 hover:bg-sky-100'
                          }`}
                        >
                          <span>ทั้งหมดที่แนบ ({folderLinkedPlots.length})</span>
                        </button>
                        {folderLinkedPlots.map((lp) => {
                          const isSelected = activeLinkedFilter === lp.id;
                          return (
                            <span
                              key={lp.id}
                              className={`inline-flex items-center rounded-md border transition ${
                                isSelected
                                  ? 'border-sky-700 bg-sky-700 text-white'
                                  : 'border-sky-300 bg-white text-sky-900'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedLinkedPlotByFolder((prev) => ({
                                    ...prev,
                                    [folder.id]: isSelected ? 'ALL' : lp.id,
                                  }))
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 font-bold hover:opacity-90"
                              >
                                <span
                                  className="inline-block h-2 w-2 rounded-full"
                                  style={{ backgroundColor: lp.color }}
                                />
                                <span>{lp.name}</span>
                              </button>
                              <Link
                                href={`/?plotId=${encodeURIComponent(lp.id)}#village-gis-map-section`}
                                title={`ดูพิกัดแปลง ${lp.name} บนแผนที่`}
                                className={`border-l px-1.5 py-0.5 hover:opacity-80 ${
                                  isSelected ? 'border-sky-500 text-white' : 'border-sky-200 text-sky-700'
                                }`}
                              >
                                <MapPin className="h-3 w-3" />
                              </Link>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {isOpen && (
                    <div className="space-y-3 p-3.5">
                      {customFolderAddLogId === folder.id && manageableLinkedPlots.length > 0 && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const targetPlotId = customFolderTargetPlotId || manageableLinkedPlots[0].id;
                            if (!newLogTitle.trim() || !targetPlotId) return;
                            const trimmedTitle = newLogTitle.trim();
                            if (newLogEndDate && newLogEndDate > newLogDate) {
                              pendingLogEndDateRef.current = {
                                plotId: targetPlotId,
                                date: newLogDate,
                                title: trimmedTitle,
                                endDate: newLogEndDate,
                              };
                            }
                            void handleAddActivityLog({
                              plotId: targetPlotId,
                              stage: newLogStage,
                              date: newLogDate,
                              title: trimmedTitle,
                              note: newLogNote.trim(),
                              done: newLogDone,
                              isPublic: newLogIsPublic,
                              photoUrl: newLogPhotoUrl || undefined,
                            });
                            setNewLogTitle('');
                            setNewLogNote('');
                            setNewLogEndDate('');
                            setNewLogPhotoUrl('');
                            setCustomFolderAddLogId(null);
                          }}
                          className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-emerald-950">
                              เพิ่มบันทึกการทำนาเข้าแปลงที่แนบ
                            </span>
                            <button
                              type="button"
                              onClick={() => setCustomFolderAddLogId(null)}
                              className="rounded px-2 py-0.5 text-[11px] font-semibold text-stone-600 hover:bg-white"
                            >
                              ปิด
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <select
                              aria-label="เลือกแปลงที่แนบ"
                              value={customFolderTargetPlotId || manageableLinkedPlots[0].id}
                              onChange={(e) => setCustomFolderTargetPlotId(e.target.value)}
                              className="min-h-9 rounded-lg border border-stone-300 bg-white px-2 text-xs font-bold text-stone-900"
                            >
                              {manageableLinkedPlots.map((mp) => (
                                <option key={mp.id} value={mp.id}>
                                  แปลง: {mp.name}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="ระยะการทำนา"
                              value={newLogStage}
                              onChange={(e) => setNewLogStage(e.target.value)}
                              className="min-h-9 rounded-lg border border-stone-300 bg-white px-2 text-xs font-semibold text-stone-900"
                            >
                              <option value="ไม่ระบุระยะ (บันทึกทั่วไป)">ไม่ระบุระยะ (บันทึกทั่วไป)</option>
                              <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                              <option value="ระยะปักดำ">ระยะปักดำ</option>
                              <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                              <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                              <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                              <option value="อื่นๆ">อื่นๆ</option>
                            </select>
                            <Input
                              type="date"
                              value={newLogDate}
                              onChange={(e) => setNewLogDate(e.target.value)}
                            />
                            <Input
                              type="date"
                              aria-label="ถึงวันที่ (ไม่บังคับ)"
                              title="ถึงวันที่ (ไม่บังคับ)"
                              min={newLogDate}
                              value={newLogEndDate}
                              onChange={(e) => setNewLogEndDate(e.target.value)}
                            />
                          </div>
                          <Input
                            required
                            value={newLogTitle}
                            onChange={(e) => setNewLogTitle(e.target.value)}
                            placeholder="หัวข้อบันทึก เช่น ใส่ปุ๋ยแต่งหน้า / ตรวจระดับน้ำ..."
                          />
                          <Textarea
                            rows={2}
                            value={newLogNote}
                            onChange={(e) => setNewLogNote(e.target.value)}
                            placeholder="รายละเอียดเพิ่มเติม..."
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-stone-800">
                              <input
                                type="checkbox"
                                checked={newLogIsPublic}
                                onChange={(e) => setNewLogIsPublic(e.target.checked)}
                                className="h-4 w-4 accent-emerald-800"
                              />
                              <span>เปิดเผยเป็นสาธารณะ (ทุกคนดูได้)</span>
                            </label>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setCustomFolderAddLogId(null)}
                              >
                                ยกเลิก
                              </Button>
                              <Button type="submit" size="sm">
                                บันทึกเข้าแปลง
                              </Button>
                            </div>
                          </div>
                        </form>
                      )}

                      {folderNotes.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-stone-200 bg-stone-50 px-3 py-3 text-xs text-stone-500">
                          ยังไม่มีโน้ตในแฟ้มนี้ — กด &ldquo;เพิ่มโน้ต&rdquo; เพื่อเริ่มบันทึก
                        </div>
                      ) : (
                        folderNotes.map((note) => (
                          <div
                            key={note.id}
                            draggable={isOwnerOrAdmin}
                            onDragStart={(e) => {
                              setDraggedNoteId(note.id);
                              e.dataTransfer.setData('text/plain', `reorder-note:${note.id}`);
                            }}
                            onDragEnd={() => {
                              setDraggedNoteId(null);
                              setDragOverFolderId(null);
                            }}
                            onDragOver={(e) => {
                              if (draggedNoteId && draggedNoteId !== note.id) {
                                e.preventDefault();
                              }
                            }}
                            onDrop={(e) => {
                              const raw = e.dataTransfer.getData('text/plain');
                              const sourceNoteId = raw.startsWith('reorder-note:')
                                ? raw.slice('reorder-note:'.length)
                                : draggedNoteId;
                              if (
                                sourceNoteId &&
                                sourceNoteId !== note.id &&
                                folderNotes.some((n) => n.id === sourceNoteId)
                              ) {
                                e.preventDefault();
                                e.stopPropagation();
                                setDraggedNoteId(null);
                                setDragOverFolderId(null);
                                setNoteOrderIds((prev) =>
                                  reorderIds(prev, folderNotes.map((n) => n.id), sourceNoteId, note.id)
                                );
                              }
                            }}
                            style={
                              noteColors[note.id]
                                ? {
                                    borderColor: noteColors[note.id],
                                    borderWidth: '2px',
                                    backgroundColor: `${noteColors[note.id]}18`,
                                    boxShadow: `inset 5px 0 0 ${noteColors[note.id]}`,
                                  }
                                : undefined
                            }
                            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                              noteColors[note.id] ? '' : 'border-stone-200 bg-stone-50/70'
                            }`}
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-2">
                              {isOwnerOrAdmin && <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-stone-400" />}
                              <button
                                type="button"
                                onClick={() => isOwnerOrAdmin && void handleToggleQuickNoteDone(note)}
                                className="mt-0.5 shrink-0 text-emerald-800"
                              >
                                {note.isDone ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-stone-400" />}
                              </button>
                              <div className="min-w-0">
                                <div className={`flex items-center gap-1.5 font-bold text-stone-900 ${note.isDone ? 'line-through opacity-60' : ''}`}>
                                  {noteColors[note.id] && (
                                    <span
                                      className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: noteColors[note.id] }}
                                    />
                                  )}
                                  <span>{note.title}</span>
                                </div>
                                {note.note && <div className="text-[11px] text-stone-600">{note.note}</div>}
                                {notePhotos[note.id] && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxPhoto({
                                        url: notePhotos[note.id],
                                        title: note.title,
                                        meta: `${note.ownerName} • ${formatThaiDateTime(note.createdAt)}`,
                                      })
                                    }
                                    className="mt-1.5 block overflow-hidden rounded-lg border border-stone-200"
                                  >
                                    <img
                                      src={notePhotos[note.id]}
                                      alt={note.title}
                                      className="h-24 w-36 object-cover hover:opacity-90"
                                    />
                                  </button>
                                )}
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-stone-500">
                                  <span>
                                    {note.ownerName} • {HISTORY_VISIBILITY_META[note.visibilityMode].shortLabel}
                                    {note.createdAt && ` • สร้างเมื่อ ${formatThaiDateTime(note.createdAt)}`}
                                    {note.updatedAt && note.updatedAt !== note.createdAt && ` • แก้ไข ${formatThaiDateTime(note.updatedAt)}`}
                                  </span>
                                  {(() => {
                                    const matched = scheduledAlerts.find(
                                      (a) =>
                                        a.enabled &&
                                        a.subject.replace(/^แจ้งเตือน:\s*/, '').trim().toLowerCase() ===
                                          note.title.trim().toLowerCase()
                                    );
                                    if (!matched) return null;
                                    const timeStr = matched.mode === 'WINDOW' ? matched.windowStart || matched.time : matched.time;
                                    const dateStr = matched.date || matched.dateStart;
                                    const target = dateStr ? new Date(`${dateStr}T${timeStr || '08:00'}:00`) : null;
                                    const overdue = Boolean(target && !Number.isNaN(target.getTime()) && target.getTime() < Date.now());
                                    const label = matched.repeatDaily || matched.dateMode === 'EVERY_DAY'
                                      ? `แจ้งเตือน ทุกวัน ${timeStr}`
                                      : dateStr
                                        ? `แจ้งเตือน ${dateStr.split('-')[2]}/${dateStr.split('-')[1]} ${timeStr}`
                                        : `แจ้งเตือน ${timeStr}`;
                                    return (
                                      <span
                                        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                                          overdue
                                            ? 'bg-rose-100 text-rose-800'
                                            : 'bg-amber-100 text-amber-900'
                                        }`}
                                      >
                                        <Bell className="h-2.5 w-2.5" />
                                        <span>{label}</span>
                                      </span>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>
                            {(isOwnerOrAdmin || Boolean(activeActor.memberId)) && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isOwnerOrAdmin && (
                                  <>
                                    <button
                                      type="button"
                                      title="แก้ไขโน้ต"
                                      aria-label={`แก้ไขโน้ต ${note.title}`}
                                      onClick={() =>
                                        setEditingNote({
                                          id: note.id,
                                          title: note.title,
                                          note: note.note || '',
                                          visibilityMode: note.visibilityMode,
                                          color: noteColors[note.id] || '#15803d',
                                        })
                                      }
                                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                                    >
                                      <Pencil className="h-3 w-3 text-emerald-700" />
                                      <span>แก้ไข</span>
                                    </button>
                                    <select
                                      aria-label={`สิทธิ์การมองเห็นของโน้ต ${note.title}`}
                                      value={note.visibilityMode}
                                      onChange={(e) =>
                                        void handleChangeQuickNoteVisibility(
                                          note.id,
                                          e.target.value as CanonicalVisibilityMode
                                        )
                                      }
                                      className="h-8 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-bold text-stone-800"
                                    >
                                      <option value="PRIVATE">{HISTORY_VISIBILITY_META.PRIVATE.shortLabel}</option>
                                      <option value="GROUP_ONLY">{HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel}</option>
                                      <option value="PUBLIC">{HISTORY_VISIBILITY_META.PUBLIC.shortLabel}</option>
                                    </select>
                                    <button
                                      type="button"
                                      onClick={() => void handleMoveQuickNote(note.id, '')}
                                      className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                                    >
                                      นำออกนอกแฟ้ม
                                    </button>
                                  </>
                                )}
                                {Boolean(activeActor.memberId) && (
                                  <button
                                    type="button"
                                    title="ส่งแจ้งเตือนโน้ตนี้"
                                    aria-label={`ส่งแจ้งเตือน ${note.title}`}
                                    onClick={() => {
                                      setAlertSubject(`แจ้งเตือน: ${note.title}`);
                                      setAlertBody(note.note || note.title);
                                      setAlertModalOpen(true);
                                    }}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                                  >
                                    <Bell className="h-3.5 w-3.5 text-amber-600" />
                                  </button>
                                )}
                                {isOwnerOrAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteQuickNote(note.id)}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))
                      )}

                      {folderLinkedPlots.length > 0 && (
                        <div className="space-y-2 border-t border-stone-200 pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-stone-900">
                              บันทึกการทำนาจากแปลงที่แนบ ({linkedPlotLogs.length} รายการ)
                            </span>
                            {activeLinkedFilter !== 'ALL' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedLinkedPlotByFolder((prev) => ({
                                    ...prev,
                                    [folder.id]: 'ALL',
                                  }))
                                }
                                className="text-[11px] font-bold text-sky-700 underline-offset-2 hover:underline"
                              >
                                แสดงทุกแปลงที่แนบ
                              </button>
                            )}
                          </div>
                          {linkedPlotLogs.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-stone-200 bg-stone-50 px-3 py-3 text-xs text-stone-500">
                              ยังไม่มีบันทึกที่เปิดให้ดูได้ในแปลงที่เลือก
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {sortByOrderIds(linkedPlotLogs, logOrderIds).map((log) => {
                                const lp = folderLinkedPlots.find((p) => p.id === log.plotId);
                                if (!lp) return null;
                                const canManageThisPlot = canManagePlot(activeActor, lp);
                                const logColor = noteColors[log.id];
                                const logEndDate = logEndDates[log.id];
                                const hasValidEndDate = Boolean(logEndDate && logEndDate > log.date.slice(0, 10));
                                return (
                                  <div
                                    key={log.id}
                                    draggable={isOwnerOrAdmin && canManageThisPlot}
                                    onDragStart={(e) => {
                                      if (!isOwnerOrAdmin || !canManageThisPlot) return;
                                      e.stopPropagation();
                                      setDraggedLogId(log.id);
                                      e.dataTransfer.effectAllowed = 'move';
                                      e.dataTransfer.setData('text/plain', `reorder-log:${log.id}`);
                                    }}
                                    onDragEnd={() => setDraggedLogId(null)}
                                    onDragOver={(e) => {
                                      if (isOwnerOrAdmin && canManageThisPlot && draggedLogId && draggedLogId !== log.id) {
                                        e.preventDefault();
                                      }
                                    }}
                                    onDrop={(e) => {
                                      if (!isOwnerOrAdmin || !canManageThisPlot) return;
                                      const raw = e.dataTransfer.getData('text/plain');
                                      const srcId = raw.startsWith('reorder-log:')
                                        ? raw.slice('reorder-log:'.length)
                                        : draggedLogId;
                                      setDraggedLogId(null);
                                      if (srcId && srcId !== log.id && linkedPlotLogs.some((l) => l.id === srcId)) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setLogSortMode('CUSTOM');
                                        setLogOrderIds((prev) =>
                                          reorderIds(prev, linkedPlotLogs.map((l) => l.id), srcId, log.id)
                                        );
                                      }
                                    }}
                                    style={
                                      logColor
                                        ? {
                                            borderColor: logColor,
                                            borderWidth: '2px',
                                            backgroundColor: `${logColor}18`,
                                            boxShadow: `inset 5px 0 0 ${logColor}`,
                                          }
                                        : undefined
                                    }
                                    className={`rounded-lg border p-3 text-xs select-none ${
                                      draggedLogId === log.id ? 'opacity-60 ring-2 ring-emerald-500 ' : ''
                                    }${
                                      logColor
                                        ? ''
                                        : log.done
                                        ? 'border-stone-200 bg-white'
                                        : 'border-amber-300/85 bg-amber-50/25'
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="flex min-w-0 flex-1 items-start gap-2">
                                        {isOwnerOrAdmin && canManageThisPlot && (
                                          <span
                                            title="ลากเพื่อจัดลำดับบันทึก"
                                            className="mt-0.5 inline-flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded border border-stone-200 bg-stone-50 text-stone-500 hover:text-emerald-700 active:cursor-grabbing"
                                          >
                                            <GripVertical className="h-3.5 w-3.5" />
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          disabled={!canManageThisPlot}
                                          onClick={() => handleToggleLogDone(log.id)}
                                          aria-label={log.done ? 'ยกเลิกสถานะทำเสร็จ' : 'ทำเครื่องหมายรายการเสร็จ'}
                                          className="mt-0.5 shrink-0 disabled:opacity-50"
                                        >
                                          {log.done ? (
                                            <CheckSquare className="h-4 w-4 text-emerald-700" />
                                          ) : (
                                            <Square className="h-4 w-4 text-amber-600" />
                                          )}
                                        </button>
                                        <div className="min-w-0 space-y-1">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10.5px] font-bold text-sky-900">
                                              <span
                                                className="inline-block h-2 w-2 rounded-full"
                                                style={{ backgroundColor: lp.color }}
                                              />
                                              <span>{lp.name}</span>
                                            </span>
                                            <span
                                              className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                                                log.done
                                                  ? 'bg-emerald-700 text-white'
                                                  : 'bg-amber-600 text-white'
                                              }`}
                                            >
                                              {log.done ? 'ทำเสร็จแล้ว' : 'ยังไม่เสร็จ'}
                                            </span>
                                            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[10.5px] font-semibold text-stone-700">
                                              {log.stage}
                                            </span>
                                            <span className="text-[10.5px] text-stone-500">
                                              {hasValidEndDate ? `${log.date} → ${logEndDate}` : log.date}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5 font-bold text-stone-950">
                                            {logColor && (
                                              <span
                                                className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                                                style={{ backgroundColor: logColor }}
                                              />
                                            )}
                                            <span>{log.title}</span>
                                          </div>
                                          {log.note && <div className="text-stone-600">{log.note}</div>}
                                          <div className="text-[10.5px] text-stone-500">
                                            {log.isPublic ? 'เปิดเผยสาธารณะ' : 'เปิดเผยตามสิทธิ์แปลง'}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {canManageThisPlot && (
                                          <button
                                            type="button"
                                            title="แก้ไขบันทึกนี้"
                                            onClick={() =>
                                              setEditingLog({
                                                id: log.id,
                                                plotId: log.plotId,
                                                title: log.title,
                                                note: log.note || '',
                                                stage: log.stage,
                                                date: log.date.slice(0, 10),
                                                endDate: logEndDates[log.id] || '',
                                                done: log.done,
                                                isPublic: log.isPublic,
                                                color: noteColors[log.id] || '#15803d',
                                              })
                                            }
                                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                                          >
                                            <Pencil className="h-3 w-3 text-emerald-700" />
                                            <span>แก้ไข</span>
                                          </button>
                                        )}
                                        {Boolean(activeActor.memberId) && (
                                          <button
                                            type="button"
                                            title="ส่งแจ้งเตือนรายการนี้"
                                            aria-label={`ส่งแจ้งเตือน ${log.title}`}
                                            onClick={() => {
                                              setAlertSubject(`แจ้งเตือน: ${log.title}`);
                                              setAlertBody(log.note || `${lp.name} • ${log.stage} • ${log.date}`);
                                              setAlertModalOpen(true);
                                            }}
                                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                                          >
                                            <Bell className="h-3 w-3 text-amber-600" />
                                            <span>แจ้งเตือน</span>
                                          </button>
                                        )}
                                        {Boolean(activeActor.memberId) && (
                                          <button
                                            type="button"
                                            onClick={() => setSharingLog({ log, plotName: lp.name })}
                                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                                          >
                                            <Share2 className="h-3 w-3 text-emerald-700" />
                                            <span>แชร์</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </motion.section>
                </div>
              );
            })}
            </div>
            <div className="order-2 space-y-4">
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
              const rawFilteredLogs = visiblePlotLogs.filter((log) => {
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
              const displayedLogs =
                logSortMode === 'CUSTOM'
                  ? sortByOrderIds(rawFilteredLogs, logOrderIds)
                  : [...rawFilteredLogs].sort((a, b) =>
                      logSortMode === 'TIME_ASC'
                        ? a.date.localeCompare(b.date)
                        : b.date.localeCompare(a.date)
                    );
              const isMinePlot = Boolean(activeActor.memberId) && plot.memberId === activeActor.memberId;
              const isSharedPlot = !isMinePlot && sharedPlotIdSet.has(plot.id);
              const plotNotesCount = quickNotes.filter((n) => n.folderId === plot.id).length;
              const isAddOpenForThisPlot = openAddPlotId === plot.id;
              const effectivePlotName = plotFolderOverrides[plot.id]?.name ?? plot.name;
              const effectivePlotColor = plotFolderOverrides[plot.id]?.color ?? plot.color;
              const linkedIds = linkedPlotIdsByPlotId[plot.id] ?? [];
              const linkedPlots = plots.filter((p) => linkedIds.includes(p.id) && p.id !== plot.id);

              return (
                <motion.div
                  key={plot.id}
                  id={`plot-${plot.id}`}
                  layout={!prefersReducedMotion ? 'position' : false}
                  transition={{ layout: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }}
                  className="group"
                >
                  {/* หูแฟ้มเอกสารด้านบน (Folder Tab) */}
                  <div className="flex items-center justify-between px-1">
                    <div className="inline-flex flex-wrap items-center gap-1.5 rounded-t-xl border border-b-0 border-stone-200 bg-stone-100/90 px-3 py-1 text-xs font-bold text-stone-700">
                      <span>แฟ้ม #{idx + 1}</span>
                      {isMinePlot ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                          ของฉัน
                        </span>
                      ) : isSharedPlot ? (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-900">
                          แชร์กับฉัน
                        </span>
                      ) : (
                        <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                          เปิดเผยจากสมาชิก
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-stone-500">
                        • บันทึก {visiblePlotLogs.length}
                        {plotNotesCount > 0 ? ` • โน้ต ${plotNotesCount}` : ''}
                      </span>
                      {linkedPlots.length > 0 && (
                        <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-900">
                          <Link2 className="h-3 w-3" />
                          +{linkedPlots.length} แปลง
                        </span>
                      )}
                    </div>
                  </div>
                  <section
                    onDragOver={(e) => {
                      const canDropNote = Boolean(draggedNoteId && isPlotOwnerOrAdmin);
                      const canDropPlot = Boolean(draggedPlotId && draggedPlotId !== plot.id);
                      if (!canDropNote && !canDropPlot) return;
                      e.preventDefault();
                      if (dragOverFolderId !== plot.id) setDragOverFolderId(plot.id);
                    }}
                    onDragLeave={(e) => {
                      if (
                        !e.currentTarget.contains(e.relatedTarget as Node) &&
                        dragOverFolderId === plot.id
                      ) {
                        setDragOverFolderId(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const raw = e.dataTransfer.getData('text/plain');
                      setDragOverFolderId(null);
                      if (raw.startsWith('reorder-plot:') || draggedPlotId) {
                        const sourcePlotId = raw.startsWith('reorder-plot:')
                          ? raw.slice('reorder-plot:'.length)
                          : draggedPlotId;
                        setDraggedPlotId(null);
                        if (sourcePlotId && sourcePlotId !== plot.id) {
                          setFolderOrderIds((prev) =>
                            reorderIds(prev, searchablePlots.map((p) => p.id), sourcePlotId, plot.id)
                          );
                        }
                        return;
                      }
                      setDraggedNoteId(null);
                      if (raw.startsWith('reorder-folder:')) return;
                      const nid = raw.startsWith('reorder-note:')
                        ? raw.slice('reorder-note:'.length)
                        : raw.startsWith('note:')
                          ? raw.slice('note:'.length)
                          : raw || draggedNoteId;
                      if (nid && isPlotOwnerOrAdmin) void handleMoveQuickNote(nid, plot.id);
                    }}
                    style={
                      draggedPlotId === plot.id || dragOverFolderId === plot.id
                        ? { borderLeftColor: effectivePlotColor, borderLeftWidth: '5px' }
                        : {
                            borderColor: effectivePlotColor,
                            boxShadow: `inset 5px 0 0 ${effectivePlotColor}`,
                          }
                    }
                    className={`relative overflow-hidden rounded-b-xl rounded-tr-xl border bg-white transition-shadow duration-150 ${
                      draggedPlotId === plot.id
                        ? 'z-20 opacity-90 border-emerald-500 ring-2 ring-emerald-400 shadow-[0_18px_38px_-10px_rgba(16,185,129,0.35)]'
                        : dragOverFolderId === plot.id
                        ? 'border-emerald-600 ring-2 ring-emerald-500/70 shadow-lg'
                        : 'shadow-sm hover:shadow-md'
                    }`}
                  >
                  {dragOverFolderId === plot.id && draggedPlotId && draggedPlotId !== plot.id && (
                    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-1 bg-emerald-500" />
                  )}
                  {/* สันแฟ้มแต่ละแปลงนา — คลิกเพื่อเปิด/ปิดแฟ้ม */}
                  <div className="flex flex-col gap-2 border-b border-stone-100 bg-stone-50/70 p-3 sm:p-4 xl:p-3.5">
                    <div className="flex items-start gap-1.5">
                      <span
                        draggable
                        title="ลากเพื่อจัดลำดับแฟ้มแปลง"
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedPlotId(plot.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', `reorder-plot:${plot.id}`);
                          const cardEl = e.currentTarget.closest('section');
                          if (cardEl && e.dataTransfer.setDragImage) {
                            e.dataTransfer.setDragImage(cardEl, 24, 24);
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedPlotId(null);
                          setDragOverFolderId(null);
                        }}
                        className="mt-1 inline-flex h-9 w-8 shrink-0 cursor-grab items-center justify-center rounded-lg border border-stone-200 bg-stone-100/80 text-stone-500 hover:bg-emerald-50 hover:text-emerald-800 active:cursor-grabbing"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedPlotId(plot.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', `reorder-plot:${plot.id}`);
                          const cardEl = e.currentTarget.closest('section');
                          if (cardEl && e.dataTransfer.setDragImage) {
                            e.dataTransfer.setDragImage(cardEl, 24, 24);
                          }
                        }}
                        onDragEnd={() => {
                          setDraggedPlotId(null);
                          setDragOverFolderId(null);
                        }}
                        aria-expanded={isFolderOpen}
                        onClick={() =>
                          setOpenFolderPlots((prev) => ({
                            ...prev,
                            [plot.id]: !isFolderOpen,
                          }))
                        }
                        className="flex flex-1 cursor-grab items-start gap-3 text-left min-w-0 active:cursor-grabbing"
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
                          <span className="mt-1.5 inline-block h-3 w-3 rounded-full border border-white shadow-sm shrink-0" style={{ backgroundColor: effectivePlotColor }} />
                          <h2 className="min-w-0 flex-1 font-heading text-base sm:text-lg font-bold text-stone-950">
                            {effectivePlotName}
                          </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-stone-700">
                          <span className="rounded-md bg-white border border-stone-200 px-2 py-0.5 font-bold text-emerald-900">
                            {progressPercent}% · {doneCount}/{visiblePlotLogs.length}
                          </span>
                          <span>
                            {plot.ownerName} · <strong className="text-emerald-900">{varietyLabel}</strong>
                            <span className="sm:hidden"> · {visibilityMeta.shortLabel}</span>
                            <span className="hidden sm:inline"> · {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.</span>
                            {(plot.createdAt || plot.startDate || plot.approvedAt) && (
                              <span className="block sm:inline text-[11px] text-stone-600">
                                <span className="hidden sm:inline"> · </span>
                                {plot.createdAt
                                  ? `สร้างเมื่อ ${formatThaiDateTime(plot.createdAt)}`
                                  : `เริ่มปลูก/สร้าง ${plot.startDate || formatThaiDateTime(plot.approvedAt)}`}
                              </span>
                            )}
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
                    </div>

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

                    <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-stone-200/70 pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {linkedPlots.length > 0 ? (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setMapChoiceTarget({ primary: plot, linked: linkedPlots })}
                            className="min-h-9 rounded-lg px-2.5 text-xs"
                          >
                            <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                            <span>ดูพิกัด ({linkedPlots.length + 1})</span>
                          </Button>
                        ) : (
                          <Link
                            href={`/?plotId=${encodeURIComponent(plot.id)}#village-gis-map-section`}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold text-stone-800 shadow-2xs transition hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                          >
                            <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                            <span>ดูพิกัด</span>
                          </Link>
                        )}
                        {isPlotOwnerOrAdmin && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setLinkingPlotId(plot.id)}
                            className="min-h-9 rounded-lg px-2.5 text-xs"
                          >
                            <Link2 className="h-3.5 w-3.5 text-sky-700" />
                            <span>แนบแปลง ({linkedPlots.length})</span>
                          </Button>
                        )}

                        {isPlotOwnerOrAdmin ? (
                          <div className="relative inline-flex min-h-9 items-center">
                            {visibilityMode === 'PUBLIC' ? (
                              <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                            ) : visibilityMode === 'GROUP_ONLY' ? (
                              <Users className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                            ) : (
                              <Lock className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                            )}
                            <select
                              aria-label={`ระดับสิทธิ์การแชร์ของ ${plot.name}`}
                              value={visibilityMode}
                              onChange={(e) => {
                                const nextMode = e.target.value as CanonicalVisibilityMode;
                                if (visibilityMode === 'PUBLIC' && nextMode !== 'PUBLIC') {
                                  setConfirmCancelPublicShare({ plot, nextMode });
                                } else {
                                  void handleChangePlotVisibility(nextMode, plot.id);
                                }
                              }}
                              className="min-h-9 rounded-lg border border-stone-300 bg-white pl-8 pr-2.5 text-xs font-bold text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                            >
                              <option value="PRIVATE">{HISTORY_VISIBILITY_META.PRIVATE.shortLabel}</option>
                              <option value="GROUP_ONLY">{HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel}</option>
                              <option value="PUBLIC">{HISTORY_VISIBILITY_META.PUBLIC.shortLabel}</option>
                            </select>
                          </div>
                        ) : (
                          <span className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-xs font-bold text-stone-700">
                            {visibilityMode === 'PUBLIC' ? (
                              <Globe className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                            ) : visibilityMode === 'GROUP_ONLY' ? (
                              <Users className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                            )}
                            <span>{visibilityMeta.shortLabel}</span>
                          </span>
                        )}

                        {isPlotOwnerOrAdmin && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setFolderShareTarget({
                                sourceType: 'PLOT',
                                id: plot.id,
                                name: plot.name,
                                visibilityMode,
                                sharedWith: plot.sharedWith ?? [],
                              });
                              setSharedWithInput((plot.sharedWith ?? []).join(', '));
                              setFolderShareUrl('');
                              setFolderShareMode('VIEW_ONLY');
                            }}
                            className="min-h-9 rounded-lg px-2.5 text-xs whitespace-nowrap"
                          >
                            <Share2 className="h-3.5 w-3.5 text-emerald-700" />
                            <span>
                              {visibilityMode === 'GROUP_ONLY'
                                ? `แชร์แฟ้ม (${(plot.sharedWith ?? []).length} คน)`
                                : 'ลิงก์แชร์แฟ้ม'}
                            </span>
                          </Button>
                        )}

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              aria-label={`ตัวเลือกเพิ่มเติมของแฟ้ม ${plot.name}`}
                              title="ตัวเลือกเพิ่มเติม"
                              className="min-h-9 min-w-9 rounded-lg px-2"
                            >
                              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-52">
                            <DropdownMenuItem onClick={() => toggleStarPlot(plot.id)}>
                              <Star
                                className={`h-4 w-4 ${
                                  isStarredPlot ? 'fill-amber-500 text-amber-600' : 'text-stone-600'
                                }`}
                              />
                              <span>{isStarredPlot ? 'เอาดาวออก' : 'ติดดาวแฟ้ม'}</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setLinkingPlotId(plot.id)}>
                              <Link2 className="h-4 w-4 text-stone-600" />
                              <span>เชื่อมแปลง ({linkedPlots.length})</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggleHidePlotFolder(plot.id, plot.name)}>
                              <EyeOff className="h-4 w-4 text-stone-600" />
                              <span>ซ่อนแฟ้ม</span>
                            </DropdownMenuItem>
                            {isPlotOwnerOrAdmin && (
                              <DropdownMenuItem onClick={() => void onArchiveOrRestorePlot(plot, true)}>
                                <Archive className="h-4 w-4 text-stone-600" />
                                <span>เก็บแฟ้มเข้าคลัง</span>
                              </DropdownMenuItem>
                            )}
                            {(canDeletePlotPerm || isPlotOwnerOrAdmin) && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => setConfirmDeletePlot(plot)}
                                  className="text-rose-700 focus:bg-rose-50 focus:text-rose-800"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  <span>ลบแฟ้มถาวร</span>
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      {isPlotOwnerOrAdmin && (
                        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
                            <Button
                              type="button"
                              variant="outline"
                              title="แก้ไขสี/ชื่อแฟ้มแปลง"
                              aria-label={`แก้ไขสีหรือชื่อแฟ้มแปลง ${effectivePlotName}`}
                              onClick={() =>
                                setEditingPlotFolder({
                                  id: plot.id,
                                  name: effectivePlotName,
                                  color: effectivePlotColor || '#15803d',
                                })
                              }
                              className="hidden sm:inline-flex min-h-9 rounded-lg px-2.5 text-xs"
                            >
                              <Pencil className="h-3.5 w-3.5 text-emerald-700" />
                              <span>แก้ไขสี/ชื่อแฟ้มแปลง</span>
                            </Button>
                            {(canDeletePlotPerm || isPlotOwnerOrAdmin) && (
                              <Button
                                type="button"
                                variant="outline"
                                title="ลบแฟ้มแปลงนา"
                                aria-label={`ลบแฟ้มแปลงนา ${effectivePlotName}`}
                                onClick={() => setConfirmDeletePlot(plot)}
                                className="hidden sm:inline-flex min-h-9 rounded-lg border-rose-200 px-2.5 text-xs text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>ลบแฟ้ม</span>
                              </Button>
                            )}
                            <Button
                              type="button"
                              onClick={() => {
                                setOpenFolderPlots((prev) => ({ ...prev, [plot.id]: true }));
                                openUnifiedCreate('LOG', plot.id, plot.name);
                              }}
                              className="min-h-9 flex-1 rounded-lg px-3 text-xs sm:flex-initial"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>สร้างเพิ่ม</span>
                            </Button>
                        </div>
                      )}
                    </div>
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
                        <div className="p-2 sm:p-3 flex flex-col gap-2 sm:gap-3">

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
                      {/* โน้ตที่ลาก/ย้ายเข้ามาเก็บในแฟ้มแปลงนานี้ */}
                      {(() => {
                        const plotFolderNotes = sortByOrderIds(
                          quickNotes.filter((n) => n.folderId === plot.id),
                          noteOrderIds
                        );
                        if (plotFolderNotes.length === 0) return null;
                        return (
                        <div className="order-2 space-y-2 rounded-xl border border-amber-200/80 bg-amber-50/40 p-3">
                          <div className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
                            <StickyNote className="h-3.5 w-3.5 text-amber-700" />
                            <span>โน้ตที่ย้ายเข้ามาในแฟ้มนี้ ({plotFolderNotes.length})</span>
                          </div>
                          {plotFolderNotes.map((note) => (
                              <div
                                key={note.id}
                                draggable={isPlotOwnerOrAdmin}
                                onDragStart={(e) => {
                                  if (!isPlotOwnerOrAdmin) return;
                                  e.stopPropagation();
                                  setDraggedNoteId(note.id);
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', `reorder-note:${note.id}`);
                                }}
                                onDragEnd={() => {
                                  setDraggedNoteId(null);
                                  setDragOverFolderId(null);
                                }}
                                onDragOver={(e) => {
                                  if (draggedNoteId && draggedNoteId !== note.id) {
                                    e.preventDefault();
                                  }
                                }}
                                onDrop={(e) => {
                                  const raw = e.dataTransfer.getData('text/plain');
                                  const sourceNoteId = raw.startsWith('reorder-note:')
                                    ? raw.slice('reorder-note:'.length)
                                    : draggedNoteId;
                                  if (
                                    sourceNoteId &&
                                    sourceNoteId !== note.id &&
                                    plotFolderNotes.some((n) => n.id === sourceNoteId)
                                  ) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setDraggedNoteId(null);
                                    setDragOverFolderId(null);
                                    setNoteOrderIds((prev) =>
                                      reorderIds(prev, plotFolderNotes.map((n) => n.id), sourceNoteId, note.id)
                                    );
                                  }
                                }}
                                style={
                                  noteColors[note.id]
                                    ? {
                                        borderColor: noteColors[note.id],
                                        borderWidth: '2px',
                                        backgroundColor: `${noteColors[note.id]}18`,
                                        boxShadow: `inset 5px 0 0 ${noteColors[note.id]}`,
                                      }
                                    : undefined
                                }
                                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                                  noteColors[note.id] ? '' : 'border-stone-200 bg-white'
                                }`}
                              >
                                <div className="flex min-w-0 flex-1 items-start gap-2">
                                  {isPlotOwnerOrAdmin && <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-stone-400" />}
                                  <button
                                    type="button"
                                    onClick={() => isPlotOwnerOrAdmin && void handleToggleQuickNoteDone(note)}
                                    className="mt-0.5 shrink-0 text-emerald-800"
                                  >
                                    {note.isDone ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-stone-400" />}
                                  </button>
                                  <div className="min-w-0">
                                    <div className={`flex items-center gap-1.5 font-bold text-stone-900 ${note.isDone ? 'line-through opacity-60' : ''}`}>
                                      {noteColors[note.id] && (
                                        <span
                                          className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                                          style={{ backgroundColor: noteColors[note.id] }}
                                        />
                                      )}
                                      <span>{note.title}</span>
                                    </div>
                                    {note.note && <div className="text-[11px] text-stone-600">{note.note}</div>}
                                  </div>
                                </div>
                                {(isPlotOwnerOrAdmin || Boolean(activeActor.memberId)) && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {isPlotOwnerOrAdmin && (
                                      <>
                                        <button
                                          type="button"
                                          title="แก้ไขโน้ต"
                                          aria-label={`แก้ไขโน้ต ${note.title}`}
                                          onClick={() =>
                                            setEditingNote({
                                              id: note.id,
                                              title: note.title,
                                              note: note.note || '',
                                              visibilityMode: note.visibilityMode,
                                              color: noteColors[note.id] || '#15803d',
                                            })
                                          }
                                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                                        >
                                          <Pencil className="h-3 w-3 text-emerald-700" />
                                          <span>แก้ไข</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleMoveQuickNote(note.id, '')}
                                          className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                                        >
                                          นำออกนอกแฟ้ม
                                        </button>
                                      </>
                                    )}
                                    {Boolean(activeActor.memberId) && (
                                      <button
                                        type="button"
                                        title="ส่งแจ้งเตือนโน้ตนี้"
                                        aria-label={`ส่งแจ้งเตือน ${note.title}`}
                                        onClick={() => {
                                          setAlertSubject(`แจ้งเตือน: ${note.title}`);
                                          setAlertBody(note.note || note.title);
                                          setAlertModalOpen(true);
                                        }}
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                                      >
                                        <Bell className="h-3.5 w-3.5 text-amber-600" />
                                      </button>
                                    )}
                                    {isPlotOwnerOrAdmin && (
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteQuickNote(note.id)}
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                        </div>
                        );
                      })()}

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
                            <div className="sm:col-span-4">
                              <FieldLabel htmlFor={`new-log-stage-${plot.id}`} className="text-stone-800">
                                ระยะการเพาะปลูก
                              </FieldLabel>
                              <select
                                id={`new-log-stage-${plot.id}`}
                                value={newLogStage}
                                onChange={(e) => setNewLogStage(e.target.value)}
                                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold"
                              >
                                <option value="ไม่ระบุระยะ (บันทึกทั่วไป)">ไม่ระบุระยะ (บันทึกทั่วไป)</option>
                                <option value="ระยะเตรียมดินและเพาะกล้า">1. ระยะเตรียมดินและเพาะกล้า</option>
                                <option value="ระยะปักดำ">2. ระยะปักดำ / หว่านเมล็ดพันธุ์</option>
                                <option value="ระยะแตกกอ">3. ระยะแตกกอและบำรุงต้นข้าว</option>
                                <option value="ระยะตั้งท้องและออกรวง">4. ระยะตั้งท้อง ออกรวง และตัดพันธุ์ปน</option>
                                <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">5. ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                                <option value="อื่นๆ">อื่นๆ</option>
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
                            <div className="sm:col-span-3">
                              <FieldLabel htmlFor={`new-log-end-date-${plot.id}`} className="text-stone-800">ถึงวันที่ (ไม่บังคับ)</FieldLabel>
                              <Input
                                id={`new-log-end-date-${plot.id}`}
                                type="date"
                                min={newLogDate}
                                value={newLogEndDate}
                                onChange={(e) => setNewLogEndDate(e.target.value)}
                                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                              />
                            </div>
                            <div className="sm:col-span-2 flex items-end pb-1">
                              <label className="flex cursor-pointer items-center gap-2 font-bold text-emerald-950">
                                <input
                                  type="checkbox"
                                  checked={newLogDone}
                                  onChange={(e) => setNewLogDone(e.target.checked)}
                                  className="h-5 w-5 accent-emerald-800"
                                />
                                <span>ทำเสร็จแล้ว</span>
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
                              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 text-xs font-bold text-amber-950">
                                <input
                                  type="checkbox"
                                  checked={newLogEnableAlert}
                                  onChange={(e) => setNewLogEnableAlert(e.target.checked)}
                                  className="h-4 w-4 accent-amber-600"
                                />
                                <Bell className="h-3.5 w-3.5 text-amber-700" />
                                <span>ตั้งเวลาแจ้งเตือน</span>
                              </label>
                              {newLogEnableAlert && (
                                <Input
                                  type="time"
                                  value={newLogAlertTime}
                                  onChange={(e) => setNewLogAlertTime(e.target.value)}
                                  aria-label="เวลาแจ้งเตือน"
                                  className="h-9 w-32 text-xs"
                                />
                              )}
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
                      {displayedLogs.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs">
                          {isPlotOwnerOrAdmin && deleteModePlotId === plot.id ? (
                            <>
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
                              <div className="flex items-center gap-2">
                                <Button
                                  type="button"
                                  variant="destructive"
                                  disabled={!displayedLogs.some((l) => selectedLogIds.includes(l.id))}
                                  onClick={async () => {
                                    const targets = displayedLogs
                                      .filter((l) => selectedLogIds.includes(l.id))
                                      .map((l) => l.id);
                                    if (targets.length === 0) return;
                                    if (!window.confirm(`ยืนยันลบบันทึกที่เลือกทั้งหมด ${targets.length} รายการ?`)) {
                                      return;
                                    }
                                    for (const id of targets) {
                                      await handleDeleteActivityLog(id);
                                    }
                                    setSelectedLogIds((prev) =>
                                      prev.filter((id) => !targets.includes(id))
                                    );
                                    setDeleteModePlotId(null);
                                  }}
                                  className="min-h-10 rounded-lg px-3 text-xs"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>
                                    ยืนยันลบ ({displayedLogs.filter((l) => selectedLogIds.includes(l.id)).length})
                                  </span>
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  onClick={() => {
                                    setDeleteModePlotId(null);
                                    setSelectedLogIds((prev) =>
                                      prev.filter((id) => !displayedLogs.some((l) => l.id === id))
                                    );
                                  }}
                                  className="min-h-10 rounded-lg px-3 text-xs"
                                >
                                  ยกเลิก
                                </Button>
                              </div>
                            </>
                          ) : (
                            <div className="flex w-full flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-stone-600">
                                รายการบันทึก ({displayedLogs.length} รายการ)
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-[11px] font-bold">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLogSortMode((prev) =>
                                        prev === 'TIME_DESC' ? 'TIME_ASC' : 'TIME_DESC'
                                      )
                                    }
                                    className={`min-h-9 sm:min-h-8 rounded-md px-2.5 py-1 transition ${
                                      logSortMode !== 'CUSTOM'
                                        ? 'bg-emerald-800 text-white'
                                        : 'text-stone-600 hover:bg-stone-100'
                                    }`}
                                  >
                                    เรียงตามเวลา ↕ ({logSortMode === 'TIME_ASC' ? 'เก่า→ใหม่' : 'ใหม่→เก่า'})
                                  </button>
                                  {isPlotOwnerOrAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => setLogSortMode('CUSTOM')}
                                      className={`min-h-9 sm:min-h-8 rounded-md px-2.5 py-1 transition ${
                                        logSortMode === 'CUSTOM'
                                          ? 'bg-emerald-800 text-white'
                                          : 'text-stone-600 hover:bg-stone-100'
                                      }`}
                                    >
                                      จัดเรียงเอง
                                    </button>
                                  )}
                                </div>
                              {isPlotOwnerOrAdmin && (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  setSelectedLogIds([]);
                                  setDeleteModePlotId(plot.id);
                                }}
                                className="min-h-9 rounded-lg border-rose-200 px-3 text-xs font-bold text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>เลือกลบบันทึก</span>
                              </Button>
                              )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="order-1 space-y-2.5">
                        {displayedLogs.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600">
                            ไม่พบรายการบันทึกในหมวดที่เลือกสำหรับแปลงนี้
                          </div>
                        ) : (
                          displayedLogs.map((log) => {
                            const customLogColor = noteColors[log.id];
                            const logEndDate = logEndDates[log.id];
                            const hasValidEndDate = Boolean(logEndDate && logEndDate > log.date.slice(0, 10));
                            return (
                            <div
                              key={log.id}
                              draggable={isPlotOwnerOrAdmin}
                              onDragStart={(e) => {
                                if (!isPlotOwnerOrAdmin) return;
                                e.stopPropagation();
                                setDraggedLogId(log.id);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', `reorder-log:${log.id}`);
                              }}
                              onDragEnd={() => setDraggedLogId(null)}
                              onDragOver={(e) => {
                                if (isPlotOwnerOrAdmin && draggedLogId && draggedLogId !== log.id) {
                                  e.preventDefault();
                                }
                              }}
                              onDrop={(e) => {
                                if (!isPlotOwnerOrAdmin) return;
                                const raw = e.dataTransfer.getData('text/plain');
                                const srcId = raw.startsWith('reorder-log:')
                                  ? raw.slice('reorder-log:'.length)
                                  : draggedLogId;
                                setDraggedLogId(null);
                                if (srcId && srcId !== log.id && displayedLogs.some((l) => l.id === srcId)) {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setLogSortMode('CUSTOM');
                                  setLogOrderIds((prev) =>
                                    reorderIds(prev, displayedLogs.map((l) => l.id), srcId, log.id)
                                  );
                                }
                              }}
                              style={
                                customLogColor
                                  ? {
                                      borderColor: customLogColor,
                                      borderWidth: '2px',
                                      backgroundColor: `${customLogColor}18`,
                                      boxShadow: `inset 5px 0 0 ${customLogColor}`,
                                    }
                                  : undefined
                              }
                              className={`rounded-xl border p-3.5 transition select-none ${
                                draggedLogId === log.id ? 'opacity-60 ring-2 ring-emerald-500 ' : ''
                              }${
                                customLogColor
                                  ? ''
                                  : log.done
                                  ? 'border-stone-200 bg-white'
                                  : 'border-amber-300/85 bg-amber-50/25'
                              }`}
                            >
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                <div className="flex min-w-0 flex-1 items-start gap-2">
                                  {isPlotOwnerOrAdmin && (
                                    <span
                                      title="ลากเพื่อจัดลำดับบันทึก"
                                      className="inline-flex min-h-9 min-w-8 shrink-0 cursor-grab items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-500 hover:text-emerald-700 active:cursor-grabbing"
                                    >
                                      <GripVertical className="h-4 w-4" />
                                    </span>
                                  )}
                                  {isPlotOwnerOrAdmin && deleteModePlotId === plot.id && (
                                    <label className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-stone-100">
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
                                        className="h-4 w-4 accent-emerald-800"
                                      />
                                    </label>
                                  )}
                                  <button
                                    type="button"
                                    disabled={!isPlotOwnerOrAdmin}
                                    onClick={() => handleToggleLogDone(log.id)}
                                    aria-label={log.done ? 'ยกเลิกสถานะทำเสร็จ' : 'ทำเครื่องหมายรายการเสร็จ'}
                                    aria-pressed={log.done}
                                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg transition hover:bg-stone-100 active:scale-95 disabled:opacity-50"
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
                                        {hasValidEndDate ? `${log.date} → ${logEndDate}` : log.date}
                                      </span>
                                    </div>

                                    <h3
                                      className={`mt-1.5 flex items-center gap-1.5 font-heading text-sm font-bold ${
                                        log.done ? 'text-stone-800' : 'text-stone-950'
                                      }`}
                                    >
                                      {customLogColor && (
                                        <span
                                          className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                                          style={{ backgroundColor: customLogColor }}
                                        />
                                      )}
                                      <span>{log.title}</span>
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

                                <div className="flex shrink-0 items-center gap-2">
                                  {isPlotOwnerOrAdmin && (
                                    <button
                                      type="button"
                                      title="แก้ไขบันทึกนี้"
                                      aria-label={`แก้ไข ${log.title}`}
                                      onClick={() =>
                                        setEditingLog({
                                          id: log.id,
                                          plotId: log.plotId,
                                          title: log.title,
                                          note: log.note || '',
                                          stage: log.stage,
                                          date: log.date.slice(0, 10),
                                          endDate: logEndDates[log.id] || '',
                                          done: log.done,
                                          isPublic: log.isPublic,
                                          color: noteColors[log.id] || '#15803d',
                                        })
                                      }
                                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                                    >
                                      <Pencil className="h-4 w-4 text-emerald-700" />
                                    </button>
                                  )}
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
                                        className="h-11 w-14 object-cover sm:h-14 sm:w-20"
                                      />
                                    </button>
                                  )}
                                  {Boolean(activeActor.memberId) && (
                                    <button
                                      type="button"
                                      title="ส่งแจ้งเตือนรายการนี้"
                                      aria-label={`ส่งแจ้งเตือน ${log.title}`}
                                      onClick={() => {
                                        setAlertSubject(`แจ้งเตือน: ${log.title}`);
                                        setAlertBody(log.note || `${plot.name} • ${log.stage} • ${log.date}`);
                                        setAlertModalOpen(true);
                                      }}
                                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                                    >
                                      <Bell className="h-4 w-4 text-amber-600" />
                                    </button>
                                  )}
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        aria-label={`ตัวเลือกของรายการ ${log.title}`}
                                        className="min-h-11 min-w-11 rounded-lg px-2.5"
                                      >
                                        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-48">
                                      {isPlotOwnerOrAdmin && deleteModePlotId === plot.id && (
                                        <>
                                          <DropdownMenuItem
                                            onClick={() => {
                                              setSharingLog({ log, plotName: plot.name });
                                              setShareRecipientInput('');
                                            }}
                                          >
                                            <Share2 className="h-4 w-4 text-emerald-700" />
                                            <span>แชร์ให้สมาชิก</span>
                                          </DropdownMenuItem>
                                          <DropdownMenuItem onClick={() => handleToggleSingleLogVisibility(log)}>
                                            {log.isPublic ? (
                                              <EyeOff className="h-4 w-4 text-stone-600" />
                                            ) : (
                                              <Eye className="h-4 w-4 text-emerald-700" />
                                            )}
                                            <span>{log.isPublic ? 'ซ่อนเป็นส่วนตัว' : 'เปิดเผย'}</span>
                                          </DropdownMenuItem>
                                        </>
                                      )}
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setReportingLog({ log, plotName: plot.name });
                                          setLogReportDetail('');
                                        }}
                                      >
                                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                                        <span>รายงานปัญหา</span>
                                      </DropdownMenuItem>
                                      {isPlotOwnerOrAdmin && deleteModePlotId === plot.id && (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem
                                            onClick={() => setConfirmDeleteLog({ id: log.id, title: log.title })}
                                            className="text-rose-700 focus:bg-rose-50 focus:text-rose-800"
                                          >
                                            <Trash2 className="h-4 w-4" />
                                            <span>ลบรายการ</span>
                                          </DropdownMenuItem>
                                        </>
                                      )}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </div>
                              {/* โน้ตย่อยใต้บันทึก (ต่อยอดจากบันทึกได้ตามสิทธิ์ 3 ระดับ) */}
                              {(() => {
                                const allSubNotes = logSubNotes[log.id] ?? [];
                                const visibleSubNotes = allSubNotes.filter((sn) => {
                                  if (sn.visibilityMode === 'PUBLIC') return true;
                                  if (sn.visibilityMode === 'GROUP_ONLY') return Boolean(activeActor.memberId);
                                  return (
                                    activeActor.role === 'ADMIN' ||
                                    sn.authorId === activeActor.memberId ||
                                    isPlotOwnerOrAdmin
                                  );
                                });
                                const isFormOpen = openSubNoteFormLogId === log.id;
                                return (
                                  <div className="mt-2 border-t border-stone-200/70 pt-2 space-y-1.5">
                                    {sortByOrderIds(visibleSubNotes, subNoteOrderIds).map((sn) => {
                                      const canDeleteSn =
                                        activeActor.role === 'ADMIN' ||
                                        sn.authorId === activeActor.memberId ||
                                        isPlotOwnerOrAdmin;
                                      const visMeta =
                                        sn.visibilityMode === 'PRIVATE'
                                          ? '🔒 ส่วนตัว'
                                          : sn.visibilityMode === 'GROUP_ONLY'
                                          ? '👥 เฉพาะกลุ่ม'
                                          : '🌐 สาธารณะ';
                                      return (
                                        <div
                                          key={sn.id}
                                          draggable={canDeleteSn}
                                          onDragStart={(e) => {
                                            if (!canDeleteSn) return;
                                            e.stopPropagation();
                                            setDraggedSubNoteId(sn.id);
                                            e.dataTransfer.effectAllowed = 'move';
                                            e.dataTransfer.setData('text/plain', `reorder-subnote:${sn.id}`);
                                          }}
                                          onDragEnd={() => setDraggedSubNoteId(null)}
                                          onDragOver={(e) => {
                                            if (canDeleteSn && draggedSubNoteId && draggedSubNoteId !== sn.id) {
                                              e.preventDefault();
                                            }
                                          }}
                                          onDrop={(e) => {
                                            if (!canDeleteSn) return;
                                            const raw = e.dataTransfer.getData('text/plain');
                                            const srcId = raw.startsWith('reorder-subnote:')
                                              ? raw.slice('reorder-subnote:'.length)
                                              : draggedSubNoteId;
                                            setDraggedSubNoteId(null);
                                            if (srcId && srcId !== sn.id && visibleSubNotes.some((s) => s.id === srcId)) {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              setSubNoteOrderIds((prev) =>
                                                reorderIds(prev, visibleSubNotes.map((s) => s.id), srcId, sn.id)
                                              );
                                            }
                                          }}
                                          className={`flex items-start justify-between gap-2 rounded-lg border border-stone-200/80 bg-stone-50/70 px-2.5 py-1.5 text-[11px] ${
                                            canDeleteSn ? 'cursor-grab active:cursor-grabbing' : ''
                                          }`}
                                        >
                                          <div className="min-w-0 flex-1 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-stone-600">
                                              <span>{sn.authorName}</span>
                                              <span>•</span>
                                              <span>{visMeta}</span>
                                              <span>•</span>
                                              <span>{formatThaiDateTime(sn.createdAt)}</span>
                                            </div>
                                            <p className="text-xs text-stone-800 whitespace-pre-wrap">{sn.content}</p>
                                          </div>
                                          {canDeleteSn && (
                                            <button
                                              type="button"
                                              aria-label="ลบโน้ตใต้บันทึก"
                                              onClick={() => {
                                                setLogSubNotes((prev) => ({
                                                  ...prev,
                                                  [log.id]: (prev[log.id] ?? []).filter((item) => item.id !== sn.id),
                                                }));
                                                void apiClient.deleteLogSubNote(sn.id, activeActor);
                                              }}
                                              className="shrink-0 rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-700"
                                            >
                                              <X className="h-3 w-3" />
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })}
                                    {Boolean(activeActor.memberId) && (
                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenSubNoteFormLogId(isFormOpen ? null : log.id);
                                            setSubNoteText('');
                                            setSubNoteVisibility('GROUP_ONLY');
                                          }}
                                          className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                                        >
                                          <StickyNote className="h-3 w-3 text-emerald-700" />
                                          <span>{isFormOpen ? 'ปิดฟอร์มโน้ต' : '+ โน้ตใต้บันทึก'}</span>
                                        </button>
                                      </div>
                                    )}
                                    {isFormOpen && (
                                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-2 space-y-2">
                                        <Input
                                          value={subNoteText}
                                          onChange={(e) => setSubNoteText(e.target.value)}
                                          placeholder="เพิ่มโน้ตต่อท้ายบันทึกนี้..."
                                          className="h-8 text-xs"
                                        />
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <select
                                            value={subNoteVisibility}
                                            onChange={(e) =>
                                              setSubNoteVisibility(
                                                e.target.value as 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'
                                              )
                                            }
                                            aria-label="สิทธิ์การดูโน้ตใต้บันทึก"
                                            className="h-8 rounded-md border border-stone-300 bg-white px-2 text-[11px] font-bold text-stone-800"
                                          >
                                            <option value="PRIVATE">🔒 ส่วนตัว (เฉพาะฉัน/เจ้าของแปลง)</option>
                                            <option value="GROUP_ONLY">👥 เฉพาะกลุ่มสมาชิก</option>
                                            <option value="PUBLIC">🌐 สาธารณะ (ทุกคน)</option>
                                          </select>
                                          <Button
                                            type="button"
                                            size="sm"
                                            disabled={!subNoteText.trim()}
                                            onClick={async () => {
                                              if (!subNoteText.trim()) return;
                                              const content = subNoteText.trim();
                                              const res = await apiClient.createLogSubNote(
                                                log.id,
                                                { content, visibilityMode: subNoteVisibility },
                                                activeActor
                                              );
                                              const entry: LogSubNote =
                                                res.ok && res.data
                                                  ? res.data
                                                  : {
                                                      id: `sn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                                      logId: log.id,
                                                      authorId: activeActor.memberId || 'guest',
                                                      authorName: activeActor.name || 'สมาชิก',
                                                      content,
                                                      visibilityMode: subNoteVisibility,
                                                      createdAt: new Date().toISOString(),
                                                    };
                                              setLogSubNotes((prev) => ({
                                                ...prev,
                                                [log.id]: [...(prev[log.id] ?? []), entry],
                                              }));
                                              setSubNoteText('');
                                              setOpenSubNoteFormLogId(null);
                                              setStatusBanner('เพิ่มโน้ตใต้บันทึกเรียบร้อยแล้ว');
                                            }}
                                            className="h-8 px-3 text-[11px]"
                                          >
                                            บันทึกโน้ต
                                          </Button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
                </motion.div>
              );
            })}
            </div>
          </div>

          {/* ฝั่งขวา: แสดงเฉพาะเมื่อมีคำขอแชร์เข้ามา หรือให้ดูคำอธิบายสิทธิ์แบบกะทัดรัดด้านล่าง */}
          <aside className={incomingShareRequests.length > 0 ? 'space-y-4 lg:col-span-4 xl:col-span-3' : 'pt-1'}>
            {Boolean(activeActor.memberId) && incomingShareRequests.length > 0 && (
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
                <div className="space-y-2.5">
                    {incomingShareRequests.map((req) => {
                      const isCopyMode = req.shareMode === 'COPY_TO_USE';
                      const manageablePlots = plots.filter((p) => !p.archived && canManagePlot(activeActor, p));
                      const chosenTargetPlotId =
                        shareTargetPlotByRequest[req.id] || manageablePlots[0]?.id || '';
                      return (
                      <div
                        key={req.id}
                        className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                          req.status === 'PENDING'
                            ? 'border-amber-300 bg-amber-50/60'
                            : 'border-emerald-200 bg-emerald-50/40'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <span className="font-bold text-stone-950">{req.title}</span>
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${
                                isCopyMode
                                  ? 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                                  : 'border-sky-300 bg-sky-100 text-sky-900 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200'
                              }`}
                            >
                              {isCopyMode ? 'นำไปใช้ต่อ' : 'ให้ดูอย่างเดียว'}
                            </span>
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
                        </div>
                        <div className="text-stone-700">
                          จาก <strong>{req.senderName}</strong> · แปลง {req.plotName} ({req.stage})
                          {req.createdAt && (
                            <span className="block text-[11px] text-stone-500">
                              ส่งมาเมื่อ: {formatThaiDateTime(req.createdAt)}
                            </span>
                          )}
                        </div>
                        {req.status === 'ACCEPTED' ? (
                          <div className="rounded-lg border border-stone-200 bg-white p-2 text-stone-800 space-y-1">
                            <p className="leading-relaxed">{req.note}</p>
                            <div className="text-[11px] text-stone-500">
                              วันที่บันทึก: {req.date} · สถานะ: {req.done ? 'ทำเสร็จแล้ว' : 'ยังไม่เสร็จ'}
                            </div>
                            {isCopyMode && req.copiedLogId && (
                              <div className="text-[11px] font-semibold text-emerald-800">
                                คัดลอกเข้าแปลงของคุณแล้ว (แก้ไข/ติ๊กทำต่อได้อิสระ)
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-2 pt-1">
                            {isCopyMode && (
                              <div>
                                <label className="mb-1 block text-[11px] font-bold text-stone-700">
                                  เลือกแปลงที่จะคัดลอกบันทึกไปใช้:
                                </label>
                                {manageablePlots.length > 0 ? (
                                  <select
                                    value={chosenTargetPlotId}
                                    onChange={(e) =>
                                      setShareTargetPlotByRequest((prev) => ({
                                        ...prev,
                                        [req.id]: e.target.value,
                                      }))
                                    }
                                    className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900"
                                  >
                                    {manageablePlots.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {p.name}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <div className="rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] text-rose-800">
                                    ยังไม่มีแปลงนาของคุณ กรุณาสร้างแปลงนาก่อนกดรับ
                                  </div>
                                )}
                              </div>
                            )}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={respondingShareId === req.id || (isCopyMode && manageablePlots.length === 0)}
                                onClick={() => void onRespondToShareRequest(req, 'ACCEPTED')}
                                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>
                                  {respondingShareId === req.id
                                    ? 'กำลังบันทึก...'
                                    : isCopyMode
                                    ? 'รับและคัดลอกเข้าแปลง'
                                    : 'ยืนยันรับเพื่อดู'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={respondingShareId === req.id}
                                onClick={() => void onRespondToShareRequest(req, 'REJECTED')}
                                className="inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-bold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                              >
                                ปฏิเสธ
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                      );
                    })}
                  </div>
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
              <div className="space-y-1.5">
                <div className="font-bold text-stone-800">เลือกรูปแบบการแชร์:</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={shareMode === 'VIEW_ONLY'}
                    onClick={() => setShareMode('VIEW_ONLY')}
                    className={`rounded-lg border-2 p-2.5 text-left transition ${
                      shareMode === 'VIEW_ONLY'
                        ? 'border-sky-600 bg-sky-50 text-sky-950 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-100'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900/50 dark:text-stone-300 dark:hover:bg-stone-800'
                    }`}
                  >
                    <div className="text-xs font-bold">แชร์แบบให้ดูอย่างเดียว</div>
                    <div className="mt-0.5 text-xs leading-snug text-stone-600 dark:text-stone-400">
                      ผู้รับเปิดอ่านได้อย่างเดียว ไม่เพิ่มเข้าแปลงของเขา
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-pressed={shareMode === 'COPY_TO_USE'}
                    onClick={() => setShareMode('COPY_TO_USE')}
                    className={`rounded-lg border-2 p-2.5 text-left transition ${
                      shareMode === 'COPY_TO_USE'
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900/50 dark:text-stone-300 dark:hover:bg-stone-800'
                    }`}
                  >
                    <div className="text-xs font-bold">แชร์แบบให้นำไปใช้ต่อ</div>
                    <div className="mt-0.5 text-xs leading-snug text-stone-600 dark:text-stone-400">
                      ผู้รับคัดลอกเข้าแปลงของตัวเอง แก้ไข/ทำต่อได้อิสระ
                    </div>
                  </button>
                </div>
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
        const sourceCustomFolder = noteFolders.find((f) => f.id === linkingPlotId);
        if (!sourcePlot && !sourceCustomFolder) return null;
        const sourceId = sourcePlot ? sourcePlot.id : sourceCustomFolder!.id;
        const sourceName = sourcePlot ? sourcePlot.name : sourceCustomFolder!.name;
        const ownerMemberId = sourcePlot ? sourcePlot.memberId : sourceCustomFolder!.ownerMemberId;
        const linkedIds = linkedPlotIdsByPlotId[sourceId] ?? [];
        const isLeaderOrAdmin = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role);
        const otherPlots = plots
          .filter(
            (p) =>
              p.id !== sourceId &&
              !p.archived &&
              (isLeaderOrAdmin ||
                (Boolean(activeActor.memberId) && p.memberId === activeActor.memberId) ||
                p.memberId === ownerMemberId)
          )
          .sort((a, b) => {
            const aOwn = Boolean(activeActor.memberId) && a.memberId === activeActor.memberId ? 0 : 1;
            const bOwn = Boolean(activeActor.memberId) && b.memberId === activeActor.memberId ? 0 : 1;
            return aOwn - bOwn;
          });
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
                      แนบแปลงนาเข้ากับแฟ้มนี้
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      แฟ้ม: {sourceName} (เลือกแนบได้หลายแปลง)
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
                <div className="py-4 text-center space-y-2.5">
                  <p className="text-xs text-stone-600">
                    ยังไม่มีแปลงนาอื่นให้แนบเข้าแฟ้มนี้ (ตรวจสอบว่าได้เข้าสู่ระบบสมาชิกที่มีแปลงนาแล้ว)
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setLinkingPlotId(null);
                      setIsCreateFolderOpen(true);
                    }}
                  >
                    <FolderPlus className="mr-1.5 h-3.5 w-3.5" />
                    <span>สร้างแฟ้มอิสระใหม่</span>
                  </Button>
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {otherPlots.map((candidate) => {
                    const isLinked = linkedIds.includes(candidate.id);
                    const isOwnPlot = Boolean(activeActor.memberId) && candidate.memberId === activeActor.memberId;
                    return (
                      <div
                        key={candidate.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-bold text-stone-950">
                            <span className="truncate">{candidate.name}</span>
                            {isOwnPlot && (
                              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                แปลงของคุณ
                              </span>
                            )}
                          </div>
                          <div className="text-stone-600 truncate">
                            {candidate.ownerName} • {candidate.rai} ไร่ {candidate.ngan} งาน {candidate.wah} ตร.ว.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleLinkPlots(sourceId, candidate.id)}
                          className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 font-bold ${
                            isLinked
                              ? 'border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                              : 'bg-sky-700 text-white hover:bg-sky-800'
                          }`}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span>{isLinked ? 'ยกเลิกแนบ' : 'แนบเข้าแฟ้ม'}</span>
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
      {mapChoiceTarget && (() => {
        const allTargets = mapChoiceTarget.primary
          ? [mapChoiceTarget.primary, ...mapChoiceTarget.linked]
          : mapChoiceTarget.linked;
        return (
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
                    เลือกแปลงที่จะดูบนแผนที่ GIS & GPS
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    {mapChoiceTarget.folderName ? `แฟ้ม ${mapChoiceTarget.folderName} · ` : ''}
                    มีแปลงที่แนบอยู่ {allTargets.length} แปลง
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
              {allTargets.map((targetPlot, idx) => (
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
                      {mapChoiceTarget.primary && idx === 0 && (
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
        );
      })()}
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
      <UnifiedChecklistCreateModal
        open={unifiedCreateOpen}
        initialKind={unifiedCreateKind}
        lockedFolderId={unifiedCreateLockedFolderId}
        lockedFolderLabel={unifiedCreateLockedLabel}
        onClose={() => setUnifiedCreateOpen(false)}
        activeActor={activeActor}
        plots={plots}
        noteFolders={noteFolders}
        activityLogs={activityLogs}
        quickNotes={quickNotes}
        onCreateLog={async (payload) => {
          await handleAddActivityLog(payload);
          setStatusBanner(`เพิ่มบันทึก "${payload.title}" เรียบร้อยแล้ว`);
        }}
        onCreateFolder={async ({ name, description, visibilityMode, linkedPlotIds }) => {
          if (!activeActor.memberId) {
            setStatusBanner('กรุณาสลับบัญชีเข้าสู่ระบบด้านบนก่อนสร้างแฟ้ม');
            return false;
          }
          const res = await apiClient.createNoteFolder(
            { name, description, visibilityMode },
            activeActor
          );
          if (res.ok && res.data) {
            const created = res.data;
            setNoteFolders((prev) => [created, ...prev]);
            setOpenFolderPlots((prev) => ({ ...prev, [created.id]: true }));
            if (linkedPlotIds.length > 0) {
              setLinkedPlotIdsByPlotId((prev) => {
                const next = { ...prev, [created.id]: [...linkedPlotIds] };
                try {
                  window.localStorage.setItem('thunglom_linked_folders_v1', JSON.stringify(next));
                } catch {
                  // ignore
                }
                return next;
              });
            }
            setStatusBanner(`สร้างแฟ้ม "${created.name}" เรียบร้อยแล้ว`);
            return true;
          }
          setStatusBanner(res.errorMessage || 'ไม่สามารถสร้างแฟ้มได้');
          return false;
        }}
        onCreateNote={async ({ folderId, title, note, visibilityMode, color, photoUrl, reminder }) => {
          const res = await apiClient.createQuickNote(
            { folderId, title, note, visibilityMode },
            activeActor
          );
          if (res.ok && res.data) {
            const createdNote = res.data;
            setQuickNotes((prev) => [createdNote, ...prev]);
            if (color) handleChangeNoteColor(createdNote.id, color);
            if (photoUrl) {
              setNotePhotos((prev) => {
                const next = { ...prev, [createdNote.id]: photoUrl };
                try {
                  window.localStorage.setItem('thunglom_note_photos_v1', JSON.stringify(next));
                } catch {
                  // ignore
                }
                return next;
              });
            }
            if (reminder?.enabled) {
              const newScheduled: ScheduledAlert = {
                id:
                  typeof crypto !== 'undefined' && crypto.randomUUID
                    ? crypto.randomUUID()
                    : `sched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                mode: 'ONCE',
                time: reminder.time || '08:00',
                windowStart: reminder.time || '08:00',
                windowEnd: '17:00',
                intervalMins: 30,
                subject: createdNote.title,
                body: note.trim(),
                withEmail: false,
                dateMode: 'SINGLE_DATE',
                date: reminder.date || new Date().toISOString().slice(0, 10),
                repeatDaily: false,
                enabled: true,
                createdAt: new Date().toISOString(),
              };
              setScheduledAlerts((prev) => [newScheduled, ...prev]);
            }
            setStatusBanner(`บันทึกโน้ต "${createdNote.title}" เรียบร้อยแล้ว`);
            return true;
          }
          setStatusBanner(res.errorMessage || 'ไม่สามารถบันทึกโน้ตได้');
          return false;
        }}
        onAttachPhotoToLog={async (logId, photoUrl) => {
          await handleUpdateActivityLog(logId, { photoUrl });
          setStatusBanner('แปะรูปภาพเข้าบันทึกแปลงนาแล้ว');
        }}
        onAttachPhotoToNote={(noteId, photoUrl) => {
          setNotePhotos((prev) => {
            const next = { ...prev, [noteId]: photoUrl };
            try {
              window.localStorage.setItem('thunglom_note_photos_v1', JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
          setStatusBanner('แปะรูปภาพเข้าโน้ตด่วนแล้ว');
        }}
      />

      {/* Modal: สร้างแฟ้มใหม่ (อิสระ + สิทธิ์ 3 ระดับ + แนบแปลงได้ทันที) */}
      {isCreateFolderOpen && (() => {
        const isLeaderOrAdmin = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role);
        const attachablePlots = plots
          .filter(
            (p) =>
              !p.archived &&
              (isLeaderOrAdmin || (Boolean(activeActor.memberId) && p.memberId === activeActor.memberId))
          )
          .sort((a, b) => {
            const aOwn = Boolean(activeActor.memberId) && a.memberId === activeActor.memberId ? 0 : 1;
            const bOwn = Boolean(activeActor.memberId) && b.memberId === activeActor.memberId ? 0 : 1;
            return aOwn - bOwn;
          });
        return (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <h3 className="font-heading text-base font-bold text-stone-950 flex items-center gap-2">
                  <FolderPlus className="h-4 w-4 text-emerald-800" />
                  <span>สร้างแฟ้มบันทึกใหม่</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setNewFolderError(null);
                    setIsCreateFolderOpen(false);
                  }}
                  className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={(e) => void handleCreateCustomFolder(e)} className="space-y-3 text-xs">
                {newFolderError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                    {newFolderError}
                  </div>
                )}
                <div>
                  <FieldLabel>ชื่อแฟ้ม *</FieldLabel>
                  <Input
                    required
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="เช่น บัญชีปุ๋ย-ยา ปี 2569 / แผนเก็บเกี่ยว"
                  />
                </div>
                <div>
                  <FieldLabel>คำอธิบายสั้นๆ</FieldLabel>
                  <Input
                    value={newFolderDesc}
                    onChange={(e) => setNewFolderDesc(e.target.value)}
                    placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)"
                  />
                </div>
                <div>
                  <FieldLabel>ระดับสิทธิ์การมองเห็น (3 ระดับ)</FieldLabel>
                  <select
                    value={newFolderVisibility}
                    onChange={(e) => setNewFolderVisibility(e.target.value as CanonicalVisibilityMode)}
                    className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 font-semibold text-stone-900"
                  >
                    <option value="PRIVATE">{HISTORY_VISIBILITY_META.PRIVATE.shortLabel} — เห็นเฉพาะตนเอง</option>
                    <option value="GROUP_ONLY">{HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel} — เห็นเฉพาะกลุ่ม</option>
                    <option value="PUBLIC">{HISTORY_VISIBILITY_META.PUBLIC.shortLabel} — สาธารณะ</option>
                  </select>
                </div>
                {attachablePlots.length > 0 && (
                  <div>
                    <FieldLabel>แนบแปลงนาเข้าแฟ้มนี้ (เลือกได้หลายแปลง)</FieldLabel>
                    <div className="max-h-36 overflow-y-auto space-y-1.5 rounded-lg border border-stone-200 bg-stone-50 p-2">
                      {attachablePlots.map((p) => {
                        const checked = newFolderSelectedPlotIds.includes(p.id);
                        const isOwn = Boolean(activeActor.memberId) && p.memberId === activeActor.memberId;
                        return (
                          <label
                            key={p.id}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 hover:bg-white"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setNewFolderSelectedPlotIds((prev) =>
                                    prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                                  )
                                }
                                className="h-4 w-4 rounded border-stone-300 text-emerald-700"
                              />
                              <span className="truncate font-semibold text-stone-900">{p.name}</span>
                            </span>
                            {isOwn && (
                              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                ของคุณ
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setNewFolderError(null);
                      setIsCreateFolderOpen(false);
                    }}
                  >
                    ยกเลิก
                  </Button>
                  <Button type="submit" disabled={isCreatingFolder}>
                    {isCreatingFolder ? 'กำลังสร้าง...' : 'สร้างแฟ้ม'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Modal: ตั้งเวลาแจ้งเตือนบนหน้าจอ */}
      {alertModalOpen && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
              <h3 className="font-heading text-base font-bold text-stone-950 flex items-center gap-2">
                <Bell className="h-4 w-4 text-emerald-800" />
                <span>ตั้งเวลาแจ้งเตือนบนหน้าจอ</span>
              </h3>
              <button
                type="button"
                onClick={() => setAlertModalOpen(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSendAlertSubmit(e, false)} className="space-y-3 text-xs">
              {(() => {
                const myAlertNotes = quickNotes.filter(
                  (n) => Boolean(activeActor.memberId) && n.ownerMemberId === activeActor.memberId
                );
                const myAlertLogs = activityLogs.filter((l) => {
                  if (!activeActor.memberId) return false;
                  const plot = plots.find((p) => p.id === l.plotId);
                  return plot?.memberId === activeActor.memberId;
                });
                const syncAlertFromSelection = (nextNoteIds: string[], nextLogIds: string[]) => {
                  const pickedNotes = myAlertNotes.filter((n) => nextNoteIds.includes(n.id));
                  const pickedLogs = myAlertLogs.filter((l) => nextLogIds.includes(l.id));
                  const total = pickedNotes.length + pickedLogs.length;
                  setAlertSourceId(pickedNotes[0]?.id || pickedLogs[0]?.id || '');
                  if (total === 0) return;
                  if (total === 1) {
                    if (pickedNotes.length === 1) {
                      const n = pickedNotes[0];
                      setAlertSubject(`แจ้งเตือน: ${n.title}`);
                      setAlertBody(n.note || '');
                    } else {
                      const l = pickedLogs[0];
                      const plot = plots.find((p) => p.id === l.plotId);
                      setAlertSubject(`แจ้งเตือน: ${l.title}`);
                      setAlertBody(
                        `${plot ? `${plot.name} • ` : ''}${l.stage}${l.note ? ` — ${l.note}` : ''}`
                      );
                    }
                    return;
                  }
                  setAlertSubject(`แจ้งเตือนงานของฉัน (${total} รายการ)`);
                  const lines = [
                    ...pickedNotes.map((n) => `• [โน้ต] ${n.title}${n.note ? ` — ${n.note}` : ''}`),
                    ...pickedLogs.map((l) => {
                      const plot = plots.find((p) => p.id === l.plotId);
                      return `• [บันทึก] ${plot ? `[${plot.name}] ` : ''}${l.title} (${l.date.slice(0, 10)})`;
                    }),
                  ];
                  setAlertBody(lines.join('\n'));
                };
                const myOwnPlots = plots.filter(
                  (p) => Boolean(activeActor.memberId) && p.memberId === activeActor.memberId && !p.archived
                );
                const myOwnCustomFolders = noteFolders.filter(
                  (f) => Boolean(activeActor.memberId) && f.ownerMemberId === activeActor.memberId
                );
                const filteredAlertNotes =
                  alertFilterFolderId === 'ALL'
                    ? myAlertNotes
                    : alertFilterFolderId === 'UNFILED'
                    ? myAlertNotes.filter((n) => !n.folderId)
                    : myAlertNotes.filter((n) => n.folderId === alertFilterFolderId);
                const filteredAlertLogs =
                  alertFilterFolderId === 'ALL'
                    ? myAlertLogs
                    : myAlertLogs.filter((l) => l.plotId === alertFilterFolderId);
                const totalPicked = selectedAlertNoteIds.length + selectedAlertLogIds.length;
                return (
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel>เลือกเรื่องที่จะแจ้งเตือน (เฉพาะของคุณ)</FieldLabel>
                  {totalPicked > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAlertNoteIds([]);
                        setSelectedAlertLogIds([]);
                        setAlertSourceId('');
                      }}
                      className="text-[11px] font-bold text-rose-700 hover:underline"
                    >
                      ล้างที่เลือก ({totalPicked})
                    </button>
                  )}
                </div>
                {(myOwnPlots.length > 0 || myOwnCustomFolders.length > 0) && alertSourceKind !== 'CUSTOM' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={alertFilterFolderId}
                      aria-label="กรองตามแฟ้มหรือแปลงของฉัน"
                      onChange={(e) => setAlertFilterFolderId(e.target.value)}
                      className="h-8 min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-semibold text-stone-800"
                    >
                      <option value="ALL">ทุกแฟ้ม/แปลงของฉัน</option>
                      {myOwnPlots.map((p) => (
                        <option key={p.id} value={p.id}>
                          แฟ้มแปลง: {p.name}
                        </option>
                      ))}
                      {myOwnCustomFolders.map((f) => (
                        <option key={f.id} value={f.id}>
                          แฟ้มสร้างเอง: {f.name}
                        </option>
                      ))}
                      <option value="UNFILED">โน้ตนอกแฟ้ม</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const addNoteIds = filteredAlertNotes.map((n) => n.id);
                        const addLogIds = filteredAlertLogs.map((l) => l.id);
                        const nextNotes = Array.from(new Set([...selectedAlertNoteIds, ...addNoteIds]));
                        const nextLogs = Array.from(new Set([...selectedAlertLogIds, ...addLogIds]));
                        setSelectedAlertNoteIds(nextNotes);
                        setSelectedAlertLogIds(nextLogs);
                        syncAlertFromSelection(nextNotes, nextLogs);
                      }}
                      className="h-8 shrink-0 rounded-lg border border-emerald-700/40 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      เลือกทั้งหมดในแฟ้มนี้
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-stone-200/70 p-1">
                  {(
                    [
                      ['CUSTOM', 'กำหนดเอง'],
                      ['NOTE', `โน้ตของฉัน (${filteredAlertNotes.length})`],
                      ['LOG', `บันทึกของฉัน (${filteredAlertLogs.length})`],
                    ] as const
                  ).map(([kind, label]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setAlertSourceKind(kind)}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                        alertSourceKind === kind
                          ? 'bg-white text-emerald-900 shadow-xs'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {alertSourceKind === 'NOTE' && (
                  <div className="max-h-36 overflow-y-auto space-y-1 rounded-lg border border-stone-200 bg-white p-1.5">
                    {filteredAlertNotes.length === 0 ? (
                      <p className="px-2 py-1.5 text-[11px] text-stone-500">
                        ยังไม่มีโน้ตในแฟ้ม/บัญชีนี้ (กด &ldquo;+ จดบันทึกใหม่&rdquo; เพื่อสร้าง)
                      </p>
                    ) : (
                      filteredAlertNotes.map((n) => {
                        const checked = selectedAlertNoteIds.includes(n.id);
                        return (
                          <label
                            key={n.id}
                            className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1 hover:bg-stone-50"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? selectedAlertNoteIds.filter((id) => id !== n.id)
                                  : [...selectedAlertNoteIds, n.id];
                                setSelectedAlertNoteIds(next);
                                syncAlertFromSelection(next, selectedAlertLogIds);
                              }}
                              className="mt-0.5 h-3.5 w-3.5 accent-emerald-700"
                            />
                            <span className="min-w-0 flex-1 text-[11px] font-semibold text-stone-800 truncate">
                              {n.title}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
                {alertSourceKind === 'LOG' && (
                  <div className="max-h-36 overflow-y-auto space-y-1 rounded-lg border border-stone-200 bg-white p-1.5">
                    {filteredAlertLogs.length === 0 ? (
                      <p className="px-2 py-1.5 text-[11px] text-stone-500">
                        ยังไม่มีบันทึกในแปลง/บัญชีนี้
                      </p>
                    ) : (
                      filteredAlertLogs.map((l) => {
                        const plot = plots.find((p) => p.id === l.plotId);
                        const checked = selectedAlertLogIds.includes(l.id);
                        return (
                          <label
                            key={l.id}
                            className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1 hover:bg-stone-50"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? selectedAlertLogIds.filter((id) => id !== l.id)
                                  : [...selectedAlertLogIds, l.id];
                                setSelectedAlertLogIds(next);
                                syncAlertFromSelection(selectedAlertNoteIds, next);
                              }}
                              className="mt-0.5 h-3.5 w-3.5 accent-emerald-700"
                            />
                            <span className="min-w-0 flex-1 text-[11px] text-stone-800">
                              <span className="font-semibold">{l.title}</span>{' '}
                              <span className="text-stone-500">
                                {plot ? `(${plot.name} • ` : '('}
                                {l.date.slice(0, 10)})
                              </span>
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
                {totalPicked > 0 && (
                  <p className="text-[11px] font-semibold text-emerald-800">
                    เลือกแล้ว {totalPicked} รายการ (โน้ต {selectedAlertNoteIds.length} • บันทึก {selectedAlertLogIds.length})
                  </p>
                )}
              </div>
                );
              })()}
              <div>
                <FieldLabel>รูปแบบการส่ง</FieldLabel>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-stone-100 p-1">
                  <button
                    type="button"
                    onClick={() => setAlertScheduleMode('NOW')}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                      alertScheduleMode === 'NOW'
                        ? 'bg-white text-emerald-900 shadow-sm'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    ส่งทันที
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertScheduleMode('ONCE')}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                      alertScheduleMode === 'ONCE'
                        ? 'bg-white text-emerald-900 shadow-sm'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    ตั้งเวลาเดี่ยว
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertScheduleMode('WINDOW')}
                    className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                      alertScheduleMode === 'WINDOW'
                        ? 'bg-white text-emerald-900 shadow-sm'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    ช่วงเวลา (เช่น 14:00–16:00)
                  </button>
                </div>
              </div>

              {alertScheduleMode === 'ONCE' && (
                <TimeWheelPicker
                  label="เวลาที่ต้องการแจ้งเตือน (24 ชม.)"
                  value={alertTime}
                  onChange={setAlertTime}
                />
              )}

              {alertScheduleMode === 'WINDOW' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <TimeWheelPicker
                      label="เวลาเริ่มต้น"
                      value={alertWindowStart}
                      onChange={setAlertWindowStart}
                    />
                    <TimeWheelPicker
                      label="เวลาสิ้นสุด"
                      value={alertWindowEnd}
                      onChange={setAlertWindowEnd}
                    />
                  </div>
                  <div>
                    <FieldLabel>ความถี่ในการแจ้งเตือน</FieldLabel>
                    <select
                      value={alertIntervalMins}
                      onChange={(e) => setAlertIntervalMins(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
                    >
                      <option value={15}>ทุก 15 นาที</option>
                      <option value={30}>ทุก 30 นาที</option>
                      <option value={60}>ทุก 1 ชม.</option>
                    </select>
                  </div>
                </div>
              )}

              {alertScheduleMode !== 'NOW' && (
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2">
                  <FieldLabel>วันที่ต้องการแจ้งเตือน</FieldLabel>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-stone-200/70 p-1">
                    {(
                      [
                        ['EVERY_DAY', 'ทุกวัน'],
                        ['SINGLE_DATE', 'ระบุวันที่'],
                        ['DATE_RANGE', 'ช่วงวันที่ (6–8)'],
                      ] as const
                    ).map(([modeKey, modeLabel]) => (
                      <button
                        key={modeKey}
                        type="button"
                        onClick={() => setAlertDateMode(modeKey)}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                          alertDateMode === modeKey
                            ? 'bg-white text-emerald-900 shadow-xs'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        {modeLabel}
                      </button>
                    ))}
                  </div>
                  {alertDateMode === 'SINGLE_DATE' && (
                    <div>
                      <FieldLabel>เลือกวันที่</FieldLabel>
                      <input
                        type="date"
                        value={alertDate}
                        onChange={(e) => setAlertDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                  )}
                  {alertDateMode === 'DATE_RANGE' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <FieldLabel>ตั้งแต่วันที่</FieldLabel>
                        <input
                          type="date"
                          value={alertDateStart}
                          onChange={(e) => setAlertDateStart(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <FieldLabel>ถึงวันที่</FieldLabel>
                        <input
                          type="date"
                          value={alertDateEnd}
                          onChange={(e) => setAlertDateEnd(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <FieldLabel>หัวข้อแจ้งเตือน *</FieldLabel>
                <Input
                  required
                  value={alertSubject}
                  onChange={(e) => setAlertSubject(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel>ข้อความแจ้งเตือน</FieldLabel>
                <Textarea
                  rows={3}
                  value={alertBody}
                  onChange={(e) => setAlertBody(e.target.value)}
                  placeholder="เช่น พรุ่งนี้ถึงกำหนดใส่ปุ๋ยแปลงทุ่งล้อมใต้..."
                />
              </div>
              <div>
                <FieldLabel>ส่งออกนอกเว็บผ่าน Webhook (ไม่บังคับ — Discord / n8n / LINE Gateway)</FieldLabel>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    type="url"
                    value={alertWebhookUrl}
                    onChange={(e) => setAlertWebhookUrl(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!alertWebhookUrl.trim()}
                    onClick={async () => {
                      const res = await apiClient.dispatchWebhookAlert(
                        {
                          webhookUrl: alertWebhookUrl.trim(),
                          subject: alertSubject || 'ทดสอบ Webhook ทุ่งล้อม ม.9',
                          body: alertBody || 'ทดสอบเชื่อมต่อแจ้งเตือนออกนอกเว็บสำเร็จ',
                        },
                        activeActor
                      );
                      setStatusBanner(
                        res.ok && res.data?.detail
                          ? res.data.detail
                          : res.errorMessage || 'ไม่สามารถส่ง Webhook ได้'
                      );
                    }}
                    className="h-8 shrink-0 px-2.5 text-[11px]"
                  >
                    ส่งทดสอบ
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    playReminderChime();
                    setActiveReminderToast({
                      subject: alertSubject || 'ทดสอบแจ้งเตือนงานทำนา',
                      body: alertBody || 'เสียงและหน้าต่างแจ้งเตือนทำงานปกติแล้ว',
                      timeLabel: 'ทดสอบทันที',
                    });
                    void triggerDeviceNotification(
                      alertSubject || 'ทดสอบแจ้งเตือนงานทำนา',
                      alertBody || 'เสียงและหน้าต่างแจ้งเตือนทำงานปกติแล้ว'
                    );
                  }}
                  className="text-xs"
                >
                  ทดสอบเสียง/เด้ง
                </Button>
                <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setAlertModalOpen(false)}>
                  ปิด
                </Button>
                <Button type="submit" disabled={isSendingAlert}>
                  <Bell className="h-3.5 w-3.5 mr-1" />
                  <span>{alertScheduleMode === 'NOW' ? 'แจ้งเตือนบนจอ' : 'บันทึกตั้งเวลา'}</span>
                </Button>
                </div>
              </div>
            </form>

            <div className="border-t border-stone-100 pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-800">
                <span>รายการที่ตั้งเวลาไว้ ({scheduledAlerts.length})</span>
              </div>
              {scheduledAlerts.length === 0 ? (
                <p className="text-[11px] text-stone-500">ยังไม่มีรายการแจ้งเตือนที่ตั้งเวลาไว้</p>
              ) : (
                <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {scheduledAlerts.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-900">
                            {item.mode === 'ONCE'
                              ? `เวลา ${item.time} น.`
                              : `${item.windowStart}–${item.windowEnd} น. (ทุก ${item.intervalMins} นาที)`}
                          </span>
                          <span className="inline-flex items-center rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-900">
                            {item.dateMode === 'SINGLE_DATE' && item.date
                              ? `วันที่ ${item.date}`
                              : item.dateMode === 'DATE_RANGE' && item.dateStart && item.dateEnd
                              ? `${item.dateStart} ถึง ${item.dateEnd}`
                              : 'ทุกวัน'}
                          </span>
                          {item.withEmail && (
                            <span className="inline-flex items-center rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                              +อีเมล
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate font-medium text-stone-900">{item.subject}</p>
                        {(item.createdAt || item.lastFiredSlot) && (
                          <p className="mt-0.5 text-[10px] text-stone-500">
                            {item.createdAt ? `ตั้งเตือนเมื่อ ${formatThaiDateTime(item.createdAt)}` : ''}
                            {item.createdAt && item.lastFiredSlot ? ' • ' : ''}
                            {item.lastFiredSlot ? `แจ้งเตือนล่าสุด ${item.lastFiredSlot}` : ''}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleScheduledAlert(item.id)}
                        className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold ${
                          item.enabled === false
                            ? 'border-stone-300 bg-white text-stone-500'
                            : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {item.enabled === false ? 'พักอยู่' : 'เปิด'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteScheduledAlert(item.id)}
                        title="ลบรายการตั้งเวลานี้"
                        aria-label={`ลบรายการตั้งเวลา ${item.subject}`}
                        className="shrink-0 rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Modal: แก้ไขบันทึกการทำนา (เฉพาะเจ้าของบันทึก/แอดมิน) */}
      {editingLog && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditingLog(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
              <h3 className="font-heading text-base font-bold text-stone-950 flex items-center gap-2">
                <Pencil className="h-4 w-4 text-emerald-700" />
                <span>แก้ไขบันทึกการทำนา</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingLog(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editingLog.title.trim()) return;
                const ok = await handleUpdateActivityLog(editingLog.id, {
                  title: editingLog.title.trim(),
                  note: editingLog.note.trim(),
                  stage: editingLog.stage,
                  date: editingLog.date,
                  done: editingLog.done,
                  isPublic: editingLog.isPublic,
                });
                if (ok) {
                  handleChangeNoteColor(editingLog.id, editingLog.color);
                  handleChangeLogEndDate(editingLog.id, editingLog.endDate, editingLog.date);
                  setEditingLog(null);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <FieldLabel>หัวข้อบันทึก *</FieldLabel>
                <Input
                  required
                  value={editingLog.title}
                  onChange={(e) =>
                    setEditingLog((prev) => (prev ? { ...prev, title: e.target.value } : null))
                  }
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <FieldLabel>ระยะการเพาะปลูก</FieldLabel>
                  <select
                    value={editingLog.stage}
                    onChange={(e) =>
                      setEditingLog((prev) => (prev ? { ...prev, stage: e.target.value } : null))
                    }
                    className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-900"
                  >
                    <option value="ไม่ระบุระยะ (บันทึกทั่วไป)">ไม่ระบุระยะ (บันทึกทั่วไป)</option>
                    <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                    <option value="ระยะปักดำ">ระยะปักดำ</option>
                    <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                    <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                    <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                    <option value="อื่นๆ">อื่นๆ</option>
                  </select>
                </div>
                <div>
                  <FieldLabel>วันที่บันทึก</FieldLabel>
                  <Input
                    type="date"
                    value={editingLog.date}
                    onChange={(e) =>
                      setEditingLog((prev) => (prev ? { ...prev, date: e.target.value } : null))
                    }
                  />
                </div>
              </div>
              <div>
                <FieldLabel>ถึงวันที่ (ไม่บังคับ)</FieldLabel>
                <Input
                  type="date"
                  min={editingLog.date}
                  value={editingLog.endDate}
                  onChange={(e) =>
                    setEditingLog((prev) => (prev ? { ...prev, endDate: e.target.value } : null))
                  }
                />
              </div>
              <div>
                <FieldLabel>รายละเอียดเพิ่มเติม</FieldLabel>
                <Textarea
                  rows={3}
                  value={editingLog.note}
                  onChange={(e) =>
                    setEditingLog((prev) => (prev ? { ...prev, note: e.target.value } : null))
                  }
                />
              </div>
              <ColorPickerField
                label="สีแถบกำกับบันทึก"
                value={editingLog.color}
                onChange={(color) =>
                  setEditingLog((prev) => (prev ? { ...prev, color } : null))
                }
                onClear={() =>
                  setEditingLog((prev) => (prev ? { ...prev, color: '' } : null))
                }
              />
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-stone-800">
                  <input
                    type="checkbox"
                    checked={editingLog.done}
                    onChange={(e) =>
                      setEditingLog((prev) => (prev ? { ...prev, done: e.target.checked } : null))
                    }
                    className="h-4 w-4 accent-emerald-800"
                  />
                  <span>ทำเสร็จแล้ว</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-stone-800">
                  <input
                    type="checkbox"
                    checked={editingLog.isPublic}
                    onChange={(e) =>
                      setEditingLog((prev) => (prev ? { ...prev, isPublic: e.target.checked } : null))
                    }
                    className="h-4 w-4 accent-emerald-800"
                  />
                  <span>เปิดเผยเป็นสาธารณะ</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingLog(null)}>
                  ยกเลิก
                </Button>
                <Button type="submit">บันทึกการแก้ไข</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: แก้ไขสี/ชื่อแฟ้มแปลงนา */}
      {editingPlotFolder && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditingPlotFolder(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
              <h3 className="font-heading text-base font-bold text-stone-950 flex items-center gap-2">
                <Pencil className="h-4 w-4 text-emerald-700" />
                <span>แก้ไขสี/ชื่อแฟ้มแปลงนา</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingPlotFolder(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmedName = editingPlotFolder.name.trim();
                if (!trimmedName) return;
                const chosenColor = editingPlotFolder.color || '#15803d';
                const targetPlot = plots.find((p) => p.id === editingPlotFolder.id);
                const nameChanged = targetPlot ? trimmedName !== targetPlot.name : true;
                if (selectedPlot.id === editingPlotFolder.id) {
                  await handleUpdatePlotColor(chosenColor);
                }
                if (nameChanged || selectedPlot.id !== editingPlotFolder.id) {
                  const res = await apiClient.updateFarmPlot(
                    editingPlotFolder.id,
                    { name: trimmedName, color: chosenColor, strokeColor: chosenColor },
                    activeActor
                  );
                  if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
                    setStatusBanner(res.errorMessage);
                    return;
                  }
                }
                setPlotFolderOverrides((prev) => ({
                  ...prev,
                  [editingPlotFolder.id]: { name: trimmedName, color: chosenColor },
                }));
                setStatusBanner(`บันทึกสีและชื่อแฟ้มแปลง "${trimmedName}" แล้ว`);
                setEditingPlotFolder(null);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <FieldLabel>ชื่อแฟ้มแปลงนา *</FieldLabel>
                <Input
                  required
                  value={editingPlotFolder.name}
                  onChange={(e) =>
                    setEditingPlotFolder((prev) =>
                      prev ? { ...prev, name: e.target.value } : null
                    )
                  }
                />
              </div>
              <ColorPickerField
                label="สีกรอบและแถบกำกับแฟ้มแปลงนา"
                value={editingPlotFolder.color}
                onChange={(color) =>
                  setEditingPlotFolder((prev) => (prev ? { ...prev, color } : null))
                }
                onClear={() =>
                  setEditingPlotFolder((prev) => (prev ? { ...prev, color: '#15803d' } : null))
                }
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingPlotFolder(null)}>
                  ยกเลิก
                </Button>
                <Button type="submit">บันทึกการแก้ไข</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: แก้ไขแฟ้มอิสระ */}
      {editingFolder && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditingFolder(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
              <h3 className="font-heading text-base font-bold text-stone-950 flex items-center gap-2">
                <Pencil className="h-4 w-4 text-emerald-700" />
                <span>แก้ไขแฟ้มอิสระ</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingFolder(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const name = editingFolder.name.trim();
                if (!name) return;
                const payload = {
                  name,
                  description: editingFolder.description.trim(),
                  visibilityMode: editingFolder.visibilityMode,
                  color: editingFolder.color || '#1b5e20',
                };
                if (editingFolder.id.startsWith('local-folder-')) {
                  const nowIso = new Date().toISOString();
                  setNoteFolders((prev) =>
                    prev.map((f) =>
                      f.id === editingFolder.id
                        ? { ...f, ...payload, updatedAt: nowIso }
                        : f
                    )
                  );
                  try {
                    const raw = window.localStorage.getItem('thunglom_local_note_folders_v1');
                    const existing: NoteFolder[] = raw ? JSON.parse(raw) : [];
                    if (Array.isArray(existing)) {
                      window.localStorage.setItem(
                        'thunglom_local_note_folders_v1',
                        JSON.stringify(
                          existing.map((f) =>
                            f.id === editingFolder.id
                              ? { ...f, ...payload, updatedAt: nowIso }
                              : f
                          )
                        )
                      );
                    }
                  } catch {
                    // ignore storage quota errors
                  }
                  setStatusBanner(`แก้ไขแฟ้ม "${name}" เรียบร้อยแล้ว`);
                  setEditingFolder(null);
                  return;
                }
                const res = await apiClient.updateNoteFolder(editingFolder.id, payload, activeActor);
                if (res.ok && res.data) {
                  setNoteFolders((prev) =>
                    prev.map((f) => (f.id === editingFolder.id ? res.data! : f))
                  );
                  setStatusBanner(`แก้ไขแฟ้ม "${res.data.name}" เรียบร้อยแล้ว`);
                  setEditingFolder(null);
                } else {
                  setStatusBanner(res.errorMessage || 'ไม่สามารถแก้ไขแฟ้มได้');
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <FieldLabel>ชื่อแฟ้ม *</FieldLabel>
                <Input
                  required
                  value={editingFolder.name}
                  onChange={(e) =>
                    setEditingFolder((prev) => (prev ? { ...prev, name: e.target.value } : null))
                  }
                />
              </div>
              <div>
                <FieldLabel>คำอธิบายแฟ้ม</FieldLabel>
                <Textarea
                  rows={2}
                  value={editingFolder.description}
                  onChange={(e) =>
                    setEditingFolder((prev) =>
                      prev ? { ...prev, description: e.target.value } : null
                    )
                  }
                />
              </div>
              <div>
                <FieldLabel>สิทธิ์การมองเห็น</FieldLabel>
                <select
                  value={editingFolder.visibilityMode}
                  onChange={(e) =>
                    setEditingFolder((prev) =>
                      prev
                        ? { ...prev, visibilityMode: e.target.value as CanonicalVisibilityMode }
                        : null
                    )
                  }
                  className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-900"
                >
                  <option value="PRIVATE">{HISTORY_VISIBILITY_META.PRIVATE.shortLabel}</option>
                  <option value="GROUP_ONLY">{HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel}</option>
                  <option value="PUBLIC">{HISTORY_VISIBILITY_META.PUBLIC.shortLabel}</option>
                </select>
              </div>
              <ColorPickerField
                label="สีแถบแฟ้ม"
                value={editingFolder.color}
                fallbackColor="#1b5e20"
                onChange={(color) =>
                  setEditingFolder((prev) => (prev ? { ...prev, color } : null))
                }
                onClear={() =>
                  setEditingFolder((prev) => (prev ? { ...prev, color: '' } : null))
                }
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingFolder(null)}>
                  ยกเลิก
                </Button>
                <Button type="submit">บันทึกการแก้ไข</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: แก้ไขโน้ตด่วน */}
      {editingNote && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditingNote(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
              <h3 className="font-heading text-base font-bold text-stone-950 flex items-center gap-2">
                <Pencil className="h-4 w-4 text-emerald-700" />
                <span>แก้ไขโน้ตด่วน</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingNote(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const title = editingNote.title.trim();
                if (!title) return;
                const res = await apiClient.updateQuickNote(
                  editingNote.id,
                  {
                    title,
                    note: editingNote.note.trim(),
                    visibilityMode: editingNote.visibilityMode,
                  },
                  activeActor
                );
                if (res.ok && res.data) {
                  setQuickNotes((prev) =>
                    prev.map((n) => (n.id === editingNote.id ? res.data! : n))
                  );
                  handleChangeNoteColor(editingNote.id, editingNote.color);
                  setStatusBanner(`แก้ไขโน้ต "${res.data.title}" เรียบร้อยแล้ว`);
                  setEditingNote(null);
                } else {
                  setStatusBanner(res.errorMessage || 'ไม่สามารถแก้ไขโน้ตได้');
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <FieldLabel>หัวข้อโน้ต *</FieldLabel>
                <Input
                  required
                  value={editingNote.title}
                  onChange={(e) =>
                    setEditingNote((prev) => (prev ? { ...prev, title: e.target.value } : null))
                  }
                />
              </div>
              <div>
                <FieldLabel>รายละเอียดโน้ต</FieldLabel>
                <Textarea
                  rows={3}
                  value={editingNote.note}
                  onChange={(e) =>
                    setEditingNote((prev) => (prev ? { ...prev, note: e.target.value } : null))
                  }
                />
              </div>
              <div>
                <FieldLabel>สิทธิ์การมองเห็น</FieldLabel>
                <select
                  value={editingNote.visibilityMode}
                  onChange={(e) =>
                    setEditingNote((prev) =>
                      prev
                        ? { ...prev, visibilityMode: e.target.value as CanonicalVisibilityMode }
                        : null
                    )
                  }
                  className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-900"
                >
                  <option value="PRIVATE">{HISTORY_VISIBILITY_META.PRIVATE.shortLabel}</option>
                  <option value="GROUP_ONLY">{HISTORY_VISIBILITY_META.GROUP_ONLY.shortLabel}</option>
                  <option value="PUBLIC">{HISTORY_VISIBILITY_META.PUBLIC.shortLabel}</option>
                </select>
              </div>
              <ColorPickerField
                label="สีแถบกำกับโน้ต"
                value={editingNote.color}
                onChange={(color) =>
                  setEditingNote((prev) => (prev ? { ...prev, color } : null))
                }
                onClear={() =>
                  setEditingNote((prev) => (prev ? { ...prev, color: '' } : null))
                }
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditingNote(null)}>
                  ยกเลิก
                </Button>
                <Button type="submit">บันทึกการแก้ไข</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {folderShareTarget && (
        <div
          className="fixed inset-0 z-[1350] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ตั้งค่าคนเห็นและลิงก์แชร์แฟ้ม"
        >
          <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl dark:border-emerald-900/60 dark:bg-[#141c17]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-heading text-base font-bold text-stone-950 dark:text-stone-50">
                  แชร์แฟ้ม: {folderShareTarget.name}
                </h3>
                <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-300">
                  กำหนดรายชื่อคนที่มีสิทธิ์เห็นเมื่อเลือก &ldquo;เฉพาะคนที่เลือก&rdquo; หรือสร้างลิงก์แชร์ทั้งแฟ้ม
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFolderShareTarget(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-[#1d2a22]"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 dark:border-emerald-900/50 dark:bg-[#1d2a22]">
                <label className="block text-xs font-bold text-stone-800 dark:text-stone-100">
                  รายชื่อคนที่อนุญาตให้เห็น (เฉพาะคนที่เลือก)
                </label>
                <p className="mt-0.5 text-[11px] text-stone-600 dark:text-stone-300">
                  คั่นด้วยเครื่องหมายจุลภาค เช่น M-102, M-104 หรือชื่อสมาชิก (ประธาน/รองประธานจะไม่เห็นหากไม่ได้ระบุชื่อ)
                </p>
                <input
                  type="text"
                  value={sharedWithInput}
                  onChange={(e) => setSharedWithInput(e.target.value)}
                  placeholder="เช่น M-102, นายสมชาย"
                  className="mt-2 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none dark:border-emerald-800 dark:bg-[#0c120f] dark:text-stone-100"
                />
                <div className="mt-2 flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    disabled={folderShareBusy}
                    onClick={async () => {
                      const list = sharedWithInput
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      setFolderShareBusy(true);
                      try {
                        if (folderShareTarget.sourceType === 'PLOT') {
                          await handleChangePlotVisibility('GROUP_ONLY', folderShareTarget.id, list);
                        } else {
                          const res = await apiClient.updateNoteFolder(
                            folderShareTarget.id,
                            { visibilityMode: 'GROUP_ONLY', sharedWith: list },
                            activeActor
                          );
                          if (res.ok && res.data) {
                            setNoteFolders((prev) =>
                              prev.map((f) => (f.id === folderShareTarget.id ? res.data! : f))
                            );
                          }
                        }
                        setFolderShareTarget((prev) =>
                          prev ? { ...prev, visibilityMode: 'GROUP_ONLY', sharedWith: list } : null
                        );
                        setStatusBanner(`บันทึกรายชื่อผู้มีสิทธิ์เห็น (${list.length} คน) เรียบร้อยแล้ว`);
                      } finally {
                        setFolderShareBusy(false);
                      }
                    }}
                    className="whitespace-nowrap text-xs"
                  >
                    บันทึกเฉพาะคนที่เลือก
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-800/60 dark:bg-[#16231b]">
                <div className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                  สร้างลิงก์แชร์ทั้งแฟ้ม
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setFolderShareMode('VIEW_ONLY')}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      folderShareMode === 'VIEW_ONLY'
                        ? 'border-emerald-700 bg-white font-bold text-emerald-900 dark:bg-[#0c120f] dark:text-emerald-300'
                        : 'border-stone-200 bg-white/70 text-stone-700 dark:border-emerald-900/50 dark:bg-[#141c17] dark:text-stone-300'
                    }`}
                  >
                    <div>ลิงก์ให้ดูอย่างเดียว</div>
                    <div className="mt-0.5 text-[11px] font-normal opacity-80">
                      ผู้เปิดลิงก์ดูรายการได้อย่างเดียว
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFolderShareMode('COPY_TO_USE')}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      folderShareMode === 'COPY_TO_USE'
                        ? 'border-emerald-700 bg-white font-bold text-emerald-900 dark:bg-[#0c120f] dark:text-emerald-300'
                        : 'border-stone-200 bg-white/70 text-stone-700 dark:border-emerald-900/50 dark:bg-[#141c17] dark:text-stone-300'
                    }`}
                  >
                    <div>ลิงก์ให้นำไปทำตาม</div>
                    <div className="mt-0.5 text-[11px] font-normal opacity-80">
                      คัดลอกทั้งแฟ้มเข้าแปลง/แฟ้มตัวเองได้
                    </div>
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={folderShareBusy}
                    onClick={async () => {
                      setFolderShareBusy(true);
                      try {
                        const res = await apiClient.createFolderShareLink(
                          {
                            sourceType: folderShareTarget.sourceType,
                            sourceId: folderShareTarget.id,
                            shareMode: folderShareMode,
                          },
                          activeActor
                        );
                        if (res.ok && res.data) {
                          const origin =
                            typeof window !== 'undefined' ? window.location.origin : '';
                          const url = `${origin}/checklists?folderShare=${res.data.token}`;
                          setFolderShareUrl(url);
                          setStatusBanner('สร้างลิงก์แชร์แฟ้มเรียบร้อยแล้ว');
                        } else {
                          setStatusBanner(res.errorMessage || 'ไม่สามารถสร้างลิงก์แชร์ได้');
                        }
                      } finally {
                        setFolderShareBusy(false);
                      }
                    }}
                    className="whitespace-nowrap text-xs"
                  >
                    สร้างลิงก์แชร์
                  </Button>
                  {folderShareUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard) {
                          void navigator.clipboard.writeText(folderShareUrl);
                          setStatusBanner('คัดลอกลิงก์แชร์แฟ้มแล้ว');
                        }
                      }}
                      className="whitespace-nowrap text-xs"
                    >
                      คัดลอกลิงก์
                    </Button>
                  )}
                </div>
                {folderShareUrl && (
                  <input
                    type="text"
                    readOnly
                    value={folderShareUrl}
                    className="mt-2 w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] text-stone-800 dark:border-emerald-800 dark:bg-[#0c120f] dark:text-stone-100"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {incomingFolderShare && (
        <div
          className="fixed inset-0 z-[1360] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="แฟ้มบันทึกที่แชร์ผ่านลิงก์"
        >
          <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl dark:border-emerald-900/60 dark:bg-[#141c17]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200">
                    {incomingFolderShare.shareMode === 'COPY_TO_USE'
                      ? 'นำไปทำตามได้'
                      : 'ให้ดูอย่างเดียว'}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-stone-300">
                    จาก {incomingFolderShare.ownerName}
                  </span>
                </div>
                <h3 className="mt-1 font-heading text-base font-bold text-stone-950 dark:text-stone-50">
                  {incomingFolderShare.sourceName}
                </h3>
                <p className="text-xs text-stone-600 dark:text-stone-300">
                  ทั้งหมด {incomingFolderShare.itemCount} รายการ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIncomingFolderShare(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-[#1d2a22]"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
              {incomingFolderShare.items.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-300">ยังไม่มีรายการในแฟ้มนี้</p>
              ) : (
                incomingFolderShare.items.map((it) => (
                  <div
                    key={it.id}
                    className="rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs dark:border-emerald-900/50 dark:bg-[#1d2a22]"
                  >
                    <div className="font-bold text-stone-900 dark:text-stone-100">{it.title}</div>
                    <div className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-300">
                      {it.stage} • {it.date}
                    </div>
                    {it.note && (
                      <p className="mt-1 text-[11px] text-stone-700 dark:text-stone-200">{it.note}</p>
                    )}
                  </div>
                ))
              )}
            </div>

            {incomingFolderShare.shareMode === 'COPY_TO_USE' && (
              <div className="mt-4 space-y-2 border-t border-stone-200 pt-3 dark:border-emerald-900/50">
                <label className="block text-xs font-bold text-stone-800 dark:text-stone-100">
                  เลือกปลายทางที่จะคัดลอกไปทำตาม
                </label>
                <select
                  value={incomingFolderTargetPlotId}
                  onChange={(e) => setIncomingFolderTargetPlotId(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 dark:border-emerald-800 dark:bg-[#0c120f] dark:text-stone-100"
                >
                  <option value="">สร้างเป็นแฟ้มบันทึกใหม่ของฉัน</option>
                  {plots
                    .filter((p) => canManagePlot(activeActor, p))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        คัดลอกเข้าแปลง: {p.name}
                      </option>
                    ))}
                </select>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIncomingFolderShare(null)}
                  >
                    ปิด
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={copyingFolderShare}
                    onClick={async () => {
                      setCopyingFolderShare(true);
                      try {
                        const res = await apiClient.copySharedFolder(
                          incomingFolderShare.token,
                          incomingFolderTargetPlotId
                            ? { targetPlotId: incomingFolderTargetPlotId }
                            : {},
                          activeActor
                        );
                        if (res.ok && res.data) {
                          setStatusBanner(
                            `คัดลอก ${res.data.copiedCount} รายการไปยัง "${res.data.targetName}" เรียบร้อยแล้ว`
                          );
                          setIncomingFolderShare(null);
                        } else {
                          setStatusBanner(res.errorMessage || 'ไม่สามารถคัดลอกแฟ้มได้');
                        }
                      } finally {
                        setCopyingFolderShare(false);
                      }
                    }}
                  >
                    {copyingFolderShare ? 'กำลังคัดลอก...' : 'คัดลอกไปทำตาม'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeReminderToast && (
        <div
          role="alert"
          className="fixed bottom-4 right-4 z-[1400] w-full max-w-sm rounded-2xl border-2 border-emerald-700 bg-white p-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-900">
              <Bell className="h-4 w-4 shrink-0 text-amber-600" />
              <span className="font-heading text-xs font-bold">
                แจ้งเตือนงานทำนา • {activeReminderToast.timeLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveReminderToast(null)}
              className="rounded p-0.5 text-stone-500 hover:bg-stone-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-1.5 text-sm font-bold text-stone-950">{activeReminderToast.subject}</div>
          <p className="mt-0.5 text-xs text-stone-700">{activeReminderToast.body}</p>
        </div>
      )}
    </AppShell>
  );
}
