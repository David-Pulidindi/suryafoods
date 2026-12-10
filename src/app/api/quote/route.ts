import { NextResponse } from "next/server";
import { z } from "zod";
import { quoteCart } from "@/lib/orders";
import { linesSchema } from "@/lib/validation";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rl = rateLimit(`quote:${clientIp(req.headers)}`, 120, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });

  const body = await req.json().catch(() => null);
  const parsed = z.object({ lines: linesSchema }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid cart." }, { status: 400 });

  return NextResponse.json(await quoteCart(parsed.data.lines), { headers: { "Cache-Control": "no-store" } });
}
