"use client";

import { useEffect, useMemo, useState } from "react";
import { CornerDownLeft, Globe, Home, PanelLeft, Truck, type LucideIcon } from "lucide-react";
import type { Shipment } from "@/data/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { NAV } from "./Sidebar";

interface Item { id: string; group: "Navigate" | "Actions" | "Shipments"; label: string; hint?: string; icon: LucideIcon; run: () => void }

interface Props {
  onClose: () => void; shipments: Shipment[];
  onNavigate: (id: string) => void; onSelectShipment: (id: string) => void; onToggleSidebar: () => void; goHome: () => void;
}

/** Mounted only while open, so query and selection reset on every open. */
export function CommandPalette({ open, ...rest }: Props & { open: boolean }) {
  return open ? <PaletteDialog {...rest} /> : null;
}

function PaletteDialog({ onClose, shipments, onNavigate, onSelectShipment, onToggleSidebar, goHome }: Props) {
  const { t, lang, setLang } = useI18n();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  // Captured during first render, before the input's autofocus steals focus.
  const [prev] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => () => prev?.focus(), [prev]);

  const items = useMemo<Item[]>(() => {
    const needle = q.trim().toLowerCase();
    const base: Item[] = [
      ...NAV.map((n) => ({ id: `nav-${n.id}`, group: "Navigate" as const, label: t(n.k), hint: `#${n.id}`, icon: n.icon, run: () => onNavigate(n.id) })),
      { id: "home", group: "Navigate", label: "Landing page", hint: "/", icon: Home, run: goHome },
      { id: "sidebar", group: "Actions", label: "Toggle sidebar", icon: PanelLeft, run: onToggleSidebar },
      { id: "lang", group: "Actions", label: lang === "en" ? "Switch to Mongolian (MN)" : "Switch to English (EN)", icon: Globe, run: () => setLang(lang === "en" ? "mn" : "en") },
    ];
    const ships: Item[] = shipments
      .filter((s) => !needle || [s.id, s.truckPlate, s.carrier, s.buyer ?? "", s.lotId ?? "", s.ticketId, s.customsId].some((f) => f.toLowerCase().includes(needle)))
      .slice(0, needle ? 8 : 4)
      .map((s) => ({ id: s.id, group: "Shipments" as const, label: s.id, hint: `${s.truckPlate} · ${s.status.replace("_", " ")}`, icon: Truck, run: () => onSelectShipment(s.id) }));
    const rest = base.filter((b) => !needle || b.label.toLowerCase().includes(needle));
    return needle ? [...ships, ...rest] : [...rest, ...ships];
  }, [q, shipments, t, lang, setLang, onNavigate, onSelectShipment, onToggleSidebar, goHome]);

  const safe = Math.min(idx, items.length - 1);
  const exec = (it?: Item) => { if (!it) return; onClose(); it.run(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((safe + 1) % Math.max(items.length, 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((safe - 1 + items.length) % Math.max(items.length, 1)); }
    else if (e.key === "Enter") { e.preventDefault(); exec(items[safe]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "Tab") e.preventDefault(); // focus stays in the field; arrows move the selection
  };
  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[14vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Command palette" className="w-full max-w-xl border border-line-strong bg-surface shadow-2xl shadow-black/60" onKeyDown={onKey}>
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setIdx(0); }} placeholder="Search shipments, trucks, lots, or run a command"
          role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-activedescendant={items[safe] ? `cmdk-${items[safe].id}` : undefined} aria-label="Command search"
          className="h-12 w-full border-b border-line bg-transparent px-4 text-[14px] text-fg placeholder:text-dim focus-visible:outline-none" />
        <ul id="cmdk-list" role="listbox" className="scroll-thin max-h-[52vh] overflow-y-auto py-1">
          {items.length === 0 && <li className="px-4 py-6 text-center text-[13px] text-dim">No results</li>}
          {items.map((it, i) => {
            const header = it.group !== lastGroup;
            lastGroup = it.group;
            const Icon = it.icon;
            return (
              <li key={it.id} role="presentation">
                {header && <p className="label-mono px-4 pb-1 pt-2.5">{it.group}</p>}
                <div id={`cmdk-${it.id}`} role="option" aria-selected={i === safe} onMouseMove={() => setIdx(i)} onClick={() => exec(it)}
                  className={cn("flex cursor-pointer items-center gap-3 px-4 py-2 text-[13px]", i === safe ? "bg-surface-2 text-fg shadow-[inset_2px_0_0_var(--accent)]" : "text-muted")}>
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="tnum flex-1 truncate">{it.label}</span>
                  {it.hint && <span className="tnum font-mono text-[11px] text-dim">{it.hint}</span>}
                  {i === safe && <CornerDownLeft className="size-3.5 text-dim" aria-hidden />}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="label-mono flex gap-4 border-t border-line px-4 py-2 text-[10px]"><span>↑↓ move</span><span>↵ select</span><span>esc close</span></p>
      </div>
    </div>
  );
}
