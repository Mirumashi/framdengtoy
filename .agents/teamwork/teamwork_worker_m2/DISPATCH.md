## 2026-10-29T14:45:26Z
You are teamwork_worker_m2, an implementation worker agent.
Your working directory is: d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_worker_m2

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A teamwork_auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

MANDATORY INSTRUCTIONS:
1. You MUST read d:\งานred\ออกเเบบงาน\.agents\teamwork\ORIGINAL_REQUEST.md before starting work.
2. Read the project scope and Explorer survey handoffs:
   - d:\งานred\ออกเเบบงาน\.agents\teamwork\orchestrator\PROJECT.md
   - d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_survey_2\handoff.md
   - d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_explorer_survey_3\handoff.md
3. Maintain your own progress.md in your working directory with 'Last visited: [timestamp]' headers.
4. Exclusive Write Ownership:
   You exclusively own and may edit:
   - `community.html`
   - `js/community.js`
   - `js/data.js` (enrich initial seed posts & media utilities)
   - `css/styles.css` (community feed styles)
   Do NOT modify any files in `tests/` or other agent directories.
5. Task Scope — Milestone M2: Facebook-Style Community Discussion Board & Media Handling (Requirements R2 & R4)
   - In `community.html`:
     * Introduce a clean, accessible top tab switcher:
       Tab 1: "กระดานสนทนาชุมชน (Facebook Feed)" (Default active view)
       Tab 2: "ทำเนียบไร่นาสมาชิก (28 คน)" (Preserves existing 28-member roster, metrics, and CSV export without regression)
     * In Tab 1 (Facebook-Style Newsfeed):
       - Create Post Card at top: author avatar, prompt text ("คุณกำลังคิดอะไรอยู่ หรือมีคำถามเรื่องทำนา..."), category tag selector (เมล็ดพันธุ์, โรคพืช, ราคาตลาด, เครื่องจักร, ทั่วไป), textarea, media attachment buttons (Upload Photo & Select from Preset Sample Gallery), image preview with remove button, and submit button.
       - Media Gallery Modal / Picker: 6 pre-loaded curated realistic rice farm & crop sample images so users can attach sample photos in 1 click.
       - Post List Feed Container: Displays posts in reverse chronological order (newest first).
       - Each Post Card features:
         * Header: Author avatar (photo/SVG), author full name, role badge (ประธานกลุ่ม, รองประธาน, สมาชิกกลุ่ม, เกษตรกร), farm location (e.g. บ้านทุ่งล้อม ม.9), and timestamp.
         * Content: Category pill badge and full post text body.
         * Media: High quality attached image (if present).
         * Stats Bar: Like count (👍 / ❤️) and comment count (💬).
         * Action Bar: Like/React button with active state toggle, Comment button (focuses comment input), and Share button.
         * Comment Thread: List of existing comments with commenter avatar, name, role badge, timestamp, and comment text.
         * Add Comment Input: Commenter avatar (current user), text input, and send button (adds comment immediately to thread and increments count).
   - In `js/community.js`:
     * Implement complete feed logic: `renderDiscussionFeed()`, `createNewPost()`, `toggleLikePost()`, `addCommentToPost()`, `handleImageUpload()` (using HTML5 Canvas downscaling to max 800px width, ~50-80KB to protect LocalStorage quota), `selectSampleImage()`, and `switchCommunityTab()`.
     * Persist all posts, likes, and comments into `thunglom_posts_v2` in browser `localStorage`.
   - In `js/data.js`:
     * Enrich default seed posts in `defaultKnowledgePosts` to include author avatars, role badges, farm locations, sample images, likes, likedBy array, and starter comments, while keeping backward compatibility with `checklists.html`.
     * Add `compressImageToDataUrl(file, maxWidth, quality)` and sample image presets (`getSampleFarmImages()`).
   - In `css/styles.css`:
     * Add Facebook-inspired feed aesthetics (clean card shadows, rounded corners, interactive hover effects, reaction buttons, comment bubbles).
6. Verification:
   - Run: `node -c js/data.js js/community.js css/styles.css`
   - Run: `node tests/test-runner.js --milestone M2 --verbose` (All M2 tests must pass!)
   - Run: `node tests/test-runner.js --verbose` (All 150 tests across the entire suite must pass!)
7. Write your detailed handoff report to:
   d:\งานred\ออกเเบบงาน\.agents\teamwork\teamwork_worker_m2\handoff.md
8. When complete, send a message to the orchestrator with your results and handoff path.
