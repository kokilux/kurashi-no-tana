import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { SessionUser } from "./types";

const DEFAULT_FALLBACK_SECRET = "kurashi-no-tana-local-dev-secret-change-in-prod-2026";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function getSecretMaterial(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.BLOB_READ_WRITE_TOKEN ||
    DEFAULT_FALLBACK_SECRET
  );
}

function deriveKey(purpose: string): Buffer {
  return createHash("sha256")
    .update(`${purpose}:${getSecretMaterial()}`)
    .digest();
}

export function hashPassword(rawPassword: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(rawPassword, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(rawPassword: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, expectedHex] = parts;
  const actual = scryptSync(rawPassword, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

interface SessionPayload {
  sub: number;
  email: string;
  name: string;
  role: SessionUser["role"];
  exp: number;
}

export function createSessionToken(user: SessionUser, ttlMs = SESSION_TTL_MS): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", deriveKey("session"))
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0 || dotIndex === token.length - 1) return null;

  const encoded = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);
  const expectedSig = createHmac("sha256", deriveKey("session"))
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed || typeof parsed.sub !== "number" || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() > parsed.exp) {
      return null;
    }
    return {
      id: parsed.sub,
      email: parsed.email,
      name: parsed.name,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

const ENCRYPTED_MAGIC = Buffer.from("KRSH1", "ascii");

export function encryptStoreJson(json: string): Buffer {
  const key = deriveKey("blob-store-aes256gcm");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([ENCRYPTED_MAGIC, iv, authTag, ciphertext]);
}

export function decryptStoreJson(payload: Buffer): string {
  if (
    payload.length < ENCRYPTED_MAGIC.length + 12 + 16 ||
    !payload.subarray(0, ENCRYPTED_MAGIC.length).equals(ENCRYPTED_MAGIC)
  ) {
    // Fallback if plain UTF-8 JSON was ever stored
    return payload.toString("utf8");
  }
  const key = deriveKey("blob-store-aes256gcm");
  const ivStart = ENCRYPTED_MAGIC.length;
  const tagStart = ivStart + 12;
  const dataStart = tagStart + 16;

  const iv = payload.subarray(ivStart, tagStart);
  const authTag = payload.subarray(tagStart, dataStart);
  const ciphertext = payload.subarray(dataStart);

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}
