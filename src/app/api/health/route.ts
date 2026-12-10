import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** For uptime monitors and the container health check. Reveals nothing about the site's data. */
export function GET() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
