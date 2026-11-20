'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  MapPin,
  Printer,
  ShieldCheck,
  Sprout,
  UserCheck,
} from 'lucide-react';
import {
  ActorSession,
  FarmPlot,
  FarmingActivityLog,
  HistoryVisibilityMode,
  INITIAL_SERVICE_PINS,
  canManagePlot,
  canViewActivityLog,
} from '@/types/thunglom';

export interface SaleCertificatePanelProps {
  currentSession: ActorSession;
  plots: FarmPlot[];
  activityLogs: FarmingActivityLog[];
  initialPlotId?: string;
  onNotify: (msg: string) => void;
}

interface RiceMillOption {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  priceRate: string;
  locationNote: string;
}

interface RiceVarietyMeta {
  name: string;
  priceToday: number;
  priceTomorrow: number;
  moistureStd: string;
}

const RICE_VARIETY_META: Record<string, RiceVarietyMeta> = {
  KDML105: {
    name: 'ข้าวขาวดอกมะลิ 105',
    priceToday: 15200,
    priceTomorrow: 15450,
    moistureStd: 'ความชื้นไม่เกิน 15%',
  },
  RD43: {
    name: 'ข้าว กข43 (เมล็ดพันธุ์/ข้าวเปลือก)',
    priceToday: 11800,
    priceTomorrow: 12000,
    moistureStd: 'ความชื้นไม่เกิน 15%',
  },
  RD6: {
    name: 'ข้าวเหนียว กข6',
    priceToday: 13400,
    priceTomorrow: 13600,
    moistureStd: 'ความชื้นไม่เกิน 15%',
  },
  RD79: {
    name: 'ข้าว กข79 (ชัยนาท 62)',
    priceToday: 11400,
    priceTomorrow: 11550,
    moistureStd: 'ความชื้นไม่เกิน 15%',
  },
  RICEBERRY: {
    name: 'ข้าวไรซ์เบอร์รี่อินทรีย์',
    priceToday: 18500,
    priceTomorrow: 18800,
    moistureStd: 'ความชื้นไม่เกิน 14%',
  },
};

const RICE_MILL_OPTIONS: RiceMillOption[] = [
  ...INITIAL_SERVICE_PINS.filter((pin) => pin.category === 'MILL').map((pin) => ({
    id: pin.id,
    name: pin.name,
    ownerName: pin.ownerName,
    phone: pin.phone,
    priceRate: pin.priceRate,
    locationNote: 'พื้นที่บ้านทุ่งล้อม ม.9 (โรงสีเครือข่ายสหกรณ์)',
  })),
  {
    id: 'mill-huai-khao-kam',
    name: 'โรงสีข้าวชุมชนตำบลห้วยข้าวก่ำ (สาขาตลาดกลาง)',
    ownerName: 'สหกรณ์การเกษตรตำบลห้วยข้าวก่ำ',
    phone: '054-459-112',
    priceRate: 'รับซื้อตามเกณฑ์ความชื้น 15% (+200 บาท/ตัน เมื่อมีใบรับรองกลุ่ม)',
    locationNote: 'โรงสีข้าวในพื้นที่ใกล้เคียง (ห่างจาก ม.9 ประมาณ 3.2 กม.)',
  },
  {
    id: 'mill-jun-agri',
    name: 'โรงสีข้าวรุ่งเรืองการเกษตร อำเภอจุน',
    ownerName: 'ห้างหุ้นส่วนจำกัด รุ่งเรืองการเกษตร',
    phone: '054-459-348',
    priceRate: 'รับซื้อข้าวเปลือกหอมมะลิและ กข6 ราคาประกันกลุ่มเมล็ดพันธุ์',
    locationNote: 'โรงสีข้าวในพื้นที่ใกล้เคียง (อำเภอจุน จังหวัดพะเยา)',
  },
];

const VISIBILITY_LABEL: Record<HistoryVisibilityMode, string> = {
  PUBLIC_ALL: 'เปิดเผยประวัติการทำนาทั้งหมด',
  SELECTIVE: 'เปิดเผยเฉพาะรายการที่เจ้าของแปลงอนุญาต',
  PRIVATE_ALL: 'ตั้งค่าเป็นส่วนตัวทั้งหมด (เฉพาะเจ้าของแปลงและแอดมิน)',
};

function formatThaiIssueDate(date: Date): string {
  const thaiMonths = [
    'มกราคม',
    'กุมภาพันธ์',
    'มีนาคม',
    'เมษายน',
    'พฤษภาคม',
    'มิถุนายน',
    'กรกฎาคม',
    'สิงหาคม',
    'กันยายน',
    'ตุลาคม',
    'พฤศจิกายน',
    'ธันวาคม',
  ];
  const day = date.getDate();
  const month = thaiMonths[date.getMonth()] ?? '';
  const buddhistYear = date.getFullYear() + 543;
  return `${day} ${month} พ.ศ. ${buddhistYear}`;
}

function formatThaiLogDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const shortMonths = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  if (Number.isNaN(year) || Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) {
    return isoDate;
  }
  const beYear = year < 2400 ? year + 543 : year;
  return `${day} ${shortMonths[monthIdx]} ${beYear}`;
}

function buildReferenceCode(plot: FarmPlot): string {
  const memberSegment = plot.memberId.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'M000';
  const plotSegment = plot.id.replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase() || '0001';
  return `TL-M9-${memberSegment}-${plotSegment}-2569`;
}

export default function SaleCertificatePanel({
  currentSession,
  plots,
  activityLogs,
  initialPlotId,
  onNotify,
}: SaleCertificatePanelProps) {
  const [selectedPlotId, setSelectedPlotId] = useState<string>(
    () => initialPlotId ?? plots[0]?.id ?? ''
  );
  const [selectedMillId, setSelectedMillId] = useState<string>(RICE_MILL_OPTIONS[0]?.id ?? '');

  useEffect(() => {
    if (initialPlotId && plots.some((p) => p.id === initialPlotId)) {
      setSelectedPlotId(initialPlotId);
    }
  }, [initialPlotId, plots]);

  useEffect(() => {
    if (plots.length > 0 && !plots.some((p) => p.id === selectedPlotId)) {
      setSelectedPlotId(plots[0].id);
    }
  }, [plots, selectedPlotId]);

  const selectedPlot = useMemo<FarmPlot | null>(
    () => plots.find((p) => p.id === selectedPlotId) ?? plots[0] ?? null,
    [plots, selectedPlotId]
  );

  const selectedMill = useMemo<RiceMillOption>(
    () => RICE_MILL_OPTIONS.find((m) => m.id === selectedMillId) ?? RICE_MILL_OPTIONS[0],
    [selectedMillId]
  );

  const isOwnerOrAdmin = useMemo(
    () => (selectedPlot ? canManagePlot(currentSession, selectedPlot) : false),
    [currentSession, selectedPlot]
  );

  const allPlotLogs = useMemo(() => {
    if (!selectedPlot) return [];
    return activityLogs
      .filter((log) => log.plotId === selectedPlot.id)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [activityLogs, selectedPlot]);

  const visibleLogs = useMemo(() => {
    if (!selectedPlot) return [];
    return allPlotLogs.filter((log) => canViewActivityLog(currentSession, selectedPlot, log));
  }, [allPlotLogs, currentSession, selectedPlot]);

  const hiddenLogsCount = Math.max(0, allPlotLogs.length - visibleLogs.length);
  const visibilityMode: HistoryVisibilityMode = selectedPlot?.historyVisibility ?? 'PUBLIC_ALL';

  const riceMeta = useMemo<RiceVarietyMeta>(() => {
    if (!selectedPlot) {
      return RICE_VARIETY_META.KDML105;
    }
    return (
      RICE_VARIETY_META[selectedPlot.riceVariety] ?? {
        name: selectedPlot.riceVariety,
        priceToday: 12000,
        priceTomorrow: 12200,
        moistureStd: 'ความชื้นไม่เกิน 15%',
      }
    );
  }, [selectedPlot]);

  const issueDateThai = useMemo(() => formatThaiIssueDate(new Date()), []);

  const handlePrintCertificate = () => {
    if (!selectedPlot) {
      onNotify('ไม่พบข้อมูลแปลงเพาะปลูกสำหรับจัดพิมพ์ใบรับรอง');
      return;
    }
    onNotify(
      `กำลังเตรียมเอกสารใบรับรองประวัติการเพาะปลูกข้าว (${buildReferenceCode(selectedPlot)}) สำหรับพิมพ์หรือบันทึกเป็นไฟล์ PDF`
    );
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  if (!selectedPlot) {
    return (
      <section className="rounded-xl border border-stone-200 bg-white p-8 text-center shadow-sm">
        <FileCheck2 className="mx-auto mb-3 h-10 w-10 text-stone-400" />
        <h2 className="font-heading text-base font-bold text-stone-900">
          ยังไม่มีข้อมูลแปลงเพาะปลูกในระบบ
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          กรุณาเพิ่มข้อมูลแปลงเพาะปลูกของสมาชิกก่อนออกใบรับรองประวัติการเพาะปลูกข้าว
        </p>
      </section>
    );
  }

  const refCode = buildReferenceCode(selectedPlot);
  const logsWithPhotos = visibleLogs.filter((log) => Boolean(log.photoUrl));

  return (
    <div className="space-y-5">
      {/* Print-specific A4 rules */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>

      {/* Control Bar (Hidden on print) */}
      <section className="print:hidden rounded-xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 border-b border-stone-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              <FileCheck2 className="h-3.5 w-3.5" />
              ระบบออกเอกสารรับรองคุณภาพและประวัติการเพาะปลูก
            </span>
            <h2 className="font-heading mt-0.5 text-lg font-bold text-stone-900 sm:text-xl">
              ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              เชื่อมโยงข้อมูลพื้นที่เพาะปลูกรายแปลงและบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูกแบบเรียลไทม์เพื่อยื่นแสดงต่อโรงสีข้าวแต่ละแห่ง
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrintCertificate}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2"
          >
            <Printer className="h-4 w-4" />
            <span>พิมพ์ใบรับรอง / บันทึก PDF</span>
          </button>
        </div>

        {/* Selectors */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="sale-cert-plot-select"
              className="mb-1.5 block text-xs font-bold text-stone-700"
            >
              1. เลือกชื่อสมาชิกและแปลงเพาะปลูกของผู้จำหน่ายผลผลิต
            </label>
            <select
              id="sale-cert-plot-select"
              value={selectedPlot.id}
              onChange={(e) => {
                setSelectedPlotId(e.target.value);
                const next = plots.find((p) => p.id === e.target.value);
                if (next) {
                  onNotify(`แสดงใบรับรองประวัติการเพาะปลูกของ ${next.ownerName} (${next.name})`);
                }
              }}
              className="w-full rounded-lg border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-xs font-semibold text-stone-900 transition focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-700"
            >
              {plots.map((plot) => {
                const ownTag = canManagePlot(currentSession, plot) ? '[แปลงของท่าน]' : '[ตรวจสอบได้]';
                const vName = RICE_VARIETY_META[plot.riceVariety]?.name ?? plot.riceVariety;
                return (
                  <option key={plot.id} value={plot.id}>
                    {ownTag} {plot.ownerName} — {plot.name} ({plot.rai} ไร่ {plot.ngan} งาน {plot.wah}{' '}
                    ตร.ว. • {vName})
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label
              htmlFor="sale-cert-mill-select"
              className="mb-1.5 block text-xs font-bold text-stone-700"
            >
              2. เลือกโรงสีข้าวที่จะนำใบรับรองไปแสดง
            </label>
            <select
              id="sale-cert-mill-select"
              value={selectedMill.id}
              onChange={(e) => {
                setSelectedMillId(e.target.value);
                const nextMill = RICE_MILL_OPTIONS.find((m) => m.id === e.target.value);
                if (nextMill) {
                  onNotify(`กำหนดโรงสีปลายทางเป็น ${nextMill.name}`);
                }
              }}
              className="w-full rounded-lg border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-xs font-semibold text-stone-900 transition focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-700"
            >
              {RICE_MILL_OPTIONS.map((mill) => (
                <option key={mill.id} value={mill.id}>
                  {mill.name} ({mill.priceRate})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Ownership & Privacy Status Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
            isOwnerOrAdmin
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
              : 'border-amber-200 bg-amber-50/70 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-2">
            {isOwnerOrAdmin ? (
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-800" />
            ) : (
              <Lock className="h-4 w-4 shrink-0 text-amber-700" />
            )}
            <span>
              {isOwnerOrAdmin ? (
                <>
                  <strong>สิทธิ์การเข้าถึง ({currentSession.roleLabel}):</strong>{' '}
                  ท่านสามารถตรวจสอบบันทึกกิจกรรมการทำนาของแปลงนี้ได้ครบทุกรายการ ({allPlotLogs.length}{' '}
                  รายการ) • โหมดความเป็นส่วนตัวปัจจุบัน: <strong>{VISIBILITY_LABEL[visibilityMode]}</strong>
                </>
              ) : (
                <>
                  <strong>มุมมองผู้ตรวจสอบภายนอก ({currentSession.name}):</strong>{' '}
                  {hiddenLogsCount > 0
                    ? `เจ้าของแปลงตั้งค่าความเป็นส่วนตัว (${VISIBILITY_LABEL[visibilityMode]}) จึงแสดงเฉพาะรายการที่เปิดเผย ${visibleLogs.length} จาก ${allPlotLogs.length} รายการ (ซ่อนบันทึกส่วนตัว ${hiddenLogsCount} รายการ)`
                    : `แสดงข้อมูลบันทึกกิจกรรมการทำนาที่เจ้าของแปลงเปิดเผยจำนวน ${visibleLogs.length} รายการ`}
                </>
              )}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700">
            {visibilityMode === 'PRIVATE_ALL' ? (
              <EyeOff className="h-3.5 w-3.5 text-rose-700" />
            ) : (
              <Eye className="h-3.5 w-3.5 text-emerald-700" />
            )}
            <span>
              แสดงผล {visibleLogs.length}/{allPlotLogs.length} รายการ
            </span>
          </span>
        </div>
      </section>

      {/* Printable Official A4 Certificate */}
      <article
        id="printableCertificateArea"
        className="mx-auto rounded-xl border-2 border-emerald-900 bg-white p-6 shadow-sm sm:p-10 print:rounded-none print:border print:border-stone-800 print:p-6 print:shadow-none"
      >
        <div className="space-y-6">
          {/* Official Header */}
          <header className="flex flex-col justify-between gap-4 border-b-2 border-emerald-900/20 pb-5 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-900 font-heading text-base font-bold text-white print:border print:border-emerald-900">
                ม.9
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต
                </p>
                <h1 className="font-heading mt-0.5 text-xl font-bold text-stone-900 sm:text-2xl">
                  กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
                </h1>
                <p className="mt-0.5 text-xs text-stone-600">
                  ตำบลห้วยข้าวก่ำ อำเภอจุน จังหวัดพะเยา • รับรองโดย ประธานกลุ่ม (นายอานุก) และ
                  รองประธานกลุ่ม (นายวัชรา เดชอุปการ)
                </p>
              </div>
            </div>

            <div className="shrink-0 space-y-1 rounded-lg border border-stone-200 bg-stone-50 p-3 text-left sm:text-right">
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-800 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>ผ่านการตรวจสอบประวัติการเพาะปลูก</span>
              </span>
              <div className="font-mono text-xs font-bold text-stone-900">
                รหัสอ้างอิงเอกสาร: {refCode}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-stone-500 sm:justify-end">
                <Calendar className="h-3 w-3" />
                <span>วันที่ออกใบรับรอง: {issueDateThai}</span>
              </div>
            </div>
          </header>

          {/* Producer, Plot Area, Variety & Destination Mill Grid */}
          <section className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
                <UserCheck className="h-3.5 w-3.5 text-emerald-800" />
                <span>ข้อมูลเจ้าของผลผลิต</span>
              </div>
              <p className="font-heading mt-1 text-sm font-bold text-stone-900">
                {selectedPlot.ownerName}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-emerald-800">
                {selectedPlot.ownerRole}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                รหัสสมาชิก: {selectedPlot.memberId} • รหัสแปลง: {selectedPlot.id}
              </p>
            </div>

            <div className="rounded-lg border border-stone-200 bg-stone-50 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
                <MapPin className="h-3.5 w-3.5 text-emerald-800" />
                <span>ขนาดพื้นที่เพาะปลูก</span>
              </div>
              <p className="font-heading mt-1 text-base font-bold text-emerald-900">
                {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตารางวา
              </p>
              <p className="mt-0.5 text-[11px] text-stone-600">
                ({selectedPlot.decimalRai.toFixed(2)} ไร่) • {selectedPlot.name}
              </p>
              {selectedPlot.lockFrameOnManualSize && (
                <div className="mt-1.5 rounded border border-emerald-200 bg-emerald-50/80 px-2 py-1 text-[10px] text-emerald-900">
                  <span className="font-bold">หมายเหตุโฉนด (ล็อกกรอบหมุด): </span>
                  <span>
                    {selectedPlot.manualSizeNote?.trim() ||
                      'อ้างอิงเนื้อที่ตามเอกสารสิทธิ์โฉนดที่ดินโดยคงพิกัดกรอบหมุดแผนที่เดิม'}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-stone-200 bg-stone-50 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
                <Sprout className="h-3.5 w-3.5 text-emerald-800" />
                <span>พันธุ์ข้าวที่เพาะปลูก</span>
              </div>
              <p className="font-heading mt-1 text-sm font-bold text-stone-900">{riceMeta.name}</p>
              <p className="mt-0.5 text-[11px] font-semibold text-amber-800">
                ราคาอ้างอิงวันนี้: {riceMeta.priceToday.toLocaleString()} บาท/ตัน
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                เกณฑ์มาตรฐาน: {riceMeta.moistureStd}
              </p>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
                <Building2 className="h-3.5 w-3.5 text-amber-800" />
                <span>โรงสีข้าวปลายทาง</span>
              </div>
              <p className="font-heading mt-1 text-sm font-bold text-stone-900">
                {selectedMill.name}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-emerald-900">
                {selectedMill.priceRate}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-600">
                โทร. {selectedMill.phone} • {selectedMill.locationNote}
              </p>
            </div>
          </section>

          {/* Activity Logs Table */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading flex items-center gap-2 text-sm font-bold text-stone-900 sm:text-base">
                <ClipboardList className="h-4 w-4 text-emerald-800" />
                <span>1. ประวัติกิจกรรมการทำนาตามระยะการเพาะปลูก</span>
              </h2>
              <span className="text-xs font-bold text-emerald-800">
                แสดงข้อมูล {visibleLogs.length} รายการ
                {hiddenLogsCount > 0 && !isOwnerOrAdmin
                  ? ` (ซ่อนบันทึกส่วนตัว ${hiddenLogsCount} รายการ)`
                  : ''}
              </span>
            </div>

            {visibleLogs.length === 0 ? (
              <div className="rounded-lg border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-xs text-stone-600">
                {hiddenLogsCount > 0 && !isOwnerOrAdmin ? (
                  <div className="space-y-1">
                    <Lock className="mx-auto h-5 w-5 text-amber-700" />
                    <p className="font-bold text-stone-800">
                      เจ้าของแปลงตั้งค่าปิดซ่อนรายละเอียดบันทึกกิจกรรมการทำนาไว้เป็นส่วนตัว
                    </p>
                    <p>
                      สามารถตรวจสอบข้อมูลได้เฉพาะเจ้าของแปลง ({selectedPlot.ownerName}) และแอดมินระบบ
                      ทั้งนี้แปลงดังกล่าวขึ้นทะเบียนในระบบกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 เรียบร้อยแล้ว
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <ClipboardList className="mx-auto h-5 w-5 text-stone-400" />
                    <p className="font-bold text-stone-800">
                      ยังไม่มีรายการบันทึกกิจกรรมการทำนาสำหรับแปลงนี้
                    </p>
                    <p>
                      เมื่อเจ้าของแปลงเพิ่มบันทึกกิจกรรมการทำนาในระบบ ข้อมูลจะปรากฏในตารางใบรับรองนี้โดยอัตโนมัติ
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-stone-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-100 text-[11px] font-bold text-stone-700">
                      <th className="px-3.5 py-2.5">ลำดับ / ระยะการเพาะปลูก</th>
                      <th className="px-3.5 py-2.5">รายละเอียดการปฏิบัติงานในแปลงนา</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5">วันที่บันทึก</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5">ผู้บันทึก</th>
                      <th className="whitespace-nowrap px-3.5 py-2.5 text-right">สถานะการตรวจสอบ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {visibleLogs.map((log, index) => (
                      <tr key={log.id} className="break-inside-avoid align-top">
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-stone-800">
                          <div>
                            {index + 1}. {log.stage}
                          </div>
                          {isOwnerOrAdmin && (
                            <span
                              className={`mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold print:hidden ${
                                visibilityMode === 'PRIVATE_ALL' ||
                                (visibilityMode === 'SELECTIVE' && !log.isPublic)
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-emerald-50 text-emerald-800'
                              }`}
                            >
                              {visibilityMode === 'PRIVATE_ALL' ||
                              (visibilityMode === 'SELECTIVE' && !log.isPublic)
                                ? 'ส่วนตัว (ซ่อนจากผู้อื่น)'
                                : 'เปิดเผยสาธารณะ'}
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-bold text-stone-900">{log.title}</div>
                          {log.note && (
                            <div className="mt-0.5 text-[11px] leading-relaxed text-stone-600">
                              {log.note}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-stone-600">
                          {formatThaiLogDate(log.date)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-stone-700">
                          {log.by}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              log.done
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {log.done ? 'ดำเนินการแล้ว' : 'อยู่ระหว่างดำเนินการ'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Evidence Photos (if any attached to visible logs) */}
            {logsWithPhotos.length > 0 && (
              <div className="pt-2 space-y-2 break-inside-avoid">
                <p className="text-xs font-bold text-stone-800">
                  ภาพถ่ายหลักฐานการเพาะปลูกตามระยะการปฏิบัติงาน:
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {logsWithPhotos.slice(0, 4).map((item) => (
                    <figure
                      key={item.id}
                      className="overflow-hidden rounded-lg border border-stone-200 bg-stone-50"
                    >
                      <img
                        src={item.photoUrl}
                        alt={item.title}
                        className="h-24 w-full border-b border-stone-200 object-cover"
                      />
                      <figcaption className="p-2 text-[10px]">
                        <div className="truncate font-bold text-emerald-900">{item.stage}</div>
                        <div className="truncate text-stone-600">{item.title}</div>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Quality Verification Summary */}
          <section className="break-inside-avoid rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-sm font-bold text-emerald-950">
                2. คำรับรองมาตรฐานแปลงเพาะปลูกและการตรวจสอบย้อนกลับ
              </h2>
              <span className="rounded-md bg-emerald-800 px-2.5 py-0.5 text-[11px] font-bold text-white">
                ขึ้นทะเบียนกลุ่มเมล็ดพันธุ์ข้าว ม.9
              </span>
            </div>
            <p className="mt-1.5 leading-relaxed text-stone-700">
              คณะกรรมการกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 ขอรับรองว่าผลผลิตข้าวพันธุ์{' '}
              <strong>{riceMeta.name}</strong> จากแปลง <strong>{selectedPlot.name}</strong>{' '}
              เนื้อที่ <strong>{selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตารางวา</strong>{' '}
              ของ <strong>{selectedPlot.ownerName}</strong> ได้ผ่านการขึ้นทะเบียนแปลงเพาะปลูกและบันทึกประวัติการปฏิบัติงานตามเกณฑ์มาตรฐานกลุ่ม
              สามารถนำไปแสดงประกอบการจำหน่ายผลผลิตต่อ <strong>{selectedMill.name}</strong> ได้อย่างถูกต้อง
            </p>
          </section>

          {/* Official 3-Party Signature Block */}
          <section className="break-inside-avoid grid grid-cols-1 gap-4 border-t-2 border-stone-200 pt-6 text-center text-xs sm:grid-cols-3">
            <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-4">
              <span className="block text-[11px] font-semibold text-stone-500">
                ผู้รับรองข้อมูล (ประธานกลุ่ม)
              </span>
              <div className="border-b border-dashed border-stone-300 py-2 font-heading text-sm font-bold text-emerald-900">
                ลงชื่อ: นายอานุก
              </div>
              <strong className="block text-stone-900">(นายอานุก)</strong>
              <span className="block text-[11px] text-stone-500">
                ประธานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
              </span>
            </div>

            <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-4">
              <span className="block text-[11px] font-semibold text-stone-500">
                ผู้ตรวจสอบแปลง (รองประธานกลุ่ม)
              </span>
              <div className="border-b border-dashed border-stone-300 py-2 font-heading text-sm font-bold text-emerald-900">
                ลงชื่อ: นายวัชรา เดชอุปการ
              </div>
              <strong className="block text-stone-900">(นายวัชรา เดชอุปการ)</strong>
              <span className="block text-[11px] text-stone-500">
                รองประธานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
              </span>
            </div>

            <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-4">
              <span className="block text-[11px] font-semibold text-stone-500">
                ผู้จำหน่ายผลผลิต (เจ้าของผลผลิต)
              </span>
              <div className="border-b border-dashed border-stone-300 py-2 font-heading text-sm font-bold text-stone-800">
                ลงชื่อ: {selectedPlot.ownerName}
              </div>
              <strong className="block text-stone-900">({selectedPlot.ownerName})</strong>
              <span className="block text-[11px] text-stone-500">
                {selectedPlot.ownerRole} • พื้นที่ {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน{' '}
                {selectedPlot.wah} ตร.ว.
              </span>
            </div>
          </section>
        </div>
      </article>
    </div>
  );
}
