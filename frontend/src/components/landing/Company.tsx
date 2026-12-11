"use client";

import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { useI18n, type Key } from "@/lib/i18n";

const STATS: { v: string; k: Key }[] = [
  { v: "1", k: "co.m1" }, { v: "5", k: "co.m2" }, { v: "2", k: "co.m3" }, { v: "100%", k: "co.m4" },
];

export function Company() {
  const { t } = useI18n();
  return (
    <section id="company" className="scroll-mt-14 border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-32">
        <Reveal className="grid grid-cols-12 gap-y-8 md:gap-x-10">
          <div className="col-span-12 md:col-span-7">
            <SectionLabel n="04">{t("co.label")}</SectionLabel>
            <h2 className="display-xl mt-6 text-[36px] md:text-[56px]"><GlitchText>{t("co.title")}</GlitchText></h2>
          </div>
          <p className="col-span-12 max-w-md self-end text-[15.5px] leading-relaxed text-muted md:col-span-4 md:col-start-9">{t("co.body")}</p>
        </Reveal>
        <dl className="mt-14 grid grid-cols-2 border-l border-t border-line md:grid-cols-4">
          {STATS.map((m, i) => (
            <Reveal key={m.k} delay={i * 0.05} className="flex flex-col-reverse border-b border-r border-line p-6 md:p-8">
              <dd className="display-xl tnum text-[48px] md:text-[72px]">{m.v}</dd>
              <dt className="label-mono mt-3">{t(m.k)}</dt>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}
