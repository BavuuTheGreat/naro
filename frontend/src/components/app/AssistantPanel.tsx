"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Sparkles } from "lucide-react";
import { ReasoningTrace } from "@/components/common/ReasoningTrace";
import { SCRIPTS, answerFor, type Answer } from "@/data/assistant";
import type { Shipment } from "@/data/types";
import { useI18n } from "@/lib/i18n";
import { Panel } from "./Panel";

interface Turn { q: string; a: Answer; shown: number }

export function AssistantPanel({ shipments, className }: { shipments: Shipment[]; className?: string }) {
  const { t } = useI18n();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const latest = useRef(shipments);
  useEffect(() => { latest.current = shipments; }, [shipments]);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [turns]);

  const ask = (q: string) => {
    const query = q.trim();
    if (!query) return;
    if (timer.current) clearInterval(timer.current);
    const { answer } = answerFor(query, latest.current);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTurns((p) => [...p.slice(-3), { q: query, a: answer, shown: reduce ? answer.steps.length : 0 }]);
    setText("");
    if (reduce) return;
    timer.current = setInterval(() => {
      setTurns((p) => {
        const last = p[p.length - 1];
        if (!last || last.shown > last.a.steps.length) { if (timer.current) clearInterval(timer.current); return p; }
        return [...p.slice(0, -1), { ...last, shown: last.shown + 1 }];
      });
    }, 550);
  };

  return (
    <Panel id="assistant" title={t("app.assistant")} className={className} bodyClassName="flex flex-col"
      aside={<span className="inline-flex items-center gap-1.5 border border-accent/50 px-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-accent"><Sparkles className="size-3" aria-hidden />Mock</span>}>
      <div ref={log} className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-3" aria-live="polite">
        {turns.length === 0 && (
          <div className="space-y-3">
            <p className="text-[13px] text-muted">Ask about custody, mismatches or payments. Scripted demo: answers are computed from the mock data on this page, no model is called.</p>
            <p className="label-mono">Try</p>
          </div>
        )}
        {turns.length === 0 && (
          <ul className="space-y-1.5">
            {SCRIPTS.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => ask(s.prompt)} className="w-full border border-line px-3 py-2 text-left text-[13px] text-muted transition-colors duration-150 hover:border-line-strong hover:text-fg">{s.prompt}</button>
              </li>
            ))}
          </ul>
        )}
        {turns.map((turn, i) => (
          <div key={i} className="space-y-2.5">
            <p className="border border-line-strong bg-surface-2 px-3 py-2 text-[13px]">{turn.q}</p>
            <ReasoningTrace answer={turn.a} shown={Math.min(turn.shown, turn.a.steps.length)} done={turn.shown > turn.a.steps.length} />
          </div>
        ))}
      </div>
      {turns.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-line px-3 py-2">
          {SCRIPTS.map((s) => (
            <button key={s.id} type="button" onClick={() => ask(s.prompt)} className="truncate border border-line px-2 py-0.5 font-mono text-[10.5px] text-dim transition-colors hover:border-line-strong hover:text-fg">{s.id}</button>
          ))}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex items-center gap-2 border-t border-line p-2">
        <label htmlFor="assistant-input" className="sr-only">Ask the assistant</label>
        <input id="assistant-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about custody, payments, drift…"
          className="h-8 min-w-0 flex-1 border border-line bg-bg px-2.5 text-[13px] text-fg placeholder:text-dim focus-visible:border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent" />
        <button type="submit" aria-label="Send" className="grid size-8 place-items-center bg-accent text-accent-ink transition-colors hover:bg-accent/85"><ArrowUp className="size-4" /></button>
      </form>
    </Panel>
  );
}
