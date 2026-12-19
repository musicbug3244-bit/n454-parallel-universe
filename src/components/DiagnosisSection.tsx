"use client";

import { useMemo, useState } from "react";
import SectionHeading from "./SectionHeading";
import { renderDiagnosisCardBlob } from "./cardCanvas";
import { buildCardModel } from "@/lib/simulator/card";
import type { CategorySim, EntitySim, ScenarioResult } from "@/lib/simulator/engine";
import { GRADE_COLOR, hexToRgba } from "@/lib/simulator/theme";

interface Props {
  sim: CategorySim;
  selected: EntitySim;
  scenario: ScenarioResult;
  multipliers: number[];
  mode: "live" | "snapshot";
  loading: boolean;
}

export default function DiagnosisSection({ sim, selected, scenario, multipliers, mode, loading }: Props) {
  const [busy, setBusy] = useState<null | "download" | "share">(null);
  const [message, setMessage] = useState<string | null>(null);

  const model = useMemo(
    () => buildCardModel({ sim, selected, scenario, multipliers, mode }),
    [sim, selected, scenario, multipliers, mode],
  );

  const fileName = `평행우주_진단카드_${selected.name.replace(/[\\/:*?"<>|\s]+/g, "_")}_${model.weekStart}.png`;

  function triggerDownload(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function handleDownload() {
    setBusy("download");
    setMessage(null);
    try {
      const blob = await renderDiagnosisCardBlob(model);
      triggerDownload(blob, fileName);
      setMessage(`진단 카드 PNG를 저장했습니다. (${fileName})`);
    } catch {
      setMessage("카드 이미지를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(null);
    }
  }

  async function handleShare() {
    setBusy("share");
    setMessage(null);
    try {
      const blob = await renderDiagnosisCardBlob(model);
      const file = new File([blob], fileName, { type: "image/png" });
      const shareData: ShareData = {
        title: `${selected.name} 평행우주 진단 카드`,
        text: `${model.categoryName} · ${model.weekLabel} — ${selected.name}의 6개 AI 우주 순위. 출처: GenRank.com`,
        files: [file],
      };
      if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share(shareData);
        setMessage("공유 창을 열었습니다.");
      } else {
        triggerDownload(blob, fileName);
        setMessage("이 브라우저는 이미지 공유를 지원하지 않아 PNG로 저장했습니다.");
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        setMessage("공유를 취소했습니다.");
      } else {
        setMessage("공유에 실패했습니다. ‘PNG로 저장’을 이용해 주세요.");
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleCopyLink() {
    setMessage(null);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("현재 진단 화면의 링크를 복사했습니다.");
    } catch {
      setMessage("링크를 복사하지 못했습니다. 주소창의 URL을 복사해 주세요.");
    }
  }

  const gradeColor = GRADE_COLOR[model.crackGrade];
  const scenarioText = model.scenario
    ? `${model.scenario.label} 가정 시 ${model.scenario.from}위 → ${model.scenario.to}위 (${
        model.scenario.delta > 0 ? `▲${model.scenario.delta} 상승` : model.scenario.delta < 0 ? `▼${Math.abs(model.scenario.delta)} 하락` : "변동 없음"
      })`
    : null;

  return (
    <section id="card" className={`relative mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 sm:pb-24 ${loading ? "opacity-60" : ""} transition-opacity`}>
      <SectionHeading
        kicker="04 — SHAREABLE DIAGNOSIS"
        title="평행우주 진단 카드"
        desc={
          <>
            지금 관측 중인 브랜드의 여섯 우주 순위와 나비효과 시나리오를 한 장의 카드(1080×1350 PNG)로 저장하거나 공유하세요.
            카드에는 측정 주와 데이터 출처가 함께 들어갑니다.
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* 카드 미리보기 (DOM) */}
        <div id="card-preview" className="relative mx-auto w-full min-w-0 max-w-[430px]">
          <div
            className="relative overflow-hidden rounded-[28px] border border-white/15 p-5 shadow-[0_30px_80px_-20px_rgba(80,60,220,0.55)] sm:p-6"
            style={{
              background:
                "radial-gradient(120% 70% at 10% 0%, rgba(99,102,241,0.4), transparent 60%), radial-gradient(90% 60% at 100% 20%, rgba(14,165,233,0.24), transparent 60%), radial-gradient(120% 70% at 50% 110%, rgba(192,38,211,0.24), transparent 60%), linear-gradient(180deg, #080b24, #140e33 55%, #060818)",
            }}
            aria-label="평행우주 진단 카드 미리보기"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-70"
              style={{
                backgroundImage:
                  "radial-gradient(1px 1px at 12% 18%, #fff, transparent), radial-gradient(1px 1px at 78% 8%, #fff, transparent), radial-gradient(1.5px 1.5px at 42% 32%, #fff, transparent), radial-gradient(1px 1px at 88% 44%, #fff, transparent), radial-gradient(1px 1px at 22% 64%, #fff, transparent), radial-gradient(1.5px 1.5px at 66% 76%, #fff, transparent), radial-gradient(1px 1px at 8% 88%, #fff, transparent), radial-gradient(1px 1px at 54% 94%, #fff, transparent)",
              }}
              aria-hidden="true"
            />
            <div className="relative">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-extrabold tracking-tight text-indigo-200">AI 평행우주 진단서</span>
                <span className="text-[10px] font-bold tracking-wider text-slate-400">GENRANK.COM API v2</span>
              </div>

              <div className="mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11px] font-semibold text-slate-200">
                <span className="truncate">
                  {model.categoryName} · {model.weekLabel} ({model.weekRange})
                </span>
              </div>

              <h3 className="mt-3 truncate text-[32px] font-black leading-tight tracking-tight text-white sm:text-4xl" title={model.brand}>
                {model.brand}
              </h3>

              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-slate-200">
                  공식 종합 {model.officialRank ?? "–"}위 / {model.totalEntities}
                </span>
                <span
                  className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{ color: gradeColor, backgroundColor: hexToRgba(gradeColor, 0.16), border: `1px solid ${hexToRgba(gradeColor, 0.45)}` }}
                >
                  균열 {model.crackGrade} · {model.crackScore}점 · {model.gradeLabel}
                </span>
              </div>

              <div className="mt-3.5 grid grid-cols-3 gap-2">
                {model.aiRanks.slice(0, 6).map((ai) => (
                  <div
                    key={ai.short}
                    className="rounded-xl border px-2.5 py-2"
                    style={{
                      borderColor: hexToRgba(ai.color, 0.4),
                      background: `linear-gradient(180deg, ${hexToRgba(ai.color, 0.16)}, ${hexToRgba(ai.color, 0.04)})`,
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: ai.color }} />
                      <span className="truncate text-[10.5px] font-bold text-slate-100">{ai.short}</span>
                    </div>
                    <div className="mt-1 flex items-end justify-between gap-1">
                      <span className="text-[22px] font-black leading-none tabular-nums" style={{ color: ai.color }}>
                        {ai.rank !== null ? `${ai.rank}위` : "–"}
                      </span>
                      <span className="text-[10px] font-semibold tabular-nums text-slate-300">
                        {ai.rank !== null ? `${Math.round(ai.rate * 100)}%` : "없음"}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${ai.rank !== null ? Math.max(4, Math.min(100, ai.rate * 100)) : 0}%`, backgroundColor: ai.color }}
                      />
                    </div>
                    <div className="mt-1 text-right text-[9px] tabular-nums text-slate-500">
                      {ai.mentions}/{ai.trials}회
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-3.5 text-[12.5px] font-semibold leading-relaxed text-slate-100/95">{model.diagnosis}</p>

              {model.scenario ? (
                <div className="mt-3 rounded-xl border border-pink-400/50 bg-gradient-to-r from-pink-500/20 to-indigo-500/15 px-3 py-2.5">
                  <div className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-pink-200">⚡ 나비효과 시뮬레이션 (가상 가중치)</div>
                  <div className="mt-0.5 text-[12.5px] font-extrabold leading-snug text-white">{scenarioText}</div>
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2.5 text-[11.5px] leading-relaxed text-slate-300">
                  나비효과 시뮬레이터에서 AI 가중치를 바꾸면 순위가 어떻게 뒤집히는지 확인할 수 있어요.
                </div>
              )}

              <div className="mt-3.5 border-t border-white/10 pt-2.5">
                <div className="text-[11px] font-bold text-slate-200">{model.sourceNote}</div>
                <div className="mt-0.5 text-[9.5px] text-slate-400">
                  측정 주 {model.weekLabel} · week_start {model.weekStart} · 방법론 v{model.methodologyVersion ?? "–"}
                </div>
                <div className="mt-0.5 text-[9px] leading-relaxed text-slate-500">
                  GenRank.com API v2 데이터 기반 독립 프로토타입 · 가중치 시나리오는 공식 순위가 아닌 가상 계산입니다
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 설명 + 버튼 */}
        <div className="glass min-w-0 rounded-3xl p-4 sm:p-5">
          <h3 className="text-base font-bold text-white sm:text-lg">카드 저장 · 공유</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-300">
            진단 카드는 현재 화면의 브랜드·측정 주·AI 가중치 시나리오를 그대로 담습니다. 슬라이더를 바꾼 뒤 다시 저장하면 바뀐 시나리오가 카드에 반영됩니다.
          </p>

          <ul className="mt-3 space-y-1.5 text-[12px] text-slate-300">
            {[
              "브랜드명 · 카테고리 · 측정 주(2026-51주 등)",
              "공식 종합 순위와 균열 등급(균열 지수)",
              "6개 AI 우주 각각의 순위와 언급률(mentions/trials)",
              "한 줄 진단 + 나비효과 시나리오(가중치 변경 시)",
              "출처: GenRank.com · 데이터 모드(LIVE / DEMO SNAPSHOT)",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-indigo-300" />
                <span>{t}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleDownload}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_10px_30px_-8px_rgba(139,92,246,0.65)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:cursor-wait disabled:opacity-60"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 2v8m0 0 3-3m-3 3L5 7M2.5 12.5h11" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {busy === "download" ? "만드는 중…" : "PNG로 저장"}
            </button>
            <button
              type="button"
              onClick={handleShare}
              disabled={busy !== null}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[0.07] px-4 py-2.5 text-[13px] font-bold text-white transition hover:border-white/35 hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-wait disabled:opacity-60"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M11.5 5.5 8 2 4.5 5.5M8 2v8M3 9.5v3a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {busy === "share" ? "준비 중…" : "공유하기"}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-transparent px-4 py-2.5 text-[13px] font-semibold text-slate-200 transition hover:border-white/30 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M6.5 9.5a2.5 2.5 0 0 0 3.6 0l2-2a2.5 2.5 0 0 0-3.6-3.6l-.8.8M9.5 6.5a2.5 2.5 0 0 0-3.6 0l-2 2a2.5 2.5 0 0 0 3.6 3.6l.8-.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              링크 복사
            </button>
          </div>

          <p role="status" aria-live="polite" className="mt-2.5 min-h-[18px] text-[11.5px] text-indigo-200">
            {message ?? ""}
          </p>

          <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">
            공유하기는 휴대폰·지원 브라우저에서 이미지 파일과 함께 OS 공유 시트를 엽니다. 지원하지 않으면 PNG 저장으로 대체됩니다.
            저장된 카드에는 샘플 데이터 여부({mode === "live" ? "LIVE API" : "DEMO SNAPSHOT"})가 표기됩니다.
          </p>
        </div>
      </div>
    </section>
  );
}
