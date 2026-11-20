/* ==========================================================================
   ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
   GIS Map Engine: Rice Mills, Community Services (Tractors, Rice Suction,
   Harvesters with Photo & Hourly Rate in Description) & Farm Plot Measurement
   ========================================================================== */

let mapInstance = null;
let polygonLayer = null;
let polylineLayer = null;
let vertexMarkers = [];
let plotPoints = [];
let vertexUndoStack = [];
let vertexRedoStack = [];
let mapTileLayers = {};
let gpsUserMarker = null;
let gpsAccuracyCircle = null;

// Layer group for Mills & Community Services Pins
let serviceMarkersLayer = null;
let tempPinMarker = null;

// Layer group for Community Farmland Plots Overview & Personal Map (Milestone M3)
let communityPlotsLayerGroup = null;
let currentMapViewMode = 'COMMUNITY'; // 'COMMUNITY' | 'MY'
let activePlotViewFilter = 'COMMUNITY'; // Alias for compatibility

// Current Map Interaction Mode: 'PIN_SERVICE' or 'MEASURE_PLOT'
let mapInteractionMode = 'PIN_SERVICE';
let activePinFilter = 'ALL';
let uploadedPinPhotoDataUrl = null;
let selectedPinId = null;

// Category Styling Helper
function getPinCategoryMeta(cat) {
  switch (cat) {
    case 'MILL':
      return { emoji: '🏭', label: 'โรงสีข้าว', bg: '#047857', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
    case 'TRACTOR':
      return { emoji: '🚜', label: 'รถไถรับจ้าง', bg: '#d97706', badgeClass: 'bg-amber-100 text-amber-900 border-amber-300' };
    case 'SUCTION':
      return { emoji: '🚛', label: 'รถดูดข้าว', bg: '#4f46e5', badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300' };
    default:
      return { emoji: '🌾', label: 'บริการชุมชนอื่นๆ', bg: '#be123c', badgeClass: 'bg-rose-100 text-rose-900 border-rose-300' };
  }
}

function initGisMap() {
  initLocalStorage();
  const mapContainer = document.getElementById('leafletMap');
  if (!mapContainer) return;

  mapInstance = L.map('leafletMap', {
    center: [18.2365, 100.1902],
    zoom: 15,
    zoomControl: true
  });

  mapTileLayers.hybrid = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '© Google Satellite Maps'
  });
  mapTileLayers.satellite = L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: '© Google Satellite'
  });
  mapTileLayers.street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap'
  });

  mapTileLayers.hybrid.addTo(mapInstance);
  serviceMarkersLayer = L.layerGroup().addTo(mapInstance);
  communityPlotsLayerGroup = L.layerGroup().addTo(mapInstance);

  // Map click handler based on mode
  mapInstance.on('click', (e) => {
    const lat = parseFloat(e.latlng.lat.toFixed(6));
    const lng = parseFloat(e.latlng.lng.toFixed(6));

    if (mapInteractionMode === 'PIN_SERVICE') {
      setNewPinCoordinates(lat, lng);
      showToast(`เลือกพิกัดปักหมุดแล้ว (${lat.toFixed(4)}, ${lng.toFixed(4)}) กรอกรายละเอียดด้านขวาเพื่อบันทึก`);
    } else {
      addVertexPoint(lat, lng);
    }
  });

  renderAllPlotsOnMap();
  updateViewToggleBadges();

  renderServicePinsOnMap();
  renderPinDirectoryCards();
  if (mapPins.length > 0) {
    selectPinForDetail(mapPins[0].id, false);
  }

  if (userPlots.length > 0) {
    selectPlotForDetail(activePlotId || userPlots[0].id, false);
  } else {
    refreshPagePermissionsUI();
  }

  // Cross-tab / Role change sync
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === 'thunglom_current_user_v2') {
        if (typeof getCurrentUser === 'function') currentUser = getCurrentUser();
        refreshPagePermissionsUI();
        if (currentMapViewMode === 'MY') {
          setPlotViewFilter('MY');
        } else {
          updateViewToggleBadges();
        }
      }
    });
  }
}

function selectMyOwnPlotForEdit() {
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const myPlot = userPlots.find(p => typeof isRecordOwnedByUser === 'function' ? isRecordOwnedByUser(p, user) : false);
  if (myPlot) {
    selectPlotForDetail(myPlot.id, true);
    if (typeof showToast === 'function') {
      showToast(`🌱 สลับมาที่แปลงนาของคุณ: "${myPlot.name}" (คุณสามารถแก้ไขขนาดแปลงของตัวเองได้)`);
    }
  }
}

function refreshPagePermissionsUI() {
  const activePlot = (typeof userPlots !== 'undefined' && Array.isArray(userPlots))
    ? (userPlots.find(p => p.id === activePlotId) || userPlots[0] || null)
    : null;
  const canEdit = typeof canEditPlotSize === 'function' ? canEditPlotSize(activePlot) : true;
  const canApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto() : true;
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const roleLabel = user ? (user.roleLabel || user.role) : 'ประธานกลุ่ม';
  const isOwnPlot = activePlot && typeof isRecordOwnedByUser === 'function' ? isRecordOwnedByUser(activePlot, user) : false;

  if (typeof updateRoleSwitchButtonsUI === 'function') {
    updateRoleSwitchButtonsUI();
  }

  const badgeEl = document.getElementById('activeRolePermissionBadge');
  if (badgeEl) {
    if (canApprove) {
      badgeEl.className = "text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200";
      badgeEl.innerText = `✅ สิทธิ์ (${roleLabel}): แก้ไขขนาดแปลงได้ • อนุมัติหมุดและรูปภาพได้`;
    } else {
      badgeEl.className = "text-[11px] font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300";
      badgeEl.innerText = `🌱 สิทธิ์ (${roleLabel}): แก้ไขได้เฉพาะแปลงนาของตัวเอง • ปักหมุด/อัปรูปรอผู้อนุมัติ`;
    }
  }

  const noticeEl = document.getElementById('plotEditPermissionNotice');
  const btnSavePlot = document.getElementById('btnSavePlot');
  const btnApplyManual = document.getElementById('btnApplyManualSize');
  const manualRai = document.getElementById('gisManualRaiInput');
  const manualNgan = document.getElementById('gisManualNganInput');
  const manualWah = document.getElementById('gisManualWahInput');

  if (noticeEl) {
    if (canEdit) {
      noticeEl.className = "p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs leading-relaxed";
      if (isOwnPlot && !canApprove) {
        noticeEl.innerHTML = `<strong>✅ สิทธิ์เจ้าของแปลงนา (${roleLabel}):</strong> แปลง <strong>"${activePlot ? activePlot.name : ''}"</strong> เป็นแปลงนาของคุณเอง คุณสามารถวัดและปรับแก้ขนาดไร่นาของตัวเองได้`;
      } else {
        noticeEl.innerHTML = `<strong>✅ สิทธิ์แก้ไขขนาดแปลงนา (${roleLabel}):</strong> คุณสามารถวัดและปรับแก้ขนาดไร่นาได้ (สิทธิ์แอดมิน หัวหน้า รองประธาน สมาชิก หรือเจ้าของแปลงนาตัวเอง)`;
      }
    } else {
      noticeEl.className = "p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-950 text-xs leading-relaxed space-y-1.5";
      noticeEl.innerHTML = `
        <div><strong>⛔ จำกัดสิทธิ์ (${roleLabel}):</strong> แปลง <strong>"${activePlot ? activePlot.name : ''}"</strong> เป็นของผู้อื่น เกษตรกรสามารถแก้ไขได้เฉพาะ <strong>แปลงนาของตัวเอง</strong> เท่านั้น</div>
        <button type="button" onclick="selectMyOwnPlotForEdit()" class="px-2.5 py-1 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-[11px] transition">
          🌱 สลับไปเลือกแปลงนาของฉันเพื่อแก้ไข
        </button>
      `;
    }
  }

  [manualRai, manualNgan, manualWah, btnApplyManual].forEach(el => {
    if (el) el.disabled = !canEdit;
  });
  if (btnApplyManual) {
    btnApplyManual.className = canEdit
      ? "w-full py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition"
      : "w-full py-1.5 px-3 rounded-lg bg-stone-200 text-stone-500 font-bold text-xs cursor-not-allowed";
    btnApplyManual.innerText = canEdit
      ? "📐 บันทึกแก้ขนาดไร่-งานของแปลงนี้"
      : "🔒 แก้ไขได้เฉพาะแปลงของตัวเอง";
  }
  if (btnSavePlot) {
    btnSavePlot.innerText = canEdit
      ? (activePlotId ? "บันทึกการแก้ไขแปลงนี้" : "บันทึกแปลงนา")
      : "🔒 แก้ไขได้เฉพาะแปลงของตัวเอง";
  }

  renderApprovalQueueUI();
  renderAllPlotsOnMap();
}

function renderApprovalQueueUI() {
  const container = document.getElementById('approvalQueueSection');
  if (!container) return;

  const canApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto() : true;
  const list = (typeof pendingApprovals !== 'undefined' && Array.isArray(pendingApprovals)) ? pendingApprovals : [];
  const pendingItems = list.filter(item => item.status === 'PENDING');

  container.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-stone-100">
      <div class="flex items-center space-x-2">
        <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${pendingItems.length > 0 ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-emerald-100 text-emerald-900'}">
          🛡️ ระบบตรวจสอบก่อนขึ้นเว็บ (${pendingItems.length} รายการรออนุมัติ)
        </span>
        <h3 class="font-display font-bold text-sm sm:text-base text-stone-900">
          คิวอนุมัติการปักหมุดและอัปโหลดรูปภาพเข้าเว็บ/โปรไฟล์
        </h3>
      </div>
      <span class="text-[11px] font-semibold ${canApprove ? 'text-emerald-800' : 'text-amber-800'}">
        ${canApprove
          ? '✓ คุณมีสิทธิ์กดอนุมัติ (ในฐานะ หัวหน้า / รองประธาน / แอดมิน / สมาชิก)'
          : '⏳ บัญชีเกษตรกร: เมื่อปักหมุดหรืออัปโหลดภาพ ต้องรอหัวหน้า รองประธาน แอดมิน หรือสมาชิกอนุมัติก่อน'}
      </span>
    </div>

    ${pendingItems.length === 0 ? `
      <div class="p-3 rounded-xl bg-stone-50 border border-stone-200 text-center text-xs text-stone-500">
        ✓ ไม่มีรายการปักหมุดหรือรูปภาพค้างรออนุมัติในขณะนี้
      </div>
    ` : `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        ${pendingItems.map(req => `
          <div class="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200 flex gap-3 items-start text-xs">
            <img src="${req.photo}" alt="${req.title}" class="w-20 h-20 rounded-lg object-cover border border-stone-200 shrink-0 bg-white">
            <div class="flex-1 min-w-0 space-y-1">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 font-bold text-[10px]">
                  ⏳ ${req.type === 'PIN_UPLOAD' ? 'ขอปักหมุด+รูปภาพ' : 'ขออัปรูปเข้าโปรไฟล์'}
                </span>
                <span class="text-[10px] text-stone-500">${req.createdAt || 'เมื่อสักครู่'}</span>
              </div>
              <div class="font-bold text-stone-900 truncate">${req.title}</div>
              <div class="text-[11px] text-stone-600 line-clamp-2">${req.description || ''}</div>
              <div class="text-[11px] text-emerald-900 font-semibold">ผู้ส่งคำขอ: ${req.requesterName} (${req.requesterRoleLabel || req.requesterRole})</div>
              <div class="pt-1.5 flex items-center gap-2">
                ${canApprove ? `
                  <button type="button" onclick="approveRequestItem('${req.id}')" class="px-3 py-1 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-[11px] transition">
                    ✓ อนุมัติขึ้นเว็บ
                  </button>
                  <button type="button" onclick="rejectRequestItem('${req.id}')" class="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px] transition">
                    ✕ ไม่อนุมัติ
                  </button>
                ` : `
                  <span class="px-2.5 py-1 rounded-lg bg-stone-200/80 text-stone-700 font-semibold text-[11px]">
                    🔒 รอหัวหน้า / รองประธาน / แอดมิน / สมาชิก กดอนุมัติ
                  </span>
                `}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `}
  `;
}

function approveRequestItem(reqId) {
  const canApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto() : true;
  if (!canApprove) {
    alert("⛔ เฉพาะหัวหน้า(ประธาน) รองประธาน แอดมิน และสมาชิกเท่านั้นที่สามารถอนุมัติการปักหมุดและรูปภาพได้");
    return;
  }

  const req = pendingApprovals.find(r => r.id === reqId);
  if (!req) return;

  const approver = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : null;
  const approverName = approver ? approver.fullName : 'ประธาน/แอดมิน';

  req.status = 'APPROVED';
  req.approvedBy = approverName;

  if (req.type === 'PIN_UPLOAD' && req.pinPayload) {
    req.pinPayload.approvalStatus = 'APPROVED';
    req.pinPayload.approvedBy = approverName;
    mapPins.unshift(req.pinPayload);
    renderServicePinsOnMap();
    renderPinDirectoryCards();
  } else if (req.type === 'PROFILE_PHOTO') {
    const targetPlot = userPlots.find(p => p.id === req.targetPlotId) || userPlots[0];
    if (targetPlot) {
      targetPlot.profilePhoto = req.photo;
      targetPlot.photoApprovedBy = approverName;
    }
    if (req.targetMemberId && typeof communityRoster !== 'undefined') {
      const m = communityRoster.find(item => item.id === req.targetMemberId || item.code === req.targetMemberId);
      if (m) m.profilePhoto = req.photo;
    }
    renderAllPlotsOnMap();
  } else if (req.type === 'POST_PHOTO' && req.postPayload) {
    req.postPayload.approvalStatus = 'APPROVED';
    req.postPayload.approvedBy = approverName;
    knowledgePosts.unshift(req.postPayload);
  }

  saveAllState();
  renderApprovalQueueUI();
  showToast(`✓ อนุมัติ "${req.title}" ขึ้นแสดงผลบนเว็บเรียบร้อยแล้ว!`);
}

function rejectRequestItem(reqId) {
  const canApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto() : true;
  if (!canApprove) {
    alert("⛔ เฉพาะหัวหน้า(ประธาน) รองประธาน แอดมิน และสมาชิกเท่านั้นที่สามารถจัดการคำขออนุมัติได้");
    return;
  }

  const req = pendingApprovals.find(r => r.id === reqId);
  if (!req) return;
  req.status = 'REJECTED';
  saveAllState();
  renderApprovalQueueUI();
  showToast(`ปฏิเสธคำขอ "${req.title}" เรียบร้อยแล้ว`);
}

function setMapInteractionMode(mode) {
  mapInteractionMode = mode;
  const btnPinMode = document.getElementById('btnModePinService');
  const btnPlotMode = document.getElementById('btnModeMeasurePlot');
  const panelPinForm = document.getElementById('panelAddPinForm');
  const panelPlotForm = document.getElementById('panelMeasurePlotForm');
  const modeHintEl = document.getElementById('mapModeInstructionBanner');

  if (mode === 'PIN_SERVICE') {
    if (btnPinMode) btnPinMode.className = "px-3.5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold transition flex items-center space-x-1.5 shadow-xs";
    if (btnPlotMode) btnPlotMode.className = "px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition flex items-center space-x-1.5";
    if (panelPinForm) panelPinForm.classList.remove('hidden');
    if (panelPlotForm) panelPlotForm.classList.add('hidden');
    if (modeHintEl) {
      modeHintEl.innerHTML = `<strong>โหมดปักหมุดโรงสี & บริการชุมชน:</strong> คลิกบนแผนที่เพื่อเลือกจุดปักหมุดโรงสี รถไถ หรือรถดูดข้าว หรือคลิกที่หมุดบนแผนที่เพื่อดูรูปภาพและราคา/ชั่วโมง`;
    }
    if (typeof clearPolygonMapOnly === 'function') {
      clearPolygonMapOnly();
    }
  } else {
    if (btnPlotMode) btnPlotMode.className = "px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold transition flex items-center space-x-1.5 shadow-xs";
    if (btnPinMode) btnPinMode.className = "px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition flex items-center space-x-1.5";
    if (panelPlotForm) panelPlotForm.classList.remove('hidden');
    if (panelPinForm) panelPinForm.classList.add('hidden');
    if (modeHintEl) {
      modeHintEl.innerHTML = `<strong>โหมดวัดพื้นที่แปลงนา (ไร่-งาน-วา):</strong> คลิกที่แปลงนาใดก็ได้เพื่อดูขนาดจริงตามกรอบแปลง หรือคลิกปักหมุดรอบแนวคันนา 3 จุดขึ้นไปเพื่อคำนวณขนาดไร่นา`;
    }
    if (activePlotId && typeof selectPlotForDetail === 'function') {
      selectPlotForDetail(activePlotId, false);
    }
  }
}

function switchMapLayer(type) {
  if (!mapInstance) return;
  Object.values(mapTileLayers).forEach(layer => mapInstance.removeLayer(layer));
  if (mapTileLayers[type]) mapTileLayers[type].addTo(mapInstance);

  ['hybrid', 'satellite', 'street'].forEach(t => {
    const btn = document.getElementById(`btnLayer_${t}`);
    if (btn) {
      if (t === type) {
        btn.className = "px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-800 text-white";
      } else {
        btn.className = "px-2.5 py-1 rounded-lg text-xs font-medium text-stone-600 hover:bg-stone-100";
      }
    }
  });
}

// =========================================================
// SERVICE & MILL PINS MANAGEMENT
// =========================================================
function filterMapPins(category) {
  activePinFilter = category;
  ['ALL', 'MILL', 'TRACTOR', 'SUCTION', 'OTHER'].forEach(cat => {
    const btn = document.getElementById(`btnPinFilter_${cat}`);
    if (btn) {
      if (cat === category) {
        btn.className = "px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-800 text-white shadow-2xs transition";
      } else {
        btn.className = "px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 transition";
      }
    }
  });

  renderServicePinsOnMap();
  renderPinDirectoryCards();
}

function renderServicePinsOnMap() {
  if (!serviceMarkersLayer) return;
  serviceMarkersLayer.clearLayers();

  const filtered = activePinFilter === 'ALL'
    ? mapPins
    : mapPins.filter(p => p.category === activePinFilter);

  filtered.forEach(pin => {
    const meta = getPinCategoryMeta(pin.category);
    const iconHtml = `
      <div class="service-pin-marker" style="width:36px;height:36px;background:${meta.bg};" title="${pin.name}">
        <span>${meta.emoji}</span>
      </div>
    `;
    const customIcon = L.divIcon({
      className: '',
      html: iconHtml,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      popupAnchor: [0, -18]
    });

    const marker = L.marker([pin.lat, pin.lng], { icon: customIcon }).addTo(serviceMarkersLayer);

    const popupHtml = `
      <div style="width:255px;font-family:'Noto Sans Thai',sans-serif;" class="text-xs space-y-2">
        <img src="${pin.photo}" alt="${pin.name}" style="width:100%;height:125px;object-fit:cover;border-radius:8px;border:1px solid #e5e7eb;">
        <div>
          <span style="background:${meta.bg};color:#fff;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;">
            ${meta.emoji} ${meta.label}
          </span>
          <h4 style="font-weight:700;font-size:13px;margin-top:4px;color:#1c1917;">${pin.name}</h4>
          <p style="color:#b45309;font-weight:700;font-size:12px;margin-top:2px;">💰 ราคา: ${pin.priceRate}</p>
        </div>
        <p style="color:#44403c;font-size:11px;line-height:1.45;background:#faf9f5;padding:6px;border-radius:6px;border:1px solid #e7e5e4;">
          <strong>รายละเอียด:</strong> ${pin.description}
        </p>
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:2px;font-size:11px;color:#57534e;">
          <span>📞 ${pin.phone || '-'}</span>
          <button onclick="selectPinForDetail('${pin.id}', true)" style="color:#047857;font-weight:700;text-decoration:underline;cursor:pointer;">ดูการ์ดเต็ม ↓</button>
        </div>
      </div>
    `;

    marker.bindPopup(popupHtml);
    marker.on('click', () => {
      selectPinForDetail(pin.id, false);
    });
  });
}

function selectPinForDetail(pinId, panTo = true) {
  const pin = mapPins.find(p => p.id === pinId);
  if (!pin) return;
  selectedPinId = pinId;

  if (panTo && mapInstance) {
    mapInstance.setView([pin.lat, pin.lng], 16, { animate: true });
  }

  const spotlightEl = document.getElementById('selectedPinSpotlight');
  if (spotlightEl) {
    const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
    const meta = getPinCategoryMeta(pin.category);
    spotlightEl.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div class="md:col-span-5">
          <img src="${esc(pin.photo)}" alt="${esc(pin.name)}" class="w-full h-48 sm:h-52 object-cover rounded-lg border border-stone-200 shadow-xs">
        </div>
        <div class="md:col-span-7 space-y-2.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="px-2.5 py-1 rounded-md text-xs font-bold border ${meta.badgeClass}">
              ${meta.label}
            </span>
            <span class="text-[11px] text-stone-500 font-mono">
              พิกัด: ${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}
            </span>
          </div>
          <h3 class="font-display font-bold text-lg text-stone-900">${esc(pin.name)}</h3>
          <div class="p-3 rounded-lg bg-amber-50/90 border border-amber-200 flex items-center justify-between">
            <span class="font-bold text-amber-900">อัตราค่าบริการ / ราคารับซื้อ:</span>
            <span class="font-display font-bold text-sm text-amber-800">${esc(pin.priceRate)}</span>
          </div>
          <div class="p-3.5 rounded-lg bg-stone-50 border border-stone-200 space-y-1">
            <span class="font-bold text-stone-800 block">รายละเอียดและเงื่อนไขการให้บริการ (พร้อมแนบรูปภาพและแสดงอัตราค่าบริการ):</span>
            <p class="text-stone-600 leading-relaxed">${esc(pin.description)}</p>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-stone-600">
            <span>ผู้ดูแล/เจ้าของ: <strong>${esc(pin.owner || 'สมาชิกกลุ่มบ้านทุ่งล้อม ม.9')}</strong></span>
            <span>โทรติดต่อ: <strong class="text-emerald-800">${esc(pin.phone || '-')}</strong></span>
          </div>
        </div>
      </div>
    `;
  }

  renderPinDirectoryCards();
}

function renderPinDirectoryCards() {
  const container = document.getElementById('pinDirectoryGrid');
  if (!container) return;

  const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
  const filtered = activePinFilter === 'ALL'
    ? mapPins
    : mapPins.filter(p => p.category === activePinFilter);

  const countEl = document.getElementById('pinCountBadge');
  if (countEl) countEl.innerText = `${filtered.length} หมุดบนแผนที่`;

  container.innerHTML = filtered.map(pin => {
    const meta = getPinCategoryMeta(pin.category);
    const isSelected = pin.id === selectedPinId;
    return `
      <div onclick="selectPinForDetail('${esc(pin.id)}', true)" class="agri-card overflow-hidden cursor-pointer transition flex flex-col justify-between ${
        isSelected ? 'ring-2 ring-emerald-700 border-emerald-700 bg-emerald-50/20' : 'bg-white'
      }">
        <div>
          <div class="relative h-36 w-full bg-stone-100">
            <img src="${esc(pin.photo)}" alt="${esc(pin.name)}" class="w-full h-full object-cover">
            <span class="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold border shadow-2xs ${meta.badgeClass}">
              ${meta.label}
            </span>
          </div>
          <div class="p-4 space-y-2 text-xs">
            <h4 class="font-display font-bold text-sm text-stone-900 line-clamp-1">${esc(pin.name)}</h4>
            <div class="px-2.5 py-1.5 rounded-md bg-amber-50 border border-amber-200/80 text-amber-900 font-bold text-xs flex items-center justify-between">
              <span>อัตราค่าบริการ:</span>
              <span>${esc(pin.priceRate)}</span>
            </div>
            <p class="text-stone-600 text-[11px] leading-relaxed line-clamp-3">
              ${esc(pin.description)}
            </p>
          </div>
        </div>
        <div class="px-4 py-2.5 bg-stone-50 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-600">
          <span>โทร. ${esc(pin.phone || '-')}</span>
          <div class="flex items-center space-x-2">
            <span class="font-bold text-emerald-800 hover:underline">ดูบนแผนที่ →</span>
            <button onclick="deleteMapPin('${esc(pin.id)}', event)" title="ลบหมุดนี้" class="text-stone-400 hover:text-rose-600 p-1">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function setNewPinCoordinates(lat, lng) {
  const latInput = document.getElementById('newPinLat');
  const lngInput = document.getElementById('newPinLng');
  if (latInput) latInput.value = lat;
  if (lngInput) lngInput.value = lng;

  if (tempPinMarker && mapInstance) {
    mapInstance.removeLayer(tempPinMarker);
  }
  if (mapInstance) {
    tempPinMarker = L.circleMarker([lat, lng], {
      radius: 9,
      color: '#dc2626',
      fillColor: '#f87171',
      fillOpacity: 0.85,
      weight: 2
    }).addTo(mapInstance).bindPopup("จุดที่จะปักหมุดใหม่").openPopup();
  }
}

function handlePinPhotoUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    uploadedPinPhotoDataUrl = e.target.result;
    const previewImg = document.getElementById('newPinPhotoPreview');
    const previewWrap = document.getElementById('newPinPhotoPreviewWrap');
    if (previewImg && previewWrap) {
      previewImg.src = uploadedPinPhotoDataUrl;
      previewWrap.classList.remove('hidden');
    }
    showToast("แนบรูปภาพสำหรับปักหมุดเรียบร้อยแล้ว!");
  };
  reader.readAsDataURL(file);
}

function saveNewServicePin(event) {
  event.preventDefault();
  const category = document.getElementById('newPinCategory').value;
  const name = document.getElementById('newPinName').value.trim();
  const priceRate = document.getElementById('newPinPriceRate').value.trim();
  const phone = document.getElementById('newPinPhone').value.trim();
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const owner = document.getElementById('newPinOwner').value.trim() || (user ? user.fullName : 'สมาชิกกลุ่ม ม.9');
  const desc = document.getElementById('newPinDescription').value.trim();
  const lat = parseFloat(document.getElementById('newPinLat').value) || 18.2365;
  const lng = parseFloat(document.getElementById('newPinLng').value) || 100.1905;

  if (!name || !priceRate || !desc) {
    alert("กรุณากรอกชื่อสถานที่/บริการ ราคา และรายละเอียดให้ครบถ้วน");
    return;
  }

  const meta = getPinCategoryMeta(category);
  const photoUrl = uploadedPinPhotoDataUrl || createPinPhotoSvg(
    meta.bg,
    "#1e293b",
    meta.emoji,
    name,
    `${meta.label} • ราคา ${priceRate}`
  );

  const canDirectApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto(user) : true;

  const newPin = {
    id: "pin-" + Date.now(),
    category,
    categoryLabel: meta.label,
    name,
    owner,
    phone: phone || "081-234-XXXX",
    lat,
    lng,
    priceRate,
    priceUnit: category === 'MILL' ? 'บาท/ตัน' : 'บาท/ชั่วโมง',
    description: desc,
    photo: photoUrl,
    approvalStatus: canDirectApprove ? 'APPROVED' : 'PENDING'
  };

  if (tempPinMarker && mapInstance) {
    mapInstance.removeLayer(tempPinMarker);
    tempPinMarker = null;
  }

  // Reset form
  document.getElementById('newPinName').value = '';
  document.getElementById('newPinPriceRate').value = '';
  document.getElementById('newPinDescription').value = '';
  uploadedPinPhotoDataUrl = null;
  const previewWrap = document.getElementById('newPinPhotoPreviewWrap');
  if (previewWrap) previewWrap.classList.add('hidden');

  if (!canDirectApprove) {
    const reqObj = {
      id: "req-pin-" + Date.now(),
      type: "PIN_UPLOAD",
      status: "PENDING",
      requesterId: user ? user.id : "usr-far1",
      requesterName: owner,
      requesterRole: user ? user.role : "FARMER",
      requesterRoleLabel: user ? (user.roleLabel || "เกษตรกร") : "เกษตรกร",
      createdAt: formatThaiDate(new Date()),
      title: `ขอปักหมุด${meta.label}: ${name}`,
      priceRate,
      description: desc,
      photo: photoUrl,
      pinPayload: newPin
    };
    if (typeof pendingApprovals !== 'undefined' && Array.isArray(pendingApprovals)) {
      pendingApprovals.unshift(reqObj);
    }
    saveAllState();
    renderApprovalQueueUI();
    showToast(`⏳ ส่งคำขอปักหมุด "${name}" แล้ว! ต้องรอหัวหน้า รองประธาน แอดมิน หรือสมาชิกอนุมัติก่อนขึ้นแผนที่`);
    return;
  }

  mapPins.unshift(newPin);
  saveAllState();

  renderServicePinsOnMap();
  selectPinForDetail(newPin.id, true);
  showToast(`✓ ปักหมุด "${name}" พร้อมรูปและราคาเรียบร้อยแล้ว!`);
}

function deleteMapPin(pinId, event) {
  if (event) event.stopPropagation();
  if (mapPins.length <= 1) {
    alert("ต้องมีหมุดอย่างน้อย 1 รายการในระบบ");
    return;
  }
  const target = mapPins.find(p => p.id === pinId);
  if (!target) return;
  if (!confirm(`ต้องการลบหมุด "${target.name}" ออกจากแผนที่ใช่หรือไม่?`)) return;

  mapPins = mapPins.filter(p => p.id !== pinId);
  saveAllState();
  renderServicePinsOnMap();
  renderPinDirectoryCards();
  if (mapPins.length > 0) selectPinForDetail(mapPins[0].id, false);
  showToast("ลบหมุดออกจากแผนที่เรียบร้อย");
}

// =========================================================
// FARM PLOT MEASUREMENT & POLYGON MANAGEMENT
// =========================================================
// Color Picker & Preset Swatch Selection Handlers
function onPlotColorPickerChange(colorHex) {
  selectPresetPlotColor(colorHex);
}

function selectPresetPlotColor(colorHex) {
  if (!colorHex) return;
  const colorInput = document.getElementById('gisPlotColor');
  const hexLabel = document.getElementById('gisPlotColorHexLabel');
  if (colorInput) colorInput.value = colorHex;
  if (hexLabel) hexLabel.innerText = colorHex;

  updateActiveSwatchHighlight(colorHex);

  // Live update the currently drawn polygon on the map
  if (polygonLayer) {
    polygonLayer.setStyle({
      color: colorHex,
      fillColor: colorHex
    });
  }

  // Only update userPlots and persist if the user is explicitly in edit mode
  const btnSave = document.getElementById('btnSavePlot');
  const isEditing = btnSave && btnSave.innerText.includes('แก้ไข');
  if (isEditing && activePlotId) {
    const activePlot = userPlots.find(p => p.id === activePlotId);
    if (activePlot) {
      activePlot.color = colorHex;
      activePlot.strokeColor = colorHex;
      saveAllState();
      renderPlotsListUI();
    }
  }
}

function updateActiveSwatchHighlight(colorHex) {
  if (!colorHex) return;
  const target = colorHex.toLowerCase();
  const swatches = document.querySelectorAll('.plot-color-swatch');
  swatches.forEach(btn => {
    const dataColor = (btn.getAttribute('data-color') || '').toLowerCase();
    if (dataColor === target) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// ==========================================================================
// Milestone M3: Community Overview Map vs Personal Plot Map & Profile Cards
// ==========================================================================

function computePolygonCentroid(points) {
  if (!points || points.length === 0) return [18.2365, 100.1902];
  let sumLat = 0;
  let sumLng = 0;
  points.forEach(pt => {
    sumLat += pt[0];
    sumLng += pt[1];
  });
  return [sumLat / points.length, sumLng / points.length];
}

function getOwnerInitials(name) {
  if (!name) return 'ชช';
  const clean = name.replace(/^(นาย|นางสาว|นาง|นส\.)/, '').trim();
  return clean.substring(0, 2);
}

function isPlotOwnedByCurrentUser(plot) {
  if (!plot) return false;
  const user = typeof currentUser !== 'undefined' && currentUser ? currentUser : null;
  if (!user) return false;

  // 1. Direct memberCode comparison with plot.memberId
  if (user.memberCode) {
    if (plot.memberId === user.memberCode) return true;

    // Check roster cross-reference
    const roster = (typeof communityRoster !== 'undefined' && Array.isArray(communityRoster))
      ? communityRoster
      : (typeof defaultCommunityRoster !== 'undefined' ? defaultCommunityRoster : []);
    const rosterMember = roster.find(m => m.code === user.memberCode || m.id === user.memberCode);
    if (rosterMember && (plot.memberId === rosterMember.id || plot.memberId === rosterMember.code)) {
      return true;
    }
  }

  // 2. Direct userId match
  if (user.id && plot.userId && plot.userId === user.id) {
    return true;
  }

  // 3. Fallback: match by fullName
  if (user.fullName && plot.ownerName) {
    const cleanUser = user.fullName.replace(/^(นาย|นางสาว|นาง|นส\.)/, '').trim();
    const cleanOwner = plot.ownerName.replace(/^(นาย|นางสาว|นาง|นส\.)/, '').trim();
    if (plot.ownerName.includes(user.fullName) || user.fullName.includes(plot.ownerName)) {
      return true;
    }
    if (cleanUser.length >= 3 && (cleanOwner.includes(cleanUser) || cleanUser.includes(cleanOwner))) {
      return true;
    }
  }

  return false;
}

function createPlotTooltipHtml(plot) {
  const riceInfo = (typeof riceMarketData !== 'undefined' && riceMarketData[plot.riceVariety]) || (typeof defaultRiceMarket !== 'undefined' ? defaultRiceMarket[plot.riceVariety] : null) || { name: plot.riceVariety };
  const riceName = riceInfo.name || plot.riceVariety;
  const color = plot.color || getOwnerDefaultColor(plot.memberId || plot.ownerName);
  const initials = getOwnerInitials(plot.ownerName);
  const wah = (plot.wah !== undefined && plot.wah !== null) ? plot.wah : 0;

  return `
    <div class="plot-hover-tooltip-inner space-y-1 p-1 text-stone-800" style="font-family: 'Noto Sans Thai', sans-serif; min-width: 210px;">
      <div class="flex items-center space-x-2 pb-1.5 border-b border-stone-200">
        <div class="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold shadow-xs flex-shrink-0" style="background-color: ${color};">
          ${initials}
        </div>
        <div class="leading-tight overflow-hidden">
          <div class="font-bold text-xs text-stone-900 truncate">${plot.ownerName}</div>
          <span class="text-[10px] text-stone-500 font-medium">${plot.ownerRole || 'สมาชิกกลุ่ม ม.9'}</span>
        </div>
      </div>
      <div class="text-[11px] text-stone-700 font-semibold pt-0.5 truncate">
        <span>แปลง:</span> <span>${plot.name}</span>
      </div>
      <div class="flex items-center justify-between text-[11px]">
        <span class="text-emerald-800 font-bold">🌾 ${riceName}</span>
        <span class="text-amber-800 font-bold">📐 ${plot.rai} ไร่ ${plot.ngan} งาน ${wah} ตร.วา</span>
      </div>
    </div>
  `;
}

function createPlotPopupHtml(plot) {
  const riceInfo = (typeof riceMarketData !== 'undefined' && riceMarketData[plot.riceVariety]) || (typeof defaultRiceMarket !== 'undefined' ? defaultRiceMarket[plot.riceVariety] : null) || { name: plot.riceVariety, priceToday: 12000 };
  const riceName = riceInfo.name || plot.riceVariety;
  const priceToday = riceInfo.priceToday ? `ราคาตลาดวันนี้: ${riceInfo.priceToday.toLocaleString()} บ./ตัน` : '';
  const color = plot.color || getOwnerDefaultColor(plot.memberId || plot.ownerName);
  const initials = getOwnerInitials(plot.ownerName);
  const wah = (plot.wah !== undefined && plot.wah !== null) ? plot.wah : 0;
  const sqm = (plot.areaSqm || (plot.decimalRai * 1600) || 0).toLocaleString();
  const canEdit = typeof canEditPlotSize === 'function' ? canEditPlotSize(plot) : true;
  const canHistory = typeof canAccessOrEditMemberHistory === 'function' ? canAccessOrEditMemberHistory(plot) : true;

  return `
    <div class="plot-profile-card space-y-3 p-1 text-stone-800" style="font-family: 'Noto Sans Thai', sans-serif; min-width: 260px; max-width: 300px;">
      ${plot.profilePhoto ? `
        <img src="${plot.profilePhoto}" alt="${plot.name}" style="width:100%;height:110px;object-fit:cover;border-radius:10px;border:1px solid #e7e5e4;">
      ` : ''}
      <div class="flex items-start space-x-2.5 pb-2.5 border-b border-stone-200" style="border-left: 4px solid ${color}; padding-left: 8px;">
        <div class="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-xs flex-shrink-0" style="background-color: ${color};">
          ${initials}
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-1">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-2xs" style="background-color: ${color};">
              ${plot.ownerRole || 'สมาชิก ม.9'}
            </span>
            <span class="font-mono text-[10px] text-stone-400 font-semibold">${plot.memberId || '-'}</span>
          </div>
          <h4 class="font-bold text-sm text-stone-900 mt-1 leading-tight">${plot.ownerName}</h4>
          <div class="text-[11px] text-emerald-800 font-medium truncate mt-0.5">${plot.name}</div>
        </div>
      </div>

      <div class="p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1.5 text-xs">
        <div class="flex items-center justify-between">
          <span class="text-stone-500 font-medium">พันธุ์ข้าว:</span>
          <span class="font-bold text-emerald-900">🌾 ${riceName}</span>
        </div>
        ${riceInfo.priceToday ? `<div class="text-[10px] text-emerald-700 font-medium text-right">${priceToday}</div>` : ''}
        <div class="flex items-center justify-between">
          <span class="text-stone-500 font-medium">ขนาดพื้นที่:</span>
          <span class="font-bold text-amber-900">📐 ${plot.rai} ไร่ ${plot.ngan} งาน ${wah} ตร.วา</span>
        </div>
        <div class="text-[10px] text-stone-400 text-right font-mono">
          (${sqm} ตร.ม. • ${plot.decimalRai} ไร่)
        </div>
        ${plot.startDate ? `
          <div class="flex items-center justify-between text-[11px] pt-1 border-t border-stone-200/60 text-stone-500">
            <span>เริ่มเพาะปลูก:</span>
            <span>${plot.startDate}</span>
          </div>
        ` : ''}
        <div class="text-[10px] pt-1 border-t border-stone-200/60 ${canHistory ? 'text-emerald-800 font-bold' : 'text-amber-800 font-semibold'}">
          ${canHistory
            ? '✓ สิทธิ์ประวัติทำนา: ดูและเพิ่ม/แก้ไขได้ (เจ้าของแปลง/แอดมิน)'
            : '🔒 ประวัติทำนาของผู้อื่น: ไม่สามารถดูหรือเพิ่ม/แก้ไขประวัติคนอื่นได้'}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2 pt-1">
        <a href="checklists.html" class="py-2 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs text-center border border-emerald-200 transition flex items-center justify-center space-x-1 no-underline">
          <span>📋</span>
          <span>ดูบันทึกทำนา</span>
        </a>
        <button type="button" onclick="startEditingPlot('${plot.id}')" class="py-2 px-2.5 rounded-xl ${canEdit ? 'bg-emerald-800 hover:bg-emerald-900 text-white' : 'bg-stone-200 text-stone-600'} font-bold text-xs text-center shadow-xs transition flex items-center justify-center space-x-1 border-0 cursor-pointer">
          <span>${canEdit ? '📐' : '🔒'}</span>
          <span>${canEdit ? 'แก้ไขแนวเขต' : 'แก้ขนาดไม่ได้'}</span>
        </button>
      </div>
    </div>
  `;
}

function renderAllPlotsOnMap() {
  if (!communityPlotsLayerGroup) return;
  communityPlotsLayerGroup.clearLayers();

  const isMy = currentMapViewMode === 'MY';
  const targetPlots = isMy
    ? userPlots.filter(p => isPlotOwnedByCurrentUser(p))
    : userPlots;

  targetPlots.forEach(plot => {
    const isSelected = plot.id === activePlotId;
    const plotColor = plot.color || getOwnerDefaultColor(plot.memberId || plot.ownerName);
    const strokeColor = plot.strokeColor || plotColor || '#047857';
    const fillOpacity = isSelected ? 0.60 : ((plot.fillOpacity !== undefined) ? plot.fillOpacity : 0.35);

    const polygon = L.polygon(plot.points, {
      color: isSelected ? '#1c1917' : strokeColor,
      weight: isSelected ? 3.5 : 2.5,
      dashArray: isSelected ? '4, 4' : null,
      fillColor: plotColor,
      fillOpacity: fillOpacity,
      className: 'community-plot-polygon'
    }).addTo(communityPlotsLayerGroup);

    polygon._plotId = plot.id;

    // 1. Hover micro-interactions
    polygon.on('mouseover', function() {
      if (plot.id !== activePlotId) {
        this.setStyle({ weight: 4, fillOpacity: 0.55 });
      }
    });
    polygon.on('mouseout', function() {
      if (plot.id !== activePlotId) {
        this.setStyle({ weight: 2.5, fillOpacity: (plot.fillOpacity !== undefined) ? plot.fillOpacity : 0.35 });
      }
    });

    // 2. Hover Tooltip
    polygon.bindTooltip(createPlotTooltipHtml(plot), {
      sticky: true,
      direction: 'top',
      opacity: 0.98,
      className: 'plot-hover-tooltip'
    });

    // 3. Click Popup Card
    polygon.bindPopup(createPlotPopupHtml(plot), {
      maxWidth: 320,
      className: 'plot-profile-popup'
    });
    polygon.on('click', () => {
      selectPlotForDetail(plot.id, false);
    });

    // 4. Centroid Owner Avatar Badge Marker
    const centroid = computePolygonCentroid(plot.points);
    const avatarBadgeHtml = `
      <div class="plot-centroid-badge" style="background-color: ${plotColor}; border-color: #ffffff;" title="${plot.ownerName}">
        <span>${getOwnerInitials(plot.ownerName)}</span>
      </div>
    `;
    const badgeIcon = L.divIcon({
      className: '',
      html: avatarBadgeHtml,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
    const centroidMarker = L.marker(centroid, { icon: badgeIcon }).addTo(communityPlotsLayerGroup);
    centroidMarker._plotId = plot.id;
    centroidMarker.on('click', () => {
      polygon.openPopup();
      selectPlotForDetail(plot.id, false);
    });
  });

  renderPlotsListUI();
  updateViewToggleBadges();
}

function setPlotViewFilter(mode) {
  currentMapViewMode = mode;
  activePlotViewFilter = mode;

  const btnComm = document.getElementById('btnPlotView_COMMUNITY');
  const btnMy = document.getElementById('btnPlotView_MY');
  const summaryText = document.getElementById('plotViewSummaryText');

  if (mode === 'COMMUNITY') {
    if (btnComm) btnComm.className = "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 bg-emerald-800 text-white shadow-xs";
    if (btnMy) btnMy.className = "px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 transition flex items-center space-x-1.5";
    if (summaryText) summaryText.innerText = "แสดงแปลงนาสมาชิกทั้งหมดในชุมชนบ้านทุ่งล้อม ม.9 (จำแนกสีตามเจ้าของ)";
  } else {
    if (btnMy) btnMy.className = "px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 bg-emerald-800 text-white shadow-xs";
    if (btnComm) btnComm.className = "px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 transition flex items-center space-x-1.5";

    const myPlots = userPlots.filter(p => isPlotOwnedByCurrentUser(p));
    const totalRai = myPlots.reduce((sum, p) => sum + (p.decimalRai || 0), 0);
    if (summaryText) {
      if (myPlots.length === 0) {
        summaryText.innerText = "คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ";
      } else {
        summaryText.innerText = `แปลงนาของคุณ ${myPlots.length} แปลง รวม ${totalRai.toFixed(1)} ไร่`;
      }
    }
  }

  renderAllPlotsOnMap();
  updateViewToggleBadges();

  if (mapInstance) {
    const isMy = mode === 'MY';
    const targetPlots = isMy ? userPlots.filter(p => isPlotOwnedByCurrentUser(p)) : userPlots;
    if (targetPlots.length > 0) {
      const allCoords = targetPlots.flatMap(p => p.points);
      if (allCoords.length > 0) {
        mapInstance.fitBounds(L.latLngBounds(allCoords), { padding: [50, 50], maxZoom: 16 });
      }
    }
  }
}

const setMapViewMode = setPlotViewFilter;

function updateViewToggleBadges() {
  const badgeComm = document.getElementById('badgeCommunityCount');
  const badgeMy = document.getElementById('badgeMyCount');
  if (badgeComm) badgeComm.innerText = userPlots.length;
  if (badgeMy) {
    const myPlots = userPlots.filter(p => isPlotOwnedByCurrentUser(p));
    badgeMy.innerText = myPlots.length;
  }
}

function selectPlotForDetail(plotId, panToMap = true) {
  const plot = userPlots.find(p => p.id === plotId);
  if (!plot) return;

  activePlotId = plot.id;
  localStorage.setItem('thunglom_active_plot_v2', activePlotId);

  const expectedSqm = plot.areaSqm || ((plot.rai || 0) * 1600 + (plot.ngan || 0) * 400 + (plot.wah || 0) * 4);
  if (!plot.lockFrameOnManualSize && typeof scalePolygonPointsToAreaSqm === 'function' && Array.isArray(plot.points) && plot.points.length >= 3 && expectedSqm > 0) {
    plot.points = scalePolygonPointsToAreaSqm(plot.points, expectedSqm);
    plot.areaSqm = expectedSqm;
  }

  const nameInput = document.getElementById('gisPlotName');
  const varietySelect = document.getElementById('gisRiceVariety');
  const colorInput = document.getElementById('gisPlotColor');
  const hexLabel = document.getElementById('gisPlotColorHexLabel');
  const ownerBadge = document.getElementById('selectedPlotOwnerBadge');
  const lockCheck = document.getElementById('gisLockPolygonFrameCheckbox');
  const sizeNoteInput = document.getElementById('gisManualSizeNoteInput');

  if (nameInput) nameInput.value = plot.name;
  if (varietySelect && plot.riceVariety) varietySelect.value = plot.riceVariety;
  if (ownerBadge) {
    ownerBadge.innerText = plot.lockFrameOnManualSize
      ? `${plot.ownerName || 'สมาชิก ม.9'} • ล็อกกรอบหมุด (ขนาดตามระบุ)`
      : `${plot.ownerName || 'สมาชิก ม.9'}`;
  }
  if (lockCheck) lockCheck.checked = !!plot.lockFrameOnManualSize;
  if (sizeNoteInput) sizeNoteInput.value = plot.manualSizeNote || '';

  const plotColor = plot.color || getOwnerDefaultColor(plot.memberId || plot.ownerName);
  if (colorInput) colorInput.value = plotColor;
  if (hexLabel) hexLabel.innerText = plotColor;
  updateActiveSwatchHighlight(plotColor);

  const manualRai = document.getElementById('gisManualRaiInput');
  const manualNgan = document.getElementById('gisManualNganInput');
  const manualWah = document.getElementById('gisManualWahInput');
  if (manualRai) manualRai.value = plot.rai || 0;
  if (manualNgan) manualNgan.value = plot.ngan || 0;
  if (manualWah) manualWah.value = plot.wah || 0;

  // Clear any leftover vertex markers/polygon from previous plot so the frame always matches the newly selected plot
  clearPolygonMapOnly();
  if (mapInteractionMode === 'MEASURE_PLOT' && Array.isArray(plot.points) && plot.points.length >= 3) {
    plotPoints = plot.points.map(pt => [...pt]);
    const canEdit = typeof canEditPlotSize === 'function' ? canEditPlotSize(plot) : true;
    if (canEdit) {
      plotPoints.forEach((pt, idx) => {
        createDraggableVertexMarker(pt[0], pt[1], idx);
      });
    }
    redrawPolygonAndCalculate(true);
  }

  updateAreaDisplayUI(expectedSqm, plot.decimalRai || (expectedSqm / 1600), plot.rai || 0, plot.ngan || 0, plot.wah || 0);

  refreshPagePermissionsUI();
  renderPlotsListUI();

  if (communityPlotsLayerGroup && typeof communityPlotsLayerGroup.eachLayer === 'function') {
    communityPlotsLayerGroup.eachLayer(layer => {
      if (layer._plotId === plotId && typeof layer.openPopup === 'function' && layer.bindPopup) {
        layer.openPopup();
      }
    });
  }

  if (panToMap && mapInstance && plot.points && plot.points.length > 0 && typeof L.latLngBounds === 'function') {
    const bounds = L.latLngBounds(plot.points);
    mapInstance.fitBounds(bounds, { padding: [50, 50], maxZoom: 17 });
  }
}

function adjustManualPlotSize(dRai, dNgan) {
  const raiInput = document.getElementById('gisManualRaiInput');
  const nganInput = document.getElementById('gisManualNganInput');
  if (!raiInput || !nganInput) return;

  let rai = parseInt(raiInput.value, 10) || 0;
  let ngan = parseInt(nganInput.value, 10) || 0;
  let totalNgan = Math.max(1, (rai * 4) + ngan + (dRai * 4) + dNgan);
  raiInput.value = Math.floor(totalNgan / 4);
  nganInput.value = totalNgan % 4;
  applyManualPlotSizeEdit();
}

function startEditingPlot(plotId) {
  const targetPlot = (typeof userPlots !== 'undefined' && Array.isArray(userPlots))
    ? userPlots.find(p => p.id === plotId)
    : null;
  const canEdit = typeof canEditPlotSize === 'function' ? canEditPlotSize(targetPlot) : true;
  if (!canEdit) {
    if (typeof alert === 'function') {
      alert("⛔ จำกัดสิทธิ์การใช้งาน:\nเฉพาะแอดมิน หัวหน้า(ประธาน) รองประธาน สมาชิกกลุ่ม หรือเจ้าของแปลงนาตัวเองเท่านั้นที่สามารถแก้ไขขนาดแปลงนาได้");
    }
    if (typeof showToast === 'function') {
      showToast("⛔ ไม่สามารถแก้ไขแปลงนาของผู้อื่นได้ (แก้ไขได้เฉพาะแปลงนาของตัวเอง)");
    }
    return false;
  }
  setMapInteractionMode('MEASURE_PLOT');
  loadPlotOntoMap(plotId, true);
  return true;
}

function applyManualPlotSizeEdit(forceKeepFrame) {
  const plot = userPlots.find(p => p.id === activePlotId) || userPlots[0];
  if (!plot) return false;

  const canEdit = typeof canEditPlotSize === 'function' ? canEditPlotSize(plot) : true;
  if (!canEdit) {
    if (typeof alert === 'function') {
      alert("⛔ จำกัดสิทธิ์การใช้งาน:\nเฉพาะแอดมิน หัวหน้า(ประธาน) รองประธาน สมาชิกกลุ่ม หรือเจ้าของแปลงนาตัวเองเท่านั้นที่สามารถแก้ไขขนาดแปลงนาได้");
    }
    if (typeof showToast === 'function') {
      showToast("⛔ ไม่สามารถแก้ไขขนาดแปลงนาของผู้อื่นได้");
    }
    return false;
  }

  const raiInput = document.getElementById('gisManualRaiInput');
  const nganInput = document.getElementById('gisManualNganInput');
  const wahInput = document.getElementById('gisManualWahInput');
  const lockCheck = document.getElementById('gisLockPolygonFrameCheckbox');
  const sizeNoteInput = document.getElementById('gisManualSizeNoteInput');

  const keepFrameUnchanged = (forceKeepFrame === true) || (lockCheck && lockCheck.checked);
  if (forceKeepFrame === true && lockCheck) {
    lockCheck.checked = true;
  }

  const rai = Math.max(0, parseInt(raiInput ? raiInput.value : plot.rai, 10) || 0);
  const ngan = Math.max(0, Math.min(3, parseInt(nganInput ? nganInput.value : plot.ngan, 10) || 0));
  const wah = Math.max(0, Math.min(99, parseInt(wahInput ? wahInput.value : (plot.wah || 0), 10) || 0));

  const areaSqm = (rai * 1600) + (ngan * 400) + (wah * 4);
  const decimalRai = parseFloat((areaSqm / 1600).toFixed(2));

  plot.rai = rai;
  plot.ngan = ngan;
  plot.wah = wah;
  plot.areaSqm = areaSqm;
  plot.decimalRai = decimalRai;
  plot.lockFrameOnManualSize = keepFrameUnchanged;
  if (sizeNoteInput) {
    plot.manualSizeNote = sizeNoteInput.value.trim();
  }

  // Only scale polygon boundary points if keepFrameUnchanged is FALSE
  if (!keepFrameUnchanged && typeof scalePolygonPointsToAreaSqm === 'function' && Array.isArray(plot.points) && plot.points.length >= 3 && areaSqm > 0) {
    pushVertexUndoSnapshot();
    plot.points = scalePolygonPointsToAreaSqm(plot.points, areaSqm);
  }

  // If currently editing this plot on the map, update the active vertices and frame too
  if (plotPoints.length >= 3 && Array.isArray(plot.points)) {
    clearPolygonMapOnly();
    plotPoints = plot.points.map(pt => [...pt]);
    plotPoints.forEach((pt, idx) => {
      createDraggableVertexMarker(pt[0], pt[1], idx);
    });
    redrawPolygonAndCalculate(true);
  }

  // Sync total Rai to communityRoster for all plots owned by this member
  syncOwnerTotalRaiToRoster(plot.memberId, plot.ownerName);

  updateAreaDisplayUI(areaSqm, decimalRai, rai, ngan, wah);
  saveAllState();
  renderAllPlotsOnMap();
  renderPlotsListUI();
  if (keepFrameUnchanged) {
    showToast(`บันทึกตัวเลขขนาดแปลง "${plot.name}" เป็น ${rai} ไร่ ${ngan} งาน ${wah} ตร.วา (โดยคงกรอบหมุดบนแผนที่ไว้ตามเดิม)`);
  } else {
    showToast(`แก้ไขขนาดแปลง "${plot.name}" เป็น ${rai} ไร่ ${ngan} งาน ${wah} ตร.วา (ปรับกรอบแปลงบนแผนที่ตามขนาดแล้ว)`);
  }
  return true;
}

function syncOwnerTotalRaiToRoster(memberId, ownerName) {
  if (typeof communityRoster === 'undefined' || !Array.isArray(communityRoster)) return;
  const member = communityRoster.find(m =>
    (memberId && (m.id === memberId || m.code === memberId)) ||
    (ownerName && m.name && (m.name.includes(ownerName) || ownerName.includes(m.name)))
  );
  if (!member) return;

  const memberPlots = userPlots.filter(p =>
    p.memberId === member.id || p.memberId === member.code ||
    (p.ownerName && member.name && (p.ownerName.includes(member.name) || member.name.includes(p.ownerName)))
  );
  if (memberPlots.length > 0) {
    const totalDecimal = parseFloat(memberPlots.reduce((acc, p) => acc + (parseFloat(p.decimalRai) || 0), 0).toFixed(2));
    const totalSqm = Math.round(totalDecimal * 1600);
    const totalRai = Math.floor(totalSqm / 1600);
    const totalNgan = Math.floor((totalSqm - totalRai * 1600) / 400);
    member.rai = totalRai;
    member.ngan = totalNgan;
    member.decimalRai = totalDecimal;
    if (memberPlots.length > 1) {
      member.plotName = `${memberPlots[0].name} (และอีก ${memberPlots.length - 1} แปลง)`;
    } else {
      member.plotName = memberPlots[0].name;
    }
  }
}

function handlePlotProfilePhotoUpload(event) {
  const file = event && event.target && event.target.files && event.target.files[0];
  if (!file) return;

  const plot = userPlots.find(p => p.id === activePlotId) || userPlots[0];
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const canDirectApprove = typeof canApprovePinAndPhoto === 'function' ? canApprovePinAndPhoto(user) : true;

  const reader = new FileReader();
  reader.onload = function(e) {
    const photoUrl = e.target.result;
    if (!canDirectApprove) {
      const reqObj = {
        id: "req-photo-" + Date.now(),
        type: "PROFILE_PHOTO",
        status: "PENDING",
        requesterId: user ? user.id : "usr-far1",
        requesterName: user ? user.fullName : "เกษตรกร ม.9",
        requesterRole: user ? user.role : "FARMER",
        requesterRoleLabel: user ? (user.roleLabel || "เกษตรกร") : "เกษตรกร",
        targetPlotId: plot ? plot.id : "plot-01",
        targetMemberId: plot ? plot.memberId : "M-09",
        createdAt: formatThaiDate(new Date()),
        title: `ขออัปโหลดรูปโปรไฟล์แปลงนา: ${plot ? plot.name : 'แปลงนาสมาชิก'}`,
        priceRate: "รูปโปรไฟล์แปลงนา",
        description: `อัปโหลดภาพถ่ายแปลงนาของ ${plot ? plot.ownerName : 'สมาชิก'} เพื่อแสดงบนโปรไฟล์แปลงนา`,
        photo: photoUrl
      };
      if (typeof pendingApprovals !== 'undefined' && Array.isArray(pendingApprovals)) {
        pendingApprovals.unshift(reqObj);
      }
      saveAllState();
      renderApprovalQueueUI();
      showToast("⏳ ส่งรูปภาพโปรไฟล์แปลงนาเข้าคิวรออนุมัติแล้ว (รอหัวหน้า/รองประธาน/แอดมิน/สมาชิกอนุมัติ)");
    } else {
      if (plot) {
        plot.profilePhoto = photoUrl;
        plot.photoApprovedBy = user ? user.fullName : "แอดมิน/ประธาน";
      }
      saveAllState();
      renderAllPlotsOnMap();
      showToast(`✓ อัปเดตรูปโปรไฟล์แปลง "${plot ? plot.name : ''}" เรียบร้อยแล้ว!`);
    }
  };
  reader.readAsDataURL(file);
}

function renderPlotsListUI() {
  const container = document.getElementById('plotsListContainer');
  if (!container) return;

  const isMy = currentMapViewMode === 'MY';
  const targetPlots = isMy
    ? userPlots.filter(p => isPlotOwnedByCurrentUser(p))
    : userPlots;

  if (targetPlots.length === 0) {
    container.innerHTML = `
      <div class="p-4 rounded-xl bg-stone-50 border border-stone-200 text-center text-xs text-stone-500">
        ${isMy ? 'คุณยังไม่มีแปลงนาที่ลงทะเบียนในระบบ' : 'ไม่มีแปลงนาในระบบ'}
      </div>
    `;
    return;
  }

  container.innerHTML = targetPlots.map(plot => {
    const isSelected = plot.id === activePlotId;
    const riceInfo = (typeof riceMarketData !== 'undefined' && riceMarketData[plot.riceVariety]) || (typeof defaultRiceMarket !== 'undefined' ? defaultRiceMarket[plot.riceVariety] : null) || { name: plot.riceVariety };
    const riceName = riceInfo.name || plot.riceVariety;
    const plotColor = plot.color || getOwnerDefaultColor(plot.memberId || plot.ownerName);

    return `
      <div onclick="selectPlotForDetail('${plot.id}', true)" class="plot-card-item p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
        isSelected ? 'bg-white shadow-sm ring-2 ring-emerald-600' : 'bg-stone-50/80 border-stone-200 hover:bg-white hover:shadow-xs'
      }" style="border-left: 4px solid ${plotColor};">
        <div class="text-xs space-y-1">
          <div class="flex items-center space-x-2">
            <span class="plot-color-pill w-3 h-3 rounded-full flex-shrink-0" style="background-color: ${plotColor};" title="สีประจำแปลง: ${plotColor}"></span>
            <span class="font-bold text-stone-900">${plot.name}</span>
          </div>
          <div class="flex items-center flex-wrap gap-1 text-[11px] text-stone-600">
            <span class="plot-owner-badge" style="background-color: ${plotColor};">
              ${plot.ownerRole || 'สมาชิก'}
            </span>
            <span>${plot.ownerName || 'สมาชิกกลุ่ม ม.9'}</span>
            <span>•</span>
            <span class="text-emerald-800 font-medium">🌾 ${riceName}</span>
            <span>•</span>
            <strong class="text-stone-800">${plot.rai} ไร่ ${plot.ngan} งาน</strong>
          </div>
        </div>
        <div class="flex flex-col items-end space-y-1 pl-2">
          <span class="text-[11px] font-bold text-emerald-800 flex items-center space-x-0.5">
            <span>ดูแปลง</span>
            <span>→</span>
          </span>
          <span class="font-mono text-[9px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 font-semibold border border-stone-200">
            ${plotColor}
          </span>
        </div>
      </div>
    `;
  }).join('');
}

function loadPlotOntoMap(plotId, showMsg = true) {
  const plot = userPlots.find(p => p.id === plotId);
  if (!plot) return;

  activePlotId = plot.id;
  localStorage.setItem('thunglom_active_plot_v2', activePlotId);

  const expectedSqm = plot.areaSqm || ((plot.rai || 0) * 1600 + (plot.ngan || 0) * 400 + (plot.wah || 0) * 4);
  if (!plot.lockFrameOnManualSize && typeof scalePolygonPointsToAreaSqm === 'function' && Array.isArray(plot.points) && plot.points.length >= 3 && expectedSqm > 0) {
    plot.points = scalePolygonPointsToAreaSqm(plot.points, expectedSqm);
    plot.areaSqm = expectedSqm;
  }

  const nameInput = document.getElementById('gisPlotName');
  const varietySelect = document.getElementById('gisRiceVariety');
  const colorInput = document.getElementById('gisPlotColor');
  const hexLabel = document.getElementById('gisPlotColorHexLabel');
  const btnSave = document.getElementById('btnSavePlot');
  const ownerBadge = document.getElementById('selectedPlotOwnerBadge');
  const lockCheck = document.getElementById('gisLockPolygonFrameCheckbox');
  const sizeNoteInput = document.getElementById('gisManualSizeNoteInput');

  if (nameInput) nameInput.value = plot.name;
  if (varietySelect && plot.riceVariety) varietySelect.value = plot.riceVariety;
  if (ownerBadge) ownerBadge.innerText = `${plot.ownerName || 'สมาชิก ม.9'}`;
  if (lockCheck) lockCheck.checked = !!plot.lockFrameOnManualSize;
  if (sizeNoteInput) sizeNoteInput.value = plot.manualSizeNote || '';

  const plotColor = plot.color || getOwnerDefaultColor(plot.memberId || plot.ownerName);
  if (colorInput) colorInput.value = plotColor;
  if (hexLabel) hexLabel.innerText = plotColor;
  updateActiveSwatchHighlight(plotColor);

  const manualRai = document.getElementById('gisManualRaiInput');
  const manualNgan = document.getElementById('gisManualNganInput');
  const manualWah = document.getElementById('gisManualWahInput');
  if (manualRai) manualRai.value = plot.rai || 0;
  if (manualNgan) manualNgan.value = plot.ngan || 0;
  if (manualWah) manualWah.value = plot.wah || 0;

  vertexUndoStack = [];
  vertexRedoStack = [];
  clearPolygonMapOnly();
  plotPoints = plot.points.map(pt => [...pt]);

  const canEdit = typeof canEditPlotSize === 'function' ? canEditPlotSize(plot) : true;
  if (canEdit) {
    plotPoints.forEach((pt, idx) => {
      createDraggableVertexMarker(pt[0], pt[1], idx);
    });
  }

  redrawPolygonAndCalculate(true);
  updateVertexToolbarStatus();
  updateAreaDisplayUI(expectedSqm, plot.decimalRai || (expectedSqm / 1600), plot.rai || 0, plot.ngan || 0, plot.wah || 0);
  refreshPagePermissionsUI();
  renderPlotsListUI();

  if (mapInstance && plotPoints.length > 0 && showMsg && typeof L.latLngBounds === 'function') {
    const bounds = L.latLngBounds(plotPoints);
    mapInstance.fitBounds(bounds, { padding: [50, 50], maxZoom: 17 });
    showToast(`กำลังแสดงกรอบแปลง: ${plot.name} (${plot.rai} ไร่ ${plot.ngan} งาน ${plot.wah || 0} ตร.วา)`);
  }
}

function pushVertexUndoSnapshot() {
  vertexUndoStack.push(plotPoints.map(pt => [pt[0], pt[1]]));
  if (vertexUndoStack.length > 40) vertexUndoStack.shift();
  vertexRedoStack = [];
  updateVertexToolbarStatus();
}

function updateVertexToolbarStatus() {
  const statusEl = document.getElementById('vertexCountStatusText');
  if (statusEl) {
    statusEl.innerText = `หมุดแนวเขต ${plotPoints.length} จุด • Undo (${vertexUndoStack.length})`;
  }
}

function rebuildVertexMarkersFromPlotPoints() {
  if (mapInstance) {
    vertexMarkers.forEach(m => mapInstance.removeLayer(m));
  }
  vertexMarkers = [];
  plotPoints.forEach((pt, idx) => {
    createDraggableVertexMarker(pt[0], pt[1], idx);
  });
  const lockCheck = document.getElementById('gisLockPolygonFrameCheckbox');
  const keepNumbers = lockCheck && lockCheck.checked;
  redrawPolygonAndCalculate(keepNumbers);
  updateVertexToolbarStatus();
}

function undoPlotVertexAction() {
  if (vertexUndoStack.length === 0) {
    if (typeof showToast === 'function') showToast("ไม่มีประวัติการวางหมุดให้ย้อนกลับแล้ว");
    return false;
  }
  vertexRedoStack.push(plotPoints.map(pt => [pt[0], pt[1]]));
  plotPoints = vertexUndoStack.pop();
  rebuildVertexMarkersFromPlotPoints();
  if (typeof showToast === 'function') showToast(`ย้อนกลับจุดหมุดแล้ว (เหลือ ${plotPoints.length} จุด)`);
  return true;
}

function redoPlotVertexAction() {
  if (vertexRedoStack.length === 0) {
    if (typeof showToast === 'function') showToast("ไม่มีรายการทำซ้ำ (Redo)");
    return false;
  }
  vertexUndoStack.push(plotPoints.map(pt => [pt[0], pt[1]]));
  plotPoints = vertexRedoStack.pop();
  rebuildVertexMarkersFromPlotPoints();
  if (typeof showToast === 'function') showToast(`ทำซ้ำจุดหมุดแล้ว (${plotPoints.length} จุด)`);
  return true;
}

function removeLastPlotVertex() {
  if (plotPoints.length === 0) {
    if (typeof showToast === 'function') showToast("ไม่มีจุดหมุดให้ลบ");
    return false;
  }
  pushVertexUndoSnapshot();
  plotPoints.pop();
  rebuildVertexMarkersFromPlotPoints();
  if (typeof showToast === 'function') showToast(`ลบจุดหมุดล่าสุดแล้ว (เหลือ ${plotPoints.length} จุด)`);
  return true;
}

function removePlotVertexAt(index) {
  if (index < 0 || index >= plotPoints.length) return false;
  pushVertexUndoSnapshot();
  plotPoints.splice(index, 1);
  rebuildVertexMarkersFromPlotPoints();
  if (typeof showToast === 'function') showToast(`ลบจุดหมุดที่ ${index + 1} แล้ว (เหลือ ${plotPoints.length} จุด)`);
  return true;
}

function nudgeActivePlotPolygon(dLat, dLng) {
  if (plotPoints.length === 0) {
    if (typeof showToast === 'function') showToast("กรุณาเลือกแปลงนาหรือปักหมุดก่อนขยับกรอบ");
    return false;
  }
  pushVertexUndoSnapshot();
  plotPoints = plotPoints.map(pt => [
    parseFloat((pt[0] + dLat).toFixed(6)),
    parseFloat((pt[1] + dLng).toFixed(6))
  ]);
  if (activePlotId) {
    const activePlot = userPlots.find(p => p.id === activePlotId);
    if (activePlot && (typeof canEditPlotSize !== 'function' || canEditPlotSize(activePlot))) {
      activePlot.points = plotPoints.map(pt => [...pt]);
      saveAllState();
      renderAllPlotsOnMap();
    }
  }
  rebuildVertexMarkersFromPlotPoints();
  return true;
}

function startNewUserPlotCreation() {
  setMapInteractionMode('MEASURE_PLOT');
  vertexUndoStack = [];
  vertexRedoStack = [];
  clearPolygonMapOnly();
  updateAreaDisplayUI(0, 0, 0, 0, 0);

  activePlotId = null;
  const user = typeof getActiveSessionUser === 'function' ? getActiveSessionUser() : (typeof currentUser !== 'undefined' ? currentUser : null);
  const myExistingPlots = userPlots.filter(p => isPlotOwnedByCurrentUser(p));
  const nextNum = myExistingPlots.length + 1;
  const cleanUser = user && user.fullName ? user.fullName.split('(')[0].trim() : 'สมาชิก ม.9';

  const nameInput = document.getElementById('gisPlotName');
  const btnSave = document.getElementById('btnSavePlot');
  const ownerBadge = document.getElementById('selectedPlotOwnerBadge');
  const lockCheck = document.getElementById('gisLockPolygonFrameCheckbox');
  const sizeNoteInput = document.getElementById('gisManualSizeNoteInput');

  if (nameInput) nameInput.value = `แปลงนาของ${cleanUser} (แปลงที่ ${nextNum})`;
  if (btnSave) btnSave.innerText = 'บันทึกแปลงนาใหม่';
  if (ownerBadge) ownerBadge.innerText = `สร้างแปลงที่ ${nextNum} ของ ${cleanUser}`;
  if (lockCheck) lockCheck.checked = false;
  if (sizeNoteInput) sizeNoteInput.value = '';

  const defaultColor = getOwnerDefaultColor(user ? (user.memberCode || user.fullName) : null);
  const colorInput = document.getElementById('gisPlotColor');
  const hexLabel = document.getElementById('gisPlotColorHexLabel');
  if (colorInput) colorInput.value = defaultColor;
  if (hexLabel) hexLabel.innerText = defaultColor;
  updateActiveSwatchHighlight(defaultColor);
  updateVertexToolbarStatus();
  renderPlotsListUI();

  if (typeof showToast === 'function') {
    showToast(`พร้อมสร้างแปลงที่ ${nextNum} ของคุณ: คลิกปักหมุดรอบแนวเขตแปลงบนแผนที่ 3 จุดขึ้นไปได้เลย`);
  }
}

function addVertexPoint(lat, lng) {
  pushVertexUndoSnapshot();
  const index = plotPoints.length;
  plotPoints.push([lat, lng]);
  createDraggableVertexMarker(lat, lng, index);
  const lockCheck = document.getElementById('gisLockPolygonFrameCheckbox');
  redrawPolygonAndCalculate(lockCheck && lockCheck.checked);
  updateVertexToolbarStatus();
}

function createDraggableVertexMarker(lat, lng, index) {
  if (!mapInstance) return;
  const icon = L.divIcon({
    className: 'vertex-marker',
    html: `<span title="ลากเพื่อขยับ หรือคลิกขวาเพื่อลบจุดที่ ${index + 1}">${index + 1}</span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });

  const marker = L.marker([lat, lng], { icon, draggable: true }).addTo(mapInstance);
  marker.vertexIndex = index;

  marker.on('dragstart', () => {
    pushVertexUndoSnapshot();
  });

  marker.on('drag', (e) => {
    const pos = e.target.getLatLng();
    plotPoints[marker.vertexIndex] = [pos.lat, pos.lng];
    const lockCheck = document.getElementById('gisLockPolygonFrameCheckbox');
    redrawPolygonAndCalculate(lockCheck && lockCheck.checked);
  });

  marker.on('contextmenu', () => {
    removePlotVertexAt(marker.vertexIndex);
  });

  vertexMarkers.push(marker);
}

function clearPolygonMapOnly() {
  if (!mapInstance) return;
  vertexMarkers.forEach(m => mapInstance.removeLayer(m));
  vertexMarkers = [];
  if (polygonLayer) {
    mapInstance.removeLayer(polygonLayer);
    polygonLayer = null;
  }
  if (polylineLayer) {
    mapInstance.removeLayer(polylineLayer);
    polylineLayer = null;
  }
  plotPoints = [];
}

function clearMapPolygon() {
  clearPolygonMapOnly();
  updateAreaDisplayUI(0, 0, 0, 0, 0);
  setMapInteractionMode('MEASURE_PLOT');

  activePlotId = null;
  const nameInput = document.getElementById('gisPlotName');
  const btnSave = document.getElementById('btnSavePlot');
  if (nameInput) nameInput.value = 'แปลงนาใหม่ (สมาชิก ม.9)';
  if (btnSave) btnSave.innerText = 'บันทึกแปลงนา';

  const user = typeof currentUser !== 'undefined' ? currentUser : null;
  const defaultColor = getOwnerDefaultColor(user ? (user.memberCode || user.fullName) : null);
  const colorInput = document.getElementById('gisPlotColor');
  const hexLabel = document.getElementById('gisPlotColorHexLabel');
  if (colorInput) colorInput.value = defaultColor;
  if (hexLabel) hexLabel.innerText = defaultColor;
  updateActiveSwatchHighlight(defaultColor);

  renderPlotsListUI();
  showToast("ล้างจุดหมุดแปลงแล้ว คลิกบนแผนที่ 3 จุดขึ้นไปเพื่อวัดแปลงใหม่");
}

function redrawPolygonAndCalculate(preserveSavedMetrics = false) {
  if (!mapInstance) return;
  if (polygonLayer) {
    mapInstance.removeLayer(polygonLayer);
    polygonLayer = null;
  }
  if (polylineLayer) {
    mapInstance.removeLayer(polylineLayer);
    polylineLayer = null;
  }

  const numPts = plotPoints.length;
  if (numPts === 2) {
    polylineLayer = L.polyline(plotPoints, { color: '#38bdf8', weight: 3, dashArray: '6, 6' }).addTo(mapInstance);
    updateAreaDisplayUI(0, 0, 0, 0, 0);
    return;
  }

  if (numPts >= 3) {
    const activePlot = userPlots.find(p => p.id === activePlotId);
    const colorInput = document.getElementById('gisPlotColor');
    const chosenColor = colorInput ? colorInput.value : null;
    const plotColor = (activePlot && activePlot.color) || chosenColor || '#059669';
    const strokeColor = (activePlot && activePlot.strokeColor) || plotColor || '#047857';
    const fillOpacity = (activePlot && activePlot.fillOpacity !== undefined) ? activePlot.fillOpacity : 0.35;

    polygonLayer = L.polygon(plotPoints, {
      color: strokeColor,
      weight: 4,
      fillColor: plotColor,
      fillOpacity: fillOpacity
    }).addTo(mapInstance);

    if (preserveSavedMetrics && activePlot) {
      const savedSqm = activePlot.areaSqm || ((activePlot.rai || 0) * 1600 + (activePlot.ngan || 0) * 400 + (activePlot.wah || 0) * 4);
      updateAreaDisplayUI(savedSqm, activePlot.decimalRai || (savedSqm / 1600), activePlot.rai || 0, activePlot.ngan || 0, activePlot.wah || 0);
      return;
    }

    const areaSqm = computeGeodesicPolygonArea(plotPoints);
    const decimalRai = areaSqm / 1600;
    const rai = Math.floor(decimalRai);
    const remAfterRai = areaSqm - (rai * 1600);
    const ngan = Math.floor(remAfterRai / 400);
    const remAfterNgan = remAfterRai - (ngan * 400);
    const wah = Math.round(remAfterNgan / 4);

    const manualRai = document.getElementById('gisManualRaiInput');
    const manualNgan = document.getElementById('gisManualNganInput');
    const manualWah = document.getElementById('gisManualWahInput');
    if (manualRai) manualRai.value = rai;
    if (manualNgan) manualNgan.value = ngan;
    if (manualWah) manualWah.value = wah;

    updateAreaDisplayUI(areaSqm, decimalRai, rai, ngan, wah);
  }
}

function computeGeodesicPolygonArea(latLngs) {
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

function updateAreaDisplayUI(sqm, decimalRai, rai, ngan, wah) {
  const raiTextEl = document.getElementById('gisResultRaiText');
  const sqmTextEl = document.getElementById('gisResultSqmText');
  if (raiTextEl) raiTextEl.innerText = `${rai} ไร่ ${ngan} งาน ${wah} ตร.วา`;
  if (sqmTextEl) sqmTextEl.innerText = `${Math.round(sqm).toLocaleString()} ตร.ม. (${decimalRai.toFixed(2)} ไร่)`;
}

function saveMeasuredPlot() {
  const targetPlot = activePlotId ? userPlots.find(p => p.id === activePlotId) : null;
  const canEdit = activePlotId
    ? (typeof canEditPlotSize === 'function' ? canEditPlotSize(targetPlot) : true)
    : true;
  if (!canEdit) {
    if (typeof alert === 'function') {
      alert("⛔ จำกัดสิทธิ์การใช้งาน:\nเฉพาะแอดมิน หัวหน้า(ประธาน) รองประธาน สมาชิกกลุ่ม หรือเจ้าของแปลงนาตัวเองเท่านั้นที่สามารถแก้ไขขนาดแปลงนาได้");
    }
    if (typeof showToast === 'function') {
      showToast("⛔ ไม่สามารถแก้ไขขนาดแปลงนาของผู้อื่นได้");
    }
    return false;
  }

  if (plotPoints.length < 3) {
    alert("กรุณาคลิกปักหมุดบนแผนที่อย่างน้อย 3 จุด เพื่อคำนวณขนาดไร่นาก่อนบันทึก");
    return;
  }

  const name = document.getElementById('gisPlotName').value.trim() || `แปลงนาบ้านทุ่งล้อม ม.9`;
  const variety = document.getElementById('gisRiceVariety').value;
  const lockCheck = document.getElementById('gisLockPolygonFrameCheckbox');
  const sizeNoteInput = document.getElementById('gisManualSizeNoteInput');
  const keepFrameUnchanged = !!(lockCheck && lockCheck.checked);
  const manualSizeNote = sizeNoteInput ? sizeNoteInput.value.trim() : '';

  let areaSqm = computeGeodesicPolygonArea(plotPoints);
  let decimalRai = parseFloat((areaSqm / 1600).toFixed(2));
  let rai = Math.floor(decimalRai);
  let remAfterRai = areaSqm - (rai * 1600);
  let ngan = Math.floor(remAfterRai / 400);
  let wah = Math.round((remAfterRai - (ngan * 400)) / 4);

  if (keepFrameUnchanged) {
    const manualRaiEl = document.getElementById('gisManualRaiInput');
    const manualNganEl = document.getElementById('gisManualNganInput');
    const manualWahEl = document.getElementById('gisManualWahInput');
    rai = Math.max(0, parseInt(manualRaiEl ? manualRaiEl.value : rai, 10) || 0);
    ngan = Math.max(0, Math.min(3, parseInt(manualNganEl ? manualNganEl.value : ngan, 10) || 0));
    wah = Math.max(0, Math.min(99, parseInt(manualWahEl ? manualWahEl.value : wah, 10) || 0));
    areaSqm = (rai * 1600) + (ngan * 400) + (wah * 4);
    decimalRai = parseFloat((areaSqm / 1600).toFixed(2));
  }

  const colorInput = document.getElementById('gisPlotColor');
  const chosenColor = colorInput ? colorInput.value : null;
  const user = typeof currentUser !== 'undefined' ? currentUser : null;
  const getRole = typeof getRoleDisplayName === 'function' ? getRoleDisplayName : (r => (user && user.roleLabel) || 'สมาชิกกลุ่ม');
  const ownerFallbackColor = getOwnerDefaultColor(user ? (user.memberCode || user.fullName) : null);
  const plotColor = chosenColor || ownerFallbackColor || '#059669';

  const btnSave = document.getElementById('btnSavePlot');
  const isEditing = btnSave && btnSave.innerText.includes('แก้ไข');
  const existingPlot = (isEditing && activePlotId) ? userPlots.find(p => p.id === activePlotId) : null;
  if (existingPlot) {
    existingPlot.name = name;
    existingPlot.riceVariety = variety;
    existingPlot.points = plotPoints.map(pt => [...pt]);
    existingPlot.areaSqm = Math.round(areaSqm);
    existingPlot.decimalRai = decimalRai;
    existingPlot.rai = rai;
    existingPlot.ngan = ngan;
    existingPlot.wah = wah;
    existingPlot.color = plotColor;
    existingPlot.strokeColor = plotColor;
    existingPlot.fillOpacity = (existingPlot.fillOpacity !== undefined) ? existingPlot.fillOpacity : 0.35;
    existingPlot.lockFrameOnManualSize = keepFrameUnchanged;
    existingPlot.manualSizeNote = manualSizeNote;

    syncOwnerTotalRaiToRoster(existingPlot.memberId, existingPlot.ownerName);
    saveAllState();
    renderAllPlotsOnMap();
    renderPlotsListUI();
    updateViewToggleBadges();
    showToast(`อัปเดตข้อมูลแปลง "${name}" และสีประจำแปลงเรียบร้อย!`);
    return;
  }

  const newPlot = {
    id: "plot-" + Date.now(),
    memberId: (user && user.memberCode) ? user.memberCode : "M-02",
    userId: (user && user.id) ? user.id : "usr-president",
    ownerName: user ? user.fullName : "สมาชิกกลุ่มบ้านทุ่งล้อม ม.9",
    ownerRole: user ? getRole(user.role) : "สมาชิกกลุ่ม",
    name,
    color: plotColor,
    strokeColor: plotColor,
    fillOpacity: 0.35,
    riceVariety: variety,
    startDate: new Date().toISOString().split('T')[0],
    terrain: "FLAT",
    points: plotPoints.map(pt => [...pt]),
    areaSqm: Math.round(areaSqm),
    decimalRai,
    rai,
    ngan,
    wah,
    lockFrameOnManualSize: keepFrameUnchanged,
    manualSizeNote,
    historyVisibility: "PUBLIC_ALL"
  };

  userPlots.push(newPlot);
  activePlotId = newPlot.id;
  syncOwnerTotalRaiToRoster(newPlot.memberId, newPlot.ownerName);
  saveAllState();
  localStorage.setItem('thunglom_active_plot_v2', activePlotId);
  renderAllPlotsOnMap();
  renderPlotsListUI();
  updateViewToggleBadges();
  showToast(`บันทึกแปลง "${name}" (${rai} ไร่ ${ngan} งาน) เรียบร้อย!`);
}

function locateRealUserGPS() {
  if (!navigator.geolocation) {
    showToast("เบราว์เซอร์ไม่รองรับการดึงพิกัด GPS");
    return;
  }
  showToast("กำลังค้นหาพิกัดดาวเทียมปัจจุบัน...");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      if (mapInstance) {
        mapInstance.setView([lat, lng], 16);
        setNewPinCoordinates(lat, lng);
      }
      showToast(`พบพิกัดปัจจุบันของคุณแล้ว (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    },
    () => {
      if (mapInstance) mapInstance.setView([18.2365, 100.1902], 15);
      showToast("แสดงพิกัดศูนย์กลางกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9");
    }
  );
}

// Expose GIS functions globally for UI handlers and test runner sandbox
if (typeof window !== 'undefined') {
  window.setPlotViewFilter = setPlotViewFilter;
  window.setMapViewMode = setPlotViewFilter;
  window.renderAllPlotsOnMap = renderAllPlotsOnMap;
  window.startEditingPlot = startEditingPlot;
  window.selectPlotForDetail = selectPlotForDetail;
  window.isPlotOwnedByCurrentUser = isPlotOwnedByCurrentUser;
  window.computePolygonCentroid = computePolygonCentroid;
  window.createPlotTooltipHtml = createPlotTooltipHtml;
  window.createPlotPopupHtml = createPlotPopupHtml;
  window.updateViewToggleBadges = updateViewToggleBadges;
  window.undoPlotVertexAction = undoPlotVertexAction;
  window.redoPlotVertexAction = redoPlotVertexAction;
  window.removeLastPlotVertex = removeLastPlotVertex;
  window.removePlotVertexAt = removePlotVertexAt;
  window.nudgeActivePlotPolygon = nudgeActivePlotPolygon;
  window.startNewUserPlotCreation = startNewUserPlotCreation;
  window.applyManualPlotSizeEdit = applyManualPlotSizeEdit;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    initGisMap,
    setPlotViewFilter,
    setMapViewMode,
    renderAllPlotsOnMap,
    computePolygonCentroid,
    createPlotTooltipHtml,
    createPlotPopupHtml,
    isPlotOwnedByCurrentUser,
    startEditingPlot,
    selectPlotForDetail,
    updateViewToggleBadges,
    undoPlotVertexAction,
    redoPlotVertexAction,
    removeLastPlotVertex,
    removePlotVertexAt,
    nudgeActivePlotPolygon,
    startNewUserPlotCreation,
    applyManualPlotSizeEdit
  };
}
