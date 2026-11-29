import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { readDb, addLog } from "@/lib/db";
import { createSession } from "@/lib/session";

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();
    if (!username || !password) {
      return NextResponse.json({ ok: false, error: "Missing credentials" }, { status: 400 });
    }
    const db = readDb();
    const user = db.staff.find(
      (s) => s.username.toLowerCase() === String(username).toLowerCase()
    );
    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      addLog("login_fail", `Failed login for ${username}`, username);
      return NextResponse.json({ ok: false, error: "Invalid credentials" }, { status: 401 });
    }
    await createSession(user.username, user.role);
    addLog("login", `login`, user.username);
    return NextResponse.json({ ok: true, username: user.username, role: user.role });
  } catch {
    return NextResponse.json({ ok: false, error: "Server error" }, { status: 500 });
  }
}
