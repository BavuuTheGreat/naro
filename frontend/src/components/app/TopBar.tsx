"use client";

import { Search } from "lucide-react";
import { GlitchText } from "@/components/common/GlitchText";
import { LangToggle } from "@/components/common/LangToggle";
import { fmtClock } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

export function TopBar({ clock, onOpenPalette }: { clock: number; onOpenPalette: () => void }) {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-line bg-bg/90 px-3 backdrop-blur-sm md:px-5">
      <h1 className="hidden text-[14px] font-medium tracking-[-0.01em] sm:block"><GlitchText>{t("app.overview")}</GlitchText></h1>
      <span className="label-mono hidden items-center gap-2 lg:flex"><i className="live-dot size-1.5 bg-ok" aria-hidden />{t("app.live")}</span>
      <button type="button" onClick={onOpenPalette} aria-label={t("app.search")} aria-keyshortcuts="Meta+K Control+K"
        className="mx-auto flex h-8 w-full max-w-md items-center gap-2 border border-line-strong bg-surface px-2.5 text-left text-[13px] text-dim transition-colors duration-150 hover:border-fg/40 hover:text-muted">
        <Search className="size-3.5 shrink-0" aria-hidden />
        <span className="flex-1 truncate">{t("app.search")}</span>
        <kbd className="hidden border border-line-strong px-1.5 font-mono text-[10.5px] sm:block">⌘K</kbd>
      </button>
      <time className="tnum hidden font-mono text-[12px] text-muted md:block" dateTime={new Date(clock).toISOString()}>{fmtClock(clock)} UB</time>
      <LangToggle />
    </header>
  );
}
