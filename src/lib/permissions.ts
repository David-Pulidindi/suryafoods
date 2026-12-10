import type { Role } from "./types";

/**
 * What each kind of team member can do. Checked on the server for every page and every action,
 * not just hidden in the menu.
 *
 *  sales     take sales and payments, move orders along, add and edit customers
 *  catalog   products, prices, stock, pictures
 *  accounts  money reports, GST, profit, expenses, and exporting customer or order lists
 *  content   website text, policies
 *  settings  business, GST and delivery settings
 *  team      people, passwords of others, backups
 *  delete    permanently delete customers, orders, enquiries, products
 */
export type Permission = "sales" | "catalog" | "accounts" | "content" | "settings" | "team" | "delete";

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ["sales", "catalog", "accounts", "content", "settings", "team", "delete"],
  manager: ["sales", "catalog", "accounts", "content"],
  staff: ["sales"],
};

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", manager: "Manager", staff: "Staff" };
export const ROLE_BLURB: Record<Role, string> = {
  owner: "Everything, including settings, team and deleting.",
  manager: "Sales, products and stock, money reports and website content. Can’t change settings, manage the team or delete.",
  staff: "Take sales and payments, move orders along, look after customers. Can’t see profit or money reports, or change prices.",
};

export const can = (role: Role, p: Permission) => ROLE_PERMISSIONS[role].includes(p);
