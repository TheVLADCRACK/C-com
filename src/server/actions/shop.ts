"use server";
// Actions publiques de la boutique : commande, message de contact, inscription aux nouveautés, statut de paiement.
// Aucune donnée venue du navigateur n'est crue : prix, stock, frais et total sont recalculés ici.
import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { one, q, tx } from "@/lib/db";
import { extraOf, missing, QUICK_CHECKOUT } from "@/lib/checkout";
import { type Cur, isFcfa, moneyIn, mobileOf } from "@/lib/countries";
import { checkSignedValue, clientIpHash, randomToken, rateLimit, safeEqual, sha256 } from "@/lib/security";
import { storeUrl } from "@/lib/site";
import { FRONT_TAG } from "@/server/auth";
import { frontCountries } from "@/server/front";
import { currencyOf, visitorCountry, visitorT } from "@/server/lang";
import { pushSoon } from "@/server/push";
import { getRates } from "@/server/rates";
import { maintain, openPayment, reconcilePayment } from "@/server/payments";
import { getStore, type StoreFull } from "@/server/repo";
import type { Slip } from "@/lib/slip-pdf";
import { PAY_LABEL, type PayMethod } from "@/lib/payment";
import { alertLowStock, notify } from "@/server/notify";
import { availability } from "@/server/stock";
import { applyPromo, findPromo, insertLines, nextOrderNumber } from "@/server/orders";
import { MAX_QTY, type Promo } from "@/lib/promo";

const storeSlug = z.string().regex(/^[a-z0-9-]{2,40}$/);
const name = z.string().trim().min(1).max(60);
/** Numéro saisi par un visiteur, lu selon le pays qu'il a choisi. */
const phoneOf = async (store: StoreFull, raw: string) => mobileOf(raw, await visitorCountry(store.settings.countries.join(",")));

const OrderIn = z.object({
  idempotencyKey: z.uuid(),
  lines: z.array(z.object({ sku: z.string().regex(/^[A-Za-z0-9-]{1,40}$/), qty: z.number().int().min(1).max(MAX_QTY) }).strict()).min(1).max(20),
  firstName: name, lastName: name, phone: z.string().max(30), whatsapp: z.string().max(30), email: z.email().max(120).or(z.literal("")),
  cityId: z.uuid(), neighborhood: z.string().trim().max(80), landmark: z.string().trim().max(160), note: z.string().trim().max(500),
  /** Réponses aux champs ajoutés par la boutique, par identifiant de champ. */
  extra: z.record(z.string().max(20), z.string().trim().max(200)),
  /** Code promo saisi, et total affiché au client : s'il ne correspond plus, on le lui redemande au lieu de facturer autre chose. */
  promo: z.string().trim().max(30), seen: z.number().int().min(0), rate: z.number().positive(),
  /** Formulaire court : un seul article, paiement à la livraison. */
  quick: z.boolean(),
  payment: z.enum(["cod", "mobile_money", "card"]), payCountry: z.string().regex(/^[A-Z]{2}$/),
  source: z.object({ channel: z.string().regex(/^[\w.-]{1,60}$/), campaign: z.string().regex(/^[\w.-]{0,60}$/) }).strict().nullable(),
}).strict();

export type PlacedOrder = {
  ok: true; number: string; token: string; placedAt: string; paid: boolean; storeName: string;
  lines: { name: string; variant: string; quantity: number; unitPrice: number }[]; subtotal: number; shipping: number; discount?: number; total: number; cur: Cur;
  payment: { method: "cod" } | { method: "mobile_money" | "card"; gatewayUrl: string };
  /** Paiement en ligne demandé mais indisponible : la commande est gardée, à régler à la livraison. */
  payLater?: boolean;
};
export type OrderError = { ok: false; error: string; field?: string; quote?: { total: number; discount: number } };

/** Passe une commande : validation stricte (mêmes champs obligatoires que le formulaire de la boutique), stock vérifié sous verrou, numéro attribué, paiement en ligne lancé si choisi. */
export async function placeOrder(slug: string, input: z.input<typeof OrderIn>): Promise<PlacedOrder | OrderError> {
  const store = await getStore(storeSlug.parse(slug)), t = await visitorT();
  if (!store || store.status !== "active") return { ok: false, error: t("Boutique indisponible.") };
  const d = OrderIn.safeParse(input);
  if (!d.success) return { ok: false, error: t("Vérifiez les informations de la commande.") };
  const v = d.data, page = store.settings.productPage, form = v.quick ? QUICK_CHECKOUT : store.settings.checkout;
  if (v.quick && (!(page.quick || page.whatsapp) || v.lines.length > 1 || v.payment !== "cod")) return { ok: false, error: t("Vérifiez les informations de la commande.") };
  const [left] = missing(form, v);
  if (left) return { ok: false, error: t("Remplissez les champs obligatoires."), field: left };
  const city = await one<{ name: string; fee: number; country: string }>("SELECT name, fee, country FROM ecom.cities WHERE store_id = $1 AND id = $2 AND active", [store.id, v.cityId]);
  if (!city || !store.settings.countries.includes(city.country)) return { ok: false, error: t("Ville non desservie."), field: "city" };
  const cur = currencyOf(city.country, await getRates());
  if (Math.abs(cur.rate - v.rate) > cur.rate * 1e-9) return { ok: false, error: t("Le cours de la monnaie vient d'être mis à jour. Vérifiez le récapitulatif, puis confirmez."), field: "rate" };
  const phone = mobileOf(v.phone, city.country);
  if (!phone) return { ok: false, error: t("Numéro de mobile invalide."), field: "phone" };
  const whatsapp = v.whatsapp ? mobileOf(v.whatsapp, city.country) : phone;
  if (!whatsapp) return { ok: false, error: t("Numéro WhatsApp invalide."), field: "whatsapp" };
  const online = v.payment !== "cod";
  // Hors zone FCFA, les prestataires ne prélèvent pas dans la bonne monnaie : paiement à la livraison seulement.
  if (online && !(isFcfa(cur.code) && (await frontCountries()).includes(v.payCountry))) return { ok: false, error: t("Le paiement en ligne n'est pas disponible ici : choisissez le paiement à la livraison.") };
  if (!(await rateLimit(`order:${await clientIpHash()}`, 10, 3600))) return { ok: false, error: t("Trop de commandes en peu de temps. Réessayez plus tard ou écrivez-nous.") };

  const token = randomToken(24);
  const res = await tx(async (db) => {
    // Rejeu (double clic) : renvoie la commande déjà créée sans en créer une deuxième.
    const again = await db.one<{ number: string }>("SELECT number FROM ecom.orders WHERE store_id = $1 AND idempotency_key = $2", [store.id, v.idempotencyKey]);
    if (again) return { ok: false, error: "", field: "duplicate" } as OrderError;
    // Une seule création de commande à la fois par boutique : le stock lu ici ne peut pas être pris par une autre commande.
    await db.q("SELECT pg_advisory_xact_lock(hashtext($1))", [store.id]);
    const skus = [...new Set(v.lines.map((l) => l.sku))];
    const rows = await db.q<{ sku: string; title: string; price: number; name: string; category: string; productSlug: string }>(
      `SELECT v.sku, v.title, v.price, p.name, p.category_path category, p.slug "productSlug" FROM ecom.variants v JOIN ecom.products p ON p.id = v.product_id
       WHERE v.store_id = $1 AND p.status = 'active' AND v.sku = ANY($2::text[])`, [store.id, skus]);
    if (rows.length !== v.lines.length) return { ok: false, error: t("Un article n'est plus disponible. Rechargez la page.") } as OrderError;
    const stock = await availability(db.q as never, store.id);
    const asked = v.lines.map((l) => ({ ...rows.find((r) => r.sku === l.sku)!, qty: l.qty }));
    const short = asked.find((l) => (stock.get(l.sku) ?? 0) < l.qty);
    if (short) return { ok: false, error: t("Stock insuffisant pour {0} ({1} disponible).", short.name, stock.get(short.sku) ?? 0) } as OrderError;
    const shipping = city.fee, deal = await applyPromo(db, store.id, v.promo, phone, asked, shipping, stock);
    if ("error" in deal) return { ok: false, error: t(deal.error, moneyIn(cur)(deal.min ?? 0)), field: "promo" } as OrderError;
    // Un cadeau est une vraie ligne de la commande, entièrement remise : le stock et la comptabilité le voient.
    const lines = deal.lines, subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const total = subtotal + shipping - deal.amount;
    if (total !== v.seen) return { ok: false, error: t("Le total est maintenant de {0} : un prix ou une promotion vient de changer. Vérifiez le récapitulatif, puis confirmez.", moneyIn(cur)(total)), field: "total", quote: { total, discount: deal.amount } } as OrderError;
    const number = await nextOrderNumber(db, store);
    const o = await db.one<{ id: string; placed_at: Date }>(
      `INSERT INTO ecom.orders (store_id, number, status, payment_status, fulfillment_status, payment_method, customer, city, neighborhood, landmark, note,
         subtotal, shipping, total, source, access_hash, idempotency_key, discount, promotion_id, promo, extra, country, currency, rate)
       VALUES ($1,$2,'pending',$3,'unfulfilled',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22) RETURNING id, placed_at`,
      [store.id, number, online ? "pending" : "unpaid", v.payment, { firstName: v.firstName, lastName: v.lastName, phone, whatsapp, email: v.email },
        city.name, v.neighborhood, v.landmark, v.note, subtotal, shipping, total, v.source, sha256(token), v.idempotencyKey, deal.amount, deal.promo?.id ?? null, deal.promo?.code ?? deal.promo?.name ?? "", JSON.stringify(extraOf(form, v.extra)), city.country, cur.code, cur.rate]);
    await insertLines(db, store.id, o!.id, lines);
    // Ses autres paniers ouverts (page rechargée, deuxième essai) ne sont plus à relancer.
    await db.q("UPDATE ecom.carts SET status = 'ordered', order_number = $3, updated_at = now() WHERE store_id = $1 AND (key = $2 OR (status = 'open' AND customer->>'phone' = $4))", [store.id, v.idempotencyKey, number, phone]);
    await db.q("INSERT INTO ecom.notifications (store_id, kind, title, body, link) VALUES ($1,'order',$2,$3,$4)", [store.id, `Nouvelle commande ${number}`,
      `${v.firstName} ${v.lastName} · ${city.name} · ${total.toLocaleString("fr-FR")} FCFA`, `/b/${store.slug}/commandes/${number}`]);
    await db.q("INSERT INTO ecom.order_events (store_id, order_id, label, actor) VALUES ($1,$2,$3,'Client')", [store.id, o!.id,
      `Commande passée sur la boutique${v.source?.campaign ? ` (campagne ${v.source.campaign})` : v.source ? ` (${v.source.channel})` : ""}`]);
    return { ok: true as const, id: o!.id, number, placedAt: o!.placed_at.toISOString(), subtotal, shipping, discount: deal.amount, total, lines };
  });
  if (!res.ok) {
    if (res.field === "duplicate") return { ok: false, error: t("Cette commande a déjà été envoyée : vérifiez vos messages ou notre WhatsApp.") };
    return res;
  }

  pushSoon();
  const summary = {
    ok: true as const, number: res.number, token, placedAt: res.placedAt, paid: false, storeName: store.name,
    lines: res.lines.map((l) => ({ name: l.name, variant: l.title, quantity: l.qty, unitPrice: l.price })), subtotal: res.subtotal, shipping: res.shipping, discount: res.discount || undefined, total: res.total, cur,
  };
  revalidatePath(`/b/${store.slug}`, "layout");
  await alertLowStock(store.id, store.slug, store.settings.lowStock, res.lines.map((l) => ({ sku: l.sku, name: l.name })));
  if (!online) return { ...summary, payment: { method: "cod" } };

  // La commande existe déjà : seule la relecture chez le prestataire la passera en « payée ».
  const url = await openPayment({ id: res.id, number: res.number, storeId: store.id, storeName: store.name, total: res.total, customer: { firstName: v.firstName, lastName: v.lastName, phone } },
    v.payment as "mobile_money" | "card", v.payCountry, confirmationUrl(store, res.number, token));
  after(() => maintain());
  return url ? { ...summary, payment: { method: v.payment as "mobile_money" | "card", gatewayUrl: url } } : { ...summary, payment: { method: "cod" }, payLater: true };
}

const confirmationUrl = (store: Parameters<typeof storeUrl>[0], number: string, token: string) => storeUrl(store, `/commande/confirmation/${number}?t=${token}`);

/** Reprend un paiement non abouti : rouvre la page encore valable, sinon en ouvre une autre (chez un autre prestataire si possible). */
export async function retryPayment(slug: string, number: string, token: string): Promise<{ url?: string; paid?: boolean; error?: string }> {
  const store = await getStore(storeSlug.parse(slug)), t = await visitorT();
  if (!store || typeof number !== "string" || typeof token !== "string" || token.length > 100) return { error: t("Commande introuvable.") };
  const o = await one<{ id: string; access_hash: string | null; status: string; payment_status: string; payment_method: PayMethod; total: number; customer: { firstName: string; lastName: string; phone: string; email?: string } }>(
    "SELECT id, access_hash, status, payment_status, payment_method, total, customer FROM ecom.orders WHERE store_id = $1 AND number = $2", [store.id, number.slice(0, 40)]);
  if (!o?.access_hash || !safeEqual(o.access_hash, sha256(token))) return { error: t("Commande introuvable.") };
  if (o.payment_status === "paid") return { paid: true };
  if (o.status === "cancelled" || o.payment_method === "cod") return { error: t("Cette commande ne peut plus être payée en ligne.") };
  if (!(await rateLimit(`pay:${o.id}`, 8, 3600))) return { error: t("Trop d'essais. Nous vous appelons pour régler à la livraison.") };
  const last = await one<{ id: string; status: string; gateway_url: string | null; country: string }>("SELECT id, status, gateway_url, country FROM ecom.payments WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1", [o.id]);
  // Toujours relire l'essai précédent avant d'en ouvrir un autre : jamais deux pages payables pour une commande.
  const status = last?.status === "PENDING" ? await reconcilePayment(last.id).catch(() => "PENDING") : last?.status;
  if (status === "COMPLETED") return { paid: true };
  if (status === "PENDING" && last?.gateway_url) return { url: last.gateway_url };
  const url = await openPayment({ id: o.id, number, storeId: store.id, storeName: store.name, total: o.total, customer: o.customer }, o.payment_method, last?.country ?? "CM", confirmationUrl(store, number, token));
  return url ? { url } : { error: t("Le paiement en ligne est indisponible. Votre commande est gardée : vous réglerez à la livraison.") };
}

/** Statut d'une commande pour sa page de confirmation : numéro + jeton secret reçu à la commande (jamais le numéro seul). */
export async function orderPaymentStatus(slug: string, number: string, token: string): Promise<{ paid: boolean; failed: boolean; online: boolean } | null> {
  const store = await getStore(storeSlug.parse(slug));
  if (!store || typeof number !== "string" || typeof token !== "string" || token.length > 100) return null;
  const o = await one<{ payment_status: string; payment_method: PayMethod; access_hash: string | null; id: string }>("SELECT id, payment_status, payment_method, access_hash FROM ecom.orders WHERE store_id = $1 AND number = $2", [store.id, number.slice(0, 40)]);
  if (!o?.access_hash || !safeEqual(o.access_hash, sha256(token))) return null;
  if (o.payment_status === "paid") return { paid: true, failed: false, online: o.payment_method !== "cod" };
  // Retour de la page de paiement : le statut est relu chez le prestataire (jamais la redirection seule).
  const p = await one<{ id: string; status: string }>("SELECT id, status FROM ecom.payments WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1", [o.id]);
  const status = p && p.status === "PENDING" ? await reconcilePayment(p.id).catch(() => p.status) : p?.status;
  return { paid: status === "COMPLETED", failed: status === "FAILED" || status === "CANCELLED", online: !!p };
}

/** Facture d'une commande payée en ligne : numéro + jeton secret, jamais le numéro seul. */
export async function orderInvoice(slug: string, number: string, token: string): Promise<Slip | null> {
  const store = await getStore(storeSlug.parse(slug));
  if (!store || typeof number !== "string" || typeof token !== "string" || token.length > 100) return null;
  const o = await one<{ id: string; access_hash: string | null; placed_at: Date; customer: { firstName: string; lastName: string }; city: string; subtotal: number; shipping: number; discount: number; total: number; currency: string; rate: string; payment_method: PayMethod; payment_status: string }>(
    "SELECT id, access_hash, placed_at, customer, city, subtotal, shipping, discount, total, currency, rate, payment_method, payment_status FROM ecom.orders WHERE store_id = $1 AND number = $2", [store.id, number.slice(0, 40)]);
  if (!o?.access_hash || !safeEqual(o.access_hash, sha256(token)) || o.payment_status !== "paid") return null;
  const [lines, p] = await Promise.all([
    q<{ name: string; variant: string; quantity: number; unit_price: number }>("SELECT name, variant, quantity, unit_price FROM ecom.order_lines WHERE order_id = $1 ORDER BY position", [o.id]),
    one<{ reference: string | null; charged: number | null; updated_at: Date }>("SELECT reference, charged, updated_at FROM ecom.payments WHERE order_id = $1 AND status = 'COMPLETED' ORDER BY updated_at DESC LIMIT 1", [o.id]),
  ]);
  return {
    store: store.name, number, placedAt: o.placed_at.toISOString(), subtotal: o.subtotal, shipping: o.shipping, discount: o.discount || undefined, total: o.total, cur: { code: o.currency, rate: Number(o.rate) }, paid: true,
    paymentLabel: PAY_LABEL[o.payment_method], trackUrl: "", lines: lines.map((l) => ({ name: l.name, variant: l.variant, quantity: l.quantity, unitPrice: l.unit_price })),
    invoice: { customer: `${o.customer.firstName} ${o.customer.lastName}`, city: o.city, paidAt: (p?.updated_at ?? o.placed_at).toISOString(), reference: p?.reference ?? "", charged: p?.charged ?? 0 },
  };
}

const MessageIn = z.object({ name: z.string().trim().min(2).max(80), phone: z.string().max(30), message: z.string().trim().min(5).max(2000) }).strict();

export async function sendContactMessage(slug: string, input: z.input<typeof MessageIn>): Promise<{ ok: boolean; error?: string }> {
  const store = await getStore(storeSlug.parse(slug)), t = await visitorT();
  if (!store || store.status !== "active") return { ok: false, error: t("Boutique indisponible.") };
  const d = MessageIn.safeParse(input);
  const phone = d.success ? await phoneOf(store, d.data.phone) : null;
  if (!d.success || !phone) return { ok: false, error: t("Vérifiez votre nom, votre numéro et votre message.") };
  if (!(await rateLimit(`contact:${await clientIpHash()}`, 5, 3600))) return { ok: false, error: t("Trop de messages envoyés. Réessayez plus tard.") };
  const m = await one<{ id: string }>("INSERT INTO ecom.messages (store_id, name, phone, message) VALUES ($1,$2,$3,$4) RETURNING id", [store.id, d.data.name, phone, d.data.message]);
  await notify(store.id, "message", `Nouveau message de ${d.data.name}`, d.data.message.slice(0, 140), `/b/${store.slug}/messages/${m?.id ?? ""}`);
  revalidatePath(`/b/${store.slug}`, "layout");
  return { ok: true };
}

const SubscribeIn = z.object({ phone: z.string().max(30), email: z.string().trim().toLowerCase().max(120), name: z.string().trim().max(60), popup: z.uuid().or(z.literal("")) }).strict();
/** Inscription aux nouveautés. Dans une fenêtre qui offre un code, il n'est donné qu'ici, une fois le contact laissé. */
export async function subscribe(slug: string, input: z.input<typeof SubscribeIn>): Promise<{ ok: true; code?: string } | { ok: false; error: string }> {
  const store = await getStore(storeSlug.parse(slug)), t = await visitorT(), d = SubscribeIn.safeParse(input);
  if (!store || store.status !== "active" || !d.success) return { ok: false, error: t("Boutique indisponible.") };
  const v = d.data, email = z.email().safeParse(v.email).success ? v.email : null, phone = v.phone ? await phoneOf(store, v.phone) : null;
  const pop = v.popup ? await one<{ name: string; ask: string; code: string | null }>(
    `SELECT w.name, w.ask, p.code FROM ecom.popups w LEFT JOIN ecom.promotions p ON p.id = w.promotion_id AND p.active AND p.starts_at <= now() AND (p.ends_at IS NULL OR p.ends_at > now())
     WHERE w.store_id = $1 AND w.id = $2 AND w.active AND w.kind = 'contact'`, [store.id, v.popup]) : undefined;
  const ask = pop?.ask ?? "whatsapp";
  // « L'un ou l'autre » : un seul contact suffit, mais celui qui est saisi doit être valable.
  if (ask === "deux" && !v.phone && !v.email) return { ok: false, error: t("Indiquez votre numéro WhatsApp ou votre email.") };
  if ((ask === "whatsapp" || (ask === "deux" && v.phone)) && !phone) return { ok: false, error: t("Numéro WhatsApp invalide.") };
  if ((ask === "email" || (ask === "deux" && v.email)) && !email) return { ok: false, error: t("Email invalide.") };
  if (!(await rateLimit(`sub:${await clientIpHash()}`, 5, 3600))) return { ok: false, error: t("Trop d'essais. Réessayez plus tard.") };
  // Déjà inscrit par ce numéro ou cet email : la même fiche est complétée.
  const known = await q("UPDATE ecom.subscribers SET unsubscribed_at = NULL, name = coalesce(nullif($4, ''), name) WHERE store_id = $1 AND (phone = $2 OR email = $3) RETURNING id", [store.id, phone, email, v.name]);
  if (!known.length) await q("INSERT INTO ecom.subscribers (store_id, phone, email, name, source) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING", [store.id, phone, email, v.name, pop?.name ?? "Formulaire"]);
  return { ok: true, code: pop?.code ?? undefined };
}

/** « Me prévenir » : enregistre le client pour un article épuisé. */
export async function alertStock(slug: string, sku: string, rawPhone: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const store = await getStore(storeSlug.parse(slug)), t = await visitorT(), code = z.string().regex(/^[A-Za-z0-9-]{1,40}$/).safeParse(sku);
  if (!store || store.status !== "active" || !code.success) return { ok: false, error: t("Boutique indisponible.") };
  const phone = await phoneOf(store, String(rawPhone).slice(0, 30));
  if (!phone) return { ok: false, error: t("Numéro WhatsApp invalide.") };
  if (!(await rateLimit(`alerte:${await clientIpHash()}`, 10, 3600))) return { ok: false, error: t("Trop d'essais. Réessayez plus tard.") };
  await q(`INSERT INTO ecom.stock_alerts (store_id, sku, phone) SELECT v.store_id, v.sku, $3 FROM ecom.variants v JOIN ecom.products p ON p.id = v.product_id
     WHERE v.store_id = $1 AND v.sku = $2 AND p.status = 'active' ON CONFLICT (store_id, sku, phone) DO UPDATE SET created_at = now(), notified_at = NULL, contacted_at = NULL`, [store.id, code.data, phone]);
  return { ok: true };
}

/** Vérifie un code promo saisi au panier et renvoie sa règle. Le montant réel est recalculé à la commande. */
export async function checkPromo(slug: string, code: string): Promise<{ ok: true; promo: Promo } | { ok: false; error: string }> {
  const store = await getStore(storeSlug.parse(slug)), t = await visitorT(), c = z.string().trim().min(1).max(30).safeParse(code);
  if (!store || !c.success) return { ok: false, error: t("Saisissez un code.") };
  if (!(await rateLimit(`promo:${await clientIpHash()}`, 20, 3600))) return { ok: false, error: t("Trop d'essais. Réessayez plus tard.") };
  const r = await findPromo({ q }, store.id, c.data);
  return "error" in r ? { ok: false, error: t(r.error) } : { ok: true, promo: r };
}

const ReviewIn = z.object({ number: z.string().regex(/^[A-Z]{1,3}-\d{4}-\d{6}$/), token: z.string().max(64), productSlug: z.string().regex(/^[a-z0-9-]{1,80}$/), rating: z.coerce.number().int().min(1).max(5), firstName: name, lastName: name, text: z.string().trim().min(5).max(600) }).strict();
const MAX_PHOTO = 10 * 1024 * 1024;

/** Avis d'un client livré, par son lien personnel signé. Publié aussitôt, avec le prénom et l'initiale du nom ; la boutique peut le masquer. */
export async function leaveReview(slug: string, f: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const store = await getStore(storeSlug.parse(slug)), t = await visitorT();
  if (!store || store.status !== "active") return { ok: false, error: t("Boutique indisponible.") };
  const d = ReviewIn.safeParse(Object.fromEntries(["number", "token", "productSlug", "rating", "firstName", "lastName", "text"].map((k) => [k, String(f.get(k) ?? "")])));
  if (!d.success) return { ok: false, error: t("Remplissez les étoiles, votre prénom, votre nom et votre commentaire.") };
  const v = d.data;
  if (!checkSignedValue(`avis:${store.id}:${v.number}`, v.token)) return { ok: false, error: t("Ce lien n'est pas valable.") };
  if (!(await rateLimit(`review:${await clientIpHash()}`, 10, 3600))) return { ok: false, error: t("Trop d'essais. Réessayez plus tard.") };
  // Achat vérifié : la commande est livrée et contient bien ce produit, sans avis déjà donné.
  const o = await one<{ id: string; city: string }>(
    `SELECT o.id, o.city FROM ecom.orders o JOIN ecom.products p ON p.store_id = o.store_id AND p.slug = $3
     WHERE o.store_id = $1 AND o.number = $2 AND o.status = 'completed'
       AND EXISTS (SELECT 1 FROM ecom.order_lines l JOIN ecom.variants x ON x.store_id = l.store_id AND x.sku = l.sku WHERE l.order_id = o.id AND x.product_id = p.id)
       AND NOT EXISTS (SELECT 1 FROM ecom.reviews r WHERE r.order_id = o.id AND r.product_slug = p.slug)`, [store.id, v.number, v.productSlug]);
  if (!o) return { ok: false, error: t("Vous avez déjà donné votre avis sur ce produit.") };
  const image = async (key: string) => {
    const file = f.get(key);
    if (!(file instanceof File) || !file.size) return null;
    if (file.size > MAX_PHOTO) throw new Error("trop lourde");
    const { storeImage } = await import("@/lib/storage");
    return (await storeImage(Buffer.from(await file.arrayBuffer()), { folder: "reviews", storeSlug: store.slug })).src;
  };
  let photos: (string | null)[];
  try { photos = [await image("avatar"), await image("photo")]; } catch { return { ok: false, error: t("Photo refusée : JPEG, PNG ou WebP, 10 Mo au maximum.") }; }
  const row = await one(`INSERT INTO ecom.reviews (store_id, product_slug, name, city, rating, text, avatar, photo, source, consent, published, order_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Achat vérifié',true,true,$9) ON CONFLICT DO NOTHING RETURNING id`,
    [store.id, v.productSlug, `${v.firstName} ${v.lastName[0]!.toUpperCase()}.`, o.city, v.rating, v.text, photos[0]!, photos[1]!, o.id]);
  if (!row) return { ok: false, error: t("Vous avez déjà donné votre avis sur ce produit.") };
  await notify(store.id, "message", "Nouvel avis client", `${"★".repeat(v.rating)} ${v.text.slice(0, 120)}`, `/b/${store.slug}/avis`);
  revalidateTag(FRONT_TAG, { expire: 0 });
  revalidatePath(`/b/${store.slug}/avis`);
  return { ok: true };
}

const CartIn = z.object({
  key: z.uuid(),
  lines: OrderIn.shape.lines,
  firstName: z.string().trim().max(60), lastName: z.string().trim().max(60), phone: z.string().max(30), cityId: z.uuid().or(z.literal("")),
}).strict();

/**
 * Panier en cours de saisie (formulaire de commande pas encore validé) : enregistré dès qu'un numéro joignable est saisi,
 * pour pouvoir relancer le client. Prix recalculés ici. Une commande validée le marque « commandé ».
 */
export async function saveCart(slug: string, input: z.input<typeof CartIn>): Promise<void> {
  const store = await getStore(storeSlug.parse(slug));
  const d = CartIn.safeParse(input);
  if (!store || store.status !== "active" || !d.success) return;
  const phone = await phoneOf(store, d.data.phone);
  if (!phone) return;
  if (!(await rateLimit(`cart:${await clientIpHash()}`, 60, 3600))) return;
  const v = d.data;
  const rows = await q<{ sku: string; title: string; price: number; name: string }>(
    `SELECT v.sku, v.title, v.price, p.name FROM ecom.variants v JOIN ecom.products p ON p.id = v.product_id
     WHERE v.store_id = $1 AND p.status = 'active' AND v.sku = ANY($2::text[])`, [store.id, v.lines.map((l) => l.sku)]);
  const lines = v.lines.flatMap((l) => { const r = rows.find((x) => x.sku === l.sku); return r ? [{ sku: r.sku, name: r.name, variant: r.title, unitPrice: r.price, quantity: l.qty }] : []; });
  if (!lines.length) return;
  const city = v.cityId ? await one<{ name: string }>("SELECT name FROM ecom.cities WHERE id = $1 AND store_id = $2", [v.cityId, store.id]) : undefined;
  if (await one("SELECT 1 FROM ecom.orders WHERE store_id = $1 AND idempotency_key = $2", [store.id, v.key])) return; // enregistrement arrivé après la commande
  await q(`INSERT INTO ecom.carts (store_id, key, customer, city, lines, total) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (store_id, key) DO UPDATE SET customer = EXCLUDED.customer, city = EXCLUDED.city, lines = EXCLUDED.lines, total = EXCLUDED.total, updated_at = now()
     WHERE ecom.carts.status = 'open'`,
    [store.id, v.key, { firstName: v.firstName, lastName: v.lastName, phone }, city?.name ?? "", JSON.stringify(lines), lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0)]);
}
