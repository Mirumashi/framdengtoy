/* ==========================================================================
   ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
   1. ระบบบันทึกการทำนา (แก้ปัญหาลืมบันทึกว่าจะทำอะไร + ส่งข้อมูลไปใบเช็คขายข้าว)
   2. ระบบแจ้งปัญหา & ดูประวัติว่าแปลงไหนมีปัญหาอะไรบ้าง
   3. กระดานแบ่งปันข้อมูลในการทำนาระหว่างสมาชิก
   ========================================================================== */

let selectedLogPlotFilter = 'ALL';
let pendingNewLogPhotoDataUrl = null;
let targetUploadLogId = null;
let targetUploadStageName = null;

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

// =========================================================
// 1. บันทึกในการทำนาว่าจะทำอะไร (ACTIVITY LOGS)
// =========================================================
function renderActivityLogsSection() {
  const container = document.getElementById('activityLogsContainer');
  if (!container) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const currentUserId = user && user.id ? user.id : 'usr-president';

  let viewingOtherBannerHtml = '';
  if (selectedLogPlotFilter !== 'ALL' && selectedLogPlotFilter !== 'MY_OWN') {
    const targetPlot = userPlots.find(p => p.id === selectedLogPlotFilter);
    const hasAccess = targetPlot && (typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(targetPlot, user) : true);
    if (targetPlot && !hasAccess) {
      viewingOtherBannerHtml = `
        <div class="p-3.5 rounded-lg bg-stone-100 border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center space-x-2 text-stone-800">
            <span>กำลังตรวจสอบบันทึกกิจกรรมการทำนาของ <strong>${esc(targetPlot.ownerName)} (${esc(targetPlot.name)})</strong> — สามารถตรวจสอบรูปหลักฐานและกดถูกใจให้กำลังใจได้ (การเพิ่ม/แก้ไขสงวนสิทธิ์เฉพาะเจ้าของแปลงและแอดมิน)</span>
          </div>
          <button type="button" onclick="onChangeLogPlotFilter('MY_OWN');populateChecklistPlotSelectors();" class="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-[11px] transition shrink-0">
            สลับดูเฉพาะแปลงของฉัน
          </button>
        </div>
      `;
    }
  }

  let filtered = activityLogs;
  if (selectedLogPlotFilter === 'ALL') {
    filtered = activityLogs;
  } else if (selectedLogPlotFilter === 'MY_OWN') {
    filtered = activityLogs.filter(l => {
      const p = userPlots.find(item => item.id === l.plotId);
      return p && (typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(p, user) : true);
    });
  } else {
    filtered = activityLogs.filter(l => l.plotId === selectedLogPlotFilter);
  }

  const doneCount = filtered.filter(l => l.done).length;
  const totalCount = filtered.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const progressTextEl = document.getElementById('logProgressSummary');
  const progressBarEl = document.getElementById('logProgressBar');
  if (progressTextEl) progressTextEl.innerText = `ดำเนินการแล้ว ${doneCount} / ${totalCount} รายการ (${pct}%)`;
  if (progressBarEl) progressBarEl.style.width = `${pct}%`;

  renderStagePhotoAlbum(filtered, user);

  if (filtered.length === 0) {
    container.innerHTML = viewingOtherBannerHtml + `<div class="p-6 text-center text-xs text-stone-500">ยังไม่มีรายการบันทึกสำหรับตัวกรองนี้ สามารถเพิ่มรายการบันทึกด้านบนได้ทันที</div>`;
    return;
  }

  container.innerHTML = viewingOtherBannerHtml + filtered.map(log => {
    const plot = userPlots.find(p => p.id === log.plotId);
    const plotLabel = plot ? `${plot.name} (${plot.ownerName})` : 'แปลงนาสมาชิก ม.9';
    const canModify = !plot || (typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(plot, user) : true);
    const proofPhoto = log.photoUrl || getSampleStagePhotoUrl(log.stage);
    const likesCount = typeof log.likes === 'number' ? log.likes : 0;
    const likedBy = Array.isArray(log.likedBy) ? log.likedBy : [];
    const isLiked = likedBy.includes(currentUserId);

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
              <span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200 font-bold text-[10px]">มีรูปหลักฐาน</span>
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
            <button type="button" onclick="triggerExistingLogPhotoUpload('${esc(log.id)}')" class="px-2.5 py-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold transition">
              เปลี่ยนรูป
            </button>
            <button type="button" onclick="deleteActivityLog('${esc(log.id)}')" title="ลบรายการ" class="p-1.5 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          ` : `<span class="text-[10px] text-stone-400 font-semibold">แก้ไขได้เฉพาะเจ้าของ</span>`}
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
// 2. แจ้งปัญหา / ดูว่าแปลงไหนมีปัญหาอะไรบ้าง (CROP ISSUES)
// =========================================================
function renderCropIssuesSection() {
  const container = document.getElementById('cropIssuesContainer');
  if (!container) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const currentUserId = user && user.id ? user.id : 'usr-president';

  container.innerHTML = cropIssues.map(iss => {
    let badgeClass = "bg-emerald-100 text-emerald-900 border-emerald-300";
    if (iss.status === 'กำลังติดตาม') badgeClass = "bg-amber-100 text-amber-900 border-amber-300";
    const likesCount = typeof iss.likes === 'number' ? iss.likes : 0;
    const likedBy = Array.isArray(iss.likedBy) ? iss.likedBy : [];
    const isLiked = likedBy.includes(currentUserId);

    return `
      <div class="p-4 rounded-lg bg-white border border-stone-200 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center space-x-2">
            <span class="px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${badgeClass}">
              ${iss.status === 'กำลังติดตาม' ? 'กำลังติดตาม' : esc(iss.status)}
            </span>
            <strong class="text-stone-900 font-display text-sm">${esc(iss.issueType)}</strong>
          </div>
          <span class="text-[11px] text-stone-500">${esc(iss.date)} • ความรุนแรง: <strong>${esc(iss.severity)}</strong></span>
        </div>

        <div class="text-[11px] text-emerald-900 font-semibold">
          แปลง: ${esc(iss.plotName)} • เจ้าของ: ${esc(iss.ownerName)}
        </div>

        <div class="p-3 rounded-md bg-stone-50 border border-stone-200/80 space-y-1">
          <p class="text-stone-700"><strong>อาการ/ปัญหาที่พบ:</strong> ${esc(iss.detail)}</p>
          <p class="text-emerald-800"><strong>การดูแลแก้ไข:</strong> ${esc(iss.solution)}</p>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button type="button" onclick="likeCropIssue('${esc(iss.id)}')" class="px-3 py-1 rounded-md border text-[11px] font-bold transition flex items-center space-x-1 ${
            isLiked
              ? 'bg-emerald-800 text-white border-emerald-900'
              : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200'
          }">
            <span>รับทราบและติดตาม (${likesCount})</span>
          </button>
          ${iss.status === 'กำลังติดตาม' ? `
            <button type="button" onclick="markIssueResolved('${esc(iss.id)}')" class="px-3 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition">
              บันทึกว่าแก้ไขเรียบร้อยแล้ว
            </button>
          ` : `<span class="text-[11px] font-bold text-emerald-700">บันทึกในประวัติแปลงเรียบร้อย</span>`}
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
    showToast(`👍 ส่งกำลังใจให้แปลง "${iss.plotName}" แล้ว!`);
  }
  saveAllState();
  renderCropIssuesSection();
}

function addNewCropIssue(event) {
  event.preventDefault();
  const plotId = document.getElementById('newIssuePlotId').value;
  const plot = userPlots.find(p => p.id === plotId) || userPlots[0];
  const issueType = document.getElementById('newIssueType').value;
  const severity = document.getElementById('newIssueSeverity').value;
  const detail = document.getElementById('newIssueDetail').value.trim();
  const solution = document.getElementById('newIssueSolution').value.trim() || "แจ้งประธานอานุกและรองประธานวัชราเพื่อร่วมตรวจสอบและแนะนำวิธีแก้ไข";

  if (!detail) {
    alert("กรุณาระบุอาการหรือรายละเอียดปัญหาที่พบในแปลงนา");
    return;
  }

  const newIss = {
    id: "iss-" + Date.now(),
    plotId: plot ? plot.id : "plot-01",
    plotName: plot ? plot.name : "แปลงสมาชิก ม.9",
    ownerName: plot ? plot.ownerName : (currentUser ? currentUser.fullName : "เกษตรกร ม.9"),
    date: new Date().toISOString().split('T')[0],
    issueType,
    severity,
    status: "กำลังติดตาม",
    detail,
    solution
  };

  cropIssues.unshift(newIss);
  saveAllState();

  document.getElementById('newIssueDetail').value = '';
  document.getElementById('newIssueSolution').value = '';
  renderCropIssuesSection();
  showToast(`บันทึกแจ้งปัญหา "${issueType}" ลงประวัติแปลงนาเรียบร้อย!`);
}

function markIssueResolved(issueId) {
  const iss = cropIssues.find(i => i.id === issueId);
  if (!iss) return;
  iss.status = "แก้ไขแล้ว";
  saveAllState();
  renderCropIssuesSection();
  showToast(`อัปเดตสถานะปัญหา "${iss.issueType}" เป็นแก้ไขแล้ว!`);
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
