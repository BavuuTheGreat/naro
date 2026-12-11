import type { ReactNode } from "react";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { cn } from "@/lib/utils";

export function FeatureRow({ n, tag, title, body, flip, children }: { n: string; tag: string; title: string; body: string; flip?: boolean; children: ReactNode }) {
  return (
    <Reveal className="grid grid-cols-12 items-center gap-y-10 py-20 md:gap-x-12 md:py-28">
      <div className={cn("col-span-12 md:col-span-5", flip && "md:order-2 md:col-start-8")}>
        <SectionLabel n={n}>{tag}</SectionLabel>
        <h2 className="display mt-5 text-[32px] md:text-[42px]">{title}</h2>
        <p className="mt-5 max-w-md text-[15.5px] leading-relaxed text-muted">{body}</p>
      </div>
      <div aria-hidden className={cn("col-span-12 md:col-span-7", flip && "md:order-1 md:col-start-1")}>{children}</div>
    </Reveal>
  );
}
