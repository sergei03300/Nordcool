import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// Local file storage for product photos. Files live in UPLOAD_DIR (default ./uploads,
// git-ignored) and are served by /media/[...path]. After the hosting choice this module is
// the single place to switch to S3-compatible storage: keep the "/media/..." URL contract.

export const MEDIA_PREFIX = "/media/";
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGES_PER_PRODUCT = 12;
const MAX_SIDE_PX = 1600;

export type ImageType = "jpeg" | "png" | "webp" | "gif";

export const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
};

export function uploadDir(env: Record<string, string | undefined> = process.env): string {
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), env.UPLOAD_DIR || "uploads");
}

/** Detects the image type by magic bytes, never by file name or the browser's MIME type. */
export function detectImageType(buf: Uint8Array): ImageType | null {
  const b = buf;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (b.length >= 6 && (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a")) return "gif";
  return null;
}

/** Maps a /media/... URL path to a file inside the upload dir; null for anything that escapes it. */
export function resolveMediaPath(segments: string[], root = uploadDir()): string | null {
  if (segments.length === 0) return null;
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || !/^[a-z0-9._-]+$/i.test(seg)) return null;
  }
  const full = path.resolve(root, ...segments);
  if (!full.startsWith(root + path.sep)) return null;
  if (!CONTENT_TYPES[path.extname(full).toLowerCase()]) return null;
  return full;
}

export function isMediaUrl(url: string): boolean {
  return url.startsWith(MEDIA_PREFIX);
}

/** Image URL accepted in the catalog: an external http(s) link or a file in our storage. */
export function isValidImageUrl(url: string): boolean {
  return /^https?:\/\/\S+$/i.test(url) || (isMediaUrl(url) && resolveMediaPath(url.slice(MEDIA_PREFIX.length).split("/"), "/x") !== null);
}

export function mediaFileName(sku: string, rand = randomBytes(4).toString("hex")): string {
  const base = sku.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
  return `${base}-${rand}.webp`;
}

export class UploadError extends Error {}

/** Validates, normalises (rotate, max 1600px, WebP) and stores one product photo. Returns its URL. */
export async function saveProductImage(sku: string, buf: Buffer): Promise<string> {
  if (buf.length === 0) throw new UploadError("пустой файл");
  if (buf.length > MAX_UPLOAD_BYTES) throw new UploadError(`файл больше ${MAX_UPLOAD_BYTES / 1024 / 1024} МБ`);
  if (!detectImageType(buf)) throw new UploadError("не картинка: нужен JPG, PNG, WebP или GIF");

  const sharp = (await import("sharp")).default;
  let out: Buffer;
  try {
    out = await sharp(buf, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new UploadError("файл повреждён или не читается");
  }

  const name = mediaFileName(sku);
  const dir = path.join(uploadDir(), "products");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), out);
  return `${MEDIA_PREFIX}products/${name}`;
}

/** Deletes a stored file. External links and unknown paths are ignored. */
export async function deleteMediaFile(url: string): Promise<void> {
  if (!isMediaUrl(url)) return;
  const file = resolveMediaPath(url.slice(MEDIA_PREFIX.length).split("/"));
  if (file) await unlink(file).catch(() => {});
}

export async function readMediaFile(segments: string[]): Promise<{ body: Buffer; contentType: string } | null> {
  const file = resolveMediaPath(segments);
  if (!file) return null;
  try {
    return { body: await readFile(/* turbopackIgnore: true */ file), contentType: CONTENT_TYPES[path.extname(file).toLowerCase()] };
  } catch {
    return null;
  }
}

/** Absolute URL for JSON-LD / feeds. */
export function absoluteImageUrl(url: string, siteUrl: string): string {
  return isMediaUrl(url) ? new URL(url, siteUrl).toString() : url;
}
