export default function Loading() {
  return (
    <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col items-center justify-center gap-4 px-6">
      <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/10 border-t-indigo-300" aria-hidden="true" />
      <p className="text-sm text-slate-300">평행우주를 관측하는 중…</p>
      <p className="text-[11px] text-slate-500">GenRank.com API v2 · 데이터 출처: GenRank.com</p>
    </div>
  );
}
