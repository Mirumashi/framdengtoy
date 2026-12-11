"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { Camera, Check, FolderPlus, Lock, NotebookPen, StickyNote, X } from 'lucide-react';
import {
  ActorSession,
  CanonicalVisibilityMode,
  FarmPlot,
  FarmingActivityLog,
  HISTORY_VISIBILITY_META,
  NoteFolder,
  QuickNote,
  canManagePlot,
} from '../types/thunglom';
import { Button } from './ui/button';
import { Input, Textarea } from './ui/form-controls';

export type UnifiedCreateKind = 'LOG' | 'FOLDER' | 'NOTE' | 'PHOTO';

interface UnifiedChecklistCreateModalProps {
  open: boolean;
  initialKind: UnifiedCreateKind;
  lockedFolderId?: string;
  lockedFolderLabel?: string;
  onClose: () => void;
  activeActor: ActorSession;
  plots: FarmPlot[];
  noteFolders: NoteFolder[];
  activityLogs: FarmingActivityLog[];
  quickNotes: QuickNote[];
  onCreateLog: (payload: {
    plotId: string;
    stage: string;
    date: string;
    endDate?: string;
    title: string;
    note: string;
    done: boolean;
    isPublic: boolean;
    photoUrl?: string;
  }) => Promise<void>;
  onCreateFolder: (payload: {
    name: string;
    description: string;
    visibilityMode: CanonicalVisibilityMode;
    linkedPlotIds: string[];
  }) => Promise<boolean>;
  onCreateNote: (payload: {
    folderId: string;
    title: string;
    note: string;
    visibilityMode: CanonicalVisibilityMode;
    color?: string;
    photoUrl?: string;
  }) => Promise<boolean>;
  onAttachPhotoToLog: (logId: string, photoUrl: string) => Promise<void>;
  onAttachPhotoToNote: (noteId: string, photoUrl: string) => void;
}

const NOTE_COLOR_CHOICES = [
  { hex: '', label: 'ปกติ' },
  { hex: '#15803d', label: 'เขียว' },
  { hex: '#0284c7', label: 'ฟ้า' },
  { hex: '#d97706', label: 'ส้ม' },
  { hex: '#dc2626', label: 'แดง' },
  { hex: '#7c3aed', label: 'ม่วง' },
];

const RICE_STAGES = [
  'ระยะเตรียมดินและเพาะกล้า',
  'ระยะปักดำ',
  'ระยะแตกกอ',
  'ระยะตั้งท้องและออกรวง',
  'ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์',
  'บันทึกทั่วไป',
];

export default function UnifiedChecklistCreateModal({
  open,
  initialKind,
  lockedFolderId,
  lockedFolderLabel,
  onClose,
  activeActor,
  plots,
  noteFolders,
  activityLogs,
  quickNotes,
  onCreateLog,
  onCreateFolder,
  onCreateNote,
  onAttachPhotoToLog,
  onAttachPhotoToNote,
}: UnifiedChecklistCreateModalProps) {
  const [kind, setKind] = useState<UnifiedCreateKind>(initialKind);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const manageablePlots = useMemo(
    () => plots.filter((p) => !p.archived && canManagePlot(activeActor, p)),
    [plots, activeActor]
  );

  const myFolders = useMemo(
    () =>
      noteFolders.filter(
        (f) => !activeActor.memberId || f.ownerMemberId === activeActor.memberId
      ),
    [noteFolders, activeActor.memberId]
  );

  const isLockedToPlot = useMemo(
    () => Boolean(lockedFolderId && plots.some((p) => p.id === lockedFolderId)),
    [lockedFolderId, plots]
  );

  // LOG state
  const [logPlotId, setLogPlotId] = useState<string>('');
  const [logTitle, setLogTitle] = useState<string>('');
  const [logStage, setLogStage] = useState<string>('ระยะแตกกอ');
  const [logDate, setLogDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [logEndDate, setLogEndDate] = useState<string>('');
  const [logNote, setLogNote] = useState<string>('');
  const [logDone, setLogDone] = useState<boolean>(false);
  const [logIsPublic, setLogIsPublic] = useState<boolean>(true);
  const [logPhotoUrl, setLogPhotoUrl] = useState<string>('');

  // FOLDER state
  const [folderName, setFolderName] = useState<string>('');
  const [folderDesc, setFolderDesc] = useState<string>('');
  const [folderVisibility, setFolderVisibility] = useState<CanonicalVisibilityMode>('PRIVATE');
  const [folderLinkedPlotIds, setFolderLinkedPlotIds] = useState<string[]>([]);

  // NOTE state
  const [noteTitle, setNoteTitle] = useState<string>('');
  const [noteBody, setNoteBody] = useState<string>('');
  const [noteTargetFolderId, setNoteTargetFolderId] = useState<string>('');
  const [noteVisibility, setNoteVisibility] = useState<CanonicalVisibilityMode>('PRIVATE');
  const [noteColor, setNoteColor] = useState<string>('');
  const [notePhotoUrl, setNotePhotoUrl] = useState<string>('');

  // PHOTO state (เข้าบันทึก หรือ โน้ต เท่านั้น)
  const [photoTargetType, setPhotoTargetType] = useState<'LOG' | 'NOTE'>('LOG');
  const [photoTargetId, setPhotoTargetId] = useState<string>('');
  const [photoUrlInput, setPhotoUrlInput] = useState<string>('');

  const availableLogs = useMemo(() => {
    const filtered = lockedFolderId && isLockedToPlot
      ? activityLogs.filter((l) => l.plotId === lockedFolderId)
      : activityLogs;
    return filtered.filter((l) => {
      const p = plots.find((pl) => pl.id === l.plotId);
      return p ? canManagePlot(activeActor, p) : false;
    });
  }, [activityLogs, lockedFolderId, isLockedToPlot, plots, activeActor]);

  const availableNotes = useMemo(() => {
    const filtered = lockedFolderId
      ? quickNotes.filter((n) => n.folderId === lockedFolderId)
      : quickNotes;
    return filtered.filter(
      (n) => !activeActor.memberId || n.ownerMemberId === activeActor.memberId
    );
  }, [quickNotes, lockedFolderId, activeActor.memberId]);

  useEffect(() => {
    if (!open) return;
    setKind(initialKind);
    setErrorMsg(null);
    setSubmitting(false);

    if (lockedFolderId && isLockedToPlot) {
      setLogPlotId(lockedFolderId);
    } else if (manageablePlots.length > 0) {
      setLogPlotId((prev) =>
        manageablePlots.some((p) => p.id === prev) ? prev : manageablePlots[0].id
      );
    } else {
      setLogPlotId('');
    }

    setNoteTargetFolderId(lockedFolderId ?? '');
  }, [open, initialKind, lockedFolderId, isLockedToPlot, manageablePlots]);

  useEffect(() => {
    if (photoTargetType === 'LOG') {
      setPhotoTargetId((prev) =>
        availableLogs.some((l) => l.id === prev) ? prev : availableLogs[0]?.id ?? ''
      );
    } else {
      setPhotoTargetId((prev) =>
        availableNotes.some((n) => n.id === prev) ? prev : availableNotes[0]?.id ?? ''
      );
    }
  }, [photoTargetType, availableLogs, availableNotes]);

  if (!open) return null;

  const handleReadImageFile = (
    file: File | undefined,
    setter: (dataUrl: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (kind === 'LOG') {
        if (!logPlotId) {
          setErrorMsg('กรุณาเลือกแปลงนาที่จะเพิ่มบันทึก');
          return;
        }
        if (!logTitle.trim()) {
          setErrorMsg('กรุณากรอกชื่อกิจกรรมทำนา');
          return;
        }
        await onCreateLog({
          plotId: logPlotId,
          stage: logStage,
          date: logDate || new Date().toISOString().slice(0, 10),
          endDate: logEndDate && logEndDate >= logDate ? logEndDate : undefined,
          title: logTitle.trim(),
          note: logNote.trim(),
          done: logDone,
          isPublic: logIsPublic,
          photoUrl: logPhotoUrl.trim() || undefined,
        });
        setLogTitle('');
        setLogNote('');
        setLogEndDate('');
        setLogPhotoUrl('');
        onClose();
      } else if (kind === 'FOLDER') {
        if (!folderName.trim()) {
          setErrorMsg('กรุณากรอกชื่อแฟ้มก่อนกดสร้าง');
          return;
        }
        const ok = await onCreateFolder({
          name: folderName.trim(),
          description: folderDesc.trim(),
          visibilityMode: folderVisibility,
          linkedPlotIds: folderLinkedPlotIds,
        });
        if (ok) {
          setFolderName('');
          setFolderDesc('');
          setFolderLinkedPlotIds([]);
          onClose();
        }
      } else if (kind === 'NOTE') {
        if (!noteTitle.trim()) {
          setErrorMsg('กรุณากรอกหัวข้อโน้ต');
          return;
        }
        const ok = await onCreateNote({
          folderId: lockedFolderId ?? noteTargetFolderId,
          title: noteTitle.trim(),
          note: noteBody.trim(),
          visibilityMode: noteVisibility,
          color: noteColor || undefined,
          photoUrl: notePhotoUrl.trim() || undefined,
        });
        if (ok) {
          setNoteTitle('');
          setNoteBody('');
          setNoteColor('');
          setNotePhotoUrl('');
          onClose();
        }
      } else if (kind === 'PHOTO') {
        const cleanUrl = photoUrlInput.trim();
        if (!cleanUrl) {
          setErrorMsg('กรุณาเลือกรูปภาพหรือวางลิงก์รูปภาพ');
          return;
        }
        if (!photoTargetId) {
          setErrorMsg(
            photoTargetType === 'LOG'
              ? 'กรุณาเลือกบันทึกแปลงนาที่จะแปะรูป'
              : 'กรุณาเลือกโน้ตด่วนที่จะแปะรูป'
          );
          return;
        }
        if (photoTargetType === 'LOG') {
          await onAttachPhotoToLog(photoTargetId, cleanUrl);
        } else {
          onAttachPhotoToNote(photoTargetId, cleanUrl);
        }
        setPhotoUrlInput('');
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ key: UnifiedCreateKind; label: string; icon: React.ReactNode }> = [
    { key: 'LOG', label: 'บันทึก', icon: <NotebookPen className="h-4 w-4" /> },
    { key: 'FOLDER', label: 'แฟ้ม', icon: <FolderPlus className="h-4 w-4" /> },
    { key: 'NOTE', label: 'โน้ต', icon: <StickyNote className="h-4 w-4" /> },
    { key: 'PHOTO', label: 'แปะรูป', icon: <Camera className="h-4 w-4" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-end sm:items-center justify-center bg-black/55 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="สร้างรายการใหม่"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-2xl space-y-3.5 dark:border-stone-700 dark:bg-[#141c17]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-3 dark:border-stone-800">
          <div>
            <h3 className="font-heading text-base font-bold text-stone-950 dark:text-stone-100">
              สร้างรายการใหม่
            </h3>
            {lockedFolderId && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <Lock className="h-3 w-3" />
                <span>เพิ่มเข้า: {lockedFolderLabel || 'แฟ้มที่เลือก'}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างสร้างใหม่"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4-Way Type Selector (Min 44px touch targets) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label="เลือกประเภทที่ต้องการสร้าง">
          {tabs.map((tab) => {
            const active = kind === tab.key;
            const disabledInLocked = Boolean(lockedFolderId && tab.key === 'FOLDER');
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={disabledInLocked}
                onClick={() => {
                  setErrorMsg(null);
                  setKind(tab.key);
                }}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs sm:text-sm font-bold transition ${
                  active
                    ? 'border-emerald-700 bg-emerald-800 text-white shadow-xs'
                    : disabledInLocked
                    ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400 dark:border-stone-800 dark:bg-stone-900/40 dark:text-stone-600'
                    : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-emerald-50 hover:border-emerald-300 dark:border-stone-700 dark:bg-stone-900/60 dark:text-stone-200 dark:hover:bg-stone-800'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-sm">
          {kind === 'LOG' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  แปลงนาที่จะบันทึก *
                </label>
                <select
                  value={logPlotId}
                  disabled={isLockedToPlot}
                  onChange={(e) => setLogPlotId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 disabled:opacity-75 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                >
                  {manageablePlots.length === 0 ? (
                    <option value="">ไม่มีแปลงนาที่สามารถเพิ่มบันทึกได้</option>
                  ) : (
                    manageablePlots.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.riceVariety})
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  ชื่อกิจกรรมทำนา *
                </label>
                <Input
                  required
                  value={logTitle}
                  onChange={(e) => setLogTitle(e.target.value)}
                  placeholder="เช่น ใส่ปุ๋ยแต่งหน้า / สูบน้ำเข้านา / ตัดถอนพันธุ์ปน"
                  className="min-h-[44px]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                    ระยะการทำนา
                  </label>
                  <select
                    value={logStage}
                    onChange={(e) => setLogStage(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-xs sm:text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  >
                    {RICE_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                    วันที่ดำเนินการ
                  </label>
                  <Input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="min-h-[44px]"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  รายละเอียดเพิ่มเติม
                </label>
                <Textarea
                  rows={2}
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="บันทึกปริมาณปุ๋ย ต้นทุน หรือข้อสังเกตในแปลง..."
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 font-semibold text-stone-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={logDone}
                    onChange={(e) => setLogDone(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-400"
                  />
                  <span>ทำเสร็จแล้ว</span>
                </label>
                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 font-semibold text-stone-700 dark:text-stone-300">
                  <input
                    type="checkbox"
                    checked={logIsPublic}
                    onChange={(e) => setLogIsPublic(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-400"
                  />
                  <span>เปิดเผยตามสิทธิ์แปลง</span>
                </label>
                <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800">
                  <Camera className="h-3.5 w-3.5" />
                  <span>{logPhotoUrl ? 'เปลี่ยนรูปแนบ' : 'แนบรูป (ถ้ามี)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleReadImageFile(e.target.files?.[0], setLogPhotoUrl)}
                  />
                </label>
              </div>
            </>
          )}

          {kind === 'FOLDER' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  ชื่อแฟ้ม *
                </label>
                <Input
                  required
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  placeholder="เช่น บัญชีปุ๋ย-ยา ปี 2569 / แผนเก็บเกี่ยว"
                  className="min-h-[44px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  คำอธิบายแฟ้ม (ไม่บังคับ)
                </label>
                <Textarea
                  rows={2}
                  value={folderDesc}
                  onChange={(e) => setFolderDesc(e.target.value)}
                  placeholder="ระบุรายละเอียดของแฟ้มนี้..."
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  สิทธิ์การมองเห็น
                </label>
                <select
                  value={folderVisibility}
                  onChange={(e) => setFolderVisibility(e.target.value as CanonicalVisibilityMode)}
                  className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                >
                  {(['PRIVATE', 'GROUP_ONLY', 'PUBLIC'] as CanonicalVisibilityMode[]).map((mode) => (
                    <option key={mode} value={mode}>
                      {HISTORY_VISIBILITY_META[mode].shortLabel} — {HISTORY_VISIBILITY_META[mode].description}
                    </option>
                  ))}
                </select>
              </div>
              {manageablePlots.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-stone-700 dark:text-stone-300">
                    แนบแปลงนาเข้าแฟ้ม (เลือกได้)
                  </label>
                  <div className="max-h-32 overflow-y-auto space-y-1.5 rounded-xl border border-stone-200 p-2.5 dark:border-stone-700">
                    {manageablePlots.map((p) => {
                      const checked = folderLinkedPlotIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs text-stone-800 dark:text-stone-200"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setFolderLinkedPlotIds((prev) =>
                                e.target.checked
                                  ? [...prev, p.id]
                                  : prev.filter((id) => id !== p.id)
                              );
                            }}
                            className="h-4 w-4 rounded border-stone-400"
                          />
                          <span className="truncate font-semibold">{p.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {kind === 'NOTE' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  หัวข้อโน้ต *
                </label>
                <Input
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="เช่น นัดตรวจน้ำแปลงเหนือ / ซื้อปุ๋ย"
                  className="min-h-[44px]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                    เก็บไว้ที่
                  </label>
                  <select
                    value={lockedFolderId ?? noteTargetFolderId}
                    disabled={Boolean(lockedFolderId)}
                    onChange={(e) => setNoteTargetFolderId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-xs sm:text-sm text-stone-900 disabled:opacity-75 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  >
                    <option value="">อยู่นอกแฟ้มก่อน (Inbox)</option>
                    {myFolders.map((f) => (
                      <option key={f.id} value={f.id}>
                        แฟ้ม: {f.name}
                      </option>
                    ))}
                    {manageablePlots.map((p) => (
                      <option key={p.id} value={p.id}>
                        แปลง: {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                    สิทธิ์โน้ต
                  </label>
                  <select
                    value={noteVisibility}
                    onChange={(e) => setNoteVisibility(e.target.value as CanonicalVisibilityMode)}
                    className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-xs sm:text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                  >
                    {(['PRIVATE', 'GROUP_ONLY', 'PUBLIC'] as CanonicalVisibilityMode[]).map((mode) => (
                      <option key={mode} value={mode}>
                        {HISTORY_VISIBILITY_META[mode].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  รายละเอียดเพิ่มเติม (ไม่บังคับ)
                </label>
                <Textarea
                  rows={2}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="รายละเอียดโน้ต..."
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-stone-700 dark:text-stone-300">สี:</span>
                  {NOTE_COLOR_CHOICES.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      title={c.label}
                      aria-label={`สีโน้ต: ${c.label}`}
                      onClick={() => setNoteColor(c.hex)}
                      className={`h-8 w-8 rounded-full border-2 transition ${
                        noteColor === c.hex ? 'border-emerald-500 scale-110' : 'border-stone-300 dark:border-stone-600'
                      }`}
                      style={{ backgroundColor: c.hex || '#334155' }}
                    />
                  ))}
                </div>
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800">
                  <Camera className="h-4 w-4" />
                  <span>{notePhotoUrl ? 'เปลี่ยนรูปแนบ' : 'แนบรูปภาพ'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleReadImageFile(e.target.files?.[0], setNotePhotoUrl)}
                  />
                </label>
              </div>
            </>
          )}

          {kind === 'PHOTO' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  เลือกว่าจะแปะรูปเข้าที่ไหน
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPhotoTargetType('LOG')}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
                      photoTargetType === 'LOG'
                        ? 'border-emerald-700 bg-emerald-800 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
                    }`}
                  >
                    แปะเข้าบันทึกแปลงนา
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoTargetType('NOTE')}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
                      photoTargetType === 'NOTE'
                        ? 'border-emerald-700 bg-emerald-800 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-800 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
                    }`}
                  >
                    แปะเข้าโน้ตด่วน
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-stone-700 dark:text-stone-300">
                  {photoTargetType === 'LOG' ? 'เลือกรายการบันทึกแปลงนา *' : 'เลือกรายการโน้ตด่วน *'}
                </label>
                <select
                  value={photoTargetId}
                  onChange={(e) => setPhotoTargetId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3 text-xs sm:text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                >
                  {photoTargetType === 'LOG' ? (
                    availableLogs.length === 0 ? (
                      <option value="">ยังไม่มีบันทึกแปลงนาให้แปะรูป</option>
                    ) : (
                      availableLogs.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title} ({l.date})
                        </option>
                      ))
                    )
                  ) : availableNotes.length === 0 ? (
                    <option value="">ยังไม่มีโน้ตด่วนให้แปะรูป</option>
                  ) : (
                    availableNotes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  เลือกรูปจากเครื่อง / ถ่ายรูป หรือวางลิงก์รูปภาพ *
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-200">
                    <Camera className="h-4 w-4" />
                    <span>เลือกรูป / ถ่ายรูป</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => handleReadImageFile(e.target.files?.[0], setPhotoUrlInput)}
                    />
                  </label>
                  <Input
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="หรือวาง URL รูปภาพ..."
                    className="min-h-[44px] min-w-0 flex-1"
                  />
                </div>
                {photoUrlInput && (
                  <img
                    src={photoUrlInput}
                    alt="ตัวอย่างรูปที่จะแปะ"
                    className="max-h-36 w-full rounded-xl border border-stone-200 object-cover dark:border-stone-700"
                  />
                )}
              </div>
            </>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="min-h-[44px] rounded-xl px-4 text-sm"
            >
              ยกเลิก
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-xl px-5 text-sm font-bold"
            >
              <Check className="mr-1.5 h-4 w-4" />
              <span>
                {submitting
                  ? 'กำลังบันทึก...'
                  : kind === 'LOG'
                  ? 'เพิ่มบันทึก'
                  : kind === 'FOLDER'
                  ? 'สร้างแฟ้ม'
                  : kind === 'NOTE'
                  ? 'บันทึกโน้ต'
                  : 'แปะรูปภาพ'}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
