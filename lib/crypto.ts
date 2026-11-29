import crypto from "crypto";

// Must match loader keys
export const AES_KEY = process.env.ODIN_AES_KEY || "odin_aes_k9x2m7q4p8w3r6t1z5v8n3c6b9d2f5a7";
export const HMAC_KEY = process.env.ODIN_HMAC_KEY || "odin_hmac_k9x2m7q4p8w3r6t1z5v8n3c6b9d2f5a7";

function key32(key: string): Buffer {
  const buf = Buffer.alloc(32, 0);
  Buffer.from(key, "utf8").copy(buf);
  return buf;
}

/** Encrypt → "iv_hex:encrypted_hex" (loader format) */
export function aesEncrypt(plaintext: string, key = AES_KEY): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", key32(key), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}:${enc.toString("hex")}`;
}

/** Decrypt from "iv_hex:encrypted_hex" */
export function aesDecrypt(ciphertext: string, key = AES_KEY): string {
  const parts = ciphertext.split(":");
  if (parts.length !== 2) return "";
  try {
    const iv = Buffer.from(parts[0], "hex");
    const data = Buffer.from(parts[1], "hex");
    const decipher = crypto.createDecipheriv("aes-256-cbc", key32(key), iv);
    const dec = Buffer.concat([decipher.update(data), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    return "";
  }
}

export function hmacSha256(data: string, key = HMAC_KEY): string {
  return crypto.createHmac("sha256", key).update(data).digest("hex");
}

export function verifyRequestSig(
  body: string,
  ts: string | null,
  nonce: string | null,
  sig: string | null
): boolean {
  if (!ts || !nonce || !sig) return false;
  const now = Date.now();
  const t = parseInt(ts, 10);
  if (isNaN(t) || Math.abs(now - t) > 5 * 60 * 1000) return false;
  const expected = hmacSha256(`${ts}:${nonce}:${body}`);
  return expected === sig.toLowerCase() || expected === sig;
}

export function encryptResponse(obj: object): { ok: boolean; data: string } {
  return { ok: true, data: aesEncrypt(JSON.stringify(obj)) };
}
