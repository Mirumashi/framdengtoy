/**
 * Next.js + FastAPI Tier 3: Cross-Feature Pairwise Interactions (15 Tests: NX-T3-P01..NX-T3-P15)
 * Derived strictly from ORIGINAL_REQUEST.md (R1–R6) & PROJECT.md (F1–F12)
 */

const nh = require('./nextjs-harness');
const { describeNext, itNext, beforeAll, assert } = nh;

describeNext('Next.js + FastAPI Tier 3: Cross-Feature Pairwise Interactions', () => {
  let runtime = null;

  beforeAll(async () => {
    runtime = await nh.ensureRuntimeContext();
  });

  itNext('NX-T3-P01 [F4+F5]: FARMER creates pre-pin -> PENDING circular map marker -> VICE_PRESIDENT approves to APPROVED', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    assert.ok(!/if\s*\(\s*p\.approvalStatus\s*!==\s*['"]APPROVED['"]\s*\)\s*return\s+false/.test(mapSrc),
      'Map must render PENDING circular markers');
    assert.ok(!/border-radius\s*:\s*12px/.test(mapSrc), 'Map pin markers must be circular, not rectangular 12px cards');

    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/pins', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: { category: 'TRACTOR', name: `Pairwise Pin ${Date.now()}`, owner_name: 'ดวงใจ', price_rate: '500/ชม.', description: 'ไถนา', lat: 19.317, lng: 99.985 }
      });
      assert.strictEqual(cr.status, 201);
      assert.strictEqual(cr.data.approval_status, 'PENDING');
      const app = await nh.apiRequest('PATCH', `/api/v1/pins/${cr.data.id}/approval`, {
        actorRole: 'VICE_PRESIDENT',
        actorName: 'นายวัชรา เดชอุปการ',
        body: { approval_status: 'APPROVED' }
      });
      assert.strictEqual(app.status, 200);
      assert.strictEqual(app.data.approval_status, 'APPROVED');
      await nh.apiRequest('DELETE', `/api/v1/pins/${cr.data.id}`, { actorRole: 'ADMIN' });
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      assert.strictEqual(tsMod.canApproveServicePins(tsMod.INITIAL_SESSIONS.find((s) => s.role === 'VICE_PRESIDENT')), true);
      const mainPy = nh.readRel('backend/main.py');
      const createPinFn = mainPy.slice(mainPy.indexOf('def create_service_pin'), mainPy.indexOf('def approve_or_reject_service_pin'));
      assert.ok(/["']approval_status["']\s*:\s*["']PENDING["']/.test(createPinFn));
    }
  }, { tier: 3, feature: 'NX-F4,NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T3-P02 [F4+F12]: Circular pin category filters render cleanly with zero (N) parenthesized counts', async () => {
    const pageSrc = nh.readRel('frontend/src/app/page.tsx');
    const pinsPanelSrc = nh.readRel('frontend/src/components/VillageServicePinsPanel.tsx');
    assert.ok(/MILL/.test(pageSrc) && /TRACTOR/.test(pageSrc) && /SUCTION/.test(pageSrc));
    const r6aViolations = nh.validateR6A_NoParenthesizedCounts().filter(
      (v) => v.file.endsWith('app\\page.tsx') || v.file.endsWith('app/page.tsx') || v.file.includes('VillageServicePinsPanel') || v.file.includes('UnifiedVillageGisMap')
    );
    assert.strictEqual(r6aViolations.length, 0, `Pin filter buttons must not contain (N) counts: ${JSON.stringify(r6aViolations)}`);
    assert.ok(pinsPanelSrc.length > 0);
  }, { tier: 3, feature: 'NX-F4,NX-F12', milestone: 'NX-M2,NX-M5', req: 'R1,R6' });

  itNext('NX-T3-P03 [F5+F2]: Pin creation & verification RBAC matrix across all 6 actor roles', async () => {
    if (runtime.liveFastApi) {
      const pubCreate = await nh.apiRequest('POST', '/api/v1/pins', {
        omitActorHeaders: true,
        body: { category: 'OTHER', name: 'Public Pin', owner_name: 'guest', price_rate: '100', description: 'guest', lat: 19.3, lng: 99.9 }
      });
      assert.strictEqual(pubCreate.status, 403, 'PUBLIC must not create pins');

      for (const role of ['FARMER', 'MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN']) {
        const cr = await nh.apiRequest('POST', '/api/v1/pins', {
          actorRole: role,
          actorName: role,
          body: { category: 'OTHER', name: `Role ${role} ${Date.now()}`, owner_name: role, price_rate: '100', description: 'test', lat: 19.3, lng: 99.9 }
        });
        assert.strictEqual(cr.status, 201, `${role} must be able to create PENDING pin`);
        assert.strictEqual(cr.data.approval_status, 'PENDING', `${role} pin must start PENDING`);
        await nh.apiRequest('DELETE', `/api/v1/pins/${cr.data.id}`, { actorRole: 'ADMIN' });
      }
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      for (const role of ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN']) {
        assert.strictEqual(tsMod.canApproveServicePins({ role }), true);
      }
      assert.strictEqual(tsMod.canApproveServicePins({ role: 'FARMER' }), false);
      assert.strictEqual(tsMod.canApproveServicePins({ role: 'PUBLIC' }), false);
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/Header\(\s*default\s*=\s*["']PUBLIC["']/.test(mainPy));
    }
  }, { tier: 3, feature: 'NX-F5,NX-F2', milestone: 'NX-M1,NX-M2', req: 'R1,R5' });

  itNext('NX-T3-P04 [F6+F7 AUTO]: FARMER issue -> MEMBER AUTO screening -> VICE_PRESIDENT IN_PROGRESS -> RESOLVED', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'AUTO pair', photo_url: 'data:image/png;base64,iVBORw0KGgo=', escalation_mode: 'AUTO' }
      });
      const rev = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        body: { escalation_mode: 'AUTO' }
      });
      assert.strictEqual(rev.data.workflow_stage, 'ESCALATED_TO_EXECUTIVES');
      const s1 = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
        actorRole: 'VICE_PRESIDENT',
        body: { status: 'กำลังตรวจสอบ', solution: 'รองประธานรับเรื่อง' }
      });
      assert.strictEqual(s1.data.workflow_stage, 'IN_PROGRESS');
      const s2 = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
        actorRole: 'VICE_PRESIDENT',
        body: { status: 'แก้ไขแล้ว', solution: 'แก้ไขเสร็จสิ้น' }
      });
      assert.strictEqual(s2.data.workflow_stage, 'RESOLVED');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const reportsSrc = nh.readRel('frontend/src/app/reports/page.tsx');
      assert.ok(/member-review/.test(mainPy) && /ESCALATED_TO_EXECUTIVES/.test(mainPy));
      assert.ok(/AUTO/.test(reportsSrc) && /ส่งต่อถึงประธานและรองประธาน/.test(reportsSrc));
    }
  }, { tier: 3, feature: 'NX-F6,NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T3-P05 [F6+F7 MANUAL]: MANUAL review pauses at stage 2 (409 for PRESIDENT) until explicit forward confirm', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'MANUAL pair', photo_url: 'data:image/png;base64,iVBORw0KGgo=', escalation_mode: 'MANUAL' }
      });
      const rev = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        body: { escalation_mode: 'MANUAL' }
      });
      assert.strictEqual(rev.data.workflow_stage, 'MEMBER_REVIEWED');
      const blocked = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
        actorRole: 'PRESIDENT',
        body: { status: 'แก้ไขแล้ว' }
      });
      assert.strictEqual(blocked.status, 409);
      const fwd = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/escalate`, {
        actorRole: 'MEMBER',
        body: { forward_to_executives: true }
      });
      assert.strictEqual(fwd.data.workflow_stage, 'ESCALATED_TO_EXECUTIVES');
      const resolved = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
        actorRole: 'PRESIDENT',
        body: { status: 'แก้ไขแล้ว', solution: 'ประธานอนุมัติปิดเรื่อง' }
      });
      assert.strictEqual(resolved.status, 200);
      assert.strictEqual(resolved.data.workflow_stage, 'RESOLVED');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const reportsSrc = nh.readRel('frontend/src/app/reports/page.tsx');
      assert.ok(/MEMBER_REVIEWED/.test(mainPy) && /manual_forward_confirmed/.test(mainPy));
      assert.ok(/MANUAL/.test(reportsSrc) && /ผ่านการตรวจสอบจากสมาชิกกลุ่ม/.test(reportsSrc));
    }
  }, { tier: 3, feature: 'NX-F6,NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T3-P06 [F7+F2]: Strict separation — PRESIDENT cannot call /member-review (403) and MEMBER cannot close escalated issue (403)', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'Role Sep', photo_url: 'data:image/png;base64,iVBORw0KGgo=' }
      });
      const presBypass = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'PRESIDENT',
        body: { escalation_mode: 'AUTO' }
      });
      assert.strictEqual(presBypass.status, 403);
      await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        body: { escalation_mode: 'AUTO' }
      });
      const memClose = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
        actorRole: 'MEMBER',
        body: { status: 'แก้ไขแล้ว' }
      });
      assert.strictEqual(memClose.status, 403);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/\/member-review/.test(mainPy), 'Backend must enforce MEMBER-only screening via /member-review');
    }
  }, { tier: 3, feature: 'NX-F7,NX-F2', milestone: 'NX-M1,NX-M3', req: 'R2,R5' });

  itNext('NX-T3-P07 [F8+F2]: PRESIDENT approving twice cannot satisfy VICE_PRESIDENT slot; ADMIN publish blocked (409) until VP approves', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: `RD88_${Date.now().toString().slice(-3)}`, name_th: `ข้าว กข88 ${Date.now()}`, description: 'ทดสอบอนุมัติคู่' }
      });
      const id = cr.data.id;
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${id}/approve`, { actorRole: 'PRESIDENT', body: { decision: 'APPROVE' } });
      const secondPres = await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${id}/approve`, { actorRole: 'PRESIDENT', body: { decision: 'APPROVE' } });
      assert.strictEqual(secondPres.data.vice_president_approved, false);
      const blockedPub = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${id}/publish`, { actorRole: 'ADMIN' });
      assert.strictEqual(blockedPub.status, 409);
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${id}/approve`, { actorRole: 'VICE_PRESIDENT', body: { decision: 'APPROVE' } });
      const okPub = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${id}/publish`, { actorRole: 'ADMIN' });
      assert.ok(okPub.status === 200 || okPub.status === 201);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/vice_president/.test(mainPy) && /rice-variety-requests/.test(mainPy));
    }
  }, { tier: 3, feature: 'NX-F8,NX-F2', milestone: 'NX-M1,NX-M4', req: 'R3,R5' });

  itNext('NX-T3-P08 [F8+F9+F3]: Published rice variety hydrates from Context and propagates to /, /checklists, /community, /weather', async () => {
    const ctxSrc = nh.readRel('frontend/src/context/ThungLomContext.tsx');
    assert.ok(/riceVarieties/.test(ctxSrc) && (/\/api\/v1\/rice-varieties/.test(ctxSrc) || /listRiceVarieties/.test(ctxSrc)));
    for (const rel of [
      'frontend/src/components/UnifiedVillageGisMap.tsx',
      'frontend/src/app/page.tsx',
      'frontend/src/app/checklists/page.tsx',
      'frontend/src/components/CommunityRosterPanel.tsx',
      'frontend/src/components/WeatherMarketPanel.tsx'
    ]) {
      const src = nh.readRel(rel);
      assert.ok(/riceVarieties/.test(src), `${rel} must dynamically consume riceVarieties`);
    }
  }, { tier: 3, feature: 'NX-F8,NX-F9,NX-F3', milestone: 'NX-M1,NX-M2,NX-M4,NX-M5', req: 'R3,R5' });

  itNext('NX-T3-P09 [F9+F1]: Creating a farm plot with newly published rice variety persists in SQLite', async () => {
    if (runtime.liveFastApi) {
      const code = `RD9P_${Date.now().toString().slice(-3)}`;
      const vr = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code, name_th: `ข้าว กข ${code}`, description: 'พันธุ์ใหม่' }
      });
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${vr.data.id}/approve`, { actorRole: 'PRESIDENT', body: { decision: 'APPROVE' } });
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${vr.data.id}/approve`, { actorRole: 'VICE_PRESIDENT', body: { decision: 'APPROVE' } });
      await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${vr.data.id}/publish`, { actorRole: 'ADMIN' });

      const plotR = await nh.apiRequest('POST', '/api/v1/plots', {
        actorRole: 'ADMIN',
        body: {
          name: `แปลงพันธุ์ใหม่ ${code}`,
          member_id: 'M-104',
          owner_name: 'นายสมศักดิ์',
          rice_variety: code,
          color: '#059669',
          rai: 5, ngan: 0, wah: 0,
          points: [[19.31, 99.98], [19.32, 99.98], [19.32, 99.99]]
        }
      });
      assert.strictEqual(plotR.status, 201);
      assert.strictEqual(plotR.data.rice_variety, code);
      if (runtime.apiMode === 'LIVE_SPAWNED') await nh.restartSpawnedFastApi();
      const plotsAfter = await nh.apiRequest('GET', '/api/v1/plots');
      assert.ok(plotsAfter.data.some((p) => p.id === plotR.data.id && p.rice_variety === code));
    } else {
      assert.ok(nh.existsRel('backend/storage.py'), 'SQLite persistence required for plot + rice variety durability');
    }
  }, { tier: 3, feature: 'NX-F9,NX-F1', milestone: 'NX-M1,NX-M2,NX-M4', req: 'R3,R5' });

  itNext('NX-T3-P10 [F10+F11]: Multi-plot Checklists per-plot cards strictly enforce PRIVATE vs GROUP_ONLY vs PUBLIC per card', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/selectedMemberId/.test(chkSrc) && /memberPlots\.map|plots\.filter/.test(chkSrc));
    assert.ok(/canViewActivityLog/.test(chkSrc) && /PRIVATE/.test(chkSrc) && /GROUP_ONLY/.test(chkSrc) && /PUBLIC/.test(chkSrc));
  }, { tier: 3, feature: 'NX-F10,NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T3-P11 [F11+F1]: Legacy visibility enums (PRIVATE_ALL/SELECTIVE/PUBLIC_ALL) map identically to 3-level modes', async () => {
    const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
    const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
    const member = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'MEMBER');
    const log = { ...tsMod.INITIAL_ACTIVITY_LOGS[0], isPublic: true };

    const pPriv = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'PRIVATE_ALL' };
    const pSel = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'SELECTIVE' };
    const pPub = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'PUBLIC_ALL' };

    assert.strictEqual(tsMod.canViewActivityLog(member, pPriv, log), false);
    assert.strictEqual(tsMod.canViewActivityLog(member, pSel, log), true);
    assert.strictEqual(tsMod.canViewActivityLog(farmer, pSel, log), false, 'Legacy SELECTIVE -> GROUP_ONLY must block FARMER');
    assert.strictEqual(tsMod.canViewActivityLog(farmer, pPub, log), true);
  }, { tier: 3, feature: 'NX-F11,NX-F1', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T3-P12 [F1+F3+F10]: Log mutations (create, toggle done, toggle is_public) sync to SQLite and render in plot card', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/logs', {
        actorRole: 'MEMBER',
        actorMemberCode: 'M-104',
        body: { plot_id: 'PLOT-104-A', date: '2026-11-05', stage: 'ระยะแตกกอ', title: 'P12 Sync', note: '', done: false, is_public: true }
      });
      assert.strictEqual(cr.status, 201);
      const id = cr.data.id;
      const t1 = await nh.apiRequest('PATCH', `/api/v1/logs/${id}`, {
        actorRole: 'MEMBER',
        actorMemberCode: 'M-104',
        body: { done: true }
      });
      assert.strictEqual(t1.status, 200);
      assert.strictEqual(t1.data.done, true);
      const t2 = await nh.apiRequest('PATCH', `/api/v1/logs/${id}/visibility`, {
        actorRole: 'MEMBER',
        actorMemberCode: 'M-104',
        body: { is_public: false }
      });
      assert.strictEqual(t2.status, 200);
      assert.strictEqual(t2.data.is_public, false);
      await nh.apiRequest('DELETE', `/api/v1/logs/${id}`, { actorRole: 'MEMBER', actorMemberCode: 'M-104' });
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const ctxSrc = nh.readRel('frontend/src/context/ThungLomContext.tsx');
      assert.ok(/@app\.patch\(\s*["']\/api\/v1\/logs\/\{log_id\}["']/.test(mainPy));
      const toggleIdx = ctxSrc.indexOf('const handleToggleLogDone');
      assert.ok(/apiClient/.test(ctxSrc.slice(toggleIdx, toggleIdx + 800)));
    }
  }, { tier: 3, feature: 'NX-F1,NX-F3,NX-F10', milestone: 'NX-M1,NX-M5', req: 'R4,R5' });

  itNext('NX-T3-P13 [F2+F1+F11]: ADMIN overrides manual-size & privacy on PLOT-101-A while FARMER M-102 is blocked (403)', async () => {
    if (runtime.liveFastApi) {
      const f1 = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/manual-size', {
        actorRole: 'FARMER', actorMemberCode: 'M-102', body: { rai: 1, ngan: 0, wah: 0 }
      });
      const f2 = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
        actorRole: 'FARMER', actorMemberCode: 'M-102', body: { history_visibility: 'PUBLIC' }
      });
      assert.strictEqual(f1.status, 403);
      assert.strictEqual(f2.status, 403);
      const a1 = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/manual-size', {
        actorRole: 'ADMIN', actorMemberCode: 'M-000', body: { rai: 12, ngan: 3, wah: 0 }
      });
      const a2 = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
        actorRole: 'ADMIN', actorMemberCode: 'M-000', body: { history_visibility: 'GROUP_ONLY' }
      });
      assert.strictEqual(a1.status, 200);
      assert.strictEqual(a2.status, 200);
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const plot101 = tsMod.INITIAL_FARM_PLOTS.find((p) => p.id === 'PLOT-101-A');
      assert.strictEqual(tsMod.canManagePlot(tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER'), plot101), false);
      assert.strictEqual(tsMod.canManagePlot(tsMod.INITIAL_SESSIONS.find((s) => s.role === 'ADMIN'), plot101), true);
    }
  }, { tier: 3, feature: 'NX-F2,NX-F1,NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4,R5' });

  itNext('NX-T3-P14 [F7+F1]: Executive Dashboard counters reflect real-time issue review and escalation states', async () => {
    if (runtime.liveFastApi) {
      const before = await nh.apiRequest('GET', '/api/v1/dashboard/executive', { actorRole: 'PRESIDENT', actorMemberCode: 'M-101' });
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'Dashboard sync', photo_url: 'data:image/png;base64,iVBORw0KGgo=' }
      });
      await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, { actorRole: 'MEMBER', body: { escalation_mode: 'AUTO' } });
      const after = await nh.apiRequest('GET', '/api/v1/dashboard/executive', { actorRole: 'PRESIDENT', actorMemberCode: 'M-101' });
      assert.strictEqual(after.data.issues_total, before.data.issues_total + 1);
      assert.strictEqual(after.data.issues_escalated, before.data.issues_escalated + 1);
      assert.strictEqual(after.data.issues_reviewing, before.data.issues_reviewing + 1);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const startIdx = mainPy.indexOf('def get_executive_dashboard');
      const dash = mainPy.slice(startIdx, startIdx + 1500);
      assert.ok(/issues_escalated/.test(dash) && /issues_reviewing/.test(dash) && /issues_total/.test(dash));
    }
  }, { tier: 3, feature: 'NX-F7,NX-F1', milestone: 'NX-M1,NX-M3', req: 'R2,R5' });

  itNext('NX-T3-P15 [F12+F6+F8+F10]: Cross-route R6 hygiene across /, /reports, /varieties, /checklists, /community, /weather', async () => {
    const r6a = nh.validateR6A_NoParenthesizedCounts();
    const r6b = nh.validateR6B_NoSaleCertificate();
    const r6c = nh.validateR6C_FormalThai();
    assert.strictEqual(r6a.length, 0, `R6-A violations: ${JSON.stringify(r6a)}`);
    assert.strictEqual(r6b.length, 0, `R6-B violations: ${JSON.stringify(r6b)}`);
    assert.strictEqual(r6c.length, 0, `R6-C violations: ${JSON.stringify(r6c)}`);
  }, { tier: 3, feature: 'NX-F12,NX-F6,NX-F8,NX-F10', milestone: 'NX-M3,NX-M4,NX-M5', req: 'R6' });
});
