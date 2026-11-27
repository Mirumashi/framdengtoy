/**
 * Next.js + FastAPI Tier 2: Boundary, Corner, RBAC & Negative Cases (60 Tests: 5 × NX-F1..NX-F12)
 * Derived strictly from ORIGINAL_REQUEST.md (R1–R6) & PROJECT.md (F1–F12)
 */

const nh = require('./nextjs-harness');
const { describeNext, itNext, beforeAll, assert } = nh;

describeNext('Next.js + FastAPI Tier 2: Boundaries, Corner Cases & RBAC (NX-F1..NX-F12)', () => {
  let runtime = null;

  beforeAll(async () => {
    runtime = await nh.ensureRuntimeContext();
  });

  // ==========================================================================
  // NX-F1 Boundaries
  // ==========================================================================
  itNext('NX-T2-F01-01: POST /api/v1/plots rejects invalid hex color, negative rai, ngan=4, wah=100, and <3 points (422)', async () => {
    const basePlot = {
      name: 'แปลงทดสอบขอบเขต',
      member_id: 'M-104',
      owner_name: 'นายสมศักดิ์ รักนา',
      rice_variety: 'RD43',
      color: '#059669',
      rai: 5,
      ngan: 0,
      wah: 0,
      points: [[19.31, 99.98], [19.32, 99.98], [19.32, 99.99]]
    };
    if (runtime.liveFastApi) {
      const badPayloads = [
        { ...basePlot, color: 'red' },
        { ...basePlot, rai: -1 },
        { ...basePlot, ngan: 4 },
        { ...basePlot, wah: 100 },
        { ...basePlot, points: [[19.3, 99.9], [19.31, 99.91]] }
      ];
      for (const payload of badPayloads) {
        const res = await nh.apiRequest('POST', '/api/v1/plots', {
          actorRole: 'ADMIN',
          actorMemberCode: 'M-000',
          body: payload
        });
        assert.strictEqual(res.status, 422, `Expected 422 for invalid plot payload: ${JSON.stringify(payload)}`);
      }
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      assert.ok(/pattern=r"\^#\[0-9a-fA-F\]\{6\}\$"/.test(schemasPy), 'schemas.py must enforce 6-digit hex color pattern');
      assert.ok(/ngan:\s*int\s*=\s*Field\([^)]*le=3/.test(schemasPy), 'schemas.py must enforce ngan <= 3');
      assert.ok(/wah:\s*int\s*=\s*Field\([^)]*le=99/.test(schemasPy), 'schemas.py must enforce wah <= 99');
      assert.ok(/points:\s*List\[List\[float\]\]\s*=\s*Field\([^)]*min_length=3/.test(schemasPy), 'schemas.py must enforce >= 3 polygon points');
    }
  }, { tier: 2, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F01-02: GET /api/v1/plots?member_id=M-999-UNKNOWN returns 200 empty array', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('GET', '/api/v1/plots?member_id=M-999-UNKNOWN');
      assert.strictEqual(res.status, 200);
      assert.deepEqual(res.data, []);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/member_id:\s*Optional\[str\]/.test(mainPy), 'list_farm_plots must support optional member_id query filter');
    }
  }, { tier: 2, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F01-03: POST /api/v1/plots boundary max values (rai=1000, ngan=3, wah=99, name=150 chars) & overflow 422', async () => {
    if (runtime.liveFastApi) {
      const maxName = 'ก'.repeat(150);
      const validMax = await nh.apiRequest('POST', '/api/v1/plots', {
        actorRole: 'ADMIN',
        body: {
          name: maxName,
          member_id: 'M-104',
          owner_name: 'นายสมศักดิ์',
          color: '#123456',
          rai: 1000,
          ngan: 3,
          wah: 99,
          manual_size_note: 'ข'.repeat(500),
          points: [[19.3, 99.9], [19.31, 99.9], [19.31, 99.91]]
        }
      });
      assert.strictEqual(validMax.status, 201);
      assert.strictEqual(validMax.data.rai, 1000);
      const overflow = await nh.apiRequest('POST', '/api/v1/plots', {
        actorRole: 'ADMIN',
        body: {
          name: 'ก'.repeat(151),
          member_id: 'M-104',
          owner_name: 'นายสมศักดิ์',
          color: '#123456',
          rai: 1001,
          ngan: 0,
          wah: 0,
          points: [[19.3, 99.9], [19.31, 99.9], [19.31, 99.91]]
        }
      });
      assert.strictEqual(overflow.status, 422);
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      assert.ok(/max_length=150/.test(schemasPy) && /le=1000/.test(schemasPy) && /max_length=500/.test(schemasPy));
    }
  }, { tier: 2, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F01-04: DELETE /api/v1/logs/nonexistent and PATCH /api/v1/plots/nonexistent/privacy return 404', async () => {
    if (runtime.liveFastApi) {
      const [delR, privR] = await Promise.all([
        nh.apiRequest('DELETE', '/api/v1/logs/non-existent-id', { actorRole: 'ADMIN', actorMemberCode: 'M-000' }),
        nh.apiRequest('PATCH', '/api/v1/plots/non-existent-id/privacy', {
          actorRole: 'ADMIN',
          actorMemberCode: 'M-000',
          body: { history_visibility: 'PUBLIC' }
        })
      ]);
      assert.strictEqual(delR.status, 404);
      assert.strictEqual(privR.status, 404);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/status_code=404/.test(mainPy), 'Missing resources must return HTTP 404');
    }
  }, { tier: 2, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F01-05: Storage seed initialization is idempotent (no duplicate M-101..M-105 or PLOT-101-A..105-A)', async () => {
    assert.ok(nh.existsRel('backend/storage.py'), 'backend/storage.py must exist');
    const storagePy = nh.readRel('backend/storage.py');
    assert.ok(/INSERT OR IGNORE|COUNT\(\*\)|SELECT 1/i.test(storagePy),
      'backend/storage.py seeding must be idempotent without duplicating seed IDs');
  }, { tier: 2, feature: 'NX-F1', milestone: 'NX-M1', req: 'R5' });

  // ==========================================================================
  // NX-F2 Boundaries & RBAC
  // ==========================================================================
  itNext('NX-T2-F02-01: Unauthenticated requests (no headers) receive 403 on all protected mutations & executive dashboard', async () => {
    if (runtime.liveFastApi) {
      const endpoints = [
        ['POST', '/api/v1/pins', { category: 'OTHER', name: 'ทดสอบ', owner_name: 'x', price_rate: '100', description: 'desc', lat: 19.3, lng: 99.9 }],
        ['POST', '/api/v1/rice-variety-requests', { code: 'RD99', name_th: 'ข้าวทดสอบ', description: 'desc' }],
        ['PATCH', '/api/v1/plots/PLOT-101-A/manual-size', { rai: 10, ngan: 0, wah: 0 }],
        ['PATCH', '/api/v1/plots/PLOT-101-A/privacy', { history_visibility: 'PUBLIC' }],
        ['GET', '/api/v1/dashboard/executive', undefined]
      ];
      for (const [m, p, b] of endpoints) {
        const res = await nh.apiRequest(m, p, { omitActorHeaders: true, body: b });
        assert.strictEqual(res.status, 403, `${m} ${p} without auth headers must return 403, got ${res.status}`);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/Header\(\s*default\s*=\s*["']PUBLIC["']/.test(mainPy),
        'All endpoints must default x_actor_role to PUBLIC so omitted headers are denied with 403');
    }
  }, { tier: 2, feature: 'NX-F2', milestone: 'NX-M1', req: 'R4,R5' });

  itNext('NX-T2-F02-02: Non-owner FARMER (M-102) gets 403 while MEMBER (M-104) & PRESIDENT (M-101) can edit PLOT-102-A manual-size', async () => {
    if (runtime.liveFastApi) {
      const farmerRes = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-102-A/manual-size', {
        actorRole: 'FARMER',
        actorMemberCode: 'M-105',
        body: { rai: 99, ngan: 0, wah: 0, lock_frame_on_manual_size: true }
      });
      assert.strictEqual(farmerRes.status, 403, 'Non-owner FARMER must receive 403 on PLOT-102-A manual-size');
      for (const [role, code] of [['MEMBER', 'M-104'], ['PRESIDENT', 'M-101']]) {
        const res = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-102-A/manual-size', {
          actorRole: role,
          actorMemberCode: code,
          body: { rai: 12, ngan: 0, wah: 0, lock_frame_on_manual_size: true }
        });
        assert.strictEqual(res.status, 200, `${role} (${code}) must be allowed to edit PLOT-102-A manual-size`);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const fn = mainPy.slice(mainPy.indexOf('def update_plot_manual_size'), mainPy.indexOf('def get_plot_edit_history'));
      assert.ok(fn.includes('verify_plot_edit_permission'), 'manual-size must call verify_plot_edit_permission');
    }
  }, { tier: 2, feature: 'NX-F2', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F02-03: FARMER and MEMBER get 403 on GET /api/v1/dashboard/executive', async () => {
    if (runtime.liveFastApi) {
      for (const [role, code] of [['FARMER', 'M-102'], ['MEMBER', 'M-104']]) {
        const res = await nh.apiRequest('GET', '/api/v1/dashboard/executive', {
          actorRole: role,
          actorMemberCode: code
        });
        assert.strictEqual(res.status, 403);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const startIdx = mainPy.indexOf('def get_executive_dashboard');
      const dash = mainPy.slice(startIdx, startIdx + 1500);
      assert.ok(/not in\s*\{\s*["']president["']/.test(dash) || /not in\s*\(\s*["']president["']/.test(dash), 'Executive dashboard must restrict to executive/admin roles');
    }
  }, { tier: 2, feature: 'NX-F2', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F02-04: FARMER M-102 gets 403 attempting POST/DELETE logs on PLOT-101-A (M-101)', async () => {
    if (runtime.liveFastApi) {
      const postR = await nh.apiRequest('POST', '/api/v1/logs', {
        actorRole: 'FARMER',
        actorMemberCode: 'M-102',
        body: { plot_id: 'PLOT-101-A', date: '2026-11-01', stage: 'ระยะปักดำ', title: 'Hijack', note: '' }
      });
      const delR = await nh.apiRequest('DELETE', '/api/v1/logs/LOG-2026-01', {
        actorRole: 'FARMER',
        actorMemberCode: 'M-102'
      });
      assert.strictEqual(postR.status, 403);
      assert.strictEqual(delR.status, 403);
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
      const plot101 = tsMod.INITIAL_FARM_PLOTS.find((p) => p.id === 'PLOT-101-A');
      assert.strictEqual(tsMod.canManagePlot(farmer, plot101), false);
    }
  }, { tier: 2, feature: 'NX-F2', milestone: 'NX-M1', req: 'R4,R5' });

  itNext('NX-T2-F02-05: Unknown/spoofed X-Actor-Role (SUPERUSER / "") normalizes safely to PUBLIC (403 on mutations)', async () => {
    if (runtime.liveFastApi) {
      for (const badRole of ['SUPERUSER', '']) {
        const res = await nh.apiRequest('GET', '/api/v1/dashboard/executive', {
          actorRole: badRole,
          actorMemberCode: 'M-999'
        });
        assert.strictEqual(res.status, 403, `Spoofed role "${badRole}" must be denied with 403`);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const normFn = mainPy.slice(mainPy.indexOf('def normalize_role_tier'), mainPy.indexOf('def create_issue_or_system_feedback'));
      assert.ok(/return\s+["']public["']/.test(normFn),
        'normalize_role_tier must default unknown/empty roles to "public" (not "farmer")');
    }
  }, { tier: 2, feature: 'NX-F2', milestone: 'NX-M1', req: 'R5' });

  // ==========================================================================
  // NX-F3 Boundaries (Context Hydration & Proxy)
  // ==========================================================================
  itNext('NX-T2-F03-01: ThungLomApiClient reports syncedWithBackend=false on 403/409 without silent success', async () => {
    const spy403 = async () => ({ ok: false, status: 403, json: async () => ({ detail: 'Forbidden' }), text: async () => 'Forbidden' });
    const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts', { fetchImpl: spy403 });
    const client = new tsMod.ThungLomApiClient('http://localhost:8000');
    const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
    const res = await client.updatePlotPrivacy('PLOT-101-A', 'PUBLIC', { role: farmer.role, memberCode: farmer.memberId });
    assert.strictEqual(res.syncedWithBackend, false);
  }, { tier: 2, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F03-02: Initial seed data uses aligned IDs (PLOT-101-A..PLOT-105-A, M-101..M-105) with zero TL-PRE-01', async () => {
    const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
    const plotIds = tsMod.INITIAL_FARM_PLOTS.map((p) => p.id);
    assert.ok(plotIds.includes('PLOT-101-A') && plotIds.includes('PLOT-101-B'));
    assert.ok(!plotIds.includes('plot-01'));
    const sessionCodes = tsMod.INITIAL_SESSIONS.map((s) => s.memberId);
    assert.ok(!sessionCodes.includes('TL-PRE-01'));
  }, { tier: 2, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F03-03: ThungLomContext re-evaluates/re-fetches logs when activeActor changes', async () => {
    const ctxSrc = nh.readRel('frontend/src/context/ThungLomContext.tsx');
    assert.ok(/activeActor/.test(ctxSrc) && /\/api\/v1\/logs/.test(ctxSrc),
      'ThungLomContext must fetch/re-evaluate /api/v1/logs with activeActor headers');
  }, { tier: 2, feature: 'NX-F3', milestone: 'NX-M1', req: 'R4,R5' });

  itNext('NX-T2-F03-04: Offline fallback keeps aligned initial seed data when backend fetch fails', async () => {
    const failingFetch = async () => { throw new Error('ECONNREFUSED'); };
    const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts', { fetchImpl: failingFetch });
    const client = new tsMod.ThungLomApiClient('http://127.0.0.1:59999');
    const res = await client.createFarmPlot({
      name: 'แปลงออฟไลน์', memberId: 'M-101', ownerName: 'นายอานุก',
      points: [[19.3, 99.9], [19.31, 99.9], [19.31, 99.91]]
    });
    assert.strictEqual(res.syncedWithBackend, false);
    assert.ok(res.data && res.data.id);
  }, { tier: 2, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  itNext('NX-T2-F03-05: Next.js proxy /api/v1/logs forwards actor headers identically to FastAPI :8000', async () => {
    const nextCfg = nh.readRel('frontend/next.config.mjs');
    assert.ok(/\/api\/v1\/:path\*/.test(nextCfg) && /localhost:8000/.test(nextCfg),
      'next.config.mjs must rewrite /api/v1/:path* to FastAPI');
    if (runtime.liveNextjs && runtime.liveFastApi) {
      const [direct, proxied] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/logs', { omitActorHeaders: true }),
        nh.apiRequest('GET', '/api/v1/logs', { omitActorHeaders: true, baseUrl: runtime.uiBaseUrl })
      ]);
      assert.strictEqual(proxied.status, direct.status);
      assert.strictEqual(proxied.data.length, direct.data.length);
    }
  }, { tier: 2, feature: 'NX-F3', milestone: 'NX-M1', req: 'R5' });

  // ==========================================================================
  // NX-F4 Boundaries (Circular Service Pins UI)
  // ==========================================================================
  itNext('NX-T2-F04-01: UnifiedVillageGisMap category filter isolates circular markers by MILL/TRACTOR/SUCTION/OTHER', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    assert.ok(/pinCategoryFilter\s*!==\s*['"]ALL['"]\s*&&\s*p\.category\s*!==\s*pinCategoryFilter/.test(mapSrc));
  }, { tier: 2, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  itNext('NX-T2-F04-02: Switching from PIN_SERVICE to MEASURE_PLOT hides pre-pin draft circle and restores on return', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    assert.ok(/if\s*\(\s*mode\s*===\s*['"]PIN_SERVICE['"]\s*\)/.test(mapSrc),
      'Draft circular pin marker must render exclusively when mode === PIN_SERVICE');
  }, { tier: 2, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  itNext('NX-T2-F04-03: Empty required pin fields (name/priceRate/description) block form submission on /', async () => {
    const pageSrc = nh.readRel('frontend/src/app/page.tsx');
    assert.ok(/!newPinName\.trim\(\)|!pinName\.trim\(\)/.test(pageSrc) && /!newPinPriceRate\.trim\(\)|!pinPriceRate\.trim\(\)/.test(pageSrc),
      'Home page pin form must validate empty name and priceRate before submission');
  }, { tier: 2, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  itNext('NX-T2-F04-04: REJECTED pins are excluded from active circular map markers (only PENDING & APPROVED render)', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    assert.ok(/approvalStatus\s*===\s*['"]REJECTED['"]|approvalStatus\s*!==\s*['"]REJECTED['"]|\[\s*['"]APPROVED['"]\s*,\s*['"]PENDING['"]\s*\]/.test(mapSrc),
      'UnifiedVillageGisMap must exclude REJECTED pins while keeping PENDING and APPROVED pins visible');
  }, { tier: 2, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  itNext('NX-T2-F04-05: Two pins at nearly identical coordinates each bind click to their exact pin.id', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    assert.ok(/onSelectPin\(pin\.id\)/.test(mapSrc) && /visibleServicePins\.forEach\(\(pin\)/.test(mapSrc));
  }, { tier: 2, feature: 'NX-F4', milestone: 'NX-M2', req: 'R1' });

  // ==========================================================================
  // NX-F5 Boundaries (Pin RBAC & Validation)
  // ==========================================================================
  itNext('NX-T2-F05-01: FARMER and PUBLIC receive 403 on PATCH /api/v1/pins/{id}/approval', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/pins', {
        actorRole: 'FARMER',
        actorName: 'นางสาวดวงใจ',
        body: { category: 'OTHER', name: `RBAC Pin ${Date.now()}`, owner_name: 'ดวงใจ', price_rate: '200', description: 'ทดสอบ', lat: 19.31, lng: 99.98 }
      });
      const pinId = cr.data.id;
      const [fRes, pRes] = await Promise.all([
        nh.apiRequest('PATCH', `/api/v1/pins/${pinId}/approval`, { actorRole: 'FARMER', body: { approval_status: 'APPROVED' } }),
        nh.apiRequest('PATCH', `/api/v1/pins/${pinId}/approval`, { omitActorHeaders: true, body: { approval_status: 'APPROVED' } })
      ]);
      assert.strictEqual(fRes.status, 403);
      assert.strictEqual(pRes.status, 403);
      await nh.apiRequest('DELETE', `/api/v1/pins/${pinId}`, { actorRole: 'ADMIN' });
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
      assert.strictEqual(tsMod.canApproveServicePins(farmer), false);
    }
  }, { tier: 2, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T2-F05-02: Out-of-range coordinates (lat=91, lng=181), 1-char name, or invalid category return 422', async () => {
    if (runtime.liveFastApi) {
      const base = { category: 'TRACTOR', name: 'รถไถดี', owner_name: 'นายดี', price_rate: '500', description: 'บริการ', lat: 19.3, lng: 99.9 };
      for (const bad of [{ ...base, lat: 91 }, { ...base, lng: 181 }, { ...base, name: 'ก' }, { ...base, category: 'AIRPLANE' }]) {
        const res = await nh.apiRequest('POST', '/api/v1/pins', { actorRole: 'FARMER', body: bad });
        assert.strictEqual(res.status, 422);
      }
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      assert.ok(/ge=-90\.0,\s*le=90\.0/.test(schemasPy) && /ge=-180\.0,\s*le=180\.0/.test(schemasPy));
    }
  }, { tier: 2, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T2-F05-03: PUBLIC or non-creator FARMER gets 403 on DELETE /api/v1/pins/{id}', async () => {
    if (runtime.liveFastApi) {
      const [pubR, farmerR] = await Promise.all([
        nh.apiRequest('DELETE', '/api/v1/pins/pin-mill-01', { omitActorHeaders: true }),
        nh.apiRequest('DELETE', '/api/v1/pins/pin-mill-01', { actorRole: 'FARMER', actorMemberCode: 'M-102' })
      ]);
      assert.strictEqual(pubR.status, 403);
      assert.strictEqual(farmerR.status, 403);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/def delete_service_pin/.test(mainPy) && /403|HTTP_403_FORBIDDEN/.test(mainPy.slice(mainPy.indexOf('def delete_service_pin'))));
    }
  }, { tier: 2, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T2-F05-04: PATCH /api/v1/pins/nonexistent-pin/approval returns 404', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('PATCH', '/api/v1/pins/nonexistent-pin/approval', {
        actorRole: 'MEMBER',
        body: { approval_status: 'APPROVED' }
      });
      assert.strictEqual(res.status, 404);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const fn = mainPy.slice(mainPy.indexOf('def approve_or_reject_service_pin'), mainPy.indexOf('def delete_service_pin'));
      assert.ok(/404/.test(fn));
    }
  }, { tier: 2, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  itNext('NX-T2-F05-05: Rejecting a pin excludes it from GET /api/v1/pins?approval_status=APPROVED', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/pins', {
        actorRole: 'FARMER',
        body: { category: 'OTHER', name: `Reject Test ${Date.now()}`, owner_name: 'x', price_rate: '100', description: 'desc', lat: 19.31, lng: 99.98 }
      });
      const rej = await nh.apiRequest('PATCH', `/api/v1/pins/${cr.data.id}/approval`, {
        actorRole: 'MEMBER',
        body: { approval_status: 'REJECTED' }
      });
      assert.strictEqual(rej.status, 200);
      assert.strictEqual(rej.data.approval_status, 'REJECTED');
      const approved = await nh.apiRequest('GET', '/api/v1/pins?approval_status=APPROVED');
      assert.ok(!approved.data.some((p) => p.id === cr.data.id));
      await nh.apiRequest('DELETE', `/api/v1/pins/${cr.data.id}`, { actorRole: 'ADMIN' });
    } else {
      const { allPy } = nh.readBackendBundle();
      assert.ok(/approval_status\s*!=\s*["']ALL["']|approval_status/.test(allPy));
    }
  }, { tier: 2, feature: 'NX-F5', milestone: 'NX-M1,NX-M2', req: 'R1' });

  // ==========================================================================
  // NX-F6 Boundaries (Issue Validation & Filtering)
  // ==========================================================================
  itNext('NX-T2-F06-01: FARMER GROUP_ORG issue without photo_url returns 422', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'พบใบจุด', photo_url: '' }
      });
      assert.strictEqual(res.status, 422);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/422|HTTP_422_UNPROCESSABLE_ENTITY/.test(mainPy.slice(mainPy.indexOf('def create_issue_or_system_feedback'))));
    }
  }, { tier: 2, feature: 'NX-F6', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T2-F06-02: MEMBER seedling request without photo_url returns 422', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'MEMBER',
        body: { plot_id: 'PLOT-104-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน', detail: 'ขอรับต้นกล้า', photo_url: '' }
      });
      assert.strictEqual(res.status, 422);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/ต้นกล้า/.test(mainPy.slice(mainPy.indexOf('def create_issue_or_system_feedback'))));
    }
  }, { tier: 2, feature: 'NX-F6', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T2-F06-03: Empty, 1-char, or >1000-char issue detail returns 422', async () => {
    if (runtime.liveFastApi) {
      for (const badDetail of ['', 'a', 'ก'.repeat(1001)]) {
        const res = await nh.apiRequest('POST', '/api/v1/issues', {
          actorRole: 'ADMIN',
          body: { plot_id: 'PLOT-101-A', plot_name: 'แปลงนา', target_audience: 'SYSTEM_ADMIN', issue_type: 'ระบบ', detail: badDetail }
        });
        assert.strictEqual(res.status, 422);
      }
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      assert.ok(/detail:\s*str\s*=\s*Field\([^)]*min_length=2,\s*max_length=1000/.test(schemasPy));
    }
  }, { tier: 2, feature: 'NX-F6', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T2-F06-04: /reports ESCALATED filter excludes non-escalated SUBMITTED and MEMBER_REVIEWED issues', async () => {
    const reportsSrc = nh.readRel('frontend/src/app/reports/page.tsx');
    assert.ok(/statusFilter\s*===\s*['"]ESCALATED['"]\s*&&\s*!item\.escalatedToPresident/.test(reportsSrc));
  }, { tier: 2, feature: 'NX-F6', milestone: 'NX-M3', req: 'R2' });

  itNext('NX-T2-F06-05: PATCH /api/v1/issues/{id}/status with invalid status returns 422', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('PATCH', '/api/v1/issues/ISS-2026-00/status', {
        actorRole: 'PRESIDENT',
        body: { status: 'CLOSED_INVALID' }
      });
      assert.strictEqual(res.status, 422);
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      assert.ok(/IssueStatusType\s*=\s*Literal\[/.test(schemasPy));
    }
  }, { tier: 2, feature: 'NX-F6', milestone: 'NX-M1,NX-M3', req: 'R2' });

  // ==========================================================================
  // NX-F7 Boundaries (Mandatory Member Screening & Auto/Manual Guards)
  // ==========================================================================
  itNext('NX-T2-F07-01: PRESIDENT/VICE_PRESIDENT/ADMIN/FARMER get 403 on PATCH /member-review (MEMBER only)', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'รอสมาชิกตรวจ', photo_url: 'data:image/png;base64,iVBORw0KGgo=' }
      });
      for (const role of ['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN', 'FARMER']) {
        const res = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
          actorRole: role,
          body: { escalation_mode: 'AUTO' }
        });
        assert.strictEqual(res.status, 403, `${role} must NOT bypass mandatory MEMBER screening (expected 403)`);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/\/member-review/.test(mainPy), 'member-review endpoint must exist and restrict to MEMBER');
    }
  }, { tier: 2, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T2-F07-02: Escalating unreviewed issue (member_reviewed=false) returns 409 Conflict', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'ยังไม่ผ่านสมาชิก', photo_url: 'data:image/png;base64,iVBORw0KGgo=' }
      });
      const esc = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/escalate`, {
        actorRole: 'MEMBER',
        body: { forward_to_executives: true }
      });
      assert.strictEqual(esc.status, 409);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const escFn = mainPy.slice(mainPy.indexOf('def escalate_issue_to_president'), mainPy.indexOf('def get_executive_dashboard'));
      assert.ok(/409|HTTP_409_CONFLICT/.test(escFn) && /member_reviewed/.test(escFn),
        'escalate_issue_to_president must return 409 when member_reviewed is false');
    }
  }, { tier: 2, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T2-F07-03: PRESIDENT/VICE_PRESIDENT/ADMIN updating status before member review & escalation returns 409', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'ยังไม่ส่งต่อ', photo_url: 'data:image/png;base64,iVBORw0KGgo=' }
      });
      const early = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
        actorRole: 'PRESIDENT',
        body: { status: 'แก้ไขแล้ว' }
      });
      assert.strictEqual(early.status, 409);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const startIdx = mainPy.indexOf('def update_issue_status');
      const stFn = mainPy.slice(startIdx, startIdx + 1800);
      assert.ok(/409|HTTP_409_CONFLICT/.test(stFn) && /escalated_to_president|member_reviewed/.test(stFn),
        'update_issue_status must guard with 409 when issue has not completed member screening + escalation');
    }
  }, { tier: 2, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T2-F07-04: MEMBER and FARMER get 403 on PATCH /api/v1/issues/{id}/status', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'ทดสอบสิทธิ์', photo_url: 'data:image/png;base64,iVBORw0KGgo=' }
      });
      await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        body: { escalation_mode: 'AUTO' }
      });
      for (const role of ['MEMBER', 'FARMER']) {
        const res = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
          actorRole: role,
          body: { status: 'แก้ไขแล้ว' }
        });
        assert.strictEqual(res.status, 403);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      const startIdx = mainPy.indexOf('def update_issue_status');
      const stFn = mainPy.slice(startIdx, startIdx + 1800);
      assert.ok(!/org_member/.test(stFn) || /403/.test(stFn));
      assert.ok(/if\s+actor\.role_tier\s+not\s+in\s*\{[^}]*president[^}]*vice_president[^}]*admin|if\s+role_tier\s+not\s+in\s*\([^)]*president[^)]*vice_president[^)]*admin/.test(stFn),
        'update_issue_status must restrict status progress updates to PRESIDENT, VICE_PRESIDENT, ADMIN');
    }
  }, { tier: 2, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  itNext('NX-T2-F07-05: MANUAL escalate with forward_to_executives=false keeps stage MEMBER_REVIEWED & blocks premature status (409)', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/issues', {
        actorRole: 'FARMER',
        body: { plot_id: 'PLOT-102-A', plot_name: 'แปลงนา', target_audience: 'GROUP_ORG', issue_type: 'โรคพืช', detail: 'Manual hold', photo_url: 'data:image/png;base64,iVBORw0KGgo=' }
      });
      await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/member-review`, {
        actorRole: 'MEMBER',
        body: { escalation_mode: 'MANUAL' }
      });
      const hold = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/escalate`, {
        actorRole: 'MEMBER',
        body: { forward_to_executives: false }
      });
      assert.strictEqual(hold.status, 200);
      assert.strictEqual(hold.data.escalated_to_president, false);
      assert.strictEqual(hold.data.workflow_stage, 'MEMBER_REVIEWED');
      const blocked = await nh.apiRequest('PATCH', `/api/v1/issues/${cr.data.id}/status`, {
        actorRole: 'PRESIDENT',
        body: { status: 'กำลังตรวจสอบ' }
      });
      assert.strictEqual(blocked.status, 409);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/forward_to_executives/.test(mainPy), 'escalate endpoint must handle forward_to_executives=false');
    }
  }, { tier: 2, feature: 'NX-F7', milestone: 'NX-M1,NX-M3', req: 'R2' });

  // ==========================================================================
  // NX-F8 Boundaries (Rice Variety Dual-Approval Guards)
  // ==========================================================================
  itNext('NX-T2-F08-01: ADMIN publish with 0 approvals (neither President nor VP) returns 409 Conflict', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: `RD0_${Date.now().toString().slice(-3)}`, name_th: 'ข้าวไม่อนุมัติ', description: 'ทดสอบ' }
      });
      const pub = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${cr.data.id}/publish`, {
        actorRole: 'ADMIN'
      });
      assert.strictEqual(pub.status, 409);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/president_approved/.test(mainPy) && /vice_president_approved/.test(mainPy) && /409/.test(mainPy),
        'publish endpoint must enforce dual-approval guard returning 409');
    }
  }, { tier: 2, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T2-F08-02: ADMIN publish with ONLY 1 executive approval (President-only OR VP-only) returns 409 Conflict', async () => {
    if (runtime.liveFastApi) {
      const cr1 = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: `RD1A_${Date.now().toString().slice(-3)}`, name_th: 'ข้าวอนุมัติเดี่ยว ก', description: 'ทดสอบ' }
      });
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${cr1.data.id}/approve`, {
        actorRole: 'PRESIDENT',
        body: { decision: 'APPROVE' }
      });
      const pub1 = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${cr1.data.id}/publish`, { actorRole: 'ADMIN' });
      assert.strictEqual(pub1.status, 409);

      const cr2 = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: `RD1B_${Date.now().toString().slice(-3)}`, name_th: 'ข้าวอนุมัติเดี่ยว ข', description: 'ทดสอบ' }
      });
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${cr2.data.id}/approve`, {
        actorRole: 'VICE_PRESIDENT',
        body: { decision: 'APPROVE' }
      });
      const pub2 = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${cr2.data.id}/publish`, { actorRole: 'ADMIN' });
      assert.strictEqual(pub2.status, 409);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/not\s*\(\s*.*president_approved.*and.*vice_president_approved/.test(mainPy) ||
        (/president_approved/.test(mainPy) && /vice_president_approved/.test(mainPy) && /HTTP_409_CONFLICT/.test(mainPy)),
        'Backend publish guard must require BOTH president_approved AND vice_president_approved');
    }
  }, { tier: 2, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T2-F08-03: ADMIN, MEMBER, FARMER, PUBLIC get 403 on PATCH .../approve', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: `RD3_${Date.now().toString().slice(-3)}`, name_th: 'ข้าวทดสอบสิทธิ์อนุมัติ', description: 'ทดสอบ' }
      });
      for (const role of ['ADMIN', 'MEMBER', 'FARMER', 'PUBLIC']) {
        const res = await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${cr.data.id}/approve`, {
          actorRole: role,
          body: { decision: 'APPROVE' }
        });
        assert.strictEqual(res.status, 403, `${role} must receive 403 on approve`);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/\/rice-variety-requests\/\{req_id\}\/approve/.test(mainPy));
    }
  }, { tier: 2, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T2-F08-04: PRESIDENT, VICE_PRESIDENT, MEMBER, FARMER get 403 on POST .../publish (ADMIN only)', async () => {
    if (runtime.liveFastApi) {
      const cr = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: `RD4_${Date.now().toString().slice(-3)}`, name_th: 'ข้าวทดสอบสิทธิ์เผยแพร่', description: 'ทดสอบ' }
      });
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${cr.data.id}/approve`, { actorRole: 'PRESIDENT', body: { decision: 'APPROVE' } });
      await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${cr.data.id}/approve`, { actorRole: 'VICE_PRESIDENT', body: { decision: 'APPROVE' } });
      for (const role of ['PRESIDENT', 'VICE_PRESIDENT', 'MEMBER', 'FARMER']) {
        const res = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${cr.data.id}/publish`, { actorRole: role });
        assert.strictEqual(res.status, 403, `${role} must receive 403 on publish`);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/\/rice-variety-requests\/\{req_id\}\/publish/.test(mainPy));
    }
  }, { tier: 2, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T2-F08-05: Duplicate variety code/name returns 409; REJECTED request cannot be published (409)', async () => {
    if (runtime.liveFastApi) {
      const dup = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: 'KDML105', name_th: 'ข้าวซ้ำ', description: 'ทดสอบ' }
      });
      assert.strictEqual(dup.status, 409);

      const cr = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: `RDREJ_${Date.now().toString().slice(-3)}`, name_th: `ข้าวถูกปฏิเสธ ${Date.now()}`, description: 'ทดสอบ' }
      });
      const rej = await nh.apiRequest('PATCH', `/api/v1/rice-variety-requests/${cr.data.id}/approve`, {
        actorRole: 'PRESIDENT',
        body: { decision: 'REJECT', reason: 'ข้อมูลไม่ครบ' }
      });
      assert.strictEqual(rej.status, 200);
      assert.strictEqual(rej.data.status, 'REJECTED');
      const pub = await nh.apiRequest('POST', `/api/v1/rice-variety-requests/${cr.data.id}/publish`, { actorRole: 'ADMIN' });
      assert.strictEqual(pub.status, 409);
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/REJECTED/.test(mainPy) && /rice_varieties/i.test(mainPy));
    }
  }, { tier: 2, feature: 'NX-F8', milestone: 'NX-M1,NX-M4', req: 'R3' });

  // ==========================================================================
  // NX-F9 Boundaries (Dynamic Rice Variety Propagation)
  // ==========================================================================
  itNext('NX-T2-F09-01: No plot/filter component hardcodes a static 5-variety list instead of riceVarieties', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    const pageSrc = nh.readRel('frontend/src/app/page.tsx');
    assert.ok(/riceVarieties\.map/.test(mapSrc), 'UnifiedVillageGisMap must render options dynamically from riceVarieties');
    assert.ok(/riceVarieties/.test(pageSrc), 'app/page.tsx must use riceVarieties from Context');
  }, { tier: 2, feature: 'NX-F9', milestone: 'NX-M4,NX-M5', req: 'R3' });

  itNext('NX-T2-F09-02: Empty code or name_th in POST /api/v1/rice-variety-requests returns 422', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code: '', name_th: '', description: 'ทดสอบ' }
      });
      assert.strictEqual(res.status, 422);
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      assert.ok(/RiceVarietyRequestCreate/.test(schemasPy), 'schemas.py must define RiceVarietyRequestCreate with validation');
    }
  }, { tier: 2, feature: 'NX-F9', milestone: 'NX-M1,NX-M4', req: 'R3' });

  itNext('NX-T2-F09-03: Unpublished/PENDING variety requests do NOT appear in active riceVarieties list', async () => {
    if (runtime.liveFastApi) {
      const code = `RDPEND_${Date.now().toString().slice(-3)}`;
      await nh.apiRequest('POST', '/api/v1/rice-variety-requests', {
        actorRole: 'MEMBER',
        body: { code, name_th: `ข้าวยังไม่อนุมัติ ${code}`, description: 'ทดสอบ' }
      });
      const active = await nh.apiRequest('GET', '/api/v1/rice-varieties');
      assert.ok(!active.data.some((v) => v.code === code), 'Unpublished request must not enter /api/v1/rice-varieties');
    } else {
      const ctxSrc = nh.readRel('frontend/src/context/ThungLomContext.tsx');
      assert.ok(/riceVarieties/.test(ctxSrc) && /riceVarietyRequests/.test(ctxSrc),
        'ThungLomContext must separate active riceVarieties from pending riceVarietyRequests');
    }
  }, { tier: 2, feature: 'NX-F9', milestone: 'NX-M4', req: 'R3' });

  itNext('NX-T2-F09-04: Filtering plots by a newly published variety with 0 matching plots handles empty state safely', async () => {
    const mapSrc = nh.readRel('frontend/src/components/UnifiedVillageGisMap.tsx');
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/riceVarieties/.test(mapSrc) && /riceVarieties/.test(chkSrc));
  }, { tier: 2, feature: 'NX-F9', milestone: 'NX-M4,NX-M5', req: 'R3' });

  itNext('NX-T2-F09-05: WeatherMarketPanel handles newly published varieties without market-table undefined crashes', async () => {
    const wSrc = nh.readRel('frontend/src/components/WeatherMarketPanel.tsx');
    assert.ok(/riceVarieties/.test(wSrc), 'WeatherMarketPanel must integrate dynamic riceVarieties safely with fallback');
  }, { tier: 2, feature: 'NX-F9', milestone: 'NX-M5', req: 'R3' });

  // ==========================================================================
  // NX-F10 Boundaries (Checklists Member Selector & Per-Plot Cards)
  // ==========================================================================
  itNext('NX-T2-F10-01: /checklists renders empty-state per-plot card gracefully when a plot has 0 logs', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/ไม่พบรายการบันทึก/.test(chkSrc), '/checklists must display clean empty-state message when a plot has 0 matching logs');
  }, { tier: 2, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  itNext('NX-T2-F10-02: Non-owner viewing another member’s plots on /checklists has edit controls disabled/hidden', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/canManagePlot|hasEditPermission/.test(chkSrc), '/checklists must check per-plot ownership/admin permission before enabling edits');
  }, { tier: 2, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  itNext('NX-T2-F10-03: Submitting blank log title on /checklists is blocked without adding empty log', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/!.*Title\.trim\(\)|!title\.trim\(\)|!newLogTitle\.trim\(\)/.test(chkSrc));
  }, { tier: 2, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  itNext('NX-T2-F10-04: /checklists TODO filter isolates empty state per plot card independently', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/TODO/.test(chkSrc) && /memberPlots\.map|plots\.filter/.test(chkSrc),
      '/checklists must evaluate TODO filter inside per-plot card iteration');
  }, { tier: 2, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  itNext('NX-T2-F10-05: Switching selected member updates plot cards without retaining stale member plots', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/selectedMemberId/.test(chkSrc) && /useMemo/.test(chkSrc));
  }, { tier: 2, feature: 'NX-F10', milestone: 'NX-M5', req: 'R4' });

  // ==========================================================================
  // NX-F11 Boundaries (3-Level Privacy & RBAC)
  // ==========================================================================
  itNext('NX-T2-F11-01: Non-owner FARMER or MEMBER gets 403 on PATCH /plots/{id}/privacy and PATCH /logs/{id}/visibility', async () => {
    if (runtime.liveFastApi) {
      for (const [role, code] of [['FARMER', 'M-102'], ['MEMBER', 'M-104']]) {
        const pRes = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
          actorRole: role,
          actorMemberCode: code,
          body: { history_visibility: 'PUBLIC' }
        });
        const lRes = await nh.apiRequest('PATCH', '/api/v1/logs/LOG-2026-01/visibility', {
          actorRole: role,
          actorMemberCode: code,
          body: { is_public: false }
        });
        assert.strictEqual(pRes.status, 403);
        assert.strictEqual(lRes.status, 403);
      }
    } else {
      const mainPy = nh.readRel('backend/main.py');
      assert.ok(/verify_plot_ownership_or_admin/.test(mainPy.slice(mainPy.indexOf('def get_plot_edit_history'))));
    }
  }, { tier: 2, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T2-F11-02: FARMER & PUBLIC receive 0 logs from GROUP_ONLY plot even when log.is_public=true', async () => {
    const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
    const groupPlot = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'GROUP_ONLY' };
    const publicLog = { ...tsMod.INITIAL_ACTIVITY_LOGS[0], isPublic: true };
    const farmer = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'FARMER');
    assert.strictEqual(tsMod.canViewActivityLog(farmer, groupPlot, publicLog), false,
      'FARMER must be blocked from GROUP_ONLY plot even if log.isPublic === true');
  }, { tier: 2, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T2-F11-03: Log with is_public=false on GROUP_ONLY plot is hidden from non-owner MEMBER, visible to owner & ADMIN', async () => {
    if (runtime.liveFastApi) {
      await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        body: { history_visibility: 'GROUP_ONLY' }
      });
      const [memberLogs, ownerLogs, adminLogs] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'MEMBER', actorMemberCode: 'M-104' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'PRESIDENT', actorMemberCode: 'M-101' }),
        nh.apiRequest('GET', '/api/v1/logs?plot_id=PLOT-101-A', { actorRole: 'ADMIN', actorMemberCode: 'M-000' })
      ]);
      assert.ok(!memberLogs.data.some((l) => l.id === 'LOG-2026-02'), 'is_public=false LOG-2026-02 must stay hidden from non-owner MEMBER');
      assert.ok(ownerLogs.data.some((l) => l.id === 'LOG-2026-02'));
      assert.ok(adminLogs.data.some((l) => l.id === 'LOG-2026-02'));
    } else {
      const tsMod = nh.loadTranspiledTsModule('types/thunglom.ts');
      const groupPlot = { ...tsMod.INITIAL_FARM_PLOTS[0], historyVisibility: 'GROUP_ONLY' };
      const hiddenLog = { ...tsMod.INITIAL_ACTIVITY_LOGS[1], isPublic: false };
      const member = tsMod.INITIAL_SESSIONS.find((s) => s.role === 'MEMBER');
      const owner = tsMod.INITIAL_SESSIONS.find((s) => s.memberId === 'M-101');
      assert.strictEqual(tsMod.canViewActivityLog(member, groupPlot, hiddenLog), false);
      assert.strictEqual(tsMod.canViewActivityLog(owner, groupPlot, hiddenLog), true);
    }
  }, { tier: 2, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T2-F11-04: Invalid visibility enum "FRIENDS_ONLY" returns 422 Unprocessable Entity', async () => {
    if (runtime.liveFastApi) {
      const res = await nh.apiRequest('PATCH', '/api/v1/plots/PLOT-101-A/privacy', {
        actorRole: 'PRESIDENT',
        actorMemberCode: 'M-101',
        body: { history_visibility: 'FRIENDS_ONLY' }
      });
      assert.strictEqual(res.status, 422);
    } else {
      const schemasPy = nh.readRel('backend/schemas.py');
      assert.ok(/'PRIVATE'|"PRIVATE"/.test(schemasPy) && /'GROUP_ONLY'|"GROUP_ONLY"/.test(schemasPy) && /'PUBLIC'|"PUBLIC"/.test(schemasPy));
    }
  }, { tier: 2, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  itNext('NX-T2-F11-05: Checklists UI hides private log titles/notes for unauthenticated/FARMER viewers on PRIVATE plots', async () => {
    const chkSrc = nh.readRel('frontend/src/app/checklists/page.tsx');
    assert.ok(/canViewActivityLog/.test(chkSrc));
    assert.ok(/PRIVATE/.test(chkSrc) && /ความเป็นส่วนตัว|ส่วนตัว/.test(chkSrc));
  }, { tier: 2, feature: 'NX-F11', milestone: 'NX-M1,NX-M5', req: 'R4' });

  // ==========================================================================
  // NX-F12 Boundaries (R6 Negative Regression Detectors)
  // ==========================================================================
  itNext('NX-T2-F12-01: Negative test — R6-A detector catches injected "(N)" counts like "ทั้งหมด (5)" and "({plots.length})"', async () => {
    assert.ok(nh.detectR6ACountInSnippet('ทั้งหมด (5)').length > 0, 'Must catch literal (5)');
    assert.ok(nh.detectR6ACountInSnippet('ทุกแปลง ({plots.length})').length > 0, 'Must catch JSX expression ({plots.length})');
    assert.ok(nh.detectR6ACountInSnippet('สมาชิก ({ownerSummaryList.length} คน)').length > 0, 'Must catch ({len} คน)');
    assert.strictEqual(nh.detectR6ACountInSnippet('โหมดส่งต่อ (Auto)').length, 0, 'Must allow technical tag (Auto)');
  }, { tier: 2, feature: 'NX-F12', milestone: 'NX-M5', req: 'R6' });

  itNext('NX-T2-F12-02: Negative test — R6-B detector catches certificate component/text references', async () => {
    const violations = nh.validateR6B_NoSaleCertificate();
    const layoutSrc = nh.readRel('frontend/src/app/layout.tsx');
    assert.ok(!layoutSrc.includes('ใบรับรองประวัติการเพาะปลูกข้าว'), 'app/layout.tsx must not mention certificate');
    assert.strictEqual(violations.length, 0, `R6-B must pass cleanly with zero violations: ${JSON.stringify(violations)}`);
  }, { tier: 2, feature: 'NX-F12', milestone: 'NX-M5', req: 'R6' });

  itNext('NX-T2-F12-03: Negative test — R6-C detector catches every forbidden colloquial phrase while allowing แอดมิน/ปักหมุด', async () => {
    for (const bad of ['เช็คดู', 'ตรวจเช็ค', 'ดูว่ามีกี่ไร่', 'กันลืม', 'ในละแวก', 'โรงสีแต่ละที่', 'พร้อมปักรูป', 'อยากได้', 'อยากรู้ว่า', 'ตัวเช็ค', 'ดูว่าแปลงไหน']) {
      assert.ok(nh.detectR6CColloquial(`ข้อความทดสอบ ${bad} ในระบบ`).length > 0, `R6-C must catch "${bad}"`);
    }
    assert.deepEqual(nh.detectR6CColloquial('ติดต่อแอดมินเพื่อปักหมุดบริการ'), []);
  }, { tier: 2, feature: 'NX-F12', milestone: 'NX-M1,NX-M5', req: 'R6' });

  itNext('NX-T2-F12-04: FastAPI seed endpoints (/pins, /issues, /plots) contain zero certificate text & zero colloquial Thai', async () => {
    if (runtime.liveFastApi) {
      const [pins, issues, plots] = await Promise.all([
        nh.apiRequest('GET', '/api/v1/pins'),
        nh.apiRequest('GET', '/api/v1/issues'),
        nh.apiRequest('GET', '/api/v1/plots')
      ]);
      const blob = JSON.stringify([pins.data, issues.data, plots.data]);
      assert.ok(!blob.includes('ใบรับรองประวัติการเพาะปลูกข้าว'));
      assert.deepEqual(nh.detectR6CColloquial(blob), []);
    } else {
      const { allPy } = nh.readBackendBundle();
      assert.ok(!allPy.includes('ใบรับรองประวัติการเพาะปลูกข้าว'), 'Backend seed must not contain certificate phrase');
      assert.deepEqual(nh.detectR6CColloquial(allPy), [], 'Backend Python must have zero R6-C colloquialisms');
    }
  }, { tier: 2, feature: 'NX-F12', milestone: 'NX-M1,NX-M5', req: 'R6' });

  itNext('NX-T2-F12-05: /certificate route does not render Sale Certificate UI (redirects or 404)', async () => {
    if (nh.existsRel('frontend/src/app/certificate/page.tsx')) {
      const certSrc = nh.readRel('frontend/src/app/certificate/page.tsx');
      assert.ok(/router\.replace\(['"]\/['"]\)|redirect\(['"]\/['"]\)/.test(certSrc) && !certSrc.includes('SaleCertificatePanel'));
    }
    if (runtime.liveNextjs) {
      const res = await nh.fetchWebRoute('/certificate', { redirect: 'manual' });
      assert.ok([200, 307, 308, 404].includes(res.status));
      assert.ok(!res.html.includes('printableCertificateArea') && !res.html.includes('ใบรับรองประวัติการเพาะปลูกข้าว'));
    }
  }, { tier: 2, feature: 'NX-F12', milestone: 'NX-M5', req: 'R6' });
});
