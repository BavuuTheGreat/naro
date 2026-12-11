"use client";

import { Footer } from "@/components/common/Footer";
import { Capabilities } from "@/components/landing/Capabilities";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { ImageBand } from "@/components/common/ImageBand";
import { Metrics } from "@/components/landing/Metrics";
import { Nav } from "@/components/landing/Nav";
import { PRODUCTS } from "@/lib/products";
import { useI18n } from "@/lib/i18n";
import { Cta, ProductHero } from "./ProductHero";

const P = PRODUCTS.find((p) => p.slug === "ovoo")!;

export function OvooPage() {
  const { t } = useI18n();
  return (
    <>
      <Nav />
      <main>
        <ProductHero product={P} title={t("hero.title")} sub={t("hero.sub")} cta={t("mining.cta")} ctaHref="/app/mining" />
        <Capabilities />
        <HowItWorks />
        <ImageBand src={P.images[1]} label={`${P.n} / ${P.name.toUpperCase()}`} title={t(P.tag)} meta={t("status.live")} />
        <Metrics />
        <Cta title="cta.title" sub="cta.sub" label={t("mining.cta")} href="/app/mining" />
      </main>
      <Footer />
    </>
  );
}
