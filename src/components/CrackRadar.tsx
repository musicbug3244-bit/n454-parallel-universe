"use client";

import SectionHeading from "./SectionHeading";
import { buildDiagnosis, CRACK_GRADE_META, type CategorySim, type EntitySim } from "@/lib/simulator/engine";
import { GRADE_COLOR, hexToRgba, surfaceTheme } from "@/lib/simulator/theme";

interface Props {
  sim: CategorySim;
  selected: EntitySim;
  onSelectEntity: (id: string) => void;
  loading: boolean;
}

export default function CrackRadar({ sim, selected, onSelectEntity, loading }: Props) {
  const { surfaces, entities, cracks } = sim;
  const heatRows = [...entities]
    .sort((a, b) => (a.officialRank ?? 999) - (b.officialRank ?? 999))
    .slice(0, 8);
  const topCracks = cracks.slice(0, 4);

  return (
    <section id="cracks" className={`relative mx-auto w-full max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 ${loading ? "opacity-60" : ""} transition-opacity`}>
      <SectionHeading
        kicker="02 — UNIVERSE CRACKS"
        title="우주 균열 레이더"
        desc={
          <>
            AI마다 추천이 크게 갈리고 주차별로 순위가 출렁이는 <span className="text-slate-100">‘균열 브랜드’</span>를 포착합니다.
            균열이 큰 브랜드일수록 가중치 변화 한 번에 평행우주가 쉽게 뒤집힙니다. 카드를 누르면 추적 대상이 바뀝니다.
          </>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* 균열 브랜드 목록 */}
        <div className="flex min-w-0 flex-col gap-3 lg:col-span-5">
          {topCracks.map((e, idx) => {
            const isSel = e.id === selected.id;
            const gc = GRADE_COLOR[e.crackGrade];
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => onSelectEntity(e.id)}
                aria-pressed={isSel}
                className={`glass group relative overflow-hidden rounded-2xl p-4 text-left transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                  isSel ? "ring-1 ring-indigo-300/60" : ""
                }`}
                style={isSel ? { borderColor: hexToRgba(gc, 0.5), backgroundColor: hexToRgba(gc, 0.06) } : undefined}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[10.5px] font-semibold text-slate-400">
                      <span>균열 순위 #{idx + 1}</span>
                      <span className="text-slate-600">·</span>
                      <span>공식 종합 {e.officialRank ?? "–"}위</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <h3 className="truncate text-lg font-extrabold text-white">{e.name}</h3>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span
                      className="grid h-9 w-9 place-items-center rounded-xl text-base font-black"
                      style={{ color: gc, backgroundColor: hexToRgba(gc, 0.14), border: `1px solid ${hexToRgba(gc, 0.45)}` }}
                      title={CRACK_GRADE_META[e.crackGrade].label}
                    >
                      {e.crackGrade}
                    </span>
                    <span className="mt-1 text-[10.5px] font-semibold tabular-nums" style={{ color: gc }}>
                      {e.crackScore}점
                    </span>
                  </div>
                </div>

                {/* 6개 우주 순위 미니맵 */}
                <div className="mt-3 grid grid-cols-6 gap-1.5">
                  {surfaces.map((s) => {
                    const theme = surfaceTheme(s.modelId, s.name, s.index);
                    const rk = e.surfaceRank[s.index];
                    return (
                      <div
                        key={s.modelId}
                        className="flex flex-col items-center rounded-lg border px-1 py-1.5"
                        style={{
                          borderColor: hexToRgba(theme.color, rk === 1 ? 0.55 : 0.18),
                          backgroundColor: hexToRgba(theme.color, rk === 1 ? 0.16 : 0.04),
                        }}
                        title={`${theme.short}: ${rk !== null ? `${rk}위` : "언급 없음"}`}
                      >
                        <span className="h-1 w-full rounded-full" style={{ backgroundColor: theme.color, opacity: rk === 1 ? 1 : 0.45 }} />
                        <span className="mt-1 text-[12px] font-extrabold tabular-nums text-white">{rk ?? "–"}</span>
                        <span className="mt-0.5 max-w-full truncate text-[8.5px] text-slate-400">{theme.short}</span>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-2.5 text-[12px] leading-relaxed text-slate-300/90">{buildDiagnosis(sim, e)}</p>

                <div className="mt-2.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                    <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${e.crackScore}%`, background: `linear-gradient(90deg, ${hexToRgba(gc, 0.5)}, ${gc})` }} />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400">{CRACK_GRADE_META[e.crackGrade].label}</span>
                </div>
              </button>
            );
          })}

          <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-3.5 text-[11px] leading-relaxed text-slate-400">
            <p className="font-semibold text-slate-300">균열 지수 계산식</p>
            <p className="mt-1">
              0.55 × 표면 간 언급률 격차(max−min, 60%p 만점) + 0.25 × AI 우주 간 순위 폭 + 0.20 × 최근 6주 순위 변동성
            </p>
            <p className="mt-1 text-slate-500">등급: S ≥ 65 · A ≥ 45 · B ≥ 28 · C &lt; 28 · 데이터: matrix(mentions/trials) + history(주차별 rank)</p>
          </div>
        </div>

        {/* 평행우주 지도 (히트맵) */}
        <div className="glass flex min-w-0 flex-col rounded-3xl p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white sm:text-lg">평행우주 지도</h3>
              <p className="mt-0.5 text-[11.5px] text-slate-400">행 = 브랜드, 열 = AI 우주. 칸의 숫자는 그 우주에서의 순위입니다.</p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10.5px] text-slate-400">밝을수록 상위 순위</span>
          </div>

          <div className="thin-scroll -mx-1 overflow-x-auto px-1 pb-1">
            <div className="min-w-[580px]">
              <div className="grid grid-cols-[minmax(118px,1.35fr)_repeat(6,minmax(0,1fr))_54px] items-end gap-1.5 pb-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">브랜드</span>
                {surfaces.map((s) => {
                  const theme = surfaceTheme(s.modelId, s.name, s.index);
                  return (
                    <span key={s.modelId} className="flex flex-col items-center gap-1 text-center">
                      <span className="h-1.5 w-6 rounded-full" style={{ backgroundColor: theme.color, boxShadow: `0 0 8px ${theme.color}` }} />
                      <span className="max-w-full truncate text-[10.5px] font-semibold text-slate-300">{theme.short}</span>
                    </span>
                  );
                })}
                <span className="text-center text-[10px] font-semibold leading-tight text-slate-500">
                  격차
                  <br />
                  (%p)
                </span>
              </div>

              <div className="space-y-1.5">
                {heatRows.map((e) => {
                  const isSel = e.id === selected.id;
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => onSelectEntity(e.id)}
                      aria-pressed={isSel}
                      className={`grid w-full grid-cols-[minmax(118px,1.35fr)_repeat(6,minmax(0,1fr))_54px] items-center gap-1.5 rounded-xl px-1.5 py-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                        isSel ? "bg-white/[0.07] ring-1 ring-indigo-300/50" : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5 pl-1">
                        <span className="w-4 shrink-0 text-center text-[11px] font-bold tabular-nums text-slate-500">{e.officialRank ?? "–"}</span>
                        <span className={`truncate text-[12.5px] ${isSel ? "font-bold text-white" : "text-slate-200"}`}>{e.name}</span>
                      </span>
                      {surfaces.map((s) => {
                        const theme = surfaceTheme(s.modelId, s.name, s.index);
                        const rk = e.surfaceRank[s.index];
                        const intensity = rk === null ? 0 : rk === 1 ? 0.82 : rk === 2 ? 0.52 : rk === 3 ? 0.32 : rk === 4 ? 0.2 : 0.11;
                        return (
                          <span
                            key={s.modelId}
                            className="grid h-8 place-items-center rounded-lg text-[12.5px] font-extrabold tabular-nums"
                            style={{
                              backgroundColor: rk === null ? "rgba(255,255,255,0.03)" : hexToRgba(theme.color, intensity),
                              color: rk === null ? "#64748b" : rk <= 2 ? "#060816" : "#eef1ff",
                              border: `1px solid ${hexToRgba(theme.color, rk === 1 ? 0.7 : 0.14)}`,
                            }}
                          >
                            {rk !== null ? `${rk}위` : "–"}
                          </span>
                        );
                      })}
                      <span className="text-center text-[11px] font-semibold tabular-nums text-slate-300">{e.disagreementPts.toFixed(0)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="mt-3 text-[10.5px] leading-relaxed text-slate-500">
            표면 간 언급률 격차 = 6개 AI 우주 중 가장 높은 언급률과 가장 낮은 언급률의 차이(%p). 순위는 각 우주의 언급 수(mentions) 기준이며,
            공식 종합 순위는 GenRank.com의 가중 점수로 매겨집니다.
          </p>
        </div>
      </div>
    </section>
  );
}
