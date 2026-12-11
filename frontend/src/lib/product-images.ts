import type { ProductSlug } from "@/data/products";

// Stock photography (see public/images/CREDITS.md). [0] = card/menu image, [1] = page band.
export const PRODUCT_IMAGES: Record<ProductSlug, [string, string]> = {
  mining: ["/images/mining-1.webp", "/images/mining-2.webp"],
  surveillance: ["/images/surveillance-1.webp", "/images/surveillance-2.webp"],
  traffic: ["/images/traffic-1.webp", "/images/traffic-2.webp"],
  emergency: ["/images/emergency-1.webp", "/images/emergency-2.webp"],
  border: ["/images/border-1.webp", "/images/border-2.webp"],
};
