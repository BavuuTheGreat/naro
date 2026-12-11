"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MlMap } from "maplibre-gl";
import type { LngLat } from "@/data/surveillance/types";

// Turbopack cannot bundle the default worker; serve the vendored copy from /public (same as LiveMap).
maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

export { maplibregl };
export const prefersReduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function createMap(container: HTMLDivElement, bounds: [LngLat, LngLat], opts: { maxBounds?: [LngLat, LngLat]; attribution?: string }): MlMap | null {
  try {
    return new maplibregl.Map({
      container,
      // Self-contained dark style: no tiles, no keys, works offline.
      style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#0a0a0b" } }] },
      bounds, fitBoundsOptions: { padding: 24 }, maxBounds: opts.maxBounds,
      attributionControl: { compact: true, customAttribution: opts.attribution ?? "Outlines: hand-drawn, approximate" },
      dragRotate: false, pitchWithRotate: false, touchPitch: false,
    });
  } catch {
    container.textContent = "WebGL is not available in this browser.";
    return null;
  }
}

export function useBaseMap(box: RefObject<HTMLDivElement | null>, bounds: [LngLat, LngLat], onLoad: (map: MlMap) => void, opts: { maxBounds?: [LngLat, LngLat]; attribution?: string } = {}) {
  const mapRef = useRef<MlMap | null>(null);
  const readyRef = useRef(false);
  const cb = useRef(onLoad);
  useEffect(() => { cb.current = onLoad; });
  useEffect(() => {
    const el = box.current;
    const map = el && createMap(el, bounds, opts);
    if (!map) return;
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => { readyRef.current = true; cb.current(map); });
    return () => { readyRef.current = false; map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { mapRef, readyRef };
}

export function domLabel(text: string, cls = "") {
  const el = document.createElement("div");
  el.className = `pointer-events-none whitespace-nowrap font-mono text-[9.5px] uppercase tracking-[0.1em] text-dim ${cls}`;
  el.textContent = text;
  return el;
}

export const fc = (features: GeoJSON.Feature[] = []): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });
export const pt = (lng: number, lat: number, properties: Record<string, unknown> = {}): GeoJSON.Feature => ({ type: "Feature", properties, geometry: { type: "Point", coordinates: [lng, lat] } });

export const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
