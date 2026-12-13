"use client";

import React from 'react';

export type MascotPose = 'CALLING' | 'WRITING' | 'SMILING' | 'RESTING';

interface NotificationMascotProps {
  pose: MascotPose;
  actionCount: number;
  inProgressCount: number;
  doneReadCount: number;
}

const POSE_COPY: Record<MascotPose, { title: string; subtitle: string; badgeClass: string }> = {
  CALLING: {
    title: 'มีงานรอคุณทำ',
    subtitle: 'ยกมือเรียก: กรุณาตรวจสอบรายการที่ค้างอยู่',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700',
  },
  WRITING: {
    title: 'กำลังเดินเรื่องอยู่',
    subtitle: 'กำลังจดงาน: ติดตามความคืบหน้าให้เรียบร้อย',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-700',
  },
  SMILING: {
    title: 'วันนี้เรียบร้อยครบแล้ว',
    subtitle: 'ยิ้ม: ไม่มีรายการค้าง อ่านครบทุกเรื่องที่จบแล้ว',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700',
  },
  RESTING: {
    title: 'ยังไม่มีรายการแจ้งเตือน',
    subtitle: 'ยืนพัก: พร้อมแจ้งเมื่อมีความเคลื่อนไหวใหม่',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
  },
};

export default function NotificationMascot({
  pose,
  actionCount,
  inProgressCount,
  doneReadCount,
}: NotificationMascotProps) {
  const copy = POSE_COPY[pose];

  const summary =
    pose === 'CALLING'
      ? `รอคุณทำ ${actionCount} เรื่อง`
      : pose === 'WRITING'
      ? `กำลังเดินเรื่อง ${inProgressCount} เรื่อง`
      : pose === 'SMILING'
      ? `เรียบร้อยแล้ว ${doneReadCount} เรื่อง`
      : 'ไม่มีรายการค้าง';

  return (
    <div className="flex items-center gap-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] px-3.5 py-2.5 shadow-2xs">
      {/* Compact SVG farmer mascot (4 poses, header-only, never placed on the map) */}
      <svg
        width="64"
        height="64"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={copy.subtitle}
        className="shrink-0"
      >
        {/* Background halo */}
        <circle
          cx="32"
          cy="32"
          r="29"
          className={
            pose === 'CALLING'
              ? 'fill-amber-100 dark:fill-amber-950/60'
              : pose === 'WRITING'
              ? 'fill-sky-100 dark:fill-sky-950/60'
              : pose === 'SMILING'
              ? 'fill-emerald-100 dark:fill-emerald-950/60'
              : 'fill-stone-100 dark:fill-stone-800'
          }
        />
        {/* Body */}
        <rect x="21" y="34" width="22" height="19" rx="8" fill="#1b5e20" />
        {/* Straw hat */}
        <ellipse cx="32" cy="18" rx="18" ry="5" fill="#d97706" />
        <path d="M21 18C21 11 26 8 32 8C38 8 43 11 43 18H21Z" fill="#f59e0b" />
        {/* Head */}
        <circle cx="32" cy="26" r="10" fill="#fde68a" stroke="#d97706" strokeWidth="1" />
        {/* Eyes */}
        <circle cx="28.5" cy="25" r="1.4" fill="#1c1917" />
        <circle cx="35.5" cy="25" r="1.4" fill="#1c1917" />
        {/* Mouth by pose */}
        {pose === 'SMILING' ? (
          <path d="M27.5 29C29.5 32.5 34.5 32.5 36.5 29" stroke="#1c1917" strokeWidth="1.8" strokeLinecap="round" />
        ) : pose === 'CALLING' ? (
          <ellipse cx="32" cy="30" rx="2.6" ry="2.2" fill="#9a3412" />
        ) : pose === 'WRITING' ? (
          <path d="M29 30H35" stroke="#1c1917" strokeWidth="1.8" strokeLinecap="round" />
        ) : (
          <path d="M29 29.5C30.5 31 33.5 31 35 29.5" stroke="#1c1917" strokeWidth="1.5" strokeLinecap="round" />
        )}
        {/* Arms by pose */}
        {pose === 'CALLING' && (
          <>
            <path d="M22 39L14 25" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />
            <circle cx="13" cy="23" r="3" fill="#fde68a" />
            <path d="M42 39L49 46" stroke="#fde68a" strokeWidth="4.5" strokeLinecap="round" />
          </>
        )}
        {pose === 'WRITING' && (
          <>
            <path d="M22 40L27 45" stroke="#fde68a" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M42 40L37 45" stroke="#fde68a" strokeWidth="4.5" strokeLinecap="round" />
            {/* Notebook */}
            <rect x="25" y="42" width="14" height="10" rx="2" fill="#ffffff" stroke="#0369a1" strokeWidth="1.5" />
            <path d="M28 45.5H36M28 48.5H33" stroke="#0284c7" strokeWidth="1.3" strokeLinecap="round" />
          </>
        )}
        {pose === 'SMILING' && (
          <>
            <path d="M22 40L16 46" stroke="#fde68a" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M42 40L48 46" stroke="#fde68a" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="49" cy="18" r="3.5" fill="#10b981" />
            <path d="M47.3 18L48.6 19.3L50.9 16.8" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {pose === 'RESTING' && (
          <>
            <path d="M22 40L19 48" stroke="#fde68a" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M42 40L45 48" stroke="#fde68a" strokeWidth="4.5" strokeLinecap="round" />
          </>
        )}
      </svg>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-heading text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100">
            {copy.title}
          </span>
          <span className={`rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${copy.badgeClass}`}>
            {summary}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-stone-600 dark:text-stone-400">{copy.subtitle}</p>
      </div>
    </div>
  );
}
