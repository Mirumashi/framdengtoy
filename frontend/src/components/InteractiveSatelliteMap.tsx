"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Crosshair,
  Eye,
  Layers,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Satellite,
  Users,
} from 'lucide-react';
import {
  ActorSession,
  FarmPlot,
  INITIAL_SERVICE_PINS,
  LatLngTuple,
  PIN_CATEGORY_META,
} from '../types/thunglom';

interface InteractiveSatelliteMapProps {
  plots: FarmPlot[];
  selectedPlot: FarmPlot;
  activeActor: ActorSession;
  hasEditPermission: boolean;
  onSelectPlot: (plot: FarmPlot) => void;
  onAddVertexAtLatLng: (point: LatLngTuple) => void;
  onMoveVertex: (vertexIndex: number, newPoint: LatLngTuple) => void;
}

type BasemapType = 'satellite' | 'street';

export default function InteractiveSatelliteMap({
  plots,
  selectedPlot,
  activeActor,
  hasEditPermission,
  onSelectPlot,
  onAddVertexAtLatLng,
  onMoveVertex,
}: InteractiveSatelliteMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const plotsLayerRef = useRef<L.LayerGroup | null>(null);
  const verticesLayerRef = useRef<L.LayerGroup | null>(null);
  const servicePinsLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapType>('satellite');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [isClickToPinMode, setIsClickToPinMode] = useState<boolean>(false);
  const [showServicePins, setShowServicePins] = useState<boolean>(true);
  const [showAllLabels, setShowAllLabels] = useState<boolean>(true);

  // เก็บ callback ล่าสุดใน ref เพื่อไม่ให้ Leaflet event listener เก่าค้าง
  const callbacksRef = useRef({
    onSelectPlot,
    onAddVertexAtLatLng,
    onMoveVertex,
    isClickToPinMode,
    hasEditPermission,
  });

  useEffect(() => {
    callbacksRef.current = {
      onSelectPlot,
      onAddVertexAtLatLng,
      onMoveVertex,
      isClickToPinMode,
      hasEditPermission,
    };
  }, [onSelectPlot, onAddVertexAtLatLng, onMoveVertex, isClickToPinMode, hasEditPermission]);

  // ปิดโหมดคลิกปักหมุดอัตโนมัติหากสลับไปดูแปลงที่ไม่มีสิทธิ์แก้ไข
  useEffect(() => {
    if (!hasEditPermission && isClickToPinMode) {
      setIsClickToPinMode(false);
    }
  }, [hasEditPermission, isClickToPinMode]);

  // สรุปรายชื่อเจ้าของแปลงทั้งหมดในหมู่บ้านสำหรับตัวกรองรายบุคคล
  const ownerSummaryList = useMemo(() => {
    const map = new Map<
      string,
      { memberId: string; ownerName: string; color: string; count: number; totalRai: number }
    >();
    plots.forEach((p) => {
      const existing = map.get(p.memberId);
      if (existing) {
        existing.count += 1;
        existing.totalRai += p.decimalRai;
      } else {
        map.set(p.memberId, {
          memberId: p.memberId,
          ownerName: p.ownerName,
          color: p.color || '#1b5e20',
          count: 1,
          totalRai: p.decimalRai,
        });
      }
    });
    return Array.from(map.values());
  }, [plots]);

  // กรองแปลงนาที่แสดงบนแผนที่ตามตัวกรองเจ้าของแปลง
  const visiblePlots = useMemo(() => {
    if (ownerFilter === 'ALL') return plots;
    if (ownerFilter === 'MINE') {
      return plots.filter(
        (p) => p.memberId === activeActor.memberId || p.userId === activeActor.userId
      );
    }
    return plots.filter((p) => p.memberId === ownerFilter);
  }, [plots, ownerFilter, activeActor.memberId, activeActor.userId]);

  // 1. สร้างแผนที่ Leaflet ครั้งแรก
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [19.3142, 99.9845],
      zoom: 15,
      zoomControl: true,
      attributionControl: true,
    });

    plotsLayerRef.current = L.layerGroup().addTo(map);
    servicePinsLayerRef.current = L.layerGroup().addTo(map);
    verticesLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const { isClickToPinMode: pinMode, hasEditPermission: canEdit, onAddVertexAtLatLng: addFn } =
        callbacksRef.current;
      if (pinMode && canEdit) {
        addFn([Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))]);
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      plotsLayerRef.current = null;
      verticesLayerRef.current = null;
      servicePinsLayerRef.current = null;
    };
  }, []);

  // 2. สลับชั้นแผนที่พื้นหลัง (ภาพถ่ายดาวเทียม Esri vs แผนที่ถนน OpenStreetMap)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl =
      basemap === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const attribution =
      basemap === 'satellite'
        ? 'Tiles &copy; Esri — ภาพถ่ายดาวเทียมบ้านทุ่งล้อม หมู่ที่ 9'
        : '&copy; OpenStreetMap contributors';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      maxZoom: 19,
      attribution,
    }).addTo(map);
  }, [basemap]);

  // 3. วาดแปลงนาของสมาชิกแต่ละคนทั้งหมดบนแผนที่จริง
  useEffect(() => {
    const layer = plotsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    visiblePlots.forEach((plot) => {
      if (!plot.points || plot.points.length < 3) return;
      const isSelected = plot.id === selectedPlot.id;
      const isMine =
        plot.memberId === activeActor.memberId || plot.userId === activeActor.userId;

      const polygon = L.polygon(plot.points as L.LatLngExpression[], {
        color: isSelected ? '#ffffff' : plot.strokeColor || '#1b5e20',
        weight: isSelected ? 3.5 : 2,
        fillColor: plot.color || '#1b5e20',
        fillOpacity: isSelected ? 0.45 : 0.28,
        dashArray: isSelected ? undefined : '4 3',
      });

      const tooltipHtml = `
        <div style="font-family: sans-serif; line-height: 1.35; min-width: 150px;">
          <div style="font-weight: 700; color: #1c241e; font-size: 12px;">${plot.name}</div>
          <div style="color: #1b5e20; font-size: 11px; font-weight: 600;">
            เจ้าของ: ${plot.ownerName}${isMine ? ' (แปลงของท่าน)' : ''}
          </div>
          <div style="color: #4a554c; font-size: 11px;">
            ${plot.rai} ไร่ ${plot.ngan} งาน ${plot.wah} ตร.ว. • พันธุ์ ${plot.riceVariety}
          </div>
        </div>
      `;

      polygon.bindTooltip(tooltipHtml, {
        permanent: showAllLabels && isSelected,
        direction: 'center',
        className: 'thunglom-plot-tooltip',
        opacity: 0.95,
      });

      polygon.on('click', (ev) => {
        // หากอยู่ในโหมดคลิกปักหมุดและคลิกบนแปลงที่เลือกอยู่ ให้ปล่อยผ่านไปที่ map click เพื่อปักหมุด
        if (callbacksRef.current.isClickToPinMode && isSelected && callbacksRef.current.hasEditPermission) {
          return;
        }
        L.DomEvent.stopPropagation(ev);
        callbacksRef.current.onSelectPlot(plot);
      });

      polygon.addTo(layer);

      // ป้ายชื่อเจ้าของแปลงแบบย่อบนแผนที่เมื่อเปิดแสดงป้ายชื่อทุกแปลง
      if (showAllLabels && !isSelected) {
        const center = polygon.getBounds().getCenter();
        const badgeIcon = L.divIcon({
          className: 'thunglom-owner-badge',
          html: `<div style="background: rgba(255,255,255,0.92); border: 1.5px solid ${
            plot.color || '#1b5e20'
          }; color: #1c241e; padding: 2px 6px; border-radius: 999px; font-size: 10px; font-weight: 700; white-space: nowrap; box-shadow: 0 1px 4px rgba(0,0,0,0.25); transform: translate(-50%, -50%); display: inline-flex; align-items: center; gap: 4px;">
            <span style="width: 7px; height: 7px; border-radius: 999px; background: ${
              plot.color || '#1b5e20'
            }; display: inline-block;"></span>
            <span>${plot.ownerName.replace(/^(นาย|นางสาว|นาง)/, '')} (${plot.rai} ไร่)</span>
          </div>`,
          iconSize: [0, 0],
        });
        const labelMarker = L.marker(center, { icon: badgeIcon, interactive: true });
        labelMarker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          callbacksRef.current.onSelectPlot(plot);
        });
        labelMarker.addTo(layer);
      }
    });
  }, [visiblePlots, selectedPlot.id, activeActor.memberId, activeActor.userId, showAllLabels]);

  // 4. วาดหมุดมุมแปลง (#1, #2, ...) ของแปลงที่กำลังเลือก (ลากปรับพิกัดได้จริงเมื่อมีสิทธิ์)
  useEffect(() => {
    const layer = verticesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    selectedPlot.points.forEach((pt, idx) => {
      const pinIcon = L.divIcon({
        className: 'thunglom-vertex-pin',
        html: `<div style="width: 22px; height: 22px; border-radius: 999px; background: ${
          hasEditPermission ? '#1b5e20' : '#4a554c'
        }; color: #ffffff; border: 2px solid #ffffff; font-size: 10px; font-weight: 700; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.4); cursor: ${
          hasEditPermission ? 'grab' : 'default'
        };">${idx + 1}</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const marker = L.marker(pt as L.LatLngExpression, {
        icon: pinIcon,
        draggable: hasEditPermission,
      });

      marker.bindTooltip(
        `หมุด #${idx + 1} (${pt[0].toFixed(5)}, ${pt[1].toFixed(5)})${
          hasEditPermission ? ' — ลากเพื่อปรับตำแหน่ง' : ''
        }`,
        { direction: 'top', offset: [0, -10] }
      );

      if (hasEditPermission) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          callbacksRef.current.onMoveVertex(idx, [
            Number(pos.lat.toFixed(6)),
            Number(pos.lng.toFixed(6)),
          ]);
        });
      }

      marker.addTo(layer);
    });
  }, [selectedPlot, hasEditPermission]);

  // 5. วาดหมุดบริการหมู่บ้าน (โรงสี, รถเกี่ยว, โดรน, จุดรับซื้อ) บนแผนที่เดียวกัน
  useEffect(() => {
    const layer = servicePinsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showServicePins) return;

    INITIAL_SERVICE_PINS.filter((p) => p.approvalStatus === 'APPROVED').forEach((pin) => {
      const meta = PIN_CATEGORY_META[pin.category];
      const serviceIcon = L.divIcon({
        className: 'thunglom-service-pin',
        html: `<div style="background: ${meta.color}; color: #ffffff; border: 2px solid #ffffff; border-radius: 6px; padding: 2px 6px; font-size: 10px; font-weight: 700; white-space: nowrap; box-shadow: 0 2px 6px rgba(0,0,0,0.35); transform: translate(-50%, -100%);">
          ${meta.label.split('/')[0]}
        </div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([pin.lat, pin.lng], { icon: serviceIcon });
      marker.bindPopup(`
        <div style="font-family: sans-serif; min-width: 180px;">
          <div style="font-weight: 700; color: #1c241e; font-size: 13px;">${pin.name}</div>
          <div style="color: ${meta.color}; font-size: 11px; font-weight: 600; margin-top: 2px;">${meta.label}</div>
          <div style="color: #3d473f; font-size: 11px; margin-top: 4px;">ค่าบริการ: <strong>${pin.priceRate}</strong></div>
          <div style="color: #4a554c; font-size: 11px;">โทร: ${pin.phone}</div>
        </div>
      `);
      marker.addTo(layer);
    });
  }, [showServicePins]);

  // ฟังก์ชันปรับมุมมองกล้องแผนที่
  const handleFitAllPlots = () => {
    const map = mapRef.current;
    if (!map) return;
    const allCoords: L.LatLngExpression[] = [];
    visiblePlots.forEach((p) => {
      p.points.forEach((pt) => allCoords.push(pt));
    });
    if (allCoords.length > 0) {
      map.fitBounds(L.latLngBounds(allCoords), { padding: [36, 36], maxZoom: 16 });
    }
  };

  const handleFocusSelectedPlot = () => {
    const map = mapRef.current;
    if (!map || selectedPlot.points.length === 0) return;
    map.fitBounds(L.latLngBounds(selectedPlot.points as L.LatLngExpression[]), {
      padding: [45, 45],
      maxZoom: 17,
    });
  };

  return (
    <div className="space-y-3">
      {/* แถบตัวกรองแปลงนาตามเจ้าของแปลงแต่ละคน */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d4d6ce] bg-[#f8f9f5] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-[#3d473f]">
            <Users className="h-3.5 w-3.5 text-[#1b5e20]" />
            <span>กรองแปลงนาตามสมาชิก:</span>
          </span>
          <button
            type="button"
            onClick={() => setOwnerFilter('ALL')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              ownerFilter === 'ALL'
                ? 'bg-[#1b5e20] text-white'
                : 'border border-[#cfd3c9] bg-white text-[#3d473f] hover:bg-[#edf5ef]'
            }`}
          >
            ทุกสมาชิก ({plots.length} แปลง)
          </button>
          <button
            type="button"
            onClick={() => setOwnerFilter('MINE')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              ownerFilter === 'MINE'
                ? 'bg-[#1b5e20] text-white'
                : 'border border-[#cfd3c9] bg-white text-[#3d473f] hover:bg-[#edf5ef]'
            }`}
          >
            เฉพาะแปลงของฉัน
          </button>
          {ownerSummaryList.map((owner) => (
            <button
              key={owner.memberId}
              type="button"
              onClick={() => setOwnerFilter(owner.memberId)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                ownerFilter === owner.memberId
                  ? 'bg-[#1c241e] text-white'
                  : 'border border-[#cfd3c9] bg-white text-[#3d473f] hover:bg-[#eef1ea]'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/60"
                style={{ backgroundColor: owner.color }}
              />
              <span>
                {owner.ownerName.replace(/^(นาย|นางสาว|นาง)/, '')} ({owner.count})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* แถบเครื่องมือควบคุมแผนที่ดาวเทียมจริง */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBasemap('satellite')}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold transition ${
              basemap === 'satellite'
                ? 'border-[#1b5e20] bg-[#1b5e20] text-white'
                : 'border-[#c5c9be] bg-white text-[#3d473f] hover:bg-[#f1f5f2]'
            }`}
          >
            <Satellite className="h-3.5 w-3.5" />
            <span>ภาพถ่ายดาวเทียม</span>
          </button>
          <button
            type="button"
            onClick={() => setBasemap('street')}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold transition ${
              basemap === 'street'
                ? 'border-[#1b5e20] bg-[#1b5e20] text-white'
                : 'border-[#c5c9be] bg-white text-[#3d473f] hover:bg-[#f1f5f2]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>แผนที่ถนน</span>
          </button>

          <button
            type="button"
            onClick={() => setShowServicePins((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-medium transition ${
              showServicePins
                ? 'border-[#1b5e20] bg-[#edf5ef] text-[#1b5e20]'
                : 'border-[#c5c9be] bg-white text-[#4a554c]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>หมุดบริการหมู่บ้าน</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAllLabels((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-medium transition ${
              showAllLabels
                ? 'border-[#1b5e20] bg-[#edf5ef] text-[#1b5e20]'
                : 'border-[#c5c9be] bg-white text-[#4a554c]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>ป้ายชื่อเจ้าของแปลง</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasEditPermission && (
            <button
              type="button"
              onClick={() => setIsClickToPinMode((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold transition ${
                isClickToPinMode
                  ? 'border-[#b45309] bg-[#fef3c7] text-[#92400e] ring-1 ring-[#b45309]'
                  : 'border-[#1b5e20] bg-white text-[#1b5e20] hover:bg-[#edf5ef]'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>{isClickToPinMode ? 'กำลังคลิกปักหมุดบนแผนที่ (คลิกเพื่อปิด)' : 'โหมดคลิกปักหมุดบนแผนที่'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleFitAllPlots}
            className="inline-flex items-center gap-1 rounded border border-[#c5c9be] bg-white px-2.5 py-1 font-medium text-[#1c241e] hover:bg-[#f1f5f2]"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#1b5e20]" />
            <span>ดูรวมทุกแปลง</span>
          </button>
          <button
            type="button"
            onClick={handleFocusSelectedPlot}
            className="inline-flex items-center gap-1 rounded border border-[#c5c9be] bg-white px-2.5 py-1 font-medium text-[#1c241e] hover:bg-[#f1f5f2]"
          >
            <Crosshair className="h-3.5 w-3.5 text-[#1b5e20]" />
            <span>โฟกัสแปลงที่เลือก</span>
          </button>
        </div>
      </div>

      {/* กล่องแสดงแผนที่ดาวเทียม Leaflet จริง */}
      <div className="relative overflow-hidden rounded-lg border border-[#b8beb2] shadow-inner">
        <div
          ref={mapContainerRef}
          className={`h-[380px] w-full z-0 ${isClickToPinMode ? 'cursor-crosshair' : ''}`}
          aria-label="แผนที่ดาวเทียมแสดงแปลงนาของสมาชิกกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม หมู่ที่ 9"
        />

        {/* ป้ายสถานะมุมล่างซ้ายของแผนที่ */}
        <div className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#1c241e] shadow">
          กำลังแสดง <strong>{visiblePlots.length}</strong> แปลงนา • คลิกที่แปลงใดก็ได้เพื่อตรวจสอบข้อมูล
          {hasEditPermission && ' • ลากหมุดเลขมุมเพื่อปรับขอบเขต'}
        </div>
      </div>
    </div>
  );
}
