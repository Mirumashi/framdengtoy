/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   Central Agricultural Database & Default Storage Data
   ========================================================================== */

// 1. Initial Test Accounts
const defaultUsers = [
  {
    id: "usr-01",
    email: "somkhuan@huaima.org",
    password: "password123",
    fullName: "นายสมควร มีทรัพย์",
    phone: "081-234-5678",
    role: "FARMER",
    isVerified: true
  },
  {
    id: "usr-02",
    email: "boonsong@huaima.org",
    password: "password123",
    fullName: "กำนันบุญส่ง รักษ์ดิน",
    phone: "081-888-9999",
    role: "LEADER",
    isVerified: true
  },
  {
    id: "usr-03",
    email: "kanda@doae.go.th",
    password: "password123",
    fullName: "นส.กานดา สุขเกษม",
    phone: "086-555-4321",
    role: "ADVISOR",
    isVerified: true
  }
];

// 2. Initial Farm Plots with Real GPS Polygons (ห้วยม้า อ.เมือง จ.แพร่)
const defaultPlots = [
  {
    id: "plot-01",
    name: "แปลงนาม่อนหินแก้ว 1",
    riceVariety: "RD43",
    startDate: "2026-10-05",
    terrain: "FLAT",
    points: [
      [18.2350, 100.1880],
      [18.2370, 100.1880],
      [18.2370, 100.1910],
      [18.2350, 100.1910]
    ],
    areaSqm: 24000,
    decimalRai: 15.00,
    rai: 15,
    ngan: 0,
    wah: 0
  },
  {
    id: "plot-02",
    name: "แปลงนาม่อนหินแก้ว 2 (ทุ่งหนองม่วง)",
    riceVariety: "KDML105",
    startDate: "2026-10-12",
    terrain: "TERRACE",
    points: [
      [18.2385, 100.1915],
      [18.2400, 100.1915],
      [18.2400, 100.1930],
      [18.2385, 100.1930]
    ],
    areaSqm: 13600,
    decimalRai: 8.50,
    rai: 8,
    ngan: 2,
    wah: 0
  }
];

// 3. Rice Variety Knowledge Database & Live Market Benchmarks (กรมการค้าภายใน & สมาคมโรงสีข้าวไทย)
const riceDatabase = {
  RD43: {
    name: "ข้าว กข43 (RD43)",
    days: 100,
    fert1Formula: "46-0-0 หรือ 16-20-0",
    fert1KgPerRai: 20,
    fert2Formula: "15-15-15",
    fert2KgPerRai: 12,
    waterReqM3: 700,
    desc: "ข้าวดัชนีน้ำตาลปานกลางค่อนข้างต่ำ เหมาะกับการทำนาเปียกสลับแห้ง (AWD) สูงสุด",
    marketPrice: 11800,
    priceMin: 11000,
    priceMax: 12500,
    priceTrend: "▲ +150 บ./ตัน (ความต้องการสูง)",
    marketSource: "กรมการค้าภายใน (ความชื้น 15%)"
  },
  KDML105: {
    name: "ข้าวขาวดอกมะลิ 105",
    days: 120,
    fert1Formula: "16-20-0 หรือ 46-0-0",
    fert1KgPerRai: 25,
    fert2Formula: "15-15-15",
    fert2KgPerRai: 15,
    waterReqM3: 850,
    desc: "ข้าวหอมมะลิคุณภาพสูง ไวแสง ต้องระวังน้ำขังช่วงใกล้เก็บเกี่ยวเพื่อรักษากลิ่นหอม",
    marketPrice: 15200,
    priceMin: 14500,
    priceMax: 16500,
    priceTrend: "▲ +200 บ./ตัน (ตลาดส่งออกคึกคัก)",
    marketSource: "สมาคมโรงสีข้าวไทย (ความชื้น 15%)"
  },
  RD6: {
    name: "ข้าวเหนียว กข6",
    days: 130,
    fert1Formula: "16-20-0",
    fert1KgPerRai: 25,
    fert2Formula: "15-15-15",
    fert2KgPerRai: 15,
    waterReqM3: 900,
    desc: "ข้าวเหนียวพันธุ์ยอดนิยม ลำต้นสูง ต้องแกล้งข้าวเพื่อให้รากลึกป้องกันต้นล้ม",
    marketPrice: 13500,
    priceMin: 12800,
    priceMax: 14200,
    priceTrend: "► ทรงตัวสม่ำเสมอ",
    marketSource: "ตลาดกลางข้าวเปลือกภาคเหนือ"
  },
  RD79: {
    name: "ข้าว กข79",
    days: 115,
    fert1Formula: "46-0-0",
    fert1KgPerRai: 25,
    fert2Formula: "15-15-15",
    fert2KgPerRai: 15,
    waterReqM3: 750,
    desc: "ข้าวนุ่มไม่ไวแสง ให้ผลผลิตสูงถึง 800-1,000 กก./ไร่",
    marketPrice: 11200,
    priceMin: 10500,
    priceMax: 11800,
    priceTrend: "▲ +100 บ./ตัน (โรงสีรับซื้อต่อเนื่อง)",
    marketSource: "กรมการค้าภายใน (ความชื้น 15%)"
  },
  RICEBERRY: {
    name: "ข้าวไรซ์เบอร์รี่",
    days: 125,
    fert1Formula: "ปุ๋ยอินทรีย์ + 16-20-0",
    fert1KgPerRai: 20,
    fert2Formula: "15-15-15",
    fert2KgPerRai: 10,
    waterReqM3: 800,
    desc: "ข้าวโภชนาการสูง สารต้านอนุมูลอิสระ นิยมปลูกแบบปลอดสารเคมี",
    marketPrice: 20500,
    priceMin: 18000,
    priceMax: 24000,
    priceTrend: "▲ +300 บ./ตัน (กลุ่มคนรักสุขภาพ)",
    marketSource: "ตลาดสินค้าเกษตรอินทรีย์/พรีเมียม"
  }
};

// 4. Rice Yield Benchmark per variety (kg/rai)
const riceVarietyYields = {
  RD43: 800,
  KDML105: 550,
  RD6: 650,
  RD79: 900,
  RICEBERRY: 600
};

// Helper to fetch live market price info
function getRiceMarketPrice(varietyKey) {
  const rice = riceDatabase[varietyKey] || riceDatabase.RD43;
  return rice.marketPrice || 12500;
}

// 5. Community Members Directory
const communityMembers = [
  { id: 1, name: "นายสมควร มีทรัพย์", role: "เกษตรกรต้นแบบ", email: "somkhuan@huaima.org", phone: "081-234-5678", rice: "กข43 (AWD)", area: 27.5, pipe: "ติดตั้งแล้ว", joined: "2026-05-10" },
  { id: 2, name: "นายประเสริฐ เกษตรทวีผล", role: "เกษตรกร", email: "prasert@huaima.org", phone: "082-999-1234", rice: "กข43", area: 35.0, pipe: "ติดตั้งแล้ว", joined: "2026-06-15" },
  { id: 3, name: "นางสมศรี สดใส", role: "เกษตรกร", email: "somsri@huaima.org", phone: "084-111-2233", rice: "ขาวดอกมะลิ 105", area: 12.0, pipe: "ติดตั้งแล้ว", joined: "2026-07-01" },
  { id: 4, name: "นายวันชัย ข้าวเจริญ", role: "เกษตรกร", email: "wanchai@huaima.org", phone: "089-777-8899", rice: "เหนียว กข6", area: 18.5, pipe: "ติดตั้งแล้ว", joined: "2026-08-20" },
  { id: 5, name: "กำนันบุญส่ง รักษ์ดิน", role: "หัวหน้ากลุ่มข้าวชุมชน", email: "boonsong@huaima.org", phone: "081-888-9999", rice: "กข79", area: 40.0, pipe: "ติดตั้งแล้ว (ศูนย์เรียนรู้)", joined: "2026-01-10" },
  { id: 6, name: "นส.กานดา สุขเกษม", role: "นักวิชาการเกษตรชำนาญการ", email: "kanda@doae.go.th", phone: "086-555-4321", rice: "ข้าวไรซ์เบอร์รี่", area: 15.0, pipe: "แปลงทดสอบชีวภาพ", joined: "2026-02-01" }
];

// 6. WMO Weather Code Map
const wmoWeatherMap = {
  0: { title: "ท้องฟ้าแจ่มใส", icon: "☀️", safe: true, reason: "เหมาะต่อการพ่นปุ๋ยและสารชีวภาพ แดดส่องสังเคราะห์แสงดี" },
  1: { title: "ท้องฟ้าโปร่งเกือบทั้งหมด", icon: "🌤️", safe: true, reason: "สภาพอากาศดี ปริมาณแดดเพียงพอ" },
  2: { title: "มีเมฆบางส่วน", icon: "⛅", safe: true, reason: "แดดรำไร พืชเปิดปากใบรับสารอาหารได้ดี" },
  3: { title: "ท้องฟ้ามีเมฆหนา", icon: "☁️", safe: true, reason: "ไม่มีฝน แต่ควรระวังความชื้นสัมพัทธ์ในแปลง" },
  45: { title: "มีหมอกลงยามเช้า", icon: "🌫️", safe: true, reason: "ควรรอให้แดดไล่หมอกก่อนพ่นสารเคมี" },
  48: { title: "มีหมอกน้ำค้างจัด", icon: "🌫️", safe: true, reason: "ความชื้นสูง ควรรอให้ใบข้าวแห้งก่อนให้ปุ๋ย" },
  51: { title: "ฝนละอองโปรยปราย", icon: "🌦️", safe: false, reason: "เสี่ยงชะล้างปุ๋ยทางใบ แนะนำรอให้ฝนหยุดตก" },
  53: { title: "ฝนละอองปานกลาง", icon: "🌧️", safe: false, reason: "ฝนชะล้างสารเคมี เสียหาย 100%" },
  55: { title: "ฝนละอองหนาแน่น", icon: "🌧️", safe: false, reason: "ฝนชะล้างสารเคมีลงสู่ดิน" },
  61: { title: "ฝนตกเบาบางกระจาย", icon: "🌧️", safe: false, reason: "ฝนตกจะชะล้างปุ๋ยทางใบและยาฆ่าแมลง" },
  63: { title: "ฝนตกปานกลางสม่ำเสมอ", icon: "🌧️", safe: false, reason: "ฝนตกชะล้างสารเคมี เสียหาย 100%" },
  65: { title: "ฝนตกหนัก น้ำท่วมขัง", icon: "🌧️", safe: false, reason: "ฝนตกหนัก ควรรีบเปิดทางระบายน้ำออกจากคันนา" },
  80: { title: "ฝนฟ้าคะนองโปรยปราย", icon: "🌧️", safe: false, reason: "ฝนฟ้าคะนอง มีลมกรรโชก" },
  81: { title: "ฝนฟ้าคะนองปานกลาง", icon: "🌧️", safe: false, reason: "ฝนฟ้าคะนอง ลมแรง ห้ามลงแปลง" },
  82: { title: "ฝนฟ้าคะนองรุนแรง", icon: "⛈️", safe: false, reason: "พายุฝนฟ้าคะนองอันตราย" },
  95: { title: "พายุฝนฟ้าคะนองฟ้าแลบ", icon: "⛈️", safe: false, reason: "พายุฝนฟ้าคะนอง งดทำงานกลางแจ้งเด็ดขาด" },
  96: { title: "พายุฟ้าคะนองมีลูกเห็บ", icon: "⛈️", safe: false, reason: "ลูกเห็บตก เสี่ยงใบข้าวฉีกขาด" },
  99: { title: "พายุฟ้าคะนองรุนแรงมาก", icon: "⛈️", safe: false, reason: "พายุรุนแรง อันตรายถึงชีวิต" }
};

// 7. Date Formatting Helper
function formatThaiDate(dateObj) {
  if (!dateObj || isNaN(dateObj.getTime())) return "-";
  const thaiMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const d = dateObj.getDate();
  const m = thaiMonths[dateObj.getMonth()];
  const y = dateObj.getFullYear() + 543;
  return `${d} ${m} ${y}`;
}

// 8. Global State Storage Initializer
let registeredUsers = [];
let userPlots = [];
let activePlotId = null;

function initLocalStorage() {
  const storedUsers = localStorage.getItem('smart_rice_users');
  if (!storedUsers) {
    localStorage.setItem('smart_rice_users', JSON.stringify(defaultUsers));
    registeredUsers = defaultUsers;
  } else {
    registeredUsers = JSON.parse(storedUsers);
  }

  const storedPlots = localStorage.getItem('smart_rice_plots');
  if (!storedPlots) {
    localStorage.setItem('smart_rice_plots', JSON.stringify(defaultPlots));
    userPlots = defaultPlots;
  } else {
    userPlots = JSON.parse(storedPlots);
  }

  const savedActivePlotId = localStorage.getItem('smart_rice_active_plot_id');
  if (savedActivePlotId && userPlots.find(p => p.id === savedActivePlotId)) {
    activePlotId = savedActivePlotId;
  } else if (userPlots.length > 0) {
    activePlotId = userPlots[0].id;
    localStorage.setItem('smart_rice_active_plot_id', activePlotId);
  }
}

// Helper to get active plot object
function getActivePlot() {
  if (!userPlots || userPlots.length === 0) return null;
  return userPlots.find(p => p.id === activePlotId) || userPlots[0];
}
