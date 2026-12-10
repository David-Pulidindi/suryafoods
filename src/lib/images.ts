import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { dataDir, readDbShared } from "./db";

/**
 * Image pipeline. Every uploaded picture is:
 *   1. checked by its real file contents (not its name),
 *   2. rotated the right way up using its camera data, then stripped of all metadata (GPS etc.),
 *   3. scaled down to at most 2000 px on the long side (never enlarged),
 *   4. saved as one WebP file, visually the same but typically 60-90% smaller.
 * The website then serves each visitor a right-sized AVIF/WebP copy through next/image
 * and caches it for a year, so phones on slow connections download only what they need.
 */

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 2000;

export class ImageError extends Error {}

export interface ProcessedImage {
  src: string;
  width: number;
  height: number;
  bytesBefore: number;
  bytesAfter: number;
}

export const uploadsDir = () => path.join(dataDir(), "uploads");

function looksLikeImage(b: Buffer): boolean {
  if (b.length < 12) return false;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true; // JPEG
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true; // PNG
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return true; // WebP
  if (b.subarray(4, 8).toString() === "ftyp" && /^(avif|avis)/.test(b.subarray(8, 12).toString())) return true; // AVIF
  return false;
}

export async function processImage(input: Buffer): Promise<ProcessedImage> {
  if (input.length === 0) throw new ImageError("That file is empty.");
  if (input.length > MAX_UPLOAD_BYTES) throw new ImageError("That image is larger than 15 MB. Please use a smaller photo.");
  if (!looksLikeImage(input)) throw new ImageError("Upload a JPG, PNG, WebP or AVIF image.");

  try {
    const pipeline = sharp(input, { limitInputPixels: 80_000_000, failOn: "error" }).rotate();
    const meta = await sharp(input, { limitInputPixels: 80_000_000 }).metadata();
    const hasAlpha = Boolean(meta.hasAlpha);
    const { data, info } = await pipeline
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: hasAlpha ? 90 : 84, alphaQuality: 95, effort: 5, smartSubsample: true })
      .toBuffer({ resolveWithObject: true });

    const name = createHash("sha256").update(data).digest("hex").slice(0, 24) + ".webp";
    await fs.mkdir(uploadsDir(), { recursive: true });
    const target = path.join(uploadsDir(), name);
    try {
      await fs.access(target);
    } catch {
      await fs.writeFile(target, data);
    }
    return { src: `/media/${name}`, width: info.width, height: info.height, bytesBefore: input.length, bytesAfter: data.length };
  } catch (err) {
    if (err instanceof ImageError) throw err;
    throw new ImageError("We couldn’t read that image. Try saving it again as a JPG or PNG.");
  }
}

/* ---------- media library ---------- */

export interface MediaFile {
  name: string;
  src: string;
  bytes: number;
  modified: string;
  usedBy: string[];
}

export async function listMedia(): Promise<MediaFile[]> {
  const db = await readDbShared();
  const used = new Map<string, string[]>();
  const mark = (src: string | undefined, label: string) => {
    if (!src) return;
    used.set(src, [...(used.get(src) ?? []), label]);
  };
  for (const p of db.products) for (const im of p.images ?? []) mark(im.src, p.name);
  mark((db.settings.founder as { photo?: string } | undefined)?.photo, "Founder photo");

  let names: string[] = [];
  try {
    names = (await fs.readdir(uploadsDir())).filter((f) => /^[a-f0-9]{16,40}\.(webp|jpg|png)$/.test(f));
  } catch {
    return [];
  }
  const files = await Promise.all(
    names.map(async (name) => {
      const st = await fs.stat(path.join(uploadsDir(), name));
      return { name, src: `/media/${name}`, bytes: st.size, modified: st.mtime.toISOString(), usedBy: used.get(`/media/${name}`) ?? [] };
    }),
  );
  return files.sort((a, b) => b.modified.localeCompare(a.modified));
}

export async function deleteMedia(name: string): Promise<boolean> {
  if (!/^[a-f0-9]{16,40}\.(webp|jpg|png)$/.test(name)) return false;
  const files = await listMedia();
  const f = files.find((x) => x.name === name);
  if (!f || f.usedBy.length > 0) return false; // never delete a picture that is in use
  await fs.unlink(path.join(uploadsDir(), name));
  return true;
}
