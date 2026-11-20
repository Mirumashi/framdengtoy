"use client";

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Layers,
  Lock,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { useThungLom } from '../../context/ThungLomContext';
import {
  HistoryVisibilityMode,
  IssueTargetAudience,
  canViewActivityLog,
} from '../../types/thunglom';

export default function ChecklistsAndIssuesPage() {
  const {
    activeActor,
    plots,
    selectedPlot,
    hasEditPermission,
    handleSelectPlot,
    activityLogs,
    issueReports,
    handleChangePlotVisibility,
    handleToggleSingleLogVisibility,
    handleAddActivityLog,
    handleSubmitIssueReport,
  } = useThungLom();

  // ฟอร์มเพิ่มบันทึกกิจกรรมการทำนา
  const [newLogStage, setNewLogStage] = useState<string>('ระยะแตกกอ');
  const [newLogTitle, setNewLogTitle] = useState<string>('');
  const [newLogNote, setNewLogNote] = useState<string>('');
  const [newLogIsPublic, setNewLogIsPublic] = useState<boolean>(true);

  // ฟอร์มแจ้งปัญหา 2 ช่องทาง
  const [issueAudience, setIssueAudience] = useState<IssueTargetAudience>('GROUP_ORG');
  const [issuePlotId, setIssuePlotId] = useState<string>(selectedPlot.id);
  const [issueType, setIssueType] = useState<string>('โรคและแมลงศัตรูข้าว');
  const [issueSeverity, setIssueSeverity] = useState<string>('ปานกลาง (เฝ้าระวังระดับกลุ่ม)');
  const [issueDetail, setIssueDetail] = useState<string>('');
  const [issueSolution, setIssueSolution] = useState<string>('');
  const [issueFilterAudience, setIssueFilterAudience] = useState<'ALL' | IssueTargetAudience>('ALL');

  const visibleLogsForSelectedPlot = useMemo(() => {
    return activityLogs
      .filter((log) => log.plotId === selectedPlot.id)
      .filter((log) => canViewActivityLog(activeActor, selectedPlot, log));
  }, [activityLogs, selectedPlot, activeActor]);

  const totalLogsCountForSelectedPlot = useMemo(
    () => activityLogs.filter((log) => log.plotId === selectedPlot.id).length,
    [activityLogs, selectedPlot.id]
  );

  const filteredIssues = useMemo(() => {
    if (issueFilterAudience === 'ALL') return issueReports;
    return issueReports.filter((item) => item.targetAudience === issueFilterAudience);
  }, [issueReports, issueFilterAudience]);

  const onSubmitLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogTitle.trim()) return;
    handleAddActivityLog({
      stage: newLogStage,
      title: newLogTitle,
      note: newLogNote,
      isPublic: newLogIsPublic,
    });
    setNewLogTitle('');
    setNewLogNote('');
  };

  const onSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueDetail.trim()) return;
    await handleSubmitIssueReport({
      plotId: issuePlotId,
      targetAudience: issueAudience,
      issueType,
      severity: issueSeverity,
      detail: issueDetail,
      solution: issueSolution,
    });
    setIssueDetail('');
    setIssueSolution('');
  };

  return (
    <AppShell>
      {/* แถบเลือกแปลงนาที่ต้องการบันทึกหรือตรวจสอบประวัติ */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d4d6ce] bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#3d473f]">
          <Layers className="h-4 w-4 text-[#1b5e20]" />
          <span>เลือกแปลงนาที่ต้องการตรวจสอบและบันทึกกิจกรรมการทำนา:</span>
        </div>
        <select
          aria-label="เลือกแปลงนา"
          value={selectedPlot.id}
          onChange={(e) => {
            const found = plots.find((p) => p.id === e.target.value);
            if (found) {
              handleSelectPlot(found);
              setIssuePlotId(found.id);
            }
          }}
          className="rounded border border-[#b8beb2] bg-[#f8f9f5] px-3 py-1.5 text-xs font-semibold text-[#1c241e] focus:border-[#1b5e20] focus:outline-none"
        >
          {plots.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — เจ้าของ: {p.ownerName} ({p.rai} ไร่ {p.ngan} งาน)
            </option>
          ))}
        </select>
      </div>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* คอลัมน์ซ้าย: บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก (Privacy 3 โหมด) */}
        <div className="rounded-lg border border-[#d4d6ce] bg-white p-6 shadow-sm lg:col-span-7">
          <div className="flex flex-col gap-3 border-b border-[#e6e8e1] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#1c241e]">
                บันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก (เพื่อป้องกันการหลงลืม)
              </h2>
              <p className="text-xs text-[#4a554c]">
                แปลงที่กำลังตรวจสอบ: <strong>{selectedPlot.name}</strong> • แสดงผล{' '}
                {visibleLogsForSelectedPlot.length} จาก {totalLogsCountForSelectedPlot} รายการ
              </p>
            </div>

            <div className="flex flex-col items-start sm:items-end">
              <span className="flex items-center gap-1 text-xs font-semibold text-[#3d473f]">
                <Lock className="h-3.5 w-3.5 text-[#1b5e20]" />
                <span>โหมดการเปิดเผยประวัติแปลงนา:</span>
              </span>
              <select
                aria-label="โหมดการเปิดเผยประวัติแปลงนา"
                disabled={!hasEditPermission}
                value={selectedPlot.historyVisibility ?? 'PUBLIC_ALL'}
                onChange={(e) =>
                  handleChangePlotVisibility(e.target.value as HistoryVisibilityMode)
                }
                className="mt-1 rounded border border-[#b8beb2] bg-[#f8f9f5] px-2.5 py-1 text-xs font-semibold text-[#1c241e] disabled:opacity-50"
              >
                <option value="PUBLIC_ALL">เปิดเผยทุกบันทึกให้สมาชิกดูได้ (PUBLIC_ALL)</option>
                <option value="SELECTIVE">เลือกเปิดเผยเฉพาะบางบันทึก (SELECTIVE)</option>
                <option value="PRIVATE_ALL">ซ่อนบันทึกทั้งหมดเป็นส่วนตัว (PRIVATE_ALL)</option>
              </select>
            </div>
          </div>

          {!hasEditPermission && (
            <div className="mt-4 flex items-center gap-2 rounded border border-[#e5d5b5] bg-[#fdf8ed] px-3 py-2 text-xs text-[#6e511b]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#b45309]" />
              <span>
                ท่านกำลังดูข้อมูลในฐานะสมาชิกท่านอื่น ระบบแสดงเฉพาะรายการบันทึกที่เจ้าของแปลงอนุญาตให้เปิดเผยเท่านั้น
                และไม่อนุญาตให้แก้ไขบันทึกของผู้อื่น
              </span>
            </div>
          )}

          <div className="mt-4 space-y-3">
            {visibleLogsForSelectedPlot.length === 0 ? (
              <div className="rounded border border-dashed border-[#cfd3c9] bg-[#fafaf7] p-6 text-center text-sm text-[#4a554c]">
                ไม่พบรายการบันทึกที่เปิดเผยสำหรับผู้เข้าชม หรือเจ้าของแปลงตั้งค่าซ่อนประวัติการทำนาไว้เป็นส่วนตัว
              </div>
            ) : (
              visibleLogsForSelectedPlot.map((log) => (
                <div
                  key={log.id}
                  className="rounded-md border border-[#dcded6] bg-[#fafaf7] p-4 transition hover:border-[#b8beb2]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#e8efe9] px-2 py-0.5 text-xs font-semibold text-[#1b5e20]">
                          {log.stage}
                        </span>
                        <span className="font-mono text-xs text-[#4a554c]">{log.date}</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                            log.isPublic
                              ? 'bg-[#e6f4ea] text-[#137333]'
                              : 'bg-[#fce8e6] text-[#c5221f]'
                          }`}
                        >
                          {log.isPublic ? (
                            <>
                              <Eye className="h-3 w-3" />
                              <span>เปิดเผยสาธารณะ</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3 w-3" />
                              <span>ซ่อนเฉพาะเจ้าของแปลง</span>
                            </>
                          )}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-[#1c241e]">{log.title}</h3>
                    </div>

                    {hasEditPermission && (
                      <button
                        type="button"
                        onClick={() => handleToggleSingleLogVisibility(log)}
                        className="inline-flex items-center gap-1 rounded border border-[#c5c9be] bg-white px-2.5 py-1 text-xs font-medium text-[#1c241e] hover:bg-[#f1f5f2]"
                      >
                        {log.isPublic ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5 text-[#b91c1c]" />
                            <span>ตั้งเป็นซ่อนรายการนี้</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5 text-[#1b5e20]" />
                            <span>เปิดให้คนอื่นดูได้</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#3d473f]">{log.note}</p>
                  <div className="mt-2 text-[11px] text-[#5f6b61]">
                    ผู้บันทึกข้อมูล: <strong>{log.by}</strong>
                  </div>
                </div>
              ))
            )}
          </div>

          {hasEditPermission && (
            <form
              onSubmit={onSubmitLog}
              className="mt-6 space-y-3 border-t border-[#e6e8e1] pt-5"
            >
              <h3 className="text-sm font-bold text-[#1c241e]">
                เพิ่มบันทึกกิจกรรมการทำนาใหม่ในแปลง &ldquo;{selectedPlot.name}&rdquo;
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3d473f]">
                    ระยะการเจริญเติบโตของข้าว
                  </label>
                  <select
                    value={newLogStage}
                    onChange={(e) => setNewLogStage(e.target.value)}
                    className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="ระยะเตรียมดินและเพาะกล้า">ระยะเตรียมดินและเพาะกล้า</option>
                    <option value="ระยะปักดำ">ระยะปักดำ</option>
                    <option value="ระยะแตกกอ">ระยะแตกกอ</option>
                    <option value="ระยะตั้งท้องและออกรวง">ระยะตั้งท้องและออกรวง</option>
                    <option value="ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์">
                      ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์
                    </option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3d473f]">
                    หัวข้อกิจกรรมการทำนา
                  </label>
                  <input
                    type="text"
                    required
                    value={newLogTitle}
                    onChange={(e) => setNewLogTitle(e.target.value)}
                    placeholder="เช่น ตัดถอนพันธุ์ปนครั้งที่ 2 หรือ ตรวจความชื้นเมล็ดพันธุ์"
                    className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3d473f]">
                  รายละเอียดการปฏิบัติงาน / ต้นทุน / ผลการตรวจแปลง
                </label>
                <textarea
                  rows={2}
                  value={newLogNote}
                  onChange={(e) => setNewLogNote(e.target.value)}
                  placeholder="ระบุรายละเอียดการจัดการแปลงนา..."
                  className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-medium text-[#3d473f]">
                  <input
                    type="checkbox"
                    checked={newLogIsPublic}
                    onChange={(e) => setNewLogIsPublic(e.target.checked)}
                    className="h-4 w-4 accent-[#1b5e20]"
                  />
                  <span>
                    อนุญาตให้สมาชิกอื่นดูบันทึกรายการนี้ได้ (แสดงในใบรับรองประวัติการเพาะปลูกข้าว)
                  </span>
                </label>
                <button
                  type="submit"
                  className="rounded bg-[#1b5e20] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#144718]"
                >
                  บันทึกกิจกรรมการทำนา
                </button>
              </div>
            </form>
          )}
        </div>

        {/* คอลัมน์ขวา: แจ้งปัญหา 2 ช่องทาง (GROUP_ORG vs SYSTEM_ADMIN) */}
        <div className="rounded-lg border border-[#d4d6ce] bg-white p-6 shadow-sm lg:col-span-5">
          <div className="border-b border-[#e6e8e1] pb-3">
            <h2 className="text-lg font-bold text-[#1c241e]">
              ตรวจสอบประวัติและประเภทปัญหาที่เกิดขึ้นในแต่ละแปลงนา
            </h2>
            <p className="mt-1 text-xs text-[#4a554c]">
              แยกช่องทางการแจ้งเรื่องระหว่าง <strong>ปัญหาแปลงนาถึงกลุ่มผู้ผลิตเมล็ดพันธุ์</strong>{' '}
              และ <strong>การแจ้งปัญหาระบบ/ข้อเสนอแนะถึงแอดมิน</strong> พร้อมระบุแปลงนาต้นทางชัดเจน
            </p>
          </div>

          <form onSubmit={onSubmitIssue} className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIssueAudience('GROUP_ORG');
                  setIssueType('โรคและแมลงศัตรูข้าว');
                  setIssueSeverity('ปานกลาง (เฝ้าระวังระดับกลุ่ม)');
                }}
                className={`flex items-center justify-center gap-1.5 rounded border p-2.5 text-xs font-bold transition ${
                  issueAudience === 'GROUP_ORG'
                    ? 'border-[#1b5e20] bg-[#edf5ef] text-[#1b5e20]'
                    : 'border-[#cfd3c9] bg-[#fafaf7] text-[#4a554c]'
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
                <span>1. แจ้งกลุ่ม / องค์กร</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIssueAudience('SYSTEM_ADMIN');
                  setIssueType('ข้อเสนอแนะหรือแจ้งปัญหาระบบสารสนเทศ');
                  setIssueSeverity('ข้อเสนอแนะเพื่อพัฒนา');
                }}
                className={`flex items-center justify-center gap-1.5 rounded border p-2.5 text-xs font-bold transition ${
                  issueAudience === 'SYSTEM_ADMIN'
                    ? 'border-[#1e3a8a] bg-[#eff6ff] text-[#1e3a8a]'
                    : 'border-[#cfd3c9] bg-[#fafaf7] text-[#4a554c]'
                }`}
              >
                <Wrench className="h-4 w-4" />
                <span>2. แจ้งแอดมินระบบ</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3d473f]">
                ระบุแปลงนาต้นทางที่เกี่ยวข้อง
              </label>
              <select
                value={issuePlotId}
                onChange={(e) => setIssuePlotId(e.target.value)}
                className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                {plots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ({p.rai} ไร่ {p.ngan} งาน {p.wah} ตร.ว.)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#3d473f]">ประเภทเรื่อง</label>
                <input
                  type="text"
                  required
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3d473f]">ระดับความสำคัญ</label>
                <input
                  type="text"
                  required
                  value={issueSeverity}
                  onChange={(e) => setIssueSeverity(e.target.value)}
                  className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3d473f]">
                {issueAudience === 'GROUP_ORG'
                  ? 'รายละเอียดสภาพปัญหาในแปลงนาที่ต้องการแจ้งกลุ่ม'
                  : 'รายละเอียดปัญหาการใช้งานระบบหรือข้อเสนอแนะถึงแอดมิน'}
              </label>
              <textarea
                rows={2}
                required
                value={issueDetail}
                onChange={(e) => setIssueDetail(e.target.value)}
                placeholder={
                  issueAudience === 'GROUP_ORG'
                    ? 'ระบุอาการของโรคข้าว แมลงศัตรูพืช หรือพันธุ์ปน พร้อมบริเวณที่พบ...'
                    : 'ระบุปัญหาการใช้งานแผนที่ หมุดแปลงนา หรือข้อเสนอแนะเพื่อพัฒนาระบบ...'
                }
                className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3d473f]">
                แนวทางแก้ไขเบื้องต้น / ข้อเสนอแนะเพิ่มเติม
              </label>
              <input
                type="text"
                value={issueSolution}
                onChange={(e) => setIssueSolution(e.target.value)}
                placeholder="ระบุการดำเนินการเบื้องต้น (ถ้ามี)"
                className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-xs"
              />
            </div>

            <button
              type="submit"
              className={`w-full rounded px-4 py-2 text-xs font-semibold text-white ${
                issueAudience === 'GROUP_ORG'
                  ? 'bg-[#1b5e20] hover:bg-[#144718]'
                  : 'bg-[#1e3a8a] hover:bg-[#172e6e]'
              }`}
            >
              {issueAudience === 'GROUP_ORG'
                ? 'ส่งรายงานปัญหาแปลงนาถึงกลุ่มผู้ผลิตเมล็ดพันธุ์'
                : 'ส่งแจ้งปัญหาระบบ / ข้อเสนอแนะถึงแอดมิน'}
            </button>
          </form>

          <div className="mt-6 border-t border-[#e6e8e1] pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#3d473f]">
                รายการแจ้งปัญหาและข้อเสนอแนะล่าสุด
              </h3>
              <select
                value={issueFilterAudience}
                onChange={(e) =>
                  setIssueFilterAudience(e.target.value as 'ALL' | IssueTargetAudience)
                }
                className="rounded border border-[#c5c9be] bg-[#fafaf7] px-2 py-0.5 text-xs"
              >
                <option value="ALL">ทุกช่องทาง ({issueReports.length})</option>
                <option value="GROUP_ORG">เฉพาะแจ้งกลุ่ม/องค์กร (GROUP_ORG)</option>
                <option value="SYSTEM_ADMIN">เฉพาะแจ้งแอดมินระบบ (SYSTEM_ADMIN)</option>
              </select>
            </div>

            <div className="mt-3 space-y-2.5">
              {filteredIssues.map((item) => (
                <div
                  key={item.id}
                  className="rounded border border-[#dcded6] bg-[#fafaf7] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        item.targetAudience === 'SYSTEM_ADMIN'
                          ? 'bg-[#dbeafe] text-[#1e3a8a]'
                          : 'bg-[#e8efe9] text-[#1b5e20]'
                      }`}
                    >
                      {item.targetLabel}
                    </span>
                    <span className="font-mono text-[11px] text-[#5f6b61]">{item.date}</span>
                  </div>
                  <div className="mt-1.5 font-bold text-[#1c241e]">{item.issueType}</div>
                  <div className="mt-0.5 text-[11px] text-[#3d473f]">
                    แปลงต้นทาง: <strong>{item.plotName}</strong> ({item.plotRaiInfo})
                  </div>
                  <p className="mt-1.5 text-[#3d473f]">{item.detail}</p>
                  <div className="mt-1.5 rounded bg-white px-2 py-1 text-[11px] text-[#4a554c]">
                    การดำเนินการ: {item.solution} • สถานะ: <strong>{item.status}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
