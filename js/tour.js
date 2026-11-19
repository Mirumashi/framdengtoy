/* ==========================================================================
   ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
   Interactive User Guide & Walkthrough System (5 บทเรียนครบทุกฟีเจอร์)
   ========================================================================== */

let currentTourStep = 1;
const totalTourSteps = 5;

const tourStepsData = [
  {
    step: 1,
    title: "บทที่ 1: แผนที่แปลงนา ปักหมุดโรงสี & บริการชุมชน (รถไถ/รถดูดข้าว)",
    badge: "แผนที่ GIS & หมุดบริการในละแวก",
    icon: "🗺️",
    summary: "ดูแปลงนา ปักหมุดโรงสีข้าวพร้อมราคา และดูหมุดรถไถ/รถดูดข้าวพร้อมรูปภาพและราคา/ชั่วโมง",
    details: [
      {
        bold: "ดูโรงสีแต่ละที่ & ปักหมุดโรงสีข้าว:",
        text: "คลิกที่หมุดโรงสี (🏭) เพื่อดูรายละเอียดราคารับซื้อข้าวแต่ละพันธุ์ ความชื้น และเงื่อนไขการให้ราคาพิเศษสำหรับสมาชิกกลุ่ม"
      },
      {
        bold: "ปักหมุดบริการชุมชน (รถไถ / รถดูดข้าว / รถเกี่ยว):",
        text: "คลิกที่หมุดบริการชุมชน (🚜 / 🚛) เพื่อดูรูปภาพจริง รายละเอียดคำอธิบาย และอัตราค่าบริการ (บาท/ชั่วโมง) พร้อมเบอร์โทรติดต่อ"
      },
      {
        bold: "เพิ่มหมุดใหม่พร้อมอัปโหลดรูปภาพจริง:",
        text: "เลือกโหมด 'ปักหมุดโรงสี/บริการชุมชน' แล้วคลิกจุดบนแผนที่ อัปโหลดรูปภาพ ระบุราคา/ชั่วโมง และใส่รายละเอียดในส่วนคำอธิบายได้ทันที"
      },
      {
        bold: "วัดขนาดแปลงนา (ไร่-งาน-วา):",
        text: "สลับเป็นโหมด 'วัดพื้นที่แปลงนา' เพื่อปักหมุดคันนาคำนวณจำนวนไร่และบันทึกเป็นแปลงของสมาชิกได้"
      }
    ],
    actionText: "ไปที่หน้าแผนที่โรงสี & บริการชุมชน",
    actionUrl: "index.html"
  },
  {
    step: 2,
    title: "บทที่ 2: เช็คนาแต่ละไร่ & โครงสร้างบุคลากรกลุ่มบ้านทุ่งล้อม ม.9",
    badge: "แอดมิน • ประธานอานุก • รองประธานวัชรา • สมาชิก 5 • เกษตรกร 20",
    icon: "👥",
    summary: "ตรวจสอบว่าสมาชิกแต่ละคนมีกี่ไร่ ปลูกพันธุ์อะไร และดูประวัติการทำนารายบุคคล",
    details: [
      {
        bold: "โครงสร้างบุคลากรครบถ้วน:",
        text: "ประกอบด้วย แอดมิน, ประธานกลุ่ม (อานุก), รองประธานกลุ่ม (วัชรา เดชอุปการ), สมาชิกกลุ่ม 5 คน และเกษตรกร 20 คน"
      },
      {
        bold: "เช็คดูไร่นาสมาชิกแต่ละคน:",
        text: "ค้นหาหรือกรองดูตามตำแหน่ง เพื่อเช็คว่าแต่ละคนมีกี่ไร่ กี่งาน ปลูกข้าวพันธุ์ใด และสถานะแปลงเป็นอย่างไร"
      },
      {
        bold: "ดูประวัติการปลูก & ประวัติปัญหา:",
        text: "คลิกปุ่ม 'ดูประวัติ / ใบเช็คขายข้าว' ในตารางเพื่อดูรายละเอียดประวัติการทำนาของสมาชิกคนนั้นได้ทันที"
      }
    ],
    actionText: "ไปที่หน้าเช็คไร่นาสมาชิก",
    actionUrl: "community.html"
  },
  {
    step: 3,
    title: "บทที่ 3: บันทึกการทำนา แจ้งปัญหาปลูกข้าว & แบ่งปันข้อมูล",
    badge: "แก้ปัญหาลืมบันทึก & รู้ว่าแปลงไหนมีปัญหาอะไร",
    icon: "📋",
    summary: "จดบันทึกสิ่งที่ทำในนา แจ้งปัญหาการปลูกข้าว และแลกเปลี่ยนความรู้กับเพื่อนสมาชิก",
    details: [
      {
        bold: "บันทึกในการทำนาว่าจะทำอะไร (กันลืม):",
        text: "ติ๊กเช็คหรือเพิ่มรายการบันทึกกิจกรรมในนา (เตรียมดิน, หว่านพันธุ์, ใส่ปุ๋ย, ถอนพันธุ์ปน) ข้อมูลจะถูกส่งไปแสดงในใบเช็คขายข้าวอัตโนมัติ"
      },
      {
        bold: "แจ้งปัญหา / ดูว่าแปลงไหนมีปัญหาอะไรบ้าง:",
        text: "บันทึกแจ้งปัญหาโรคข้าว แมลง หรือน้ำแล้ง และดูตารางประวัติย้อนหลังว่าแปลงไหนเคยมีปัญหาอะไรและแก้ไขอย่างไร"
      },
      {
        bold: "แบ่งปันข้อมูลในการทำนา:",
        text: "โพสต์แชร์เทคนิคการดูแลข้าวและวิธีแก้ปัญหาให้สมาชิกและเกษตรกรทั้งกลุ่มได้เรียนรู้ร่วมกัน"
      }
    ],
    actionText: "ไปที่หน้าบันทึกทำนา & แจ้งปัญหา",
    actionUrl: "checklists.html"
  },
  {
    step: 4,
    title: "บทที่ 4: แนวโน้มราคาข้าว (วันนี้/พรุ่งนี้) & สถานะฝนตก-ฝนแล้ง",
    badge: "ข้อมูลตลาด & สภาพอากาศสด",
    icon: "⛅",
    summary: "เปรียบเทียบราคาข้าววันนี้กับวันพรุ่งนี้ พร้อมตรวจเช็คสถานะฝนตกและฝนแล้ง",
    details: [
      {
        bold: "แนวโน้มของราคาข้าว (วันนี้ และ วันพรุ่งนี้):",
        text: "ดูราคารับซื้อวันนี้เทียบกับราคาคาดการณ์วันพรุ่งนี้ของแต่ละสายพันธุ์ เพื่อตัดสินใจจังหวะนำข้าวไปขายให้ได้ราคาดีที่สุด"
      },
      {
        bold: "สถานะฝนตก และ ฝนแล้ง:",
        text: "ดึงข้อมูลดาวเทียมสดเพื่อแจ้งสถานะชัดเจนว่าวันนี้ 'ฝนตก', 'ปกติ' หรือ 'เฝ้าระวังฝนแล้ง' พร้อมพยากรณ์ล่วงหน้า 7 วัน"
      }
    ],
    actionText: "ไปที่หน้าราคาข้าว & สถานะฝน",
    actionUrl: "weather.html"
  },
  {
    step: 5,
    title: "บทที่ 5: ตัวเช็คประวัติเอาไปแสดงเวลาไปขายข้าว",
    badge: "เพิ่มความน่าเชื่อถือต่อโรงสี",
    icon: "🏅",
    summary: "ดึงประวัติลิสต์การทำงานที่บันทึกไว้มาออกใบรับรองดิจิทัลสำหรับแสดงตอนขายข้าว",
    details: [
      {
        bold: "ดึงข้อมูลจากลิสต์ประวัติการทำงานจริง:",
        text: "แสดงชื่อเจ้าของแปลง จำนวนไร่ พันธุ์ข้าว รายการบันทึกการทำนา และประวัติการดูแลปัญหาแปลงนาอย่างโปร่งใส"
      },
      {
        bold: "รับรองโดยประธานอานุก & รองประธานวัชรา:",
        text: "มีตรารับรองกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 สามารถเปิดบนจอมือถือให้โรงสีเช็คได้ทันที หรือกดสั่งพิมพ์ PDF ขนาด A4"
      }
    ],
    actionText: "ไปที่หน้าตัวเช็คแสดงเวลาขายข้าว",
    actionUrl: "smart-engine.html"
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
  localStorage.setItem('thunglom_guide_shown_v2', 'true');
}

function nextTourStep() {
  if (currentTourStep < totalTourSteps) {
    currentTourStep++;
    renderTourStep(currentTourStep);
  } else {
    closeUserGuide();
    showToast("พร้อมใช้งานระบบกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9!");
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
  if (stepNumberEl) stepNumberEl.innerText = `บทที่ ${stepNum} จาก ${totalTourSteps}`;

  if (contentEl) {
    contentEl.innerHTML = data.details.map((d, i) => `
      <div class="flex items-start space-x-3 p-3.5 rounded-xl bg-stone-50 border border-stone-200/90 hover:border-emerald-300 transition">
        <span class="w-6 h-6 rounded-full bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
          ${i + 1}
        </span>
        <div class="text-xs leading-relaxed">
          <strong class="text-stone-900 font-bold block sm:inline">${d.bold}</strong>
          <span class="text-stone-600"> ${d.text}</span>
        </div>
      </div>
    `).join('');
  }

  if (dotsContainer) {
    dotsContainer.innerHTML = [1, 2, 3, 4, 5].map(s => `
      <button onclick="openUserGuide(${s})" title="บทที่ ${s}" class="h-2.5 rounded-full transition-all duration-200 ${
        s === stepNum ? 'w-8 bg-emerald-700' : 'w-2.5 bg-stone-300 hover:bg-stone-400'
      }"></button>
    `).join('');
  }

  if (prevBtn) {
    if (stepNum === 1) {
      prevBtn.classList.add('opacity-40', 'pointer-events-none');
    } else {
      prevBtn.classList.remove('opacity-40', 'pointer-events-none');
    }
  }

  if (nextBtn) {
    if (stepNum === totalTourSteps) {
      nextBtn.innerHTML = `<span>เข้าใจแล้ว เริ่มใช้งาน</span> <i data-lucide="check" class="w-4 h-4 ml-1"></i>`;
      nextBtn.className = "px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition flex items-center shadow-sm";
    } else {
      nextBtn.innerHTML = `<span>บทถัดไป</span> <i data-lucide="arrow-right" class="w-4 h-4 ml-1"></i>`;
      nextBtn.className = "px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition flex items-center shadow-sm";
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
    <div id="modalUserGuide" class="hidden fixed inset-0 z-50 overflow-y-auto bg-stone-950/75 backdrop-blur-xs items-center justify-center p-4">
      <div class="relative bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-stone-200 my-8 view-transition">
        
        <div class="bg-emerald-950 text-white px-6 py-4 flex items-center justify-between border-b border-emerald-800">
          <div class="flex items-center space-x-3">
            <span class="text-2xl" id="tourStepIcon">🗺️</span>
            <div>
              <span class="text-[11px] font-bold tracking-wide text-amber-300 block" id="tourStepBadge">กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9</span>
              <h3 class="font-display font-bold text-sm sm:text-base text-white" id="tourStepTitle">คู่มือการใช้งานระบบ</h3>
            </div>
          </div>
          <button onclick="closeUserGuide()" title="ปิดคู่มือ" class="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <div class="p-6 text-stone-800 space-y-4">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-emerald-800" id="tourStepIndicator">บทที่ 1 จาก 5</span>
            <div class="flex items-center space-x-1.5" id="tourDotsContainer"></div>
          </div>

          <p class="text-xs text-stone-600 font-medium pb-2 border-b border-stone-100" id="tourStepSummary"></p>

          <div class="space-y-2.5 max-h-[52vh] overflow-y-auto custom-scroll pr-1" id="tourStepContent"></div>

          <div class="pt-4 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <button id="tourJumpActionBtn" class="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold border border-emerald-200 transition text-center">
              ไปยังหน้านี้
            </button>
            <div class="flex items-center space-x-2 w-full sm:w-auto justify-end">
              <button id="tourPrevBtn" onclick="prevTourStep()" class="px-3.5 py-2 rounded-xl border border-stone-300 text-stone-700 font-semibold hover:bg-stone-50 transition">
                ← ย้อนกลับ
              </button>
              <button id="tourNextBtn" onclick="nextTourStep()" class="px-4 py-2 rounded-xl bg-stone-900 text-white font-bold transition flex items-center shadow-sm">
                <span>บทถัดไป</span>
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
}
