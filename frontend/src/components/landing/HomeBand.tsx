"use client";

import { ImageBand } from "@/components/common/ImageBand";
import { useI18n } from "@/lib/i18n";

export function HomeBand() {
  const { t } = useI18n();
  return <ImageBand src="/images/home-1.webp" label={t("band.home.label")} title={t("band.home.title")} meta="47.92N 106.92E" />;
}
