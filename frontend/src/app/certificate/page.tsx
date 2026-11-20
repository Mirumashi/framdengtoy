"use client";

import React from 'react';
import AppShell from '../../components/AppShell';
import SaleCertificatePanel from '../../components/SaleCertificatePanel';
import { useThungLom } from '../../context/ThungLomContext';

export default function CertificatePage() {
  const { activeActor, plots, activityLogs, setStatusBanner } = useThungLom();

  return (
    <AppShell>
      <SaleCertificatePanel
        currentSession={activeActor}
        plots={plots}
        activityLogs={activityLogs}
        onNotify={(msg) => setStatusBanner(msg)}
      />
    </AppShell>
  );
}
