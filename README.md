# 🚀 AI 평행우주 시뮬레이터 (AI Parallel Universe Simulator)

**AI 평행우주 시뮬레이터**는 새 시즌 캠페인이나 신제품 출시를 준비하는 브랜드·콘텐츠 담당자가 "우리 브랜드가 ChatGPT·네이버 AI·Claude·Gemini·구글 AI 중 어느 우주에서 몇 위인지, 어떤 AI의 추천 가중치가 바뀌면 순위가 어떻게 뒤집히는지"를 카테고리 선택 하나로 확인하고 공유용 진단 카드로 팀에 넘길 때 쓰는 **GenRank.com API v2** 기반 인터랙티브 시뮬레이터입니다.

> 데이터 출처: [GenRank.com](https://www.genrank.com) · 이 프로젝트는 GenRank.com의 보증을 받지 않는 독립 프로토타입입니다.
> **배포 주소**: <https://n454-parallel-universe.vercel.app> — Vercel 프로덕션, `LIVE API` 실측 모드
> N-454 · GenRank.com 개발·영상 공모전 2027 (개발 트랙) 출품 프로토타입 · API 스펙 확인 노트: [`docs/genrank-api-v2-notes.md`](docs/genrank-api-v2-notes.md)

![데스크톱 히어로](screenshots/desktop-01-hero.png)

---

## 1. 왜 만들었나 — 문제와 사용자

- **쓰는 사람**: 신제품·시즌 캠페인을 앞두고 "AI에 우리 브랜드가 어떻게 추천되고 있지?"를 점검하는 브랜드 마케터, 콘텐츠/CRM 담당자, 그리고 브랜드 평판을 모니터링하는 소규모 팀.
- **지금은 이렇게 합니다**: ChatGPT·네이버 AI 브리핑·네이버 AI탭·Claude·Gemini·구글 AI 개요에 같은 질문을 각각 던져 답을 모으고, 브랜드별 순위·주차별 변동·서비스별 차이·함께 언급되는 브랜드·인용 출처를 스프레드시트로 손수 합칩니다. "우리 브랜드가 네이버 AI탭에서는 1위인데 Claude 우주에서는 4위"라는 사실을 알게 돼도, 어떤 AI의 영향력이 커지면 순위가 어떻게 바뀔지 가늠하기 어렵고, 그 내용을 팀에 한 장으로 정리하기도 번거롭습니다.
- **이 서비스로**: GenRank.com이 매주 6개 AI 서비스(서피스)에 같은 질문을 던져 집계한 `matrix`(표면별 언급·시도 수) · `history`(주차별 순위) · `graph`(동반 언급·출처 도메인)를 한 화면에서 엮어 ① **6개 AI 평행우주를 나란히 관측**하고 ② **균열 브랜드를 자동 포착**하며 ③ **AI 가중치 슬라이더로 순위 반전(나비효과)을 시뮬레이션**하고 ④ **측정 주와 출처가 박힌 진단 카드(PNG)** 로 공유합니다. 카테고리 하나를 고르면 1분 안에 끝까지 볼 수 있습니다.

---

## 2. 핵심 기능

### ① 6대 AI 평행우주 분기 뷰 — `GET /categories/{key}/matrix`
- 카테고리를 고르면 6개 AI 서피스가 각자 다른 "현실"(추천 순위)을 보여 주는 모습을 분기 카드로 비교합니다.
- 각 카드에는 그 우주의 **1위**, 상위 5개 브랜드의 순위와 **언급률**(`mentions ÷ trials`), 표면 가중치(`/models`)가 표시됩니다. 브랜드 이름을 누르면 추적 대상이 바뀌고 URL(`?c=…&e=…`)에 반영됩니다.

![평행우주 분기 뷰](screenshots/desktop-02-universes.png)

### ② 우주 균열 레이더 — matrix + history 결합
- **균열 지수**(0~100) = 55% × 표면 간 언급률 격차(max−min, 60%p 만점) + 25% × AI 우주 간 순위 폭 + 20% × 최근 6주 순위 변동성. 등급 S ≥ 65 · A ≥ 45 · B ≥ 28 · C < 28.
- AI마다 추천이 갈리고 주차별로 순위가 출렁이는 **균열 브랜드**를 카드로 보여 주고, 하단 **평행우주 지도**(브랜드 × AI 우주 순위 히트맵)로 한눈에 비교합니다.

![우주 균열 레이더](screenshots/desktop-03-cracks.png)

### ③ 나비효과 시뮬레이터 — matrix + `/models` + history + graph 결합
- 6개 AI의 **가상 가중치 배율**(×0~×2)을 슬라이더나 원클릭 프리셋으로 바꾸면, `Σ(정규화 가중치 × mentions/trials)`로 순위를 다시 계산해 **순위가 뒤집히는 순간**을 보여 줍니다. (예: 영상 스트리밍 앱에서 TVING을 추적하고 **네이버 AI탭 ×2** → `TVING: 2위 → 1위`, 1위도 넷플릭스 → TVING으로 교체)
- 아래에 **최근 8주 순위 궤적**(`history`, 방법론 메이저 버전이 바뀐 지점은 선을 끊고 점선으로 표시), **동반 언급 성운**(`graph.edges`), **언급 답변의 출처 도메인**(`graph.sources`)이 함께 움직입니다.

![나비효과 시뮬레이터](screenshots/desktop-04-butterfly.png)

### ④ 평행우주 진단 카드 — 공유용 (Canvas 1080×1350 PNG)
- 지금 관측 중인 브랜드·측정 주·공식 종합 순위·균열 등급·6개 우주 순위·한 줄 진단·나비효과 시나리오·출처·데이터 모드(`LIVE API` / `DEMO SNAPSHOT`)를 한 장의 카드로 만듭니다.
- **PNG로 저장**(`canvas.toBlob`), **공유하기**(Web Share API, 파일 공유 미지원 브라우저는 자동으로 PNG 저장), **링크 복사**.
- [진단 카드 PNG 예시](screenshots/diagnosis-card-export.png)

| 진단 카드 미리보기(데스크톱) | 모바일 화면 |
| --- | --- |
| ![진단 카드 섹션](screenshots/desktop-05-diagnosis-card.png) | ![모바일 히어로](screenshots/mobile-01-hero.png) |

### ⑤ 실제 API v2 + 스냅샷 폴백 이중 엔진
- `GENRANK_API_KEY`가 있으면 **실시간 API v2**를 주차 캐싱·레이트리밋 방어와 함께 호출하고, 없거나 호출이 실패하면 `docs.md` 스키마와 동일한 형태의 **DEMO SNAPSHOT**(한국어 샘플 14개 카테고리)으로 즉시 동작합니다.
- 어느 쪽인지 화면 상단 배지(`LIVE API` / `DEMO SNAPSHOT`)와 안내 배너로 항상 정직하게 표시합니다. 실 API가 401·429·5xx·타임아웃으로 실패해도 **캐시(stale) → 스냅샷** 순으로 폴백해 화면이 깨지지 않습니다.

---

## 3. 빠른 시작

**요구 사항**: Node.js 22.18 이상 (권장: 24 LTS, 테스트가 `.ts`를 직접 import하므로 Node 22.18+ 필요)

```bash
npm install
npm run dev          # http://localhost:3000
```

프로덕션 빌드:

```bash
npm run build
npm run start        # 기본 3000 포트 (예: npm run start -- -p 3454)
```

- 키 없이도 **DEMO SNAPSHOT** 모드로 모든 기능이 동작합니다. (실제 순위가 아닌 샘플 데이터이며 화면에 항상 표시됩니다)
- `.env.local`에 키를 넣으면 자동으로 실 API 모드로 전환됩니다.

```bash
# .env.example 참고
GENRANK_API_KEY=grk_...
# GENRANK_CACHE_DIR=./.cache/genrank        # 선택: 응답 캐시 폴더
# GENRANK_DAILY_SOFT_LIMIT=95               # 선택: 일일 호출 안전선 (기본 95)
```

---

## 4. API 키 연결 방법 (2026-12-21 발급·Vercel 등록 완료)

1. **참가 등록** — 2026-12-21(월) 00:00 이후 <https://www.genrank.com/ko-kr/contest> 에서 Google 로그인 → 개발 트랙 등록(+ 휴대폰 문자 인증). 개발 트랙 키는 대회 기간(2027-01-19 결과 발표까지) **분당 30 · 하루 1,000 · 한 달 10,000회**로 한도가 올라갑니다. (일요일은 주간 측정일이라 기본 한도 분당 10 · 하루 100 / 사이트 기본 키: 분당 10 · 하루 100 · 월 1,000)
2. **키 발급** — <https://www.genrank.com/api-key> 에서 무료 발급. 키는 `grk_` 로 시작하고 **한 번만 표시**됩니다. (2.11.1부터 한국어 사이트는 휴대폰 문자 인증 1회 필요)
3. **서버 환경변수 등록** — 프로젝트 루트에 `.env.local` 파일을 만들고 다음 한 줄을 넣습니다. (이미 `.gitignore`에 포함되어 저장소에 커밋되지 않습니다)

   ```dotenv
   GENRANK_API_KEY=grk_발급받은키
   ```

   배포(Vercel·Cloudflare 등)에서는 프로젝트 **Environment Variables**에 같은 이름(`GENRANK_API_KEY`)으로 등록하고 다시 배포(Redeploy)합니다. 키 이름에 `NEXT_PUBLIC_` 접두사를 붙이지 마세요 — 서버 전용입니다.
4. **재시작 후 확인** — `npm run dev` 또는 `npm run build && npm run start` 재시작 → 헤더 배지가 **`LIVE API`** 로 바뀌고 상단의 `DEMO SNAPSHOT` 안내 배너가 사라집니다. 첫 요청에서 `/categories`·`/models`와 선택한 카테고리의 `/categories/{key}/matrix`·`/history`·`/graph`를 호출하고 응답을 `.cache/genrank/`(읽기 전용 배포 환경에서는 `/tmp/genrank-cache/`)에 저장합니다.
5. **주차 갱신** — 주는 일요일 00:00 KST에 시작합니다. 캐시는 다음 주차 경계까지 재사용하고, 일요일에 받은 응답 또는 응답의 `meta.week_start`가 아직 지난 주차인 경우(주간 run 진행 중)에는 1시간/15분 뒤 자동으로 재검증합니다.
6. **문제 해결**
   - `API 키 인증 실패` 배너 → 키 공백·중지·문자 인증 여부 확인 후 서버 재시작.
   - `일/월 호출 한도 초과`·`분당 호출 한도` → 잠시 뒤 자동 회복(쿨다운은 `Retry-After`를 존중). 필요 이상으로 호출하지 않는지 `.cache/genrank/usage.json`의 일일 카운트 확인. `GENRANK_DAILY_SOFT_LIMIT`으로 안전선 조정 가능(기본 95).
   - 카테고리 `NOT_FOUND` → 앱이 안내 배너와 함께 대표 카테고리로 자동 이동합니다.

### 레이트리밋 방어 설계 (`src/lib/genrank/client.ts`)

| 장치 | 동작 |
| --- | --- |
| 주차 캐시 | 응답을 해시 키(`경로+쿼리`)로 디스크·메모리에 저장. 다음 주차 경계(일요일 00:00 KST)까지 재사용 → 카테고리 1개당 주 1회 약 3~5콜 |
| 일요일/미완료 run 대응 | 일요일에 받은 응답은 1시간 뒤, `meta.week_start`가 이번 주차보다 이전이면 15분 뒤 재검증 |
| ETag | `If-None-Match`로 재검증, 304면 본문 없이 캐시 갱신 |
| 일일 안전선 | 하루 호출 수가 `GENRANK_DAILY_SOFT_LIMIT`(기본 95)에 도달하면 실시간 호출을 멈추고 캐시/스냅샷 사용 |
| 429/503 쿨다운 | `Retry-After`(최대 1시간) 동안 호출 중단, 401/403은 5분 쿨다운 |
| 동시 요청 합치기 | 같은 키의 진행 중 요청은 하나로 합침(in-flight dedupe) |
| 장애 격리 | 실패 시 stale 캐시 → DEMO SNAPSHOT 순으로 폴백하고 사유를 화면 배너에 표시 |
| 비밀 보호 | 키는 서버 환경변수에서만 읽고 브라우저로 보내지 않음. 로그·캐시 파일에 키를 남기지 않음 |

---

## 5. 데이터 읽는 법 (정직성 고지)

| 구분 | 내용 | 출처 |
| --- | --- | --- |
| **API 원시값** | 공식 종합 순위(`rank`), `mentions`, `trials`, `weight`, 주차별 `rank`·`score`, 동반 언급 `answers`, 출처 도메인 `answers` | API v2 응답 그대로 |
| **파생 지표** | 우주 순위 = 각 AI 서피스의 4주 `mentions` 정렬 / 언급률 = `mentions ÷ trials` / 표면 간 언급률 격차(%p) / 균열 지수·등급 | 응답 카운트로 앱에서 계산 (공식 발행 지표 아님) |
| **가상 시나리오** | AI 가중치 배율(×0~×2)과 그에 따른 "가상 우주 순위" = `Σ(정규화 가중치 × mentions/trials)` | 이용자가 조작한 가상 실험. GenRank.com 공식 종합 점수·순위와 다를 수 있고 GenRank.com의 견해가 아님 |

- 화면·진단 카드·README에 **측정 주**(예: `2026-51주`, `week_start 2026-12-20`)와 **`출처: GenRank.com`** 을 표기합니다.
- GenRank.com 데이터 약관(3조)에 따라 출처를 밝히며, 변형·재가중·가상 시나리오를 GenRank.com의 공식 결과인 것처럼 제시하지 않습니다. GenRank.com이 특정 브랜드를 보증한다는 뜻이 아닙니다.
- **DEMO SNAPSHOT**은 `docs.md` 스키마와 동일한 구조로 만든 **한국어 샘플 데이터**이며 실제 순위가 아닙니다. 실 API 연결 시 같은 코드 경로가 실측 응답을 그대로 사용합니다.

### 사용하는 API v2 엔드포인트

| 엔드포인트 | 용도 | 쿼리 |
| --- | --- | --- |
| `GET /categories` | 카테고리 검색·목록 | `language=ko&limit=1000` |
| `GET /models` | AI 서피스·가중치 | `language=ko` |
| `GET /categories/{key}/matrix` | 6개 AI 우주별 mentions/trials | `language=ko` |
| `GET /categories/{key}/history` | 최근 8주 순위 궤적 | `language=ko&weeks=8&top=15` |
| `GET /categories/{key}/graph` | 동반 언급·출처 도메인 | `language=ko&nodes=20&min_answers=2&domains=10` |

세 가지 데이터 갈래(**AI 서비스별 차이 · 순위 변화 · 출처**)를 함께 사용합니다. 전체 스펙 요약은 [`docs/genrank-api-v2-notes.md`](docs/genrank-api-v2-notes.md).

---

## 6. 프로젝트 구조

```
n454-parallel-universe/
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                 # 서버 컴포넌트: 검색 파라미터(?c=&e=) 해석 후 초기 데이터 로드
│  │  ├─ layout.tsx · globals.css · icon.svg
│  │  ├─ error.tsx · loading.tsx  # 오류 경계·로딩 화면
│  │  └─ api/simulator/route.ts   # 카테고리 전환용 내부 API (키는 서버에서만 사용)
│  ├─ components/
│  │  ├─ SimulatorApp.tsx         # 헤더·히어로·상태 관리·URL 동기화·폴백 배너
│  │  ├─ CategoryPicker.tsx       # 대표 카테고리 칩 + 전체 검색 모달
│  │  ├─ HeroOrbit.tsx            # 질문 코어 → 6개 우주 궤도 일러스트
│  │  ├─ UniverseView.tsx         # ① 6대 AI 평행우주 분기 뷰
│  │  ├─ CrackRadar.tsx           # ② 우주 균열 레이더 + 히트맵
│  │  ├─ ButterflySimulator.tsx   # ③ 가중치 슬라이더·프리셋·가상 순위
│  │  ├─ HistoryChart.tsx         # 최근 8주 궤적 (SVG + HTML 하이브리드)
│  │  ├─ GraphConstellation.tsx   # 동반 언급 성운 + 출처 도메인
│  │  ├─ DiagnosisSection.tsx     # ④ 진단 카드 미리보기·저장·공유
│  │  ├─ cardCanvas.ts            # Canvas 1080×1350 PNG 렌더러
│  │  └─ Starfield.tsx · SectionHeading.tsx
│  ├─ lib/
│  │  ├─ genrank/
│  │  │  ├─ types.ts              # API v2 응답 타입 (docs.md 기준)
│  │  │  ├─ client.ts             # 서버 전용 fetch + 주차 캐시 + 레이트리밋 방어
│  │  │  └─ service.ts            # 실 API ↔ DEMO SNAPSHOT 이중 엔진
│  │  └─ simulator/
│  │     ├─ engine.ts             # 순위·균열·시나리오·그래프 계산 (순수 함수)
│  │     ├─ card.ts               # 진단 카드 모델
│  │     ├─ theme.ts              # AI 서피스별 색·약칭
│  │     └─ featured.ts           # 대표 카테고리 key
│  └─ snapshot/snapshot.json      # 생성된 DEMO SNAPSHOT (14개 카테고리)
├─ scripts/
│  ├─ generate-snapshot.mjs       # 스냅샷 생성기 (결정론적 seeded)
│  └─ capture-screenshots.mjs     # Playwright 렌더링 검증 + 스크린샷 캡처
├─ tests/                         # node --test 단위 테스트 (engine · schema · cache)
├─ docs/genrank-api-v2-notes.md   # 공식 스펙 확인 노트
├─ screenshots/                   # 데스크톱·모바일 캡처 (26장)
├─ .env.example
└─ README.md
```

---

## 7. 스크립트

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` / `npm run start` | 프로덕션 빌드 / 실행 |
| `npm run typecheck` | TypeScript 엄격 타입 검사 (`tsc --noEmit`) |
| `npm test` | 단위 테스트 18개 (계산 엔진 · 스냅샷 스키마 · 캐시/레이트리밋 클라이언트) |
| `npm run snapshot` | DEMO SNAPSHOT 재생성 (`src/snapshot/snapshot.json`) |
| `npm run capture` | 렌더링 검증 + 스크린샷 캡처 (선택: `playwright-core` + Chromium 필요) |

`npm run capture`는 서버가 떠 있는 상태에서 실행합니다.

```bash
BASE_URL=http://127.0.0.1:3454 node scripts/capture-screenshots.mjs
# Chromium 경로를 지정하려면 CHROMIUM_PATH=/path/to/chrome-headless-shell
```

---

## 8. 검증 결과 (2026-12-20 · 2026-12-21 라이브 배포 검증 추가)

- **빌드**: `npm run build` 성공 (Next.js 16.5.3 / Turbopack, 타입·빌드 오류 0)
- **단위 테스트**: `npm test` **18/18 통과** — 표면 순위·균열 점수·시나리오 반전(TVING 2위→1위)·그래프 도우미·14개 카테고리 전수 계산 / 스냅샷 스키마·참조 무결성 / 키 미설정·주차 캐시·401 stale 폴백·429 쿨다운
- **브라우저 렌더링 검증(Playwright headless Chromium)**: **20/20 통과**
  - 데스크톱 1440×900: 히어로, 6개 우주 카드, 균열 레이더, 나비효과 프리셋 반전, 카테고리 전환(외식 프랜차이즈 → 맘스터치), URL 쿼리 반영, 진단 카드 PNG 저장(1080×1350 · 1.5 MB), 링크 복사, 없는 카테고리 폴백
  - 모바일 390×844(DPR 2): 레이아웃 뷰포트 390px 유지·가로 오버플로 없음, 공유 URL(`?e=tving`) 선택 복원, 카드 스냅 스크롤, 가중치 프리셋 반전, 전 섹션 렌더링, 터치 버튼 크기
  - 콘솔 오류·페이지 예외 0
- **실패 경로 검증**: 잘못된 키(`GENRANK_API_KEY=grk_invalid…`)로 실행 → API 401 수신 → 200 응답과 함께 `DEMO SNAPSHOT` 폴백 배너 표시, 로그에 키 비노출 확인. `https://www.genrank.com/api/v2/categories?language=ko` 무인증 401 도달 확인(실 API 네트워크 경로 정상).
- **스크린샷**: `screenshots/` 26장 — 데스크톱 섹션별·전체(`desktop-00-full.png`)·상호작용 결과, 모바일 섹션별, Canvas 진단 카드(`diagnosis-card-export.png`).

### 2026-12-21 라이브 배포(Vercel) 검증

- **배포**: <https://n454-parallel-universe.vercel.app> — Vercel 프로덕션(Next.js 자동 감지), GitHub `musicbug3244-bit/n454-parallel-universe` `main` 연결, 첫 프로덕션 배포 2026-12-21 00:19 KST.
- **환경변수**: `GENRANK_API_KEY`(Vercel sensitive, Production·Preview·Development) — 서버 전용, 저장소·브라우저에 노출되지 않음.
- **첫 화면**: 헤더 배지 **`LIVE API`**, `DEMO SNAPSHOT` 안내 배너 없음, 헤더·본문·푸터·진단 카드에 **측정 주 `2026-51주 (12.20 ~ 12.26)`** 와 **`출처: GenRank.com`** 표시 확인 — 캡처 [`screenshots/live-vercel-home.png`](screenshots/live-vercel-home.png)
- **실 API 호출·수치 일치**: 배포판 `GET /api/simulator?c=services-restaurant-brands` → `mode: "live"`, `weekStart: 2026-12-20`, `methodologyVersion: 7.2`.
  같은 시각 GenRank API `GET /categories/services-restaurant-brands/matrix?language=ko` 를 직접 호출해 대조: `surfaces` 6개·`rows` 15건·`window`(`2026-11-29 ~ 2026-12-20`)이 **완전 일치**, 차이는 `meta.generated_at` 타임스탬프뿐(각 응답 생성 시각). 화면의 우주별 순위·언급률·균열 지수·가상 순위가 이 응답에서 계산됨.
- **할당량**: 응답 헤더로 공모전 참가 계정 한도 적용 확인 — `x-ratelimit-limit: 30` · `x-quota-limit: 1000` · `x-quota-month-limit: 10000`.
- **카테고리 전환(실측)**: 첫 화면에서 대표 칩 **외식 프랜차이즈** 클릭 → `GET /api/simulator?c=services-restaurant-brands` 응답(`mode: "live"`)으로 화면이 맘스터치 1위·15개 브랜드로 전환되고 `LIVE API` 배지 유지 확인 — 캡처 [`screenshots/live-vercel-switched.png`](screenshots/live-vercel-switched.png)
- **폴백 동작(실측)**: 같은 분에 호출이 몰려 분당 한도(30회)에 닿았을 때 배포판이 `DEMO SNAPSHOT` 배너와 사유("분당 호출 한도")를 표시하고 화면을 깨지 않는 것을 실제로 확인. 한도가 풀린 뒤 다시 `LIVE API` 로 복귀.
- **키 비노출**: 배포 페이지 HTML·`/api/simulator` 응답·저장소 어디에도 `grk_` 키 값 없음.

---

## 9. 배포 메모

- **Vercel 등 Node 서버 배포**: 저장소 연결 → Environment Variables에 `GENRANK_API_KEY` 등록 → 배포. Next.js 16 App Router 그대로 동작합니다. 서버리스 환경에서는 읽기 전용 파일시스템을 감지해 캐시를 `/tmp/genrank-cache`에 저장합니다(인스턴스별 캐시이므로 콜드 스타트마다 카테고리당 최대 5콜이 더 날 수 있으나 개발 트랙 키 하루 1,000회 한도 내에서 충분).
- **현재 배포**: <https://n454-parallel-universe.vercel.app> (Vercel 프로젝트 `n454-parallel-universe`, `musicbug3244-bit/n454-parallel-universe` `main` 브랜치 자동 배포). 첫 프로덕션 배포 2026-12-21 00:19 KST · `GENRANK_API_KEY` 서버 환경변수 등록 후 배포.
- `main` 에 새 커밋을 푸시하면 Vercel이 자동으로 프로덕션 재배포합니다.
- 배포 주소는 로그인 없이 누구나 열려야 하고, 제출 저장소는 결과 발표일까지 공개 상태를 유지해야 합니다.
- `npm run build` 산출물에는 키가 포함되지 않으며, 키는 런타임 환경변수로만 읽습니다.

### 제출 체크리스트 (공모전 2026-12-21 00:00 ~ 2027-01-11 23:59)

- [x] 공개 배포 주소 <https://n454-parallel-universe.vercel.app> (2026-12-21 00:19 KST 배포)
- [x] `GENRANK_API_KEY` 등록 후 **LIVE API** 배지·실측 측정 주(2026-51주) 표시 확인
- [x] GitHub 공개 저장소의 커밋 주소 (대회 기간 중 2026-12-21 커밋 기록)
- [x] 작품 이름: `AI 평행우주 시뮬레이터 (AI Parallel Universe Simulator)` · 작품 설명 작성
- [ ] 인기상용 소셜 게시물(선택)

---

## 10. 출처와 도구 고지

- **데이터**: GenRank.com API v2 (`/categories`, `/models`, `/categories/{key}/matrix`, `/history`, `/graph`) · 데이터 출처: **GenRank.com** · 라이선스: <https://www.genrank.com/terms#data-license>
- **오픈소스**: Next.js 16, React 19, Tailwind CSS 4, TypeScript 5.9 (앱) / Playwright(headless Chromium)은 스크린샷·검증 용도로만 사용
- **AI 도구**: AI 코딩 비서의 도움을 받아 코드 초안·테스트·스크린샷 검증을 수행하고, 요구사항과 API 스펙 대조를 거쳐 완성했습니다.
- **DEMO SNAPSHOT**의 카테고리 이름·key는 실제 GenRank.com 카테고리를 참고했지만, 수치·순위·그래프·도메인은 스키마 검증용 샘플 데이터입니다.
