import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const SECRET = new TextEncoder().encode(
  process.env.SESSION_SECRET || "odin-key-auth-change-me-in-production-32chars"
);

export async function createSession(username: string, role: string) {
  const token = await new SignJWT({ username, role })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(SECRET);
  cookies().set("odin_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function getSession(): Promise<{ username: string; role: string } | null> {
  const token = cookies().get("odin_session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return {
      username: String(payload.username),
      role: String(payload.role),
    };
  } catch {
    return null;
  }
}

export async function destroySession() {
  cookies().set("odin_session", "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s) return null;
  return s;
}
