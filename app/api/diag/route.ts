import { NextResponse } from "next/server";
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

/* Temporary deployment diagnostic: confirms the serverless function can see
 * the GitHub variables and the curl binary used for durable storage. */
export async function GET() {
  let curl = "unknown";
  try {
    const out = execFileSync("curl", ["--version"], { encoding: "utf8", timeout: 5000 });
    curl = String(out).split("\n")[0];
  } catch (e: any) {
    curl = "ERROR: " + (e?.message || String(e));
  }
  const dir = process.env.VERCEL
    ? path.join("/tmp", "valk-key-auth-data")
    : path.join(process.cwd(), "data");
  return NextResponse.json({
    ok: true,
    build: "diag-2",
    githubTokenSet: !!process.env.GITHUB_TOKEN,
    githubRepo: process.env.GITHUB_REPO || "",
    githubBranch: process.env.GITHUB_BRANCH || "main",
    logLimit: process.env.LOG_LIMIT || "",
    curl,
    dataDir: dir,
    dbExists: fs.existsSync(path.join(dir, "db.json")),
    cheatExists: fs.existsSync(path.join(dir, "cheat.bin")),
  });
}

