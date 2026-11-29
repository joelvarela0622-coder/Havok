import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { requireAdmin } from "@/lib/session";
import {
  readDb,
  writeDb,
  addLog,
  generateKeyString,
  durationToMs,
  refreshKeyStatus,
  type Duration,
} from "@/lib/db";

const uuid = () => crypto.randomUUID();

export async function GET() {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  db.keys.forEach(refreshKeyStatus);
  writeDb(db);
  return NextResponse.json({ ok: true, keys: db.keys });
}

export async function POST(req: NextRequest) {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const count = Math.min(Math.max(parseInt(body.count || "1", 10), 1), 50);
  const duration = (body.duration || "lifetime") as Duration;
  const note = body.note || "";
  const db = readDb();
  const created: string[] = [];
  for (let i = 0; i < count; i++) {
    const key = generateKeyString(duration);
    db.keys.unshift({
      id: uuid(),
      key,
      status: "unused",
      duration,
      note,
      createdBy: s.username,
      createdAt: new Date().toISOString(),
      hwid: null,
      claimedIp: null,
      activatedAt: null,
      expiresAt: null,
      banned: false,
    });
    created.push(key);
  }
  writeDb(db);
  addLog("generate_keys", `Generated ${count} key(s) (${duration})`, s.username);
  return NextResponse.json({ ok: true, keys: created });
}

export async function PATCH(req: NextRequest) {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, action } = await req.json();
  const db = readDb();
  const key = db.keys.find((k) => k.id === id);
  if (!key) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (action === "ban") {
    key.banned = true;
    key.status = "banned";
    addLog("ban_key", `Banned ${key.key}`, s.username);
  } else if (action === "unban") {
    key.banned = false;
    refreshKeyStatus(key);
    addLog("unban_key", `Unbanned ${key.key}`, s.username);
  } else if (action === "delete") {
    db.keys = db.keys.filter((k) => k.id !== id);
    addLog("delete_key", `Deleted ${key.key}`, s.username);
  } else if (action === "reset_hwid") {
    key.hwid = null;
    key.claimedIp = null;
    key.activatedAt = null;
    key.expiresAt = null;
    key.status = "unused";
    addLog("reset_hwid", `Reset HWID for ${key.key}`, s.username);
  }
  writeDb(db);
  return NextResponse.json({ ok: true });
}
