"use client";

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Forward,
  MapPin,
  Wrench,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { useThungLom } from '../../context/ThungLomContext';
import { IssueTargetAudience } from '../../types/thunglom';

function makeIssueSampleSvg(bg1: string, bg2: string, title: string, subtitle: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
    <defs><linearGradient id="ig" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="640" height="360" fill="url(#ig)"/>
    <text x="36" y="155" fill="#ffffff" font-family="sans-serif" font-size="30" font-weight="800">${title}</text>
    <text x="36" y="205" fill="rgba(255,255,255,0.92)" font-family="sans-serif" font-size="20">${subtitle}</text>
    <text x="36" y="325" fill="rgba(255,255,255,0.8)" font-family="sans-serif" font-size="14">หลักฐานภาพถ่ายจากแปลงนา • บ้านทุ่งล้อม ม.9</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const ISSUE_SAMPLE_PHOTOS = {
  DISEASE: makeIssueSampleSvg('#991b1b', '#dc2626', 'ภาพอาการโรคพืช / แมลงศัตรูข้าว', 'พบใบจุดสีน้ำตาลและเพลี้ยกระโดดบริเวณขอบแปลง'),
  SEEDLING: makeIssueSampleSvg('#065f46', '#10b981', 'ภาพแปลงขอรับต้นกล้าสนับสนุน', 'พื้นที่นาเตรียมพร้อมรอรับต้นกล้าพันธุ์ดี ม.9'),
};

type StatusFilter = 'ALL' | 'PENDING' | 'REVIEWING' | 'RESOLVED' | 'ESCALATED';

export default function IssueReportsPage() {
  const {
    activeActor,
    plots,
    selectedPlot,
    issueReports,
    handleSubmitIssueReport,
    handleUpdateIssueStatus,
    handleEscalateIssueToPresident,
  } = useThungLom();

  const [issueAudience, setIssueAudience] = useState<IssueTargetAudience>('GROUP_ORG');
  const [issuePlotId, setIssuePlotId] = useState<string>(selectedPlot.id);
  const [issueType, setIssueType] = useState<string>('โรคใบไหม้ / โรคใบจุดสีน้ำตาล');
  const [issueSeverity, setIssueSeverity] = useState<string>('ปานกลาง (ต้องรีบดูแล)');
  const [issueDetail, setIssueDetail] = useState<string>('');
  const [issueSolution, setIssueSolution] = useState<string>('');
  const [issuePhotoUrl, setIssuePhotoUrl] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [audienceFilter, setAudienceFilter] = useState<'ALL' | IssueTargetAudience>('ALL');

  useEffect(() => {
    if (selectedPlot?.id) {
      setIssuePlotId(selectedPlot.id);
    }
  }, [selectedPlot?.id]);

  const isOrgMember = activeActor.role === 'MEMBER';
  const isExecutive = ['PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(activeActor.role);
  const canTriage = isOrgMember || isExecutive;

  const selectedSourcePlot = useMemo(
    () => plots.find((p) => p.id === issuePlotId) ?? selectedPlot,
    [plots, issuePlotId, selectedPlot]
  );

  const summary = useMemo(() => {
    return {
      pending: issueReports.filter((i) => i.status === 'รอดำเนินการ').length,
      reviewing: issueReports.filter(
        (i) => i.status === 'กำลังตรวจสอบ' || i.status === 'กำลังติดตาม'
      ).length,
      resolved: issueReports.filter((i) => i.status === 'แก้ไขแล้ว').length,
      escalated: issueReports.filter((i) => Boolean(i.escalatedToPresident)).length,
    };
  }, [issueReports]);

  const filteredIssues = useMemo(() => {
    return issueReports.filter((item) => {
      if (audienceFilter !== 'ALL' && item.targetAudience !== audienceFilter) return false;
      if (statusFilter === 'PENDING' && item.status !== 'รอดำเนินการ') return false;
      if (
        statusFilter === 'REVIEWING' &&
        item.status !== 'กำลังตรวจสอบ' &&
        item.status !== 'กำลังติดตาม'
      )
        return false;
      if (statusFilter === 'RESOLVED' && item.status !== 'แก้ไขแล้ว') return false;
      if (statusFilter === 'ESCALATED' && !item.escalatedToPresident) return false;
      return true;
    });
  }, [issueReports, audienceFilter, statusFilter]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setIssuePhotoUrl(reader.result);
        setFormError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const onSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!issueDetail.trim()) {
      setFormError('กรุณากรอกรายละเอียดปัญหาหรือสิ่งที่ต้องการขอรับความช่วยเหลือ');
      return;
    }
    const isSeedlingRequest =
      issueType.includes('ขอรับต้นกล้า') || issueType.includes('เมล็ดพันธุ์สนับสนุน');
    if ((activeActor.role === 'FARMER' || isSeedlingRequest) && !issuePhotoUrl) {
      setFormError(
        'กรุณาแนบรูปภาพหลักฐานจากแปลงนา (หรือกดปุ่มใช้ภาพตัวอย่างด้านบน) ก่อนส่งคำร้องแจ้งปัญหา/ขอรับต้นกล้า'
      );
      return;
    }
    const ok = await handleSubmitIssueReport({
      plotId: issuePlotId,
      targetAudience: issueAudience,
      issueType,
      severity: issueSeverity,
      detail: issueDetail,
      solution: issueSolution,
      photoUrl: issuePhotoUrl || undefined,
    });
    if (ok) {
      setIssueDetail('');
      setIssueSolution('');
      setIssuePhotoUrl('');
      setFormError('');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* หัวข้อหน้าและสรุปสถานะ 3 สีแบบตัวหนังสือใหญ่ อ่านง่าย */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800 block">
              ศูนย์รับแจ้งปัญหาแปลงนาและคัดกรองคำร้อง 2 ระดับ
            </span>
            <h1 className="mt-1 font-heading text-xl sm:text-2xl font-bold text-stone-950">
              แจ้งปัญหาโรคพืช ขอรับต้นกล้า และติดตามสถานะการแก้ไข
            </h1>
            <p className="mt-1 text-sm text-stone-700">
              เกษตรกรแจ้งปัญหาพร้อมแนบรูปภาพและพิกัดแปลงนา • สมาชิกองค์กรคัดกรองเบื้องต้นและส่งต่อเคสสำคัญให้ประธานอนุมัติ
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'PENDING' ? 'ALL' : 'PENDING')}
              className={`rounded-xl border p-4 text-left transition ${
                statusFilter === 'PENDING'
                  ? 'border-rose-500 bg-rose-50 ring-2 ring-rose-300'
                  : 'border-rose-200 bg-rose-50/60 hover:bg-rose-50'
              }`}
            >
              <div className="text-sm font-bold text-rose-800">รอดำเนินการ</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-rose-900">
                {summary.pending}
              </div>
              <div className="mt-0.5 text-xs text-rose-700">ป้ายสีแดง • รอรับเรื่อง</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'REVIEWING' ? 'ALL' : 'REVIEWING')}
              className={`rounded-xl border p-4 text-left transition ${
                statusFilter === 'REVIEWING'
                  ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-300'
                  : 'border-amber-200 bg-amber-50/60 hover:bg-amber-50'
              }`}
            >
              <div className="text-sm font-bold text-amber-900">กำลังตรวจสอบ</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-amber-950">
                {summary.reviewing}
              </div>
              <div className="mt-0.5 text-xs text-amber-800">ป้ายสีเหลือง • กำลังดูแล</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'RESOLVED' ? 'ALL' : 'RESOLVED')}
              className={`rounded-xl border p-4 text-left transition ${
                statusFilter === 'RESOLVED'
                  ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-300'
                  : 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50'
              }`}
            >
              <div className="text-sm font-bold text-emerald-900">แก้ไขแล้ว</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-emerald-950">
                {summary.resolved}
              </div>
              <div className="mt-0.5 text-xs text-emerald-800">ป้ายสีเขียว • ปิดเคสแล้ว</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'ESCALATED' ? 'ALL' : 'ESCALATED')}
              className={`rounded-xl border p-4 text-left transition ${
                statusFilter === 'ESCALATED'
                  ? 'border-purple-600 bg-purple-50 ring-2 ring-purple-300'
                  : 'border-purple-200 bg-purple-50/60 hover:bg-purple-50'
              }`}
            >
              <div className="text-sm font-bold text-purple-900">ส่งต่อให้ประธาน</div>
              <div className="mt-1 font-heading text-3xl font-extrabold text-purple-950">
                {summary.escalated}
              </div>
              <div className="mt-0.5 text-xs text-purple-800">เคสขอต้นกล้า / แปลงใหญ่</div>
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* ฝั่งซ้าย 5 คอลัมน์: ฟอร์มแจ้งปัญหาแบบอ่านง่าย กดง่าย */}
          <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs lg:col-span-5 space-y-4">
            <div className="border-b border-stone-100 pb-3">
              <h2 className="font-heading text-lg font-bold text-stone-950">
                ส่งเรื่องแจ้งปัญหาหรือขอรับต้นกล้า
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                เลือกแปลงนา แนบรูปภาพ และระบุรายละเอียดให้ชัดเจน
              </p>
            </div>

            <form onSubmit={onSubmitIssue} className="space-y-4 text-sm">
              {/* ช่องทางปลายทาง 2 ปุ่มใหญ่ */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setIssueAudience('GROUP_ORG');
                    setIssueType('โรคใบไหม้ / โรคใบจุดสีน้ำตาล');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border-2 p-3 text-sm font-bold transition ${
                    issueAudience === 'GROUP_ORG'
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4 text-emerald-800" />
                  <span>แจ้งกลุ่ม / ขอต้นกล้า</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIssueAudience('SYSTEM_ADMIN');
                    setIssueType('แจ้งปัญหาระบบ / พิกัดแผนที่คลาดเคลื่อน');
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl border-2 p-3 text-sm font-bold transition ${
                    issueAudience === 'SYSTEM_ADMIN'
                      ? 'border-blue-700 bg-blue-50 text-blue-950'
                      : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Wrench className="h-4 w-4 text-blue-800" />
                  <span>แจ้งแอดมินระบบ</span>
                </button>
              </div>

              {/* เลือกแปลงนาต้นทางพร้อมพิกัด */}
              <div>
                <label className="block font-bold text-stone-800 mb-1.5">
                  1. เลือกแปลงนาต้นทาง (แนบพิกัดอัตโนมัติ):
                </label>
                <select
                  value={issuePlotId}
                  onChange={(e) => setIssuePlotId(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900"
                >
                  {plots.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.rai} ไร่ {p.ngan} งาน
                    </option>
                  ))}
                </select>
                {selectedSourcePlot?.points?.[0] && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>
                      พิกัดแปลง: {selectedSourcePlot.points[0][0].toFixed(5)},{' '}
                      {selectedSourcePlot.points[0][1].toFixed(5)}
                    </span>
                  </div>
                )}
              </div>

              {/* ประเภทเรื่อง & ระดับความสำคัญ */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-stone-800 mb-1.5">2. ประเภทเรื่อง:</label>
                  <select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-semibold text-stone-900"
                  >
                    <option value="โรคใบไหม้ / โรคใบจุดสีน้ำตาล">โรคใบไหม้ / โรคใบจุดสีน้ำตาล</option>
                    <option value="ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน">ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน</option>
                    <option value="เพลี้ยไฟ / เพลี้ยกระโดดสีน้ำตาล">เพลี้ยไฟ / เพลี้ยกระโดดสีน้ำตาล</option>
                    <option value="ฝนแล้ง / ขาดแคลนน้ำในแปลง">ฝนแล้ง / ขาดแคลนน้ำในแปลง</option>
                    <option value="หอยเชอรี่กัดกินต้นกล้า">หอยเชอรี่กัดกินต้นกล้า</option>
                    <option value="แจ้งปัญหาระบบ / พิกัดแผนที่คลาดเคลื่อน">แจ้งปัญหาระบบ / พิกัดแผนที่</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-stone-800 mb-1.5">ระดับความเร่งด่วน:</label>
                  <select
                    value={issueSeverity}
                    onChange={(e) => setIssueSeverity(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-semibold text-stone-900"
                  >
                    <option value="ต่ำ (เฝ้าระวังทั่วไป)">ต่ำ (เฝ้าระวังทั่วไป)</option>
                    <option value="ปานกลาง (ต้องรีบดูแล)">ปานกลาง (ต้องรีบดูแล)</option>
                    <option value="สูง (เร่งด่วน / ระบาดหนัก)">สูง (เร่งด่วน / ระบาดหนัก)</option>
                  </select>
                </div>
              </div>

              {/* แนบรูปภาพหลักฐาน (บังคับสำหรับเกษตรกร/ขอต้นกล้า) */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-2.5">
                <div className="font-bold text-stone-900">
                  3. แนบรูปภาพหลักฐาน (บังคับสำหรับเกษตรกร / ขอรับต้นกล้า):
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900">
                    <Camera className="h-4 w-4" />
                    <span>ถ่ายรูป / เลือกรูปจากเครื่อง</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIssuePhotoUrl(ISSUE_SAMPLE_PHOTOS.DISEASE);
                      setFormError('');
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    ใช้ภาพโรคพืชตัวอย่าง
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIssuePhotoUrl(ISSUE_SAMPLE_PHOTOS.SEEDLING);
                      setFormError('');
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
                  >
                    ใช้ภาพขอต้นกล้าตัวอย่าง
                  </button>
                </div>
                {issuePhotoUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={issuePhotoUrl}
                      alt="ภาพหลักฐาน"
                      className="h-16 w-24 rounded-lg border border-stone-300 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setIssuePhotoUrl('')}
                      className="text-xs font-bold text-rose-700 hover:underline"
                    >
                      ลบรูปภาพนี้
                    </button>
                  </div>
                )}
              </div>

              {/* รายละเอียด */}
              <div>
                <label className="block font-bold text-stone-800 mb-1.5">
                  4. รายละเอียดปัญหาหรือสิ่งที่ต้องการขอรับความช่วยเหลือ:
                </label>
                <textarea
                  rows={3}
                  required
                  value={issueDetail}
                  onChange={(e) => setIssueDetail(e.target.value)}
                  placeholder="ระบุอาการที่พบในแปลง หรือจำนวนต้นกล้าที่ต้องการขอรับการสนับสนุน..."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-800 mb-1.5">
                  แนวทางเบื้องต้น (ถ้ามี):
                </label>
                <input
                  type="text"
                  value={issueSolution}
                  onChange={(e) => setIssueSolution(e.target.value)}
                  placeholder="เช่น ระบายน้ำออกแล้ว หรือต้องการให้เจ้าหน้าที่เข้ามาตรวจแปลง"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900"
                />
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-bold text-rose-800">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className={`w-full rounded-xl py-3 text-base font-bold text-white shadow-xs transition ${
                  issueAudience === 'GROUP_ORG'
                    ? 'bg-emerald-800 hover:bg-emerald-900'
                    : 'bg-blue-800 hover:bg-blue-900'
                }`}
              >
                {issueAudience === 'GROUP_ORG'
                  ? 'ส่งรายงานแจ้งปัญหาถึงกลุ่ม'
                  : 'ส่งแจ้งปัญหาถึงแอดมินระบบ'}
              </button>
            </form>
          </section>

          {/* ฝั่งขวา 7 คอลัมน์: รายการติดตามและคัดกรองปัญหา 2 ระดับ */}
          <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-stone-950">
                  รายการติดตามและคัดกรองปัญหา
                </h2>
                <p className="text-sm text-stone-600">
                  กดตัวกรองด้านบนหรือปุ่มด้านล่างเพื่อดูเฉพาะสถานะที่ต้องการ
                </p>
              </div>
              <select
                aria-label="กรองตามช่องทาง"
                value={audienceFilter}
                onChange={(e) =>
                  setAudienceFilter(e.target.value as 'ALL' | IssueTargetAudience)
                }
                className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-900"
              >
                <option value="ALL">ทุกช่องทาง</option>
                <option value="GROUP_ORG">เฉพาะแจ้งกลุ่ม / ขอต้นกล้า</option>
                <option value="SYSTEM_ADMIN">เฉพาะแจ้งแอดมินระบบ</option>
              </select>
            </div>

            {/* แถบกรองสถานะแบบปุ่มใหญ่ */}
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              {(
                [
                  ['ALL', 'ทั้งหมด'],
                  ['PENDING', 'รอดำเนินการ'],
                  ['REVIEWING', 'กำลังตรวจสอบ'],
                  ['RESOLVED', 'แก้ไขแล้ว'],
                  ['ESCALATED', 'ส่งต่อให้ประธาน'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-lg px-3.5 py-2 transition ${
                    statusFilter === key
                      ? 'bg-emerald-900 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-3.5">
              {filteredIssues.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-600">
                  ไม่พบรายการแจ้งปัญหาในหมวดที่เลือก
                </div>
              ) : (
                filteredIssues.map((item) => {
                  const isPending = item.status === 'รอดำเนินการ';
                  const isResolved = item.status === 'แก้ไขแล้ว';
                  const badgeClass = isPending
                    ? 'bg-rose-100 text-rose-900 border-rose-300'
                    : isResolved
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-amber-100 text-amber-950 border-amber-300';
                  const statusLabel =
                    item.status === 'กำลังติดตาม' ? 'กำลังตรวจสอบ' : item.status;

                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-stone-200 bg-stone-50/60 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${badgeClass}`}
                          >
                            {statusLabel}
                          </span>
                          <span
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                              item.targetAudience === 'SYSTEM_ADMIN'
                                ? 'bg-blue-100 text-blue-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            {item.targetAudience === 'SYSTEM_ADMIN'
                              ? 'ถึงแอดมินระบบ'
                              : 'ถึงกลุ่มเมล็ดพันธุ์'}
                          </span>
                          {item.escalatedToPresident && (
                            <span className="rounded-lg border border-purple-300 bg-purple-100 px-2.5 py-1 text-xs font-bold text-purple-900">
                              ส่งต่อให้ประธานแล้ว
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-xs text-stone-500">{item.date}</span>
                      </div>

                      <h3 className="font-heading text-base font-bold text-stone-950">
                        {item.issueType}
                      </h3>
                      <div className="text-xs font-semibold text-emerald-900">
                        แปลงต้นทาง: {item.plotName} • {item.plotRaiInfo}
                        {item.plotCoords ? ` • พิกัด ${item.plotCoords}` : ''}
                      </div>
                      <p className="text-sm leading-relaxed text-stone-800">{item.detail}</p>

                      {item.photoUrl && (
                        <img
                          src={item.photoUrl}
                          alt="ภาพหลักฐานปัญหา"
                          className="h-32 w-48 rounded-lg border border-stone-300 object-cover"
                        />
                      )}

                      <div className="rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-700">
                        <strong>แนวทางดำเนินการ:</strong> {item.solution}
                      </div>

                      {canTriage && !isResolved && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {isPending && (
                            <button
                              type="button"
                              onClick={() => handleUpdateIssueStatus(item.id, 'กำลังตรวจสอบ')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
                            >
                              <Clock className="h-3.5 w-3.5" />
                              <span>รับเรื่อง / กำลังตรวจสอบ</span>
                            </button>
                          )}
                          {isOrgMember && !item.escalatedToPresident && (
                            <button
                              type="button"
                              onClick={() => handleEscalateIssueToPresident(item.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-purple-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-purple-800"
                            >
                              <Forward className="h-3.5 w-3.5" />
                              <span>ส่งต่อให้ประธาน</span>
                            </button>
                          )}
                          {(isExecutive || (isOrgMember && !item.escalatedToPresident)) && (
                            <button
                              type="button"
                              onClick={() => handleUpdateIssueStatus(item.id, 'แก้ไขแล้ว')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>ทำเครื่องหมายว่าแก้ไขแล้ว</span>
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
