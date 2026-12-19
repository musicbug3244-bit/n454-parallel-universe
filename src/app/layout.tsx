import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 평행우주 시뮬레이터 · GenRank.com API v2",
  description:
    "같은 질문, 여섯 개의 AI 우주. ChatGPT·네이버 AI·Claude·Gemini·구글 AI가 각자 추천하는 브랜드 순위를 나란히 보고, 가중치가 바뀌면 순위가 어떻게 뒤집히는지 시뮬레이션합니다. 데이터 출처: GenRank.com",
  applicationName: "AI 평행우주 시뮬레이터",
  keywords: ["GenRank.com", "AI 추천 순위", "평행우주", "시뮬레이터", "ChatGPT", "네이버 AI", "Claude", "Gemini"],
  openGraph: {
    title: "AI 평행우주 시뮬레이터",
    description: "같은 질문, 여섯 개의 AI 우주. 당신의 브랜드는 어느 우주에서 1위인가요? 데이터 출처: GenRank.com",
    type: "website",
    locale: "ko_KR",
  },
};

export const viewport: Viewport = {
  themeColor: "#04050d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
