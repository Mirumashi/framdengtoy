# GIS and Map Architecture Investigation Report
**Subagent:** teamwork_explorer_survey_1  
**Target:** Smart Rice Thailand — Moo 9 Ban Thung Lom Rice Seed Community System  
**Working Directory:** `d:\งานred\ออกเเบบงาน`  
**Report Date:** 2026-10-29  

---

## 1. Observation

### 1.1 Codebase File Layout & Roles
- **`gis.html` (Lines 1-13)**:
  Acts strictly as a redirect shim:
  ```html
  <meta http-equiv="refresh" content="0; url=index.html">
  <script>window.location.href = "index.html";</script>
  ```
  All GIS, satellite map, and land measurement features reside in `index.html`.

- **`index.html` (Lines 8-10, 143-340)**:
  - Loads **Leaflet 1.9.4** via CDN:
    - CSS: `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />` (Line 9)
    - JS: `<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>` (Line 10)
    - Icons: `<script src="https://unpkg.com/lucide@latest"></script>` (Line 11)
  - Map Container:
    - `<div id="leafletMap" class="border border-stone-200 shadow-inner"></div>` (Line 174)
  - Map Interaction Mode controls (Lines 151-158):
    - `#btnModePinService`: `setMapInteractionMode('PIN_SERVICE')`
    - `#btnModeMeasurePlot`: `setMapInteractionMode('MEASURE_PLOT')`
  - Tile switcher buttons (Lines 160-165):
    - Hybrid (`switchMapLayer('hybrid')`), Satellite (`switchMapLayer('satellite')`), Street (`switchMapLayer('street')`), and GPS (`locateRealUserGPS()`).
  - Right sidebar panels (Lines 192-321):
    - Panel A: `#panelAddPinForm` (Lines 196-268) — Add mill/service pin
    - Panel B: `#panelMeasurePlotForm` (Lines 271-309) — Farm plot measurement
    - Plot List: `#plotsListContainer` (Line 317) — List of saved farm plots
  - Pin Directory & Spotlight:
    - `#selectedPinSpotlight` (Line 188)
    - `#pinDirectoryGrid` (Line 339)

- **`css/styles.css` (Lines 81-123)**:
  - `#leafletMap`: `height: 540px; width: 100%; border-radius: 0.875rem; z-index: 10;`
  - `.vertex-marker`: Draggable measurement vertex styling (`background: #f59e0b; border: 2.5px solid #ffffff; border-radius: 50%; width/height: 24px; font-size: 11px;`)
  - `.service-pin-marker`: Service pin icon marker styling (`border-radius: 9999px; border: 2.5px solid #ffffff;`)

- **`js/data.js` (Lines 328-413, 663-771)**:
  - `defaultPlots`: 4 initial plots:
    - `plot-01`: President Anuk (`memberId: "M-02"`, `ownerName: "นายอานุก (ประธานกลุ่ม)"`, 18.5 rai, RD43)
    - `plot-02`: VP Watchara (`memberId: "M-03"`, `ownerName: "นายวัชรา เดชอุปการ (รองประธาน)"`, 16.0 rai, KDML105)
    - `plot-03`: Member Somsak (`memberId: "M-04"`, `ownerName: "นายสมศักดิ์ รักษ์ทุ่งล้อม (สมาชิก 1/5)"`, 15.0 rai, RD43)
    - `plot-04`: Farmer Khampan (`memberId: "F-01"`, `ownerName: "นายคำพัน บุญเรือง (เกษตรกร 1/20)"`, 9.0 rai, RD43)
  - `defaultPlots` has **NO** `color`, `strokeColor`, or `fillOpacity` properties.
  - `defaultCommunityRoster` (Lines 160-322): Contains 28 registered members (`M-01` to `M-08`, `F-01` to `F-20`).
  - LocalStorage key: `'thunglom_plots_v2'`.

- **`js/auth.js` (Lines 7-37)**:
  - Session stored under `'thunglom_current_user_v2'`.
  - Current default user on load: `registeredUsers[1]` (President Anuk, `usr-president`, `memberCode: "TL-PRE-01"`).
  - Role switcher `switchUserRoleQuick(roleKey)` exists to easily switch between Admin, President, VP, Member, Farmer.

- **`js/gis.js` (Lines 7-25, 40-91, 428-632)**:
  - Map initialization:
    - `center: [18.2365, 100.1902]`, `zoom: 15`.
    - Tile layers: Google Hybrid (`https://mt1.google.com/vt/lyrs=y...`), Google Satellite (`https://mt1.google.com/vt/lyrs=s...`), OpenStreetMap (`https://{s}.tile.openstreetmap.org/...`).
  - Plot rendering mechanism:
    - **Current Limitation**: Only **ONE** single plot polygon is rendered at a time via `loadPlotOntoMap(plotId)`.
    - `polygonLayer` is created in `redrawPolygonAndCalculate()` (Lines 551-557):
      ```javascript
      polygonLayer = L.polygon(plotPoints, {
        color: '#10b981',
        weight: 3,
        fillColor: '#059669',
        fillOpacity: 0.28
      }).addTo(mapInstance);
      ```
    - **No click handler** is attached to the polygon.
    - **No hover tooltip or hover styling** is attached to the polygon.
    - There is **no layer group** for simultaneously showing all community plots.
    - There is **no view toggle control** between "Community All Plots" and "My Plots".

---

## 2. Logic Chain

### 2.1 From Observation of Single-Plot Rendering to Multi-Plot Layer Architecture
- **Step 1**: In `js/gis.js`, `polygonLayer` is a solitary Leaflet polygon object that is cleared and overwritten whenever `loadPlotOntoMap()` is executed.
- **Step 2**: The requirement R3 demands an overview mode where "all farmers' plots with their respective owner color codes" are displayed simultaneously.
- **Step 3**: Therefore, the application requires two distinct plot visualization layers:
  1. `communityPlotsLayerGroup = L.layerGroup().addTo(mapInstance)`: Renders all or filtered active plots simultaneously with their customized owner colors, centroid badges, hover tooltips, and click popups.
  2. `measurementLayerGroup = L.layerGroup().addTo(mapInstance)`: Holds active draggable vertex markers and live measurement polygon/polyline when in `MEASURE_PLOT` editing mode.
- **Step 4**: Decoupling the display layer group from the active edit layer prevents vertex editing handles from cluttering the community overview, while still allowing seamless transition into edit mode when an owner clicks "แก้ไข/วัดขนาดแปลงนี้".

### 2.2 From Observation of Unstyled Plots to Distinct Owner Color Customization (R1)
- **Step 1**: Currently, `defaultPlots` has no color fields, and polygons use hardcoded colors (`#10b981` stroke, `#059669` fill).
- **Step 2**: Requirement R1 requires:
  - Color picker when creating/editing plots.
  - Automatic default color palette assignment per farmer/owner so their plots are easily distinguishable at a glance.
  - Dynamic reflection of colors across map polygons, plot lists, and detail cards.
- **Step 3**: Establish a high-contrast 12-color agricultural palette:
  - President Anuk (`M-02`): `#059669` (Emerald Green)
  - VP Watchara (`M-03`): `#2563eb` (Royal Blue)
  - Somsak (`M-04`): `#d97706` (Golden Amber)
  - Pornthip (`M-05`): `#7c3aed` (Violet / Purple)
  - Boonmee (`M-06`): `#e11d48` (Rose Crimson)
  - Buaphan (`M-07`): `#0d9488` (Teal)
  - Thaweesak (`M-08`): `#ea580c` (Tangerine Orange)
  - Khampan (`F-01`): `#16a34a` (Jade Green)
  - Somjit (`F-02`): `#0284c7` (Sky Blue)
  - Prasert (`F-03`): `#c026d3` (Fuchsia)
  - Wichai (`F-04`): `#ca8a04` (Warm Bronze)
  - Malee (`F-05`): `#4f46e5` (Indigo)
- **Step 4**: Data model expansion:
  Extend plot objects to include:
  ```javascript
  {
    ...plot,
    color: "#059669",
    strokeColor: "#047857",
    fillOpacity: 0.35
  }
  ```
  Provide automatic fallback: if `plot.color` is undefined (e.g. from existing LocalStorage), calculate deterministic color from `plot.memberId || plot.ownerName`.
- **Step 5**: UI integration:
  In `#panelMeasurePlotForm`, insert a native color input `<input type="color" id="gisPlotColor" ...>` alongside 6-8 clickable preset palette swatch buttons. In `saveMeasuredPlot()`, persist the selected color to the plot record in LocalStorage.

### 2.3 From Current View Structure to Community vs. My Plots Toggle Control (R3)
- **Step 1**: Currently, the map header only toggles between "ปักหมุดโรงสี" (`PIN_SERVICE`) and "วัดพื้นที่แปลงนา" (`MEASURE_PLOT`).
- **Step 2**: Requirement R3 requires a view toggle control ("แปลงนาทั้งหมดในชุมชน" / "Community All Plots" vs. "แปลงนาของฉัน" / "My Plots").
- **Step 3**: User context:
  `currentUser` is available from `auth.js`. We establish an ownership matching function:
  `isPlotOwnedByUser(plot, user)`:
  Matches `plot.memberId === member.id` where `member.code === user.memberCode`, or `plot.ownerName` contains `user.fullName`.
- **Step 4**: View filter state:
  Introduce `activePlotViewMode = 'COMMUNITY' | 'MY'` (defaulting to `'COMMUNITY'`).
- **Step 5**: Filtering behavior:
  - `'COMMUNITY'`: Displays all registered plots on the map with their distinct owner colors; sidebar lists all plots; plot count badge shows total community plots.
  - `'MY'`: Filters to show only plots belonging to `currentUser`; zooms the map to fit the user's plots; sidebar lists only the user's plots; displays summary metrics (e.g. "แปลงนาของคุณ 1 แปลง รวม 18 ไร่ 2 งาน").

### 2.4 From Absent Interactions to Interactive Owner Profile Badges & Cards (R3)
- **Step 1**: In the existing code, hovering or clicking a polygon produces no visual feedback.
- **Step 2**: Requirement R3 requires displaying an owner profile card/badge (avatar, name, plot area, rice variety) upon hovering or clicking.
- **Step 3**: Two-tier interaction architecture:
  1. **Hover (Tooltip & Polygon Highlight)**:
     - Polygon stroke weight thickens (2.5px -> 4px) and fillOpacity increases (0.35 -> 0.60) on `mouseover`.
     - Leaflet Tooltip (`L.tooltip`) appears at cursor position with owner avatar badge, owner name, plot name, rice variety, and area size.
  2. **Click (Centroid Popup & Spotlight Card)**:
     - On polygon click, open an informative Leaflet Popup at polygon centroid containing:
       - Owner avatar circle with initials and role badge
       - Owner full name and member code
       - Plot name & planted rice variety with current market price
       - Exact calculated area in Rai-Ngan-Wah & Sq.m.
       - Direct action buttons: "ดูบันทึกทำนา (Checklist)" and "แก้ไข/วัดขนาดแปลงนี้"
     - Simultaneously highlight the matching item in the sidebar `#plotsListContainer` and update a dedicated `#selectedPlotSpotlight` card on the page.

---

## 3. Caveats & Assumptions

1. **Client-side LocalStorage Persistence**:
   - The application is a client-side prototype utilizing LocalStorage key `thunglom_plots_v2`.
   - If a browser has pre-existing `thunglom_plots_v2` in LocalStorage, it will not have the `color` attribute. A data migration check must be implemented inside `initLocalStorage()` or `loadPlots()` to assign palette colors dynamically if `color` is missing.
2. **Current Mock Plots Count**:
   - Currently, `defaultPlots` in `js/data.js` contains only 4 plots. In `defaultCommunityRoster`, there are 28 members.
   - For a realistic and visually compelling "Community All Plots" demonstration, mock data should be expanded to 7-8 contiguous plots representing diverse members (President, VP, Committee Members, Network Farmers) with coordinates surrounding Ban Thung Lom Moo 9 (`18.2300 - 18.2430` lat, `100.1850 - 100.1980` lng).
3. **No External GIS Server / GeoJSON Backend**:
   - Polygons are stored as simple coordinate arrays `[[lat, lng], [lat, lng], ...]`.
   - Geodesic area calculation uses `computeGeodesicPolygonArea(latLngs)` already implemented in `js/gis.js:571-586`.
4. **Mobile Responsiveness**:
   - Leaflet map height is fixed at `540px` in `css/styles.css`. On mobile screens, popup cards must have bounded width (`max-width: 280px`) and scrollable content to prevent viewport overflow.

---

## 4. Conclusion & Architectural Specification

### 4.1 Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                                  index.html                                       |
|                                                                                   |
|  [ View Toggle Switch ]                                                           |
|  (•) แปลงนาทั้งหมดในชุมชน (8 แปลง)    ( ) แปลงนาของฉัน (1 แปลง: นายอานุก 18.5 ไร่)     |
+-----------------------------------------------------------------------------------+
|  [ Leaflet Map: #leafletMap ]                                                     |
|                                                                                   |
|  Tile Layers: Google Hybrid / Satellite / OSM                                     |
|                                                                                   |
|  +-- communityPlotsLayerGroup -------------------------------------------------+  |
|  |  • Plot 1 (President Anuk - #059669 Emerald)  --> [Tooltip on Hover]        |  |
|  |  • Plot 2 (VP Watchara    - #2563eb Blue)     --> [Popup Card on Click]     |  |
|  |  • Plot 3 (Somsak         - #d97706 Amber)    --> [Centroid Owner Badge]    |  |
|  |  • Plot 4 (Khampan        - #16a34a Jade)     --> [Highlight on Select]     |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  +-- serviceMarkersLayer ------------------------------------------------------+  |
|  |  • Mills (🏭), Tractors (🚜), Suction Trucks (🚛)                           |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  +-- measurementLayerGroup (Active when in MEASURE_PLOT Mode) ------------------+  |
|  |  • Draggable vertex markers (1, 2, 3...)                                     |  |
|  |  • Active editable polygon / polyline                                       |  |
|  +-----------------------------------------------------------------------------+  |
+-----------------------------------------------------------------------------------+
|  [ Sidebar: #plotsListContainer ]       |  [ Panel: #panelMeasurePlotForm ]        |
|  • Cards colored by owner color         |  • Plot Name & Variety                   |
|  • Filtered by active View Toggle       |  • Color Picker & Preset Swatch Bar      |
|  • Click to pan & inspect plot          |  • Save / Clear / Redraw controls        |
+-----------------------------------------------------------------------------------+
```

### 4.2 Concrete Implementation Blueprint

#### Component A: Data Model & Owner Palette (`js/data.js`)
1. **Owner Color Palette Definition**:
   ```javascript
   const OWNER_COLOR_PALETTE = [
     { id: "emerald", color: "#059669", stroke: "#047857", name: "เขียวมรกต" },
     { id: "blue",    color: "#2563eb", stroke: "#1d4ed8", name: "น้ำเงินคราม" },
     { id: "amber",   color: "#d97706", stroke: "#b45309", name: "เหลืองทองอำพัน" },
     { id: "purple",  color: "#7c3aed", stroke: "#6d28d9", name: "ม่วงอเมทิสต์" },
     { id: "rose",    color: "#e11d48", stroke: "#be123c", name: "แดงกุหลาบ" },
     { id: "teal",    color: "#0d9488", stroke: "#0f766e", name: "เขียวหัวเป็ด" },
     { id: "orange",  color: "#ea580c", stroke: "#c2410c", name: "ส้มแสด" },
     { id: "jade",    color: "#16a34a", stroke: "#15803d", name: "เขียวหยก" },
     { id: "sky",     color: "#0284c7", stroke: "#0369a1", name: "ฟ้าคราม" },
     { id: "fuchsia", color: "#c026d3", stroke: "#a21caf", name: "ม่วงบานเย็น" },
     { id: "bronze",  color: "#ca8a04", stroke: "#a16207", name: "ทองสัมฤทธิ์" },
     { id: "indigo",  color: "#4f46e5", stroke: "#4338ca", name: "ครามเข้ม" }
   ];
   ```

2. **Deterministic Color Getter**:
   ```javascript
   function getOwnerColorMeta(memberIdOrName) {
     if (!memberIdOrName) return OWNER_COLOR_PALETTE[0];
     // Pre-assigned mapping for prominent roster members
     const specificMap = {
       "M-02": OWNER_COLOR_PALETTE[0], // President Anuk (Emerald)
       "M-03": OWNER_COLOR_PALETTE[1], // VP Watchara (Blue)
       "M-04": OWNER_COLOR_PALETTE[2], // Somsak (Amber)
       "M-05": OWNER_COLOR_PALETTE[3], // Pornthip (Purple)
       "M-06": OWNER_COLOR_PALETTE[4], // Boonmee (Rose)
       "M-07": OWNER_COLOR_PALETTE[5], // Buaphan (Teal)
       "M-08": OWNER_COLOR_PALETTE[6], // Thaweesak (Orange)
       "F-01": OWNER_COLOR_PALETTE[7], // Khampan (Jade)
       "F-02": OWNER_COLOR_PALETTE[8], // Somjit (Sky)
       "F-03": OWNER_COLOR_PALETTE[9]  // Prasert (Fuchsia)
     };
     if (specificMap[memberIdOrName]) return specificMap[memberIdOrName];

     let hash = 0;
     const str = String(memberIdOrName);
     for (let i = 0; i < str.length; i++) {
       hash = (hash << 5) - hash + str.charCodeAt(i);
       hash |= 0;
     }
     return OWNER_COLOR_PALETTE[Math.abs(hash) % OWNER_COLOR_PALETTE.length];
   }
   ```

3. **Enriched Default Plots in `js/data.js`**:
   Assign each plot its distinct `color` and `strokeColor`:
   - `plot-01`: color `#059669`, stroke `#047857` (President Anuk)
   - `plot-02`: color `#2563eb`, stroke `#1d4ed8` (VP Watchara)
   - `plot-03`: color `#d97706`, stroke `#b45309` (Member Somsak)
   - `plot-04`: color `#16a34a`, stroke `#15803d` (Farmer Khampan)
   - Add `plot-05` (Pornthip, `#7c3aed`), `plot-06` (Boonmee, `#e11d48`), `plot-07` (Buaphan, `#0d9488`), `plot-08` (Thaweesak, `#ea580c`) in contiguous farmland coordinates.

4. **LocalStorage Migration Helper**:
   In `initLocalStorage()`:
   ```javascript
   userPlots.forEach(p => {
     if (!p.color) {
       const meta = getOwnerColorMeta(p.memberId || p.ownerName);
       p.color = meta.color;
       p.strokeColor = meta.stroke;
     }
   });
   ```

#### Component B: View Toggle & Color Picker Markup (`index.html`)
1. **View Toggle Bar**:
   Place directly above `#leafletMap` (near Line 167):
   ```html
   <!-- Plot View Mode Toggle: Community All Plots vs My Plots -->
   <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 p-2.5 rounded-xl bg-stone-50 border border-stone-200">
     <div class="flex items-center space-x-2">
       <span class="text-xs font-bold text-stone-700 flex items-center space-x-1">
         <span>🌾</span>
         <span>มุมมองแปลงนา:</span>
       </span>
       <div class="inline-flex rounded-xl p-1 bg-stone-200/90 border border-stone-300 text-xs font-bold">
         <button id="btnPlotView_COMMUNITY" onclick="setPlotViewFilter('COMMUNITY')" class="px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 bg-emerald-800 text-white shadow-xs">
           <span>👥 แปลงนาทั้งหมดในชุมชน</span>
           <span id="badgeCommunityCount" class="ml-1 px-1.5 py-0.5 rounded-full bg-emerald-950 text-white text-[10px]">8</span>
         </button>
         <button id="btnPlotView_MY" onclick="setPlotViewFilter('MY')" class="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-900 transition flex items-center space-x-1.5">
           <span>🌱 แปลงนาของฉัน</span>
           <span id="badgeMyCount" class="ml-1 px-1.5 py-0.5 rounded-full bg-stone-300 text-stone-800 text-[10px]">1</span>
         </button>
       </div>
     </div>
     <div id="plotViewSummaryText" class="text-[11px] text-stone-600 font-medium">
       แสดงแปลงนาสมาชิกทั้งหมดในชุมชนบ้านทุ่งล้อม ม.9 (จำแนกสีตามเจ้าของ)
     </div>
   </div>
   ```

2. **Color Picker with Preset Palette Swatches**:
   In `#panelMeasurePlotForm` (near Line 299):
   ```html
   <div>
     <label class="block font-bold text-stone-700 mb-1">สีประจำแปลงนา / สีเจ้าของแปลง:</label>
     <div class="flex items-center space-x-2">
       <input type="color" id="gisPlotColor" value="#059669" onchange="onPlotColorPickerChange(this.value)" class="w-10 h-9 p-0.5 rounded-lg border border-stone-300 cursor-pointer">
       <div class="flex flex-wrap items-center gap-1.5" id="plotColorSwatchesContainer">
         <!-- Rendered dynamically or hardcoded preset buttons -->
       </div>
     </div>
   </div>
   ```

#### Component C: Map Engine & Interactive Rendering (`js/gis.js`)
1. **Layer Group Additions**:
   ```javascript
   let communityPlotsLayerGroup = null;
   let activePlotViewFilter = 'COMMUNITY'; // 'COMMUNITY' or 'MY'
   ```
   In `initGisMap()`:
   ```javascript
   communityPlotsLayerGroup = L.layerGroup().addTo(mapInstance);
   renderAllPlotsOnMap();
   ```

2. **`renderAllPlotsOnMap()` Function**:
   ```javascript
   function renderAllPlotsOnMap() {
     if (!communityPlotsLayerGroup) return;
     communityPlotsLayerGroup.clearLayers();

     const isMyPlots = activePlotViewFilter === 'MY';
     const targetPlots = isMyPlots
       ? userPlots.filter(p => isPlotOwnedByCurrentUser(p))
       : userPlots;

     targetPlots.forEach(plot => {
       const isSelected = plot.id === activePlotId;
       const plotColor = plot.color || getOwnerColorMeta(plot.memberId || plot.ownerName).color;
       const strokeColor = plot.strokeColor || plot.color || '#047857';

       const polygon = L.polygon(plot.points, {
         color: isSelected ? '#1c1917' : strokeColor,
         weight: isSelected ? 3.5 : 2.5,
         dashArray: isSelected ? '4, 4' : null,
         fillColor: plotColor,
         fillOpacity: isSelected ? 0.60 : 0.35,
         className: 'community-plot-polygon'
       }).addTo(communityPlotsLayerGroup);

       // 1. Hover Micro-interaction
       polygon.on('mouseover', function() {
         if (plot.id !== activePlotId) {
           this.setStyle({ weight: 4, fillOpacity: 0.55 });
         }
       });
       polygon.on('mouseout', function() {
         if (plot.id !== activePlotId) {
           this.setStyle({ weight: 2.5, fillOpacity: 0.35 });
         }
       });

       // 2. Hover Tooltip
       polygon.bindTooltip(createPlotTooltipHtml(plot), {
         sticky: true,
         direction: 'top',
         opacity: 0.98,
         className: 'plot-hover-tooltip'
       });

       // 3. Click Handler & Popup
       polygon.bindPopup(createPlotPopupHtml(plot), {
         maxWidth: 320,
         className: 'plot-profile-popup'
       });
       polygon.on('click', () => {
         selectPlotForDetail(plot.id, false);
       });

       // 4. Centroid Owner Avatar Badge Marker
       const centroid = computePolygonCentroid(plot.points);
       const avatarHtml = `
         <div class="plot-centroid-badge" style="background:${plotColor};" title="${plot.ownerName}">
           <span>${getAvatarInitials(plot.ownerName)}</span>
         </div>
       `;
       const badgeIcon = L.divIcon({
         className: '',
         html: avatarHtml,
         iconSize: [26, 26],
         iconAnchor: [13, 13]
       });
       L.marker(centroid, { icon: badgeIcon }).addTo(communityPlotsLayerGroup).on('click', () => {
         polygon.openPopup();
         selectPlotForDetail(plot.id, false);
       });
     });

     renderPlotsListUI();
     updateViewToggleBadges();
   }
   ```

3. **Owner Profile Card / Badge Generation**:
   - **Hover Tooltip**:
     ```javascript
     function createPlotTooltipHtml(plot) {
       const riceName = (riceMarketData[plot.riceVariety] || defaultRiceMarket.RD43).name;
       const color = plot.color || '#059669';
       return `
         <div style="font-family:'Noto Sans Thai',sans-serif; min-width:200px;" class="p-1 space-y-1">
           <div style="display:flex;align-items:center;gap:6px;border-bottom:1px solid #e7e5e4;padding-bottom:4px;">
             <div style="width:22px;height:22px;border-radius:50%;background:${color};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px;">
               ${getAvatarInitials(plot.ownerName)}
             </div>
             <div>
               <div style="font-weight:700;font-size:12px;color:#1c1917;">${plot.ownerName}</div>
               <span style="font-size:10px;color:#78716c;">${plot.ownerRole || 'สมาชิกกลุ่ม'}</span>
             </div>
           </div>
           <div style="font-size:11px;color:#44403c;"><strong>แปลง:</strong> ${plot.name}</div>
           <div style="font-size:11px;color:#047857;font-weight:600;">🌾 ${riceName}</div>
           <div style="font-size:11px;color:#b45309;font-weight:700;">📐 ${plot.rai} ไร่ ${plot.ngan} งาน (${plot.decimalRai} ไร่)</div>
         </div>
       `;
     }
     ```
   - **Click Popup Profile Card**:
     ```javascript
     function createPlotPopupHtml(plot) {
       const riceName = (riceMarketData[plot.riceVariety] || defaultRiceMarket.RD43).name;
       const color = plot.color || '#059669';
       return `
         <div style="width:280px;font-family:'Noto Sans Thai',sans-serif;" class="space-y-3 p-1">
           <div style="border-left:4px solid ${color};padding-left:8px;">
             <div style="display:flex;align-items:center;justify-content:space-between;">
               <span style="background:${color};color:#fff;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700;">
                 ${plot.ownerRole || 'สมาชิก ม.9'}
               </span>
               <span style="font-size:10px;color:#78716c;font-family:monospace;">รหัส: ${plot.memberId || '-'}</span>
             </div>
             <h4 style="font-weight:700;font-size:14px;color:#1c1917;margin-top:4px;">${plot.ownerName}</h4>
             <div style="font-size:12px;color:#047857;font-weight:600;">${plot.name}</div>
           </div>
           <div style="background:#faf9f5;border:1px solid #e7e5e4;border-radius:8px;padding:8px;font-size:11px;" class="space-y-1">
             <div>🌾 <strong>พันธุ์ข้าว:</strong> ${riceName}</div>
             <div>📐 <strong>ขนาดพื้นที่:</strong> <span style="color:#b45309;font-weight:700;">${plot.rai} ไร่ ${plot.ngan} งาน ${plot.wah || 0} ตร.วา</span> (${plot.areaSqm.toLocaleString()} ตร.ม.)</div>
             <div>📅 <strong>วันที่เริ่มเพาะปลูก:</strong> ${plot.startDate || '-'}</div>
           </div>
           <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
             <a href="checklists.html" style="text-align:center;background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;padding:6px;border-radius:8px;font-size:11px;font-weight:700;text-decoration:none;">
               📋 ดูบันทึกทำนา
             </a>
             <button onclick="startEditingPlot('${plot.id}')" style="background:#047857;color:#fff;padding:6px;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;border:none;">
               📐 แก้ไขแนวเขต
             </button>
           </div>
         </div>
       `;
     }
     ```

4. **Toggle Switch Implementation**:
   ```javascript
   function setPlotViewFilter(mode) {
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
       if (summaryText) summaryText.innerText = `แปลงนาของคุณ ${myPlots.length} แปลง รวม ${totalRai.toFixed(1)} ไร่`;
     }

     renderAllPlotsOnMap();

     // Fit bounds to visible plots
     const isMy = mode === 'MY';
     const targetPlots = isMy ? userPlots.filter(p => isPlotOwnedByCurrentUser(p)) : userPlots;
     if (targetPlots.length > 0 && mapInstance) {
       const allCoords = targetPlots.flatMap(p => p.points);
       mapInstance.fitBounds(L.latLngBounds(allCoords), { padding: [50, 50], maxZoom: 16 });
     }
   }
   ```

#### Component D: CSS Additions (`css/styles.css`)
```css
/* Centroid Owner Avatar Badge on Map */
.plot-centroid-badge {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 2px solid #ffffff;
  color: #ffffff;
  font-weight: 700;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
  cursor: pointer;
  transition: transform 0.15s ease;
}
.plot-centroid-badge:hover {
  transform: scale(1.25);
}

/* Polished Plot Tooltip */
.leaflet-tooltip.plot-hover-tooltip {
  background: #ffffff;
  border: 1px solid #e7e5e4;
  border-radius: 0.75rem;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  padding: 6px 10px;
}
.leaflet-tooltip.plot-hover-tooltip:before {
  border-top-color: #ffffff;
}

/* Plot Profile Popup */
.leaflet-popup.plot-profile-popup .leaflet-popup-content-wrapper {
  border-radius: 1rem;
  padding: 4px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15);
}
```

---

## 5. Verification Method

To independently verify the implementation after code updates, execute the following test protocol:

### 5.1 Verification Commands & Checks
- **Static file structure check**:
  Confirm `index.html`, `js/gis.js`, `js/data.js`, `css/styles.css` contain the new functions and elements.
- **Local HTTP server verification**:
  ```powershell
  python -m http.server 8000
  ```
  Open `http://localhost:8000/index.html` in browser.

### 5.2 Verification Checklist
1. **Plot Color Distinction Test**:
   - Verify that in "แปลงนาทั้งหมดในชุมชน" view, all plots appear concurrently on the map.
   - Inspect plot polygon styles: President Anuk is Emerald Green (`#059669`), VP Watchara is Royal Blue (`#2563eb`), Somsak is Amber (`#d97706`), Khampan is Jade (`#16a34a`).
   - Check sidebar `#plotsListContainer`: Each card has matching color indicator and owner avatar badge.
2. **Hover & Click Interaction Test**:
   - Hover cursor over any plot polygon on the map:
     - Verify stroke thickens and opacity increases.
     - Verify tooltip displays owner avatar, name, plot name, rice variety, and area in Rai-Ngan.
   - Click any plot polygon on the map:
     - Verify Leaflet popup opens with full Owner Profile Card.
     - Verify buttons "ดูบันทึกทำนา" and "แก้ไขแนวเขต" function correctly.
3. **View Toggle Test**:
   - Click "แปลงนาของฉัน" (`btnPlotView_MY`):
     - When logged in as President Anuk, verify map filters to display only `plot-01` (18.5 rai).
     - Verify sidebar filters to show only President Anuk's plot.
     - Verify summary counter updates to "แปลงนาของคุณ 1 แปลง รวม 18.5 ไร่".
   - Switch user role in header to VP Watchara (`TL-VP-01`) or Member:
     - Verify personal map immediately updates to show VP Watchara's plot (`plot-02`, 16.0 rai) in Royal Blue.
   - Click "แปลงนาทั้งหมดในชุมชน" (`btnPlotView_COMMUNITY`):
     - Verify map returns to displaying all community plots simultaneously.
4. **Plot Creation / Color Picker Test**:
   - Switch to "โหมดวัดพื้นที่แปลงนา" (`MEASURE_PLOT`).
   - Click 4 points on the map to measure a new parcel.
   - Select a custom color using `#gisPlotColor` or preset swatches.
   - Click "บันทึกแปลงนา" and confirm the new plot appears with the chosen color on both community overview and personal view.
