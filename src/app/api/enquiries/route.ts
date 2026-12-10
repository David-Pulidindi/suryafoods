import { NextResponse } from "next/server";
import { createEnquiry } from "@/lib/enquiries";
import { enquirySchema, fieldErrors } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rl = rateLimit(`enquiry:${clientIp(req.headers)}`, 6, 10 * 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "You’ve sent several messages in a short time. Please wait a few minutes, or call us." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) {
    // A filled honeypot is a bot: pretend it worked.
    if (body && typeof body === "object" && "website" in body && body.website) return NextResponse.json({ ok: true });
    return NextResponse.json({ fieldErrors: fieldErrors(parsed.error) }, { status: 400 });
  }

  try {
    await createEnquiry(parsed.data);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    console.error("Enquiry save failed");
    return NextResponse.json({ error: "We couldn’t save your message. Please try again or call us." }, { status: 500 });
  }
}
