const harness = require('../../../tests/harness');
const env = harness.loadSandboxEnvironment({
  page: 'index.html',
  scripts: ['js/data.js', 'js/auth.js', 'js/gis.js'],
  enableReferenceContracts: true
});
const ctx = env.context;
ctx.initLocalStorage();
ctx.initGisMap();

console.log('=== TEST 1: isPlotOwnedByCurrentUser for 5 roles ===');
const roles = ['PRESIDENT', 'VICE_PRESIDENT', 'MEMBER', 'FARMER', 'ADMIN'];

roles.forEach(role => {
  const user = ctx.registeredUsers.find(u => u.role === role);
  ctx.currentUser = user;
  const owned = ctx.userPlots.filter(p => ctx.isPlotOwnedByCurrentUser(p));
  console.log(`Role: ${role.padEnd(15)} | Name: ${(user ? user.fullName : 'none').padEnd(30)} | Code: ${user ? user.memberCode : 'none'} | Owned plots: ${owned.length}`);
  owned.forEach(p => console.log(`   -> Plot: ${p.id} | ${p.name} | memberId: ${p.memberId} | owner: ${p.ownerName}`));
});

console.log('\n=== TEST 2: 0-plot user bounds & map handling ===');
const admin = ctx.registeredUsers.find(u => u.role === 'ADMIN');
ctx.currentUser = admin;
console.log('Setting plot view filter to MY for Admin (0 plots)...');
try {
  ctx.setPlotViewFilter('MY');
  const summaryEl = ctx.document.getElementById('plotViewSummaryText');
  const badgeMy = ctx.document.getElementById('badgeMyCount');
  const plotsListContainer = ctx.document.getElementById('plotsListContainer');
  console.log('Success! Summary text:', summaryEl ? summaryEl.innerText : 'null');
  console.log('Badge My count:', badgeMy ? badgeMy.innerText : 'null');
  console.log('Plots list HTML:', plotsListContainer ? plotsListContainer.innerHTML.trim() : 'null');
} catch (e) {
  console.error('ERROR in setPlotViewFilter MY with 0 plots:', e);
}

console.log('\n=== TEST 3: Quick role switcher in auth.js vs GIS in MY mode ===');
const watchara = ctx.registeredUsers.find(u => u.role === 'VICE_PRESIDENT');
ctx.currentUser = watchara;
ctx.setPlotViewFilter('MY');
console.log('Before switch: currentUser =', ctx.currentUser.fullName);
console.log('Before switch: Badge My count =', ctx.document.getElementById('badgeMyCount').innerText);
console.log('Before switch: Summary text =', ctx.document.getElementById('plotViewSummaryText').innerText);
const plotsListContainer = ctx.document.getElementById('plotsListContainer');
console.log('Before switch: List contains Watchara?', plotsListContainer.innerHTML.includes('วัชรา'));

console.log('\nExecuting switchUserRoleQuick("MEMBER")...');
ctx.switchUserRoleQuick('MEMBER');
console.log('After switch: currentUser in memory =', ctx.currentUser.fullName);
console.log('After switch: Badge My count =', ctx.document.getElementById('badgeMyCount').innerText);
console.log('After switch: Summary text =', ctx.document.getElementById('plotViewSummaryText').innerText);
console.log('After switch: List contains Somsak?', plotsListContainer.innerHTML.includes('สมศักดิ์'));
console.log('After switch: List still contains Watchara?', plotsListContainer.innerHTML.includes('วัชรา'));

console.log('\n=== TEST 3b: Does cross-tab storage event update the map? ===');
// Simulate cross-tab storage event
const storageEvent = new ctx.Event('storage');
storageEvent.key = 'thunglom_current_user_v2';
ctx.window.dispatchEvent(storageEvent);
console.log('After storage event: Badge My count =', ctx.document.getElementById('badgeMyCount').innerText);
console.log('After storage event: Summary text =', ctx.document.getElementById('plotViewSummaryText').innerText);
console.log('After storage event: List contains Somsak?', plotsListContainer.innerHTML.includes('สมศักดิ์'));
console.log('After storage event: List still contains Watchara?', plotsListContainer.innerHTML.includes('วัชรา'));
