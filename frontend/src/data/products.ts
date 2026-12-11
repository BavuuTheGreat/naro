import type { Key } from "@/lib/i18n";

export type ProductSlug = "mining" | "surveillance" | "traffic" | "emergency" | "border";

export interface Product {
  slug: ProductSlug;
  n: string;
  name: string;
  live: boolean;
  tag: Key;
  desc: Key;
  /** Marketing page route. */
  href: string;
  /** Demo app route (live products only). */
  app?: string;
  bullets?: [Key, Key, Key];
}

export const PRODUCTS: Product[] = [
  { slug: "mining", n: "01", name: "Naro Mining", live: true, tag: "prod.mining.tag", desc: "prod.mining.desc", href: "/products/mining", app: "/app/mining" },
  { slug: "surveillance", n: "02", name: "Naro Surveillance", live: true, tag: "prod.surveillance.tag", desc: "prod.surveillance.desc", href: "/products/surveillance", app: "/app/surveillance" },
  { slug: "traffic", n: "03", name: "Naro Traffic", live: false, tag: "prod.traffic.tag", desc: "prod.traffic.desc", href: "/products/traffic", bullets: ["prod.traffic.b1", "prod.traffic.b2", "prod.traffic.b3"] },
  { slug: "emergency", n: "04", name: "Naro Emergency", live: false, tag: "prod.emergency.tag", desc: "prod.emergency.desc", href: "/products/emergency", bullets: ["prod.emergency.b1", "prod.emergency.b2", "prod.emergency.b3"] },
  { slug: "border", n: "05", name: "Naro Border", live: false, tag: "prod.border.tag", desc: "prod.border.desc", href: "/products/border", bullets: ["prod.border.b1", "prod.border.b2", "prod.border.b3"] },
];
