"use client";

import { useMemo } from "react";
import type { CategoryGraphResponse } from "@/lib/genrank/types";
import { getDomainsForEntity, getNeighbors, type EntitySim, type ScenarioResult } from "@/lib/simulator/engine";

interface Props {
  graph: CategoryGraphResponse | null;
  selected: EntitySim;
  scenario: ScenarioResult;
  isModified: boolean;
  onSelectEntity: (id: string) => void;
  className?: string;
}

const DOMAIN_TYPE_LABEL: Record<string, string> = {
  portal: "포털",
  social: "소셜",
  community: "커뮤니티",
  directory: "디렉터리",
  shopping: "쇼핑",
  media: "미디어",
  reference: "레퍼런스",
  public: "공공",
  other: "기타",
};

const DOMAIN_TYPE_COLOR: Record<string, string> = {
  portal: "#34d399",
  social: "#38bdf8",
  community: "#e879f9",
  directory: "#facc15",
  shopping: "#fb923c",
  media: "#f472b6",
  reference: "#818cf8",
  public: "#2dd4bf",
  other: "#94a3b8",
};

function clipName(name: string, max = 9): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

export default function GraphConstellation({ graph, selected, scenario, isModified, onSelectEntity, className = "" }: Props) {
  const neighbors = useMemo(() => getNeighbors(graph, selected.id).slice(0, 5), [graph, selected.id]);
  const domains = useMemo(() => getDomainsForEntity(graph, selected.id).slice(0, 6), [graph, selected.id]);
  const maxEdge = Math.max(1, ...neighbors.map((n) => n.edgeAnswers));
  const maxDomain = Math.max(1, ...domains.map((d) => d.answers));

  const positions = neighbors.map((_, i) => {
    const k = Math.max(1, neighbors.length);
    const angle = (-90 + (i * 360) / k) * (Math.PI / 180);
    const rf = i % 2 === 0 ? 1 : 0.78;
    return { x: 50 + Math.cos(angle) * 35 * rf, y: 50 + Math.sin(angle) * 32 * rf };
  });

  return (
    <div id="graph-card" className={`glass rounded-3xl p-4 sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white sm:text-lg">동반 언급 성운 · 출처</h3>
          <p className="mt-0.5 text-[11.5px] text-slate-400">
            <span className="font-semibold text-slate-200">{selected.name}</span>과(와) 같은 답변에서 함께 언급된 브랜드, 그리고 그 답변들이 인용한 웹 출처입니다.
          </p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10.5px] text-slate-400">최근 4주 · /graph</span>
      </div>

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        {/* 성운 그래프 */}
        <div className="min-w-0">
          {neighbors.length === 0 ? (
            <div className="grid h-64 place-items-center rounded-2xl border border-dashed border-white/12 text-center text-xs text-slate-500">
              그래프 상위 노드에 이 브랜드의 동반 언급 데이터가 없습니다.
            </div>
          ) : (
            <>
              <div className="relative mx-auto aspect-[11/8] w-full max-w-[460px]">
                <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <radialGradient id="constellation-core" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="rgba(244,114,182,0.32)" />
                      <stop offset="100%" stopColor="rgba(244,114,182,0)" />
                    </radialGradient>
                  </defs>
                  <circle cx="50" cy="50" r="30" fill="url(#constellation-core)" />
                  {neighbors.map((n, i) => {
                    const p = positions[i];
                    const w = 1 + (n.edgeAnswers / maxEdge) * 4.5;
                    return (
                      <g key={n.id}>
                        <line x1="50" y1="50" x2={p.x} y2={p.y} stroke="rgba(165,180,252,0.28)" strokeWidth={w + 2} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
                        <line x1="50" y1="50" x2={p.x} y2={p.y} stroke="#8b9bff" strokeWidth={w} vectorEffect="non-scaling-stroke" strokeLinecap="round" opacity="0.85" />
                      </g>
                    );
                  })}
                </svg>

                {/* 중심 브랜드 */}
                <div className="absolute left-1/2 top-1/2 z-10 w-[34%] -translate-x-1/2 -translate-y-1/2">
                  <div className="pulse-ring rounded-2xl border border-pink-300/60 bg-[#1a0f2e]/95 px-2 py-2.5 text-center shadow-[0_0_28px_rgba(244,114,182,0.45)]">
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-pink-200/80">중심 브랜드</div>
                    <div className="mt-0.5 truncate text-[12.5px] font-extrabold text-white" title={selected.name}>
                      {clipName(selected.name, 10)}
                    </div>
                    <div className="text-[10px] text-slate-400">공식 {selected.officialRank ?? "–"}위</div>
                  </div>
                </div>

                {/* 이웃 브랜드 */}
                {neighbors.map((n, i) => {
                  const p = positions[i];
                  const entry = scenario.byId[n.id];
                  const delta = isModified && entry ? entry.delta : 0;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onSelectEntity(n.id)}
                      className="absolute z-10 max-w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-white/15 bg-[#0a0d24]/92 px-2 py-1.5 text-center transition hover:border-indigo-300/60 hover:bg-[#12163a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                      style={{ left: `${p.x}%`, top: `${p.y}%` }}
                      title={`${n.name} — 함께 언급 ${n.edgeAnswers}회 · 질문 ${n.questions}개 · AI ${n.surfaces}개`}
                    >
                      <span className="block truncate text-[11px] font-bold text-slate-100">{clipName(n.name, 8)}</span>
                      <span className="mt-0.5 flex items-center justify-center gap-1 text-[9.5px] text-slate-400">
                        <span>{n.rank}위</span>
                        <span className="text-slate-600">·</span>
                        <span>{n.edgeAnswers}회</span>
                        {delta !== 0 && (
                          <span className={delta > 0 ? "font-bold text-emerald-300" : "font-bold text-rose-300"}>
                            {delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <ul className="mt-2 space-y-1.5">
                {neighbors.slice(0, 4).map((n) => (
                  <li key={n.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/6 bg-white/[0.03] px-2.5 py-1.5 text-[11px]">
                    <span className="min-w-0 truncate font-semibold text-slate-200">{n.name}</span>
                    <span className="shrink-0 text-slate-400">
                      함께 언급 <span className="font-bold text-slate-200">{n.edgeAnswers}회</span> · 질문 {n.questions} · AI {n.surfaces}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
                선 굵기 = 두 브랜드가 같은 답변에서 함께 언급된 횟수(answers). 노드를 누르면 그 브랜드로 추적 대상이 바뀝니다.
              </p>
            </>
          )}
        </div>

        {/* 출처 도메인 */}
        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[13px] font-bold text-slate-100">언급 답변의 출처 도메인</h4>
            <span className="text-[10px] text-slate-500">answers 기준</span>
          </div>
          {domains.length === 0 ? (
            <div className="grid h-40 place-items-center rounded-2xl border border-dashed border-white/12 text-center text-xs text-slate-500">
              이 브랜드의 출처 도메인 데이터가 없습니다.
            </div>
          ) : (
            <ul className="space-y-2">
              {domains.map((d) => {
                const color = DOMAIN_TYPE_COLOR[d.type] ?? DOMAIN_TYPE_COLOR.other;
                return (
                  <li key={d.domain} className="rounded-xl border border-white/7 bg-white/[0.03] px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[10px] font-black uppercase"
                          style={{ color, backgroundColor: `${color}1f`, border: `1px solid ${color}55` }}
                        >
                          {d.domain.slice(0, 1)}
                        </span>
                        <span className="truncate text-[12px] font-semibold text-slate-100">{d.domain}</span>
                        <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold" style={{ color, backgroundColor: `${color}1a` }}>
                          {DOMAIN_TYPE_LABEL[d.type] ?? d.type}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] font-bold tabular-nums text-slate-200">{d.answers}회</span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/8">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(4, (d.answers / maxDomain) * 100)}%`, backgroundColor: color, opacity: 0.8 }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
            GenRank.com이 집계한 답변 인용 출처(sources.links → domains)입니다. 출처가 브랜드를 보증한다는 뜻은 아닙니다.
          </p>
        </div>
      </div>
    </div>
  );
}
