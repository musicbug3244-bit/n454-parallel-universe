/**
 * 시뮬레이터 계산 엔진 단위 테스트
 * 실행: npm test  (node --test tests/*.test.mjs — Node 24의 TypeScript 타입 스트리핑으로 engine.ts를 직접 import)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildCategorySim,
  buildDiagnosis,
  CRACK_GRADE_META,
  formatWeekLabel,
  formatWeekRange,
  getDomainsForEntity,
  getNeighbors,
  simulateScenario,
  weekNumber,
} from "../src/lib/simulator/engine.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const snapshot = JSON.parse(readFileSync(path.join(__dirname, "..", "src", "snapshot", "snapshot.json"), "utf8"));
const models = snapshot.models.models;
const defaultBundle = snapshot.bundles["software-entertainment-videostreaming"];

test("주차 표기: 일요일 시작 주차 번호와 범위", () => {
  assert.equal(weekNumber("2026-12-20"), 51);
  assert.equal(formatWeekLabel("2026-12-20"), "2026-51주");
  assert.equal(formatWeekRange("2026-12-20"), "12.20 ~ 12.26");
  assert.equal(weekNumber("2026-01-04"), 1);
});

test("기본 카테고리 시뮬레이션: 6개 AI 우주 · 6개 브랜드", () => {
  const sim = buildCategorySim(defaultBundle, models);
  assert.equal(sim.surfaces.length, 6);
  assert.equal(sim.entities.length, 6);
  assert.equal(sim.weekStart, "2026-12-20");
  assert.equal(sim.weeks.length, 8);

  // 가중치 합 = 1
  const wSum = sim.surfaces.reduce((a, s) => a + s.weight, 0);
  assert.ok(Math.abs(wSum - 1) < 1e-9, `weight sum ${wSum}`);

  // 공식 순위는 1..6 유일
  const ranks = sim.entities.map((e) => e.officialRank).sort((a, b) => a - b);
  assert.deepEqual(ranks, [1, 2, 3, 4, 5, 6]);

  for (const e of sim.entities) {
    assert.equal(e.rate.length, 6);
    for (let s = 0; s < 6; s++) {
      assert.ok(e.mentions[s] >= 0 && e.mentions[s] <= e.trials[s], "mentions <= trials");
      assert.ok(e.rate[s] >= 0 && e.rate[s] <= 1);
    }
    assert.ok(e.crackScore >= 0 && e.crackScore <= 100);
    assert.ok(["S", "A", "B", "C"].includes(e.crackGrade));
    assert.ok(CRACK_GRADE_META[e.crackGrade].label.length > 0);
  }
});

test("표면별 순위: 각 우주의 1위는 언급률 최고 브랜드", () => {
  const sim = buildCategorySim(defaultBundle, models);
  for (let s = 0; s < sim.surfaces.length; s++) {
    const leaderId = sim.surfaceLeaders[s].entityId;
    assert.ok(leaderId, "leader exists");
    const leader = sim.entities.find((e) => e.id === leaderId);
    assert.equal(leader.surfaceRank[s], 1);
    for (const e of sim.entities) {
      if (e.id === leaderId) continue;
      assert.ok(leader.rate[s] >= e.rate[s] - 1e-12);
    }
  }
  // 샘플 데이터에서 우주별 1위가 실제로 갈린다 (ChatGPT=넷플릭스, 네이버 브리핑=TVING, 네이버 AI탭=쿠팡플레이)
  const leaders = sim.surfaceLeaders.map((l) => sim.entities.find((e) => e.id === l.entityId).name);
  assert.equal(new Set(leaders).size, 3);
});

test("균열 점수: 균열 브랜드 정렬과 진단 문장", () => {
  const sim = buildCategorySim(defaultBundle, models);
  assert.equal(sim.cracks.length, sim.entities.length);
  for (let i = 1; i < sim.cracks.length; i++) {
    assert.ok(sim.cracks[i - 1].crackScore >= sim.cracks[i].crackScore);
  }
  const sentence = buildDiagnosis(sim, sim.entities[0]);
  assert.ok(sentence.includes("우주"));
});

test("나비효과 시나리오: 기본 배율(모두 1)은 기준 순위와 동일", () => {
  const sim = buildCategorySim(defaultBundle, models);
  const base = simulateScenario(sim, [1, 1, 1, 1, 1, 1]);
  assert.equal(base.changed, false);
  for (const en of base.entries) {
    assert.equal(en.rank, en.baseRank);
    assert.equal(en.delta, 0);
  }
});

test("나비효과 시나리오: 네이버 AI탭 ×2 → TVING 2위→1위 반전", () => {
  const sim = buildCategorySim(defaultBundle, models);
  const tabIdx = sim.surfaces.findIndex((s) => /tab|탭/i.test(`${s.modelId} ${s.name}`));
  assert.ok(tabIdx >= 0);
  const mult = sim.surfaces.map((_, i) => (i === tabIdx ? 2 : 1));
  const sc = simulateScenario(sim, mult);
  const tving = sim.entities.find((e) => e.name === "TVING");
  const entry = sc.byId[tving.id];
  assert.equal(entry.baseRank, 2);
  assert.equal(entry.rank, 1);
  assert.equal(entry.delta, 1);
  assert.equal(sc.changed, true);
  assert.equal(sc.topId, tving.id);
  // 가중치 정규화 합 = 1
  assert.ok(Math.abs(sc.weights.reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test("나비효과 시나리오: 모든 배율이 0이어도 무너지지 않는다", () => {
  const sim = buildCategorySim(defaultBundle, models);
  const sc = simulateScenario(sim, [0, 0, 0, 0, 0, 0]);
  assert.equal(sc.entries.length, sim.entities.length);
  assert.ok(sc.entries.every((e) => Number.isFinite(e.score)));
});

test("그래프 도우미: 동반 언급과 출처 도메인", () => {
  const sim = buildCategorySim(defaultBundle, models);
  const netflix = sim.entities.find((e) => e.name === "넷플릭스");
  const neighbors = getNeighbors(defaultBundle.graph, netflix.id);
  assert.ok(neighbors.length > 0);
  for (let i = 1; i < neighbors.length; i++) {
    assert.ok(neighbors[i - 1].edgeAnswers >= neighbors[i].edgeAnswers);
  }
  const domains = getDomainsForEntity(defaultBundle.graph, netflix.id);
  assert.ok(domains.length > 0);
  for (let i = 1; i < domains.length; i++) {
    assert.ok(domains[i - 1].answers >= domains[i].answers);
  }
});

test("모든 데모 카테고리가 계산 가능하고 등급·순위가 유효", () => {
  for (const [key, bundle] of Object.entries(snapshot.bundles)) {
    const sim = buildCategorySim(bundle, models);
    assert.equal(sim.entities.length, 6, key);
    assert.equal(sim.surfaces.length, 6, key);
    assert.equal(sim.weekStart, "2026-12-20", key);
    const official = sim.entities.map((e) => e.officialRank);
    assert.deepEqual([...official].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6], key);
    for (const e of sim.entities) {
      assert.ok(e.crackScore >= 0 && e.crackScore <= 100, key);
      assert.ok(e.historyRanks.length === 8, key);
    }
  }
});
