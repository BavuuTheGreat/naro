"use client";

import Link from "next/link";
import { ArrowUpRight, Eye, FileLock2, Flag, HardDrive, Lock, ScrollText, UserCheck } from "lucide-react";
import { GlitchText } from "@/components/common/GlitchText";
import { Reveal } from "@/components/common/Reveal";
import { SectionLabel } from "@/components/common/SectionLabel";
import { useI18n, type Key } from "@/lib/i18n";

// The seven commitments from PRINCIPLES.md, in the order the owner set.
const ITEMS: { icon: typeof Eye; t: Key; d: Key }[] = [
  { icon: Flag, t: "commit.1.t", d: "commit.1.d" },
  { icon: ScrollText, t: "commit.2.t", d: "commit.2.d" },
  { icon: Eye, t: "commit.3.t", d: "commit.3.d" },
  { icon: Lock, t: "commit.4.t", d: "commit.4.d" },
  { icon: UserCheck, t: "commit.5.t", d: "commit.5.d" },
  { icon: HardDrive, t: "commit.6.t", d: "commit.6.d" },
  { icon: FileLock2, t: "commit.7.t", d: "commit.7.d" },
];

export function Trust() {
  const { t } = useI18n();
  return (
    <section id="principles" className="scroll-mt-14 border-b border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-32">
        <Reveal><SectionLabel n="03">{t("trust.label")}</SectionLabel><h2 className="display-xl mt-6 max-w-3xl text-[36px] md:text-[56px]"><GlitchText>{t("trust.title")}</GlitchText></h2></Reveal>
        <ul className="mt-14 grid grid-cols-1 border-l border-t border-line sm:grid-cols-2 lg:grid-cols-4">
          {ITEMS.map((it, i) => (
            <Reveal key={it.t} delay={(i % 4) * 0.06} className="border-b border-r border-line">
              <li className="hover-line flex h-full flex-col p-7">
                <it.icon className="size-5 text-accent" strokeWidth={1.4} aria-hidden />
                <p className="mt-10 font-mono text-[11px] tracking-[0.08em] text-dim">0{i + 1}</p>
                <h3 className="mt-2 text-[19px] font-semibold tracking-[-0.02em]">{t(it.t)}</h3>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">{t(it.d)}</p>
              </li>
            </Reveal>
          ))}
          <Reveal delay={0.12} className="border-b border-r border-line">
            <li className="flex h-full">
              <Link href="/principles" className="hover-line group flex w-full flex-col justify-end p-7 text-[15px] text-fg outline-offset-[-2px]">
                <ArrowUpRight className="mb-auto size-5 text-accent transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                <span className="mt-10">{t("commit.all")}</span>
              </Link>
            </li>
          </Reveal>
        </ul>
      </div>
    </section>
  );
}
