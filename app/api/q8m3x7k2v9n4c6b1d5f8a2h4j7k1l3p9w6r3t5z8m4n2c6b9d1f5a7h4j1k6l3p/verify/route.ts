import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  aesDecrypt,
  verifyRequestSig,
  encryptResponse,
} from "@/lib/crypto";
import {
  readDb,
  writeDb,
  addLog,
  refreshKeyStatus,
  durationToMs,
  isIpBanned,
} from "@/lib/db";

const uuid = () => crypto.randomUUID();

export async function POST(req: NextRequest) {
  try {
    const body = await req.text();
    const ts = req.headers.get("x-odin-ts");
    const nonce = req.headers.get("x-odin-nonce");
    const sig = req.headers.get("x-odin-sig");

    if (!verifyRequestSig(body, ts, nonce, sig)) {
      return NextResponse.json({ ok: false, error: "Bad signature" }, { status: 403 });
    }

    const plain = aesDecrypt(body);
    if (!plain) {
      return NextResponse.json({ ok: false, error: "Decrypt failed" }, { status: 400 });
    }

    let parsed: { key?: string; hwid?: string };
    try {
      parsed = JSON.parse(plain);
    } catch {
      return NextResponse.json({ ok: false, error: "Bad payload" }, { status: 400 });
    }

    const keyStr = (parsed.key || "").trim();
    const hwid = (parsed.hwid || "").trim();
    if (!keyStr) {
      return NextResponse.json({ ok: false, error: "Invalid key" }, { status: 404 });
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    const banned = isIpBanned(ip);
    if (banned) {
      addLog("auth_fail", `Blocked banned IP ${ip}`, "system");
      return NextResponse.json(
        encryptResponse({ ok: false, error: "IP banned" }),
        { status: 403 }
      );
    }

    const db = readDb();
    let key = db.keys.find((k) => k.key.toUpperCase() === keyStr.toUpperCase());
    if (!key) {
      addLog("auth_fail", `Invalid key attempt from ${ip}`, "system");
      return NextResponse.json({ ok: false, error: "Invalid key" }, { status: 404 });
    }

    key = refreshKeyStatus(key);
    if (key.banned || key.status === "banned") {
      addLog("auth_fail", `Banned key ${key.key} attempted from ${ip}`, "system");
      const enc = encryptResponse({ ok: false, error: "Key banned" });
      return NextResponse.json(enc, { status: 403 });
    }
    if (key.status === "expired") {
      addLog("auth_fail", `Expired key ${key.key} attempted from ${ip}`, "system");
      const enc = encryptResponse({ ok: false, error: "Key expired" });
      return NextResponse.json(enc, { status: 403 });
    }

    // First activation
    if (!key.activatedAt) {
      addLog("key_activate", `${key.key} first activated from ${ip}`, "system");
      key.activatedAt = new Date().toISOString();
      key.hwid = hwid || null;
      key.claimedIp = ip;
      const ms = durationToMs(key.duration);
      key.expiresAt = ms ? new Date(Date.now() + ms).toISOString() : null;
      key.status = "active";
    } else if (key.hwid && hwid && key.hwid !== hwid) {
      const enc = encryptResponse({ ok: false, error: "HWID mismatch" });
      addLog("auth_fail", `HWID mismatch for ${key.key} from ${ip}`, "system");
      writeDb(db);
      return NextResponse.json(enc, { status: 403 });
    } else if (!key.hwid && hwid) {
      key.hwid = hwid;
      key.claimedIp = ip;
    }

    // Upsert user
    let user = db.users.find((u) => u.key === key!.key && u.hwid === (hwid || key!.hwid || ""));
    if (!user) {
      user = {
        id: uuid(),
        key: key.key,
        hwid: hwid || key.hwid || "",
        ip,
        firstSeen: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
        logins: 1,
      };
      db.users.unshift(user);
    } else {
      user.lastSeen = new Date().toISOString();
      user.ip = ip;
      user.logins += 1;
    }

    writeDb(db);
    addLog("auth_success", `${key.key} verified from ${ip} (hwid ${hwid || key.hwid || "unknown"})`, "system");

    let daysRemaining = -1;
    if (key.expiresAt) {
      daysRemaining = Math.max(
        0,
        Math.ceil((new Date(key.expiresAt).getTime() - Date.now()) / 86400000)
      );
    }

    const payload = {
      ok: true,
      expires_at: key.expiresAt || "lifetime",
      days_remaining: key.duration === "lifetime" ? -1 : daysRemaining,
    };
    return NextResponse.json(encryptResponse(payload));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "Server error" }, { status: 500 });
  }
}
