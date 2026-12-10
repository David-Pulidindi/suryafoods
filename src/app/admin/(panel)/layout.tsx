import { requireAdmin } from "@/lib/auth";
import { can, ROLE_LABEL, type Permission } from "@/lib/permissions";
import { adminCounts } from "@/lib/admin-stats";
import { type NavGroup } from "@/components/admin/AdminNav";
import { AdminShell } from "@/components/admin/AdminShell";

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
    <AdminShell groups={groups} user={{ name: user.name, role: ROLE_LABEL[user.role] }} canSell={has("sales")}>
      {children}
    </AdminShell>
  );
}
