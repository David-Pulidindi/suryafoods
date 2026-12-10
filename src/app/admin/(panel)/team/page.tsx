import { requirePermission } from "@/lib/auth";
import { listStaff } from "@/lib/users";
import { ROLE_BLURB, ROLE_LABEL } from "@/lib/permissions";
import { formatDate } from "@/lib/format";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { addStaffAction, deleteStaffAction, resetStaffPasswordAction, resetStaffTwoStepAction, setStaffActiveAction, setStaffRoleAction, signOutStaffAction } from "../../team-actions";

export const metadata = { title: "Team" };
export const dynamic = "force-dynamic";

export default async function TeamPage() {
  await requirePermission("team");
  const staff = await listStaff();
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="t-h2">Team</h1>
        <p className="mt-2 max-w-prose text-muted">Give each person their own sign-in, so you can see who did what and switch someone off without changing everyone’s password. Only you, the owner, can see this page.</p>
      </div>

      <section aria-labelledby="roles-h" className="rounded-2xl bg-paper p-5 md:p-6">
        <h2 id="roles-h" className="t-h3">What each role can do</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {(["owner", "manager", "staff"] as const).map((r) => (
            <div key={r} className="rounded-xl bg-mist p-4"><dt className="font-bold">{ROLE_LABEL[r]}</dt><dd className="mt-1 text-sm text-muted">{ROLE_BLURB[r]}</dd></div>
          ))}
        </dl>
      </section>

      <Card title="Add a team member" id="add">
        <ActionForm action={addStaffAction} submitLabel="Add team member" sticky={false}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="t-name" className="label">Name</label><input id="t-name" name="name" required maxLength={60} autoComplete="off" className="field" /></div>
            <div><label htmlFor="t-user" className="label">Sign-in name</label><input id="t-user" name="username" required maxLength={40} autoComplete="off" autoCapitalize="none" spellCheck={false} className="field" aria-describedby="t-user-h" /><p id="t-user-h" className="hint mt-1">Letters and numbers, like “ravi”.</p></div>
            <div><label htmlFor="t-role" className="label">Role</label><select id="t-role" name="role" defaultValue="staff" className="field"><option value="staff">Staff: sales only</option><option value="manager">Manager: sales, products, accounts, website</option></select></div>
            <div><label htmlFor="t-pass" className="label">Starting password</label><input id="t-pass" name="password" type="password" autoComplete="new-password" required className="field" aria-describedby="t-pass-h" /><p id="t-pass-h" className="hint mt-1">At least 12 characters. Tell them privately, and ask them to change it on the Security page.</p></div>
          </div>
        </ActionForm>
      </Card>

      <section aria-labelledby="list-h" className="rounded-2xl bg-paper p-5 md:p-6">
        <h2 id="list-h" className="t-h3">People ({staff.length})</h2>
        {staff.length === 0 ? <p className="mt-3 text-muted">No team members yet. It’s just you.</p> : (
          <ul className="mt-4 grid gap-5">
            {staff.map((u) => (
              <li key={u.id} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">{u.name} <span className={`ml-2 rounded-full px-2.5 py-0.5 text-xs font-bold ${u.active ? "bg-leaf-tint text-garden-deep" : "bg-mist text-muted"}`}>{u.active ? ROLE_LABEL[u.role] : "Switched off"}</span></p>
                    <p className="text-sm text-muted">Sign-in name: {u.username} · {u.totp?.enabled ? "2-step on" : "2-step off"} · {u.lastLoginAt ? `last signed in ${formatDate(u.lastLoginAt)}` : "never signed in"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <form action={setStaffRoleAction} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <label htmlFor={`r-${u.id}`} className="sr-only">Role for {u.name}</label>
                      <select id={`r-${u.id}`} name="role" defaultValue={u.role} className="field !py-1.5 text-sm"><option value="staff">Staff</option><option value="manager">Manager</option></select>
                      <button className="btn btn-outline btn-sm">Change role</button>
                    </form>
                    <form action={setStaffActiveAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="active" value={String(!u.active)} /><button className="btn btn-outline btn-sm">{u.active ? "Switch off" : "Switch on"}</button></form>
                    <form action={signOutStaffAction}><input type="hidden" name="id" value={u.id} /><button className="btn btn-outline btn-sm">Sign out everywhere</button></form>
                    {u.totp?.enabled && <form action={resetStaffTwoStepAction}><input type="hidden" name="id" value={u.id} /><button className="btn btn-outline btn-sm">Reset 2-step</button></form>}
                  </div>
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-garden underline underline-offset-4">Set a new password</summary>
                  <ActionForm action={resetStaffPasswordAction} submitLabel="Set password" sticky={false} className="mt-3 grid max-w-sm gap-3">
                    <input type="hidden" name="id" value={u.id} />
                    <div><label htmlFor={`p-${u.id}`} className="label">New password for {u.name}</label><input id={`p-${u.id}`} name="password" type="password" autoComplete="new-password" required className="field" /></div>
                  </ActionForm>
                </details>
                <div className="mt-3">
                  <ConfirmDelete action={deleteStaffAction} id={u.id} phrase={u.username} title={`Delete ${u.name}?`} buttonLabel="Delete" confirmLabel="Delete team member" small>
                    <p>They are signed out and can’t sign in again. Past sales and records they made stay, with their name on them.</p>
                  </ConfirmDelete>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
