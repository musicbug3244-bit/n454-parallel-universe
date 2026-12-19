"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[page] unhandled error", error);
  }, [error]);

  return (
    <main className="relative z-10 grid min-h-screen place-items-center px-4">
      <div className="glass-strong w-full max-w-md rounded-3xl p-6 text-center">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-rose-300/40 bg-rose-400/10 text-lg text-rose-200">!</div>
        <h1 className="mt-4 text-lg font-extrabold text-white">화면을 그리는 중 문제가 생겼습니다</h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-slate-400">
          잠시 후 다시 시도해 주세요. 문제가 계속되면 다른 카테고리로 이동하거나 페이지를 새로고침해 보세요.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 rounded-xl bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-4 py-2.5 text-[13px] font-bold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          다시 시도
        </button>
      </div>
    </main>
  );
}
