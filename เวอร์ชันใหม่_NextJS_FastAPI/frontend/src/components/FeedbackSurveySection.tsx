"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, MessageSquarePlus, Star } from 'lucide-react';
import { useThungLom } from '../context/ThungLomContext';
import {
  FEEDBACK_UPDATED_EVENT,
  SURVEY_FEATURE_OPTIONS,
  ServiceRatingEntry,
  SurveyResponseEntry,
  loadServiceRatings,
  loadSurveyResponses,
  saveServiceRating,
  saveSurveyResponse,
} from '../utils/feedbackStore';

function StarPicker({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          aria-label={`${star} ดาว`}
          aria-pressed={value === star}
          className="rounded-md p-1 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <Star
            className={`h-6 w-6 ${
              star <= value
                ? 'fill-amber-400 text-amber-500'
                : 'text-stone-300 dark:text-stone-600'
            }`}
          />
        </button>
      ))}
      <span className="ml-1.5 text-xs font-bold text-stone-700 dark:text-stone-300">
        {value}/5
      </span>
    </div>
  );
}

export default function FeedbackSurveySection() {
  const { activeActor, servicePins, setStatusBanner } = useThungLom();
  const approvedPins = useMemo(
    () => servicePins.filter((p) => p.approvalStatus !== 'REJECTED'),
    [servicePins]
  );

  const [ratings, setRatings] = useState<ServiceRatingEntry[]>([]);
  const [surveys, setSurveys] = useState<SurveyResponseEntry[]>([]);

  const [selectedPinId, setSelectedPinId] = useState<string>('');
  const [ratingScore, setRatingScore] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState<string>('');

  const [surveyScore, setSurveyScore] = useState<number>(5);
  const [favoriteFeature, setFavoriteFeature] = useState<string>(SURVEY_FEATURE_OPTIONS[0]);
  const [suggestion, setSuggestion] = useState<string>('');

  useEffect(() => {
    const sync = () => {
      setRatings(loadServiceRatings());
      setSurveys(loadSurveyResponses());
    };
    sync();
    window.addEventListener(FEEDBACK_UPDATED_EVENT, sync);
    return () => window.removeEventListener(FEEDBACK_UPDATED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!selectedPinId && approvedPins.length > 0) {
      setSelectedPinId(approvedPins[0].id);
    }
  }, [approvedPins, selectedPinId]);

  const pinStats = useMemo(() => {
    const map = new Map<string, { name: string; sum: number; count: number }>();
    for (const r of ratings) {
      const existing = map.get(r.pinName) ?? { name: r.pinName, sum: 0, count: 0 };
      existing.sum += r.score;
      existing.count += 1;
      map.set(r.pinName, existing);
    }
    return Array.from(map.values())
      .map((item) => ({ ...item, avg: item.count > 0 ? item.sum / item.count : 0 }))
      .sort((a, b) => b.avg - a.avg);
  }, [ratings]);

  const handleSubmitRating = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPin = approvedPins.find((p) => p.id === selectedPinId) ?? approvedPins[0];
    if (!targetPin) {
      setStatusBanner('ยังไม่มีจุดบริการให้คะแนนในขณะนี้');
      return;
    }
    const next = saveServiceRating({
      pinId: targetPin.id,
      pinName: targetPin.name,
      score: ratingScore,
      comment: ratingComment.trim(),
      actorName: activeActor.name,
    });
    setRatings(next);
    setRatingComment('');
    setRatingScore(5);
    setStatusBanner(`ส่งคะแนน ${ratingScore} ดาวให้ "${targetPin.name}" เรียบร้อยแล้ว`);
  };

  const handleSubmitSurvey = (e: React.FormEvent) => {
    e.preventDefault();
    const next = saveSurveyResponse({
      satisfaction: surveyScore,
      favoriteFeature,
      suggestion: suggestion.trim(),
      actorName: activeActor.name,
    });
    setSurveys(next);
    setSuggestion('');
    setSurveyScore(5);
    setStatusBanner('บันทึกคำตอบแบบสำรวจความพึงพอใจเรียบร้อย ขอบคุณครับ');
  };

  const avgSatisfaction = useMemo(() => {
    if (surveys.length === 0) return 0;
    return surveys.reduce((acc, s) => acc + s.satisfaction, 0) / surveys.length;
  }, [surveys]);

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* 1. ให้คะแนนบริการชุมชน */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
            <Star className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-heading text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
              ให้คะแนนบริการชุมชน
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              ประเมินโรงสี รถไถ รถดูดข้าว และศูนย์คัดแยก เพื่อช่วยปรับปรุงบริการของกลุ่ม
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitRating} className="space-y-3 text-xs">
          <div>
            <label
              htmlFor="rating-pin-select"
              className="mb-1 block font-bold text-stone-700 dark:text-stone-300"
            >
              เลือกจุดบริการ
            </label>
            <select
              id="rating-pin-select"
              value={selectedPinId}
              onChange={(e) => setSelectedPinId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
            >
              {approvedPins.map((pin) => (
                <option key={pin.id} value={pin.id}>
                  {pin.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 font-bold text-stone-700 dark:text-stone-300">คะแนนความพึงพอใจ</div>
            <StarPicker value={ratingScore} onChange={setRatingScore} label="คะแนนบริการชุมชน" />
          </div>

          <div>
            <label
              htmlFor="rating-comment-input"
              className="mb-1 block font-bold text-stone-700 dark:text-stone-300"
            >
              ความคิดเห็นเพิ่มเติม (ไม่บังคับ)
            </label>
            <textarea
              id="rating-comment-input"
              rows={2}
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder="เช่น ทำงานรวดเร็ว ราคาเป็นธรรม..."
              className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
            />
          </div>

          <button
            type="submit"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 transition"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>ส่งคะแนนบริการ</span>
          </button>
        </form>

        {pinStats.length > 0 && (
          <div className="border-t border-stone-100 dark:border-stone-800 pt-3 space-y-2">
            <div className="text-[11px] font-bold text-stone-600 dark:text-stone-400">
              คะแนนเฉลี่ยปัจจุบัน ({ratings.length} รีวิว · รวมตัวอย่างเริ่มต้น)
            </div>
            <div className="space-y-1.5">
              {pinStats.slice(0, 4).map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-2 rounded-lg bg-stone-50 dark:bg-stone-900/70 px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate font-semibold text-stone-800 dark:text-stone-200">
                    {item.name}
                  </span>
                  <span className="shrink-0 font-bold text-amber-600 dark:text-amber-400">
                    ★ {item.avg.toFixed(1)} ({item.count})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. แบบสำรวจความพึงพอใจระบบ */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141a16] p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-heading text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                แบบสำรวจความพึงพอใจระบบ
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-400">
                ช่วยบอกสิ่งที่ใช้งานได้ดีและสิ่งที่อยากให้กลุ่มเพิ่มต่อไป
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
            เฉลี่ย ★ {avgSatisfaction.toFixed(1)}
          </span>
        </div>

        <form onSubmit={handleSubmitSurvey} className="space-y-3 text-xs">
          <div>
            <div className="mb-1 font-bold text-stone-700 dark:text-stone-300">
              1. ความพึงพอใจต่อการใช้งานระบบโดยรวม
            </div>
            <StarPicker value={surveyScore} onChange={setSurveyScore} label="ความพึงพอใจระบบโดยรวม" />
          </div>

          <div>
            <div className="mb-1.5 font-bold text-stone-700 dark:text-stone-300">
              2. เมนูที่ช่วยงานท่านได้มากที่สุด
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SURVEY_FEATURE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFavoriteFeature(opt)}
                  aria-pressed={favoriteFeature === opt}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    favoriteFeature === opt
                      ? 'border-emerald-700 bg-emerald-900 text-white'
                      : 'border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="survey-suggestion-input"
              className="mb-1 block font-bold text-stone-700 dark:text-stone-300"
            >
              3. ข้อเสนอแนะเพิ่มเติม (ไม่บังคับ)
            </label>
            <textarea
              id="survey-suggestion-input"
              rows={2}
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              placeholder="อยากให้เพิ่มข้อมูลหรือปรับปุ่มไหนให้ใช้ง่ายขึ้น..."
              className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
            />
          </div>

          <button
            type="submit"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 transition"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>ส่งแบบสำรวจ</span>
          </button>
        </form>

        <div className="border-t border-stone-100 dark:border-stone-800 pt-3 text-[11px] text-stone-500 dark:text-stone-400">
          มีคำตอบสะสม {surveys.length} ชุด (ข้อมูลถูกเก็บในเบราว์เซอร์นี้และแสดงผลในกราฟหน้าตรวจงานทันที)
        </div>
      </div>
    </section>
  );
}
