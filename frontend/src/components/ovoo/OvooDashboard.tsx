"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, AlertTriangle, Map as MapIcon, Pickaxe, Siren } from "lucide-react";
import { Sidebar } from "@/components/app/Sidebar";
import { PURPOSES, errorKey, type PurposeId, type Risk } from "@/data/ovoo/adapters";
import { decideApi, explainApi, loadApi, ovooSource, type Ctx, type Res, type Snapshot } from "@/data/ovoo/api";
import { caseChanged, ifSame, latest } from "@/data/ovoo/guards";
import { demoExplain, loadDemo } from "@/data/ovoo/demo";
import { useI18n, type Key } from "@/lib/i18n";
import { chip } from "./Body";
import { EquipmentTable } from "./EquipmentTable";
import { IncidentFeed } from "./IncidentFeed";
import { PurposeBar } from "./PurposeBar";
import { RecommendationPanel, type RecState } from "./RecommendationPanel";
import { RiskAlerts } from "./RiskAlerts";
import { SiteMap } from "./SiteMap";

const NAV = [
  { id: "top", icon: Activity, k: "ovd.nav.overview" as Key },
  { id: "map", icon: MapIcon, k: "ovd.nav.map" as Key },
  { id: "alerts", icon: AlertTriangle, k: "ovd.nav.risks" as Key },
  { id: "equipment", icon: Pickaxe, k: "ovd.nav.equipment" as Key },
  { id: "incidents", icon: Siren, k: "ovd.nav.incidents" as Key },
];

const data = <T,>(r: Res<T> | undefined): T | undefined => (r && "data" in r ? r.data : undefined);
const pick = <T,>(r: Res<T> | undefined, f: (d: T) => T): Res<T> | undefined => (r && "data" in r ? { data: f(r.data) } : r);

export function OvooDashboard() {
  const { t, lang } = useI18n();
  const source = ovooSource();
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
  const [active, setActive] = useState("top");
  const [purpose, setPurpose] = useState<PurposeId>("mine_safety");
  const [caseId, setCaseId] = useState("");
  const [siteId, setSiteId] = useState<string | null>(null);
  const sensitive = PURPOSES.find((p) => p.id === purpose)!.sensitive;
  const ctx = useMemo<Ctx>(() => ({ purpose, caseId, sensitive }), [purpose, caseId, sensitive]);
  const key = `${purpose}|${sensitive ? caseId.trim() : ""}`;

  // snapshot is tagged with the key it was loaded for: a stale answer never shows as current, and no state is set synchronously in the effect
  const [snap, setSnap] = useState<{ key: string; s: Snapshot } | null>(null);
  useEffect(() => {
    let off = false;
    (source === "api" ? loadApi : loadDemo)(ctx).then((s) => { if (!off) setSnap({ key, s }); });
    return () => { off = true; };
  }, [ctx, key, source]);
  const s = snap?.key === key ? snap.s : undefined;

  const sites = data(s?.sites);
  const site = sites?.find((x) => x.siteId === siteId) ?? sites?.[0];
  const zones = pick(s?.zones, (z) => z.filter((x) => !site || x.siteId === site.siteId));
  const zoneIds = new Set(data(zones)?.map((z) => z.zoneId));
  const equipment = pick(s?.equipment, (e) => e.filter((x) => !site || x.siteId === site.siteId));
  const incidents = pick(s?.incidents, (r) => r.filter((x) => !site || x.zoneId === null || zoneIds.has(x.zoneId)));
  const risks = s?.risks;

  // Explain -> recommendation panel
  const [rec, setRec] = useState<RecState | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [panelKey, setPanelKey] = useState(0); // new key per explain: remounts the panel (focus, empty reason)
  const guard = useRef(latest()).current;
  const closeRec = () => { guard.cancel(); setBusyId(null); setRec(null); setActiveId(null); };
  async function explain(r: Risk) {
    const token = guard.begin(); // a slower, older answer must not replace the latest one
    setBusyId(r.riskId); setActiveId(r.riskId); setPanelKey((k) => k + 1); setRec({ rec: null, error: null, decideError: null, deciding: false });
    try {
      const out = source === "api" ? await explainApi(ctx, r.riskId) : demoExplain(r, lang);
      if (guard.isCurrent(token)) setRec({ rec: out, error: null, decideError: null, deciding: false });
    } catch (e) {
      if (guard.isCurrent(token)) setRec({ rec: null, error: errorKey(e), decideError: null, deciding: false });
    } finally { if (guard.isCurrent(token)) setBusyId(null); }
  }
  async function decide(d: "APPROVED" | "REJECTED", reason: string) {
    const cur = rec?.rec;
    if (!cur) return;
    const token = guard.begin(); // closing, re-explaining or a context change invalidates this decision's result
    const id = cur.recId;
    setRec((p) => ifSame(p, id, (x) => ({ ...x, deciding: true, decideError: null })));
    try {
      if (source === "api") await decideApi(ctx, id, d, reason); // demo: local state only
      if (guard.isCurrent(token)) setRec((p) => ifSame(p, id, (x) => ({ ...x, rec: { ...x.rec!, status: d }, deciding: false })));
    } catch (e) {
      if (guard.isCurrent(token)) setRec((p) => ifSame(p, id, (x) => ({ ...x, deciding: false, decideError: errorKey(e) })));
    }
  }
  const known = new Set((data(incidents) ?? []).map((r) => r.id));

  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !(c ?? window.innerWidth < 1024))} active={active} onNavigate={setActive} nav={NAV} />
      <div className="min-w-0 flex-1">
        <PurposeBar source={source} purpose={purpose} onPurpose={(p) => { setPurpose(p); closeRec(); }} caseId={caseId} onCase={(c) => { if (caseChanged(c, caseId)) { setCaseId(c.trim()); closeRec(); } }} />
        <main id="top" className="space-y-3 p-3 md:p-4">
          {sites && sites.length > 1 && (
            <div role="group" aria-label={t("ovd.site")} className="flex flex-wrap items-center gap-1">
              <span className="label-mono mr-1">{t("ovd.site")}</span>
              {sites.map((x) => (
                <button key={x.siteId} type="button" aria-pressed={site?.siteId === x.siteId} onClick={() => setSiteId(x.siteId)} className={chip(site?.siteId === x.siteId)}>
                  {lang === "mn" ? x.nameMn : x.name}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
            <SiteMap className="h-[420px] xl:col-span-8 xl:row-start-1" zones={zones} equipment={data(equipment) ?? []} risks={data(risks) ?? []} />
            <RiskAlerts className="xl:col-span-4 xl:col-start-9 xl:row-span-2 xl:row-start-1 xl:self-start" res={risks} activeId={activeId} busyId={busyId} onExplain={explain} />
            {rec && <RecommendationPanel key={panelKey} className="xl:col-span-8 xl:row-start-2" state={rec} known={known} onClose={closeRec} onDecide={decide} />}
          </div>
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
            <EquipmentTable res={equipment} className="h-[440px] xl:col-span-5" />
            <IncidentFeed res={incidents} className="h-[440px] xl:col-span-7" />
          </div>
        </main>
      </div>
    </div>
  );
}
