"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '../../components/AppShell';
import WeatherMarketPanel from '../../components/WeatherMarketPanel';
import { useThungLom } from '../../context/ThungLomContext';

export default function WeatherPage() {
  const router = useRouter();
  const { setStatusBanner } = useThungLom();

  const handleNavigateTab = (tab: string) => {
    const routeMap: Record<string, string> = {
      map: '/',
      pins: '/pins',
      community: '/community',
      checklists: '/checklists',
      weather: '/weather',
      certificate: '/smart-engine',
      'smart-engine': '/smart-engine',
    };
    router.push(routeMap[tab] ?? '/');
  };

  return (
    <AppShell>
      <WeatherMarketPanel
        onNavigateTab={handleNavigateTab}
        onNotify={(msg) => setStatusBanner(msg)}
      />
    </AppShell>
  );
}
