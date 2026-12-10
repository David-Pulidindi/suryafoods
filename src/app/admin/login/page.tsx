import Image from "next/image";
import { redirect } from "next/navigation";
import { isAdmin, readPending } from "@/lib/auth";
import { LoginForm, SecondStepForm } from "@/components/admin/LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  if (await isAdmin()) redirect("/admin");
  const { step } = await searchParams;
  // Step 2 only makes sense right after a correct password; otherwise go back to step 1.
  const second = step === "2" && !!(await readPending());
  return (
    <main className="grid min-h-screen bg-mist lg:grid-cols-[1.1fr_1fr]">
      <div aria-hidden className="on-dark relative hidden overflow-hidden bg-garden-deep p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 top-1/3 size-[26rem] rounded-full bg-sun opacity-90 shadow-[0_0_0_40px_rgb(244_179_36/0.12),0_0_0_90px_rgb(244_179_36/0.06)]" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-12 w-20 place-items-center rounded-xl bg-white px-1.5">
            <Image src="/images/surya-3star-logo.webp" alt="" width={700} height={430} className="h-9 w-auto" />
          </span>
          <span className="font-display text-lg font-semibold">Surya Foods</span>
        </div>
        <Image src="/images/lineup.webp" alt="" width={2400} height={1152} sizes="50vw" className="relative -mr-24 h-auto w-[115%] max-w-none drop-shadow-[0_30px_30px_rgb(0_0_0/0.35)]" />
        <div className="relative max-w-md">
          <p className="font-display text-3xl font-semibold leading-tight">Orders, stock, invoices and GST, in one place.</p>
          <p className="mt-3 text-white/70">The business dashboard for Surya 3 Star Tea and One Horse.</p>
        </div>
      </div>
      <div className="grid place-items-center px-5 py-12">
        <div className="w-full max-w-sm">
          <Image src="/images/surya-3star-logo.webp" alt="Surya 3 Star Tea" width={700} height={430} className="h-14 w-auto lg:hidden" />
          <h1 className="t-h2 mt-6 lg:mt-0">{second ? "Enter your code" : "Welcome back"}</h1>
          <p className="mt-2 text-muted">{second ? "One more step to keep your account safe." : "Sign in to the Surya Foods dashboard."}</p>
          <div className="mt-6 rounded-2xl border border-line bg-paper p-6 shadow-sm">{second ? <SecondStepForm /> : <LoginForm />}</div>
          <a href="/" className="mt-6 inline-block text-sm font-semibold text-muted underline-offset-4 hover:underline">← Back to the website</a>
        </div>
      </div>
    </main>
  );
}
