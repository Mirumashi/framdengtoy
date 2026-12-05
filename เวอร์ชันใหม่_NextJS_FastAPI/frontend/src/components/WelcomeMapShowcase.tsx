"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowUpRight,
  Compass,
  Layers,
  Map as MapIcon,
  MapPin,
  Maximize2,
  RotateCw,
  Satellite,
  Search,
  Sprout,
} from 'lucide-react';
import {
  FarmPlot,
  INITIAL_FARM_PLOTS,
  INITIAL_SERVICE_PINS,
  PIN_CATEGORY_META,
  PinCategory,
} from '../types/thunglom';

type BasemapMode = 'google-hybrid' | 'esri-satellite' | 'street';
type PinFilter = 'ALL' | PinCategory;

const BASEMAP_URLS: Record<BasemapMode, { url: string; attribution: string }> = {
  'google-hybrid': {
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    attribution: 'Google Satellite Hybrid',
  },
  'esri-satellite': {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Esri World Imagery',
  },
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: 'OpenStreetMap',
  },
};

export default function WelcomeMapShowcase() {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapMode>('google-hybrid');
  const [pinFilter, setPinFilter] = useState<PinFilter>('ALL');
  const [searchText, setSearchText] = useState('');
  const [selectedPlotId, setSelectedPlotId] = useState<string>(INITIAL_FARM_PLOTS[0].id);
  const [tiltEnabled, setTiltEnabled] = useState(true);
  const [isDraggingMap, setIsDraggingMap] = useState(false);

  // 3D Scroll + Pointer Motion
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'center center'],
  });
  const scrollTiltX = useTransform(scrollYProgress, [0, 1], [12, 2]);

  const rawRotateX = useMotionValue(8);
  const rawRotateY = useMotionValue(0);
  const springRotateX = useSpring(rawRotateX, { stiffness: 140, damping: 18 });
  const springRotateY = useSpring(rawRotateY, { stiffness: 140, damping: 18 });

  useEffect(() => {
    if (prefersReducedMotion || !tiltEnabled) {
      rawRotateX.set(0);
      rawRotateY.set(0);
      return;
    }
    const unsub = scrollTiltX.on('change', (v) => {
      rawRotateX.set(v);
    });
    return () => unsub();
  }, [prefersReducedMotion, tiltEnabled, scrollTiltX, rawRotateX, rawRotateY]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !tiltEnabled || isDraggingMap) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotateY.set(nx * 12);
    rawRotateX.set(6 - ny * 10);
  };

  const handlePointerLeave = () => {
    if (prefersReducedMotion || !tiltEnabled) return;
    rawRotateY.set(0);
    rawRotateX.set(scrollTiltX.get());
  };

  const filteredPlots = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return INITIAL_FARM_PLOTS;
    return INITIAL_FARM_PLOTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.riceVariety.toLowerCase().includes(q)
    );
  }, [searchText]);

  const filteredPins = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return INITIAL_SERVICE_PINS.filter((pin) => {
      if (pinFilter !== 'ALL' && pin.category !== pinFilter) return false;
      if (!q) return true;
      return (
        pin.name.toLowerCase().includes(q) ||
        pin.description.toLowerCase().includes(q)
      );
    });
  }, [pinFilter, searchText]);

  const selectedPlot: FarmPlot =
    INITIAL_FARM_PLOTS.find((p) => p.id === selectedPlotId) ?? INITIAL_FARM_PLOTS[0];

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [18.22456, 100.23935],
      zoom: 15,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    const base = BASEMAP_URLS['google-hybrid'];
    tileLayerRef.current = L.tileLayer(base.url, {
      attribution: base.attribution,
      maxZoom: 20,
    }).addTo(map);

    overlayLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('dragstart', () => setIsDraggingMap(true));
    map.on('dragend', () => setIsDraggingMap(false));

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      overlayLayerRef.current = null;
    };
  }, []);

  // Switch basemap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const base = BASEMAP_URLS[basemap];
    tileLayerRef.current = L.tileLayer(base.url, {
      attribution: base.attribution,
      maxZoom: 20,
    }).addTo(map);
  }, [basemap]);

  // Render plots & pins
  useEffect(() => {
    const layerGroup = overlayLayerRef.current;
    if (!layerGroup) return;
    layerGroup.clearLayers();

    filteredPlots.forEach((plot) => {
      if (!plot.points || plot.points.length < 3) return;
      const isSelected = plot.id === selectedPlot.id;
      const polygon = L.polygon(plot.points as [number, number][], {
        color: isSelected ? '#d4f43c' : plot.strokeColor || '#22c55e',
        weight: isSelected ? 3 : 2,
        fillColor: plot.color || '#22c55e',
        fillOpacity: isSelected ? 0.45 : 0.25,
      });

      polygon.bindTooltip(
        `<div style="font-family:sans-serif;font-size:12px;"><strong>${plot.name}</strong><br/>${plot.riceVariety} • ${plot.rai} ไร่ ${plot.ngan} งาน</div>`,
        { sticky: true }
      );

      polygon.on('click', () => {
        setSelectedPlotId(plot.id);
      });

      polygon.addTo(layerGroup);
    });

    filteredPins.forEach((pin) => {
      const meta = PIN_CATEGORY_META[pin.category];
      const marker = L.circleMarker([pin.lat, pin.lng], {
        radius: 7,
        color: '#ffffff',
        weight: 2,
        fillColor: meta?.color || '#f59e0b',
        fillOpacity: 0.95,
      });
      marker.bindPopup(
        `<div style="font-family:sans-serif;font-size:12px;min-width:150px;"><strong>${pin.name}</strong><br/><span style="color:#555">${meta?.label ?? pin.category}</span><br/>${pin.priceRate || ''}</div>`
      );
      marker.addTo(layerGroup);
    });
  }, [filteredPlots, filteredPins, selectedPlot.id]);

  const flyToPlot = (plot: FarmPlot) => {
    setSelectedPlotId(plot.id);
    const map = mapRef.current;
    if (!map || !plot.points || plot.points.length === 0) return;
    const bounds = L.latLngBounds(plot.points as [number, number][]);
    map.flyToBounds(bounds, { padding: [36, 36], maxZoom: 17, duration: 0.65 });
  };

  const fitAllPlots = () => {
    const map = mapRef.current;
    if (!map) return;
    const allPts = INITIAL_FARM_PLOTS.flatMap((p) => p.points || []);
    if (allPts.length === 0) return;
    map.flyToBounds(L.latLngBounds(allPts as [number, number][]), {
      padding: [32, 32],
      maxZoom: 16,
      duration: 0.65,
    });
  };

  const centerPoint = selectedPlot.points?.[0] ?? [18.22456, 100.23935];

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative z-10 mx-auto max-w-6xl px-4 pt-4 sm:px-6"
      style={{ perspective: '1400px' }}
    >
      <motion.div
        style={
          prefersReducedMotion
            ? undefined
            : {
                rotateX: springRotateX,
                rotateY: springRotateY,
                transformStyle: 'preserve-3d',
                transformOrigin: 'center top',
              }
        }
        className="overflow-hidden rounded-t-3xl border border-white/20 bg-[#f6f5f0] text-stone-900 shadow-[0_32px_100px_rgba(0,0,0,0.75)]"
      >
        {/* Top Workspace Header (Image-2 style inside ZenFlo Frame) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[#faf9f5] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-stone-300 bg-white shadow-xs dark:border-stone-700 dark:bg-[#0f1411]">
              <img
                src="/images/thunglom-logo.jpg"
                alt="โลโก้กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9"
                className="h-full w-full object-cover dark:hidden"
              />
              <img
                src="/images/thunglom-logo-dark.jpg"
                alt="โลโก้กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 (ดาร์กโหมด)"
                className="hidden h-full w-full object-cover dark:block"
              />
            </span>
            <div>
              <h2 className="text-sm font-bold text-stone-950 sm:text-base">
                แผนที่แปลงนาสมาชิก โรงสีข้าว และบริการชุมชน
              </h2>
              <p className="hidden text-[11px] text-stone-500 sm:block">
                ลากเลื่อน ซูม และคลิกดูขอบเขตแปลงนาจริงพร้อมหมุดบริการในพื้นที่บ้านทุ่งล้อม ม.9
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'ทั้งหมด' },
                { id: 'MILL', label: 'โรงสีข้าว' },
                { id: 'TRACTOR', label: 'รถไถรับจ้าง' },
                { id: 'SUCTION', label: 'รถดูดข้าว' },
                { id: 'OTHER', label: 'บริการอื่นๆ' },
              ] as { id: PinFilter; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPinFilter(item.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  pinFilter === item.id
                    ? 'bg-emerald-900 text-white shadow-2xs'
                    : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                }`}
              >
                {item.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setTiltEnabled((v) => !v)}
              title={tiltEnabled ? 'ล็อกมุมมองราบ' : 'เปิดเอียงหมุน 3 มิติ'}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
            >
              <RotateCw className={`h-3 w-3 ${tiltEnabled ? 'text-emerald-700' : ''}`} />
              <span>{tiltEnabled ? 'หมุน 3D: เปิด' : 'มุมมองราบ'}</span>
            </button>

            <Link
              href="/login"
              className="inline-flex items-center gap-1 rounded-lg bg-[#d4f43c] px-3 py-1 text-[11px] font-bold text-zinc-950 transition hover:brightness-95"
            >
              เข้าสู่ระบบ
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Main Body: Left Interactive Map + Right Plot Details & List */}
        <div className="grid gap-4 bg-[#f6f5f0] p-4 lg:grid-cols-[1.55fr_1fr] sm:p-5">
          {/* Left: Search + Interactive Leaflet Map */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-2xs">
              <Search className="h-4 w-4 text-stone-400" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="กรองด้วยชื่อคน, ชื่อแปลงนา, หรือชื่อหมุดบริการ..."
                className="w-full bg-transparent text-xs text-stone-800 placeholder:text-stone-400 focus:outline-none"
              />
            </div>

            <div className="relative h-[340px] w-full overflow-hidden rounded-2xl border border-stone-300 bg-stone-200 shadow-inner sm:h-[390px]">
              <div ref={mapElRef} className="h-full w-full" />

              {/* Basemap Switcher Overlay */}
              <div className="pointer-events-auto absolute top-3 right-3 z-[500] flex items-center gap-1 rounded-xl border border-stone-200 bg-white/95 p-1 shadow-md backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => setBasemap('google-hybrid')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    basemap === 'google-hybrid'
                      ? 'bg-emerald-900 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Satellite className="h-3 w-3" />
                  ดาวเทียม+ชื่อ
                </button>
                <button
                  type="button"
                  onClick={() => setBasemap('esri-satellite')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    basemap === 'esri-satellite'
                      ? 'bg-emerald-900 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Layers className="h-3 w-3" />
                  ดาวเทียมล้วน
                </button>
                <button
                  type="button"
                  onClick={() => setBasemap('street')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    basemap === 'street'
                      ? 'bg-emerald-900 text-white'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <MapIcon className="h-3 w-3" />
                  แผนที่ถนน
                </button>
              </div>

              {/* Bottom Map Quick Actions */}
              <div className="pointer-events-auto absolute right-3 bottom-3 z-[500] flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white/95 p-1.5 shadow-md backdrop-blur-xs">
                <button
                  type="button"
                  onClick={() => flyToPlot(selectedPlot)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                >
                  <Compass className="h-3.5 w-3.5 text-emerald-700" />
                  โฟกัสแปลง
                </button>
                <button
                  type="button"
                  onClick={fitAllPlots}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-stone-800 hover:bg-stone-100"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-emerald-700" />
                  ดูทั้งหมด
                </button>
              </div>
            </div>
          </div>

          {/* Right: Selected Plot Info + Plot List */}
          <div className="flex flex-col gap-3">
            {/* Selected Plot Detail Card */}
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-stone-500">
                    ข้อมูลแปลงนาที่เลือก
                  </span>
                  <h3 className="mt-0.5 text-sm font-bold text-stone-950 sm:text-base">
                    {selectedPlot.name}
                  </h3>
                </div>
                <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                  ดูข้อมูล
                </span>
              </div>

              <div className="mt-2.5 space-y-1 text-xs text-stone-600">
                <p>
                  พันธุ์ข้าว: <strong className="text-stone-900">{selectedPlot.riceVariety}</strong> •{' '}
                  {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว.
                </p>
                <p className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                  <MapPin className="h-3 w-3 text-emerald-700" />
                  พิกัด GPS: {centerPoint[0].toFixed(5)}, {centerPoint[1].toFixed(5)}
                </p>
              </div>

              <Link
                href="/login"
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 py-2 text-xs font-bold text-amber-950 transition hover:bg-amber-100"
              >
                เข้าสู่ระบบเพื่อบันทึก / แจ้งปัญหาแปลงนี้
              </Link>
            </div>

            {/* Plot Directory List */}
            <div className="flex-1 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900">
                  รายการแปลงนาสมาชิก ({filteredPlots.length})
                </span>
                <span className="text-[11px] text-stone-500">คลิกเพื่อเลื่อนแผนที่</span>
              </div>
              <div className="max-h-[215px] space-y-2 overflow-y-auto pr-1">
                {filteredPlots.map((plot, idx) => {
                  const active = plot.id === selectedPlot.id;
                  return (
                    <button
                      key={plot.id}
                      type="button"
                      onClick={() => flyToPlot(plot)}
                      className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-emerald-700 bg-emerald-50/80 shadow-2xs'
                          : 'border-stone-200 bg-stone-50/70 hover:bg-stone-100'
                      }`}
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: plot.color || '#15803d' }}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-stone-900">
                          {plot.name}
                        </div>
                        <div className="truncate text-[11px] text-stone-500">
                          {plot.rai} ไร่ {plot.ngan} งาน • {plot.riceVariety}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
