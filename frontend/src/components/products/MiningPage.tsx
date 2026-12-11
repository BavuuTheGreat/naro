"use client";

import { Footer } from "@/components/common/Footer";
import { Capabilities } from "@/components/landing/Capabilities";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Metrics } from "@/components/landing/Metrics";
import { Nav } from "@/components/landing/Nav";
import { PRODUCTS } from "@/data/products";
import { useI18n } from "@/lib/i18n";
import { Cta, ProductHero } from "./ProductHero";

const P = PRODUCTS.find((p) => p.slug === "mining")!;

export function MiningPage() {
  const { t } = useI18n();
  return (
    <>
      <Nav />
      <main>
        <ProductHero product={P} eyebrow={t("mining.eyebrow")} title={t("hero.title")} sub={t("hero.sub")} cta={t("mining.cta")} ctaHref="/app/mining" />
        <Capabilities />
        <HowItWorks />
        <Metrics />
        <Cta title="cta.title" sub="cta.sub" label={t("mining.cta")} href="/app/mining" />
      </main>
      <Footer />
    </>
  );
}
