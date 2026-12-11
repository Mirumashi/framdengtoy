"use client";

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Lock, ShieldCheck } from 'lucide-react';
import AppShell from '../../components/AppShell';
import CommunityRosterPanel from '../../components/CommunityRosterPanel';
import { useThungLom } from '../../context/ThungLomContext';

export default function CommunityPage() {
  const { activeActor, plots, issueReports, setStatusBanner } = useThungLom();
  const [rosterSummary, setRosterSummary] = useState({
    totalCount: 28,
    boardCount: 2,
    memberCount: 5,
    farmerCount: 20,
    adminCount: 1,
  });

  const handleRosterStatsChange = useCallback(
    (stats: {
      totalCount: number;
      boardCount: number;
      memberCount: number;
      farmerCount: number;
      adminCount: number;
    }) => {
      setRosterSummary((prev) =>
        prev.totalCount === stats.totalCount &&
        prev.boardCount === stats.boardCount &&
        prev.memberCount === stats.memberCount &&
        prev.farmerCount === stats.farmerCount &&
        prev.adminCount === stats.adminCount
          ? prev
          : stats
      );
    },
    []
  );

  const canViewExecutive = ['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(activeActor.role);

  const executiveStats = useMemo(() => {
    let totalWah = 0;
    plots.forEach((p) => {
      totalWah += p.rai * 400 + p.ngan * 100 + p.wah;
    });
    const totalRai = Math.floor(totalWah / 400);
    const remWah = totalWah % 400;
    const totalNgan = Math.floor(remWah / 100);
    const wah = remWah % 100;

    return {
      totalMembers: rosterSummary.totalCount,
      boardCount: rosterSummary.boardCount,
      memberCount: rosterSummary.memberCount,
      farmerCount: rosterSummary.farmerCount,
      adminCount: rosterSummary.adminCount,
      areaFormatted: `${totalRai} ไร่ ${totalNgan} งาน ${wah} ตร.ว.`,
      totalPlots: plots.length,
      pending: issueReports.filter((i) => i.status === 'รอดำเนินการ').length,
      reviewing: issueReports.filter(
        (i) => i.status === 'กำลังตรวจสอบ' || i.status === 'กำลังติดตาม'
      ).length,
      resolved: issueReports.filter((i) => i.status === 'แก้ไขแล้ว').length,
      escalated: issueReports.filter((i) => Boolean(i.escalatedToPresident)).length,
      totalIssues: issueReports.length,
    };
  }, [plots, issueReports, rosterSummary]);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Executive Dashboard (สำหรับประธาน/รองประธาน และแอดมิน) */}
        <section className="rounded-xl border border-[#dde0d8] bg-white p-5">
          {!canViewExecutive ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4a554c]">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#b45309]" />
                <span>
                  <strong>Executive Dashboard</strong> — แผงสรุปภาพรวมผู้บริหารสงวนสิทธิ์เฉพาะ{' '}
                  <strong>ประธาน/รองประธาน (president)</strong> และ <strong>แอดมิน (admin)</strong>
                </span>
              </div>
              <span className="rounded-full border border-[#e5d5b5] bg-[#fdf8ed] px-2.5 py-0.5 text-[11px] font-semibold text-[#7c5615]">
                สิทธิ์ปัจจุบัน: {activeActor.roleLabel}
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {/* มือถือ: แถบสรุปพับได้เพื่อไม่ดันกระดานชุมชนตกขอบ */}
              <details className="md:hidden rounded-lg border border-[#e2e5dd] bg-[#fafaf7] p-3 text-xs">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-[#1c241e]">
                  <span>
                    สรุปกลุ่ม: {executiveStats.totalMembers} คน • {executiveStats.areaFormatted} • {executiveStats.totalIssues} เคส
                  </span>
                  <span className="text-[11px] text-[#1b5e20]">ดูเพิ่ม ▾</span>
                </summary>
                <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-[#eceee7] pt-2.5">
                  <div>พื้นที่ในแผนที่ ({executiveStats.totalPlots} แปลง): <strong>{executiveStats.areaFormatted}</strong></div>
                  <div>ปัญหา: รอ {executiveStats.pending} • กำลังตรวจ {executiveStats.reviewing} • เสร็จ {executiveStats.resolved}</div>
                  <Link href="/reports" className="inline-flex min-h-10 items-center font-bold text-[#6b21a8] underline">
                    ไปหน้าคัดกรองและอนุมัติ ({executiveStats.escalated} รายการ) →
                  </Link>
                </div>
              </details>

              <div className="hidden md:block space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceee7] pb-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-[#1b5e20]" />
                  <div>
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#1b5e20]">
                      Executive Dashboard • แผงควบคุมผู้บริหารกลุ่ม
                    </span>
                    <h2 className="font-heading text-base font-bold text-[#1c241e]">
                      สรุปสถิติจำนวนสมาชิก พื้นที่เพาะปลูกรวม และจำนวนปัญหาแยกตามสถานะ
                    </h2>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#144718] px-2.5 py-1 text-[11px] font-bold text-[#fde68a]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>สิทธิ์ผู้บริหาร (president / admin)</span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-lg border border-[#e2e5dd] bg-[#fafaf7] p-3.5">
                  <span className="text-[11px] font-semibold text-[#5a665c]">จำนวนสมาชิกทั้งหมด</span>
                  <div className="mt-1 font-heading text-2xl font-bold text-[#1c241e]">
                    {executiveStats.totalMembers} คน
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#5a665c]">
                    ประธาน/รอง {executiveStats.boardCount} • องค์กร {executiveStats.memberCount} • เกษตรกร {executiveStats.farmerCount} • แอดมิน {executiveStats.adminCount}
                  </div>
                </div>

                <div className="rounded-lg border border-[#c8dfd0] bg-[#edf5ef] p-3.5">
                  <span className="text-[11px] font-semibold text-[#144718]">
                    พื้นที่เพาะปลูกรวมในแผนที่ (ไร่-งาน-วา)
                  </span>
                  <div className="mt-1 font-heading text-lg font-bold text-[#144718]">
                    {executiveStats.areaFormatted}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#2c4a30]">
                    ครอบคลุมทั้งหมด {executiveStats.totalPlots} แปลง
                  </div>
                </div>

                <div className="rounded-lg border border-[#e2e5dd] bg-[#fafaf7] p-3.5 space-y-1.5">
                  <span className="text-[11px] font-semibold text-[#5a665c]">
                    จำนวนปัญหาแยกตามสถานะ (รวม {executiveStats.totalIssues} เคส)
                  </span>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    <span className="rounded border border-[#fca5a5] bg-[#fee2e2] px-2 py-0.5 text-[11px] font-bold text-[#991b1b]">
                      รอดำเนินการ: {executiveStats.pending}
                    </span>
                    <span className="rounded border border-[#fcd34d] bg-[#fef3c7] px-2 py-0.5 text-[11px] font-bold text-[#92400e]">
                      กำลังตรวจสอบ: {executiveStats.reviewing}
                    </span>
                    <span className="rounded border border-[#86efac] bg-[#dcfce7] px-2 py-0.5 text-[11px] font-bold text-[#166534]">
                      แก้ไขแล้ว: {executiveStats.resolved}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-[#d8b4fe] bg-[#faf5ff] p-3.5">
                  <span className="text-[11px] font-semibold text-[#6b21a8]">
                    เคสส่งต่อให้ประธาน (ขอต้นกล้า/แปลงใหญ่)
                  </span>
                  <div className="mt-1 font-heading text-2xl font-bold text-[#581c87]">
                    {executiveStats.escalated} รายการ
                  </div>
                  <Link
                    href="/reports"
                    className="mt-0.5 inline-block text-[11px] font-bold text-[#6b21a8] hover:underline"
                  >
                    ไปหน้าคัดกรองและอนุมัติ →
                  </Link>
                </div>
              </div>
              </div>
            </div>
          )}
        </section>

        <CommunityRosterPanel
          currentSession={activeActor}
          initialTab="ROSTER"
          hideTabBar
          onNotify={(msg) => setStatusBanner(msg)}
          onRosterStatsChange={handleRosterStatsChange}
        />
      </div>
    </AppShell>
  );
}
