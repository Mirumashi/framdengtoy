/**
 * Next.js + FastAPI Tier 4: Real-World Multi-Role End-to-End Scenarios (6 Scenarios: NX-T4-S01..NX-T4-S06)
 * Derived strictly from ORIGINAL_REQUEST.md (R1–R6) & PROJECT.md (F1–F12)
 */

const nh = require('./nextjs-harness');
const { describeNext, itNext, beforeAll, assert } = nh;

describeNext('Next.js + FastAPI Tier 4: Real-World Multi-Role Scenarios', () => {
  let runtime = null;

  beforeAll(async () => {
    runtime = await nh.ensureRuntimeContext();
  });

  itNext('NX-T4-S01: Service Pin Lifecycle — Pre-pin Circle -> Pending Map Pin -> VP Verification -> Reload Persistence', async () => {
    // Verify circular UI + pre-pin circle + PENDING map visibility
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    const pageSrc = nh.readRel('frontend/src/app/page.tsx');
    assert.ok(!/border-radius\s*:\s*12px/.test(mapSrc), 'Map pin markers must be circular dots, not rectangular cards');
    assert.ok(!/if\s*\(\s*p\.approvalStatus\s*!==\s*['"]APPROVED['"]\s*\)\s*return\s+false/.test(mapSrc), 'PENDING pins must be visible on map');
    assert.ok(/รอตรวจสอบ/.test(pageSrc) && /ยืนยันแล้ว/.test(pageSrc), 'Home page must render verification statuses');

    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/pins', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ ทุ่งล้อม',
        body: {
          category: 'OTHER',
          name: `รถเกี่ยวข้าวบ้านทุ่งล้อม-${Date.now()}`,
          owner_name: 'นางสาวดวงใจ ทุ่งล้อม',
          phone: '089-999-0001',
          price_rate: '700 บาท / ชั่วโมง',
          description: 'รถเกี่ยวข้าวพร้อมบริการสมาชิกกลุ่ม',
          lat: 19.3174,
          lng: 99.9862,
          photo_url: 'data:image/png;base64,iVBORw0KGgo='
        }
      });
      assert.strictEqual(cr.status, 201);
      assert.strictEqual(cr.data.approval_status, 'PENDING');
      const pinId = cr.data.id;

      const pubList = await nh.apiRequest('GET', '/api/v1/pins');
      assert.ok(pubList.data.some((p) => p.id === pinId && p.approval_status === 'PENDING'));

      const vpApprove = await nh.apiRequest('PATCH', `/api/v1/pins/${pinId}/approval`, {
        actorRole: 'VICE_PRESIDENT',
        actorName: 'นายวัชรา เดชอุปการ',
        body: { approval_status: 'APPROVED' }
      });
      assert.strictEqual(vpApprove.status, 200);
      assert.strictEqual(vpApprove.data.approval_status, 'APPROVED');
      assert.ok(vpApprove.data.approved_by && vpApprove.data.approved_at);

      if (runtime.apiMode === 'LIVE_SPAWNED') await nh.restartSpawnedFastApi();
      const afterRestart = await nh.apiRequest('GET', '/api/v1/pins');
      assert.ok(afterRestart.data.some((p) => p.id === pinId && p.approval_status === 'APPROVED'));
      await nh.apiRequest('DELETE', `/api/v1/pins/${pinId}`, { actorRole: 'ADMIN' });
    } else {
      assert.ok(nh.existsRel('backend/storage.py'), 'Persistent SQLite storage required for pin lifecycle durability');
    }
  }, { tier: 4, feature: 'NX-F1,NX-F3,NX-F4,NX-F5,NX-F12', milestone: 'NX-M1,NX-M2', req: 'R1,R5,R6' });

  itNext('NX-T4-S02: Issue Triage Journey — Mandatory Member Screening & AUTO vs MANUAL Escalation across 5 Roles', async () => {
    const reportsSrc = nh.readRel('frontend/src/app/reports/page.tsx');
    for (const stg of ['รอดำเนินการ', 'ผ่านการตรวจสอบจากสมาชิกกลุ่ม', 'ส่งต่อถึงประธานและรองประธาน', 'กำลังดำเนินการแก้ไข', 'แก้ไขแล้ว']) {
      assert.ok(reportsSrc.includes(stg), `/reports must show stepper stage "${stg}"`);
    }
    assert.ok(/AUTO/.test(reportsSrc) && /MANUAL/.test(reportsSrc), '/reports must expose AUTO and MANUAL escalation toggle');

    if (runtime.liveFastApi) {
      // Issue A (MANUAL)
      const issA = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนาหนองบัวหลวง', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'S02 Issue A Manual', photo_url: 'data:image/png;base64,iVBORw0KGgo=', escalation_mode: 'MANUAL' }
      });
      // Issue B (AUTO)
      const issB = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนาหนองบัวหลวง', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'S02 Issue B Auto', photo_url: 'data:image/png;base64,iVBORw0KGgo=', escalation_mode: 'AUTO' }
      });
      assert.strictEqual(issA.status, 201);
      assert.strictEqual(issB.status, 201);

      // PRESIDENT blocked before screening
      const earlyPres = await nh.apiRequest('PATCH', `/api/v1/issues/${issA.data.id}/status`, {
        actorRole: 'PRESIDENT',
        body: { status: 'กำลังตรวจสอบ' }
      });
      assert.strictEqual(earlyPres.status, 409);

      // MEMBER screens A (MANUAL) -> stage 2 -> still 409 for PRESIDENT -> forward -> stage 3 -> PRESIDENT resolves
      const revA = await nh.apiRequest('PATCH', `/api/v1/issues/${issA.data.id}/member-review`, {
        actorRole: 'MEMBER',
        body: { escalation_mode: 'MANUAL', note: 'ผ่านสมาชิกขั้นแรก' }
      });
      assert.strictEqual(revA.data.workflow_stage, 'MEMBER_REVIEWED');
      const blockedA = await nh.apiRequest('PATCH', `/api/v1/issues/${issA.data.id}/status`, {
        actorRole: 'PRESIDENT',
        body: { status: 'แก้ไขแล้ว' }
      });
      assert.strictEqual(blockedA.status, 409);
      const fwdA = await nh.apiRequest('PATCH', `/api/v1/issues/${issA.data.id}/escalate`, {
        actorRole: 'MEMBER',
        body: { forward_to_executives: true }
      });
      assert.strictEqual(fwdA.data.workflow_stage, 'ESCALATED_TO_EXECUTIVES');
      const resA = await nh.apiRequest('PATCH', `/api/v1/issues/${issA.data.id}/status`, {
        actorRole: 'PRESIDENT',
        body: { status: 'แก้ไขแล้ว', solution: 'ดำเนินการเรียบร้อย' }
      });
      assert.strictEqual(resA.status, 200);
      assert.strictEqual(resA.data.workflow_stage, 'RESOLVED');

      // MEMBER screens B (AUTO) -> stage 3 -> VP IN_PROGRESS -> ADMIN RESOLVED
      const revB = await nh.apiRequest('PATCH', `/api/v1/issues/${issB.data.id}/member-review`, {
        actorRole: 'MEMBER',
        body: { escalation_mode: 'AUTO' }
      });
      assert.strictEqual(revB.data.workflow_stage, 'ESCALATED_TO_EXECUTIVES');
      const vpB = await nh.apiRequest('PATCH', `/api/v1/issues/${issB.data.id}/status`, {
        actorRole: 'VICE_PRESIDENT',
        body: { status: 'กำลังตรวจสอบ', solution: 'รองประธานตรวจสอบ' }
      });
      assert.strictEqual(vpB.data.workflow_stage, 'IN_PROGRESS');
      const admB = await nh.apiRequest('PATCH', `/api/v1/issues/${issB.data.id}/status`, {
        actorRole: 'ADMIN',
        body: { status: 'แก้ไขแล้ว', solution: 'แอดมินปิดงาน' }
      });
      assert.strictEqual(admB.data.workflow_stage, 'RESOLVED');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/member-review/.test(mainPy) && /MANUAL/.test(mainPy) && /AUTO/.test(mainPy));
    }
  }, { tier: 4, feature: 'NX-F1,NX-F2,NX-F3,NX-F6,NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2,R5' });

  itNext('NX-T4-S03: Rice Variety Dual-Approval (PRESIDENT + VICE_PRESIDENT -> ADMIN Publish) & Dynamic System Propagation', async () => {
    assert.ok(nh.existsRel('frontend/src/app/varieties/page.tsx'), '/varieties page must exist');
    assert.ok(nh.existsRel('frontend/src/components/RiceVarietyWorkflowPanel.tsx'), 'RiceVarietyWorkflowPanel must exist');
    for (const rel of [
      'frontend/src/components/UnifiedVillageGisMap.tsx',
      'frontend/src/app/page.tsx',
      'frontend/src/app/checklists/page.tsx',
      'frontend/src/components/CommunityRosterPanel.tsx',
      'frontend/src/components/WeatherMarketPanel.tsx'
    ]) {
      assert.ok(/riceVarieties/.test(nh.readRel(rel)), `${rel} must propagate dynamic riceVarieties`);
    }

    if (runtime.liveFastApi) {
      const code = `RD95_${Date.now().toString().slice(-3)}`;
      const reqR = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        actorMemberCode: 'M-104',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { code, name_th: `ข้าว กข95 (${code})`, description: 'พันธุ์ข้าวใหม่ทดสอบครบวงจร', harvest_days: 120 }
      });
      assert.strictEqual(reqR.status, 201);
      const reqId = reqR.data.id;

      // Immediate publish blocked
      assert.strictEqual((await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${reqId}/publish`, { actorRole: 'ADMIN' })).status, 409);
      // President approves -> still blocked
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${reqId}/approve`, { actorRole: 'PRESIDENT', body: { decision: 'APPROVE' } });
      assert.strictEqual((await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${reqId}/publish`, { actorRole: 'ADMIN' })).status, 409);
      // VP approves -> READY_FOR_ADMIN -> Admin publishes
      const vpR = await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${reqId}/approve`, { actorRole: 'VICE_PRESIDENT', body: { decision: 'APPROVE' } });
      assert.strictEqual(vpR.data.status, 'READY_FOR_ADMIN');
      const pubR = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${reqId}/publish`, { actorRole: 'ADMIN' });
      assert.strictEqual(pubR.data.status, 'PUBLISHED');

      if (runtime.apiMode === 'LIVE_SPAWNED') await nh.restartSpawnedFastApi();
      const vars = await nh.apiRequest('GET', '/api/v1/rice-varieties');
      assert.ok(vars.data.some((v) => v.code === code));
    }
  }, { tier: 4, feature: 'NX-F1,NX-F2,NX-F3,NX-F8,NX-F9,NX-F12', milestone: 'NX-M1,NX-M4,NX-M5', req: 'R3,R5,R6' });

  itNext('NX-T4-S04: Multi-Plot Checklists Redesign & 3-Level Sharing Enforcement (PRIVATE, GROUP_ONLY, PUBLIC)', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/selectedMemberId/.test(chkSrc) && /memberPlots\.map|plots\.filter/.test(chkSrc),
      '/checklists must provide member selector & separated per-plot cards');
    assert.ok(/PRIVATE/.test(chkSrc) && /GROUP_ONLY/.test(chkSrc) && /PUBLIC/.test(chkSrc),
      '/checklists must implement 3-level sharing modes');

    const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
    const owner = tsMod.INITIAL_SESSIONS.find((s) => s.memberId === 'M-101');
    const admin = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'ADMIN');
    const member = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'MEMBER');
    const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
    const pubLog = { ...tsMod.INITIAL_ACTIVITY_LOGS[0], isPublic: true };

    const pPriv = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'PRIVATE' };
    const pGrp = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'GROUP_ONLY' };
    const pPub = { ...tsMod.INITIAL_FARM_PLOTS[1], historyVisibility: 'PUBLIC' };

    assert.strictEqual(tsMod.canViewActivityLog(owner, pPriv, pubLog), true);
    assert.strictEqual(tsMod.canViewActivityLog(admin, pPriv, pubLog), true);
    assert.strictEqual(tsMod.canViewActivityLog(member, pPriv, pubLog), false);
    assert.strictEqual(tsMod.canViewActivityLog(farmer, pPriv, pubLog), false);
    assert.strictEqual(tsMod.canViewActivityLog(member, pGrp, pubLog), true);
    assert.strictEqual(tsMod.canViewActivityLog(farmer, pGrp, pubLog), false);
    assert.strictEqual(tsMod.canViewActivityLog(farmer, pPub, pubLog), true);
  }, { tier: 4, feature: 'NX-F1,NX-F2,NX-F3,NX-F10,NX-F11,NX-F12', milestone: 'NX-M1,NX-M5', req: 'R4,R5,R6' });

  itNext('NX-T4-S05: Ownership Guard, Default Public Safety & Plot Measurement Parity (lockFrameOnManualSize)', async () => {
    if (runtime.liveFastApi) {
      // Unauthenticated PUBLIC: only PUBLIC logs, 403 on dashboard & mutations
      const [pubLogs, pubDash, pubSize] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/logs', { omitActorHeaders: true }),
        nh.apiRequest('GET', '/api/v1/dashboard/executive', { omitActorHeaders: true }),
        nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/manual-size', { omitActorHeaders: true, body: { rai: 1, ngan: 0, wah: 0 } })
      ]);
      assert.strictEqual(pubLogs.status, 200);
      assert.strictEqual(pubDash.status, 403);
      assert.strictEqual(pubSize.status, 403);

      // Non-owner FARMER blocked, MEMBER+ allowed
      const farmerRes = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/manual-size', {
        actorRole: 'FARMER', actorMemberCode: 'M-102', body: { rai: 2, ngan: 0, wah: 0 }
      });
      assert.strictEqual(farmerRes.status, 403);
      const memberRes = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/manual-size', {
        actorRole: 'MEMBER', actorMemberCode: 'M-104', body: { rai: 14, ngan: 2, wah: 50, lock_frame_on_manual_size: true }
      });
      assert.strictEqual(memberRes.status, 200);

      // Owner updates manual size preserving points
      const before = (await nh.apiRequest('GET', '/api/v1/plots')).data.find((p) => p.id === 'PLOT-101-A');
      const upd = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/manual-size', {
        actorRole: 'PRESIDENT', actorMemberCode: 'M-101',
        body: { rai: 14, ngan: 2, wah: 50, lock_frame_on_manual_size: true }
      });
      assert.strictEqual(upd.status, 200);
      assert.strictEqual(upd.data.area_sqm, 23400);
      assert.strictEqual(upd.data.decimal_rai, 14.62 <= upd.data.decimal_rai && upd.data.decimal_rai <= 14.63 ? upd.data.decimal_rai : 14.63);
      assert.deepEqual(upd.data.points, before.points);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/Header\(\s*default\s*=\s*["']PUBLIC["']/.test(mainPy), 'Default caller role must be PUBLIC');
      assert.ok(/verify_plot_edit_permission/.test(mainPy.slice(mainPy.indexOf('def update_plot_manual_size'), mainPy.indexOf('def get_plot_edit_history'))));
    }
  }, { tier: 4, feature: 'NX-F1,NX-F2,NX-F3,NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4,R5' });

  itNext('NX-T4-S06: Full-Stack R6 Compliance & Cross-Route Audit (Typecheck + R6-A/B/C + All Routes)', async () => {
    const tc = nh.runFrontendTypecheck();
    assert.ok(tc.ok, `tsc --noEmit failed:\n${tc.output}`);

    const r6a = nh.validateR6A_NoParenthesizedCounts();
    const r6b = nh.validateR6B_NoSaleCertificate();
    const r6c = nh.validateR6C_FormalThai();

    assert.strictEqual(r6a.length, 0, `R6-A (N) violations: ${JSON.stringify(r6a)}`);
    assert.strictEqual(r6b.length, 0, `R6-B certificate violations: ${JSON.stringify(r6b)}`);
    assert.strictEqual(r6c.length, 0, `R6-C colloquial Thai violations: ${JSON.stringify(r6c)}`);

    if (runtime.liveNextjs) {
      for (const route of ['/', '/checklists', '/reports', '/varieties', '/community', '/weather', '/login']) {
        const res = await nh.fetchWebRoute(route);
        assert.strictEqual(res.status, 200, `Live route ${route} failed with HTTP ${res.status}`);
      }
      const certRes = await nh.fetchWebRoute('/certificate', { redirect: 'manual' });
      assert.ok([200, 307, 308, 404].includes(certRes.status));
      assert.ok(!certRes.html.includes('printableCertificateArea'));
    }
  }, { tier: 4, feature: 'NX-F12,NX-F4,NX-F6,NX-F8,NX-F10', milestone: 'NX-M3,NX-M4,NX-M5', req: 'R6' });
});
