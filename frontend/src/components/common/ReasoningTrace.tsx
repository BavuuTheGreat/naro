import { Check, Loader2 } from "lucide-react";
import type { Answer } from "@/data/assistant";

/** Renders reasoning steps (first `shown` visible), then the answer and its cited sources. */
export function ReasoningTrace({ answer, shown = answer.steps.length, done = true }: { answer: Answer; shown?: number; done?: boolean }) {
  return (
    <div className="space-y-3 text-[13px]">
      <ol className="space-y-1.5" aria-label="Reasoning steps">
        {answer.steps.slice(0, shown).map((s, i) => {
          const last = i === shown - 1 && !done;
          return (
            <li key={i} className="flex gap-2 text-muted">
              <span className="mt-0.5 shrink-0 text-accent">{last ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />}</span>
              <span><span className="label-mono mr-1.5 normal-case tracking-normal">{String(i + 1).padStart(2, "0")}</span>{s}</span>
            </li>
          );
        })}
      </ol>
      {done && (
        <>
          <p className="border-l-2 border-accent pl-3 text-fg">{answer.answer}</p>
          {answer.sources.length > 0 && (
            <div>
              <p className="label-mono mb-1.5">Sources</p>
              <ul className="flex flex-wrap gap-1.5">
                {answer.sources.map((s) => (
                  <li key={s.kind + s.id} className="tnum border border-line-strong px-1.5 py-0.5 font-mono text-[11px] text-muted">
                    <span className="text-dim">{s.kind}</span> {s.id}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
