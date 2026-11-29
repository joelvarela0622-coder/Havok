import { NextRequest, NextResponse } from "next/server";
import { aesDecrypt, verifyRequestSig } from "@/lib/crypto";
import { readDb, readCheatBinary, refreshKeyStatus, writeDb } from "@/lib/db";

const CHUNK = 2 * 1024 * 1024;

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
    if (!plain) return NextResponse.json({ ok: false, error: "Decrypt failed" }, { status: 400 });
    const parsed = JSON.parse(plain);
    const keyStr = (parsed.key || "").trim();
    const hwid = (parsed.hwid || "").trim();
    const offset = parseInt(parsed.offset || "0", 10);

    const db = readDb();
    let key = db.keys.find((k) => k.key.toUpperCase() === keyStr.toUpperCase());
    if (!key) return NextResponse.json({ ok: false, error: "Invalid key" }, { status: 404 });
    key = refreshKeyStatus(key);
    writeDb(db);
    if (key.banned || key.status === "expired") {
      return NextResponse.json({ ok: false, error: "Access denied" }, { status: 403 });
    }
    if (key.hwid && hwid && key.hwid !== hwid) {
      return NextResponse.json({ ok: false, error: "HWID mismatch" }, { status: 403 });
    }

    const bin = readCheatBinary();
    if (!bin) return NextResponse.json({ ok: false, error: "No build" }, { status: 404 });
    if (offset < 0 || offset >= bin.length) {
      return NextResponse.json({ ok: false, error: "Bad offset" }, { status: 400 });
    }
    const slice = bin.subarray(offset, Math.min(offset + CHUNK, bin.length));
    const b64 = slice.toString("base64");
    return NextResponse.json({ ok: true, data: b64 });
  } catch {
    return NextResponse.json({ ok: false, error: "Server error" }, { status: 500 });
  }
}
