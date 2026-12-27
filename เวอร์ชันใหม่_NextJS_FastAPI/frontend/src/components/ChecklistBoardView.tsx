'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Camera,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Folder,
  FolderPlus,
  GitBranch,
  LayoutGrid,
  Link2,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Square,
  StickyNote,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/form-controls';
import {
  ActorContextLike,
  CanonicalVisibilityMode,
  FarmPlot,
  FarmingActivityLog,
  HISTORY_VISIBILITY_META,
  NoteFolder,
  QuickNote,
  canManagePlot,
} from '../types/thunglom';

interface CardPosition {
  x: number;
  y: number;
}

interface BoardConnection {
  id: string;
  fromId: string;
  toId: string;
  fromEdge?: 'left' | 'right';
  toEdge?: 'left' | 'right';
  color?: string;
  dashed?: boolean;
  label?: string;
  bendX?: number;
  bendY?: number;
  isAutoFolderLink?: boolean;
}

interface BoardPhotoCard {
  id: string;
  title: string;
  imageUrl: string;
  note: string;
}

export interface BoardLogSubNote {
  id: string;
  logId: string;
  authorId: string;
  authorName: string;
  content: string;
  visibilityMode: 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';
  createdAt: string;
}

interface BoardNode {
  id: string;
  kind: 'NOTE' | 'LOG' | 'CUSTOM_FOLDER' | 'PLOT_FOLDER' | 'PHOTO' | 'SUBNOTE';
  title: string;
  subtitle: string;
  done?: boolean;
  color: string;
  imageUrl?: string;
  folderId?: string;
  parentLogId?: string;
  ownerMemberId?: string;
  rawNote?: QuickNote;
  rawLog?: FarmingActivityLog;
  rawFolder?: NoteFolder;
  rawPlot?: FarmPlot;
  rawPhoto?: BoardPhotoCard;
  rawSubNote?: BoardLogSubNote;
}

export interface BoardScheduledAlertLike {
  id: string;
  subject: string;
  mode: string;
  time: string;
  windowStart?: string;
  dateMode?: string;
  date?: string;
  dateStart?: string;
  repeatDaily?: boolean;
  enabled?: boolean;
}

export interface ChecklistBoardViewProps {
  activeActor: ActorContextLike;
  plots: FarmPlot[];
  activityLogs: FarmingActivityLog[];
  noteFolders: NoteFolder[];
  quickNotes: QuickNote[];
  onToggleLogDone: (logId: string) => void;
  onToggleQuickNoteDone: (note: QuickNote) => void;
  onMoveQuickNote: (noteId: string, targetFolderId: string) => Promise<void> | void;
  onOpenCreateFolder: () => void;
  onOpenCreateNote: () => void;
  onNotify: (msg: string) => void;
  noteColors?: Record<string, string>;
  onChangeNoteColor?: (noteId: string, color: string) => void;
  onRemindNode?: (title: string, body: string) => void;
  logEndDates?: Record<string, string>;
  onAttachPhotoToLog?: (logId: string, photoUrl: string) => void;
  notePhotos?: Record<string, string>;
  onAttachPhotoToNote?: (noteId: string, photoUrl: string) => void;
  onCreateQuickNote?: (payload: {
    title: string;
    note?: string;
    folderId?: string;
    visibilityMode?: CanonicalVisibilityMode;
  }) => Promise<void> | void;
  onAddPlotLogQuick?: (payload: {
    plotId: string;
    title: string;
    stage?: string;
    note?: string;
  }) => Promise<void> | void;
  logSubNotes?: Record<string, BoardLogSubNote[]>;
  onDetachSubNote?: (subnoteId: string, logId: string) => Promise<void> | void;
  scheduledAlerts?: BoardScheduledAlertLike[];
}

function formatShortCardTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(5, 16).replace('T', ' ');
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
}

function formatClockOnly(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}

function getAlertBadgeForNode(
  title: string,
  alerts?: BoardScheduledAlertLike[]
): { label: string; overdue: boolean } | null {
  if (!alerts || alerts.length === 0) return null;
  const cleanTitle = title.trim().toLowerCase();
  const matched = alerts.find(
    (a) =>
      a.enabled &&
      a.subject
        .replace(/^แจ้งเตือน:\s*/, '')
        .trim()
        .toLowerCase() === cleanTitle
  );
  if (!matched) return null;
  const timeStr = matched.mode === 'WINDOW' ? matched.windowStart || matched.time : matched.time;
  if (matched.repeatDaily || matched.dateMode === 'EVERY_DAY') {
    return { label: `แจ้งเตือน ทุกวัน ${timeStr}`, overdue: false };
  }
  const dateStr = matched.date || matched.dateStart;
  if (!dateStr) {
    return { label: `แจ้งเตือน ${timeStr}`, overdue: false };
  }
  const [, m = '', d = ''] = dateStr.split('-');
  const target = new Date(`${dateStr}T${timeStr || '08:00'}:00`);
  const overdue = !Number.isNaN(target.getTime()) && target.getTime() < Date.now();
  return { label: `แจ้งเตือน ${d}/${m} ${timeStr}`, overdue };
}

const CARD_WIDTH = 248;
const CARD_HEIGHT_EST = 112;
const NOTE_COLOR_STORAGE_KEY = 'thunglom_note_colors_v1';
const CONNECTION_COLOR_PRESETS = [
  '#15803d',
  '#0284c7',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#475569',
] as const;

interface WireDragState {
  fromId: string;
  fromEdge: 'left' | 'right';
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

export default function ChecklistBoardView({
  activeActor,
  plots,
  activityLogs,
  noteFolders,
  quickNotes,
  onToggleLogDone,
  onToggleQuickNoteDone,
  onMoveQuickNote,
  onOpenCreateFolder,
  onOpenCreateNote,
  onNotify,
  noteColors,
  onChangeNoteColor,
  onRemindNode,
  logEndDates,
  onAttachPhotoToLog,
  notePhotos,
  onAttachPhotoToNote,
  onCreateQuickNote,
  onAddPlotLogQuick,
  logSubNotes,
  onDetachSubNote,
  scheduledAlerts,
}: ChecklistBoardViewProps) {
  const actorKey = activeActor.memberId || activeActor.userId || 'guest';
  const layoutStorageKey = `thunglom_miro_layout_v1_${actorKey}`;
  const linksStorageKey = `thunglom_miro_links_v1_${actorKey}`;
  const photosStorageKey = `thunglom_miro_photos_v1_${actorKey}`;
  const collapsedStorageKey = `thunglom_miro_collapsed_v1_${actorKey}`;

  const [positions, setPositions] = useState<Record<string, CardPosition>>({});
  const [connections, setConnections] = useState<BoardConnection[]>([]);
  const [photoCards, setPhotoCards] = useState<BoardPhotoCard[]>([]);
  const [localNoteColors, setLocalNoteColors] = useState<Record<string, string>>({});
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const bendDragRef = useRef<{ connId: string } | null>(null);

  const [zoom, setZoom] = useState<number>(1);
  const [showAutoFolderLinks, setShowAutoFolderLinks] = useState<boolean>(true);
  const [isBoardFullscreen, setIsBoardFullscreen] = useState<boolean>(false);
  const [boardSearch, setBoardSearch] = useState<string>('');
  const [boardScope, setBoardScope] = useState<'MINE' | 'SHARED' | 'ALL'>(() =>
    activeActor.memberId ? 'MINE' : 'ALL'
  );
  const boardViewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [linkingFromId, setLinkingFromId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [wireDrag, setWireDrag] = useState<WireDragState | null>(null);
  const wireDragRef = useRef<WireDragState | null>(null);
  const dragStateRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [photoTitleInput, setPhotoTitleInput] = useState('');
  const [pendingPhotoDataUrl, setPendingPhotoDataUrl] = useState<string | null>(null);
  const [photoTargetNodeId, setPhotoTargetNodeId] = useState<string>('');
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<'NOTE' | 'LOG'>('NOTE');
  const [quickStickyTitle, setQuickStickyTitle] = useState('');
  const [quickStickyNote, setQuickStickyNote] = useState('');
  const [quickStickyFolderId, setQuickStickyFolderId] = useState('');
  const [quickStickyVis, setQuickStickyVis] = useState<CanonicalVisibilityMode>('PRIVATE');
  const [quickLogPlotId, setQuickLogPlotId] = useState('');
  const [quickLogTitle, setQuickLogTitle] = useState('');
  const [quickLogStage, setQuickLogStage] = useState('บันทึกทั่วไป');
  const [isDrawerSubmitting, setIsDrawerSubmitting] = useState(false);

  useEffect(() => {
    try {
      const rawPos = window.localStorage.getItem(layoutStorageKey);
      if (rawPos) setPositions(JSON.parse(rawPos));
      const rawLinks = window.localStorage.getItem(linksStorageKey);
      if (rawLinks) setConnections(JSON.parse(rawLinks));
      const rawPhotos = window.localStorage.getItem(photosStorageKey);
      if (rawPhotos) setPhotoCards(JSON.parse(rawPhotos));
      const rawNoteColors = window.localStorage.getItem(NOTE_COLOR_STORAGE_KEY);
      if (rawNoteColors) setLocalNoteColors(JSON.parse(rawNoteColors));
      const rawCollapsed = window.localStorage.getItem(collapsedStorageKey);
      if (rawCollapsed) setCollapsedFolders(JSON.parse(rawCollapsed));
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, [layoutStorageKey, linksStorageKey, photosStorageKey, collapsedStorageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(layoutStorageKey, JSON.stringify(positions));
    } catch {
      // ignore
    }
  }, [positions, hydrated, layoutStorageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(linksStorageKey, JSON.stringify(connections));
    } catch {
      // ignore
    }
  }, [connections, hydrated, linksStorageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(collapsedStorageKey, JSON.stringify(collapsedFolders));
    } catch {
      // ignore
    }
  }, [collapsedFolders, hydrated, collapsedStorageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(photosStorageKey, JSON.stringify(photoCards));
    } catch {
      // ignore
    }
  }, [photoCards, hydrated, photosStorageKey]);

  const nodes = useMemo<BoardNode[]>(() => {
    const list: BoardNode[] = [];
    quickNotes.forEach((n) => {
      list.push({
        id: `note:${n.id}`,
        kind: 'NOTE',
        title: n.title,
        subtitle: n.note || `${n.ownerName} • ${HISTORY_VISIBILITY_META[n.visibilityMode].shortLabel}`,
        done: n.isDone,
        color: noteColors?.[n.id] || localNoteColors[n.id] || '#f59e0b',
        imageUrl: notePhotos?.[n.id],
        folderId: n.folderId,
        ownerMemberId: n.ownerMemberId,
        rawNote: n,
      });
    });
    noteFolders.forEach((f) => {
      list.push({
        id: `cfolder:${f.id}`,
        kind: 'CUSTOM_FOLDER',
        title: f.name,
        subtitle: `แฟ้มบันทึก • ${HISTORY_VISIBILITY_META[f.visibilityMode].shortLabel}`,
        color: f.color || '#1b5e20',
        ownerMemberId: f.ownerMemberId,
        rawFolder: f,
      });
    });
    plots.forEach((p) => {
      list.push({
        id: `pfolder:${p.id}`,
        kind: 'PLOT_FOLDER',
        title: p.name,
        subtitle: `แฟ้มบันทึก • ${p.ownerName}`,
        color: p.color || '#166534',
        ownerMemberId: p.memberId,
        rawPlot: p,
      });
    });
    activityLogs.forEach((l) => {
      const plot = plots.find((p) => p.id === l.plotId);
      const plotName = plot?.name ?? 'แปลงนา';
      const endDate = logEndDates?.[l.id];
      const dateSpan = endDate && endDate > l.date ? `${l.date} → ${endDate}` : l.date;
      list.push({
        id: `log:${l.id}`,
        kind: 'LOG',
        title: l.title,
        subtitle: `${plotName} • ${l.stage} (${dateSpan})`,
        done: l.done,
        color: noteColors?.[l.id] || localNoteColors[l.id] || (l.done ? '#15803d' : '#0284c7'),
        folderId: l.plotId,
        imageUrl: l.photoUrl || undefined,
        ownerMemberId: plot?.memberId,
        rawLog: l,
      });
    });
    if (logSubNotes) {
      Object.values(logSubNotes).forEach((subList) => {
        subList.forEach((sn) => {
          const parentLog = activityLogs.find((l) => l.id === sn.logId);
          list.push({
            id: `subnote:${sn.id}`,
            kind: 'SUBNOTE',
            title: sn.content,
            subtitle: `โน้ตใต้บันทึก • ${sn.authorName}`,
            color: noteColors?.[sn.id] || localNoteColors[sn.id] || '#0d9488',
            folderId: parentLog?.plotId,
            parentLogId: sn.logId,
            ownerMemberId: sn.authorId,
            rawSubNote: sn,
          });
        });
      });
    }
    photoCards.forEach((ph) => {
      list.push({
        id: `photo:${ph.id}`,
        kind: 'PHOTO',
        title: ph.title,
        subtitle: ph.note || 'ภาพถ่ายบนกระดาน',
        color: '#7c3aed',
        imageUrl: ph.imageUrl,
        rawPhoto: ph,
      });
    });
    return list;
  }, [quickNotes, noteFolders, plots, activityLogs, logSubNotes, photoCards, noteColors, localNoteColors, logEndDates, notePhotos]);

  const childCountByFolderId = useMemo(() => {
    const counts: Record<string, number> = {};
    nodes.forEach((node) => {
      if ((node.kind === 'NOTE' || node.kind === 'LOG') && node.folderId) {
        counts[node.folderId] = (counts[node.folderId] ?? 0) + 1;
      }
    });
    return counts;
  }, [nodes]);

  const allFolderIds = useMemo(
    () =>
      nodes
        .filter((n) => n.kind === 'CUSTOM_FOLDER' || n.kind === 'PLOT_FOLDER')
        .map((n) => n.rawFolder?.id || n.rawPlot?.id || '')
        .filter(Boolean),
    [nodes]
  );

  const allFoldersFolded =
    allFolderIds.length > 0 && allFolderIds.every((id) => Boolean(collapsedFolders[id]));

  const visibleNodes = useMemo(() => {
    const q = boardSearch.trim().toLowerCase();
    return nodes.filter((node) => {
      // ซ่อนโน้ตที่เก็บอยู่ในแฟ้มแล้วออกจากกระดาน เพื่อไม่ให้ขึ้นซ้ำกับรายการข้างในแฟ้ม
      if (node.kind === 'NOTE' && node.folderId) {
        return false;
      }
      if ((node.kind === 'LOG' || node.kind === 'SUBNOTE') && node.folderId && collapsedFolders[node.folderId]) {
        return false;
      }
      if (boardScope === 'MINE' && activeActor.memberId) {
        if (node.kind !== 'PHOTO' && node.ownerMemberId !== activeActor.memberId) {
          return false;
        }
      }
      if (boardScope === 'SHARED' && activeActor.memberId) {
        if (node.kind === 'PHOTO' || node.ownerMemberId === activeActor.memberId) {
          return false;
        }
        const vis =
          node.rawFolder?.visibilityMode ??
          node.rawNote?.visibilityMode ??
          node.rawSubNote?.visibilityMode ??
          node.rawPlot?.historyVisibility ??
          node.rawPlot?.visibilityMode;
        if (vis === 'PRIVATE') return false;
      }
      if (q) {
        const matchesTitle = node.title.toLowerCase().includes(q);
        const matchesSubtitle = node.subtitle.toLowerCase().includes(q);
        if (!matchesTitle && !matchesSubtitle) return false;
      }
      return true;
    });
  }, [nodes, boardScope, boardSearch, activeActor.memberId, collapsedFolders]);

  const visibleNodeIds = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes]
  );

  const canManageBoardNode = useCallback(
    (node: BoardNode) => {
      if (activeActor.role === 'PUBLIC' || !activeActor.memberId) return false;
      if (node.kind === 'PHOTO') return true;
      return node.ownerMemberId === activeActor.memberId;
    },
    [activeActor.role, activeActor.memberId]
  );

  // คำนวณตำแหน่งเริ่มต้นอัตโนมัติสำหรับการ์ดใหม่ที่ยังไม่มีพิกัด (ไม่เว้นคอลัมน์ว่างเมื่อไม่มีโน้ต)
  const resolvedPositions = useMemo(() => {
    const map: Record<string, CardPosition> = { ...positions };
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
    const hasNotes = nodes.some((n) => n.kind === 'NOTE');
    const hasFolders = nodes.some((n) => n.kind === 'CUSTOM_FOLDER' || n.kind === 'PLOT_FOLDER');
    const hasLogs = nodes.some((n) => n.kind === 'LOG');

    let nextX = 16;
    const noteX = nextX;
    if (hasNotes && !isNarrow) nextX += 280;
    const folderX = nextX;
    if (hasFolders && !isNarrow) nextX += 280;
    const logX = nextX;
    if (hasLogs && !isNarrow) nextX += 280;
    const photoX = nextX;

    const colOffsets: Record<BoardNode['kind'], number> = {
      NOTE: 0,
      CUSTOM_FOLDER: 0,
      PLOT_FOLDER: 0,
      LOG: 0,
      PHOTO: 0,
      SUBNOTE: 0,
    };
    const colX: Record<BoardNode['kind'], number> = {
      NOTE: noteX,
      CUSTOM_FOLDER: folderX,
      PLOT_FOLDER: folderX,
      LOG: logX,
      PHOTO: photoX,
      SUBNOTE: photoX,
    };
    let narrowRow = 0;
    nodes.forEach((node) => {
      if (!map[node.id]) {
        if (isNarrow) {
          map[node.id] = { x: 16, y: 16 + narrowRow++ * 136 };
        } else {
          const colKey = node.kind === 'PLOT_FOLDER' ? 'CUSTOM_FOLDER' : node.kind;
          const rowIdx = colOffsets[colKey]++;
          map[node.id] = {
            x: colX[colKey],
            y: 24 + rowIdx * 144,
          };
        }
      }
    });
    return map;
  }, [nodes, positions]);

  const handleAutoArrange = () => {
    const next: Record<string, CardPosition> = {};
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
    const hasNotes = nodes.some((n) => n.kind === 'NOTE');
    const hasFolders = nodes.some((n) => n.kind === 'CUSTOM_FOLDER' || n.kind === 'PLOT_FOLDER');
    const hasLogs = nodes.some((n) => n.kind === 'LOG');
    let curX = 16;
    const noteX = curX;
    if (hasNotes && !isNarrow) curX += 280;
    const folderX = curX;
    if (hasFolders && !isNarrow) curX += 280;
    const logX = curX;
    if (hasLogs && !isNarrow) curX += 280;
    const photoX = curX;

    const counts = { col0: 0, col1: 0, col2: 0, col3: 0 };
    let narrowRow = 0;
    nodes.forEach((node) => {
      if (isNarrow) {
        next[node.id] = { x: 16, y: 16 + narrowRow++ * 136 };
      } else if (node.kind === 'NOTE') {
        next[node.id] = { x: noteX, y: 24 + counts.col0++ * 140 };
      } else if (node.kind === 'CUSTOM_FOLDER' || node.kind === 'PLOT_FOLDER') {
        next[node.id] = { x: folderX, y: 24 + counts.col1++ * 140 };
      } else if (node.kind === 'LOG') {
        next[node.id] = { x: logX, y: 24 + counts.col2++ * 140 };
      } else {
        next[node.id] = { x: photoX, y: 24 + counts.col3++ * 180 };
      }
    });
    setPositions(next);
    onNotify('จัดเรียงการ์ดบนกระดานใหม่อัตโนมัติแล้ว');
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (bendDragRef.current && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const bx = Math.round((e.clientX - rect.left) / zoom);
        const by = Math.round((e.clientY - rect.top) / zoom);
        const { connId } = bendDragRef.current;
        setConnections((prev) =>
          prev.map((c) => (c.id === connId ? { ...c, bendX: bx, bendY: by } : c))
        );
        return;
      }

      const wd = wireDragRef.current;
      if (wd && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const currX = (e.clientX - rect.left) / zoom;
        const currY = (e.clientY - rect.top) / zoom;
        const next: WireDragState = { ...wd, currX, currY };
        wireDragRef.current = next;
        setWireDrag(next);
        return;
      }

      const ds = dragStateRef.current;
      if (!ds) return;
      const dx = (e.clientX - ds.startClientX) / zoom;
      const dy = (e.clientY - ds.startClientY) / zoom;
      setPositions((prev) => ({
        ...prev,
        [ds.id]: {
          x: Math.max(8, Math.round((ds.origX + dx) / 16) * 16),
          y: Math.max(8, Math.round((ds.origY + dy) / 16) * 16),
        },
      }));
    };
    const onPointerUp = (e: PointerEvent) => {
      if (bendDragRef.current) {
        bendDragRef.current = null;
        return;
      }

      const wd = wireDragRef.current;
      if (wd) {
        wireDragRef.current = null;
        setWireDrag(null);
        let targetId: string | undefined;
        let toEdge: 'left' | 'right' | undefined;

        const elAtPoint = document.elementFromPoint(e.clientX, e.clientY);
        const portEl = elAtPoint?.closest('[data-board-port]') as HTMLElement | null;
        if (portEl?.dataset.boardPortNode && portEl.dataset.boardPort) {
          targetId = portEl.dataset.boardPortNode;
          toEdge = portEl.dataset.boardPort === 'right' ? 'right' : 'left';
        } else {
          const targetNodeEl = elAtPoint?.closest('[data-board-node-id]') as HTMLElement | null;
          targetId = targetNodeEl?.dataset.boardNodeId;
        }

        // Fallback proximity check in canvas coordinates (helps when releasing near outer port circle)
        if ((!targetId || targetId === wd.fromId) && canvasRef.current) {
          const rect = canvasRef.current.getBoundingClientRect();
          const dropX = (e.clientX - rect.left) / zoom;
          const dropY = (e.clientY - rect.top) / zoom;
          for (const candidate of visibleNodes) {
            if (candidate.id === wd.fromId) continue;
            const cPos = resolvedPositions[candidate.id];
            if (!cPos) continue;
            const nearLeft = Math.hypot(dropX - cPos.x, dropY - (cPos.y + 44)) <= 26;
            const nearRight = Math.hypot(dropX - (cPos.x + CARD_WIDTH), dropY - (cPos.y + 44)) <= 26;
            if (nearLeft) {
              targetId = candidate.id;
              toEdge = 'left';
              break;
            }
            if (nearRight) {
              targetId = candidate.id;
              toEdge = 'right';
              break;
            }
            if (
              dropX >= cPos.x - 10 &&
              dropX <= cPos.x + CARD_WIDTH + 10 &&
              dropY >= cPos.y - 10 &&
              dropY <= cPos.y + CARD_HEIGHT_EST + 20
            ) {
              targetId = candidate.id;
              toEdge = Math.abs(dropX - (cPos.x + CARD_WIDTH)) < Math.abs(dropX - cPos.x) ? 'right' : 'left';
              break;
            }
          }
        }

        if (targetId && targetId !== wd.fromId) {
          const fromNode = visibleNodes.find((n) => n.id === wd.fromId);
          const targetNode = visibleNodes.find((n) => n.id === targetId);
          if (!fromNode || !targetNode || !canManageBoardNode(fromNode) || !canManageBoardNode(targetNode)) {
            onNotify('เชื่อมโยงได้เฉพาะการ์ดที่มีสิทธิ์จัดการ (การ์ดของตนเอง)');
            return;
          }
          const fromIsNote = fromNode.kind === 'NOTE' && Boolean(fromNode.rawNote);
          const targetIsNote = targetNode.kind === 'NOTE' && Boolean(targetNode.rawNote);
          const fromIsFolder = fromNode.kind === 'CUSTOM_FOLDER' || fromNode.kind === 'PLOT_FOLDER';
          const targetIsFolder = targetNode.kind === 'CUSTOM_FOLDER' || targetNode.kind === 'PLOT_FOLDER';
          if ((fromIsNote && targetIsFolder) || (targetIsNote && fromIsFolder)) {
            const noteNode = fromIsNote ? fromNode : targetNode;
            const folderNode = fromIsFolder ? fromNode : targetNode;
            const targetFolderId =
              folderNode.kind === 'CUSTOM_FOLDER'
                ? folderNode.id.replace('cfolder:', '')
                : folderNode.id.replace('pfolder:', '');
            setConnections((prev) =>
              prev.filter(
                (c) =>
                  !((c.fromId === noteNode.id && c.toId === folderNode.id) ||
                    (c.fromId === folderNode.id && c.toId === noteNode.id))
              )
            );
            void onMoveQuickNote(noteNode.rawNote!.id, targetFolderId);
            onNotify(`ย้ายโน้ต "${noteNode.title}" เข้าแฟ้ม "${folderNode.title}" เรียบร้อยแล้ว`);
            return;
          }

          if (!toEdge && canvasRef.current) {
            const rect = canvasRef.current.getBoundingClientRect();
            const dropX = (e.clientX - rect.left) / zoom;
            const cPos = resolvedPositions[targetId];
            const pFrom = resolvedPositions[wd.fromId];
            if (cPos && pFrom && Math.abs(cPos.x - pFrom.x) < CARD_WIDTH) {
              toEdge = wd.fromEdge;
            } else if (cPos) {
              toEdge = Math.abs(dropX - (cPos.x + CARD_WIDTH)) < Math.abs(dropX - cPos.x) ? 'right' : 'left';
            }
          }
          const resolvedToEdge = toEdge ?? 'left';
          const exists = connections.some(
            (c) =>
              (c.fromId === wd.fromId && c.toId === targetId) ||
              (c.fromId === targetId && c.toId === wd.fromId)
          );
          if (!exists) {
            setConnections((prev) => [
              ...prev,
              {
                id: `LNK-${Date.now()}`,
                fromId: wd.fromId,
                toId: targetId!,
                fromEdge: wd.fromEdge,
                toEdge: resolvedToEdge,
              },
            ]);
            onNotify('เชื่อมการ์ดเข้าด้วยกันแล้ว');
          } else {
            // Update edge orientation on existing connection when user re-wires ports
            setConnections((prev) =>
              prev.map((c) => {
                if (c.fromId === wd.fromId && c.toId === targetId) {
                  return { ...c, fromEdge: wd.fromEdge, toEdge: resolvedToEdge };
                }
                if (c.fromId === targetId && c.toId === wd.fromId) {
                  return { ...c, fromEdge: resolvedToEdge, toEdge: wd.fromEdge };
                }
                return c;
              })
            );
            onNotify('ปรับจุดเชื่อมสายใหม่แล้ว');
          }
        }
        return;
      }

      const ds = dragStateRef.current;
      if (!ds) return;
      dragStateRef.current = null;
      setDraggingId(null);

      // ถ้ายกโน้ตไปวางทับบนการ์ดแฟ้ม ให้ย้ายโน้ตเข้าแฟ้มนั้นทันที
      if (ds.id.startsWith('note:')) {
        const noteId = ds.id.replace('note:', '');
        const dx = (e.clientX - ds.startClientX) / zoom;
        const dy = (e.clientY - ds.startClientY) / zoom;
        const snappedX = Math.max(8, Math.round((ds.origX + dx) / 16) * 16);
        const snappedY = Math.max(8, Math.round((ds.origY + dy) / 16) * 16);
        const dropX = snappedX + CARD_WIDTH / 2;
        const dropY = snappedY + CARD_HEIGHT_EST / 2;

        const targetFolder = visibleNodes.find((n) => {
          if (n.kind !== 'CUSTOM_FOLDER' && n.kind !== 'PLOT_FOLDER') return false;
          const pos = resolvedPositions[n.id];
          if (!pos) return false;
          return (
            dropX >= pos.x &&
            dropX <= pos.x + CARD_WIDTH &&
            dropY >= pos.y &&
            dropY <= pos.y + CARD_HEIGHT_EST
          );
        });

        if (targetFolder) {
          const targetId =
            targetFolder.kind === 'CUSTOM_FOLDER'
              ? targetFolder.id.replace('cfolder:', '')
              : targetFolder.id.replace('pfolder:', '');
          void onMoveQuickNote(noteId, targetId);
        } else {
          const draggedNode = visibleNodes.find((n) => n.id === ds.id);
          const movedDist = Math.hypot(dx, dy);
          if (draggedNode?.folderId && movedDist >= 32) {
            void onMoveQuickNote(noteId, '');
          }
        }
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [zoom, visibleNodes, resolvedPositions, onMoveQuickNote, connections, onNotify]);

  const handleLinkClick = (nodeId: string) => {
    const clickedNode = visibleNodes.find((n) => n.id === nodeId);
    if (!clickedNode || !canManageBoardNode(clickedNode)) {
      onNotify('เชื่อมโยงได้เฉพาะการ์ดที่มีสิทธิ์จัดการ (การ์ดของตนเอง)');
      return;
    }
    if (!linkingFromId) {
      setLinkingFromId(nodeId);
      onNotify('เลือกการ์ดปลายทางที่ต้องการโยงเส้นเชื่อม');
      return;
    }
    if (linkingFromId === nodeId) {
      setLinkingFromId(null);
      return;
    }
    const fromNode = visibleNodes.find((n) => n.id === linkingFromId);
    const fromIsNote = fromNode?.kind === 'NOTE' && Boolean(fromNode.rawNote);
    const clickedIsNote = clickedNode.kind === 'NOTE' && Boolean(clickedNode.rawNote);
    const fromIsFolder = fromNode?.kind === 'CUSTOM_FOLDER' || fromNode?.kind === 'PLOT_FOLDER';
    const clickedIsFolder = clickedNode.kind === 'CUSTOM_FOLDER' || clickedNode.kind === 'PLOT_FOLDER';
    if (fromNode && ((fromIsNote && clickedIsFolder) || (clickedIsNote && fromIsFolder))) {
      const noteNode = fromIsNote ? fromNode : clickedNode;
      const folderNode = fromIsFolder ? fromNode : clickedNode;
      const targetFolderId =
        folderNode.kind === 'CUSTOM_FOLDER'
          ? folderNode.id.replace('cfolder:', '')
          : folderNode.id.replace('pfolder:', '');
      setConnections((prev) =>
        prev.filter(
          (c) =>
            !((c.fromId === noteNode.id && c.toId === folderNode.id) ||
              (c.fromId === folderNode.id && c.toId === noteNode.id))
        )
      );
      void onMoveQuickNote(noteNode.rawNote!.id, targetFolderId);
      onNotify(`ย้ายโน้ต "${noteNode.title}" เข้าแฟ้ม "${folderNode.title}" เรียบร้อยแล้ว`);
      setLinkingFromId(null);
      return;
    }

    const exists = connections.some(
      (c) =>
        (c.fromId === linkingFromId && c.toId === nodeId) ||
        (c.fromId === nodeId && c.toId === linkingFromId)
    );
    if (!exists) {
      const pFrom = resolvedPositions[linkingFromId] ?? { x: 40, y: 40 };
      const pTo = resolvedPositions[nodeId] ?? { x: 40, y: 40 };
      const isStacked = Math.abs(pTo.x - pFrom.x) < CARD_WIDTH;
      const fromEdge: 'left' | 'right' = isStacked ? 'right' : pTo.x >= pFrom.x ? 'right' : 'left';
      const toEdge: 'left' | 'right' = isStacked ? 'right' : pTo.x >= pFrom.x ? 'left' : 'right';
      const newConnId = `LNK-${Date.now()}`;
      setConnections((prev) => [
        ...prev,
        { id: newConnId, fromId: linkingFromId, toId: nodeId, fromEdge, toEdge },
      ]);
      setSelectedConnectionId(newConnId);
      onNotify('โยงเส้นเชื่อมการ์ดบนกระดานเรียบร้อยแล้ว (คลิกเส้นหรือดึงจุดสีขาวเพื่อดัดเส้น)');
    }
    setLinkingFromId(null);
  };

  const attachableTargets = useMemo(
    () =>
      visibleNodes.filter(
        (n) => (n.kind === 'LOG' || n.kind === 'NOTE') && canManageBoardNode(n)
      ),
    [visibleNodes, activeActor]
  );

  const openPhotoAttachModal = (dataUrl: string) => {
    setPendingPhotoDataUrl(dataUrl);
    setPhotoTargetNodeId((prev) => {
      if (prev && attachableTargets.some((t) => t.id === prev)) return prev;
      return attachableTargets[0]?.id ?? '';
    });
    setShowPhotoModal(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      onNotify('กรุณาเลือกรูปภาพขนาดไม่เกิน 1.5 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      openPhotoAttachModal(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConfirmAddPhoto = () => {
    if (!pendingPhotoDataUrl) return;
    if (!photoTargetNodeId) {
      onNotify('กรุณาเลือกบันทึกหรือโน้ตที่ต้องการแนบรูปภาพเข้าด้วยกัน');
      return;
    }
    const id = `PH-${Date.now()}`;
    const targetNode = visibleNodes.find((n) => n.id === photoTargetNodeId);
    const targetPos = resolvedPositions[photoTargetNodeId];
    const newCard: BoardPhotoCard = {
      id,
      title: photoTitleInput.trim() || `ภาพแนบ: ${targetNode?.title || 'บันทึกแปลง'}`,
      imageUrl: pendingPhotoDataUrl,
      note: targetNode ? `แนบกับ: ${targetNode.title}` : 'รูปภาพบนกระดาน',
    };
    setPhotoCards((prev) => [newCard, ...prev]);
    setPositions((prev) => ({
      ...prev,
      [`photo:${id}`]: targetPos
        ? { x: targetPos.x + CARD_WIDTH + 60, y: targetPos.y }
        : { x: 80 + (photoCards.length % 4) * 50, y: 80 + (photoCards.length % 3) * 40 },
    }));
    const newConnId = `LNK-${Date.now()}`;
    setConnections((prev) => [
      ...prev,
      {
        id: newConnId,
        fromId: `photo:${id}`,
        toId: photoTargetNodeId,
        fromEdge: 'left',
        toEdge: 'right',
        label: 'ภาพแนบ',
      },
    ]);
    if (photoTargetNodeId.startsWith('log:') && onAttachPhotoToLog) {
      onAttachPhotoToLog(photoTargetNodeId.replace('log:', ''), pendingPhotoDataUrl);
    } else if (photoTargetNodeId.startsWith('note:') && onAttachPhotoToNote) {
      onAttachPhotoToNote(photoTargetNodeId.replace('note:', ''), pendingPhotoDataUrl);
    }
    setPhotoTitleInput('');
    setPendingPhotoDataUrl(null);
    setShowPhotoModal(false);
    onNotify(`แนบรูปภาพเข้ากับ "${targetNode?.title || 'บันทึก'}" เรียบร้อยแล้ว`);
  };

  const handleBoardPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    const fallbackFile = Array.from(e.clipboardData?.files ?? []).find((f) =>
      f.type.startsWith('image/')
    );
    const file = imageItem?.getAsFile() ?? fallbackFile;
    if (!file) return;

    e.preventDefault();
    if (file.size > 1_500_000) {
      onNotify('กรุณาวางรูปภาพขนาดไม่เกิน 1.5 MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      openPhotoAttachModal(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const selectedConnection = useMemo(
    () => connections.find((c) => c.id === selectedConnectionId) ?? null,
    [connections, selectedConnectionId]
  );

  const updateSelectedConnection = (patch: Partial<BoardConnection>) => {
    if (!selectedConnectionId) return;
    setConnections((prev) =>
      prev.map((c) => (c.id === selectedConnectionId ? { ...c, ...patch } : c))
    );
  };

  const flipSelectedConnection = () => {
    if (!selectedConnectionId) return;
    setConnections((prev) =>
      prev.map((c) =>
        c.id === selectedConnectionId
          ? { ...c, fromId: c.toId, toId: c.fromId, fromEdge: c.toEdge, toEdge: c.fromEdge }
          : c
      )
    );
  };

  const deleteConnection = (connId: string) => {
    setConnections((prev) => prev.filter((c) => c.id !== connId));
    if (selectedConnectionId === connId) {
      setSelectedConnectionId(null);
    }
  };

  const canvasBounds = useMemo(() => {
    let maxX = 1160;
    let maxY = 720;
    Object.values(resolvedPositions).forEach((pos) => {
      if (pos.x + CARD_WIDTH + 200 > maxX) maxX = pos.x + CARD_WIDTH + 200;
      if (pos.y + 280 > maxY) maxY = pos.y + 280;
    });
    return { width: maxX, height: maxY };
  }, [resolvedPositions]);

  const handleFitView = () => {
    const vp = boardViewportRef.current;
    if (!vp) return;
    const scaleX = vp.clientWidth / canvasBounds.width;
    const scaleY = vp.clientHeight / canvasBounds.height;
    const idealZoom = Math.min(1, Math.max(0.5, Number(Math.min(scaleX, scaleY).toFixed(2))));
    setZoom(idealZoom);
    vp.scrollLeft = 0;
    vp.scrollTop = 0;
  };

  useEffect(() => {
    if (!isBoardFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsBoardFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBoardFullscreen]);

  const autoFolderConnections = useMemo<BoardConnection[]>(() => {
    if (!showAutoFolderLinks) return [];
    const manualPairs = new Set<string>();
    connections.forEach((c) => {
      manualPairs.add(`${c.fromId}->${c.toId}`);
      manualPairs.add(`${c.toId}->${c.fromId}`);
    });
    const autoList: BoardConnection[] = [];
    visibleNodes.forEach((node) => {
      if (!node.folderId) return;
      if (node.kind === 'LOG') {
        const parentId = `pfolder:${node.folderId}`;
        if (!visibleNodeIds.has(parentId)) return;
        if (manualPairs.has(`${parentId}->${node.id}`)) return;
        autoList.push({
          id: `auto:${parentId}->${node.id}`,
          fromId: parentId,
          toId: node.id,
          color: '#16a34a',
          dashed: true,
          isAutoFolderLink: true,
        });
      } else if (node.kind === 'NOTE') {
        const customParentId = `cfolder:${node.folderId}`;
        const plotParentId = `pfolder:${node.folderId}`;
        const parentId = visibleNodeIds.has(customParentId)
          ? customParentId
          : visibleNodeIds.has(plotParentId)
          ? plotParentId
          : '';
        if (!parentId || manualPairs.has(`${parentId}->${node.id}`)) return;
        autoList.push({
          id: `auto:${parentId}->${node.id}`,
          fromId: parentId,
          toId: node.id,
          color: '#d97706',
          dashed: true,
          isAutoFolderLink: true,
        });
      } else if (node.kind === 'SUBNOTE' && node.parentLogId) {
        const parentLogNodeId = `log:${node.parentLogId}`;
        if (!visibleNodeIds.has(parentLogNodeId) || manualPairs.has(`${parentLogNodeId}->${node.id}`)) return;
        autoList.push({
          id: `auto:${parentLogNodeId}->${node.id}`,
          fromId: parentLogNodeId,
          toId: node.id,
          color: '#0d9488',
          dashed: true,
          isAutoFolderLink: true,
        });
      }
    });
    return autoList;
  }, [connections, showAutoFolderLinks, visibleNodeIds, visibleNodes]);

  const renderedConnections = useMemo(() => {
    return [...connections, ...autoFolderConnections]
      .map((conn) => {
        if (!visibleNodeIds.has(conn.fromId) || !visibleNodeIds.has(conn.toId)) return null;
        const p1 = resolvedPositions[conn.fromId];
        const p2 = resolvedPositions[conn.toId];
        if (!p1 || !p2) return null;
        const goRight = p2.x >= p1.x;
        const isStacked = Math.abs(p2.x - p1.x) < CARD_WIDTH;
        const fromEdge = conn.fromEdge ?? (isStacked ? 'right' : goRight ? 'right' : 'left');
        const toEdge = conn.toEdge ?? (isStacked ? 'right' : goRight ? 'left' : 'right');
        const x1 = fromEdge === 'right' ? p1.x + CARD_WIDTH : p1.x;
        const y1 = p1.y + 44;
        const x2 = toEdge === 'right' ? p2.x + CARD_WIDTH : p2.x;
        const y2 = p2.y + 44;

        let cx1: number;
        let cx2: number;
        let mx = (x1 + x2) / 2;
        let my = (y1 + y2) / 2;
        let pathD: string;
        if (typeof conn.bendX === 'number' && typeof conn.bendY === 'number') {
          const qcx = 2 * conn.bendX - 0.5 * (x1 + x2);
          const qcy = 2 * conn.bendY - 0.5 * (y1 + y2);
          pathD = `M ${x1} ${y1} Q ${qcx} ${qcy}, ${x2} ${y2}`;
          mx = conn.bendX;
          my = conn.bendY;
        } else {
          if (fromEdge === toEdge) {
            const dir = fromEdge === 'right' ? 1 : -1;
            const curveOut = Math.max(64, Math.min(120, Math.abs(y2 - y1) * 0.45 + 48));
            cx1 = x1 + dir * curveOut;
            cx2 = x2 + dir * curveOut;
            mx = (x1 + 3 * cx1 + 3 * cx2 + x2) / 8;
          } else {
            const span = Math.max(48, Math.abs(x2 - x1) * 0.45);
            cx1 = x1 + (fromEdge === 'right' ? span : -span);
            cx2 = x2 + (toEdge === 'right' ? span : -span);
          }
          pathD = `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`;
        }
        return { conn, pathD, mx, my };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [autoFolderConnections, connections, visibleNodeIds, resolvedPositions]);

  return (
    <div
      className={
        isBoardFullscreen
          ? 'fixed inset-0 z-[1250] flex flex-col gap-3 bg-[#faf9f5] p-3 sm:p-4 dark:bg-[#0f1411]'
          : 'space-y-3'
      }
    >
      {/* แถบเครื่องมือบนกระดาน (สไตล์ Miro — เข้าชุดกับแถบกรองหน้าแฟ้ม) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white p-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          {isBoardFullscreen && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setIsBoardFullscreen(false);
                  onOpenCreateNote();
                }}
                className="min-h-9 rounded-lg bg-emerald-800 text-xs text-white hover:bg-emerald-900"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                <span>จดบันทึกใหม่</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onOpenCreateFolder}
                className="min-h-9 rounded-lg text-xs"
              >
                <FolderPlus className="h-3.5 w-3.5 mr-1" />
                <span>สร้างแฟ้ม</span>
              </Button>
              {onRemindNode && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onRemindNode('แจ้งเตือนงานทำนา', '')}
                  className="min-h-9 rounded-lg text-xs"
                >
                  <Bell className="h-3.5 w-3.5 mr-1" />
                  <span>ส่งแจ้งเตือน</span>
                </Button>
              )}
            </>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setPendingPhotoDataUrl(null);
              setPhotoTargetNodeId((prev) => {
                if (prev && attachableTargets.some((t) => t.id === prev)) return prev;
                return attachableTargets[0]?.id ?? '';
              });
              setShowPhotoModal(true);
            }}
            className="min-h-9 rounded-lg text-xs"
          >
            <Camera className="h-3.5 w-3.5 mr-1" />
            <span>แปะรูปภาพ</span>
          </Button>
          {linkingFromId && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setLinkingFromId(null)}
              className="min-h-9 rounded-lg border-amber-400 bg-amber-50 text-xs text-amber-900"
            >
              <X className="h-3.5 w-3.5 mr-1" />
              <span>ยกเลิกการโยงเส้น</span>
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <Input
              value={boardSearch}
              onChange={(e) => setBoardSearch(e.target.value)}
              placeholder="ค้นหาบนกระดาน..."
              aria-label="ค้นหาบนกระดาน"
              className="h-9 w-44 rounded-lg pl-8 pr-7 text-xs"
            />
            {boardSearch && (
              <button
                type="button"
                aria-label="ล้างคำค้นหา"
                onClick={() => setBoardSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="inline-flex h-9 items-center rounded-lg border border-stone-300 bg-stone-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBoardScope('MINE')}
              className={`h-full rounded-md px-2.5 font-bold transition-colors ${
                boardScope === 'MINE'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              ของฉัน
            </button>
            <button
              type="button"
              onClick={() => setBoardScope('SHARED')}
              className={`h-full rounded-md px-2.5 font-bold transition-colors ${
                boardScope === 'SHARED'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              แชร์กับฉัน
            </button>
            <button
              type="button"
              onClick={() => setBoardScope('ALL')}
              className={`h-full rounded-md px-2.5 font-bold transition-colors ${
                boardScope === 'ALL'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              ทั้งหมด
            </button>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={handleAutoArrange} className="min-h-9 rounded-lg text-xs">
            <LayoutGrid className="h-3.5 w-3.5 mr-1" />
            <span>จัดเรียง</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={showAutoFolderLinks ? 'default' : 'outline'}
            onClick={() => setShowAutoFolderLinks((prev) => !prev)}
            title="แสดง/ซ่อนเส้นโยงอัตโนมัติระหว่างแฟ้มกับบันทึกและโน้ต"
            className="min-h-9 rounded-lg text-xs"
          >
            <Link2 className="h-3.5 w-3.5 mr-1" />
            <span>โยงตามแฟ้ม</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={allFolderIds.length === 0}
            onClick={() => {
              if (allFoldersFolded) {
                setCollapsedFolders({});
              } else {
                const next: Record<string, boolean> = {};
                allFolderIds.forEach((id) => {
                  next[id] = true;
                });
                setCollapsedFolders(next);
              }
            }}
            className="min-h-9 rounded-lg text-xs"
          >
            {allFoldersFolded ? (
              <>
                <ChevronDown className="h-3.5 w-3.5 mr-1" />
                <span>กางแฟ้มทั้งหมด</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5 mr-1" />
                <span>พับแฟ้มทั้งหมด</span>
              </>
            )}
          </Button>
          <div className="inline-flex shrink-0 flex-nowrap items-center gap-1">
            <button
              type="button"
              aria-label="ซูมออก"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
              className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[3rem] text-center font-mono font-bold text-stone-700 dark:text-stone-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="ซูมเข้า"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
              className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
          <Button
            type="button"
            size="sm"
            variant={isBoardFullscreen ? 'default' : 'outline'}
            onClick={() => setIsBoardFullscreen((prev) => !prev)}
            title={isBoardFullscreen ? 'ย่อกลับขนาดปกติ (Esc)' : 'ขยายกระดานเต็มหน้าจอ'}
            className="min-h-10 sm:min-h-9 rounded-lg text-xs"
          >
            {isBoardFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5 mr-1" />
                <span>ย่อจอ</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 mr-1" />
                <span>ขยายเต็มจอ</span>
              </>
            )}
          </Button>
        </div>
      </div>

      <p className="text-xs text-stone-600 dark:text-stone-300">
        ลากหัวการ์ดเพื่อย้ายตำแหน่งอิสระ • ลากการ์ดโน้ตไปวางบนแฟ้มเพื่อจัดเข้าแฟ้ม • กดไอคอน <Link2 className="inline h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400" /> เพื่อโยงเส้นเชื่อมหากัน
        <span className="hidden md:inline"> • กด <kbd className="rounded border border-stone-300 bg-stone-100 px-1 py-0.5 text-[10px] font-semibold">Ctrl+V</kbd> เพื่อวางรูปจากคลิปบอร์ด</span>
      </p>

      {/* พื้นที่กระดาน Dotted Canvas พร้อมลิ้นชักลอย (Desktop มุมขวาบน / มือถือ Bottom Sheet) */}
      <div className={`relative w-full ${isBoardFullscreen ? 'flex-1 min-h-0 flex flex-col' : ''}`}>
        {/* แท็บลอยพับได้: มือถืออยู่ขอบล่าง, Desktop อยู่มุมขวาบน */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-2 bottom-2 z-40 pb-[env(safe-area-inset-bottom)] sm:inset-x-auto sm:bottom-auto sm:right-3 sm:top-3"
        >
          {!isDrawerOpen ? (
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-emerald-700/40 bg-white/95 px-3.5 py-2 text-xs font-bold text-emerald-900 shadow-lg backdrop-blur-xs hover:bg-emerald-50 sm:min-h-10 sm:w-auto sm:justify-start dark:border-emerald-500/40 dark:bg-[#141e18]/95 dark:text-emerald-200"
            >
              <span className="inline-flex items-center gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                <span>สร้าง & แจ้งเตือน</span>
              </span>
              <ChevronUp className="h-3.5 w-3.5 opacity-70 sm:hidden" />
              <ChevronDown className="hidden h-3.5 w-3.5 opacity-70 sm:inline" />
            </button>
          ) : (
            <div className="w-full max-h-[58vh] overflow-y-auto rounded-2xl border border-stone-300 bg-white/95 p-3 text-xs shadow-xl backdrop-blur-xs space-y-2.5 sm:w-[310px] sm:max-h-[calc(100%-1.5rem)] dark:border-stone-700 dark:bg-[#141e18]/95">
              <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-2 dark:border-stone-700">
                <span className="font-bold text-stone-900 dark:text-stone-100">
                  เครื่องมือกระดาน ({visibleNodes.length} การ์ด)
                </span>
                <button
                  type="button"
                  aria-label="พับแท็บลอย"
                  onClick={() => setIsDrawerOpen(false)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onOpenCreateFolder}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2 py-1.5 text-[11px] font-bold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1a2620] dark:text-stone-200"
                >
                  <FolderPlus className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>แฟ้ม</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemindNode?.('แจ้งเตือนงานทำนา', '')}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2 py-1.5 text-[11px] font-bold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1a2620] dark:text-stone-200"
                >
                  <Bell className="h-3.5 w-3.5 text-amber-600" />
                  <span>แจ้งเตือน</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingPhotoDataUrl(null);
                    setPhotoTargetNodeId((prev) =>
                      prev && attachableTargets.some((t) => t.id === prev)
                        ? prev
                        : attachableTargets[0]?.id ?? ''
                    );
                    setShowPhotoModal(true);
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2 py-1.5 text-[11px] font-bold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-[#1a2620] dark:text-stone-200"
                >
                  <Camera className="h-3.5 w-3.5 text-sky-600" />
                  <span>รูปภาพ</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-0.5 dark:bg-stone-800/80">
                <button
                  type="button"
                  onClick={() => setDrawerTab('NOTE')}
                  className={`rounded-md py-1 text-[11px] font-bold transition ${
                    drawerTab === 'NOTE'
                      ? 'bg-white text-emerald-900 shadow-2xs dark:bg-[#16201a] dark:text-emerald-200'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  + โน้ตด่วน
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('LOG')}
                  className={`rounded-md py-1 text-[11px] font-bold transition ${
                    drawerTab === 'LOG'
                      ? 'bg-white text-emerald-900 shadow-2xs dark:bg-[#16201a] dark:text-emerald-200'
                      : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  + บันทึกแปลง
                </button>
              </div>
              {drawerTab === 'NOTE' ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!quickStickyTitle.trim()) return;
                    if (!onCreateQuickNote) {
                      onOpenCreateNote();
                      return;
                    }
                    setIsDrawerSubmitting(true);
                    try {
                      await onCreateQuickNote({
                        title: quickStickyTitle.trim(),
                        note: quickStickyNote.trim(),
                        folderId: quickStickyFolderId,
                        visibilityMode: quickStickyVis,
                      });
                      setQuickStickyTitle('');
                      setQuickStickyNote('');
                    } finally {
                      setIsDrawerSubmitting(false);
                    }
                  }}
                  className="space-y-2"
                >
                  <Input
                    required
                    value={quickStickyTitle}
                    onChange={(e) => setQuickStickyTitle(e.target.value)}
                    placeholder="หัวข้อโน้ตด่วน (แปะลงกระดานทันที)..."
                    className="h-8 text-xs"
                  />
                  <Input
                    value={quickStickyNote}
                    onChange={(e) => setQuickStickyNote(e.target.value)}
                    placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)..."
                    className="h-8 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={quickStickyFolderId}
                      onChange={(e) => setQuickStickyFolderId(e.target.value)}
                      className="h-8 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-semibold text-stone-800 dark:border-stone-700 dark:bg-[#16201a] dark:text-stone-200"
                    >
                      <option value="">นอกแฟ้ม</option>
                      {noteFolders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                      {plots.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={quickStickyVis}
                      onChange={(e) => setQuickStickyVis(e.target.value as CanonicalVisibilityMode)}
                      className="h-8 rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-semibold text-stone-800 dark:border-stone-700 dark:bg-[#16201a] dark:text-stone-200"
                    >
                      <option value="PRIVATE">🔒 ส่วนตัว</option>
                      <option value="GROUP_ONLY">👥 เฉพาะคนที่เลือก</option>
                      <option value="PUBLIC">🌐 สาธารณะ</option>
                    </select>
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isDrawerSubmitting || !quickStickyTitle.trim()}
                    className="h-8 w-full text-xs"
                  >
                    {isDrawerSubmitting ? 'กำลังแปะ...' : 'แปะโน้ตลงกระดาน'}
                  </Button>
                </form>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const targetPlotId = quickLogPlotId || plots[0]?.id;
                    if (!targetPlotId || !quickLogTitle.trim() || !onAddPlotLogQuick) return;
                    setIsDrawerSubmitting(true);
                    try {
                      await onAddPlotLogQuick({
                        plotId: targetPlotId,
                        title: quickLogTitle.trim(),
                        stage: quickLogStage,
                      });
                      setQuickLogTitle('');
                    } finally {
                      setIsDrawerSubmitting(false);
                    }
                  }}
                  className="space-y-2"
                >
                  <select
                    value={quickLogPlotId || plots[0]?.id || ''}
                    onChange={(e) => setQuickLogPlotId(e.target.value)}
                    className="h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-semibold text-stone-800 dark:border-stone-700 dark:bg-[#16201a] dark:text-stone-200"
                  >
                    {plots.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    required
                    value={quickLogTitle}
                    onChange={(e) => setQuickLogTitle(e.target.value)}
                    placeholder="ชื่อกิจกรรมในแปลง..."
                    className="h-8 text-xs"
                  />
                  <select
                    value={quickLogStage}
                    onChange={(e) => setQuickLogStage(e.target.value)}
                    className="h-8 w-full rounded-lg border border-stone-300 bg-white px-2 text-[11px] font-semibold text-stone-800 dark:border-stone-700 dark:bg-[#16201a] dark:text-stone-200"
                  >
                    <option value="บันทึกทั่วไป">บันทึกทั่วไป</option>
                    <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                    <option value="ระยะปักดำ">ระยะปักดำ</option>
                    <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                    <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                    <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์</option>
                  </select>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isDrawerSubmitting || !quickLogTitle.trim() || !onAddPlotLogQuick}
                    className="h-8 w-full text-xs"
                  >
                    {isDrawerSubmitting ? 'กำลังบันทึก...' : 'เพิ่มบันทึกเข้าแปลง'}
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
        <div
          ref={boardViewportRef}
          tabIndex={0}
          onPaste={handleBoardPaste}
          className={`relative w-full overflow-auto rounded-2xl border border-stone-300 bg-[#fafaf8] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] shadow-inner outline-none focus:ring-2 focus:ring-emerald-600/30 dark:border-stone-700 dark:bg-[#0f1512] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] ${
            isBoardFullscreen ? 'flex-1 min-h-0' : 'h-[640px]'
          }`}
        >
        {selectedConnection && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="sticky top-3 z-30 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 rounded-xl border border-stone-300 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur-xs dark:border-stone-700 dark:bg-stone-900/95"
          >
            <Input
              value={selectedConnection.label ?? ''}
              onChange={(e) => updateSelectedConnection({ label: e.target.value })}
              placeholder="ป้ายชื่อบนเส้น เช่น รอใส่ปุ๋ย..."
              aria-label="ป้ายชื่อบนเส้นเชื่อม"
              className="h-8 w-44 rounded-lg text-xs"
            />
            <div className="flex items-center gap-1">
              {CONNECTION_COLOR_PRESETS.map((swatch) => {
                const activeColor = (selectedConnection.color || '#15803d').toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`เปลี่ยนสีเส้นเป็น ${swatch}`}
                    onClick={() => updateSelectedConnection({ color: swatch })}
                    style={{ backgroundColor: swatch }}
                    className={`h-5 w-5 rounded-full border border-white/80 shadow-2xs transition-transform hover:scale-110 ${
                      activeColor === swatch.toLowerCase()
                        ? 'ring-2 ring-stone-900 ring-offset-1 dark:ring-stone-100'
                        : ''
                    }`}
                  />
                );
              })}
              <input
                type="color"
                value={selectedConnection.color || '#15803d'}
                onChange={(e) => updateSelectedConnection({ color: e.target.value })}
                aria-label="เลือกสีเส้นอิสระ"
                className="h-6 w-6 cursor-pointer rounded border border-stone-300 bg-transparent p-0"
              />
            </div>
            <div className="inline-flex h-8 items-center rounded-lg border border-stone-300 bg-stone-100 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => updateSelectedConnection({ dashed: false })}
                className={`h-full rounded-md px-2 font-bold transition-colors ${
                  selectedConnection.dashed === false
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                เส้นทึบ
              </button>
              <button
                type="button"
                onClick={() => updateSelectedConnection({ dashed: true })}
                className={`h-full rounded-md px-2 font-bold transition-colors ${
                  selectedConnection.dashed !== false
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                เส้นประ
              </button>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={flipSelectedConnection}
              className="h-8 rounded-lg px-2.5 text-[11px]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 mr-1" />
              <span>กลับทิศ</span>
            </Button>
            {typeof selectedConnection.bendX === 'number' && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  updateSelectedConnection({ bendX: undefined, bendY: undefined })
                }
                className="h-8 rounded-lg px-2.5 text-[11px]"
              >
                <span>คืนรูปเส้น</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => deleteConnection(selectedConnection.id)}
              className="h-8 rounded-lg border-rose-200 px-2.5 text-[11px] text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              <span>ลบเส้น</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSelectedConnectionId(null)}
              className="h-8 rounded-lg px-2 text-[11px]"
            >
              <X className="h-3.5 w-3.5 mr-1" />
              <span>ปิด</span>
            </Button>
          </div>
        )}
        <div
          style={{
            width: canvasBounds.width * zoom,
            height: canvasBounds.height * zoom,
          }}
          className="relative"
        >
          <div
            ref={canvasRef}
            onPointerDown={(e) => {
              if (e.target === canvasRef.current) {
                setSelectedConnectionId(null);
              }
            }}
            style={{
              width: canvasBounds.width,
              height: canvasBounds.height,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
            className="relative"
          >
            {/* เส้นโยงความสัมพันธ์ (SVG Bezier) */}
            <svg
              width={canvasBounds.width}
              height={canvasBounds.height}
              className="pointer-events-none absolute inset-0 z-0 overflow-visible"
            >
              <defs>
                {renderedConnections.map(({ conn }) => {
                  const strokeColor = conn.color || '#15803d';
                  return (
                    <marker
                      key={`marker-${conn.id}`}
                      id={`board-arrow-${conn.id}`}
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill={strokeColor} />
                    </marker>
                  );
                })}
                <marker
                  id="board-arrow-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
                </marker>
              </defs>
              {renderedConnections.map(({ conn, pathD, mx, my }) => {
                const isSelected = selectedConnectionId === conn.id;
                const strokeColor = conn.color || '#15803d';
                const isDashed = conn.dashed !== false;
                const delY = conn.label?.trim() ? my - 20 : my;
                return (
                  <g
                    key={conn.id}
                    className={`group/conn pointer-events-auto ${conn.isAutoFolderLink ? 'cursor-default' : 'cursor-pointer'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!conn.isAutoFolderLink) {
                        setSelectedConnectionId(conn.id);
                      }
                    }}
                  >
                    <path d={pathD} fill="none" stroke="transparent" strokeWidth={16} />
                    {isSelected && (
                      <path
                        d={pathD}
                        fill="none"
                        stroke={strokeColor}
                        strokeOpacity={0.25}
                        strokeWidth={9}
                      />
                    )}
                    <path
                      d={pathD}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 3 : 2.2}
                      strokeDasharray={isDashed ? '5 4' : undefined}
                      markerEnd={`url(#board-arrow-${conn.id})`}
                    />
                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteConnection(conn.id);
                      }}
                      className={`transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover/conn:opacity-100'
                      }`}
                    >
                      <circle cx={mx} cy={delY} r={9} fill="#ffffff" stroke={strokeColor} strokeWidth={1.5} />
                      <text x={mx} y={delY + 3.5} textAnchor="middle" fontSize="11" fontWeight="bold" fill="#b91c1c">
                        ×
                      </text>
                    </g>
                    {isSelected && (
                      <circle
                        cx={mx}
                        cy={my + 18}
                        r={7}
                        fill="#ffffff"
                        stroke={strokeColor}
                        strokeWidth={2.5}
                        className="pointer-events-auto cursor-grab active:cursor-grabbing"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          bendDragRef.current = { connId: conn.id };
                        }}
                      >
                        <title>ลากเพื่อดัดความโค้งของเส้น</title>
                      </circle>
                    )}
                  </g>
                );
              })}
              {wireDrag && (() => {
                const { startX, startY, currX, currY } = wireDrag;
                const mx = (startX + currX) / 2;
                const pathD = `M ${startX} ${startY} C ${mx} ${startY}, ${mx} ${currY}, ${currX} ${currY}`;
                return (
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#d97706"
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    markerEnd="url(#board-arrow-active)"
                  />
                );
              })()}
            </svg>

            {/* ป้ายชื่อบนเส้นเชื่อม */}
            {renderedConnections.map(({ conn, mx, my }) => {
              if (!conn.label?.trim()) return null;
              const isSelected = selectedConnectionId === conn.id;
              const strokeColor = conn.color || '#15803d';
              return (
                <button
                  key={`label-${conn.id}`}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedConnectionId(conn.id);
                  }}
                  style={{
                    left: mx,
                    top: my,
                    borderColor: strokeColor,
                    color: strokeColor,
                  }}
                  className={`absolute z-[5] -translate-x-1/2 -translate-y-1/2 rounded-full border bg-white/95 px-2.5 py-0.5 text-[11px] font-bold shadow-xs transition-transform hover:scale-105 dark:bg-stone-900/95 ${
                    isSelected ? 'ring-2 ring-stone-800/30' : ''
                  }`}
                >
                  {conn.label}
                </button>
              );
            })}

            {/* การ์ดทั้งหมดบนกระดาน */}
            {visibleNodes.map((node) => {
              const pos = resolvedPositions[node.id] ?? { x: 24, y: 24 };
              const isLinkingThis = linkingFromId === node.id || wireDrag?.fromId === node.id;
              const isDraggingThis = draggingId === node.id;
              const isFolder = node.kind === 'CUSTOM_FOLDER' || node.kind === 'PLOT_FOLDER';
              const rawFolderId = node.rawFolder?.id || node.rawPlot?.id || '';
              const childCount = rawFolderId ? (childCountByFolderId[rawFolderId] ?? 0) : 0;
              const isFolded = Boolean(rawFolderId && collapsedFolders[rawFolderId]);
              const folderChildren =
                isFolder && rawFolderId
                  ? nodes.filter(
                      (n) => (n.kind === 'NOTE' || n.kind === 'LOG') && n.folderId === rawFolderId
                    )
                  : [];
              const canConnectThis = canManageBoardNode(node);
              const canRemind =
                canConnectThis &&
                (node.kind === 'NOTE' ||
                  node.kind === 'LOG' ||
                  node.kind === 'CUSTOM_FOLDER' ||
                  node.kind === 'PLOT_FOLDER');
              const startWireDrag = (edge: 'left' | 'right') => (e: React.PointerEvent) => {
                if (!canConnectThis) return;
                e.stopPropagation();
                e.preventDefault();
                const startX = edge === 'right' ? pos.x + CARD_WIDTH : pos.x;
                const startY = pos.y + 44;
                const next: WireDragState = {
                  fromId: node.id,
                  fromEdge: edge,
                  startX,
                  startY,
                  currX: startX,
                  currY: startY,
                };
                wireDragRef.current = next;
                setWireDrag(next);
              };
              return (
                <div
                  key={node.id}
                  data-board-node-id={node.id}
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: CARD_WIDTH,
                    borderColor: node.color,
                    borderWidth: '2px',
                    backgroundColor: node.color ? `${node.color}1e` : undefined,
                    boxShadow: `inset 0 4px 0 ${node.color}`,
                  }}
                  className={`group absolute z-10 rounded-xl border p-2.5 text-xs shadow-sm transition-shadow select-none ${
                    node.color ? 'backdrop-blur-[2px]' : 'bg-white dark:bg-[#141c17]'
                  } ${
                    isLinkingThis
                      ? 'border-amber-500 ring-2 ring-amber-400'
                      : isDraggingThis
                      ? 'border-emerald-700 shadow-lg ring-2 ring-emerald-500/40 z-20'
                      : 'hover:shadow-md'
                  }`}
                >
                  {/* จุดลากเชื่อมสายด้านซ้ายและขวา (แสดงเฉพาะการ์ดที่มีสิทธิ์เชื่อมตามบทบาท) */}
                  {canConnectThis && (
                    <>
                      <button
                        type="button"
                        data-board-port="left"
                        data-board-port-node={node.id}
                        aria-label="ลากเพื่อเชื่อมการ์ด (ซ้าย)"
                        title="ลากหรือปล่อยสายเชื่อมฝั่งซ้าย"
                        onPointerDown={startWireDrag('left')}
                        className="absolute -left-2.5 top-[44px] z-20 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-emerald-700 bg-white opacity-80 shadow-xs transition-transform hover:scale-125 hover:bg-emerald-100 group-hover:opacity-100 cursor-crosshair dark:bg-stone-900"
                      />
                      <button
                        type="button"
                        data-board-port="right"
                        data-board-port-node={node.id}
                        aria-label="ลากเพื่อเชื่อมการ์ด (ขวา)"
                        title="ลากหรือปล่อยสายเชื่อมฝั่งขวา"
                        onPointerDown={startWireDrag('right')}
                        className="absolute -right-2.5 top-[44px] z-20 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-emerald-700 bg-white opacity-80 shadow-xs transition-transform hover:scale-125 hover:bg-emerald-100 group-hover:opacity-100 cursor-crosshair dark:bg-stone-900"
                      />
                    </>
                  )}

                  {/* หัวการ์ด (จับลากได้) */}
                  <div
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).closest('button')) return;
                      e.preventDefault();
                      setDraggingId(node.id);
                      dragStateRef.current = {
                        id: node.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: pos.x,
                        origY: pos.y,
                      };
                    }}
                    className="flex cursor-grab items-start justify-between gap-1.5 pb-1.5 active:cursor-grabbing"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-1.5">
                      {isFolder ? (
                        <Folder className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
                      ) : node.kind === 'NOTE' ? (
                        <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      ) : node.kind === 'SUBNOTE' ? (
                        <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                      ) : node.kind === 'PHOTO' ? (
                        <Camera className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                      ) : (
                        <GitBranch className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                      )}
                      <span className={`font-bold text-stone-950 dark:text-stone-100 leading-snug ${node.done ? 'line-through opacity-60' : ''}`}>
                        {node.title}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {isFolder && rawFolderId && (
                        <button
                          type="button"
                          title={isFolded ? 'กางรายการในแฟ้ม' : 'พับเก็บรายการในแฟ้ม'}
                          aria-label={isFolded ? 'กาง' : 'พับ'}
                          onClick={() =>
                            setCollapsedFolders((prev) => ({
                              ...prev,
                              [rawFolderId]: !prev[rawFolderId],
                            }))
                          }
                          className="inline-flex h-7 items-center gap-0.5 rounded-md border border-stone-200 bg-stone-50 px-1.5 text-[11px] font-semibold text-stone-700 hover:bg-emerald-50 hover:text-emerald-900"
                        >
                          {isFolded ? (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              <span>กาง</span>
                            </>
                          ) : (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              <span>พับ</span>
                            </>
                          )}
                        </button>
                      )}
                      {canRemind && (
                        <button
                          type="button"
                          title="ตั้งเตือนจากการ์ดนี้"
                          aria-label="ตั้งเตือนจากการ์ดนี้"
                          onClick={() => {
                            if (onRemindNode) {
                              onRemindNode(node.title, node.subtitle);
                            } else {
                              onNotify(`ตั้งเตือน: ${node.title}`);
                            }
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-stone-200 bg-stone-50 text-amber-600 hover:bg-amber-50 hover:text-amber-800"
                        >
                          <Bell className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canConnectThis && (
                        <button
                          type="button"
                          title="โยงเส้นเชื่อมกับการ์ดอื่น"
                          onClick={() => handleLinkClick(node.id)}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md border text-xs ${
                            isLinkingThis
                              ? 'border-amber-500 bg-amber-100 text-amber-900'
                              : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-emerald-50 hover:text-emerald-900'
                          }`}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {node.kind === 'PHOTO' && node.rawPhoto && canConnectThis && (
                        <button
                          type="button"
                          title="ลบรูป"
                          onClick={() => setPhotoCards((prev) => prev.filter((p) => p.id !== node.rawPhoto!.id))}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-rose-200 bg-rose-50 text-rose-700"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {node.imageUrl && (
                    <img
                      src={node.imageUrl}
                      alt={node.title}
                      className="mb-1.5 h-28 w-full rounded-lg border border-stone-200 object-cover"
                    />
                  )}

                  <p className="line-clamp-2 text-[11px] text-stone-600 dark:text-stone-400">
                    {node.subtitle}
                  </p>

                  {(() => {
                    const createdIso =
                      node.rawNote?.createdAt ||
                      node.rawFolder?.createdAt ||
                      node.rawSubNote?.createdAt ||
                      node.rawLog?.date;
                    const updatedIso = node.rawNote?.updatedAt || node.rawFolder?.updatedAt;
                    const showUpdated =
                      createdIso &&
                      updatedIso &&
                      updatedIso !== createdIso &&
                      Math.abs(new Date(updatedIso).getTime() - new Date(createdIso).getTime()) > 60_000;
                    const alertBadge = getAlertBadgeForNode(node.title, scheduledAlerts);
                    if (!createdIso && !alertBadge) return null;
                    return (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-stone-500 dark:text-stone-400">
                        {createdIso && (
                          <span>
                            สร้าง {formatShortCardTime(createdIso)}
                            {showUpdated ? ` · แก้ ${formatClockOnly(updatedIso)}` : ''}
                          </span>
                        )}
                        {alertBadge && (
                          <span
                            className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                              alertBadge.overdue
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                                : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                            }`}
                          >
                            <Bell className="h-2.5 w-2.5" />
                            <span>{alertBadge.label}</span>
                          </span>
                        )}
                      </div>
                    );
                  })()}

                  {isFolder && childCount > 0 && (
                    <div className="mt-2 space-y-1.5 border-t border-stone-100 pt-1.5 dark:border-stone-800">
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() =>
                          setCollapsedFolders((prev) => ({
                            ...prev,
                            [rawFolderId]: !prev[rawFolderId],
                          }))
                        }
                        className={`flex w-full items-center justify-between rounded-md border px-2 py-1 text-[10.5px] font-bold transition ${
                          isFolded
                            ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                        }`}
                      >
                        <span>
                          {isFolded
                            ? `พับอยู่ ${childCount} รายการ (กดกางลงมา)`
                            : `บันทึกในแฟ้ม (${childCount} รายการ)`}
                        </span>
                        {isFolded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </button>
                      {!isFolded && (
                        <div
                          onPointerDown={(e) => e.stopPropagation()}
                          className="max-h-36 space-y-1 overflow-y-auto pr-0.5"
                        >
                          {folderChildren.map((child) => (
                            <div
                              key={child.id}
                              className="flex items-center gap-1.5 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[10.5px] dark:border-stone-700 dark:bg-stone-800/70"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  if (child.rawNote) void onToggleQuickNoteDone(child.rawNote);
                                  if (child.rawLog) {
                                    const plt = plots.find((p) => p.id === child.rawLog!.plotId);
                                    if (plt && canManagePlot(activeActor, plt)) {
                                      onToggleLogDone(child.rawLog.id);
                                    }
                                  }
                                }}
                                className="shrink-0 text-emerald-700 dark:text-emerald-400"
                                title="ติ๊กเสร็จ/ยังไม่เสร็จ"
                              >
                                {child.done ? (
                                  <CheckSquare className="h-3.5 w-3.5" />
                                ) : (
                                  <Square className="h-3.5 w-3.5 text-stone-400" />
                                )}
                              </button>
                              <span
                                className={`min-w-0 flex-1 truncate font-semibold text-stone-800 dark:text-stone-200 ${
                                  child.done ? 'line-through opacity-60' : ''
                                }`}
                              >
                                {child.title}
                              </span>
                              {child.rawNote && canManageBoardNode(child) && (
                                <button
                                  type="button"
                                  onClick={() => void onMoveQuickNote(child.rawNote!.id, '')}
                                  className="shrink-0 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                                  title="แยกโน้ตออกจากแฟ้มมาวางอิสระบนกระดาน"
                                >
                                  แยกออก
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ปุ่มติ๊กเช็คงานโดยตรงบนการ์ด */}
                  {(node.kind === 'NOTE' || node.kind === 'LOG') && (
                    <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-1.5 dark:border-stone-800">
                      <button
                        type="button"
                        onClick={() => {
                          if (node.rawNote) void onToggleQuickNoteDone(node.rawNote);
                          if (node.rawLog) {
                            const plt = plots.find((p) => p.id === node.rawLog!.plotId);
                            if (plt && canManagePlot(activeActor, plt)) onToggleLogDone(node.rawLog.id);
                          }
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-400"
                      >
                        {node.done ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5 text-stone-400" />}
                        <span>{node.done ? 'ทำเสร็จแล้ว' : 'ติ๊กเสร็จ'}</span>
                      </button>
                      {node.kind === 'NOTE' && node.folderId && (
                        canManageBoardNode(node) && node.rawNote ? (
                          <button
                            type="button"
                            onClick={() => void onMoveQuickNote(node.rawNote!.id, '')}
                            className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 hover:bg-amber-100"
                            title="แยกโน้ตออกจากแฟ้มมาเป็นโน้ตอิสระ"
                          >
                            แยกอิสระ
                          </button>
                        ) : (
                          <span className="truncate max-w-[120px] rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">
                            ในแฟ้ม
                          </span>
                        )
                      )}
                    </div>
                  )}
                  {node.kind === 'SUBNOTE' && node.rawSubNote && (
                    <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-1.5 dark:border-stone-800">
                      <span className="text-[10px] font-semibold text-teal-700 dark:text-teal-300">
                        เชื่อมใต้บันทึก
                      </span>
                      {canManageBoardNode(node) && onDetachSubNote && (
                        <button
                          type="button"
                          onClick={() => void onDetachSubNote(node.rawSubNote!.id, node.rawSubNote!.logId)}
                          className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-900 hover:bg-teal-100"
                          title="แยกโน้ตใต้บันทึกออกมาเป็นโน้ตอิสระ"
                        >
                          แยกอิสระ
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
      </div>

      {/* Modal แปะรูปภาพบนกระดาน */}
      {showPhotoModal && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-3 text-xs dark:border-stone-700 dark:bg-[#141c17]">
            <div className="flex items-center justify-between border-b border-stone-100 pb-2 dark:border-stone-700">
              <h3 className="font-heading text-sm font-bold text-stone-950 dark:text-stone-100">
                แปะรูปภาพลงกระดานและแนบเข้าบันทึก
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowPhotoModal(false);
                  setPendingPhotoDataUrl(null);
                }}
                className="rounded p-1 text-stone-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {pendingPhotoDataUrl && (
              <img
                src={pendingPhotoDataUrl}
                alt="ตัวอย่างรูปภาพที่กำลังแนบ"
                className="max-h-40 w-full rounded-lg border border-stone-200 object-cover dark:border-stone-700"
              />
            )}
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                แนบเข้าบันทึก / โน้ตไหน <span className="text-rose-600">*</span>
              </label>
              <select
                value={photoTargetNodeId}
                onChange={(e) => setPhotoTargetNodeId(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              >
                {attachableTargets.length === 0 ? (
                  <option value="">-- ยังไม่มีบันทึกหรือโน้ตที่จัดการได้ --</option>
                ) : (
                  attachableTargets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.kind === 'LOG' ? '📝 บันทึก: ' : '📌 โน้ต: '}
                      {t.title}
                    </option>
                  ))
                )}
              </select>
            </div>
            <Input
              value={photoTitleInput}
              onChange={(e) => setPhotoTitleInput(e.target.value)}
              placeholder="คำอธิบายรูปภาพ เช่น ภาพใบข้าวแปลงเหนือ"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="w-full rounded-lg border border-stone-300 p-1.5 text-xs"
            />
            {pendingPhotoDataUrl && (
              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setShowPhotoModal(false);
                    setPendingPhotoDataUrl(null);
                  }}
                  className="flex-1"
                >
                  ยกเลิก
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!photoTargetNodeId}
                  onClick={handleConfirmAddPhoto}
                  className="flex-1 bg-emerald-800 text-white hover:bg-emerald-900"
                >
                  ยืนยันแนบรูปเข้าบันทึก
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
