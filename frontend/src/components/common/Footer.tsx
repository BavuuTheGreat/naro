"use client";

import Link from "next/link";
import { GlitchText } from "@/components/common/GlitchText";
import { Wordmark } from "@/components/common/Logo";
import { PRODUCTS } from "@/lib/products";
import { useI18n } from "@/lib/i18n";

export function Footer() {
  const { t } = useI18n();
  const h = "label-mono mb-4";
  const a = "text-[13.5px] text-muted transition-colors hover:text-fg";
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-x-8 gap-y-10 px-5 py-14 md:grid-cols-12 md:px-8">
        <div className="col-span-2 md:col-span-5">
          <Wordmark />
          <p className="mt-4 max-w-xs text-[13.5px] leading-relaxed text-muted">{t("footer.small")}</p>
        </div>
        <div className="md:col-span-3 md:col-start-7">
          <p className={h}>{t("foot.products")}</p>
          <ul className="space-y-2.5">{PRODUCTS.map((p) => <li key={p.slug}><Link className={a} href={p.href}>{p.name}</Link></li>)}</ul>
        </div>
        <div className="md:col-span-3">
          <p className={h}>{t("foot.company")}</p>
          <ul className="space-y-2.5">
            <li><Link className={a} href="/#platform">{t("nav.platform")}</Link></li>
            <li><Link className={a} href="/#company">{t("nav.company")}</Link></li>
            <li><Link className={a} href="/principles">{t("nav.principles")}</Link></li>
            <li><Link className={a} href="/app">{t("nav.openApp")}</Link></li>
            <li><a className={a} href="mailto:hello@naro.example">{t("home.cta2")}</a></li>
          </ul>
        </div>
      </div>
      <div className="overflow-hidden border-t border-line" aria-hidden>
        <p className="display-xl mx-auto max-w-[1280px] select-none px-5 text-[28vw] leading-[0.8] tracking-[-0.06em] text-transparent [-webkit-text-stroke:1px_var(--line-strong)] md:px-8 md:text-[19rem]"><GlitchText>NARO</GlitchText></p>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-5 py-5 md:flex-row md:justify-between md:px-8">
          <p className="label-mono tnum">47.92N 106.92E / ULAANBAATAR</p>
          <p className="label-mono">v0.1 / {t("foot.demo")}</p>
        </div>
      </div>
    </footer>
  );
}
