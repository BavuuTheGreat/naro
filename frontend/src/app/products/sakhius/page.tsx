import type { Metadata } from "next";
import { SakhiusPage } from "@/components/products/SakhiusPage";

export const metadata: Metadata = { title: "Sakhius — public safety, under oversight", description: "Purpose before access, risk by place never by person, case-based access with a second approver for broad searches, and an access history people can check." };

export default function Page() { return <SakhiusPage />; }
