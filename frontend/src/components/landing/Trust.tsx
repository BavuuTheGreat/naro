"use client";

import Link from "next/link";
import { ArrowUpRight, Eye, FileLock2, Flag, HardDrive, Lock, ScrollText, UserCheck } from "lucide-react";
import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { useI18n, type Key } from "@/lib/i18n";

// The seven commitments from PRINCIPLES.md, in the order the owner set.
const ITEMS: { icon: typeof Eye; t: Key }[] = [
  { icon: Flag, t: "commit.1.t" },
  { icon: ScrollText, t: "commit.2.t" },
  { icon: Eye, t: "commit.3.t" },
  { icon: Lock, t: "commit.4.t" },
  { icon: UserCheck, t: "commit.5.t" },
  { icon: HardDrive, t: "commit.6.t" },
  { icon: FileLock2, t: "commit.7.t" },
];

export function Trust() {
  const { t } = useI18n();
  return (
    <section id="principles" className="scroll-mt-14 border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-20 md:px-8 md:py-24">
        <Reveal><SectionLabel n="02">{t("trust.label")}</SectionLabel><h2 className="display-xl mt-6 max-w-3xl text-[36px] md:text-[56px]"><GlitchText>{t("trust.title")}</GlitchText></h2></Reveal>
        <ul className="mt-12 grid grid-cols-1 border-l border-t border-line sm:grid-cols-2 lg:grid-cols-4">
          {ITEMS.map((it, i) => (
            <Reveal key={it.t} delay={(i % 4) * 0.05} className="border-b border-r border-line">
              <li className="hover-line flex h-full items-center gap-3 px-5 py-5">
                <it.icon className="size-4 shrink-0 text-accent" strokeWidth={1.4} aria-hidden />
                <h3 className="text-[15px] font-medium tracking-[-0.01em]">{t(it.t)}</h3>
              </li>
            </Reveal>
          ))}
          <Reveal delay={0.2} className="border-b border-r border-line">
            <li className="flex h-full">
              <Link href="/principles" className="hover-line group flex w-full items-center justify-between gap-3 px-5 py-5 text-[15px] text-fg outline-offset-[-2px]">
                {t("commit.all")}
                <ArrowUpRight className="size-4 shrink-0 text-accent transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          </Reveal>
        </ul>
      </div>
    </section>
  );
}
