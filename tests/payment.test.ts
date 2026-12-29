import { createHmac } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { downTime, routeProviders, type ProviderState } from "../src/lib/payment";
import { accepted } from "../src/server/payments";
import { PROVIDERS } from "../src/server/providers";
import { scrub } from "../src/server/errors";

// Neon Auth ne se charge que dans Next.
vi.mock("@/server/auth", () => ({ isOwner: () => false }));
const secret = "whsec_test_123", now = 1_800_000_000_000, ts = String(now / 1000);
const mac = (s: string) => createHmac("sha256", secret).update(s).digest("hex");
const body = '{"event":"transaction.success","data":{"id":"abc"}}';

beforeAll(() => Object.assign(process.env, {
  DATABASE_URL: "postgres://x", NEON_AUTH_BASE_URL: "https://x.test", NEON_AUTH_COOKIE_SECRET: "x".repeat(32), AWS_ENDPOINT_URL_S3: "https://x.test", AWS_REGION: "eu", S3_BUCKET: "bucket",
  AWS_ACCESS_KEY_ID: "x".repeat(8), AWS_SECRET_ACCESS_KEY: "x".repeat(16), ADMIN_SETUP_TOKEN: "x".repeat(24), CRON_SECRET: "x".repeat(24), TOKEN_SECRET: "x".repeat(32), APP_URL: "http://localhost:3000",
}));
afterEach(() => vi.unstubAllGlobals());

describe("webhooks signés", () => {
  const std = (sig: string, t = ts) => new Headers({ "x-webhook-signature": sig, "x-webhook-timestamp": t });
  it.each(["saspay", "geniuspay"] as const)("%s : horodatage et corps signés", (id) => {
    const v = PROVIDERS[id].verify, good = mac(`${ts}.${body}`);
    expect(v(body, std(good), secret, now)).toBe(true);
    expect(v(body.replace("abc", "abd"), std(good), secret, now)).toBe(false);
    expect(v(body, std(good), secret, now + 301_000)).toBe(false);
    expect(v(body, std(mac(body)), secret, now)).toBe(false);
    expect(v(body, std(good), "", now)).toBe(false);
  });
  it("geniuspay : signature calculée sur le JSON réécrit par PHP ou par Node", () => {
    const sent = '{ "event": "payment.success", "data": { "amount": 10000.0, "name": "Zoé", "url": "https://b.test/r" } }';
    const php = '{"event":"payment.success","data":{"amount":10000.0,"name":"Zo\\u00e9","url":"https:\\/\\/b.test\\/r"}}';
    const v = PROVIDERS.geniuspay.verify, sign = (s: string) => std(mac(`${ts}.${s}`));
    for (const [body, signed] of [[sent, php], [php, JSON.stringify(JSON.parse(php))], [sent, sent], [JSON.stringify(JSON.parse(sent)), JSON.stringify(JSON.parse(sent))]] as const) expect(v(body, sign(signed), secret, now)).toBe(true);
    expect(v(sent.replace("10000.0", "1.0"), sign(php), secret, now)).toBe(false);
    expect(v("pas du json", sign(php), secret, now)).toBe(false);
  });
  it("sebpay : accepte chaque v1 pendant une rotation de secret", () => {
    const h = new Headers({ "x-sebpay-webhook-signature": `t=${ts},v1=${"0".repeat(64)},v1=${mac(`${ts}.${body}`)}` });
    expect(PROVIDERS.sebpay.verify(body, h, secret, now)).toBe(true);
    expect(PROVIDERS.sebpay.verify(body, new Headers(), secret, now)).toBe(false);
  });
});

describe("bascule entre prestataires", () => {
  const p = (id: ProviderState["id"], position: number, more: Partial<ProviderState> = {}): ProviderState => ({ id, position, enabled: true, configured: true, countries: ["CM"], methods: ["mobile_money"], downUntil: 0, ...more });
  const route = (all: ProviderState[], avoid?: string[]) => routeProviders(all, "CM", "mobile_money", now, avoid);
  it("suit l'ordre de la console", () => expect(route([p("geniuspay", 3), p("sebpay", 1), p("saspay", 2)])).toEqual(["sebpay", "saspay", "geniuspay"]));
  it("écarte un prestataire en panne, sans le perdre", () => expect(route([p("sebpay", 1, { downUntil: now + 1 }), p("saspay", 2)])).toEqual(["saspay", "sebpay"]));
  it("le reprend à la fin de sa mise à l'écart", () => expect(route([p("sebpay", 1, { downUntil: now }), p("saspay", 2)])).toEqual(["sebpay", "saspay"]));
  it("change de prestataire après un échec du client", () => expect(route([p("sebpay", 1), p("saspay", 2)], ["sebpay"])).toEqual(["saspay", "sebpay"]));
  it("ignore sans clé, désactivé ou hors pays", () => expect(route([p("sebpay", 1, { configured: false }), p("saspay", 2, { enabled: false }), p("geniuspay", 3, { countries: ["CI"] })])).toEqual([]));
  it("allonge la mise à l'écart jusqu'à 30 minutes", () => expect([1, 2, 3, 20].map(downTime)).toEqual([60_000, 120_000, 240_000, 1_800_000]));
});

describe("montant relu", () => {
  it("refuse un montant trop faible ou une autre devise", () => {
    expect(accepted(5000, { state: "paid", amount: 5000, currency: "XOF" })).toBe(true);
    expect(accepted(5000, { state: "paid", amount: 4999, currency: "XAF" })).toBe(false);
    expect(accepted(5000, { state: "paid", amount: 5000, currency: "USD" })).toBe(false);
  });
});

describe("réponses des prestataires", () => {
  const input = { amount: 5000, externalId: "EP-1", description: "Commande", returnUrl: "https://b.test/r", webhookUrl: "https://b.test/w", country: "CM", method: "mobile_money" as const, customer: { name: "A B", email: "a@b.test", phone: "237690000000" } };
  const reply = (status: number, data: unknown) => { const f = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(data), { status })); vi.stubGlobal("fetch", f); return f; };
  it("sebpay : page ouverte, payé seulement si approved", async () => {
    reply(201, { success: true, data: { id: "s1", checkout_url: "https://pay.test/s1" } });
    expect(await PROVIDERS.sebpay.create(input)).toEqual({ ok: true, id: "s1", url: "https://pay.test/s1" });
    reply(200, { data: { status: "completed", transaction_status: "pending", amount: 5000, currency: "XAF" } });
    expect((await PROVIDERS.sebpay.read("s1"))?.state).toBe("pending");
    reply(200, { data: { status: "completed", transaction_status: "approved", amount: 5000, currency: "XAF" } });
    expect((await PROVIDERS.sebpay.read("s1"))?.state).toBe("paid");
  });
  it("saspay : montant en chaîne décimale ; geniuspay : XOF", async () => {
    let f = reply(201, { id: "c1", checkout_url: "https://pay.test/c1" });
    expect((await PROVIDERS.saspay.create(input)).ok).toBe(true);
    expect(JSON.parse(String(f.mock.calls[0]![1].body))).toMatchObject({ amount: "5000.00", currency: "XAF", country: "CM" });
    f = reply(201, { data: { reference: "MTX-1", checkout_url: "https://pay.test/m" } });
    expect(await PROVIDERS.geniuspay.create(input)).toMatchObject({ ok: true, id: "MTX-1" });
    expect(JSON.parse(String(f.mock.calls[0]![1].body))).toMatchObject({ amount: 5000, currency: "XOF" });
  });
  it("distingue une panne d'une demande refusée, et refuse une page non https", async () => {
    reply(503, { errors: { code: "AGGREGATOR_MAINTENANCE" } });
    expect(await PROVIDERS.sebpay.create(input)).toMatchObject({ ok: false, outage: true });
    reply(422, { error: { code: "VALIDATION_ERROR", message: "amount" } });
    expect(await PROVIDERS.geniuspay.create(input)).toMatchObject({ ok: false, outage: false });
    reply(201, { data: { id: "s1", checkout_url: "javascript:alert(1)" } });
    expect((await PROVIDERS.sebpay.create(input)).ok).toBe(false);
  });
});

it("le journal d'erreurs ne garde ni email, ni numéro, ni jeton", () => {
  expect(scrub("a@b.cm +237 690 00 00 00 sk_live_abcdefghij1234567890")).toBe("[email] [numéro] [jeton]");
});
