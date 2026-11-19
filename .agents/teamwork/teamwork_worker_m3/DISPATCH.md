## 2026-10-29T15:10:57Z

You are teamwork_worker_m3, an implementation worker agent.
Your working directory is: d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_worker_m3

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

MANDATORY INSTRUCTIONS:
1. You MUST read d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md before starting work.
2. Read the project scope and Explorer survey handoffs:
   - d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator\PROJECT.md
   - d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_survey_1\handoff.md
   - d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_survey_3\handoff.md
3. Maintain your own progress.md in your working directory with 'Last visited: [timestamp]' headers.
4. Exclusive Write Ownership:
   You exclusively own and may edit:
   - `index.html`
   - `js/gis.js`
   - `js/data.js`
   - `css/styles.css`
   Do NOT touch `tests/` or other agent directories.
5. Task Scope — Milestone M3: Community Overview Map vs Personal Plot Map Switcher & Owner Profile Cards (Requirement R3, Features F9, F10, F11, F12):
   a. In `js/data.js`:
      - Expand `defaultPlots` from 4 to 8-10 realistic contiguous plots around Moo 9 Ban Thung Lom coordinates (`18.2300 - 18.2430` lat, `100.1850 - 100.1980` lng). Represent diverse members: President Anuk (M-02), VP Watchara (M-03), Member Somsak (M-04), Member Pornthip (M-05), Member Boonmee (M-06), Farmer Khampan (F-01), Farmer Somjit (F-02), Farmer Prasert (F-03).
      - Ensure each plot has valid geometric points, acreage (rai, ngan, wah), riceVariety, and distinct `color` and `strokeColor` matching `getOwnerDefaultColor`.
   b. In `index.html`:
      - Add a prominent, responsive view toggle switch directly above `#leafletMap`:
        * Option 1: "แปลงนาทั้งหมดในชุมชน" (Community All Plots)
        * Option 2: "แปลงนาของฉัน" (My Plots)
      - Add personal plot summary bar/badge in "My Plots" mode (displaying user plot count and total rai).
   c. In `js/gis.js`:
      - Implement map view mode state: `currentMapViewMode = 'COMMUNITY' | 'MY'` (defaulting to `'COMMUNITY'`).
      - In Community Overview Mode:
        * Render ALL plots from `userPlots` concurrently in a Leaflet layer group (`communityPlotsLayerGroup`).
        * Render each polygon with its assigned owner color (`plot.color` stroke and fill).
        * On polygon hover (`mouseover`): Highlight polygon stroke and show Leaflet tooltip (`L.tooltip`) with owner avatar badge, owner name, plot name, and acreage.
        * On polygon click: Open rich Leaflet popup at polygon centroid displaying:
          - Owner avatar circle with initials/role badge
          - Owner full name and member code
          - Plot name and rice variety (with market price reference)
          - Exact area in Rai-Ngan-Wah and square meters
          - Action buttons: "ดูบันทึกทำนา" (links to checklist) and "แก้ไข/วัดขนาดแปลงนี้"
        * Sidebar `#plotsListContainer` lists all community plots with owner badges and color accents.
      - In Personal Map Mode:
        * Filter `userPlots` to only plots belonging to `currentUser` (matching `memberId === currentUser.memberCode` or `userId === currentUser.id` or `ownerName.includes(currentUser.fullName)`).
        * Clear other plots from the map and render only the user's plots.
        * Zoom the map to fit bounds of the user's plots (`mapInstance.fitBounds(...)`).
        * Filter sidebar `#plotsListContainer` to show only the user's plots.
        * Update personal summary metrics.
      - Add toggle switch event listener to seamlessly switch between the two modes.
   d. In `css/styles.css`:
      - Add styling for the view toggle switch, active pill indicator, owner profile popup card, tooltip badges, and responsive adjustments for mobile screens.
6. Verification:
   - Run syntax check: `node -c js/data.js js/gis.js`
   - Run Milestone M3 E2E test suite: `node tests/test-runner.js --milestone M3 --verbose`
   - Run full E2E test suite: `node tests/test-runner.js --verbose` (all 150 tests must pass!)
   - Run contract verification: `node tests/test-runner.js --verify-suite`
7. Write your detailed handoff report to:
   d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_worker_m3\handoff.md
8. When complete, send a message to the orchestrator with your results and handoff path.


## 2026-10-29T15:21:17Z
**Context**: Milestone M3 Implementation
**Content**: Heartbeat check: What is your current progress on implementing the M3 map view switcher, multi-plot layer, and expanded farmland dataset?
**Action**: Please report your progress or send your handoff report if ready.
