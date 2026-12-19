import type { SurfaceInfo } from "@/lib/genrank/types";
import { hexToRgba, surfaceTheme } from "@/lib/simulator/theme";

/** 히어로 일러스트: 질문 코어 하나에서 6개 AI 우주로 갈라지는 궤도 */
export default function HeroOrbit({ models }: { models: SurfaceInfo[] }) {
  const list = models.slice(0, 6);
  const nodes = list.map((m, i) => {
    const theme = surfaceTheme(m.model_id, m.name, i);
    const inner = i % 2 === 0;
    const r = inner ? 116 : 170;
    const angle = ((-90 + i * 60) * Math.PI) / 180;
    const x = 220 + Math.cos(angle) * r;
    const y = 220 + Math.sin(angle) * r;
    const mx = (220 + x) / 2 + (y - 220) * 0.16;
    const my = (220 + y) / 2 - (x - 220) * 0.16;
    return { i, theme, x, y, mx, my, inner };
  });

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[470px]">
      <div className="absolute inset-8 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.3),transparent_65%)] blur-2xl" aria-hidden="true" />
      <svg
        viewBox="0 0 440 440"
        className="relative h-full w-full"
        role="img"
        aria-label="질문 하나에서 여섯 AI 우주로 갈라지는 평행우주 궤도 일러스트"
      >
        <defs>
          <radialGradient id="hero-core" cx="35%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#c4b5fd" />
            <stop offset="55%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#312e81" />
          </radialGradient>
        </defs>

        {[84, 122, 160, 198].map((r) => (
          <circle
            key={r}
            cx="220"
            cy="220"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.075)"
            strokeWidth="1"
            strokeDasharray={r === 160 ? "2 8" : undefined}
          />
        ))}

        {nodes.map((n) => (
          <g key={n.i}>
            <path d={`M 220 220 Q ${n.mx} ${n.my} ${n.x} ${n.y}`} fill="none" stroke={hexToRgba(n.theme.color, 0.22)} strokeWidth="3.5" />
            <path
              d={`M 220 220 Q ${n.mx} ${n.my} ${n.x} ${n.y}`}
              fill="none"
              stroke={n.theme.color}
              strokeWidth="1.6"
              className="flow-line"
              opacity="0.9"
            />
          </g>
        ))}

        {/* 질문 코어 */}
        <circle cx="220" cy="220" r="47" fill="url(#hero-core)" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
        <circle cx="220" cy="220" r="54" fill="none" stroke="rgba(165,180,252,0.3)" strokeWidth="1" strokeDasharray="3 6" />
        <text x="220" y="216" textAnchor="middle" fontSize="17" fontWeight="900" fill="#fff">
          질문
        </text>
        <text x="220" y="236" textAnchor="middle" fontSize="11" fontWeight="700" fill="#dbe2ff">
          × 6 AI
        </text>

        {/* 행성 노드 */}
        {nodes.map((n) => (
          <g key={n.theme.short} style={{ animation: `floaty ${6 + n.i * 0.6}s ease-in-out infinite`, animationDelay: `${-n.i * 0.8}s` }}>
            <circle cx={n.x} cy={n.y} r="29" fill={hexToRgba(n.theme.color, 0.1)} />
            <circle cx={n.x} cy={n.y} r="22" fill={hexToRgba(n.theme.color, 0.2)} stroke={n.theme.color} strokeWidth="1.6" />
            <circle cx={n.x - 6} cy={n.y - 7} r="4" fill={hexToRgba("#ffffff", 0.35)} />
            <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill={n.theme.color}>
              {n.theme.glyph}
            </text>
            <text
              x={n.x}
              y={n.y + 43}
              textAnchor="middle"
              fontSize="12.5"
              fontWeight="800"
              fill="#e6eaff"
              stroke="#04050d"
              strokeWidth="4"
              paintOrder="stroke"
            >
              {n.theme.short}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
