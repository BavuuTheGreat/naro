import type { Metadata } from "next";
import { SurveillancePage } from "@/components/products/SurveillancePage";

export const metadata: Metadata = { title: "Naro Surveillance — public safety", description: "City camera network, incident map, place-based risk and investigations with case-based access. Every lookup audited." };

export default function Page() { return <SurveillancePage />; }
