import { createContext, useContext, useState, type ReactNode } from 'react'

export type Locale = 'en' | 'mn'
const dict = {
  en: { overview: 'Overview', shipments: 'Shipments', map: 'Map', explorer: 'Object explorer', audit: 'Audit log', title: 'Coal export chain of custody',
    mined: 'Tonnes mined (7d)', sold: 'Tonnes sold (7d)', crossed: 'Tonnes crossed border (7d)', open: 'Open mismatches', wait: 'Avg border wait (h)',
    daily: 'Daily tonnes by stage', alerts: 'Top alerts', detail: 'Shipment', timeline: 'Custody timeline', props: 'Properties', linked: 'Linked objects', actions: 'Actions' },
  mn: { overview: 'Нийт самбар', shipments: 'Тээвэрлэлтүүд', map: 'Газрын зураг', explorer: 'Объект судлагч', audit: 'Аудитын бүртгэл', title: 'Нүүрс экспортын хяналтын гинжин хэлхээ',
    mined: 'Олборлосон тонн (7х)', sold: 'Зарсан тонн (7х)', crossed: 'Хил давсан тонн (7х)', open: 'Нээлттэй зөрүү', wait: 'Хилийн дундаж хүлээлт (цаг)',
    daily: 'Үе шат тус бүрийн өдрийн тонн', alerts: 'Чухал сэрэмжлүүлэг', detail: 'Тээвэрлэлт', timeline: 'Хяналтын хугацааны шугам', props: 'Шинж чанар', linked: 'Холбоотой объектууд', actions: 'Үйлдэл' },
}
export type Key = keyof typeof dict.en
const Ctx = createContext<{ locale: Locale; setLocale: (l: Locale) => void; t: (k: Key) => string }>(null!)
export function I18n({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en')
  return <Ctx.Provider value={{ locale, setLocale, t: k => dict[locale][k] }}>{children}</Ctx.Provider>
}
export const useI18n = () => useContext(Ctx)
