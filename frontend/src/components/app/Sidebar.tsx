"use client";

import Link from "next/link";
import { Activity, AlertTriangle, Bot, Map as MapIcon, PanelLeftClose, PanelLeftOpen, Pickaxe, Table2, type LucideIcon } from "lucide-react";
import { Wordmark, LogoMark } from "@/components/common/Logo";
import { useI18n, type Key } from "@/lib/i18n";
import { ProductSwitcher } from "./ProductSwitcher";
import { cn } from "@/lib/utils";

export const NAV: { id: string; icon: LucideIcon; k: Key }[] = [
  { id: "top", icon: Activity, k: "app.overview" },
  { id: "map", icon: MapIcon, k: "app.map" },
  { id: "shipments", icon: Table2, k: "app.shipments" },
  { id: "alerts", icon: AlertTriangle, k: "app.alerts" },
  { id: "pit", icon: Pickaxe, k: "app.pit" },
  { id: "assistant", icon: Bot, k: "app.assistant" },
];

export function Sidebar({ collapsed, onToggle, active, onNavigate, nav = NAV }: { collapsed: boolean | null; onToggle: () => void; active: string; onNavigate: (id: string) => void; nav?: typeof NAV }) {
  const { t } = useI18n();
  return (
    <aside className={cn("sticky top-0 z-30 flex h-screen shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 ease-out", collapsed === null ? "w-14 lg:w-[208px]" : collapsed ? "w-14" : "w-[208px]")}>
      <div className="flex h-12 items-center border-b border-line px-[18px]">
        <Link href="/" aria-label="Naro home" className="rounded-sm"><span className={cn(collapsed === null ? "lg:hidden" : collapsed ? "" : "hidden")}><LogoMark /></span>
          <span className={cn(collapsed === null ? "hidden lg:inline" : collapsed ? "hidden" : "")}><Wordmark /></span>
        </Link>
      </div>
      <ProductSwitcher current="mining" hide={collapsed === null ? "max-lg:sr-only" : collapsed ? "sr-only" : ""} />
      <nav aria-label="App sections" className="flex-1 space-y-0.5 p-2">
        {nav.map(({ id, icon: Icon, k }) => (
          <a key={id} href={`#${id}`} aria-current={active === id ? "location" : undefined} title={t(k)}
            onClick={() => onNavigate(id)}
            className={cn("flex h-9 items-center gap-3 border-l-2 px-2.5 text-[13px] transition-colors duration-150 hover:bg-surface-2 hover:text-fg", active === id ? "border-accent bg-surface-2 text-fg" : "border-transparent text-muted")}>
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className={cn("truncate", collapsed === null ? "max-lg:sr-only" : collapsed && "sr-only")}>{t(k)}</span>
          </a>
        ))}
      </nav>
      <button type="button" onClick={onToggle} aria-label={collapsed ? t("app.expand") : t("app.collapse")} aria-expanded={collapsed === null ? undefined : !collapsed}
        className="flex h-10 items-center gap-3 border-t border-line px-[22px] text-[13px] text-dim transition-colors hover:text-fg">
        {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        <span className={cn("truncate", collapsed === null ? "max-lg:sr-only" : collapsed && "sr-only")}>{t("app.collapse")}</span>
      </button>
    </aside>
  );
}
