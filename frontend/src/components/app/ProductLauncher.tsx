"use client";

import Link from "next/link";
import { GlitchText } from "@/components/common/GlitchText";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Wordmark } from "@/components/common/Logo";
import { LangToggle } from "@/components/common/LangToggle";
import { PRODUCTS } from "./ProductSwitcher";
import { useSt, type SKey } from "@/data/surveillance/i18n";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const BLURB: Record<string, [string, string]> = {
  mining: ["Mining safety and operations: trucks, weighbridges, lots, customs, payments.", "Уурхайн аюулгүй байдал, үйл ажиллагаа: ачаа, жин, лот, гааль, төлбөр."],
  surveillance: ["Public safety under oversight: purpose before access, risk by place, case-based access, rural distress.", "Хяналтын дор нийтийн аюулгүй байдал: хандахаас өмнө зорилго, газраар эрсдэл, хэрэгт суурилсан хандалт, хөдөөгийн аврал."],
  nuur: ["Water levels and dust readings near mines.", "Уурхайн ойролцоох усны түвшин, тоосжилт."],
  traffic: ["Corridor flow and public services.", "Замын урсгал ба нийтийн үйлчилгээ."],
  emergency: ["Emergency and disaster response, dzud and blizzards.", "Яаралтай тусламж, зуд шуурганы хариу арга хэмжээ."],
  border: ["Trade and customs compliance.", "Худалдаа ба гаалийн нийцэл."],
};

export function ProductLauncher() {
  const ts = useSt();
  const reduce = useReducedMotion();
  return (
    <div className="flex min-h-screen flex-col bg-bg grid-bg">
      <header className="flex h-12 items-center justify-between border-b border-line bg-bg/90 px-4 backdrop-blur-sm md:px-6">
        <Link href="/" aria-label="Naro home"><Wordmark /></Link>
        <LangToggle />
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-12 md:px-6">
        <p className="label-mono">{ts("p.switch")}</p>
        <h1 className="display mt-3 text-[34px] md:text-[44px]"><GlitchText>{ts("p.pick")}</GlitchText></h1>
        <ul className="mt-8 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((p, i) => {
            const Icon = p.icon;
            const live = "href" in p;
            const inner = (
              <>
                <div className="flex items-center justify-between">
                  <Icon className={cn("size-5", live ? "text-accent" : "text-dim")} aria-hidden />
                  {live ? <ArrowUpRight className="size-4 text-dim transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden /> : <span className="label-mono text-[10px]">{ts("p.dev")}</span>}
                </div>
                <h2 className="mt-8 text-[17px] font-medium tracking-[-0.02em]">{ts(p.k as SKey)}{"note" in p && <span className="label-mono ml-3 text-[10px]">{ts(p.note)}</span>}</h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted"><LangText pair={BLURB[p.id]} /></p>
              </>
            );
            return (
              <motion.li key={p.id} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: "easeOut", delay: i * 0.05 }}>
                {live ? (
                  <Link href={p.href} className="ticks group block h-full border border-line bg-surface p-5 transition-colors duration-150 hover:border-line-strong hover:bg-surface-2">{inner}</Link>
                ) : (
                  <div aria-disabled="true" className="block h-full cursor-not-allowed border border-line bg-surface/50 p-5 opacity-60">{inner}</div>
                )}
              </motion.li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}

function LangText({ pair }: { pair: [string, string] }) {
  const { lang } = useI18n();
  return <>{lang === "mn" ? pair[1] : pair[0]}</>;
}
