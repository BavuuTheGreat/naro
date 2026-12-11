import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { I18nProvider } from "@/lib/i18n";
import "./globals.css";

// Both families ship a Cyrillic subset (needed for Mongolian).
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "cyrillic"], display: "swap" });
const jbmono = JetBrains_Mono({ variable: "--font-jbmono", subsets: ["latin", "cyrillic"], display: "swap" });

export const metadata: Metadata = {
  title: "Naro — public-good data platform for Mongolia",
  description: "See clearly. Decide well. Naro brings scattered data into one clear picture; humans decide, every access has a purpose and a record, and data stays in Mongolia. Products for mining safety, environment, emergency response, public services, trade and public safety.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${jbmono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
