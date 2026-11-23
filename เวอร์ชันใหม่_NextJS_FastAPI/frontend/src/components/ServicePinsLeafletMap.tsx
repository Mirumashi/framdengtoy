"use client";

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, LocateFixed, Map as MapIcon, Maximize2, Satellite } from 'lucide-react';
import { PIN_CATEGORY_META, VillageServicePin } from '../types/thunglom';

interface ServicePinsLeafletMapProps {
  pins: VillageServicePin[];
  selectedPinId: string;
  draftLat: number;
  draftLng: number;
  onSelectPin: (pinId: string) => void;
  onPickDraftLatLng: (lat: number, lng: number) => void;
}

type BasemapType = 'google-hybrid' | 'esri-satellite' | 'street';

export default function ServicePinsLeafletMap({
  pins,
  selectedPinId,
  draftLat,
  draftLng,
  onSelectPin,
  onPickDraftLatLng,
}: ServicePinsLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const pinsLayerRef = useRef<L.LayerGroup | null>(null);
  const draftLayerRef = useRef<L.LayerGroup | null>(null);

  const [basemap, setBasemap] = useState<BasemapType>('google-hybrid');

  const callbacksRef = useRef({ onSelectPin, onPickDraftLatLng });
  useEffect(() => {
    callbacksRef.current = { onSelectPin, onPickDraftLatLng };
  }, [onSelectPin, onPickDraftLatLng]);

  // 1. สร้างแผนที่ Leaflet จริง
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [18.2286, 100.2429],
      zoom: 16,
      maxZoom: 21,
      zoomControl: true,
    });

    pinsLayerRef.current = L.layerGroup().addTo(map);
    draftLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      callbacksRef.current.onPickDraftLatLng(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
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
      pinsLayerRef.current = null;
      draftLayerRef.current = null;
    };
  }, []);

  // 2. ชั้นแผนที่พื้นหลังพร้อม maxNativeZoom ป้องกันกรอบเทาเมื่อซูมลึก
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
        attribution: '&copy; Google Satellite — พิกัดบริการหมู่บ้านทุ่งล้อม ม.9',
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

  // 3. วาดหมุดบริการหมู่บ้านที่อนุมัติแล้วทั้งหมด
  useEffect(() => {
    const layer = pinsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    pins.forEach((pin) => {
      const meta = PIN_CATEGORY_META[pin.category];
      const isSelected = pin.id === selectedPinId;

      const icon = L.divIcon({
        className: 'thunglom-village-pin-marker',
        html: `<div style="display: inline-flex; align-items: center; gap: 5px; background: ${
          meta.color
        }; color: #ffffff; border: ${
          isSelected ? '3px solid #fde047' : '2px solid #ffffff'
        }; border-radius: 999px; padding: 3px 9px; font-size: 11px; font-weight: 700; white-space: nowrap; box-shadow: 0 3px 10px rgba(0,0,0,0.38); transform: translate(-50%, -100%); cursor: pointer;">
          <span>${pin.name.slice(0, 22)}${pin.name.length > 22 ? '…' : ''}</span>
        </div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([pin.lat, pin.lng], { icon });
      marker.bindTooltip(
        `<div style="font-family:sans-serif;font-size:11px;"><strong>${pin.name}</strong><br/>${pin.priceRate} • ${pin.phone}</div>`,
        { direction: 'top', offset: [0, -28] }
      );
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        callbacksRef.current.onSelectPin(pin.id);
      });
      marker.addTo(layer);
    });
  }, [pins, selectedPinId]);

  // 4. วาดหมุดสีแดง "จุดปักหมุดใหม่" (ลากย้ายบนแผนที่ได้โดยตรง)
  useEffect(() => {
    const layer = draftLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const draftIcon = L.divIcon({
      className: 'thunglom-draft-service-pin',
      html: `<div style="display:inline-flex;align-items:center;gap:4px;background:#dc2626;color:#ffffff;border:2.5px solid #ffffff;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 3px 12px rgba(220,38,38,0.55);transform:translate(-50%,-100%);cursor:grab;">
        <span>● จุดปักหมุดใหม่ (ลากได้)</span>
      </div>`,
      iconSize: [0, 0],
    });

    const marker = L.marker([draftLat, draftLng], {
      icon: draftIcon,
      draggable: true,
    });

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      callbacksRef.current.onPickDraftLatLng(
        Number(pos.lat.toFixed(6)),
        Number(pos.lng.toFixed(6))
      );
    });

    marker.addTo(layer);
  }, [draftLat, draftLng]);

  const handleFitAllPins = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: L.LatLngExpression[] = pins.map((p) => [p.lat, p.lng]);
    pts.push([draftLat, draftLng]);
    if (pts.length > 0) {
      map.flyToBounds(L.latLngBounds(pts), { padding: [45, 45], maxZoom: 17, duration: 0.45 });
    }
  };

  const handleFocusDraftPin = () => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo([draftLat, draftLng], 17, { duration: 0.45 });
  };

  const handleUseMyGpsForPin = () => {
    const map = mapRef.current;
    if (!map) return;
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const latVal = Number(pos.coords.latitude.toFixed(6));
          const lngVal = Number(pos.coords.longitude.toFixed(6));
          callbacksRef.current.onPickDraftLatLng(latVal, lngVal);
          map.flyTo([latVal, lngVal], 17, { duration: 0.5 });
        },
        () => {
          callbacksRef.current.onPickDraftLatLng(18.2286, 100.2429);
          map.flyTo([18.2286, 100.2429], 16, { duration: 0.5 });
        },
        { timeout: 4000 }
      );
    }
  };

  return (
    <div className="relative overflow-hidden rounded-lg border border-[#cfd4c9]">
      <div
        ref={containerRef}
        className="h-[370px] w-full z-0 cursor-crosshair"
        aria-label="แผนที่ดาวเทียมปักหมุดบริการหมู่บ้านทุ่งล้อม ม.9"
      />

      {/* ปุ่มสลับชั้นภาพดาวเทียม / ถนน มุมขวาบน */}
      <div className="absolute right-2.5 top-2.5 z-[400] inline-flex rounded-lg border border-[#cfd4c9] bg-white/95 p-0.5 shadow-sm">
        <button
          type="button"
          onClick={() => setBasemap('google-hybrid')}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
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
          className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
            basemap === 'esri-satellite'
              ? 'bg-[#1b5e20] text-white'
              : 'text-[#3d473f] hover:bg-[#f1f2ec]'
          }`}
        >
          Esri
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

      {/* ปุ่มดูรวม / โฟกัสจุดใหม่ / ใช้พิกัด GPS มุมล่างขวา */}
      <div className="absolute bottom-2.5 right-2.5 z-[400] flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleUseMyGpsForPin}
          className="inline-flex items-center gap-1 rounded-md border border-[#b7d9bf] bg-[#edf5ef]/95 px-2.5 py-1 text-[11px] font-semibold text-[#144718] shadow-sm hover:bg-[#dfeee2]"
          title="ดึงพิกัด GPS ปัจจุบันมาเป็นจุดปักหมุด"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          <span>ใช้ GPS ฉัน</span>
        </button>
        <button
          type="button"
          onClick={handleFocusDraftPin}
          className="inline-flex items-center gap-1 rounded-md border border-[#cfd4c9] bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#991b1b] shadow-sm hover:bg-[#fef2f2]"
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>ไปที่จุดใหม่</span>
        </button>
        <button
          type="button"
          onClick={handleFitAllPins}
          className="inline-flex items-center gap-1 rounded-md border border-[#cfd4c9] bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#1c241e] shadow-sm hover:bg-[#edf5ef]"
        >
          <Maximize2 className="h-3.5 w-3.5 text-[#1b5e20]" />
          <span>ดูรวมทุกหมุด</span>
        </button>
      </div>

      {/* คำแนะนำสั้นมุมล่างซ้าย */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] rounded-md border border-[#d8dcd3] bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#1c241e] shadow-sm">
        คลิกบนแผนที่หรือลากหมุดสีแดงเพื่อกำหนดพิกัด • พิกัดใหม่:{' '}
        <strong className="font-mono text-[#991b1b]">
          {draftLat.toFixed(5)}, {draftLng.toFixed(5)}
        </strong>
      </div>
    </div>
  );
}
