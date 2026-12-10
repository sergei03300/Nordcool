import { sql } from "drizzle-orm";
import { db } from "@/db";
import { deleteMediaFile, isMediaUrl } from "@/lib/media";

/** Deletes stored photo files that no product references any more. External links are left alone. */
export async function deleteUnusedMedia(urls: string[]): Promise<void> {
  for (const url of urls.filter(isMediaUrl)) {
    const r = await db.execute<{ n: number }>(sql`select count(*)::int as n from products where image_urls @> ${JSON.stringify([url])}::jsonb`);
    if (!r.rows[0]?.n) await deleteMediaFile(url);
  }
}
