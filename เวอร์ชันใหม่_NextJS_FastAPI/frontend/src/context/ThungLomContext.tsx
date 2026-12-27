"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { API_BASE_URL, buildActorHeaders } from '../types/thunglom';
import { findOverlappingPlot } from '../utils/plotGeometry';
import { getSupabaseClient } from '../lib/supabaseClient';
import {
  ActorSession,
  AnyHistoryVisibilityMode,
  EscalationMode,
  FarmPlot,
  FarmingActivityLog,
  HISTORY_VISIBILITY_META,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_FARM_PLOTS,
  INITIAL_ISSUE_REPORTS,
  INITIAL_RICE_VARIETIES,
  INITIAL_RICE_VARIETY_REQUESTS,
  INITIAL_SERVICE_PINS,
  INITIAL_SESSIONS,
  IssueOrSystemFeedbackReport,
  IssueStatus,
  IssueTargetAudience,
  LatLngTuple,
  MapAlertVisibility,
  PIN_APPROVAL_STATUS_LABEL,
  PIN_CATEGORY_META,
  PinApprovalStatus,
  PlotEditHistoryEntry,
  PlotLiveStatus,
  RiceVariety,
  RiceVarietyRequest,
  ThungLomApiClient,
  VillageServicePin,
  WorkflowCustomStep,
  canApproveRiceVarietyRequest,
  canApproveServicePins,
  canDeleteServicePin,
  canEditServicePin,
  canEscalateIssue,
  canManagePlot,
  canPublishRiceVariety,
  canReviewIssueAsMember,
  canSubmitRiceVarietyRequest,
  canUpdateIssueStatus,
  normalizeIssueWorkflowStage,
  normalizeVisibilityMode,
  toLegacyVisibilityMode,
} from '../types/thunglom';

export const ACTIVE_SESSION_STORAGE_KEY = 'thunglom_nextjs_active_session_v1';
export const EXPLICIT_LOGOUT_SESSION_KEY = 'thunglom_explicit_logout';
const PLOTS_STORAGE_KEY = 'thunglom_nextjs_plots_v3';
const LOGS_STORAGE_KEY = 'thunglom_nextjs_logs_v3';
const ISSUES_STORAGE_KEY = 'thunglom_nextjs_issues_v3';
const PINS_STORAGE_KEY = 'thunglom_nextjs_pins_v3';
const RICE_VARIETIES_STORAGE_KEY = 'thunglom_nextjs_rice_varieties_v2';
const RICE_REQUESTS_STORAGE_KEY = 'thunglom_nextjs_rice_requests_v2';

export const apiClient = new ThungLomApiClient();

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

const PHRAE_SHIFT_LAT = -1.088645;
const PHRAE_SHIFT_LNG = 0.257058;

function shiftPhayaoCoordToPhrae(lat: number, lng: number): LatLngTuple {
  if (lat >= 19.2 && lat <= 19.4 && lng >= 99.8 && lng <= 100.1) {
    return [
      Number((lat + PHRAE_SHIFT_LAT).toFixed(6)),
      Number((lng + PHRAE_SHIFT_LNG).toFixed(6)),
    ];
  }
  return [lat, lng];
}

function sanitizePlotPoints(points: unknown, plotId?: string): LatLngTuple[] {
  const valid = Array.isArray(points)
    ? points
        .filter(
          (pt): pt is LatLngTuple =>
            Array.isArray(pt) &&
            pt.length >= 2 &&
            typeof pt[0] === 'number' &&
            typeof pt[1] === 'number' &&
            Number.isFinite(pt[0]) &&
            Number.isFinite(pt[1]) &&
            Math.abs(pt[0]) <= 90 &&
            Math.abs(pt[1]) <= 180
        )
        .map(([lat, lng]) => shiftPhayaoCoordToPhrae(lat, lng))
    : [];
  if (valid.length >= 3) return valid;
  const fallback =
    INITIAL_FARM_PLOTS.find((p) => p.id === plotId)?.points ?? INITIAL_FARM_PLOTS[0].points;
  return fallback;
}

const PLOT_APPROVAL_KEY = 'thunglom_plot_approval_v1';

interface PlotApprovalMeta {
  approvalStatus: PinApprovalStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  pendingEditReason?: string;
}

function readPlotApprovalOverride(plotId: string): PlotApprovalMeta | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(PLOT_APPROVAL_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, PlotApprovalMeta>;
    return map[plotId];
  } catch {
    return undefined;
  }
}

function savePlotApprovalOverride(plotId: string, meta: PlotApprovalMeta): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(PLOT_APPROVAL_KEY);
    const map: Record<string, PlotApprovalMeta> = raw ? JSON.parse(raw) : {};
    map[plotId] = meta;
    window.localStorage.setItem(PLOT_APPROVAL_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function normalizeStoredPlot(raw: FarmPlot): FarmPlot {
  const canonical = normalizeVisibilityMode(raw.visibilityMode ?? raw.historyVisibility);
  const safePoints = sanitizePlotPoints(raw.points, raw.id);
  const approvalOverride = readPlotApprovalOverride(raw.id);
  return {
    ...raw,
    points: safePoints,
    visibilityMode: canonical,
    historyVisibility: toLegacyVisibilityMode(canonical),
    approvalStatus: approvalOverride?.approvalStatus ?? raw.approvalStatus ?? 'APPROVED',
    approvedBy: approvalOverride?.approvedBy ?? raw.approvedBy ?? null,
    approvedAt: approvalOverride?.approvedAt ?? raw.approvedAt ?? null,
    pendingEditReason: approvalOverride?.pendingEditReason ?? raw.pendingEditReason,
  };
}

const ISSUE_MAP_VISIBILITY_KEY = 'thunglom_issue_map_visibility_v1';

function readMapVisibilityOverride(issueId: string): MapAlertVisibility | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(ISSUE_MAP_VISIBILITY_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, string>;
    const val = map[issueId];
    if (val === 'FARMER' || val === 'MEMBERS' || val === 'LEADERS') return val;
  } catch {
    // ignore storage errors
  }
  return undefined;
}

function saveMapVisibilityOverride(issueId: string, visibility: MapAlertVisibility): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(ISSUE_MAP_VISIBILITY_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[issueId] = visibility;
    window.localStorage.setItem(ISSUE_MAP_VISIBILITY_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function normalizeStoredIssue(raw: IssueOrSystemFeedbackReport): IssueOrSystemFeedbackReport {
  const workflowStage = normalizeIssueWorkflowStage(raw);
  const escalationMode: EscalationMode =
    raw.escalationMode === 'AUTO'
      ? 'AUTO'
      : raw.escalationMode === 'NONE'
      ? 'NONE'
      : 'MANUAL';
  const escalated = Boolean(raw.escalatedToPresident);
  const memberReviewed =
    raw.memberReviewed !== undefined
      ? Boolean(raw.memberReviewed)
      : escalated || workflowStage !== 'SUBMITTED';
  const mapAlertVisibility: MapAlertVisibility =
    raw.mapAlertVisibility ?? readMapVisibilityOverride(raw.id) ?? 'MEMBERS';
  return {
    ...raw,
    workflowStage,
    escalationMode,
    mapAlertVisibility,
    memberReviewed,
    escalatedToPresident: escalated,
    manualForwardConfirmed:
      raw.manualForwardConfirmed !== undefined ? Boolean(raw.manualForwardConfirmed) : escalated,
  };
}

function normalizeStoredPin(raw: VillageServicePin): VillageServicePin {
  const [safeLat, safeLng] = shiftPhayaoCoordToPhrae(raw.lat, raw.lng);
  return {
    ...raw,
    lat: safeLat,
    lng: safeLng,
    categoryLabel:
      raw.categoryLabel || PIN_CATEGORY_META[raw.category]?.label || 'บริการชุมชนอื่นๆ',
    approvalStatus: raw.approvalStatus || 'PENDING',
  };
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
  riceVarieties: RiceVariety[];
  riceVarietyRequests: RiceVarietyRequest[];
  isBackendOnline: boolean;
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
  handleMovePlotByDelta: (dLat: number, dLng: number) => void;
  handleUndoPin: () => void;
  handleRedoPin: () => void;
  handleCreateNewPlot: (plotName: string, riceVariety: string) => Promise<void>;
  handleCreateNewPlotWithPoints: (
    plotName: string,
    riceVariety: string,
    points: LatLngTuple[]
  ) => Promise<boolean>;
  handleSaveManualSize: (payload: {
    rai: number;
    ngan: number;
    wah: number;
    lockFrameOnManualSize: boolean;
    manualSizeNote: string;
  }) => Promise<void>;
  handleToggleLockFrame: (locked: boolean) => Promise<void>;
  handleUpdatePlotColor: (color: string) => Promise<void>;
  plotEditHistoryByPlotId: Record<string, PlotEditHistoryEntry[]>;
  loadPlotEditHistory: (plotId: string) => Promise<void>;
  handleRollbackPlot: (plotId: string, historyId: string) => Promise<boolean>;
  handleApprovePlot: (plotId: string, decision: PinApprovalStatus, comment?: string) => void;
  handleChangePlotVisibility: (mode: AnyHistoryVisibilityMode, plotId?: string, sharedWith?: string[]) => Promise<void>;
  handleSetPlotArchived: (plotId: string, archived: boolean, plotHint?: FarmPlot) => Promise<FarmPlot | undefined>;
  handleDeletePlot: (plotId: string) => Promise<boolean>;
  handleDeleteIssueReport: (issueId: string) => Promise<boolean>;
  handleToggleSingleLogVisibility: (log: FarmingActivityLog) => Promise<void>;
  handleToggleLogDone: (logId: string) => Promise<void>;
  handleUpdateActivityLog: (
    logId: string,
    patch: {
      done?: boolean;
      title?: string;
      note?: string;
      stage?: string;
      date?: string;
      isPublic?: boolean;
      photoUrl?: string;
    }
  ) => Promise<boolean>;
  handleAddActivityLog: (payload: {
    plotId?: string;
    stage: string;
    title: string;
    note: string;
    isPublic: boolean;
    date?: string;
    done?: boolean;
    photoUrl?: string;
  }) => Promise<void>;
  handlePrependLocalActivityLog: (log: FarmingActivityLog) => void;
  handleDeleteActivityLog: (logId: string) => Promise<boolean>;
  handleApproveServicePin: (pinId: string, decision: PinApprovalStatus) => Promise<boolean>;
  handleUpdateServicePin: (
    pinId: string,
    patch: Partial<
      Pick<
        VillageServicePin,
        | 'category'
        | 'categoryLabel'
        | 'name'
        | 'ownerName'
        | 'phone'
        | 'priceRate'
        | 'description'
        | 'lat'
        | 'lng'
        | 'photoUrl'
        | 'approvalStatus'
        | 'approvedBy'
        | 'approvedAt'
      >
    >
  ) => Promise<boolean>;
  handleDeleteServicePin: (pinId: string) => Promise<boolean>;
  handleSubmitIssueReport: (payload: {
    plotId: string;
    targetAudience: IssueTargetAudience;
    issueType: string;
    severity: string;
    detail: string;
    solution: string;
    photoUrl?: string;
    escalationMode?: EscalationMode;
    mapAlertVisibility?: MapAlertVisibility;
  }) => Promise<boolean>;
  handleMemberReviewIssue: (
    issueId: string,
    options?: { escalationMode?: EscalationMode; note?: string }
  ) => Promise<boolean>;
  handleUpdateIssueStatus: (
    issueId: string,
    nextStatus: IssueStatus,
    solution?: string
  ) => Promise<void>;
  handleEditIssueDetails: (
    issueId: string,
    patch: {
      detail: string;
      solution: string;
      severity?: string;
      mapAlertVisibility?: MapAlertVisibility;
    }
  ) => void;
  handleAddIssueReply: (
    issueId: string,
    message: string,
    options?: { kind?: 'QUESTION' | 'ANSWER' | 'COMMENT'; photoUrl?: string; pinned?: boolean }
  ) => void;
  handleAddIssueCustomStep: (issueId: string, title: string, reason?: string) => Promise<void>;
  handleUpdateIssueCustomStep: (
    issueId: string,
    stepId: string,
    statusVal: WorkflowCustomStep['status']
  ) => Promise<void>;
  handleUpdatePlotLiveStatus: (
    plotId: string,
    payload: { liveStatus: PlotLiveStatus; liveStatusNote?: string; liveSteps?: WorkflowCustomStep[] }
  ) => Promise<void>;
  handleEscalateIssueToPresident: (
    issueId: string,
    options?: { forwardToExecutives?: boolean; escalationMode?: EscalationMode }
  ) => Promise<void>;
  handleRequestRiceVariety: (payload: {
    code: string;
    nameTh: string;
    description: string;
    harvestDays?: number;
  }) => Promise<boolean>;
  handleApproveRiceVarietyRequest: (
    requestId: string,
    decision: 'APPROVE' | 'REJECT',
    reason?: string
  ) => Promise<boolean>;
  handlePublishRiceVariety: (requestId: string) => Promise<boolean>;
}

const ThungLomContext = createContext<ThungLomContextValue | null>(null);

function isSameActorSession(a: ActorSession, b: ActorSession): boolean {
  return (
    a.userId === b.userId &&
    a.memberId === b.memberId &&
    a.name === b.name &&
    a.role === b.role &&
    a.roleLabel === b.roleLabel &&
    (a.avatarUrl ?? '') === (b.avatarUrl ?? '') &&
    (a.phone ?? '') === (b.phone ?? '') &&
    (a.email ?? '') === (b.email ?? '')
  );
}

function ThungLomRouteSessionSync({
  onSyncActor,
  onHydrated,
}: {
  onSyncActor: (session: ActorSession) => void;
  onHydrated: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  // 2. โหลดเซสชันผู้ใช้งานจาก localStorage และจัดการเส้นทาง /login และ /welcome
  useEffect(() => {
    try {
      const explicitLogout = window.sessionStorage.getItem(EXPLICIT_LOGOUT_SESSION_KEY);
      const savedSessionRaw =
        window.sessionStorage.getItem(ACTIVE_SESSION_STORAGE_KEY) ||
        window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);

      if (
        explicitLogout === 'true' &&
        !savedSessionRaw &&
        pathname !== '/login' &&
        pathname !== '/auth/callback' &&
        pathname !== '/welcome'
      ) {
        router.replace('/login');
        return;
      }
      if (
        !savedSessionRaw &&
        pathname !== '/login' &&
        pathname !== '/auth/callback' &&
        pathname !== '/welcome'
      ) {
        router.replace('/welcome');
        return;
      }
      if (savedSessionRaw) {
        const parsed = JSON.parse(savedSessionRaw) as ActorSession;
        if (parsed && parsed.userId && parsed.role) {
          onSyncActor(parsed);
        }
      }
    } catch {
      // คงค่าเริ่มต้นหากไม่สามารถอ่าน session ได้
    } finally {
      onHydrated();
    }
  }, [pathname, router, onSyncActor, onHydrated]);

  return null;
}

export function ThungLomProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [activeActor, setActiveActor] = useState<ActorSession>(INITIAL_SESSIONS[0]);
  const [plots, setPlots] = useState<FarmPlot[]>(INITIAL_FARM_PLOTS);
  const [selectedPlotId, setSelectedPlotId] = useState<string>(INITIAL_FARM_PLOTS[0].id);
  const [activityLogs, setActivityLogs] = useState<FarmingActivityLog[]>(INITIAL_ACTIVITY_LOGS);
  const [issueReports, setIssueReports] =
    useState<IssueOrSystemFeedbackReport[]>(INITIAL_ISSUE_REPORTS);
  const [servicePins, setServicePins] = useState<VillageServicePin[]>(INITIAL_SERVICE_PINS);
  const [riceVarieties, setRiceVarieties] = useState<RiceVariety[]>(INITIAL_RICE_VARIETIES);
  const [riceVarietyRequests, setRiceVarietyRequests] = useState<RiceVarietyRequest[]>(
    INITIAL_RICE_VARIETY_REQUESTS
  );
  const [storageHydrated, setStorageHydrated] = useState<boolean>(false);
  const [sessionHydrated, setSessionHydrated] = useState<boolean>(false);
  const [isBackendOnline, setIsBackendOnline] = useState<boolean>(false);
  const [undoStackByPlot, setUndoStackByPlot] = useState<Record<string, LatLngTuple[][]>>({});
  const [redoStackByPlot, setRedoStackByPlot] = useState<Record<string, LatLngTuple[][]>>({});
  const [statusBanner, setStatusBanner] = useState<string>(
    'พร้อมใช้งาน: ระบบตรวจสอบข้อมูลพื้นที่เพาะปลูกรายแปลงและบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก'
  );

  // 1. โหลดข้อมูลจาก localStorage (พร้อมแปลงข้อมูลรุ่นเดิมให้ตรงมาตรฐาน)
  useEffect(() => {
    try {
      const savedPlots = window.localStorage.getItem(PLOTS_STORAGE_KEY);
      if (savedPlots) {
        const parsed = JSON.parse(savedPlots);
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          !parsed.some((p: FarmPlot) => String(p.id).startsWith('plot-0'))
        ) {
          setPlots(parsed.map(normalizeStoredPlot));
        }
      }
      const savedLogs = window.localStorage.getItem(LOGS_STORAGE_KEY);
      if (savedLogs) {
        const parsed = JSON.parse(savedLogs);
        if (Array.isArray(parsed)) setActivityLogs(parsed);
      }
      const savedIssues = window.localStorage.getItem(ISSUES_STORAGE_KEY);
      if (savedIssues) {
        const parsed = JSON.parse(savedIssues);
        if (Array.isArray(parsed)) setIssueReports(parsed.map(normalizeStoredIssue));
      }
      const savedPins = window.localStorage.getItem(PINS_STORAGE_KEY);
      if (savedPins) {
        const parsed = JSON.parse(savedPins);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setServicePins(parsed.map(normalizeStoredPin));
        }
      }
      const savedVarieties = window.localStorage.getItem(RICE_VARIETIES_STORAGE_KEY);
      if (savedVarieties) {
        const parsed = JSON.parse(savedVarieties);
        if (Array.isArray(parsed) && parsed.length > 0) setRiceVarieties(parsed);
      }
      const savedVarietyReqs = window.localStorage.getItem(RICE_REQUESTS_STORAGE_KEY);
      if (savedVarietyReqs) {
        const parsed = JSON.parse(savedVarietyReqs);
        if (Array.isArray(parsed)) setRiceVarietyRequests(parsed);
      }
    } catch {
      // fallback to initial defaults
    } finally {
      setStorageHydrated(true);
    }
  }, []);

  // 2. callback สำหรับซิงค์เซสชันจาก localStorage โดยไม่สร้างอ็อบเจกต์ activeActor ซ้ำหากข้อมูลเดิม
  const syncActorFromStorage = useCallback((parsed: ActorSession) => {
    setActiveActor((prev) => (isSameActorSession(prev, parsed) ? prev : parsed));
  }, []);

  const markSessionHydrated = useCallback(() => {
    setSessionHydrated((prev) => (prev ? prev : true));
  }, []);

  // 3. ซิงค์ข้อมูลหลักทั้งหมดจาก FastAPI Backend เมื่อเริ่มต้น
  useEffect(() => {
    if (!sessionHydrated) return;
    let cancelled = false;

    async function hydrateFromBackend() {
      const [plotsRes, issuesRes, pinsRes, varietiesRes, requestsRes] = await Promise.allSettled([
        apiClient.listFarmPlots(),
        apiClient.listIssues(),
        apiClient.listServicePins(),
        apiClient.listRiceVarieties(),
        apiClient.listRiceVarietyRequests(),
      ]);

      if (cancelled) return;

      let anyOk = false;

      if (plotsRes.status === 'fulfilled' && plotsRes.value.ok && plotsRes.value.data) {
        anyOk = true;
        if (plotsRes.value.data.length > 0) {
          const remotePlots = plotsRes.value.data.map(normalizeStoredPlot);
          setPlots(remotePlots);
          setSelectedPlotId((prev) =>
            remotePlots.some((p) => p.id === prev) ? prev : remotePlots[0].id
          );
        }
      }

      if (issuesRes.status === 'fulfilled' && issuesRes.value.ok && issuesRes.value.data) {
        anyOk = true;
        setIssueReports(issuesRes.value.data);
      }

      if (pinsRes.status === 'fulfilled' && pinsRes.value.ok && pinsRes.value.data) {
        anyOk = true;
        setServicePins(pinsRes.value.data);
      }

      if (varietiesRes.status === 'fulfilled' && varietiesRes.value.ok && varietiesRes.value.data) {
        anyOk = true;
        if (varietiesRes.value.data.length > 0) {
          setRiceVarieties(varietiesRes.value.data);
        }
      }

      if (requestsRes.status === 'fulfilled' && requestsRes.value.ok && requestsRes.value.data) {
        anyOk = true;
        setRiceVarietyRequests(requestsRes.value.data);
      }

      setIsBackendOnline(anyOk);
    }

    hydrateFromBackend();
    return () => {
      cancelled = true;
    };
  }, [sessionHydrated]);

  // 4. ดึงข้อมูลบันทึกการทำนา (/api/v1/logs) ใหม่ทุกครั้งที่บทบาทหรือผู้ใช้งานเปลี่ยน
  useEffect(() => {
    if (!sessionHydrated) return;
    let cancelled = false;

    async function hydrateActorScopedLogs() {
      const res = await apiClient.listActivityLogs(activeActor);
      if (cancelled) return;
      if (res.ok && res.data) {
        setActivityLogs(res.data);
        setIsBackendOnline(true);
      }
    }

    hydrateActorScopedLogs();
    return () => {
      cancelled = true;
    };
  }, [sessionHydrated, activeActor.role, activeActor.memberId, activeActor.name]);

  // 5. บันทึกลง localStorage เมื่อสถานะเปลี่ยน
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

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(RICE_VARIETIES_STORAGE_KEY, JSON.stringify(riceVarieties));
    } catch {
      // ignore quota error
    }
  }, [riceVarieties, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    try {
      window.localStorage.setItem(RICE_REQUESTS_STORAGE_KEY, JSON.stringify(riceVarietyRequests));
    } catch {
      // ignore quota error
    }
  }, [riceVarietyRequests, storageHydrated]);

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

  const [plotEditHistoryByPlotId, setPlotEditHistoryByPlotId] = useState<
    Record<string, PlotEditHistoryEntry[]>
  >({});

  const loadPlotEditHistory = async (plotId: string) => {
    if (!plotId) return;
    const entries = await apiClient.listPlotEditHistory(plotId);
    setPlotEditHistoryByPlotId((prev) => ({
      ...prev,
      [plotId]: entries.slice(0, 10),
    }));
  };

  useEffect(() => {
    if (selectedPlot?.id) {
      void loadPlotEditHistory(selectedPlot.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlot?.id]);

  const handleRollbackPlot = async (plotId: string, historyId: string): Promise<boolean> => {
    const targetPlot = plots.find((p) => p.id === plotId);
    if (!targetPlot || !canManagePlot(activeActor, targetPlot)) {
      setStatusBanner('เฉพาะเจ้าของแปลงนา หรือสมาชิกกลุ่มขึ้นไปเท่านั้นที่ย้อนกลับประวัติแปลงนาได้');
      return false;
    }
    const res = await apiClient.rollbackFarmPlot(plotId, historyId, activeActor);
    if (!res.ok || !res.data) {
      setStatusBanner(res.errorMessage || 'ไม่สามารถย้อนกลับประวัติแปลงนาได้');
      return false;
    }
    setPlots((prev) => prev.map((p) => (p.id === plotId ? res.data! : p)));
    await loadPlotEditHistory(plotId);
    setStatusBanner(`ย้อนกลับข้อมูลแปลง "${res.data.name}" เรียบร้อยแล้ว`);
    return true;
  };

  const switchActor = (session: ActorSession) => {
    setActiveActor((prev) => (isSameActorSession(prev, session) ? prev : session));
    const ownPlot = session.memberId
      ? plots.find((p) => p.memberId === session.memberId)
      : undefined;
    if (ownPlot) {
      setSelectedPlotId(ownPlot.id);
    }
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
    void getSupabaseClient()?.auth.signOut().catch(() => {});
    try {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      window.sessionStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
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

  const syncPlotPointsToBackend = (plot: FarmPlot, nextPoints: LatLngTuple[]) => {
    const computed = calculatePolygonAreaThai(nextPoints);
    const patch = plot.lockFrameOnManualSize
      ? { points: nextPoints }
      : {
          points: nextPoints,
          areaSqm: computed.areaSqm,
          decimalRai: computed.decimalRai,
          rai: computed.rai,
          ngan: computed.ngan,
          wah: computed.wah,
        };

    void apiClient.updateFarmPlot(plot.id, patch, activeActor).then((res) => {
      if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
        setStatusBanner(res.errorMessage);
      } else if (res.ok && res.data) {
        setPlots((prev) => prev.map((p) => (p.id === plot.id ? normalizeStoredPlot(res.data!) : p)));
      }
    });
  };

  const updatePlotPoints = (newPoints: LatLngTuple[], actionDescription: string): boolean => {
    if (!hasEditPermission) {
      setStatusBanner(
        'ระบบป้องกันการแก้ไขข้ามเจ้าของ (Ownership Guard): ท่านไม่มีสิทธิ์แก้ไขพิกัดหมุดแปลงนาของสมาชิกรายอื่น'
      );
      return false;
    }
    const overlapPlot = findOverlappingPlot(newPoints, plots, selectedPlot.id);
    if (overlapPlot) {
      setStatusBanner(
        `ไม่สามารถแก้ไขขอบเขตทับซ้อนกับแปลง "${overlapPlot.name}" ได้ กรุณาปรับตำแหน่งหมุดไม่ให้ทับกัน`
      );
      return false;
    }
    pushUndoSnapshot(selectedPlot.id, selectedPlot.points);
    const isSizeLocked = Boolean(selectedPlot.lockFrameOnManualSize);
    const computed = calculatePolygonAreaThai(newPoints);
    const pendingMeta: PlotApprovalMeta = {
      approvalStatus: 'PENDING',
      approvedBy: null,
      approvedAt: null,
      pendingEditReason: actionDescription,
    };
    savePlotApprovalOverride(selectedPlot.id, pendingMeta);
    setPlots((prev) =>
      prev.map((p) => {
        if (p.id !== selectedPlot.id) return p;
        return {
          ...p,
          ...pendingMeta,
          points: newPoints,
          ...(isSizeLocked
            ? {}
            : {
                areaSqm: computed.areaSqm,
                decimalRai: computed.decimalRai,
                rai: computed.rai,
                ngan: computed.ngan,
                wah: computed.wah,
              }),
        };
      })
    );
    syncPlotPointsToBackend(selectedPlot, newPoints);
    setStatusBanner(
      isSizeLocked
        ? `${actionDescription} • คงขนาดตามตัวเลขที่ล็อกไว้: ${selectedPlot.rai} ไร่ ${selectedPlot.ngan} งาน ${selectedPlot.wah} ตร.ว. (รอตรวจสอบอนุมัติ)`
        : `${actionDescription} • ขนาดใหม่: ${computed.rai} ไร่ ${computed.ngan} งาน ${computed.wah} ตร.ว. (รอตรวจสอบอนุมัติ)`
    );
    return true;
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
    const last = pts[pts.length - 1] ?? [18.226, 100.239];
    const first = pts[0] ?? [18.227, 100.240];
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

  const handleMovePlotByDelta = (dLat: number, dLng: number) => {
    const shifted = selectedPlot.points.map<LatLngTuple>(([lat, lng]) => [
      Number((lat + dLat).toFixed(6)),
      Number((lng + dLng).toFixed(6)),
    ]);
    updatePlotPoints(shifted, 'ลากย้ายตำแหน่งแปลงนาทั้งแปลง');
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
    const isSizeLocked = Boolean(selectedPlot.lockFrameOnManualSize);
    const computed = calculatePolygonAreaThai(previousPoints);
    setPlots((prev) =>
      prev.map((p) =>
        p.id === selectedPlot.id
          ? {
              ...p,
              points: previousPoints,
              ...(isSizeLocked
                ? {}
                : {
                    areaSqm: computed.areaSqm,
                    decimalRai: computed.decimalRai,
                    rai: computed.rai,
                    ngan: computed.ngan,
                    wah: computed.wah,
                  }),
            }
          : p
      )
    );
    syncPlotPointsToBackend(selectedPlot, previousPoints);
    setStatusBanner(
      isSizeLocked
        ? `ย้อนกลับ (Undo) หมุดแปลง "${selectedPlot.name}" • คงขนาดที่ล็อกไว้ ${selectedPlot.rai} ไร่ ${selectedPlot.ngan} งาน ${selectedPlot.wah} ตร.ว.`
        : `ย้อนกลับ (Undo) หมุดแปลง "${selectedPlot.name}" • ${computed.rai} ไร่ ${computed.ngan} งาน ${computed.wah} ตร.ว.`
    );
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
    const isSizeLocked = Boolean(selectedPlot.lockFrameOnManualSize);
    const computed = calculatePolygonAreaThai(nextPoints);
    setPlots((prev) =>
      prev.map((p) =>
        p.id === selectedPlot.id
          ? {
              ...p,
              points: nextPoints,
              ...(isSizeLocked
                ? {}
                : {
                    areaSqm: computed.areaSqm,
                    decimalRai: computed.decimalRai,
                    rai: computed.rai,
                    ngan: computed.ngan,
                    wah: computed.wah,
                  }),
            }
          : p
      )
    );
    syncPlotPointsToBackend(selectedPlot, nextPoints);
    setStatusBanner(
      isSizeLocked
        ? `ทำซ้ำ (Redo) หมุดแปลง "${selectedPlot.name}" • คงขนาดที่ล็อกไว้ ${selectedPlot.rai} ไร่ ${selectedPlot.ngan} งาน ${selectedPlot.wah} ตร.ว.`
        : `ทำซ้ำ (Redo) หมุดแปลง "${selectedPlot.name}" • ${computed.rai} ไร่ ${computed.ngan} งาน ${computed.wah} ตร.ว.`
    );
  };

  const handleCreateNewPlot = async (plotName: string, riceVariety: string) => {
    const trimmedName = plotName.trim();
    if (!trimmedName) return;

    const baseOffset = plots.length * 0.0009;
    const defaultPoints: LatLngTuple[] = [
      [18.224 + baseOffset, 100.240 + baseOffset],
      [18.2256 + baseOffset, 100.2416 + baseOffset],
      [18.2242 + baseOffset, 100.2425 + baseOffset],
      [18.2232 + baseOffset, 100.2410 + baseOffset],
    ];

    const result = await apiClient.createFarmPlot(
      {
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
        historyVisibility: 'PUBLIC',
      },
      activeActor
    );

    if (result.statusCode && result.statusCode >= 400 && result.errorMessage) {
      setStatusBanner(result.errorMessage);
      return;
    }

    const createdPlot: FarmPlot = {
      ...result.data,
      startDate: result.data.startDate || new Date().toISOString().slice(0, 10),
      createdAt: result.data.createdAt || new Date().toISOString(),
    };
    setPlots((prev) => [...prev, createdPlot]);
    setSelectedPlotId(createdPlot.id);
    setStatusBanner(
      `เพิ่มแปลงเพาะปลูก "${result.data.name}" สำเร็จ (${
        result.syncedWithBackend ? 'ซิงค์กับฐานข้อมูลแล้ว' : 'บันทึกในสถานะเครื่องลูกข่าย'
      })`
    );
  };

  const handleCreateNewPlotWithPoints = async (
    plotName: string,
    riceVariety: string,
    points: LatLngTuple[]
  ): Promise<boolean> => {
    const trimmedName = plotName.trim();
    if (!trimmedName || points.length < 3) return false;
    const overlapPlot = findOverlappingPlot(points, plots);
    if (overlapPlot) {
      setStatusBanner(
        `ไม่สามารถสร้างแปลงนาทับซ้อนกับแปลง "${overlapPlot.name}" ได้ กรุณาปรับจุดไม่ให้ทับกัน`
      );
      return false;
    }
    const area = calculatePolygonAreaThai(points);
    const palette = ['#1b5e20', '#0277bd', '#ad1457', '#e65100', '#6a1b9a', '#00695c'];
    const color = palette[plots.length % palette.length];

    const result = await apiClient.createFarmPlot(
      {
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
        historyVisibility: 'PUBLIC',
      },
      activeActor
    );

    if (result.statusCode && result.statusCode >= 400 && result.errorMessage) {
      setStatusBanner(result.errorMessage);
      return false;
    }

    const pendingMeta: PlotApprovalMeta = {
      approvalStatus: 'PENDING',
      approvedBy: null,
      approvedAt: null,
      pendingEditReason: 'สร้างแปลงนาใหม่รอตรวจสอบ',
    };
    savePlotApprovalOverride(result.data.id, pendingMeta);

    const createdPlot: FarmPlot = {
      ...result.data,
      ...pendingMeta,
      startDate: result.data.startDate || new Date().toISOString().slice(0, 10),
      createdAt: result.data.createdAt || new Date().toISOString(),
    };
    setPlots((prev) => [...prev, createdPlot]);
    setSelectedPlotId(createdPlot.id);
    setStatusBanner(
      `บันทึกแปลงนาใหม่ "${result.data.name}" (${area.rai} ไร่ ${area.ngan} งาน ${area.wah} ตร.ว. • ${points.length} หมุด) สำเร็จ (รอตรวจสอบอนุมัติ)`
    );
    return true;
  };

  const handleToggleLockFrame = async (locked: boolean) => {
    if (!hasEditPermission) {
      setStatusBanner('เฉพาะเจ้าของแปลงหรือแอดมินเท่านั้นที่ตั้งค่าล็อกขนาดแปลงนาได้');
      return;
    }
    setPlots((prev) =>
      prev.map((p) => (p.id === selectedPlot.id ? { ...p, lockFrameOnManualSize: locked } : p))
    );
    const res = await apiClient.updateFarmPlot(
      selectedPlot.id,
      { lockFrameOnManualSize: locked },
      activeActor
    );
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return;
    }
    setStatusBanner(
      locked
        ? `ล็อกขนาดแปลง "${selectedPlot.name}" ตามตัวเลขที่ใส่แล้ว (วาด/ขยับหมุดบนแผนที่ได้อิสระโดยไม่ทับตัวเลข)`
        : `ปลดล็อกขนาดแปลง "${selectedPlot.name}" แล้ว (การลากหมุดบนแผนที่จะคำนวณไร่/งาน/ตร.ว. ใหม่)`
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

    const syncResult = await apiClient.updateManualPlotSizeKeepFrame(
      selectedPlot.id,
      {
        rai: payload.rai,
        ngan: payload.ngan,
        wah: payload.wah,
        lockFrame: payload.lockFrameOnManualSize,
        note: payload.manualSizeNote,
      },
      { role: activeActor.role, memberCode: activeActor.memberId, name: activeActor.name }
    );

    if (syncResult.statusCode && syncResult.statusCode >= 400 && syncResult.errorMessage) {
      setStatusBanner(syncResult.errorMessage);
      return;
    }

    let nextPoints = sanitizePlotPoints(selectedPlot.points, selectedPlot.id);
    if (!payload.lockFrameOnManualSize && nextPoints.length >= 3) {
      const targetSqm =
        syncResult.areaSqm > 0
          ? syncResult.areaSqm
          : (Number(payload.rai) || 0) * 1600 +
            (Number(payload.ngan) || 0) * 400 +
            (Number(payload.wah) || 0) * 4;
      const currentArea = calculatePolygonAreaThai(nextPoints);
      if (
        Number.isFinite(targetSqm) &&
        targetSqm > 0 &&
        Number.isFinite(currentArea.areaSqm) &&
        currentArea.areaSqm > 0
      ) {
        const scale = Math.sqrt(targetSqm / currentArea.areaSqm);
        const cLat = nextPoints.reduce((sum, pt) => sum + pt[0], 0) / nextPoints.length;
        const cLng = nextPoints.reduce((sum, pt) => sum + pt[1], 0) / nextPoints.length;
        if (
          Number.isFinite(scale) &&
          scale > 0 &&
          Number.isFinite(cLat) &&
          Number.isFinite(cLng)
        ) {
          const scaled = nextPoints.map<LatLngTuple>(([lat, lng]) => [
            Number((cLat + (lat - cLat) * scale).toFixed(6)),
            Number((cLng + (lng - cLng) * scale).toFixed(6)),
          ]);
          if (scaled.every(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng))) {
            nextPoints = scaled;
            await apiClient.updateFarmPlot(selectedPlot.id, { points: nextPoints }, activeActor);
          }
        }
      }
    }

    const pendingMeta: PlotApprovalMeta = {
      approvalStatus: 'PENDING',
      approvedBy: null,
      approvedAt: null,
      pendingEditReason: `แก้ไขขนาดแปลงเป็น ${syncResult.rai} ไร่ ${syncResult.ngan} งาน ${syncResult.wah} ตร.ว.`,
    };
    savePlotApprovalOverride(selectedPlot.id, pendingMeta);

    const updatedPlot: FarmPlot = {
      ...selectedPlot,
      ...pendingMeta,
      points: nextPoints,
      rai: syncResult.rai,
      ngan: syncResult.ngan,
      wah: syncResult.wah,
      decimalRai: syncResult.decimalRai,
      areaSqm: syncResult.areaSqm,
      lockFrameOnManualSize: syncResult.lockFrameOnManualSize,
      manualSizeNote: syncResult.manualSizeNote,
    };

    setPlots((prev) => prev.map((p) => (p.id === selectedPlot.id ? updatedPlot : p)));
    void loadPlotEditHistory(selectedPlot.id);
    setStatusBanner(
      payload.lockFrameOnManualSize
        ? `อัปเดตเนื้อที่แปลง "${selectedPlot.name}" เป็น ${syncResult.rai} ไร่ ${syncResult.ngan} งาน ${syncResult.wah} ตร.ว. (คงกรอบหมุดเดิม • ส่งรอตรวจสอบอนุมัติแล้ว)`
        : `ปรับขนาดกรอบหมุดและเนื้อที่แปลง "${selectedPlot.name}" เป็น ${syncResult.rai} ไร่ ${syncResult.ngan} งาน ${syncResult.wah} ตร.ว. (ส่งรอตรวจสอบอนุมัติแล้ว)`
    );
  };

  const handleUpdatePlotColor = async (color: string) => {
    if (!hasEditPermission) {
      setStatusBanner('เฉพาะเจ้าของแปลงหรือแอดมินเท่านั้นที่เปลี่ยนสีสัญลักษณ์แปลงนาได้');
      return;
    }
    const res = await apiClient.updateFarmPlot(
      selectedPlot.id,
      { color, strokeColor: color },
      activeActor
    );
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return;
    }
    const pendingMeta: PlotApprovalMeta = {
      approvalStatus: 'PENDING',
      approvedBy: null,
      approvedAt: null,
      pendingEditReason: 'เปลี่ยนสี/รายละเอียดแปลงนา',
    };
    savePlotApprovalOverride(selectedPlot.id, pendingMeta);
    setPlots((prev) =>
      prev.map((p) =>
        p.id === selectedPlot.id ? { ...p, ...pendingMeta, color, strokeColor: color } : p
      )
    );
    void loadPlotEditHistory(selectedPlot.id);
    setStatusBanner(`เปลี่ยนสีสัญลักษณ์ของแปลง "${selectedPlot.name}" แล้ว (ส่งรอตรวจสอบอนุมัติ)`);
  };

  const handleApprovePlot = (plotId: string, decision: PinApprovalStatus, comment?: string) => {
    if (!canApproveServicePins(activeActor)) {
      setStatusBanner('เฉพาะสมาชิกกลุ่ม ประธาน รองประธาน และแอดมินเท่านั้นที่อนุมัติข้อมูลแปลงนาได้');
      return;
    }
    const actorDisplay = activeActor.name.split(' (')[0];
    const today = new Date().toISOString().slice(0, 10);
    const trimmedComment = comment?.trim();
    const meta: PlotApprovalMeta = {
      approvalStatus: decision,
      approvedBy: decision === 'PENDING' ? null : actorDisplay,
      approvedAt: decision === 'PENDING' ? null : today,
      pendingEditReason:
        decision === 'REJECTED'
          ? trimmedComment || 'ไม่ผ่านการอนุมัติ กรุณาตรวจสอบขอบเขต/ขนาดแปลงอีกครั้ง'
          : undefined,
    };
    savePlotApprovalOverride(plotId, meta);
    const target = plots.find((p) => p.id === plotId);
    setPlots((prev) => prev.map((p) => (p.id === plotId ? { ...p, ...meta } : p)));
    setStatusBanner(
      decision === 'APPROVED'
        ? `อนุมัติข้อมูลแปลง "${target?.name ?? plotId}" เรียบร้อยแล้ว`
        : `ไม่อนุมัติแปลง "${target?.name ?? plotId}" และส่งคอมเมนต์กลับ: ${meta.pendingEditReason}`
    );
  };

  const handleChangePlotVisibility = async (
    mode: AnyHistoryVisibilityMode,
    plotId?: string,
    sharedWith?: string[]
  ) => {
    const targetPlot = (plotId ? plots.find((p) => p.id === plotId) : undefined) ?? selectedPlot;
    if (!canManagePlot(activeActor, targetPlot)) {
      setStatusBanner('เฉพาะเจ้าของแปลงหรือแอดมินเท่านั้นที่ปรับระดับการเปิดเผยประวัติแปลงนาได้');
      return;
    }

    const canonical = normalizeVisibilityMode(mode);
    const nextSharedWith = sharedWith !== undefined ? sharedWith : targetPlot.sharedWith;
    const syncResult = await apiClient.updatePlotPrivacy(
      targetPlot.id,
      canonical,
      {
        role: activeActor.role,
        memberCode: activeActor.memberId,
        name: activeActor.name,
      },
      nextSharedWith
    );

    if (syncResult.statusCode && syncResult.statusCode >= 400 && syncResult.errorMessage) {
      setStatusBanner(syncResult.errorMessage);
      return;
    }

    setPlots((prev) =>
      prev.map((p) =>
        p.id === targetPlot.id
          ? {
              ...p,
              visibilityMode: canonical,
              historyVisibility: toLegacyVisibilityMode(canonical),
              ...(nextSharedWith !== undefined ? { sharedWith: nextSharedWith } : {}),
            }
          : p
      )
    );
    const modeLabel = HISTORY_VISIBILITY_META[canonical].label;
    setStatusBanner(
      `ตั้งค่าความเป็นส่วนตัวแปลง "${targetPlot.name}" เป็น "${modeLabel}" (${
        syncResult.syncedWithBackend ? 'ซิงค์กับฐานข้อมูลแล้ว' : 'บันทึกในสถานะเครื่องลูกข่าย'
      })`
    );
  };

  const handleSetPlotArchived = async (
    plotId: string,
    archived: boolean,
    plotHint?: FarmPlot
  ): Promise<FarmPlot | undefined> => {
    const target = plots.find((plot) => plot.id === plotId) ?? plotHint;
    if (target && !canManagePlot(activeActor, target)) {
      setStatusBanner('เฉพาะเจ้าของแฟ้มหรือแอดมินเท่านั้นที่เก็บหรือกู้คืนแฟ้มได้');
      return undefined;
    }
    const result = await apiClient.archiveFarmPlot(plotId, archived, activeActor);
    if (!result.ok || !result.data) {
      setStatusBanner(result.errorMessage || 'บันทึกสถานะแฟ้มไม่สำเร็จ');
      return undefined;
    }
    const plotName = target?.name ?? result.data.name ?? plotId;
    setPlots((previous) =>
      archived
        ? previous.filter((plot) => plot.id !== plotId)
        : [...previous.filter((plot) => plot.id !== plotId), normalizeStoredPlot(result.data!)]
    );
    setStatusBanner(archived ? `เก็บแฟ้ม "${plotName}" เข้าคลังแล้ว` : `กู้คืนแฟ้ม "${plotName}" แล้ว`);
    return result.data;
  };

  const handleToggleSingleLogVisibility = async (log: FarmingActivityLog) => {
    const targetPlot = plots.find((p) => p.id === log.plotId) ?? selectedPlot;
    if (!canManagePlot(activeActor, targetPlot)) {
      setStatusBanner('ระบบป้องกันการแก้ไขข้ามเจ้าของ: ท่านไม่สามารถเปลี่ยนสถานะบันทึกของผู้อื่นได้');
      return;
    }
    const nextPublic = !log.isPublic;
    const res = await apiClient.toggleLogVisibility(log.id, nextPublic, {
      role: activeActor.role,
      memberCode: activeActor.memberId,
      name: activeActor.name,
    });
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return;
    }
    setActivityLogs((prev) =>
      prev.map((item) => (item.id === log.id ? { ...item, isPublic: nextPublic } : item))
    );
    setStatusBanner(
      `เปลี่ยนสถานะรายการ "${log.title}" เป็น ${
        nextPublic ? 'เปิดเผยตามระดับสิทธิ์ของแปลงนา' : 'ซ่อนไว้ดูเฉพาะเจ้าของแปลงและแอดมิน'
      }`
    );
  };

  const handleToggleLogDone = async (logId: string) => {
    const targetLog = activityLogs.find((item) => item.id === logId);
    if (!targetLog) return;
    const targetPlot = plots.find((p) => p.id === targetLog.plotId) ?? selectedPlot;
    if (!canManagePlot(activeActor, targetPlot)) {
      setStatusBanner('ระบบป้องกันการแก้ไขข้ามเจ้าของ: ท่านไม่สามารถเปลี่ยนสถานะบันทึกของผู้อื่นได้');
      return;
    }
    const nextDone = !targetLog.done;
    const res = await apiClient.updateActivityLog(logId, { done: nextDone }, activeActor);
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return;
    }
    setActivityLogs((prev) =>
      prev.map((item) => (item.id === logId ? { ...item, done: nextDone } : item))
    );
  };

  const handleUpdateActivityLog = async (
    logId: string,
    patch: {
      done?: boolean;
      title?: string;
      note?: string;
      stage?: string;
      date?: string;
      isPublic?: boolean;
      photoUrl?: string;
    }
  ): Promise<boolean> => {
    const targetLog = activityLogs.find((item) => item.id === logId);
    if (!targetLog) return false;
    const targetPlot = plots.find((p) => p.id === targetLog.plotId) ?? selectedPlot;
    if (!canManagePlot(activeActor, targetPlot)) {
      setStatusBanner('ระบบป้องกันการแก้ไขข้ามเจ้าของ: ท่านไม่สามารถแก้ไขบันทึกของผู้อื่นได้');
      return false;
    }
    const res = await apiClient.updateActivityLog(logId, patch, activeActor);
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return false;
    }
    setActivityLogs((prev) =>
      prev.map((item) =>
        item.id === logId
          ? {
              ...item,
              ...(res.data ?? {}),
              ...patch,
            }
          : item
      )
    );
    setStatusBanner('อัปเดตบันทึกการทำนาเรียบร้อยแล้ว');
    return true;
  };

  const handleAddActivityLog = async (payload: {
    plotId?: string;
    stage: string;
    title: string;
    note: string;
    isPublic: boolean;
    date?: string;
    done?: boolean;
    photoUrl?: string;
  }) => {
    const targetPlot =
      (payload.plotId ? plots.find((p) => p.id === payload.plotId) : undefined) ?? selectedPlot;
    if (!canManagePlot(activeActor, targetPlot)) {
      setStatusBanner('ไม่สามารถเพิ่มบันทึกกิจกรรมการทำนาในแปลงของสมาชิกรายอื่นได้');
      return;
    }
    if (!payload.title.trim()) return;

    const logDate = payload.date || new Date().toISOString().slice(0, 10);
    const trimmedTitle = payload.title.trim();
    const trimmedNote = payload.note.trim() || 'ปฏิบัติตามมาตรฐานการผลิตเมล็ดพันธุ์ข้าวคุณภาพดี';

    const res = await apiClient.createActivityLog(
      {
        plotId: targetPlot.id,
        date: logDate,
        stage: payload.stage,
        title: trimmedTitle,
        note: trimmedNote,
        done: payload.done ?? true,
        isPublic: payload.isPublic,
        photoUrl: payload.photoUrl,
      },
      activeActor
    );

    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return;
    }

    const createdLog: FarmingActivityLog =
      res.ok && res.data
        ? res.data
        : {
            id: `LOG-${Date.now().toString().slice(-5)}`,
            plotId: targetPlot.id,
            date: logDate,
            stage: payload.stage,
            title: trimmedTitle,
            note: trimmedNote,
            done: payload.done ?? true,
            isPublic: payload.isPublic,
            photoUrl: payload.photoUrl,
            by: activeActor.name.split(' (')[0],
            likes: 0,
            likedBy: [],
          };

    setActivityLogs((prev) => [createdLog, ...prev]);
    setStatusBanner(`บันทึกกิจกรรมการทำนา "${createdLog.title}" ลงในแปลง "${targetPlot.name}" แล้ว`);
  };

  const handlePrependLocalActivityLog = (log: FarmingActivityLog) => {
    setActivityLogs((prev) => [log, ...prev.filter((item) => item.id !== log.id)]);
  };

  const handleDeleteActivityLog = async (logId: string): Promise<boolean> => {
    const targetLog = activityLogs.find((item) => item.id === logId);
    if (!targetLog) return false;
    const targetPlot = plots.find((p) => p.id === targetLog.plotId) ?? selectedPlot;
    if (!canManagePlot(activeActor, targetPlot)) {
      setStatusBanner('ระบบป้องกันการแก้ไขข้ามเจ้าของ: ท่านไม่มีสิทธิ์ลบบันทึกการทำนาของสมาชิกรายอื่น');
      return false;
    }
    const res = await apiClient.deleteActivityLog(logId, activeActor);
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return false;
    }
    setActivityLogs((prev) => prev.filter((item) => item.id !== logId));
    setStatusBanner(`ลบบันทึกกิจกรรมการทำนา "${targetLog.title}" เรียบร้อยแล้ว`);
    return true;
  };

  // --- R1 Service Pins Handlers ---

  const handleApproveServicePin = async (
    pinId: string,
    decision: PinApprovalStatus
  ): Promise<boolean> => {
    if (!canApproveServicePins(activeActor)) {
      setStatusBanner(
        'เฉพาะสมาชิกกลุ่ม ประธาน รองประธาน และแอดมินเท่านั้นที่สามารถตรวจรับรองหมุดบริการหมู่บ้านได้'
      );
      return false;
    }

    const res = await apiClient.updateServicePinApproval(pinId, decision, activeActor);
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return false;
    }

    const actorDisplay = activeActor.name.split(' (')[0];
    const today = new Date().toISOString().slice(0, 10);
    setServicePins((prev) =>
      prev.map((pin) => {
        if (pin.id !== pinId) return pin;
        if (res.syncedWithBackend && res.data) return res.data;
        return {
          ...pin,
          approvalStatus: decision,
          approvedBy: decision === 'PENDING' ? null : actorDisplay,
          approvedAt: decision === 'PENDING' ? null : today,
        };
      })
    );
    setStatusBanner(
      `อัปเดตสถานะหมุดบริการเป็น "${PIN_APPROVAL_STATUS_LABEL[decision]}" เรียบร้อยแล้ว`
    );
    return true;
  };

  const handleUpdateServicePin = async (
    pinId: string,
    patch: Partial<
      Pick<
        VillageServicePin,
        | 'category'
        | 'categoryLabel'
        | 'name'
        | 'ownerName'
        | 'phone'
        | 'priceRate'
        | 'description'
        | 'lat'
        | 'lng'
        | 'photoUrl'
        | 'approvalStatus'
        | 'approvedBy'
        | 'approvedAt'
      >
    >
  ): Promise<boolean> => {
    const targetPin = servicePins.find((p) => p.id === pinId);
    if (!targetPin) return false;
    if (!canEditServicePin(activeActor, targetPin)) {
      setStatusBanner('ท่านไม่มีสิทธิ์แก้ไขหมุดบริการหมู่บ้านรายการนี้ (เฉพาะผู้สร้างหมุด ประธาน รอง หรือแอดมิน)');
      return false;
    }
    const nextCategory = patch.category ?? targetPin.category;
    const updated: VillageServicePin = {
      ...targetPin,
      ...patch,
      category: nextCategory,
      categoryLabel:
        patch.categoryLabel ??
        PIN_CATEGORY_META[nextCategory]?.label ??
        targetPin.categoryLabel,
      // ทุกครั้งที่แก้ไขข้อมูลหรือย้ายหมุด ต้องกลับมารอตรวจสอบและอนุญาตใหม่
      approvalStatus: 'PENDING',
      approvedBy: null,
      approvedAt: null,
    };
    const res = await apiClient.updateServicePin(
      pinId,
      {
        ...patch,
        category: nextCategory,
        categoryLabel: updated.categoryLabel,
        approvalStatus: 'PENDING',
      },
      activeActor
    );
    const finalPin = res.syncedWithBackend && res.data ? res.data : updated;
    setServicePins((prev) => prev.map((p) => (p.id === pinId ? finalPin : p)));
    if (patch.lat !== undefined || patch.lng !== undefined) {
      setStatusBanner(
        `ย้ายตำแหน่งหมุด "${finalPin.name}" และส่งให้สมาชิก ประธาน และรองประธานตรวจสอบแล้ว`
      );
    } else {
      setStatusBanner(
        `แก้ไขข้อมูลหมุด "${finalPin.name}" เรียบร้อยแล้ว (ส่งเข้าคิวรอตรวจสอบใหม่)`
      );
    }
    return true;
  };

  const handleDeleteServicePin = async (pinId: string): Promise<boolean> => {
    const targetPin = servicePins.find((p) => p.id === pinId);
    if (!targetPin) return false;
    if (!canDeleteServicePin(activeActor, targetPin)) {
      setStatusBanner('ท่านไม่มีสิทธิ์ลบหมุดบริการหมู่บ้านรายการนี้');
      return false;
    }
    const res = await apiClient.deleteServicePin(pinId, activeActor);
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return false;
    }
    setServicePins((prev) => prev.filter((p) => p.id !== pinId));
    setStatusBanner(`ลบหมุดบริการ "${targetPin.name}" เรียบร้อยแล้ว`);
    return true;
  };

  const handleDeletePlot = async (plotId: string): Promise<boolean> => {
    const targetPlot = plots.find((p) => p.id === plotId);
    const isAdminTier = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role);
    const isOwner = targetPlot ? canManagePlot(activeActor, targetPlot) : false;
    if (!isAdminTier && !isOwner) {
      setStatusBanner('เฉพาะเจ้าของแปลง ประธาน รองประธาน หรือแอดมินเท่านั้นที่ลบแปลงนาได้');
      return false;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/plots/${encodeURIComponent(plotId)}`, {
        method: 'DELETE',
        headers: buildActorHeaders(activeActor),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStatusBanner(err.detail || `ลบแปลงนาไม่สำเร็จ (HTTP ${res.status})`);
        return false;
      }
      setPlots((prev) => {
        const remaining = prev.filter((p) => p.id !== plotId);
        if (selectedPlotId === plotId && remaining[0]) {
          setSelectedPlotId(remaining[0].id);
        }
        return remaining;
      });
      setActivityLogs((prev) => prev.filter((l) => l.plotId !== plotId));
      setStatusBanner('ลบแปลงนาเรียบร้อยแล้ว');
      return true;
    } catch {
      setStatusBanner('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อลบแปลงนาได้');
      return false;
    }
  };

  const handleDeleteIssueReport = async (issueId: string): Promise<boolean> => {
    if (!['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT'].includes(activeActor.role)) {
      setStatusBanner('เฉพาะประธาน รองประธาน หรือแอดมินเท่านั้นที่ลบเรื่องร้องเรียนได้');
      return false;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/issues/${encodeURIComponent(issueId)}`, {
        method: 'DELETE',
        headers: buildActorHeaders(activeActor),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStatusBanner(err.detail || `ลบเรื่องร้องเรียนไม่สำเร็จ (HTTP ${res.status})`);
        return false;
      }
      setIssueReports((prev) => prev.filter((iss) => iss.id !== issueId));
      setStatusBanner('ลบเรื่องร้องเรียนเรียบร้อยแล้ว');
      return true;
    } catch {
      setStatusBanner('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อลบเรื่องร้องเรียนได้');
      return false;
    }
  };

  // --- R2 Issue Workflow Handlers ---

  const handleSubmitIssueReport = async (payload: {
    plotId: string;
    targetAudience: IssueTargetAudience;
    issueType: string;
    severity: string;
    detail: string;
    solution: string;
    photoUrl?: string;
    escalationMode?: EscalationMode;
    mapAlertVisibility?: MapAlertVisibility;
  }): Promise<boolean> => {
    if (!payload.detail.trim()) return false;

    const sourcePlot = plots.find((p) => p.id === payload.plotId) ?? selectedPlot;
    const isContentReport = payload.issueType.startsWith('รายงาน');
    const isFarmerOrSeedling =
      payload.targetAudience === 'GROUP_ORG' &&
      !isContentReport &&
      (activeActor.role === 'FARMER' || payload.issueType.includes('ต้นกล้า'));

    if (isFarmerOrSeedling && !payload.photoUrl) {
      setStatusBanner('กรุณาแนบรูปภาพหลักฐานประกอบการแจ้งปัญหาโรคพืชหรือขอรับต้นกล้าก่อนส่งรายงาน');
      return false;
    }

    const plotRaiInfo = `${sourcePlot.rai} ไร่ ${sourcePlot.ngan} งาน ${sourcePlot.wah} ตร.ว.`;
    const firstPt = sourcePlot.points?.[0];
    const plotCoords = firstPt
      ? `${firstPt[0].toFixed(5)}, ${firstPt[1].toFixed(5)}`
      : '18.22555, 100.24156';

    const result = await apiClient.submitIssueOrSystemFeedback(
      {
        plotId: sourcePlot.id,
        plotName: sourcePlot.name,
        plotRaiInfo,
        plotCoords,
        photoUrl: payload.photoUrl,
        ownerName: activeActor.name.split(' (')[0],
        ownerMemberId: activeActor.memberId,
        targetAudience: payload.targetAudience,
        issueType: payload.issueType,
        severity: payload.severity,
        escalationMode: payload.escalationMode ?? 'MANUAL',
        detail: payload.detail.trim(),
        solution:
          payload.solution.trim() ||
          (payload.targetAudience === 'SYSTEM_ADMIN'
            ? 'รอแอดมินผู้ดูแลระบบสารสนเทศตรวจสอบและปรับปรุง'
            : 'รอสมาชิกกลุ่มตรวจสอบเบื้องต้นก่อนส่งต่อให้ประธานและรองประธานพิจารณา'),
      },
      activeActor
    );

    if (result.statusCode && result.statusCode >= 400 && result.errorMessage) {
      setStatusBanner(result.errorMessage);
      return false;
    }

    const resolvedMapVis: MapAlertVisibility = payload.mapAlertVisibility ?? 'MEMBERS';
    saveMapVisibilityOverride(result.data.id, resolvedMapVis);

    const enrichedIssue = normalizeStoredIssue({
      ...result.data,
      plotCoords: result.data.plotCoords || plotCoords,
      photoUrl: result.data.photoUrl ?? payload.photoUrl,
      mapAlertVisibility: resolvedMapVis,
    });

    setIssueReports((prev) => [enrichedIssue, ...prev]);
    setStatusBanner(
      `ส่งรายงาน "${enrichedIssue.targetLabel}" สถานะ "รอดำเนินการ" พร้อมพิกัดแปลง "${sourcePlot.name}" เรียบร้อยแล้ว`
    );
    return true;
  };

  const handleMemberReviewIssue = async (
    issueId: string,
    options?: { escalationMode?: EscalationMode; note?: string }
  ): Promise<boolean> => {
    if (!canReviewIssueAsMember(activeActor)) {
      setStatusBanner('ขั้นตอนการตรวจสอบเบื้องต้นสงวนสิทธิ์เฉพาะสมาชิกกลุ่ม (MEMBER) เท่านั้น');
      return false;
    }
    const target = issueReports.find((i) => i.id === issueId);
    if (!target) return false;

    const res = await apiClient.memberReviewIssue(
      issueId,
      { escalationMode: options?.escalationMode, note: options?.note },
      activeActor
    );

    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return false;
    }

    const effectiveMode = options?.escalationMode ?? target.escalationMode ?? 'MANUAL';
    const actorDisplay = activeActor.name.split(' (')[0];
    const nowIso = new Date().toISOString();

    setIssueReports((prev) =>
      prev.map((item) => {
        if (item.id !== issueId) return item;
        if (res.ok && res.data) return res.data;
        const isAuto = effectiveMode === 'AUTO';
        return {
          ...item,
          escalationMode: effectiveMode,
          memberReviewed: true,
          memberReviewedBy: actorDisplay,
          memberReviewedAt: nowIso,
          memberReviewNote: options?.note ?? '',
          status: 'กำลังตรวจสอบ',
          escalatedToPresident: isAuto,
          escalatedBy: isAuto ? actorDisplay : null,
          escalatedAt: isAuto ? nowIso : null,
          manualForwardConfirmed: isAuto,
          workflowStage: isAuto ? 'ESCALATED_TO_EXECUTIVES' : 'MEMBER_REVIEWED',
          updatedBy: actorDisplay,
          updatedAt: nowIso,
        };
      })
    );
    setStatusBanner(
      effectiveMode === 'AUTO'
        ? 'สมาชิกกลุ่มตรวจสอบเรียบร้อยแล้ว และระบบส่งต่ออัตโนมัติถึงประธานและรองประธานแล้ว'
        : 'สมาชิกกลุ่มตรวจสอบเรียบร้อยแล้ว (โหมดกำหนดเอง: รอยืนยันส่งต่อถึงประธานและรองประธาน)'
    );
    return true;
  };

  const handleEscalateIssueToPresident = async (
    issueId: string,
    options?: { forwardToExecutives?: boolean; escalationMode?: EscalationMode }
  ) => {
    const target = issueReports.find((i) => i.id === issueId);
    if (!target) return;
    if (!canEscalateIssue(activeActor)) {
      setStatusBanner('เฉพาะสมาชิกกลุ่ม ประธาน รองประธาน หรือแอดมินเท่านั้นที่ยืนยันส่งต่อเรื่องได้');
      return;
    }
    if (!target.memberReviewed) {
      setStatusBanner('เรื่องร้องเรียนต้องผ่านการตรวจสอบจากสมาชิกกลุ่มก่อนส่งต่อถึงประธานและรองประธาน');
      return;
    }

    const forward = options?.forwardToExecutives ?? true;
    const nextEscalationMode: EscalationMode =
      options?.escalationMode ?? (forward ? 'MANUAL' : 'NONE');
    const res = await apiClient.escalateIssueToPresident(
      issueId,
      { forwardToExecutives: forward, escalationMode: nextEscalationMode },
      activeActor
    );
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return;
    }

    const actorDisplay = activeActor.name.split(' (')[0];
    const nowIso = new Date().toISOString();
    setIssueReports((prev) =>
      prev.map((item) => {
        if (item.id !== issueId) return item;
        if (res.ok && res.data) return res.data;
        return {
          ...item,
          escalationMode: nextEscalationMode,
          escalatedToPresident: forward,
          manualForwardConfirmed: forward,
          escalatedBy: forward ? actorDisplay : null,
          escalatedAt: forward ? nowIso : null,
          workflowStage: forward ? 'ESCALATED_TO_EXECUTIVES' : 'MEMBER_REVIEWED',
          status: forward && item.status === 'รอดำเนินการ' ? 'กำลังตรวจสอบ' : item.status,
          updatedBy: actorDisplay,
          updatedAt: nowIso,
        };
      })
    );
    setStatusBanner(
      forward
        ? 'ยืนยันส่งต่อเรื่องร้องเรียนถึงประธานและรองประธานพิจารณาเรียบร้อยแล้ว'
        : 'ยืนยันไม่ส่งต่อผู้บริหารแล้ว — แฟ้มนี้ดูแลและปิดงานได้ในระดับสมาชิกกลุ่ม'
    );
  };

  const handleUpdateIssueStatus = async (
    issueId: string,
    nextStatus: IssueStatus,
    solution?: string
  ) => {
    const target = issueReports.find((i) => i.id === issueId);
    if (!target) return;
    if (!canUpdateIssueStatus(activeActor, target)) {
      setStatusBanner(
        'เรื่องร้องเรียนต้องผ่านการตรวจสอบจากสมาชิกกลุ่มและยืนยันการส่งต่อถึงประธานและรองประธานก่อน'
      );
      return;
    }

    const nextStage =
      nextStatus === 'แก้ไขแล้ว'
        ? 'RESOLVED'
        : nextStatus === 'กำลังตรวจสอบ'
        ? 'IN_PROGRESS'
        : 'ESCALATED_TO_EXECUTIVES';

    const res = await apiClient.updateIssueStatus(
      issueId,
      { status: nextStatus, solution, workflowStage: nextStage },
      activeActor
    );
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return;
    }

    const actorDisplay = activeActor.name.split(' (')[0];
    const nowIso = new Date().toISOString();
    setIssueReports((prev) =>
      prev.map((item) => {
        if (item.id !== issueId) return item;
        if (res.ok && res.data) return res.data;
        return {
          ...item,
          status: nextStatus,
          solution: solution !== undefined ? solution : item.solution,
          workflowStage: nextStage,
          updatedBy: actorDisplay,
          updatedAt: nowIso,
        };
      })
    );
    setStatusBanner(`อัปเดตสถานะรายการปัญหาเป็น "${nextStatus}" เรียบร้อยแล้ว`);
  };

  const handleEditIssueDetails = (
    issueId: string,
    patch: {
      detail: string;
      solution: string;
      severity?: string;
      mapAlertVisibility?: MapAlertVisibility;
    }
  ) => {
    const actorDisplay = activeActor.name.split(' (')[0];
    const nowIso = new Date().toISOString();
    if (patch.mapAlertVisibility) {
      saveMapVisibilityOverride(issueId, patch.mapAlertVisibility);
    }
    setIssueReports((prev) =>
      prev.map((item) =>
        item.id === issueId
          ? {
              ...item,
              detail: patch.detail.trim() || item.detail,
              solution: patch.solution.trim() || item.solution,
              severity: patch.severity || item.severity,
              mapAlertVisibility: patch.mapAlertVisibility ?? item.mapAlertVisibility ?? 'MEMBERS',
              updatedBy: actorDisplay,
              updatedAt: nowIso,
            }
          : item
      )
    );
    setStatusBanner('บันทึกการแก้ไขรายละเอียดคำร้องเรียบร้อยแล้ว');
  };

  const handleAddIssueReply = (
    issueId: string,
    message: string,
    options?: { kind?: 'QUESTION' | 'ANSWER' | 'COMMENT'; photoUrl?: string; pinned?: boolean }
  ) => {
    const trimmed = message.trim();
    if (!trimmed) return;
    const actorDisplay = activeActor.name.split(' (')[0];
    const nowDisplay = new Date().toLocaleString('th-TH', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
    const newReply = {
      id: `REP-${Date.now().toString().slice(-6)}`,
      authorName: actorDisplay,
      authorRoleLabel: activeActor.roleLabel,
      message: trimmed,
      kind: options?.kind ?? 'COMMENT',
      photoUrl: options?.photoUrl ?? '',
      pinned: Boolean(options?.pinned),
      createdAt: nowDisplay,
    };
    setIssueReports((prev) =>
      prev.map((item) =>
        item.id === issueId
          ? {
              ...item,
              replies: [...(item.replies ?? []), newReply],
            }
          : item
      )
    );
    void apiClient.addIssueReply(
      issueId,
      {
        authorName: actorDisplay,
        authorRoleLabel: activeActor.roleLabel,
        message: trimmed,
        kind: options?.kind ?? 'COMMENT',
        photoUrl: options?.photoUrl ?? '',
        pinned: Boolean(options?.pinned),
      },
      activeActor
    );
    setStatusBanner(`ส่งข้อความในห้องถาม-ตอบเรียบร้อยแล้ว`);
  };

  const handleAddIssueCustomStep = async (issueId: string, title: string, reason?: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const actorDisplay = activeActor.name.split(' (')[0];
    const optimisticStep: WorkflowCustomStep = {
      id: `STP-${Date.now().toString().slice(-6)}`,
      title: trimmed,
      reason: (reason ?? '').trim(),
      afterStage: 'IN_PROGRESS',
      status: 'IN_PROGRESS',
      createdBy: actorDisplay,
      createdAt: new Date().toISOString(),
    };
    setIssueReports((prev) =>
      prev.map((item) =>
        item.id === issueId
          ? { ...item, customSteps: [...(item.customSteps ?? []), optimisticStep] }
          : item
      )
    );
    const res = await apiClient.addIssueCustomStep(
      issueId,
      { title: trimmed, reason },
      activeActor
    );
    if (res.ok && res.data) {
      setIssueReports((prev) => prev.map((item) => (item.id === issueId ? res.data! : item)));
    }
    setStatusBanner(`เพิ่มขั้นตอน "${trimmed}" แล้ว`);
  };

  const handleUpdateIssueCustomStep = async (
    issueId: string,
    stepId: string,
    statusVal: WorkflowCustomStep['status']
  ) => {
    setIssueReports((prev) =>
      prev.map((item) =>
        item.id === issueId
          ? {
              ...item,
              customSteps: (item.customSteps ?? []).map((s) =>
                s.id === stepId ? { ...s, status: statusVal } : s
              ),
            }
          : item
      )
    );
    const res = await apiClient.updateIssueCustomStep(issueId, stepId, statusVal, activeActor);
    if (res.ok && res.data) {
      setIssueReports((prev) => prev.map((item) => (item.id === issueId ? res.data! : item)));
    }
  };

  const handleUpdatePlotLiveStatus = async (
    plotId: string,
    payload: { liveStatus: PlotLiveStatus; liveStatusNote?: string; liveSteps?: WorkflowCustomStep[] }
  ) => {
    const nowIso = new Date().toISOString();
    setPlots((prev) =>
      prev.map((p) =>
        p.id === plotId
          ? {
              ...p,
              liveStatus: payload.liveStatus,
              liveStatusNote: payload.liveStatusNote ?? p.liveStatusNote ?? '',
              liveStatusUpdatedAt: nowIso,
              liveSteps: payload.liveSteps ?? p.liveSteps ?? [],
            }
          : p
      )
    );
    const res = await apiClient.updatePlotLiveStatus(plotId, payload, activeActor);
    if (res.ok && res.data) {
      setPlots((prev) => prev.map((p) => (p.id === plotId ? res.data! : p)));
    }
    setStatusBanner('อัปเดตสถานะและขั้นตอนแปลงนาเรียบร้อยแล้ว');
  };

  // --- R3 Rice Variety Dual-Approval Handlers ---

  const handleRequestRiceVariety = async (payload: {
    code: string;
    nameTh: string;
    description: string;
    harvestDays?: number;
  }): Promise<boolean> => {
    if (!canSubmitRiceVarietyRequest(activeActor)) {
      setStatusBanner('กรุณาเข้าสู่ระบบก่อนส่งคำขอเพิ่มประเภทข้าวใหม่');
      return false;
    }
    const cleanCode = payload.code.trim().toUpperCase();
    const cleanName = payload.nameTh.trim();
    if (!cleanCode || !cleanName) {
      setStatusBanner('กรุณาระบุรหัสสายพันธุ์และชื่อพันธุ์ข้าวภาษาไทยให้ครบถ้วน');
      return false;
    }

    const res = await apiClient.createRiceVarietyRequest(
      {
        code: cleanCode,
        nameTh: cleanName,
        description: payload.description,
        harvestDays: payload.harvestDays,
      },
      activeActor
    );

    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return false;
    }

    if (res.isOfflineFallback) {
      const dupVariety = riceVarieties.some(
        (v) => v.code.toUpperCase() === cleanCode || v.nameTh.trim() === cleanName
      );
      const dupReq = riceVarietyRequests.some(
        (r) =>
          r.status !== 'REJECTED' &&
          (r.code.toUpperCase() === cleanCode || r.nameTh.trim() === cleanName)
      );
      if (dupVariety || dupReq) {
        setStatusBanner(`รหัสหรือชื่อสายพันธุ์ข้าว (${cleanCode} / ${cleanName}) มีอยู่ในระบบหรืออยู่ระหว่างดำเนินการแล้ว`);
        return false;
      }
    }

    const createdReq: RiceVarietyRequest =
      res.ok && res.data
        ? res.data
        : {
            id: `RVR-${Date.now().toString().slice(-5)}`,
            code: cleanCode,
            nameTh: cleanName,
            description: payload.description.trim(),
            harvestDays: payload.harvestDays ?? null,
            requestedBy: activeActor.name.split(' (')[0],
            requestedByMemberId: activeActor.memberId,
            requestedByRole: activeActor.role,
            requestedAt: new Date().toISOString().slice(0, 10),
            presidentApproved: false,
            presidentApprovedBy: null,
            presidentApprovedAt: null,
            vicePresidentApproved: false,
            vicePresidentApprovedBy: null,
            vicePresidentApprovedAt: null,
            adminPublished: false,
            publishedBy: null,
            publishedAt: null,
            status: 'PENDING_APPROVAL',
            rejectionReason: null,
          };

    setRiceVarietyRequests((prev) => [createdReq, ...prev]);
    setStatusBanner(
      `ส่งคำขอเพิ่มประเภทข้าว "${createdReq.nameTh}" (${createdReq.code}) เรียบร้อยแล้ว รอประธานและรองประธานอนุมัติคู่`
    );
    return true;
  };

  const handleApproveRiceVarietyRequest = async (
    requestId: string,
    decision: 'APPROVE' | 'REJECT',
    reason?: string
  ): Promise<boolean> => {
    if (!canApproveRiceVarietyRequest(activeActor)) {
      setStatusBanner(
        'การอนุมัติคำขอเพิ่มประเภทข้าวใหม่สงวนสิทธิ์เฉพาะประธาน / รองประธาน หรือแอดมินกรณีฉุกเฉินเท่านั้น'
      );
      return false;
    }
    const target = riceVarietyRequests.find((r) => r.id === requestId);
    if (!target) return false;

    const res = await apiClient.approveRiceVarietyRequest(
      requestId,
      { decision, reason },
      activeActor
    );
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return false;
    }

    const actorDisplay = activeActor.name.split(' (')[0];
    const nowIso = new Date().toISOString();

    setRiceVarietyRequests((prev) =>
      prev.map((item) => {
        if (item.id !== requestId) return item;
        if (res.ok && res.data) return res.data;

        const isAdminOverride = activeActor.role === 'ADMIN';
        const fillPres = activeActor.role === 'PRESIDENT' || (isAdminOverride && !item.presidentApproved);
        const fillVp =
          activeActor.role === 'VICE_PRESIDENT' ||
          (isAdminOverride && item.presidentApproved && !item.vicePresidentApproved);
        const displayApprover = isAdminOverride ? `${actorDisplay} (แอดมินแทน)` : actorDisplay;

        if (decision === 'REJECT') {
          return {
            ...item,
            presidentApproved: fillPres ? false : item.presidentApproved,
            vicePresidentApproved: fillVp ? false : item.vicePresidentApproved,
            status: 'REJECTED',
            rejectionReason: reason?.trim() || 'ไม่ผ่านการอนุมัติจากผู้บริหารกลุ่ม',
          };
        }

        const nextPres = fillPres ? true : item.presidentApproved;
        const nextVp = fillVp ? true : item.vicePresidentApproved;
        return {
          ...item,
          presidentApproved: nextPres,
          presidentApprovedBy: fillPres ? displayApprover : item.presidentApprovedBy,
          presidentApprovedAt: fillPres ? nowIso : item.presidentApprovedAt,
          vicePresidentApproved: nextVp,
          vicePresidentApprovedBy: fillVp ? displayApprover : item.vicePresidentApprovedBy,
          vicePresidentApprovedAt: fillVp ? nowIso : item.vicePresidentApprovedAt,
          status: nextPres && nextVp ? 'READY_FOR_ADMIN' : 'PENDING_APPROVAL',
        };
      })
    );

    setStatusBanner(
      decision === 'REJECT'
        ? `ปฏิเสธคำขอเพิ่มประเภทข้าว "${target.nameTh}" เรียบร้อยแล้ว`
        : `บันทึกการอนุมัติในนาม "${activeActor.roleLabel}" สำหรับ "${target.nameTh}" เรียบร้อยแล้ว`
    );
    return true;
  };

  const handlePublishRiceVariety = async (requestId: string): Promise<boolean> => {
    const target = riceVarietyRequests.find((r) => r.id === requestId);
    if (!target) return false;
    if (activeActor.role !== 'ADMIN') {
      setStatusBanner(
        'เฉพาะแอดมินผู้ดูแลระบบเท่านั้นที่สามารถเพิ่มประเภทข้าวที่ผ่านการอนุมัติเข้าสู่ระบบได้'
      );
      return false;
    }
    if (!canPublishRiceVariety(activeActor, target)) {
      setStatusBanner('ต้องได้รับการอนุมัติจากทั้งประธานและรองประธานก่อนจึงจะเพิ่มเข้าระบบได้');
      return false;
    }

    const res = await apiClient.publishRiceVariety(requestId, activeActor);
    if (res.statusCode && res.statusCode >= 400 && res.errorMessage) {
      setStatusBanner(res.errorMessage);
      return false;
    }

    const actorDisplay = activeActor.name.split(' (')[0];
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);

    setRiceVarietyRequests((prev) =>
      prev.map((item) => {
        if (item.id !== requestId) return item;
        if (res.ok && res.data) return res.data;
        return {
          ...item,
          adminPublished: true,
          publishedBy: actorDisplay,
          publishedAt: nowIso,
          status: 'PUBLISHED',
        };
      })
    );

    setRiceVarieties((prev) => {
      if (prev.some((v) => v.code.toUpperCase() === target.code.toUpperCase())) return prev;
      return [
        ...prev,
        {
          code: target.code.toUpperCase(),
          nameTh: target.nameTh,
          description: target.description,
          harvestDays: target.harvestDays ?? null,
          isDefault: false,
          createdBy: actorDisplay,
          createdAt: today,
        },
      ];
    });

    // รีเฟรชรายการพันธุ์ข้าวจากเซิร์ฟเวอร์หากออนไลน์
    if (res.ok) {
      const listRes = await apiClient.listRiceVarieties();
      if (listRes.ok && listRes.data && listRes.data.length > 0) {
        setRiceVarieties(listRes.data);
      }
    }

    setStatusBanner(`เพิ่มประเภทข้าว "${target.nameTh}" (${target.code}) เข้าสู่ระบบเรียบร้อยแล้ว`);
    return true;
  };

  // Global scheduled alert checker so alerts set on /checklists also fire when user is on Home/other pages
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkGlobalAlerts = () => {
      try {
        if (typeof document !== 'undefined' && document.hidden) return;
        const raw = window.localStorage.getItem('thunglom_scheduled_alerts_v1');
        if (!raw || raw === '[]') return;
        const list = JSON.parse(raw) as Array<{
          id: string;
          mode: 'ONCE' | 'WINDOW';
          time: string;
          windowStart: string;
          windowEnd: string;
          intervalMins: number;
          subject: string;
          body: string;
          dateMode?: 'EVERY_DAY' | 'SINGLE_DATE' | 'DATE_RANGE';
          date?: string;
          dateStart?: string;
          dateEnd?: string;
          repeatDaily?: boolean;
          withEmail?: boolean;
          toEmail?: string;
          webhookUrl?: string;
          enabled?: boolean;
          lastFiredSlot?: string;
        }>;
        if (!Array.isArray(list) || list.length === 0) return;
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const totalMins = now.getHours() * 60 + now.getMinutes();
        const slot = `${today}-${hhmm}`;
        let changed = false;

        const updated = list.map((item) => {
          if (item.enabled === false || item.lastFiredSlot === slot) return item;
          const dMode = item.dateMode ?? (item.repeatDaily === false ? 'SINGLE_DATE' : 'EVERY_DAY');
          if (dMode === 'SINGLE_DATE' && item.date && today !== item.date) return item;
          if (dMode === 'DATE_RANGE') {
            if (!item.dateStart || !item.dateEnd || today < item.dateStart || today > item.dateEnd) return item;
          }
          let isDue = false;
          if (item.mode === 'ONCE' && item.time) {
            const [h, m] = item.time.split(':').map(Number);
            if (!Number.isNaN(h) && !Number.isNaN(m)) {
              const targetMins = h * 60 + m;
              const firedToday = item.lastFiredSlot?.startsWith(today);
              isDue = !firedToday && totalMins >= targetMins && totalMins <= targetMins + 2;
            }
          } else if (item.mode === 'WINDOW' && item.windowStart && item.windowEnd) {
            const [sh, sm] = item.windowStart.split(':').map(Number);
            const [eh, em] = item.windowEnd.split(':').map(Number);
            if (!Number.isNaN(sh) && !Number.isNaN(sm) && !Number.isNaN(eh) && !Number.isNaN(em)) {
              const startMins = sh * 60 + sm;
              const endMins = eh * 60 + em;
              const interval = Math.max(5, Number(item.intervalMins) || 30);
              const inWindow =
                startMins <= endMins
                  ? totalMins >= startMins && totalMins <= endMins
                  : totalMins >= startMins || totalMins <= endMins;
              if (inWindow) {
                const elapsed =
                  totalMins >= startMins ? totalMins - startMins : 1440 - startMins + totalMins;
                const bucket = Math.floor(elapsed / interval);
                const bucketSlot = `${today}-w${bucket}`;
                if (item.lastFiredSlot !== bucketSlot && elapsed % interval <= 2) {
                  isDue = true;
                  changed = true;
                  setStatusBanner(`🔔 ถึงเวลาแจ้งเตือนช่วง (${item.windowStart}–${item.windowEnd} น.): ${item.subject}`);
                  if (item.webhookUrl) {
                    void apiClient.dispatchWebhookAlert(
                      { webhookUrl: item.webhookUrl, subject: item.subject, body: item.body || item.subject },
                      activeActor
                    );
                  }
                  if ('Notification' in window && Notification.permission === 'granted') {
                    try {
                      const notif = new Notification(item.subject, {
                        body: item.body || 'แจ้งเตือนงานทำนา กลุ่มเมล็ดพันธุ์ข้าวทุ่งล้อม ม.9',
                        icon: '/images/thunglom-logo-dark.jpg',
                      });
                      notif.onclick = () => {
                        window.focus();
                        window.location.assign('/checklists');
                        notif.close();
                      };
                    } catch {
                      // ignore notification error
                    }
                  }
                  return { ...item, lastFiredSlot: bucketSlot };
                }
              }
            }
          }
          if (!isDue) return item;
          changed = true;
          setStatusBanner(`🔔 ถึงเวลาแจ้งเตือน (${hhmm} น.): ${item.subject}`);
          if (item.webhookUrl) {
            void apiClient.dispatchWebhookAlert(
              { webhookUrl: item.webhookUrl, subject: item.subject, body: item.body || item.subject },
              activeActor
            );
          }
          if ('Notification' in window && Notification.permission === 'granted') {
            try {
              const notif = new Notification(item.subject, {
                body: item.body || 'แจ้งเตือนงานทำนา กลุ่มเมล็ดพันธุ์ข้าวทุ่งล้อม ม.9',
                icon: '/images/thunglom-logo-dark.jpg',
              });
              notif.onclick = () => {
                window.focus();
                window.location.assign('/checklists');
                notif.close();
              };
            } catch {
              // ignore notification error
            }
          }
          return { ...item, lastFiredSlot: slot };
        });
        if (changed) {
          window.localStorage.setItem('thunglom_scheduled_alerts_v1', JSON.stringify(updated));
        }
      } catch {
        // ignore storage errors
      }
    };
    checkGlobalAlerts();
    const timer = window.setInterval(checkGlobalAlerts, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const value: ThungLomContextValue = useMemo(
    () => ({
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
    riceVarieties,
    riceVarietyRequests,
    isBackendOnline,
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
    handleMovePlotByDelta,
    handleUndoPin,
    handleRedoPin,
    handleCreateNewPlot,
    handleCreateNewPlotWithPoints,
    handleSaveManualSize,
    handleToggleLockFrame,
    handleUpdatePlotColor,
    plotEditHistoryByPlotId,
    loadPlotEditHistory,
    handleRollbackPlot,
    handleApprovePlot,
    handleChangePlotVisibility,
    handleSetPlotArchived,
    handleDeletePlot,
    handleDeleteIssueReport,
    handleToggleSingleLogVisibility,
    handleToggleLogDone,
    handleUpdateActivityLog,
    handleAddActivityLog,
    handlePrependLocalActivityLog,
    handleDeleteActivityLog,
    handleApproveServicePin,
    handleUpdateServicePin,
    handleDeleteServicePin,
    handleSubmitIssueReport,
    handleMemberReviewIssue,
    handleUpdateIssueStatus,
    handleEditIssueDetails,
    handleAddIssueReply,
    handleAddIssueCustomStep,
    handleUpdateIssueCustomStep,
    handleUpdatePlotLiveStatus,
    handleEscalateIssueToPresident,
    handleRequestRiceVariety,
    handleApproveRiceVarietyRequest,
    handlePublishRiceVariety,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      activeActor,
      availableSessions,
      plots,
      selectedPlot,
      hasEditPermission,
      activityLogs,
      issueReports,
      servicePins,
      riceVarieties,
      riceVarietyRequests,
      isBackendOnline,
      statusBanner,
      undoStackByPlot,
      redoStackByPlot,
      plotEditHistoryByPlotId,
      router,
    ]
  );

  return (
    <ThungLomContext.Provider value={value}>
      <ThungLomRouteSessionSync
        onSyncActor={syncActorFromStorage}
        onHydrated={markSessionHydrated}
      />
      {children}
    </ThungLomContext.Provider>
  );
}

export function useThungLom() {
  const ctx = useContext(ThungLomContext);
  if (!ctx) {
    throw new Error('useThungLom must be used inside ThungLomProvider');
  }
  return ctx;
}
