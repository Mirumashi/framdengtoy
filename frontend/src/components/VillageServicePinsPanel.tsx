'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ActorSession,
  canApproveServicePins,
  INITIAL_SERVICE_PINS,
  PIN_CATEGORY_META,
  PinCategory,
  ThungLomApiClient,
  VillageServicePin,
} from '@/types/thunglom';

interface VillageServicePinsPanelProps {
  currentSession: ActorSession;
  apiClient: ThungLomApiClient;
  onNotify: (message: string) => void;
}

const QUICK_RATES = [
  '450 บาท / ชั่วโมง',
  '500 บาท / ชั่วโมง',
  '600 บาท / ชั่วโมง',
  'รับซื้อ 12,000 บาท / ตัน',
];

const MAP_BOUNDS = {
  minLat: 19.3152,
  maxLat: 19.3195,
  minLng: 99.9832,
  maxLng: 99.9885,
};

export default function VillageServicePinsPanel({
  currentSession,
  apiClient,
  onNotify,
}: VillageServicePinsPanelProps) {
  const [pins, setPins] = useState<VillageServicePin[]>(INITIAL_SERVICE_PINS);
  const [activeCategory, setActiveCategory] = useState<'ALL' | PinCategory>('ALL');
  const [selectedPinId, setSelectedPinId] = useState<string>(INITIAL_SERVICE_PINS[0]?.id ?? '');

  // Add Pin Form State
  const [category, setCategory] = useState<PinCategory>('TRACTOR');
  const [name, setName] = useState<string>('');
  const [ownerName, setOwnerName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [priceRate, setPriceRate] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [lat, setLat] = useState<number>(19.3174);
  const [lng, setLng] = useState<number>(99.9862);
  const [photoUrl, setPhotoUrl] = useState<string>('');

  const canApprove = canApproveServicePins(currentSession);

  const approvedPins = useMemo(
    () =>
      pins.filter((p) => {
        if (p.approvalStatus !== 'APPROVED') return false;
        if (activeCategory !== 'ALL' && p.category !== activeCategory) return false;
        return true;
      }),
    [pins, activeCategory]
  );

  const pendingPins = useMemo(() => pins.filter((p) => p.approvalStatus === 'PENDING'), [pins]);

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) ?? approvedPins[0] ?? null,
    [pins, selectedPinId, approvedPins]
  );

  function projectToSvg(pinLat: number, pinLng: number): { x: number; y: number } {
    const xRatio = (pinLng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng);
    const yRatio = 1 - (pinLat - MAP_BOUNDS.minLat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat);
    return {
      x: Math.max(24, Math.min(496, 24 + xRatio * 472)),
      y: Math.max(24, Math.min(256, 24 + yRatio * 232)),
    };
  }

  function handleMapClick(e: React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 520;
    const clickY = ((e.clientY - rect.top) / rect.height) * 280;
    const xRatio = Math.max(0, Math.min(1, (clickX - 24) / 472));
    const yRatio = Math.max(0, Math.min(1, (clickY - 24) / 232));
    const nextLng = Number((MAP_BOUNDS.minLng + xRatio * (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)).toFixed(6));
    const nextLat = Number((MAP_BOUNDS.maxLat - yRatio * (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)).toFixed(6));
    setLat(nextLat);
    setLng(nextLng);
    onNotify(`เลือกพิกัดปักหมุดบริการหมู่บ้านที่ (${nextLat.toFixed(4)}, ${nextLng.toFixed(4)})`);
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = typeof ev.target?.result === 'string' ? ev.target.result : '';
      setPhotoUrl(result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmitNewPin(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !priceRate.trim() || !description.trim()) {
      onNotify('กรุณาระบุชื่อบริการ อัตราค่าบริการ และรายละเอียดให้ครบถ้วน');
      return;
    }

    const res = await apiClient.createServicePin(
      {
        category,
        name: name.trim(),
        ownerName: ownerName.trim() || currentSession.name,
        phone: phone.trim() || '081-XXX-XXXX',
        priceRate: priceRate.trim(),
        description: description.trim(),
        lat,
        lng,
        photoUrl,
      },
      currentSession
    );

    setPins((prev) => [res.data, ...prev]);
    if (res.data.approvalStatus === 'APPROVED') {
      setSelectedPinId(res.data.id);
      onNotify(`ปักหมุด "${res.data.name}" ลงแผนที่บริการหมู่บ้านเรียบร้อยแล้ว`);
    } else {
      onNotify(`ส่งคำขอปักหมุด "${res.data.name}" เข้าคิวรออนุมัติแล้ว (ต้องรอประธาน/แอดมิน/สมาชิกอนุมัติ)`);
    }

    setName('');
    setOwnerName('');
    setPhone('');
    setPriceRate('');
    setDescription('');
    setPhotoUrl('');
  }

  async function handleApprovalAction(pinId: string, status: 'APPROVED' | 'REJECTED') {
    if (!canApprove) {
      onNotify('เฉพาะแอดมิน ประธาน รองประธาน และสมาชิกกลุ่มหลักเท่านั้นที่มีสิทธิ์อนุมัติหมุดบริการ');
      return;
    }
    await apiClient.updateServicePinApproval(pinId, status, currentSession);
    setPins((prev) =>
      prev.map((p) =>
        p.id === pinId
          ? { ...p, approvalStatus: status, approvedBy: currentSession.name }
          : p
      )
    );
    if (status === 'APPROVED') {
      setSelectedPinId(pinId);
      onNotify('อนุมัติหมุดบริการขึ้นแผนที่หมู่บ้านเรียบร้อยแล้ว');
    } else {
      onNotify('ปฏิเสธคำขอปักหมุดบริการดังกล่าวแล้ว');
    }
  }

  function handleDeletePin(pinId: string) {
    if (!canApprove) {
      onNotify('เฉพาะแอดมินหรือคณะกรรมการกลุ่มเท่านั้นที่สามารถลบหมุดบริการได้');
      return;
    }
    setPins((prev) => prev.filter((p) => p.id !== pinId));
    onNotify('ลบหมุดบริการออกจากแผนที่หมู่บ้านเรียบร้อยแล้ว');
  }

  const draftPos = projectToSvg(lat, lng);

  return (
    <section className="rounded-xl border border-[#d8dad3] bg-white p-5 sm:p-6 space-y-5">
      {/* Header & Category Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-stone-200">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800 block">
            ระบบแผนที่พิกัดโรงสีข้าวและบริการชุมชนในพื้นที่ใกล้เคียง
          </span>
          <h2 className="text-lg sm:text-xl font-bold text-[#1c241e] mt-0.5">
            ปักหมุดบริการหมู่บ้าน (โรงสีข้าวแต่ละแห่ง • รถไถรับจ้าง • รถดูดข้าว พร้อมแนบรูปภาพและอัตราค่าบริการ)
          </h2>
          <p className="text-xs text-[#4a554c] mt-1">
            คลิกบนแผนผังเพื่อกำหนดพิกัดปักหมุดใหม่ หรือคลิกที่หมุดเดิมเพื่อตรวจสอบรายละเอียดและเบอร์โทรศัพท์ติดต่อ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(['ALL', 'MILL', 'TRACTOR', 'SUCTION', 'OTHER'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition border ${
                activeCategory === cat
                  ? 'bg-[#1b5e20] text-white border-[#1b5e20]'
                  : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {cat === 'ALL' ? 'ทั้งหมด' : PIN_CATEGORY_META[cat].label}
            </button>
          ))}
        </div>
      </div>

      {/* Approval Queue for Farmer Submissions */}
      <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2 font-bold text-stone-900">
            <ShieldCheck className="w-4 h-4 text-emerald-800" />
            <span>คิวอนุมัติการปักหมุดบริการหมู่บ้าน ({pendingPins.length} รายการรออนุมัติ)</span>
          </div>
          <span className={`font-semibold ${canApprove ? 'text-emerald-800' : 'text-amber-800'}`}>
            {canApprove
              ? 'สิทธิ์ปัจจุบัน: ปักหมุดขึ้นแผนที่ได้ทันที และอนุมัติคำขอของเกษตรกรได้'
              : 'สิทธิ์บัญชีเกษตรกร: เมื่อปักหมุดใหม่ ระบบจะส่งเข้าคิวรออนุมัติจากประธาน/แอดมินก่อนแสดงบนแผนที่'}
          </span>
        </div>

        {pendingPins.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {pendingPins.map((req) => (
              <div
                key={req.id}
                className="rounded-lg border border-amber-200 bg-white p-3 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <strong className="text-stone-900 truncate">{req.name}</strong>
                  </div>
                  <div className="text-amber-800 font-semibold">{req.priceRate}</div>
                  <div className="text-stone-500">
                    ผู้เสนอปักหมุด: {req.createdBy} • พิกัด ({req.lat.toFixed(4)}, {req.lng.toFixed(4)})
                  </div>
                </div>
                {canApprove ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleApprovalAction(req.id, 'APPROVED')}
                      className="px-2.5 py-1 rounded-md bg-emerald-800 hover:bg-emerald-900 text-white font-semibold flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>อนุมัติ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprovalAction(req.id, 'REJECTED')}
                      className="px-2.5 py-1 rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>ปฏิเสธ</span>
                    </button>
                  </div>
                ) : (
                  <span className="px-2 py-1 rounded-md bg-stone-100 text-stone-600 font-semibold shrink-0">
                    รออนุมัติ
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-stone-500">ไม่มีคำขอปักหมุดบริการหมู่บ้านค้างรออนุมัติในขณะนี้</div>
        )}
      </div>

      {/* Main 12-Col Grid: Interactive Village Map + Add Service Pin Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 cols: Interactive SVG Village Service Map + Selected Pin Spotlight */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-lg border border-stone-200 bg-[#f6f5f0] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs text-stone-600 px-1">
              <span className="font-semibold text-stone-800">
                แผนผังพิกัดบริการหมู่บ้านบ้านทุ่งล้อม ม.9 (คลิกจุดใดก็ได้เพื่อย้ายพิกัดปักหมุดใหม่)
              </span>
              <span className="font-mono text-[11px]">
                จุดใหม่: {lat.toFixed(4)}, {lng.toFixed(4)}
              </span>
            </div>

            <svg
              viewBox="0 0 520 280"
              onClick={handleMapClick}
              className="w-full h-64 rounded-md border border-stone-300 bg-[#e8ece3] cursor-crosshair select-none"
            >
              {/* Subtle Village Grid & Irrigation Canal */}
              <defs>
                <pattern id="villageGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#d5dccb" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="520" height="280" fill="url(#villageGrid)" />
              <path
                d="M 0 185 Q 160 155, 310 190 T 520 150"
                fill="none"
                stroke="#93c5fd"
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path
                d="M 110 0 L 145 280"
                fill="none"
                stroke="#d6d3c9"
                strokeWidth="5"
                strokeDasharray="6 4"
              />
              <text x="16" y="266" fontSize="11" fill="#4a554c" fontWeight="600">
                คลองชลประทานบ้านทุ่งล้อม ม.9
              </text>

              {/* Approved Service Pins */}
              {approvedPins.map((pin) => {
                const pos = projectToSvg(pin.lat, pin.lng);
                const meta = PIN_CATEGORY_META[pin.category];
                const isSelected = selectedPin?.id === pin.id;
                return (
                  <g
                    key={pin.id}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedPinId(pin.id);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isSelected ? 14 : 10}
                      fill={meta.color}
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 4}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#ffffff"
                      fontWeight="700"
                    >
                      {pin.category === 'MILL' ? 'ส' : pin.category === 'TRACTOR' ? 'ถ' : pin.category === 'SUCTION' ? 'ด' : 'บ'}
                    </text>
                    <text
                      x={pos.x}
                      y={pos.y - 16}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#1c241e"
                      fontWeight="700"
                    >
                      {pin.name.slice(0, 18)}
                    </text>
                  </g>
                );
              })}

              {/* Draft Pin Marker */}
              <g>
                <circle
                  cx={draftPos.x}
                  cy={draftPos.y}
                  r="8"
                  fill="#dc2626"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <text
                  x={draftPos.x + 12}
                  y={draftPos.y + 4}
                  fontSize="10"
                  fill="#991b1b"
                  fontWeight="700"
                >
                  จุดปักหมุดใหม่
                </text>
              </g>
            </svg>
          </div>

          {/* Selected Pin Detail Card */}
          {selectedPin && (
            <div className="rounded-lg border border-stone-200 bg-white p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-100">
                <div className="flex items-center space-x-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-md border font-bold ${PIN_CATEGORY_META[selectedPin.category].badgeBg} ${PIN_CATEGORY_META[selectedPin.category].badgeText} ${PIN_CATEGORY_META[selectedPin.category].badgeBorder}`}
                  >
                    {selectedPin.categoryLabel}
                  </span>
                  <h3 className="font-bold text-sm text-stone-900">{selectedPin.name}</h3>
                </div>
                <span className="font-mono text-[11px] text-stone-500">
                  {selectedPin.lat.toFixed(4)}, {selectedPin.lng.toFixed(4)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                {selectedPin.photoUrl ? (
                  <div className="sm:col-span-4">
                    <img
                      src={selectedPin.photoUrl}
                      alt={selectedPin.name}
                      className="w-full h-28 object-cover rounded-lg border border-stone-200"
                    />
                  </div>
                ) : (
                  <div className="sm:col-span-4 h-28 rounded-lg border border-dashed border-stone-300 bg-stone-50 flex flex-col items-center justify-center text-stone-400">
                    <ImageIcon className="w-5 h-5 mb-1" />
                    <span>ไม่มีรูปภาพแนบ</span>
                  </div>
                )}

                <div className="sm:col-span-8 space-y-2">
                  <div className="px-3 py-2 rounded-md bg-amber-50 border border-amber-200 flex items-center justify-between">
                    <span className="font-semibold text-amber-900">อัตราค่าบริการ / ราคารับซื้อ:</span>
                    <strong className="text-amber-950">{selectedPin.priceRate}</strong>
                  </div>
                  <p className="text-stone-700 leading-relaxed">{selectedPin.description}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-stone-600 pt-1">
                    <span>ผู้ให้บริการ: <strong>{selectedPin.ownerName}</strong></span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                      <Phone className="w-3.5 h-3.5" />
                      {selectedPin.phone}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right 5 cols: Add New Village Service Pin Form */}
        <form
          onSubmit={handleSubmitNewPin}
          className="lg:col-span-5 rounded-lg border border-stone-200 bg-stone-50 p-4 space-y-3 text-xs"
        >
          <div className="pb-2 border-b border-stone-200">
            <h3 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-800" />
              <span>ปักหมุดโรงสีข้าวหรือบริการชุมชนใหม่</span>
            </h3>
            <p className="text-[11px] text-stone-500 mt-0.5">
              ระบุประเภท อัตราค่าบริการ พร้อมแนบรูปภาพประกอบเพื่อเผยแพร่ในพื้นที่ใกล้เคียง
            </p>
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1">ประเภทหมุดบริการ:</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PinCategory)}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white font-semibold"
            >
              <option value="TRACTOR">รถไถรับจ้าง (แสดงอัตราค่าบริการ/ชั่วโมง)</option>
              <option value="SUCTION">รถดูดข้าวเปลือก (แสดงอัตราค่าบริการ/ชั่วโมง)</option>
              <option value="MILL">โรงสีข้าวแต่ละแห่ง (แสดงราคารับซื้อ/ตัน)</option>
              <option value="OTHER">บริการชุมชนอื่นๆ (รถเกี่ยว/โดรน/ลานตาก)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1">ชื่อโรงสีข้าว หรือ ชื่อบริการชุมชน:</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น รถไถคูโบต้า ลุงสม ม.9 / โรงสีบ้านทุ่ง"
              className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">อัตราค่าบริการ / ราคารับซื้อ:</label>
              <input
                type="text"
                required
                value={priceRate}
                onChange={(e) => setPriceRate(e.target.value)}
                placeholder="เช่น 500 บาท / ชั่วโมง"
                className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-amber-50/50 font-bold text-amber-950"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">เบอร์โทรศัพท์ติดต่อ:</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] text-stone-500">เลือกอัตราด่วน:</span>
            {QUICK_RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPriceRate(rate)}
                className="px-2 py-0.5 rounded-md border border-stone-300 bg-white hover:bg-stone-100 text-[11px] font-semibold text-stone-700"
              >
                {rate}
              </button>
            ))}
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1">ชื่อเจ้าของ / ผู้ให้บริการ:</label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={currentSession.name}
              className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1">แนบรูปภาพประกอบ (รถไถ / รถดูดข้าว / โรงสี):</label>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="w-full text-[11px] text-stone-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:font-semibold file:bg-emerald-50 file:text-emerald-900 border border-stone-300 rounded-lg p-1 bg-white"
            />
            {photoUrl && (
              <img
                src={photoUrl}
                alt="ตัวอย่างรูปบริการ"
                className="mt-2 w-full h-24 object-cover rounded-md border border-stone-200"
              />
            )}
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1">รายละเอียดและขอบเขตบริการ:</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ระบุขอบเขตพื้นที่ให้บริการในพื้นที่ใกล้เคียง ม.9 และเงื่อนไขค่าบริการ..."
              className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-lg bg-[#1b5e20] hover:bg-[#144918] text-white font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            <span>{canApprove ? 'บันทึกปักหมุดลงแผนที่หมู่บ้าน' : 'ส่งคำขอปักหมุด (รออนุมัติ)'}</span>
          </button>
        </form>
      </div>

      {/* Directory Grid of Approved Village Service Pins */}
      <div className="pt-2 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <h3 className="font-bold text-stone-900">
            ทะเบียนหมุดบริการหมู่บ้านที่เผยแพร่แล้ว ({approvedPins.length} รายการ)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {approvedPins.map((pin) => {
            const meta = PIN_CATEGORY_META[pin.category];
            const isSelected = selectedPin?.id === pin.id;
            return (
              <div
                key={pin.id}
                onClick={() => setSelectedPinId(pin.id)}
                className={`rounded-lg border p-3.5 cursor-pointer transition space-y-2 ${
                  isSelected
                    ? 'border-[#1b5e20] ring-1 ring-[#1b5e20] bg-emerald-50/20'
                    : 'border-stone-200 bg-white hover:border-stone-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                  >
                    {pin.categoryLabel}
                  </span>
                  {canApprove && (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        handleDeletePin(pin.id);
                      }}
                      title="ลบหมุดบริการ"
                      className="text-stone-400 hover:text-rose-600 p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="font-bold text-stone-900 line-clamp-1">{pin.name}</div>
                <div className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 font-bold text-amber-900">
                  {pin.priceRate}
                </div>
                <p className="text-stone-600 line-clamp-2 text-[11px]">{pin.description}</p>
                <div className="pt-1 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-500">
                  <span>โทร. {pin.phone}</span>
                  <span className="font-semibold text-emerald-800">ดูพิกัด →</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
