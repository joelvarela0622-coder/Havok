import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/session";
import { getStats, readDb } from "@/lib/db";

export async function GET() {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const stats = getStats();
  const db = readDb();
  const recent = db.logs.slice(0, 20);
  return NextResponse.json({ ok: true, stats, recent, user: s });
}
