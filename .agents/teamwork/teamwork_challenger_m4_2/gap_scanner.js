const fs = require('fs');
const path = require('path');
const ROOT_DIR = path.resolve(__dirname, '../../..');

const files = ['js/data.js', 'js/gis.js', 'js/community.js', 'js/auth.js', 'index.html', 'community.html'];

console.log('=== SCANNING FOR HIDDEN GAPS & INJECTION RISKS ===\n');

// 1. Scan for JSON.parse without try-catch in storage loading
const dataJs = fs.readFileSync(path.join(ROOT_DIR, 'js/data.js'), 'utf8');
const lines = dataJs.split('\n');
console.log('--- 1. LocalStorage JSON.parse resilience check in js/data.js ---');
lines.forEach((line, i) => {
  if (line.includes('JSON.parse') && line.includes('localStorage.getItem') || (line.includes('JSON.parse(s') && !line.includes('JSON.stringify'))) {
    console.log(`Line ${i + 1}: ${line.trim()}`);
  }
});

// 2. Scan for unescaped inline onclick handlers in templates
console.log('\n--- 2. Inline onclick handlers with template literals in community.js ---');
const commJs = fs.readFileSync(path.join(ROOT_DIR, 'js/community.js'), 'utf8');
const commLines = commJs.split('\n');
commLines.forEach((line, i) => {
  if (line.includes('onclick=') && line.includes('${')) {
    console.log(`Line ${i + 1}: ${line.trim()}`);
  }
});

console.log('\n--- 3. Inline onclick handlers with template literals in gis.js ---');
const gisJs = fs.readFileSync(path.join(ROOT_DIR, 'js/gis.js'), 'utf8');
const gisLines = gisJs.split('\n');
gisLines.forEach((line, i) => {
  if (line.includes('onclick=') && line.includes('${')) {
    console.log(`Line ${i + 1}: ${line.trim()}`);
  }
});
