import "server-only";
import type { Tx } from "@/lib/db";
import { bestPromo, type Gift, type Promo, promoAmount, type PromoLine, promoState } from "@/lib/promo";

/** Lignes d'une commande en une seule requête (moins d'allers-retours, transaction plus courte). */
export async function insertLines(t: Tx, storeId: string, orderId: string, lines: { sku: string; name: string; title: string; price: number; qty: number }[]) {
  await t.q(`INSERT INTO ecom.order_lines (store_id, order_id, sku, name, variant, unit_price, quantity, position)
    SELECT $1, $2, l.* FROM unnest($3::text[], $4::text[], $5::text[], $6::int[], $7::int[], $8::int[]) AS l`,
    [storeId, orderId, lines.map((l) => l.sku), lines.map((l) => l.name), lines.map((l) => l.title), lines.map((l) => l.price), lines.map((l) => l.qty), lines.map((_, i) => i)]);
}

const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).join("").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "CMD";

/** Numéro suivant (EP-2026-000123), attribué dans la transaction de création. */
export async function nextOrderNumber(t: Tx, store: { id: string; name: string }): Promise<string> {
  const year = new Date().getFullYear();
  const c = await t.one<{ last: number }>(
    "INSERT INTO ecom.order_counters (store_id, year, last) VALUES ($1, $2, 1) ON CONFLICT (store_id, year) DO UPDATE SET last = ecom.order_counters.last + 1 RETURNING last", [store.id, year]);
  return `${initials(store.name)}-${year}-${String(c!.last).padStart(6, "0")}`;
}

const PROMO = `SELECT p.id, p.name, p.code, p.kind, p.value, p.config, p.category, p.min_subtotal "minSubtotal", p.starts_at "startsAt", p.ends_at "endsAt", p.max_uses "maxUses", p.once_per_customer "oncePerCustomer",
  p.active, p.banner, p.title, p.message, (SELECT count(*)::int FROM ecom.orders o WHERE o.promotion_id = p.id AND o.status <> 'cancelled' AND NOT o.archived) used FROM ecom.promotions p WHERE p.store_id = $1`;
const toPromo = (r: Promo): Promo => ({ ...r, startsAt: new Date(r.startsAt).toISOString(), endsAt: r.endsAt && new Date(r.endsAt).toISOString() });

/** Promotion d'un code saisi, si elle est utilisable maintenant ; sinon la raison, en clair. */
export async function findPromo(t: Pick<Tx, "q">, storeId: string, code: string): Promise<Promo | { error: string }> {
  const [r] = await t.q<Promo>(`${PROMO} AND p.code = $2`, [storeId, code.toUpperCase()]);
  const state = r && promoState(toPromo(r), Date.now());
  if (!r || state === "paused") return { error: "Ce code n'existe pas." };
  if (state !== "live") return { error: { ended: "Ce code a expiré.", planned: "Ce code n'est pas encore actif.", full: "Ce code a déjà été utilisé le nombre de fois prévu." }[state!] };
  return toPromo(r);
}

type Row = PromoLine & { name: string; title: string };
/** Remise d'une nouvelle commande, sous le verrou de la boutique : code saisi ou promotion automatique, la plus avantageuse des deux. `lines` en sort avec le cadeau éventuel. */
export async function applyPromo(t: Tx, storeId: string, code: string, phone: string, lines: Row[], shipping: number, stock: Map<string, number>): Promise<{ promo?: Promo; amount: number; lines: Row[] } | { error: string; min?: number }> {
  const promos = (await t.q<Promo>(`${PROMO} AND p.code IS NULL AND p.active`, [storeId])).map(toPromo);
  const typed = code ? await findPromo(t, storeId, code) : null;
  if (typed && "error" in typed) return typed;
  const all = typed ? [typed, ...promos] : promos, once = all.filter((p) => p.oncePerCustomer).map((p) => p.id);
  const wanted = all.flatMap((p) => (p.kind === "gift" && p.config.gift ? [p.config.gift] : []));
  const gifts = new Map((wanted.length ? await t.q<Row>(`SELECT v.sku, v.title, v.price, p.name, p.category_path category, p.slug "productSlug" FROM ecom.variants v JOIN ecom.products p ON p.id = v.product_id
     WHERE v.store_id = $1 AND p.status = 'active' AND v.sku = ANY($2::text[])`, [storeId, wanted]) : []).map((g) => [g.sku, { ...g, qty: 1, available: stock.get(g.sku) ?? 0 } as Row & Gift]));
  const best = (list: Promo[]) => bestPromo(list, lines, shipping, Date.now(), (sku) => gifts.get(sku));
  if (typed && !best([typed])) return typed.minSubtotal ? { error: "Ce code s'applique à partir de {0} d'articles concernés.", min: typed.minSubtotal } : { error: "Ce code ne s'applique pas à ces articles." };
  const done = new Set(once.length ? (await t.q<{ id: string }>("SELECT DISTINCT promotion_id id FROM ecom.orders WHERE store_id = $1 AND promotion_id = ANY($2::uuid[]) AND customer->>'phone' = $3 AND status <> 'cancelled'", [storeId, once, phone])).map((r) => r.id) : []);
  if (typed && done.has(typed.id)) return { error: "Vous avez déjà utilisé ce code." };
  return best(all.filter((p) => !done.has(p.id))) ?? { amount: 0, lines };
}

/** Remise d'une commande modifiée : la promotion d'origine est recalculée sur les nouveaux articles, même terminée depuis. Une remise libre reste telle quelle. */
export async function keepPromo(t: Tx, storeId: string, promotionId: string | null, discount: number, lines: PromoLine[], subtotal: number, shipping: number): Promise<number> {
  const [r] = promotionId ? await t.q<Promo>(`${PROMO} AND p.id = $2`, [storeId, promotionId]) : [];
  return r ? promoAmount(toPromo(r), lines, shipping) : Math.min(discount, subtotal + shipping);
}
