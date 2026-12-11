"use client";

import { motion, useReducedMotion } from "framer-motion";
import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { ProductWordmark } from "@/components/common/ProductWordmark";
import { SectionLabel } from "@/components/common/SectionLabel";
import { useI18n, type Key } from "@/lib/i18n";
import { PLATFORM } from "@/lib/products";

const STAGES: { t: Key; d: Key; chips: string[] }[] = [
  { t: "plat.1.t", d: "plat.1.d", chips: ["Weighbridge", "Cameras", "Customs", "Sensors", "CSV / API"] },
  { t: "plat.2.t", d: "plat.2.d", chips: ["Truck", "Place", "Person", "Case"] },
  { t: "plat.3.t", d: "plat.3.d", chips: ["Rules", "Detection", "Forecast"] },
  { t: "plat.4.t", d: "plat.4.d", chips: ["Alert", "Case", "Action"] },
];

function Line({ delay, vertical }: { delay: number; vertical?: boolean }) {
  const reduce = useReducedMotion();
  const anim = reduce ? {} : { initial: vertical ? { scaleY: 0 } : { scaleX: 0 }, whileInView: vertical ? { scaleY: 1 } : { scaleX: 1 }, viewport: { once: true, margin: "-80px" }, transition: { duration: 0.7, ease: "easeOut" as const, delay } };
  return (
    <div className={vertical ? "relative mx-auto h-8 w-px md:hidden" : "relative hidden w-14 shrink-0 self-center md:block"} aria-hidden>
      <motion.div className={vertical ? "h-full w-px origin-top bg-accent" : "h-px origin-left bg-accent"} {...anim} />
      {!reduce && !vertical && <span className="absolute left-0 top-[-1.5px] size-[4px] bg-fg" style={{ animation: "flow-x 3.2s linear infinite", animationDelay: `${delay * 2}s` }} />}
      {!vertical && <span className="absolute -right-0.5 -top-[3px] size-[7px] rotate-45 border-r border-t border-accent" />}
    </div>
  );
}

export function Platform() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  return (
    <section id="platform" className="scroll-mt-14 border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-32">
        <Reveal className="grid grid-cols-12 gap-y-6 md:gap-x-10">
          <div className="col-span-12 md:col-span-7">
            <SectionLabel n="01">{t("plat.label")}</SectionLabel>
            <h2 className="display-xl mt-6 text-[36px] md:text-[56px]"><GlitchText>{t("plat.title")}</GlitchText></h2>
            <ProductWordmark brand={PLATFORM} size="md" meaning className="mt-6" />
          </div>
          <p className="col-span-12 max-w-md self-end text-[15.5px] leading-relaxed text-muted md:col-span-4 md:col-start-9">{t("plat.sub")}</p>
        </Reveal>

        <div className="relative mt-16">
          <div className="flex flex-col gap-0 md:flex-row">
            {STAGES.flatMap((s, i) => {
              const card = (
                <Reveal key={s.t} delay={i * 0.08} className="relative flex-1 border border-line bg-surface p-6 md:min-h-[260px]">
                  <i className="cx tl" /><i className="cx br" />
                  <p className="label-mono"><span className="text-accent">{String(i + 1).padStart(2, "0")}</span> / {t(s.t)}</p>
                  <h3 className="mt-5 text-[26px] font-semibold tracking-[-0.03em]">{t(s.t)}</h3>
                  <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{t(s.d)}</p>
                  <ul className="mt-5 flex flex-wrap gap-1.5">
                    {s.chips.map((c) => <li key={c} className="border border-line-strong px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-dim">{c}</li>)}
                  </ul>
                  {/* tick down to the audit through-line */}
                  <span className="absolute -bottom-6 left-6 hidden h-6 w-px bg-line-strong md:block" aria-hidden />
                </Reveal>
              );
              return i < STAGES.length - 1 ? [card, <Line key={`h${i}`} delay={0.3 + i * 0.3} />, <Line key={`v${i}`} delay={0.2} vertical />] : [card];
            })}
          </div>

          {/* audit + permissions through-line */}
          <div className="relative mt-6 hidden md:block" aria-hidden>
            <motion.div className="h-px origin-left bg-line-strong" initial={reduce ? false : { scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease: "easeInOut", delay: 0.4 }} />
          </div>
          <Reveal delay={0.3} className="relative mt-0 border border-t-0 border-line bg-surface-2/40 px-6 py-5 md:mt-0">
            <div className="grid grid-cols-12 items-center gap-y-3 md:gap-x-8">
              <p className="label-mono col-span-12 flex items-center gap-3 text-fg md:col-span-4"><i className="size-1.5 bg-accent" aria-hidden />{t("plat.audit.t")}</p>
              <p className="col-span-12 text-[13.5px] leading-relaxed text-muted md:col-span-6">{t("plat.audit.d")}</p>
              <p className="col-span-12 font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim md:col-span-2 md:text-right">WHO / WHAT / WHY / WHEN</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
