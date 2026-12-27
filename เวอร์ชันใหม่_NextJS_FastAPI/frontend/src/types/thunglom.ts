/**
 * ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
 * End-to-End TypeScript Domain Contracts & FastAPI Hybrid Client (Next.js App Router)
 */

export type UserRole = 'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER';

export type ActorRole = UserRole | 'PUBLIC';

/** Legacy visibility enum preserved during M1 for downstream UI type compatibility */
export type HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE';

/** Canonical 3-level visibility mode (R4) */
export type CanonicalVisibilityMode = 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';

export type AnyHistoryVisibilityMode = CanonicalVisibilityMode | HistoryVisibilityMode;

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
    label: 'เฉพาะคนที่เลือก (แชร์เฉพาะรายชื่อที่ระบุ)',
    shortLabel: 'เฉพาะคนที่เลือก',
    description:
      'เปิดดูได้เฉพาะเจ้าของ รายชื่อคนที่เลือกแชร์ด้วย และแอดมินผู้ดูแลระบบเท่านั้น (ประธาน/รองประธานจะไม่เห็นหากไม่ได้ถูกเลือกชื่อ)',
  },
  PUBLIC: {
    label: 'สาธารณะ (ทุกคนดูได้)',
    shortLabel: 'สาธารณะ',
    description: 'เปิดเผยให้สมาชิกกลุ่ม เกษตรกรเครือข่าย และผู้เยี่ยมชมดูบันทึกการทำนาได้',
  },
};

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

export function toLegacyVisibilityMode(raw?: string | null): HistoryVisibilityMode {
  const canonical = normalizeVisibilityMode(raw);
  if (canonical === 'PRIVATE') return 'PRIVATE_ALL';
  if (canonical === 'GROUP_ONLY') return 'SELECTIVE';
  return 'PUBLIC_ALL';
}

export type IssueTargetAudience = 'GROUP_ORG' | 'SYSTEM_ADMIN';

export type EscalationMode = 'AUTO' | 'MANUAL' | 'NONE';

export type MapAlertVisibility = 'FARMER' | 'MEMBERS' | 'LEADERS';

export const MAP_ALERT_VISIBILITY_META: Record<
  MapAlertVisibility,
  { label: string; shortLabel: string; description: string }
> = {
  FARMER: {
    label: 'เฉพาะเกษตรกรเจ้าของแปลง',
    shortLabel: 'เฉพาะเกษตรกร',
    description: 'จุดแดงแจ้งเตือนบนแผนที่จะแสดงเฉพาะเจ้าของแปลงและผู้แจ้งเท่านั้น',
  },
  MEMBERS: {
    label: 'สมาชิกกลุ่ม ประธาน และรองประธาน',
    shortLabel: 'สมาชิกกลุ่มขึ้นไป',
    description: 'สมาชิกกลุ่ม ประธาน รองประธาน และแอดมินเห็นจุดแดงบนแผนที่ได้ (ซ่อนจากบุคคลทั่วไป)',
  },
  LEADERS: {
    label: 'เฉพาะประธานและรองประธาน',
    shortLabel: 'เฉพาะประธานและรอง',
    description: 'จุดแดงแจ้งเตือนบนแผนที่จะแสดงเฉพาะประธาน รองประธาน และแอดมินเท่านั้น',
  },
};

export type IssueWorkflowStage =
  | 'SUBMITTED'
  | 'MEMBER_REVIEWED'
  | 'ESCALATED_TO_EXECUTIVES'
  | 'IN_PROGRESS'
  | 'RESOLVED';

export type IssueStatus = 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'แก้ไขแล้ว';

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

export type PinCategory = 'MILL' | 'TRACTOR' | 'SUCTION' | 'OTHER';

export type PinApprovalStatus = 'APPROVED' | 'PENDING' | 'REJECTED';

export const PIN_APPROVAL_STATUS_LABEL: Record<PinApprovalStatus, string> = {
  PENDING: 'รอตรวจสอบ',
  APPROVED: 'ยืนยันแล้ว',
  REJECTED: 'ไม่ผ่านการตรวจสอบ',
};

export type LatLngTuple = [number, number];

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

export interface ActorSession {
  userId: string;
  memberId: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  avatarUrl?: string;
  phone?: string;
  email?: string;
}

export interface ActorContextLike {
  userId?: string;
  memberId?: string;
  memberCode?: string;
  name?: string;
  role: ActorRole;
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
  createdAt?: string;
  points: LatLngTuple[];
  areaSqm: number;
  decimalRai: number;
  rai: number;
  ngan: number;
  wah: number;
  /** เมื่อเป็น true การพิมพ์แก้ตัวเลขไร่-งานจะไม่ย่อ/ขยายกรอบหมุดบนแผนที่ */
  lockFrameOnManualSize?: boolean;
  /** หมายเหตุขนาดตามโฉนดหรือเหตุผลที่ปักหมุดไม่ตรง */
  manualSizeNote?: string;
  /** โหมด Legacy สำหรับหน้า UI ที่ยังใช้ค่าเดิมก่อน M5 */
  historyVisibility?: HistoryVisibilityMode;
  /** โหมดสิทธิ์การแชร์ 3 ระดับมาตรฐาน (PRIVATE | GROUP_ONLY | PUBLIC) */
  visibilityMode?: CanonicalVisibilityMode;
  /** รายชื่อรหัสสมาชิก/ชื่อ/อีเมลที่เลือกแชร์ด้วยเมื่อเป็น GROUP_ONLY */
  sharedWith?: string[];
  profilePhoto?: string;
  /** สถานะรออนุมัติเมื่อแก้ไขขนาด/ขอบเขต/ข้อมูลแปลงนา */
  approvalStatus?: PinApprovalStatus;
  approvedBy?: string | null;
  approvedAt?: string | null;
  pendingEditReason?: string;
  archived?: boolean;
  liveStatus?: PlotLiveStatus;
  liveStatusNote?: string;
  liveStatusUpdatedAt?: string | null;
  liveSteps?: WorkflowCustomStep[];
}

export type PlotLiveStatus = 'IDLE' | 'WORKING' | 'CONSULTING' | 'MEETING' | 'BUSY';

export interface WorkflowCustomStep {
  id: string;
  title: string;
  reason?: string;
  afterStage?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE';
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type ShareLogMode = 'VIEW_ONLY' | 'COPY_TO_USE';

export interface ActivityLogShareRequest {
  id: string;
  logId: string;
  senderName: string;
  senderMemberId: string;
  recipientName: string;
  recipientMemberId: string;
  shareMode?: ShareLogMode;
  copiedLogId?: string | null;
  copiedLog?: FarmingActivityLog | null;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  createdAt: string;
  respondedAt?: string | null;
  plotName: string;
  date: string;
  stage: string;
  title: string;
  note: string;
  done: boolean;
  photoUrl?: string;
  by: string;
}

export interface PlotEditHistoryEntry {
  historyId: string;
  plotId: string;
  snapshot: Partial<FarmPlot> & {
    points?: LatLngTuple[];
    rai?: number;
    ngan?: number;
    wah?: number;
    decimalRai?: number;
    areaSqm?: number;
    color?: string;
    name?: string;
  };
  editedBy: string;
  editedByRole: string;
  changeSummary: string;
  createdAt: string;
}

export interface FarmingActivityLog {
  id: string;
  plotId: string;
  date: string;
  stage: string;
  title: string;
  note: string;
  done: boolean;
  /** เปิดให้สมาชิกคนอื่นดูบันทึกรายชิ้นนี้ได้หรือไม่ */
  isPublic: boolean;
  by: string;
  photoUrl?: string;
  likes: number;
  likedBy: string[];
}

export interface NoteFolder {
  id: string;
  name: string;
  description: string;
  ownerMemberId: string;
  ownerName: string;
  visibilityMode: CanonicalVisibilityMode;
  sharedWith?: string[];
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuickNote {
  id: string;
  folderId: string;
  title: string;
  note: string;
  stage: string;
  date: string;
  visibilityMode: CanonicalVisibilityMode;
  sharedWith?: string[];
  isDone: boolean;
  ownerMemberId: string;
  ownerName: string;
  createdAt: string;
  updatedAt: string;
}

export interface FolderShareLink {
  id: string;
  token: string;
  sourceType: 'PLOT' | 'CUSTOM_FOLDER';
  sourceId: string;
  sourceName: string;
  shareMode: 'VIEW_ONLY' | 'COPY_TO_USE';
  ownerMemberId: string;
  ownerName: string;
  isActive: boolean;
  createdAt: string;
}

export interface FolderShareLinkPreview extends FolderShareLink {
  itemCount: number;
  items: Array<{
    id: string;
    title: string;
    stage: string;
    date: string;
    note: string;
  }>;
}

export interface PlotSizeRequest {
  id: string;
  plotId: string;
  plotName: string;
  requestedBy: string;
  requestedByMemberId: string;
  points: LatLngTuple[];
  rai: number;
  ngan: number;
  wah: number;
  decimalRai: number;
  areaSqm: number;
  lockFrameOnManualSize: boolean;
  manualSizeNote: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectionReason: string;
  createdAt: string;
}

export interface IssueReplyComment {
  id: string;
  authorName: string;
  authorRoleLabel: string;
  message: string;
  kind?: 'QUESTION' | 'ANSWER' | 'COMMENT';
  photoUrl?: string;
  pinned?: boolean;
  createdAt: string;
}

export interface IssueOrSystemFeedbackReport {
  id: string;
  plotId: string;
  plotName: string;
  plotRaiInfo?: string;
  ownerName: string;
  ownerMemberId?: string;
  date: string;
  /** GROUP_ORG = แจ้งกลุ่ม/องค์กร, SYSTEM_ADMIN = แจ้งปัญหาระบบ/เสนอแนะถึงแอดมิน */
  targetAudience: IssueTargetAudience;
  targetLabel: string;
  issueType: string;
  severity: string;
  status: IssueStatus | 'กำลังติดตาม' | string;
  plotCoords?: string;
  photoUrl?: string;
  workflowStage?: IssueWorkflowStage;
  escalationMode?: EscalationMode;
  mapAlertVisibility?: MapAlertVisibility;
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
  replies?: IssueReplyComment[];
  customSteps?: WorkflowCustomStep[];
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

export const INITIAL_SESSIONS: ActorSession[] = [
  {
    userId: 'U-01',
    memberId: 'M-101',
    name: 'นายอานุก',
    role: 'PRESIDENT',
    roleLabel: 'ประธาน / รองประธาน',
  },
  {
    userId: 'U-03',
    memberId: 'M-103',
    name: 'นายวัชรา เดชอุปการ',
    role: 'VICE_PRESIDENT',
    roleLabel: 'ประธาน / รองประธาน',
  },
  {
    userId: 'U-04',
    memberId: 'M-104',
    name: 'นายสมศักดิ์ รักนา',
    role: 'MEMBER',
    roleLabel: 'สมาชิกองค์กร',
  },
  {
    userId: 'U-02',
    memberId: 'M-102',
    name: 'นางสาวดวงใจ ทุ่งล้อม',
    role: 'FARMER',
    roleLabel: 'เกษตรกรผู้ผลิตข้าว',
  },
  {
    userId: 'U-00',
    memberId: 'M-000',
    name: 'แอดมินส่วนกลาง',
    role: 'ADMIN',
    roleLabel: 'แอดมินดูแลระบบ',
  },
];

export function createOwnerAvatarSvg(initials: string, bg1: string, bg2: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <defs><linearGradient id="av" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="96" height="96" rx="48" fill="url(#av)"/>
    <circle cx="48" cy="34" r="16" fill="rgba(255,255,255,0.28)"/>
    <path d="M18 88 C22 65 74 65 78 88 Z" fill="rgba(255,255,255,0.22)"/>
    <text x="48" y="57" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="30" font-weight="800">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function createServicePhotoSvg(
  bg1: string,
  bg2: string,
  badge: string,
  title: string,
  subtitle: string
): string {
  const safeTitle = title.trim();
  const splitIdx =
    safeTitle.length > 26
      ? safeTitle.lastIndexOf(' ', 28) > 12
        ? safeTitle.lastIndexOf(' ', 28)
        : 26
      : -1;
  const line1 = splitIdx > 0 ? safeTitle.slice(0, splitIdx).trim() : safeTitle;
  const line2 = splitIdx > 0 ? safeTitle.slice(splitIdx).trim() : '';
  const titleFontSize = line2 ? 24 : safeTitle.length > 20 ? 25 : 30;
  const titleSvg = line2
    ? `<text x="36" y="135" fill="#ffffff" font-family="sans-serif" font-size="${titleFontSize}" font-weight="800">${line1}</text>
    <text x="36" y="170" fill="#ffffff" font-family="sans-serif" font-size="${titleFontSize}" font-weight="800">${line2}</text>`
    : `<text x="36" y="155" fill="#ffffff" font-family="sans-serif" font-size="${titleFontSize}" font-weight="800">${line1}</text>`;
  const subtitleY = line2 ? 212 : 200;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
    <defs><linearGradient id="sv" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="640" height="360" fill="url(#sv)"/>
    <path d="M0 250 Q180 210 360 250 T640 235 L640 360 L0 360 Z" fill="rgba(255,255,255,0.12)"/>
    <rect x="36" y="34" width="170" height="34" rx="17" fill="rgba(255,255,255,0.2)"/>
    <text x="121" y="56" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="700">${badge}</text>
    ${titleSvg}
    <text x="36" y="${subtitleY}" fill="rgba(255,255,255,0.92)" font-family="sans-serif" font-size="20" font-weight="600">${subtitle}</text>
    <text x="36" y="325" fill="rgba(255,255,255,0.8)" font-family="sans-serif" font-size="14">บริการชุมชนบ้านทุ่งล้อม หมู่ที่ 9</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const INITIAL_FARM_PLOTS: FarmPlot[] = [
  {
    id: 'PLOT-101-A',
    memberId: 'M-101',
    userId: 'U-01',
    ownerName: 'นายอานุก',
    ownerRole: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
    name: 'แปลงนาทุ่งล้อมเหนือ (ริมคลองชลประทาน)',
    color: '#1b5e20',
    strokeColor: '#0d3b12',
    fillOpacity: 0.28,
    riceVariety: 'KDML105',
    startDate: '2026-06-15',
    points: [
      [18.2266, 100.2385],
      [18.2278, 100.2400],
      [18.2263, 100.2412],
      [18.2252, 100.2396],
    ],
    areaSqm: 20400,
    decimalRai: 12.75,
    rai: 12,
    ngan: 3,
    wah: 0,
    lockFrameOnManualSize: true,
    manualSizeNote: 'อ้างอิงตามเอกสารโฉนดเลขที่ 48219 ต.ห้วยข้าวก่ำ (เว้นแนวคันดินริมคลอง 1.5 เมตร)',
    historyVisibility: 'SELECTIVE',
    visibilityMode: 'GROUP_ONLY',
    profilePhoto: createOwnerAvatarSvg('อา', '#1b5e20', '#2e7d32'),
  },
  {
    id: 'PLOT-101-B',
    memberId: 'M-101',
    userId: 'U-01',
    ownerName: 'นายอานุก',
    ownerRole: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
    name: 'แปลงนาทุ่งล้อมใต้ (โซนดอนกลางทุ่ง)',
    color: '#2e7d32',
    strokeColor: '#1b5e20',
    fillOpacity: 0.24,
    riceVariety: 'RD6',
    startDate: '2026-06-22',
    points: [
      [18.2232, 100.2403],
      [18.2243, 100.2419],
      [18.2228, 100.2428],
      [18.2219, 100.2412],
    ],
    areaSqm: 13600,
    decimalRai: 8.5,
    rai: 8,
    ngan: 2,
    wah: 0,
    lockFrameOnManualSize: true,
    manualSizeNote: 'ระบุเนื้อที่ตามแปลงขยายพันธุ์เมล็ดพันธุ์ข้าวชั้นพันธุ์จำหน่าย',
    historyVisibility: 'PRIVATE_ALL',
    visibilityMode: 'PRIVATE',
    profilePhoto: createOwnerAvatarSvg('อา', '#2e7d32', '#43a047'),
  },
  {
    id: 'PLOT-102-A',
    memberId: 'M-102',
    userId: 'U-02',
    ownerName: 'นางสาวดวงใจ ทุ่งล้อม',
    ownerRole: 'เกษตรกรผู้ผลิตข้าว',
    name: 'แปลงนาหนองบัวหลวง (แปลงสาธิตลดต้นทุน)',
    color: '#827717',
    strokeColor: '#524c00',
    fillOpacity: 0.25,
    riceVariety: 'RD43',
    startDate: '2026-07-01',
    points: [
      [18.2289, 100.2423],
      [18.2300, 100.2440],
      [18.2285, 100.2448],
      [18.2275, 100.2432],
    ],
    areaSqm: 9600,
    decimalRai: 6.0,
    rai: 6,
    ngan: 0,
    wah: 0,
    lockFrameOnManualSize: false,
    manualSizeNote: 'คำนวณพื้นที่ตามพิกัดหมุดดาวเทียมจริง',
    historyVisibility: 'PUBLIC_ALL',
    visibilityMode: 'PUBLIC',
    profilePhoto: createOwnerAvatarSvg('ดว', '#827717', '#afb42b'),
  },
  {
    id: 'PLOT-103-A',
    memberId: 'M-103',
    userId: 'U-03',
    ownerName: 'นายวัชรา เดชอุปการ',
    ownerRole: 'รองประธานกลุ่มเมล็ดพันธุ์ข้าว',
    name: 'แปลงนาห้วยข้าวก่ำตะวันตก (แปลงขยายพันธุ์ กข6)',
    color: '#0277bd',
    strokeColor: '#01579b',
    fillOpacity: 0.25,
    riceVariety: 'RD6',
    startDate: '2026-06-18',
    points: [
      [18.2270, 100.2363],
      [18.2285, 100.2379],
      [18.2266, 100.2392],
      [18.2253, 100.2376],
    ],
    areaSqm: 16800,
    decimalRai: 10.5,
    rai: 10,
    ngan: 2,
    wah: 0,
    lockFrameOnManualSize: true,
    manualSizeNote: 'อ้างอิงเอกสารสิทธิ์ น.ส.3 ก. โซนคลองส่งน้ำฝั่งตะวันตก',
    historyVisibility: 'SELECTIVE',
    visibilityMode: 'GROUP_ONLY',
    profilePhoto: createOwnerAvatarSvg('วัช', '#0277bd', '#039be5'),
  },
  {
    id: 'PLOT-104-A',
    memberId: 'M-104',
    userId: 'U-04',
    ownerName: 'นายสมศักดิ์ รักนา',
    ownerRole: 'สมาชิกองค์กร',
    name: 'แปลงนาทุ่งล้อมตะวันออก (แปลงอินทรีย์ PGS)',
    color: '#ad1457',
    strokeColor: '#880e4f',
    fillOpacity: 0.24,
    riceVariety: 'RICEBERRY',
    startDate: '2026-06-25',
    points: [
      [18.2255, 100.2450],
      [18.2270, 100.2467],
      [18.2252, 100.2478],
      [18.2239, 100.2462],
    ],
    areaSqm: 12000,
    decimalRai: 7.5,
    rai: 7,
    ngan: 2,
    wah: 0,
    lockFrameOnManualSize: false,
    manualSizeNote: 'พื้นที่เพาะปลูกข้าวไรซ์เบอร์รี่อินทรีย์มาตรฐานกลุ่ม',
    historyVisibility: 'PUBLIC_ALL',
    visibilityMode: 'PUBLIC',
    profilePhoto: createOwnerAvatarSvg('สม', '#ad1457', '#d81b60'),
  },
  {
    id: 'PLOT-105-A',
    memberId: 'M-105',
    userId: 'U-05',
    ownerName: 'นายประเสริฐ พะเยา',
    ownerRole: 'สมาชิกผู้ผลิตเมล็ดพันธุ์',
    name: 'แปลงนาดอนชัย (แปลงผลิตเมล็ดพันธุ์หลัก)',
    color: '#e65100',
    strokeColor: '#bf360c',
    fillOpacity: 0.24,
    riceVariety: 'KDML105',
    startDate: '2026-06-14',
    points: [
      [18.2216, 100.2437],
      [18.2232, 100.2455],
      [18.2212, 100.2466],
      [18.2200, 100.2449],
    ],
    areaSqm: 15200,
    decimalRai: 9.5,
    rai: 9,
    ngan: 2,
    wah: 0,
    lockFrameOnManualSize: true,
    manualSizeNote: 'แปลงผลิตเมล็ดพันธุ์ข้าวขาวดอกมะลิ 105 ชั้นพันธุ์ขยาย',
    historyVisibility: 'PRIVATE_ALL',
    visibilityMode: 'PRIVATE',
    profilePhoto: createOwnerAvatarSvg('ปร', '#e65100', '#fb8c00'),
  },
];

export const INITIAL_ACTIVITY_LOGS: FarmingActivityLog[] = [
  {
    id: 'LOG-2026-01',
    plotId: 'PLOT-101-A',
    date: '2026-07-10',
    stage: 'ระยะเตรียมดินและเพาะกล้า',
    title: 'ตรวจวิเคราะห์ค่าความเป็นกรด-ด่างของดินและไถกลบตอซัง',
    note: 'ค่า pH ดินอยู่ที่ 6.2 เหมาะสมต่อการปักดำพันธุ์ขาวดอกมะลิ 105 ไม่ใช้การเผาตอซังตามเกณฑ์ GAP',
    done: true,
    isPublic: true,
    by: 'นายอานุก',
    likes: 5,
    likedBy: ['M-102', 'M-104'],
  },
  {
    id: 'LOG-2026-02',
    plotId: 'PLOT-101-A',
    date: '2026-08-18',
    stage: 'ระยะแตกกอ',
    title: 'บันทึกต้นทุนปุ๋ยอินทรีย์เคมีและสูตรน้ำหมักชีวภาพเฉพาะประจำแปลง',
    note: 'ต้นทุนปุ๋ยล็อตพิเศษ 4,850 บาท และสัดส่วนจุลินทรีย์สังเคราะห์แสง (ข้อมูลต้นทุนภายในเฉพาะเจ้าของแปลง)',
    done: true,
    isPublic: false,
    by: 'นายอานุก',
    likes: 1,
    likedBy: ['M-101'],
  },
  {
    id: 'LOG-2026-03',
    plotId: 'PLOT-101-A',
    date: '2026-09-25',
    stage: 'ระยะตั้งท้องและออกรวง',
    title: 'ตัดถอนพันธุ์ปนครั้งที่ 1 (Roguing) ก่อนระยะข้าวออกรวง',
    note: 'ตรวจพบข้าวแดงและพันธุ์ปนไม่เกินร้อยละ 0.05 ผ่านเกณฑ์มาตรฐานเมล็ดพันธุ์ข้าวชั้นพันธุ์ขยาย',
    done: true,
    isPublic: true,
    by: 'นายอานุก',
    likes: 8,
    likedBy: ['M-102', 'M-103', 'M-105'],
  },
  {
    id: 'LOG-2026-05',
    plotId: 'PLOT-101-A',
    date: '2026-10-30',
    stage: 'ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์',
    title: 'ระบายน้ำออกจากแปลงและตรวจสอบความชื้นเมล็ดพันธุ์ก่อนเก็บเกี่ยว',
    note: 'กำหนดการต้องดำเนินการก่อนเก็บเกี่ยว 10 วัน เพื่อให้รวงสุกสม่ำเสมอและรถเก็บเกี่ยวเข้าทำงานได้สะดวก',
    done: false,
    isPublic: true,
    by: 'นายอานุก',
    likes: 2,
    likedBy: ['M-101'],
  },
  {
    id: 'LOG-2026-04',
    plotId: 'PLOT-101-B',
    date: '2026-08-05',
    stage: 'ระยะปักดำ',
    title: 'ปักดำต้นกล้าพันธุ์ กข6 อายุกล้า 25 วัน ระยะห่าง 25x25 ซม.',
    note: 'ควบคุมระดับน้ำในแปลง 5 เซนติเมตร เพื่อลดการเจริญเติบโตของวัชพืชใบแคบ',
    done: true,
    isPublic: true,
    by: 'นายอานุก',
    likes: 4,
    likedBy: ['M-102'],
  },
  {
    id: 'LOG-2026-06',
    plotId: 'PLOT-101-B',
    date: '2026-09-10',
    stage: 'ระยะแตกกอ',
    title: 'ตรวจสอบระดับน้ำและใส่ปุ๋ยแต่งหน้าครั้งที่ 1',
    note: 'บันทึกข้อมูลภายในแปลงนาทุ่งล้อมใต้เพื่อควบคุมคุณภาพเมล็ดพันธุ์',
    done: false,
    isPublic: true,
    by: 'นายอานุก',
    likes: 1,
    likedBy: [],
  },
  {
    id: 'LOG-2026-07',
    plotId: 'PLOT-102-A',
    date: '2026-08-12',
    stage: 'ระยะแตกกอ',
    title: 'จัดการน้ำแบบเปียกสลับแห้งเพื่อลดต้นทุนการสูบน้ำ',
    note: 'ระดับน้ำลดลงตามเกณฑ์ ช่วยกระตุ้นการแตกกอและลดความเสี่ยงโรคกาบใบแห้ง',
    done: true,
    isPublic: true,
    by: 'นางสาวดวงใจ ทุ่งล้อม',
    likes: 6,
    likedBy: ['M-101', 'M-104'],
  },
  {
    id: 'LOG-2026-08',
    plotId: 'PLOT-102-A',
    date: '2026-09-28',
    stage: 'ระยะตั้งท้องและออกรวง',
    title: 'สำรวจแปลงป้องกันเพลี้ยกระโดดสีน้ำตาลและหนอนกอ',
    note: 'กำหนดตรวจซ้ำในสัปดาห์ถัดไปและบันทึกภาพถ่ายแปลงสาธิต',
    done: false,
    isPublic: true,
    by: 'นางสาวดวงใจ ทุ่งล้อม',
    likes: 2,
    likedBy: [],
  },
  {
    id: 'LOG-2026-09',
    plotId: 'PLOT-103-A',
    date: '2026-09-02',
    stage: 'ระยะตั้งท้องและออกรวง',
    title: 'ตรวจคัดพันธุ์ปนแปลงขยายพันธุ์ กข6 รอบที่ 2',
    note: 'เก็บตัวอย่างรวงข้าวตรวจสอบความสม่ำเสมอร่วมกับคณะกรรมการตรวจแปลง',
    done: true,
    isPublic: true,
    by: 'นายวัชรา เดชอุปการ',
    likes: 7,
    likedBy: ['M-101', 'M-104'],
  },
  {
    id: 'LOG-2026-10',
    plotId: 'PLOT-103-A',
    date: '2026-10-14',
    stage: 'ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์',
    title: 'เตรียมความพร้อมลานตากและกระสอบบรรจุเมล็ดพันธุ์',
    note: 'ทำความสะอาดเครื่องสีฝัดและรถเก็บเกี่ยวเพื่อป้องกันเมล็ดพันธุ์ปนเปื้อน',
    done: false,
    isPublic: true,
    by: 'นายวัชรา เดชอุปการ',
    likes: 3,
    likedBy: [],
  },
  {
    id: 'LOG-2026-11',
    plotId: 'PLOT-104-A',
    date: '2026-09-18',
    stage: 'ระยะตั้งท้องและออกรวง',
    title: 'ฉีดพ่นสารชีวภัณฑ์บิวเวอเรียและน้ำส้มควันไม้อินทรีย์',
    note: 'ปฏิบัติตามมาตรฐานเกษตรอินทรีย์แบบมีส่วนร่วม (PGS) ของกลุ่ม',
    done: true,
    isPublic: true,
    by: 'นายสมศักดิ์ รักนา',
    likes: 5,
    likedBy: ['M-102'],
  },
  {
    id: 'LOG-2026-12',
    plotId: 'PLOT-104-A',
    date: '2026-10-22',
    stage: 'ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์',
    title: 'สุ่มตรวจความชื้นและคุณภาพเมล็ดข้าวไรซ์เบอร์รี่ก่อนเก็บเกี่ยว',
    note: 'เป้าหมายความชื้นหลังตากลดความชื้นไม่เกินร้อยละ 14',
    done: false,
    isPublic: true,
    by: 'นายสมศักดิ์ รักนา',
    likes: 1,
    likedBy: [],
  },
  {
    id: 'LOG-2026-13',
    plotId: 'PLOT-105-A',
    date: '2026-07-20',
    stage: 'ระยะเตรียมดินและเพาะกล้า',
    title: 'บันทึกการแช่เมล็ดพันธุ์หลักและการควบคุมแปลงกล้า',
    note: 'แปลงนาดอนชัยตั้งค่าการเข้าถึงแบบส่วนตัวเฉพาะเจ้าของแปลงและแอดมิน',
    done: true,
    isPublic: true,
    by: 'นายประเสริฐ พะเยา',
    likes: 2,
    likedBy: ['M-105'],
  },
  {
    id: 'LOG-2026-14',
    plotId: 'PLOT-105-A',
    date: '2026-09-20',
    stage: 'ระยะตั้งท้องและออกรวง',
    title: 'บันทึกการตรวจวัดคุณภาพเมล็ดพันธุ์หลักประจำแปลงนาดอนชัย',
    note: 'รอประเมินผลผลิตต่อไร่หลังระยะสุกแก่',
    done: false,
    isPublic: true,
    by: 'นายประเสริฐ พะเยา',
    likes: 0,
    likedBy: [],
  },
];

export const INITIAL_ISSUE_REPORTS: IssueOrSystemFeedbackReport[] = [
  {
    id: 'ISS-2026-00',
    plotId: 'PLOT-102-A',
    plotName: 'แปลงนาหนองบัวหลวง (แปลงสาธิตลดต้นทุน)',
    plotRaiInfo: '6 ไร่ 0 งาน 0 ตร.ว.',
    plotCoords: '18.22885, 100.24226',
    ownerName: 'นางสาวดวงใจ ทุ่งล้อม',
    ownerMemberId: 'M-102',
    date: '2026-10-28',
    targetAudience: 'GROUP_ORG',
    targetLabel: 'แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง',
    issueType: 'ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน',
    severity: 'ปานกลาง (ต้องรีบดูแล / ปรับปรุงข้อมูล)',
    status: 'รอดำเนินการ',
    workflowStage: 'SUBMITTED',
    escalationMode: 'MANUAL',
    memberReviewed: false,
    memberReviewedBy: null,
    memberReviewedAt: null,
    memberReviewNote: '',
    escalatedToPresident: false,
    escalatedBy: null,
    escalatedAt: null,
    manualForwardConfirmed: false,
    updatedBy: null,
    updatedAt: null,
    detail: 'ขอรับต้นกล้าข้าว กข43 จำนวน 20 ถาด เพื่อซ่อมแซมพื้นที่นาบริเวณหัวแปลงที่ได้รับผลกระทบจากหอยเชอรี่',
    solution: 'รอสมาชิกกลุ่มตรวจสอบเบื้องต้นก่อนส่งต่อให้ประธานและรองประธานพิจารณาอนุมัติ',
    likes: 2,
    likedBy: ['M-101'],
  },
  {
    id: 'ISS-2026-01',
    plotId: 'PLOT-101-A',
    plotName: 'แปลงนาทุ่งล้อมเหนือ (ริมคลองชลประทาน)',
    plotRaiInfo: '12 ไร่ 3 งาน 0 ตร.ว.',
    plotCoords: '18.22656, 100.23846',
    ownerName: 'นายอานุก',
    ownerMemberId: 'M-101',
    date: '2026-09-12',
    targetAudience: 'GROUP_ORG',
    targetLabel: 'แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง',
    issueType: 'โรคและแมลงศัตรูข้าว (เพลี้ยกระโดดสีน้ำตาล)',
    severity: 'ปานกลาง (เฝ้าระวังระดับกลุ่ม)',
    status: 'กำลังตรวจสอบ',
    workflowStage: 'ESCALATED_TO_EXECUTIVES',
    escalationMode: 'AUTO',
    memberReviewed: true,
    memberReviewedBy: 'นายสมศักดิ์ รักนา',
    memberReviewedAt: '2026-09-12',
    memberReviewNote: 'ตรวจสอบพื้นที่พบเพลี้ยกระโดดสีน้ำตาลจริง ส่งต่ออัตโนมัติถึงประธานและรองประธาน',
    escalatedToPresident: true,
    escalatedBy: 'นายสมศักดิ์ รักนา',
    escalatedAt: '2026-09-12',
    manualForwardConfirmed: true,
    updatedBy: 'นายสมศักดิ์ รักนา',
    updatedAt: '2026-09-12',
    detail: 'พบการระบาดของเพลี้ยกระโดดสีน้ำตาลบริเวณขอบแปลงทิศตะวันออกติดคลองส่งน้ำ ประมาณ 5-8 ตัวต่อกอ',
    solution: 'เปิดทางระบายน้ำให้ดินเปียกสลับแห้ง และประสานคณะกรรมการกลุ่มใช้เชื้อราบิวเวอเรียฉีดพ่นพร้อมกัน',
    likes: 6,
    likedBy: ['M-102', 'M-103'],
  },
  {
    id: 'ISS-2026-02',
    plotId: 'PLOT-101-B',
    plotName: 'แปลงนาทุ่งล้อมใต้ (โซนดอนกลางทุ่ง)',
    plotRaiInfo: '8 ไร่ 2 งาน 0 ตร.ว.',
    plotCoords: '18.22316, 100.24026',
    ownerName: 'นายอานุก',
    ownerMemberId: 'M-101',
    date: '2026-09-19',
    targetAudience: 'SYSTEM_ADMIN',
    targetLabel: 'แจ้งแอดมินผู้ดูแลระบบสารสนเทศ / ข้อเสนอแนะการพัฒนาระบบ',
    issueType: 'ข้อเสนอแนะระบบแผนที่และข้อมูลขนาดแปลงนา',
    severity: 'ข้อเสนอแนะเพื่อพัฒนา',
    status: 'แก้ไขแล้ว',
    workflowStage: 'RESOLVED',
    escalationMode: 'MANUAL',
    memberReviewed: true,
    memberReviewedBy: 'นายสมศักดิ์ รักนา',
    memberReviewedAt: '2026-09-19',
    memberReviewNote: 'ผ่านการตรวจสอบข้อเสนอแนะจากสมาชิกกลุ่มแล้ว',
    escalatedToPresident: true,
    escalatedBy: 'นายสมศักดิ์ รักนา',
    escalatedAt: '2026-09-19',
    manualForwardConfirmed: true,
    updatedBy: 'แอดมินส่วนกลาง',
    updatedAt: '2026-09-20',
    detail: 'ต้องการให้ระบบล็อกกรอบหมุดแปลงนาไว้คงเดิมเมื่อเกษตรกรพิมพ์แก้ไขตัวเลขไร่-งานตามเอกสารโฉนดที่ดินจริง',
    solution: 'แอดมินปรับปรุงระบบแยกการคำนวณตัวเลขไร่-งาน-ตารางวา ออกจากพิกัดกรอบหมุดแผนที่เรียบร้อยแล้ว',
    likes: 9,
    likedBy: ['M-101', 'M-102'],
  },
];

export const INITIAL_RICE_VARIETIES: RiceVariety[] = [
  {
    code: 'RD43',
    nameTh: 'ข้าว กข43',
    description: 'ข้าวเจ้าไม่ไวต่อช่วงแสง ดัชนีน้ำตาลปานกลางค่อนข้างต่ำ อายุเก็บเกี่ยวสั้น',
    harvestDays: 100,
    isDefault: true,
    createdBy: 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
    createdAt: '2026-01-01',
  },
  {
    code: 'KDML105',
    nameTh: 'ข้าวขาวดอกมะลิ 105',
    description: 'ข้าวหอมมะลิคุณภาพสูง เมล็ดเรียวยาว หอมนุ่ม เป็นพันธุ์หลักของกลุ่ม',
    harvestDays: 120,
    isDefault: true,
    createdBy: 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
    createdAt: '2026-01-01',
  },
  {
    code: 'RD6',
    nameTh: 'ข้าวเหนียว กข6',
    description: 'ข้าวเหนียวไวต่อช่วงแสง กลิ่นหอม นุ่ม เหมาะสำหรับพื้นที่เพาะปลูกภาคเหนือ',
    harvestDays: 130,
    isDefault: true,
    createdBy: 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
    createdAt: '2026-01-01',
  },
  {
    code: 'RD79',
    nameTh: 'ข้าว กข79',
    description: 'ข้าวเจ้าพื้นนุ่มไม่ไวต่อช่วงแสง ผลผลิตสูง ต้านทานโรคไหม้และเพลี้ยกระโดดสีน้ำตาล',
    harvestDays: 115,
    isDefault: true,
    createdBy: 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
    createdAt: '2026-01-01',
  },
  {
    code: 'RICEBERRY',
    nameTh: 'ข้าวไรซ์เบอร์รี่',
    description: 'ข้าวเจ้าสีม่วงเข้มอุดมสารต้านอนุมูลอิสระ เหมาะสำหรับการผลิตเกษตรอินทรีย์ PGS',
    harvestDays: 125,
    isDefault: true,
    createdBy: 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
    createdAt: '2026-01-01',
  },
];

export const INITIAL_RICE_VARIETY_REQUESTS: RiceVarietyRequest[] = [
  {
    id: 'RVR-2026-01',
    code: 'RD85',
    nameTh: 'ข้าว กข85 (พื้นแข็งผลผลิตสูง)',
    description: 'พันธุ์ข้าวเจ้าไม่ไวต่อช่วงแสง ต้านทานเพลี้ยกระโดดสีน้ำตาลและโรคไหม้ เหมาะสำหรับปลูกขยายพันธุ์รอบนาปรัง',
    harvestDays: 120,
    requestedBy: 'นายสมศักดิ์ รักนา',
    requestedByMemberId: 'M-104',
    requestedByRole: 'MEMBER',
    requestedAt: '2026-10-25',
    presidentApproved: true,
    presidentApprovedBy: 'นายอานุก',
    presidentApprovedAt: '2026-10-26',
    vicePresidentApproved: false,
    vicePresidentApprovedBy: null,
    vicePresidentApprovedAt: null,
    adminPublished: false,
    publishedBy: null,
    publishedAt: null,
    status: 'PENDING_APPROVAL',
    rejectionReason: null,
  },
];

// =============================================================================
// RBAC Helpers (Aligned with Backend FastAPI & PROJECT.md)
// =============================================================================

export function getUnifiedRoleLabel(role: UserRole | string, fallback?: string): string {
  if (role === 'PRESIDENT' || role === 'VICE_PRESIDENT') {
    return 'ประธาน / รองประธาน';
  }
  return fallback || String(role);
}

export function canManagePlot(actor: ActorContextLike, plot: FarmPlot): boolean {
  if (!actor) return false;
  if (actor.role === 'PUBLIC') return false;
  if (actor.role === 'ADMIN') {
    return true;
  }
  const actorCode = actor.memberId ?? actor.memberCode ?? '';
  return Boolean(actorCode) && actorCode === plot.memberId;
}

export function canViewActivityLog(
  actor: ActorContextLike,
  plot: FarmPlot,
  log?: FarmingActivityLog
): boolean {
  const actorCode = actor.memberId ?? actor.memberCode ?? '';
  if (actor.role === 'ADMIN' || (Boolean(actorCode) && actorCode === plot.memberId)) {
    return true;
  }
  if (log && log.isPublic === false) {
    return false;
  }
  const mode = normalizeVisibilityMode(plot.historyVisibility ?? plot.visibilityMode);
  if (mode === 'PRIVATE') {
    return false;
  }
  if (mode === 'GROUP_ONLY') {
    const sharedList = (plot.sharedWith ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (sharedList.length === 0) return false;
    const actorBaseName = (actor.name ?? '').split(' (')[0].trim().toLowerCase();
    const candidates = [actorCode.trim().toLowerCase(), actorBaseName, (actor.name ?? '').trim().toLowerCase()].filter(Boolean);
    return candidates.some((c) => sharedList.includes(c));
  }
  return true;
}

export function canApproveServicePins(actor: ActorContextLike): boolean {
  return ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(actor.role);
}

export function canViewServicePin(actor: ActorContextLike, pin: VillageServicePin): boolean {
  if (pin.approvalStatus === 'REJECTED') return false;
  if (pin.approvalStatus === 'APPROVED') return true;
  if (canApproveServicePins(actor)) return true;
  if (actor.role === 'PUBLIC') return false;
  const actorCode = actor.memberId ?? actor.memberCode ?? '';
  const actorName = (actor.name ?? '').split(' (')[0].trim();
  return (
    (Boolean(actorCode) && Boolean(pin.createdByMemberId) && pin.createdByMemberId === actorCode) ||
    (Boolean(actorName) && pin.createdBy === actorName)
  );
}

export function canDeleteServicePin(actor: ActorContextLike, pin: VillageServicePin): boolean {
  if (canApproveServicePins(actor)) return true;
  if (actor.role === 'PUBLIC') return false;
  const actorCode = actor.memberId ?? actor.memberCode ?? '';
  return Boolean(actorCode) && Boolean(pin.createdByMemberId) && pin.createdByMemberId === actorCode;
}

export function canEditServicePin(actor: ActorContextLike, pin: VillageServicePin): boolean {
  if (actor.role === 'PUBLIC') return false;
  if (actor.role === 'PRESIDENT' || actor.role === 'VICE_PRESIDENT' || actor.role === 'ADMIN') {
    return true;
  }
  const actorCode = actor.memberId ?? actor.memberCode ?? '';
  const actorName = (actor.name ?? '').split(' (')[0].trim();
  return (
    (Boolean(actorCode) && Boolean(pin.createdByMemberId) && pin.createdByMemberId === actorCode) ||
    (Boolean(actorName) && pin.createdBy === actorName)
  );
}

export function canReviewIssueAsMember(actor: ActorContextLike): boolean {
  return ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role);
}

export function canEscalateIssue(
  actor: ActorContextLike,
  issue?: IssueOrSystemFeedbackReport
): boolean {
  const roleOk = ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role);
  if (!roleOk) return false;
  if (!issue) return true;
  return Boolean(issue.memberReviewed);
}

export function canUpdateIssueStatus(
  actor: ActorContextLike,
  issue?: IssueOrSystemFeedbackReport
): boolean {
  if (!issue) {
    return ['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role);
  }
  if (!issue.memberReviewed) return false;
  if (issue.escalationMode === 'NONE' && !issue.escalatedToPresident) {
    return ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role);
  }
  const roleOk = ['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(actor.role);
  if (!roleOk) return false;
  return Boolean(issue.escalatedToPresident);
}

export function canViewIssueReport(
  actor: ActorContextLike,
  issue: IssueOrSystemFeedbackReport
): boolean {
  if (!actor || actor.role === 'PUBLIC') return false;
  if (actor.role !== 'FARMER') return true;
  const actorCode = actor.memberId ?? actor.memberCode ?? '';
  const actorName = (actor.name ?? '').split(' (')[0].trim();
  if (actorCode && issue.ownerMemberId) {
    return issue.ownerMemberId === actorCode;
  }
  return Boolean(actorName) && issue.ownerName === actorName;
}

export function canViewMapIssueAlert(
  actor: ActorContextLike,
  issue: IssueOrSystemFeedbackReport,
  plot?: FarmPlot
): boolean {
  if (issue.status === 'แก้ไขแล้ว' || issue.workflowStage === 'RESOLVED') {
    return false;
  }
  if (actor.role === 'PUBLIC') return false;

  const scope: MapAlertVisibility = issue.mapAlertVisibility ?? 'MEMBERS';
  const isOwnerOrReporter =
    Boolean(actor.memberId && plot?.memberId && actor.memberId === plot.memberId) ||
    Boolean(actor.memberId && issue.ownerMemberId && actor.memberId === issue.ownerMemberId) ||
    Boolean(actor.userId && plot?.userId && actor.userId === plot.userId);

  if (scope === 'FARMER') {
    return isOwnerOrReporter;
  }
  if (scope === 'LEADERS') {
    return (
      actor.role === 'PRESIDENT' ||
      actor.role === 'VICE_PRESIDENT' ||
      actor.role === 'ADMIN'
    );
  }
  // MEMBERS (ค่าเริ่มต้น): สมาชิกกลุ่ม ประธาน รองประธาน แอดมิน และเจ้าของแปลง
  return (
    isOwnerOrReporter ||
    actor.role === 'MEMBER' ||
    actor.role === 'PRESIDENT' ||
    actor.role === 'VICE_PRESIDENT' ||
    actor.role === 'ADMIN'
  );
}

export function canSubmitRiceVarietyRequest(actor: ActorContextLike): boolean {
  return ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER', 'FARMER'].includes(actor.role);
}

export function canApproveRiceVarietyRequest(actor: ActorContextLike): boolean {
  return actor.role === 'PRESIDENT' || actor.role === 'VICE_PRESIDENT' || actor.role === 'ADMIN';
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

// =============================================================================
// Service Pin Metadata (R1 Circular Markers + Clean SVG Symbols)
// =============================================================================

export interface PinCategoryMetaItem {
  label: string;
  shortLabel: string;
  shortSymbol: string;
  svgPath: string;
  color: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

export const PIN_CATEGORY_META: Record<PinCategory, PinCategoryMetaItem> = {
  MILL: {
    label: 'โรงสีข้าวแต่ละแห่ง',
    shortLabel: 'โรงสี',
    shortSymbol: 'สี',
    svgPath:
      '<path d="M3 20h18M5 20V9l5 3V9l5 3V5h4v15"/><path d="M9 16h2M13 16h2"/>',
    color: '#047857',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-900',
    badgeBorder: 'border-emerald-200',
  },
  TRACTOR: {
    label: 'รถไถรับจ้าง',
    shortLabel: 'รถไถ',
    shortSymbol: 'ไถ',
    svgPath:
      '<circle cx="7" cy="16" r="3"/><circle cx="17" cy="17" r="2"/><path d="M10 16h5M5 13V8h6l3 4h4v3"/>',
    color: '#b45309',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-200',
  },
  SUCTION: {
    label: 'รถดูดข้าวเปลือก',
    shortLabel: 'รถดูด',
    shortSymbol: 'ดูด',
    svgPath:
      '<path d="M4 15h11l3-4h2v5h-2M6 15v2a2 2 0 0 0 4 0v-2M13 11V6l5-2"/>',
    color: '#4338ca',
    badgeBg: 'bg-indigo-50',
    badgeText: 'text-indigo-900',
    badgeBorder: 'border-indigo-200',
  },
  OTHER: {
    label: 'บริการชุมชนอื่นๆ',
    shortLabel: 'อื่นๆ',
    shortSymbol: 'อื่น',
    svgPath:
      '<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z"/>',
    color: '#be123c',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-900',
    badgeBorder: 'border-rose-200',
  },
};

export const INITIAL_SERVICE_PINS: VillageServicePin[] = [
  {
    id: 'pin-mill-01',
    category: 'MILL',
    categoryLabel: 'โรงสีข้าวแต่ละแห่ง',
    name: 'โรงสีข้าวสหกรณ์บ้านทุ่งล้อม ม.9',
    ownerName: 'คณะกรรมการกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9',
    phone: '081-234-5601',
    priceRate: 'รับซื้อ 12,000 บาท / ตัน (กข43)',
    description:
      'รับซื้อข้าวเปลือกและเมล็ดพันธุ์จากสมาชิกกลุ่ม ม.9 ราคายุติธรรม ชั่งตวงมาตรฐาน พร้อมลานตากและบริการคัดแยกพันธุ์',
    lat: 18.2296,
    lng: 100.2416,
    photoUrl: createServicePhotoSvg(
      '#065f46',
      '#059669',
      'โรงสีข้าว',
      'โรงสีข้าวสหกรณ์บ้านทุ่งล้อม ม.9',
      'รับซื้อ 12,000 บาท / ตัน (กข43)'
    ),
    approvalStatus: 'APPROVED',
    createdBy: 'นายสมศักดิ์ รักนา',
    createdByMemberId: 'M-104',
    approvedBy: 'นายอานุก',
    approvedAt: '2026-10-15',
    createdAt: '2026-10-15',
  },
  {
    id: 'pin-tractor-01',
    category: 'TRACTOR',
    categoryLabel: 'รถไถรับจ้าง',
    name: 'รถไถคูโบต้า 50 แรงม้า (พี่หนาน ม.9)',
    ownerName: 'นายสมชาย ใจดี',
    phone: '089-554-1122',
    priceRate: '500 บาท / ชั่วโมง',
    description:
      'บริการไถดะ ไถแปร ตีเทือก และปรับระดับหน้าดินในพื้นที่ใกล้เคียงบ้านทุ่งล้อม ม.9',
    lat: 18.2285,
    lng: 100.2429,
    photoUrl: createServicePhotoSvg(
      '#92400e',
      '#d97706',
      'รถไถรับจ้าง',
      'รถไถคูโบต้า 50 แรงม้า',
      'อัตราค่าบริการ 500 บาท / ชั่วโมง'
    ),
    approvalStatus: 'APPROVED',
    createdBy: 'แอดมินส่วนกลาง',
    createdByMemberId: 'M-000',
    approvedBy: 'แอดมินส่วนกลาง',
    approvedAt: '2026-10-18',
    createdAt: '2026-10-18',
  },
  {
    id: 'pin-suction-01',
    category: 'SUCTION',
    categoryLabel: 'รถดูดข้าวเปลือก',
    name: 'รถดูดข้าวและเป่าทำความสะอาด (ลุงคำ ม.9)',
    ownerName: 'นายคำมูล รักษ์นา',
    phone: '086-771-3344',
    priceRate: '600 บาท / ชั่วโมง',
    description:
      'บริการดูดข้าวเปลือกขึ้นรถบรรทุกหรือขึ้นยุ้งฉางในพื้นที่ใกล้เคียง รวดเร็ว สะอาด ลดเมล็ดข้าวแตกหัก',
    lat: 18.2277,
    lng: 100.2442,
    photoUrl: createServicePhotoSvg(
      '#312e81',
      '#4f46e5',
      'รถดูดข้าวเปลือก',
      'รถดูดข้าวเปลือก ลุงคำ ม.9',
      'อัตราค่าบริการ 600 บาท / ชั่วโมง'
    ),
    approvalStatus: 'APPROVED',
    createdBy: 'นายสมศักดิ์ รักนา',
    createdByMemberId: 'M-104',
    approvedBy: 'นายวัชรา เดชอุปการ',
    approvedAt: '2026-10-20',
    createdAt: '2026-10-20',
  },
  {
    id: 'pin-other-01',
    category: 'OTHER',
    categoryLabel: 'บริการชุมชนอื่นๆ',
    name: 'ศูนย์คัดแยกและอบลดความชื้นเมล็ดพันธุ์ชุมชน ม.9',
    ownerName: 'นางสาวดวงใจ ทุ่งล้อม',
    phone: '084-321-8899',
    priceRate: '350 บาท / ตัน',
    description:
      'จุดบริการเครื่องคัดแยกเมล็ดพันธุ์และเครื่องวัดความชื้นมาตรฐานชุมชนบ้านทุ่งล้อม ม.9',
    lat: 18.2261,
    lng: 100.2433,
    photoUrl: createServicePhotoSvg(
      '#881337',
      '#e11d48',
      'บริการชุมชน',
      'ศูนย์คัดแยกเมล็ดพันธุ์ ม.9',
      'อัตราค่าบริการ 350 บาท / ตัน'
    ),
    approvalStatus: 'PENDING',
    createdBy: 'นางสาวดวงใจ ทุ่งล้อม',
    createdByMemberId: 'M-102',
    approvedBy: null,
    approvedAt: null,
    createdAt: '2026-10-24',
  },
];

// =============================================================================
// API Header Helpers & Mappers
// =============================================================================

export function encodeActorHeaderValue(value: string): string {
  if (!value) return '';
  return encodeURIComponent(value);
}

export function parseGoogleMapsCoords(input: string): { lat: number; lng: number } | null {
  if (!input) return null;
  let decoded = input.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // keep raw string if malformed URI
  }
  const patterns = [
    /@(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/,
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /[?&](?:q|ll|query|destination|center)=(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/,
    /(-?\d{1,2}\.\d{2,})\s*,\s*(-?\d{1,3}\.\d{2,})/,
  ];
  for (const rx of patterns) {
    const m = decoded.match(rx);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
      }
    }
  }
  return null;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function buildActorHeaders(
  actor?: ActorContextLike | { role?: ActorRole; memberId?: string; memberCode?: string; name?: string }
): Record<string, string> {
  const memberCode = actor?.memberId ?? (actor as { memberCode?: string } | undefined)?.memberCode ?? '';
  const actorName = actor?.name ?? 'ผู้เยี่ยมชม';
  return {
    'X-Actor-Role': actor?.role ?? 'PUBLIC',
    'X-Actor-Member-Code': encodeActorHeaderValue(memberCode),
    'X-Actor-Name': encodeActorHeaderValue(actorName),
  };
}

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  syncedWithBackend: boolean;
  statusCode?: number;
  errorMessage?: string;
  isOfflineFallback?: boolean;
}

export function mapFarmPlotFromApi(raw: Record<string, unknown>): FarmPlot {
  const canonical = normalizeVisibilityMode(String(raw.history_visibility ?? raw.visibilityMode ?? 'PUBLIC'));
  return {
    id: String(raw.id ?? ''),
    memberId: String(raw.member_id ?? raw.memberId ?? ''),
    userId: String(raw.user_id ?? raw.userId ?? ''),
    ownerName: String(raw.owner_name ?? raw.ownerName ?? ''),
    ownerRole: String(raw.owner_role ?? raw.ownerRole ?? 'สมาชิกกลุ่ม'),
    name: String(raw.name ?? ''),
    color: String(raw.color ?? '#059669'),
    strokeColor: String(raw.stroke_color ?? raw.strokeColor ?? raw.color ?? '#059669'),
    fillOpacity: Number(raw.fill_opacity ?? raw.fillOpacity ?? 0.25),
    riceVariety: String(raw.rice_variety ?? raw.riceVariety ?? 'RD43'),
    startDate: String(raw.start_date ?? raw.startDate ?? ''),
    points: Array.isArray(raw.points) ? (raw.points as LatLngTuple[]) : [],
    areaSqm: Number(raw.area_sqm ?? raw.areaSqm ?? 0),
    decimalRai: Number(raw.decimal_rai ?? raw.decimalRai ?? 0),
    rai: Number(raw.rai ?? 0),
    ngan: Number(raw.ngan ?? 0),
    wah: Number(raw.wah ?? 0),
    lockFrameOnManualSize: Boolean(raw.lock_frame_on_manual_size ?? raw.lockFrameOnManualSize ?? false),
    manualSizeNote: String(raw.manual_size_note ?? raw.manualSizeNote ?? ''),
    historyVisibility: toLegacyVisibilityMode(canonical),
    visibilityMode: canonical,
    sharedWith: Array.isArray(raw.shared_with)
      ? (raw.shared_with as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean)
      : Array.isArray(raw.sharedWith)
      ? (raw.sharedWith as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean)
      : [],
    profilePhoto: String(raw.profile_photo ?? raw.profilePhoto ?? ''),
    archived: Boolean(raw.archived ?? false),
    liveStatus: ((raw.live_status ?? raw.liveStatus ?? 'IDLE') as PlotLiveStatus),
    liveStatusNote: String(raw.live_status_note ?? raw.liveStatusNote ?? ''),
    liveStatusUpdatedAt: (raw.live_status_updated_at ?? raw.liveStatusUpdatedAt ?? null) as string | null,
    liveSteps: Array.isArray(raw.live_steps)
      ? (raw.live_steps as WorkflowCustomStep[])
      : Array.isArray(raw.liveSteps)
      ? (raw.liveSteps as WorkflowCustomStep[])
      : [],
  };
}

export function mapActivityLogFromApi(raw: Record<string, unknown>): FarmingActivityLog {
  return {
    id: String(raw.id ?? ''),
    plotId: String(raw.plot_id ?? raw.plotId ?? ''),
    date: String(raw.date ?? ''),
    stage: String(raw.stage ?? ''),
    title: String(raw.title ?? ''),
    note: String(raw.note ?? ''),
    done: Boolean(raw.done ?? true),
    isPublic: Boolean(raw.is_public ?? raw.isPublic ?? true),
    by: String(raw.by ?? ''),
    photoUrl: raw.photo_url ? String(raw.photo_url) : undefined,
    likes: Number(raw.likes ?? 0),
    likedBy: Array.isArray(raw.liked_by) ? (raw.liked_by as string[]) : [],
  };
}

export function mapActivityLogShareRequestFromApi(raw: Record<string, unknown>): ActivityLogShareRequest {
  const rawMode = String(raw.share_mode ?? raw.shareMode ?? 'VIEW_ONLY').toUpperCase();
  const shareMode: ShareLogMode = rawMode === 'COPY_TO_USE' ? 'COPY_TO_USE' : 'VIEW_ONLY';
  const rawCopiedLog = raw.copied_log as Record<string, unknown> | undefined;
  return {
    id: String(raw.id ?? ''),
    logId: String(raw.log_id ?? raw.logId ?? ''),
    senderName: String(raw.sender_name ?? raw.senderName ?? ''),
    senderMemberId: String(raw.sender_member_id ?? raw.senderMemberId ?? ''),
    recipientName: String(raw.recipient_name ?? raw.recipientName ?? ''),
    recipientMemberId: String(raw.recipient_member_id ?? raw.recipientMemberId ?? ''),
    shareMode,
    copiedLogId: (raw.copied_log_id ?? raw.copiedLogId ?? null) as string | null,
    copiedLog: rawCopiedLog ? mapActivityLogFromApi(rawCopiedLog) : null,
    status: String(raw.status ?? 'PENDING') as ActivityLogShareRequest['status'],
    createdAt: String(raw.created_at ?? raw.createdAt ?? ''),
    respondedAt: (raw.responded_at ?? raw.respondedAt ?? null) as string | null,
    plotName: String(raw.plot_name ?? raw.plotName ?? ''),
    date: String(raw.date ?? ''),
    stage: String(raw.stage ?? ''),
    title: String(raw.title ?? raw.log_title ?? ''),
    note: String(raw.note ?? ''),
    done: Boolean(raw.done ?? false),
    photoUrl: raw.photo_url ? String(raw.photo_url) : undefined,
    by: String(raw.log_by ?? raw.by ?? ''),
  };
}

export function mapIssueReportFromApi(raw: Record<string, unknown>): IssueOrSystemFeedbackReport {
  const mapped: IssueOrSystemFeedbackReport = {
    id: String(raw.id ?? ''),
    plotId: String(raw.plot_id ?? raw.plotId ?? ''),
    plotName: String(raw.plot_name ?? raw.plotName ?? ''),
    plotRaiInfo: String(raw.plot_rai_info ?? raw.plotRaiInfo ?? ''),
    plotCoords: String(raw.plot_coords ?? raw.plotCoords ?? ''),
    photoUrl: raw.photo_url ? String(raw.photo_url) : undefined,
    ownerName: String(raw.owner_name ?? raw.ownerName ?? ''),
    ownerMemberId: String(raw.owner_member_id ?? raw.ownerMemberId ?? ''),
    date: String(raw.date ?? ''),
    targetAudience: (raw.target_audience ?? raw.targetAudience ?? 'GROUP_ORG') as IssueTargetAudience,
    targetLabel: String(raw.target_label ?? raw.targetLabel ?? ''),
    issueType: String(raw.issue_type ?? raw.issueType ?? ''),
    severity: String(raw.severity ?? 'ปานกลาง'),
    status: String(raw.status ?? 'รอดำเนินการ'),
    workflowStage: (raw.workflow_stage ?? raw.workflowStage) as IssueWorkflowStage | undefined,
    escalationMode: ((raw.escalation_mode ?? raw.escalationMode ?? 'MANUAL') as EscalationMode),
    memberReviewed: Boolean(raw.member_reviewed ?? raw.memberReviewed ?? false),
    memberReviewedBy: (raw.member_reviewed_by ?? raw.memberReviewedBy ?? null) as string | null,
    memberReviewedAt: (raw.member_reviewed_at ?? raw.memberReviewedAt ?? null) as string | null,
    memberReviewNote: String(raw.member_review_note ?? raw.memberReviewNote ?? ''),
    escalatedToPresident: Boolean(raw.escalated_to_president ?? raw.escalatedToPresident ?? false),
    escalatedBy: (raw.escalated_by ?? raw.escalatedBy ?? null) as string | null,
    escalatedAt: (raw.escalated_at ?? raw.escalatedAt ?? null) as string | null,
    manualForwardConfirmed: Boolean(
      raw.manual_forward_confirmed ?? raw.manualForwardConfirmed ?? false
    ),
    updatedBy: (raw.updated_by ?? raw.updatedBy ?? null) as string | null,
    updatedAt: (raw.updated_at ?? raw.updatedAt ?? null) as string | null,
    detail: String(raw.detail ?? ''),
    solution: String(raw.solution ?? ''),
    likes: Number(raw.likes ?? 0),
    likedBy: Array.isArray(raw.liked_by) ? (raw.liked_by as string[]) : [],
    replies: Array.isArray(raw.replies) ? (raw.replies as IssueReplyComment[]) : [],
    customSteps: Array.isArray(raw.custom_steps)
      ? (raw.custom_steps as WorkflowCustomStep[])
      : Array.isArray(raw.customSteps)
      ? (raw.customSteps as WorkflowCustomStep[])
      : [],
  };
  mapped.workflowStage = normalizeIssueWorkflowStage(mapped);
  return mapped;
}

export function mapServicePinFromApi(raw: Record<string, unknown>): VillageServicePin {
  return {
    id: String(raw.id ?? ''),
    category: (raw.category ?? 'OTHER') as PinCategory,
    categoryLabel: String(raw.category_label ?? raw.categoryLabel ?? 'บริการชุมชนอื่นๆ'),
    name: String(raw.name ?? ''),
    ownerName: String(raw.owner_name ?? raw.ownerName ?? ''),
    phone: String(raw.phone ?? ''),
    priceRate: String(raw.price_rate ?? raw.priceRate ?? ''),
    description: String(raw.description ?? ''),
    lat: Number(raw.lat ?? 18.226),
    lng: Number(raw.lng ?? 100.241),
    photoUrl: raw.photo_url ? String(raw.photo_url) : undefined,
    approvalStatus: (raw.approval_status ?? raw.approvalStatus ?? 'PENDING') as PinApprovalStatus,
    createdBy: String(raw.created_by ?? raw.createdBy ?? ''),
    createdByMemberId: String(raw.created_by_member_id ?? raw.createdByMemberId ?? ''),
    approvedBy: (raw.approved_by ?? raw.approvedBy ?? null) as string | null,
    approvedAt: (raw.approved_at ?? raw.approvedAt ?? null) as string | null,
    createdAt: String(raw.created_at ?? raw.createdAt ?? ''),
  };
}

export function mapRiceVarietyFromApi(raw: Record<string, unknown>): RiceVariety {
  return {
    code: String(raw.code ?? ''),
    nameTh: String(raw.name_th ?? raw.nameTh ?? ''),
    description: String(raw.description ?? ''),
    harvestDays: raw.harvest_days !== undefined && raw.harvest_days !== null ? Number(raw.harvest_days) : null,
    isDefault: Boolean(raw.is_default ?? raw.isDefault ?? false),
    createdBy: String(raw.created_by ?? raw.createdBy ?? ''),
    createdAt: String(raw.created_at ?? raw.createdAt ?? ''),
  };
}

export function mapRiceVarietyRequestFromApi(raw: Record<string, unknown>): RiceVarietyRequest {
  return {
    id: String(raw.id ?? ''),
    code: String(raw.code ?? ''),
    nameTh: String(raw.name_th ?? raw.nameTh ?? ''),
    description: String(raw.description ?? ''),
    harvestDays: raw.harvest_days !== undefined && raw.harvest_days !== null ? Number(raw.harvest_days) : null,
    requestedBy: String(raw.requested_by ?? raw.requestedBy ?? ''),
    requestedByMemberId: String(raw.requested_by_member_id ?? raw.requestedByMemberId ?? ''),
    requestedByRole: String(raw.requested_by_role ?? raw.requestedByRole ?? ''),
    requestedAt: String(raw.requested_at ?? raw.requestedAt ?? ''),
    presidentApproved: Boolean(raw.president_approved ?? raw.presidentApproved ?? false),
    presidentApprovedBy: (raw.president_approved_by ?? raw.presidentApprovedBy ?? null) as string | null,
    presidentApprovedAt: (raw.president_approved_at ?? raw.presidentApprovedAt ?? null) as string | null,
    vicePresidentApproved: Boolean(
      raw.vice_president_approved ?? raw.vicePresidentApproved ?? false
    ),
    vicePresidentApprovedBy: (raw.vice_president_approved_by ?? raw.vicePresidentApprovedBy ?? null) as
      | string
      | null,
    vicePresidentApprovedAt: (raw.vice_president_approved_at ?? raw.vicePresidentApprovedAt ?? null) as
      | string
      | null,
    adminPublished: Boolean(raw.admin_published ?? raw.adminPublished ?? false),
    publishedBy: (raw.published_by ?? raw.publishedBy ?? null) as string | null,
    publishedAt: (raw.published_at ?? raw.publishedAt ?? null) as string | null,
    status: (raw.status ?? 'PENDING_APPROVAL') as RiceVarietyRequestStatus,
    rejectionReason: (raw.rejection_reason ?? raw.rejectionReason ?? null) as string | null,
  };
}

// =============================================================================
// FastAPI Hybrid Client
// =============================================================================

const envApiBase =
  typeof process !== 'undefined' && process.env ? process.env.NEXT_PUBLIC_API_BASE_URL : undefined;

export const API_BASE_URL =
  typeof window !== 'undefined' ? envApiBase ?? '' : envApiBase ?? 'http://localhost:8000';

export class ThungLomApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl?: string) {
    if (baseUrl !== undefined) {
      this.baseUrl = baseUrl;
    } else if (typeof window !== 'undefined') {
      this.baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';
    } else {
      this.baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8000';
    }
  }

  private async parseErrorDetail(res: Response): Promise<string> {
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (typeof body.detail === 'string') {
        return body.detail;
      }
      if (Array.isArray(body.detail)) {
        const first = body.detail[0] as { msg?: string } | undefined;
        if (first?.msg) return first.msg;
      }
    } catch {
      // ignore invalid JSON error payload
    }
    return `HTTP ${res.status}`;
  }

  private async requestJson<T>(
    path: string,
    init?: RequestInit
  ): Promise<ApiResult<T>> {
    try {
      const res = await fetch(`${this.baseUrl}${path}`, init);
      if (!res.ok) {
        const errorMessage = await this.parseErrorDetail(res);
        return {
          ok: false,
          syncedWithBackend: true,
          statusCode: res.status,
          errorMessage,
          isOfflineFallback: false,
        };
      }
      const data = (await res.json()) as T;
      return {
        ok: true,
        data,
        syncedWithBackend: true,
        statusCode: res.status,
        isOfflineFallback: false,
      };
    } catch {
      return {
        ok: false,
        syncedWithBackend: false,
        isOfflineFallback: true,
      };
    }
  }

  // --- Hydration GETs ---

  async listFarmPlots(memberId?: string, options?: { includeArchived?: boolean; actor?: ActorContextLike }): Promise<ApiResult<FarmPlot[]>> {
    const query = new URLSearchParams();
    if (memberId) query.set('member_id', memberId);
    if (options?.includeArchived) query.set('include_archived', 'true');
    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await this.requestJson<Record<string, unknown>[]>(`/api/v1/plots${qs}`, {
      headers: buildActorHeaders(options?.actor),
    });
    if (!res.ok || !res.data) {
      return { ...res, data: undefined };
    }
    return {
      ...res,
      data: res.data.map(mapFarmPlotFromApi),
    };
  }

  async archiveFarmPlot(plotId: string, archived: boolean, actor: ActorContextLike): Promise<ApiResult<FarmPlot>> {
    const res = await this.requestJson<Record<string, unknown>>(`/api/v1/plots/${encodeURIComponent(plotId)}/archive`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({ archived }),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapFarmPlotFromApi(res.data) };
  }

  async createLogShareRequest(
    logId: string,
    recipientIdentifier: string,
    actor: ActorContextLike,
    shareMode: ShareLogMode = 'VIEW_ONLY'
  ): Promise<ApiResult<ActivityLogShareRequest>> {
    const res = await this.requestJson<Record<string, unknown>>(`/api/v1/logs/${encodeURIComponent(logId)}/share-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({ recipient_identifier: recipientIdentifier, share_mode: shareMode }),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapActivityLogShareRequestFromApi(res.data) };
  }

  async listIncomingLogShareRequests(actor: ActorContextLike): Promise<ApiResult<ActivityLogShareRequest[]>> {
    const res = await this.requestJson<Record<string, unknown>[]>('/api/v1/log-share-requests/inbox', {
      headers: buildActorHeaders(actor),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: res.data.map(mapActivityLogShareRequestFromApi) };
  }

  async respondToLogShareRequest(
    requestId: string,
    decision: 'ACCEPTED' | 'REJECTED',
    actor: ActorContextLike,
    targetPlotId?: string
  ): Promise<ApiResult<ActivityLogShareRequest>> {
    const res = await this.requestJson<Record<string, unknown>>(`/api/v1/log-share-requests/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({ decision, ...(targetPlotId ? { target_plot_id: targetPlotId } : {}) }),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapActivityLogShareRequestFromApi(res.data) };
  }

  async listActivityLogs(
    actor?: ActorContextLike,
    params?: { plotId?: string; memberId?: string }
  ): Promise<ApiResult<FarmingActivityLog[]>> {
    const query = new URLSearchParams();
    if (params?.plotId) query.set('plot_id', params.plotId);
    if (params?.memberId) query.set('member_id', params.memberId);
    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await this.requestJson<Record<string, unknown>[]>(`/api/v1/logs${qs}`, {
      headers: buildActorHeaders(actor),
    });
    if (!res.ok || !res.data) {
      return { ...res, data: undefined };
    }
    return {
      ...res,
      data: res.data.map(mapActivityLogFromApi),
    };
  }

  async listIssues(targetAudience?: IssueTargetAudience | 'ALL'): Promise<ApiResult<IssueOrSystemFeedbackReport[]>> {
    const qs =
      targetAudience && targetAudience !== 'ALL'
        ? `?target_audience=${encodeURIComponent(targetAudience)}`
        : '';
    const res = await this.requestJson<Record<string, unknown>[]>(`/api/v1/issues${qs}`);
    if (!res.ok || !res.data) {
      return { ...res, data: undefined };
    }
    return {
      ...res,
      data: res.data.map(mapIssueReportFromApi),
    };
  }

  async listServicePins(filters?: {
    category?: PinCategory | 'ALL';
    approvalStatus?: PinApprovalStatus | 'ALL';
  }): Promise<ApiResult<VillageServicePin[]>> {
    const query = new URLSearchParams();
    if (filters?.category && filters.category !== 'ALL') query.set('category', filters.category);
    if (filters?.approvalStatus && filters.approvalStatus !== 'ALL') {
      query.set('approval_status', filters.approvalStatus);
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await this.requestJson<Record<string, unknown>[]>(`/api/v1/pins${qs}`);
    if (!res.ok || !res.data) {
      return { ...res, data: undefined };
    }
    return {
      ...res,
      data: res.data.map(mapServicePinFromApi),
    };
  }

  async listRiceVarieties(): Promise<ApiResult<RiceVariety[]>> {
    const res = await this.requestJson<Record<string, unknown>[]>('/api/v1/rice-varieties');
    if (!res.ok || !res.data) {
      return { ...res, data: undefined };
    }
    return {
      ...res,
      data: res.data.map(mapRiceVarietyFromApi),
    };
  }

  async listRiceVarietyRequests(): Promise<ApiResult<RiceVarietyRequest[]>> {
    const res = await this.requestJson<Record<string, unknown>[]>('/api/v1/rice-variety-requests');
    if (!res.ok || !res.data) {
      return { ...res, data: undefined };
    }
    return {
      ...res,
      data: res.data.map(mapRiceVarietyRequestFromApi),
    };
  }

  async resolveGoogleMapsUrl(
    url: string
  ): Promise<ApiResult<{ ok: boolean; lat?: number | null; lng?: number | null; message?: string }>> {
    return this.requestJson<{ ok: boolean; lat?: number | null; lng?: number | null; message?: string }>(
      '/api/v1/utils/resolve-google-maps',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      }
    );
  }

  // --- Farm Plots Mutations ---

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
      historyVisibility?: AnyHistoryVisibilityMode;
    },
    actor?: ActorContextLike
  ): Promise<{ data: FarmPlot; syncedWithBackend: boolean; statusCode?: number; errorMessage?: string }> {
    const canonicalVis = normalizeVisibilityMode(payload.historyVisibility ?? 'PUBLIC');
    const fallbackPlot: FarmPlot = {
      id: `PLOT-${payload.memberId}-${Date.now().toString().slice(-4)}`,
      memberId: payload.memberId,
      ownerName: payload.ownerName,
      ownerRole: payload.ownerRole ?? 'สมาชิกผู้ผลิตเมล็ดพันธุ์',
      name: payload.name,
      color: payload.color ?? '#1b5e20',
      riceVariety: payload.riceVariety ?? 'KDML105',
      points: payload.points,
      rai: payload.rai ?? 5,
      ngan: payload.ngan ?? 0,
      wah: payload.wah ?? 0,
      decimalRai: payload.decimalRai ?? 5,
      areaSqm: payload.areaSqm ?? 8000,
      lockFrameOnManualSize: payload.lockFrameOnManualSize ?? true,
      manualSizeNote: payload.manualSizeNote ?? '',
      historyVisibility: toLegacyVisibilityMode(canonicalVis),
      visibilityMode: canonicalVis,
    };

    const effectiveActor: ActorContextLike = actor ?? {
      role: 'MEMBER',
      memberId: payload.memberId,
      name: payload.ownerName,
    };

    const res = await this.requestJson<Record<string, unknown>>('/api/v1/plots', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(effectiveActor),
      },
      body: JSON.stringify({
        name: payload.name,
        member_id: payload.memberId,
        owner_name: payload.ownerName,
        owner_role: payload.ownerRole ?? 'สมาชิกผู้ผลิตเมล็ดพันธุ์',
        rice_variety: payload.riceVariety ?? 'KDML105',
        color: payload.color ?? '#1b5e20',
        rai: fallbackPlot.rai,
        ngan: fallbackPlot.ngan,
        wah: fallbackPlot.wah,
        decimal_rai: fallbackPlot.decimalRai,
        area_sqm: fallbackPlot.areaSqm,
        points: payload.points,
        lock_frame_on_manual_size: fallbackPlot.lockFrameOnManualSize,
        manual_size_note: fallbackPlot.manualSizeNote,
        history_visibility: canonicalVis,
      }),
    });

    if (res.ok && res.data) {
      return {
        data: { ...fallbackPlot, ...mapFarmPlotFromApi(res.data) },
        syncedWithBackend: true,
        statusCode: res.statusCode,
      };
    }
    return {
      data: fallbackPlot,
      syncedWithBackend: false,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async updateFarmPlot(
    plotId: string,
    patch: {
      name?: string;
      color?: string;
      strokeColor?: string;
      riceVariety?: string;
      points?: LatLngTuple[];
      rai?: number;
      ngan?: number;
      wah?: number;
      decimalRai?: number;
      areaSqm?: number;
      lockFrameOnManualSize?: boolean;
      manualSizeNote?: string;
      historyVisibility?: AnyHistoryVisibilityMode;
    },
    actor: ActorContextLike
  ): Promise<ApiResult<FarmPlot>> {
    const body: Record<string, unknown> = {};
    if (patch.name !== undefined) body.name = patch.name;
    if (patch.color !== undefined) body.color = patch.color;
    if (patch.strokeColor !== undefined) body.stroke_color = patch.strokeColor;
    if (patch.riceVariety !== undefined) body.rice_variety = patch.riceVariety;
    if (patch.points !== undefined) body.points = patch.points;
    if (patch.rai !== undefined) body.rai = patch.rai;
    if (patch.ngan !== undefined) body.ngan = patch.ngan;
    if (patch.wah !== undefined) body.wah = patch.wah;
    if (patch.decimalRai !== undefined) body.decimal_rai = patch.decimalRai;
    if (patch.areaSqm !== undefined) body.area_sqm = patch.areaSqm;
    if (patch.lockFrameOnManualSize !== undefined) {
      body.lock_frame_on_manual_size = patch.lockFrameOnManualSize;
    }
    if (patch.manualSizeNote !== undefined) body.manual_size_note = patch.manualSizeNote;
    if (patch.historyVisibility !== undefined) {
      body.history_visibility = normalizeVisibilityMode(patch.historyVisibility);
    }

    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/plots/${encodeURIComponent(plotId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify(body),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapFarmPlotFromApi(res.data) };
  }

  async updatePlotPrivacy(
    plotId: string,
    historyVisibility: AnyHistoryVisibilityMode,
    actor: { role: ActorRole; memberCode?: string; memberId?: string; name?: string },
    sharedWith?: string[]
  ): Promise<{
    historyVisibility: AnyHistoryVisibilityMode;
    visibilityMode: CanonicalVisibilityMode;
    sharedWith?: string[];
    syncedWithBackend: boolean;
    statusCode?: number;
    errorMessage?: string;
  }> {
    const canonical = normalizeVisibilityMode(historyVisibility);
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/plots/${encodeURIComponent(plotId)}/privacy`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({
          history_visibility: canonical,
          ...(sharedWith !== undefined ? { shared_with: sharedWith } : {}),
        }),
      }
    );
    return {
      historyVisibility: toLegacyVisibilityMode(canonical),
      visibilityMode: canonical,
      sharedWith,
      syncedWithBackend: res.ok,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async updateManualPlotSizeKeepFrame(
    plotId: string,
    payload: { rai: number; ngan: number; wah: number; lockFrame: boolean; note?: string },
    actor: { role: ActorRole; memberCode?: string; memberId?: string; name?: string }
  ): Promise<{
    rai: number;
    ngan: number;
    wah: number;
    decimalRai: number;
    areaSqm: number;
    lockFrameOnManualSize: boolean;
    manualSizeNote: string;
    syncedWithBackend: boolean;
    statusCode?: number;
    errorMessage?: string;
  }> {
    const safeRai = Math.max(0, Math.floor(Number(payload.rai) || 0));
    const safeNgan = Math.max(0, Math.min(3, Math.floor(Number(payload.ngan) || 0)));
    const safeWah = Math.max(0, Math.min(99, Math.floor(Number(payload.wah) || 0)));
    const totalSqm = safeRai * 1600 + safeNgan * 400 + safeWah * 4;
    const decimalRai = Number((totalSqm / 1600).toFixed(2));

    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/plots/${encodeURIComponent(plotId)}/manual-size`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({
          rai: safeRai,
          ngan: safeNgan,
          wah: safeWah,
          lock_frame_on_manual_size: payload.lockFrame,
          manual_size_note: payload.note ?? '',
        }),
      }
    );
    return {
      rai: safeRai,
      ngan: safeNgan,
      wah: safeWah,
      decimalRai,
      areaSqm: totalSqm,
      lockFrameOnManualSize: payload.lockFrame,
      manualSizeNote: payload.note ?? '',
      syncedWithBackend: res.ok,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async listPlotEditHistory(plotId: string): Promise<PlotEditHistoryEntry[]> {
    const res = await this.requestJson<Array<Record<string, unknown>>>(
      `/api/v1/plots/${encodeURIComponent(plotId)}/history`
    );
    if (!res.ok || !Array.isArray(res.data)) return [];
    return res.data.map((row) => {
      const snap = (row.snapshot as Record<string, unknown>) ?? {};
      const points = Array.isArray(snap.points)
        ? (snap.points as unknown[])
            .filter((pt): pt is [number, number] => Array.isArray(pt) && pt.length >= 2)
            .map(([lat, lng]) => [Number(lat), Number(lng)] as LatLngTuple)
        : undefined;
      return {
        historyId: String(row.history_id ?? ''),
        plotId: String(row.plot_id ?? plotId),
        snapshot: {
          name: snap.name !== undefined ? String(snap.name) : undefined,
          riceVariety: snap.rice_variety !== undefined ? String(snap.rice_variety) : undefined,
          color: snap.color !== undefined ? String(snap.color) : undefined,
          strokeColor: snap.stroke_color !== undefined ? String(snap.stroke_color) : undefined,
          fillOpacity: snap.fill_opacity !== undefined ? Number(snap.fill_opacity) : undefined,
          points,
          rai: snap.rai !== undefined ? Number(snap.rai) : undefined,
          ngan: snap.ngan !== undefined ? Number(snap.ngan) : undefined,
          wah: snap.wah !== undefined ? Number(snap.wah) : undefined,
          decimalRai: snap.decimal_rai !== undefined ? Number(snap.decimal_rai) : undefined,
          areaSqm: snap.area_sqm !== undefined ? Number(snap.area_sqm) : undefined,
          lockFrameOnManualSize:
            snap.lock_frame_on_manual_size !== undefined
              ? Boolean(snap.lock_frame_on_manual_size)
              : undefined,
          manualSizeNote:
            snap.manual_size_note !== undefined ? String(snap.manual_size_note) : undefined,
        },
        editedBy: String(row.edited_by ?? 'ระบบ'),
        editedByRole: String(row.edited_by_role ?? ''),
        changeSummary: String(row.change_summary ?? ''),
        createdAt: String(row.created_at ?? ''),
      };
    });
  }

  async rollbackFarmPlot(
    plotId: string,
    historyId: string,
    actor: ActorContextLike
  ): Promise<ApiResult<FarmPlot>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/plots/${encodeURIComponent(plotId)}/rollback/${encodeURIComponent(historyId)}`,
      {
        method: 'POST',
        headers: {
          ...buildActorHeaders(actor),
        },
      }
    );
    if (!res.ok || !res.data) {
      return { ok: false, syncedWithBackend: false, statusCode: res.statusCode, errorMessage: res.errorMessage };
    }
    return { ...res, data: mapFarmPlotFromApi(res.data) };
  }

  // --- Activity Logs Mutations (R4) ---

  async createActivityLog(
    payload: {
      plotId: string;
      date: string;
      stage: string;
      title: string;
      note?: string;
      done?: boolean;
      isPublic?: boolean;
      photoUrl?: string;
    },
    actor: ActorContextLike
  ): Promise<ApiResult<FarmingActivityLog>> {
    const res = await this.requestJson<Record<string, unknown>>('/api/v1/logs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(actor),
      },
      body: JSON.stringify({
        plot_id: payload.plotId,
        date: payload.date,
        stage: payload.stage,
        title: payload.title,
        note: payload.note ?? '',
        done: payload.done ?? true,
        is_public: payload.isPublic ?? true,
        photo_url: payload.photoUrl ?? '',
      }),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapActivityLogFromApi(res.data) };
  }

  async updateActivityLog(
    logId: string,
    patch: {
      done?: boolean;
      title?: string;
      note?: string;
      stage?: string;
      date?: string;
      isPublic?: boolean;
      photoUrl?: string;
    },
    actor: ActorContextLike
  ): Promise<ApiResult<FarmingActivityLog>> {
    const body: Record<string, unknown> = {};
    if (patch.done !== undefined) body.done = patch.done;
    if (patch.title !== undefined) body.title = patch.title;
    if (patch.note !== undefined) body.note = patch.note;
    if (patch.stage !== undefined) body.stage = patch.stage;
    if (patch.date !== undefined) body.date = patch.date;
    if (patch.isPublic !== undefined) body.is_public = patch.isPublic;
    if (patch.photoUrl !== undefined) body.photo_url = patch.photoUrl;

    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/logs/${encodeURIComponent(logId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify(body),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapActivityLogFromApi(res.data) };
  }

  async toggleLogVisibility(
    logId: string,
    isPublic: boolean,
    actor: { role: ActorRole; memberCode?: string; memberId?: string; name?: string }
  ): Promise<{ isPublic: boolean; syncedWithBackend: boolean; statusCode?: number; errorMessage?: string }> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/logs/${encodeURIComponent(logId)}/visibility`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({
          is_public: isPublic,
        }),
      }
    );
    return {
      isPublic,
      syncedWithBackend: res.ok,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async deleteActivityLog(
    logId: string,
    actor: ActorContextLike
  ): Promise<ApiResult<{ deleted: boolean; log_id: string; plot_id: string }>> {
    return this.requestJson<{ deleted: boolean; log_id: string; plot_id: string }>(
      `/api/v1/logs/${encodeURIComponent(logId)}`,
      {
        method: 'DELETE',
        headers: buildActorHeaders(actor),
      }
    );
  }

  // --- Issues Mutations (R2) ---

  async submitIssueOrSystemFeedback(
    report: Omit<
      IssueOrSystemFeedbackReport,
      'id' | 'date' | 'status' | 'likes' | 'likedBy' | 'targetLabel'
    >,
    actorOrName: ActorContextLike | string
  ): Promise<{
    data: IssueOrSystemFeedbackReport;
    syncedWithBackend: boolean;
    statusCode?: number;
    errorMessage?: string;
  }> {
    const actor: ActorContextLike =
      typeof actorOrName === 'string'
        ? { role: 'FARMER', memberId: report.ownerMemberId ?? '', name: actorOrName }
        : actorOrName;

    const targetLabel =
      report.targetAudience === 'SYSTEM_ADMIN'
        ? 'แจ้งแอดมินผู้ดูแลระบบสารสนเทศ / ข้อเสนอแนะการพัฒนาระบบ'
        : 'แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง';

    const fallbackReport: IssueOrSystemFeedbackReport = {
      ...report,
      id: `ISS-${Date.now().toString().slice(-5)}`,
      date: new Date().toISOString().slice(0, 10),
      targetLabel,
      status: 'รอดำเนินการ',
      workflowStage: 'SUBMITTED',
      escalationMode: report.escalationMode ?? 'MANUAL',
      memberReviewed: false,
      memberReviewedBy: null,
      memberReviewedAt: null,
      memberReviewNote: '',
      escalatedToPresident: false,
      escalatedBy: null,
      escalatedAt: null,
      manualForwardConfirmed: false,
      likes: 0,
      likedBy: [],
    };

    const res = await this.requestJson<Record<string, unknown>>('/api/v1/issues', {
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
    if (res.ok && res.data) {
      return {
        data: mapIssueReportFromApi(res.data),
        syncedWithBackend: true,
        statusCode: res.statusCode,
      };
    }
    return {
      data: fallbackReport,
      syncedWithBackend: false,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async memberReviewIssue(
    issueId: string,
    payload: { escalationMode?: EscalationMode; note?: string },
    actor: ActorContextLike
  ): Promise<ApiResult<IssueOrSystemFeedbackReport>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/issues/${encodeURIComponent(issueId)}/member-review`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({
          escalation_mode: payload.escalationMode,
          note: payload.note ?? '',
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapIssueReportFromApi(res.data) };
  }

  async escalateIssueToPresident(
    issueId: string,
    payload: { forwardToExecutives?: boolean; escalationMode?: EscalationMode },
    actor: ActorContextLike
  ): Promise<ApiResult<IssueOrSystemFeedbackReport>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/issues/${encodeURIComponent(issueId)}/escalate`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({
          forward_to_executives: payload.forwardToExecutives ?? true,
          escalation_mode: payload.escalationMode,
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapIssueReportFromApi(res.data) };
  }

  async updateIssueStatus(
    issueId: string,
    payload: { status: IssueStatus; solution?: string; workflowStage?: IssueWorkflowStage },
    actor: ActorContextLike
  ): Promise<ApiResult<IssueOrSystemFeedbackReport>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/issues/${encodeURIComponent(issueId)}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({
          status: payload.status,
          solution: payload.solution,
          workflow_stage: payload.workflowStage,
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapIssueReportFromApi(res.data) };
  }

  // --- Service Pins Mutations (R1) ---

  async createServicePin(
    payload: Omit<
      VillageServicePin,
      'id' | 'categoryLabel' | 'approvalStatus' | 'createdBy' | 'approvedBy' | 'createdAt'
    >,
    actor: ActorSession
  ): Promise<{
    data: VillageServicePin;
    syncedWithBackend: boolean;
    statusCode?: number;
    errorMessage?: string;
  }> {
    // R1: หมุดที่ปักใหม่ทุกบทบาทเริ่มต้นที่ PENDING ("รอตรวจสอบ") เสมอ
    const fallbackPin: VillageServicePin = {
      ...payload,
      id: `pin-${Date.now().toString().slice(-6)}`,
      categoryLabel: PIN_CATEGORY_META[payload.category]?.label ?? 'บริการชุมชนอื่นๆ',
      approvalStatus: 'PENDING',
      createdBy: actor.name.split(' (')[0],
      createdByMemberId: actor.memberId,
      approvedBy: null,
      approvedAt: null,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const res = await this.requestJson<Record<string, unknown>>('/api/v1/pins', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(actor),
      },
      body: JSON.stringify({
        category: payload.category,
        name: payload.name,
        owner_name: payload.ownerName,
        phone: payload.phone,
        price_rate: payload.priceRate,
        description: payload.description,
        lat: payload.lat,
        lng: payload.lng,
        photo_url: payload.photoUrl ?? '',
      }),
    });

    if (res.ok && res.data) {
      return {
        data: { ...fallbackPin, ...mapServicePinFromApi(res.data) },
        syncedWithBackend: true,
        statusCode: res.statusCode,
      };
    }
    return {
      data: fallbackPin,
      syncedWithBackend: false,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async updateServicePin(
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
      >
    >,
    actor: ActorContextLike
  ): Promise<{
    syncedWithBackend: boolean;
    data?: VillageServicePin;
    statusCode?: number;
    errorMessage?: string;
  }> {
    const body: Record<string, unknown> = {};
    if (patch.category !== undefined) body.category = patch.category;
    if (patch.categoryLabel !== undefined) body.category_label = patch.categoryLabel;
    if (patch.name !== undefined) body.name = patch.name;
    if (patch.ownerName !== undefined) body.owner_name = patch.ownerName;
    if (patch.phone !== undefined) body.phone = patch.phone;
    if (patch.priceRate !== undefined) body.price_rate = patch.priceRate;
    if (patch.description !== undefined) body.description = patch.description;
    if (patch.lat !== undefined) body.lat = patch.lat;
    if (patch.lng !== undefined) body.lng = patch.lng;
    if (patch.photoUrl !== undefined) body.photo_url = patch.photoUrl;
    if (patch.approvalStatus !== undefined) body.approval_status = patch.approvalStatus;

    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/pins/${encodeURIComponent(pinId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify(body),
      }
    );
    return {
      syncedWithBackend: res.ok,
      data: res.ok && res.data ? mapServicePinFromApi(res.data) : undefined,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async addIssueReply(
    issueId: string,
    payload: {
      authorName: string;
      authorRoleLabel: string;
      message: string;
      kind?: 'QUESTION' | 'ANSWER' | 'COMMENT';
      photoUrl?: string;
      pinned?: boolean;
    },
    actor: ActorContextLike
  ): Promise<{ syncedWithBackend: boolean; data?: IssueOrSystemFeedbackReport; statusCode?: number; errorMessage?: string }> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/issues/${encodeURIComponent(issueId)}/replies`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({
          author_name: payload.authorName,
          author_role_label: payload.authorRoleLabel,
          message: payload.message,
          kind: payload.kind ?? 'COMMENT',
          photo_url: payload.photoUrl ?? '',
          pinned: Boolean(payload.pinned),
        }),
      }
    );
    return {
      syncedWithBackend: res.ok,
      data: res.ok && res.data ? mapIssueReportFromApi(res.data) : undefined,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async updateServicePinApproval(
    pinId: string,
    approvalStatus: PinApprovalStatus,
    actor: ActorSession
  ): Promise<{
    syncedWithBackend: boolean;
    data?: VillageServicePin;
    statusCode?: number;
    errorMessage?: string;
  }> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/pins/${encodeURIComponent(pinId)}/approval`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({ approval_status: approvalStatus }),
      }
    );
    return {
      syncedWithBackend: res.ok,
      data: res.ok && res.data ? mapServicePinFromApi(res.data) : undefined,
      statusCode: res.statusCode,
      errorMessage: res.errorMessage,
    };
  }

  async deleteServicePin(
    pinId: string,
    actor: ActorContextLike
  ): Promise<ApiResult<{ deleted: boolean; pin_id: string }>> {
    return this.requestJson<{ deleted: boolean; pin_id: string }>(
      `/api/v1/pins/${encodeURIComponent(pinId)}`,
      {
        method: 'DELETE',
        headers: buildActorHeaders(actor),
      }
    );
  }

  // --- Rice Varieties & Dual Approval Mutations (R3) ---

  async createRiceVarietyRequest(
    payload: { code: string; nameTh: string; description?: string; harvestDays?: number },
    actor: ActorContextLike
  ): Promise<ApiResult<RiceVarietyRequest>> {
    const res = await this.requestJson<Record<string, unknown>>('/api/v1/rice-variety-requests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildActorHeaders(actor),
      },
      body: JSON.stringify({
        code: payload.code,
        name_th: payload.nameTh,
        description: payload.description ?? '',
        harvest_days: payload.harvestDays ?? null,
      }),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapRiceVarietyRequestFromApi(res.data) };
  }

  async approveRiceVarietyRequest(
    requestId: string,
    payload: { decision: 'APPROVE' | 'REJECT'; reason?: string },
    actor: ActorContextLike
  ): Promise<ApiResult<RiceVarietyRequest>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/rice-variety-requests/${encodeURIComponent(requestId)}/approve`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...buildActorHeaders(actor),
        },
        body: JSON.stringify({
          decision: payload.decision,
          reason: payload.reason ?? '',
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapRiceVarietyRequestFromApi(res.data) };
  }

  async publishRiceVariety(
    requestId: string,
    actor: ActorContextLike
  ): Promise<ApiResult<RiceVarietyRequest>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/rice-variety-requests/${encodeURIComponent(requestId)}/publish`,
      {
        method: 'POST',
        headers: buildActorHeaders(actor),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return { ...res, data: mapRiceVarietyRequestFromApi(res.data) };
  }

  async listNoteFolders(actor: ActorContextLike): Promise<ApiResult<NoteFolder[]>> {
    const res = await this.requestJson<Record<string, unknown>[]>('/api/v1/note-folders', {
      headers: buildActorHeaders(actor),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return {
      ...res,
      data: res.data.map((r) => ({
        id: String(r.id ?? ''),
        name: String(r.name ?? ''),
        description: String(r.description ?? ''),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'PRIVATE')),
        sharedWith: Array.isArray(r.shared_with)
          ? (r.shared_with as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean)
          : [],
        color: String(r.color ?? '#1b5e20'),
        createdAt: String(r.created_at ?? ''),
        updatedAt: String(r.updated_at ?? ''),
      })),
    };
  }

  async createNoteFolder(
    payload: { name: string; description?: string; visibilityMode?: CanonicalVisibilityMode; sharedWith?: string[]; color?: string },
    actor: ActorContextLike
  ): Promise<ApiResult<NoteFolder>> {
    const res = await this.requestJson<Record<string, unknown>>('/api/v1/note-folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({
        name: payload.name,
        description: payload.description ?? '',
        visibility_mode: payload.visibilityMode ?? 'PRIVATE',
        shared_with: payload.sharedWith ?? [],
        color: payload.color ?? '#1b5e20',
      }),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        name: String(r.name ?? ''),
        description: String(r.description ?? ''),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'PRIVATE')),
        sharedWith: Array.isArray(r.shared_with)
          ? (r.shared_with as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean)
          : [],
        color: String(r.color ?? '#1b5e20'),
        createdAt: String(r.created_at ?? ''),
        updatedAt: String(r.updated_at ?? ''),
      },
    };
  }

  async updateNoteFolder(
    folderId: string,
    payload: { name?: string; description?: string; visibilityMode?: CanonicalVisibilityMode; sharedWith?: string[]; color?: string },
    actor: ActorContextLike
  ): Promise<ApiResult<NoteFolder>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/note-folders/${encodeURIComponent(folderId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.description !== undefined ? { description: payload.description } : {}),
          ...(payload.visibilityMode !== undefined ? { visibility_mode: payload.visibilityMode } : {}),
          ...(payload.sharedWith !== undefined ? { shared_with: payload.sharedWith } : {}),
          ...(payload.color !== undefined ? { color: payload.color } : {}),
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        name: String(r.name ?? ''),
        description: String(r.description ?? ''),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'PRIVATE')),
        sharedWith: Array.isArray(r.shared_with)
          ? (r.shared_with as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean)
          : [],
        color: String(r.color ?? '#1b5e20'),
        createdAt: String(r.created_at ?? ''),
        updatedAt: String(r.updated_at ?? ''),
      },
    };
  }

  async deleteNoteFolder(folderId: string, actor: ActorContextLike): Promise<ApiResult<{ deleted: boolean }>> {
    return this.requestJson(`/api/v1/note-folders/${encodeURIComponent(folderId)}`, {
      method: 'DELETE',
      headers: buildActorHeaders(actor),
    });
  }

  async listQuickNotes(actor: ActorContextLike): Promise<ApiResult<QuickNote[]>> {
    const res = await this.requestJson<Record<string, unknown>[]>('/api/v1/quick-notes', {
      headers: buildActorHeaders(actor),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return {
      ...res,
      data: res.data.map((r) => ({
        id: String(r.id ?? ''),
        folderId: String(r.folder_id ?? ''),
        title: String(r.title ?? ''),
        note: String(r.note ?? ''),
        stage: String(r.stage ?? 'บันทึกทั่วไป'),
        date: String(r.date ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'PRIVATE')),
        isDone: Boolean(r.is_done),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        createdAt: String(r.created_at ?? ''),
        updatedAt: String(r.updated_at ?? ''),
      })),
    };
  }

  async createQuickNote(
    payload: {
      folderId?: string;
      title: string;
      note?: string;
      stage?: string;
      date?: string;
      visibilityMode?: CanonicalVisibilityMode;
    },
    actor: ActorContextLike
  ): Promise<ApiResult<QuickNote>> {
    const res = await this.requestJson<Record<string, unknown>>('/api/v1/quick-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({
        folder_id: payload.folderId ?? '',
        title: payload.title,
        note: payload.note ?? '',
        stage: payload.stage ?? 'บันทึกทั่วไป',
        date: payload.date,
        visibility_mode: payload.visibilityMode ?? 'PRIVATE',
      }),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        folderId: String(r.folder_id ?? ''),
        title: String(r.title ?? ''),
        note: String(r.note ?? ''),
        stage: String(r.stage ?? 'บันทึกทั่วไป'),
        date: String(r.date ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'PRIVATE')),
        isDone: Boolean(r.is_done),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        createdAt: String(r.created_at ?? ''),
        updatedAt: String(r.updated_at ?? ''),
      },
    };
  }

  async updateQuickNote(
    noteId: string,
    payload: {
      folderId?: string;
      title?: string;
      note?: string;
      stage?: string;
      date?: string;
      visibilityMode?: CanonicalVisibilityMode;
      isDone?: boolean;
    },
    actor: ActorContextLike
  ): Promise<ApiResult<QuickNote>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/quick-notes/${encodeURIComponent(noteId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({
          ...(payload.folderId !== undefined ? { folder_id: payload.folderId } : {}),
          ...(payload.title !== undefined ? { title: payload.title } : {}),
          ...(payload.note !== undefined ? { note: payload.note } : {}),
          ...(payload.stage !== undefined ? { stage: payload.stage } : {}),
          ...(payload.date !== undefined ? { date: payload.date } : {}),
          ...(payload.visibilityMode !== undefined ? { visibility_mode: payload.visibilityMode } : {}),
          ...(payload.isDone !== undefined ? { is_done: payload.isDone } : {}),
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        folderId: String(r.folder_id ?? ''),
        title: String(r.title ?? ''),
        note: String(r.note ?? ''),
        stage: String(r.stage ?? 'บันทึกทั่วไป'),
        date: String(r.date ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'PRIVATE')),
        isDone: Boolean(r.is_done),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        createdAt: String(r.created_at ?? ''),
        updatedAt: String(r.updated_at ?? ''),
      },
    };
  }

  async deleteQuickNote(noteId: string, actor: ActorContextLike): Promise<ApiResult<{ deleted: boolean }>> {
    return this.requestJson(`/api/v1/quick-notes/${encodeURIComponent(noteId)}`, {
      method: 'DELETE',
      headers: buildActorHeaders(actor),
    });
  }

  async sendEmailNotification(
    payload: { toEmail?: string; subject: string; body: string },
    actor: ActorContextLike
  ): Promise<ApiResult<{ sent: boolean; configured: boolean; to_email: string; detail: string }>> {
    return this.requestJson('/api/v1/notifications/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({
        to_email: payload.toEmail,
        subject: payload.subject,
        body: payload.body,
      }),
    });
  }

  async listPlotSizeRequests(
    actor: ActorContextLike,
    statusFilter?: 'PENDING' | 'APPROVED' | 'REJECTED'
  ): Promise<ApiResult<PlotSizeRequest[]>> {
    const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    const res = await this.requestJson<Record<string, unknown>[]>(`/api/v1/plot-size-requests${qs}`, {
      headers: buildActorHeaders(actor),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return {
      ...res,
      data: res.data.map((r) => ({
        id: String(r.id ?? ''),
        plotId: String(r.plot_id ?? ''),
        plotName: String(r.plot_name ?? ''),
        requestedBy: String(r.requested_by ?? ''),
        requestedByMemberId: String(r.requested_by_member_id ?? ''),
        points: Array.isArray(r.points) ? (r.points as LatLngTuple[]) : [],
        rai: Number(r.rai ?? 0),
        ngan: Number(r.ngan ?? 0),
        wah: Number(r.wah ?? 0),
        decimalRai: Number(r.decimal_rai ?? 0),
        areaSqm: Number(r.area_sqm ?? 0),
        lockFrameOnManualSize: Boolean(r.lock_frame_on_manual_size),
        manualSizeNote: String(r.manual_size_note ?? ''),
        status: (String(r.status ?? 'PENDING') as PlotSizeRequest['status']),
        reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
        reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
        rejectionReason: String(r.rejection_reason ?? ''),
        createdAt: String(r.created_at ?? ''),
      })),
    };
  }

  async createPlotSizeRequest(
    plotId: string,
    payload: {
      points?: LatLngTuple[];
      rai: number;
      ngan: number;
      wah: number;
      lockFrameOnManualSize: boolean;
      manualSizeNote?: string;
    },
    actor: ActorContextLike
  ): Promise<ApiResult<PlotSizeRequest>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/plots/${encodeURIComponent(plotId)}/size-requests`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({
          points: payload.points,
          rai: payload.rai,
          ngan: payload.ngan,
          wah: payload.wah,
          lock_frame_on_manual_size: payload.lockFrameOnManualSize,
          manual_size_note: payload.manualSizeNote ?? '',
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        plotId: String(r.plot_id ?? ''),
        plotName: String(r.plot_name ?? ''),
        requestedBy: String(r.requested_by ?? ''),
        requestedByMemberId: String(r.requested_by_member_id ?? ''),
        points: Array.isArray(r.points) ? (r.points as LatLngTuple[]) : [],
        rai: Number(r.rai ?? 0),
        ngan: Number(r.ngan ?? 0),
        wah: Number(r.wah ?? 0),
        decimalRai: Number(r.decimal_rai ?? 0),
        areaSqm: Number(r.area_sqm ?? 0),
        lockFrameOnManualSize: Boolean(r.lock_frame_on_manual_size),
        manualSizeNote: String(r.manual_size_note ?? ''),
        status: (String(r.status ?? 'PENDING') as PlotSizeRequest['status']),
        reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
        reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
        rejectionReason: String(r.rejection_reason ?? ''),
        createdAt: String(r.created_at ?? ''),
      },
    };
  }

  async decidePlotSizeRequest(
    reqId: string,
    decision: 'APPROVE' | 'REJECT',
    actor: ActorContextLike,
    reason?: string
  ): Promise<ApiResult<PlotSizeRequest>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/plot-size-requests/${encodeURIComponent(reqId)}/decision`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({ decision, reason: reason ?? '' }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        plotId: String(r.plot_id ?? ''),
        plotName: String(r.plot_name ?? ''),
        requestedBy: String(r.requested_by ?? ''),
        requestedByMemberId: String(r.requested_by_member_id ?? ''),
        points: Array.isArray(r.points) ? (r.points as LatLngTuple[]) : [],
        rai: Number(r.rai ?? 0),
        ngan: Number(r.ngan ?? 0),
        wah: Number(r.wah ?? 0),
        decimalRai: Number(r.decimal_rai ?? 0),
        areaSqm: Number(r.area_sqm ?? 0),
        lockFrameOnManualSize: Boolean(r.lock_frame_on_manual_size),
        manualSizeNote: String(r.manual_size_note ?? ''),
        status: (String(r.status ?? 'PENDING') as PlotSizeRequest['status']),
        reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
        reviewedAt: r.reviewed_at ? String(r.reviewed_at) : null,
        rejectionReason: String(r.rejection_reason ?? ''),
        createdAt: String(r.created_at ?? ''),
      },
    };
  }

  async listLogSubNotes(actor: ActorContextLike): Promise<
    ApiResult<
      Array<{
        id: string;
        logId: string;
        authorId: string;
        authorName: string;
        content: string;
        visibilityMode: 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';
        createdAt: string;
      }>
    >
  > {
    const res = await this.requestJson<Record<string, unknown>[]>('/api/v1/log-subnotes', {
      headers: buildActorHeaders(actor),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return {
      ...res,
      data: res.data.map((r) => ({
        id: String(r.id ?? ''),
        logId: String(r.log_id ?? ''),
        authorId: String(r.author_id ?? ''),
        authorName: String(r.author_name ?? ''),
        content: String(r.content ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'GROUP_ONLY')),
        createdAt: String(r.created_at ?? ''),
      })),
    };
  }

  async createLogSubNote(
    logId: string,
    payload: { content: string; visibilityMode: 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC' },
    actor: ActorContextLike
  ): Promise<
    ApiResult<{
      id: string;
      logId: string;
      authorId: string;
      authorName: string;
      content: string;
      visibilityMode: 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC';
      createdAt: string;
    }>
  > {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/logs/${encodeURIComponent(logId)}/subnotes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({
          content: payload.content,
          visibility_mode: payload.visibilityMode,
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        logId: String(r.log_id ?? ''),
        authorId: String(r.author_id ?? ''),
        authorName: String(r.author_name ?? ''),
        content: String(r.content ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'GROUP_ONLY')),
        createdAt: String(r.created_at ?? ''),
      },
    };
  }

  async deleteLogSubNote(subnoteId: string, actor: ActorContextLike): Promise<ApiResult<{ deleted: boolean }>> {
    return this.requestJson(`/api/v1/log-subnotes/${encodeURIComponent(subnoteId)}`, {
      method: 'DELETE',
      headers: buildActorHeaders(actor),
    });
  }

  async listScheduledAlerts(actor: ActorContextLike): Promise<ApiResult<Record<string, unknown>[]>> {
    return this.requestJson<Record<string, unknown>[]>('/api/v1/scheduled-alerts', {
      headers: buildActorHeaders(actor),
    });
  }

  async createScheduledAlert(
    payload: Record<string, unknown>,
    actor: ActorContextLike
  ): Promise<ApiResult<Record<string, unknown>>> {
    return this.requestJson<Record<string, unknown>>('/api/v1/scheduled-alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify(payload),
    });
  }

  async updateScheduledAlert(
    alertId: string,
    payload: Record<string, unknown>,
    actor: ActorContextLike
  ): Promise<ApiResult<Record<string, unknown>>> {
    return this.requestJson<Record<string, unknown>>(`/api/v1/scheduled-alerts/${encodeURIComponent(alertId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify(payload),
    });
  }

  async deleteScheduledAlert(alertId: string, actor: ActorContextLike): Promise<ApiResult<{ deleted: boolean }>> {
    return this.requestJson(`/api/v1/scheduled-alerts/${encodeURIComponent(alertId)}`, {
      method: 'DELETE',
      headers: buildActorHeaders(actor),
    });
  }

  async dispatchWebhookAlert(
    payload: { webhookUrl?: string; subject: string; body?: string },
    actor: ActorContextLike
  ): Promise<ApiResult<{ sent: boolean; configured: boolean; detail: string }>> {
    return this.requestJson('/api/v1/alerts/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({
        webhook_url: payload.webhookUrl ?? '',
        subject: payload.subject,
        body: payload.body ?? '',
      }),
    });
  }

  async updatePlotLiveStatus(
    plotId: string,
    payload: { liveStatus: PlotLiveStatus; liveStatusNote?: string; liveSteps?: WorkflowCustomStep[] },
    actor: ActorContextLike
  ): Promise<ApiResult<FarmPlot>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/plots/${encodeURIComponent(plotId)}/live-status`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({
          live_status: payload.liveStatus,
          live_status_note: payload.liveStatusNote ?? '',
          live_steps: payload.liveSteps,
        }),
      }
    );
    return res.ok && res.data ? { ...res, data: mapFarmPlotFromApi(res.data) } : { ...res, data: undefined };
  }

  async updateLogSubNote(
    subnoteId: string,
    payload: { content?: string; visibilityMode?: 'PRIVATE' | 'GROUP_ONLY' | 'PUBLIC'; logId?: string },
    actor: ActorContextLike
  ): Promise<ApiResult<Record<string, unknown>>> {
    return this.requestJson(`/api/v1/log-subnotes/${encodeURIComponent(subnoteId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({
        content: payload.content,
        visibility_mode: payload.visibilityMode,
        log_id: payload.logId,
      }),
    });
  }

  async detachLogSubNote(
    subnoteId: string,
    actor: ActorContextLike
  ): Promise<ApiResult<QuickNote>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/log-subnotes/${encodeURIComponent(subnoteId)}/detach`,
      {
        method: 'POST',
        headers: buildActorHeaders(actor),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        folderId: String(r.folder_id ?? ''),
        title: String(r.title ?? ''),
        note: String(r.note ?? ''),
        stage: String(r.stage ?? 'บันทึกทั่วไป'),
        date: String(r.date ?? ''),
        visibilityMode: normalizeVisibilityMode(String(r.visibility_mode ?? 'PRIVATE')),
        isDone: Boolean(r.is_done),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        createdAt: String(r.created_at ?? ''),
        updatedAt: String(r.updated_at ?? ''),
      },
    };
  }

  async addIssueCustomStep(
    issueId: string,
    payload: { title: string; reason?: string; afterStage?: string },
    actor: ActorContextLike
  ): Promise<ApiResult<IssueOrSystemFeedbackReport>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/issues/${encodeURIComponent(issueId)}/custom-steps`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({
          title: payload.title,
          reason: payload.reason ?? '',
          after_stage: payload.afterStage ?? 'IN_PROGRESS',
        }),
      }
    );
    return res.ok && res.data ? { ...res, data: mapIssueReportFromApi(res.data) } : { ...res, data: undefined };
  }

  async updateIssueCustomStep(
    issueId: string,
    stepId: string,
    statusVal: 'PENDING' | 'IN_PROGRESS' | 'DONE',
    actor: ActorContextLike
  ): Promise<ApiResult<IssueOrSystemFeedbackReport>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/issues/${encodeURIComponent(issueId)}/custom-steps/${encodeURIComponent(stepId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({ status: statusVal }),
      }
    );
    return res.ok && res.data ? { ...res, data: mapIssueReportFromApi(res.data) } : { ...res, data: undefined };
  }

  async createFolderShareLink(
    payload: { sourceType: 'PLOT' | 'CUSTOM_FOLDER'; sourceId: string; shareMode: 'VIEW_ONLY' | 'COPY_TO_USE' },
    actor: ActorContextLike
  ): Promise<ApiResult<FolderShareLink>> {
    const res = await this.requestJson<Record<string, unknown>>('/api/v1/folder-shares', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
      body: JSON.stringify({
        source_type: payload.sourceType,
        source_id: payload.sourceId,
        share_mode: payload.shareMode,
      }),
    });
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        token: String(r.token ?? ''),
        sourceType: (String(r.source_type ?? 'PLOT') === 'CUSTOM_FOLDER' ? 'CUSTOM_FOLDER' : 'PLOT'),
        sourceId: String(r.source_id ?? ''),
        sourceName: String(r.source_name ?? ''),
        shareMode: (String(r.share_mode ?? 'VIEW_ONLY') === 'COPY_TO_USE' ? 'COPY_TO_USE' : 'VIEW_ONLY'),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        isActive: Boolean(r.is_active ?? true),
        createdAt: String(r.created_at ?? ''),
      },
    };
  }

  async getFolderShareLinkPreview(token: string): Promise<ApiResult<FolderShareLinkPreview>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/folder-shares/${encodeURIComponent(token)}`
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    const r = res.data;
    return {
      ...res,
      data: {
        id: String(r.id ?? ''),
        token: String(r.token ?? ''),
        sourceType: (String(r.source_type ?? 'PLOT') === 'CUSTOM_FOLDER' ? 'CUSTOM_FOLDER' : 'PLOT'),
        sourceId: String(r.source_id ?? ''),
        sourceName: String(r.source_name ?? ''),
        shareMode: (String(r.share_mode ?? 'VIEW_ONLY') === 'COPY_TO_USE' ? 'COPY_TO_USE' : 'VIEW_ONLY'),
        ownerMemberId: String(r.owner_member_id ?? ''),
        ownerName: String(r.owner_name ?? ''),
        isActive: Boolean(r.is_active ?? true),
        createdAt: String(r.created_at ?? ''),
        itemCount: Number(r.item_count ?? 0),
        items: Array.isArray(r.items)
          ? (r.items as Record<string, unknown>[]).map((it) => ({
              id: String(it.id ?? ''),
              title: String(it.title ?? ''),
              stage: String(it.stage ?? ''),
              date: String(it.date ?? ''),
              note: String(it.note ?? ''),
            }))
          : [],
      },
    };
  }

  async copySharedFolder(
    token: string,
    payload: { targetPlotId?: string; newFolderName?: string },
    actor: ActorContextLike
  ): Promise<ApiResult<{ copiedType: string; targetId: string; targetName: string; copiedCount: number }>> {
    const res = await this.requestJson<Record<string, unknown>>(
      `/api/v1/folder-shares/${encodeURIComponent(token)}/copy`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...buildActorHeaders(actor) },
        body: JSON.stringify({
          ...(payload.targetPlotId ? { target_plot_id: payload.targetPlotId } : {}),
          ...(payload.newFolderName ? { new_folder_name: payload.newFolderName } : {}),
        }),
      }
    );
    if (!res.ok || !res.data) return { ...res, data: undefined };
    return {
      ...res,
      data: {
        copiedType: String(res.data.copied_type ?? ''),
        targetId: String(res.data.target_id ?? ''),
        targetName: String(res.data.target_name ?? ''),
        copiedCount: Number(res.data.copied_count ?? 0),
      },
    };
  }
}
