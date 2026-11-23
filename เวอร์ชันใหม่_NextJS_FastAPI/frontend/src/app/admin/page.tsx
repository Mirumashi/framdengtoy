"use client";

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Layers,
  MapPin,
  Shield,
  ShieldCheck,
  Sprout,
  Trash2,
  XCircle,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { useThungLom } from '../../context/ThungLomContext';
import {
  HISTORY_VISIBILITY_META,
  PIN_APPROVAL_STATUS_LABEL,
  canApproveServicePins,
  canDeleteServicePin,
  canPublishRiceVariety,
  canUpdateIssueStatus,
  normalizeIssueWorkflowStage,
  normalizeVisibilityMode,
} from '../../types/thunglom';

type AdminTab = 'PLOTS_AUDIT' | 'REPORTS_AUDIT' | 'PINS_AUDIT' | 'VARIETY_SYSTEM';
type ReportCategoryFilter = 'ALL' | 'LOG' | 'POST' | 'PIN' | 'ISSUE';

export default function AdminAuditDashboardPage() {
  const {
    activeActor,
    plots,
    servicePins,
    issueReports,
    riceVarieties,
    riceVarietyRequests,
    isBackendOnline,
    handleSelectPlot,
    handleApprovePlot,
    handleApproveServicePin,
    handleDeleteServicePin,
    handleUpdateIssueStatus,
    handlePublishRiceVariety,
  } = useThungLom();

  const [activeTab, setActiveTab] = useState<AdminTab>('PLOTS_AUDIT');
  const [reportCategory, setReportCategory] = useState<ReportCategoryFilter>('ALL');

  const isAdmin = activeActor.role === 'ADMIN';
  const isStaff = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER'].includes(activeActor.role);
  const canApprovePins = canApproveServicePins(activeActor);

  const varietyNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    riceVarieties.forEach((v) => {
      map[v.code.toUpperCase()] = v.nameTh;
    });
    return map;
  }, [riceVarieties]);

  // จำแนกรายงานออกเป็นหมวด: บันทึก, กระทู้, หมุด, ปัญหาแปลงนา
  const categorizedReports = useMemo(() => {
    return issueReports.map((item) => {
      let sourceKind: Exclude<ReportCategoryFilter, 'ALL'> = 'ISSUE';
      let sourceLabel = 'ปัญหาแปลงนา / คำร้อง';
      if (item.issueType.includes('บันทึก')) {
        sourceKind = 'LOG';
        sourceLabel = 'รีพอตบันทึกการทำนา';
      } else if (item.issueType.includes('กระทู้')) {
        sourceKind = 'POST';
        sourceLabel = 'รีพอตกระทู้ชุมชน';
      } else if (item.issueType.includes('หมุด')) {
        sourceKind = 'PIN';
        sourceLabel = 'รีพอตหมุดบริการ';
      }
      return { item, sourceKind, sourceLabel };
    });
  }, [issueReports]);

  const filteredReports = useMemo(() => {
    if (reportCategory === 'ALL') return categorizedReports;
    return categorizedReports.filter((r) => r.sourceKind === reportCategory);
  }, [categorizedReports, reportCategory]);

  const dashboardMetrics = useMemo(() => {
    let totalWah = 0;
    plots.forEach((p) => {
      totalWah += p.rai * 400 + p.ngan * 100 + p.wah;
    });
    const totalRai = Math.floor(totalWah / 400);
    const totalNgan = Math.floor((totalWah % 400) / 100);
    const pendingPins = servicePins.filter((p) => p.approvalStatus === 'PENDING').length;
    const readyVarieties = riceVarietyRequests.filter(
      (r) => r.presidentApproved && r.vicePresidentApproved && !r.adminPublished && r.status !== 'REJECTED'
    ).length;
    const contentReportsCount = categorizedReports.filter((r) => r.sourceKind !== 'ISSUE').length;

    return {
      totalPlots: plots.length,
      areaText: `${totalRai} ไร่ ${totalNgan} งาน`,
      pendingPins,
      totalPins: servicePins.length,
      readyVarieties,
      contentReportsCount,
      totalIssues: issueReports.length,
    };
  }, [plots, servicePins, riceVarietyRequests, categorizedReports, issueReports.length]);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* ส่วนหัวแดชบอร์ดแอดมินและศูนย์ตรวจสอบข้อมูล */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 block">
                ศูนย์ตรวจสอบข้อมูลและแดชบอร์ดผู้ดูแลระบบ
              </span>
              <h1 className="mt-1 font-heading text-xl sm:text-2xl font-bold text-stone-950">
                แดชบอร์ดแอดมิน — ตรวจสอบการเพิ่ม/แก้ไขแปลงนา และรายการรีพอตทั้งหมด
              </h1>
              <p className="mt-1 text-sm text-stone-600">
                ศูนย์รวมตรวจสอบแปลงนาที่เพิ่มหรือแก้ไข, รีพอตจากบันทึกการทำนา, รีพอตจากกระทู้, รีพอตหมุดบริการ และคิวพันธุ์ข้าว
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                  isBackendOnline
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                สถานะฐานข้อมูล: {isBackendOnline ? 'ออนไลน์ (SQLite)' : 'โหมดออฟไลน์'}
              </span>
              <span className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-bold text-white">
                {activeActor.name} ({activeActor.roleLabel})
              </span>
            </div>
          </div>

          {!isAdmin && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 flex items-center gap-2">
              <Shield className="h-4 w-4 text-amber-700 shrink-0" />
              <span>
                {isStaff
                  ? 'ท่านกำลังใช้งานในสิทธิ์ผู้บริหาร/สมาชิกกลุ่ม สามารถตรวจสอบข้อมูลและยืนยันหมุดบริการได้ (สิทธิ์เพิ่มพันธุ์ข้าวเข้าระบบสงวนไว้สำหรับแอดมิน)'
                  : 'หน้านี้เป็นศูนย์ตรวจสอบและแดชบอร์ดแอดมิน กรุณาสลับสิทธิ์ด้านบนเป็น "แอดมินระบบ" เพื่อจัดการข้อมูลระดับผู้ดูแลระบบ'}
              </span>
            </div>
          )}

          {/* การ์ดสถิติ 4 ช่องสำหรับแอดมิน */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="text-xs font-bold text-emerald-900">แปลงนาในระบบทั้งหมด</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-emerald-950">
                {dashboardMetrics.totalPlots} แปลง
              </div>
              <div className="mt-0.5 text-xs text-emerald-800">
                พื้นที่รวม {dashboardMetrics.areaText}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="text-xs font-bold text-amber-900">รีพอตจากบันทึก / กระทู้ / หมุด</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-amber-950">
                {dashboardMetrics.contentReportsCount} รายการ
              </div>
              <div className="mt-0.5 text-xs text-amber-800">
                รวมคำร้องปัญหาทั้งหมด {dashboardMetrics.totalIssues} รายการ
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="text-xs font-bold text-rose-900">หมุดบริการรอตรวจสอบ</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-rose-950">
                {dashboardMetrics.pendingPins} หมุด
              </div>
              <div className="mt-0.5 text-xs text-rose-800">
                จากหมุดทั้งหมด {dashboardMetrics.totalPins} หมุด
              </div>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
              <div className="text-xs font-bold text-blue-900">พันธุ์ข้าวรอแอดมินเพิ่มเข้าระบบ</div>
              <div className="mt-1 font-heading text-2xl font-extrabold text-blue-950">
                {dashboardMetrics.readyVarieties} สายพันธุ์
              </div>
              <div className="mt-0.5 text-xs text-blue-800">
                ผ่านอนุมัติคู่จากประธานและรองประธานแล้ว
              </div>
            </div>
          </div>

          {/* แท็บสลับหมวดตรวจสอบ */}
          <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('PLOTS_AUDIT')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 transition ${
                activeTab === 'PLOTS_AUDIT'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>ตรวจสอบแปลงนา (เพิ่ม/แก้ไข)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('REPORTS_AUDIT')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 transition ${
                activeTab === 'REPORTS_AUDIT'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
              <span>ตรวจสอบรีพอตบันทึก / กระทู้ / หมุด</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PINS_AUDIT')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 transition ${
                activeTab === 'PINS_AUDIT'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <MapPin className="h-4 w-4" />
              <span>ตรวจสอบหมุดบริการหมู่บ้าน</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('VARIETY_SYSTEM')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 transition ${
                activeTab === 'VARIETY_SYSTEM'
                  ? 'bg-emerald-900 text-white'
                  : 'border border-stone-300 bg-stone-50 text-stone-800 hover:bg-stone-100'
              }`}
            >
              <Sprout className="h-4 w-4" />
              <span>คิวพันธุ์ข้าวสำหรับแอดมิน</span>
            </button>
          </div>
        </section>

        {/* แท็บ 1: ตรวจสอบแปลงนา (เพิ่มแปลง / แก้ไขขนาด / ระดับสิทธิ์) */}
        {activeTab === 'PLOTS_AUDIT' && (
          <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  รายการตรวจสอบการเพิ่มและแก้ไขแปลงนาทั้งหมด
                </h2>
                <p className="text-xs text-stone-600">
                  แสดงเจ้าของแปลง พันธุ์ข้าว ขนาดพื้นที่ตามโฉนด/พิกัด จำนวนหมุดมุมแปลง และสถานะสิทธิ์การแชร์ 3 ระดับ
                </p>
              </div>
              <Link
                href="/"
                className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
              >
                ไปหน้าแผนที่เพื่อแก้ไขแปลงนา
              </Link>
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-stone-100 text-stone-700 font-bold">
                  <tr>
                    <th className="px-3.5 py-3">ชื่อแปลงนา</th>
                    <th className="px-3.5 py-3">เจ้าของแปลง</th>
                    <th className="px-3.5 py-3">พันธุ์ข้าว</th>
                    <th className="px-3.5 py-3">ขนาดพื้นที่ (ไร่-งาน-วา)</th>
                    <th className="px-3.5 py-3">จำนวนหมุด / ล็อกกรอบ</th>
                    <th className="px-3.5 py-3">สิทธิ์การแชร์</th>
                    <th className="px-3.5 py-3 text-right">ตรวจสอบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 bg-white">
                  {plots.map((plot) => {
                    const visMode = normalizeVisibilityMode(
                      plot.visibilityMode ?? plot.historyVisibility
                    );
                    const visLabel = HISTORY_VISIBILITY_META[visMode].shortLabel;
                    const varietyLabel =
                      varietyNameMap[plot.riceVariety.toUpperCase()] ?? plot.riceVariety;
                    return (
                      <tr key={plot.id} className="hover:bg-stone-50">
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-2 font-bold text-stone-950">
                            <span
                              className="inline-block h-3 w-3 rounded-full shrink-0"
                              style={{ backgroundColor: plot.color }}
                            />
                            <span>{plot.name}</span>
                          </div>
                          {plot.manualSizeNote && (
                            <div className="mt-0.5 text-[11px] text-stone-500">
                              หมายเหตุ: {plot.manualSizeNote}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-3 font-semibold text-stone-800">
                          <div>{plot.ownerName}</div>
                          <div className="text-[11px] text-stone-500">{plot.memberId}</div>
                        </td>
                        <td className="px-3.5 py-3 font-semibold text-emerald-900">
                          {varietyLabel}
                        </td>
                        <td className="px-3.5 py-3 font-bold text-stone-900">
                          {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.
                        </td>
                        <td className="px-3.5 py-3">
                          <div>{plot.points.length} จุด</div>
                          <div className="text-[11px] text-stone-500">
                            {plot.lockFrameOnManualSize ? 'ล็อกกรอบหมุด' : 'คำนวณตามหมุด'}
                          </div>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="flex flex-col gap-1 items-start">
                            <span className="rounded-md border border-stone-300 bg-stone-50 px-2 py-0.5 font-bold text-stone-800">
                              {visLabel} ({visMode})
                            </span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                                plot.approvalStatus === 'PENDING'
                                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                                  : plot.approvalStatus === 'REJECTED'
                                  ? 'border-rose-300 bg-rose-50 text-rose-800'
                                  : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                              }`}
                            >
                              {plot.approvalStatus === 'PENDING'
                                ? 'รอตรวจสอบอนุมัติ'
                                : plot.approvalStatus === 'REJECTED'
                                ? 'ไม่ผ่านการอนุมัติ'
                                : 'อนุมัติแล้ว'}
                            </span>
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {plot.approvalStatus === 'PENDING' && canApprovePins && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleApprovePlot(plot.id, 'APPROVED')}
                                  className="rounded-lg bg-emerald-700 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-800"
                                >
                                  อนุมัติ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApprovePlot(plot.id, 'REJECTED')}
                                  className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  ไม่อนุมัติ
                                </button>
                              </>
                            )}
                            <Link
                              href="/"
                              onClick={() => handleSelectPlot(plot)}
                              className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 font-bold text-emerald-900 hover:bg-emerald-100"
                            >
                              ดูบนแผนที่
                            </Link>
                            <Link
                              href="/checklists"
                              onClick={() => handleSelectPlot(plot)}
                              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 font-bold text-stone-800 hover:bg-stone-100"
                            >
                              ดูบันทึก
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* แท็บ 2: ตรวจสอบรีพอตในบันทึก ในกระทู้ และหมุดบริการ */}
        {activeTab === 'REPORTS_AUDIT' && (
          <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  ศูนย์ตรวจสอบรายการรีพอตจากบันทึกการทำนา กระทู้ชุมชน และหมุดบริการ
                </h2>
                <p className="text-xs text-stone-600">
                  กรองแยกตามแหล่งที่มาของรายงานและอัปเดตสถานะการแก้ไขได้ทันที
                </p>
              </div>
              <Link
                href="/reports"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>เปิดหน้าจัดการปัญหาเต็มรูปแบบ</span>
              </Link>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-bold">
              {(
                [
                  ['ALL', 'ทั้งหมด'],
                  ['LOG', 'รีพอตบันทึกการทำนา'],
                  ['POST', 'รีพอตกระทู้ชุมชน'],
                  ['PIN', 'รีพอตหมุดบริการ'],
                  ['ISSUE', 'ปัญหาแปลงนา / ขอต้นกล้า'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setReportCategory(key)}
                  className={`rounded-lg px-3.5 py-2 transition ${
                    reportCategory === key
                      ? 'bg-emerald-900 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {filteredReports.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-600">
                  ไม่พบรายการรีพอตในหมวดที่เลือก
                </div>
              ) : (
                filteredReports.map(({ item, sourceLabel }) => {
                  const stage = normalizeIssueWorkflowStage(item);
                  const canClose = canUpdateIssueStatus(activeActor, item);
                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-stone-900 px-2.5 py-1 font-bold text-white">
                            {sourceLabel}
                          </span>
                          <span className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-950">
                            {item.status} ({stage})
                          </span>
                          <span className="text-stone-600 font-semibold">
                            ผู้แจ้ง: {item.ownerName}
                          </span>
                        </div>
                        <span className="font-mono text-stone-500">{item.date}</span>
                      </div>
                      <h3 className="font-heading text-sm font-bold text-stone-950">
                        {item.issueType}
                      </h3>
                      <p className="text-stone-800 leading-relaxed">{item.detail}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-stone-600">
                          <strong>แนวทาง:</strong> {item.solution}
                        </span>
                        {canClose && item.status !== 'แก้ไขแล้ว' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateIssueStatus(
                                item.id,
                                'แก้ไขแล้ว',
                                'ตรวจสอบโดยแอดมิน/ผู้บริหารและดำเนินการเรียบร้อยแล้ว'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>ปิดรายการรีพอต</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* แท็บ 3: ตรวจสอบหมุดบริการหมู่บ้าน */}
        {activeTab === 'PINS_AUDIT' && (
          <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="border-b border-stone-100 pb-3">
              <h2 className="font-heading text-lg font-bold text-stone-950">
                ตรวจสอบหมุดบริการหมู่บ้าน (ยืนยัน / ไม่ผ่าน / ลบหมุด)
              </h2>
              <p className="text-xs text-stone-600">
                แสดงข้อมูลผู้ปักหมุดและผู้ให้บริการครบถ้วน สมาชิกกลุ่ม ประธาน รองประธาน และแอดมินสามารถยืนยันหรือลบหมุดได้
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {servicePins.map((pin) => (
                <article
                  key={pin.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900">{pin.categoryLabel}</span>
                    <span
                      className={`rounded-md border px-2 py-0.5 font-bold ${
                        pin.approvalStatus === 'APPROVED'
                          ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
                          : pin.approvalStatus === 'PENDING'
                          ? 'border-amber-300 bg-amber-100 text-amber-900'
                          : 'border-rose-300 bg-rose-100 text-rose-900'
                      }`}
                    >
                      {PIN_APPROVAL_STATUS_LABEL[pin.approvalStatus]}
                    </span>
                  </div>
                  <h3 className="font-heading text-sm font-bold text-stone-950">{pin.name}</h3>
                  <div className="text-stone-700 space-y-0.5">
                    <div>
                      <strong>ผู้ให้บริการ:</strong> {pin.ownerName} • โทร {pin.phone}
                    </div>
                    <div>
                      <strong>ผู้ปักหมุด:</strong> {pin.createdBy || pin.ownerName} • พิกัด{' '}
                      {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {pin.approvalStatus === 'PENDING' && canApprovePins && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleApproveServicePin(pin.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>ยืนยันหมุด</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleApproveServicePin(pin.id, 'REJECTED')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>ไม่ผ่าน</span>
                        </button>
                      </>
                    )}
                    {canDeleteServicePin(activeActor, pin) && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteServicePin(pin.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>ลบหมุดนี้</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* แท็บ 4: คิวพันธุ์ข้าวสำหรับแอดมิน */}
        {activeTab === 'VARIETY_SYSTEM' && (
          <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  คิวเพิ่มพันธุ์ข้าวเข้าระบบ (ต้องผ่านอนุมัติคู่จากประธานและรองประธานก่อน)
                </h2>
                <p className="text-xs text-stone-600">
                  เมื่อประธานและรองประธานอนุมัติครบทั้ง 2 ท่าน แอดมินสามารถกดเพิ่มพันธุ์ข้าวเข้าสู่ระบบได้ทันที
                </p>
              </div>
              <Link
                href="/varieties"
                className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
              >
                เปิดหน้าพันธุ์ข้าวทั้งหมด
              </Link>
            </div>

            <div className="space-y-3">
              {riceVarietyRequests.map((req) => {
                const canPub = canPublishRiceVariety(activeActor, req);
                return (
                  <div
                    key={req.id}
                    className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-emerald-900 px-2 py-0.5 font-bold text-white">
                          {req.code}
                        </span>
                        <strong className="text-sm text-stone-950">{req.nameTh}</strong>
                      </div>
                      <div className="text-stone-700">
                        ประธาน: {req.presidentApproved ? 'อนุมัติแล้ว' : 'รออนุมัติ'} • รองประธาน:{' '}
                        {req.vicePresidentApproved ? 'อนุมัติแล้ว' : 'รออนุมัติ'} • สถานะ: {req.status}
                      </div>
                    </div>

                    {isAdmin && req.status !== 'PUBLISHED' && req.status !== 'REJECTED' && (
                      <button
                        type="button"
                        disabled={!canPub}
                        onClick={() => void handlePublishRiceVariety(req.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-4 py-2 font-bold text-white hover:bg-blue-900 disabled:opacity-40"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>เพิ่มพันธุ์ข้าวเข้าระบบ</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
