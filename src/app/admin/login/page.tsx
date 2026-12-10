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
    <main className="grid min-h-screen place-items-center bg-mist px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="rounded-2xl border border-line bg-paper p-8 shadow-sm">
          <Image src="/images/surya-3star-logo.webp" alt="Surya 3 Star Tea" width={700} height={430} className="mx-auto h-14 w-auto" />
          <h1 className="t-h3 mt-6 text-center">{second ? "Enter your code" : "Sign in to your dashboard"}</h1>
          <div className="mt-6">{second ? <SecondStepForm /> : <LoginForm />}</div>
        </div>
        <p className="mt-5 text-center">
          <a href="/" className="text-sm font-semibold text-muted underline-offset-4 hover:underline">← Back to the website</a>
        </p>
      </div>
    </main>
  );
}
