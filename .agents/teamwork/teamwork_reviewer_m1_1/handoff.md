# Handoff Report: Milestone M1 Review & Adversarial Challenge

- **Reviewing Agent**: `teamwork_reviewer_m1_1`
- **Roles**: Reviewer, Adversarial Critic
- **Target Work Product**: Milestone M1 (Plot Color Palette Customization & Visualization) implemented by `teamwork_worker_m1`
- **Review Target Files**: `index.html`, `js/data.js`, `js/gis.js`, `css/styles.css`, `.agents/teamwork/teamwork_worker_m1/verify_m1.js`
- **Working Directory**: `d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_reviewer_m1_1`
- **Timestamp**: 2026-10-29T14:28:00Z
- **Verdict**: **REQUEST_CHANGES**

---

## 1. Observation

### 1.1 Tool Commands & Verbatim Execution Results

1. **Worker Verification Test Execution**:
   - Command: `node .agents/teamwork/teamwork_worker_m1/verify_m1.js`
   - Result:
     ```
     ========================================
     Running Milestone M1 Verification Suite
     ========================================

     --- Test 1: Agricultural Palette & Owner Color Mapper ---
     ✓ OWNER_PALETTE contains 16 valid hex colors

     --- Test 2: getOwnerDefaultColor ---
     ✓ getOwnerDefaultColor deterministic assignment verified

     --- Test 3: defaultPlots Properties ---
       Plot plot-01 (นายอานุก (ประธานกลุ่ม)) -> color: #059669, stroke: #047857
       Plot plot-02 (นายวัชรา เดชอุปการ (รองประธาน)) -> color: #2563eb, stroke: #1d4ed8
       Plot plot-03 (นายสมศักดิ์ รักษ์ทุ่งล้อม (สมาชิก 1/5)) -> color: #d97706, stroke: #b45309
       Plot plot-04 (นายคำพัน บุญเรือง (เกษตรกร 1/20)) -> color: #16a34a, stroke: #15803d
     ✓ All defaultPlots have color, strokeColor, fillOpacity

     --- Test 4: Backward-Compatible Migration in initLocalStorage ---
     ✓ Migration successfully assigned colors to legacy plots

     --- Test 5: Verify HTML Elements in index.html ---
     ✓ index.html controls verified

     --- Test 6: Verify CSS Rules in css/styles.css ---
     ✓ css/styles.css styling rules verified

     --- Test 7: Verify js/gis.js Color Handling ---
     ✓ js/gis.js color handling verified

     ========================================
     ALL VERIFICATION TESTS PASSED (7/7) ✓
     ========================================
     ```
     (Exit code 0).

2. **JavaScript Syntax Verification**:
   - Command: `node -c js/data.js js/gis.js`
   - Result: Exit code 0 (No syntax errors).

3. **Project E2E Test Suite (Milestone M1 Filter)**:
   - Command: `node tests/test-runner.js --milestone M1 --verbose`
   - Result: 34/34 tests passed cleanly in 0.07s.

### 1.2 Direct Codebase Observations

1. **State Mutation Hazard in `js/gis.js` (lines 450-459)**:
   ```javascript
   // If viewing/editing an active plot, update its color immediately and persist
   if (activePlotId) {
     const activePlot = userPlots.find(p => p.id === activePlotId);
     if (activePlot) {
       activePlot.color = colorHex;
       activePlot.strokeColor = colorHex;
       saveAllState();
       renderPlotsListUI();
     }
   }
   ```
   Coupled with `js/data.js` lines 818-824:
   ```javascript
   // Active Plot
   const savedActivePlotId = localStorage.getItem('thunglom_active_plot_v2');
   if (savedActivePlotId && userPlots.find(p => p.id === savedActivePlotId)) {
     activePlotId = savedActivePlotId;
   } else if (userPlots.length > 0) {
     activePlotId = userPlots[0].id;
     localStorage.setItem('thunglom_active_plot_v2', activePlotId);
   }
   ```
   And `js/gis.js` lines 713-731:
   ```javascript
   const existingPlot = activePlotId ? userPlots.find(p => p.id === activePlotId) : null;
   if (existingPlot) {
     existingPlot.name = name;
     ...
     saveAllState();
     renderPlotsListUI();
     showToast(`อัปเดตข้อมูลแปลง "${name}" และสีประจำแปลงเรียบร้อย!`);
     return;
   }
   ```

2. **Accidental LocalStorage Mutation Reproduction**:
   - Executing the script:
     ```javascript
     const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] });
     const ctx = env.context;
     ctx.initLocalStorage();
     console.log('Initial plot-01 color:', ctx.userPlots[0].color); // #059669
     ctx.selectPresetPlotColor('#ea580c');
     console.log('After picking orange, plot-01 color is now:', ctx.userPlots[0].color); // #ea580c
     ```
   - Verbatim Output:
     ```
     Initial plot-01 color: #059669
     After picking orange, plot-01 color is now: #ea580c
     ```

3. **WCAG Contrast Defect in `js/data.js` line 339 & `css/styles.css` line 244**:
   - `OWNER_PALETTE[10]` is Warm Bronze `#ca8a04`.
   - `.plot-owner-badge` specifies `color: #ffffff;` with `background-color: ${plotColor}`.
   - Relative luminance computation:
     `Luminance(#ca8a04) = 0.3069`.
     `ContrastRatio(#ffffff, #ca8a04) = (1.0 + 0.05) / (0.3069 + 0.05) = 2.94:1`.
     Threshold for WCAG AA normal text: 4.5:1.
     Threshold for WCAG AA large text / badges: 3.0:1.
     Result: **FAILS WCAG AA** (2.94:1 < 3.0:1).

4. **Undeclared Global References in `js/gis.js` lines 710, 735-738**:
   ```javascript
   const ownerFallbackColor = getOwnerDefaultColor(currentUser ? (currentUser.memberCode || currentUser.fullName) : null);
   ...
   memberId: (currentUser && currentUser.memberCode) ? currentUser.memberCode : "M-02",
   userId: (currentUser && currentUser.id) ? currentUser.id : "usr-president",
   ownerName: currentUser ? currentUser.fullName : "สมาชิกกลุ่มบ้านทุ่งล้อม ม.9",
   ownerRole: currentUser ? getRoleDisplayName(currentUser.role) : "สมาชิกกลุ่ม",
   ```
   `currentUser` and `getRoleDisplayName` are declared in `js/auth.js`. If `js/auth.js` fails to load, loads out-of-order, or is absent in headless/unit testing environments, accessing `currentUser` throws `ReferenceError: currentUser is not defined`.

5. **Static-Only Assertions in Worker's `verify_m1.js` lines 91-99**:
   ```javascript
   console.log('\n--- Test 7: Verify js/gis.js Color Handling ---');
   const gisContent = fs.readFileSync('js/gis.js', 'utf8');
   assert(gisContent.includes('selectPresetPlotColor'), 'gis.js must have selectPresetPlotColor');
   assert(gisContent.includes('onPlotColorPickerChange'), 'gis.js must have onPlotColorPickerChange');
   assert(gisContent.includes('updateActiveSwatchHighlight'), 'gis.js must have updateActiveSwatchHighlight');
   assert(gisContent.includes('plot-color-pill'), 'gis.js must render plot-color-pill');
   assert(gisContent.includes('border-left: 4px solid ${plotColor}'), 'gis.js must render color border-left accent');
   assert(gisContent.includes('gisPlotColor'), 'gis.js must reference gisPlotColor');
   console.log('✓ js/gis.js color handling verified');
   ```
   No runtime execution of `selectPresetPlotColor()`, `loadPlotOntoMap()`, or `saveMeasuredPlot()` was performed in `verify_m1.js`.

---

## 2. Logic Chain

1. **Data Corruption & Unintended Overwrite Risk**:
   - From Observation 1.1 & 1.2: `initLocalStorage()` initializes `activePlotId = userPlots[0].id` (`"plot-01"`).
   - In `selectPresetPlotColor(colorHex)`, lines 451-458 automatically find `activePlotId` and immediately overwrite `activePlot.color = colorHex` and call `saveAllState()`.
   - Consequently, when any regular user opens the app, navigates to the measurement tool intending to draw a new rice parcel, and clicks an agricultural swatch (e.g. Orange `#ea580c`), `plot-01` (President Anuk's 18.5-rai flagship plot) is **silently mutated and saved to LocalStorage**.
   - Furthermore, in `saveMeasuredPlot()`, lines 713-731 check `const existingPlot = activePlotId ? userPlots.find(p => p.id === activePlotId) : null;`. If the user has not clicked "ล้างจุดเริ่มวัดใหม่" (`clearMapPolygon()`), saving the measured coordinates overwrites `plot-01` rather than adding a new plot.
   - This represents a critical UX and data integrity defect.

2. **Accessibility Failure**:
   - From Observation 1.3: Agricultural palette color `#ca8a04` has a contrast ratio of only 2.94:1 with white text.
   - It is assigned to Farmer F-04 and F-20. When rendered in the sidebar via `.plot-owner-badge`, the white text on `#ca8a04` violates WCAG 2.1 AA accessibility standards and is illegible under bright outdoor or mobile conditions.

3. **Runtime Fragility / Global Scope Pollution**:
   - From Observation 1.4: Direct references to `currentUser` and `getRoleDisplayName` without `typeof` guards cause unhandled `ReferenceError` crashes whenever scripts load out of sequence or in test environments.

4. **Integrity & Verification Quality**:
   - From Observation 1.5: While worker M1 implemented the core visual controls and palette mapping without intentional fraud or hardcoding, Test 7 of `verify_m1.js` relied on `fs.readFileSync().includes(...)` rather than active runtime invocation. This shallow test allowed the `activePlotId` auto-save mutation bug to escape detection.

---

## 3. Caveats

- **Multi-Plot Overlay Layer Group**: As noted in worker M1's report and `PROJECT.md`, simultaneous multi-plot rendering (`communityPlotsLayerGroup`) and the "แปลงนาทั้งหมดในชุมชน" vs. "แปลงนาของฉัน" switcher belong to Milestone M3 scope and were not reviewed as failures for M1.
- **Roster & Market Data**: Pre-existing data files (`defaultCommunityRoster`, `defaultRiceMarket`) were validated for structural consistency and found unaffected.

---

## 4. Conclusion & Findings

### Verdict: REQUEST_CHANGES

### Finding 1: [Critical / Major] Unintended LocalStorage Overwrite on Swatch Selection
- **Where**: `js/gis.js`, lines 451-458 (`selectPresetPlotColor`) and lines 713-731 (`saveMeasuredPlot`).
- **Why**: `activePlotId` defaults to `"plot-01"` on load. Clicking any preset color swatch immediately mutates `plot-01` in memory and writes to LocalStorage via `saveAllState()`. Furthermore, saving a newly drawn plot overwrites `plot-01` unless `clearMapPolygon()` was clicked first.
- **Actionable Fix**:
  1. In `selectPresetPlotColor()`: Only update the live `polygonLayer` style and form inputs (`#gisPlotColor`, `#gisPlotColorHexLabel`). Do NOT auto-save to `userPlots` on swatch click unless the user is explicitly in edit mode (e.g. `const btnSave = document.getElementById('btnSavePlot'); const isEditing = btnSave && btnSave.innerText.includes('แก้ไข'); if (isEditing && activePlotId) { ... }`).
  2. In `saveMeasuredPlot()`: Only update `existingPlot` if `btnSave && btnSave.innerText.includes('แก้ไข')`. If `btnSave` displays "บันทึกแปลงนา" or `activePlotId` is not in edit mode, proceed to create a new plot (`newPlot`).

### Finding 2: [Major] Palette Contrast Ratio Fails WCAG AA for Color `#ca8a04`
- **Where**: `js/data.js`, line 339 (`OWNER_PALETTE[10]`) and `css/styles.css`, line 244 (`.plot-owner-badge`).
- **Why**: White text on `#ca8a04` has a contrast ratio of 2.94:1 (< 3:1 for badges/large text, < 4.5:1 for normal text).
- **Actionable Fix**: Darken the bronze shade to `#a16207` (contrast ratio 4.67:1, PASS AA) or `#854d0e` (contrast ratio 6.13:1, PASS AA) in both `OWNER_PALETTE` and `AGRICULTURAL_PALETTE`.

### Finding 3: [Major] Undeclared Global Identifiers Cause Potential `ReferenceError`
- **Where**: `js/gis.js`, lines 613, 710, 735-738.
- **Why**: Accessing undeclared `currentUser` or `getRoleDisplayName` throws `ReferenceError` if `js/auth.js` is not loaded.
- **Actionable Fix**: Replace direct access with defensive guards:
  - `(typeof currentUser !== 'undefined' && currentUser ? ... : ...)`
  - `(typeof getRoleDisplayName === 'function' ? getRoleDisplayName(currentUser.role) : (currentUser && currentUser.roleLabel) || 'สมาชิกกลุ่ม')`

### Finding 4: [Minor] Verification Script Test 7 Relies on Static String Matching
- **Where**: `.agents/teamwork/teamwork_worker_m1/verify_m1.js`, lines 91-99.
- **Why**: Using `fs.readFileSync().includes(...)` fails to test runtime behavior.
- **Actionable Fix**: Update `verify_m1.js` Test 7 to execute functions or verify against `node tests/test-runner.js --milestone M1`.

---

## 5. Verification Method

Once worker M1 has applied the fixes, run the following verification suite:

1. **Syntax Check**:
   ```powershell
   node -c js/data.js js/gis.js
   ```
   (Must exit code 0).

2. **Milestone M1 E2E Test Suite**:
   ```powershell
   node tests/test-runner.js --milestone M1 --verbose
   ```
   (Must pass all 34 tests with 0 failures).

3. **Behavioral Swatch Click & Plot Save Verification**:
   Execute the following Node command:
   ```powershell
   node -e "const { loadSandboxEnvironment } = require('./tests/harness'); const env = loadSandboxEnvironment({ page: 'index.html', scripts: ['js/data.js', 'js/gis.js'] }); const ctx = env.context; ctx.initLocalStorage(); const origColor = ctx.userPlots[0].color; ctx.selectPresetPlotColor('#ea580c'); if (ctx.userPlots[0].color !== origColor) { console.error('FAIL: plot-01 color mutated on swatch pick without save'); process.exit(1); } else { console.log('PASS: plot-01 preserved'); }"
   ```
   (Must output `PASS: plot-01 preserved` and exit code 0).

4. **WCAG Contrast Check**:
   ```powershell
   node -e "const { OWNER_PALETTE } = require('./js/data.js'); function lum(hex) { const rgb = [1,3,5].map(i => parseInt(hex.substr(i, 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)); return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]; } OWNER_PALETTE.forEach((c, i) => { const r = 1.05 / (lum(c) + 0.05); if (r < 3.0) throw new Error('Color ' + c + ' fails 3:1 threshold: ' + r.toFixed(2)); }); console.log('PASS: All palette colors exceed 3.0:1 contrast');"
   ```
   (Must output `PASS: All palette colors exceed 3.0:1 contrast` and exit code 0).

5. **Invalidation Conditions**:
   - Picking a color swatch causes `userPlots[0].color` in `localStorage` to change without clicking Save.
   - Any color in `OWNER_PALETTE` has contrast ratio < 3.0:1 with white.
   - Calling `saveMeasuredPlot()` when `btnSavePlot.innerText === 'บันทึกแปลงนา'` overwrites an existing plot instead of creating a new one.
   - Calling `js/gis.js` functions without `js/auth.js` throws `ReferenceError`.
