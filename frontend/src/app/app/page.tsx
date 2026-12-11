import type { Metadata } from "next";
import { ProductLauncher } from "@/components/app/ProductLauncher";

export const metadata: Metadata = { title: "Products — Naro" };

export default function AppPage() {
  return <ProductLauncher />;
}
