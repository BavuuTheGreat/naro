import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DevPage } from "@/components/products/DevPage";
import { PRODUCTS } from "@/data/products";

const dev = () => PRODUCTS.filter((p) => !p.live);

// mining and surveillance have their own static routes; this template serves the in-development products
export const dynamicParams = false;
export function generateStaticParams() { return dev().map((p) => ({ slug: p.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = dev().find((x) => x.slug === slug);
  return p ? { title: `${p.name} — in development` } : {};
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = dev().find((x) => x.slug === slug);
  if (!p) notFound();
  return <DevPage product={p} />;
}
