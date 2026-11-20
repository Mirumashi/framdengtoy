"use client";

import React from 'react';
import AppShell from '../../components/AppShell';
import VillageServicePinsPanel from '../../components/VillageServicePinsPanel';
import { useThungLom } from '../../context/ThungLomContext';

export default function VillagePinsPage() {
  const { activeActor, apiClient, setStatusBanner } = useThungLom();

  return (
    <AppShell>
      <VillageServicePinsPanel
        currentSession={activeActor}
        apiClient={apiClient}
        onNotify={(msg) => setStatusBanner(msg)}
      />
    </AppShell>
  );
}
