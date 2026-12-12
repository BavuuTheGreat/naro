"use client";

import { ArrowRight } from "lucide-react";
import { GlitchText } from "@/components/common/GlitchText";
import { Photo } from "@/components/common/Photo";
import { Reveal } from "@/components/common/Reveal";
import { buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function Closing() {
  const { t } = useI18n();
  return (
    <section id="cta" className="relative overflow-hidden border-b border-line">
      <Photo src="/images/home-2.webp" className="opacity-60" />
      <div className="absolute inset-0 z-[3] bg-[linear-gradient(to_right,var(--bg)_10%,rgb(10_10_11/.5)_60%,rgb(10_10_11/.25))]" aria-hidden />
      <div className="grid-bg absolute inset-0 z-[3] opacity-20 [mask-image:radial-gradient(ellipse_at_20%_100%,black,transparent_70%)]" aria-hidden />
      <Reveal className="relative z-[4] mx-auto max-w-[1280px] px-5 py-20 md:px-8 md:py-28">
        <h2 className="display-xl max-w-3xl text-[40px] md:text-[68px]"><GlitchText>{t("cta2.title")}</GlitchText></h2>
        <div className="mt-9 flex flex-wrap gap-3">
          <a href="mailto:hello@naro.example" className={buttonVariants({ size: "lg" })}>{t("hero.cta2")} <ArrowRight /></a>
        </div>
      </Reveal>
    </section>
  );
}
