import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";

// Health check for the hosting platform / docker: 200 when the app and the database answer.
export async function GET() {
  await connection();
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "database" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
