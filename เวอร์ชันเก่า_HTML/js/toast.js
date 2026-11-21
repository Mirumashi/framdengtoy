/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   Toast Notification System
   ========================================================================== */

function showToast(message, type = 'success') {
  let root = document.getElementById('toastRoot');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toastRoot';
    root.className = 'fixed bottom-6 right-6 z-50 pointer-events-none flex flex-col items-end space-y-2';
    document.body.appendChild(root);
  }

  // Remove oldest toast if more than 2 to avoid clutter
  while (root.children.length >= 2) {
    root.removeChild(root.children[0]);
  }

  const toast = document.createElement('div');
  toast.className = `toast-anim pointer-events-auto flex items-center space-x-2.5 px-4 py-2.5 rounded-xl shadow-xl border text-xs font-semibold ${
    type === 'warn' ? 'bg-amber-600 text-white border-amber-500' : 'bg-slate-900/95 text-white border-slate-700/80 backdrop-blur'
  }`;
  toast.innerHTML = `
    <span class="w-2 h-2 rounded-full ${type === 'warn' ? 'bg-amber-300' : 'bg-emerald-400'} animate-ping"></span>
    <span>${message}</span>
  `;
  root.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, 2200);
}
