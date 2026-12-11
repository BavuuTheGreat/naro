"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useSurv } from "./SurvProvider";
import { createScene, hashStr, sceneKindFor, W, H, type Counts, type SceneKind } from "./scene";

const stampOf = (ms: number) => { const d = new Date(ms + 8 * 3600_000); return d.toISOString().slice(0, 19).replace("T", " "); };

/** One synthetic live feed. Pauses when offscreen, hidden, frozen (sim paused) or reduced-motion (single still frame). */
export function CameraFeed({ camId, name, kind, scale = 1, frozen, onCounts, className, showLabel = true, rec = true, fps = 24 }: { camId: string; name?: string; kind?: SceneKind; scale?: number; frozen?: boolean; onCounts?: (c: Counts) => void; className?: string; showLabel?: boolean; rec?: boolean; fps?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { s, reduced } = useSurv();
  const clock0 = useRef(s.clock);
  const frozenRef = useRef(!!frozen);
  const cb = useRef(onCounts);
  useEffect(() => { frozenRef.current = !!frozen; cb.current = onCounts; });
  const k = kind ?? sceneKindFor(camId);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    cv.width = Math.round(W * scale); cv.height = Math.round(H * scale);
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const scene = createScene(k, hashStr(camId), scale);
    const t0 = performance.now();
    let visible = true, raf = 0, last = performance.now(), lastCb = 0;
    const draw = (now: number, dt: number) => {
      const c = scene.draw(ctx, dt, stampOf(clock0.current + (now - t0) * 6));
      if (cb.current && now - lastCb > 500) { lastCb = now; cb.current(c); }
    };
    // warm-up so the first frame already has traffic mid-flow
    for (let i = 0; i < 40; i++) draw(last, 0.05);
    if (reduced) { draw(last, 0.016); return; }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); }, { threshold: 0.05 });
    io.observe(cv);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden || frozenRef.current || now - last < 1000 / fps - 2) return;
      draw(now, (now - last) / 1000); last = now;
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [k, camId, scale, reduced, fps]);
  return (
    <div className={cn("relative aspect-video overflow-hidden bg-black", className)}>
      <canvas ref={ref} className="absolute inset-0 h-full w-full" role="img" aria-label={`Synthetic camera feed ${camId}${name ? `, ${name}` : ""}`} />
      {showLabel && (
        <div className="pointer-events-none absolute left-2 top-1.5 font-mono text-[10px] leading-tight text-fg/90">
          <p className="flex items-center gap-1.5">{rec && <i className="live-dot size-1 rounded-full bg-crit" aria-hidden />}{camId}</p>
          {name && <p className="text-fg/55">{name}</p>}
        </div>
      )}
    </div>
  );
}
