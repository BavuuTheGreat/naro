"use client";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LangToggle({ className }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("lang.toggle")} className={cn("inline-flex h-7 items-center border border-line-strong font-mono text-[11px] tracking-[0.08em]", className)}>
      {(["en", "mn"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={cn("h-full px-2 uppercase transition-colors duration-150", lang === l ? "bg-fg text-bg" : "text-muted hover:text-fg")}
        >
          {l === "mn" ? "MN" : "EN"}
        </button>
      ))}
    </div>
  );
}
