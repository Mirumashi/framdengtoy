/**
 * ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
 * End-to-End TypeScript Domain Contracts & FastAPI Hybrid Client (Next.js App Router)
 */

export type UserRole = 'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER';

export type HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE';

export type IssueTargetAudience = 'GROUP_ORG' | 'SYSTEM_ADMIN';

export type LatLngTuple = [number, number];

export interface ActorSession {
  userId: string;
  memberId: string;
  name: string;
  role: UserRole;
  roleLabel: string;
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

export const INITIAL_SESSIONS: ActorSession[] = [
  {
    userId: 'U-01',
    memberId: 'M-101',
    name: 'นายสมศักดิ์ รักนา (เจ้าของแปลง ม.9)',
    role: 'PRESIDENT',
    roleLabel: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
  },
  {
    userId: 'U-02',
    memberId: 'M-102',
    name: 'นางสาวดวงใจ ทุ่งล้อม (สมาชิกแปลงข้างเคียง)',
    role: 'FARMER',
    roleLabel: 'สมาชิกผู้ผลิตเมล็ดพันธุ์',
  },
  {
    userId: 'U-00',
    memberId: 'M-000',
    name: 'แอดมินส่วนกลาง (ผู้ดูแลระบบสารสนเทศ)',
    role: 'ADMIN',
    roleLabel: 'แอดมินดูแลระบบ',
  },
];

export const INITIAL_FARM_PLOTS: FarmPlot[] = [
  {
    id: 'PLOT-101-A',
    memberId: 'M-101',
    userId: 'U-01',
    ownerName: 'นายสมศักดิ์ รักนา',
    ownerRole: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
    name: 'แปลงนาทุ่งล้อมเหนือ (แปลงที่ 1 - ริมคลองชลประทาน)',
    color: '#1b5e20',
    strokeColor: '#0d3b12',
    fillOpacity: 0.28,
    riceVariety: 'KDML105',
    startDate: '2026-06-15',
    points: [
      [19.3152, 99.9814],
      [19.3164, 99.9829],
      [19.3149, 99.9841],
      [19.3138, 99.9825],
    ],
    areaSqm: 20400,
    decimalRai: 12.75,
    rai: 12,
    ngan: 3,
    wah: 0,
    lockFrameOnManualSize: true,
    manualSizeNote: 'อ้างอิงตามเอกสารโฉนดเลขที่ 48219 ต.ห้วยข้าวก่ำ (เว้นแนวคันดินริมคลอง 1.5 เมตร)',
    historyVisibility: 'SELECTIVE',
  },
  {
    id: 'PLOT-101-B',
    memberId: 'M-101',
    userId: 'U-01',
    ownerName: 'นายสมศักดิ์ รักนา',
    ownerRole: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
    name: 'แปลงนาทุ่งล้อมใต้ (แปลงที่ 2 - โซนดอนกลางทุ่ง)',
    color: '#2e7d32',
    strokeColor: '#1b5e20',
    fillOpacity: 0.24,
    riceVariety: 'RD6',
    startDate: '2026-06-22',
    points: [
      [19.3118, 99.9832],
      [19.3129, 99.9848],
      [19.3114, 99.9857],
      [19.3105, 99.9841],
    ],
    areaSqm: 13600,
    decimalRai: 8.5,
    rai: 8,
    ngan: 2,
    wah: 0,
    lockFrameOnManualSize: true,
    manualSizeNote: 'ระบุเนื้อที่ตามใบรับรองแปลงขยายพันธุ์เมล็ดพันธุ์ข้าวชั้นพันธุ์จำหน่าย',
    historyVisibility: 'PUBLIC_ALL',
  },
  {
    id: 'PLOT-102-A',
    memberId: 'M-102',
    userId: 'U-02',
    ownerName: 'นางสาวดวงใจ ทุ่งล้อม',
    ownerRole: 'สมาชิกผู้ผลิตเมล็ดพันธุ์',
    name: 'แปลงนาหนองบัวหลวง (แปลงสาธิตลดต้นทุน)',
    color: '#827717',
    strokeColor: '#524c00',
    fillOpacity: 0.25,
    riceVariety: 'RD43',
    startDate: '2026-07-01',
    points: [
      [19.3175, 99.9852],
      [19.3186, 99.9869],
      [19.3171, 99.9877],
      [19.3161, 99.9861],
    ],
    areaSqm: 9600,
    decimalRai: 6.0,
    rai: 6,
    ngan: 0,
    wah: 0,
    lockFrameOnManualSize: false,
    manualSizeNote: 'คำนวณพื้นที่ตามพิกัดหมุดดาวเทียมจริง',
    historyVisibility: 'PUBLIC_ALL',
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
    by: 'นายสมศักดิ์ รักนา',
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
    by: 'นายสมศักดิ์ รักนา',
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
    by: 'นายสมศักดิ์ รักนา',
    likes: 8,
    likedBy: ['M-102', 'M-103', 'M-105'],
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
    by: 'นายสมศักดิ์ รักนา',
    likes: 4,
    likedBy: ['M-102'],
  },
];

export const INITIAL_ISSUE_REPORTS: IssueOrSystemFeedbackReport[] = [
  {
    id: 'ISS-2026-01',
    plotId: 'PLOT-101-A',
    plotName: 'แปลงนาทุ่งล้อมเหนือ (แปลงที่ 1 - ริมคลองชลประทาน)',
    plotRaiInfo: '12 ไร่ 3 งาน 0 ตร.ว.',
    ownerName: 'นายสมศักดิ์ รักนา',
    date: '2026-09-12',
    targetAudience: 'GROUP_ORG',
    targetLabel: 'แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง',
    issueType: 'โรคและแมลงศัตรูข้าว (เพลี้ยกระโดดสีน้ำตาล)',
    severity: 'ปานกลาง (เฝ้าระวังระดับกลุ่ม)',
    status: 'กำลังติดตาม',
    detail: 'พบการระบาดของเพลี้ยกระโดดสีน้ำตาลบริเวณขอบแปลงทิศตะวันออกติดคลองส่งน้ำ ประมาณ 5-8 ตัวต่อกอ',
    solution: 'เปิดทางระบายน้ำให้ดินเปียกสลับแห้ง และประสานคณะกรรมการกลุ่มใช้เชื้อราบิวเวอเรียฉีดพ่นพร้อมกัน',
    likes: 6,
    likedBy: ['M-102', 'M-103'],
  },
  {
    id: 'ISS-2026-02',
    plotId: 'PLOT-101-B',
    plotName: 'แปลงนาทุ่งล้อมใต้ (แปลงที่ 2 - โซนดอนกลางทุ่ง)',
    plotRaiInfo: '8 ไร่ 2 งาน 0 ตร.ว.',
    ownerName: 'นายสมศักดิ์ รักนา',
    date: '2026-09-19',
    targetAudience: 'SYSTEM_ADMIN',
    targetLabel: 'แจ้งแอดมินผู้ดูแลระบบสารสนเทศ / ข้อเสนอแนะการพัฒนาระบบ',
    issueType: 'ข้อเสนอแนะระบบแผนที่และการส่งออกใบรับรอง',
    severity: 'ข้อเสนอแนะเพื่อพัฒนา',
    status: 'แก้ไขแล้ว',
    detail: 'ต้องการให้ระบบล็อกกรอบหมุดแปลงนาไว้คงเดิมเมื่อเกษตรกรพิมพ์แก้ไขตัวเลขไร่-งานตามเอกสารโฉนดที่ดินจริง',
    solution: 'แอดมินปรับปรุงระบบแยกการคำนวณตัวเลขไร่-งาน-ตารางวา ออกจากพิกัดกรอบหมุดแผนที่เรียบร้อยแล้ว',
    likes: 9,
    likedBy: ['M-101', 'M-102'],
  },
];

export function canManagePlot(actor: ActorSession, plot: FarmPlot): boolean {
  if (actor.role === 'ADMIN') {
    return true;
  }
  return actor.memberId === plot.memberId;
}

export function canViewActivityLog(
  actor: ActorSession,
  plot: FarmPlot,
  log: FarmingActivityLog
): boolean {
  if (canManagePlot(actor, plot)) {
    return true;
  }
  const mode: HistoryVisibilityMode = plot.historyVisibility ?? 'PUBLIC_ALL';
  if (mode === 'PRIVATE_ALL') {
    return false;
  }
  if (mode === 'PUBLIC_ALL') {
    return true;
  }
  return Boolean(log.isPublic);
}

export class ThungLomApiClient {
  constructor(private readonly baseUrl: string = 'http://localhost:8000') {}

  async createFarmPlot(payload: {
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
  }): Promise<{ data: FarmPlot; syncedWithBackend: boolean }> {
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
      historyVisibility: payload.historyVisibility ?? 'PUBLIC_ALL',
    };

    try {
      const res = await fetch(`${this.baseUrl}/api/v1/plots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
          history_visibility: fallbackPlot.historyVisibility,
        }),
      });
      if (!res.ok) {
        return { data: fallbackPlot, syncedWithBackend: false };
      }
      const remoteData = (await res.json()) as FarmPlot;
      return { data: { ...fallbackPlot, ...remoteData }, syncedWithBackend: true };
    } catch {
      return { data: fallbackPlot, syncedWithBackend: false };
    }
  }

  async updatePlotPrivacy(
    plotId: string,
    historyVisibility: HistoryVisibilityMode,
    actor: { role: UserRole; memberCode: string }
  ): Promise<{ historyVisibility: HistoryVisibilityMode; syncedWithBackend: boolean }> {
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/plots/${encodeURIComponent(plotId)}/privacy`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Actor-Role': actor.role,
          'X-Actor-Member-Code': actor.memberCode,
        },
        body: JSON.stringify({
          history_visibility: historyVisibility,
        }),
      });
      return { historyVisibility, syncedWithBackend: res.ok };
    } catch {
      return { historyVisibility, syncedWithBackend: false };
    }
  }

  async toggleLogVisibility(
    logId: string,
    isPublic: boolean,
    actor: { role: UserRole; memberCode: string }
  ): Promise<{ isPublic: boolean; syncedWithBackend: boolean }> {
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/logs/${encodeURIComponent(logId)}/visibility`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Actor-Role': actor.role,
          'X-Actor-Member-Code': actor.memberCode,
        },
        body: JSON.stringify({
          is_public: isPublic,
        }),
      });
      return { isPublic, syncedWithBackend: res.ok };
    } catch {
      return { isPublic, syncedWithBackend: false };
    }
  }

  async updateManualPlotSizeKeepFrame(
    plotId: string,
    payload: { rai: number; ngan: number; wah: number; lockFrame: boolean; note?: string },
    actor: { role: UserRole; memberCode: string }
  ): Promise<{
    rai: number;
    ngan: number;
    wah: number;
    decimalRai: number;
    areaSqm: number;
    lockFrameOnManualSize: boolean;
    manualSizeNote: string;
    syncedWithBackend: boolean;
  }> {
    const safeRai = Math.max(0, Math.floor(Number(payload.rai) || 0));
    const safeNgan = Math.max(0, Math.min(3, Math.floor(Number(payload.ngan) || 0)));
    const safeWah = Math.max(0, Math.min(99.9, Number(payload.wah) || 0));
    const totalSqm = safeRai * 1600 + safeNgan * 400 + safeWah * 4;
    const decimalRai = Number((totalSqm / 1600).toFixed(4));

    try {
      const res = await fetch(
        `${this.baseUrl}/api/v1/plots/${encodeURIComponent(plotId)}/manual-size`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Actor-Role': actor.role,
            'X-Actor-Member-Code': actor.memberCode,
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
      };
    } catch {
      return {
        rai: safeRai,
        ngan: safeNgan,
        wah: safeWah,
        decimalRai,
        areaSqm: totalSqm,
        lockFrameOnManualSize: payload.lockFrame,
        manualSizeNote: payload.note ?? '',
        syncedWithBackend: false,
      };
    }
  }

  async submitIssueOrSystemFeedback(
    report: Omit<
      IssueOrSystemFeedbackReport,
      'id' | 'date' | 'status' | 'likes' | 'likedBy' | 'targetLabel'
    >,
    actorName: string
  ): Promise<{ data: IssueOrSystemFeedbackReport; syncedWithBackend: boolean }> {
    const targetLabel =
      report.targetAudience === 'SYSTEM_ADMIN'
        ? 'แจ้งแอดมินผู้ดูแลระบบสารสนเทศ / ข้อเสนอแนะการพัฒนาระบบ'
        : 'แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง';

    const fallbackReport: IssueOrSystemFeedbackReport = {
      ...report,
      id: `ISS-${Date.now().toString().slice(-5)}`,
      date: new Date().toISOString().slice(0, 10),
      targetLabel,
      status: 'กำลังติดตาม',
      likes: 0,
      likedBy: [],
    };

    try {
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
        return { data: fallbackReport, syncedWithBackend: false };
      }
      const remoteData = (await res.json()) as Partial<IssueOrSystemFeedbackReport>;
      return { data: { ...fallbackReport, ...remoteData }, syncedWithBackend: true };
    } catch {
      return { data: fallbackReport, syncedWithBackend: false };
    }
  }
}
