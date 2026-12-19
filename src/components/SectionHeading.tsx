import type { ReactNode } from "react";

export default function SectionHeading({
  kicker,
  title,
  desc,
  right,
}: {
  kicker: string;
  title: ReactNode;
  desc?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        <span className="section-kicker">{kicker}</span>
        <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-[2.15rem] lg:leading-tight">
          {title}
        </h2>
        {desc && <p className="mt-2.5 text-sm leading-relaxed text-slate-300/85 sm:text-[15px]">{desc}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}
