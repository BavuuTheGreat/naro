"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { GlitchText } from "@/components/common/GlitchText";
import { Photo } from "@/components/common/Photo";
import { buttonVariants } from "@/components/ui/button";
import { PRODUCTS } from "@/data/products";
import { PRODUCT_IMAGES } from "@/lib/product-images";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { HeroNetwork } from "./HeroNetwork";

export function Hero() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const rise = (d: number) => (reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, ease: "easeOut" as const, delay: d } });
  return (
    <section className="relative overflow-hidden border-b border-line">
      <Photo src="/images/home-3.webp" priority className="opacity-70 [mask-image:linear-gradient(to_right,transparent_8%,black_70%)]" />
      <div className="photo-fade-b absolute inset-0 z-[3]" aria-hidden />
      <div className="grid-bg absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_70%_50%,black,transparent_72%)]" aria-hidden />
      <div className="relative z-[4] mx-auto max-w-[1280px] px-5 md:px-8">
        <div className="relative grid min-h-[560px] grid-cols-12 items-center pb-6 pt-14 md:pt-16 lg:min-h-[620px] lg:pb-12">
          <div className="relative z-10 col-span-12 lg:col-span-6">
            <motion.p {...rise(0)} className="label-mono flex items-center gap-3">
              <span className="live-dot inline-block size-1.5 bg-accent" aria-hidden /><GlitchText>{t("home.eyebrow")}</GlitchText>
            </motion.p>
            <motion.h1 {...rise(0.06)} className="display-xl mt-7 text-[46px] sm:text-[64px] lg:text-[72px]"><GlitchText>{t("home.title")}</GlitchText></motion.h1>
            <motion.p {...rise(0.12)} className="mt-7 max-w-[34rem] text-[16.5px] leading-relaxed text-muted">{t("home.sub")}</motion.p>
            <motion.div {...rise(0.18)} className="mt-10 flex flex-wrap gap-3">
              <Link href="/#products" className={buttonVariants({ size: "lg" })}>{t("home.cta1")} <ArrowRight /></Link>
              <a href="mailto:hello@naro.example" className={buttonVariants({ variant: "outline", size: "lg" })}>{t("home.cta2")}</a>
            </motion.div>
          </div>
          <div className="relative col-span-12 mt-10 lg:absolute lg:-right-[4%] lg:top-1/2 lg:mt-0 lg:w-[66%] lg:-translate-y-1/2">
            <HeroNetwork />
          </div>
        </div>
      </div>
      <div className="relative z-[4] border-t border-line bg-bg/80">
        <ul className="mx-auto grid max-w-[1280px] grid-cols-2 divide-line px-5 md:grid-cols-5 md:divide-x md:px-8">
          {PRODUCTS.map((p, i) => (
            <li key={p.slug} className={cn("border-line", i % 2 === 0 && "max-md:border-r", i > 1 && "max-md:border-t", i === 0 && "md:border-l")}>
              <Link href={p.href} className="hover-line group relative flex items-center gap-3 overflow-hidden px-4 py-4 text-[13px]">
                <Photo src={PRODUCT_IMAGES[p.slug][0]} sizes="256px" className="rp opacity-40" />
                <span className="relative z-[4] font-mono text-[11px] text-accent">{p.n}</span>
                <span className="relative z-[4] text-fg">{p.name.replace("Naro ", "")}</span>
                <i className={cn("relative z-[4] ml-auto size-1.5", p.live ? "bg-ok" : "bg-dim")} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
