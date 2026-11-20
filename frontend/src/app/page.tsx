"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  Undo2,
  Redo2,
  Trash2,
  Move,
  Plus,
  FileCheck2,
  AlertTriangle,
  Wrench,
  CheckCircle2,
  Layers,
  UserCheck,
  Users,
  ClipboardList,
  TrendingUp,
  LogIn,
  LogOut,
} from 'lucide-react';
import {
  ActorSession,
  FarmPlot,
  FarmingActivityLog,
  HistoryVisibilityMode,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_FARM_PLOTS,
  INITIAL_ISSUE_REPORTS,
  INITIAL_SESSIONS,
  IssueOrSystemFeedbackReport,
  IssueTargetAudience,
  LatLngTuple,
  ThungLomApiClient,
  canManagePlot,
  canViewActivityLog,
} from '../types/thunglom';
import VillageServicePinsPanel from '../components/VillageServicePinsPanel';
import CommunityRosterPanel from '../components/CommunityRosterPanel';
import WeatherMarketPanel from '../components/WeatherMarketPanel';
import SaleCertificatePanel from '../components/SaleCertificatePanel';

type ActiveMainTab = 'map' | 'community' | 'checklists' | 'weather' | 'certificate';

const apiClient = new ThungLomApiClient('http://localhost:8000');
const ACTIVE_SESSION_STORAGE_KEY = 'thunglom_nextjs_active_session_v1';
const EXPLICIT_LOGOUT_SESSION_KEY = 'thunglom_explicit_logout';

export default function ThungLomDashboardPage() {
  const router = useRouter();

  // 0. แท็บนำทางหลัก 5 หน้า (ยกระดับครบทุกระบบจากเว็บเดิม)
  const [activeTab, setActiveTab] = useState<ActiveMainTab>('map');

  // 1. บทบาทผู้ใช้งาน & Ownership Guard
  const [activeActor, setActiveActor] = useState<ActorSession>(INITIAL_SESSIONS[0]);

  useEffect(() => {
    try {
      const explicitLogout = window.sessionStorage.getItem(EXPLICIT_LOGOUT_SESSION_KEY);
      const savedSessionRaw = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      if (explicitLogout === 'true' && !savedSessionRaw) {
        router.replace('/login');
        return;
      }
      if (savedSessionRaw) {
        const parsed = JSON.parse(savedSessionRaw) as ActorSession;
        if (parsed && parsed.userId && parsed.role) {
          setActiveActor(parsed);
        }
      }
    } catch {
      // คงค่าบทบาทเริ่มต้นหากไม่สามารถอ่าน session จากเบราว์เซอร์ได้
    }
  }, [router]);

  const availableSessions = useMemo(() => {
    const exists = INITIAL_SESSIONS.some((s) => s.userId === activeActor.userId);
    return exists ? INITIAL_SESSIONS : [activeActor, ...INITIAL_SESSIONS];
  }, [activeActor]);

  const handleLogout = () => {
    try {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      window.sessionStorage.setItem(EXPLICIT_LOGOUT_SESSION_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    router.push('/login');
  };
  const [plots, setPlots] = useState<FarmPlot[]>(INITIAL_FARM_PLOTS);
  const [selectedPlotId, setSelectedPlotId] = useState<string>(INITIAL_FARM_PLOTS[0].id);
  const [activityLogs, setActivityLogs] = useState<FarmingActivityLog[]>(INITIAL_ACTIVITY_LOGS);
  const [issueReports, setIssueReports] =
    useState<IssueOrSystemFeedbackReport[]>(INITIAL_ISSUE_REPORTS);

  // 2. ประวัติการปักหมุด Undo / Redo สำหรับแปลงที่กำลังเลือก
  const [undoStackByPlot, setUndoStackByPlot] = useState<Record<string, LatLngTuple[][]>>({});
  const [redoStackByPlot, setRedoStackByPlot] = useState<Record<string, LatLngTuple[][]>>({});

  // 3. สถานะฟอร์มเพิ่มแปลงนาใหม่ (Multi-Plot)
  const [newPlotName, setNewPlotName] = useState<string>('');
  const [newPlotVariety, setNewPlotVariety] = useState<string>('KDML105');

  // 4. สถานะฟอร์มแก้ไขขนาดแปลงนา (ล็อกกรอบหมุดบนแผนที่)
  const selectedPlot = useMemo(
    () => plots.find((p) => p.id === selectedPlotId) ?? plots[0],
    [plots, selectedPlotId]
  );

  const [manualRai, setManualRai] = useState<number>(selectedPlot.rai);
  const [manualNgan, setManualNgan] = useState<number>(selectedPlot.ngan);
  const [manualWah, setManualWah] = useState<number>(selectedPlot.wah);
  const [lockFrameOnManualSize, setLockFrameOnManualSize] = useState<boolean>(
    selectedPlot.lockFrameOnManualSize ?? true
  );
  const [manualSizeNote, setManualSizeNote] = useState<string>(
    selectedPlot.manualSizeNote ?? ''
  );

  // 5. สถานะฟอร์มเพิ่มบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก
  const [newLogStage, setNewLogStage] = useState<string>('ระยะแตกกอ');
  const [newLogTitle, setNewLogTitle] = useState<string>('');
  const [newLogNote, setNewLogNote] = useState<string>('');
  const [newLogIsPublic, setNewLogIsPublic] = useState<boolean>(true);

  // 6. สถานะฟอร์มแยกแจ้งปัญหา 2 ช่องทาง (GROUP_ORG vs SYSTEM_ADMIN)
  const [issueAudience, setIssueAudience] = useState<IssueTargetAudience>('GROUP_ORG');
  const [issuePlotId, setIssuePlotId] = useState<string>(INITIAL_FARM_PLOTS[0].id);
  const [issueType, setIssueType] = useState<string>('โรคและแมลงศัตรูข้าว');
  const [issueSeverity, setIssueSeverity] = useState<string>('ปานกลาง (เฝ้าระวังระดับกลุ่ม)');
  const [issueDetail, setIssueDetail] = useState<string>('');
  const [issueSolution, setIssueSolution] = useState<string>('');
  const [issueFilterAudience, setIssueFilterAudience] = useState<'ALL' | IssueTargetAudience>('ALL');

  // แจ้งเตือนสถานะการทำงาน
  const [statusBanner, setStatusBanner] = useState<string>(
    'พร้อมใช้งาน: ระบบตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลงและบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก'
  );

  const hasEditPermission = useMemo(
    () => canManagePlot(activeActor, selectedPlot),
    [activeActor, selectedPlot]
  );

  // ซิงค์ค่าฟอร์มขนาดแปลงเมื่อสลับแปลงนา
  const handleSelectPlot = (plot: FarmPlot) => {
    setSelectedPlotId(plot.id);
    setManualRai(plot.rai);
    setManualNgan(plot.ngan);
    setManualWah(plot.wah);
    setLockFrameOnManualSize(plot.lockFrameOnManualSize ?? true);
    setManualSizeNote(plot.manualSizeNote ?? '');
    setIssuePlotId(plot.id);
  };

  // --- หมวดที่ 1: เครื่องมือหมุดแผนที่ (Undo / Redo / ลบหมุดล่าสุด / ขยับกรอบแปลง / ปักหมุดเพิ่ม) ---
  const pushUndoSnapshot = (plotId: string, currentPoints: LatLngTuple[]) => {
    setUndoStackByPlot((prev) => ({
      ...prev,
      [plotId]: [...(prev[plotId] ?? []), currentPoints.map((pt) => [pt[0], pt[1]])],
    }));
    setRedoStackByPlot((prev) => ({
      ...prev,
      [plotId]: [],
    }));
  };

  const updatePlotPoints = (newPoints: LatLngTuple[], actionDescription: string) => {
    if (!hasEditPermission) {
      setStatusBanner(
        'ระบบป้องกันการแก้ไขข้ามเจ้าของ (Ownership Guard): ท่านไม่มีสิทธิ์แก้ไขพิกัดหมุดแปลงนาของสมาชิกรายอื่น'
      );
      return;
    }
    pushUndoSnapshot(selectedPlot.id, selectedPlot.points);
    setPlots((prev) =>
      prev.map((p) => (p.id === selectedPlot.id ? { ...p, points: newPoints } : p))
    );
    setStatusBanner(`${actionDescription} บนแปลง "${selectedPlot.name}" เรียบร้อยแล้ว`);
  };

  const handleAddVertexPin = () => {
    const pts = selectedPlot.points;
    const last = pts[pts.length - 1] ?? [19.315, 99.982];
    const first = pts[0] ?? [19.316, 99.983];
    const midLat = Number(((last[0] + first[0]) / 2 + 0.00045).toFixed(6));
    const midLng = Number(((last[1] + first[1]) / 2 + 0.00035).toFixed(6));
    updatePlotPoints([...pts, [midLat, midLng]], `ปักหมุดพิกัดที่ #${pts.length + 1} เพิ่มเติม`);
  };

  const handleRemoveLastPin = () => {
    if (selectedPlot.points.length <= 3) {
      setStatusBanner('รูปหลายเหลี่ยมของแปลงนาต้องมีหมุดพิกัดอย่างน้อย 3 จุด');
      return;
    }
    const nextPoints = selectedPlot.points.slice(0, -1);
    updatePlotPoints(nextPoints, 'ลบหมุดพิกัดจุดล่าสุด');
  };

  const handleShiftFrame = (dLat: number, dLng: number, directionLabel: string) => {
    const shifted = selectedPlot.points.map<LatLngTuple>(([lat, lng]) => [
      Number((lat + dLat).toFixed(6)),
      Number((lng + dLng).toFixed(6)),
    ]);
    updatePlotPoints(shifted, `ขยับกรอบหมุดแปลงนาไปทาง${directionLabel}`);
  };

  const handleUndoPin = () => {
    if (!hasEditPermission) return;
    const stack = undoStackByPlot[selectedPlot.id] ?? [];
    if (stack.length === 0) return;
    const previousPoints = stack[stack.length - 1];
    setUndoStackByPlot((prev) => ({
      ...prev,
      [selectedPlot.id]: stack.slice(0, -1),
    }));
    setRedoStackByPlot((prev) => ({
      ...prev,
      [selectedPlot.id]: [...(prev[selectedPlot.id] ?? []), selectedPlot.points],
    }));
    setPlots((prev) =>
      prev.map((p) => (p.id === selectedPlot.id ? { ...p, points: previousPoints } : p))
    );
    setStatusBanner(`ย้อนกลับ (Undo) ตำแหน่งหมุดของแปลง "${selectedPlot.name}"`);
  };

  const handleRedoPin = () => {
    if (!hasEditPermission) return;
    const stack = redoStackByPlot[selectedPlot.id] ?? [];
    if (stack.length === 0) return;
    const nextPoints = stack[stack.length - 1];
    setRedoStackByPlot((prev) => ({
      ...prev,
      [selectedPlot.id]: stack.slice(0, -1),
    }));
    setUndoStackByPlot((prev) => ({
      ...prev,
      [selectedPlot.id]: [...(prev[selectedPlot.id] ?? []), selectedPlot.points],
    }));
    setPlots((prev) =>
      prev.map((p) => (p.id === selectedPlot.id ? { ...p, points: nextPoints } : p))
    );
    setStatusBanner(`ทำซ้ำ (Redo) ตำแหน่งหมุดของแปลง "${selectedPlot.name}"`);
  };

  // --- หมวดที่ 2: การเพิ่มแปลงนาใหม่สำหรับเกษตรกรที่มีหลายแปลง (Multi-Plot) ---
  const handleCreateNewPlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newPlotName.trim();
    if (!trimmedName) return;

    const baseOffset = plots.length * 0.0012;
    const initialPoints: LatLngTuple[] = [
      [Number((19.3135 + baseOffset).toFixed(6)), Number((99.9815 + baseOffset).toFixed(6))],
      [Number((19.3145 + baseOffset).toFixed(6)), Number((99.9829 + baseOffset).toFixed(6))],
      [Number((19.3132 + baseOffset).toFixed(6)), Number((99.9838 + baseOffset).toFixed(6))],
      [Number((19.3122 + baseOffset).toFixed(6)), Number((99.9824 + baseOffset).toFixed(6))],
    ];

    const result = await apiClient.createFarmPlot({
      name: trimmedName,
      memberId: activeActor.memberId,
      ownerName: activeActor.name.split(' (')[0],
      ownerRole: activeActor.roleLabel,
      riceVariety: newPlotVariety,
      rai: 5,
      ngan: 2,
      wah: 0,
      decimalRai: 5.5,
      areaSqm: 8800,
      points: initialPoints,
      lockFrameOnManualSize: true,
      manualSizeNote: 'บันทึกขนาดตามเอกสารสิทธิ์ที่ดินรายแปลง',
      historyVisibility: 'PUBLIC_ALL',
    });

    setPlots((prev) => [...prev, result.data]);
    handleSelectPlot(result.data);
    setNewPlotName('');
    setStatusBanner(
      `เพิ่มแปลงนาใหม่ "${result.data.name}" สำหรับ ${activeActor.name} เรียบร้อยแล้ว`
    );
  };

  // --- หมวดที่ 3: การแก้ไขขนาดไร่-งาน-ตารางวา โดยล็อกกรอบหมุดบนแผนที่คงเดิม ---
  const handleSaveManualSize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasEditPermission) {
      setStatusBanner(
        'ระบบป้องกันการแก้ไขข้ามเจ้าของ (Ownership Guard): สงวนสิทธิ์เฉพาะเจ้าของแปลงหรือแอดมินในการปรับขนาดเนื้อที่'
      );
      return;
    }

    const originalPointsSnapshot: LatLngTuple[] = selectedPlot.points.map(([lat, lng]) => [
      lat,
      lng,
    ]);

    const updated = await apiClient.updateManualPlotSizeKeepFrame(
      selectedPlot.id,
      {
        rai: manualRai,
        ngan: manualNgan,
        wah: manualWah,
        lockFrame: lockFrameOnManualSize,
        note: manualSizeNote,
      },
      { role: activeActor.role, memberCode: activeActor.memberId }
    );

    setPlots((prev) =>
      prev.map((p) => {
        if (p.id !== selectedPlot.id) return p;
        return {
          ...p,
          rai: updated.rai,
          ngan: updated.ngan,
          wah: updated.wah,
          decimalRai: updated.decimalRai,
          areaSqm: updated.areaSqm,
          lockFrameOnManualSize: updated.lockFrameOnManualSize,
          manualSizeNote: updated.manualSizeNote,
          // เมื่อ lockFrameOnManualSize เป็น true พิกัดหมุดบนแผนที่จะไม่ถูกย่อหรือขยายตามตัวเลขไร่
          points: lockFrameOnManualSize ? originalPointsSnapshot : p.points,
        };
      })
    );

    setStatusBanner(
      `บันทึกขนาดแปลง "${selectedPlot.name}" เป็น ${updated.rai} ไร่ ${updated.ngan} งาน ${updated.wah} ตร.ว. (${
        lockFrameOnManualSize
          ? 'ล็อกกรอบหมุดบนแผนที่ไว้คงเดิม ไม่ย่อ/ขยายตามตัวเลข'
          : 'ปรับสัดส่วนตามพิกัด'
      })`
    );
  };

  // --- หมวดที่ 4: ตั้งค่าความเป็นส่วนตัวของบันทึกกิจกรรมการทำนา (3 โหมด + รายบันทึก) ---
  const handleChangePlotVisibility = async (mode: HistoryVisibilityMode) => {
    if (!hasEditPermission) {
      setStatusBanner('เฉพาะเจ้าของแปลงนาเท่านั้นที่สามารถเปลี่ยนโหมดการเปิดเผยประวัติการเพาะปลูกได้');
      return;
    }

    await apiClient.updatePlotPrivacy(selectedPlot.id, mode, {
      role: activeActor.role,
      memberCode: activeActor.memberId,
    });

    setPlots((prev) =>
      prev.map((p) => (p.id === selectedPlot.id ? { ...p, historyVisibility: mode } : p))
    );

    const modeThaiLabel: Record<HistoryVisibilityMode, string> = {
      PUBLIC_ALL: 'เปิดเผยบันทึกทั้งหมดให้สมาชิกตรวจสอบได้',
      SELECTIVE: 'เลือกเปิดเผยเฉพาะบางรายการบันทึก (Selective)',
      PRIVATE_ALL: 'ซ่อนบันทึกของแปลงนี้ทั้งหมด (เฉพาะเจ้าของแปลงและแอดมิน)',
    };
    setStatusBanner(`ตั้งค่าการมองเห็นประวัติแปลง "${selectedPlot.name}": ${modeThaiLabel[mode]}`);
  };

  const handleToggleSingleLogVisibility = async (log: FarmingActivityLog) => {
    if (!hasEditPermission) {
      setStatusBanner('ท่านไม่มีสิทธิ์เปลี่ยนสถานะการเปิดเผยรายบันทึกของสมาชิกรายอื่น');
      return;
    }
    const nextIsPublic = !log.isPublic;
    await apiClient.toggleLogVisibility(log.id, nextIsPublic, {
      role: activeActor.role,
      memberCode: activeActor.memberId,
    });

    setActivityLogs((prev) =>
      prev.map((item) => (item.id === log.id ? { ...item, isPublic: nextIsPublic } : item))
    );
    setStatusBanner(
      `ปรับสถานะบันทึก "${log.title}" เป็น ${
        nextIsPublic ? 'เปิดเผยต่อสาธารณะ/สมาชิกกลุ่ม' : 'ซ่อนไว้ดูเฉพาะเจ้าของแปลง'
      }`
    );
  };

  const handleAddActivityLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasEditPermission) {
      setStatusBanner('ไม่สามารถเพิ่มบันทึกกิจกรรมการทำนาในแปลงของสมาชิกรายอื่นได้');
      return;
    }
    if (!newLogTitle.trim()) return;

    const createdLog: FarmingActivityLog = {
      id: `LOG-${Date.now().toString().slice(-5)}`,
      plotId: selectedPlot.id,
      date: new Date().toISOString().slice(0, 10),
      stage: newLogStage,
      title: newLogTitle.trim(),
      note: newLogNote.trim() || 'ปฏิบัติตามมาตรฐานการผลิตเมล็ดพันธุ์ข้าวคุณภาพดี',
      done: true,
      isPublic: newLogIsPublic,
      by: activeActor.name.split(' (')[0],
      likes: 0,
      likedBy: [],
    };

    setActivityLogs((prev) => [createdLog, ...prev]);
    setNewLogTitle('');
    setNewLogNote('');
    setStatusBanner(`บันทึกกิจกรรมการทำนา "${createdLog.title}" ลงในแปลง "${selectedPlot.name}" แล้ว`);
  };

  // --- หมวดที่ 5: ฟอร์มแยกแจ้งปัญหา 2 ช่องทาง (GROUP_ORG vs SYSTEM_ADMIN) ---
  const handleSubmitIssueReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueDetail.trim()) return;

    const sourcePlot = plots.find((p) => p.id === issuePlotId) ?? selectedPlot;
    const plotRaiInfo = `${sourcePlot.rai} ไร่ ${sourcePlot.ngan} งาน ${sourcePlot.wah} ตร.ว.`;

    const result = await apiClient.submitIssueOrSystemFeedback(
      {
        plotId: sourcePlot.id,
        plotName: sourcePlot.name,
        plotRaiInfo,
        ownerName: activeActor.name.split(' (')[0],
        targetAudience: issueAudience,
        issueType,
        severity: issueSeverity,
        detail: issueDetail.trim(),
        solution:
          issueSolution.trim() ||
          (issueAudience === 'SYSTEM_ADMIN'
            ? 'รอแอดมินผู้ดูแลระบบสารสนเทศตรวจสอบและปรับปรุง'
            : 'รอคณะกรรมการตรวจแปลงและสมาชิกกลุ่มร่วมติดตามแก้ไข'),
      },
      activeActor.name
    );

    setIssueReports((prev) => [result.data, ...prev]);
    setIssueDetail('');
    setIssueSolution('');
    setStatusBanner(
      `ส่งรายการ "${result.data.targetLabel}" อ้างอิงจาก "${sourcePlot.name}" เรียบร้อยแล้ว`
    );
  };

  // รายการบันทึกกิจกรรมที่ผ่านตัวกรองสิทธิ์ความเป็นส่วนตัว
  const visibleLogsForSelectedPlot = useMemo(() => {
    return activityLogs
      .filter((log) => log.plotId === selectedPlot.id)
      .filter((log) => canViewActivityLog(activeActor, selectedPlot, log));
  }, [activityLogs, selectedPlot, activeActor]);

  const totalLogsCountForSelectedPlot = useMemo(
    () => activityLogs.filter((log) => log.plotId === selectedPlot.id).length,
    [activityLogs, selectedPlot.id]
  );

  // คำนวณพิกัด SVG สำหรับแสดงผังแปลงนาและหมุดแบบ Interactive
  const svgPointsData = useMemo(() => {
    const pts = selectedPlot.points;
    if (pts.length === 0) return { polygonAttr: '', nodes: [] };
    const lats = pts.map((p) => p[0]);
    const lngs = pts.map((p) => p[1]);
    const minLat = Math.min(...lats) - 0.0004;
    const maxLat = Math.max(...lats) + 0.0004;
    const minLng = Math.min(...lngs) - 0.0004;
    const maxLng = Math.max(...lngs) + 0.0004;

    const nodes = pts.map(([lat, lng], index) => {
      const x = 40 + ((lng - minLng) / Math.max(0.0001, maxLng - minLng)) * 420;
      const y = 260 - ((lat - minLat) / Math.max(0.0001, maxLat - minLat)) * 210;
      return { index, lat, lng, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });

    const polygonAttr = nodes.map((n) => `${n.x},${n.y}`).join(' ');
    return { polygonAttr, nodes };
  }, [selectedPlot.points]);

  const filteredIssues = useMemo(() => {
    if (issueFilterAudience === 'ALL') return issueReports;
    return issueReports.filter((item) => item.targetAudience === issueFilterAudience);
  }, [issueReports, issueFilterAudience]);

  return (
    <div className="min-h-screen bg-[#f6f5f0] text-[#1c241e]">
      {/* แถบหัวเรื่องหลักแบบ Editorial Agri-Tech */}
      <header className="border-b border-[#d4d6ce] bg-[#ffffff]">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1b5e20]">
                <span>ระบบสารสนเทศภูมิศาสตร์เพื่อการผลิตเมล็ดพันธุ์ข้าว</span>
                <span>•</span>
                <span>บ้านทุ่งล้อม หมู่ที่ 9 ต.ห้วยข้าวก่ำ อ.จุน จ.พะเยา</span>
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1c241e] sm:text-3xl">
                ระบบตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลงและใบรับรองประวัติการเพาะปลูกข้าว
              </h1>
            </div>

            {/* สลับบทบาทผู้ใช้งานเพื่อทดสอบ Ownership Guard และความเป็นส่วนตัว */}
            <div className="rounded-lg border border-[#cfd3c9] bg-[#f8f9f5] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="actor-role-switcher"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#3d473f]"
                >
                  <UserCheck className="h-4 w-4 text-[#1b5e20]" />
                  <span>ผู้ใช้งานปัจจุบัน / สลับบทบาท:</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1 rounded border border-[#cfd3c9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1b5e20] transition-colors hover:bg-[#edf5ef]"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>หน้าเข้าสู่ระบบ</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 rounded border border-[#e3c7c7] bg-[#fff7f7] px-2.5 py-1 text-[11px] font-semibold text-[#991b1b] transition-colors hover:bg-[#fee2e2]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>ออกจากระบบ</span>
                  </button>
                </div>
              </div>
              <select
                id="actor-role-switcher"
                value={activeActor.userId}
                onChange={(e) => {
                  const found = availableSessions.find((s) => s.userId === e.target.value);
                  if (found) {
                    setActiveActor(found);
                    try {
                      window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(found));
                      window.sessionStorage.removeItem(EXPLICIT_LOGOUT_SESSION_KEY);
                    } catch {
                      // ignore storage errors
                    }
                    setStatusBanner(
                      `สลับผู้ใช้งานเป็น "${found.name}" (${found.roleLabel}) — ระบบตรวจสอบสิทธิ์การเข้าถึงรายแปลงอัตโนมัติ`
                    );
                  }
                }}
                className="mt-1.5 w-full rounded border border-[#b8beb2] bg-white px-3 py-1.5 text-sm font-medium text-[#1c241e] focus:border-[#1b5e20] focus:outline-none"
              >
                {availableSessions.map((session) => (
                  <option key={session.userId} value={session.userId}>
                    {session.name} — [{session.roleLabel}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* แถบรายงานสถานะการทำงาน */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded border border-[#c8dfd0] bg-[#edf5ef] px-3.5 py-2 text-xs text-[#164a1a] print:hidden">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1b5e20]" />
              <span>{statusBanner}</span>
            </div>
            <div className="font-mono text-[11px] text-[#3d5a40]">
              สิทธิ์ต่อแปลงที่เลือก:{' '}
              <strong>
                {hasEditPermission
                  ? 'เจ้าของแปลง / แอดมิน (อนุญาตแก้ไขหมุดและบันทึกนา)'
                  : 'ผู้เข้าชมแปลงสมาชิกอื่น (อ่านได้เฉพาะข้อมูลที่เปิดเผย)'}
              </strong>
            </div>
          </div>

          {/* แถบเมนูนำทางหลัก 5 ระบบครบวงจร (ยกระดับจากระบบเดิมทั้ง 5 หน้า) */}
          <nav className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[#e6e8e1] pt-3 text-xs font-semibold print:hidden">
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'map'
                  ? 'bg-[#1b5e20] text-white shadow-xs'
                  : 'bg-[#f6f5f0] text-[#3d473f] hover:bg-[#e8efe9] hover:text-[#1b5e20]'
              }`}
            >
              <MapPin className="h-4 w-4" />
              <span>1. แผนที่แปลงนา (Multi-Plot) & ปักหมุดบริการหมู่บ้าน</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('community')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'community'
                  ? 'bg-[#1b5e20] text-white shadow-xs'
                  : 'bg-[#f6f5f0] text-[#3d473f] hover:bg-[#e8efe9] hover:text-[#1b5e20]'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>2. ชุมชน & ตรวจสอบพื้นที่เพาะปลูก (28 คน)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('checklists')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'checklists'
                  ? 'bg-[#1b5e20] text-white shadow-xs'
                  : 'bg-[#f6f5f0] text-[#3d473f] hover:bg-[#e8efe9] hover:text-[#1b5e20]'
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              <span>3. บันทึกกิจกรรมการทำนา (Privacy 3 โหมด) & แจ้งปัญหา</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('weather')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'weather'
                  ? 'bg-[#1b5e20] text-white shadow-xs'
                  : 'bg-[#f6f5f0] text-[#3d473f] hover:bg-[#e8efe9] hover:text-[#1b5e20]'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
              <span>4. แนวโน้มราคาข้าว & สภาพอากาศดาวเทียม</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('certificate')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                activeTab === 'certificate'
                  ? 'bg-[#1b5e20] text-white shadow-xs'
                  : 'bg-[#f6f5f0] text-[#3d473f] hover:bg-[#e8efe9] hover:text-[#1b5e20]'
              }`}
            >
              <FileCheck2 className="h-4 w-4" />
              <span>5. ใบรับรองประวัติการเพาะปลูกข้าว (พิมพ์ PDF)</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* แท็บที่ 1: แผนที่แปลงนา (Multi-Plot + Undo/Redo + ล็อกกรอบ) และระบบปักหมุดบริการหมู่บ้าน */}
        {activeTab === 'map' && (
          <>
        {/* ส่วนที่ 1: ระบบจัดการแปลงนาหลายแปลง (Multi-Plot) + ผังหมุดแผนที่ Undo/Redo + ล็อกกรอบหมุดเมื่อแก้ตัวเลขไร่ */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* คอลัมน์ซ้าย: รายการแปลงนาหลายแปลง (Multi-Plot Selector) */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-lg border border-[#d4d6ce] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#e6e8e1] pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-[#1b5e20]" />
                  <h2 className="text-base font-bold text-[#1c241e]">
                    ทะเบียนแปลงนาหลายแปลง (Multi-Plot)
                  </h2>
                </div>
                <span className="rounded bg-[#e8efe9] px-2 py-0.5 text-xs font-semibold text-[#1b5e20]">
                  ทั้งหมด {plots.length} แปลง
                </span>
              </div>

              <p className="mt-2 text-xs text-[#4a554c]">
                รองรับเกษตรกรที่มีพื้นที่เพาะปลูกมากกว่า 1 แปลง โดยแยกพิกัดหมุด ประวัติการทำนา
                และการตั้งค่าความเป็นส่วนตัวอิสระต่อกัน
              </p>

              <div className="mt-4 space-y-2.5">
                {plots.map((plot) => {
                  const isSelected = plot.id === selectedPlot.id;
                  const isOwner = plot.memberId === activeActor.memberId;
                  return (
                    <button
                      key={plot.id}
                      type="button"
                      onClick={() => handleSelectPlot(plot)}
                      className={`w-full rounded-md border p-3 text-left transition ${
                        isSelected
                          ? 'border-[#1b5e20] bg-[#f1f7f2] ring-1 ring-[#1b5e20]'
                          : 'border-[#dcded6] bg-[#fafaf7] hover:border-[#9ca69d]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-[#1c241e]">{plot.name}</span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                            isOwner
                              ? 'bg-[#1b5e20] text-white'
                              : 'bg-[#e4e6df] text-[#3d473f]'
                          }`}
                        >
                          {isOwner ? 'แปลงของท่าน' : plot.ownerName}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4a554c]">
                        <span>
                          เนื้อที่: <strong>{plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.</strong>
                        </span>
                        <span>•</span>
                        <span>พันธุ์ข้าว: <strong>{plot.riceVariety}</strong></span>
                        <span>•</span>
                        <span>หมุด: <strong>{plot.points.length} จุด</strong></span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* ฟอร์มเพิ่มแปลงนาที่ 2, 3, ... */}
              <form
                onSubmit={handleCreateNewPlot}
                className="mt-5 space-y-3 border-t border-[#e6e8e1] pt-4"
              >
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#3d473f]">
                  เพิ่มแปลงเพาะปลูกแปลงใหม่ในความดูแลของท่าน
                </h3>
                <div>
                  <label className="block text-xs font-medium text-[#3d473f]">
                    ชื่อเรียกแปลงนา / ตำแหน่งที่ตั้งแปลง
                  </label>
                  <input
                    type="text"
                    required
                    value={newPlotName}
                    onChange={(e) => setNewPlotName(e.target.value)}
                    placeholder="เช่น แปลงนาทุ่งล้อมตะวันออก (แปลงที่ 3)"
                    className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-sm focus:border-[#1b5e20] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-[#3d473f]">
                      พันธุ์ข้าวที่เพาะปลูก
                    </label>
                    <select
                      value={newPlotVariety}
                      onChange={(e) => setNewPlotVariety(e.target.value)}
                      className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="KDML105">ขาวดอกมะลิ 105</option>
                      <option value="RD6">กข6 (ข้าวเหนียว)</option>
                      <option value="RD43">กข43 (ดัชนีน้ำตาลต่ำ)</option>
                      <option value="RD79">กข79</option>
                      <option value="RICEBERRY">ไรซ์เบอร์รี่</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="flex w-full items-center justify-center gap-1.5 rounded bg-[#1b5e20] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#144718]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>เพิ่มแปลงนา</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* คอลัมน์กลางและขวา: ผังหมุดแปลงนา + เครื่องมือแก้หมุด + ฟอร์มปรับตัวเลขไร่โดยล็อกกรอบหมุด */}
          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-lg border border-[#d4d6ce] bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6e8e1] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#1c241e]">
                    ผังพิกัดหมุดแปลงนาและเครื่องมือปรับปรุงขอบเขต: {selectedPlot.name}
                  </h2>
                  <p className="text-xs text-[#4a554c]">
                    เจ้าของแปลง: <strong>{selectedPlot.ownerName}</strong> ({selectedPlot.ownerRole})
                    • รหัสแปลง: <span className="font-mono">{selectedPlot.id}</span>
                  </p>
                </div>

                {/* แถบเครื่องมือหมุด Undo / Redo / ลบจุดล่าสุด / ปักหมุดเพิ่ม */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={
                      !hasEditPermission || (undoStackByPlot[selectedPlot.id]?.length ?? 0) === 0
                    }
                    onClick={handleUndoPin}
                    className="inline-flex items-center gap-1 rounded border border-[#c5c9be] bg-[#f8f9f5] px-2.5 py-1 text-xs font-medium text-[#1c241e] hover:bg-[#ebede6] disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>เลิกทำ (Undo)</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      !hasEditPermission || (redoStackByPlot[selectedPlot.id]?.length ?? 0) === 0
                    }
                    onClick={handleRedoPin}
                    className="inline-flex items-center gap-1 rounded border border-[#c5c9be] bg-[#f8f9f5] px-2.5 py-1 text-xs font-medium text-[#1c241e] hover:bg-[#ebede6] disabled:opacity-40"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                    <span>ทำซ้ำ (Redo)</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasEditPermission}
                    onClick={handleAddVertexPin}
                    className="inline-flex items-center gap-1 rounded border border-[#1b5e20] bg-[#edf5ef] px-2.5 py-1 text-xs font-semibold text-[#1b5e20] hover:bg-[#dfeee2] disabled:opacity-40"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>ปักหมุดเพิ่ม</span>
                  </button>
                  <button
                    type="button"
                    disabled={!hasEditPermission || selectedPlot.points.length <= 3}
                    onClick={handleRemoveLastPin}
                    className="inline-flex items-center gap-1 rounded border border-[#b91c1c] bg-[#fef2f2] px-2.5 py-1 text-xs font-medium text-[#991b1b] hover:bg-[#fee2e2] disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ลบหมุดจุดล่าสุด</span>
                  </button>
                </div>
              </div>

              {/* แผนผัง SVG แสดงรูปหลายเหลี่ยมแปลงนาและตำแหน่งหมุด */}
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="rounded-md border border-[#cfd3c9] bg-[#eef1ea] p-3 md:col-span-7">
                  <div className="mb-2 flex items-center justify-between text-xs text-[#3d473f]">
                    <span className="font-semibold">
                      แผนผังขอบเขตหมุดดาวเทียม ({selectedPlot.points.length} หมุด)
                    </span>
                    <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-[#1b5e20]">
                      {selectedPlot.lockFrameOnManualSize
                        ? 'สถานะ: ล็อกกรอบหมุดคงที่'
                        : 'สถานะ: คำนวณตามพิกัดหมุด'}
                    </span>
                  </div>

                  <svg
                    viewBox="0 0 500 300"
                    className="h-56 w-full rounded border border-[#c2c8bc] bg-[#dfe6d8]"
                    role="img"
                    aria-label="แผนผังขอบเขตหมุดแปลงนา"
                  >
                    {/* เส้นกริดอ้างอิงแผนที่ */}
                    <line x1="0" y1="75" x2="500" y2="75" stroke="#cbd3c3" strokeDasharray="4 4" />
                    <line x1="0" y1="150" x2="500" y2="150" stroke="#cbd3c3" strokeDasharray="4 4" />
                    <line x1="0" y1="225" x2="500" y2="225" stroke="#cbd3c3" strokeDasharray="4 4" />
                    <line x1="125" y1="0" x2="125" y2="300" stroke="#cbd3c3" strokeDasharray="4 4" />
                    <line x1="250" y1="0" x2="250" y2="300" stroke="#cbd3c3" strokeDasharray="4 4" />
                    <line x1="375" y1="0" x2="375" y2="300" stroke="#cbd3c3" strokeDasharray="4 4" />

                    {/* รูปหลายเหลี่ยมแปลงนา */}
                    {svgPointsData.polygonAttr && (
                      <polygon
                        points={svgPointsData.polygonAttr}
                        fill={selectedPlot.color || '#1b5e20'}
                        fillOpacity={0.28}
                        stroke="#1b5e20"
                        strokeWidth={2.5}
                      />
                    )}

                    {/* จุดหมุดแต่ละมุม */}
                    {svgPointsData.nodes.map((node) => (
                      <g key={node.index}>
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={7}
                          fill="#ffffff"
                          stroke="#1b5e20"
                          strokeWidth={2.5}
                        />
                        <text
                          x={node.x + 10}
                          y={node.y + 4}
                          fontSize="11"
                          fontWeight="700"
                          fill="#1c241e"
                        >
                          หมุด #{node.index + 1}
                        </text>
                      </g>
                    ))}
                  </svg>

                  {/* ปุ่มขยับกรอบหมุดทั้งแปลง (กรณีปักหมุดคลาดเคลื่อนจากภาพถ่ายดาวเทียม) */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1 font-medium text-[#3d473f]">
                      <Move className="h-3.5 w-3.5 text-[#1b5e20]" />
                      <span>ขยับกรอบหมุดทั้งแปลง:</span>
                    </span>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        disabled={!hasEditPermission}
                        onClick={() => handleShiftFrame(0.00015, 0, 'ทิศเหนือ')}
                        className="rounded border border-[#c5c9be] bg-white px-2 py-0.5 hover:bg-[#f1f5f2] disabled:opacity-40"
                      >
                        เลื่อนขึ้นเหนือ
                      </button>
                      <button
                        type="button"
                        disabled={!hasEditPermission}
                        onClick={() => handleShiftFrame(-0.00015, 0, 'ทิศใต้')}
                        className="rounded border border-[#c5c9be] bg-white px-2 py-0.5 hover:bg-[#f1f5f2] disabled:opacity-40"
                      >
                        เลื่อนลงใต้
                      </button>
                      <button
                        type="button"
                        disabled={!hasEditPermission}
                        onClick={() => handleShiftFrame(0, -0.00015, 'ทิศตะวันตก')}
                        className="rounded border border-[#c5c9be] bg-white px-2 py-0.5 hover:bg-[#f1f5f2] disabled:opacity-40"
                      >
                        เลื่อนตะวันตก
                      </button>
                      <button
                        type="button"
                        disabled={!hasEditPermission}
                        onClick={() => handleShiftFrame(0, 0.00015, 'ทิศตะวันออก')}
                        className="rounded border border-[#c5c9be] bg-white px-2 py-0.5 hover:bg-[#f1f5f2] disabled:opacity-40"
                      >
                        เลื่อนตะวันออก
                      </button>
                    </div>
                  </div>
                </div>

                {/* ฟอร์มปรับแก้ตัวเลขไร่-งาน-ตารางวา โดยไม่บังคับย่อ/ขยายกรอบหมุดบนแผนที่ */}
                <form
                  onSubmit={handleSaveManualSize}
                  className="flex flex-col justify-between rounded-md border border-[#d4d6ce] bg-[#fafaf7] p-4 md:col-span-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#1c241e]">
                        ปรับปรุงขนาดเนื้อที่ตามเอกสารโฉนด
                      </h3>
                      <FileCheck2 className="h-4 w-4 text-[#1b5e20]" />
                    </div>
                    <p className="text-xs leading-relaxed text-[#4a554c]">
                      กรณีปักหมุดบนแผนที่แล้วขนาดคำนวณไม่ตรงกับเอกสารสิทธิ์ เกษตรกรสามารถพิมพ์ระบุ
                      ไร่-งาน-ตารางวา ที่ถูกต้องได้โดยไม่ทำให้กรอบหมุดบนแผนที่เพี้ยน
                    </p>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#3d473f]">ไร่</label>
                        <input
                          type="number"
                          min={0}
                          disabled={!hasEditPermission}
                          value={manualRai}
                          onChange={(e) => setManualRai(Number(e.target.value))}
                          className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#3d473f]">
                          งาน (0-3)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={3}
                          disabled={!hasEditPermission}
                          value={manualNgan}
                          onChange={(e) => setManualNgan(Number(e.target.value))}
                          className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#3d473f]">
                          ตร.ว. (0-99)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={99.9}
                          step="0.1"
                          disabled={!hasEditPermission}
                          value={manualWah}
                          onChange={(e) => setManualWah(Number(e.target.value))}
                          className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-sm font-bold"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2 rounded border border-[#c8dfd0] bg-[#edf5ef] p-2.5 text-xs text-[#164a1a]">
                      <input
                        type="checkbox"
                        disabled={!hasEditPermission}
                        checked={lockFrameOnManualSize}
                        onChange={(e) => setLockFrameOnManualSize(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#1b5e20]"
                      />
                      <span className="font-medium leading-snug">
                        ล็อกกรอบหมุดบนแผนที่ (ไม่ย่อ/ขยายกรอบตามตัวเลขไร่-งานที่พิมพ์แก้)
                      </span>
                    </label>

                    <div>
                      <label className="block text-xs font-semibold text-[#3d473f]">
                        หมายเหตุเลขโฉนด / เหตุผลการปรับขนาดเนื้อที่
                      </label>
                      <input
                        type="text"
                        disabled={!hasEditPermission}
                        value={manualSizeNote}
                        onChange={(e) => setManualSizeNote(e.target.value)}
                        placeholder="เช่น อ้างอิงตามโฉนดเลขที่ 48219 ต.ห้วยข้าวก่ำ"
                        className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!hasEditPermission}
                    className="mt-4 w-full rounded bg-[#1b5e20] px-3 py-2 text-xs font-semibold text-white hover:bg-[#144718] disabled:opacity-40"
                  >
                    บันทึกตัวเลขเนื้อที่โดยคงกรอบหมุดเดิม
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* ระบบปักหมุดโรงสีข้าวและบริการชุมชนในหมู่บ้าน (รถไถ / รถดูดข้าว + คิวอนุมัติ) */}
        <VillageServicePinsPanel
          currentSession={activeActor}
          apiClient={apiClient}
          onNotify={(msg) => setStatusBanner(msg)}
        />
          </>
        )}

        {/* แท็บที่ 2: กระดานแลกเปลี่ยนองค์ความรู้ชุมชน & ทำเนียบสมาชิก 28 คน */}
        {activeTab === 'community' && (
          <CommunityRosterPanel
            currentSession={activeActor}
            onOpenCertificate={(memberLabel) => {
              setActiveTab('certificate');
              setStatusBanner(`เปิดใบรับรองประวัติการเพาะปลูกข้าวสำหรับ: ${memberLabel}`);
            }}
            onNotify={(msg) => setStatusBanner(msg)}
          />
        )}

        {/* แท็บที่ 3: บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก (Privacy 3 โหมด) & แจ้งปัญหา 2 ช่องทาง */}
        {activeTab === 'checklists' && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-lg border border-[#d4d6ce] bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex flex-col gap-3 border-b border-[#e6e8e1] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#1c241e]">
                  บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก (เพื่อป้องกันการหลงลืม)
                </h2>
                <p className="text-xs text-[#4a554c]">
                  แปลงที่กำลังตรวจสอบ: <strong>{selectedPlot.name}</strong> • แสดงผล{' '}
                  {visibleLogsForSelectedPlot.length} จาก {totalLogsCountForSelectedPlot} รายการ
                </p>
              </div>

              {/* สวิตช์ตั้งค่าความเป็นส่วนตัวระดับแปลงนา 3 โหมด */}
              <div className="flex flex-col items-start sm:items-end">
                <span className="flex items-center gap-1 text-xs font-semibold text-[#3d473f]">
                  <Lock className="h-3.5 w-3.5 text-[#1b5e20]" />
                  <span>โหมดการเปิดเผยประวัติแปลงนา:</span>
                </span>
                <select
                  aria-label="โหมดการเปิดเผยประวัติแปลงนา"
                  disabled={!hasEditPermission}
                  value={selectedPlot.historyVisibility ?? 'PUBLIC_ALL'}
                  onChange={(e) =>
                    handleChangePlotVisibility(e.target.value as HistoryVisibilityMode)
                  }
                  className="mt-1 rounded border border-[#b8beb2] bg-[#f8f9f5] px-2.5 py-1 text-xs font-semibold text-[#1c241e] disabled:opacity-50"
                >
                  <option value="PUBLIC_ALL">เปิดเผยทุกบันทึกให้สมาชิกดูได้ (PUBLIC_ALL)</option>
                  <option value="SELECTIVE">เลือกเปิดเผยเฉพาะบางบันทึก (SELECTIVE)</option>
                  <option value="PRIVATE_ALL">ซ่อนบันทึกทั้งหมดเป็นส่วนตัว (PRIVATE_ALL)</option>
                </select>
              </div>
            </div>

            {/* แจ้งเตือนเมื่อผู้ชมไม่ใช่เจ้าของแปลง */}
            {!hasEditPermission && (
              <div className="mt-4 flex items-center gap-2 rounded border border-[#e5d5b5] bg-[#fdf8ed] px-3 py-2 text-xs text-[#6e511b]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#b45309]" />
                <span>
                  ท่านกำลังดูข้อมูลในฐานะสมาชิกท่านอื่น ระบบแสดงเฉพาะรายการบันทึกที่เจ้าของแปลงอนุญาตให้เปิดเผยเท่านั้น
                  และไม่อนุญาตให้แก้ไขบันทึกของผู้อื่น
                </span>
              </div>
            )}

            {/* รายการบันทึกกิจกรรม */}
            <div className="mt-4 space-y-3">
              {visibleLogsForSelectedPlot.length === 0 ? (
                <div className="rounded border border-dashed border-[#cfd3c9] bg-[#fafaf7] p-6 text-center text-sm text-[#4a554c]">
                  ไม่พบรายการบันทึกที่เปิดเผยสำหรับผู้เข้าชม หรือเจ้าของแปลงตั้งค่าซ่อนประวัติการทำนาไว้เป็นส่วนตัว
                </div>
              ) : (
                visibleLogsForSelectedPlot.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-md border border-[#dcded6] bg-[#fafaf7] p-4 transition hover:border-[#b8beb2]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#e8efe9] px-2 py-0.5 text-xs font-semibold text-[#1b5e20]">
                            {log.stage}
                          </span>
                          <span className="font-mono text-xs text-[#4a554c]">{log.date}</span>
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                              log.isPublic
                                ? 'bg-[#e6f4ea] text-[#137333]'
                                : 'bg-[#fce8e6] text-[#c5221f]'
                            }`}
                          >
                            {log.isPublic ? (
                              <>
                                <Eye className="h-3 w-3" />
                                <span>เปิดเผยสาธารณะ</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3 w-3" />
                                <span>ซ่อนเฉพาะเจ้าของแปลง</span>
                              </>
                            )}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-[#1c241e]">{log.title}</h3>
                      </div>

                      {hasEditPermission && (
                        <button
                          type="button"
                          onClick={() => handleToggleSingleLogVisibility(log)}
                          className="inline-flex items-center gap-1 rounded border border-[#c5c9be] bg-white px-2.5 py-1 text-xs font-medium text-[#1c241e] hover:bg-[#f1f5f2]"
                        >
                          {log.isPublic ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5 text-[#b91c1c]" />
                              <span>ตั้งเป็นซ่อนรายการนี้</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5 text-[#1b5e20]" />
                              <span>เปิดให้คนอื่นดูได้</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#3d473f]">{log.note}</p>
                    <div className="mt-2 text-[11px] text-[#5f6b61]">
                      ผู้บันทึกข้อมูล: <strong>{log.by}</strong>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* ฟอร์มเพิ่มบันทึกกิจกรรมการทำนาใหม่ (เฉพาะเจ้าของแปลง/แอดมิน) */}
            {hasEditPermission && (
              <form
                onSubmit={handleAddActivityLog}
                className="mt-6 space-y-3 border-t border-[#e6e8e1] pt-5"
              >
                <h3 className="text-sm font-bold text-[#1c241e]">
                  เพิ่มบันทึกกิจกรรมการทำนาใหม่ในแปลง "{selectedPlot.name}"
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#3d473f]">
                      ระยะการเจริญเติบโตของข้าว
                    </label>
                    <select
                      value={newLogStage}
                      onChange={(e) => setNewLogStage(e.target.value)}
                      className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                      <option value="ระยะปักดำ">ระยะปักดำ</option>
                      <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                      <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                      <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">
                        ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์
                      </option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#3d473f]">
                      หัวข้อกิจกรรมการทำนา
                    </label>
                    <input
                      type="text"
                      required
                      value={newLogTitle}
                      onChange={(e) => setNewLogTitle(e.target.value)}
                      placeholder="เช่น ตัดถอนพันธุ์ปนครั้งที่ 2 หรือ ตรวจความชื้นเมล็ดพันธุ์"
                      className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3d473f]">
                    รายละเอียดการปฏิบัติงาน / ต้นทุน / ผลการตรวจแปลง
                  </label>
                  <textarea
                    rows={2}
                    value={newLogNote}
                    onChange={(e) => setNewLogNote(e.target.value)}
                    placeholder="ระบุรายละเอียดการจัดการแปลงนา..."
                    className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#3d473f]">
                    <input
                      type="checkbox"
                      checked={newLogIsPublic}
                      onChange={(e) => setNewLogIsPublic(e.target.checked)}
                      className="h-4 w-4 accent-[#1b5e20]"
                    />
                    <span>อนุญาตให้สมาชิกอื่นดูบันทึกรายการนี้ได้ (แสดงในใบรับรองประวัติการเพาะปลูกข้าว)</span>
                  </label>
                  <button
                    type="submit"
                    className="rounded bg-[#1b5e20] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#144718]"
                  >
                    บันทึกกิจกรรมการทำนา
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* ส่วนที่ 3: ฟอร์มแยกแจ้งปัญหา 2 ช่องทาง (GROUP_ORG แจ้งกลุ่มองค์กร vs SYSTEM_ADMIN แจ้งแอดมิน/เสนอแนะระบบ) */}
          <div className="rounded-lg border border-[#d4d6ce] bg-white p-6 shadow-sm lg:col-span-5">
            <div className="border-b border-[#e6e8e1] pb-3">
              <h2 className="text-lg font-bold text-[#1c241e]">
                ตรวจสอบประวัติและประเภทปัญหาที่เกิดขึ้นในแต่ละแปลงนา
              </h2>
              <p className="mt-1 text-xs text-[#4a554c]">
                แยกช่องทางการแจ้งเรื่องระหว่าง <strong>ปัญหาแปลงนาถึงกลุ่มผู้ผลิตเมล็ดพันธุ์</strong>{' '}
                และ <strong>การแจ้งปัญหาระบบ/ข้อเสนอแนะถึงแอดมิน</strong> พร้อมระบุแปลงนาต้นทางชัดเจน
              </p>
            </div>

            {/* สวิตช์เลือกปลายทางการแจ้งเรื่อง 2 ช่องทาง */}
            <form onSubmit={handleSubmitIssueReport} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIssueAudience('GROUP_ORG');
                    setIssueType('โรคและแมลงศัตรูข้าว');
                    setIssueSeverity('ปานกลาง (เฝ้าระวังระดับกลุ่ม)');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded border p-2.5 text-xs font-bold transition ${
                    issueAudience === 'GROUP_ORG'
                      ? 'border-[#1b5e20] bg-[#edf5ef] text-[#1b5e20]'
                      : 'border-[#cfd3c9] bg-[#fafaf7] text-[#4a554c]'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4" />
                  <span>1. แจ้งกลุ่ม / องค์กร (GROUP_ORG)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIssueAudience('SYSTEM_ADMIN');
                    setIssueType('ข้อเสนอแนะหรือแจ้งปัญหาระบบสารสนเทศ');
                    setIssueSeverity('ข้อเสนอแนะเพื่อพัฒนา');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded border p-2.5 text-xs font-bold transition ${
                    issueAudience === 'SYSTEM_ADMIN'
                      ? 'border-[#1e3a8a] bg-[#eff6ff] text-[#1e3a8a]'
                      : 'border-[#cfd3c9] bg-[#fafaf7] text-[#4a554c]'
                  }`}
                >
                  <Wrench className="h-4 w-4" />
                  <span>2. แจ้งแอดมินระบบ (SYSTEM_ADMIN)</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3d473f]">
                  ระบุแปลงนาต้นทางที่เกี่ยวข้อง (สำคัญสำหรับเกษตรกรที่มีหลายแปลง)
                </label>
                <select
                  value={issuePlotId}
                  onChange={(e) => setIssuePlotId(e.target.value)}
                  className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs font-medium"
                >
                  {plots.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — ({p.rai} ไร่ {p.ngan} งาน {p.wah} ตร.ว.)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-[#3d473f]">ประเภทเรื่อง</label>
                  <input
                    type="text"
                    required
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value)}
                    className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3d473f]">ระดับความสำคัญ</label>
                  <input
                    type="text"
                    required
                    value={issueSeverity}
                    onChange={(e) => setIssueSeverity(e.target.value)}
                    className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3d473f]">
                  {issueAudience === 'GROUP_ORG'
                    ? 'รายละเอียดสภาพปัญหาในแปลงนาที่ต้องการแจ้งกลุ่ม'
                    : 'รายละเอียดปัญหาการใช้งานระบบหรือข้อเสนอแนะถึงแอดมิน'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={issueDetail}
                  onChange={(e) => setIssueDetail(e.target.value)}
                  placeholder={
                    issueAudience === 'GROUP_ORG'
                      ? 'ระบุอาการของโรคข้าว แมลงศัตรูพืช หรือพันธุ์ปน พร้อมบริเวณที่พบ...'
                      : 'ระบุปัญหาการใช้งานแผนที่ หมุดแปลงนา หรือข้อเสนอแนะเพื่อพัฒนาระบบ...'
                  }
                  className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3d473f]">
                  แนวทางแก้ไขเบื้องต้น / ข้อเสนอแนะเพิ่มเติม
                </label>
                <input
                  type="text"
                  value={issueSolution}
                  onChange={(e) => setIssueSolution(e.target.value)}
                  placeholder="ระบุการดำเนินการเบื้องต้น (ถ้ามี)"
                  className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-xs"
                />
              </div>

              <button
                type="submit"
                className={`w-full rounded px-4 py-2 text-xs font-semibold text-white ${
                  issueAudience === 'GROUP_ORG'
                    ? 'bg-[#1b5e20] hover:bg-[#144718]'
                    : 'bg-[#1e3a8a] hover:bg-[#172e6e]'
                }`}
              >
                {issueAudience === 'GROUP_ORG'
                  ? 'ส่งรายงานปัญหาแปลงนาถึงกลุ่มผู้ผลิตเมล็ดพันธุ์'
                  : 'ส่งแจ้งปัญหาระบบ / ข้อเสนอแนะถึงแอดมิน'}
              </button>
            </form>

            {/* รายการประวัติการแจ้งปัญหาแยกตามช่องทาง */}
            <div className="mt-6 border-t border-[#e6e8e1] pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#3d473f]">
                  รายการแจ้งปัญหาและข้อเสนอแนะล่าสุด
                </h3>
                <select
                  value={issueFilterAudience}
                  onChange={(e) =>
                    setIssueFilterAudience(e.target.value as 'ALL' | IssueTargetAudience)
                  }
                  className="rounded border border-[#c5c9be] bg-[#fafaf7] px-2 py-0.5 text-xs"
                >
                  <option value="ALL">ทุกช่องทาง ({issueReports.length})</option>
                  <option value="GROUP_ORG">เฉพาะแจ้งกลุ่ม/องค์กร (GROUP_ORG)</option>
                  <option value="SYSTEM_ADMIN">เฉพาะแจ้งแอดมินระบบ (SYSTEM_ADMIN)</option>
                </select>
              </div>

              <div className="mt-3 space-y-2.5">
                {filteredIssues.map((item) => (
                  <div
                    key={item.id}
                    className="rounded border border-[#dcded6] bg-[#fafaf7] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                          item.targetAudience === 'SYSTEM_ADMIN'
                            ? 'bg-[#dbeafe] text-[#1e3a8a]'
                            : 'bg-[#e8efe9] text-[#1b5e20]'
                        }`}
                      >
                        {item.targetLabel}
                      </span>
                      <span className="font-mono text-[11px] text-[#4a554c]">{item.date}</span>
                    </div>
                    <div className="mt-1.5 font-bold text-[#1c241e]">
                      {item.issueType} — <span className="text-[#1b5e20]">{item.plotName}</span> (
                      {item.plotRaiInfo})
                    </div>
                    <p className="mt-1 text-[#3d473f]">{item.detail}</p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5f6b61]">
                      <span>ผู้แจ้ง: {item.ownerName}</span>
                      <span>
                        สถานะ: <strong>{item.status}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
        )}

        {/* แท็บที่ 4: แนวโน้มราคาข้าว (วันนี้/พรุ่งนี้) & สภาพอากาศดาวเทียม (ฝนตก/ฝนแล้ง) */}
        {activeTab === 'weather' && (
          <WeatherMarketPanel
            onNavigateTab={(target) => {
              if (target === 'map' || target === 'certificate' || target === 'community' || target === 'checklists') {
                setActiveTab(target as ActiveMainTab);
              }
            }}
            onNotify={(msg) => setStatusBanner(msg)}
          />
        )}

        {/* แท็บที่ 5: ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต */}
        {activeTab === 'certificate' && (
          <SaleCertificatePanel
            currentSession={activeActor}
            plots={plots}
            activityLogs={activityLogs}
            initialPlotId={selectedPlot.id}
            onNotify={(msg) => setStatusBanner(msg)}
          />
        )}
      </main>
    </div>
  );
}
