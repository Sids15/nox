#!/usr/bin/env node
/**
 * Makes the "Secret Key" Supabase needs for Sign in with Apple: a JWT signed with your Apple key
 * (.p8). Runs entirely on this computer: the key file is read here and never sent anywhere.
 *
 *   node scripts/apple-client-secret.mjs <TEAM_ID> <KEY_ID> <SERVICES_ID> <path/to/AuthKey_XXXX.p8>
 *
 * Apple lets this secret live at most 6 months; this one is made to last 180 days. Put a reminder
 * in your calendar to make a new one before then, or Apple sign-in stops working.
 */
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";

const [teamId, keyId, servicesId, keyPath] = process.argv.slice(2);
if (!teamId || !keyId || !servicesId || !keyPath) {
  console.error("Usage: node scripts/apple-client-secret.mjs <TEAM_ID> <KEY_ID> <SERVICES_ID> <path/to/AuthKey.p8>");
  process.exit(1);
}

const b64url = (input) => Buffer.from(input).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const now = Math.floor(Date.now() / 1000);
const header = { alg: "ES256", kid: keyId, typ: "JWT" };
const payload = { iss: teamId, iat: now, exp: now + 180 * 24 * 60 * 60, aud: "https://appleid.apple.com", sub: servicesId };

const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
const key = createPrivateKey(readFileSync(keyPath, "utf8"));
const signature = sign("sha256", Buffer.from(unsigned), { key, dsaEncoding: "ieee-p1363" });

console.log(`${unsigned}.${b64url(signature)}`);
console.error(`\nValid until ${new Date((now + 180 * 24 * 60 * 60) * 1000).toDateString()} — set a reminder to make a new one before then.`);
