"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LogOut, Menu, Plus, X } from "lucide-react";
import { AdminNav, findNavLabel, type NavGroup } from "./AdminNav";
import { logoutAction } from "@/app/admin/actions";

interface ShellUser {
  name: string;
  role: string;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

function SignOut({ compact = false }: { compact?: boolean }) {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        title="Sign out"
        className={
          compact
            ? "grid size-9 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            : "inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted transition-colors hover:bg-mist hover:text-ink"
        }
      >
        <LogOut aria-hidden size={18} />
        <span className={compact ? "sr-only" : "hidden sm:inline"}>Sign out</span>
      </button>
    </form>
  );
}

function Sidebar({ groups, user, onClose }: { groups: NavGroup[]; user: ShellUser; onClose?: () => void }) {
  return (
    <div className="on-dark flex h-full flex-col bg-garden-deep text-white">
      <div className="flex items-center justify-between gap-3 px-4 pb-4 pt-5">
        <Link href="/admin" aria-label="Admin overview" className="flex items-center gap-3 rounded-xl no-underline">
          <span className="grid h-11 w-[4.5rem] place-items-center rounded-xl bg-white px-1.5 shadow-sm">
            <Image src="/images/surya-3star-logo.webp" alt="" width={700} height={430} className="h-8 w-auto" />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-[1.05rem] font-semibold">Surya Foods</span>
            <span className="block text-xs text-white/60">Business dashboard</span>
          </span>
        </Link>
        {onClose && (
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-lg text-white/80 hover:bg-white/10" aria-label="Close menu">
            <X aria-hidden size={20} />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.2)_transparent]">
        <AdminNav groups={groups} onNavigate={onClose} />
      </div>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-sun font-display text-sm font-bold text-garden-deep">
            {initials(user.name)}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-semibold">{user.name}</span>
            <span className="block text-xs text-white/60">{user.role}</span>
          </span>
          <SignOut compact />
        </div>
      </div>
    </div>
  );
}

/** Admin frame: dark sidebar on large screens, a slide-in menu on phones, and a top bar with quick actions. */
export function AdminShell({ groups, user, canSell, children }: { groups: NavGroup[]; user: ShellUser; canSell: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const title = findNavLabel(groups, path);

  // Close the phone menu whenever the page changes.
  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="admin min-h-screen bg-mist lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2 focus:font-semibold">
        Skip to the page content
      </a>

      <aside aria-label="Admin menu" className="hidden lg:sticky lg:top-0 lg:block lg:h-screen">
        <Sidebar groups={groups} user={user} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" className="admin-fade absolute inset-0 bg-ink/50 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className="admin-slide absolute inset-y-0 left-0 w-[min(18rem,86vw)] shadow-2xl">
            <Sidebar groups={groups} user={user} onClose={() => setOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/85 backdrop-blur-md print:hidden">
          <div className="flex h-16 items-center gap-3 px-4 md:px-8">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="-ml-1 grid size-10 place-items-center rounded-lg text-ink hover:bg-mist lg:hidden"
              aria-label="Open menu"
              aria-expanded={open}
            >
              <Menu aria-hidden size={22} />
            </button>
            <p className="min-w-0 flex-1 truncate">
              <span className="hidden text-sm text-muted sm:inline">Admin</span>
              <span aria-hidden className="mx-2 hidden text-line sm:inline">/</span>
              <span className="font-display font-semibold">{title}</span>
            </p>
            <Link href="/" target="_blank" className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted no-underline transition-colors hover:bg-mist hover:text-ink">
              <ExternalLink aria-hidden size={17} />
              <span className="hidden md:inline">View website</span>
              <span className="sr-only md:hidden">View website (opens in a new tab)</span>
            </Link>
            {canSell && (
              <Link href="/admin/sales/new" className="btn btn-primary btn-sm px-2.5 sm:px-3.5" aria-label="New sale">
                <Plus aria-hidden size={17} /> <span className="hidden sm:inline">New sale</span>
              </Link>
            )}
            <div className="hidden lg:block">
              <SignOut />
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="admin-main min-w-0 flex-1 outline-none">
          <div className="mx-auto w-full max-w-[90rem] px-5 py-6 md:px-8 md:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
