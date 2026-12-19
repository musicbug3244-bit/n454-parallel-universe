/**
 * 데이터 서비스 계층 — "실시간 API v2 + 데모 스냅샷" 이중 엔진
 *
 * GENRANK_API_KEY 가 있으면 실제 API를 주차 캐시와 함께 호출하고,
 * 없거나 호출이 실패하면 docs.md v2 스키마와 동일한 형태의 DEMO SNAPSHOT을 돌려준다.
 * 어느 쪽을 썼는지(mode·notice)를 항상 함께 반환해 UI가 정직하게 표시할 수 있게 한다.
 */
import rawSnapshot from "@/snapshot/snapshot.json";
import { GenRankError, genrankGet, getQuotaSnapshot, isGenRankConfigured, type QuotaSnapshot } from "./client";
import type {
  CategoriesResponse,
  CategoryBundle,
  CategoryGraphResponse,
  CategoryHistoryResponse,
  CategoryMatrixResponse,
  CategorySummary,
  ModelsResponse,
  SurfaceInfo,
} from "./types";

interface SnapshotFile {
  meta: {
    note: string;
    generated_at: string;
    week_start: string;
    previous_week: string;
    methodology_version: string;
    language: string;
    default_category: string;
  };
  models: ModelsResponse;
  categories: CategoriesResponse;
  bundles: Record<string, CategoryBundle>;
}

const snapshot = rawSnapshot as unknown as SnapshotFile;

export const snapshotNote = snapshot.meta.note;
export const demoDefaultCategoryKey = snapshot.meta.default_category;

export type DataMode = "live" | "snapshot";

export interface SimulatorPayload {
  mode: DataMode;
  /** 화면 상단에 표시할 안내(폴백 사유·샘플 데이터 고지 등) */
  notice: string | null;
  weekStart: string;
  previousWeek: string | null;
  methodologyVersion: string | null;
  generatedAt: string;
  categories: CategorySummary[];
  models: SurfaceInfo[];
  bundle: CategoryBundle;
  quota: QuotaSnapshot | null;
  fetchedAt: string;
}

const KEY_PATTERN = /^[a-z0-9][a-z0-9-_]{0,120}$/i;

export function sanitizeCategoryKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  return KEY_PATTERN.test(trimmed) ? trimmed : null;
}

function simplifyCategory(c: CategorySummary): CategorySummary {
  return {
    key: c.key,
    name_ko: c.name_ko ?? null,
    name_en: c.name_en ?? c.key,
    level: typeof c.level === "number" ? c.level : 0,
    geo_mode: c.geo_mode ?? null,
    parent_key: c.parent_key ?? null,
    questions: c.questions ?? 0,
    regional_questions: c.regional_questions ?? 0,
    brands: c.brands ?? 0,
    leaders: Array.isArray(c.leaders)
      ? c.leaders.slice(0, 3).map((l) => ({
          id: l.id,
          slug: l.slug ?? null,
          name: l.name,
          score: l.score ?? 0,
        }))
      : [],
  };
}

function simplifyModels(models: SurfaceInfo[]): SurfaceInfo[] {
  return (models ?? [])
    .filter((m) => m && m.model_id)
    .map((m) => ({
      model_id: m.model_id,
      name: m.name,
      provider: m.provider,
      role: m.role,
      weight: m.weight,
      web_search: m.web_search,
      collection: m.collection,
      effective_from: m.effective_from ?? null,
    }));
}

/* ── 스냅샷 페이로드 ─────────────────────────────────────── */

export function buildSnapshotPayload(requestedKey?: string | null, notice?: string | null): SimulatorPayload {
  const key = requestedKey && snapshot.bundles[requestedKey] ? requestedKey : snapshot.meta.default_category;
  const bundle = snapshot.bundles[key];
  let finalNotice = notice ?? null;
  if (!finalNotice) {
    finalNotice =
      requestedKey && requestedKey !== key
        ? `‘${requestedKey}’ 카테고리는 데모 스냅샷에 없어 대표 카테고리로 이동했습니다. ${snapshot.meta.note}`
        : snapshot.meta.note;
  }
  return {
    mode: "snapshot",
    notice: finalNotice,
    weekStart: bundle.matrix.meta.week_start ?? snapshot.meta.week_start,
    previousWeek: snapshot.meta.previous_week,
    methodologyVersion: bundle.matrix.meta.methodology_version ?? snapshot.meta.methodology_version,
    generatedAt: bundle.matrix.meta.generated_at ?? snapshot.meta.generated_at,
    categories: snapshot.categories.categories,
    models: simplifyModels(snapshot.models.models),
    bundle,
    quota: null,
    fetchedAt: snapshot.meta.generated_at,
  };
}

/* ── 실시간 API 페이로드 ─────────────────────────────────── */

function pickLiveDefaultKey(categories: CategorySummary[]): string {
  if (categories.some((c) => c.key === demoDefaultCategoryKey)) return demoDefaultCategoryKey;
  return categories[0]?.key ?? demoDefaultCategoryKey;
}

async function fetchLiveBundle(key: string): Promise<CategoryBundle> {
  const encoded = encodeURIComponent(key);
  const [matrix, history, graph] = await Promise.all([
    genrankGet<CategoryMatrixResponse>(`/categories/${encoded}/matrix`, {}),
    genrankGet<CategoryHistoryResponse>(`/categories/${encoded}/history`, { weeks: 8, top: 15 }),
    genrankGet<CategoryGraphResponse>(`/categories/${encoded}/graph`, { nodes: 20, min_answers: 2, domains: 10 }),
  ]);

  const m = matrix.data;
  if (!m || !Array.isArray(m.rows) || !Array.isArray(m.surfaces) || m.rows.length === 0 || m.surfaces.length === 0) {
    throw new GenRankError("matrix 응답 형식이 올바르지 않습니다.", "BAD_MATRIX");
  }

  return {
    category: m.category,
    matrix: m,
    history: history.data,
    graph: graph.data,
  };
}

function errorReason(err: unknown): string {
  if (err instanceof GenRankError) {
    switch (err.code) {
      case "NO_API_KEY":
        return "키 없음";
      case "RATE_LIMITED":
        return "분당 호출 한도";
      case "QUOTA_EXCEEDED":
        return "일/월 호출 한도 초과";
      case "UNAUTHORIZED":
      case "FORBIDDEN":
        return "API 키 인증 실패";
      case "NOT_FOUND":
        return "카테고리를 찾을 수 없음";
      case "LOCAL_DAILY_GUARD":
        return "일일 안전 한도 도달";
      case "COOLDOWN":
        return "호출 쿨다운 중";
      default:
        return err.code;
    }
  }
  return "API 응답 오류";
}

/**
 * 페이지/라우트가 공통으로 쓰는 진입점.
 * 요청한 카테고리의 번들(matrix·history·graph)과 카테고리 목록·모델 가중치를 돌려준다.
 */
export async function loadSimulatorPayload(requestedKeyRaw?: string | null): Promise<SimulatorPayload> {
  const requestedKey = sanitizeCategoryKey(requestedKeyRaw);

  if (!isGenRankConfigured()) {
    return buildSnapshotPayload(requestedKey);
  }

  try {
    const [catsRes, modelsRes] = await Promise.all([
      genrankGet<CategoriesResponse>("/categories", { limit: 1000 }),
      genrankGet<ModelsResponse>("/models", {}),
    ]);

    const categories = (catsRes.data?.categories ?? [])
      .filter((c) => c && c.key && (c.brands ?? 0) > 0)
      .map(simplifyCategory)
      .sort((a, b) => (b.brands ?? 0) - (a.brands ?? 0));

    if (categories.length === 0) {
      throw new GenRankError("카테고리 목록이 비어 있습니다.", "EMPTY_CATEGORIES");
    }

    let notice: string | null = null;
    let key = requestedKey;
    if (!key) {
      key = pickLiveDefaultKey(categories);
    } else if (!categories.some((c) => c.key === key)) {
      const fallback = pickLiveDefaultKey(categories);
      notice = `요청한 카테고리(${key})를 찾을 수 없어 대표 카테고리로 이동했습니다.`;
      key = fallback;
    }

    const bundle = await fetchLiveBundle(key);
    const models = simplifyModels(modelsRes.data?.models ?? []);
    const weeks = bundle.history.weeks ?? [];

    return {
      mode: "live",
      notice,
      weekStart: bundle.matrix.meta.week_start ?? snapshot.meta.week_start,
      previousWeek: weeks.length >= 2 ? weeks[weeks.length - 2].week_start : null,
      methodologyVersion: bundle.matrix.meta.methodology_version,
      generatedAt: bundle.matrix.meta.generated_at,
      categories,
      models,
      bundle,
      quota: getQuotaSnapshot(),
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    const reason = errorReason(err);
    console.warn(`[genrank] 실시간 데이터 로드 실패(${reason}) — DEMO SNAPSHOT으로 폴백`);
    return buildSnapshotPayload(requestedKey, `실시간 GenRank.com API를 불러오지 못해(${reason}) DEMO SNAPSHOT으로 표시합니다. 잠시 후 다시 시도해 주세요.`);
  }
}

/** 라이트 페이로드(카테고리 전환 시 클라이언트가 받는 형태) */
export type SimulatorSwitchPayload = Pick<
  SimulatorPayload,
  "mode" | "notice" | "weekStart" | "previousWeek" | "methodologyVersion" | "generatedAt" | "bundle" | "models" | "quota" | "fetchedAt"
>;

export function toSwitchPayload(p: SimulatorPayload): SimulatorSwitchPayload {
  return {
    mode: p.mode,
    notice: p.notice,
    weekStart: p.weekStart,
    previousWeek: p.previousWeek,
    methodologyVersion: p.methodologyVersion,
    generatedAt: p.generatedAt,
    bundle: p.bundle,
    models: p.models,
    quota: p.quota,
    fetchedAt: p.fetchedAt,
  };
}
