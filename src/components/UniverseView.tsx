"use client";

import SectionHeading from "./SectionHeading";
import {
  buildDiagnosis,
  CRACK_GRADE_META,
  formatWeekLabel,
  formatWeekRange,
  type CategorySim,
  type EntitySim,
  type SurfaceSim,
} from "@/lib/simulator/engine";
import { GRADE_COLOR, hexToRgba, pct, surfaceTheme } from "@/lib/simulator/theme";

interface Props {
  sim: CategorySim;
  selected: EntitySim;
  onSelectEntity: (id: string) => void;
  loading: boolean;
}

function dotStyle(color: string) {
  return { background: color, boxShadow: `0 0 10px ${color}, 0 0 2px ${color}` };
}

export default function UniverseView({ sim, selected, onSelectEntity, loading }: Props) {
  const { surfaces, entities } = sim;
  const orderedEntities = [...entities].sort(
    (a, b) => (a.officialRank ?? 999) - (b.officialRank ?? 999) || a.name.localeCompare(b.name, "ko"),
  );

  const selectedBars = selected.surfaceRank.map((rk, s) => ({ rk, s }));
  const themeOf = (s: SurfaceSim) => surfaceTheme(s.modelId, s.name, s.index);

  return (
    <section id="universes" className={`relative mx-auto w-full max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 ${loading ? "opacity-60" : ""} transition-opacity`}>
      <SectionHeading
        kicker="01 — PARALLEL UNIVERSES"
        title="6대 AI 평행우주 분기 뷰"
        desc={
          <>
            같은 카테고리 질문에도 ChatGPT·네이버 AI·Claude·Gemini·구글 AI는 서로 다른 브랜드를 추천합니다. 여섯 갈래 우주에서
            <span className="text-slate-100"> 선택한 브랜드가 몇 위인지</span> 나란히 비교하고, 브랜드 이름을 눌러 추적 대상을 바꿔 보세요.
          </>
        }
      />

      <div className="glass relative overflow-hidden rounded-3xl p-4 sm:p-6">
        {/* 추적 브랜드 선택 */}
        <div className="flex flex-col gap-3">
          <div className="scrollbar-none flex items-center gap-2 overflow-x-auto pb-1">
            <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">추적할 브랜드</span>
            {orderedEntities.map((e) => {
              const active = e.id === selected.id;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => onSelectEntity(e.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                    active
                      ? "border-indigo-300/70 bg-indigo-400/20 text-white shadow-[0_0_18px_rgba(99,102,241,0.3)]"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span className={`grid h-4 w-4 place-items-center rounded-full text-[10px] ${active ? "bg-indigo-300 text-slate-950" : "bg-white/10 text-slate-300"}`}>
                    {e.officialRank ?? "–"}
                  </span>
                  {e.name}
                </button>
              );
            })}
          </div>

          {/* 선택 브랜드 요약 */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
            <div className="flex items-baseline gap-2.5">
              <span className="text-[11px] text-slate-400">관측 중</span>
              <h3 className="text-xl font-extrabold text-white sm:text-2xl">{selected.name}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-full border border-white/14 bg-white/[0.06] px-2.5 py-1 text-slate-200">
                공식 종합 {selected.officialRank ?? "–"}위 <span className="font-normal text-slate-500">/ {sim.nEntities}</span>
              </span>
              <span
                className="rounded-full px-2.5 py-1"
                style={{
                  color: GRADE_COLOR[selected.crackGrade],
                  backgroundColor: hexToRgba(GRADE_COLOR[selected.crackGrade], 0.14),
                  border: `1px solid ${hexToRgba(GRADE_COLOR[selected.crackGrade], 0.4)}`,
                }}
              >
                균열 {selected.crackGrade} · {selected.crackScore}점 · {CRACK_GRADE_META[selected.crackGrade].label}
              </span>
              {selected.weekDelta !== null && (
                <span
                  className={`rounded-full border px-2.5 py-1 ${
                    selected.weekDelta > 0
                      ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                      : selected.weekDelta < 0
                        ? "border-rose-400/40 bg-rose-400/10 text-rose-300"
                        : "border-white/10 bg-white/5 text-slate-400"
                  }`}
                >
                  전주 대비 {selected.weekDelta > 0 ? `▲${selected.weekDelta}` : selected.weekDelta < 0 ? `▼${Math.abs(selected.weekDelta)}` : "변동 없음"}
                </span>
              )}
            </div>
            <p className="w-full text-[12.5px] leading-relaxed text-slate-300/90 sm:w-auto sm:flex-1 sm:border-l sm:border-white/10 sm:pl-4">
              {buildDiagnosis(sim, selected)}
            </p>
          </div>
        </div>

        {/* 분기 다이어그램 (데스크톱) */}
        <div className="relative mt-5 hidden h-[104px] lg:block" aria-hidden="true">
          <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 rounded-full border border-white/15 bg-[#0b0e27]/95 px-5 py-2 text-center shadow-[0_0_30px_rgba(99,102,241,0.35)]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-indigo-200/80">질문 코어</div>
            <div className="text-[13px] font-bold text-white">
              “{sim.category.name_ko ?? sim.category.name_en}에서 가장 추천하는 브랜드는?”
            </div>
          </div>
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1200 104" preserveAspectRatio="none">
            <defs>
              {surfaces.map((s) => {
                const t = themeOf(s);
                const cx = 100 + s.index * 200;
                return (
                  <linearGradient key={s.modelId} id={`branch-grad-${s.index}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={t.color} stopOpacity="0.85" />
                    <stop offset="100%" stopColor={t.color} stopOpacity="0.35" />
                  </linearGradient>
                );
              })}
            </defs>
            {surfaces.map((s) => {
              const cx = 100 + s.index * 200;
              return (
                <g key={s.modelId}>
                  <path
                    d={`M600 44 C 600 86, ${cx} 58, ${cx} 100`}
                    fill="none"
                    stroke={`url(#branch-grad-${s.index})`}
                    strokeWidth="1.6"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={`M600 44 C 600 86, ${cx} 58, ${cx} 100`}
                    fill="none"
                    stroke={themeOf(s).color}
                    strokeWidth="2"
                    className="flow-line"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.9"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* 6개 우주 카드 */}
        <div
          id="universe-cards"
          className="scrollbar-none mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:mt-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:pb-0"
        >
          {surfaces.map((s) => {
            const theme = themeOf(s);
            const leader = entities.find((e) => e.id === sim.surfaceLeaders[s.index]?.entityId) ?? null;
            const ranked = entities
              .filter((e) => e.surfaceRank[s.index] !== null)
              .sort((a, b) => (a.surfaceRank[s.index] ?? 99) - (b.surfaceRank[s.index] ?? 99));
            const top = ranked.slice(0, 5);
            const selRank = selected.surfaceRank[s.index];
            const selMentions = selected.mentions[s.index];
            const selTrials = selected.trials[s.index];
            const selInTop = top.some((e) => e.id === selected.id);

            return (
              <article
                key={s.modelId}
                className="relative flex min-w-[80%] shrink-0 snap-center flex-col rounded-2xl border bg-[#090b20]/80 p-3.5 transition sm:min-w-[46%] md:min-w-[31%] lg:min-w-0"
                style={{
                  borderColor: hexToRgba(theme.color, 0.26),
                  background: `linear-gradient(180deg, ${hexToRgba(theme.color, 0.09)}, rgba(9,11,32,0.86) 42%)`,
                }}
              >
                <div
                  className="absolute inset-x-5 top-0 h-[2px] rounded-full"
                  style={{ background: `linear-gradient(90deg, transparent, ${theme.color}, transparent)` }}
                />
                <header className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={dotStyle(theme.color)} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold leading-tight text-white">{s.name}</div>
                      <div className="mt-0.5 truncate text-[10px] text-slate-500">
                        {s.provider ?? "AI 서피스"}
                        <span
                          className="ml-1.5 font-semibold"
                          style={{ color: theme.color }}
                          title="GenRank.com /models · /matrix 표면 가중치"
                        >
                          가중치 {pct(s.weight, 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                </header>

                <div className="mt-3 rounded-xl px-2.5 py-2" style={{ backgroundColor: hexToRgba(theme.color, 0.1) }}>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: theme.color }}>
                    이 우주의 1위
                  </div>
                  <div className="mt-0.5 truncate text-[15px] font-extrabold text-white">{leader?.name ?? "데이터 없음"}</div>
                </div>

                <ol className="mt-2.5 flex-1 space-y-1">
                  {top.length === 0 && <li className="py-4 text-center text-xs text-slate-500">이 우주에는 언급 데이터가 없습니다.</li>}
                  {top.map((e) => {
                    const rk = e.surfaceRank[s.index] ?? 0;
                    const rate = e.rate[s.index];
                    const isSel = e.id === selected.id;
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          onClick={() => onSelectEntity(e.id)}
                          aria-pressed={isSel}
                          className={`w-full rounded-lg px-1.5 py-1 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                            isSel ? "ring-1" : "hover:bg-white/[0.05]"
                          }`}
                          style={
                            isSel
                              ? { backgroundColor: hexToRgba(theme.color, 0.14), borderColor: hexToRgba(theme.color, 0.55), boxShadow: `0 0 0 1px ${hexToRgba(theme.color, 0.45)}` }
                              : undefined
                          }
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className="w-4 shrink-0 text-center text-[11px] font-extrabold tabular-nums"
                              style={{ color: rk === 1 ? theme.color : "#94a3b8" }}
                            >
                              {rk}
                            </span>
                            <span className={`min-w-0 flex-1 truncate text-[12px] ${isSel ? "font-bold text-white" : "text-slate-200"}`}>
                              {e.name}
                            </span>
                            <span className="shrink-0 text-[10.5px] tabular-nums text-slate-400">{pct(rate, 0)}</span>
                          </span>
                          <span className="mt-1 ml-[22px] block h-1.5 overflow-hidden rounded-full bg-white/8">
                            <span
                              className="block h-full rounded-full transition-[width] duration-500"
                              style={{ width: `${Math.max(3, Math.min(100, rate * 100))}%`, backgroundColor: theme.color, opacity: isSel ? 1 : 0.6 }}
                            />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <footer className="mt-2.5 border-t border-white/8 pt-2 text-[10.5px] leading-relaxed text-slate-400">
                  {selRank !== null ? (
                    <>
                      <span className="font-semibold text-slate-200">{theme.short}</span> 우주에서{" "}
                      <span className="font-bold" style={{ color: theme.color }}>
                        {selected.name} {selRank}위
                      </span>{" "}
                      · {selMentions}/{selTrials}회 언급
                      {!selInTop && " (5위 밖)"}
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-slate-200">{theme.short}</span> 우주에서 {selected.name}: 언급 없음
                    </>
                  )}
                </footer>
              </article>
            );
          })}
        </div>

        {/* 선택 브랜드 6우주 요약 + 각주 */}
        <div className="mt-4 flex flex-col gap-3 border-t border-white/8 pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {selectedBars.map(({ rk, s }) => {
              const theme = themeOf(surfaces[s]);
              return (
                <span
                  key={s}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                  style={{ borderColor: hexToRgba(theme.color, 0.35), backgroundColor: hexToRgba(theme.color, 0.09), color: "#e6e9ff" }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: theme.color }} />
                  {theme.short}
                  <span className="font-extrabold tabular-nums" style={{ color: theme.color }}>
                    {rk !== null ? `${rk}위` : "–"}
                  </span>
                </span>
              );
            })}
          </div>
          <p className="text-[10.5px] leading-relaxed text-slate-500 lg:text-right">
            측정 주 {formatWeekLabel(sim.weekStart)} ({formatWeekRange(sim.weekStart)}) · 4주 창 {sim.fromWeek ?? "–"} ~ {sim.toWeek ?? "–"} ·
            방법론 v{sim.weeks[sim.weeks.length - 1]?.methodologyVersion ?? "–"} · <span className="whitespace-nowrap text-slate-400">출처: GenRank.com</span>
            <br className="hidden lg:block" /> 우주 순위 = 각 AI 서피스의 4주 언급 수(mentions) ÷ 시도 수(trials) 언급률 정렬 · 막대의 %는 언급률
          </p>
        </div>
      </div>
    </section>
  );
}
