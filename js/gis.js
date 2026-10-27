/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   GIS Map, Google Satellite Layers & Farm Polygon Measurement Engine
   ========================================================================== */

let gisMap = null;
let gisPolygonLayer = null;
let customGisPoints = [];
let gisPolygon = null;
let gisMarkers = [];
let currentBaseLayer = null;
let userLocationMarker = null;

// Tile Layers Definitions
const mapLayers = {
  google_hybrid: L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
    attribution: 'Google Maps Satellite Hybrid',
    maxZoom: 20
  }),
  google_sat: L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
    attribution: 'Google Maps Satellite',
    maxZoom: 20
  }),
  google_road: L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
    attribution: 'Google Maps Roadmap',
    maxZoom: 20
  }),
  esri_sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Esri World Imagery',
    maxZoom: 19
  }),
  osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: 'OpenStreetMap Contributors',
    maxZoom: 19
  })
};

function switchMapBaseLayer(layerKey) {
  if (!gisMap) return;
  if (currentBaseLayer) {
    gisMap.removeLayer(currentBaseLayer);
  }
  const newLayer = mapLayers[layerKey] || mapLayers.google_hybrid;
  newLayer.addTo(gisMap);
  currentBaseLayer = newLayer;

  const names = {
    google_hybrid: "Google Maps ภาพดาวเทียมความละเอียดสูง (Satellite Hybrid)",
    google_sat: "Google Maps ดาวเทียมแบบไม่มีถนน (Satellite Only)",
    google_road: "Google Maps แผนที่ถนนมาตรฐาน (Roadmap)",
    esri_sat: "Esri World Imagery ภาพถ่ายดาวเทียมสำรอง",
    osm: "OpenStreetMap (แผนที่ทางภูมิศาสตร์)"
  };
  showToast(`สลับแผนที่เป็น: ${names[layerKey] || layerKey}`);
}

function initGisMap() {
  const mapElement = document.getElementById('gisMap');
  if (!mapElement) return;

  if (gisMap) {
    setTimeout(() => gisMap.invalidateSize(), 200);
    return;
  }

  // Center on Huai Ma, Mueang Phrae
  gisMap = L.map('gisMap', {
    center: [18.2360, 100.1895],
    zoom: 16,
    zoomControl: true
  });

  currentBaseLayer = mapLayers.google_hybrid.addTo(gisMap);
  gisPolygonLayer = L.layerGroup().addTo(gisMap);

  // Map Click Listener to Add Points
  gisMap.on('click', function(e) {
    customGisPoints.push([e.latlng.lat, e.latlng.lng]);
    redrawGisPolygon();

    const gpsEl = document.getElementById('liveGpsCoordsText');
    if (gpsEl) gpsEl.innerText = `${e.latlng.lat.toFixed(6)}°N, ${e.latlng.lng.toFixed(6)}°E`;
  });

  renderPlotsList();

  // Load active plot or default plot
  if (activePlotId && userPlots.find(p => p.id === activePlotId)) {
    selectFarmPlot(activePlotId, false);
  } else if (userPlots.length > 0) {
    selectFarmPlot(userPlots[0].id, false);
  }
}

function redrawGisPolygon() {
  if (!gisPolygonLayer) return;
  gisPolygonLayer.clearLayers();
  gisMarkers = [];

  // Create Draggable Marker for each point
  customGisPoints.forEach((p, idx) => {
    const markerIcon = L.divIcon({
      className: 'gis-pin-marker',
      html: `
        <div style="cursor: grab;" class="w-7 h-7 rounded-full bg-emerald-600 border-2 border-white shadow-xl flex items-center justify-center text-white font-bold text-xs ring-4 ring-emerald-500/40 hover:scale-125 transition duration-150 select-none">
          ${idx + 1}
        </div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });

    const marker = L.marker(p, {
      icon: markerIcon,
      draggable: true
    }).addTo(gisPolygonLayer);

    marker.bindTooltip(`จุดที่ ${idx + 1} (คลิกลากเพื่อย้าย)`, { direction: 'top', offset: [0, -10] });

    marker.on('drag', function(e) {
      customGisPoints[idx] = [e.latlng.lat, e.latlng.lng];
      if (gisPolygon && customGisPoints.length >= 3) {
        gisPolygon.setLatLngs(customGisPoints);
      }
      calculateLiveArea();
    });

    marker.on('dragend', function(e) {
      customGisPoints[idx] = [e.latlng.lat, e.latlng.lng];
      redrawGisPolygon();
      showToast(`ปรับตำแหน่งจุดที่ ${idx + 1} เรียบร้อยแล้ว`);
    });

    gisMarkers.push(marker);
  });

  // Draw Polygon (>= 3 points) or Polyline (2 points)
  if (customGisPoints.length >= 3) {
    gisPolygon = L.polygon(customGisPoints, {
      color: '#22c55e',
      fillColor: '#16a34a',
      fillOpacity: 0.35,
      weight: 2.5
    }).addTo(gisPolygonLayer);

    calculateLiveArea();
  } else if (customGisPoints.length === 2) {
    gisPolygon = L.polyline(customGisPoints, {
      color: '#0284c7',
      weight: 3,
      dashArray: '6, 6'
    }).addTo(gisPolygonLayer);

    const p1 = L.latLng(customGisPoints[0]);
    const p2 = L.latLng(customGisPoints[1]);
    const dist = p1.distanceTo(p2);

    const rEl = document.getElementById('liveRai');
    const nEl = document.getElementById('liveNgan');
    const wEl = document.getElementById('liveWah');
    const sqEl = document.getElementById('liveSqm');
    const decEl = document.getElementById('liveDecimalRai');
    const perimEl = document.getElementById('livePerimeter');

    if (rEl) rEl.innerText = "0";
    if (nEl) nEl.innerText = "0";
    if (wEl) wEl.innerText = "0";
    if (sqEl) sqEl.innerText = "0 ตร.ม.";
    if (decEl) decEl.innerText = "0.00 ไร่";
    if (perimEl) perimEl.innerText = `${Math.round(dist).toLocaleString()} เมตร (แนวเส้นตรง / คันนา)`;
  } else {
    gisPolygon = null;
    const rEl = document.getElementById('liveRai');
    const nEl = document.getElementById('liveNgan');
    const wEl = document.getElementById('liveWah');
    const sqEl = document.getElementById('liveSqm');
    const decEl = document.getElementById('liveDecimalRai');
    const perimEl = document.getElementById('livePerimeter');

    if (rEl) rEl.innerText = "0";
    if (nEl) nEl.innerText = "0";
    if (wEl) wEl.innerText = "0";
    if (sqEl) sqEl.innerText = "0 ตร.ม.";
    if (decEl) decEl.innerText = "0.00 ไร่";
    if (perimEl) perimEl.innerText = "0 เมตร";
  }

  const counterEl = document.getElementById('gisPointCounter');
  if (counterEl) {
    counterEl.innerText = `ปักหมุดแล้ว ${customGisPoints.length} จุด (คลิกลากหมุดได้)`;
  }
}

function undoLastPoint() {
  if (customGisPoints.length > 0) {
    customGisPoints.pop();
    redrawGisPolygon();
    showToast("ย้อนกลับจุดหมุดล่าสุดแล้ว");
  }
}

function clearGisPoints() {
  if (customGisPoints.length === 0) return;
  if (confirm("คุณต้องการล้างหมุดทั้งหมดบนแผนที่ใช่หรือไม่?")) {
    customGisPoints = [];
    redrawGisPolygon();
    showToast("ล้างหมุดแปลงนาทั้งหมดเรียบร้อย");
  }
}

// Geodesic Spherical Shoelace Formula (WGS84) for Real Polygon Area
function calculateLiveArea() {
  if (customGisPoints.length < 3) return;

  const points = customGisPoints;
  const numPoints = points.length;
  let totalAreaSqm = 0;
  const radius = 6378137; // Earth radius in meters

  if (numPoints > 2) {
    for (let i = 0; i < numPoints; i++) {
      const p1 = points[i];
      const p2 = points[(i + 1) % numPoints];

      const lat1Rad = p1[0] * Math.PI / 180;
      const lat2Rad = p2[0] * Math.PI / 180;
      const dLngRad = (p2[1] - p1[1]) * Math.PI / 180;

      totalAreaSqm += dLngRad * (2 + Math.sin(lat1Rad) + Math.sin(lat2Rad));
    }
    totalAreaSqm = Math.abs(totalAreaSqm * radius * radius / 4.0);
  }

  // Perimeter calculation
  let totalPerimeterMeters = 0;
  for (let i = 0; i < numPoints; i++) {
    const p1 = L.latLng(points[i]);
    const p2 = L.latLng(points[(i + 1) % numPoints]);
    totalPerimeterMeters += p1.distanceTo(p2);
  }

  // Convert Sqm to Thai Standard Units (1 ไร่ = 1,600 ตร.ม., 1 งาน = 400 ตร.ม., 1 วา = 4 ตร.ม.)
  const totalWah = totalAreaSqm / 4.0;
  const decimalRai = totalAreaSqm / 1600.0;
  const rai = Math.floor(decimalRai);
  const remainingWahAfterRai = totalWah - (rai * 400);
  const ngan = Math.floor(remainingWahAfterRai / 100);
  const wah = Math.round((remainingWahAfterRai - (ngan * 100)) * 10) / 10;

  const rEl = document.getElementById('liveRai');
  const nEl = document.getElementById('liveNgan');
  const wEl = document.getElementById('liveWah');
  const sqEl = document.getElementById('liveSqm');
  const decEl = document.getElementById('liveDecimalRai');
  const perimEl = document.getElementById('livePerimeter');

  if (rEl) rEl.innerText = rai.toLocaleString();
  if (nEl) nEl.innerText = ngan.toString();
  if (wEl) wEl.innerText = wah.toString();
  if (sqEl) sqEl.innerText = `${Math.round(totalAreaSqm).toLocaleString()} ตร.ม.`;
  if (decEl) decEl.innerText = `${decimalRai.toFixed(2)} ไร่`;
  if (perimEl) perimEl.innerText = `${Math.round(totalPerimeterMeters).toLocaleString()} เมตร`;
}

// Multi-Plot Farm Management
function renderPlotsList() {
  const select = document.getElementById('userFarmPlotSelect');
  const container = document.getElementById('savedPlotsListContainer');
  if (!select) return;

  let selectHtml = '';
  if (!activePlotId) {
    selectHtml += `<option value="" selected disabled>➕ กำลังสร้างแปลงใหม่ (ยังไม่ได้บันทึก)...</option>`;
  }
  selectHtml += userPlots.map(p => `
    <option value="${p.id}" ${p.id === activePlotId ? 'selected' : ''}>
      ${p.name} (${p.decimalRai} ไร่ • ${p.riceVariety})
    </option>
  `).join('');
  select.innerHTML = selectHtml;

  if (container) {
    if (userPlots.length === 0) {
      container.innerHTML = '<p class="text-[11px] text-slate-400 p-2 text-center">ยังไม่มีแปลงนาที่บันทึก</p>';
    } else {
      container.innerHTML = userPlots.map(p => `
        <div onclick="selectFarmPlot('${p.id}')" class="p-2.5 rounded-xl border ${p.id === activePlotId ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-400' : 'border-slate-200 bg-white hover:bg-slate-50'} cursor-pointer transition flex items-center justify-between text-xs shadow-2xs">
          <div class="flex-1 min-w-0 pr-2">
            <div class="flex items-center space-x-1.5">
              <span class="font-bold text-slate-900 truncate">${p.name}</span>
              ${p.id === activePlotId ? '<span class="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-700 text-white">แปลงปัจจุบัน</span>' : ''}
            </div>
            <p class="text-[11px] text-slate-500 mt-0.5">${p.decimalRai} ไร่ (${p.rai} ไร่ ${p.ngan} งาน) • ${p.riceVariety}</p>
          </div>
          <button onclick="event.stopPropagation(); deleteFarmPlot('${p.id}')" title="ลบแปลงนี้" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      `).join('');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }
  }
}

function selectFarmPlot(plotId, showNotification = true) {
  if (!plotId) return;
  const plot = userPlots.find(p => p.id === plotId);
  if (!plot) return;

  activePlotId = plot.id;
  localStorage.setItem('smart_rice_active_plot_id', activePlotId);

  // Update input fields
  const nameInput = document.getElementById('farmNameInput');
  const riceSelect = document.getElementById('farmRiceSelect');
  const dateInput = document.getElementById('farmStartDateInput');
  const terrainSelect = document.getElementById('farmTerrainSelect');

  if (nameInput) nameInput.value = plot.name;
  if (riceSelect) riceSelect.value = plot.riceVariety;
  if (dateInput && plot.startDate) dateInput.value = plot.startDate;
  if (terrainSelect && plot.terrain) terrainSelect.value = plot.terrain;

  // Load points onto map
  customGisPoints = JSON.parse(JSON.stringify(plot.points));
  redrawGisPolygon();

  // Fly to center
  const center = getPlotCenter();
  if (gisMap) {
    gisMap.flyTo([center.lat, center.lng], 16, { duration: 1.2 });
    const gpsEl = document.getElementById('liveGpsCoordsText');
    if (gpsEl) gpsEl.innerText = `${center.lat.toFixed(6)}°N, ${center.lng.toFixed(6)}°E`;
  }

  // Fetch weather for this plot if weather module exists
  if (typeof fetchLiveWeather === 'function') {
    fetchLiveWeather(center.lat, center.lng, plot.name);
  }

  renderPlotsList();
  if (showNotification) {
    showToast(`เลือก ${plot.name} (${plot.decimalRai} ไร่) เรียบร้อย`);
  }
}

function createNewPlot() {
  activePlotId = null;
  customGisPoints = [];
  redrawGisPolygon();

  const nextNum = userPlots.length + 1;
  const nameInput = document.getElementById('farmNameInput');
  if (nameInput) nameInput.value = `แปลงนาใหม่ ${nextNum}`;

  const rEl = document.getElementById('liveRai');
  const nEl = document.getElementById('liveNgan');
  const wEl = document.getElementById('liveWah');
  const sqEl = document.getElementById('liveSqm');
  const decEl = document.getElementById('liveDecimalRai');
  const perimEl = document.getElementById('livePerimeter');

  if (rEl) rEl.innerText = "0";
  if (nEl) nEl.innerText = "0";
  if (wEl) wEl.innerText = "0";
  if (sqEl) sqEl.innerText = "0 ตร.ม.";
  if (decEl) decEl.innerText = "0.00 ไร่";
  if (perimEl) perimEl.innerText = "0 เมตร";

  renderPlotsList();
  showToast("เริ่มคลิกบนแผนที่ดาวเทียมเพื่อปักหมุดคันนาของแปลงใหม่ได้เลย", "warn");
}

function saveCurrentFarmToStorage() {
  if (customGisPoints.length < 3) {
    alert("กรุณาปักหมุดบนแผนที่อย่างน้อย 3 จุด เพื่อวาดแปลงนา");
    return;
  }

  const nameInput = document.getElementById('farmNameInput');
  const name = nameInput ? nameInput.value.trim() : "แปลงนาของฉัน";
  const rice = document.getElementById('farmRiceSelect').value;
  const startDate = document.getElementById('farmStartDateInput')?.value || "2026-10-05";
  const terrain = document.getElementById('farmTerrainSelect').value;
  const decimalRai = parseFloat(document.getElementById('liveDecimalRai').innerText) || 0;
  const rai = parseInt(document.getElementById('liveRai').innerText) || 0;
  const ngan = parseInt(document.getElementById('liveNgan').innerText) || 0;
  const wah = parseFloat(document.getElementById('liveWah').innerText) || 0;
  const sqmStr = document.getElementById('liveSqm').innerText.replace(/[^0-9]/g, '');
  const areaSqm = parseInt(sqmStr) || 0;

  if (activePlotId) {
    const idx = userPlots.findIndex(p => p.id === activePlotId);
    if (idx !== -1) {
      userPlots[idx] = {
        ...userPlots[idx],
        name,
        riceVariety: rice,
        startDate,
        terrain,
        decimalRai,
        rai,
        ngan,
        wah,
        areaSqm,
        points: JSON.parse(JSON.stringify(customGisPoints))
      };
    }
  } else {
    const newPlot = {
      id: "plot-" + Date.now(),
      name,
      riceVariety: rice,
      startDate,
      terrain,
      decimalRai,
      rai,
      ngan,
      wah,
      areaSqm,
      points: JSON.parse(JSON.stringify(customGisPoints))
    };
    userPlots.push(newPlot);
    activePlotId = newPlot.id;
    localStorage.setItem('smart_rice_active_plot_id', activePlotId);
  }

  localStorage.setItem('smart_rice_plots', JSON.stringify(userPlots));
  renderPlotsList();
  showToast(`บันทึกแปลง "${name}" (${decimalRai} ไร่) เรียบร้อย!`);
}

function deleteActiveFarmPlot() {
  if (!activePlotId) {
    alert("ยังไม่มีแปลงนาที่เลือก");
    return;
  }
  deleteFarmPlot(activePlotId);
}

function deleteFarmPlot(plotId) {
  const plot = userPlots.find(p => p.id === plotId);
  if (!plot) return;

  if (!confirm(`คุณต้องการลบแปลงนา "${plot.name}" ใช่หรือไม่?`)) return;

  userPlots = userPlots.filter(p => p.id !== plotId);
  localStorage.setItem('smart_rice_plots', JSON.stringify(userPlots));

  if (userPlots.length > 0) {
    selectFarmPlot(userPlots[0].id);
  } else {
    createNewPlot();
  }

  showToast(`ลบแปลงนา "${plot.name}" แล้ว`);
}

// 1-Click Sync to Lifecycle Engine (Page Navigation)
function syncFarmToLifecycleEngine() {
  const raiText = document.getElementById('liveDecimalRai').innerText;
  const raiVal = parseFloat(raiText);
  if (!raiVal || raiVal <= 0) {
    alert("กรุณาปักหมุดแปลงนาให้ได้พื้นที่มากกว่า 0 ไร่ก่อนส่งไปคำนวณ");
    return;
  }

  if (activePlotId) {
    localStorage.setItem('smart_rice_active_plot_id', activePlotId);
  }

  window.location.href = 'smart-engine.html';
}

function getPlotCenter() {
  if (customGisPoints.length === 0) return { lat: 18.2360, lng: 100.1895 };
  let sumLat = 0;
  let sumLng = 0;
  customGisPoints.forEach(p => {
    sumLat += p[0];
    sumLng += p[1];
  });
  return {
    lat: sumLat / customGisPoints.length,
    lng: sumLng / customGisPoints.length
  };
}

// Real User GPS Beacon
function locateRealUserGPS() {
  if (!navigator.geolocation) {
    alert("อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับระบบตรวจจับพิกัด GPS");
    return;
  }

  showToast("กำลังจับสัญญาณดาวเทียม GPS...", "warn");

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const acc = Math.round(pos.coords.accuracy);

      if (gisMap) {
        gisMap.flyTo([lat, lng], 17, { duration: 1.5 });

        if (userLocationMarker) gisMap.removeLayer(userLocationMarker);

        const gpsRadarIcon = L.divIcon({
          className: 'user-gps-pulse',
          html: `
            <div class="relative flex items-center justify-center w-8 h-8">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
              <span class="relative inline-flex rounded-full h-4 w-4 bg-sky-600 border-2 border-white shadow-lg"></span>
            </div>
          `,
          iconSize: [32, 32],
          iconAnchor: [16, 16]
        });

        userLocationMarker = L.marker([lat, lng], { icon: gpsRadarIcon })
          .addTo(gisMap)
          .bindPopup(`<b>ตำแหน่งของคุณ (GPS)</b><br>พิกัด: ${lat.toFixed(6)}, ${lng.toFixed(6)}<br>ความแม่นยำ: ±${acc} เมตร`)
          .openPopup();

        const gpsEl = document.getElementById('liveGpsCoordsText');
        if (gpsEl) gpsEl.innerText = `${lat.toFixed(6)}°N, ${lng.toFixed(6)}°E (±${acc}m)`;
      }

      showToast(`จับพิกัด GPS แม่นยำ ±${acc} เมตร สำเร็จ!`);
    },
    (err) => {
      console.warn("Geolocation warning:", err.message);
      showToast("ระบบจำลองพิกัดแปลงนาศูนย์ข้าวชุมชนห้วยม้า จ.แพร่ (18.2360°N, 100.1895°E)");
      if (gisMap) gisMap.flyTo([18.2360, 100.1895], 16);
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
  );
}

// Open Coordinates in Native Google Maps App
function openInNativeGoogleMaps() {
  const center = getPlotCenter();
  const url = `https://www.google.com/maps/search/?api=1&query=${center.lat},${center.lng}`;
  window.open(url, '_blank');
}

// Nominatim Address Search
async function searchLocationByAddress() {
  const input = document.getElementById('gisSearchInput');
  const query = input ? input.value.trim() : "";
  if (!query) {
    alert("กรุณากรอกชื่อตำบล อำเภอ หรือสถานที่ที่ต้องการค้นหา");
    return;
  }

  showToast(`กำลังค้นหา "${query}" ผ่านฐานข้อมูลดาวเทียม...`);

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query + " ประเทศไทย")}`);
    const results = await res.json();

    if (results && results.length > 0) {
      const best = results[0];
      const lat = parseFloat(best.lat);
      const lon = parseFloat(best.lon);

      if (gisMap) {
        gisMap.flyTo([lat, lon], 15, { duration: 1.5 });
      }

      showToast(`พบสถานที่: ${best.display_name.substring(0, 45)}...`);
    } else {
      showToast("ไม่พบพิกัดของสถานที่ดังกล่าว กรุณาลองระบุชื่อตำบลหรืออำเภอ", "warn");
    }
  } catch (err) {
    console.error("Geocoding error:", err);
    showToast("เกิดข้อผิดพลาดในการเชื่อมต่อระบบค้นหา", "warn");
  }
}
