"use client";

import type { ReactNode } from "react";
import type { Res } from "@/data/ovoo/api";
import { useI18n } from "@/lib/i18n";

/** Loading, per-panel error (clear inline message) or the loaded data. */
export function Body<T>({ res, children }: { res: Res<T> | undefined; children: (data: T) => ReactNode }) {
  const { t } = useI18n();
  if (!res) return <p className="p-3 font-mono text-[12px] text-dim" role="status">{t("ovd.loading")}</p>;
  if ("error" in res) return <p role="alert" className="m-3 border border-crit/40 px-3 py-2 text-[13px] text-crit">{t(res.error)}</p>;
  return <>{children(res.data)}</>;
}

export const chip = (on: boolean) =>
  `h-6 border px-2 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors duration-150 ${on ? "border-fg/60 bg-surface-2 text-fg" : "border-line text-dim hover:border-line-strong hover:text-fg"}`;
