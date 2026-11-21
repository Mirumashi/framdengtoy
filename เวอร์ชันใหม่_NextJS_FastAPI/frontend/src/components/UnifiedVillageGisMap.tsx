"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  Crosshair,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  PenTool,
  RotateCcw,
  Satellite,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActorSession,
  FarmPlot,
  LatLngTuple,
  PIN_CATEGORY_META,
  PinCategory,
  VillageServicePin,
  createOwnerAvatarSvg,
  createServicePhotoSvg,
} from '../types/thunglom';
import { calculatePolygonAreaThai } from '../context/ThungLomContext';

export type UnifiedMapMode = 'PIN_SERVICE' | 'MEASURE_PLOT';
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
  activeActor: ActorSession;
  hasEditPermission: boolean;
  onSelectPlot: (plot: FarmPlot) => void;
  onSelectPin: (pinId: string) => void;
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
  activeActor,
  hasEditPermission,
  onSelectPlot,
  onSelectPin,
  onPickDraftPinLatLng,
  onAddVertexAtLatLng,
  onInsertVertexAt,
  onMoveVertex,
  onDeleteVertexAt,
  onCreateNewPlotWithPoints,
}: UnifiedVillageGisMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const plotsLayerRef = useRef<L.LayerGroup | null>(null);
  const verticesLayerRef = useRef<L.LayerGroup | null>(null);
  const servicePinsLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapType>('google-hybrid');
  const [isDrawNewPlotMode, setIsDrawNewPlotMode] = useState<boolean>(false);
  const [draftPlotPoints, setDraftPlotPoints] = useState<LatLngTuple[]>([]);
  const [draftPlotName, setDraftPlotName] = useState<string>('');
  const [draftVariety, setDraftVariety] = useState<string>('KDML105');

  const draftArea = useMemo(() => calculatePolygonAreaThai(draftPlotPoints), [draftPlotPoints]);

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
      if (p.approvalStatus !== 'APPROVED') return false;
      if (pinCategoryFilter !== 'ALL' && p.category !== pinCategoryFilter) return false;
      return true;
    });
  }, [servicePins, pinCategoryFilter]);

  const stateRef = useRef({
    mode,
    isDrawNewPlotMode,
    hasEditPermission,
    onSelectPlot,
    onSelectPin,
    onPickDraftPinLatLng,
    onAddVertexAtLatLng,
    onInsertVertexAt,
    onMoveVertex,
    onDeleteVertexAt,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      isDrawNewPlotMode,
      hasEditPermission,
      onSelectPlot,
      onSelectPin,
      onPickDraftPinLatLng,
      onAddVertexAtLatLng,
      onInsertVertexAt,
      onMoveVertex,
      onDeleteVertexAt,
    };
  }, [
    mode,
    isDrawNewPlotMode,
    hasEditPermission,
    onSelectPlot,
    onSelectPin,
    onPickDraftPinLatLng,
    onAddVertexAtLatLng,
    onInsertVertexAt,
    onMoveVertex,
    onDeleteVertexAt,
  ]);

  // 1. สร้างแผนที่ Leaflet จริง
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [19.3152, 99.9848],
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

      if (st.mode === 'PIN_SERVICE') {
        st.onPickDraftPinLatLng(lat, lng);
        return;
      }

      if (st.isDrawNewPlotMode) {
        setDraftPlotPoints((prev) => [...prev, [lat, lng]]);
        return;
      }

      if (st.hasEditPermission) {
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

      const polygon = L.polygon(plot.points as L.LatLngExpression[], {
        color: isSelected ? '#ffffff' : plot.strokeColor || plot.color || '#1b5e20',
        weight: isSelected ? 3.5 : 2,
        fillColor: plot.color || '#1b5e20',
        fillOpacity: isSelected ? 0.42 : 0.26,
        dashArray: isSelected ? undefined : '4 3',
        interactive: !isDrawNewPlotMode,
      });

      polygon.bindTooltip(
        `<div style="font-family:sans-serif;line-height:1.35;min-width:155px;">
          <div style="font-weight:700;color:#1c241e;font-size:12px;">${plot.name}</div>
          <div style="color:#1b5e20;font-size:11px;font-weight:600;">เจ้าของ: ${plot.ownerName}${
            isMine ? ' • แปลงของท่าน' : ''
          }</div>
          <div style="color:#4a554c;font-size:11px;">${plot.rai} ไร่ ${plot.ngan} งาน ${plot.wah} ตร.ว. • พันธุ์ ${plot.riceVariety}</div>
        </div>`,
        { sticky: true, direction: 'top', className: 'thunglom-plot-tooltip' }
      );

      polygon.on('click', (ev) => {
        if (stateRef.current.isDrawNewPlotMode || stateRef.current.mode === 'PIN_SERVICE') return;
        L.DomEvent.stopPropagation(ev);
        stateRef.current.onSelectPlot(plot);
      });

      polygon.addTo(layer);

      // รูปโปรไฟล์เจ้าของแปลงนา (Avatar วงกลม + ป้ายชื่อสั้น) ตรงกลางแปลงนา
      const center = polygon.getBounds().getCenter();
      const shortName = plot.ownerName.replace(/^(นาย|นางสาว|นาง)/, '').split(' ')[0];
      const avatarSrc =
        plot.profilePhoto ||
        createOwnerAvatarSvg(shortName.slice(0, 2), plot.color || '#1b5e20', '#2e7d32');

      const profileIcon = L.divIcon({
        className: 'thunglom-plot-profile-pin',
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
          <div style="width:36px;height:36px;border-radius:999px;overflow:hidden;border:2.5px solid ${
            isSelected ? '#fde047' : '#ffffff'
          };box-shadow:0 3px 10px rgba(0,0,0,0.42);background:${plot.color || '#1b5e20'};">
            <img src="${avatarSrc}" alt="${shortName}" style="width:100%;height:100%;object-fit:cover;display:block;" />
          </div>
          <div style="margin-top:2px;background:${
            isMine ? '#14532d' : 'rgba(255,255,255,0.95)'
          };color:${
            isMine ? '#ffffff' : '#1c241e'
          };border:1.5px solid ${
            plot.color || '#1b5e20'
          };border-radius:999px;padding:1px 7px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.28);">
            ${shortName} • ${plot.rai} ไร่
          </div>
        </div>`,
        iconSize: [0, 0],
      });

      const avatarMarker = L.marker(center, {
        icon: profileIcon,
        interactive: !isDrawNewPlotMode,
      });
      avatarMarker.on('click', (ev) => {
        if (stateRef.current.isDrawNewPlotMode) return;
        L.DomEvent.stopPropagation(ev);
        stateRef.current.onSelectPlot(plot);
      });
      avatarMarker.addTo(layer);
    });
  }, [
    visiblePlots,
    selectedPlot.id,
    activeActor.memberId,
    activeActor.userId,
    isDrawNewPlotMode,
  ]);

  // 4. วาดหมุดบริการหมู่บ้านพร้อม "รูปภาพของบริการ" วงกลมสวยเด่นบนแผนที่เดียวกัน
  useEffect(() => {
    const layer = servicePinsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    visibleServicePins.forEach((pin) => {
      const meta = PIN_CATEGORY_META[pin.category];
      const isSelected = pin.id === selectedPinId;
      const serviceImg =
        pin.photoUrl ||
        createServicePhotoSvg(meta.color, '#1c241e', meta.label, pin.name, pin.priceRate);

      const serviceIcon = L.divIcon({
        className: 'thunglom-service-photo-pin',
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);cursor:pointer;">
          <div style="width:40px;height:40px;border-radius:12px;overflow:hidden;border:2.5px solid ${
            isSelected ? '#fde047' : meta.color
          };box-shadow:0 4px 12px rgba(0,0,0,0.42);background:#ffffff;">
            <img src="${serviceImg}" alt="${pin.name}" style="width:100%;height:100%;object-fit:cover;display:block;" />
          </div>
          <div style="margin-top:2px;background:${meta.color};color:#ffffff;border:1.5px solid #ffffff;border-radius:999px;padding:1px 7px;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.35);">
            ${pin.categoryLabel.split('แต่ละแห่ง')[0]}
          </div>
        </div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([pin.lat, pin.lng], { icon: serviceIcon });
      marker.bindTooltip(
        `<div style="font-family:sans-serif;font-size:11px;min-width:165px;">
          <div style="font-weight:700;color:#1c241e;">${pin.name}</div>
          <div style="color:${meta.color};font-weight:700;">${pin.priceRate}</div>
          <div style="color:#57534e;">โทร: ${pin.phone}</div>
        </div>`,
        { direction: 'top', offset: [0, -48] }
      );
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        stateRef.current.onSelectPin(pin.id);
      });
      marker.addTo(layer);
    });
  }, [visibleServicePins, selectedPinId]);

  // 5. หมุดแก้ไขขอบเขตแปลงนา (โหมด MEASURE_PLOT) หรือหมุดสีแดงจุดปักบริการใหม่ (โหมด PIN_SERVICE)
  useEffect(() => {
    const layer = verticesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (mode === 'PIN_SERVICE') {
      const draftPinIcon = L.divIcon({
        className: 'thunglom-draft-service-pin',
        html: `<div style="display:inline-flex;align-items:center;gap:4px;background:#dc2626;color:#ffffff;border:2.5px solid #ffffff;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 3px 12px rgba(220,38,38,0.5);transform:translate(-50%,-100%);cursor:grab;">
          <span>● จุดที่จะปักหมุดใหม่</span>
        </div>`,
        iconSize: [0, 0],
      });
      const marker = L.marker([draftPinLat, draftPinLng], {
        icon: draftPinIcon,
        draggable: true,
      });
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
    pts.forEach((pt, idx) => {
      const pinIcon = L.divIcon({
        className: 'thunglom-vertex-pin',
        html: `<div style="width:24px;height:24px;border-radius:999px;background:${
          hasEditPermission ? '#1b5e20' : '#4a554c'
        };color:#ffffff;border:2.5px solid #ffffff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.45);cursor:${
          hasEditPermission ? 'grab' : 'default'
        };">${idx + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker(pt as L.LatLngExpression, {
        icon: pinIcon,
        draggable: hasEditPermission,
      });

      if (hasEditPermission) {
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
        marker.bindPopup(popupEl);
      }

      marker.addTo(layer);

      if (hasEditPermission && pts.length >= 3) {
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
  }, [mode, draftPinLat, draftPinLng, selectedPlot, hasEditPermission, isDrawNewPlotMode]);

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
    visiblePlots.forEach((p) => p.points.forEach((pt) => coords.push(pt)));
    visibleServicePins.forEach((s) => coords.push([s.lat, s.lng]));
    if (coords.length > 0) {
      map.flyToBounds(L.latLngBounds(coords), { padding: [45, 45], maxZoom: 16, duration: 0.45 });
    }
  };

  const handleFocusSelected = () => {
    const map = mapRef.current;
    if (!map || selectedPlot.points.length === 0) return;
    map.flyToBounds(L.latLngBounds(selectedPlot.points as L.LatLngExpression[]), {
      padding: [65, 65],
      maxZoom: 17,
      duration: 0.45,
    });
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
          map.flyTo([19.3152, 99.9848], 16, { duration: 0.5 });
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
    <div className="space-y-3">
      {/* แถบเครื่องมือวาดแปลงนาใหม่ (เฉพาะโหมดวัดพื้นที่) */}
      {mode === 'MEASURE_PLOT' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
          <span className="font-semibold text-emerald-950">
            โหมดวัดพื้นที่แปลงนา: คลิกบนแผนที่เพื่อปักหมุด ลากจุดเลขมุม หรือกด + กลางเส้นขอบ
          </span>
          {!isDrawNewPlotMode ? (
            <button
              type="button"
              onClick={() => {
                setIsDrawNewPlotMode(true);
                setDraftPlotPoints([]);
                setDraftPlotName(`แปลงนาใหม่ของ ${activeActor.name.split(' (')[0]}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-900"
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>วาดแปลงนาใหม่บนแผนที่</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsDrawNewPlotMode(false);
                setDraftPlotPoints([]);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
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
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={draftPlotPoints.length === 0}
                onClick={() => setDraftPlotPoints((prev) => prev.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2 py-1 text-[11px] font-bold text-amber-900 disabled:opacity-40"
              >
                <RotateCcw className="h-3 w-3" />
                <span>ย้อน 1 จุด</span>
              </button>
              <button
                type="button"
                disabled={draftPlotPoints.length === 0}
                onClick={() => setDraftPlotPoints([])}
                className="inline-flex items-center gap-1 rounded border border-rose-300 bg-white px-2 py-1 text-[11px] font-bold text-rose-700 disabled:opacity-40"
              >
                <Trash2 className="h-3 w-3" />
                <span>ล้างจุด</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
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
              <option value="KDML105">ขาวดอกมะลิ 105</option>
              <option value="RD6">กข6</option>
              <option value="RD43">กข43</option>
              <option value="RD79">กข79</option>
              <option value="RICEBERRY">ไรซ์เบอร์รี่</option>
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

      {/* แผนที่ดาวเทียมจริงรวมแปลงนา + รูปโปรไฟล์ + หมุดรูปบริการ */}
      <div className="relative overflow-hidden rounded-xl border border-stone-200 shadow-inner">
        <div
          ref={containerRef}
          className={`h-[480px] w-full z-0 ${
            mode === 'PIN_SERVICE' || isDrawNewPlotMode ? 'cursor-crosshair' : ''
          }`}
          aria-label="แผนที่ดาวเทียมรวมแปลงนาและพิกัดบริการชุมชนบ้านทุ่งล้อม ม.9"
        />

        {/* ปุ่มสลับชั้นภาพแผนที่มุมขวาบน */}
        <div className="absolute right-2.5 top-2.5 z-[400] inline-flex rounded-lg border border-stone-300 bg-white/95 p-0.5 shadow-sm">
          <button
            type="button"
            onClick={() => setBasemap('google-hybrid')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
              basemap === 'google-hybrid'
                ? 'bg-emerald-800 text-white'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <Satellite className="h-3.5 w-3.5" />
            <span>ดาวเทียม+ชื่อ</span>
          </button>
          <button
            type="button"
            onClick={() => setBasemap('esri-satellite')}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              basemap === 'esri-satellite'
                ? 'bg-emerald-800 text-white'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            ดาวเทียมล้วน
          </button>
          <button
            type="button"
            onClick={() => setBasemap('street')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              basemap === 'street'
                ? 'bg-emerald-800 text-white'
                : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>แผนที่ถนน</span>
          </button>
        </div>

        {/* ปุ่มมุมมองและ GPS มุมล่างขวา */}
        <div className="absolute bottom-2.5 right-2.5 z-[400] flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleLocateGps}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50/95 px-2.5 py-1 text-[11px] font-bold text-emerald-900 shadow-sm hover:bg-emerald-100"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span>พิกัดปัจจุบัน</span>
          </button>
          <button
            type="button"
            onClick={handleFocusSelected}
            className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-stone-800 shadow-sm hover:bg-stone-100"
          >
            <Crosshair className="h-3.5 w-3.5 text-emerald-800" />
            <span>โฟกัสแปลง</span>
          </button>
          <button
            type="button"
            onClick={handleFitAll}
            className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-stone-800 shadow-sm hover:bg-stone-100"
          >
            <Maximize2 className="h-3.5 w-3.5 text-emerald-800" />
            <span>ดูทั้งหมด</span>
          </button>
        </div>
      </div>
    </div>
  );
}
