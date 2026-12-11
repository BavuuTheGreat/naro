"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import type { Feature, FeatureCollection, Polygon } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import { Check, X, AlertTriangle } from "lucide-react";
import { detectMismatches } from "@/data/detect";
import { BORDERS, MINES, MONGOLIA_RING, ULAANBAATAR, pointAlong, routeFor } from "@/data/geo";
import type { Shipment } from "@/data/types";
import { fmtT, fmtUsd } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

// Turbopack cannot bundle the default worker; serve the copy placed in /public.
maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

const CORRIDOR: [[number, number], [number, number]] = [[102.2, 41.7], [107.9, 44.3]];
const COUNTRY: [[number, number], [number, number]] = [[86.5, 41], [120.5, 52.8]];

const ROUTES = MINES.flatMap((m) => BORDERS.map((b) => ({ key: `${m.id}>${b.id}`, mineId: m.id, borderId: b.id, pts: routeFor(m, b) })));
const routeOf = (s: Shipment) => ROUTES.find((r) => r.mineId === s.mineId && r.borderId === s.borderId)!.pts;

const polygon: Feature<Polygon> = { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [MONGOLIA_RING] } };
const routesGeo: FeatureCollection = {
  type: "FeatureCollection",
  features: ROUTES.map((r) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: r.pts } })),
};

function trucksGeo(ss: Shipment[], selectedId: string | null) {
  return {
    type: "FeatureCollection" as const,
    features: ss.map((s) => {
      const flagged = detectMismatches(s).length > 0;
      const tone = s.id === selectedId ? "sel" : flagged ? "flag" : s.status === "crossed" ? "done" : "ok";
      return { type: "Feature" as const, properties: { id: s.id, tone }, geometry: { type: "Point" as const, coordinates: pointAlong(routeOf(s), s.progress) } };
    }),
  };
}

function label(text: string, kind: "mine" | "border" | "city") {
  const el = document.createElement("div");
  el.className = "pointer-events-none flex items-center gap-1.5 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.08em] text-muted";
  const mark = document.createElement("i");
  mark.className = kind === "mine" ? "block size-2 bg-accent" : kind === "border" ? "block size-2 border border-fg bg-bg" : "block size-1.5 rounded-full border border-fg";
  const span = document.createElement("span");
  span.textContent = text;
  span.className = "bg-bg/70 px-1";
  el.append(mark, span);
  return el;
}

export function LiveMap({ shipments, selectedId, onSelect, className }: { shipments: Shipment[]; selectedId: string | null; onSelect: (id: string | null) => void; className?: string }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const readyRef = useRef(false);
  const latest = useRef({ shipments, selectedId });
  const onSelectRef = useRef(onSelect);
  useEffect(() => { latest.current = { shipments, selectedId }; onSelectRef.current = onSelect; });
  const [view, setView] = useState<"corridor" | "country">("corridor");

  // create once
  useEffect(() => {
    if (!box.current) return;
    let map: MlMap;
    try {
      map = new maplibregl.Map({
        container: box.current,
        // Self-contained style: no tiles, no keys. Works offline.
        style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#0a0a0b" } }] },
        bounds: CORRIDOR,
        fitBoundsOptions: { padding: 24 },
        attributionControl: { compact: true, customAttribution: "Outline: hand-simplified, approximate" },
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      box.current.textContent = "WebGL is not available in this browser.";
      return;
    }
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => {
      map.addSource("mn", { type: "geojson", data: polygon });
      map.addSource("routes", { type: "geojson", data: routesGeo });
      map.addSource("trucks", { type: "geojson", data: trucksGeo(latest.current.shipments, latest.current.selectedId) });
      map.addLayer({ id: "mn-fill", type: "fill", source: "mn", paint: { "fill-color": "#ededed", "fill-opacity": 0.035 } });
      map.addLayer({ id: "mn-line", type: "line", source: "mn", paint: { "line-color": "#ededed", "line-opacity": 0.5, "line-width": 1 } });
      map.addLayer({ id: "routes", type: "line", source: "routes", paint: { "line-color": "#ededed", "line-opacity": 0.22, "line-width": 1, "line-dasharray": [2, 3] } });
      const color: maplibregl.ExpressionSpecification = ["match", ["get", "tone"], "sel", "#d9822b", "flag", "#ef5f55", "done", "#6b6b73", "#ededed"];
      map.addLayer({ id: "trucks-glow", type: "circle", source: "trucks", paint: { "circle-radius": 11, "circle-color": color, "circle-opacity": 0.18, "circle-blur": 0.8 } });
      map.addLayer({ id: "trucks", type: "circle", source: "trucks", paint: { "circle-radius": ["match", ["get", "tone"], "sel", 5.5, 3.5], "circle-color": color, "circle-stroke-color": "#0a0a0b", "circle-stroke-width": 1 } });
      map.on("click", "trucks", (e) => { const id = e.features?.[0]?.properties?.id; if (id) onSelectRef.current(String(id)); });
      map.on("mouseenter", "trucks", () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", "trucks", () => (map.getCanvas().style.cursor = ""));
      readyRef.current = true;
    });
    MINES.forEach((m) => new maplibregl.Marker({ element: label(m.name, "mine"), anchor: "left", offset: [-4, 0] }).setLngLat([m.lng, m.lat]).addTo(map));
    BORDERS.forEach((b) => new maplibregl.Marker({ element: label(b.name, "border"), anchor: "left", offset: [-4, 0] }).setLngLat([b.lng, b.lat]).addTo(map));
    new maplibregl.Marker({ element: label(ULAANBAATAR.name, "city"), anchor: "left" }).setLngLat([ULAANBAATAR.lng, ULAANBAATAR.lat]).addTo(map);
    return () => { readyRef.current = false; map.remove(); mapRef.current = null; };
  }, []);

  // live updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    (map.getSource("trucks") as GeoJSONSource | undefined)?.setData(trucksGeo(shipments, selectedId));
  }, [shipments, selectedId]);

  // keep map correct if `load` lands after the first data push
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const sync = () => (map.getSource("trucks") as GeoJSONSource | undefined)?.setData(trucksGeo(latest.current.shipments, latest.current.selectedId));
    map.on("load", sync);
    return () => { map.off("load", sync); };
  }, []);

  useEffect(() => {
    mapRef.current?.fitBounds(view === "corridor" ? CORRIDOR : COUNTRY, { padding: 24, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 600 });
  }, [view]);

  const selected = useMemo(() => shipments.find((s) => s.id === selectedId) ?? null, [shipments, selectedId]);

  return (
    <Panel id="map" title={t("app.map")} className={className} bodyClassName="relative"
      aside={
        <div role="group" aria-label="Map extent" className="flex gap-1">
          {(["corridor", "country"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
              className={cn("h-6 border px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors duration-150", view === v ? "border-fg/60 bg-surface-2 text-fg" : "border-line text-dim hover:border-line-strong hover:text-fg")}>
              {v === "corridor" ? "Gobi corridor" : "Mongolia"}
            </button>
          ))}
        </div>
      }>
      <div className="absolute inset-0"><div ref={box} className="h-full w-full" role="application" aria-label="Live map of haul trucks between mines and border crossings" /></div>
      <ul className="pointer-events-none absolute bottom-6 left-3 space-y-1 border border-line bg-bg/80 px-2.5 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
        <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-fg" />Truck, clean</li>
        <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-crit" />Truck, mismatch</li>
        <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-accent" />Selected</li>
      </ul>
      {selected && <CustodyCard s={selected} onClose={() => onSelect(null)} />}
    </Panel>
  );
}

function CustodyCard({ s, onClose }: { s: Shipment; onClose: () => void }) {
  const m = detectMismatches(s);
  const has = (...t: string[]) => m.some((x) => t.includes(x.type));
  const atBorder = s.status === "queued" || s.status === "crossed";
  const stages: { k: string; v: string; ok: boolean | null }[] = [
    { k: "Weighbridge", v: `${s.ticketId} · ${fmtT(s.ticketTonnes)} t`, ok: true },
    { k: "Exchange lot", v: s.lotId ? `${s.lotId} · $${s.lotPriceUsdPerT}/t` : "No lot linked", ok: s.lotId !== null || !atBorder ? s.lotId !== null : false },
    { k: "AGV checkpoint", v: s.agvPassed ? "Pass recorded" : s.status === "crossed" ? "Skipped" : "Not passed", ok: s.agvPassed ? true : s.status === "crossed" ? false : null },
    { k: "Customs", v: atBorder ? `${s.customsId} · ${fmtT(s.declaredTonnes ?? 0)} t · HS ${s.hsCode}` : "Awaiting declaration", ok: atBorder ? !has("weight_drift", "wrong_goods") : null },
    { k: "Payment", v: s.paidUsd !== null ? fmtUsd(s.paidUsd) : s.paymentDue ? "Overdue" : "Not yet due", ok: s.paymentDue ? !has("payment_missing", "payment_underpaid") : null },
  ];
  return (
    <aside aria-label={`Custody of ${s.id}`} className="absolute right-3 top-12 w-[17.5rem] border border-line-strong bg-surface/95 text-[12px]">
      <div className="flex h-8 items-center justify-between border-b border-line px-3">
        <span className="label-mono text-fg">{s.id} / custody</span>
        <button type="button" onClick={onClose} aria-label="Close custody card" className="text-dim transition-colors hover:text-fg"><X className="size-3.5" /></button>
      </div>
      <ol className="divide-y divide-line">
        {stages.map((st) => (
          <li key={st.k} className="flex gap-2 px-3 py-1.5">
            <span className={cn("mt-0.5 shrink-0", st.ok === null ? "text-dim" : st.ok ? "text-ok" : "text-crit")} aria-label={st.ok === null ? "pending" : st.ok ? "ok" : "mismatch"}>
              {st.ok === null ? <span className="block size-3.5 text-center leading-[14px]">·</span> : st.ok ? <Check className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
            </span>
            <span className="min-w-0"><span className="label-mono block text-[10px]">{st.k}</span><span className="tnum block truncate font-mono text-muted">{st.v}</span></span>
          </li>
        ))}
      </ol>
    </aside>
  );
}
