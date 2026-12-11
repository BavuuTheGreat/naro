import type { ReactNode } from "react";
import { GlitchText } from "@/components/common/GlitchText";
import { cn } from "@/lib/utils";

export function Panel({ id, title, aside, children, className, bodyClassName }: { id?: string; title: string; aside?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className={cn("ticks flex min-h-0 scroll-mt-20 flex-col border border-line bg-surface transition-colors duration-150 hover:border-line-strong", className)}>
      <header className="flex h-9 shrink-0 items-center justify-between border-b border-line px-3">
        <h2 id={id ? `${id}-h` : undefined} className="label-mono"><GlitchText>{title}</GlitchText></h2>
        {aside}
      </header>
      <div className={cn("min-h-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}
