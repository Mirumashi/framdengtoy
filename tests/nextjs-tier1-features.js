/**
 * Next.js + FastAPI Tier 1: Feature Coverage Suite (60 Tests: 5 × NX-F1..NX-F12)
 * Derived strictly from ORIGINAL_REQUEST.md (R1–R6) & PROJECT.md (F1–F12)
 */

const nh = require('./nextjs-harness');
const { describeNext, itNext, beforeAll, assert } = nh;

function readBackendBundle() {
  const mainPy = nh.readRel('backend/main.py');
  const schemasPy = nh.readRel('backend/schemas.py');
  const storagePy = nh.existsRel('backend/storage.py') ? nh.readRel('backend/storage.py') : '';
  return { mainPy, schemasPy, storagePy, allPy: `${mainPy}\n${schemasPy}\n${storagePy}` };
}

function makeFetchSpy(status = 200, jsonBody = {}) {
  const calls = [];
  const spy = async (url, init = {}) => {
    calls.push({ url, init, method: init.method || 'GET', headers: init.headers || {}, body: init.body });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => jsonBody,
      text: async () => JSON.stringify(jsonBody)
    };
  };
  return { spy, calls };
}

describeNext('Next.js + FastAPI Tier 1: Feature Coverage (NX-F1..NX-F12)', () => {
  let runtime = null;

  beforeAll(async () => {
    runtime = await nh.ensureRuntimeContext();
  });

  // ==========================================================================
  // NX-F1: Durable Backend Storage & Aligned Seed (M1 / R5)
  // ==========================================================================
  itNext('NX-T1-F01-01: GET /api/v1/plots returns ≥6 aligned seed plots (PLOT-101-A..PLOT-105-A)', async () => {
    const requiredIds = ['PLOT-101-A', 'PLOT-101-B', 'PLOT-102-A', 'PLOT-103-A', 'PLOT-104-A', 'PLOT-105-A'];
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('GET', '/api/v1/plots');
      assert.strictEqual(res.status, 200, 'GET /api/v1/plots should return 200');
      assert.ok(Array.isArray(res.data) && res.data.length >= 6, 'Should return >= 6 seed plots');
      const ids = res.data.map((p) => p.id);
      for (const reqId of requiredIds) {
        assert.ok(ids.includes(reqId), `Missing aligned seed plot ID: ${reqId}`);
      }
    } else {
      const { allPy } = readBackendBundle();
      for (const reqId of requiredIds) {
        assert.ok(allPy.includes(reqId), `Backend seed must include aligned plot ID ${reqId} (currently mismatched)`);
      }
      for (const mId of ['M-101', 'M-102', 'M-103', 'M-104', 'M-105']) {
        assert.ok(allPy.includes(mId), `Backend seed must include aligned member ID ${mId}`);
      }
    }
  }, { tier: 1, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F01-02: Durable SQLite persistence (backend/storage.py + thunglom.db) survives restart', async () => {
    if (runtime.liveFastApi) {
      const uniqueName = `แปลงทดสอบความทนทาน-${Date.now()}`;
      const createRes = await nh.apiRequest('POST', '/api/v1/plots', {
        actorRole: 'ADMIN',
        actorMemberCode: 'M-000',
        body: {
          name: uniqueName,
          member_id: 'M-104',
          owner_name: 'นายสมศักดิ์ รักนา',
          rice_variety: 'KDML105',
          color: '#059669',
          rai: 4,
          ngan: 2,
          wah: 0,
          decimal_rai: 4.5,
          area_sqm: 7200,
          points: [[19.315, 99.981], [19.316, 99.982], [19.314, 99.983]],
          history_visibility: 'PUBLIC'
        }
      });
      assert.strictEqual(createRes.status, 201, `POST /api/v1/plots failed: ${createRes.rawText}`);
      const createdId = createRes.data.id;
      assert.ok(createdId, 'Created plot must return id');

      if (runtime.apiMode === 'LIVE_SPAWNED') {
        await nh.restartSpawnedFastApi();
      }
      const listRes = await nh.apiRequest('GET', '/api/v1/plots');
      assert.strictEqual(listRes.status, 200);
      assert.ok(listRes.data.some((p) => p.id === createdId), 'Created plot must persist across restart');
    } else {
      assert.ok(nh.existsRel('backend/storage.py'), 'backend/storage.py must exist for SQLite persistence');
      const storagePy = nh.readRel('backend/storage.py');
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/sqlite3/i.test(storagePy), 'backend/storage.py must use sqlite3');
      assert.ok(/thunglom\.db|THUNGLOM_DB_PATH/.test(storagePy), 'backend/storage.py must support thunglom.db / THUNGLOM_DB_PATH');
      assert.ok(/storage/.test(mainPy), 'backend/main.py must wire into backend/storage.py');
    }
  }, { tier: 1, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F01-03: GET /api/v1/logs returns aligned multi-plot seed logs (PLOT-101-A & PLOT-101-B)', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('GET', '/api/v1/logs', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101'
      });
      assert.strictEqual(res.status, 200);
      const ids = res.data.map((l) => l.id);
      for (const reqLog of ['LOG-2026-01', 'LOG-2026-02', 'LOG-2026-03', 'LOG-2026-04', 'LOG-2026-05']) {
        assert.ok(ids.includes(reqLog), `Missing aligned seed log ${reqLog}`);
      }
      const plotIds = new Set(res.data.map((l) => l.plot_id));
      assert.ok(plotIds.has('PLOT-101-A') && plotIds.has('PLOT-101-B'), 'Seed logs must span PLOT-101-A and PLOT-101-B');
    } else {
      const { allPy } = readBackendBundle();
      for (const reqLog of ['LOG-2026-01', 'LOG-2026-02', 'LOG-2026-03', 'LOG-2026-04', 'LOG-2026-05']) {
        assert.ok(allPy.includes(reqLog), `Backend must seed aligned log ${reqLog}`);
      }
    }
  }, { tier: 1, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F01-04: init_database.sql DDL includes R1–R4 tables and columns', async () => {
    const sql = nh.readRel('init_database.sql');
    assert.ok(/approval_status/i.test(sql) && /approved_by/i.test(sql), 'SQL DDL must include pin approval_status and approved_by');
    assert.ok(/workflow_stage/i.test(sql) && /escalation_mode/i.test(sql) && /member_reviewed/i.test(sql), 'SQL DDL must include R2 issue workflow columns');
    assert.ok(/CREATE TABLE[^;]*rice_varieties/i.test(sql), 'SQL DDL must define rice_varieties table');
    assert.ok(/CREATE TABLE[^;]*rice_variety_requests/i.test(sql), 'SQL DDL must define rice_variety_requests table');
    assert.ok(/president_approved/i.test(sql) && /vice_president_approved/i.test(sql) && /admin_published/i.test(sql), 'SQL DDL must include dual approval columns');
    assert.ok(/'PRIVATE'/.test(sql) && /'GROUP_ONLY'/.test(sql) && /'PUBLIC'/.test(sql), 'SQL DDL must support 3-level history_visibility');
  }, { tier: 1, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F01-05: GET /health/live, /api/v1/pins, and /api/v1/issues return 200 with ≥3 approved seed pins', async () => {
    if (runtime.liveFastApi) {
      const [h, pins, issues] = await Promise.all([
        nh.apiRequest('GET', '/health/live'),
        nh.apiRequest('GET', '/api/v1/pins'),
        nh.apiRequest('GET', '/api/v1/issues')
      ]);
      assert.strictEqual(h.status, 200);
      assert.strictEqual(h.data.status, 'ok');
      assert.strictEqual(pins.status, 200);
      assert.ok(Array.isArray(pins.data) && pins.data.length >= 3);
      for (const id of ['pin-mill-01', 'pin-tractor-01', 'pin-suction-01']) {
        const found = pins.data.find((p) => p.id === id);
        assert.ok(found && found.approval_status === 'APPROVED', `Seed pin ${id} must be APPROVED`);
      }
      assert.strictEqual(issues.status, 200);
      assert.ok(Array.isArray(issues.data));
    } else {
      const { allPy } = readBackendBundle();
      assert.ok(allPy.includes('/health/live'), 'health/live route missing');
      assert.ok(allPy.includes('pin-mill-01') && allPy.includes('pin-tractor-01') && allPy.includes('pin-suction-01'), 'Seed pins missing');
    }
  }, { tier: 1, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  // ==========================================================================
  // NX-F2: Auth Header Fix & Strict Role Separation (M1 / R3, R4, R5)
  // ==========================================================================
  itNext('NX-T1-F02-01: Missing actor headers default safely to PUBLIC / "" (zero TL-PRE-01 leak)', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('GET', '/api/v1/logs', { omitActorHeaders: true });
      assert.strictEqual(res.status, 200);
      const ids = res.data.map((l) => l.id);
      assert.ok(!ids.includes('LOG-2026-02'), 'PRIVATE/internal LOG-2026-02 must NOT leak without auth headers');
      assert.ok(!ids.includes('LOG-2026-01'), 'GROUP_ONLY PLOT-101-A logs must NOT leak to unauthenticated PUBLIC');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(!/Header\(\s*default\s*=\s*["']TL-PRE-01["']/.test(mainPy), 'Backend MUST NOT default x_actor_member_code to TL-PRE-01');
      assert.ok(!/Header\(\s*default\s*=\s*["']FARMER["']/.test(mainPy), 'Backend MUST NOT default x_actor_role to FARMER (must default to PUBLIC)');
      assert.ok(/Header\(\s*default\s*=\s*["']PUBLIC["']/.test(mainPy), 'Backend must default x_actor_role to PUBLIC');
    }
  }, { tier: 1, feature: 'NX-F2', milestone: 'NX-M1', req: 'R4,R5' });

  itNext('NX-T1-F02-02: PRESIDENT and VICE_PRESIDENT remain distinct RBAC roles', async () => {
    if (runtime.liveFastApi) {
      const [presDash, vpDash] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/dashboard/executive', { actorRole: 'PRESIDENT', actorMemberCode: 'M-101' }),
        nh.apiRequest('GET', '/api/v1/dashboard/executive', { actorRole: 'VICE_PRESIDENT', actorMemberCode: 'M-103' })
      ]);
      assert.strictEqual(presDash.status, 200);
      assert.strictEqual(vpDash.status, 200);
      assert.ok(presDash.data.area_formatted && typeof presDash.data.issues_total === 'number');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(!/if\s+key\s+in\s*\(\s*["']president["']\s*,\s*["']vice_president["']\s*\)\s*:\s*\n\s*return\s+["']president["']/.test(mainPy),
        'normalize_role_tier must NOT collapse vice_president into president');
      assert.ok(/vice_president/.test(mainPy), 'Backend must explicitly handle vice_president separately');
    }
  }, { tier: 1, feature: 'NX-F2', milestone: 'NX-M1', req: 'R3,R5' });

  itNext('NX-T1-F02-03: PRESIDENT owner M-101 updates PLOT-101-A manual-size preserving points', async () => {
    if (runtime.liveFastApi) {
      const beforePlots = await nh.apiRequest('GET', '/api/v1/plots');
      const beforePlot = beforePlots.data.find((p) => p.id === 'PLOT-101-A');
      const res = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/manual-size', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        body: { rai: 13, ngan: 1, wah: 25, lock_frame_on_manual_size: true, manual_size_note: 'E2E test note' }
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.rai, 13);
      assert.strictEqual(res.data.ngan, 1);
      assert.strictEqual(res.data.wah, 25);
      assert.strictEqual(res.data.area_sqm, 21300);
      assert.strictEqual(res.data.decimal_rai, 13.31);
      assert.deepEqual(res.data.points, beforePlot.points, 'points must remain locked');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/verify_plot_ownership_or_admin/.test(mainPy), 'manual-size must use verify_plot_ownership_or_admin');
      const mod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const pres = mod.INITIAL_SESSIONS.find((s) => s.role === 'PRESIDENT');
      const plot101 = mod.INITIAL_FARM_PLOTS.find((p) => p.id === 'PLOT-101-A');
      assert.ok(mod.canManagePlot(pres, plot101), 'PRESIDENT M-101 should manage PLOT-101-A');
    }
  }, { tier: 1, feature: 'NX-F2', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F02-04: ADMIN overrides plot manual-size and privacy on PLOT-101-A', async () => {
    if (runtime.liveFastApi) {
      const sizeRes = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/manual-size', {
        actorRole: 'ADMIN',
        actorMemberCode: 'M-000',
        body: { rai: 12, ngan: 3, wah: 0, lock_frame_on_manual_size: true }
      });
      const privRes = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
        actorRole: 'ADMIN',
        actorMemberCode: 'M-000',
        body: { history_visibility: 'GROUP_ONLY' }
      });
      assert.strictEqual(sizeRes.status, 200);
      assert.strictEqual(privRes.status, 200);
    } else {
      const mod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const admin = mod.INITIAL_SESSIONS.find((s) => s.role === 'ADMIN');
      const plot101 = mod.INITIAL_FARM_PLOTS.find((p) => p.id === 'PLOT-101-A');
      assert.ok(mod.canManagePlot(admin, plot101), 'ADMIN must be able to manage any plot');
    }
  }, { tier: 1, feature: 'NX-F2', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F02-05: MEMBER owner M-104 updates own plot PLOT-104-A manual-size', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-104-A/manual-size', {
        actorRole: 'MEMBER',
        actorMemberCode: 'M-104',
        body: { rai: 7, ngan: 3, wah: 0, lock_frame_on_manual_size: false }
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.rai, 7);
      assert.strictEqual(res.data.ngan, 3);
    } else {
      const mod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const member = mod.INITIAL_SESSIONS.find((s) => s.memberId === 'M-104');
      const plot104 = mod.INITIAL_FARM_PLOTS.find((p) => p.id === 'PLOT-104-A');
      assert.ok(mod.canManagePlot(member, plot104), 'MEMBER M-104 must manage own plot PLOT-104-A');
      const mainPy = nh.readRel('backend/main.py');
      const manualSizeFn = mainPy.slice(mainPy.indexOf('def update_plot_manual_size'), mainPy.indexOf('def update_plot_history_privacy'));
      assert.ok(manualSizeFn.includes('verify_plot_ownership_or_admin'), 'update_plot_manual_size must enforce verify_plot_ownership_or_admin for ALL non-owners, not only FARMER');
    }
  }, { tier: 1, feature: 'NX-F2', milestone: 'NX-M1', req: 'R5' });

  // ==========================================================================
  // NX-F3: Context API Hydration & Mutation Sync (M1 / R5)
  // ==========================================================================
  itNext('NX-T1-F03-01: ThungLomContext hydrates plots/logs/issues/pins/varieties from /api/v1/* on startup', async () => {
    if (runtime.liveNextjs && runtime.liveFastApi) {
      const proxyRes = await nh.fetchWebRoute('/api/v1/plots');
      assert.strictEqual(proxyRes.status, 200, 'Next.js /api/v1/plots proxy rewrite must return 200');
      const parsed = JSON.parse(proxyRes.html);
      assert.ok(Array.isArray(parsed) && parsed.length >= 6);
    }
    const ctxSrc = nh.readRel('frontend/src/context/ThungLomContext.tsx');
    assert.ok(/\/api\/v1\/plots|listFarmPlots/.test(ctxSrc), 'ThungLomContext must hydrate plots from FastAPI API');
    assert.ok(/\/api\/v1\/logs|listActivityLogs/.test(ctxSrc), 'ThungLomContext must hydrate logs from FastAPI API');
    assert.ok(/\/api\/v1\/rice-varieties|listRiceVarieties/.test(ctxSrc), 'ThungLomContext must hydrate riceVarieties');
  }, { tier: 1, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F03-02: Creating activity log syncs via POST /api/v1/logs and persists', async () => {
    if (runtime.liveFastApi) {
      const createRes = await nh.apiRequest('POST', '/api/v1/logs', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        actorName: 'นายอานุก',
        body: {
          plot_id: 'PLOT-101-A',
          date: '2026-11-01',
          stage: 'ระยะแตกกอ',
          title: `E2E Log Sync ${Date.now()}`,
          note: 'ทดสอบการซิงค์บันทึก',
          done: false,
          is_public: true
        }
      });
      assert.strictEqual(createRes.status, 201);
      const logId = createRes.data.id;
      const listRes = await nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101'
      });
      assert.ok(listRes.data.some((l) => l.id === logId));
      await nh.apiRequest('DELETE', `/api/v1/logs/${encodeURIComponent(logId)}`, {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101'
      });
    } else {
      const ctxSrc = nh.readRel('frontend/src/context/ThungLomContext.tsx');
      const addFnBlock = ctxSrc.slice(ctxSrc.indexOf('const handleAddActivityLog'));
      assert.ok(/apiClient|\/api\/v1\/logs/.test(addFnBlock.slice(0, 1500)), 'handleAddActivityLog must sync to FastAPI via apiClient');
    }
  }, { tier: 1, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F03-03: Creating Service Pin syncs via POST /api/v1/pins with X-Actor-Role & X-Actor-Member-Code', async () => {
    const { spy, calls } = makeFetchSpy(201, { id: 'pin-test-1', approval_status: 'PENDING' });
    const mod = nh.loadTranspiledTsModule('types/thunglom.ts', { fetchImpl: spy });
    const client = new mod.ThungLomApiClient('http://localhost:8000');
    const farmer = mod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
    const res = await client.createServicePin({
      category: 'TRACTOR',
      name: 'รถไถทดสอบ',
      ownerName: 'เกษตรกรทดสอบ',
      phone: '081-000-0000',
      priceRate: '500 บาท / ชั่วโมง',
      description: 'บริการไถเตรียมดิน',
      lat: 19.317,
      lng: 99.985
    }, farmer);
    assert.strictEqual(res.syncedWithBackend, true);
    assert.strictEqual(res.data.approvalStatus, 'PENDING');
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].headers['X-Actor-Role'], 'FARMER');
  }, { tier: 1, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F03-04: Toggling checklist log done state syncs to backend PATCH /api/v1/logs/{log_id}', async () => {
    if (runtime.liveFastApi) {
      const createRes = await nh.apiRequest('POST', '/api/v1/logs', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        body: {
          plot_id: 'PLOT-101-A',
          date: '2026-11-02',
          stage: 'ระยะปักดำ',
          title: `Toggle Done Test ${Date.now()}`,
          note: '',
          done: false,
          is_public: true
        }
      });
      assert.strictEqual(createRes.status, 201);
      const logId = createRes.data.id;
      const patchRes = await nh.apiRequest('PATCH', `/api/v1/logs/${encodeURIComponent(logId)}`, {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        body: { done: true }
      });
      assert.strictEqual(patchRes.status, 200);
      assert.strictEqual(patchRes.data.done, true);
      await nh.apiRequest('DELETE', `/api/v1/logs/${encodeURIComponent(logId)}`, {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101'
      });
    } else {
      const ctxSrc = nh.readRel('frontend/src/context/ThungLomContext.tsx');
      const toggleIdx = ctxSrc.indexOf('const handleToggleLogDone');
      assert.ok(toggleIdx !== -1);
      const block = ctxSrc.slice(toggleIdx, toggleIdx + 1200);
      assert.ok(/apiClient|fetch\(/.test(block), 'handleToggleLogDone must sync done state to FastAPI');
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/@app\.patch\(\s*["']\/api\/v1\/logs\/\{log_id\}["']/.test(mainPy), 'Backend must expose PATCH /api/v1/logs/{log_id}');
    }
  }, { tier: 1, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T1-F03-05: Context hydrates issues, riceVarieties, and riceVarietyRequests from FastAPI', async () => {
    const ctxSrc = nh.readRel('frontend/src/context/ThungLomContext.tsx');
    assert.ok(/riceVarieties/.test(ctxSrc) && /riceVarietyRequests/.test(ctxSrc), 'ThungLomContext must expose riceVarieties and riceVarietyRequests');
    assert.ok(/\/api\/v1\/issues/.test(ctxSrc) || /listIssues|fetchIssues/i.test(ctxSrc), 'ThungLomContext must hydrate issues from FastAPI');
    assert.ok(/\/api\/v1\/rice-varieties/.test(ctxSrc) || /riceVarieties/i.test(ctxSrc), 'ThungLomContext must hydrate riceVarieties');
    if (runtime.liveNextjs && runtime.liveFastApi) {
      const res = await nh.fetchWebRoute('/api/v1/rice-varieties');
      assert.strictEqual(res.status, 200);
    }
  }, { tier: 1, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  // ==========================================================================
  // NX-F4: Circular Service Pin Markers & Pre-Pin Circle (M2 / R1)
  // ==========================================================================
  itNext('NX-T1-F04-01: Pre-pin draft marker in PIN_SERVICE mode renders as a circular marker ("จุดวงๆ")', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    const draftIdx = mapSrc.indexOf('thunglom-draft-service-pin');
    assert.ok(draftIdx !== -1);
    const draftSection = mapSrc.slice(draftIdx, draftIdx + 1200);
    // Must render a circular dot/ring (width===height + border-radius:50%/9999px or SVG <circle> or L.circleMarker)
    const hasCircularDraft = /L\.circleMarker|<circle|rounded-full|border-radius\s*:\s*(?:50%|9999px)/i.test(draftSection);
    assert.ok(hasCircularDraft, 'Draft pre-pin marker must render as a circular dot/circleMarker');
    assert.ok(!/padding:3px 10px.*● จุดที่จะปักหมุดใหม่/.test(draftSection), 'Draft marker must be updated to genuine circular pre-pin ring/dot');
  }, { tier: 1, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  itNext('NX-T1-F04-02: Clicking map in PIN_SERVICE mode moves draft circular marker to clicked coordinates', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    assert.ok(/onPickDraftPinLatLng/.test(mapSrc), 'Map must update draft pin coordinates via onPickDraftPinLatLng');
    assert.ok(/draftPinLat/.test(mapSrc) && /draftPinLng/.test(mapSrc), 'Draft marker must track draftPinLat and draftPinLng');
    if (runtime.liveNextjs) {
      const home = await nh.fetchWebRoute('/');
      assert.strictEqual(home.status, 200);
    }
  }, { tier: 1, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  itNext('NX-T1-F04-03: Saved service pins render as circular markers (not 40x40 border-radius:12px squares) with category color & center icon', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    const startIdx = mapSrc.indexOf('visibleServicePins.forEach');
    assert.ok(startIdx !== -1);
    const pinBlock = mapSrc.slice(startIdx, startIdx + 2200);
    assert.ok(!/border-radius\s*:\s*12px/.test(pinBlock), 'Service pin markers must NOT use rectangular border-radius:12px cards');
    assert.ok(/border-radius\s*:\s*(?:50%|9999px)|rounded-full|L\.circleMarker|<circle/i.test(pinBlock), 'Service pin markers must use circular geometry');
    assert.ok(/meta\.color/.test(pinBlock), 'Circular service pin markers must be color-coded by category');
    assert.ok(/<svg|icon|symbol|emoji|🏭|🚜|🌾/i.test(pinBlock), 'Circular service pin markers must display a center icon/symbol');
  }, { tier: 1, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  itNext('NX-T1-F04-04: PENDING pins ("รอตรวจสอบ") remain visible on map as circular markers with distinct pending indicator', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    const pageSrc = nh.readRel('frontend/src/app/page.tsx');
    assert.ok(!/if\s*\(\s*p\.approvalStatus\s*!==\s*['"]APPROVED['"]\s*\)\s*return\s+false/.test(mapSrc),
      'UnifiedVillageGisMap must NOT hide PENDING pins from visibleServicePins');
    assert.ok(!/\.filter\(\s*\([^)]*\)\s*=>\s*[^)]*approvalStatus\s*===\s*['"]APPROVED['"]/.test(pageSrc),
      'app/page.tsx must NOT filter map pins to APPROVED only');
    assert.ok(/รอตรวจสอบ|PENDING/.test(mapSrc), 'Map must render distinct pending indicator for PENDING pins');
  }, { tier: 1, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  itNext('NX-T1-F04-05: Clicking circular service pin selects pin to display full details & photo', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    const pageSrc = nh.readRel('frontend/src/app/page.tsx');
    assert.ok(/onSelectPin\(pin\.id\)/.test(mapSrc), 'Clicking pin marker must call onSelectPin(pin.id)');
    assert.ok(/selectedPin/.test(pageSrc) && /priceRate/.test(pageSrc) && /photoUrl/.test(pageSrc),
      'Home page detail panel must show selectedPin priceRate, photoUrl, and details');
  }, { tier: 1, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  // ==========================================================================
  // NX-F5: Pin Pending-by-Default & Single-Verifier Flow (M1/M2 / R1)
  // ==========================================================================
  itNext('NX-T1-F05-01: POST /api/v1/pins by ADMIN creates pin as PENDING ("รอตรวจสอบ"), never auto-approved', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('POST', '/api/v1/pins', {
        actorRole: 'ADMIN',
        actorName: 'แอดมินส่วนกลาง',
        body: {
          category: 'OTHER',
          name: `หมุดทดสอบแอดมิน-${Date.now()}`,
          owner_name: 'แอดมินส่วนกลาง',
          phone: '081-111-2222',
          price_rate: '400 บาท / ชั่วโมง',
          description: 'ทดสอบสถานะเริ่มต้นรอตรวจสอบ',
          lat: 19.317,
          lng: 99.985
        }
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.approval_status, 'PENDING');
      assert.strictEqual(res.data.approved_by, null);
      await nh.apiRequest('DELETE', `/api/v1/pins/${encodeURIComponent(res.data.id)}`, { actorRole: 'ADMIN' });
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const createPinFn = mainPy.slice(mainPy.indexOf('def create_service_pin'), mainPy.indexOf('def approve_or_reject_service_pin'));
      assert.ok(!/auto_approved\s*=\s*can_actor_approve_pins/.test(createPinFn), 'create_service_pin must NOT auto-approve for privileged roles');
      assert.ok(/["']approval_status["']\s*:\s*["']PENDING["']/.test(createPinFn), 'create_service_pin must always set approval_status = PENDING');
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts', {
        fetchImpl: async () => { throw new Error('offline'); }
      });
      const admin = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'ADMIN');
      const created = await tsMod.ThungLomApiClient.prototype.createServicePin({
        category: 'OTHER', name: 'ทดสอบ', ownerName: 'อ', phone: '', priceRate: '100', description: 'ทดสอบ', lat: 19.3, lng: 99.9
      }, admin);
      assert.strictEqual(created.data.approvalStatus, 'PENDING', 'Frontend fallback createServicePin must also default to PENDING for ADMIN');
    }
  }, { tier: 1, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T1-F05-02: POST /api/v1/pins by PRESIDENT creates pin as PENDING with approved_by=null', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('POST', '/api/v1/pins', {
        actorRole: 'PRESIDENT',
        actorName: 'นายอานุก',
        body: {
          category: 'MILL',
          name: `หมุดประธาน-${Date.now()}`,
          owner_name: 'นายอานุก',
          phone: '081-222-3333',
          price_rate: '12,500 บาท / ตัน',
          description: 'ทดสอบหมุดประธานเริ่มต้นรอตรวจสอบ',
          lat: 19.318,
          lng: 99.986
        }
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.approval_status, 'PENDING');
      assert.strictEqual(res.data.approved_by, null);
      await nh.apiRequest('DELETE', `/api/v1/pins/${encodeURIComponent(res.data.id)}`, { actorRole: 'PRESIDENT' });
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts', {
        fetchImpl: async () => { throw new Error('offline'); }
      });
      const pres = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'PRESIDENT');
      const created = await tsMod.ThungLomApiClient.prototype.createServicePin({
        category: 'MILL', name: 'ทดสอบ', ownerName: 'อ', phone: '', priceRate: '100', description: 'ทดสอบ', lat: 19.3, lng: 99.9
      }, pres);
      assert.strictEqual(created.data.approvalStatus, 'PENDING');
      assert.strictEqual(created.data.approvedBy, null);
    }
  }, { tier: 1, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T1-F05-03: FARMER creates PENDING pin -> MEMBER single-verifier approves to APPROVED', async () => {
    if (runtime.liveFastApi) {
      const createRes = await nh.apiRequest('POST', '/api/v1/pins', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ ทุ่งล้อม',
        body: {
          category: 'TRACTOR',
          name: `รถไถเกษตรกร-${Date.now()}`,
          owner_name: 'นางสาวดวงใจ ทุ่งล้อม',
          phone: '089-000-1111',
          price_rate: '500 บาท / ชั่วโมง',
          description: 'บริการไถนา',
          lat: 19.316,
          lng: 99.984
        }
      });
      assert.strictEqual(createRes.status, 201);
      assert.strictEqual(createRes.data.approval_status, 'PENDING');
      const appRes = await nh.apiRequest('PATCH', `/api/v1/pins/${encodeURIComponent(createRes.data.id)}/approval`, {
        actorRole: 'MEMBER',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { approval_status: 'APPROVED' }
      });
      assert.strictEqual(appRes.status, 200);
      assert.strictEqual(appRes.data.approval_status, 'APPROVED');
      assert.ok(appRes.data.approved_by, 'approved_by must be recorded');
      assert.ok(appRes.data.approved_at, 'approved_at must be recorded');
      await nh.apiRequest('DELETE', `/api/v1/pins/${encodeURIComponent(createRes.data.id)}`, { actorRole: 'ADMIN' });
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/approved_at/.test(schemasPy) && /approved_at/.test(mainPy), 'ServicePinResponse and approval endpoint must record approved_at');
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const member = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'MEMBER');
      assert.ok(tsMod.canApproveServicePins(member), 'MEMBER must be allowed to approve pins');
    }
  }, { tier: 1, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T1-F05-04: VICE_PRESIDENT single-verifier approves FARMER PENDING pin', async () => {
    if (runtime.liveFastApi) {
      const createRes = await nh.apiRequest('POST', '/api/v1/pins', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ ทุ่งล้อม',
        body: {
          category: 'SUCTION',
          name: `รถดูดข้าว-${Date.now()}`,
          owner_name: 'นางสาวดวงใจ',
          phone: '089-222-4444',
          price_rate: '600 บาท / ชั่วโมง',
          description: 'บริการดูดข้าวเปลือก',
          lat: 19.315,
          lng: 99.983
        }
      });
      assert.strictEqual(createRes.status, 201);
      const appRes = await nh.apiRequest('PATCH', `/api/v1/pins/${encodeURIComponent(createRes.data.id)}/approval`, {
        actorRole: 'VICE_PRESIDENT',
        actorName: 'นายวัชรา เดชอุปการ',
        body: { approval_status: 'APPROVED' }
      });
      assert.strictEqual(appRes.status, 200);
      assert.strictEqual(appRes.data.approval_status, 'APPROVED');
      assert.ok(String(appRes.data.approved_by).includes('วัชรา'));
      await nh.apiRequest('DELETE', `/api/v1/pins/${encodeURIComponent(createRes.data.id)}`, { actorRole: 'ADMIN' });
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const vp = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'VICE_PRESIDENT');
      assert.ok(tsMod.canApproveServicePins(vp), 'VICE_PRESIDENT must be allowed to approve pins');
    }
  }, { tier: 1, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T1-F05-05: Home page & Service Pins UI displays "รอตรวจสอบ" -> "ยืนยันแล้ว" verification flow', async () => {
    const pageSrc = nh.readRel('frontend/src/app/page.tsx');
    assert.ok(/รอตรวจสอบ/.test(pageSrc) && /ยืนยันแล้ว/.test(pageSrc), 'Home page must display Thai approval statuses รอตรวจสอบ and ยืนยันแล้ว');
    assert.ok(/canApproveServicePins/.test(pageSrc), 'Home page must gate pin verification with canApproveServicePins');
  }, { tier: 1, feature: 'NX-F5', milestone: 'NX-M2', req: 'R1' });

  // ==========================================================================
  // NX-F6: Issue 5-Stage Progress Stepper UI & Data (M1/M3 / R2)
  // ==========================================================================
  itNext('NX-T1-F06-01: POST /api/v1/issues initializes workflow_stage=SUBMITTED, member_reviewed=false, escalation_mode', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ ทุ่งล้อม',
        body: {
          plot_id: 'PLOT-102-A',
          plot_name: 'แปลงนาหนองบัวหลวง',
          target_audience: 'GROUP_ORG',
          issue_type: 'โรคใบไหม้',
          severity: 'ปานกลาง',
          detail: 'พบอาการใบไหม้บริเวณหัวแปลง',
          photo_url: 'data:image/png;base64,iVBORw0KGgo=',
          escalation_mode: 'MANUAL'
        }
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.workflow_stage, 'SUBMITTED');
      assert.strictEqual(res.data.status, 'รอดำเนินการ');
      assert.strictEqual(res.data.member_reviewed, false);
      assert.strictEqual(res.data.escalated_to_president, false);
      assert.strictEqual(res.data.escalation_mode, 'MANUAL');
      assert.strictEqual(res.data.manual_forward_confirmed, false);
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/IssueWorkflowStage|workflow_stage/.test(schemasPy), 'schemas.py must define workflow_stage');
      assert.ok(/escalation_mode/.test(schemasPy) && /member_reviewed/.test(schemasPy) && /manual_forward_confirmed/.test(schemasPy),
        'schemas.py must define R2 workflow fields');
      assert.ok(/SUBMITTED/.test(mainPy) && /MEMBER_REVIEWED/.test(mainPy) && /ESCALATED_TO_EXECUTIVES/.test(mainPy),
        'backend/main.py must implement 5-stage workflow transitions');
    }
  }, { tier: 1, feature: 'NX-F6', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T1-F06-02: /reports page renders 5-stage visual Progress Stepper with all 5 Thai stage labels', async () => {
    const reportsSrc = nh.readRel('frontend/src/app/reports/page.tsx');
    const expectedStages = [
      'รอดำเนินการ',
      'ผ่านการตรวจสอบจากสมาชิกกลุ่ม',
      'ส่งต่อถึงประธานและรองประธาน',
      'กำลังดำเนินการแก้ไข',
      'แก้ไขแล้ว'
    ];
    for (const label of expectedStages) {
      assert.ok(reportsSrc.includes(label), `/reports must display stepper stage "${label}"`);
    }
    if (runtime.liveNextjs) {
      const web = await nh.fetchWebRoute('/reports');
      assert.strictEqual(web.status, 200);
    }
  }, { tier: 1, feature: 'NX-F6', milestone: 'NX-M3', req: 'R2' });

  itNext('NX-T1-F06-03: 5-stage IssueWorkflowStage type & UI progression cover all 5 transitions cleanly', async () => {
    const tsSrc = nh.readRel('frontend/src/types/thunglom.ts');
    for (const stg of ['SUBMITTED', 'MEMBER_REVIEWED', 'ESCALATED_TO_EXECUTIVES', 'IN_PROGRESS', 'RESOLVED']) {
      assert.ok(tsSrc.includes(stg), `thunglom.ts must define IssueWorkflowStage "${stg}"`);
    }
    const reportsSrc = nh.readRel('frontend/src/app/reports/page.tsx');
    assert.ok(/workflowStage/.test(reportsSrc), 'reports/page.tsx must render stepper from issue.workflowStage');
  }, { tier: 1, feature: 'NX-F6', milestone: 'NX-M3', req: 'R2' });

  itNext('NX-T1-F06-04: Status updates ("กำลังตรวจสอบ" / "แก้ไขแล้ว") map to IN_PROGRESS / RESOLVED and populate updated_by/updated_at', async () => {
    if (runtime.liveFastApi) {
      const createRes = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: {
          plot_id: 'PLOT-102-A',
          plot_name: 'แปลงนาหนองบัวหลวง',
          target_audience: 'GROUP_ORG',
          issue_type: 'แมลงศัตรูข้าว',
          detail: 'พบเพลี้ยกระโดด',
          photo_url: 'data:image/png;base64,iVBORw0KGgo=',
          escalation_mode: 'AUTO'
        }
      });
      assert.strictEqual(createRes.status, 201);
      const id = createRes.data.id;
      const rev = await nh.apiRequest('PATCH', `/api/v1/issues/${id}/member-review`, {
        actorRole: 'MEMBER',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { escalation_mode: 'AUTO', note: 'ผ่านขั้นสมาชิก' }
      });
      assert.strictEqual(rev.status, 200);
      const inProg = await nh.apiRequest('PATCH', `/api/v1/issues/${id}/status`, {
        actorRole: 'ADMIN',
        actorName: 'แอดมินส่วนกลาง',
        body: { status: 'กำลังตรวจสอบ', solution: 'กำลังส่งทีมลงพื้นที่' }
      });
      assert.strictEqual(inProg.status, 200);
      assert.strictEqual(inProg.data.workflow_stage, 'IN_PROGRESS');
      const resolved = await nh.apiRequest('PATCH', `/api/v1/issues/${id}/status`, {
        actorRole: 'ADMIN',
        actorName: 'แอดมินส่วนกลาง',
        body: { status: 'แก้ไขแล้ว', solution: 'แก้ไขเรียบร้อย' }
      });
      assert.strictEqual(resolved.status, 200);
      assert.strictEqual(resolved.data.workflow_stage, 'RESOLVED');
      assert.ok(resolved.data.updated_by && resolved.data.updated_at, 'updated_by and updated_at must be populated');
    } else {
      const { allPy } = readBackendBundle();
      assert.ok(/IN_PROGRESS/.test(allPy) && /RESOLVED/.test(allPy), 'Backend must map statuses to IN_PROGRESS and RESOLVED');
      assert.ok(/updated_by/.test(allPy) && /updated_at/.test(allPy), 'Backend IssueReportResponse must include updated_by and updated_at');
    }
  }, { tier: 1, feature: 'NX-F6', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T1-F06-05: /reports card renders escalationMode (Auto/Manual), memberReviewedBy, and escalatedBy metadata', async () => {
    const reportsSrc = nh.readRel('frontend/src/app/reports/page.tsx');
    assert.ok(/escalationMode/.test(reportsSrc), 'reports/page.tsx must show escalationMode');
    assert.ok(/memberReviewedBy/.test(reportsSrc), 'reports/page.tsx must show memberReviewedBy');
    assert.ok(/escalatedBy/.test(reportsSrc), 'reports/page.tsx must show escalatedBy');
  }, { tier: 1, feature: 'NX-F6', milestone: 'NX-M3', req: 'R2' });

  // ==========================================================================
  // NX-F7: Mandatory Member Screening & Auto/Manual Forwarding (M1/M3 / R2)
  // ==========================================================================
  itNext('NX-T1-F07-01: MEMBER review with AUTO mode automatically escalates to ESCALATED_TO_EXECUTIVES', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: {
          plot_id: 'PLOT-102-A',
          plot_name: 'แปลงนาหนองบัวหลวง',
          target_audience: 'GROUP_ORG',
          issue_type: 'โรคใบจุด',
          detail: 'พบใบจุดสีน้ำตาล',
          photo_url: 'data:image/png;base64,iVBORw0KGgo=',
          escalation_mode: 'AUTO'
        }
      });
      assert.strictEqual(cr.status, 201);
      const rev = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { escalation_mode: 'AUTO', note: 'ตรวจสอบเบื้องต้นแล้ว' }
      });
      assert.strictEqual(rev.status, 200);
      assert.strictEqual(rev.data.member_reviewed, true);
      assert.strictEqual(rev.data.escalation_mode, 'AUTO');
      assert.strictEqual(rev.data.escalated_to_president, true);
      assert.strictEqual(rev.data.workflow_stage, 'ESCALATED_TO_EXECUTIVES');
      assert.strictEqual(rev.data.status, 'กำลังตรวจสอบ');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/@app\.patch\(\s*["']\/api\/v1\/issues\/\{issue_id\}\/member-review["']/.test(mainPy),
        'Backend must implement PATCH /api/v1/issues/{issue_id}/member-review');
    }
  }, { tier: 1, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T1-F07-02: MEMBER review with MANUAL mode stops at MEMBER_REVIEWED without auto-escalating', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: {
          plot_id: 'PLOT-102-A',
          plot_name: 'แปลงนาหนองบัวหลวง',
          target_audience: 'GROUP_ORG',
          issue_type: 'น้ำท่วมขัง',
          detail: 'รอประเมินหน้างานเพิ่มเติม',
          photo_url: 'data:image/png;base64,iVBORw0KGgo=',
          escalation_mode: 'MANUAL'
        }
      });
      assert.strictEqual(cr.status, 201);
      const rev = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { escalation_mode: 'MANUAL', note: 'รอประเมินหน้างาน' }
      });
      assert.strictEqual(rev.status, 200);
      assert.strictEqual(rev.data.member_reviewed, true);
      assert.strictEqual(rev.data.workflow_stage, 'MEMBER_REVIEWED');
      assert.strictEqual(rev.data.escalated_to_president, false);
      assert.strictEqual(rev.data.manual_forward_confirmed, false);
    } else {
      const { allPy } = readBackendBundle();
      assert.ok(/MEMBER_REVIEWED/.test(allPy) && /MANUAL/.test(allPy) && /AUTO/.test(allPy),
        'Backend must implement AUTO vs MANUAL escalation mode');
    }
  }, { tier: 1, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T1-F07-03: Explicit forward confirmation on MANUAL reviewed issue sets escalated_to_president=true', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: {
          plot_id: 'PLOT-102-A',
          plot_name: 'แปลงนาหนองบัวหลวง',
          target_audience: 'GROUP_ORG',
          issue_type: 'วัชพืช',
          detail: 'ต้องส่งต่อผู้บริหาร',
          photo_url: 'data:image/png;base64,iVBORw0KGgo=',
          escalation_mode: 'MANUAL'
        }
      });
      await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { escalation_mode: 'MANUAL' }
      });
      const esc = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/escalate`, {
        actorRole: 'MEMBER',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { forward_to_executives: true }
      });
      assert.strictEqual(esc.status, 200);
      assert.strictEqual(esc.data.escalated_to_president, true);
      assert.strictEqual(esc.data.manual_forward_confirmed, true);
      assert.strictEqual(esc.data.workflow_stage, 'ESCALATED_TO_EXECUTIVES');
      assert.ok(esc.data.escalated_by && esc.data.escalated_at);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/forward_to_executives/.test(mainPy) || /IssueEscalate/.test(nh.readRel('backend/schemas.py')),
        'Escalate endpoint must support forward_to_executives confirmation');
    }
  }, { tier: 1, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T1-F07-04: PRESIDENT, VICE_PRESIDENT, and ADMIN can update escalated issue progress status', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: {
          plot_id: 'PLOT-102-A',
          plot_name: 'แปลงนาหนองบัวหลวง',
          target_audience: 'GROUP_ORG',
          issue_type: 'ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน',
          detail: 'ทดสอบอัปเดตสถานะโดยผู้บริหาร',
          photo_url: 'data:image/png;base64,iVBORw0KGgo=',
          escalation_mode: 'AUTO'
        }
      });
      await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { escalation_mode: 'AUTO' }
      });
      for (const [role, st] of [['PRESIDENT', 'กำลังตรวจสอบ'], ['VICE_PRESIDENT', 'กำลังตรวจสอบ'], ['ADMIN', 'แก้ไขแล้ว']]) {
        const res = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
          actorRole: role,
          actorName: role,
          body: { status: st, solution: `อัปเดตโดย ${role}` }
        });
        assert.strictEqual(res.status, 200, `${role} must be allowed to update escalated issue status`);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const startIdx = mainPy.indexOf('def update_issue_status');
      const statusFn = mainPy.slice(startIdx, startIdx + 2000);
      assert.ok(/vice_president/.test(statusFn) && /president/.test(statusFn) && /admin/.test(statusFn),
        'update_issue_status must allow PRESIDENT, VICE_PRESIDENT, and ADMIN');
    }
  }, { tier: 1, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T1-F07-05: /reports UI has Auto/Manual escalation selector and Manual forward confirm checkbox/action', async () => {
    const reportsSrc = nh.readRel('frontend/src/app/reports/page.tsx');
    assert.ok(/AUTO/.test(reportsSrc) && /MANUAL/.test(reportsSrc), '/reports must expose AUTO and MANUAL forwarding options');
    assert.ok(/handleMemberReviewIssue|memberReview/i.test(reportsSrc), '/reports must wire mandatory member review action');
    assert.ok(/checkbox|radio|type="checkbox"|type="radio"|อัตโนมัติ|กำหนดเอง/.test(reportsSrc), '/reports must include tick/radio control for Auto/Manual forwarding');
  }, { tier: 1, feature: 'NX-F7', milestone: 'NX-M3', req: 'R2' });

  // ==========================================================================
  // NX-F8: Rice Variety Request & Dual Approval Workflow (M1/M4 / R3)
  // ==========================================================================
  itNext('NX-T1-F08-01: GET /api/v1/rice-varieties returns ≥5 default varieties', async () => {
    if (runtime.liveFastApi) {
      const [vRes, rRes] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/rice-varieties'),
        nh.apiRequest('GET', '/api/v1/rice-variety-requests')
      ]);
      assert.strictEqual(vRes.status, 200);
      assert.strictEqual(rRes.status, 200);
      const codes = vRes.data.map((v) => v.code);
      for (const c of ['RD43', 'KDML105', 'RD6', 'RD79', 'RICEBERRY']) {
        assert.ok(codes.includes(c), `Missing default rice variety ${c}`);
      }
    } else {
      const { allPy } = readBackendBundle();
      assert.ok(/\/api\/v1\/rice-varieties/.test(allPy), 'Backend must expose /api/v1/rice-varieties');
      assert.ok(/\/api\/v1\/rice-variety-requests/.test(allPy), 'Backend must expose /api/v1/rice-variety-requests');
    }
  }, { tier: 1, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T1-F08-02: MEMBER/FARMER submits rice variety request starting as PENDING_APPROVAL', async () => {
    if (runtime.liveFastApi) {
      const code = `RD${Date.now().toString().slice(-4)}`;
      const res = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        actorMemberCode: 'M-104',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { code, name_th: `ข้าวทดสอบ ${code}`, description: 'พันธุ์ทดสอบ', harvest_days: 120 }
      });
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.data.status, 'PENDING_APPROVAL');
      assert.strictEqual(res.data.president_approved, false);
      assert.strictEqual(res.data.vice_president_approved, false);
      assert.strictEqual(res.data.admin_published, false);
    } else {
      const { allPy } = readBackendBundle();
      assert.ok(/PENDING_APPROVAL/.test(allPy) && /READY_FOR_ADMIN/.test(allPy) && /PUBLISHED/.test(allPy),
        'Backend must implement rice variety request status machine');
    }
  }, { tier: 1, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T1-F08-03: PRESIDENT approval alone keeps PENDING_APPROVAL; adding VICE_PRESIDENT sets READY_FOR_ADMIN', async () => {
    if (runtime.liveFastApi) {
      const code = `RD85T${Date.now().toString().slice(-3)}`;
      const cr = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        actorMemberCode: 'M-104',
        actorName: 'นายสมศักดิ์ รักนา',
        body: { code, name_th: `ข้าว กข ${code}`, description: 'พันธุ์ทนทาน', harvest_days: 120 }
      });
      assert.strictEqual(cr.status, 201);
      const id = cr.data.id;

      const p1 = await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${id}/approve`, {
        actorRole: 'PRESIDENT',
        actorName: 'นายอานุก',
        body: { decision: 'APPROVE' }
      });
      assert.strictEqual(p1.status, 200);
      assert.strictEqual(p1.data.president_approved, true);
      assert.strictEqual(p1.data.vice_president_approved, false);
      assert.strictEqual(p1.data.status, 'PENDING_APPROVAL');

      const p2 = await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${id}/approve`, {
        actorRole: 'VICE_PRESIDENT',
        actorName: 'นายวัชรา เดชอุปการ',
        body: { decision: 'APPROVE' }
      });
      assert.strictEqual(p2.status, 200);
      assert.strictEqual(p2.data.president_approved, true);
      assert.strictEqual(p2.data.vice_president_approved, true);
      assert.strictEqual(p2.data.status, 'READY_FOR_ADMIN');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/\/api\/v1\/rice-variety-requests\/\{req_id\}\/approve/.test(mainPy),
        'Backend must implement PATCH /api/v1/rice-variety-requests/{req_id}/approve');
    }
  }, { tier: 1, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T1-F08-04: ADMIN publishes READY_FOR_ADMIN request into GET /api/v1/rice-varieties', async () => {
    if (runtime.liveFastApi) {
      const code = `RD85P${Date.now().toString().slice(-3)}`;
      const cr = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'FARMER',
        actorMemberCode: 'M-102',
        actorName: 'นางสาวดวงใจ',
        body: { code, name_th: `ข้าว กข ${code}`, description: 'พันธุ์เผยแพร่', harvest_days: 115 }
      });
      const id = cr.data.id;
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${id}/approve`, {
        actorRole: 'PRESIDENT',
        actorName: 'นายอานุก',
        body: { decision: 'APPROVE' }
      });
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${id}/approve`, {
        actorRole: 'VICE_PRESIDENT',
        actorName: 'นายวัชรา',
        body: { decision: 'APPROVE' }
      });
      const pub = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${id}/publish`, {
        actorRole: 'ADMIN',
        actorName: 'แอดมินส่วนกลาง'
      });
      assert.ok(pub.status === 200 || pub.status === 201);
      assert.strictEqual(pub.data.admin_published, true);
      assert.strictEqual(pub.data.status, 'PUBLISHED');

      const list = await nh.apiRequest('GET', '/api/v1/rice-varieties');
      assert.ok(list.data.some((v) => v.code === code), 'Published rice variety must appear in /api/v1/rice-varieties');
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/\/api\/v1\/rice-variety-requests\/\{req_id\}\/publish/.test(mainPy),
        'Backend must implement POST /api/v1/rice-variety-requests/{req_id}/publish');
    }
  }, { tier: 1, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T1-F08-05: /varieties route, RiceVarietyWorkflowPanel.tsx, and AppShell.tsx nav link exist', async () => {
    assert.ok(nh.existsRel('frontend/src/app/varieties/page.tsx'), 'frontend/src/app/varieties/page.tsx must exist');
    assert.ok(nh.existsRel('frontend/src/components/RiceVarietyWorkflowPanel.tsx'), 'RiceVarietyWorkflowPanel.tsx must exist');
    const shellSrc = nh.readRel('frontend/src/components/AppShell.tsx');
    assert.ok(/['"]\/varieties['"]/.test(shellSrc), 'AppShell.tsx NAV_ITEMS must link to /varieties');
    const panelSrc = nh.readRel('frontend/src/components/RiceVarietyWorkflowPanel.tsx');
    assert.ok(/presidentApproved/.test(panelSrc) && /vicePresidentApproved/.test(panelSrc),
      'RiceVarietyWorkflowPanel must display independent President and Vice President approvals');
    if (runtime.liveNextjs) {
      const web = await nh.fetchWebRoute('/varieties');
      assert.strictEqual(web.status, 200);
    }
  }, { tier: 1, feature: 'NX-F8', milestone: 'NX-M4', req: 'R3' });

  // ==========================================================================
  // NX-F9: Dynamic Rice Variety Propagation Across System (M2/M4/M5 / R3)
  // ==========================================================================
  itNext('NX-T1-F09-01: Draw New Plot form on UnifiedVillageGisMap uses dynamic riceVarieties (no hardcoded 5-item list)', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    assert.ok(/riceVarieties/.test(mapSrc), 'UnifiedVillageGisMap must consume dynamic riceVarieties from Context/props');
    assert.ok(/riceVarieties\.map/.test(mapSrc), 'Draw New Plot variety <select> must render options from riceVarieties.map(...)');
  }, { tier: 1, feature: 'NX-F9', milestone: 'NX-M2,NX-M4', req: 'R3' });

  itNext('NX-T1-F09-02: Edit/Measure Plot panel and InteractiveSatelliteMap use dynamic riceVarieties', async () => {
    const pageSrc = nh.readRel('frontend/src/app/page.tsx');
    const satSrc = nh.readRel('frontend/src/components/InteractiveSatelliteMap.tsx');
    assert.ok(/riceVarieties/.test(pageSrc), 'app/page.tsx must use dynamic riceVarieties');
    assert.ok(/riceVarieties/.test(satSrc), 'InteractiveSatelliteMap.tsx must use dynamic riceVarieties');
  }, { tier: 1, feature: 'NX-F9', milestone: 'NX-M2,NX-M4', req: 'R3' });

  itNext('NX-T1-F09-03: /checklists resolves dynamic riceVarieties codes to Thai names', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/riceVarieties/.test(chkSrc), 'app/checklists/page.tsx must resolve variety names dynamically from riceVarieties');
  }, { tier: 1, feature: 'NX-F9', milestone: 'NX-M4,NX-M5', req: 'R3' });

  itNext('NX-T1-F09-04: CommunityRosterPanel uses dynamic riceVarieties from Context', async () => {
    const comSrc = nh.readRel('frontend/src/components/CommunityRosterPanel.tsx');
    assert.ok(/riceVarieties/.test(comSrc), 'CommunityRosterPanel.tsx must use dynamic riceVarieties');
  }, { tier: 1, feature: 'NX-F9', milestone: 'NX-M5', req: 'R3' });

  itNext('NX-T1-F09-05: WeatherMarketPanel reflects dynamic riceVarieties cleanly', async () => {
    const wSrc = nh.readRel('frontend/src/components/WeatherMarketPanel.tsx');
    assert.ok(/riceVarieties/.test(wSrc), 'WeatherMarketPanel.tsx must consume dynamic riceVarieties');
  }, { tier: 1, feature: 'NX-F9', milestone: 'NX-M5', req: 'R3' });

  // ==========================================================================
  // NX-F10: Checklists Member Selector & Per-Plot Cards (M5 / R4)
  // ==========================================================================
  itNext('NX-T1-F10-01: /checklists displays a clear Member Selector listing plot owners', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/selectedMemberId|selectedMember/.test(chkSrc), '/checklists must implement member selection state');
    assert.ok(/สมาชิก|รายบุคคล/.test(chkSrc), '/checklists must provide member selector UI');
  }, { tier: 1, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  itNext('NX-T1-F10-02: /checklists separates multi-plot records into distinct per-plot cards/sections', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/memberPlots\.map|filteredPlots\.map|visiblePlots\.map|plots\.filter/.test(chkSrc),
      '/checklists must map over the selected member’s plots to render separated per-plot cards');
    assert.ok(!/selectedPlot\.name\s*\}\s*<\/h1>[\s\S]*selectedPlot\.id\s*\)\s*filter/.test(chkSrc) || /memberPlots\.map/.test(chkSrc),
      '/checklists must not restrict view to a single plot dropdown only');
  }, { tier: 1, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  itNext('NX-T1-F10-03: /checklists isolates displayed plots to the selected member', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/p\.memberId\s*===\s*selectedMemberId|memberId\s*===/i.test(chkSrc),
      '/checklists must filter displayed per-plot cards by selectedMemberId');
  }, { tier: 1, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  itNext('NX-T1-F10-04: Adding activity log on /checklists targets the specific plot card (plotId)', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/memberPlots\.map|filteredPlots\.map|visiblePlots\.map/.test(chkSrc),
      '/checklists must render separated per-plot cards before adding logs per card');
    assert.ok(/plotId/.test(chkSrc) && /handleAddActivityLog/.test(chkSrc),
      '/checklists add-log handler must target specific plotId per plot card');
  }, { tier: 1, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  itNext('NX-T1-F10-05: /checklists status/stage filters apply cleanly to per-plot cards without (N) counts', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/memberPlots\.map|filteredPlots\.map|visiblePlots\.map/.test(chkSrc),
      '/checklists must apply status/stage filters across separated per-plot cards');
    assert.ok(/ยังไม่เสร็จ/.test(chkSrc) && /ทำเสร็จแล้ว/.test(chkSrc) && /ทั้งหมด/.test(chkSrc));
    const r6a = nh.validateR6A_NoParenthesizedCounts().filter((v) => v.file.includes('checklists'));
    assert.strictEqual(r6a.length, 0, `R6-A violation in checklists: ${JSON.stringify(r6a)}`);
  }, { tier: 1, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4,R6' });

  // ==========================================================================
  // NX-F11: 3-Level Sharing Enforcement (PRIVATE, GROUP_ONLY, PUBLIC) (M1/M5 / R4)
  // ==========================================================================
  itNext('NX-T1-F11-01: PRIVATE plot logs visible ONLY to owner & ADMIN; hidden from MEMBER, FARMER, PUBLIC', async () => {
    if (runtime.liveFastApi) {
      await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        body: { history_visibility: 'PRIVATE' }
      });
      const [ownerR, adminR, memberR, farmerR, pubR] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'PRESIDENT', actorMemberCode: 'M-101' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'ADMIN', actorMemberCode: 'M-000' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'MEMBER', actorMemberCode: 'M-104' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'FARMER', actorMemberCode: 'M-102' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { omitActorHeaders: true })
      ]);
      assert.ok(ownerR.data.length >= 1 && adminR.data.length >= 1);
      assert.strictEqual(memberR.data.length, 0);
      assert.strictEqual(farmerR.data.length, 0);
      assert.strictEqual(pubR.data.length, 0);
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const plot = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'PRIVATE' };
      const log = { ...tsMod.INITIAL_ACTIVITY_LOGS[0], isPublic: true };
      const owner = tsMod.INITIAL_SESSIONS.find((s) => s.memberId === 'M-101');
      const admin = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'ADMIN');
      const member = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'MEMBER');
      const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
      assert.strictEqual(tsMod.canViewActivityLog(owner, plot, log), true);
      assert.strictEqual(tsMod.canViewActivityLog(admin, plot, log), true);
      assert.strictEqual(tsMod.canViewActivityLog(member, plot, log), false, 'PRIVATE must block MEMBER');
      assert.strictEqual(tsMod.canViewActivityLog(farmer, plot, log), false, 'PRIVATE must block FARMER');
    }
  }, { tier: 1, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T1-F11-02: GROUP_ONLY plot logs visible to MEMBER/VICE_PRESIDENT, hidden from FARMER and PUBLIC', async () => {
    if (runtime.liveFastApi) {
      await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        body: { history_visibility: 'GROUP_ONLY' }
      });
      const [memberR, vpR, farmerR, pubR] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'MEMBER', actorMemberCode: 'M-104' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'VICE_PRESIDENT', actorMemberCode: 'M-103' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'FARMER', actorMemberCode: 'M-102' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { omitActorHeaders: true })
      ]);
      assert.ok(memberR.data.length >= 1, 'MEMBER must see GROUP_ONLY public logs');
      assert.ok(vpR.data.length >= 1, 'VICE_PRESIDENT must see GROUP_ONLY public logs');
      assert.strictEqual(farmerR.data.length, 0, 'FARMER must NOT see GROUP_ONLY logs');
      assert.strictEqual(pubR.data.length, 0, 'PUBLIC must NOT see GROUP_ONLY logs');
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const plot = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'GROUP_ONLY' };
      const log = { ...tsMod.INITIAL_ACTIVITY_LOGS[0], isPublic: true };
      const member = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'MEMBER');
      const vp = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'VICE_PRESIDENT');
      const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
      assert.strictEqual(tsMod.canViewActivityLog(member, plot, log), true, 'GROUP_ONLY must allow MEMBER');
      assert.strictEqual(tsMod.canViewActivityLog(vp, plot, log), true, 'GROUP_ONLY must allow VICE_PRESIDENT');
      assert.strictEqual(tsMod.canViewActivityLog(farmer, plot, log), false, 'GROUP_ONLY must block FARMER');
    }
  }, { tier: 1, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T1-F11-03: PUBLIC plot logs visible to FARMER and unauthenticated PUBLIC', async () => {
    if (runtime.liveFastApi) {
      await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-B/privacy', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        body: { history_visibility: 'PUBLIC' }
      });
      const [farmerR, pubR] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-B', { actorRole: 'FARMER', actorMemberCode: 'M-102' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-B', { omitActorHeaders: true })
      ]);
      assert.ok(farmerR.data.length >= 1, 'FARMER must see PUBLIC logs');
      assert.ok(pubR.data.length >= 1, 'PUBLIC must see PUBLIC logs');
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const plot = { ...tsMod.INITIAL_FARM_PLOTS[1], historyVisibility: 'PUBLIC' };
      const log = { ...tsMod.INITIAL_ACTIVITY_LOGS[4], isPublic: true };
      const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
      assert.strictEqual(tsMod.canViewActivityLog(farmer, plot, log), true, 'PUBLIC must allow FARMER');
    }
  }, { tier: 1, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T1-F11-04: Legacy visibility enums (PRIVATE_ALL, SELECTIVE, PUBLIC_ALL) normalize cleanly', async () => {
    if (runtime.liveFastApi) {
      for (const [legacy, norm] of [['PRIVATE_ALL', 'PRIVATE'], ['SELECTIVE', 'GROUP_ONLY'], ['PUBLIC_ALL', 'PUBLIC']]) {
        const res = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
          actorRole: 'PRESIDENT',
          actorMemberCode: 'M-101',
          body: { history_visibility: legacy }
        });
        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.data.history_visibility, norm);
      }
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const plotSelective = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'SELECTIVE' };
      const log = { ...tsMod.INITIAL_ACTIVITY_LOGS[0], isPublic: true };
      const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
      assert.strictEqual(tsMod.canViewActivityLog(farmer, plotSelective, log), false,
        'Legacy SELECTIVE must normalize to GROUP_ONLY and block FARMER');
    }
  }, { tier: 1, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T1-F11-05: /checklists enforces 3-level privacy UI labels and restriction notices', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/PRIVATE/.test(chkSrc) && /GROUP_ONLY/.test(chkSrc) && /PUBLIC/.test(chkSrc),
      '/checklists must use canonical 3-level visibility modes PRIVATE, GROUP_ONLY, PUBLIC');
    assert.ok(/canViewActivityLog/.test(chkSrc), '/checklists must filter visible logs using canViewActivityLog');
  }, { tier: 1, feature: 'NX-F11', milestone: 'NX-M5', req: 'R4' });

  // ==========================================================================
  // NX-F12: R6 Language, No-(N) & No-Certificate Cleanup (M1/M4/M5 / R6)
  // ==========================================================================
  itNext('NX-T1-F12-01: Rule R6-A — Zero (N) parenthesized counts on menus, tabs, or filters across frontend/src', async () => {
    const violations = nh.validateR6A_NoParenthesizedCounts();
    assert.strictEqual(violations.length, 0, `R6-A (N) count violations found: ${JSON.stringify(violations)}`);
  }, { tier: 1, feature: 'NX-F12', milestone: 'NX-M4,NX-M5', req: 'R6' });

  itNext('NX-T1-F12-02: Rule R6-B — Zero active SaleCertificatePanel component, imports, or certificate strings', async () => {
    const violations = nh.validateR6B_NoSaleCertificate();
    assert.strictEqual(violations.length, 0, `R6-B Sale Certificate violations found: ${JSON.stringify(violations)}`);
  }, { tier: 1, feature: 'NX-F12', milestone: 'NX-M5', req: 'R6' });

  itNext('NX-T1-F12-03: Rule R6-C — Zero forbidden colloquial Thai phrases across frontend, backend, and SQL', async () => {
    const violations = nh.validateR6C_FormalThai();
    assert.strictEqual(violations.length, 0, `R6-C colloquial Thai violations found: ${JSON.stringify(violations)}`);
  }, { tier: 1, feature: 'NX-F12', milestone: 'NX-M1,NX-M5', req: 'R6' });

  itNext('NX-T1-F12-04: Rule R6-C Allowlist — Permitted domain terms "แอดมิน" and "ปักหมุด" pass cleanly', async () => {
    assert.deepEqual(nh.detectR6CColloquial('แจ้งแอดมินระบบและปักหมุดบริการหมู่บ้าน'), []);
    assert.deepEqual(nh.detectR6CColloquial('โหมดปักหมุดพิกัดโดยแอดมินส่วนกลาง'), []);
  }, { tier: 1, feature: 'NX-F12', milestone: 'NX-M1,NX-M4,NX-M5', req: 'R6' });

  itNext('NX-T1-F12-05: Compiler gate (tsc --noEmit) & live routes pass without R6 violations', async () => {
    const tc = nh.runFrontendTypecheck();
    assert.ok(tc.ok, `tsc --noEmit failed:\n${tc.output}`);
    if (runtime.liveNextjs) {
      for (const route of ['/', '/checklists', '/reports', '/varieties', '/community', '/weather', '/login']) {
        const page = await nh.fetchWebRoute(route);
        assert.strictEqual(page.status, 200, `Route ${route} returned ${page.status}`);
        assert.strictEqual(nh.detectR6CColloquial(page.html).length, 0, `Colloquial Thai found in SSR HTML of ${route}`);
        assert.ok(!page.html.includes('ใบรับรองประวัติการเพาะปลูกข้าว'), `Certificate string found in SSR HTML of ${route}`);
      }
    }
  }, { tier: 1, feature: 'NX-F12', milestone: 'NX-M5', req: 'R6' });
});
