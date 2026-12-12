import type { Metadata } from "next";
import { OvooDashboard } from "@/components/ovoo/OvooDashboard";

export const metadata: Metadata = { title: "Ovoo — mine safety dashboard — Naro" };

export default function MiningPage() {
  return <OvooDashboard />;
}
