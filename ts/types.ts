/**
 * ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
 * End-to-End TypeScript Domain Contracts & FastAPI Hybrid Client
 */

export type UserRole = 'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER';

export type HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE';

export type IssueTargetAudience = 'GROUP_ORG' | 'SYSTEM_ADMIN';

export type LatLngTuple = [number, number];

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
  /** เมื่อเป็น true การพิมพ์แก้ตัวเลขไร่-งานจะไม่ย่อ/ขยายกรอบหมุดบนแผนที่ */
  lockFrameOnManualSize?: boolean;
  /** หมายเหตุขนาดตามโฉนดหรือเหตุผลที่ปักหมุดไม่ตรง */
  manualSizeNote?: string;
  /** โหมดเปิด/ปิดให้คนอื่นดูบันทึกนาของแปลงนี้ */
  historyVisibility?: HistoryVisibilityMode;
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
  /** เปิดให้สมาชิกคนอื่นดูบันทึกนี้ได้หรือไม่ (ทำงานร่วมกับโหมด SELECTIVE) */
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
  date: string;
  /** GROUP_ORG = แจ้งกลุ่ม/องค์กร, SYSTEM_ADMIN = แจ้งปัญหาระบบ/เสนอแนะถึงแอดมิน */
  targetAudience: IssueTargetAudience;
  targetLabel: string;
  issueType: string;
  severity: string;
  status: 'กำลังติดตาม' | 'แก้ไขแล้ว' | string;
  detail: string;
  solution: string;
  likes: number;
  likedBy: string[];
}

export class ThungLomApiClient {
  constructor(private readonly baseUrl: string = 'http://localhost:8000') {}

  async updateManualPlotSizeKeepFrame(
    plotId: string,
    payload: { rai: number; ngan: number; wah: number; lockFrame: boolean; note?: string },
    actor: { role: UserRole; memberCode: string }
  ): Promise<FarmPlot> {
    const res = await fetch(`${this.baseUrl}/api/v1/plots/${encodeURIComponent(plotId)}/manual-size`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Actor-Role': actor.role,
        'X-Actor-Member-Code': actor.memberCode,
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
    actorName: string
  ): Promise<IssueOrSystemFeedbackReport> {
    const res = await fetch(`${this.baseUrl}/api/v1/issues`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Actor-Name': actorName,
      },
      body: JSON.stringify({
        plot_id: report.plotId,
        plot_name: report.plotName,
        plot_rai_info: report.plotRaiInfo ?? '',
        target_audience: report.targetAudience,
        issue_type: report.issueType,
        severity: report.severity,
        detail: report.detail,
        solution: report.solution,
      }),
    });
    if (!res.ok) {
      throw new Error(`Failed to submit issue report: ${res.status}`);
    }
    return res.json();
  }
}
