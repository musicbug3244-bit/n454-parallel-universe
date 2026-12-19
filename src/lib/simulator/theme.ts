/** AI 표면(우주)별 색·약칭 테마 — DOM/Canvas 공용 */

export interface SurfaceTheme {
  /** 네온 대표색 (hex) */
  color: string;
  /** 짧은 이름 (카드·차트 범례용) */
  short: string;
  /** 아이콘 대체용 글리프 */
  glyph: string;
}

const PALETTE: { color: string; glyph: string }[] = [
  { color: "#34d399", glyph: "✦" },
  { color: "#38bdf8", glyph: "✧" },
  { color: "#e879f9", glyph: "❖" },
  { color: "#fb923c", glyph: "✹" },
  { color: "#818cf8", glyph: "◆" },
  { color: "#facc15", glyph: "☀" },
  { color: "#f472b6", glyph: "✺" },
  { color: "#2dd4bf", glyph: "◈" },
];

function shortFromName(name: string): string {
  const n = name.trim();
  if (/chatgpt|gpt/i.test(n)) return "ChatGPT";
  if (/브리핑|briefing/i.test(n)) return "네이버 브리핑";
  if (/ai\s*탭|ai\s*tab/i.test(n)) return "네이버 AI탭";
  if (/claude/i.test(n)) return "Claude";
  if (/gemini/i.test(n)) return "Gemini";
  if (/개요|overview/i.test(n)) return "구글 AI 개요";
  if (/naver|네이버/i.test(n)) return n.length > 9 ? n.slice(0, 8) + "…" : n;
  if (/google|구글/i.test(n)) return n.length > 9 ? n.slice(0, 8) + "…" : n;
  return n.length > 10 ? n.slice(0, 9) + "…" : n;
}

export function surfaceTheme(modelId: string, name: string, index: number): SurfaceTheme {
  const key = `${modelId} ${name}`.toLowerCase();
  let paletteIndex = index % PALETTE.length;
  if (key.includes("claude") || key.includes("anthropic")) paletteIndex = 3;
  else if (key.includes("chatgpt") || key.includes("openai") || /\bgpt/.test(key)) paletteIndex = 0;
  else if (key.includes("naver") && (key.includes("briefing") || key.includes("브리핑"))) paletteIndex = 1;
  else if (key.includes("naver") && (key.includes("tab") || key.includes("탭"))) paletteIndex = 2;
  else if (key.includes("gemini")) paletteIndex = 4;
  else if (key.includes("google") && (key.includes("overview") || key.includes("개요"))) paletteIndex = 5;
  else if (key.includes("naver") || key.includes("네이버")) paletteIndex = 1;
  else if (key.includes("google") || key.includes("구글")) paletteIndex = 5;

  const p = PALETTE[paletteIndex];
  return { color: p.color, glyph: p.glyph, short: shortFromName(name) };
}

export function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function pct(v: number, digits = 0): string {
  return `${(v * 100).toFixed(digits)}%`;
}

export const GRADE_COLOR: Record<"S" | "A" | "B" | "C", string> = {
  S: "#f472b6",
  A: "#fb923c",
  B: "#38bdf8",
  C: "#34d399",
};
