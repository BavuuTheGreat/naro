"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { initialState } from "@/data/surveillance/seed";
import { reduce, validateCaseOpen, validateDispatch, validateReason, validateRescue, MIN_PURPOSE } from "@/data/surveillance/sim";
import type { SurvState } from "@/data/surveillance/types";

type Res = string | null; // error message or null on success
interface Ctx {
  s: SurvState;
  paused: boolean;
  setPaused: (p: boolean) => void;
  reduced: boolean;
  tickMs: number;
  dispatchUnit: (incidentId: string, unitId: string, reason: string) => Res;
  assignRescue: (sosId: string, unitId: string, reason: string) => Res;
  openCase: (caseId: string, purpose: string) => Res;
  reveal: (caseId: string, entityId: string, purpose: string) => Res;
  remask: (caseId: string, entityId: string) => void;
  leaveCase: (caseId: string) => void;
}
const C = createContext<Ctx | null>(null);
export const useSurv = () => {
  const c = useContext(C);
  if (!c) throw new Error("useSurv outside SurvProvider");
  return c;
};

export const ubHour = (clock: number) => new Date(clock + 8 * 3600_000).getUTCHours() + new Date(clock + 8 * 3600_000).getUTCMinutes() / 60;

export function SurvProvider({ children }: { children: ReactNode }) {
  const [s, d] = useReducer(reduce, undefined, initialState);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const f = () => setReduced(q.matches);
    f();
    q.addEventListener("change", f);
    return () => q.removeEventListener("change", f);
  }, []);
  const tickMs = reduced ? 3000 : 1600;
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => d({ type: "tick" }), tickMs);
    return () => clearInterval(id);
  }, [paused, tickMs]);

  const ref = useRef(s);
  useEffect(() => { ref.current = s; });
  const dispatchUnit = useCallback((incidentId: string, unitId: string, reason: string) => {
    const err = validateDispatch(ref.current, incidentId, unitId, reason);
    if (!err) d({ type: "dispatch", incidentId, unitId, reason });
    return err;
  }, []);
  const assignRescue = useCallback((sosId: string, unitId: string, reason: string) => {
    const err = validateRescue(ref.current, sosId, unitId, reason);
    if (!err) d({ type: "assignRescue", sosId, unitId, reason });
    return err;
  }, []);
  const openCase = useCallback((caseId: string, purpose: string) => {
    const err = validateCaseOpen(caseId, purpose);
    if (!err) d({ type: "openCase", caseId, purpose });
    return err;
  }, []);
  const reveal = useCallback((caseId: string, entityId: string, purpose: string) => {
    const err = validateReason(purpose, MIN_PURPOSE);
    if (!err) d({ type: "reveal", caseId, entityId, purpose });
    return err;
  }, []);
  const remask = useCallback((caseId: string, entityId: string) => d({ type: "remask", caseId, entityId }), []);

  const leaveCase = useCallback((caseId: string) => d({ type: "leaveCase", caseId }), []);

  const value = useMemo<Ctx>(() => ({ s, paused, setPaused, reduced, tickMs, dispatchUnit, assignRescue, openCase, reveal, remask, leaveCase }), [s, paused, reduced, tickMs, dispatchUnit, assignRescue, openCase, reveal, remask, leaveCase]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
