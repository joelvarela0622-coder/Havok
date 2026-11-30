import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { execFileSync } from "child_process";
const uuid = () => crypto.randomUUID();

export type KeyStatus = "active" | "banned" | "expired" | "unused";
export type Duration = "1d" | "3d" | "7d" | "30d" | "365d" | "lifetime";

export interface LicenseKey {
  id: string;
  key: string;
  status: KeyStatus;
  duration: Duration;
  note: string;
  createdBy: string;
  createdAt: string;
  hwid: string | null;
  claimedIp: string | null;
  activatedAt: string | null;
  expiresAt: string | null;
  banned: boolean;
}

export interface UserRecord {
  id: string;
  key: string;
  hwid: string;
  ip: string;
  firstSeen: string;
  lastSeen: string;
  logins: number;
}

export interface BannedIp {
  id: string;
  ip: string;
  reason: string;
  bannedBy: string;
  bannedAt: string;
}

export interface LogEntry {
  id: string;
  type: string;
  message: string;
  actor: string;
  createdAt: string;
}

export interface StaffUser {
  id: string;
  username: string;
  passwordHash: string;
  role: "admin" | "staff";
  createdAt: string;
}

export interface BuildFile {
  version: string;
  filename: string;
  size: number;
  uploadedAt: string;
  uploadedBy: string;
}

export interface BuildRecord extends BuildFile {
  kind: "cheat" | "driver";
}

export interface Database {
  keys: LicenseKey[];
  users: UserRecord[];
  bannedIps: BannedIp[];
  logs: LogEntry[];
  staff: StaffUser[];
  cheat: BuildFile | null;   // main exe (current)
  driver: BuildFile | null;  // driver (current)
  buildHistory: BuildRecord[]; // persistent upload changelog
}

const DATA_DIR =
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join("/tmp", "valk-key-auth-data")
    : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
const CHEAT_PATH = path.join(DATA_DIR, "cheat.bin");
const DRIVER_PATH = path.join(DATA_DIR, "driver.bin");

/* Durable storage. Vercel wipes /tmp on cold start, so when a GitHub token is
 * configured the database and uploaded builds are stored in the repo itself. */
const GH_TOKEN = process.env.GITHUB_TOKEN || "";
const GH_REPO  = process.env.GITHUB_REPO || "";
const GH_BRANCH = process.env.GITHUB_BRANCH || "main";
const GH_ON = () => !!(GH_TOKEN && GH_REPO);

function ghArgs(extra: string[]): string[] {
    return ["-sS", "-H", `Authorization: Bearer ${GH_TOKEN}`,
            "-H", "Accept: application/vnd.github+json", ...extra];
}

function ghRead(file: string): Buffer | null {
    if (!GH_ON()) return null;
    try {
        const url = `https://api.github.com/repos/${GH_REPO}/contents/data/${file}?ref=${GH_BRANCH}`;
        const out = execFileSync("curl", ghArgs([url]), { encoding: "utf8", timeout: 15000 });
        const j = JSON.parse(out);
        if (!j || !j.content) return null;
        return Buffer.from(String(j.content).replace(/\s/g, ""), "base64");
    } catch {
        return null;
    }
}

function ghWrite(file: string, buf: Buffer, message: string): boolean {
    if (!GH_ON()) return false;
    try {
        const url = `https://api.github.com/repos/${GH_REPO}/contents/data/${file}`;
        const raw = execFileSync("curl", ghArgs([url]), { encoding: "utf8", timeout: 15000 });
        const cur = JSON.parse(raw);
        const payload: any = { message, content: buf.toString("base64"), branch: GH_BRANCH };
        if (cur && cur.sha) payload.sha = cur.sha;
        execFileSync("curl", ghArgs(["-X", "PUT", "-H", "Content-Type: application/json",
                                     "-d", JSON.stringify(payload), url]),
                     { encoding: "utf8", timeout: 30000 });
        return true;
    } catch {
        return false;
    }
}

function ensure() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const adminHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || "ADMIN", 10);
    const db: Database = {
      keys: [],
      users: [],
      bannedIps: [],
      logs: [
        {
          id: uuid(),
          type: "system",
          message: "Database initialized",
          actor: "system",
          createdAt: new Date().toISOString(),
        },
      ],
      staff: [
        {
          id: uuid(),
          username: process.env.ADMIN_USER || "ADMIN",
          passwordHash: adminHash,
          role: "admin",
          createdAt: new Date().toISOString(),
        },
      ],
      cheat: null,
      driver: null,
      buildHistory: [],
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
  } else {
    // migrate older dbs
    const db = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
    let changed = false;
    if (!Array.isArray(db.bannedIps)) {
      db.bannedIps = [];
      changed = true;
    }
    if (db.driver === undefined) {
      db.driver = null;
      changed = true;
    }
    if (!Array.isArray(db.buildHistory)) {
      db.buildHistory = [];
      changed = true;
    }
    if (changed) fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
  }
}

export function readDb(): Database {
  const remote = ghRead("db.json");
  if (remote) {
    try {
      const db = JSON.parse(remote.toString("utf8")) as Database;
      if (!Array.isArray(db.bannedIps)) db.bannedIps = [];
      if (db.driver === undefined) db.driver = null;
      if (!Array.isArray(db.buildHistory)) db.buildHistory = [];
      return db;
    } catch { /* fall back to local copy */ }
  }
  ensure();
  const db = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  if (!Array.isArray(db.bannedIps)) db.bannedIps = [];
  if (db.driver === undefined) db.driver = null;
  if (!Array.isArray(db.buildHistory)) db.buildHistory = [];
  return db;
}

export function writeDb(db: Database) {
  ensure();
  const text = JSON.stringify(db, null, 2);
  fs.writeFileSync(DB_PATH, text);
  ghWrite("db.json", Buffer.from(text, "utf8"), "Update HAVOK auth database");
}

export function addLog(type: string, message: string, actor: string) {
  const db = readDb();
  db.logs.unshift({
    id: uuid(),
    type,
    message,
    actor,
    createdAt: new Date().toISOString(),
  });
  /* Keep a long audit trail. Old code trimmed at 500 entries, which erased
   * key logs within a day on an active site. Override with LOG_LIMIT if needed. */
  const logLimit = parseInt(process.env.LOG_LIMIT || "5000", 10) || 5000;
  if (db.logs.length > logLimit) db.logs = db.logs.slice(0, logLimit);
  writeDb(db);
}

/* HAVOK loader keys: the loader validates these offline with the same scheme.
 * 20-byte payload = duration(u32 BE) | nonce(u32 BE) | HMAC-SHA256(master,
 * "HAVOKv2|" + first 8 bytes)[0..12]. Displayed as base32 in 4-char groups. */
const KEY_MASTER = "HavokLoaderMasterKey#2026Tide!!";
const KEY_B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function keyMaster(): Buffer {
  const raw = Buffer.from(KEY_MASTER, "ascii");
  /* Loader reads 32 bytes: the 31-char string plus its NUL terminator,
   * each XOR 0x5A. The trailing byte is therefore 0x5A. */
  const out = Buffer.alloc(32);
  for (let i = 0; i < 32; ++i) out[i] = ((i < raw.length ? raw[i] : 0) ^ 0x5a) & 0xff;
  return out;
}

function keyB32(buf: Buffer): string {
  let acc = 0, bits = 0, s = "";
  for (const byte of buf) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 5) { bits -= 5; s += KEY_B32[(acc >>> bits) & 31]; }
  }
  if (bits) s += KEY_B32[(acc << (5 - bits)) & 31];
  return s;
}

export function generateKeyString(duration: Duration = "lifetime") {
  const days: Record<Duration, number> = {
    "1d": 1, "3d": 3, "7d": 7, "30d": 30, "365d": 365, lifetime: 36500,
  };
  const p = Buffer.alloc(20);
  p.writeUInt32BE(days[duration] || 36500, 0);
  crypto.randomFillSync(p.subarray(4, 8));
  const msg = Buffer.concat([Buffer.from("HAVOKv2|", "ascii"), p.subarray(0, 8)]);
  const mac = crypto.createHmac("sha256", keyMaster()).update(msg).digest();
  p.set(mac.subarray(0, 12), 8);
  const b32 = keyB32(p);
  const groups = b32.match(/.{1,4}/g) || [];
  return `HAVOK-${groups.join("-")}`;
}

export function durationToMs(d: Duration): number | null {
  if (d === "lifetime") return null;
  const day = 86400000;
  const map: Record<string, number> = {
    "1d": 1 * day,
    "3d": 3 * day,
    "7d": 7 * day,
    "30d": 30 * day,
    "365d": 365 * day,
  };
  return map[d] ?? day;
}

export function refreshKeyStatus(k: LicenseKey): LicenseKey {
  if (k.banned) {
    k.status = "banned";
    return k;
  }
  if (!k.activatedAt) {
    k.status = "unused";
    return k;
  }
  if (k.expiresAt && new Date(k.expiresAt).getTime() < Date.now()) {
    k.status = "expired";
    return k;
  }
  k.status = "active";
  return k;
}

export function isIpBanned(ip: string): BannedIp | null {
  if (!ip || ip === "unknown") return null;
  const db = readDb();
  return db.bannedIps.find((b) => b.ip === ip) || null;
}

export function getStats() {
  const db = readDb();
  db.keys.forEach((k) => refreshKeyStatus(k));
  writeDb(db);
  const keys = db.keys;
  return {
    total: keys.length,
    active: keys.filter((k) => k.status === "active").length,
    unused: keys.filter((k) => k.status === "unused").length,
    banned: keys.filter((k) => k.status === "banned").length,
    expired: keys.filter((k) => k.status === "expired").length,
    lifetime: keys.filter((k) => k.duration === "lifetime").length,
    bannedIps: (db.bannedIps || []).length,
    staff: db.staff.length,
  };
}

export function saveBuild(
  kind: "cheat" | "driver",
  buf: Buffer,
  version: string,
  filename: string,
  uploadedBy: string
) {
  ensure();
  const filePath = kind === "cheat" ? CHEAT_PATH : DRIVER_PATH;
  fs.writeFileSync(filePath, buf);
  ghWrite(kind === "cheat" ? "cheat.bin" : "driver.bin", buf,
          `Upload ${kind} v${version}`);
  const db = readDb();
  const meta: BuildFile = {
    version,
    filename,
    size: buf.length,
    uploadedAt: new Date().toISOString(),
    uploadedBy,
  };
  if (kind === "cheat") db.cheat = meta;
  else db.driver = meta;
  /* Current build is overwritten by design, but keep the upload history so
   * versions do not silently disappear after the next upload. */
  if (!Array.isArray(db.buildHistory)) db.buildHistory = [];
  db.buildHistory.unshift({ ...meta, kind });
  if (db.buildHistory.length > 50) db.buildHistory = db.buildHistory.slice(0, 50);
  writeDb(db);
  addLog("upload", `Uploaded ${kind} v${version} (${buf.length} bytes) — ${filename}`, uploadedBy);
}

export function readBuildBinary(kind: "cheat" | "driver"): Buffer | null {
  const file = kind === "cheat" ? "cheat.bin" : "driver.bin";
  const remote = ghRead(file);
  if (remote) return remote;
  const filePath = kind === "cheat" ? CHEAT_PATH : DRIVER_PATH;
  if (!fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath);
}

// legacy aliases
export function saveCheatBinary(buf: Buffer, version: string, filename: string, uploadedBy: string) {
  saveBuild("cheat", buf, version, filename, uploadedBy);
}
export function readCheatBinary(): Buffer | null {
  return readBuildBinary("cheat");
}
