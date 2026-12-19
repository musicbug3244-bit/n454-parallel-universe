"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SimulatorPayload, SimulatorSwitchPayload } from "@/lib/genrank/service";
import { buildCategorySim, formatWeekLabel, formatWeekRange, simulateScenario } from "@/lib/simulator/engine";
import CategoryPicker from "./CategoryPicker";
import HeroOrbit from "./HeroOrbit";
import UniverseView from "./UniverseView";
import CrackRadar from "./CrackRadar";
import ButterflySimulator from "./ButterflySimulator";
import DiagnosisSection from "./DiagnosisSection";

interface Props {
  initialPayload: SimulatorPayload;
  initialEntitySlug: string | null;
}

function topRowId(payload: SimulatorPayload): string | null {
  const rows = [...(payload.bundle.matrix.rows ?? [])].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
  return rows[0]?.id ?? null;
}

function resolveEntityId(payload: SimulatorPayload, slug: string | null): string | null {
  if (slug) {
    const rows = payload.bundle.matrix.rows ?? [];
    const found = rows.find((r) => r.slug === slug || r.id === slug);
    if (found) return found.id;
  }
  return topRowId(payload);
}

export default function SimulatorApp({ initialPayload, initialEntitySlug }: Props) {
  const [payload, setPayload] = useState<SimulatorPayload>(initialPayload);
  const [selectedId, setSelectedId] = useState<string | null>(() => resolveEntityId(initialPayload, initialEntitySlug));
  const [multipliers, setMultipliers] = useState<number[]>(() => initialPayload.bundle.matrix.surfaces.map(() => 1));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; key: string } | null>(null);

  const sim = useMemo(() => buildCategorySim(payload.bundle, payload.models), [payload.bundle, payload.models]);

  const selected = useMemo(() => {
    return sim.entities.find((e) => e.id === selectedId) ?? sim.entities[0] ?? null;
  }, [sim.entities, selectedId]);

  const scenario = useMemo(() => simulateScenario(sim, multipliers), [sim, multipliers]);

  const categoryKey = sim.category.key;
  const weekLabel = formatWeekLabel(payload.weekStart);
  const weekRange = formatWeekRange(payload.weekStart);

  useEffect(() => {
    if (sim.entities.length === 0) return;
    if (!selectedId || !sim.entities.some((e) => e.id === selectedId)) {
      setSelectedId(sim.entities[0].id);
    }
  }, [sim.entities, selectedId]);

  // URL에 현재 관측 상태 반영 (?c=카테고리&e=브랜드slug) — 링크 공유용
  useEffect(() => {
    if (!selected) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("c", categoryKey);
      if (selected.slug) url.searchParams.set("e", selected.slug);
      else url.searchParams.delete("e");
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* 주소창 접근 불가 환경 무시 */
    }
  }, [categoryKey, selected]);

  const selectEntity = useCallback((id: string) => {
    setSelectedId(id);
  }, []);

  const loadCategory = useCallback(
    async (key: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/simulator?c=${encodeURIComponent(key)}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const next = (await res.json()) as SimulatorSwitchPayload;
        const nextRows = [...(next.bundle.matrix.rows ?? [])].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));
        const prevSlug = selected?.slug ?? null;
        const keep = prevSlug ? nextRows.find((r) => r.slug === prevSlug) : null;
        setPayload((prev) => ({ ...prev, ...next }));
        setMultipliers(next.bundle.matrix.surfaces.map(() => 1));
        setSelectedId((keep ?? nextRows[0])?.id ?? null);
      } catch {
        setError({ message: "카테고리를 불러오지 못했습니다. 네트워크 상태를 확인하고 다시 시도해 주세요.", key });
      } finally {
        setLoading(false);
      }
    },
    [selected],
  );

  const isSnapshot = payload.mode === "snapshot";

  return (
    <div className="relative z-10 min-h-screen">
      {/* ── 헤더 ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#05060f]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:gap-2.5">
            <span className="relative grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-400 via-violet-500 to-fuchsia-500 shadow-[0_0_16px_rgba(139,92,246,0.7)] sm:h-7 sm:w-7">
              <span className="h-3 w-3 rounded-full border border-white/80 sm:h-3.5 sm:w-3.5" />
              <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-cyan-300" />
            </span>
            <span className="truncate text-[13px] font-extrabold tracking-tight text-white sm:text-[15px]">
              <span className="sm:hidden">AI 평행우주</span>
              <span className="hidden sm:inline">AI 평행우주 시뮬레이터</span>
            </span>
          </a>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span
              title={
                isSnapshot
                  ? "샘플 데이터 모드 — GENRANK_API_KEY 설정 시 실측 API 응답으로 자동 전환됩니다"
                  : "GenRank.com API v2 실측 응답"
              }
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-extrabold tracking-wide sm:gap-1.5 sm:px-2.5 sm:text-[10.5px] ${
                isSnapshot
                  ? "border-amber-300/45 bg-amber-300/10 text-amber-200"
                  : "border-emerald-300/45 bg-emerald-400/10 text-emerald-300"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isSnapshot ? "bg-amber-300" : "animate-pulse bg-emerald-300"}`} />
              {isSnapshot ? "DEMO SNAPSHOT" : "LIVE API"}
            </span>
            <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10.5px] font-semibold text-slate-300 md:inline-flex">
              {weekLabel}
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">{weekRange}</span>
            </span>
            <a
              href="https://www.genrank.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-indigo-300/35 bg-indigo-400/10 px-2 py-1 text-[9px] font-bold text-indigo-100 transition hover:border-indigo-300/70 hover:bg-indigo-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:px-2.5 sm:text-[10.5px]"
            >
              출처: GenRank.com
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                <path d="M2.5 7.5 7.5 2.5M3.5 2.5h4v4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </div>
        </div>
        {loading && (
          <div className="absolute inset-x-0 -bottom-px h-0.5 overflow-hidden" aria-hidden="true">
            <div className="loading-bar h-full w-1/4 bg-gradient-to-r from-transparent via-indigo-400 to-transparent" />
          </div>
        )}
      </header>

      {/* ── 히어로 ───────────────────────────────────────── */}
      <section id="top" className="relative mx-auto w-full max-w-7xl px-4 pb-8 pt-10 sm:px-6 sm:pb-10 sm:pt-14 lg:pt-16">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-6">
          <div className="min-w-0 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-300/30 bg-indigo-400/10 px-3 py-1 text-[10.5px] font-semibold tracking-wide text-indigo-200 sm:text-[11px]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-300" />
              GENRANK.COM API v2 · 6 AI × 카테고리 추천 순위 관측
            </span>
            <h1 className="mt-4 break-keep text-[1.7rem] font-black leading-[1.16] tracking-tight text-white sm:text-[2.5rem] lg:text-[3.05rem]">
              같은 질문, <span className="text-gradient">여섯 개의 우주.</span>
              <span className="mt-1 block">당신의 브랜드는 어느 우주에서 1위인가요?</span>
            </h1>
            <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-slate-300/90 sm:text-[15px]">
              ChatGPT · 네이버 AI 브리핑 · 네이버 AI탭 · Claude · Gemini · 구글 AI 개요는 같은 질문에도 서로 다른 브랜드를 추천합니다.
              여섯 AI 우주를 나란히 관측하고, 특정 AI의 추천 가중치가 바뀌면 순위가 어떻게 뒤집히는지 시뮬레이션하세요.
            </p>

            <div className="mt-6 max-w-2xl">
              <CategoryPicker categories={payload.categories} currentKey={categoryKey} loading={loading} onSelect={loadCategory} />
            </div>

            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11.5px] text-slate-400">
              {["6개 AI 우주별 순위 비교", "균열 브랜드 레이더", "가중치 나비효과 시뮬레이션", "공유용 진단 카드"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-indigo-400 to-fuchsia-400" />
                  {t}
                </li>
              ))}
            </ul>

            <dl className="mt-5 grid max-w-2xl grid-cols-3 gap-2">
              {[
                { k: "측정 주", v: `${weekLabel}`, s: weekRange },
                { k: "데이터 모드", v: isSnapshot ? "DEMO SNAPSHOT" : "LIVE API", s: isSnapshot ? "샘플 데이터" : "GenRank.com 실측" },
                { k: "관측 대상", v: `${sim.nEntities}개 브랜드`, s: `${sim.surfaces.length}개 AI 서피스` },
              ].map((item) => (
                <div key={item.k} className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
                  <dt className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">{item.k}</dt>
                  <dd className="mt-0.5 break-words text-[10.5px] font-bold leading-tight text-white sm:truncate sm:text-[12.5px]">{item.v}</dd>
                  <dd className="truncate text-[10px] text-slate-500">{item.s}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="hidden min-w-0 lg:col-span-5 lg:block">
            <HeroOrbit models={payload.models} />
          </div>
        </div>
      </section>

      {/* ── 모드/폴백 안내 ───────────────────────────────── */}
      {payload.notice && (
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div
            role="status"
            className={`mb-8 flex items-start gap-3 rounded-2xl border px-4 py-3 text-[12px] leading-relaxed sm:text-[12.5px] ${
              isSnapshot ? "border-amber-300/35 bg-amber-300/[0.07] text-amber-100/90" : "border-indigo-300/35 bg-indigo-400/[0.08] text-indigo-100"
            }`}
          >
            <span
              className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide ${
                isSnapshot ? "bg-amber-300/20 text-amber-200" : "bg-indigo-400/20 text-indigo-200"
              }`}
            >
              {isSnapshot ? "DEMO SNAPSHOT" : "안내"}
            </span>
            <p>
              {isSnapshot ? payload.notice.replace(/^DEMO SNAPSHOT\s*—\s*/, "") : payload.notice}
              {isSnapshot && (
                <span className="mt-1 block text-[11px] text-amber-100/60">
                  GENRANK_API_KEY 환경변수를 설정하면 주차 캐시와 함께 GenRank.com API v2 실측 데이터로 자동 전환됩니다.
                </span>
              )}
            </p>
          </div>
        </div>
      )}

      {/* ── 오류 토스트 ──────────────────────────────────── */}
      {error && (
        <div className="sticky top-16 z-30 mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-400/45 bg-rose-950/80 px-4 py-3 text-[12.5px] text-rose-100 backdrop-blur">
            <span>{error.message}</span>
            <button
              type="button"
              onClick={() => loadCategory(error.key)}
              disabled={loading}
              className="rounded-lg border border-rose-300/50 bg-rose-400/15 px-3 py-1.5 text-[11.5px] font-bold text-white transition hover:bg-rose-400/25 disabled:opacity-60"
            >
              다시 시도
            </button>
          </div>
        </div>
      )}

      {/* ── 본문 ─────────────────────────────────────────── */}
      {selected ? (
        <>
          <UniverseView sim={sim} selected={selected} onSelectEntity={selectEntity} loading={loading} />
          <CrackRadar sim={sim} selected={selected} onSelectEntity={selectEntity} loading={loading} />
          <ButterflySimulator
            sim={sim}
            graph={payload.bundle.graph ?? null}
            selected={selected}
            scenario={scenario}
            multipliers={multipliers}
            onChangeMultipliers={setMultipliers}
            onSelectEntity={selectEntity}
            loading={loading}
          />
          <DiagnosisSection sim={sim} selected={selected} scenario={scenario} multipliers={multipliers} mode={payload.mode} loading={loading} />
        </>
      ) : (
        <section className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6">
          <div className="glass rounded-3xl p-8 text-center">
            <h2 className="text-lg font-bold text-white">이 카테고리에는 순위 데이터가 없습니다</h2>
            <p className="mt-2 text-sm text-slate-400">다른 카테고리를 선택하면 평행우주를 관측할 수 있습니다.</p>
            <div className="mx-auto mt-5 max-w-md">
              <CategoryPicker categories={payload.categories} currentKey={categoryKey} loading={loading} onSelect={loadCategory} />
            </div>
          </div>
        </section>
      )}

      {/* ── 푸터 ─────────────────────────────────────────── */}
      <footer className="relative border-t border-white/8 bg-black/30">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="relative grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-indigo-400 via-violet-500 to-fuchsia-500">
                <span className="h-3.5 w-3.5 rounded-full border border-white/80" />
              </span>
              <span className="text-[14px] font-extrabold text-white">AI 평행우주 시뮬레이터</span>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-slate-400">
              같은 질문에 서로 다른 답을 내는 6개 AI 서비스의 추천 순위를 ‘평행우주’로 시각화한 GenRank.com API v2 기반 인터랙티브
              시뮬레이터입니다. 12월 21일 이후 실제 API 키와 함께 배포되면 실측 주간 데이터로 동일하게 동작합니다.
            </p>
            <p className="mt-2 text-[10.5px] text-slate-500">N-454 · GenRank.com 개발·영상 공모전 2027 (개발 트랙) 출품 프로토타입</p>
          </div>

          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-200/80">데이터 · 측정 주</h4>
            <ul className="mt-2.5 space-y-1.5 text-[11.5px] leading-relaxed text-slate-400">
              <li>
                측정 주 <span className="text-slate-200">{weekLabel}</span> (week_start {payload.weekStart}, {weekRange})
              </li>
              <li>
                4주 창 {sim.fromWeek ?? "–"} ~ {sim.toWeek ?? "–"} · 방법론 v{sim.weeks[sim.weeks.length - 1]?.methodologyVersion ?? "–"}
              </li>
              <li>
                데이터 출처:{" "}
                <a href="https://www.genrank.com" target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-200 underline decoration-indigo-300/40 underline-offset-2 hover:text-white">
                  GenRank.com
                </a>{" "}
                — /categories · /matrix · /history · /graph · /models
              </li>
              <li>
                모드: <span className={isSnapshot ? "font-semibold text-amber-200" : "font-semibold text-emerald-300"}>{isSnapshot ? "DEMO SNAPSHOT (샘플 데이터)" : "LIVE API (실측 데이터)"}</span>
                {payload.quota?.dailyRemaining != null && (
                  <>
                    {" "}
                    · 오늘 남은 호출 {payload.quota.dailyRemaining}/{payload.quota.dailyLimit ?? "–"}
                  </>
                )}
              </li>
              <li>응답 생성 {payload.generatedAt.replace("T", " ").slice(0, 16)} KST 기준</li>
            </ul>
          </div>

          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-200/80">숫자를 읽는 법</h4>
            <ul className="mt-2.5 space-y-1.5 text-[11.5px] leading-relaxed text-slate-400">
              <li>공식 순위(rank)와 mentions·trials는 GenRank.com API v2 응답값 그대로입니다.</li>
              <li>우주별 순위 = 각 AI 서피스의 4주 언급 수(mentions) 정렬, 언급률 = mentions ÷ trials.</li>
              <li>균열 지수와 가중치 시뮬레이션은 응답 카운트로 계산한 파생·가상 지표이며 GenRank.com 공식 점수와 다를 수 있습니다.</li>
              <li>가중치 시나리오는 이용자가 조작한 가상 실험이며 GenRank.com의 견해가 아닙니다. 출처 표기: “출처: GenRank.com”.</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/6 py-4 text-center text-[11px] text-slate-500">
          © 2026 AI 평행우주 시뮬레이터 · 데이터 출처: GenRank.com · GenRank.com의 보증을 받지 않는 독립 프로토타입
        </div>
      </footer>
    </div>
  );
}
