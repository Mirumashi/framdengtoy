"use client";

import { Input, Textarea } from './ui/form-controls';
import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Plus,
  ShieldCheck,
  Sprout,
  XCircle,
} from 'lucide-react';
import { useThungLom } from '../context/ThungLomContext';
import {
  canApproveRiceVarietyRequest,
  canPublishRiceVariety,
  canSubmitRiceVarietyRequest,
} from '../types/thunglom';

export default function RiceVarietyWorkflowPanel() {
  const {
    activeActor,
    riceVarieties,
    riceVarietyRequests,
    handleRequestRiceVariety,
    handleApproveRiceVarietyRequest,
    handlePublishRiceVariety,
  } = useThungLom();

  const [code, setCode] = useState<string>('');
  const [nameTh, setNameTh] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [harvestDays, setHarvestDays] = useState<string>('120');
  const [formError, setFormError] = useState<string>('');

  const canSubmit = canSubmitRiceVarietyRequest(activeActor);
  const canExecutiveApprove = canApproveRiceVarietyRequest(activeActor);
  const isPresident = activeActor.role === 'PRESIDENT';
  const isVicePresident = activeActor.role === 'VICE_PRESIDENT';
  const isAdmin = activeActor.role === 'ADMIN';

  const onSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!code.trim() || !nameTh.trim()) {
      setFormError('กรุณาระบุรหัสสายพันธุ์และชื่อพันธุ์ข้าวภาษาไทยให้ครบถ้วน');
      return;
    }
    const parsedDays = Number.parseInt(harvestDays, 10);
    const ok = await handleRequestRiceVariety({
      code: code.trim().toUpperCase(),
      nameTh: nameTh.trim(),
      description:
        description.trim() ||
        'สายพันธุ์ข้าวเสนอใหม่เพื่อใช้เพาะปลูกและขยายเมล็ดพันธุ์ในกลุ่มบ้านทุ่งล้อม ม.9',
      harvestDays: Number.isNaN(parsedDays) ? 120 : parsedDays,
    });
    if (ok) {
      setCode('');
      setNameTh('');
      setDescription('');
      setHarvestDays('120');
    }
  };

  return (
    <div className="space-y-6">
      {/* ส่วนหัวและคำอธิบายขั้นตอนการอนุมัติคู่ */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 block">
              ระบบบริหารจัดการสายพันธุ์ข้าวและคำขอเพิ่มประเภทข้าวใหม่
            </span>
            <h1 className="mt-1 font-heading text-xl sm:text-2xl font-bold text-stone-950">
              ทะเบียนประเภทข้าวและขั้นตอนการอนุมัติคู่ (ประธานและรองประธาน → แอดมินเพิ่มเข้าระบบ)
            </h1>
            <p className="mt-1 text-sm text-stone-700">
              สมาชิกหรือเกษตรกรสามารถเสนอเพิ่มประเภทข้าวใหม่ได้ โดยต้องผ่านการอนุมัติจากทั้งประธานกลุ่มและรองประธานกลุ่มครบทั้ง 2 ท่าน ก่อนส่งให้แอดมินเพิ่มเข้าสู่ระบบ
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-950 shrink-0">
            สิทธิ์ปัจจุบัน: {activeActor.name} ({activeActor.roleLabel})
          </div>
        </div>

        {/* รายการพันธุ์ข้าวที่เปิดใช้งานอยู่ในระบบปัจจุบัน */}
        <div className="space-y-2.5 pt-2">
          <h2 className="font-heading text-sm font-bold text-stone-900">
            สายพันธุ์ข้าวที่เปิดใช้งานในระบบปัจจุบัน
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {riceVarieties.map((variety) => (
              <div
                key={variety.code}
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-900 px-2.5 py-0.5 text-xs font-bold text-white">
                    <Sprout className="h-3.5 w-3.5" />
                    <span>{variety.code}</span>
                  </span>
                  <span className="text-xs font-semibold text-stone-600">
                    {variety.harvestDays ? `อายุเก็บเกี่ยว ${variety.harvestDays} วัน` : 'พันธุ์มาตรฐาน'}
                  </span>
                </div>
                <div className="font-heading text-base font-bold text-stone-950">
                  {variety.nameTh}
                </div>
                <p className="text-xs leading-relaxed text-stone-700">{variety.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* ฝั่งซ้าย 5 คอลัมน์: แบบฟอร์มส่งคำขอเพิ่มประเภทข้าวใหม่ */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs lg:col-span-5 space-y-4">
          <div className="border-b border-stone-100 pb-3">
            <h2 className="font-heading text-lg font-bold text-stone-950">
              เสนอเพิ่มประเภทข้าวใหม่ให้แอดมินเพิ่มเข้าระบบ
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              เมื่อส่งคำขอแล้ว ระบบจะส่งเรื่องให้ประธานและรองประธานกดยืนยันอนุมัติทั้งสองท่านก่อนแอดมินเผยแพร่
            </p>
          </div>

          <form onSubmit={onSubmitRequest} className="space-y-3.5 text-sm">
            <div>
              <label className="block font-bold text-stone-800 mb-1">
                1. รหัสสายพันธุ์ภาษาอังกฤษ (เช่น RD85, SANPATONG1):
              </label>
              <Input
                type="text"
                required
                disabled={!canSubmit}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="เช่น RD85 หรือ SPT1"
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-bold text-stone-900"
              />
            </div>

            <div>
              <label className="block font-bold text-stone-800 mb-1">
                2. ชื่อพันธุ์ข้าวภาษาไทย:
              </label>
              <Input
                type="text"
                required
                disabled={!canSubmit}
                value={nameTh}
                onChange={(e) => setNameTh(e.target.value)}
                placeholder="เช่น ข้าว กข85 หรือ ข้าวเหนียวสันป่าตอง 1"
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900"
              />
            </div>

            <div>
              <label className="block font-bold text-stone-800 mb-1">
                3. อายุเก็บเกี่ยวเฉลี่ย (วัน):
              </label>
              <Input
                type="number"
                min={60}
                max={200}
                disabled={!canSubmit}
                value={harvestDays}
                onChange={(e) => setHarvestDays(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-900"
              />
            </div>

            <div>
              <label className="block font-bold text-stone-800 mb-1">
                4. คุณลักษณะเด่นหรือเหตุผลที่เสนอเพิ่ม:
              </label>
              <Textarea
                rows={3}
                disabled={!canSubmit}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="ระบุลักษณะเด่น ความต้านทานโรค หรือความต้องการของตลาดรับซื้อ..."
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900"
              />
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800">
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 py-3 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>ส่งคำขอเพิ่มประเภทข้าวใหม่</span>
            </button>
          </form>
        </section>

        {/* ฝั่งขวา 7 คอลัมน์: รายการคำขอเพิ่มประเภทข้าวและสถานะการอนุมัติคู่ */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 shadow-2xs lg:col-span-7 space-y-4">
          <div className="border-b border-stone-100 pb-3">
            <h2 className="font-heading text-lg font-bold text-stone-950">
              คิวพิจารณาอนุมัติเพิ่มประเภทข้าว (ต้องผ่านทั้งประธานและรองประธาน)
            </h2>
            <p className="mt-0.5 text-xs text-stone-600">
              สลับสิทธิ์ด้านบนเป็น ประธาน (อานุก), รองประธาน (วัชรา) และ แอดมินระบบ เพื่อทดสอบการอนุมัติคู่และเพิ่มเข้าระบบ
            </p>
          </div>

          <div className="space-y-3.5">
            {riceVarietyRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-600">
                ยังไม่มีคำขอเพิ่มประเภทข้าวในขณะนี้
              </div>
            ) : (
              riceVarietyRequests.map((req) => {
                const isBothApproved = req.presidentApproved && req.vicePresidentApproved;
                const canAdminPublishNow = canPublishRiceVariety(activeActor, req);

                return (
                  <article
                    key={req.id}
                    className="rounded-xl border border-stone-200 bg-stone-50/70 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-emerald-900 px-2.5 py-1 text-xs font-bold text-white">
                          รหัส {req.code}
                        </span>
                        <h3 className="font-heading text-base font-bold text-stone-950">
                          {req.nameTh}
                        </h3>
                        {req.harvestDays && (
                          <span className="text-xs font-semibold text-stone-600">
                            • {req.harvestDays} วัน
                          </span>
                        )}
                      </div>

                      <span
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                          req.status === 'PUBLISHED'
                            ? 'border-emerald-300 bg-emerald-100 text-emerald-950'
                            : req.status === 'REJECTED'
                            ? 'border-rose-300 bg-rose-100 text-rose-900'
                            : isBothApproved
                            ? 'border-blue-300 bg-blue-100 text-blue-950'
                            : 'border-amber-300 bg-amber-100 text-amber-950'
                        }`}
                      >
                        {req.status === 'PUBLISHED'
                          ? 'แอดมินเพิ่มเข้าระบบแล้ว'
                          : req.status === 'REJECTED'
                          ? 'ไม่ผ่านการอนุมัติ'
                          : isBothApproved
                          ? 'ผ่านการอนุมัติคู่แล้ว • รอแอดมินเพิ่มเข้าระบบ'
                          : 'รอการอนุมัติจากประธานและรองประธาน'}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-stone-700">{req.description}</p>

                    <div className="text-xs text-stone-600">
                      ผู้ส่งคำขอ: <strong>{req.requestedBy}</strong> • วันที่ {req.requestedAt}
                    </div>

                    {/* ตารางตรวจสอบสถานะ 3 ขั้น: 1. ประธาน 2. รองประธาน 3. แอดมิน */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                      <div
                        className={`rounded-lg border p-2.5 ${
                          req.presidentApproved
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                            : 'border-stone-200 bg-white text-stone-700'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          {req.presidentApproved ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                          ) : (
                            <Clock className="h-4 w-4 text-amber-600" />
                          )}
                          <span>1. ประธานกลุ่ม</span>
                        </div>
                        <div className="mt-1 text-[11px]">
                          {req.presidentApproved
                            ? `อนุมัติแล้วโดย ${req.presidentApprovedBy || 'นายอานุก'}`
                            : 'รอประธานกดยืนยันอนุมัติ'}
                        </div>
                      </div>

                      <div
                        className={`rounded-lg border p-2.5 ${
                          req.vicePresidentApproved
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                            : 'border-stone-200 bg-white text-stone-700'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          {req.vicePresidentApproved ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                          ) : (
                            <Clock className="h-4 w-4 text-amber-600" />
                          )}
                          <span>2. รองประธานกลุ่ม</span>
                        </div>
                        <div className="mt-1 text-[11px]">
                          {req.vicePresidentApproved
                            ? `อนุมัติแล้วโดย ${req.vicePresidentApprovedBy || 'นายวัชรา'}`
                            : 'รอรองประธานกดยืนยันอนุมัติ'}
                        </div>
                      </div>

                      <div
                        className={`rounded-lg border p-2.5 ${
                          req.adminPublished
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                            : isBothApproved
                            ? 'border-blue-300 bg-blue-50 text-blue-950'
                            : 'border-stone-200 bg-white text-stone-500'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          {req.adminPublished ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                          ) : (
                            <ShieldCheck className="h-4 w-4 text-blue-700" />
                          )}
                          <span>3. แอดมินเพิ่มเข้าระบบ</span>
                        </div>
                        <div className="mt-1 text-[11px]">
                          {req.adminPublished
                            ? `เพิ่มเข้าระบบแล้วโดย ${req.publishedBy || 'แอดมิน'}`
                            : isBothApproved
                            ? 'พร้อมให้แอดมินกดเพิ่มเข้าระบบ'
                            : 'ต้องรออนุมัติครบทั้ง 2 ท่านก่อน'}
                        </div>
                      </div>
                    </div>

                    {req.rejectionReason && (
                      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                        <strong>เหตุผลที่ไม่อนุมัติ:</strong> {req.rejectionReason}
                      </div>
                    )}

                    {/* ปุ่มดำเนินการตามบทบาท */}
                    {req.status !== 'PUBLISHED' && req.status !== 'REJECTED' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {canExecutiveApprove && (
                          <div className="flex flex-wrap items-center gap-2">
                            {isPresident && !req.presidentApproved && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleApproveRiceVarietyRequest(req.id, 'APPROVE')
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>อนุมัติในฐานะประธาน / รองประธาน</span>
                              </button>
                            )}
                            {isVicePresident && !req.vicePresidentApproved && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleApproveRiceVarietyRequest(req.id, 'APPROVE')
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>อนุมัติในฐานะประธาน / รองประธาน</span>
                              </button>
                            )}
                            {isAdmin && (!req.presidentApproved || !req.vicePresidentApproved) && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleApproveRiceVarietyRequest(req.id, 'APPROVE')
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>อนุมัติแทนกรณีฉุกเฉิน (แอดมิน)</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleApproveRiceVarietyRequest(
                                  req.id,
                                  'REJECT',
                                  'ข้อมูลสายพันธุ์ยังไม่ครบถ้วนตามเกณฑ์เมล็ดพันธุ์ของกลุ่ม'
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>ไม่อนุมัติ</span>
                            </button>
                          </div>
                        )}

                        {isAdmin && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={!canAdminPublishNow}
                              onClick={() => handlePublishRiceVariety(req.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 px-4 py-2 text-xs font-bold text-white hover:bg-blue-900 disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>แอดมินเพิ่มพันธุ์ข้าวนี้เข้าสู่ระบบ</span>
                            </button>
                            {!isBothApproved && (
                              <span className="text-xs font-semibold text-amber-800">
                                (ปุ่มจะเปิดใช้งานเมื่อทั้งประธานและรองประธานกดยืนยันอนุมัติครบแล้ว)
                              </span>
                            )}
                          </div>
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
  );
}
