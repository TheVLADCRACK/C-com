// Web Push sans dépendance : chiffrement RFC 8291 (aes128gcm) et identification VAPID RFC 8292 (ES256), avec node:crypto.
import { createCipheriv, createECDH, createHmac, createPrivateKey, type ECDH, hkdfSync, randomBytes, sign } from "node:crypto";

export type PushSub = { endpoint: string; p256dh: string; auth: string };
const b64 = (b: Buffer) => b.toString("base64url"), raw = (s: string) => Buffer.from(s, "base64url");
const hkdf = (salt: Buffer, ikm: Buffer, info: Buffer | string, n: number) => Buffer.from(hkdfSync("sha256", ikm, salt, info, n));

/** Services de notification des navigateurs. Toute autre adresse est refusée : le serveur n'appelle jamais une adresse choisie par un visiteur. */
const HOSTS = /^(fcm\.googleapis\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
export function pushHost(endpoint: string): boolean {
  try { const u = new URL(endpoint); return u.protocol === "https:" && !u.port && !u.username && HOSTS.test(u.hostname); } catch { return false; }
}

/** Paire de clés du serveur, dérivée du secret de l'application : rien de plus à configurer. Changer TOKEN_SECRET oblige chaque appareil à se réabonner. */
export function vapidKeys(secret: string) {
  for (let i = 0; ; i++) {
    const d = createHmac("sha256", secret).update(`vapid:${i}`).digest(), ecdh = createECDH("prime256v1");
    try { ecdh.setPrivateKey(d); } catch { continue; } // hors de l'ordre de la courbe : presque impossible
    const pub = ecdh.getPublicKey();
    return { publicKey: b64(pub), key: createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "P-256", d: b64(d), x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)) } }) };
  }
}

export function vapidHeader(endpoint: string, secret: string, subject: string, now = Date.now()): string {
  const { publicKey, key } = vapidKeys(secret), json = (x: object) => b64(Buffer.from(JSON.stringify(x)));
  const token = `${json({ typ: "JWT", alg: "ES256" })}.${json({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  return `vapid t=${token}.${b64(sign("sha256", Buffer.from(token), { key, dsaEncoding: "ieee-p1363" }))}, k=${publicKey}`;
}

/** Corps chiffré pour un appareil. `salt` et `server` ne sont fixés que par les tests. */
export function encryptPush(text: string, sub: Pick<PushSub, "p256dh" | "auth">, salt = randomBytes(16), server?: ECDH): Buffer {
  const own = server ?? createECDH("prime256v1");
  if (!server) own.generateKeys();
  const client = raw(sub.p256dh), pub = own.getPublicKey();
  const ikm = hkdf(raw(sub.auth), own.computeSecret(client), Buffer.concat([Buffer.from("WebPush: info\0"), client, pub]), 32);
  const cipher = createCipheriv("aes-128-gcm", hkdf(salt, ikm, "Content-Encoding: aes128gcm\0", 16), hkdf(salt, ikm, "Content-Encoding: nonce\0", 12));
  const size = Buffer.alloc(4); size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([pub.length]), pub, cipher.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
}

/** Envoie une notification. `gone` : l'appareil s'est désabonné, son abonnement est à supprimer. */
export async function sendPush(sub: PushSub, payload: object, secret: string, subject: string): Promise<"ok" | "gone" | "failed"> {
  if (!pushHost(sub.endpoint)) return "gone";
  try {
    const r = await fetch(sub.endpoint, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000), body: new Uint8Array(encryptPush(JSON.stringify(payload), sub)),
      headers: { Authorization: vapidHeader(sub.endpoint, secret, subject), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" },
    });
    return r.ok ? "ok" : r.status === 404 || r.status === 410 ? "gone" : "failed";
  } catch { return "failed"; }
}
