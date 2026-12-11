"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/common/Reveal";
import { buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function Closing() {
  const { t } = useI18n();
  return (
    <section id="cta" className="relative overflow-hidden border-b border-line">
      <div className="grid-bg absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_20%_100%,black,transparent_70%)]" aria-hidden />
      <Reveal className="relative mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-32">
        <h2 className="display-xl max-w-3xl text-[40px] md:text-[68px]">{t("cta2.title")}</h2>
        <p className="mt-6 max-w-lg text-[16px] text-muted">{t("cta2.sub")}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <a href="mailto:hello@naro.example" className={buttonVariants({ size: "lg" })}>{t("hero.cta2")} <ArrowRight /></a>
          <Link href="/#products" className={buttonVariants({ variant: "outline", size: "lg" })}>{t("home.cta1")}</Link>
        </div>
      </Reveal>
    </section>
  );
}
