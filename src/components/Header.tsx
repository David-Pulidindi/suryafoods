"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, ShoppingBag, X } from "lucide-react";
import { nav } from "@/content/site";
import { useCart } from "./CartProvider";

export function Header() {
  const pathname = usePathname();
  const { count } = useCart();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Link href="/" aria-label="Surya 3 Star Tea, home" className="shrink-0">
          <Image
            src="/images/surya-3star-logo.webp"
            alt="Surya 3 Star Tea"
            width={700}
            height={430}
            priority
            className="h-11 w-auto"
          />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-5 md:flex lg:gap-8">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`border-b-[3px] py-1 text-[0.95rem] font-semibold no-underline transition-colors ${
                isActive(item.href) ? "border-sun text-garden-deep" : "border-transparent text-ink hover:border-line"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/cart"
            aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
            className="relative grid size-11 place-items-center rounded-md text-garden-deep transition-colors hover:bg-mist"
          >
            <ShoppingBag aria-hidden size={24} strokeWidth={1.8} />
            {count > 0 && (
              <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-chai px-1 text-[0.7rem] font-bold leading-5 text-white">
                {count}
              </span>
            )}
          </Link>
          <Link href="/store" className="btn btn-primary btn-sm hidden lg:inline-flex">
            Shop now
          </Link>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-md text-garden-deep hover:bg-mist md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X aria-hidden size={26} /> : <Menu aria-hidden size={26} />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-line bg-paper md:hidden">
          <ul className="wrap flex flex-col py-3">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`block border-b border-line py-3.5 text-lg font-semibold no-underline ${
                    isActive(item.href) ? "text-chai" : "text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="pt-4">
              <Link href="/store" className="btn btn-primary w-full">
                Shop now
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
