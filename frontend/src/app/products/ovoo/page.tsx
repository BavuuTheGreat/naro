import type { Metadata } from "next";
import { OvooPage } from "@/components/products/OvooPage";

export const metadata: Metadata = { title: "Ovoo — mining safety & operations", description: "A live safety picture of an open-pit mine: incident and near-miss register, risk alerts for places and shifts, and a local AI that explains each risk with sources. Never about named workers." };

export default function Page() { return <OvooPage />; }
