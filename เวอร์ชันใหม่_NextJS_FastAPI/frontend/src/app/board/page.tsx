"use client";

import React from 'react';
import { MessageSquare } from 'lucide-react';
import AppShell from '../../components/AppShell';
import CommunityRosterPanel from '../../components/CommunityRosterPanel';
import FeedbackSurveySection from '../../components/FeedbackSurveySection';
import { useThungLom } from '../../context/ThungLomContext';

export default function CommunityBoardPage() {
  const { activeActor, setStatusBanner } = useThungLom();

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-900 text-white shadow-xs">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
                กระดานแลกเปลี่ยนองค์ความรู้ชุมชน
              </h1>
              <p className="text-xs text-[var(--ink-muted)]">
                แบ่งปันองค์ความรู้ ข้อซักถาม หรือแจ้งข่าวสารการเพาะปลูกภายในกลุ่มบ้านทุ่งล้อม ม.9
              </p>
            </div>
          </div>
        </div>

        <CommunityRosterPanel
          currentSession={activeActor}
          initialTab="FEED"
          hideTabBar
          onNotify={(msg) => setStatusBanner(msg)}
        />

        <FeedbackSurveySection />
      </div>
    </AppShell>
  );
}
