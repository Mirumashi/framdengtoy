'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { AlertCircle, ArrowLeft, Loader2, Sprout } from 'lucide-react';
import { API_BASE_URL, ActorSession, UserRole } from '@/types/thunglom';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabaseClient';

const SESSION_STORAGE_KEY = 'thunglom_nextjs_active_session_v1';
const OAUTH_REMEMBER_ME_KEY = 'thunglom_oauth_remember_me';
const LOGIN_FLASH_NOTICE_KEY = 'thunglom_login_flash_notice';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [statusText, setStatusText] = useState<string>('กำลังตรวจสอบบัญชี Google กับระบบบ้านทุ่งล้อม...');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const handledRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setErrorDetail('ยังไม่ได้ตั้งค่า Supabase ในไฟล์ .env.local');
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorDetail('ไม่สามารถเริ่มต้น Supabase Client ได้');
      return;
    }

    const client = supabase;
    let active = true;

    async function redirectWithNotice(type: 'info' | 'error', text: string) {
      try {
        await client.auth.signOut();
      } catch {
        // ignore signOut errors
      }
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem(
            LOGIN_FLASH_NOTICE_KEY,
            JSON.stringify({ type, text })
          );
        } catch {
          // ignore storage errors
        }
      }
      router.replace('/login');
    }

    async function exchangeSessionWithBackend(session: Session) {
      if (handledRef.current || !active) return;
      handledRef.current = true;

      try {
        setStatusText('กำลังยืนยันสิทธิ์ผู้ใช้งานกับเซิร์ฟเวอร์...');
        const userMeta = session.user.user_metadata ?? {};
        const payload = {
          supabase_access_token: session.access_token,
          email: session.user.email ?? '',
          name:
            (typeof userMeta.full_name === 'string' && userMeta.full_name) ||
            (typeof userMeta.name === 'string' && userMeta.name) ||
            '',
          avatar_url:
            (typeof userMeta.avatar_url === 'string' && userMeta.avatar_url) ||
            (typeof userMeta.picture === 'string' && userMeta.picture) ||
            '',
        };

        const res = await fetch(`${API_BASE_URL}/api/v1/auth/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        let data: Record<string, unknown> = {};
        try {
          data = (await res.json()) as Record<string, unknown>;
        } catch {
          data = {};
        }

        if (!res.ok) {
          const detail =
            (typeof data.detail === 'string' && data.detail) ||
            'เข้าสู่ระบบด้วย Google ไม่สำเร็จ';
          await redirectWithNotice(res.status === 403 ? 'info' : 'error', detail);
          return;
        }

        const actorSession: ActorSession = {
          userId: String(data.user_id ?? ''),
          memberId: String(data.member_id ?? ''),
          name: String(data.name ?? payload.name ?? payload.email),
          role: ((data.role as UserRole) || 'FARMER') as UserRole,
          roleLabel: String(data.role_label ?? 'เกษตรกรเครือข่าย'),
          avatarUrl: typeof data.avatar_url === 'string' && data.avatar_url ? data.avatar_url : undefined,
          phone: typeof data.phone === 'string' && data.phone ? data.phone : undefined,
          email: typeof data.email === 'string' && data.email ? data.email : undefined,
        };

        if (typeof window !== 'undefined') {
          const rememberPref = window.localStorage.getItem(OAUTH_REMEMBER_ME_KEY);
          const shouldRemember = rememberPref !== 'false';
          window.localStorage.removeItem(SESSION_STORAGE_KEY);
          window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
          if (shouldRemember) {
            window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(actorSession));
          } else {
            window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(actorSession));
          }
          window.sessionStorage.removeItem('thunglom_explicit_logout');
          window.sessionStorage.removeItem('thunglom_guest_mode');
        }

        router.replace('/');
      } catch {
        if (!active) return;
        setErrorDetail('ไม่สามารถเชื่อมต่อ Backend (:8000) เพื่อยืนยันบัญชี Google ได้');
      }
    }

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      if (session && !handledRef.current) {
        void exchangeSessionWithBackend(session);
      }
    });

    async function resolveInitialSession() {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const oauthError = params.get('error_description') || params.get('error');
        if (oauthError) {
          await redirectWithNotice('error', oauthError);
          return;
        }
      }

      const { data, error } = await client.auth.getSession();
      if (error) {
        if (active) setErrorDetail(error.message || 'ไม่สามารถอ่านข้อมูลเซสชันจาก Google ได้');
        return;
      }
      if (data.session) {
        await exchangeSessionWithBackend(data.session);
      }
    }

    void resolveInitialSession();

    const timeoutId = window.setTimeout(() => {
      if (!handledRef.current && active) {
        setErrorDetail('ไม่พบข้อมูลการเข้าสู่ระบบจาก Google กรุณาลองใหม่อีกครั้ง');
      }
    }, 8000);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      authListener.subscription.unsubscribe();
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-[#f6f6f2] text-stone-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-[#d8dad3] bg-white p-6 shadow-sm space-y-4 text-center">
        <div className="mx-auto w-11 h-11 rounded-xl bg-emerald-900 text-white flex items-center justify-center">
          <Sprout className="w-5 h-5" />
        </div>

        {!errorDetail ? (
          <>
            <h1 className="text-base font-bold text-stone-900">กำลังเข้าสู่ระบบด้วย Google</h1>
            <p className="text-xs text-stone-600 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
              <span>{statusText}</span>
            </p>
          </>
        ) : (
          <>
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
              <span>{errorDetail}</span>
            </div>
            <button
              type="button"
              onClick={() => router.replace('/login')}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-900 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-950"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับหน้าเข้าสู่ระบบ</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
