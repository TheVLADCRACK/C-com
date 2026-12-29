import "server-only";
import { after } from "next/server";
import { can, isArea } from "@/lib/access";
import { q } from "@/lib/db";
import { env } from "@/lib/env";
import { sendPush } from "@/lib/webpush";
import { logError } from "@/server/errors";
import { isOwner } from "@/server/auth";

type Note = { id: string; store_id: string; title: string; body: string; link: string; store: string };
type Sub = { endpoint: string; p256dh: string; auth: string; email: string; areas: string[]; store_ids: string[] | null };

/** Envoie aux appareils abonnés les alertes des 10 dernières minutes pas encore parties. Chaque alerte n'est prise qu'une fois, même appelée en parallèle. */
export async function flushPush(): Promise<void> {
  const notes = await q<Note>(`UPDATE ecom.notifications n SET pushed = true FROM ecom.stores s
    WHERE s.id = n.store_id AND n.id IN (SELECT id FROM ecom.notifications WHERE NOT pushed AND created_at > now() - interval '10 minutes' ORDER BY id LIMIT 20 FOR UPDATE SKIP LOCKED)
    RETURNING n.id, n.store_id, n.title, n.body, n.link, s.name store`);
  if (!notes.length) return;
  const subs = await q<Sub>("SELECT p.endpoint, p.p256dh, p.auth, s.email, s.areas, s.store_ids FROM ecom.push_subscriptions p JOIN ecom.staff s ON s.id = p.staff_id WHERE s.active");
  const gone = new Set<string>(); let failed = 0;
  await Promise.all(subs.flatMap((s) => {
    const access = { owner: isOwner(s.email), areas: s.areas.filter(isArea), storeIds: s.store_ids };
    return notes.filter((n) => can(access, "commandes", n.store_id)).map(async (n) => {
      const r = await sendPush(s, { id: Number(n.id), title: n.title, body: `${n.body}${n.body ? " · " : ""}${n.store}`, link: n.link }, env().TOKEN_SECRET, `mailto:${env().CONTACT_EMAIL}`);
      if (r === "gone") gone.add(s.endpoint); else if (r === "failed") failed++;
    });
  }));
  if (gone.size) await q("DELETE FROM ecom.push_subscriptions WHERE endpoint = ANY($1::text[])", [[...gone]]);
  if (failed) await logError("notifications", `${failed} envoi(s) refusé(s) par le service du navigateur.`);
}

/** Après la réponse au client : jamais une seconde de plus pour lui, jamais une erreur chez lui. */
export function pushSoon() {
  try { after(() => flushPush().catch((e: unknown) => logError("notifications", e instanceof Error ? e.message : "échec"))); } catch { /* hors d'une requête : l'entretien s'en charge */ }
}
