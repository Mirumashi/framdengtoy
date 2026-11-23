/**
 * Next.js + FastAPI E2E Test Harness (3-Mode Non-Cheating Architecture)
 * Target: เวอร์ชันใหม่_NextJS_FastAPI
 *
 * Modes:
 *   Mode 1 (Live FastAPI): Probes --api-url / :8000, or spawns isolated uvicorn on :18000
 *                          with temp THUNGLOM_DB_PATH when Python runtime is available.
 *   Mode 2 (Live Next.js): Probes --ui-url / :3000 for SSR HTML routes & /api/v1/* proxy.
 *   Mode 3 (Offline / Restricted-Sandbox): Runs real `tsc --noEmit`, `ts.transpileModule`
 *                          execution with a `fetch` spy, `ts.createSourceFile` AST checks,
 *                          Python/SQL contract validation, and R6 static hygiene validators.
 *
 * Anti-Cheating Invariant:
 *   If --live, --live-api, or --live-ui is passed and target runtime is unreachable,
 *   fails loudly (throws -> exit code 1). Never fakes live passes.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawn, spawnSync } = require('child_process');
const harness = require('./harness');

const REPO_ROOT = path.resolve(__dirname, '..');
const NEXTJS_ROOT = path.join(REPO_ROOT, 'เวอร์ชันใหม่_NextJS_FastAPI');
const FRONTEND_DIR = path.join(NEXTJS_ROOT, 'frontend');
const FRONTEND_SRC = path.join(FRONTEND_DIR, 'src');
const BACKEND_DIR = path.join(NEXTJS_ROOT, 'backend');
const SQL_PATH = path.join(NEXTJS_ROOT, 'init_database.sql');
const TS_LIB_PATH = path.join(FRONTEND_DIR, 'node_modules', 'typescript', 'lib', 'typescript.js');
const TSC_BIN_PATH = path.join(FRONTEND_DIR, 'node_modules', 'typescript', 'bin', 'tsc');

let cachedTs = null;
function getTypeScript() {
  if (!cachedTs) {
    if (!fs.existsSync(TS_LIB_PATH)) {
      throw new Error(`TypeScript compiler API not found at ${TS_LIB_PATH}`);
    }
    cachedTs = require(TS_LIB_PATH);
  }
  return cachedTs;
}

// ============================================================================
// 1. Suite Registration & Namespacing Wrappers
// ============================================================================
function normalizeFeatureCsv(csv) {
  if (!csv) return 'NX-F1';
  return String(csv)
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((tok) => {
      const up = tok.toUpperCase();
      if (up.startsWith('NX-')) return up;
      if (/^F\d+$/.test(up)) return `NX-${up}`;
      return up;
    })
    .join(',');
}

function normalizeMilestoneCsv(csv) {
  if (!csv) return 'NX-M1';
  return String(csv)
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((tok) => {
      const up = tok.toUpperCase();
      if (up.startsWith('NX-')) return up;
      if (/^M\d+$/.test(up)) return `NX-${up}`;
      return up;
    })
    .join(',');
}

function describeNext(title, fn) {
  return harness.describe(title, fn, { target: 'nextjs' });
}

function itNext(title, fn, meta = {}) {
  return harness.it(title, fn, {
    target: 'nextjs',
    tier: meta.tier || 1,
    feature: normalizeFeatureCsv(meta.feature || 'NX-F1'),
    milestone: normalizeMilestoneCsv(meta.milestone || 'NX-M1'),
    req: String(meta.req || '').toUpperCase()
  });
}

// ============================================================================
// 2. Runtime Probe, Spawn & Lifecycle Management (3-Mode)
// ============================================================================
const runtimeState = {
  initialized: false,
  initPromise: null,
  liveFastApi: false,
  apiMode: 'OFFLINE', // 'LIVE_EXTERNAL' | 'LIVE_SPAWNED' | 'OFFLINE'
  apiBaseUrl: process.env.TEST_API_BASE_URL || 'http://127.0.0.1:8000',
  apiLabel: 'OFFLINE',
  apiReason: 'not checked',
  liveNextjs: false,
  uiMode: 'OFFLINE', // 'LIVE_EXTERNAL' | 'OFFLINE'
  uiBaseUrl: process.env.TEST_WEB_BASE_URL || 'http://127.0.0.1:3000',
  uiLabel: 'OFFLINE',
  uiReason: 'not checked',
  spawnedProc: null,
  pythonCmd: null,
  tempDbPath: null
};

async function probeHttp(url, timeoutMs = 1500) {
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs)
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, status: 0, reason: err.cause?.code || err.message || String(err) };
  }
}

function probePythonRuntime() {
  const candidates = [
    'python',
    'py',
    'C:\\Python314\\python.exe',
    path.join(NEXTJS_ROOT, '.venv', 'Scripts', 'python.exe')
  ];
  let lastReason = 'No Python candidate found';
  for (const cmd of candidates) {
    try {
      const res = spawnSync(cmd, ['-c', 'import fastapi, uvicorn, pydantic; print("OK")'], {
        cwd: NEXTJS_ROOT,
        timeout: 4000,
        encoding: 'utf8'
      });
      if (res.status === 0 && (res.stdout || '').includes('OK')) {
        return { available: true, cmd, reason: 'OK' };
      }
      const errMsg = (res.stderr || res.error?.message || `exit ${res.status}`).trim();
      lastReason = `${cmd}: ${errMsg}`;
    } catch (err) {
      lastReason = `${cmd}: ${err.message}`;
    }
  }
  return { available: false, cmd: null, reason: lastReason };
}

async function waitForHealth(baseUrl, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const probe = await probeHttp(`${baseUrl}/health/live`, 800);
    if (probe.ok) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function spawnIsolatedFastApi(pythonCmd, dbPath, port = 18000) {
  const env = {
    ...process.env,
    THUNGLOM_DB_PATH: dbPath,
    PYTHONUNBUFFERED: '1'
  };
  const proc = spawn(
    pythonCmd,
    ['-m', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', String(port)],
    {
      cwd: NEXTJS_ROOT,
      env,
      stdio: ['ignore', 'pipe', 'pipe']
    }
  );

  let stderrBuf = '';
  proc.stderr.on('data', (chunk) => {
    stderrBuf += chunk.toString();
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const ready = await waitForHealth(baseUrl, 9000);
  if (!ready) {
    try {
      proc.kill('SIGTERM');
    } catch {
      // ignore
    }
    throw new Error(`Spawned uvicorn failed health check at ${baseUrl}/health/live. Stderr: ${stderrBuf.slice(0, 400)}`);
  }
  return { proc, baseUrl };
}

async function ensureRuntimeContext() {
  if (runtimeState.initialized) return runtimeState;
  if (runtimeState.initPromise) return runtimeState.initPromise;

  runtimeState.initPromise = (async () => {
    const requireLiveAll = process.env.TEST_HARNESS_LIVE === 'true';
    const requireLiveApi = requireLiveAll || process.env.TEST_HARNESS_LIVE_API === 'true';
    const requireLiveUi = requireLiveAll || process.env.TEST_HARNESS_LIVE_UI === 'true';

    const configuredApiUrl = (process.env.TEST_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
    const configuredUiUrl = (process.env.TEST_WEB_BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

    runtimeState.apiBaseUrl = configuredApiUrl;
    runtimeState.uiBaseUrl = configuredUiUrl;

    // Mode 1: FastAPI probe or isolated auto-spawn
    const apiProbe = await probeHttp(`${configuredApiUrl}/health/live`, 1500);
    if (apiProbe.ok) {
      runtimeState.liveFastApi = true;
      runtimeState.apiMode = 'LIVE_EXTERNAL';
      runtimeState.apiLabel = `LIVE_EXTERNAL (${configuredApiUrl})`;
      runtimeState.apiReason = 'reachable';
    } else if (!process.env.TEST_API_BASE_URL) {
      const py = probePythonRuntime();
      if (py.available) {
        const tempDb = path.join(os.tmpdir(), `thunglom_e2e_${process.pid}_${Date.now()}.db`);
        try {
          const spawned = await spawnIsolatedFastApi(py.cmd, tempDb, 18000);
          runtimeState.pythonCmd = py.cmd;
          runtimeState.tempDbPath = tempDb;
          runtimeState.spawnedProc = spawned.proc;
          runtimeState.apiBaseUrl = spawned.baseUrl;
          runtimeState.liveFastApi = true;
          runtimeState.apiMode = 'LIVE_SPAWNED';
          runtimeState.apiLabel = `LIVE_SPAWNED (${spawned.baseUrl}, isolated SQLite)`;
          runtimeState.apiReason = 'spawned';
        } catch (spawnErr) {
          runtimeState.liveFastApi = false;
          runtimeState.apiMode = 'OFFLINE';
          runtimeState.apiReason = `spawn/loopback blocked in sandbox (${spawnErr.message})`;
        }
      } else {
        runtimeState.liveFastApi = false;
        runtimeState.apiMode = 'OFFLINE';
        runtimeState.apiReason = `${apiProbe.reason || 'unreachable'}; Python blocked/unavailable (${py.reason})`;
      }
    } else {
      runtimeState.liveFastApi = false;
      runtimeState.apiMode = 'OFFLINE';
      runtimeState.apiReason = apiProbe.reason || `HTTP ${apiProbe.status}`;
    }

    if (requireLiveApi && !runtimeState.liveFastApi) {
      throw new Error(
        `LIVE_API_UNREACHABLE: Live FastAPI required (--live / --live-api) but ${configuredApiUrl}/health/live is unreachable (${runtimeState.apiReason}).`
      );
    }

    // Mode 2: Next.js SSR probe (NEVER run next build)
    const uiProbe = await probeHttp(`${configuredUiUrl}/`, 1500);
    if (uiProbe.status > 0 && uiProbe.status < 500) {
      runtimeState.liveNextjs = true;
      runtimeState.uiMode = 'LIVE_EXTERNAL';
      runtimeState.uiLabel = `LIVE_EXTERNAL (${configuredUiUrl})`;
      runtimeState.uiReason = 'reachable';
    } else {
      runtimeState.liveNextjs = false;
      runtimeState.uiMode = 'OFFLINE';
      runtimeState.uiReason = uiProbe.reason || `HTTP ${uiProbe.status}`;
    }

    if (requireLiveUi && !runtimeState.liveNextjs) {
      throw new Error(
        `LIVE_UI_UNREACHABLE: Live Next.js required (--live / --live-ui) but ${configuredUiUrl} is unreachable (${runtimeState.uiReason}).`
      );
    }

    runtimeState.initialized = true;
    return runtimeState;
  })();

  try {
    return await runtimeState.initPromise;
  } catch (err) {
    // Allow subsequent inspection while keeping failure loud
    runtimeState.initPromise = null;
    throw err;
  }
}

async function restartSpawnedFastApi() {
  if (runtimeState.apiMode !== 'LIVE_SPAWNED' || !runtimeState.pythonCmd || !runtimeState.tempDbPath) {
    return false;
  }
  if (runtimeState.spawnedProc) {
    try {
      runtimeState.spawnedProc.kill('SIGTERM');
    } catch {
      // ignore
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  const spawned = await spawnIsolatedFastApi(runtimeState.pythonCmd, runtimeState.tempDbPath, 18000);
  runtimeState.spawnedProc = spawned.proc;
  runtimeState.apiBaseUrl = spawned.baseUrl;
  return true;
}

async function teardownRuntime() {
  if (runtimeState.spawnedProc) {
    try {
      runtimeState.spawnedProc.kill('SIGTERM');
    } catch {
      // ignore
    }
    runtimeState.spawnedProc = null;
  }
  if (runtimeState.tempDbPath) {
    for (const suffix of ['', '-wal', '-shm']) {
      const p = runtimeState.tempDbPath + suffix;
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {
        // ignore cleanup race on Windows
      }
    }
    runtimeState.tempDbPath = null;
  }
  runtimeState.initialized = false;
  runtimeState.initPromise = null;
}

process.on('exit', () => {
  if (runtimeState.spawnedProc) {
    try {
      runtimeState.spawnedProc.kill();
    } catch {
      // ignore
    }
  }
});

function getExecutionModeSummary() {
  return {
    liveFastApi: runtimeState.liveFastApi,
    apiMode: runtimeState.apiMode,
    apiLabel: runtimeState.apiLabel,
    apiReason: runtimeState.apiReason,
    liveNextjs: runtimeState.liveNextjs,
    uiMode: runtimeState.uiMode,
    uiLabel: runtimeState.uiLabel,
    uiReason: runtimeState.uiReason
  };
}

// ============================================================================
// 3. HTTP Client & SSR Route Helpers
// ============================================================================
async function apiRequest(method, apiPath, options = {}) {
  const {
    actorRole,
    actorMemberCode,
    actorName,
    body,
    baseUrl = runtimeState.apiBaseUrl,
    omitActorHeaders = false,
    timeoutMs = 5000
  } = options;

  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (!omitActorHeaders) {
    if (actorRole !== undefined && actorRole !== null) {
      headers['X-Actor-Role'] = String(actorRole);
    }
    if (actorMemberCode !== undefined && actorMemberCode !== null) {
      headers['X-Actor-Member-Code'] = String(actorMemberCode);
    }
    if (actorName !== undefined && actorName !== null) {
      headers['X-Actor-Name'] = String(actorName);
    }
  }

  const res = await fetch(`${baseUrl}${apiPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs)
  });

  const rawText = await res.text();
  let data = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    data = rawText;
  }

  return { status: res.status, ok: res.ok, data, rawText, headers: res.headers };
}

async function fetchWebRoute(routePath, options = {}) {
  const {
    baseUrl = runtimeState.uiBaseUrl,
    timeoutMs = 5000,
    redirect = 'follow'
  } = options;
  const res = await fetch(`${baseUrl}${routePath}`, {
    method: 'GET',
    redirect,
    signal: AbortSignal.timeout(timeoutMs)
  });
  const html = await res.text();
  return { status: res.status, ok: res.ok, html, headers: res.headers };
}

// ============================================================================
// 4. File, Compiler, Transpile & AST Helpers (Offline Mode)
// ============================================================================
function readRel(relPath) {
  const full = path.join(NEXTJS_ROOT, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Expected file does not exist: ${relPath}`);
  }
  return fs.readFileSync(full, 'utf8');
}

function existsRel(relPath) {
  return fs.existsSync(path.join(NEXTJS_ROOT, relPath));
}

function readBackendBundle() {
  const mainPy = readRel('backend/main.py');
  const schemasPy = readRel('backend/schemas.py');
  const storagePy = existsRel('backend/storage.py') ? readRel('backend/storage.py') : '';
  return { mainPy, schemasPy, storagePy, allPy: `${mainPy}\n${schemasPy}\n${storagePy}` };
}

function walkSrcFiles(dirPath, exts = ['.ts', '.tsx']) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '__pycache__') {
      continue;
    }
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSrcFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

let cachedTypecheck = null;
function runFrontendTypecheck() {
  if (cachedTypecheck) return cachedTypecheck;
  const tsconfigPath = path.join(FRONTEND_DIR, 'tsconfig.json');
  const res = spawnSync(process.execPath, [TSC_BIN_PATH, '--noEmit', '-p', tsconfigPath], {
    cwd: FRONTEND_DIR,
    encoding: 'utf8',
    timeout: 30000
  });
  cachedTypecheck = {
    ok: res.status === 0,
    exitCode: res.status,
    output: `${res.stdout || ''}\n${res.stderr || ''}`.trim()
  };
  return cachedTypecheck;
}

function loadTranspiledTsModule(relPathFromFrontendSrc, options = {}) {
  const ts = getTypeScript();
  const fullPath = path.join(FRONTEND_SRC, relPathFromFrontendSrc);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`TypeScript module not found: frontend/src/${relPathFromFrontendSrc}`);
  }
  const source = fs.readFileSync(fullPath, 'utf8');
  const out = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      jsx: ts.JsxEmit.React
    },
    fileName: fullPath
  });

  const moduleObj = { exports: {} };
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const customRequire = (id) => {
    if (id.startsWith('.')) {
      const resolvedBase = path.resolve(path.dirname(fullPath), id);
      const candidates = [resolvedBase, `${resolvedBase}.ts`, `${resolvedBase}.tsx`];
      const found = candidates.find((c) => fs.existsSync(c));
      if (found) {
        const rel = path.relative(FRONTEND_SRC, found);
        return loadTranspiledTsModule(rel, options);
      }
    }
    return require(id);
  };

  const ctx = vm.createContext({
    module: moduleObj,
    exports: moduleObj.exports,
    require: customRequire,
    __filename: fullPath,
    __dirname: path.dirname(fullPath),
    fetch: fetchImpl,
    console,
    Date,
    Math,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    Error,
    RegExp,
    Map,
    Set,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout,
    clearTimeout
  });

  vm.runInContext(out.outputText, ctx, { filename: fullPath });
  return moduleObj.exports;
}

function parseTsAst(relPathFromNextjsRoot) {
  const ts = getTypeScript();
  const fullPath = path.join(NEXTJS_ROOT, relPathFromNextjsRoot);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`TS/TSX file not found: ${relPathFromNextjsRoot}`);
  }
  const source = fs.readFileSync(fullPath, 'utf8');
  const scriptKind = fullPath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(fullPath, source, ts.ScriptTarget.Latest, true, scriptKind);
  return { ts, sourceFile, source, fullPath };
}

function walkAst(node, ts, visitor) {
  visitor(node);
  ts.forEachChild(node, (child) => walkAst(child, ts, visitor));
}

function getAstImports(relPathFromNextjsRoot) {
  const { ts, sourceFile } = parseTsAst(relPathFromNextjsRoot);
  const imports = [];
  walkAst(sourceFile, ts, (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      imports.push(node.moduleSpecifier.text);
    }
  });
  return imports;
}

function getJsxElementsByTag(relPathFromNextjsRoot, tagNames) {
  const { ts, sourceFile, source } = parseTsAst(relPathFromNextjsRoot);
  const tagSet = new Set(tagNames.map((t) => t.toLowerCase()));
  const matches = [];

  walkAst(sourceFile, ts, (node) => {
    if (ts.isJsxElement(node)) {
      const tagText = node.openingElement.tagName.getText(sourceFile).toLowerCase();
      if (tagSet.has(tagText)) {
        matches.push({
          tag: tagText,
          line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
          text: source.slice(node.getStart(sourceFile), node.getEnd())
        });
      }
    } else if (ts.isJsxSelfClosingElement(node)) {
      const tagText = node.tagName.getText(sourceFile).toLowerCase();
      if (tagSet.has(tagText)) {
        matches.push({
          tag: tagText,
          line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
          text: source.slice(node.getStart(sourceFile), node.getEnd())
        });
      }
    }
  });

  return matches;
}

// ============================================================================
// 5. Deterministic R6 Validators (R6-A, R6-B, R6-C)
// ============================================================================
const R6_A_ALLOWED_PAREN_REGEX =
  /\((?:Auto|Manual|Roguing|Multi-Plot|GROUP_ONLY|PRIVATE|PUBLIC|PGS|president|admin|farmer|org_member|ดูเพิ่มเติม|\d+(?:\.\d+)?\s*(?:ไร่|ตร\.ว\.|กม\.|บาท)[^)]*|\d+\.\d+,\s*\d+\.\d+)\)/i;

const R6_A_JSX_EXPR_COUNT_REGEX =
  /[ก-๙A-Za-z0-9'"}]\s*\(\{\s*[a-zA-Z0-9_?.()]+\s*\}\s*(?:คน|แปลง|รายการ|ชิ้น|หมุด)?\s*\)/g;
const R6_A_TEMPLATE_COUNT_REGEX =
  /[ก-๙A-Za-z0-9]\s*\(\$\{[^}]+\}\s*(?:คน|แปลง|รายการ|ชิ้น|หมุด)?\s*\)/g;
const R6_A_LITERAL_COUNT_REGEX =
  /[ก-๙A-Za-z0-9]\s*\(\s*\d+\s*(?:คน|แปลง|รายการ|ชิ้น|หมุด)?\s*\)/g;

function detectR6ACountInSnippet(snippet) {
  if (!snippet) return [];
  const hits = [];
  const cleaned = String(snippet)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const rx of [R6_A_JSX_EXPR_COUNT_REGEX, R6_A_TEMPLATE_COUNT_REGEX, R6_A_LITERAL_COUNT_REGEX]) {
    rx.lastIndex = 0;
    let m;
    while ((m = rx.exec(cleaned)) !== null) {
      const parenMatch = m[0].match(/\(.*\)/);
      if (parenMatch && R6_A_ALLOWED_PAREN_REGEX.test(parenMatch[0])) continue;
      hits.push(m[0].trim());
    }
  }
  return hits;
}

function validateR6A_NoParenthesizedCounts() {
  const ts = getTypeScript();
  const files = walkSrcFiles(FRONTEND_SRC, ['.tsx', '.ts']);
  const violations = [];

  const interactiveTags = new Set(['button', 'option', 'link', 'a', 'nav']);

  for (const file of files) {
    const rel = path.relative(REPO_ROOT, file);
    const source = fs.readFileSync(file, 'utf8');
    const scriptKind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, scriptKind);

    walkAst(sf, ts, (node) => {
      if (ts.isJsxElement(node)) {
        const tag = node.openingElement.tagName.getText(sf).toLowerCase();
        if (!interactiveTags.has(tag)) return;
        const innerText = node.children.map((c) => source.slice(c.getStart(sf), c.getEnd())).join(' ');
        const hits = detectR6ACountInSnippet(innerText);
        if (hits.length > 0) {
          const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
          violations.push({ file: rel, line, tag, hits });
        }
      }
    });
  }

  return violations;
}

const R6_B_FORBIDDEN_SYMBOLS = [
  'SaleCertificatePanel',
  'onOpenCertificate',
  'certificateBonus'
];
const R6_B_FORBIDDEN_TEXT = [
  'ใบรับรองประวัติการเพาะปลูกข้าว',
  'Digital Rice Sale Verification Certificate',
  'พิมพ์ใบรับรอง',
  'ตัวเช็คประวัติ'
];

function validateR6B_NoSaleCertificate() {
  const violations = [];
  const certPanelPath = path.join(FRONTEND_SRC, 'components', 'SaleCertificatePanel.tsx');
  if (fs.existsSync(certPanelPath)) {
    violations.push({
      file: path.relative(REPO_ROOT, certPanelPath),
      reason: 'SaleCertificatePanel.tsx still exists on disk'
    });
  }

  const files = [
    ...walkSrcFiles(FRONTEND_SRC, ['.ts', '.tsx']),
    ...walkSrcFiles(BACKEND_DIR, ['.py']),
    ...(fs.existsSync(SQL_PATH) ? [SQL_PATH] : [])
  ];

  for (const file of files) {
    const rel = path.relative(REPO_ROOT, file);
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split(/\r?\n/);

    lines.forEach((lineText, idx) => {
      for (const sym of R6_B_FORBIDDEN_SYMBOLS) {
        if (file.startsWith(FRONTEND_SRC) && lineText.includes(sym)) {
          violations.push({ file: rel, line: idx + 1, match: sym });
        }
      }
      for (const txt of R6_B_FORBIDDEN_TEXT) {
        if (lineText.includes(txt)) {
          violations.push({ file: rel, line: idx + 1, match: txt });
        }
      }
    });
  }

  return violations;
}

const R6_C_FORBIDDEN_PHRASES = [
  'เช็คดู',
  'ตรวจเช็ค',
  'ดูว่ามีกี่ไร่',
  'กันลืม',
  'ในละแวก',
  'โรงสีแต่ละที่',
  'พร้อมปักรูป',
  'อยากได้',
  'อยากรู้ว่า',
  'ตัวเช็ค',
  'ดูว่าแปลงไหน'
];

// Permitted domain terms per R6 & thai-academic-doc-style.md
const R6_C_PERMITTED_TERMS = ['แอดมิน', 'ปักหมุด'];

function detectR6CColloquial(text) {
  if (!text) return [];
  const hits = [];
  for (const phrase of R6_C_FORBIDDEN_PHRASES) {
    if (String(text).includes(phrase)) {
      hits.push(phrase);
    }
  }
  return hits;
}

function validateR6C_FormalThai() {
  const violations = [];
  const files = [
    ...walkSrcFiles(FRONTEND_SRC, ['.ts', '.tsx']),
    ...walkSrcFiles(BACKEND_DIR, ['.py']),
    ...(fs.existsSync(SQL_PATH) ? [SQL_PATH] : [])
  ];

  for (const file of files) {
    const rel = path.relative(REPO_ROOT, file);
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((lineText, idx) => {
      const hits = detectR6CColloquial(lineText);
      if (hits.length > 0) {
        violations.push({ file: rel, line: idx + 1, matches: hits });
      }
    });
  }
  return violations;
}

// ============================================================================
// 6. Exports
// ============================================================================
module.exports = {
  REPO_ROOT,
  NEXTJS_ROOT,
  FRONTEND_DIR,
  FRONTEND_SRC,
  BACKEND_DIR,
  SQL_PATH,
  assert: harness.assert,
  beforeAll: harness.beforeAll,
  afterAll: harness.afterAll,
  beforeEach: harness.beforeEach,
  afterEach: harness.afterEach,
  describeNext,
  itNext,
  ensureRuntimeContext,
  restartSpawnedFastApi,
  teardownRuntime,
  getExecutionModeSummary,
  probeHttp,
  probePythonRuntime,
  apiRequest,
  fetchWebRoute,
  readRel,
  existsRel,
  readBackendBundle,
  walkSrcFiles,
  runFrontendTypecheck,
  loadTranspiledTsModule,
  parseTsAst,
  walkAst,
  getAstImports,
  getJsxElementsByTag,
  detectR6ACountInSnippet,
  validateR6A_NoParenthesizedCounts,
  validateR6B_NoSaleCertificate,
  detectR6CColloquial,
  validateR6C_FormalThai,
  R6_C_PERMITTED_TERMS
};
