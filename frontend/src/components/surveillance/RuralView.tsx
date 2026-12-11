"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource } from "maplibre-gl";
import { motion, useReducedMotion } from "framer-motion";
import { BatteryLow, Send, Snowflake, Users } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { MONGOLIA_RING } from "@/data/geo";
import { MONGOLIA_VIEW, RESCUE_BASES, kmBetween } from "@/data/surveillance/geo";
import { useSt } from "@/data/surveillance/i18n";
import { RESCUE_KM_PER_TICK, etaMin, triageScore } from "@/data/surveillance/sim";
import type { Sos } from "@/data/surveillance/types";
import { cn } from "@/lib/utils";
import { domLabel, ease, fc, maplibregl, prefersReduced, pt, useBaseMap } from "./map-kit";
import { ReasonDialog } from "./ReasonDialog";
import { useSurv } from "./SurvProvider";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const STATUS_COLOR: maplibregl.ExpressionSpecification = ["match", ["get", "status"], "incoming", "#ef5f55", "assigned", "#d9822b", "rescued", "#3fb67a", "#6b6b73"];
const mongolia: GeoJSON.FeatureCollection = fc([{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [MONGOLIA_RING] } }]);

function Snow({ on }: { on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv || !on) return;
    const ctx = cv.getContext("2d")!;
    const fit = () => { cv.width = cv.clientWidth; cv.height = cv.clientHeight; };
    fit();
    const flakes = Array.from({ length: 70 }, (_, i) => ({ x: (i * 97) % cv.width, y: (i * 53) % cv.height, r: 0.6 + (i % 5) * 0.28, v: 14 + (i % 7) * 5 }));
    let raf = 0, last = performance.now();
    const f = (now: number) => {
      raf = requestAnimationFrame(f);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.fillStyle = "rgba(237,237,237,0.22)";
      for (const p of flakes) { p.y += p.v * dt; p.x += p.v * 0.9 * dt; if (p.y > cv.height) { p.y = -4; p.x = Math.random() * cv.width; } if (p.x > cv.width) p.x = 0; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    };
    raf = requestAnimationFrame(f);
    window.addEventListener("resize", fit);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", fit); };
  }, [on]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />;
}

function RuralMap({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string | null) => void }) {
  const { s, paused, tickMs } = useSurv();
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ s, selectedId, paused, tickMs });
  const tickAt = useRef(0);
  const cbSel = useRef(onSelect);
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null);
  useEffect(() => { live.current = { s, selectedId, paused, tickMs }; cbSel.current = onSelect; });
  useEffect(() => { tickAt.current = performance.now(); }, [s.tick]);

  function push(map: maplibregl.Map, f: number) {
    const { s: st, selectedId: sel } = live.current;
    const e = ease(f);
    (map.getSource("sos") as GeoJSONSource | undefined)?.setData(fc(st.sos.map((b) => pt(b.lng, b.lat, { id: b.id, status: b.status, sel: b.id === sel ? 1 : 0, live: b.status === "incoming" || b.status === "assigned" ? 1 : 0 }))));
    (map.getSource("rescue") as GeoJSONSource | undefined)?.setData(fc(st.rescue.map((u) => pt(lerp(u.prevLng, u.lng, e), lerp(u.prevLat, u.lat, e), { id: u.id, status: u.status }))));
    (map.getSource("routes") as GeoJSONSource | undefined)?.setData(fc(st.rescue.filter((u) => u.status === "enroute").flatMap((u) => { const b = st.sos.find((x) => x.id === u.target); return b ? [{ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: [[lerp(u.prevLng, u.lng, e), lerp(u.prevLat, u.lat, e)], [b.lng, b.lat]] } }] : []; })));
  }
  const { mapRef, readyRef } = useBaseMap(box, MONGOLIA_VIEW, (map) => {
    map.addSource("mn", { type: "geojson", data: mongolia });
    map.addSource("bases", { type: "geojson", data: fc(RESCUE_BASES.map((b) => pt(b.at[0], b.at[1], { name: b.name }))) });
    for (const id of ["sos", "rescue", "routes"]) map.addSource(id, { type: "geojson", data: fc() });
    map.addLayer({ id: "mn-fill", type: "fill", source: "mn", paint: { "fill-color": "#ededed", "fill-opacity": 0.035 } });
    map.addLayer({ id: "mn-line", type: "line", source: "mn", paint: { "line-color": "#ededed", "line-opacity": 0.5, "line-width": 1 } });
    map.addLayer({ id: "routes", type: "line", source: "routes", paint: { "line-color": "#d9822b", "line-opacity": 0.8, "line-width": 1.3, "line-dasharray": [2, 2] } });
    map.addLayer({ id: "bases", type: "circle", source: "bases", paint: { "circle-radius": 3.2, "circle-color": "#0a0a0b", "circle-stroke-color": "#ededed", "circle-stroke-width": 1.2 } });
    map.addLayer({ id: "sos-pulse", type: "circle", source: "sos", filter: ["==", ["get", "live"], 1], paint: { "circle-radius": 10, "circle-color": STATUS_COLOR, "circle-opacity": 0.3 } });
    map.addLayer({ id: "sos-sel", type: "circle", source: "sos", filter: ["==", ["get", "sel"], 1], paint: { "circle-radius": 12, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#ededed", "circle-stroke-width": 1.5 } });
    map.addLayer({ id: "sos", type: "circle", source: "sos", paint: { "circle-radius": 5, "circle-color": STATUS_COLOR, "circle-stroke-color": "#0a0a0b", "circle-stroke-width": 1.5 } });
    map.addLayer({ id: "rescue", type: "circle", source: "rescue", paint: { "circle-radius": 4.2, "circle-color": "#ededed", "circle-stroke-color": "#d9822b", "circle-stroke-width": 2 } });
    RESCUE_BASES.forEach((b) => new maplibregl.Marker({ element: domLabel(b.name), anchor: "left", offset: [7, 0] }).setLngLat(b.at).addTo(map));
    for (const l of ["sos", "rescue"]) {
      map.on("mouseenter", l, () => (map.getCanvas().style.cursor = l === "sos" ? "pointer" : ""));
      map.on("mouseleave", l, () => { map.getCanvas().style.cursor = ""; setHover(null); });
      map.on("mousemove", l, (e) => { const p = e.features?.[0]?.properties; if (p) setHover({ x: e.point.x, y: e.point.y, text: `${p.id} · ${p.status}` }); });
    }
    map.on("click", "sos", (e) => { const id = e.features?.[0]?.properties?.id; if (id) cbSel.current(String(id)); });
    push(map, 1);
  }, { attribution: "Outline: hand-simplified, approximate" });

  useEffect(() => { const m = mapRef.current; if (m && readyRef.current) push(m, prefersReduced() ? 1 : 0); }, [s.tick, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (prefersReduced()) return;
    let raf = 0, last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const m = mapRef.current;
      if (!m || !readyRef.current || now - last < 40 || document.hidden) return;
      last = now;
      const p = (now % 2000) / 2000;
      m.setPaintProperty("sos-pulse", "circle-radius", 6 + p * 18);
      m.setPaintProperty("sos-pulse", "circle-opacity", (1 - p) * 0.45);
      if (!live.current.paused) { const f = (now - tickAt.current) / live.current.tickMs; if (f <= 1.05) push(m, f); }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [mapRef, readyRef]);
  useEffect(() => {
    const b = s.sos.find((x) => x.id === selectedId);
    if (b && mapRef.current && readyRef.current) mapRef.current.easeTo({ center: [b.lng, b.lat], zoom: Math.max(mapRef.current.getZoom(), 5.4), duration: prefersReduced() ? 0 : 900 });
    else if (!selectedId && mapRef.current && readyRef.current) mapRef.current.fitBounds(MONGOLIA_VIEW, { padding: 24, duration: prefersReduced() ? 0 : 700 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);
  return (
    <>
      <div className="absolute inset-0"><div ref={box} className="h-full w-full" role="application" aria-label="Map of Mongolia with SOS beacons and rescue units" /></div>
      <Snow on={!prefersReduced()} />
      {hover && <div className="pointer-events-none absolute z-10 border border-line-strong bg-surface px-2 py-1 font-mono text-[10.5px] text-fg" style={{ left: hover.x + 12, top: hover.y + 12 }}>{hover.text}</div>}
      <ul className="pointer-events-none absolute bottom-6 left-3 space-y-1 border border-line bg-bg/80 px-2.5 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
        <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-crit" />Awaiting rescue</li>
        <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-accent" />Unit assigned</li>
        <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-ok" />Rescued</li>
        <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-dim" />Signal lost</li>
        <li className="flex items-center gap-2"><i className="size-2 rounded-full border-2 border-accent bg-fg" />Rescue unit</li>
      </ul>
    </>
  );
}

export function RuralView() {
  const ts = useSt();
  const reduce = useReducedMotion();
  const { s, assignRescue } = useSurv();
  const [sel, setSel] = useState<string | null>(null);
  const [pick, setPick] = useState<{ sosId: string; unitId: string } | null>(null); // target captured on open so queue re-sorts cannot retarget it
  const queue = useMemo(() => [...s.sos].sort((a, b) => (a.status === "incoming" ? 0 : 1) - (b.status === "incoming" ? 0 : 1) || triageScore(b, s.tick) - triageScore(a, s.tick)), [s.sos, s.tick]);
  const cur = s.sos.find((b) => b.id === (sel ?? queue[0]?.id)) ?? null;
  const near = cur ? s.rescue.filter((u) => u.status === "available").map((u) => ({ u, km: kmBetween([u.lng, u.lat], [cur.lng, cur.lat]) })).sort((a, b) => a.km - b.km).slice(0, 3) : [];
  const unit = cur?.unitId ? s.rescue.find((u) => u.id === cur.unitId) : null;
  return (
    <div className="grid gap-3 xl:grid-cols-12">
      <Panel title={ts("s.beacons")} className="h-[calc(100vh-6.5rem)] min-h-[560px] xl:col-span-8" bodyClassName="relative"
        aside={<span className="tnum font-mono text-[11px] text-dim">{s.sos.filter((b) => b.status === "incoming").length} awaiting · {s.rescue.filter((u) => u.status === "enroute").length} en route</span>}>
        <RuralMap selectedId={sel} onSelect={setSel} />
      </Panel>
      <div className="flex h-[calc(100vh-6.5rem)] min-h-[560px] flex-col gap-3 xl:col-span-4">
        <Panel title={ts("s.triage")} className="min-h-0 flex-1" bodyClassName="flex min-h-0 flex-col">
          <ul className="scroll-thin min-h-0 flex-1 overflow-y-auto">
            {queue.map((b) => (
              <motion.li key={b.id} layout={!reduce} initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
                <Row b={b} tick={s.tick} selected={cur?.id === b.id} onClick={() => setSel(b.id)} />
              </motion.li>
            ))}
            <li className="label-mono border-b border-line px-3 pb-1.5 pt-3">{ts("s.rescue")}</li>
            {s.rescue.map((u) => (
              <li key={u.id} className="flex items-center gap-3 border-b border-line px-3 py-1.5 text-[12px]">
                <span className="w-8 font-mono">{u.id}</span><span className="flex-1 text-muted">{u.base}</span>
                <span className={cn("font-mono text-[10px] uppercase tracking-[0.08em]", u.status === "available" ? "text-dim" : "text-accent")}>{u.status}</span>
              </li>
            ))}
          </ul>
        </Panel>
        {cur && (
          <Panel title={`${cur.id} · ${cur.near}`} className="shrink-0" bodyClassName="space-y-3 p-3">
            <div className="grid grid-cols-4 gap-px bg-line">
              {([[<Snowflake key="t" className="size-3" />, `${cur.tempC.toFixed(1)}°`, "Temp"], [<Users key="p" className="size-3" />, cur.people, "People"], [<span key="l" className="font-mono text-[9px]">LS</span>, cur.livestock, "Livestock"], [<BatteryLow key="b" className="size-3" />, `${Math.round(cur.battery)}%`, "Battery"]] as const).map(([ic, v, k]) => (
                <div key={k} className="bg-surface p-2"><p className="flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-dim">{ic}{k}</p><p className="tnum mt-1 text-[17px] font-semibold tracking-[-0.02em]">{v}</p></div>
              ))}
            </div>
            <div className="h-1 bg-line" aria-hidden><div className={cn("h-full transition-[width] duration-700", cur.battery < 20 ? "bg-crit" : "bg-fg/60")} style={{ width: `${cur.battery}%` }} /></div>
            <p className="font-mono text-[10.5px] text-dim">GPS {cur.lat.toFixed(3)}, {cur.lng.toFixed(3)} ±{cur.accuracyM} m · {cur.cause} · triage {triageScore(cur, s.tick)}</p>
            {cur.status === "incoming" && (
              near.length === 0 ? <p className="text-[12px] text-dim">No rescue unit available.</p> : (
                <ul className="divide-y divide-line border border-line">
                  {near.map(({ u, km }) => (
                    <li key={u.id} className="flex items-center gap-3 px-2.5 py-1.5">
                      <span className="w-8 font-mono text-[12px]">{u.id}</span>
                      <span className="flex-1 text-[12px] text-muted">{u.base}<span className="tnum ml-2 font-mono text-[11px] text-dim">{Math.round(km)} km · ETA {etaMin(km, RESCUE_KM_PER_TICK)}m</span></span>
                      <button type="button" onClick={() => setPick({ sosId: cur.id, unitId: u.id })} className="flex h-6 items-center gap-1 border border-accent/60 px-2 font-mono text-[10px] uppercase tracking-[0.08em] text-accent transition-colors duration-150 hover:bg-accent hover:text-accent-ink"><Send className="size-3" aria-hidden />Assign</button>
                    </li>
                  ))}
                </ul>
              )
            )}
            {cur.status === "assigned" && unit && <p className="font-mono text-[11px] text-accent">{unit.id} en route · {Math.round(kmBetween([unit.lng, unit.lat], [cur.lng, cur.lat]))} km · ETA {etaMin(kmBetween([unit.lng, unit.lat], [cur.lng, cur.lat]), RESCUE_KM_PER_TICK)}m</p>}
            {cur.status === "rescued" && <p className="font-mono text-[11px] text-ok">Rescue unit on site. Beacon closed.</p>}
            {cur.status === "lost" && <p className="font-mono text-[11px] text-crit">Signal lost at last known position.</p>}
          </Panel>
        )}
      </div>
      <ReasonDialog open={!!pick} title={`Assign ${pick?.unitId ?? ""} → ${pick?.sosId ?? ""}`} confirm="Assign" lead="Assigning a rescue unit needs a stated reason. It is written to the audit log."
        onConfirm={(reason) => (pick ? assignRescue(pick.sosId, pick.unitId, reason) : "No beacon.")} onClose={() => setPick(null)} />
    </div>
  );
}

function Row({ b, tick, selected, onClick }: { b: Sos; tick: number; selected: boolean; onClick: () => void }) {
  const dot = { incoming: "bg-crit", assigned: "bg-accent", rescued: "bg-ok", lost: "bg-dim" }[b.status];
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={cn("relative flex w-full items-center gap-3 border-b border-line px-3 py-2 text-left transition-colors duration-150 hover:bg-surface-2", selected && "bg-surface-2", (b.status === "rescued" || b.status === "lost") && "opacity-55")}>
      <i className={cn("size-2 shrink-0 rounded-full", dot, b.status === "incoming" && "live-dot")} aria-hidden />
      <span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{b.near}</span><span className="block truncate font-mono text-[10.5px] text-dim">{b.id} · {b.people} people · {Math.round(b.battery)}% bat · {b.status}</span></span>
      <span className="text-right font-mono"><span className="tnum block text-[15px] font-semibold text-fg">{triageScore(b, tick)}</span><span className="tnum block text-[10px] text-dim">{b.tempC.toFixed(0)}°C</span></span>
    </button>
  );
}
