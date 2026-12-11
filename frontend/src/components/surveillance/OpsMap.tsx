"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { Pause, Play } from "lucide-react";
import { CAMERAS_SEED, DISTRICTS, RISK_CELLS, RIVER, ROADS, riskAt } from "@/data/surveillance/geo";
import type { SurvState } from "@/data/surveillance/types";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/app/Panel";
import { useSt } from "@/data/surveillance/i18n";
import { domLabel, ease, fc, maplibregl, pt, useBaseMap, prefersReduced } from "./map-kit";
import { ubHour, useSurv } from "./SurvProvider";
import { UB_BOUNDS } from "@/data/surveillance/geo";

const districtsGeo: GeoJSON.FeatureCollection = fc(DISTRICTS.map((d) => ({ type: "Feature", properties: { id: d.id }, geometry: { type: "Polygon", coordinates: [[...d.ring, d.ring[0]]] } })));
const roadsGeo = fc(ROADS.map((r) => ({ type: "Feature", properties: { major: r.major }, geometry: { type: "LineString", coordinates: r.pts } })));
const riverGeo = fc([{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: RIVER } }]);
const camsGeo = (s: SurvState) => fc(s.cameras.map((c) => pt(c.lng, c.lat, { online: c.online ? 1 : 0, id: c.id })));
const riskGeo = (hour: number) => fc(RISK_CELLS.map((c) => ({ type: "Feature", properties: { r: +riskAt(c, hour).toFixed(3) }, geometry: { type: "Polygon", coordinates: [c.ring] } })));

const SEV_COLOR: maplibregl.ExpressionSpecification = ["match", ["get", "sev"], 4, "#ef5f55", 3, "#d9822b", 2, "#ededed", "#8b8b94"];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Citywide mean risk per hour: drives the 24h strip under the map. */
const CITY_BARS = Array.from({ length: 24 }, (_, h) => RISK_CELLS.reduce((a, c) => a + riskAt(c, h), 0) / RISK_CELLS.length);
const CB_MAX = Math.max(...CITY_BARS), CB_MIN = Math.min(...CITY_BARS);

export function OpsMap({ selectedId, onSelect, className }: { selectedId: string | null; onSelect: (id: string | null) => void; className?: string }) {
  const ts = useSt();
  const { s, paused, tickMs } = useSurv();
  const box = useRef<HTMLDivElement>(null);
  const [layers, setLayers] = useState({ risk: true, cams: true, units: true });
  const [follow, setFollow] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [manualHour, setManualHour] = useState(21);
  const hour = follow ? ubHour(s.clock) : manualHour;
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null);

  const live = useRef({ s, selectedId, hour, layers, paused, tickMs });
  const tickAt = useRef(0);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { live.current = { s, selectedId, hour, layers, paused, tickMs }; onSelectRef.current = onSelect; });
  useEffect(() => { tickAt.current = performance.now(); }, [s.tick]);

  const { mapRef, readyRef } = useBaseMap(box, UB_BOUNDS, (map) => {
    map.addSource("districts", { type: "geojson", data: districtsGeo });
    map.addSource("roads", { type: "geojson", data: roadsGeo });
    map.addSource("river", { type: "geojson", data: riverGeo });
    map.addSource("risk", { type: "geojson", data: riskGeo(live.current.hour) });
    map.addSource("cams", { type: "geojson", data: camsGeo(live.current.s) });
    map.addSource("inc", { type: "geojson", data: fc() });
    map.addSource("units", { type: "geojson", data: fc() });
    map.addLayer({ id: "d-fill", type: "fill", source: "districts", paint: { "fill-color": "#ededed", "fill-opacity": 0.03 } });
    map.addLayer({ id: "risk", type: "fill", source: "risk", paint: { "fill-color": ["interpolate", ["linear"], ["get", "r"], 0, "#d9822b", 0.6, "#e8a24f", 1, "#f6cf8d"], "fill-opacity": ["interpolate", ["linear"], ["get", "r"], 0, 0, 0.12, 0.04, 0.5, 0.3, 1, 0.66], "fill-opacity-transition": { duration: 200 } } });
    map.addLayer({ id: "d-line", type: "line", source: "districts", paint: { "line-color": "#ededed", "line-opacity": 0.32, "line-width": 1 } });
    map.addLayer({ id: "river", type: "line", source: "river", paint: { "line-color": "#5f6d7a", "line-opacity": 0.55, "line-width": 2.2, "line-blur": 1 } });
    map.addLayer({ id: "roads-minor", type: "line", source: "roads", filter: ["==", ["get", "major"], false], paint: { "line-color": "#ededed", "line-opacity": 0.14, "line-width": 1 } });
    map.addLayer({ id: "roads-major", type: "line", source: "roads", filter: ["==", ["get", "major"], true], paint: { "line-color": "#ededed", "line-opacity": 0.3, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1, 14, 2.4] } });
    map.addLayer({ id: "cams", type: "circle", source: "cams", paint: { "circle-radius": 2.4, "circle-color": ["case", ["==", ["get", "online"], 1], "#a1a1aa", "#0a0a0b"], "circle-stroke-color": ["case", ["==", ["get", "online"], 1], "#0a0a0b", "#ef5f55"], "circle-stroke-width": 1 } });
    map.addLayer({ id: "units", type: "circle", source: "units", paint: { "circle-radius": ["match", ["get", "kind"], "patrol", 3.6, 4.4], "circle-color": ["match", ["get", "kind"], "ambulance", "#3fb67a", "fire", "#ef5f55", "#ededed"], "circle-stroke-color": ["case", ["==", ["get", "busy"], 1], "#d9822b", "#0a0a0b"], "circle-stroke-width": ["case", ["==", ["get", "busy"], 1], 2, 1] } });
    map.addLayer({ id: "inc-pulse", type: "circle", source: "inc", filter: ["==", ["get", "open"], 1], paint: { "circle-radius": 14, "circle-color": SEV_COLOR, "circle-opacity": 0.25 } });
    map.addLayer({ id: "inc-sel", type: "circle", source: "inc", filter: ["==", ["get", "sel"], 1], paint: { "circle-radius": 13, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#ededed", "circle-stroke-width": 1.5 } });
    map.addLayer({ id: "inc", type: "circle", source: "inc", paint: { "circle-radius": ["case", ["==", ["get", "open"], 1], ["interpolate", ["linear"], ["get", "sev"], 1, 4, 4, 7], 3], "circle-color": ["case", ["==", ["get", "open"], 1], SEV_COLOR, "#3a3a40"], "circle-stroke-color": "#0a0a0b", "circle-stroke-width": 1.5 } });
    for (const l of ["inc", "units", "cams"]) {
      map.on("mouseenter", l, () => (map.getCanvas().style.cursor = l === "inc" ? "pointer" : ""));
      map.on("mouseleave", l, () => { map.getCanvas().style.cursor = ""; setHover(null); });
      map.on("mousemove", l, (e) => {
        const f = e.features?.[0]; if (!f) return;
        const p = f.properties as Record<string, string | number>;
        setHover({ x: e.point.x, y: e.point.y, text: l === "inc" ? `${p.id} · ${p.label}` : l === "units" ? `${p.id} · ${p.status}` : `${p.id} · ${Number(p.online) ? "online" : "offline"}` });
      });
    }
    map.on("click", "inc", (e) => { const id = e.features?.[0]?.properties?.id; if (id) onSelectRef.current(String(id)); });
    map.on("click", (e) => { if (!map.queryRenderedFeatures(e.point, { layers: ["inc"] }).length) onSelectRef.current(null); });
    DISTRICTS.forEach((d) => new maplibregl.Marker({ element: domLabel(d.name, "text-[9px] opacity-80"), anchor: "center" }).setLngLat(d.label).addTo(map));
    push(map, 1);
  });

  // data push + animation frame
  function push(map: MlMap, frac: number) {
    const { s: st, selectedId: sel, layers: ly } = live.current;
    const e = ease(frac);
    (map.getSource("inc") as GeoJSONSource | undefined)?.setData(fc(st.incidents.map((i) => pt(i.lng, i.lat, { id: i.id, sev: i.severity, open: i.status === "resolved" ? 0 : 1, sel: i.id === sel ? 1 : 0, label: i.type }))));
    (map.getSource("units") as GeoJSONSource | undefined)?.setData(fc(st.units.map((u) => pt(lerp(u.prevLng, u.lng, e), lerp(u.prevLat, u.lat, e), { id: u.id, kind: u.kind, status: u.status, busy: u.status === "enroute" || u.status === "onscene" ? 1 : 0 }))));
    for (const [id, on] of [["risk", ly.risk], ["cams", ly.cams], ["units", ly.units]] as const) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  }
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    push(map, prefersReduced() ? 1 : 0);
    (map.getSource("cams") as GeoJSONSource | undefined)?.setData(camsGeo(s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.tick, selectedId, layers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    (map.getSource("risk") as GeoJSONSource | undefined)?.setData(riskGeo(Math.round(hour * 4) / 4));
  }, [Math.round(hour * 4)]); // eslint-disable-line react-hooks/exhaustive-deps

  // unit interpolation + pulse
  useEffect(() => {
    if (prefersReduced()) return;
    let raf = 0, last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const map = mapRef.current;
      if (!map || !readyRef.current || now - last < 40 || document.hidden) return;
      last = now;
      const L = live.current;
      const p = (now % 1800) / 1800;
      map.setPaintProperty("inc-pulse", "circle-radius", 6 + p * 20);
      map.setPaintProperty("inc-pulse", "circle-opacity", (1 - p) * 0.5);
      if (!L.paused && L.layers.units) {
        const f = (now - tickAt.current) / L.tickMs;
        if (f <= 1.05) (map.getSource("units") as GeoJSONSource | undefined)?.setData(fc(L.s.units.map((u) => pt(lerp(u.prevLng, u.lng, ease(f)), lerp(u.prevLat, u.lat, ease(f)), { id: u.id, kind: u.kind, status: u.status, busy: u.status === "enroute" || u.status === "onscene" ? 1 : 0 }))));
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [mapRef, readyRef]);

  // 24h playback of the risk layer
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setManualHour((h) => (h + 0.25) % 24), 120);
    return () => clearInterval(id);
  }, [playing]);

  // focus selected incident
  useEffect(() => {
    const map = mapRef.current;
    const inc = s.incidents.find((i) => i.id === selectedId);
    if (!map || !readyRef.current || !inc) return;
    map.easeTo({ center: [inc.lng, inc.lat], zoom: Math.max(map.getZoom(), 12.6), duration: prefersReduced() ? 0 : 700 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
  const bars = useMemo(() => CITY_BARS.map((v) => 0.18 + 0.82 * ((v - CB_MIN) / (CB_MAX - CB_MIN))), []);
  const chip = (k: keyof typeof layers, label: string) => (
    <button key={k} type="button" aria-pressed={layers[k]} onClick={() => setLayers((l) => ({ ...l, [k]: !l[k] }))}
      className={cn("h-6 border px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors duration-150", layers[k] ? "border-fg/60 bg-surface-2 text-fg" : "border-line text-dim hover:border-line-strong hover:text-fg")}>{label}</button>
  );
  return (
    <Panel id="map" title={ts("s.map")} className={className} bodyClassName="relative flex flex-col"
      aside={<div role="group" aria-label="Layers" className="flex gap-1">{chip("risk", "Risk")}{chip("cams", "Cameras")}{chip("units", "Units")}</div>}>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0"><div ref={box} className="h-full w-full" role="application" aria-label="Map of Ulaanbaatar with incidents, cameras, units and place-based risk" /></div>
        {hover && <div className="pointer-events-none absolute z-10 border border-line-strong bg-surface px-2 py-1 font-mono text-[10.5px] text-fg" style={{ left: hover.x + 12, top: hover.y + 12 }}>{hover.text}</div>}
        <ul className="pointer-events-none absolute bottom-6 left-3 space-y-1 border border-line bg-bg/80 px-2.5 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
          <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-crit" />Critical</li>
          <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-accent" />High</li>
          <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-fg" />Medium</li>
          <li className="flex items-center gap-2"><i className="size-2 rounded-full bg-dim" />Low</li>
          <li className="flex items-center gap-2"><i className="h-2 w-4 bg-gradient-to-r from-accent/10 to-accent" />Place risk</li>
        </ul>
        <span className="pointer-events-none absolute left-3 top-3 font-mono text-[10px] uppercase tracking-[0.08em] text-dim">{CAMERAS_SEED.length} cameras · {s.units.length} units</span>
      </div>
      <div className="flex items-center gap-3 border-t border-line px-3 py-2">
        <button type="button" onClick={() => { setManualHour(hour); setFollow(false); setPlaying((p) => !p); }} aria-label={playing ? "Pause 24 hour playback" : "Play 24 hour risk playback"}
          className="flex size-7 shrink-0 items-center justify-center border border-line-strong text-muted transition-colors hover:border-fg/40 hover:text-fg">
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="relative h-8 outline-2 outline-offset-2 outline-transparent focus-within:outline-accent">
            <div className="absolute inset-0 flex items-end gap-[2px]" aria-hidden>
              {bars.map((b, i) => (
                <i key={i} className={cn("flex-1 transition-colors duration-150", i === hh ? "bg-accent" : "bg-fg/15")} style={{ height: `${b * 100}%` }} />
              ))}
            </div>
            <input type="range" min={0} max={23.75} step={0.25} value={hour} aria-label="Hour of day for place risk" aria-valuetext={`${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`}
              onChange={(e) => { setFollow(false); setPlaying(false); setManualHour(+e.target.value); }}
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[9.5px] text-dim"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
        </div>
        <div className="w-[88px] shrink-0 text-right">
          <p className="tnum font-mono text-[15px] leading-none text-fg">{String(hh).padStart(2, "0")}:{String(mm).padStart(2, "0")}</p>
          <button type="button" onClick={() => { setFollow(true); setPlaying(false); }} disabled={follow}
            className={cn("mt-1 font-mono text-[10px] uppercase tracking-[0.08em]", follow ? "text-ok" : "text-accent hover:underline")}>{follow ? "Live hour" : "Back to now"}</button>
        </div>
      </div>
    </Panel>
  );
}
