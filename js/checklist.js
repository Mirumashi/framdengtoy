/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   Daily Crop Lifecycle & AWD Checklist Engine with LocalStorage Persistence
   ========================================================================== */

function initChecklistPage() {
  initLocalStorage();
  renderChecklists();
}

function renderChecklists() {
  const container = document.getElementById('activeChecklistContainer');
  if (!container) return;

  const activePlot = getActivePlot() || {
    id: "default-1",
    name: "แปลงนาม่อนหินแก้ว 1",
    riceVariety: "RD43",
    decimalRai: 15,
    startDate: "2026-10-05"
  };

  const varietyKey = activePlot.riceVariety || "RD43";
  const rice = riceDatabase[varietyKey] || riceDatabase.RD43;
  const areaRai = parseFloat(activePlot.decimalRai) || 15;
  const startDate = new Date(activePlot.startDate || "2026-10-05");

  // Milestone Dates
  const dayPrep = new Date(startDate);
  dayPrep.setDate(dayPrep.getDate() + 5);

  const fert1Date = new Date(startDate);
  fert1Date.setDate(fert1Date.getDate() + 22);

  const awdCheckDate = new Date(startDate);
  awdCheckDate.setDate(awdCheckDate.getDate() + 30);

  const fert2Date = new Date(startDate);
  fert2Date.setDate(fert2Date.getDate() + Math.round(rice.days * 0.48));

  const floodDate = new Date(startDate);
  floodDate.setDate(floodDate.getDate() + 65);

  const drainDate = new Date(startDate);
  drainDate.setDate(drainDate.getDate() + (rice.days - 12));

  const harvestDate = new Date(startDate);
  harvestDate.setDate(harvestDate.getDate() + rice.days);

  const fert1Kg = Math.round(areaRai * rice.fert1KgPerRai);
  const fert1Bags = Math.ceil(fert1Kg / 50);
  const fert2Kg = Math.round(areaRai * rice.fert2KgPerRai);
  const fert2Bags = Math.ceil(fert2Kg / 50);

  const storageKey = 'smart_rice_check_' + activePlot.id;
  let savedChecks = {};
  try {
    savedChecks = JSON.parse(localStorage.getItem(storageKey) || '{}');
  } catch (e) {
    savedChecks = {};
  }

  const tasks = [
    {
      id: "task-prep",
      title: "1. ย่ำเทือกและติดตั้งท่อแกล้งข้าว PVC (AWD Tube)",
      desc: `แปลง "${activePlot.name}" (${areaRai} ไร่): ปักท่อ PVC ขนาด 4 นิ้ว ลึกลงดิน 20 ซม. โผล่พ้นดิน 10 ซม. เพื่อดูระดับน้ำใต้ดิน`,
      badge: "ระยะตั้งตัว (Day 0-5)",
      badgeClass: "bg-emerald-100 text-emerald-800",
      dateStr: formatThaiDate(dayPrep)
    },
    {
      id: "task-fert1",
      title: `2. หว่านปุ๋ยรอบที่ 1: สูตร ${rice.fert1Formula} รวม ${fert1Kg.toLocaleString()} กก.`,
      desc: `เฉลี่ย ${rice.fert1KgPerRai} กก./ไร่ (${fert1Bags} กระสอบ) หว่านช่วงแตกกอ หลังหว่านปล่อยน้ำแห้งตามธรรมชาติ 7 วัน`,
      badge: "ระยะแตกกอ (Day 20-25)",
      badgeClass: "bg-amber-100 text-amber-900",
      dateStr: formatThaiDate(fert1Date)
    },
    {
      id: "task-awd",
      title: "3. ตรวจระดับน้ำในท่อแกล้งข้าว (รอบแกล้งข้าวระลอก 1)",
      desc: "ตรวจไม้บรรทัดวัดระดับน้ำในท่อ PVC หากน้ำลดไม่ต่ำกว่า -15 ซม. จากผิวดิน ไม่ต้องสูบน้ำเข้า (ประหยัดน้ำมัน 35%)",
      badge: "ตรวจสัปดาห์ละ 2 ครั้ง",
      badgeClass: "bg-sky-100 text-sky-800",
      dateStr: formatThaiDate(awdCheckDate)
    },
    {
      id: "task-fert2",
      title: `4. หว่านปุ๋ยรอบที่ 2 (รับท้อง): สูตร ${rice.fert2Formula} รวม ${fert2Kg.toLocaleString()} กก.`,
      desc: `เฉลี่ย ${rice.fert2KgPerRai} กก./ไร่ (${fert2Bags} กระสอบ) บำรุงการสร้างรวงข้าว เมล็ดเต่ง ไม่ลีบ`,
      badge: "ระยะกำเนิดช่อดอก (Day 50-55)",
      badgeClass: "bg-teal-100 text-teal-900",
      dateStr: formatThaiDate(fert2Date)
    },
    {
      id: "task-flood",
      title: "5. ขังน้ำระดับ 5-10 ซม. ช่วงออกรวงและผสมเกสร",
      desc: "⚠️ ช่วงออกรวงจนถึงสร้างน้ำนม ห้ามให้แปลงนาขาดน้ำเด็ดขาด รักษาระดับน้ำสม่ำเสมอเพื่อผลผลิตสูงสุด",
      badge: "ระยะออกรวง (Day 55-80)",
      badgeClass: "bg-rose-100 text-rose-800 font-bold",
      dateStr: formatThaiDate(floodDate)
    },
    {
      id: "task-drain",
      title: "6. เปิดทางระบายน้ำออกจากแปลงให้แห้งสนิทก่อนเกี่ยว",
      desc: "ระบายน้ำออกก่อนวันเกี่ยว 10-12 วัน เพื่อให้ดินแห้งแข็ง รถเกี่ยวข้าวลงทำงานได้สะดวก ข้าวสุกสม่ำเสมอ",
      badge: "ก่อนเก็บเกี่ยว 10 วัน",
      badgeClass: "bg-amber-100 text-amber-800",
      dateStr: formatThaiDate(drainDate)
    },
    {
      id: "task-harvest",
      title: `7. เก็บเกี่ยวผลผลิตข้าว (${rice.name}) และขนส่งลานตาก`,
      desc: `คาดการณ์ผลผลิต ${(areaRai * (riceVarietyYields[varietyKey] || 750) / 1000).toFixed(1)} ตัน ตรวจวัดความชื้นข้าวเปลือกก่อนจำหน่าย`,
      badge: `วันเก็บเกี่ยว (รวม ${rice.days} วัน)`,
      badgeClass: "bg-emerald-700 text-white font-bold",
      dateStr: formatThaiDate(harvestDate)
    }
  ];

  const totalTasks = tasks.length;
  const completedCount = tasks.filter(t => savedChecks[t.id]).length;
  const progressPct = Math.round((completedCount / totalTasks) * 100);

  container.innerHTML = `
    <!-- Active Farm Info Banner -->
    <div class="p-4 rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50 to-white border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
      <div>
        <div class="flex items-center space-x-2">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse"></span>
          <span class="font-bold text-sm text-slate-900">${activePlot.name}</span>
          <span class="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">${rice.name} • ${areaRai} ไร่</span>
        </div>
        <p class="text-xs text-slate-500 mt-1">
          วันเริ่มปลูก: <strong>${formatThaiDate(startDate)}</strong> • คาดเกี่ยว: <strong>${formatThaiDate(harvestDate)}</strong>
        </p>
      </div>
      <div class="text-right sm:text-right">
        <span class="text-xs font-bold text-slate-700">ความคืบหน้า: ${completedCount}/${totalTasks} งาน (${progressPct}%)</span>
        <div class="w-full sm:w-44 h-2.5 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
          <div class="h-full bg-emerald-600 transition-all duration-300" style="width: ${progressPct}%"></div>
        </div>
      </div>
    </div>

    <!-- Task List -->
    <div class="space-y-3">
      ${tasks.map(t => {
        const isDone = !!savedChecks[t.id];
        return `
          <div class="p-4 rounded-xl border ${isDone ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-white'} hover:border-emerald-400 transition flex items-start justify-between gap-3 shadow-2xs">
            <div class="flex items-start space-x-3.5 flex-1 min-w-0">
              <input type="checkbox" id="${t.id}" ${isDone ? 'checked' : ''} onchange="toggleChecklistTask('${activePlot.id}', '${t.id}', this.checked)" class="mt-1 w-5 h-5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer">
              <div class="flex-1 min-w-0">
                <label for="${t.id}" class="font-bold text-xs sm:text-sm cursor-pointer select-none ${isDone ? 'line-through text-slate-400' : 'text-slate-900'}">
                  ${t.title}
                </label>
                <p class="text-xs text-slate-600 mt-1 leading-relaxed ${isDone ? 'text-slate-400' : ''}">${t.desc}</p>
                <p class="text-[11px] text-slate-400 mt-1 flex items-center">
                  <i data-lucide="calendar" class="w-3.5 h-3.5 mr-1 text-slate-400"></i>
                  <span>กำหนดการ: <strong>${t.dateStr}</strong></span>
                </p>
              </div>
            </div>
            <div class="flex flex-col items-end space-y-1 shrink-0">
              <span class="text-[11px] font-bold px-2.5 py-1 rounded-lg ${isDone ? 'bg-emerald-600 text-white' : t.badgeClass}">
                ${isDone ? '✓ เสร็จสิ้นแล้ว' : t.badge}
              </span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function toggleChecklistTask(plotId, taskId, isChecked) {
  const storageKey = 'smart_rice_check_' + plotId;
  let savedChecks = {};
  try {
    savedChecks = JSON.parse(localStorage.getItem(storageKey) || '{}');
  } catch (e) {
    savedChecks = {};
  }
  savedChecks[taskId] = isChecked;
  localStorage.setItem(storageKey, JSON.stringify(savedChecks));

  renderChecklists();
  showToast(isChecked ? 'บันทึกงานเสร็จสมบูรณ์แล้ว' : 'ยกเลิกสถานะงาน');
}

function refreshChecklists() {
  renderChecklists();
  showToast('รีเฟรชเช็กลิสต์ตามแปลงปัจจุบันเรียบร้อยแล้ว');
}
