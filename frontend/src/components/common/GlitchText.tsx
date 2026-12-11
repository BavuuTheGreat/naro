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

  const Tag = as;
  const cs = Array.from(text);
  const doneLen = phase === "run" && f ? Array.from(f.done).length : 0;
  const hot = phase === "run" && f ? Array.from(f.hot) : [];
  const hidden = phase === "wait" || phase === "run";
  // Every frame renders the real characters in their final positions: resolved ones visible, the
  // scramble window as a glyph clipped to the real char's box, the rest invisible. Wrapping is
  // therefore identical to the final text on every frame, so nothing can overflow or reflow.
  return (
    <Tag ref={ref} className={`gt relative ${className ?? ""}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {!hidden ? text : (
          <>
            {cs.slice(0, doneLen).join("")}
            {hot.map((g, i) => (
              <span key={i} className="gt-slot">
                <span className="invisible">{cs[doneLen + i]}</span>
                <span className="gt-hot">{g}</span>
                {i === hot.length - 1 && <i className="gt-cursor" />}
              </span>
            ))}
            <span className="invisible">{cs.slice(doneLen + hot.length).join("")}</span>
          </>
        )}
      </span>
    </Tag>
  );
}
