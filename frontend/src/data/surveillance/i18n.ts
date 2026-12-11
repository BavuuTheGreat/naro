"use client";
import { useI18n } from "@/lib/i18n";

const en = {
  "p.mining": "Mining", "p.surv": "Surveillance", "p.traffic": "Traffic", "p.emergency": "Emergency", "p.border": "Border",
  "p.dev": "In development", "p.switch": "Product", "p.pick": "Choose a product",
  "s.overview": "Operations", "s.cameras": "Camera wall", "s.incidents": "Incidents", "s.investigation": "Investigation", "s.rural": "Rural distress", "s.audit": "Audit log",
  "s.map": "City map", "s.risk": "Place risk by hour", "s.units": "Units", "s.feed": "Incident feed", "s.detail": "Incident detail", "s.timeline": "Timeline",
  "s.nearest": "Nearest units", "s.clips": "Linked camera clips", "s.dispatch": "Dispatch", "s.cases": "Cases", "s.graph": "Link graph", "s.props": "Properties", "s.linked": "Linked items",
  "s.triage": "Triage queue", "s.beacons": "SOS beacons", "s.rescue": "Rescue units", "s.audit.sub": "Every reveal, dispatch and case open",
  "s.k.active": "Active incidents", "s.k.resp": "Avg response", "s.k.cams": "Cameras online", "s.k.cases": "Open cases", "s.k.sos": "Distress signals",
  "s.pause": "Pause", "s.resume": "Resume", "s.live": "Live (simulated)", "s.paused": "Paused", "s.fictional": "All people, plates and places are fictional.",
  "s.principle": "Risk is shown for places and times, never for individuals.",
  "s.reasonHint": "Reference ticket or warrant number. Do not enter names or ID numbers.",
} as const;
export type SKey = keyof typeof en;
const mn: Record<SKey, string> = {
  "p.mining": "Уул уурхай", "p.surv": "Хяналт", "p.traffic": "Замын хөдөлгөөн", "p.emergency": "Яаралтай тусламж", "p.border": "Хил",
  "p.dev": "Хөгжүүлэлтэд", "p.switch": "Бүтээгдэхүүн", "p.pick": "Бүтээгдэхүүн сонгох",
  "s.overview": "Үйл ажиллагаа", "s.cameras": "Камерын хана", "s.incidents": "Хэргүүд", "s.investigation": "Мөрдөн шалгах", "s.rural": "Хөдөөгийн сүйрэл", "s.audit": "Аудитын бүртгэл",
  "s.map": "Хотын газрын зураг", "s.risk": "Цагаар газрын эрсдэл", "s.units": "Хүчнүүд", "s.feed": "Хэргийн урсгал", "s.detail": "Хэргийн дэлгэрэнгүй", "s.timeline": "Хугацааны шугам",
  "s.nearest": "Ойрын хүчнүүд", "s.clips": "Холбогдсон камерын бичлэг", "s.dispatch": "Илгээх", "s.cases": "Хэрэг бүртгэл", "s.graph": "Холбоосын граф", "s.props": "Шинж чанар", "s.linked": "Холбоотой зүйлс",
  "s.triage": "Ангилалтын дараалал", "s.beacons": "SOS дохио", "s.rescue": "Аврах хүчнүүд", "s.audit.sub": "Нээлт, илгээлт, хэрэг бүрийн бүртгэл",
  "s.k.active": "Идэвхтэй хэрэг", "s.k.resp": "Дундаж хариу", "s.k.cams": "Камер онлайн", "s.k.cases": "Нээлттэй хэрэг", "s.k.sos": "Түгшүүрийн дохио",
  "s.pause": "Зогсоох", "s.resume": "Үргэлжлүүлэх", "s.live": "Шууд (дуураймал)", "s.paused": "Зогссон", "s.fictional": "Бүх хүн, дугаар, газар зохиомол.",
  "s.principle": "Эрсдэлийг хувь хүнд бус газар, цагт харуулна.",
  "s.reasonHint": "Лавлах тасалбар эсвэл ордерын дугаар. Нэр, регистрийн дугаар бүү оруул.",
};
export function useSt() {
  const { lang } = useI18n();
  return (k: SKey) => (lang === "mn" ? mn : en)[k];
}
