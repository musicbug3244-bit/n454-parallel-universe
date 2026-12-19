/** 공유용 "평행우주 진단 카드" Canvas 렌더러 (1080 × 1350, PNG) */
import type { DiagnosisCardModel } from "@/lib/simulator/card";
import { hexToRgba } from "@/lib/simulator/theme";

const W = 1080;
const H = 1350;
const FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Liberation Sans", "DejaVu Sans", "Noto Sans CJK KR", "Noto Sans KR", Arial, sans-serif';

function rnd(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  // 공백 단위 우선 줄바꿈: 한 단어(어절)가 들어가면 단어째로 넘기고, 한 어절이 너무 길 때만 글자 단위로 끊는다.
  const lines: string[] = [];
  const words = text.split(/\s+/).filter(Boolean);
  let line = "";
  const pushCharWrapped = (word: string) => {
    let chunk = "";
    for (const ch of word) {
      if (ctx.measureText(chunk + ch).width > maxWidth && chunk.length > 0) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    return chunk;
  };
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else if (line) {
      lines.push(line);
      line = ctx.measureText(word).width <= maxWidth ? word : pushCharWrapped(word);
    } else {
      line = pushCharWrapped(word);
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fitFontSize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, start: number, min: number, weight: number) {
  let size = start;
  while (size > min) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  }
  return size;
}

export function drawDiagnosisCard(canvas: HTMLCanvasElement, model: DiagnosisCardModel): void {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  /* 배경 */
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#080b24");
  bg.addColorStop(0.5, "#140e33");
  bg.addColorStop(1, "#060818");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const nebula = (cx: number, cy: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  nebula(160, 120, 560, "rgba(99,102,241,0.42)");
  nebula(960, 260, 460, "rgba(14,165,233,0.26)");
  nebula(520, 1240, 620, "rgba(192,38,211,0.24)");

  /* 별 */
  const rand = rnd(20261213);
  for (let i = 0; i < 130; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 0.7 + rand() * 1.8;
    ctx.fillStyle = `rgba(255,255,255,${(0.2 + rand() * 0.65).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /* 프레임 */
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  roundRect(ctx, 28, 28, W - 56, H - 56, 44);
  ctx.stroke();

  const PAD = 84;

  /* 헤더 */
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#a5b4fc";
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText("AI 평행우주 진단서", PAD, 118);

  ctx.textAlign = "right";
  ctx.fillStyle = "#8b95bd";
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText("GENRANK.COM API v2", W - PAD, 116);

  /* 카테고리 · 측정 주 */
  ctx.textAlign = "left";
  const catLine = `${model.categoryName} · ${model.weekLabel} (${model.weekRange})`;
  ctx.font = `700 26px ${FONT}`;
  const catW = Math.min(912, ctx.measureText(catLine).width + 44);
  roundRect(ctx, PAD, 150, catW, 52, 26);
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#c7cff2";
  ctx.fillText(catLine, PAD + 22, 186);

  /* 브랜드명 */
  ctx.fillStyle = "#ffffff";
  const titleSize = fitFontSize(ctx, model.brand, 912, 104, 54, 900);
  ctx.font = `900 ${titleSize}px ${FONT}`;
  ctx.fillText(model.brand, PAD, 352);

  /* 순위 · 균열 배지 */
  let bx = PAD;
  const badgeY = 388;
  const drawBadge = (text: string, color: string, bgAlpha: number) => {
    ctx.font = `700 25px ${FONT}`;
    const tw = ctx.measureText(text).width;
    const bw = tw + 40;
    roundRect(ctx, bx, badgeY, bw, 50, 25);
    ctx.fillStyle = hexToRgba(color, bgAlpha);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(color, 0.5);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, bx + 20, badgeY + 33);
    bx += bw + 14;
  };
  drawBadge(`공식 종합 ${model.officialRank ?? "–"}위 / ${model.totalEntities}`, "#dbe2ff", 0.1);
  const gradeColor = model.crackGrade === "S" ? "#f472b6" : model.crackGrade === "A" ? "#fb923c" : model.crackGrade === "B" ? "#38bdf8" : "#34d399";
  drawBadge(`균열 ${model.crackGrade} · ${model.crackScore}점 · ${model.gradeLabel}`, gradeColor, 0.16);

  /* 6개 AI 우주 타일 (3 × 2) */
  const tileW = 288;
  const tileH = 150;
  const gap = 20;
  const gridTop = 474;
  model.aiRanks.slice(0, 6).forEach((ai, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = PAD + col * (tileW + gap);
    const y = gridTop + row * (tileH + gap);

    const grad = ctx.createLinearGradient(x, y, x, y + tileH);
    grad.addColorStop(0, hexToRgba(ai.color, 0.18));
    grad.addColorStop(1, hexToRgba(ai.color, 0.05));
    roundRect(ctx, x, y, tileW, tileH, 22);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(ai.color, 0.42);
    ctx.lineWidth = 2;
    ctx.stroke();

    // 표면 색 점 + 이름
    ctx.fillStyle = ai.color;
    ctx.beginPath();
    ctx.arc(x + 26, y + 32, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#eef1ff";
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(ai.short, x + 40, y + 39);

    // 순위
    ctx.fillStyle = ai.color;
    ctx.font = `900 54px ${FONT}`;
    ctx.fillText(ai.rank !== null ? `${ai.rank}위` : "–", x + 22, y + 104);

    // 언급률
    ctx.fillStyle = "#b7c0e4";
    ctx.font = `600 20px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(ai.rank !== null ? `${Math.round(ai.rate * 100)}%` : "언급 없음", x + tileW - 22, y + 92);
    ctx.fillStyle = "#7c86ad";
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText(`${ai.mentions}/${ai.trials}회`, x + tileW - 22, y + 114);

    // 막대
    ctx.textAlign = "left";
    const barX = x + 22;
    const barY = y + 124;
    const barW = tileW - 44;
    roundRect(ctx, barX, barY, barW, 8, 4);
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.fill();
    if (ai.rank !== null) {
      roundRect(ctx, barX, barY, Math.max(8, barW * Math.min(1, ai.rate)), 8, 4);
      ctx.fillStyle = ai.color;
      ctx.fill();
    }
  });

  /* 진단 문장 */
  ctx.textAlign = "left";
  ctx.fillStyle = "#e3e8ff";
  ctx.font = `700 29px ${FONT}`;
  const lines = wrapText(ctx, model.diagnosis, 912).slice(0, 2);
  lines.forEach((ln, i) => {
    ctx.fillText(ln, PAD, 858 + i * 42);
  });

  /* 나비효과 스트립 */
  const stripY = 956;
  const stripH = 92;
  roundRect(ctx, PAD, stripY, 912, stripH, 24);
  if (model.scenario) {
    const sc = model.scenario;
    const g = ctx.createLinearGradient(PAD, 0, PAD + 912, 0);
    g.addColorStop(0, "rgba(244,114,182,0.22)");
    g.addColorStop(1, "rgba(99,102,241,0.16)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(244,114,182,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#fbcfe8";
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText("⚡ 나비효과 시뮬레이션 (가상 가중치)", PAD + 26, stripY + 34);

    const deltaTxt = sc.delta > 0 ? `▲${sc.delta} 상승` : sc.delta < 0 ? `▼${Math.abs(sc.delta)} 하락` : "순위 변동 없음";
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 27px ${FONT}`;
    const scLine = `${sc.label} 가정 시  ${sc.from}위 → ${sc.to}위  (${deltaTxt})`;
    const fit = fitFontSize(ctx, scLine, 860, 27, 17, 800);
    ctx.font = `800 ${fit}px ${FONT}`;
    ctx.fillText(scLine, PAD + 26, stripY + 72);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#cbd5f5";
    ctx.font = `600 23px ${FONT}`;
    ctx.fillText("나비효과 시뮬레이터에서 AI 가중치를 바꾸면 순위가 어떻게 뒤집히는지 확인할 수 있어요.", PAD + 26, stripY + 55);
  }

  /* 푸터 */
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(PAD, 1112, 912, 1.5);

  ctx.fillStyle = "#c3cbf0";
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(model.sourceNote, PAD, 1162);

  ctx.fillStyle = "#7e88ae";
  ctx.font = `500 20px ${FONT}`;
  ctx.fillText(`측정 주 ${model.weekLabel} · week_start ${model.weekStart} · 방법론 v${model.methodologyVersion ?? "–"}`, PAD, 1198);

  ctx.fillStyle = "#626c92";
  ctx.font = `500 18px ${FONT}`;
  ctx.fillText("GenRank.com API v2 데이터 기반 독립 프로토타입 · 가중치 시나리오는 공식 순위가 아닌 가상 계산입니다", PAD, 1232);

  /* 하단 워드마크 */
  ctx.textAlign = "right";
  ctx.fillStyle = "#9aa4cf";
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText("AI 평행우주 시뮬레이터", W - PAD, 1272);
}

export async function renderDiagnosisCardBlob(model: DiagnosisCardModel): Promise<Blob> {
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      /* ignore */
    }
  }
  const canvas = document.createElement("canvas");
  drawDiagnosisCard(canvas, model);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("canvas toBlob failed"));
    }, "image/png");
  });
}
