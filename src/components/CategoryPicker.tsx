"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CategorySummary } from "@/lib/genrank/types";
import { FEATURED_CATEGORY_KEYS } from "@/lib/simulator/featured";

interface Props {
  categories: CategorySummary[];
  currentKey: string;
  loading: boolean;
  onSelect: (key: string) => void;
}

export default function CategoryPicker({ categories, currentKey, loading, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const current = categories.find((c) => c.key === currentKey) ?? null;

  const featured = useMemo(() => {
    const byKey = new Map(categories.map((c) => [c.key, c]));
    const picked = FEATURED_CATEGORY_KEYS.map((k) => byKey.get(k)).filter((c): c is CategorySummary => Boolean(c));
    if (picked.length >= 6) return picked.slice(0, 10);
    return categories.slice(0, 10);
  }, [categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => {
      const hay = [c.name_ko ?? "", c.name_en, c.key, ...c.leaders.map((l) => l.name)].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [categories, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
    };
  }, [open]);

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  function choose(key: string) {
    setOpen(false);
    if (key !== currentKey) onSelect(key);
  }

  const currentLabel = current?.name_ko ?? current?.name_en ?? currentKey;

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-200/70">관측할 카테고리</span>
        <span className="text-[11px] text-slate-400">전체 {categories.length.toLocaleString("ko-KR")}개 중</span>
      </div>

      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={loading}
        aria-haspopup="dialog"
        className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-3.5 text-left transition hover:border-indigo-300/50 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-60 sm:px-5"
      >
        <span className="min-w-0">
          <span className="block truncate text-lg font-bold text-white sm:text-xl">{currentLabel}</span>
          <span className="mt-0.5 block truncate text-xs text-slate-400 sm:text-[13px]">
            {current ? (
              <>
                브랜드 {current.brands}개 · 질문 {current.questions}개
                {current.leaders.length > 0 && (
                  <>
                    {" "}
                    · 현재 1~3위 <span className="text-slate-200">{current.leaders.map((l) => l.name).join(", ")}</span>
                  </>
                )}
              </>
            ) : (
              "카테고리 정보를 불러오는 중"
            )}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-indigo-100 transition group-hover:border-indigo-300/60 group-hover:text-white">
          변경
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
        {featured.map((c) => {
          const active = c.key === currentKey;
          return (
            <button
              key={c.key}
              type="button"
              disabled={loading}
              onClick={() => choose(c.key)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                active
                  ? "border-indigo-300/70 bg-indigo-400/20 text-white shadow-[0_0_18px_rgba(99,102,241,0.35)]"
                  : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              {c.name_ko ?? c.name_en}
            </button>
          );
        })}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="카테고리 선택"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="glass-strong flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[82vh] sm:rounded-3xl">
            <div className="border-b border-white/10 p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold text-white sm:text-lg">카테고리 선택</h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="닫기"
                  className="rounded-full border border-white/15 bg-white/5 p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              <label className="relative block">
                <span className="sr-only">카테고리·브랜드 검색</span>
                <svg
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="7" cy="7" r="4.6" stroke="currentColor" strokeWidth="1.6" />
                  <path d="m10.6 10.6 3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    listRef.current?.scrollTo({ top: 0 });
                  }}
                  placeholder="카테고리 이름·브랜드·키 검색 (예: 스트리밍, 택배, 카페)"
                  className="w-full rounded-xl border border-white/12 bg-black/30 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-indigo-300/60 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
                />
              </label>
              <p className="mt-2 text-[11px] text-slate-500">
                {query.trim() ? `검색 결과 ${filtered.length}개` : "대표 카테고리와 전체 목록을 검색할 수 있습니다."}
              </p>
            </div>

            <div ref={listRef} className="thin-scroll flex-1 overflow-y-auto p-2 sm:p-3">
              {filtered.length === 0 ? (
                <p className="px-3 py-10 text-center text-sm text-slate-400">
                  “{query.trim()}”에 해당하는 카테고리가 없습니다.
                  <br />
                  다른 이름이나 브랜드 이름으로 검색해 보세요.
                </p>
              ) : (
                <ul className="space-y-1">
                  {filtered.map((c) => {
                    const active = c.key === currentKey;
                    return (
                      <li key={c.key}>
                        <button
                          type="button"
                          onClick={() => choose(c.key)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                            active ? "bg-indigo-400/15 ring-1 ring-indigo-300/40" : "hover:bg-white/[0.06]"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="flex items-baseline gap-2">
                              <span className="truncate text-sm font-semibold text-white">{c.name_ko ?? c.name_en}</span>
                              <span className="hidden truncate text-[11px] text-slate-500 sm:inline">{c.name_en}</span>
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-slate-400">
                              {c.leaders.length > 0 ? `1~3위: ${c.leaders.map((l) => l.name).join(" · ")}` : c.key}
                            </span>
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block text-[11px] font-medium text-slate-300">브랜드 {c.brands}</span>
                            <span className="text-[10px] text-slate-500">질문 {c.questions}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
