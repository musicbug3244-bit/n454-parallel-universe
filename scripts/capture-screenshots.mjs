#!/usr/bin/env node
/**
 * 렌더링 검증 + 스크린샷 캡처 (Playwright headless Chromium)
 *
 * 사용 예:
 *   BASE_URL=http://127.0.0.1:3454 \
 *   CHROMIUM_PATH=/path/to/chrome-headless-shell \
 *   node scripts/capture-screenshots.mjs
 *
 * - 데스크톱(1440×900)과 모바일(390×844, DPR 2) 컨텍스트를 모두 띄워 실제 렌더링을 확인한다.
 * - 카테고리 전환 · 브랜드 선택 · 나비효과 프리셋(순위 반전) · 진단 카드 PNG 다운로드 ·
 *   링크 복사 · 존재하지 않는 카테고리 폴백을 자동 검증한다.
 * - 결과 PNG는 screenshots/ 에 저장된다. (기본값: 프로젝트 루트의 screenshots/)
 */
import { chromium } from "playwright-core";
import { existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || "http://127.0.0.1:3454";
const OUT = process.env.OUT_DIR || path.resolve(__dirname, "..", "screenshots");
const EXE = process.env.CHROMIUM_PATH || undefined;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: EXE,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
});

const results = [];
const consoleErrors = [];

function check(name, ok, detail = "") {
  const entry = { name, ok: Boolean(ok), detail: String(detail).slice(0, 220) };
  results.push(entry);
  console.log(`${entry.ok ? "PASS" : "FAIL"}  ${name}${entry.detail ? ` — ${entry.detail}` : ""}`);
}

async function attach(page, label) {
  page.on("pageerror", (err) => consoleErrors.push(`${label} pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`${label} console: ${msg.text()}`);
  });
}

async function shoot(page, name, locator) {
  const target = path.join(OUT, name);
  if (locator) {
    // 요소 스크린샷에서는 sticky 헤더가 섹션 제목을 가리지 않도록 잠시 숨긴다
    await page.evaluate(() => {
      const b = document.querySelector("body > div > header");
      if (b) b.dataset.captureVisibility = b.style.visibility;
      if (b) b.style.visibility = "hidden";
    });
    await locator.screenshot({ path: target, timeout: 20000 });
    await page.evaluate(() => {
      const b = document.querySelector("body > div > header");
      if (b) b.style.visibility = b.dataset.captureVisibility ?? "";
    });
  } else {
    await page.screenshot({ path: target });
  }
  const size = statSync(target).size;
  console.log(`  saved ${name} (${Math.round(size / 1024)} KB)`);
}

try {
  /* ───────────── Desktop 1440 × 900 ───────────── */
  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "ko-KR" });
  const page = await dctx.newPage();
  await attach(page, "desktop");

  const resp = await page.goto(BASE, { waitUntil: "networkidle", timeout: 30000 });
  check("데스크톱 홈 200 응답", resp && resp.status() === 200, resp?.status());
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);

  check("히어로 헤드라인", (await page.locator("h1").innerText()).includes("여섯 개의 우주"));
  check("모드 배지 DEMO SNAPSHOT", (await page.getByRole("banner").innerText()).includes("DEMO SNAPSHOT"));
  check("출처: GenRank.com 링크 노출", await page.getByRole("link", { name: /출처: GenRank\.com/ }).first().isVisible());
  check("측정 주 2026-51주 노출", (await page.locator("body").innerText()).includes("2026-51주"));
  const selectedName0 = (await page.locator("#universes h3").first().innerText()).trim();
  check("기본 추적 브랜드 = 공식 1위(넷플릭스)", selectedName0 === "넷플릭스", selectedName0);
  const cardsCount = await page.locator("#universe-cards article").count();
  check("6개 AI 우주 카드 렌더링", cardsCount === 6, cardsCount);

  await shoot(page, "desktop-01-hero.png");
  await shoot(page, "desktop-02-universes.png", page.locator("#universes"));
  await shoot(page, "desktop-03-cracks.png", page.locator("#cracks"));
  await shoot(page, "desktop-04-butterfly.png", page.locator("#butterfly"));
  await shoot(page, "desktop-05-diagnosis-card.png", page.locator("#card"));
  await shoot(page, "desktop-06-footer.png", page.getByRole("contentinfo"));
  await page.screenshot({ path: path.join(OUT, "desktop-00-full.png"), fullPage: true });
  console.log("  saved desktop-00-full.png");

  // 브랜드 선택 → 나비효과 프리셋(순위 반전)
  await page.locator("#universes").getByRole("button", { name: /TVING/ }).first().click();
  await page.waitForFunction(() => document.querySelector("#universes h3")?.textContent?.trim() === "TVING");
  check("브랜드 선택 시 요약 갱신", true, "TVING");
  await page.getByRole("button", { name: "네이버 AI탭 ×2" }).click();
  await page.locator(".flip-flash").first().waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
  const flipText = (await page.locator("#butterfly-result").innerText()).replace(/\s+/g, " ");
  check("나비효과 프리셋: TVING 2위→1위 반전", /평행우주가 뒤집혔습니다/.test(flipText) && /TVING:\s*2위\s*→\s*1위/.test(flipText), flipText.slice(0, 90));
  await page.locator("#butterfly-result").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shoot(page, "desktop-08-butterfly-flip.png", page.locator("#butterfly-result"));
  await shoot(page, "desktop-09-history.png", page.locator("#history-card"));
  await shoot(page, "desktop-10-graph.png", page.locator("#graph-card"));

  // 카테고리 전환
  await page.getByRole("button", { name: "외식 프랜차이즈" }).first().click();
  await page.waitForFunction(() => document.querySelector("#universes h3")?.textContent?.trim() === "맘스터치", null, { timeout: 10000 });
  check("카테고리 전환(외식 프랜차이즈) → 1위 맘스터치", true, page.url());
  await page.waitForFunction(() => location.search.includes("c=services-restaurant-brands"), null, { timeout: 5000 }).catch(() => {});
  check("전환 후 URL 쿼리 반영", page.url().includes("c=services-restaurant-brands"), page.url());
  await shoot(page, "desktop-07-category-restaurant.png", page.locator("#universes"));

  // 기본 카테고리로 복귀 → TVING + 프리셋 → 진단 카드
  await page.getByRole("button", { name: "영상 스트리밍 앱" }).first().click();
  await page.waitForFunction(() => document.querySelector("#universes h3")?.textContent?.trim() === "넷플릭스", null, { timeout: 10000 });
  await page.locator("#universes").getByRole("button", { name: /TVING/ }).first().click();
  await page.getByRole("button", { name: "네이버 AI탭 ×2" }).click();
  await page.waitForTimeout(350);
  check("진단 카드 미리보기에 시나리오 반영", (await page.locator("#card-preview").innerText()).includes("나비효과 시뮬레이션"));
  await shoot(page, "desktop-11-diagnosis-card-scenario.png", page.locator("#card-preview"));

  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 15000 }),
    page.getByRole("button", { name: /PNG로 저장/ }).click(),
  ]);
  const exported = path.join(OUT, "diagnosis-card-export.png");
  await download.saveAs(exported);
  const exportSize = existsSync(exported) ? statSync(exported).size : 0;
  check("진단 카드 PNG 저장(Canvas 1080×1350)", exportSize > 20000, `${download.suggestedFilename()} · ${Math.round(exportSize / 1024)} KB`);
  const statusMsg = await page.locator('#card p[role="status"]').innerText();
  check("저장 상태 메시지", statusMsg.includes("저장"), statusMsg);

  await dctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await page.getByRole("button", { name: "링크 복사" }).click();
  await page.waitForTimeout(350);
  const copyMsg = await page.locator('#card p[role="status"]').innerText();
  check("링크 복사 상태 메시지", copyMsg.includes("복사"), copyMsg);

  // 존재하지 않는 카테고리 → 대표 카테고리 폴백
  const page2 = await dctx.newPage();
  await attach(page2, "invalid");
  await page2.goto(`${BASE}/?c=not-a-real-category-xyz`, { waitUntil: "networkidle", timeout: 30000 });
  const noticeText = await page2.locator('[role="status"]').first().innerText().catch(() => "");
  const fallbackCards = await page2.locator("#universe-cards article").count();
  check("없는 카테고리 → 대표 카테고리로 폴백", noticeText.includes("대표 카테고리로 이동") && fallbackCards === 6, noticeText.slice(0, 90));
  await shoot(page2, "desktop-12-invalid-category-notice.png");
  await page2.close();

  /* ───────────── Mobile 390 × 844 (DPR 2) ───────────── */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "ko-KR" });
  const mp = await mctx.newPage();
  await attach(mp, "mobile");
  await mp.goto(`${BASE}/?c=software-entertainment-videostreaming&e=tving`, { waitUntil: "networkidle", timeout: 30000 });
  await mp.evaluate(() => document.fonts.ready);
  await mp.waitForTimeout(700);

  const overflow = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check("모바일: 레이아웃 뷰포트 390px 유지 · 가로 오버플로 없음", overflow.iw <= 400 && overflow.sw <= overflow.iw + 1, JSON.stringify(overflow));
  const mobileSel = (await mp.locator("#universes h3").first().innerText()).trim();
  check("모바일: 공유 URL(?e=tving)로 TVING 선택", mobileSel === "TVING", mobileSel);

  await shoot(mp, "mobile-01-hero.png");
  await mp.locator("#universes").scrollIntoViewIfNeeded();
  await mp.waitForTimeout(350);
  await shoot(mp, "mobile-02-universes.png");
  await shoot(mp, "mobile-03-universe-cards.png", mp.locator("#universe-cards"));
  await mp.locator("#universe-cards").evaluate((el) => el.scrollBy({ left: el.clientWidth * 0.85, behavior: "instant" }));
  await mp.waitForTimeout(350);
  await shoot(mp, "mobile-03b-universe-cards-scrolled.png", mp.locator("#universe-cards"));
  await mp.locator("#cracks").scrollIntoViewIfNeeded();
  await mp.waitForTimeout(350);
  await shoot(mp, "mobile-04-cracks.png");
  await mp.locator("#butterfly-controls").scrollIntoViewIfNeeded();
  await mp.waitForTimeout(350);
  await shoot(mp, "mobile-05-butterfly-controls.png");
  await mp.getByRole("button", { name: "네이버 AI탭 ×2" }).click();
  await mp.waitForTimeout(500);
  await mp.locator("#butterfly-result").scrollIntoViewIfNeeded();
  await mp.waitForTimeout(350);
  await shoot(mp, "mobile-05b-butterfly-flip.png");
  await shoot(mp, "mobile-06-history.png", mp.locator("#history-card"));
  await shoot(mp, "mobile-07-graph.png", mp.locator("#graph-card"));
  await mp.locator("#card").scrollIntoViewIfNeeded();
  await mp.waitForTimeout(350);
  await shoot(mp, "mobile-08-card.png");
  await shoot(mp, "mobile-08b-card-preview.png", mp.locator("#card-preview"));
  await shoot(mp, "mobile-09-footer.png", mp.getByRole("contentinfo"));

  const tapStats = await mp.evaluate(() => {
    const btns = [...document.querySelectorAll("button")].filter((b) => b.offsetParent !== null);
    const small = btns.filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height < 26;
    }).length;
    return { total: btns.length, small };
  });
  check("모바일: 버튼 터치 영역 대부분 확보", tapStats.total > 20 && tapStats.small <= 4, JSON.stringify(tapStats));

  check("콘솔/페이지 오류 없음", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" || "));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n=== SUMMARY: ${results.length - failed.length}/${results.length} passed ===`);
if (failed.length) {
  console.log("FAILED:");
  for (const f of failed) console.log(` - ${f.name} — ${f.detail}`);
}
console.log(`screenshots: ${OUT}`);
process.exit(failed.length ? 1 : 0);
