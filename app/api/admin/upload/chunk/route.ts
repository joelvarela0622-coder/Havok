import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireAdmin } from "@/lib/session";
import { saveBuild } from "@/lib/db";

const CHUNK_LIMIT = 512 * 1024;
const DATA_DIR =
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join("/tmp", "valk-key-auth-data")
    : path.join(process.cwd(), "data");

/* Chunked upload: each request carries at most 512 KB, so a ~5 MB AIO stays
 * under Vercel's serverless request body limit. */
export async function POST(req: NextRequest) {
  const s = await requireAdmin();
  if (!s) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const id = (req.headers.get("x-upload-id") || "").replace(/[^A-Za-z0-9_-]/g, "");
  const offset = parseInt(req.headers.get("x-offset") || "0", 10);
  const total = parseInt(req.headers.get("x-total") || "0", 10);
  const name = req.headers.get("x-name") || "HAVOK AIO.exe";
  const version = req.headers.get("x-version") || "1.0.0";
  const kind = req.headers.get("x-kind") === "driver" ? "driver" : "cheat";
  if (!id || !Number.isFinite(offset) || !Number.isFinite(total) || total <= 0) {
    return NextResponse.json({ ok: false, error: "Bad chunk headers" }, { status: 400 });
  }

  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > CHUNK_LIMIT) {
    return NextResponse.json({ ok: false, error: "Chunk too large" }, { status: 413 });
  }

  const dir = path.join(DATA_DIR, "chunks");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const part = path.join(dir, `${id}.${offset}`);
  fs.writeFileSync(part, buf);

  const received = fs.readdirSync(dir).filter((f) => f.startsWith(`${id}.`)).length;
  const expected = Math.ceil(total / CHUNK_LIMIT);
  if (received < expected) {
    return NextResponse.json({ ok: true, done: false, received, expected });
  }

  const parts = fs.readdirSync(dir).filter((f) => f.startsWith(`${id}.`))
    .sort((a, b) => parseInt(a.split(".").pop() || "0", 10) - parseInt(b.split(".").pop() || "0", 10));
  const full = Buffer.concat(parts.map((p) => fs.readFileSync(path.join(dir, p))));
  if (full.length !== total) {
    return NextResponse.json({ ok: false, error: "Size mismatch" }, { status: 400 });
  }
  saveBuild(kind, full, version, name, s.username);
  for (const p of parts) fs.unlinkSync(path.join(dir, p));
  return NextResponse.json({ ok: true, done: true, size: full.length });
}
