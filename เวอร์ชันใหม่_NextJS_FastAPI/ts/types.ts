/**
 * ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
 * End-to-End TypeScript Domain Contracts & FastAPI Hybrid Client
 */

export type UserRole = 'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER';

export type ActorRole = UserRole | 'PUBLIC';

export type CanonicalVisibilityMode = 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';

export type LegacyVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE';

export type HistoryVisibilityMode = CanonicalVisibilityMode | LegacyVisibilityMode;

export type IssueTargetAudience = 'GROUP_ORG' | 'SYSTEM_ADMIN';

export type EscalationMode = 'AUTO' | 'MANUAL';

export type IssueWorkflowStage =
  | 'SUBMITTED'
  | 'MEMBER_REVIEWED'
  | 'ESCALATED_TO_EXECUTIVES'
  | 'IN_PROGRESS'
  | 'RESOLVED';

export type IssueStatus = 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว';

export type PinCategory = 'MILL' | 'TRACTOR' | 'SUCTION' | 'OTHER';

export type PinApprovalStatus = 'APPROVED' | 'PENDING' | 'REJECTED';

export type LatLngTuple = [number, number];

export function normalizeVisibilityMode(raw?: string | null): CanonicalVisibilityMode {
  switch ((raw ?? '').trim().toUpperCase()) {
    case 'PRIVATE':
    case 'PRIVATE_ALL':
      return 'PRIVATE';
    case 'GROUP_ONLY':
    case 'SELECTIVE':
      return 'GROUP_ONLY';
    case 'PUBLIC':
    case 'PUBLIC_ALL':
    default:
      return 'PUBLIC';
  }
}

export const HISTORY_VISIBILITY_META: Record<
  CanonicalVisibilityMode,
  { label: string; shortLabel: string; description: string }
> = {
  PRIVATE: {
    label: 'ส่วนตัว (เฉพาะเจ้าของแปลงและแอดมิน)',
    shortLabel: 'ส่วนตัว',
    description: 'เปิดดูได้เฉพาะเจ้าของแปลงนาและแอดมินผู้ดูแลระบบเท่านั้น',
  },
  GROUP_ONLY: {
    label: 'เฉพาะกลุ่ม (สมาชิก ประธาน รองประธาน และแอดมิน)',
    shortLabel: 'เฉพาะกลุ่ม',
    description:
      'สมาชิกกลุ่มหลัก ประธาน รองประธาน และแอดมินสามารถดูบันทึกได้ (ซ่อนจากเกษตรกรเครือข่ายและผู้เยี่ยมชม)',
  },
  PUBLIC: {
    label: 'สาธารณะ (ทุกคนดูได้)',
    shortLabel: 'สาธารณะ',
    description: 'เปิดเผยให้สมาชิกกลุ่ม เกษตรกรเครือข่าย และผู้เยี่ยมชมดูบันทึกการทำนาได้',
  },
};

export const PIN_APPROVAL_STATUS_LABEL: Record<PinApprovalStatus, string> = {
  PENDING: 'รอตรวจสอบ',
  APPROVED: 'ยืนยันแล้ว',
  REJECTED: 'ไม่ผ่านการตรวจสอบ',
};

export const ISSUE_WORKFLOW_STAGES: ReadonlyArray<{
  key: IssueWorkflowStage;
  step: number;
  label: string;
  shortLabel: string;
}> = [
  { key: 'SUBMITTED', step: 1, label: 'รอดำเนินการ', shortLabel: 'รับเรื่อง' },
  { key: 'MEMBER_REVIEWED', step: 2, label: 'ผ่านการตรวจสอบจากสมาชิกกลุ่ม', shortLabel: 'สมาชิกตรวจ' },
  { key: 'ESCALATED_TO_EXECUTIVES', step: 3, label: 'ส่งต่อถึงประธานและรองประธาน', shortLabel: 'ส่งต่อผู้บริหาร' },
  { key: 'IN_PROGRESS', step: 4, label: 'กำลังดำเนินการแก้ไข', shortLabel: 'กำลังแก้ไข' },
  { key: 'RESOLVED', step: 5, label: 'แก้ไขแล้ว', shortLabel: 'แก้ไขแล้ว' },
];

export interface ActorSession {
  userId: string;
  memberId: string;
  name: string;
  role: UserRole;
  roleLabel: string;
}

export interface ActorContextLike {
  userId?: string;
  memberId?: string;
  memberCode?: string;
  name?: string;
  role: ActorRole;
}

export interface VillageServicePin {
  id: string;
  category: PinCategory;
  categoryLabel: string;
  name: string;
  ownerName: string;
  phone: string;
  priceRate: string;
  description: string;
  lat: number;
  lng: number;
  photoUrl?: string;
  approvalStatus: PinApprovalStatus;
  createdBy: string;
  createdByMemberId?: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
}

export interface FarmPlot {
  id: string;
  memberId: string;
  userId?: string;
  ownerName: string;
  ownerRole: string;
  name: string;
  color: string;
  strokeColor?: string;
  fillOpacity?: number;
  riceVariety: 'RD43' | 'KDML105' | 'RD6' | 'RD79' | 'RICEBERRY' | string;
  startDate?: string;
  points: LatLngTuple[];
  areaSqm: number;
  decimalRai: number;
  rai: number;
  ngan: number;
  wah: number;
  lockFrameOnManualSize?: boolean;
  manualSizeNote?: string;
  historyVisibility?: HistoryVisibilityMode;
  visibilityMode?: CanonicalVisibilityMode;
  profilePhoto?: string;
}

export interface FarmingActivityLog {
  id: string;
  plotId: string;
  date: string;
  stage: string;
  title: string;
  note: string;
  done: boolean;
  isPublic: boolean;
  by: string;
  photoUrl?: string;
  likes: number;
  likedBy: string[];
}

export interface IssueOrSystemFeedbackReport {
  id: string;
  plotId: string;
  plotName: string;
  plotRaiInfo?: string;
  ownerName: string;
  ownerMemberId?: string;
  date: string;
  targetAudience: IssueTargetAudience;
  targetLabel: string;
  issueType: string;
  severity: string;
  status: IssueStatus | 'กำลังติดตาม' | string;
  plotCoords?: string;
  photoUrl?: string;
  workflowStage?: IssueWorkflowStage;
  escalationMode?: EscalationMode;
  memberReviewed?: boolean;
  memberReviewedBy?: string | null;
  memberReviewedAt?: string | null;
  memberReviewNote?: string;
  escalatedToPresident?: boolean;
  escalatedBy?: string | null;
  escalatedAt?: string | null;
  manualForwardConfirmed?: boolean;
  updatedBy?: string | null;
  updatedAt?: string | null;
  detail: string;
  solution: string;
  likes: number;
  likedBy: string[];
}

export interface RiceVariety {
  code: string;
  nameTh: string;
  description: string;
  harvestDays?: number | null;
  isDefault: boolean;
  createdBy: string;
  createdAt: string;
}

export type RiceVarietyRequestStatus =
  | 'PENDING_APPROVAL'
  | 'READY_FOR_ADMIN'
  | 'PUBLISHED'
  | 'REJECTED';

export interface RiceVarietyRequest {
  id: string;
  code: string;
  nameTh: string;
  description: string;
  harvestDays?: number | null;
  requestedBy: string;
  requestedByMemberId: string;
  requestedByRole: UserRole | string;
  requestedAt: string;
  presidentApproved: boolean;
  presidentApprovedBy?: string | null;
  presidentApprovedAt?: string | null;
  vicePresidentApproved: boolean;
  vicePresidentApprovedBy?: string | null;
  vicePresidentApprovedAt?: string | null;
  adminPublished: boolean;
  publishedBy?: string | null;
  publishedAt?: string | null;
  status: RiceVarietyRequestStatus;
  rejectionReason?: string | null;
}

export function normalizeIssueWorkflowStage(
  issue: Partial<IssueOrSystemFeedbackReport>
): IssueWorkflowStage {
  const valid: IssueWorkflowStage[] = [
    'SUBMITTED',
    'MEMBER_REVIEWED',
    'ESCALATED_TO_EXECUTIVES',
    'IN_PROGRESS',
    'RESOLVED',
  ];
  if (issue.workflowStage && valid.includes(issue.workflowStage)) {
    return issue.workflowStage;
  }
  if (issue.status === 'แก้ไขแล้ว') return 'RESOLVED';
  if (
    issue.escalatedToPresident &&
    (issue.status === 'กำลังตรวจสอบ' || issue.status === 'กำลังติดตาม')
  ) {
    return 'IN_PROGRESS';
  }
  if (issue.escalatedToPresident) return 'ESCALATED_TO_EXECUTIVES';
  if (issue.memberReviewed) return 'MEMBER_REVIEWED';
  return 'SUBMITTED';
}

export function canManagePlot(actor: ActorContextLike, plot: FarmPlot): boolean {
  if (!actor) return false;
  if (actor.role === 'ADMIN') return true;
  if (actor.role === 'PUBLIC') return false;
  const actorCode = actor.memberId ?? actor.memberCode ?? '';
  return Boolean(actorCode) && actorCode === plot.memberId;
}

export function canViewActivityLog(
  actor: ActorContextLike,
  plot: FarmPlot,
  log?: FarmingActivityLog
): boolean {
  if (canManagePlot(actor, plot)) return true;
  if (log && log.isPublic === false) return false;
  const mode = normalizeVisibilityMode(plot.visibilityMode ?? plot.historyVisibility);
  if (mode === 'PRIVATE') return false;
  if (mode === 'GROUP_ONLY') {
    return ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role);
  }
  return true;
}

export function canApproveServicePins(actor: ActorContextLike): boolean {
  return ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(actor.role);
}

export function canReviewIssueAsMember(actor: ActorContextLike): boolean {
  return actor.role === 'MEMBER';
}

export function canEscalateIssue(
  actor: ActorContextLike,
  issue?: IssueOrSystemFeedbackReport
): boolean {
  if (!['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role)) return false;
  return issue ? Boolean(issue.memberReviewed) : true;
}

export function canUpdateIssueStatus(
  actor: ActorContextLike,
  issue?: IssueOrSystemFeedbackReport
): boolean {
  if (!['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role)) return false;
  return issue ? Boolean(issue.memberReviewed) && Boolean(issue.escalatedToPresident) : true;
}

export function canSubmitRiceVarietyRequest(actor: ActorContextLike): boolean {
  return ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER', 'FARMER'].includes(actor.role);
}

export function canApproveRiceVarietyRequest(actor: ActorContextLike): boolean {
  return actor.role === 'PRESIDENT' || actor.role === 'VICE_PRESIDENT';
}

export function canPublishRiceVariety(
  actor: ActorContextLike,
  request?: RiceVarietyRequest
): boolean {
  if (actor.role !== 'ADMIN') return false;
  if (!request) return true;
  return (
    Boolean(request.presidentApproved) &&
    Boolean(request.vicePresidentApproved) &&
    !request.adminPublished &&
    request.status !== 'REJECTED'
  );
}

export function encodeActorHeaderValue(value: string): string {
  if (!value) return '';
  return encodeURIComponent(value);
}

export function buildActorHeaders(actor?: ActorContextLike): Record<string, string> {
  const memberCode = actor?.memberId ?? actor?.memberCode ?? '';
  const actorName = actor?.name ?? 'ผู้เยี่ยมชม';
  return {
    'X-Actor-Role': actor?.role ?? 'PUBLIC',
    'X-Actor-Member-Code': encodeActorHeaderValue(memberCode),
    'X-Actor-Name': encodeActorHeaderValue(actorName),
  };
}

export class ThungLomApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl?: string) {
    const envBaseUrl = (
      globalThis as { process?: { env?: Record<string, string | undefined> } }
    ).process?.env?.NEXT_PUBLIC_API_BASE_URL;
    if (baseUrl !== undefined) {
      this.baseUrl = baseUrl;
    } else if (typeof window !== 'undefined') {
      this.baseUrl = envBaseUrl ?? '';
    } else {
      this.baseUrl = envBaseUrl ?? 'http://localhost:8000';
    }
  }

  async listFarmPlots(memberId?: string): Promise<FarmPlot[]> {
    const qs = memberId ? `?member_id=${encodeURIComponent(memberId)}` : '';
    const res = await fetch(`${this.baseUrl}/api/v1/plots${qs}`);
    if (!res.ok) throw new Error(`Failed to list farm plots: ${res.status}`);
    return res.json();
  }

  async createFarmPlot(
    payload: {
      name: string;
      memberId: string;
      ownerName: string;
      ownerRole?: string;
      riceVariety?: string;
      color?: string;
      rai?: number;
      ngan?: number;
      wah?: number;
      decimalRai?: number;
      areaSqm?: number;
      points: LatLngTuple[];
      lockFrameOnManualSize?: boolean;
      manualSizeNote?: string;
      historyVisibility?: HistoryVisibilityMode;
    },
    actor?: ActorContextLike
  ): Promise<FarmPlot> {
    const effectiveActor: ActorContextLike = actor ?? {
      role: 'MEMBER',
      memberId: payload.memberId,
      name: payload.ownerName,
    };
    const res = await fetch(`${this.baseUrl}/api/v1/plots`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(effectiveActor),
      },
      body: JSON.stringify({
        name: payload.name,
        member_id: payload.memberId,
        owner_name: payload.ownerName,
        owner_role: payload.ownerRole ?? 'สมาชิกกลุ่ม',
        rice_variety: payload.riceVariety ?? 'RD43',
        color: payload.color ?? '#059669',
        rai: payload.rai ?? 0,
        ngan: payload.ngan ?? 0,
        wah: payload.wah ?? 0,
        decimal_rai: payload.decimalRai ?? 0,
        area_sqm: payload.areaSqm ?? 0,
        points: payload.points,
        lock_frame_on_manual_size: payload.lockFrameOnManualSize ?? false,
        manual_size_note: payload.manualSizeNote ?? '',
        history_visibility: normalizeVisibilityMode(payload.historyVisibility ?? 'PUBLIC'),
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to create farm plot: ${res.status}`);
    }
    return res.json();
  }

  async updatePlotPrivacy(
    plotId: string,
    historyVisibility: HistoryVisibilityMode,
    actor: ActorContextLike
  ): Promise<FarmPlot> {
    const res = await fetch(`${this.baseUrl}/api/v1/plots/${encodeURIComponent(plotId)}/privacy`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(actor),
      },
      body: JSON.stringify({
        history_visibility: normalizeVisibilityMode(historyVisibility),
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to update plot privacy: ${res.status}`);
    }
    return res.json();
  }

  async listActivityLogs(
    actor?: ActorContextLike,
    params?: { plotId?: string; memberId?: string }
  ): Promise<FarmingActivityLog[]> {
    const query = new URLSearchParams();
    if (params?.plotId) query.set('plot_id', params.plotId);
    if (params?.memberId) query.set('member_id', params.memberId);
    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await fetch(`${this.baseUrl}/api/v1/logs${qs}`, {
      headers: buildActorHeaders(actor),
    });
    if (!res.ok) throw new Error(`Failed to list activity logs: ${res.status}`);
    return res.json();
  }

  async toggleLogVisibility(
    logId: string,
    isPublic: boolean,
    actor: ActorContextLike
  ): Promise<FarmingActivityLog> {
    const res = await fetch(`${this.baseUrl}/api/v1/logs/${encodeURIComponent(logId)}/visibility`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(actor),
      },
      body: JSON.stringify({
        is_public: isPublic,
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to toggle log visibility: ${res.status}`);
    }
    return res.json();
  }

  async updateManualPlotSizeKeepFrame(
    plotId: string,
    payload: { rai: number; ngan: number; wah: number; lockFrame: boolean; note?: string },
    actor: ActorContextLike
  ): Promise<FarmPlot> {
    const res = await fetch(`${this.baseUrl}/api/v1/plots/${encodeURIComponent(plotId)}/manual-size`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(actor),
      },
      body: JSON.stringify({
        rai: payload.rai,
        ngan: payload.ngan,
        wah: payload.wah,
        lock_frame_on_manual_size: payload.lockFrame,
        manual_size_note: payload.note ?? '',
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to update manual plot size: ${res.status}`);
    }
    return res.json();
  }

  async submitIssueOrSystemFeedback(
    report: Omit<IssueOrSystemFeedbackReport, 'id' | 'date' | 'status' | 'likes' | 'likedBy' | 'targetLabel'>,
    actorOrName: ActorContextLike | string
  ): Promise<IssueOrSystemFeedbackReport> {
    const actor: ActorContextLike =
      typeof actorOrName === 'string'
        ? { role: 'FARMER', memberId: report.ownerMemberId ?? '', name: actorOrName }
        : actorOrName;
    const res = await fetch(`${this.baseUrl}/api/v1/issues`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(actor),
      },
      body: JSON.stringify({
        plot_id: report.plotId,
        plot_name: report.plotName,
        plot_rai_info: report.plotRaiInfo ?? '',
        plot_coords: report.plotCoords ?? '',
        photo_url: report.photoUrl ?? '',
        target_audience: report.targetAudience,
        issue_type: report.issueType,
        severity: report.severity,
        detail: report.detail,
        solution: report.solution,
        escalation_mode: report.escalationMode ?? 'MANUAL',
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to submit issue report: ${res.status}`);
    }
    return res.json();
  }

  async listRiceVarieties(): Promise<RiceVariety[]> {
    const res = await fetch(`${this.baseUrl}/api/v1/rice-varieties`);
    if (!res.ok) throw new Error(`Failed to list rice varieties: ${res.status}`);
    return res.json();
  }

  async listRiceVarietyRequests(): Promise<RiceVarietyRequest[]> {
    const res = await fetch(`${this.baseUrl}/api/v1/rice-variety-requests`);
    if (!res.ok) throw new Error(`Failed to list rice variety requests: ${res.status}`);
    return res.json();
  }
}
