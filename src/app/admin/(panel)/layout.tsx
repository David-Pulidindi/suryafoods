import Image from "next/image";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { can, ROLE_LABEL, type Permission } from "@/lib/permissions";
import { adminCounts } from "@/lib/admin-stats";
import { AdminNav, type NavGroup } from "@/components/admin/AdminNav";
import { logoutAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const c = await adminCounts();
  const has = (p: Permission) => can(user.role, p);
  const groups: NavGroup[] = [
    { items: [{ href: "/admin", label: "Overview", icon: "home", exact: true }] },
    {
      title: "Sell",
      items: [
        { href: "/admin/sales/new", label: "New sale", icon: "sale" },
        { href: "/admin/orders", label: "Orders", icon: "orders", badge: c.newOrders },
        { href: "/admin/customers", label: "Customers", icon: "customers" },
        { href: "/admin/messages", label: "Messages", icon: "messages", badge: c.queuedMessages },
        { href: "/admin/enquiries", label: "Enquiries", icon: "enquiries", badge: c.openEnquiries },
      ],
    },
    ...(has("catalog")
      ? [{
          title: "Catalogue",
          items: [
            { href: "/admin/products", label: "Products", icon: "products" as const },
            { href: "/admin/inventory", label: "Price & stock", icon: "inventory" as const },
            { href: "/admin/media", label: "Pictures", icon: "media" as const },
          ],
        }]
      : []),
    ...(has("accounts")
      ? [{
          title: "Money",
          items: [
            { href: "/admin/accounts", label: "Accounts & GST", icon: "accounts" as const },
            { href: "/admin/expenses", label: "Expenses", icon: "expenses" as const },
            { href: "/admin/reports", label: "Sales trends", icon: "reports" as const },
          ],
        }]
      : []),
    {
      title: "Business",
      items: [
        ...(has("content") ? [{ href: "/admin/content", label: "Website content", icon: "content" as const }, { href: "/admin/policies", label: "Policies", icon: "policies" as const }] : []),
        ...(has("settings") ? [{ href: "/admin/billing", label: "Billing & GST", icon: "billing" as const }, { href: "/admin/settings", label: "Settings", icon: "settings" as const }] : []),
        ...(has("team") ? [{ href: "/admin/team", label: "Team", icon: "team" as const }] : []),
        { href: "/admin/security", label: "Security", icon: "security" },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-mist lg:grid lg:grid-cols-[15rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2 focus:font-semibold">Skip to the page content</a>
      <aside className="border-b border-line bg-paper lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:px-5 lg:py-5">
          <Link href="/admin" aria-label="Admin overview" className="block">
            <Image src="/images/surya-3star-logo.webp" alt="Surya 3 Star Tea" width={700} height={430} className="h-9 w-auto lg:h-12" />
          </Link>
          <p className="hidden text-sm text-muted lg:mt-3 lg:block">Signed in as <strong className="text-ink">{user.name}</strong> ({ROLE_LABEL[user.role]})</p>
          <div className="flex items-center gap-3 lg:mt-2">
            <Link href="/" target="_blank" className="text-sm font-semibold text-garden underline underline-offset-4">View website</Link>
            <form action={logoutAction}>
              <button type="submit" className="btn btn-outline btn-sm">Sign out</button>
            </form>
          </div>
        </div>
        <AdminNav groups={groups} />
      </aside>
      <main id="main" tabIndex={-1} className="min-w-0 outline-none">
        <div className="px-5 py-8 md:px-8 md:py-10">{children}</div>
      </main>
    </div>
  );
}
