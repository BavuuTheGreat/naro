"use client";

import { useEffect, useMemo, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import { Panel } from "@/components/app/Panel";
import type { Equipment, Risk, Zone } from "@/data/ovoo/adapters";
import type { Res } from "@/data/ovoo/api";
import { useI18n } from "@/lib/i18n";
import { Body } from "./Body";

// Turbopack cannot bundle the default worker; serve the copy placed in /public.
maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

const TONE = { crit: "#ef5f55", warn: "#e3c04a", none: "#ededed" } as const;

/** Highest open risk per zone. Equipment-scoped risks count for the zone the machine is in. */
export function zoneRisk(zones: Zone[], equipment: Equipment[], risks: Risk[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of risks) {
    const z = r.scopeType === "Zone" ? r.scopeId : r.scopeType === "Equipment" ? equipment.find((e) => e.equipmentId === r.scopeId)?.zoneId : null;
    if (z && zones.some((x) => x.zoneId === z)) out.set(z, Math.max(out.get(z) ?? 0, r.score));
  }
  return out;
}
const toneOf = (s: number) => (s >= 0.8 ? "crit" : s >= 0.5 ? "warn" : "none");

function geo(zones: Zone[], risk: Map<string, number>): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: zones.filter((z) => z.ring.length > 3).map((z) => ({
      type: "Feature", properties: { id: z.zoneId, tone: toneOf(risk.get(z.zoneId) ?? 0) }, geometry: { type: "Polygon", coordinates: [z.ring] },
    })),
  };
}
const bounds = (zones: Zone[]): [[number, number], [number, number]] | null => {
  const pts = zones.flatMap((z) => z.ring);
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
};

export function SiteMap({ zones, equipment, risks, className }: {
  zones: Res<Zone[]> | undefined; equipment: Equipment[]; risks: Risk[]; className?: string;
}) {
  const { t } = useI18n();
  return (
    <Panel id="map" title={t("ovd.map")} className={className} bodyClassName="relative">
      <Body res={zones}>{(zs) => <ZoneMap zones={zs} equipment={equipment} risks={risks} />}</Body>
    </Panel>
  );
}

function ZoneMap({ zones, equipment, risks }: { zones: Zone[]; equipment: Equipment[]; risks: Risk[] }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const risk = useMemo(() => zoneRisk(zones, equipment, risks), [zones, equipment, risks]);
  const latest = useRef({ zones, risk, equipment });
  useEffect(() => { latest.current = { zones, risk, equipment }; });

  const paint = () => {
    const map = mapRef.current;
    if (!map || !map.getSource("zones")) return;
    const { zones, risk, equipment } = latest.current;
    (map.getSource("zones") as GeoJSONSource).setData(geo(zones, risk));
    markers.current.forEach((m) => m.remove());
    markers.current = zones.filter((z) => z.ring.length > 3).map((z) => {
      const n = equipment.filter((e) => e.zoneId === z.zoneId).length;
      const el = document.createElement("div");
      el.className = "pointer-events-none whitespace-nowrap bg-bg/70 px-0.5 font-mono text-[9px] uppercase tracking-[0.04em] text-muted sm:px-1 sm:text-[10px] sm:tracking-[0.08em]";
      el.textContent = z.zoneId;
      if (n) { const c = document.createElement("span"); c.className = "hidden sm:inline"; c.textContent = ` · ${n}`; el.append(c); }
      const [cx, cy] = z.ring.reduce(([a, b], p) => [a + p[0] / z.ring.length, b + p[1] / z.ring.length], [0, 0]);
      return new maplibregl.Marker({ element: el }).setLngLat([cx, cy]).addTo(map);
    });
    const b = bounds(zones);
    if (b) map.fitBounds(b, { padding: { top: 40, right: 40, bottom: 110, left: 40 }, duration: 0, maxZoom: 16 });
  };

  useEffect(() => {
    if (!box.current) return;
    let map: MlMap;
    try {
      map = new maplibregl.Map({
        container: box.current,
        style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#0a0a0b" } }] },
        center: [105, 43.5], zoom: 12, attributionControl: { compact: true, customAttribution: "Zones: demo geometry" }, dragRotate: false, pitchWithRotate: false,
      });
    } catch {
      box.current.textContent = t("ovd.map.nogl");
      return;
    }
    mapRef.current = map;
    const ro = new ResizeObserver(() => { map.resize(); paint(); }); // the box settles after first layout
    ro.observe(box.current);
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => {
      map.addSource("zones", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      const color: maplibregl.ExpressionSpecification = ["match", ["get", "tone"], "crit", TONE.crit, "warn", TONE.warn, TONE.none];
      map.addLayer({ id: "zones-fill", type: "fill", source: "zones", paint: { "fill-color": color, "fill-opacity": ["match", ["get", "tone"], "none", 0.05, 0.28] } });
      map.addLayer({ id: "zones-line", type: "line", source: "zones", paint: { "line-color": color, "line-opacity": ["match", ["get", "tone"], "none", 0.4, 0.9], "line-width": 1 } });
      paint();
    });
    return () => { ro.disconnect(); markers.current.forEach((m) => m.remove()); markers.current = []; map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- map is created once; data flows through `latest` + the effect below
  }, []);

  useEffect(paint, [zones, risk, equipment]);

  return (
    <>
      <div className="absolute inset-0"><div ref={box} className="h-full w-full" role="application" aria-label={t("ovd.map.label")} /></div>
      <ul className="pointer-events-none absolute bottom-6 left-3 space-y-1 border border-line bg-bg/80 px-2.5 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
        <li className="flex items-center gap-2"><i className="size-2 border border-fg/60" />{t("ovd.legend.none")}</li>
        <li className="flex items-center gap-2"><i className="size-2 bg-warn" />{t("ovd.legend.warn")}</li>
        <li className="flex items-center gap-2"><i className="size-2 bg-crit" />{t("ovd.legend.crit")}</li>
      </ul>
    </>
  );
}
