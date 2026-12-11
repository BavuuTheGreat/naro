import type { Metadata } from "next";
import { PrinciplesPage } from "@/components/products/PrinciplesPage";

export const metadata: Metadata = { title: "Principles — Naro", description: "Humans decide. Every access has a purpose and a record. People can see who looked at their data. Data stays home. Red lines we will not cross." };

export default function Page() { return <PrinciplesPage />; }
