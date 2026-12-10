import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { hasPlaceholders } from "@/lib/settings-core";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { savePoliciesAction } from "../../content-actions";

export const metadata = { title: "Policies" };

export default async function PoliciesPage() {
  await requirePermission("content");
  const { policies: p } = await getSettings();
  const pending = [p.privacy, p.terms, p.shipping].filter(hasPlaceholders).length;
  const fields = [
    ["privacy", "Privacy policy", p.privacy],
    ["terms", "Terms and conditions", p.terms],
    ["shipping", "Shipping and returns", p.shipping],
  ] as const;
  return (
    <div className="max-w-3xl">
      <h1 className="t-h2">Policies</h1>
      <p className="mt-2 max-w-prose text-muted">
        These are working drafts. Anything in [square brackets] still needs the real answer from Surya Foods. Have the final wording checked before launch. Until you tick “approved”, each page shows a draft notice.
      </p>
      {pending > 0 && <p role="note" className="mt-4 rounded-xl border-2 border-sun bg-sun-soft p-4 text-sm"><strong>{pending} of 3</strong> policies still have [square bracket] items to fill in.</p>}
      <div className="mt-8">
        <ActionForm action={savePoliciesAction}>
          {fields.map(([name, label, value]) => (
            <Card key={name} title={label} id={name}>
              <label htmlFor={name} className="sr-only">{label}</label>
              <textarea id={name} name={name} defaultValue={value} className="field font-mono text-sm" style={{ minHeight: "16rem" }} />
            </Card>
          ))}
          <p className="hint">Format: start a heading with “## ”, start list items with “- ”, leave a blank line between paragraphs.</p>
          <label className="flex items-start gap-3 rounded-xl bg-paper p-4"><input type="checkbox" name="approved" defaultChecked={p.approved} className="mt-1.5 size-4 accent-[var(--color-garden)]" /><span><span className="font-semibold">These policies are final and approved</span><span className="hint block">Removes the draft notice from the policy pages. Only possible once no [square brackets] are left.</span></span></label>
        </ActionForm>
      </div>
    </div>
  );
}
