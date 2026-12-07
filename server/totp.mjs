import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const ALPH = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function toBase32(buf) {
  let bits = 0;
  let val = 0;
  let out = "";
  for (const b of buf) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPH[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) out += ALPH[(val << (5 - bits)) & 31];
  return out;
}

function fromBase32(s) {
  const clean = String(s || "")
    .toUpperCase()
    .replace(/=+$/g, "")
    .replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let val = 0;
  const out = [];
  for (const c of clean) {
    const i = ALPH.indexOf(c);
    if (i < 0) continue;
    val = (val << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function hotp(secret, counter) {
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac("sha1", fromBase32(secret)).update(buf).digest();
  const off = hmac[hmac.length - 1] & 0xf;
  const bin = ((hmac[off] & 0x7f) << 24) | (hmac[off + 1] << 16) | (hmac[off + 2] << 8) | hmac[off + 3];
  return String(bin % 1e6).padStart(6, "0");
}

export function newSecret() {
  return toBase32(randomBytes(20)).slice(0, 32);
}

export function otpauthUrl(secret, account, issuer) {
  const iss = encodeURIComponent(issuer || "Mağaza");
  const acc = encodeURIComponent(account || "admin");
  return `otpauth://totp/${iss}:${acc}?secret=${secret}&issuer=${iss}&digits=6&period=30`;
}

export function checkTotp(secret, code) {
  const want = String(code || "").replace(/\D/g, "").slice(-6).padStart(6, "0");
  if (!secret || want.length !== 6) return false;
  const n = Math.floor(Date.now() / 30000);
  for (const w of [0, -1, 1]) {
    const got = hotp(secret, n + w);
    try {
      if (timingSafeEqual(Buffer.from(got), Buffer.from(want))) return true;
    } catch {
      /* */
    }
  }
  return false;
}

export function backupCodes(n = 8) {
  return Array.from({ length: n }, () => randomBytes(4).toString("hex"));
}
