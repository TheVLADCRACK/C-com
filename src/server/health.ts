import "server-only";
import { AwsClient } from "aws4fetch";
import { one, q } from "@/lib/db";
import { env } from "@/lib/env";
import { ALERTS } from "@/lib/telegram";
import { alertTeam, databaseBack, rememberChats } from "@/server/telegram";

/* Contrôle en direct des services dont dépend l'application, pour la page Surveillance et pour les alertes. */

export type Check = { label: string; ok: boolean; warn?: boolean; detail: string; ms?: number };

export async function timed(label: string, run: () => Promise<string>): Promise<Check> {
  const t = performance.now();
  try {
    const detail = await run();
    const ms = Math.round(performance.now() - t);
    return { label, ok: true, warn: ms > 1500, detail, ms };
  } catch (e) { return { label, ok: false, detail: e instanceof Error && e.name === "TimeoutError" ? "Ne répond pas" : "En panne" }; }
}
const signal = () => AbortSignal.timeout(6000);

export const checkAuth = () => timed("Connexion de l'équipe", async () => {
  const r = await fetch(`${env().NEON_AUTH_BASE_URL.replace(/\/$/, "")}/get-session`, { signal: signal(), cache: "no-store" });
  if (r.status >= 500) throw new Error();
  return "Neon Auth répond";
});
export const checkStorage = () => timed("Images", async () => {
  const e = env(), s3 = new AwsClient({ accessKeyId: e.AWS_ACCESS_KEY_ID, secretAccessKey: e.AWS_SECRET_ACCESS_KEY, region: e.AWS_REGION, service: "s3" });
  const r = await s3.fetch(`${e.AWS_ENDPOINT_URL_S3}/${e.S3_BUCKET}?list-type=2&max-keys=1`, { signal: signal() });
  if (!r.ok) throw new Error();
  return "Stockage accessible";
});

const EFFECT: Record<string, string> = { "Connexion de l'équipe": "Personne ne peut se connecter à l'outil. Les boutiques et les commandes continuent.", Images: "Les images peuvent ne plus s'afficher et aucun envoi n'est possible." };

/** À chaque entretien : prévient au deuxième contrôle raté de suite (un seul raté est souvent passager), puis au retour. */
export async function watchServices() {
  await Promise.all([databaseBack(), rememberChats()]);
  await Promise.all((await Promise.all([checkAuth(), checkStorage()])).map(async (c) => {
    const key = `service:${c.label}`, before = Number((await one<{ n: string | null }>("SELECT value ->> 'n' n FROM ecom.system_state WHERE key = $1", [key]))?.n ?? 0), n = c.ok ? 0 : before + 1;
    if (n === before) return;
    await q("INSERT INTO ecom.system_state (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()", [key, { n }]);
    if (n === 2) await alertTeam(ALERTS.serviceDown(c.label, c.detail.toLowerCase(), EFFECT[c.label]!));
    if (!n && before >= 2) await alertTeam(ALERTS.serviceUp(c.label));
  }));
}
