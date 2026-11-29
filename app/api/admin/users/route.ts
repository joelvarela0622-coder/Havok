import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/session";
import { readDb } from "@/lib/db";

export async function GET() {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ ok: true, users: db.users });
}
