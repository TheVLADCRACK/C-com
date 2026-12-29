import "server-only";
import { after } from "next/server";
import { one, q, tx } from "@/lib/db";
import { env } from "@/lib/env";
import { COUNTRIES, downTime, PAY_METHODS, type PayMethod, type ProviderId, type ProviderState, routeProviders } from "@/lib/payment";
import { randomToken } from "@/lib/security";
import { logError } from "@/server/errors";
import { alertRestock } from "@/server/notify";
import { flushPush, pushSoon } from "@/server/push";
import { refreshRates } from "@/server/rates";
import { isProvider, PROVIDERS, type Remote } from "@/server/providers";
import { ALERTS } from "@/lib/telegram";
import { watchServices } from "@/server/health";
import { alertTeam } from "@/server/telegram";

/* ───────────── État des prestataires ───────────── */

export type ProviderRow = ProviderState & { label: string; custom: string[]; failures: number; lastOk: string | null; lastError: string; lastErrorAt: string | null; live: boolean; webhook: boolean };

export async function getProviders(): Promise<ProviderRow[]> {
  const rows = await q<{ id: string; position: number; enabled: boolean; countries: string[]; failures: number; down_until: Date | null; last_ok_at: Date | null; last_error: string; last_error_at: Date | null }>(
    "SELECT * FROM ecom.payment_providers ORDER BY position");
  return rows.flatMap((r) => {
    if (!isProvider(r.id)) return [];
    const p = PROVIDERS[r.id];
    return [{
      id: r.id, label: p.label, position: r.position, enabled: r.enabled, configured: p.configured(), live: p.live(), webhook: Boolean(process.env[p.secretKey]), methods: p.methods,
      custom: r.countries, countries: r.countries.length ? r.countries.filter((c) => p.countries.includes(c)) : p.countries,
      failures: r.failures, downUntil: r.down_until ? new Date(r.down_until).getTime() : 0, lastOk: r.last_ok_at && new Date(r.last_ok_at).toISOString(), lastError: r.last_error, lastErrorAt: r.last_error_at && new Date(r.last_error_at).toISOString(),
    }];
  });
}

/** Pays où l'on peut payer en ligne maintenant (vide : seul le paiement à la livraison est proposé). */
export async function payCountries(): Promise<string[]> {
  const on = (await getProviders()).filter((p) => p.enabled && p.configured);
  return Object.keys(COUNTRIES).filter((c) => on.some((p) => p.countries.includes(c)));
}

// Un seul échec est souvent passager : la panne est annoncée au deuxième de suite, et son retour seulement si elle l'a été.
const DOWN = 2;
async function healthy(id: ProviderId) {
  const r = await one<{ before: number }>(`UPDATE ecom.payment_providers p SET failures = 0, down_until = NULL, last_ok_at = now()
    FROM (SELECT id, failures FROM ecom.payment_providers WHERE id = $1 FOR UPDATE) o WHERE p.id = o.id RETURNING o.failures before`, [id]);
  if (r && r.before >= DOWN) await alertTeam(ALERTS.providerUp(PROVIDERS[id].label));
}

async function outage(id: ProviderId, message: string) {
  const r = await one<{ failures: number }>("UPDATE ecom.payment_providers SET failures = failures + 1, last_error = $2, last_error_at = now() WHERE id = $1 RETURNING failures", [id, message]);
  await q("UPDATE ecom.payment_providers SET down_until = $2 WHERE id = $1", [id, new Date(Date.now() + downTime(r?.failures ?? 1))]);
  await logError(`paiement ${PROVIDERS[id].label}`, message, "", true);
  if (r?.failures !== DOWN) return;
  const others = (await getProviders()).filter((p) => p.id !== id && p.enabled && p.configured && p.downUntil < Date.now()).map((p) => p.label);
  await alertTeam(ALERTS.providerDown(PROVIDERS[id].label, message, others));
}

/** Interroge chaque prestataire réglé : une panne est repérée avant qu'un client n'y arrive, un retour à la normale aussi. */
export async function probeProviders(only?: ProviderId) {
  const list = (await getProviders()).filter((p) => p.configured && (only ? p.id === only : p.enabled));
  await Promise.all(list.map(async (p) => {
    try {
      if (await PROVIDERS[p.id].ping()) await healthy(p.id);
      else await outage(p.id, "Le contrôle a été refusé : vérifiez les clés.");
    } catch (e) { await outage(p.id, `Injoignable au contrôle (${e instanceof Error ? e.name : "erreur"})`); }
  }));
}

/* ───────────── Ouverture d'un paiement, avec bascule automatique ───────────── */

type OrderRef = { id: string; number: string; storeId: string; storeName: string; total: number; customer: { firstName: string; lastName: string; phone: string } };

/**
 * Ouvre une page de paiement chez le premier prestataire qui répond. Si l'un tombe, le suivant prend le relais dans le même appel :
 * le client ne voit qu'une page de paiement. Renvoie null seulement si tous ont échoué.
 */
export async function openPayment(o: OrderRef, method: Exclude<PayMethod, "cod">, country: string, returnUrl: string): Promise<string | null> {
  const [states, failed] = await Promise.all([getProviders(), q<{ provider: string }>("SELECT DISTINCT provider FROM ecom.payments WHERE order_id = $1 AND status = 'FAILED'", [o.id])]);
  for (const id of routeProviders(states, country, method, Date.now(), failed.map((f) => f.provider))) {
    const p = PROVIDERS[id], externalId = `${o.number}-${randomToken(6)}`;
    await q("INSERT INTO ecom.payments (store_id, order_id, provider, method, external_id, amount, country) VALUES ($1,$2,$3,$4,$5,$6,$7)", [o.storeId, o.id, id, method, externalId, o.total, country]);
    const r = await p.create({
      amount: o.total, externalId, description: `Commande ${o.number} · ${o.storeName}`.slice(0, 120), returnUrl, webhookUrl: `${env().APP_URL.replace(/\/$/, "")}/api/webhooks/${id}`, country, method,
      customer: { name: `${o.customer.firstName} ${o.customer.lastName}`.trim(), email: env().CONTACT_EMAIL, phone: o.customer.phone.replace(/\D/g, "") },
    }).catch((e: unknown) => ({ ok: false as const, outage: true, message: `Injoignable (${e instanceof Error ? e.name : "erreur"})` }));
    if (r.ok) {
      await q("UPDATE ecom.payments SET provider_payment_id = $2, gateway_url = $3, updated_at = now() WHERE external_id = $1", [externalId, r.id, r.url]);
      after(() => healthy(id));
      return r.url;
    }
    await q("UPDATE ecom.payments SET status = 'FAILED', error = $2, updated_at = now() WHERE external_id = $1", [externalId, r.message]);
    await (r.outage ? outage(id, r.message) : logError(`paiement ${p.label}`, r.message));
  }
  await alertTeam(ALERTS.cannotPay(o.storeName, PAY_METHODS.find((m) => m.key === method)!.label, COUNTRIES[country] ?? country), { key: `payer:${country}:${method}`, seconds: 3600 });
  await q("INSERT INTO ecom.order_events (store_id, order_id, label) VALUES ($1,$2,'Paiement en ligne indisponible au moment de la commande')", [o.storeId, o.id]);
  await q("UPDATE ecom.orders SET payment_status = 'unpaid' WHERE id = $1 AND payment_status <> 'paid'", [o.id]);
  return null;
}

/* ───────────── Rapprochement ───────────── */

type Row = { id: string; order_id: string; store_id: string; provider: string; amount: number; status: string; provider_payment_id: string | null };

/** Un paiement n'est accepté que pour le montant exact ou plus, en francs CFA (XAF et XOF ont la même valeur). */
export const accepted = (due: number, v: Remote) => (v.amount === undefined || v.amount >= due) && (v.currency === undefined || v.currency === "XAF" || v.currency === "XOF");

/**
 * Relit un paiement en attente chez son prestataire : ce statut seul fait foi.
 * Idempotent (verrou + garde sur PENDING) : webhook, retour du client et relance peuvent l'appeler en même temps.
 */
export async function reconcilePayment(paymentId: string): Promise<string> {
  const p = await one<Row>("SELECT id, order_id, store_id, provider, amount, status, provider_payment_id FROM ecom.payments WHERE id = $1", [paymentId]);
  if (!p || p.status !== "PENDING" || !p.provider_payment_id || !isProvider(p.provider)) return p?.status ?? "PENDING";
  const v = await PROVIDERS[p.provider].read(p.provider_payment_id);
  if (!v || v.state === "pending") return "PENDING";
  if (v.state === "failed") return settle(p, "FAILED", "Paiement en ligne non abouti");
  if (!accepted(p.amount, v)) {
    const detail = `${v.amount} ${v.currency ?? ""} reçus au lieu de ${p.amount} FCFA`;
    await alertTeam(ALERTS.wrongAmount(PROVIDERS[p.provider].label, detail), { key: `montant:${p.id}`, seconds: 86_400 });
    return settle(p, "FAILED", `Paiement refusé : ${detail}`);
  }
  return settle(p, "COMPLETED", "Paiement en ligne reçu", v);
}

async function settle(p: Row, status: "COMPLETED" | "FAILED", label: string, v?: Remote): Promise<string> {
  let doubled = false;
  await tx(async (t) => {
    if (!(await t.one("SELECT 1 FROM ecom.payments WHERE id = $1 AND status = 'PENDING' FOR UPDATE", [p.id]))) return; // déjà traité par un autre appel
    const order = await t.one<{ payment_status: string }>("SELECT payment_status FROM ecom.orders WHERE id = $1 FOR UPDATE", [p.order_id]);
    const twice = status === "COMPLETED" && order?.payment_status === "paid";
    doubled = twice;
    await t.q("UPDATE ecom.payments SET status = $2, transaction_id = $3, reference = $4, charged = $5, net = $6, error = $7, updated_at = now() WHERE id = $1",
      [p.id, status, p.provider_payment_id, v?.reference ?? null, v ? (v.amount ?? p.amount) : null, v?.net ?? null, status === "FAILED" ? label : null]);
    if (status === "COMPLETED") await t.q("UPDATE ecom.orders SET payment_status = 'paid' WHERE id = $1", [p.order_id]);
    else await t.q("UPDATE ecom.orders SET payment_status = 'unpaid' WHERE id = $1 AND payment_status <> 'paid'", [p.order_id]);
    await t.q("INSERT INTO ecom.order_events (store_id, order_id, label, actor) VALUES ($1,$2,$3,$4)", [p.store_id, p.order_id, twice ? "Deuxième paiement reçu : à rembourser" : label, PROVIDERS[p.provider as ProviderId].label]);
    await t.q(`INSERT INTO ecom.notifications (store_id, kind, title, body, link)
      SELECT o.store_id, $2, $3 || o.number, $4, '/b/' || s.slug || '/commandes/' || o.number FROM ecom.orders o JOIN ecom.stores s ON s.id = o.store_id WHERE o.id = $1`,
      [p.order_id, status === "COMPLETED" ? "payment" : "cancel", twice ? "Payée deux fois : " : status === "COMPLETED" ? "Paiement reçu : " : "Paiement échoué : ",
        twice ? "Remboursez le second paiement." : status === "COMPLETED" ? `${p.amount.toLocaleString("fr-FR")} FCFA payés en ligne.` : "La commande reste à régler à la livraison."]);
  });
  pushSoon();
  if (doubled) {
    const o = await one<{ number: string; name: string }>("SELECT o.number, s.name FROM ecom.orders o JOIN ecom.stores s ON s.id = o.store_id WHERE o.id = $1", [p.order_id]);
    if (o) await alertTeam(ALERTS.paidTwice(o.name, o.number, `${p.amount.toLocaleString("fr-FR")} FCFA`));
  }
  return (await one<{ status: string }>("SELECT status FROM ecom.payments WHERE id = $1", [p.id]))?.status ?? status;
}

/** Relit les paiements en attente des dernières 72 h ; `ids` (références lues dans un webhook) passent en premier. */
export async function reconcilePending(ids: string[] = []) {
  const rows = await q<{ id: string }>(
    `SELECT id FROM ecom.payments WHERE status = 'PENDING' AND provider_payment_id IS NOT NULL AND created_at > now() - interval '72 hours'
     ORDER BY (provider_payment_id = ANY($1::text[]) OR external_id = ANY($1::text[])) DESC, created_at DESC LIMIT 30`, [ids]);
  for (let i = 0; i < rows.length; i += 5)
    await Promise.all(rows.slice(i, i + 5).map((r) => reconcilePayment(r.id).catch((e: unknown) => logError("rapprochement", e instanceof Error ? e.message : "échec"))));
}

/* ───────────── Tâches de fond ───────────── */

/**
 * Relit les paiements, contrôle les prestataires et fait le ménage, au plus une fois toutes les 4 minutes.
 * Appelé par /api/cron, mais aussi après une commande et par la console ouverte : une panne du planificateur n'arrête rien.
 */
export async function maintain(): Promise<boolean> {
  const mine = await one<{ prev: Date | null }>(`WITH old AS (SELECT at FROM ecom.system_state WHERE key = 'entretien') INSERT INTO ecom.system_state (key) VALUES ('entretien') ON CONFLICT (key) DO UPDATE SET at = now() WHERE ecom.system_state.at < now() - interval '4 minutes' RETURNING (SELECT at FROM old) prev`);
  if (!mine) return false;
  const silent = mine.prev ? Math.round((Date.now() - new Date(mine.prev).getTime()) / 60_000) : 0;
  if (silent > 60) await alertTeam(ALERTS.tasksStopped(silent), { key: "taches", seconds: 86_400 });
  await Promise.all([
    probeProviders(), reconcilePending(), refreshRates(), alertRestock(), watchServices(),
    q("DELETE FROM ecom.rate_limits WHERE window_start < now() - interval '2 days'"),
    q("DELETE FROM ecom.app_errors WHERE resolved_at < now() - interval '30 days'"),
    q("DELETE FROM ecom.notifications WHERE created_at < now() - interval '90 days'"),
  ].map((p) => p.catch((e: unknown) => logError("entretien", e instanceof Error ? e.message : "échec"))));
  await flushPush().catch((e: unknown) => logError("notifications", e instanceof Error ? e.message : "échec"));
  return true;
}
