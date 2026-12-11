import type { Metadata } from "next";
import { MiningPage } from "@/components/products/MiningPage";

export const metadata: Metadata = { title: "Naro Mining — coal export chain-of-custody", description: "Trace every tonne from pit scale to customs gate. Mismatches surface before the auditors do." };

export default function Page() { return <MiningPage />; }
