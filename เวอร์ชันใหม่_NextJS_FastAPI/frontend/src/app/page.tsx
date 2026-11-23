"use client";

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  Eye,
  Info,
  MapPin,
  Move,
  Phone,
  Plus,
  Redo2,
  Ruler,
  Search,
  Trash2,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { useThungLom } from '../context/ThungLomContext';
import {
  MAP_ALERT_VISIBILITY_META,
  PIN_APPROVAL_STATUS_LABEL,
  PIN_CATEGORY_META,
  PinCategory,
  VillageServicePin,
  buildGoogleMapsDirectionsUrl,
  canApproveServicePins,
  canDeleteServicePin,
  canEditServicePin,
  canViewMapIssueAlert,
  canViewServicePin,
  createOwnerAvatarSvg,
  createServicePhotoSvg,
  parseGoogleMapsCoords,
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
    riceVarieties,
    servicePins,
    issueReports,
    setServicePins,
    hasEditPermission,
    handleSelectPlot,
    setStatusBanner,
    undoCount,
    redoCount,
    handleAddVertexPin,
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
    handleToggleLockFrame,
    handleUpdatePlotColor,
    handleApprovePlot,
    handleApproveServicePin,
    handleUpdateServicePin,
    handleDeleteServicePin,
    handleSubmitIssueReport,
  } = useThungLom();

  // โหมดการทำงานของแผนที่: วัดพื้นที่แปลงนา (ค่าเริ่มต้น) vs ปักหมุดบริการ
  const [mapMode, setMapMode] = useState<UnifiedMapMode>('VIEW');
  const [plotViewMode, setPlotViewMode] = useState<PlotViewMode>('COMMUNITY');
  const [pinCategoryFilter, setPinCategoryFilter] = useState<'ALL' | PinCategory>('ALL');
  const [mapSearchQuery, setMapSearchQuery] = useState<string>('');
  const [myOnlyFilter, setMyOnlyFilter] = useState<boolean>(false);
  const [selectedPinId, setSelectedPinId] = useState<string>(servicePins[0]?.id ?? '');
  const [mobileToolOpen, setMobileToolOpen] = useState<boolean>(false);

  // ฟอร์มปักหมุดบริการใหม่ (Panel A)
  const [newPinCategory, setNewPinCategory] = useState<PinCategory>('TRACTOR');
  const [newPinName, setNewPinName] = useState<string>('');
  const [newPinPriceRate, setNewPinPriceRate] = useState<string>('');
  const [newPinPhone, setNewPinPhone] = useState<string>('');
  const [newPinOwner, setNewPinOwner] = useState<string>('');
  const [newPinDescription, setNewPinDescription] = useState<string>('');
  const [newPinLat, setNewPinLat] = useState<number>(18.2288);
  const [newPinLng, setNewPinLng] = useState<number>(100.2433);
  const [newPinPhotoUrl, setNewPinPhotoUrl] = useState<string>('');
  const [googleMapsLinkInput, setGoogleMapsLinkInput] = useState<string>('');
  const [isResolvingMapLink, setIsResolvingMapLink] = useState<boolean>(false);
  const [plotMapLinkInput, setPlotMapLinkInput] = useState<string>('');
  const [isResolvingPlotLink, setIsResolvingPlotLink] = useState<boolean>(false);
  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    nonce: number;
  } | null>(null);

  // กล่องรายงานหมุดบริการ
  const [reportingPin, setReportingPin] = useState<VillageServicePin | null>(null);
  const [pinReportReason, setPinReportReason] = useState<string>('ข้อมูลบริการไม่ตรงความจริง / ติดต่อไม่ได้');
  const [pinReportDetail, setPinReportDetail] = useState<string>('');

  // กล่องยืนยันก่อนลบหมุดบริการ
  const [confirmDeletePin, setConfirmDeletePin] = useState<VillageServicePin | null>(null);

  // กล่องแก้ไขหมุดบริการ (สำหรับผู้สร้างหมุด / ประธาน / รอง / แอดมิน)
  const [editingPin, setEditingPin] = useState<VillageServicePin | null>(null);
  const [editPinName, setEditPinName] = useState<string>('');
  const [editPinPriceRate, setEditPinPriceRate] = useState<string>('');
  const [editPinPhone, setEditPinPhone] = useState<string>('');
  const [editPinOwner, setEditPinOwner] = useState<string>('');
  const [editPinDescription, setEditPinDescription] = useState<string>('');
  const [editPinCategory, setEditPinCategory] = useState<PinCategory>('TRACTOR');
  const [editPinPhotoUrl, setEditPinPhotoUrl] = useState<string>('');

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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetPlotId = params.get('plotId');
    if (!targetPlotId) return;
    const found = plots.find((p) => p.id === targetPlotId);
    if (found) {
      handleSelectPlot(found);
      setMapMode('MEASURE_PLOT');
    }
  }, [plots]);

  const selectedPlotCenter = useMemo(() => {
    const pts = selectedPlot?.points ?? [];
    if (pts.length === 0) return { lat: 18.2256, lng: 100.2416 };
    const lat = pts.reduce((sum, pt) => sum + pt[0], 0) / pts.length;
    const lng = pts.reduce((sum, pt) => sum + pt[1], 0) / pts.length;
    return { lat, lng };
  }, [selectedPlot]);

  const selectedPlotAlerts = useMemo(
    () =>
      issueReports.filter(
        (iss) =>
          iss.plotId === selectedPlot.id &&
          canViewMapIssueAlert(activeActor, iss, selectedPlot)
      ),
    [issueReports, selectedPlot, activeActor]
  );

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
    () =>
      servicePins.filter(
        (p) => p.approvalStatus === 'PENDING' && canViewServicePin(activeActor, p)
      ),
    [servicePins, activeActor]
  );

  const pendingApprovalPlots = useMemo(
    () =>
      plots.filter(
        (p) =>
          p.approvalStatus === 'PENDING' &&
          (canApprovePins ||
            p.memberId === activeActor.memberId ||
            p.userId === activeActor.userId)
      ),
    [plots, canApprovePins, activeActor.memberId, activeActor.userId]
  );

  const actorShortName = activeActor.name.split(' (')[0].trim();

  const filteredMapPlots = useMemo(() => {
    const q = mapSearchQuery.trim().toLowerCase();
    return plots.filter((p) => {
      if (myOnlyFilter && p.memberId !== activeActor.memberId && p.userId !== activeActor.userId) {
        return false;
      }
      if (!q) return true;
      return (
        p.ownerName.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.riceVariety.toLowerCase().includes(q)
      );
    });
  }, [plots, mapSearchQuery, myOnlyFilter, activeActor.memberId, activeActor.userId]);

  const filteredMapPins = useMemo(() => {
    const q = mapSearchQuery.trim().toLowerCase();
    return servicePins.filter((pin) => {
      if (myOnlyFilter) {
        const isCreator =
          (Boolean(activeActor.memberId) && pin.createdByMemberId === activeActor.memberId) ||
          (Boolean(actorShortName) &&
            (pin.createdBy === actorShortName || pin.ownerName === actorShortName));
        if (!isCreator) return false;
      }
      if (!q) return true;
      return (
        pin.ownerName.toLowerCase().includes(q) ||
        (pin.createdBy ?? '').toLowerCase().includes(q) ||
        pin.name.toLowerCase().includes(q) ||
        pin.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [servicePins, mapSearchQuery, myOnlyFilter, activeActor.memberId, actorShortName]);

  const selectedPin = useMemo(
    () => servicePins.find((p) => p.id === selectedPinId) ?? approvedPins[0] ?? null,
    [servicePins, selectedPinId, approvedPins]
  );

  const varietyNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    riceVarieties.forEach((v) => {
      map[v.code.toUpperCase()] = v.nameTh;
    });
    return map;
  }, [riceVarieties]);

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

    setServicePins((prev) => [res.data, ...prev.filter((p) => p.id !== res.data.id)]);
    setSelectedPinId(res.data.id);
    if (res.data.approvalStatus === 'APPROVED') {
      setStatusBanner(`บันทึกปักหมุด "${res.data.name}" ลงบนแผนที่เรียบร้อยแล้ว`);
    } else {
      setStatusBanner(
        `ปักหมุด "${res.data.name}" แล้ว สถานะรอตรวจสอบ — รอสมาชิกกลุ่ม ประธาน หรือรองประธานคนใดคนหนึ่งยืนยัน`
      );
    }

    setNewPinName('');
    setNewPinPriceRate('');
    setNewPinPhone('');
    setNewPinOwner('');
    setNewPinDescription('');
    setNewPinPhotoUrl('');
  };

  const handleResolvePlotMapLink = async () => {
    const raw = plotMapLinkInput.trim();
    if (!raw) return;
    const direct = parseGoogleMapsCoords(raw);
    if (direct) {
      setFlyToTarget({ lat: direct.lat, lng: direct.lng, nonce: Date.now() });
      setStatusBanner(
        `เลื่อนแผนที่ไปยังพิกัดแปลง ${direct.lat.toFixed(5)}, ${direct.lng.toFixed(5)} แล้ว`
      );
      return;
    }
    setIsResolvingPlotLink(true);
    try {
      const resolved = await apiClient.resolveGoogleMapsUrl(raw);
      const rLat = resolved.data?.lat;
      const rLng = resolved.data?.lng;
      if (resolved.ok && typeof rLat === 'number' && typeof rLng === 'number') {
        setFlyToTarget({ lat: rLat, lng: rLng, nonce: Date.now() });
        setStatusBanner(
          `ดึงพิกัดจากลิงก์ Google Maps และเลื่อนแผนที่ไปยัง ${rLat.toFixed(5)}, ${rLng.toFixed(5)} แล้ว`
        );
      } else {
        setStatusBanner('ไม่พบพิกัดในลิงก์นี้ กรุณาลองวางลิงก์ Google Maps แบบเต็มหรือพิมพ์พิกัด lat, lng');
      }
    } finally {
      setIsResolvingPlotLink(false);
    }
  };

  const handleApprovePinDecision = async (pinId: string, status: 'APPROVED' | 'REJECTED') => {
    const ok = await handleApproveServicePin(pinId, status);
    if (!ok) return;
    if (status === 'APPROVED') {
      setSelectedPinId(pinId);
      setStatusBanner('ยืนยันหมุดบริการเรียบร้อยแล้ว สถานะเปลี่ยนเป็น "ยืนยันแล้ว"');
    } else {
      setStatusBanner('บันทึกผลว่าหมุดบริการไม่ผ่านการตรวจสอบแล้ว');
    }
  };

  const handleResolveGoogleMapsInput = async () => {
    const raw = googleMapsLinkInput.trim();
    if (!raw) {
      setStatusBanner('กรุณาวางลิงก์ Google Maps หรือกรอกพิกัดละติจูด, ลองจิจูด');
      return;
    }
    const direct = parseGoogleMapsCoords(raw);
    if (direct) {
      setNewPinLat(direct.lat);
      setNewPinLng(direct.lng);
      setStatusBanner(`ดึงพิกัดจากลิงก์ Google Maps สำเร็จ (${direct.lat}, ${direct.lng})`);
      return;
    }
    setIsResolvingMapLink(true);
    const res = await apiClient.resolveGoogleMapsUrl(raw);
    setIsResolvingMapLink(false);
    if (res.ok && res.data?.ok && res.data.lat != null && res.data.lng != null) {
      setNewPinLat(res.data.lat);
      setNewPinLng(res.data.lng);
      setStatusBanner(`ดึงพิกัดจากลิงก์ Google Maps สำเร็จ (${res.data.lat}, ${res.data.lng})`);
    } else {
      setStatusBanner(
        res.data?.message ||
          'ไม่พบพิกัดในลิงก์นี้ กรุณาวางลิงก์ Google Maps แบบเต็ม หรือพิมพ์พิกัด เช่น 18.2288, 100.2433'
      );
    }
  };

  const handleSubmitPinReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingPin) return;
    const detailText = [
      `รายงานหมุดบริการ: "${reportingPin.name}" (${reportingPin.categoryLabel})`,
      `ผู้ปักหมุด: ${reportingPin.createdBy || reportingPin.ownerName}`,
      `ผู้ให้บริการ: ${reportingPin.ownerName} (โทร ${reportingPin.phone || '-'})`,
      `พิกัดหมุด: ${reportingPin.lat.toFixed(5)}, ${reportingPin.lng.toFixed(5)}`,
      `สาเหตุ: ${pinReportReason}`,
      pinReportDetail.trim() ? `รายละเอียดเพิ่มเติม: ${pinReportDetail.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' • ');

    const ok = await handleSubmitIssueReport({
      plotId: selectedPlot.id,
      targetAudience: 'GROUP_ORG',
      issueType: `รายงานหมุดบริการ (${pinReportReason})`,
      severity: 'ปานกลาง (ต้องรีบดูแล)',
      detail: detailText,
      solution: 'รอสมาชิกกลุ่มตรวจสอบข้อมูลหมุดบริการและพิจารณาแก้ไขหรือลบหมุด',
      photoUrl: reportingPin.photoUrl,
      escalationMode: 'MANUAL',
    });
    if (ok) {
      setReportingPin(null);
      setPinReportDetail('');
      setStatusBanner(`ส่งรายงานตรวจสอบหมุด "${reportingPin.name}" เข้าศูนย์รับแจ้งปัญหาแล้ว`);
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
        {/* คิวตรวจสอบและอนุมัติการแก้ไขขนาด/ข้อมูลแปลงนา */}
        {pendingApprovalPlots.length > 0 && (
          <section className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-heading text-sm text-amber-950">
                แปลงนารอตรวจสอบและอนุมัติการแก้ไข
              </strong>
              <span className="font-semibold text-amber-900">
                {canApprovePins
                  ? 'กรุณาตรวจสอบขนาด/พิกัดแปลงนาและกดอนุมัติ'
                  : 'รอสมาชิกกลุ่ม ประธาน หรือรองประธานอนุมัติ'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {pendingApprovalPlots.map((plot) => (
                <div
                  key={plot.id}
                  className="rounded-lg border border-amber-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-stone-900 truncate">{plot.name}</div>
                    <div className="text-stone-600">
                      เจ้าของ: {plot.ownerName} • {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.
                    </div>
                    {plot.pendingEditReason && (
                      <div className="text-[11px] font-semibold text-amber-800">
                        รายการแก้: {plot.pendingEditReason}
                      </div>
                    )}
                  </div>
                  {canApprovePins && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApprovePlot(plot.id, 'APPROVED')}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>อนุมัติแปลง</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprovePlot(plot.id, 'REJECTED')}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>ไม่อนุมัติ</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* คิวอนุมัติหมุดบริการหมู่บ้าน (แสดงให้ผู้มีสิทธิ์ตรวจสอบและเจ้าของหมุดที่รอตรวจ) */}
        {pendingPins.length > 0 && (
          <section className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-heading text-sm text-amber-950">
                หมุดบริการรอตรวจสอบ
              </strong>
              <span className="font-semibold text-amber-900">
                {canApprovePins
                  ? 'ท่านกดยืนยันได้ทันที — ต้องการผู้ยืนยันเพียง 1 คน'
                  : 'รอสมาชิกกลุ่ม ประธาน หรือรองประธานคนใดคนหนึ่งยืนยัน'}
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
                        <span>ยืนยันหมุด</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprovePinDecision(req.id, 'REJECTED')}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>ไม่ผ่าน</span>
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
                    onClick={() => setMapMode('VIEW')}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 ${
                      mapMode === 'VIEW'
                        ? 'bg-emerald-800 text-white shadow-xs'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>ดูปกติ (แปลง+บริการ)</span>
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

              {/* แถบค้นหาชื่อเจ้าของ / ชื่อแปลงนา / ชื่อหมุดบริการ + ปุ่มหาหมุดของฉัน */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
                  <input
                    type="text"
                    value={mapSearchQuery}
                    onChange={(e) => setMapSearchQuery(e.target.value)}
                    placeholder="กรองด้วยชื่อคน, ชื่อแปลงนา, หรือชื่อหมุดบริการ..."
                    className="w-full rounded-lg border border-stone-300 bg-stone-50 py-2 pl-8 pr-8 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none"
                  />
                  {mapSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setMapSearchQuery('')}
                      aria-label="ล้างคำค้นหาบนแผนที่"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-stone-500 hover:bg-stone-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !myOnlyFilter;
                    setMyOnlyFilter(next);
                    if (next) {
                      const myPin = servicePins.find(
                        (p) =>
                          canViewServicePin(activeActor, p) &&
                          ((Boolean(activeActor.memberId) &&
                            p.createdByMemberId === activeActor.memberId) ||
                            (Boolean(actorShortName) &&
                              (p.createdBy === actorShortName || p.ownerName === actorShortName)))
                      );
                      if (myPin) setSelectedPinId(myPin.id);
                      const myPlot = plots.find(
                        (pl) =>
                          pl.memberId === activeActor.memberId || pl.userId === activeActor.userId
                      );
                      if (myPlot) handleSelectPlot(myPlot);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold whitespace-nowrap transition ${
                    myOnlyFilter
                      ? 'border-emerald-800 bg-emerald-900 text-white'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{myOnlyFilter ? 'กำลังแสดงเฉพาะของฉัน' : 'หาหมุด & แปลงของฉัน'}</span>
                </button>
              </div>

              {/* หาที่แปลงนาโดยวางลิงก์ Google Maps / พิกัด */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={plotMapLinkInput}
                  onChange={(e) => setPlotMapLinkInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleResolvePlotMapLink();
                    }
                  }}
                  placeholder="หาที่แปลงนาจากลิงก์ Google Maps (เช่น https://maps.app.goo.gl/... หรือ 18.226, 100.242)"
                  className="flex-1 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isResolvingPlotLink || !plotMapLinkInput.trim()}
                  onClick={() => void handleResolvePlotMapLink()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{isResolvingPlotLink ? 'กำลังค้นหา...' : 'ไปที่พิกัดแปลง'}</span>
                </button>
              </div>

              {/* แผนที่ดาวเทียมจริงรวมแปลงนา + รูปโปรไฟล์ + หมุดบริการแบบจุดวงๆ */}
              <UnifiedVillageGisMap
                mode={mapMode}
                plotViewMode={plotViewMode}
                pinCategoryFilter={pinCategoryFilter}
                plots={filteredMapPlots}
                selectedPlot={selectedPlot}
                servicePins={filteredMapPins}
                flyToTarget={flyToTarget}
                selectedPinId={selectedPin?.id ?? ''}
                draftPinLat={newPinLat}
                draftPinLng={newPinLng}
                draftPinCategory={newPinCategory}
                canApprovePins={canApprovePins}
                activeActor={activeActor}
                hasEditPermission={hasEditPermission}
                isFrameLocked={lockFrameOnManualSize}
                onSelectPlot={(plot) => {
                  handleSelectPlot(plot);
                }}
                onSelectPin={(id) => setSelectedPinId(id)}
                onApprovePin={(id) => handleApprovePinDecision(id, 'APPROVED')}
                onEditPin={(pin) => {
                  setEditingPin(pin);
                  setEditPinCategory(pin.category);
                  setEditPinName(pin.name);
                  setEditPinPriceRate(pin.priceRate);
                  setEditPinPhone(pin.phone);
                  setEditPinOwner(pin.ownerName);
                  setEditPinDescription(pin.description);
                  setEditPinPhotoUrl(pin.photoUrl ?? '');
                }}
                onMovePin={(pinId, lat, lng) =>
                  void handleUpdateServicePin(pinId, {
                    lat,
                    lng,
                    approvalStatus: 'PENDING',
                    approvedBy: null,
                    approvedAt: null,
                  })
                }
                onDeletePin={(id) => {
                  const target = servicePins.find((p) => p.id === id) ?? null;
                  if (target) setConfirmDeletePin(target);
                }}
                onModeChange={(nextMode) => setMapMode(nextMode)}
                onAddVertexPin={handleAddVertexPin}
                onUndoPin={handleUndoPin}
                onRedoPin={handleRedoPin}
                onRemoveLastPin={handleRemoveLastPin}
                undoCount={undoCount}
                redoCount={redoCount}
                onReportPin={(pin) => {
                  setReportingPin(pin);
                  setPinReportDetail('');
                }}
                onPickDraftPinLatLng={(lat, lng) => {
                  setNewPinLat(lat);
                  setNewPinLng(lng);
                  setStatusBanner(`ตั้งพิกัดจุดวงกลมที่จะปักหมุดใหม่ที่ ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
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
                      <div className="space-y-0.5">
                        <div>
                          ผู้ให้บริการ: <strong className="text-stone-900">{selectedPin.ownerName}</strong>
                        </div>
                        <div>
                          ผู้ปักหมุด: <strong className="text-stone-900">{selectedPin.createdBy || selectedPin.ownerName}</strong>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                        <Phone className="h-3.5 w-3.5" />
                        <span>{selectedPin.phone}</span>
                      </span>
                    </div>
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                        selectedPin.approvalStatus === 'APPROVED'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : selectedPin.approvalStatus === 'PENDING'
                          ? 'border-amber-300 bg-amber-50 text-amber-900'
                          : 'border-rose-200 bg-rose-50 text-rose-900'
                      }`}
                    >
                      <span className="font-bold">
                        สถานะ: {PIN_APPROVAL_STATUS_LABEL[selectedPin.approvalStatus]}
                        {selectedPin.approvalStatus === 'APPROVED' && selectedPin.approvedBy
                          ? ` • ยืนยันโดย ${selectedPin.approvedBy}`
                          : ''}
                      </span>
                      {selectedPin.approvalStatus === 'PENDING' && canApprovePins && (
                        <button
                          type="button"
                          onClick={() => handleApprovePinDecision(selectedPin.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>ยืนยันหมุดนี้</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <a
                        href={`tel:${selectedPin.phone.replace(/[^0-9+]/g, '')}`}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-900"
                      >
                        <Phone className="h-4 w-4" />
                        <span>โทรด่วน {selectedPin.phone}</span>
                      </a>
                      <a
                        href={buildGoogleMapsDirectionsUrl(selectedPin.lat, selectedPin.lng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-blue-800"
                      >
                        <ExternalLink className="h-4 w-4" />
                        <span>นำทาง GPS ไปยังจุดบริการ</span>
                      </a>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setReportingPin(selectedPin);
                          setPinReportDetail('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>รายงานหมุด</span>
                      </button>
                      {canEditServicePin(activeActor, selectedPin) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPin(selectedPin);
                            setEditPinCategory(selectedPin.category);
                            setEditPinName(selectedPin.name);
                            setEditPinPriceRate(selectedPin.priceRate);
                            setEditPinPhone(selectedPin.phone);
                            setEditPinOwner(selectedPin.ownerName);
                            setEditPinDescription(selectedPin.description);
                            setEditPinPhotoUrl(selectedPin.photoUrl ?? '');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>แก้ไขหมุด</span>
                        </button>
                      )}
                      {canDeleteServicePin(activeActor, selectedPin) && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePin(selectedPin)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>ลบหมุดนี้</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* ปุ่มเปิด-พับฟอร์มด้านข้างสำหรับมือถือ (< lg) เพื่อไม่ให้หน้าเว็บยาวเกินไป */}
          <div className="lg:hidden grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMapMode('MEASURE_PLOT');
                setMobileToolOpen((prev) => (mapMode === 'MEASURE_PLOT' ? !prev : true));
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold shadow-2xs transition ${
                mobileToolOpen && mapMode === 'MEASURE_PLOT'
                  ? 'border-emerald-800 bg-emerald-900 text-white'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-950'
              }`}
            >
              <Ruler className="h-4 w-4 shrink-0" />
              <span>
                {mobileToolOpen && mapMode === 'MEASURE_PLOT'
                  ? 'ซ่อนเครื่องมือแปลง'
                  : 'วัดแปลง / แก้ขนาด'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMapMode('PIN_SERVICE');
                setMobileToolOpen((prev) => (mapMode === 'PIN_SERVICE' ? !prev : true));
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold shadow-2xs transition ${
                mobileToolOpen && mapMode === 'PIN_SERVICE'
                  ? 'border-emerald-800 bg-emerald-900 text-white'
                  : 'border-stone-300 bg-white text-stone-900'
              }`}
            >
              <MapPin className="h-4 w-4 shrink-0" />
              <span>
                {mobileToolOpen && mapMode === 'PIN_SERVICE'
                  ? 'ซ่อนฟอร์มปักหมุด'
                  : 'ปักหมุดบริการใหม่'}
              </span>
            </button>
          </div>

          {/* ฝั่งขวา 4 คอลัมน์: ฟอร์มปักหมุด / วัดพื้นที่ + แปลงนาของเราขึ้นบนสุดก่อนรายการแปลงนา */}
          <div className={`lg:col-span-4 space-y-5 ${mobileToolOpen ? 'block' : 'hidden lg:block'}`}>
            {/* PANEL 0 / A / B: หน้าปกติ (ดูแปลง+บริการ) / ปักหมุดบริการ / วัดพื้นที่แปลงนา */}
            {mapMode === 'VIEW' ? (
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-stone-100">
                  <div>
                    <span className="text-[11px] font-bold text-emerald-800 uppercase">
                      หน้าปกติ · ดูแปลงนาและหมุดบริการ
                    </span>
                    <h2 className="font-heading font-bold text-base text-stone-950 mt-0.5">
                      {selectedPlot.name}
                    </h2>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                    ดูข้อมูล
                  </span>
                </div>
                <div className="space-y-1 text-stone-700">
                  <div>
                    เจ้าของแปลง: <strong className="text-stone-900">{selectedPlot.ownerName}</strong>
                  </div>
                  <div>
                    พันธุ์ข้าว:{' '}
                    <strong className="text-emerald-900">
                      {varietyNameMap[selectedPlot.riceVariety.toUpperCase()] ??
                        selectedPlot.riceVariety}
                    </strong>{' '}
                    · {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว.
                  </div>
                  <div className="text-[11px] text-stone-500">
                    พิกัด GPS: {selectedPlotCenter.lat.toFixed(5)}, {selectedPlotCenter.lng.toFixed(5)}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setMapMode('MEASURE_PLOT')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 font-bold text-white hover:bg-emerald-900"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    <span>วัด / แก้ไขแปลง</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode('PIN_SERVICE')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>ปักหมุดบริการ</span>
                  </button>
                </div>
              </div>
            ) : mapMode === 'PIN_SERVICE' ? (
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="pb-3 border-b border-stone-100">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-800 uppercase">
                      ปักหมุดง่ายใน 3 ขั้นตอน
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapMode('VIEW')}
                      className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-stone-50 px-2 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      <X className="h-3 w-3" />
                      <span>ปิดโหมด</span>
                    </button>
                  </div>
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
                                setNewPinLat(18.2286);
                                setNewPinLng(100.2429);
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
                          setNewPinLat(18.2282);
                          setNewPinLng(100.2423);
                          setStatusBanner('วางหมุดที่กลางหมู่บ้านแล้ว ลากหมุดแดงปรับจุดบนแผนที่ได้');
                        }}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                      >
                        วางกลางหมู่บ้าน
                      </button>
                    </div>
                    <div className="text-xs text-emerald-900 font-semibold">
                      คลิกตรงไหนบนแผนที่ก็ได้ หรือลากจุดวงกลมสีแดงบนแผนที่เพื่อเลือกตำแหน่งปักหมุด
                    </div>
                    <div className="space-y-1.5 pt-1 border-t border-emerald-200/80">
                      <label className="block text-[11px] font-bold text-stone-800">
                        หรือวางลิงก์ Google Maps / พิกัด (เช่น https://maps.google.com/...):
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={googleMapsLinkInput}
                          onChange={(e) => setGoogleMapsLinkInput(e.target.value)}
                          placeholder="วางลิงก์ Google Maps หรือ 18.2288, 100.2433"
                          className="min-w-0 flex-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs text-stone-900"
                        />
                        <button
                          type="button"
                          disabled={isResolvingMapLink}
                          onClick={() => void handleResolveGoogleMapsInput()}
                          className="shrink-0 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                        >
                          {isResolvingMapLink ? 'กำลังดึง...' : 'ดึงพิกัด'}
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700">ละติจูด</label>
                        <input
                          type="number"
                          step="0.00001"
                          value={newPinLat}
                          onChange={(e) => setNewPinLat(Number(e.target.value) || 18.2288)}
                          className="mt-0.5 w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-stone-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700">ลองจิจูด</label>
                        <input
                          type="number"
                          step="0.00001"
                          value={newPinLng}
                          onChange={(e) => setNewPinLng(Number(e.target.value) || 100.2433)}
                          className="mt-0.5 w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-stone-900"
                        />
                      </div>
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
                <div className="pb-3 border-b border-stone-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-amber-800 uppercase">
                      เครื่องมือปรับปรุงขอบเขตแปลงนา &amp; ข้อมูลแปลง
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapMode('VIEW')}
                      className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-stone-50 px-2 py-0.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      <X className="h-3 w-3" />
                      <span>ปิดโหมด</span>
                    </button>
                  </div>
                  <h2 className="font-heading font-bold text-base text-stone-900 mt-0.5">
                    {selectedPlot.name}
                  </h2>
                  <div className="text-[11px] text-stone-600 space-y-0.5">
                    <div>
                      เจ้าของแปลง: <strong className="text-stone-900">{selectedPlot.ownerName}</strong>
                    </div>
                    <div>
                      พันธุ์ข้าว: <strong className="text-emerald-900">{varietyNameMap[selectedPlot.riceVariety.toUpperCase()] ?? selectedPlot.riceVariety}</strong> · {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว.
                    </div>
                    <div>
                      พิกัด GPS: {selectedPlotCenter.lat.toFixed(5)}, {selectedPlotCenter.lng.toFixed(5)}
                    </div>
                  </div>
                  {selectedPlotAlerts.length > 0 && (
                    <div className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-900 space-y-1">
                      <div className="flex items-center gap-1.5 font-bold">
                        <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-600" />
                        <span>จุดแดงแจ้งปัญหา/ขอความช่วยเหลือ</span>
                      </div>
                      {selectedPlotAlerts.slice(0, 2).map((iss) => (
                        <div key={iss.id} className="text-[11px]">
                          • {iss.issueType} · {iss.status} ({MAP_ALERT_VISIBILITY_META[iss.mapAlertVisibility ?? 'MEMBERS'].shortLabel})
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <a
                      href={buildGoogleMapsDirectionsUrl(
                        selectedPlotCenter.lat,
                        selectedPlotCenter.lng
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>นำทาง GPS ไปแปลงนา</span>
                    </a>
                    <Link
                      href={`/checklists?plotId=${selectedPlot.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-950 hover:bg-emerald-100"
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      <span>เปิดบันทึกแปลงนา</span>
                    </Link>
                  </div>
                </div>

                {/* เครื่องมือหมุด เพิ่มหมุดมุมแปลง / Undo / Redo / ลบจุดล่าสุด */}
                <button
                  type="button"
                  disabled={!hasEditPermission}
                  onClick={handleAddVertexPin}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 py-2 font-bold text-white hover:bg-emerald-900 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                  <span>เพิ่มหมุดมุมแปลงนา (+1 จุด) หรือคลิกบนแผนที่</span>
                </button>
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

                {!hasEditPermission && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950 space-y-2">
                    <div>
                      กำลังดูแปลงของ <strong>{selectedPlot.ownerName}</strong> — ต้องเลือกแปลงของท่านเองหรือใช้สิทธิ์แอดมินจึงจะแก้ตัวเลขและปลดล็อกกรอบได้
                    </div>
                    {myPlots.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleSelectPlot(myPlots[0])}
                        className="w-full rounded-md bg-amber-700 px-2.5 py-1.5 font-bold text-white hover:bg-amber-800"
                      >
                        สลับไปแปลงของฉัน: {myPlots[0].name}
                      </button>
                    )}
                  </div>
                )}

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

                  <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-stone-800 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!hasEditPermission}
                      checked={lockFrameOnManualSize}
                      onChange={(e) => {
                        const nextLocked = e.target.checked;
                        setLockFrameOnManualSize(nextLocked);
                        void handleToggleLockFrame(nextLocked);
                      }}
                      className="mt-0.5 h-4 w-4 accent-emerald-800"
                    />
                    <span className="space-y-0.5">
                      <span className="block font-bold text-stone-900">
                        ล็อกขนาดตามตัวเลขที่ใส่ (กรอบในแผนที่ไม่ต้องตรงตามขนาดจริง)
                      </span>
                      <span className="block text-[10px] text-stone-600">
                        {lockFrameOnManualSize
                          ? `สถานะ: ล็อกตัวเลขไว้ที่ ${manualRai} ไร่ ${manualNgan} งาน ${manualWah} ตร.ว. — วาด/ขยับหมุดบนแผนที่ได้อิสระโดยตัวเลขขนาดไม่เปลี่ยนตาม`
                          : 'สถานะ: ปลดล็อก — ลากหมุดบนแผนที่จะคำนวณไร่/งาน/ตร.ว. ใหม่ หรือแก้ตัวเลขแล้วกดบันทึกเพื่อปรับขนาดกรอบบนแผนที่'}
                      </span>
                    </span>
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
                              {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว. • {varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety}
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
                  <div className="aspect-video w-full overflow-hidden bg-stone-100">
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
        {/* Modal รายงานหมุดบริการ */}
        {reportingPin && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/65 p-4"
            onClick={() => setReportingPin(null)}
          >
            <div
              className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-700" />
                  <h3 className="font-heading text-base font-bold text-stone-950">
                    รายงานหมุดบริการ: {reportingPin.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReportingPin(null)}
                  className="rounded-md p-1 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitPinReport} className="space-y-3 text-xs">
                <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 space-y-1">
                  <div>
                    <strong>ผู้ปักหมุด:</strong> {reportingPin.createdBy || reportingPin.ownerName}
                  </div>
                  <div>
                    <strong>ผู้ให้บริการ:</strong> {reportingPin.ownerName} • โทร {reportingPin.phone}
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1">
                    สาเหตุที่รายงาน:
                  </label>
                  <select
                    value={pinReportReason}
                    onChange={(e) => setPinReportReason(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-semibold text-stone-900"
                  >
                    <option value="ข้อมูลบริการไม่ตรงความจริง / ติดต่อไม่ได้">
                      ข้อมูลบริการไม่ตรงความจริง / ติดต่อไม่ได้
                    </option>
                    <option value="ตำแหน่งปักหมุดผิดพลาด">ตำแหน่งปักหมุดผิดพลาด</option>
                    <option value="เลิกให้บริการแล้ว / ควรลบหมุด">เลิกให้บริการแล้ว / ควรลบหมุด</option>
                    <option value="อัตราค่าบริการไม่ตรงตามที่แจ้ง">อัตราค่าบริการไม่ตรงตามที่แจ้ง</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1">
                    รายละเอียดเพิ่มเติม (ถ้ามี):
                  </label>
                  <textarea
                    rows={3}
                    value={pinReportDetail}
                    onChange={(e) => setPinReportDetail(e.target.value)}
                    placeholder="ระบุรายละเอียดเพื่อให้สมาชิกกลุ่ม ประธาน และรองประธานตรวจสอบ..."
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReportingPin(null)}
                    className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 font-bold text-stone-700"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-700 px-4 py-2 font-bold text-white hover:bg-amber-800"
                  >
                    ส่งรายงานให้กลุ่มตรวจสอบ
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal แก้ไขข้อมูลหมุดบริการ */}
        {editingPin && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl space-y-4">
              <div className="flex items-start justify-between border-b border-stone-100 pb-3">
                <div>
                  <h3 className="font-heading text-base font-bold text-stone-950">
                    แก้ไขข้อมูลหมุดบริการ
                  </h3>
                  <p className="text-xs text-stone-600 mt-0.5">
                    หลังบันทึกแก้ไข หมุดจะถูกส่งกลับไปรอสมาชิก ประธาน หรือรองประธานยืนยันใหม่
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPin(null)}
                  className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await handleUpdateServicePin(editingPin.id, {
                    category: editPinCategory,
                    name: editPinName.trim() || editingPin.name,
                    priceRate: editPinPriceRate.trim() || editingPin.priceRate,
                    phone: editPinPhone.trim() || editingPin.phone,
                    ownerName: editPinOwner.trim() || editingPin.ownerName,
                    description: editPinDescription.trim(),
                    photoUrl: editPinPhotoUrl,
                  });
                  if (ok) setEditingPin(null);
                }}
                className="space-y-3 text-xs max-h-[75vh] overflow-y-auto pr-1"
              >
                <div>
                  <label className="block font-bold text-stone-800 mb-1">ประเภทบริการ</label>
                  <select
                    value={editPinCategory}
                    onChange={(e) => setEditPinCategory(e.target.value as PinCategory)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                  >
                    <option value="TRACTOR">รถไถรับจ้าง</option>
                    <option value="SUCTION">รถดูดข้าวเปลือก</option>
                    <option value="MILL">โรงสีข้าว</option>
                    <option value="OTHER">บริการอื่นๆ</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1">ชื่อบริการ / ร้านค้า</label>
                  <input
                    type="text"
                    required
                    value={editPinName}
                    onChange={(e) => setEditPinName(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-stone-800 mb-1">ค่าบริการ / ราคา</label>
                    <input
                      type="text"
                      required
                      value={editPinPriceRate}
                      onChange={(e) => setEditPinPriceRate(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-800 mb-1">เบอร์ติดต่อ</label>
                    <input
                      type="text"
                      required
                      value={editPinPhone}
                      onChange={(e) => setEditPinPhone(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1">ผู้ให้บริการ</label>
                  <input
                    type="text"
                    value={editPinOwner}
                    onChange={(e) => setEditPinOwner(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1">รายละเอียดเพิ่มเติม</label>
                  <textarea
                    rows={2}
                    value={editPinDescription}
                    onChange={(e) => setEditPinDescription(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-bold text-stone-800">รูปภาพบริการ / เครื่องจักร / โรงสี</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setEditPinPhotoUrl(reader.result);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="block w-full text-xs text-stone-700 file:mr-2 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-emerald-900 hover:file:bg-emerald-100"
                  />
                  {editPinPhotoUrl && (
                    <div className="flex items-center gap-2.5 pt-1">
                      <img
                        src={editPinPhotoUrl}
                        alt="ภาพตัวอย่างหมุดบริการ"
                        className="h-14 w-20 rounded-lg border border-stone-300 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setEditPinPhotoUrl('')}
                        className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        ลบรูป
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingPin(null)}
                    className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 font-bold text-stone-700"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-800 px-4 py-2 font-bold text-white hover:bg-emerald-900"
                  >
                    บันทึกการแก้ไข
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal ยืนยันก่อนลบหมุดบริการ */}
        {confirmDeletePin && (
          <div className="fixed inset-0 z-[1350] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl border border-rose-200 bg-white p-5 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-rose-100 p-2 text-rose-700 shrink-0">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-heading text-base font-bold text-stone-950">
                    ยืนยันการลบหมุดบริการ
                  </h3>
                  <p className="mt-1 text-xs text-stone-700 leading-relaxed">
                    ท่านต้องการลบหมุด <strong>"{confirmDeletePin.name}"</strong> ออกจากแผนที่ใช่หรือไม่? (หากลบแล้วจะไม่สามารถกู้คืนได้)
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDeletePin(null)}
                  className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleDeleteServicePin(confirmDeletePin.id);
                    setConfirmDeletePin(null);
                  }}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  ยืนยันลบหมุด
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
