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

export function AdminNav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const active = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));
  return (
    <nav aria-label="Admin" className="px-3 pb-4 lg:pb-8">
      <div className="flex gap-x-1 overflow-x-auto pb-1 lg:block lg:overflow-visible lg:pb-0">
        {groups.map((g, gi) => (
          <div key={gi} className="flex shrink-0 gap-1 lg:mt-5 lg:block lg:first:mt-0">
            {g.title && <p className="hidden px-3 pb-1 text-xs font-bold uppercase tracking-wider text-muted lg:block">{g.title}</p>}
            {g.items.map((it) => {
              const Icon = ICONS[it.icon];
              const on = active(it.href, it.exact);
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-10 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-[0.93rem] font-semibold no-underline transition-colors ${on ? "bg-garden text-white" : "text-ink hover:bg-mist"}`}
                >
                  <Icon aria-hidden size={18} />
                  <span>{it.label}</span>
                  {it.badge ? (
                    <span className={`ml-auto grid min-w-5 place-items-center rounded-full px-1.5 text-xs font-bold leading-5 ${on ? "bg-white text-garden-deep" : "bg-chai text-white"}`}>
                      <span className="sr-only">{it.badge} waiting: </span>
                      {it.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}
