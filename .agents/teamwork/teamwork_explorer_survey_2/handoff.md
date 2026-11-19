# Architectural Survey & Handoff Report: Community & Client-Side Storage Architecture

**Author**: `teamwork_explorer_survey_2` (Read-only Investigation)  
**Target Audience**: Orchestrator, Builder Agents (`cavecrew-builder`, `teamwork_builder_...`)  
**Workspace**: `d:\งานred\ออกเเบบงาน`  
**Date**: 2026-10-29  

---

## 1. Observation

### 1.1 Direct Codebase Observations & Exact Locations

1. **Authentication and Session Management (`js/auth.js`)**:
   - **Active Session Storage**: Stored at line 10 via `localStorage.getItem('thunglom_current_user_v2')`.
   - **Explicit Logout Guard**: Checked at line 27 via `sessionStorage.getItem('thunglom_explicit_logout') === 'true'`. When explicit logout occurs (`handleLogout()`, line 191), `thunglom_explicit_logout` is set and `thunglom_current_user_v2` is cleared.
   - **Auto-Login Fallback**: If no user is logged in and explicit logout was not flagged, lines 31-32 default the session to President Anuk (`registeredUsers[1] || registeredUsers[0]`).
   - **Roles Hierarchy**: Lines 39-48 define 5 distinct roles:
     - `'ADMIN'` → `'แอดมินระบบ'`
     - `'PRESIDENT'` → `'ประธานกลุ่ม (อานุก)'`
     - `'VICE_PRESIDENT'` → `'รองประธาน (วัชรา)'`
     - `'MEMBER'` → `'สมาชิกกลุ่ม (5 คน)'`
     - `'FARMER'` → `'เกษตรกร (20 คน)'`
   - **User Switching**: Line 70 defines `switchUserRoleQuick(roleKey)`, which finds a user matching the role, writes to `thunglom_current_user_v2`, and refreshes the header UI.
   - **Header UI Update**: Lines 50-67 update `#headerUserName`, `#headerUserEmail`, `#headerAvatar` (2-letter abbreviation), and `#headerUserRoleText`.

2. **Central State & Storage Initialization (`js/data.js`)**:
   - **User Accounts (`defaultUsers`)**: Lines 29-85 define 5 default user accounts (`usr-admin`, `usr-president`, `usr-vp`, `usr-mem1`, `usr-far1`).
   - **Personnel Roster (`defaultCommunityRoster`)**: Lines 160-322 define the full 28-person roster (1 Admin `M-01`, 2 Board Members `M-02` Anuk and `M-03` Watchara, 5 Members `M-04`–`M-08`, and 20 Farmers `F-01`–`F-20`). Each record includes `id`, `code` (e.g. `TL-PRE-01`), `name`, `roleGroup` (`'ADMIN'`, `'BOARD'`, `'MEMBER'`, `'FARMER'`), `roleTitle`, `phone`, `rai`, `ngan`, `decimalRai`, `riceVariety`, `plotName`, `historySummary`, `issueStatus`, `issueDetail`, and `verifiedForSale`.
   - **Plots (`defaultPlots`)**: Lines 328-413 define the starter GIS polygons linked to members via `memberId` (`M-02`, `M-03`, `M-04`, `F-01`).
   - **Knowledge Sharing Posts (`defaultKnowledgePosts`)**: Lines 603-631 contain 3 starter posts:
     ```javascript
     {
       id: "post-01",
       author: "นายอานุก (ประธานกลุ่ม)",
       roleBadge: "ประธานกลุ่ม",
       date: "28 ต.ค. 2569",
       topic: "เทคนิคการถอนพันธุ์ปน (Roguing) เพื่อให้ขายข้าวได้ราคาพิเศษ",
       content: "...",
       likes: 24
     }
     ```
   - **LocalStorage v2 Keys Master Inventory (`initLocalStorage()`, lines 674-755)**:
     | LocalStorage Key | In-Memory Variable | Initial Seed | Description |
     |---|---|---|---|
     | `thunglom_current_user_v2` | `currentUser` | `registeredUsers[1]` | Active user session JSON |
     | `thunglom_users_v2` | `registeredUsers` | `defaultUsers` (5 accounts) | Registered user credentials & profiles |
     | `thunglom_plots_v2` | `userPlots` | `defaultPlots` (4 plots) | Polygon coordinates, area, owner |
     | `thunglom_active_plot_v2` | `activePlotId` | `"plot-01"` | Selected active plot ID string |
     | `thunglom_roster_v2` | `communityRoster` | `defaultCommunityRoster` | 28 community personnel records |
     | `thunglom_pins_v2` | `mapPins` | `defaultMapPins` (5 pins) | Mills, tractors, suction trucks |
     | `thunglom_logs_v2` | `activityLogs` | `defaultActivityLogs` | Farming activity checklist |
     | `thunglom_issues_v2` | `cropIssues` | `defaultCropIssues` | Problem log & resolution |
     | `thunglom_posts_v2` | `knowledgePosts` | `defaultKnowledgePosts` | Community discussion posts |
     | `thunglom_market_v2` | `riceMarketData` | `defaultRiceMarket` | RD43, KDML105, RD6, RD79, Riceberry |
   - **Saving State (`saveAllState()`, lines 762-770)**: Persists `userPlots`, `communityRoster`, `mapPins`, `activityLogs`, `cropIssues`, `knowledgePosts`, and `riceMarketData` back to their respective `thunglom_*_v2` keys in `localStorage`.

3. **Existing `community.html` and `js/community.js`**:
   - `community.html` currently functions as a **Personnel Roster and Farm Checker**:
     - Metric summary boxes: Total Rai (261.0 ไร่), Member count (5 คน), Farmer count (20 คน).
     - Organization personnel cards: 5 boxes summarizing President Anuk, VP Watchara, 5 Members, 20 Farmers, and Admin.
     - Role filter pills (`#btnRosterFilter_*`): `ALL`, `BOARD`, `MEMBER`, `FARMER`, `ADMIN`.
     - Search input (`onSearchRosterInput`) and HTML table (`#communityTableBody`) rendering 28 rows.
     - Individual history modal (`openMemberHistoryModal()`).
     - Excel/CSV exporter (`exportCommunityCSV()`).
   - `community.html` **currently lacks any social or discussion feed interface** — all existing discussion post rendering is in `checklists.html` (lines 257-320 of `js/checklist.js`).

4. **Existing Discussion Handling in `js/checklist.js`**:
   - Lines 259-282: `renderKnowledgeSharingSection()` renders posts into `#knowledgePostsContainer`.
   - Lines 284-311: `addNewKnowledgePost(event)` appends a new post using `newPostTopic` and `newPostContent`, stamped with `currentUser.fullName` and `likes: 1`, then prepends to `knowledgePosts` and calls `saveAllState()`.
   - Lines 313-320: `likeKnowledgePost(postId)` increments `post.likes += 1` and calls `saveAllState()`.
   - Notice: Comments, image attachments, toggleable user like states, and detailed author profile badges (avatars, farm locations) are currently not supported.

5. **Visual Styling & Assets (`css/styles.css`, Tailwind, Lucide)**:
   - Fonts: `'Noto Sans Thai'`, `'Plus Jakarta Sans'`, and display font `'Chakra Petch'`.
   - Color palette: Brand forest `#064e3b`, Emerald `#047857`, Amber harvest `#b45309`, Warm background `#faf9f5`, Card surface `#ffffff` with `.agri-card`.
   - Icons: Loaded via `unpkg.com/lucide@latest` (e.g. `thumbs-up`, `message-circle`, `share-2`, `image`, `send`, `user`, `tag`).
   - Media: In `js/data.js`, `createPinPhotoSvg()` creates inline SVG Data URLs (`data:image/svg+xml;utf8,...`); in `js/gis.js`, `handlePinPhotoUpload()` reads local files via `FileReader.readAsDataURL()`. There are no external asset folders for images.

---

## 2. Logic Chain

```
[Observation 1: LocalStorage has 'thunglom_posts_v2' backed by 'knowledgePosts' in data.js]
  │
  ├──> [Deduction 1: We must maintain 'thunglom_posts_v2' as the single source of truth for discussion posts]
  │      - Modifying or renaming this key would break cross-page consistency with checklists.html.
  │      - Upgrading the schema of objects inside 'knowledgePosts' ensures compatibility across all pages.
  │
[Observation 2: User model in auth.js tracks currentUser; 28 members are in communityRoster]
  │
  ├──> [Deduction 2: Profile information (Name, Role, Farm Location, Avatar) can be dynamically unified]
  │      - currentUser provides active user ID, email, role, and fullName.
  │      - communityRoster provides plotName (farm location), riceVariety, and memberCode.
  │      - A helper function `getUserProfileMeta(userIdOrName)` can cross-reference both datasets.
  │
[Observation 3: Requirement R2 demands Facebook-style discussion feed in community.html]
  │
  ├──> [Deduction 3: community.html must be redesigned to feature the Facebook-style Feed as its primary view]
  │      - The existing 28-member roster and CSV export are valuable and must not be discarded.
  │      - Coexistence Strategy: Introduce a clean top-level view toggle (Tab 1: "กระดานสนทนาชุมชน (Facebook Feed)", Tab 2: "ทำเนียบไร่นาสมาชิก (28 คน) & ตัวเช็คประวัติ").
  │      - This satisfies R2 completely while ensuring 100% regression safety for existing features.
  │
[Observation 4: Requirement R2 & R4 require image attachments, mock avatars, and realistic sample photos]
  │
  ├──> [Deduction 4: Media persistence requires size discipline to respect LocalStorage quota (~5MB ceiling)]
  │      - Storing uncompressed 4MB camera uploads directly in LocalStorage will throw `QuotaExceededError`.
  │      - Solution: An in-browser Canvas resizer (max 800px width/height, 0.75 quality JPEG) compresses uploads to ~40–60KB before saving as Data URL.
  │      - Additionally, a curated preset gallery of agricultural images (paddy field, golden ears, pest roguing, tractor, harvester) allows 1-click sample image selection.
```

---

## 3. Caveats

1. **LocalStorage Capacity**: Browsers enforce a strict 5MB to 10MB quota per origin. All attached images must be compressed before writing to `thunglom_posts_v2`. Uncompressed raw camera files will exhaust storage.
2. **Tab Synchronization**: If a user creates a post in one browser tab, other open tabs will only reflect the change upon refresh unless a `window.addEventListener('storage', ...)` listener or reactive polling is implemented.
3. **Mock Identity Scope**: In this client-side demo, all 5 core users use password `"password123"`. The quick account switcher is intended for reviewers to simulate multi-user conversations (e.g. President posts, VP comments, Farmer asks).

---

## 4. Conclusion & Recommended Architecture

### 4.1 Upgraded Data Models

#### 4.1.1 Enhanced Post Model (`thunglom_posts_v2`)
Each element in `knowledgePosts` should conform to this extended specification:

```typescript
interface CommunityPost {
  id: string;               // e.g. "post-01", "post-" + Date.now()
  authorId: string;         // e.g. "usr-president", "usr-vp", "M-02"
  author: string;           // Display name e.g. "นายอานุก"
  authorRole: string;       // "PRESIDENT" | "VICE_PRESIDENT" | "MEMBER" | "FARMER" | "ADMIN"
  roleBadge: string;        // "ประธานกลุ่ม" | "รองประธาน" | "สมาชิกกลุ่ม (1/5)" | "เกษตรกร (1/20)"
  farmLocation: string;     // e.g. "ทุ่งล้อมเหนือ ม.9 (แปลงต้นแบบ 18.5 ไร่)"
  authorAvatar: string;     // Data URL, SVG, or high-res portrait URL
  date: string;             // Display date e.g. "28 ต.ค. 2569 • 09:30 น."
  timestamp: number;        // Epoch millis for sorting (Date.now())
  category: string;         // "เมล็ดพันธุ์ & เทคนิค" | "โรคและศัตรูพืช" | "ราคา & ตลาด" | "เครื่องจักร" | "ประกาศกลุ่ม"
  topic?: string;           // Legacy topic title support for checklists.html compatibility
  content: string;          // Main post text body
  image?: string | null;    // Attached photo (Compressed Data URL or curated preset URL)
  likes: number;            // Total like count
  likedBy: string[];        // Array of user IDs who liked (e.g. ["usr-president", "usr-vp"])
  comments: CommunityComment[]; // Threaded comments
}

interface CommunityComment {
  id: string;               // e.g. "comment-" + Date.now()
  authorId: string;         // User ID of commenter
  author: string;           // Display name
  authorRole: string;       // Role identifier
  roleBadge: string;        // Badge string
  farmLocation: string;     // e.g. "คลองซอย 2 ม.9"
  authorAvatar: string;     // Avatar Data URL or SVG
  content: string;          // Comment text body
  date: string;             // Thai formatted timestamp
  timestamp: number;        // Epoch millis
  likes: number;            // Comment like count
  likedBy: string[];        // User IDs who liked comment
}
```

#### 4.1.2 Backward Compatibility & Sanitization
In `js/data.js` inside `initLocalStorage()`:
```javascript
// Ensure existing posts in localStorage receive defaults without crashing:
knowledgePosts.forEach(post => {
  if (!Array.isArray(post.comments)) post.comments = [];
  if (!Array.isArray(post.likedBy)) post.likedBy = [];
  if (!post.farmLocation) post.farmLocation = "บ้านทุ่งล้อม ม.9";
  if (!post.category) post.category = "เมล็ดพันธุ์ & เทคนิค";
  if (!post.authorAvatar) post.authorAvatar = getFarmerAvatar(post.authorRole || 'FARMER');
  if (typeof post.likes !== 'number') post.likes = 0;
});
```

---

### 4.2 UI/UX Architecture Map for `community.html`

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ TOP APP NAVIGATION BAR (Sticky, Header, Current User Avatar & Logout)        │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
┌──────────────────────────────────────────────────────────────────────────────┐
│ QUICK ACCOUNT SWITCHER BAR (Simulate Multi-User Dialogue with 1 Click)       │
│ [👑 ประธาน: อานุก]  [🛡️ รองประธาน: วัชรา]  [🌾 สมาชิก: สมศักดิ์]  [👨‍🌾 เกษตรกร: คำพัน]  │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
┌──────────────────────────────────────────────────────────────────────────────┐
│ VIEW NAVIGATION TABS                                                         │
│ [📰 กระดานสนทนาชุมชน (Facebook Feed)]      [👥 ทำเนียบไร่นาสมาชิก (28 คน)]     │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
     ┌────────────────────────────────┴────────────────────────────────┐
     ▼ (Tab 1 Active)                                                  ▼ (Tab 2 Active)
┌───────────────────────────────────────────┐             ┌─────────────────────────┐
│ 1. CREATE POST CARD (Facebook-style)      │             │ 1. Total Metrics & 5    │
│    - Current user avatar & role badge     │             │    Personnel Boxes      │
│    - "คุณกำลังคิดอะไรอยู่?..." Textarea   │             │ 2. Category Filter Pills│
│    - Category selector pills              │             │ 3. Search & 28-Member   │
│    - Media attachment bar:                │             │    Table with History & │
│      [📷 แนบรูปภาพ] [🖼️ เลือกภาพตัวอย่าง] │             │    Sale Check Buttons   │
│    - Live Image Preview with remove (✕)   │             │ 4. Excel CSV Exporter   │
│    - [ โพสต์สู่ชุมชน ] Action Button     │             └─────────────────────────┘
├───────────────────────────────────────────┤
│ 2. FEED FILTER & SEARCH BAR               │
│    - Search posts by keyword or author    │
│    - Category chips (ทั้งหมด, เมล็ดพันธุ์, │
│      โรคข้าว, เครื่องจักร, ประกาศกลุ่ม)   │
│    - Sort by: "ล่าสุด" vs "ยอดนิยม"      │
├───────────────────────────────────────────┤
│ 3. INTERACTIVE FEED STREAM (Post Cards)   │
│    ┌─────────────────────────────────┐    │
│    │ POST CARD #1 (e.g. Anuk)        │    │
│    │ - Author Avatar + Role Badge    │    │
│    │ - Farm Location & Timestamp     │    │
│    │ - Category Tag                  │    │
│    │ - Post Content & Topic          │    │
│    │ - High-Res Image (Click to Zoom)│    │
│    │ - Engagement Stats (👍 24, 💬 3) │    │
│    │ - Action Buttons:               │    │
│    │   [👍 ถูกใจ] [💬 แสดงความเห็น] │    │
│    │   [🔗 แชร์ลิงก์]                │    │
│    │ ─────────────────────────────── │    │
│    │ COMMENTS SECTION:               │    │
│    │ • Comment 1 (Watchara + Avatar) │    │
│    │ • Comment 2 (Khampan + Avatar)  │    │
│    │ • Write Comment Input Box + Send│    │
│    └─────────────────────────────────┘    │
└───────────────────────────────────────────┘
```

---

### 4.3 Realistic Mock Image Presets & Farmer Avatars

To satisfy Requirement R4, the implementation should incorporate:

1. **Pre-Loaded Sample Rice Farm Images**:
   - `PADDY_GREEN`: Lush green rice field during vegetative stage
   - `RICE_EARS_GOLD`: Close-up of golden ripe panicles ready for harvest
   - `ROGUING_INSPECTION`: Farmer inspecting purity and removing off-types (Roguing)
   - `DISEASE_LEAF_BLAST`: Close-up leaf examination for brown spot / blast diagnosis
   - `TRACTOR_FIELD`: Tractor with rotary tiller leveling soil with laser guide
   - `SUCTION_TRUCK`: Community high-pressure grain suction truck in operation
   *Implementation Note*: Provide both high-fidelity SVG vector illustration Data URLs and verified Unsplash direct CDN photography URLs, guaranteeing fallback display without network dependence.

2. **Farmer Role Avatars**:
   - Distinct, colorful border badges around avatars:
     - President: Amber gold `#d97706` ring with `👑` crown indicator
     - Vice President: Emerald green `#059669` ring with `🛡️` shield indicator
     - Member: Teal blue `#0d9488` ring with `🌾` rice stalk indicator
     - Farmer: Sky blue `#0284c7` ring with `👨‍🌾` farmer indicator
     - Admin: Slate dark `#334155` ring with `⚙️` gear indicator

---

### 4.4 Client-Side Image Resizer Specification

To prevent LocalStorage overflow, any user-uploaded image must pass through a lightweight canvas downscaler before being stored:

```javascript
function compressImageFile(file, maxWidth = 800, maxHeight = 600, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
```

---

## 5. Verification Method

To verify the completed community feed implementation independently:

1. **Feed Rendering Test**:
   - Open `community.html` in browser.
   - Verify that starter posts from `defaultKnowledgePosts` render as Facebook-styled cards containing:
     - Author avatar image
     - Author name and role badge (e.g. `👑 ประธานกลุ่ม`)
     - Farm location (e.g. `📍 ทุ่งล้อมเหนือ ม.9`)
     - Date/time stamp
     - Formatted text body
     - Attached crop image preview
     - Reaction stats and comment list

2. **Post Creation & Persistence Test**:
   - Write a new post in the Create Post card.
   - Click "🖼️ เลือกภาพตัวอย่าง" and pick a sample farm image.
   - Select a category (e.g. "โรคและศัตรูพืช") and click "โพสต์สู่ชุมชน".
   - Confirm the new post appears immediately at the top of the feed with the active user's avatar and farm location.
   - Refresh the browser page (`F5`) and verify the post persists from LocalStorage (`thunglom_posts_v2`).

3. **Reactions (Likes) Toggle Test**:
   - Click the "👍 ถูกใจ" button on any post.
   - Verify the like counter increments and button enters active state.
   - Click "👍 ถูกใจ" again and verify counter decrements (unlike toggle).
   - Verify state persists across page reload.

4. **Comments & Replies Test**:
   - In the comment input box under a post, type: `"ทดสอบแสดงความคิดเห็นจากเกษตรกร"` and click "ส่ง".
   - Verify the comment appears immediately with the commenter's avatar, name, and farm location.
   - Verify the post's comment count increments by 1.
   - Refresh the page and confirm the comment remains under the post.

5. **Multi-User Role Switching Test**:
   - Click "สลับผู้ใช้งาน: 🛡️ รองประธาน (วัชรา)" in the quick switch bar.
   - Post a comment on the same post.
   - Verify the comment displays Vice President Watchara's name, badge, and farm location (`คลองซอย 2 ม.9`).

6. **Regression Proofing**:
   - Click the "👥 ทำเนียบไร่นาสมาชิก (28 คน)" tab in `community.html`.
   - Confirm all 28 rows, group filter buttons, search input, member history modal, and CSV export function without errors.
   - Navigate to `checklists.html` and verify `renderKnowledgeSharingSection()` continues to function without console errors.

7. **Invalidation Conditions**:
   - Any `QuotaExceededError` thrown when uploading images.
   - Disappearance of posts or comments upon browser reload.
   - Missing author role badge, avatar, or farm location on posts/comments.
   - Broken links or JavaScript errors on `community.html`, `index.html`, or `checklists.html`.
