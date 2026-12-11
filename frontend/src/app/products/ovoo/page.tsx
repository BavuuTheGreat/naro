import type { Metadata } from "next";
import { OvooPage } from "@/components/products/OvooPage";

export const metadata: Metadata = { title: "Ovoo — mining safety & operations", description: "Pit operations and coal-export chain of custody in one view. Haul safety, weighbridge and customs mismatches surface early." };

export default function Page() { return <OvooPage />; }
