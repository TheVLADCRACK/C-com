import { after } from "next/server";
import { one, q } from "@/lib/db";
import { sha256 } from "@/lib/security";
import { ALERTS } from "@/lib/telegram";
import { reconcilePending } from "@/server/payments";
import { isProvider, PROVIDERS } from "@/server/providers";
import { alertTeam } from "@/server/telegram";

export const dynamic = "force-dynamic";

/** Toutes les valeurs texte du message : on y cherche nos références, quelle que soit la forme choisie par le prestataire. */
const strings = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(strings) : []);

/**
 * Webhook d'un prestataire : corps brut → signature → dédoublonnage → statut relu chez le prestataire.
 * Le message ne fait jamais foi : il déclenche seulement la relecture.
 */
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (!isProvider(provider)) return new Response("Inconnu", { status: 404 });
  const p = PROVIDERS[provider];
  const raw = await req.text();
  if (raw.length > 64_000) return new Response("Trop volumineux", { status: 413 });
  // Secret pas encore renseigné : l'adresse répond, pour que le prestataire accepte de l'enregistrer, mais rien n'est traité.
  if (!process.env[p.secretKey]) return new Response("OK");
  if (!p.verify(raw, req.headers)) {
    await q("INSERT INTO ecom.payment_events (provider, payment_id, event, status) VALUES ($1,$2,'signature refusée','REFUSED') ON CONFLICT DO NOTHING", [provider, new Date().toISOString().slice(0, 16)]).catch(() => {});
    await alertTeam(ALERTS.webhookRefused(p.label), { key: `webhook:${provider}`, seconds: 21_600 });
    return new Response("Signature invalide", { status: 401 });
  }
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw) as Record<string, unknown>; } catch { return new Response("Contenu invalide", { status: 400 }); }
  const event = String(body.event ?? body.type ?? "paiement").slice(0, 60);
  const fresh = await one("INSERT INTO ecom.payment_events (provider, payment_id, event, status) VALUES ($1,$2,$3,'RECEIVED') ON CONFLICT DO NOTHING RETURNING id", [provider, sha256(raw).slice(0, 40), event]);
  // Après la réponse : un prestataire n'attend que quelques secondes, et relire peut prendre plus. Un échec est repris par l'entretien.
  if (fresh && !/^(webhook|cashout)\./.test(event)) after(() => reconcilePending(strings(body).filter((s) => s.length > 5 && s.length < 200).slice(0, 60)));
  return new Response("OK");
}
