# Project: Smart Rice Thailand Enhancement (Ban Thung Lom Moo 9)

## Architecture
- **Web Platform**: Static Web Application (HTML5, Tailwind CSS, Vanilla JavaScript, Leaflet 1.9.4 GIS, Lucide Icons).
- **Client Storage Layer**: `localStorage` (Keys: `thunglom_plots_v2`, `thunglom_posts_v2`, `thunglom_current_user_v2`, `thunglom_roster_v2`, etc.).
- **GIS Engine**: Leaflet 1.9.4 in `index.html` with Google Satellite/Hybrid & OSM layers. Multi-plot overlay layer group (`communityPlotsLayerGroup`), centroid badges, hover tooltips, and click profile cards.
- **Community Engine**: `community.html` upgraded to a Facebook-style interactive feed with tab switcher preserving the 28-member administrative personnel roster.
- **Media Engine**: Canvas-based downscaling (`compressImageToDataUrl`) + pre-loaded curated farm asset presets + SVG fallbacks.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| F1 | Plot Color Customization & Picker | Color picker input and preset swatches in plot measurement/editing forms | M1 | ORIGINAL_REQUEST §R1 |
| F2 | Owner Default Color Palette | Deterministic 16-color agricultural palette auto-assigned per farmer | M1 | ORIGINAL_REQUEST §R1 |
| F3 | Dynamic Color Reflection across UI | Assigned colors reflected on map polygons, sidebar lists, and detail cards | M1 | ORIGINAL_REQUEST §R1 |
| F4 | Facebook-Style Community Feed UI | Card-based newsfeed layout on community.html with tab switcher preserving roster | M2 | ORIGINAL_REQUEST §R2 |
| F5 | Author Profile Badges | Author avatar, full name, farm location, and role badge on posts and comments | M2 | ORIGINAL_REQUEST §R2 |
| F6 | Interactive Reactions & Comments | Multi-type/like reactions with counter and threaded comments | M2 | ORIGINAL_REQUEST §R2 |
| F7 | Discussion Feed LocalStorage Persistence | Threaded posts and comments persisted in `thunglom_posts_v2` across reloads | M2 | ORIGINAL_REQUEST §R2 |
| F8 | Sample Images & Canvas Compression | Curated realistic farm photos/avatars + Canvas upload compression (<80KB) | M2 | ORIGINAL_REQUEST §R4 |
| F9 | Community vs Personal Map Toggle | View switcher ("แปลงนาทั้งหมดในชุมชน" vs. "แปลงนาของฉัน") on map | M3 | ORIGINAL_REQUEST §R3 |
| F10 | Community Multi-Plot Layer & Cards | Concurrent multi-plot rendering with owner colors, hover tooltip & click profile card | M3 | ORIGINAL_REQUEST §R3 |
| F11 | Personal Map Filtering & Metrics | Filters map & list to currentUser's plots, auto-zooms and displays personal stats | M3 | ORIGINAL_REQUEST §R3 |
| F12 | Contiguous Farmland Mock Expansion | Expand `defaultPlots` from 4 to 8-10 realistic contiguous plots around Moo 9 | M3 | ORIGINAL_REQUEST §R3 |
| F13 | E2E Test Suite & Quality Verification | 100% passing E2E tests (Tiers 1-4) and Phase 2 adversarial coverage hardening | M4 | ORIGINAL_REQUEST Acceptance Criteria |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Plot Color Customization & Dynamic Overlays | F1, F2, F3 | None | DONE |
| M2 | Facebook-Style Community Discussion Board & Media | F4, F5, F6, F7, F8 | None | DONE |
| M3 | Community Overview Map vs Personal Plot Map Switcher | F9, F10, F11, F12 | M1 | DONE |
| M4 | Final E2E Test Suite & Adversarial Hardening | F13 | M1, M2, M3 | DONE |

## Milestone Outputs Summary
- **M1**: 16-color agricultural palette (`OWNER_PALETTE`), deterministic owner mapping `getOwnerDefaultColor()`, color picker with 8 swatches, dynamic polygon styling, color badges in sidebar, zero state mutation on swatch click, WCAG AA compliance (contrast > 4.5:1), and defensive `typeof` guards.
- **M2**: Tab switcher between Facebook Feed and 28-Member Roster, Create Post card with category chips, media attachments (upload & sample presets), feed container `#communityFeedContainer`, sample gallery modal, idempotent like toggling, threaded comments, canvas-based image downscaler (<80KB), sample agricultural assets with offline SVG fallbacks.
- **M3**: Prominent view toggle switch ("แปลงนาทั้งหมดในชุมชน" vs "แปลงนาของฉัน") on map header, concurrent multi-polygon rendering via `communityPlotsLayerGroup`, polygon hover tooltips with owner badge/plot name, polygon click popups with rich Owner Profile Cards (owner avatar, name, member code, rice variety with market prices, exact area in Rai-Ngan-Wah/sqm, action buttons), centroid marker badges via `L.divIcon`, personal map filtering to `currentUser` with `fitBounds` auto-zoom and sidebar synchronization, 10 contiguous farmland plots in Ban Thung Lom Moo 9 coordinates (124.0 rai).
- **M4**: 150/150 tests passed in E2E baseline; 150/150 tests passed in contract verification; 48/48 Tier 5 adversarial tests passed; 24/24 Tier 5 stress hardening tests passed; defensive `try...catch` guards across all auxiliary LocalStorage keys; HTML attribute quote escaping; all Reviewers APPROVE; all Challengers APPROVE; all Forensic Auditors CLEAN.
