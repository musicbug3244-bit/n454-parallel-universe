#!/usr/bin/env node
/**
 * DEMO SNAPSHOT 생성기
 * ------------------------------------------------------------
 * GenRank.com API v2 docs.md(2.11.1)의 응답 스키마와 동일한 형태로
 * 한국어 샘플 데이터를 결정론적(seeded)으로 생성한다.
 * - 실측 데이터가 아니다. UI에는 항상 "DEMO SNAPSHOT" 배지로 표시된다.
 * - GENRANK_API_KEY가 설정되면 앱은 이 파일 대신 실제 API v2 응답을 사용한다.
 *
 * 실행: npm run snapshot  (node scripts/generate-snapshot.mjs)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "src", "snapshot", "snapshot.json");

const LANGUAGE = "ko";
const WEEK_START = "2026-12-20"; // 2026-51주 (일요일 시작, KST)
const PREVIOUS_WEEK = "2026-12-13";
const METHODOLOGY = "7.0";
const GENERATED_AT = "2026-12-20T02:00:00+09:00";
const WEEKS = [
  "2026-11-01",
  "2026-11-08",
  "2026-11-15",
  "2026-11-22",
  "2026-11-29",
  "2026-12-06",
  "2026-12-13",
  "2026-12-20",
];

const SURFACES = [
  { model_id: "openai/chatgpt", name: "ChatGPT", provider: "OpenAI", role: "scored", weight: 0.24, web_search: false, collection: "api" },
  { model_id: "naver/ai-briefing", name: "네이버 AI 브리핑", provider: "NAVER", role: "scored", weight: 0.16, web_search: true, collection: "serp" },
  { model_id: "naver/ai-tab", name: "네이버 AI탭", provider: "NAVER", role: "scored", weight: 0.16, web_search: true, collection: "serp" },
  { model_id: "anthropic/claude", name: "Claude", provider: "Anthropic", role: "scored", weight: 0.17, web_search: false, collection: "api" },
  { model_id: "google/gemini", name: "Gemini", provider: "Google", role: "scored", weight: 0.15, web_search: false, collection: "api" },
  { model_id: "google/ai-overview", name: "구글 AI 개요", provider: "Google", role: "scored", weight: 0.12, web_search: true, collection: "serp" },
];
const EFFECTIVE_FROM = "2026-12-06";

/** 14개 대표 카테고리 (실제 GenRank.com 카테고리 key·이름 사용, 수치는 샘플) */
const CATEGORIES = [
  {
    key: "software-entertainment-videostreaming",
    name_ko: "영상 스트리밍 앱",
    name_en: "Video Streaming Apps",
    questions: 8,
    entities: [
      ["넷플릭스", "netflix", 0.82, ["global"]],
      ["TVING", "tving", 0.74, ["kr"]],
      ["쿠팡플레이", "coupang-play", 0.67, ["kr", "trend"]],
      ["디즈니+", "disney-plus", 0.55, ["global", "alt"]],
      ["Wavve", "wavve", 0.42, ["kr", "alt"]],
      ["애플 TV+", "apple-tv-plus", 0.32, ["global", "alt"]],
    ],
    extraDomains: ["netflix.com", "tving.com"],
  },
  {
    key: "services-restaurant-brands",
    name_ko: "외식 프랜차이즈",
    name_en: "Restaurant Franchises",
    questions: 7,
    entities: [
      ["맘스터치", "momstouch", 0.80, ["kr"]],
      ["버거킹", "burger-king", 0.72, ["global"]],
      ["동대문 엽기떡볶이", "ddm-yeopgi", 0.65, ["kr", "trend"]],
      ["샐러디", "salady", 0.53, ["kr", "alt", "trend"]],
      ["bhc", "bhc", 0.41, ["kr"]],
      ["맥도날드", "mcdonalds", 0.32, ["global"]],
    ],
    extraDomains: ["momstouch.co.kr", "mcdonalds.co.kr"],
  },
  {
    key: "services-logistics-courier",
    name_ko: "택배 및 퀵서비스",
    name_en: "Courier & Delivery",
    questions: 5,
    entities: [
      ["CJ대한통운", "cj-logistics", 0.78, ["kr"]],
      ["우체국 소포", "korea-post", 0.72, ["kr", "alt"]],
      ["롯데택배", "lotte-global-logistics", 0.66, ["kr"]],
      ["한진택배", "hanjin", 0.58, ["kr", "trend"]],
      ["로젠택배", "logen", 0.46, ["kr"]],
      ["GS25 반값택배", "gs25-half-delivery", 0.38, ["kr", "alt", "trend"]],
    ],
    extraDomains: ["cjlogistics.com", "epost.go.kr"],
  },
  {
    key: "software-social-dating",
    name_ko: "데이팅 앱",
    name_en: "Dating Apps",
    questions: 6,
    entities: [
      ["Tinder", "tinder", 0.78, ["global"]],
      ["범블", "bumble", 0.70, ["global"]],
      ["스카이피플", "sky-people", 0.65, ["kr"]],
      ["위피", "wippy", 0.57, ["kr", "trend"]],
      ["글램", "glam", 0.44, ["kr", "alt"]],
      ["썸데이", "someday", 0.35, ["kr", "alt", "trend"]],
    ],
    extraDomains: ["tinder.com", "bumble.com"],
  },
  {
    key: "concepts-career",
    name_ko: "커리어 및 직무 개발",
    name_en: "Career Development",
    questions: 4,
    entities: [
      ["홀랜드의 직업적성 이론", "holland-theory", 0.76, ["alt"]],
      ["계획된 우연 이론", "planned-happenstance", 0.70, ["alt"]],
      ["수퍼의 전생애 진로발달 이론", "super-career-theory", 0.64, ["alt"]],
      ["직무 역량 모델링", "job-competency-modeling", 0.56, ["kr"]],
      ["커리어 코칭", "career-coaching", 0.46, ["kr", "trend"]],
      ["스타트업 창업", "startup-founding", 0.36, ["kr", "trend"]],
    ],
    extraDomains: ["work24.go.kr", "career.go.kr"],
  },
  {
    key: "content-youtube",
    name_ko: "유튜브 채널",
    name_en: "YouTube Channels",
    questions: 6,
    entities: [
      ["숏박스", "shortbox", 0.80, ["kr", "trend"]],
      ["피식대학", "psick-university", 0.71, ["kr", "alt"]],
      ["쯔양", "tzuyang", 0.64, ["kr"]],
      ["침착맨", "chimchakman", 0.56, ["kr", "alt"]],
      ["슈카월드", "syukaworld", 0.44, ["kr"]],
      ["곽튜브", "guaktube", 0.34, ["kr", "trend"]],
    ],
    extraDomains: ["youtube.com", "namu.wiki"],
  },
  {
    key: "concepts-languages",
    name_ko: "언어",
    name_en: "Languages",
    questions: 5,
    entities: [
      ["일본어", "japanese", 0.78, ["trend"]],
      ["스페인어", "spanish", 0.68, ["global", "alt"]],
      ["영어", "english", 0.62, ["global"]],
      ["중국어", "chinese", 0.52, ["global"]],
      ["프랑스어", "french", 0.42, ["global", "alt"]],
      ["독일어", "german", 0.32, ["global", "alt"]],
    ],
    extraDomains: ["papago.naver.com", "duolingo.com"],
  },
  {
    key: "digital-crypto",
    name_ko: "암호화폐",
    name_en: "Cryptocurrency",
    questions: 6,
    entities: [
      ["이더리움", "ethereum", 0.78, ["global"]],
      ["비트코인", "bitcoin", 0.72, ["global"]],
      ["Solana", "solana", 0.64, ["global", "trend"]],
      ["리플", "ripple", 0.54, ["global"]],
      ["도지코인", "dogecoin", 0.42, ["global", "alt", "trend"]],
      ["테더 (USDT)", "tether", 0.32, ["global", "alt"]],
    ],
    extraDomains: ["upbit.com", "coinmarketcap.com"],
  },
  {
    key: "orgs-education",
    name_ko: "교육 기관",
    name_en: "Education Institutions",
    questions: 5,
    entities: [
      ["서울대학교", "seoul-national-university", 0.82, ["kr"]],
      ["연세대", "yonsei-university", 0.72, ["kr"]],
      ["성균관대", "sungkyunkwan-university", 0.64, ["kr"]],
      ["고려대", "korea-university", 0.54, ["kr"]],
      ["KAIST", "kaist", 0.44, ["kr", "alt"]],
      ["포스텍", "postech", 0.34, ["kr", "alt"]],
    ],
    extraDomains: ["snu.ac.kr", "yonsei.ac.kr"],
  },
  {
    key: "activities-learning",
    name_ko: "학습 및 스킬 개발",
    name_en: "Learning & Skills",
    questions: 6,
    entities: [
      ["Python", "python", 0.78, ["global"]],
      ["요양보호사", "caregiver", 0.70, ["kr"]],
      ["전기기능사", "electrician", 0.63, ["kr"]],
      ["SQL", "sql", 0.54, ["global"]],
      ["엑셀", "excel", 0.43, ["global"]],
      ["정보처리기사", "information-processing-engineer", 0.34, ["kr", "alt"]],
    ],
    extraDomains: ["q-net.or.kr", "python.org"],
  },
  {
    key: "content-webnovels",
    name_ko: "웹소설",
    name_en: "Web Novels",
    questions: 5,
    entities: [
      ["전지적 독자 시점 (웹소설)", "omniscient-reader", 0.80, ["kr", "trend"]],
      ["화산귀환 (웹소설)", "return-of-mount-hua", 0.71, ["kr"]],
      ["재혼 황후", "remarried-empress", 0.63, ["kr", "alt"]],
      ["시리도록 찬란한", "dazzlingly-brilliant", 0.53, ["kr", "alt"]],
      ["데뷔 못 하면 죽는 병 걸림", "debut-or-die", 0.42, ["kr", "trend"]],
      ["세이렌", "siren-webnovel", 0.33, ["kr", "alt"]],
    ],
    extraDomains: ["series.naver.com", "page.kakao.com"],
  },
  {
    key: "products-baby-nursery",
    name_ko: "유아 가구 및 아기침대",
    name_en: "Baby Furniture",
    questions: 4,
    entities: [
      ["꿈비", "ggumbi", 0.78, ["kr"]],
      ["도노도노", "donodono", 0.70, ["kr", "alt"]],
      ["이케아", "ikea", 0.63, ["global"]],
      ["한샘", "hanssem", 0.54, ["kr"]],
      ["리안", "rian", 0.43, ["kr", "alt"]],
      ["마켓비", "marketb", 0.33, ["kr", "alt"]],
    ],
    extraDomains: ["ikea.com", "hanssem.com"],
  },
  {
    key: "places-realestate",
    name_ko: "동네 및 주거 지역",
    name_en: "Neighborhoods",
    questions: 5,
    entities: [
      ["신림", "sillim", 0.76, ["kr", "trend"]],
      ["세종시", "sejong", 0.69, ["kr"]],
      ["송파구", "songpa", 0.62, ["kr"]],
      ["마포구", "mapo", 0.54, ["kr", "alt"]],
      ["판교", "pangyo", 0.44, ["kr", "trend"]],
      ["분당", "bundang", 0.35, ["kr"]],
    ],
    extraDomains: ["zigbang.com", "naver.com"],
  },
  {
    key: "activities-social",
    name_ko: "사교 활동",
    name_en: "Social Activities",
    questions: 5,
    entities: [
      ["보드게임 카페", "board-game-cafe", 0.78, ["kr", "trend"]],
      ["방탈출", "escape-room", 0.70, ["kr"]],
      ["도예", "pottery", 0.63, ["kr", "alt"]],
      ["볼링장", "bowling-alley", 0.54, ["kr"]],
      ["원데이 클래스", "one-day-class", 0.44, ["kr", "trend"]],
      ["북클럽", "book-club", 0.35, ["kr", "alt"]],
    ],
    extraDomains: ["catchtable.co.kr", "naver.com"],
  },
];

const GENERIC_DOMAINS = [
  ["namu.wiki", "community"],
  ["blog.naver.com", "social"],
  ["news.naver.com", "media"],
  ["youtube.com", "social"],
  ["coupang.com", "shopping"],
  ["wikipedia.org", "reference"],
];

/* ── 결정론적 유틸 ─────────────────────────────────────── */

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function uuidFrom(seed) {
  const rnd = mulberry32(hashString(seed));
  const hex = [];
  for (let i = 0; i < 32; i++) hex.push(Math.floor(rnd() * 16).toString(16));
  hex[12] = "4";
  hex[16] = "89ab"[Math.floor(rnd() * 4)];
  const s = hex.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
}

const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function categoryMeta(cat) {
  return {
    key: cat.key,
    name_ko: cat.name_ko,
    name_en: cat.name_en,
    level: 3,
    geo_mode: "country",
  };
}

function meta(weekStart = WEEK_START) {
  return {
    api_version: "v2",
    language: LANGUAGE,
    scope: "national",
    region_id: null,
    methodology_version: METHODOLOGY,
    week_start: weekStart,
    measured_at: `${weekStart}T02:10:00+09:00`,
    generated_at: GENERATED_AT,
  };
}

/* ── 카테고리 1개 생성 ─────────────────────────────────── */

function affinity(idx, flags, surfaceIdx, rnd) {
  const has = (f) => flags.includes(f);
  let a = 1;
  switch (surfaceIdx) {
    case 0: // ChatGPT: 글로벌·대표 브랜드 선호
      a = 1 + (has("global") ? 0.20 : 0) + (idx === 0 ? 0.08 : 0) + (idx === 1 ? 0.05 : 0) - (has("kr") ? 0.07 : 0);
      break;
    case 1: // 네이버 AI 브리핑: 국내 브랜드·상위 2~3위 선호
      a = 1 + (has("kr") ? 0.24 : 0) + (idx === 1 ? 0.08 : 0) + (idx === 2 ? 0.06 : 0) - (has("global") ? 0.10 : 0);
      break;
    case 2: // 네이버 AI탭: 국내 + 트렌드
      a = 0.92 + (has("kr") ? 0.22 : 0) + (has("trend") ? 0.20 : 0) + (idx >= 1 && idx <= 3 ? 0.08 : 0) - (has("global") ? 0.12 : 0);
      break;
    case 3: // Claude: 대안·니치·전문성 선호 (중위권 반란)
      a = 1 + (has("alt") ? 0.30 : 0) + (idx === 0 ? 0.06 : 0) + (idx === 2 ? 0.14 : 0) + (idx === 4 ? 0.10 : 0) + (has("trend") ? 0.04 : 0);
      break;
    case 4: // Gemini: 균형 (2·4위 번갈아 선호)
      a = 1 + (has("global") ? 0.12 : 0) + (has("kr") ? 0.08 : 0) + (idx === 1 ? 0.10 : 0) + (idx === 3 ? 0.09 : 0) + (idx === 5 ? 0.05 : 0);
      break;
    case 5: // 구글 AI 개요: 글로벌·상위 브랜드
      a = 1 + (has("global") ? 0.24 : 0) + (idx === 0 ? 0.08 : 0) + (idx === 1 ? 0.08 : 0) - (has("alt") ? 0.10 : 0);
      break;
  }
  return a * (0.90 + rnd() * 0.20);
}

function buildCategory(cat) {
  const catSeed = hashString(`${cat.key}|n454-snapshot-v1`);
  const rnd = mulberry32(catSeed);
  const n = cat.entities.length;
  const q = cat.questions;

  const entities = cat.entities.map(([name, slug, baseRaw, flags], idx) => ({
    id: uuidFrom(`entity|${cat.key}|${slug}`),
    slug,
    name,
    // 상위권 간격을 좁혀 AI별 선호 차이가 실제 순위 반전으로 나타나게 한다.
    base: baseRaw > 0.55 ? 0.55 + (baseRaw - 0.55) * 0.65 : baseRaw,
    flags,
    index: idx,
    rates: [],
    mentions: [],
  }));

  // 표면별 trials: 4주 창 × 카테고리 질문 수 (일부 호출 실패로 소량 감소)
  const trials = SURFACES.map(() => Math.max(8, q * 4 - Math.floor(rnd() * 3)));

  for (let s = 0; s < SURFACES.length; s++) {
    for (const e of entities) {
      const rate = clamp(e.base * affinity(e.index, e.flags, s, rnd), 0.05, 0.94);
      const mentions = clamp(Math.round(trials[s] * rate), 1, trials[s]);
      e.rates.push(rate);
      e.mentions.push(mentions);
    }
  }

  // 공식 종합 순위 = 표면 가중치 × 언급률(mentions/trials)의 가중합으로 산출 (샘플)
  const weights = SURFACES.map((s) => s.weight);
  for (const e of entities) {
    e.overall = e.rates.reduce((acc, r, s) => acc + weights[s] * r, 0);
  }
  const ranked = [...entities].sort((a, b) => b.overall - a.overall || a.index - b.index);
  ranked.forEach((e, i) => {
    e.rank = i + 1;
  });

  /* ── Matrix ── */
  const matrix = {
    meta: meta(),
    category: categoryMeta(cat),
    window: { from_week: WEEKS[4], to_week: WEEK_START },
    surfaces: SURFACES.map((s) => ({
      model_id: s.model_id,
      name: s.name,
      role: s.role,
      weight: s.weight,
    })),
    rows: ranked.map((e) => ({
      id: e.id,
      slug: e.slug,
      name: e.name,
      rank: e.rank,
      pinned: false,
      cells: SURFACES.map((s, si) => ({
        model_id: s.model_id,
        trials: trials[si],
        mentions: e.mentions[si],
      })),
      total: {
        trials: trials.reduce((a, b) => a + b, 0),
        mentions: e.mentions.reduce((a, b) => a + b, 0),
      },
    })),
  };

  /* ── History: 8주 순위 궤적 ── */
  // 마지막 주(현재)에서 거꾸로 인접 스왑을 적용해 과거 주차 순열을 만든다.
  const weekOrders = new Array(WEEKS.length);
  weekOrders[WEEKS.length - 1] = ranked.map((e) => e.id);
  for (let w = WEEKS.length - 2; w >= 0; w--) {
    const order = [...weekOrders[w + 1]];
    const swaps = 1 + Math.floor(rnd() * 2);
    for (let k = 0; k < swaps; k++) {
      const pos = Math.floor(rnd() * (n - 1));
      [order[pos], order[pos + 1]] = [order[pos + 1], order[pos]];
    }
    weekOrders[w] = order;
  }
  const weekVersions = WEEKS.map((w) => (w >= "2026-12-06" ? "7.0" : "4.3")); // 7.0 전환 전후(샘플)
  const points = [];
  for (let w = 0; w < WEEKS.length; w++) {
    weekOrders[w].forEach((entityId, pos) => {
      const e = ranked.find((x) => x.id === entityId);
      const score = round((n - pos) * 0.11 + (e.overall - 0.5) * 0.12 + rnd() * 0.03, 3);
      points.push({
        week_start: WEEKS[w],
        entity_id: entityId,
        rank: pos + 1,
        score: clamp(score, 0.05, 2),
      });
    });
  }
  const history = {
    meta: meta(),
    category: categoryMeta(cat),
    weeks: WEEKS.map((w, i) => ({ week_start: w, methodology_version: weekVersions[i] })),
    entities: ranked.map((e) => ({ id: e.id, slug: e.slug, name: e.name, current_rank: e.rank })),
    points,
  };

  /* ── Graph: 동반 언급 + 출처 도메인 ── */
  const nodes = ranked.map((e) => ({
    id: e.id,
    slug: e.slug,
    name: e.name,
    rank: e.rank,
    answers: e.mentions.reduce((a, b) => a + b, 0),
  }));

  const edges = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = nodes[i];
      const b = nodes[j];
      const coef = 0.12 + rnd() * 0.33 + (i === 0 && j <= 2 ? 0.12 : 0);
      const answers = Math.round(Math.min(a.answers, b.answers) * coef);
      if (answers < 2) continue;
      edges.push({
        a: a.id,
        b: b.id,
        answers,
        questions: clamp(Math.round(answers / Math.max(2, q * 1.6)), 1, q),
        surfaces: clamp(2 + Math.floor(rnd() * 4), 2, SURFACES.length),
      });
    }
  }
  edges.sort((x, y) => y.answers - x.answers);

  const domainPool = [
    ...GENERIC_DOMAINS,
    ...cat.extraDomains.map((d) => [d, "other"]),
  ];
  const totalTop = nodes.slice(0, 4).reduce((a, b) => a + b.answers, 0);
  const domainShare = [0.23, 0.17, 0.14, 0.11, 0.09, 0.08, 0.06, 0.05];
  const domains = domainPool.map(([domain, type], i) => ({
    domain,
    type,
    answers: Math.max(2, Math.round(totalTop * domainShare[i] * (0.9 + rnd() * 0.2))),
  }));
  domains.sort((a, b) => b.answers - a.answers);

  const links = [];
  for (const d of domains) {
    const picks = new Set();
    picks.add(0); // 1위 브랜드는 항상 포함
    picks.add(1 + Math.floor(rnd() * Math.min(2, n - 1)));
    picks.add(Math.floor(rnd() * n));
    if (rnd() > 0.4) picks.add(Math.floor(rnd() * n));
    const arr = [...picks].slice(0, 4);
    const shares = arr.map(() => 0.4 + rnd() * 0.5);
    const sum = shares.reduce((a, b) => a + b, 0);
    arr.forEach((idx, k) => {
      const target = nodes[idx];
      const answers = Math.max(1, Math.round(d.answers * (shares[k] / sum) * 0.85));
      links.push({ domain: d.domain, entity_id: target.id, answers });
    });
  }

  const graph = {
    meta: meta(),
    category: categoryMeta(cat),
    window: { from_week: WEEKS[4], to_week: WEEK_START, weeks: 4 },
    nodes,
    edges,
    sources: {
      domains,
      entities: nodes.map((nd) => ({ id: nd.id, slug: nd.slug, name: nd.name, rank: nd.rank })),
      links,
    },
  };

  /* ── Categories 목록용 요약 ── */
  const summary = {
    key: cat.key,
    name_ko: cat.name_ko,
    name_en: cat.name_en,
    level: 3,
    geo_mode: "country",
    parent_key: null,
    questions: q,
    regional_questions: 0,
    brands: n,
    leaders: ranked.slice(0, 3).map((e) => ({
      id: e.id,
      slug: e.slug,
      name: e.name,
      score: round(e.overall * 100, 2),
    })),
  };

  return { summary, bundle: { category: categoryMeta(cat), matrix, history, graph } };
}

/* ── 전체 조립 ─────────────────────────────────────────── */

const categories = [];
const bundles = {};
for (const cat of CATEGORIES) {
  const { summary, bundle } = buildCategory(cat);
  categories.push(summary);
  bundles[cat.key] = bundle;
}

const snapshot = {
  meta: {
    note: "DEMO SNAPSHOT — GenRank.com API v2 docs.md 스키마 기반 샘플 데이터. 실제 순위가 아니다.",
    generated_at: GENERATED_AT,
    week_start: WEEK_START,
    previous_week: PREVIOUS_WEEK,
    methodology_version: METHODOLOGY,
    language: LANGUAGE,
    default_category: CATEGORIES[0].key,
  },
  models: {
    meta: meta(),
    models: SURFACES.map((s) => ({ ...s, effective_from: EFFECTIVE_FROM })),
    retired: [],
  },
  categories: {
    meta: meta(),
    total: categories.length,
    categories,
  },
  bundles,
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(snapshot, null, 1));
console.log(`snapshot written: ${OUT}`);
console.log(`categories: ${categories.length}`);
for (const c of categories) {
  console.log(`- ${c.key}: ${c.leaders.map((l) => l.name).join(" > ")}`);
}
