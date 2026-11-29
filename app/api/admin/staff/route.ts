import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireAdmin } from "@/lib/session";
import { readDb, writeDb, addLog } from "@/lib/db";
import crypto from "crypto";
const uuid = () => crypto.randomUUID();

export async function GET() {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  const staff = db.staff.map(({ passwordHash, ...rest }) => rest);
  return NextResponse.json({ ok: true, staff });
}

export async function POST(req: NextRequest) {
  const s = await requireAdmin();
  if (!s || s.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { username, password, role } = await req.json();
  if (!username || !password) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }
  const db = readDb();
  if (db.staff.some((x) => x.username.toLowerCase() === username.toLowerCase())) {
    return NextResponse.json({ error: "User exists" }, { status: 400 });
  }
  db.staff.push({
    id: uuid(),
    username,
    passwordHash: bcrypt.hashSync(password, 10),
    role: role === "admin" ? "admin" : "staff",
    createdAt: new Date().toISOString(),
  });
  writeDb(db);
  addLog("staff_create", `Created staff ${username}`, s.username);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const s = await requireAdmin();
  if (!s || s.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await req.json();
  const db = readDb();
  const target = db.staff.find((x) => x.id === id);
  if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (target.username === s.username) {
    return NextResponse.json({ error: "Cannot delete yourself" }, { status: 400 });
  }
  db.staff = db.staff.filter((x) => x.id !== id);
  writeDb(db);
  addLog("staff_delete", `Deleted staff ${target.username}`, s.username);
  return NextResponse.json({ ok: true });
}
