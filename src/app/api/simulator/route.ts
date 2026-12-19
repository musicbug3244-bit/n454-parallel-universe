import { NextResponse } from "next/server";
import { loadSimulatorPayload, sanitizeCategoryKey, toSwitchPayload } from "@/lib/genrank/service";

export const dynamic = "force-dynamic";

/**
 * GET /api/simulator?c={categoryKey}
 * 카테고리 전환 시 클라이언트가 호출. API 키는 서버에서만 사용한다.
 * 실 API 호출이 실패하더라도 DEMO SNAPSHOT으로 폴백한 200 응답을 돌려준다.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const key = sanitizeCategoryKey(searchParams.get("c"));
    const payload = await loadSimulatorPayload(key);
    return NextResponse.json(toSwitchPayload(payload), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[api/simulator] unexpected error", err);
    return NextResponse.json({ error: "카테고리 데이터를 불러오지 못했습니다." }, { status: 500 });
  }
}
