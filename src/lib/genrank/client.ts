/**
 * GenRank.com API v2 서버 전용 클라이언트 (캐시 · 레이트리밋 방어 · 장애 격리)
 *
 * - API 키는 서버 환경변수 GENRANK_API_KEY 로만 읽는다. 브라우저로 나가지 않는다.
 * - 응답은 "주차(week_start)" 경계(일요일 00:00 KST)까지 재사용한다. (주간 지수이므로)
 * - 레이트리밋: 분당 10 · 일 100 · 월 1,000회(개발 트랙 키는 20/1,000/10,000).
 *   · 캐시를 항상 먼저 본다 → 카테고리 1개당 주 1회 약 3~5콜만 발생
 *   · 일일 소프트 한도(기본 95)에 가까워지면 실시간 호출을 멈추고 캐시/스냅샷으로 폴백
 *   · 429/503 Retry-After 를 존중해 쿨다운을 건다
 *   · If-None-Match(ETag) 재검증으로 304 응답 시 본문 전송을 아낀다
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const API_BASE = "https://www.genrank.com/api/v2";
const LANGUAGE = "ko";
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 9_000;

export class GenRankError extends Error {
  readonly code: string;
  readonly status?: number;
  constructor(message: string, code: string, status?: number) {
    super(message);
    this.name = "GenRankError";
    this.code = code;
    this.status = status;
  }
}

export interface GenRankResult<T> {
  data: T;
  provenance: "live" | "cache" | "stale";
  fetchedAt: string;
  etag: string | null;
}

interface CacheEntry {
  key: string;
  etag: string | null;
  fetchedAt: number;
  data: unknown;
}

interface UsageFile {
  kstDate: string;
  dayCount: number;
  kstMonth: string;
  monthCount: number;
  lastQuota?: {
    dailyLimit: number | null;
    dailyRemaining: number | null;
    monthlyLimit: number | null;
    monthlyRemaining: number | null;
    rateLimit: number | null;
    rateRemaining: number | null;
  } | null;
}

export interface QuotaSnapshot {
  dailyLimit: number | null;
  dailyRemaining: number | null;
  monthlyLimit: number | null;
  monthlyRemaining: number | null;
  rateLimit: number | null;
  rateRemaining: number | null;
  localDayCount: number;
}

/* ── 메모리 상태 ─────────────────────────────────────────── */

const memoryCache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<GenRankResult<unknown>>>();
let cooldownUntil = 0;
let cooldownReason: string | null = null;
let cacheDirOverride: string | null = null;

function cacheDir(): string {
  const dir =
    cacheDirOverride ||
    process.env.GENRANK_CACHE_DIR ||
    path.join(process.cwd(), ".cache", "genrank");
  try {
    mkdirSync(dir, { recursive: true });
  } catch {
    // 읽기 전용 배포 환경(serverless 등)에서는 /tmp 사용
    const fallback = path.join("/tmp", "genrank-cache");
    try {
      mkdirSync(fallback, { recursive: true });
    } catch {
      /* 무시: 캐시 없이 동작 */
    }
    cacheDirOverride = fallback;
    return fallback;
  }
  return dir;
}

export function isGenRankConfigured(): boolean {
  return Boolean(process.env.GENRANK_API_KEY?.trim());
}

/* ── 주차 계산 (일요일 00:00 KST 시작) ───────────────────── */

export function kstWeekStartMs(nowMs: number = Date.now()): number {
  const kst = new Date(nowMs + KST_OFFSET_MS);
  const dayStartUtc = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()) - KST_OFFSET_MS;
  const dow = kst.getUTCDay(); // 0 = 일요일
  return dayStartUtc - dow * 86_400_000;
}

export function nextWeekBoundaryMs(nowMs: number = Date.now()): number {
  return kstWeekStartMs(nowMs) + 7 * 86_400_000;
}

export function toKstDateString(ms: number = Date.now()): string {
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/* ── 파일 캐시 ───────────────────────────────────────────── */

function hashKey(key: string): string {
  return createHash("sha1").update(key).digest("hex");
}

function cachePath(key: string): string {
  return path.join(cacheDir(), `${hashKey(key)}.json`);
}

function cacheValidUntil(entry: CacheEntry): number {
  const fetchedat = entry.fetchedAt;
  const weekBoundary = kstWeekStartMs(fetchedat) + 7 * 86_400_000;
  const kstDow = new Date(fetchedat + KST_OFFSET_MS).getUTCDay();
  let validUntil = weekBoundary;
  if (kstDow === 0) {
    // 일요일: 주간 run 이 막 시작/진행 중일 수 있어 1시간 뒤 재확인
    validUntil = Math.min(validUntil, fetchedat + 60 * 60 * 1000);
  }
  const weekStartInBody = (entry.data as { meta?: { week_start?: string | null } })?.meta?.week_start;
  const thisWeekStart = toKstDateString(kstWeekStartMs(fetchedat));
  if (typeof weekStartInBody === "string" && weekStartInBody < thisWeekStart) {
    // 이번 주차 런이 끝나기 전에 받은 응답 → 15분 뒤 다시 확인
    validUntil = Math.min(validUntil, fetchedat + 15 * 60 * 1000);
  }
  return validUntil;
}

function readDiskEntry(key: string): CacheEntry | null {
  try {
    const raw = readFileSync(cachePath(key), "utf8");
    const parsed = JSON.parse(raw) as CacheEntry;
    if (parsed && parsed.key === key && typeof parsed.fetchedAt === "number") return parsed;
  } catch {
    /* 캐시 없음 */
  }
  return null;
}

function writeDiskEntry(entry: CacheEntry): void {
  try {
    writeFileSync(cachePath(entry.key), JSON.stringify(entry));
  } catch {
    /* 디스크 쓰기 실패는 치명적이지 않다 */
  }
}

function readUsage(): UsageFile {
  const today = toKstDateString();
  const month = today.slice(0, 7);
  try {
    const raw = JSON.parse(readFileSync(path.join(cacheDir(), "usage.json"), "utf8")) as UsageFile;
    return {
      kstDate: raw.kstDate === today ? today : today,
      dayCount: raw.kstDate === today ? raw.dayCount || 0 : 0,
      kstMonth: month,
      monthCount: raw.kstMonth === month ? raw.monthCount || 0 : 0,
      lastQuota: raw.lastQuota ?? null,
    };
  } catch {
    return { kstDate: today, dayCount: 0, kstMonth: month, monthCount: 0, lastQuota: null };
  }
}

function writeUsage(usage: UsageFile): void {
  try {
    writeFileSync(path.join(cacheDir(), "usage.json"), JSON.stringify(usage));
  } catch {
    /* 무시 */
  }
}

function softDailyLimit(): number {
  const raw = Number(process.env.GENRANK_DAILY_SOFT_LIMIT);
  if (Number.isFinite(raw) && raw > 0) return raw;
  return 95; // 사이트 발급 키(일 100회)를 지키기 위한 기본 안전선
}

export function getQuotaSnapshot(): QuotaSnapshot | null {
  if (!isGenRankConfigured()) return null;
  const usage = readUsage();
  const q = usage.lastQuota;
  return {
    dailyLimit: q?.dailyLimit ?? null,
    dailyRemaining: q?.dailyRemaining ?? null,
    monthlyLimit: q?.monthlyLimit ?? null,
    monthlyRemaining: q?.monthlyRemaining ?? null,
    rateLimit: q?.rateLimit ?? null,
    rateRemaining: q?.rateRemaining ?? null,
    localDayCount: usage.dayCount,
  };
}

/* ── 요청 ────────────────────────────────────────────────── */

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  sp.set("language", LANGUAGE);
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  return sp.toString();
}

function buildCacheKey(pathname: string, query: string): string {
  return `${pathname}?${query}`;
}

function parseHeaderNumber(res: Response, name: string): number | null {
  const raw = res.headers.get(name);
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function recordQuotaHeaders(res: Response): void {
  const usage = readUsage();
  usage.lastQuota = {
    dailyLimit: parseHeaderNumber(res, "x-quota-limit"),
    dailyRemaining: parseHeaderNumber(res, "x-quota-remaining"),
    monthlyLimit: parseHeaderNumber(res, "x-quota-month-limit"),
    monthlyRemaining: parseHeaderNumber(res, "x-quota-month-remaining"),
    rateLimit: parseHeaderNumber(res, "x-ratelimit-limit"),
    rateRemaining: parseHeaderNumber(res, "x-ratelimit-remaining"),
  };
  writeUsage(usage);
}

/**
 * GET /api/v2/{path} — 캐시 우선. 실패 시 캐시(stale)가 있으면 반환, 없으면 GenRankError.
 */
export async function genrankGet<T>(
  pathname: string,
  params: Record<string, string | number | boolean | undefined> = {},
): Promise<GenRankResult<T>> {
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const query = buildQuery(params);
  const key = buildCacheKey(cleanPath, query);

  const mem = memoryCache.get(key);
  const disk = mem ?? readDiskEntry(key);
  if (disk) memoryCache.set(key, disk);

  const now = Date.now();

  // 주간 지수이므로 주차 경계(다음 일요일 00:00 KST)까지 캐시를 재사용한다.
  // 단, 일요일(새 주차 시작일 = 주간 run 진행일)에 받은 응답은 1시간 뒤 재검증하고,
  // 응답의 meta.week_start가 이번 주차보다 이전이면(런 미완료) 15분 뒤 다시 확인한다.
  if (disk && now < cacheValidUntil(disk)) {
    return { data: disk.data as T, provenance: "cache", fetchedAt: new Date(disk.fetchedAt).toISOString(), etag: disk.etag };
  }

  const apiKey = process.env.GENRANK_API_KEY?.trim();
  if (!apiKey) {
    throw new GenRankError("GENRANK_API_KEY가 설정되지 않았습니다.", "NO_API_KEY");
  }

  if (now < cooldownUntil) {
    if (disk) {
      return { data: disk.data as T, provenance: "stale", fetchedAt: new Date(disk.fetchedAt).toISOString(), etag: disk.etag };
    }
    throw new GenRankError(`API 쿨다운 중(${cooldownReason ?? "rate limit"})`, "COOLDOWN");
  }

  const usage = readUsage();
  if (usage.dayCount >= softDailyLimit()) {
    if (disk) {
      return { data: disk.data as T, provenance: "stale", fetchedAt: new Date(disk.fetchedAt).toISOString(), etag: disk.etag };
    }
    throw new GenRankError("일일 호출 안전 한도에 도달했습니다.", "LOCAL_DAILY_GUARD");
  }

  if (inFlight.has(key)) {
    return (await inFlight.get(key)) as GenRankResult<T>;
  }

  const task = (async (): Promise<GenRankResult<unknown>> => {
    const url = `${API_BASE}${cleanPath}?${query}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    };
    if (disk?.etag) headers["If-None-Match"] = disk.etag;

    // 호출 시도 자체를 일일 카운트에 반영 (429 응답도 분당 한도를 소모)
    const before = readUsage();
    before.dayCount += 1;
    before.monthCount += 1;
    writeUsage(before);

    let res: Response;
    try {
      res = await fetch(url, {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      console.warn(`[genrank] GET ${cleanPath} network error: ${(err as Error).name}`);
      if (disk) {
        return { data: disk.data, provenance: "stale" as const, fetchedAt: new Date(disk.fetchedAt).toISOString(), etag: disk.etag };
      }
      throw new GenRankError("GenRank.com API에 연결하지 못했습니다.", "NETWORK_ERROR");
    }

    recordQuotaHeaders(res);

    if (res.status === 304 && disk) {
      const refreshed: CacheEntry = { ...disk, fetchedAt: Date.now() };
      memoryCache.set(key, refreshed);
      writeDiskEntry(refreshed);
      return { data: refreshed.data, provenance: "cache" as const, fetchedAt: new Date(refreshed.fetchedAt).toISOString(), etag: refreshed.etag };
    }

    if (res.ok) {
      let payload: unknown;
      try {
        payload = await res.json();
      } catch {
        if (disk) {
          return { data: disk.data, provenance: "stale" as const, fetchedAt: new Date(disk.fetchedAt).toISOString(), etag: disk.etag };
        }
        throw new GenRankError("응답 JSON을 해석하지 못했습니다.", "BAD_JSON", res.status);
      }
      const entry: CacheEntry = {
        key,
        etag: res.headers.get("etag"),
        fetchedAt: Date.now(),
        data: payload,
      };
      memoryCache.set(key, entry);
      writeDiskEntry(entry);
      return { data: payload, provenance: "live" as const, fetchedAt: new Date(entry.fetchedAt).toISOString(), etag: entry.etag };
    }

    // 실패 응답: 에러 본문 { error, code }
    let code = `HTTP_${res.status}`;
    try {
      const body = (await res.json()) as { error?: string; code?: string };
      if (body?.code) code = body.code;
    } catch {
      /* ignore */
    }

    if (res.status === 429 || res.status === 503) {
      const retryAfter = Number(res.headers.get("retry-after"));
      const waitSec = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 3600) : 120;
      cooldownUntil = Date.now() + waitSec * 1000;
      cooldownReason = code;
      console.warn(`[genrank] GET ${cleanPath} ${res.status} ${code} — cooldown ${waitSec}s`);
    } else {
      console.warn(`[genrank] GET ${cleanPath} ${res.status} ${code}`);
    }

    if (res.status === 401 || res.status === 403) {
      // 잘못된 키로 반복 호출하지 않도록 5분 쿨다운
      cooldownUntil = Date.now() + 300_000;
      cooldownReason = code;
    }

    if (disk) {
      return { data: disk.data, provenance: "stale" as const, fetchedAt: new Date(disk.fetchedAt).toISOString(), etag: disk.etag };
    }
    throw new GenRankError(`GenRank.com API 오류 (${res.status} ${code})`, code, res.status);
  })();

  inFlight.set(key, task);
  try {
    return (await task) as GenRankResult<T>;
  } finally {
    inFlight.delete(key);
  }
}

/** 테스트용: 메모리 상태 초기화 */
export function __resetGenRankStateForTests(): void {
  memoryCache.clear();
  inFlight.clear();
  cooldownUntil = 0;
  cooldownReason = null;
  cacheDirOverride = null;
}
