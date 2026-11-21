"use client";

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  CheckCircle2,
  ClipboardList,
  Info,
  MapPin,
  Move,
  Phone,
  Plus,
  Redo2,
  Ruler,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { useThungLom } from '../context/ThungLomContext';
import {
  PIN_CATEGORY_META,
  PinCategory,
  canApproveServicePins,
  createOwnerAvatarSvg,
  createServicePhotoSvg,
} from '../types/thunglom';
import type { PlotViewMode, UnifiedMapMode } from '../components/UnifiedVillageGisMap';

const UnifiedVillageGisMap = dynamic(
  () => import('../components/UnifiedVillageGisMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full items-center justify-center rounded-xl border border-stone-200 bg-stone-100 text-xs font-medium text-stone-600">
        กำลังโหลดแผนที่ดาวเทียมและพิกัดบริการชุมชนบ้านทุ่งล้อม ม.9...
      </div>
    ),
  }
);

const QUICK_RATES = [
  '450 บาท / ชั่วโมง',
  '550 บาท / ชั่วโมง',
  '600 บาท / ชั่วโมง',
  'รับซื้อ 12,000 บาท / ตัน',
];

const PRESET_PLOT_COLORS = [
  '#059669',
  '#2563eb',
  '#d97706',
  '#7c3aed',
  '#e11d48',
  '#0d9488',
  '#ea580c',
  '#16a34a',
];

export default function HomeVillageGisPage() {
  const {
    apiClient,
    activeActor,
    plots,
    selectedPlot,
    servicePins,
    setServicePins,
    hasEditPermission,
    handleSelectPlot,
    setStatusBanner,
    undoCount,
    redoCount,
    handleAddVertexAtLatLng,
    handleInsertVertexAt,
    handleMoveVertex,
    handleDeleteVertexAt,
    handleRemoveLastPin,
    handleShiftFrame,
    handleUndoPin,
    handleRedoPin,
    handleCreateNewPlotWithPoints,
    handleSaveManualSize,
    handleUpdatePlotColor,
  } = useThungLom();

  // โหมดการทำงานของแผนที่เหมือนแบบเก่า: ปักหมุดบริการ vs วัดพื้นที่แปลงนา
  const [mapMode, setMapMode] = useState<UnifiedMapMode>('PIN_SERVICE');
  const [plotViewMode, setPlotViewMode] = useState<PlotViewMode>('COMMUNITY');
  const [pinCategoryFilter, setPinCategoryFilter] = useState<'ALL' | PinCategory>('ALL');
  const [selectedPinId, setSelectedPinId] = useState<string>(servicePins[0]?.id ?? '');

  // ฟอร์มปักหมุดบริการใหม่ (Panel A)
  const [newPinCategory, setNewPinCategory] = useState<PinCategory>('TRACTOR');
  const [newPinName, setNewPinName] = useState<string>('');
  const [newPinPriceRate, setNewPinPriceRate] = useState<string>('');
  const [newPinPhone, setNewPinPhone] = useState<string>('');
  const [newPinOwner, setNewPinOwner] = useState<string>('');
  const [newPinDescription, setNewPinDescription] = useState<string>('');
  const [newPinLat, setNewPinLat] = useState<number>(19.3174);
  const [newPinLng, setNewPinLng] = useState<number>(99.9862);
  const [newPinPhotoUrl, setNewPinPhotoUrl] = useState<string>('');

  // ฟอร์มวัดและแก้ไขขนาดแปลงนา (Panel B)
  const [manualRai, setManualRai] = useState<number>(selectedPlot.rai);
  const [manualNgan, setManualNgan] = useState<number>(selectedPlot.ngan);
  const [manualWah, setManualWah] = useState<number>(selectedPlot.wah);
  const [lockFrameOnManualSize, setLockFrameOnManualSize] = useState<boolean>(
    selectedPlot.lockFrameOnManualSize ?? true
  );
  const [manualSizeNote, setManualSizeNote] = useState<string>(
    selectedPlot.manualSizeNote ?? ''
  );

  useEffect(() => {
    setManualRai(selectedPlot.rai);
    setManualNgan(selectedPlot.ngan);
    setManualWah(selectedPlot.wah);
    setLockFrameOnManualSize(selectedPlot.lockFrameOnManualSize ?? true);
    setManualSizeNote(selectedPlot.manualSizeNote ?? '');
  }, [selectedPlot]);

  const canApprovePins = canApproveServicePins(activeActor);

  const approvedPins = useMemo(
    () =>
      servicePins.filter((p) => {
        if (p.approvalStatus !== 'APPROVED') return false;
        if (pinCategoryFilter !== 'ALL' && p.category !== pinCategoryFilter) return false;
        return true;
      }),
    [servicePins, pinCategoryFilter]
  );

  const pendingPins = useMemo(
    () => servicePins.filter((p) => p.approvalStatus === 'PENDING'),
    [servicePins]
  );

  const selectedPin = useMemo(
    () => servicePins.find((p) => p.id === selectedPinId) ?? approvedPins[0] ?? null,
    [servicePins, selectedPinId, approvedPins]
  );

  // แยกแปลงนาของเราไว้ข้างบนสุดก่อนรายการแปลงนาสมาชิกท่านอื่น
  const { myPlots, otherPlots } = useMemo(() => {
    const mine = plots.filter(
      (p) => p.memberId === activeActor.memberId || p.userId === activeActor.userId
    );
    const others = plots.filter(
      (p) => p.memberId !== activeActor.memberId && p.userId !== activeActor.userId
    );
    return { myPlots: mine, otherPlots: others };
  }, [plots, activeActor.memberId, activeActor.userId]);

  const handlePinPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewPinPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveNewServicePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPinName.trim() || !newPinPriceRate.trim() || !newPinDescription.trim()) {
      setStatusBanner('กรุณากรอกชื่อบริการ อัตราค่าบริการ และรายละเอียดให้ครบถ้วน');
      return;
    }

    const meta = PIN_CATEGORY_META[newPinCategory];
    const finalPhoto =
      newPinPhotoUrl ||
      createServicePhotoSvg(
        meta.color,
        '#1c241e',
        meta.label.split('แต่ละแห่ง')[0],
        newPinName.trim(),
        newPinPriceRate.trim()
      );

    const res = await apiClient.createServicePin(
      {
        category: newPinCategory,
        name: newPinName.trim(),
        ownerName: newPinOwner.trim() || activeActor.name.split(' (')[0],
        phone: newPinPhone.trim() || '081-XXX-XXXX',
        priceRate: newPinPriceRate.trim(),
        description: newPinDescription.trim(),
        lat: newPinLat,
        lng: newPinLng,
        photoUrl: finalPhoto,
      },
      activeActor
    );

    setServicePins((prev) => [res.data, ...prev]);
    if (res.data.approvalStatus === 'APPROVED') {
      setSelectedPinId(res.data.id);
      setStatusBanner(`บันทึกปักหมุด "${res.data.name}" ลงบนแผนที่เรียบร้อยแล้ว`);
    } else {
      setStatusBanner(`ส่งคำขอปักหมุด "${res.data.name}" เข้าคิวรออนุมัติเรียบร้อยแล้ว`);
    }

    setNewPinName('');
    setNewPinPriceRate('');
    setNewPinPhone('');
    setNewPinOwner('');
    setNewPinDescription('');
    setNewPinPhotoUrl('');
  };

  const handleApprovePinDecision = async (pinId: string, status: 'APPROVED' | 'REJECTED') => {
    await apiClient.updateServicePinApproval(pinId, status, activeActor);
    setServicePins((prev) =>
      prev.map((p) => (p.id === pinId ? { ...p, approvalStatus: status } : p))
    );
    if (status === 'APPROVED') {
      setSelectedPinId(pinId);
      setStatusBanner('อนุมัติหมุดบริการหมู่บ้านขึ้นแสดงบนแผนที่เรียบร้อยแล้ว');
    } else {
      setStatusBanner('ปฏิเสธคำขอปักหมุดบริการหมู่บ้านแล้ว');
    }
  };

  const adjustQuickRaiNgan = (dRai: number, dNgan: number) => {
    let totalNgan = manualRai * 4 + manualNgan + dRai * 4 + dNgan;
    if (totalNgan < 0) totalNgan = 0;
    setManualRai(Math.floor(totalNgan / 4));
    setManualNgan(totalNgan % 4);
  };

  const onSubmitManualSize = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSaveManualSize({
      rai: manualRai,
      ngan: manualNgan,
      wah: manualWah,
      lockFrameOnManualSize,
      manualSizeNote,
    });
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {/* คิวอนุมัติหมุดบริการหมู่บ้าน (แสดงเมื่อมีคำขอรออนุมัติ) */}
        {pendingPins.length > 0 && (
          <section className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-heading text-sm text-amber-950">
                คิวคำขอปักหมุดบริการหมู่บ้านรออนุมัติ
              </strong>
              <span className="font-semibold text-amber-900">
                {canApprovePins
                  ? 'สิทธิ์ปัจจุบันสามารถอนุมัติขึ้นแผนที่ได้ทันที'
                  : 'รอสมาชิกองค์กร ประธาน หรือแอดมินอนุมัติ'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {pendingPins.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={
                        req.photoUrl ||
                        createServicePhotoSvg(
                          PIN_CATEGORY_META[req.category].color,
                          '#1c241e',
                          req.categoryLabel,
                          req.name,
                          req.priceRate
                        )
                      }
                      alt={req.name}
                      className="h-12 w-16 shrink-0 rounded-md border border-stone-200 object-cover"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-stone-900">{req.name}</div>
                      <div className="text-[11px] font-semibold text-emerald-800">
                        {req.priceRate}
                      </div>
                      <div className="text-[11px] text-stone-500">ผู้ส่ง: {req.createdBy}</div>
                    </div>
                  </div>
                  {canApprovePins && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleApprovePinDecision(req.id, 'APPROVED')}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>อนุมัติ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprovePinDecision(req.id, 'REJECTED')}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>ปฏิเสธ</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* แถบหัวเรื่องและตัวกรองหมวดหมู่บริการ (ไม่มีวงเล็บตัวเลข) */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-2xs">
          <div>
            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block mb-1">
              ระบบแผนที่สารสนเทศภูมิศาสตร์ • บ้านทุ่งล้อม ม.9
            </span>
            <h1 className="font-heading font-bold text-xl sm:text-2xl text-stone-900">
              แผนที่พิกัดโรงสีข้าวแต่ละแห่ง แปลงนาสมาชิก และบริการชุมชน
            </h1>
            <p className="text-xs text-stone-600 mt-1">
              แสดงรูปโปรไฟล์เจ้าของแปลงนาบนพื้นที่เพาะปลูก พร้อมรูปภาพและอัตราค่าบริการของโรงสีข้าว รถไถ และรถดูดข้าวบนแผนที่เดียว
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['ALL', 'ทั้งหมด'],
                ['MILL', 'โรงสีข้าว'],
                ['TRACTOR', 'รถไถรับจ้าง'],
                ['SUCTION', 'รถดูดข้าว'],
                ['OTHER', 'บริการอื่นๆ'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPinCategoryFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  pinCategoryFilter === key
                    ? 'bg-emerald-800 text-white font-bold shadow-2xs'
                    : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* พื้นที่หลัก 8 : 4 เหมือนแบบเก่าเป๊ะๆ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ฝั่งซ้าย 8 คอลัมน์: แผนที่ดาวเทียมรวม + การ์ดรายละเอียดหมุดที่เลือก */}
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3 shadow-2xs">
              {/* สวิตช์สลับโหมด 2 โหมด + มุมมองแปลงนา */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-100">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMapMode('PIN_SERVICE')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                      mapMode === 'PIN_SERVICE'
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>โหมดปักหมุดโรงสีและบริการชุมชน</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode('MEASURE_PLOT')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                      mapMode === 'MEASURE_PLOT'
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>โหมดวัดพื้นที่เพาะปลูก</span>
                  </button>
                </div>

                <div className="inline-flex rounded-lg p-1 bg-stone-100 border border-stone-200 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setPlotViewMode('COMMUNITY')}
                    className={`px-3 py-1 rounded-md transition ${
                      plotViewMode === 'COMMUNITY'
                        ? 'bg-emerald-800 text-white shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    แปลงนาทั้งหมดในชุมชน
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlotViewMode('MY')}
                    className={`px-3 py-1 rounded-md transition ${
                      plotViewMode === 'MY'
                        ? 'bg-emerald-800 text-white shadow-2xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    แปลงนาของฉัน
                  </button>
                </div>
              </div>

              {/* แผนที่ดาวเทียมจริงรวมแปลงนา + รูปโปรไฟล์ + หมุดรูปบริการ */}
              <UnifiedVillageGisMap
                mode={mapMode}
                plotViewMode={plotViewMode}
                pinCategoryFilter={pinCategoryFilter}
                plots={plots}
                selectedPlot={selectedPlot}
                servicePins={servicePins}
                selectedPinId={selectedPin?.id ?? ''}
                draftPinLat={newPinLat}
                draftPinLng={newPinLng}
                activeActor={activeActor}
                hasEditPermission={hasEditPermission}
                onSelectPlot={(plot) => {
                  handleSelectPlot(plot);
                  setMapMode('MEASURE_PLOT');
                }}
                onSelectPin={(id) => setSelectedPinId(id)}
                onPickDraftPinLatLng={(lat, lng) => {
                  setNewPinLat(lat);
                  setNewPinLng(lng);
                  setStatusBanner(`ตั้งพิกัดปักหมุดใหม่ที่ ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                }}
                onAddVertexAtLatLng={handleAddVertexAtLatLng}
                onInsertVertexAt={handleInsertVertexAt}
                onMoveVertex={handleMoveVertex}
                onDeleteVertexAt={handleDeleteVertexAt}
                onCreateNewPlotWithPoints={handleCreateNewPlotWithPoints}
              />
            </div>

            {/* การ์ดรายละเอียดหมุดบริการที่เลือก (แสดงรูปภาพของบริการชัดเจน) */}
            {selectedPin && (
              <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                  <div className="flex items-center space-x-2">
                    <Info className="w-4 h-4 text-emerald-700" />
                    <h2 className="font-heading font-bold text-sm sm:text-base text-stone-900">
                      ข้อมูลบริการที่เลือกบนแผนที่
                    </h2>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${PIN_CATEGORY_META[selectedPin.category].badgeBg} ${PIN_CATEGORY_META[selectedPin.category].badgeText} ${PIN_CATEGORY_META[selectedPin.category].badgeBorder}`}
                  >
                    {selectedPin.categoryLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5 overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                    <img
                      src={
                        selectedPin.photoUrl ||
                        createServicePhotoSvg(
                          PIN_CATEGORY_META[selectedPin.category].color,
                          '#1c241e',
                          selectedPin.categoryLabel,
                          selectedPin.name,
                          selectedPin.priceRate
                        )
                      }
                      alt={selectedPin.name}
                      className="h-44 w-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-7 space-y-2.5 text-xs">
                    <h3 className="font-heading text-base font-bold text-stone-900">
                      {selectedPin.name}
                    </h3>
                    <div className="inline-block rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 font-bold text-amber-900">
                      อัตราค่าบริการ / ราคารับซื้อ: {selectedPin.priceRate}
                    </div>
                    <p className="text-stone-600 leading-relaxed">{selectedPin.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-[11px] text-stone-600">
                      <span>
                        ผู้ให้บริการ: <strong className="text-stone-900">{selectedPin.ownerName}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                        <Phone className="h-3.5 w-3.5" />
                        <span>{selectedPin.phone}</span>
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* ฝั่งขวา 4 คอลัมน์: ฟอร์มปักหมุด / วัดพื้นที่ + แปลงนาของเราขึ้นบนสุดก่อนรายการแปลงนา */}
          <div className="lg:col-span-4 space-y-5">
            {/* PANEL A: ฟอร์มปักหมุดโรงสีข้าว / รถไถ / รถดูดข้าว แบบ 3 ขั้นตอนง่ายสำหรับเกษตรกร */}
            {mapMode === 'PIN_SERVICE' ? (
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="pb-3 border-b border-stone-100">
                  <span className="text-xs font-bold text-emerald-800 uppercase">
                    ปักหมุดง่ายใน 3 ขั้นตอน
                  </span>
                  <h2 className="font-heading font-bold text-lg text-stone-950 mt-0.5">
                    ปักหมุดโรงสีข้าว / รถไถ / รถดูดข้าว
                  </h2>
                  <p className="text-xs text-stone-600 mt-0.5">
                    เลือกประเภท → เลือกจุดบนแผนที่หรือใช้ GPS → กรอกชื่อและค่าบริการ
                  </p>
                </div>

                <form onSubmit={handleSaveNewServicePin} className="space-y-4 text-sm">
                  {/* ขั้นที่ 1: เลือกประเภทบริการแบบปุ่มใหญ่ชัดเจน */}
                  <div>
                    <label className="block font-bold text-stone-800 mb-1.5">
                      ขั้นที่ 1: เลือกประเภทบริการ
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['TRACTOR', 'รถไถรับจ้าง'],
                          ['SUCTION', 'รถดูดข้าวเปลือก'],
                          ['MILL', 'โรงสีข้าว'],
                          ['OTHER', 'บริการอื่นๆ'],
                        ] as const
                      ).map(([catKey, catLabel]) => (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => setNewPinCategory(catKey)}
                          className={`rounded-xl border-2 px-3 py-2.5 text-sm font-bold transition ${
                            newPinCategory === catKey
                              ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                              : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                          }`}
                        >
                          {catLabel}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* ขั้นที่ 2: กำหนดจุดปักหมุดแบบง่ายก่อนกรอก */}
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
                    <div className="font-bold text-stone-900">
                      ขั้นที่ 2: กำหนดตำแหน่งหมุดบนแผนที่
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== 'undefined' && navigator.geolocation) {
                            navigator.geolocation.getCurrentPosition(
                              (pos) => {
                                const latV = Number(pos.coords.latitude.toFixed(6));
                                const lngV = Number(pos.coords.longitude.toFixed(6));
                                setNewPinLat(latV);
                                setNewPinLng(lngV);
                                setStatusBanner(`ดึงพิกัด GPS ปัจจุบันสำเร็จ (${latV}, ${lngV})`);
                              },
                              () => {
                                setNewPinLat(19.3172);
                                setNewPinLng(99.9858);
                                setStatusBanner('วางหมุดไว้ที่ศูนย์กลางหมู่บ้านทุ่งล้อม ม.9 แล้ว');
                              },
                              { timeout: 4000 }
                            );
                          }
                        }}
                        className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                      >
                        ใช้พิกัด GPS ฉัน
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPinLat(19.3168);
                          setNewPinLng(99.9852);
                          setStatusBanner('วางหมุดที่กลางหมู่บ้านแล้ว ลากหมุดแดงปรับจุดบนแผนที่ได้');
                        }}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                      >
                        วางกลางหมู่บ้าน
                      </button>
                    </div>
                    <div className="text-xs text-emerald-900 font-semibold">
                      พิกัดที่เลือก: <span className="font-mono">{newPinLat.toFixed(5)}, {newPinLng.toFixed(5)}</span> (คลิกหรือลากหมุดแดงบนแผนที่ได้)
                    </div>
                  </div>

                  {/* ขั้นที่ 3: กรอกข้อมูลบริการ */}
                  <div className="space-y-3">
                    <div className="font-bold text-stone-900">ขั้นที่ 3: กรอกข้อมูลและค่าบริการ</div>
                    <input
                      type="text"
                      required
                      value={newPinName}
                      onChange={(e) => setNewPinName(e.target.value)}
                      placeholder="ชื่อบริการ เช่น รถไถพี่หนาน ม.9 / โรงสีบ้านทุ่ง"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newPinPriceRate}
                        onChange={(e) => setNewPinPriceRate(e.target.value)}
                        placeholder="ค่าบริการ เช่น 500 บ./ชม."
                        className="w-full px-3 py-2.5 rounded-xl border border-amber-300 bg-amber-50/40 font-bold text-amber-950 text-sm"
                      />
                      <input
                        type="text"
                        value={newPinPhone}
                        onChange={(e) => setNewPinPhone(e.target.value)}
                        placeholder="เบอร์โทร 08X-XXX-XXXX"
                        className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {QUICK_RATES.map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setNewPinPriceRate(rate)}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-50 text-stone-800 border border-stone-200 font-bold transition"
                        >
                          {rate}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={newPinOwner}
                      onChange={(e) => setNewPinOwner(e.target.value)}
                      placeholder="ชื่อเจ้าของ / ผู้ให้บริการ"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                    />

                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">
                        แนบรูปภาพของบริการ (ถ้ามี):
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePinPhotoUpload}
                        className="w-full text-xs text-stone-700 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-900 hover:file:bg-emerald-100 cursor-pointer border border-stone-200 rounded-xl p-1"
                      />
                      {newPinPhotoUrl && (
                        <img
                          src={newPinPhotoUrl}
                          alt="ตัวอย่างรูปบริการ"
                          className="mt-2 h-24 w-full rounded-lg border border-stone-200 object-cover"
                        />
                      )}
                    </div>

                    <textarea
                      rows={2}
                      required
                      value={newPinDescription}
                      onChange={(e) => setNewPinDescription(e.target.value)}
                      placeholder="รายละเอียดการให้บริการ เช่น รับไถดะ ไถแปร หรือดูดข้าวขึ้นยุ้ง..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-base shadow-xs transition flex items-center justify-center space-x-2"
                  >
                    <Plus className="w-5 h-5" />
                    <span>บันทึกปักหมุดลงแผนที่</span>
                  </button>
                </form>
              </div>
            ) : (
              /* PANEL B: โหมดวัดพื้นที่แปลงนาและปรับแก้ขนาดตามโฉนด */
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4 text-xs">
                <div className="pb-3 border-b border-stone-100">
                  <span className="text-[11px] font-bold text-amber-800 uppercase">
                    เครื่องมือปรับปรุงขอบเขตแปลงนา
                  </span>
                  <h2 className="font-heading font-bold text-base text-stone-900 mt-0.5">
                    {selectedPlot.name}
                  </h2>
                </div>

                {/* เครื่องมือหมุด Undo / Redo / ลบจุดล่าสุด / ขยับกรอบ */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={!hasEditPermission || undoCount === 0}
                    onClick={handleUndoPin}
                    className="inline-flex items-center justify-center gap-1 rounded-md border border-stone-300 bg-stone-50 py-1.5 font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>เลิกทำ</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasEditPermission || redoCount === 0}
                    onClick={handleRedoPin}
                    className="inline-flex items-center justify-center gap-1 rounded-md border border-stone-300 bg-stone-50 py-1.5 font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-40"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                    <span>ทำซ้ำ</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasEditPermission || selectedPlot.points.length <= 3}
                    onClick={handleRemoveLastPin}
                    className="inline-flex items-center justify-center gap-1 rounded-md border border-rose-200 bg-rose-50 py-1.5 font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ลบจุดล่าสุด</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-2">
                  <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
                    <Move className="h-3.5 w-3.5 text-emerald-800" />
                    <span>ขยับกรอบ:</span>
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0.00015, 0, 'ทิศเหนือ')}
                      className="rounded border border-stone-300 bg-white px-2 py-0.5 font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      เหนือ
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(-0.00015, 0, 'ทิศใต้')}
                      className="rounded border border-stone-300 bg-white px-2 py-0.5 font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      ใต้
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0, -0.00015, 'ทิศตะวันตก')}
                      className="rounded border border-stone-300 bg-white px-2 py-0.5 font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      ตก
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0, 0.00015, 'ทิศตะวันออก')}
                      className="rounded border border-stone-300 bg-white px-2 py-0.5 font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      ออก
                    </button>
                  </div>
                </div>

                <form onSubmit={onSubmitManualSize} className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-semibold text-stone-700">ไร่</label>
                      <input
                        type="number"
                        min={0}
                        disabled={!hasEditPermission}
                        value={manualRai}
                        onChange={(e) => setManualRai(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-stone-700">งาน</label>
                      <input
                        type="number"
                        min={0}
                        max={3}
                        disabled={!hasEditPermission}
                        value={manualNgan}
                        onChange={(e) => setManualNgan(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-stone-700">ตร.ว.</label>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        disabled={!hasEditPermission}
                        value={manualWah}
                        onChange={(e) => setManualWah(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-bold"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(-1, 0)}
                      className="rounded border border-stone-300 bg-white px-2 py-1 font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      -1 ไร่
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(1, 0)}
                      className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-40"
                    >
                      +1 ไร่
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(0, -1)}
                      className="rounded border border-stone-300 bg-white px-2 py-1 font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      -1 งาน
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(0, 1)}
                      className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-40"
                    >
                      +1 งาน
                    </button>
                  </div>

                  {/* ตัวเลือกสีประจำแปลง */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="color"
                      disabled={!hasEditPermission}
                      value={selectedPlot.color || '#1b5e20'}
                      onChange={(e) => handleUpdatePlotColor(e.target.value)}
                      className="h-7 w-8 cursor-pointer rounded border border-stone-300 p-0.5 disabled:opacity-40"
                    />
                    {PRESET_PLOT_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        disabled={!hasEditPermission}
                        onClick={() => handleUpdatePlotColor(hex)}
                        className={`h-6 w-6 rounded-full border-2 transition hover:scale-110 disabled:opacity-40 ${
                          selectedPlot.color === hex ? 'border-stone-900' : 'border-white shadow-xs'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>

                  <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-stone-800">
                    <input
                      type="checkbox"
                      disabled={!hasEditPermission}
                      checked={lockFrameOnManualSize}
                      onChange={(e) => setLockFrameOnManualSize(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-emerald-800"
                    />
                    <span>ล็อกกรอบหมุดบนแผนที่คงที่เมื่อแก้ตัวเลขตามโฉนด</span>
                  </label>

                  <button
                    type="submit"
                    disabled={!hasEditPermission}
                    className="w-full rounded-lg bg-emerald-800 py-2 font-bold text-white hover:bg-emerald-900 disabled:opacity-40"
                  >
                    บันทึกขนาดพื้นที่เพาะปลูก
                  </button>
                </form>
              </div>
            )}

            {/* ส่วนแปลงนาของเราอยู่ข้างบนก่อนแถบรายการแปลงนาทั้งหมด */}
            <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
              {/* 1. แปลงนาของท่าน (แสดงขึ้นข้างบนก่อนเสมอ) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-sm font-bold text-emerald-950">
                    แปลงนาของท่าน
                  </h3>
                  <Link
                    href="/checklists"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 hover:underline"
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    <span>บันทึกการทำนา</span>
                  </Link>
                </div>

                {myPlots.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-emerald-300 bg-emerald-50/40 p-3 text-xs text-stone-600">
                    ยังไม่มีแปลงนาในบัญชีปัจจุบัน — สลับไปโหมดวัดพื้นที่เพื่อวาดแปลงนาของท่านบนแผนที่
                  </div>
                ) : (
                  <div className="space-y-2">
                    {myPlots.map((plot) => {
                      const isSelected = plot.id === selectedPlot.id;
                      const avatarSrc =
                        plot.profilePhoto ||
                        createOwnerAvatarSvg(
                          plot.ownerName.replace(/^(นาย|นางสาว|นาง)/, '').slice(0, 2),
                          plot.color || '#1b5e20',
                          '#2e7d32'
                        );
                      return (
                        <button
                          key={plot.id}
                          type="button"
                          onClick={() => {
                            handleSelectPlot(plot);
                            setMapMode('MEASURE_PLOT');
                          }}
                          className={`w-full rounded-xl border p-3 text-left transition flex items-center gap-3 ${
                            isSelected
                              ? 'border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700'
                              : 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50'
                          }`}
                        >
                          <img
                            src={avatarSrc}
                            alt={plot.ownerName}
                            className="h-10 w-10 shrink-0 rounded-full border-2 object-cover"
                            style={{ borderColor: plot.color || '#1b5e20' }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-stone-900">
                              {plot.name}
                            </div>
                            <div className="mt-0.5 text-[11px] text-emerald-900 font-semibold">
                              {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว. • พันธุ์ {plot.riceVariety}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. รายการแปลงนาสมาชิกท่านอื่นบนแผนที่ */}
              <div className="border-t border-stone-100 pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-stone-500">
                    รายการแปลงนาสมาชิกท่านอื่น
                  </h3>
                  <Link
                    href="/community"
                    className="text-[11px] font-bold text-emerald-800 hover:underline"
                  >
                    ดูทะเบียนสมาชิก →
                  </Link>
                </div>

                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {otherPlots.map((plot) => {
                    const isSelected = plot.id === selectedPlot.id;
                    const avatarSrc =
                      plot.profilePhoto ||
                      createOwnerAvatarSvg(
                        plot.ownerName.replace(/^(นาย|นางสาว|นาง)/, '').slice(0, 2),
                        plot.color || '#1b5e20',
                        '#2e7d32'
                      );
                    return (
                      <button
                        key={plot.id}
                        type="button"
                        onClick={() => {
                          handleSelectPlot(plot);
                          setMapMode('MEASURE_PLOT');
                        }}
                        className={`w-full rounded-lg border p-2.5 text-left transition flex items-center gap-2.5 ${
                          isSelected
                            ? 'border-emerald-700 bg-stone-50 ring-1 ring-emerald-700'
                            : 'border-stone-200 bg-stone-50/60 hover:bg-white'
                        }`}
                      >
                        <img
                          src={avatarSrc}
                          alt={plot.ownerName}
                          className="h-9 w-9 shrink-0 rounded-full border-2 object-cover"
                          style={{ borderColor: plot.color || '#1b5e20' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-stone-900">
                            {plot.name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-stone-600">
                            {plot.ownerName} • {plot.rai} ไร่ {plot.ngan} งาน
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ทะเบียนพิกัดโรงสีข้าวและบริการชุมชนทั้งหมด (แสดงรูปภาพของบริการทุกการ์ด) */}
        <section className="rounded-xl border border-stone-200 bg-white p-6 shadow-2xs space-y-4">
          <div className="pb-3 border-b border-stone-100">
            <h2 className="font-heading font-bold text-lg text-stone-900">
              ทะเบียนพิกัดโรงสีข้าวแต่ละแห่ง และบริการชุมชนในพื้นที่ใกล้เคียง
            </h2>
            <p className="text-xs text-stone-500">
              แสดงรูปภาพประกอบและอัตราค่าบริการ คลิกที่รายการเพื่อดูรายละเอียดและตำแหน่งบนแผนที่
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {approvedPins.map((pin) => {
              const meta = PIN_CATEGORY_META[pin.category];
              const isSelected = selectedPin?.id === pin.id;
              const imgUrl =
                pin.photoUrl ||
                createServicePhotoSvg(meta.color, '#1c241e', meta.label, pin.name, pin.priceRate);
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => setSelectedPinId(pin.id)}
                  className={`overflow-hidden rounded-xl border text-left transition ${
                    isSelected
                      ? 'border-emerald-700 bg-emerald-50/40 ring-1 ring-emerald-700'
                      : 'border-stone-200 bg-white hover:border-stone-300 hover:shadow-xs'
                  }`}
                >
                  <div className="h-36 w-full overflow-hidden bg-stone-100">
                    <img
                      src={imgUrl}
                      alt={pin.name}
                      className="h-full w-full object-cover transition duration-200 hover:scale-105"
                    />
                  </div>
                  <div className="p-3.5 space-y-1.5 text-xs">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                    >
                      {pin.categoryLabel}
                    </span>
                    <div className="font-heading font-bold text-sm text-stone-900 line-clamp-1">
                      {pin.name}
                    </div>
                    <div className="font-bold text-amber-800">{pin.priceRate}</div>
                    <div className="text-[11px] text-stone-500 line-clamp-2">{pin.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
