"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { Wordmark } from "@/components/common/Logo";
import { LangToggle } from "@/components/common/LangToggle";
import { buttonVariants } from "@/components/ui/button";
import { PRODUCTS } from "@/data/products";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function StatusDot({ live }: { live: boolean }) {
  return <i className={cn("size-1.5 shrink-0", live ? "bg-ok" : "bg-dim")} aria-hidden />;
}

export function Nav() {
  const { t } = useI18n();
  const path = usePathname();
  // menus are "open at <path>", so navigating closes them without an effect
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [mobileAt, setMobileAt] = useState<string | null>(null);
  const open = openAt === path, mobile = mobileAt === path;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => setOpenAt((cur) => ((typeof v === "function" ? v(cur === path) : v) ? path : null));
  const setMobile = (v: boolean | ((o: boolean) => boolean)) => setMobileAt((cur) => ((typeof v === "function" ? v(cur === path) : v) ? path : null));
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const mouse = (e: React.PointerEvent) => e.pointerType === "mouse"; // touch taps fire hover then click; let click alone toggle

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { if (wrap.current?.contains(document.activeElement)) trigger.current?.focus(); setOpenAt(null); setMobileAt(null); } };
    const click = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpenAt(null); };
    window.addEventListener("keydown", key);
    window.addEventListener("mousedown", click);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("mousedown", click); };
  }, []);

  const link = "transition-colors hover:text-fg";
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between px-5 md:px-8">
        <Link href="/" aria-label="Naro home" className="rounded-sm"><Wordmark /></Link>

        <nav aria-label="Primary" className="hidden items-center gap-8 text-[13px] text-muted md:flex">
          <div ref={wrap} onPointerEnter={(e) => mouse(e) && setOpen(true)} onPointerLeave={(e) => mouse(e) && setOpen(false)}
            onBlur={(e) => { if (!wrap.current?.contains(e.relatedTarget as Node | null)) setOpenAt(null); }}>
            <button
              ref={trigger}
              type="button"
              aria-expanded={open}
              aria-controls="products-menu"
              onClick={() => setOpen((o) => !o)}
              className={cn("flex h-14 items-center gap-1.5 transition-colors hover:text-fg", open && "text-fg")}
            >
              {t("nav.products")} <ChevronDown className={cn("size-3.5 transition-transform duration-150", open && "rotate-180")} aria-hidden />
            </button>
            {open && (
              <div id="products-menu" className="absolute inset-x-0 top-14 border-b border-line bg-bg shadow-[0_24px_40px_-24px_rgb(0_0_0/0.9)]">
                <div className="mx-auto grid max-w-[1280px] grid-cols-12 gap-x-8 px-8 py-6">
                  <ul onClick={() => setOpenAt(null)} className="col-span-9 grid grid-cols-3 gap-px bg-line">
                    {PRODUCTS.map((p) => (
                      <li key={p.slug} className="bg-bg">
                        <Link href={p.href} className="hover-line group block h-full p-4 outline-offset-[-2px]">
                          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-dim"><span className="text-accent">{p.n}</span><StatusDot live={p.live} />{p.live ? t("status.live") : t("status.dev")}</p>
                          <p className="mt-2 text-[15px] font-medium text-fg">{p.name}</p>
                          <p className="mt-1 text-[12.5px] leading-snug text-muted">{t(p.tag)}</p>
                        </Link>
                      </li>
                    ))}
                    <li className="bg-bg">
                      <Link href="/#products" className="hover-line flex h-full items-end justify-between p-4 text-[13px] text-fg">{t("nav.allProducts")} <ArrowUpRight className="size-4 text-accent" aria-hidden /></Link>
                    </li>
                  </ul>
                  <p className="label-mono col-span-3 self-end normal-case tracking-[0.04em]">{t("prods.sub")}</p>
                </div>
              </div>
            )}
          </div>
          <Link className={link} href="/#platform">{t("nav.platform")}</Link>
          <Link className={link} href="/#company">{t("nav.company")}</Link>
        </nav>

        <div className="flex items-center gap-3">
          <LangToggle />
          <Link href="/app" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "hidden sm:inline-flex")}>{t("nav.openApp")} <ArrowUpRight /></Link>
          <button type="button" aria-label={t("nav.menu")} aria-expanded={mobile} onClick={() => setMobile((m) => !m)} className="flex size-8 items-center justify-center border border-line-strong md:hidden">
            {mobile ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {mobile && (
        <nav aria-label="Mobile" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setMobileAt(null); }} className="border-t border-line bg-bg px-5 pb-5 md:hidden">
          <p className="label-mono pt-4">{t("nav.products")}</p>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {PRODUCTS.map((p) => (
              <li key={p.slug}><Link href={p.href} className="flex items-center justify-between py-3 text-[14px] text-fg"><span><span className="mr-3 font-mono text-[11px] text-accent">{p.n}</span>{p.name}</span><StatusDot live={p.live} /></Link></li>
            ))}
          </ul>
          <div className="mt-4 flex gap-6 text-[14px] text-muted"><Link href="/#platform">{t("nav.platform")}</Link><Link href="/#company">{t("nav.company")}</Link><Link href="/app" className="text-fg">{t("nav.openApp")}</Link></div>
        </nav>
      )}
    </header>
  );
}
