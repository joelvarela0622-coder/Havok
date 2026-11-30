import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/session";
import { saveBuild, readDb } from "@/lib/db";

export async function GET() {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({
    ok: true,
    cheat: db.cheat,
    driver: db.driver,
    history: Array.isArray(db.buildHistory) ? db.buildHistory : [],
  });
}

export async function POST(req: NextRequest) {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file") as File | null;
  const version = String(form.get("version") || "1.0.0");
  const kindRaw = String(form.get("kind") || "cheat").toLowerCase();
  const kind = kindRaw === "driver" ? "driver" : "cheat";
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length < 1) return NextResponse.json({ error: "Empty file" }, { status: 400 });
  if (buf.length > 80 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large (max 80MB)" }, { status: 400 });
  }
  saveBuild(kind, buf, version, file.name, s.username);
  const db = readDb();
  return NextResponse.json({
    ok: true,
    kind,
    cheat: db.cheat,
    driver: db.driver,
  });
}
