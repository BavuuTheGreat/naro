"use client";

import { Footer } from "@/components/common/Footer";
import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { Nav } from "@/components/landing/Nav";
import { useI18n } from "@/lib/i18n";
import { PRINCIPLES } from "@/lib/principles";

/** Renders PRINCIPLES.md (via src/lib/principles.ts). Language follows the site toggle. */
export function PrinciplesPage() {
  const { t, lang } = useI18n();
  const p = PRINCIPLES[lang];
  return (
    <>
      <Nav />
      <main>
        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 pb-20 pt-16 md:px-8 md:pb-28 md:pt-24">
            <Reveal>
              <SectionLabel n="00">{t("pr.label")}</SectionLabel>
              <h1 className="display-xl mt-6 max-w-4xl text-[44px] sm:text-[60px] lg:text-[72px]"><GlitchText>{p.title}</GlitchText></h1>
              <p className="mt-8 max-w-2xl text-[17px] leading-relaxed text-muted">{p.intro}</p>
            </Reveal>
          </div>
        </section>
        <section className="border-b border-line">
          <div className="mx-auto grid max-w-[1280px] grid-cols-12 gap-y-10 px-5 py-20 md:gap-x-10 md:px-8 md:py-28">
            <h2 className="label-mono col-span-12 md:col-span-3">{p.didTitle}</h2>
            <ol className="col-span-12 divide-y divide-line border-y border-line md:col-span-9">
              {p.did.map((x, i) => (
                <Reveal key={x.t} delay={i * 0.04}>
                  <li className="grid grid-cols-[2.5rem_1fr] gap-x-4 py-7 md:grid-cols-[3.5rem_1fr_1.4fr]">
                    <span className="font-mono text-[13px] tracking-[0.08em] text-accent">{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="text-[22px] font-semibold leading-snug tracking-[-0.02em]">{x.t}</h3>
                    <p className="col-start-2 mt-3 text-[15px] leading-relaxed text-muted md:col-start-3 md:mt-0">{x.d}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>
        <section id="red-lines" className="scroll-mt-14 border-b border-line">
          <div className="mx-auto grid max-w-[1280px] grid-cols-12 gap-y-10 px-5 py-20 md:gap-x-10 md:px-8 md:py-28">
            <h2 className="label-mono col-span-12 flex items-center gap-3 text-accent md:col-span-3"><i className="size-1.5 bg-accent" aria-hidden />{p.redTitle}</h2>
            <div className="col-span-12 md:col-span-9">
              <ul className="space-y-4">
                {p.red.map((r) => <li key={r} className="flex gap-4 border-l-2 border-accent pl-5 text-[18px] leading-snug tracking-[-0.01em]">{r}</li>)}
              </ul>
              <p className="mt-10 max-w-xl text-[16px] leading-relaxed text-muted">{p.outro}</p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
