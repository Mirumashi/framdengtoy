"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, ExternalLink, MessageCircle, X } from 'lucide-react';
import type { MascotPose } from './NotificationMascot';

export interface FloatingAlertItem {
  id: string;
  title: string;
  message: string;
  meta: string;
  onOpen: () => void;
}

interface FloatingNotificationMascotProps {
  actionCount: number;
  inProgressCount: number;
  issueCount: number;
  alerts: FloatingAlertItem[];
}

const POS_STORAGE_KEY = 'thunglom_mascot_bubble_pos_v1';
const CLOSED_STORAGE_KEY = 'thunglom_mascot_bubble_closed_v1';

const POSE_META: Record<MascotPose, { imgSrc: string; ringClass: string; badgeClass: string; label: string }> = {
  CALLING: {
    imgSrc: '/mascot/calling.png',
    ringClass: 'border-amber-400 bg-amber-50 dark:border-amber-500 dark:bg-amber-950/70',
    badgeClass: 'bg-rose-600 text-white',
    label: 'มีเรื่องรอคุณดูแล',
  },
  WRITING: {
    imgSrc: '/mascot/writing.png',
    ringClass: 'border-sky-400 bg-sky-50 dark:border-sky-500 dark:bg-sky-950/70',
    badgeClass: 'bg-sky-700 text-white',
    label: 'กำลังติดตามงานอยู่',
  },
  SMILING: {
    imgSrc: '/mascot/smiling.png',
    ringClass: 'border-emerald-400 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/70',
    badgeClass: 'bg-emerald-700 text-white',
    label: 'เรียบร้อยแล้ว',
  },
  RESTING: {
    imgSrc: '/mascot/sleeping.png',
    ringClass: 'border-stone-300 bg-stone-100 dark:border-stone-600 dark:bg-stone-800',
    badgeClass: 'bg-stone-600 text-white',
    label: 'ยังไม่มีแจ้งเตือนใหม่',
  },
};

function clampPosition(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x, y };
  const margin = 12;
  const maxX = Math.max(margin, window.innerWidth - 76);
  const maxY = Math.max(margin, window.innerHeight - 108);
  return {
    x: Math.min(Math.max(x, margin), maxX),
    y: Math.min(Math.max(y, margin), maxY),
  };
}

export default function FloatingNotificationMascot({
  actionCount,
  inProgressCount,
  issueCount,
  alerts,
}: FloatingNotificationMascotProps) {
  const [mounted, setMounted] = useState(false);
  const [isClosed, setIsClosed] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const thinkTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const savedClosed = window.sessionStorage.getItem(CLOSED_STORAGE_KEY);
      if (savedClosed === '1') setIsClosed(true);
      const rawPos = window.localStorage.getItem(POS_STORAGE_KEY);
      if (rawPos) {
        const parsed = JSON.parse(rawPos) as { x?: number; y?: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          setPosition(clampPosition(parsed.x, parsed.y));
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    const defaultY = window.innerWidth < 1280 ? window.innerHeight - 152 : window.innerHeight - 98;
    const defaultX = window.innerWidth - 88;
    setPosition(clampPosition(defaultX, defaultY));
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const onResize = () => {
      setPosition((prev) => (prev ? clampPosition(prev.x, prev.y) : prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [mounted]);

  useEffect(() => {
    return () => {
      if (thinkTimerRef.current !== null) window.clearTimeout(thinkTimerRef.current);
    };
  }, []);

  const pose: MascotPose = useMemo(() => {
    if (actionCount > 0 || issueCount > 0) return 'CALLING';
    if (inProgressCount > 0) return 'WRITING';
    if (alerts.length > 0) return 'SMILING';
    return 'RESTING';
  }, [actionCount, alerts.length, inProgressCount, issueCount]);

  const meta = POSE_META[pose];

  const speechSummary =
    isThinking
      ? 'กำลังคิดดูให้แป๊บ...'
      : issueCount > 0
      ? `มีเรื่องปัญหาค้าง ${issueCount} เรื่อง รอติดตามครับ`
      : actionCount > 0
      ? `มีงานรอคุณช่วยดู ${actionCount} รายการ`
      : inProgressCount > 0
      ? `กำลังเดินเรื่องอยู่ ${inProgressCount} รายการ`
      : 'แปลงนาทุ่งล้อมสงบดีครับ ยังไม่มีแจ้งเตือนใหม่ zZ';

  if (!mounted || !position) return null;

  const setClosedPersist = (closed: boolean) => {
    setIsClosed(closed);
    setIsOpen(false);
    try {
      window.sessionStorage.setItem(CLOSED_STORAGE_KEY, closed ? '1' : '0');
    } catch {
      // ignore
    }
  };

  if (isClosed) {
    return (
      <button
        type="button"
        onClick={() => setClosedPersist(false)}
        aria-label="เปิดฟองอากาศมาสคอตแจ้งเตือน"
        className="fixed bottom-20 right-3 xl:bottom-5 xl:right-5 z-[1140] inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-bold text-emerald-900 shadow-md transition hover:bg-emerald-50 dark:border-emerald-700 dark:bg-[#141a16] dark:text-emerald-200 print:hidden"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        <span>มาสคอต</span>
        {actionCount + issueCount > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white">
            {actionCount + issueCount}
          </span>
        )}
      </button>
    );
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: position.x,
      originY: position.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      drag.moved = true;
    }
    if (drag.moved) {
      setPosition(clampPosition(drag.originX + dx, drag.originY + dy));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active || drag.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = null;
    if (drag.moved) {
      const clamped = clampPosition(
        drag.originX + (e.clientX - drag.startX),
        drag.originY + (e.clientY - drag.startY)
      );
      setPosition(clamped);
      try {
        window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(clamped));
      } catch {
        // ignore
      }
      return;
    }
    // คลิกสั้นๆ -> ทำท่าคิดแล้วสลับเปิด/ปิดฟองอากาศแชท
    if (!isOpen) {
      setIsOpen(true);
      setIsThinking(true);
      if (thinkTimerRef.current !== null) window.clearTimeout(thinkTimerRef.current);
      thinkTimerRef.current = window.setTimeout(() => setIsThinking(false), 420);
    } else {
      setIsOpen(false);
    }
  };

  const openOnLeft = position.x > window.innerWidth / 2;
  const openAbove = position.y > window.innerHeight / 2;
  const badgeTotal = Math.max(actionCount, issueCount);

  return (
    <div
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      className="fixed z-[1140] select-none print:hidden"
    >
      <style>{`
        @keyframes fnm-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes fnm-pop { 0% { opacity: 0; transform: scale(0.92) translateY(6px); } 100% { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes fnm-dot { 0%, 80%, 100% { opacity: 0.25; transform: scale(0.8); } 40% { opacity: 1; transform: scale(1.1); } }
        .fnm-float { animation: fnm-float 2.8s ease-in-out infinite; }
        .fnm-pop { animation: fnm-pop 180ms cubic-bezier(0.16, 1, 0.3, 1); }
        .fnm-dot-1 { animation: fnm-dot 1s infinite 0ms; }
        .fnm-dot-2 { animation: fnm-dot 1s infinite 160ms; }
        .fnm-dot-3 { animation: fnm-dot 1s infinite 320ms; }
        @media (prefers-reduced-motion: reduce) {
          .fnm-float, .fnm-pop, .fnm-dot-1, .fnm-dot-2, .fnm-dot-3 { animation: none !important; }
        }
      `}</style>

      {/* ฟองอากาศแชทแจ้งเตือน (เปิดเมื่อคลิกที่ตัวมาสคอต) */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="ผู้ช่วยมาสคอตแจ้งเตือน"
          className={`fnm-pop absolute w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-stone-200 bg-white p-3.5 text-xs shadow-2xl dark:border-stone-700 dark:bg-[#141a16] ${
            openOnLeft ? 'right-0' : 'left-0'
          } ${openAbove ? 'bottom-[74px]' : 'top-[74px]'}`}
        >
          <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-2 dark:border-stone-800">
            <div className="flex items-center gap-1.5 font-bold text-stone-900 dark:text-stone-100">
              <Bell className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>น้องทุ่งล้อมแจ้งเตือน</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="พับฟองอากาศแชท"
              className="rounded-md p-0.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-[12px] font-semibold text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-100">
            {isThinking ? (
              <span className="inline-flex items-center gap-1.5">
                <span>กำลังคิดดูให้แป๊บ</span>
                <span className="fnm-dot-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300" />
                <span className="fnm-dot-2 inline-block h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300" />
                <span className="fnm-dot-3 inline-block h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300" />
              </span>
            ) : (
              speechSummary
            )}
          </div>

          {!isThinking && alerts.length > 0 && (
            <ul className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
              {alerts.slice(0, 3).map((alert) => (
                <li key={alert.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      alert.onOpen();
                    }}
                    className="w-full rounded-lg border border-stone-200 bg-stone-50/70 px-2.5 py-2 text-left transition hover:border-emerald-400 hover:bg-emerald-50/60 dark:border-stone-700 dark:bg-stone-900/50 dark:hover:border-emerald-600"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate font-bold text-stone-900 dark:text-stone-100">
                        {alert.title}
                      </span>
                      <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                        {alert.meta}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-stone-600 dark:text-stone-400">
                      {alert.message}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-2 dark:border-stone-800">
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-900"
            >
              <span>เปิดศูนย์แจ้งเตือน</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={() => setClosedPersist(true)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-100 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-200"
            >
              ปิดซ่อน
            </button>
          </div>
          <p className="mt-1.5 text-center text-[10px] text-stone-400">
            ลากตัวมาสคอตเพื่อย้ายตำแหน่งได้
          </p>
        </div>
      )}

      {/* ตัวมาสคอตลอยมุมจอ (ลากได้ / คลิกเปิดฟองอากาศ / มีปุ่ม × ปิด) */}
      <div className="relative h-16 w-16">
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          title="ลากเพื่อย้ายตำแหน่ง หรือคลิกเพื่อดูแจ้งเตือน"
          aria-label={`${meta.label}: ${speechSummary} (ลากย้ายได้)`}
          style={{ touchAction: 'none' }}
          className={`fnm-float flex h-16 w-16 cursor-grab items-center justify-center overflow-hidden rounded-full border-2 shadow-xl transition-transform active:scale-95 active:cursor-grabbing ${meta.ringClass}`}
        >
          <img
            src={meta.imgSrc}
            alt={meta.label}
            width={64}
            height={64}
            draggable={false}
            className="pointer-events-none h-full w-full scale-[1.08] object-cover"
            style={{ imageRendering: 'pixelated' }}
          />
        </button>

        {badgeTotal > 0 && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold shadow-sm ring-2 ring-white dark:ring-[#141a16] ${meta.badgeClass}`}
          >
            {badgeTotal}
          </span>
        )}

        <button
          type="button"
          onClick={() => setClosedPersist(true)}
          aria-label="ปิดมาสคอตแจ้งเตือน"
          title="ปิดซ่อนมาสคอต"
          className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-600 shadow-sm hover:bg-rose-50 hover:text-rose-700 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-300"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
