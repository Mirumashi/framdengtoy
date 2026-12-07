'use client';

import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Clock } from 'lucide-react';

export interface TimeWheelPickerProps {
  label?: string;
  value: string; // "HH:MM" 24-hour format
  onChange: (nextHHMM: string) => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
const wrapHour = (h: number) => ((h % 24) + 24) % 24;
const wrapMin = (m: number) => ((m % 60) + 60) % 60;

/**
 * วงล้อเลือกเวลา 24 ชม. แบบหมุนตัวเลข (Scroll/Drag/ปุ่มขึ้นลง) + พิมพ์เลขใส่ได้ตรงๆ
 */
export function TimeWheelPicker({ label, value, onChange }: TimeWheelPickerProps) {
  const [rawH, rawM] = value.split(':');
  const hour = Number.isFinite(Number(rawH)) ? wrapHour(Number(rawH)) : 12;
  const minute = Number.isFinite(Number(rawM)) ? wrapMin(Number(rawM)) : 0;

  const [hourDraft, setHourDraft] = useState<string | null>(null);
  const [minDraft, setMinDraft] = useState<string | null>(null);
  const dragStartRef = useRef<{ unit: 'H' | 'M'; startY: number; startVal: number } | null>(null);

  const commitTime = (nextH: number, nextM: number) => {
    onChange(`${pad2(wrapHour(nextH))}:${pad2(wrapMin(nextM))}`);
  };

  const stepHour = (delta: number) => commitTime(hour + delta, minute);
  const stepMin = (delta: number) => commitTime(hour, minute + delta);

  const handleDragStart = (unit: 'H' | 'M') => (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('input,button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      unit,
      startY: e.clientY,
      startVal: unit === 'H' ? hour : minute,
    };
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStartRef.current;
    if (!ds) return;
    const steps = Math.round((ds.startY - e.clientY) / 16);
    if (ds.unit === 'H') {
      commitTime(ds.startVal + steps, minute);
    } else {
      commitTime(hour, ds.startVal + steps);
    }
  };

  const handleDragEnd = () => {
    dragStartRef.current = null;
  };

  const setToNow = () => {
    const now = new Date();
    setHourDraft(null);
    setMinDraft(null);
    commitTime(now.getHours(), now.getMinutes());
  };

  const QUICK_PRESETS = ['04:00', '06:00', '09:00', '12:00', '17:00'];

  return (
    <div className="w-full max-w-[300px] rounded-xl border border-stone-200 bg-gradient-to-b from-stone-50 to-white p-2.5 shadow-2xs dark:border-stone-700 dark:from-[#121a15] dark:to-[#0f1612]">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-bold text-stone-700 dark:text-stone-300">
        <span className="inline-flex min-w-0 items-center gap-1 truncate">
          <Clock className="h-3 w-3 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <span className="truncate">{label || 'เลือกเวลา (24 ชม.)'}</span>
        </span>
        <button
          type="button"
          onClick={setToNow}
          title="ตั้งเป็นเวลาปัจจุบัน"
          className="shrink-0 rounded-md border border-emerald-600/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-800 transition hover:bg-emerald-500/20 dark:text-emerald-300"
        >
          เวลาตอนนี้
        </button>
      </div>

      <div className="flex items-center justify-center gap-1.5 select-none">
        {/* วงล้อชั่วโมง (00-23) */}
        <div
          onWheel={(e) => {
            e.preventDefault();
            stepHour(e.deltaY > 0 ? 1 : -1);
          }}
          onPointerDown={handleDragStart('H')}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="flex w-16 flex-col items-center rounded-xl border border-stone-200 bg-white/90 py-1 shadow-inner touch-none cursor-ns-resize dark:border-stone-700 dark:bg-[#16201a]"
        >
          <button
            type="button"
            aria-label="ลดชั่วโมง"
            onClick={() => stepHour(-1)}
            className="flex h-5 w-full items-center justify-center text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <span className="text-[10px] font-medium text-stone-400/80 tabular-nums leading-none">
            {pad2(wrapHour(hour - 1))}
          </span>
          <input
            type="text"
            inputMode="numeric"
            maxLength={2}
            aria-label="ชั่วโมง (00-23)"
            value={hourDraft !== null ? hourDraft : pad2(hour)}
            onFocus={(e) => {
              setHourDraft(pad2(hour));
              e.currentTarget.select();
            }}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
              setHourDraft(digits);
              if (digits.length === 2) {
                const n = Number(digits);
                if (n >= 0 && n <= 23) commitTime(n, minute);
              }
            }}
            onBlur={() => {
              if (hourDraft !== null && hourDraft !== '') {
                const clamped = Math.min(23, Math.max(0, Number(hourDraft) || 0));
                commitTime(clamped, minute);
              }
              setHourDraft(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                stepHour(-1);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                stepHour(1);
              }
            }}
            className="my-0.5 w-12 rounded-lg border border-emerald-600/40 bg-emerald-500/10 py-0.5 text-center font-mono text-lg font-extrabold text-emerald-900 tabular-nums focus:border-emerald-600 focus:outline-none dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
          />
          <span className="text-[10px] font-medium text-stone-400/80 tabular-nums leading-none">
            {pad2(wrapHour(hour + 1))}
          </span>
          <button
            type="button"
            aria-label="เพิ่มชั่วโมง"
            onClick={() => stepHour(1)}
            className="flex h-5 w-full items-center justify-center text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="font-mono text-xl font-black text-emerald-700 dark:text-emerald-400">:</span>

        {/* วงล้อนาที (00-59) */}
        <div
          onWheel={(e) => {
            e.preventDefault();
            stepMin(e.deltaY > 0 ? 1 : -1);
          }}
          onPointerDown={handleDragStart('M')}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          className="flex w-16 flex-col items-center rounded-xl border border-stone-200 bg-white/90 py-1 shadow-inner touch-none cursor-ns-resize dark:border-stone-700 dark:bg-[#16201a]"
        >
          <button
            type="button"
            aria-label="ลดนาที"
            onClick={() => stepMin(-1)}
            className="flex h-5 w-full items-center justify-center text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400"
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
          <span className="text-[10px] font-medium text-stone-400/80 tabular-nums leading-none">
            {pad2(wrapMin(minute - 1))}
          </span>
          <input
            type="text"
            inputMode="numeric"
            maxLength={2}
            aria-label="นาที (00-59)"
            value={minDraft !== null ? minDraft : pad2(minute)}
            onFocus={(e) => {
              setMinDraft(pad2(minute));
              e.currentTarget.select();
            }}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
              setMinDraft(digits);
              if (digits.length === 2) {
                const n = Number(digits);
                if (n >= 0 && n <= 59) commitTime(hour, n);
              }
            }}
            onBlur={() => {
              if (minDraft !== null && minDraft !== '') {
                const clamped = Math.min(59, Math.max(0, Number(minDraft) || 0));
                commitTime(hour, clamped);
              }
              setMinDraft(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                stepMin(-1);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                stepMin(1);
              }
            }}
            className="my-0.5 w-12 rounded-lg border border-emerald-600/40 bg-emerald-500/10 py-0.5 text-center font-mono text-lg font-extrabold text-emerald-900 tabular-nums focus:border-emerald-600 focus:outline-none dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
          />
          <span className="text-[10px] font-medium text-stone-400/80 tabular-nums leading-none">
            {pad2(wrapMin(minute + 1))}
          </span>
          <button
            type="button"
            aria-label="เพิ่มนาที"
            onClick={() => stepMin(1)}
            className="flex h-5 w-full items-center justify-center text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="self-center pl-0.5 text-xs font-bold text-stone-500 dark:text-stone-400">
          น.
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
        {QUICK_PRESETS.map((preset) => {
          const active = value === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(preset)}
              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                active
                  ? 'bg-emerald-700 text-white shadow-2xs dark:bg-emerald-600'
                  : 'border border-stone-200 bg-white/80 text-stone-600 hover:border-emerald-400 hover:text-emerald-800 dark:border-stone-700 dark:bg-[#16201a] dark:text-stone-300 dark:hover:border-emerald-600'
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>
    </div>
  );
}
