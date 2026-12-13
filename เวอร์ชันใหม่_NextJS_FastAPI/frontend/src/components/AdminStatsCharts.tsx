"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, MessageSquare, PieChart, Star } from 'lucide-react';
import { FarmPlot, IssueOrSystemFeedbackReport } from '../types/thunglom';
import {
  FEEDBACK_UPDATED_EVENT,
  SURVEY_FEATURE_OPTIONS,
  ServiceRatingEntry,
  SurveyResponseEntry,
  loadServiceRatings,
  loadSurveyResponses,
} from '../utils/feedbackStore';

interface AdminStatsChartsProps {
  plots: FarmPlot[];
  issueReports: IssueOrSystemFeedbackReport[];
}

function getPlotRaiValue(plot: FarmPlot): number {
  return (plot.rai || 0) + (plot.ngan || 0) / 4 + (plot.wah || 0) / 400;
}

const BAR_COLORS = [
  'bg-emerald-600 dark:bg-emerald-500',
  'bg-teal-600 dark:bg-teal-500',
  'bg-sky-600 dark:bg-sky-500',
  'bg-amber-500 dark:bg-amber-400',
  'bg-violet-600 dark:bg-violet-500',
  'bg-rose-500 dark:bg-rose-400',
];

export default function AdminStatsCharts({ plots, issueReports }: AdminStatsChartsProps) {
  const [ratings, setRatings] = useState<ServiceRatingEntry[]>([]);
  const [surveys, setSurveys] = useState<SurveyResponseEntry[]>([]);

  useEffect(() => {
    const sync = () => {
      setRatings(loadServiceRatings());
      setSurveys(loadSurveyResponses());
    };
    sync();
    window.addEventListener(FEEDBACK_UPDATED_EVENT, sync);
    return () => window.removeEventListener(FEEDBACK_UPDATED_EVENT, sync);
  }, []);

  const activePlots = useMemo(
    () => plots.filter((p) => !p.archived && p.memberId !== 'TL-GUEST-PUBLIC'),
    [plots]
  );

  const totalRai = useMemo(
    () => activePlots.reduce((sum, p) => sum + getPlotRaiValue(p), 0),
    [activePlots]
  );

  const approvalStats = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let rejected = 0;
    for (const p of activePlots) {
      if (p.approvalStatus === 'PENDING') pending += 1;
      else if (p.approvalStatus === 'REJECTED') rejected += 1;
      else approved += 1;
    }
    const total = activePlots.length || 1;
    return [
      { label: 'อนุมัติแล้ว', count: approved, pct: (approved / total) * 100, color: 'bg-emerald-600' },
      { label: 'รอตรวจสอบ', count: pending, pct: (pending / total) * 100, color: 'bg-amber-500' },
      { label: 'ไม่อนุมัติ', count: rejected, pct: (rejected / total) * 100, color: 'bg-rose-600' },
    ];
  }, [activePlots]);

  const varietyBreakdown = useMemo(() => {
    const map = new Map<string, { label: string; rai: number; count: number }>();
    for (const p of activePlots) {
      const key = p.riceVariety || 'ไม่ระบุพันธุ์';
      const cur = map.get(key) ?? { label: key, rai: 0, count: 0 };
      cur.rai += getPlotRaiValue(p);
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.rai - a.rai);
  }, [activePlots]);

  const maxVarietyRai = Math.max(1, ...varietyBreakdown.map((v) => v.rai));

  const issueStatusStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const issue of issueReports) {
      const status = issue.status || 'ไม่ระบุ';
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
    const total = issueReports.length || 1;
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count, pct: (count / total) * 100 }))
      .sort((a, b) => b.count - a.count);
  }, [issueReports]);

  const serviceAvgStats = useMemo(() => {
    const map = new Map<string, { name: string; sum: number; count: number }>();
    for (const r of ratings) {
      const cur = map.get(r.pinName) ?? { name: r.pinName, sum: 0, count: 0 };
      cur.sum += r.score;
      cur.count += 1;
      map.set(r.pinName, cur);
    }
    return Array.from(map.values())
      .map((item) => ({ ...item, avg: item.count > 0 ? item.sum / item.count : 0 }))
      .sort((a, b) => b.avg - a.avg);
  }, [ratings]);

  const overallRatingAvg = useMemo(() => {
    if (ratings.length === 0) return 0;
    return ratings.reduce((s, r) => s + r.score, 0) / ratings.length;
  }, [ratings]);

  const featureCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const opt of SURVEY_FEATURE_OPTIONS) map.set(opt, 0);
    for (const s of surveys) {
      map.set(s.favoriteFeature, (map.get(s.favoriteFeature) ?? 0) + 1);
    }
    const max = Math.max(1, ...Array.from(map.values()));
    return Array.from(map.entries()).map(([label, count]) => ({
      label,
      count,
      pct: (count / max) * 100,
    }));
  }, [surveys]);

  const approvedRate = activePlots.length
    ? Math.round((approvalStats[0].count / activePlots.length) * 100)
    : 0;

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-3.5">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">พื้นที่เพาะปลูกรวม</div>
          <div className="mt-1 font-heading text-xl font-bold text-emerald-800 dark:text-emerald-400">
            {totalRai.toFixed(1)} ไร่
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400">จาก {activePlots.length} แปลง (ไม่นับผู้เยี่ยมชม)</div>
        </div>
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-3.5">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">อัตราแปลงอนุมัติแล้ว</div>
          <div className="mt-1 font-heading text-xl font-bold text-emerald-800 dark:text-emerald-400">
            {approvedRate}%
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400">
            รอตรวจ {approvalStats[1].count} · ไม่อนุมัติ {approvalStats[2].count}
          </div>
        </div>
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-3.5">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">คะแนนบริการเฉลี่ย</div>
          <div className="mt-1 font-heading text-xl font-bold text-amber-600 dark:text-amber-400">
            ★ {overallRatingAvg.toFixed(1)} / 5
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400">จากทั้งหมด {ratings.length} รีวิว</div>
        </div>
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-3.5">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">ผลสำรวจระบบ</div>
          <div className="mt-1 font-heading text-xl font-bold text-sky-700 dark:text-sky-400">
            {surveys.length} ชุด
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400">
            เฉลี่ยความพึงพอใจ ★{' '}
            {(
              surveys.reduce((acc, s) => acc + s.satisfaction, 0) / Math.max(1, surveys.length)
            ).toFixed(1)}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 1. Rice Variety Area Bar Chart */}
        <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="font-heading text-sm font-bold text-stone-900 dark:text-stone-100">
              พื้นที่เพาะปลูกแยกตามพันธุ์ข้าว (ไร่)
            </h3>
          </div>
          {varietyBreakdown.length === 0 ? (
            <p className="text-xs text-stone-500">ยังไม่มีข้อมูลแปลงนา</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {varietyBreakdown.map((v, idx) => (
                <div key={v.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                      {v.label} ({v.count} แปลง)
                    </span>
                    <span className="shrink-0 font-bold text-stone-900 dark:text-stone-100">
                      {v.rai.toFixed(1)} ไร่
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                    <div
                      className={`h-full rounded-full transition-all ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                      style={{ width: `${Math.max(4, (v.rai / maxVarietyRai) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. Plot Approval Status & Issues Breakdown */}
        <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-4 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <PieChart className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h3 className="font-heading text-sm font-bold text-stone-900 dark:text-stone-100">
                สัดส่วนสถานะการอนุมัติแปลงนา
              </h3>
            </div>
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
              {approvalStats.map((s) =>
                s.count > 0 ? (
                  <div
                    key={s.label}
                    className={`${s.color} h-full transition-all`}
                    style={{ width: `${s.pct}%` }}
                    title={`${s.label}: ${s.count} แปลง (${s.pct.toFixed(0)}%)`}
                  />
                ) : null
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {approvalStats.map((s) => (
                <div key={s.label} className="rounded-lg bg-stone-50 dark:bg-stone-900/70 p-2 text-center">
                  <div className="font-bold text-stone-900 dark:text-stone-100">{s.count}</div>
                  <div className="text-[10.5px] text-stone-600 dark:text-stone-400">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-stone-100 dark:border-stone-800 pt-3 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-stone-800 dark:text-stone-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>สรุปสถานะปัญหาแจ้งเข้า ({issueReports.length} เรื่อง)</span>
            </div>
            {issueStatusStats.length === 0 ? (
              <p className="text-xs text-stone-500">ไม่มีรายการปัญหาในระบบ</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {issueStatusStats.map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-2">
                    <span className="text-stone-700 dark:text-stone-300">{item.label}</span>
                    <span className="font-bold text-stone-900 dark:text-stone-100">
                      {item.count} เรื่อง ({item.pct.toFixed(0)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 3. Service Ratings Chart */}
        <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-500" />
            <h3 className="font-heading text-sm font-bold text-stone-900 dark:text-stone-100">
              คะแนนเฉลี่ยบริการชุมชน (เต็ม 5 ดาว)
            </h3>
          </div>
          <div className="space-y-2.5 text-xs">
            {serviceAvgStats.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-stone-800 dark:text-stone-200">
                    {item.name}
                  </span>
                  <span className="shrink-0 font-bold text-amber-600 dark:text-amber-400">
                    ★ {item.avg.toFixed(1)} ({item.count})
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                  <div
                    className="h-full rounded-full bg-amber-400 dark:bg-amber-500 transition-all"
                    style={{ width: `${(item.avg / 5) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Survey Favorite Feature Chart & Recent Comments */}
        <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <h3 className="font-heading text-sm font-bold text-stone-900 dark:text-stone-100">
              เมนูที่สมาชิกชื่นชอบจากแบบสำรวจ
            </h3>
          </div>
          <div className="space-y-2 text-xs">
            {featureCounts.map((f) => (
              <div key={f.label} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-stone-700 dark:text-stone-300">{f.label}</span>
                  <span className="font-bold text-stone-900 dark:text-stone-100">{f.count} เสียง</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                  <div
                    className="h-full rounded-full bg-sky-500 dark:bg-sky-400 transition-all"
                    style={{ width: `${f.count > 0 ? Math.max(6, f.pct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {surveys.some((s) => s.suggestion) && (
            <div className="border-t border-stone-100 dark:border-stone-800 pt-3 space-y-1.5">
              <div className="text-[11px] font-bold text-stone-500 dark:text-stone-400">
                ข้อเสนอแนะล่าสุด
              </div>
              {surveys
                .filter((s) => s.suggestion)
                .slice(0, 3)
                .map((s) => (
                  <div
                    key={s.id}
                    className="rounded-lg bg-stone-50 dark:bg-stone-900/70 px-2.5 py-1.5 text-[11px] text-stone-700 dark:text-stone-300"
                  >
                    <span className="font-bold text-amber-600 dark:text-amber-400">★{s.satisfaction}</span>{' '}
                    “{s.suggestion}”
                    <span className="ml-1 text-stone-400">— {s.actorName}</span>
                  </div>
                ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
