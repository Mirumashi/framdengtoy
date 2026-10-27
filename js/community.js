/* ==========================================================================
   SMART RICE & CROP FARM MANAGEMENT SYSTEM (ห้วยม้าโมเดล)
   Community Members Directory & UTF-8 BOM CSV Excel Export Engine
   ========================================================================== */

function initCommunityPage() {
  initLocalStorage();
  renderCommunityRoster();
}

function renderCommunityRoster() {
  const tbody = document.getElementById('communityTableBody');
  if (!tbody) return;

  tbody.innerHTML = communityMembers.map(s => `
    <tr class="hover:bg-slate-50 transition">
      <td class="py-3.5 px-4">
        <span class="font-bold text-slate-900 block">${s.name}</span>
        <span class="text-[10px] text-slate-400 font-medium">${s.role}</span>
      </td>
      <td class="py-3.5 px-4 text-slate-500">${s.email}</td>
      <td class="py-3.5 px-4 text-slate-600 font-mono">${s.phone}</td>
      <td class="py-3.5 px-4 font-semibold text-emerald-800">${s.rice}</td>
      <td class="py-3.5 px-4 font-bold text-slate-800">${s.area.toFixed(1)} ไร่</td>
      <td class="py-3.5 px-4"><span class="px-2.5 py-1 rounded-full text-[10px] bg-emerald-100 text-emerald-800 font-bold">${s.pipe}</span></td>
    </tr>
  `).join('');
}

function exportCommunityExcel() {
  const headers = ["ลำดับ", "ชื่อ-นามสกุล", "บทบาทหน้าที่", "อีเมล", "เบอร์โทรศัพท์", "พันธุ์ข้าวที่ปลูก", "พื้นที่แปลง (ไร่)", "สถานะท่อแกล้งข้าว AWD", "วันที่เข้าร่วม"];
  const rows = communityMembers.map((m, idx) => [
    idx + 1,
    `"${m.name}"`,
    `"${m.role}"`,
    `"${m.email}"`,
    `"${m.phone}"`,
    `"${m.rice}"`,
    m.area,
    `"${m.pipe}"`,
    `"${m.joined}"`
  ]);

  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `ทำเนียบสมาชิกศูนย์ข้าวชุมชนตำบลห้วยม้า_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast("ส่งออกไฟล์รายชื่อสมาชิก (Excel/CSV) เรียบร้อยแล้ว!");
}
