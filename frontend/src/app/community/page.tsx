"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '../../components/AppShell';
import CommunityRosterPanel from '../../components/CommunityRosterPanel';
import { useThungLom } from '../../context/ThungLomContext';

export default function CommunityPage() {
  const router = useRouter();
  const { activeActor, setStatusBanner } = useThungLom();

  return (
    <AppShell>
      <CommunityRosterPanel
        currentSession={activeActor}
        onOpenCertificate={(memberLabel) => {
          setStatusBanner(`เปิดใบรับรองประวัติการเพาะปลูกข้าวสำหรับ: ${memberLabel}`);
          router.push('/smart-engine');
        }}
        onNotify={(msg) => setStatusBanner(msg)}
      />
    </AppShell>
  );
}
