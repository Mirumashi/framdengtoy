"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  Crosshair,
  Eye,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Maximize2,
  PenTool,
  RotateCcw,
  Satellite,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ActorSession,
  FarmPlot,
  LatLngTuple,
  PIN_CATEGORY_META,
} from '../types/thunglom';
import { calculatePolygonAreaThai, useThungLom } from '../context/ThungLomContext';

interface InteractiveSatelliteMapProps {
  plots: FarmPlot[];
  selectedPlot: FarmPlot;
  activeActor: ActorSession;
  hasEditPermission: boolean;
  onSelectPlot: (plot: FarmPlot) => void;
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

export default function InteractiveSatelliteMap({
  plots,
  selectedPlot,
  activeActor,
  hasEditPermission,
  onSelectPlot,
  onAddVertexAtLatLng,
  onInsertVertexAt,
  onMoveVertex,
  onDeleteVertexAt,
  onCreateNewPlotWithPoints,
}: InteractiveSatelliteMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const plotsLayerRef = useRef<L.LayerGroup | null>(null);
  const verticesLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);
  const servicePinsLayerRef = useRef<L.LayerGroup | null>(null);
  const lastFocusedPlotIdRef = useRef<string | null>(null);

  const { servicePins } = useThungLom();
  const [basemap, setBasemap] = useState<BasemapType>('google-hybrid');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [showServicePins, setShowServicePins] = useState<boolean>(true);
  const [showAllLabels, setShowAllLabels] = useState<boolean>(true);

  // โหมดแก้ไข: คลิกเพิ่มหมุดในแปลงที่เลือก vs โหมดวาดแปลงนาใหม่บนแผนที่
  const [isAddPinMode, setIsAddPinMode] = useState<boolean>(false);
  const [isDrawNewPlotMode, setIsDrawNewPlotMode] = useState<boolean>(false);
  const [draftPoints, setDraftPoints] = useState<LatLngTuple[]>([]);
  const [draftPlotName, setDraftPlotName] = useState<string>('');
  const [draftVariety, setDraftVariety] = useState<string>('KDML105');

  const draftArea = useMemo(() => calculatePolygonAreaThai(draftPoints), [draftPoints]);
  const selectedComputedArea = useMemo(
    () => calculatePolygonAreaThai(selectedPlot.points),
    [selectedPlot.points]
  );

  // เก็บค่าล่าสุดใน ref เพื่อเชื่อมต่อ event ของ Leaflet อย่างแม่นยำ
  const stateRef = useRef({
    onSelectPlot,
    onAddVertexAtLatLng,
    onInsertVertexAt,
    onMoveVertex,
    onDeleteVertexAt,
    isAddPinMode,
    isDrawNewPlotMode,
    hasEditPermission,
  });

  useEffect(() => {
    stateRef.current = {
      onSelectPlot,
      onAddVertexAtLatLng,
      onInsertVertexAt,
      onMoveVertex,
      onDeleteVertexAt,
      isAddPinMode,
      isDrawNewPlotMode,
      hasEditPermission,
    };
  }, [
    onSelectPlot,
    onAddVertexAtLatLng,
    onInsertVertexAt,
    onMoveVertex,
    onDeleteVertexAt,
    isAddPinMode,
    isDrawNewPlotMode,
    hasEditPermission,
  ]);

  // ปิดโหมดเพิ่มหมุดอัตโนมัติหากสลับไปดูแปลงที่ไม่มีสิทธิ์แก้ไข
  useEffect(() => {
    if (!hasEditPermission && isAddPinMode) {
      setIsAddPinMode(false);
    }
  }, [hasEditPermission, isAddPinMode]);

  const ownerSummaryList = useMemo(() => {
    const map = new Map<
      string,
      { memberId: string; ownerName: string; color: string; count: number }
    >();
    plots.forEach((p) => {
      const existing = map.get(p.memberId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(p.memberId, {
          memberId: p.memberId,
          ownerName: p.ownerName,
          color: p.color || '#1b5e20',
          count: 1,
        });
      }
    });
    return Array.from(map.values());
  }, [plots]);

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
      maxZoom: 21,
      zoomControl: true,
      attributionControl: true,
    });

    plotsLayerRef.current = L.layerGroup().addTo(map);
    servicePinsLayerRef.current = L.layerGroup().addTo(map);
    verticesLayerRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      const pt: LatLngTuple = [
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6)),
      ];
      if (stateRef.current.isDrawNewPlotMode) {
        setDraftPoints((prev) => [...prev, pt]);
        return;
      }
      if (stateRef.current.isAddPinMode && stateRef.current.hasEditPermission) {
        stateRef.current.onAddVertexAtLatLng(pt);
      }
    });

    mapRef.current = map;

    // ตรวจจับการเปลี่ยนขนาด/ตำแหน่งกล่องแผนที่อัตโนมัติ เพื่อให้พิกัดคลิกตรงกับตำแหน่งเมาส์ 100%
    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
      }
    });
    resizeObserver.observe(mapContainerRef.current);

    // เรียก invalidateSize หลังเบราว์เซอร์จัด layout เสร็จ
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      plotsLayerRef.current = null;
      verticesLayerRef.current = null;
      draftLayerRef.current = null;
      servicePinsLayerRef.current = null;
    };
  }, []);

  // อัปเดตขนาดและปิด doubleClickZoom ขณะอยู่ในโหมดวาดหรือปักหมุด เพื่อไม่ให้พิกัดคลาดเคลื่อน
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (isDrawNewPlotMode || isAddPinMode) {
      map.doubleClickZoom.disable();
    } else {
      map.doubleClickZoom.enable();
    }
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isDrawNewPlotMode, isAddPinMode]);

  // 2. สลับชั้นภาพพื้นหลัง (ตั้งค่า maxNativeZoom ป้องกันบัค "Map data not yet available" เมื่อซูมใกล้มาก)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileConfig: Record<
      BasemapType,
      { url: string; maxNativeZoom: number; attribution: string }
    > = {
      'google-hybrid': {
        url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
        maxNativeZoom: 19,
        attribution: '&copy; Google Satellite — ภาพถ่ายดาวเทียมความละเอียดสูง บ้านทุ่งล้อม ม.9',
      },
      'esri-satellite': {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        maxNativeZoom: 17,
        attribution: 'Tiles &copy; Esri — ภาพถ่ายดาวเทียมบ้านทุ่งล้อม หมู่ที่ 9',
      },
      street: {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        maxNativeZoom: 18,
        attribution: '&copy; OpenStreetMap contributors',
      },
    };

    const cfg = tileConfig[basemap];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      maxNativeZoom: cfg.maxNativeZoom,
      maxZoom: 21,
      attribution: cfg.attribution,
    }).addTo(map);
  }, [basemap]);

  // 3. โฟกัสกล้องไปยังแปลงที่เลือกอัตโนมัติเมื่อผู้ใช้คลิกเปลี่ยนแปลง
  useEffect(() => {
    const map = mapRef.current;
    if (!map || isDrawNewPlotMode || selectedPlot.points.length < 3) return;
    if (lastFocusedPlotIdRef.current === selectedPlot.id) return;
    lastFocusedPlotIdRef.current = selectedPlot.id;
    try {
      map.flyToBounds(L.latLngBounds(selectedPlot.points as L.LatLngExpression[]), {
        padding: [65, 65],
        maxZoom: 17,
        duration: 0.45,
      });
    } catch {
      // ignore if map is mid-transition
    }
  }, [selectedPlot, isDrawNewPlotMode]);

  // 4. วาดแปลงนาทั้งหมดของสมาชิกบนแผนที่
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
        color: isSelected ? '#ffffff' : plot.strokeColor || '#1b5e20',
        weight: isSelected ? 3.5 : 2,
        fillColor: plot.color || '#1b5e20',
        fillOpacity: isSelected ? 0.42 : 0.25,
        dashArray: isSelected ? undefined : '4 3',
        interactive: !isDrawNewPlotMode,
      });

      const tooltipHtml = `
        <div style="font-family: sans-serif; line-height: 1.35; min-width: 155px;">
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
        permanent: false,
        sticky: true,
        direction: 'top',
        className: 'thunglom-plot-tooltip',
      });

      polygon.on('click', (ev) => {
        if (stateRef.current.isDrawNewPlotMode) return;
        if (stateRef.current.isAddPinMode && isSelected && stateRef.current.hasEditPermission) {
          return;
        }
        L.DomEvent.stopPropagation(ev);
        stateRef.current.onSelectPlot(plot);
      });

      polygon.addTo(layer);

      // ป้ายชื่อเจ้าของแปลงแบบย่อบนแผนที่
      if (showAllLabels) {
        const center = polygon.getBounds().getCenter();
        const badgeIcon = L.divIcon({
          className: 'thunglom-owner-badge',
          html: `<div style="background: ${
            isSelected ? '#1b5e20' : 'rgba(255,255,255,0.94)'
          }; border: 1.5px solid ${
            isSelected ? '#ffffff' : plot.color || '#1b5e20'
          }; color: ${
            isSelected ? '#ffffff' : '#1c241e'
          }; padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; white-space: nowrap; box-shadow: 0 2px 6px rgba(0,0,0,0.28); transform: translate(-50%, -50%); display: inline-flex; align-items: center; gap: 4px; cursor: pointer;">
            <span style="width: 7px; height: 7px; border-radius: 999px; background: ${
              isSelected ? '#a7f3d0' : plot.color || '#1b5e20'
            }; display: inline-block;"></span>
            <span>${plot.ownerName.replace(/^(นาย|นางสาว|นาง)/, '')} • ${plot.rai} ไร่</span>
          </div>`,
          iconSize: [0, 0],
        });
        const labelMarker = L.marker(center, { icon: badgeIcon, interactive: !isDrawNewPlotMode });
        labelMarker.on('click', (ev) => {
          if (stateRef.current.isDrawNewPlotMode) return;
          L.DomEvent.stopPropagation(ev);
          stateRef.current.onSelectPlot(plot);
        });
        labelMarker.addTo(layer);
      }
    });
  }, [
    visiblePlots,
    selectedPlot.id,
    activeActor.memberId,
    activeActor.userId,
    showAllLabels,
    isDrawNewPlotMode,
  ]);

  // 5. วาดหมุดมุมแปลงที่ลากได้ + ปุ่ม '+' กึ่งกลางเส้นขอบเพื่อแทรกหมุด + คลิกหมุดเพื่อลบจุดเฉพาะได้
  useEffect(() => {
    const layer = verticesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (isDrawNewPlotMode) return;

    const pts = selectedPlot.points;
    pts.forEach((pt, idx) => {
      const pinIcon = L.divIcon({
        className: 'thunglom-vertex-pin',
        html: `<div style="width: 24px; height: 24px; border-radius: 999px; background: ${
          hasEditPermission ? '#1b5e20' : '#4a554c'
        }; color: #ffffff; border: 2.5px solid #ffffff; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.45); cursor: ${
          hasEditPermission ? 'grab' : 'default'
        };">${idx + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker(pt as L.LatLngExpression, {
        icon: pinIcon,
        draggable: hasEditPermission,
      });

      marker.bindTooltip(
        `หมุด #${idx + 1}${hasEditPermission ? ' — ลากปรับตำแหน่ง หรือคลิกเพื่อลบจุดนี้' : ''}`,
        { direction: 'top', offset: [0, -12] }
      );

      if (hasEditPermission) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          stateRef.current.onMoveVertex(idx, [
            Number(pos.lat.toFixed(6)),
            Number(pos.lng.toFixed(6)),
          ]);
        });

        // ป๊อปอัปสำหรับลบหมุดจุดนี้โดยตรง
        const popupEl = document.createElement('div');
        popupEl.style.fontFamily = 'sans-serif';
        popupEl.style.fontSize = '12px';
        popupEl.style.minWidth = '145px';
        popupEl.innerHTML = `
          <div style="font-weight:700; color:#1c241e; margin-bottom:2px;">หมุดมุมที่ #${idx + 1}</div>
          <div style="font-size:11px; color:#5a665c; margin-bottom:8px;">${pt[0].toFixed(5)}, ${pt[1].toFixed(5)}</div>
        `;
        if (pts.length > 3) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.textContent = 'ลบหมุดจุดนี้';
          delBtn.style.cssText =
            'width:100%; background:#dc2626; color:#fff; border:none; border-radius:6px; padding:5px 8px; font-size:11px; font-weight:700; cursor:pointer;';
          delBtn.onclick = () => {
            marker.closePopup();
            stateRef.current.onDeleteVertexAt(idx);
          };
          popupEl.appendChild(delBtn);
        } else {
          const note = document.createElement('div');
          note.textContent = 'ต้องมีอย่างน้อย 3 หมุด';
          note.style.cssText = 'font-size:11px; color:#b45309;';
          popupEl.appendChild(note);
        }
        marker.bindPopup(popupEl);
      }

      marker.addTo(layer);

      // ปุ่ม '+' กึ่งกลางเส้นขอบแต่ละด้านเพื่อให้แทรกหมุดใหม่ระหว่างมุมได้ง่าย ไม่ทำให้เส้นพันกัน
      if (hasEditPermission && pts.length >= 3) {
        const nextPt = pts[(idx + 1) % pts.length];
        const midLat = Number(((pt[0] + nextPt[0]) / 2).toFixed(6));
        const midLng = Number(((pt[1] + nextPt[1]) / 2).toFixed(6));

        const midIcon = L.divIcon({
          className: 'thunglom-midpoint-pin',
          html: `<div style="width: 18px; height: 18px; border-radius: 999px; background: rgba(255,255,255,0.92); color: #1b5e20; border: 1.5px solid #1b5e20; font-size: 13px; font-weight: 800; line-height: 1; display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 4px rgba(0,0,0,0.3); cursor: pointer;">+</div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        const midMarker = L.marker([midLat, midLng], { icon: midIcon });
        midMarker.bindTooltip('คลิก + เพื่อเพิ่มหมุดมุมใหม่ตรงกลางด้านนี้', {
          direction: 'top',
          offset: [0, -8],
        });
        midMarker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          stateRef.current.onInsertVertexAt(idx, [midLat, midLng]);
        });
        midMarker.addTo(layer);
      }
    });
  }, [selectedPlot, hasEditPermission, isDrawNewPlotMode]);

  // 6. วาดเส้นร่างและหมุดสดขณะอยู่ในโหมด "วาดแปลงนาใหม่บนแผนที่"
  useEffect(() => {
    const layer = draftLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!isDrawNewPlotMode || draftPoints.length === 0) return;

    if (draftPoints.length >= 3) {
      L.polygon(draftPoints as L.LatLngExpression[], {
        color: '#f59e0b',
        weight: 3,
        dashArray: '6 4',
        fillColor: '#22c55e',
        fillOpacity: 0.32,
      }).addTo(layer);
    } else if (draftPoints.length === 2) {
      L.polyline(draftPoints as L.LatLngExpression[], {
        color: '#f59e0b',
        weight: 3,
        dashArray: '6 4',
      }).addTo(layer);
    }

    draftPoints.forEach((pt, idx) => {
      const icon = L.divIcon({
        className: 'thunglom-draft-pin',
        html: `<div style="width: 24px; height: 24px; border-radius: 999px; background: #d97706; color: #ffffff; border: 2px solid #ffffff; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.45); cursor: grab;">${idx + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const marker = L.marker(pt as L.LatLngExpression, { icon, draggable: true });
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setDraftPoints((prev) =>
          prev.map((item, i) =>
            i === idx ? [Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6))] : item
          )
        );
      });
      marker.addTo(layer);
    });
  }, [isDrawNewPlotMode, draftPoints]);

  // 7. วาดหมุดบริการหมู่บ้าน (โรงสี รถไถ รถดูดข้าว)
  useEffect(() => {
    const layer = servicePinsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showServicePins) return;

    servicePins.filter((p) => p.approvalStatus === 'APPROVED').forEach((pin) => {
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
  }, [showServicePins, servicePins]);

  const handleFitAllPlots = () => {
    const map = mapRef.current;
    if (!map) return;
    const allCoords: L.LatLngExpression[] = [];
    visiblePlots.forEach((p) => p.points.forEach((pt) => allCoords.push(pt)));
    if (allCoords.length > 0) {
      map.flyToBounds(L.latLngBounds(allCoords), { padding: [40, 40], maxZoom: 16, duration: 0.45 });
    }
  };

  const handleFocusSelectedPlot = () => {
    const map = mapRef.current;
    if (!map || selectedPlot.points.length === 0) return;
    map.flyToBounds(L.latLngBounds(selectedPlot.points as L.LatLngExpression[]), {
      padding: [65, 65],
      maxZoom: 17,
      duration: 0.45,
    });
  };

  const handleLocateMyGps = () => {
    const map = mapRef.current;
    if (!map) return;
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          map.flyTo([pos.coords.latitude, pos.coords.longitude], 17, { duration: 0.5 });
        },
        () => {
          map.flyTo([19.3142, 99.9845], 16, { duration: 0.5 });
        },
        { timeout: 4000 }
      );
    } else {
      map.flyTo([19.3142, 99.9845], 16, { duration: 0.5 });
    }
  };

  const handleStartDrawNewPlot = () => {
    setIsAddPinMode(false);
    setIsDrawNewPlotMode(true);
    setDraftPoints([]);
    setDraftPlotName(`แปลงนาใหม่ของ ${activeActor.name.split(' (')[0]} (แปลงที่ ${plots.length + 1})`);
  };

  const handleCancelDrawNewPlot = () => {
    setIsDrawNewPlotMode(false);
    setDraftPoints([]);
  };

  const handleSaveDraftPlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftPoints.length < 3 || !draftPlotName.trim()) return;
    await onCreateNewPlotWithPoints(draftPlotName, draftVariety, draftPoints);
    setIsDrawNewPlotMode(false);
    setDraftPoints([]);
  };

  return (
    <div className="space-y-3">
      {/* แถบควบคุมกระชับแถวเดียว: กรองสมาชิก + ปุ่มวาดแปลงใหม่ + ปุ่มควบคุมชั้นข้อมูล */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2e5dd] bg-[#f8f9f5] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#d4d8ce] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setOwnerFilter('ALL')}
              className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                ownerFilter === 'ALL'
                  ? 'bg-[#1b5e20] text-white'
                  : 'text-[#4a554c] hover:bg-[#f1f2ec]'
              }`}
            >
              ทุกแปลง ({plots.length})
            </button>
            <button
              type="button"
              onClick={() => setOwnerFilter('MINE')}
              className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
                ownerFilter === 'MINE'
                  ? 'bg-[#1b5e20] text-white'
                  : 'text-[#4a554c] hover:bg-[#f1f2ec]'
              }`}
            >
              แปลงของฉัน
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#5a665c]" />
            <select
              aria-label="กรองตามเจ้าของแปลง"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="rounded-md border border-[#cfd4c9] bg-white px-2 py-1 text-[11px] font-semibold text-[#1c241e]"
            >
              <option value="ALL">แสดงสมาชิกทุกคน ({ownerSummaryList.length} คน)</option>
              <option value="MINE">เฉพาะแปลงของฉัน</option>
              {ownerSummaryList.map((o) => (
                <option key={o.memberId} value={o.memberId}>
                  {o.ownerName} ({o.count} แปลง)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ปุ่มลัดสำหรับปักหมุดและจัดการมุมมอง */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!isDrawNewPlotMode ? (
            <>
              <button
                type="button"
                onClick={handleStartDrawNewPlot}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1b5e20] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#144718]"
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>วาดแปลงนาใหม่บนแผนที่</span>
              </button>
              {hasEditPermission && (
                <button
                  type="button"
                  onClick={() => setIsAddPinMode((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    isAddPinMode
                      ? 'border-[#b45309] bg-[#fef3c7] text-[#92400e]'
                      : 'border-[#c5c9be] bg-white text-[#1c241e] hover:bg-[#edf5ef]'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5 text-[#1b5e20]" />
                  <span>{isAddPinMode ? 'กำลังคลิกปักหมุด (คลิกเพื่อหยุด)' : 'คลิกปักหมุดเพิ่ม'}</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={handleCancelDrawNewPlot}
              className="inline-flex items-center gap-1 rounded-md border border-[#e3c2c2] bg-[#fff7f7] px-2.5 py-1.5 text-[11px] font-semibold text-[#991b1b] hover:bg-[#fee2e2]"
            >
              <X className="h-3.5 w-3.5" />
              <span>ยกเลิกการวาดแปลงใหม่</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowServicePins((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${
              showServicePins
                ? 'border-[#1b5e20] bg-[#edf5ef] text-[#1b5e20]'
                : 'border-[#cfd4c9] bg-white text-[#5a665c]'
            }`}
            title="เปิด/ปิด หมุดโรงสี รถไถ รถดูดข้าว"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">หมุดบริการ</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAllLabels((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-medium transition ${
              showAllLabels
                ? 'border-[#1b5e20] bg-[#edf5ef] text-[#1b5e20]'
                : 'border-[#cfd4c9] bg-white text-[#5a665c]'
            }`}
            title="เปิด/ปิด ป้ายชื่อเจ้าของแปลง"
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">ป้ายชื่อ</span>
          </button>

          <button
            type="button"
            onClick={handleFitAllPlots}
            className="inline-flex items-center gap-1 rounded-md border border-[#cfd4c9] bg-white px-2 py-1.5 text-[11px] font-medium text-[#1c241e] hover:bg-[#eef1ea]"
            title="ดูรวมทุกแปลงในหมู่บ้าน"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[#1b5e20]" />
            <span className="hidden md:inline">ทั้งหมู่บ้าน</span>
          </button>

          <button
            type="button"
            onClick={handleFocusSelectedPlot}
            className="inline-flex items-center gap-1 rounded-md border border-[#cfd4c9] bg-white px-2 py-1.5 text-[11px] font-medium text-[#1c241e] hover:bg-[#eef1ea]"
            title="ซูมไปยังแปลงที่เลือก"
          >
            <Crosshair className="h-3.5 w-3.5 text-[#1b5e20]" />
          </button>

          <button
            type="button"
            onClick={handleLocateMyGps}
            className="inline-flex items-center gap-1 rounded-md border border-[#b7d9bf] bg-[#edf5ef] px-2 py-1.5 text-[11px] font-semibold text-[#144718] hover:bg-[#dfeee2]"
            title="ไปยังพิกัด GPS ปัจจุบัน"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            <span className="hidden md:inline">GPS</span>
          </button>
        </div>
      </div>

      {/* แถบแนะนำขั้นตอนสดขณะวาดแปลงนาใหม่บนแผนที่ */}
      {isDrawNewPlotMode && (
        <form
          onSubmit={handleSaveDraftPlot}
          className="rounded-lg border-2 border-[#d97706] bg-[#fffbeb] p-3.5 text-xs shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[#92400e]">
              <PenTool className="h-4 w-4 shrink-0" />
              <span>
                โหมดวาดแปลงนาใหม่: แตะบนภาพถ่ายดาวเทียมตามมุมแปลงนา ({draftPoints.length} หมุด
                {draftPoints.length >= 3
                  ? ` • คำนวณได้ ${draftArea.rai} ไร่ ${draftArea.ngan} งาน ${draftArea.wah} ตร.ว.`
                  : ' — ปักอย่างน้อย 3 จุด'}
                )
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={draftPoints.length === 0}
                onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded border border-[#d97706]/40 bg-white px-2 py-1 text-[11px] font-semibold text-[#92400e] hover:bg-[#fef3c7] disabled:opacity-40"
              >
                <RotateCcw className="h-3 w-3" />
                <span>ย้อน 1 จุด</span>
              </button>
              <button
                type="button"
                disabled={draftPoints.length === 0}
                onClick={() => setDraftPoints([])}
                className="inline-flex items-center gap-1 rounded border border-[#e3c2c2] bg-white px-2 py-1 text-[11px] font-semibold text-[#991b1b] hover:bg-[#fee2e2] disabled:opacity-40"
              >
                <Trash2 className="h-3 w-3" />
                <span>ล้างหมุด</span>
              </button>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              type="text"
              required
              value={draftPlotName}
              onChange={(e) => setDraftPlotName(e.target.value)}
              placeholder="ตั้งชื่อแปลงนาใหม่..."
              className="rounded-md border border-[#d97706]/50 bg-white px-2.5 py-1.5 text-xs font-medium text-[#1c241e] sm:col-span-6"
            />
            <select
              value={draftVariety}
              onChange={(e) => setDraftVariety(e.target.value)}
              className="rounded-md border border-[#d97706]/50 bg-white px-2.5 py-1.5 text-xs font-medium text-[#1c241e] sm:col-span-3"
            >
              <option value="KDML105">ขาวดอกมะลิ 105</option>
              <option value="RD6">กข6 (ข้าวเหนียว)</option>
              <option value="RD43">กข43 (น้ำตาลต่ำ)</option>
              <option value="RD79">กข79</option>
              <option value="RICEBERRY">ไรซ์เบอร์รี่</option>
            </select>
            <button
              type="submit"
              disabled={draftPoints.length < 3 || !draftPlotName.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1b5e20] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#144718] disabled:opacity-40 sm:col-span-3"
            >
              <Check className="h-3.5 w-3.5" />
              <span>บันทึกแปลงนา</span>
            </button>
          </div>
        </form>
      )}

      {/* กล่องแสดงแผนที่ดาวเทียม Leaflet จริง */}
      <div className="relative overflow-hidden rounded-lg border border-[#cfd4c9]">
        <div
          ref={mapContainerRef}
          className={`h-[490px] w-full z-0 ${
            isAddPinMode || isDrawNewPlotMode ? 'cursor-crosshair' : ''
          }`}
          aria-label="แผนที่ดาวเทียมแสดงแปลงนาของสมาชิกกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม หมู่ที่ 9"
        />

        {/* ปุ่มสลับภาพถ่ายดาวเทียม / ถนน ลอยอยู่มุมขวาบนของแผนที่ */}
        <div className="absolute right-2.5 top-2.5 z-[400] inline-flex rounded-lg border border-[#cfd4c9] bg-white/95 p-0.5 shadow-sm backdrop-blur-xs">
          <button
            type="button"
            onClick={() => setBasemap('google-hybrid')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              basemap === 'google-hybrid'
                ? 'bg-[#1b5e20] text-white'
                : 'text-[#3d473f] hover:bg-[#f1f2ec]'
            }`}
          >
            <Satellite className="h-3.5 w-3.5" />
            <span>ดาวเทียมชัด</span>
          </button>
          <button
            type="button"
            onClick={() => setBasemap('esri-satellite')}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              basemap === 'esri-satellite'
                ? 'bg-[#1b5e20] text-white'
                : 'text-[#3d473f] hover:bg-[#f1f2ec]'
            }`}
          >
            <span>Esri</span>
          </button>
          <button
            type="button"
            onClick={() => setBasemap('street')}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              basemap === 'street'
                ? 'bg-[#1b5e20] text-white'
                : 'text-[#3d473f] hover:bg-[#f1f2ec]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>ถนน</span>
          </button>
        </div>

        {/* ป้ายคำแนะนำการใช้งานสั้นๆ มุมล่างซ้าย */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] max-w-[92%] rounded-lg border border-[#d8dcd3] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#1c241e] shadow-sm">
          {isDrawNewPlotMode ? (
            <span className="text-[#92400e]">
              <strong>กำลังวาดแปลงใหม่:</strong> คลิกบนแผนที่เพื่อปักหมุดมุมแปลง • ลากหมุดสีส้มเพื่อปรับตำแหน่ง
            </span>
          ) : isAddPinMode ? (
            <span className="text-[#144718]">
              <strong>โหมดปักหมุดเพิ่ม:</strong> คลิกบนแผนที่เพื่อเพิ่มมุมแปลงใหม่ให้ &ldquo;{selectedPlot.name}&rdquo;
            </span>
          ) : hasEditPermission ? (
            <span>
              <strong>วิธีปรับขอบเขต:</strong> ลากหมุดเลขมุม • กด <strong>+</strong> กลางเส้นเพื่อแทรกมุม • คลิกหมุดเพื่อลบจุด • คำนวณจากหมุดได้{' '}
              <strong className="text-[#1b5e20]">
                {selectedComputedArea.rai} ไร่ {selectedComputedArea.ngan} งาน {selectedComputedArea.wah} ตร.ว.
              </strong>
            </span>
          ) : (
            <span>
              กำลังแสดง <strong>{visiblePlots.length}</strong> แปลงนา • คลิกที่แปลงใดก็ได้เพื่อดูข้อมูลและประวัติ
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
