import "server-only";
import { z } from "zod";
import { env } from "@/lib/env";
import { type PayMethod, type ProviderId } from "@/lib/payment";
import { hmacHex, safeEqual } from "@/lib/security";

/**
 * Prestataires de paiement (page hébergée) : seul fichier qui appelle leurs API. Fiches : docs/paiements.
 * Chacun sait créer une page de paiement, relire un paiement, vérifier un webhook et dire s'il répond.
 */
export type CheckoutInput = { amount: number; externalId: string; description: string; returnUrl: string; webhookUrl: string; country: string; method: Exclude<PayMethod, "cod">; customer: { name: string; email: string; phone: string } };
/** `outage` : le prestataire est en cause (réseau, 5xx, clé, maintenance) et doit être écarté un moment. */
export type Checkout = { ok: true; id: string; url: string } | { ok: false; outage: boolean; message: string };
export type Remote = { state: "paid" | "failed" | "pending"; amount?: number; currency?: string; net?: number; reference?: string };

export type Provider = {
  id: ProviderId; label: string; countries: string[]; methods: PayMethod[]; keys: string[]; secretKey: string; events: string;
  configured: () => boolean; live: () => boolean;
  create: (i: CheckoutInput) => Promise<Checkout>;
  read: (id: string) => Promise<Remote | null>;
  ping: () => Promise<boolean>;
  verify: (raw: string, h: Headers, secret?: string, now?: number) => boolean;
};

type Json = Record<string, unknown>;
const obj = (x: unknown): Json => (x && typeof x === "object" && !Array.isArray(x) ? (x as Json) : {});
const str = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "");
const int = (x: unknown) => (x === undefined || x === null || x === "" || Number.isNaN(Number(x)) ? undefined : Math.round(Number(x)));
const https = z.url({ protocol: /^https$/ });

async function call(url: string, headers: Record<string, string>, body?: Json): Promise<{ status: number; data: Json }> {
  const res = await fetch(url, {
    method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", Accept: "application/json", ...headers }, body: body && JSON.stringify(body),
    // Court à dessein : au-delà, on passe au prestataire suivant sans faire attendre le client.
    signal: AbortSignal.timeout(7_000), cache: "no-store",
  });
  return { status: res.status, data: obj(await res.json().catch(() => ({}))) };
}

/** Motif d'un refus, sans clé ni donnée client. */
function refused(status: number, d: Json): Checkout {
  const e = obj(d.error), errs = obj(d.errors);
  const code = str(errs.code) || str(e.code) || str(d.code);
  const message = str(e.message) || str(d.message) || (Array.isArray(d.message) ? d.message.map(str).join(", ") : "");
  return { ok: false, outage: status >= 500 || [401, 403, 404, 408, 429].includes(status) || /MAINTENANCE|DISABLED|SUSPENDED|LIMIT|UNAVAILABLE/.test(code), message: [status, code, message].filter(Boolean).join(" ").slice(0, 200) };
}
const opened = (status: number, d: Json, id: string, url: string): Checkout =>
  status >= 200 && status < 300 && id && https.safeParse(url).success ? { ok: true, id, url } : refused(status, d);

/** HMAC-SHA256 de « horodatage.corps brut », refusé au-delà de 5 minutes d'écart. */
function signed(raw: string, ts: string, signatures: string[], secret: string, now: number) {
  if (!secret || !/^\d{9,11}$/.test(ts) || Math.abs(now / 1000 - Number(ts)) > 300) return false;
  const expected = hmacHex(secret, `${ts}.${raw}`);
  return signatures.some((s) => safeEqual(expected, s.trim().toLowerCase()));
}
const headerSigned = (secretOf: () => string) => (raw: string, h: Headers, secret = secretOf(), now = Date.now()) =>
  signed(raw, h.get("x-webhook-timestamp") ?? "", [h.get("x-webhook-signature") ?? ""], secret, now);

/**
 * GeniusPay signe `json_encode` (PHP) de son message, pas forcément les octets envoyés : « / » et les accents peuvent y être écrits autrement.
 * On essaie donc les écritures équivalentes du même corps ; toutes exigent le secret, et le contenu reste le même.
 */
export function jsonForms(raw: string): string[] {
  const ascii = (s: string) => s.replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  // Chaînes réécrites une à une ; nombres laissés tels quels, car JSON.parse perdrait « 10000.0 ».
  const compact = raw.match(/"(?:[^"\\]|\\.)*"|[^\s"]+/g);
  if (!compact) return [raw];
  try {
    JSON.parse(raw);
    const plain = compact.map((t) => (t[0] === '"' ? JSON.stringify(JSON.parse(t)) : t)).join("");
    const slashed = plain.replaceAll("/", "\\/");
    return [...new Set([raw, ascii(slashed), slashed, ascii(plain), plain, JSON.stringify(JSON.parse(raw))])];
  } catch { return [raw]; } // corps illisible : seule la signature exacte est essayée
}

const seb = () => { const e = env(); return { url: e.SEBPAY_PUBLIC_KEY.startsWith("pk_live_") ? "https://newapi.sebpay.bj/api/v1" : "https://api.sandbox.sebpay.bj/api/v1", h: { "X-Public-Key": e.SEBPAY_PUBLIC_KEY, "X-Secret-Key": e.SEBPAY_SECRET_KEY } }; };
const sas = () => { const k = env().SASPAY_API_KEY; return { url: k.startsWith("sk_live_") ? "https://api.saspay.me/api/v1" : "https://sandbox-api.saspay.me/api/v1", h: { Authorization: `Bearer ${k}` } }; };
const gen = () => { const e = env(); return { url: "https://geniuspay.ci/api/v1/merchant", h: { "X-API-Key": e.GENIUSPAY_API_KEY, "X-API-Secret": e.GENIUSPAY_API_SECRET } }; };

const sebpay: Provider = {
  id: "sebpay", label: "SebPay", methods: ["mobile_money", "card"], keys: ["SEBPAY_PUBLIC_KEY", "SEBPAY_SECRET_KEY"], secretKey: "SEBPAY_WEBHOOK_SECRET", events: "Aucun : l'adresse est envoyée à chaque paiement.",
  countries: ["BJ", "CI", "SN", "CM", "GH", "NG", "BF", "RW", "UG", "CG", "GA", "GN", "ML", "TZ", "CD", "NE", "TG", "GW", "TD"],
  configured: () => Boolean(env().SEBPAY_PUBLIC_KEY && env().SEBPAY_SECRET_KEY), live: () => env().SEBPAY_PUBLIC_KEY.startsWith("pk_live_"),
  async create(i) {
    const { url, h } = seb();
    const { status, data } = await call(`${url}/checkout/sessions`, h, {
      amount: i.amount, currency: "XAF", redirect_url: i.returnUrl, cancel_url: i.returnUrl, external_reference: i.externalId, description: i.description,
      customer_name: i.customer.name, customer_email: i.customer.email, customer_phone: i.customer.phone, ...(i.webhookUrl.startsWith("https:") && { callback_url: i.webhookUrl }),
    });
    const d = obj(data.data);
    return opened(status, data, str(d.id), str(d.checkout_url));
  },
  async read(id) {
    const { url, h } = seb();
    const { status, data } = await call(`${url}/checkout/sessions/${encodeURIComponent(id)}`, h);
    if (status !== 200) return null;
    const d = obj(data.data), paid = d.transaction_status === "approved";
    // « rejected » laisse la page ouverte : le client peut réessayer, seule l'expiration clôt le paiement.
    return { state: paid ? "paid" : d.status === "expired" ? "failed" : "pending", amount: int(d.amount), currency: str(d.currency) || undefined, net: int(d.net_amount), reference: str(d.transaction_reference) || str(d.id) };
  },
  async ping() { const { url, h } = seb(); return (await call(`${url}/operators?country=CM`, h)).status === 200; },
  verify(raw, h, secret = env().SEBPAY_WEBHOOK_SECRET, now = Date.now()) {
    const parts = (h.get("x-sebpay-webhook-signature") ?? "").split(",").map((p) => p.trim().split("="));
    return signed(raw, parts.find(([k]) => k === "t")?.[1] ?? "", parts.filter(([k]) => k === "v1").map(([, v]) => v ?? ""), secret, now);
  },
};

const saspay: Provider = {
  id: "saspay", label: "SasPay", methods: ["mobile_money", "card"], keys: ["SASPAY_API_KEY"], secretKey: "SASPAY_WEBHOOK_SECRET", events: "transaction.success",
  countries: ["BF", "BJ", "CD", "CI", "CM", "GH", "GN", "KE", "ML", "MW", "NE", "NG", "RW", "SN", "TG", "TZ", "UG", "ZM"],
  configured: () => Boolean(env().SASPAY_API_KEY), live: () => env().SASPAY_API_KEY.startsWith("sk_live_"),
  async create(i) {
    const { url, h } = sas();
    const { status, data } = await call(`${url}/checkout-sessions/`, h, {
      amount: i.amount.toFixed(2), currency: "XAF", country: i.country, description: i.description, customer_name: i.customer.name, customer_email: i.customer.email, customer_phone: i.customer.phone,
      return_url: i.returnUrl, metadata: { external_id: i.externalId }, expires_at: new Date(Date.now() + 2 * 3600_000).toISOString(),
    });
    return opened(status, data, str(data.id), str(data.checkout_url));
  },
  async read(id) {
    const { url, h } = sas(), at = `${url}/checkout-sessions/${encodeURIComponent(id)}/`;
    const { status, data } = await call(`${at}status/`, h);
    if (status !== 200) return null;
    if (data.status === "PAID" && data.transaction_status === "SUCCESS") {
      const full = await call(at, h);
      return full.status === 200 ? { state: "paid", amount: int(full.data.amount), currency: str(full.data.currency), reference: str(data.transaction_reference) } : null;
    }
    return { state: /^(EXPIRED|CANCELL?ED|FAILED)$/.test(str(data.status)) ? "failed" : "pending" };
  },
  async ping() { const { url, h } = sas(); return (await call(`${url}/checkout-sessions/`, h)).status === 200; },
  verify: headerSigned(() => env().SASPAY_WEBHOOK_SECRET),
};

const geniuspay: Provider = {
  id: "geniuspay", label: "GeniusPay", methods: ["mobile_money", "card"], keys: ["GENIUSPAY_API_KEY", "GENIUSPAY_API_SECRET"], secretKey: "GENIUSPAY_WEBHOOK_SECRET", events: "payment.success, payment.failed, payment.cancelled, payment.expired",
  countries: ["BJ", "CM", "CI", "CD", "GA", "KE", "CG", "RW", "SN", "SL", "UG", "ZM", "ML", "BF", "TG", "NE", "GW", "GH", "NG"],
  configured: () => Boolean(env().GENIUSPAY_API_KEY && env().GENIUSPAY_API_SECRET), live: () => env().GENIUSPAY_API_KEY.startsWith("pk_live_"),
  async create(i) {
    const { url, h } = gen();
    // XAF refusé par cette route : le franc CFA d'Afrique de l'Ouest a exactement la même valeur.
    const { status, data } = await call(`${url}/payments`, h, {
      amount: i.amount, currency: "XOF", description: i.description, success_url: i.returnUrl, error_url: i.returnUrl, metadata: { external_id: i.externalId },
      customer: { name: i.customer.name, email: i.customer.email, phone: `+${i.customer.phone}`, country: i.country }, ...(i.method === "card" && { payment_method: "card" }),
    });
    const d = obj(data.data);
    return opened(status, data, str(d.reference), str(d.checkout_url) || str(d.payment_url));
  },
  async read(id) {
    const { url, h } = gen();
    const { status, data } = await call(`${url}/payments/${encodeURIComponent(id)}`, h);
    if (status !== 200) return null;
    const d = obj(data.data), s = str(d.status);
    return { state: s === "completed" ? "paid" : /^(failed|expired|cancelled)$/.test(s) ? "failed" : "pending", amount: int(d.amount), currency: str(d.currency) || undefined, net: int(d.net_amount), reference: str(d.reference) };
  },
  async ping() { const { url, h } = gen(); return (await call(`${url}/account`, h)).status === 200; },
  verify: (raw, h, secret, now) => jsonForms(raw).some((form) => headerSigned(() => env().GENIUSPAY_WEBHOOK_SECRET)(form, h, secret, now)),
};

export const PROVIDERS: Record<ProviderId, Provider> = { sebpay, saspay, geniuspay };
export const isProvider = (id: string): id is ProviderId => Object.hasOwn(PROVIDERS, id);
