"use client";

import React, { useState } from 'react';
import { Check, Clock, Plus } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { WorkflowCustomStep } from '../types/thunglom';

interface WorkflowStepListProps {
  steps: WorkflowCustomStep[];
  canEdit?: boolean;
  compact?: boolean;
  onAddStep?: (title: string, reason?: string) => Promise<void> | void;
  onToggleStepStatus?: (stepId: string, nextStatus: WorkflowCustomStep['status']) => Promise<void> | void;
}

export default function WorkflowStepList({
  steps,
  canEdit = false,
  compact = false,
  onAddStep,
  onToggleStepStatus,
}: WorkflowStepListProps) {
  const prefersReducedMotion = useReducedMotion();
  const [showAll, setShowAll] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const visibleSteps = compact && !showAll && steps.length > 2 ? steps.slice(-2) : steps;

  return (
    <div className="space-y-2 text-xs">
      {steps.length > 0 && (
        <div className="space-y-1.5">
          {visibleSteps.map((step) => {
            const isDone = step.status === 'DONE';
            const isActive = step.status === 'IN_PROGRESS';
            return (
              <div
                key={step.id}
                className={`flex items-start justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                  isDone
                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/60 dark:bg-emerald-950/30'
                    : isActive
                    ? 'border-amber-300 bg-amber-50/60 dark:border-amber-700/60 dark:bg-amber-950/30'
                    : 'border-stone-200 bg-stone-50 dark:border-stone-700 dark:bg-stone-900/40'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2">
                  <span
                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      isDone
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : isActive
                        ? `border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300 ${
                            !prefersReducedMotion ? 'animate-pulse' : ''
                          }`
                        : 'border-stone-300 bg-white text-stone-400 dark:border-stone-600 dark:bg-stone-800'
                    }`}
                  >
                    {isDone ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-stone-900 dark:text-stone-100">{step.title}</div>
                    {step.reason && (
                      <p className="text-[11px] text-stone-600 dark:text-stone-300">{step.reason}</p>
                    )}
                    {step.createdBy && (
                      <div className="text-[10px] text-stone-500 dark:text-stone-400">
                        โดย {step.createdBy}
                      </div>
                    )}
                  </div>
                </div>
                {canEdit && onToggleStepStatus && (
                  <button
                    type="button"
                    onClick={() => {
                      const next: WorkflowCustomStep['status'] =
                        step.status === 'PENDING'
                          ? 'IN_PROGRESS'
                          : step.status === 'IN_PROGRESS'
                          ? 'DONE'
                          : 'PENDING';
                      void onToggleStepStatus(step.id, next);
                    }}
                    className="shrink-0 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[10px] font-bold text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                  >
                    {isDone ? 'ทำเสร็จแล้ว' : isActive ? 'กำลังทำ ↻' : 'รอดำเนินการ'}
                  </button>
                )}
              </div>
            );
          })}
          {compact && steps.length > 2 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-[11px] font-bold text-emerald-800 hover:underline dark:text-emerald-300"
            >
              {showAll ? 'ย่อขั้นตอน' : `ดูทั้งหมด (${steps.length} ขั้นตอน)`}
            </button>
          )}
        </div>
      )}

      {canEdit && onAddStep && (
        <div>
          {!isFormOpen ? (
            <button
              type="button"
              onClick={() => setIsFormOpen(true)}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-emerald-700/40 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-bold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-600/40 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>เพิ่มขั้นตอน</span>
            </button>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!titleInput.trim()) return;
                setIsSaving(true);
                try {
                  await onAddStep(titleInput.trim(), reasonInput.trim());
                  setTitleInput('');
                  setReasonInput('');
                  setIsFormOpen(false);
                } finally {
                  setIsSaving(false);
                }
              }}
              className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5 space-y-2 dark:border-emerald-800/60 dark:bg-emerald-950/30"
            >
              <input
                type="text"
                required
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="ชื่อขั้นตอนเพิ่มเติม เช่น รอทีมชลประทานลงพื้นที่..."
                className="h-8 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
              <input
                type="text"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="หมายเหตุ / สาเหตุ (ไม่บังคับ)..."
                className="h-8 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !titleInput.trim()}
                  className="rounded-lg bg-emerald-800 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
                >
                  {isSaving ? 'กำลังบันทึก...' : 'เพิ่มขั้นตอน'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
