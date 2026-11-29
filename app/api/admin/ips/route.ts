import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { requireAdmin } from "@/lib/session";
import { readDb, writeDb, addLog } from "@/lib/db";

const uuid = () => crypto.randomUUID();

export async function GET() {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  // unique IPs seen from users + key claims
  const seen = new Map<string, { ip: string; lastSeen: string; keys: string[]; logins: number }>();
  for (const u of db.users) {
    if (!u.ip || u.ip === "unknown") continue;
    const cur = seen.get(u.ip) || { ip: u.ip, lastSeen: u.lastSeen, keys: [], logins: 0 };
    cur.logins += u.logins;
    if (u.key && !cur.keys.includes(u.key)) cur.keys.push(u.key);
    if (new Date(u.lastSeen) > new Date(cur.lastSeen)) cur.lastSeen = u.lastSeen;
    seen.set(u.ip, cur);
  }
  for (const k of db.keys) {
    if (!k.claimedIp || k.claimedIp === "unknown") continue;
    const cur = seen.get(k.claimedIp) || {
      ip: k.claimedIp,
      lastSeen: k.activatedAt || k.createdAt,
      keys: [],
      logins: 0,
    };
    if (k.key && !cur.keys.includes(k.key)) cur.keys.push(k.key);
    seen.set(k.claimedIp, cur);
  }
  return NextResponse.json({
    ok: true,
    banned: db.bannedIps || [],
    seen: Array.from(seen.values()).sort(
      (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
    ),
  });
}

export async function POST(req: NextRequest) {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { ip, reason } = await req.json();
  const clean = String(ip || "").trim();
  if (!clean) return NextResponse.json({ error: "IP required" }, { status: 400 });
  const db = readDb();
  if (!db.bannedIps) db.bannedIps = [];
  if (db.bannedIps.some((b) => b.ip === clean)) {
    return NextResponse.json({ error: "Already banned" }, { status: 400 });
  }
  db.bannedIps.unshift({
    id: uuid(),
    ip: clean,
    reason: reason || "",
    bannedBy: s.username,
    bannedAt: new Date().toISOString(),
  });
  writeDb(db);
  addLog("ip_ban", `Banned IP ${clean}${reason ? ` (${reason})` : ""}`, s.username);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, ip } = await req.json();
  const db = readDb();
  const before = (db.bannedIps || []).length;
  db.bannedIps = (db.bannedIps || []).filter((b) => b.id !== id && b.ip !== ip);
  writeDb(db);
  addLog("ip_unban", `Unbanned IP ${ip || id}`, s.username);
  return NextResponse.json({ ok: true, removed: before - db.bannedIps.length });
}
