import "server-only";
import { q } from "@/lib/db";
import { sha256 } from "@/lib/security";
import { ALERTS } from "@/lib/telegram";
import { alertTeam, databaseFailed } from "@/server/telegram";

/** Retire ce qui pourrait identifier une personne ou un secret : emails, longs nombres, jetons. */
export const scrub = (s: string) => s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]").replace(/\b(?=\w*\d)[\w-]{20,}\b/g, "[jeton]").replace(/\+?\d[\d ]{6,}\d/g, "[numéro]").slice(0, 400);

/**
 * Enregistre une erreur technique, regroupée avec ses semblables. N'interrompt jamais l'action en cours.
 * Telegram prévient à la première fois, à la 10e, 100e et 1 000e, et au retour d'une erreur classée. `quiet` : l'appelant envoie sa propre alerte.
 */
export async function logError(source: string, message: string, path = "", quiet = false) {
  const text = scrub(message), where = scrub(path).slice(0, 200);
  console.error(`[${source}] ${text}`);
  const rows = await q<{ count: number; reopened: boolean | null }>(`WITH old AS (SELECT resolved_at FROM ecom.app_errors WHERE fingerprint = $1) INSERT INTO ecom.app_errors (fingerprint, source, message, path) VALUES ($1,$2,$3,$4)
    ON CONFLICT (fingerprint) DO UPDATE SET count = ecom.app_errors.count + 1, last_at = now(), resolved_at = NULL, path = EXCLUDED.path
    RETURNING count, (SELECT resolved_at IS NOT NULL FROM old) reopened`,
    [sha256(`${source}|${text.replace(/\d+/g, "#")}`).slice(0, 32), source.slice(0, 60), text, where])
    .catch(async (e: unknown) => { console.error("[erreurs] journal indisponible", e instanceof Error ? e.name : ""); await databaseFailed(); return []; });
  const r = rows[0];
  if (r && !quiet && (r.reopened || [1, 10, 100, 1000].includes(r.count))) await alertTeam(ALERTS.error(source.slice(0, 60), text, where, r.count, !!r.reopened), { key: "erreurs", seconds: 3600, max: 10 });
}
