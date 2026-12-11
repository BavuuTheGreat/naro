"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertsFeed } from "./AlertsFeed";
import { AssistantPanel } from "./AssistantPanel";
import { CommandPalette } from "./CommandPalette";
import { Kpis } from "./Kpis";
import { LiveMap } from "./LiveMap";
import { MismatchChart, PitOpsPanel } from "./PitOps";
import { ShipmentsTable } from "./ShipmentsTable";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { useSim } from "./use-sim";

export function AppShell() {
  const sim = useSim();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState<boolean | null>(null); // null = auto (collapsed below lg)
  const [palette, setPalette] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [active, setActive] = useState("top");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const navigate = useCallback((id: string) => {
    setActive(id);
    const el = id === "top" ? document.body : document.getElementById(id);
    el?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, []);
  const select = useCallback((id: string | null) => setSelected(id), []);
  const pick = useCallback((id: string) => { setSelected(id); navigate("map"); }, [navigate]);
  const toggle = useCallback(() => setCollapsed((c) => !(c ?? window.innerWidth < 1024)), []);
  const home = useCallback(() => router.push("/"), [router]);

  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar collapsed={collapsed} onToggle={toggle} active={active} onNavigate={setActive} />
      <div className="min-w-0 flex-1">
        <TopBar clock={sim.clock} onOpenPalette={() => setPalette(true)} />
        <main id="top" className="space-y-3 p-3 md:p-4">
          <Kpis sim={sim} />
          <div className="grid gap-3 xl:grid-cols-12">
            <LiveMap className="h-[440px] xl:col-span-8" shipments={sim.shipments} selectedId={selected} onSelect={select} />
            <AlertsFeed className="h-[440px] xl:col-span-4" alerts={sim.alerts} onSelect={pick} />
          </div>
          <div className="grid gap-3 xl:grid-cols-12">
            <ShipmentsTable className="h-[460px] xl:col-span-8" shipments={sim.shipments} selectedId={selected} onSelect={pick} />
            <AssistantPanel className="h-[460px] xl:col-span-4" shipments={sim.shipments} />
          </div>
          <div className="grid gap-3 xl:grid-cols-12">
            <PitOpsPanel className="xl:col-span-8" fleet={sim.fleet} />
            <MismatchChart className="xl:col-span-4" shipments={sim.shipments} />
          </div>
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} shipments={sim.shipments} onNavigate={navigate} onSelectShipment={pick} onToggleSidebar={toggle} goHome={home} />
    </div>
  );
}
