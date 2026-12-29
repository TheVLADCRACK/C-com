import "server-only";
import { AwsClient } from "aws4fetch";
import { one, q } from "@/lib/db";
import { env } from "@/lib/env";
import { getProviders } from "@/server/payments";

/* Lectures de la console : santé de l'infrastructure, activité des boutiques, paiements et erreurs. */

export type Check = { label: string; ok: boolean; warn?: boolean; detail: string; ms?: number };

async function timed(label: string, run: () => Promise<string>): Promise<Check> {
  const t = performance.now();
  try {
    const detail = await run();
    const ms = Math.round(performance.now() - t);
    return { label, ok: true, warn: ms > 1500, detail, ms };
  } catch (e) { return { label, ok: false, detail: e instanceof Error && e.name === "TimeoutError" ? "Ne répond pas" : "En panne" }; }
}
const signal = () => AbortSignal.timeout(6000);

/** Contrôle en direct des services dont dépend l'application. */
export async function checkSystem(): Promise<Check[]> {
  const e = env();
  const live = await Promise.all([
    timed("Base de données", async () => {
      const r = await one<{ size: string; n: string }>("SELECT pg_size_pretty(pg_database_size(current_database())) size, (SELECT count(*) FROM public.schema_migrations) n");
      return `${r?.size.replace("MB", "Mo").replace("GB", "Go").replace("kB", "Ko")} utilisés, ${r?.n} migrations`;
    }),
    timed("Connexion de l'équipe", async () => {
      const r = await fetch(`${e.NEON_AUTH_BASE_URL.replace(/\/$/, "")}/get-session`, { signal: signal(), cache: "no-store" });
      if (r.status >= 500) throw new Error();
      return "Neon Auth répond";
    }),
    timed("Images", async () => {
      const s3 = new AwsClient({ accessKeyId: e.AWS_ACCESS_KEY_ID, secretAccessKey: e.AWS_SECRET_ACCESS_KEY, region: e.AWS_REGION, service: "s3" });
      const r = await s3.fetch(`${e.AWS_ENDPOINT_URL_S3}/${e.S3_BUCKET}?list-type=2&max-keys=1`, { signal: signal() });
      if (!r.ok) throw new Error();
      return "Stockage accessible";
    }),
  ]);
  const [state, providers, errors] = await Promise.all([one<{ at: Date }>("SELECT at FROM ecom.system_state WHERE key = 'entretien'"), getProviders(), countErrors()]);
  const age = state ? Math.round((Date.now() - new Date(state.at).getTime()) / 60000) : null;
  const on = providers.filter((p) => p.enabled && p.configured), up = on.filter((p) => p.downUntil < Date.now());
  return [...live,
    { label: "Paiement en ligne", ok: !on.length || up.length > 0, warn: up.length < on.length || !on.length, detail: !on.length ? "Aucune clé, paiement à la livraison seulement" : up.length === on.length ? `${on.length} prestataire${on.length > 1 ? "s" : ""} en service` : `${up.length} sur ${on.length} en service, bascule active` },
    { label: "Tâches de fond", ok: age !== null && age < 60, warn: age === null || age > 15, detail: age === null ? "Pas encore passées" : age < 1 ? "Passées à l'instant" : `Dernier passage il y a ${age} min` },
    { label: "Erreurs", ok: true, warn: errors > 0, detail: errors ? `${errors} à examiner` : "Aucune erreur ouverte" },
  ];
}

export const countErrors = async () => Number((await one<{ n: string }>("SELECT count(*) n FROM ecom.app_errors WHERE resolved_at IS NULL"))?.n ?? 0);

export type AppError = { fingerprint: string; source: string; message: string; path: string; count: number; first_at: Date; last_at: Date; resolved_at: Date | null };
export const listErrors = (resolved: boolean) => q<AppError>(`SELECT * FROM ecom.app_errors WHERE resolved_at IS ${resolved ? "NOT NULL" : "NULL"} ORDER BY last_at DESC LIMIT 100`);

export type StoreActivity = { id: string; slug: string; name: string; logo: string; status: string; products: number; today: number; pending: number; orders30: number; revenue30: number; visitors: number };
export async function storeActivity(ids: string[] | null): Promise<StoreActivity[]> {
  return (await q<Record<keyof StoreActivity, string>>(`SELECT s.id, s.slug, s.name, s.logo, s.status,
      (SELECT count(*) FROM ecom.products p WHERE p.store_id = s.id AND p.status = 'active') products,
      count(o.id) FILTER (WHERE (o.placed_at AT TIME ZONE 'Africa/Douala')::date = (now() AT TIME ZONE 'Africa/Douala')::date) today,
      count(o.id) FILTER (WHERE o.status = 'pending') pending,
      count(o.id) FILTER (WHERE o.placed_at > now() - interval '30 days') orders30,
      coalesce(sum(o.total) FILTER (WHERE o.payment_status = 'paid' AND coalesce(o.delivered_at, o.placed_at) > now() - interval '30 days'), 0) revenue30,
      (SELECT count(DISTINCT visitor) FROM ecom.visits v WHERE v.store_id = s.id AND v.at > now() - interval '24 hours') visitors
    FROM ecom.stores s LEFT JOIN ecom.orders o ON o.store_id = s.id AND NOT o.archived
    WHERE s.status <> 'archived' AND ($1::uuid[] IS NULL OR s.id = ANY($1)) GROUP BY s.id ORDER BY s.created_at`, [ids]))
    .map((r) => ({ ...r, products: Number(r.products), today: Number(r.today), pending: Number(r.pending), orders30: Number(r.orders30), revenue30: Number(r.revenue30), visitors: Number(r.visitors) }));
}

export type PaymentRow = { id: string; number: string; store: string; slug: string; provider: string; method: string; country: string; amount: number; status: string; error: string | null; created_at: Date };
/** Tentatives de paiement, de toutes les boutiques ou d'une seule. */
export const listPayments = (storeId: string | null, limit = 50) => q<PaymentRow>(
  `SELECT p.id, o.number, s.name store, s.slug, p.provider, p.method, p.country, p.amount, p.status, p.error, p.created_at
   FROM ecom.payments p JOIN ecom.orders o ON o.id = p.order_id JOIN ecom.stores s ON s.id = p.store_id
   WHERE $1::uuid IS NULL OR p.store_id = $1 ORDER BY p.created_at DESC LIMIT $2`, [storeId, limit]);

/** Réussite par prestataire sur 30 jours. */
export const providerStats = () => q<{ provider: string; tries: string; paid: string; amount: string; last_hook: Date | null }>(
  `SELECT p.provider, count(*) tries, count(*) FILTER (WHERE status = 'COMPLETED') paid, coalesce(sum(amount) FILTER (WHERE status = 'COMPLETED'), 0) amount,
     (SELECT max(received_at) FROM ecom.payment_events e WHERE e.provider = p.provider AND e.status <> 'REFUSED') last_hook
   FROM ecom.payments p WHERE created_at > now() - interval '30 days' GROUP BY p.provider`);

export const listAudit = (page: number, per: number) => q<{ at: Date; actor_name: string; action: string; target: string; store: string | null; total: string }>(
  `SELECT a.at, a.actor_name, a.action, a.target, s.name store, count(*) OVER () total FROM ecom.audit_log a LEFT JOIN ecom.stores s ON s.id = a.store_id ORDER BY a.at DESC LIMIT $1 OFFSET $2`, [per, (page - 1) * per]);
