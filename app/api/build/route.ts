import { NextRequest, NextResponse } from "next/server";
import { readBuildBinary, readDb, writeDb, addLog } from "@/lib/db";

export const dynamic = "force-dynamic";

/* Public binary endpoint used by HavokLoader. The loader appends ?key=<key>
 * when it downloads, so every launch is logged here with the caller's IP. */
export async function GET(req: NextRequest) {
  const key = (req.nextUrl.searchParams.get("key") || "").trim().toUpperCase();
  const hwid = (req.nextUrl.searchParams.get("hwid") || "").trim().slice(0, 64);
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  if (key.startsWith("HAVOK-")) {
    addLog("key_use",
      `${key} used from ${ip}${hwid ? ` (hwid ${hwid})` : ""}`,
      "system");
    // Keep the user record up to date so the Users page shows the live IP.
    const db = readDb();
    const user = db.users.find((u) => u.key === key);
    if (user) {
      user.ip = ip;
      user.lastSeen = new Date().toISOString();
      user.logins += 1;
      if (hwid && !user.hwid) user.hwid = hwid;
      writeDb(db);
    }
  }

  const bin = readBuildBinary("cheat");
  if (!bin) {
    return NextResponse.json({ ok: false, error: "No AIO uploaded" }, { status: 404 });
  }
  const db = readDb();
  return new NextResponse(new Uint8Array(bin), {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": 'attachment; filename="HAVOK AIO.exe"',
      "X-Build-Version": db.cheat?.version || "1",
      "Cache-Control": "no-store",
    },
  });
}
