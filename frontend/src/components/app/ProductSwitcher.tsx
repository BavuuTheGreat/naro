"use client";

import Link from "next/link";
import { Anchor, Droplets, Pickaxe, Siren, Route, ScanEye } from "lucide-react";
import { useSt, type SKey } from "@/data/surveillance/i18n";
import { cn } from "@/lib/utils";

const PRODUCTS = [
  { id: "mining", href: "/app/mining", icon: Pickaxe, k: "p.mining" as SKey },
  { id: "nuur", icon: Droplets, k: "p.nuur" as SKey },
  { id: "emergency", icon: Siren, k: "p.emergency" as SKey },
  { id: "traffic", icon: Route, k: "p.traffic" as SKey },
  { id: "border", icon: Anchor, k: "p.border" as SKey },
  { id: "surveillance", href: "/app/surveillance", icon: ScanEye, k: "p.surv" as SKey, note: "p.preview" as SKey },
] as const;
export { PRODUCTS };

/** Sidebar product switcher. `hide` is the same label-hiding class the sidebar uses when collapsed. */
export function ProductSwitcher({ current, hide }: { current: "mining" | "surveillance"; hide: string }) {
  const ts = useSt();
  return (
    <div className="border-b border-line p-2" role="group" aria-label={ts("p.switch")}>
      <p className={cn("label-mono px-2.5 pb-1.5 pt-1 text-[10px]", hide)}>{ts("p.switch")}</p>
      <ul className="space-y-0.5">
        {PRODUCTS.map((p) => {
          const Icon = p.icon;
          const on = p.id === current;
          const body = (
            <>
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className={cn("min-w-0 truncate", hide)}>{ts(p.k)}{(!("href" in p) || "note" in p) && <span className="block font-mono text-[9px] uppercase leading-none tracking-[0.08em] text-dim">{ts("note" in p ? p.note : "p.dev")}</span>}</span>
            </>
          );
          const base = "flex min-h-8 items-center gap-3 border-l-2 px-2.5 py-1 text-[13px] transition-colors duration-150";
          return (
            <li key={p.id}>
              {"href" in p ? (
                <Link href={p.href} title={ts(p.k)} aria-current={on ? "page" : undefined}
                  className={cn(base, "hover:bg-surface-2 hover:text-fg", on ? "border-accent bg-surface-2 text-fg" : "border-transparent text-muted")}>{body}</Link>
              ) : (
                <span aria-disabled="true" title={`${ts(p.k)}: ${ts("p.dev")}`} className={cn(base, "cursor-not-allowed border-transparent text-dim/70")}>{body}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
