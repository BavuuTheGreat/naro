// Single source for every product name, descriptor, meaning and status. Pages, nav, footer, cards read from here.
// NOTE: Mongolian below is AI-translated. Needs native-speaker review before public launch.
import type { Key } from "@/lib/i18n";

export type ProductSlug = "ovoo" | "nuur" | "khiimori" | "gol" | "ortoo" | "sakhius";
export type Status = "live" | "dev" | "later";
type Pair = { en: string; mn: string };

export interface Brand { name: string; descriptor: Pair; meaning: Pair }

export interface Product extends Brand {
  slug: ProductSlug;
  n: string;
  status: Status;
  /** Open demo available now (Ovoo). Sakhius has an app route but is a research preview, not "live". */
  live: boolean;
  tag: Key;
  desc: Key;
  /** Marketing page route. */
  href: string;
  /** Demo app route. */
  app?: string;
  bullets?: [Key, Key, Key];
  /** [0] = card/menu image, [1] = page band. Photos: see public/images/CREDITS.md. */
  images: [string, string];
}

/** The core platform. Not a card in the product grid; shown in the Platform section. */
export const PLATFORM: Brand = {
  name: "Tulga",
  descriptor: { en: "Core platform", mn: "Үндсэн платформ" },
  meaning: { en: "The hearth tripod at the centre of the ger.", mn: "Гэрийн голд байдаг голомтын тулга." },
};

export const PRODUCTS: Product[] = [
  { slug: "ovoo", n: "01", name: "Ovoo", status: "live", live: true, tag: "prod.ovoo.tag", desc: "prod.ovoo.desc", href: "/products/ovoo", app: "/app/mining",
    descriptor: { en: "Mining safety & operations", mn: "Уурхайн аюулгүй байдал ба үйл ажиллагаа" },
    meaning: { en: "Stone cairns marking safe passage over mountain passes.", mn: "Уулын даваанд аюулгүй өнгөрөх замыг заадаг чулуун овоо." },
    images: ["/images/mining-1.webp", "/images/mining-3.webp"] },
  { slug: "nuur", n: "02", name: "Nuur", status: "dev", live: false, tag: "prod.nuur.tag", desc: "prod.nuur.desc", href: "/products/nuur", bullets: ["prod.nuur.b1", "prod.nuur.b2", "prod.nuur.b3"],
    descriptor: { en: "Environment & water monitoring", mn: "Байгаль орчин ба усны хяналт" },
    meaning: { en: "Lake.", mn: "Нуур." },
    images: ["/images/home-2.webp", "/images/mining-2.webp"] },
  { slug: "khiimori", n: "03", name: "Khiimori", status: "dev", live: false, tag: "prod.khiimori.tag", desc: "prod.khiimori.desc", href: "/products/khiimori", bullets: ["prod.khiimori.b1", "prod.khiimori.b2", "prod.khiimori.b3"],
    descriptor: { en: "Emergency & disaster response", mn: "Яаралтай тусламж ба гамшгийн хариу арга хэмжээ" },
    meaning: { en: "Wind-horse, the banner horse of luck and spirit.", mn: "Хий морь, аз жаргал ба сүнсний бэлгэдэл." },
    images: ["/images/emergency-1.webp", "/images/emergency-2.webp"] },
  { slug: "gol", n: "04", name: "Gol", status: "dev", live: false, tag: "prod.gol.tag", desc: "prod.gol.desc", href: "/products/gol", bullets: ["prod.gol.b1", "prod.gol.b2", "prod.gol.b3"],
    descriptor: { en: "Traffic & public services", mn: "Замын хөдөлгөөн ба нийтийн үйлчилгээ" },
    meaning: { en: "River.", mn: "Гол." },
    images: ["/images/traffic-1.webp", "/images/traffic-2.webp"] },
  { slug: "ortoo", n: "05", name: "Örtöö", status: "dev", live: false, tag: "prod.ortoo.tag", desc: "prod.ortoo.desc", href: "/products/ortoo", bullets: ["prod.ortoo.b1", "prod.ortoo.b2", "prod.ortoo.b3"],
    descriptor: { en: "Trade & customs compliance", mn: "Худалдаа ба гаалийн нийцэл" },
    meaning: { en: "The imperial relay-post network.", mn: "Эзэнт гүрний шуудангийн өртөөний сүлжээ." },
    images: ["/images/border-1.webp", "/images/border-2.webp"] },
  { slug: "sakhius", n: "06", name: "Sakhius", status: "later", live: false, tag: "prod.sakhius.tag", desc: "prod.sakhius.desc", href: "/products/sakhius", app: "/app/surveillance",
    descriptor: { en: "Public safety", mn: "Нийтийн аюулгүй байдал" },
    meaning: { en: "Guardian.", mn: "Сахиус." },
    images: ["/images/surveillance-1.webp", "/images/surveillance-2.webp"] },
];

export const PRODUCT_IMAGES = Object.fromEntries(PRODUCTS.map((p) => [p.slug, p.images])) as Record<ProductSlug, [string, string]>;
export const statusKey = (s: Status): Key => (s === "live" ? "status.live" : s === "dev" ? "status.dev" : "status.later");
