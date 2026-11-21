/**
 * ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
 * End-to-End TypeScript Domain Contracts & FastAPI Hybrid Client (Next.js App Router)
 */

export type UserRole = 'ADMIN' | 'PRESIDENT' | 'VICE_PRESIDENT' | 'MEMBER' | 'FARMER';

export type HistoryVisibilityMode = 'PUBLIC_ALL' | 'PRIVATE_ALL' | 'SELECTIVE';

export type IssueTargetAudience = 'GROUP_ORG' | 'SYSTEM_ADMIN';

export type PinCategory = 'MILL' | 'TRACTOR' | 'SUCTION' | 'OTHER';

export type PinApprovalStatus = 'APPROVED' | 'PENDING' | 'REJECTED';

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
  approvedBy?: string | null;
  createdAt: string;
}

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
  status: 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'กำลังติดตาม' | 'แก้ไขแล้ว' | string;
  plotCoords?: string;
  photoUrl?: string;
  escalatedToPresident?: boolean;
  escalatedBy?: string;
  detail: string;
  solution: string;
  likes: number;
  likedBy: string[];
}

export const INITIAL_SESSIONS: ActorSession[] = [
  {
    userId: 'U-01',
    memberId: 'M-101',
    name: 'นายอานุก / สมศักดิ์ รักนา',
    role: 'PRESIDENT',
    roleLabel: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
  },
  {
    userId: 'U-03',
    memberId: 'M-103',
    name: 'นายวัชระ ใจดี (รองประธาน)',
    role: 'VICE_PRESIDENT',
    roleLabel: 'รองประธานกลุ่มเมล็ดพันธุ์ข้าว',
  },
  {
    userId: 'U-04',
    memberId: 'M-104',
    name: 'นางสมศรี ทุ่งล้อม',
    role: 'MEMBER',
    roleLabel: 'สมาชิกกลุ่มเมล็ดพันธุ์ข้าว',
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
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
    <defs><linearGradient id="sv" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="640" height="360" fill="url(#sv)"/>
    <path d="M0 250 Q180 210 360 250 T640 235 L640 360 L0 360 Z" fill="rgba(255,255,255,0.12)"/>
    <rect x="36" y="34" width="150" height="34" rx="17" fill="rgba(255,255,255,0.2)"/>
    <text x="111" y="56" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="700">${badge}</text>
    <text x="36" y="155" fill="#ffffff" font-family="sans-serif" font-size="30" font-weight="800">${title}</text>
    <text x="36" y="200" fill="rgba(255,255,255,0.92)" font-family="sans-serif" font-size="20" font-weight="600">${subtitle}</text>
    <text x="36" y="325" fill="rgba(255,255,255,0.8)" font-family="sans-serif" font-size="14">บริการชุมชนบ้านทุ่งล้อม หมู่ที่ 9</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const INITIAL_FARM_PLOTS: FarmPlot[] = [
  {
    id: 'PLOT-101-A',
    memberId: 'M-101',
    userId: 'U-01',
    ownerName: 'นายสมศักดิ์ รักนา',
    ownerRole: 'ประธานกลุ่มเมล็ดพันธุ์ข้าว',
    name: 'แปลงนาทุ่งล้อมเหนือ (ริมคลองชลประทาน)',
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
    profilePhoto: createOwnerAvatarSvg('สม', '#1b5e20', '#2e7d32'),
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
    profilePhoto: createOwnerAvatarSvg('สม', '#2e7d32', '#43a047'),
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
    profilePhoto: createOwnerAvatarSvg('ดว', '#827717', '#afb42b'),
  },
  {
    id: 'PLOT-103-A',
    memberId: 'M-103',
    userId: 'U-03',
    ownerName: 'นายวัชระ ใจดี',
    ownerRole: 'รองประธานกลุ่มเมล็ดพันธุ์ข้าว',
    name: 'แปลงนาห้วยข้าวก่ำตะวันตก (แปลงขยายพันธุ์ กข6)',
    color: '#0277bd',
    strokeColor: '#01579b',
    fillOpacity: 0.25,
    riceVariety: 'RD6',
    startDate: '2026-06-18',
    points: [
      [19.3156, 99.9792],
      [19.3171, 99.9808],
      [19.3152, 99.9821],
      [19.3139, 99.9805],
    ],
    areaSqm: 16800,
    decimalRai: 10.5,
    rai: 10,
    ngan: 2,
    wah: 0,
    lockFrameOnManualSize: true,
    manualSizeNote: 'อ้างอิงเอกสารสิทธิ์ น.ส.3 ก. โซนคลองส่งน้ำฝั่งตะวันตก',
    historyVisibility: 'PUBLIC_ALL',
    profilePhoto: createOwnerAvatarSvg('วัช', '#0277bd', '#039be5'),
  },
  {
    id: 'PLOT-104-A',
    memberId: 'M-104',
    userId: 'U-04',
    ownerName: 'นางสมศรี ทุ่งล้อม',
    ownerRole: 'สมาชิกผู้ผลิตเมล็ดพันธุ์',
    name: 'แปลงนาทุ่งล้อมตะวันออก (แปลงอินทรีย์ PGS)',
    color: '#ad1457',
    strokeColor: '#880e4f',
    fillOpacity: 0.24,
    riceVariety: 'RICEBERRY',
    startDate: '2026-06-25',
    points: [
      [19.3141, 99.9879],
      [19.3156, 99.9896],
      [19.3138, 99.9907],
      [19.3125, 99.9891],
    ],
    areaSqm: 12000,
    decimalRai: 7.5,
    rai: 7,
    ngan: 2,
    wah: 0,
    lockFrameOnManualSize: false,
    manualSizeNote: 'พื้นที่เพาะปลูกข้าวไรซ์เบอร์รี่อินทรีย์มาตรฐานกลุ่ม',
    historyVisibility: 'PUBLIC_ALL',
    profilePhoto: createOwnerAvatarSvg('ศรี', '#ad1457', '#d81b60'),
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
      [19.3102, 99.9866],
      [19.3118, 99.9884],
      [19.3098, 99.9895],
      [19.3086, 99.9878],
    ],
    areaSqm: 15200,
    decimalRai: 9.5,
    rai: 9,
    ngan: 2,
    wah: 0,
    lockFrameOnManualSize: true,
    manualSizeNote: 'แปลงผลิตเมล็ดพันธุ์ข้าวขาวดอกมะลิ 105 ชั้นพันธุ์ขยาย',
    historyVisibility: 'SELECTIVE',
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
    id: 'LOG-2026-05',
    plotId: 'PLOT-101-A',
    date: '2026-10-30',
    stage: 'ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์',
    title: 'ระบายน้ำออกจากแปลงและตรวจความชื้นเมล็ดพันธุ์ก่อนเก็บเกี่ยว',
    note: 'กำหนดการต้องทำก่อนเก็บเกี่ยว 10 วัน เพื่อให้รวงสุกสม่ำเสมอและรถเกี่ยวเข้าทำงานได้สะดวก',
    done: false,
    isPublic: true,
    by: 'นายสมศักดิ์ รักนา',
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
    by: 'นายสมศักดิ์ รักนา',
    likes: 4,
    likedBy: ['M-102'],
  },
];

export const INITIAL_ISSUE_REPORTS: IssueOrSystemFeedbackReport[] = [
  {
    id: 'ISS-2026-00',
    plotId: 'PLOT-102-A',
    plotName: 'แปลงนาหนองบัวหลวง (แปลงสาธิตลดต้นทุน)',
    plotRaiInfo: '6 ไร่ 0 งาน 0 ตร.ว.',
    plotCoords: '19.31750, 99.98520',
    ownerName: 'นางสาวดวงใจ ทุ่งล้อม',
    date: '2026-10-28',
    targetAudience: 'GROUP_ORG',
    targetLabel: 'แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง',
    issueType: 'ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน',
    severity: 'ปานกลาง (ต้องรีบดูแล / ปรับปรุงข้อมูล)',
    status: 'รอดำเนินการ',
    escalatedToPresident: false,
    detail: 'ขอรับต้นกล้าข้าว กข43 จำนวน 20 ถาด เพื่อซ่อมแซมพื้นที่นาบริเวณหัวแปลงที่ได้รับผลกระทบจากหอยเชอรี่',
    solution: 'รอสมาชิกองค์กรคัดกรองเบื้องต้นและส่งต่อให้ประธานกลุ่มพิจารณาอนุมัติ',
    likes: 2,
    likedBy: ['M-101'],
  },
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

export function canApproveServicePins(actor: ActorSession): boolean {
  return ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(actor.role);
}

export const PIN_CATEGORY_META: Record<
  PinCategory,
  { label: string; color: string; badgeBg: string; badgeText: string; badgeBorder: string }
> = {
  MILL: {
    label: 'โรงสีข้าวแต่ละแห่ง',
    color: '#047857',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-900',
    badgeBorder: 'border-emerald-200',
  },
  TRACTOR: {
    label: 'รถไถรับจ้าง',
    color: '#b45309',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-200',
  },
  SUCTION: {
    label: 'รถดูดข้าวเปลือก',
    color: '#4338ca',
    badgeBg: 'bg-indigo-50',
    badgeText: 'text-indigo-900',
    badgeBorder: 'border-indigo-200',
  },
  OTHER: {
    label: 'บริการชุมชนอื่นๆ',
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
      'รับซื้อข้าวเปลือกและเมล็ดพันธุ์จากสมาชิกกลุ่ม ม.9 ให้ราคาพิเศษเมื่อแสดงใบรับรองประวัติการเพาะปลูกข้าว',
    lat: 19.3182,
    lng: 99.9845,
    photoUrl: createServicePhotoSvg(
      '#065f46',
      '#059669',
      'โรงสีข้าว',
      'โรงสีข้าวสหกรณ์บ้านทุ่งล้อม ม.9',
      'รับซื้อ 12,000 บาท / ตัน (กข43)'
    ),
    approvalStatus: 'APPROVED',
    createdBy: 'นายสมศักดิ์ รักนา (เจ้าของแปลง ม.9)',
    approvedBy: 'นายสมศักดิ์ รักนา (เจ้าของแปลง ม.9)',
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
    lat: 19.3171,
    lng: 99.9858,
    photoUrl: createServicePhotoSvg(
      '#92400e',
      '#d97706',
      'รถไถรับจ้าง',
      'รถไถคูโบต้า 50 แรงม้า',
      'อัตราค่าบริการ 500 บาท / ชั่วโมง'
    ),
    approvalStatus: 'APPROVED',
    createdBy: 'แอดมินส่วนกลาง (ผู้ดูแลระบบสารสนเทศ)',
    approvedBy: 'แอดมินส่วนกลาง (ผู้ดูแลระบบสารสนเทศ)',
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
    lat: 19.3163,
    lng: 99.9871,
    photoUrl: createServicePhotoSvg(
      '#312e81',
      '#4f46e5',
      'รถดูดข้าวเปลือก',
      'รถดูดข้าวเปลือก ลุงคำ ม.9',
      'อัตราค่าบริการ 600 บาท / ชั่วโมง'
    ),
    approvalStatus: 'APPROVED',
    createdBy: 'นายสมศักดิ์ รักนา (เจ้าของแปลง ม.9)',
    approvedBy: 'นายสมศักดิ์ รักนา (เจ้าของแปลง ม.9)',
    createdAt: '2026-10-20',
  },
];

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

  async createServicePin(
    payload: Omit<
      VillageServicePin,
      'id' | 'categoryLabel' | 'approvalStatus' | 'createdBy' | 'approvedBy' | 'createdAt'
    >,
    actor: ActorSession
  ): Promise<{ data: VillageServicePin; syncedWithBackend: boolean }> {
    const autoApprove = canApproveServicePins(actor);
    const fallbackPin: VillageServicePin = {
      ...payload,
      id: `pin-${Date.now().toString().slice(-6)}`,
      categoryLabel: PIN_CATEGORY_META[payload.category]?.label ?? 'บริการชุมชนอื่นๆ',
      approvalStatus: autoApprove ? 'APPROVED' : 'PENDING',
      createdBy: actor.name,
      approvedBy: autoApprove ? actor.name : null,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    try {
      const res = await fetch(`${this.baseUrl}/api/v1/pins`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Actor-Role': actor.role,
          'X-Actor-Name': actor.name,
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
      if (!res.ok) {
        return { data: fallbackPin, syncedWithBackend: false };
      }
      const remote = (await res.json()) as Record<string, unknown>;
      return {
        data: {
          ...fallbackPin,
          id: String(remote.id ?? fallbackPin.id),
          approvalStatus: (remote.approval_status as PinApprovalStatus) ?? fallbackPin.approvalStatus,
        },
        syncedWithBackend: true,
      };
    } catch {
      return { data: fallbackPin, syncedWithBackend: false };
    }
  }

  async updateServicePinApproval(
    pinId: string,
    approvalStatus: PinApprovalStatus,
    actor: ActorSession
  ): Promise<{ syncedWithBackend: boolean }> {
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/pins/${encodeURIComponent(pinId)}/approval`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Actor-Role': actor.role,
          'X-Actor-Name': actor.name,
        },
        body: JSON.stringify({ approval_status: approvalStatus }),
      });
      return { syncedWithBackend: res.ok };
    } catch {
      return { syncedWithBackend: false };
    }
  }
}
