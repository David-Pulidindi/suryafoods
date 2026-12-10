import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";
import { passwordSource, requireAdmin } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { pendingTotpSecret, recoveryCodesLeft, totpEnabled } from "@/lib/users";
import { otpauthUri } from "@/lib/totp";
import { TwoStepConfirm } from "@/components/admin/TwoStepConfirm";
import { listAudit } from "@/lib/audit";
import { formatDate } from "@/lib/format";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { cancelTwoStepAction, changePasswordAction, disableTwoStepAction, signOutEverywhereAction, startTwoStepAction } from "../../security-actions";

export const metadata = { title: "Security" };

export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const user = await requireAdmin();
  const owner = can(user.role, "team");
  const [source, log, on, pending, left] = await Promise.all([passwordSource(), listAudit(), totpEnabled(user.id), pendingTotpSecret(user.id), recoveryCodesLeft(user.id)]);
  const qr = pending ? await QRCode.toString(otpauthUri(pending, user.name, "Surya Foods"), { type: "svg", margin: 1, width: 192 }) : "";
  const encrypted = !!process.env.DATA_ENCRYPTION_KEY;
  const mine = owner ? log : log.filter((l) => l.by === user.name);
  const where = { changed: "Set from this page", env: "Set on the server (ADMIN_PASSWORD)", "built-in": "Set at installation" }[source];
  const failures = mine.filter((l) => l.action === "Failed sign-in" && Date.now() - new Date(l.at).getTime() < 86_400_000).length;
  return (
    <div className="max-w-3xl">
      <h1 className="t-h2">Security</h1>
      <p className="mb-8 mt-2 text-muted">Your password, your sign-ins, and a record of {owner ? "what has been done in the admin" : "what you have done"}.</p>

      <div className="grid gap-5">
        <Card title="How your admin is protected" id="prot">
          <ul className="grid gap-2.5 text-sm">
            {[
              `Password: ${where}. It is stored only as a salted one-way hash, never as readable text.`,
              "Sign-in is limited to a few tries, with a delay after a wrong password. Repeated wrong tries lock the page for 15 minutes.",
              "The sign-in cookie can’t be read by scripts, is never sent from other websites, and expires after 6 hours.",
              "Every admin page, upload, export and backup checks that you are signed in, and that your role allows it.",
              encrypted ? "The data file on the server is encrypted. Without the key, a stolen copy of the file is unreadable." : "The data file on the server is NOT encrypted yet. Set DATA_ENCRYPTION_KEY (see DEPLOY.md) so a stolen copy of the file would be unreadable.",
              "Customer and order pages, uploads and exports are never indexed by search engines or stored by browsers.",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5"><ShieldCheck aria-hidden size={18} className="mt-0.5 shrink-0 text-garden" /><span>{t}</span></li>
            ))}
          </ul>
          {failures > 0 && <p role="note" className="mt-4 rounded-lg bg-sun-soft p-3 text-sm"><strong>{failures}</strong> wrong password {failures === 1 ? "try" : "tries"} in the last 24 hours. If that wasn’t you, change your password below.</p>}
        </Card>

        <Card title="Change password" id="pw">
          <ActionForm action={changePasswordAction} sticky={false} submitLabel="Change password" className="grid gap-4">
            <div><label htmlFor="current" className="label">Current password</label><input id="current" name="current" type="password" autoComplete="current-password" required className="field" /></div>
            <div><label htmlFor="next" className="label">New password</label><input id="next" name="next" type="password" autoComplete="new-password" minLength={12} required className="field" /><p className="hint mt-1">At least 12 characters. Changing it signs out every other browser.</p></div>
            <div><label htmlFor="again" className="label">New password again</label><input id="again" name="again" type="password" autoComplete="new-password" required className="field" /></div>
          </ActionForm>
        </Card>

        <Card title="Two-step sign-in" id="2fa">
          {on ? (
            <>
              <p role="status" className="flex items-center gap-2 font-semibold"><ShieldCheck aria-hidden size={18} className="text-garden" /> On. {left} recovery {left === 1 ? "code" : "codes"} left.</p>
              <p className="mt-2 max-w-prose text-sm text-muted">Signing in needs your password and a 6-digit code from your phone. To turn it off, confirm your password.</p>
              <ActionForm action={disableTwoStepAction} sticky={false} submitLabel="Turn off two-step sign-in" className="mt-4 grid gap-4">
                <div><label htmlFor="off-current" className="label">Your password</label><input id="off-current" name="current" type="password" autoComplete="current-password" required className="field max-w-sm" /></div>
              </ActionForm>
            </>
          ) : pending ? (
            <div className="grid gap-5">
              <ol className="grid max-w-prose list-decimal gap-2 pl-5 text-sm">
                <li>Install an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Authy or 1Password all work).</li>
                <li>Scan this picture with the app, or type the key under it.</li>
                <li>Type the 6-digit code the app shows.</li>
              </ol>
              <div className="flex flex-wrap items-center gap-6">
                <div role="img" aria-label="QR code for your authenticator app" className="size-48 shrink-0 overflow-hidden rounded-xl border border-line bg-white" dangerouslySetInnerHTML={{ __html: qr }} />
                <div><p className="text-sm font-semibold">Can’t scan? Type this key:</p><p className="mt-1 break-all font-mono text-base tracking-wider">{pending.match(/.{1,4}/g)?.join(" ")}</p></div>
              </div>
              <TwoStepConfirm />
              <form action={cancelTwoStepAction}><button className="text-sm font-semibold text-garden underline underline-offset-4">Cancel setup</button></form>
            </div>
          ) : (
            <>
              <p className="max-w-prose text-sm text-muted">Adds a second lock. Even if someone learns your password, they can’t get in without your phone. Strongly recommended for the owner, since the admin holds customer and sales data.</p>
              <form action={startTwoStepAction} className="mt-4"><button className="btn btn-primary btn-sm"><ShieldCheck aria-hidden size={16} /> Set up two-step sign-in</button></form>
            </>
          )}
        </Card>

        {owner && (
          <Card title="Encrypted backup" id="bk">
            <p className="max-w-prose text-sm text-muted">Downloads everything (products, customers, orders, invoices, expenses, settings) in one file locked with a passphrase you choose. Sign-in details are left out. Keep the passphrase somewhere safe and separate: without it the file can’t be opened, and nobody can recover it for you. To open a backup later, see DEPLOY.md.</p>
            <form method="post" action="/admin/backup" className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <div><label htmlFor="bk-pass" className="label">Backup passphrase</label><input id="bk-pass" name="passphrase" type="password" autoComplete="new-password" minLength={10} required className="field" aria-describedby="bk-h" /><p id="bk-h" className="hint mt-1">At least 10 characters.</p></div>
              <button className="btn btn-outline">Download encrypted backup</button>
            </form>
          </Card>
        )}

        <Card title="Sign out everywhere" id="so">
          <p className="text-sm text-muted">Ends every sign-in to this admin, on every device, including this one. Use it if you left yourself signed in on a shared computer.</p>
          <form action={signOutEverywhereAction} className="mt-4"><button className="btn btn-outline btn-sm"><LogOut aria-hidden size={16} /> Sign out everywhere</button></form>
        </Card>

        <Card title="Activity" id="act">
          {mine.length === 0 ? <p className="text-muted">Nothing recorded yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead><tr className="border-b border-line text-muted"><th className="py-2 pr-3 font-semibold">When</th><th className="py-2 pr-3 font-semibold">Who</th><th className="py-2 pr-3 font-semibold">What</th><th className="py-2 pr-3 font-semibold">Details</th><th className="py-2 font-semibold">From</th></tr></thead>
                <tbody>
                  {mine.slice(0, 100).map((l, i) => (
                    <tr key={i} className="border-b border-line last:border-0 align-top">
                      <td className="whitespace-nowrap py-2 pr-3">{formatDate(l.at)}</td>
                      <td className="py-2 pr-3">{l.by ?? "–"}</td>
                      <td className={`py-2 pr-3 font-semibold ${/Failed|refused/.test(l.action) ? "text-chai-deep" : ""}`}>{l.action}</td>
                      <td className="py-2 pr-3 text-muted">{l.detail}</td>
                      <td className="py-2 text-muted">{l.ip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="hint mt-3 flex items-center gap-1.5"><KeyRound aria-hidden size={14} /> The last 1000 actions are kept.</p>
        </Card>
      </div>
    </div>
  );
}
