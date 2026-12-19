# GenRank.com API v2 — 공식 스펙 확인 노트 (2026-12-20 조회)

이 문서는 앱 구현에 사용한 공식 문서 요약입니다. 원문은 항상 웹에서 확인하세요.

- 레퍼런스: <https://www.genrank.com/api/v2/docs.md> (OpenAPI 3.1: <https://www.genrank.com/api/v2/docs>)
- 페이지: <https://www.genrank.com/data/api>
- 키 발급: <https://www.genrank.com/api-key>
- 공모전 페이지: <https://www.genrank.com/ko-kr/contest>
- 조회 시점 문서 버전: API `2.11.1` · `openapi: 3.1.0`

## 1. 기본 규칙

| 항목 | 내용 |
| --- | --- |
| Base URL | `https://www.genrank.com/api/v2` (모든 라우트 GET) |
| 인증 | `Authorization: Bearer grk_…` — 서버에서만 호출. CORS 헤더 없음 → 브라우저 직접 호출 불가 |
| 언어 | 모든 데이터 라우트에 `language=ko` 또는 `en` 필수. 두 인덱스는 섞이지 않음. 이 앱은 `ko`만 사용 |
| 주차 | 한국 지수는 일요일 00:00 KST 시작. `week_start`는 그 일요일 `YYYY-MM-DD`. 주간 run이 `completed`가 되면 그 주 수치가 확정 |
| 오류 형태 | 항상 `{ "error": "...", "code": "..." }` |
| 응답 헤더 | `X-RateLimit-Limit/Remaining/Reset`, `X-Quota-Limit/Remaining`, `X-Quota-Month-Limit/Remaining`, 429·503 시 `Retry-After`, 캐시 재사용 시 `X-GenRank-Stale` |
| 캐시 헤더 | `Cache-Control: private, max-age=60`, `Vary: Authorization`, 강한 `ETag` → `If-None-Match`로 304 가능 |

### 한도 (Limits and quotas)

| 키 종류 | 분당 | 하루 | 한 달 |
| --- | --- | --- | --- |
| 사이트에서 발급한 기본 키 | 10 | 100 | 1,000 |
| 공모전 개발 트랙 참가 키 (2027-01-31까지, KST 일요일은 기본 한도로 돌아감) | 20 | 1,000 | 10,000 |

- 일·월 쿼터는 KST 달력 기준. 쿼터 소진 시 429 `QUOTA_EXCEEDED` + `Retry-After`(자정/다음 달 1일까지).
- `GET /questions/results`는 돌려준 질문 수만큼 하루·한 달 쿼터를 소모(50개면 50회).
- 키는 계정당 1개. 새 키를 발급하면 이전 키는 1분 안에 중지.
- 2026-12-16(2.11.1)부터 한국어 사이트에서 키 발급 전 휴대폰 문자 인증 1회.

## 2. 심사 기준 (개발 트랙, 100점)

- **데이터 활용 25** — GenRank.com 데이터가 없으면 서비스가 성립하지 않는가. 핵심 결과가 API 응답에서 나옴(코드에서 호출 확인). 1위만이 아니라 **순위 변화·AI 서비스별 차이·지역·출처 중 둘 이상** 사용. 화면 숫자·순위가 같은 주 API 응답과 일치. 측정 주와 `출처: GenRank.com` 표기.
- **문제와 사용자 20** — README 첫 문단에 쓰는 사람·상황이 한 문장, 지금의 방식과 무엇이 나아지는지, 첫 화면에서 서비스 파악.
- **완성도 25** — 처음 온 사람이 설명 없이 끝까지 사용. 빈 결과·느린 응답·API 오류에도 안 깨짐. 모바일 가독성·터치. README대로 실행, 키는 코드에 없음.
- **독창성 20** — 대시보드·순위표·챗봇 같은 흔한 형식 그대로 따르지 않음. 다른 데이터·기능·형식을 엮어 새 쓰임.
- **기술 품질 10** — 읽히는 코드 구조, **응답을 저장해 API 호출을 한도 안에 유지**, 키·개인정보 비노출, 대회 기간 커밋 기록.
- 동점 시 데이터 활용 점수가 높은 작품 우선. 예선: AI 심사위원 6명 중 4명 통과.
- 심사 AI에게 내리는 지시문이 있으면 0점.

## 3. 이 앱이 사용하는 엔드포인트와 응답 스키마

공통 `meta`: `api_version("v2")`, `language`, `scope(national|regional)`, `region_id`, `methodology_version`, `week_start`, `measured_at`, `generated_at`
공통 `category`: `key`, `name_ko`, `name_en`, `level`, `geo_mode(city|metro|country)`

### `GET /categories?language=ko&limit=1000`
카테고리 플랫 목록. 항목: `key`, `name_ko`, `name_en`, `level`, `geo_mode`, `parent_key`, `questions`, `regional_questions`, `brands`, `leaders[{id,slug,name,score}]` …

### `GET /models?language=ko`
현재 패널. `models[{model_id, name, provider, weight, effective_from, web_search, collection}]`, `retired[]`.
한국 패널 6개 서피스: ChatGPT · 네이버 AI 브리핑 · 네이버 AI탭 · Claude · Gemini · 구글 AI 개요.

### `GET /categories/{key}/matrix?language=ko`
4주 창의 표면별 언급·시도 수. 파라미터 `limit`(1–50, 기본 15), `pin`(최대 5회 반복).

```
{ meta, category,
  window: { from_week, to_week },
  surfaces: [{ model_id, name, role: "scored"|"observed", weight }],
  rows: [{ id, slug, name, rank, pinned, cells: [{ model_id, trials, mentions }], total: { trials, mentions } }] }
```
- `trials` = 그 서피스에서 측정된 카테고리 답변 수(모든 행 동일), `mentions` = 브랜드를 언급한 답변 수.
- API는 비율·파생 지표를 발행하지 않음(counts only) → 앱에서 `mentions / trials`를 계산해 "언급률"로 표시.

### `GET /categories/{key}/history?language=ko&weeks=8&top=15`
```
{ meta, category,
  weeks: [{ week_start, methodology_version }],          // 오래된 순, 주요 방법론 변경은 선이 끊김
  entities: [{ id, slug, name, current_rank }],
  points: [{ week_start, entity_id, rank, score }] }
```
- 메이저 버전이 다르면 비교 불가(선을 끊어 표시). 7.0은 4.x·5.x·6.x와 비교 가능으로 안내.

### `GET /categories/{key}/graph?language=ko&nodes=20&min_answers=2&domains=10`
4주 창 동반 언급 그래프 + 출처 흐름.
```
{ meta, category, window: { from_week, to_week, weeks: 4 },
  nodes: [{ id, slug, name, rank, answers }],
  edges: [{ a, b, answers, questions, surfaces }],
  sources: { domains: [{ domain, type, answers }],
             entities: [{ id, slug, name, rank }],
             links: [{ domain, entity_id, answers }] } }
```
- `sources.domains[].type` ∈ `portal|social|community|directory|shopping|media|reference|public|other`.

### 참고(이 앱은 미사용) — 필요 시 확장용
`/categories/{key}/rankings` (`rankings[{id,slug,name,rank,score,previous_rank}]`), `/categories/{key}/questions`, `/categories/{key}/citations`, `/entities/search`, `/entities/{id}`, `/entities/{id}/history|graph|overview`, `/questions/{slug}/results|history`, `/questions/results`, `/sources`, `/methodology`, `/regions`, `/runs`.

## 4. 오류 코드

| 상태 | 코드 | 의미 |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | 파라미터 누락·형식 오류 |
| 400 | `UNKNOWN_REGION` | 비활성 region_id |
| 401 | `UNAUTHORIZED` | 키 없음/모름/중지/만료 |
| 403 | `FORBIDDEN` | 이 키로는 못 부르는 라우트 (텍스트 계산 라우트 등) |
| 404 | `NOT_FOUND` / `WEEK_NOT_MEASURED` | 엔티티·질문·카테고리 없음 / 그 주 미측정 |
| 410 | `GONE` | 지수에서 제거된 엔티티 |
| 429 | `RATE_LIMITED` / `QUOTA_EXCEEDED` | 분당 초과 / 일·월 쿼터 초과 |
| 500 | `INTERNAL_ERROR` | 서버 버그 |
| 503 | `UNAVAILABLE` | 지수·키 저장소 응답 지연 (이전 캐시 응답 + `X-GenRank-Stale` 동반 가능) |
| 301 | — | 엔티티 병합: `{ redirected_to: { id, slug } }`, `Location` |

## 5. 라이선스 · 출처 표기

- GenRank.com Data는 조회·연구·언론·교육·사업 분석과 자기 제품/서비스/고객 리포트에 무료 사용 가능(유료 포함), 약관 3조(<https://www.genrank.com/terms#data-license>).
- **출처 표기: "Source: GenRank.com"** (한국어 화면 "출처: GenRank.com"). GenRank.com이 특정 브랜드를 보증한다는 인상을 주어서는 안 됨.
- 변형·재가중·부분·구버전 데이터를 GenRank.com의 결과인 것처럼 제시 금지 → 이 앱은 시뮬레이션 결과를 항상 "가상 시나리오(공식 순위 아님)"로 표기.
- 지수 전체 또는 상당 부분을 DB·사이트·데이터 상품으로 재제공·재판매는 서면 라이선스 필요 → 이 앱은 카테고리 1개의 응답을 캐시해 보여 주는 용도로만 사용.
- 키 공유·다계정 발급 금지. 사이트 화면 스크래핑 금지.

## 6. 공모전 일정 (확인 시점 기준)

- 접수 2026-12-21(월) 00:00 ~ 2027-01-11(월) 23:59 · 결과 발표 2027-01-19(화)
- 개발 트랙 상금: 1위 300만 · 2위 100만 · 3위 50만 · 인기상 50만 (총상금 1,000만)
- 제출물: 배포 주소, GitHub 공개 저장소 커밋 주소, 작품 이름·설명
- 예선 기준(개발): 배포 주소 열림 · 커밋 주소 열림 · GenRank.com API 사용 · 화면에 `출처: GenRank.com` · 심사 AI용 지시문 없음
