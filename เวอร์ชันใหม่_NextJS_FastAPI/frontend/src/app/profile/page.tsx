'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  CheckCircle2,
  Clock,
  KeyRound,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { Input, FieldLabel } from '../../components/ui/form-controls';
import { Button } from '../../components/ui/button';
import { useThungLom } from '../../context/ThungLomContext';
import { API_BASE_URL, buildActorHeaders } from '../../types/thunglom';

interface ProfileAccountData {
  user_id: string;
  member_id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  role_label: string;
  avatar_url: string;
  pending_name: string;
  pending_avatar_url: string;
  profile_approval_status: 'APPROVED' | 'PENDING' | 'REJECTED';
  profile_approved_by: string;
  auth_provider?: string;
}

export default function ProfilePage() {
  const { activeActor, switchActor, setStatusBanner } = useThungLom();

  const [profile, setProfile] = useState<ProfileAccountData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // 1. Name & Avatar (requires approval)
  const [editName, setEditName] = useState<string>(activeActor.name);
  const [editAvatarUrl, setEditAvatarUrl] = useState<string>(activeActor.avatarUrl ?? '');
  const [isSubmittingProfile, setIsSubmittingProfile] = useState<boolean>(false);

  // 2. Password (immediate)
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');

  // 3. Contact information
  const [phoneInput, setPhoneInput] = useState<string>(activeActor.phone ?? '');
  const [emailInput, setEmailInput] = useState<string>(activeActor.email ?? '');
  const [emailOtpPending, setEmailOtpPending] = useState<boolean>(false);
  const [emailOtpCode, setEmailOtpCode] = useState<string>('');
  const [isSendingEmailOtp, setIsSendingEmailOtp] = useState<boolean>(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/profile/${encodeURIComponent(activeActor.userId)}`
      );
      if (res.ok) {
        const data = (await res.json()) as ProfileAccountData;
        setProfile(data);
        setEditName(data.pending_name || data.name);
        setEditAvatarUrl(data.pending_avatar_url || data.avatar_url || '');
        setPhoneInput(data.phone || '');
        setEmailInput(data.email || '');
        if (
          data.name !== activeActor.name ||
          (data.avatar_url || '') !== (activeActor.avatarUrl || '')
        ) {
          switchActor({
            ...activeActor,
            name: data.name,
            avatarUrl: data.avatar_url || undefined,
            phone: data.phone || undefined,
            email: data.email || undefined,
          });
        }
      }
    } catch {
      // Fallback gracefully when backend is offline
    } finally {
      setLoading(false);
    }
  }, [activeActor.userId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { validateAndReadImageFile } = await import('../../lib/imageValidation');
    const result = await validateAndReadImageFile(file, {
      allowedFormats: ['JPEG', 'PNG', 'WEBP'],
      maxSizeMb: 1.5,
    });
    if (!result.valid || !result.dataUrl) {
      setFeedback({ type: 'err', text: result.error || 'ไฟล์ภาพไม่ถูกต้อง' });
      e.target.value = '';
      return;
    }
    setEditAvatarUrl(result.dataUrl);
    setFeedback(null);
  };

  const handleRequestProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingProfile) return;
    setIsSubmittingProfile(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/profile/${encodeURIComponent(activeActor.userId)}/request-update`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify({
            pending_name: editName.trim(),
            pending_avatar_url: editAvatarUrl.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.detail || 'ส่งคำขอแก้ไขโปรไฟล์ไม่สำเร็จ' });
        return;
      }
      setProfile(data as ProfileAccountData);
      setFeedback({
        type: 'ok',
        text: 'ส่งคำขอเปลี่ยนชื่อและรูปโปรไฟล์แล้ว — รอสมาชิก ประธาน รองประธาน หรือแอดมินกดยืนยัน',
      });
    } catch {
      setFeedback({ type: 'err', text: 'ไม่สามารถเชื่อมต่อ Backend ได้ กรุณาเปิด FastAPI :8000' });
    } finally {
      setIsSubmittingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 6) {
      setFeedback({ type: 'err', text: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'err', text: 'รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน' });
      return;
    }
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/profile/${encodeURIComponent(activeActor.userId)}/password`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.detail || 'เปลี่ยนรหัสผ่านไม่สำเร็จ' });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ type: 'ok', text: 'เปลี่ยนรหัสผ่านใหม่เรียบร้อยแล้ว (มีผลทันที)' });
      setStatusBanner('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
    } catch {
      setFeedback({ type: 'err', text: 'ไม่สามารถเชื่อมต่อ Backend ได้ กรุณาเปิด FastAPI :8000' });
    }
  };

  const isEmailLocked =
    profile?.auth_provider === 'GOOGLE' || profile?.auth_provider === 'EMAIL';

  const saveContactField = async (field: 'phone' | 'email') => {
    if (field === 'email' && isEmailLocked) return;
    setFeedback(null);
    const nextPhone = field === 'phone' ? phoneInput.trim() : (profile?.phone ?? phoneInput.trim());
    const nextEmail = field === 'email' ? emailInput.trim() : (profile?.email ?? emailInput.trim());
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/profile/${encodeURIComponent(activeActor.userId)}/contact`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify({
            phone: nextPhone,
            email: nextEmail,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'err',
          text: data?.detail || (field === 'phone' ? 'บันทึกเบอร์มือถือไม่สำเร็จ' : 'บันทึกอีเมลไม่สำเร็จ'),
        });
        return;
      }
      const updated = data as ProfileAccountData;
      setProfile(updated);
      setPhoneInput(updated.phone || '');
      setEmailInput(updated.email || '');
      switchActor({
        ...activeActor,
        phone: updated.phone || undefined,
        email: updated.email || undefined,
      });
      const okMsg =
        field === 'phone' ? 'บันทึกเบอร์มือถือเรียบร้อยแล้ว' : 'บันทึกอีเมลเรียบร้อยแล้ว';
      setFeedback({ type: 'ok', text: okMsg });
      setStatusBanner(okMsg);
    } catch {
      setFeedback({ type: 'err', text: 'ไม่สามารถเชื่อมต่อ Backend ได้' });
    }
  };

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveContactField('phone');
  };

  const handleRequestEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEmailLocked || isSendingEmailOtp) return;
    const targetEmail = emailInput.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setFeedback({ type: 'err', text: 'กรุณากรอกอีเมลให้ถูกต้อง' });
      return;
    }
    setFeedback(null);
    setIsSendingEmailOtp(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/profile/${encodeURIComponent(activeActor.userId)}/email/request-otp`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify({ email: targetEmail }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.detail || 'ส่งรหัส OTP ยืนยันอีเมลไม่สำเร็จ' });
        return;
      }
      setEmailOtpPending(true);
      setEmailOtpCode('');
      setFeedback({
        type: 'ok',
        text: data?.message || `ส่งรหัส OTP ไปยัง ${targetEmail} แล้ว`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'ไม่สามารถเชื่อมต่อ Backend ได้' });
    } finally {
      setIsSendingEmailOtp(false);
    }
  };

  const handleConfirmEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEmailLocked) return;
    if (!emailOtpCode.trim()) {
      setFeedback({ type: 'err', text: 'กรุณากรอกรหัส OTP 6 หลัก' });
      return;
    }
    setFeedback(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/profile/${encodeURIComponent(activeActor.userId)}/email/confirm-otp`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...buildActorHeaders(activeActor),
          },
          body: JSON.stringify({
            email: emailInput.trim(),
            otp_code: emailOtpCode.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.detail || 'รหัส OTP ไม่ถูกต้องหรือหมดอายุ' });
        return;
      }
      const updated = data as ProfileAccountData;
      setProfile(updated);
      setEmailInput(updated.email || '');
      setEmailOtpPending(false);
      setEmailOtpCode('');
      switchActor({
        ...activeActor,
        email: updated.email || undefined,
      });
      setFeedback({ type: 'ok', text: 'ยืนยันและบันทึกอีเมลเรียบร้อยแล้ว' });
      setStatusBanner('ยืนยันและบันทึกอีเมลเรียบร้อยแล้ว');
    } catch {
      setFeedback({ type: 'err', text: 'ไม่สามารถเชื่อมต่อ Backend ได้' });
    }
  };

  const displayAvatar = profile?.avatar_url || activeActor.avatarUrl || '';
  const displayName = profile?.name || activeActor.name;

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {displayAvatar ? (
              <img
                src={displayAvatar}
                alt={displayName}
                className="h-16 w-16 rounded-full object-cover border-2 border-emerald-500 shadow-xs"
              />
            ) : (
              <div className="h-16 w-16 rounded-full bg-emerald-100 border-2 border-emerald-400 text-emerald-900 flex items-center justify-center font-bold text-xl">
                {displayName.slice(0, 2)}
              </div>
            )}
            <div>
              <h1 className="font-heading text-lg sm:text-xl font-bold text-stone-950">
                โปรไฟล์และความปลอดภัยบัญชี
              </h1>
              <p className="text-xs text-stone-600 mt-0.5">
                {displayName} • <span className="font-semibold text-emerald-800">{activeActor.roleLabel}</span> ({activeActor.memberId})
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                {profile?.profile_approval_status === 'PENDING' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 font-bold text-amber-900">
                    <Clock className="h-3 w-3" />
                    รอการยืนยันชื่อ/รูปโปรไฟล์ใหม่
                  </span>
                )}
              </div>
            </div>
          </div>
          <Link
            href="/"
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center rounded-lg border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100"
          >
            กลับหน้าแผนที่
          </Link>
        </div>

        {feedback && (
          <div
            role="status"
            className={`fixed bottom-20 xl:bottom-6 right-4 z-[1200] max-w-sm rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border-rose-300 bg-rose-50 text-rose-900'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="flex-1">{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="rounded px-1.5 py-0.5 text-[11px] font-bold opacity-70 hover:opacity-100"
            >
              ปิด
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-stone-200 bg-white p-6 text-center text-xs text-stone-500">
            กำลังโหลดข้อมูลโปรไฟล์...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 1. แก้ไขชื่อ & รูปโปรไฟล์ (รออนุมัติ) */}
            <form
              onSubmit={handleRequestProfileUpdate}
              className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4 text-xs"
            >
              <div className="border-b border-stone-100 pb-2.5">
                <h2 className="font-heading text-sm font-bold text-stone-950 flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-emerald-800" />
                  <span>แก้ไขชื่อและรูปโปรไฟล์ (รอการยืนยัน)</span>
                </h2>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  หลังบันทึกจะส่งคำขอให้สมาชิก ประธาน รองประธาน หรือแอดมินกดอนุมัติในหน้าแอดมินก่อนแสดงผลจริง
                </p>
              </div>

              <div className="flex items-center gap-3">
                {editAvatarUrl ? (
                  <img
                    src={editAvatarUrl}
                    alt="ตัวอย่างรูปโปรไฟล์"
                    className="h-14 w-14 rounded-full object-cover border border-stone-300 shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-full bg-stone-100 border border-stone-300 flex items-center justify-center text-stone-500 shrink-0">
                    <Camera className="h-5 w-5" />
                  </div>
                )}
                <label className="flex-1 cursor-pointer rounded-lg border border-dashed border-emerald-400 bg-emerald-50/60 px-3 py-2.5 text-center font-bold text-emerald-900 hover:bg-emerald-50">
                  <span>เลือกรูปโปรไฟล์ใหม่จากเครื่อง</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <FieldLabel className="text-stone-800">ชื่อที่แสดงในระบบ</FieldLabel>
                <Input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900"
                />
              </div>

              <Button
                type="submit"
                disabled={isSubmittingProfile}
                className="w-full min-h-[44px] sm:min-h-0"
              >
                {isSubmittingProfile ? 'กำลังส่งคำขอ...' : 'ส่งคำขอแก้ไขชื่อและรูปโปรไฟล์'}
              </Button>

              {profile?.profile_approval_status === 'PENDING' && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                  คำขอที่รอตรวจอยู่: <strong>{profile.pending_name}</strong>
                </div>
              )}
            </form>

            {/* 2. เปลี่ยนรหัสผ่าน (แก้ได้ทันที) */}
            <form
              onSubmit={handleChangePassword}
              className="rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4 text-xs"
            >
              <div className="border-b border-stone-100 pb-2.5">
                <h2 className="font-heading text-sm font-bold text-stone-950 flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-emerald-800" />
                  <span>เปลี่ยนรหัสผ่าน (แก้ไขได้เลยทันที)</span>
                </h2>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  ไม่ต้องรออนุมัติ — เปลี่ยนแล้วมีผลทันที (บัญชีทดสอบเริ่มต้นใช้รหัส `password123`)
                </p>
              </div>

              <div>
                <FieldLabel className="text-stone-800">รหัสผ่านเดิม</FieldLabel>
                <Input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านปัจจุบัน"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900"
                />
              </div>
              <div>
                <FieldLabel className="text-stone-800">รหัสผ่านใหม่</FieldLabel>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900"
                />
              </div>
              <div>
                <FieldLabel className="text-stone-800">ยืนยันรหัสผ่านใหม่</FieldLabel>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] sm:min-h-0 rounded-lg bg-stone-900 py-2.5 font-bold text-white hover:bg-stone-800"
              >
                บันทึกรหัสผ่านใหม่ทันที
              </button>
            </form>

            {/* Contact information */}
            <div className="md:col-span-2 rounded-xl border border-stone-200 bg-white p-5 shadow-2xs space-y-4 text-xs">
              <div className="border-b border-stone-100 pb-2.5">
                <h2 className="font-heading text-sm font-bold text-stone-950 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-800" />
                  <span>ข้อมูลติดต่อ</span>
                </h2>
                <p className="text-[11px] text-stone-500 mt-0.5">แก้ไขเบอร์โทรและอีเมลที่ใช้ติดต่อได้ที่นี่ โดยเบอร์โทรไม่ต้องยืนยัน OTP</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <form onSubmit={handleSavePhone} className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                  <div className="flex-1">
                    <FieldLabel className="text-stone-800">เบอร์มือถือ</FieldLabel>
                    <Input
                      type="tel"
                      required
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="08X-XXX-XXXX"
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-stone-900"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[44px] sm:min-h-[38px] shrink-0 rounded-lg border border-emerald-700 bg-emerald-50 px-4 py-2 font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    บันทึกเบอร์มือถือ
                  </button>
                </form>

                <div className="space-y-2.5">
                  <form onSubmit={handleRequestEmailOtp} className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                    <div className="flex-1">
                      <label className="block font-bold text-stone-800 mb-1 flex items-center gap-1.5 flex-wrap">
                        <Mail className="h-3.5 w-3.5 text-stone-500" />
                        <span>อีเมลที่เชื่อมไว้ (ล็อกอินผ่านอีเมลได้)</span>
                        {isEmailLocked && (
                          <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                            {profile?.auth_provider === 'GOOGLE' ? 'ผูกกับ Google (แก้ไม่ได้)' : 'อีเมลหลัก (แก้ไม่ได้)'}
                          </span>
                        )}
                      </label>
                      <Input
                        type="email"
                        value={emailInput}
                        disabled={isEmailLocked || emailOtpPending}
                        readOnly={isEmailLocked}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="name@example.com"
                        className={`w-full rounded-lg border px-3 py-2 ${
                          isEmailLocked
                            ? 'border-stone-200 bg-stone-100 text-stone-500 cursor-not-allowed'
                            : 'border-stone-300 text-stone-900'
                        }`}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isEmailLocked || isSendingEmailOtp}
                      className={`min-h-[44px] sm:min-h-[38px] shrink-0 rounded-lg border px-4 py-2 font-bold ${
                        isEmailLocked
                          ? 'border-stone-200 bg-stone-100 text-stone-400 cursor-not-allowed'
                          : 'border-emerald-700 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                      }`}
                    >
                      {isEmailLocked
                        ? 'ล็อกอีเมลแล้ว'
                        : isSendingEmailOtp
                        ? 'กำลังส่ง OTP...'
                        : emailOtpPending
                        ? 'ส่ง OTP ใหม่'
                        : 'ส่งรหัสยืนยันเมล'}
                    </button>
                  </form>

                  {emailOtpPending && !isEmailLocked && (
                    <form onSubmit={handleConfirmEmailOtp} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5">
                      <Input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={emailOtpCode}
                        onChange={(e) => setEmailOtpCode(e.target.value)}
                        placeholder="กรอกรหัส OTP 6 หลักจากอีเมล"
                        className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-stone-900"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="min-h-[38px] rounded-lg bg-emerald-800 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-900"
                        >
                          ยืนยัน OTP และบันทึกอีเมล
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEmailOtpPending(false);
                            setEmailOtpCode('');
                          }}
                          className="min-h-[38px] rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-bold text-stone-700"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>


            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
