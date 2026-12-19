import SimulatorApp from "@/components/SimulatorApp";
import Starfield from "@/components/Starfield";
import { loadSimulatorPayload, sanitizeCategoryKey } from "@/lib/genrank/service";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const rawCategory = Array.isArray(sp.c) ? sp.c[0] : sp.c;
  const rawEntity = Array.isArray(sp.e) ? sp.e[0] : sp.e;

  const payload = await loadSimulatorPayload(sanitizeCategoryKey(rawCategory));
  const entitySlug = typeof rawEntity === "string" ? rawEntity.slice(0, 160) : null;

  return (
    <>
      <Starfield />
      <SimulatorApp initialPayload={payload} initialEntitySlug={entitySlug} />
    </>
  );
}
