import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createOrder, IDEMPOTENCY_KEY_RE, OrderError, orderToken } from "@/lib/orders";
import { checkoutSchema, fieldErrors } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rl = rateLimit(`order:${clientIp(req.headers)}`, 10, 10 * 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many orders from this connection. Please wait a few minutes or call us." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ fieldErrors: fieldErrors(parsed.error) }, { status: 400 });

  const key = req.headers.get("idempotency-key") ?? undefined;
  if (key && !IDEMPOTENCY_KEY_RE.test(key)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  try {
    // Note: any price a browser might send is ignored; createOrder re-prices from the catalogue.
    const { order, replay } = await createOrder(parsed.data, { idempotencyKey: key });
    if (!replay) {
      revalidatePath("/store");
      revalidatePath("/");
    }
    return NextResponse.json(
      { id: order.id, url: `/order/${order.id}?t=${orderToken(order.id)}` },
      { status: replay ? 200 : 201 },
    );
  } catch (err) {
    if (err instanceof OrderError && err.issues.length > 0) {
      return NextResponse.json({ error: err.message, issues: err.issues }, { status: 409 });
    }
    console.error("Order creation failed"); // deliberately no customer data in logs
    return NextResponse.json({ error: "We couldn’t place your order right now. Please try again, or call us." }, { status: 500 });
  }
}
