"use client";

import { Footer } from "@/components/common/Footer";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { ImageBand } from "@/components/common/ImageBand";
import { Nav } from "@/components/landing/Nav";
import type { Product } from "@/data/products";
import { PRODUCT_IMAGES } from "@/lib/product-images";
import { useI18n } from "@/lib/i18n";
import { Cta, ProductHero } from "./ProductHero";

/** One template for every in-development product: hero, three capabilities, contact CTA. */
export function DevPage({ product }: { product: Product }) {
  const { t } = useI18n();
  return (
    <>
      <Nav />
      <main>
        <ProductHero product={product} eyebrow={t(product.tag)} title={product.name} sub={t(product.desc)} cta={t("home.cta2")} ctaHref="mailto:hello@naro.example" />
        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-28">
            <Reveal><SectionLabel n="01">{t("prod.caps")}</SectionLabel></Reveal>
            <ol className="mt-10 grid grid-cols-1 border-l border-t border-line md:grid-cols-3">
              {product.bullets!.map((b, i) => (
                <Reveal key={b} delay={i * 0.06} className="border-b border-r border-line">
                  <li className="hover-line h-full p-7 md:p-8"><p className="font-mono text-[13px] text-accent">0{i + 1}</p><p className="mt-12 text-[20px] font-semibold leading-snug tracking-[-0.02em]">{t(b)}</p></li>
                </Reveal>
              ))}
            </ol>
            <p className="label-mono mt-8 max-w-xl normal-case tracking-[0.04em]">{t("prod.devNote")}</p>
          </div>
        </section>
        <ImageBand src={PRODUCT_IMAGES[product.slug][1]} label={`${product.n} / ${product.name}`} title={t(product.tag)} meta={t("status.dev")} />
        <Cta title="cta2.title" sub="cta2.sub" label={t("home.cta2")} href="mailto:hello@naro.example" />
      </main>
      <Footer />
    </>
  );
}
