import type { Metadata } from "next";
import { PortalPage } from "@/components/portal/PortalPage";

export const metadata: Metadata = { title: "My data — Naro", description: "See who accessed your records, when and why." };

export default function Page() { return <PortalPage />; }
