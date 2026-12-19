"use client";

import { useMemo, type CSSProperties } from "react";
import type { CategoryGraphResponse } from "@/lib/genrank/types";
import SectionHeading from "./SectionHeading";
import HistoryChart from "./HistoryChart";
import GraphConstellation from "./GraphConstellation";
import { type CategorySim, type EntitySim, type ScenarioResult, formatWeekLabel } from "@/lib/simulator/engine";
import { hexToRgba, pct, surfaceTheme } from "@/lib/simulator/theme";

interface Props {
  sim: CategorySim;
  graph: CategoryGraphResponse | null;
  selected: EntitySim;
  scenario: ScenarioResult;
  multipliers: number[];
  onChangeMultipliers: (next: number[]) => void;
  onSelectEntity: (id: string) => void;
  loading: boolean;
}

const PRESET_DEFS: { label: string; re: RegExp }[] = [
  { label: "네이버 AI탭", re: /(naver.*tab|브리핑.*탭|ai\s*탭)/i },
  { label: "네이버 AI 브리핑", re: /(briefing|브리핑)/i },
  { label: "Claude", re: /(claude|anthropic)/i },
  { label: "ChatGPT", re: /(chatgpt|openai)/i },
  { label: "Gemini", re: /gemini/i },
  { label: "구글 AI 개요", re: /(overview|개요)/i },
];

export default function ButterflySimulator({
  sim,
  graph,
  selected,
  scenario,
  multipliers,
  onChangeMultipliers,
  onSelectEntity,
  loading,
}: Props) {
  const isModified = multipliers.some((m) => Math.abs(m - 1) > 1e-6);
  const selectedEntry = scenario.byId[selected.id] ?? null;
  const maxScore = Math.max(1e-6, ...scenario.entries.map((e) => e.score));

  const presets = useMemo(() => {
    const used = new Set<number>();
    const out: { label: string; idx: number }[] = [];
    for (const def of PRESET_DEFS) {
      const idx = sim.surfaces.findIndex((s) => def.re.test(`${s.modelId} ${s.name}`));
      if (idx >= 0 && !used.has(idx)) {
        used.add(idx);
        out.push({ label: def.label, idx });
      }
    }
    return out;
  }, [sim.surfaces]);

  const activePreset = presets.find(
    (p) => Math.abs(multipliers[p.idx] - 2) < 1e-6 && multipliers.every((m, i) => (i === p.idx ? true : Math.abs(m - 1) < 1e-6)),
  );

  function reset() {
    onChangeMultipliers(sim.surfaces.map(() => 1));
  }

  function applyPreset(idx: number) {
    onChangeMultipliers(sim.surfaces.map((_, i) => (i === idx ? 2 : 1)));
  }

  function setMultiplier(idx: number, value: number) {
    const next = [...multipliers];
    next[idx] = value;
    onChangeMultipliers(next);
  }

  const flipped = isModified && selectedEntry !== null && selectedEntry.delta !== 0;
  const baselineTop = sim.entities.find((e) => e.baselineRank === 1);
  const scenarioTop = scenario.topId ? sim.entities.find((e) => e.id === scenario.topId) : null;
  const topFlipped = isModified && baselineTop && scenarioTop && baselineTop.id !== scenarioTop.id;

  return (
    <section id="butterfly" className={`relative mx-auto w-full max-w-7xl px-4 pb-14 sm:px-6 sm:pb-20 ${loading ? "opacity-60" : ""} transition-opacity`}>
      <SectionHeading
        kicker="03 — BUTTERFLY EFFECT"
        title="나비효과 시뮬레이터"
        desc={
          <>
            특정 AI의 추천 가중치가 바뀌면 내 브랜드의 평행우주는 어떻게 뒤집힐까요? 슬라이더로 가상 가중치를 조절해
            <span className="text-slate-100"> 순위 반전·함께 언급되는 브랜드·최근 순위 궤적</span>을 한 화면에서 확인하세요.
          </>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* 가중치 조절 */}
        <div id="butterfly-controls" className="glass min-w-0 rounded-3xl p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white sm:text-lg">AI 우주 가중치 조절</h3>
              <p className="mt-0.5 text-[11.5px] text-slate-400">기본값은 /models의 현재 표면 가중치입니다. ×1 = 유지, ×2 = 두 배.</p>
            </div>
            {isModified && (
              <button
                type="button"
                onClick={reset}
                className="shrink-0 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                초기화
              </button>
            )}
          </div>

          <div className="mt-3.5 space-y-2.5">
            {sim.surfaces.map((s) => {
              const theme = surfaceTheme(s.modelId, s.name, s.index);
              const m = multipliers[s.index] ?? 1;
              const nowWeight = scenario.weights[s.index] ?? 0;
              return (
                <div key={s.modelId} className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="flex items-center gap-2 text-[12.5px] font-bold text-white">
                      <span className="h-2 w-2 rounded-full" style={{ background: theme.color, boxShadow: `0 0 8px ${theme.color}` }} />
                      {theme.short}
                    </span>
                    <span className="flex items-center gap-2 text-[11px] tabular-nums">
                      <span
                        className="rounded-md border px-1.5 py-0.5 font-extrabold"
                        style={{ color: theme.color, borderColor: hexToRgba(theme.color, 0.35), backgroundColor: hexToRgba(theme.color, 0.1) }}
                      >
                        ×{m.toFixed(2)}
                      </span>
                      <span className="text-slate-300">
                        우주 가중치 <b className="text-white">{pct(nowWeight)}</b>
                      </span>
                      <span className="text-slate-600">기본 {pct(s.weight)}</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={m}
                    onChange={(e) => setMultiplier(s.index, Number(e.target.value))}
                    aria-label={`${theme.short} 가중치 배율`}
                    className="orbit-range mt-1"
                    style={{ "--thumb-color": theme.color } as CSSProperties}
                  />
                  <div className="flex justify-between text-[9px] tabular-nums text-slate-500">
                    <span>0 (배제)</span>
                    <span>×1 기본</span>
                    <span>×2 (2배)</span>
                  </div>
                  {Math.abs(nowWeight - s.weight) > 0.005 && (
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/8">
                      <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${Math.min(100, nowWeight * 100 * 2)}%`, backgroundColor: theme.color }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 프리셋 */}
          {presets.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-400">원클릭 나비효과</div>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((p) => {
                  const active = activePreset?.idx === p.idx;
                  const theme = surfaceTheme(sim.surfaces[p.idx].modelId, sim.surfaces[p.idx].name, p.idx);
                  return (
                    <button
                      key={p.idx}
                      type="button"
                      onClick={() => applyPreset(p.idx)}
                      className={`rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                        active ? "text-white" : "border-white/12 bg-white/[0.04] text-slate-300 hover:border-white/30 hover:text-white"
                      }`}
                      style={
                        active
                          ? { borderColor: hexToRgba(theme.color, 0.65), backgroundColor: hexToRgba(theme.color, 0.18), boxShadow: `0 0 18px ${hexToRgba(theme.color, 0.35)}` }
                          : undefined
                      }
                    >
                      {p.label} ×2
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="mt-3.5 text-[10.5px] leading-relaxed text-slate-500">
            시뮬레이션 점수 = Σ(정규화 가중치 × mentions/trials). 사용자가 조작한 <span className="text-slate-400">가상 시나리오</span>이며
            GenRank.com 공식 종합 점수·순위와 다를 수 있고, GenRank.com의 견해가 아닙니다.
          </p>
        </div>

        {/* 시나리오 결과 */}
        <div id="butterfly-result" className="glass min-w-0 rounded-3xl p-4 sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white sm:text-lg">가상 우주 순위</h3>
              <p className="mt-0.5 text-[11.5px] text-slate-400">
                {isModified ? "바뀐 가중치로 다시 계산한 순위" : "현재 가중치 기준 시뮬레이션 순위"} · 기준 측정 주 {formatWeekLabel(sim.weekStart)}
              </p>
            </div>
            {selectedEntry && (
              <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200">
                {selected.name} · {selectedEntry.baseRank}위 → {selectedEntry.rank}위
              </span>
            )}
          </div>

          <div className="mt-3">
            {flipped && selectedEntry ? (
              <div className="flip-flash rounded-2xl border border-pink-400/50 bg-gradient-to-r from-pink-500/15 to-indigo-500/10 px-4 py-3">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-pink-200/90">⚡ 평행우주가 뒤집혔습니다</div>
                <div className="mt-0.5 text-[15px] font-extrabold text-white sm:text-base">
                  {selected.name}: {selectedEntry.baseRank}위 <span className="text-pink-300">→</span> {selectedEntry.rank}위{" "}
                  <span className="text-[12px] font-bold text-pink-200">
                    ({selectedEntry.delta > 0 ? `▲${selectedEntry.delta} 상승` : `▼${Math.abs(selectedEntry.delta)} 하락`})
                  </span>
                </div>
                {topFlipped && baselineTop && scenarioTop && (
                  <p className="mt-1 text-[11.5px] text-pink-100/85">
                    이 우주의 1위도 바뀝니다: {baselineTop.name} → {scenarioTop.name}
                  </p>
                )}
              </div>
            ) : isModified ? (
              <div className="rounded-2xl border border-indigo-300/30 bg-indigo-400/[0.08] px-4 py-3 text-[12.5px] leading-relaxed text-indigo-100">
                가중치를 바꿨지만 <b>{selected.name}</b>의 순위는 <b>{selectedEntry?.rank ?? "–"}위</b> 그대로입니다.
                {topFlipped && baselineTop && scenarioTop ? ` 대신 이 우주의 1위가 ${baselineTop.name} → ${scenarioTop.name}로 바뀌었습니다.` : " 다른 브랜드를 추적하거나 가중치를 더 크게 바꿔 보세요."}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[12.5px] leading-relaxed text-slate-300">
                슬라이더나 <span className="font-semibold text-white">원클릭 나비효과</span>로 특정 AI의 추천 가중치를 바꾸면, 평행우주가 어떻게 뒤집히는지 볼 수 있습니다.
              </div>
            )}
          </div>

          <ol className="mt-3 space-y-1.5">
            {scenario.entries.map((en) => {
              const e = sim.entities.find((x) => x.id === en.entityId);
              if (!e) return null;
              const isSel = e.id === selected.id;
              const deltaShow = isModified ? en.delta : 0;
              return (
                <li key={en.entityId}>
                  <button
                    type="button"
                    onClick={() => onSelectEntity(e.id)}
                    aria-pressed={isSel}
                    className={`flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                      isSel ? "border-pink-300/55 bg-pink-400/[0.08]" : "border-white/6 bg-white/[0.02] hover:bg-white/[0.05]"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border text-[14px] font-black tabular-nums ${
                        en.rank === 1 ? "border-amber-300/60 bg-amber-300/15 text-amber-200" : "border-white/12 bg-white/5 text-slate-200"
                      }`}
                    >
                      {en.rank}
                    </span>
                    <span
                      className={`w-11 shrink-0 text-center text-[11px] font-extrabold tabular-nums ${
                        deltaShow > 0 ? "text-emerald-300" : deltaShow < 0 ? "text-rose-300" : "text-slate-500"
                      }`}
                    >
                      {deltaShow > 0 ? `▲${deltaShow}` : deltaShow < 0 ? `▼${Math.abs(deltaShow)}` : isModified ? "–" : ""}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-baseline gap-1.5">
                          <span className={`truncate text-[12.5px] ${isSel ? "font-extrabold text-white" : "font-semibold text-slate-200"}`}>{e.name}</span>
                          <span className="shrink-0 text-[10px] text-slate-500">공식 {e.officialRank ?? "–"}위</span>
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-300">{(en.score * 100).toFixed(1)}</span>
                      </span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/8">
                        <span
                          className="block h-full rounded-full transition-[width] duration-500"
                          style={{
                            width: `${Math.max(3, (en.score / maxScore) * 100)}%`,
                            background: isSel ? "linear-gradient(90deg, #8b9bff, #f472b6)" : "rgba(139,155,255,0.5)",
                          }}
                        />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <p className="mt-2.5 text-[10.5px] leading-relaxed text-slate-500">
            점수(오른쪽 숫자)는 0~100 스케일의 가중 언급률(Σ 가중치×mentions/trials×100)입니다. 왼쪽 배지는 기준 가중치 대비 순위 변화(▲ 상승 · ▼ 하락).
            원시 수치: /categories/{"{"}key{"}"}/matrix (mentions · trials) · 출처: GenRank.com
          </p>
        </div>
      </div>

      <HistoryChart sim={sim} selected={selected} className="mt-4" />
      <GraphConstellation graph={graph} selected={selected} scenario={scenario} isModified={isModified} onSelectEntity={onSelectEntity} className="mt-4" />
    </section>
  );
}
