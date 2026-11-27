export default function Loading() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-stone-600">
      <div
        className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-800"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-stone-700">กำลังเปิดหน้า...</p>
    </div>
  );
}
