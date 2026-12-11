"use client";

import type { ReactNode } from "react";
import { Footer } from "@/components/common/Footer";
import { FeatureRow } from "@/components/common/FeatureRow";
import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { Nav } from "@/components/landing/Nav";
import { PRODUCTS } from "@/lib/products";
import { useI18n, type Key } from "@/lib/i18n";
import { AccessHistoryMock, DustMock, ExplainMock, FatigueMock, RegisterMock, RiskAlertMock, SiteMapMock } from "./OvooMocks";
import { Cta, ProductHero } from "./ProductHero";

const P = PRODUCTS.find((p) => p.slug === "ovoo")!;
const STATS = [1, 2, 3, 4] as const;
const ROWS: { n: number; mock: ReactNode }[] = [
  { n: 1, mock: <SiteMapMock /> }, { n: 2, mock: <RegisterMock /> }, { n: 3, mock: <RiskAlertMock /> },
  { n: 4, mock: <ExplainMock /> }, { n: 5, mock: <DustMock /> }, { n: 6, mock: <FatigueMock /> }, { n: 7, mock: <AccessHistoryMock /> },
];
const k = (s: string) => s as Key;

function Heading({ n, label, title }: { n: string; label: Key; title: Key }) {
  const { t } = useI18n();
  return (
    <Reveal>
      <SectionLabel n={n}>{t(label)}</SectionLabel>
      <h2 className="display mt-5 max-w-3xl text-[32px] md:text-[44px]"><GlitchText>{t(title)}</GlitchText></h2>
    </Reveal>
  );
}

export function OvooPage() {
  const { t } = useI18n();
  return (
    <>
      <Nav />
      <main>
        <ProductHero product={P} title={t("ovoo.hero.title")} sub={t("ovoo.hero.sub")} cta={t("mining.cta")} ctaHref="/app/mining" />

        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-8 md:py-24">
            <Heading n="01" label="ovoo.problem.label" title="ovoo.problem.title" />
            <dl className="mt-12 grid grid-cols-1 border-l border-t border-line sm:grid-cols-2 lg:grid-cols-4">
              {STATS.map((i, j) => (
                <Reveal key={i} delay={j * 0.05} className="flex flex-col-reverse justify-end border-b border-r border-line p-6 md:p-7">
                  <dd className="mt-6 font-mono text-[10.5px] uppercase tracking-[0.08em] text-dim">{t(k(`ovoo.s${i}.src`))}</dd>
                  <dt className="mt-3 text-[14px] leading-snug text-muted">{t(k(`ovoo.s${i}.c`))}</dt>
                  <dd className="display tnum text-[44px] md:text-[56px]">{t(k(`ovoo.s${i}.v`))}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        <section id="capabilities" className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 pt-16 md:px-8 md:pt-20">
            <SectionLabel n="02">{t("ovoo.caps.label")}</SectionLabel>
            <p className="label-mono mt-4 normal-case tracking-[0.04em]">{t("ovoo.caps.note")}</p>
          </div>
          <div className="mx-auto max-w-[1280px] divide-y divide-line px-5 md:px-8">
            {ROWS.map((r, i) => (
              <FeatureRow key={r.n} n={`0${r.n}`} tag={t(k(`ovoo.f${r.n}.tag`))} title={t(k(`ovoo.f${r.n}.title`))} body={t(k(`ovoo.f${r.n}.body`))} flip={i % 2 === 1}>{r.mock}</FeatureRow>
            ))}
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-8 md:py-24">
            <Heading n="03" label="ovoo.not.label" title="ovoo.not.title" />
            <ul className="mt-12 grid grid-cols-1 border-l border-t border-line md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <Reveal key={i} delay={i * 0.04} className="border-b border-r border-line">
                  <li className="flex h-full gap-5 p-6 md:p-8"><span className="font-mono text-[13px] text-crit" aria-hidden>×</span><p className="text-[18px] font-medium leading-snug tracking-[-0.01em]">{t(k(`ovoo.not.${i}`))}</p></li>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-8 md:py-24">
            <Heading n="04" label="ovoo.who.label" title="ovoo.who.title" />
            <Reveal className="mt-12 overflow-x-auto border border-line">
              <table className="w-full min-w-[520px] text-left text-[14.5px]">
                <thead><tr className="label-mono border-b border-line"><th className="w-[34%] px-5 py-3 font-normal">{t("ovoo.who.h1")}</th><th className="px-5 py-3 font-normal">{t("ovoo.who.h2")}</th></tr></thead>
                <tbody>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} className="border-b border-line align-top last:border-0">
                      <th scope="row" className="px-5 py-4 font-medium text-fg">{t(k(`ovoo.who.${i}u`))}</th>
                      <td className="px-5 py-4 text-muted">{t(k(`ovoo.who.${i}d`))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Reveal>
          </div>
        </section>

        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-8 md:py-24">
            <Heading n="05" label="ovoo.pilot.label" title="ovoo.pilot.title" />
            <dl className="mt-12 grid grid-cols-1 border-l border-t border-line md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Reveal key={i} delay={i * 0.05} className="border-b border-r border-line p-6 md:p-8">
                  <dt className="label-mono text-accent">{t(k(`ovoo.pilot.${i}k`))}</dt>
                  <dd className="mt-6 text-[15.5px] leading-relaxed text-muted">{t(k(`ovoo.pilot.${i}v`))}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        <Cta title="ovoo.cta.title" sub="ovoo.cta.sub" label={t("mining.cta")} href="/app/mining" />
      </main>
      <Footer />
    </>
  );
}
