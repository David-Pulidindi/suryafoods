import { NextResponse } from "next/server";
import { hasPermission, isAdmin, sameOrigin } from "@/lib/auth";
import { ImageError, processImage } from "@/lib/images";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Admin-only image upload. Compresses on the way in and returns the savings. */
export async function POST(req: Request) {
  if (!(await sameOrigin(req))) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (!(await hasPermission("catalog")) && !(await hasPermission("content"))) return NextResponse.json({ error: "Your role can’t upload pictures." }, { status: 403 });
  const rl = rateLimit(`upload:${clientIp(req.headers)}`, 60, 10 * 60_000);
  if (!rl.ok) return NextResponse.json({ error: "Too many uploads. Please wait a few minutes." }, { status: 429 });

  let file: FormDataEntryValue | null = null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "The upload could not be read." }, { status: 400 });
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "No file was sent." }, { status: 400 });

  try {
    const result = await processImage(Buffer.from(await file.arrayBuffer()));
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ImageError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("Image processing failed");
    return NextResponse.json({ error: "We couldn’t process that image." }, { status: 500 });
  }
}
