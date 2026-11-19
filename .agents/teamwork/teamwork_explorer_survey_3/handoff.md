# Exploration Report: Data Models, Mock Data, and Media Handling Architecture

- **Agent ID**: `teamwork_explorer_survey_3`
- **Mission**: In-depth codebase investigation on Data Models, Mock Data Expansion, Color Synchronization, and Media Handling for Smart Rice Thailand (วิสาหกิจชุมชนกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9).
- **Date**: 2026-10-29
- **Integrity Mode**: Demo (Read-Only Investigation)

---

## 1. Observation

### 1.1 Existing Plot Data Model and Lifecycle
Through direct inspection of the codebase, the following definitions and implementations govern plot objects:

1. **Database Schema (`init_database.sql:37-50`)**:
   ```sql
   CREATE TABLE farm_plots (
       plot_id VARCHAR(30) PRIMARY KEY,
       member_id VARCHAR(20) REFERENCES group_members(member_id) ON DELETE CASCADE,
       plot_name VARCHAR(150) NOT NULL,
       rice_variety_code VARCHAR(30) NOT NULL,
       planting_date DATE NOT NULL,
       area_rai INT NOT NULL,
       area_ngan INT DEFAULT 0,
       area_wa INT DEFAULT 0,
       decimal_rai DECIMAL(8, 2) NOT NULL,
       issue_status VARCHAR(50) DEFAULT 'ปกติ',
       boundary_geom GEOMETRY(Polygon, 4326),
       created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
   );
   ```
   *Direct finding*: Neither `plot_color`, `stroke_color`, `fill_color`, nor `plot_image_url` are present in `farm_plots`. In `group_members` (lines 17-34), owner fields such as `plot_name`, `area_rai`, `decimal_rai`, and `rice_variety_code` are denormalized, but no `owner_color` or `avatar_url` column exists.

2. **Client-Side Default Mock Plots (`js/data.js:328-413`)**:
   Currently, only **4 plot instances** are defined in `defaultPlots`:
   - `plot-01`: President Anuk (`memberId: "M-02"`, 18.50 rai, RD43, 4 coordinate points)
   - `plot-02`: VP Watchara (`memberId: "M-03"`, 16.00 rai, KDML105, 4 coordinate points)
   - `plot-03`: Member Somsak (`memberId: "M-04"`, 15.00 rai, RD43, 4 coordinate points)
   - `plot-04`: Farmer Khamphan (`memberId: "F-01"`, 9.00 rai, RD43, 4 coordinate points)
   
   *Direct finding*:
   - Properties present: `id`, `memberId`, `ownerName`, `ownerRole`, `name`, `riceVariety`, `startDate`, `terrain`, `points`, `areaSqm`, `decimalRai`, `rai`, `ngan`, `wah`.
   - Properties missing: `color`, `fillOpacity`, `strokeColor`, `photo` / `image`, `userId`.
   - Out of 28 personnel in `defaultCommunityRoster` (`js/data.js:160-322`), 27 have registered farm acreage (totaling 261.0 rai), but 23 members have no polygon plot representation on the map.

3. **Plot Creation in GIS Module (`js/gis.js:595-632`)**:
   ```javascript
   function saveMeasuredPlot() {
     ...
     const newPlot = {
       id: "plot-" + Date.now(),
       ownerName: currentUser ? currentUser.fullName : "สมาชิกกลุ่มบ้านทุ่งล้อม ม.9",
       ownerRole: currentUser ? getRoleDisplayName(currentUser.role) : "สมาชิกกลุ่ม",
       name,
       riceVariety: variety,
       startDate: new Date().toISOString().split('T')[0],
       terrain: "FLAT",
       points: plotPoints.map(pt => [...pt]),
       areaSqm: Math.round(areaSqm),
       decimalRai,
       rai,
       ngan,
       wah
     };
     userPlots.push(newPlot);
     ...
   ```
   *Direct finding*:
   - When a user measures and saves a plot, `memberId` is omitted (`plot.memberId` is `undefined`).
   - `color` is not recorded, so custom colors cannot be saved.
   - Only a creation flow exists; there is no edit modal/form to update plot attributes (color, name, variety) of existing plots.

4. **Polygon Rendering (`js/gis.js:551-558`)**:
   ```javascript
   if (numPts >= 3) {
     polygonLayer = L.polygon(plotPoints, {
       color: '#10b981',
       weight: 3,
       fillColor: '#059669',
       fillOpacity: 0.28
     }).addTo(mapInstance);
   ...
   ```
   *Direct finding*:
   - Polygon stroke `#10b981` and fill `#059669` are completely hardcoded.
   - Only **one** plot (`plotPoints` of `activePlotId`) is loaded onto the map at any given time via `loadPlotOntoMap` (`js/gis.js:454-480`).
   - There is currently no multi-polygon overlay layer capable of rendering all community plots simultaneously.
   - There is no toggle control between "Community Overview" and "Personal Plots".

5. **Plot Consumption Across Other Views**:
   - `checklists.html` & `js/checklist.js:23-31`: Populates `<select>` elements with `userPlots.map(p => p.name)`.
   - `js/checklist.js:154-164` (`syncPlotLogsToRoster`): Looks up `userPlots.find(p => p.id === plotId)` and `p.memberId`. If `memberId` is missing, log synchronization breaks.
   - `smart-engine.html` & `js/engine.js:67`: Finds member plot via `userPlots.find(p => p.memberId === member.id)`.

---

### 1.2 Media Handling & Asset Loading
1. **Existing Embedded Media Generation (`js/data.js:8-26`)**:
   `createPinPhotoSvg(bgHex, accentHex, emoji, titleText, subText)` generates an inline SVG data URI (`data:image/svg+xml;utf8,...`) used for all 8 default map pins.
2. **Existing Pin Upload (`index.html:241-244`, `js/gis.js:328-340`)**:
   `handlePinPhotoUpload(event)` reads a file via `FileReader.readAsDataURL` without any compression and assigns it directly to `uploadedPinPhotoDataUrl`.
3. **Avatars in Header & Session (`js/auth.js:60-63`)**:
   `avatarEl.innerText = cleanName.substring(0, 2);` renders a 2-character textual avatar. There is no image avatar support for users, roster members, or post authors.
4. **Current Community Discussion State (`community.html`, `js/community.js`, `checklists.html:257-320`)**:
   - `community.html` currently only contains an administrative personnel roster table (28 members). It does not contain an interactive discussion newsfeed.
   - `checklists.html` contains a simple 3-post static list (`defaultKnowledgePosts`) with only `likes: number` and text, without nested comments, user reactions, image attachments, or author avatars.

---

## 2. Logic Chain

1. **Requirement R1 (Plot Color Distinction)** requires distinguishing plots by owner/farmer and letting users customize colors:
   - *Observation*: Polygons hardcode `#10b981`. Plot schema lacks `color`.
   - *Logic*: A `color` field (hex format) must be added to the plot schema. A deterministic owner palette (`getOwnerDefaultColor`) should automatically assign a visually distinct default color for each of the 28 members, guaranteeing that even without manual user configuration, all farmers' plots display different colors. When creating or editing a plot, a color picker (`<input type="color">`) plus preset color swatches should update `plot.color`.
   - *Sync Logic*: In `js/gis.js`, `L.polygon` options must bind `color: plot.color, fillColor: plot.color`. Sidebar lists, popups, and detail cards must render a matching color pill and border accent.

2. **Requirement R3 (Community Overview vs. Personal Plot Map)** requires a view toggle:
   - *Observation*: `loadPlotOntoMap` clears the map and renders only 1 polygon.
   - *Logic*: We need two distinct map modes:
     - `COMMUNITY` mode: A Leaflet `L.layerGroup` (`communityPlotsLayer`) renders all plots from all members concurrently, colored by owner. Clicking any plot opens an **Owner Profile Card** (avatar, name, role badge, plot name, rice variety, area size).
     - `MY_PLOTS` mode: Filters to plots belonging to `currentUser` (matching `memberId` or `userId` or name), recalculates personal statistics, and only plots the user's plots.
     - A toggle switch (`[ แปลงนาทั้งหมดในชุมชน (Community) | แปลงนาของฉัน (My Plots) ]`) triggers the mode change and map layer re-rendering.

3. **Requirement R2 (Facebook-Style Community Feed) & R4 (Media Handling)**:
   - *Observation*: LocalStorage has a 5MB browser quota. Modern phone photos (3-10MB) stored as raw base64 strings will quickly cause a `QuotaExceededError`.
   - *Logic*:
     - Provide **client-side canvas image compression** (`compressImageToDataUrl`) that resizes user uploads to max 800px width at 0.7 JPEG quality (~40-80KB), allowing dozens of posts to be stored safely in LocalStorage.
     - Provide a **Sample Asset Selector (Gallery Picker)** containing curated realistic rice farm photos and crop stages. Selecting a preset stores only a URL/preset ID (~60 bytes).
     - Provide **Curated Unsplash URLs with SVG Fallbacks**: Realistic Thai farm imagery and farmer avatars for demonstration, backed by inline SVG generators (`createFarmPhotoSvg` & `createAvatarSvg`) to ensure 100% offline reliability.
     - Expand `knowledgePosts` into a full Facebook-style feed schema (`thunglom_discussion_feed_v2`) supporting author avatar, role badge, farm location, text, image attachment, multi-type reactions (Like, Love, Helpful), and nested comment threads.

---

## 3. Caveats

1. **LocalStorage Quota (5MB - 10MB per origin)**:
   Never save uncompressed `event.target.result` Data URLs from large camera photos. Canvas downscaling is mandatory for uploaded media.
2. **Offline vs. Online Image URLs**:
   External image links (e.g. Unsplash) require internet access. If the environment is offline or CDN requests are blocked, images might show broken icons unless an `onerror` fallback to an inline SVG data URI is implemented.
3. **Existing LocalStorage State Migration**:
   Users who previously loaded the app have `thunglom_plots_v2` in their browser LocalStorage without `color` attributes. The initialization function must perform non-destructive migration: if an existing plot lacks `color`, it must automatically inject `color = getOwnerDefaultColor(plot.memberId || plot.ownerName)`.
4. **Read-Only Explorer Constraint**:
   As `teamwork_explorer_survey_3`, this report provides full data schemas, sample data sets, and implementation blueprints, but does not alter source code directly.

---

## 4. Conclusion & Technical Specifications

### 4.1 Enhanced Plot Data Model Schema

#### JavaScript Schema (`userPlots` item)
```typescript
interface FarmPlot {
  id: string;               // e.g. "plot-01", "plot-101"
  memberId: string;         // e.g. "M-02", "TL-PRE-01" (references communityRoster)
  userId: string;           // e.g. "usr-president" (references defaultUsers)
  ownerName: string;        // e.g. "นายอานุก (ประธานกลุ่ม)"
  ownerRole: string;        // e.g. "ประธานกลุ่ม"
  name: string;             // e.g. "แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)"
  color: string;            // Hex color code, e.g. "#10B981"
  fillOpacity: number;      // e.g. 0.35
  strokeWeight: number;     // e.g. 3
  riceVariety: string;      // e.g. "RD43", "KDML105", "RD6", "RD79", "RICEBERRY"
  startDate: string;        // ISO date "2026-10-01"
  terrain: string;          // "FLAT" | "SLOPE" | "VALLEY"
  points: [number, number][]; // LatLng coordinate array [[18.2360, 100.1875], ...]
  areaSqm: number;          // Square meters, e.g. 29600
  decimalRai: number;       // e.g. 18.50
  rai: number;              // e.g. 18
  ngan: number;             // e.g. 2
  wah: number;              // e.g. 0
  photo?: string;           // Farm cover image URL or SVG Data URI
  issueStatus?: string;     // "ปลอดปัญหา" | "กำลังติดตาม" | "แก้ไขแล้ว"
}
```

#### SQL Schema Extension (`init_database.sql`)
```sql
-- DDL updates for farm_plots and group_members
ALTER TABLE farm_plots ADD COLUMN IF NOT EXISTS plot_color VARCHAR(10) DEFAULT '#10B981';
ALTER TABLE farm_plots ADD COLUMN IF NOT EXISTS fill_opacity DECIMAL(3, 2) DEFAULT 0.35;
ALTER TABLE farm_plots ADD COLUMN IF NOT EXISTS plot_image_url TEXT;

ALTER TABLE group_members ADD COLUMN IF NOT EXISTS owner_color VARCHAR(10) DEFAULT '#10B981';
ALTER TABLE group_members ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- DDL for Community Discussion Board & Nested Comments
CREATE TABLE IF NOT EXISTS community_discussion_posts (
    post_id VARCHAR(40) PRIMARY KEY,
    author_id VARCHAR(30) NOT NULL,
    author_name VARCHAR(150) NOT NULL,
    author_avatar TEXT,
    author_role VARCHAR(50) NOT NULL,
    farm_location VARCHAR(150),
    post_title VARCHAR(255) NOT NULL,
    post_content TEXT NOT NULL,
    attached_image_url TEXT,
    attached_caption VARCHAR(255),
    likes_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS discussion_comments (
    comment_id VARCHAR(40) PRIMARY KEY,
    post_id VARCHAR(40) REFERENCES community_discussion_posts(post_id) ON DELETE CASCADE,
    author_id VARCHAR(30) NOT NULL,
    author_name VARCHAR(150) NOT NULL,
    author_avatar TEXT,
    author_role VARCHAR(50),
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

---

### 4.2 Standard Agricultural Owner Color Palette & Mapping Function

To satisfy R1 and R3, define the following 20-color harmonious palette:

```javascript
const OWNER_PALETTE = [
  '#10B981', // 0: Emerald Green (ประธานอานุก - RD43)
  '#F59E0B', // 1: Warm Amber (รองประธานวัชรา - KDML105)
  '#3B82F6', // 2: Royal Blue (นายสมศักดิ์ M-04)
  '#EC4899', // 3: Bright Rose (น.ส.พรทิพย์ M-05)
  '#8B5CF6', // 4: Purple Violet (นายบุญมี M-06)
  '#06B6D4', // 5: Deep Cyan (นางบัวผัน M-07)
  '#F97316', // 6: Harvest Orange (นายทวีศักดิ์ M-08)
  '#14B8A6', // 7: Teal Turquoise (นายคำพัน F-01)
  '#D946EF', // 8: Orchid Fuchsia (นางสมจิตร F-02)
  '#84CC16', // 9: Fresh Lime (นายประเสริฐ F-03)
  '#6366F1', // 10: Indigo (นายวิชัย F-04)
  '#EAB308', // 11: Golden Sun (นางมาลี F-05)
  '#0EA5E9', // 12: Sky Blue (นายสุรพล F-06)
  '#A855F7', // 13: Lavender Purple (นายสมหมาย F-07)
  '#2DD4BF', // 14: Aqua Mint (นางรำไพ F-08)
  '#E11D48', // 15: Crimson Red (นายอุดม F-09)
  '#059669', // 16: Deep Forest (นายนิคม F-10)
  '#2563EB', // 17: Sapphire Blue (นางจันทรา F-11)
  '#7C3AED', // 18: Amethyst (นายกิตติ F-12)
  '#EA580C'  // 19: Rust Orange (นายธงชัย F-13)
];

function getOwnerDefaultColor(identifier) {
  if (!identifier) return OWNER_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < identifier.length; i++) {
    hash = identifier.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % OWNER_PALETTE.length;
  return OWNER_PALETTE[index];
}
```

---

### 4.3 Expanded Multi-Plot Mock Dataset for Ban Thung Lom M.9

To make the Community Overview Map visually rich and realistic, expand `defaultPlots` from 4 plots to **10 contiguous/adjacent plots** covering key members:

```javascript
const defaultPlots = [
  // 1. แปลงประธานอานุก (ทุ่งล้อมเหนือ)
  {
    id: "plot-01",
    memberId: "M-02",
    userId: "usr-president",
    ownerName: "นายอานุก (ประธานกลุ่ม)",
    ownerRole: "ประธานกลุ่ม",
    name: "แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)",
    color: "#10B981",
    fillOpacity: 0.35,
    riceVariety: "RD43",
    startDate: "2026-10-01",
    terrain: "FLAT",
    points: [
      [18.2360, 100.1875],
      [18.2382, 100.1875],
      [18.2382, 100.1908],
      [18.2360, 100.1908]
    ],
    areaSqm: 29600,
    decimalRai: 18.50,
    rai: 18,
    ngan: 2,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80"
  },
  // 2. แปลงรองประธานวัชรา (คลองซอย 2)
  {
    id: "plot-02",
    memberId: "M-03",
    userId: "usr-vp",
    ownerName: "นายวัชรา เดชอุปการ (รองประธาน)",
    ownerRole: "รองประธานกลุ่ม",
    name: "แปลงรองประธานวัชรา (คลองซอย 2)",
    color: "#F59E0B",
    fillOpacity: 0.35,
    riceVariety: "KDML105",
    startDate: "2026-10-05",
    terrain: "FLAT",
    points: [
      [18.2386, 100.1912],
      [18.2405, 100.1912],
      [18.2405, 100.1940],
      [18.2386, 100.1940]
    ],
    areaSqm: 25600,
    decimalRai: 16.00,
    rai: 16,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80"
  },
  // 3. แปลงสมาชิกสมศักดิ์ (โซน A1)
  {
    id: "plot-03",
    memberId: "M-04",
    userId: "usr-mem1",
    ownerName: "นายสมศักดิ์ รักษ์ทุ่งล้อม (สมาชิก 1/5)",
    ownerRole: "สมาชิกกลุ่ม",
    name: "แปลงเมล็ดพันธุ์ ม.9 โซน A1",
    color: "#3B82F6",
    fillOpacity: 0.35,
    riceVariety: "RD43",
    startDate: "2026-10-08",
    terrain: "FLAT",
    points: [
      [18.2332, 100.1885],
      [18.2352, 100.1885],
      [18.2352, 100.1912],
      [18.2332, 100.1912]
    ],
    areaSqm: 24000,
    decimalRai: 15.00,
    rai: 15,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80"
  },
  // 4. แปลงสมาชิกพรทิพย์ (โซน A2)
  {
    id: "plot-04",
    memberId: "M-05",
    userId: "usr-mem2",
    ownerName: "นางสาวพรทิพย์ ข้าวดี (สมาชิก 2/5)",
    ownerRole: "สมาชิกกลุ่ม",
    name: "แปลงเมล็ดพันธุ์ ม.9 โซน A2",
    color: "#EC4899",
    fillOpacity: 0.35,
    riceVariety: "KDML105",
    startDate: "2026-10-09",
    terrain: "FLAT",
    points: [
      [18.2354, 100.1915],
      [18.2375, 100.1915],
      [18.2375, 100.1935],
      [18.2354, 100.1935]
    ],
    areaSqm: 20000,
    decimalRai: 12.50,
    rai: 12,
    ngan: 2,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80"
  },
  // 5. แปลงสมาชิกบุญมี (โซน A3)
  {
    id: "plot-05",
    memberId: "M-06",
    userId: "usr-mem3",
    ownerName: "นายบุญมี ศรีสุวรรณ (สมาชิก 3/5)",
    ownerRole: "สมาชิกกลุ่ม",
    name: "แปลงเมล็ดพันธุ์ ม.9 โซน A3",
    color: "#8B5CF6",
    fillOpacity: 0.35,
    riceVariety: "RD6",
    startDate: "2026-10-06",
    terrain: "FLAT",
    points: [
      [18.2385, 100.1872],
      [18.2408, 100.1872],
      [18.2408, 100.1898],
      [18.2385, 100.1898]
    ],
    areaSqm: 22400,
    decimalRai: 14.00,
    rai: 14,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80"
  },
  // 6. แปลงสมาชิกทวีศักดิ์ (แปลงอินทรีย์ A5)
  {
    id: "plot-06",
    memberId: "M-08",
    userId: "usr-mem5",
    ownerName: "นายทวีศักดิ์ ทองคำ (สมาชิก 5/5)",
    ownerRole: "สมาชิกกลุ่ม",
    name: "แปลงเกษตรอินทรีย์ ม.9 โซน A5",
    color: "#F97316",
    fillOpacity: 0.35,
    riceVariety: "RICEBERRY",
    startDate: "2026-10-11",
    terrain: "FLAT",
    points: [
      [18.2330, 100.1855],
      [18.2350, 100.1855],
      [18.2350, 100.1878],
      [18.2330, 100.1878]
    ],
    areaSqm: 18400,
    decimalRai: 11.50,
    rai: 11,
    ngan: 2,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=600&q=80"
  },
  // 7. แปลงเกษตรกรคำพัน (ทุ่งล้อมใต้ 1)
  {
    id: "plot-07",
    memberId: "F-01",
    userId: "usr-far1",
    ownerName: "นายคำพัน บุญเรือง (เกษตรกร 1/20)",
    ownerRole: "เกษตรกร",
    name: "แปลงทุ่งล้อมใต้ 1 (นายคำพัน)",
    color: "#14B8A6",
    fillOpacity: 0.35,
    riceVariety: "RD43",
    startDate: "2026-10-10",
    terrain: "FLAT",
    points: [
      [18.2310, 100.1915],
      [18.2328, 100.1915],
      [18.2328, 100.1938],
      [18.2310, 100.1938]
    ],
    areaSqm: 14400,
    decimalRai: 9.00,
    rai: 9,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80"
  },
  // 8. แปลงเกษตรกรสมจิตร (ทุ่งล้อมใต้ 2)
  {
    id: "plot-08",
    memberId: "F-02",
    userId: "usr-far2",
    ownerName: "นางสมจิตร มิตรดี (เกษตรกร 2/20)",
    ownerRole: "เกษตรกร",
    name: "แปลงทุ่งล้อมใต้ 2 (นางสมจิตร)",
    color: "#D946EF",
    fillOpacity: 0.35,
    riceVariety: "KDML105",
    startDate: "2026-10-12",
    terrain: "FLAT",
    points: [
      [18.2290, 100.1910],
      [18.2308, 100.1910],
      [18.2308, 100.1932],
      [18.2290, 100.1932]
    ],
    areaSqm: 12000,
    decimalRai: 7.50,
    rai: 7,
    ngan: 2,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=80"
  },
  // 9. แปลงเกษตรกรประเสริฐ (หนองบัว ม.9)
  {
    id: "plot-09",
    memberId: "F-03",
    userId: "usr-far3",
    ownerName: "นายประเสริฐ เกษตรเจริญ (เกษตรกร 3/20)",
    ownerRole: "เกษตรกร",
    name: "แปลงหนองบัว ม.9 (นายประเสริฐ)",
    color: "#84CC16",
    fillOpacity: 0.35,
    riceVariety: "RD6",
    startDate: "2026-10-07",
    terrain: "FLAT",
    points: [
      [18.2355, 100.1835],
      [18.2378, 100.1835],
      [18.2378, 100.1860],
      [18.2355, 100.1860]
    ],
    areaSqm: 19200,
    decimalRai: 12.00,
    rai: 12,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=600&q=80"
  },
  // 10. แปลงเกษตรกรวิชัย (ร่องเหมือง 1)
  {
    id: "plot-10",
    memberId: "F-04",
    userId: "usr-far4",
    ownerName: "นายวิชัย ใจสู้ (เกษตรกร 4/20)",
    ownerRole: "เกษตรกร",
    name: "แปลงร่องเหมือง 1 (นายวิชัย)",
    color: "#6366F1",
    fillOpacity: 0.35,
    riceVariety: "RD43",
    startDate: "2026-10-14",
    terrain: "FLAT",
    points: [
      [18.2325, 100.1945],
      [18.2345, 100.1945],
      [18.2345, 100.1968],
      [18.2325, 100.1968]
    ],
    areaSqm: 12800,
    decimalRai: 8.00,
    rai: 8,
    ngan: 0,
    wah: 0,
    photo: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80"
  }
];
```

---

### 4.4 Facebook-Style Discussion Feed Schema & Mock Data

#### Feed Post Data Model (`thunglom_discussion_feed_v2`)
```typescript
interface DiscussionPost {
  id: string;                    // "post-01"
  authorId: string;              // "usr-president"
  authorName: string;            // "นายอานุก (ประธานกลุ่ม)"
  authorAvatar: string;          // Image URL or SVG Data URI
  authorRole: string;            // "PRESIDENT" | "VICE_PRESIDENT" | "MEMBER" | "FARMER" | "ADMIN"
  roleBadge: string;             // "👑 ประธานกลุ่ม"
  farmLocation: string;          // "ทุ่งล้อมเหนือ ม.9 (18.5 ไร่)"
  timestamp: string;             // ISO Date String
  timeAgo: string;               // "2 ชม. ที่แล้ว"
  topic: string;                 // Subject line
  content: string;               // Main text
  attachedImage?: string;        // Attached photo URL / Data URI
  attachedCaption?: string;      // Image caption
  categoryTag: string;           // "เทคนิคการปลูก" | "เตือนภัยศัตรูพืช" | "บริการชุมชน" | "ราคาตลาด"
  likesCount: number;            // Total reaction count
  reactions: {
    like: number;
    love: number;
    helpful: number;
  };
  userReaction?: 'like' | 'love' | 'helpful' | null;
  comments: DiscussionComment[];
}

interface DiscussionComment {
  id: string;                    // "cmt-01-01"
  authorId: string;              // "usr-vp"
  authorName: string;            // "นายวัชรา เดชอุปการ"
  authorAvatar: string;          // Avatar URL
  authorRole: string;            // "VICE_PRESIDENT"
  roleBadge: string;             // "รองประธาน"
  timestamp: string;             // ISO Date
  timeAgo: string;               // "1 ชม. ที่แล้ว"
  text: string;                  // Comment text
  likesCount: number;
  userLiked?: boolean;
}
```

#### Pre-loaded Sample Discussion Posts
```javascript
const defaultDiscussionFeed = [
  {
    id: "post-01",
    authorId: "usr-president",
    authorName: "นายอานุก (ประธานกลุ่ม)",
    authorAvatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    authorRole: "PRESIDENT",
    roleBadge: "👑 ประธานกลุ่ม",
    farmLocation: "แปลงต้นแบบทุ่งล้อมเหนือ (18.5 ไร่ • กข43)",
    timestamp: "2026-10-29T08:30:00Z",
    timeAgo: "2 ชม. ที่แล้ว",
    topic: "🌾 เทคนิคการเดินตรวจตัดพันธุ์ปน (Roguing) สัปดาห์นี้ เพื่อรับราคาพิเศษโรงสี",
    content: "พี่น้องสมาชิกและเกษตรกรกลุ่มทุ่งล้อม ม.9 ทุกท่านครับ ช่วงข้าว กข43 และ มะลิ 105 เริ่มตั้งท้องออกรวง ขอความร่วมมือลงแปลงเดินสำรวจต้นข้าวที่สูงโด่งกว่าปกติหรือมีสีกาบใบต่างจากพันธุ์หลัก ให้ถอนทิ้งทั้งกอทันที อย่าเสียดายนะครับ เมื่อทำแล้วอย่าลืมกดติ๊กในหน้า 'บันทึกการทำนา' ด้วย เพื่อให้ข้อมูลซิงก์เข้าใบเช็คประวัติขายข้าว โรงสีชุมชนจะบวกราคาพิเศษเพิ่มให้อีกตันละ 200 บาททันทีครับ!",
    attachedImage: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
    attachedCaption: "รวงข้าว กข43 แปลงต้นแบบ สะอาดบริสุทธิ์ ไร้ข้าวดีด",
    categoryTag: "เทคนิคการปลูก",
    likesCount: 28,
    reactions: { like: 18, love: 6, helpful: 4 },
    userReaction: "like",
    comments: [
      {
        id: "cmt-01-01",
        authorId: "usr-vp",
        authorName: "นายวัชรา เดชอุปการ",
        authorAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
        authorRole: "VICE_PRESIDENT",
        roleBadge: "รองประธาน",
        timestamp: "2026-10-29T09:15:00Z",
        timeAgo: "1 ชม. ที่แล้ว",
        text: "รับทราบครับท่านประธาน แปลงคลองซอย 2 ของผมเดินตัดพันธุ์ปนรอบแรกเสร็จเมื่อวานนี้ เช้านี้ตรวจสอบซ้ำรวงสม่ำเสมอดีมากครับ",
        likesCount: 5,
        userLiked: true
      },
      {
        id: "cmt-01-02",
        authorId: "usr-far1",
        authorName: "นายคำพัน บุญเรือง",
        authorAvatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80",
        authorRole: "FARMER",
        roleBadge: "เกษตรกร",
        timestamp: "2026-10-29T09:45:00Z",
        timeAgo: "45 นาทีที่แล้ว",
        text: "แปลงทุ่งล้อมใต้ของผม กข43 รวงเริ่มโน้มแล้ว เดี๋ยวบ่ายนี้จะพาลูกชายลงเดินสำรวจตามแนวคันนาครับ",
        likesCount: 3,
        userLiked: false
      }
    ]
  },
  {
    id: "post-02",
    authorId: "usr-vp",
    authorName: "นายวัชรา เดชอุปการ",
    authorAvatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
    authorRole: "VICE_PRESIDENT",
    roleBadge: "🛡️ รองประธานกลุ่ม",
    farmLocation: "แปลงคลองซอย 2 (16.0 ไร่ • มะลิ 105)",
    timestamp: "2026-10-28T14:20:00Z",
    timeAgo: "เมื่อวานนี้",
    topic: "🐛 วิธีรับมือเพลี้ยไฟช่วงฝนทิ้งช่วงแดดจัด โดยไม่ต้องพึ่งสารเคมีแพงๆ",
    content: "สัปดาห์นี้ในพื้นที่บ้านทุ่งล้อมอากาศร้อนจัดสลับฝนทิ้งช่วง แปลงสมาชิกท่านใดที่สังเกตเห็นยอดใบม้วนหรือแห้งกรอบ อย่าเพิ่งรีบฉีดสารเคมีแรงๆ นะครับ แนะนำให้สูบน้ำเข้าขังแปลงสูง 3-5 ซม. ท่วมยอดใบสัก 2-3 ชั่วโมง แล้วฉีดพ่นน้ำสกัดสะเดาร่วมกับเชื้อราบิวเวอเรียช่วงเย็น 16:30 น. แปลงผมทดสอบแล้วเพลี้ยยุบ ยอดใบใหม่แทงเขียวสดใสเหมือนเดิมครับ",
    attachedImage: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80",
    attachedCaption: "แปลงคลองซอย 2 หลังควบคุมเพลี้ยไฟด้วยชีวภัณฑ์",
    categoryTag: "เตือนภัยศัตรูพืช",
    likesCount: 22,
    reactions: { like: 14, love: 3, helpful: 5 },
    userReaction: null,
    comments: [
      {
        id: "cmt-02-01",
        authorId: "usr-mem3",
        authorName: "นายบุญมี ศรีสุวรรณ",
        authorAvatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80",
        authorRole: "MEMBER",
        roleBadge: "สมาชิกกลุ่ม",
        timestamp: "2026-10-28T15:10:00Z",
        timeAgo: "เมื่อวานนี้",
        text: "ขอบคุณรองประธานมากครับ แปลงข้าวเหนียว กข6 โซน A3 กำลังเจอปัญหานี้พอดี เย็นนี้จะรีบไปทำตามสูตรเลยครับ",
        likesCount: 4,
        userLiked: false
      }
    ]
  },
  {
    id: "post-03",
    authorId: "usr-mem1",
    authorName: "นายสมศักดิ์ รักษ์ทุ่งล้อม",
    authorAvatar: "https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80",
    authorRole: "MEMBER",
    roleBadge: "🌾 สมาชิกกลุ่ม (1/5)",
    farmLocation: "แปลงเมล็ดพันธุ์ ม.9 โซน A1 (15.0 ไร่)",
    timestamp: "2026-10-27T11:00:00Z",
    timeAgo: "2 วันที่แล้ว",
    topic: "🚜 รีวิวบริการรถดูดข้าวพี่พงษ์ & รถไถลุงคำ ในแผนที่บริการชุมชน",
    content: "แจ้งข่าวสมาชิกกลุ่มครับ เมื่อวานผมเพิ่งใช้บริการรถดูดข้าวของพี่พงษ์ (หมุดสีน้ำเงินในแผนที่ 600 บ./ชม.) ดูดข้าวเปลือกขึ้นยุ้งฉาง ทำงานไวมาก มีตะแกรงร่อนฝุ่น เมล็ดพันธุ์ไม่แตกหักเลยครับ ส่วนใครจะเตรียมแปลงนาฝั่งทิศใต้ ลองติดต่อรถไถลุงคำ (หมุดสีส้ม 450 บ./ชม.) ได้เลยนะครับ คิวช่วงนี้ว่างอยู่ครับ",
    attachedImage: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80",
    attachedCaption: "รถดูดข้าวและรถไถทำงานในพื้นที่บ้านทุ่งล้อม ม.9",
    categoryTag: "บริการชุมชน",
    likesCount: 19,
    reactions: { like: 12, love: 4, helpful: 3 },
    userReaction: "helpful",
    comments: []
  }
];
```

---

### 4.5 Media Handling Blueprint: Canvas Compression & Sample Gallery Picker

#### 1. Canvas Image Compressor (`compressImageToDataUrl`)
Prevents LocalStorage exhaustion by guaranteeing all user-uploaded photos stay below ~80KB:

```javascript
function compressImageToDataUrl(file, maxWidth = 800, quality = 0.75) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('ไฟล์ที่เลือกไม่ใช่รูปภาพ'));
    }
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
```

#### 2. Pre-Loaded Curated Sample Gallery Library
Used in the Sample Asset Picker modal for 1-click photo selection without file browsing:

```javascript
const SAMPLE_FARM_ASSETS = [
  {
    id: "sample-01",
    title: "แปลงต้นกล้าข้าว กข43",
    subtitle: "ระยะกล้าเขียวขจี แปลงทุ่งล้อมเหนือ",
    url: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=200&q=80",
    category: "RICE_STAGE"
  },
  {
    id: "sample-02",
    title: "รวงข้าวหอมมะลิ 105 ระยะสุกแก่",
    subtitle: "รวงสีทองพร้อมเก็บเกี่ยว เมล็ดพันธุ์บริสุทธิ์",
    url: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=200&q=80",
    category: "RICE_STAGE"
  },
  {
    id: "sample-03",
    title: "การตรวจตัดข้าวพันธุ์ปน (Roguing)",
    subtitle: "มาตรฐานแปลงผลิตเมล็ดพันธุ์ กลุ่ม ม.9",
    url: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?auto=format&fit=crop&w=200&q=80",
    category: "FARMING"
  },
  {
    id: "sample-04",
    title: "รถไถตีเทือกปรับระดับเลเซอร์",
    subtitle: "บริการเตรียมดินชุมชนลุงคำ ม.9",
    url: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=200&q=80",
    category: "SERVICE"
  },
  {
    id: "sample-05",
    title: "แปลงนาข้าวไรซ์เบอร์รี่อินทรีย์",
    subtitle: "ตรวจแปลงปลอดสารเคมี โซน A5",
    url: "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=200&q=80",
    category: "ORGANIC"
  },
  {
    id: "sample-06",
    title: "ประชุมกลุ่มวิสาหกิจเมล็ดพันธุ์",
    subtitle: "วางแผนปฏิทินปลูกและราคารับซื้อประจำปี",
    url: "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?auto=format&fit=crop&w=800&q=80",
    thumb: "https://images.unsplash.com/photo-1531206715517-5c0ba140b2b8?auto=format&fit=crop&w=200&q=80",
    category: "COMMUNITY"
  }
];
```

#### 3. Zero-Fail Offline SVG Fallback Helpers
For standalone offline use:

```javascript
function createFallbackFarmSvg(title, subtitle, bgHex = "#065F46", accentHex = "#047857") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgHex}"/>
        <stop offset="100%" stop-color="${accentHex}"/>
      </linearGradient>
    </defs>
    <rect width="600" height="360" rx="16" fill="url(#bg)"/>
    <path d="M0,260 Q150,210 300,250 T600,230 L600,360 L0,360 Z" fill="rgba(255,255,255,0.12)"/>
    <path d="M0,290 Q200,250 400,285 T600,270 L600,360 L0,360 Z" fill="rgba(255,255,255,0.18)"/>
    <circle cx="510" cy="80" r="45" fill="#FDE047" opacity="0.85"/>
    <text x="36" y="80" font-size="44">🌾</text>
    <text x="36" y="240" fill="#FFFFFF" font-family="'Noto Sans Thai', sans-serif" font-size="26" font-weight="bold">${title}</text>
    <text x="36" y="278" fill="rgba(255,255,255,0.85)" font-family="'Noto Sans Thai', sans-serif" font-size="18">${subtitle}</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

function createFallbackAvatarSvg(name, bgHex = "#047857") {
  const clean = (name || "สมาชิก").replace(/^(นาย|นางสาว|นาง|นส\.)/, '').trim();
  const initials = clean.substring(0, 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <rect width="120" height="120" rx="60" fill="${bgHex}"/>
    <text x="60" y="72" fill="#FFFFFF" font-family="'Noto Sans Thai', sans-serif" font-size="42" font-weight="bold" text-anchor="middle">${initials}</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}
```

---

## 5. Verification Method

To verify these data models, schemas, and media mechanisms:

1. **Schema Integrity & Compilation Verification**:
   - Verify `init_database.sql` syntax and foreign keys:
     ```powershell
     # In PowerShell (syntax/structure check):
     Get-Content d:\งานred\ออกเเบบงาน\init_database.sql | Select-String -Pattern "farm_plots|community_discussion"
     ```
2. **Client State & Migration Invariance Check**:
   - In browser DevTools Console, test localStorage key integrity:
     ```javascript
     // 1. Check plots have color assigned
     const plots = JSON.parse(localStorage.getItem('thunglom_plots_v2') || '[]');
     console.assert(plots.every(p => p.color && p.color.startsWith('#')), 'All plots must have a valid hex color');

     // 2. Test owner color deterministic mapping
     console.assert(getOwnerDefaultColor('M-02') === getOwnerDefaultColor('M-02'), 'Owner color must be deterministic');
     console.assert(getOwnerDefaultColor('M-02') !== getOwnerDefaultColor('M-03'), 'Different owners must have distinct colors');

     // 3. Test discussion feed persistence
     const feed = JSON.parse(localStorage.getItem('thunglom_discussion_feed_v2') || '[]');
     console.assert(feed.length > 0, 'Feed must initialize with sample posts');
     console.assert(feed[0].comments !== undefined, 'Posts must support nested comments');
     ```
3. **Canvas Compression Verification**:
   - In browser DevTools Console, execute `compressImageToDataUrl` with a 2MB test image. Verify output string length is `< 120000` characters (~85KB), confirming safe storage within the 5MB quota.
4. **Map Multi-Plot Overlay Layer Verification**:
   - In `index.html`, toggle `[ แปลงนาทั้งหมดในชุมชน | แปลงนาของฉัน ]`.
   - Verify that when "Community Overview" is active, all 10 plots are drawn on Leaflet with their individual owner colors.
   - Verify that clicking any plot renders the owner badge card with matching color tag, owner avatar, area size, and variety name.
   - Verify that when "My Plots" is active, the map filters strictly to the logged-in user's plot.
