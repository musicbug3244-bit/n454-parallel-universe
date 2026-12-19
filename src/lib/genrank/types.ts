/**
 * GenRank.com API v2 응답 타입 (docs.md / OpenAPI 2.11.1 기준).
 * 이 앱이 실제로 사용하는 필드만 옮겼으며, 필드명·중첩 구조는 공식 스펙과 동일하다.
 */

export type Language = "ko" | "en";

export interface Meta {
  api_version: "v2";
  language: Language;
  scope: "national" | "regional";
  region_id: string | null;
  methodology_version: string | null;
  week_start: string | null;
  measured_at: string | null;
  generated_at: string;
}

export interface CategoryRef {
  key: string;
  name_ko: string | null;
  name_en: string;
  level: number;
  geo_mode: "city" | "metro" | "country" | null;
}

export interface CategoryLeader {
  id: string;
  slug: string | null;
  name: string;
  score: number;
}

export interface CategorySummary extends CategoryRef {
  parent_key?: string | null;
  questions: number;
  regional_questions?: number;
  brands: number;
  leaders: CategoryLeader[];
}

export interface CategoriesResponse {
  meta: Meta;
  total: number;
  categories: CategorySummary[];
}

export interface SurfaceInfo {
  model_id: string;
  name: string;
  provider?: string;
  role: "scored" | "observed";
  weight: number | null;
  web_search?: boolean;
  collection?: "api" | "serp";
  effective_from?: string | null;
}

export interface ModelsResponse {
  meta: Meta;
  models: SurfaceInfo[];
  retired?: unknown[];
}

/* ── Matrix ─────────────────────────────────────────────── */

export interface MatrixSurface {
  model_id: string;
  name: string;
  role: "scored" | "observed";
  weight: number;
}

export interface MatrixCell {
  model_id: string;
  trials: number;
  mentions: number;
}

export interface MatrixRow {
  id: string;
  slug: string | null;
  name: string;
  rank: number | null;
  pinned: boolean;
  cells: MatrixCell[];
  total: { trials: number; mentions: number };
}

export interface CategoryMatrixResponse {
  meta: Meta;
  category: CategoryRef;
  window: { from_week: string; to_week: string } | null;
  surfaces: MatrixSurface[];
  rows: MatrixRow[];
}

/* ── History ────────────────────────────────────────────── */

export interface HistoryWeek {
  week_start: string;
  methodology_version: string | null;
}

export interface HistoryEntity {
  id: string;
  slug: string | null;
  name: string;
  current_rank: number | null;
}

export interface HistoryPoint {
  week_start: string;
  entity_id: string;
  rank: number | null;
  score: number | null;
}

export interface CategoryHistoryResponse {
  meta: Meta;
  category: CategoryRef;
  weeks: HistoryWeek[];
  entities: HistoryEntity[];
  points: HistoryPoint[];
}

/* ── Graph ──────────────────────────────────────────────── */

export interface GraphNode {
  id: string;
  slug: string | null;
  name: string;
  rank: number;
  answers: number;
}

export interface GraphEdge {
  a: string;
  b: string;
  answers: number;
  questions: number;
  surfaces: number;
}

export interface GraphDomain {
  domain: string;
  type: string;
  answers: number;
}

export interface GraphSourceEntity {
  id: string;
  slug: string | null;
  name: string;
  rank: number;
}

export interface GraphLink {
  domain: string;
  entity_id: string;
  answers: number;
}

export interface GraphSources {
  domains: GraphDomain[];
  entities: GraphSourceEntity[];
  links: GraphLink[];
}

export interface CategoryGraphResponse {
  meta: Meta;
  category: CategoryRef;
  window: { from_week: string; to_week: string; weeks: number } | null;
  nodes: GraphNode[];
  edges: GraphEdge[];
  sources: GraphSources;
}

/* ── 앱 내부 번들 ───────────────────────────────────────── */

export interface CategoryBundle {
  category: CategoryRef;
  matrix: CategoryMatrixResponse;
  history: CategoryHistoryResponse;
  graph: CategoryGraphResponse;
}
