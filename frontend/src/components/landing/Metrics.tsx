"use client";

import { Reveal } from "@/components/common/Reveal";
import { useI18n } from "@/lib/i18n";

const METRICS = [
  { v: "11", c: "Ontology object types" },
  { v: "6", c: "Automated mismatch rules" },
  { v: "100%", c: "Actions and reads audit-logged" },
  { v: "EN / MN", c: "Bilingual interface" },
];

export function Metrics() {
  const { t } = useI18n();
  return (
    <section id="platform" className="border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-8 md:py-24">
        <p className="label-mono">{t("metrics.title")}</p>
        <dl className="mt-10 grid grid-cols-2 border-l border-t border-line md:grid-cols-4">
          {METRICS.map((m, i) => (
            <Reveal key={m.c} delay={i * 0.05} className="flex flex-col-reverse border-b border-r border-line p-6 md:p-8">
              <dd className="display tnum text-[44px] md:text-[64px]">{m.v}</dd>
              <dt className="label-mono mt-3">{m.c}</dt>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}
