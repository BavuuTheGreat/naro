"use client";

import { useState, type ReactNode } from "react";
import { GlitchText } from "@/components/common/GlitchText";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, FolderSearch, Pause, PanelLeftClose, PanelLeftOpen, Play, ScrollText, Siren, Snowflake, Video, type LucideIcon } from "lucide-react";
import { Wordmark, LogoMark } from "@/components/common/Logo";
import { LangToggle } from "@/components/common/LangToggle";
import { ProductSwitcher } from "@/components/app/ProductSwitcher";
import { useSt, type SKey } from "@/data/surveillance/i18n";
import { fmtClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SurvProvider, useSurv } from "./SurvProvider";

export const SURV_NAV: { href: string; icon: LucideIcon; k: SKey }[] = [
  { href: "/app/surveillance", icon: Activity, k: "s.overview" },
  { href: "/app/surveillance/cameras", icon: Video, k: "s.cameras" },
  { href: "/app/surveillance/incidents", icon: Siren, k: "s.incidents" },
  { href: "/app/surveillance/investigation", icon: FolderSearch, k: "s.investigation" },
  { href: "/app/surveillance/rural", icon: Snowflake, k: "s.rural" },
  { href: "/app/surveillance/audit", icon: ScrollText, k: "s.audit" },
];

function Chrome({ children }: { children: ReactNode }) {
  const ts = useSt();
  const path = usePathname();
  const { s, paused, setPaused } = useSurv();
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
  const hide = collapsed === null ? "max-lg:sr-only" : collapsed ? "sr-only" : "";
  const cur = SURV_NAV.find((n) => n.href === path) ?? SURV_NAV[0];
  return (
    <div className="flex min-h-screen bg-bg">
      <aside className={cn("sticky top-0 z-30 flex h-screen shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 ease-out", collapsed === null ? "w-14 lg:w-[208px]" : collapsed ? "w-14" : "w-[208px]")}>
        <div className="flex h-12 items-center border-b border-line px-[18px]">
          <Link href="/" aria-label="Naro home" className="rounded-sm">
            <span className={cn(collapsed === null ? "lg:hidden" : collapsed ? "" : "hidden")}><LogoMark /></span>
            <span className={cn(collapsed === null ? "hidden lg:inline" : collapsed ? "hidden" : "")}><Wordmark /></span>
          </Link>
        </div>
        <ProductSwitcher current="surveillance" hide={hide} />
        <nav aria-label="Surveillance sections" className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {SURV_NAV.map(({ href, icon: Icon, k }) => (
            <Link key={href} href={href} title={ts(k)} aria-current={cur.href === href ? "page" : undefined}
              className={cn("flex h-9 items-center gap-3 border-l-2 px-2.5 text-[13px] transition-colors duration-150 hover:bg-surface-2 hover:text-fg", cur.href === href ? "border-accent bg-surface-2 text-fg" : "border-transparent text-muted")}>
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className={cn("truncate", hide)}>{ts(k)}</span>
            </Link>
          ))}
        </nav>
        <p className={cn("border-t border-line px-4 py-2.5 text-[11px] leading-snug text-dim", hide)}>{ts("s.principle")}</p>
        <button type="button" aria-label="Collapse or expand sidebar" onClick={() => setCollapsed((c) => !(c ?? window.innerWidth < 1024))}
          className="flex h-10 items-center gap-3 border-t border-line px-[22px] text-[13px] text-dim transition-colors hover:text-fg">
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-line bg-bg/90 px-3 backdrop-blur-sm md:px-5">
          <h1 className="text-[14px] font-medium tracking-[-0.01em]"><GlitchText>{ts(cur.k)}</GlitchText></h1>
          <span className="label-mono hidden items-center gap-2 md:flex">
            <i className={cn("size-1.5", paused ? "bg-warn" : "live-dot bg-ok")} aria-hidden />{paused ? ts("s.paused") : ts("s.live")}
          </span>
          <span className="label-mono ml-auto hidden xl:block normal-case tracking-normal">{ts("s.fictional")}</span>
          <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused}
            className="flex h-7 items-center gap-1.5 border border-line-strong px-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted transition-colors duration-150 hover:border-fg/40 hover:text-fg max-xl:ml-auto">
            {paused ? <Play className="size-3" aria-hidden /> : <Pause className="size-3" aria-hidden />}{paused ? ts("s.resume") : ts("s.pause")}
          </button>
          <time className="tnum hidden font-mono text-[12px] text-muted md:block" dateTime={new Date(s.clock).toISOString()}>{fmtClock(s.clock)} UB</time>
          <LangToggle />
        </header>
        <main className="p-3 md:p-4">{children}</main>
      </div>
    </div>
  );
}

export function SurvShell({ children }: { children: ReactNode }) {
  return <SurvProvider><Chrome>{children}</Chrome></SurvProvider>;
}
