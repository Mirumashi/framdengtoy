"use client";

import { Input, Textarea } from '../components/ui/form-controls';
import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Edit3,
  ExternalLink,
  Eye,
  Info,
  MapPin,
  MoreHorizontal,
  Move,
  Phone,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Search,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import WorkflowStepList from '../components/WorkflowStepList';
import { formatDynamicThaiArea } from '../utils/plotGeometry';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '../components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../components/ui/dropdown-menu';
import { useThungLom } from '../context/ThungLomContext';
import {
  FarmPlot,
  MAP_ALERT_VISIBILITY_META,
  PIN_APPROVAL_STATUS_LABEL,
  PIN_CATEGORY_META,
  PinCategory,
  PlotLiveStatus,
  PlotSizeRequest,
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
  const prefersReducedMotion = useReducedMotion();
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
    handleMovePlotByDelta,
    handleUndoPin,
    handleRedoPin,
    handleCreateNewPlotWithPoints,
    handleSaveManualSize,
    handleToggleLockFrame,
    handleUpdatePlotColor,
    plotEditHistoryByPlotId,
    handleRollbackPlot,
    handleApprovePlot,
    handleApproveServicePin,
    handleUpdateServicePin,
    handleDeleteServicePin,
    handleSubmitIssueReport,
    handleUpdatePlotLiveStatus,
  } = useThungLom();

  // โหมดการทำงานของแผนที่: วัดพื้นที่แปลงนา (ค่าเริ่มต้น) vs ปักหมุดบริการ
  const [mapMode, setMapMode] = useState<UnifiedMapMode>('VIEW');
  const [plotViewMode, setPlotViewMode] = useState<PlotViewMode>('COMMUNITY');
  const [pinCategoryFilter, setPinCategoryFilter] = useState<'ALL' | PinCategory>('ALL');
  const [mapSearchQuery, setMapSearchQuery] = useState<string>('');
  const [myOnlyFilter, setMyOnlyFilter] = useState<boolean>(false);
  const [selectedPinId, setSelectedPinId] = useState<string>(servicePins[0]?.id ?? '');
  const [pinDetailModalOpen, setPinDetailModalOpen] = useState<boolean>(false);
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
  const [isResolvingPlotLink, setIsResolvingPlotLink] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
  const [varietyFilter, setVarietyFilter] = useState<string>('ALL');
  const [otherPlotMaxDistanceKm, setOtherPlotMaxDistanceKm] = useState<string>('ALL');
  const [requireApprovalBeforePublish, setRequireApprovalBeforePublish] = useState<boolean>(true);
  const [pendingSizeRequests, setPendingSizeRequests] = useState<PlotSizeRequest[]>([]);

  useEffect(() => {
    let active = true;
    void apiClient.listPlotSizeRequests(activeActor, 'PENDING').then((res) => {
      if (active && res.ok && res.data) {
        setPendingSizeRequests(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [apiClient, activeActor]);
  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    nonce: number;
  } | null>(null);

  // กล่องรายงานหมุดบริการ
  const [reportingPin, setReportingPin] = useState<VillageServicePin | null>(null);
  const [pinReportReason, setPinReportReason] = useState<string>('ข้อมูลบริการไม่ตรงความจริง / ติดต่อไม่ได้');
  const [pinReportDetail, setPinReportDetail] = useState<string>('');

  // กล่องรายงานแปลงนา & กล่องคอมเมนต์ไม่อนุมัติแปลง
  const [reportingPlot, setReportingPlot] = useState<FarmPlot | null>(null);
  const [plotReportReason, setPlotReportReason] = useState<string>('ขนาดพื้นที่/แนวเขตแปลงนาไม่ตรงความจริง');
  const [rejectingPlotId, setRejectingPlotId] = useState<string | null>(null);
  const [rejectPlotComment, setRejectPlotComment] = useState<string>('');

  const focusPlotOnMap = (plot: FarmPlot) => {
    handleSelectPlot(plot);
    if (plot.points && plot.points.length > 0) {
      const sum = plot.points.reduce(
        (acc, [lat, lng]) => [acc[0] + lat, acc[1] + lng],
        [0, 0]
      );
      setFlyToTarget({
        lat: Number((sum[0] / plot.points.length).toFixed(6)),
        lng: Number((sum[1] / plot.points.length).toFixed(6)),
        nonce: Date.now(),
      });
    }
  };
  const [plotReportDetail, setPlotReportDetail] = useState<string>('');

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

  const openEditPinModal = (pin: VillageServicePin) => {
    setEditingPin(pin);
    setEditPinCategory(pin.category);
    setEditPinName(pin.name);
    setEditPinPriceRate(pin.priceRate);
    setEditPinPhone(pin.phone);
    setEditPinOwner(pin.ownerName);
    setEditPinDescription(pin.description);
    setEditPinPhotoUrl(pin.photoUrl ?? '');
  };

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

  const mapSectionRef = React.useRef<HTMLDivElement | null>(null);
  const handledPlotParamRef = React.useRef<string | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetPlotId = params.get('plotId');
    const rawLat = params.get('lat');
    const rawLng = params.get('lng');
    if (!targetPlotId && !rawLat && !rawLng) return;

    const paramKey = `${targetPlotId ?? ''}|${rawLat ?? ''}|${rawLng ?? ''}`;
    if (handledPlotParamRef.current === paramKey) return;

    const scrollToMap = () => {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const found = targetPlotId ? plots.find((p) => p.id === targetPlotId) : undefined;
    if (found) {
      handledPlotParamRef.current = paramKey;
      handleSelectPlot(found);
      const pts = found.points ?? [];
      if (pts.length > 0) {
        const lat = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const lng = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        setFlyToTarget({ lat, lng, nonce: Date.now() });
      }
      window.setTimeout(scrollToMap, 150);
      window.setTimeout(scrollToMap, 500);
      return;
    }

    const latNum = rawLat ? Number(rawLat) : NaN;
    const lngNum = rawLng ? Number(rawLng) : NaN;
    if (Number.isFinite(latNum) && Number.isFinite(lngNum)) {
      handledPlotParamRef.current = paramKey;
      setFlyToTarget({ lat: latNum, lng: lngNum, nonce: Date.now() });
      setStatusBanner('เลื่อนแผนที่ไปยังพิกัดจุดแจ้งปัญหาแล้ว');
      window.setTimeout(scrollToMap, 150);
      window.setTimeout(scrollToMap, 500);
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

  const isSearchCoordOrLink = useMemo(() => {
    const q = mapSearchQuery.trim();
    if (!q) return false;
    return (
      Boolean(parseGoogleMapsCoords(q)) ||
      /^https?:\/\//i.test(q) ||
      /maps\.app\.goo\.gl|google\.[^\s]+\/maps/i.test(q)
    );
  }, [mapSearchQuery]);

  const getPlotCentroid = (plot: FarmPlot): [number, number] | null => {
    if (!plot.points || plot.points.length === 0) return null;
    const sum = plot.points.reduce(
      (acc, [lat, lng]) => [acc[0] + lat, acc[1] + lng] as [number, number],
      [0, 0] as [number, number]
    );
    return [sum[0] / plot.points.length, sum[1] / plot.points.length];
  };

  const calcDistanceKm = (a: [number, number], b: [number, number]): number => {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(b[0] - a[0]);
    const dLng = toRad(b[1] - a[1]);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h =
      sinLat * sinLat +
      Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * sinLng * sinLng;
    return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  };

  const referenceCenter = useMemo<[number, number]>(() => {
    const firstMine = plots.find(
      (p) => p.memberId === activeActor.memberId || p.userId === activeActor.userId
    );
    const mineCenter = firstMine ? getPlotCentroid(firstMine) : null;
    if (mineCenter) return mineCenter;
    const selectedCenter = selectedPlot ? getPlotCentroid(selectedPlot) : null;
    return selectedCenter ?? [18.226, 100.24];
  }, [plots, activeActor.memberId, activeActor.userId, selectedPlot]);

  const maxDistanceNum = otherPlotMaxDistanceKm === 'ALL' ? null : Number(otherPlotMaxDistanceKm);

  const filteredMapPlots = useMemo(() => {
    const q = mapSearchQuery.trim().toLowerCase();
    return plots.filter((p) => {
      const isMine = p.memberId === activeActor.memberId || p.userId === activeActor.userId;
      if (myOnlyFilter && !isMine) {
        return false;
      }
      if (!isMine && maxDistanceNum !== null && Number.isFinite(maxDistanceNum)) {
        const c = getPlotCentroid(p);
        if (c && calcDistanceKm(referenceCenter, c) > maxDistanceNum) {
          return false;
        }
      }
      if (!q || isSearchCoordOrLink) return true;
      return (
        p.ownerName.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.riceVariety.toLowerCase().includes(q)
      );
    });
  }, [
    plots,
    mapSearchQuery,
    isSearchCoordOrLink,
    myOnlyFilter,
    activeActor.memberId,
    activeActor.userId,
    maxDistanceNum,
    referenceCenter,
  ]);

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
      if (!q || isSearchCoordOrLink) return true;
      return (
        pin.ownerName.toLowerCase().includes(q) ||
        (pin.createdBy ?? '').toLowerCase().includes(q) ||
        pin.name.toLowerCase().includes(q) ||
        pin.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [servicePins, mapSearchQuery, isSearchCoordOrLink, myOnlyFilter, activeActor.memberId, actorShortName]);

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

  // แยกแปลงนาของเราไว้ข้างบนสุดก่อนรายการแปลงนาสมาชิกท่านอื่น (กรองตามคำค้นชื่อ พันธุ์ข้าว และระยะ กม.)
  const { myPlots, otherPlots, otherPlotDistanceMap } = useMemo(() => {
    const q = mapSearchQuery.trim().toLowerCase();
    const mine = plots.filter(
      (p) => p.memberId === activeActor.memberId || p.userId === activeActor.userId
    );
    const distanceMap: Record<string, number> = {};
    const others = plots
      .filter((p) => {
        const isOther = p.memberId !== activeActor.memberId && p.userId !== activeActor.userId;
        if (!isOther) return false;
        const c = getPlotCentroid(p);
        const distKm = c ? calcDistanceKm(referenceCenter, c) : null;
        if (distKm !== null) distanceMap[p.id] = distKm;
        if (maxDistanceNum !== null && Number.isFinite(maxDistanceNum) && distKm !== null && distKm > maxDistanceNum) {
          return false;
        }
        if (varietyFilter !== 'ALL' && p.riceVariety.toUpperCase() !== varietyFilter.toUpperCase()) {
          return false;
        }
        if (!q || isSearchCoordOrLink) return true;
        return (
          p.ownerName.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.riceVariety.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (maxDistanceNum === null) return 0;
        const da = distanceMap[a.id] ?? Number.POSITIVE_INFINITY;
        const db = distanceMap[b.id] ?? Number.POSITIVE_INFINITY;
        return da - db;
      });
    return { myPlots: mine, otherPlots: others, otherPlotDistanceMap: distanceMap };
  }, [
    plots,
    activeActor.memberId,
    activeActor.userId,
    mapSearchQuery,
    isSearchCoordOrLink,
    varietyFilter,
    maxDistanceNum,
    referenceCenter,
  ]);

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

  const handleResolvePlotMapLink = async (rawOverride?: string) => {
    const raw = (rawOverride ?? mapSearchQuery).trim();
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

  const handleSubmitPlotReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingPlot) return;
    const pts = reportingPlot.points ?? [];
    const avgLat = pts.length > 0 ? pts.reduce((s, p) => s + p[0], 0) / pts.length : 18.2256;
    const avgLng = pts.length > 0 ? pts.reduce((s, p) => s + p[1], 0) / pts.length : 100.2416;
    const detailText = [
      `รายงานแปลงนา: "${reportingPlot.name}"`,
      `เจ้าของแปลง: ${reportingPlot.ownerName}`,
      `ขนาดปัจจุบัน: ${reportingPlot.rai} ไร่ ${reportingPlot.ngan} งาน ${reportingPlot.wah} ตร.ว.`,
      `พิกัดกลางแปลง: ${avgLat.toFixed(5)}, ${avgLng.toFixed(5)}`,
      `สาเหตุ: ${plotReportReason}`,
      plotReportDetail.trim() ? `รายละเอียดเพิ่มเติม: ${plotReportDetail.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' • ');

    const ok = await handleSubmitIssueReport({
      plotId: reportingPlot.id,
      targetAudience: 'GROUP_ORG',
      issueType: `รายงานแปลงนา (${plotReportReason})`,
      severity: 'ปานกลาง (ต้องรีบดูแล)',
      detail: detailText,
      solution: 'รอสมาชิก ประธาน รองประธาน หรือแอดมินตรวจสอบข้อมูลและแนวเขตแปลงนา',
      escalationMode: 'MANUAL',
    });
    if (ok) {
      setReportingPlot(null);
      setPlotReportDetail('');
      setStatusBanner(`ส่งรายงานแปลงนา "${reportingPlot.name}" เข้าศูนย์รับแจ้งปัญหาและหน้าตรวจสอบแล้ว`);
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
    const mustWaitApproval = activeActor.role === 'FARMER' || requireApprovalBeforePublish;
    if (mustWaitApproval) {
      const res = await apiClient.createPlotSizeRequest(
        selectedPlot.id,
        {
          points: selectedPlot.points,
          rai: manualRai,
          ngan: manualNgan,
          wah: manualWah,
          lockFrameOnManualSize,
          manualSizeNote,
        },
        activeActor
      );
      if (res.ok && res.data) {
        setPendingSizeRequests((prev) => [res.data!, ...prev.filter((r) => r.plotId !== selectedPlot.id)]);
        setStatusBanner(
          `ส่งคำขอยืนยันปรับขนาดแปลง "${selectedPlot.name}" (${manualRai} ไร่ ${manualNgan} งาน ${manualWah} ตร.ว.) แล้ว — ผู้อื่นจะยังเห็นขนาดเดิมจนกว่าจะได้รับการอนุมัติ`
        );
      } else {
        setStatusBanner(res.errorMessage || 'ไม่สามารถส่งคำขอปรับขนาดแปลงได้');
      }
      return;
    }
    await handleSaveManualSize({
      rai: manualRai,
      ngan: manualNgan,
      wah: manualWah,
      lockFrameOnManualSize,
      manualSizeNote,
    });
  };

  const compactPinServiceForm = (
    <form onSubmit={handleSaveNewServicePin} className="space-y-2.5 text-xs">
      <div className="grid grid-cols-2 gap-1.5">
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
            className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${
              newPinCategory === catKey
                ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
            }`}
          >
            {catLabel}
          </button>
        ))}
      </div>

      <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2">
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10.5px] font-bold text-emerald-950">พิกัดจุดบริการ</span>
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
                    setStatusBanner(`ตั้งพิกัด GPS ปัจจุบันแล้ว (${latV}, ${lngV})`);
                  },
                  () => setStatusBanner('ไม่สามารถดึงพิกัด GPS ปัจจุบันได้')
                );
              }
            }}
            className="rounded bg-emerald-800 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-900"
          >
            ใช้ GPS ปัจจุบัน
          </button>
        </div>
        <div className="flex gap-1">
          <input
            type="text"
            value={googleMapsLinkInput}
            onChange={(e) => setGoogleMapsLinkInput(e.target.value)}
            placeholder="วางลิงก์ Google Maps หรือ 18.22, 100.24"
            className="min-w-0 flex-1 rounded border border-emerald-300 bg-white px-2 py-1 text-[11px] text-stone-900"
          />
          <button
            type="button"
            disabled={isResolvingMapLink}
            onClick={() => void handleResolveGoogleMapsInput()}
            className="shrink-0 rounded bg-blue-700 px-2 py-1 text-[10.5px] font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {isResolvingMapLink ? '...' : 'ดึงพิกัด'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="number"
            step="0.00001"
            value={newPinLat}
            onChange={(e) => setNewPinLat(Number(e.target.value) || 18.2288)}
            aria-label="ละติจูดหมุดบริการ"
            className="w-full rounded border border-emerald-300 bg-white px-2 py-1 font-mono text-[11px] font-bold text-stone-900"
          />
          <input
            type="number"
            step="0.00001"
            value={newPinLng}
            onChange={(e) => setNewPinLng(Number(e.target.value) || 100.2433)}
            aria-label="ลองจิจูดหมุดบริการ"
            className="w-full rounded border border-emerald-300 bg-white px-2 py-1 font-mono text-[11px] font-bold text-stone-900"
          />
        </div>
      </div>

      <Input
        type="text"
        required
        value={newPinName}
        onChange={(e) => setNewPinName(e.target.value)}
        placeholder="ชื่อบริการ เช่น รถไถพี่หนาน ม.9"
        className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
      />
      <div className="grid grid-cols-2 gap-1.5">
        <Input
          type="text"
          required
          value={newPinPriceRate}
          onChange={(e) => setNewPinPriceRate(e.target.value)}
          placeholder="ค่าบริการ เช่น 500 บ./ชม."
          className="w-full rounded-lg border border-amber-300 bg-amber-50/40 px-2.5 py-1.5 text-xs font-bold text-amber-950"
        />
        <Input
          type="text"
          value={newPinPhone}
          onChange={(e) => setNewPinPhone(e.target.value)}
          placeholder="เบอร์โทร 08X-XXX-XXXX"
          className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {QUICK_RATES.map((rate) => (
          <button
            key={rate}
            type="button"
            onClick={() => setNewPinPriceRate(rate)}
            className="rounded border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-800 hover:bg-amber-50"
          >
            {rate}
          </button>
        ))}
      </div>
      <Input
        type="text"
        value={newPinOwner}
        onChange={(e) => setNewPinOwner(e.target.value)}
        placeholder="ชื่อเจ้าของ / ผู้ให้บริการ"
        className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
      />
      <input
        type="file"
        accept="image/*"
        onChange={handlePinPhotoUpload}
        className="w-full rounded-lg border border-stone-200 p-1 text-[10.5px] text-stone-700 file:mr-2 file:rounded file:border-0 file:bg-emerald-50 file:px-2 file:py-1 file:text-[10.5px] file:font-bold file:text-emerald-900"
      />
      <textarea
        rows={2}
        value={newPinDescription}
        onChange={(e) => setNewPinDescription(e.target.value)}
        placeholder="รายละเอียดเพิ่มเติม / พื้นที่ให้บริการ..."
        className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
      />
      <button
        type="submit"
        className="w-full rounded-lg bg-emerald-800 py-2 text-xs font-bold text-white hover:bg-emerald-900"
      >
        บันทึกหมุดบริการ
      </button>
    </form>
  );

  return (
    <AppShell>
      <div className="space-y-4">
        {/* คิวตรวจสอบและอนุมัติการแก้ไขขนาด/ข้อมูลแปลงนา (พับได้เพื่อไม่ดันแผนที่ตกขอบ) */}
        {pendingApprovalPlots.length > 0 && (
          <details className="group rounded-lg border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/40 dark:bg-[#121714] px-3.5 py-2.5 text-xs transition-colors">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
              <strong className="inline-flex items-center gap-2 font-heading text-xs sm:text-sm text-stone-900 dark:text-stone-100">
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                แปลงนารอตรวจสอบและอนุมัติการแก้ไข ({pendingApprovalPlots.length})
              </strong>
              <span className="text-[11px] font-medium text-amber-800 dark:text-amber-400">
                {canApprovePins
                  ? 'แตะเพื่อตรวจสอบและกดอนุมัติ ▾'
                  : 'รอสมาชิกกลุ่ม ประธาน หรือรองประธานอนุมัติ ▾'}
              </span>
            </summary>
            <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2">
              {pendingApprovalPlots.map((plot) => (
                <div
                  key={plot.id}
                  className="rounded-md border border-stone-200/80 dark:border-stone-700/80 bg-stone-50/70 dark:bg-stone-900/60 px-3 py-2 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => focusPlotOnMap(plot)}
                      className="space-y-0.5 min-w-0 text-left group/plotitem"
                      title="คลิกเพื่อดูตำแหน่งและขอบเขตแปลงบนแผนที่"
                    >
                      <div className="font-bold text-stone-900 dark:text-stone-100 truncate group-hover/plotitem:text-emerald-700 dark:group-hover/plotitem:text-emerald-400 group-hover/plotitem:underline">
                        {plot.name}
                      </div>
                      <div className="text-[11px] text-stone-600 dark:text-stone-400">
                        {plot.ownerName} • {formatDynamicThaiArea(plot.rai, plot.ngan, plot.wah)}
                        {plot.pendingEditReason ? ` — ${plot.pendingEditReason}` : ''}
                      </div>
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => focusPlotOnMap(plot)}
                        className="inline-flex min-h-11 sm:min-h-9 items-center gap-1 rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1.5 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-all active:scale-[0.96]"
                        title="เปิดดูตำแหน่งแปลงบนแผนที่"
                      >
                        <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>ดูแปลง</span>
                      </button>
                      {canApprovePins && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (rejectingPlotId === plot.id) {
                                setRejectingPlotId(null);
                                setRejectPlotComment('');
                              }
                              handleApprovePlot(plot.id, 'APPROVED');
                            }}
                            className="inline-flex min-h-11 sm:min-h-9 items-center gap-1 rounded-md bg-emerald-700 dark:bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-all active:scale-[0.96]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>อนุมัติ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingPlotId((prev) => (prev === plot.id ? null : plot.id));
                              setRejectPlotComment('');
                            }}
                            className="inline-flex min-h-11 sm:min-h-9 items-center gap-1 rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all active:scale-[0.96]"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>ไม่อนุมัติ</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {canApprovePins && rejectingPlotId === plot.id && (
                    <div className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40 p-2.5 space-y-2">
                      <label className="block text-[11px] font-bold text-rose-900 dark:text-rose-200">
                        คอมเมนต์ / เหตุผลที่ไม่อนุมัติส่งกลับเจ้าของแปลง:
                      </label>
                      <input
                        type="text"
                        value={rejectPlotComment}
                        onChange={(e) => setRejectPlotComment(e.target.value)}
                        placeholder="เช่น ขอบเขตทับคันนาข้างเคียง กรุณาขยับหมุด #1 ใหม่..."
                        className="w-full rounded border border-rose-300 dark:border-rose-700 bg-white dark:bg-stone-900 px-2.5 py-1.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-rose-500"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingPlotId(null);
                            setRejectPlotComment('');
                          }}
                          className="rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-2.5 py-1 text-[11px] font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleApprovePlot(plot.id, 'REJECTED', rejectPlotComment);
                            setRejectingPlotId(null);
                            setRejectPlotComment('');
                          }}
                          className="rounded bg-rose-700 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-800"
                        >
                          ยืนยันไม่อนุมัติและส่งคอมเมนต์
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </details>
        )}

        {/* คิวอนุมัติหมุดบริการหมู่บ้าน (แสดงให้ผู้มีสิทธิ์ตรวจสอบและเจ้าของหมุดที่รอตรวจ) */}
        {pendingPins.length > 0 && (
          <section className="rounded-lg border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/40 dark:bg-[#121714] px-4 py-3 space-y-2.5 text-xs transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="inline-flex items-center gap-2 font-heading text-xs sm:text-sm text-stone-900 dark:text-stone-100">
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                หมุดบริการรอตรวจสอบ ({pendingPins.length})
              </strong>
              <span className="text-[11px] font-medium text-amber-800 dark:text-amber-400">
                {canApprovePins
                  ? 'กดยืนยันได้ทันที (ต้องการผู้ยืนยัน 1 คน)'
                  : 'รอสมาชิกกลุ่ม ประธาน หรือรองประธานยืนยัน'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {pendingPins.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-stone-200/80 dark:border-stone-700/80 bg-stone-50/70 dark:bg-stone-900/60 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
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
                      className="h-10 w-14 shrink-0 rounded border border-stone-200 dark:border-stone-700 object-cover"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-bold text-stone-900 dark:text-stone-100">{req.name}</div>
                      <div className="text-[11px] text-stone-600 dark:text-stone-400 truncate">
                        <span className="font-semibold text-emerald-800 dark:text-emerald-400">{req.priceRate}</span> • ผู้ส่ง: {req.createdBy}
                      </div>
                    </div>
                  </div>
                  {canApprovePins && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleApprovePinDecision(req.id, 'APPROVED')}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-700 dark:bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-all active:scale-[0.96]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>ยืนยัน</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprovePinDecision(req.id, 'REJECTED')}
                        className="inline-flex items-center gap-1 rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all active:scale-[0.96]"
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

        {/* แถบหัวเรื่องและตัวกรองหมวดหมู่บริการ (วางบนพื้นกระดาษโดยตรง ลดความซ้อนของกล่อง) */}
        <section className="pt-0.5 pb-2 border-b border-stone-200/80 dark:border-stone-800/80 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 transition-colors">
          <div className="min-w-0">
            <h1 className="font-heading font-bold text-base sm:text-xl text-stone-900 dark:text-stone-100 tracking-tight leading-snug">
              แผนที่แปลงนาสมาชิก โรงสีข้าว และบริการชุมชน
            </h1>
            <p className="hidden sm:block text-xs text-stone-600 dark:text-stone-400 mt-0.5 leading-relaxed">
              บ้านทุ่งล้อม หมู่ที่ 9: ดูขอบเขตแปลงนา พิกัดโรงสีข้าว รถไถ และรถดูดข้าวได้ในหน้าเดียว
            </p>
          </div>

          <div className="hidden lg:inline-flex flex-wrap items-center gap-1 rounded-xl bg-stone-200/70 dark:bg-stone-800/70 p-1 self-start lg:self-auto border border-stone-300/40 dark:border-stone-700/50">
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
                aria-pressed={pinCategoryFilter === key}
                onClick={() => setPinCategoryFilter(key)}
                className={`relative min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 active:scale-[0.96] ${
                  pinCategoryFilter === key
                    ? 'text-white font-bold'
                    : 'text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-stone-100 hover:bg-white/60 dark:hover:bg-stone-700/50'
                }`}
              >
                {pinCategoryFilter === key && (
                  <motion.span
                    layoutId="category-filter-pill"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 460, damping: 34 }
                    }
                    className="absolute inset-0 rounded-lg bg-emerald-900 dark:bg-emerald-800 shadow-2xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* พื้นที่หลัก 8 : 4 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* ฝั่งซ้าย 8 คอลัมน์: แผนที่ดาวเทียมรวม + การ์ดรายละเอียดหมุดที่เลือก */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#121714] p-3 sm:p-4 space-y-2.5 shadow-2xs transition-colors">
              {/* สวิตช์สลับโหมด 3 โหมด + มุมมองแปลงนา */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-100 dark:border-stone-800/80">
                <div className="grid w-full sm:w-auto grid-cols-3 sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={mapMode === 'VIEW'}
                    onClick={() => setMapMode('VIEW')}
                    className={`min-h-[44px] sm:min-h-[36px] px-2 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.96] flex items-center justify-center space-x-1.5 whitespace-nowrap ${
                      mapMode === 'VIEW'
                        ? 'bg-emerald-800 dark:bg-emerald-700 text-white shadow-xs'
                        : 'bg-stone-100 dark:bg-stone-800/70 hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>ดูปกติ</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={mapMode === 'MEASURE_PLOT'}
                    onClick={() => setMapMode('MEASURE_PLOT')}
                    className={`min-h-[44px] sm:min-h-[36px] px-2 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.96] flex items-center justify-center space-x-1.5 whitespace-nowrap ${
                      mapMode === 'MEASURE_PLOT'
                        ? 'bg-emerald-800 dark:bg-emerald-700 text-white shadow-xs'
                        : 'bg-stone-100 dark:bg-stone-800/70 hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5 shrink-0" />
                    <span>วัดพื้นที่</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={mapMode === 'PIN_SERVICE'}
                    onClick={() => setMapMode('PIN_SERVICE')}
                    className={`min-h-[44px] sm:min-h-[36px] px-2 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 active:scale-[0.96] flex items-center justify-center space-x-1.5 whitespace-nowrap ${
                      mapMode === 'PIN_SERVICE'
                        ? 'bg-emerald-800 dark:bg-emerald-700 text-white shadow-xs'
                        : 'bg-stone-100 dark:bg-stone-800/70 hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>ปักหมุดบริการ</span>
                  </button>
                </div>

                <div className="hidden sm:inline-flex rounded-lg p-1 bg-stone-100 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 text-xs font-bold">
                  <button
                    type="button"
                    aria-pressed={plotViewMode === 'COMMUNITY'}
                    onClick={() => {
                      setPlotViewMode('COMMUNITY');
                      setMyOnlyFilter(false);
                    }}
                    className={`min-h-[32px] px-3 py-1 rounded-md transition-all duration-150 active:scale-[0.96] whitespace-nowrap ${
                      plotViewMode === 'COMMUNITY'
                        ? 'bg-emerald-800 dark:bg-emerald-700 text-white shadow-2xs'
                        : 'text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-stone-100'
                    }`}
                  >
                    ทั้งหมดในชุมชน
                  </button>
                  <button
                    type="button"
                    aria-pressed={plotViewMode === 'MY'}
                    onClick={() => {
                      setPlotViewMode('MY');
                      setMyOnlyFilter(true);
                    }}
                    className={`min-h-[32px] px-3 py-1 rounded-md transition-all duration-150 active:scale-[0.96] whitespace-nowrap ${
                      plotViewMode === 'MY'
                        ? 'bg-emerald-800 dark:bg-emerald-700 text-white shadow-2xs'
                        : 'text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-stone-100'
                    }`}
                  >
                    เฉพาะของฉัน
                  </button>
                </div>
              </div>

              {/* แถบค้นหาอัจฉริยะช่องเดียว (ชื่อคน / แปลง / บริการ / ลิงก์ Google Maps / พิกัด) + ปุ่มตัวกรองมือถือ */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500 dark:text-stone-400" />
                  <Input
                    type="text"
                    value={mapSearchQuery}
                    onChange={(e) => setMapSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && isSearchCoordOrLink) {
                        e.preventDefault();
                        void handleResolvePlotMapLink(mapSearchQuery);
                      }
                    }}
                    placeholder="ค้นหาชื่อคน แปลง บริการ หรือวางลิงก์ Google Maps / พิกัด..."
                    className="min-h-[44px] sm:min-h-[38px] w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 py-2 pl-9 pr-9 text-xs font-medium text-stone-900 dark:text-stone-100 placeholder:text-stone-600 dark:placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none"
                  />
                  {mapSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setMapSearchQuery('')}
                      aria-label="ล้างคำค้นหาบนแผนที่"
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {isSearchCoordOrLink && (
                  <button
                    type="button"
                    disabled={isResolvingPlotLink}
                    onClick={() => void handleResolvePlotMapLink(mapSearchQuery)}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50 whitespace-nowrap"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{isResolvingPlotLink ? 'กำลังค้นหา...' : 'ไปที่พิกัด'}</span>
                  </button>
                )}

                <select
                  aria-label="กรองตามพันธุ์ข้าว"
                  value={varietyFilter}
                  onChange={(e) => setVarietyFilter(e.target.value)}
                  className="hidden sm:block min-h-[38px] max-w-[190px] rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-stone-800 dark:text-stone-200 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="ALL">ทุกพันธุ์ข้าว ({plots.length})</option>
                  {riceVarieties.map((v) => {
                    const count = plots.filter(
                      (p) => p.riceVariety.toUpperCase() === v.code.toUpperCase()
                    ).length;
                    if (count === 0) return null;
                    return (
                      <option key={v.code} value={v.code}>
                        {v.nameTh} ({count})
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  aria-expanded={mobileFiltersOpen}
                  onClick={() => setMobileFiltersOpen((prev) => !prev)}
                  className={`lg:hidden inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition whitespace-nowrap ${
                    mobileFiltersOpen || pinCategoryFilter !== 'ALL' || plotViewMode === 'MY'
                      ? 'border-emerald-800 bg-emerald-50 text-emerald-950 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-100'
                      : 'border-stone-300 bg-white text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>
                    ตัวกรอง
                    {(pinCategoryFilter !== 'ALL' ? 1 : 0) + (plotViewMode === 'MY' ? 1 : 0) > 0
                      ? ` (${(pinCategoryFilter !== 'ALL' ? 1 : 0) + (plotViewMode === 'MY' ? 1 : 0)})`
                      : ''}
                  </span>
                </button>
              </div>

              {/* แผงตัวกรองพับได้สำหรับมือถือ/แท็บเล็ต (< lg) */}
              {mobileFiltersOpen && (
                <div className="lg:hidden space-y-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/70 p-2.5">
                  <div className="grid grid-cols-2 gap-1.5 text-xs font-bold">
                    <button
                      type="button"
                      aria-pressed={plotViewMode === 'COMMUNITY'}
                      onClick={() => {
                        setPlotViewMode('COMMUNITY');
                        setMyOnlyFilter(false);
                      }}
                      className={`min-h-[44px] rounded-lg border px-2 py-1.5 transition ${
                        plotViewMode === 'COMMUNITY'
                          ? 'border-emerald-800 bg-emerald-800 text-white'
                          : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200'
                      }`}
                    >
                      ทั้งหมดในชุมชน
                    </button>
                    <button
                      type="button"
                      aria-pressed={plotViewMode === 'MY'}
                      onClick={() => {
                        setPlotViewMode('MY');
                        setMyOnlyFilter(true);
                      }}
                      className={`min-h-[44px] rounded-lg border px-2 py-1.5 transition ${
                        plotViewMode === 'MY'
                          ? 'border-emerald-800 bg-emerald-800 text-white'
                          : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200'
                      }`}
                    >
                      เฉพาะของฉัน
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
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
                        aria-pressed={pinCategoryFilter === key}
                        onClick={() => setPinCategoryFilter(key)}
                        className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          pinCategoryFilter === key
                            ? 'bg-emerald-900 text-white font-bold'
                            : 'border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* แผนที่ดาวเทียมจริงรวมแปลงนา + รูปโปรไฟล์ + หมุดบริการแบบจุดวงๆ */}
              <div ref={mapSectionRef} id="village-gis-map-section" className="scroll-mt-16">
                <UnifiedVillageGisMap
                mode={mapMode}
                plotViewMode={plotViewMode}
                pinCategoryFilter={pinCategoryFilter}
                highlightedVariety={varietyFilter}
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
                onSelectPin={(id) => {
                  setSelectedPinId(id);
                  setPinDetailModalOpen(true);
                }}
                onApprovePin={(id) => handleApprovePinDecision(id, 'APPROVED')}
                onEditPin={openEditPinModal}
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
                onReportPlot={(plot) => {
                  setReportingPlot(plot);
                  setPlotReportDetail('');
                }}
                onPickDraftPinLatLng={(lat, lng) => {
                  setNewPinLat(lat);
                  setNewPinLng(lng);
                  setStatusBanner(`ตั้งพิกัดจุดวงกลมที่จะปักหมุดใหม่ที่ ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                }}
                onAddVertexAtLatLng={handleAddVertexAtLatLng}
                onInsertVertexAt={handleInsertVertexAt}
                onMoveVertex={handleMoveVertex}
                onMovePlotByDelta={handleMovePlotByDelta}
                onDeleteVertexAt={handleDeleteVertexAt}
                onCreateNewPlotWithPoints={handleCreateNewPlotWithPoints}
                fullscreenSidePanel={
                  <div className="flex h-full min-h-0 flex-col gap-3 text-xs">
                    <div className="border-b border-[var(--border-hairline)] pb-2.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-paddy)]" />
                        {mapMode === 'VIEW'
                          ? 'โหมดดูแปลงนาและหมุดบริการ'
                          : mapMode === 'PIN_SERVICE'
                            ? 'โหมดปักหมุดบริการ'
                            : 'เครื่องมือวัดและแก้ขอบเขตแปลง'}
                      </span>
                      <h3 className="font-heading text-sm font-bold text-[var(--ink-primary)] mt-1">
                        {selectedPlot.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                        <span>
                          เจ้าของ: <strong className="text-[var(--ink-primary)]">{selectedPlot.ownerName}</strong>
                        </span>
                        <span className="font-medium tabular-nums">
                          {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว.
                        </span>
                      </div>
                      {selectedPlot.approvalStatus === 'REJECTED' && (
                        <div className="mt-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-2 text-[11px] text-rose-900 dark:text-rose-200 space-y-0.5">
                          <div className="font-bold">
                            ไม่ผ่านการอนุมัติ{selectedPlot.approvedBy ? ` (ผู้ตรวจ: ${selectedPlot.approvedBy})` : ''}
                          </div>
                          <div>
                            คอมเมนต์: {selectedPlot.pendingEditReason || 'กรุณาตรวจสอบขอบเขต/ขนาดแปลงอีกครั้ง'}
                          </div>
                        </div>
                      )}
                    </div>

                    {mapMode === 'MEASURE_PLOT' ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-stone-200 bg-stone-50 p-2">
                          <span className="font-bold text-stone-700">ขยับกรอบ:</span>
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

                        <form onSubmit={onSubmitManualSize} className="space-y-2.5">
                          <div className="grid grid-cols-3 gap-1.5">
                            <div>
                              <label className="block font-semibold text-stone-700">ไร่</label>
                              <Input density="compact"
                                type="number"
                                min={0}
                                disabled={!hasEditPermission}
                                value={manualRai}
                                onChange={(e) => setManualRai(Number(e.target.value))}
                                className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1 font-bold"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-stone-700">งาน</label>
                              <Input density="compact"
                                type="number"
                                min={0}
                                max={3}
                                disabled={!hasEditPermission}
                                value={manualNgan}
                                onChange={(e) => setManualNgan(Number(e.target.value))}
                                className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1 font-bold"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-stone-700">ตร.ว.</label>
                              <Input density="compact"
                                type="number"
                                min={0}
                                max={99}
                                disabled={!hasEditPermission}
                                value={manualWah}
                                onChange={(e) => setManualWah(Number(e.target.value))}
                                className="mt-0.5 w-full rounded border border-stone-300 px-2 py-1 font-bold"
                              />
                            </div>
                          </div>

                          <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2 text-[11px] text-stone-800 cursor-pointer">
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
                            <span className="font-semibold">
                              ล็อกขนาดตามตัวเลขที่ใส่ (กรอบไม่เปลี่ยนตาม)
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
                    ) : mapMode === 'PIN_SERVICE' ? (
                      compactPinServiceForm
                    ) : (
                      <div className="space-y-2.5">
                        <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] text-xs">
                          <div className="flex items-center justify-between py-2">
                            <span className="text-[var(--ink-muted)]">พันธุ์ข้าว</span>
                            <strong className="text-[var(--ink-primary)]">
                              {varietyNameMap[selectedPlot.riceVariety.toUpperCase()] ??
                                selectedPlot.riceVariety}
                            </strong>
                          </div>
                          <div className="flex items-center justify-between py-2">
                            <span className="text-[var(--ink-muted)]">พิกัดกลางแปลง</span>
                            <span className="font-mono text-[11px] text-[var(--ink-secondary)] tabular-nums">
                              {selectedPlotCenter.lat.toFixed(5)}, {selectedPlotCenter.lng.toFixed(5)}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => setMapMode('MEASURE_PLOT')}
                            className="w-full rounded-lg bg-[var(--accent-paddy)] py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--accent-paddy-hover)]"
                          >
                            เปิดเครื่องมือวัด / แก้ขนาดแปลงนี้
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReportingPlot(selectedPlot);
                              setPlotReportDetail('');
                            }}
                            className="w-full rounded-lg border border-[var(--border-hairline)] bg-transparent py-2 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                          >
                            รายงานแปลงนานี้
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-1 min-h-0 flex-col border-t border-[var(--border-hairline)] pt-2.5 space-y-2">
                      <div className="text-xs font-semibold text-[var(--ink-secondary)]">
                        เลือกแปลงนาอื่นอย่างรวดเร็ว
                      </div>
                      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pr-0.5">
                        {filteredMapPlots.map((p) => {
                          const isActive = p.id === selectedPlot.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => handleSelectPlot(p)}
                              className={`w-full px-2.5 py-2 text-left transition-colors border-l-2 ${
                                isActive
                                  ? 'border-l-[var(--accent-paddy)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-primary)]'
                                  : 'border-l-transparent bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]/70 hover:text-[var(--ink-primary)]'
                              }`}
                            >
                              <div className="truncate text-xs">{p.name}</div>
                              <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                                <span className="truncate">{p.ownerName}</span>
                                <span className="shrink-0 tabular-nums">
                                  {p.rai} ไร่ {p.ngan} งาน
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                }
                mapFloatingPanels={{
                  tools: (
                    <div className="space-y-2.5 text-xs">
                      <div className="border-b border-stone-100 pb-2">
                        <div className="font-heading text-xs font-bold text-stone-950 truncate">
                          {selectedPlot.name}
                        </div>
                        <div className="text-[11px] text-stone-600 mt-0.5">
                          เจ้าของ: <strong>{selectedPlot.ownerName}</strong> · {selectedPlot.rai} ไร่{' '}
                          {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว.
                        </div>
                        <div className="text-[10px] text-stone-500">
                          พิกัด: {selectedPlotCenter.lat.toFixed(5)}, {selectedPlotCenter.lng.toFixed(5)}
                        </div>
                        {selectedPlot.approvalStatus === 'REJECTED' && (
                          <div className="mt-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-2 text-[11px] text-rose-900 dark:text-rose-200 space-y-0.5">
                            <div className="font-bold">
                              ไม่ผ่านการอนุมัติ{selectedPlot.approvedBy ? ` (ผู้ตรวจ: ${selectedPlot.approvedBy})` : ''}
                            </div>
                            <div>
                              คอมเมนต์: {selectedPlot.pendingEditReason || 'กรุณาตรวจสอบขอบเขต/ขนาดแปลงอีกครั้ง'}
                            </div>
                          </div>
                        )}
                      </div>

                      {mapMode === 'MEASURE_PLOT' ? (
                        <div className="space-y-2">
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-[10.5px] font-medium text-emerald-950 flex items-center gap-1.5">
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                            <span>คลิกปักหมุด • ลากเลขมุม • กด + เพิ่มจุดกลางเส้น</span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-stone-200 bg-stone-50 p-1.5">
                            <span className="text-[10.5px] font-bold text-stone-700">ขยับกรอบ:</span>
                            <div className="flex flex-wrap gap-1">
                              <button
                                type="button"
                                disabled={!hasEditPermission}
                                onClick={() => handleShiftFrame(0.00015, 0, 'ทิศเหนือ')}
                                className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[10px] font-bold hover:bg-stone-100 disabled:opacity-40"
                              >
                                เหนือ
                              </button>
                              <button
                                type="button"
                                disabled={!hasEditPermission}
                                onClick={() => handleShiftFrame(-0.00015, 0, 'ทิศใต้')}
                                className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[10px] font-bold hover:bg-stone-100 disabled:opacity-40"
                              >
                                ใต้
                              </button>
                              <button
                                type="button"
                                disabled={!hasEditPermission}
                                onClick={() => handleShiftFrame(0, -0.00015, 'ทิศตะวันตก')}
                                className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[10px] font-bold hover:bg-stone-100 disabled:opacity-40"
                              >
                                ตก
                              </button>
                              <button
                                type="button"
                                disabled={!hasEditPermission}
                                onClick={() => handleShiftFrame(0, 0.00015, 'ทิศตะวันออก')}
                                className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[10px] font-bold hover:bg-stone-100 disabled:opacity-40"
                              >
                                ออก
                              </button>
                            </div>
                          </div>
                          <form onSubmit={onSubmitManualSize} className="space-y-1.5">
                            <div className="grid grid-cols-3 gap-1.5">
                              <div>
                                <label className="block text-[10px] font-bold text-stone-700">ไร่</label>
                                <input
                                  type="number"
                                  min={0}
                                  disabled={!hasEditPermission}
                                  value={manualRai}
                                  onChange={(e) => setManualRai(Number(e.target.value))}
                                  className="w-full rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-900 disabled:opacity-50"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-stone-700">งาน</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={3}
                                  disabled={!hasEditPermission}
                                  value={manualNgan}
                                  onChange={(e) => setManualNgan(Number(e.target.value))}
                                  className="w-full rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-900 disabled:opacity-50"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-stone-700">ตร.ว.</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={99}
                                  disabled={!hasEditPermission}
                                  value={manualWah}
                                  onChange={(e) => setManualWah(Number(e.target.value))}
                                  className="w-full rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-900 disabled:opacity-50"
                                />
                              </div>
                            </div>
                            <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2 text-[11px] text-stone-800 cursor-pointer">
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
                              <span className="font-semibold">
                                ล็อกขนาดตามตัวเลขที่ใส่ (กรอบไม่เปลี่ยนตาม)
                              </span>
                            </label>
                            <button
                              type="submit"
                              disabled={!hasEditPermission}
                              className="w-full rounded-lg bg-emerald-800 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-900 disabled:opacity-40"
                            >
                              บันทึกขนาดพื้นที่
                            </button>
                          </form>
                          {/* ตัวเลือกสีประจำแปลง */}
                          <div className="space-y-1.5 border-t border-stone-200 pt-2">
                            <div className="text-[10.5px] font-bold text-stone-800">สีแปลงนา</div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="color"
                                aria-label="เลือกสีแปลงนา"
                                disabled={!hasEditPermission}
                                value={selectedPlot.color || '#1b5e20'}
                                onChange={(e) => handleUpdatePlotColor(e.target.value)}
                                className="h-7 w-8 cursor-pointer rounded border border-stone-300 p-0.5 disabled:opacity-40"
                              />
                              {PRESET_PLOT_COLORS.map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  aria-label={`เลือกสี ${hex}`}
                                  disabled={!hasEditPermission}
                                  onClick={() => handleUpdatePlotColor(hex)}
                                  className={`h-6 w-6 rounded-full border-2 transition hover:scale-110 disabled:opacity-40 ${
                                    selectedPlot.color === hex
                                      ? 'border-stone-900'
                                      : 'border-white shadow-xs'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>
                          {(plotEditHistoryByPlotId[selectedPlot.id] ?? []).length > 0 && (
                            <div className="border-t border-stone-200 pt-2 space-y-1">
                              <div className="flex items-center justify-between text-[10.5px] font-bold text-stone-800">
                                <span>ประวัติการแก้ไขล่าสุด:</span>
                                <span className="text-[10px] font-medium text-stone-500">
                                  สูงสุด 10 รายการ
                                </span>
                              </div>
                              <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
                                {(plotEditHistoryByPlotId[selectedPlot.id] ?? [])
                                  .slice(0, 10)
                                  .map((entry) => (
                                  <div
                                    key={entry.historyId}
                                    className="flex items-center justify-between gap-2 rounded border border-stone-200 bg-stone-50 px-2 py-1 text-[10px]"
                                  >
                                    <div className="min-w-0 truncate">
                                      <strong>{entry.editedBy}</strong> · {entry.changeSummary}
                                    </div>
                                    {hasEditPermission && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleRollbackPlot(selectedPlot.id, entry.historyId)
                                        }
                                        className="shrink-0 rounded border border-emerald-300 bg-white px-1.5 py-0.5 font-bold text-emerald-900 hover:bg-emerald-50"
                                      >
                                        ย้อนกลับ
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : mapMode === 'PIN_SERVICE' ? (
                        compactPinServiceForm
                      ) : (
                        <div className="space-y-2">
                          <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] text-xs">
                            <div className="flex items-center justify-between py-1.5">
                              <span className="text-[var(--ink-muted)]">พันธุ์ข้าว</span>
                              <strong className="text-[var(--ink-primary)]">
                                {varietyNameMap[selectedPlot.riceVariety.toUpperCase()] ??
                                  selectedPlot.riceVariety}
                              </strong>
                            </div>
                            <div className="py-2 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[var(--ink-muted)]">สถานะแปลงสด</span>
                                {hasEditPermission ? (
                                  <select
                                    aria-label="อัปเดตสถานะแปลงสด"
                                    value={selectedPlot.liveStatus ?? 'IDLE'}
                                    onChange={(e) =>
                                      void handleUpdatePlotLiveStatus(selectedPlot.id, {
                                        liveStatus: e.target.value as PlotLiveStatus,
                                        liveStatusNote: selectedPlot.liveStatusNote,
                                        liveSteps: selectedPlot.liveSteps,
                                      })
                                    }
                                    className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2 py-1 text-[11px] font-bold text-[var(--ink-primary)]"
                                  >
                                    <option value="IDLE">ปกติ / ว่าง</option>
                                    <option value="WORKING">🟢 กำลังทำงาน</option>
                                    <option value="CONSULTING">🔵 กำลังปรึกษา</option>
                                    <option value="MEETING">🟡 กำลังประชุม</option>
                                    <option value="BUSY">🔴 ไม่ว่าง</option>
                                  </select>
                                ) : (
                                  <strong className="text-[var(--ink-primary)]">
                                    {selectedPlot.liveStatus === 'WORKING'
                                      ? '🟢 กำลังทำงาน'
                                      : selectedPlot.liveStatus === 'CONSULTING'
                                      ? '🔵 กำลังปรึกษา'
                                      : selectedPlot.liveStatus === 'MEETING'
                                      ? '🟡 กำลังประชุม'
                                      : selectedPlot.liveStatus === 'BUSY'
                                      ? '🔴 ไม่ว่าง'
                                      : 'ปกติ'}
                                  </strong>
                                )}
                              </div>
                              <WorkflowStepList
                                steps={selectedPlot.liveSteps ?? []}
                                canEdit={hasEditPermission}
                                compact
                                onAddStep={async (title, reason) => {
                                  const nextSteps = [
                                    ...(selectedPlot.liveSteps ?? []),
                                    {
                                      id: `STP-${Date.now().toString().slice(-6)}`,
                                      title,
                                      reason,
                                      status: 'IN_PROGRESS' as const,
                                      createdBy: activeActor.name.split(' (')[0],
                                      createdAt: new Date().toISOString(),
                                    },
                                  ];
                                  await handleUpdatePlotLiveStatus(selectedPlot.id, {
                                    liveStatus: selectedPlot.liveStatus ?? 'WORKING',
                                    liveStatusNote: selectedPlot.liveStatusNote,
                                    liveSteps: nextSteps,
                                  });
                                }}
                                onToggleStepStatus={async (stepId, nextStatus) => {
                                  const nextSteps = (selectedPlot.liveSteps ?? []).map((s) =>
                                    s.id === stepId ? { ...s, status: nextStatus } : s
                                  );
                                  await handleUpdatePlotLiveStatus(selectedPlot.id, {
                                    liveStatus: selectedPlot.liveStatus ?? 'WORKING',
                                    liveStatusNote: selectedPlot.liveStatusNote,
                                    liveSteps: nextSteps,
                                  });
                                }}
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMapMode('MEASURE_PLOT')}
                            className="w-full rounded-lg bg-[var(--accent-paddy)] py-2 text-xs font-bold text-white transition-colors hover:bg-[var(--accent-paddy-hover)]"
                          >
                            เปิดเครื่องมือวัด / แก้ขนาดแปลงนี้
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReportingPlot(selectedPlot);
                              setPlotReportDetail('');
                            }}
                            className="w-full rounded-lg border border-[var(--border-hairline)] bg-transparent py-2 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
                          >
                            รายงานแปลงนานี้
                          </button>
                        </div>
                      )}
                    </div>
                  ),
                  plots: (
                    <div className="space-y-2.5 text-xs">
                      {myPlots.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[11px] font-bold text-emerald-900">แปลงนาของท่าน</div>
                          {myPlots.map((plot) => (
                            <button
                              key={plot.id}
                              type="button"
                              onClick={() => handleSelectPlot(plot)}
                              className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition flex items-center gap-2 ${
                                plot.id === selectedPlot.id
                                  ? 'border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700'
                                  : 'border-stone-200 bg-white hover:bg-stone-50'
                              }`}
                            >
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: plot.color || '#1b5e20' }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="truncate font-bold text-stone-900">{plot.name}</div>
                                <div className="text-[10px] text-stone-600">
                                  {formatDynamicThaiArea(plot.rai, plot.ngan, plot.wah)}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-stone-700 dark:text-stone-200">
                            รายการแปลงนาสมาชิกท่านอื่น ({otherPlots.length})
                          </span>
                          <select
                            aria-label="ตั้งระยะการแสดงแปลงนาคนอื่น"
                            value={otherPlotMaxDistanceKm}
                            onChange={(e) => setOtherPlotMaxDistanceKm(e.target.value)}
                            className="rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-1.5 py-0.5 text-[11px] font-bold text-stone-800 dark:text-stone-200"
                          >
                            <option value="ALL">ทุกระยะ</option>
                            <option value="1">≤ 1 กม.</option>
                            <option value="3">≤ 3 กม.</option>
                            <option value="5">≤ 5 กม.</option>
                            <option value="10">≤ 10 กม.</option>
                            <option value="30">≤ 30 กม.</option>
                          </select>
                        </div>
                        {otherPlots.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-stone-300 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/40 px-2.5 py-2 text-[11px] text-stone-600 dark:text-stone-400">
                            ไม่พบแปลงนาที่ตรงกับเงื่อนไข
                            <button
                              type="button"
                              onClick={() => {
                                setMapSearchQuery('');
                                setOtherPlotMaxDistanceKm('ALL');
                                setVarietyFilter('ALL');
                              }}
                              className="ml-1.5 font-bold text-emerald-800 dark:text-emerald-400 underline"
                            >
                              ล้างตัวกรอง
                            </button>
                          </div>
                        ) : (
                          otherPlots.map((plot) => {
                            const distKm = otherPlotDistanceMap[plot.id];
                            return (
                              <button
                                key={plot.id}
                                type="button"
                                onClick={() => handleSelectPlot(plot)}
                                className={`w-full rounded-lg border px-2.5 py-1.5 text-left transition flex items-center gap-2 ${
                                  plot.id === selectedPlot.id
                                    ? 'border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700'
                                    : 'border-stone-200 bg-stone-50/70 hover:bg-white'
                                }`}
                              >
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: plot.color || '#1b5e20' }}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="truncate font-bold text-stone-900">{plot.name}</div>
                                  <div className="text-[11px] text-stone-600">
                                    {plot.ownerName} • {formatDynamicThaiArea(plot.rai, plot.ngan, plot.wah)}
                                    {distKm !== undefined && ` • ${distKm.toFixed(1)} กม.`}
                                  </div>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  ),
                  services: (
                    <div className="space-y-1.5 text-xs">
                      <div className="rounded-lg border border-amber-200 bg-amber-50/75 px-2.5 py-1.5 text-[10.5px] leading-snug text-amber-950">
                        ในโหมด <strong>&ldquo;ปักหมุด&rdquo;</strong> สามารถลากย้ายหมุดบริการบนแผนที่ได้ หรือคลิกหมุดเพื่อแก้ไข/ย้ายตำแหน่ง
                      </div>
                      <div className="text-[11px] font-bold text-stone-700">
                        ทะเบียนโรงสีและบริการชุมชน
                      </div>
                      {approvedPins.map((pin) => {
                        const meta = PIN_CATEGORY_META[pin.category];
                        const canEditPin = canEditServicePin(activeActor, pin);
                        return (
                          <div
                            key={pin.id}
                            className={`w-full rounded-lg border px-2.5 py-2 transition space-y-1 ${
                              selectedPin?.id === pin.id
                                ? 'border-emerald-700 bg-emerald-50/60 ring-1 ring-emerald-700'
                                : 'border-stone-200 bg-white hover:bg-stone-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPinId(pin.id);
                                setPinDetailModalOpen(true);
                              }}
                              className="w-full text-left space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[9.5px] font-bold ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                                >
                                  {pin.categoryLabel}
                                </span>
                                <span className="text-[10.5px] font-bold text-amber-800">
                                  {pin.priceRate}
                                </span>
                              </div>
                              <div className="font-bold text-stone-900 truncate">{pin.name}</div>
                              <div className="text-[10px] text-stone-500 line-clamp-1">
                                {pin.description}
                              </div>
                            </button>
                            {canEditPin && (
                              <div className="flex justify-end pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => openEditPinModal(pin)}
                                  className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-900 hover:bg-emerald-100"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  <span>แก้ไข</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ),
                }}
              />
              </div>
            </div>
          </div>

          {/* แถบสรุปย่อด้านล่างสำหรับมือถือ (< lg) กดกาง/พับแผงข้อมูลได้ลื่น (วางใต้แผนที่ในโหมดวัด/ปักหมุดเพื่อไม่บังแถบเครื่องมือ) */}
          {!mobileToolOpen && (
            <div
              className={
                mapMode === 'VIEW'
                  ? 'lg:hidden fixed inset-x-3 bottom-16 z-30'
                  : 'lg:hidden'
              }
            >
              <button
                type="button"
                onClick={() => setMobileToolOpen(true)}
                className="flex w-full min-h-[48px] items-center justify-between gap-2 rounded-2xl border border-stone-300 dark:border-stone-700 bg-white/95 dark:bg-[#141c17]/95 px-3.5 py-2.5 text-left shadow-lg backdrop-blur-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-stone-950 dark:text-stone-100">
                    {selectedPlot.name}
                  </div>
                  <div className="truncate text-[11px] text-stone-600 dark:text-stone-400">
                    {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว. • {varietyNameMap[selectedPlot.riceVariety.toUpperCase()] ?? selectedPlot.riceVariety}
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-bold text-white">
                  <span>{mapMode === 'VIEW' ? 'ดูข้อมูล' : mapMode === 'MEASURE_PLOT' ? 'เครื่องมือวัด' : 'ฟอร์มปักหมุด'}</span>
                  <ChevronDown className="h-3.5 w-3.5 rotate-180" />
                </span>
              </button>
            </div>
          )}

          {/* ฝั่งขวา 4 คอลัมน์ (บนมือถือเป็น Bottom Sheet พับได้) */}
          <div
            className={`lg:col-span-4 space-y-4 ${
              mobileToolOpen
                ? 'fixed inset-x-2 bottom-16 z-40 max-h-[68vh] overflow-y-auto rounded-2xl border border-stone-300 dark:border-stone-700 bg-stone-50/98 dark:bg-[#0f1512]/98 p-3 shadow-2xl backdrop-blur-sm lg:static lg:inset-auto lg:z-auto lg:max-h-none lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none'
                : 'hidden lg:block'
            }`}
          >
            {/* แถบหัวพับ Bottom Sheet เฉพาะมือถือ */}
            <div className="lg:hidden sticky top-0 z-10 -mx-1 -mt-1 mb-2 flex items-center justify-between gap-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#141c17] px-3 py-2 shadow-2xs">
              <span className="truncate text-xs font-bold text-stone-900 dark:text-stone-100">
                {selectedPlot.name}
              </span>
              <button
                type="button"
                onClick={() => setMobileToolOpen(false)}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2.5 py-1 text-xs font-bold text-stone-800 dark:text-stone-200"
              >
                <span>พับแผง</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* PANEL 0 / A / B: หน้าปกติ (ดูแปลง+บริการ) / ปักหมุดบริการ / วัดพื้นที่แปลงนา */}
            {mapMode === 'VIEW' ? (
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#121714] p-4 sm:p-5 shadow-2xs space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-stone-100 dark:border-stone-800">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400">
                      หน้าปกติ · ดูแปลงนาและหมุดบริการ
                    </span>
                    <h2 className="font-heading font-bold text-base text-stone-950 dark:text-stone-100 mt-0.5 truncate">
                      {selectedPlot.name}
                    </h2>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="ตัวเลือกเพิ่มเติมของแปลงนา"
                        className="inline-flex min-h-[40px] min-w-[40px] sm:min-h-[32px] sm:min-w-[32px] shrink-0 items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <a
                          href={buildGoogleMapsDirectionsUrl(
                            selectedPlotCenter.lat,
                            selectedPlotCenter.lng
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2"
                        >
                          <ExternalLink className="h-4 w-4" />
                          <span>นำทาง GPS ไปแปลงนา</span>
                        </a>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() => {
                          setReportingPlot(selectedPlot);
                          setPlotReportDetail('');
                        }}
                        className="text-amber-800 dark:text-amber-300"
                      >
                        <AlertTriangle className="h-4 w-4" />
                        <span>รายงานแปลงนานี้</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div className="space-y-1 text-stone-700 dark:text-stone-300">
                  <div>
                    เจ้าของแปลง: <strong className="text-stone-900 dark:text-stone-100">{selectedPlot.ownerName}</strong>
                  </div>
                  <div>
                    พันธุ์ข้าว:{' '}
                    <strong className="text-emerald-900 dark:text-emerald-400">
                      {varietyNameMap[selectedPlot.riceVariety.toUpperCase()] ??
                        selectedPlot.riceVariety}
                    </strong>{' '}
                    · {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว.
                  </div>
                  <div className="text-[11px] text-stone-600 dark:text-stone-400 tabular-nums">
                    พิกัด GPS: {selectedPlotCenter.lat.toFixed(5)}, {selectedPlotCenter.lng.toFixed(5)}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <Link
                    href={`/checklists?plotId=${selectedPlot.id}`}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-lg bg-emerald-800 px-2 py-2 text-xs font-bold text-white transition-all duration-150 active:scale-[0.97] hover:bg-emerald-900"
                  >
                    <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                    <span>บันทึก</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMapMode('MEASURE_PLOT')}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-2 text-xs font-bold text-stone-800 dark:text-stone-200 transition-all duration-150 active:scale-[0.97] hover:bg-stone-50 dark:hover:bg-stone-800"
                  >
                    <Ruler className="h-3.5 w-3.5 shrink-0" />
                    <span>วัด/แก้</span>
                  </button>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${selectedPlotCenter.lat.toFixed(6)},${selectedPlotCenter.lng.toFixed(6)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 px-2 py-2 text-xs font-bold text-sky-900 dark:text-sky-200 hover:bg-sky-100"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>นำทาง GPS</span>
                  </a>
                </div>
                {selectedPlot.approvalStatus === 'REJECTED' && (
                  <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-2 text-[11px] text-rose-900 dark:text-rose-200 space-y-0.5">
                    <div className="font-bold">
                      ไม่ผ่านการอนุมัติ{selectedPlot.approvedBy ? ` (ผู้ตรวจ: ${selectedPlot.approvedBy})` : ''}
                    </div>
                    <div>
                      คอมเมนต์: {selectedPlot.pendingEditReason || 'กรุณาตรวจสอบขอบเขต/ขนาดแปลงอีกครั้ง'}
                    </div>
                  </div>
                )}
              </div>
            ) : mapMode === 'PIN_SERVICE' ? (
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4">
                <div className="pb-3 border-b border-stone-100">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-800">
                      ปักหมุดง่ายใน 3 ขั้นตอน
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapMode('VIEW')}
                      className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-md border border-stone-300 bg-stone-50 px-3 py-2 sm:px-2 sm:py-0.5 text-xs sm:text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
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
                        <Input density="compact"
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
                        <Input density="compact"
                          type="number"
                          step="0.00001"
                          value={newPinLat}
                          onChange={(e) => setNewPinLat(Number(e.target.value) || 18.2288)}
                          className="mt-0.5 w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-stone-900"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-stone-700">ลองจิจูด</label>
                        <Input density="compact"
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
                    <Input
                      type="text"
                      required
                      value={newPinName}
                      onChange={(e) => setNewPinName(e.target.value)}
                      placeholder="ชื่อบริการ เช่น รถไถพี่หนาน ม.9 / โรงสีบ้านทุ่ง"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="text"
                        required
                        value={newPinPriceRate}
                        onChange={(e) => setNewPinPriceRate(e.target.value)}
                        placeholder="ค่าบริการ เช่น 500 บ./ชม."
                        className="w-full px-3 py-2.5 rounded-xl border border-amber-300 bg-amber-50/40 font-bold text-amber-950 text-sm"
                      />
                      <Input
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

                    <Input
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

                    <Textarea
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
                    <span className="text-[11px] font-bold text-amber-800">
                      เครื่องมือปรับปรุงขอบเขตแปลงนา &amp; ข้อมูลแปลง
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapMode('VIEW')}
                      className="inline-flex min-h-[44px] sm:min-h-0 items-center gap-1 rounded-md border border-stone-300 bg-stone-50 px-3 py-2 sm:px-2 sm:py-0.5 text-xs sm:text-[11px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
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
                  {selectedPlot.approvalStatus === 'REJECTED' && (
                    <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-2 text-[11px] text-rose-900 dark:text-rose-200 space-y-0.5">
                      <div className="font-bold">
                        ไม่ผ่านการอนุมัติ{selectedPlot.approvedBy ? ` (ผู้ตรวจ: ${selectedPlot.approvedBy})` : ''}
                      </div>
                      <div>
                        คอมเมนต์: {selectedPlot.pendingEditReason || 'กรุณาตรวจสอบขอบเขต/ขนาดแปลงอีกครั้ง'}
                      </div>
                    </div>
                  )}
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
                      className="inline-flex flex-1 min-h-[40px] sm:min-h-[34px] items-center justify-center gap-1 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>นำทาง GPS</span>
                    </a>
                    <Link
                      href={`/checklists?plotId=${selectedPlot.id}`}
                      className="inline-flex flex-1 min-h-[40px] sm:min-h-[34px] items-center justify-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/60 px-2.5 py-1.5 text-xs font-bold text-emerald-950 dark:text-emerald-200 hover:bg-emerald-100"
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
                  className="w-full min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-800 py-2.5 sm:py-2 font-bold text-white hover:bg-emerald-900 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                  <span>เพิ่มหมุดมุมแปลงนา (+1 จุด) หรือคลิกบนแผนที่</span>
                </button>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={!hasEditPermission || undoCount === 0}
                    onClick={handleUndoPin}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1 rounded-md border border-stone-300 bg-stone-50 py-2 sm:py-1.5 font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>เลิกทำ</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasEditPermission || redoCount === 0}
                    onClick={handleRedoPin}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1 rounded-md border border-stone-300 bg-stone-50 py-2 sm:py-1.5 font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-40"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                    <span>ทำซ้ำ</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasEditPermission || selectedPlot.points.length <= 3}
                    onClick={handleRemoveLastPin}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1 rounded-md border border-rose-200 bg-rose-50 py-2 sm:py-1.5 font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ลบจุดล่าสุด</span>
                  </button>
                </div>

                <details className="rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/60 px-3 py-2">
                  <summary className="cursor-pointer list-none flex items-center justify-between text-xs font-semibold text-stone-700 dark:text-stone-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Move className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400" />
                      <span>ขยับกรอบทั้งแปลง (เหนือ/ใต้/ตก/ออก)</span>
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-stone-500" />
                  </summary>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0.00015, 0, 'ทิศเหนือ')}
                      className="min-h-[40px] sm:min-h-[32px] rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 text-xs font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      เหนือ
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(-0.00015, 0, 'ทิศใต้')}
                      className="min-h-[40px] sm:min-h-[32px] rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 text-xs font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      ใต้
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0, -0.00015, 'ทิศตะวันตก')}
                      className="min-h-[40px] sm:min-h-[32px] rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 text-xs font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      ตก
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0, 0.00015, 'ทิศตะวันออก')}
                      className="min-h-[40px] sm:min-h-[32px] rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 py-1 text-xs font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      ออก
                    </button>
                  </div>
                </details>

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
                      <Input density="compact"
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
                      <Input density="compact"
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
                      <Input density="compact"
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
                      className="min-h-[44px] sm:min-h-0 rounded border border-stone-300 bg-white px-3 py-2 sm:px-2 sm:py-1 font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      -1 ไร่
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(1, 0)}
                      className="min-h-[44px] sm:min-h-0 rounded border border-emerald-300 bg-emerald-50 px-3 py-2 sm:px-2 sm:py-1 font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-40"
                    >
                      +1 ไร่
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(0, -1)}
                      className="min-h-[44px] sm:min-h-0 rounded border border-stone-300 bg-white px-3 py-2 sm:px-2 sm:py-1 font-bold hover:bg-stone-100 disabled:opacity-40"
                    >
                      -1 งาน
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(0, 1)}
                      className="min-h-[44px] sm:min-h-0 rounded border border-emerald-300 bg-emerald-50 px-3 py-2 sm:px-2 sm:py-1 font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-40"
                    >
                      +1 งาน
                    </button>
                  </div>

                  {/* ตัวเลือกสีประจำแปลง (พับไว้เมื่อไม่ใช้) */}
                  <details className="rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/60 px-3 py-2">
                    <summary className="cursor-pointer list-none flex items-center justify-between text-xs font-semibold text-stone-700 dark:text-stone-300">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="inline-block h-3.5 w-3.5 rounded-full border border-stone-300"
                          style={{ backgroundColor: selectedPlot.color || '#1b5e20' }}
                        />
                        <span>สีกรอบแปลงนา</span>
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-stone-500" />
                    </summary>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <input
                        type="color"
                        disabled={!hasEditPermission}
                        value={selectedPlot.color || '#1b5e20'}
                        onChange={(e) => handleUpdatePlotColor(e.target.value)}
                        className="h-8 w-9 cursor-pointer rounded border border-stone-300 p-0.5 disabled:opacity-40"
                      />
                      {PRESET_PLOT_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          disabled={!hasEditPermission}
                          onClick={() => handleUpdatePlotColor(hex)}
                          className={`h-7 w-7 rounded-full border-2 transition hover:scale-110 disabled:opacity-40 ${
                            selectedPlot.color === hex ? 'border-stone-900 dark:border-white' : 'border-white shadow-xs'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </details>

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

                  {pendingSizeRequests.some((r) => r.plotId === selectedPlot.id) && (() => {
                    const pendingReq = pendingSizeRequests.find((r) => r.plotId === selectedPlot.id)!;
                    return (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                        <strong>รออนุมัติปรับขนาดแปลง:</strong> {pendingReq.rai} ไร่ {pendingReq.ngan} งาน {pendingReq.wah} ตร.ว.
                        <span className="block text-[10px] text-amber-800 mt-0.5">
                          เกษตรกรและผู้อื่นจะยังเห็นขนาดเดิมก่อนปรับ จนกว่าสมาชิก/ผู้บริหารกลุ่มหรือแอดมินจะกดอนุมัติ
                        </span>
                      </div>
                    );
                  })()}

                  {activeActor.role !== 'FARMER' && (
                    <label className="flex items-start gap-2 rounded-lg border border-stone-200 bg-stone-50 p-2 text-[11px] text-stone-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={requireApprovalBeforePublish}
                        onChange={(e) => setRequireApprovalBeforePublish(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-emerald-800"
                      />
                      <span>
                        <strong className="block text-stone-900">ส่งขอยืนยันอนุมัติก่อนเผยแพร่ให้คนอื่นเห็น</strong>
                        <span className="block text-[10px] text-stone-600">
                          {requireApprovalBeforePublish
                            ? 'คนอื่นจะยังเห็นขนาดเดิมจนกว่าจะกดอนุมัติในหน้า /admin'
                            : 'บันทึกทับแปลงจริงและแสดงผลให้ทุกคนเห็นทันที'}
                        </span>
                      </span>
                    </label>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    disabled={!hasEditPermission}
                    className="w-full"
                  >
                    {activeActor.role === 'FARMER' || requireApprovalBeforePublish
                      ? 'ส่งขอยืนยันปรับขนาดแปลง (รออนุมัติ)'
                      : 'บันทึกขนาดพื้นที่เพาะปลูกทันที'}
                  </Button>
                </form>

                {/* ประวัติการแก้ไขแปลงนา & ปุ่มย้อนกลับ (พับไว้เป็นค่าเริ่มต้น) */}
                <details className="mt-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/50 px-3 py-2.5">
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-2">
                    <span className="font-heading text-xs font-bold text-stone-900 dark:text-stone-100 inline-flex items-center gap-1.5">
                      <RotateCcw className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>ประวัติการแก้ไขและย้อนกลับ</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600 dark:text-stone-400">
                      <span>{Math.min((plotEditHistoryByPlotId[selectedPlot.id] ?? []).length, 10)} รายการ (ล่าสุด 10)</span>
                      <ChevronDown className="h-3.5 w-3.5" />
                    </span>
                  </summary>
                  <div className="mt-2.5">
                    {(plotEditHistoryByPlotId[selectedPlot.id] ?? []).length === 0 ? (
                      <div className="rounded-lg border border-dashed border-stone-200 bg-stone-50 px-3 py-2.5 text-[11px] text-stone-600">
                        ยังไม่มีประวัติการแก้ไขแปลงนานี้ (เมื่อมีการแก้ขอบเขต ขนาด หรือสี ระบบจะบันทึกไว้ให้ย้อนกลับอัตโนมัติ)
                      </div>
                    ) : (
                      <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                        {(plotEditHistoryByPlotId[selectedPlot.id] ?? []).slice(0, 10).map((entry) => (
                          <div
                            key={entry.historyId}
                            className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-[11px] space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-stone-900 dark:text-stone-100 truncate">
                                {entry.editedBy}
                                {entry.editedByRole ? ` (${entry.editedByRole})` : ''}
                              </span>
                              <span className="shrink-0 text-[10px] text-stone-600 dark:text-stone-400">
                                {entry.createdAt.slice(0, 16).replace('T', ' ')}
                              </span>
                            </div>
                            <div className="text-stone-700 dark:text-stone-300">
                              {entry.changeSummary || 'แก้ไขข้อมูลแปลงนา'}
                              {entry.snapshot.rai !== undefined && (
                                <span className="ml-1.5 font-semibold text-emerald-800 dark:text-emerald-400">
                                  • {entry.snapshot.rai} ไร่ {entry.snapshot.ngan ?? 0} งาน{' '}
                                  {entry.snapshot.wah ?? 0} ตร.ว.
                                </span>
                              )}
                            </div>
                            {hasEditPermission && (
                              <div className="pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => void handleRollbackPlot(selectedPlot.id, entry.historyId)}
                                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-50"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>ย้อนกลับเป็นเวอร์ชันนี้</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </details>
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
                    className="inline-flex min-h-[36px] items-center gap-1 text-xs font-bold text-emerald-800 dark:text-emerald-400 hover:underline"
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    <span>บันทึกการทำนา</span>
                  </Link>
                </div>

                {myPlots.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/50 p-3 text-xs text-stone-600 dark:text-stone-400">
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
                              ? 'border-stone-300 dark:border-stone-700 border-l-4 border-l-emerald-700 bg-stone-50 dark:bg-stone-900/70'
                              : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/30 hover:bg-stone-50 dark:hover:bg-stone-800/60'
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
                              {formatDynamicThaiArea(plot.rai, plot.ngan, plot.wah)} • {varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. รายการแปลงนาสมาชิกท่านอื่นบนแผนที่ */}
              <div className="border-t border-stone-100 dark:border-stone-800 pt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading text-xs font-bold text-stone-700 dark:text-stone-200">
                    รายการแปลงนาสมาชิกท่านอื่น ({otherPlots.length})
                  </h3>
                  <Link
                    href="/community"
                    className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400 hover:underline"
                  >
                    ดูทะเบียนสมาชิก
                  </Link>
                </div>

                {/* ตั้งระยะการแสดงแปลงนาคนอื่น + คำค้นปัจจุบัน */}
                <div className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/80 dark:bg-stone-900/50 px-2.5 py-1.5">
                  <label htmlFor="other-plot-distance-select" className="text-[11px] font-bold text-stone-700 dark:text-stone-300 whitespace-nowrap">
                    ระยะการแสดง:
                  </label>
                  <select
                    id="other-plot-distance-select"
                    value={otherPlotMaxDistanceKm}
                    onChange={(e) => setOtherPlotMaxDistanceKm(e.target.value)}
                    className="flex-1 rounded-md border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 px-2 py-1 text-xs font-bold text-stone-900 dark:text-stone-100 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="ALL">ทุกระยะ</option>
                    <option value="1">ไม่เกิน 1 กม.</option>
                    <option value="3">ไม่เกิน 3 กม.</option>
                    <option value="5">ไม่เกิน 5 กม.</option>
                    <option value="10">ไม่เกิน 10 กม.</option>
                    <option value="30">ไม่เกิน 30 กม.</option>
                  </select>
                </div>

                {mapSearchQuery.trim() && !isSearchCoordOrLink && (
                  <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-900 dark:text-emerald-300">
                    <span className="truncate">
                      กำลังแสดงตามชื่อที่หา: <strong>&ldquo;{mapSearchQuery.trim()}&rdquo;</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapSearchQuery('')}
                      className="shrink-0 font-bold underline"
                    >
                      ล้าง
                    </button>
                  </div>
                )}

                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {otherPlots.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-stone-300 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/40 p-3 text-center text-xs text-stone-600 dark:text-stone-400 space-y-1.5">
                      <div>ไม่พบแปลงนาสมาชิกท่านอื่นที่ตรงกับเงื่อนไข</div>
                      <button
                        type="button"
                        onClick={() => {
                          setMapSearchQuery('');
                          setOtherPlotMaxDistanceKm('ALL');
                          setVarietyFilter('ALL');
                        }}
                        className="rounded-md border border-emerald-700 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:border-emerald-500 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      >
                        ล้างคำค้นและระยะ
                      </button>
                    </div>
                  ) : (
                    otherPlots.map((plot) => {
                      const isSelected = plot.id === selectedPlot.id;
                      const distKm = otherPlotDistanceMap[plot.id];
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
                              {plot.ownerName} • {formatDynamicThaiArea(plot.rai, plot.ngan, plot.wah)}
                              {distKm !== undefined && ` • ${distKm.toFixed(1)} กม.`}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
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
                  onClick={() => {
                    setSelectedPinId(pin.id);
                    setPinDetailModalOpen(true);
                  }}
                  className={`overflow-hidden rounded-xl border text-left transition-colors active:!transform-none ${
                    isSelected
                      ? 'border-[var(--accent-paddy)] bg-[var(--surface-subtle)] ring-1 ring-[var(--accent-paddy)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-card)] hover:border-[var(--border-strong)] hover:shadow-xs'
                  }`}
                >
                  <div className="aspect-video w-full overflow-hidden bg-[var(--surface-subtle)]">
                    <img
                      src={imgUrl}
                      alt={pin.name}
                      className="h-full w-full object-cover"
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
                  <Textarea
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
          <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4">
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
                  <Input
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
                    <Input
                      type="text"
                      required
                      value={editPinPriceRate}
                      onChange={(e) => setEditPinPriceRate(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-800 mb-1">เบอร์ติดต่อ</label>
                    <Input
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
                  <Input
                    type="text"
                    value={editPinOwner}
                    onChange={(e) => setEditPinOwner(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1">รายละเอียดเพิ่มเติม</label>
                  <Textarea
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
          <div className="fixed inset-0 z-[1350] flex items-center justify-center bg-black/50 p-4">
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

        {/* Modal รายงานแปลงนา (ส่งเข้าศูนย์แจ้งปัญหา & หน้าแอดมิน/ประธานตรวจสอบ) */}
        {reportingPlot && (
          <div className="fixed inset-0 z-[1350] flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl border border-amber-300 bg-white p-5 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-base font-bold text-stone-950">
                    รายงาน / แจ้งตรวจสอบแปลงนา
                  </h3>
                  <p className="text-xs text-stone-600 mt-0.5">
                    แปลง: <strong>{reportingPlot.name}</strong> (เจ้าของ: {reportingPlot.ownerName})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReportingPlot(null)}
                  className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitPlotReport} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-stone-800 mb-1">สาเหตุที่รายงานแปลงนา</label>
                  <select
                    value={plotReportReason}
                    onChange={(e) => setPlotReportReason(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                  >
                    <option value="ขนาดพื้นที่/แนวเขตแปลงนาไม่ตรงความจริง">
                      ขนาดพื้นที่/แนวเขตแปลงนาไม่ตรงความจริง
                    </option>
                    <option value="พิกัดแปลงนาซ้อนทับกับแปลงอื่น">
                      พิกัดแปลงนาซ้อนทับกับแปลงอื่น
                    </option>
                    <option value="ชื่อพันธุ์ข้าวหรือข้อมูลเจ้าของไม่ถูกต้อง">
                      ชื่อพันธุ์ข้าวหรือข้อมูลเจ้าของไม่ถูกต้อง
                    </option>
                    <option value="ขอให้คณะกรรมการลงพื้นที่ตรวจสอบแปลงนา">
                      ขอให้คณะกรรมการลงพื้นที่ตรวจสอบแปลงนา
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1">รายละเอียดเพิ่มเติม</label>
                  <Textarea
                    rows={3}
                    value={plotReportDetail}
                    onChange={(e) => setPlotReportDetail(e.target.value)}
                    placeholder="ระบุรายละเอียดหรือจุดที่ต้องการให้ตรวจสอบ..."
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReportingPlot(null)}
                    className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-bold text-stone-700 hover:bg-stone-100"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-700"
                  >
                    ส่งรายงานแปลงนา
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Popup แสดงข้อมูลหมุดบริการทันทีเมื่อคลิกบนแผนที่หรือในทะเบียนบริการ (Radix Dialog) */}
        <Dialog
          open={pinDetailModalOpen && Boolean(selectedPin)}
          onOpenChange={(open) => setPinDetailModalOpen(open)}
        >
          {selectedPin && (
            <DialogContent className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-emerald-700" />
                  <DialogTitle className="font-heading font-bold text-sm sm:text-base text-stone-900">
                    ข้อมูลบริการที่เลือกบนแผนที่
                  </DialogTitle>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${PIN_CATEGORY_META[selectedPin.category].badgeBg} ${PIN_CATEGORY_META[selectedPin.category].badgeText} ${PIN_CATEGORY_META[selectedPin.category].badgeBorder}`}
                  >
                    {selectedPin.categoryLabel}
                  </span>
                  <button
                    type="button"
                    aria-label="ปิดหน้าต่างข้อมูลบริการ"
                    onClick={() => setPinDetailModalOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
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
                        setPinDetailModalOpen(false);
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
                          setPinDetailModalOpen(false);
                          openEditPinModal(selectedPin);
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
                        onClick={() => {
                          setPinDetailModalOpen(false);
                          setConfirmDeletePin(selectedPin);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>ลบหมุดนี้</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </DialogContent>
          )}
        </Dialog>
      </div>
    </AppShell>
  );
}
