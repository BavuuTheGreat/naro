"use client";

import { Footer } from "@/components/common/Footer";
import { FeatureRow } from "@/components/common/FeatureRow";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { ImageBand } from "@/components/common/ImageBand";
import { Nav } from "@/components/landing/Nav";
import { ProductMock } from "@/components/landing/ProductMocks";
import { AuditMock, GraphMock, IncidentMapMock, RiskMock } from "@/components/landing/SurveillanceMocks";
import { PRODUCTS } from "@/data/products";
import { PRODUCT_IMAGES } from "@/lib/product-images";
import { useI18n, type Key } from "@/lib/i18n";
import { Cta, ProductHero } from "./ProductHero";

const P = PRODUCTS.find((p) => p.slug === "surveillance")!;
const FEATURES: { tag: string; t: Key; d: Key; mock: React.ReactNode }[] = [
  { tag: "CAMERAS", t: "surv.f1.t", d: "surv.f1.d", mock: <ProductMock slug="surveillance" /> },
  { tag: "INCIDENTS", t: "surv.f2.t", d: "surv.f2.d", mock: <IncidentMapMock /> },
  { tag: "RISK", t: "surv.f3.t", d: "surv.f3.d", mock: <RiskMock /> },
  { tag: "INVESTIGATION", t: "surv.f4.t", d: "surv.f4.d", mock: <GraphMock /> },
  { tag: "AUDIT", t: "surv.f5.t", d: "surv.f5.d", mock: <AuditMock /> },
];
const PRIV: [Key, Key][] = [["priv.1.t", "priv.1.d"], ["priv.2.t", "priv.2.d"], ["priv.3.t", "priv.3.d"], ["priv.4.t", "priv.4.d"]];

export function SurveillancePage() {
  const { t } = useI18n();
  return (
    <>
      <Nav />
      <main>
        <ProductHero product={P} eyebrow={t("surv.eyebrow")} title={t("surv.title")} sub={t("surv.sub")} cta={t("surv.cta")} ctaHref="/app/surveillance" />
        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] divide-y divide-line px-5 md:px-8">
            {FEATURES.map((f, i) => <FeatureRow key={f.tag} n={`0${i + 1}`} tag={f.tag} title={t(f.t)} body={t(f.d)} flip={i % 2 === 1}>{f.mock}</FeatureRow>)}
          </div>
        </section>
        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-28">
            <Reveal><SectionLabel n="06">{t("priv.label")}</SectionLabel><h2 className="display-xl mt-6 max-w-3xl text-[34px] md:text-[52px]">{t("priv.title")}</h2></Reveal>
            <ul className="mt-14 grid grid-cols-1 border-l border-t border-line sm:grid-cols-2 lg:grid-cols-4">
              {PRIV.map(([a, b], i) => (
                <Reveal key={a} delay={i * 0.06} className="border-b border-r border-line">
                  <li className="hover-line h-full p-7"><p className="font-mono text-[11px] tracking-[0.08em] text-accent">0{i + 1}</p><h3 className="mt-8 text-[19px] font-semibold tracking-[-0.02em]">{t(a)}</h3><p className="mt-3 text-[14px] leading-relaxed text-muted">{t(b)}</p></li>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>
        <ImageBand src={PRODUCT_IMAGES.surveillance[1]} label={`${P.n} / ${P.name}`} title={t(P.tag)} meta={t("status.live")} />
        <Cta title="surv.title" sub="surv.sub" label={t("surv.cta")} href="/app/surveillance" />
      </main>
      <Footer />
    </>
  );
}
