import type { CSSProperties } from "react";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 고정 별밭 배경 (결정론적이라 SSR/CSR 마크업이 같다) */
export default function Starfield() {
  const rand = rng(20261220);
  const stars = Array.from({ length: 86 }, (_, i) => {
    const big = rand() < 0.14;
    const size = big ? 1.8 + rand() * 1.6 : 0.6 + rand() * 1.3;
    return {
      id: i,
      left: rand() * 100,
      top: rand() * 100,
      size,
      opacity: 0.25 + rand() * 0.65,
      dur: 2.6 + rand() * 5.4,
      delay: rand() * 6,
    };
  });

  return (
    <div className="starfield" aria-hidden="true">
      <div
        className="nebula"
        style={{ left: "-10%", top: "-6%", width: "52vw", height: "52vw", background: "radial-gradient(circle, rgba(99,102,241,0.5), transparent 65%)" }}
      />
      <div
        className="nebula"
        style={{ right: "-12%", top: "18%", width: "46vw", height: "46vw", background: "radial-gradient(circle, rgba(14,165,233,0.34), transparent 65%)", animationDelay: "-8s" }}
      />
      <div
        className="nebula"
        style={{ left: "22%", bottom: "-22%", width: "56vw", height: "56vw", background: "radial-gradient(circle, rgba(192,38,211,0.3), transparent 65%)", animationDelay: "-14s" }}
      />

      {stars.map((s) => (
        <span
          key={s.id}
          className="star"
          style={
            {
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: `${s.size}px`,
              height: `${s.size}px`,
              "--o": s.opacity,
              "--dur": `${s.dur}s`,
              "--delay": `${s.delay}s`,
              boxShadow: s.size > 1.8 ? "0 0 6px rgba(255,255,255,0.8)" : undefined,
            } as CSSProperties
          }
        />
      ))}

      <span
        className="shooting-star"
        style={{ left: "78%", top: "10%", "--dur": "12s", "--delay": "4s" } as CSSProperties}
      />
      <span
        className="shooting-star"
        style={{ left: "30%", top: "4%", "--dur": "17s", "--delay": "11s" } as CSSProperties}
      />
    </div>
  );
}
