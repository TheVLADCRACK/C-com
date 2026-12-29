"use server";
// Notifications de l'outil, lues par l'application (sondage régulier) : son et alerte système côté navigateur.
import { after } from "next/server";
import { z } from "zod";
import { can } from "@/lib/access";
import { one, q } from "@/lib/db";
import { env } from "@/lib/env";
import { pushHost, vapidKeys } from "@/lib/webpush";
import { requireStaff } from "@/server/auth";
import { pushSoon } from "@/server/push";
import { maintain } from "@/server/payments";
import type { NotifyKind } from "@/server/notify";

export type Note = { id: number; kind: NotifyKind; title: string; body: string; link: string; store: string; at: string };

/**
 * Nouvelles notifications après `seen` (0 : les 30 dernières), et dernière lue par ce membre.
 * Au passage, transforme en alerte les paniers restés sans commande au-delà du délai réglé par boutique (30 min par défaut).
 * Seulement les boutiques où ce membre gère les commandes.
 */
export async function pollNotifications(seen: number): Promise<{ items: Note[]; lastRead: number }> {
  const staff = await requireStaff();
  after(() => maintain());
  const since = z.number().int().min(0).parse(seen);
  await q(`WITH due AS (
      UPDATE ecom.carts c SET notified_at = now() FROM ecom.stores s
      WHERE s.id = c.store_id AND c.status = 'open' AND c.notified_at IS NULL AND c.updated_at < now() - make_interval(mins => coalesce((s.settings->>'cartDelay')::int, 30))
      RETURNING c.id, c.store_id, s.slug, c.customer, c.city, c.total)
    INSERT INTO ecom.notifications (store_id, kind, title, body, link, dedupe)
    SELECT store_id, 'cart', 'Panier abandonné : ' || (customer->>'firstName') || ' ' || (customer->>'lastName'),
      concat_ws(' · ', nullif(city, ''), replace(to_char(total, 'FM999,999,999'), ',', ' ') || ' FCFA', 'à relancer'), '/b/' || slug || '/paniers', 'cart:' || id
    FROM due ON CONFLICT (store_id, dedupe) DO NOTHING`);
  pushSoon();
  const [rows, read] = await Promise.all([q<{ id: string; kind: NotifyKind; title: string; body: string; link: string; store: string; created_at: Date }>(
    `SELECT n.id, n.kind, n.title, n.body, n.link, s.name store, n.created_at FROM ecom.notifications n JOIN ecom.stores s ON s.id = n.store_id
     WHERE n.id > $1 AND ($2::uuid[] IS NULL OR n.store_id = ANY($2)) ORDER BY n.id DESC LIMIT 30`,
    [since, staff.owner ? null : can(staff, "commandes") ? staff.storeIds : []]),
  one<{ last_id: string }>("SELECT last_id FROM ecom.notification_reads WHERE staff_id = $1", [staff.id])]);
  return {
    items: rows.map((r) => ({ id: Number(r.id), kind: r.kind, title: r.title, body: r.body, link: r.link, store: r.store, at: new Date(r.created_at).toISOString() })),
    lastRead: Number(read?.last_id ?? 0),
  };
}

export async function markNotificationsRead(upTo: number): Promise<void> {
  const staff = await requireStaff();
  const id = z.number().int().min(0).parse(upTo);
  await q(`INSERT INTO ecom.notification_reads (staff_id, last_id) VALUES ($1,$2)
    ON CONFLICT (staff_id) DO UPDATE SET last_id = greatest(ecom.notification_reads.last_id, EXCLUDED.last_id)`, [staff.id, id]);
}

/** Clé publique à donner au navigateur pour abonner cet appareil. */
export async function pushKey(): Promise<string> { await requireStaff(); return vapidKeys(env().TOKEN_SECRET).publicKey; }

const SubIn = z.object({ endpoint: z.url().max(1000).refine(pushHost), p256dh: z.string().regex(/^[\w-]{86,88}$/), auth: z.string().regex(/^[\w-]{22,24}$/) }).strict();
/** Abonne cet appareil au compte connecté. Un appareil qui change de compte change de destinataire. */
export async function savePush(input: z.input<typeof SubIn>): Promise<{ ok: boolean }> {
  const staff = await requireStaff(), d = SubIn.safeParse(input);
  if (!d.success) return { ok: false };
  await q("INSERT INTO ecom.push_subscriptions (endpoint, staff_id, p256dh, auth) VALUES ($1,$2,$3,$4) ON CONFLICT (endpoint) DO UPDATE SET staff_id = EXCLUDED.staff_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth", [d.data.endpoint, staff.id, d.data.p256dh, d.data.auth]);
  await q("DELETE FROM ecom.push_subscriptions WHERE staff_id = $1 AND endpoint NOT IN (SELECT endpoint FROM ecom.push_subscriptions WHERE staff_id = $1 ORDER BY created_at DESC LIMIT 10)", [staff.id]);
  return { ok: true };
}
export async function removePush(endpoint: string): Promise<void> {
  const staff = await requireStaff();
  await q("DELETE FROM ecom.push_subscriptions WHERE staff_id = $1 AND endpoint = $2", [staff.id, z.string().max(1000).parse(endpoint)]);
}
