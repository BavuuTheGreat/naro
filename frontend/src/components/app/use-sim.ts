"use client";

import { useEffect, useState } from "react";
import { initialSim, step, type Sim } from "@/data/sim";

/** Gentle "live" feed: advances the mock state one tick every few seconds. */
export function useSim(intervalMs = 3500): Sim {
  const [sim, setSim] = useState<Sim>(initialSim);
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => setSim((s) => step(s, ++n)), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return sim;
}
