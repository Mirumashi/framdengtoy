"use client";

import { Input } from './ui/form-controls';
import {
  formatCompactThaiArea,
  formatDynamicThaiArea,
  findOverlappingPlot,
} from '../utils/plotGeometry';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Edit3,
  Eye,
  GripHorizontal,
  Layers,
  LocateFixed,
  Lock,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Move,
  PanelLeft,
  PanelRight,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Satellite,
  Trash2,
  Undo2,
  Unlock,
  X,
} from 'lucide-react';
import {
  ActorSession,
  FarmPlot,
  LatLngTuple,
  MAP_ALERT_VISIBILITY_META,
  PIN_CATEGORY_META,
  PinCategory,
  VillageServicePin,
  buildGoogleMapsDirectionsUrl,
  canDeleteServicePin,
  canEditServicePin,
  canViewActivityLog,
  canViewMapIssueAlert,
  canViewServicePin,
  createOwnerAvatarSvg,
  createServicePhotoSvg,
} from '../types/thunglom';
import { calculatePolygonAreaThai, useThungLom } from '../context/ThungLomContext';

export type UnifiedMapMode = 'VIEW' | 'PIN_SERVICE' | 'MEASURE_PLOT';
export type PlotViewMode = 'COMMUNITY' | 'MY';

interface UnifiedVillageGisMapProps {
  mode: UnifiedMapMode;
  plotViewMode: PlotViewMode;
  pinCategoryFilter: 'ALL' | PinCategory;
  highlightedVariety?: string;
  plots: FarmPlot[];
  selectedPlot: FarmPlot;
  servicePins: VillageServicePin[];
  selectedPinId: string;
  draftPinLat: number;
  draftPinLng: number;
  draftPinCategory?: PinCategory;
  canApprovePins?: boolean;
  activeActor: ActorSession;
  hasEditPermission: boolean;
  isFrameLocked?: boolean;
  onSelectPlot: (plot: FarmPlot) => void;
  onSelectPin: (pinId: string) => void;
  onApprovePin?: (pinId: string) => void;
  onEditPin?: (pin: VillageServicePin) => void;
  onMovePin?: (pinId: string, lat: number, lng: number) => void;
  onDeletePin?: (pinId: string) => void;
  onReportPin?: (pin: VillageServicePin) => void;
  onReportPlot?: (plot: FarmPlot) => void;
  onModeChange?: (mode: UnifiedMapMode) => void;
  onAddVertexPin?: () => void;
  onUndoPin?: () => void;
  onRedoPin?: () => void;
  onRemoveLastPin?: () => void;
  undoCount?: number;
  redoCount?: number;
  flyToTarget?: { lat: number; lng: number; nonce: number } | null;
  onPickDraftPinLatLng: (lat: number, lng: number) => void;
  onAddVertexAtLatLng: (point: LatLngTuple) => void;
  onInsertVertexAt: (afterIndex: number, point: LatLngTuple) => void;
  onMoveVertex: (vertexIndex: number, newPoint: LatLngTuple) => void;
  onMovePlotByDelta?: (dLat: number, dLng: number) => void;
  onDeleteVertexAt: (vertexIndex: number) => void;
  onCreateNewPlotWithPoints: (
    plotName: string,
    riceVariety: string,
    points: LatLngTuple[]
  ) => Promise<boolean>;
  fullscreenSidePanel?: React.ReactNode;
  mapFloatingPanels?: {
    tools: React.ReactNode;
    plots: React.ReactNode;
    services: React.ReactNode;
  };
}

type BasemapType = 'google-hybrid' | 'esri-satellite' | 'street';

const avatarSvgCache = new Map<string, string>();
const serviceSvgCache = new Map<string, string>();

function getCachedOwnerAvatarSvg(initials: string, bgColor: string, accentColor: string): string {
  const key = `${initials}|${bgColor}|${accentColor}`;
  let cached = avatarSvgCache.get(key);
  if (!cached) {
    cached = createOwnerAvatarSvg(initials, bgColor, accentColor);
    avatarSvgCache.set(key, cached);
  }
  return cached;
}

function getCachedServicePhotoSvg(
  color: string,
  inkColor: string,
  label: string,
  name: string,
  priceRate?: string
): string {
  const key = `${color}|${inkColor}|${label}|${name}|${priceRate ?? ''}`;
  let cached = serviceSvgCache.get(key);
  if (!cached) {
    cached = createServicePhotoSvg(color, inkColor, label, name, priceRate ?? '');
    serviceSvgCache.set(key, cached);
  }
  return cached;
}

export default function UnifiedVillageGisMap({
  mode,
  plotViewMode,
  pinCategoryFilter,
  highlightedVariety = 'ALL',
  plots,
  selectedPlot,
  servicePins,
  selectedPinId,
  draftPinLat,
  draftPinLng,
  draftPinCategory = 'TRACTOR',
  canApprovePins = false,
  activeActor,
  hasEditPermission,
  isFrameLocked = false,
  onSelectPlot,
  onSelectPin,
  onApprovePin,
  onEditPin,
  onMovePin,
  onDeletePin,
  onReportPin,
  onReportPlot,
  onModeChange,
  onAddVertexPin,
  onUndoPin,
  onRedoPin,
  onRemoveLastPin,
  undoCount = 0,
  redoCount = 0,
  flyToTarget = null,
  onPickDraftPinLatLng,
  onAddVertexAtLatLng,
  onInsertVertexAt,
  onMoveVertex,
  onMovePlotByDelta,
  onDeleteVertexAt,
  onCreateNewPlotWithPoints,
  fullscreenSidePanel,
  mapFloatingPanels,
}: UnifiedVillageGisMapProps) {
  const { riceVarieties, issueReports, activityLogs } = useThungLom();
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const plotsLayerRef = useRef<L.LayerGroup | null>(null);
  const verticesLayerRef = useRef<L.LayerGroup | null>(null);
  const servicePinsLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapType>('google-hybrid');
  const [currentZoom, setCurrentZoom] = useState<number>(15);
  const [movingPinId, setMovingPinId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isFloatingMinimized, setIsFloatingMinimized] = useState<boolean>(true);
  const [inspectorSide, setInspectorSide] = useState<'left' | 'right'>('right');
  const [activeFloatingTab, setActiveFloatingTab] = useState<'tools' | 'plots' | 'services'>('tools');
  const [isDrawNewPlotMode, setIsDrawNewPlotMode] = useState<boolean>(false);
  const [isDrawBarFolded, setIsDrawBarFolded] = useState<boolean>(false);
  const [isDrawFormOpen, setIsDrawFormOpen] = useState<boolean>(false);
  const [isMapPinsLocked, setIsMapPinsLocked] = useState<boolean>(false);
  const [isServicePinsCollapsed, setIsServicePinsCollapsed] = useState<boolean>(false);
  const [isMoveWholePlot, setIsMoveWholePlot] = useState<boolean>(false);
  const [isFreehandDraw, setIsFreehandDraw] = useState<boolean>(false);
  const isFreehandDrawingRef = useRef<boolean>(false);
  const [draftPlotPoints, setDraftPlotPoints] = useState<LatLngTuple[]>([]);
  const [draftUndoStack, setDraftUndoStack] = useState<LatLngTuple[][]>([]);
  const [draftRedoStack, setDraftRedoStack] = useState<LatLngTuple[][]>([]);
  const [draftPlotName, setDraftPlotName] = useState<string>('');
  const [draftVariety, setDraftVariety] = useState<string>('KDML105');
  const [isCrosshairPinMoveMode, setIsCrosshairPinMoveMode] = useState<boolean>(false);
  const [pickedCrosshairVertexIdx, setPickedCrosshairVertexIdx] = useState<number | null>(null);
  const [crosshairLiveLatLng, setCrosshairLiveLatLng] = useState<LatLngTuple | null>(null);
  const [crosshairHint, setCrosshairHint] = useState<string | null>(null);

  const commitDraftPlotPoints = (
    updater: LatLngTuple[] | ((prev: LatLngTuple[]) => LatLngTuple[])
  ) => {
    setDraftPlotPoints((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      setDraftUndoStack((u) => [...u, prev.map((pt) => [pt[0], pt[1]] as LatLngTuple)]);
      setDraftRedoStack([]);
      return next;
    });
  };

  const handleUndoDraft = () => {
    setDraftUndoStack((u) => {
      if (u.length === 0) {
        setDraftPlotPoints((prev) => {
          if (prev.length === 0) return prev;
          setDraftRedoStack((r) => [...r, prev.map((pt) => [pt[0], pt[1]] as LatLngTuple)]);
          return prev.slice(0, -1);
        });
        return u;
      }
      const prevSnap = u[u.length - 1];
      setDraftPlotPoints((curr) => {
        setDraftRedoStack((r) => [...r, curr.map((pt) => [pt[0], pt[1]] as LatLngTuple)]);
        return prevSnap;
      });
      return u.slice(0, -1);
    });
  };

  const handleRedoDraft = () => {
    setDraftRedoStack((r) => {
      if (r.length === 0) return r;
      const nextSnap = r[r.length - 1];
      setDraftPlotPoints((curr) => {
        setDraftUndoStack((u) => [...u, curr.map((pt) => [pt[0], pt[1]] as LatLngTuple)]);
        return nextSnap;
      });
      return r.slice(0, -1);
    });
  };

  const prefersReducedMotion = useReducedMotion();
  const inspectorDragControls = useDragControls();
  const drawBarDragControls = useDragControls();

  const draftArea = useMemo(() => calculatePolygonAreaThai(draftPlotPoints), [draftPlotPoints]);
  const draftOverlapPlot = useMemo(
    () => (isDrawNewPlotMode && draftPlotPoints.length >= 3 ? findOverlappingPlot(draftPlotPoints, plots) : null),
    [isDrawNewPlotMode, draftPlotPoints, plots]
  );
  const liveMeasuredArea = useMemo(
    () => calculatePolygonAreaThai(selectedPlot.points),
    [selectedPlot.points]
  );

  const isMapAlive = (map: L.Map | null): map is L.Map => {
    const el = containerRef.current;
    if (!map || mapRef.current !== map || !el || !el.isConnected) return false;
    const internal = map as unknown as { _loaded?: boolean; _container?: HTMLElement | null };
    return Boolean(internal._loaded && internal._container && internal._container.isConnected);
  };

  const safeInvalidateSize = (map: L.Map | null) => {
    const el = containerRef.current;
    if (!isMapAlive(map) || !el || el.clientWidth <= 0 || el.clientHeight <= 0) return;
    try {
      map.invalidateSize({ animate: false });
    } catch {
      // Ignore transient Leaflet canvas/container teardown races
    }
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t = window.setTimeout(() => {
      safeInvalidateSize(map);
    }, 60);
    return () => window.clearTimeout(t);
  }, [isFullscreen]);

  // ปิดโหมดวาดแปลงใหม่/ย้ายหมุดตามเป้าอัตโนมัติเมื่อสลับออกจาก MEASURE_PLOT
  useEffect(() => {
    if (mode !== 'MEASURE_PLOT') {
      if (isDrawNewPlotMode) {
        setIsDrawNewPlotMode(false);
        setDraftPlotPoints([]);
        setDraftUndoStack([]);
        setDraftRedoStack([]);
      }
      if (isCrosshairPinMoveMode) {
        setIsCrosshairPinMoveMode(false);
        setPickedCrosshairVertexIdx(null);
        setCrosshairLiveLatLng(null);
        setCrosshairHint(null);
      }
    }
  }, [mode, isDrawNewPlotMode, isCrosshairPinMoveMode]);

  const visiblePlots = useMemo(() => {
    if (plotViewMode === 'MY') {
      return plots.filter(
        (p) => p.memberId === activeActor.memberId || p.userId === activeActor.userId
      );
    }
    return plots;
  }, [plots, plotViewMode, activeActor.memberId, activeActor.userId]);

  const visibleServicePins = useMemo(() => {
    return servicePins.filter((p) => {
      if (p.approvalStatus === 'REJECTED') return false;
      if (!canViewServicePin(activeActor, p)) return false;
      if (pinCategoryFilter !== 'ALL' && p.category !== pinCategoryFilter) return false;
      return true;
    });
  }, [servicePins, pinCategoryFilter, activeActor]);

  const stateRef = useRef({
    mode,
    movingPinId,
    isDrawNewPlotMode,
    isMapPinsLocked,
    isFreehandDraw,
    isCrosshairPinMoveMode,
    pickedCrosshairVertexIdx,
    hasEditPermission,
    isFrameLocked,
    selectedPlotId: selectedPlot.id,
    canApprovePins,
    onSelectPlot,
    onSelectPin,
    onApprovePin,
    onEditPin,
    onMovePin,
    onDeletePin,
    onReportPin,
    onReportPlot,
    onPickDraftPinLatLng,
    onAddVertexAtLatLng,
    onInsertVertexAt,
    onMoveVertex,
    onMovePlotByDelta,
    onDeleteVertexAt,
    onUndoPin,
    onRedoPin,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      movingPinId,
      isDrawNewPlotMode,
      isMapPinsLocked,
      isFreehandDraw,
      isCrosshairPinMoveMode,
      pickedCrosshairVertexIdx,
      hasEditPermission,
      isFrameLocked,
      selectedPlotId: selectedPlot.id,
      canApprovePins,
      onSelectPlot,
      onSelectPin,
      onApprovePin,
      onEditPin,
      onMovePin,
      onDeletePin,
      onReportPin,
      onReportPlot,
      onPickDraftPinLatLng,
      onAddVertexAtLatLng,
      onInsertVertexAt,
      onMoveVertex,
      onMovePlotByDelta,
      onDeleteVertexAt,
      onUndoPin,
      onRedoPin,
    };
  }, [
    mode,
    movingPinId,
    isDrawNewPlotMode,
    isMapPinsLocked,
    isFreehandDraw,
    isCrosshairPinMoveMode,
    pickedCrosshairVertexIdx,
    hasEditPermission,
    isFrameLocked,
    selectedPlot.id,
    canApprovePins,
    onSelectPlot,
    onSelectPin,
    onApprovePin,
    onEditPin,
    onMovePin,
    onDeletePin,
    onReportPin,
    onReportPlot,
    onPickDraftPinLatLng,
    onAddVertexAtLatLng,
    onInsertVertexAt,
    onMoveVertex,
    onDeleteVertexAt,
    onUndoPin,
    onRedoPin,
  ]);

  // คีย์ลัด Ctrl+Z ย้อนหมุด / Ctrl+Y หรือ Ctrl+Shift+Z ทำซ้ำ / Esc ย่อแมพหรือพับแถบวาด (เว้นตอนพิมพ์ในช่องข้อความ)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.key === 'Escape') {
        if (stateRef.current.isDrawNewPlotMode) {
          setIsDrawBarFolded((prev) => !prev);
          return;
        }
        setIsFullscreen(false);
        return;
      }

      if (!(e.ctrlKey || e.metaKey)) return;

      const key = e.key.toLowerCase();
      const st = stateRef.current;
      if (key === 'z' && !e.shiftKey) {
        if (st.isDrawNewPlotMode) {
          e.preventDefault();
          handleUndoDraft();
          return;
        }
        if (st.mode === 'MEASURE_PLOT' && st.hasEditPermission && st.onUndoPin) {
          e.preventDefault();
          st.onUndoPin();
        }
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        if (st.isDrawNewPlotMode) {
          e.preventDefault();
          handleRedoDraft();
          return;
        }
        if (st.mode === 'MEASURE_PLOT' && st.hasEditPermission && st.onRedoPin) {
          e.preventDefault();
          st.onRedoPin();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 1. สร้างแผนที่ Leaflet จริง (เปิด preferCanvas + guard _ctx กัน error clearRect เมื่อ unmount/resize)
  useEffect(() => {
    const containerEl = containerRef.current;
    if (!containerEl || !containerEl.isConnected || mapRef.current) return;

    let isAlive = true;
    const canvasRenderer = L.canvas({ padding: 0.5 });
    const guardedRenderer = canvasRenderer as unknown as {
      _ctx?: CanvasRenderingContext2D | null;
      _container?: HTMLCanvasElement | null;
      _map?: L.Map | null;
      _redrawRequest?: number | null;
      _clear?: () => void;
      _draw?: () => void;
      _update?: () => void;
      _redraw?: () => void;
    };
    const origClear = guardedRenderer._clear;
    if (origClear) {
      guardedRenderer._clear = function () {
        if (!this._ctx || !this._container) return;
        origClear.call(this);
      };
    }
    const origDraw = guardedRenderer._draw;
    if (origDraw) {
      guardedRenderer._draw = function () {
        if (!this._ctx || !this._container) return;
        origDraw.call(this);
      };
    }
    const origUpdate = guardedRenderer._update;
    if (origUpdate) {
      guardedRenderer._update = function () {
        if (!this._ctx || !this._container || !this._map) return;
        origUpdate.call(this);
      };
    }
    const origRedraw = guardedRenderer._redraw;
    if (origRedraw) {
      guardedRenderer._redraw = function () {
        if (!this._ctx || !this._container || !this._map) {
          this._redrawRequest = null;
          return;
        }
        origRedraw.call(this);
      };
    }

    const map = L.map(containerEl, {
      center: [18.2266, 100.2419],
      zoom: 15,
      maxZoom: 21,
      zoomControl: true,
      preferCanvas: true,
      renderer: canvasRenderer,
    });

    plotsLayerRef.current = L.layerGroup().addTo(map);
    servicePinsLayerRef.current = L.layerGroup().addTo(map);
    verticesLayerRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      const st = stateRef.current;

      if (st.movingPinId && st.onMovePin) {
        st.onMovePin(st.movingPinId, lat, lng);
        setMovingPinId(null);
        return;
      }

      if (st.mode === 'PIN_SERVICE') {
        st.onPickDraftPinLatLng(lat, lng);
        return;
      }

      if (st.mode === 'VIEW') {
        return;
      }

      if (st.isCrosshairPinMoveMode) {
        const c = map.getCenter();
        const targetPt: LatLngTuple = [Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6))];
        if (st.pickedCrosshairVertexIdx !== null) {
          const pickedIdx = st.pickedCrosshairVertexIdx;
          if (st.isDrawNewPlotMode) {
            commitDraftPlotPoints((prev) =>
              prev.map((item, i) => (i === pickedIdx ? targetPt : item))
            );
            setPickedCrosshairVertexIdx(null);
            setCrosshairLiveLatLng(null);
            setCrosshairHint(`วางหมุด #${pickedIdx + 1} เรียบร้อยแล้ว — เลือกหมุดอื่นหรือกดเสร็จสิ้น`);
          } else if (st.hasEditPermission && !st.isMapPinsLocked) {
            st.onMoveVertex(pickedIdx, targetPt);
            setPickedCrosshairVertexIdx(null);
            setCrosshairLiveLatLng(null);
            setCrosshairHint(`วางหมุด #${pickedIdx + 1} เรียบร้อยแล้ว — เลือกหมุดอื่นหรือกดเสร็จสิ้น`);
          }
        } else {
          setCrosshairHint('เลื่อนเป้าตรงกลางไปที่ตัวหมุดแล้วคลิกที่หมุดเพื่อจับย้าย');
        }
        return;
      }

      if (st.isDrawNewPlotMode) {
        if (!st.isFreehandDraw) {
          commitDraftPlotPoints((prev) => [...prev, [lat, lng]]);
        }
        return;
      }

      if (st.hasEditPermission && !st.isMapPinsLocked) {
        st.onAddVertexAtLatLng([lat, lng]);
      }
    });

    map.on('move', () => {
      if (!isAlive) return;
      const st = stateRef.current;
      if (st.mode === 'MEASURE_PLOT' && st.isCrosshairPinMoveMode && st.pickedCrosshairVertexIdx !== null) {
        const c = map.getCenter();
        setCrosshairLiveLatLng([Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6))]);
      }
    });

    mapRef.current = map;
    if (
      flyToTarget &&
      Number.isFinite(flyToTarget.lat) &&
      Number.isFinite(flyToTarget.lng)
    ) {
      map.setView([flyToTarget.lat, flyToTarget.lng], 16);
    }
    map.on('zoomend', () => {
      if (!isAlive) return;
      setCurrentZoom(map.getZoom());
    });

    let resizeRafId: number | null = null;
    const ro = new ResizeObserver(() => {
      if (!isAlive || resizeRafId !== null) return;
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = null;
        if (!isAlive) return;
        safeInvalidateSize(map);
      });
    });
    ro.observe(containerEl);

    const rafId = window.requestAnimationFrame(() => {
      if (!isAlive) return;
      safeInvalidateSize(map);
    });

    return () => {
      isAlive = false;
      window.cancelAnimationFrame(rafId);
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
      }
      ro.disconnect();
      if (guardedRenderer._redrawRequest) {
        window.cancelAnimationFrame(guardedRenderer._redrawRequest);
        guardedRenderer._redrawRequest = null;
      }
      try {
        plotsLayerRef.current?.clearLayers();
        servicePinsLayerRef.current?.clearLayers();
        verticesLayerRef.current?.clearLayers();
        draftLayerRef.current?.clearLayers();
        if (tileLayerRef.current) {
          map.removeLayer(tileLayerRef.current);
        }
        map.stop();
        map.off();
        map.remove();
      } catch {
        // Ignore Leaflet teardown errors when container is already detached
      }
      mapRef.current = null;
      tileLayerRef.current = null;
      plotsLayerRef.current = null;
      servicePinsLayerRef.current = null;
      verticesLayerRef.current = null;
      draftLayerRef.current = null;
    };
  }, []);

  // 2. ชั้นแผนที่พื้นหลัง (ตั้งค่า maxNativeZoom ป้องกันกรอบเทาเมื่อซูมใกล้)
  useEffect(() => {
    const map = mapRef.current;
    if (!isMapAlive(map)) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const cfg: Record<BasemapType, { url: string; maxNativeZoom: number; attribution: string }> = {
      'google-hybrid': {
        url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
        maxNativeZoom: 19,
        attribution: '&copy; Google Satellite — บ้านทุ่งล้อม หมู่ที่ 9',
      },
      'esri-satellite': {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        maxNativeZoom: 17,
        attribution: 'Tiles &copy; Esri',
      },
      street: {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        maxNativeZoom: 18,
        attribution: '&copy; OpenStreetMap contributors',
      },
    };

    const current = cfg[basemap];
    tileLayerRef.current = L.tileLayer(current.url, {
      maxNativeZoom: current.maxNativeZoom,
      maxZoom: 21,
      attribution: current.attribution,
    }).addTo(map);
  }, [basemap]);

  // ปิด doubleClickZoom เมื่อวาดแปลงใหม่
  useEffect(() => {
    const map = mapRef.current;
    if (!isMapAlive(map)) return;
    if (isDrawNewPlotMode) {
      map.doubleClickZoom.disable();
    } else {
      map.doubleClickZoom.enable();
    }
    const rafId = window.requestAnimationFrame(() => {
      safeInvalidateSize(map);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isDrawNewPlotMode, mode]);

  // 3. วาดแปลงนาทั้งหมด + แสดง "รูปโปรไฟล์เจ้าของแปลง" กลางแปลงนาทุกแปลง (รวมกลุ่มตามอำเภอ→จังหวัดเมื่อซูมออกไกล)
  useEffect(() => {
    const layer = plotsLayerRef.current;
    const map = mapRef.current;
    if (!layer || !isMapAlive(map)) return;
    layer.clearLayers();

    // กรณีซูมออกไกล (<= 12): รวมแปลงนาและหมุดบริการเป็นป้ายพื้นที่ เรียงจาก อำเภอ → จังหวัด เพื่อไม่ให้รกจอ
    if (currentZoom <= 12 && !isDrawNewPlotMode) {
      const cellDeg = currentZoom <= 10 ? 0.55 : 0.14;
      const groups = new Map<
        string,
        {
          latSum: number;
          lngSum: number;
          pointCount: number;
          plotCount: number;
          pinCount: number;
          labelHint: string;
        }
      >();

      const extractDistrictProvince = (text?: string): string | null => {
        if (!text) return null;
        const dist = text.match(/(?:อ\.|อำเภอ)\s*([^\s,]+)/)?.[1];
        const prov = text.match(/(?:จ\.|จังหวัด)\s*([^\s,]+)/)?.[1];
        if (currentZoom <= 10) return prov ? `จ.${prov}` : null;
        if (dist && prov) return `อ.${dist} จ.${prov}`;
        if (dist) return `อ.${dist}`;
        if (prov) return `จ.${prov}`;
        return null;
      };

      const addToGroup = (lat: number, lng: number, kind: 'PLOT' | 'PIN', hint?: string) => {
        const key = `${Math.round(lat / cellDeg)}:${Math.round(lng / cellDeg)}`;
        const existing = groups.get(key) ?? {
          latSum: 0,
          lngSum: 0,
          pointCount: 0,
          plotCount: 0,
          pinCount: 0,
          labelHint: '',
        };
        existing.latSum += lat;
        existing.lngSum += lng;
        existing.pointCount += 1;
        if (kind === 'PLOT') existing.plotCount += 1;
        else existing.pinCount += 1;
        if (!existing.labelHint && hint) existing.labelHint = hint;
        groups.set(key, existing);
      };

      visiblePlots.forEach((plot) => {
        if (!plot.points || plot.points.length < 3) return;
        const b = L.latLngBounds(plot.points as L.LatLngExpression[]).getCenter();
        addToGroup(b.lat, b.lng, 'PLOT', extractDistrictProvince(plot.name) ?? '');
      });
      visibleServicePins.forEach((pin) => {
        if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lng)) return;
        addToGroup(
          pin.lat,
          pin.lng,
          'PIN',
          extractDistrictProvince(`${pin.description || ''} ${pin.name || ''}`) ?? ''
        );
      });

      groups.forEach((g) => {
        if (g.pointCount === 0) return;
        const cLat = g.latSum / g.pointCount;
        const cLng = g.lngSum / g.pointCount;
        const isThungLomArea =
          Math.abs(cLat - 18.23) < 0.35 && Math.abs(cLng - 100.22) < 0.35;
        const defaultLabel =
          currentZoom <= 10
            ? isThungLomArea
              ? 'จ.แพร่'
              : 'พื้นที่ใกล้เคียง'
            : isThungLomArea
              ? 'อ.เมืองแพร่ จ.แพร่'
              : 'เขตชุมชน';
        const areaTitle = g.labelHint || defaultLabel;
        const summaryParts: string[] = [];
        if (g.plotCount > 0) summaryParts.push(`${g.plotCount} แปลง`);
        if (g.pinCount > 0) summaryParts.push(`${g.pinCount} หมุด`);

        const safeAreaTitle = areaTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const safeSummary = summaryParts.join(' • ').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const clusterIcon = L.divIcon({
          className: 'thunglom-area-cluster-badge',
          html: `<div style="display:inline-flex;flex-direction:column;align-items:center;gap:2px;padding:6px 12px;border-radius:9999px;background:rgba(20,32,24,0.94);color:#f8fafc;border:2px solid #4ade80;box-shadow:0 6px 18px rgba(0,0,0,0.35);white-space:nowrap;cursor:pointer;">
            <span style="font-size:12px;font-weight:800;letter-spacing:0.01em;">📍 ${safeAreaTitle}</span>
            <span style="font-size:10px;font-weight:700;color:#bbf7d0;">${safeSummary}</span>
          </div>`,
          iconSize: [160, 46],
          iconAnchor: [80, 23],
        });

        const clusterMarker = L.marker([cLat, cLng], { icon: clusterIcon });
        clusterMarker.on('click', () => {
          map.flyTo([cLat, cLng], currentZoom <= 10 ? 12 : 15, { duration: 0.55 });
        });
        clusterMarker.addTo(layer);
      });
      return;
    }

    visiblePlots.forEach((plot) => {
      if (!plot.points || plot.points.length < 3) return;
      const isSelected = plot.id === selectedPlot.id && !isDrawNewPlotMode;
      const isMine =
        plot.memberId === activeActor.memberId || plot.userId === activeActor.userId;

      const plotActiveAlerts = issueReports
        .filter(
          (iss) =>
            iss.plotId === plot.id &&
            iss.status !== 'แก้ไขแล้ว' &&
            iss.workflowStage !== 'RESOLVED' &&
            canViewMapIssueAlert(activeActor, iss, plot)
        )
        .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
      const hasActiveAlert = plotActiveAlerts.length > 0;
      const canViewApprovalBadge =
        isMine || ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(activeActor.role);
      const isPendingApproval = plot.approvalStatus === 'PENDING' && canViewApprovalBadge;
      const isRejectedApproval = plot.approvalStatus === 'REJECTED' && canViewApprovalBadge;

      const oldestAlert = plotActiveAlerts[0];
      const getShortIssueStepLabel = (iss: typeof oldestAlert): string => {
        if (!iss) return 'รับเรื่อง';
        const pendingCustom = (iss.customSteps ?? []).find((s) => s.status !== 'DONE');
        if (pendingCustom?.title) return pendingCustom.title.slice(0, 14);
        if (iss.workflowStage === 'IN_PROGRESS' || iss.status === 'กำลังตรวจสอบ') return 'กำลังแก้';
        if (iss.workflowStage === 'ESCALATED_TO_EXECUTIVES') return 'ส่งต่อประธาน';
        if (iss.workflowStage === 'MEMBER_REVIEWED') return 'สมาชิกตรวจ';
        return 'รับเรื่อง';
      };

      const plotLogs = activityLogs
        .filter((log) => log.plotId === plot.id && canViewActivityLog(activeActor, plot, log))
        .slice(0, 3);

      const isVarietyFiltered = Boolean(highlightedVariety && highlightedVariety !== 'ALL');
      const matchesVariety =
        !isVarietyFiltered ||
        plot.riceVariety.toUpperCase() === highlightedVariety.toUpperCase();

      const polygon = L.polygon(plot.points as L.LatLngExpression[], {
        color: isSelected
          ? '#ffffff'
          : isRejectedApproval
          ? '#991b1b'
          : isPendingApproval
          ? '#f59e0b'
          : hasActiveAlert
          ? '#dc2626'
          : plot.strokeColor || plot.color || '#1b5e20',
        weight:
          isSelected || (isVarietyFiltered && matchesVariety)
            ? 3.5
            : isPendingApproval || isRejectedApproval || hasActiveAlert
            ? 3
            : 2,
        opacity: isVarietyFiltered && !matchesVariety ? 0.25 : 1,
        fillColor: plot.color || '#1b5e20',
        fillOpacity:
          isVarietyFiltered && !matchesVariety
            ? 0.08
            : isSelected || (isVarietyFiltered && matchesVariety)
            ? 0.44
            : 0.26,
        dashArray: isSelected ? undefined : isPendingApproval ? '6 4' : '4 3',
        interactive: !isDrawNewPlotMode,
      });

      const alertTooltipHtml = hasActiveAlert
        ? `<div class="thunglom-popup-danger" style="margin-top:3px;font-size:11px;font-weight:700;">🔴 ${getShortIssueStepLabel(oldestAlert)}${
            plotActiveAlerts.length > 1 ? ` +${plotActiveAlerts.length - 1}` : ''
          }</div>`
        : '';
      const approvalTooltipHtml = isPendingApproval
        ? `<div style="margin-top:2px;font-size:11px;font-weight:700;color:#d97706;">🟡 รออนุมัติแปลง</div>`
        : isRejectedApproval
        ? `<div style="margin-top:2px;font-size:11px;font-weight:700;color:#991b1b;">⚠ ต้องแก้แปลง</div>`
        : '';

      polygon.bindTooltip(
        `<div style="font-family:sans-serif;line-height:1.35;min-width:165px;">
          <div style="font-weight:700;color:var(--ink-primary);font-size:12px;">${plot.name}</div>
          <div class="thunglom-popup-green" style="font-size:11px;font-weight:600;">เจ้าของ: ${plot.ownerName}${
            isMine ? ' • แปลงของท่าน' : ''
          }</div>
          <div style="color:var(--ink-secondary);font-size:11px;">${plot.rai} ไร่ ${plot.ngan} งาน ${plot.wah} ตร.ว. • พันธุ์ ${plot.riceVariety}</div>
          ${approvalTooltipHtml}
          ${alertTooltipHtml}
        </div>`,
        { sticky: true, direction: 'top', className: 'thunglom-plot-tooltip' }
      );

      polygon.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        const lat = Number(ev.latlng.lat.toFixed(6));
        const lng = Number(ev.latlng.lng.toFixed(6));
        const st = stateRef.current;

        // หากอยู่ในโหมดปักหมุดบริการ คลิกตรงไหนบนแผนที่ (รวมถึงบนแปลงนา) ให้ย้ายจุดวงๆ ที่จะปักหมุดทันที
        if (st.mode === 'PIN_SERVICE') {
          st.onPickDraftPinLatLng(lat, lng);
          return;
        }

        if (st.mode === 'VIEW') {
          st.onSelectPlot(plot);
          return;
        }

        // หากอยู่ในโหมดวาดแปลงนาใหม่ ให้เพิ่มจุดมุมแปลงใหม่
        if (st.isDrawNewPlotMode) {
          if (!st.isFreehandDraw) {
            setDraftPlotPoints((prev) => [...prev, [lat, lng]]);
          }
          return;
        }

        // หากอยู่ในโหมดวัดพื้นที่และคลิกบนแปลงที่เลือกอยู่แล้วและมีสิทธิ์แก้ไข (และไม่ได้ล็อกหมุด) ให้ปักหมุดมุมเพิ่มบนแปลงนั้น
        if (plot.id === st.selectedPlotId && st.hasEditPermission && !st.isMapPinsLocked) {
          st.onAddVertexAtLatLng([lat, lng]);
          return;
        }

        st.onSelectPlot(plot);
      });

      polygon.addTo(layer);

      // รูปโปรไฟล์เจ้าของแปลงนา (Avatar วงกลม + ป้ายชื่อสั้น + จุดแดงแจ้งปัญหาถ้ามีสิทธิ์เห็น) ตรงกลางแปลงนา
      const center = polygon.getBounds().getCenter();
      const shortName = plot.ownerName.replace(/^(นาย|นางสาว|นาง)/, '').split(' ')[0];
      const avatarSrc =
        plot.profilePhoto ||
        getCachedOwnerAvatarSvg(shortName.slice(0, 2), plot.color || '#1b5e20', '#2e7d32');

      const redAlertDotHtml = hasActiveAlert
        ? `<span title="มีแจ้งปัญหา/ขอความช่วยเหลือ" style="position:absolute;top:-3px;right:-3px;width:14px;height:14px;border-radius:999px;background:#ef4444;border:2.5px solid #ffffff;box-shadow:0 0 0 4px rgba(239,68,68,0.42);"></span>`
        : '';

      const liveMetaMap: Record<string, { label: string; color: string; pulse: boolean }> = {
        WORKING: { label: 'กำลังทำงาน', color: '#22c55e', pulse: true },
        CONSULTING: { label: 'กำลังปรึกษา', color: '#38bdf8', pulse: true },
        MEETING: { label: 'กำลังประชุม', color: '#fbbf24', pulse: true },
        BUSY: { label: 'ไม่ว่าง', color: '#f43f5e', pulse: false },
      };
      const liveInfo = !hasActiveAlert && plot.liveStatus && plot.liveStatus !== 'IDLE'
        ? liveMetaMap[plot.liveStatus]
        : null;
      const liveDotHtml = liveInfo
        ? `<span title="${liveInfo.label}" style="position:absolute;top:-2px;right:-2px;width:10px;height:10px;border-radius:999px;background:${liveInfo.color};border:2px solid #ffffff;${liveInfo.pulse ? 'animation:pulse 2.4s cubic-bezier(0.4,0,0.6,1) infinite;' : ''}"></span>`
        : '';
      const liveLabelHtml =
        liveInfo && (currentZoom >= 15 || isSelected)
          ? `<div style="margin-top:2px;background:rgba(15,23,18,0.88);color:#f8fafc;border:1px solid ${liveInfo.color};border-radius:999px;padding:0 6px;font-size:9px;font-weight:700;white-space:nowrap;">${liveInfo.label}</div>`
          : '';

      const profileIcon = L.divIcon({
        className: 'thunglom-plot-profile-pin',
        html: `<div style="width:96px;height:70px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;${isVarietyFiltered && !matchesVariety ? 'opacity:0.35;' : ''}">
          <div style="position:relative;width:36px;height:36px;">
            <div style="width:36px;height:36px;border-radius:999px;overflow:hidden;border:2.5px solid ${
              hasActiveAlert ? '#ef4444' : isSelected ? '#fde047' : '#ffffff'
            };box-shadow:0 3px 10px rgba(0,0,0,0.42);background:${plot.color || '#1b5e20'};">
              <img src="${avatarSrc}" alt="${shortName}" style="width:100%;height:100%;object-fit:cover;display:block;" />
            </div>
            ${redAlertDotHtml || liveDotHtml}
          </div>
          <div style="margin-top:2px;background:${
            hasActiveAlert ? '#991b1b' : isMine ? '#14532d' : 'rgba(255,255,255,0.95)'
          };color:${
            hasActiveAlert || isMine ? '#ffffff' : '#1c241e'
          };border:1.5px solid ${
            hasActiveAlert ? '#ef4444' : plot.color || '#1b5e20'
          };border-radius:999px;padding:1px 7px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.28);">
            ${hasActiveAlert ? '🔴 ' : ''}${shortName} • ${formatCompactThaiArea(plot.rai, plot.ngan, plot.wah)}
          </div>
          ${liveLabelHtml}
        </div>`,
        iconSize: [96, 70],
        iconAnchor: [48, 35],
      });

      const avatarMarker = L.marker(center, {
        icon: profileIcon,
        interactive: !isDrawNewPlotMode,
      });

      const gpsUrl = buildGoogleMapsDirectionsUrl(center.lat, center.lng);
      const alertPopupSection = hasActiveAlert
        ? `<div class="thunglom-popup-alert-box" style="margin-top:6px;padding:6px 8px;border-radius:8px;">
            <div class="thunglom-popup-alert-title" style="font-size:11px;font-weight:700;">🔴 แจ้งปัญหา/ขอความช่วยเหลือ</div>
            ${plotActiveAlerts
              .slice(0, 2)
              .map(
                (iss) =>
                  `<div style="font-size:11px;margin-top:2px;">• ${iss.issueType} (${iss.status}) <span style="opacity:0.85;">[${
                    MAP_ALERT_VISIBILITY_META[iss.mapAlertVisibility ?? 'MEMBERS'].shortLabel
                  }]</span></div>`
              )
              .join('')}
          </div>`
        : '';

      const logsPopupSection =
        plotLogs.length > 0
          ? `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:var(--surface-subtle);border:1px solid var(--border-hairline);">
              <div style="font-size:11px;font-weight:700;color:var(--ink-primary);margin-bottom:2px;">บันทึกแปลงนาล่าสุด</div>
              ${plotLogs
                .map(
                  (lg) =>
                    `<div style="font-size:11px;color:var(--ink-secondary);">${lg.done ? '✅' : '⏳'} ${lg.title} <span style="color:var(--ink-muted);">(${lg.date})</span></div>`
                )
                .join('')}
            </div>`
          : `<div style="margin-top:6px;font-size:11px;color:var(--ink-secondary);">ยังไม่มีบันทึกแปลงนาที่เปิดดูได้</div>`;

      const plotPopupEl = document.createElement('div');
      plotPopupEl.style.cssText = 'font-family:sans-serif;min-width:235px;max-width:280px;line-height:1.4;color:var(--ink-primary);';
      plotPopupEl.innerHTML = `
        <div style="font-weight:800;font-size:13px;color:var(--ink-primary);">${plot.name}</div>
        <div style="font-size:11px;color:var(--ink-secondary);margin-top:2px;">เจ้าของ: <strong style="color:var(--ink-primary);">${plot.ownerName}</strong></div>
        <div style="font-size:11px;color:var(--ink-secondary);">พันธุ์ข้าว: <strong style="color:var(--ink-primary);">${plot.riceVariety}</strong> • ${plot.rai} ไร่ ${plot.ngan} งาน ${plot.wah} ตร.ว.</div>
        <div style="font-size:10px;color:var(--ink-muted);margin-top:1px;">พิกัด: ${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}</div>
        ${alertPopupSection}
        ${logsPopupSection}
        <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">
          <a href="${gpsUrl}" target="_blank" rel="noopener noreferrer" style="flex:1;text-align:center;background:#1d4ed8;color:#ffffff;font-size:11px;font-weight:700;padding:6px 8px;border-radius:6px;text-decoration:none;">นำทาง GPS ไปแปลงนา</a>
          <a href="/checklists?plotId=${plot.id}" style="flex:1;text-align:center;background:#15803d;color:#ffffff;font-size:11px;font-weight:700;padding:6px 8px;border-radius:6px;text-decoration:none;">เปิดบันทึกแปลง</a>
        </div>
      `;
      if (stateRef.current.onReportPlot) {
        const reportPlotBtn = document.createElement('button');
        reportPlotBtn.type = 'button';
        reportPlotBtn.textContent = 'รายงานแปลงนา';
        reportPlotBtn.className = 'thunglom-popup-report-btn';
        reportPlotBtn.style.cssText =
          'margin-top:6px;width:100%;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;';
        reportPlotBtn.onclick = (e) => {
          e.stopPropagation();
          avatarMarker.closePopup();
          stateRef.current.onReportPlot?.(plot);
        };
        plotPopupEl.appendChild(reportPlotBtn);
      }

      avatarMarker.bindPopup(plotPopupEl, {
        maxWidth: 300,
        autoPanPaddingTopLeft: L.point(16, 68),
        autoPanPaddingBottomRight: L.point(16, 80),
      });

      avatarMarker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        const st = stateRef.current;
        if (st.isDrawNewPlotMode) {
          setDraftPlotPoints((prev) => [
            ...prev,
            [Number(ev.latlng.lat.toFixed(6)), Number(ev.latlng.lng.toFixed(6))],
          ]);
          return;
        }
        st.onSelectPlot(plot);
        avatarMarker.openPopup();
      });
      avatarMarker.addTo(layer);
    });
  }, [
    visiblePlots,
    visibleServicePins,
    currentZoom,
    highlightedVariety,
    selectedPlot.id,
    activeActor,
    issueReports,
    activityLogs,
    isDrawNewPlotMode,
    isMoveWholePlot,
  ]);

  // เลื่อนแผนที่ไปยังแปลงนาที่เลือกอัตโนมัติ (เช่น เมื่อกดดูแปลงนาจากหน้าบันทึกหรือแจ้งปัญหา)
  useEffect(() => {
    const map = mapRef.current;
    if (!isMapAlive(map) || !selectedPlot?.points?.length) return;
    const bounds = L.latLngBounds(selectedPlot.points as L.LatLngExpression[]);
    if (bounds.isValid()) {
      map.panTo(bounds.getCenter(), { animate: true });
    }
  }, [selectedPlot.id]);

  // เลื่อนแผนที่ไปยังพิกัดจากลิงก์ Google Maps (หาที่แปลงนา)
  useEffect(() => {
    const map = mapRef.current;
    if (!isMapAlive(map) || !flyToTarget) return;
    if (Number.isFinite(flyToTarget.lat) && Number.isFinite(flyToTarget.lng)) {
      map.flyTo([flyToTarget.lat, flyToTarget.lng], 16, { duration: 0.6 });
    }
  }, [flyToTarget?.nonce]);

  // 4. วาดหมุดบริการหมู่บ้านเป็น "จุดวงๆ (Circular Dot Markers)" แยกสีตามประเภทบริการ + สถานะรอตรวจสอบ/ยืนยันแล้ว
  useEffect(() => {
    const layer = servicePinsLayerRef.current;
    if (!layer || !isMapAlive(mapRef.current)) return;
    layer.clearLayers();

    // เมื่อซูมออกไกล (<= 12) หมุดบริการจะถูกรวมอยู่ในป้ายเขตอำเภอ→จังหวัดแล้ว เพื่อไม่ให้รกจอ
    if (currentZoom <= 12 && !movingPinId) return;

    visibleServicePins.forEach((pin) => {
      const meta = PIN_CATEGORY_META[pin.category] ?? PIN_CATEGORY_META.OTHER;
      const isSelected = pin.id === selectedPinId;
      const isMovingThisPin = pin.id === movingPinId;
      const isPending = pin.approvalStatus === 'PENDING';
      const serviceImg =
        pin.photoUrl ||
        getCachedServicePhotoSvg(meta.color, '#1c241e', meta.label, pin.name, pin.priceRate);

      const canEditPin = canEditServicePin(activeActor, pin);
      const isZoomedInCard = currentZoom >= 17 && !isMovingThisPin && !isServicePinsCollapsed;

      // เมื่อซูมใกล้ (>= 17) แสดงการ์ดรูปภาพ + ชื่อ + ราคาบนแผนที่ทันที; ถ้าซูมไกลแสดงจุดวงกลม
      const size = isMovingThisPin ? 44 : isSelected ? 40 : 34;
      const ring = isMovingThisPin
        ? '4px solid #38bdf8'
        : isSelected
        ? '3.5px solid #fde047'
        : isPending
        ? '3px dashed #f59e0b'
        : '2.5px solid #ffffff';

      const serviceIcon = isZoomedInCard
        ? L.divIcon({
            className: 'thunglom-service-zoom-card',
            html: `<div style="width:152px;border-radius:10px;overflow:hidden;background:#141514;color:#ededed;border:${
              isSelected ? '2px solid #fde047' : '1.5px solid rgba(255,255,255,0.28)'
            };box-shadow:0 6px 18px rgba(0,0,0,0.5);cursor:pointer;font-family:sans-serif;">
              <div style="position:relative;height:68px;width:100%;background:#1c1e1c;">
                <img src="${serviceImg}" alt="${pin.name}" style="width:100%;height:100%;object-fit:cover;display:block;" />
                <span style="position:absolute;top:4px;left:4px;padding:1px 6px;border-radius:999px;background:${meta.color};color:#ffffff;font-size:9.5px;font-weight:700;">${meta.shortLabel}</span>
              </div>
              <div style="padding:5px 7px;line-height:1.25;">
                <div style="font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${pin.name}</div>
                <div style="font-size:10px;font-weight:700;color:#e2b978;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px;">${pin.priceRate}</div>
              </div>
            </div>`,
            iconSize: [152, 108],
            iconAnchor: [76, 54],
          })
        : L.divIcon({
            className: 'thunglom-service-dot-pin',
            html: `<div style="position:relative;width:${size}px;height:${size}px;cursor:${
              mode === 'PIN_SERVICE' && canEditPin ? 'grab' : 'pointer'
            };">
              <div style="width:${size}px;height:${size}px;border-radius:9999px;background:${
                meta.color
              };opacity:${
                isPending ? 0.85 : 1
              };border:${ring};box-shadow:0 3px 10px rgba(0,0,0,0.48);display:flex;align-items:center;justify-content:center;box-sizing:border-box;">
                <svg viewBox="0 0 24 24" width="${Math.round(size * 0.54)}" height="${Math.round(
              size * 0.54
            )}" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${
              meta.svgPath
            }</svg>
              </div>
              ${
                isPending
                  ? `<div style="position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:2px;background:#fffbeb;color:#92400e;border:1.5px solid #f59e0b;border-radius:999px;padding:0 6px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.25);">รอตรวจสอบ</div>`
                  : `<div style="position:absolute;right:-2px;top:-2px;width:13px;height:13px;border-radius:999px;background:#16a34a;border:2px solid #ffffff;box-shadow:0 1px 3px rgba(0,0,0,0.3);"></div>`
              }
            </div>`,
            iconSize: [size, size],
            iconAnchor: [Math.round(size / 2), Math.round(size / 2)],
          });

      const isDraggablePin = isMovingThisPin || (mode === 'PIN_SERVICE' && canEditPin);
      const marker = L.marker([pin.lat, pin.lng], {
        icon: serviceIcon,
        draggable: isDraggablePin,
        zIndexOffset: isMovingThisPin ? 900 : isSelected ? 600 : isPending ? 300 : 100,
      });
      if (isDraggablePin) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          stateRef.current.onMovePin?.(
            pin.id,
            Number(pos.lat.toFixed(6)),
            Number(pos.lng.toFixed(6))
          );
          if (isMovingThisPin) setMovingPinId(null);
        });
      }
      marker.bindTooltip(
        `<div style="font-family:sans-serif;font-size:12px;min-width:185px;line-height:1.4;--pin-accent:${meta.color};">
          <img src="${serviceImg}" alt="${pin.name}" style="width:100%;height:74px;object-fit:cover;border-radius:6px;margin-bottom:4px;display:block;" />
          <div style="font-weight:700;color:var(--ink-primary);">${pin.name}</div>
          <div class="thunglom-popup-price" style="font-weight:700;">${pin.priceRate}</div>
          <div style="color:var(--ink-secondary);">โทร: ${pin.phone}</div>
          <div class="${isPending ? 'thunglom-status-pending' : 'thunglom-status-approved'}" style="margin-top:2px;font-weight:700;">${
            isPending ? 'สถานะ: รอตรวจสอบ (คลิกเพื่อดู/ยืนยัน)' : 'สถานะ: ยืนยันแล้ว'
          }</div>
        </div>`,
        { direction: 'top', offset: [0, -Math.round(size / 2)], className: 'thunglom-plot-tooltip' }
      );

      // Popup เมื่อคลิกที่จุดวงๆ บนแผนที่ (แสดงรูปภาพ ข้อมูลผู้ปักหมุด/ผู้ให้บริการ นำทาง Google Maps รายงาน และลบหมุด)
      const popupEl = document.createElement('div');
      popupEl.style.cssText = `font-family:sans-serif;font-size:12px;min-width:220px;line-height:1.45;color:var(--ink-primary);--pin-accent:${meta.color};`;
      popupEl.innerHTML = `
        <img src="${serviceImg}" alt="${pin.name}" style="width:100%;height:90px;object-fit:cover;border-radius:8px;margin-bottom:6px;display:block;border:1px solid var(--border-hairline);" />
        <div style="font-weight:800;font-size:13px;color:var(--ink-primary);">${pin.name}</div>
        <div class="thunglom-popup-price" style="font-weight:700;margin-top:2px;">${pin.priceRate}</div>
        <div style="color:var(--ink-secondary);font-size:11px;margin-top:3px;">ผู้ให้บริการ: <strong style="color:var(--ink-primary);">${pin.ownerName}</strong> • โทร ${pin.phone}</div>
        <div style="color:var(--ink-secondary);font-size:11px;margin-top:1px;">ผู้ปักหมุด: <strong style="color:var(--ink-primary);">${pin.createdBy || pin.ownerName}</strong></div>
        <div style="margin-top:5px;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;background:${
          isPending ? '#fef3c7' : '#dcfce7'
        };color:${isPending ? '#92400e' : '#166534'};">
          ${
            isPending
              ? 'สถานะ: รอตรวจสอบจากสมาชิก / ประธาน / รองประธาน'
              : `สถานะ: ยืนยันแล้ว${pin.approvedBy ? ` (โดย ${pin.approvedBy})` : ''}`
          }
        </div>
      `;
      const actionsWrap = document.createElement('div');
      actionsWrap.style.cssText = 'margin-top:6px;display:flex;flex-direction:column;gap:4px;';

      if (isPending && stateRef.current.canApprovePins && stateRef.current.onApprovePin) {
        const verifyBtn = document.createElement('button');
        verifyBtn.type = 'button';
        verifyBtn.textContent = '✓ กดยืนยันหมุดบริการนี้';
        verifyBtn.style.cssText =
          'width:100%;background:#15803d;color:#ffffff;border:none;border-radius:6px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;';
        verifyBtn.onclick = (e) => {
          e.stopPropagation();
          marker.closePopup();
          stateRef.current.onApprovePin?.(pin.id);
        };
        actionsWrap.appendChild(verifyBtn);
      }

      const gmapsLink = document.createElement('a');
      gmapsLink.href = buildGoogleMapsDirectionsUrl(pin.lat, pin.lng);
      gmapsLink.target = '_blank';
      gmapsLink.rel = 'noopener noreferrer';
      gmapsLink.textContent = 'เปิดนำทางใน Google Maps';
      gmapsLink.style.cssText =
        'display:block;text-align:center;width:100%;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;text-decoration:none;box-sizing:border-box;';
      actionsWrap.appendChild(gmapsLink);

      if (canEditPin) {
        const editRow = document.createElement('div');
        editRow.style.cssText = 'display:flex;gap:4px;';
        if (stateRef.current.onEditPin) {
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.textContent = 'แก้ไขข้อมูลหมุด';
          editBtn.style.cssText =
            'flex:1;background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;';
          editBtn.onclick = (e) => {
            e.stopPropagation();
            marker.closePopup();
            stateRef.current.onEditPin?.(pin);
          };
          editRow.appendChild(editBtn);
        }
        const moveBtn = document.createElement('button');
        moveBtn.type = 'button';
        moveBtn.textContent = isMovingThisPin ? 'กำลังย้ายหมุด...' : 'ย้ายหมุดบริการ';
        moveBtn.style.cssText = isMovingThisPin
          ? 'flex:1;background:#0284c7;color:#ffffff;border:1px solid #0369a1;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;'
          : 'flex:1;background:#f0f9ff;color:#0369a1;border:1px solid #bae6fd;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;';
        moveBtn.onclick = (e) => {
          e.stopPropagation();
          marker.closePopup();
          setMovingPinId((prev) => (prev === pin.id ? null : pin.id));
        };
        editRow.appendChild(moveBtn);
        actionsWrap.appendChild(editRow);
      }

      const bottomRow = document.createElement('div');
      bottomRow.style.cssText = 'display:flex;gap:4px;';
      if (stateRef.current.onReportPin) {
        const reportBtn = document.createElement('button');
        reportBtn.type = 'button';
        reportBtn.textContent = 'รายงานหมุด';
        reportBtn.style.cssText =
          'flex:1;background:#fffbeb;color:#b45309;border:1px solid #fcd34d;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;';
        reportBtn.onclick = (e) => {
          e.stopPropagation();
          marker.closePopup();
          stateRef.current.onReportPin?.(pin);
        };
        bottomRow.appendChild(reportBtn);
      }

      if (canDeleteServicePin(activeActor, pin) && stateRef.current.onDeletePin) {
        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.textContent = 'ลบหมุดนี้';
        deleteBtn.style.cssText =
          'flex:1;background:#fef2f2;color:#dc2626;border:1px solid #fecaca;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;';
        deleteBtn.onclick = (e) => {
          e.stopPropagation();
          marker.closePopup();
          stateRef.current.onDeletePin?.(pin.id);
        };
        bottomRow.appendChild(deleteBtn);
      }

      if (bottomRow.childElementCount > 0) {
        actionsWrap.appendChild(bottomRow);
      }
      popupEl.appendChild(actionsWrap);
      marker.bindPopup(popupEl, {
        autoPanPaddingTopLeft: L.point(16, 68),
        autoPanPaddingBottomRight: L.point(16, 80),
      });

      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        stateRef.current.onSelectPin(pin.id);
      });
      marker.addTo(layer);
    });
  }, [visibleServicePins, selectedPinId, movingPinId, canApprovePins, activeActor, currentZoom, mode, isServicePinsCollapsed]);

  // 5. หมุดแก้ไขขอบเขตแปลงนา (โหมด MEASURE_PLOT) หรือ "จุดวงๆ ก่อนปักหมุดบริการ" (โหมด PIN_SERVICE)
  useEffect(() => {
    const layer = verticesLayerRef.current;
    if (!layer || !isMapAlive(mapRef.current)) return;
    layer.clearLayers();

    if (mode === 'VIEW') {
      return;
    }

    if (mode === 'PIN_SERVICE') {
      const draftMeta = PIN_CATEGORY_META[draftPinCategory] ?? PIN_CATEGORY_META.TRACTOR;
      const draftPinIcon = L.divIcon({
        className: 'thunglom-draft-service-pin',
        html: `<div style="position:relative;width:56px;height:56px;cursor:grab;">
          <div style="position:absolute;left:27px;top:-8px;width:2px;height:14px;background:#ffffff;box-shadow:0 0 3px rgba(0,0,0,0.9);pointer-events:none;"></div>
          <div style="position:absolute;left:27px;bottom:-8px;width:2px;height:14px;background:#ffffff;box-shadow:0 0 3px rgba(0,0,0,0.9);pointer-events:none;"></div>
          <div style="position:absolute;top:27px;left:-8px;width:14px;height:2px;background:#ffffff;box-shadow:0 0 3px rgba(0,0,0,0.9);pointer-events:none;"></div>
          <div style="position:absolute;top:27px;right:-8px;width:14px;height:2px;background:#ffffff;box-shadow:0 0 3px rgba(0,0,0,0.9);pointer-events:none;"></div>
          <div class="thunglom-draft-pulse" style="position:absolute;inset:2px;border-radius:9999px;background:rgba(220,38,38,0.32);pointer-events:none;"></div>
          <div style="position:absolute;left:10px;top:10px;width:36px;height:36px;border-radius:9999px;background:rgba(220,38,38,0.88);border:2.5px solid #ffffff;box-shadow:0 3px 12px rgba(220,38,38,0.65);display:flex;align-items:center;justify-content:center;box-sizing:border-box;">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${draftMeta.svgPath}</svg>
            <span style="position:absolute;width:4px;height:4px;border-radius:999px;background:#fde047;"></span>
          </div>
          <div style="position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:2px;background:#dc2626;color:#ffffff;border:1.5px solid #ffffff;border-radius:999px;padding:1px 9px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.35);pointer-events:none;">
            จุดที่จะปักหมุด (${draftMeta.shortLabel})
          </div>
        </div>`,
        iconSize: [56, 56],
        iconAnchor: [28, 28],
      });
      const marker = L.marker([draftPinLat, draftPinLng], {
        icon: draftPinIcon,
        draggable: true,
        zIndexOffset: 1000,
      });
      marker.bindTooltip(
        'คลิกบนแผนที่หรือลากจุดวงกลมสีแดงนี้เพื่อเลือกตำแหน่งก่อนกดบันทึกปักหมุด',
        { direction: 'top', offset: [0, -20] }
      );
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        stateRef.current.onPickDraftPinLatLng(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        );
      });
      marker.addTo(layer);
      return;
    }

    if (isDrawNewPlotMode) return;

    const pts = selectedPlot.points;
    const effectivePts =
      isCrosshairPinMoveMode &&
      pickedCrosshairVertexIdx !== null &&
      crosshairLiveLatLng !== null
        ? pts.map<LatLngTuple>((pt, idx) =>
            idx === pickedCrosshairVertexIdx ? crosshairLiveLatLng : pt
          )
        : pts;

    if (
      isCrosshairPinMoveMode &&
      pickedCrosshairVertexIdx !== null &&
      crosshairLiveLatLng !== null &&
      effectivePts.length >= 3
    ) {
      const previewOverlap = findOverlappingPlot(effectivePts, plots, selectedPlot.id);
      L.polygon(effectivePts as L.LatLngExpression[], {
        color: previewOverlap ? '#ef4444' : '#facc15',
        weight: 3,
        dashArray: '6 4',
        fillColor: previewOverlap ? '#ef4444' : '#fde047',
        fillOpacity: 0.22,
        interactive: false,
      }).addTo(layer);
    }

    if (isMoveWholePlot && hasEditPermission && !isMapPinsLocked && pts.length >= 3) {
      const bounds = L.latLngBounds(pts as L.LatLngExpression[]);
      const center = bounds.getCenter();
      const moveIcon = L.divIcon({
        className: 'thunglom-whole-plot-handle',
        html: `<div style="padding:4px 10px;border-radius:999px;background:#1b5e20;color:#ffffff;border:2px solid #ffffff;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.45);cursor:grab;display:flex;align-items:center;gap:4px;">✥ ลากย้ายทั้งแปลง</div>`,
        iconSize: [124, 28],
        iconAnchor: [62, 14],
      });
      const moveMarker = L.marker(center, { icon: moveIcon, draggable: true, zIndexOffset: 900 });
      moveMarker.on('dragend', () => {
        const nextPos = moveMarker.getLatLng();
        const dLat = Number((nextPos.lat - center.lat).toFixed(6));
        const dLng = Number((nextPos.lng - center.lng).toFixed(6));
        if (dLat !== 0 || dLng !== 0) {
          stateRef.current.onMovePlotByDelta?.(dLat, dLng);
        }
      });
      moveMarker.addTo(layer);
    }
    const canDragVertices = hasEditPermission && !isMapPinsLocked && !isCrosshairPinMoveMode;
    effectivePts.forEach((pt, idx) => {
      const isPickedForCrosshair =
        isCrosshairPinMoveMode && pickedCrosshairVertexIdx === idx;
      const pinBg = isPickedForCrosshair
        ? '#f59e0b'
        : isCrosshairPinMoveMode && hasEditPermission && !isMapPinsLocked
          ? '#0284c7'
          : canDragVertices
            ? '#1b5e20'
            : hasEditPermission && isMapPinsLocked
              ? '#b45309'
              : '#4a554c';
      const pinCursor = isCrosshairPinMoveMode
        ? 'pointer'
        : canDragVertices
          ? 'grab'
          : hasEditPermission && isMapPinsLocked
            ? 'not-allowed'
            : 'default';
      const pinRing = isPickedForCrosshair
        ? 'box-shadow:0 0 0 4px rgba(250,204,21,0.55),0 2px 8px rgba(0,0,0,0.55);'
        : 'box-shadow:0 2px 6px rgba(0,0,0,0.45);';
      const pinIcon = L.divIcon({
        className: 'thunglom-vertex-pin',
        html: `<div style="width:${isPickedForCrosshair ? 28 : 24}px;height:${isPickedForCrosshair ? 28 : 24}px;border-radius:999px;background:${pinBg};color:#ffffff;border:2.5px solid #ffffff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;${pinRing}cursor:${pinCursor};">${idx + 1}</div>`,
        iconSize: [isPickedForCrosshair ? 28 : 24, isPickedForCrosshair ? 28 : 24],
        iconAnchor: [isPickedForCrosshair ? 14 : 12, isPickedForCrosshair ? 14 : 12],
      });

      const marker = L.marker(pt as L.LatLngExpression, {
        icon: pinIcon,
        draggable: canDragVertices,
        zIndexOffset: isPickedForCrosshair ? 1000 : 0,
      });

      if (isCrosshairPinMoveMode && hasEditPermission && !isMapPinsLocked) {
        marker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          const map = mapRef.current;
          if (!map) return;
          if (pickedCrosshairVertexIdx === null) {
            const c = map.getCenter();
            const centerPx = map.latLngToContainerPoint(c);
            const pinPx = map.latLngToContainerPoint(pt as L.LatLngExpression);
            const distPx = centerPx.distanceTo(pinPx);
            if (distPx <= 52) {
              setPickedCrosshairVertexIdx(idx);
              setCrosshairLiveLatLng([
                Number(c.lat.toFixed(6)),
                Number(c.lng.toFixed(6)),
              ]);
              setCrosshairHint(
                `จับหมุด #${idx + 1} แล้ว — เลื่อนแผนที่ให้เป้าไปยังจุดใหม่แล้วคลิกหรือกด "วางหมุด"`
              );
            } else {
              map.panTo(pt as L.LatLngExpression, { animate: true });
              setCrosshairHint(
                `เลื่อนเป้าไปที่หมุด #${idx + 1} แล้ว — คลิกที่หมุด #${idx + 1} อีกครั้งเพื่อดึงย้ายตามเป้า`
              );
            }
          } else {
            const c = map.getCenter();
            const targetPt: LatLngTuple = [
              Number(c.lat.toFixed(6)),
              Number(c.lng.toFixed(6)),
            ];
            const pickedIdx = pickedCrosshairVertexIdx;
            stateRef.current.onMoveVertex(pickedIdx, targetPt);
            setPickedCrosshairVertexIdx(null);
            setCrosshairLiveLatLng(null);
            setCrosshairHint(`วางหมุด #${pickedIdx + 1} เรียบร้อยแล้ว — เลือกหมุดอื่นหรือกดเสร็จสิ้น`);
          }
        });
      }

      if (canDragVertices) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          stateRef.current.onMoveVertex(idx, [
            Number(pos.lat.toFixed(6)),
            Number(pos.lng.toFixed(6)),
          ]);
        });

        const popupEl = document.createElement('div');
        popupEl.style.fontFamily = 'sans-serif';
        popupEl.style.fontSize = '12px';
        popupEl.innerHTML = `<div style="font-weight:700;margin-bottom:4px;">หมุดมุมที่ #${idx + 1}</div>`;
        if (pts.length > 3) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.textContent = 'ลบหมุดจุดนี้';
          delBtn.style.cssText =
            'width:100%;background:#dc2626;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;';
          delBtn.onclick = () => {
            marker.closePopup();
            stateRef.current.onDeleteVertexAt(idx);
          };
          popupEl.appendChild(delBtn);
        }
        marker.bindPopup(popupEl, {
        autoPanPaddingTopLeft: L.point(16, 68),
        autoPanPaddingBottomRight: L.point(16, 80),
      });
      } else if (hasEditPermission && isMapPinsLocked) {
        marker.bindTooltip('ล็อกหมุดบนแผนที่อยู่ (กดปลดล็อกที่แถบด้านล่างเพื่อลากจุด)', {
          direction: 'top',
          offset: [0, -10],
        });
      }

      marker.addTo(layer);

      if (canDragVertices && pts.length >= 3) {
        const nextPt = pts[(idx + 1) % pts.length];
        const midLat = Number(((pt[0] + nextPt[0]) / 2).toFixed(6));
        const midLng = Number(((pt[1] + nextPt[1]) / 2).toFixed(6));
        const midIcon = L.divIcon({
          className: 'thunglom-midpoint-pin',
          html: `<div style="width:18px;height:18px;border-radius:999px;background:rgba(255,255,255,0.92);color:#1b5e20;border:1.5px solid #1b5e20;font-size:13px;font-weight:800;line-height:1;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,0.3);cursor:pointer;">+</div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });
        const midMarker = L.marker([midLat, midLng], { icon: midIcon });
        midMarker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          stateRef.current.onInsertVertexAt(idx, [midLat, midLng]);
        });
        midMarker.addTo(layer);
      }
    });
  }, [
    mode,
    draftPinLat,
    draftPinLng,
    draftPinCategory,
    selectedPlot,
    hasEditPermission,
    isMapPinsLocked,
    isFrameLocked,
    isDrawNewPlotMode,
    isMoveWholePlot,
    isCrosshairPinMoveMode,
    pickedCrosshairVertexIdx,
    crosshairLiveLatLng,
    plots,
  ]);

  // 5b. โหมด "ลากตามลูกศร" (Freehand Drag-Draw) เมื่อเปิดวาดแปลงใหม่
  useEffect(() => {
    const map = mapRef.current;
    const el = containerRef.current;
    if (!map || !el) return;

    if (!(mode === 'MEASURE_PLOT' && isDrawNewPlotMode && isFreehandDraw)) {
      map.dragging.enable();
      isFreehandDrawingRef.current = false;
      return;
    }

    map.dragging.disable();

    const toLatLngTuple = (clientX: number, clientY: number): LatLngTuple => {
      const rect = el.getBoundingClientRect();
      const ll = map.containerPointToLatLng(L.point(clientX - rect.left, clientY - rect.top));
      return [Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6))];
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '.thunglom-draft-pin, .leaflet-marker-icon, .leaflet-control, .leaflet-popup, button, input, select, textarea, a'
        )
      ) {
        return;
      }
      isFreehandDrawingRef.current = true;
      const pt = toLatLngTuple(e.clientX, e.clientY);
      setDraftPlotPoints((prev) => [...prev, pt]);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isFreehandDrawingRef.current) return;
      const pt = toLatLngTuple(e.clientX, e.clientY);
      setDraftPlotPoints((prev) => {
        if (prev.length === 0) return [pt];
        const last = prev[prev.length - 1];
        if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 0.00007) {
          return prev;
        }
        return [...prev, pt];
      });
    };

    const stopDraw = () => {
      if (!isFreehandDrawingRef.current) return;
      isFreehandDrawingRef.current = false;
      setDraftPlotPoints((prev) => {
        if (prev.length >= 3) {
          setIsFreehandDraw(false);
        }
        return prev;
      });
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', stopDraw);
    window.addEventListener('pointercancel', stopDraw);

    return () => {
      map.dragging.enable();
      isFreehandDrawingRef.current = false;
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', stopDraw);
      window.removeEventListener('pointercancel', stopDraw);
    };
  }, [mode, isDrawNewPlotMode, isFreehandDraw]);

  // 6. วาดเส้นร่างขณะสร้างแปลงนาใหม่
  useEffect(() => {
    const layer = draftLayerRef.current;
    if (!layer || !isMapAlive(mapRef.current)) return;
    layer.clearLayers();
    if (!isDrawNewPlotMode || draftPlotPoints.length === 0) return;

    const effectiveDraftPts =
      isCrosshairPinMoveMode &&
      pickedCrosshairVertexIdx !== null &&
      crosshairLiveLatLng !== null
        ? draftPlotPoints.map<LatLngTuple>((pt, idx) =>
            idx === pickedCrosshairVertexIdx ? crosshairLiveLatLng : pt
          )
        : draftPlotPoints;

    const liveDraftOverlap =
      effectiveDraftPts.length >= 3 ? findOverlappingPlot(effectiveDraftPts, plots) : null;

    if (effectiveDraftPts.length >= 3) {
      L.polygon(effectiveDraftPts as L.LatLngExpression[], {
        color: liveDraftOverlap ? '#ef4444' : '#f59e0b',
        weight: 3,
        dashArray: '6 4',
        fillColor: liveDraftOverlap ? '#ef4444' : '#22c55e',
        fillOpacity: liveDraftOverlap ? 0.28 : 0.34,
      }).addTo(layer);
    } else if (effectiveDraftPts.length === 2) {
      L.polyline(effectiveDraftPts as L.LatLngExpression[], {
        color: '#f59e0b',
        weight: 3,
        dashArray: '6 4',
      }).addTo(layer);
    }

    effectiveDraftPts.forEach((pt, idx) => {
      const isPickedForCrosshair =
        isCrosshairPinMoveMode && pickedCrosshairVertexIdx === idx;
      const bg = isPickedForCrosshair
        ? '#f59e0b'
        : isCrosshairPinMoveMode
          ? '#0284c7'
          : '#d97706';
      const ring = isPickedForCrosshair
        ? 'box-shadow:0 0 0 4px rgba(250,204,21,0.55),0 2px 8px rgba(0,0,0,0.55);'
        : 'box-shadow:0 2px 6px rgba(0,0,0,0.45);';
      const icon = L.divIcon({
        className: 'thunglom-draft-pin',
        html: `<div style="width:${isPickedForCrosshair ? 28 : 24}px;height:${isPickedForCrosshair ? 28 : 24}px;border-radius:999px;background:${bg};color:#fff;border:2px solid #fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;${ring}cursor:${isCrosshairPinMoveMode ? 'pointer' : 'grab'};">${idx + 1}</div>`,
        iconSize: [isPickedForCrosshair ? 28 : 24, isPickedForCrosshair ? 28 : 24],
        iconAnchor: [isPickedForCrosshair ? 14 : 12, isPickedForCrosshair ? 14 : 12],
      });
      const marker = L.marker(pt as L.LatLngExpression, {
        icon,
        draggable: !isCrosshairPinMoveMode,
        zIndexOffset: isPickedForCrosshair ? 1000 : 0,
      });
      if (isCrosshairPinMoveMode) {
        marker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          const map = mapRef.current;
          if (!map) return;
          if (pickedCrosshairVertexIdx === null) {
            const c = map.getCenter();
            const centerPx = map.latLngToContainerPoint(c);
            const pinPx = map.latLngToContainerPoint(pt as L.LatLngExpression);
            if (centerPx.distanceTo(pinPx) <= 52) {
              setPickedCrosshairVertexIdx(idx);
              setCrosshairLiveLatLng([
                Number(c.lat.toFixed(6)),
                Number(c.lng.toFixed(6)),
              ]);
              setCrosshairHint(
                `จับหมุด #${idx + 1} แล้ว — เลื่อนแผนที่ให้เป้าไปยังจุดใหม่แล้วคลิกหรือกด "วางหมุด"`
              );
            } else {
              map.panTo(pt as L.LatLngExpression, { animate: true });
              setCrosshairHint(
                `เลื่อนเป้าไปที่หมุด #${idx + 1} แล้ว — คลิกที่หมุด #${idx + 1} อีกครั้งเพื่อดึงย้ายตามเป้า`
              );
            }
          } else {
            const c = map.getCenter();
            const targetPt: LatLngTuple = [
              Number(c.lat.toFixed(6)),
              Number(c.lng.toFixed(6)),
            ];
            const pickedIdx = pickedCrosshairVertexIdx;
            commitDraftPlotPoints((prev) =>
              prev.map((item, i) => (i === pickedIdx ? targetPt : item))
            );
            setPickedCrosshairVertexIdx(null);
            setCrosshairLiveLatLng(null);
            setCrosshairHint(`วางหมุด #${pickedIdx + 1} เรียบร้อยแล้ว — เลือกหมุดอื่นหรือกดเสร็จสิ้น`);
          }
        });
      } else {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          commitDraftPlotPoints((prev) =>
            prev.map((item, i) =>
              i === idx ? [Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6))] : item
            )
          );
        });
      }
      marker.addTo(layer);
    });
  }, [
    isDrawNewPlotMode,
    draftPlotPoints,
    isCrosshairPinMoveMode,
    pickedCrosshairVertexIdx,
    crosshairLiveLatLng,
    plots,
  ]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const coords: L.LatLngExpression[] = [];
    visiblePlots.forEach((p) =>
      p.points.forEach((pt) => {
        if (Number.isFinite(pt[0]) && Number.isFinite(pt[1])) coords.push(pt);
      })
    );
    visibleServicePins.forEach((s) => {
      if (Number.isFinite(s.lat) && Number.isFinite(s.lng)) coords.push([s.lat, s.lng]);
    });
    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      if (bounds.isValid()) {
        map.flyToBounds(bounds, { padding: [45, 45], maxZoom: 16, duration: 0.45 });
      }
    }
  };

  const handleFocusSelected = () => {
    const map = mapRef.current;
    if (!map) return;
    const validPts = (selectedPlot.points ?? []).filter(
      (pt) => Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1])
    );
    if (validPts.length === 0) return;
    const bounds = L.latLngBounds(validPts as L.LatLngExpression[]);
    if (bounds.isValid()) {
      map.flyToBounds(bounds, {
        padding: [65, 65],
        maxZoom: 16,
        duration: 0.45,
      });
    }
  };

  const handleLocateGps = () => {
    const map = mapRef.current;
    if (!isMapAlive(map)) return;
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!isMapAlive(map)) return;
          const latVal = Number(pos.coords.latitude.toFixed(6));
          const lngVal = Number(pos.coords.longitude.toFixed(6));
          map.flyTo([latVal, lngVal], 17, { duration: 0.5 });
          if (stateRef.current.mode === 'PIN_SERVICE') {
            stateRef.current.onPickDraftPinLatLng(latVal, lngVal);
          }
        },
        () => {
          if (!isMapAlive(map)) return;
          map.flyTo([18.2266, 100.2419], 16, { duration: 0.5 });
        },
        { timeout: 4000 }
      );
    }
  };

  const handleSaveDraftPlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftPlotPoints.length < 3 || !draftPlotName.trim() || draftOverlapPlot) return;
    const ok = await onCreateNewPlotWithPoints(draftPlotName, draftVariety, draftPlotPoints);
    if (ok) {
      setIsDrawNewPlotMode(false);
      setDraftPlotPoints([]);
      setDraftUndoStack([]);
      setDraftRedoStack([]);
      setIsCrosshairPinMoveMode(false);
      setPickedCrosshairVertexIdx(null);
      setCrosshairLiveLatLng(null);
    }
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[1200] flex flex-col gap-2 bg-[var(--surface-paper)] p-2 sm:p-3'
          : 'scroll-mt-16 space-y-3'
      }
    >
      {mode === 'MEASURE_PLOT' && isCrosshairPinMoveMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/60 bg-amber-50 dark:bg-amber-950/50 px-3 py-2 text-xs text-amber-950 dark:text-amber-100">
          <span className="font-bold">
            {crosshairHint ??
              (pickedCrosshairVertexIdx !== null
                ? `กำลังย้ายหมุด #${pickedCrosshairVertexIdx + 1} ตามเป้า — เลื่อนแผนที่แล้วคลิกหรือกด "วางหมุด"`
                : 'โหมดย้ายหมุด: เลื่อนเป้ากากบาทตรงกลางไปที่ตัวหมุด แล้วคลิกหมุดเพื่อจับย้ายตามเป้า')}
          </span>
          <button
            type="button"
            onClick={() => {
              setIsCrosshairPinMoveMode(false);
              setPickedCrosshairVertexIdx(null);
              setCrosshairLiveLatLng(null);
              setCrosshairHint(null);
            }}
            className="rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
          >
            เสร็จสิ้นย้ายหมุด
          </button>
        </div>
      )}
      {movingPinId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs text-sky-950">
          <span className="font-bold">
            โหมดย้ายหมุดบริการ: ลากตัวหมุดขอบสีฟ้า, คลิกจุดใหม่, หรือเลื่อนแผนที่ให้เป้ากลางจอตรงจุดแล้วกดปุ่มย้ายมาตรงเป้า
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (!map || !onMovePin) return;
                const c = map.getCenter();
                onMovePin(movingPinId, Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6)));
                setMovingPinId(null);
              }}
              className="rounded-md bg-sky-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-800"
            >
              ย้ายหมุดมาตรงเป้ากลางจอ
            </button>
            <button
              type="button"
              onClick={() => setMovingPinId(null)}
              className="rounded-md border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-900 hover:bg-sky-100"
            >
              ยกเลิกการย้าย
            </button>
          </div>
        </div>
      )}

      {/* แผนที่ดาวเทียมจริงรวมแปลงนา + รูปโปรไฟล์ + หมุดรูปบริการ + แผ่นพับพับ/กางและลากย้ายได้ */}
      <div className={isFullscreen ? 'flex flex-1 min-h-0' : ''}>
      <div
        ref={mapWrapperRef}
        className={`relative isolate z-0 scroll-mt-16 overflow-hidden rounded-xl border border-[var(--border-hairline)] shadow-sm ${
          isFullscreen ? 'flex-1 min-h-0' : ''
        }`}
      >
        <div
          ref={containerRef}
          className={`${isFullscreen ? 'h-full' : 'h-[480px]'} w-full [&_.leaflet-map-pane]:!z-auto [&_.leaflet-control-attribution]:hidden sm:[&_.leaflet-control-attribution]:block ${
            mode === 'PIN_SERVICE' ||
            (mode === 'MEASURE_PLOT' && (isDrawNewPlotMode || isFreehandDraw || (hasEditPermission && !isMapPinsLocked)))
              ? 'cursor-crosshair'
              : ''
          } ${mode === 'MEASURE_PLOT' && isDrawNewPlotMode && isFreehandDraw ? 'touch-none' : ''}`}
          aria-label="แผนที่ดาวเทียมรวมแปลงนาและพิกัดบริการชุมชนบ้านทุ่งล้อม ม.9"
        />

        {/* เส้นกากบาทเล็งพิกัดกึ่งกลางแผนที่ (แสดงเฉพาะโหมดปักหมุด วัดแปลง หรือย้ายหมุด) */}
        {(mode !== 'VIEW' || Boolean(movingPinId)) && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 z-[390] -translate-x-1/2 -translate-y-1/2"
          >
            <div className="relative h-9 w-9">
              <span className="absolute left-1/2 top-0 h-3 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_3px_rgba(0,0,0,0.9)]" />
              <span className="absolute left-1/2 bottom-0 h-3 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_3px_rgba(0,0,0,0.9)]" />
              <span className="absolute top-1/2 left-0 h-0.5 w-3 -translate-y-1/2 bg-white shadow-[0_0_3px_rgba(0,0,0,0.9)]" />
              <span className="absolute top-1/2 right-0 h-0.5 w-3 -translate-y-1/2 bg-white shadow-[0_0_3px_rgba(0,0,0,0.9)]" />
              <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 ring-1 ring-black/60" />
            </div>
          </div>
        )}

        {/* แถบวาดแปลงใหม่ย้ายไปรวมอยู่ใน "แผ่นพับข้อมูล & เครื่องมือ" แล้ว */}

        {/* ป้ายคำนวณพื้นที่แปลงนาสดบนแผนที่ */}
        {mode === 'MEASURE_PLOT' && !isDrawNewPlotMode && (
          <div className="pointer-events-none absolute left-2.5 top-[7.25rem] sm:left-12 sm:top-2.5 z-[400] rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel-alpha)] px-2.5 py-1.5 text-[11px] shadow-sm">
            <div className="font-bold text-[var(--ink-primary)] tabular-nums">
              คำนวณสด: {liveMeasuredArea.rai} ไร่ {liveMeasuredArea.ngan} งาน {liveMeasuredArea.wah} ตร.ว.
            </div>
            <div className="text-[11px] font-medium text-[var(--ink-secondary)] tabular-nums">
              {liveMeasuredArea.decimalRai.toFixed(2)} ไร่ · {Math.round(liveMeasuredArea.areaSqm).toLocaleString()} ตร.ม.
            </div>
          </div>
        )}

        {/* ปุ่มสลับชั้นภาพแผนที่ + ปุ่มขยายแมพใหญ่ มุมขวาบน */}
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="absolute right-2.5 top-2.5 z-[650] flex flex-wrap items-center justify-end gap-1.5"
        >
          {/* มือถือ (<sm): ยุบ 3 ชั้นแผนที่เป็นเมนูเลือกเดียว ลดการบังแผนที่และปุ่มซูม */}
          <div className="sm:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="เลือกชั้นแผนที่"
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel-alpha)] px-2.5 py-2 text-[11px] font-bold text-[var(--ink-primary)] shadow-sm transition-colors hover:bg-[var(--surface-subtle)]"
                >
                  <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--accent-paddy)]" />
                  <span>ชั้นแผนที่</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-[1300] min-w-[11.5rem]">
                <DropdownMenuItem
                  aria-label="ชั้นแผนที่ดาวเทียมพร้อมชื่อสถานที่"
                  onSelect={() => setBasemap('google-hybrid')}
                  className={basemap === 'google-hybrid' ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200' : ''}
                >
                  <Satellite className="h-4 w-4 shrink-0" />
                  <span className="flex-1">ดาวเทียม+ชื่อ</span>
                  {basemap === 'google-hybrid' && <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />}
                </DropdownMenuItem>
                <DropdownMenuItem
                  aria-label="ชั้นแผนที่ดาวเทียมล้วน"
                  onSelect={() => setBasemap('esri-satellite')}
                  className={basemap === 'esri-satellite' ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200' : ''}
                >
                  <Satellite className="h-4 w-4 shrink-0" />
                  <span className="flex-1">ดาวเทียมล้วน</span>
                  {basemap === 'esri-satellite' && <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />}
                </DropdownMenuItem>
                <DropdownMenuItem
                  aria-label="ชั้นแผนที่ถนน"
                  onSelect={() => setBasemap('street')}
                  className={basemap === 'street' ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200' : ''}
                >
                  <MapIcon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">แผนที่ถนน</span>
                  {basemap === 'street' && <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* เดสก์ท็อป (sm+): คงปุ่มสลับ 3 ชั้นแผนที่เดิม */}
          <div className="hidden sm:inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel-alpha)] p-0.5 shadow-sm">
            <button
              type="button"
              aria-label="ชั้นแผนที่ดาวเทียมพร้อมชื่อสถานที่"
              aria-pressed={basemap === 'google-hybrid'}
              onClick={() => setBasemap('google-hybrid')}
              className={`inline-flex min-h-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                basemap === 'google-hybrid'
                  ? 'bg-[var(--accent-paddy)] text-white'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Satellite className="h-3.5 w-3.5" />
              <span>ดาวเทียม+ชื่อ</span>
            </button>
            <button
              type="button"
              aria-label="ชั้นแผนที่ดาวเทียมล้วน"
              aria-pressed={basemap === 'esri-satellite'}
              onClick={() => setBasemap('esri-satellite')}
              className={`inline-flex min-h-0 items-center rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                basemap === 'esri-satellite'
                  ? 'bg-[var(--accent-paddy)] text-white'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <span>ดาวเทียมล้วน</span>
            </button>
            <button
              type="button"
              aria-label="ชั้นแผนที่ถนน"
              aria-pressed={basemap === 'street'}
              onClick={() => setBasemap('street')}
              className={`inline-flex min-h-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                basemap === 'street'
                  ? 'bg-[var(--accent-paddy)] text-white'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>แผนที่ถนน</span>
            </button>
          </div>

          <button
            type="button"
            aria-label={isFullscreen ? 'ย่อแผนที่กลับขนาดปกติ' : 'เปิดโหมดแผนที่ใหญ่เต็มจอ'}
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? 'ย่อแผนที่กลับขนาดปกติ (Esc)' : 'เปิดโหมดแผนที่ใหญ่เต็มจอ'}
            className={`inline-flex min-h-11 sm:min-h-0 items-center gap-1 rounded-lg border px-3 py-2 sm:px-2.5 sm:py-1.5 text-[11px] font-bold shadow-sm transition-colors ${
              isFullscreen
                ? 'border-[var(--border-hairline)] bg-[var(--surface-panel-alpha)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
                : 'border-[var(--accent-paddy)] bg-[var(--accent-paddy)] text-white hover:bg-[var(--accent-paddy-hover)]'
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>ย่อแมพ</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>แมพใหญ่</span>
              </>
            )}
          </button>
        </div>

        {/* แผ่นพับข้อมูลและเครื่องมือบนแผนที่ (แสดงเฉพาะโหมดแมพใหญ่ พับ/กางได้ ลากย้ายได้ และ Snap ซ้าย-ขวาได้) */}
        {isFullscreen && (
          <motion.div
            key={inspectorSide}
            drag
            dragControls={inspectorDragControls}
            dragListener={false}
            dragConstraints={mapWrapperRef}
            dragMomentum={false}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            className={`absolute z-[670] flex flex-col overflow-hidden rounded-2xl sm:rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-panel-alpha)] shadow-lg select-none left-3 right-3 sm:bottom-auto sm:top-16 ${
              mode !== 'VIEW' ? 'bottom-[4.5rem]' : 'bottom-3'
            } ${
              inspectorSide === 'right' ? 'sm:left-auto sm:right-2.5' : 'sm:right-auto sm:left-12'
            } ${
              isFloatingMinimized
                ? 'sm:w-[260px]'
                : mode !== 'VIEW'
                  ? 'max-h-[55vh] sm:w-[340px] sm:max-h-[calc(100%-9.25rem)]'
                  : 'max-h-[55vh] sm:w-[340px] sm:max-h-[calc(100%-7rem)]'
            }`}
          >
            <div
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                e.stopPropagation();
                inspectorDragControls.start(e);
              }}
              className={`flex flex-col touch-none cursor-grab active:cursor-grabbing ${
                !isFloatingMinimized ? 'border-b border-[var(--border-hairline)]' : ''
              }`}
            >
              <div
                aria-hidden="true"
                className="mx-auto mt-1.5 h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden"
              />
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 sm:py-2 text-xs font-semibold text-[var(--ink-primary)]">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--accent-paddy)]" />
                  <span className="truncate">
                    {isFloatingMinimized ? selectedPlot.name : 'แผ่นพับข้อมูล & เครื่องมือ'}
                  </span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {!isFloatingMinimized && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectorSide((s) => (s === 'right' ? 'left' : 'right'));
                      }}
                      aria-label={inspectorSide === 'right' ? 'ย้ายแผ่นพับชิดซ้าย' : 'ย้ายแผ่นพับชิดขวา'}
                      title={inspectorSide === 'right' ? 'ย้ายชิดซ้าย' : 'ย้ายชิดขวา'}
                      className="hidden sm:inline-flex min-h-[28px] items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-1.5 text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
                    >
                      {inspectorSide === 'right' ? (
                        <PanelLeft className="h-3.5 w-3.5" />
                      ) : (
                        <PanelRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-expanded={!isFloatingMinimized}
                    aria-label={isFloatingMinimized ? 'กางแผ่นพับข้อมูลและเครื่องมือ' : 'พับแผ่นพับข้อมูลและเครื่องมือ'}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsFloatingMinimized((p) => !p);
                    }}
                    className="inline-flex min-h-11 sm:min-h-[28px] items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2.5 sm:px-2 py-1 text-[11px] font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-hover)]"
                    title={isFloatingMinimized ? 'กางแผ่นพับ' : 'พับแผ่นพับ'}
                  >
                    {isFloatingMinimized ? (
                      <>
                        <span>กาง</span>
                        <ChevronUp className="h-3.5 w-3.5 sm:hidden" />
                        <ChevronDown className="hidden sm:inline h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        <span>พับ</span>
                        <ChevronDown className="h-3.5 w-3.5 sm:hidden" />
                        <ChevronUp className="hidden sm:inline h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {!isFloatingMinimized && (
                <motion.div
                  key="inspector-body"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-2.5 text-xs"
                >
                  <div className="grid grid-cols-3 gap-1 shrink-0">
                    <button
                      type="button"
                      aria-pressed={mode === 'VIEW'}
                      onClick={() => {
                        setIsDrawNewPlotMode(false);
                        onModeChange?.('VIEW');
                      }}
                      className={`inline-flex min-h-[32px] items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        mode === 'VIEW'
                          ? 'bg-[var(--accent-paddy)] text-white'
                          : 'border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5 shrink-0" />
                      <span>ดูปกติ</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={mode === 'MEASURE_PLOT'}
                      onClick={() => onModeChange?.('MEASURE_PLOT')}
                      className={`inline-flex min-h-[32px] items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        mode === 'MEASURE_PLOT'
                          ? 'bg-[var(--accent-paddy)] text-white'
                          : 'border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Ruler className="h-3.5 w-3.5 shrink-0" />
                      <span>วัดพื้นที่</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={mode === 'PIN_SERVICE'}
                      onClick={() => {
                        setIsDrawNewPlotMode(false);
                        onModeChange?.('PIN_SERVICE');
                      }}
                      className={`inline-flex min-h-[32px] items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        mode === 'PIN_SERVICE'
                          ? 'bg-[var(--accent-paddy)] text-white'
                          : 'border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>ปักหมุด</span>
                    </button>
                  </div>

                  {mapFloatingPanels ? (
                    <>
                      <div className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--surface-subtle)] p-1 text-[11px] font-semibold shrink-0">
                        {(
                          [
                            ['tools', 'เครื่องมือ & ข้อมูล'] as const,
                            ['plots', 'แปลงนา'] as const,
                            ['services', 'บริการ'] as const,
                          ] as const
                        ).map(([tabKey, tabLabel]) => (
                          <button
                            key={tabKey}
                            type="button"
                            onClick={() => setActiveFloatingTab(tabKey)}
                            className={`rounded-md px-1.5 py-1 transition-colors whitespace-nowrap ${
                              activeFloatingTab === tabKey
                                ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-sm'
                                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {tabLabel}
                          </button>
                        ))}
                      </div>
                      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-2">
                        {isDrawNewPlotMode && activeFloatingTab === 'tools' ? (
                          <div className="space-y-2.5">
                            <form
                              onSubmit={handleSaveDraftPlot}
                              className="space-y-2 rounded-xl border border-amber-400/50 bg-[var(--surface-subtle)] p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                                  <span className="truncate font-bold text-[var(--ink-primary)] tabular-nums">
                                    วาดแปลงใหม่: ปักแล้ว {draftPlotPoints.length}/3 จุด
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsDrawNewPlotMode(false);
                                    setDraftPlotPoints([]);
                                  }}
                                  className="rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10.5px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                                >
                                  ยกเลิกวาด
                                </button>
                              </div>
                              {draftPlotPoints.length >= 3 && (
                                <div className="rounded-md bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                  พื้นที่คำนวณได้: {formatDynamicThaiArea(draftArea.rai, draftArea.ngan, draftArea.wah)}
                                </div>
                              )}
                              {draftOverlapPlot && (
                                <div className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                                  ⚠️ ขอบเขตทับซ้อนกับแปลง &ldquo;{draftOverlapPlot.name}&rdquo; — กรุณาปรับจุดไม่ให้ทับกันก่อนบันทึก
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  disabled={draftPlotPoints.length === 0 && draftUndoStack.length === 0}
                                  onClick={handleUndoDraft}
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Undo2 className="h-3 w-3" />
                                  <span>ย้อนหลัง</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={draftRedoStack.length === 0}
                                  onClick={handleRedoDraft}
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Redo2 className="h-3 w-3" />
                                  <span>ย้อนหน้า</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={draftPlotPoints.length === 0}
                                  onClick={() => {
                                    setDraftPlotPoints([]);
                                    setDraftUndoStack([]);
                                    setDraftRedoStack([]);
                                  }}
                                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>ล้างจุด</span>
                                </button>
                              </div>
                              {(isDrawFormOpen || draftPlotPoints.length >= 3) ? (
                                <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-2">
                                  <Input
                                    density="compact"
                                    type="text"
                                    required
                                    value={draftPlotName}
                                    onChange={(e) => setDraftPlotName(e.target.value)}
                                    placeholder="ตั้งชื่อแปลงนาใหม่..."
                                    className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-2.5 py-1.5 text-xs"
                                  />
                                  <select
                                    value={draftVariety}
                                    onChange={(e) => setDraftVariety(e.target.value)}
                                    className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-paper)] px-2.5 py-1.5 text-xs"
                                  >
                                    {riceVarieties.map((v) => (
                                      <option key={v.code} value={v.code}>
                                        {v.nameTh}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="submit"
                                    disabled={draftPlotPoints.length < 3 || !draftPlotName.trim() || Boolean(draftOverlapPlot)}
                                    className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-[var(--accent-paddy)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--accent-paddy-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>บันทึกแปลงนา</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-1.5 text-[11px] text-[var(--ink-muted)]">
                                  <span>แตะมุมแปลงบนแผนที่อย่างน้อย 3 จุด</span>
                                  <button
                                    type="button"
                                    onClick={() => setIsDrawFormOpen(true)}
                                    className="shrink-0 font-semibold text-[var(--ink-secondary)] underline-offset-2 hover:underline"
                                  >
                                    ตั้งชื่อล่วงหน้า
                                  </button>
                                </div>
                              )}
                            </form>

                            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                              กำลังวาดแปลงใหม่ — สร้างและบันทึกแปลงให้เสร็จก่อน จึงจะใช้เครื่องมือขยับกรอบ ปรับขนาด และเปลี่ยนสีแปลงด้านล่างได้
                            </div>
                            <div
                              aria-disabled="true"
                              className="pointer-events-none select-none opacity-35"
                            >
                              {mapFloatingPanels[activeFloatingTab]}
                            </div>
                          </div>
                        ) : (
                          mapFloatingPanels[activeFloatingTab]
                        )}
                      </div>
                    </>
                  ) : fullscreenSidePanel ? (
                    <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">{fullscreenSidePanel}</div>
                  ) : null}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* แถบปุ่มลอยกลางด้านล่างจอ (แสดงเฉพาะโหมดปักหมุดหรือวัดแปลง ไม่ซ้ำในโหมดดูปกติ) */}
        {mode !== 'VIEW' && (
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-2 right-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-[650] sm:max-w-[calc(100%-1rem)] flex flex-nowrap items-center justify-between sm:justify-center gap-1 sm:gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-panel-alpha)] px-1.5 sm:px-2.5 py-1.5 shadow-lg"
        >
          {mode === 'PIN_SERVICE' && (
            <>
              <button
                type="button"
                onClick={() => {
                  const map = mapRef.current;
                  if (!map) return;
                  const c = map.getCenter();
                  onPickDraftPinLatLng(Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6)));
                }}
                title="ย้ายจุดปักหมุดมาตรงกากบาทกลางจอ"
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white whitespace-nowrap hover:bg-rose-700"
              >
                <Crosshair className="h-3.5 w-3.5 shrink-0" />
                <span>ปักตรงเป้ากลางจอ</span>
              </button>
              <button
                type="button"
                onClick={() => onModeChange?.('VIEW')}
                className="inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1 rounded-xl border border-stone-300 bg-stone-100 px-3 py-1.5 text-[11px] font-bold text-stone-800 whitespace-nowrap hover:bg-stone-200"
              >
                <X className="h-3.5 w-3.5 shrink-0" />
                <span>ปิดโหมด</span>
              </button>
            </>
          )}
          {movingPinId && (
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (!map || !onMovePin) return;
                const c = map.getCenter();
                onMovePin(movingPinId, Number(c.lat.toFixed(6)), Number(c.lng.toFixed(6)));
                setMovingPinId(null);
              }}
              title="ย้ายหมุดบริการที่เลือกมาตรงกากบาทกลางจอ"
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1 rounded-xl bg-sky-600 px-2.5 py-1.5 text-[11px] font-bold text-white whitespace-nowrap hover:bg-sky-700"
            >
              <Crosshair className="h-3.5 w-3.5 shrink-0" />
              <span>ย้ายหมุดมาตรงเป้า</span>
            </button>
          )}
          {mode === 'MEASURE_PLOT' && (
            <>
              {!isDrawNewPlotMode ? (
                <button
                  type="button"
                  aria-label="เริ่มวาดแปลงนาใหม่"
                  onClick={() => {
                    setIsDrawNewPlotMode(true);
                    setDraftPlotPoints([]);
                    setDraftUndoStack([]);
                    setDraftRedoStack([]);
                    setDraftPlotName(`แปลงนาใหม่ของ ${activeActor.name.split(' (')[0]}`);
                    setIsFullscreen(true);
                    setIsFloatingMinimized(false);
                    setActiveFloatingTab('tools');
                  }}
                  title="เริ่มวาดแปลงนาใหม่"
                  className="inline-flex min-h-11 sm:min-h-[36px] items-center justify-center gap-1 rounded-xl bg-emerald-700 px-2 sm:px-3 py-1.5 text-[11px] font-bold text-white whitespace-nowrap hover:bg-emerald-800"
                >
                  <PenTool className="hidden sm:inline h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">วาดใหม่</span>
                  <span className="hidden sm:inline">วาดแปลงใหม่</span>
                </button>
              ) : (
                <button
                  type="button"
                  aria-label="ยกเลิกการวาดแปลงใหม่"
                  onClick={() => {
                    setIsDrawNewPlotMode(false);
                    setDraftPlotPoints([]);
                  }}
                  title="ยกเลิกการวาดแปลงใหม่"
                  className="inline-flex min-h-11 sm:min-h-[36px] items-center justify-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-2 sm:px-2.5 py-1.5 text-[11px] font-bold text-rose-700 whitespace-nowrap hover:bg-rose-100"
                >
                  <X className="hidden sm:inline h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">ยกเลิก</span>
                  <span className="hidden sm:inline">ยกเลิกวาด</span>
                </button>
              )}
              <button
                type="button"
                aria-label="เพิ่มจุดมุมแปลงตรงกากบาทกลางจอ"
                disabled={!isDrawNewPlotMode && (!hasEditPermission || isMapPinsLocked)}
                onClick={() => {
                  const map = mapRef.current;
                  if (map) {
                    const c = map.getCenter();
                    const pt: LatLngTuple = [
                      Number(c.lat.toFixed(6)),
                      Number(c.lng.toFixed(6)),
                    ];
                    if (isDrawNewPlotMode) {
                      commitDraftPlotPoints((prev) => [...prev, pt]);
                    } else {
                      onAddVertexAtLatLng(pt);
                    }
                  } else {
                    onAddVertexPin?.();
                  }
                }}
                title="เพิ่มจุดมุมแปลงตรงกากบาทกลางจอ"
                className="inline-flex min-h-11 sm:min-h-[36px] items-center justify-center gap-1 rounded-xl bg-emerald-800 px-2 sm:px-2.5 py-1.5 text-[11px] font-bold text-white whitespace-nowrap hover:bg-emerald-900 disabled:opacity-40"
              >
                <Plus className="hidden sm:inline h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">+ จุด</span>
                <span className="hidden sm:inline">เพิ่มจุดตรงเป้า</span>
              </button>
              {isCrosshairPinMoveMode && pickedCrosshairVertexIdx !== null ? (
                <button
                  type="button"
                  aria-label={`วางหมุด ${pickedCrosshairVertexIdx + 1} ตรงเป้า`}
                  onClick={() => {
                    const map = mapRef.current;
                    if (!map) return;
                    const c = map.getCenter();
                    const targetPt: LatLngTuple = [
                      Number(c.lat.toFixed(6)),
                      Number(c.lng.toFixed(6)),
                    ];
                    const pickedIdx = pickedCrosshairVertexIdx;
                    if (isDrawNewPlotMode) {
                      commitDraftPlotPoints((prev) =>
                        prev.map((item, i) => (i === pickedIdx ? targetPt : item))
                      );
                    } else {
                      onMoveVertex(pickedIdx, targetPt);
                    }
                    setPickedCrosshairVertexIdx(null);
                    setCrosshairLiveLatLng(null);
                    setCrosshairHint(`วางหมุด #${pickedIdx + 1} เรียบร้อยแล้ว — เลือกหมุดอื่นหรือกดเสร็จสิ้น`);
                  }}
                  className="inline-flex min-h-11 sm:min-h-[36px] items-center justify-center gap-1 rounded-xl bg-amber-600 px-2.5 py-1.5 text-[11px] font-bold text-white whitespace-nowrap hover:bg-amber-700"
                >
                  <Crosshair className="h-3.5 w-3.5 shrink-0" />
                  <span>วางหมุด #{pickedCrosshairVertexIdx + 1}</span>
                </button>
              ) : (
                <button
                  type="button"
                  aria-pressed={isCrosshairPinMoveMode}
                  aria-label="ย้ายหมุดตามเป้ากลางจอ"
                  disabled={
                    isDrawNewPlotMode
                      ? draftPlotPoints.length === 0
                      : !hasEditPermission || isMapPinsLocked || selectedPlot.points.length === 0
                  }
                  onClick={() => {
                    setIsCrosshairPinMoveMode((prev) => {
                      const next = !prev;
                      if (!next) {
                        setPickedCrosshairVertexIdx(null);
                        setCrosshairLiveLatLng(null);
                        setCrosshairHint(null);
                      } else {
                        setIsMoveWholePlot(false);
                        setCrosshairHint(
                          'เลื่อนเป้ากากบาทตรงกลางไปที่ตัวหมุด แล้วคลิกหมุดที่ต้องการย้ายเพื่อดึงย้ายตามเป้า'
                        );
                      }
                      return next;
                    });
                  }}
                  title="เอาเป้าตรงกลางคลิกหมุดที่ต้องการย้าย แล้วเลื่อนแผนที่เพื่อย้ายหมุดตามเป้า"
                  className={`inline-flex min-h-11 sm:min-h-[36px] items-center justify-center gap-1 rounded-xl border px-2 sm:px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap disabled:opacity-40 ${
                    isCrosshairPinMoveMode
                      ? 'border-amber-500 bg-amber-500 text-white hover:bg-amber-600'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5 shrink-0" />
                  <span>ย้ายหมุด</span>
                </button>
              )}
              <button
                type="button"
                aria-label="ย้อนหลัง"
                disabled={
                  isDrawNewPlotMode
                    ? draftPlotPoints.length === 0 && draftUndoStack.length === 0
                    : !hasEditPermission || undoCount === 0
                }
                onClick={() => (isDrawNewPlotMode ? handleUndoDraft() : onUndoPin?.())}
                title="ย้อนหลัง (Undo)"
                className="inline-flex min-h-11 sm:min-h-[36px] items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2 sm:px-2.5 py-1.5 text-[11px] font-bold text-stone-800 whitespace-nowrap hover:bg-stone-100 disabled:opacity-40"
              >
                <Undo2 className="hidden sm:inline h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">ย้อน</span>
                <span className="hidden sm:inline">ย้อนหลัง</span>
              </button>
              <button
                type="button"
                aria-label="ย้อนหน้า"
                disabled={
                  isDrawNewPlotMode
                    ? draftRedoStack.length === 0
                    : !hasEditPermission || redoCount === 0
                }
                onClick={() => (isDrawNewPlotMode ? handleRedoDraft() : onRedoPin?.())}
                title="ย้อนหน้า (Redo)"
                className="inline-flex min-h-11 sm:min-h-[36px] items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2 sm:px-2.5 py-1.5 text-[11px] font-bold text-stone-800 whitespace-nowrap hover:bg-stone-100 disabled:opacity-40"
              >
                <Redo2 className="hidden sm:inline h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">หน้า</span>
                <span className="hidden sm:inline">ย้อนหน้า</span>
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    disabled={isDrawNewPlotMode}
                    aria-label="เครื่องมือเพิ่มเติมสำหรับวัดและแก้ไขแปลง"
                    title="เครื่องมือเพิ่ม"
                    className={`relative inline-flex min-h-11 min-w-11 sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 rounded-xl border px-2 sm:px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition-colors disabled:opacity-40 disabled:pointer-events-none ${
                      isMapPinsLocked || isMoveWholePlot
                        ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500/60 dark:bg-amber-950/50 dark:text-amber-200'
                        : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                    }`}
                  >
                    <MoreHorizontal className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">เครื่องมือเพิ่ม</span>
                    {(isMapPinsLocked || isMoveWholePlot) && (
                      <span
                        aria-hidden="true"
                        className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500 sm:static sm:h-1.5 sm:w-1.5"
                      />
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="end" className="z-[1300] min-w-[13.5rem]">
                  {!isDrawNewPlotMode && onMovePlotByDelta && (
                    <DropdownMenuItem
                      disabled={!hasEditPermission || isMapPinsLocked}
                      onSelect={() => setIsMoveWholePlot((p) => !p)}
                      className={isMoveWholePlot ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200' : ''}
                    >
                      <Move className="h-4 w-4 shrink-0" />
                      <span className="flex-1">{isMoveWholePlot ? 'ลากทั้งแปลง (เปิด)' : 'ลากทั้งแปลง'}</span>
                      {isMoveWholePlot && <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />}
                    </DropdownMenuItem>
                  )}
                  {!isDrawNewPlotMode && (
                    <DropdownMenuItem
                      disabled={!hasEditPermission || isMapPinsLocked || selectedPlot.points.length === 0}
                      onSelect={() => {
                        const map = mapRef.current;
                        if (!map || selectedPlot.points.length === 0) return;
                        const c = map.getCenter();
                        let bestIdx = 0;
                        let bestDist = Number.POSITIVE_INFINITY;
                        selectedPlot.points.forEach(([lat, lng], idx) => {
                          const d = Math.hypot(lat - c.lat, lng - c.lng);
                          if (d < bestDist) {
                            bestDist = d;
                            bestIdx = idx;
                          }
                        });
                        onMoveVertex(bestIdx, [
                          Number(c.lat.toFixed(6)),
                          Number(c.lng.toFixed(6)),
                        ]);
                      }}
                    >
                      <Crosshair className="h-4 w-4 shrink-0" />
                      <span>ย้ายมุมมาตรงเป้า</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onSelect={() => setIsMapPinsLocked((prev) => !prev)}
                    className={isMapPinsLocked ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200' : ''}
                  >
                    {isMapPinsLocked ? <Lock className="h-4 w-4 shrink-0" /> : <Unlock className="h-4 w-4 shrink-0" />}
                    <span className="flex-1">{isMapPinsLocked ? 'ล็อกหมุด (ล็อกอยู่)' : 'ล็อกหมุด'}</span>
                    {isMapPinsLocked && <Check className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={!hasEditPermission || redoCount === 0}
                    onSelect={() => onRedoPin?.()}
                  >
                    <Redo2 className="h-4 w-4 shrink-0" />
                    <span>ทำซ้ำ</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!hasEditPermission || isMapPinsLocked || selectedPlot.points.length <= 3}
                    onSelect={() => onRemoveLastPin?.()}
                    className="text-rose-700 focus:text-rose-800 dark:text-rose-400 dark:focus:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    <span>ลบจุด</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                type="button"
                aria-label="ปิดโหมดกลับหน้าปกติ"
                onClick={() => {
                  setIsDrawNewPlotMode(false);
                  setIsFreehandDraw(false);
                  onModeChange?.('VIEW');
                }}
                title="ปิดโหมดกลับหน้าปกติ"
                className="inline-flex min-h-11 sm:min-h-[36px] items-center justify-center gap-1 rounded-xl border border-stone-300 bg-stone-100 px-2 sm:px-2.5 py-1.5 text-[11px] font-bold text-stone-800 whitespace-nowrap hover:bg-stone-200"
              >
                <X className="hidden sm:inline h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">ปิด</span>
                <span className="hidden sm:inline">ปิดโหมด</span>
              </button>
            </>
          )}
        </div>
        )}
        {/* ปุ่มมุมมองและ GPS มุมล่างขวา (รวมกลุ่มแบบ Geist neutral hairline) */}
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={`absolute right-2.5 z-[650] inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-panel-alpha)] p-0.5 shadow-sm ${
            mode !== 'VIEW'
              ? 'bottom-20 sm:bottom-[76px]'
              : isFullscreen
                ? 'bottom-[4.75rem] sm:bottom-4'
                : 'bottom-3 sm:bottom-4'
          }`}
        >
          <button
            type="button"
            aria-label="ไปยังพิกัด GPS ปัจจุบัน"
            onClick={handleLocateGps}
            title="ไปยังพิกัด GPS ปัจจุบัน"
            className="inline-flex min-h-11 min-w-11 sm:min-h-[30px] sm:min-w-0 items-center justify-center gap-1 rounded-md px-2.5 py-1 sm:px-2 text-[11px] font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-subtle)]"
          >
            <LocateFixed className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-[var(--accent-paddy)]" />
            <span className="hidden sm:inline">พิกัดฉัน</span>
          </button>
          <button
            type="button"
            aria-label="โฟกัสแปลงที่เลือก"
            onClick={handleFocusSelected}
            title="โฟกัสแปลงที่เลือก"
            className="inline-flex min-h-11 min-w-11 sm:min-h-[30px] sm:min-w-0 items-center justify-center gap-1 rounded-md px-2.5 py-1 sm:px-2 text-[11px] font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          >
            <Crosshair className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">โฟกัสแปลง</span>
          </button>
          <button
            type="button"
            aria-pressed={isServicePinsCollapsed}
            aria-label={isServicePinsCollapsed ? 'ขยายการ์ดหมุดบริการ' : 'พับการ์ดหมุดบริการเป็นจุดเล็ก'}
            onClick={() => setIsServicePinsCollapsed((prev) => !prev)}
            title={isServicePinsCollapsed ? 'ขยายการ์ดหมุดบริการ' : 'พับหมุดบริการ (ย่อการ์ดไม่ให้บังแปลงนา)'}
            className={`inline-flex min-h-11 min-w-11 sm:min-h-[30px] sm:min-w-0 items-center justify-center gap-1 rounded-md px-2.5 py-1 sm:px-2 text-[11px] font-semibold transition-colors ${
              isServicePinsCollapsed
                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <MapPin className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">{isServicePinsCollapsed ? 'กางหมุดบริการ' : 'พับหมุดบริการ'}</span>
          </button>
          <button
            type="button"
            aria-label="ดูแปลงทั้งหมด"
            onClick={handleFitAll}
            title="ดูแปลงทั้งหมด"
            className="inline-flex min-h-11 min-w-11 sm:min-h-[30px] sm:min-w-0 items-center justify-center gap-1 rounded-md px-2.5 py-1 sm:px-2 text-[11px] font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          >
            <Maximize2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">ดูทั้งหมด</span>
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
