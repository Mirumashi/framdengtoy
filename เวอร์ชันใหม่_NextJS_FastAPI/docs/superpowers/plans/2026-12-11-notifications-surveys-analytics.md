# Implementation Plan: Notification Center, Ratings, Surveys, Admin Analytics & Mobile-First UX

**Goal:** Build a unified Notification Center (for log subnotes, issue status/replies, scheduled alerts, and admin announcements), a 1–5 star Rating system, a Community Survey system, and a full Admin Analytics + Management dashboard — designed mobile-first (`390px`) and desktop-ready (`1280px`) using `ui-ux-pro-max` principles.

## Mobile & Desktop UX Principles (from `ui-ux-pro-max`)
1. **Touch & Thumb-Zone (`>= 44×44px`, `8px+` gap):** All buttons, star ratings, survey options, and notification items meet `min-h-[44px]` with `gap-2` (`8px+`). No hover-only controls; mobile uses tap-to-open bottom sheets/drawers (`sm:` popover on desktop, full-width bottom sheet on `<sm`).
2. **Responsive Layout (`0px` horizontal overflow):** Mobile-first single-column cards (`grid-cols-1`) scaling to 2–3 columns on `md:`/`lg:`. Sticky/accessible mobile bottom nav (`<= 5` items).
3. **WCAG AA Contrast (`>= 4.5:1`) in Light & Dark Mode:** Semantic tokens (`--surface-*`, `--ink-*`, `--accent-*`), crisp focus rings, and `aria-label` on icon-only buttons.
4. **Progressive Disclosure & Charts:** Short multi-step/collapsible cards on mobile; charts include clear legends, readable values, and never rely on color alone.

---

## File Structure
- **Backend (`backend/` + `database/migrations/`):**
  - `backend/storage.py` + `database/migrations/002_supabase_schema.sql` + `backend/supabase_bridge.py`:
    - `notifications` table (`id`, `recipient_member_id`, `category`, `title`, `body`, `link_path`, `source_type`, `source_id`, `is_read`, `created_at`)
    - `ratings` table (`id`, `target_type`, `target_id`, `rater_member_id`, `rater_name`, `score`, `comment`, `created_at`)
    - `surveys` table (`id`, `title`, `description`, `target_audience`, `questions_json`, `status`, `created_by`, `created_at`, `closes_at`)
    - `survey_responses` table (`id`, `survey_id`, `respondent_member_id`, `respondent_name`, `answers_json`, `created_at`)
  - `backend/schemas.py` & `backend/main.py`:
    - Auto-emit `notifications` rows when: (a) `create_log_subnote` adds a subnote on a shared/public log, (b) `add_issue_reply`, `member_review_issue`, `escalate_issue`, or `update_issue_status` runs, (c) admin broadcasts an announcement.
    - Endpoints: `GET /api/v1/notifications`, `POST /api/v1/notifications/{id}/read`, `POST /api/v1/notifications/read-all`, `POST /api/v1/notifications/broadcast`
    - Endpoints: `GET/POST /api/v1/ratings`
    - Endpoints: `GET/POST /api/v1/surveys`, `PATCH /api/v1/surveys/{id}`, `POST /api/v1/surveys/{id}/responses`, `GET /api/v1/surveys/{id}/results`
- **Frontend (`frontend/src/`):**
  - `types/thunglom.ts` & `context/ThungLomContext.tsx`: Types, API client methods, unread notification polling/state, rating/survey handlers.
  - `components/NotificationCenter.tsx`: Bell button with unread badge + mobile bottom-sheet / desktop popover (`ทั้งหมด | โน้ต/บันทึก | แจ้งปัญหา | ระบบ`), deep-link click navigation, mark-read, and mute toggle.
  - `components/AppShell.tsx`: Replace toggle-only bell with `<NotificationCenter />`.
  - `components/StarRatingWidget.tsx`: Accessible 44×44px 5-star input + summary pill (for resolved issues & service pins).
  - `app/reports/page.tsx`: Embed `<StarRatingWidget />` on `RESOLVED` issues.
  - `app/community/page.tsx` (or `/surveys` section): Mobile-friendly survey response cards for members/farmers.
  - `app/admin/page.tsx`: Add **Analytics (`ANALYTICS`)** tab (charts for plots/varieties, issues/resolution speed, monthly logs, ratings & survey results) + **Surveys & Broadcast (`SURVEYS`)** tab + CSV export.

---

## Phased Execution Tasks
- **Task 1 (Backend Foundation):** Add 4 SQLite/Supabase tables (`notifications`, `ratings`, `surveys`, `survey_responses`), auto-trigger notifications on subnotes & issue lifecycle events, add REST endpoints + `py_compile` + API smoke test.
- **Task 2 (Notification Center UI):** Build `NotificationCenter.tsx` (mobile bottom sheet + desktop popover, `>= 44px` tap targets, unread badge, deep-link routing) and wire into `AppShell.tsx` & `ThungLomContext.tsx`.
- **Task 3 (Rating & Surveys UI):** Build `StarRatingWidget.tsx`, wire into `reports/page.tsx` (resolved issues) & `page.tsx` (service pins), and add member Survey card section.
- **Task 4 (Admin Analytics & Management):** Add charts & admin broadcast/survey builder/CSV export in `admin/page.tsx`.
- **Task 5 (Verification):** Run `npx tsc --noEmit`, `npm run build`, and `QA Tester` live verification on Desktop `1280×800` & Mobile `390×844` (Light & Dark Mode) per `verification-before-completion`.
