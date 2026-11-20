"use client";

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  FileCheck2,
  Layers,
  MapPin,
  Move,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { useThungLom } from '../context/ThungLomContext';

const InteractiveSatelliteMap = dynamic(
  () => import('../components/InteractiveSatelliteMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[380px] w-full items-center justify-center rounded-lg border border-[#cfd3c9] bg-[#eef1ea] text-sm font-medium text-[#3d473f]">
        กำลังโหลดแผนที่ดาวเทียมและแปลงนาของสมาชิกทุกท่าน...
      </div>
    ),
  }
);

export default function SatelliteMapWorkspacePage() {
  const {
    activeActor,
    plots,
    selectedPlot,
    hasEditPermission,
    handleSelectPlot,
    undoCount,
    redoCount,
    handleAddVertexPin,
    handleAddVertexAtLatLng,
    handleMoveVertex,
    handleRemoveLastPin,
    handleShiftFrame,
    handleUndoPin,
    handleRedoPin,
    handleCreateNewPlot,
    handleSaveManualSize,
  } = useThungLom();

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

  // ซิงค์ค่าฟอร์มขนาดแปลงเมื่อสลับแปลงนาบนแผนที่หรือรายการ
  useEffect(() => {
    setManualRai(selectedPlot.rai);
    setManualNgan(selectedPlot.ngan);
    setManualWah(selectedPlot.wah);
    setLockFrameOnManualSize(selectedPlot.lockFrameOnManualSize ?? true);
    setManualSizeNote(selectedPlot.manualSizeNote ?? '');
  }, [selectedPlot]);

  const onSubmitNewPlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlotName.trim()) return;
    await handleCreateNewPlot(newPlotName, newPlotVariety);
    setNewPlotName('');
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
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* คอลัมน์ซ้าย: ทะเบียนแปลงนาหลายแปลง (Multi-Plot Selector) */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-lg border border-[#d4d6ce] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#e6e8e1] pb-3">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-[#1b5e20]" />
                <h2 className="text-base font-bold text-[#1c241e]">
                  ทะเบียนแปลงนาหลายแปลง (Multi-Plot)
                </h2>
              </div>
              <span className="rounded bg-[#e8efe9] px-2 py-0.5 text-xs font-semibold text-[#1b5e20]">
                ทั้งหมด {plots.length} แปลง
              </span>
            </div>

            <p className="mt-2 text-xs text-[#4a554c]">
              รองรับเกษตรกรที่มีพื้นที่เพาะปลูกมากกว่า 1 แปลง โดยแยกพิกัดหมุด ประวัติการทำนา
              และการตั้งค่าความเป็นส่วนตัวอิสระต่อกัน
            </p>

            <div className="mt-4 max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
              {plots.map((plot) => {
                const isSelected = plot.id === selectedPlot.id;
                const isOwner = plot.memberId === activeActor.memberId;
                return (
                  <button
                    key={plot.id}
                    type="button"
                    onClick={() => handleSelectPlot(plot)}
                    className={`w-full rounded-md border p-3 text-left transition ${
                      isSelected
                        ? 'border-[#1b5e20] bg-[#f1f7f2] ring-1 ring-[#1b5e20]'
                        : 'border-[#dcded6] bg-[#fafaf7] hover:border-[#9ca69d]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-[#1c241e]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: plot.color || '#1b5e20' }}
                        />
                        <span>{plot.name}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                          isOwner
                            ? 'bg-[#1b5e20] text-white'
                            : 'bg-[#e4e6df] text-[#3d473f]'
                        }`}
                      >
                        {isOwner ? 'แปลงของท่าน' : plot.ownerName}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4a554c]">
                      <span>
                        เนื้อที่:{' '}
                        <strong>
                          {plot.rai} ไร่ {plot.ngan} งาน {plot.wah} ตร.ว.
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        พันธุ์ข้าว: <strong>{plot.riceVariety}</strong>
                      </span>
                      <span>•</span>
                      <span>
                        หมุด: <strong>{plot.points.length} จุด</strong>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ฟอร์มเพิ่มแปลงนาที่ 2, 3, ... */}
            <form
              onSubmit={onSubmitNewPlot}
              className="mt-5 space-y-3 border-t border-[#e6e8e1] pt-4"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#3d473f]">
                เพิ่มแปลงเพาะปลูกแปลงใหม่ในความดูแลของท่าน
              </h3>
              <div>
                <label className="block text-xs font-medium text-[#3d473f]">
                  ชื่อเรียกแปลงนา / ตำแหน่งที่ตั้งแปลง
                </label>
                <input
                  type="text"
                  required
                  value={newPlotName}
                  onChange={(e) => setNewPlotName(e.target.value)}
                  placeholder="เช่น แปลงนาทุ่งล้อมตะวันออก (แปลงที่ 3)"
                  className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-3 py-1.5 text-sm focus:border-[#1b5e20] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-[#3d473f]">
                    พันธุ์ข้าวที่เพาะปลูก
                  </label>
                  <select
                    value={newPlotVariety}
                    onChange={(e) => setNewPlotVariety(e.target.value)}
                    className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="KDML105">ขาวดอกมะลิ 105</option>
                    <option value="RD6">กข6 (ข้าวเหนียว)</option>
                    <option value="RD43">กข43 (ดัชนีน้ำตาลต่ำ)</option>
                    <option value="RD79">กข79</option>
                    <option value="RICEBERRY">ไรซ์เบอร์รี่</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-1.5 rounded bg-[#1b5e20] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#144718]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>เพิ่มแปลงนา</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>

        {/* คอลัมน์ขวา: แผนที่ดาวเทียมจริง + เครื่องมือแก้หมุด + ฟอร์มปรับตัวเลขไร่โดยล็อกกรอบหมุด */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-lg border border-[#d4d6ce] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6e8e1] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#1c241e]">
                  แผนที่ดาวเทียมแปลงนาสมาชิกและเครื่องมือปรับปรุงขอบเขต: {selectedPlot.name}
                </h2>
                <p className="text-xs text-[#4a554c]">
                  เจ้าของแปลง: <strong>{selectedPlot.ownerName}</strong> ({selectedPlot.ownerRole}) •
                  รหัสแปลง: <span className="font-mono">{selectedPlot.id}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!hasEditPermission || undoCount === 0}
                  onClick={handleUndoPin}
                  className="inline-flex items-center gap-1 rounded border border-[#c5c9be] bg-[#f8f9f5] px-2.5 py-1 text-xs font-medium text-[#1c241e] hover:bg-[#ebede6] disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>เลิกทำ (Undo)</span>
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission || redoCount === 0}
                  onClick={handleRedoPin}
                  className="inline-flex items-center gap-1 rounded border border-[#c5c9be] bg-[#f8f9f5] px-2.5 py-1 text-xs font-medium text-[#1c241e] hover:bg-[#ebede6] disabled:opacity-40"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                  <span>ทำซ้ำ (Redo)</span>
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission}
                  onClick={handleAddVertexPin}
                  className="inline-flex items-center gap-1 rounded border border-[#1b5e20] bg-[#edf5ef] px-2.5 py-1 text-xs font-semibold text-[#1b5e20] hover:bg-[#dfeee2] disabled:opacity-40"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>ปักหมุดเพิ่ม</span>
                </button>
                <button
                  type="button"
                  disabled={!hasEditPermission || selectedPlot.points.length <= 3}
                  onClick={handleRemoveLastPin}
                  className="inline-flex items-center gap-1 rounded border border-[#b91c1c] bg-[#fef2f2] px-2.5 py-1 text-xs font-medium text-[#991b1b] hover:bg-[#fee2e2] disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>ลบหมุดจุดล่าสุด</span>
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-md border border-[#cfd3c9] bg-[#eef1ea] p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#3d473f]">
                  <span className="font-semibold">
                    แผนที่ดาวเทียมแปลงนาสมาชิกบ้านทุ่งล้อม ม.9 ({plots.length} แปลง • กำลังเลือก:{' '}
                    <strong className="text-[#1b5e20]">{selectedPlot.name}</strong> —{' '}
                    {selectedPlot.points.length} หมุด)
                  </span>
                  <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-[#1b5e20]">
                    {selectedPlot.lockFrameOnManualSize
                      ? 'สถานะ: ล็อกกรอบหมุดคงที่'
                      : 'สถานะ: คำนวณตามพิกัดหมุด'}
                  </span>
                </div>

                <InteractiveSatelliteMap
                  plots={plots}
                  selectedPlot={selectedPlot}
                  activeActor={activeActor}
                  hasEditPermission={hasEditPermission}
                  onSelectPlot={handleSelectPlot}
                  onAddVertexAtLatLng={handleAddVertexAtLatLng}
                  onMoveVertex={handleMoveVertex}
                />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#d8ddd2] pt-2.5 text-xs">
                  <span className="flex items-center gap-1 font-medium text-[#3d473f]">
                    <Move className="h-3.5 w-3.5 text-[#1b5e20]" />
                    <span>ขยับกรอบหมุดทั้งแปลงที่เลือก:</span>
                  </span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0.00015, 0, 'ทิศเหนือ')}
                      className="rounded border border-[#c5c9be] bg-white px-2 py-0.5 hover:bg-[#f1f5f2] disabled:opacity-40"
                    >
                      เลื่อนขึ้นเหนือ
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(-0.00015, 0, 'ทิศใต้')}
                      className="rounded border border-[#c5c9be] bg-white px-2 py-0.5 hover:bg-[#f1f5f2] disabled:opacity-40"
                    >
                      เลื่อนลงใต้
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0, -0.00015, 'ทิศตะวันตก')}
                      className="rounded border border-[#c5c9be] bg-white px-2 py-0.5 hover:bg-[#f1f5f2] disabled:opacity-40"
                    >
                      เลื่อนตะวันตก
                    </button>
                    <button
                      type="button"
                      disabled={!hasEditPermission}
                      onClick={() => handleShiftFrame(0, 0.00015, 'ทิศตะวันออก')}
                      className="rounded border border-[#c5c9be] bg-white px-2 py-0.5 hover:bg-[#f1f5f2] disabled:opacity-40"
                    >
                      เลื่อนตะวันออก
                    </button>
                  </div>
                </div>
              </div>

              {/* ฟอร์มปรับแก้ตัวเลขไร่-งาน-ตารางวา โดยไม่บังคับย่อ/ขยายกรอบหมุดบนแผนที่ */}
              <form
                onSubmit={onSubmitManualSize}
                className="rounded-md border border-[#d4d6ce] bg-[#fafaf7] p-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#1c241e]">
                    ปรับปรุงขนาดเนื้อที่ตามเอกสารโฉนด (ล็อกกรอบหมุดบนแผนที่คงที่)
                  </h3>
                  <FileCheck2 className="h-4 w-4 text-[#1b5e20]" />
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#4a554c]">
                  กรณีปักหมุดบนแผนที่แล้วขนาดคำนวณไม่ตรงกับเอกสารสิทธิ์ เกษตรกรสามารถพิมพ์ระบุ
                  ไร่-งาน-ตารางวา ที่ถูกต้องได้โดยไม่ทำให้กรอบหมุดบนแผนที่เพี้ยน
                </p>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-12">
                  <div className="grid grid-cols-3 gap-2 md:col-span-5">
                    <div>
                      <label className="block text-xs font-semibold text-[#3d473f]">ไร่</label>
                      <input
                        type="number"
                        min={0}
                        disabled={!hasEditPermission}
                        value={manualRai}
                        onChange={(e) => setManualRai(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-sm font-bold"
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
                        className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-sm font-bold"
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
                        className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-sm font-bold"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-7">
                    <label className="block text-xs font-semibold text-[#3d473f]">
                      หมายเหตุอ้างอิงเอกสารสิทธิ์ / เหตุผลการปรับแก้ขนาดแปลง
                    </label>
                    <input
                      type="text"
                      disabled={!hasEditPermission}
                      value={manualSizeNote}
                      onChange={(e) => setManualSizeNote(e.target.value)}
                      placeholder="เช่น อ้างอิงโฉนดเลขที่ ... เว้นแนวคันดิน"
                      className="mt-1 w-full rounded border border-[#c5c9be] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-[#3d473f]">
                    <input
                      type="checkbox"
                      disabled={!hasEditPermission}
                      checked={lockFrameOnManualSize}
                      onChange={(e) => setLockFrameOnManualSize(e.target.checked)}
                      className="h-4 w-4 accent-[#1b5e20]"
                    />
                    <span>ล็อกกรอบหมุดบนแผนที่คงที่เมื่อแก้ไขตัวเลขเนื้อที่</span>
                  </label>
                  <button
                    type="submit"
                    disabled={!hasEditPermission}
                    className="rounded bg-[#1b5e20] px-4 py-2 text-xs font-semibold text-white hover:bg-[#144718] disabled:opacity-40"
                  >
                    บันทึกตัวเลขเนื้อที่โดยคงกรอบหมุดเดิม
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
