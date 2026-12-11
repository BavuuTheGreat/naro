"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Alert, Severity } from "@/data/types";
import { fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";
import { useI18n } from "@/lib/i18n";

const SEV: Record<Severity, { label: string; dot: string; text: string }> = {
  critical: { label: "CRIT", dot: "bg-crit", text: "text-crit" },
  warning: { label: "WARN", dot: "bg-warn", text: "text-warn" },
  info: { label: "INFO", dot: "bg-muted", text: "text-muted" },
};
const FILTERS: (Severity | "all")[] = ["all", "critical", "warning", "info"];

export function AlertsFeed({ alerts, onSelect, className }: { alerts: Alert[]; onSelect: (id: string) => void; className?: string }) {
  const [filter, setFilter] = useState<Severity | "all">("all");
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const shown = alerts.filter((a) => filter === "all" || a.severity === filter);
  const count = (f: Severity | "all") => (f === "all" ? alerts.length : alerts.filter((a) => a.severity === f).length);
  return (
    <Panel id="alerts" title={t("app.alerts")} className={className} bodyClassName="flex flex-col"
      aside={<span className="tnum font-mono text-[11px] text-dim">{alerts.length}</span>}>
      <div role="group" aria-label="Filter by severity" className="flex gap-1 border-b border-line p-2">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={cn("h-6 border px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors duration-150", filter === f ? "border-fg/60 bg-surface-2 text-fg" : "border-line text-dim hover:border-line-strong hover:text-fg")}>
            {f === "all" ? "All" : SEV[f].label} <span className="tnum">{count(f)}</span>
          </button>
        ))}
      </div>
      <ul className="scroll-thin min-h-0 flex-1 divide-y divide-line overflow-y-auto" aria-live="polite" aria-relevant="additions">
        <AnimatePresence initial={false}>
          {shown.map((a) => (
            <motion.li key={a.id} layout={!reduce} initial={reduce ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
              <button type="button" disabled={!a.ref} onClick={() => a.ref && onSelect(a.ref)}
                className="group flex w-full gap-2.5 px-3 py-2.5 text-left transition-colors duration-150 enabled:hover:bg-surface-2 focus-visible:outline-offset-[-2px]">
                <span className={cn("mt-1.5 size-1.5 shrink-0", SEV[a.severity].dot)} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] text-fg"><span className="sr-only">{a.severity}: </span>{a.title}</span>
                    <time className="tnum shrink-0 font-mono text-[11px] text-dim" dateTime={a.at}>{fmtTime(a.at)}</time>
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-muted">{a.detail}</span>
                </span>
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Panel>
  );
}
