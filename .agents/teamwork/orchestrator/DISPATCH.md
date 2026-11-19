# Dispatch Log

## 2026-10-29T13:56:37Z
Enhance the Smart Rice Thailand web application with customizable plot colors for distinguishing owner plots, an interactive Facebook-style community discussion feed, and unified/individual map views with owner profile badges and color indicators.

Working directory: d:\งานred\ออกเเบบงาน
Integrity mode: demo
The team must NOT: copy code from existing open-source projects for core logic

## Requirements

### R1. Customizable Plot Coloring
- Provide a color picker when creating or editing rice plots so each plot can be assigned a distinct color.
- Automatically assign distinct default palette colors to each farmer/owner so their plots are easily distinguishable at a glance.
- Reflect plot colors dynamically on map polygon overlays, plot lists, and detail cards.

### R2. Facebook-Style Community Discussion Board
- Upgrade the community page (`community.html`) with an interactive discussion feed styled like a Facebook newsfeed.
- Allow farmers to publish posts, ask questions, attach/select images, like/react, and add comments/replies under posts.
- Display author profile information (avatar, name, farm location, role badge) on posts and comments.
- Persist discussion posts and comments in browser LocalStorage to maintain data across page reloads in harmony with existing client-side storage architecture.

### R3. Community Overview Map and Personal Plot Map
- In the map interface (`index.html` / `gis.html`), provide a view toggle control ("แปลงนาทั้งหมดในชุมชน" / "Community All Plots" vs. "แปลงนาของฉัน" / "My Plots").
- In the community overview mode, render all farmers' plots with their respective owner color codes and display an owner profile card/badge (avatar, name, plot area, rice variety) upon clicking or hovering over a plot.
- In the personal map mode, filter and display only the authenticated user's own plots and statistics.

### R4. Sample Reference Images and Media Handling
- Support uploading or selecting representative farm and crop images for discussion posts and plot profiles.
- Include realistic sample rice farm images and farmer profile avatars pre-loaded in the demonstration mock data.

## Acceptance Criteria

### Plot Color Distinction
- [ ] Users can pick and update a custom color for any plot in the plot management interface.
- [ ] Polygons rendered on the map visibly display the assigned color (fill and stroke) matching the owner's assigned or selected color.
- [ ] Plots belonging to different farmers display visibly different colors in community views.

### Discussion Board Feed
- [ ] `community.html` features a feed interface with post creation, post list, image preview, comments, and reaction buttons styled with Facebook-inspired card aesthetics.
- [ ] Creating a new post with text and optional image immediately adds it to the top of the feed and persists it in LocalStorage.
- [ ] Adding a comment to a post updates the comment count and displays the new comment under the corresponding post with the commenter's avatar and timestamp.

### Community Overview vs. Personal Plot Map
- [ ] A view toggle switch ("แปลงนาทั้งหมดในชุมชน" / "แปลงนาของฉัน") is accessible directly on the map interface.
- [ ] Selecting "แปลงนาทั้งหมดในชุมชน" displays all registered plots from all farmers with owner profile indicators and corresponding color tags.
- [ ] Selecting "แปลงนาของฉัน" filters the map and sidebar list to show only plots belonging to the currently logged-in user.
- [ ] Clicking a plot in the community overview displays an informative profile card containing owner name, avatar, plot name, rice variety, and area size.

### Quality and Browser Verification
- [ ] All features function correctly in modern desktop and mobile viewport widths without console errors.
- [ ] Browser-based automated or manual verification passes across plot creation, color updating, feed posting/commenting, and map mode switching.

## 2026-10-29T13:59:10Z
[From cd3daa95-754e-4fc4-8b52-2e256205bf2c] Acknowledged. Standing by for survey results and orchestration progress.

## 2026-10-29T14:31:32Z
[From Sentinel cd3daa95-754e-4fc4-8b52-2e256205bf2c] Liveness check: Your progress.md has not been updated in over 20 minutes. Please update progress.md with your latest execution status and milestone progress.
