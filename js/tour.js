/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   Interactive User Guide & Walkthrough System (คู่มือสอนใช้งานอัจฉริยะ)
   ========================================================================== */

let currentTourStep = 1;
const totalTourSteps = 4;

const tourStepsData = [
  {
    step: 1,
    title: "บทที่ 1: แผนที่ดาวเทียม & การรังวัดแปลงนา (Smart GIS)",
    badge: "การวัดพื้นที่ & ปักหมุดคันนา",
    icon: "🗺️",
    accentColor: "emerald",
    summary: "วิธีปักหมุดคันนา คำนวณ ไร่-งาน-วา และวัดความยาวแนวคันนาแบบแม่นยำสูง",
    details: [
      {
        bold: "คลิกปักหมุด 3 จุดขึ้นไป:",
        text: "ระบบจะเชื่อมโยงเป็นแปลงนาและคำนวณพื้นที่ ไร่-งาน-วา และตารางเมตรตามมาตรฐาน WGS84 ทันที"
      },
      {
        bold: "ปักหมุด 2 จุดเพื่อวัดแนวคันนา:",
        text: "หากต้องการวัดความยาวขอบคันนาหรือร่องน้ำ ให้ปักหมุด 2 จุด ระบบจะวาดเส้นประสีฟ้าและวัดระยะทางแนวตรง (เมตร) ให้ทันที"
      },
      {
        bold: "คลิกลากหมุด (Drag & Drop):",
        text: "สามารถใช้เมาส์หรือนิ้วมือแตะลากหมุดหมายเลขเพื่อปรับขอบเขตแปลงให้ตรงกับแนวคันนาจริงในภาพถ่ายดาวเทียม"
      },
      {
        bold: "ปุ่ม 📍 พิกัด GPS จริงฉัน:",
        text: "กดเพื่อจับสัญญาณดาวเทียมตำแหน่งที่คุณยืนอยู่ ณ แปลงนาจริง และแสดงรัศมีพิกัดความแม่นยำสูง"
      }
    ],
    actionText: "ไปที่หน้าแผนที่ GIS",
    actionUrl: "index.html"
  },
  {
    step: 2,
    title: "บทที่ 2: ราคาข้าวตลาดสด & คำนวณปุ๋ย-น้ำ AWD",
    badge: "ราคาตลาดเรียลไทม์ & กำไรสุทธิ",
    icon: "⚡",
    accentColor: "amber",
    summary: "ระบบคำนวณปุ๋ยเป็นกระสอบ การจัดการน้ำประหยัดต้นทุน 35% และราคาตลาดข้าวเปลือกสด",
    details: [
      {
        bold: "ราคาตลาดข้าวเปลือกแบบ Real-time:",
        text: "อิงราคามาตรฐานความชื้น 15% จากกรมการค้าภายใน & สมาคมโรงสีข้าวไทย เมื่อเปลี่ยนพันธุ์ข้าว ระบบจะดึงราคาตลาดวันนี้ให้อัตโนมัติ"
      },
      {
        bold: "คำนวณปุ๋ยเป็นกระสอบ (50 กก.):",
        text: "คำนวณปุ๋ยสูตร 46-0-0 (แตกกอ) และ 15-15-15 (รับท้อง) พอดีกับขนาดแปลง ไม่ต้องซื้อปุ๋ยเกินความจำเป็น"
      },
      {
        bold: "การจัดการน้ำแกล้งข้าว (AWD):",
        text: "ปล่อยให้น้ำแห้งเองจนระดับน้ำในท่อ PVC ต่ำกว่า -15 ซม. จึงสูบน้ำเข้า ช่วยประหยัดค่าน้ำมันได้ 35% (ลดต้นทุน ฿210/ไร่)"
      },
      {
        bold: "พิมพ์ใบสรุปแผนการทำนา (PDF):",
        text: "กดปุ่ม 🖨️ เพื่อสร้างเอกสารรับรองมาตรฐาน A4 พร้อมช่องลงนาม 3 ฝ่าย (เกษตรกร, กำนัน, นักวิชาการเกษตร)"
      }
    ],
    actionText: "ไปที่หน้าคำนวณปุ๋ย & กำไร",
    actionUrl: "smart-engine.html"
  },
  {
    step: 3,
    title: "บทที่ 3: สภาพอากาศสด & เกณฑ์ความปลอดภัยพ่นยา",
    badge: "ดาวเทียม Open-Meteo & ปัญญาประดิษฐ์",
    icon: "⛅",
    accentColor: "sky",
    summary: "ตรวจสอบความเร็วลมและโอกาสเกิดฝนตกสดตรงแปลงนา เพื่อป้องกันปุ๋ยยาถูกชะล้าง",
    details: [
      {
        bold: "ตรวจวัดสภาพอากาศสดระดับพิกัด:",
        text: "ดึงข้อมูลอุณหภูมิ ความชื้นสัมพัทธ์ ความเร็วลม 10 เมตร และฝนสะสมจากดาวเทียมตรงจุดแปลงนาของคุณ"
      },
      {
        bold: "เกณฑ์ความปลอดภัยการพ่นปุ๋ย/ยา:",
        text: "วิเคราะห์แบบเรียลไทม์: ✓ ปลอดภัย (ลม < 15 กม./ชม., ไม่มีฝน), ⚠️ ระวัง (ลมแรงหรือร้อนจัด), ⛔ งดพ่นเด็ดขาด (ฝนตกชะล้างสูญเปล่า)"
      },
      {
        bold: "ช่วงเวลาพ่นที่แนะนำ:",
        text: "ควรพ่นช่วงเช้า 06:00 - 09:00 น. หรือช่วงเย็น 16:00 - 18:00 น. ซึ่งเป็นช่วงที่ปากใบข้าวเปิดรับสารอาหารได้ดีที่สุด"
      },
      {
        bold: "พยากรณ์ล่วงหน้า 7 วัน:",
        text: "ดูแนวโน้มฝนตกตลอดทั้งสัปดาห์เพื่อวางแผนการระบายน้ำหรือเตรียมการใส่ปุ๋ยล่วงหน้า"
      }
    ],
    actionText: "ไปที่หน้าสภาพอากาศสด",
    actionUrl: "weather.html"
  },
  {
    step: 4,
    title: "บทที่ 4: เช็กลิสต์ประจำวัน & ทำเนียบสมาชิกชุมชน",
    badge: "บันทึกความก้าวหน้า & ส่งออก Excel",
    icon: "📋",
    accentColor: "teal",
    summary: "ระบบบันทึกงานตามอายุข้าวจริง และส่งออกทำเนียบสมาชิกกลุ่มเพื่อประสานงาน",
    details: [
      {
        bold: "เช็กลิสต์ 7 กิจกรรมตามอายุข้าว:",
        text: "ระบบคำนวณวันใส่ปุ๋ย วันตรวจระดับน้ำในท่อ วันระบายน้ำ และวันเกี่ยวข้าวโดยอัตโนมัติจากวันเริ่มปลูกของแปลงนั้นๆ"
      },
      {
        bold: "จดจำสถานะงานในเครื่องถาวร:",
        text: "เมื่อติ๊กถูกบันทึกงาน ระบบจะบันทึกสถานะลงใน LocalStorage แยกตามรายแปลง ไม่หายแม้สลับหน้าหรือปิดเบราว์เซอร์"
      },
      {
        bold: "ส่งออกรายชื่อสมาชิก (Excel/CSV):",
        text: "กดปุ่มเพื่อดาวน์โหลดไฟล์รายชื่อสมาชิก พันธุ์ข้าว และขนาดพื้นที่เป็นไฟล์ .csv เข้ารหัส UTF-8 BOM เปิดใน Microsoft Excel ภาษาไทยได้ 100%"
      },
      {
        bold: "พร้อมเริ่มต้นใช้งาน:",
        text: "หากต้องการเปิดคู่มือนี้อีกครั้ง สามารถกดปุ่ม '🎓 สอนใช้งานระบบ' บนแถบเมนูด้านบนได้ตลอดเวลา"
      }
    ],
    actionText: "เข้าใจแล้ว เริ่มใช้งานระบบเลย!",
    actionUrl: ""
  }
];

function openUserGuide(step = 1) {
  currentTourStep = step;
  ensureGuideModalExists();
  renderTourStep(currentTourStep);
  const modal = document.getElementById('modalUserGuide');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeUserGuide() {
  const modal = document.getElementById('modalUserGuide');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  localStorage.setItem('smart_rice_guide_shown', 'true');
}

function nextTourStep() {
  if (currentTourStep < totalTourSteps) {
    currentTourStep++;
    renderTourStep(currentTourStep);
  } else {
    closeUserGuide();
    showToast("ขอให้มีความสุขกับการวางแผนทำนาอัจฉริยะ!");
  }
}

function prevTourStep() {
  if (currentTourStep > 1) {
    currentTourStep--;
    renderTourStep(currentTourStep);
  }
}

function renderTourStep(stepNum) {
  const data = tourStepsData[stepNum - 1];
  if (!data) return;

  const titleEl = document.getElementById('tourStepTitle');
  const badgeEl = document.getElementById('tourStepBadge');
  const iconEl = document.getElementById('tourStepIcon');
  const summaryEl = document.getElementById('tourStepSummary');
  const contentEl = document.getElementById('tourStepContent');
  const stepNumberEl = document.getElementById('tourStepIndicator');
  const prevBtn = document.getElementById('tourPrevBtn');
  const nextBtn = document.getElementById('tourNextBtn');
  const jumpActionBtn = document.getElementById('tourJumpActionBtn');
  const dotsContainer = document.getElementById('tourDotsContainer');

  if (titleEl) titleEl.innerText = data.title;
  if (badgeEl) badgeEl.innerText = data.badge;
  if (iconEl) iconEl.innerText = data.icon;
  if (summaryEl) summaryEl.innerText = data.summary;
  if (stepNumberEl) stepNumberEl.innerText = `ขั้นตอนที่ ${stepNum} จาก ${totalTourSteps}`;

  if (contentEl) {
    contentEl.innerHTML = data.details.map((d, i) => `
      <div class="flex items-start space-x-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-emerald-50/40 hover:border-emerald-200 transition">
        <span class="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
          ${i + 1}
        </span>
        <div class="text-xs leading-relaxed">
          <strong class="text-slate-900 font-bold block sm:inline">${d.bold}</strong>
          <span class="text-slate-600">${d.text}</span>
        </div>
      </div>
    `).join('');
  }

  // Dots indicator
  if (dotsContainer) {
    dotsContainer.innerHTML = [1, 2, 3, 4].map(s => `
      <button onclick="openUserGuide(${s})" title="ขั้นตอนที่ ${s}" class="w-2.5 h-2.5 rounded-full transition-all duration-200 ${
        s === stepNum ? 'w-8 bg-emerald-600' : 'bg-slate-300 hover:bg-slate-400'
      }"></button>
    `).join('');
  }

  // Buttons state
  if (prevBtn) {
    if (stepNum === 1) {
      prevBtn.classList.add('opacity-40', 'pointer-events-none');
    } else {
      prevBtn.classList.remove('opacity-40', 'pointer-events-none');
    }
  }

  if (nextBtn) {
    if (stepNum === totalTourSteps) {
      nextBtn.innerHTML = `<span>เริ่มใช้งานระบบ</span> <i data-lucide="check" class="w-4 h-4 ml-1"></i>`;
      nextBtn.className = "px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition flex items-center shadow-md shadow-emerald-700/20";
    } else {
      nextBtn.innerHTML = `<span>ขั้นตอนถัดไป</span> <i data-lucide="arrow-right" class="w-4 h-4 ml-1"></i>`;
      nextBtn.className = "px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center shadow-md";
    }
  }

  if (jumpActionBtn) {
    if (data.actionUrl) {
      jumpActionBtn.classList.remove('hidden');
      jumpActionBtn.innerText = `🔗 ${data.actionText}`;
      jumpActionBtn.onclick = () => {
        closeUserGuide();
        window.location.href = data.actionUrl;
      };
    } else {
      jumpActionBtn.classList.add('hidden');
    }
  }

  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function ensureGuideModalExists() {
  if (document.getElementById('modalUserGuide')) return;

  const modalHtml = `
    <div id="modalUserGuide" class="hidden fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs items-center justify-center p-4">
      <div class="relative bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 my-8 view-transition">
        
        <!-- Modal Top Bar -->
        <div class="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div class="flex items-center space-x-3">
            <span class="text-2xl" id="tourStepIcon">🗺️</span>
            <div>
              <span class="text-[10px] uppercase font-bold tracking-wider text-emerald-300 block" id="tourStepBadge">การใช้งานระบบ</span>
              <h3 class="font-display font-bold text-sm sm:text-base text-white tracking-tight" id="tourStepTitle">คู่มือสอนใช้งานระบบ</h3>
            </div>
          </div>
          <button onclick="closeUserGuide()" title="ปิดคู่มือ" class="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <!-- Modal Body -->
        <div class="p-6 text-slate-800 space-y-4">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-emerald-800" id="tourStepIndicator">ขั้นตอนที่ 1 จาก 4</span>
            <div class="flex items-center space-x-1.5" id="tourDotsContainer"></div>
          </div>

          <p class="text-xs text-slate-600 font-medium pb-2 border-b border-slate-100" id="tourStepSummary">
            สรุปข้อมูล
          </p>

          <!-- Step Items Container -->
          <div class="space-y-2.5 max-h-[50vh] overflow-y-auto custom-scroll pr-1" id="tourStepContent"></div>

          <!-- Bottom Action Buttons -->
          <div class="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <button id="tourJumpActionBtn" class="w-full sm:w-auto px-3.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold border border-emerald-200 transition text-center">
              ไปยังหน้านี้
            </button>
            <div class="flex items-center space-x-2 w-full sm:w-auto justify-end">
              <button id="tourPrevBtn" onclick="prevTourStep()" class="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition">
                ← ย้อนกลับ
              </button>
              <button id="tourNextBtn" onclick="nextTourStep()" class="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold transition flex items-center shadow-md">
                <span>ขั้นตอนถัดไป</span>
                <i data-lucide="arrow-right" class="w-4 h-4 ml-1"></i>
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
}
