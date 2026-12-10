import { redirect } from "next/navigation";

/** The old "New order" form is now the New sale screen. */
export default function NewOrderRedirect() {
  redirect("/admin/sales/new");
}
