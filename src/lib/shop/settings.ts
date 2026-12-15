// Shop settings stored in the database (edited in /admin/settings), with code defaults when nothing is saved yet.
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { normalizeSettings, type ShopSettings } from "./settings-shape";

export { DEFAULT_SETTINGS, normalizeSettings, type ShopSettings } from "./settings-shape";

export async function getShopSettings(): Promise<ShopSettings> {
  const [row] = await db.select().from(s.shopSettings).where(eq(s.shopSettings.key, "shop"));
  return normalizeSettings(row?.value);
}

export async function saveShopSettings(value: ShopSettings) {
  const v = normalizeSettings(value);
  await db.insert(s.shopSettings).values({ key: "shop", value: v })
    .onConflictDoUpdate({ target: s.shopSettings.key, set: { value: v, updatedAt: new Date() } });
}
