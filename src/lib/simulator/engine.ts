/**
 * 평행우주 시뮬레이터 계산 엔진 (순수 함수 · 서버/클라이언트 공용)
 *
 * 입력: GenRank.com API v2 응답 번들(matrix · history · graph)
 * 출력: 6개 AI 우주별 순위, 균열 지수, 가중치 시나리오(나비효과), 그래프 이웃 등.
 *
 * 주의(정직성):
 *  - 각 AI 우주의 순위는 matrix 셀의 원시 카운트(mentions / trials)로 계산한 "언급률" 정렬이다.
 *  - 가중치 시나리오 점수는 Σ(가중치 × mentions/trials) 로 계산한 가상 값이며
 *    GenRank.com 공식 종합 점수(비공개 가중합)와 다를 수 있다. UI에도 그대로 표기한다.
 */
import type { CategoryBundle, CategoryGraphResponse, CategoryRef, MatrixRow, SurfaceInfo } from "../genrank/types";

export type CrackGrade = "S" | "A" | "B" | "C";

export const CRACK_GRADE_META: Record<CrackGrade, { label: string; description: string }> = {
  S: { label: "초신성 균열", description: "AI마다 추천이 크게 갈리고 순위도 자주 출렁입니다." },
  A: { label: "강한 균열", description: "AI별 추천 차이가 뚜렷해 우주가 쉽게 뒤집힙니다." },
  B: { label: "잔물결", description: "어느 정도 차이는 있지만 순위는 대체로 안정적입니다." },
  C: { label: "안정 궤도", description: "모든 AI 우주에서 비슷한 순위를 유지합니다." },
};

export interface SurfaceSim {
  index: number;
  modelId: string;
  name: string;
  provider: string | null;
  role: "scored" | "observed";
  /** 정규화(합=1) 가중치 */
  weight: number;
  /** API가 준 원래 가중치 */
  rawWeight: number;
}

export interface EntitySim {
  id: string;
  slug: string | null;
  name: string;
  officialRank: number | null;
  mentions: number[];
  trials: number[];
  /** mentions / trials (0~1) */
  rate: number[];
  /** 각 AI 우주에서의 순위 (1부터, 언급 0이면 null) */
  surfaceRank: (number | null)[];
  overallMentions: number;
  overallTrials: number;
  baselineScore: number;
  baselineRank: number;
  prevWeekRank: number | null;
  /** 전주 대비 변화 (양수 = 상승) */
  weekDelta: number | null;
  /** 표면 간 언급률 격차 (max - min, %p) */
  disagreementPts: number;
  /** AI 우주 간 순위 폭 (max rank - min rank) */
  rankSpread: number;
  /** 0~1로 정규화한 최근 6주 순위 변동성 */
  volatilityNorm: number;
  /** 0~100 */
  crackScore: number;
  crackGrade: CrackGrade;
  bestSurface: { index: number; rank: number } | null;
  worstSurface: { index: number; rank: number } | null;
  historyRanks: (number | null)[];
  historyScores: (number | null)[];
}

export interface WeekPoint {
  weekStart: string;
  label: string;
  rangeLabel: string;
  methodologyVersion: string | null;
  /** 직전 주차와 주 방법론 버전이 바뀐 지점 (차트에 점선으로 표시) */
  versionChangeBefore: boolean;
}

export interface CategorySim {
  category: CategoryRef;
  weekStart: string;
  fromWeek: string | null;
  toWeek: string | null;
  surfaces: SurfaceSim[];
  entities: EntitySim[];
  cracks: EntitySim[];
  surfaceLeaders: { surfaceIndex: number; entityId: string | null }[];
  weeks: WeekPoint[];
  nEntities: number;
  windowWeeks: number;
}

/* ── 날짜/주차 표기 ─────────────────────────────────────── */

const DAY_MS = 86_400_000;

export function weekNumber(weekStart: string): number {
  const ms = Date.parse(`${weekStart}T00:00:00Z`);
  if (!Number.isFinite(ms)) return 0;
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const firstDay = Date.UTC(year, 0, 1);
  const firstDow = new Date(firstDay).getUTCDay();
  const firstSunday = firstDay + ((7 - firstDow) % 7) * DAY_MS;
  if (ms < firstSunday) {
    // 연말 주차가 다음 해 1주차로 넘어가는 경우
    const prevFirst = Date.UTC(year - 1, 0, 1);
    const prevDow = new Date(prevFirst).getUTCDay();
    const prevSunday = prevFirst + ((7 - prevDow) % 7) * DAY_MS;
    return Math.floor((ms - prevSunday) / (7 * DAY_MS)) + 1;
  }
  return Math.floor((ms - firstSunday) / (7 * DAY_MS)) + 1;
}

export function formatWeekLabel(weekStart: string): string {
  const ms = Date.parse(`${weekStart}T00:00:00Z`);
  if (!Number.isFinite(ms)) return weekStart;
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${weekNumber(weekStart)}주`;
}

export function formatWeekRange(weekStart: string): string {
  const ms = Date.parse(`${weekStart}T00:00:00Z`);
  if (!Number.isFinite(ms)) return weekStart;
  const a = new Date(ms);
  const b = new Date(ms + 6 * DAY_MS);
  return `${a.getUTCMonth() + 1}.${a.getUTCDate()} ~ ${b.getUTCMonth() + 1}.${b.getUTCDate()}`;
}

function majorVersion(v: string | null | undefined): string | null {
  if (!v) return null;
  const m = String(v).trim().match(/^v?(\d+)/i);
  return m ? m[1] : null;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

/* ── 메인: 번들 → 시뮬레이션 모델 ───────────────────────── */

export function buildCategorySim(bundle: CategoryBundle, models: SurfaceInfo[] = []): CategorySim {
  const { matrix, history, graph } = bundle;
  const rows: MatrixRow[] = [...(matrix.rows ?? [])].sort((a, b) => {
    const ra = a.rank ?? Number.MAX_SAFE_INTEGER;
    const rb = b.rank ?? Number.MAX_SAFE_INTEGER;
    return ra - rb || a.name.localeCompare(b.name, "ko");
  });
  const n = rows.length;

  const modelByKey = new Map<string, SurfaceInfo>();
  for (const m of models) {
    modelByKey.set(m.model_id, m);
  }

  const rawSurfaces = matrix.surfaces ?? [];
  const rawWeights = rawSurfaces.map((s, i) => {
    const w = typeof s.weight === "number" && Number.isFinite(s.weight) ? s.weight : modelByKey.get(s.model_id)?.weight ?? 0;
    return Number.isFinite(w) && w >= 0 ? w : 0;
  });
  const weightSum = rawWeights.reduce((a, b) => a + b, 0);

  const surfaces: SurfaceSim[] = rawSurfaces.map((s, i) => ({
    index: i,
    modelId: s.model_id,
    name: s.name || modelByKey.get(s.model_id)?.name || s.model_id,
    provider: modelByKey.get(s.model_id)?.provider ?? null,
    role: s.role ?? "scored",
    weight: weightSum > 0 ? rawWeights[i] / weightSum : 1 / Math.max(1, rawSurfaces.length),
    rawWeight: rawWeights[i],
  }));
  const sCount = surfaces.length;

  // 표면별 순위: mentions 내림차순 (동점이면 공식 종합 순위)
  const surfaceRankByRow = new Map<string, (number | null)[]>();
  for (const r of rows) surfaceRankByRow.set(r.id, new Array(sCount).fill(null));
  for (let s = 0; s < sCount; s++) {
    const withMentions = rows
      .map((r) => ({ id: r.id, m: r.cells?.[s]?.mentions ?? 0, official: r.rank ?? Number.MAX_SAFE_INTEGER }))
      .filter((x) => x.m > 0)
      .sort((a, b) => b.m - a.m || a.official - b.official);
    withMentions.forEach((x, i) => {
      const arr = surfaceRankByRow.get(x.id)!;
      arr[s] = i + 1;
    });
  }

  // History
  const rawWeeks = [...(history.weeks ?? [])].sort((a, b) => a.week_start.localeCompare(b.week_start));
  const weeks: WeekPoint[] = rawWeeks.map((w, i) => {
    const prev = i > 0 ? rawWeeks[i - 1] : null;
    const prevMajor = majorVersion(prev?.methodology_version);
    const curMajor = majorVersion(w.methodology_version);
    return {
      weekStart: w.week_start,
      label: formatWeekLabel(w.week_start),
      rangeLabel: formatWeekRange(w.week_start),
      methodologyVersion: w.methodology_version ?? null,
      versionChangeBefore: Boolean(prev && prevMajor && curMajor && prevMajor !== curMajor),
    };
  });
  const weekIndex = new Map<string, number>();
  weeks.forEach((w, i) => weekIndex.set(w.weekStart, i));

  const histRanks = new Map<string, (number | null)[]>();
  const histScores = new Map<string, (number | null)[]>();
  for (const r of rows) {
    histRanks.set(r.id, new Array(weeks.length).fill(null));
    histScores.set(r.id, new Array(weeks.length).fill(null));
  }
  for (const p of history.points ?? []) {
    const wi = weekIndex.get(p.week_start);
    if (wi === undefined) continue;
    const ranks = histRanks.get(p.entity_id);
    if (ranks) ranks[wi] = p.rank ?? null;
    const scores = histScores.get(p.entity_id);
    if (scores) scores[wi] = p.score ?? null;
  }
  const historyEntityRank = new Map<string, number | null>();
  for (const e of history.entities ?? []) historyEntityRank.set(e.id, e.current_rank ?? null);

  // 엔티티별 계산
  const entities: EntitySim[] = rows.map((r) => {
    const mentions: number[] = [];
    const trials: number[] = [];
    const rate: number[] = [];
    for (let s = 0; s < sCount; s++) {
      const cell = r.cells?.[s];
      const m = cell?.mentions ?? 0;
      const t = cell?.trials ?? 0;
      mentions.push(m);
      trials.push(t);
      rate.push(t > 0 ? m / t : 0);
    }
    const surfaceRank = surfaceRankByRow.get(r.id) ?? new Array(sCount).fill(null);
    const baselineScore = rate.reduce((acc, rr, s) => acc + surfaces[s].weight * rr, 0);
    const officialRank = r.rank ?? historyEntityRank.get(r.id) ?? null;

    const knownRanks = surfaceRank.filter((x): x is number => typeof x === "number");
    const rankSpread = knownRanks.length >= 2 ? Math.max(...knownRanks) - Math.min(...knownRanks) : 0;

    let bestSurface: { index: number; rank: number } | null = null;
    let worstSurface: { index: number; rank: number } | null = null;
    for (let s = 0; s < surfaceRank.length; s++) {
      const rk = surfaceRank[s];
      if (rk === null) continue;
      if (bestSurface === null || rk < bestSurface.rank) bestSurface = { index: s, rank: rk };
      if (worstSurface === null || rk > worstSurface.rank) worstSurface = { index: s, rank: rk };
    }

    const rates = rate.filter((_, s) => trials[s] > 0);
    const disagreementPts = rates.length >= 2 ? round1((Math.max(...rates) - Math.min(...rates)) * 100) : 0;

    const hr = histRanks.get(r.id) ?? [];
    const recent = hr.slice(-6).filter((x): x is number => typeof x === "number");
    let volatilityNorm = 0;
    if (recent.length >= 2 && n > 1) {
      const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
      const variance = recent.reduce((a, b) => a + (b - mean) ** 2, 0) / recent.length;
      volatilityNorm = clamp(Math.sqrt(variance) / (n - 1), 0, 1);
    }

    const disagreementNorm = clamp(disagreementPts / 60, 0, 1) * 100;
    const spreadNorm = clamp(rankSpread / Math.max(1, n - 1), 0, 1) * 100;
    const volNorm100 = volatilityNorm * 100;
    const crackScore = Math.round(clamp(0.55 * disagreementNorm + 0.25 * spreadNorm + 0.2 * volNorm100, 0, 100));
    const crackGrade: CrackGrade = crackScore >= 65 ? "S" : crackScore >= 45 ? "A" : crackScore >= 28 ? "B" : "C";

    const prevWeekRank = hr.length >= 2 ? hr[hr.length - 2] : null;
    const weekDelta = prevWeekRank !== null && officialRank !== null ? prevWeekRank - officialRank : null;

    return {
      id: r.id,
      slug: r.slug ?? null,
      name: r.name,
      officialRank,
      mentions,
      trials,
      rate,
      surfaceRank,
      overallMentions: r.total?.mentions ?? mentions.reduce((a, b) => a + b, 0),
      overallTrials: r.total?.trials ?? trials.reduce((a, b) => a + b, 0),
      baselineScore,
      baselineRank: 0,
      prevWeekRank,
      weekDelta,
      disagreementPts,
      rankSpread,
      volatilityNorm,
      crackScore,
      crackGrade,
      bestSurface,
      worstSurface,
      historyRanks: histRanks.get(r.id) ?? [],
      historyScores: histScores.get(r.id) ?? [],
    };
  });

  // 기본 가중치 기준 시뮬레이션 순위
  const baselineOrder = [...entities].sort(
    (a, b) => b.baselineScore - a.baselineScore || (a.officialRank ?? 999) - (b.officialRank ?? 999),
  );
  baselineOrder.forEach((e, i) => {
    e.baselineRank = i + 1;
  });

  const cracks = [...entities].sort((a, b) => b.crackScore - a.crackScore || b.disagreementPts - a.disagreementPts);

  const surfaceLeaders = surfaces.map((s) => {
    const leader = entities.find((e) => e.surfaceRank[s.index] === 1);
    return { surfaceIndex: s.index, entityId: leader?.id ?? null };
  });

  return {
    category: matrix.category ?? bundle.category,
    weekStart: matrix.meta?.week_start ?? weeks[weeks.length - 1]?.weekStart ?? "",
    fromWeek: matrix.window?.from_week ?? graph?.window?.from_week ?? null,
    toWeek: matrix.window?.to_week ?? graph?.window?.to_week ?? null,
    surfaces,
    entities,
    cracks,
    surfaceLeaders,
    weeks,
    nEntities: n,
    windowWeeks: graph?.window?.weeks ?? 4,
  };
}

/* ── 나비효과: 가중치 시나리오 ──────────────────────────── */

export interface ScenarioEntry {
  entityId: string;
  score: number;
  rank: number;
  baseRank: number;
  /** 양수 = 상승 (예: +2 → 2계단 상승) */
  delta: number;
  rankBySurface: (number | null)[];
}

export interface ScenarioResult {
  entries: ScenarioEntry[];
  byId: Record<string, ScenarioEntry>;
  topId: string | null;
  /** 시나리오에 적용된 정규화 가중치 */
  weights: number[];
  changed: boolean;
}

/**
 * multipliers: 표면별 배율(기본 1). 예) [1,1,2,1,1,1] → 네이버 AI탭 가중치 2배.
 * 점수 = Σ (정규화 가중치 × mentions/trials).
 */
export function simulateScenario(sim: CategorySim, multipliers: number[]): ScenarioResult {
  const sCount = sim.surfaces.length;
  const raw = sim.surfaces.map((s, i) => s.weight * Math.max(0, multipliers[i] ?? 1));
  const total = raw.reduce((a, b) => a + b, 0);
  const weights = total > 0 ? raw.map((w) => w / total) : sim.surfaces.map(() => 1 / Math.max(1, sCount));

  const scored = sim.entities.map((e) => {
    const score = e.rate.reduce((acc, r, s) => acc + weights[s] * r, 0);
    return { entity: e, score };
  });
  scored.sort((a, b) => b.score - a.score || (a.entity.officialRank ?? 999) - (b.entity.officialRank ?? 999));

  const entries: ScenarioEntry[] = scored.map((x, i) => {
    const rank = i + 1;
    return {
      entityId: x.entity.id,
      score: x.score,
      rank,
      baseRank: x.entity.baselineRank,
      delta: x.entity.baselineRank - rank,
      rankBySurface: x.entity.surfaceRank,
    };
  });

  const byId: Record<string, ScenarioEntry> = {};
  for (const en of entries) byId[en.entityId] = en;

  return {
    entries,
    byId,
    topId: entries[0]?.entityId ?? null,
    weights,
    changed: entries.some((e) => e.delta !== 0),
  };
}

/* ── 그래프 도우미 ──────────────────────────────────────── */

export interface NeighborView {
  id: string;
  name: string;
  rank: number;
  answers: number;
  edgeAnswers: number;
  questions: number;
  surfaces: number;
}

export function getNeighbors(graph: CategoryGraphResponse | null | undefined, entityId: string): NeighborView[] {
  if (!graph || !Array.isArray(graph.edges) || !Array.isArray(graph.nodes)) return [];
  const nodeById = new Map(graph.nodes.map((nd) => [nd.id, nd]));
  const out: NeighborView[] = [];
  for (const e of graph.edges) {
    let otherId: string | null = null;
    if (e.a === entityId) otherId = e.b;
    else if (e.b === entityId) otherId = e.a;
    if (!otherId) continue;
    const other = nodeById.get(otherId);
    if (!other) continue;
    out.push({
      id: other.id,
      name: other.name,
      rank: other.rank,
      answers: other.answers,
      edgeAnswers: e.answers,
      questions: e.questions,
      surfaces: e.surfaces,
    });
  }
  return out.sort((a, b) => b.edgeAnswers - a.edgeAnswers);
}

export interface DomainView {
  domain: string;
  type: string;
  answers: number;
}

/** 선택한 브랜드를 언급한 답변들이 인용한 출처 도메인 */
export function getDomainsForEntity(graph: CategoryGraphResponse | null | undefined, entityId: string): DomainView[] {
  if (!graph?.sources) return [];
  const domains = graph.sources.domains ?? [];
  const links = (graph.sources.links ?? []).filter((l) => l.entity_id === entityId);
  const byDomain = new Map<string, DomainView>();
  for (const l of links) {
    const meta = domains.find((d) => d.domain === l.domain);
    byDomain.set(l.domain, { domain: l.domain, type: meta?.type ?? "other", answers: l.answers });
  }
  return [...byDomain.values()].sort((a, b) => b.answers - a.answers);
}

/* ── 진단 문장 ──────────────────────────────────────────── */

export function buildDiagnosis(sim: CategorySim, entity: EntitySim): string {
  if (sim.surfaces.length === 0) return `${entity.name}의 AI 우주 순위를 계산할 데이터가 없습니다.`;
  const best = entity.bestSurface;
  const worst = entity.worstSurface;
  if (!best || !worst) return `${entity.name}은 아직 어떤 AI 우주에서도 언급되지 않았습니다.`;
  if (best.rank === worst.rank) {
    return `6개 AI 우주 모두에서 ${best.rank}위 — 궤도가 흔들리지 않는 브랜드입니다.`;
  }
  const bestName = sim.surfaces[best.index]?.name ?? "AI";
  const worstName = sim.surfaces[worst.index]?.name ?? "AI";
  return `${bestName} 우주에서는 ${best.rank}위, ${worstName} 우주에서는 ${worst.rank}위 — 언급률 격차 ${entity.disagreementPts}%p.`;
}
