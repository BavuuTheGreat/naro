"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import type { ErrKey, Recommendation } from "@/data/ovoo/adapters";
import { useI18n, type Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type RecState = { rec: Recommendation | null; error: ErrKey | null; decideError: ErrKey | null; deciding: boolean };

const CONF: Record<string, string> = { HIGH: "text-ok", MEDIUM: "text-warn", LOW: "text-crit" };

/** Explanation, cited records (links when the record is on this page), confidence, and the human decision. */
export function RecommendationPanel({ state, known, onClose, onDecide, className }: {
  state: RecState; known: Set<string>; onClose: () => void; onDecide: (d: "APPROVED" | "REJECTED", reason: string) => void; className?: string;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const { rec, error, decideError, deciding } = state;
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => { // move focus to the heading when the panel opens
    const h = wrap.current?.querySelector("h2");
    if (h) { h.tabIndex = -1; h.focus(); }
  }, []);
  const ready = reason.trim().length >= 10;
  return (
    <div ref={wrap} className={className}>
    <Panel id="recommendation" title={t("ovd.rec")}
      aside={<button type="button" onClick={onClose} aria-label={t("ovd.rec.close")} className="text-dim transition-colors hover:text-fg"><X className="size-3.5" /></button>}>
      <div className="space-y-3 p-3 text-[13px]">
        <div aria-live="polite" className="space-y-3">
        {error && <p role="alert" className="border border-crit/40 px-3 py-2 text-crit">{t(error)}</p>}
        {rec && (
          <>
            {rec.demo && <p className="label-mono border border-accent/60 px-2 py-1 normal-case tracking-normal text-accent">{t("ovd.rec.demo")}</p>}
            <p className="border-l-2 border-accent pl-3 text-fg">{rec.text}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="label-mono">{t("ovd.rec.confidence")} <b className={cn("font-medium", CONF[rec.confidence])}>{t(`ovd.rec.conf.${rec.confidence}` as Key)}</b></span>
              <span className="label-mono">{t(`ovd.rec.status.${rec.status}` as Key)}</span>
            </div>
            <div>
              <p className="label-mono mb-1.5">{t("ovd.rec.cited")} <span className="tnum">{rec.cited.length}</span></p>
              <ul className="flex flex-wrap gap-1.5">
                {rec.cited.map((id) => {
                  const cls = "tnum block border border-line-strong px-1.5 py-0.5 font-mono text-[11px] text-muted";
                  return <li key={id}>{known.has(id.split(":").pop()!) ? <a href={`#rec-${id.split(":").pop()}`} className={cn(cls, "hover:border-accent hover:text-accent")}>{id}</a> : <span className={cls}>{id}</span>}</li>;
                })}
              </ul>
            </div>
            </>
        )}
        </div>
        {rec && (
          <>
            {rec.status === "PENDING" ? (
              <div className="space-y-2">
                <label className="block"><span className="label-mono">{t("ovd.rec.reason")}</span>
                  <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2}
                    className="mt-1 w-full resize-y border border-line-strong bg-bg px-2 py-1.5 text-[13px] text-fg hover:border-fg/40" /></label>
                {decideError && <p role="alert" className="border border-crit/40 px-3 py-2 text-crit">{t(decideError)}</p>}
                <div className="flex gap-2">
                  {(["APPROVED", "REJECTED"] as const).map((d) => (
                    <button key={d} type="button" disabled={!ready || deciding} onClick={() => onDecide(d, reason.trim())}
                      className={cn("h-8 border px-3 text-[12.5px] transition-colors duration-150 disabled:border-line disabled:text-dim",
                        d === "APPROVED" ? "border-ok/60 text-ok enabled:hover:bg-ok/10" : "border-crit/60 text-crit enabled:hover:bg-crit/10")}>
                      {d === "APPROVED" ? t("ovd.rec.approve") : t("ovd.rec.reject")}
                    </button>
                  ))}
                </div>
                <p className="text-[12px] text-dim">{t("ovd.rec.only")}</p>
              </div>
            ) : <p className="text-[12px] text-dim">{t("ovd.rec.only")}</p>}
          </>
        )}
      </div>
    </Panel>
    </div>
  );
}
