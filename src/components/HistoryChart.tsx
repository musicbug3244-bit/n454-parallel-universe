"use client";

import { useEffect, useMemo, useState } from "react";
import { formatWeekLabel, type CategorySim, type EntitySim } from "@/lib/simulator/engine";

interface Props {
  sim: CategorySim;
  selected: EntitySim;
  className?: string;
}

interface Segment {
  points: { x: number; y: number }[];
}

/** 주차별 순위 궤적 — HTML 텍스트(선명) + SVG 선(스케일 자유) 하이브리드 */
export default function HistoryChart({ sim, selected, className = "" }: Props) {
  const { weeks, entities, nEntities } = sim;
  const [hover, setHover] = useState(weeks.length - 1);

  useEffect(() => {
    setHover(weeks.length - 1);
  }, [selected.id, sim.category.key, weeks.length]);

  const yPct = (rank: number) => {
    if (nEntities <= 1) return 50;
    return 4 + ((rank - 1) / (nEntities - 1)) * 92;
  };
  const xPct = (i: number) => {
    if (weeks.length <= 1) return 50;
    return 2 + (i / (weeks.length - 1)) * 96;
  };

  const order = useMemo(
    () => [...entities].sort((a, b) => (a.officialRank ?? 999) - (b.officialRank ?? 999)),
    [entities],
  );

  // 방법론 버전이 바뀐 지점에서 선을 끊는다 (서로 다른 버전의 순위를 이어 그리지 않도록)
  const breakAfter = useMemo(() => {
    const set = new Set<number>();
    weeks.forEach((w, i) => {
      if (w.versionChangeBefore && i > 0) set.add(i - 1);
    });
    return set;
  }, [weeks]);

  function buildSegments(ranks: (number | null)[]): Segment[] {
    const segs: Segment[] = [];
    let cur: { x: number; y: number }[] = [];
    for (let i = 0; i < weeks.length; i++) {
      const rk = ranks[i];
      if (rk === null) {
        if (cur.length > 0) segs.push({ points: cur });
        cur = [];
        continue;
      }
      cur.push({ x: xPct(i), y: yPct(rk) });
      if (breakAfter.has(i)) {
        if (cur.length > 0) segs.push({ points: cur });
        cur = [];
      }
    }
    if (cur.length > 0) segs.push({ points: cur });
    return segs;
  }

  if (weeks.length === 0) {
    return (
      <div id="history-card" className={`glass rounded-3xl p-5 ${className}`}>
        <h3 className="text-base font-bold text-white sm:text-lg">주차별 순위 궤적</h3>
        <p className="mt-6 text-center text-sm text-slate-400">이 카테고리에는 아직 주차별 히스토리 데이터가 없습니다.</p>
      </div>
    );
  }

  const hoverWeek = weeks[Math.min(hover, weeks.length - 1)];
  const hoverRank = selected.historyRanks[hover] ?? null;
  const hoverScore = selected.historyScores[hover] ?? null;

  const breakMarkers = weeks
    .map((w, i) => ({ w, i }))
    .filter(({ w, i }) => w.versionChangeBefore && i > 0)
    .map(({ w, i }) => ({
      x: (xPct(i - 1) + xPct(i)) / 2,
      label: `v${weeks[i - 1].methodologyVersion ?? "?"} → v${w.methodologyVersion ?? "?"}`,
    }));

  const tickRanks = nEntities <= 6 ? Array.from({ length: nEntities }, (_, i) => i + 1) : [1, 2, 3, Math.ceil(nEntities / 2), nEntities];

  return (
    <div id="history-card" className={`glass rounded-3xl p-4 sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white sm:text-lg">최근 {weeks.length}주 순위 궤적</h3>
          <p className="mt-0.5 text-[11.5px] text-slate-400">
            굵은 선 = <span className="font-semibold text-pink-300">{selected.name}</span> · 가는 선 = 같은 카테고리 다른 브랜드
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-1.5 text-right">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {hoverWeek.label} · {hoverWeek.rangeLabel}
          </div>
          <div className="text-[12.5px] font-bold text-white">
            {hoverRank !== null ? `${hoverRank}위` : "기록 없음"}
            {hoverScore !== null && <span className="ml-1.5 text-[11px] font-normal text-slate-400">점수 {hoverScore.toFixed(3)}</span>}
          </div>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        {/* Y축 눈금 */}
        <div className="relative h-52 w-7 shrink-0 sm:h-64" aria-hidden="true">
          {tickRanks.map((r) => (
            <span
              key={r}
              className="absolute right-0 -translate-y-1/2 text-[10px] tabular-nums text-slate-500"
              style={{ top: `${yPct(r)}%` }}
            >
              {r}위
            </span>
          ))}
        </div>

        {/* 플롯 */}
        <div className="relative h-52 min-w-0 flex-1 sm:h-64">
          {/* 가로 격자 */}
          {tickRanks.map((r) => (
            <div
              key={r}
              className="pointer-events-none absolute inset-x-0 border-t border-white/[0.07]"
              style={{ top: `${yPct(r)}%` }}
              aria-hidden="true"
            />
          ))}

          {/* 방법론 버전 변경 표시 */}
          {breakMarkers.map((m, idx) => (
            <div key={idx} className="pointer-events-none absolute inset-y-0" style={{ left: `${m.x}%` }} aria-hidden="true">
              <div className="h-full border-l border-dashed border-amber-300/45" />
              <span className="absolute -top-0.5 left-1 whitespace-nowrap rounded bg-amber-300/10 px-1 text-[8.5px] font-medium text-amber-200/85">
                {m.label}
              </span>
            </div>
          ))}

          {/* 선 그래프 */}
          <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {order.map((e) => {
              if (e.id === selected.id) return null;
              const segs = buildSegments(e.historyRanks);
              return segs.map((seg, si) =>
                seg.points.length >= 2 ? (
                  <polyline
                    key={`${e.id}-${si}`}
                    points={seg.points.map((p) => `${p.x},${p.y}`).join(" ")}
                    fill="none"
                    stroke="rgba(148,163,184,0.32)"
                    strokeWidth="1.1"
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ) : null,
              );
            })}
            {buildSegments(selected.historyRanks).map((seg, si) =>
              seg.points.length >= 2 ? (
                <polyline
                  key={`sel-${si}`}
                  points={seg.points.map((p) => `${p.x},${p.y}`).join(" ")}
                  fill="none"
                  stroke="#f472b6"
                  strokeWidth="2.6"
                  vectorEffect="non-scaling-stroke"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  style={{ filter: "drop-shadow(0 0 6px rgba(244,114,182,0.75))" }}
                />
              ) : null,
            )}
          </svg>

          {/* 선택 브랜드 점 */}
          {weeks.map((w, i) => {
            const rk = selected.historyRanks[i];
            if (rk === null) return null;
            const active = i === hover;
            return (
              <span
                key={w.weekStart}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b0e24] transition-transform ${
                  active ? "h-3.5 w-3.5 scale-110" : "h-2.5 w-2.5"
                }`}
                style={{ left: `${xPct(i)}%`, top: `${yPct(rk)}%`, backgroundColor: "#f472b6", boxShadow: active ? "0 0 14px rgba(244,114,182,0.9)" : undefined }}
                title={`${w.label}: ${selected.name} ${rk}위`}
              />
            );
          })}

          {/* 호버 열 */}
          <div className="pointer-events-none absolute inset-y-0" style={{ left: `${xPct(hover)}%` }} aria-hidden="true">
            <div className="h-full border-l border-white/20" />
          </div>

          <div className="absolute inset-0 flex" role="group" aria-label="주차별 순위 확인">
            {weeks.map((w, i) => (
              <button
                key={w.weekStart}
                type="button"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => setHover(i)}
                aria-label={`${w.label} ${selected.name} ${selected.historyRanks[i] ?? "기록 없음"}${selected.historyRanks[i] ? "위" : ""}`}
                className="h-full flex-1 cursor-default rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70"
              />
            ))}
          </div>
        </div>
      </div>

      {/* X축 라벨 */}
      <div className="mt-1.5 flex pl-9">
        {weeks.map((w, i) => (
          <span
            key={w.weekStart}
            className={`flex-1 text-center text-[9.5px] tabular-nums sm:text-[10.5px] ${i === hover ? "font-bold text-pink-200" : "text-slate-500"}`}
          >
            {formatWeekLabel(w.weekStart).replace(/^\d{4}-/, "")}
          </span>
        ))}
      </div>

      <p className="mt-2.5 text-[10.5px] leading-relaxed text-slate-500">
        세로축 = 공식 종합 순위(위로 갈수록 상위). 점선은 방법론 버전이 바뀐 주차이며, 버전이 다른 구간의 선은 이어 그리지 않습니다.
        데이터: /categories/{"{"}key{"}"}/history (weeks={weeks.length}) · 출처: GenRank.com
      </p>
    </div>
  );
}
