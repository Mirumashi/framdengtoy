/* ==========================================================================
   ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
   Central Database, Personnel Roster (Admin, President Anuk, VP Watchara,
   5 Members, 20 Farmers), Plots, Logs, Issues, Map Pins & Market Trends
   ========================================================================== */

// Global HTML Escaping Utility (Prevents DOM XSS across all modules)
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Helper to create crisp embedded SVG illustration data URLs for pins
function createPinPhotoSvg(bgHex, accentHex, emoji, titleText, subText) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgHex}"/>
        <stop offset="100%" stop-color="${accentHex}"/>
      </linearGradient>
    </defs>
    <rect width="600" height="360" rx="16" fill="url(#g)"/>
    <circle cx="510" cy="70" r="95" fill="rgba(255,255,255,0.08)"/>
    <circle cx="90" cy="300" r="120" fill="rgba(255,255,255,0.06)"/>
    <rect x="36" y="36" width="84" height="84" rx="20" fill="rgba(255,255,255,0.18)"/>
    <text x="78" y="92" font-size="44" text-anchor="middle">${emoji}</text>
    <text x="36" y="245" fill="#ffffff" font-family="sans-serif" font-size="28" font-weight="bold">${titleText}</text>
    <text x="36" y="285" fill="rgba(255,255,255,0.88)" font-family="sans-serif" font-size="19">${subText}</text>
    <rect x="36" y="308" width="220" height="6" rx="3" fill="rgba(255,255,255,0.4)"/>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

// 1. บัญชีผู้ใช้งานระบบ (โครงสร้างบุคลากรกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9)
const defaultUsers = [
  {
    id: "usr-admin",
    email: "admin@thunglom.org",
    password: "password123",
    fullName: "แอดมินกลุ่มบ้านทุ่งล้อม ม.9",
    phone: "081-100-9900",
    role: "ADMIN",
    roleLabel: "แอดมินระบบ",
    memberCode: "TL-ADM-01",
    isVerified: true
  },
  {
    id: "usr-president",
    email: "anuk@thunglom.org",
    password: "password123",
    fullName: "นายอานุก (ประธานกลุ่ม)",
    phone: "081-234-5601",
    role: "PRESIDENT",
    roleLabel: "ประธานกลุ่ม",
    memberCode: "TL-PRE-01",
    isVerified: true
  },
  {
    id: "usr-vp",
    email: "watchara@thunglom.org",
    password: "password123",
    fullName: "นายวัชรา เดชอุปการ",
    phone: "081-234-5602",
    role: "VICE_PRESIDENT",
    roleLabel: "รองประธานกลุ่ม",
    memberCode: "TL-VP-01",
    isVerified: true
  },
  {
    id: "usr-mem1",
    email: "somsak@thunglom.org",
    password: "password123",
    fullName: "นายสมศักดิ์ รักษ์ทุ่งล้อม",
    phone: "089-411-1001",
    role: "MEMBER",
    roleLabel: "สมาชิกกลุ่ม (1/5)",
    memberCode: "TL-MEM-01",
    isVerified: true
  },
  {
    id: "usr-far1",
    email: "farmer1@thunglom.org",
    password: "password123",
    fullName: "นายคำพัน บุญเรือง",
    phone: "086-511-2001",
    role: "FARMER",
    roleLabel: "เกษตรกร (1/20)",
    memberCode: "TL-FAR-01",
    isVerified: true
  }
];

// 2. ข้อมูลแนวโน้มราคาข้าว (ของวันนี้ และ วันพรุ่งนี้)
const defaultRiceMarket = {
  RD43: {
    key: "RD43",
    name: "ข้าว กข43 (เมล็ดพันธุ์/ข้าวเปลือก)",
    days: 100,
    priceToday: 11800,
    priceTomorrow: 12000,
    priceMin: 11200,
    priceMax: 12500,
    trendDir: "UP",
    trendLabel: "▲ พรุ่งนี้คาดว่าปรับขึ้น +200 บ./ตัน",
    moistureStd: "ความชื้นไม่เกิน 15%",
    marketNote: "โรงสีในพื้นที่ต้องการข้าว กข43 ต่อเนื่อง แนะนำเตรียมตัวเช็คประวัติการปลูกไปแสดงเพื่อรับราคาพิเศษ"
  },
  KDML105: {
    key: "KDML105",
    name: "ข้าวขาวดอกมะลิ 105",
    days: 120,
    priceToday: 15200,
    priceTomorrow: 15450,
    priceMin: 14800,
    priceMax: 16200,
    trendDir: "UP",
    trendLabel: "▲ พรุ่งนี้คาดว่าปรับขึ้น +250 บ./ตัน",
    moistureStd: "ความชื้นไม่เกิน 15%",
    marketNote: "คำสั่งซื้อข้าวหอมมะลิคุณภาพสูงเพิ่มขึ้น แปลงที่มีบันทึกการดูแลชัดเจนได้ราคารับซื้อสูงสุด"
  },
  RD6: {
    key: "RD6",
    name: "ข้าวเหนียว กข6",
    days: 130,
    priceToday: 13500,
    priceTomorrow: 13500,
    priceMin: 13000,
    priceMax: 14000,
    trendDir: "FLAT",
    trendLabel: "► พรุ่งนี้ราคาทรงตัวเท่าวันนี้",
    moistureStd: "ความชื้นไม่เกิน 15%",
    marketNote: "ราคารับซื้อตลาดภาคเหนือทรงตัวในเกณฑ์ดี แนะนำตากลดความชื้นก่อนนำส่งโรงสี"
  },
  RD79: {
    key: "RD79",
    name: "ข้าว กข79 (ข้าวนุ่มผลผลิตสูง)",
    days: 115,
    priceToday: 11200,
    priceTomorrow: 11350,
    priceMin: 10800,
    priceMax: 11800,
    trendDir: "UP",
    trendLabel: "▲ พรุ่งนี้คาดว่าปรับขึ้น +150 บ./ตัน",
    moistureStd: "ความชื้นไม่เกิน 15%",
    marketNote: "โรงสีรับซื้อต่อเนื่อง เน้นเมล็ดพันธุ์บริสุทธิ์ไม่มีข้าวดีดปน"
  },
  RICEBERRY: {
    key: "RICEBERRY",
    name: "ข้าวไรซ์เบอร์รี่ (ปลอดสาร)",
    days: 125,
    priceToday: 20500,
    priceTomorrow: 20800,
    priceMin: 19000,
    priceMax: 23000,
    trendDir: "UP",
    trendLabel: "▲ พรุ่งนี้คาดว่าปรับขึ้น +300 บ./ตัน",
    moistureStd: "ความชื้นไม่เกิน 14.5%",
    marketNote: "กลุ่มรักสุขภาพต้องการสูงมาก การแสดงใบเช็คประวัติปลอดสารช่วยเพิ่มมูลค่าทันที"
  }
};

// Keep compatibility alias
const riceDatabase = defaultRiceMarket;

// 3. โครงสร้างบุคลากรและข้อมูลไร่นาสมาชิกทั้งหมด (แอดมิน 1 + ประธาน 1 + รองประธาน 1 + สมาชิก 5 + เกษตรกร 20 = 28 คน)
const defaultCommunityRoster = [
  // ฝ่ายบริหาร & แอดมิน
  {
    id: "M-01",
    code: "TL-ADM-01",
    name: "ผู้ดูแลระบบ (แอดมินกลุ่ม)",
    roleGroup: "ADMIN",
    roleTitle: "แอดมิน",
    phone: "081-100-9900",
    rai: 0,
    ngan: 0,
    decimalRai: 0,
    riceVariety: "-",
    plotName: "ศูนย์ข้อมูลกลางบ้านทุ่งล้อม ม.9",
    historySummary: "ดูแลระบบ อัปเดตราคาข้าววันนี้/พรุ่งนี้ สถานะฝน และพิกัดโรงสี/รถไถ",
    issueStatus: "ปกติ",
    issueDetail: "ไม่มีปัญหา",
    verifiedForSale: true
  },
  {
    id: "M-02",
    code: "TL-PRE-01",
    name: "นายอานุก",
    roleGroup: "BOARD",
    roleTitle: "ประธานกลุ่ม",
    phone: "081-234-5601",
    rai: 18,
    ngan: 2,
    decimalRai: 18.5,
    riceVariety: "RD43",
    plotName: "แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)",
    historySummary: "เตรียมดิน 1 ต.ค. • หว่านเมล็ดพันธุ์หลัก กข43 • ใส่ปุ๋ยบำรุงครบ 2 ครั้ง • ตรวจตัดพันธุ์ปนแล้ว",
    issueStatus: "ปลอดปัญหา",
    issueDetail: "แปลงสะอาด ปลอดโรคและแมลง 100%",
    verifiedForSale: true
  },
  {
    id: "M-03",
    code: "TL-VP-01",
    name: "นายวัชรา เดชอุปการ",
    roleGroup: "BOARD",
    roleTitle: "รองประธานกลุ่ม",
    phone: "081-234-5602",
    rai: 16,
    ngan: 0,
    decimalRai: 16.0,
    riceVariety: "KDML105",
    plotName: "แปลงรองประธานวัชรา (คลองซอย 2)",
    historySummary: "ไถกลบตอซัง • ปักดำขาวดอกมะลิ 105 • ดูแลระดับน้ำสม่ำเสมอ • บันทึกกิจกรรมครบถ้วน",
    issueStatus: "แก้ไขแล้ว",
    issueDetail: "เคยพบใบจุดสีน้ำตาลเล็กน้อยช่วงอายุ 35 วัน พ่นชีวภัณฑ์แก้ไขหายขาดแล้ว",
    verifiedForSale: true
  },

  // สมาชิกกลุ่ม 5 คน
  {
    id: "M-04",
    code: "TL-MEM-01",
    name: "นายสมศักดิ์ รักษ์ทุ่งล้อม",
    roleGroup: "MEMBER",
    roleTitle: "สมาชิกกลุ่ม (คนที่ 1)",
    phone: "089-411-1001",
    rai: 15,
    ngan: 0,
    decimalRai: 15.0,
    riceVariety: "RD43",
    plotName: "แปลงเมล็ดพันธุ์ ม.9 โซน A1",
    historySummary: "ไถดะ-ไถแปร • หว่านเมล็ดพันธุ์ กข43 • ใส่ปุ๋ยระยะแตกกอและรับท้อง • ถอนพันธุ์ปนเรียบร้อย",
    issueStatus: "ปลอดปัญหา",
    issueDetail: "ต้นข้าวแข็งแรง รวงสม่ำเสมอ ไม่มีโรคระบาด",
    verifiedForSale: true
  },
  {
    id: "M-05",
    code: "TL-MEM-02",
    name: "นางสาวพรทิพย์ ข้าวดี",
    roleGroup: "MEMBER",
    roleTitle: "สมาชิกกลุ่ม (คนที่ 2)",
    phone: "089-411-1002",
    rai: 12,
    ngan: 2,
    decimalRai: 12.5,
    riceVariety: "KDML105",
    plotName: "แปลงเมล็ดพันธุ์ ม.9 โซน A2",
    historySummary: "เตรียมดินมาตรฐาน • ปักดำมะลิ 105 • ตรวจความบริสุทธิ์เมล็ดพันธุ์ระยะออกรวง",
    issueStatus: "ปลอดปัญหา",
    issueDetail: "ไม่มีโรคและแมลงรบกวน",
    verifiedForSale: true
  },
  {
    id: "M-06",
    code: "TL-MEM-03",
    name: "นายบุญมี ศรีสุวรรณ",
    roleGroup: "MEMBER",
    roleTitle: "สมาชิกกลุ่ม (คนที่ 3)",
    phone: "089-411-1003",
    rai: 14,
    ngan: 0,
    decimalRai: 14.0,
    riceVariety: "RD6",
    plotName: "แปลงเมล็ดพันธุ์ ม.9 โซน A3",
    historySummary: "ไถเตรียมดิน • ปลูกข้าวเหนียว กข6 • ทำความสะอาดคันนาและร่องน้ำ",
    issueStatus: "แก้ไขแล้ว",
    issueDetail: "พบหอยเชอรี่กัดกินต้นกล้าช่วงแรก เก็บทำลายและใช้กากชาควบคุมเรียบร้อย",
    verifiedForSale: true
  },
  {
    id: "M-07",
    code: "TL-MEM-04",
    name: "นางบัวผัน ปันสุข",
    roleGroup: "MEMBER",
    roleTitle: "สมาชิกกลุ่ม (คนที่ 4)",
    phone: "089-411-1004",
    rai: 10,
    ngan: 0,
    decimalRai: 10.0,
    riceVariety: "RD79",
    plotName: "แปลงเมล็ดพันธุ์ ม.9 โซน A4",
    historySummary: "เตรียมแปลงนา • หว่านข้าว กข79 • บันทึกการใส่ปุ๋ยและดูแลน้ำครบทุกช่วง",
    issueStatus: "ปลอดปัญหา",
    issueDetail: "เจริญเติบโตดีเยี่ยม ผลผลิตต่อไร่สูง",
    verifiedForSale: true
  },
  {
    id: "M-08",
    code: "TL-MEM-05",
    name: "นายทวีศักดิ์ ทองคำ",
    roleGroup: "MEMBER",
    roleTitle: "สมาชิกกลุ่ม (คนที่ 5)",
    phone: "089-411-1005",
    rai: 11,
    ngan: 2,
    decimalRai: 11.5,
    riceVariety: "RICEBERRY",
    plotName: "แปลงเกษตรอินทรีย์ ม.9 โซน A5",
    historySummary: "ใช้ปุ๋ยหมักชีวภาพ 100% • ปลูกข้าวไรซ์เบอร์รี่ปลอดสาร • ตรวจรับรองแปลงแล้ว",
    issueStatus: "ปลอดปัญหา",
    issueDetail: "ปลอดสารเคมีและไม่มีโรคแมลง",
    verifiedForSale: true
  },

  // เกษตรกรในเครือข่าย 20 คน
  { id: "F-01", code: "TL-FAR-01", name: "นายคำพัน บุญเรือง", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 1)", phone: "086-511-2001", rai: 9, ngan: 0, decimalRai: 9.0, riceVariety: "RD43", plotName: "แปลงทุ่งล้อมใต้ 1", historySummary: "บันทึกไถเตรียมดิน หว่านข้าว กข43 ใส่ปุ๋ยครั้งที่ 1 และ 2 ครบถ้วน", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหาโรคข้าว", verifiedForSale: true },
  { id: "F-02", code: "TL-FAR-02", name: "นางสมจิตร มิตรดี", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 2)", phone: "086-511-2002", rai: 7, ngan: 2, decimalRai: 7.5, riceVariety: "KDML105", plotName: "แปลงทุ่งล้อมใต้ 2", historySummary: "ปักดำข้าวขาวดอกมะลิ 105 กำจัดวัชพืชและใส่ปุ๋ยตามกำหนด", issueStatus: "แก้ไขแล้ว", issueDetail: "เคยขาดน้ำช่วงฝนทิ้งช่วง 5 วัน สูบน้ำจากคลองซอยเข้าแปลงแก้ไขแล้ว", verifiedForSale: true },
  { id: "F-03", code: "TL-FAR-03", name: "นายประเสริฐ เกษตรเจริญ", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 3)", phone: "086-511-2003", rai: 12, ngan: 0, decimalRai: 12.0, riceVariety: "RD6", plotName: "แปลงหนองบัว ม.9", historySummary: "ปลูกข้าวเหนียว กข6 ดูแลระดับน้ำและถอนข้าวปนแล้ว", issueStatus: "ปลอดปัญหา", issueDetail: "แปลงสมบูรณ์ดีมาก", verifiedForSale: true },
  { id: "F-04", code: "TL-FAR-04", name: "นายวิชัย ใจสู้", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 4)", phone: "086-511-2004", rai: 8, ngan: 0, decimalRai: 8.0, riceVariety: "RD43", plotName: "แปลงร่องเหมือง 1", historySummary: "หว่านน้ำตม กข43 บันทึกการใส่ปุ๋ยและตรวจโรคแมลงทุกสัปดาห์", issueStatus: "กำลังติดตาม", issueDetail: "พบเพลี้ยไฟเล็กน้อยบริเวณขอบแปลง กำลังฉีดพ่นสารสะเดาควบคุม", verifiedForSale: true },
  { id: "F-05", code: "TL-FAR-05", name: "นางมาลี ศรีบ้านทุ่ง", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 5)", phone: "086-511-2005", rai: 6, ngan: 2, decimalRai: 6.5, riceVariety: "KDML105", plotName: "แปลงร่องเหมือง 2", historySummary: "ดำนาหอมมะลิ 105 ใส่ปุ๋ยอินทรีย์ร่วมกับปุ๋ยเคมีตามเกณฑ์", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-06", code: "TL-FAR-06", name: "นายสุรพล คนขยัน", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 6)", phone: "086-511-2006", rai: 11, ngan: 0, decimalRai: 11.0, riceVariety: "RD79", plotName: "แปลงดอนแก้ว ม.9", historySummary: "ปลูกข้าว กข79 บันทึกวันหว่าน วันใส่ปุ๋ย และวันระบายน้ำก่อนเกี่ยว", issueStatus: "ปลอดปัญหา", issueDetail: "รวงข้าวสมบูรณ์พร้อมเก็บเกี่ยว", verifiedForSale: true },
  { id: "F-07", code: "TL-FAR-07", name: "นายสมหมาย สายชล", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 7)", phone: "086-511-2007", rai: 10, ngan: 2, decimalRai: 10.5, riceVariety: "RD6", plotName: "แปลงคลองหลวง 1", historySummary: "ปลูกข้าวเหนียว กข6 คัดพันธุ์ปน 2 รอบ", issueStatus: "แก้ไขแล้ว", issueDetail: "พบหญ้าข้าวนกขึ้นแซม ถอนกำจัดออกหมดแล้ว", verifiedForSale: true },
  { id: "F-08", code: "TL-FAR-08", name: "นางรำไพ ใฝ่ดี", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 8)", phone: "086-511-2008", rai: 5, ngan: 0, decimalRai: 5.0, riceVariety: "RICEBERRY", plotName: "แปลงอินทรีย์ริมคลอง", historySummary: "ปลูกข้าวไรซ์เบอร์รี่อินทรีย์ บันทึกการดูแลครบทุกสัปดาห์", issueStatus: "ปลอดปัญหา", issueDetail: "ปลอดโรคแมลง 100%", verifiedForSale: true },
  { id: "F-09", code: "TL-FAR-09", name: "นายอุดม สมบูรณ์", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 9)", phone: "086-511-2009", rai: 13, ngan: 0, decimalRai: 13.0, riceVariety: "RD43", plotName: "แปลงทุ่งกว้าง ม.9", historySummary: "ไถเตรียมดินด้วยรถไถกลุ่ม หว่าน กข43 บำรุงปุ๋ยครบ", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-10", code: "TL-FAR-10", name: "นายนิคม ร่มเย็น", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 10)", phone: "086-511-2010", rai: 8, ngan: 2, decimalRai: 8.5, riceVariety: "KDML105", plotName: "แปลงนาต้นขาม", historySummary: "ปลูกขาวดอกมะลิ 105 บันทึกประวัติการทำนาในระบบสม่ำเสมอ", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-11", code: "TL-FAR-11", name: "นางจันทรา พาสุข", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 11)", phone: "086-511-2011", rai: 6, ngan: 0, decimalRai: 6.0, riceVariety: "RD6", plotName: "แปลงนาฝั่งตะวันออก 1", historySummary: "ปักดำข้าวเหนียว กข6 ดูแลน้ำและปุ๋ยครบถ้วน", issueStatus: "แก้ไขแล้ว", issueDetail: "น้ำท่วมขังหลังพายุฝน เปิดทางระบายน้ำออกทันเวลา ต้นข้าวปลอดภัย", verifiedForSale: true },
  { id: "F-12", code: "TL-FAR-12", name: "นายกิตติ มีโชค", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 12)", phone: "086-511-2012", rai: 9, ngan: 2, decimalRai: 9.5, riceVariety: "RD79", plotName: "แปลงนาฝั่งตะวันออก 2", historySummary: "ปลูกข้าว กข79 ตรวจสอบคุณภาพเมล็ดพันธุ์ร่วมกับรองประธานวัชรา", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-13", code: "TL-FAR-13", name: "นายธงชัย ไทยเจริญ", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 13)", phone: "086-511-2013", rai: 7, ngan: 0, decimalRai: 7.0, riceVariety: "RD43", plotName: "แปลงนาหนองเต่า 1", historySummary: "หว่านข้าว กข43 บันทึกตารางงานทำนาครบ", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-14", code: "TL-FAR-14", name: "นางสายหยุด สุดใจ", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 14)", phone: "086-511-2014", rai: 5, ngan: 2, decimalRai: 5.5, riceVariety: "KDML105", plotName: "แปลงนาหนองเต่า 2", historySummary: "ปลูกข้าวหอมมะลิ 105 ถอนข้าวดีดและพันธุ์ปนแล้ว", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-15", code: "TL-FAR-15", name: "นายมนัส พัฒนา", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 15)", phone: "086-511-2015", rai: 10, ngan: 0, decimalRai: 10.0, riceVariety: "RD6", plotName: "แปลงนาท่าข้าม 1", historySummary: "ปลูกข้าวเหนียว กข6 บันทึกการใส่ปุ๋ยและดูแลน้ำ", issueStatus: "กำลังติดตาม", issueDetail: "เฝ้าระวังโรคไหม้คอรวงช่วงอากาศชื้น พ่นไตรโคเดอร์มาป้องกันแล้ว", verifiedForSale: true },
  { id: "F-16", code: "TL-FAR-16", name: "นายสมพร ดอนมูล", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 16)", phone: "086-511-2016", rai: 8, ngan: 0, decimalRai: 8.0, riceVariety: "RD43", plotName: "แปลงนาท่าข้าม 2", historySummary: "ปลูกข้าว กข43 บันทึกกิจกรรมครบทุกขั้นตอน", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-17", code: "TL-FAR-17", name: "นางวรรณา นาดี", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 17)", phone: "086-511-2017", rai: 6, ngan: 2, decimalRai: 6.5, riceVariety: "KDML105", plotName: "แปลงนาท้ายหมู่บ้าน 1", historySummary: "ดำนาขาวดอกมะลิ 105 ดูแลความสะอาดแปลงสม่ำเสมอ", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-18", code: "TL-FAR-18", name: "นายอนุชา พาเจริญ", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 18)", phone: "086-511-2018", rai: 9, ngan: 0, decimalRai: 9.0, riceVariety: "RD79", plotName: "แปลงนาท้ายหมู่บ้าน 2", historySummary: "ปลูกข้าว กข79 บันทึกประวัติเตรียมพร้อมขายโรงสี", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-19", code: "TL-FAR-19", name: "นายเฉลิม เสริมสุข", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 19)", phone: "086-511-2019", rai: 7, ngan: 2, decimalRai: 7.5, riceVariety: "RD6", plotName: "แปลงนาสันป่าสัก 1", historySummary: "ปลูกข้าวเหนียว กข6 ใส่ปุ๋ยและกำจัดวัชพืชตามบันทึก", issueStatus: "ปลอดปัญหา", issueDetail: "ไม่มีปัญหา", verifiedForSale: true },
  { id: "F-20", code: "TL-FAR-20", name: "นางกัลยา ผาสุก", roleGroup: "FARMER", roleTitle: "เกษตรกร (คนที่ 20)", phone: "086-511-2020", rai: 6, ngan: 0, decimalRai: 6.0, riceVariety: "RICEBERRY", plotName: "แปลงนาสันป่าสัก 2", historySummary: "ปลูกข้าวไรซ์เบอร์รี่อินทรีย์ ผ่านการตรวจแปลงโดยประธานอานุก", issueStatus: "ปลอดปัญหา", issueDetail: "ปลอดโรคและแมลง", verifiedForSale: true }
];

// Keep compatibility alias
const communityMembers = defaultCommunityRoster;

// 3.5 พาเลทสีเกษตรกรรมและฟังก์ชันกำหนดสีประจำตัวเจ้าของแปลงนา (Agricultural Plot Color Palette)
const OWNER_PALETTE = [
  '#059669', // 0: เขียวมรกต (Emerald Green - นายอานุก M-02)
  '#2563eb', // 1: น้ำเงินคราม (Royal Blue - นายวัชรา M-03)
  '#d97706', // 2: เหลืองทองอำพัน (Golden Amber - นายสมศักดิ์ M-04)
  '#7c3aed', // 3: ม่วงอเมทิสต์ (Purple Amethyst - น.ส.พรทิพย์ M-05)
  '#e11d48', // 4: แดงกุหลาบ (Rose Crimson - นายบุญมี M-06)
  '#0d9488', // 5: เขียวหัวเป็ด (Deep Teal - นางบัวผัน M-07)
  '#ea580c', // 6: ส้มแสด (Tangerine Orange - นายทวีศักดิ์ M-08)
  '#16a34a', // 7: เขียวหยก (Jade Green - นายคำพัน F-01)
  '#0284c7', // 8: ฟ้าคราม (Sky Blue - นางสมจิตร F-02)
  '#c026d3', // 9: ม่วงบานเย็น (Orchid Fuchsia - นายประเสริฐ F-03)
  '#a16207', // 10: ทองสัมฤทธิ์เข้ม (Deep Bronze - นายวิชัย F-04)
  '#4f46e5', // 11: ครามเข้ม (Deep Indigo - นางมาลี F-05)
  '#15803d', // 12: เขียวป่าไม้ (Forest Green - นายสุรพล F-06)
  '#9333ea', // 13: ม่วงลาเวนเดอร์ (Lavender Violet - นายสมหมาย F-07)
  '#0891b2', // 14: ฟ้าทะเลลึก (Dark Cyan - นางรำไพ F-08)
  '#b91c1c'  // 15: แดงชาด (Ruby Red - นายอุดม F-09)
];

const AGRICULTURAL_PALETTE = [
  { id: "emerald", color: "#059669", stroke: "#047857", name: "เขียวมรกต (กข43)" },
  { id: "blue",    color: "#2563eb", stroke: "#1d4ed8", name: "น้ำเงินคราม (มะลิ 105)" },
  { id: "amber",   color: "#d97706", stroke: "#b45309", name: "เหลืองทองอำพัน (กข6)" },
  { id: "purple",  color: "#7c3aed", stroke: "#6d28d9", name: "ม่วงอเมทิสต์" },
  { id: "rose",    color: "#e11d48", stroke: "#be123c", name: "แดงกุหลาบ" },
  { id: "teal",    color: "#0d9488", stroke: "#0f766e", name: "เขียวหัวเป็ด" },
  { id: "orange",  color: "#ea580c", stroke: "#c2410c", name: "ส้มแสด" },
  { id: "jade",    color: "#16a34a", stroke: "#15803d", name: "เขียวหยก" },
  { id: "sky",     color: "#0284c7", stroke: "#0369a1", name: "ฟ้าคราม" },
  { id: "fuchsia", color: "#c026d3", stroke: "#a21caf", name: "ม่วงบานเย็น" },
  { id: "bronze",  color: "#a16207", stroke: "#854d0e", name: "ทองสัมฤทธิ์" },
  { id: "indigo",  color: "#4f46e5", stroke: "#4338ca", name: "ครามเข้ม (ไรซ์เบอร์รี่)" }
];

function getOwnerDefaultColor(memberIdOrName) {
  if (!memberIdOrName) return OWNER_PALETTE[0];

  const specificMap = {
    "M-01": "#047857",
    "M-02": "#059669",
    "M-03": "#2563eb",
    "M-04": "#d97706",
    "M-05": "#7c3aed",
    "M-06": "#e11d48",
    "M-07": "#0d9488",
    "M-08": "#ea580c",
    "F-01": "#16a34a",
    "F-02": "#0284c7",
    "F-03": "#c026d3",
    "F-04": "#ca8a04",
    "F-05": "#4f46e5",
    "F-06": "#15803d",
    "F-07": "#9333ea",
    "F-08": "#0891b2",
    "F-09": "#b91c1c",
    "F-10": "#059669",
    "F-11": "#2563eb",
    "F-12": "#d97706",
    "F-13": "#7c3aed",
    "F-14": "#e11d48",
    "F-15": "#0d9488",
    "F-16": "#ea580c",
    "F-17": "#16a34a",
    "F-18": "#0284c7",
    "F-19": "#c026d3",
    "F-20": "#ca8a04"
  };

  const str = String(memberIdOrName).trim();
  if (specificMap[str]) return specificMap[str];

  // Match against defaultCommunityRoster if present
  if (typeof defaultCommunityRoster !== 'undefined' && Array.isArray(defaultCommunityRoster)) {
    const member = defaultCommunityRoster.find(m =>
      m.id === str ||
      m.code === str ||
      (m.name && (str.includes(m.name) || m.name.includes(str)))
    );
    if (member && specificMap[member.id]) {
      return specificMap[member.id];
    }
  }

  // Deterministic fallback hash across OWNER_PALETTE
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % OWNER_PALETTE.length;
  return OWNER_PALETTE[index];
}

// 4. ข้อมูลแปลงนาบนแผนที่ดาวเทียม (GIS Plots ของกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 - 10 แปลงต่อเนื่อง)
const defaultPlots = [
  // 1. แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)
  {
    id: "plot-01",
    memberId: "M-02",
    userId: "usr-president",
    ownerName: "นายอานุก (ประธานกลุ่ม)",
    ownerRole: "ประธานกลุ่ม",
    name: "แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)",
    color: "#059669",
    strokeColor: "#047857",
    fillOpacity: 0.35,
    riceVariety: "RD43",
    startDate: "2026-10-01",
    terrain: "FLAT",
    points: [
      [18.2360, 100.1875],
      [18.2382, 100.1875],
      [18.2382, 100.1908],
      [18.2360, 100.1908]
    ],
    areaSqm: 29600,
    decimalRai: 18.50,
    rai: 18,
    ngan: 2,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80"
  },
  // 2. แปลงรองประธานวัชรา (คลองซอย 2)
  {
    id: "plot-02",
    memberId: "M-03",
    userId: "usr-vp",
    ownerName: "นายวัชรา เดชอุปการ (รองประธาน)",
    ownerRole: "รองประธานกลุ่ม",
    name: "แปลงรองประธานวัชรา (คลองซอย 2)",
    color: "#2563eb",
    strokeColor: "#1d4ed8",
    fillOpacity: 0.35,
    riceVariety: "KDML105",
    startDate: "2026-10-05",
    terrain: "FLAT",
    points: [
      [18.2386, 100.1912],
      [18.2405, 100.1912],
      [18.2405, 100.1940],
      [18.2386, 100.1940]
    ],
    areaSqm: 25600,
    decimalRai: 16.00,
    rai: 16,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80"
  },
  // 3. แปลงสมาชิกสมศักดิ์ (โซน A1)
  {
    id: "plot-03",
    memberId: "M-04",
    userId: "usr-mem1",
    ownerName: "นายสมศักดิ์ รักษ์ทุ่งล้อม (สมาชิก 1/5)",
    ownerRole: "สมาชิกกลุ่ม",
    name: "แปลงเมล็ดพันธุ์ ม.9 โซน A1",
    color: "#d97706",
    strokeColor: "#b45309",
    fillOpacity: 0.35,
    riceVariety: "RD43",
    startDate: "2026-10-08",
    terrain: "FLAT",
    points: [
      [18.2332, 100.1885],
      [18.2352, 100.1885],
      [18.2352, 100.1912],
      [18.2332, 100.1912]
    ],
    areaSqm: 24000,
    decimalRai: 15.00,
    rai: 15,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80"
  },
  // 4. แปลงเกษตรกรคำพัน (ทุ่งล้อมใต้ 1)
  {
    id: "plot-04",
    memberId: "F-01",
    userId: "usr-far1",
    ownerName: "นายคำพัน บุญเรือง (เกษตรกร 1/20)",
    ownerRole: "เกษตรกร",
    name: "แปลงทุ่งล้อมใต้ 1 (นายคำพัน)",
    color: "#16a34a",
    strokeColor: "#15803d",
    fillOpacity: 0.35,
    riceVariety: "RD43",
    startDate: "2026-10-10",
    terrain: "FLAT",
    points: [
      [18.2310, 100.1915],
      [18.2328, 100.1915],
      [18.2328, 100.1938],
      [18.2310, 100.1938]
    ],
    areaSqm: 14400,
    decimalRai: 9.00,
    rai: 9,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80"
  },
  // 5. แปลงสมาชิกพรทิพย์ (โซน A2)
  {
    id: "plot-05",
    memberId: "M-05",
    userId: "usr-mem2",
    ownerName: "นางสาวพรทิพย์ ข้าวดี (สมาชิก 2/5)",
    ownerRole: "สมาชิกกลุ่ม",
    name: "แปลงเมล็ดพันธุ์ ม.9 โซน A2",
    color: "#7c3aed",
    strokeColor: "#6d28d9",
    fillOpacity: 0.35,
    riceVariety: "KDML105",
    startDate: "2026-10-09",
    terrain: "FLAT",
    points: [
      [18.2354, 100.1915],
      [18.2375, 100.1915],
      [18.2375, 100.1935],
      [18.2354, 100.1935]
    ],
    areaSqm: 20000,
    decimalRai: 12.50,
    rai: 12,
    ngan: 2,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80"
  },
  // 6. แปลงสมาชิกบุญมี (โซน A3)
  {
    id: "plot-06",
    memberId: "M-06",
    userId: "usr-mem3",
    ownerName: "นายบุญมี ศรีสุวรรณ (สมาชิก 3/5)",
    ownerRole: "สมาชิกกลุ่ม",
    name: "แปลงเมล็ดพันธุ์ ม.9 โซน A3",
    color: "#e11d48",
    strokeColor: "#be123c",
    fillOpacity: 0.35,
    riceVariety: "RD6",
    startDate: "2026-10-06",
    terrain: "FLAT",
    points: [
      [18.2385, 100.1872],
      [18.2408, 100.1872],
      [18.2408, 100.1898],
      [18.2385, 100.1898]
    ],
    areaSqm: 22400,
    decimalRai: 14.00,
    rai: 14,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80"
  },
  // 7. แปลงสมาชิกทวีศักดิ์ (แปลงอินทรีย์ A5)
  {
    id: "plot-07",
    memberId: "M-08",
    userId: "usr-mem5",
    ownerName: "นายทวีศักดิ์ ทองคำ (สมาชิก 5/5)",
    ownerRole: "สมาชิกกลุ่ม",
    name: "แปลงเกษตรอินทรีย์ ม.9 โซน A5",
    color: "#ea580c",
    strokeColor: "#c2410c",
    fillOpacity: 0.35,
    riceVariety: "RICEBERRY",
    startDate: "2026-10-11",
    terrain: "FLAT",
    points: [
      [18.2330, 100.1855],
      [18.2350, 100.1855],
      [18.2350, 100.1878],
      [18.2330, 100.1878]
    ],
    areaSqm: 18400,
    decimalRai: 11.50,
    rai: 11,
    ngan: 2,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=600&q=80"
  },
  // 8. แปลงเกษตรกรสมจิตร (ทุ่งล้อมใต้ 2)
  {
    id: "plot-08",
    memberId: "F-02",
    userId: "usr-far2",
    ownerName: "นางสมจิตร มิตรดี (เกษตรกร 2/20)",
    ownerRole: "เกษตรกร",
    name: "แปลงทุ่งล้อมใต้ 2 (นางสมจิตร)",
    color: "#0284c7",
    strokeColor: "#0369a1",
    fillOpacity: 0.35,
    riceVariety: "KDML105",
    startDate: "2026-10-12",
    terrain: "FLAT",
    points: [
      [18.2290, 100.1910],
      [18.2308, 100.1910],
      [18.2308, 100.1932],
      [18.2290, 100.1932]
    ],
    areaSqm: 12000,
    decimalRai: 7.50,
    rai: 7,
    ngan: 2,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80"
  },
  // 9. แปลงเกษตรกรประเสริฐ (หนองบัว ม.9)
  {
    id: "plot-09",
    memberId: "F-03",
    userId: "usr-far3",
    ownerName: "นายประเสริฐ เกษตรเจริญ (เกษตรกร 3/20)",
    ownerRole: "เกษตรกร",
    name: "แปลงหนองบัว ม.9 (นายประเสริฐ)",
    color: "#c026d3",
    strokeColor: "#a21caf",
    fillOpacity: 0.35,
    riceVariety: "RD6",
    startDate: "2026-10-07",
    terrain: "FLAT",
    points: [
      [18.2355, 100.1835],
      [18.2378, 100.1835],
      [18.2378, 100.1860],
      [18.2355, 100.1860]
    ],
    areaSqm: 19200,
    decimalRai: 12.00,
    rai: 12,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80"
  },
  // 10. แปลงเกษตรกรวิชัย (ร่องเหมือง 1)
  {
    id: "plot-10",
    memberId: "F-04",
    userId: "usr-far4",
    ownerName: "นายวิชัย ใจสู้ (เกษตรกร 4/20)",
    ownerRole: "เกษตรกร",
    name: "แปลงร่องเหมือง 1 (นายวิชัย)",
    color: "#ca8a04",
    strokeColor: "#a16207",
    fillOpacity: 0.35,
    riceVariety: "RD43",
    startDate: "2026-10-14",
    terrain: "FLAT",
    points: [
      [18.2325, 100.1945],
      [18.2345, 100.1945],
      [18.2345, 100.1968],
      [18.2325, 100.1968]
    ],
    areaSqm: 12800,
    decimalRai: 8.00,
    rai: 8,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80"
  }
];

// 5. หมุดโรงสีข้าว และ บริการชุมชน (รถไถ, รถดูดข้าว, รถเกี่ยว, โดรน/ลานตาก พร้อมรูปภาพและราคา/ชั่วโมง ในส่วนอธิบาย)
const defaultMapPins = [
  {
    id: "pin-mill-01",
    category: "MILL",
    categoryLabel: "โรงสีข้าว",
    name: "โรงสีข้าวชุมชนบ้านทุ่งล้อม ม.9",
    owner: "คณะกรรมการกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม",
    phone: "081-234-5601",
    lat: 18.2375,
    lng: 100.1862,
    priceRate: "กข43: 12,000 บ./ตัน | มะลิ105: 15,400 บ./ตัน | กข6: 13,600 บ./ตัน",
    priceUnit: "บาท/ตัน (ความชื้น 15%)",
    description: "รับซื้อเมล็ดพันธุ์และข้าวเปลือกจากสมาชิกและเกษตรกรบ้านทุ่งล้อม ม.9 ให้ราคาพิเศษเพิ่ม +200 บาท/ตัน สำหรับแปลงที่มี 'ตัวเช็คประวัติการปลูก' จากทางกลุ่ม มีเครื่องวัดความชื้นและตาชั่งดิจิทัลมาตรฐาน",
    photo: createPinPhotoSvg("#065f46", "#047857", "🏭", "โรงสีข้าวชุมชนบ้านทุ่งล้อม ม.9", "รับซื้อข้าวเปลือก & เมล็ดพันธุ์ • ให้ราคาพิเศษสมาชิกกลุ่ม")
  },
  {
    id: "pin-mill-02",
    category: "MILL",
    categoryLabel: "โรงสีข้าว",
    name: "โรงสีเจริญผลธัญญะ (ท่ารับซื้อใหญ่)",
    owner: "เฮียเจริญ ธัญญะกิจ",
    phone: "089-888-7711",
    lat: 18.2412,
    lng: 100.1955,
    priceRate: "กข43: 11,850 บ./ตัน | มะลิ105: 15,300 บ./ตัน | กข79: 11,250 บ./ตัน",
    priceUnit: "บาท/ตัน",
    description: "รับซื้อข้าวเปลือกทุกสายพันธุ์ จ่ายเงินสดและโอนทันทีหน้าลาน มีลานตากและรถตักบริการ เปิดรับซื้อทุกวัน 07:00 - 18:00 น.",
    photo: createPinPhotoSvg("#1e3a8a", "#1d4ed8", "🏭", "โรงสีเจริญผลธัญญะ", "รับซื้อข้าวเปลือกทุกพันธุ์ • จ่ายเงินสดหน้าลานทันที")
  },
  {
    id: "pin-mill-03",
    category: "MILL",
    categoryLabel: "โรงสีข้าว",
    name: "จุดรับซื้อสหกรณ์การเกษตรทุ่งล้อม",
    owner: "สหกรณ์การเกษตรประจำตำบล",
    phone: "054-511-889",
    lat: 18.2305,
    lng: 100.1850,
    priceRate: "กข43: 11,900 บ./ตัน | ไรซ์เบอร์รี่: 20,600 บ./ตัน | กข6: 13,550 บ./ตัน",
    priceUnit: "บาท/ตัน",
    description: "รับซื้อข้าวเปลือกตามราคากลางและรับฝากตากลดความชื้น ตรวจสอบใบรับรองประวัติการปลูกของกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
    photo: createPinPhotoSvg("#0f766e", "#0d9488", "🌾", "จุดรับซื้อสหกรณ์การเกษตร", "ราคามาตรฐาน • รับรองประวัติกลุ่มเมล็ดพันธุ์ ม.9")
  },
  {
    id: "pin-srv-01",
    category: "TRACTOR",
    categoryLabel: "รถไถรับจ้าง",
    name: "รถไถคูโบต้า L5018 - ลุงคำ บ้านทุ่งล้อม ม.9",
    owner: "นายคำ มีสุข",
    phone: "081-777-4512",
    lat: 18.2355,
    lng: 100.1895,
    priceRate: "450 บาท / ชั่วโมง",
    priceUnit: "บาท/ชั่วโมง",
    description: "บริการไถดะ ไถแปร ตีเทือก และปั่นโรตารี่ปรับหน้าดินแปลงนาด้วยระบบเลเซอร์ เครื่องยนต์ 50 แรงม้า งานละเอียดคันนาไม่พัง ราคาสมาชิกกลุ่ม 450 บาท/ชั่วโมง",
    photo: createPinPhotoSvg("#b45309", "#d97706", "🚜", "รถไถคูโบต้า L5018 - ลุงคำ ม.9", "ไถดะ • ไถแปร • ตีเทือก • อัตราค่าบริการ 450 บาท/ชั่วโมง")
  },
  {
    id: "pin-srv-02",
    category: "TRACTOR",
    categoryLabel: "รถไถรับจ้าง",
    name: "รถไถฟอร์ด 6610 งานหนัก - ช่างเอก ทุ่งล้อม",
    owner: "นายเอกชัย ใจกล้า",
    phone: "086-332-1199",
    lat: 18.2392,
    lng: 100.1890,
    priceRate: "550 บาท / ชั่วโมง",
    priceUnit: "บาท/ชั่วโมง",
    description: "รับไถบุกเบิกดินแข็ง ดันปรับระดับหน้าดิน ยกร่อง และซ่อมแซมคันนาขนาดใหญ่ มีผาน 3 และผาน 7 พร้อมใบมีดดันดินหน้า ราคา 550 บาท/ชั่วโมง",
    photo: createPinPhotoSvg("#9a3412", "#ea580c", "🚜", "รถไถฟอร์ด 6610 - ช่างเอก ม.9", "ไถบุกเบิก • ปรับหน้าดิน • ดันคันนา • 550 บาท/ชั่วโมง")
  },
  {
    id: "pin-srv-03",
    category: "SUCTION",
    categoryLabel: "รถดูดข้าว",
    name: "รถดูดข้าวเปลือก & คัดทำความสะอาด - พี่พงษ์ ม.9",
    owner: "นายพงษ์ศักดิ์ รักงาน",
    phone: "089-555-3210",
    lat: 18.2342,
    lng: 100.1922,
    priceRate: "600 บาท / ชั่วโมง",
    priceUnit: "บาท/ชั่วโมง",
    description: "บริการรถดูดข้าวเปลือกจากลานตากขึ้นรถบรรทุกหรือขึ้นยุ้งฉาง พร้อมตะแกรงร่อนฝุ่นและข้าวลีบในตัว ถนอมเมล็ดพันธุ์ไม่ให้แตกหัก อัตรา 600 บาท/ชั่วโมง",
    photo: createPinPhotoSvg("#4338ca", "#6366f1", "🚛", "รถดูดข้าวเปลือก - พี่พงษ์ ม.9", "ดูดข้าวขึ้นยุ้ง/รถพ่วง • ถนอมเมล็ดพันธุ์ • 600 บาท/ชั่วโมง")
  },
  {
    id: "pin-srv-04",
    category: "SUCTION",
    categoryLabel: "รถดูดข้าว",
    name: "รถดูดข้าวแรงดันสูงเคลื่อนที่เร็ว - ทีมหนุ่มทุ่งล้อม",
    owner: "นายนพดล คนบ้านทุ่ง",
    phone: "082-441-9080",
    lat: 18.2320,
    lng: 100.1898,
    priceRate: "550 บาท / ชั่วโมง",
    priceUnit: "บาท/ชั่วโมง",
    description: "รถดูดข้าวเปลือกท่ออ่อนยาวพิเศษ 30 เมตร เข้าถึงยุ้งฉางในซอยแคบและหน้าแปลงนาได้สะดวก ดูดไว ประหยัดแรงงาน ราคา 550 บาท/ชั่วโมง",
    photo: createPinPhotoSvg("#6d28d9", "#7c3aed", "🌀", "รถดูดข้าวเคลื่อนที่ - ทีมหนุ่มทุ่งล้อม", "ท่อยาว 30 เมตร เข้าซอยแคบได้ • 550 บาท/ชั่วโมง")
  },
  {
    id: "pin-srv-05",
    category: "OTHER",
    categoryLabel: "รถเกี่ยว/บริการอื่นๆ",
    name: "รถเกี่ยวข้าวเป่าตู้สะอาด (สำหรับแปลงเมล็ดพันธุ์) - เสี่ยชัย",
    owner: "นายวันชัย เจริญผล",
    phone: "081-992-8877",
    lat: 18.2368,
    lng: 100.1932,
    priceRate: "700 บาท / ชั่วโมง",
    priceUnit: "บาท/ชั่วโมง",
    description: "รถเกี่ยวข้าวคูโบต้า DC-70G เป่าล้างตู้สะอาดทุกครั้งก่อนเปลี่ยนแปลง เพื่อป้องกันเมล็ดพันธุ์ปนเปื้อน มาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 ราคา 700 บาท/ชั่วโมง",
    photo: createPinPhotoSvg("#be123c", "#e11d48", "🌾", "รถเกี่ยวข้าวเป่าตู้สะอาด - เสี่ยชัย", "ป้องกันเมล็ดพันธุ์ปน • มาตรฐานกลุ่ม ม.9 • 700 บาท/ชั่วโมง")
  }
];

// Helper to get stage-matched default proof photo for farming activity logs
function getStageDefaultProofPhoto(stageText) {
  const s = String(stageText || '');
  if (s.includes('เตรียมดิน') || s.includes('ไถ')) {
    return createPinPhotoSvg("#78350f", "#b45309", "🚜", "หลักฐานระยะเตรียมแปลงนา", "ไถดะ • ไถแปร • ปรับหน้าดินแปลงนา");
  }
  if (s.includes('ปลูก') || s.includes('หว่าน') || s.includes('ปักดำ') || s.includes('กล้า')) {
    return createPinPhotoSvg("#065f46", "#10b981", "🌱", "หลักฐานระยะกล้า / แตกกอ", "หว่านเมล็ดพันธุ์ / ปักดำต้นกล้ามาตรฐาน");
  }
  if (s.includes('พันธุ์ปน') || s.includes('ออกรวง') || s.includes('ตั้งท้อง') || s.includes('บำรุง')) {
    return createPinPhotoSvg("#047857", "#059669", "🌾", "หลักฐานระยะตั้งท้อง / ออกรวง", "ใส่ปุ๋ยบำรุง & เดินตรวจตัดพันธุ์ปน (Roguing)");
  }
  if (s.includes('เก็บเกี่ยว') || s.includes('ระบายน้ำ')) {
    return createPinPhotoSvg("#92400e", "#d97706", "🌾", "หลักฐานระยะก่อนเก็บเกี่ยว / เก็บเกี่ยว", "ระบายน้ำ & ตรวจความสุกแก่ก่อนส่งโรงสี");
  }
  return createPinPhotoSvg("#115e59", "#0d9488", "📸", "หลักฐานการดูแลแปลงนา", "บันทึกภาพหลักฐานการทำนา บ้านทุ่งล้อม ม.9");
}

// 6. รายการบันทึกการทำนา (Activity Logs - แก้ปัญหาลืมบันทึกในการทำนาว่าจะทำอะไร + มีรูปหลักฐานการทำนา)
const defaultActivityLogs = [
  { id: "log-01", plotId: "plot-01", date: "2026-10-01", stage: "เตรียมดิน", title: "ไถดะและไถแปรตากดิน 7 วัน ปรับระดับหน้าดินให้สม่ำเสมอ", note: "ใช้รถไถลุงคำ ม.9 (450 บ./ชม.) ดินร่วนซุยดีมาก", done: true, by: "นายอานุก (ประธานกลุ่ม)", photoUrl: createPinPhotoSvg("#78350f", "#b45309", "🚜", "เตรียมแปลง: ไถดะ-ไถแปรตากดิน 7 วัน", "แปลงต้นแบบประธานอานุก • 1 ต.ค. 2569") },
  { id: "log-02", plotId: "plot-01", date: "2026-10-08", stage: "ปลูก/หว่านเมล็ดพันธุ์", title: "หว่านเมล็ดพันธุ์ข้าว กข43 คัดเกรดความงอก 95% อัตรา 15 กก./ไร่", note: "เมล็ดพันธุ์ชั้นพันธุ์ขยายของกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9", done: true, by: "นายอานุก (ประธานกลุ่ม)", photoUrl: createPinPhotoSvg("#065f46", "#10b981", "🌱", "กล้า/แตกกอ: หว่านเมล็ดพันธุ์ กข43", "อัตรา 15 กก./ไร่ ความงอก 95% • 8 ต.ค. 2569") },
  { id: "log-03", plotId: "plot-01", date: "2026-10-20", stage: "ดูแลน้ำและวัชพืช", title: "ตรวจระดับน้ำในแปลงและกำจัดวัชพืชริมคันนา", note: "ไม่พบหญ้าข้าวนกและข้าวดีด", done: true, by: "นายอานุก (ประธานกลุ่ม)", photoUrl: createPinPhotoSvg("#0f766e", "#14b8a6", "💧", "ดูแลระดับน้ำ & กำจัดวัชพืชริมคันนา", "ปลอดหญ้าข้าวนกและข้าวดีด • 20 ต.ค. 2569") },
  { id: "log-04", plotId: "plot-01", date: "2026-10-25", stage: "บำรุงต้นข้าว", title: "ใส่ปุ๋ยบำรุงระยะแตกกอ และฉีดพ่นน้ำหมักชีวภาพป้องกันแมลง", note: "ต้นข้าวเขียวสม่ำเสมอ แตกกอดี", done: true, by: "นายอานุก (ประธานกลุ่ม)", photoUrl: createPinPhotoSvg("#15803d", "#22c55e", "🌿", "ระยะแตกกอ: ใส่ปุ๋ย & พ่นน้ำหมักชีวภาพ", "ต้นข้าวเขียวสม่ำเสมอ แตกกอดี • 25 ต.ค. 2569") },
  { id: "log-05", plotId: "plot-01", date: "2026-11-15", stage: "ตรวจตัดพันธุ์ปน", title: "เดินสำรวจถอนต้นข้าวพันธุ์ปน (Roguing) ครั้งที่ 1 ระยะออกดอก", note: "เพื่อความบริสุทธิ์ของเมล็ดพันธุ์ก่อนนำไปขาย", done: true, by: "นายอานุก & รองประธานวัชรา", photoUrl: createPinPhotoSvg("#047857", "#059669", "🌾", "ตั้งท้อง/รวง: ถอนพันธุ์ปน (Roguing)", "รับรองความบริสุทธิ์เมล็ดพันธุ์ • 15 พ.ย. 2569") },
  { id: "log-06", plotId: "plot-01", date: "2026-12-05", stage: "ก่อนเก็บเกี่ยว", title: "ระบายน้ำออกจากแปลงนา 10 วันก่อนเกี่ยว เพื่อให้ข้าวสุกแก่พร้อมกัน", note: "เตรียมจองรถเกี่ยวเป่าตู้สะอาดและรถดูดข้าว", done: false, by: "นายอานุก (ประธานกลุ่ม)", photoUrl: createPinPhotoSvg("#92400e", "#d97706", "🌾", "เก็บเกี่ยว: ระบายน้ำ 10 วันก่อนเกี่ยว", "เตรียมรถเกี่ยวเป่าตู้สะอาด • 5 ธ.ค. 2569") },

  { id: "log-07", plotId: "plot-02", date: "2026-10-05", stage: "เตรียมดิน", title: "ไถกลบตอซังและตีเทือกแปลงคลองซอย 2", note: "หมักตอซังเพิ่มอินทรียวัตถุ", done: true, by: "นายวัชรา เดชอุปการ", photoUrl: createPinPhotoSvg("#78350f", "#b45309", "🚜", "เตรียมแปลง: ไถกลบตอซังคลองซอย 2", "นายวัชรา เดชอุปการ • 5 ต.ค. 2569") },
  { id: "log-08", plotId: "plot-02", date: "2026-10-12", stage: "ปลูก/ปักดำ", title: "ปักดำต้นกล้าข้าวขาวดอกมะลิ 105 อายุกล้า 25 วัน", note: "ระยะปักดำ 25x25 ซม. ง่ายต่อการเดินตรวจพันธุ์ปน", done: true, by: "นายวัชรา เดชอุปการ", photoUrl: createPinPhotoSvg("#065f46", "#10b981", "🌱", "กล้า/แตกกอ: ปักดำขาวดอกมะลิ 105", "ระยะปักดำ 25x25 ซม. • 12 ต.ค. 2569") },
  { id: "log-09", plotId: "plot-02", date: "2026-10-28", stage: "บำรุงต้นข้าว", title: "ใส่ปุ๋ยบำรุงครั้งที่ 1 และตรวจโรคใบจุดสีน้ำตาล", note: "พ่นไตรโคเดอร์มาควบคุมเรียบร้อย", done: true, by: "นายวัชรา เดชอุปการ", photoUrl: createPinPhotoSvg("#047857", "#059669", "🌾", "ตั้งท้อง/รวง: ใส่ปุ๋ย & พ่นไตรโคเดอร์มา", "แปลงคลองซอย 2 ปลอดโรค • 28 ต.ค. 2569") },

  { id: "log-10", plotId: "plot-03", date: "2026-10-08", stage: "เตรียมดิน & หว่าน", title: "ไถเตรียมดินและหว่านเมล็ดพันธุ์ กข43 แปลงโซน A1", note: "ความงอกสม่ำเสมอทั่วแปลง", done: true, by: "นายสมศักดิ์ รักษ์ทุ่งล้อม", photoUrl: createPinPhotoSvg("#78350f", "#b45309", "🚜", "เตรียมแปลง & หว่าน กข43 โซน A1", "นายสมศักดิ์ รักษ์ทุ่งล้อม • 8 ต.ค. 2569") },
  { id: "log-11", plotId: "plot-03", date: "2026-10-26", stage: "ดูแลแปลง", title: "ใส่ปุ๋ยระยะแตกกอและตรวจเช็คแมลงศัตรูข้าว", note: "แปลงปลอดโรคและแมลง", done: true, by: "นายสมศักดิ์ รักษ์ทุ่งล้อม", photoUrl: createPinPhotoSvg("#065f46", "#10b981", "🌱", "กล้า/แตกกอ: ใส่ปุ๋ยบำรุงแปลงโซน A1", "ปลอดโรคและแมลง • 26 ต.ค. 2569") },

  { id: "log-12", plotId: "plot-04", date: "2026-10-10", stage: "เตรียมดิน & หว่าน", title: "ไถแปรและหว่านเมล็ดพันธุ์ กข43 แปลงทุ่งล้อมใต้ 1", note: "บันทึกไว้กันลืมตามระบบกลุ่ม", done: true, by: "นายคำพัน บุญเรือง", photoUrl: createPinPhotoSvg("#78350f", "#b45309", "🚜", "เตรียมแปลง & หว่าน กข43 ทุ่งล้อมใต้ 1", "นายคำพัน บุญเรือง • 10 ต.ค. 2569") }
];

// 7. ประวัติการแจ้งปัญหาการปลูกข้าว (Crop Issues - ดูว่าแปลงไหนมีปัญหาอะไรบ้าง)
const defaultCropIssues = [
  {
    id: "iss-01",
    plotId: "plot-02",
    plotName: "แปลงรองประธานวัชรา (คลองซอย 2)",
    ownerName: "นายวัชรา เดชอุปการ (รองประธาน)",
    date: "2026-10-24",
    issueType: "โรคใบจุดสีน้ำตาล",
    severity: "ต่ำ",
    status: "แก้ไขแล้ว",
    detail: "พบจุดสีน้ำตาลที่ปลายใบข้าวบริเวณมุมแปลงทิศเหนือ ประมาณ 1 งาน",
    solution: "ฉีดพ่นเชื้อราไตรโคเดอร์มาและเสริมปุ๋ยโพแทสเซียม ปัจจุบันใบข้าวแตกใหม่เขียวสมบูรณ์หายขาดแล้ว"
  },
  {
    id: "iss-02",
    plotId: "plot-03",
    plotName: "แปลงเมล็ดพันธุ์ ม.9 โซน A3 (นายบุญมี)",
    ownerName: "นายบุญมี ศรีสุวรรณ (สมาชิก 3/5)",
    date: "2026-10-18",
    issueType: "หอยเชอรี่กัดกินต้นกล้า",
    severity: "ปานกลาง",
    status: "แก้ไขแล้ว",
    detail: "หอยเชอรี่เข้ามาทางท่อรับน้ำ กัดกินต้นกล้าแหว่งประมาณ 2 งาน",
    solution: "ใส่ตาข่ายกั้นท่อน้ำเข้า เก็บไข่หอยทำลาย และซ่อมแซมปักดำต้นกล้าเสริมครบแล้ว"
  },
  {
    id: "iss-03",
    plotId: "plot-04",
    plotName: "แปลงร่องเหมือง 1 (นายวิชัย เกษตรกร 4/20)",
    ownerName: "นายวิชัย ใจสู้ (เกษตรกร 4/20)",
    date: "2026-10-28",
    issueType: "เพลี้ยไฟระยะแตกกอ",
    severity: "ปานกลาง",
    status: "กำลังติดตาม",
    detail: "ปลายใบข้าวม้วนเหี่ยวช่วงแดดจัดและฝนทิ้งช่วง",
    solution: "สูบน้ำเข้าแปลงให้ท่วมยอดสั้นๆ และพ่นสารสกัดสะเดา รองประธานวัชราเข้าตรวจติดตามผล"
  },
  {
    id: "iss-04",
    plotId: "plot-01",
    plotName: "แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)",
    ownerName: "นายอานุก (ประธานกลุ่ม)",
    date: "2026-10-27",
    issueType: "ตรวจสุขภาพแปลงประจำเดือน",
    severity: "ปกติ",
    status: "ปลอดปัญหา",
    detail: "ตรวจสอบทั่วแปลง 18 ไร่ 2 งาน ไม่พบโรคใบไหม้ ไม่พบเพลี้ยกระโดดสีน้ำตาล และไม่มีข้าวดีดปน",
    solution: "ผ่านเกณฑ์มาตรฐานแปลงเมล็ดพันธุ์คุณภาพสูง พร้อมออกใบเช็คประวัติขายข้าว"
  }
];

// 8. กระดานแบ่งปันข้อมูลในการทำนา (Knowledge Sharing & Discussion Feed Posts)
const defaultKnowledgePosts = [
  {
    id: "post-01",
    authorId: "usr-president",
    author: "นายอานุก (ประธานกลุ่ม)",
    authorAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    authorRole: "PRESIDENT",
    roleBadge: "ประธานกลุ่ม",
    farmLocation: "แปลงต้นแบบทุ่งล้อมเหนือ (18.5 ไร่ • กข43)",
    date: "28 ต.ค. 2569",
    timestamp: 1793176200000,
    category: "เมล็ดพันธุ์",
    topic: "เทคนิคการถอนพันธุ์ปน (Roguing) เพื่อให้ขายข้าวได้ราคาพิเศษ",
    content: "พี่น้องสมาชิกและเกษตรกรทั้ง 20 ท่านครับ ช่วงข้าวเริ่มออกรวงให้เดินตรวจแปลงตอนเช้าตรู่ สังเกตต้นที่สูงกว่าปกติหรือคอรวงสีต่างจากพันธุ์หลัก ให้ถอนออกทั้งกอ แล้วอย่าลืมกดบันทึกในหน้า 'บันทึกการทำนา' ด้วยนะครับ เวลาไปขายที่โรงสีเปิดหน้า 'ตัวเช็คขายข้าว' ให้เถ้าแก่ดูจะได้บวกเพิ่มอีกตันละ 200 บาทครับ",
    image: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
    likes: 24,
    likedBy: ["usr-vp", "usr-mem1"],
    comments: [
      {
        id: "cmt-01-01",
        authorId: "usr-vp",
        author: "นายวัชรา เดชอุปการ",
        authorAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
        authorRole: "VICE_PRESIDENT",
        roleBadge: "รองประธานกลุ่ม",
        farmLocation: "แปลงคลองซอย 2 ม.9",
        content: "รับทราบครับท่านประธาน แปลงคลองซอย 2 เดินตัดพันธุ์ปนรอบแรกเรียบร้อย รวงสม่ำเสมอดีมากครับ",
        date: "28 ต.ค. 2569",
        timestamp: 1793179800000,
        likes: 5,
        likedBy: ["usr-president"]
      },
      {
        id: "cmt-01-02",
        authorId: "usr-far1",
        author: "นายคำพัน บุญเรือง",
        authorAvatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80",
        authorRole: "FARMER",
        roleBadge: "เกษตรกร (1/20)",
        farmLocation: "แปลงทุ่งล้อมใต้ 1",
        content: "แปลงทุ่งล้อมใต้ของผม กข43 รวงเริ่มโน้มแล้ว บ่ายนี้จะพาลูกชายลงเดินสำรวจตามแนวคันนาครับ",
        date: "28 ต.ค. 2569",
        timestamp: 1793181600000,
        likes: 3,
        likedBy: []
      }
    ]
  },
  {
    id: "post-02",
    authorId: "usr-vp",
    author: "นายวัชรา เดชอุปการ",
    authorAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
    authorRole: "VICE_PRESIDENT",
    roleBadge: "รองประธานกลุ่ม",
    farmLocation: "แปลงคลองซอย 2 (16.0 ไร่ • มะลิ 105)",
    date: "27 ต.ค. 2569",
    timestamp: 1793089800000,
    category: "โรคพืช",
    topic: "วิธีรับมือเพลี้ยไฟและโรคใบจุดช่วงฝนทิ้งช่วงแบบประหยัดต้นทุน",
    content: "ช่วงสัปดาห์นี้แดดจัดสลับฝนแล้ง แปลงไหนพบปลายใบม้วนจากเพลี้ยไฟ อย่าเพิ่งซื้อยาแพงๆ นะครับ ให้สูบน้ำเข้าแปลงระดับ 5 ซม. ร่วมกับพ่นน้ำหมักสะเดาตอนเย็น 16:30 น. ผมลองที่แปลงคลองซอย 2 แล้วได้ผลดีมาก ใบใหม่แทงยอดสวยครับ",
    image: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80",
    likes: 19,
    likedBy: ["usr-president"],
    comments: [
      {
        id: "cmt-02-01",
        authorId: "usr-mem1",
        author: "นายสมศักดิ์ รักษ์ทุ่งล้อม",
        authorAvatar: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80",
        authorRole: "MEMBER",
        roleBadge: "สมาชิกกลุ่ม (1/5)",
        farmLocation: "แปลงเมล็ดพันธุ์ ม.9 โซน A1",
        content: "ขอบคุณรองประธานมากครับ กำลังสังเกตเห็นปลายใบม้วนพอดี เย็นนี้จะรีบทำตามสูตรเลยครับ",
        date: "27 ต.ค. 2569",
        timestamp: 1793093400000,
        likes: 2,
        likedBy: []
      }
    ]
  },
  {
    id: "post-03",
    authorId: "usr-mem1",
    author: "นายสมศักดิ์ รักษ์ทุ่งล้อม",
    authorAvatar: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80",
    authorRole: "MEMBER",
    roleBadge: "สมาชิกกลุ่ม (1/5)",
    farmLocation: "แปลงเมล็ดพันธุ์ ม.9 โซน A1 (15.0 ไร่)",
    date: "26 ต.ค. 2569",
    timestamp: 1793003400000,
    category: "เครื่องจักร",
    topic: "แนะนำคิวรถไถลุงคำ & รถดูดข้าวพี่พงษ์ ในแผนที่บริการชุมชน",
    content: "ผมเพิ่งเรียกใช้บริการรถดูดข้าวของพี่พงษ์ (600 บ./ชม.) ที่ปักหมุดอยู่ในหน้าแผนที่ งานไวมากครับ เมล็ดพันธุ์ไม่แตกเลย ส่วนใครจะเตรียมแปลงรอบหน้าดูเบอร์รถไถลุงคำ (450 บ./ชม.) ในหมุดแผนที่ได้นะครับ",
    image: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80",
    likes: 15,
    likedBy: [],
    comments: []
  }
];

// 8.1 คลังภาพตัวอย่างสำหรับโพสต์และแปลงนา (Curated Farm Sample Gallery & Media Utilities)
const SAMPLE_FARM_ASSETS = [
  {
    id: "sample-01",
    title: "แปลงต้นกล้าข้าว กข43",
    subtitle: "ระยะกล้าเขียวขจี แปลงทุ่งล้อมเหนือ",
    url: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=200&q=80",
    category: "เมล็ดพันธุ์"
  },
  {
    id: "sample-02",
    title: "รวงข้าวหอมมะลิ 105 ระยะสุกแก่",
    subtitle: "รวงสีทองพร้อมเก็บเกี่ยว เมล็ดพันธุ์บริสุทธิ์",
    url: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=200&q=80",
    category: "เมล็ดพันธุ์"
  },
  {
    id: "sample-03",
    title: "การตรวจตัดข้าวพันธุ์ปน (Roguing)",
    subtitle: "มาตรฐานแปลงผลิตเมล็ดพันธุ์ กลุ่ม ม.9",
    url: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=200&q=80",
    category: "โรคพืช"
  },
  {
    id: "sample-04",
    title: "รถไถตีเทือกปรับระดับเลเซอร์",
    subtitle: "บริการเตรียมดินชุมชนลุงคำ ม.9",
    url: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=200&q=80",
    category: "เครื่องจักร"
  },
  {
    id: "sample-05",
    title: "แปลงนาข้าวไรซ์เบอร์รี่อินทรีย์",
    subtitle: "ตรวจแปลงปลอดสารเคมี โซน A5",
    url: "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=200&q=80",
    category: "ทั่วไป"
  },
  {
    id: "sample-06",
    title: "ประชุมกลุ่มวิสาหกิจเมล็ดพันธุ์",
    subtitle: "วางแผนปฏิทินปลูกและราคารับซื้อประจำปี",
    url: "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?auto=format&fit=crop&w=200&q=80",
    category: "ราคาตลาด"
  }
];

function getSampleFarmImages() {
  return SAMPLE_FARM_ASSETS;
}

// สร้างภาพ SVG จำลองทุ่งนาสำหรับแสดงผลออฟไลน์ (Zero-fail fallback)
function createFallbackFarmSvg(title, subtitle = "", bgHex = "#065F46", accentHex = "#047857") {
  const safeTitle = String(title || "แปลงนาบ้านทุ่งล้อม ม.9").replace(/[<>&]/g, "");
  const safeSubtitle = String(subtitle || "วิสาหกิจชุมชนกลุ่มเมล็ดพันธุ์ข้าว").replace(/[<>&]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgHex}"/>
        <stop offset="100%" stop-color="${accentHex}"/>
      </linearGradient>
    </defs>
    <rect width="600" height="360" rx="16" fill="url(#bg)"/>
    <path d="M0,260 Q150,210 300,250 T600,230 L600,360 L0,360 Z" fill="rgba(255,255,255,0.12)"/>
    <path d="M0,290 Q200,250 400,285 T600,270 L600,360 L0,360 Z" fill="rgba(255,255,255,0.18)"/>
    <circle cx="510" cy="80" r="45" fill="#FDE047" opacity="0.85"/>
    <text x="36" y="80" font-size="44">🌾</text>
    <text x="36" y="240" fill="#FFFFFF" font-family="'Noto Sans Thai', sans-serif" font-size="26" font-weight="bold">${safeTitle}</text>
    <text x="36" y="278" fill="rgba(255,255,255,0.85)" font-family="'Noto Sans Thai', sans-serif" font-size="18">${safeSubtitle}</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

// ดึงภาพโปรไฟล์จำลองตามบทบาทสมาชิก
function getFarmerAvatar(roleOrName) {
  const str = String(roleOrName || '').toUpperCase();
  if (str.includes('PRESIDENT') || str.includes('ประธาน') && !str.includes('รอง')) {
    return "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80";
  }
  if (str.includes('VICE') || str.includes('รองประธาน') || str.includes('วัชรา')) {
    return "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80";
  }
  if (str.includes('MEMBER') || str.includes('สมศักดิ์') || str.includes('สมาชิก')) {
    return "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80";
  }
  if (str.includes('FARMER') || str.includes('คำพัน') || str.includes('เกษตรกร')) {
    return "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80";
  }
  if (str.includes('ADMIN') || str.includes('แอดมิน')) {
    return "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80";
  }
  return "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80";
}

// ย่อขนาดรูปภาพผ่าน HTML5 Canvas เพื่อป้องกัน LocalStorage เกินโควต้า 5MB
function compressImageToDataUrl(file, maxWidth = 800, quality = 0.75) {
  return new Promise((resolve, reject) => {
    if (!file) {
      return reject(new Error('ไฟล์ที่เลือกไม่ใช่รูปภาพ'));
    }
    if (file.type && !file.type.startsWith('image/')) {
      return reject(new Error('ไฟล์ที่เลือกไม่ใช่รูปภาพ'));
    }

    const FileReaderClass = (typeof FileReader !== 'undefined') ? FileReader : (typeof window !== 'undefined' && window.FileReader ? window.FileReader : null);
    if (!FileReaderClass) {
      return reject(new Error('เบราว์เซอร์ไม่รองรับ FileReader'));
    }

    const reader = new FileReaderClass();
    reader.onerror = () => reject(new Error('เกิดข้อผิดพลาดในการอ่านไฟล์'));
    reader.onload = (e) => {
      const ImageClass = (typeof Image !== 'undefined') ? Image : (typeof window !== 'undefined' && window.Image ? window.Image : null);
      if (!ImageClass) {
        return resolve(e.target.result);
      }

      const img = new ImageClass();
      img.onerror = () => reject(new Error('เกิดข้อผิดพลาดในการโหลดรูปภาพ'));
      img.onload = () => {
        let width = img.width || 800;
        let height = img.height || 600;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxWidth) {
            width = Math.round((width * maxWidth) / height);
            height = maxWidth;
          }
        }

        let canvas;
        if (typeof document !== 'undefined' && document.createElement) {
          canvas = document.createElement('canvas');
        } else if (typeof HTMLCanvasElement !== 'undefined') {
          canvas = new HTMLCanvasElement();
        } else if (typeof window !== 'undefined' && window.HTMLCanvasElement) {
          canvas = new window.HTMLCanvasElement();
        }

        if (!canvas || !canvas.getContext) {
          return resolve(e.target.result);
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// 9. WMO Weather Code Map (สำหรับวิเคราะห์สถานะฝนตก และ ฝนแล้ง)
const wmoWeatherMap = {
  0: { title: "ท้องฟ้าแจ่มใส (ไม่มีฝน)", icon: "☀️", rainState: "DRY", reason: "ไม่มีฝนตก อากาศแห้ง เหมาะกับการตากข้าวเปลือก แต่ควรตรวจระดับน้ำในแปลงป้องกันฝนแล้ง" },
  1: { title: "ท้องฟ้าโปร่ง แดดดี", icon: "🌤️", rainState: "DRY", reason: "ไม่มีฝน สังเคราะห์แสงดี หากฝนไม่ตกติดต่อกันหลายวันควรเช็คความชื้นดิน" },
  2: { title: "มีเมฆบางส่วน", icon: "⛅", rainState: "NORMAL", reason: "สภาพอากาศปกติ อุณหภูมิเหมาะสมต่อการเจริญเติบโตของต้นข้าว" },
  3: { title: "มีเมฆมาก", icon: "☁️", rainState: "NORMAL", reason: "เมฆปกคลุม ลดการระเหยของน้ำในแปลงนาได้ดี" },
  45: { title: "มีหมอกยามเช้า", icon: "🌫️", rainState: "NORMAL", reason: "ความชื้นในอากาศสูง ควรระวังโรคเชื้อราในระยะออกรวง" },
  48: { title: "หมอกและน้ำค้างแรง", icon: "🌫️", rainState: "NORMAL", reason: "น้ำค้างเกาะใบข้าว ควรรอให้ใบแห้งก่อนลงตรวจแปลง" },
  51: { title: "ฝนละอองโปรยปราย", icon: "🌦️", rainState: "RAIN", reason: "มีฝนตกเล็กน้อย ช่วยเพิ่มความชื้นในแปลงนา" },
  53: { title: "ฝนตกปานกลาง", icon: "🌧️", rainState: "RAIN", reason: "สถานะฝนตก: ควรงดตากข้าวกลางแจ้งและชะลอการสูบน้ำเข้าแปลง" },
  55: { title: "ฝนตกต่อเนื่อง", icon: "🌧️", rainState: "RAIN", reason: "สถานะฝนตก: มีน้ำฝนเติมเข้าแปลงเพียงพอ ประหยัดค่าสูบน้ำ" },
  61: { title: "ฝนตกกระจาย", icon: "🌧️", rainState: "RAIN", reason: "สถานะฝนตก: ควรตรวจดูคันนาและทางระบายน้ำ" },
  63: { title: "ฝนตกปานกลางถึงหนัก", icon: "🌧️", rainState: "RAIN", reason: "สถานะฝนตก: ระวังน้ำล้นคันนาในแปลงที่ลุ่ม" },
  65: { title: "ฝนตกหนักมาก", icon: "⛈️", rainState: "HEAVY_RAIN", reason: "สถานะฝนตกหนัก: เปิดทางระบายน้ำป้องกันต้นข้าวจมน้ำ" },
  80: { title: "ฝนฟ้าคะนองกระจาย", icon: "🌦️", rainState: "RAIN", reason: "สถานะฝนตกฟ้าคะนอง: งดนำข้าวออกตาก" },
  81: { title: "ฝนฟ้าคะนองปานกลาง", icon: "⛈️", rainState: "HEAVY_RAIN", reason: "สถานะฝนตกหนักและลมแรง: ระวังต้นข้าวระยะออกรวงล้ม" },
  82: { title: "พายุฝนฟ้าคะนองรุนแรง", icon: "⛈️", rainState: "HEAVY_RAIN", reason: "พายุฝนตกหนัก: ตรวจสอบร่องระบายน้ำรอบแปลงนา" },
  95: { title: "พายุฝนฟ้าคะนอง", icon: "⛈️", rainState: "HEAVY_RAIN", reason: "ฝนตกฟ้าคะนอง งดปฏิบัติงานกลางแจ้ง" }
};

// 10. Date Formatting Helper
function formatThaiDate(dateObj) {
  if (!dateObj || isNaN(dateObj.getTime())) return "-";
  const thaiMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const d = dateObj.getDate();
  const m = thaiMonths[dateObj.getMonth()];
  const y = dateObj.getFullYear() + 543;
  return `${d} ${m} ${y}`;
}

// 11. Global State & LocalStorage Persistence (v2 keys for Ban Thung Lom M.9)
let registeredUsers = [];
let userPlots = [];
let activePlotId = null;
let communityRoster = [];
let mapPins = [];
let activityLogs = [];
let cropIssues = [];
let knowledgePosts = [];
let riceMarketData = {};
let pendingApprovals = [];

// รายการรออนุมัติเริ่มต้น (เมื่อเกษตรกรปักหมุดหรืออัปโหลดรูปเข้าเว็บ/โปรไฟล์ ต้องผ่านหัวหน้า รองประธาน แอดมิน หรือสมาชิกอนุมัติก่อน)
const defaultPendingApprovals = [
  {
    id: "req-pin-01",
    type: "PIN_UPLOAD",
    status: "PENDING",
    requesterId: "usr-far1",
    requesterName: "นายคำพัน บุญเรือง",
    requesterRole: "FARMER",
    requesterRoleLabel: "เกษตรกร (1/20)",
    createdAt: "29 ต.ค. 2569 • 18:30 น.",
    title: "ขอปักหมุดบริการ: รถไถเดินตาม & เครื่องสูบน้ำลุงคำพัน ม.9",
    priceRate: "350 บาท/ชั่วโมง",
    description: "รับสูบน้ำเข้าแปลงนาและไถคราดย่อยดินในโซนทุ่งล้อมใต้ ราคา 350 บาท/ชั่วโมง พร้อมสายส่งน้ำยาว 100 เมตร",
    photo: createFallbackFarmSvg("รถไถ & สูบน้ำลุงคำพัน", "350 บาท/ชั่วโมง • รออนุมัติขึ้นแผนที่", "#d97706", "#b45309"),
    pinPayload: {
      id: "pin-pending-01",
      category: "TRACTOR",
      categoryLabel: "รถไถรับจ้าง",
      name: "รถไถเดินตาม & เครื่องสูบน้ำลุงคำพัน ม.9",
      owner: "นายคำพัน บุญเรือง",
      phone: "086-511-2001",
      lat: 18.2335,
      lng: 100.1890,
      priceRate: "350 บาท/ชั่วโมง",
      priceUnit: "บาท/ชั่วโมง",
      description: "รับสูบน้ำเข้าแปลงนาและไถคราดย่อยดินในโซนทุ่งล้อมใต้ ราคา 350 บาท/ชั่วโมง พร้อมสายส่งน้ำยาว 100 เมตร",
      photo: createFallbackFarmSvg("รถไถ & สูบน้ำลุงคำพัน", "350 บาท/ชั่วโมง • บ้านทุ่งล้อม ม.9", "#d97706", "#b45309"),
      approvalStatus: "APPROVED"
    }
  },
  {
    id: "req-photo-02",
    type: "PROFILE_PHOTO",
    status: "PENDING",
    requesterId: "usr-far1",
    requesterName: "นายคำพัน บุญเรือง",
    requesterRole: "FARMER",
    requesterRoleLabel: "เกษตรกร (1/20)",
    targetPlotId: "plot-04",
    targetMemberId: "M-09",
    createdAt: "29 ต.ค. 2569 • 19:15 น.",
    title: "ขออัปโหลดรูปภาพเข้าโปรไฟล์แปลงนา: แปลงทุ่งล้อมใต้ 1 (9 ไร่)",
    priceRate: "อัปเดตรูปโปรไฟล์แปลงนา",
    description: "อัปโหลดภาพถ่ายแปลงข้าว กข6 ระยะแตกกอเพื่อแสดงในการ์ดโปรไฟล์แปลงนาบนแผนที่รวม",
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80"
  }
];

// Helper to compute geodesic area in sq.m. and scale polygon points around centroid to match target areaSqm
function computePolygonAreaSqm(latLngs) {
  if (!latLngs || latLngs.length < 3) return 0;
  const R = 6378137;
  let area = 0;
  const len = latLngs.length;
  for (let i = 0; i < len; i++) {
    const p1 = latLngs[i];
    const p2 = latLngs[(i + 1) % len];
    const x1 = p1[1] * Math.PI / 180;
    const y1 = p1[0] * Math.PI / 180;
    const x2 = p2[1] * Math.PI / 180;
    const y2 = p2[0] * Math.PI / 180;
    area += (x2 - x1) * (2 + Math.sin(y1) + Math.sin(y2));
  }
  return Math.abs(area * R * R / 2.0);
}

function scalePolygonPointsToAreaSqm(points, targetAreaSqm) {
  if (!Array.isArray(points) || points.length < 3 || !targetAreaSqm || targetAreaSqm <= 0) {
    return points;
  }
  let scaled = points.map(pt => [Number(pt[0]), Number(pt[1])]);
  for (let pass = 0; pass < 3; pass++) {
    const currentArea = computePolygonAreaSqm(scaled);
    if (currentArea <= 0) break;
    const ratio = targetAreaSqm / currentArea;
    if (Math.abs(ratio - 1) < 0.00001) break;
    const factor = Math.sqrt(ratio);
    const cLat = scaled.reduce((s, p) => s + p[0], 0) / scaled.length;
    const cLng = scaled.reduce((s, p) => s + p[1], 0) / scaled.length;
    scaled = scaled.map(pt => [
      Number((cLat + (pt[0] - cLat) * factor).toFixed(8)),
      Number((cLng + (pt[1] - cLng) * factor).toFixed(8))
    ]);
  }
  return scaled;
}

function initLocalStorage() {
  // Users
  const sUsers = localStorage.getItem('thunglom_users_v2');
  if (!sUsers) {
    localStorage.setItem('thunglom_users_v2', JSON.stringify(defaultUsers));
    registeredUsers = JSON.parse(JSON.stringify(defaultUsers));
  } else {
    try {
      registeredUsers = JSON.parse(sUsers);
      if (!Array.isArray(registeredUsers)) {
        registeredUsers = JSON.parse(JSON.stringify(defaultUsers));
      }
    } catch (e) {
      registeredUsers = JSON.parse(JSON.stringify(defaultUsers));
    }
  }

  // Plots
  const sPlots = localStorage.getItem('thunglom_plots_v2');
  if (!sPlots) {
    localStorage.setItem('thunglom_plots_v2', JSON.stringify(defaultPlots));
    userPlots = JSON.parse(JSON.stringify(defaultPlots));
  } else {
    try {
      userPlots = JSON.parse(sPlots);
      if (!Array.isArray(userPlots)) {
        userPlots = JSON.parse(JSON.stringify(defaultPlots));
      }
    } catch (e) {
      userPlots = JSON.parse(JSON.stringify(defaultPlots));
    }
    // Backward-compatible migration: assign default color, visibility, and manual lock attributes if missing
    let migrated = false;
    userPlots.forEach(p => {
      if (!p.color) {
        const ownerColor = getOwnerDefaultColor(p.memberId || p.ownerName);
        p.color = ownerColor;
        p.strokeColor = p.strokeColor || ownerColor;
        p.fillOpacity = (p.fillOpacity !== undefined) ? p.fillOpacity : 0.35;
        migrated = true;
      }
      if (!p.historyVisibility) {
        p.historyVisibility = 'PUBLIC_ALL';
        migrated = true;
      }
      if (typeof p.lockFrameOnManualSize !== 'boolean') {
        p.lockFrameOnManualSize = false;
        migrated = true;
      }
      if (typeof p.manualSizeNote !== 'string') {
        p.manualSizeNote = '';
        migrated = true;
      }
    });
    if (migrated) {
      localStorage.setItem('thunglom_plots_v2', JSON.stringify(userPlots));
    }
  }

  // Calibrate polygon points so every plot's boundary frame (กรอบแปลง) matches its exact rai/ngan/wah (areaSqm)
  // UNLESS the user explicitly locked the boundary frame (lockFrameOnManualSize === true)
  let plotsCalibrated = false;
  userPlots.forEach(p => {
    if (!p.historyVisibility) p.historyVisibility = 'PUBLIC_ALL';
    if (typeof p.lockFrameOnManualSize !== 'boolean') p.lockFrameOnManualSize = false;
    if (typeof p.manualSizeNote !== 'string') p.manualSizeNote = '';
    if (p.lockFrameOnManualSize === true) return;
    const expectedSqm = p.areaSqm || ((p.rai || 0) * 1600 + (p.ngan || 0) * 400 + (p.wah || 0) * 4);
    if (expectedSqm > 0 && Array.isArray(p.points) && p.points.length >= 3) {
      const actualSqm = computePolygonAreaSqm(p.points);
      if (Math.abs(actualSqm - expectedSqm) > 20) {
        p.points = scalePolygonPointsToAreaSqm(p.points, expectedSqm);
        p.areaSqm = expectedSqm;
        plotsCalibrated = true;
      }
    }
  });
  if (plotsCalibrated) {
    localStorage.setItem('thunglom_plots_v2', JSON.stringify(userPlots));
  }

  // Active Plot
  const savedActivePlotId = localStorage.getItem('thunglom_active_plot_v2');
  if (savedActivePlotId && userPlots.find(p => p.id === savedActivePlotId)) {
    activePlotId = savedActivePlotId;
  } else if (userPlots.length > 0) {
    activePlotId = userPlots[0].id;
    localStorage.setItem('thunglom_active_plot_v2', activePlotId);
  }

  // Community Roster (28 people)
  const sRoster = localStorage.getItem('thunglom_roster_v2');
  if (!sRoster) {
    localStorage.setItem('thunglom_roster_v2', JSON.stringify(defaultCommunityRoster));
    communityRoster = JSON.parse(JSON.stringify(defaultCommunityRoster));
  } else {
    try {
      communityRoster = JSON.parse(sRoster);
      if (!Array.isArray(communityRoster)) {
        communityRoster = JSON.parse(JSON.stringify(defaultCommunityRoster));
      }
    } catch (e) {
      communityRoster = JSON.parse(JSON.stringify(defaultCommunityRoster));
    }
  }
  communityRoster.forEach((m, idx) => {
    if (typeof m.likes !== 'number') m.likes = (idx % 6) + 4;
    if (!Array.isArray(m.likedBy)) m.likedBy = [];
    if (!m.historyVisibility) m.historyVisibility = 'PUBLIC_ALL';
  });

  // Map Pins (Mills, Tractors, Suction trucks, etc.)
  const sPins = localStorage.getItem('thunglom_pins_v2');
  if (!sPins) {
    localStorage.setItem('thunglom_pins_v2', JSON.stringify(defaultMapPins));
    mapPins = JSON.parse(JSON.stringify(defaultMapPins));
  } else {
    try {
      mapPins = JSON.parse(sPins);
      if (!Array.isArray(mapPins)) {
        mapPins = JSON.parse(JSON.stringify(defaultMapPins));
      }
    } catch (e) {
      mapPins = JSON.parse(JSON.stringify(defaultMapPins));
    }
  }

  // Activity Logs
  const sLogs = localStorage.getItem('thunglom_logs_v2');
  if (!sLogs) {
    localStorage.setItem('thunglom_logs_v2', JSON.stringify(defaultActivityLogs));
    activityLogs = JSON.parse(JSON.stringify(defaultActivityLogs));
  } else {
    try {
      activityLogs = JSON.parse(sLogs);
      if (!Array.isArray(activityLogs)) {
        activityLogs = JSON.parse(JSON.stringify(defaultActivityLogs));
      }
    } catch (e) {
      activityLogs = JSON.parse(JSON.stringify(defaultActivityLogs));
    }
  }
  activityLogs.forEach((log, idx) => {
    if (!log.photoUrl) {
      log.photoUrl = getStageDefaultProofPhoto(log.stage);
    }
    if (typeof log.likes !== 'number') {
      log.likes = (idx % 5) + 3;
    }
    if (!Array.isArray(log.likedBy)) {
      log.likedBy = [];
    }
    if (typeof log.isPublic !== 'boolean') {
      log.isPublic = true;
    }
  });

  // Crop Issues
  const sIssues = localStorage.getItem('thunglom_issues_v2');
  if (!sIssues) {
    localStorage.setItem('thunglom_issues_v2', JSON.stringify(defaultCropIssues));
    cropIssues = JSON.parse(JSON.stringify(defaultCropIssues));
  } else {
    try {
      cropIssues = JSON.parse(sIssues);
      if (!Array.isArray(cropIssues)) {
        cropIssues = JSON.parse(JSON.stringify(defaultCropIssues));
      }
    } catch (e) {
      cropIssues = JSON.parse(JSON.stringify(defaultCropIssues));
    }
  }
  cropIssues.forEach((iss, idx) => {
    if (typeof iss.likes !== 'number') iss.likes = (idx % 4) + 2;
    if (!Array.isArray(iss.likedBy)) iss.likedBy = [];
    if (!iss.targetAudience) iss.targetAudience = 'GROUP_ORG';
    if (!iss.targetLabel) {
      iss.targetLabel = iss.targetAudience === 'SYSTEM_ADMIN'
        ? 'แจ้งปัญหาระบบ / ข้อเสนอแนะถึงแอดมิน'
        : 'แจ้งปัญหาแปลงนาถึงกลุ่มเมล็ดพันธุ์ข้าว';
    }
    if (!iss.plotRaiInfo && iss.plotId) {
      const matchedPlot = userPlots.find(p => p.id === iss.plotId);
      if (matchedPlot) {
        iss.plotRaiInfo = `${matchedPlot.rai || 0} ไร่ ${matchedPlot.ngan || 0} งาน`;
      }
    }
  });

  // Knowledge Sharing Posts (Discussion Feed)
  const sPosts = localStorage.getItem('thunglom_posts_v2');
  if (sPosts === null) {
    localStorage.setItem('thunglom_posts_v2', JSON.stringify(defaultKnowledgePosts));
    knowledgePosts = JSON.parse(JSON.stringify(defaultKnowledgePosts));
  } else {
    try {
      knowledgePosts = JSON.parse(sPosts);
      if (!Array.isArray(knowledgePosts)) {
        knowledgePosts = JSON.parse(JSON.stringify(defaultKnowledgePosts));
      }
    } catch (e) {
      knowledgePosts = JSON.parse(JSON.stringify(defaultKnowledgePosts));
    }
  }

  // Backward-compatible schema normalization for community discussion feed
  knowledgePosts.forEach(post => {
    if (!Array.isArray(post.comments)) post.comments = [];
    if (!Array.isArray(post.likedBy)) post.likedBy = [];
    if (typeof post.likes !== 'number') post.likes = 0;
    if (!post.farmLocation) post.farmLocation = "บ้านทุ่งล้อม ม.9";
    if (!post.category) post.category = "ทั่วไป";
    if (!post.authorAvatar) post.authorAvatar = getFarmerAvatar(post.roleBadge || post.author);
  });

  // Rice Market Trends (Today & Tomorrow)
  const sMarket = localStorage.getItem('thunglom_market_v2');
  if (!sMarket) {
    localStorage.setItem('thunglom_market_v2', JSON.stringify(defaultRiceMarket));
    riceMarketData = JSON.parse(JSON.stringify(defaultRiceMarket));
  } else {
    try {
      riceMarketData = JSON.parse(sMarket);
      if (!riceMarketData || typeof riceMarketData !== 'object') {
        riceMarketData = JSON.parse(JSON.stringify(defaultRiceMarket));
      }
    } catch (e) {
      riceMarketData = JSON.parse(JSON.stringify(defaultRiceMarket));
    }
  }

  // Pending Approvals Queue (for Map Pins & Profile/Web Image Uploads)
  const sApprovals = localStorage.getItem('thunglom_approvals_v2');
  if (!sApprovals) {
    localStorage.setItem('thunglom_approvals_v2', JSON.stringify(defaultPendingApprovals));
    pendingApprovals = JSON.parse(JSON.stringify(defaultPendingApprovals));
  } else {
    try {
      pendingApprovals = JSON.parse(sApprovals);
      if (!Array.isArray(pendingApprovals)) {
        pendingApprovals = JSON.parse(JSON.stringify(defaultPendingApprovals));
      }
    } catch (e) {
      pendingApprovals = JSON.parse(JSON.stringify(defaultPendingApprovals));
    }
  }
}

function getActivePlot() {
  if (!userPlots || userPlots.length === 0) return null;
  return userPlots.find(p => p.id === activePlotId) || userPlots[0];
}

function safeSetLocalStorage(key, valueStr) {
  try {
    localStorage.setItem(key, valueStr);
    return true;
  } catch (err) {
    console.warn(`LocalStorage Quota Warning on key "${key}":`, err);
    if (typeof showToast === 'function') {
      showToast('พื้นที่จัดเก็บข้อมูลในเบราว์เซอร์ใกล้เต็ม ระบบได้บีบอัดข้อมูลเพื่อบันทึกต่อ', 'warn');
    }
    return false;
  }
}

function saveAllState() {
  safeSetLocalStorage('thunglom_plots_v2', JSON.stringify(userPlots));
  safeSetLocalStorage('thunglom_roster_v2', JSON.stringify(communityRoster));
  safeSetLocalStorage('thunglom_pins_v2', JSON.stringify(mapPins));
  safeSetLocalStorage('thunglom_logs_v2', JSON.stringify(activityLogs));
  safeSetLocalStorage('thunglom_issues_v2', JSON.stringify(cropIssues));
  safeSetLocalStorage('thunglom_posts_v2', JSON.stringify(knowledgePosts));
  safeSetLocalStorage('thunglom_market_v2', JSON.stringify(riceMarketData));
  safeSetLocalStorage('thunglom_approvals_v2', JSON.stringify(pendingApprovals));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    escapeHtml,
    safeSetLocalStorage,
    OWNER_PALETTE,
    AGRICULTURAL_PALETTE,
    getOwnerDefaultColor,
    defaultUsers,
    defaultRiceMarket,
    riceDatabase,
    defaultPlots,
    defaultCommunityRoster,
    communityMembers,
    defaultMapPins,
    defaultActivityLogs,
    defaultCropIssues,
    defaultKnowledgePosts,
    defaultPendingApprovals,
    SAMPLE_FARM_ASSETS,
    getSampleFarmImages,
    createPinPhotoSvg,
    getStageDefaultProofPhoto,
    createFallbackFarmSvg,
    getFarmerAvatar,
    compressImageToDataUrl,
    computePolygonAreaSqm,
    scalePolygonPointsToAreaSqm,
    formatThaiDate,
    wmoWeatherMap,
    initLocalStorage,
    getActivePlot,
    saveAllState
  };
}
