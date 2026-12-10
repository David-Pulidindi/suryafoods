"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Boxes, Calculator, Landmark, ShoppingCart, UserCog, Wallet, ClipboardList, FileText, Home, Images, Inbox, LayoutTemplate, MessageCircle, Package, Settings, ShieldCheck, Users } from "lucide-react";

const ICONS = {
  home: Home,
  orders: ClipboardList,
  customers: Users,
  messages: MessageCircle,
  enquiries: Inbox,
  products: Package,
  inventory: Boxes,
  media: Images,
  reports: BarChart3,
  content: LayoutTemplate,
  policies: FileText,
  settings: Settings,
  security: ShieldCheck,
  sale: ShoppingCart,
  accounts: Landmark,
  expenses: Wallet,
  team: UserCog,
  billing: Calculator,
} as const;

export interface NavGroup {
  title?: string;
  items: { href: string; label: string; icon: keyof typeof ICONS; badge?: number; exact?: boolean }[];
}

const isActive = (path: string, href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));

/** The label of the menu entry that best matches the current address (longest match wins). */
export function findNavLabel(groups: NavGroup[], path: string): string {
  let best = { len: -1, label: "Overview" };
  for (const g of groups)
    for (const it of g.items)
      if (isActive(path, it.href, it.exact) && it.href.length > best.len) best = { len: it.href.length, label: it.label };
  if (path.startsWith("/admin/print")) return "Print";
  return best.label;
}

export function AdminNav({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  const path = usePathname();
  // Only the most specific match is highlighted ("New sale" and "Orders" never light up together).
  const current = findNavLabel(groups, path);
  return (
    <nav aria-label="Admin" className="px-3 pb-6">
      {groups.map((g, gi) => (
        <div key={gi} className={gi === 0 ? "" : "mt-6"}>
          {g.title && <p className="px-3 pb-1.5 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-white/45">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const Icon = ICONS[it.icon];
              const on = isActive(path, it.href, it.exact) && it.label === current;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    aria-current={on ? "page" : undefined}
                    onClick={onNavigate}
                    className={`group relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[0.92rem] font-medium no-underline transition-colors ${
                      on ? "bg-white/[0.12] text-white" : "text-white/75 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    {on && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-sun" />}
                    <Icon aria-hidden size={18} className={on ? "text-sun" : "text-white/55 group-hover:text-white/85"} />
                    <span className="truncate">{it.label}</span>
                    {it.badge ? (
                      <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-chai px-1.5 text-[0.7rem] font-bold leading-5 text-white">
                        <span className="sr-only">{it.badge} waiting: </span>
                        {it.badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
