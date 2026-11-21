"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ActorSession,
  FarmPlot,
  FarmingActivityLog,
  HistoryVisibilityMode,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_FARM_PLOTS,
  INITIAL_ISSUE_REPORTS,
  INITIAL_SERVICE_PINS,
  INITIAL_SESSIONS,
  IssueOrSystemFeedbackReport,
  IssueTargetAudience,
  LatLngTuple,
  ThungLomApiClient,
  VillageServicePin,
  canManagePlot,
} from '../types/thunglom';

export const ACTIVE_SESSION_STORAGE_KEY = 'thunglom_nextjs_active_session_v1';
export const EXPLICIT_LOGOUT_SESSION_KEY = 'thunglom_explicit_logout';
const PLOTS_STORAGE_KEY = 'thunglom_nextjs_plots_v2';
const LOGS_STORAGE_KEY = 'thunglom_nextjs_logs_v2';
const ISSUES_STORAGE_KEY = 'thunglom_nextjs_issues_v2';
const PINS_STORAGE_KEY = 'thunglom_nextjs_pins_v2';

export const apiClient = new ThungLomApiClient('http://localhost:8000');

/** คำนวณพื้นที่รูปหลายเหลี่ยมจากพิกัดละติจูด/ลองจิจูด เป็น ตร.ม. และ ไร่-งาน-ตารางวา */
export function calculatePolygonAreaThai(points: LatLngTuple[]): {
  areaSqm: number;
  decimalRai: number;
  rai: number;
  ngan: number;
  wah: number;
} {
  if (!points || points.length < 3) {
    return { areaSqm: 0, decimalRai: 0, rai: 0, ngan: 0, wah: 0 };
  }
  const earthRadius = 6378137;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [lat1, lng1] = points[i];
    const [lat2, lng2] = points[(i + 1) % points.length];
    area +=
      toRad(lng2 - lng1) *
      (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  const areaSqm = Math.round(Math.abs((area * earthRadius * earthRadius) / 2));
  const totalWah = Math.round(areaSqm / 4);
  const rai = Math.floor(totalWah / 400);
  const remWahAfterRai = totalWah % 400;
  const ngan = Math.floor(remWahAfterRai / 100);
  const wah = remWahAfterRai % 100;
  const decimalRai = Number((areaSqm / 1600).toFixed(2));
  return { areaSqm, decimalRai, rai, ngan, wah };
}

interface ThungLomContextValue {
  apiClient: ThungLomApiClient;
  activeActor: ActorSession;
  availableSessions: ActorSession[];
  switchActor: (session: ActorSession) => void;
  handleLogout: () => void;
  plots: FarmPlot[];
  selectedPlot: FarmPlot;
  hasEditPermission: boolean;
  handleSelectPlot: (plot: FarmPlot) => void;
  activityLogs: FarmingActivityLog[];
  issueReports: IssueOrSystemFeedbackReport[];
  servicePins: VillageServicePin[];
  setServicePins: React.Dispatch<React.SetStateAction<VillageServicePin[]>>;
  statusBanner: string;
  setStatusBanner: (msg: string) => void;
  undoCount: number;
  redoCount: number;
  handleAddVertexPin: () => void;
  handleAddVertexAtLatLng: (point: LatLngTuple) => void;
  handleInsertVertexAt: (afterIndex: number, point: LatLngTuple) => void;
  handleMoveVertex: (vertexIndex: number, newPoint: LatLngTuple) => void;
  handleDeleteVertexAt: (vertexIndex: number) => void;
  handleRemoveLastPin: () => void;
  handleShiftFrame: (dLat: number, dLng: number, directionLabel: string) => void;
  handleUndoPin: () => void;
  handleRedoPin: () => void;
  handleCreateNewPlot: (plotName: string, riceVariety: string) => Promise<void>;
  handleCreateNewPlotWithPoints: (
    plotName: string,
    riceVariety: string,
    points: LatLngTuple[]
  ) => Promise<void>;
  handleSaveManualSize: (payload: {
    rai: number;
    ngan: number;
    wah: number;
    lockFrameOnManualSize: boolean;
    manualSizeNote: string;
  }) => Promise<void>;
  handleUpdatePlotColor: (color: string) => void;
  handleChangePlotVisibility: (mode: HistoryVisibilityMode) => Promise<void>;
  handleToggleSingleLogVisibility: (log: FarmingActivityLog) => Promise<void>;
  handleToggleLogDone: (logId: string) => void;
  handleAddActivityLog: (payload: {
    stage: string;
    title: string;
    note: string;
    isPublic: boolean;
    date?: string;
    done?: boolean;
    photoUrl?: string;
  }) => void;
  handleSubmitIssueReport: (payload: {
    plotId: string;
    targetAudience: IssueTargetAudience;
    issueType: string;
    severity: string;
    detail: string;
    solution: string;
    photoUrl?: string;
  }) => Promise<boolean>;
  handleUpdateIssueStatus: (issueId: string, nextStatus: 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว') => void;
  handleEscalateIssueToPresident: (issueId: string) => void;
}

const ThungLomContext = createContext<ThungLomContextValue | null>(null);

export function ThungLomProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [activeActor, setActiveActor] = useState<ActorSession>(INITIAL_SESSIONS[0]);
  const [plots, setPlots] = useState<FarmPlot[]>(INITIAL_FARM_PLOTS);
  const [selectedPlotId, setSelectedPlotId] = useState<string>(INITIAL_FARM_PLOTS[0].id);
  const [activityLogs, setActivityLogs] = useState<FarmingActivityLog[]>(INITIAL_ACTIVITY_LOGS);
  const [issueReports, setIssueReports] =
    useState<IssueOrSystemFeedbackReport[]>(INITIAL_ISSUE_REPORTS);
  const [servicePins, setServicePins] = useState<VillageServicePin[]>(INITIAL_SERVICE_PINS);
  const [storageHydrated, setStorageHydrated] = useState<boolean>(false);

  // โหลดข้อมูลแปลงนา บันทึก ปัญหา และหมุดบริการจาก localStorage (รีเฟรชแล้วข้อมูลไม่หาย)
  useEffect(() => {
    try {
      const savedPlots = window.localStorage.getItem(PLOTS_STORAGE_KEY);
      if (savedPlots) {
        const parsed = JSON.parse(savedPlots);
        if (Array.isArray(parsed) && parsed.length > 0) setPlots(parsed);
      }
      const savedLogs = window.localStorage.getItem(LOGS_STORAGE_KEY);
      if (savedLogs) {
        const parsed = JSON.parse(savedLogs);
        if (Array.isArray(parsed)) setActivityLogs(parsed);
      }
      const savedIssues = window.localStorage.getItem(ISSUES_STORAGE_KEY);
      if (savedIssues) {
        const parsed = JSON.parse(savedIssues);
        if (Array.isArray(parsed)) setIssueReports(parsed);
      }
      const savedPins = window.localStorage.getItem(PINS_STORAGE_KEY);
      if (savedPins) {
        const parsed = JSON.parse(savedPins);
        if (Array.isArray(parsed) && parsed.length > 0) setServicePins(parsed);
      }
    } catch {
      // fallback to initial defaults
    } finally {
      setStorageHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(PLOTS_STORAGE_KEY, JSON.stringify(plots));
    } catch {
      // ignore quota error
    }
  }, [plots, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(activityLogs));
    } catch {
      // ignore quota error
    }
  }, [activityLogs, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(ISSUES_STORAGE_KEY, JSON.stringify(issueReports));
    } catch {
      // ignore quota error
    }
  }, [issueReports, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(PINS_STORAGE_KEY, JSON.stringify(servicePins));
    } catch {
      // ignore quota error
    }
  }, [servicePins, storageHydrated]);
  const [undoStackByPlot, setUndoStackByPlot] = useState<Record<string, LatLngTuple[][]>>({});
  const [redoStackByPlot, setRedoStackByPlot] = useState<Record<string, LatLngTuple[][]>>({});
  const [statusBanner, setStatusBanner] = useState<string>(
    'พร้อมใช้งาน: ระบบตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลงและบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก'
  );

  // โหลดเซสชันผู้ใช้งานจาก localStorage และบังคับไปหน้า /login หากเพิ่งกดออกจากระบบ
  useEffect(() => {
    try {
      const explicitLogout = window.sessionStorage.getItem(EXPLICIT_LOGOUT_SESSION_KEY);
      const savedSessionRaw = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      if (explicitLogout === 'true' && !savedSessionRaw && pathname !== '/login') {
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
      // คงค่าเริ่มต้นหากไม่สามารถอ่าน session ได้
    }
  }, [pathname, router]);

  const availableSessions = useMemo(() => {
    const exists = INITIAL_SESSIONS.some((s) => s.userId === activeActor.userId);
    return exists ? INITIAL_SESSIONS : [activeActor, ...INITIAL_SESSIONS];
  }, [activeActor]);

  const selectedPlot = useMemo(
    () => plots.find((p) => p.id === selectedPlotId) ?? plots[0],
    [plots, selectedPlotId]
  );

  const hasEditPermission = useMemo(
    () => canManagePlot(activeActor, selectedPlot),
    [activeActor, selectedPlot]
  );

  const switchActor = (session: ActorSession) => {
    setActiveActor(session);
    try {
      window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(session));
      window.sessionStorage.removeItem(EXPLICIT_LOGOUT_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    setStatusBanner(
      `สลับผู้ใช้งานเป็น "${session.name}" (${session.roleLabel}) — ระบบตรวจสอบสิทธิ์การเข้าถึงรายแปลงอัตโนมัติ`
    );
  };

  const handleLogout = () => {
    try {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      window.sessionStorage.setItem(EXPLICIT_LOGOUT_SESSION_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    router.push('/login');
  };

  const handleSelectPlot = (plot: FarmPlot) => {
    setSelectedPlotId(plot.id);
    setStatusBanner(`เลือกตรวจสอบแปลง "${plot.name}" (เจ้าของ: ${plot.ownerName})`);
  };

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
    const computed = calculatePolygonAreaThai(newPoints);
    setPlots((prev) =>
      prev.map((p) => {
        if (p.id !== selectedPlot.id) return p;
        // หากไม่ได้ล็อกตัวเลขโฉนด ให้อัปเดตเนื้อที่ตามหมุดจริงอัตโนมัติ
        if (!p.lockFrameOnManualSize) {
          return {
            ...p,
            points: newPoints,
            areaSqm: computed.areaSqm,
            decimalRai: computed.decimalRai,
            rai: computed.rai,
            ngan: computed.ngan,
            wah: computed.wah,
          };
        }
        return { ...p, points: newPoints };
      })
    );
    setStatusBanner(`${actionDescription} บนแปลง "${selectedPlot.name}" เรียบร้อยแล้ว`);
  };

  const handleInsertVertexAt = (afterIndex: number, point: LatLngTuple) => {
    const nextPoints = [...selectedPlot.points];
    nextPoints.splice(afterIndex + 1, 0, point);
    updatePlotPoints(
      nextPoints,
      `แทรกหมุดใหม่ระหว่างจุด #${afterIndex + 1} และ #${
        ((afterIndex + 1) % selectedPlot.points.length) + 1
      }`
    );
  };

  const handleDeleteVertexAt = (vertexIndex: number) => {
    if (selectedPlot.points.length <= 3) {
      setStatusBanner('รูปหลายเหลี่ยมของแปลงนาต้องมีหมุดพิกัดอย่างน้อย 3 จุด');
      return;
    }
    const nextPoints = selectedPlot.points.filter((_, idx) => idx !== vertexIndex);
    updatePlotPoints(nextPoints, `ลบหมุดพิกัดจุด #${vertexIndex + 1}`);
  };

  const handleAddVertexPin = () => {
    const pts = selectedPlot.points;
    const last = pts[pts.length - 1] ?? [19.315, 99.982];
    const first = pts[0] ?? [19.316, 99.983];
    const midLat = Number(((last[0] + first[0]) / 2 + 0.00045).toFixed(6));
    const midLng = Number(((last[1] + first[1]) / 2 + 0.00035).toFixed(6));
    updatePlotPoints([...pts, [midLat, midLng]], `ปักหมุดพิกัดที่ #${pts.length + 1} เพิ่มเติม`);
  };

  const handleAddVertexAtLatLng = (point: LatLngTuple) => {
    const pts = selectedPlot.points;
    if (pts.length < 3) {
      updatePlotPoints(
        [...pts, point],
        `ปักหมุดพิกัดที่ #${pts.length + 1} (${point[0].toFixed(5)}, ${point[1].toFixed(5)})`
      );
      return;
    }

    // หาด้านของขอบแปลงที่ใกล้จุดที่คลิกมากที่สุด เพื่อแทรกหมุดไม่ให้เส้นขอบไขว้กัน
    let bestEdgeIdx = pts.length - 1;
    let bestDistSq = Number.POSITIVE_INFINITY;
    const [px, py] = point;

    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      const abx = bx - ax;
      const aby = by - ay;
      const abLenSq = abx * abx + aby * aby;
      const t =
        abLenSq > 0
          ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenSq))
          : 0;
      const projX = ax + t * abx;
      const projY = ay + t * aby;
      const distSq = (px - projX) * (px - projX) + (py - projY) * (py - projY);
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestEdgeIdx = i;
      }
    }

    const nextPoints = [...pts];
    nextPoints.splice(bestEdgeIdx + 1, 0, point);
    updatePlotPoints(
      nextPoints,
      `ปักหมุดพิกัดใหม่ตรงจุด #${bestEdgeIdx + 2} (${point[0].toFixed(5)}, ${point[1].toFixed(5)})`
    );
  };

  const handleMoveVertex = (vertexIndex: number, newPoint: LatLngTuple) => {
    const nextPoints = selectedPlot.points.map<LatLngTuple>((pt, idx) =>
      idx === vertexIndex ? newPoint : pt
    );
    updatePlotPoints(
      nextPoints,
      `ลากปรับพิกัดหมุด #${vertexIndex + 1} ไปยัง (${newPoint[0].toFixed(5)}, ${newPoint[1].toFixed(5)})`
    );
  };

  const handleRemoveLastPin = () => {
    if (selectedPlot.points.length <= 3) {
      setStatusBanner('รูปหลายเหลี่ยมของแปลงนาต้องมีหมุดพิกัดอย่างน้อย 3 จุด');
      return;
    }
    updatePlotPoints(selectedPlot.points.slice(0, -1), 'ลบหมุดพิกัดจุดล่าสุด');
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

  const handleCreateNewPlot = async (plotName: string, riceVariety: string) => {
    const trimmedName = plotName.trim();
    if (!trimmedName) return;

    const baseOffset = plots.length * 0.0009;
    const defaultPoints: LatLngTuple[] = [
      [19.313 + baseOffset, 99.983 + baseOffset],
      [19.3142 + baseOffset, 99.9845 + baseOffset],
      [19.3128 + baseOffset, 99.9854 + baseOffset],
      [19.3118 + baseOffset, 99.9839 + baseOffset],
    ];

    const result = await apiClient.createFarmPlot({
      name: trimmedName,
      memberId: activeActor.memberId,
      ownerName: activeActor.name.split(' (')[0],
      ownerRole: activeActor.roleLabel,
      riceVariety,
      color: '#2e7d32',
      rai: 5,
      ngan: 2,
      wah: 0,
      decimalRai: 5.5,
      areaSqm: 8800,
      points: defaultPoints,
      lockFrameOnManualSize: true,
      manualSizeNote: 'เพิ่มแปลงเพาะปลูกใหม่ (Multi-Plot) โดยเกษตรกรเจ้าของแปลง',
      historyVisibility: 'PUBLIC_ALL',
    });

    setPlots((prev) => [...prev, result.data]);
    setSelectedPlotId(result.data.id);
    setStatusBanner(
      `เพิ่มแปลงเพาะปลูก "${result.data.name}" สำเร็จ (${
        result.syncedWithBackend ? 'ซิงค์กับ FastAPI แล้ว' : 'บันทึกในสถานะเครื่องลูกข่าย'
      })`
    );
  };

  const handleCreateNewPlotWithPoints = async (
    plotName: string,
    riceVariety: string,
    points: LatLngTuple[]
  ) => {
    const trimmedName = plotName.trim();
    if (!trimmedName || points.length < 3) return;
    const area = calculatePolygonAreaThai(points);
    const palette = ['#1b5e20', '#0277bd', '#ad1457', '#e65100', '#6a1b9a', '#00695c'];
    const color = palette[plots.length % palette.length];

    const result = await apiClient.createFarmPlot({
      name: trimmedName,
      memberId: activeActor.memberId,
      ownerName: activeActor.name.split(' (')[0],
      ownerRole: activeActor.roleLabel,
      riceVariety,
      color,
      rai: area.rai,
      ngan: area.ngan,
      wah: area.wah,
      decimalRai: area.decimalRai,
      areaSqm: area.areaSqm,
      points,
      lockFrameOnManualSize: false,
      manualSizeNote: 'วาดขอบเขตแปลงนาจากพิกัดดาวเทียมโดยตรงบนแผนที่',
      historyVisibility: 'PUBLIC_ALL',
    });

    setPlots((prev) => [...prev, result.data]);
    setSelectedPlotId(result.data.id);
    setStatusBanner(
      `บันทึกแปลงนาใหม่ "${result.data.name}" (${area.rai} ไร่ ${area.ngan} งาน ${area.wah} ตร.ว. • ${points.length} หมุด) สำเร็จ`
    );
  };

  const handleSaveManualSize = async (payload: {
    rai: number;
    ngan: number;
    wah: number;
    lockFrameOnManualSize: boolean;
    manualSizeNote: string;
  }) => {
    if (!hasEditPermission) {
      setStatusBanner(
        'ไม่สามารถแก้ไขขนาดแปลงนาของสมาชิกรายอื่นได้ (ระบบตรวจสอบสิทธิ์เจ้าของแปลงทำงานอยู่)'
      );
      return;
    }

    const decimalRai = Number(
      (payload.rai + payload.ngan / 4 + payload.wah / 400).toFixed(2)
    );
    const areaSqm = Math.round(decimalRai * 1600);

    const updatedPlot: FarmPlot = {
      ...selectedPlot,
      rai: payload.rai,
      ngan: payload.ngan,
      wah: payload.wah,
      decimalRai,
      areaSqm,
      lockFrameOnManualSize: payload.lockFrameOnManualSize,
      manualSizeNote: payload.manualSizeNote,
    };

    const syncResult = await apiClient.updateManualPlotSizeKeepFrame(
      selectedPlot.id,
      {
        rai: payload.rai,
        ngan: payload.ngan,
        wah: payload.wah,
        lockFrame: payload.lockFrameOnManualSize,
        note: payload.manualSizeNote,
      },
      { role: activeActor.role, memberCode: activeActor.memberId }
    );

    setPlots((prev) => prev.map((p) => (p.id === selectedPlot.id ? updatedPlot : p)));
    setStatusBanner(
      `อัปเดตเนื้อที่แปลง "${selectedPlot.name}" เป็น ${payload.rai} ไร่ ${payload.ngan} งาน ${payload.wah} ตร.ว. โดยคงกรอบหมุดบนแผนที่เดิมไว้ไม่เพี้ยน (${
        syncResult.syncedWithBackend ? 'ซิงค์กับ FastAPI แล้ว' : 'โหมดออฟไลน์'
      })`
    );
  };

  const handleUpdatePlotColor = (color: string) => {
    if (!hasEditPermission) {
      setStatusBanner('เฉพาะเจ้าของแปลงหรือแอดมินเท่านั้นที่เปลี่ยนสีสัญลักษณ์แปลงนาได้');
      return;
    }
    setPlots((prev) =>
      prev.map((p) => (p.id === selectedPlot.id ? { ...p, color, strokeColor: color } : p))
    );
    setStatusBanner(`เปลี่ยนสีสัญลักษณ์ของแปลง "${selectedPlot.name}" เป็น ${color} เรียบร้อยแล้ว`);
  };

  const handleToggleLogDone = (logId: string) => {
    if (!hasEditPermission) {
      setStatusBanner('ระบบป้องกันการแก้ไขข้ามเจ้าของ: ท่านไม่สามารถเปลี่ยนสถานะบันทึกของผู้อื่นได้');
      return;
    }
    setActivityLogs((prev) =>
      prev.map((item) => (item.id === logId ? { ...item, done: !item.done } : item))
    );
  };

  const handleChangePlotVisibility = async (mode: HistoryVisibilityMode) => {
    if (!hasEditPermission) {
      setStatusBanner('เฉพาะเจ้าของแปลงหรือแอดมินเท่านั้นที่ปรับระดับการเปิดเผยประวัติแปลงนาได้');
      return;
    }
    const syncResult = await apiClient.updatePlotPrivacy(selectedPlot.id, mode, {
      role: activeActor.role,
      memberCode: activeActor.memberId,
    });
    setPlots((prev) =>
      prev.map((p) => (p.id === selectedPlot.id ? { ...p, historyVisibility: mode } : p))
    );
    const modeLabel =
      mode === 'PUBLIC_ALL'
        ? 'เปิดเผยทุกบันทึกให้สมาชิกดูได้'
        : mode === 'SELECTIVE'
        ? 'เลือกเปิดเผยเฉพาะบางบันทึก'
        : 'ซ่อนบันทึกทั้งหมดเป็นส่วนตัว';
    setStatusBanner(
      `ตั้งค่าความเป็นส่วนตัวแปลง "${selectedPlot.name}" เป็น "${modeLabel}" (${
        syncResult.syncedWithBackend ? 'ซิงค์กับ FastAPI แล้ว' : 'บันทึกเรียบร้อย'
      })`
    );
  };

  const handleToggleSingleLogVisibility = async (log: FarmingActivityLog) => {
    if (!hasEditPermission) {
      setStatusBanner('ระบบป้องกันการแก้ไขข้ามเจ้าของ: ท่านไม่สามารถเปลี่ยนสถานะบันทึกของผู้อื่นได้');
      return;
    }
    const nextPublic = !log.isPublic;
    await apiClient.toggleLogVisibility(log.id, nextPublic, {
      role: activeActor.role,
      memberCode: activeActor.memberId,
    });
    setActivityLogs((prev) =>
      prev.map((item) => (item.id === log.id ? { ...item, isPublic: nextPublic } : item))
    );
    setStatusBanner(
      `เปลี่ยนสถานะรายการ "${log.title}" เป็น ${
        nextPublic ? 'เปิดเผยให้สมาชิกดูได้' : 'ซ่อนไว้ดูเฉพาะเจ้าของแปลง'
      }`
    );
  };

  const handleAddActivityLog = (payload: {
    stage: string;
    title: string;
    note: string;
    isPublic: boolean;
    date?: string;
    done?: boolean;
    photoUrl?: string;
  }) => {
    if (!hasEditPermission) {
      setStatusBanner('ไม่สามารถเพิ่มบันทึกกิจกรรมการทำนาในแปลงของสมาชิกรายอื่นได้');
      return;
    }
    if (!payload.title.trim()) return;

    const createdLog: FarmingActivityLog = {
      id: `LOG-${Date.now().toString().slice(-5)}`,
      plotId: selectedPlot.id,
      date: payload.date || new Date().toISOString().slice(0, 10),
      stage: payload.stage,
      title: payload.title.trim(),
      note: payload.note.trim() || 'ปฏิบัติตามมาตรฐานการผลิตเมล็ดพันธุ์ข้าวคุณภาพดี',
      done: payload.done ?? true,
      isPublic: payload.isPublic,
      photoUrl: payload.photoUrl,
      by: activeActor.name.split(' (')[0],
      likes: 0,
      likedBy: [],
    };

    setActivityLogs((prev) => [createdLog, ...prev]);
    setStatusBanner(`บันทึกกิจกรรมการทำนา "${createdLog.title}" ลงในแปลง "${selectedPlot.name}" แล้ว`);
  };

  const handleSubmitIssueReport = async (payload: {
    plotId: string;
    targetAudience: IssueTargetAudience;
    issueType: string;
    severity: string;
    detail: string;
    solution: string;
    photoUrl?: string;
  }): Promise<boolean> => {
    if (!payload.detail.trim()) return false;

    const sourcePlot = plots.find((p) => p.id === payload.plotId) ?? selectedPlot;
    const isFarmerOrSeedling =
      payload.targetAudience === 'GROUP_ORG' &&
      (activeActor.role === 'FARMER' || payload.issueType.includes('ต้นกล้า'));

    if (isFarmerOrSeedling && !payload.photoUrl) {
      setStatusBanner('กรุณาแนบรูปภาพหลักฐานประกอบการแจ้งปัญหาโรคพืชหรือขอรับต้นกล้าก่อนส่งรายงาน');
      return false;
    }

    const plotRaiInfo = `${sourcePlot.rai} ไร่ ${sourcePlot.ngan} งาน ${sourcePlot.wah} ตร.ว.`;
    const firstPt = sourcePlot.points?.[0];
    const plotCoords = firstPt
      ? `${firstPt[0].toFixed(5)}, ${firstPt[1].toFixed(5)}`
      : '19.31420, 99.98450';

    const result = await apiClient.submitIssueOrSystemFeedback(
      {
        plotId: sourcePlot.id,
        plotName: sourcePlot.name,
        plotRaiInfo,
        ownerName: activeActor.name.split(' (')[0],
        targetAudience: payload.targetAudience,
        issueType: payload.issueType,
        severity: payload.severity,
        detail: payload.detail.trim(),
        solution:
          payload.solution.trim() ||
          (payload.targetAudience === 'SYSTEM_ADMIN'
            ? 'รอแอดมินผู้ดูแลระบบสารสนเทศตรวจสอบและปรับปรุง'
            : 'รอสมาชิกองค์กรคัดกรองเบื้องต้น หรือส่งต่อให้ประธานกลุ่มพิจารณา'),
      },
      activeActor.name
    );

    const enrichedIssue: IssueOrSystemFeedbackReport = {
      ...result.data,
      status: 'รอดำเนินการ',
      plotCoords,
      photoUrl: payload.photoUrl,
      escalatedToPresident: false,
    };

    setIssueReports((prev) => [enrichedIssue, ...prev]);
    setStatusBanner(
      `ส่งรายงาน "${enrichedIssue.targetLabel}" สถานะ "รอดำเนินการ" พร้อมพิกัดแปลง "${sourcePlot.name}" เรียบร้อยแล้ว`
    );
    return true;
  };

  const handleUpdateIssueStatus = (
    issueId: string,
    nextStatus: 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว'
  ) => {
    if (activeActor.role === 'FARMER') {
      setStatusBanner('เฉพาะสมาชิกองค์กร ประธาน หรือแอดมินเท่านั้นที่ปรับสถานะรายการแจ้งปัญหาได้');
      return;
    }
    const target = issueReports.find((i) => i.id === issueId);
    if (
      target?.escalatedToPresident &&
      nextStatus === 'แก้ไขแล้ว' &&
      !['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(activeActor.role)
    ) {
      setStatusBanner('เคสที่ส่งต่อให้ประธานแล้ว เฉพาะประธานหรือแอดมินเท่านั้นที่อนุมัติปิดเคสได้');
      return;
    }
    setIssueReports((prev) =>
      prev.map((item) => (item.id === issueId ? { ...item, status: nextStatus } : item))
    );
    setStatusBanner(`อัปเดตสถานะรายการปัญหาเป็น "${nextStatus}" เรียบร้อยแล้ว`);
  };

  const handleEscalateIssueToPresident = (issueId: string) => {
    if (activeActor.role === 'FARMER') {
      setStatusBanner('เฉพาะสมาชิกองค์กรขึ้นไปเท่านั้นที่ส่งต่อเคสให้ประธานได้');
      return;
    }
    setIssueReports((prev) =>
      prev.map((item) =>
        item.id === issueId
          ? {
              ...item,
              escalatedToPresident: true,
              status: 'กำลังตรวจสอบ',
              escalatedBy: activeActor.name.split(' (')[0],
            }
          : item
      )
    );
    setStatusBanner('ส่งต่อเคสปัญหา/ขอรับต้นกล้าให้ประธานกลุ่มพิจารณาเรียบร้อยแล้ว');
  };

  const value: ThungLomContextValue = {
    apiClient,
    activeActor,
    availableSessions,
    switchActor,
    handleLogout,
    plots,
    selectedPlot,
    hasEditPermission,
    handleSelectPlot,
    activityLogs,
    issueReports,
    servicePins,
    setServicePins,
    statusBanner,
    setStatusBanner,
    undoCount: undoStackByPlot[selectedPlot.id]?.length ?? 0,
    redoCount: redoStackByPlot[selectedPlot.id]?.length ?? 0,
    handleAddVertexPin,
    handleAddVertexAtLatLng,
    handleInsertVertexAt,
    handleMoveVertex,
    handleDeleteVertexAt,
    handleRemoveLastPin,
    handleShiftFrame,
    handleUndoPin,
    handleRedoPin,
    handleCreateNewPlot,
    handleCreateNewPlotWithPoints,
    handleSaveManualSize,
    handleUpdatePlotColor,
    handleChangePlotVisibility,
    handleToggleSingleLogVisibility,
    handleToggleLogDone,
    handleAddActivityLog,
    handleSubmitIssueReport,
    handleUpdateIssueStatus,
    handleEscalateIssueToPresident,
  };

  return <ThungLomContext.Provider value={value}>{children}</ThungLomContext.Provider>;
}

export function useThungLom() {
  const ctx = useContext(ThungLomContext);
  if (!ctx) {
    throw new Error('useThungLom must be used inside ThungLomProvider');
  }
  return ctx;
}
