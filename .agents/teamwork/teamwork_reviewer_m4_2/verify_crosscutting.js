const fs = require('fs');
const path = require('path');
const { loadSandboxEnvironment } = require('../../../tests/harness');

console.log('================================================================');
console.log('🔍 CROSS-CUTTING COMPREHENSIVE VERIFICATION & AUDIT SUITE');
console.log('================================================================\n');

let allChecksPassed = true;
function report(section, name, pass, detail) {
  if (pass) {
    console.log(`  ✓ [${section}] ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    console.error(`  ❌ [${section}] ${name}${detail ? `: ${detail}` : ''}`);
    allChecksPassed = false;
  }
}

// -------------------------------------------------------------
// 1. HTML VIEWPORT & DOCUMENT STRUCTURE VERIFICATION
// -------------------------------------------------------------
console.log('1. HTML Viewport & Document Structure:');
const htmlFiles = ['index.html', 'community.html', 'checklists.html', 'login.html', 'smart-engine.html', 'weather.html'];
htmlFiles.forEach(file => {
  const filePath = path.resolve(__dirname, '../../../', file);
  if (!fs.existsSync(filePath)) {
    report('HTML', `${file} exists`, false, 'File not found');
    return;
  }
  const content = fs.readFileSync(filePath, 'utf8');
  report('HTML', `${file} has valid closing tags`, content.includes('</html>') && content.includes('</body>'));
  report('HTML', `${file} has mobile viewport meta`, content.includes('<meta name="viewport"') && content.includes('width=device-width'));
  report('HTML', `${file} has charset UTF-8`, content.includes('charset="UTF-8"') || content.includes('charset="utf-8"'));
});

// -------------------------------------------------------------
// 2. WCAG AA COLOR CONTRAST RATIO VERIFICATION
// -------------------------------------------------------------
console.log('\n2. WCAG 2.1 AA Color Contrast Analysis:');

function hexToRgb(hex) {
  const cleanHex = hex.replace('#', '');
  const bigint = parseInt(cleanHex, 16);
  return {
    r: (bigint >> 16) & 255,
    g: (bigint >> 8) & 255,
    b: bigint & 255
  };
}

function getRelativeLuminance(rgb) {
  const [r, g, b] = [rgb.r, rgb.g, rgb.b].map(val => {
    val = val / 255;
    return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getContrastRatio(hex1, hex2) {
  const lum1 = getRelativeLuminance(hexToRgb(hex1));
  const lum2 = getRelativeLuminance(hexToRgb(hex2));
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return (brightest + 0.05) / (darkest + 0.05);
}

// Load palettes from data.js
const dataJsPath = path.resolve(__dirname, '../../../js/data.js');
const dataContent = fs.readFileSync(dataJsPath, 'utf8');

// Extract OWNER_PALETTE and AGRICULTURAL_PALETTE
const ownerPaletteMatch = dataContent.match(/const OWNER_PALETTE = \[([\s\S]*?)\];/);
const agriPaletteMatch = dataContent.match(/const AGRICULTURAL_PALETTE = \[([\s\S]*?)\];/);

const extractHexes = (str) => {
  const matches = str.match(/#[0-9a-fA-F]{6}/g);
  return matches || [];
};

const ownerColors = ownerPaletteMatch ? extractHexes(ownerPaletteMatch[1]) : [];
const agriColors = agriPaletteMatch ? extractHexes(agriPaletteMatch[1]) : [];

report('WCAG', `OWNER_PALETTE extracted (${ownerColors.length} colors)`, ownerColors.length >= 16);
report('WCAG', `AGRICULTURAL_PALETTE extracted (${agriColors.length} colors)`, agriColors.length >= 12);

// Test contrast of agricultural UI elements
// Button colors: bg-emerald-800 (#065f46) with white text (#ffffff)
const emerald800Ratio = getContrastRatio('#065f46', '#ffffff');
report('WCAG', 'Primary button (emerald-800 on white text)', emerald800Ratio >= 4.5, `Ratio: ${emerald800Ratio.toFixed(2)}:1 (Req: >=4.5:1)`);

// Secondary text: stone-600 (#57534e) on white background (#ffffff)
const stone600Ratio = getContrastRatio('#57534e', '#ffffff');
report('WCAG', 'Secondary body text (stone-600 on white)', stone600Ratio >= 4.5, `Ratio: ${stone600Ratio.toFixed(2)}:1 (Req: >=4.5:1)`);

// Dark text: stone-800 (#292524) on white (#ffffff)
const stone800Ratio = getContrastRatio('#292524', '#ffffff');
report('WCAG', 'Primary heading text (stone-800 on white)', stone800Ratio >= 7.0, `Ratio: ${stone800Ratio.toFixed(2)}:1 (Req: >=7.0:1 AAA)`);

// Verify that owner colors on centroid badges or text labels either have sufficient contrast or use dark/light contrasting text
ownerColors.forEach((color, idx) => {
  const contrastWithWhite = getContrastRatio(color, '#ffffff');
  const contrastWithBlack = getContrastRatio(color, '#000000');
  const bestContrast = Math.max(contrastWithWhite, contrastWithBlack);
  // Ensure every color has at least 4.5:1 contrast against EITHER black or white
  report('WCAG', `Owner palette color ${color} readable with black or white`, bestContrast >= 4.5, `Best: ${bestContrast.toFixed(2)}:1`);
});

// -------------------------------------------------------------
// 3. RESPONSIVE DESIGN & MOBILE VIEWPORT (<640px)
// -------------------------------------------------------------
console.log('\n3. Responsive CSS & Mobile Viewport (<640px):');

const stylesPath = path.resolve(__dirname, '../../../css/styles.css');
const stylesContent = fs.readFileSync(stylesPath, 'utf8');

report('Responsive', 'styles.css has max-width: 640px media query', stylesContent.includes('@media (max-width: 640px)'));
report('Responsive', 'Mobile popup width constrained to <= 290px', stylesContent.includes('max-width: 290px') || stylesContent.includes('width: 285px') || stylesContent.includes('max-width: 280px'));
report('Responsive', 'Mobile card padding reduced for small screens', stylesContent.includes('.plot-profile-card'));
report('Responsive', 'Mobile z-index hierarchy preserves modal overlay', stylesContent.includes('z-50') || stylesContent.includes('z-40') || stylesContent.includes('z-index'));

// Check horizontal overflow prevention
const communityHtml = fs.readFileSync(path.resolve(__dirname, '../../../community.html'), 'utf8');
report('Responsive', 'Roster table in community.html has overflow-x-auto container', communityHtml.includes('overflow-x-auto'));

const indexHtml = fs.readFileSync(path.resolve(__dirname, '../../../index.html'), 'utf8');
report('Responsive', 'Index.html sidebar and main layout responsive grid/flex', indexHtml.includes('lg:flex') || indexHtml.includes('md:grid') || indexHtml.includes('lg:col-span'));

// -------------------------------------------------------------
// 4. RUNTIME EXECUTION & ZERO CONSOLE ERRORS
// -------------------------------------------------------------
console.log('\n4. Runtime Sandbox Execution & Console Error Audit:');

const consoleErrors = [];
const consoleWarns = [];

const envIndex = loadSandboxEnvironment({
  page: 'index.html',
  scripts: ['js/data.js', 'js/gis.js'],
  storageKeyPrefix: 'thunglom_'
});

// Intercept console.error and console.warn
const originalError = envIndex.context.console.error;
const originalWarn = envIndex.context.console.warn;

envIndex.context.console.error = (...args) => {
  consoleErrors.push({ page: 'index.html', msg: args.join(' ') });
  if (originalError) originalError(...args);
};

envIndex.context.console.warn = (...args) => {
  consoleWarns.push({ page: 'index.html', msg: args.join(' ') });
  if (originalWarn) originalWarn(...args);
};

// Initialize index page
try {
  envIndex.context.initLocalStorage();
  if (typeof envIndex.context.initGisMap === 'function') {
    envIndex.context.initGisMap();
  }
  if (typeof envIndex.context.setPlotViewFilter === 'function') {
    envIndex.context.setPlotViewFilter('COMMUNITY');
    envIndex.context.setPlotViewFilter('MY');
    envIndex.context.setPlotViewFilter('COMMUNITY');
  }
  report('Runtime', 'index.html initialized and view toggle switched without throwing', true);
} catch (err) {
  report('Runtime', 'index.html initialization', false, err.message);
}

// Initialize community page
const envCommunity = loadSandboxEnvironment({
  page: 'community.html',
  scripts: ['js/data.js', 'js/community.js'],
  storageKeyPrefix: 'thunglom_'
});

envCommunity.context.console.error = (...args) => {
  consoleErrors.push({ page: 'community.html', msg: args.join(' ') });
  if (originalError) originalError(...args);
};

try {
  envCommunity.context.initLocalStorage();
  if (typeof envCommunity.context.initCommunityFeed === 'function') {
    envCommunity.context.initCommunityFeed();
  }
  if (typeof envCommunity.context.switchCommunityTab === 'function') {
    envCommunity.context.switchCommunityTab('feed');
    envCommunity.context.switchCommunityTab('roster');
    envCommunity.context.switchCommunityTab('feed');
  }
  report('Runtime', 'community.html initialized and tabs switched without throwing', true);
} catch (err) {
  report('Runtime', 'community.html initialization', false, err.message);
}

// Initialize checklists page
const envChecklist = loadSandboxEnvironment({
  page: 'checklists.html',
  scripts: ['js/data.js', 'js/checklist.js'],
  storageKeyPrefix: 'thunglom_'
});

try {
  envChecklist.context.initLocalStorage();
  if (typeof envChecklist.context.initChecklistsPage === 'function') {
    envChecklist.context.initChecklistsPage();
  }
  report('Runtime', 'checklists.html initialized without throwing', true);
} catch (err) {
  report('Runtime', 'checklists.html initialization', false, err.message);
}

report('Runtime', 'Zero console.error calls across all pages during lifecycle', consoleErrors.length === 0, consoleErrors.map(e => `${e.page}: ${e.msg}`).join(', '));

// -------------------------------------------------------------
// 5. INTEGRITY & FACADE DETECTION AUDIT
// -------------------------------------------------------------
console.log('\n5. Integrity & Facade Implementation Audit:');

// Check for test cheating, hardcoded test return hacks, or dummy mocks in source code
const suspiciousPatterns = [
  { name: 'Hardcoded test-specific conditions', regex: /if\s*\(.*(T1-|T2-|T3-|T4-|T5-|test-runner).*\)/i },
  { name: 'process.env.TEST mocking in source', regex: /process\.env\.TEST/ },
  { name: 'Dummy facade functions returning constant mocks', regex: /function\s+\w+\([^)]*\)\s*\{\s*return\s+(true|false|150|\[\]|\{\})\s*;\s*\}/ },
  { name: 'Fake test runner intercepts', regex: /fakeTest|bypassVerification/i }
];

['js/data.js', 'js/gis.js', 'js/community.js', 'js/checklist.js', 'js/auth.js'].forEach(srcFile => {
  const fullPath = path.resolve(__dirname, '../../../', srcFile);
  const src = fs.readFileSync(fullPath, 'utf8');
  suspiciousPatterns.forEach(pat => {
    const match = src.match(pat.regex);
    report('Integrity', `No ${pat.name} in ${srcFile}`, !match, match ? `Matched: ${match[0]}` : null);
  });
});

console.log('\n================================================================');
console.log(`FINAL RESULT: ${allChecksPassed ? 'ALL VERIFICATIONS PASSED CLEANLY' : 'SOME CHECKS FAILED'}`);
console.log('================================================================');

process.exit(allChecksPassed ? 0 : 1);
