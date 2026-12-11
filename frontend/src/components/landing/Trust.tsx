"use client";

import { FileDown, Languages, ScrollText, ShieldCheck } from "lucide-react";
import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { useI18n, type Key } from "@/lib/i18n";

const ITEMS: { icon: typeof ShieldCheck; t: Key; d: Key }[] = [
  { icon: ShieldCheck, t: "trust.1.t", d: "trust.1.d" },
  { icon: ScrollText, t: "trust.2.t", d: "trust.2.d" },
  { icon: FileDown, t: "trust.3.t", d: "trust.3.d" },
  { icon: Languages, t: "trust.4.t", d: "trust.4.d" },
];

export function Trust() {
  const { t } = useI18n();
  return (
    <section id="principles" className="border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-32">
        <Reveal><SectionLabel n="03">{t("trust.label")}</SectionLabel><h2 className="display-xl mt-6 max-w-3xl text-[36px] md:text-[56px]"><GlitchText>{t("trust.title")}</GlitchText></h2></Reveal>
        <ul className="mt-14 grid grid-cols-1 border-l border-t border-line sm:grid-cols-2 lg:grid-cols-4">
          {ITEMS.map((it, i) => (
            <Reveal key={it.t} delay={i * 0.06} className="border-b border-r border-line">
              <li className="hover-line flex h-full flex-col p-7">
                <it.icon className="size-5 text-accent" strokeWidth={1.4} aria-hidden />
                <p className="mt-10 font-mono text-[11px] tracking-[0.08em] text-dim">0{i + 1}</p>
                <h3 className="mt-2 text-[20px] font-semibold tracking-[-0.02em]">{t(it.t)}</h3>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">{t(it.d)}</p>
              </li>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
