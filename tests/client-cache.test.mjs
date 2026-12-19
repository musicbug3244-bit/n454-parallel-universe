/**
 * GenRank API 클라이언트 캐시·레이트리밋 방어 테스트 (실제 네트워크 없이 fetch 모킹)
 * - 키가 없으면 NO_API_KEY
 * - 200 응답을 주차 캐시에 저장하고, 같은 주차에는 재호출하지 않음 (fetch 1회)
 * - 401/429 오류 시 캐시가 있으면 stale로 폴백하고, 429는 쿨다운을 건다
 * - 키가 잘못돼도 매 요청마다 API를 두드리지 않는다
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  __resetGenRankStateForTests,
  genrankGet,
  isGenRankConfigured,
  kstWeekStartMs,
  toKstDateString,
} from "../src/lib/genrank/client.ts";

const currentWeekStart = toKstDateString(kstWeekStartMs());

function mockResponse(status, body, headers = {}) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function freshCacheDir() {
  return mkdtempSync(path.join(os.tmpdir(), "genrank-test-"));
}

test("키 미설정: isGenRankConfigured=false, genrankGet은 NO_API_KEY로 실패", async () => {
  const dir = freshCacheDir();
  const prevKey = process.env.GENRANK_API_KEY;
  const prevDir = process.env.GENRANK_CACHE_DIR;
  delete process.env.GENRANK_API_KEY;
  process.env.GENRANK_CACHE_DIR = dir;
  __resetGenRankStateForTests();
  try {
    assert.equal(isGenRankConfigured(), false);
    await assert.rejects(() => genrankGet("/categories"), (err) => err.code === "NO_API_KEY");
  } finally {
    if (prevKey !== undefined) process.env.GENRANK_API_KEY = prevKey;
    if (prevDir !== undefined) process.env.GENRANK_CACHE_DIR = prevDir;
    else delete process.env.GENRANK_CACHE_DIR;
    __resetGenRankStateForTests();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("200 응답 캐시: 같은 주차 두 번째 호출은 네트워크를 쓰지 않는다", async () => {
  const dir = freshCacheDir();
  const prevKey = process.env.GENRANK_API_KEY;
  const prevDir = process.env.GENRANK_CACHE_DIR;
  process.env.GENRANK_API_KEY = "grk_test_key_for_unit_tests";
  process.env.GENRANK_CACHE_DIR = dir;
  __resetGenRankStateForTests();

  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    calls += 1;
    assert.match(String(url), /^https:\/\/www\.genrank\.com\/api\/v2\/categories\?language=ko$/);
    assert.equal(init.headers.Authorization, "Bearer grk_test_key_for_unit_tests");
    return mockResponse(200, { meta: { api_version: "v2", week_start: currentWeekStart }, categories: [], total: 0 }, { etag: '"etag-1"' });
  };

  try {
    const first = await genrankGet("/categories", {});
    assert.equal(first.provenance, "live");
    assert.equal(first.etag, '"etag-1"');

    const second = await genrankGet("/categories", {});
    assert.equal(second.provenance, "cache");
    assert.deepEqual(second.data, first.data);
    assert.equal(calls, 1, "두 번째 호출은 캐시 사용 (fetch 1회)");
  } finally {
    globalThis.fetch = originalFetch;
    if (prevKey !== undefined) process.env.GENRANK_API_KEY = prevKey;
    else delete process.env.GENRANK_API_KEY;
    if (prevDir !== undefined) process.env.GENRANK_CACHE_DIR = prevDir;
    else delete process.env.GENRANK_CACHE_DIR;
    __resetGenRankStateForTests();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("401 후 캐시 폴백 + 쿨다운: 캐시가 있으면 stale로 돌려주고 반복 호출하지 않는다", async () => {
  const dir = freshCacheDir();
  const prevKey = process.env.GENRANK_API_KEY;
  const prevDir = process.env.GENRANK_CACHE_DIR;
  process.env.GENRANK_API_KEY = "grk_expired_key";
  process.env.GENRANK_CACHE_DIR = dir;
  __resetGenRankStateForTests();

  // 1) 정상 응답으로 캐시를 만들어 둔다
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return mockResponse(200, { meta: { api_version: "v2", week_start: currentWeekStart }, ok: 1 });
  };
  try {
    const live = await genrankGet("/models", {});
    assert.equal(live.provenance, "live");
    assert.equal(calls, 1);

    // 2) 캐시 파일을 "지난 주에 받은 것"처럼 조작 → 이번 호출에서 재검증 시도
    const { readFileSync, writeFileSync, readdirSync } = await import("node:fs");
    const file = readdirSync(dir).find((f) => f.endsWith(".json") && f !== "usage.json");
    assert.ok(file, "cache file exists");
    const p = path.join(dir, file);
    const entry = JSON.parse(readFileSync(p, "utf8"));
    entry.fetchedAt = Date.now() - 8 * 24 * 3600 * 1000; // 8일 전 (주차 경계 지남)
    writeFileSync(p, JSON.stringify(entry));
    __resetGenRankStateForTests(); // 메모리 캐시를 비워 디스크의 "지난 주" 캐시를 다시 읽게 한다

    // 3) 이제부터 API는 401
    globalThis.fetch = async () => {
      calls += 1;
      return mockResponse(401, { error: "Unauthorized", code: "UNAUTHORIZED" });
    };
    const stale = await genrankGet("/models", {});
    assert.equal(stale.provenance, "stale");
    assert.equal(stale.data.ok, 1);
    const callsAfter401 = calls;
    assert.equal(callsAfter401, 2);

    // 4) 쿨다운 중에는 다시 네트워크를 두드리지 않는다
    const again = await genrankGet("/models", {});
    assert.equal(again.provenance, "stale");
    assert.equal(calls, callsAfter401, "쿨다운 동안 fetch 호출 없음");
  } finally {
    globalThis.fetch = originalFetch;
    if (prevKey !== undefined) process.env.GENRANK_API_KEY = prevKey;
    else delete process.env.GENRANK_API_KEY;
    if (prevDir !== undefined) process.env.GENRANK_CACHE_DIR = prevDir;
    else delete process.env.GENRANK_CACHE_DIR;
    __resetGenRankStateForTests();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("429 응답: 캐시가 없으면 RATE_LIMITED 오류로 끝나고, 다시 호출해도 쿨다운으로 즉시 실패", async () => {
  const dir = freshCacheDir();
  const prevKey = process.env.GENRANK_API_KEY;
  const prevDir = process.env.GENRANK_CACHE_DIR;
  process.env.GENRANK_API_KEY = "grk_rate_limited_key";
  process.env.GENRANK_CACHE_DIR = dir;
  __resetGenRankStateForTests();

  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return mockResponse(429, { error: "Too many requests", code: "RATE_LIMITED" }, { "retry-after": "30" });
  };
  try {
    await assert.rejects(() => genrankGet("/categories/services-health-dental/matrix", {}), (err) => err.code === "RATE_LIMITED" && err.status === 429);
    assert.equal(calls, 1);
    await assert.rejects(() => genrankGet("/categories/services-health-dental/matrix", {}), (err) => err.code === "COOLDOWN");
    assert.equal(calls, 1, "쿨다운 중에는 재시도하지 않음");
  } finally {
    globalThis.fetch = originalFetch;
    if (prevKey !== undefined) process.env.GENRANK_API_KEY = prevKey;
    else delete process.env.GENRANK_API_KEY;
    if (prevDir !== undefined) process.env.GENRANK_CACHE_DIR = prevDir;
    else delete process.env.GENRANK_CACHE_DIR;
    __resetGenRankStateForTests();
    rmSync(dir, { recursive: true, force: true });
  }
});
