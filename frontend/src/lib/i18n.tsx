"use client";

import { mkEn, mkMn } from "./marketing-strings";
import { ovEn, ovMn } from "./ovoo-strings";
import { ovdEn, ovdMn } from "./ovoo-app-strings";
import { pEn, pMn } from "./portal-strings";
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

const en = {
  "nav.capabilities": "Capabilities",
  "nav.how": "How it works",
  "nav.metrics": "Platform",
  "nav.openApp": "Open app",
  "hero.cta1": "Open the platform",
  "hero.cta2": "Request a briefing",
  "built.label": "Built for",
  "built.note": "Placeholder names",
  "footer.small": "Naro. Public-good data platform for Mongolia. Ulaanbaatar.",
  "app.overview": "Operations",
  "app.shipments": "Shipments",
  "app.map": "Live map",
  "app.mismatches": "Mismatches",
  "app.pit": "Pit operations",
  "app.assistant": "Assistant",
  "app.alerts": "Alerts",
  "app.search": "Search shipments, run a command",
  "app.collapse": "Collapse sidebar",
  "app.expand": "Expand sidebar",
  "app.live": "Live (simulated)",
  "kpi.active": "Active shipments",
  "kpi.open": "Open mismatches",
  "kpi.tonnes": "Tonnes / 24h",
  "kpi.exposure": "Payment exposure",
  "kpi.avail": "Fleet availability",
  "kpi.fuel": "Fuel, L / t",
  "lang.toggle": "Switch language",
  ...mkEn,
  ...ovEn,
  ...ovdEn,
  ...pEn,
} as const;

export type Key = keyof typeof en;

const mn: Record<Key, string> = {
  "nav.capabilities": "Боломжууд",
  "nav.how": "Хэрхэн ажилладаг",
  "nav.metrics": "Платформ",
  "nav.openApp": "Апп нээх",
  "hero.cta1": "Платформыг нээх",
  "hero.cta2": "Танилцуулга хүсэх",
  "built.label": "Хэнд зориулсан",
  "built.note": "Жишээ нэрс",
  "footer.small": "Naro. Монголын нийтийн ашиг сонирхолд үйлчлэх өгөгдлийн платформ. Улаанбаатар.",
  "app.overview": "Хяналтын самбар",
  "app.shipments": "Ачилт",
  "app.map": "Шууд газрын зураг",
  "app.mismatches": "Зөрүү",
  "app.pit": "Уурхайн үйл ажиллагаа",
  "app.assistant": "Туслах",
  "app.alerts": "Анхааруулга",
  "app.search": "Ачилт хайх, команд ажиллуулах",
  "app.collapse": "Хажуугийн самбарыг хураах",
  "app.expand": "Хажуугийн самбарыг нээх",
  "app.live": "Шууд (дуураймал)",
  "kpi.active": "Идэвхтэй ачилт",
  "kpi.open": "Нээлттэй зөрүү",
  "kpi.tonnes": "Тонн / 24ц",
  "kpi.exposure": "Төлбөрийн эрсдэл",
  "kpi.avail": "Парк бэлэн байдал",
  "kpi.fuel": "Түлш, л / т",
  "lang.toggle": "Хэл солих",
  ...mkMn,
  ...ovMn,
  ...ovdMn,
  ...pMn,
};

export type Lang = "en" | "mn";
const dict = { en, mn } as const;

interface Ctx { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string }
const I18nContext = createContext<Ctx | null>(null);

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const getLang = (): Lang => {
  try { return localStorage.getItem("naro-lang") === "mn" ? "mn" : "en"; } catch { return "en"; } // storage can throw (privacy mode, blocked)
};
const getServerLang = (): Lang => "en";

export function I18nProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getLang, getServerLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    try { localStorage.setItem("naro-lang", l); } catch { /* not persisted */ }
    listeners.forEach((f) => f());
  }, []);
  const value = useMemo<Ctx>(() => ({ lang, setLang, t: (k) => dict[lang][k] }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const c = useContext(I18nContext);
  if (!c) throw new Error("useI18n outside I18nProvider");
  return c;
}
