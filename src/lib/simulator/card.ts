import type { CategorySim, CrackGrade, EntitySim, ScenarioResult } from "./engine";
import { CRACK_GRADE_META, buildDiagnosis, formatWeekLabel, formatWeekRange } from "./engine";
import { surfaceTheme } from "./theme";

export interface CardAiRank {
  name: string;
  short: string;
  rank: number | null;
  rate: number;
  mentions: number;
  trials: number;
  color: string;
}

export interface DiagnosisCardModel {
  brand: string;
  categoryName: string;
  weekLabel: string;
  weekRange: string;
  weekStart: string;
  methodologyVersion: string | null;
  mode: "live" | "snapshot";
  officialRank: number | null;
  totalEntities: number;
  crackScore: number;
  crackGrade: CrackGrade;
  gradeLabel: string;
  diagnosis: string;
  aiRanks: CardAiRank[];
  scenario: { label: string; from: number; to: number; delta: number } | null;
  sourceNote: string;
}

export function buildCardModel(args: {
  sim: CategorySim;
  selected: EntitySim;
  scenario: ScenarioResult;
  multipliers: number[];
  mode: "live" | "snapshot";
}): DiagnosisCardModel {
  const { sim, selected, scenario, multipliers, mode } = args;
  const isModified = multipliers.some((m) => Math.abs(m - 1) > 1e-6);
  const entry = scenario.byId[selected.id];

  let scenarioInfo: DiagnosisCardModel["scenario"] = null;
  if (isModified && entry) {
    const parts: string[] = [];
    sim.surfaces.forEach((s, i) => {
      const m = multipliers[i];
      if (Math.abs(m - 1) <= 1e-6) return;
      const theme = surfaceTheme(s.modelId, s.name, s.index);
      if (m <= 0.001) parts.push(`${theme.short} 배제`);
      else parts.push(`${theme.short} ×${Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1)}`);
    });
    scenarioInfo = {
      label: parts.join(" · ") || "가상 가중치",
      from: entry.baseRank,
      to: entry.rank,
      delta: entry.delta,
    };
  }

  const lastWeek = sim.weeks[sim.weeks.length - 1];

  return {
    brand: selected.name,
    categoryName: sim.category.name_ko ?? sim.category.name_en,
    weekLabel: formatWeekLabel(sim.weekStart),
    weekRange: formatWeekRange(sim.weekStart),
    weekStart: sim.weekStart,
    methodologyVersion: lastWeek?.methodologyVersion ?? null,
    mode,
    officialRank: selected.officialRank,
    totalEntities: sim.nEntities,
    crackScore: selected.crackScore,
    crackGrade: selected.crackGrade,
    gradeLabel: CRACK_GRADE_META[selected.crackGrade].label,
    diagnosis: buildDiagnosis(sim, selected),
    aiRanks: sim.surfaces.map((s, i) => {
      const theme = surfaceTheme(s.modelId, s.name, s.index);
      return {
        name: s.name,
        short: theme.short,
        rank: selected.surfaceRank[i],
        rate: selected.rate[i],
        mentions: selected.mentions[i],
        trials: selected.trials[i],
        color: theme.color,
      };
    }),
    scenario: scenarioInfo,
    sourceNote: mode === "live" ? "출처: GenRank.com · 실시간 API v2" : "DEMO SNAPSHOT(샘플 데이터) · 출처: GenRank.com API v2 스키마",
  };
}
