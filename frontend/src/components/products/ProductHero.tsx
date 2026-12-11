"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { GlitchText } from "@/components/common/GlitchText";
import { StatusBadge } from "@/components/landing/Products";
import { ProductMock } from "@/components/landing/ProductMocks";
import { Photo } from "@/components/common/Photo";
import { buttonVariants } from "@/components/ui/button";
import type { Product } from "@/lib/products";
import { ProductWordmark } from "@/components/common/ProductWordmark";
import { PRODUCT_IMAGES } from "@/lib/products";
import { useI18n, type Key } from "@/lib/i18n";

export function ProductHero({ product, title, sub, cta, ctaHref, ctaSecondary }: { product: Product; title: string; sub: string; cta: string; ctaHref: string; ctaSecondary?: { label: string; href: string } }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const rise = (d: number) => (reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, ease: "easeOut" as const, delay: d } });
  return (
    <section className="relative overflow-hidden border-b border-line">
      <Photo src={PRODUCT_IMAGES[product.slug][0]} priority className="opacity-80" />
      <div className="absolute inset-0 z-[3] bg-[linear-gradient(to_right,var(--bg)_6%,rgb(10_10_11/.45)_55%,rgb(10_10_11/.1))]" aria-hidden />
      <div className="photo-fade-b absolute inset-0 z-[3]" aria-hidden />
      <div className="grid-bg absolute inset-0 z-[3] opacity-20 [mask-image:radial-gradient(ellipse_at_80%_40%,black,transparent_70%)]" aria-hidden />
      <div className="relative z-[4] mx-auto grid max-w-[1280px] grid-cols-12 items-center gap-y-12 px-5 pb-20 pt-14 md:gap-x-12 md:px-8 md:pb-32 md:pt-28">
        <div className="col-span-12 lg:col-span-6">
          <motion.div {...rise(0)} className="flex flex-wrap items-center gap-3">
            <Link href="/#products" className="label-mono transition-colors hover:text-fg">{t("nav.products")}</Link>
            <span className="eyebrow-rule" aria-hidden />
            <span className="label-mono text-accent">{product.n}</span>
            <StatusBadge status={product.status} />
          </motion.div>
          <motion.div {...rise(0.03)} className="mt-7"><ProductWordmark brand={product} size="lg" meaning /></motion.div>
          <motion.h1 {...rise(0.06)} className="display-xl mt-8 text-[36px] sm:text-[48px] lg:text-[56px]"><GlitchText>{title}</GlitchText></motion.h1>
          <motion.p {...rise(0.12)} className="mt-6 max-w-[34rem] text-[16.5px] leading-relaxed text-muted">{sub}</motion.p>
          <motion.div {...rise(0.18)} className="mt-9 flex flex-wrap gap-3">
            <Link href={ctaHref} className={buttonVariants({ size: "lg" })}>{cta} <ArrowRight /></Link>
            {ctaSecondary ? <Link href={ctaSecondary.href} className={buttonVariants({ variant: "outline", size: "lg" })}>{ctaSecondary.label}</Link> : product.live && <a href="mailto:hello@naro.example" className={buttonVariants({ variant: "outline", size: "lg" })}>{t("home.cta2")}</a>}
          </motion.div>
        </div>
        <motion.div {...rise(0.2)} className="col-span-12 lg:col-span-6">
          <div className="mx-auto max-w-[520px] lg:ml-auto"><ProductMock slug={product.slug} /></div>
        </motion.div>
      </div>
    </section>
  );
}

export function Cta({ title, sub, label, href }: { title: Key; sub: Key; label: string; href: string }) {
  const { t } = useI18n();
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-28">
        <h2 className="display-xl max-w-3xl text-[36px] md:text-[56px]"><GlitchText>{t(title)}</GlitchText></h2>
        <p className="mt-5 max-w-lg text-[16px] text-muted">{t(sub)}</p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href={href} className={buttonVariants({ size: "lg" })}>{label} <ArrowRight /></Link>
          <Link href="/#products" className={buttonVariants({ variant: "outline", size: "lg" })}>{t("prod.back")}</Link>
        </div>
      </div>
    </section>
  );
}
