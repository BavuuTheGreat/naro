"use client";

import { useState } from "react";
import { GlitchText } from "@/components/common/GlitchText";
import { LangToggle } from "@/components/common/LangToggle";
import { PURPOSES, type PurposeId } from "@/data/ovoo/adapters";
import { caseChanged } from "@/data/ovoo/guards";
import type { Source } from "@/data/ovoo/api";
import { useI18n } from "@/lib/i18n";

const field = "h-8 border border-line-strong bg-surface px-2 text-[13px] text-fg transition-colors duration-150 hover:border-fg/40";

/** Top bar: product title, demo label, purpose select, case-ID input (sensitive purposes only), language. */
export function PurposeBar({ source, purpose, onPurpose, caseId, onCase }: {
  source: Source; purpose: PurposeId; onPurpose: (p: PurposeId) => void; caseId: string; onCase: (c: string) => void;
}) {
  const { t, lang } = useI18n();
  const [draft, setDraft] = useState(caseId);
  const sensitive = PURPOSES.find((p) => p.id === purpose)?.sensitive ?? false;
  return (
    <header className="sticky top-0 z-20 flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-bg/90 px-3 py-2 backdrop-blur-sm md:px-4">
      <h1 className="text-[14px] font-medium tracking-[-0.01em]"><GlitchText>{t("ovd.title")}</GlitchText></h1>
      {source === "demo" && (
        <span title={t("ovd.demo.note")} className="label-mono border border-accent/60 px-1.5 py-0.5 text-accent">{t("ovd.demo")}</span>
      )}
      <form className="order-last flex w-full flex-wrap items-center gap-2 sm:order-none sm:w-auto sm:flex-1 sm:justify-end" onSubmit={(e) => { e.preventDefault(); onCase(draft); }}>
        <label className="flex items-center gap-2">
          <span className="label-mono">{t("ovd.purpose")}</span>
          <select className={field} value={purpose} onChange={(e) => onPurpose(e.target.value as PurposeId)}>
            {PURPOSES.map((p) => <option key={p.id} value={p.id}>{lang === "mn" ? p.mn : p.en}</option>)}
          </select>
        </label>
        {sensitive && (
          <label className="flex items-center gap-2">
            <span className="label-mono">{t("ovd.case")}</span>
            <input className={`${field} w-44 font-mono`} value={draft} placeholder={t("ovd.case.ph")} autoComplete="off" spellCheck={false}
              onChange={(e) => setDraft(e.target.value)} onBlur={() => { if (caseChanged(draft, caseId)) onCase(draft); }} />
          </label>
        )}
      </form>
      <LangToggle className="ml-auto sm:ml-0" />
    </header>
  );
}
