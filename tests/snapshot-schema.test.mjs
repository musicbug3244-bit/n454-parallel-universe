/**
 * DEMO SNAPSHOT이 GenRank.com API v2(docs.md · OpenAPI 2.11.1) 응답 스키마와
 * 같은 필드명·중첩 구조를 유지하는지 검사한다. (실 API 모드와 동일한 코드 경로로 렌더되기 위한 전제)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const snapshot = JSON.parse(readFileSync(path.join(__dirname, "..", "src", "snapshot", "snapshot.json"), "utf8"));

const META_KEYS = ["api_version", "language", "scope", "region_id", "methodology_version", "week_start", "measured_at", "generated_at"];
const CATEGORY_KEYS = ["key", "name_ko", "name_en", "level", "geo_mode"];
const SURFACE_ROLES = ["scored", "observed"];

function assertMeta(meta, label) {
  for (const k of META_KEYS) assert.ok(k in meta, `${label}.meta.${k}`);
  assert.equal(meta.api_version, "v2");
  assert.equal(meta.language, "ko");
  assert.match(meta.week_start, /^\d{4}-\d{2}-\d{2}$/);
}

test("스냅샷 메타와 주차", () => {
  assert.equal(snapshot.meta.week_start, "2026-12-20");
  assert.equal(snapshot.meta.default_category, "software-entertainment-videostreaming");
  assert.ok(snapshot.meta.note.includes("DEMO SNAPSHOT"));
});

test("/models 응답 형태", () => {
  assertMeta(snapshot.models.meta, "models");
  assert.equal(snapshot.models.models.length, 6);
  for (const m of snapshot.models.models) {
    assert.ok(m.model_id && m.name && m.provider);
    assert.ok(SURFACE_ROLES.includes(m.role));
    assert.ok(typeof m.weight === "number");
  }
  const sum = snapshot.models.models.reduce((a, m) => a + m.weight, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `weights sum ${sum}`);
});

test("/categories 응답 형태", () => {
  assertMeta(snapshot.categories.meta, "categories");
  assert.equal(snapshot.categories.total, snapshot.categories.categories.length);
  assert.equal(snapshot.categories.categories.length, 14);
  for (const c of snapshot.categories.categories) {
    for (const k of ["key", "name_ko", "name_en", "questions", "brands", "leaders"]) {
      assert.ok(k in c, `category ${c.key} ${k}`);
    }
    assert.equal(c.leaders.length, 3);
    for (const l of c.leaders) assert.ok(l.id && l.name && typeof l.score === "number");
  }
});

test("카테고리 번들: matrix · history · graph 스키마와 참조 무결성", () => {
  const keys = snapshot.categories.categories.map((c) => c.key);
  assert.deepEqual(Object.keys(snapshot.bundles).sort(), [...keys].sort());

  for (const [key, bundle] of Object.entries(snapshot.bundles)) {
    const { category, matrix, history, graph } = bundle;

    // category ref
    for (const k of CATEGORY_KEYS) assert.ok(k in category, `${key}.category.${k}`);
    assert.equal(category.key, key);

    // matrix
    assertMeta(matrix.meta, `${key}.matrix`);
    assert.equal(matrix.category.key, key);
    assert.ok(matrix.window.from_week && matrix.window.to_week);
    assert.equal(matrix.surfaces.length, 6);
    for (const s of matrix.surfaces) {
      assert.ok(s.model_id && s.name && SURFACE_ROLES.includes(s.role));
      assert.ok(typeof s.weight === "number" && s.weight >= 0);
    }
    const rowIds = new Set();
    for (const r of matrix.rows) {
      assert.match(r.id, /^[0-9a-f-]{36}$/);
      assert.ok(r.name && typeof r.rank === "number" && r.rank >= 1);
      assert.equal(r.cells.length, matrix.surfaces.length);
      assert.equal(r.pinned, false);
      assert.equal(r.total.mentions, r.cells.reduce((a, c) => a + c.mentions, 0));
      assert.equal(r.total.trials, r.cells.reduce((a, c) => a + c.trials, 0));
      r.cells.forEach((cell, i) => {
        assert.equal(cell.model_id, matrix.surfaces[i].model_id);
        assert.ok(cell.mentions >= 0 && cell.mentions <= cell.trials && cell.trials > 0);
      });
      rowIds.add(r.id);
    }
    assert.equal(new Set(matrix.rows.map((r) => r.rank)).size, matrix.rows.length, "ranks unique");

    // history
    assertMeta(history.meta, `${key}.history`);
    assert.equal(history.weeks.length, 8);
    for (let i = 1; i < history.weeks.length; i++) {
      assert.ok(history.weeks[i - 1].week_start < history.weeks[i].week_start, "weeks ascending");
    }
    assert.equal(history.weeks[history.weeks.length - 1].week_start, matrix.meta.week_start);
    const weekSet = new Set(history.weeks.map((w) => w.week_start));
    const entityIds = new Set(history.entities.map((e) => e.id));
    for (const e of history.entities) assert.ok(rowIds.has(e.id), "history entity in matrix rows");
    assert.equal(history.points.length, history.weeks.length * history.entities.length);
    for (const p of history.points) {
      assert.ok(weekSet.has(p.week_start));
      assert.ok(entityIds.has(p.entity_id));
      assert.ok(p.rank >= 1 && p.rank <= history.entities.length);
      assert.ok(typeof p.score === "number");
    }
    for (const e of history.entities) {
      const last = history.points.find((p) => p.entity_id === e.id && p.week_start === matrix.meta.week_start);
      assert.equal(last.rank, e.current_rank);
      const row = matrix.rows.find((r) => r.id === e.id);
      assert.equal(row.rank, e.current_rank, "matrix rank == history current_rank");
    }

    // graph
    assertMeta(graph.meta, `${key}.graph`);
    assert.equal(graph.window.weeks, 4);
    const nodeIds = new Set(graph.nodes.map((n) => n.id));
    for (const n of graph.nodes) assert.ok(rowIds.has(n.id) && n.answers > 0);
    for (const e of graph.edges) {
      assert.ok(nodeIds.has(e.a) && nodeIds.has(e.b));
      assert.ok(e.answers >= 2 && e.questions >= 1 && e.surfaces >= 2);
    }
    const domainSet = new Set(graph.sources.domains.map((d) => d.domain));
    for (const d of graph.sources.domains) assert.ok(d.domain && d.type && d.answers > 0);
    for (const l of graph.sources.links) {
      assert.ok(domainSet.has(l.domain), "link domain exists");
      assert.ok(nodeIds.has(l.entity_id), "link entity exists");
      assert.ok(l.answers >= 1);
    }
    for (const e of graph.sources.entities) assert.ok(nodeIds.has(e.id));
  }
});

test("민감 정보 없음: 스냅샷에 API 키·비밀값이 없다", () => {
  const text = JSON.stringify(snapshot);
  assert.equal(/grk_[A-Za-z0-9]{10,}/.test(text), false);
  assert.equal(/Bearer\s+[A-Za-z0-9]/.test(text), false);
});
