"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, CheckCircle2, Clock, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import AppShell from '../../components/AppShell';
import NotificationMascot, { MascotPose } from '../../components/NotificationMascot';
import { useThungLom } from '../../context/ThungLomContext';
import {
  API_BASE_URL,
  buildActorHeaders,
  canViewMapIssueAlert,
} from '../../types/thunglom';

type NotificationBucket = 'ACTION_REQUIRED' | 'IN_PROGRESS' | 'DONE';

interface NotificationItem {
  id: string;
  bucket: NotificationBucket;
  eventType: string;
  actorName: string;
  title: string;
  body: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  linkPath: string;
  isRead: boolean;
  createdAt: string;
  localOnly?: boolean;
}

const READ_LOCAL_KEY = 'thunglom_read_local_notifications_v1';

function loadReadLocalIds(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(READ_LOCAL_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function saveReadLocalIds(map: Record<string, boolean>) {
  try {
    window.localStorage.setItem(READ_LOCAL_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function formatThaiTime(iso: string): string {
  if (!iso) return 'ไม่ระบุเวลา';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function normalizeBucket(raw?: string): NotificationBucket {
  const k = (raw || '').toUpperCase();
  if (k === 'ACTION_REQUIRED') return 'ACTION_REQUIRED';
  if (k === 'DONE') return 'DONE';
  return 'IN_PROGRESS';
}

export default function NotificationsCenterPage() {
  const { activeActor, plots, issueReports, servicePins, handleSelectPlot } = useThungLom();
  const [serverItems, setServerItems] = useState<NotificationItem[]>([]);
  const [serverOnline, setServerOnline] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [readLocalMap, setReadLocalMap] = useState<Record<string, boolean>>({});
  const [bucketFilter, setBucketFilter] = useState<'ALL' | NotificationBucket>('ALL');

  const isGuest =
    !activeActor ||
    activeActor.memberId === 'TL-GUEST-PUBLIC' ||
    String(activeActor.role) === 'PUBLIC';
  const canReviewPlots = ['MEMBER', 'PRESIDENT', 'VICE_PRESIDENT', 'ADMIN'].includes(
    activeActor.role
  );

  useEffect(() => {
    setReadLocalMap(loadReadLocalIds());
  }, []);

  const fetchServerNotifications = useCallback(async () => {
    if (isGuest) {
      setServerItems([]);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/notifications`, {
        headers: buildActorHeaders(activeActor),
      });
      if (!res.ok) {
        setServerOnline(false);
        setServerItems([]);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setServerOnline(true);
        setServerItems(
          data.map((row) => ({
            id: String(row.id),
            bucket: normalizeBucket(row.bucket),
            eventType: String(row.event_type || 'GENERAL'),
            actorName: String(row.actor_name || 'ระบบ'),
            title: String(row.title || 'แจ้งเตือน'),
            body: String(row.body || ''),
            targetType: String(row.target_type || ''),
            targetId: String(row.target_id || ''),
            targetLabel: String(row.target_label || ''),
            linkPath: String(row.link_path || '/'),
            isRead: Boolean(row.is_read),
            createdAt: String(row.created_at || ''),
            localOnly: false,
          }))
        );
      }
    } catch {
      setServerOnline(false);
    } finally {
      setIsLoading(false);
    }
  }, [activeActor, isGuest]);

  useEffect(() => {
    void fetchServerNotifications();
  }, [fetchServerNotifications]);

  // สร้างรายการแจ้งเตือนที่สังเคราะห์จากสถานะจริงฝั่งเครื่อง (เคารพสิทธิ์ 3 ขั้นเดิมอย่างเคร่งครัด)
  const localDerivedItems = useMemo<NotificationItem[]>(() => {
    if (isGuest) return [];
    const list: NotificationItem[] = [];

    // 1. แปลงนารออนุมัติ / ไม่อนุมัติ
    for (const plot of plots) {
      if (plot.archived) continue;
      const isMine =
        plot.memberId === activeActor.memberId || plot.userId === activeActor.userId;
      if (plot.approvalStatus === 'PENDING' && canReviewPlots && !isMine) {
        const id = `local-plot-pending-${plot.id}`;
        list.push({
          id,
          bucket: 'ACTION_REQUIRED',
          eventType: 'PLOT_PENDING',
          actorName: plot.ownerName,
          title: `ขออนุมัติแปลงนา: ${plot.name}`,
          body: plot.pendingEditReason || 'มีการสร้างหรือแก้ไขขอบเขตแปลงนาใหม่ รอตรวจสอบ',
          targetType: 'PLOT',
          targetId: plot.id,
          targetLabel: plot.name,
          linkPath: '/reports',
          isRead: Boolean(readLocalMap[id]),
          createdAt: plot.approvedAt || new Date().toISOString(),
          localOnly: !serverOnline,
        });
      }
      if (plot.approvalStatus === 'REJECTED' && (isMine || canReviewPlots)) {
        const id = `local-plot-rejected-${plot.id}`;
        list.push({
          id,
          bucket: isMine ? 'ACTION_REQUIRED' : 'IN_PROGRESS',
          eventType: 'PLOT_REJECTED',
          actorName: plot.approvedBy || 'ผู้ตรวจ',
          title: `ต้องแก้แปลงนา: ${plot.name}`,
          body: plot.pendingEditReason || 'แปลงนาไม่ผ่านการอนุมัติ กรุณาแก้ไขแล้วส่งใหม่',
          targetType: 'PLOT',
          targetId: plot.id,
          targetLabel: plot.name,
          linkPath: '/',
          isRead: Boolean(readLocalMap[id]),
          createdAt: plot.approvedAt || new Date().toISOString(),
          localOnly: !serverOnline,
        });
      }
    }

    // 2. เรื่องแจ้งปัญหาที่ผู้ใช้มีสิทธิ์เห็นเท่านั้น
    for (const iss of issueReports) {
      const plot = plots.find((p) => p.id === iss.plotId);
      if (!canViewMapIssueAlert(activeActor, iss, plot)) continue;
      const isDone = iss.status === 'แก้ไขแล้ว' || iss.workflowStage === 'RESOLVED';
      const id = `local-issue-${iss.id}-${iss.status}`;
      list.push({
        id,
        bucket: isDone
          ? 'DONE'
          : iss.status === 'รอดำเนินการ' && canReviewPlots
          ? 'ACTION_REQUIRED'
          : 'IN_PROGRESS',
        eventType: 'ISSUE_STAGE',
        actorName: iss.ownerName || 'สมาชิก',
        title: isDone
          ? `แก้ไขปัญหาเรียบร้อย: ${iss.plotName || iss.issueType}`
          : `เรื่องแจ้งปัญหา: ${iss.plotName || iss.issueType} (${iss.status})`,
        body: iss.detail || iss.solution || '',
        targetType: 'ISSUE',
        targetId: iss.id,
        targetLabel: iss.plotName || iss.issueType,
        linkPath: '/reports',
        isRead: Boolean(readLocalMap[id]),
        createdAt: iss.updatedAt || iss.date || new Date().toISOString(),
        localOnly: !serverOnline,
      });
    }

    // 3. หมุดบริการรออนุมัติ (เฉพาะผู้มีสิทธิ์ตรวจ)
    if (canReviewPlots) {
      for (const pin of servicePins) {
        if (pin.approvalStatus !== 'PENDING') continue;
        const id = `local-pin-pending-${pin.id}`;
        list.push({
          id,
          bucket: 'ACTION_REQUIRED',
          eventType: 'PIN_PENDING',
          actorName: pin.createdBy || 'สมาชิก',
          title: `หมุดบริการรออนุมัติ: ${pin.name}`,
          body: pin.description || 'มีการเพิ่มหรือแก้ไขหมุดบริการชุมชนใหม่',
          targetType: 'PIN',
          targetId: pin.id,
          targetLabel: pin.name,
          linkPath: '/admin',
          isRead: Boolean(readLocalMap[id]),
          createdAt: new Date().toISOString(),
          localOnly: !serverOnline,
        });
      }
    }

    return list;
  }, [activeActor, canReviewPlots, isGuest, issueReports, plots, readLocalMap, serverOnline, servicePins]);

  const allItems = useMemo(() => {
    const merged = [...serverItems, ...localDerivedItems];
    return merged.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [localDerivedItems, serverItems]);

  const actionItems = allItems.filter((i) => i.bucket === 'ACTION_REQUIRED');
  const inProgressItems = allItems.filter((i) => i.bucket === 'IN_PROGRESS');
  const doneItems = allItems.filter((i) => i.bucket === 'DONE');

  const unreadActionCount = actionItems.filter((i) => !i.isRead).length;
  const unreadDoneCount = doneItems.filter((i) => !i.isRead).length;
  const todayIso = new Date().toISOString().slice(0, 10);
  const doneReadTodayCount = doneItems.filter(
    (i) => i.isRead && (!i.createdAt || i.createdAt.slice(0, 10) === todayIso)
  ).length;

  const mascotPose: MascotPose =
    unreadActionCount > 0 || actionItems.length > 0
      ? 'CALLING'
      : inProgressItems.length > 0
      ? 'WRITING'
      : doneItems.length > 0 && unreadDoneCount === 0
      ? 'SMILING'
      : 'RESTING';

  const handleMarkRead = async (item: NotificationItem) => {
    if (item.id.startsWith('local-')) {
      const next = { ...readLocalMap, [item.id]: true };
      setReadLocalMap(next);
      saveReadLocalIds(next);
      return;
    }
    setServerItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, isRead: true } : x))
    );
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/notifications/${item.id}/read`, {
        method: 'POST',
        headers: buildActorHeaders(activeActor),
      });
      if (!res.ok) setServerOnline(false);
    } catch {
      setServerOnline(false);
    }
  };

  const handleMarkAllRead = async () => {
    const nextLocal = { ...readLocalMap };
    for (const item of localDerivedItems) {
      nextLocal[item.id] = true;
    }
    setReadLocalMap(nextLocal);
    saveReadLocalIds(nextLocal);
    setServerItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
    try {
      await fetch(`${API_BASE_URL}/api/v1/notifications/read-all`, {
        method: 'POST',
        headers: buildActorHeaders(activeActor),
      });
    } catch {
      setServerOnline(false);
    }
  };

  const visibleItems =
    bucketFilter === 'ALL'
      ? allItems
      : allItems.filter((item) => item.bucket === bucketFilter);

  const renderBucketSection = (
    title: string,
    items: NotificationItem[],
    accentClass: string,
    icon: React.ReactNode
  ) => (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="font-heading text-sm font-bold text-stone-900 dark:text-stone-100">
            {title}
          </h2>
          <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${accentClass}`}>
            {items.length}
          </span>
        </div>
      </div>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/40 px-4 py-5 text-center text-xs text-stone-500 dark:text-stone-400">
          ไม่มีรายการในกองนี้
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border p-3.5 text-xs transition ${
                item.isRead
                  ? 'border-stone-200 dark:border-stone-800 bg-white/70 dark:bg-[#141a16]/70 opacity-85'
                  : 'border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#141a16] shadow-2xs'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!item.isRead && (
                      <span className="h-2 w-2 rounded-full bg-rose-600 shrink-0" aria-label="ยังไม่อ่าน" />
                    )}
                    <span className="font-bold text-stone-900 dark:text-stone-100">{item.title}</span>
                    {item.localOnly && (
                      <span className="rounded-full border border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                        ยังอยู่แค่เครื่องนี้
                      </span>
                    )}
                  </div>
                  {item.body && (
                    <p className="text-[11.5px] text-stone-600 dark:text-stone-400 leading-relaxed">
                      {item.body}
                    </p>
                  )}
                  <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                    โดย <strong className="text-stone-700 dark:text-stone-300">{item.actorName}</strong>
                    {item.targetLabel ? ` • ${item.targetLabel}` : ''}
                    {' • '}
                    {formatThaiTime(item.createdAt)}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(item)}
                      className="min-h-9 rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2.5 py-1 text-[11px] font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700"
                    >
                      ทำเครื่องหมายว่าอ่านแล้ว
                    </button>
                  )}
                  <Link
                    href={item.linkPath}
                    onClick={() => {
                      void handleMarkRead(item);
                      if (item.targetType === 'PLOT') {
                        const targetPlot = plots.find((p) => p.id === item.targetId);
                        if (targetPlot) handleSelectPlot(targetPlot);
                      }
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-900"
                  >
                    <span>เปิดดู</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <AppShell>
      <div className="space-y-4">
        {/* Header + 4-Pose Mascot (ONLY inside Notification Center header, never on map) */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-900 text-white shadow-xs">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-lg font-bold text-stone-900 dark:text-stone-100 sm:text-xl">
                หน้าแจ้งเตือนรวม
              </h1>
              <p className="text-xs text-stone-600 dark:text-stone-400">
                รวมเรื่องที่คุณมีสิทธิ์เห็น เรียงจากใหม่ไปเก่า กดอ่านแล้วยังย้อนดูประวัติได้
              </p>
            </div>
          </div>

          <NotificationMascot
            pose={mascotPose}
            actionCount={actionItems.length}
            inProgressCount={inProgressItems.length}
            doneReadCount={doneReadTodayCount || doneItems.length}
          />
        </div>

        {!serverOnline && !isGuest && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              เชื่อมต่อเซิร์ฟเวอร์แจ้งเตือนไม่สำเร็จในขณะนี้ รายการบางส่วนแสดงป้าย{' '}
              <strong>&ldquo;ยังอยู่แค่เครื่องนี้&rdquo;</strong> จนกว่าจะซิงก์กับหลังบ้าน
            </span>
          </div>
        )}

        {isGuest ? (
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-8 text-center text-sm text-stone-600 dark:text-stone-400">
            กรุณาเข้าสู่ระบบเพื่อดูแจ้งเตือนของคุณ ผู้เยี่ยมชมจะไม่เห็นข้อมูลเรื่องแจ้งปัญหาหรือแปลงที่ยังไม่อนุมัติ
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                {(
                  [
                    ['ALL', `ทั้งหมด (${allItems.length})`],
                    ['ACTION_REQUIRED', `รอคุณทำ (${actionItems.length})`],
                    ['IN_PROGRESS', `กำลังเดินเรื่อง (${inProgressItems.length})`],
                    ['DONE', `เรียบร้อย (${doneItems.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBucketFilter(key)}
                    className={`min-h-10 rounded-lg px-3 py-1.5 transition ${
                      bucketFilter === key
                        ? 'bg-emerald-900 text-white'
                        : 'border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchServerNotifications()}
                  disabled={isLoading}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>รีเฟรช</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleMarkAllRead()}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 px-3 py-1.5 text-xs font-bold text-white dark:text-stone-900 hover:opacity-90"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>อ่านทั้งหมด</span>
                </button>
              </div>
            </div>

            <div className="space-y-6">
              {(bucketFilter === 'ALL' || bucketFilter === 'ACTION_REQUIRED') &&
                renderBucketSection(
                  'รอคุณทำ',
                  visibleItems.filter((i) => i.bucket === 'ACTION_REQUIRED'),
                  'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
                  <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                )}
              {(bucketFilter === 'ALL' || bucketFilter === 'IN_PROGRESS') &&
                renderBucketSection(
                  'กำลังเดินเรื่อง',
                  visibleItems.filter((i) => i.bucket === 'IN_PROGRESS'),
                  'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200',
                  <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                )}
              {(bucketFilter === 'ALL' || bucketFilter === 'DONE') &&
                renderBucketSection(
                  'เรียบร้อย',
                  visibleItems.filter((i) => i.bucket === 'DONE'),
                  'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
