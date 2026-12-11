"use client";

import { useI18n } from "@/lib/i18n";
import type { Brand } from "@/lib/products";
import { cn } from "@/lib/utils";

/** Product name in display caps with a small mono descriptor; optional one-line meaning of the name. */
export function ProductWordmark({ brand, size = "md", meaning, className }: { brand: Brand; size?: "sm" | "md" | "lg"; meaning?: boolean; className?: string }) {
  const { lang } = useI18n();
  return (
    <div className={className}>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={cn("display-xl uppercase", size === "lg" ? "text-[34px] md:text-[44px]" : size === "md" ? "text-[26px]" : "text-[15px] font-medium tracking-[0.02em]")}>{brand.name}</span>
        <span className="label-mono">/ {brand.descriptor[lang]}</span>
      </p>
      {meaning && <p className="label-mono mt-2 normal-case tracking-[0.04em] text-dim">{brand.name}: {brand.meaning[lang]}</p>}
    </div>
  );
}
