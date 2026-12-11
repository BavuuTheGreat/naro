"use client";

import { motion, useReducedMotion } from "framer-motion";
import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { useI18n, type Key } from "@/lib/i18n";

const STAGES: { k: Key; items: string[] }[] = [
  { k: "how.1", items: ["Weighbridge exports", "Exchange lot feed", "AGV checkpoint logs", "Customs declarations", "Bank payments"] },
  { k: "how.2", items: ["11 linked object types", "Snapshot + lineage per run", "Row-level markings", "Bilingual labels"] },
  { k: "how.3", items: ["Mismatch rules, versioned", "Record-join confidence", "Assistant over the ontology"] },
  { k: "how.4", items: ["Flag for investigation", "Resolve, reason required", "Assign to owner", "Full audit trail"] },
];

function Connector({ delay }: { delay: number }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative hidden w-10 shrink-0 self-center md:block" aria-hidden>
      <motion.div
        className="h-px origin-left bg-accent"
        initial={reduce ? false : { scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.5, ease: "easeOut", delay }}
      />
      <span className="absolute -right-0.5 -top-[3px] size-[7px] rotate-45 border-r border-t border-accent" />
    </div>
  );
}

export function HowItWorks() {
  const { t } = useI18n();
  return (
    <section id="how" className="border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-8 md:py-28">
        <Reveal>
          <SectionLabel n="05">PIPELINE</SectionLabel>
          <h2 className="display mt-5 max-w-2xl text-[32px] md:text-[44px]"><GlitchText>{t("how.title")}</GlitchText></h2>
        </Reveal>
        <div className="mt-14 flex flex-col gap-4 md:flex-row md:gap-0">
          {STAGES.flatMap((s, i) => {
            const card = (
              <Reveal key={s.k} delay={i * 0.06} className="ticks flex-1 border border-line bg-surface p-5">
                <p className="label-mono"><span className="text-accent">{String(i + 1).padStart(2, "0")}</span> / {t(s.k)}</p>
                <ul className="mt-4 space-y-2 text-[13px] text-muted">
                  {s.items.map((it) => <li key={it} className="border-t border-line pt-2">{it}</li>)}
                </ul>
              </Reveal>
            );
            return i < STAGES.length - 1 ? [card, <Connector key={`c${i}`} delay={0.2 + i * 0.25} />] : [card];
          })}
        </div>
      </div>
    </section>
  );
}
