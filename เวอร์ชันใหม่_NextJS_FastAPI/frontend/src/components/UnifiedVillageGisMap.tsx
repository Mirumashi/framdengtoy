"use client";

import { Input } from './ui/form-controls';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  Crosshair,
  Edit3,
  Eye,
  GripHorizontal,
  LocateFixed,
  Lock,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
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
  onDeleteVertexAt: (vertexIndex: number) => void;
  onCreateNewPlotWithPoints: (
    plotName: string,
    riceVariety: string,
    points: LatLngTuple[]
  ) => Promise<void>;
  fullscreenSidePanel?: React.ReactNode;
  mapFloatingPanels?: {
    tools: React.ReactNode;
    plots: React.ReactNode;
    services: React.ReactNode;
  };
}

type BasemapType = 'google-hybrid' | 'esri-satellite' | 'street';

export default function UnifiedVillageGisMap({
  mode,
  plotViewMode,
  pinCategoryFilter,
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
  onDeleteVertexAt,
  onCreateNewPlotWithPoints,
  fullscreenSidePanel,
  mapFloatingPanels,
}: UnifiedVillageGisMapProps) {
  const { riceVarieties, issueReports, activityLogs } = useThungLom();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const plotsLayerRef = useRef<L.LayerGroup | null>(null);
  const verticesLayerRef = useRef<L.LayerGroup | null>(null);
  const servicePinsLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapType>('google-hybrid');
  const [movingPinId, setMovingPinId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isFullscreenSideOpen, setIsFullscreenSideOpen] = useState<boolean>(true);
  const [isFloatingMinimized, setIsFloatingMinimized] = useState<boolean>(true);
  const [activeFloatingTab, setActiveFloatingTab] = useState<'tools' | 'plots' | 'services'>('tools');
  const [floatingPos, setFloatingPos] = useState<{ x: number; y: number }>({ x: 56, y: 12 });
  const dragOriginRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [isDrawNewPlotMode, setIsDrawNewPlotMode] = useState<boolean>(false);
  const [isMapPinsLocked, setIsMapPinsLocked] = useState<boolean>(false);
  const [isFreehandDraw, setIsFreehandDraw] = useState<boolean>(false);
  const isFreehandDrawingRef = useRef<boolean>(false);
  const [draftPlotPoints, setDraftPlotPoints] = useState<LatLngTuple[]>([]);
  const [draftPlotName, setDraftPlotName] = useState<string>('');
  const [draftVariety, setDraftVariety] = useState<string>('KDML105');

  const draftArea = useMemo(() => calculatePolygonAreaThai(draftPlotPoints), [draftPlotPoints]);
  const liveMeasuredArea = useMemo(
    () => calculatePolygonAreaThai(selectedPlot.points),
    [selectedPlot.points]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 60);
    return () => window.clearTimeout(t);
  }, [isFullscreen]);

  // ปิดโหมดวาดแปลงใหม่อัตโนมัติเมื่อสลับกลับไปโหมดปักหมุดบริการ
  useEffect(() => {
    if (mode !== 'MEASURE_PLOT' && isDrawNewPlotMode) {
      setIsDrawNewPlotMode(false);
      setDraftPlotPoints([]);
    }
  }, [mode, isDrawNewPlotMode]);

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

  // คีย์ลัด Ctrl+Z ย้อนหมุด / Ctrl+Y หรือ Ctrl+Shift+Z ทำซ้ำ (เว้นตอนพิมพ์ในช่องข้อความ)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      const key = e.key.toLowerCase();
      const st = stateRef.current;
      if (key === 'z' && !e.shiftKey) {
        if (st.isDrawNewPlotMode) {
          e.preventDefault();
          setDraftPlotPoints((prev) => prev.slice(0, -1));
          return;
        }
        if (st.mode === 'MEASURE_PLOT' && st.hasEditPermission && st.onUndoPin) {
          e.preventDefault();
          st.onUndoPin();
        }
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        if (st.mode === 'MEASURE_PLOT' && st.hasEditPermission && st.onRedoPin) {
          e.preventDefault();
          st.onRedoPin();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 1. สร้างแผนที่ Leaflet จริง
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [18.2266, 100.2419],
      zoom: 15,
      maxZoom: 21,
      zoomControl: true,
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

      if (st.isDrawNewPlotMode) {
        if (!st.isFreehandDraw) {
          setDraftPlotPoints((prev) => [...prev, [lat, lng]]);
        }
        return;
      }

      if (st.hasEditPermission && !st.isMapPinsLocked) {
        st.onAddVertexAtLatLng([lat, lng]);
      }
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
      }
    });
    ro.observe(containerRef.current);

    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      map.remove();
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
    if (!map) return;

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
    if (!map) return;
    if (isDrawNewPlotMode) {
      map.doubleClickZoom.disable();
    } else {
      map.doubleClickZoom.enable();
    }
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isDrawNewPlotMode, mode]);

  // 3. วาดแปลงนาทั้งหมด + แสดง "รูปโปรไฟล์เจ้าของแปลง" กลางแปลงนาทุกแปลง
  useEffect(() => {
    const layer = plotsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    visiblePlots.forEach((plot) => {
      if (!plot.points || plot.points.length < 3) return;
      const isSelected = plot.id === selectedPlot.id && !isDrawNewPlotMode;
      const isMine =
        plot.memberId === activeActor.memberId || plot.userId === activeActor.userId;

      const plotActiveAlerts = issueReports.filter(
        (iss) => iss.plotId === plot.id && canViewMapIssueAlert(activeActor, iss, plot)
      );
      const hasActiveAlert = plotActiveAlerts.length > 0;

      const plotLogs = activityLogs
        .filter((log) => log.plotId === plot.id && canViewActivityLog(activeActor, plot, log))
        .slice(0, 3);

      const polygon = L.polygon(plot.points as L.LatLngExpression[], {
        color: isSelected
          ? '#ffffff'
          : hasActiveAlert
          ? '#dc2626'
          : plot.strokeColor || plot.color || '#1b5e20',
        weight: isSelected ? 3.5 : hasActiveAlert ? 3 : 2,
        fillColor: plot.color || '#1b5e20',
        fillOpacity: isSelected ? 0.42 : 0.26,
        dashArray: isSelected ? undefined : '4 3',
        interactive: !isDrawNewPlotMode,
      });

      const alertTooltipHtml = hasActiveAlert
        ? `<div style="margin-top:3px;color:#b91c1c;font-size:11px;font-weight:700;">🔴 แจ้งปัญหา/ขอความช่วยเหลือ (${plotActiveAlerts[0].status})</div>`
        : '';

      polygon.bindTooltip(
        `<div style="font-family:sans-serif;line-height:1.35;min-width:165px;">
          <div style="font-weight:700;color:#1c241e;font-size:12px;">${plot.name}</div>
          <div style="color:#1b5e20;font-size:11px;font-weight:600;">เจ้าของ: ${plot.ownerName}${
            isMine ? ' • แปลงของท่าน' : ''
          }</div>
          <div style="color:#4a554c;font-size:11px;">${plot.rai} ไร่ ${plot.ngan} งาน ${plot.wah} ตร.ว. • พันธุ์ ${plot.riceVariety}</div>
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
        createOwnerAvatarSvg(shortName.slice(0, 2), plot.color || '#1b5e20', '#2e7d32');

      const redAlertDotHtml = hasActiveAlert
        ? `<span title="มีแจ้งปัญหา/ขอความช่วยเหลือ" style="position:absolute;top:-3px;right:-3px;width:14px;height:14px;border-radius:999px;background:#ef4444;border:2.5px solid #ffffff;box-shadow:0 0 0 4px rgba(239,68,68,0.42);"></span>`
        : '';

      const profileIcon = L.divIcon({
        className: 'thunglom-plot-profile-pin',
        html: `<div style="width:92px;height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;">
          <div style="position:relative;width:36px;height:36px;">
            <div style="width:36px;height:36px;border-radius:999px;overflow:hidden;border:2.5px solid ${
              hasActiveAlert ? '#ef4444' : isSelected ? '#fde047' : '#ffffff'
            };box-shadow:0 3px 10px rgba(0,0,0,0.42);background:${plot.color || '#1b5e20'};">
              <img src="${avatarSrc}" alt="${shortName}" style="width:100%;height:100%;object-fit:cover;display:block;" />
            </div>
            ${redAlertDotHtml}
          </div>
          <div style="margin-top:2px;background:${
            hasActiveAlert ? '#991b1b' : isMine ? '#14532d' : 'rgba(255,255,255,0.95)'
          };color:${
            hasActiveAlert || isMine ? '#ffffff' : '#1c241e'
          };border:1.5px solid ${
            hasActiveAlert ? '#ef4444' : plot.color || '#1b5e20'
          };border-radius:999px;padding:1px 7px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.28);">
            ${hasActiveAlert ? '🔴 ' : ''}${shortName} • ${plot.rai} ไร่
          </div>
        </div>`,
        iconSize: [92, 56],
        iconAnchor: [46, 28],
      });

      const avatarMarker = L.marker(center, {
        icon: profileIcon,
        interactive: !isDrawNewPlotMode,
      });

      const gpsUrl = buildGoogleMapsDirectionsUrl(center.lat, center.lng);
      const alertPopupSection = hasActiveAlert
        ? `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;">
            <div style="font-size:11px;font-weight:700;color:#991b1b;">🔴 แจ้งปัญหา/ขอความช่วยเหลือ</div>
            ${plotActiveAlerts
              .slice(0, 2)
              .map(
                (iss) =>
                  `<div style="font-size:11px;color:#7f1d1d;margin-top:2px;">• ${iss.issueType} (${iss.status}) <span style="opacity:0.8;">[${
                    MAP_ALERT_VISIBILITY_META[iss.mapAlertVisibility ?? 'MEMBERS'].shortLabel
                  }]</span></div>`
              )
              .join('')}
          </div>`
        : '';

      const logsPopupSection =
        plotLogs.length > 0
          ? `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:#f5f5f4;border:1px solid #e7e5e4;">
              <div style="font-size:11px;font-weight:700;color:#1c1917;margin-bottom:2px;">บันทึกแปลงนาล่าสุด</div>
              ${plotLogs
                .map(
                  (lg) =>
                    `<div style="font-size:11px;color:#44403c;">${lg.done ? '✅' : '⏳'} ${lg.title} <span style="color:#78716c;">(${lg.date})</span></div>`
                )
                .join('')}
            </div>`
          : `<div style="margin-top:6px;font-size:11px;color:#78716c;">ยังไม่มีบันทึกแปลงนาที่เปิดดูได้</div>`;

      const plotPopupEl = document.createElement('div');
      plotPopupEl.style.cssText = 'font-family:sans-serif;min-width:235px;max-width:280px;line-height:1.4;';
      plotPopupEl.innerHTML = `
        <div style="font-weight:800;font-size:13px;color:#14532d;">${plot.name}</div>
        <div style="font-size:11px;color:#44403c;margin-top:2px;">เจ้าของ: <strong>${plot.ownerName}</strong></div>
        <div style="font-size:11px;color:#44403c;">พันธุ์ข้าว: <strong>${plot.riceVariety}</strong> • ${plot.rai} ไร่ ${plot.ngan} งาน ${plot.wah} ตร.ว.</div>
        <div style="font-size:10px;color:#78716c;">พิกัด: ${center.lat.toFixed(5)}, ${center.lng.toFixed(5)}</div>
        ${alertPopupSection}
        ${logsPopupSection}
        <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">
          <a href="${gpsUrl}" target="_blank" rel="noopener noreferrer" style="flex:1;text-align:center;background:#1d4ed8;color:#ffffff;font-size:11px;font-weight:700;padding:6px 8px;border-radius:6px;text-decoration:none;">นำทาง GPS ไปแปลงนา</a>
          <a href="/checklists?plotId=${plot.id}" style="flex:1;text-align:center;background:#14532d;color:#ffffff;font-size:11px;font-weight:700;padding:6px 8px;border-radius:6px;text-decoration:none;">เปิดบันทึกแปลง</a>
        </div>
      `;
      if (stateRef.current.onReportPlot) {
        const reportPlotBtn = document.createElement('button');
        reportPlotBtn.type = 'button';
        reportPlotBtn.textContent = 'รายงานแปลงนา';
        reportPlotBtn.style.cssText =
          'margin-top:6px;width:100%;background:#fffbeb;color:#b45309;border:1px solid #fcd34d;border-radius:6px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;';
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
    selectedPlot.id,
    activeActor,
    issueReports,
    activityLogs,
    isDrawNewPlotMode,
  ]);

  // เลื่อนแผนที่ไปยังแปลงนาที่เลือกอัตโนมัติ (เช่น เมื่อกดดูแปลงนาจากหน้าบันทึกหรือแจ้งปัญหา)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPlot?.points?.length) return;
    const bounds = L.latLngBounds(selectedPlot.points as L.LatLngExpression[]);
    if (bounds.isValid()) {
      map.panTo(bounds.getCenter(), { animate: true });
    }
  }, [selectedPlot.id]);

  // เลื่อนแผนที่ไปยังพิกัดจากลิงก์ Google Maps (หาที่แปลงนา)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    if (Number.isFinite(flyToTarget.lat) && Number.isFinite(flyToTarget.lng)) {
      map.flyTo([flyToTarget.lat, flyToTarget.lng], 16, { duration: 0.6 });
    }
  }, [flyToTarget?.nonce]);

  // 4. วาดหมุดบริการหมู่บ้านเป็น "จุดวงๆ (Circular Dot Markers)" แยกสีตามประเภทบริการ + สถานะรอตรวจสอบ/ยืนยันแล้ว
  useEffect(() => {
    const layer = servicePinsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    visibleServicePins.forEach((pin) => {
      const meta = PIN_CATEGORY_META[pin.category] ?? PIN_CATEGORY_META.OTHER;
      const isSelected = pin.id === selectedPinId;
      const isMovingThisPin = pin.id === movingPinId;
      const isPending = pin.approvalStatus === 'PENDING';
      const serviceImg =
        pin.photoUrl ||
        createServicePhotoSvg(meta.color, '#1c241e', meta.label, pin.name, pin.priceRate);

      // จุดวงกลมแยกสีตามประเภทบริการ + ไอคอนกลางวง (มีขนาด iconSize จริงเพื่อให้คลิกและโฮเวอร์แม่นยำ 100%)
      const size = isMovingThisPin ? 44 : isSelected ? 40 : 34;
      const ring = isMovingThisPin
        ? '4px solid #38bdf8'
        : isSelected
        ? '3.5px solid #fde047'
        : isPending
        ? '3px dashed #f59e0b'
        : '2.5px solid #ffffff';
      const serviceIcon = L.divIcon({
        className: 'thunglom-service-dot-pin',
        html: `<div style="position:relative;width:${size}px;height:${size}px;cursor:pointer;">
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

      const canEditPin = canEditServicePin(activeActor, pin);
      const marker = L.marker([pin.lat, pin.lng], {
        icon: serviceIcon,
        draggable: isMovingThisPin,
        zIndexOffset: isMovingThisPin ? 900 : isSelected ? 600 : isPending ? 300 : 100,
      });
      if (isMovingThisPin) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          stateRef.current.onMovePin?.(
            pin.id,
            Number(pos.lat.toFixed(6)),
            Number(pos.lng.toFixed(6))
          );
          setMovingPinId(null);
        });
      }
      marker.bindTooltip(
        `<div style="font-family:sans-serif;font-size:12px;min-width:185px;line-height:1.4;">
          <img src="${serviceImg}" alt="${pin.name}" style="width:100%;height:74px;object-fit:cover;border-radius:6px;margin-bottom:4px;display:block;" />
          <div style="font-weight:700;color:#1c241e;">${pin.name}</div>
          <div style="color:${meta.color};font-weight:700;">${pin.priceRate}</div>
          <div style="color:#57534e;">โทร: ${pin.phone}</div>
          <div style="margin-top:2px;font-weight:700;color:${isPending ? '#b45309' : '#15803d'};">${
            isPending ? 'สถานะ: รอตรวจสอบ (คลิกเพื่อดู/ยืนยัน)' : 'สถานะ: ยืนยันแล้ว'
          }</div>
        </div>`,
        { direction: 'top', offset: [0, -Math.round(size / 2)] }
      );

      // Popup เมื่อคลิกที่จุดวงๆ บนแผนที่ (แสดงรูปภาพ ข้อมูลผู้ปักหมุด/ผู้ให้บริการ นำทาง Google Maps รายงาน และลบหมุด)
      const popupEl = document.createElement('div');
      popupEl.style.cssText = 'font-family:sans-serif;font-size:12px;min-width:220px;line-height:1.45;';
      popupEl.innerHTML = `
        <img src="${serviceImg}" alt="${pin.name}" style="width:100%;height:90px;object-fit:cover;border-radius:8px;margin-bottom:6px;display:block;border:1px solid #e7e5e4;" />
        <div style="font-weight:800;font-size:13px;color:#1c241e;">${pin.name}</div>
        <div style="color:${meta.color};font-weight:700;margin-top:2px;">${pin.priceRate}</div>
        <div style="color:#44403c;font-size:11px;margin-top:3px;">ผู้ให้บริการ: <strong>${pin.ownerName}</strong> • โทร ${pin.phone}</div>
        <div style="color:#57534e;font-size:11px;margin-top:1px;">ผู้ปักหมุด: <strong>${pin.createdBy || pin.ownerName}</strong></div>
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
  }, [visibleServicePins, selectedPinId, movingPinId, canApprovePins, activeActor]);

  // 5. หมุดแก้ไขขอบเขตแปลงนา (โหมด MEASURE_PLOT) หรือ "จุดวงๆ ก่อนปักหมุดบริการ" (โหมด PIN_SERVICE)
  useEffect(() => {
    const layer = verticesLayerRef.current;
    if (!layer) return;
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
    const canDragVertices = hasEditPermission && !isMapPinsLocked;
    pts.forEach((pt, idx) => {
      const pinBg = canDragVertices
        ? '#1b5e20'
        : hasEditPermission && isMapPinsLocked
          ? '#b45309'
          : '#4a554c';
      const pinCursor = canDragVertices
        ? 'grab'
        : hasEditPermission && isMapPinsLocked
          ? 'not-allowed'
          : 'default';
      const pinIcon = L.divIcon({
        className: 'thunglom-vertex-pin',
        html: `<div style="width:24px;height:24px;border-radius:999px;background:${pinBg};color:#ffffff;border:2.5px solid #ffffff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.45);cursor:${pinCursor};">${idx + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker(pt as L.LatLngExpression, {
        icon: pinIcon,
        draggable: canDragVertices,
      });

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
      isFreehandDrawingRef.current = false;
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
    if (!layer) return;
    layer.clearLayers();
    if (!isDrawNewPlotMode || draftPlotPoints.length === 0) return;

    if (draftPlotPoints.length >= 3) {
      L.polygon(draftPlotPoints as L.LatLngExpression[], {
        color: '#f59e0b',
        weight: 3,
        dashArray: '6 4',
        fillColor: '#22c55e',
        fillOpacity: 0.34,
      }).addTo(layer);
    } else if (draftPlotPoints.length === 2) {
      L.polyline(draftPlotPoints as L.LatLngExpression[], {
        color: '#f59e0b',
        weight: 3,
        dashArray: '6 4',
      }).addTo(layer);
    }

    draftPlotPoints.forEach((pt, idx) => {
      const icon = L.divIcon({
        className: 'thunglom-draft-pin',
        html: `<div style="width:24px;height:24px;border-radius:999px;background:#d97706;color:#fff;border:2px solid #fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.45);cursor:grab;">${idx + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const marker = L.marker(pt as L.LatLngExpression, { icon, draggable: true });
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setDraftPlotPoints((prev) =>
          prev.map((item, i) =>
            i === idx ? [Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6))] : item
          )
        );
      });
      marker.addTo(layer);
    });
  }, [isDrawNewPlotMode, draftPlotPoints]);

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
    if (!map) return;
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const latVal = Number(pos.coords.latitude.toFixed(6));
          const lngVal = Number(pos.coords.longitude.toFixed(6));
          map.flyTo([latVal, lngVal], 17, { duration: 0.5 });
          if (mode === 'PIN_SERVICE') {
            onPickDraftPinLatLng(latVal, lngVal);
          }
        },
        () => {
          map.flyTo([18.2266, 100.2419], 16, { duration: 0.5 });
        },
        { timeout: 4000 }
      );
    }
  };

  const handleSaveDraftPlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftPlotPoints.length < 3 || !draftPlotName.trim()) return;
    await onCreateNewPlotWithPoints(draftPlotName, draftVariety, draftPlotPoints);
    setIsDrawNewPlotMode(false);
    setDraftPlotPoints([]);
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[1200] flex flex-col gap-2 bg-stone-950 p-2 sm:p-3'
          : 'space-y-3'
      }
    >
      {/* แถบเครื่องมือวาดแปลงนาใหม่ (เฉพาะโหมดวัดพื้นที่) */}
      {mode === 'MEASURE_PLOT' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
          <span className="font-semibold text-emerald-950">
            คลิกปักหมุด • ลากเลขมุม • กด + เพิ่มจุดกลางเส้น
          </span>
          {!isDrawNewPlotMode ? (
            <button
              type="button"
              onClick={() => {
                setIsDrawNewPlotMode(true);
                setDraftPlotPoints([]);
                setDraftPlotName(`แปลงนาใหม่ของ ${activeActor.name.split(' (')[0]}`);
              }}
              className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 sm:py-1.5 text-xs font-bold text-white hover:bg-emerald-900"
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>วาดแปลงใหม่</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsDrawNewPlotMode(false);
                setDraftPlotPoints([]);
              }}
              className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-2 sm:px-2.5 sm:py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <X className="h-3.5 w-3.5" />
              <span>ยกเลิกการวาด</span>
            </button>
          )}
        </div>
      )}

      {/* ฟอร์มวาดแปลงนาใหม่สด */}
      {isDrawNewPlotMode && (
        <form
          onSubmit={handleSaveDraftPlot}
          className="rounded-lg border-2 border-amber-500 bg-amber-50 p-3 text-xs space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-amber-900">
              แตะมุมแปลงนาบนแผนที่ดาวเทียม — ปักแล้ว {draftPlotPoints.length} จุด
              {draftPlotPoints.length >= 3
                ? ` • ${draftArea.rai} ไร่ ${draftArea.ngan} งาน ${draftArea.wah} ตร.ว.`
                : ' (อย่างน้อย 3 จุด)'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsFreehandDraw((p) => !p)}
                className={`inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded border px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-bold transition ${
                  isFreehandDraw
                    ? 'border-emerald-700 bg-emerald-800 text-white'
                    : 'border-amber-400 bg-white text-amber-900 hover:bg-amber-100'
                }`}
              >
                <PenTool className="h-3 w-3" />
                <span>{isFreehandDraw ? 'ลากตามลูกศร (เปิดอยู่)' : 'ลากตามลูกศร'}</span>
              </button>
              <button
                type="button"
                disabled={draftPlotPoints.length === 0}
                onClick={() => setDraftPlotPoints((prev) => prev.slice(0, -1))}
                className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded border border-amber-400 bg-white px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-bold text-amber-900 disabled:opacity-40"
              >
                <RotateCcw className="h-3 w-3" />
                <span>ย้อน 1 จุด</span>
              </button>
              <button
                type="button"
                disabled={draftPlotPoints.length === 0}
                onClick={() => setDraftPlotPoints([])}
                className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded border border-rose-300 bg-white px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-bold text-rose-700 disabled:opacity-40"
              >
                <Trash2 className="h-3 w-3" />
                <span>ล้างจุด</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <Input density="compact"
              type="text"
              required
              value={draftPlotName}
              onChange={(e) => setDraftPlotName(e.target.value)}
              placeholder="ตั้งชื่อแปลงนาใหม่..."
              className="rounded-md border border-amber-400 bg-white px-2.5 py-1.5 text-xs sm:col-span-6"
            />
            <select
              value={draftVariety}
              onChange={(e) => setDraftVariety(e.target.value)}
              className="rounded-md border border-amber-400 bg-white px-2.5 py-1.5 text-xs sm:col-span-3"
            >
              {riceVarieties.map((v) => (
                <option key={v.code} value={v.code}>
                  {v.nameTh}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={draftPlotPoints.length < 3 || !draftPlotName.trim()}
              className="inline-flex items-center justify-center gap-1 rounded-md bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-40 sm:col-span-3"
            >
              <Check className="h-3.5 w-3.5" />
              <span>บันทึกแปลงนา</span>
            </button>
          </div>
        </form>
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

      {/* แผนที่ดาวเทียมจริงรวมแปลงนา + รูปโปรไฟล์ + หมุดรูปบริการ (+ แผงข้อมูลข้างจอเมื่อขยายแมพใหญ่) */}
      <div className={isFullscreen ? 'flex flex-1 min-h-0 gap-3' : ''}>
      <div
        className={`relative isolate z-0 overflow-hidden rounded-xl border border-stone-200 shadow-inner ${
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

        {/* เส้นกากบาทเล็งพิกัดกึ่งกลางแผนที่ (แสดงเฉพาะตอนอยู่ในโหมดปักหมุดหรือวัดแปลงที่ไม่ได้ล็อก) */}
        {/* เส้นกากบาทเล็งพิกัดกึ่งกลางแผนที่ (ช่วยเล็งจุดที่จะปักหมุดทุกโหมด) */}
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

        {/* ป้ายคำนวณพื้นที่แปลงนาสดบนแผนที่ (สไตล์แอป LING) */}
        {mode === 'MEASURE_PLOT' && (
          <div className="pointer-events-none absolute left-2.5 top-16 sm:left-12 sm:top-2.5 z-[400] rounded-lg border border-emerald-300 bg-white/95 px-2.5 py-1.5 text-[11px] shadow-sm backdrop-blur-xs">
            <div className="font-bold text-emerald-950">
              {isDrawNewPlotMode
                ? `วาดใหม่: ${draftArea.rai} ไร่ ${draftArea.ngan} งาน ${draftArea.wah} ตร.ว.`
                : `คำนวณสด: ${liveMeasuredArea.rai} ไร่ ${liveMeasuredArea.ngan} งาน ${liveMeasuredArea.wah} ตร.ว.`}
            </div>
            <div className="text-[10px] font-semibold text-stone-600">
              {isDrawNewPlotMode
                ? `${draftArea.decimalRai.toFixed(2)} ไร่ · ${Math.round(draftArea.areaSqm).toLocaleString()} ตร.ม.`
                : `${liveMeasuredArea.decimalRai.toFixed(2)} ไร่ · ${Math.round(liveMeasuredArea.areaSqm).toLocaleString()} ตร.ม.`}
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
          <div className="inline-flex rounded-lg border border-stone-300 bg-white/95 p-0.5 shadow-sm">
            <button
              type="button"
              onClick={() => setBasemap('google-hybrid')}
              className={`inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-md px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-bold transition ${
                basemap === 'google-hybrid'
                  ? 'bg-emerald-800 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Satellite className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">ดาวเทียม+ชื่อ</span>
            </button>
            <button
              type="button"
              onClick={() => setBasemap('esri-satellite')}
              className={`inline-flex min-h-[44px] sm:min-h-0 items-center rounded-md px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-semibold transition ${
                basemap === 'esri-satellite'
                  ? 'bg-emerald-800 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <span className="hidden sm:inline">ดาวเทียมล้วน</span>
              <span className="sm:hidden">ดาวเทียม</span>
            </button>
            <button
              type="button"
              onClick={() => setBasemap('street')}
              className={`inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-md px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-semibold transition ${
                basemap === 'street'
                  ? 'bg-emerald-800 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">แผนที่ถนน</span>
            </button>
          </div>

          {isFullscreen && fullscreenSidePanel && (
            <button
              type="button"
              onClick={() => setIsFullscreenSideOpen((p) => !p)}
              className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-stone-800 shadow-sm hover:bg-stone-100"
            >
              <span>{isFullscreenSideOpen ? 'ซ่อนแผงข้าง' : 'แสดงแผงข้อมูล'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? 'ย่อแผนที่กลับขนาดปกติ' : 'เปิดโหมดแผนที่ใหญ่เต็มจอ'}
            className={`inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-lg border px-3 py-2 sm:px-2.5 sm:py-1.5 text-[11px] font-bold shadow-sm transition ${
              isFullscreen
                ? 'border-rose-300 bg-rose-600 text-white hover:bg-rose-700'
                : 'border-emerald-300 bg-emerald-800 text-white hover:bg-emerald-900'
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

        {/* แถบเครื่องมือและข้อมูลลอยลากย้ายได้ & พับได้ (แสดงบนแผนที่ทั้งโหมดปกติและแมพใหญ่) */}
        {(isFullscreen || mapFloatingPanels) && (
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            style={{ left: `${floatingPos.x}px`, top: `${floatingPos.y}px` }}
            className={`absolute z-[450] rounded-xl border border-stone-300 bg-white/95 shadow-lg backdrop-blur-sm select-none ${
              isFloatingMinimized
                ? 'w-auto max-w-[calc(100%-4.25rem)]'
                : 'w-[340px] sm:w-[390px] max-w-[calc(100%-1.25rem)]'
            }`}
          >
            <div
              onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                e.stopPropagation();
                e.preventDefault();
                dragOriginRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: floatingPos.x,
                  origY: floatingPos.y,
                };
                const onMove = (ev: PointerEvent) => {
                  if (!dragOriginRef.current) return;
                  const dx = ev.clientX - dragOriginRef.current.startX;
                  const dy = ev.clientY - dragOriginRef.current.startY;
                  const maxX = Math.max(8, window.innerWidth - 120);
                  const maxY = Math.max(8, window.innerHeight - 60);
                  setFloatingPos({
                    x: Math.min(maxX, Math.max(8, dragOriginRef.current.origX + dx)),
                    y: Math.min(maxY, Math.max(8, dragOriginRef.current.origY + dy)),
                  });
                };
                const onUp = () => {
                  dragOriginRef.current = null;
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                  window.removeEventListener('pointercancel', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
              }}
              className={`flex touch-none cursor-grab active:cursor-grabbing items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-bold text-stone-800 ${
                !isFloatingMinimized ? 'border-b border-stone-200' : ''
              }`}
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                <span className="truncate">
                  {isFloatingMinimized ? 'แผงบนแมพ' : 'แผงเครื่องมือ & ข้อมูล (ลากย้ายได้)'}
                </span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {mapFloatingPanels && isFloatingMinimized && (
                  <>
                    {(
                      [
                        ['tools', 'เครื่องมือ'],
                        ['plots', 'แปลงนา'],
                        ['services', 'บริการ'],
                      ] as const
                    ).map(([tabKey, tabLabel]) => (
                      <button
                        key={tabKey}
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveFloatingTab(tabKey);
                          setIsFloatingMinimized(false);
                        }}
                        className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        {tabLabel}
                      </button>
                    ))}
                  </>
                )}
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsFloatingMinimized((p) => !p);
                  }}
                  className="min-h-[28px] sm:min-h-0 rounded-md border border-stone-300 bg-stone-100 px-2 py-1 text-[10px] font-bold text-stone-800 hover:bg-stone-200"
                >
                  {isFloatingMinimized ? 'เปิด' : 'พับ'}
                </button>
              </div>
            </div>
            {!isFloatingMinimized && (
              <div className="p-2.5 space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={mode === 'VIEW'}
                    onClick={() => {
                      setIsDrawNewPlotMode(false);
                      onModeChange?.('VIEW');
                    }}
                    className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10.5px] font-bold whitespace-nowrap transition ${
                      mode === 'VIEW'
                        ? 'bg-emerald-800 text-white shadow-xs ring-2 ring-emerald-800/20'
                        : 'border border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                    <span>ดูปกติ</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === 'MEASURE_PLOT'}
                    onClick={() => onModeChange?.('MEASURE_PLOT')}
                    className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10.5px] font-bold whitespace-nowrap transition ${
                      mode === 'MEASURE_PLOT'
                        ? 'bg-emerald-800 text-white shadow-xs ring-2 ring-emerald-800/20'
                        : 'border border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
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
                    className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10.5px] font-bold whitespace-nowrap transition ${
                      mode === 'PIN_SERVICE'
                        ? 'bg-emerald-800 text-white shadow-xs ring-2 ring-emerald-800/20'
                        : 'border border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>ปักหมุดบริการ</span>
                  </button>
                </div>

                {mapFloatingPanels ? (
                  <>
                    <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-1 text-[10.5px] font-bold">
                      {(
                        [
                          ['tools', 'เครื่องมือแปลง'],
                          ['plots', 'แปลงนา'],
                          ['services', 'ทะเบียนบริการ'],
                        ] as const
                      ).map(([tabKey, tabLabel]) => (
                        <button
                          key={tabKey}
                          type="button"
                          onClick={() => setActiveFloatingTab(tabKey)}
                          className={`rounded-md px-1.5 py-1.5 transition whitespace-nowrap ${
                            activeFloatingTab === tabKey
                              ? 'bg-white text-emerald-900 shadow-xs'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          {tabLabel}
                        </button>
                      ))}
                    </div>
                    <div
                      className={`${
                        isFullscreen ? 'max-h-[56vh]' : 'max-h-[305px]'
                      } overflow-y-auto pr-0.5 space-y-2`}
                    >
                      {mapFloatingPanels[activeFloatingTab]}
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] text-stone-700">
                    <div className="font-bold text-stone-900 truncate">{selectedPlot.name}</div>
                    <div>
                      {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว.
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* แถบปุ่มลอยกลางด้านล่างจอ (ปักตรงเป้า / เพิ่มจุด / Undo / Redo / ล็อกหมุด / ปิดโหมด) */}
        {(mode !== 'VIEW' || isFullscreen) && (
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="absolute bottom-2 left-2 right-2 sm:bottom-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-[650] sm:max-w-[calc(100%-1rem)] flex flex-nowrap overflow-x-auto items-center justify-between sm:justify-center gap-1.5 rounded-2xl border border-stone-300 bg-white/95 px-2.5 py-1.5 shadow-lg backdrop-blur-sm"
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
              <button
                type="button"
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
                      setDraftPlotPoints((prev) => [...prev, pt]);
                    } else {
                      onAddVertexAtLatLng(pt);
                    }
                  } else {
                    onAddVertexPin?.();
                  }
                }}
                title="เพิ่มจุดมุมแปลงตรงกากบาทกลางจอ"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 rounded-xl bg-emerald-800 px-2.5 py-1.5 text-[11px] font-bold text-white whitespace-nowrap hover:bg-emerald-900 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">เพิ่มจุดตรงเป้า</span>
              </button>
              {!isDrawNewPlotMode && (
                <button
                  type="button"
                  disabled={!hasEditPermission || isMapPinsLocked || selectedPlot.points.length === 0}
                  onClick={() => {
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
                  title="ย้ายหมุดมุมที่อยู่ใกล้เป้ากลางจอที่สุดมาวางตรงเป้า"
                  className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-900 whitespace-nowrap hover:bg-emerald-100 disabled:opacity-40"
                >
                  <Crosshair className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">ย้ายมุมมาตรงเป้า</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMapPinsLocked((prev) => !prev)}
                title={isMapPinsLocked ? 'ปลดล็อกหมุดบนแผนที่' : 'ล็อกหมุดบนแผนที่กันเผลอลาก'}
                className={`inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap transition ${
                  isMapPinsLocked
                    ? 'border-amber-600 bg-amber-600 text-white hover:bg-amber-700'
                    : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                }`}
              >
                {isMapPinsLocked ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <Unlock className="h-3.5 w-3.5 shrink-0" />}
                <span className="hidden sm:inline">{isMapPinsLocked ? 'ล็อกหมุดอยู่' : 'ล็อกหมุด'}</span>
              </button>
              <button
                type="button"
                disabled={!hasEditPermission || undoCount === 0}
                onClick={() => onUndoPin?.()}
                title="ย้อนกลับ"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] font-bold text-stone-800 whitespace-nowrap hover:bg-stone-100 disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">ย้อนกลับ</span>
              </button>
              <button
                type="button"
                disabled={!hasEditPermission || redoCount === 0}
                onClick={() => onRedoPin?.()}
                title="ทำซ้ำ"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] font-bold text-stone-800 whitespace-nowrap hover:bg-stone-100 disabled:opacity-40"
              >
                <Redo2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">ทำซ้ำ</span>
              </button>
              <button
                type="button"
                disabled={!hasEditPermission || isMapPinsLocked || selectedPlot.points.length <= 3}
                onClick={() => onRemoveLastPin?.()}
                title="ลบจุดล่าสุด"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-800 whitespace-nowrap hover:bg-rose-100 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">ลบจุด</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsDrawNewPlotMode(false);
                  setIsFreehandDraw(false);
                  onModeChange?.('VIEW');
                }}
                title="ปิดโหมดกลับหน้าปกติ"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-0 items-center justify-center gap-1 rounded-xl border border-stone-300 bg-stone-100 px-2.5 py-1.5 text-[11px] font-bold text-stone-800 whitespace-nowrap hover:bg-stone-200"
              >
                <X className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">ปิดโหมด</span>
              </button>
            </>
          )}
          {isFullscreen && (
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1 rounded-xl border border-stone-300 bg-stone-100 px-2.5 py-1.5 text-[11px] font-bold text-stone-800 whitespace-nowrap hover:bg-stone-200"
            >
              <Minimize2 className="h-3.5 w-3.5 shrink-0" />
              <span>ออกแมพใหญ่</span>
            </button>
          )}
        </div>
        )}

        {/* ปุ่มมุมมองและ GPS มุมล่างขวา (เว้นระยะเหนือแถบปุ่มกลางล่างจอเมื่อเปิดโหมดแก้ไข) */}
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className={`absolute right-2.5 z-[650] flex items-center gap-1.5 ${
            mode !== 'VIEW' || isFullscreen ? 'bottom-20 sm:bottom-[76px]' : 'bottom-3 sm:bottom-6'
          }`}
        >
          <button
            type="button"
            onClick={handleLocateGps}
            title="ไปยังพิกัด GPS ปัจจุบัน"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 items-center justify-center gap-1 rounded-md border border-emerald-300 bg-emerald-50/95 px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-bold text-emerald-900 shadow-sm hover:bg-emerald-100"
          >
            <LocateFixed className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span className="hidden sm:inline">พิกัดฉัน</span>
          </button>
          <button
            type="button"
            onClick={handleFocusSelected}
            title="โฟกัสแปลงที่เลือก"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 items-center justify-center gap-1 rounded-md border border-stone-300 bg-white/95 px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-semibold text-stone-800 shadow-sm hover:bg-stone-100"
          >
            <Crosshair className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-emerald-800" />
            <span className="hidden sm:inline">โฟกัสแปลง</span>
          </button>
          <button
            type="button"
            onClick={handleFitAll}
            title="ดูแปลงทั้งหมด"
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 items-center justify-center gap-1 rounded-md border border-stone-300 bg-white/95 px-2.5 py-1.5 sm:px-2 sm:py-1 text-[11px] font-semibold text-stone-800 shadow-sm hover:bg-stone-100"
          >
            <Maximize2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-emerald-800" />
            <span className="hidden sm:inline">ดูทั้งหมด</span>
          </button>
        </div>
      </div>
      {isFullscreen && fullscreenSidePanel && isFullscreenSideOpen && (
        <aside className="hidden lg:block w-80 shrink-0 overflow-y-auto rounded-xl border border-stone-200 bg-white p-3.5 shadow-lg">
          {fullscreenSidePanel}
        </aside>
      )}
      </div>
    </div>
  );
}
