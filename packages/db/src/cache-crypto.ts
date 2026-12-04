import { gcm } from "@noble/ciphers/aes.js";
import { bytesToUtf8, utf8ToBytes } from "@noble/ciphers/utils.js";

/**
 * Encryption for the offline cache on phones: AES-256-GCM (an authenticated cipher, so a tampered
 * or corrupted blob fails to open instead of reading back as garbage). Pure functions — the key and
 * the random nonce are passed in — so they're unit-tested without a device.
 *
 * Stored form: "v1:" + base64(nonce) + ":" + base64(ciphertext). Anything without the prefix is a
 * cache written before encryption existed.
 */
const PREFIX = "v1:";

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!, b = bytes[i + 1], c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]! + (b === undefined ? "=" : B64[(n >> 6) & 63]!) + (c === undefined ? "=" : B64[n & 63]!);
  }
  return out;
}

export function fromBase64(s: string): Uint8Array {
  const clean = s.replace(/=+$/, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0, value = 0, at = 0;
  for (const ch of clean) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error("bad base64");
    value = (value << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at++] = (value >> bits) & 255;
    }
  }
  return out.subarray(0, at);
}

export function isSealed(stored: string): boolean {
  return stored.startsWith(PREFIX);
}

export function seal(key: Uint8Array, nonce: Uint8Array, plain: string): string {
  const ct = gcm(key, nonce).encrypt(utf8ToBytes(plain));
  return `${PREFIX}${toBase64(nonce)}:${toBase64(ct)}`;
}

/** Throws if the blob was changed, cut short, or sealed with another key. */
export function open(key: Uint8Array, stored: string): string {
  const [nonce, ct] = stored.slice(PREFIX.length).split(":");
  if (!nonce || !ct) throw new Error("bad sealed value");
  return bytesToUtf8(gcm(key, fromBase64(nonce)).decrypt(fromBase64(ct)));
}
