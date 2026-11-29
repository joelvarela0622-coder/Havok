import { NextResponse } from "next/server";
import { destroySession, getSession } from "@/lib/session";
import { addLog } from "@/lib/db";

export async function POST() {
  const s = await getSession();
  if (s) addLog("logout", "logout", s.username);
  await destroySession();
  return NextResponse.json({ ok: true });
}
