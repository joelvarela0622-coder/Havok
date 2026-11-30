import { NextResponse } from "next/server";
import { readBuildBinary, readDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/* Public binary endpoint used by HavokLoader. Upload the AIO on the dashboard
 * (cheat slot) and the loader will silently download this on a valid key. */
export async function GET() {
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
