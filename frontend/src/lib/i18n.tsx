"use client";

import { mkEn, mkMn } from "./marketing-strings";
import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

const en = {
  "nav.capabilities": "Capabilities",
  "nav.how": "How it works",
  "nav.metrics": "Platform",
  "nav.openApp": "Open app",
  "hero.eyebrow": "Coal export chain-of-custody",
  "hero.title": "Every tonne, traced to the border.",
  "hero.sub": "Naro is a data platform that turns fragmented mining and export data into one live operational picture.",
  "hero.cta1": "Open the platform",
  "hero.cta2": "Request a briefing",
  "built.label": "Built for",
  "built.note": "Placeholder names",
  "cap.1.title": "One ontology for the whole chain",
  "cap.1.body": "Mines, stockpiles, weighbridge tickets, exchange lots, trucks, border crossings, customs declarations and payments become linked objects, not rows in eleven spreadsheets.",
  "cap.2.title": "Custody you can replay",
  "cap.2.body": "Follow a shipment from pit scale to customs gate. Every hand-off carries its own timestamp, weight and source record.",
  "cap.3.title": "Mismatches found before the auditors do",
  "cap.3.body": "Versioned rules compare ticket weight, declared goods, exchange lots, AGV checkpoints and payments, and raise what does not agree.",
  "cap.4.title": "An assistant that shows its work",
  "cap.4.body": "Ask in plain language. Every answer lists its reasoning steps and the exact records it read.",
  "how.title": "From scattered sources to a decision",
  "how.1": "Data sources",
  "how.2": "Ontology",
  "how.3": "AI models",
  "how.4": "Decisions",
  "metrics.title": "Built to be audited",
  "cta.title": "See your chain of custody in one picture.",
  "cta.sub": "We are onboarding the first mining operators in Mongolia.",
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
} as const;

export type Key = keyof typeof en;

const mn: Record<Key, string> = {
  "nav.capabilities": "Боломжууд",
  "nav.how": "Хэрхэн ажилладаг",
  "nav.metrics": "Платформ",
  "nav.openApp": "Апп нээх",
  "hero.eyebrow": "Нүүрсний экспортын хяналтын гинжин хэлхээ",
  "hero.title": "Тонн бүр, хил хүртэл мөрдөгдөнө.",
  "hero.sub": "Naro нь тархай бутархай уул уурхай, экспортын өгөгдлийг бодит цагийн нэг зураглал болгон нэгтгэдэг өгөгдлийн платформ.",
  "hero.cta1": "Платформыг нээх",
  "hero.cta2": "Танилцуулга хүсэх",
  "built.label": "Хэнд зориулсан",
  "built.note": "Жишээ нэрс",
  "cap.1.title": "Бүх гинжин хэлхээнд нэг онтологи",
  "cap.1.body": "Уурхай, нөөцийн талбай, жингийн тасалбар, биржийн лот, машин, хилийн боомт, гаалийн мэдүүлэг, төлбөр нь хоорондоо холбогдсон объект болно.",
  "cap.2.title": "Дахин тоглуулж болох хяналт",
  "cap.2.body": "Ачилтыг уурхайн жингээс гаалийн хаалга хүртэл дага. Шилжилт бүр цаг, жин, эх бичлэгтэйгээ.",
  "cap.3.title": "Аудитаас өмнө зөрүүг олно",
  "cap.3.body": "Хувилбарласан дүрмүүд тасалбарын жин, мэдүүлсэн бараа, лот, AGV шалган нэвтрүүлэх цэг, төлбөрийг харьцуулна.",
  "cap.4.title": "Ажлаа харуулдаг туслах",
  "cap.4.body": "Энгийн хэлээр асуу. Хариулт бүр үндэслэлийн алхмууд болон уншсан бичлэгүүдээ жагсаана.",
  "how.title": "Тархай эх сурвалжаас шийдвэр хүртэл",
  "how.1": "Өгөгдлийн эх үүсвэр",
  "how.2": "Онтологи",
  "how.3": "AI загвар",
  "how.4": "Шийдвэр",
  "metrics.title": "Аудитад зориулан бүтээсэн",
  "cta.title": "Хяналтын гинжээ нэг зургаар хар.",
  "cta.sub": "Бид Монголын анхны уул уурхайн оператороудтай ажиллаж эхэлж байна.",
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
