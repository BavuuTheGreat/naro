"use client";

import { GlitchText } from "@/components/common/GlitchText";

export function SectionLabel({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <p className="label-mono flex items-center gap-3">
      <span className="text-accent">{n}</span>
      <span aria-hidden className="h-px w-8 bg-line-strong" />
      <span>{typeof children === "string" ? <GlitchText>{children}</GlitchText> : children}</span>
    </p>
  );
}
