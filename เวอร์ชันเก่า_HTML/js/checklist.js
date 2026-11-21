/* ==========================================================================
   ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
   1. ระบบบันทึกการทำนา (แก้ปัญหาลืมบันทึกว่าจะทำอะไร + ส่งข้อมูลไปใบเช็คขายข้าว)
   2. ระบบแจ้งปัญหา & ดูประวัติว่าแปลงไหนมีปัญหาอะไรบ้าง
   3. กระดานแบ่งปันข้อมูลในการทำนาระหว่างสมาชิก
   ========================================================================== */

let selectedLogPlotFilter = 'ALL';
let pendingNewLogPhotoDataUrl = null;
let pendingNewIssuePhotoDataUrl = null;
let targetUploadLogId = null;
let targetUploadStageName = null;
let activeIssueTargetFilter = 'ALL';
let selectedIssueTargetAudience = 'GROUP_ORG';

function getIssueStatusBadgeMeta(status) {
  if (status === 'รอดำเนินการ') {
    return {
      label: 'รอดำเนินการ',
      colorKey: 'RED',
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-300'
    };
  }
  if (status === 'กำลังตรวจสอบ' || status === 'กำลังติดตาม') {
    return {
      label: 'กำลังตรวจสอบ',
      colorKey: 'YELLOW',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300'
    };
  }
  return {
    label: 'แก้ไขแล้ว',
    colorKey: 'GREEN',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300'
  };
}

function setPendingNewIssuePhoto(dataUrl) {
  pendingNewIssuePhotoDataUrl = dataUrl || null;
  const wrap = document.getElementById('newIssuePhotoPreviewWrap');
  const img = document.getElementById('newIssuePhotoPreviewImg');
  if (!wrap || !img) return;
  if (pendingNewIssuePhotoDataUrl) {
    img.src = pendingNewIssuePhotoDataUrl;
    wrap.classList.remove('hidden');
    wrap.classList.add('flex');
  } else {
    img.src = '';
    wrap.classList.add('hidden');
    wrap.classList.remove('flex');
  }
}

function selectSampleIssuePhoto(presetKey) {
  const url = presetKey === 'SEEDLING'
    ? createPinPhotoSvg('#065f46', '#10b981', '🌱', 'หลักฐานพื้นที่ขอรับต้นกล้า', 'แปลงนาสมาชิกบ้านทุ่งล้อม ม.9')
    : createPinPhotoSvg('#991b1b', '#dc2626', '🍂', 'หลักฐานอาการโรคพืช/ศัตรูข้าว', 'ถ่ายภาพจากแปลงเพาะปลูกจริง');
  setPendingNewIssuePhoto(url);
  showToast('แนบภาพหลักฐานประกอบการแจ้งปัญหาเรียบร้อยแล้ว');
}

function clearNewIssuePhoto() {
  setPendingNewIssuePhoto(null);
  const input = document.getElementById('newIssuePhotoInput');
  if (input) input.value = '';
}

async function handleNewIssuePhotoUpload(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;
  try {
    const dataUrl = typeof compressImageToDataUrl === 'function'
      ? await compressImageToDataUrl(file, 800, 0.82)
      : await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = e => resolve(e.target.result);
          reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
          reader.readAsDataURL(file);
        });
    setPendingNewIssuePhoto(dataUrl);
    showToast('แนบรูปภาพหลักฐานประกอบการแจ้งปัญหาเรียบร้อยแล้ว');
  } catch (err) {
    showToast('เกิดข้อผิดพลาดในการอ่านไฟล์รูปภาพ');
  }
}

function getSampleStagePhotoUrl(stageKey) {
  switch (stageKey) {
    case 'PREP':
      return createPinPhotoSvg("#78350f", "#b45309", "🚜", "หลักฐานระยะเตรียมแปลงนา", "ไถดะ • ไถแปร • ปรับระดับหน้าดิน");
    case 'SEEDLING':
      return createPinPhotoSvg("#065f46", "#10b981", "🌱", "หลักฐานระยะกล้า / แตกกอ", "หว่านเมล็ดพันธุ์ • ปักดำ • ใส่ปุ๋ยแตกกอ");
    case 'PANICLE':
      return createPinPhotoSvg("#047857", "#059669", "🌾", "หลักฐานระยะตั้งท้อง / ออกรวง", "บำรุงต้นข้าว • ถอนพันธุ์ปน (Roguing)");
    case 'HARVEST':
      return createPinPhotoSvg("#92400e", "#d97706", "🌾", "หลักฐานระยะเก็บเกี่ยว", "ระบายน้ำก่อนเกี่ยว • เก็บเกี่ยวผลผลิต");
    default:
      return typeof getStageDefaultProofPhoto === 'function'
        ? getStageDefaultProofPhoto(stageKey)
        : createPinPhotoSvg("#065f46", "#10b981", "📸", "หลักฐานการทำนา", "กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9");
  }
}

function updateNewLogPhotoPreviewUI() {
  const box = document.getElementById('newLogPhotoPreviewBox');
  const img = document.getElementById('newLogPhotoPreviewImg');
  if (!box || !img) return;
  if (pendingNewLogPhotoDataUrl) {
    img.src = pendingNewLogPhotoDataUrl;
    box.classList.remove('hidden');
    box.classList.add('flex');
  } else {
    img.src = '';
    box.classList.add('hidden');
    box.classList.remove('flex');
  }
}

async function handleNewLogPhotoUpload(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;
  try {
    if (typeof compressImageToDataUrl === 'function') {
      pendingNewLogPhotoDataUrl = await compressImageToDataUrl(file, 800, 0.82);
    } else {
      pendingNewLogPhotoDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
        reader.readAsDataURL(file);
      });
    }
    updateNewLogPhotoPreviewUI();
    showToast("📸 แนบรูปหลักฐานการทำนาเรียบร้อย พร้อมกดบันทึกงาน");
  } catch (err) {
    showToast("เกิดข้อผิดพลาดในการอ่านไฟล์รูปภาพ");
  }
}

function selectSampleLogPhoto(stageKey) {
  pendingNewLogPhotoDataUrl = getSampleStagePhotoUrl(stageKey);
  updateNewLogPhotoPreviewUI();
  showToast("📸 เลือกภาพหลักฐานตามระยะเรียบร้อย พร้อมกดบันทึกงาน");
}

function fillQuickActivityLog(stage, title, note, sampleStageKey) {
  const stageEl = document.getElementById('newLogStage');
  const titleEl = document.getElementById('newLogTitle');
  const noteEl = document.getElementById('newLogNote');
  if (stageEl && stage) stageEl.value = stage;
  if (titleEl && title) titleEl.value = title;
  if (noteEl && note) noteEl.value = note;
  if (sampleStageKey) {
    pendingNewLogPhotoDataUrl = getSampleStagePhotoUrl(sampleStageKey);
    updateNewLogPhotoPreviewUI();
  }
  showToast(`⚡ กรอกงาน "${title}" พร้อมแนบรูปหลักฐานให้อัตโนมัติแล้ว กด "+ บันทึกงาน" ได้เลย!`);
}

function clearNewLogPhoto() {
  pendingNewLogPhotoDataUrl = null;
  const fileInput = document.getElementById('newLogPhotoInput');
  if (fileInput) fileInput.value = '';
  updateNewLogPhotoPreviewUI();
}

function initChecklistPage() {
  initLocalStorage();
  refreshPagePermissionsUI();
  renderCropIssuesSection();
  renderKnowledgeSharingSection();
}

function refreshPagePermissionsUI() {
  if (typeof updateRoleSwitchButtonsUI === 'function') {
    updateRoleSwitchButtonsUI();
  }
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const isAdmin = user && String(user.role || '').toUpperCase() === 'ADMIN';
  const badgeEl = document.getElementById('checklistPermissionBadge');
  if (badgeEl) {
    if (isAdmin) {
      badgeEl.className = "text-[11px] font-bold px-3 py-1 rounded-full bg-stone-800 text-white";
      badgeEl.innerText = "⚙️ สิทธิ์แอดมินระบบ: สามารถดู กดไลค์ เพิ่ม และแก้ไขประวัติการทำนาได้ทุกแปลงในกลุ่ม";
    } else {
      badgeEl.className = "text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200";
      badgeEl.innerText = `👁️ สิทธิ์ (${user ? user.fullName : 'สมาชิก'}): ดูและกดไลค์บันทึกผู้อื่นได้ทุกแปลง (การเพิ่ม/แก้ไขสงวนสิทธิ์เฉพาะแปลงของตนเอง)`;
    }
  }

  populateChecklistPlotSelectors();
  renderActivityLogsSection();
}

function populateChecklistPlotSelectors() {
  const filterSelect = document.getElementById('logPlotFilterSelect');
  const newLogPlotSelect = document.getElementById('newLogPlotId');
  const newIssuePlotSelect = document.getElementById('newIssuePlotId');

  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const isAdmin = !user || String(user.role || '').toUpperCase() === 'ADMIN';

  const ownedPlots = userPlots.filter(p => typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(p, user) : true);
  if (!selectedLogPlotFilter) {
    selectedLogPlotFilter = 'ALL';
  }

  if (filterSelect) {
    const allOpt = `<option value="ALL" ${selectedLogPlotFilter === 'ALL' ? 'selected' : ''}>🌾 ดูทุกแปลงนาในกลุ่ม (${userPlots.length} แปลงหลัก — กดไลค์ให้กำลังใจได้ทุกแปลง)</option>` +
      (!isAdmin ? `<option value="MY_OWN" ${selectedLogPlotFilter === 'MY_OWN' ? 'selected' : ''}>👤 เฉพาะแปลงนาของฉัน (${ownedPlots.length} แปลง)</option>` : '');

    filterSelect.innerHTML = allOpt + userPlots.map(p => {
      const canAccess = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(p, user) : true;
      const lockIcon = canAccess ? '✏️ แปลงของคุณ/แก้ไขได้:' : '👁️ ดู/กดไลค์ได้:';
      return `<option value="${p.id}" ${selectedLogPlotFilter === p.id ? 'selected' : ''}>${lockIcon} ${p.name} - ${p.ownerName}</option>`;
    }).join('');
  }

  const allowedPlotsForAdd = isAdmin ? userPlots : (ownedPlots.length > 0 ? ownedPlots : userPlots.slice(0, 1));
  const addOptionsHtml = allowedPlotsForAdd.map(p => `<option value="${p.id}">${p.name} (${p.rai} ไร่ ${p.ngan} งาน - ${p.ownerName})</option>`).join('');
  if (newLogPlotSelect) newLogPlotSelect.innerHTML = addOptionsHtml;
  if (newIssuePlotSelect) newIssuePlotSelect.innerHTML = addOptionsHtml;
}

function onChangeLogPlotFilter(plotId) {
  selectedLogPlotFilter = plotId;
  renderActivityLogsSection();
}

function getTargetPlotForPrivacyControl(user) {
  if (selectedLogPlotFilter && selectedLogPlotFilter !== 'ALL' && selectedLogPlotFilter !== 'MY_OWN') {
    return userPlots.find(p => p.id === selectedLogPlotFilter) || null;
  }
  const owned = userPlots.filter(p => typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(p, user) : true);
  return owned[0] || userPlots[0] || null;
}

function renderPlotPrivacyControlBox(user) {
  const box = document.getElementById('plotHistoryPrivacyControlBox');
  if (!box) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  const targetPlot = getTargetPlotForPrivacyControl(user);
  if (!targetPlot) {
    box.innerHTML = '';
    return;
  }

  const isOwnerOrAdmin = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(targetPlot, user) : true;
  const currentMode = targetPlot.historyVisibility || 'PUBLIC_ALL';

  const modeLabels = {
    PUBLIC_ALL: 'เปิดให้สมาชิกคนอื่นดูบันทึกทั้งหมดของแปลงนี้',
    SELECTIVE: 'เปิดให้ดูเฉพาะบางบันทึก (เลือกเปิด/ปิดรายบันทึก)',
    PRIVATE_ALL: 'ปิดซ่อนบันทึกทั้งหมดของแปลงนี้ (เฉพาะเจ้าของแปลงและแอดมิน)'
  };

  if (!isOwnerOrAdmin) {
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="font-bold text-stone-900">สถานะการเปิดเผยบันทึกของแปลง "${esc(targetPlot.name)}" (${esc(targetPlot.ownerName)}):</span>
          <span class="ml-1.5 px-2.5 py-0.5 rounded-md bg-white border border-stone-300 font-bold text-emerald-900">${modeLabels[currentMode] || modeLabels.PUBLIC_ALL}</span>
        </div>
        <span class="text-[11px] text-stone-500">ป้องกันการแก้ไข: เกษตรกรและสมาชิกอื่นไม่สามารถแก้ไขบันทึกของแปลงนี้ได้</span>
      </div>
    `;
    return;
  }

  box.innerHTML = `
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div class="space-y-0.5">
        <div class="font-bold text-emerald-950 flex items-center space-x-1.5">
          <span>ตั้งค่าการเปิดให้คนอื่นดูบันทึกนาของแปลง: "${esc(targetPlot.name)}"</span>
        </div>
        <p class="text-[11px] text-stone-600">
          เกษตรกรคนอื่นไม่สามารถแก้ไขบันทึกของคุณได้ และคุณสามารถเลือกเปิดให้ดูทั้งหมด ปิดทั้งหมด หรือเปิดเฉพาะบางบันทึกได้
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" onclick="setPlotHistoryVisibility('${esc(targetPlot.id)}', 'PUBLIC_ALL')" class="px-3 py-1.5 rounded-md text-[11px] font-bold transition ${
          currentMode === 'PUBLIC_ALL' ? 'bg-emerald-800 text-white shadow-2xs' : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-100'
        }">
          เปิดให้ดูทั้งหมด
        </button>
        <button type="button" onclick="setPlotHistoryVisibility('${esc(targetPlot.id)}', 'SELECTIVE')" class="px-3 py-1.5 rounded-md text-[11px] font-bold transition ${
          currentMode === 'SELECTIVE' ? 'bg-amber-600 text-white shadow-2xs' : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-100'
        }">
          เปิดเฉพาะบางบันทึก
        </button>
        <button type="button" onclick="setPlotHistoryVisibility('${esc(targetPlot.id)}', 'PRIVATE_ALL')" class="px-3 py-1.5 rounded-md text-[11px] font-bold transition ${
          currentMode === 'PRIVATE_ALL' ? 'bg-stone-800 text-white shadow-2xs' : 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-100'
        }">
          ปิดซ่อนทั้งหมด
        </button>
      </div>
    </div>
  `;
}

function setPlotHistoryVisibility(plotId, visibilityMode) {
  const plot = userPlots.find(p => p.id === plotId);
  if (!plot) return;
  if (typeof canAccessOrEditMemberHistory === 'function' && !canAccessOrEditMemberHistory(plot)) {
    if (typeof alert === 'function') {
      alert("เฉพาะเจ้าของแปลงนาและแอดมินเท่านั้นที่สามารถเปลี่ยนการตั้งค่าความเป็นส่วนตัวของบันทึกนาได้");
    }
    return;
  }

  plot.historyVisibility = visibilityMode;
  if (typeof communityRoster !== 'undefined' && Array.isArray(communityRoster)) {
    const member = communityRoster.find(m => m.id === plot.memberId || m.code === plot.memberId);
    if (member) member.historyVisibility = visibilityMode;
  }

  saveAllState();
  renderActivityLogsSection();
  const modeMsg = visibilityMode === 'PUBLIC_ALL'
    ? 'เปิดให้สมาชิกคนอื่นดูบันทึกทั้งหมดของแปลงนี้แล้ว'
    : (visibilityMode === 'SELECTIVE' ? 'ตั้งค่าเป็นโหมดเปิดเฉพาะบางบันทึก (กดสลับเปิด/ซ่อนที่แต่ละรายการได้เลย)' : 'ปิดซ่อนบันทึกทั้งหมดของแปลงนี้จากผู้อื่นแล้ว');
  showToast(modeMsg);
}

function toggleActivityLogPublicVisibility(logId) {
  const item = activityLogs.find(l => l.id === logId);
  if (!item) return;
  const plot = userPlots.find(p => p.id === item.plotId);
  if (plot && typeof canAccessOrEditMemberHistory === 'function' && !canAccessOrEditMemberHistory(plot)) {
    if (typeof alert === 'function') {
      alert("เฉพาะเจ้าของแปลงนาและแอดมินเท่านั้นที่สามารถเปิด/ปิดการมองเห็นของแต่ละบันทึกได้");
    }
    return;
  }

  item.isPublic = item.isPublic === false ? true : false;
  if (plot && !item.isPublic && plot.historyVisibility === 'PUBLIC_ALL') {
    plot.historyVisibility = 'SELECTIVE';
  }
  saveAllState();
  renderActivityLogsSection();
  showToast(item.isPublic ? `เปิดให้คนอื่นดูบันทึก "${item.title}" ได้แล้ว` : `ซ่อนบันทึก "${item.title}" เป็นส่วนตัวแล้ว (คนอื่นจะไม่เห็นรายการนี้)`);
}

// =========================================================
// 1. บันทึกในการทำนาว่าจะทำอะไร (ACTIVITY LOGS)
// =========================================================
function renderActivityLogsSection() {
  const container = document.getElementById('activityLogsContainer');
  if (!container) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const currentUserId = user && user.id ? user.id : 'usr-president';

  renderPlotPrivacyControlBox(user);

  let viewingOtherBannerHtml = '';
  if (selectedLogPlotFilter !== 'ALL' && selectedLogPlotFilter !== 'MY_OWN') {
    const targetPlot = userPlots.find(p => p.id === selectedLogPlotFilter);
    const hasAccess = targetPlot && (typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(targetPlot, user) : true);
    if (targetPlot && !hasAccess) {
      viewingOtherBannerHtml = `
        <div class="p-3.5 rounded-lg bg-stone-100 border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center space-x-2 text-stone-800">
            <span>กำลังตรวจสอบบันทึกกิจกรรมการทำนาของ <strong>${esc(targetPlot.ownerName)} (${esc(targetPlot.name)})</strong> — แสดงเฉพาะรายการที่เจ้าของแปลงเปิดให้ดูเท่านั้น (ห้ามแก้ไขบันทึกของผู้อื่น)</span>
          </div>
          <button type="button" onclick="onChangeLogPlotFilter('MY_OWN');populateChecklistPlotSelectors();" class="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-[11px] transition shrink-0">
            สลับดูเฉพาะแปลงของฉัน
          </button>
        </div>
      `;
    }
  }

  let rawFiltered = activityLogs;
  if (selectedLogPlotFilter === 'ALL') {
    rawFiltered = activityLogs;
  } else if (selectedLogPlotFilter === 'MY_OWN') {
    rawFiltered = activityLogs.filter(l => {
      const p = userPlots.find(item => item.id === l.plotId);
      return p && (typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(p, user) : true);
    });
  } else {
    rawFiltered = activityLogs.filter(l => l.plotId === selectedLogPlotFilter);
  }

  // Enforce privacy visibility filter for non-owners
  let hiddenCount = 0;
  const filtered = rawFiltered.filter(l => {
    const p = userPlots.find(item => item.id === l.plotId);
    const canSee = typeof canViewActivityLogItem === 'function' ? canViewActivityLogItem(l, p, user) : true;
    if (!canSee) hiddenCount += 1;
    return canSee;
  });

  const doneCount = filtered.filter(l => l.done).length;
  const totalCount = filtered.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const progressTextEl = document.getElementById('logProgressSummary');
  const progressBarEl = document.getElementById('logProgressBar');
  if (progressTextEl) progressTextEl.innerText = `ดำเนินการแล้ว ${doneCount} / ${totalCount} รายการ (${pct}%)`;
  if (progressBarEl) progressBarEl.style.width = `${pct}%`;

  renderStagePhotoAlbum(filtered, user);

  if (filtered.length === 0) {
    const emptyMsg = hiddenCount > 0
      ? `เจ้าของแปลงได้ตั้งค่าปิดซ่อนบันทึกการทำนาไว้ (${hiddenCount} รายการเป็นบันทึกส่วนตัว)`
      : `ยังไม่มีรายการบันทึกสำหรับตัวกรองนี้ สามารถเพิ่มรายการบันทึกด้านบนได้ทันที`;
    container.innerHTML = viewingOtherBannerHtml + `<div class="p-6 text-center text-xs text-stone-500 bg-stone-50 rounded-lg border border-stone-200">${emptyMsg}</div>`;
    return;
  }

  const hiddenNoticeHtml = hiddenCount > 0
    ? `<div class="px-3.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">มีบันทึกส่วนตัวที่เจ้าของแปลงปิดซ่อนไว้ ${hiddenCount} รายการ (แสดงเฉพาะรายการที่เจ้าของเปิดให้ดู)</div>`
    : '';

  container.innerHTML = viewingOtherBannerHtml + hiddenNoticeHtml + filtered.map(log => {
    const plot = userPlots.find(p => p.id === log.plotId);
    const plotLabel = plot ? `${plot.name} (${plot.ownerName})` : 'แปลงนาสมาชิก ม.9';
    const canModify = !plot || (typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(plot, user) : true);
    const proofPhoto = log.photoUrl || getSampleStagePhotoUrl(log.stage);
    const likesCount = typeof log.likes === 'number' ? log.likes : 0;
    const likedBy = Array.isArray(log.likedBy) ? log.likedBy : [];
    const isLiked = likedBy.includes(currentUserId);
    const isItemPublic = log.isPublic !== false && (!plot || plot.historyVisibility !== 'PRIVATE_ALL');

    return `
      <div class="p-4 rounded-lg border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        log.done ? 'bg-stone-50/70 border-stone-200' : 'bg-white border-amber-300 shadow-2xs'
      }">
        <div class="flex items-start space-x-3.5">
          <input type="checkbox" ${log.done ? 'checked' : ''} ${canModify ? '' : 'disabled'} onchange="toggleActivityLogDone('${esc(log.id)}')" class="mt-1 w-4 h-4 rounded text-emerald-700 focus:ring-emerald-600 cursor-pointer shrink-0">

          <!-- Thumbnail รูปหลักฐานการทำนา -->
          <div onclick="openLogPhotoModal('${esc(log.id)}')" class="relative w-20 h-16 sm:w-24 sm:h-16 rounded-lg overflow-hidden border border-stone-300 bg-stone-100 shrink-0 cursor-pointer group shadow-2xs" title="คลิกเพื่อดูรูปหลักฐานการทำนาขนาดใหญ่">
            <img src="${esc(proofPhoto)}" alt="${esc(log.title)}" class="w-full h-full object-cover group-hover:scale-105 transition duration-200">
            <span class="absolute bottom-0 inset-x-0 bg-stone-950/75 text-white text-[9px] font-bold text-center py-0.5">
              ดูหลักฐาน
            </span>
          </div>

          <div class="text-xs space-y-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold ${
                log.done ? 'bg-emerald-800 text-white' : 'bg-amber-100 text-amber-900 border border-amber-300'
              }">
                ${log.done ? 'ดำเนินการแล้ว' : 'รอดำเนินการ'}
              </span>
              <span class="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-semibold text-[11px]">${esc(log.stage)}</span>
              <span class="px-2 py-0.5 rounded-md font-bold text-[10px] ${
                isItemPublic ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-stone-800 text-white'
              }">
                ${isItemPublic ? 'เปิดให้สมาชิกดูได้' : 'ซ่อนเฉพาะฉัน'}
              </span>
              <span class="text-[11px] text-stone-500">${esc(log.date)} • ${esc(plotLabel)}</span>
            </div>
            <h4 class="font-bold text-sm ${log.done ? 'text-stone-900' : 'text-amber-950'}">${esc(log.title)}</h4>
            <p class="text-[11px] text-stone-600">หมายเหตุ: ${esc(log.note || '-')} (ผู้บันทึก: ${esc(log.by)})</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
          <button type="button" onclick="likeActivityLog('${esc(log.id)}')" class="px-2.5 py-1.5 rounded-md border text-[11px] font-bold transition flex items-center space-x-1 ${
            isLiked
              ? 'bg-emerald-800 text-white border-emerald-900 shadow-2xs'
              : 'bg-white hover:bg-stone-100 text-stone-700 border-stone-300'
          }" title="กดถูกใจให้กำลังใจบันทึกการทำนานี้">
            <span>${isLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'} (${likesCount})</span>
          </button>
          <button type="button" onclick="openLogPhotoModal('${esc(log.id)}')" class="px-2.5 py-1.5 rounded-md bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 text-[11px] font-semibold transition">
            ดูรูปหลักฐาน
          </button>
          ${canModify ? `
            <button type="button" onclick="toggleActivityLogPublicVisibility('${esc(log.id)}')" class="px-2.5 py-1.5 rounded-md border text-[11px] font-bold transition ${
              log.isPublic !== false
                ? 'bg-white hover:bg-stone-100 text-stone-700 border-stone-300'
                : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
            }" title="สลับการเปิดหรือซ่อนบันทึกนี้จากผู้อื่น">
              ${log.isPublic !== false ? 'ซ่อนบันทึกนี้' : 'เปิดให้คนอื่นดู'}
            </button>
            <button type="button" onclick="triggerExistingLogPhotoUpload('${esc(log.id)}')" class="px-2.5 py-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold transition">
              เปลี่ยนรูป
            </button>
            <button type="button" onclick="deleteActivityLog('${esc(log.id)}')" title="ลบรายการ" class="p-1.5 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          ` : `<span class="text-[10px] text-stone-400 font-semibold">ห้ามผู้อื่นแก้ไข</span>`}
        </div>
      </div>
    `;
  }).join('');

  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function renderStagePhotoAlbum(filteredLogs, user) {
  const albumEl = document.getElementById('stagePhotoAlbumContainer');
  if (!albumEl) return;

  const stageSlots = [
    { key: 'PREP', label: 'เตรียมแปลง', icon: '🚜', match: s => s.includes('เตรียมดิน') || s.includes('ไถ') },
    { key: 'SEEDLING', label: 'กล้า/แตกกอ', icon: '🌱', match: s => s.includes('ปลูก') || s.includes('หว่าน') || s.includes('ปักดำ') || s.includes('ดูแล') },
    { key: 'PANICLE', label: 'ตั้งท้อง/รวง', icon: '🌾', match: s => s.includes('บำรุง') || s.includes('พันธุ์ปน') || s.includes('ออกรวง') },
    { key: 'HARVEST', label: 'เก็บเกี่ยว', icon: '🌾', match: s => s.includes('เก็บเกี่ยว') || s.includes('ระบายน้ำ') }
  ];

  albumEl.innerHTML = stageSlots.map(slot => {
    const matchedLog = filteredLogs.find(l => slot.match(String(l.stage || '') + ' ' + String(l.title || '')));
    const photoUrl = matchedLog ? (matchedLog.photoUrl || getSampleStagePhotoUrl(slot.key)) : getSampleStagePhotoUrl(slot.key);
    const subtitle = matchedLog ? `${matchedLog.date} • ${matchedLog.title}` : 'คลิกเพื่อแนบรูปหลักฐานระยะนี้';
    const clickAction = matchedLog
      ? `openLogPhotoModal('${matchedLog.id}')`
      : `selectSampleLogPhoto('${slot.key}')`;

    return `
      <div class="relative rounded-2xl overflow-hidden border border-stone-300 bg-stone-100 h-36 group shadow-2xs cursor-pointer" onclick="${clickAction}">
        <img src="${photoUrl}" alt="${slot.label}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
        <div class="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/25 to-transparent flex flex-col justify-between p-3">
          <div class="flex items-center justify-between">
            <span class="px-2 py-0.5 rounded-full bg-white/90 text-stone-900 text-[10px] font-bold">
              ${slot.icon} ${slot.label}
            </span>
            ${matchedLog ? `
              <button type="button" onclick="event.stopPropagation(); triggerExistingLogPhotoUpload('${matchedLog.id}')" class="px-2 py-0.5 rounded-full bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold shadow-2xs">
                📷 เปลี่ยนรูป
              </button>
            ` : ''}
          </div>
          <div>
            <div class="font-display font-bold text-xs text-white leading-tight">${slot.label}</div>
            <div class="text-[10px] text-stone-200 truncate mt-0.5">${subtitle}</div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function triggerExistingLogPhotoUpload(logId) {
  const target = activityLogs.find(l => l.id === logId);
  if (!target) return;
  const plot = userPlots.find(p => p.id === target.plotId);
  if (plot && typeof canAccessOrEditMemberHistory === 'function' && !canAccessOrEditMemberHistory(plot)) {
    if (typeof alert === 'function') {
      alert("⛔ คุณไม่สามารถแก้ไขรูปหลักฐานการทำนาของคนอื่นได้ (อนุญาตเฉพาะแอดมินและเจ้าของแปลงนั้นๆ เอง)");
    }
    return;
  }
  targetUploadLogId = logId;
  const input = document.getElementById('existingLogPhotoInput');
  if (input) {
    input.value = '';
    input.click();
  }
}

async function handleExistingLogPhotoSelected(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file || !targetUploadLogId) return;
  const target = activityLogs.find(l => l.id === targetUploadLogId);
  if (!target) return;

  try {
    let dataUrl;
    if (typeof compressImageToDataUrl === 'function') {
      dataUrl = await compressImageToDataUrl(file, 800, 0.82);
    } else {
      dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
        reader.readAsDataURL(file);
      });
    }
    target.photoUrl = dataUrl;
    saveAllState();
    renderActivityLogsSection();
    showToast(`📸 อัปเดตรูปหลักฐานสำหรับ "${target.title}" เรียบร้อยแล้ว!`);
  } catch (err) {
    showToast("เกิดข้อผิดพลาดในการอัปโหลดรูปภาพหลักฐาน");
  } finally {
    targetUploadLogId = null;
  }
}

function openLogPhotoModal(logId) {
  const log = activityLogs.find(l => l.id === logId);
  if (!log) return;
  const plot = userPlots.find(p => p.id === log.plotId);
  const modal = document.getElementById('logPhotoEvidenceModal');
  const titleEl = document.getElementById('modalEvidenceTitle');
  const imgEl = document.getElementById('modalEvidenceImg');
  const metaEl = document.getElementById('modalEvidenceMeta');
  if (!modal || !imgEl) return;

  if (titleEl) titleEl.innerText = `📸 หลักฐานการทำนา: ${log.stage}`;
  imgEl.src = log.photoUrl || getSampleStagePhotoUrl(log.stage);
  if (metaEl) {
    metaEl.innerHTML = `
      <div class="font-bold text-stone-900 text-sm">${log.title}</div>
      <div>📍 <strong>แปลงนา:</strong> ${plot ? plot.name : 'แปลงสมาชิก ม.9'} • 📅 <strong>วันที่:</strong> ${log.date}</div>
      <div>📝 <strong>หมายเหตุ:</strong> ${log.note || '-'} • 👤 <strong>ผู้บันทึก:</strong> ${log.by}</div>
    `;
  }
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeLogPhotoModal() {
  const modal = document.getElementById('logPhotoEvidenceModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function likeActivityLog(logId) {
  const item = activityLogs.find(l => l.id === logId);
  if (!item) return;
  if (!Array.isArray(item.likedBy)) item.likedBy = [];
  if (typeof item.likes !== 'number') item.likes = 0;

  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const userId = user && user.id ? user.id : 'usr-president';
  const alreadyLiked = item.likedBy.includes(userId);

  if (alreadyLiked) {
    item.likedBy = item.likedBy.filter(id => id !== userId);
    item.likes = Math.max(0, item.likes - 1);
  } else {
    item.likedBy.push(userId);
    item.likes += 1;
    showToast(`👍 กดถูกใจบันทึก "${item.title}" ของ ${item.by} แล้ว!`);
  }
  saveAllState();
  renderActivityLogsSection();
}

function toggleActivityLogDone(logId) {
  const item = activityLogs.find(l => l.id === logId);
  if (!item) return;
  const plot = userPlots.find(p => p.id === item.plotId);
  if (plot && typeof canAccessOrEditMemberHistory === 'function' && !canAccessOrEditMemberHistory(plot)) {
    if (typeof alert === 'function') {
      alert("⛔ คุณไม่สามารถแก้ไขประวัติการทำนาของคนอื่นได้ (อนุญาตเฉพาะแอดมินและเจ้าของแปลงนั้นๆ เอง)");
    }
    renderActivityLogsSection();
    return;
  }
  item.done = !item.done;
  syncPlotLogsToRoster(item.plotId);
  saveAllState();
  renderActivityLogsSection();
  showToast(item.done ? `บันทึกทำเสร็จแล้ว: "${item.title}" (ซิงก์ไปใบเช็คขายข้าวแล้ว)` : `เปลี่ยนสถานะเป็นรอดำเนินการ`);
}

function addNewActivityLog(event) {
  event.preventDefault();
  const plotId = document.getElementById('newLogPlotId').value;
  const plot = userPlots.find(p => p.id === plotId);
  if (plot && typeof canAccessOrEditMemberHistory === 'function' && !canAccessOrEditMemberHistory(plot)) {
    if (typeof alert === 'function') {
      alert("⛔ คุณไม่สามารถเพิ่มประวัติการทำนาให้แปลงของคนอื่นได้ (อนุญาตเฉพาะแอดมินและเจ้าของแปลงนั้นๆ เอง)");
    }
    return;
  }
  const stage = document.getElementById('newLogStage').value;
  const date = document.getElementById('newLogDate').value || new Date().toISOString().split('T')[0];
  const title = document.getElementById('newLogTitle').value.trim();
  const note = document.getElementById('newLogNote').value.trim();
  const isDone = document.getElementById('newLogDoneStatus').checked;
  const isPublicEl = document.getElementById('newLogIsPublicStatus');
  const isPublic = isPublicEl ? isPublicEl.checked : true;

  if (!title) {
    if (typeof alert === 'function') {
      alert("กรุณาระบุสิ่งที่ทำหรือสิ่งที่ต้องทำในการทำนา");
    }
    return;
  }

  const photoUrl = pendingNewLogPhotoDataUrl || getSampleStagePhotoUrl(stage);

  const newLog = {
    id: "log-" + Date.now(),
    plotId,
    date,
    stage,
    title,
    note: note || "บันทึกตามแผนการดูแลแปลงนา (พร้อมรูปภาพหลักฐาน)",
    done: isDone,
    isPublic,
    by: currentUser ? currentUser.fullName : "สมาชิกกลุ่มบ้านทุ่งล้อม ม.9",
    photoUrl
  };

  activityLogs.unshift(newLog);
  syncPlotLogsToRoster(plotId);
  saveAllState();

  document.getElementById('newLogTitle').value = '';
  document.getElementById('newLogNote').value = '';
  clearNewLogPhoto();
  renderActivityLogsSection();
  showToast("📸 เพิ่มบันทึกการทำนาพร้อมรูปหลักฐานเรียบร้อย! (เชื่อมไปยังตัวเช็คขายข้าวแล้ว)");
}

function deleteActivityLog(logId) {
  const target = activityLogs.find(l => l.id === logId);
  if (!target) return;
  const plot = userPlots.find(p => p.id === target.plotId);
  if (plot && typeof canAccessOrEditMemberHistory === 'function' && !canAccessOrEditMemberHistory(plot)) {
    if (typeof alert === 'function') {
      alert("⛔ คุณไม่สามารถลบประวัติการทำนาของคนอื่นได้ (อนุญาตเฉพาะแอดมินและเจ้าของแปลงนั้นๆ เอง)");
    }
    return;
  }
  activityLogs = activityLogs.filter(l => l.id !== logId);
  syncPlotLogsToRoster(target.plotId);
  saveAllState();
  renderActivityLogsSection();
  showToast("ลบรายการบันทึกเรียบร้อย");
}

function syncPlotLogsToRoster(plotId) {
  const plot = userPlots.find(p => p.id === plotId);
  if (!plot || !plot.memberId) return;
  const member = communityRoster.find(m => m.id === plot.memberId);
  if (!member) return;

  const logsForPlot = activityLogs.filter(l => l.plotId === plotId && l.done);
  if (logsForPlot.length > 0) {
    member.historySummary = logsForPlot.slice(0, 4).map(l => `${l.stage}: ${l.title}`).join(' • ');
  }
}

// =========================================================
// 2. แจ้งปัญหาแปลงนาให้กลุ่มองค์กร หรือ แจ้งปัญหาระบบ/เสนอแนะให้แอดมิน (พร้อมส่งแปลงนาต้นทาง)
// =========================================================
function onChangeIssueTargetAudience(targetKey) {
  selectedIssueTargetAudience = targetKey;
  const typeSelect = document.getElementById('newIssueType');
  if (typeSelect) {
    if (targetKey === 'SYSTEM_ADMIN') {
      typeSelect.value = 'แจ้งปัญหาระบบ / พิกัดแผนที่คลาดเคลื่อน';
    } else {
      typeSelect.value = 'โรคใบไหม้ / โรคใบจุดสีน้ำตาล';
    }
  }
}

function filterCropIssuesByTarget(targetKey) {
  activeIssueTargetFilter = targetKey;
  ['ALL', 'GROUP_ORG', 'SYSTEM_ADMIN'].forEach(k => {
    const btn = document.getElementById(`btnFilterIssue_${k}`);
    if (btn) {
      btn.className = (k === targetKey)
        ? "px-2.5 py-1 rounded-md bg-emerald-800 text-white font-bold"
        : "px-2.5 py-1 rounded-md bg-white border border-stone-300 text-stone-700 font-semibold";
    }
  });
  renderCropIssuesSection();
}

function renderCropIssuesSection() {
  const container = document.getElementById('cropIssuesContainer');
  if (!container) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const currentUserId = user && user.id ? user.id : 'usr-president';

  const filteredIssues = cropIssues.filter(iss => {
    const aud = iss.targetAudience || 'GROUP_ORG';
    if (activeIssueTargetFilter !== 'ALL' && aud !== activeIssueTargetFilter) return false;
    return true;
  });

  if (filteredIssues.length === 0) {
    container.innerHTML = `<div class="p-4 text-center text-xs text-stone-500 bg-stone-50 rounded-lg border border-stone-200">ยังไม่มีรายการแจ้งในหมวดนี้</div>`;
    return;
  }

  container.innerHTML = filteredIssues.map(iss => {
    const statusMeta = getIssueStatusBadgeMeta(iss.status);
    const likesCount = typeof iss.likes === 'number' ? iss.likes : 0;
    const likedBy = Array.isArray(iss.likedBy) ? iss.likedBy : [];
    const isLiked = likedBy.includes(currentUserId);
    const isSystemAdminTarget = iss.targetAudience === 'SYSTEM_ADMIN';
    const targetBadgeHtml = isSystemAdminTarget
      ? `<span class="px-2 py-0.5 rounded-md bg-stone-800 text-white text-[10px] font-bold">ส่งถึง: แอดมินดูแลระบบ (ปัญหาระบบ/ข้อเสนอแนะ)</span>`
      : `<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200 text-[10px] font-bold">ส่งถึง: กลุ่มเมล็ดพันธุ์ข้าว/กรรมการกลุ่ม</span>`;

    const roleTier = typeof normalizeRoleTier === 'function' ? normalizeRoleTier(user) : 'president';
    const isOrgMember = roleTier === 'org_member';
    const isExecutive = roleTier === 'president' || roleTier === 'admin';
    const canTriage = isOrgMember || isExecutive;
    const isSeedlingOrLargePlot =
      String(iss.issueType || '').includes('ต้นกล้า') || Number(iss.plotDecimalRai || 0) >= 10;

    const escalatedBadgeHtml = iss.escalatedToPresident
      ? `<span class="px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-300 text-[10px] font-bold">ส่งต่อให้ประธานแล้ว</span>`
      : '';

    const coordText = iss.plotCoords ? ` • พิกัด (${esc(iss.plotCoords)})` : '';
    const photoThumbHtml = iss.photoUrl
      ? `<div class="pt-1"><img src="${esc(iss.photoUrl)}" alt="ภาพหลักฐานประกอบการแจ้ง" class="w-32 h-20 object-cover rounded-md border border-stone-300"></div>`
      : '';

    const actionButtonsHtml = (() => {
      if (iss.status === 'แก้ไขแล้ว') {
        return `<span class="text-[11px] font-bold text-emerald-700">ดำเนินการเรียบร้อยแล้ว</span>`;
      }
      if (!canTriage) {
        return `<span class="text-[11px] text-stone-500">รอสมาชิกองค์กรหรือประธานตรวจสอบ</span>`;
      }
      const parts = [];
      if (iss.status === 'รอดำเนินการ') {
        parts.push(`<button type="button" onclick="updateIssueStatus('${esc(iss.id)}', 'กำลังตรวจสอบ')" class="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold transition">รับเรื่อง / กำลังตรวจสอบ</button>`);
      }
      if (isOrgMember && !iss.escalatedToPresident) {
        parts.push(`<button type="button" onclick="escalateIssueToPresident('${esc(iss.id)}')" class="px-2.5 py-1 rounded-md bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold transition">${isSeedlingOrLargePlot ? 'ส่งต่อให้ประธาน (เคสขอต้นกล้า/แปลงใหญ่)' : 'ส่งต่อให้ประธาน'}</button>`);
      }
      if (isExecutive || (isOrgMember && !iss.escalatedToPresident && !isSeedlingOrLargePlot)) {
        parts.push(`<button type="button" onclick="markIssueResolved('${esc(iss.id)}')" class="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition">แก้ไขแล้ว</button>`);
      }
      return `<div class="flex flex-wrap items-center gap-1.5">${parts.join('')}</div>`;
    })();

    return `
      <div class="p-4 rounded-lg bg-white border border-stone-200 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${statusMeta.badgeClass}" data-status-color="${statusMeta.colorKey}">
              ${esc(statusMeta.label)}
            </span>
            ${targetBadgeHtml}
            ${escalatedBadgeHtml}
            <strong class="text-stone-900 font-display text-sm">${esc(iss.issueType)}</strong>
          </div>
          <span class="text-[11px] text-stone-500">${esc(iss.date)} • ความสำคัญ: <strong>${esc(iss.severity)}</strong></span>
        </div>

        <div class="text-[11px] text-emerald-900 font-semibold">
          แปลงต้นทางที่แนบมา: ${esc(iss.plotName)} ${iss.plotRaiInfo ? `(${esc(iss.plotRaiInfo)})` : ''}${coordText} • ผู้แจ้ง: ${esc(iss.ownerName)}
        </div>

        <div class="p-3 rounded-md bg-stone-50 border border-stone-200/80 space-y-1">
          <p class="text-stone-700"><strong>รายละเอียดที่แจ้ง/ข้อเสนอแนะ:</strong> ${esc(iss.detail)}</p>
          <p class="text-emerald-800"><strong>การดำเนินการ/สิ่งที่ต้องการให้ช่วยเหลือ:</strong> ${esc(iss.solution)}</p>
          ${photoThumbHtml}
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button type="button" onclick="likeCropIssue('${esc(iss.id)}')" class="px-3 py-1 rounded-md border text-[11px] font-bold transition flex items-center space-x-1 ${
            isLiked
              ? 'bg-emerald-800 text-white border-emerald-900'
              : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200'
          }">
            <span>รับทราบและติดตาม (${likesCount})</span>
          </button>
          ${actionButtonsHtml}
        </div>
      </div>
    `;
  }).join('');
}

function likeCropIssue(issueId) {
  const iss = cropIssues.find(i => i.id === issueId);
  if (!iss) return;
  if (!Array.isArray(iss.likedBy)) iss.likedBy = [];
  if (typeof iss.likes !== 'number') iss.likes = 0;

  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const userId = user && user.id ? user.id : 'usr-president';
  if (iss.likedBy.includes(userId)) {
    iss.likedBy = iss.likedBy.filter(id => id !== userId);
    iss.likes = Math.max(0, iss.likes - 1);
  } else {
    iss.likedBy.push(userId);
    iss.likes += 1;
    showToast(`รับทราบรายการของแปลง "${iss.plotName}" แล้ว`);
  }
  saveAllState();
  renderCropIssuesSection();
}

function addNewCropIssue(event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  const plotIdEl = document.getElementById('newIssuePlotId');
  const plotId = plotIdEl ? plotIdEl.value : '';
  const plot = userPlots.find(p => p.id === plotId) || null;
  const issueType = document.getElementById('newIssueType').value;
  const severity = document.getElementById('newIssueSeverity').value;
  const detail = document.getElementById('newIssueDetail').value.trim();

  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : currentUser;
  const roleTier = typeof normalizeRoleTier === 'function' ? normalizeRoleTier(user) : 'president';

  const radioAdmin = document.getElementById('issueTarget_ADMIN');
  const isSystemAdmin = (radioAdmin && radioAdmin.checked) || issueType.includes('ระบบ') || issueType.includes('ข้อเสนอแนะ');
  const targetAudience = isSystemAdmin ? 'SYSTEM_ADMIN' : 'GROUP_ORG';
  const targetLabel = isSystemAdmin ? 'แจ้งปัญหาระบบ / ข้อเสนอแนะถึงแอดมิน' : 'แจ้งปัญหาแปลงนาถึงกลุ่มเมล็ดพันธุ์ข้าว';

  if (!detail) {
    showToast("กรุณาระบุรายละเอียดปัญหาหรือข้อเสนอแนะ");
    return false;
  }

  // บังคับแนบรูปภาพและเลือกพิกัดแปลงนาสำหรับเกษตรกรแจ้งปัญหาโรคพืชหรือขอรับต้นกล้า
  const requiresPhotoAndPlot =
    !isSystemAdmin && (roleTier === 'farmer' || String(issueType).includes('ต้นกล้า'));
  if (requiresPhotoAndPlot) {
    if (!plot || !Array.isArray(plot.points) || plot.points.length === 0) {
      showToast("กรุณาเลือกพิกัดแปลงนาต้นทางก่อนส่งรายงาน");
      return false;
    }
    if (!pendingNewIssuePhotoDataUrl) {
      showToast("กรุณาแนบรูปภาพหลักฐานประกอบการแจ้งปัญหาโรคพืชหรือขอรับต้นกล้า");
      return false;
    }
  }

  const resolvedPlot = plot || userPlots[0];
  const firstPt = resolvedPlot && Array.isArray(resolvedPlot.points) && resolvedPlot.points[0]
    ? resolvedPlot.points[0]
    : null;
  const plotCoords = firstPt ? `${Number(firstPt[0]).toFixed(5)}, ${Number(firstPt[1]).toFixed(5)}` : '';

  const defaultSolution = isSystemAdmin
    ? "ส่งเรื่องพร้อมข้อมูลแปลงเพาะปลูกต้นทางให้แอดมินตรวจสอบและปรับปรุงระบบ"
    : "รอสมาชิกองค์กรคัดกรองเบื้องต้น หรือส่งต่อให้ประธานกลุ่มพิจารณา";
  const solution = document.getElementById('newIssueSolution').value.trim() || defaultSolution;

  const newIss = {
    id: "iss-" + Date.now(),
    plotId: resolvedPlot ? resolvedPlot.id : "plot-01",
    plotName: resolvedPlot ? resolvedPlot.name : "แปลงสมาชิก ม.9",
    plotRaiInfo: resolvedPlot ? `${resolvedPlot.rai} ไร่ ${resolvedPlot.ngan} งาน` : "",
    plotDecimalRai: resolvedPlot ? Number(resolvedPlot.decimalRai || resolvedPlot.rai || 0) : 0,
    plotCoords,
    photoUrl: pendingNewIssuePhotoDataUrl || "",
    ownerName: resolvedPlot ? resolvedPlot.ownerName : (user ? user.fullName : "เกษตรกร ม.9"),
    date: new Date().toISOString().split('T')[0],
    targetAudience,
    targetLabel,
    issueType,
    severity,
    status: "รอดำเนินการ",
    escalatedToPresident: false,
    detail,
    solution
  };

  cropIssues.unshift(newIss);
  saveAllState();

  document.getElementById('newIssueDetail').value = '';
  document.getElementById('newIssueSolution').value = '';
  clearNewIssuePhoto();
  renderCropIssuesSection();
  showToast(`ส่งรายงาน (${targetLabel}) สถานะ "รอดำเนินการ" พร้อมพิกัดแปลง "${newIss.plotName}" เรียบร้อยแล้ว`);
  return true;
}

function updateIssueStatus(issueId, nextStatus) {
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : currentUser;
  const canTriage = typeof canTriageIssue === 'function' ? canTriageIssue(user) : true;
  if (!canTriage) {
    showToast("เฉพาะสมาชิกองค์กร ประธาน หรือแอดมินเท่านั้นที่ปรับสถานะได้");
    return false;
  }
  const iss = cropIssues.find(i => i.id === issueId);
  if (!iss) return false;
  iss.status = nextStatus;
  saveAllState();
  renderCropIssuesSection();
  showToast(`อัปเดตสถานะรายการ "${iss.issueType}" เป็น "${nextStatus}" แล้ว`);
  return true;
}

function escalateIssueToPresident(issueId) {
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : currentUser;
  const perms = typeof getRolePermissions === 'function' ? getRolePermissions(user) : { canEscalateToPresident: true };
  if (!perms.canEscalateToPresident) {
    showToast("เฉพาะสมาชิกองค์กร (org_member) ขึ้นไปเท่านั้นที่ส่งต่อเคสให้ประธานได้");
    return false;
  }
  const iss = cropIssues.find(i => i.id === issueId);
  if (!iss) return false;
  iss.escalatedToPresident = true;
  iss.status = "กำลังตรวจสอบ";
  iss.escalatedBy = user ? user.fullName : "สมาชิกองค์กร";
  iss.escalatedAt = new Date().toISOString().split('T')[0];
  saveAllState();
  renderCropIssuesSection();
  showToast(`ส่งต่อเคส "${iss.issueType}" ให้ประธานกลุ่มพิจารณาเรียบร้อยแล้ว`);
  return true;
}

function markIssueResolved(issueId) {
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : currentUser;
  const iss = cropIssues.find(i => i.id === issueId);
  if (!iss) return false;
  if (iss.escalatedToPresident && typeof canResolveEscalatedIssue === 'function' && !canResolveEscalatedIssue(user)) {
    showToast("เคสที่ส่งต่อให้ประธานแล้ว เฉพาะประธานหรือแอดมินเท่านั้นที่อนุมัติปิดเคสได้");
    return false;
  }
  iss.status = "แก้ไขแล้ว";
  saveAllState();
  renderCropIssuesSection();
  showToast(`อัปเดตสถานะปัญหา "${iss.issueType}" เป็นแก้ไขแล้ว!`);
  return true;
}

// =========================================================
// 3. กระดานแบ่งปันข้อมูลในการทำนา (KNOWLEDGE SHARING)
// =========================================================
function renderKnowledgeSharingSection() {
  const container = document.getElementById('knowledgePostsContainer');
  if (!container) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  container.innerHTML = knowledgePosts.map(post => `
    <div class="p-4 rounded-lg bg-white border border-stone-200 space-y-2 text-xs">
      <div class="flex items-center justify-between">
        <div class="flex items-center space-x-2">
          <span class="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200 font-bold text-[11px]">${esc(post.roleBadge)}</span>
          <strong class="text-stone-900">${esc(post.author)}</strong>
        </div>
        <span class="text-[11px] text-stone-400">${esc(post.date)}</span>
      </div>
      <h4 class="font-display font-bold text-sm text-emerald-950">${esc(post.topic)}</h4>
      <p class="text-stone-600 leading-relaxed">${esc(post.content)}</p>
      <div class="pt-2 flex items-center justify-between border-t border-stone-100">
        <button onclick="likeKnowledgePost('${esc(post.id)}')" class="px-3 py-1 rounded-md bg-stone-100 hover:bg-emerald-50 hover:text-emerald-800 text-stone-700 font-bold text-[11px] transition flex items-center space-x-1">
          <span>เป็นประโยชน์ (${post.likes})</span>
        </button>
        <span class="text-[11px] text-stone-400">คลังองค์ความรู้กลุ่มบ้านทุ่งล้อม ม.9</span>
      </div>
    </div>
  `).join('');
}

function addNewKnowledgePost(event) {
  event.preventDefault();
  const topic = document.getElementById('newPostTopic').value.trim();
  const content = document.getElementById('newPostContent').value.trim();

  if (!topic || !content) {
    alert("กรุณากรอกหัวข้อและเนื้อหาที่ต้องการแบ่งปัน");
    return;
  }

  const newPost = {
    id: "post-" + Date.now(),
    author: currentUser ? currentUser.fullName : "สมาชิกกลุ่มบ้านทุ่งล้อม ม.9",
    roleBadge: currentUser ? getRoleDisplayName(currentUser.role) : "สมาชิกกลุ่ม",
    date: formatThaiDate(new Date()),
    topic,
    content,
    likes: 1
  };

  knowledgePosts.unshift(newPost);
  saveAllState();

  document.getElementById('newPostTopic').value = '';
  document.getElementById('newPostContent').value = '';
  renderKnowledgeSharingSection();
  showToast("โพสต์แบ่งปันความรู้ให้สมาชิกในกลุ่มเรียบร้อยแล้ว!");
}

function likeKnowledgePost(postId) {
  const post = knowledgePosts.find(p => p.id === postId);
  if (!post) return;
  if (!Array.isArray(post.likedBy)) post.likedBy = [];
  if (typeof post.likes !== 'number') post.likes = 0;

  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const userId = user && user.id ? user.id : 'usr-president';
  if (post.likedBy.includes(userId)) {
    post.likedBy = post.likedBy.filter(id => id !== userId);
    post.likes = Math.max(0, post.likes - 1);
  } else {
    post.likedBy.push(userId);
    post.likes += 1;
    showToast(`👍 กดถูกใจโพสต์ "${post.topic}" เรียบร้อย!`);
  }
  saveAllState();
  renderKnowledgeSharingSection();
}

// Expose Checklist functions globally for UI handlers and test runner sandbox
if (typeof window !== 'undefined') {
  window.initChecklistPage = initChecklistPage;
  window.refreshPagePermissionsUI = refreshPagePermissionsUI;
  window.setPlotHistoryVisibility = setPlotHistoryVisibility;
  window.toggleActivityLogPublicVisibility = toggleActivityLogPublicVisibility;
  window.onChangeIssueTargetAudience = onChangeIssueTargetAudience;
  window.filterCropIssuesByTarget = filterCropIssuesByTarget;
  window.renderActivityLogsSection = renderActivityLogsSection;
  window.renderCropIssuesSection = renderCropIssuesSection;
  window.addNewActivityLog = addNewActivityLog;
  window.addNewCropIssue = addNewCropIssue;
  window.getIssueStatusBadgeMeta = getIssueStatusBadgeMeta;
  window.setPendingNewIssuePhoto = setPendingNewIssuePhoto;
  window.selectSampleIssuePhoto = selectSampleIssuePhoto;
  window.clearNewIssuePhoto = clearNewIssuePhoto;
  window.handleNewIssuePhotoUpload = handleNewIssuePhotoUpload;
  window.updateIssueStatus = updateIssueStatus;
  window.escalateIssueToPresident = escalateIssueToPresident;
  window.markIssueResolved = markIssueResolved;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    initChecklistPage,
    refreshPagePermissionsUI,
    setPlotHistoryVisibility,
    toggleActivityLogPublicVisibility,
    onChangeIssueTargetAudience,
    filterCropIssuesByTarget,
    renderActivityLogsSection,
    renderCropIssuesSection,
    addNewActivityLog,
    addNewCropIssue,
    getIssueStatusBadgeMeta,
    setPendingNewIssuePhoto,
    selectSampleIssuePhoto,
    clearNewIssuePhoto,
    handleNewIssuePhotoUpload,
    updateIssueStatus,
    escalateIssueToPresident,
    toggleActivityLogDone,
    deleteActivityLog,
    likeActivityLog,
    likeCropIssue,
    markIssueResolved
  };
}
