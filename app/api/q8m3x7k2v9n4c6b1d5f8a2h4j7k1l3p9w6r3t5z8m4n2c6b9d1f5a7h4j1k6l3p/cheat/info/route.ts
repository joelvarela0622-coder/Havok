import { NextRequest, NextResponse } from "next/server";
import { aesDecrypt, verifyRequestSig, encryptResponse } from "@/lib/crypto";
import { readDb, refreshKeyStatus, writeDb } from "@/lib/db";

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

    const db = readDb();
    let key = db.keys.find((k) => k.key.toUpperCase() === keyStr.toUpperCase());
    if (!key) return NextResponse.json({ ok: false, error: "Invalid key" }, { status: 404 });
    key = refreshKeyStatus(key);
    writeDb(db);
    if (key.banned || key.status === "expired") {
      return NextResponse.json(encryptResponse({ ok: false, error: "Access denied" }), {
        status: 403,
      });
    }
    if (key.hwid && hwid && key.hwid !== hwid) {
      return NextResponse.json(encryptResponse({ ok: false, error: "HWID mismatch" }), {
        status: 403,
      });
    }
    if (!db.cheat) {
      return NextResponse.json(encryptResponse({ ok: false, error: "No build uploaded" }), {
        status: 404,
      });
    }
    return NextResponse.json(
      encryptResponse({
        ok: true,
        size: db.cheat.size,
        version: db.cheat.version,
      })
    );
  } catch {
    return NextResponse.json({ ok: false, error: "Server error" }, { status: 500 });
  }
}
