"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Footer } from "@/components/common/Footer";
import { Frame } from "@/components/common/Frame";
import { GlitchText } from "@/components/common/GlitchText";
import { SectionLabel } from "@/components/common/SectionLabel";
import { Nav } from "@/components/landing/Nav";
import { latest } from "@/data/ovoo/guards";
import { ovooSource } from "@/data/ovoo/api";
import { useI18n } from "@/lib/i18n";
import { DEV_WORKERS, HistoryError, demoEntries, fetchHistory, formatEntries, runLatest, type Page, type RawEntry } from "./history";

const KEY = "naro-dev-user"; // dev sign-in only, per tab
const subs = new Set<() => void>();
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const stored = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };

export function PortalPage() {
  const { t, lang } = useI18n();
  const demo = ovooSource() === "demo";
  const user = useSyncExternalStore(sub, stored, () => null);
  const [raw, setRaw] = useState<RawEntry[]>(() => (demo ? demoEntries() : []));
  const [next, setNext] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "ok" | "forbidden" | "error">(demo ? "ok" : "idle");
  const [now, setNow] = useState(() => Date.now());

  const guard = useRef(latest()).current; // drops pages that answer after a user switch, sign-out or newer request
  const signIn = (u: string | null) => {
    try { if (u) sessionStorage.setItem(KEY, u); else sessionStorage.removeItem(KEY); } catch { /* not persisted */ }
    guard.cancel(); setRaw([]); setNext(null); setState("idle"); subs.forEach((f) => f());
  };
  const apply = (token: string | null) => (p: Page) => { setRaw((r) => (token ? [...r, ...p.data] : p.data)); setNext(p.nextPageToken); setNow(Date.now()); setState("ok"); };
  const fail = (e: unknown) => setState(e instanceof HistoryError && e.status === 403 ? "forbidden" : "error");
  const again = (u: string, token: string | null) => { setState("loading"); void runLatest(guard, () => fetchHistory(u, token), apply(token), fail); };
  useEffect(() => {
    if (demo || !user) return;
    void runLatest(guard, () => fetchHistory(user, null), apply(null), fail);
    return () => guard.cancel();
  }, [demo, user]); // eslint-disable-line react-hooks/exhaustive-deps -- apply/fail only set state

  const rows = formatEntries(raw, now, lang);
  const th = "label-mono px-3.5 py-2 text-left font-normal";
  const td = "px-3.5 py-3 align-top";
  return (
    <>
      <Nav />
      <main>
        <section className="border-b border-line">
          <div className="mx-auto max-w-[1280px] px-5 pb-12 pt-16 md:px-8 md:pb-16 md:pt-24">
            <SectionLabel n="00">{t("portal.label")}</SectionLabel>
            <h1 className="display-xl mt-6 max-w-4xl text-[40px] sm:text-[56px]"><GlitchText>{t("portal.title")}</GlitchText></h1>
            <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-muted">{t("portal.intro")} <Link href="/principles" className="text-fg underline underline-offset-4">{t("portal.principles")}</Link></p>
          </div>
        </section>
        <section className="mx-auto max-w-[1280px] px-5 py-12 md:px-8 md:py-16">
          {!demo && !user ? (process.env.NODE_ENV === "production" ? null : (
            <Frame tag={t("portal.signin")} className="max-w-md">
              <div className="space-y-4 p-4">
                <p className="text-[13px] text-muted">{t("portal.signin.note")}</p>
                <div className="flex gap-2">
                  {DEV_WORKERS.map((u) => <button key={u} onClick={() => signIn(u)} className="h-9 border border-line-strong px-4 font-mono text-[12px] hover:bg-surface-2">{u}</button>)}
                </div>
              </div>
            </Frame>
          )) : (
            <Frame tag={demo ? t("portal.example") : `${t("portal.signin")} · ${user}`} status={!demo ? <button onClick={() => signIn(null)} className="label-mono hover:text-fg">{t("portal.signout")}</button> : undefined}>
              {demo && <p className="border-b border-line px-3.5 py-2 text-[13px] text-muted">{t("portal.example.note")}</p>}
              {state === "forbidden" && <p role="alert" className="p-6 text-[15px]">{t("portal.err.forbidden")}</p>}
              {state === "error" && (
                <div role="alert" className="flex flex-wrap items-center gap-4 p-6 text-[15px]">
                  {t("portal.err.generic")}
                  <button onClick={() => user && again(user, null)} className="h-9 border border-line-strong px-4 text-[13px] hover:bg-surface-2">{t("portal.retry")}</button>
                </div>
              )}
              {(state === "loading" || (state === "idle" && !demo)) && !rows.length && <p className="p-6 text-[15px] text-muted">{t("portal.loading")}…</p>}
              {state === "ok" && !rows.length && <p className="p-6 text-[15px]">{t("portal.empty")}</p>}
              {rows.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-[14px]">
                    <caption className="sr-only">{t("portal.title")}</caption>
                    <thead className="border-b border-line"><tr>{(["when", "who", "what", "purpose", "case"] as const).map((c) => <th key={c} scope="col" className={th}>{t(`portal.${c}`)}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line">
                      {rows.map((r) => (
                        <tr key={r.key}>
                          <td className={td}><span className="font-mono text-[13px]" suppressHydrationWarning>{r.when}</span><br /><span className="text-dim" suppressHydrationWarning>{r.rel}</span></td>
                          <td className={td}>{r.who}<br /><span className="text-dim">{r.roles}</span></td>
                          <td className={td}>{r.what}</td>
                          <td className={td}>{r.purpose}</td>
                          <td className={`${td} font-mono text-[13px]`}>{r.caseId}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {next && user && <div className="border-t border-line p-3.5"><button disabled={state === "loading"} onClick={() => again(user, next)} className="h-9 border border-line-strong px-4 text-[13px] hover:bg-surface-2 disabled:opacity-50">{t("portal.more")}</button></div>}
            </Frame>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
