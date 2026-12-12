"use client";

import { IncidentMapMock } from "@/components/landing/SurveillanceMocks";
import { SiteMapMock } from "@/components/products/OvooMocks";
import type { ProductSlug } from "@/lib/products";

export function ProductMock({ slug }: { slug: ProductSlug }) {
  return (
    <div aria-hidden>
      {slug === "ovoo" && <SiteMapMock card />}
      {slug === "sakhius" && <IncidentMapMock />}
    </div>
  );
}
