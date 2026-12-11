"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GlitchText } from "@/components/common/GlitchText";
import { Photo } from "@/components/common/Photo";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { PRODUCTS, type Product } from "@/data/products";
import { PRODUCT_IMAGES } from "@/lib/product-images";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ProductMock } from "./ProductMocks";

export function StatusBadge({ live }: { live: boolean }) {
  const { t } = useI18n();
  return (
    <span className={cn("inline-flex items-center gap-1.5 border px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em]", live ? "border-ok/40 text-ok" : "border-line-strong text-dim")}>
      <i className={cn("size-1.5", live ? "live-dot bg-ok" : "bg-dim")} aria-hidden />{live ? t("status.live") : t("status.dev")}
    </span>
  );
}

function Card({ p, i, big }: { p: Product; i: number; big: boolean }) {
  const { t } = useI18n();
  return (
    <Reveal delay={(i % 3) * 0.06} className={cn(big ? "md:col-span-6" : "md:col-span-4")}>
      <Link href={p.href} className="hover-line group relative flex h-full flex-col bg-bg p-6 outline-offset-[-2px] md:p-7">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[13px] tracking-[0.08em] text-accent">{p.n}</span>
          <StatusBadge live={p.live} />
        </div>
        <div className="relative mt-6 overflow-hidden border border-line">
          <div className={cn("transition-opacity duration-200", p.live ? "opacity-95" : "opacity-80")}><ProductMock slug={p.slug} /></div>
          <Photo src={PRODUCT_IMAGES[p.slug][0]} sizes="(min-width: 768px) 40vw, 100vw" className="rp"><span className="label-mono absolute bottom-2 left-3 z-[4] text-fg/90">{p.n} / {p.name.replace("Naro ", "")}</span></Photo>
        </div>
        <h3 className="mt-7 text-[26px] font-semibold tracking-[-0.03em]">{p.name}</h3>
        <p className="label-mono mt-2 normal-case tracking-[0.04em]">{t(p.tag)}</p>
        <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-muted">{t(p.desc)}</p>
        <span className="mt-6 inline-flex items-center gap-1.5 pt-1 text-[13.5px] text-fg">{t("prod.explore")} <ArrowUpRight className="size-4 text-accent transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden /></span>
      </Link>
    </Reveal>
  );
}

export function Products() {
  const { t } = useI18n();
  return (
    <section id="products" className="scroll-mt-14 border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-32">
        <Reveal className="grid grid-cols-12 gap-y-6 md:gap-x-10">
          <div className="col-span-12 md:col-span-7">
            <SectionLabel n="02">{t("prods.label")}</SectionLabel>
            <h2 className="display-xl mt-6 text-[36px] md:text-[56px]"><GlitchText>{t("prods.title")}</GlitchText></h2>
          </div>
          <p className="col-span-12 max-w-md self-end text-[15.5px] leading-relaxed text-muted md:col-span-4 md:col-start-9">{t("prods.sub")}</p>
        </Reveal>
        <div className="relative mt-14 grid grid-cols-1 gap-px bg-line md:grid-cols-12">
          {PRODUCTS.map((p, i) => <Card key={p.slug} p={p} i={i} big={i < 2} />)}
        </div>
      </div>
    </section>
  );
}
