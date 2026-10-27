/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   Smart Rice Lifecycle, Fertilizer Formulas, AWD & Economics Engine
   ========================================================================== */

function initSmartEnginePage() {
  initLocalStorage();
  const activePlot = getActivePlot();

  if (activePlot) {
    const varietySelect = document.getElementById('engineRiceVariety');
    const areaInput = document.getElementById('engineAreaRai');
    const dateInput = document.getElementById('engineStartDate');

    if (varietySelect && activePlot.riceVariety) varietySelect.value = activePlot.riceVariety;
    if (areaInput && activePlot.decimalRai) areaInput.value = activePlot.decimalRai;
    if (dateInput && activePlot.startDate) dateInput.value = activePlot.startDate;
  }

  const varietySelect = document.getElementById('engineRiceVariety');
  const initialVariety = varietySelect ? varietySelect.value : 'RD43';
  const marketInput = document.getElementById('marketPricePerTon');
  const rice = riceDatabase[initialVariety] || riceDatabase.RD43;
  if (marketInput && (!marketInput.value || marketInput.value === "12500")) {
    marketInput.value = rice.marketPrice || 11800;
  }

  updateLiveMarketTickerUI(initialVariety);
  runSmartCalculation();
}

function onRiceVarietyChanged() {
  const varietySelect = document.getElementById('engineRiceVariety');
  if (!varietySelect) return;
  const varietyKey = varietySelect.value;
  const rice = riceDatabase[varietyKey] || riceDatabase.RD43;
  const marketInput = document.getElementById('marketPricePerTon');
  
  if (marketInput && rice.marketPrice) {
    marketInput.value = rice.marketPrice;
    marketInput.classList.add('price-update-flash');
    setTimeout(() => marketInput.classList.remove('price-update-flash'), 600);
  }

  updateLiveMarketTickerUI(varietyKey);
  runSmartCalculation();
}

function syncLiveMarketPrice() {
  const varietyKey = document.getElementById('engineRiceVariety').value;
  const rice = riceDatabase[varietyKey] || riceDatabase.RD43;
  const marketInput = document.getElementById('marketPricePerTon');
  if (marketInput && rice.marketPrice) {
    marketInput.value = rice.marketPrice;
    marketInput.classList.add('price-update-flash');
    setTimeout(() => marketInput.classList.remove('price-update-flash'), 600);
  }
  updateLiveMarketTickerUI(varietyKey);
  runSmartCalculation();
  showToast(`อัปเดตราคาตลาดข้าว ${rice.name} เป็น ฿${rice.marketPrice.toLocaleString()}/ตัน เรียบร้อย`);
}

function updateLiveMarketTickerUI(varietyKey) {
  const rice = riceDatabase[varietyKey] || riceDatabase.RD43;
  const tickerEl = document.getElementById('liveMarketTickerContainer');
  if (!tickerEl) return;

  tickerEl.innerHTML = `
    <div class="market-ticker-pill p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
      <div class="flex items-center space-x-2.5">
        <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
        <div>
          <div class="flex items-center space-x-2">
            <span class="font-bold text-xs sm:text-sm text-slate-900">ราคาตลาดกลางสดวันนี้ (${rice.name}):</span>
            <span class="px-2 py-0.5 rounded-full bg-emerald-700 text-white font-extrabold text-xs tracking-tight">
              ฿${rice.marketPrice.toLocaleString()} / ตัน
            </span>
          </div>
          <p class="text-[11px] text-slate-600 mt-0.5">
            เกณฑ์ราคาตลาด: <strong>฿${rice.priceMin.toLocaleString()} - ฿${rice.priceMax.toLocaleString()}</strong> • อ้างอิง: ${rice.marketSource}
          </p>
        </div>
      </div>
      <div class="flex items-center space-x-2">
        <span class="px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-emerald-300 text-emerald-800 shadow-2xs">
          ${rice.priceTrend}
        </span>
        <button onclick="syncLiveMarketPrice()" title="ดึงราคาตลาดล่าสุด" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition flex items-center space-x-1 shadow-2xs">
          <i data-lucide="refresh-cw" class="w-3 h-3"></i>
          <span>ใช้ราคาตลาด</span>
        </button>
      </div>
    </div>
  `;
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function runSmartCalculation() {
  const varietyKey = document.getElementById('engineRiceVariety').value;
  const areaRai = parseFloat(document.getElementById('engineAreaRai').value) || 1;
  const startDateStr = document.getElementById('engineStartDate').value;
  const startDate = new Date(startDateStr);
  const rice = riceDatabase[varietyKey] || riceDatabase.RD43;

  // Calculate Dates
  const fert1Date = new Date(startDate);
  fert1Date.setDate(fert1Date.getDate() + 22);

  const fert2Date = new Date(startDate);
  fert2Date.setDate(fert2Date.getDate() + Math.round(rice.days * 0.48));

  const drainDate = new Date(startDate);
  drainDate.setDate(drainDate.getDate() + (rice.days - 12));

  const harvestDate = new Date(startDate);
  harvestDate.setDate(harvestDate.getDate() + rice.days);

  // Fertilizer Quantities
  const fert1Kg = Math.round(areaRai * rice.fert1KgPerRai);
  const fert1Bags = Math.ceil(fert1Kg / 50);
  const fert2Kg = Math.round(areaRai * rice.fert2KgPerRai);
  const fert2Bags = Math.ceil(fert2Kg / 50);

  // AWD Water Metrics
  const totalWaterM3 = Math.round(areaRai * rice.waterReqM3);
  const awdWaterSavedM3 = Math.round(totalWaterM3 * 0.35);

  // 1. Render Summary Tiles
  const summaryContainer = document.getElementById('engineSummaryTiles');
  if (summaryContainer) {
    summaryContainer.innerHTML = `
      <div class="agri-card p-4 border-l-4 border-emerald-600">
        <span class="text-xs text-slate-500 font-semibold block">ระยะเวลาการปลูก</span>
        <div class="text-2xl font-display font-bold text-slate-900 mt-1">${rice.days} วัน</div>
        <span class="text-[11px] text-emerald-700 font-medium">เก็บเกี่ยว: ${formatThaiDate(harvestDate)}</span>
      </div>

      <div class="agri-card p-4 border-l-4 border-amber-500">
        <span class="text-xs text-slate-500 font-semibold block">ปุ๋ยรอบ 1 (แตกกอ)</span>
        <div class="text-2xl font-display font-bold text-amber-950 mt-1">${fert1Bags} กระสอบ</div>
        <span class="text-[11px] text-amber-800 font-medium">สูตร ${rice.fert1Formula} (${fert1Kg} กก.)</span>
      </div>

      <div class="agri-card p-4 border-l-4 border-teal-600">
        <span class="text-xs text-slate-500 font-semibold block">ปุ๋ยรอบ 2 (รับท้อง)</span>
        <div class="text-2xl font-display font-bold text-teal-950 mt-1">${fert2Bags} กระสอบ</div>
        <span class="text-[11px] text-teal-800 font-medium">สูตร ${rice.fert2Formula} (${fert2Kg} กก.)</span>
      </div>

      <div class="agri-card p-4 border-l-4 border-sky-600 bg-sky-50/40">
        <span class="text-xs text-sky-800 font-semibold block">การจัดการน้ำแกล้งข้าว (AWD)</span>
        <div class="text-2xl font-display font-bold text-sky-950 mt-1">-35% ค่าน้ำมัน</div>
        <span class="text-[11px] text-sky-700 font-medium">ประหยัดน้ำ ${awdWaterSavedM3.toLocaleString()} ลบ.ม.</span>
      </div>
    `;
  }

  // 2. Render Timeline
  const titleEl = document.getElementById('engineTimelineTitle');
  const subEl = document.getElementById('engineTimelineSubtitle');
  if (titleEl) titleEl.innerText = `ไทม์ไลน์การเพาะปลูก: ${rice.name}`;
  if (subEl) subEl.innerText = `พื้นที่ ${areaRai} ไร่ • วันเริ่มหว่าน/ดำ: ${formatThaiDate(startDate)}`;

  const timelineContainer = document.getElementById('engineTimelineContainer');
  if (timelineContainer) {
    timelineContainer.innerHTML = `
      <!-- Stage 1 -->
      <div class="flex items-start space-x-3">
        <div class="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">1</div>
        <div class="flex-1 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div class="flex items-center justify-between">
            <span class="font-bold text-xs sm:text-sm text-slate-900">วันเริ่มปลูก/หว่าน/ดำ: ${formatThaiDate(startDate)}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">Day 0</span>
          </div>
          <p class="text-xs text-slate-600 mt-1 leading-relaxed">
            เตรียมดิน ย่ำเทือกให้เรียบ ปักท่อ PVC แกล้งข้าวขนาด 4 นิ้ว ลึกลงดิน 20 ซม. โผล่พ้นดิน 10 ซม. ขังน้ำระดับ 5 ซม. นาน 7-10 วัน เพื่อให้ต้นข้าวตั้งตัว
          </p>
        </div>
      </div>

      <!-- Stage 2 -->
      <div class="flex items-start space-x-3">
        <div class="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">2</div>
        <div class="flex-1 bg-amber-50/50 p-4 rounded-xl border border-amber-200">
          <div class="flex items-center justify-between">
            <span class="font-bold text-xs sm:text-sm text-amber-950">ใส่ปุ๋ยรอบ 1 (ระยะแตกกอ): ${formatThaiDate(fert1Date)}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200 text-amber-900">เริ่มแกล้งข้าวรอบที่ 1</span>
          </div>
          <p class="text-xs text-amber-900 mt-1 leading-relaxed">
            ใส่ปุ๋ยสูตร <strong>${rice.fert1Formula} จำนวน ${fert1Kg} กก. (${fert1Bags} กระสอบ)</strong> หลังใส่ปุ๋ย <strong>ปล่อยให้น้ำแห้งตามธรรมชาติ</strong> เพื่อให้ดินแตกระแหง กระตุ้นรากข้าวหยั่งลึกดูดซับแร่ธาตุ
          </p>
          <div class="mt-2 text-[11px] text-amber-800 font-semibold flex items-center">
            <i data-lucide="droplet-off" class="w-3.5 h-3.5 mr-1 text-amber-600"></i>
            <span>ตรวจระดับน้ำในท่อ PVC: หากยังไม่ต่ำกว่า -15 ซม. จากผิวดิน <strong>ไม่ต้องสูบน้ำเข้า</strong></span>
          </div>
        </div>
      </div>

      <!-- Stage 3 -->
      <div class="flex items-start space-x-3">
        <div class="w-8 h-8 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">3</div>
        <div class="flex-1 bg-teal-50/50 p-4 rounded-xl border border-teal-200">
          <div class="flex items-center justify-between">
            <span class="font-bold text-xs sm:text-sm text-amber-950">ใส่ปุ๋ยรอบ 2 (ระยะรับท้อง/กำเนิดช่อดอก): ${formatThaiDate(fert2Date)}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">⚠️ ห้ามขาดน้ำเด็ดขาด</span>
          </div>
          <p class="text-xs text-amber-900 mt-1 leading-relaxed">
            สูบน้ำเข้าแปลงระดับ 5-10 ซม. ทันที แล้วใส่ปุ๋ยสูตร <strong>${rice.fert2Formula} จำนวน ${fert2Kg} กก. (${fert2Bags} กระสอบ)</strong> เพื่อสร้างรวงข้าวให้เมล็ดเต่งสมบูรณ์
          </p>
        </div>
      </div>

      <!-- Stage 4 -->
      <div class="flex items-start space-x-3">
        <div class="w-8 h-8 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center font-bold text-xs flex-shrink-0">4</div>
        <div class="flex-1 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div class="flex items-center justify-between">
            <span class="font-bold text-xs sm:text-sm text-slate-900">ระบายน้ำออกให้แห้งสนิท: ${formatThaiDate(drainDate)}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700">ก่อนเกี่ยว 12 วัน</span>
          </div>
          <p class="text-xs text-slate-600 mt-1">
            เปิดทางระบายน้ำออกจากแปลงให้ดินแห้งแข็งตัว สะดวกต่อการใช้รถเกี่ยวข้าว และเมล็ดข้าวสุกแก่สม่ำเสมอ
          </p>
        </div>
      </div>

      <!-- Stage 5 -->
      <div class="flex items-start space-x-3">
        <div class="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">5</div>
        <div class="flex-1 bg-emerald-50/40 p-4 rounded-xl border border-emerald-200">
          <div class="flex items-center justify-between">
            <span class="font-bold text-xs sm:text-sm text-emerald-950">วันเก็บเกี่ยวผลผลิต: ${formatThaiDate(harvestDate)}</span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white">ผลผลิตพร้อมเก็บเกี่ยว</span>
          </div>
          <p class="text-xs text-emerald-900 mt-1">
            ผลผลิตเฉลี่ยคาดการณ์: <strong>${Math.round(areaRai * (riceVarietyYields[varietyKey] || 750)).toLocaleString()} กิโลกรัม</strong> ส่งมอบศูนย์ข้าวชุมชนห้วยม้า
          </p>
        </div>
      </div>
    `;
  }

  // 3. Economics & Profit Estimation Calculation
  const marketPriceTon = parseFloat(document.getElementById('marketPricePerTon').value) || 12500;
  const yieldKgPerRai = riceVarietyYields[varietyKey] || 750;
  const totalYieldKg = areaRai * yieldKgPerRai;
  const totalYieldTons = totalYieldKg / 1000.0;
  const totalRevenue = totalYieldTons * marketPriceTon;

  // Breakdown Costs per Rai
  const costPrep = 600;
  const costSeed = 450;
  const costFert = 950;
  const costWaterNormal = 600;
  const costWaterAWD = 390; // Saved 35% (฿210/rai)
  const costHarvest = 600;

  const totalCostPerRaiAWD = costPrep + costSeed + costFert + costWaterAWD + costHarvest;
  const totalCostPerRaiNormal = costPrep + costSeed + costFert + costWaterNormal + costHarvest;

  const totalCostAWD = totalCostPerRaiAWD * areaRai;
  const totalCostNormal = totalCostPerRaiNormal * areaRai;

  const netProfitAWD = totalRevenue - totalCostAWD;
  const netProfitNormal = totalRevenue - totalCostNormal;
  const profitPerRaiAWD = netProfitAWD / areaRai;
  const fuelSavingsTotal = (costWaterNormal - costWaterAWD) * areaRai;

  const finTilesContainer = document.getElementById('economicsFinancialTiles');
  if (finTilesContainer) {
    finTilesContainer.innerHTML = `
      <div class="agri-card p-4 border-l-4 border-emerald-600 bg-white">
        <span class="text-xs text-slate-500 font-semibold block">ผลผลิตรวมคาดการณ์</span>
        <div class="text-2xl font-display font-bold text-slate-900 mt-1">${totalYieldTons.toFixed(1)} ตัน</div>
        <span class="text-[11px] text-slate-600 font-medium">${totalYieldKg.toLocaleString()} กก. (${yieldKgPerRai} กก./ไร่)</span>
      </div>

      <div class="agri-card p-4 border-l-4 border-sky-600 bg-white">
        <span class="text-xs text-slate-500 font-semibold block">รายรับรวมจากการขาย</span>
        <div class="text-2xl font-display font-bold text-sky-900 mt-1">฿${Math.round(totalRevenue).toLocaleString()}</div>
        <span class="text-[11px] text-slate-600 font-medium">ราคา ฿${marketPriceTon.toLocaleString()} / ตัน</span>
      </div>

      <div class="agri-card p-4 border-l-4 border-amber-600 bg-white">
        <span class="text-xs text-slate-500 font-semibold block">ต้นทุนการผลิตรวม (AWD)</span>
        <div class="text-2xl font-display font-bold text-amber-950 mt-1">฿${Math.round(totalCostAWD).toLocaleString()}</div>
        <span class="text-[11px] text-emerald-700 font-bold">ประหยัดน้ำมันได้ ฿${Math.round(fuelSavingsTotal).toLocaleString()}</span>
      </div>

      <div class="agri-card p-4 border-l-4 border-emerald-500 bg-emerald-50/80 ring-1 ring-emerald-400">
        <span class="text-xs text-emerald-900 font-bold block">กำไรสุทธิคาดการณ์</span>
        <div class="text-2xl font-display font-extrabold text-emerald-800 mt-1">฿${Math.round(netProfitAWD).toLocaleString()}</div>
        <span class="text-[11px] text-emerald-900 font-bold">กำไรเฉลี่ย ฿${Math.round(profitPerRaiAWD).toLocaleString()} / ไร่</span>
      </div>
    `;
  }

  const breakdownContainer = document.getElementById('economicsBreakdownDetails');
  if (breakdownContainer) {
    breakdownContainer.innerHTML = `
      <div class="flex items-center justify-between font-bold text-slate-800 pb-1 border-b border-slate-100">
        <span>จำแนกรายการต้นทุนต่อไร่ (โมเดลห้วยม้า):</span>
        <span class="text-emerald-800 font-extrabold">฿${totalCostPerRaiAWD.toLocaleString()} / ไร่</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] pt-1">
        <div class="bg-slate-50 p-2 rounded-lg">
          <span class="text-slate-500 block">1. เตรียมดิน/ย่ำเทือก:</span>
          <strong class="text-slate-800">฿${(costPrep * areaRai).toLocaleString()}</strong> (600฿/ไร่)
        </div>
        <div class="bg-slate-50 p-2 rounded-lg">
          <span class="text-slate-500 block">2. เมล็ดพันธุ์ข้าว:</span>
          <strong class="text-slate-800">฿${(costSeed * areaRai).toLocaleString()}</strong> (450฿/ไร่)
        </div>
        <div class="bg-slate-50 p-2 rounded-lg">
          <span class="text-slate-500 block">3. ปุ๋ยและสารชีวภาพ:</span>
          <strong class="text-slate-800">฿${(costFert * areaRai).toLocaleString()}</strong> (950฿/ไร่)
        </div>
        <div class="bg-emerald-50 p-2 rounded-lg border border-emerald-200">
          <span class="text-emerald-800 font-bold block">4. ค่าน้ำมันสูบน้ำ (AWD):</span>
          <strong class="text-emerald-900">฿${(costWaterAWD * areaRai).toLocaleString()}</strong> (ลด 35%)
        </div>
        <div class="bg-slate-50 p-2 rounded-lg">
          <span class="text-slate-500 block">5. ค่ารถเกี่ยวข้าว:</span>
          <strong class="text-slate-800">฿${(costHarvest * areaRai).toLocaleString()}</strong> (600฿/ไร่)
        </div>
      </div>
    `;
  }

  if (typeof lucide !== 'undefined') lucide.createIcons();
}

// ==========================================
// OFFICIAL PRINT REPORT MODAL (PDF / PRINT)
// ==========================================
function openPrintReportModal() {
  renderPrintReport();
  const modal = document.getElementById('modalPrintReport');
  if (modal) modal.classList.remove('hidden');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closePrintReportModal() {
  const modal = document.getElementById('modalPrintReport');
  if (modal) modal.classList.add('hidden');
}

function renderPrintReport() {
  const varietyKey = document.getElementById('engineRiceVariety').value;
  const areaRai = parseFloat(document.getElementById('engineAreaRai').value) || 15;
  const startDateStr = document.getElementById('engineStartDate').value;
  const startDate = new Date(startDateStr);
  const rice = riceDatabase[varietyKey] || riceDatabase.RD43;

  const harvestDate = new Date(startDate);
  harvestDate.setDate(harvestDate.getDate() + rice.days);

  const fert1Date = new Date(startDate);
  fert1Date.setDate(fert1Date.getDate() + 22);

  const fert2Date = new Date(startDate);
  fert2Date.setDate(fert2Date.getDate() + Math.round(rice.days * 0.48));

  const drainDate = new Date(harvestDate);
  drainDate.setDate(drainDate.getDate() - 12);

  const fert1Kg = areaRai * rice.fert1KgPerRai;
  const fert1Bags = Math.ceil(fert1Kg / 50);
  const fert2Kg = areaRai * rice.fert2KgPerRai;
  const fert2Bags = Math.ceil(fert2Kg / 50);

  const activePlot = getActivePlot() || {
    name: "แปลงนาม่อนหินแก้ว 1",
    rai: 15,
    ngan: 0,
    wah: 0
  };

  const coordsText = `18.236000°N, 100.189500°E`;

  const canvas = document.getElementById('printableReportCanvas');
  if (!canvas) return;

  canvas.innerHTML = `
    <div class="border-4 border-double border-emerald-800 p-8 rounded-xl bg-white text-slate-900">
      
      <!-- Official Certificate Header -->
      <div class="text-center pb-6 border-b-2 border-emerald-700 mb-6">
        <div class="w-16 h-16 mx-auto rounded-full bg-emerald-800 text-white flex items-center justify-center font-bold text-2xl mb-2 shadow-sm">
          🌾
        </div>
        <h1 class="font-display font-bold text-2xl text-emerald-950 tracking-tight">ศูนย์ข้าวชุมชนตำบลห้วยม้า อำเภอเมือง จังหวัดแพร่</h1>
        <h2 class="font-display font-semibold text-lg text-slate-700 mt-1">ใบรับรองแผนการเพาะปลูกข้าวและกำหนดการแกล้งข้าว (AWD Model)</h2>
        <p class="text-xs text-slate-500 mt-1">โครงการขับเคลื่อนการทำนาลดโลกร้อนและลดต้นทุนการผลิต จังหวัดแพร่</p>
      </div>

      <!-- Farmer & Plot Info Grid -->
      <div class="grid grid-cols-2 gap-4 text-xs mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200">
        <div>
          <p><strong class="text-slate-800">ชื่อเกษตรกรผู้ปลูก:</strong> <span class="font-bold text-emerald-900">${currentUser ? currentUser.fullName : 'นายสมควร มีทรัพย์'}</span></p>
          <p class="mt-1"><strong class="text-slate-800">อีเมล/ติดต่อ:</strong> ${currentUser ? currentUser.email : 'somkhuan@huaima.org'} (${currentUser ? currentUser.phone : '081-234-5678'})</p>
          <p class="mt-1"><strong class="text-slate-800">ชื่อแปลงนา:</strong> <span class="font-bold text-slate-900">${activePlot.name}</span></p>
          <p class="mt-1"><strong class="text-slate-800">พิกัดดาวเทียม (GPS):</strong> <span class="font-mono text-slate-600">${coordsText}</span></p>
        </div>
        <div>
          <p><strong class="text-slate-800">พันธุ์ข้าวที่ปลูก:</strong> <span class="font-bold text-emerald-900 text-sm">${rice.name}</span></p>
          <p class="mt-1"><strong class="text-slate-800">ขนาดพื้นที่รับรอง:</strong> <span class="font-bold text-slate-900">${areaRai} ไร่ (${activePlot.rai || Math.floor(areaRai)} ไร่ ${activePlot.ngan || 0} งาน ${activePlot.wah || 0} วา)</span></p>
          <p class="mt-1"><strong class="text-slate-800">วันเริ่มปลูก/หว่าน:</strong> ${formatThaiDate(startDate)}</p>
          <p class="mt-1"><strong class="text-slate-800">วันคาดการณ์เก็บเกี่ยว:</strong> <span class="font-bold text-amber-800">${formatThaiDate(harvestDate)}</span> (รวม ${rice.days} วัน)</p>
        </div>
      </div>

      <!-- Fertilizer Demand Table -->
      <div class="mb-6">
        <h3 class="font-display font-bold text-sm text-emerald-950 mb-2 flex items-center">
          <span>📋 สรุปรายการปุ๋ยและปัจจัยการผลิตที่ต้องจัดเตรียม</span>
        </h3>
        <table class="w-full text-left text-xs border border-slate-300 rounded-lg overflow-hidden">
          <thead class="bg-emerald-100/70 text-slate-800 font-bold border-b border-slate-300">
            <tr>
              <th class="p-2.5">ช่วงเวลาการใส่</th>
              <th class="p-2.5">ระยะการเจริญเติบโต</th>
              <th class="p-2.5">สูตรปุ๋ยที่แนะนำ</th>
              <th class="p-2.5">ปริมาณสุทธิ</th>
              <th class="p-2.5">จำนวนกระสอบ (50 กก.)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200">
            <tr>
              <td class="p-2.5 font-bold text-slate-900">รอบที่ 1: ${formatThaiDate(fert1Date)}</td>
              <td class="p-2.5">ระยะแตกกอ (หลังปลูก 20-25 วัน)</td>
              <td class="p-2.5 font-semibold text-emerald-900">${rice.fert1Formula}</td>
              <td class="p-2.5 font-bold text-slate-900">${fert1Kg.toLocaleString()} กก.</td>
              <td class="p-2.5 font-bold text-emerald-800">${fert1Bags} กระสอบ</td>
            </tr>
            <tr class="bg-amber-50/40">
              <td class="p-2.5 font-bold text-slate-900">รอบที่ 2: ${formatThaiDate(fert2Date)}</td>
              <td class="p-2.5">ระยะรับท้อง/กำเนิดช่อดอก (Day 50-55)</td>
              <td class="p-2.5 font-semibold text-teal-900">${rice.fert2Formula}</td>
              <td class="p-2.5 font-bold text-slate-900">${fert2Kg.toLocaleString()} กก.</td>
              <td class="p-2.5 font-bold text-teal-800">${fert2Bags} กระสอบ</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- AWD Water Management Schedule -->
      <div class="mb-6 text-xs bg-emerald-50/50 p-4 rounded-xl border border-emerald-200">
        <h3 class="font-display font-bold text-sm text-emerald-950 mb-1.5">💧 กำหนดการควบคุมระดับน้ำแบบแกล้งข้าว (AWD Schedule)</h3>
        <ul class="space-y-1 text-slate-700 list-disc list-inside">
          <li><strong>ระยะตั้งตัว (Day 0-15):</strong> สูบน้ำเข้าขังระดับ 5-10 ซม. ย่ำเทือกให้เรียบและติดตั้งท่อ PVC แกล้งข้าว</li>
          <li><strong>ระยะแกล้งข้าวรอบที่ 1 (Day 22-45):</strong> หลังหว่านปุ๋ยรอบที่ 1 ปล่อยน้ำแห้งเอง หากระดับน้ำในท่อไม่ต่ำกว่า -15 ซม. <strong>ไม่ต้องสูบน้ำเข้า</strong></li>
          <li><strong>ระยะรับท้องถึงออกรวง (Day 50-80):</strong> สูบน้ำหล่อระดับ 5-10 ซม. ตลอดเวลา <strong>⚠️ ห้ามขาดน้ำเด็ดขาด</strong></li>
          <li><strong>ระยะระบายน้ำออก (${formatThaiDate(drainDate)}):</strong> เปิดทางระบายน้ำให้แปลงแห้งสนิทก่อนเก็บเกี่ยว 10-12 วัน</li>
        </ul>
      </div>

      <!-- Signatures Section -->
      <div class="grid grid-cols-3 gap-6 pt-8 mt-6 border-t-2 border-slate-200 text-center text-xs">
        <div>
          <div class="h-12 border-b border-dashed border-slate-400 mx-4"></div>
          <p class="font-bold text-slate-800 mt-2">${currentUser ? currentUser.fullName : 'นายสมควร มีทรัพย์'}</p>
          <p class="text-slate-500 text-[11px]">เกษตรกรผู้ปลูกข้าว</p>
        </div>
        <div>
          <div class="h-12 border-b border-dashed border-slate-400 mx-4"></div>
          <p class="font-bold text-slate-800 mt-2">กำนันบุญส่ง รักษ์ดิน</p>
          <p class="text-slate-500 text-[11px]">ประธานศูนย์ข้าวชุมชนตำบลห้วยม้า</p>
        </div>
        <div>
          <div class="h-12 border-b border-dashed border-slate-400 mx-4"></div>
          <p class="font-bold text-slate-800 mt-2">นส.กานดา สุขเกษม</p>
          <p class="text-slate-500 text-[11px]">นักวิชาการส่งเสริมการเกษตรชำนาญการ</p>
        </div>
      </div>

      <div class="text-center text-[10px] text-slate-400 mt-6 pt-3 border-t border-slate-100">
        เอกสารฉบับนี้สร้างขึ้นโดยระบบ Smart Rice Thailand (ห้วยม้าโมเดล) • วันที่ออกเอกสาร: ${new Date().toLocaleDateString('th-TH')}
      </div>

    </div>
  `;
}
