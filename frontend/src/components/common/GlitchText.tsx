"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ElementType } from "react";
import { frame, TICK_MS, type GlitchFrame } from "@/lib/glitch";

// useLayoutEffect warns on the server; this is only ever called client-side after hydration.
const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Phase = "idle" | "wait" | "run" | "done";

/**
 * Glitch-typewriter text. SSR + reduced motion + after the run = the plain final text.
 * The animated layer is an aria-hidden overlay on top of the real (width-reserving) text,
 * so layout never shifts and screen readers always get the final string.
 */
export function GlitchText({ children, as = "span", className, delay = 0 }: { children: string; as?: ElementType; className?: string; delay?: number }) {
  const text = children;
  const ref = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [f, setF] = useState<GlitchFrame | null>(null);
  const textRef = useRef(text);
  useEffect(() => { textRef.current = text; });

  useIsoLayout(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setPhase("done"); return; }
    setPhase("wait");
    let raf = 0, timer = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      timer = window.setTimeout(() => {
        setPhase("run");
        const t0 = performance.now();
        const step = (now: number) => {
          const tick = Math.floor((now - t0) / TICK_MS);
          const next = frame(textRef.current, tick, Math.random);
          if (next.finished) { setPhase("done"); setF(null); return; }
          setF(next);
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      }, delay * 1000);
    }, { threshold: 0.2 });
    io.observe(el);
    return () => { io.disconnect(); clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [delay]);

  const running = phase === "run" && f;
  const Tag = as;
  return (
    <Tag ref={ref} className={`gt relative ${className ?? ""}`} aria-label={text}>
    <span className="gt-base" style={phase === "wait" || phase === "run" ? { opacity: 0 } : undefined}>{text}</span>
    {running && (
      <span aria-hidden className="gt-overlay pointer-events-none absolute inset-0">
        {f.done}
        {Array.from(f.hot).map((c, i) => <span key={i} className="gt-hot" style={{ animationDelay: `${i * 37}ms` }}>{c}</span>)}
        <i className="gt-cursor" />
      </span>
    )}
    </Tag>
  );
}
