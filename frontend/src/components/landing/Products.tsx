"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GlitchText } from "@/components/common/GlitchText";
import { Photo } from "@/components/common/Photo";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { ProductWordmark } from "@/components/common/ProductWordmark";
import { PRODUCTS, statusKey, type Product, type Status } from "@/lib/products";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ProductMock } from "./ProductMocks";

export function StatusBadge({ status }: { status: Status }) {
  const { t } = useI18n();
  const live = status === "live";
  return (
    <span className={cn("inline-flex items-center gap-1.5 border px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.08em]", live ? "border-ok/40 text-ok" : "border-line-strong text-dim")}>
      <i className={cn("size-1.5 shrink-0", live ? "live-dot bg-ok" : "bg-dim")} aria-hidden />{t(statusKey(status))}
    </span>
  );
}

function Card({ p, i }: { p: Product; i: number }) {
  const { t } = useI18n();
  return (
    <Reveal delay={(i % 3) * 0.06} className="md:col-span-6">
      <Link href={p.href} className="hover-line group relative flex h-full flex-col bg-bg p-6 outline-offset-[-2px] md:p-7">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[13px] tracking-[0.08em] text-accent">{p.n}</span>
          <StatusBadge status={p.status} />
        </div>
        {/* photo by default; on hover/focus/tap the in-code mock wipes in over it */}
        <div className="relative mt-6 aspect-[16/10] overflow-hidden border border-line">
          <Photo src={p.images[0]} sizes="(min-width: 768px) 40vw, 100vw" />
          <div className="rm absolute inset-0 z-[5] flex items-center overflow-hidden bg-bg"><div className="w-full"><ProductMock slug={p.slug} /></div></div>
        </div>
        <ProductWordmark brand={p} className="mt-7" />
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
          {PRODUCTS.map((p, i) => <Card key={p.slug} p={p} i={i} />)}
        </div>
      </div>
    </section>
  );
}
