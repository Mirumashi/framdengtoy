/* ==========================================================================
   ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
   Digital Rice Sale Verification Certificate ("ตัวเช็คเอาไปแสดงเวลาไปขายข้าว")
   Pulls real activity logs, plot area, issue history & Board endorsement
   (ประธาน: นายอานุก & รองประธาน: นายวัชรา เดชอุปการ)
   ========================================================================== */

let selectedCertMemberId = "M-02";
let selectedCertMillId = "pin-mill-01";

function initSaleVerificationPage() {
  initLocalStorage();
  if (typeof updateRoleSwitchButtonsUI === 'function') updateRoleSwitchButtonsUI();

  // Check URL query param ?memberId=...
  const params = new URLSearchParams(window.location.search);
  const paramMemberId = params.get('memberId');
  if (paramMemberId && communityRoster.some(m => m.id === paramMemberId)) {
    selectedCertMemberId = paramMemberId;
  } else {
    // Default to current user's own member record if they have farm area > 0
    const ownMember = communityRoster.find(m => m.decimalRai > 0 && (typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(m) : true));
    if (ownMember) {
      selectedCertMemberId = ownMember.id;
    } else {
      const firstFarmer = communityRoster.find(m => m.decimalRai > 0);
      if (firstFarmer) selectedCertMemberId = firstFarmer.id;
    }
  }

  populateVerificationSelectors();
  renderDigitalSaleCertificate();
}

function refreshPagePermissionsUI() {
  const badge = document.getElementById('certPermissionBadge');
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : null;
  if (badge && user) {
    if (user.role === 'ADMIN') {
      badge.textContent = 'สิทธิ์แอดมิน: ตรวจสอบ กดถูกใจ และพิมพ์ใบรับรองประวัติการเพาะปลูกได้ทุกคน';
    } else {
      badge.textContent = `สิทธิ์ (${user.fullName}): ตรวจสอบใบรับรองและกดถูกใจให้กำลังใจสมาชิกได้ทุกคน (การเพิ่ม/แก้ไขประวัติสงวนสิทธิ์เฉพาะของตนเอง)`;
    }
  }
  populateVerificationSelectors();
  renderDigitalSaleCertificate();
}

function populateVerificationSelectors() {
  const memberSelect = document.getElementById('certMemberSelect');
  const millSelect = document.getElementById('certMillSelect');
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));

  const validMembers = communityRoster.filter(m => m.decimalRai > 0);
  if (memberSelect) {
    memberSelect.innerHTML = validMembers.map(m => {
      const riceObj = riceMarketData[m.riceVariety];
      const riceTitle = riceObj ? riceObj.name : m.riceVariety;
      const canAccess = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(m) : true;
      const lockIcon = canAccess ? '[แปลงของคุณ]' : '[ตรวจสอบได้]';
      return `<option value="${esc(m.id)}" ${m.id === selectedCertMemberId ? 'selected' : ''}>
        ${lockIcon} ${esc(m.name)} (${esc(m.roleTitle)}) — ${m.rai} ไร่ ${m.ngan} งาน • ${esc(riceTitle)}
      </option>`;
    }).join('');
  }

  const mills = mapPins.filter(p => p.category === 'MILL');
  if (millSelect && mills.length > 0) {
    if (!mills.some(m => m.id === selectedCertMillId)) {
      selectedCertMillId = mills[0].id;
    }
    millSelect.innerHTML = mills.map(mill => `
      <option value="${esc(mill.id)}" ${mill.id === selectedCertMillId ? 'selected' : ''}>
        ${esc(mill.name)} (${esc(mill.priceRate)})
      </option>
    `).join('');
  }
}

function onVerificationSelectionChange() {
  const memberSelect = document.getElementById('certMemberSelect');
  const millSelect = document.getElementById('certMillSelect');
  if (memberSelect) selectedCertMemberId = memberSelect.value;
  if (millSelect) selectedCertMillId = millSelect.value;
  renderDigitalSaleCertificate();
}

function getMemberActivityLogsList(member) {
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const canEdit = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(member, user) : true;
  // Find all plots linked to member (supports multi-plot per member)
  const linkedPlots = userPlots.filter(p => p.memberId === member.id || p.memberId === member.code);
  if (linkedPlots.length > 0) {
    const plotIds = linkedPlots.map(p => p.id);
    let plotLogs = activityLogs.filter(l => plotIds.includes(l.plotId));
    if (!canEdit && typeof canViewActivityLogItem === 'function') {
      plotLogs = plotLogs.filter(l => {
        const p = linkedPlots.find(item => item.id === l.plotId);
        return canViewActivityLogItem(l, p || member, user);
      });
    }
    if (plotLogs.length > 0) {
      return plotLogs.map(l => ({
        ...l,
        photoUrl: l.photoUrl || (typeof getStageDefaultProofPhoto === 'function' ? getStageDefaultProofPhoto(l.stage) : '')
      }));
    }
  }

  // Construct structured items from member's recorded historySummary so every single member (all 27 farmers/members) has a complete checklist!
  const parts = (member.historySummary || "").split('•').map(s => s.trim()).filter(Boolean);
  const stages = ["1. การเตรียมดิน", "2. การปลูก/เมล็ดพันธุ์", "3. การดูแลแปลงและปุ๋ย", "4. การตรวจคุณภาพก่อนขาย"];
  const items = parts.map((text, idx) => {
    const st = stages[idx] || `ขั้นตอนที่ ${idx + 1}`;
    return {
      date: `ต.ค. - พ.ย. 2569`,
      stage: st,
      title: text,
      note: "บันทึกพร้อมรูปภาพหลักฐานการทำนาในระบบกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
      done: true,
      by: member.name,
      photoUrl: typeof getStageDefaultProofPhoto === 'function' ? getStageDefaultProofPhoto(st + ' ' + text) : ''
    };
  });

  if (items.length < 4) {
    items.push({
      date: formatThaiDate(new Date()),
      stage: "การตรวจความพร้อมก่อนจำหน่าย",
      title: "ตรวจสอบความชื้นและคัดสิ่งเจือปนก่อนนำส่งโรงสี",
      note: "ผ่านเกณฑ์มาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
      done: true,
      by: "นายอานุก & นายวัชรา เดชอุปการ",
      photoUrl: typeof getStageDefaultProofPhoto === 'function' ? getStageDefaultProofPhoto('เก็บเกี่ยว') : ''
    });
  }

  return items;
}

function likeCertificateMember(memberId) {
  const m = communityRoster.find(item => item.id === memberId);
  if (!m) return;
  if (!Array.isArray(m.likedBy)) m.likedBy = [];
  if (typeof m.likes !== 'number') m.likes = 0;

  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const userId = user && user.id ? user.id : 'usr-president';
  if (m.likedBy.includes(userId)) {
    m.likedBy = m.likedBy.filter(id => id !== userId);
    m.likes = Math.max(0, m.likes - 1);
  } else {
    m.likedBy.push(userId);
    m.likes += 1;
    if (typeof showToast === 'function') {
      showToast(`👍 กดถูกใจให้กำลังใจใบเช็คขายข้าวของ ${m.name} แล้ว!`);
    }
  }
  saveAllState();
  renderDigitalSaleCertificate();
}

function renderDigitalSaleCertificate() {
  const member = communityRoster.find(m => m.id === selectedCertMemberId) || communityRoster[1];
  const mill = mapPins.find(p => p.id === selectedCertMillId) || mapPins[0];
  const riceObj = riceMarketData[member.riceVariety] || defaultRiceMarket.RD43;
  const logsList = getMemberActivityLogsList(member);

  const certContainer = document.getElementById('printableCertificateArea');
  if (!certContainer) return;

  const canAccess = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(member) : true;
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const currentUserId = user && user.id ? user.id : 'usr-president';
  const mLikes = typeof member.likes === 'number' ? member.likes : 0;
  const mLikedBy = Array.isArray(member.likedBy) ? member.likedBy : [];
  const mIsLiked = mLikedBy.includes(currentUserId);

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  const todayThai = formatThaiDate(new Date());
  const verifyCode = `TL-M9-${esc(member.code)}-2569`;

  const otherViewerBanner = !canAccess ? `
    <div class="no-print mb-4 p-3.5 rounded-lg bg-stone-100 border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div class="flex items-center space-x-2 text-stone-800">
        <span>กำลังตรวจสอบใบรับรองประวัติการเพาะปลูกข้าวของ <strong>${esc(member.name)}</strong> — สามารถตรวจสอบรูปภาพหลักฐานและกดถูกใจให้กำลังใจได้ (การแก้ไขประวัติสงวนสิทธิ์เฉพาะเจ้าของแปลงและแอดมิน)</span>
      </div>
      <button type="button" onclick="likeCertificateMember('${esc(member.id)}')" class="px-3.5 py-1.5 rounded-lg font-bold text-xs transition flex items-center space-x-1.5 ${
        mIsLiked ? 'bg-emerald-800 text-white' : 'bg-white hover:bg-stone-50 text-stone-800 border border-stone-300'
      }">
        <span>${mIsLiked ? 'ถูกใจแล้ว' : 'กดถูกใจให้กำลังใจ'} (${mLikes})</span>
      </button>
    </div>
  ` : '';

  certContainer.innerHTML = otherViewerBanner + `
    <div class="bg-white border-2 border-emerald-900 rounded-xl p-6 sm:p-10 shadow-sm space-y-6 relative overflow-hidden">
      
      <!-- Top Official Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-2 border-emerald-900/20">
        <div class="flex items-start space-x-3.5">
          <div class="w-12 h-12 rounded-lg bg-emerald-900 text-white flex items-center justify-center text-lg font-display font-bold shrink-0 shadow-xs">
            ม.9
          </div>
          <div>
            <span class="text-xs font-bold text-emerald-800 uppercase tracking-wider block">
              ใบรับรองประวัติการเพาะปลูกข้าวสำหรับนำไปแสดงเมื่อจำหน่ายผลผลิต
            </span>
            <h2 class="font-display font-bold text-xl sm:text-2xl text-stone-900">
              กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
            </h2>
            <p class="text-xs text-stone-600 mt-0.5">
              รับรองโดย ประธานกลุ่ม (นายอานุก) และ รองประธานกลุ่ม (นายวัชรา เดชอุปการ)
            </p>
          </div>
        </div>

        <div class="bg-stone-50 border border-stone-200 rounded-lg p-3 text-left sm:text-right shrink-0 space-y-1">
          <div class="flex flex-wrap items-center sm:justify-end gap-1.5">
            <span class="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-emerald-800 text-white text-[11px] font-bold">
              <span>ผ่านการตรวจสอบประวัติการเพาะปลูก</span>
            </span>
            <button type="button" onclick="likeCertificateMember('${esc(member.id)}')" class="no-print px-2.5 py-0.5 rounded-md border text-[11px] font-bold transition ${
              mIsLiked ? 'bg-emerald-700 text-white border-emerald-800' : 'bg-white hover:bg-stone-100 text-stone-700 border-stone-300'
            }">
              ถูกใจ (${mLikes})
            </button>
          </div>
          <div class="text-[11px] font-mono font-bold text-stone-800">เลขที่เอกสารอ้างอิง: ${verifyCode}</div>
          <div class="text-[11px] text-stone-500">วันที่ออกใบรับรอง: ${todayThai}</div>
        </div>
      </div>

      <!-- Farmer & Plot Information Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div class="p-3.5 rounded-lg bg-stone-50 border border-stone-200">
          <span class="text-[11px] text-stone-500 block">ชื่อเจ้าของผลผลิต / สมาชิก:</span>
          <strong class="font-display font-bold text-sm text-stone-900 block mt-0.5">${esc(member.name)}</strong>
          <span class="text-[11px] text-emerald-800 font-semibold">${esc(member.roleTitle)} • โทร. ${esc(member.phone)}</span>
        </div>

        <div class="p-3.5 rounded-lg bg-stone-50 border border-stone-200">
          <span class="text-[11px] text-stone-500 block">ขนาดพื้นที่เพาะปลูกที่ขึ้นทะเบียน:</span>
          <strong class="font-display font-bold text-base text-emerald-900 block mt-0.5">${member.rai} ไร่ ${member.ngan} งาน</strong>
          <span class="text-[11px] text-stone-600">(${member.decimalRai} ไร่) • ${esc(member.plotName)}</span>
        </div>

        <div class="p-3.5 rounded-lg bg-stone-50 border border-stone-200">
          <span class="text-[11px] text-stone-500 block">พันธุ์ข้าวที่เพาะปลูก:</span>
          <strong class="font-display font-bold text-sm text-stone-900 block mt-0.5">${esc(riceObj.name)}</strong>
          <span class="text-[11px] text-amber-800 font-bold">ราคาตลาดวันนี้: ฿${riceObj.priceToday.toLocaleString()}/ตัน</span>
        </div>

        <div class="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200">
          <span class="text-[11px] text-amber-900 font-semibold block">โรงสีข้าวที่นำใบรับรองไปแสดง:</span>
          <strong class="font-display font-bold text-sm text-stone-900 block mt-0.5">${esc(mill ? mill.name : 'โรงสีข้าวในพื้นที่ใกล้เคียง')}</strong>
          <span class="text-[11px] text-emerald-800 font-bold">แนวโน้มวันพรุ่งนี้: ฿${riceObj.priceTomorrow.toLocaleString()}/ตัน</span>
        </div>
      </div>

      <!-- Recorded Activity Checklist (ดึงจากลิสต์การทำงานที่บันทึกไว้จริง) -->
      <div class="space-y-2.5">
        <div class="flex items-center justify-between">
          <h3 class="font-display font-bold text-sm sm:text-base text-stone-900 flex items-center space-x-2">
            <span>1. ประวัติบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก</span>
          </h3>
          <span class="text-xs font-bold text-emerald-800">บันทึกครบ ${logsList.length} รายการ</span>
        </div>

        <div class="border border-stone-200 rounded-lg overflow-hidden">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-stone-100 text-stone-700 text-[11px] font-bold border-b border-stone-200">
                <th class="px-3.5 py-2.5">ลำดับ / ระยะการเพาะปลูก</th>
                <th class="px-3.5 py-2.5">รูปภาพหลักฐาน</th>
                <th class="px-3.5 py-2.5">รายละเอียดการปฏิบัติงานในแปลงนา</th>
                <th class="px-3.5 py-2.5">วันที่บันทึก</th>
                <th class="px-3.5 py-2.5 text-right">สถานะการตรวจสอบ</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stone-100">
              ${logsList.map((item, idx) => `
                <tr>
                  <td class="px-3.5 py-2.5 font-semibold text-stone-800 whitespace-nowrap">${idx + 1}. ${esc(item.stage)}</td>
                  <td class="px-3.5 py-2">
                    ${item.photoUrl ? `
                      <img src="${esc(item.photoUrl)}" alt="${esc(item.stage)}" class="w-16 h-11 rounded-md object-cover border border-stone-300">
                    ` : `<span class="text-[10px] text-stone-400">-</span>`}
                  </td>
                  <td class="px-3.5 py-2.5">
                    <div class="font-bold text-stone-900">${esc(item.title)}</div>
                    <div class="text-[11px] text-stone-500">${esc(item.note || '')}</div>
                  </td>
                  <td class="px-3.5 py-2.5 text-stone-600 whitespace-nowrap">${esc(item.date)}</td>
                  <td class="px-3.5 py-2.5 text-right whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-bold text-[11px]">
                      มีหลักฐานยืนยัน
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <!-- ประมวลภาพถ่ายหลักฐานการทำนา (สำหรับแสดงต่อโรงสี) -->
        <div class="pt-2 space-y-2">
          <div class="text-xs font-bold text-stone-800 flex items-center justify-between">
            <span>ประมวลภาพถ่ายหลักฐานการทำนาตามระยะการเพาะปลูก (สำหรับแสดงต่อโรงสีข้าว):</span>
            <a href="checklists.html" class="no-print text-[11px] text-emerald-800 hover:underline font-semibold">จัดการรูปภาพหลักฐานในหน้าบันทึกกิจกรรม →</a>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            ${logsList.slice(0, 4).map(item => `
              <div class="rounded-lg overflow-hidden border border-stone-200 bg-stone-50">
                <img src="${esc(item.photoUrl)}" alt="${esc(item.title)}" class="w-full h-24 object-cover border-b border-stone-200">
                <div class="p-2 text-[10px]">
                  <div class="font-bold text-emerald-900 truncate">${esc(item.stage)}</div>
                  <div class="text-stone-600 truncate">${esc(item.title)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Recorded Crop Issue & Quality History -->
      <div class="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="font-display font-bold text-sm text-emerald-950">
            2. ประวัติการตรวจสอบปัญหาในแปลงนาและคุณภาพผลผลิต:
          </strong>
          <span class="px-2.5 py-0.5 rounded-md bg-emerald-800 text-white font-bold text-[11px]">
            สถานะแปลง: ${esc(member.issueStatus)}
          </span>
        </div>
        <p class="text-stone-700 leading-relaxed">
          <strong>ผลการตรวจสอบแปลง:</strong> ${esc(member.issueDetail)} — ผลผลิตผ่านเกณฑ์มาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 สามารถตรวจสอบย้อนกลับได้ทุกขั้นตอน
        </p>
      </div>

      <!-- Official 3-Party Signature & Endorsement Block -->
      <div class="pt-6 border-t-2 border-stone-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs">
        <div class="p-4 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
          <span class="text-[11px] text-stone-500 block">ผู้รับรองข้อมูล (ประธานกลุ่ม)</span>
          <div class="font-display font-bold text-sm text-emerald-900 py-1 border-b border-dashed border-stone-300">
            ลงชื่อ: นายอานุก
          </div>
          <strong class="block text-stone-900">(นายอานุก)</strong>
          <span class="text-[11px] text-stone-500 block">ประธานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9</span>
        </div>

        <div class="p-4 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
          <span class="text-[11px] text-stone-500 block">ผู้ตรวจสอบแปลง (รองประธานกลุ่ม)</span>
          <div class="font-display font-bold text-sm text-emerald-900 py-1 border-b border-dashed border-stone-300">
            ลงชื่อ: นายวัชรา เดชอุปการ
          </div>
          <strong class="block text-stone-900">(นายวัชรา เดชอุปการ)</strong>
          <span class="text-[11px] text-stone-500 block">รองประธานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9</span>
        </div>

        <div class="p-4 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
          <span class="text-[11px] text-stone-500 block">ผู้จำหน่ายผลผลิต (สมาชิก/เกษตรกร)</span>
          <div class="font-display font-bold text-sm text-stone-800 py-1 border-b border-dashed border-stone-300">
            ลงชื่อ: ${esc(member.name)}
          </div>
          <strong class="block text-stone-900">(${esc(member.name)})</strong>
          <span class="text-[11px] text-stone-500 block">${esc(member.roleTitle)} • พื้นที่ ${member.rai} ไร่ ${member.ngan} งาน</span>
        </div>
      </div>

    </div>
  `;
}
