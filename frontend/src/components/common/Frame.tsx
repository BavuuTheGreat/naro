import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Product-mock window: mono title strip, all four crosshair corners. */
export function Frame({ tag, status, children, className }: { tag: string; status?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative border border-line bg-surface", className)}>
      <i className="cx tl" /><i className="cx tr" /><i className="cx bl" /><i className="cx br" />
      <div className="flex items-center justify-between border-b border-line px-3.5 py-2">
        <span className="label-mono truncate">{tag}</span>
        {status ?? <span className="flex gap-1" aria-hidden>{[0, 1, 2].map((i) => <i key={i} className="size-1.5 bg-line-strong" />)}</span>}
      </div>
      {children}
    </div>
  );
}
