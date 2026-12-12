// Single source for every product name, descriptor, meaning and status. Pages, nav, footer, cards read from here.
// NOTE: Mongolian below is AI-translated. Needs native-speaker review before public launch.
import type { Key } from "@/lib/i18n";

export type ProductSlug = "ovoo" | "sakhius";
export type Status = "live" | "later";
type Pair = { en: string; mn: string };

export interface Brand { name: string; descriptor: Pair; meaning: Pair }

export interface Product extends Brand {
  slug: ProductSlug;
  n: string;
  status: Status;
  /** Open demo available now (Ovoo). Sakhius has an app route but is a research preview, not "live". */
  live: boolean;
  tag: Key;
  /** Marketing page route. */
  href: string;
  /** Demo app route. */
  app?: string;
  /** [0] = card/menu image, [1] = page band. Photos: see public/images/CREDITS.md. */
  images: [string, string];
}

export const PRODUCTS: Product[] = [
  { slug: "ovoo", n: "01", name: "Ovoo", status: "live", live: true, tag: "prod.ovoo.tag", href: "/products/ovoo", app: "/app/mining",
    descriptor: { en: "Mining safety & operations", mn: "Уурхайн аюулгүй байдал ба үйл ажиллагаа" },
    meaning: { en: "Stone cairns marking safe passage over mountain passes.", mn: "Уулын даваанд аюулгүй өнгөрөх замыг заадаг чулуун овоо." },
    images: ["/images/mining-1.webp", "/images/mining-3.webp"] },
  { slug: "sakhius", n: "02", name: "Sakhius", status: "later", live: false, tag: "prod.sakhius.tag", href: "/products/sakhius", app: "/app/surveillance",
    descriptor: { en: "Public safety", mn: "Нийтийн аюулгүй байдал" },
    meaning: { en: "Guardian.", mn: "Сахиус." },
    images: ["/images/sakhius-1.webp", "/images/sakhius-2.webp"] },
];

export const PRODUCT_IMAGES = Object.fromEntries(PRODUCTS.map((p) => [p.slug, p.images])) as Record<ProductSlug, [string, string]>;
export const statusKey = (s: Status): Key => (s === "live" ? "status.live" : "status.later");
