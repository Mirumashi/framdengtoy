"use client";

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileCheck2,
  Layers,
  MapPin,
  Move,
  Plus,
  Redo2,
  Search,
  SlidersHorizontal,
  Store,
  Trash2,
  Undo2,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import VillageServicePinsPanel from '../components/VillageServicePinsPanel';
import { useThungLom } from '../context/ThungLomContext';

const InteractiveSatelliteMap = dynamic(
  () => import('../components/InteractiveSatelliteMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full items-center justify-center rounded-lg border border-[#dde0d8] bg-[#f1f2ec] text-sm font-medium text-[#4a554c]">
        กำลังโหลดแผนที่ดาวเทียมและแปลงนาของสมาชิกทุกท่าน...
      </div>
    ),
  }
);

type InspectorTab = 'list' | 'edit';
type IndexViewMode = 'plots-map' | 'service-pins';

export default function SatelliteMapWorkspacePage() {
  const {
    apiClient,
    activeActor,
    plots,
    selectedPlot,
    hasEditPermission,
    handleSelectPlot,
    setStatusBanner,
    undoCount,
    redoCount,
    handleAddVertexPin,
    handleAddVertexAtLatLng,
    handleInsertVertexAt,
    handleMoveVertex,
    handleDeleteVertexAt,
    handleRemoveLastPin,
    handleShiftFrame,
    handleUndoPin,
    handleRedoPin,
    handleCreateNewPlot,
    handleCreateNewPlotWithPoints,
    handleSaveManualSize,
    handleUpdatePlotColor,
  } = useThungLom();

  const PRESET_PLOT_COLORS = [
    '#059669',
    '#2563eb',
    '#d97706',
    '#7c3aed',
    '#e11d48',
    '#0d9488',
    '#ea580c',
    '#16a34a',
  ];

  const adjustQuickRaiNgan = (dRai: number, dNgan: number) => {
    let totalNgan = manualRai * 4 + manualNgan + dRai * 4 + dNgan;
    if (totalNgan < 0) totalNgan = 0;
    setManualRai(Math.floor(totalNgan / 4));
    setManualNgan(totalNgan % 4);
  };

  const [viewMode, setViewMode] = useState<IndexViewMode>('plots-map');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('list');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAddPlotForm, setShowAddPlotForm] = useState<boolean>(false);

  const [newPlotName, setNewPlotName] = useState<string>('');
  const [newPlotVariety, setNewPlotVariety] = useState<string>('KDML105');

  const [manualRai, setManualRai] = useState<number>(selectedPlot.rai);
  const [manualNgan, setManualNgan] = useState<number>(selectedPlot.ngan);
  const [manualWah, setManualWah] = useState<number>(selectedPlot.wah);
  const [lockFrameOnManualSize, setLockFrameOnManualSize] = useState<boolean>(
    selectedPlot.lockFrameOnManualSize ?? true
  );
  const [manualSizeNote, setManualSizeNote] = useState<string>(
    selectedPlot.manualSizeNote ?? ''
  );

  useEffect(() => {
    setManualRai(selectedPlot.rai);
    setManualNgan(selectedPlot.ngan);
    setManualWah(selectedPlot.wah);
    setLockFrameOnManualSize(selectedPlot.lockFrameOnManualSize ?? true);
    setManualSizeNote(selectedPlot.manualSizeNote ?? '');
  }, [selectedPlot]);

  // สรุปตัวเลขภาพรวม (Editorial KPI Strip)
  const kpiSummary = useMemo(() => {
    const totalRai = plots.reduce((acc, p) => acc + p.decimalRai, 0);
    const myPlots = plots.filter(
      (p) => p.memberId === activeActor.memberId || p.userId === activeActor.userId
    );
    const myRai = myPlots.reduce((acc, p) => acc + p.decimalRai, 0);
    const uniqueOwners = new Set(plots.map((p) => p.memberId)).size;
    return {
      totalPlots: plots.length,
      totalRai: totalRai.toFixed(2),
      myPlotsCount: myPlots.length,
      myRai: myRai.toFixed(2),
      uniqueOwners,
    };
  }, [plots, activeActor.memberId, activeActor.userId]);

  const filteredPlots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return plots;
    return plots.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q) ||
        p.riceVariety.toLowerCase().includes(q)
    );
  }, [plots, searchQuery]);

  const onSubmitNewPlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlotName.trim()) return;
    await handleCreateNewPlot(newPlotName, newPlotVariety);
    setNewPlotName('');
    setShowAddPlotForm(false);
  };

  const onSubmitManualSize = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSaveManualSize({
      rai: manualRai,
      ngan: manualNgan,
      wah: manualWah,
      lockFrameOnManualSize,
      manualSizeNote,
    });
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {/* สวิตช์สลับมุมมองหลักของหน้า index: แผนที่แปลงนา GIS vs ระบบปักหมุดบริการหมู่บ้าน */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-[#d4d8ce] bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('plots-map')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
                viewMode === 'plots-map'
                  ? 'bg-[#1b5e20] text-white'
                  : 'text-[#4a554c] hover:bg-[#f4f5f0]'
              }`}
            >
              <MapPin className="h-4 w-4" />
              <span>แผนที่ดาวเทียมแปลงนาสมาชิก (GIS)</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('service-pins')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
                viewMode === 'service-pins'
                  ? 'bg-[#1b5e20] text-white'
                  : 'text-[#4a554c] hover:bg-[#f4f5f0]'
              }`}
            >
              <Store className="h-4 w-4" />
              <span>ปักหมุดโรงสีข้าวและบริการชุมชน (รถไถ / รถดูดข้าว)</span>
            </button>
          </div>
        </div>

        {viewMode === 'service-pins' ? (
          <VillageServicePinsPanel
            currentSession={activeActor}
            apiClient={apiClient}
            onNotify={(msg) => setStatusBanner(msg)}
          />
        ) : (
          <>
        {/* แถบสรุปภาพรวมพื้นที่เพาะปลูก (Editorial Hairline KPI Strip) */}
        <section
          aria-label="สรุปข้อมูลพื้นที่เพาะปลูก"
          className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
        >
          <div className="agri-surface rounded-xl px-4 py-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#5a665c]">
              <span>แปลงนาทั้งหมดในแผนที่</span>
              <Layers className="h-4 w-4 text-[#1b5e20]/70" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="font-heading text-2xl font-bold text-[#1c241e]">
                {kpiSummary.totalPlots}
              </span>
              <span className="text-xs text-[#667268]">
                แปลง ({kpiSummary.uniqueOwners} สมาชิก)
              </span>
            </div>
          </div>

          <div className="agri-surface rounded-xl px-4 py-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#5a665c]">
              <span>พื้นที่เพาะปลูกรวมทั้งหมด</span>
              <MapPin className="h-4 w-4 text-[#1b5e20]/70" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="font-heading text-2xl font-bold text-[#1b5e20]">
                {kpiSummary.totalRai}
              </span>
              <span className="text-xs text-[#667268]">ไร่</span>
            </div>
          </div>

          <div className="agri-surface rounded-xl px-4 py-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#5a665c]">
              <span>แปลงในความดูแลของท่าน</span>
              <ClipboardList className="h-4 w-4 text-[#1b5e20]/70" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="font-heading text-2xl font-bold text-[#1c241e]">
                {kpiSummary.myPlotsCount}
              </span>
              <span className="text-xs text-[#667268]">แปลง ({kpiSummary.myRai} ไร่)</span>
            </div>
          </div>

          <div className="agri-surface rounded-xl px-4 py-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#5a665c]">
              <span>แปลงที่กำลังเลือกตรวจสอบ</span>
              <span
                className="h-3 w-3 rounded-full border border-black/15"
                style={{ backgroundColor: selectedPlot.color || '#1b5e20' }}
              />
            </div>
            <div className="mt-1.5 truncate font-heading text-sm font-bold text-[#1b5e20]">
              {selectedPlot.name}
            </div>
            <div className="mt-0.5 text-[11px] text-[#5a665c]">
              {selectedPlot.rai} ไร่ {selectedPlot.ngan} งาน {selectedPlot.wah} ตร.ว. • พันธุ์{' '}
              {selectedPlot.riceVariety}
            </div>
          </div>
        </section>

        {/* พื้นที่ทำงานหลักแบบ Map-First (8 : 4 Asymmetric Workspace) */}
        <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* ฝั่งซ้ายหลัก (8 คอลัมน์): แผนที่ดาวเทียมจริง + เครื่องมือหมุด */}
          <div className="rounded-xl border border-[#dde0d8] bg-white p-4 sm:p-5 xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eceee7] pb-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                    style={{ backgroundColor: selectedPlot.color || '#1b5e20' }}
                  />
                  <h2 className="truncate font-heading text-base font-bold text-[#1c241e]">
                    {selectedPlot.name}
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#5a665c]">
                  เจ้าของแปลง: <strong className="text-[#1c241e]">{selectedPlot.ownerName}</strong>{' '}
                  • พิกัดขอบเขต {selectedPlot.points.length} หมุด •{' '}
                  <span className="text-[#1b5e20]">
                    {selectedPlot.lockFrameOnManualSize
                      ? 'ล็อกกรอบหมุดคงที่ตามโฉนด'
                      : 'คำนวณพื้นที่จากพิกัดหมุด'}
                  </span>
                </p>
              </div>

              {/* แถบเครื่องมือหมุดแบบกระชับ */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!hasEditPermission || undoCount === 0}
                  onClick={handleUndoPin}
                  className="inline-flex items-center gap-1 rounded-md border border-[#d4d8ce] bg-[#fafaf7] px-2.5 py-1.5 text-xs font-medium text-[#1c241e] transition-colors hover:bg-[#eef1ea] disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>เลิกทำ</span>
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission || redoCount === 0}
                  onClick={handleRedoPin}
                  className="inline-flex items-center gap-1 rounded-md border border-[#d4d8ce] bg-[#fafaf7] px-2.5 py-1.5 text-xs font-medium text-[#1c241e] transition-colors hover:bg-[#eef1ea] disabled:opacity-40"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                  <span>ทำซ้ำ</span>
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission}
                  onClick={handleAddVertexPin}
                  className="inline-flex items-center gap-1 rounded-md border border-[#1b5e20] bg-[#edf5ef] px-2.5 py-1.5 text-xs font-semibold text-[#1b5e20] transition-colors hover:bg-[#dfeee2] disabled:opacity-40"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>ปักหมุดเพิ่ม</span>
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission || selectedPlot.points.length <= 3}
                  onClick={handleRemoveLastPin}
                  className="inline-flex items-center gap-1 rounded-md border border-[#e3c2c2] bg-[#fff7f7] px-2.5 py-1.5 text-xs font-medium text-[#991b1b] transition-colors hover:bg-[#fee2e2] disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>ลบหมุดล่าสุด</span>
                </button>
              </div>
            </div>

            <div className="mt-4">
              <InteractiveSatelliteMap
                plots={plots}
                selectedPlot={selectedPlot}
                activeActor={activeActor}
                hasEditPermission={hasEditPermission}
                onSelectPlot={(plot) => {
                  handleSelectPlot(plot);
                }}
                onAddVertexAtLatLng={handleAddVertexAtLatLng}
                onInsertVertexAt={handleInsertVertexAt}
                onMoveVertex={handleMoveVertex}
                onDeleteVertexAt={handleDeleteVertexAt}
                onCreateNewPlotWithPoints={handleCreateNewPlotWithPoints}
              />
            </div>

            {/* แถบขยับกรอบหมุด 4 ทิศและลิงก์ด่วนไปยังหน้าบันทึก/ใบรับรอง */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[#eceee7] pt-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 font-semibold text-[#4a554c]">
                  <Move className="h-3.5 w-3.5 text-[#1b5e20]" />
                  <span>ขยับกรอบหมุด:</span>
                </span>
                <button
                  type="button"
                  disabled={!hasEditPermission}
                  onClick={() => handleShiftFrame(0.00015, 0, 'ทิศเหนือ')}
                  className="rounded-md border border-[#d4d8ce] bg-white px-2.5 py-1 font-medium text-[#3d473f] hover:bg-[#f4f5f0] disabled:opacity-40"
                >
                  เหนือ
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission}
                  onClick={() => handleShiftFrame(-0.00015, 0, 'ทิศใต้')}
                  className="rounded-md border border-[#d4d8ce] bg-white px-2.5 py-1 font-medium text-[#3d473f] hover:bg-[#f4f5f0] disabled:opacity-40"
                >
                  ใต้
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission}
                  onClick={() => handleShiftFrame(0, -0.00015, 'ทิศตะวันตก')}
                  className="rounded-md border border-[#d4d8ce] bg-white px-2.5 py-1 font-medium text-[#3d473f] hover:bg-[#f4f5f0] disabled:opacity-40"
                >
                  ตะวันตก
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission}
                  onClick={() => handleShiftFrame(0, 0.00015, 'ทิศตะวันออก')}
                  className="rounded-md border border-[#d4d8ce] bg-white px-2.5 py-1 font-medium text-[#3d473f] hover:bg-[#f4f5f0] disabled:opacity-40"
                >
                  ตะวันออก
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/checklists"
                  className="inline-flex items-center gap-1 rounded-md border border-[#d4d8ce] bg-[#fafaf7] px-2.5 py-1 font-semibold text-[#1c241e] hover:border-[#1b5e20] hover:text-[#1b5e20]"
                >
                  <ClipboardList className="h-3.5 w-3.5 text-[#1b5e20]" />
                  <span>บันทึกการทำนาแปลงนี้</span>
                </Link>
              </div>
            </div>
          </div>

          {/* ฝั่งขวา (4 คอลัมน์): Inspector 2 แท็บ (รายการแปลงนา | ปรับขนาดตามโฉนด) */}
          <div className="flex flex-col rounded-xl border border-[#dde0d8] bg-white xl:col-span-4">
            {/* หัวแท็บ Inspector */}
            <div className="grid grid-cols-2 border-b border-[#e6e8e1] p-1.5">
              <button
                type="button"
                onClick={() => setInspectorTab('list')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  inspectorTab === 'list'
                    ? 'bg-[#edf5ef] text-[#144718]'
                    : 'text-[#5a665c] hover:bg-[#f6f7f2]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>รายการแปลงนา ({plots.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('edit')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                  inspectorTab === 'edit'
                    ? 'bg-[#edf5ef] text-[#144718]'
                    : 'text-[#5a665c] hover:bg-[#f6f7f2]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>ปรับขนาดตามโฉนด</span>
              </button>
            </div>

            {inspectorTab === 'list' ? (
              <div className="flex flex-1 flex-col p-4">
                {/* ช่องค้นหา + ปุ่มเปิดฟอร์มเพิ่มแปลงใหม่ */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#7a867c]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ค้นหาชื่อแปลง เจ้าของ หรือพันธุ์ข้าว..."
                      className="w-full rounded-lg border border-[#d4d8ce] bg-[#fafaf7] py-2 pl-8 pr-3 text-xs text-[#1c241e] focus:border-[#1b5e20] focus:bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddPlotForm((prev) => !prev)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1b5e20] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#144718]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>เพิ่มแปลง</span>
                    {showAddPlotForm ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* ฟอร์มเพิ่มแปลงใหม่แบบพับเก็บได้ (Progressive Disclosure) */}
                {showAddPlotForm && (
                  <form
                    onSubmit={onSubmitNewPlot}
                    className="mt-3 space-y-2.5 rounded-lg border border-[#c9decb] bg-[#f4f9f5] p-3"
                  >
                    <div className="text-xs font-bold text-[#144718]">
                      สร้างแปลงเพาะปลูกใหม่ (Multi-Plot)
                    </div>
                    <input
                      type="text"
                      required
                      value={newPlotName}
                      onChange={(e) => setNewPlotName(e.target.value)}
                      placeholder="ชื่อเรียกแปลงนา เช่น แปลงทุ่งล้อมตะวันออก"
                      className="w-full rounded-md border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={newPlotVariety}
                        onChange={(e) => setNewPlotVariety(e.target.value)}
                        className="flex-1 rounded-md border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="KDML105">ขาวดอกมะลิ 105</option>
                        <option value="RD6">กข6 (ข้าวเหนียว)</option>
                        <option value="RD43">กข43 (ดัชนีน้ำตาลต่ำ)</option>
                        <option value="RD79">กข79</option>
                        <option value="RICEBERRY">ไรซ์เบอร์รี่</option>
                      </select>
                      <button
                        type="submit"
                        className="rounded-md bg-[#1b5e20] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#144718]"
                      >
                        บันทึกแปลง
                      </button>
                    </div>
                  </form>
                )}

                {/* รายการแปลงนาที่อ่านง่ายและสแกนได้รวดเร็ว */}
                <div className="mt-3 max-h-[470px] flex-1 space-y-2 overflow-y-auto pr-1">
                  {filteredPlots.map((plot) => {
                    const isSelected = plot.id === selectedPlot.id;
                    const isOwner = plot.memberId === activeActor.memberId;
                    return (
                      <button
                        key={plot.id}
                        type="button"
                        onClick={() => handleSelectPlot(plot)}
                        className={`w-full rounded-lg border p-3 text-left transition-colors ${
                          isSelected
                            ? 'border-[#1b5e20] bg-[#f1f7f2] ring-1 ring-[#1b5e20]'
                            : 'border-[#e4e7df] bg-[#fafaf7] hover:border-[#b9c2b8] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex items-center gap-2 text-[13px] font-bold leading-snug text-[#1c241e]">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: plot.color || '#1b5e20' }}
                            />
                            <span>{plot.name}</span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isOwner
                                ? 'bg-[#1b5e20] text-white'
                                : 'bg-[#e8ebe4] text-[#4a554c]'
                            }`}
                          >
                            {isOwner ? 'แปลงของท่าน' : plot.ownerName.replace(/^(นาย|นางสาว|นาง)/, '')}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5a665c]">
                          <span>
                            <strong className="text-[#1c241e]">
                              {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.
                            </strong>
                          </span>
                          <span>
                            พันธุ์ <strong className="text-[#1b5e20]">{plot.riceVariety}</strong> •{' '}
                            {plot.points.length} หมุด
                          </span>
                        </div>
                      </button>
                    );
                  })}
                  {filteredPlots.length === 0 && (
                    <div className="rounded-lg border border-dashed border-[#d4d8ce] p-6 text-center text-xs text-[#667268]">
                      ไม่พบแปลงนาที่ตรงกับคำค้นหา
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* แท็บที่ 2: ปรับขนาดเนื้อที่ตามเอกสารโฉนด (ล็อกกรอบหมุดคงที่) */
              <form onSubmit={onSubmitManualSize} className="flex flex-1 flex-col justify-between p-4">
                <div className="space-y-4">
                  <div className="rounded-lg border border-[#e4e7df] bg-[#fafaf7] p-3">
                    <div className="text-[11px] font-semibold text-[#5a665c]">แปลงที่กำลังแก้ไข</div>
                    <div className="mt-0.5 text-sm font-bold text-[#1c241e]">
                      {selectedPlot.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[#5a665c]">
                      เจ้าของแปลง: {selectedPlot.ownerName}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[#4a554c]">
                    หากพิกัดดาวเทียมคำนวณเนื้อที่ไม่ตรงกับโฉนด สามารถระบุตัวเลข ไร่-งาน-ตร.ว.
                    ที่ถูกต้องได้โดยระบบจะคงกรอบหมุดเดิมบนแผนที่ไว้ไม่ให้เพี้ยน
                  </p>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-[#3d473f]">ไร่</label>
                      <input
                        type="number"
                        min={0}
                        disabled={!hasEditPermission}
                        value={manualRai}
                        onChange={(e) => setManualRai(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-[#c5c9be] bg-white px-3 py-2 text-sm font-bold text-[#1c241e] disabled:bg-[#f3f4ef]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3d473f]">งาน (0-3)</label>
                      <input
                        type="number"
                        min={0}
                        max={3}
                        disabled={!hasEditPermission}
                        value={manualNgan}
                        onChange={(e) => setManualNgan(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-[#c5c9be] bg-white px-3 py-2 text-sm font-bold text-[#1c241e] disabled:bg-[#f3f4ef]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3d473f]">ตร.ว.</label>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        disabled={!hasEditPermission}
                        value={manualWah}
                        onChange={(e) => setManualWah(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-[#c5c9be] bg-white px-3 py-2 text-sm font-bold text-[#1c241e] disabled:bg-[#f3f4ef]"
                      />
                    </div>
                  </div>

                  {/* ปุ่มปรับขนาดด่วน -1/+1 ไร่ และ -1/+1 งาน */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-semibold text-[#5a665c]">ปรับด่วน:</span>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(-1, 0)}
                      className="rounded-md border border-[#cfd4c9] bg-white px-2 py-1 font-bold text-[#3d473f] hover:bg-[#f1f2ec] disabled:opacity-40"
                    >
                      -1 ไร่
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(1, 0)}
                      className="rounded-md border border-[#b7d9bf] bg-[#edf5ef] px-2 py-1 font-bold text-[#144718] hover:bg-[#dfeee2] disabled:opacity-40"
                    >
                      +1 ไร่
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(0, -1)}
                      className="rounded-md border border-[#cfd4c9] bg-white px-2 py-1 font-bold text-[#3d473f] hover:bg-[#f1f2ec] disabled:opacity-40"
                    >
                      -1 งาน
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => adjustQuickRaiNgan(0, 1)}
                      className="rounded-md border border-[#b7d9bf] bg-[#edf5ef] px-2 py-1 font-bold text-[#144718] hover:bg-[#dfeee2] disabled:opacity-40"
                    >
                      +1 งาน
                    </button>
                  </div>

                  {/* ตัวเลือกสีสัญลักษณ์ประจำแปลงเพาะปลูก + 8 สีมาตรฐาน */}
                  <div className="rounded-lg border border-[#e4e7df] bg-[#fafaf7] p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#3d473f]">สีสัญลักษณ์ประจำแปลงบนแผนที่</span>
                      <span className="font-mono text-[11px] text-[#5a665c]">{selectedPlot.color}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="color"
                        aria-label="เลือกสีประจำแปลง"
                        disabled={!hasEditPermission}
                        value={selectedPlot.color || '#1b5e20'}
                        onChange={(e) => handleUpdatePlotColor(e.target.value)}
                        className="h-7 w-9 cursor-pointer rounded border border-[#cfd4c9] bg-white p-0.5 disabled:opacity-40"
                      />
                      {PRESET_PLOT_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          disabled={!hasEditPermission}
                          onClick={() => handleUpdatePlotColor(hex)}
                          className={`h-6 w-6 rounded-full border-2 transition hover:scale-110 disabled:opacity-40 ${
                            selectedPlot.color === hex
                              ? 'border-[#1c241e] ring-2 ring-[#1b5e20]/30'
                              : 'border-white shadow-xs'
                          }`}
                          style={{ backgroundColor: hex }}
                          title={`เลือกสี ${hex}`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#3d473f]">
                      หมายเหตุอ้างอิงเอกสารสิทธิ์ / โฉนด
                    </label>
                    <textarea
                      rows={3}
                      disabled={!hasEditPermission}
                      value={manualSizeNote}
                      onChange={(e) => setManualSizeNote(e.target.value)}
                      placeholder="เช่น อ้างอิงโฉนดเลขที่ ... เว้นแนวคันดินริมคลอง"
                      className="mt-1 w-full rounded-lg border border-[#c5c9be] bg-white px-3 py-2 text-xs text-[#1c241e] disabled:bg-[#f3f4ef]"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 rounded-lg border border-[#dde0d8] bg-[#fafaf7] p-3 text-xs text-[#3d473f]">
                    <input
                      type="checkbox"
                      disabled={!hasEditPermission}
                      checked={lockFrameOnManualSize}
                      onChange={(e) => setLockFrameOnManualSize(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#1b5e20]"
                    />
                    <span>
                      <strong>ล็อกกรอบหมุดบนแผนที่คงที่</strong> — เปลี่ยนเฉพาะตัวเลขเนื้อที่ตามเอกสารโฉนดโดยไม่ย่อหรือขยายรูปแปลง
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={!hasEditPermission}
                  className="mt-5 w-full rounded-lg bg-[#1b5e20] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#144718] disabled:opacity-40"
                >
                  {hasEditPermission
                    ? 'บันทึกตัวเลขเนื้อที่โดยคงกรอบหมุดเดิม'
                    : 'เฉพาะเจ้าของแปลงหรือแอดมินจึงจะแก้ไขได้'}
                </button>
              </form>
            )}
          </div>
        </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
